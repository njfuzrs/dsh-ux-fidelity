/**
 * Opt-in, local-only acceptance suite. The explorer must never import this
 * file. Its ground truth comes from the prototype's rendered business DOM,
 * not the explorer's labels, grouping, hashes, or number of discoveries.
 */
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'
import { exploreDesign } from '../lib/exploration/explore.js'
import { clickView, restrictToViewing, settleView, verifyView } from '../lib/exploration/page-state.js'

const checkpoints = [
  'alert', 'search', 'sidebar-folded',
  ...['性别', '年级', '专业', '宿舍楼', '走读方式', '困难等级'].map((x) => `overview:${x}`),
  ...['L2', 'L1', 'L0'].map((x) => `roster:${x}`),
  'profile', 'chart-closed', 'subtypes-page-2',
  ...['acad', 'psy', 'res', 'soc'].map((x) => `domain:${x}`),
  ...['risk', 'return', 'gate', 'money', 'night'].flatMap((x) => ['month', 'week'].map((y) => `chart:${x}:${y}`)),
  'contact:phone', 'contact:dorm', 'contact:emergency', 'records', 'record-form',
  'attribution', 'rules', 'info:space', 'info:rhythm', 'catalogue', 'expanded', 'hit-jump', 'inactive-jump', 'explanation',
]

// Every reported screen gets one canonical identity, but may cover several
// checkpoints. Ignore student data, incidental hover, docking and scroll offsets.
function inspectPrototype() {
  const visible = (el) => !!el?.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && el.getBoundingClientRect().height > 0
  const get = (s, root = document) => [...root.querySelectorAll(s)].find(visible)
  const onScreen = (el) => visible(el) && el.getBoundingClientRect().top < innerHeight && el.getBoundingClientRect().bottom > 0
  const result = (id, checks = [id]) => ({ id, checks })
  if (get('#alertv.on')) return result('alert')
  const record = get('#r2RecordDialog[open]')
  if (record) {
    if (get('.r2-empty', record) && get('[data-r2-record="new"]', record)) return result('records')
    if (get('#r2RecordForm', record) && get('[data-r2-record="review"]', record)) return result('record-form')
    return null
  }
  if (get('#r11ContactPop.on')) {
    const type = get('[data-kind][aria-expanded="true"]')?.dataset.kind
    return type ? result(`contact:${type}`) : null
  }
  if (get('#r6Overlay.on .attribution-rules')) return result('rules')
  const side = get('#r6Search') ? 'search' : get('#left.collapsed') ? 'sidebar-folded' : ''
  const withSide = (id, checks = [id]) => result([id, side].filter(Boolean).join('/'), [...checks, side].filter(Boolean))
  if (get('#v-over.on')) {
    const group = get('#r6Overview select.r15-select')
    if (group) return withSide(`overview:${group.value}`)
    const level = get('#r6Roster h2')?.innerText.match(/L[012]/)?.[0]
    if (level && get('#r6Roster tbody tr')) return withSide(`roster:${level}`)
    return null
  }
  if (get('#v-profile.on #r2StudentDetails')) {
    const domain = get('#ring [data-r21-domain][aria-expanded="true"]')?.dataset.r21Domain
    const page = get('#ring .orbit-controls output')?.innerText.split('/')[0].trim()
    const factor = get('#ring [data-r21-native-factor][aria-pressed="true"]')?.dataset.r21NativeFactor
    const closed = get('.r21-collapse[aria-expanded="false"]') && !get('.r19-detail-inner')
    const metric = get('[data-r21-metric][aria-selected="true"]')?.dataset.r21Metric
    const period = get('[data-r21-period][aria-pressed="true"]')?.dataset.r21Period
    const graph = get('#r21Graph')
    if (!closed && (!metric || !period || graph?.getAttribute('aria-labelledby') !== `r21-tab-${metric}`)) return null
    const chart = closed ? 'chart-closed' : `chart:${metric}:${period}`
    const checks = ['profile']
    if (closed || onScreen(graph)) checks.push(chart)
    if (domain) checks.push(`domain:${domain}`)
    if (domain === 'psy' && page === '2') checks.push('subtypes-page-2')
    return withSide([chart, domain, page, factor, onScreen(graph) ? 'visible' : ''].filter(Boolean).join('/'), checks)
  }
  const shadow = get('#v-und.on #ly1')?.shadowRoot
  if (shadow) {
    const checks = ['attribution']
    const view = get('.section', shadow)?.dataset.view
    if (view === 'all' && get('.inactive-group', shadow)) checks.push('expanded')
    const catalogue = get('#attribution-catalogue', shadow)
    if (catalogue && catalogue.querySelectorAll('[data-select]').length === 31) checks.push('catalogue')
    const info = get('[data-info][aria-expanded="true"]', shadow)?.dataset.info
    if (info && get('#attribution-bubble', shadow)) checks.push(`info:${info}`)
    const picked = get('[data-select][aria-pressed="true"]', shadow)?.dataset.select
    const target = picked && get(`[data-group="${CSS.escape(picked)}"]`, shadow)
    if (picked && get('[data-jump][data-return]', shadow) && onScreen(target)) {
      checks.push(target.matches('.inactive-group') ? 'inactive-jump' : 'hit-jump')
    }
    const layer = get('#x9bar.on [data-go].on')?.dataset.go
    if (layer === '2' && [...document.querySelectorAll('#ly2 .ex-section')].some(onScreen)) checks.push('explanation')
    return withSide([...checks, layer, picked].filter(Boolean).join('/'), checks)
  }
  return null
}

async function score(browser, file, strictReplay) {
  const report = JSON.parse(await readFile(file, 'utf8'))
  const { width, height, colorScheme, locale } = report.input
  if (!report.design.url.startsWith('file:')) throw new Error('Only trusted local prototype reports are supported')
  const seen = new Map(), hashes = new Map(), covered = new Set(), duplicates = [], failed = []
  async function check(state) {
    if (!/^S\d+$/.test(state.id)) throw new Error('invalid state ID')
    const context = await browser.newContext({ viewport: { width, height }, colorScheme, locale, offline: true,
      serviceWorkers: 'block', acceptDownloads: false })
    try {
      await restrictToViewing(context, report.design.url)
      const page = await context.newPage()
      page.setDefaultTimeout(5000)
      await page.goto(report.design.url)
      await settleView(page)
      for (const step of state.replay.clicks) await clickView(page, step, 3500)
      // Historic fingerprints are version-specific. The same independent
      // DOM assertions score all runs, including those snapshots.
      if (strictReplay) await verifyView(page, state.replay.key)
      const view = await page.evaluate(inspectPrototype)
      if (!view) throw new Error('unrecognized DOM')
      const image = await readFile(join(dirname(file), `${state.id}.png`))
      return { view, hash: createHash('sha256').update(image).digest('hex') }
    } finally { await context.close() }
  }
  // Browser contexts are independent. Consume in report order so the
  // canonical first instance of a view is deterministic.
  for (let index = 0; index < report.states.length; index += 3) {
    const states = report.states.slice(index, index + 3)
    const batch = await Promise.allSettled(states.map(check))
    batch.forEach((row, position) => {
      const { id } = states[position]
      if (row.status === 'rejected') {
        failed.push([id, String(row.reason?.message ?? row.reason).split('\n')[0]])
        return
      }
      const { view, hash } = row.value
      const prior = seen.get(view.id) || hashes.get(hash)
      if (prior) duplicates.push([id, prior, view.id])
      else {
        seen.set(view.id, id)
        hashes.set(hash, id)
        for (const name of view.checks) covered.add(name)
      }
    })
  }
  const missing = checkpoints.filter((id) => !covered.has(id))
  const pct = (n, d) => Number((100 * n / d).toFixed(1))
  return { file, settings: report.input, environment: report.environment, stopReason: report.stats.stopReason,
    screens: report.states.length, probes: report.stats.probeCount, elapsedMs: report.stats.elapsedMs,
    verifiedUnique: seen.size, verifiedUniquePct: pct(seen.size, report.states.length),
    covered: checkpoints.length - missing.length, total: checkpoints.length,
    coveragePct: pct(checkpoints.length - missing.length, checkpoints.length), missing, duplicates, failed }
}

const inputs = process.argv.slice(2)
if (!inputs.length) throw new Error('Provide one or more local paired explore.json reports or the prototype HTML path')
const browser = await chromium.launch({ channel: 'chrome' })
try {
  for (const input of inputs) {
    let file = resolve(input)
    const fresh = /\.html?$/i.test(file)
    if (fresh) {
      const stop = new AbortController()
      const limit = Number(process.env.UX_PROBES || 0)
      const report = await exploreDesign({ designUrl: pathToFileURL(file).href, paired: true, reportRoot: '.tmp/benchmark',
        finishSignal: stop.signal, onActivity: ({ probeCount }) => { if (limit && probeCount >= limit) stop.abort() } })
      file = report.resultPath
    }
    console.log(JSON.stringify(await score(browser, file, fresh), null, 2))
  }
} finally { await browser.close() }
