import assert from 'node:assert/strict'
import { dirname } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

import { assertEnvironmentReady, checkEnvironment, renderEnvironmentResult } from '../lib/config/environment.js'

function fakeChromium(overrides = {}) {
  return {
    launch: async () => ({
      version: () => 'Chrome/140.0.0.0',
      close: async () => {},
    }),
    ...overrides,
  }
}

test('checkEnvironment reports ok when playwright-core loads and the browser launches', async () => {
  const report = await checkEnvironment({
    browserChannel: 'chrome',
    loadPlaywright: async () => fakeChromium(),
  })
  assert.equal(report.ok, true)
  assert.equal(report.browserChannel, 'chrome')
  assert.deepEqual(report.checks.map((check) => [check.id, check.status]), [
    ['playwright-core', 'ok'],
    ['browser', 'ok'],
  ])
  assert.equal(report.checks[1].detail, 'Chrome/140.0.0.0')
})

test('checkEnvironment reports a missing playwright-core with an install command', async () => {
  const report = await checkEnvironment({
    browserChannel: 'chrome',
    loadPlaywright: async () => {
      throw new Error('Cannot find package playwright-core')
    },
  })
  assert.equal(report.ok, false)
  const playwright = report.checks.find((check) => check.id === 'playwright-core')
  const browser = report.checks.find((check) => check.id === 'browser')
  assert.equal(playwright.status, 'missing')
  const pluginRoot = dirname(fileURLToPath(new URL('../package.json', import.meta.url)))
  assert.ok(playwright.installCommand.endsWith(`"${pluginRoot}" && pnpm install`))
  assert.equal(browser.status, 'skipped')

  await assert.rejects(
    () => assertEnvironmentReady({
      browserChannel: 'chrome',
      loadPlaywright: async () => {
        throw new Error('Cannot find package playwright-core')
      },
    }),
    (error) => {
      assert.equal(error.code, 'environment-not-ready')
      assert.match(error.message, /playwright-core/)
      assert.match(error.message, /安装命令/)
      return true
    },
  )
})

test('checkEnvironment reports a browser launch failure with a download link', async () => {
  const report = await checkEnvironment({
    browserChannel: 'chrome',
    loadPlaywright: async () => fakeChromium({
      launch: async () => {
        throw new Error('Chromium distribution chrome is not found')
      },
    }),
  })
  assert.equal(report.ok, false)
  const browser = report.checks.find((check) => check.id === 'browser')
  assert.equal(browser.status, 'error')
  assert.match(browser.message, /channel "chrome"/)
  assert.equal(browser.downloadUrl, 'https://www.google.com/chrome/')
  assert.match(browser.detail, /not found/)

  const text = renderEnvironmentResult(report)[0].text
  assert.match(text, /运行环境未就绪/)
  assert.match(text, /下载地址：https:\/\/www\.google\.com\/chrome\//)
})

test('checkEnvironment times out a browser launch that never resolves', async () => {
  const report = await checkEnvironment({
    browserChannel: 'chrome',
    launchTimeoutMs: 20,
    loadPlaywright: async () => fakeChromium({
      launch: () => new Promise(() => {}),
    }),
  })
  assert.equal(report.ok, false)
  const browser = report.checks.find((check) => check.id === 'browser')
  assert.equal(browser.status, 'error')
  assert.match(browser.detail, /超时/)
})
