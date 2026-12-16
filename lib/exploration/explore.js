/**
 * Design explorer. It treats an HTML prototype as a runnable application:
 * open the entry page, click the visible interactive elements in an isolated
 * browser context, and build a graph of stable UI states and replayable paths.
 *
 * This module has no DSH dependencies. The host tool and the Web page route
 * share it, so the mechanics of exploring and applying a path stay identical.
 */

import { createHash } from 'node:crypto'
import { mkdir, rename, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

import { createRunId, normalizePageUrl } from '../core/engine.js'
import { captureExplorationState, collectExplorationActions } from '../core/inpage.js'
import { MAX_SCAN_ELEMENTS, captureView, clickView, restrictToViewing, scrollView, settleView, verifyView, viewFamily, viewKey, viewTemplateKey } from './page-state.js'
import { actionKey, scanActions } from './exploration-scan.js'
import { changeEvidence, createTrace, digest, finishStats, runEnvironment, sourceVersion } from './exploration-diagnostics.js'
import { isEntryReference, normalizeExploreBudget, readProjectConfig, SetupError } from '../config/project-config.js'

const DEFAULTS = Object.freeze({
  width: 1440,
  height: 900,
  locale: 'zh-CN',
  colorScheme: 'light',
})
const WAIT_AFTER_CLICK_MS = 600
const CLICK_TIMEOUT_MS = 2500
const REPLAY_CLICK_TIMEOUT_MS = 5000
const PAGE_LOAD_TIMEOUT_MS = 60000

// The Web route and agent opt into project budgets only by naming a project.
// Keep project read errors distinct from errors in this run's flat options.
export async function resolveExploreOptions(input) {
  const root = input.projectRoot
  const project = root === undefined || (typeof root === 'string' && root.trim() === '')
    ? null
    : await readProjectConfig(root)
  try {
    return normalizeExploreOptions(input, project?.config.explore)
  } catch (error) {
    throw new SetupError('explore-invalid', messageOf(error))
  }
}

/**
 * @param {unknown} raw
 * @param {Record<string, number>} [defaults]
 */
export function normalizeExploreOptions(raw, defaults) {
  const input = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const designUrl = readDesignUrl(input.designUrl)
  const width = boundedInteger(input.width, DEFAULTS.width, 320, 3840, 'width')
  const height = boundedInteger(input.height, DEFAULTS.height, 240, 3000, 'height')
  const locale = readNonEmptyString(input.locale, DEFAULTS.locale, 'locale', 40)
  const colorScheme = input.colorScheme === undefined || input.colorScheme === null
    ? DEFAULTS.colorScheme
    : input.colorScheme
  if (colorScheme !== 'light' && colorScheme !== 'dark') {
    throw new Error('colorScheme 必须是 light 或 dark')
  }
  const browserChannel = typeof input.browserChannel === 'string' && input.browserChannel.trim() !== ''
    ? input.browserChannel.trim()
    : 'chrome'
  return {
    designUrl,
    width,
    height,
    locale,
    colorScheme,
    ...normalizeExploreBudget(input, defaults),
    browserChannel,
  }
}

/**
 * @param {{
 *   designUrl: string,
 *   reportRoot: string,
 *   runDir?: string,
 *   width?: number,
 *   height?: number,
 *   locale?: string,
 *   colorScheme?: 'light' | 'dark',
 *   maxDepth?: number,
 *   maxStates?: number,
 *   maxActionsPerState?: number,
 *   maxDurationMs?: number,
 *   browserChannel?: string,
 *   signal?: AbortSignal,
 *   finishSignal?: AbortSignal,
 *   paired?: boolean,
 *   onState?: (count: number, state: object) => void,
 *   onActivity?: (activity: object) => void,
 * }} raw
 */
export async function exploreDesign(raw) {
  const signal = raw?.signal
  ensureActive(signal)
  const options = normalizeExploreOptions(raw)
  const paired = raw.paired === true
  const reportRoot = resolve(requiredString(raw?.reportRoot, 'reportRoot'))
  const designUrl = normalizePageUrl(options.designUrl)
  const localFile = designUrl.startsWith('file:')
  const navigationOnly = paired || localFile
  const host = new URL(designUrl).hostname
  const lookahead = localFile ? 3 : paired && ['localhost', '127.0.0.1', '[::1]'].includes(host) ? 2 : 0
  const runDir = typeof raw.runDir === 'string' && raw.runDir.trim() !== ''
    ? resolve(raw.runDir)
    : join(reportRoot, createRunId())
  const chromium = await loadChromium()
  ensureActive(signal)

  const startedAt = Date.now()
  const states = []
  const stateByKey = new Map()
  const statesByTemplate = new Map()
  const scrolledViews = new Map()
  const firstInFamily = new Map()
  const covered = new Map()
  const seenControls = new Set()
  const edges = []
  const phaseMs = { open: 0, settle: 0, replay: 0, verify: 0, action: 0, capture: 0, screenshot: 0, scan: 0, scroll: 0 }
  const rootTrace = createTrace(phaseMs)
  const entry = await sourceVersion(designUrl)
  const blockedRequests = new WeakSet()
  let policyBlockedRequestCount = 0
  const expandedStateIds = new Set()
  const warnings = []
  const warningKeys = new Set()
  const issues = {
    consoleErrorCount: 0,
    pageErrorCount: 0,
    httpErrorCount: 0,
    requestFailureCount: 0,
    dialogCount: 0,
    popupCount: 0,
    crashCount: 0,
    samples: [],
  }
  const truncated = {
    maxDepth: options.maxDepth,
    maxStates: options.maxStates,
    maxActionsPerState: options.maxActionsPerState,
    maxDurationMs: options.maxDurationMs,
    maxScanElements: MAX_SCAN_ELEMENTS,
    reachedMaxDepth: false,
    reachedMaxStates: false,
    reachedActionLimit: false,
    reachedScanLimit: false,
    reachedScrollLimit: false,
    timedOut: false,
    unexpandedStateCount: 0,
  }
  let probeCount = 0
  let clickFailureCount = 0
  let scanFailureCount = 0
  let pathReplayFailureCount = 0
  let externalNavigationCount = 0
  let blockedCandidateCount = 0
  let budgetStopped = false
  let timedOut = false
  let rootCapture = null
  let browser = null
  let browserClosing
  const closeBrowser = () => {
    if (browser) browserClosing ??= browser.close().catch(() => {})
    return browserClosing
  }
  // Browser shutdown owns all remaining contexts. Concurrent context.close()
  // calls during transport teardown can otherwise stall the abort path.
  const release = (context) => browserClosing || closeContext(context)
  let timeoutTimer = null
  let removeAbortListener = () => {}

  async function persist(outcome) {
    const environment = runEnvironment(browser, [exploreDesign, layerProbes, scanActions, collectExplorationActions,
      captureExplorationState, clickView, scrollView, settleView, viewFamily, viewKey, viewTemplateKey, restrictToViewing], options, entry)
    if (typeof raw.datasetVersion === 'string' && raw.datasetVersion.length) environment.dataset = digest(raw.datasetVersion)
    truncated.timedOut = timedOut
    const entryOnly = options.maxDepth === 0 || options.maxStates === 1
    truncated.unexpandedStateCount = entryOnly ? 0 : states.filter((s) => s.actionTotal > s.attempted + (s.actionScan?.skippedEquivalent || 0)
      || s.scanIncomplete || (s.depth < options.maxDepth && !expandedStateIds.has(s.id))).length
    const publicStates = states.map((state) => publicStateOf(state, paired))
    const stats = finishStats(buildStats({ states: publicStates, edges, probeCount, clickFailureCount,
      pathReplayFailureCount, externalNavigationCount, blockedCandidateCount, dialogCount: issues.dialogCount,
      popupCount: issues.popupCount, elapsedMs: Date.now() - startedAt }),
    { states, truncated, phaseMs, scanFailureCount, policyBlockedRequestCount, outcome })
    const resultPath = join(runDir, 'explore.json')
    const result = {
      version: 1, generatedAt: new Date().toISOString(), startedAt: new Date(startedAt).toISOString(), environment,
      design: { url: designUrl, title: rootCapture?.title || '' }, input: options,
      entryStateId: states[0]?.id || '', states: publicStates, edges, stats, issues,
      truncated, warnings, outputDir: runDir, resultPath,
      summary: outcome ? `探索${outcome === 'cancelled' ? '已取消' : '失败'}，保留 ${states.length} 个画面。` : buildSummary(stats, truncated),
    }
    await mkdir(runDir, { recursive: true, mode: 0o700 })
    const disk = paired ? result : { ...result, states: publicStates.map((state, i) => ({ ...state,
      actionScan: scanDiagnostics(states[i]), initialTrace: states[i].initialTrace })) }
    await writeFile(`${resultPath}.tmp`, JSON.stringify(disk, null, 2), { mode: 0o600 })
    await rename(`${resultPath}.tmp`, resultPath)
    return result
  }

  try {
    try {
      browser = await chromium.launch({ channel: options.browserChannel, headless: true })
    } catch (error) {
      throw new Error(
        `无法通过 playwright-core 启动浏览器 channel "${options.browserChannel}"。`
        + `请确认本机已安装 Google Chrome，或在插件配置中修改 browserChannel。${messageOf(error)}`,
      )
    }

    const closeOnAbort = () => { void closeBrowser() }
    if (signal) {
      if (signal.aborted) throw createAbortError()
      signal.addEventListener('abort', closeOnAbort, { once: true })
      removeAbortListener = () => signal.removeEventListener('abort', closeOnAbort)
    }

    const deadline = startedAt + options.maxDurationMs
    timeoutTimer = setTimeout(() => {
      timedOut = true
      void closeBrowser()
    }, Math.max(0, deadline - Date.now()))

    // Only the current breadth-first layer has a known amount of work.
    // New views can add controls to the next layer, never to this one.
    let layerProgress
    function activity(stage, action) {
      raw.onActivity?.({ stage, deadline, probeCount, ...layerProgress,
        label: action?.label ? clip(action.label, 64) : undefined })
    }

    const contextOptions = {
      viewport: { width: options.width, height: options.height },
      deviceScaleFactor: 1,
      locale: options.locale,
      colorScheme: options.colorScheme,
      ...(navigationOnly ? { serviceWorkers: 'block', acceptDownloads: false } : {}),
    }

    function addWarning(key, message) {
      if (warningKeys.has(key)) return
      warningKeys.add(key)
      warnings.push(message)
    }

    function attachPageEvents(context, page, trace, blockedUrls) {
      page.on('console', (message) => {
        if (message.type() !== 'error') return
        if (blockedUrls.has(message.location().url) && /^Failed to load resource: net::ERR_BLOCKED_BY_CLIENT(?:\.Inspector)?$/.test(message.text())) return
        issues.consoleErrorCount += 1
        recordIssue('console', message.text())
      })
      page.on('pageerror', (error) => {
        issues.pageErrorCount += 1
        recordIssue('pageerror', messageOf(error))
      })
      page.on('response', (response) => {
        if (response.status() < 400) return
        issues.httpErrorCount += 1
        recordIssue('http', `${response.status()} ${response.request().method()} ${response.url()}`)
      })
      page.on('requestfailed', (request) => {
        const code = request.failure()?.errorText || ''
        if (code === 'net::ERR_ABORTED' || blockedRequests.has(request)) return
        trace.failures++
        issues.requestFailureCount += 1
        recordIssue('request', `${code} ${request.method()} ${request.url()}`)
      })
      page.on('dialog', (dialog) => {
        issues.dialogCount += 1
        void dialog.dismiss().catch(() => {})
      })
      page.on('crash', () => {
        issues.crashCount += 1
      })
      context.on('page', (other) => {
        if (other === page) return
        issues.popupCount += 1
        void other.close().catch(() => {})
      })
    }

    function recordIssue(type, message) {
      const value = clip(String(message || '').replace(/https?:\/\/[^\s"'<>]+/giu, (url) => {
        try {
          const target = new URL(url)
          return `${target.origin}${target.pathname}`
        } catch { return '[URL]' }
      }).replace(/\s+/gu, ' ').trim(), 400)
      if (!value) return
      const existing = issues.samples.find((item) => item.type === type && item.message === value)
      if (existing) existing.count += 1
      else if (issues.samples.length < 40) issues.samples.push({ type, message: value, count: 1 })
    }

    async function openPage(trace, prefetchSignal) {
      ensureActive(signal)
      trace.enter('open')
      const context = await browser.newContext(contextOptions)
      const blockedUrls = new Set()
      const detach = closeOnSignal(context, prefetchSignal, release)
      try {
        prefetchSignal?.throwIfAborted()
        if (navigationOnly) await restrictToViewing(context, designUrl, (request, reason) => {
          blockedRequests.add(request)
          blockedUrls.add(request.url())
          policyBlockedRequestCount++
          const key = `${reason}:${request.method()}`
          trace.blocked[key] = (trace.blocked[key] || 0) + 1
          const pathname = new URL(request.url()).pathname.replace(/\/[^/]*\d[^/]*/g, '/:id')
          recordIssue('policy', `${key} ${pathname}`)
        })
        const page = await context.newPage()
        page.setDefaultTimeout(CLICK_TIMEOUT_MS)
        attachPageEvents(context, page, trace, blockedUrls)
        const response = await page.goto(designUrl, { waitUntil: 'load', timeout: PAGE_LOAD_TIMEOUT_MS })
        if (paired && response?.status() >= 400) throw new Error(`HTTP ${response.status()}`)
        trace.enter('settle')
        trace.waits.push(await settleView(page))
        if (trace.waits.at(-1) === 'busy-limit') {
          addWarning('busy-limit', '入口在等待上限内仍在加载，未将加载画面计作已验证结果。')
          throw new Error('入口仍在加载，等待超时')
        }
        return { context, page }
      } catch (error) {
        await release(context)
        throw error
      } finally {
        detach()
      }
    }

    async function writeArtifact(file, data) {
      await mkdir(runDir, { recursive: true, mode: 0o700 })
      await writeFile(join(runDir, file), data, { mode: 0o600 })
    }

    async function saveScreenshot(page, id) {
      const file = `${id}.png`
      const buffer = await page.screenshot({
        type: 'png',
        animations: 'disabled',
        caret: 'hide',
        timeout: 30000,
      })
      await writeArtifact(file, buffer)
      return file
    }

    function preview(state) {
      if (state.previewSent) return
      state.previewSent = true
      raw.onState?.(states.length, state)
    }

    async function readActions(page, trace, source, scanScroll = true) {
      ensureActive(signal)
      const info = await scanActions(page, { maxActions: options.maxActionsPerState, navigationOnly,
        scanScroll, stopping: () => timedOut || signal?.aborted || raw.finishSignal?.aborted,
        onInitial(initial) {
          source.actions = source.depth < options.maxDepth ? initial.actions : []
          source.actionTotal = initial.totalActions
          source.actionScan = { blocked: initial.blocked, scannedElements: initial.scannedElements, rejected: initial.rejected }
          preview(source)
        },
        async onReveal() {
          // A lazy row appearing in the original list is an alternate return
          // point, not another page. Only use this alias on modal dismissal.
          const capture = await captureView(page)
          if (capture.overlayLabels.length || source.family !== viewFamily(capture)
            || JSON.stringify(source.semantic.facets) !== JSON.stringify(capture.semantic.facets)) return
          const key = viewKey(capture, true)
          scrolledViews.set(key, source)
          return key.slice(0, 16)
        },
        timeout: CLICK_TIMEOUT_MS, phase: trace.enter })
      blockedCandidateCount += info.actionScan.blocked
      if (info.totalActions > options.maxActionsPerState) truncated.reachedActionLimit = true
      if (info.scanTruncated) truncated.reachedScanLimit = true
      if (info.scrollTruncated) truncated.reachedScrollLimit = true
      return info
    }

    function rememberState(state, capture) {
      stateByKey.set(state.screenKey, state)
      const template = viewTemplateKey(capture)
      if (!template) return
      const peers = statesByTemplate.get(template) ?? []
      peers.push(state)
      statesByTemplate.set(template, peers)
    }

    function makeState(id, capture, depth, pathClicks, parentId, actionsInfo = null, screenshotFile = null) {
      const family = capture.semantic.overlayKey || viewFamily(capture)
      const base = firstInFamily.get(family)
      if (!base) firstInFamily.set(family, capture.semantic.facets)
      const variant = base && !capture.semantic.overlayKey ? variantOf(capture.semantic.facets, base, pathClicks.at(-1)) : ''
      const name = stateNameOf(capture, id)
      if (capture.truncated) truncated.reachedScanLimit = true
      return {
        id,
        attempted: 0,
        discoveredAtMs: Date.now() - startedAt,
        verificationStatus: depth === 0 ? 'entry' : 'unverified',
        family,
        screenKey: viewKey(capture),
        dataKey: detailKeyOf(capture),
        name: variant ? clip(`${name} · ${variant}`, 100) : name,
        url: capture.url,
        title: capture.title,
        headings: capture.headings,
        overlayLabels: capture.overlayLabels,
        textSample: capture.textSample,
        depth,
        parentId,
        pathClicks,
        semantic: { ...capture.semantic, variant }, verificationKey: viewKey(capture, true),
        captureTruncated: capture.truncated,
        scroll: capture.scroll,
        actions: actionsInfo?.actions ?? [],
        actionTotal: actionsInfo?.totalActions ?? 0,
        actionScan: actionsInfo?.actionScan,
        pathVerified: depth === 0,
        screenshot: screenshotFile,
        screenshotPath: screenshotFile ? join(runDir, screenshotFile) : null,
      }
    }

    function actionMeta(action) {
      return {
        type: action.type || 'click',
        ...(action.key !== undefined ? { key: action.key } : {}),
        ...(action.value !== undefined ? { value: action.value } : {}),
        ...(action.scroll ? { scroll: action.scroll } : {}),
        selector: action.selector,
        label: action.label,
        role: action.role,
        tag: action.tag,
        name: action.name,
      }
    }

    function addEdge(from, action, effect, extra = {}) {
      action.result = { effect, probeId: extra.probeId, to: extra.to }
      edges.push({
        from,
        action: actionMeta(action),
        effect,
        ...extra,
      })
    }

    function describeError(error) {
      return clip(messageOf(error), 300)
    }

    async function finishStateArtifacts(state, page, trace) {
      try {
        trace.enter('screenshot')
        const screenshotFile = await saveScreenshot(page, state.id)
        state.screenshot = screenshotFile
        state.screenshotPath = join(runDir, screenshotFile)
      } catch (error) {
        if (signal?.aborted) throw createAbortError()
        if (timedOut) throw error
        addWarning(`state-${state.id}-screenshot`, `状态 ${state.id} 截图失败：${describeError(error)}`)
      }
      if (state.depth <= options.maxDepth) {
        try {
          const info = await readActions(page, trace, state, state.depth < options.maxDepth && states.length < options.maxStates)
          // Reaching a leaf at the configured depth doesn't omit a branch.
          if (state.depth === options.maxDepth && info.totalActions > 0) truncated.reachedMaxDepth = true
          state.actions = state.depth < options.maxDepth ? info.actions : []
          state.actionTotal = info.totalActions
          state.actionScan = info.actionScan
          state.scanIncomplete = info.scanTruncated || info.scrollTruncated || info.actionScan.scrollFailures > 0
        } catch (error) {
          if (signal?.aborted) throw createAbortError()
          if (timedOut) throw error
          state.scanIncomplete = true
          scanFailureCount++
          addWarning(`state-${state.id}-actions`, `状态 ${state.id} 可点击元素采集失败：${describeError(error)}`)
        }
      }
    }

    let rootOpen = null
    try {
      activity('open')
      rootOpen = await openPage(rootTrace)
      activity('capture')
      rootTrace.enter('capture')
      rootCapture = await captureView(rootOpen.page)
      rootTrace.enter('screenshot')
      const rootScreenshot = await saveScreenshot(rootOpen.page, 'S0').catch((error) => {
        if (signal?.aborted) throw createAbortError()
        if (timedOut) throw error
        addWarning('state-S0-screenshot', `状态 S0 截图失败：${describeError(error)}`)
        return null
      })
      const root = makeState('S0', rootCapture, 0, [], null, null, rootScreenshot)
      states.push(root)
      const rootActions = options.maxDepth > 0 && options.maxStates > 1
        ? await readActions(rootOpen.page, rootTrace, root).catch((error) => {
          if (signal?.aborted) throw createAbortError()
          if (timedOut) throw error
          root.scanIncomplete = true
          scanFailureCount++
          addWarning('state-S0-actions', `状态 S0 可点击元素采集失败：${describeError(error)}`)
          return null
        })
        : null
      if (rootActions) Object.assign(root, { actions: rootActions.actions, actionTotal: rootActions.totalActions, actionScan: rootActions.actionScan,
        scanIncomplete: rootActions.scanTruncated || rootActions.scrollTruncated || rootActions.actionScan.scrollFailures > 0 })
      preview(root)
      ensureActive(signal)
      rememberState(root, rootCapture)
    } catch (error) {
      if (signal?.aborted) throw createAbortError()
      if (timedOut && !states.length) throw new Error('探索设计稿入口超时，尚未发现任何界面状态。')
      if (!timedOut) throw new Error(`设计稿入口处理失败（${designUrl}）：${describeError(error)}`)
    } finally {
      rootTrace.enter(null)
      if (states[0]) states[0].initialTrace = rootTrace
      if (rootOpen) await release(rootOpen.context)
    }

    async function prepare(node, trace, prefetchSignal) {
      const opened = await openPage(trace, prefetchSignal)
      const detach = closeOnSignal(opened.context, prefetchSignal, release)
      try {
        prefetchSignal?.throwIfAborted()
        for (const click of node.pathClicks) {
          ensureActive(signal)
          trace.waits.push(await clickView(opened.page, click, REPLAY_CLICK_TIMEOUT_MS, navigationOnly,
            (phase) => trace.enter(phase === 'action' ? 'replay' : phase)))
          if (trace.waits.at(-1) === 'busy-limit') throw new Error('重放后仍在加载，等待超时')
        }
        trace.enter(null)
        return opened
      } catch (error) {
        await release(opened.context)
        throw error
      } finally {
        detach()
      }
    }

    async function probeAction(node, action, prepared) {
      if (budgetStopped || timedOut) return
      if (signal?.aborted) throw createAbortError()
      probeCount += 1
      const trace = prepared?.trace ?? createTrace(phaseMs)
      const probeId = probeCount
      activity('replay', action)
      const probeStartedAt = Date.now()
      let stage = 'open-replay-verify'
      let phaseStartedAt = probeStartedAt
      const timings = {}
      let evidence
      const advance = (next) => {
        const now = Date.now()
        timings[stage] = now - phaseStartedAt
        phaseStartedAt = now
        stage = next
      }
      const edge = (effect, extra = {}) => {
        advance('finish')
        trace.enter(null)
        addEdge(node.id, action, effect, { ...extra, probeId, startedAtMs: probeStartedAt - startedAt,
          elapsedMs: Date.now() - probeStartedAt, timings, phaseMs: trace.times, retries: trace.retries,
          priority: action.priority, scope: digest(action.scope || ''), context: digest(JSON.stringify(action.context || [])),
          requests: { blocked: trace.blocked, failed: trace.failures }, readiness: trace.waits, evidence })
      }
      let opened = null

      try {
        let before
        for (let attempt = 0; ; attempt++) {
          try {
            if (attempt === 0 && prepared) {
              const result = await prepared.task
              if (result.error) throw result.error
              opened = result
            } else opened = await prepare(node, trace)
            trace.enter('verify')
            before = await verifyView(opened.page, node.verificationKey)
            break
          } catch (error) {
            ensureActive(signal)
            if (timedOut) return
            if (paired && attempt === 0) {
              trace.retries++
              await release(opened?.context)
              opened = null
              continue
            }
            pathReplayFailureCount += 1
            // A later probe failing does not erase a verified path. The
            // comparison still checks the exact target in a fresh context.
            node.replayable = paired && node.verifiedByReplay === true
            node.pathVerified = node.replayable
            if (!node.replayable) node.verificationStatus = 'failed'
            node.stopProbing = true
            edge('replay-failed', { error: describeError(error), failedStage: trace.phase || 'replay' })
            addWarning('path-replay-failed', '部分状态的路径重放失败，相关状态没有继续展开。')
            return
          }
        }
        node.pathVerified = true
        node.verifiedByReplay = true
        node.verificationStatus = 'verified'

        advance('click-settle')
        node.attempted++
        activity('click', action)
        const popupCountBefore = issues.popupCount
        try {
          trace.waits.push(await clickView(opened.page, action, CLICK_TIMEOUT_MS, navigationOnly, trace.enter))
          if (trace.waits.at(-1) === 'busy-limit') throw new Error('操作后仍在加载，等待超时')
        } catch (error) {
          if (signal?.aborted) throw createAbortError()
          if (timedOut) return
          clickFailureCount += 1
          edge('failed', { error: describeError(error), failedStage: trace.phase || stage })
          return
        }

        if (isExternalDestination(designUrl, opened.page.url())) {
          externalNavigationCount += 1
          edge('external', { popup: issues.popupCount > popupCountBefore })
          return
        }

        advance('capture-state')
        trace.enter('capture')
        let after
        try {
          after = await captureView(opened.page)
        } catch (error) {
          if (signal?.aborted) throw createAbortError()
          if (timedOut) return
          clickFailureCount += 1
          edge('failed', { error: describeError(error), failedStage: stage })
          return
        }

        const afterScreenKey = viewKey(after)
        evidence = changeEvidence(before, after, node.screenKey, afterScreenKey)
        if (after.truncated) truncated.reachedScanLimit = true
        const beforeDetailKey = detailKeyOf(before)
        const afterDetailKey = detailKeyOf(after)
        const popup = issues.popupCount > popupCountBefore
        if (afterScreenKey === node.screenKey) {
          const dataChanged = afterDetailKey !== beforeDetailKey
          const effect = dataChanged ? 'data' : 'noop'
          edge(effect, { dataChanged, popup })
          return
        }

        let existing = stateByKey.get(afterScreenKey)
        if (!existing) {
          const template = viewTemplateKey(after)
          if (template) {
            const sample = after.semantic.entityKey || after.semantic.entityLabel
            const { controlTokens, overlayTemplateKey } = after.semantic
            existing = statesByTemplate.get(template)?.find((state) => {
              if ((state.semantic.entityKey || state.semantic.entityLabel) === sample || state.replayable === false) return false
              if (overlayTemplateKey) return true
              if (after.truncated || state.captureTruncated) return false
              const knownControls = new Set(state.semantic.controlTokens)
              return controlTokens.every((control) => knownControls.has(control))
            })
            if (existing) evidence.match = 'different-sample-same-template'
          }
        }
        if (!existing && node.overlayLabels.length && !after.overlayLabels.length) {
          const origin = scrolledViews.get(viewKey(after, true))
          if (origin?.id === node.parentId) {
            existing = origin
            evidence.match = 'observed-scroll-return'
          }
        }
        if (existing) {
          if (existing === node && evidence.match === 'different-sample-same-template') edge('data', { dataChanged: true, popup })
          else edge('revisit', { to: existing.id, popup })
          return
        }

        if (states.length >= options.maxStates) {
          truncated.reachedMaxStates = true
          budgetStopped = true
          edge('budget', { popup })
          return
        }

        const nextDepth = node.depth + 1
        const childId = `S${states.length}`
        const child = makeState(
          childId,
          after,
          nextDepth,
          [...node.pathClicks, actionMeta(action)],
          node.id,
          null,
          null,
        )
        const effect = after.url !== before.url
          ? 'navigate'
          : after.overlayLabels.length > 0 && after.overlayLabels.join('|') !== before.overlayLabels.join('|')
            ? 'overlay'
            : 'state'
        states.push(child)
        rememberState(child, after)
        advance('screenshot-scan')
        activity('capture')
        try {
          await finishStateArtifacts(child, opened.page, trace)
          preview(child)
          ensureActive(signal)
        } catch (error) {
          if (signal?.aborted) throw createAbortError()
          if (timedOut) return
          addWarning(`state-${child.id}-artifacts`, `状态 ${child.id} 的截图或动作采集失败：${describeError(error)}`)
        } finally {
          edge(effect, { to: child.id, popup })
        }
      } finally {
        if (stage !== 'finish' && (timedOut || signal?.aborted)) edge(timedOut ? 'time-limit' : 'cancelled', { stoppedAt: stage })
        trace.enter(null)
        if (opened) await release(opened.context)
      }
    }

    // Round-robin within each depth. Try distinct controls across the whole
    // layer before repeated rows or shared navigation, preserving shortest paths.
    for (let depth = 0; depth < options.maxDepth && !budgetStopped && !timedOut; depth++) {
      const layer = states.filter((state) => state.depth === depth)
      if (!layer.length) break
      const probes = layerProbes(layer, covered, seenControls)
      const pending = new Map(layer.map((node) => [node, 0]))
      for (const [node] of probes) pending.set(node, pending.get(node) + 1)
      for (const node of layer) if (!pending.get(node)) expandedStateIds.add(node.id)
      layerProgress = { depth: depth + 1, total: probes.length, completed: 0 }
      // Bounded local lookahead overlaps loading and already-known prefixes.
      // Probing, verification and commits remain ordered, including early exit.
      const prepared = new Map()
      try {
        for (const [index, [node, action]] of probes.entries()) {
          ensureActive(signal)
          if (timedOut) break
          if (node.stopProbing) {
            await discardPrepared(prepared.get(index), release)
            prepared.delete(index)
            continue
          }
          if (raw.finishSignal?.aborted) {
            truncated.finishedEarly = true
            budgetStopped = true
            break
          }
          if (states.length >= options.maxStates) {
            truncated.reachedMaxStates = true
            budgetStopped = true
            break
          }
          if (lookahead) {
            const end = Math.min(index + lookahead, probes.length, index + options.maxStates - states.length)
            for (let i = index; i < end; i++) {
              const [target] = probes[i]
              if (!prepared.has(i) && !target.stopProbing) {
                const trace = createTrace(phaseMs)
                const controller = new AbortController()
                const task = prepare(target, trace, controller.signal).catch((error) => { trace.enter(null); return { error } })
                prepared.set(i, { trace, task, controller })
              }
            }
          }
          await probeAction(node, action, prepared.get(index))
          prepared.delete(index)
          if (timedOut) break
          layerProgress.completed++
          pending.set(node, pending.get(node) - 1)
          if (!node.stopProbing && pending.get(node) === 0) expandedStateIds.add(node.id)
        }
      } finally {
        await Promise.all([...prepared.values()].map((item) => discardPrepared(item, release)))
      }
      if (layerProgress.completed && !timedOut) activity('layerEnd')
    }
    // Leaves are never probed as a source. Verify them in a fresh context
    // inside the same deadline, unless the user has requested an early exit.
    layerProgress = undefined
    if (paired) for (const node of states) {
      if (node.verificationStatus !== 'unverified' || timedOut) continue
      ensureActive(signal)
      if (raw.finishSignal?.aborted) { truncated.finishedEarly = true; break }
      const trace = createTrace(phaseMs)
      let opened
      try {
        activity('replay', node.pathClicks.at(-1))
        opened = await prepare(node, trace)
        trace.enter('verify')
        await verifyView(opened.page, node.verificationKey)
        node.verificationStatus = 'verified'
        node.pathVerified = true
      } catch (error) {
        ensureActive(signal)
        if (timedOut) break
        node.verificationStatus = 'failed'
        node.replayable = false
        node.verificationError = describeError(error)
        pathReplayFailureCount++
      } finally {
        trace.enter(null)
        node.verificationTrace = trace
        await release(opened?.context)
      }
    }
    truncated.timedOut = timedOut
    if (truncated.reachedScrollLimit) addWarning('scroll-limit', '滚动扫描被截断或仅采样了部分区间，可能遗漏控件。')
    if (states.some((s) => s.actionScan?.scrollFailures)) addWarning('scroll-failed', '部分滚动区域未能稳定到达，详见滚动记录。')

    if (truncated.finishedEarly) {
      addWarning('finish-early', '已按要求提前结束探索，保留已发现的画面。')
    }
    if (truncated.reachedMaxStates) {
      addWarning('limit-states', `状态数量达到上限 ${options.maxStates}，已停止继续探索。`)
    }
    if (truncated.reachedMaxDepth) {
      addWarning('limit-depth', `探索达到深度上限 ${options.maxDepth}，更深的界面状态没有继续展开。`)
    }
    if (truncated.reachedActionLimit) {
      addWarning('limit-actions', `部分状态的可点击元素超过上限 ${options.maxActionsPerState}，只探索了优先级最高的动作。`)
    }
    if (truncated.reachedScanLimit) {
      addWarning('limit-scan', `部分状态的 DOM 扫描达到 ${MAX_SCAN_ELEMENTS} 个元素的上限，可能遗漏可点击元素。`)
    }
    if (timedOut) {
      addWarning('limit-time', `探索达到时间上限 ${options.maxDurationMs / 1000} 秒，结果是部分结果。`)
    }
    if (clickFailureCount > 0) {
      addWarning('click-failures', `${clickFailureCount} 个动作未能在当前截图中点击成功，已记录但未继续执行。`)
    }
    if (pathReplayFailureCount > 0) {
      addWarning('path-replay', `${pathReplayFailureCount} 次路径重放失败，相关分支已停止继续探索。`)
    }
    if (issues.consoleErrorCount > 0 || issues.pageErrorCount > 0) {
      addWarning(
        'page-errors',
        `探索期间页面出现 ${issues.consoleErrorCount} 条 console error、${issues.pageErrorCount} 个未捕获异常。`,
      )
    }
    if (issues.dialogCount > 0) {
      addWarning('dialogs', `探索期间处理了 ${issues.dialogCount} 个浏览器原生对话框（已自动取消）。`)
    }
    if (issues.popupCount > 0) {
      addWarning('popups', `探索期间拦截并关闭了 ${issues.popupCount} 个新窗口。`)
    }
    if (issues.crashCount > 0) {
      addWarning('crashes', `探索期间页面发生 ${issues.crashCount} 次崩溃。`)
    }

    ensureActive(signal)
    layerProgress = undefined
    activity('save')
    clearTimeout(timeoutTimer)
    return await persist()
  } catch (cause) {
    const error = signal?.aborted ? createAbortError() : cause
    const outcome = signal?.aborted ? 'cancelled' : timedOut ? 'time-limit' : 'error'
    try { error.partialResult = await persist(outcome) } catch { /* Preserve the original failure when storage is unavailable. */ }
    throw error
  } finally {
    if (timeoutTimer) clearTimeout(timeoutTimer)
    removeAbortListener()
    await closeBrowser()
  }
}

const closingContexts = new WeakMap()
function closeContext(context) {
  if (!context) return
  if (!closingContexts.has(context)) closingContexts.set(context, context.close().catch(() => {}))
  return closingContexts.get(context)
}

function closeOnSignal(context, signal, release) {
  const close = () => { void release(context) }
  signal?.addEventListener('abort', close, { once: true })
  return () => signal?.removeEventListener('abort', close)
}

async function discardPrepared(prepared, release) {
  if (!prepared) return
  prepared.controller.abort()
  const unused = await prepared.task
  await release(unused.context)
}

/**
 * Compact result shared by the tool and the Web page. State paths are included;
 * raw edges and screenshots stay in explore.json and the run directory. The
 * Web page opts into the edges so it can draw the discovered state graph; the
 * agent tool keeps the smaller payload.
 *
 * @param {any} result
 * @param {{ includeGraph?: boolean }} [options]
 */
export function summarizeExploreResult(result, options = {}) {
  const summary = {
    designUrl: result.design.url,
    title: result.design.title,
    entryStateId: result.entryStateId,
    outputDir: result.outputDir,
    resultPath: result.resultPath,
    stateCount: result.states.length,
    edgeCount: result.edges.length,
    states: result.states,
    warnings: result.warnings,
    truncated: result.truncated,
    stats: { ...result.stats },
    summary: result.summary,
  }
  if (options.includeGraph === true) {
    summary.edges = Array.isArray(result.edges) ? result.edges : []
  }
  return summary
}

function layerProbes(layer, covered, seenControls) {
  const first = []
  const combinations = []
  const later = []
  const seen = new Set()
  const width = Math.max(...layer.map((node) => node.actions.length))
  for (let index = 0; index < width; index++) {
    for (const node of layer) {
      const action = node.actions[index]
      if (!action) continue
      const key = actionKey(action)
      // A previous no-op can become meaningful after another region changes.
      // Similarity across states affects priority, never reachability.
      const scopeKey = digest(JSON.stringify([node.screenKey, action.scope, action.context, key, action.scroll]))
      if (covered.has(scopeKey)) {
        node.actionScan.skippedEquivalent++
        action.result = { effect: 'equivalent', prior: covered.get(scopeKey) }
        const skipped = node.actionScan.skipped ??= []
        skipped.push({ reason: 'same-source-and-action', index, prior: covered.get(scopeKey) })
        continue
      }
      covered.set(scopeKey, { state: node.id, index })
      const repeated = (action.wideGroup || action.rowGroup) && seen.has(action.wideGroup || action.rowGroup)
      const queue = repeated ? later : seenControls.has(key) ? combinations : first
      action.priority = queue === first ? 'new-control' : queue === later ? 'repeated-row' : 'combination'
      queue.push([node, action])
      seenControls.add(key)
      if (action.rowGroup) seen.add(action.rowGroup)
    }
  }
  return first.concat(combinations, later)
}

function publicStateOf(state, paired) {
  const { controlTokens: _controlTokens, ...semantic } = state.semantic
  return {
    id: state.id,
    name: state.name,
    entry: state.id === 'S0',
    url: state.url,
    title: state.title,
    depth: state.depth,
    discoveredAtMs: state.discoveredAtMs,
    verificationStatus: state.verificationStatus,
    parentStateId: state.parentId || '',
    headings: state.headings,
    overlayLabels: state.overlayLabels,
    isOverlay: state.overlayLabels.length > 0,
    textSample: state.textSample,
    pathSummary: state.pathClicks.map((click) => click.label || shortSelector(click.selector)),
    pathActions: buildPathActions(state.pathClicks),
    ...(paired ? {
      semantic,
      scroll: state.scroll,
      replay: { key: state.verificationKey, clicks: state.pathClicks.map(({ selector, label, type, value, key, scroll }) => ({ selector, label, type, value, key, scroll })) },
      initialTrace: state.initialTrace, verificationTrace: state.verificationTrace, verificationError: state.verificationError,
    } : {}),
    screenshot: state.screenshot || '',
    screenshotPath: state.screenshotPath || '',
    replayable: state.replayable !== false,
    pathVerified: state.pathVerified === true,
    actionCount: Array.isArray(state.actions) ? state.actions.length : 0,
    actionTotal: Number.isInteger(state.actionTotal) ? state.actionTotal : 0,
    ...(paired && state.actionScan ? { actionScan: scanDiagnostics(state) } : {}),
  }
}

function scanDiagnostics(state) {
  if (!state.actionScan) return undefined
  const decisions = state.actions.map((a, index) => ({ index, id: digest(actionKey(a)), type: a.type || 'click',
    scope: digest(a.scope || ''), context: digest(JSON.stringify(a.context || [])), priority: a.priority,
    score: a.score, scrollSteps: a.scroll?.length || 0, ...(a.result || { effect: 'pending' }) }))
  return { ...state.actionScan, decisions }
}

function buildPathActions(clicks) {
  const actions = []
  for (const click of clicks) {
    for (const step of click.scroll || []) actions.push({ type: 'scroll', ...step })
    actions.push({ type: click.type || 'click', selector: click.selector,
      ...(click.value !== undefined ? { value: click.value } : {}), ...(click.key ? { key: click.key } : {}) })
    actions.push({ type: 'wait', ms: WAIT_AFTER_CLICK_MS })
  }
  return actions
}

function buildStats(values) {
  const edgeEffects = values.edges.reduce((counts, edge) => {
    counts[edge.effect] = (counts[edge.effect] || 0) + 1
    return counts
  }, {})
  return {
    stateCount: values.states.length,
    edgeCount: values.edges.length,
    transitionCount: values.edges.filter((edge) => typeof edge.to === 'string').length,
    probeCount: values.probeCount,
    clickFailureCount: values.clickFailureCount,
    pathReplayFailureCount: values.pathReplayFailureCount,
    externalNavigationCount: values.externalNavigationCount,
    blockedCandidateCount: values.blockedCandidateCount,
    dialogCount: values.dialogCount,
    popupCount: values.popupCount,
    edgeEffects,
    elapsedMs: values.elapsedMs,
  }
}

function buildSummary(stats, truncated) {
  const duration = formatDuration(stats.elapsedMs)
  let summary = `从设计稿入口自动发现 ${stats.stateCount} 个界面状态、${stats.transitionCount} 个状态跳转，尝试 ${stats.probeCount} 次交互，耗时 ${duration}。`
  if (truncated.timedOut) summary += '探索达到时间上限，当前是部分结果。'
  else if (truncated.finishedEarly) summary += '已提前结束探索，保留当前结果。'
  else if (truncated.maxDepth === 0 || truncated.maxStates === 1) summary += '按设置只采集入口，不执行点击。'
  else if (truncated.reachedMaxStates) summary += '探索达到状态数量上限，当前是部分结果。'
  else if (truncated.reachedMaxDepth) summary += '探索达到深度上限，更深层的状态没有继续展开。'
  else if (stats.stopReason === 'queue-exhausted') summary += '可探索的候选动作已处理完毕，时限是上限，不代表所有业务状态均已覆盖。'
  else summary += '部分动作受限或执行失败，结果可能不完整。'
  return summary
}

function variantOf(facets, base, action) {
  const labels = facets.filter((f) => !base.includes(f)).map((f) => {
    if (/^(collapsed|view):/.test(f) || f.startsWith('expanded:退出')) return action?.label
    return f.slice(f.indexOf(':') + 1)
  }).filter(Boolean)
  return [...new Set(labels)].slice(0, 3).join(' · ') || action?.label || ''
}

function detailKeyOf(capture) {
  return hashText(`${capture.structureHash}\n${capture.dataHash}`)
}

function stateNameOf(capture, id) {
  const heading = capture.semantic?.mainHeadings?.find((h) => h !== capture.semantic.entityLabel)
  const candidates = [
    capture.overlayLabels?.[0],
    capture.semantic?.activeTab && heading && /名单|列表|明细|roster|\blist\b/i.test(heading) ? heading : '',
    capture.semantic?.activeTab,
    capture.semantic?.mainHeadings?.[0],
    capture.headings?.[0],
    capture.title,
    capture.textSample?.split(' ').slice(0, 10).join(' '),
  ]
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim() !== '') return clip(candidate.trim(), 80)
  }
  return `状态 ${id}`
}

function shortSelector(selector) {
  const value = String(selector || '')
  return value.length > 48 ? `${value.slice(0, 45)}…` : value
}

function formatDuration(milliseconds) {
  if (milliseconds < 60000) return `${(milliseconds / 1000).toFixed(1)} 秒`
  const minutes = Math.floor(milliseconds / 60000)
  const seconds = Math.round((milliseconds % 60000) / 1000)
  return `${minutes} 分 ${seconds} 秒`
}

function isExternalDestination(baseUrl, targetUrl) {
  try {
    const base = new URL(baseUrl)
    const target = new URL(targetUrl)
    if (base.protocol === 'file:') return target.protocol !== 'file:'
    if (base.protocol === 'http:' || base.protocol === 'https:') {
      return target.origin !== base.origin
    }
    return false
  } catch {
    return false
  }
}

function hashText(value) {
  return createHash('sha256').update(String(value)).digest('hex')
}

function readDesignUrl(value) {
  const url = requiredString(value, 'designUrl')
  if (url.length > 4096) throw new Error('designUrl 不能超过 4096 个字符')
  if (!isEntryReference(url)) {
    throw new Error('designUrl 必须是 http(s)、file:// URL 或本地 HTML 绝对路径')
  }
  return url
}

function requiredString(value, name) {
  if (typeof value !== 'string' || value.trim() === '') throw new Error(`${name} 必须是非空字符串`)
  return value.trim()
}

function readNonEmptyString(value, fallback, name, maxLength) {
  if (value === undefined || value === null) return fallback
  if (typeof value !== 'string') throw new Error(`${name} 必须是字符串`)
  const trimmed = value.trim()
  if (trimmed === '') throw new Error(`${name} 不能为空`)
  if (trimmed.length > maxLength) throw new Error(`${name} 不能超过 ${maxLength} 个字符`)
  return trimmed
}

function boundedInteger(value, fallback, min, max, name) {
  if (value === undefined || value === null) return fallback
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
    throw new Error(`缺少 playwright-core 依赖，请在插件目录安装依赖后再试。${messageOf(error)}`)
  }
}

function clip(value, length) {
  return value.length > length ? `${value.slice(0, length - 3)}...` : value
}

function errorMessage(error) {
  return error instanceof Error ? error.message : String(error)
}

function messageOf(error) {
  return errorMessage(error)
}

function createAbortError() {
  const error = new Error('design_fidelity_explore 已取消')
  error.name = 'AbortError'
  return error
}

function ensureActive(signal) {
  if (signal?.aborted) throw createAbortError()
}
