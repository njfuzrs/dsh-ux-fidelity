import { randomUUID } from 'node:crypto'
import { lstat, mkdir, rename, unlink, writeFile } from 'node:fs/promises'
import { isAbsolute, join } from 'node:path'
import { comparePages, createRunId } from './engine.js'
import { exploreDesign, resolveExploreOptions } from '../exploration/explore.js'
import { assistPairing } from '../pairing/model-pairing.js'
import { explainPairCandidates, pairExploredStates } from '../pairing/pairing.js'
import { assertEntryAddresses, normalizeConfig, SetupError } from '../config/project-config.js'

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

// Older runs do not measure every phase. Missing data is not a measured zero.
function counts(source, keys) {
  return Object.fromEntries(keys.filter((key) => Number.isSafeInteger(source?.[key]) && source[key] >= 0)
    .map((key) => [key, source[key]]))
}

const PHASES = ['open', 'settle', 'replay', 'verify', 'action', 'capture', 'scan', 'screenshot', 'scroll']
const EFFECTS = ['state', 'overlay', 'navigate', 'revisit', 'noop', 'data', 'failed', 'replay-failed', 'external', 'budget', 'time-limit', 'cancelled']
const STOP_REASONS = ['queue-exhausted', 'time-limit', 'user-finish', 'state-limit', 'depth-limit', 'action-limit',
  'scan-limit', 'scroll-limit', 'entry-only', 'incomplete', 'cancelled', 'error']

function verificationOf(state) {
  if (['verified', 'unverified', 'failed', 'entry'].includes(state.verificationStatus)) return state.verificationStatus
  if (state.entry || state.id === 'S0') return 'entry'
  if (state.replayable === false) return 'failed'
  return state.pathVerified === true ? 'verified' : 'unverified'
}

function sideResult(result) {
  const limits = result.truncated || {}
  const stats = result.stats || {}
  const issues = result.issues || {}
  const states = result.states.map((state) => ({
    ...state,
    verificationStatus: verificationOf(state),
    replayable: state.replayable !== false && state.verificationStatus !== 'failed' && !!state.screenshot && !state.semantic?.loadError,
  }))
  const loadErrorCount = states.filter((state) => state.semantic?.loadError).length
  const stopReason = STOP_REASONS.includes(stats.stopReason) ? stats.stopReason : undefined
  const incompleteReasons = Array.isArray(stats.incompleteReasons)
    ? stats.incompleteReasons.filter((reason) => typeof reason === 'string' && /^[a-z][a-z0-9-]{0,64}$/.test(reason)) : []
  const incomplete = limits.timedOut || limits.finishedEarly || limits.reachedMaxDepth || limits.reachedMaxStates || limits.reachedActionLimit || limits.reachedScanLimit
    || limits.reachedScrollLimit || limits.unexpandedStateCount > 0 || stats.scrollFailureCount > 0 || stats.pendingActionCount > 0
    || stats.failedVerificationCount > 0 || incompleteReasons.length > 0 || (stopReason && !['queue-exhausted', 'entry-only'].includes(stopReason))
    || states.some((state) => !state.replayable) || stats.clickFailureCount > 0 || stats.pathReplayFailureCount > 0 || stats.scanFailureCount > 0
  const warnings = (result.warnings || []).map((text) => text.replace(/失败：.*$/s, '失败。'))
  if (loadErrorCount > 0) warnings.push('部分画面显示加载错误，请检查服务和测试数据后重新分析。')
  const structured = [result.truncated, result.stats, result.issues]
    .some((value) => value !== null && typeof value === 'object')
  return {
    status: incomplete ? 'partial' : 'done', states, warnings, ...counts(stats, ['elapsedMs', 'probeCount']),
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
        reachedScrollLimit: limits.reachedScrollLimit === true,
        timedOut: limits.timedOut === true,
        finishedEarly: limits.finishedEarly === true,
        unexpandedStateCount: countOf(limits.unexpandedStateCount),
      },
      stats: {
        ...(stopReason ? { stopReason } : {}), incompleteReasons,
        verifiedStateCount: states.filter((s) => s.verificationStatus === 'verified').length,
        unverifiedStateCount: states.filter((s) => s.verificationStatus === 'unverified').length,
        failedVerificationCount: states.filter((s) => s.verificationStatus === 'failed').length,
        ...counts(stats, ['scanFailureCount', 'scrollFailureCount', 'pendingActionCount', 'lastDiscoveryMs',
          'verifiedStateCount', 'unverifiedStateCount', 'failedVerificationCount', 'policyBlockedRequestCount',
          'scrollStops', 'revealedByScroll', 'skippedEquivalent', 'offscreen', 'edgeCount', 'transitionCount', 'clickFailureCount',
          'pathReplayFailureCount', 'externalNavigationCount', 'blockedCandidateCount', 'dialogCount', 'popupCount']),
        ...(stats.edgeEffects ? { edgeEffects: counts(stats.edgeEffects, EFFECTS), revisitCount: countOf(stats.edgeEffects.revisit) } : {}),
        ...(stats.phaseMs ? { phaseMs: counts(stats.phaseMs, PHASES) } : {}),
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
  const states = side.states.map(({ id, name, entry, isOverlay, screenshotPath, replayable, verificationStatus, discoveredAtMs, pathSummary, depth, replay }) => ({
    id, name, entry: entry === true, isOverlay: isOverlay === true, screenshotPath: screenshotPath || '', replayable, verificationStatus,
    ...counts({ discoveredAtMs }, ['discoveredAtMs']),
    depth: Number.isInteger(depth) ? depth : 0,
    pathSummary: (pathSummary || []).map((step, index) => (replay ? replay.clicks?.[index]?.label : step) || '打开控件'),
  }))
  return { ...side, states }
}

/** Host-only bounded cache. Browser and agent submit IDs, never executable
 * actions or a new set of URLs in place of a previously previewed pair. */
export function createPageAnalyses({ runExplore = exploreDesign, runCheck = comparePages, rank } = {}) {
  const snapshots = new Map()

  async function analyze(options, { signal, finishSignal, progress } = {}) {
    const { designUrl, appUrl, modelAssist, pairingModel, ...shared } = options
    const startedAt = Date.now()
    const analysisId = randomUUID()
    const taskDir = join(options.reportRoot, createRunId())
    const diagnostics = {
      version: 1, analysisId, startedAt: new Date(startedAt).toISOString(), status: 'error',
      input: {
        designUrl: entryOrigin(designUrl), appUrl: entryOrigin(appUrl),
        ...counts(shared, ['width', 'height', 'threshold', 'maxDepth', 'maxStates', 'maxActionsPerState', 'maxDurationMs']),
        locale: /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(shared.locale) ? shared.locale : undefined,
        colorScheme: ['light', 'dark'].includes(shared.colorScheme) ? shared.colorScheme : undefined,
        modelAssist: !!modelAssist,
      },
      sides: {}, comparisons: [],
      notes: ['仅保留诊断元数据，不包含页面正文、表单值、路径标签和原始异常。原始截图和探索结果可能含敏感信息，请勿直接分享。',
        '规则候选仅包含达到最低候选分的状态组合；其余组合可能因页面类型冲突或分数不足被过滤。'],
    }
    const status = { design: 'running', app: 'running', designCount: 0, appCount: 0 }
    const activity = {}
    const notify = (phase = 'explore', extra) => {
      if (!progress || signal?.aborted) return
      const deadlines = Object.values(activity).map((item) => item.deadline).filter(Number.isFinite)
      const remainingMs = deadlines.length ? Math.max(0, Math.max(...deadlines) - Date.now()) : undefined
      progress({ type: 'progress', phase, ...status, activity: { ...activity }, remainingMs, ...extra })
    }
    async function discover(side, url) {
      let output
      try {
        const result = await runExplore({
          ...shared, designUrl: url, paired: true, runDir: join(taskDir, side), signal, finishSignal,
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
        output = sideResult(result)
        diagnostics.sides[side] = debugSide(result, output)
      } catch (error) {
        output = sideFailure(error)
        const interrupted = signal?.aborted ? 'cancelled' : 'error'
        const partial = error?.partialResult
        const snapshot = Array.isArray(partial?.states) ? debugSide(partial, sideResult(partial)) : {
          stats: { stateCount: status[`${side}Count`], ...counts(activity[side], ['probeCount']) },
        }
        snapshot.status = interrupted
        snapshot.stats.stopReason = !signal?.aborted && snapshot.stats.stopReason === 'time-limit' ? 'time-limit' : interrupted
        if (!signal?.aborted) snapshot.error = output.error
        diagnostics.sides[side] = snapshot
      }
      status[side] = output.status
      status[`${side}Count`] = output.states.length
      activity[side] = { probeCount: output.probeCount, error: output.error, timedOut: output.limits?.timedOut }
      notify()
      return output
    }
    try {
      signal?.throwIfAborted()
      notify()
      const [design, app] = await Promise.all([discover('design', designUrl), discover('app', appUrl)])
      signal?.throwIfAborted()
      notify('pair')
      const pairs = pairExploredStates(design, app)
      const pairingDiagnostics = explainPairCandidates(design, app)
      const model = await assistPairing({ enabled: modelAssist, requested: pairingModel, rank, pairs,
        diagnostics: pairingDiagnostics, design, app, signal,
        onRank: (count) => notify('model', { count }),
      })
      signal?.throwIfAborted()
      diagnostics.pairing = debugPairing(pairs, pairingDiagnostics, model)
      const targets = (side) => new Map(side.states.filter((s) => s.replayable && s.replay)
        .map((s) => [s.id, { actions: s.pathActions, replay: s.replay }]))
      snapshots.set(analysisId, {
        options, taskDir, reportSeq: 0, diagnostics, debugWrite: Promise.resolve(),
        design: targets(design), app: targets(app),
      })
      if (snapshots.size > MAX_SNAPSHOTS) snapshots.delete(snapshots.keys().next().value)
      const modelSelection = model.provider && model.model ? { provider: model.provider, model: model.model } : pairingModel
      diagnostics.status = design.status === 'error' && app.status === 'error' ? 'error'
        : design.status === 'done' && app.status === 'done' ? 'done' : 'partial'
      return { analysisId, pairs, modelStatus: model.status, ...(modelSelection ? { modelSelection } : {}),
        sides: { design: presentSide(design), app: presentSide(app) } }
    } finally {
      // Preserve a snapshot even if pairing is cancelled, a side failed before
      // its first screenshot, or the user never starts a comparison.
      if (signal?.aborted) diagnostics.status = 'cancelled'
      diagnostics.elapsedMs = Date.now() - startedAt
      diagnostics.generatedAt = new Date().toISOString()
      await saveDiagnostics(taskDir, diagnostics, { createRoot: runExplore === exploreDesign })
    }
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
      comparisons.push({ designId, appId, startedAt: new Date(start).toISOString(), elapsedMs: Date.now() - start,
        ...result, timings: counts(result.timings, COMPARE_STAGES),
        failedStage: COMPARE_STAGES.includes(result.failedStage) ? result.failedStage : undefined })
      if (comparisons.length > 100) comparisons.shift()
      // A later failed attempt should still update the most recent successful
      // report. Only the host-generated path is ever a write destination.
      if (reportPath === join(reportDir, 'report.html')) session.latestReport = reportDir
      const latestReport = session.latestReport
      session.debugWrite = session.debugWrite.then(() => saveDiagnostics(session.taskDir, session.diagnostics, { latestReport }))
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

const COMPARE_STAGES = ['browser-launch', 'capture-design', 'capture-app', 'pixel-diff', 'dom-evidence', 'write-report']
const PROBE_STAGES = [...PHASES, 'open-replay-verify', 'click-settle', 'capture-state', 'screenshot-scan']
const CHANGE_FIELDS = ['activeTab', 'mainHeadings', 'facets', 'controlKey', 'overlayKey', 'isDetail', 'emptyLabel',
  'loadError', 'url', 'overlayLabels', 'structureHash', 'dataHash']
const REJECTIONS = ['occluded', 'policy', 'background', 'disabled', 'external', 'nested', 'unnamed', 'form', 'mutation', 'sensitive', 'selected']
const hashOnly = (value) => typeof value === 'string' && /^[a-f0-9]{16,64}$/.test(value) ? value : undefined
const readiness = (values) => Array.isArray(values) ? values.filter((v) => ['stable', 'busy-limit', 'settle-limit'].includes(v)) : undefined

function debugEnvironment(env) {
  if (!env) return undefined
  const version = (value) => typeof value === 'string' && /^(?:unavailable|\d+(?:\.\d+){1,4}(?:-[\w.-]+)?)$/.test(value) ? value : undefined
  return {
    plugin: version(env.plugin), browser: version(env.browser), playwright: version(env.playwright), node: version(env.node),
    algorithm: hashOnly(env.algorithm), budget: hashOnly(env.budget), dataset: hashOnly(env.dataset) ?? null,
    entry: env.entry && { kind: env.entry.kind === 'file' ? 'file' : 'http', version: hashOnly(env.entry.version) ?? null },
  }
}

function blockedCounts(source) {
  return counts(source, Object.keys(source || {}).filter((key) => /^(?:method|external-navigation):[A-Z]{2,12}$/.test(key)))
}

function debugTrace(trace) {
  return trace && { times: counts(trace.times, PHASES), ...counts(trace, ['retries', 'failures']),
    blocked: blockedCounts(trace.blocked), waits: readiness(trace.waits) }
}

function debugScan(scan) {
  if (!scan) return undefined
  return {
    ...counts(scan, ['blocked', 'scannedElements', 'deferredRepeatedActions', 'skippedExternal', 'scrollStops', 'scrollPending',
      'revealedByScroll', 'offscreen', 'skippedEquivalent', 'scrollTargetCount', 'scrollFailures']),
    rejected: counts(scan.rejected, REJECTIONS), scrollSampled: scan.scrollSampled,
    decisions: scan.decisions?.map((item) => ({ ...counts(item, ['index', 'probeId', 'score', 'scrollSteps']),
      id: hashOnly(item.id), scope: hashOnly(item.scope), context: hashOnly(item.context), type: debugAction(item).type,
      effect: [...EFFECTS, 'pending', 'equivalent'].includes(item.effect) ? item.effect : 'other' })),
    scrollVisits: scan.scrollVisits?.map((v) => ({
      requested: counts(v.requested, ['top', 'left']), axis: v.axis === 'left' ? 'left' : 'top',
      ...counts(v, ['top', 'left', 'max', 'maxLeft', 'waitMs', 'mutations', 'added', 'blocked', 'scannedElements']),
      reason: ['timeout', 'target-unavailable', 'settle-limit', 'dom-stable', 'idle', 'interrupted'].includes(v.reason) ? v.reason : undefined,
      incomplete: v.incomplete === true, rejected: counts(v.rejected, REJECTIONS),
    })),
    skipped: scan.skipped?.map((item) => ({ index: item.index, prior: { state: item.prior?.state, index: item.prior?.index } })),
  }
}

function entryOrigin(value) {
  try {
    const url = new URL(value)
    if (url.protocol === 'http:' || url.protocol === 'https:') return url.origin
  } catch { /* local path */ }
  return 'file:'
}

// Project metadata before retaining the diagnostics in memory. Do not copy
// arbitrary DOM captions, input values, ARIA/data attributes, or raw errors.
function debugAction(action) {
  const type = ['click', 'select', 'fill', 'scroll', 'hover', 'press', 'wait', 'waitFor', 'check'].includes(action.type)
    ? action.type : 'other'
  const simpleId = /^#[a-z][a-z_-]{0,48}\d{0,2}$/i.test(action.selector)
    && !/student|name|phone|email|contact|record|account|entity|user|password|token/i.test(action.selector)
  return { type, ...(type === 'click' && simpleId ? { selector: action.selector } : {}), ...counts(action, ['ms', 'top', 'left']) }
}

function debugSide(result, side) {
  const states = side.states.map((s) => ({
    id: s.id, entry: s.entry, depth: s.depth, parentStateId: s.parentStateId, isOverlay: s.isOverlay,
    replayable: s.replayable, pathVerified: s.pathVerified, verificationStatus: s.verificationStatus,
    pathActions: (s.pathActions || []).map(debugAction), ...counts(s, ['actionCount', 'actionTotal', 'discoveredAtMs']),
    actionScan: debugScan(s.actionScan), initialTrace: debugTrace(s.initialTrace), verificationTrace: debugTrace(s.verificationTrace),
  }))
  const edges = (result.edges || []).map((edge) => ({
    from: edge.from, to: edge.to, action: edge.action && debugAction(edge.action),
    effect: EFFECTS.includes(edge.effect) ? edge.effect : 'other',
    failedStage: PROBE_STAGES.includes(edge.failedStage) ? edge.failedStage : undefined,
    timings: counts(edge.timings, PROBE_STAGES), ...counts(edge, ['elapsedMs', 'probeId', 'retries', 'startedAtMs']),
    priority: ['new-control', 'repeated-row', 'combination'].includes(edge.priority) ? edge.priority : undefined,
    scope: hashOnly(edge.scope), context: hashOnly(edge.context),
    phaseMs: edge.phaseMs && counts(edge.phaseMs, PHASES), readiness: readiness(edge.readiness),
    requests: edge.requests && { blocked: blockedCounts(edge.requests.blocked), ...counts(edge.requests, ['failed']) },
    evidence: edge.evidence && { before: hashOnly(edge.evidence.before), after: hashOnly(edge.evidence.after),
      match: ['observed-scroll-return', 'different-sample-same-template'].includes(edge.evidence.match) ? edge.evidence.match : undefined,
      changed: edge.evidence.changed?.filter((field) => CHANGE_FIELDS.includes(field)) },
  }))
  return {
    status: side.status, stats: { ...side.stats, stateCount: states.length, ...counts(result.stats, ['elapsedMs', 'probeCount']) },
    states, edges, environment: debugEnvironment(result.environment), issues: side.issues, truncated: side.limits, warningCount: side.warnings.length,
  }
}

function debugPairing(pairs, diagnostics, model) {
  const withoutName = ({ name, ...item }) => item
  return {
    pairs: pairs.map(withoutName), model: { status: model.status, elapsedMs: model.elapsedMs,
      evaluatedRows: model.evaluatedRows, suggestions: model.suggestions },
    diagnostics: {
      ...diagnostics,
      candidates: diagnostics.candidates.map(({ designName, appName, ...candidate }) => candidate),
      designStatesWithoutCandidates: diagnostics.designStatesWithoutCandidates.map(withoutName),
      appStatesWithoutCandidates: diagnostics.appStatesWithoutCandidates.map(withoutName),
    },
  }
}

async function writeSnapshot(directory, json) {
  if (!(await lstat(directory)).isDirectory()) return // do not follow a replaced directory
  const temp = join(directory, `.debug-${randomUUID()}.tmp`)
  await writeFile(temp, json, { flag: 'wx', mode: 0o600 })
  try {
    await rename(temp, join(directory, 'debug.json'))
  } catch (error) {
    await unlink(temp).catch(() => {})
    throw error
  }
}

async function saveDiagnostics(taskDir, diagnostics, { createRoot = false, latestReport } = {}) {
  // Host config owns reportRoot. Injected explorers may use a non-existent
  // placeholder root; never create their ancestors or follow report paths.
  if (!isAbsolute(taskDir)) return
  try {
    try { await mkdir(taskDir, { recursive: createRoot, mode: 0o700 }) } catch (error) {
      if (error.code !== 'EEXIST') throw error
    }
    if (!(await lstat(taskDir)).isDirectory()) return
    const json = debugJson({ ...diagnostics, updatedAt: new Date().toISOString() })
    await writeSnapshot(taskDir, json)
    if (latestReport) await writeSnapshot(latestReport, json)
  } catch {
    // A diagnostic write must not mask the original result or abort reason.
  }
}
