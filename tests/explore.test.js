import assert from 'node:assert/strict'
import test from 'node:test'
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { exploreDesign, normalizeExploreOptions, summarizeExploreResult } from '../lib/exploration/explore.js'
import { apply } from 'dsh-ux-fidelity'
import { EXPLORE_LIMITS } from '../lib/config/project-config.js'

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
  assert.equal(options.maxDepth, 8)
  assert.equal(options.maxStates, 120)
  assert.equal(options.maxActionsPerState, 100)
  assert.equal(options.maxDurationMs, 3600000)
  assert.equal(options.browserChannel, 'chrome')
  for (const [field, { minimum, maximum, default: fallback }] of Object.entries(EXPLORE_LIMITS)) {
    assert.equal(options[field], fallback)
    for (const value of [minimum, maximum]) {
      assert.equal(normalizeExploreOptions({ designUrl, [field]: value })[field], value)
    }
    for (const value of [minimum - 1, maximum + 1, minimum + 0.1, null, String(minimum)]) {
      assert.throws(() => normalizeExploreOptions({ designUrl, [field]: value }), new RegExp(field))
    }
  }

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

function registerTools(profileDir) {
  const tools = {}
  apply({
    effect: (fn) => fn(),
    inject() {},
    get: (name) => name === 'profileContext' ? { dir: profileDir } : undefined,
    tools: { register(tool) { tools[tool.name] = tool } },
  })
  return tools
}

test('agent tools share the budget schema and setup only saves specified defaults', async () => {
  const { design_fidelity_setup: setup, design_fidelity_explore: explore, design_fidelity_pages: pages } = registerTools()
  const fields = setup.parameters.properties.config.properties.explore.properties
  for (const [key, { minimum, maximum }] of Object.entries(EXPLORE_LIMITS)) {
    assert.deepEqual(explore.parameters.properties[key], fields[key])
    assert.deepEqual(pages.parameters.properties[key], fields[key])
    assert.equal(fields[key].minimum, minimum)
    assert.equal(fields[key].maximum, maximum)
  }
  assert.equal(explore.parameters.properties.projectRoot.type, 'string')
  assert.ok(explore.output.schema.properties.truncated.required.includes('reachedScanLimit'))
  await assert.rejects(explore.execute({ designUrl, maxActionsPerState: 501 }), /maxActionsPerState/)

  const projectRoot = await mkdtemp(join(tmpdir(), 'dsh-ux-fidelity-tools-'))
  try {
    await setup.execute({ action: 'save', projectRoot, config: { designUrl, appUrl: 'http://app.test', explore: { maxDepth: 0 } } })
    const saved = await setup.execute({ action: 'save', projectRoot, config: { explore: { maxStates: 7 } } })
    assert.deepEqual(saved.config.explore, { maxDepth: 0, maxStates: 7, maxActionsPerState: 100, maxDurationMs: 3600000 })
    const read = await setup.execute({ action: 'read', projectRoot })
    assert.deepEqual(read.config, saved.config)
    assert.match(setup.output.render({}, read)[0].text, /深度 0/)
  } finally {
    await rm(projectRoot, { recursive: true, force: true })
  }
})

test('agent explorer uses project defaults, saves the actual budget and treats depth zero as entry-only', { skip: !hasChrome && 'Google Chrome not found' }, async () => {
  const projectRoot = await mkdtemp(join(tmpdir(), 'dsh-ux-fidelity-agent-'))
  const profileDir = join(projectRoot, 'profile')
  const { design_fidelity_setup: setup, design_fidelity_explore: explore } = registerTools(profileDir)
  try {
    const saved = await setup.execute({ action: 'save', projectRoot, config: {
      designUrl, appUrl: 'http://app.test', explore: { maxDepth: 0, maxStates: 9, maxActionsPerState: 3 },
    } })
    const result = await explore.execute({ designUrl, projectRoot, maxStates: 1 })
    assert.equal(dirname(result.outputDir), join(profileDir, 'dsh-ux-fidelity-reports'))
    assert.equal(existsSync(join(projectRoot, 'dsh-ux-fidelity-reports')), false)
    assert.equal(result.stateCount, 1)
    assert.equal(result.stats.probeCount, 0)
    assert.equal(result.truncated.reachedMaxDepth, false)
    assert.equal(result.truncated.reachedMaxStates, false)
    assert.equal(result.truncated.unexpandedStateCount, 0)
    assert.equal(result.warnings.some((warning) => warning.includes('深度上限')), false)
    const disk = JSON.parse(await readFile(result.resultPath, 'utf8'))
    for (const [field, value] of Object.entries({ ...saved.config.explore, maxStates: 1 })) {
      assert.equal(result.truncated[field], value)
      assert.equal(disk.input[field], value)
    }
    assert.deepEqual(disk.truncated, result.truncated)
    assert.match(explore.output.render({}, result)[0].text, /深度 0/)
    assert.deepEqual((await setup.execute({ action: 'read', projectRoot })).config, saved.config)
  } finally {
    await rm(projectRoot, { recursive: true, force: true })
  }
})

test('DOM scan and action limits report independently', { skip: !hasChrome && 'Google Chrome not found' }, async () => {
  const reportRoot = await mkdtemp(join(tmpdir(), 'dsh-ux-fidelity-limits-'))
  try {
    const page = join(reportRoot, 'limits.html')
    const run = async (html) => {
      await writeFile(page, `<!doctype html><body>${html}`)
      return exploreDesign({ designUrl: page, reportRoot, maxActionsPerState: 1 })
    }
    const scan = await run('<span></span>'.repeat(8001))
    assert.equal(scan.truncated.maxScanElements, 8000)
    assert.equal(scan.truncated.reachedScanLimit, true)
    assert.equal(scan.truncated.reachedActionLimit, false)
    assert.equal(scan.warnings.some((item) => item.includes('DOM')), true)
    const action = await run('<button>A</button><button>B</button>')
    assert.equal(action.truncated.reachedScanLimit, false)
    assert.equal(action.truncated.reachedActionLimit, true)
    assert.equal(action.states[0].actionTotal, 2)
    assert.equal(action.stats.probeCount, 1)
  } finally {
    await rm(reportRoot, { recursive: true, force: true })
  }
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
