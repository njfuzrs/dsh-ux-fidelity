import assert from 'node:assert/strict'
import test from 'node:test'
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { comparePages } from '../lib/core/engine.js'
import { summarizeCheckResult } from '../lib/report/summarize-result.js'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const designUrl = join(root, 'fixtures/design.html')
const appUrl = join(root, 'fixtures/app.html')

const chromeCandidates = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean)
const hasChrome = chromeCandidates.some((candidate) => existsSync(candidate))

test('comparePages writes a report for the fixture pages', { skip: !hasChrome && 'Google Chrome not found' }, async () => {
  const reportRoot = await mkdtemp(join(tmpdir(), 'dsh-ux-fidelity-smoke-'))
  try {
    const result = await comparePages({
      designUrl,
      appUrl,
      width: 480,
      height: 320,
      threshold: 16,
      locale: 'zh-CN',
      colorScheme: 'light',
      browserChannel: 'chrome',
      reportRoot,
    })

    assert.ok(result.diff.changedPixels > 0)
    assert.ok(result.diff.regionCount > 0)
    assert.ok(result.styleFindings.some((finding) => finding.text === '样例标题'))
    assert.equal(result.warnings.length, 0)

    for (const file of ['design.png', 'app.png', 'diff.png', 'result.json', 'report.html']) {
      const info = await stat(join(dirname(result.reportPath), file))
      assert.ok(info.size > 0, `${file} should not be empty`)
    }

    const report = await readFile(result.reportPath, 'utf8')
    assert.ok(report.includes('样例标题'))
    assert.ok(report.includes('body'))

    const summary = summarizeCheckResult(result)
    assert.equal(summary.reportPath, result.reportPath)
    assert.equal(summary.changedPixels, result.diff.changedPixels)
    assert.equal(summary.topRegions.length, Math.min(5, result.regions.length))
    assert.equal(summary.styleFindings.length, Math.min(5, result.styleFindings.length))
  } finally {
    await rm(reportRoot, { recursive: true, force: true })
  }
})
