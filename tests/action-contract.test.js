import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import test from 'node:test'

import { comparePages, normalizeActions } from '../lib/core/engine.js'
import { exploreDesign } from '../lib/exploration/explore.js'
import { apply } from 'dsh-ux-fidelity'

const tools = {}
apply({ effect: (fn) => fn(), inject() {}, get() {}, tools: { register(tool) { tools[tool.name] = tool } } })
const check = tools.design_fidelity_check
const explore = tools.design_fidelity_explore
const pages = tools.design_fidelity_pages

test('check inputs and exported paths share all actions, limits and optional fields', () => {
  const design = check.parameters.properties.designActions
  assert.deepEqual(design, check.parameters.properties.appActions)
  const path = explore.output.schema.properties.states.items.properties.pathActions
  assert.deepEqual(path.items, {
    ...design.items,
    properties: Object.fromEntries(Object.entries(design.items.properties)
      .map(([key, { minimum, maximum, ...property }]) => [key, property])),
  })
  assert.equal(path.maxItems, undefined)
  assert.equal(design.maxItems, 1024)
  const actions = [
    { type: 'click', selector: '#open' }, { type: 'hover', selector: '#help' },
    { type: 'fill', selector: '#name', value: '  test  ' }, { type: 'select', selector: 'select', value: '' },
    { type: 'scroll', selector: 'html', top: 0, left: 100000000 },
    { type: 'press', key: 'Enter' }, { type: 'press', selector: '#search', key: ' ' },
    { type: 'waitFor', selector: '#ready', state: 'visible', timeoutMs: 120000 }, { type: 'wait', ms: 0 },
  ]
  assert.deepEqual(new Set(path.items.properties.type.enum), new Set(actions.map(({ type }) => type)))
  for (const action of actions) for (const key of Object.keys(action)) assert.ok(path.items.properties[key], key)
  const normalized = normalizeActions(actions, 'designActions')
  assert.deepEqual(normalized, actions)
  // Routes validate first; the engine then sees those normalized actions again.
  assert.deepEqual(normalizeActions(normalized, 'designActions'), actions)
  assert.deepEqual(normalizeActions(null, 'appActions'), [])
  assert.deepEqual(normalizeActions([
    { type: 'fill', selector: ' #q ' }, { type: 'waitFor', selector: '#results' },
    { type: 'scroll', selector: 'main', top: 30 }, { type: 'wait' },
  ], 'legacy'), [
    { type: 'fill', selector: '#q' }, { type: 'waitFor', selector: '#results', state: 'visible' },
    { type: 'scroll', selector: 'main', top: 30 }, { type: 'wait' },
  ])
})

test('invalid actions are rejected with the offending path before browser execution', () => {
  for (const raw of [null, [], { type: 'unknown' }, { type: 'click', selector: '#target', script: 'ignore' },
    { type: 'hover' }, { type: 'hover', selector: '  ' }, { type: 'hover', selector: 'a', top: 0 },
    { type: 'fill', selector: '#q', value: 0 }, { type: 'select', selector: 'select' },
    { type: 'press', selector: '', key: 'Enter' }, { type: 'press', key: '' }, { type: 'press', key: 13 },
    { type: 'waitFor', selector: 'main', state: 'unknown' }, { type: 'wait', ms: 30001 }, { type: 'wait', ms: null },
    { type: 'click', selector: 'a', timeoutMs: 499 }, { type: 'click', selector: 'a', timeoutMs: 120001 },
    { type: 'scroll', selector: 'html', left: 1 }, ...['left', 'top'].flatMap((key) =>
      [-1, 0.1, '1', null, NaN, 100000001].map((n) => ({ type: 'scroll', selector: 'main', top: 0, [key]: n }))),
  ]) assert.throws(() => normalizeActions([{ type: 'wait' }, raw], 'appActions'), /appActions\[1\]/)
  assert.throws(() => normalizeActions(Array(1025).fill({ type: 'wait' }), 'designActions'), /1024/)
})

test('both tool contracts expose optional diagnostics, distinguish pending paths and render legacy results', () => {
  const single = explore.output.schema.properties
  const sides = pages.output.schema.oneOf.find((schema) => schema.properties?.sides).properties.sides.properties
  for (const props of [single, sides.design.properties, sides.app.properties]) {
    const stats = props.stats.properties
    for (const field of ['stopReason', 'scanFailureCount', 'scrollFailureCount', 'pendingActionCount', 'verifiedStateCount',
      'unverifiedStateCount', 'failedVerificationCount', 'policyBlockedRequestCount', 'scrollStops', 'revealedByScroll',
      'skippedEquivalent', 'offscreen', 'lastDiscoveryMs', 'edgeEffects', 'phaseMs', 'incompleteReasons']) {
      assert.ok(stats[field], field)
      assert.ok(!props.stats.required?.includes(field))
    }
    assert.deepEqual(props.states.items.properties.verificationStatus.enum, ['verified', 'unverified', 'failed', 'entry'])
    assert.equal(props.states.items.properties.discoveredAtMs.type, 'integer')
    const limits = props.truncated ?? props.limits
    for (const field of ['reachedScrollLimit', 'finishedEarly']) assert.equal(limits.properties[field].type, 'boolean')
  }
  const state = { name: '提示', id: 'S1', depth: 1, screenshotPath: '/tmp/S1.png', pathSummary: ['展开'],
    verificationStatus: 'unverified', pathActions: [{ type: 'scroll', selector: 'html', top: 3, left: 8 },
      { type: 'hover', selector: '#help' }, { type: 'press', key: 'Space' }] }
  const stats = { stopReason: 'queue-exhausted', incompleteReasons: ['scan-failed'], pendingActionCount: 2,
    verifiedStateCount: 3, unverifiedStateCount: 1, failedVerificationCount: 1, scanFailureCount: 1,
    policyBlockedRequestCount: 10, edgeEffects: { revisit: 3 }, phaseMs: { replay: 360 }, lastDiscoveryMs: 120 }
  const limits = { maxDepth: 1, maxStates: 5, maxDurationMs: 10000, maxActionsPerState: 10, reachedScrollLimit: true }
  const side = { status: 'partial', states: [state], warnings: [], stats, limits }
  const singleResult = { ...side, stateCount: 1, edgeCount: 1, truncated: limits, outputDir: '/tmp/', resultPath: '/tmp/explore.json', summary: 'OK' }
  const singleText = explore.output.render({}, singleResult)[0].text
  const pairText = pages.output.render({ action: 'analyze' }, { analysisId: 'run', pairs: [],
    sides: { design: side, app: { status: 'error', states: [], warnings: [], error: '不可访问' } } })[0].text
  for (const text of [singleText, pairText]) {
    for (const token of ['queue-exhausted', 'scan-failed', '待处理 2', '已验证 3', '未验证 1', '滚动扫描已达上限', '策略拦截请求 10', 'replay 360']) {
      assert.ok(text.includes(token), token)
    }
    assert.doesNotMatch(text, /undefined|只执行点击/)
  }
  assert.match(singleText, /"left":8.*hover.*"key":"Space"/)
  assert.doesNotMatch(pairText, /#help|Space/)
  assert.doesNotMatch(explore.output.render({}, { ...singleResult, stats: {}, states: [{ ...state, verificationStatus: undefined }] })[0].text,
    /已验证|undefined/)
})

const hasChrome = [process.env.CHROME_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable']
  .some((path) => path && existsSync(path))

async function tempRoot(t) {
  const parent = await realpath(tmpdir())
  const reportRoot = await mkdtemp(join(parent, 'dsh-action-contract-'))
  t.after(async () => {
    const dir = await realpath(reportRoot)
    assert.equal(dirname(dir), parent)
    assert.ok(basename(dir).startsWith('dsh-action-contract-'))
    await rm(dir, { recursive: true, force: true })
  })
  return reportRoot
}

test('manual comparisons keep both scroll axes and the viewport reached by hover', {
  skip: !hasChrome && 'Google Chrome not found', timeout: 45000,
}, async (t) => {
  const reportRoot = await tempRoot(t)
  const url = `data:text/html,${encodeURIComponent(`<!doctype html>
    <style>body{width:1500px;height:1400px}#help{position:absolute;left:930px;top:1040px}#help:not(:hover) + span{display:none}</style>
    <input id="q"><select id="range"><option>A</option><option value="b">B</option></select>
    <button id="open">Open</button><span id="ready" hidden>Ready</span><button id="help">Help</button><span id="tip">Shown</span>
    <script>
      let pressed = false;
      document.onkeydown = e => { pressed = e.key === 'Enter' };
      document.querySelector('#open').onclick = () => {
        if (pressed && document.querySelector('#q').value === 'test' && document.querySelector('#range').value === 'b') {
          document.querySelector('#ready').hidden = false;
        }
      };
    </script>`)}`
  const result = await comparePages({ designUrl: url, appUrl: url, width: 480, height: 320, reportRoot,
    designActions: [
      { type: 'fill', selector: '#q', value: 'test' }, { type: 'select', selector: '#range', value: 'b' },
      { type: 'press', selector: '#q', key: 'Enter' }, { type: 'click', selector: '#open' },
      { type: 'waitFor', selector: '#ready', timeoutMs: 3000 }, { type: 'wait', ms: 0 },
      { type: 'scroll', selector: 'html', top: 610, left: 400 },
    ],
    appActions: [{ type: 'hover', selector: '#help' }, { type: 'waitFor', selector: '#tip', timeoutMs: 3000 }],
  })
  assert.ok(result.app.captureOrigin.x > 0 && result.app.captureOrigin.y > 0)
  assert.deepEqual(result.design.captureOrigin, { x: 400, y: 610 })
})

test('a discovered search, keyboard and hover path works for verified and manual comparisons', {
  skip: !hasChrome && 'Google Chrome not found', timeout: 60000,
}, async (t) => {
  const reportRoot = await tempRoot(t)
  const designUrl = join(reportRoot, 'interactions.html')
  await writeFile(designUrl, `<!doctype html><main><h1>Overview</h1>
    <input type="search" aria-label="Search" oninput="reveal(this, 'keys', 'Search results')">
    <div hidden id="keys" role="button" tabindex="0" aria-keyshortcuts="Enter"
      onkeydown="if (event.key === 'Enter') reveal(this, 'help', 'Details')">View details</div>
    <span hidden id="help" data-tooltip="yes" onmouseenter="document.getElementById('tip').hidden = false;
      document.querySelector('h1').textContent = 'Explanation'">Help</span>
    <div hidden id="tip" role="tooltip">Helpful information</div>
    </main><script>function reveal(previous, next, heading) {
      previous.hidden = true;
      document.getElementById(next).hidden = false;
      document.querySelector('h1').textContent = heading;
    }</script>`)
  const run = await exploreDesign({ designUrl, reportRoot, paired: true, maxDepth: 3, maxStates: 6, maxDurationMs: 30000 })
  const target = run.states.find((s) => s.headings.includes('Explanation'))
  assert.ok(target, `Missing hover state: ${JSON.stringify(run.edges.map((e) => [e.action, e.effect, e.error]))}`)
  assert.equal(target.verificationStatus, 'verified')
  const actions = normalizeActions(target.pathActions, 'appActions')
  assert.deepEqual(actions.filter(({ type }) => type !== 'wait').map(({ type }) => type), ['fill', 'press', 'hover'])
  assert.equal(actions.find(({ type }) => type === 'press').key, 'Enter')
  const result = await comparePages({ designUrl, appUrl: designUrl, reportRoot,
    designActions: actions, appActions: actions, verifiedTargets: { design: target.replay } })
  assert.equal(result.diff.changedPixels, 0)
})

test('paired captures account for policy blocks without reporting a network failure or exposing the blocked URL', {
  skip: !hasChrome && 'Google Chrome not found', timeout: 45000,
}, async (t) => {
  const reportRoot = await tempRoot(t)
  let posts = 0
  const server = createServer((request, response) => {
    if (request.method === 'POST') posts++
    response.writeHead(200, { 'content-type': 'text/html' })
    response.end(`<!doctype html><link rel="icon" href="data:,"><h1>Overview</h1>
      <script>fetch('/private-action?sample=hidden', { method: 'POST' }).catch(() => {})</script>`)
  })
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve))
  t.after(() => {
    server.closeAllConnections?.()
    return new Promise((resolve) => server.close(resolve))
  })
  const designUrl = `http://127.0.0.1:${server.address().port}/`
  const run = await exploreDesign({ designUrl, reportRoot, paired: true, maxDepth: 0 })
  assert.equal(run.stats.policyBlockedRequestCount, 1)
  assert.equal(run.issues.requestFailureCount, 0)
  assert.equal(run.issues.consoleErrorCount, 0)
  assert.equal(run.stats.stopReason, 'entry-only')
  assert.equal(run.states[0].verificationStatus, 'entry')
  assert.doesNotMatch(JSON.stringify(run.issues), /sample=hidden/)
  const entry = run.states[0].replay
  const result = await comparePages({ designUrl, appUrl: designUrl, reportRoot, verifiedTargets: { design: entry, app: entry } })
  assert.equal(posts, 0)
  for (const { issues } of [result.design, result.app]) {
    assert.equal(issues.policyBlockedRequestCount, 1)
    assert.equal(issues.requestFailureCount, 0)
    assert.equal(issues.consoleErrorCount, 0)
    assert.doesNotMatch(JSON.stringify(issues), /private-action|sample=hidden/)
  }
  assert.equal(result.warnings.filter((w) => w.includes('浏览策略')).length, 2)
  assert.doesNotMatch(result.warnings.join(' '), /请求失败|响应异常/)
})
