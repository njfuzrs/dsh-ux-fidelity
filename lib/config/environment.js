/**
 * Runtime environment checks for the UX fidelity tooling. Both checks are
 * read-only probes: load the npm dependency and launch a headless browser once,
 * then report what is missing and how to fix it. Nothing is installed here.
 */

import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const PLUGIN_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const DEFAULT_CHANNEL = 'chrome'
const BROWSER_PROBE_TIMEOUT_MS = 15000

function normalizeChannel(value) {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : DEFAULT_CHANNEL
}

function errorMessage(error) {
  return error instanceof Error ? error.message : String(error)
}

function playwrightInstallCommand() {
  return process.platform === 'win32'
    ? `cd /d "${PLUGIN_DIR}" && pnpm install`
    : `cd "${PLUGIN_DIR}" && pnpm install`
}

function browserDownloadUrl(channel) {
  if (channel === 'chrome' || channel.startsWith('chrome-')) return 'https://www.google.com/chrome/'
  if (channel === 'msedge' || channel.startsWith('msedge-')) return 'https://www.microsoft.com/edge'
  return ''
}

async function defaultLoadPlaywright() {
  const playwright = await import('playwright-core')
  return playwright.chromium
}

async function launchWithTimeout(chromium, channel, timeoutMs) {
  let timer
  const launching = Promise.resolve().then(() => chromium.launch({ channel, headless: true }))
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`启动浏览器超时（${timeoutMs}ms）`)), timeoutMs)
  })
  try {
    return await Promise.race([launching, timeout])
  } catch (error) {
    // A launch that finishes after the timeout must not leak a browser process.
    launching.then(
      (browser) => Promise.resolve(browser?.close?.()).catch(() => {}),
      () => {},
    )
    throw error
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Check that playwright-core can be loaded and that the configured browser
 * channel can start headless. Never throws for a failed probe; the result
 * describes each check with status, message, detail and fix guidance.
 *
 * @param {{
 *   browserChannel?: string,
 *   launchTimeoutMs?: number,
 *   loadPlaywright?: () => Promise<any>,
 * }} [options]
 */
export async function checkEnvironment(options = {}) {
  const browserChannel = normalizeChannel(options.browserChannel)
  const timeoutMs = Number.isInteger(options.launchTimeoutMs) && options.launchTimeoutMs > 0
    ? options.launchTimeoutMs
    : BROWSER_PROBE_TIMEOUT_MS
  const loadPlaywright = typeof options.loadPlaywright === 'function'
    ? options.loadPlaywright
    : defaultLoadPlaywright

  const checks = []
  let chromium = null
  try {
    chromium = await loadPlaywright()
    if (!chromium || typeof chromium.launch !== 'function') {
      throw new Error('playwright-core 没有导出 chromium.launch')
    }
    checks.push({
      id: 'playwright-core',
      status: 'ok',
      message: 'playwright-core 已安装，可以加载。',
      detail: '',
      installCommand: '',
      downloadUrl: '',
    })
  } catch (error) {
    checks.push({
      id: 'playwright-core',
      status: 'missing',
      message: '缺少 playwright-core 依赖。',
      detail: errorMessage(error),
      installCommand: playwrightInstallCommand(),
      downloadUrl: '',
    })
  }

  if (!chromium) {
    checks.push({
      id: 'browser',
      status: 'skipped',
      message: `缺少 playwright-core，未检查浏览器 channel "${browserChannel}"。`,
      detail: '',
      installCommand: '',
      downloadUrl: '',
    })
    return { ok: false, browserChannel, checks }
  }

  try {
    const browser = await launchWithTimeout(chromium, browserChannel, timeoutMs)
    let version = ''
    try {
      version = typeof browser.version === 'function' ? browser.version() : ''
    } catch {
      version = ''
    }
    await Promise.resolve(browser.close?.()).catch(() => {})
    checks.push({
      id: 'browser',
      status: 'ok',
      message: `浏览器可以启动（channel "${browserChannel}"）。`,
      detail: version,
      installCommand: '',
      downloadUrl: '',
    })
  } catch (error) {
    checks.push({
      id: 'browser',
      status: 'error',
      message: `无法启动浏览器 channel "${browserChannel}"。请确认本机已安装 Google Chrome，或在插件配置中修改 browserChannel。`,
      detail: errorMessage(error),
      installCommand: '',
      downloadUrl: browserDownloadUrl(browserChannel),
    })
  }

  return {
    ok: checks.every((check) => check.status === 'ok'),
    browserChannel,
    checks,
  }
}

/**
 * Run the environment checks for a comparison and throw one actionable error
 * when a dependency or the browser is unavailable.
 *
 * @param {{ browserChannel?: string }} [options]
 */
export async function assertEnvironmentReady(options = {}) {
  const report = await checkEnvironment(options)
  if (report.ok) return report

  const failed = report.checks.filter((check) => check.status === 'missing' || check.status === 'error')
  const lines = ['环境未就绪，无法运行UX还原度检查：']
  for (const check of failed) {
    lines.push(`- ${check.message}${check.detail ? `（${check.detail}）` : ''}`)
    if (check.installCommand) lines.push(`  安装命令：${check.installCommand}`)
    if (check.downloadUrl) lines.push(`  下载地址：${check.downloadUrl}`)
  }
  const error = new Error(lines.join('\n'))
  error.code = 'environment-not-ready'
  error.environment = report
  throw error
}

export function renderEnvironmentResult(report) {
  const lines = [
    report.ok ? '**运行环境已就绪**' : '**运行环境未就绪**',
    '',
    `- 浏览器 channel：${report.browserChannel}`,
  ]
  for (const check of report.checks) {
    const title = check.id === 'playwright-core' ? 'playwright-core' : '浏览器'
    const mark = check.status === 'ok' ? '✓' : check.status === 'skipped' ? '-' : '✗'
    const detail = check.detail ? `（${check.detail}）` : ''
    lines.push(`- ${mark} ${title}：${check.message}${detail}`)
    if (check.installCommand) lines.push(`  安装命令：\`${check.installCommand}\``)
    if (check.downloadUrl) lines.push(`  下载地址：${check.downloadUrl}`)
  }
  if (report.ok) {
    lines.push('', '环境和浏览器均已准备好，可以运行 design_fidelity_check。')
  } else {
    lines.push('', '按上面的提示处理后重新检查；本工具不会自动安装依赖或浏览器。')
  }
  return [{ type: 'text', text: lines.join('\n') }]
}
