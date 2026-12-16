import { collectExplorationActions } from '../core/inpage.js'
import { MAX_SCAN_ELEMENTS, scrollView } from './page-state.js'

// One finite sweep per state; each container gets an opportunity before the
// next band of a long list. Always retain the final viewport in sampled lists.
const MAX_STOPS = 16
const MAX_PER_AXIS = 8
const MAX_SAMPLES = 20

export function actionKey(action) {
  return JSON.stringify([action.type || 'click', action.selector, action.label, action.value, action.key])
}

function stopsFor(target, axis) {
  const horizontal = axis === 'left'
  const end = Math.ceil(horizontal ? target.maxLeft || 0 : target.max || 0)
  const position = Math.round(target[axis] || 0)
  if (end <= 0) return { points: [], sampled: false }
  const span = Math.max(1, Math.round((horizontal ? target.width : target.height) * 0.8))
  const desired = Math.ceil(end / span)
  const count = Math.min(MAX_PER_AXIS, desired)
  const points = []
  for (let i = 0; i <= count; i++) {
    const value = Math.round(i * end / count)
    if (Math.abs(value - position) > 1) points.push(value)
  }
  return { points, sampled: desired > count }
}

export async function scanActions(page, { maxActions, navigationOnly, scanScroll, stopping, phase, timeout, onReveal, onInitial }) {
  async function scan() {
    phase('scan')
    return page.evaluate(collectExplorationActions, { maxActions, maxElements: MAX_SCAN_ELEMENTS, navigationOnly, scanScroll })
  }
  let initial = await scan()
  if (!initial.totalActions && initial.rejected?.occluded > 0 && scanScroll && !stopping()) {
    await page.waitForTimeout(300)
    initial = await scan()
  }
  const actions = [...initial.actions]
  const seen = new Map(actions.map((action) => [actionKey(action), action]))
  const queue = []
  const known = new Map()
  const targets = new Set()
  const positions = new Map()
  const prefix = []
  const settledStops = new Set()
  const visits = []
  const rejected = {}
  const samples = []
  const cutoff = [...initial.cutoff]
  let clipped = false, failed = 0, scannedElements = 0, blocked = 0, skippedExternal = 0
  let scanTruncated = false, undisplayed = 0
  function consume(info) {
    scanTruncated ||= info.scanTruncated
    scannedElements += info.scannedElements
    blocked += info.blocked
    skippedExternal += info.skippedExternal
    undisplayed = Math.max(undisplayed, info.totalActions - info.actions.length)
    for (const [key, value] of Object.entries(info.rejected ?? {})) rejected[key] = (rejected[key] ?? 0) + value
    for (const item of info.rejectedSamples ?? []) {
      if (samples.length >= MAX_SAMPLES) break
      if (!samples.some((sample) => sample.reason === item.reason && sample.selector === item.selector)) samples.push(item)
    }
    if (!scanScroll) return
    clipped ||= info.scrollTargetCount > info.scrollTargets.length
    for (const target of info.scrollTargets) {
      targets.add(target.selector)
      for (const axis of ['top', 'left']) {
        const key = JSON.stringify([target.selector, axis])
        const end = axis === 'top' ? target.max : target.maxLeft
        if (!end || end <= (known.get(key) || 0)) continue
        const prior = known.get(key)
        known.set(key, end)
        if (prior !== undefined) {
          // Infinite lists can grow after reaching the original bottom.
          const track = queue.find((q) => q.key === key)
          if (track) track.points.push(Math.ceil(end))
          else queue.push({ key, target, axis, points: [Math.ceil(end)] })
          continue
        }
        const { points, sampled } = stopsFor(target, axis)
        clipped ||= sampled
        if (points.length) queue.push({ key, target, axis, points })
      }
    }
  }
  consume(initial)
  // Publish the screenshot plus an initial frontier before potentially slow
  // scrolling. A synchronous stop here must retain every already known action.
  onInitial?.(initial)
  while (queue.length && visits.length < MAX_STOPS && actions.length < maxActions && !stopping()) {
    const track = queue.shift()
    const { target, axis, points } = track
    const position = positions.get(target.selector) || target
    const step = { selector: target.selector, top: Math.round(position.top || 0), left: Math.max(0, Math.round(position.left || 0)), [axis]: points.shift() }
    const visit = { selector: step.selector, requested: { top: step.top, left: step.left }, axis }
    visits.push(visit)
    phase('scroll')
    try {
      const outcome = await scrollView(page, step, timeout)
      Object.assign(visit, outcome)
      positions.set(target.selector, outcome)
      if (outcome.reason === 'settle-limit' || Math.abs(outcome[axis] - step[axis]) > 2) {
        visit.incomplete = true
        failed++
      }
    } catch (error) {
      if (stopping()) {
        visit.reason = 'interrupted'
        queue.unshift({ ...track, points: [step[axis], ...points] })
        break
      }
      if (page.isClosed()) throw error
      visit.reason = error.name === 'TimeoutError' ? 'timeout' : 'target-unavailable'
      failed++
      continue
    }
    if (points.length) queue.push(track)
    // An idle intermediate band is useful for discovery, not for replay.
    // Keep earlier positions that changed the DOM or loaded the next chunk.
    const last = prefix.at(-1)
    if (last?.selector === step.selector && !settledStops.has(last)) prefix.pop()
    prefix.push(step)
    let more
    try { more = await scan() } catch (error) {
      if (!stopping()) throw error
      visit.reason = 'interrupted'
      break
    }
    if (visit.mutations || more.scrollTargets.some((t) => t.selector === step.selector
      && (t.max > target.max || t.maxLeft > target.maxLeft))) settledStops.add(step)
    consume(more)
    const before = actions.length
    for (const action of more.actions) {
      const key = actionKey(action)
      if (seen.has(key)) continue
      seen.set(key, action)
      if (actions.length >= maxActions) {
        if (cutoff.length < 12) cutoff.push({ role: action.role, score: action.score, reason: 'action-limit' })
      } else actions.push({ ...action, scroll: [...prefix] })
    }
    visit.added = actions.length - before
    if (visit.added && onReveal) {
      phase('capture')
      try { visit.observedKey = await onReveal() } catch (error) {
        if (!stopping()) throw error
        visit.reason = 'interrupted'
        break
      }
    }
    visit.scannedElements = more.scannedElements
    visit.blocked = more.blocked
    visit.rejected = more.rejected
  }
  const totalActions = Math.max(seen.size, initial.totalActions, actions.length + undisplayed)
  return {
    actions, totalActions, scanTruncated, scrollTruncated: clipped || (queue.length > 0 && !stopping()),
    actionScan: { blocked, scannedElements, deferredRepeatedActions: initial.deferredRepeatedActions, cutoff,
      rejected, rejectedSamples: samples, skippedExternal, scrollStops: visits.filter((v) => v.waitMs !== undefined).length, scrollFailures: failed,
      scrollTargetCount: Math.max(targets.size, initial.scrollTargetCount || 0),
      scrollVisits: visits, scrollPending: queue.reduce((sum, track) => sum + track.points.length, 0),
      scrollSampled: clipped, revealedByScroll: actions.length - initial.actions.length,
      offscreen: actions.filter((a) => a.offscreen).length, skippedEquivalent: 0 },
  }
}
