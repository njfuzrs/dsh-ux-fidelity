import assert from 'node:assert/strict'
import test from 'node:test'
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { exploreDesign, normalizeExploreOptions, summarizeExploreResult } from '../explore.js'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const designUrl = join(root, 'fixtures/explore.html')

const chromeCandidates = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean)
const hasChrome = chromeCandidates.some((candidate) => existsSync(candidate))

test('normalizeExploreOptions applies defaults and validates bounds', () => {
  const options = normalizeExploreOptions({ designUrl: 'file:///tmp/design.html' })
  assert.equal(options.maxDepth, 2)
  assert.equal(options.maxStates, 12)
  assert.equal(options.maxActionsPerState, 20)
  assert.equal(options.browserChannel, 'chrome')

  assert.throws(
    () => normalizeExploreOptions({ designUrl: 'relative/design.html' }),
    /designUrl/,
  )
  assert.throws(
    () => normalizeExploreOptions({ designUrl: 'http://example.test', maxDepth: 99 }),
    /maxDepth/,
  )
  assert.throws(
    () => normalizeExploreOptions({ designUrl: 'http://example.test', maxStates: 0 }),
    /maxStates/,
  )
})

test('exploreDesign finds views, overlays, paths, and merges data variants', { skip: !hasChrome && 'Google Chrome not found' }, async () => {
  const reportRoot = await mkdtemp(join(tmpdir(), 'dsh-ux-fidelity-explore-'))
  try {
    const result = await exploreDesign({
      designUrl,
      width: 800,
      height: 600,
      locale: 'zh-CN',
      colorScheme: 'light',
      browserChannel: 'chrome',
      maxDepth: 2,
      maxStates: 8,
      maxActionsPerState: 20,
      maxDurationMs: 60000,
      reportRoot,
    })

    assert.deepEqual(result.states.map((state) => state.name), ['欢迎', '总览', '详情', '说明'])
    assert.deepEqual(result.states.map((state) => state.depth), [0, 1, 2, 2])
    assert.equal(result.entryStateId, 'S0')
    assert.equal(result.states[0].isOverlay, true)
    assert.equal(result.states[3].isOverlay, true)
    assert.deepEqual(result.states[1].pathSummary, ['关闭欢迎'])
    assert.deepEqual(result.states[3].pathSummary, ['关闭欢迎', '快速说明'])
    assert.deepEqual(result.states[3].pathActions.map((action) => action.type), ['click', 'wait', 'click', 'wait'])
    assert.equal(result.states.filter((state) => state.name === '学生 A' || state.name === '学生 B').length, 0)

    const dataEdge = result.edges.find((edge) => edge.effect === 'data' && edge.action.label === '学生 B')
    assert.ok(dataEdge)
    assert.equal(dataEdge.to, undefined)
    assert.equal(dataEdge.dataChanged, true)
    assert.equal(result.edges.some((edge) => edge.action.label === '外部链接'), false)
    assert.equal(result.stats.externalNavigationCount, 0)
    assert.equal(result.stats.clickFailureCount, 0)
    assert.equal(result.warnings.some((warning) => warning.includes('深度上限')), true)

    for (const state of result.states) {
      assert.ok(state.screenshot, `${state.id} should have a screenshot`)
      const info = await stat(join(dirname(result.resultPath), state.screenshot))
      assert.ok(info.size > 0, `${state.screenshot} should not be empty`)
    }
    const saved = JSON.parse(await readFile(result.resultPath, 'utf8'))
    assert.equal(saved.states.length, 4)
    assert.equal(saved.edges.length, result.edges.length)

    const summary = summarizeExploreResult(result)
    assert.equal(summary.stateCount, 4)
    assert.equal(summary.states[0].entry, true)
    assert.equal(summary.states[0].pathVerified, true)
    assert.equal(summary.states[1].pathVerified, true)
    assert.equal(summary.states[2].pathVerified, false)
    assert.equal(summary.states[3].pathVerified, false)
    assert.equal(summary.states[3].screenshot, 'S3.png')
    assert.equal(summary.stats.elapsedMs > 0, true)
    assert.equal(summary.summary, result.summary)
    assert.equal(Object.prototype.hasOwnProperty.call(summary, 'edges'), false)
    assert.ok(summary.states[0].actionTotal > 0)

    const graphSummary = summarizeExploreResult(result, { includeGraph: true })
    assert.equal(graphSummary.edges.length, result.edges.length)
  } finally {
    await rm(reportRoot, { recursive: true, force: true })
  }
})
