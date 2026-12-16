import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createServer } from 'node:http'
import { mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import test from 'node:test'
import { exploreDesign } from '../lib/exploration/explore.js'
import { finishStats } from '../lib/exploration/exploration-diagnostics.js'

const chrome = [process.env.CHROME_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable'].some((path) => path && existsSync(path))

async function fixture(t, html) {
  const parent = await realpath(tmpdir())
  const root = await mkdtemp(join(parent, 'ux-explore-progress-'))
  t.after(async () => {
    const owned = await realpath(root)
    assert.equal(owned, root)
    assert.equal(dirname(owned), parent)
    assert.ok(basename(owned).startsWith('ux-explore-progress-'))
    await rm(owned, { recursive: true, force: true })
  })
  const designUrl = join(root, 'entry.html')
  await writeFile(designUrl, '<!doctype html>' + html)
  return { designUrl, reportRoot: root, runDir: join(root, 'result'), paired: true, maxDurationMs: 20000 }
}

test('empty queues cannot mask missing candidates or unfinished replay', () => {
  const state = { screenshot: 'S0.png', verificationStatus: 'unverified', actionTotal: 5, attempted: 2,
    actionScan: { skippedEquivalent: 1, scrollFailures: 1 } }
  const result = finishStats({}, { states: [state], truncated: {}, phaseMs: {}, scanFailureCount: 1 })
  assert.equal(result.stopReason, 'incomplete')
  assert.equal(result.pendingActionCount, 2)
  assert.deepEqual(result.incompleteReasons, ['scan-failed', 'scroll-failed', 'pending-actions', 'verification-pending'])
  const timed = finishStats({}, { states: [state], truncated: { timedOut: true }, phaseMs: {}, scanFailureCount: 1 })
  assert.equal(timed.stopReason, 'time-limit')
  assert.ok(timed.incompleteReasons.includes('scan-failed'))
})

test('cancellation saves a partial graph with pending actions, not a successful run', { skip: !chrome, timeout: 30000 }, async (t) => {
  const options = await fixture(t, '<button>View details</button><button>View summary</button><div style="height:12000px"></div>')
  const abort = new AbortController()
  await assert.rejects(exploreDesign({ ...options, signal: abort.signal, onState: () => abort.abort() }), (error) => {
    assert.equal(error.name, 'AbortError')
    assert.equal(error.partialResult?.stats.stopReason, 'cancelled')
    return true
  })
  const saved = JSON.parse(await readFile(join(options.runDir, 'explore.json'), 'utf8'))
  assert.equal(saved.stats.pendingActionCount, 2)
  assert.equal(saved.stats.probeCount, 0)
  assert.equal(saved.stats.scrollStops, 0)
  assert.ok(saved.states[0].actionScan.scrollPending > 0)
  assert.equal(saved.truncated.unexpandedStateCount, 1)
  assert.equal(saved.stats.stopReason, 'cancelled')
  assert.equal(saved.states[0].actionScan.decisions.filter((d) => d.effect === 'pending').length, 2)
  assert.ok(saved.environment.algorithm && saved.environment.entry.version)
})

test('cancellation interrupts a pending load before a first screenshot exists', { skip: !chrome, timeout: 20000 }, async (t) => {
  const options = await fixture(t, '')
  const abort = new AbortController()
  const server = createServer((_req, response) => {
    response.writeHead(200, { 'content-type': 'text/html' })
    response.write('<main aria-busy="true">Loading')
    abort.abort()
  })
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve))
  t.after(() => {
    server.closeAllConnections()
    return new Promise((resolve) => server.close(resolve))
  })
  const designUrl = `http://127.0.0.1:${server.address().port}/`
  await assert.rejects(exploreDesign({ ...options, designUrl, signal: abort.signal }), { name: 'AbortError' })
  const saved = JSON.parse(await readFile(join(options.runDir, 'explore.json'), 'utf8'))
  assert.equal(saved.stats.stopReason, 'cancelled')
  assert.equal(saved.stats.stateCount, 0)
  assert.equal(saved.stats.probeCount, 0)
})

test('finishing after the first child releases unused lookahead without replaying the other actions', { skip: !chrome, timeout: 30000 }, async (t) => {
  const options = await fixture(t, `<main><h1>Overview</h1>${[1, 2, 3].map((n) =>
    `<button onclick="document.querySelector('h1').innerText='View ${n}'">View ${n}</button>`).join('')}</main>`)
  const finish = new AbortController()
  const result = await exploreDesign({ ...options, finishSignal: finish.signal, onState: (count) => { if (count === 2) finish.abort() } })
  assert.equal(result.stats.stopReason, 'user-finish')
  assert.equal(result.stats.probeCount, 1)
  assert.equal(result.stats.pendingActionCount, 5)
  assert.equal(result.stats.unverifiedStateCount, 1)
  assert.equal(result.states[1].verificationStatus, 'unverified')
})

test('an unavailable entry leaves an error artifact and no fabricated state', { skip: !chrome, timeout: 30000 }, async (t) => {
  const options = await fixture(t, '')
  await assert.rejects(exploreDesign({ ...options, designUrl: join(options.reportRoot, 'missing.html') }))
  const saved = JSON.parse(await readFile(join(options.runDir, 'explore.json'), 'utf8'))
  assert.equal(saved.stats.stopReason, 'error')
  assert.equal(saved.states.length, 0)
  assert.equal(saved.entryStateId, '')
})

test('a visible dialog can settle before background data and verifies in a new context', { skip: !chrome, timeout: 30000 }, async (t) => {
  const options = await fixture(t, `<main><h1>Home</h1><div aria-busy="true">Loading</div></main>
    <dialog open aria-label="Notice"><button onclick="this.parentElement.close();document.querySelector('main').innerHTML = '<h1>Ready</h1>'">Close</button></dialog>`)
  const result = await exploreDesign({ ...options, maxDepth: 1 })
  assert.deepEqual(result.states.map((s) => s.name), ['Notice', 'Ready'])
  assert.equal(result.stats.verifiedStateCount, 2)
  assert.equal(result.stats.unverifiedStateCount, 0)
  assert.equal(result.stats.stopReason, 'queue-exhausted')
  assert.equal(result.states[0].actionScan.decisions[0].probeId, result.edges[0].probeId)
  assert.equal(result.edges[0].phaseMs.action >= 0, true)
  assert.ok(result.edges[0].evidence.changed.includes('overlayKey'))
})

test('a late Arco dialog list does not create an extra loading-state view', { skip: !chrome, timeout: 30000 }, async (t) => {
  const options = await fixture(t, `<main><h1>Overview</h1><button onclick="show(0)">View records</button>
    <button onclick="show(650)">View records from dock</button></main>
    <div role="dialog" aria-modal="true" aria-label="Records" id="box" hidden></div>
    <script>function show(delay) {
      const box = document.getElementById('box'); box.hidden=false;
      box.innerHTML='<div class="arco-spin arco-spin-loading" style="min-height:120px"></div>';
      setTimeout(() => {box.setAttribute('aria-label','Records (3)');box.innerHTML='<article>Ready</article>'},delay)
    }</script>`)
  const run = await exploreDesign({ ...options, maxDepth: 1 })
  assert.deepEqual(run.states.map((s) => s.name), ['Overview', 'Records (3)'])
  assert.equal(run.stats.edgeEffects.revisit, 1)
  assert.equal(run.stats.verifiedStateCount, 2)
})

test('horizontal lazy loading retains a replayable scroll and never counts idle offsets as views', { skip: !chrome, timeout: 30000 }, async (t) => {
  const options = await fixture(t, `<main><h1>Timeline</h1><div id="strip" style="width:180px;overflow:auto;height:90px">
    <div style="width:480px;text-align:right" id="content">End</div></div></main>
    <script>strip.onscroll = () => { if (strip.scrollLeft < 299) return; strip.onscroll = null;
      setTimeout(() => {const button = document.createElement('button');button.innerText='View details';
        button.onclick=()=>{ document.querySelector('main').innerHTML='<h1>Details</h1>' }; content.replaceChildren(button) }, 350) }</script>`)
  const run = await exploreDesign({ ...options, maxDepth: 1 })
  assert.equal(run.stats.stateCount, 2)
  assert.equal(run.stats.scrollFailureCount, 0)
  assert.equal(run.states[1].verificationStatus, 'verified')
  assert.ok(run.states[1].pathActions.some((step) => step.type === 'scroll' && step.left === 300))
  assert.ok(run.states[0].actionScan.scrollVisits.some((visit) => visit.added === 1 && visit.waitMs >= 350))
})
