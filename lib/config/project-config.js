/**
 * Project-level setup stored beside the implementation. The DSH page and the
 * setup tool share these functions so there is one definition of valid config.
 */

import { createHash, randomBytes } from 'node:crypto'
import { readFile, rename, stat, unlink, writeFile } from 'node:fs/promises'
import { isAbsolute, join, resolve } from 'node:path'

export const CONFIG_FILE_NAME = 'dsh-ux-fidelity.config.json'

// Shared by the engine, setup, tool schemas and the Web limits endpoint.
export const EXPLORE_LIMITS = Object.freeze({
  maxDepth: Object.freeze({ minimum: 0, maximum: 20, default: 8 }),
  maxStates: Object.freeze({ minimum: 1, maximum: 300, default: 120 }),
  maxActionsPerState: Object.freeze({ minimum: 1, maximum: 500, default: 100 }),
  maxDurationMs: Object.freeze({ minimum: 10000, maximum: 14_400_000, default: 3_600_000 }),
})

export const DEFAULT_CONFIG = Object.freeze({
  version: 1,
  designUrl: '',
  appUrl: '',
  width: 1440,
  height: 900,
  locale: 'zh-CN',
  colorScheme: 'light',
  threshold: 16,
  explore: Object.freeze(normalizeExploreBudget()),
})

/**
 * Writers inside this Host process (the page route and the setup tool) share
 * this queue so the revision check and the write form one critical section.
 * A second writer that read the same revision therefore gets a conflict
 * instead of silently overwriting the first writer's result.
 */
const configWriteQueues = new Map()

function withConfigWriteLock(key, operation) {
  const previous = configWriteQueues.get(key) ?? Promise.resolve()
  const result = previous.then(operation)
  const tail = result.catch(() => {})
  configWriteQueues.set(key, tail)
  return result.finally(() => {
    if (configWriteQueues.get(key) === tail) configWriteQueues.delete(key)
  })
}

export class SetupError extends Error {
  /**
   * @param {string} code
   * @param {string} message
   * @param {number} status
   */
  constructor(code, message, status = 400) {
    super(message)
    this.name = 'SetupError'
    this.code = code
    this.status = status
  }
}

/**
 * Resolve a project root and require it to be an existing absolute directory.
 * @param {unknown} value
 */
export async function resolveProjectRoot(value) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new SetupError('project-required', '请先选择项目目录。')
  }
  const input = value.trim()
  if (!isAbsolute(input)) {
    throw new SetupError('project-not-absolute', '项目目录必须是绝对路径。')
  }
  const root = resolve(input)
  let info
  try {
    info = await stat(root)
  } catch {
    throw new SetupError('project-not-found', `项目目录不存在：${root}`, 404)
  }
  if (!info.isDirectory()) {
    throw new SetupError('project-not-directory', `项目路径不是目录：${root}`)
  }
  return root
}

/**
 * Read a project config, or return the defaults when the file does not exist.
 * @param {unknown} projectRoot
 * @param {{ threshold?: number }} [options]
 */
export async function readProjectConfig(projectRoot, options = {}) {
  const root = await resolveProjectRoot(projectRoot)
  const configPath = join(root, CONFIG_FILE_NAME)
  let text
  try {
    text = await readFile(configPath, 'utf8')
  } catch (error) {
    if (error?.code === 'ENOENT') {
      return {
        projectRoot: root,
        configPath,
        exists: false,
        revision: null,
        config: normalizeConfig({}, options),
      }
    }
    throw new SetupError('config-read-failed', `读取配置文件失败：${messageOf(error)}`, 500)
  }

  let raw
  try {
    raw = JSON.parse(text)
  } catch (error) {
    throw new SetupError('config-invalid', `配置文件不是有效的 JSON：${messageOf(error)}`, 422)
  }
  return {
    projectRoot: root,
    configPath,
    exists: true,
    revision: hashText(text),
    config: normalizeConfig(raw, options),
  }
}

/**
 * Merge a partial update into the project config and write it atomically.
 * @param {unknown} projectRoot
 * @param {Record<string, unknown>} patch
 * @param {{ threshold?: number }} [options]
 */
export async function saveProjectConfig(projectRoot, patch, options = {}) {
  if (patch === null || typeof patch !== 'object' || Array.isArray(patch)) {
    throw new SetupError('config-invalid', '配置必须是一个对象。')
  }
  const root = await resolveProjectRoot(projectRoot)
  return withConfigWriteLock(root, async () => {
    const current = await readProjectConfig(root, options)
    if (options.expectedRevision !== undefined && options.expectedRevision !== current.revision) {
      throw new SetupError('config-conflict', '配置文件已被其他操作修改，请重新读取后再保存。', 409)
    }
    const next = normalizeConfig({ ...current.config, ...patch }, {
      ...options,
      exploreDefaults: current.config.explore,
    })
    assertEntryAddresses(next)
    const body = `${JSON.stringify(next, null, 2)}\n`
    const tempPath = `${current.configPath}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`
    try {
      await writeFile(tempPath, body, 'utf8')
      await rename(tempPath, current.configPath)
    } catch (error) {
      await unlink(tempPath).catch(() => {})
      throw new SetupError('config-save-failed', `保存配置文件失败：${messageOf(error)}`, 500)
    }
    return {
      projectRoot: current.projectRoot,
      configPath: current.configPath,
      exists: true,
      revision: hashText(body),
      config: next,
    }
  })
}

/**
 * A saved project must be ready to compare: both entry addresses are required
 * and must name an HTTP(S), file, or absolute-path resource.
 * @param {{ designUrl: string, appUrl: string }} config
 */
export function assertEntryAddresses(config) {
  if (config.designUrl === '') {
    throw new SetupError('entry-required', '请先配置设计稿地址。')
  }
  if (!isEntryReference(config.designUrl)) {
    throw new SetupError('entry-invalid', '设计稿地址必须是 http(s)、file:// URL 或本地绝对路径。')
  }
  if (config.appUrl === '') {
    throw new SetupError('entry-required', '请先配置页面地址。')
  }
  if (!isEntryReference(config.appUrl)) {
    throw new SetupError('entry-invalid', '页面地址必须是 http(s)、file:// URL 或本地绝对路径。')
  }
}

export function isEntryReference(value) {
  if (isAbsolute(value)) return true
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(value)) {
    try {
      const parsed = new URL(value)
      return parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'file:'
    } catch {
      return false
    }
  }
  return false
}

// Only omitted fields inherit a value; null and strings must not silently
// replace an explicit budget. A depth of zero is a valid entry-only run.
export function normalizeExploreBudget(input = {}, defaults = {}) {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    throw new SetupError('config-invalid', 'explore 必须是一个对象。')
  }
  const budget = {}
  for (const [field, limit] of Object.entries(EXPLORE_LIMITS)) {
    const value = input[field] === undefined ? defaults[field] ?? limit.default : input[field]
    if (!Number.isInteger(value) || value < limit.minimum || value > limit.maximum) {
      throw new SetupError('config-invalid', `${field} 必须是 ${limit.minimum}–${limit.maximum} 之间的整数。`)
    }
    budget[field] = value
  }
  return budget
}

/**
 * Validate and normalize known config fields. Unknown keys are not carried
 * forward; a future schema version will add explicit migrations.
 * @param {unknown} raw
 * @param {{ threshold?: number, exploreDefaults?: Record<string, number> }} [options]
 */
export function normalizeConfig(raw, options = {}) {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new SetupError('config-invalid', '配置必须是一个对象。')
  }
  const input = /** @type {Record<string, unknown>} */ (raw)
  const version = input.version === undefined ? 1 : input.version
  if (version !== 1) {
    throw new SetupError('config-version', `不支持的配置版本：${String(version)}。当前只支持版本 1。`, 422)
  }
  const defaults = {
    ...DEFAULT_CONFIG,
    threshold: options.threshold === undefined ? DEFAULT_CONFIG.threshold : options.threshold,
  }

  return {
    version: 1,
    designUrl: readString(input.designUrl, defaults.designUrl, 'designUrl', 4096),
    appUrl: readString(input.appUrl, defaults.appUrl, 'appUrl', 4096),
    width: readInteger(input.width, defaults.width, 320, 3840, 'width'),
    height: readInteger(input.height, defaults.height, 240, 3000, 'height'),
    locale: readNonEmptyString(input.locale, defaults.locale, 'locale', 40),
    colorScheme: readEnum(input.colorScheme, defaults.colorScheme, ['light', 'dark'], 'colorScheme'),
    threshold: readInteger(input.threshold, defaults.threshold, 1, 255, 'threshold'),
    explore: normalizeExploreBudget(input.explore, options.exploreDefaults),
  }
}

function readString(value, fallback, field, maxLength) {
  if (value === undefined || value === null) return fallback
  if (typeof value !== 'string') throw new SetupError('config-invalid', `${field} 必须是字符串。`)
  const trimmed = value.trim()
  if (trimmed.length > maxLength) throw new SetupError('config-invalid', `${field} 不能超过 ${maxLength} 个字符。`)
  return trimmed
}

function readNonEmptyString(value, fallback, field, maxLength) {
  const result = readString(value, fallback, field, maxLength)
  if (result === '') throw new SetupError('config-invalid', `${field} 不能为空。`)
  return result
}

function readInteger(value, fallback, min, max, field) {
  if (value === undefined || value === null) return fallback
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new SetupError('config-invalid', `${field} 必须是 ${min}–${max} 之间的整数。`)
  }
  return value
}

function readEnum(value, fallback, allowed, field) {
  if (value === undefined || value === null) return fallback
  if (typeof value !== 'string' || !allowed.includes(value)) {
    throw new SetupError('config-invalid', `${field} 必须是 ${allowed.join(' / ')}。`)
  }
  return value
}

function messageOf(error) {
  return error instanceof Error ? error.message : String(error)
}

function hashText(text) {
  return createHash('sha256').update(text).digest('hex')
}
