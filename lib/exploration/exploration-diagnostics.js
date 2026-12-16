import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const version = require('../../package.json').version
// Environment diagnostics must remain available even with a missing browser dependency.
let playwright = 'unavailable'
try { playwright = require('playwright-core/package.json').version } catch { /* environment.js reports the missing dependency */ }

// Fingerprint the loaded exploration code, not a potentially unrelated HEAD
// (local bundle installations may have uncommitted changes).
export function digest(value) {
  return createHash('sha256').update(value).digest('hex').slice(0, 16)
}

export function runEnvironment(browser, functions, options, entry) {
  return {
    plugin: version, playwright, browser: browser?.version() || 'unavailable',
    algorithm: digest(functions.map(String).join('\n')), node: process.versions.node,
    budget: digest(JSON.stringify([options.width, options.height, options.colorScheme, options.locale,
      options.maxStates, options.maxDepth, options.maxActionsPerState, options.maxDurationMs])),
    entry, dataset: null,
  }
}

export async function sourceVersion(url) {
  if (!url.startsWith('file:')) return { kind: 'http', version: null }
  try {
    const path = new URL(url)
    if (!(await stat(path)).isFile()) return { kind: 'file', version: null }
    const hash = createHash('sha256')
    for await (const chunk of createReadStream(path)) hash.update(chunk)
    return { kind: 'file', version: hash.digest('hex').slice(0, 16) }
  }
  catch { return { kind: 'file', version: null } }
}

// Phases are exclusive within a trace. Totals are worker time; prefetched
// contexts overlap, so worker time must not be presented as wall time.
export function createTrace(phaseMs) {
  const times = {}
  let phase, since = Date.now()
  const enter = (next) => {
    const now = Date.now()
    if (phase) {
      const duration = Math.max(0, now - since)
      phaseMs[phase] = (phaseMs[phase] || 0) + duration
      times[phase] = (times[phase] || 0) + duration
    }
    since = now
    phase = next
  }
  return { enter, times, get phase() { return phase }, blocked: {}, failures: 0, retries: 0, waits: [] }
}

export function changeEvidence(before, after, beforeKey, afterKey) {
  const fields = ['activeTab', 'mainHeadings', 'facets', 'controlKey', 'overlayKey', 'isDetail', 'emptyLabel', 'loadError']
  const changed = fields.filter((k) => JSON.stringify(before.semantic[k]) !== JSON.stringify(after.semantic[k]))
  for (const k of ['url', 'overlayLabels', 'structureHash', 'dataHash']) {
    if (JSON.stringify(before[k]) !== JSON.stringify(after[k])) changed.push(k)
  }
  return { before: beforeKey.slice(0, 16), after: afterKey.slice(0, 16), changed }
}

export function finishStats(stats, { states, truncated, phaseMs, scanFailureCount, policyBlockedRequestCount, outcome }) {
  const count = (predicate) => states.filter(predicate).length
  stats.verifiedStateCount = count((s) => s.verificationStatus === 'verified')
  stats.unverifiedStateCount = count((s) => s.verificationStatus === 'unverified')
  stats.failedVerificationCount = count((s) => s.verificationStatus === 'failed')
  stats.lastDiscoveryMs = states.at(-1)?.discoveredAtMs ?? 0
  stats.phaseMs = { ...phaseMs }
  stats.scanFailureCount = scanFailureCount
  stats.policyBlockedRequestCount = policyBlockedRequestCount
  for (const field of ['scrollStops', 'revealedByScroll', 'offscreen', 'skippedEquivalent', 'scrollFailures']) {
    const total = states.reduce((sum, state) => sum + (state.actionScan?.[field] ?? 0), 0)
    stats[field === 'scrollFailures' ? 'scrollFailureCount' : field] = total
  }
  stats.pendingActionCount = states.reduce((sum, state) => sum + Math.max(0, state.actionTotal
    - (state.actionScan?.skippedEquivalent || 0) - (state.attempted || 0)), 0)
  const entryOnly = truncated.maxDepth === 0 || truncated.maxStates === 1
  const limits = [
    ['time-limit', truncated.timedOut], ['user-finish', truncated.finishedEarly],
    ['state-limit', truncated.reachedMaxStates], ['depth-limit', truncated.reachedMaxDepth],
    ['action-limit', truncated.reachedActionLimit], ['scan-limit', truncated.reachedScanLimit],
    ['scroll-limit', truncated.reachedScrollLimit],
  ].filter(([, present]) => present).map(([key]) => key)
  const reasons = [
    ['scan-failed', scanFailureCount], ['scroll-failed', stats.scrollFailureCount],
    ['action-failed', stats.clickFailureCount], ['replay-failed', stats.pathReplayFailureCount || stats.failedVerificationCount],
    ['screenshot-failed', states.some((s) => !s.screenshot)], ['load-error', states.some((s) => s.semantic?.loadError)],
    ['pending-actions', stats.pendingActionCount], ['verification-pending', stats.unverifiedStateCount],
  ].filter(([, present]) => present).map(([key]) => key)
  const failed = reasons.some((reason) => reason !== 'verification-pending')
  stats.stopReason = outcome || limits[0] || (failed ? 'incomplete' : entryOnly ? 'entry-only' : 'queue-exhausted')
  stats.incompleteReasons = [...new Set([...(outcome ? [outcome] : []), ...limits, ...reasons])]
  return stats
}
