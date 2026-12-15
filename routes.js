/**
 * Authenticated Host routes used by the Design fidelity page. Browser callers
 * and the setup tool share project-config.js, so the page does not own a
 * second copy of the config rules.
 */

import {
  readProjectConfig,
  saveProjectConfig,
  SetupError,
} from './project-config.js'
import { checkEnvironment } from './environment.js'

export const ROUTE_PREFIX = '/dsh-ux-fidelity/api'
const CONFIG_ROUTE = `${ROUTE_PREFIX}/config`
const ENVIRONMENT_ROUTE = `${ROUTE_PREFIX}/environment`
const BODY_LIMIT_BYTES = 64 * 1024

/**
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {{
 *   threshold?: number,
 *   browserChannel?: string,
 *   checkEnvironment?: typeof checkEnvironment,
 * }} options
 */
export function registerProjectRoutes(ctx, options = {}) {
  ctx.inject(['webServer'], (webCtx) => {
    webCtx.effect(() => webCtx.webServer.register({
      kind: 'prefix',
      auth: 'required',
      path: ROUTE_PREFIX,
      handler: (req, res, peer) => handleRequest(req, res, peer, options),
    }), `dsh-ux-fidelity: config routes under ${ROUTE_PREFIX}`)
  })
}

async function handleRequest(req, res, peer, options) {
  try {
    if (peer?.principal?.kind !== 'owner') {
      sendJson(res, 403, { code: 'forbidden', message: 'owner access required' })
      return
    }
    const pathname = new URL(String(req.url), 'http://localhost').pathname.replace(/\/+$/, '')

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
    const status = error instanceof SetupError ? error.status : 500
    sendJson(res, status, {
      code: error instanceof SetupError ? error.code : 'internal-error',
      message: errorMessage(error),
    })
  }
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
