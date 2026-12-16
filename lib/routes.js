/**
 * Authenticated Host routes used by the UX fidelity check page. Browser callers
 * and the setup tool share project-config.js, so the page does not own a
 * second copy of the config rules.
 */

import { randomUUID } from 'node:crypto'
import { readFile, realpath } from 'node:fs/promises'
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path'

import { comparePages, normalizeActions } from './core/engine.js'
import { checkEntryAddresses } from './config/entry-check.js'
import { exploreDesign, resolveExploreOptions, summarizeExploreResult } from './exploration/explore.js'
import {
  assertEntryAddresses,
  EXPLORE_LIMITS,
  normalizeConfig,
  readProjectConfig,
  saveProjectConfig,
  SetupError,
} from './config/project-config.js'
import { assertEnvironmentReady, checkEnvironment } from './config/environment.js'
import { summarizeCheckResult } from './report/summarize-result.js'
import { analysisOptions, createPageAnalyses } from './core/analysis.js'
import { listPairModels } from './pairing/model-pairing.js'

export const ROUTE_PREFIX = '/dsh-ux-fidelity/api'
const CONFIG_ROUTE = `${ROUTE_PREFIX}/config`
const ENVIRONMENT_ROUTE = `${ROUTE_PREFIX}/environment`
const ENTRY_CHECK_ROUTE = `${ROUTE_PREFIX}/entry-check`
const CHECK_ROUTE = `${ROUTE_PREFIX}/check`
const ANALYZE_ROUTE = `${ROUTE_PREFIX}/analyze`
const FINISH_ROUTE = `${ROUTE_PREFIX}/finish-exploration`
const MODELS_ROUTE = `${ROUTE_PREFIX}/models`
const COMPARE_PAIR_ROUTE = `${ROUTE_PREFIX}/compare-pair`
const EXPLORE_ROUTE = `${ROUTE_PREFIX}/explore`
const EXPLORE_FILE_ROUTE_PREFIX = `${ROUTE_PREFIX}/explore-file/`
const REPORT_ROUTE_PREFIX = `${ROUTE_PREFIX}/report/`
const BODY_LIMIT_BYTES = 64 * 1024
const TASK_RUN_ID = /^\d{8}-\d{6}-[0-9a-f]{6}$/u
const REPORT_RUN_DIR = /^report-\d+$/u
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
 *   reportRoot: string,
 * }} options
 */
export function registerProjectRoutes(ctx, options) {
  if (!isAbsolute(options.reportRoot)) throw new Error('报告根目录必须是绝对路径。')
  ctx.inject(['webServer'], (webCtx) => {
    webCtx.effect(() => {
      const controller = new AbortController()
      const scope = { listModels: () => listPairModels(ctx), ...options, analyses: options.analyses ?? createPageAnalyses(options),
        signal: controller.signal, explorations: new Map() }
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

    if (pathname === ANALYZE_ROUTE || pathname === COMPARE_PAIR_ROUTE || pathname === FINISH_ROUTE) {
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
      await handleExploreFile(req, res, pathname, options.reportRoot)
      return
    }

    if (pathname.startsWith(REPORT_ROUTE_PREFIX)) {
      await handleReport(req, res, pathname, options.reportRoot)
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
      reportRoot: options.reportRoot,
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

function previewForWeb({ screenshotPath, ...state }) {
  const token = screenshotPath && Buffer.from(dirname(screenshotPath)).toString('base64url')
  return { ...state, screenshotUrl: token ? `${EXPLORE_FILE_ROUTE_PREFIX}${token}/${basename(screenshotPath)}` : '' }
}

async function handlePages(req, res, pathname, options) {
  const body = await readJsonBody(req)
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new SetupError('invalid-body', '请求体必须是一个对象。')
  if (pathname === FINISH_ROUTE) {
    const finish = options.explorations.get(body.runId)
    if (!finish) throw new SetupError('exploration-ended', '本次探索已结束。', 410)
    finish.abort()
    sendJson(res, 200, { finishing: true })
    return
  }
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
      browserChannel, threshold: options.threshold, reportRoot: options.reportRoot,
    })
    await (options.assertEnvironment ?? assertEnvironmentReady)({ browserChannel })
    if (res.destroyed || signal.aborted) return
    res.writeHead(200, { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store' })
    const write = (event) => {
      if (!signal.aborted && !res.destroyed) res.write(`${JSON.stringify(event)}\n`)
    }
    // Ending exploration retains this stream and allows pairing to finish.
    // Disconnecting still cancels the entire analysis, including pairing.
    const runId = randomUUID()
    const finish = new AbortController()
    options.explorations.set(runId, finish)
    try {
      const result = await options.analyses.analyze(input, { signal, finishSignal: finish.signal, progress(event) {
        if (event.phase !== 'explore') options.explorations.delete(runId)
        write({ ...event, runId, ...(event.preview ? { preview: previewForWeb(event.preview) } : {}) })
      } })
      for (const side of Object.values(result.sides)) {
        side.states = side.states.map(previewForWeb)
      }
      write({ type: 'result', result })
    } catch (error) {
      write({ type: 'error', code: error.code || 'analysis-failed', message: errorMessage(error) })
    } finally {
      options.explorations.delete(runId)
      if (!res.destroyed) res.end()
    }
  } finally {
    res.off?.('close', closed)
  }
}

async function handleExplore(req, res, options) {
  const body = await readJsonBody(req)
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new SetupError('invalid-body', '请求体必须是一个对象。')
  }
  const normalized = await resolveExploreOptions(body)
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
      reportRoot: options.reportRoot,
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

async function handleExploreFile(req, res, pathname, reportRoot) {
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
  if (!isTaskArtifactDir(resolvedRunDir, 'explore', reportRoot)) {
    sendJson(res, 404, { code: 'not-found', message: '探索截图不存在。' })
    return
  }

  let data
  try {
    data = await readArtifact(reportRoot, join(resolvedRunDir, file))
  } catch (error) {
    if (error instanceof SetupError) throw error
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

async function handleReport(req, res, pathname, reportRoot) {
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
  if (!isTaskArtifactDir(reportDir, 'report', reportRoot)) {
    sendJson(res, 404, { code: 'not-found', message: '报告文件不存在。' })
    return
  }

  let data
  try {
    data = await readArtifact(reportRoot, join(reportDir, file))
  } catch (error) {
    if (error instanceof SetupError) throw error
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

async function readArtifact(root, path) {
  const [actualRoot, actualFile] = await Promise.all([realpath(root), realpath(path)])
  if (actualFile !== join(actualRoot, relative(root, path))) {
    throw new SetupError('not-found', '报告文件不存在。', 404)
  }
  return readFile(actualFile)
}

function isTaskArtifactDir(dir, kind, root) {
  const parent = dirname(dir)
  if (parent === root) return true
  if (dirname(parent) !== root) return false
  if (!TASK_RUN_ID.test(basename(parent))) return false
  const leaf = basename(dir)
  return kind === 'explore' ? leaf === 'design' || leaf === 'app' : REPORT_RUN_DIR.test(leaf)
}

function readSelector(value, field) {
  if (value === undefined || value === null) return ''
  if (typeof value !== 'string') {
    throw new SetupError('check-invalid', `${field} 必须是字符串。`)
  }
  return value.trim()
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
