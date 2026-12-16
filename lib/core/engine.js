/**
 * Core capture/compare engine. It has no DSH dependencies and can be used by
 * the CLI or embedded in another harness.
 */

import { randomBytes } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import { analyzeImages, collectRegionCandidates, collectTextElements } from './inpage.js'
import { renderReport } from '../report/report.js'
import { replayView, restrictToViewing, scrollView } from '../exploration/page-state.js'

// The Web route, CLI, tool parameters and exported exploration paths must
// agree on a single action vocabulary. Keep replay-only metadata out of it.
const ACTION_FIELDS = {
  click: ['selector'],
  hover: ['selector'],
  select: ['selector', 'value'],
  scroll: ['selector', 'top', 'left'],
  fill: ['selector', 'value'],
  press: ['selector', 'key'],
  waitFor: ['selector', 'state'],
  wait: ['ms'],
}
export const ACTION_TYPES = Object.freeze(Object.keys(ACTION_FIELDS))
export const WAIT_STATES = Object.freeze(['attached', 'detached', 'hidden', 'visible'])
export const ACTION_LIMITS = Object.freeze({ count: 1024, offset: 100_000_000, waitMs: 30000, minTimeoutMs: 500, maxTimeoutMs: 120000 })
const MAX_REPORT_REGIONS = 12
const BEIJING_OFFSET_MS = 8 * 60 * 60 * 1000

/**
 * Build a run folder name whose timestamp is in Beijing time (UTC+08:00).
 * @param {Date} [date]
 */
export function createRunId(date = new Date()) {
  const beijing = new Date(date.getTime() + BEIJING_OFFSET_MS).toISOString()
  const stamp = `${beijing.slice(0, 10).replace(/-/g, '')}-${beijing.slice(11, 19).replace(/:/g, '')}`
  return `${stamp}-${randomBytes(3).toString('hex')}`
}

/**
 * Turn a local path or URL into something a browser can open.
 * @param {string} value
 */
export function normalizePageUrl(value) {
  const input = String(value).trim()
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(input) || /^(data|about):/i.test(input)) return input
  return pathToFileURL(resolve(input)).href
}

/**
 * @param {{
 *   designUrl: string,
 *   appUrl: string,
 *   designSelector?: string,
 *   appSelector?: string,
 *   designActions?: unknown[],
 *   appActions?: unknown[],
 *   width?: number,
 *   height?: number,
 *   threshold?: number,
 *   locale?: string,
 *   colorScheme?: 'light' | 'dark',
 *   browserChannel?: string,
 *   reportRoot: string,
 *   runDir?: string,
 *   signal?: AbortSignal,
 *   verifiedTargets?: { design: object, app: object },
 * }} raw
 */
export async function comparePages(raw) {
  const signal = raw.signal
  ensureActive(signal)

  const width = boundedInteger(raw.width, 1440, 320, 3840, 'width')
  const height = boundedInteger(raw.height, 900, 240, 3000, 'height')
  const threshold = boundedInteger(raw.threshold, 16, 1, 255, 'threshold')
  const locale = typeof raw.locale === 'string' && raw.locale.trim() !== '' ? raw.locale.trim() : 'zh-CN'
  const colorScheme = raw.colorScheme === 'dark' ? 'dark' : 'light'
  const browserChannel = typeof raw.browserChannel === 'string' && raw.browserChannel.trim() !== ''
    ? raw.browserChannel.trim()
    : 'chrome'
  const reportRoot = resolve(requiredString(raw.reportRoot, 'reportRoot'))

  const design = {
    label: '设计稿',
    url: normalizePageUrl(requiredString(raw.designUrl, 'designUrl')),
    selector: optionalSelector(raw.designSelector),
    actions: normalizeActions(raw.designActions, 'designActions'),
    target: raw.verifiedTargets?.design,
  }
  const app = {
    label: '应用',
    url: normalizePageUrl(requiredString(raw.appUrl, 'appUrl')),
    selector: optionalSelector(raw.appSelector),
    actions: normalizeActions(raw.appActions, 'appActions'),
    target: raw.verifiedTargets?.app,
  }

  const runDir = typeof raw.runDir === 'string' && raw.runDir.trim() !== ''
    ? resolve(raw.runDir)
    : join(reportRoot, createRunId())

  const chromium = await loadChromium()
  ensureActive(signal)

  let browser
  const timings = {}
  const startedAt = Date.now()
  let stage = 'browser-launch'
  let stageStartedAt = startedAt
  const advance = (next) => {
    const now = Date.now()
    timings[stage] = now - stageStartedAt
    stage = next
    stageStartedAt = now
  }
  let removeAbortListener = () => {}
  try {
    try {
      browser = await chromium.launch({ channel: browserChannel, headless: true })
    } catch (error) {
      throw new Error(
        `无法通过 playwright-core 启动浏览器 channel "${browserChannel}"。`
        + `请确认本机已安装 Google Chrome，或在插件配置中修改 browserChannel。${errorMessage(error)}`,
      )
    }

    const closeOnAbort = () => {
      void browser?.close().catch(() => {})
    }
    if (signal) {
      signal.addEventListener('abort', closeOnAbort, { once: true })
      removeAbortListener = () => signal.removeEventListener('abort', closeOnAbort)
    }

    const contextOptions = {
      viewport: { width, height },
      deviceScaleFactor: 1,
      locale,
      colorScheme,
    }

    advance('capture-design')
    const designCapture = await captureTarget(browser, design, contextOptions, signal)
    advance('capture-app')
    const appCapture = await captureTarget(browser, app, contextOptions, signal)
    ensureActive(signal)

    advance('pixel-diff')
    const diffContext = await browser.newContext({ viewport: { width: 800, height: 600 } })
    const diffPage = await diffContext.newPage()
    const diff = await raceAbort(diffPage.evaluate(analyzeImages, {
      designDataUrl: pngDataUrl(designCapture.screenshot),
      targetDataUrl: pngDataUrl(appCapture.screenshot),
      threshold,
      cellSize: 24,
      minCellChangedPixels: 1,
    }), signal)

    const regionsToInspect = diff.regions.slice(0, MAX_REPORT_REGIONS)
    const regionRequests = (origin) => regionsToInspect.map((region) => ({
      id: region.id,
      documentBox: {
        x: region.bbox.x + origin.x,
        y: region.bbox.y + origin.y,
        width: region.bbox.width,
        height: region.bbox.height,
      },
    }))

    advance('dom-evidence')
    const [designCandidates, appCandidates, designText, appText] = await Promise.all([
      collectCandidates(designCapture, regionRequests(designCapture.info.captureOrigin), signal),
      collectCandidates(appCapture, regionRequests(appCapture.info.captureOrigin), signal),
      collectTextEvidence(designCapture, {
        x: designCapture.info.captureOrigin.x,
        y: designCapture.info.captureOrigin.y,
        width: diff.designWidth,
        height: diff.designHeight,
      }, signal),
      collectTextEvidence(appCapture, {
        x: appCapture.info.captureOrigin.x,
        y: appCapture.info.captureOrigin.y,
        width: diff.targetWidth,
        height: diff.targetHeight,
      }, signal),
    ])

    const warnings = []
    pushIssueWarnings(warnings, '设计稿', designCapture.issues)
    pushIssueWarnings(warnings, '应用', appCapture.issues)
    if (warnings.length > 0) {
      warnings.push('页面存在加载或响应异常时，视觉差异可能来自数据/状态不一致，请先核对后再判断还原度。')
    }
    for (const [label, { issues }] of [['设计稿', designCapture], ['应用', appCapture]]) {
      if (issues.policyBlockedRequestCount > 0) {
        warnings.push(`${label}浏览策略主动拦截了 ${issues.policyBlockedRequestCount} 个请求，依赖这些请求的内容可能未加载。`)
      }
    }
    if (!diff.dimensionsMatch) {
      warnings.push(`截图尺寸不一致：设计稿 ${diff.designWidth}×${diff.designHeight}，应用 ${diff.targetWidth}×${diff.targetHeight}。本次只比较重叠区域。`)
    }
    if (diff.totalRegionCount > regionsToInspect.length) {
      warnings.push(`共发现 ${diff.totalRegionCount} 个差异区域，报告展示得分最高的前 ${regionsToInspect.length} 个。`)
    }
    if (designCandidates.truncated) warnings.push('设计稿 DOM 元素数量超过扫描上限，候选元素可能不完整。')
    if (appCandidates.truncated) warnings.push('应用 DOM 元素数量超过扫描上限，候选元素可能不完整。')
    if (designCandidates.error) warnings.push(`设计稿候选元素采集失败：${designCandidates.error}`)
    if (appCandidates.error) warnings.push(`应用候选元素采集失败：${appCandidates.error}`)
    if (designText.truncated) warnings.push('设计稿可匹配文本元素数量超过上限，文本样式对比可能不完整。')
    if (appText.truncated) warnings.push('应用可匹配文本元素数量超过上限，文本样式对比可能不完整。')
    if (designText.error) warnings.push(`设计稿文本元素采集失败：${designText.error}`)
    if (appText.error) warnings.push(`应用文本元素采集失败：${appText.error}`)

    const designCandidateMap = mapCandidates(designCandidates.data, designCapture.info)
    const appCandidateMap = mapCandidates(appCandidates.data, appCapture.info)
    const regions = regionsToInspect.map((region) => {
      const designCandidatesForRegion = designCandidateMap.get(region.id) ?? []
      const appCandidatesForRegion = appCandidateMap.get(region.id) ?? []
      return {
        id: region.id,
        bbox: region.bbox,
        changedPixels: region.changedPixels,
        score: Number(region.score.toFixed(2)),
        designCandidates: designCandidatesForRegion,
        appCandidates: appCandidatesForRegion,
        candidateStyleDiff: diffCandidateStyles(designCandidatesForRegion[0], appCandidatesForRegion[0]),
      }
    })
    const { findings: styleFindings, totalCount: styleFindingCount } = buildStyleFindings(
      designText.data,
      appText.data,
      designCapture.info,
      appCapture.info,
    )

    const changedPixels = Number(diff.changedPixels)
    const totalPixels = Number(diff.totalPixels)
    const differencePercent = totalPixels === 0
      ? 0
      : Number(((changedPixels / totalPixels) * 100).toFixed(3))

    advance('write-report')
    const result = {
      version: 1,
      generatedAt: new Date().toISOString(),
      capture: {
        viewport: { width, height },
        deviceScaleFactor: 1,
        locale,
        colorScheme,
        browserChannel,
        threshold,
        cellSize: diff.cellSize,
      },
      input: {
        designUrl: design.url,
        appUrl: app.url,
        designSelector: design.selector || null,
        appSelector: app.selector || null,
        designActions: design.actions,
        appActions: app.actions,
      },
      design: sideMetadata(design, designCapture, diff.designWidth, diff.designHeight, 'design.png'),
      app: sideMetadata(app, appCapture, diff.targetWidth, diff.targetHeight, 'app.png'),
      diff: {
        changedPixels,
        totalPixels,
        differencePercent,
        dimensionsMatch: diff.dimensionsMatch,
        designImageSize: { width: diff.designWidth, height: diff.designHeight },
        appImageSize: { width: diff.targetWidth, height: diff.targetHeight },
        regionCount: diff.totalRegionCount,
        shownRegionCount: regions.length,
      },
      regions,
      styleFindingCount,
      styleFindings,
      warnings,
    }

    await mkdir(runDir, { recursive: true, mode: 0o700 })
    await writeFile(join(runDir, 'design.png'), designCapture.screenshot)
    await writeFile(join(runDir, 'app.png'), appCapture.screenshot)
    await writeFile(join(runDir, 'diff.png'), decodeDataUrl(diff.diffDataUrl))
    const summary = buildSummary(result)
    const reportPath = join(runDir, 'report.html')
    const resultPath = join(runDir, 'result.json')
    await writeFile(reportPath, renderReport({ ...result, summary }))
    advance('finish')
    const diagnostics = { elapsedMs: Date.now() - startedAt, timings }
    await writeFile(resultPath, JSON.stringify({ ...result, diagnostics }, null, 2))

    return {
      ...result,
      summary,
      diagnostics,
      reportPath,
      reportUrl: pathToFileURL(reportPath).href,
      resultPath,
    }
  } catch (error) {
    const failedStage = stage
    advance('finish')
    raw.onDiagnostics?.({ failedStage, elapsedMs: Date.now() - startedAt, timings })
    throw error
  } finally {
    removeAbortListener()
    await browser?.close().catch(() => {})
  }
}

async function captureTarget(browser, side, contextOptions, signal) {
  try {
    return await captureSide(browser, side, contextOptions, signal)
  } catch (error) {
    if (!side.target || signal?.aborted || error?.code !== 'analysis-state-changed') throw error
    // One fresh attempt for conditional startup dialogs. Never substitute
    // the current page or entry if the expected view cannot be reproduced.
    return captureSide(browser, side, contextOptions, signal)
  }
}

/**
 * @param {import('playwright-core').Browser} browser
 * @param {{ label: string, url: string, selector: string | null, actions: object[], target?: object }} side
 * @param {object} contextOptions
 * @param {AbortSignal | undefined} signal
 */
async function captureSide(browser, side, contextOptions, signal) {
  const context = await browser.newContext(side.target
    ? { ...contextOptions, serviceWorkers: 'block', acceptDownloads: false } : contextOptions)
  const issues = {
    failedRequestCount: 0,
    failedRequests: [],
    requestFailureCount: 0,
    requestFailures: [],
    policyBlockedRequestCount: 0,
    policyBlockedRequests: [],
    consoleErrorCount: 0,
    consoleErrors: [],
    pageErrorCount: 0,
    pageErrors: [],
  }
  const blockedRequests = new WeakSet()
  const blockedUrls = new Set()
  if (side.target) await restrictToViewing(context, side.url, (request, reason) => {
    blockedRequests.add(request)
    // Keep exact URLs in memory only, to recognize Chrome's duplicate notice.
    blockedUrls.add(request.url())
    issues.policyBlockedRequestCount++
    if (issues.policyBlockedRequests.length < 10) issues.policyBlockedRequests.push({ reason, method: request.method() })
  })
  const page = await context.newPage()
  page.setDefaultTimeout(15000)

  page.on('response', (response) => {
    const url = response.url()
    if (response.status() < 400 || isIgnorableHttpNoise(url)) return
    issues.failedRequestCount += 1
    if (issues.failedRequests.length < 10) {
      issues.failedRequests.push({ status: response.status(), url: clip(url, 300) })
    }
  })
  page.on('requestfailed', (request) => {
    const failure = request.failure()
    const errorText = failure?.errorText || ''
    if (errorText === 'net::ERR_ABORTED' || blockedRequests.has(request)) return
    issues.requestFailureCount += 1
    if (issues.requestFailures.length < 10) {
      issues.requestFailures.push({ url: clip(request.url(), 300), error: errorText || 'request failed' })
    }
  })
  page.on('console', (message) => {
    if (message.type() !== 'error') return
    if (blockedUrls.has(message.location().url) && /^Failed to load resource: net::ERR_BLOCKED_BY_CLIENT(?:\.Inspector)?$/.test(message.text())) return
    issues.consoleErrorCount += 1
    if (issues.consoleErrors.length < 10) issues.consoleErrors.push(clip(message.text(), 300))
  })
  page.on('pageerror', (error) => {
    issues.pageErrorCount += 1
    if (issues.pageErrors.length < 10) issues.pageErrors.push(clip(errorMessage(error), 300))
  })

  try {
    await raceAbort(page.goto(side.url, { waitUntil: 'load', timeout: 60000 }), signal)
    if (side.target) {
      await raceAbort(replayView(page, side.target), signal)
    } else {
      await waitForPageReady(page, signal)
      await runActions(page, side.actions, signal)
      await waitForPageReady(page, signal)
    }

    if (side.selector) {
      const locator = page.locator(side.selector).first()
      await raceAbort(locator.waitFor({ state: 'visible', timeout: 15000 }), signal)
      await raceAbort(locator.scrollIntoViewIfNeeded({ timeout: 15000 }), signal)
    } else if (!side.target && !side.actions.some(({ type }) => type === 'scroll' || type === 'hover')) {
      await raceAbort(page.evaluate(() => {
        window.scrollTo(0, 0)
        document.documentElement.scrollTop = 0
        document.body.scrollTop = 0
      }), signal)
      await raceAbort(page.waitForTimeout(120), signal)
    }

    let screenshot
    if (side.selector) {
      const locator = page.locator(side.selector).first()
      screenshot = await raceAbort(locator.screenshot({
        type: 'png',
        animations: 'disabled',
        caret: 'hide',
        timeout: 30000,
      }), signal)
    } else {
      screenshot = await raceAbort(page.screenshot({
        type: 'png',
        animations: 'disabled',
        caret: 'hide',
        timeout: 30000,
      }), signal)
    }

    const info = await raceAbort(page.evaluate(() => ({
      title: document.title,
      finalUrl: location.href,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      documentWidth: document.documentElement.scrollWidth,
      documentHeight: document.documentElement.scrollHeight,
      scrollX: window.scrollX,
      scrollY: window.scrollY,
    })), signal)

    if (side.selector) {
      const rect = await raceAbort(page.locator(side.selector).first().evaluate((element) => {
        const bounds = element.getBoundingClientRect()
        return {
          left: bounds.left,
          top: bounds.top,
          width: bounds.width,
          height: bounds.height,
          scrollX: window.scrollX,
          scrollY: window.scrollY,
        }
      }), signal)
      info.selectorRect = {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      }
      info.captureOrigin = { x: rect.left + rect.scrollX, y: rect.top + rect.scrollY }
      info.scrollX = rect.scrollX
      info.scrollY = rect.scrollY
    } else {
      info.captureOrigin = { x: info.scrollX, y: info.scrollY }
    }

    return { context, page, screenshot, info, issues }
  } catch (error) {
    await context.close().catch(() => {})
    if (signal?.aborted) throw createAbortError()
    if (side.target) {
      if (error?.code === 'analysis-state-changed') throw error
      throw new Error(`${side.label}页面加载或重放失败，请检查页面后重试。`)
    }
    throw new Error(`${side.label}页面处理失败（${side.url}）：${errorMessage(error)}`)
  }
}

async function waitForPageReady(page, signal) {
  await raceAbort(page.evaluate(async () => {
    if (document.fonts?.ready) await document.fonts.ready
    await Promise.all(Array.from(document.images).map((image) => {
      if (image.complete) return Promise.resolve()
      return new Promise((resolveImage) => {
        const done = () => resolveImage()
        image.addEventListener('load', done, { once: true })
        image.addEventListener('error', done, { once: true })
        setTimeout(done, 3000)
      })
    }))
  }), signal)
  await raceAbort(page.waitForLoadState('networkidle', { timeout: 2500 }).catch(() => {}), signal)
  await raceAbort(page.waitForTimeout(350), signal)
}

async function runActions(page, actions, signal) {
  for (const action of actions) {
    const timeout = action.timeoutMs ?? 15000
    if (action.type === 'click') {
      await raceAbort(page.locator(action.selector).first().click({ timeout }), signal)
    } else if (action.type === 'hover') {
      await raceAbort(page.locator(action.selector).first().hover({ timeout }), signal)
    } else if (action.type === 'select') {
      await raceAbort(page.locator(action.selector).selectOption({ value: action.value }, { timeout }), signal)
    } else if (action.type === 'scroll') {
      await raceAbort(scrollView(page, action, timeout), signal)
    } else if (action.type === 'fill') {
      await raceAbort(page.locator(action.selector).first().fill(action.value ?? '', { timeout }), signal)
    } else if (action.type === 'press') {
      if (action.selector) {
        await raceAbort(page.locator(action.selector).first().press(action.key, { timeout }), signal)
      } else {
        await raceAbort(page.keyboard.press(action.key), signal)
      }
    } else if (action.type === 'waitFor') {
      await raceAbort(page.locator(action.selector).first().waitFor({
        state: action.state || 'visible',
        timeout,
      }), signal)
    } else if (action.type === 'wait') {
      await raceAbort(page.waitForTimeout(action.ms ?? 500), signal)
    }
    await raceAbort(page.waitForTimeout(150), signal)
  }
}

async function collectCandidates(capture, requests, signal) {
  try {
    const data = await raceAbort(capture.page.evaluate(collectRegionCandidates, {
      regions: requests,
      maxCandidates: 2,
      maxElements: 15000,
    }), signal)
    return { data, truncated: Boolean(data.truncated), error: null }
  } catch (error) {
    if (signal?.aborted) throw createAbortError()
    return { data: null, truncated: false, error: errorMessage(error) }
  }
}

async function collectTextEvidence(capture, area, signal) {
  try {
    const data = await raceAbort(capture.page.evaluate(collectTextElements, {
      area,
      maxElements: 15000,
      maxTextElements: 800,
      maxTextLength: 80,
    }), signal)
    return { data, truncated: Boolean(data.truncated), error: null }
  } catch (error) {
    if (signal?.aborted) throw createAbortError()
    return { data: null, truncated: false, error: errorMessage(error) }
  }
}

function mapCandidates(data, info) {
  const map = new Map()
  if (!data) return map
  for (const region of data.regions) {
    map.set(region.id, region.candidates.map((candidate) => ({
      ...candidate,
      rect: {
        x: round1(candidate.rect.x + info.scrollX - info.captureOrigin.x),
        y: round1(candidate.rect.y + info.scrollY - info.captureOrigin.y),
        width: round1(candidate.rect.width),
        height: round1(candidate.rect.height),
      },
    })))
  }
  return map
}

function sideMetadata(side, capture, imageWidth, imageHeight, screenshotName) {
  return {
    requestedUrl: side.url,
    finalUrl: capture.info.finalUrl,
    title: capture.info.title,
    selector: side.selector || null,
    mode: side.selector ? 'element' : 'viewport',
    viewport: {
      width: capture.info.viewportWidth,
      height: capture.info.viewportHeight,
    },
    documentSize: {
      width: capture.info.documentWidth,
      height: capture.info.documentHeight,
    },
    imageSize: { width: imageWidth, height: imageHeight },
    selectorRect: capture.info.selectorRect || null,
    captureOrigin: capture.info.captureOrigin,
    screenshot: screenshotName,
    issues: capture.issues,
  }
}

function diffCandidateStyles(designCandidate, appCandidate) {
  if (!designCandidate || !appCandidate) return []
  return diffStyleObjects(designCandidate.styles, appCandidate.styles).slice(0, 30)
}

function diffStyleObjects(designStyles, appStyles) {
  const keys = new Set([
    ...Object.keys(designStyles || {}),
    ...Object.keys(appStyles || {}),
  ])
  const differences = []
  for (const key of keys) {
    const expected = designStyles?.[key]
    const actual = appStyles?.[key]
    if (expected !== actual) {
      differences.push({
        property: key,
        design: expected ?? null,
        app: actual ?? null,
      })
    }
  }
  return differences
}

function buildStyleFindings(designData, appData, designInfo, appInfo) {
  if (!designData?.entries || !appData?.entries) return { findings: [], totalCount: 0 }

  const groupByText = (entries) => {
    const groups = new Map()
    for (const entry of entries) {
      const existing = groups.get(entry.text)
      if (existing) existing.push(entry)
      else groups.set(entry.text, [entry])
    }
    return groups
  }
  const designGroups = groupByText(designData.entries)
  const appGroups = groupByText(appData.entries)
  const findings = []

  for (const [text, designEntries] of designGroups) {
    const appEntries = appGroups.get(text)
    if (!appEntries) continue
    if (designEntries.length !== 1 || appEntries.length !== 1) continue

    const designEntry = designEntries[0]
    const appEntry = appEntries[0]
    const styleDiffs = diffStyleObjects(designEntry.styles, appEntry.styles).slice(0, 30)
    if (styleDiffs.length === 0) continue

    const designBox = imageBox(designEntry.rect, designInfo.captureOrigin)
    const appBox = imageBox(appEntry.rect, appInfo.captureOrigin)
    findings.push({
      text,
      design: {
        selector: designEntry.selector,
        tag: designEntry.tag,
        role: designEntry.role,
        rect: designBox,
      },
      app: {
        selector: appEntry.selector,
        tag: appEntry.tag,
        role: appEntry.role,
        rect: appBox,
      },
      styleDiffs,
      geometry: {
        x: round1(appBox.x - designBox.x),
        y: round1(appBox.y - designBox.y),
        width: round1(appBox.width - designBox.width),
        height: round1(appBox.height - designBox.height),
      },
    })
  }

  findings.sort((a, b) => b.styleDiffs.length - a.styleDiffs.length || a.text.localeCompare(b.text))
  return { findings: findings.slice(0, 30), totalCount: findings.length }
}

function imageBox(rect, origin) {
  return {
    x: round1(rect.x - origin.x),
    y: round1(rect.y - origin.y),
    width: round1(rect.width),
    height: round1(rect.height),
  }
}

function buildSummary(result) {
  const styleCount = result.styleFindingCount || 0
  if (result.regions.length === 0) {
    if (styleCount > 0) {
      return `未发现超过阈值的像素差异，但发现 ${styleCount} 处同名文本元素的计算样式差异。`
    }
    return '未发现超过阈值的像素差异，也未发现同名文本元素的计算样式差异。'
  }
  const base = `发现 ${result.diff.regionCount} 个差异区域，差异像素占重叠区域的 ${result.diff.differencePercent}%，报告展示前 ${result.diff.shownRegionCount} 个。`
  return styleCount > 0 ? `${base}另有 ${styleCount} 处同名文本元素的计算样式差异。` : base
}

function pushIssueWarnings(warnings, label, issues) {
  if (issues.failedRequestCount > 0) {
    const example = issues.failedRequests[0]
    const sample = example ? `，例如 ${example.status} ${shortUrl(example.url)}` : ''
    warnings.push(`${label}页面出现 ${issues.failedRequestCount} 个 4xx/5xx 响应${sample}。`)
  }
  if (issues.requestFailureCount > 0) {
    const example = issues.requestFailures[0]
    const sample = example ? `，例如 ${shortUrl(example.url)}（${example.error}）` : ''
    warnings.push(`${label}页面有 ${issues.requestFailureCount} 个请求失败${sample}。`)
  }
  if (issues.consoleErrorCount > 0) {
    warnings.push(`${label}页面捕获到 ${issues.consoleErrorCount} 条 console error。`)
  }
  if (issues.pageErrorCount > 0) {
    warnings.push(`${label}页面捕获到 ${issues.pageErrorCount} 个未捕获异常。`)
  }
}

export function normalizeActions(value, key) {
  if (value === undefined || value === null) return []
  if (!Array.isArray(value)) throw new Error(`${key} 必须是数组`)
  if (value.length > ACTION_LIMITS.count) throw new Error(`${key} 最多允许 ${ACTION_LIMITS.count} 个动作`)
  return Array.from(value, (raw, index) => {
    const prefix = `${key}[${index}]`
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error(`${prefix} 必须是对象`)
    const type = requiredString(raw.type, `${prefix}.type`)
    if (!ACTION_TYPES.includes(type)) throw new Error(`${prefix}.type 不支持 "${type}"`)
    const fields = ACTION_FIELDS[type]
    for (const field of Object.keys(raw)) {
      if (field !== 'type' && field !== 'timeoutMs' && raw[field] !== undefined && !fields.includes(field)) {
        throw new Error(`${prefix}.${field} 不适用于 ${type}`)
      }
    }
    const action = { type }
    if (fields.includes('selector') && (type !== 'press' || raw.selector !== undefined)) {
      action.selector = requiredString(raw.selector, `${prefix}.selector`)
    }
    // Historically an omitted fill value means clear the input. Preserve
    // whitespace, including an explicit single-space keyboard character.
    if (type === 'select' || (type === 'fill' && raw.value !== undefined)) {
      if (typeof raw.value !== 'string') throw new Error(`${prefix}.value 必须是字符串`)
      action.value = raw.value
    } else if (type === 'scroll') {
      action.top = checkedInteger(raw.top, 0, ACTION_LIMITS.offset, `${prefix}.top`)
      if (raw.left !== undefined) action.left = checkedInteger(raw.left, 0, ACTION_LIMITS.offset, `${prefix}.left`)
    } else if (type === 'press') {
      action.key = raw.key === ' ' ? raw.key : requiredString(raw.key, `${prefix}.key`)
    } else if (type === 'waitFor') {
      if (raw.state !== undefined && !WAIT_STATES.includes(raw.state)) throw new Error(`${prefix}.state 必须是 ${WAIT_STATES.join('/')}`)
      action.state = raw.state ?? 'visible'
    } else if (type === 'wait' && raw.ms !== undefined) {
      action.ms = checkedInteger(raw.ms, 0, ACTION_LIMITS.waitMs, `${prefix}.ms`)
    }
    if (raw.timeoutMs !== undefined) {
      action.timeoutMs = checkedInteger(raw.timeoutMs, ACTION_LIMITS.minTimeoutMs, ACTION_LIMITS.maxTimeoutMs, `${prefix}.timeoutMs`)
    }
    return action
  })
}

function requiredString(value, name) {
  if (typeof value !== 'string' || value.trim() === '') throw new Error(`${name} 必须是非空字符串`)
  return value.trim()
}

function optionalSelector(value) {
  if (value === undefined || value === null) return ''
  if (typeof value !== 'string') throw new Error('selector 必须是字符串')
  return value.trim()
}

function boundedInteger(value, fallback, min, max, name) {
  if (value === undefined || value === null) return fallback
  return checkedInteger(value, min, max, name)
}

function checkedInteger(value, min, max, name) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${name} 必须是 ${min}–${max} 之间的整数`)
  }
  return value
}

async function loadChromium() {
  try {
    const playwright = await import('playwright-core')
    return playwright.chromium
  } catch (error) {
    throw new Error(`缺少 playwright-core 依赖，请在插件目录安装依赖后再试。${errorMessage(error)}`)
  }
}

function pngDataUrl(buffer) {
  return `data:image/png;base64,${buffer.toString('base64')}`
}

function decodeDataUrl(dataUrl) {
  const comma = dataUrl.indexOf(',')
  if (comma < 0) throw new Error('差异图生成失败')
  return Buffer.from(dataUrl.slice(comma + 1), 'base64')
}

function isIgnorableHttpNoise(url) {
  try {
    const pathname = new URL(url).pathname
    return pathname.endsWith('/favicon.ico') || pathname.endsWith('.map')
  } catch {
    return false
  }
}

function shortUrl(url) {
  try {
    const parsed = new URL(url)
    return `${parsed.origin}${parsed.pathname}`
  } catch {
    return clip(url, 160)
  }
}

function clip(value, length) {
  return value.length > length ? `${value.slice(0, length - 3)}...` : value
}

function round1(value) {
  return Math.round(value * 10) / 10
}

function errorMessage(error) {
  return error instanceof Error ? error.message : String(error)
}

function createAbortError() {
  const error = new Error('design_fidelity_check 已取消')
  error.name = 'AbortError'
  return error
}

function ensureActive(signal) {
  if (signal?.aborted) throw createAbortError()
}

function raceAbort(promise, signal) {
  if (!signal) return promise
  if (signal.aborted) return Promise.reject(createAbortError())
  return new Promise((resolvePromise, rejectPromise) => {
    const onAbort = () => rejectPromise(createAbortError())
    signal.addEventListener('abort', onAbort, { once: true })
    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort)
        resolvePromise(value)
      },
      (error) => {
        signal.removeEventListener('abort', onAbort)
        rejectPromise(error)
      },
    )
  })
}
