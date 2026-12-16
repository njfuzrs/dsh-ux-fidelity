import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import test from 'node:test'
import { chromium } from 'playwright-core'
import { compareCoverage, COVERAGE_BUDGET, COVERAGE_TARGETS, observeCoverageDOM, scoreCoverage, withCoveragePage } from '../bench/coverage.js'

const chromeAvailable = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable',
  process.env.ProgramFiles && `${process.env.ProgramFiles}/Google/Chrome/Application/chrome.exe`,
  process.env['ProgramFiles(x86)'] && `${process.env['ProgramFiles(x86)']}/Google/Chrome/Application/chrome.exe`,
  process.env.LOCALAPPDATA && `${process.env.LOCALAPPDATA}/Google/Chrome/Application/chrome.exe`,
].some((file) => file && existsSync(file))

test('coverage scores unique verified screens independently from duplicates, wrong views and failed replays', () => {
  const metrics = scoreCoverage([
    { stateId: 'S0', replayed: true, targetId: 'home', discoveredMs: 100 },
    { stateId: 'S1', replayed: true, targetId: 'conditional-dialog', discoveredMs: 5300 },
    { stateId: 'S2', replayed: true, targetId: 'home', discoveredMs: 6000 },
    { stateId: 'S3', replayed: true, targetId: 'queue-dialog', failure: 'wrong-overlay', discoveredMs: 8000 },
    { stateId: 'S4', replayed: false, failure: 'replay-failed' },
  ], ['home', 'conditional-dialog', 'queue-dialog'])

  assert.equal(metrics.accuracy, 2 / 5)
  assert.equal(metrics.recall, 2 / 3)
  assert.equal(metrics.replaySuccessRate, 4 / 5)
  assert.equal(metrics.verifiedUniqueScreens, 2)
  assert.deepEqual(metrics.duplicates, [{ stateId: 'S2', targetId: 'home', firstStateId: 'S0' }])
  assert.deepEqual(metrics.missedTargets, ['queue-dialog'])
  assert.deepEqual(metrics.misidentified.map(({ stateId }) => stateId), ['S3'])
  assert.deepEqual(metrics.replayFailures.map(({ stateId }) => stateId), ['S4'])
  assert.deepEqual(metrics.byCheckpoint.map(({ verifiedUniqueScreens }) => verifiedUniqueScreens), [1, 2, 2, 2])
})

test('coverage compares matching scenarios and rejects incompatible budgets, data, or environment', () => {
  const targets = ['home', 'records-form']
  const report = (count, duration) => ({
    schemaVersion: 1,
    scenario: {
      fixtureSha256: 'fixture', oracleSha256: 'oracle', targetIds: targets, budget: COVERAGE_BUDGET,
      environment: { browserVersion: '159' },
    },
    plugin: { sourceSha256: `source-${count}` },
    metrics: scoreCoverage(targets.slice(0, count).map((targetId, index) => ({
      stateId: `S${index}`, targetId, replayed: true, discoveredMs: duration * index,
    })), targets),
    elapsed: { wallExploreMs: duration },
  })
  const baseline = report(1, 3000)
  const current = report(2, 2000)
  const delta = compareCoverage(current, baseline)
  assert.equal(delta.metrics.verifiedUniqueScreens, 1)
  assert.equal(delta.metrics.accuracy, 0)
  assert.equal(delta.metrics.recall, 0.5)
  assert.equal(delta.elapsed.wallExploreMs, -1000)
  assert.deepEqual(delta.newlyCovered, ['records-form'])
  assert.deepEqual(delta.noLongerCovered, [])

  for (const change of [
    { budget: { ...COVERAGE_BUDGET, maxDurationMs: 120000 } },
    { oracleSha256: 'different' },
    { environment: { browserVersion: 'different' } },
  ]) {
    assert.throws(() => compareCoverage(current, { ...baseline, scenario: { ...baseline.scenario, ...change } }), /基准不可比/)
  }
})

test('all benchmark targets have independent user paths through the offline fixture', {
  skip: !chromeAvailable && 'Google Chrome not found', timeout: 20000,
}, async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  const observed = new Set()
  const expectTarget = async (page, targetId) => {
    const result = await page.evaluate(observeCoverageDOM)
    assert.equal(result?.targetId, targetId)
    observed.add(targetId)
  }
  try {
    await withCoveragePage(browser, async (page) => {
      const click = (name) => page.getByRole('button', { name, exact: true }).click()
      await expectTarget(page, 'home')
      await click('查看条件联动')
      await expectTarget(page, 'conditional-base')
      await click('查看条件详情')
      await expectTarget(page, 'conditional-base')
      await click('切换扩展范围')
      await expectTarget(page, 'conditional-expanded')
      await click('查看条件详情')
      await expectTarget(page, 'conditional-dialog')
    })
    await withCoveragePage(browser, async (page) => {
      await page.getByRole('button', { name: '查看滚动列表' }).click()
      await expectTarget(page, 'queue-base')
      const entry = page.getByRole('button', { name: '查看队列详情' })
      assert.equal(await entry.count(), 0)
      await page.locator('#queue-scroll').evaluate((element) => element.scrollTo(0, element.scrollHeight))
      await entry.click()
      await expectTarget(page, 'queue-dialog')
    })
    await withCoveragePage(browser, async (page) => {
      const click = (name) => page.getByRole('button', { name, exact: true }).click()
      await click('查看记录模块')
      await expectTarget(page, 'records-base')
      await click('查看工作记录')
      await expectTarget(page, 'records-list')
      await click('查看记录表单')
      await expectTarget(page, 'records-form')
      await click('关闭')
      await expectTarget(page, 'records-list')
      await click('关闭')
      await click('查看记录规则')
      await expectTarget(page, 'records-rules')
    })
    await withCoveragePage(browser, async (page) => {
      await page.getByRole('button', { name: '查看轨迹模块' }).click()
      await expectTarget(page, 'trend-week')
      await page.locator('label').filter({ hasText: '本月' }).click()
      await expectTarget(page, 'trend-month')
      await page.getByRole('tab', { name: '区间分布' }).click()
      await expectTarget(page, 'distribution-month')
      await page.locator('label').filter({ hasText: '本周' }).click()
      await expectTarget(page, 'distribution-week')
    })
    assert.deepEqual([...observed].sort(), [...COVERAGE_TARGETS].sort())
  } finally {
    await browser.close()
  }
})
