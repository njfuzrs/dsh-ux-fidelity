import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { performance } from 'node:perf_hooks'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { isDeepStrictEqual, parseArgs } from 'node:util'
import { chromium } from 'playwright-core'

export const FIXTURE_URL = new URL('../fixtures/coverage.html', import.meta.url).href
export const COVERAGE_BUDGET = Object.freeze({
  paired: true, width: 760, height: 600, locale: 'zh-CN', colorScheme: 'light',
  maxDepth: 4, maxStates: 32, maxActionsPerState: 16, maxDurationMs: 60000, browserChannel: 'chrome',
})
export const COVERAGE_TARGETS = Object.freeze([
  'home', 'conditional-base', 'conditional-expanded', 'conditional-dialog', 'queue-base', 'queue-dialog',
  'records-base', 'records-list', 'records-form', 'records-rules',
  'trend-week', 'trend-month', 'distribution-week', 'distribution-month',
])

const SCHEMA_VERSION = 1
const CHECKPOINT_MS = [5000, 15000, 30000, 60000]
const PLUGIN_ROOT = fileURLToPath(new URL('..', import.meta.url))
const TEMP_PREFIX = 'dsh-fidelity-coverage-'
const sha256 = (data) => createHash('sha256').update(data).digest('hex')
const msSince = (start) => Math.round(performance.now() - start)
const ratio = (count, total) => total > 0 ? count / total : null

// Only the DOM's rendered business signals determine the target identity.
// The oracle never asks the explorer for a state hash, name, or expected path.
export function observeCoverageDOM() {
  const visible = (element) => Boolean(element?.getClientRects().length)
    && element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
  const selected = ['home', 'conditional', 'queue', 'records', 'trajectory'].filter((id) => visible(document.getElementById(id)))
  const dialogs = [...document.querySelectorAll('[role="dialog"]')].filter(visible)
  if (selected.length !== 1 || dialogs.length > 1) return null
  const section = selected[0]
  const dialog = dialogs[0]
  if (dialog) {
    const title = dialog.querySelector('h2')?.textContent.trim()
    const text = dialog.textContent.trim()
    let targetId
    if (section === 'conditional' && title === '范围说明' && text.includes('扩展范围已选中。')
      && document.getElementById('scope-toggle').getAttribute('aria-pressed') === 'true') targetId = 'conditional-dialog'
    if (section === 'queue' && title === '队列详情' && text.includes('这一项在滚动后加载。')) {
      const end = document.getElementById('queue-end')
      const scroller = document.getElementById('queue-scroll')
      if (end.querySelector('button') && scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 5) targetId = 'queue-dialog'
    }
    if (section === 'records') {
      if (title === '工作记录' && visible(dialog.querySelector('#show-record-form'))) targetId = 'records-list'
      if (title === '记录表单' && dialog.querySelector('input')?.value === '样本备注') targetId = 'records-form'
      if (title === '记录规则' && text.includes('当前工作台仅供浏览。')) targetId = 'records-rules'
    }
    return targetId ? { targetId, overlayTitle: title } : null
  }
  if (section === 'conditional') {
    const expanded = document.getElementById('scope-toggle').getAttribute('aria-pressed') === 'true'
    return { targetId: expanded ? 'conditional-expanded' : 'conditional-base' }
  }
  if (section === 'trajectory') {
    const trend = document.getElementById('trend')
    const distribution = document.getElementById('distribution')
    const tabs = [trend, distribution].filter((tab) => tab.getAttribute('aria-selected') === 'true')
    const periods = ['week', 'month'].filter((period) => document.getElementById(period).checked)
    if (tabs.length !== 1 || periods.length !== 1) return null
    const period = periods[0]
    const caption = `${tabs[0].textContent} · ${period === 'week' ? '本周' : '本月'}`
    return document.getElementById('series-summary').textContent === caption ? { targetId: `${tabs[0].id}-${period}` } : null
  }
  // Queue scroll offsets expose actions. The modal reached from the lazy button is
  // separately scored. Additional offsets are not independent business targets.
  return { targetId: section === 'home' ? 'home' : `${section}-base` }
}

export async function withCoveragePage(browser, run) {
  const { width, height, locale, colorScheme } = COVERAGE_BUDGET
  const context = await browser.newContext({
    viewport: { width, height }, deviceScaleFactor: 1, locale, colorScheme,
    offline: true, serviceWorkers: 'block', acceptDownloads: false,
  })
  try {
    const page = await context.newPage()
    page.setDefaultTimeout(4000)
    await page.goto(FIXTURE_URL, { waitUntil: 'load', timeout: 10000 })
    return await run(page)
  } finally {
    await context.close()
  }
}

async function checkReportState(browser, plugin, state, runDir, discoveredMs) {
  const row = { stateId: state.id, discoveredMs, replayed: false }
  if (!state.replay) return { ...row, failure: 'missing-replay' }

  let dom
  let screenshot
  try {
    ({ dom, screenshot } = await withCoveragePage(browser, async (page) => {
      await plugin.replayView(page, state.replay)
      const dom = await page.evaluate(observeCoverageDOM)
      const screenshot = await page.screenshot({ animations: 'disabled', caret: 'hide', timeout: 10000 })
      return { dom, screenshot }
    }))
  } catch (error) {
    return { ...row, failure: 'replay-failed', detail: (error?.code || error?.message?.split('\n')[0] || 'error').slice(0, 180) }
  }

  const { targetId, overlayTitle } = dom ?? {}
  row.replayed = true
  row.targetId = targetId ?? null
  if (!targetId) return { ...row, failure: 'unknown-dom-state' }
  if (state.replayable === false) return { ...row, failure: 'reported-unreplayable' }
  const actualTitle = state.overlayLabels?.[0] ?? null
  if (Boolean(overlayTitle) !== state.isOverlay || (overlayTitle ?? null) !== actualTitle) {
    return { ...row, failure: 'wrong-overlay', expectedTitle: overlayTitle ?? null, reportedTitle: actualTitle }
  }
  if (state.screenshot !== `${state.id}.png` || !/^S\d+$/.test(state.id)) return { ...row, failure: 'missing-screenshot' }
  const captured = await readFile(join(runDir, state.screenshot)).catch(() => null)
  if (!captured) return { ...row, failure: 'missing-screenshot' }
  if (!captured.equals(screenshot)) return { ...row, failure: 'changed-screenshot' }
  return row
}

export function scoreCoverage(verification, expected = COVERAGE_TARGETS) {
  const targets = new Set(expected)
  const found = new Map()
  const duplicates = []
  const misidentified = []
  const replayFailures = []
  let replayed = 0

  for (const row of verification) {
    if (!row.replayed) {
      replayFailures.push(row)
      continue
    }
    replayed++
    if (row.failure || !targets.has(row.targetId)) {
      misidentified.push(row.failure ? row : { ...row, failure: 'unknown-target' })
      continue
    }
    const first = found.get(row.targetId)
    if (first) duplicates.push({ stateId: row.stateId, targetId: row.targetId, firstStateId: first.stateId })
    else found.set(row.targetId, row)
  }

  const outputStates = verification.length
  const verifiedUniqueScreens = found.size
  const discovered = [...found.values()]
  const byCheckpoint = CHECKPOINT_MS.map((elapsedMs) => ({
    elapsedMs,
    verifiedUniqueScreens: discovered.filter((row) => Number.isFinite(row.discoveredMs) && row.discoveredMs <= elapsedMs).length,
  }))
  return {
    outputStates,
    verifiedUniqueScreens,
    targetCount: targets.size,
    accuracy: ratio(verifiedUniqueScreens, outputStates),
    recall: ratio(verifiedUniqueScreens, targets.size),
    replaySuccessRate: ratio(replayed, outputStates),
    replayed,
    duplicateCount: duplicates.length,
    missedCount: targets.size - verifiedUniqueScreens,
    misidentifiedCount: misidentified.length,
    replayFailureCount: replayFailures.length,
    coveredTargets: [...found.keys()].sort(),
    missedTargets: [...targets].filter((target) => !found.has(target)),
    duplicates,
    misidentified,
    replayFailures,
    byCheckpoint,
  }
}

async function loadPlugin(candidateRoot) {
  const root = await realpath(resolve(candidateRoot ?? PLUGIN_ROOT))
  // --plugin can select a pre-lib checkout. Import and hash the same layout.
  const flat = !existsSync(join(root, 'lib/exploration/explore.js')) && existsSync(join(root, 'explore.js'))
  const sourcePath = (file) => join(root, flat ? basename(file) : file)
  const explorer = sourcePath('lib/exploration/explore.js')
  const replay = sourcePath('lib/exploration/page-state.js')
  const source = [explorer, sourcePath('lib/core/inpage.js'), replay, sourcePath('lib/core/engine.js'), sourcePath('lib/config/project-config.js')]
  const optionalSource = ['lib/exploration/exploration-diagnostics.js', 'lib/exploration/exploration-scan.js'].map(sourcePath)
  const [{ exploreDesign }, { replayView }, files, optionalFiles] = await Promise.all([
    import(pathToFileURL(explorer).href),
    import(pathToFileURL(replay).href),
    Promise.all(source.map((file) => readFile(file))),
    Promise.all(optionalSource.map(async (file) => {
      try {
        return await readFile(file)
      } catch (error) {
        if (error?.code !== 'ENOENT') throw error
        return null
      }
    })),
  ])
  if (typeof exploreDesign !== 'function' || typeof replayView !== 'function') {
    throw new Error('--plugin 目录必须提供 exploreDesign 和 replayView')
  }
  const pkg = createRequire(join(root, 'package.json'))('playwright-core/package.json')
  const sourceSha256 = sha256(JSON.stringify([...files, ...optionalFiles].map((file) => file && sha256(file))))
  return { exploreDesign, replayView, sourceSha256, playwrightVersion: pkg.version }
}

export async function runCoverage({ plugin: pluginRoot } = {}) {
  const [plugin, fixture, tempRoot] = await Promise.all([
    loadPlugin(pluginRoot), readFile(new URL(FIXTURE_URL)), realpath(tmpdir()),
  ])
  const workDir = await mkdtemp(join(tempRoot, TEMP_PREFIX))
  const runDir = join(workDir, 'run')
  try {
    const started = performance.now()
    const discovered = new Map()
    const result = await plugin.exploreDesign({
      ...COVERAGE_BUDGET, designUrl: FIXTURE_URL, reportRoot: workDir, runDir,
      onState(_, state) { discovered.set(state.id, msSince(started)) },
    })
    const wallExploreMs = msSince(started)
    const verifyStarted = performance.now()
    const browser = await chromium.launch({ channel: COVERAGE_BUDGET.browserChannel, headless: true })
    let browserVersion
    const verification = []
    try {
      browserVersion = browser.version()
      for (const state of result.states) {
        verification.push(await checkReportState(browser, plugin, state, runDir, discovered.get(state.id) ?? null))
      }
    } finally {
      await browser.close()
    }
    return {
      schemaVersion: SCHEMA_VERSION,
      generatedAt: new Date().toISOString(),
      scenario: {
        fixture: 'coverage.html', fixtureSha256: sha256(fixture), oracleSha256: sha256(observeCoverageDOM.toString()),
        targetIds: COVERAGE_TARGETS, budget: COVERAGE_BUDGET,
        environment: { browserVersion, nodeVersion: process.version, platform: process.platform, arch: process.arch },
      },
      plugin: { sourceSha256: plugin.sourceSha256, playwrightVersion: plugin.playwrightVersion },
      metrics: scoreCoverage(verification),
      elapsed: { exploreMs: result.stats.elapsedMs, wallExploreMs, verificationMs: msSince(verifyStarted) },
      exploration: {
        stopReason: result.stats.stopReason ?? null, probeCount: result.stats.probeCount,
        edgeEffects: result.stats.edgeEffects, limits: result.truncated, warnings: result.warnings,
      },
      verification,
    }
  } finally {
    const confirmed = await realpath(workDir)
    if (confirmed !== workDir || dirname(confirmed) !== tempRoot || !basename(confirmed).startsWith(TEMP_PREFIX)) {
      throw new Error('临时基准目录路径已变化，已保留目录')
    }
    await rm(confirmed, { recursive: true })
  }
}

export function compareCoverage(current, baseline) {
  if (current.schemaVersion !== SCHEMA_VERSION || baseline?.schemaVersion !== SCHEMA_VERSION
    || !isDeepStrictEqual(current.scenario, baseline.scenario)) {
    throw new Error('基准不可比：样例、核验规则、预算或浏览器环境不同')
  }
  const fields = ['outputStates', 'verifiedUniqueScreens', 'accuracy', 'recall', 'replaySuccessRate',
    'duplicateCount', 'missedCount', 'misidentifiedCount', 'replayFailureCount']
  const difference = (next, previous) => Number.isFinite(next) && Number.isFinite(previous) ? next - previous : null
  const targetDiff = (left, right) => left.filter((target) => !right.includes(target))

  return {
    baselinePlugin: baseline.plugin,
    metrics: Object.fromEntries(fields.map((key) => [key, difference(current.metrics[key], baseline.metrics[key])])),
    newlyCovered: targetDiff(current.metrics.coveredTargets, baseline.metrics.coveredTargets),
    noLongerCovered: targetDiff(baseline.metrics.coveredTargets, current.metrics.coveredTargets),
    byCheckpoint: current.metrics.byCheckpoint.map((point) => ({
      elapsedMs: point.elapsedMs,
      verifiedUniqueScreens: difference(point.verifiedUniqueScreens,
        baseline.metrics.byCheckpoint.find((other) => other.elapsedMs === point.elapsedMs)?.verifiedUniqueScreens),
    })),
    elapsed: Object.fromEntries(Object.entries(current.elapsed).map(([key, value]) => [key, difference(value, baseline.elapsed[key])])),
  }
}

const USAGE = `node bench/coverage.js [--plugin <目录>] [--baseline <JSON>] [--output <新 JSON 路径>] [--strict]
默认探索当前插件。--plugin 选择待测版本。--baseline 读取同一基准生成的 JSON。
结果始终输出到 stdout。--output 可同时保存到新文件。--strict 要求全部目标通过且每张画面唯一。`

async function cli() {
  const { values } = parseArgs({ options: {
    plugin: { type: 'string' }, baseline: { type: 'string' }, output: { type: 'string' },
    strict: { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
  } })
  if (values.help) {
    process.stdout.write(`${USAGE}\n`)
    return
  }
  const baseline = values.baseline ? JSON.parse(await readFile(resolve(values.baseline), 'utf8')) : null
  const result = await runCoverage({ plugin: values.plugin })
  if (baseline) result.delta = compareCoverage(result, baseline)
  const text = `${JSON.stringify(result, null, 2)}\n`
  if (values.output) await writeFile(resolve(values.output), text, { flag: 'wx', mode: 0o600 })
  process.stdout.write(text)
  if (values.strict && (result.metrics.accuracy !== 1 || result.metrics.recall !== 1)) process.exitCode = 1
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  cli().catch((error) => {
    process.stderr.write(`${error.message}\n`)
    process.exitCode = 1
  })
}
