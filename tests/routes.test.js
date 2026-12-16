import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { Readable } from 'node:stream'

import { ROUTE_PREFIX, registerProjectRoutes } from '../lib/routes.js'

const CONFIG_URL = `${ROUTE_PREFIX}/config`
const ENTRY_CHECK_URL = `${ROUTE_PREFIX}/entry-check`
const CHECK_URL = `${ROUTE_PREFIX}/check`
const EXPLORE_URL = `${ROUTE_PREFIX}/explore`
const MODELS_URL = `${ROUTE_PREFIX}/models`
const OWNER = { principal: { kind: 'owner' } }
const testProfile = await mkdtemp(join(tmpdir(), 'dsh-ux-fidelity-profile-'))
test.after(() => rm(testProfile, { recursive: true, force: true }))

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
  registerProjectRoutes(ctx, { reportRoot: join(testProfile, 'dsh-ux-fidelity-reports'), ...options })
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
    write(chunk) {
      this.body += String(chunk)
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
  let json = null
  if (res.body !== '') {
    try {
      json = JSON.parse(res.body)
    } catch {
      json = null
    }
  }
  return {
    status: res.statusCode,
    headers: res.headers,
    json,
    text: res.body,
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

test('POST entry-check returns checker results and rejects other methods', async () => {
  const calls = []
  const [route] = registerRoutes({
    checkEntries: async (input) => {
      calls.push(input)
      return {
        ok: false,
        entries: {
          design: { ok: false, reason: 'file-missing' },
          app: { ok: true, reason: 'ok' },
        },
      }
    },
  })

  const wrongMethod = await request(route, { url: ENTRY_CHECK_URL })
  assert.equal(wrongMethod.status, 405)
  assert.equal(wrongMethod.headers.allow, 'POST')

  const checked = await request(route, {
    method: 'POST',
    url: ENTRY_CHECK_URL,
    body: JSON.stringify({
      designUrl: '/tmp/missing.html',
      appUrl: 'http://127.0.0.1:5173/page',
    }),
  })
  assert.equal(checked.status, 200)
  assert.equal(checked.json.ok, false)
  assert.equal(checked.json.entries.design.reason, 'file-missing')
  assert.deepEqual(calls, [{
    designUrl: '/tmp/missing.html',
    appUrl: 'http://127.0.0.1:5173/page',
  }])

  const invalid = await request(route, {
    method: 'POST',
    url: ENTRY_CHECK_URL,
    body: JSON.stringify({ designUrl: 1, appUrl: 'http://127.0.0.1:5173/page' }),
  })
  assert.equal(invalid.status, 400)
  assert.equal(invalid.json.code, 'entry-check-invalid')
})

test('entry-check can preflight either field while the other is blank', async () => {
  await withTempDir(async (root) => {
    const [route] = registerRoutes()
    const file = join(root, '入口 with spaces.html')
    await writeFile(file, '<!doctype html><title>Entry</title>')
    for (const [side, other] of [['design', 'app'], ['app', 'design']]) {
      const result = await request(route, {
        method: 'POST', url: ENTRY_CHECK_URL,
        body: JSON.stringify({ [`${side}Url`]: file, [`${other}Url`]: '' }),
      })
      assert.equal(result.status, 200)
      assert.equal(result.json.ok, false)
      assert.equal(result.json.entries[side].ok, true)
      assert.equal(result.json.entries[side].kind, 'file')
      assert.equal(result.json.entries[other].reason, 'invalid')
    }
  })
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

function fakeCheckResult(reportPath) {
  return {
    reportPath,
    resultPath: join(reportPath, '..', 'result.json'),
    reportUrl: 'unused',
    summary: 'fake summary',
    diff: {
      differencePercent: 1.5,
      changedPixels: 10,
      totalPixels: 1000,
      regionCount: 2,
      shownRegionCount: 1,
    },
    regions: [{
      id: 'r1',
      bbox: { x: 1, y: 2, width: 3, height: 4 },
      changedPixels: 5,
      appCandidates: [{ selector: '#app' }],
      designCandidates: [{ selector: '#design' }],
    }],
    styleFindingCount: 1,
    styleFindings: [{
      text: 'Hello',
      app: { selector: '#app' },
      design: { selector: '#design' },
      styleDiffs: [{ property: 'color', design: '#000', app: '#fff' }],
    }],
    warnings: ['fake warning'],
  }
}

test('POST check runs the injected comparison and serves the generated report', async () => {
  await withTempDir(async (root) => {
    const reportRoot = join(root, 'profile', 'dsh-ux-fidelity-reports')
    const runDir = join(reportRoot, 'run-1')
    await mkdir(runDir, { recursive: true })
    const reportPath = join(runDir, 'report.html')
    await writeFile(reportPath, '<!doctype html><title>report</title>')
    await writeFile(join(runDir, 'design.png'), Buffer.from('png'))

    let seen = null
    let envSeen = null
    const [route] = registerRoutes({
      threshold: 9,
      browserChannel: 'chrome-test',
      reportRoot,
      assertEnvironment: async (options) => {
        envSeen = options
      },
      runCheck: async (input) => {
        seen = input
        return fakeCheckResult(reportPath)
      },
    })

    const response = await request(route, {
      method: 'POST',
      url: CHECK_URL,
      body: JSON.stringify({
        projectRoot: root,
        config: {
          designUrl: 'http://design.test',
          appUrl: 'http://app.test',
          width: 1280,
          height: 720,
          locale: 'en-US',
          colorScheme: 'dark',
        },
        designSelector: 'main',
        appSelector: ' #app ',
        designActions: [{ type: 'wait', ms: 5 }],
        appActions: [],
      }),
    })
    assert.equal(response.status, 200)
    assert.equal(response.json.summary, 'fake summary')
    assert.equal(response.json.differencePercent, 1.5)
    assert.equal(response.json.topRegions[0].appSelector, '#app')
    assert.equal(response.json.topRegions[0].designSelector, '#design')
    assert.equal(response.json.styleFindings[0].differences[0].app, '#fff')
    assert.match(response.json.reportUrl, new RegExp(`^${ROUTE_PREFIX}/report/`))
    assert.deepEqual(envSeen, { browserChannel: 'chrome-test' })
    assert.equal(seen.designUrl, 'http://design.test')
    assert.equal(seen.appUrl, 'http://app.test')
    assert.equal(seen.width, 1280)
    assert.equal(seen.height, 720)
    assert.equal(seen.locale, 'en-US')
    assert.equal(seen.colorScheme, 'dark')
    assert.equal(seen.threshold, 9)
    assert.equal(seen.browserChannel, 'chrome-test')
    assert.equal(seen.reportRoot, reportRoot)
    assert.equal(seen.designSelector, 'main')
    assert.equal(seen.appSelector, '#app')
    assert.equal(seen.designActions[0].type, 'wait')
    assert.equal(seen.designActions[0].ms, 5)
    assert.ok(seen.signal instanceof AbortSignal)

    const report = await request(route, { url: response.json.reportUrl })
    assert.equal(report.status, 200)
    assert.equal(report.headers['content-type'], 'text/html; charset=utf-8')
    assert.match(report.text, /<title>report<\/title>/)
    assert.match(report.headers['content-security-policy'], /default-src 'none'/)

    const asset = await request(route, {
      url: response.json.reportUrl.replace('report.html', 'design.png'),
    })
    assert.equal(asset.status, 200)
    assert.equal(asset.headers['content-type'], 'image/png')

    const notAllowed = await request(route, {
      url: response.json.reportUrl.replace('report.html', 'secret.txt'),
    })
    assert.equal(notAllowed.status, 404)

    const elsewhere = join(root, 'dsh-ux-fidelity-reports', 'run-1')
    await mkdir(elsewhere, { recursive: true })
    await writeFile(join(elsewhere, 'report.html'), 'outside')
    const badDirToken = Buffer.from(elsewhere).toString('base64url')
    const badDir = await request(route, {
      url: `${ROUTE_PREFIX}/report/${badDirToken}/report.html`,
    })
    assert.equal(badDir.status, 404)
    await symlink(join(elsewhere, 'report.html'), join(runDir, 'app.png'))
    assert.equal((await request(route, { url: response.json.reportUrl.replace('report.html', 'app.png') })).status, 404)
  })
})

test('POST check rejects invalid input and an unavailable environment', async () => {
  const [route] = registerRoutes({
    assertEnvironment: async () => {
      const error = new Error('environment missing')
      error.code = 'environment-not-ready'
      throw error
    },
  })

  const notReady = await request(route, { method: 'GET', url: CHECK_URL })
  assert.equal(notReady.status, 405)
  assert.equal(notReady.headers.allow, 'POST')

  const noEntries = await request(route, {
    method: 'POST',
    url: CHECK_URL,
    body: JSON.stringify({ config: {} }),
  })
  assert.equal(noEntries.status, 400)
  assert.equal(noEntries.json.code, 'entry-required')

  const badActions = await request(route, {
    method: 'POST',
    url: CHECK_URL,
    body: JSON.stringify({
      config: { designUrl: 'http://design.test', appUrl: 'http://app.test' },
      designActions: 'not-an-array',
    }),
  })
  assert.equal(badActions.status, 400)
  assert.equal(badActions.json.code, 'actions-invalid')

  const badSelector = await request(route, {
    method: 'POST',
    url: CHECK_URL,
    body: JSON.stringify({
      config: { designUrl: 'http://design.test', appUrl: 'http://app.test' },
      appSelector: 42,
    }),
  })
  assert.equal(badSelector.status, 400)
  assert.equal(badSelector.json.code, 'check-invalid')

  const envBlocked = await request(route, {
    method: 'POST',
    url: CHECK_URL,
    body: JSON.stringify({
      config: { designUrl: 'http://design.test', appUrl: 'http://app.test' },
    }),
  })
  assert.equal(envBlocked.status, 503)
  assert.equal(envBlocked.json.code, 'environment-not-ready')
})

test('paired routes stream both sides, expose only previews and compare exactly the chosen IDs', async () => {
  await withTempDir(async (root) => {
    const calls = []
    const comparisons = []
    const [route] = registerRoutes({
      assertEnvironment: async () => {},
      reportRoot: join(root, 'profile', 'dsh-ux-fidelity-reports'),
      runExplore: async (input) => {
        calls.push(input)
        const side = input.designUrl === 'http://design.test' ? 'design' : 'app'
        const dir = input.runDir
        await mkdir(dir, { recursive: true })
        const states = []
        const deadline = Date.now() + input.maxDurationMs
        input.onActivity({ deadline, stage: 'open', probeCount: 0 })
        for (const [index, name] of ['Overview', 'Team', 'Schedule'].entries()) {
          const id = `S${index}`
          const screenshot = `${id}.png`
          const screenshotPath = join(dir, screenshot)
          await writeFile(screenshotPath, `${side}-${id}`)
          const selector = `#private-${side}-${id}`
          states.push({ id, name, entry: index === 0, depth: index ? 1 : 0, screenshot, screenshotPath,
            replayable: true, pathSummary: index ? [name] : [], pathActions: index ? [{ type: 'click', selector }] : [],
            replay: { key: `${side}-${id}`, clicks: index ? [{ selector, label: name }] : [] } })
          input.onState(states.length, states.at(-1))
        }
        // A revisit or no-op must still move the progress bar without
        // resending images or changing the discovery count.
        for (const completed of [2, 3]) input.onActivity({
          deadline, stage: 'click', label: 'Overview', depth: 1, completed, total: 4, probeCount: completed + 1,
        })
        return {
          states, warnings: [],
          truncated: { maxDepth: 3, maxStates: 9, reachedMaxDepth: true, unexpandedStateCount: 2 },
          stats: { probeCount: 4, elapsedMs: 1500, transitionCount: 2, clickFailureCount: 1 },
          issues: { consoleErrorCount: 2, pageErrorCount: 1, httpErrorCount: 3, requestFailureCount: 1, crashCount: 0 },
        }
      },
      runCheck: async (input) => {
        comparisons.push(input)
        if (input.verifiedTargets.design.key === 'design-S1') {
          throw Object.assign(new Error('状态变化'), { code: 'analysis-state-changed' })
        }
        await mkdir(input.runDir, { recursive: true })
        await writeFile(join(input.runDir, 'report.html'), '<!doctype html><title>report</title>')
        return fakeCheckResult(join(input.runDir, 'report.html'))
      },
    })
    const post = (name, body) => request(route, { method: 'POST', url: `${ROUTE_PREFIX}/${name}`, body: JSON.stringify(body) })
    for (const name of ['analyze', 'compare-pair']) {
      assert.equal((await request(route, { url: `${ROUTE_PREFIX}/${name}` })).status, 405)
      assert.equal((await request(route, { url: `${ROUTE_PREFIX}/${name}`, peer: { principal: { kind: 'guest' } } })).status, 403)
    }
    const options = { designUrl: 'http://design.test', appUrl: 'http://app.test', width: 1220, height: 730,
      colorScheme: 'dark', locale: 'zh-CN', maxDepth: 3, maxStates: 9, maxActionsPerState: 6, maxDurationMs: 20000 }
    assert.equal((await post('analyze', { ...options, appUrl: '' })).status, 400)
    assert.equal((await post('analyze', { ...options, maxDepth: 21 })).status, 400)
    assert.equal(calls.length, 0)
    const response = await post('analyze', { ...options, projectRoot: root, outputDir: root })
    assert.match(response.headers['content-type'], /ndjson/)
    const events = response.text.trim().split('\n').map((line) => JSON.parse(line))
    assert.equal(events[0].design, 'running')
    assert.equal(events[0].app, 'running')
    assert.equal(events.at(-2).phase, 'pair')
    assert.equal(events.at(-2).remainingMs, undefined)
    assert.equal(events.at(-1).type, 'result')
    const { analysisId, pairs, sides } = events.at(-1).result
    assert.equal('debugUrl' in events.at(-1).result, false)
    assert.equal('debugPath' in events.at(-1).result, false)
    assert.equal(pairs.length, 3)
    assert.equal(sides.design.limits.reachedMaxDepth, true)
    assert.equal(sides.design.limits.maxDepth, 3)
    assert.equal(sides.design.limits.unexpandedStateCount, 2)
    assert.equal(sides.design.stats.transitionCount, 2)
    assert.equal(sides.design.stats.clickFailureCount, 1)
    assert.equal(sides.design.issues.consoleErrorCount, 2)
    assert.equal(sides.design.issues.pageErrorCount, 1)
    assert.equal(sides.design.loadErrorCount, 0)
    assert.equal(sides.design.states[1].depth, 1)
    assert.equal(basename(calls[0].runDir), 'design')
    assert.equal(dirname(dirname(calls[0].runDir)), join(root, 'profile', 'dsh-ux-fidelity-reports'))
    assert.equal(basename(calls[1].runDir), 'app')
    assert.equal(dirname(calls[0].runDir), dirname(calls[1].runDir))
    assert.doesNotMatch(response.text, /#private-|pathActions|screenshotPath/)
    assert.deepEqual(calls.map((call) => call.designUrl), [options.designUrl, options.appUrl])
    for (const call of calls) {
      assert.equal(call.paired, true)
      for (const [key, value] of Object.entries(options)) if (!key.endsWith('Url')) assert.equal(call[key], value)
    }
    for (const [key, side] of Object.entries(sides)) {
      const previews = events.filter((event) => event.preview?.side === key)
      assert.deepEqual(previews.map((event) => event.preview.name), ['Overview', 'Team', 'Schedule'])
      assert.deepEqual(previews.map((event) => event.preview.screenshotUrl), side.states.map((state) => state.screenshotUrl))
      assert.ok(previews.every((event) => event[key] === 'running' && event.remainingMs > 0 && event.remainingMs <= options.maxDurationMs))
      for (const completed of [2, 3]) {
        assert.ok(events.some((event) => event.activity?.[key]?.completed === completed && event[`${key}Count`] === 3))
      }
      const file = await request(route, { url: side.states[1].screenshotUrl })
      assert.equal(file.text, `${key}-S1`)
    }
    assert.equal(comparisons.length, 0)
    const chosen = { analysisId, designId: 'S2', appId: 'S1', appUrl: 'http://ignored.test', width: 640 }
    assert.equal((await post('compare-pair', { ...chosen, analysisId: 'expired' })).status, 410)
    assert.equal((await post('compare-pair', { ...chosen, appId: 'unknown' })).status, 400)
    assert.equal((await post('compare-pair', { ...chosen, designId: 'S1' })).status, 409)
    const compared = await post('compare-pair', chosen)
    assert.equal(compared.status, 200)
    assert.match(compared.json.reportUrl, /\/report\/.+\/report.html$/)
    assert.equal(comparisons.length, 2)
    assert.equal(comparisons[1].appUrl, options.appUrl)
    assert.equal(comparisons[1].width, options.width)
    assert.equal(comparisons[1].designActions[0].selector, '#private-design-S2')
    assert.equal(comparisons[1].appActions[0].selector, '#private-app-S1')
    assert.equal(dirname(comparisons[1].runDir), dirname(calls[0].runDir))
    assert.match(basename(comparisons[1].runDir), /^report-\d+$/)
    const viewed = await request(route, { url: compared.json.reportUrl })
    assert.equal(viewed.status, 200)
    assert.equal(viewed.headers['content-type'], 'text/html; charset=utf-8')
    const debug = JSON.parse(await readFile(join(comparisons[1].runDir, 'debug.json'), 'utf8'))
    assert.equal(debug.analysisId, analysisId)
    assert.equal(debug.sides.design.states[1].pathActions[0].selector, '#private-design-S1')
    assert.ok(debug.pairing.diagnostics.candidates.some((pair) => pair.score > 0))
    assert.deepEqual(debug.comparisons.map(({ status, code }) => [status, code]), [
      ['error', 'analysis-state-changed'], ['done', undefined],
    ])
    assert.equal((await request(route, { url: `${ROUTE_PREFIX}/debug-file/${analysisId}/debug.json` })).status, 404)
  })
})

test('a preview is readable while exploration is running and a timeout only ends its own countdown', async () => {
  await withTempDir(async (root) => {
    const events = []
    let liveFile
    const [route] = registerRoutes({
      reportRoot: join(root, 'dsh-ux-fidelity-reports'), assertEnvironment: async () => {},
      runExplore: async (input) => {
        const timedOut = basename(input.runDir) === 'design'
        input.onActivity({ stage: 'open', deadline: Date.now() + (timedOut ? -1 : 20000) })
        if (timedOut) return { states: [], truncated: { timedOut } }
        const state = { id: 'S0', entry: true, name: 'Entry', pathSummary: [], screenshot: 'S0.png', screenshotPath: join(input.runDir, 'S0.png') }
        await mkdir(input.runDir, { recursive: true })
        await writeFile(state.screenshotPath, 'live-image')
        input.onState(1, state)
        const preview = events.find((event) => event.preview?.side === 'app').preview
        liveFile = await request(route, { url: preview.screenshotUrl })
        return { states: [state], truncated: { timedOut } }
      },
    })
    const req = Readable.from([Buffer.from(JSON.stringify({ designUrl: 'http://design.test', appUrl: 'http://app.test' }))])
    req.method = 'POST'
    req.url = `${ROUTE_PREFIX}/analyze`
    const res = createResponse()
    res.write = (chunk) => events.push(JSON.parse(chunk))
    await route.handler(req, res, OWNER)
    assert.equal(liveFile.text, 'live-image')
    assert.ok(events.some((event) => event.remainingMs === 0))
    assert.ok(events.some((event) => event.activity?.design?.timedOut && event.app === 'running' && event.remainingMs > 0))
    assert.equal(events.at(-2).remainingMs, undefined)
  })
})

test('finish exploration keeps the stream, pairs previews and only affects its own active run', async () => {
  const events = []
  const signals = []
  const gate = Promise.withResolvers()
  const opened = Promise.withResolvers()
  const [route] = registerRoutes({
    assertEnvironment: async () => {},
    runExplore: async ({ signal, finishSignal, onState }) => {
      signals.push({ signal, finishSignal })
      const entry = { id: 'S0', name: 'Start', entry: true, screenshot: 'S0.png', pathSummary: [] }
      onState(1, entry)
      if (signals.length === 2) opened.resolve()
      await gate.promise
      return { states: [entry], truncated: { finishedEarly: finishSignal.aborted } }
    },
  })
  const req = Readable.from([Buffer.from(JSON.stringify({ designUrl: 'http://design.test', appUrl: 'http://app.test' }))])
  req.method = 'POST'
  req.url = `${ROUTE_PREFIX}/analyze`
  const res = createResponse()
  res.write = (chunk) => events.push(JSON.parse(chunk))
  const analysis = route.handler(req, res, OWNER)
  await opened.promise
  const { runId } = events.at(-1)
  const finish = (id, peer) => request(route, {
    method: 'POST', url: `${ROUTE_PREFIX}/finish-exploration`, body: JSON.stringify({ runId: id }), peer,
  })
  try {
    assert.equal((await finish(runId, { principal: { kind: 'guest' } })).status, 403)
    assert.equal((await finish('another-run')).status, 410)
    assert.ok(signals.every(({ finishSignal }) => !finishSignal.aborted))
    assert.equal((await finish(runId)).status, 200)
    assert.ok(signals.every(({ finishSignal, signal }) => finishSignal.aborted && !signal.aborted))
  } finally {
    gate.resolve()
    await analysis
  }
  const { result } = events.at(-1)
  assert.equal(result.sides.design.limits.finishedEarly, true)
  assert.equal(result.sides.app.status, 'partial')
  assert.equal(result.pairs[0].status, 'ready')
  assert.equal((await finish(runId)).status, 410)
})

test('paired analysis keeps the successful side and identifies a failed side', async () => {
  const reportRoot = join(testProfile, 'no-artifacts')
  const [route] = registerRoutes({
    reportRoot,
    assertEnvironment: async () => {},
    runExplore: async (input) => {
      if (input.designUrl === 'http://app.test') throw new Error('HTTP 503')
      return { states: [{ id: 'S0', entry: true, name: '入口', pathSummary: [], screenshot: 'S0.png' }] }
    },
  })
  const response = await request(route, { method: 'POST', url: `${ROUTE_PREFIX}/analyze`,
    body: JSON.stringify({ designUrl: 'http://design.test', appUrl: 'http://app.test' }) })
  const events = response.text.trim().split('\n').map((line) => JSON.parse(line))
  assert.match(events.find((event) => event.app === 'error').activity.app.error, /503/)
  const { result } = events.at(-1)
  assert.equal(result.sides.design.states.length, 1)
  assert.equal(result.sides.app.status, 'error')
  assert.match(result.sides.app.error, /503/)
  assert.equal(result.pairs[0].reason, 'side-unavailable')
  await assert.rejects(readdir(reportRoot), { code: 'ENOENT' })
})

test('GET explore returns owner-only budget metadata without running the browser', async () => {
  const [route] = registerRoutes()
  const forbidden = await request(route, { url: EXPLORE_URL, peer: { principal: { kind: 'guest' } } })
  assert.equal(forbidden.status, 403)
  const metadata = await request(route, { url: EXPLORE_URL })
  assert.equal(metadata.status, 200)
  assert.deepEqual(metadata.json, { limits: {
    maxDepth: { minimum: 0, maximum: 20, default: 8 },
    maxStates: { minimum: 1, maximum: 300, default: 120 },
    maxActionsPerState: { minimum: 1, maximum: 500, default: 100 },
    maxDurationMs: { minimum: 10000, maximum: 14400000, default: 3600000 },
  } })
  const wrongMethod = await request(route, { method: 'PUT', url: EXPLORE_URL })
  assert.equal(wrongMethod.status, 405)
  assert.equal(wrongMethod.headers.allow, 'GET, POST')
})

test('the model catalog route is read-only and owner-only', async () => {
  const catalog = { models: [{ provider: 'a', providerName: 'A', model: 'm', name: 'M', isDefault: true }], failedProviders: 0 }
  const [route] = registerRoutes({ listModels: async () => catalog })
  assert.deepEqual((await request(route, { url: MODELS_URL })).json, catalog)
  assert.equal((await request(route, { url: MODELS_URL, peer: { principal: { kind: 'guest' } } })).status, 403)
  assert.equal((await request(route, { url: MODELS_URL, method: 'POST' })).status, 405)
  const [unavailable] = registerRoutes({ listModels: async () => { throw new Error('provider private error') } })
  const failed = await request(unavailable, { url: MODELS_URL })
  assert.equal(failed.status, 503)
  assert.doesNotMatch(failed.text, /provider private error/)
})

test('POST explore resolves run > project > built-in, validates before launch and never saves overrides', async () => {
  await withTempDir(async (projectRoot) => {
    const designUrl = 'file:///tmp/one-off.html'
    const launches = []
    const [route] = registerRoutes({
      assertEnvironment: async () => launches.push('ready'),
      runExplore: async (input) => ({
        design: { url: input.designUrl }, states: [], edges: [], stats: {},
        truncated: {
          maxDepth: input.maxDepth, maxStates: input.maxStates,
          maxActionsPerState: input.maxActionsPerState, maxDurationMs: input.maxDurationMs,
          reachedActionLimit: false, reachedScanLimit: true, maxScanElements: 8000,
        },
      }),
    })
    const post = (url, body) => request(route, { method: 'POST', url, body: JSON.stringify(body) })
    const configUrl = `${CONFIG_URL}?project=${encodeURIComponent(projectRoot)}`
    const saved = await post(CONFIG_URL, {
      projectRoot, revision: null,
      config: { designUrl: '/tmp/design.html', appUrl: 'http://app.test', explore: { maxDepth: 4, maxStates: 22 } },
    })
    assert.equal(saved.status, 200)
    const updated = await post(CONFIG_URL, {
      projectRoot, revision: saved.json.revision, config: { explore: { maxActionsPerState: 9 } },
    })
    assert.deepEqual(updated.json.config.explore, { maxDepth: 4, maxStates: 22, maxActionsPerState: 9, maxDurationMs: 3600000 })
    const badSave = await post(CONFIG_URL, {
      projectRoot, revision: updated.json.revision, config: { explore: { maxStates: 301 } },
    })
    assert.equal(badSave.status, 400)
    assert.equal(badSave.json.code, 'config-invalid')
    for (const override of [{ maxDepth: 21 }, { maxStates: null }, { maxActionsPerState: '4' }, { maxDurationMs: 10000.5 }]) {
      const bad = await post(EXPLORE_URL, { projectRoot, designUrl, ...override })
      assert.equal(bad.status, 400)
      assert.equal(bad.json.code, 'explore-invalid')
      assert.ok(bad.json.message.includes(Object.keys(override)[0]))
    }
    assert.equal(launches.length, 0)
    const run = await post(EXPLORE_URL, { projectRoot, designUrl, maxDepth: 0 })
    assert.equal(run.status, 200)
    assert.equal(run.json.designUrl, designUrl)
    assert.deepEqual(run.json.truncated, {
      maxDepth: 0, maxStates: 22, maxActionsPerState: 9, maxDurationMs: 3600000,
      reachedActionLimit: false, reachedScanLimit: true, maxScanElements: 8000,
    })
    const standalone = await post(EXPLORE_URL, { projectRoot: '', designUrl })
    assert.equal(standalone.json.truncated.maxDepth, 8)
    assert.equal(standalone.json.truncated.maxStates, 120)
    assert.deepEqual((await request(route, { url: configUrl })).json, updated.json)
  })
})

test('POST explore runs the injected design explorer and returns a compact map', async () => {
  await withTempDir(async (root) => {
    const reportRoot = join(root, 'profile', 'dsh-ux-fidelity-reports')
    const runDir = join(reportRoot, 'explore-1')
    let seen = null
    let envSeen = null
    const [route] = registerRoutes({
      browserChannel: 'chrome-test',
      reportRoot,
      assertEnvironment: async (options) => {
        envSeen = options
      },
      runExplore: async (input) => {
        seen = input
        return {
          design: { url: 'file:///tmp/design.html', title: 'Design' },
          entryStateId: 'S0',
          outputDir: runDir,
          resultPath: join(runDir, 'explore.json'),
          states: [{
            id: 'S0',
            name: '入口',
            entry: true,
            url: 'file:///tmp/design.html',
            title: 'Design',
            depth: 0,
            parentStateId: '',
            headings: [],
            overlayLabels: [],
            isOverlay: false,
            textSample: '',
            pathSummary: [],
            pathActions: [],
            screenshot: 'S0.png',
            screenshotPath: join(runDir, 'S0.png'),
            replayable: true,
            pathVerified: false,
            actionCount: 0,
            actionTotal: 0,
          }],
          edges: [{
            from: 'S0',
            action: {
              type: 'click',
              selector: '#missing',
              label: '打不开',
              role: 'button',
              tag: 'button',
              name: '打不开',
            },
            effect: 'failed',
            error: 'not clickable',
          }],
          stats: {
            stateCount: 1,
            edgeCount: 0,
            transitionCount: 0,
            probeCount: 0,
            clickFailureCount: 0,
            pathReplayFailureCount: 0,
            externalNavigationCount: 0,
            blockedCandidateCount: 0,
            dialogCount: 0,
            popupCount: 0,
            elapsedMs: 1000,
          },
          truncated: {
            maxDepth: 2,
            maxStates: 12,
            maxActionsPerState: 20,
            maxDurationMs: 240000,
            reachedMaxDepth: false,
            reachedMaxStates: false,
            reachedActionLimit: false,
            timedOut: false,
            unexpandedStateCount: 0,
          },
          warnings: [],
          summary: 'fake explore summary',
        }
      },
    })

    const invalid = await request(route, {
      method: 'POST',
      url: EXPLORE_URL,
      body: JSON.stringify({ designUrl: 'not a valid source', maxDepth: 99 }),
    })
    assert.equal(invalid.status, 400)
    assert.equal(invalid.json.code, 'explore-invalid')

    const response = await request(route, {
      method: 'POST',
      url: EXPLORE_URL,
      body: JSON.stringify({
        projectRoot: root,
        designUrl: 'file:///tmp/design.html',
        width: 1280,
        height: 720,
        maxDepth: 3,
        maxStates: 8,
      }),
    })
    assert.equal(response.status, 200)
    assert.equal(response.json.summary, 'fake explore summary')
    assert.equal(response.json.stateCount, 1)
    assert.equal(response.json.states[0].id, 'S0')
    assert.equal(response.json.states[0].pathVerified, false)
    assert.equal(response.json.states[0].actionTotal, 0)
    assert.equal(response.json.edges.length, 1)
    assert.match(response.json.states[0].screenshotUrl, new RegExp(`^${ROUTE_PREFIX}/explore-file/`))
    assert.deepEqual(envSeen, { browserChannel: 'chrome-test' })
    assert.equal(seen.designUrl, 'file:///tmp/design.html')
    assert.equal(seen.width, 1280)
    assert.equal(seen.height, 720)
    assert.equal(seen.maxDepth, 3)
    assert.equal(seen.maxStates, 8)
    assert.equal(seen.browserChannel, 'chrome-test')
    assert.equal(seen.reportRoot, reportRoot)
    assert.ok(seen.signal instanceof AbortSignal)

    await mkdir(runDir, { recursive: true })
    await writeFile(join(runDir, 'S0.png'), Buffer.from('png'))

    const screenshot = await request(route, { url: response.json.states[0].screenshotUrl })
    assert.equal(screenshot.status, 200)
    assert.equal(screenshot.headers['content-type'], 'image/png')
    assert.equal(screenshot.text, 'png')

    const notAllowed = await request(route, {
      url: response.json.states[0].screenshotUrl.replace('S0.png', 'explore.json'),
    })
    assert.equal(notAllowed.status, 404)

    const badToken = Buffer.from(join(root, 'elsewhere')).toString('base64url')
    const badRun = await request(route, {
      url: `${ROUTE_PREFIX}/explore-file/${badToken}/S0.png`,
    })
    assert.equal(badRun.status, 404)
  })
})
