/** Shared capture and replay contract for the two-sided page picker. */
import { createHash } from 'node:crypto'
import { captureExplorationState, collectExplorationActions } from '../core/inpage.js'

export const MAX_SCAN_ELEMENTS = 8000
const MAX_CAPTURE_ELEMENTS = 6000
// Pending placeholders, not all indicators: an ordinary determinate chart
// progress bar or an idle Arco Spin wrapper must not keep the view busy.
const BUSY_SELECTOR = '[aria-busy="true"], [role="progressbar"]:not([aria-valuenow]), [class*="skeleton" i], output[class*="loading" i], .arco-spin-loading, .arco-spin-loading-layer, .ant-spin-spinning'

// Paired exploration runs against actual applications too. Use isolated
// contexts, limit navigation to the entry site, and don't submit requests.
export async function restrictToViewing(context, url, onBlocked) {
  const entry = new URL(url)
  await context.route('**/*', (route) => {
    const request = route.request()
    const target = new URL(request.url())
    const reason = !['GET', 'HEAD', 'OPTIONS'].includes(request.method()) ? 'method'
      : request.isNavigationRequest() && target.origin !== entry.origin ? 'external-navigation' : null
    if (reason) {
      onBlocked?.(request, reason)
      return route.abort('blockedbyclient')
    }
    return route.continue()
  })
  // Keep the mock channel idle. Closing it immediately makes development
  // servers' HMR clients reload the page, dismissing first-visit dialogs.
  await context.routeWebSocket('**/*', () => {})
}

export async function settleView(page, { kind = 'open' } = {}) {
  // Wait for lazy tabs and data-bound pages, not for every long-lived poll.
  const local = page.url().startsWith('file:')
  if (!local && kind === 'open') await page.waitForLoadState('networkidle', { timeout: 1500 }).catch(() => {})
  return page.evaluate(async ({ local, kind, busySelector }) => {
    if (document.fonts) await Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 1500))])
    // Keep the viewport reached by the action. Resetting it here hides the
    // selected control and can dismiss anchored popovers before capture.
    const start = performance.now()
    const minimum = kind === 'fill' || kind === 'hover' ? 450 : local ? 120 : 280
    let changed = start
    let busy = false, readySince = start
    const busyLimit = local ? 4500 : kind === 'open' ? 30000 : 20000
    const mark = () => { changed = performance.now() }
    const observer = new MutationObserver((changes) => {
      if (changes.some(({ type, target, attributeName, oldValue }) => type !== 'attributes'
        || (target instanceof HTMLElement && target.getAttribute(attributeName) !== oldValue))) mark()
    })
    observer.observe(document, { childList: true, subtree: true, characterData: true,
      attributes: true, attributeOldValue: true, attributeFilter: ['class', 'style', 'hidden', 'aria-expanded', 'aria-selected', 'aria-pressed', 'aria-busy', 'aria-checked'] })
    window.addEventListener('scroll', mark, true)
    try {
      while (performance.now() - start < busyLimit) {
        if (local) {
          // Match Playwright's animations:disabled capture, including during
          // prefix replay. Never fast-forward timers, polling or infinite loops.
          for (const animation of document.getAnimations()) {
            if (animation.playState === 'running' && animation.effect?.getComputedTiming().endTime < 1000) {
              try { animation.finish() } catch { /* scroll timelines may not be finishable */ }
            }
          }
        }
        await new Promise((resolve) => setTimeout(resolve, 40))
        const elapsed = performance.now() - start
        if (elapsed < minimum) continue
        // Static determinate progress bars are content, not a loading signal.
        const visible = (node) => node.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && node.getClientRects().length
        const surface = [...document.querySelectorAll('dialog[open], [role="dialog"][aria-modal="true"], [role="alertdialog"]')].filter(visible).at(-1) || document
        busy = surface.getAttribute?.('aria-busy') === 'true' || [...surface.querySelectorAll(busySelector)]
          .some(visible)
        if (busy) { readySince = performance.now(); continue }
        if (performance.now() - readySince >= 1400) return 'settle-limit'
        if (performance.now() - readySince < 120) continue
        if (performance.now() - changed < 90) continue
        // A dismiss animation can finish before its JS cleanup timer. A
        // transparent backdrop may still intercept every click underneath it.
        const hit = document.elementFromPoint(innerWidth / 2, innerHeight / 2)
        if (hit && !hit.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue
        if (!document.getAnimations().some((a) => a.playState === 'running' && a.effect?.getComputedTiming().endTime < 1000)) return 'stable'
      }
      return busy ? 'busy-limit' : 'settle-limit'
    } finally {
      observer.disconnect()
      window.removeEventListener('scroll', mark, true)
    }
  }, { local, kind, busySelector: BUSY_SELECTOR })
}

export function captureView(page) {
  return page.evaluate(captureExplorationState, { maxText: 4000, maxElements: MAX_CAPTURE_ELEMENTS, semantic: true })
}

/** Within one site only. Never compare these fingerprints across the two URLs. */
export function viewFamily(capture) {
  const { activeTab, mainHeadings, emptyLabel, entityLabel, isDetail, loadError } = capture.semantic
  const headings = mainHeadings.filter((heading) => heading !== entityLabel).slice(0, isDetail ? 1 : 2)
  // Component IDs and chart internals can be regenerated on every mount.
  // A named view with a content landmark is more reliable than its DOM hash.
  const shape = headings.length || activeTab || isDetail || emptyLabel ? '' : capture.pageSignature
  return JSON.stringify([capture.url, shape, activeTab, headings, !!emptyLabel, isDetail, loadError])
}

export function viewKey(capture, includeSample = false) {
  const { overlayKey, entityKey, entityLabel, facets, controlKey } = capture.semantic
  const foreground = [capture.overlayLabels, overlayKey]
  // Merge identical foregrounds across entry paths, but verify the *chosen*
  // background and entity too when reproducing a screenshot for comparison.
  const key = overlayKey ? (includeSample
    ? [capture.url, activeSurface(capture), foreground, entityKey || entityLabel]
    : foreground) : [viewFamily(capture), facets, controlKey, foreground, includeSample ? entityKey || entityLabel : '']
  return createHash('sha256').update(JSON.stringify(key)).digest('hex')
}

// Background widgets may finish loading behind a blocking dialog. Verify the
// route, main view and sample without tying the foreground to transient rows.
function activeSurface(capture) {
  const { activeTab, mainHeadings, isDetail, entityLabel } = capture.semantic
  return [activeTab, mainHeadings.find((h) => h !== entityLabel) || '', isDetail]
}

/** A fallback for a different identifiable sample, not for unrelated views. */
export function viewTemplateKey(capture) {
  const { entityKey, entityLabel, isDetail, overlayTemplateKey, facets } = capture.semantic
  if (!(entityKey || entityLabel)) return ''
  if (overlayTemplateKey) return overlayTemplateKey
  if (!isDetail) return ''
  const normalized = facets.map((value) => value
    .replace(/，(?:未命中|命中|资料不足)$/u, '')
    .replace(/，[#\d]+-\d{2}-\d{2}至[#\d]+-\d{2}-\d{2}$/u, ''))
  return JSON.stringify([viewFamily(capture), [...new Set(normalized)].sort()])
}

export function stateChanged() {
  return Object.assign(new Error('页面内容或进入路径已变化，请回到“页面解析”重新分析。'), { code: 'analysis-state-changed' })
}

// A scroll may replace virtual rows, extend the scroll range or reveal another
// container. Observe the actual scroller (including open shadow roots) and
// wait through the debounce interval at its boundary before declaring it idle.
export async function scrollView(page, step, timeout = 2500) {
  return page.locator(step.selector).evaluate(async (element, { top, left, budget, busySelector }) => {
    const target = element === document.documentElement ? document.scrollingElement || element : element
    const start = performance.now()
    let last = start, mutations = 0
    const mark = () => { last = performance.now(); mutations++ }
    const observer = new MutationObserver(mark)
    observer.observe(target, { childList: true, subtree: true, characterData: true, attributes: true,
      attributeFilter: ['hidden', 'aria-busy', 'aria-disabled', 'aria-expanded', 'aria-selected'] })
    const original = { top: target.scrollTop, left: target.scrollLeft }
    const endY = top > 0 && top >= target.scrollHeight - target.clientHeight - 1
    const endX = left > 0 && left >= target.scrollWidth - target.clientWidth - 1
    const grace = endY || endX ? 450 : 420
    let reason = 'settle-limit'
    try {
      target.scrollTo({ top, left: left ?? original.left, behavior: 'instant' })
      while (performance.now() - start < budget) {
        await new Promise((resolve) => setTimeout(resolve, 40))
        if (!target.isConnected) throw new Error('Scroll target detached')
        if (performance.now() - start < grace || performance.now() - last < 100) continue
        const loading = target.matches('[aria-busy="true"]') || [...target.querySelectorAll(busySelector)]
          .some((el) => el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && el.getClientRects().length)
        if (!loading) { reason = mutations ? 'dom-stable' : 'idle'; break }
      }
      return { reason, mutations, waitMs: Math.round(performance.now() - start),
        top: Math.round(target.scrollTop), left: Math.round(target.scrollLeft),
        max: target.scrollHeight - target.clientHeight, maxLeft: target.scrollWidth - target.clientWidth }
    } finally { observer.disconnect() }
  }, { top: step.top, left: step.left, budget: Math.min(1800, timeout), busySelector: BUSY_SELECTOR }, { timeout })
}

// Re-check policy and the intended action on every replay. A selector alone is
// insufficient for an element supporting multiple events or option values.
async function hoverView(page, target, timeout) {
  // A hover handler can remove its own trigger before Playwright finishes
  // checking it. Accept only a trusted event observed on the intended target.
  const watch = await target.evaluateHandle((element) => {
    let entered = false
    const mark = (event) => { if (event.isTrusted) entered = true }
    element.addEventListener('mouseenter', mark)
    return { received: () => entered, stop: () => element.removeEventListener('mouseenter', mark) }
  }, undefined, { timeout })
  try {
    await target.hover({ timeout })
  } catch (error) {
    if (page.isClosed() || !(await watch.evaluate((event) => event.received()).catch(() => false))) throw error
  } finally {
    await watch.evaluate((event) => event.stop()).catch(() => {})
    await watch.dispose().catch(() => {})
  }
}

export async function clickView(page, click, timeout, navigationOnly = true, onPhase) {
  for (const step of click.scroll || []) {
    onPhase?.('scroll')
    let position
    try {
      position = await scrollView(page, step, timeout)
    } catch (error) {
      if (page.isClosed()) throw error
      throw stateChanged()
    }
    if (Math.abs(position.top - step.top) > 2 || (step.left !== undefined && Math.abs(position.left - step.left) > 2)) {
      throw stateChanged()
    }
  }
  onPhase?.('action')
  const candidates = () => page.evaluate(collectExplorationActions, {
    navigationOnly, onlySelector: click.selector, maxElements: MAX_SCAN_ELEMENTS,
  })
  const find = ({ actions }) => actions.find((candidate) => candidate.selector === click.selector && candidate.label === click.label
    && (candidate.type || 'click') === (click.type || 'click') && candidate.value === click.value && candidate.key === click.key)
  let action = find(await candidates())
  if (!action) {
    await page.waitForTimeout(800)
    action = find(await candidates())
  }
  if (!action) throw stateChanged()
  const target = page.locator(action.selector)
  switch (action.type || 'click') {
    case 'select': await target.selectOption({ value: action.value }, { timeout }); break
    case 'hover': await hoverView(page, target, timeout); break
    case 'fill': await target.fill(action.value, { timeout }); break
    case 'press': await target.press(action.key, { timeout }); break
    case 'click': await target.click({ timeout }); break
    default: throw stateChanged()
  }
  onPhase?.('settle')
  return settleView(page, { kind: action.type || 'click' })
}

export async function replayView(page, target) {
  if (await settleView(page) === 'busy-limit') throw stateChanged()
  for (const click of target.clicks) if (await clickView(page, click, 5000) === 'busy-limit') throw stateChanged()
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
