/**
 * Design explorer. It treats an HTML prototype as a runnable application:
 * open the entry page, click the visible interactive elements in an isolated
 * browser context, and build a graph of stable UI states and replayable paths.
 *
 * This module has no DSH dependencies. The host tool and the Web page route
 * share it, so the mechanics of exploring and applying a path stay identical.
 */

import { createHash } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

import { createRunId, normalizePageUrl } from './engine.js'
import { captureExplorationState, collectExplorationActions } from './inpage.js'
import { MAX_SCAN_ELEMENTS, captureView, clickView, restrictToViewing, settleView, verifyView, viewKey } from './page-state.js'
import { isEntryReference, normalizeExploreBudget, readProjectConfig, SetupError } from './project-config.js'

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
const MAX_CAPTURE_ELEMENTS = 6000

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
  const runDir = typeof raw.runDir === 'string' && raw.runDir.trim() !== ''
    ? resolve(raw.runDir)
    : join(reportRoot, createRunId())
  const chromium = await loadChromium()
  ensureActive(signal)

  const startedAt = Date.now()
  const states = []
  const stateByKey = new Map()
  const edges = []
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
    timedOut: false,
    unexpandedStateCount: 0,
  }
  let probeCount = 0
  let clickFailureCount = 0
  let pathReplayFailureCount = 0
  let externalNavigationCount = 0
  let blockedCandidateCount = 0
  let budgetStopped = false
  let timedOut = false
  let rootCapture = null
  let browser = null
  let timeoutTimer = null
  let removeAbortListener = () => {}

  try {
    try {
      browser = await chromium.launch({ channel: options.browserChannel, headless: true })
    } catch (error) {
      throw new Error(
        `无法通过 playwright-core 启动浏览器 channel "${options.browserChannel}"。`
        + `请确认本机已安装 Google Chrome，或在插件配置中修改 browserChannel。${messageOf(error)}`,
      )
    }

    const closeOnAbort = () => {
      void browser?.close().catch(() => {})
    }
    if (signal) {
      if (signal.aborted) throw createAbortError()
      signal.addEventListener('abort', closeOnAbort, { once: true })
      removeAbortListener = () => signal.removeEventListener('abort', closeOnAbort)
    }

    const deadline = Date.now() + options.maxDurationMs
    timeoutTimer = setTimeout(() => {
      timedOut = true
      void browser?.close().catch(() => {})
    }, options.maxDurationMs)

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
      ...(paired ? { serviceWorkers: 'block', acceptDownloads: false } : {}),
    }

    function addWarning(key, message) {
      if (warningKeys.has(key)) return
      warningKeys.add(key)
      warnings.push(message)
    }

    function attachPageEvents(context, page) {
      page.on('console', (message) => {
        if (message.type() !== 'error') return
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
        if (code === 'net::ERR_ABORTED') return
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

    async function openPage() {
      const context = await browser.newContext(contextOptions)
      try {
        if (paired) await restrictToViewing(context, designUrl)
        const page = await context.newPage()
        page.setDefaultTimeout(CLICK_TIMEOUT_MS)
        attachPageEvents(context, page)
        const response = await page.goto(designUrl, { waitUntil: 'load', timeout: PAGE_LOAD_TIMEOUT_MS })
        if (paired && response?.status() >= 400) throw new Error(`HTTP ${response.status()}`)
        await (paired ? settleView(page) : settlePage(page))
        return { context, page }
      } catch (error) {
        await context.close().catch(() => {})
        throw error
      }
    }

    async function capturePage(page) {
      if (paired) return captureView(page)
      return await page.evaluate(captureExplorationState, {
        maxText: 4000,
        maxElements: MAX_CAPTURE_ELEMENTS,
      })
    }

    async function writeArtifact(file, data) {
      await mkdir(runDir, { recursive: true, mode: 0o700 })
      await writeFile(join(runDir, file), data)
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

    async function readActions(page) {
      const info = await page.evaluate(collectExplorationActions, {
        maxActions: options.maxActionsPerState,
        maxElements: MAX_SCAN_ELEMENTS,
        navigationOnly: paired,
      })
      blockedCandidateCount += Number.isInteger(info.blocked) ? info.blocked : 0
      if (info.totalActions > options.maxActionsPerState) truncated.reachedActionLimit = true
      if (info.scanTruncated) truncated.reachedScanLimit = true
      return {
        actions: Array.isArray(info.actions) ? info.actions : [],
        totalActions: Number.isInteger(info.totalActions) ? info.totalActions : 0,
        ...(paired ? { actionScan: {
          blocked: info.blocked, scannedElements: info.scannedElements, deferredRepeatedActions: info.deferredRepeatedActions,
          cutoff: info.cutoff,
        } } : {}),
      }
    }

    function makeState(id, capture, depth, pathClicks, parentId, actionsInfo = null, screenshotFile = null) {
      return {
        id,
        screenKey: screenKeyOf(capture),
        dataKey: detailKeyOf(capture),
        name: stateNameOf(capture, id),
        url: capture.url,
        title: capture.title,
        headings: capture.headings,
        overlayLabels: capture.overlayLabels,
        textSample: capture.textSample,
        depth,
        parentId,
        pathClicks,
        ...(paired ? { semantic: capture.semantic, verificationKey: viewKey(capture, true) } : {}),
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
        type: 'click',
        selector: action.selector,
        label: action.label,
        role: action.role,
        tag: action.tag,
        name: action.name,
      }
    }

    function addEdge(from, action, effect, extra = {}) {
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

    async function finishStateArtifacts(state, page) {
      try {
        const screenshotFile = await saveScreenshot(page, state.id)
        state.screenshot = screenshotFile
        state.screenshotPath = join(runDir, screenshotFile)
      } catch (error) {
        if (signal?.aborted) throw createAbortError()
        if (timedOut) throw error
        addWarning(`state-${state.id}-screenshot`, `状态 ${state.id} 截图失败：${describeError(error)}`)
      }
      if (paired || state.depth < options.maxDepth) {
        try {
          const info = await readActions(page)
          // Reaching a leaf at the configured depth doesn't omit a branch.
          if (state.depth === options.maxDepth && info.totalActions > 0) truncated.reachedMaxDepth = true
          state.actions = state.depth < options.maxDepth ? info.actions : []
          state.actionTotal = info.totalActions
          state.actionScan = info.actionScan
        } catch (error) {
          if (signal?.aborted) throw createAbortError()
          if (timedOut) throw error
          addWarning(`state-${state.id}-actions`, `状态 ${state.id} 可点击元素采集失败：${describeError(error)}`)
        }
      }
    }

    let rootOpen = null
    try {
      activity('open')
      rootOpen = await openPage()
      activity('capture')
      rootCapture = await capturePage(rootOpen.page)
      const rootScreenshot = await saveScreenshot(rootOpen.page, 'S0').catch((error) => {
        if (signal?.aborted) throw createAbortError()
        if (timedOut) throw error
        addWarning('state-S0-screenshot', `状态 S0 截图失败：${describeError(error)}`)
        return null
      })
      const rootActions = options.maxDepth > 0 && options.maxStates > 1
        ? await readActions(rootOpen.page).catch((error) => {
          if (signal?.aborted) throw createAbortError()
          if (timedOut) throw error
          addWarning('state-S0-actions', `状态 S0 可点击元素采集失败：${describeError(error)}`)
          return null
        })
        : null
      const root = makeState('S0', rootCapture, 0, [], null, rootActions, rootScreenshot)
      states.push(root)
      raw.onState?.(states.length, root)
      stateByKey.set(root.screenKey, root)
    } catch (error) {
      if (signal?.aborted) throw createAbortError()
      if (timedOut) throw new Error('探索设计稿入口超时，尚未发现任何界面状态。')
      throw new Error(`设计稿入口处理失败（${designUrl}）：${describeError(error)}`)
    } finally {
      if (rootOpen) await rootOpen.context.close().catch(() => {})
    }

    const entryState = states[0]
    const expandedStateIds = new Set()

    async function probeAction(node, action) {
      if (budgetStopped || timedOut) return
      if (signal?.aborted) throw createAbortError()
      probeCount += 1
      activity('replay', action)
      const probeStartedAt = Date.now()
      let stage = 'open-replay-verify'
      let phaseStartedAt = probeStartedAt
      const timings = {}
      const advance = (next) => {
        const now = Date.now()
        timings[stage] = now - phaseStartedAt
        phaseStartedAt = now
        stage = next
      }
      const edge = (effect, extra = {}) => {
        advance('finish')
        addEdge(node.id, action, effect, { ...extra, elapsedMs: Date.now() - probeStartedAt, timings })
      }
      let opened = null

      try {
        let before
        for (let attempt = 0; ; attempt++) {
          try {
            opened = await openPage()
            if (paired) {
              for (const click of node.pathClicks) await clickView(opened.page, click, REPLAY_CLICK_TIMEOUT_MS)
              before = await verifyView(opened.page, node.verificationKey)
            } else {
              await replayPath(opened.page, node.pathClicks)
              before = await capturePage(opened.page)
              if (screenKeyOf(before) !== node.screenKey) throw new Error('状态已变化')
            }
            break
        } catch (error) {
            ensureActive(signal)
            if (timedOut) return
            if (paired && attempt === 0) {
              await opened?.context.close().catch(() => {})
              opened = null
              continue
            }
            pathReplayFailureCount += 1
            // A later probe failing does not erase a verified path. The
            // comparison still checks the exact target in a fresh context.
            node.replayable = paired && node.verifiedByReplay === true
            node.pathVerified = node.replayable
            node.stopProbing = true
            edge('replay-failed', { error: describeError(error) })
            addWarning('path-replay-failed', '部分状态的路径重放失败，相关状态没有继续展开。')
            return
          }
        }
        node.pathVerified = true
        node.verifiedByReplay = true

        advance('click-settle')
        activity('click', action)
        const popupCountBefore = issues.popupCount
        try {
          if (paired) await clickView(opened.page, action, CLICK_TIMEOUT_MS)
          else {
            await clickAction(opened.page, action, CLICK_TIMEOUT_MS)
            await settlePage(opened.page)
          }
        } catch (error) {
          if (signal?.aborted) throw createAbortError()
          if (timedOut) return
          clickFailureCount += 1
          edge('failed', { error: describeError(error), failedStage: stage })
          return
        }

        if (isExternalDestination(designUrl, opened.page.url())) {
          externalNavigationCount += 1
          edge('external', { popup: issues.popupCount > popupCountBefore })
          return
        }

        advance('capture-state')
        let after
        try {
          after = await capturePage(opened.page)
        } catch (error) {
          if (signal?.aborted) throw createAbortError()
          if (timedOut) return
          clickFailureCount += 1
          edge('failed', { error: describeError(error), failedStage: stage })
          return
        }

        const afterScreenKey = screenKeyOf(after)
        const beforeDetailKey = detailKeyOf(before)
        const afterDetailKey = detailKeyOf(after)
        const popup = issues.popupCount > popupCountBefore
        if (afterScreenKey === node.screenKey) {
          const dataChanged = afterDetailKey !== beforeDetailKey
          const effect = dataChanged ? 'data' : 'noop'
          edge(effect, { dataChanged, popup })
          return
        }

        const existing = stateByKey.get(afterScreenKey)
        if (existing) {
          edge('revisit', { to: existing.id, popup })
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
        stateByKey.set(child.screenKey, child)
        advance('screenshot-scan')
        activity('capture')
        try {
          await finishStateArtifacts(child, opened.page)
          raw.onState?.(states.length, child)
        } catch (error) {
          if (signal?.aborted) throw createAbortError()
          if (timedOut) return
          addWarning(`state-${child.id}-artifacts`, `状态 ${child.id} 的截图或动作采集失败：${describeError(error)}`)
        } finally {
          edge(effect, { to: child.id, popup })
        }
      } finally {
        if (timedOut && stage !== 'finish') edge('time-limit', { stoppedAt: stage })
        if (opened) await opened.context.close().catch(() => {})
      }
    }

    for (let index = 0; index < states.length; index += 1) {
      ensureActive(signal)
      if (budgetStopped) break
      const node = states[index]
      if (node.depth >= options.maxDepth) continue
      if (paired) break
      if (states.length >= options.maxStates) {
        truncated.reachedMaxStates = true
        budgetStopped = true
        break
      }
      if (!Array.isArray(node.actions) || node.actions.length === 0) {
        expandedStateIds.add(node.id)
        continue
      }
      for (const action of node.actions) {
        if (paired && node.stopProbing) break
        if (budgetStopped) break
        if (states.length >= options.maxStates) {
          truncated.reachedMaxStates = true
          budgetStopped = true
          break
        }
        if (timedOut) {
          budgetStopped = true
          break
        }
        await probeAction(node, action)
        if (signal?.aborted) throw createAbortError()
        if (timedOut) budgetStopped = true
      }
      expandedStateIds.add(node.id)
    }

    // Round-robin within each depth. Try distinct controls across the whole
    // layer before repeated rows or shared navigation, preserving shortest paths.
    if (paired) {
      for (let depth = 0; depth < options.maxDepth && !budgetStopped && !timedOut; depth++) {
        const layer = states.filter((state) => state.depth === depth)
        if (!layer.length) break
        const pending = new Map(layer.map((node) => [node, node.actions.length]))
        for (const node of layer) if (!node.actions.length) expandedStateIds.add(node.id)
        const probes = layerProbes(layer)
        layerProgress = { depth: depth + 1, total: probes.length, completed: 0 }
        for (const [node, action] of probes) {
          ensureActive(signal)
          if (timedOut) break
          if (node.stopProbing) continue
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
          await probeAction(node, action)
          if (timedOut) break
          layerProgress.completed++
          pending.set(node, pending.get(node) - 1)
          if (!node.stopProbing && pending.get(node) === 0) expandedStateIds.add(node.id)
        }
        if (layerProgress.completed && !timedOut) activity('layerEnd')
      }
    }

    if (!paired && options.maxDepth > 0 && states.some((state) => state.depth >= options.maxDepth)) {
      truncated.reachedMaxDepth = true
    }
    truncated.timedOut = timedOut
    truncated.unexpandedStateCount = states.filter(
      (state) => state.depth < options.maxDepth && !expandedStateIds.has(state.id),
    ).length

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
      addWarning('limit-time', `探索达到时间上限 ${Math.round(options.maxDurationMs / 1000)} 秒，结果是部分结果。`)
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
    const elapsedMs = Date.now() - startedAt
    const publicStates = states.map((state) => publicStateOf(state))
    const stats = buildStats({
      states: publicStates,
      edges,
      probeCount,
      clickFailureCount,
      pathReplayFailureCount,
      externalNavigationCount,
      blockedCandidateCount,
      dialogCount: issues.dialogCount,
      popupCount: issues.popupCount,
      elapsedMs,
    })
    const summary = buildSummary(stats, truncated)
    const resultPath = join(runDir, 'explore.json')
    const result = {
      version: 1,
      generatedAt: new Date().toISOString(),
      design: {
        url: designUrl,
        title: rootCapture?.title || '',
      },
      input: options,
      entryStateId: entryState.id,
      states: publicStates,
      edges,
      stats,
      issues: {
        consoleErrorCount: issues.consoleErrorCount,
        pageErrorCount: issues.pageErrorCount,
        httpErrorCount: issues.httpErrorCount,
        requestFailureCount: issues.requestFailureCount,
        dialogCount: issues.dialogCount,
        popupCount: issues.popupCount,
        crashCount: issues.crashCount,
        samples: issues.samples,
      },
      truncated,
      warnings,
      outputDir: runDir,
      resultPath,
      summary,
    }
    await writeArtifact('explore.json', JSON.stringify(result, null, 2))
    return result
  } finally {
    if (timeoutTimer) clearTimeout(timeoutTimer)
    removeAbortListener()
    await browser?.close().catch(() => {})
  }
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
    stats: {
      stateCount: result.stats.stateCount,
      edgeCount: result.stats.edgeCount,
      transitionCount: result.stats.transitionCount,
      probeCount: result.stats.probeCount,
      clickFailureCount: result.stats.clickFailureCount,
      pathReplayFailureCount: result.stats.pathReplayFailureCount,
      externalNavigationCount: result.stats.externalNavigationCount,
      blockedCandidateCount: result.stats.blockedCandidateCount,
      dialogCount: result.stats.dialogCount,
      popupCount: result.stats.popupCount,
      elapsedMs: result.stats.elapsedMs,
    },
    summary: result.summary,
  }
  if (options.includeGraph === true) {
    summary.edges = Array.isArray(result.edges) ? result.edges : []
  }
  return summary
}

function layerProbes(layer) {
  const first = []
  const later = []
  const seen = new Set()
  const width = Math.max(...layer.map((node) => node.actions.length))
  for (let index = 0; index < width; index++) {
    for (const node of layer) {
      const action = node.actions[index]
      if (!action) continue
      const key = JSON.stringify([action.selector, action.label])
      const repeated = index >= node.actionTotal - (node.actionScan?.deferredRepeatedActions ?? 0)
      const queue = repeated || seen.has(key) ? later : first
      queue.push([node, action])
      seen.add(key)
    }
  }
  return first.concat(later)
}

function publicStateOf(state) {
  return {
    id: state.id,
    name: state.name,
    entry: state.id === 'S0',
    url: state.url,
    title: state.title,
    depth: state.depth,
    parentStateId: state.parentId || '',
    headings: state.headings,
    overlayLabels: state.overlayLabels,
    isOverlay: state.overlayLabels.length > 0,
    textSample: state.textSample,
    pathSummary: state.pathClicks.map((click) => click.label || shortSelector(click.selector)),
    pathActions: buildPathActions(state.pathClicks),
    ...(state.semantic ? {
      semantic: state.semantic,
      replay: { key: state.verificationKey, clicks: state.pathClicks.map(({ selector, label }) => ({ selector, label })) },
    } : {}),
    screenshot: state.screenshot || '',
    screenshotPath: state.screenshotPath || '',
    replayable: state.replayable !== false,
    pathVerified: state.pathVerified === true,
    actionCount: Array.isArray(state.actions) ? state.actions.length : 0,
    actionTotal: Number.isInteger(state.actionTotal) ? state.actionTotal : 0,
    ...(state.actionScan ? { actionScan: state.actionScan } : {}),
  }
}

function buildPathActions(clicks) {
  const actions = []
  for (const click of clicks) {
    actions.push({ type: 'click', selector: click.selector })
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
  let summary = `从设计稿入口自动发现 ${stats.stateCount} 个界面状态、${stats.transitionCount} 个状态跳转，尝试 ${stats.probeCount} 次点击，耗时 ${duration}。`
  if (truncated.timedOut) summary += '探索达到时间上限，当前是部分结果。'
  else if (truncated.finishedEarly) summary += '已提前结束探索，保留当前结果。'
  else if (truncated.maxDepth === 0 || truncated.maxStates === 1) summary += '按设置只采集入口，不执行点击。'
  else if (truncated.reachedMaxStates) summary += '探索达到状态数量上限，当前是部分结果。'
  else if (truncated.reachedMaxDepth) summary += '探索达到深度上限，更深层的状态没有继续展开。'
  return summary
}

async function settlePage(page) {
  await page.waitForTimeout(250)
  await page.waitForLoadState('networkidle', { timeout: 800 }).catch(() => {})
  await page.waitForTimeout(250)
}

async function clickAction(page, action, timeout) {
  await page.locator(action.selector).first().click({ timeout })
}

async function replayPath(page, clicks) {
  for (const click of clicks) {
    await clickAction(page, click, REPLAY_CLICK_TIMEOUT_MS)
    await settlePage(page)
  }
}

function screenKeyOf(capture) {
  if (capture.semantic) return viewKey(capture)
  return hashText(`${capture.url}\n${capture.pageSignature}\n${(capture.overlayLabels || []).join('|')}`)
}

function detailKeyOf(capture) {
  return hashText(`${capture.structureHash}\n${capture.dataHash}`)
}

function stateNameOf(capture, id) {
  const candidates = [
    capture.overlayLabels?.[0],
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
