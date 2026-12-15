import { randomUUID } from 'node:crypto'
import { comparePages } from './engine.js'
import { exploreDesign, resolveExploreOptions } from './explore.js'
import { pairExploredStates } from './pairing.js'
import { assertEntryAddresses, normalizeConfig, SetupError } from './project-config.js'

const MAX_SNAPSHOTS = 32

export async function analysisOptions(input, { browserChannel, reportRoot, threshold }) {
  const config = normalizeConfig(input, { threshold })
  assertEntryAddresses(config)
  const limits = await resolveExploreOptions(input)
  return { ...limits, appUrl: config.appUrl, browserChannel, reportRoot, threshold: config.threshold }
}

function sideResult(result) {
  const limits = result.truncated || {}
  const states = result.states.map((state) => ({
    ...state,
    replayable: state.replayable !== false && !!state.screenshot && !state.semantic?.loadError,
  }))
  const incomplete = limits.timedOut || limits.reachedMaxStates || limits.reachedActionLimit || limits.reachedScanLimit
    || states.some((state) => !state.replayable) || result.stats?.clickFailureCount > 0 || result.stats?.pathReplayFailureCount > 0
  const warnings = (result.warnings || []).map((text) => text.replace(/失败：.*$/s, '失败。'))
  if (states.some((state) => state.semantic?.loadError)) warnings.push('部分画面显示加载错误，请检查服务和测试数据后重新分析。')
  return { status: incomplete ? 'partial' : 'done', states, warnings }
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
  const states = side.states.map(({ id, name, entry, isOverlay, screenshotPath, replayable, pathSummary, replay }) => ({
    id, name, entry, isOverlay, screenshotPath, replayable,
    pathSummary: pathSummary.map((step, index) => (replay ? replay.clicks[index]?.label : step) || '打开控件'),
  }))
  return { ...side, states }
}

/** Host-only bounded cache. Browser and agent submit IDs, never executable
 * actions or a new set of URLs in place of a previously previewed pair. */
export function createPageAnalyses({ runExplore = exploreDesign, runCheck = comparePages } = {}) {
  const snapshots = new Map()

  async function analyze(options, { signal, progress } = {}) {
    const { designUrl, appUrl, ...shared } = options
    const status = { design: 'running', app: 'running', designCount: 0, appCount: 0 }
    const notify = (phase = 'explore') => progress?.({ type: 'progress', phase, ...status })
    signal?.throwIfAborted()
    notify()
    async function discover(side, url) {
      let output
      try {
        const result = await runExplore({
          ...shared, designUrl: url, paired: true, signal,
          onState(count) {
            status[`${side}Count`] = count
            notify()
          },
        })
        output = sideResult(result)
      } catch (error) {
        output = sideFailure(error)
      }
      status[side] = output.status
      status[`${side}Count`] = output.states.length
      notify()
      return output
    }
    const [design, app] = await Promise.all([discover('design', designUrl), discover('app', appUrl)])
    signal?.throwIfAborted()
    if (design.status === 'error' && app.status === 'error') {
      throw new SetupError('analysis-failed', `设计稿：${design.error} 实现页面：${app.error}`, 422)
    }
    notify('pair')
    const pairs = pairExploredStates(design, app)
    const analysisId = randomUUID()
    const targets = (side) => new Map(side.states.filter((s) => s.replayable && s.replay)
      .map((s) => [s.id, { actions: s.pathActions, replay: s.replay }]))
    snapshots.set(analysisId, { options, design: targets(design), app: targets(app) })
    if (snapshots.size > MAX_SNAPSHOTS) snapshots.delete(snapshots.keys().next().value)
    return { analysisId, pairs, sides: { design: presentSide(design), app: presentSide(app) } }
  }

  async function compare({ analysisId, designId, appId }, signal) {
    const session = snapshots.get(analysisId)
    if (!session) throw new SetupError('analysis-expired', '本次分析已过期，请回到“页面与状态”重新分析。', 410)
    const design = session.design.get(designId)
    const app = session.app.get(appId)
    if (!design || !app) throw new SetupError('pair-invalid', '请选择两侧均有截图且可重放的页面。')
    signal?.throwIfAborted()
    try {
      return await runCheck({
        ...session.options, signal, designActions: design.actions, appActions: app.actions,
        verifiedTargets: { design: design.replay, app: app.replay },
      })
    } catch (error) {
      if (error?.code === 'analysis-state-changed') throw new SetupError(error.code, error.message, 409)
      throw error
    }
  }
  return { analyze, compare }
}
