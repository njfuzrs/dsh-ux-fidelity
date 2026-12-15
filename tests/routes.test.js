import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'

import { ROUTE_PREFIX, registerProjectRoutes } from '../routes.js'

const CONFIG_URL = `${ROUTE_PREFIX}/config`
const OWNER = { principal: { kind: 'owner' } }

function registerRoutes(options = {}) {
  const routes = []
  const ctx = {
    inject(names, callback) {
      assert.deepEqual(names, ['webServer'])
      callback({
        effect(fn) {
          fn()
        },
        webServer: {
          register(route) {
            routes.push(route)
            return () => {}
          },
        },
      })
    },
  }
  registerProjectRoutes(ctx, options)
  return routes
}

function createResponse() {
  return {
    statusCode: 0,
    headers: {},
    body: '',
    writeHead(status, headers) {
      this.statusCode = status
      this.headers = headers
    },
    end(chunk = '') {
      this.body += String(chunk)
    },
  }
}

async function request(route, { method = 'GET', url = CONFIG_URL, body, peer = OWNER } = {}) {
  const req = Readable.from(body === undefined ? [] : [Buffer.from(body)])
  req.method = method
  req.url = url
  const res = createResponse()
  await route.handler(req, res, peer)
  return {
    status: res.statusCode,
    headers: res.headers,
    json: res.body ? JSON.parse(res.body) : null,
  }
}

async function withTempDir(fn) {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-ux-fidelity-routes-'))
  try {
    await fn(dir)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

test('routes enforce owner access, path, and method', async () => {
  const [route] = registerRoutes()
  assert.equal(route.path, ROUTE_PREFIX)

  const forbidden = await request(route, { peer: { principal: { kind: 'guest' } } })
  assert.equal(forbidden.status, 403)
  assert.equal(forbidden.json.code, 'forbidden')

  const missing = await request(route, { url: `${ROUTE_PREFIX}/unknown` })
  assert.equal(missing.status, 404)

  const wrongMethod = await request(route, { method: 'DELETE' })
  assert.equal(wrongMethod.status, 405)
  assert.equal(wrongMethod.headers.allow, 'GET, POST')
})

test('GET and POST round-trip config with revision checks', async () => {
  await withTempDir(async (root) => {
    const [route] = registerRoutes()

    const initial = await request(route, { url: `${CONFIG_URL}?project=${encodeURIComponent(root)}` })
    assert.equal(initial.status, 200)
    assert.equal(initial.json.exists, false)
    assert.equal(initial.json.revision, null)

    const missingRevision = await request(route, {
      method: 'POST',
      body: JSON.stringify({
        projectRoot: root,
        config: { designUrl: '/tmp/design.html', appUrl: 'http://localhost:5173' },
      }),
    })
    assert.equal(missingRevision.status, 400)
    assert.equal(missingRevision.json.code, 'revision-required')

    const saved = await request(route, {
      method: 'POST',
      body: JSON.stringify({
        projectRoot: root,
        revision: null,
        config: { designUrl: '/tmp/design.html', appUrl: 'http://localhost:5173', width: 1280 },
      }),
    })
    assert.equal(saved.status, 200)
    assert.equal(saved.json.exists, true)
    assert.match(saved.json.revision, /^[0-9a-f]{64}$/)
    assert.equal(saved.json.config.width, 1280)

    const stale = await request(route, {
      method: 'POST',
      body: JSON.stringify({
        projectRoot: root,
        revision: null,
        config: { width: 1024 },
      }),
    })
    assert.equal(stale.status, 409)
    assert.equal(stale.json.code, 'config-conflict')

    const updated = await request(route, {
      method: 'POST',
      body: JSON.stringify({
        projectRoot: root,
        revision: saved.json.revision,
        config: { height: 720 },
      }),
    })
    assert.equal(updated.status, 200)
    assert.equal(updated.json.config.height, 720)
    assert.equal(updated.json.config.width, 1280)

    const reread = await request(route, { url: `${CONFIG_URL}?project=${encodeURIComponent(root)}` })
    assert.equal(reread.status, 200)
    assert.equal(reread.json.revision, updated.json.revision)
    assert.equal(reread.json.config.designUrl, '/tmp/design.html')
  })
})

test('GET environment runs the injected probe and rejects other methods', async () => {
  let seen = null
  const report = {
    ok: true,
    browserChannel: 'chrome-test',
    checks: [{
      id: 'playwright-core',
      status: 'ok',
      message: 'ok',
      detail: '',
      installCommand: '',
      downloadUrl: '',
    }],
  }
  const [route] = registerRoutes({
    browserChannel: 'chrome-test',
    checkEnvironment: async (options) => {
      seen = options
      return report
    },
  })

  const forbidden = await request(route, {
    url: `${ROUTE_PREFIX}/environment`,
    peer: { principal: { kind: 'guest' } },
  })
  assert.equal(forbidden.status, 403)

  const result = await request(route, { url: `${ROUTE_PREFIX}/environment` })
  assert.equal(result.status, 200)
  assert.deepEqual(result.json, report)
  assert.deepEqual(seen, { browserChannel: 'chrome-test' })

  const wrongMethod = await request(route, { method: 'POST', url: `${ROUTE_PREFIX}/environment` })
  assert.equal(wrongMethod.status, 405)
  assert.equal(wrongMethod.headers.allow, 'GET')
})

test('POST rejects malformed JSON and invalid body shapes', async () => {
  const [route] = registerRoutes()

  const malformed = await request(route, { method: 'POST', body: '{ bad' })
  assert.equal(malformed.status, 400)
  assert.equal(malformed.json.code, 'invalid-json')

  const arrayBody = await request(route, { method: 'POST', body: '[]' })
  assert.equal(arrayBody.status, 400)
  assert.equal(arrayBody.json.code, 'invalid-body')

  const missingConfig = await request(route, {
    method: 'POST',
    body: JSON.stringify({ projectRoot: '/tmp', revision: null }),
  })
  assert.equal(missingConfig.status, 400)
  assert.equal(missingConfig.json.code, 'invalid-config')
})
