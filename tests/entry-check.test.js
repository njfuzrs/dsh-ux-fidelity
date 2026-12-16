import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { pathToFileURL } from 'node:url'

import { checkEntryAddress, checkEntryAddresses } from '../lib/config/entry-check.js'

async function withServer(handler, fn) {
  const server = createServer(handler)
  await new Promise((resolvePromise, rejectPromise) => {
    server.once('error', rejectPromise)
    server.listen(0, '127.0.0.1', resolvePromise)
  })
  const address = server.address()
  try {
    return await fn(`http://127.0.0.1:${address.port}`)
  } finally {
    server.closeAllConnections?.()
    await new Promise((resolvePromise) => server.close(() => resolvePromise()))
  }
}

async function withTempDir(fn) {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-ux-fidelity-entry-'))
  try {
    return await fn(dir)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

test('entry checks verify local files exist and are readable', async () => {
  await withTempDir(async (dir) => {
    const file = join(dir, 'design.html')
    await writeFile(file, '<!doctype html><title>design</title>')

    const direct = await checkEntryAddress(file)
    assert.equal(direct.ok, true)
    assert.equal(direct.kind, 'file')

    const url = await checkEntryAddress(pathToFileURL(file).href)
    assert.equal(url.ok, true)

    const missing = await checkEntryAddress(join(dir, 'missing.html'))
    assert.equal(missing.ok, false)
    assert.equal(missing.reason, 'file-missing')

    const directory = await checkEntryAddress(dir)
    assert.equal(directory.ok, false)
    assert.equal(directory.reason, 'file-directory')
  })
})

test('entry checks follow HTTP responses and report error statuses', async () => {
  await withServer((req, res) => {
    if (req.url === '/ok') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
      res.end('<!doctype html><title>ok</title>')
      return
    }
    res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' })
    res.end('missing')
  }, async (base) => {
    const ok = await checkEntryAddress(`${base}/ok`)
    assert.equal(ok.ok, true)
    assert.equal(ok.kind, 'http')
    assert.equal(ok.status, 200)

    const missing = await checkEntryAddress(`${base}/missing`)
    assert.equal(missing.ok, false)
    assert.equal(missing.reason, 'http-status')
    assert.equal(missing.status, 404)
  })
})

test('entry checks report connection refused, timeout, and invalid values', async () => {
  const server = createServer()
  await new Promise((resolvePromise, rejectPromise) => {
    server.once('error', rejectPromise)
    server.listen(0, '127.0.0.1', resolvePromise)
  })
  const { port } = server.address()
  await new Promise((resolvePromise) => server.close(() => resolvePromise()))

  const refused = await checkEntryAddress(`http://127.0.0.1:${port}/`)
  assert.equal(refused.ok, false)
  assert.equal(refused.reason, 'connection-refused')

  await withServer(() => {}, async (base) => {
    const timeout = await checkEntryAddress(`${base}/hang`, { timeoutMs: 120 })
    assert.equal(timeout.ok, false)
    assert.equal(timeout.reason, 'timeout')
  })

  assert.equal((await checkEntryAddress('')).reason, 'invalid')
  assert.equal((await checkEntryAddress('ftp://example.com/design')).reason, 'unsupported')
})

test('entry checks report each side independently', async () => {
  await withTempDir(async (dir) => {
    await withServer((req, res) => {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
      res.end('ok')
    }, async (base) => {
      const result = await checkEntryAddresses({
        designUrl: join(dir, 'missing.html'),
        appUrl: `${base}/page`,
      })
      assert.equal(result.ok, false)
      assert.equal(result.entries.design.reason, 'file-missing')
      assert.equal(result.entries.app.ok, true)
    })
  })
})
