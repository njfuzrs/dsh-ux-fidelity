/**
 * Authenticated Host routes used by the UX fidelity check page. Browser callers
 * and the setup tool share project-config.js, so the page does not own a
 * second copy of the config rules.
 */

import { readFile } from 'node:fs/promises'
import { basename, dirname, isAbsolute, join, resolve } from 'node:path'

import { comparePages, normalizeActions } from './engine.js'
import { checkEntryAddresses } from './entry-check.js'
import { exploreDesign, resolveExploreOptions, summarizeExploreResult } from './explore.js'
import {
  assertEntryAddresses,
  EXPLORE_LIMITS,
  normalizeConfig,
  readProjectConfig,
  resolveProjectRoot,
  saveProjectConfig,
  SetupError,
} from './project-config.js'
import { assertEnvironmentReady, checkEnvironment } from './environment.js'
import { summarizeCheckResult } from './summarize-result.js'
import { analysisOptions, createPageAnalyses, debugJson } from './analysis.js'
import { listPairModels } from './model-pairing.js'

export const ROUTE_PREFIX = '/dsh-ux-fidelity/api'
const CONFIG_ROUTE = `${ROUTE_PREFIX}/config`
const ENVIRONMENT_ROUTE = `${ROUTE_PREFIX}/environment`
const ENTRY_CHECK_ROUTE = `${ROUTE_PREFIX}/entry-check`
const CHECK_ROUTE = `${ROUTE_PREFIX}/check`
const ANALYZE_ROUTE = `${ROUTE_PREFIX}/analyze`
const MODELS_ROUTE = `${ROUTE_PREFIX}/models`
const COMPARE_PAIR_ROUTE = `${ROUTE_PREFIX}/compare-pair`
const EXPLORE_ROUTE = `${ROUTE_PREFIX}/explore`
const EXPLORE_FILE_ROUTE_PREFIX = `${ROUTE_PREFIX}/explore-file/`
const DEBUG_FILE_ROUTE_PREFIX = `${ROUTE_PREFIX}/debug-file/`
const REPORT_ROUTE_PREFIX = `${ROUTE_PREFIX}/report/`
const BODY_LIMIT_BYTES = 64 * 1024
const REPORT_FILES = new Map([
  ['report.html', 'text/html; charset=utf-8'],
  ['result.json', 'application/json; charset=utf-8'],
  ['design.png', 'image/png'],
  ['app.png', 'image/png'],
  ['diff.png', 'image/png'],
])

/**
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {{
 *   threshold?: number,
 *   browserChannel?: string,
 *   checkEnvironment?: typeof checkEnvironment,
 *   checkEntries?: typeof checkEntryAddresses,
 *   assertEnvironment?: (options: { browserChannel: string }) => Promise<void>,
 *   runCheck?: typeof comparePages,
 *   runExplore?: typeof exploreDesign,
 *   analyses?: ReturnType<typeof createPageAnalyses>,
 *   defaultReportRoot?: string | (() => string | Promise<string>),
 * }} options
 */
export function registerProjectRoutes(ctx, options = {}) {
  ctx.inject(['webServer'], (webCtx) => {
    webCtx.effect(() => {
      const controller = new AbortController()
      const scope = { listModels: () => listPairModels(ctx), ...options, analyses: options.analyses ?? createPageAnalyses(options), signal: controller.signal }
      const unregister = webCtx.webServer.register({
        kind: 'prefix', auth: 'required', path: ROUTE_PREFIX,
        handler: (req, res, peer) => handleRequest(req, res, peer, scope),
      })
      return () => { controller.abort(); unregister() }
    }, `dsh-ux-fidelity: config routes under ${ROUTE_PREFIX}`)
  })
}

async function handleRequest(req, res, peer, options) {
  try {
    if (peer?.principal?.kind !== 'owner') {
      sendJson(res, 403, { code: 'forbidden', message: 'owner access required' })
      return
    }
    const pathname = new URL(String(req.url), 'http://localhost').pathname.replace(/\/+$/, '')

    if (pathname === MODELS_ROUTE) {
      if (req.method !== 'GET') {
        res.writeHead(405, { allow: 'GET' })
        res.end()
        return
      }
      try {
        sendJson(res, 200, await options.listModels())
      } catch {
        sendJson(res, 503, { code: 'model-catalog-unavailable', message: 'DSH 模型列表暂不可用。' })
      }
      return
    }

    if (pathname === ENVIRONMENT_ROUTE) {
      if (req.method !== 'GET') {
        res.writeHead(405, { allow: 'GET', 'content-type': 'application/json; charset=utf-8' })
        res.end(JSON.stringify({ code: 'method-not-allowed', message: '仅支持 GET。' }))
        return
      }
      const probe = typeof options.checkEnvironment === 'function' ? options.checkEnvironment : checkEnvironment
      const report = await probe({
        browserChannel: typeof options.browserChannel === 'string' && options.browserChannel.trim() !== ''
          ? options.browserChannel.trim()
          : 'chrome',
      })
      sendJson(res, 200, report)
      return
    }

    if (pathname === ANALYZE_ROUTE || pathname === COMPARE_PAIR_ROUTE) {
      if (req.method !== 'POST') {
        res.writeHead(405, { allow: 'POST', 'content-type': 'application/json; charset=utf-8' })
        res.end(JSON.stringify({ code: 'method-not-allowed', message: '仅支持 POST。' }))
        return
      }
      await handlePages(req, res, pathname, options)
      return
    }

    if (pathname === CHECK_ROUTE) {
      if (req.method !== 'POST') {
        res.writeHead(405, { allow: 'POST', 'content-type': 'application/json; charset=utf-8' })
        res.end(JSON.stringify({ code: 'method-not-allowed', message: '仅支持 POST。' }))
        return
      }
      await handleCheck(req, res, options)
      return
    }

    if (pathname === ENTRY_CHECK_ROUTE) {
      if (req.method !== 'POST') {
        res.writeHead(405, { allow: 'POST', 'content-type': 'application/json; charset=utf-8' })
        res.end(JSON.stringify({ code: 'method-not-allowed', message: '仅支持 POST。' }))
        return
      }
      await handleEntryCheck(req, res, options)
      return
    }

    if (pathname === EXPLORE_ROUTE) {
      if (req.method === 'GET') {
        sendJson(res, 200, { limits: EXPLORE_LIMITS })
        return
      }
      if (req.method !== 'POST') {
        res.writeHead(405, { allow: 'GET, POST', 'content-type': 'application/json; charset=utf-8' })
        res.end(JSON.stringify({ code: 'method-not-allowed', message: '仅支持 GET 和 POST。' }))
        return
      }
      await handleExplore(req, res, options)
      return
    }

    if (pathname.startsWith(EXPLORE_FILE_ROUTE_PREFIX)) {
      await handleExploreFile(req, res, pathname)
      return
    }

    if (pathname.startsWith(DEBUG_FILE_ROUTE_PREFIX)) {
      await handleDebugFile(req, res, pathname, options.analyses)
      return
    }

    if (pathname.startsWith(REPORT_ROUTE_PREFIX)) {
      await handleReport(req, res, pathname)
      return
    }

    if (pathname !== CONFIG_ROUTE) {
      sendJson(res, 404, { code: 'not-found', message: 'unknown dsh-ux-fidelity endpoint' })
      return
    }

    if (req.method === 'GET') {
      const query = new URL(String(req.url), 'http://localhost').searchParams
      const result = await readProjectConfig(query.get('project'), options)
      sendJson(res, 200, result)
      return
    }

    if (req.method === 'POST') {
      let body
      try {
        body = await readJsonBody(req)
      } catch (error) {
        sendJson(res, error instanceof SetupError ? error.status : 400, {
          code: error instanceof SetupError ? error.code : 'invalid-body',
          message: errorMessage(error),
        })
        return
      }
      if (body === null || typeof body !== 'object' || Array.isArray(body)) {
        sendJson(res, 400, { code: 'invalid-body', message: '请求体必须是一个对象。' })
        return
      }
      if (body.config === null || typeof body.config !== 'object' || Array.isArray(body.config)) {
        sendJson(res, 400, { code: 'invalid-config', message: 'config 必须是一个对象。' })
        return
      }
      if (!Object.prototype.hasOwnProperty.call(body, 'revision')) {
        sendJson(res, 400, { code: 'revision-required', message: '请求必须带上读取配置时返回的 revision。' })
        return
      }
      const result = await saveProjectConfig(body.projectRoot, body.config, {
        ...options,
        expectedRevision: body.revision,
      })
      sendJson(res, 200, result)
      return
    }

    res.writeHead(405, { allow: 'GET, POST', 'content-type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify({ code: 'method-not-allowed', message: '仅支持 GET 和 POST。' }))
  } catch (error) {
    if (res.destroyed || res.writableEnded) return
    if (error?.code === 'environment-not-ready') {
      sendJson(res, 503, { code: 'environment-not-ready', message: errorMessage(error) })
      return
    }
    const status = error instanceof SetupError ? error.status : 500
    sendJson(res, status, {
      code: error instanceof SetupError ? error.code : 'internal-error',
      message: errorMessage(error),
    })
  }
}

async function handleEntryCheck(req, res, options) {
  const body = await readJsonBody(req)
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new SetupError('invalid-body', '请求体必须是一个对象。')
  }
  if (typeof body.designUrl !== 'string' || typeof body.appUrl !== 'string') {
    throw new SetupError('entry-check-invalid', 'designUrl 和 appUrl 必须是字符串。')
  }
  const checkEntries = typeof options.checkEntries === 'function'
    ? options.checkEntries
    : checkEntryAddresses
  const result = await checkEntries({
    designUrl: body.designUrl,
    appUrl: body.appUrl,
  })
  sendJson(res, 200, result)
}

async function handleCheck(req, res, options) {
  const body = await readJsonBody(req)
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new SetupError('invalid-body', '请求体必须是一个对象。')
  }
  const config = normalizeConfig(body.config, { threshold: options.threshold })
  assertEntryAddresses(config)
  let designActions
  let appActions
  try {
    designActions = normalizeActions(body.designActions, 'designActions')
    appActions = normalizeActions(body.appActions, 'appActions')
  } catch (error) {
    throw new SetupError('actions-invalid', errorMessage(error), 400)
  }
  const designSelector = readSelector(body.designSelector, 'designSelector')
  const appSelector = readSelector(body.appSelector, 'appSelector')
  const reportRoot = await resolveReportRoot(body.projectRoot, options)
  const browserChannel = channelOf(options)
  const assertEnvironment = typeof options.assertEnvironment === 'function'
    ? options.assertEnvironment
    : assertEnvironmentReady
  const runCheck = typeof options.runCheck === 'function' ? options.runCheck : comparePages

  await assertEnvironment({ browserChannel })

  const controller = new AbortController()
  const canAbort = typeof res.on === 'function' && typeof res.off === 'function'
  const onClose = () => {
    if (!res.writableEnded) controller.abort()
  }
  if (canAbort) res.on('close', onClose)
  let result
  try {
    result = await runCheck({
      designUrl: config.designUrl,
      appUrl: config.appUrl,
      designSelector,
      appSelector,
      designActions,
      appActions,
      width: config.width,
      height: config.height,
      threshold: config.threshold,
      locale: config.locale,
      colorScheme: config.colorScheme,
      browserChannel,
      reportRoot,
      signal: controller.signal,
    })
  } finally {
    if (canAbort) res.off('close', onClose)
  }

  sendComparison(res, result)
}

function sendComparison(res, result) {
  const reportDir = dirname(String(result.reportPath))
  const reportUrl = `${REPORT_ROUTE_PREFIX}${Buffer.from(reportDir).toString('base64url')}/report.html`
  sendJson(res, 200, { ...summarizeCheckResult(result), reportUrl })
}

async function handlePages(req, res, pathname, options) {
  const body = await readJsonBody(req)
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new SetupError('invalid-body', '请求体必须是一个对象。')
  const controller = new AbortController()
  const signal = AbortSignal.any([controller.signal, options.signal])
  const closed = () => { if (!res.writableEnded) controller.abort() }
  res.on?.('close', closed)
  try {
    if (pathname === COMPARE_PAIR_ROUTE) {
      const result = await options.analyses.compare(body, signal)
      if (!signal.aborted) sendComparison(res, result)
      return
    }
    const browserChannel = channelOf(options)
    const input = await analysisOptions(body, {
      browserChannel, threshold: options.threshold, reportRoot: await resolveReportRoot(body.projectRoot, options),
    })
    await (options.assertEnvironment ?? assertEnvironmentReady)({ browserChannel })
    if (res.destroyed || signal.aborted) return
    res.writeHead(200, { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store' })
    const write = (event) => {
      if (!signal.aborted && !res.destroyed) res.write(`${JSON.stringify(event)}\n`)
    }
    try {
      const result = await options.analyses.analyze(input, { signal, progress: write })
      for (const side of Object.values(result.sides)) {
        side.states = side.states.map(({ screenshotPath, ...state }) => {
          const token = screenshotPath && Buffer.from(dirname(screenshotPath)).toString('base64url')
          return { ...state, screenshotUrl: token ? `${EXPLORE_FILE_ROUTE_PREFIX}${token}/${basename(screenshotPath)}` : '' }
        })
      }
      const { debugPath, ...preview } = result
      if (debugPath) {
        preview.debugUrl = `${DEBUG_FILE_ROUTE_PREFIX}${result.analysisId}/debug.json`
      }
      write({ type: 'result', result: preview })
    } catch (error) {
      write({ type: 'error', code: error.code || 'analysis-failed', message: errorMessage(error) })
    } finally {
      if (!res.destroyed) res.end()
    }
  } finally {
    res.off?.('close', closed)
  }
}

async function handleDebugFile(req, res, pathname, analyses) {
  if (req.method !== 'GET') {
    res.writeHead(405, { allow: 'GET', 'content-type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify({ code: 'method-not-allowed', message: '仅支持 GET。' }))
    return
  }
  const id = /^([0-9a-f-]{36})\/debug\.json$/u.exec(pathname.slice(DEBUG_FILE_ROUTE_PREFIX.length))?.[1]
  const diagnostics = id && analyses.debug(id)
  if (!diagnostics) {
    sendJson(res, 404, { code: 'not-found', message: '调试数据不存在。' })
    return
  }
  const data = Buffer.from(debugJson(diagnostics))
  res.writeHead(200, {
    'content-type': 'application/json; charset=utf-8',
    'content-disposition': 'attachment; filename="ux-fidelity-debug.json"',
    'cache-control': 'no-store',
    'content-length': data.length,
    'x-content-type-options': 'nosniff',
  })
  res.end(data)
}

async function handleExplore(req, res, options) {
  const body = await readJsonBody(req)
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new SetupError('invalid-body', '请求体必须是一个对象。')
  }
  const normalized = await resolveExploreOptions(body)
  const reportRoot = await resolveReportRoot(body.projectRoot, options)
  const browserChannel = channelOf(options)
  const assertEnvironment = typeof options.assertEnvironment === 'function'
    ? options.assertEnvironment
    : assertEnvironmentReady
  const runExplore = typeof options.runExplore === 'function' ? options.runExplore : exploreDesign

  await assertEnvironment({ browserChannel })

  const controller = new AbortController()
  const canAbort = typeof res.on === 'function' && typeof res.off === 'function'
  const onClose = () => {
    if (!res.writableEnded) controller.abort()
  }
  if (canAbort) res.on('close', onClose)
  let result
  try {
    result = await runExplore({
      ...normalized,
      browserChannel,
      reportRoot,
      signal: controller.signal,
    })
  } finally {
    if (canAbort) res.off('close', onClose)
  }
  const summary = summarizeExploreResult(result, { includeGraph: true })
  const outputDir = typeof result.outputDir === 'string' && result.outputDir !== ''
    ? resolve(result.outputDir)
    : ''
  const token = outputDir === '' ? '' : Buffer.from(outputDir).toString('base64url')
  summary.states = summary.states.map((state) => ({
    ...state,
    screenshotUrl: token !== '' && typeof state.screenshot === 'string' && state.screenshot !== ''
      ? `${EXPLORE_FILE_ROUTE_PREFIX}${token}/${state.screenshot}`
      : '',
  }))
  sendJson(res, 200, summary)
}

async function handleExploreFile(req, res, pathname) {
  if (req.method !== 'GET') {
    res.writeHead(405, { allow: 'GET', 'content-type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify({ code: 'method-not-allowed', message: '仅支持 GET。' }))
    return
  }
  const rest = pathname.slice(EXPLORE_FILE_ROUTE_PREFIX.length)
  const slash = rest.indexOf('/')
  if (slash <= 0) {
    sendJson(res, 404, { code: 'not-found', message: '探索截图不存在。' })
    return
  }
  const token = rest.slice(0, slash)
  const file = rest.slice(slash + 1)
  if (!/^S\d+\.png$/.test(file)) {
    sendJson(res, 404, { code: 'not-found', message: '探索截图不存在。' })
    return
  }
  const runDir = decodeReportToken(token)
  if (runDir === null) {
    sendJson(res, 404, { code: 'not-found', message: '探索截图不存在。' })
    return
  }
  const resolvedRunDir = resolve(runDir)
  if (basename(dirname(resolvedRunDir)) !== 'dsh-ux-fidelity-reports') {
    sendJson(res, 404, { code: 'not-found', message: '探索截图不存在。' })
    return
  }

  let data
  try {
    data = await readFile(join(resolvedRunDir, file))
  } catch (error) {
    if (error?.code === 'ENOENT' || error?.code === 'ENOTDIR') {
      sendJson(res, 404, { code: 'not-found', message: '探索截图不存在。' })
      return
    }
    throw new SetupError('explore-file-read-failed', `读取探索截图失败：${errorMessage(error)}`, 500)
  }
  res.writeHead(200, {
    'content-type': 'image/png',
    'cache-control': 'no-store',
    'content-length': data.length,
    'x-content-type-options': 'nosniff',
  })
  res.end(data)
}

async function handleReport(req, res, pathname) {
  if (req.method !== 'GET') {
    res.writeHead(405, { allow: 'GET', 'content-type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify({ code: 'method-not-allowed', message: '仅支持 GET。' }))
    return
  }
  const rest = pathname.slice(REPORT_ROUTE_PREFIX.length)
  const slash = rest.indexOf('/')
  if (slash <= 0) {
    sendJson(res, 404, { code: 'not-found', message: '报告文件不存在。' })
    return
  }
  const token = rest.slice(0, slash)
  const file = rest.slice(slash + 1)
  const contentType = REPORT_FILES.get(file)
  if (contentType === undefined) {
    sendJson(res, 404, { code: 'not-found', message: '报告文件不存在。' })
    return
  }
  const runDir = decodeReportToken(token)
  if (runDir === null) {
    sendJson(res, 404, { code: 'not-found', message: '报告文件不存在。' })
    return
  }
  const reportDir = resolve(runDir)
  if (basename(dirname(reportDir)) !== 'dsh-ux-fidelity-reports') {
    sendJson(res, 404, { code: 'not-found', message: '报告文件不存在。' })
    return
  }

  let data
  try {
    data = await readFile(join(reportDir, file))
  } catch (error) {
    if (error?.code === 'ENOENT' || error?.code === 'ENOTDIR') {
      sendJson(res, 404, { code: 'not-found', message: '报告文件不存在。' })
      return
    }
    throw new SetupError('report-read-failed', `读取报告失败：${errorMessage(error)}`, 500)
  }
  const headers = {
    'content-type': contentType,
    'cache-control': 'no-store',
    'content-length': data.length,
    'x-content-type-options': 'nosniff',
  }
  if (file === 'report.html') {
    headers['content-security-policy'] = "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'"
  }
  res.writeHead(200, headers)
  res.end(data)
}

function decodeReportToken(token) {
  if (token.length === 0 || token.length > 4096) return null
  const value = Buffer.from(token, 'base64url').toString('utf8')
  if (value === '' || !isAbsolute(value)) return null
  return value
}

function readSelector(value, field) {
  if (value === undefined || value === null) return ''
  if (typeof value !== 'string') {
    throw new SetupError('check-invalid', `${field} 必须是字符串。`)
  }
  return value.trim()
}

async function resolveReportRoot(projectRootValue, options) {
  let fallbackInput = options.defaultReportRoot
  if (typeof fallbackInput === 'function') {
    try {
      fallbackInput = await fallbackInput()
    } catch {
      fallbackInput = ''
    }
  }
  const fallback = typeof fallbackInput === 'string' && fallbackInput.trim() !== ''
    ? resolve(fallbackInput)
    : process.cwd()
  if (typeof projectRootValue !== 'string' || projectRootValue.trim() === '') {
    return join(fallback, 'dsh-ux-fidelity-reports')
  }
  const root = await resolveProjectRoot(projectRootValue)
  return join(root, 'dsh-ux-fidelity-reports')
}

function channelOf(options) {
  return typeof options.browserChannel === 'string' && options.browserChannel.trim() !== ''
    ? options.browserChannel.trim()
    : 'chrome'
}

async function readJsonBody(req) {
  return await new Promise((resolvePromise, rejectPromise) => {
    const chunks = []
    let size = 0
    let settled = false

    const rejectOnce = (error) => {
      if (settled) return
      settled = true
      rejectPromise(error)
    }

    req.on('data', (chunk) => {
      if (settled) return
      size += chunk.length
      if (size > BODY_LIMIT_BYTES) {
        rejectOnce(new SetupError('body-too-large', '请求体超过大小限制。', 413))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (settled) return
      const text = Buffer.concat(chunks).toString('utf8')
      if (text.trim() === '') {
        settled = true
        resolvePromise({})
        return
      }
      try {
        const parsed = JSON.parse(text)
        settled = true
        resolvePromise(parsed)
      } catch (error) {
        rejectOnce(new SetupError('invalid-json', `请求体不是有效的 JSON：${errorMessage(error)}`))
      }
    })
    req.on('error', (error) => rejectOnce(error))
  })
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(body),
  })
  res.end(body)
}

function errorMessage(error) {
  return error instanceof Error ? error.message : String(error)
}
