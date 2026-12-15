import { randomUUID } from 'node:crypto'
import { mkdir, rename, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { comparePages, createRunId } from './engine.js'
import { exploreDesign, resolveExploreOptions } from './explore.js'
import { assistPairing } from './model-pairing.js'
import { explainPairCandidates, pairExploredStates } from './pairing.js'
import { assertEntryAddresses, normalizeConfig, SetupError } from './project-config.js'

const MAX_SNAPSHOTS = 32

export async function analysisOptions(input, { browserChannel, reportRoot, threshold }) {
  const config = normalizeConfig(input, { threshold })
  assertEntryAddresses(config)
  const limits = await resolveExploreOptions(input)
  const modelAssist = input.modelAssist === true
  let pairingModel
  if (modelAssist && input.pairingModel !== undefined) {
    const { provider, model } = input.pairingModel ?? {}
    if (![provider, model].every((id) => typeof id === 'string' && id.trim() && id.length <= 512)) {
      throw new SetupError('invalid-pairing-model', '请选择 DSH 列表中的服务商和模型。')
    }
    pairingModel = { provider, model }
  }
  return { ...limits, appUrl: config.appUrl, browserChannel, reportRoot, threshold: config.threshold, modelAssist, pairingModel }
}

function countOf(value) {
  return Number.isInteger(value) && value >= 0 ? value : 0
}

function sideResult(result) {
  const limits = result.truncated || {}
  const stats = result.stats || {}
  const issues = result.issues || {}
  const states = result.states.map((state) => ({
    ...state,
    replayable: state.replayable !== false && !!state.screenshot && !state.semantic?.loadError,
  }))
  const loadErrorCount = states.filter((state) => state.semantic?.loadError).length
  const incomplete = limits.timedOut || limits.reachedMaxDepth || limits.reachedMaxStates || limits.reachedActionLimit || limits.reachedScanLimit
    || states.some((state) => !state.replayable) || stats.clickFailureCount > 0 || stats.pathReplayFailureCount > 0
  const warnings = (result.warnings || []).map((text) => text.replace(/失败：.*$/s, '失败。'))
  if (loadErrorCount > 0) warnings.push('部分画面显示加载错误，请检查服务和测试数据后重新分析。')
  const { elapsedMs, probeCount } = stats
  const structured = [result.truncated, result.stats, result.issues]
    .some((value) => value !== null && typeof value === 'object')
  return {
    status: incomplete ? 'partial' : 'done', states, warnings, elapsedMs, probeCount,
    ...(structured ? {
      limits: {
        ...(Number.isInteger(limits.maxDepth) ? { maxDepth: limits.maxDepth } : {}),
        ...(Number.isInteger(limits.maxStates) ? { maxStates: limits.maxStates } : {}),
        ...(Number.isInteger(limits.maxActionsPerState) ? { maxActionsPerState: limits.maxActionsPerState } : {}),
        ...(Number.isInteger(limits.maxDurationMs) ? { maxDurationMs: limits.maxDurationMs } : {}),
        ...(Number.isInteger(limits.maxScanElements) ? { maxScanElements: limits.maxScanElements } : {}),
        reachedMaxDepth: limits.reachedMaxDepth === true,
        reachedMaxStates: limits.reachedMaxStates === true,
        reachedActionLimit: limits.reachedActionLimit === true,
        reachedScanLimit: limits.reachedScanLimit === true,
        timedOut: limits.timedOut === true,
        unexpandedStateCount: countOf(limits.unexpandedStateCount),
      },
      stats: {
        edgeCount: countOf(stats.edgeCount),
        transitionCount: countOf(stats.transitionCount),
        clickFailureCount: countOf(stats.clickFailureCount),
        pathReplayFailureCount: countOf(stats.pathReplayFailureCount),
        externalNavigationCount: countOf(stats.externalNavigationCount),
        blockedCandidateCount: countOf(stats.blockedCandidateCount),
        dialogCount: countOf(stats.dialogCount),
        popupCount: countOf(stats.popupCount),
      },
      issues: {
        consoleErrorCount: countOf(issues.consoleErrorCount),
        pageErrorCount: countOf(issues.pageErrorCount),
        httpErrorCount: countOf(issues.httpErrorCount),
        requestFailureCount: countOf(issues.requestFailureCount),
        dialogCount: countOf(issues.dialogCount),
        popupCount: countOf(issues.popupCount),
        crashCount: countOf(issues.crashCount),
      },
      loadErrorCount,
    } : {}),
  }
}

function sideFailure(error) {
  const text = error instanceof Error ? error.message : String(error)
  const reason = text.match(/HTTP \d{3}|net::ERR_[A-Z_]+/)?.[0]
  return {
    status: 'error', states: [], warnings: [],
    error: /timed out|timeout|超时/i.test(text) ? '入口加载超时，请重试或增加分析时间。'
      : `未能打开入口${reason ? `（${reason}）` : ''}，请检查地址和运行环境。`,
  }
}

function presentSide(side) {
  const states = side.states.map(({ id, name, entry, isOverlay, screenshotPath, replayable, pathSummary, depth, replay }) => ({
    id, name, entry, isOverlay, screenshotPath, replayable,
    depth: Number.isInteger(depth) ? depth : 0,
    pathSummary: pathSummary.map((step, index) => (replay ? replay.clicks[index]?.label : step) || '打开控件'),
  }))
  return { ...side, states }
}

/** Host-only bounded cache. Browser and agent submit IDs, never executable
 * actions or a new set of URLs in place of a previously previewed pair. */
export function createPageAnalyses({ runExplore = exploreDesign, runCheck = comparePages, rank } = {}) {
  const snapshots = new Map()

  async function analyze(options, { signal, progress } = {}) {
    const { designUrl, appUrl, modelAssist, pairingModel, ...shared } = options
    const status = { design: 'running', app: 'running', designCount: 0, appCount: 0 }
    const activity = {}
    const rawResults = {}
    const notify = (phase = 'explore', extra) => {
      if (!progress || signal?.aborted) return
      const deadlines = Object.values(activity).map((item) => item.deadline).filter(Number.isFinite)
      const remainingMs = deadlines.length ? Math.max(0, Math.max(...deadlines) - Date.now()) : undefined
      progress({ type: 'progress', phase, ...status, activity: { ...activity }, remainingMs, ...extra })
    }
    signal?.throwIfAborted()
    notify()
    const taskDir = join(options.reportRoot, createRunId())
    await mkdir(taskDir, { recursive: true })
    async function discover(side, url) {
      let output
      try {
        const result = await runExplore({
          ...shared, designUrl: url, paired: true, runDir: join(taskDir, side), signal,
          onActivity(update) {
            activity[side] = update
            notify()
          },
          onState(count, state) {
            status[`${side}Count`] = count
            // Send a preview once, after the image is written. Never stream the
            // exploration graph, page contents, selectors or replay actions.
            const preview = state && { side, id: state.id, name: state.name, screenshotPath: state.screenshotPath }
            notify('explore', { preview })
          },
        })
        rawResults[side] = result
        output = sideResult(result)
      } catch (error) {
        output = sideFailure(error)
        rawResults[side] = { status: 'error', error: output.error, detail: String(error?.message ?? error).slice(0, 1000) }
      }
      status[side] = output.status
      status[`${side}Count`] = output.states.length
      activity[side] = { probeCount: output.probeCount, error: output.error, timedOut: output.limits?.timedOut }
      notify()
      return output
    }
    const [design, app] = await Promise.all([discover('design', designUrl), discover('app', appUrl)])
    signal?.throwIfAborted()
    notify('pair')
    const pairs = pairExploredStates(design, app)
    const analysisId = randomUUID()
    const pairingDiagnostics = explainPairCandidates(design, app)
    const model = await assistPairing({ enabled: modelAssist, requested: pairingModel, rank, pairs,
      diagnostics: pairingDiagnostics, design, app, signal,
      onRank: (count) => notify('model', { count }),
    })
    signal?.throwIfAborted()
    const diagnostics = redactDebugData({
      version: 1,
      analysisId,
      generatedAt: new Date().toISOString(),
      input: {
        designUrl: redactUrl(designUrl),
        appUrl: redactUrl(appUrl),
        width: shared.width,
        height: shared.height,
        locale: shared.locale,
        colorScheme: shared.colorScheme,
        maxDepth: shared.maxDepth,
        maxStates: shared.maxStates,
        maxActionsPerState: shared.maxActionsPerState,
        maxDurationMs: shared.maxDurationMs,
        pairingModel,
      },
      sides: rawResults,
      pairing: { pairs, diagnostics: pairingDiagnostics, model },
      comparisons: [],
      notes: [
        '页面状态中的可见文本和路径标签可能含个人或业务信息；该文件仅保存在本地报告目录。',
        '规则候选仅包含达到最低候选分的状态组合；其余组合可能因页面类型冲突或分数不足被过滤。',
      ],
    })
    const targets = (side) => new Map(side.states.filter((s) => s.replayable && s.replay)
      .map((s) => [s.id, { actions: s.pathActions, replay: s.replay }]))
    snapshots.set(analysisId, {
      options, taskDir, reportSeq: 0, diagnostics, debugWrite: Promise.resolve(),
      design: targets(design), app: targets(app),
    })
    if (snapshots.size > MAX_SNAPSHOTS) snapshots.delete(snapshots.keys().next().value)
    const modelSelection = model.provider && model.model ? { provider: model.provider, model: model.model } : pairingModel
    return { analysisId, pairs, modelStatus: model.status, modelSelection, sides: { design: presentSide(design), app: presentSide(app) } }
  }

  async function compare({ analysisId, designId, appId }, signal) {
    const session = snapshots.get(analysisId)
    if (!session) throw new SetupError('analysis-expired', '本次分析已过期，请回到“页面解析”重新分析。', 410)
    const design = session.design.get(designId)
    const app = session.app.get(appId)
    if (!design || !app) throw new SetupError('pair-invalid', '请选择两侧均有截图且可重放的页面。')
    signal?.throwIfAborted()
    const start = Date.now()
    let engineDiagnostics
    const reportDir = join(session.taskDir, `report-${++session.reportSeq}`)
    const record = async (result, reportPath) => {
      const { comparisons } = session.diagnostics
      comparisons.push({ designId, appId, startedAt: new Date(start).toISOString(), elapsedMs: Date.now() - start, ...result })
      if (comparisons.length > 100) comparisons.shift()
      if (typeof reportPath === 'string' && reportPath !== '') {
        session.reportDebugPath = join(dirname(reportPath), 'debug.json')
      }
      session.debugWrite = session.debugWrite.then(async () => {
        if (!session.reportDebugPath) return
        await mkdir(dirname(session.reportDebugPath), { recursive: true })
        const temp = `${session.reportDebugPath}.tmp`
        await writeFile(temp, debugJson(session.diagnostics), { mode: 0o600 })
        await rename(temp, session.reportDebugPath)
      }).catch(() => {
        // A debug snapshot must not turn a completed comparison into a failure.
      })
      await session.debugWrite
    }
    try {
      const result = await runCheck({
        ...session.options, runDir: reportDir, signal, designActions: design.actions, appActions: app.actions,
        verifiedTargets: { design: design.replay, app: app.replay },
        onDiagnostics: (data) => { engineDiagnostics = data },
      })
      await record({ status: 'done', timings: result.diagnostics?.timings, differencePercent: result.diff?.differencePercent,
        regionCount: result.diff?.regionCount, styleFindingCount: result.styleFindingCount, warningCount: result.warnings?.length }, result.reportPath)
      return result
    } catch (error) {
      await record({ status: signal?.aborted ? 'aborted' : 'error', code: error?.code === 'analysis-state-changed' ? error.code : 'compare-failed',
        failedStage: engineDiagnostics?.failedStage, timings: engineDiagnostics?.timings })
      if (error?.code === 'analysis-state-changed') throw new SetupError(error.code, error.message, 409)
      throw error
    }
  }
  return { analyze, compare }
}

export const debugJson = (value) => JSON.stringify(value, null, 2)

function redactUrl(value) {
  try {
    const url = new URL(value)
    url.username = ''
    url.password = ''
    url.search = ''
    url.hash = ''
    return url.toString()
  } catch {
    return String(value).split(/[?#]/u, 1)[0]
  }
}

function redactDebugData(value, field = '') {
  if (typeof value === 'string') return /url/i.test(field) ? redactUrl(value)
    : value.replace(/https?:\/\/[^\s"'<>]+/giu, (url) => redactUrl(url))
  if (Array.isArray(value)) return value.map((item) => redactDebugData(item))
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, redactDebugData(item, key)]))
  }
  return value
}
