/**
 * Entry address preflight. Before a comparison or design exploration starts,
 * make sure the two addresses can be opened: local files must exist and be
 * readable, and HTTP(S) pages must accept a request. This is a connectivity
 * probe, not a page render check.
 */

import { constants } from 'node:fs'
import { access, stat } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

import { normalizePageUrl } from '../core/engine.js'

const DEFAULT_TIMEOUT_MS = 8000
const MAX_TIMEOUT_MS = 30000
const TLS_CODES = /CERT|SELF_SIGNED|UNABLE_TO_VERIFY|ERR_TLS/

function timeoutOf(options) {
  const value = Number(options?.timeoutMs)
  if (!Number.isFinite(value) || value <= 0) return DEFAULT_TIMEOUT_MS
  return Math.min(Math.round(value), MAX_TIMEOUT_MS)
}

function entry(kind, target, fields) {
  return {
    ok: false,
    kind,
    target,
    reason: '',
    status: null,
    finalUrl: '',
    detail: '',
    ...fields,
  }
}

function errorMessage(error) {
  return error instanceof Error ? error.message : String(error)
}

function errorCodes(error) {
  const codes = []
  let cursor = error
  for (let index = 0; index < 5 && cursor && typeof cursor === 'object'; index += 1) {
    if (typeof cursor.code === 'string' && cursor.code !== '') codes.push(cursor.code)
    cursor = cursor.cause
  }
  return [...new Set(codes)]
}

function networkReason(codes) {
  if (codes.includes('ECONNREFUSED')) return 'connection-refused'
  if (codes.some((code) => ['ENOTFOUND', 'EAI_AGAIN', 'EAI_FAIL', 'EAI_NONAME'].includes(code))) {
    return 'dns-not-found'
  }
  if (codes.some((code) => ['ETIMEDOUT', 'UND_ERR_CONNECT_TIMEOUT', 'UND_ERR_HEADERS_TIMEOUT'].includes(code))) {
    return 'timeout'
  }
  if (codes.some((code) => ['EHOSTUNREACH', 'ENETUNREACH'].includes(code))) return 'unreachable'
  if (codes.some((code) => ['ECONNRESET', 'EPIPE'].includes(code))) return 'connection-reset'
  if (codes.some((code) => TLS_CODES.test(code))) return 'tls-error'
  return 'network-error'
}

async function checkFile(url) {
  let filePath
  try {
    filePath = fileURLToPath(url)
  } catch {
    return entry('file', url, { reason: 'invalid', detail: '无法解析本地文件地址。' })
  }
  try {
    const info = await stat(filePath)
    if (!info.isFile()) {
      return entry('file', url, { reason: 'file-directory', detail: filePath })
    }
    await access(filePath, constants.R_OK)
    return entry('file', url, {
      ok: true,
      reason: 'ok',
      finalUrl: url,
    })
  } catch (error) {
    const code = typeof error?.code === 'string' ? error.code : ''
    const reason = code === 'ENOENT' || code === 'ENOTDIR' ? 'file-missing' : 'file-unreadable'
    return entry('file', url, { reason, detail: code || errorMessage(error) })
  }
}

async function checkHttp(url, timeoutMs) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'user-agent': 'Mozilla/5.0 (compatible; DSH UX Fidelity entry check)',
      },
    })
    const status = response.status
    const finalUrl = typeof response.url === 'string' && response.url !== '' ? response.url : url
    try {
      await response.body?.cancel()
    } catch {
      // The status is all this probe needs.
    }
    if (status >= 400) {
      return entry('http', url, {
        reason: 'http-status',
        status,
        finalUrl,
      })
    }
    return entry('http', url, {
      ok: true,
      reason: 'ok',
      status,
      finalUrl,
    })
  } catch (error) {
    if (controller.signal.aborted) {
      return entry('http', url, { reason: 'timeout', detail: `${timeoutMs}ms` })
    }
    const codes = errorCodes(error)
    return entry('http', url, {
      reason: networkReason(codes),
      detail: codes[0] || errorMessage(error),
    })
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Check one entry address without throwing. The returned `reason` is a stable
 * code the client can localize; `detail` is only diagnostic.
 *
 * @param {unknown} value
 * @param {{ timeoutMs?: number }} [options]
 */
export async function checkEntryAddress(value, options = {}) {
  const raw = typeof value === 'string' ? value.trim() : ''
  if (raw === '') return entry('invalid', '', { reason: 'invalid' })

  let url
  let parsed
  try {
    url = normalizePageUrl(raw)
    parsed = new URL(url)
  } catch {
    return entry('invalid', raw, { reason: 'invalid' })
  }

  if (parsed.protocol === 'file:') return checkFile(url)
  if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
    return checkHttp(url, timeoutOf(options))
  }
  return entry('invalid', url, { reason: 'unsupported' })
}

/**
 * @param {{ designUrl?: unknown, appUrl?: unknown }} input
 * @param {{ timeoutMs?: number }} [options]
 */
export async function checkEntryAddresses(input, options = {}) {
  const [design, app] = await Promise.all([
    checkEntryAddress(input?.designUrl, options),
    checkEntryAddress(input?.appUrl, options),
  ])
  return {
    ok: design.ok && app.ok,
    entries: { design, app },
  }
}
