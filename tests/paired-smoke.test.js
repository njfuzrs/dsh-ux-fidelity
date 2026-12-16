import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import test from 'node:test'
import { analysisOptions, createPageAnalyses } from '../lib/core/analysis.js'
import { apply } from 'dsh-ux-fidelity'

const chrome = [process.env.CHROME_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable']
  .some((path) => path && existsSync(path))

async function tempRoot(t) {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-fidelity-pairs-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  return dir
}

test('agent pages tool uses the paired service for entry-only analysis and chosen comparison', {
  skip: !chrome && 'Google Chrome not found', timeout: 45000,
}, async (t) => {
  const profileDir = await tempRoot(t)
  const tools = new Map()
  apply({ effect: (fn) => fn(), inject() {}, get: (name) => name === 'profileContext' ? { dir: profileDir } : undefined,
    tools: { register: (tool) => tools.set(tool.name, tool) } })
  const pages = tools.get('design_fidelity_pages')
  const url = new URL('../fixtures/explore.html', import.meta.url).href
  await assert.rejects(pages.execute({ action: 'analyze', designUrl: url }), { code: 'entry-required' })
  const result = await pages.execute({ action: 'analyze', designUrl: url, appUrl: url, maxDepth: 0 })
  assert.deepEqual(JSON.parse(JSON.stringify(result)), result)
  assert.equal(result.pairs.length, 1)
  assert.equal(result.pairs[0].status, 'ready')
  assert.ok(pages.output.render({ action: 'analyze' }, result)[0].text.includes(result.analysisId))
  const report = await pages.execute({ action: 'compare', analysisId: result.analysisId, designId: 'S0', appId: 'S0' })
  assert.equal(report.changedPixels, 0)
  assert.equal(dirname(dirname(dirname(report.reportPath))), join(profileDir, 'dsh-ux-fidelity-reports'))
  assert.ok(existsSync(report.reportPath))
})

test('paired exploration uses different real paths, avoids mutations, replays a selection and rejects a changed view', {
  skip: !chrome && 'Google Chrome not found', timeout: 90000,
}, async (t) => {
  const root = await tempRoot(t)
  const designUrl = join(root, 'design.html')
  const appUrl = join(root, 'app.html')
  await writeFile(designUrl, `<!doctype html><main><h1>整体分析</h1>
    <button id="open" onclick="document.querySelector('main').innerHTML='<h1>个体分析</h1>'">个体分析</button></main>
    <dialog open aria-label="新增关注提醒" style="inset:0;position:fixed"><button onclick="this.parentElement.close()">关闭</button></dialog>`)
  const app = `<!doctype html><main><h1>整体分析</h1>
    <button id="danger" onclick="document.body.innerHTML='<h1>不应出现</h1>'">删除学生记录</button>
    <button id="profile" onclick="document.querySelector('main').innerHTML='<h1>个体分析</h1>'">查看详情</button></main>`
  await writeFile(appUrl, app)
  const service = createPageAnalyses()
  const progress = []
  const options = await analysisOptions({ designUrl, appUrl, width: 820, height: 600, maxDepth: 2, maxDurationMs: 30000 },
    { browserChannel: 'chrome', reportRoot: root })
  const result = await service.analyze(options, { progress: (event) => progress.push(event) })
  assert.equal(progress[0].phase, 'explore')
  assert.equal(progress.at(-1).phase, 'pair')
  for (const key of ['design', 'app']) {
    const events = progress.filter((event) => event.activity?.[key]?.stage)
    assert.equal(events[0].activity[key].stage, 'open')
    assert.ok(events.some((event) => event.activity[key].stage === 'capture'))
    assert.ok(events.some((event) => event.activity[key].stage === 'click' && event.activity[key].depth === 1))
    const firstLayer = events.find((event) => event.activity[key].stage === 'layerEnd').activity[key]
    assert.equal(firstLayer.depth, 1)
    assert.ok(firstLayer.completed > 0)
    assert.equal(firstLayer.completed, firstLayer.total)
    assert.equal(events.at(-1).activity[key].stage, 'save')
    assert.equal(events.at(-1).activity[key].total, undefined)
    const previews = events.filter((event) => event.preview?.side === key).map((event) => event.preview)
    assert.deepEqual(previews.map((state) => state.id), result.sides[key].states.map((state) => state.id))
    assert.ok(previews.every((state) => existsSync(state.screenshotPath)))
  }
  assert.equal(result.pairs[0].reason, 'entry-state-different')
  assert.equal(result.sides.app.states.length, 2)
  assert.equal(result.pairs.find((pair) => pair.name === '整体分析').appId, 'S0')
  const selected = result.pairs.find((pair) => pair.name === '个体分析')
  assert.equal(selected.status, 'ready')
  for (const side of Object.values(result.sides)) {
    for (const state of side.states) assert.ok(existsSync(state.screenshotPath))
  }
  const designDir = dirname(result.sides.design.states[0].screenshotPath)
  const appDir = dirname(result.sides.app.states[0].screenshotPath)
  assert.equal(basename(designDir), 'design')
  assert.equal(basename(appDir), 'app')
  assert.equal(dirname(designDir), dirname(appDir))
  const input = { analysisId: result.analysisId, designId: selected.designId, appId: selected.appId }
  const report = await service.compare(input)
  assert.ok(existsSync(report.reportPath))
  assert.equal(dirname(dirname(report.reportPath)), dirname(designDir))
  assert.equal(report.diff.changedPixels, 0)
  const reportDebug = JSON.parse(await readFile(join(dirname(report.reportPath), 'debug.json'), 'utf8'))
  assert.equal(reportDebug.analysisId, result.analysisId)
  assert.deepEqual(reportDebug.comparisons.map((attempt) => attempt.status), ['done'])
  const data = JSON.parse(await readFile(report.resultPath, 'utf8'))
  assert.equal(data.input.designActions.length, 4)
  assert.equal(data.input.appActions.length, 2)
  await writeFile(appUrl, app.replace('个体分析', '其他页面'))
  await assert.rejects(service.compare(input), { code: 'analysis-state-changed' })
  assert.equal(existsSync(join(dirname(designDir), 'report-2')), false)
  const debug = JSON.parse(await readFile(join(dirname(report.reportPath), 'debug.json'), 'utf8'))
  assert.ok(debug.sides.design.edges.some((edge) => Number.isFinite(edge.timings['open-replay-verify'])))
  assert.deepEqual(debug.comparisons.map((attempt) => attempt.status), ['done', 'error'])
  assert.ok(Number.isFinite(debug.comparisons[0].timings['pixel-diff']))
  assert.equal(debug.comparisons[1].failedStage, 'capture-app')
})

test('a leaf at the depth limit is complete and one view does not trigger clicks', {
  skip: !chrome && 'Google Chrome not found', timeout: 30000,
}, async (t) => {
  const root = await tempRoot(t)
  const url = join(root, 'leaf.html')
  await writeFile(url, `<!doctype html><main><h1>Start</h1>
    <button onclick="document.body.innerHTML='<h1>Details</h1>'">View details</button></main>`)
  const options = await analysisOptions({ designUrl: url, appUrl: url, maxDepth: 1 },
    { browserChannel: 'chrome', reportRoot: root })
  const service = createPageAnalyses()
  for (const maxStates of [1, 2]) {
    const { sides } = await service.analyze({ ...options, maxStates })
    for (const side of Object.values(sides)) {
      assert.equal(side.states.length, maxStates)
      assert.equal(side.probeCount, maxStates - 1)
      assert.equal(side.status, 'done')
    }
  }
})

test('default exploration reaches a third click before finishing with usable pairs', {
  skip: !chrome && 'Google Chrome not found', timeout: 60000,
}, async (t) => {
  const root = await tempRoot(t)
  const url = join(root, 'deep.html')
  await writeFile(url, `<!doctype html><main><h1>Start</h1>
    <button onclick="document.querySelector('h1').textContent = 'View ' + (++step)">View details</button>
    </main><script>let step = 0</script>`)
  const options = await analysisOptions({ designUrl: url, appUrl: url }, { browserChannel: 'chrome', reportRoot: root })
  const stop = new AbortController()
  const result = await createPageAnalyses().analyze(options, {
    finishSignal: stop.signal, progress: ({ designCount, appCount }) => {
      if (designCount >= 4 && appCount >= 4) stop.abort()
    },
  })
  for (const side of Object.values(result.sides)) {
    assert.ok(side.states.some((state) => state.depth === 3))
    assert.equal(side.status, 'partial')
    assert.equal(side.limits.finishedEarly, true)
    assert.equal(side.limits.timedOut, false)
    assert.equal(side.limits.reachedMaxDepth, false)
  }
  assert.ok(result.pairs.some((pair) => pair.status === 'ready' && pair.id !== 'entry'))
})

// Optional, explicitly requested integration inputs only. No project config,
// selectors, credentials or application data are saved in the test suite.
test('large running example: use the default limits and finish with the discovered pairs', {
  skip: !process.env.UX_LARGE_EXAMPLE || !process.env.UX_DESIGN_URL || !process.env.UX_APP_URL, timeout: 100000,
}, async (t) => {
  const options = await analysisOptions({ designUrl: process.env.UX_DESIGN_URL, appUrl: process.env.UX_APP_URL },
    { browserChannel: 'chrome', reportRoot: await tempRoot(t) })
  const stop = new AbortController()
  const result = await createPageAnalyses().analyze(options, {
    finishSignal: stop.signal, signal: AbortSignal.timeout(90000),
    progress: ({ designCount, appCount }) => { if (designCount >= 2 && appCount >= 2) stop.abort() },
  })
  for (const [key, side] of Object.entries(result.sides)) {
    t.diagnostic(`${key}: ${side.states.length} views, depth ${Math.max(...side.states.map(s => s.depth))}, ${side.probeCount} probes, ${side.elapsedMs} ms, ${JSON.stringify(side.limits)}`)
    assert.ok(side.states.length > 1)
    assert.equal(side.limits.timedOut, false)
    assert.equal(side.limits.reachedActionLimit, false)
  }
  const ready = result.pairs.filter((pair) => pair.status === 'ready')
  t.diagnostic(`${ready.length} ready pairs`)
  assert.ok(ready.some((pair) => pair.id !== 'entry'))
})

test('user-supplied running example: paired entry, overview and individual analysis', {
  skip: !process.env.UX_DESIGN_URL || !process.env.UX_APP_URL, timeout: 210000,
}, async (t) => {
  const service = createPageAnalyses()
  const options = await analysisOptions({
    designUrl: process.env.UX_DESIGN_URL, appUrl: process.env.UX_APP_URL,
    maxDepth: 2, maxStates: 7, maxActionsPerState: 5, maxDurationMs: 80000,
  }, { browserChannel: 'chrome', reportRoot: await tempRoot(t) })
  const result = await service.analyze(options)
  for (const [which, side] of Object.entries(result.sides)) {
    t.diagnostic(`${which}: ${side.status}, ${side.states.length} views, ${side.error ?? ''} ${side.warnings.join('; ')}`)
    assert.ok(side.states.length)
  }
  const selected = result.pairs.filter((p) => p.id === 'entry' || p.name === '个体分析' || p.name === '整体分析')
  t.diagnostic(JSON.stringify(selected))
  for (const pair of selected) {
    if (!pair.appId || !pair.designId || pair.reason === 'unreplayable') continue
    const report = await service.compare({ analysisId: result.analysisId, ...pair })
    assert.ok(existsSync(report.reportPath))
    t.diagnostic(`${pair.name}: ${report.diff.totalPixels} pixels, replayed both sides.`)
  }
  assert.ok(selected.some((p) => p.id === 'entry' && p.status === 'ready'))
  for (const name of ['整体分析', '个体分析']) {
    assert.ok(selected.some((p) => p.name === name && p.appId && p.designId && p.reason !== 'unreplayable'), name)
  }
})
