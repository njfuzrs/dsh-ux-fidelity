import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import {
  CONFIG_FILE_NAME,
  DEFAULT_CONFIG,
  SetupError,
  normalizeConfig,
  readProjectConfig,
  saveProjectConfig,
} from '../project-config.js'

async function withTempDir(fn) {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-ux-fidelity-config-'))
  try {
    await fn(dir)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

function hasCode(code, status) {
  return (error) => {
    assert.ok(error instanceof SetupError)
    assert.equal(error.code, code)
    if (status !== undefined) assert.equal(error.status, status)
    return true
  }
}

test('readProjectConfig returns defaults when the config file is missing', async () => {
  await withTempDir(async (root) => {
    const result = await readProjectConfig(root)
    assert.equal(result.exists, false)
    assert.equal(result.revision, null)
    assert.equal(result.configPath, join(root, CONFIG_FILE_NAME))
    assert.deepEqual(result.config, { ...DEFAULT_CONFIG })
  })
})

test('normalizeConfig trims fields, applies option default, and drops unknown keys', () => {
  const config = normalizeConfig(
    { designUrl: '  /tmp/design.html  ', width: 800, colorScheme: 'dark', unknown: 'ignored' },
    { threshold: 24 },
  )
  assert.deepEqual(config, {
    version: 1,
    designUrl: '/tmp/design.html',
    appUrl: '',
    width: 800,
    height: 900,
    locale: 'zh-CN',
    colorScheme: 'dark',
    threshold: 24,
  })
  assert.equal('unknown' in config, false)
})

test('normalizeConfig rejects invalid values', () => {
  assert.throws(() => normalizeConfig(null), hasCode('config-invalid'))
  assert.throws(() => normalizeConfig([]), hasCode('config-invalid'))
  assert.throws(() => normalizeConfig({ version: 2 }), hasCode('config-version', 422))
  assert.throws(() => normalizeConfig({ width: 200 }), hasCode('config-invalid'))
  assert.throws(() => normalizeConfig({ width: 800.5 }), hasCode('config-invalid'))
  assert.throws(() => normalizeConfig({ colorScheme: 'sepia' }), hasCode('config-invalid'))
  assert.throws(() => normalizeConfig({ locale: '   ' }), hasCode('config-invalid'))
})

test('saveProjectConfig requires valid entry addresses and merges partial updates', async () => {
  await withTempDir(async (root) => {
    await assert.rejects(
      saveProjectConfig(root, { designUrl: '/tmp/design.html' }),
      hasCode('entry-required'),
    )
    await assert.rejects(
      saveProjectConfig(root, { designUrl: 'ftp://example.com/design', appUrl: 'http://localhost:5173' }),
      hasCode('entry-invalid'),
    )

    const saved = await saveProjectConfig(root, {
      designUrl: '/tmp/design.html',
      appUrl: 'http://localhost:5173/page',
      width: 1280,
    })
    assert.equal(saved.exists, true)
    assert.equal(saved.config.width, 1280)

    const onDisk = JSON.parse(await readFile(join(root, CONFIG_FILE_NAME), 'utf8'))
    assert.equal(onDisk.designUrl, '/tmp/design.html')
    assert.equal(onDisk.appUrl, 'http://localhost:5173/page')

    const merged = await saveProjectConfig(root, { height: 720 }, { expectedRevision: saved.revision })
    assert.equal(merged.config.height, 720)
    assert.equal(merged.config.width, 1280)
    assert.notEqual(merged.revision, saved.revision)
  })
})

test('saveProjectConfig rejects a stale revision and serializes concurrent writers', async () => {
  await withTempDir(async (root) => {
    const initial = await saveProjectConfig(root, {
      designUrl: 'file:///tmp/design.html',
      appUrl: 'http://localhost:5173',
    })

    await assert.rejects(
      saveProjectConfig(root, { width: 1000 }, { expectedRevision: 'stale-revision' }),
      hasCode('config-conflict', 409),
    )

    const results = await Promise.allSettled([
      saveProjectConfig(root, { width: 1000 }, { expectedRevision: initial.revision }),
      saveProjectConfig(root, { height: 700 }, { expectedRevision: initial.revision }),
    ])
    const fulfilled = results.filter((item) => item.status === 'fulfilled')
    const rejected = results.filter((item) => item.status === 'rejected')
    assert.equal(fulfilled.length, 1)
    assert.equal(rejected.length, 1)
    assert.equal(rejected[0].reason.code, 'config-conflict')
  })
})

test('readProjectConfig rejects malformed JSON', async () => {
  await withTempDir(async (root) => {
    await writeFile(join(root, CONFIG_FILE_NAME), '{ not json', 'utf8')
    await assert.rejects(readProjectConfig(root), hasCode('config-invalid', 422))
  })
})
