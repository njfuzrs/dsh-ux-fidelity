/** Shared capture and replay contract for the two-sided page picker. */
import { createHash } from 'node:crypto'
import { captureExplorationState, collectExplorationActions } from './inpage.js'

export const MAX_SCAN_ELEMENTS = 8000
const MAX_CAPTURE_ELEMENTS = 6000

// Paired exploration runs against actual applications too. Use isolated
// contexts, limit navigation to the entry site, and don't submit requests.
export async function restrictToViewing(context, url) {
  const entry = new URL(url)
  await context.route('**/*', (route) => {
    const request = route.request()
    const target = new URL(request.url())
    if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method())) return route.abort('blockedbyclient')
    if (request.isNavigationRequest() && target.origin !== entry.origin) return route.abort('blockedbyclient')
    return route.continue()
  })
  // Keep the mock channel idle. Closing it immediately makes development
  // servers' HMR clients reload the page, dismissing first-visit dialogs.
  await context.routeWebSocket('**/*', () => {})
}

export async function settleView(page) {
  // Wait for lazy tabs and data-bound pages, not for every long-lived poll.
  await page.waitForTimeout(250)
  await page.waitForLoadState('networkidle', { timeout: 1500 }).catch(() => {})
  await page.waitForFunction(() => {
    const busy = document.querySelectorAll('[aria-busy="true"], [role="progressbar"], [class*="skeleton" i], output[class*="loading" i]')
    return !Array.from(busy).some((node) => node.getClientRects().length && getComputedStyle(node).visibility !== 'hidden')
  }, undefined, { timeout: 4500 }).catch(() => {})
  await page.evaluate(async () => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    if (document.fonts) await Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 1500))])
  })
  await page.waitForTimeout(250)
}

export function captureView(page) {
  return page.evaluate(captureExplorationState, { maxText: 4000, maxElements: MAX_CAPTURE_ELEMENTS, semantic: true })
}

/** Within one site only. Never compare these fingerprints across the two URLs. */
export function viewKey(capture, includeSample = false) {
  const { activeTab, mainHeadings, emptyLabel, entityLabel, entityKey, isDetail, loadError } = capture.semantic
  const identity = includeSample ? entityKey || entityLabel : ''
  const headings = mainHeadings.filter((heading) => heading !== entityLabel).slice(0, 2)
  // Component IDs and chart internals can be regenerated on every mount.
  // A named view with a content landmark is more reliable than its DOM hash.
  const modal = capture.overlayLabels.length > 0
  const shape = modal || (activeTab && (isDetail || emptyLabel || headings.length)) ? '' : capture.pageSignature
  const key = [capture.url, shape, activeTab, modal ? [] : headings, !!emptyLabel, isDetail, loadError, capture.overlayLabels, identity]
  return createHash('sha256').update(JSON.stringify(key)).digest('hex')
}

export function stateChanged() {
  return Object.assign(new Error('页面内容或进入路径已变化，请回到“页面与状态”重新分析。'), { code: 'analysis-state-changed' })
}

// Validate the target again on every replay. A stale positional selector
// must not click a different button after the underlying data changes.
export async function clickView(page, click, timeout) {
  const candidates = () => page.evaluate(collectExplorationActions, {
    navigationOnly: true, onlySelector: click.selector, maxElements: MAX_SCAN_ELEMENTS,
  })
  const find = ({ actions }) => actions.find((candidate) => candidate.selector === click.selector && candidate.label === click.label)
  let action = find(await candidates())
  if (!action) {
    await page.waitForTimeout(800)
    action = find(await candidates())
  }
  if (!action) throw stateChanged()
  await page.locator(action.selector).click({ timeout })
  await settleView(page)
}

export async function replayView(page, target) {
  await settleView(page)
  for (const click of target.clicks) await clickView(page, click, 5000)
  await verifyView(page, target.key)
}

export async function verifyView(page, key) {
  let current = await captureView(page)
  if (viewKey(current, true) !== key) {
    // Slow first-visit overlays and async charts can finish after network idle.
    await page.waitForTimeout(900)
    current = await captureView(page)
    if (viewKey(current, true) !== key) throw stateChanged()
  }
  return current
}
