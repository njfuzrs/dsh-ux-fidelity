const GENERIC_LABELS = new Set([
  '页面', '初始页面', '分析', '详情', '列表', '弹窗', '提示', '暂无数据', '查看', '关闭', '更多',
  'page', 'initial page', 'analysis', 'details', 'list', 'dialog', 'alert', 'more', 'close',
])
const DETAIL_LABEL = /(?:个体分析|学生详情|个人详情|\bindividual analysis\b|\bstudent (?:details?|profile)\b)/u
const EMPTY_LABEL = /(?:请选择(?:一个|一位)?学生|请从.{0,12}选择学生|未选择学生|尚未选择学生|暂无数据|暂无.{0,12}(?:结果|记录)|无(?:匹配)?结果|\b(?:please )?(?:select|choose) a student\b|\bno (?:data|results)\b)/u
const CLOSE_ACTION = /^(?:关闭|关掉|收起|取消|我已了解|我知道了|知道了|close\b|dismiss\b|understood\b|got it\b|[×✕x]$)/iu
const MIN_CANDIDATE_SCORE = 3
const MIN_READY_SCORE = 7
const CONFIDENCE_MARGIN = 3
const stateOrder = new Intl.Collator('en', { numeric: true })

function text(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function key(value) {
  return text(value).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
}

function label(value, entity = '') {
  const normalized = key(value)
  return normalized && normalized !== entity && !GENERIC_LABELS.has(normalized) ? normalized : ''
}

function labels(values, entity) {
  return (Array.isArray(values) ? values : []).map((value) => label(value, entity)).filter(Boolean)
}

function actionKey(value, entity) {
  const caption = text(value)
  // Without an accessible label the explorer may use a selector as the path caption.
  if (/^(?:[#.\[]|https?:|file:)|:nth-(?:child|of-type)\(|\s>\s/iu.test(caption)) return ''
  const action = key(caption).replace(/^(?:查看|进入|打开|切换到|(?:open|view|go to)\s+)/u, '')
  return label(entity ? action.replace(entity, '') : action)
}

function describe(state) {
  const semantic = state.semantic ?? {}
  const entity = text(semantic.entityLabel).normalize('NFKC').toLowerCase().replace(/\s+/gu, ' ')
  const entityKey = text(semantic.entityKey).normalize('NFKC')
  const nameKey = key(entity)
  const activeName = text(semantic.activeTab)
  const active = label(activeName, nameKey)
  const mainHeadings = labels(semantic.mainHeadings, nameKey)
  const headings = labels(state.headings, nameKey)
  const title = key(state.title)
  const stateName = key(state.name) === title ? '' : label(state.name, nameKey)
  const primary = mainHeadings[0] || stateName || headings[0] || ''
  const overlayLabels = labels(state.overlayLabels)
  const overlay = state.isOverlay === true || Boolean(state.overlayLabels?.length)
  const detail = Boolean(semantic.isDetail || entity || entityKey || [active, primary].some((value) => DETAIL_LABEL.test(value)))
  const empty = Boolean(text(semantic.emptyLabel) || (!entity && !entityKey && (
    [state.name, ...(state.headings || [])].some((value) => EMPTY_LABEL.test(key(value)))
    || (detail && EMPTY_LABEL.test(key(state.textSample)))
  )))
  const path = Array.isArray(state.pathSummary) ? state.pathSummary : []
  const mainName = semantic.mainHeadings?.find((item) => label(item, nameKey))
  const variant = key(semantic.variant)
  const name = overlay
    ? text(state.overlayLabels?.[0]) || text(state.name)
    : (variant || (active && stateName && stateName === primary && primary !== active) ? text(state.name) : '')
      || (active ? activeName : text(mainName)) || text(state.name) || text(state.headings?.[0])
  return {
    id: state.id,
    name: `${name || '页面'}${!overlay && empty && !EMPTY_LABEL.test(key(name)) ? ' · 空态' : ''}`,
    entry: state.entry === true || state.id === 'S0',
    parentId: state.parentStateId || '',
    depth: Number.isInteger(state.depth) ? state.depth : 0,
    kind: overlay ? 'overlay' : empty ? 'empty' : detail ? 'detail' : 'page',
    active,
    variant,
    primary,
    fallbackName: key(state.name || state.title),
    headings: mainHeadings.length ? mainHeadings : headings,
    overlayLabels,
    entity,
    entityKey,
    lastAction: actionKey(path.at(-1), nameKey),
    earlierActions: path.slice(0, -1).map((value) => actionKey(value, nameKey)).filter(Boolean),
    closesOverlay: CLOSE_ACTION.test(text(path.at(-1))),
    usable: !semantic.loadError && state.replayable !== false && Boolean(text(state.screenshot) || text(state.screenshotUrl)),
  }
}

function byOrder(left, right) {
  return left.depth - right.depth || stateOrder.compare(left.id, right.id)
    || left.id.localeCompare(right.id, 'en')
}

function readSide(side) {
  const byId = new Map()
  for (const state of side?.states ?? []) {
    if (text(state?.id) && !byId.has(state.id)) byId.set(state.id, describe(state))
  }
  const states = [...byId.values()].sort(byOrder)
  return { states, byId, entry: states.find((state) => state.entry), error: side?.status === 'error' }
}

function same(left, right) {
  return Boolean(left && left === right)
}

function overlap(left, right) {
  return left.some((value) => right.includes(value))
}

function closeLabels(left, right) {
  if (!left || !right || left === right) return false
  const shorter = left.length < right.length ? left : right
  const longer = left.length < right.length ? right : left
  return shorter.length >= 3 && shorter.length >= longer.length * 0.6
    && (/\p{Script=Han}/u.test(shorter) ? longer.includes(shorter) : ` ${longer} `.includes(` ${shorter} `))
}

function samePageLabel(left, right) {
  if (left.active && right.active) return left.active === right.active
  return same(left.active, right.active) || same(left.primary, right.primary)
    || same(left.active, right.primary) || same(left.primary, right.active)
}

function sameSample(left, right) {
  if (left.entityKey && right.entityKey) return left.entityKey === right.entityKey
  if (left.entity && right.entity) return left.entity === right.entity
  return undefined
}

function differentEntryStates(left, right) {
  if (left.kind !== right.kind && (['overlay', 'empty'].includes(left.kind)
    || ['overlay', 'empty'].includes(right.kind))) return true
  if (left.active && right.active && left.active !== right.active) return true
  if (sameSample(left, right) === false) return true
  if (left.overlayLabels.length && right.overlayLabels.length && !overlap(left.overlayLabels, right.overlayLabels)) return true
  return !samePageLabel(left, right) && Boolean(left.primary && right.primary && left.primary !== right.primary)
}

function candidateFor(design, app, designParent, appParent, reject = () => null) {
  if ((design.kind === 'overlay') !== (app.kind === 'overlay')) return reject('overlay-kind-mismatch')
  if ((design.kind === 'empty') !== (app.kind === 'empty')) return reject('empty-kind-mismatch')

  const overlayMatch = overlap(design.overlayLabels, app.overlayLabels)
  const overlayConflict = design.overlayLabels.length > 0 && app.overlayLabels.length > 0 && !overlayMatch
  const activeMatch = same(design.active, app.active)
  const activeConflict = Boolean(design.active && app.active && !activeMatch)
  const variantMatch = same(design.variant, app.variant)
  const variantConflict = design.variant !== app.variant
  const titleMatch = same(design.primary, app.primary)
  const crossMatch = same(design.active, app.primary) || same(design.primary, app.active)
  const titleNear = closeLabels(design.primary, app.primary)
    || design.overlayLabels.some((value) => app.overlayLabels.some((other) => closeLabels(value, other)))
  const terminalMatch = same(design.lastAction, app.lastAction)
  const actionMatchesPage = [app.active, app.primary].some((value) => same(design.lastAction, value))
    || [design.active, design.primary].some((value) => same(app.lastAction, value))
  const parentMatch = designParent && appParent && samePageLabel(designParent, appParent)
  const fallbackMatch = !design.primary && !app.primary && same(design.fallbackName, app.fallbackName)

  // Two dialogs on the same page need independent evidence from their labels or entry actions.
  if (overlayConflict && !titleNear && !terminalMatch) return reject('overlay-label-conflict')
  const weakDialog = design.kind === 'overlay' && !overlayMatch && !terminalMatch
  const primaryScore = Math.max(overlayMatch ? 9 : 0, activeMatch ? 7 : 0,
    titleMatch ? 8 : 0, crossMatch ? 7 : 0, titleNear || fallbackMatch ? 3 : 0)
  const actionScore = terminalMatch ? 4 : actionMatchesPage ? 3 : 0
  if (primaryScore === 0 && actionScore === 0) return reject('no-label-or-action-evidence')

  let score = primaryScore + actionScore
  if (variantMatch) score += 6
  if (variantConflict) score -= 4
  if (activeMatch && titleMatch && design.primary !== design.active) score += 2
  if (parentMatch) score += 3
  if (overlap(design.earlierActions, app.earlierActions)) score += 1

  // The baseline business view can be revealed by closing a dialog on just one side.
  const uncoveredEntry = (activeMatch || titleMatch || crossMatch) && (
    (app.entry && designParent?.entry && designParent.kind === 'overlay' && design.closesOverlay)
    || (design.entry && appParent?.entry && appParent.kind === 'overlay' && app.closesOverlay)
  )
  if (uncoveredEntry) score += 4

  const sample = sameSample(design, app)
  const dataDifferent = sample === false
  if (sample) score += 5
  if (activeConflict) score -= 2

  // Shared tabs can contain separate screens, such as the overview and its roster.
  const subviewConflict = !uncoveredEntry && activeMatch && design.primary && app.primary && !titleMatch && !titleNear
    && !overlap(design.headings, app.headings) && !terminalMatch && sample === undefined && !overlayMatch
    && design.primary !== design.active && app.primary !== app.active
  if (subviewConflict) score -= 2
  return score >= MIN_CANDIDATE_SCORE ? {
    design, app, score, dataDifferent,
    evidence: {
      overlayMatch, activeMatch, titleMatch, crossMatch, titleNear,
      terminalMatch, actionMatchesPage, parentMatch, fallbackMatch,
      sample, activeConflict, overlayConflict, subviewConflict, uncoveredEntry, variantMatch, variantConflict,
    },
    confident: primaryScore >= MIN_READY_SCORE && score >= MIN_READY_SCORE
      && !activeConflict && !variantConflict && !overlayConflict && !weakDialog && !subviewConflict && design.kind === app.kind,
  } : reject('below-score-threshold')
}

function clearWinner(ranked) {
  return ranked.length < 2 || ranked[0].score - ranked[1].score >= CONFIDENCE_MARGIN
}

function reasonForMissing(side) {
  return side.error ? 'side-unavailable' : 'not-discovered'
}

function baselinePair(design, app) {
  const pair = {
    id: 'entry', name: '初始页面', designId: design.entry?.id ?? null, appId: app.entry?.id ?? null,
    status: 'unmatched', candidateAppIds: [],
  }
  if (!design.entry || !app.entry) {
    pair.reason = design.error || app.error ? 'side-unavailable' : 'not-discovered'
  } else if (!design.entry.usable || !app.entry.usable) {
    pair.status = 'review'
    pair.reason = 'unreplayable'
  } else {
    pair.status = 'ready'
    if (differentEntryStates(design.entry, app.entry)) pair.reason = 'entry-state-different'
  }
  return pair
}

/**
 * Pair independently explored states using semantic evidence.
 * State IDs in a pair are local to their side. Only the entry pair may reuse a state
 * assigned to a business pair. Other assignments need a clear winner on both sides.
 * @param {{status: string, states: object[]}} designSide
 * @param {{status: string, states: object[]}} appSide
 */
export function pairExploredStates(designSide, appSide) {
  const design = readSide(designSide)
  const app = readSide(appSide)
  const pairs = design.entry || app.entry ? [baselinePair(design, app)] : []
  const reuseEntry = Boolean(design.entry && app.entry && differentEntryStates(design.entry, app.entry))
  const designStates = design.states.filter((state) => state !== design.entry || reuseEntry)
  const appStates = app.states.filter((state) => state !== app.entry || reuseEntry)
  const byDesign = new Map(designStates.map((state) => [state.id, []]))
  const byApp = new Map(appStates.map((state) => [state.id, []]))

  for (const left of designStates) {
    for (const right of appStates) {
      if (left === design.entry && right === app.entry) continue
      const candidate = candidateFor(left, right, design.byId.get(left.parentId), app.byId.get(right.parentId))
      if (!candidate) continue
      byDesign.get(left.id).push(candidate)
      byApp.get(right.id).push(candidate)
    }
  }
  for (const list of byDesign.values()) list.sort((a, b) => b.score - a.score || byOrder(a.app, b.app))
  for (const list of byApp.values()) list.sort((a, b) => b.score - a.score || byOrder(a.design, b.design))

  const assignedApps = new Map()
  for (const choices of byDesign.values()) {
    const best = choices[0]
    if (!best?.confident || !clearWinner(choices)) continue
    const competition = byApp.get(best.app.id)
    if (competition[0] === best && clearWinner(competition)) assignedApps.set(best.app.id, best)
  }

  for (const state of designStates) {
    const choices = byDesign.get(state.id)
    const available = choices.filter(({ app: right }) => !assignedApps.has(right.id)
      || assignedApps.get(right.id).design === state)
    const best = available[0]
    if (!best && state === design.entry) continue
    const match = best && assignedApps.get(best.app.id) === best
    const candidates = available.filter(({ app: right }) => right.usable).map(({ app: right }) => right.id)
    const pair = {
      id: `design:${state.id}`, name: state.name, designId: state.id, appId: match ? best.app.id : null,
      status: 'unmatched', candidateAppIds: candidates,
    }

    if (match) {
      pair.status = 'review'
      if (!state.usable || !best.app.usable) pair.reason = 'unreplayable'
      else if (best.dataDifferent) pair.reason = 'data-different'
      else pair.status = 'ready'
    } else if (best) {
      pair.status = 'review'
      const competition = byApp.get(best.app.id)
      if (!state.usable || candidates.length === 0) pair.reason = 'unreplayable'
      else pair.reason = !clearWinner(available) || !clearWinner(competition) ? 'ambiguous' : 'uncertain'
    } else {
      pair.reason = reasonForMissing(app)
    }
    pairs.push(pair)
  }

  for (const state of appStates) {
    if (state === app.entry || assignedApps.has(state.id)) continue
    pairs.push({
      id: `app:${state.id}`, name: state.name, designId: null, appId: state.id, status: 'unmatched',
      reason: reasonForMissing(design), candidateAppIds: [],
    })
  }
  return pairs
}

/** Return bounded, explainable candidate evidence for a local debug artifact. */
export function explainPairCandidates(designSide, appSide) {
  const design = readSide(designSide)
  const app = readSide(appSide)
  const candidates = []
  const rejections = new Map()
  const reuseEntry = Boolean(design.entry && app.entry && differentEntryStates(design.entry, app.entry))
  const designStates = design.states.filter((state) => state !== design.entry || reuseEntry)
  const appStates = app.states.filter((state) => state !== app.entry || reuseEntry)
  for (const left of designStates) {
    const reasons = {}
    for (const right of appStates) {
      if (left === design.entry && right === app.entry) continue
      const scored = candidateFor(left, right, design.byId.get(left.parentId), app.byId.get(right.parentId), (reason) => {
        reasons[reason] = (reasons[reason] ?? 0) + 1
        return null
      })
      if (!scored) continue
      candidates.push({
        designId: left.id,
        appId: right.id,
        designName: left.name,
        appName: right.name,
        score: scored.score,
        confident: scored.confident,
        dataDifferent: scored.dataDifferent,
        designUsable: left.usable,
        appUsable: right.usable,
        evidence: scored.evidence,
      })
    }
    rejections.set(left.id, reasons)
  }
  candidates.sort((left, right) => right.score - left.score
    || byOrder(design.byId.get(left.designId), design.byId.get(right.designId))
    || byOrder(app.byId.get(left.appId), app.byId.get(right.appId)))
  return {
    thresholds: { minCandidateScore: MIN_CANDIDATE_SCORE, minReadyScore: MIN_READY_SCORE, confidenceMargin: CONFIDENCE_MARGIN },
    candidates,
    rejectionsByDesignId: Object.fromEntries(rejections),
    designStatesWithoutCandidates: designStates.filter((state) => !candidates.some((item) => item.designId === state.id))
      .map((state) => ({ id: state.id, name: state.name, depth: state.depth, kind: state.kind })),
    appStatesWithoutCandidates: appStates.filter((state) => !candidates.some((item) => item.appId === state.id))
      .map((state) => ({ id: state.id, name: state.name, depth: state.depth, kind: state.kind })),
  }
}
