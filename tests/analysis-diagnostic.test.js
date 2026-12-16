import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, readdir, realpath, rm, stat, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import test from 'node:test'
import { analysisOptions, createPageAnalyses } from '../lib/core/analysis.js'

async function optionsFor(t) {
  const parent = await realpath(tmpdir())
  const root = await mkdtemp(join(parent, 'dsh-analysis-diagnostics-'))
  t.after(async () => {
    assert.equal(await realpath(root), root)
    assert.equal(dirname(root), parent)
    assert.ok(basename(root).startsWith('dsh-analysis-diagnostics-'))
    await rm(root, { recursive: true, force: true })
  })
  return analysisOptions({
    designUrl: 'http://design.test/student-7744?token=PRIVATE_INPUT', appUrl: 'http://app.test/#/student-7744',
    reportRoot: '/ignored', outputDir: '/ignored', maxDepth: 3,
  }, { browserChannel: 'chrome', reportRoot: root })
}

const snapshot = async (dir) => JSON.parse(await readFile(join(dir, 'debug.json'), 'utf8'))
const state = (id, extra = {}) => ({
  id, entry: id === 'S0', screenshot: `${id}.png`, pathSummary: [], name: `Page ${id}`,
  replay: { key: `key-${id}`, clicks: [] }, replayable: true, ...extra,
})

test('paired analysis saves a private root diagnostic before comparison and forwards measured fields', async (t) => {
  const options = await optionsFor(t)
  let taskDir
  const stats = {
    stopReason: 'queue-exhausted', incompleteReasons: ['scan-failed', 'scroll-failed'],
    edgeEffects: { state: 1, overlay: 1, revisit: 1, failed: 1 }, scanFailureCount: 2, scrollFailureCount: 1,
    policyBlockedRequestCount: 5, pendingActionCount: 4, scrollStops: 7, skippedEquivalent: 1, revealedByScroll: 2,
    probeCount: 4, elapsedMs: 400, lastDiscoveryMs: 225, phaseMs: { open: 170, replay: 125, verify: 10, scroll: 54 },
  }
  const environment = { plugin: '0.1.0', playwright: '1.66.0', browser: '159.0.8154.107', node: '26.3.0',
    budget: 'ab54d27d8ca4321e', algorithm: '6d0341a55f828bce', entry: { kind: 'http', version: null }, dataset: null }
  const runExplore = async ({ runDir }) => {
    taskDir = dirname(runDir)
    const privateText = 'PRIVATE_INPUT'
    return {
      states: [state('S0'), state('S1', {
        name: privateText, pathSummary: [privateText], pathVerified: true, discoveredAtMs: 225,
        textSample: privateText, semantic: { entityLabel: privateText, entityKey: privateText },
        pathActions: [{ type: 'click', selector: '#overview' }, { type: 'fill', value: privateText, selector: '[name="PRIVATE_INPUT"]' }],
        actionScan: { rejected: { policy: 22 }, cutoff: [{ label: privateText }], scrollVisits: [
          { axis: 'top', selector: privateText, waitMs: 250, added: 2, reason: 'dom-stable' },
        ] },
      }), state('S2', { verificationStatus: 'unverified', pathVerified: false })],
      stats, environment: { ...environment, raw: privateText }, truncated: { unexpandedStateCount: 1, reachedScrollLimit: true },
      edges: [{ probeId: 1, from: 'S0', to: 'S1', action: { type: 'select', label: privateText, value: privateText },
        startedAtMs: 7, retries: 1, evidence: { changed: ['overlayLabels', 'facets', privateText] },
        requests: { blocked: { 'method:POST': 3, PRIVATE_INPUT: 10 }, failed: 0 }, readiness: ['stable', privateText],
        timings: { 'open-replay-verify': 200 }, phaseMs: { open: 175, replay: 25 }, effect: 'state', error: privateText }],
      warnings: [privateText], issues: { samples: [{ message: privateText }] },
    }
  }
  const result = await createPageAnalyses({ runExplore }).analyze(options)
  const { app } = result.sides
  assert.equal(app.status, 'partial')
  assert.equal(app.limits.reachedScrollLimit, true)
  assert.equal(app.limits.unexpandedStateCount, 1)
  assert.equal(app.stats.revisitCount, 1)
  for (const [key, value] of Object.entries(stats)) {
    assert.deepEqual(['elapsedMs', 'probeCount'].includes(key) ? app[key] : app.stats[key], value)
  }
  assert.equal(app.stats.verifiedStateCount, 1)
  assert.equal(app.stats.unverifiedStateCount, 1)
  assert.equal(app.stats.failedVerificationCount, 0)
  assert.deepEqual(app.states.map((s) => s.verificationStatus), ['entry', 'verified', 'unverified'])
  assert.equal(app.states[2].replayable, true)
  assert.equal('debugPath' in result, false)
  assert.equal('debugUrl' in result, false)
  assert.equal(dirname(taskDir), options.reportRoot)
  const debug = await snapshot(taskDir)
  assert.equal(debug.status, 'partial')
  assert.equal(debug.analysisId, result.analysisId)
  assert.equal(debug.sides.app.stats.pendingActionCount, 4)
  assert.deepEqual(debug.sides.app.environment, environment)
  assert.deepEqual(debug.sides.app.states[1].actionScan.rejected, { policy: 22 })
  assert.equal(debug.sides.app.states[1].actionScan.scrollVisits[0].added, 2)
  const probe = debug.sides.app.edges[0]
  assert.equal(probe.timings['open-replay-verify'], 200)
  assert.deepEqual([probe.probeId, probe.retries, probe.startedAtMs], [1, 1, 7])
  assert.deepEqual(probe.phaseMs, { open: 175, replay: 25 })
  assert.deepEqual(probe.evidence.changed, ['overlayLabels', 'facets'])
  assert.deepEqual(probe.requests.blocked, { 'method:POST': 3 })
  assert.deepEqual(probe.readiness, ['stable'])
  assert.ok(debug.pairing.diagnostics.candidates.length > 0)
  assert.deepEqual(debug.comparisons, [])
  assert.doesNotMatch(JSON.stringify(debug), /PRIVATE_INPUT|student-7744/)
  assert.equal((await stat(join(taskDir, 'debug.json'))).mode & 0o777, 0o600)
  assert.deepEqual(await readdir(taskDir), ['debug.json'])
})

test('individual failure signals prevent done without treating an unverified legacy path as failed', async (t) => {
  const options = await optionsFor(t)
  for (const reason of [{ stats: { scanFailureCount: 1 } }, { stats: { scrollFailureCount: 1 } },
    { stats: { pendingActionCount: 1 } }, { truncated: { reachedScrollLimit: true } },
    { stats: { incompleteReasons: ['screenshot-failed'] } }, { stats: { stopReason: 'incomplete' } },
    { states: [state('S0'), state('S1', { verificationStatus: 'failed' })] }]) {
    const runExplore = async () => ({ states: [state('S0')], ...reason })
    const { sides } = await createPageAnalyses({ runExplore }).analyze(options)
    assert.equal(sides.app.status, 'partial', JSON.stringify(reason))
    if (reason.states) assert.equal(sides.app.states[1].replayable, false)
  }
  const runExplore = async () => ({ states: [state('S0'), state('S1', { pathVerified: false })], stats: {} })
  const { sides } = await createPageAnalyses({ runExplore }).analyze(options)
  assert.equal(sides.design.stats.unverifiedStateCount, 1)
  assert.equal(sides.design.stats.failedVerificationCount, 0)
  assert.equal(sides.design.stats.verifiedStateCount, 0)
  assert.equal(sides.design.stats.phaseMs, undefined)
  assert.equal(sides.design.stats.pendingActionCount, undefined)
  assert.equal(sides.design.states[1].replayable, true)
})

test('failed and cancelled runs preserve partial evidence, not exception text', async (t) => {
  const options = await optionsFor(t)
  for (const cancelled of [false, true]) {
    const controller = new AbortController()
    let dir
    const service = createPageAnalyses({ runExplore: async ({ runDir }) => {
      dir = dirname(runDir)
      const error = new Error('HTTP 503: PRIVATE_INPUT')
      error.partialResult = { stats: { probeCount: 8 }, states: [state('S0')], edges: [], warnings: ['PRIVATE_INPUT'] }
      if (cancelled) controller.abort()
      throw error
    } })
    const result = service.analyze(options, { signal: controller.signal })
    if (cancelled) await assert.rejects(result, { name: 'AbortError' })
    else assert.equal((await result).sides.app.status, 'error')
    const debug = await snapshot(dir)
    assert.equal(debug.status, cancelled ? 'cancelled' : 'error')
    assert.equal(debug.sides.design.stats.stopReason, debug.status)
    assert.equal(debug.sides.app.stats.probeCount, 8)
    assert.equal(debug.sides.app.states.length, 1)
    assert.doesNotMatch(JSON.stringify(debug), /PRIVATE_INPUT/)
  }
})

test('comparison successes and failures update the root and latest report, never an injected destination', async (t) => {
  const options = await optionsFor(t)
  let taskDir, reportDir
  const other = join(options.reportRoot, 'outside')
  await mkdir(other)
  const service = createPageAnalyses({
    runExplore: async ({ runDir }) => {
      taskDir = dirname(runDir)
      return { states: [state('S0')], stats: { stopReason: 'entry-only' } }
    },
    runCheck: async ({ runDir, onDiagnostics }) => {
      if (runDir.endsWith('report-2')) {
        reportDir = runDir
        await mkdir(runDir)
        return { reportPath: join(runDir, 'report.html') }
      }
      if (runDir.endsWith('report-4')) return { reportPath: join(other, 'report.html') }
      if (runDir.endsWith('report-5')) {
        await symlink(other, runDir, 'dir')
        return { reportPath: join(runDir, 'report.html') }
      }
      onDiagnostics({ failedStage: 'capture-app', timings: { 'capture-app': 91 } })
      throw new Error('PRIVATE_INPUT')
    },
  })
  const result = await service.analyze(options)
  const compare = () => service.compare({ analysisId: result.analysisId, designId: 'S0', appId: 'S0' })
  assert.equal((await snapshot(taskDir)).status, 'done')
  await assert.rejects(compare())
  assert.equal((await snapshot(taskDir)).comparisons[0].failedStage, 'capture-app')
  await compare()
  await assert.rejects(compare())
  const debug = await snapshot(taskDir)
  assert.deepEqual(debug, await snapshot(reportDir))
  assert.deepEqual(debug.comparisons.map((r) => r.status), ['error', 'done', 'error'])
  assert.doesNotMatch(JSON.stringify(debug), /PRIVATE_INPUT/)
  await compare()
  await compare()
  assert.deepEqual(await readdir(other), [])
  assert.equal((await snapshot(taskDir)).comparisons.length, 5)
})
