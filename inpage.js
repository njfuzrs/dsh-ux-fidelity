/**
 * Functions in this file are executed inside the captured Chromium page.
 * Keep them self-contained: Playwright serializes the function source, so they
 * cannot close over imports or module-level variables.
 */

/**
 * Compare two PNG screenshots in the browser, produce a diff image, and cluster
 * changed pixels into coarse difference regions.
 *
 * @param {{
 *   designDataUrl: string,
 *   targetDataUrl: string,
 *   threshold: number,
 *   cellSize: number,
 *   minCellChangedPixels: number,
 * }} params
 */
export async function analyzeImages(params) {
  const { designDataUrl, targetDataUrl, threshold, cellSize, minCellChangedPixels } = params

  const loadImage = (src) => new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('截图解码失败'))
    image.src = src
  })

  const [designImage, targetImage] = await Promise.all([
    loadImage(designDataUrl),
    loadImage(targetDataUrl),
  ])

  const width = Math.min(designImage.naturalWidth, targetImage.naturalWidth)
  const height = Math.min(designImage.naturalHeight, targetImage.naturalHeight)
  if (width < 1 || height < 1) throw new Error('截图尺寸为 0，无法比较')

  const designCanvas = document.createElement('canvas')
  designCanvas.width = width
  designCanvas.height = height
  const designContext = designCanvas.getContext('2d', { willReadFrequently: true })
  designContext.drawImage(designImage, 0, 0)
  const designPixels = designContext.getImageData(0, 0, width, height).data

  const targetCanvas = document.createElement('canvas')
  targetCanvas.width = width
  targetCanvas.height = height
  const targetContext = targetCanvas.getContext('2d', { willReadFrequently: true })
  targetContext.drawImage(targetImage, 0, 0)
  const targetPixels = targetContext.getImageData(0, 0, width, height).data

  const diffCanvas = document.createElement('canvas')
  diffCanvas.width = width
  diffCanvas.height = height
  const diffContext = diffCanvas.getContext('2d', { willReadFrequently: true })
  diffContext.drawImage(targetImage, 0, 0)
  const diffImageData = diffContext.getImageData(0, 0, width, height)
  const diffPixels = diffImageData.data

  const gridWidth = Math.ceil(width / cellSize)
  const gridHeight = Math.ceil(height / cellSize)
  const counts = new Uint32Array(gridWidth * gridHeight)
  const deltaSums = new Float64Array(gridWidth * gridHeight)
  let changedPixels = 0

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4
      const delta = Math.max(
        Math.abs(designPixels[offset] - targetPixels[offset]),
        Math.abs(designPixels[offset + 1] - targetPixels[offset + 1]),
        Math.abs(designPixels[offset + 2] - targetPixels[offset + 2]),
        Math.abs(designPixels[offset + 3] - targetPixels[offset + 3]),
      )

      if (delta > threshold) {
        changedPixels += 1
        const cellX = Math.floor(x / cellSize)
        const cellY = Math.floor(y / cellSize)
        const cellIndex = cellY * gridWidth + cellX
        counts[cellIndex] += 1
        deltaSums[cellIndex] += delta

        const strength = Math.min(1, (delta - threshold) / 160)
        diffPixels[offset] = 255
        diffPixels[offset + 1] = Math.round(180 - strength * 145)
        diffPixels[offset + 2] = Math.round(42 + strength * 45)
        diffPixels[offset + 3] = 255
      } else {
        const gray = 0.2126 * targetPixels[offset] + 0.7152 * targetPixels[offset + 1] + 0.0722 * targetPixels[offset + 2]
        const context = Math.round(255 - (255 - gray) * 0.3)
        diffPixels[offset] = context
        diffPixels[offset + 1] = context
        diffPixels[offset + 2] = context
        diffPixels[offset + 3] = 255
      }
    }
  }
  diffContext.putImageData(diffImageData, 0, 0)

  const visited = new Uint8Array(gridWidth * gridHeight)
  const components = []
  const stack = []

  for (let cellY = 0; cellY < gridHeight; cellY += 1) {
    for (let cellX = 0; cellX < gridWidth; cellX += 1) {
      const start = cellY * gridWidth + cellX
      if (visited[start] === 1 || counts[start] < minCellChangedPixels) continue

      visited[start] = 1
      stack.push(start)
      let minX = cellX
      let maxX = cellX
      let minY = cellY
      let maxY = cellY
      let regionPixels = 0
      let regionScore = 0

      while (stack.length > 0) {
        const current = stack.pop()
        const currentX = current % gridWidth
        const currentY = Math.floor(current / gridWidth)
        regionPixels += counts[current]
        regionScore += deltaSums[current]
        if (currentX < minX) minX = currentX
        if (currentX > maxX) maxX = currentX
        if (currentY < minY) minY = currentY
        if (currentY > maxY) maxY = currentY

        for (let dy = -1; dy <= 1; dy += 1) {
          for (let dx = -1; dx <= 1; dx += 1) {
            if (dx === 0 && dy === 0) continue
            const nextX = currentX + dx
            const nextY = currentY + dy
            if (nextX < 0 || nextY < 0 || nextX >= gridWidth || nextY >= gridHeight) continue
            const next = nextY * gridWidth + nextX
            if (visited[next] === 1 || counts[next] < minCellChangedPixels) continue
            visited[next] = 1
            stack.push(next)
          }
        }
      }

      const left = minX * cellSize
      const top = minY * cellSize
      const right = Math.min(width, (maxX + 1) * cellSize)
      const bottom = Math.min(height, (maxY + 1) * cellSize)
      components.push({
        bbox: { x: left, y: top, width: right - left, height: bottom - top },
        changedPixels: regionPixels,
        score: regionScore,
      })
    }
  }

  components.sort((a, b) => b.score - a.score)
  const totalRegionCount = components.length
  const regions = components.slice(0, 20).map((region, index) => ({
    id: `R${index + 1}`,
    ...region,
  }))

  return {
    imageWidth: width,
    imageHeight: height,
    designWidth: designImage.naturalWidth,
    designHeight: designImage.naturalHeight,
    targetWidth: targetImage.naturalWidth,
    targetHeight: targetImage.naturalHeight,
    dimensionsMatch: designImage.naturalWidth === targetImage.naturalWidth
      && designImage.naturalHeight === targetImage.naturalHeight,
    changedPixels,
    totalPixels: width * height,
    threshold,
    cellSize,
    regions,
    totalRegionCount,
    diffDataUrl: diffCanvas.toDataURL('image/png'),
  }
}

/**
 * Find visible DOM elements at each difference region and collect a small
 * amount of computed-style evidence. The elements are candidates, not
 * confirmed counterparts between design and implementation.
 *
 * @param {{
 *   regions: Array<{ id: string, documentBox: { x: number, y: number, width: number, height: number } }>,
 *   maxCandidates: number,
 *   maxElements: number,
 * }} params
 */
export function collectRegionCandidates(params) {
  const { regions, maxCandidates, maxElements } = params
  const styleKeys = [
    'color',
    'backgroundColor',
    'borderTopWidth',
    'borderTopStyle',
    'borderTopColor',
    'borderRightWidth',
    'borderRightStyle',
    'borderRightColor',
    'borderBottomWidth',
    'borderBottomStyle',
    'borderBottomColor',
    'borderLeftWidth',
    'borderLeftStyle',
    'borderLeftColor',
    'borderTopLeftRadius',
    'borderTopRightRadius',
    'borderBottomRightRadius',
    'borderBottomLeftRadius',
    'fontFamily',
    'fontSize',
    'fontWeight',
    'lineHeight',
    'letterSpacing',
    'textAlign',
    'textTransform',
    'paddingTop',
    'paddingRight',
    'paddingBottom',
    'paddingLeft',
    'marginTop',
    'marginRight',
    'marginBottom',
    'marginLeft',
    'rowGap',
    'columnGap',
    'boxShadow',
    'opacity',
  ]
  const svgTags = new Set(['path', 'circle', 'rect', 'line', 'polyline', 'polygon', 'g', 'defs', 'use', 'image', 'clippath', 'mask'])

  let scannedElements = 0
  let skippedElements = 0
  let truncated = false
  const elements = []

  const walk = (node, depth) => {
    if (truncated) return
    const children = node.children
    if (!children) return
    for (let index = 0; index < children.length; index += 1) {
      const element = children[index]
      if (scannedElements >= maxElements) {
        truncated = true
        return
      }
      scannedElements += 1
      elements.push({ element, depth })
      if (element.shadowRoot) walk(element.shadowRoot, depth + 1)
      walk(element, depth + 1)
    }
  }
  walk(document, 0)

  const scrollX = window.scrollX
  const scrollY = window.scrollY
  const boxes = []
  for (const { element, depth } of elements) {
    const tag = element.tagName.toLowerCase()
    if (svgTags.has(tag)) {
      skippedElements += 1
      continue
    }
    const rect = element.getBoundingClientRect()
    if (rect.width < 0.5 || rect.height < 0.5) {
      skippedElements += 1
      continue
    }
    if (typeof element.checkVisibility === 'function') {
      try {
        if (!element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) {
          skippedElements += 1
          continue
        }
      } catch {
        // Fall through to geometry-only filtering.
      }
    }
    boxes.push({
      element,
      depth,
      x0: rect.left + scrollX,
      y0: rect.top + scrollY,
      x1: rect.right + scrollX,
      y1: rect.bottom + scrollY,
      area: rect.width * rect.height,
    })
  }

  const selectorFor = (element) => {
    const root = element.getRootNode()
    const isUnique = (selector) => {
      try {
        return root.querySelectorAll(selector).length === 1
      } catch {
        return false
      }
    }
    const directSelector = (target) => {
      if (target.id) {
        const selector = `#${CSS.escape(target.id)}`
        if (isUnique(selector)) return selector
      }
      const classes = Array.from(target.classList).slice(0, 3)
      if (classes.length > 0) {
        const selector = `${target.tagName.toLowerCase()}.${classes.map((name) => CSS.escape(name)).join('.')}`
        if (isUnique(selector)) return selector
      }
      return null
    }
    const relativePath = (ancestor, target) => {
      const parts = []
      let current = target
      while (current && current !== ancestor) {
        let index = 1
        let previous = current.previousElementSibling
        while (previous) {
          if (previous.tagName === current.tagName) index += 1
          previous = previous.previousElementSibling
        }
        parts.unshift(`${current.tagName.toLowerCase()}:nth-of-type(${index})`)
        current = current.parentElement
      }
      return parts.join(' > ')
    }
    const own = directSelector(element)
    if (own) return own
    let ancestor = element.parentElement
    let depth = 0
    while (ancestor && depth < 4) {
      const ancestorSelector = directSelector(ancestor)
      if (ancestorSelector) {
        const selector = `${ancestorSelector} > ${relativePath(ancestor, element)}`
        if (isUnique(selector)) return selector
      }
      ancestor = ancestor.parentElement
      depth += 1
    }
    const parts = []
    let current = element
    while (current && current.nodeType === 1 && parts.length < 7) {
      const tag = current.tagName.toLowerCase()
      let index = 1
      let previous = current.previousElementSibling
      while (previous) {
        if (previous.tagName === current.tagName) index += 1
        previous = previous.previousElementSibling
      }
      parts.unshift(`${tag}:nth-of-type(${index})`)
      current = current.parentElement
    }
    return parts.join(' > ')
  }

  const describe = (box) => {
    const { element, depth } = box
    const computed = getComputedStyle(element)
    const styles = {}
    for (const key of styleKeys) {
      const value = computed[key]
      styles[key] = typeof value === 'string' && value.length > 180 ? `${value.slice(0, 177)}...` : value
    }
    const ariaLabel = element.getAttribute('aria-label') || ''
    const text = (element.innerText || element.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 100)
    return {
      selector: selectorFor(element),
      tag: element.tagName.toLowerCase(),
      id: element.id || '',
      classNames: Array.from(element.classList).slice(0, 6),
      role: element.getAttribute('role') || '',
      ariaLabel: ariaLabel.slice(0, 100),
      text,
      depth,
      inShadow: element.getRootNode() instanceof ShadowRoot,
      rect: {
        x: box.x0 - scrollX,
        y: box.y0 - scrollY,
        width: box.x1 - box.x0,
        height: box.y1 - box.y0,
      },
      styles,
    }
  }

  const result = regions.map((region) => {
    const { x, y, width, height } = region.documentBox
    const centerX = x + width / 2
    const centerY = y + height / 2
    const x0 = x
    const y0 = y
    const x1 = x + width
    const y1 = y + height

    const intersecting = []
    for (const box of boxes) {
      const overlapX = Math.min(box.x1, x1) - Math.max(box.x0, x0)
      const overlapY = Math.min(box.y1, y1) - Math.max(box.y0, y0)
      if (overlapX <= 0 || overlapY <= 0) continue
      intersecting.push({
        box,
        containsCenter: centerX >= box.x0 && centerX <= box.x1 && centerY >= box.y0 && centerY <= box.y1,
        overlap: overlapX * overlapY,
      })
    }

    const containing = intersecting.filter((item) => item.containsCenter)
    const pool = containing.length > 0 ? containing : intersecting
    pool.sort((a, b) => {
      if (containing.length > 0) {
        if (a.box.depth !== b.box.depth) return b.box.depth - a.box.depth
        return a.box.area - b.box.area
      }
      if (a.overlap !== b.overlap) return b.overlap - a.overlap
      return b.box.depth - a.box.depth
    })

    return {
      id: region.id,
      candidates: pool.slice(0, maxCandidates).map((item) => describe(item.box)),
    }
  })

  return {
    regions: result,
    scannedElements,
    skippedElements,
    truncated,
  }
}

/**
 * Collect visible text-bearing elements inside the captured area. The engine
 * uses unique text matches across the two pages to compare computed styles
 * even when a difference is below the pixel threshold.
 *
 * @param {{
 *   area: { x: number, y: number, width: number, height: number },
 *   maxElements: number,
 *   maxTextElements: number,
 *   maxTextLength: number,
 * }} params
 */
export function collectTextElements(params) {
  const { area, maxElements, maxTextElements, maxTextLength } = params
  const styleKeys = [
    'color',
    'backgroundColor',
    'borderTopWidth',
    'borderTopStyle',
    'borderTopColor',
    'borderRightWidth',
    'borderRightStyle',
    'borderRightColor',
    'borderBottomWidth',
    'borderBottomStyle',
    'borderBottomColor',
    'borderLeftWidth',
    'borderLeftStyle',
    'borderLeftColor',
    'borderTopLeftRadius',
    'borderTopRightRadius',
    'borderBottomRightRadius',
    'borderBottomLeftRadius',
    'fontFamily',
    'fontSize',
    'fontWeight',
    'lineHeight',
    'letterSpacing',
    'textAlign',
    'textTransform',
    'paddingTop',
    'paddingRight',
    'paddingBottom',
    'paddingLeft',
    'marginTop',
    'marginRight',
    'marginBottom',
    'marginLeft',
    'rowGap',
    'columnGap',
    'boxShadow',
    'opacity',
  ]
  const semanticTags = new Set(['button', 'a', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'label', 'summary', 'th', 'td', 'li', 'option'])
  const semanticRoles = new Set(['button', 'link', 'heading', 'tab', 'menuitem', 'option', 'checkbox', 'radio', 'switch', 'textbox', 'combobox'])
  const areaX0 = area.x
  const areaY0 = area.y
  const areaX1 = area.x + area.width
  const areaY1 = area.y + area.height

  const normalizeText = (value) => String(value || '').replace(/\s+/g, ' ').trim()
  const isSemantic = (element) => semanticTags.has(element.tagName.toLowerCase())
    || semanticRoles.has((element.getAttribute('role') || '').toLowerCase())

  const entries = []
  const chosenElements = new Set()
  let scannedElements = 0
  let truncated = false

  const walk = (node, depth) => {
    if (truncated) return
    const children = node.children
    if (!children) return
    for (let index = 0; index < children.length; index += 1) {
      const element = children[index]
      if (scannedElements >= maxElements || entries.length >= maxTextElements) {
        truncated = true
        return
      }
      scannedElements += 1

      const rect = element.getBoundingClientRect()
      if (rect.width < 0.5 || rect.height < 0.5) {
        if (element.shadowRoot) walk(element.shadowRoot, depth + 1)
        walk(element, depth + 1)
        continue
      }
      if (typeof element.checkVisibility === 'function') {
        try {
          if (!element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) {
            if (element.shadowRoot) walk(element.shadowRoot, depth + 1)
            walk(element, depth + 1)
            continue
          }
        } catch {
          // Fall through to geometry-only filtering.
        }
      }

      const box = {
        x0: rect.left + window.scrollX,
        y0: rect.top + window.scrollY,
        x1: rect.right + window.scrollX,
        y1: rect.bottom + window.scrollY,
      }
      const intersectsArea = box.x1 > areaX0 && box.x0 < areaX1 && box.y1 > areaY0 && box.y0 < areaY1
      if (intersectsArea) {
        const directText = normalizeText(
          Array.from(element.childNodes)
            .filter((child) => child.nodeType === 3)
            .map((child) => child.textContent || '')
            .join(' '),
        )
        let text = directText
        let chosen = element

        if (text === '') {
          const ariaLabel = normalizeText(element.getAttribute('aria-label') || '')
          if (ariaLabel !== '') text = ariaLabel
        } else {
          let current = element
          for (let level = 0; level < 2; level += 1) {
            const parent = current.parentElement
            if (!parent || !isSemantic(parent)) break
            if (normalizeText(parent.innerText) !== text) break
            chosen = parent
            current = parent
          }
        }

        if (text !== '' && text.length <= maxTextLength && !chosenElements.has(chosen)) {
          chosenElements.add(chosen)
          const computed = getComputedStyle(chosen)
          const styles = {}
          for (const key of styleKeys) {
            const value = computed[key]
            styles[key] = typeof value === 'string' && value.length > 180 ? `${value.slice(0, 177)}...` : value
          }
          const chosenRect = chosen.getBoundingClientRect()
          entries.push({
            text,
            selector: selectorForElement(chosen),
            tag: chosen.tagName.toLowerCase(),
            id: chosen.id || '',
            classNames: Array.from(chosen.classList).slice(0, 6),
            role: chosen.getAttribute('role') || '',
            ariaLabel: normalizeText(chosen.getAttribute('aria-label') || '').slice(0, 100),
            depth,
            inShadow: chosen.getRootNode() instanceof ShadowRoot,
            rect: {
              x: chosenRect.left + window.scrollX,
              y: chosenRect.top + window.scrollY,
              width: chosenRect.width,
              height: chosenRect.height,
            },
            styles,
          })
        }
      }

      if (element.shadowRoot) walk(element.shadowRoot, depth + 1)
      walk(element, depth + 1)
    }
  }
  walk(document, 0)

  return {
    entries,
    scannedElements,
    truncated,
  }

  function selectorForElement(element) {
    const root = element.getRootNode()
    const isUnique = (selector) => {
      try {
        return root.querySelectorAll(selector).length === 1
      } catch {
        return false
      }
    }
    const directSelector = (target) => {
      if (target.id) {
        const selector = `#${CSS.escape(target.id)}`
        if (isUnique(selector)) return selector
      }
      const classes = Array.from(target.classList).slice(0, 3)
      if (classes.length > 0) {
        const selector = `${target.tagName.toLowerCase()}.${classes.map((name) => CSS.escape(name)).join('.')}`
        if (isUnique(selector)) return selector
      }
      return null
    }
    const relativePath = (ancestor, target) => {
      const parts = []
      let current = target
      while (current && current !== ancestor) {
        let index = 1
        let previous = current.previousElementSibling
        while (previous) {
          if (previous.tagName === current.tagName) index += 1
          previous = previous.previousElementSibling
        }
        parts.unshift(`${current.tagName.toLowerCase()}:nth-of-type(${index})`)
        current = current.parentElement
      }
      return parts.join(' > ')
    }
    const own = directSelector(element)
    if (own) return own
    let ancestor = element.parentElement
    let depth = 0
    while (ancestor && depth < 4) {
      const ancestorSelector = directSelector(ancestor)
      if (ancestorSelector) {
        const selector = `${ancestorSelector} > ${relativePath(ancestor, element)}`
        if (isUnique(selector)) return selector
      }
      ancestor = ancestor.parentElement
      depth += 1
    }
    const parts = []
    let current = element
    while (current && current.nodeType === 1 && parts.length < 7) {
      const tag = current.tagName.toLowerCase()
      let index = 1
      let previous = current.previousElementSibling
      while (previous) {
        if (previous.tagName === current.tagName) index += 1
        previous = previous.previousElementSibling
      }
      parts.unshift(`${tag}:nth-of-type(${index})`)
      current = current.parentElement
    }
    return parts.join(' > ')
  }
}

/**
 * Find visible clickable elements and return stable, replayable click targets.
 * Selectors are private to the side that was explored. Paired exploration
 * restricts automatic clicks to navigation and view-only controls.
 *
 * @param {{ maxActions?: number, maxElements?: number, navigationOnly?: boolean }} [params]
 */
export function collectExplorationActions(params = {}) {
  const maxActions = Number.isInteger(params.maxActions) && params.maxActions > 0 ? params.maxActions : 20
  const maxElements = Number.isInteger(params.maxElements) && params.maxElements > 0 ? params.maxElements : 8000
  const INTERACTIVE_ROLES = new Set([
    'button',
    'link',
    'tab',
    'menuitem',
    'menuitemcheckbox',
    'menuitemradio',
    'option',
    'checkbox',
    'radio',
    'switch',
    'summary',
  ])
  const SKIP_TAGS = new Set([
    'script',
    'style',
    'noscript',
    'template',
    'svg',
    'path',
    'circle',
    'rect',
    'line',
    'polyline',
    'polygon',
    'defs',
    'use',
    'img',
    'input',
    'select',
    'textarea',
    'option',
  ])
  const EXPLICIT_ATTRIBUTES = ['onclick', 'onmousedown', 'data-act', 'data-action', 'aria-haspopup']

  const normalize = (value) => String(value ?? '').replace(/\s+/g, ' ').trim()
  const clip = (value, length) => (value.length > length ? `${value.slice(0, length - 1)}…` : value)

  function isVisible(element) {
    if (!(element instanceof Element)) return false
    const rect = element.getBoundingClientRect()
    if (rect.width <= 1 || rect.height <= 1) return false
    const style = getComputedStyle(element)
    if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse') return false
    if (Number(style.opacity) === 0) return false
    return true
  }

  function accessibleName(element) {
    const labelledBy = normalize(element.getAttribute('aria-labelledby'))
    if (labelledBy !== '') {
      const labelled = labelledBy
        .split(/\s+/)
        .map((id) => document.getElementById(id))
        .filter(Boolean)
        .map((node) => normalize(node.textContent))
        .join(' ')
      if (labelled !== '') return labelled
    }
    const ariaLabel = normalize(element.getAttribute('aria-label'))
    if (ariaLabel !== '') return ariaLabel
    const title = normalize(element.getAttribute('title'))
    if (title !== '') return title
    const text = normalize(element.innerText || element.textContent || '')
    if (text !== '') return text
    return normalize(element.getAttribute('value') || element.getAttribute('alt') || '')
  }

  function implicitRole(element) {
    const tag = element.tagName.toLowerCase()
    if (tag === 'a' && element.hasAttribute('href')) return 'link'
    if (tag === 'button' || tag === 'summary') return 'button'
    return ''
  }

  function linkIsNotAFlight(element) {
    if (element.tagName !== 'A' || !element.hasAttribute('href')) return true
    if (element.hasAttribute('download')) return false
    if (element.getAttribute('target') === '_blank') return false
    const href = element.getAttribute('href') || ''
    if (href.trim() === '' || href.trim() === '#') return true
    if (/^\s*javascript:/i.test(href)) return false
    let resolved
    try {
      resolved = new URL(href, location.href)
    } catch {
      return false
    }
    if (!['http:', 'https:', 'file:'].includes(resolved.protocol)) return false
    if (location.protocol === 'file:') return resolved.protocol === 'file:'
    if (location.protocol === 'http:' || location.protocol === 'https:') {
      return resolved.origin === location.origin
    }
    return true
  }

  function hitTestBlocked(element, rect) {
    const left = Math.max(0, rect.left)
    const top = Math.max(0, rect.top)
    const right = Math.min(window.innerWidth, rect.right)
    const bottom = Math.min(window.innerHeight, rect.bottom)
    if (right - left < 1 || bottom - top < 1) return false
    const x = Math.min(window.innerWidth - 1, Math.max(1, rect.left + rect.width / 2))
    const y = Math.min(window.innerHeight - 1, Math.max(1, rect.top + rect.height / 2))
    if (x < left || x > right || y < top || y > bottom) return false
    const topmost = document.elementFromPoint(x, y)
    if (!topmost) return false
    return topmost !== element && !element.contains(topmost)
  }

  function selectorFor(element) {
    const root = element.getRootNode()
    const queryRoot = root && typeof root.querySelectorAll === 'function' ? root : document
    const isUnique = (selector) => {
      try {
        return queryRoot.querySelectorAll(selector).length === 1
      } catch {
        return false
      }
    }
    const tag = element.tagName.toLowerCase()
    const ownSelector = () => {
      if (element.id) {
        const selector = `#${CSS.escape(element.id)}`
        if (isUnique(selector)) return selector
      }
      const classes = Array.from(element.classList).filter((name) => name.length <= 60).slice(0, 4)
      if (classes.length > 0) {
        const selector = `${tag}.${classes.map((name) => CSS.escape(name)).join('.')}`
        if (isUnique(selector)) return selector
      }
      const attributeNames = Array.from(element.attributes)
        .map((attribute) => attribute.name)
        .filter((name) => name.startsWith('data-') || ['aria-label', 'role', 'title', 'name', 'href'].includes(name))
      for (const name of attributeNames) {
        const value = element.getAttribute(name)
        if (value === null || value === '') continue
        const escaped = String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"')
        const selector = `${tag}[${name}="${escaped}"]`
        if (isUnique(selector)) return selector
      }
      return null
    }
    const direct = ownSelector()
    if (direct) return direct

    const relativePath = (ancestor, target) => {
      const parts = []
      let current = target
      while (current && current !== ancestor) {
        let index = 1
        let previous = current.previousElementSibling
        while (previous) {
          if (previous.tagName === current.tagName) index += 1
          previous = previous.previousElementSibling
        }
        parts.unshift(`${current.tagName.toLowerCase()}:nth-of-type(${index})`)
        current = current.parentElement
      }
      return parts.join(' > ')
    }

    let ancestor = element.parentElement
    let depth = 0
    while (ancestor && depth < 4) {
      const ancestorTag = ancestor.tagName.toLowerCase()
      let ancestorSelector = null
      if (ancestor.id) {
        const candidate = `#${CSS.escape(ancestor.id)}`
        if (isUnique(candidate)) ancestorSelector = candidate
      }
      if (!ancestorSelector) {
        const classes = Array.from(ancestor.classList).filter((name) => name.length <= 60).slice(0, 3)
        if (classes.length > 0) {
          const candidate = `${ancestorTag}.${classes.map((name) => CSS.escape(name)).join('.')}`
          if (isUnique(candidate)) ancestorSelector = candidate
        }
      }
      if (ancestorSelector) {
        const candidate = `${ancestorSelector} > ${relativePath(ancestor, element)}`
        if (isUnique(candidate)) return candidate
      }
      ancestor = ancestor.parentElement
      depth += 1
    }

    const parts = []
    let current = element
    while (current && current.nodeType === 1 && parts.length < 7) {
      let index = 1
      let previous = current.previousElementSibling
      while (previous) {
        if (previous.tagName === current.tagName) index += 1
        previous = previous.previousElementSibling
      }
      parts.unshift(`${current.tagName.toLowerCase()}:nth-of-type(${index})`)
      current = current.parentElement
    }
    return parts.join(' > ')
  }

  const modal = params.navigationOnly && Array.from(document.querySelectorAll(
    'dialog[open], [role="dialog"], [role="alertdialog"], [aria-modal="true"]',
  )).filter(isVisible).at(-1)
  const dismiss = /^(?:关闭|返回|我已了解|知道了|我知道了|close|back|dismiss|understood|got it|×|✕)/i

  // Do not assume a button is harmless just because the browser context is
  // disposable. Server-side changes would survive closing that context.
  function isNavigation(element, name, role) {
    if (modal && !modal.contains(element)) return false
    if (!name || element.closest('form, [contenteditable="true"], [download]')) return false
    if (element.matches('button[type="submit"], button[type="reset"], [aria-selected="true"], [aria-current="page"]')) return false
    const hint = [name, element.getAttribute('title'), element.getAttribute('href'), element.getAttribute('data-act'),
      element.getAttribute('data-action'), element.id].filter(Boolean).join(' ')
    if (/删除|移除|清空|重置|退出|注销|登录|登出|更新|提交|保存|修改|新增记录|补充记录|编辑|导入|导出|发送|上传|下载|分享|打印|支付|购买|下单|确认|同意|拒绝|撤销|接收|转介|转交|同步|发布|停用|启用|\b(delete|remove|clear|reset|logout|sign[- _]?(?:out|in)|log[- _]?(?:out|in)|save|submit|apply|commit|publish|create|update|edit|add|upload|download|import|export|send|print|buy|checkout|pay|confirm|accept|reject|approve|subscribe|unsubscribe|cancel)\b/i.test(hint)) return false
    if (['tab', 'link', 'menuitem', 'summary'].includes(role) || element.matches('summary, [aria-haspopup="dialog"]')) return true
    if (modal && dismiss.test(name)) return true
    if (element.closest('[role="tablist"], nav, [role="navigation"], [class*="tabs" i]')) return true
    if (/^(?:×|✕|[<>‹›←→]|关闭|返回|查看|展开|收起|切换|打开|详情|更多|上[一页]|下[一页]|了解|前往|进入|筛选|搜索|close|back|view|show|open|details|next|previous|expand|collapse)/i.test(name)) return true
    if (/分析|名单|总览|概览|概况|详情|说明|总计|依据|档案|报表|详情页|明细|学生|成员|列表|记录|帮助|\b(overview|details?|profile|list|about|help|reports?)\b/i.test(name)) return true
    // Clickable cards/rows can have only the sample label, not a verb.
    return (role === 'button' || element.matches('tr, [data-key], [data-stu]')) && (
      element.querySelector('h2,h3,h4,[role="heading"]') !== null
      || element.matches('[aria-pressed], [data-stu], [data-student], [data-key], [class*="student" i]')
      || /[›→]$/.test(name))
  }

  const candidates = []
  let scannedElements = 0
  let blocked = 0
  let skippedExternal = 0
  let scanTruncated = false
  let order = 0

  function visit(node) {
    if (scanTruncated || !node) return
    if (node.nodeType !== 1) {
      const children = node.childNodes
      if (children) for (const child of children) visit(child)
      return
    }
    const element = node
    const tag = element.tagName.toLowerCase()
    if (SKIP_TAGS.has(tag)) return
    if (scannedElements >= maxElements) {
      scanTruncated = true
      return
    }
    scannedElements += 1
    if (element.closest('[inert], [aria-hidden="true"]')) return

    if (isVisible(element)) {
      const style = getComputedStyle(element)
      const native = (tag === 'a' && element.hasAttribute('href')) || tag === 'button' || tag === 'summary'
      const explicitRole = (element.getAttribute('role') || '').trim().toLowerCase()
      const role = explicitRole || implicitRole(element)
      const hasExplicitAttribute = EXPLICIT_ATTRIBUTES.some((name) => element.hasAttribute(name))
      const pointer = style.cursor === 'pointer'
      const isCandidate = native || INTERACTIVE_ROLES.has(role) || hasExplicitAttribute || pointer
      if (isCandidate
        && !element.hasAttribute('disabled')
        && element.getAttribute('aria-disabled') !== 'true'
        && !element.closest('[contenteditable="true"]')
        && linkIsNotAFlight(element)) {
        const name = accessibleName(element)
        const explicit = native || INTERACTIVE_ROLES.has(role) || hasExplicitAttribute
        if (name !== '' || explicit) {
          const rect = element.getBoundingClientRect()
          if (hitTestBlocked(element, rect) || (params.navigationOnly && !isNavigation(element, name, role))) {
            blocked += 1
          } else {
            const roleScore = {
              link: 100,
              tab: 110,
              menuitem: 105,
              menuitemcheckbox: 105,
              menuitemradio: 105,
              button: 90,
              summary: 80,
              option: 70,
              checkbox: 60,
              radio: 60,
              switch: 60,
            }
            let score = roleScore[role] || (native ? 90 : 50)
            if (native) score += 5
            if (element.closest('nav, [role="navigation"], [role="tablist"], [role="menubar"], [role="menu"], header, [role="banner"]')) {
              score += 25
            }
            if (element.closest('[role="dialog"], [aria-modal="true"], dialog')) score += 20
            if (params.navigationOnly) {
              if (dismiss.test(name)) score += 100
              if (role === 'tab' || element.closest('[class*="tabs" i]')) score += 60
              if (element.matches('[data-student], [data-stu], [class*="student" i]') || /个体分析/.test(name)) score += 40
            }
            if (name !== '' && name.length <= 60) score += 5
            const selector = selectorFor(element)
            candidates.push({
              selector,
              label: clip(name, 80),
              name: clip(name, 160),
              role,
              tag,
              explicit,
              pointer,
              score,
              order: order++,
              element,
            })
          }
        }
      } else if (tag === 'a' && element.hasAttribute('href') && !linkIsNotAFlight(element)) {
        skippedExternal += 1
      }
    }

    if (element.shadowRoot) {
      for (const child of element.shadowRoot.children) visit(child)
    }
    for (const child of element.children) visit(child)
  }

  if (document.body) visit(document.body)

  const candidateByElement = new Map(candidates.map((candidate) => [candidate.element, candidate]))
  const nestedFiltered = candidates.filter((candidate) => {
    let parent = candidate.element.parentElement
    while (parent) {
      const ancestor = candidateByElement.get(parent)
      if (ancestor) {
        if (!candidate.explicit) return false
        if (ancestor.tag === 'button' || ancestor.tag === 'a' || ancestor.tag === 'summary' || INTERACTIVE_ROLES.has(ancestor.role)) {
          return false
        }
      }
      parent = parent.parentElement
    }
    return true
  })

  const unique = new Map()
  for (const candidate of nestedFiltered) {
    if (candidate.selector === '' || unique.has(candidate.selector)) continue
    unique.set(candidate.selector, candidate)
  }
  const sorted = Array.from(unique.values()).sort((a, b) => b.score - a.score || a.order - b.order)
  const first = []
  const repeats = []
  const seenGroups = new Map()
  for (const candidate of sorted) {
    // Lists of repeated cards often use plain buttons instead of table rows.
    // Keep one representative up front, without dropping any other targets.
    const row = params.navigationOnly && candidate.element.closest(
      'tr,[role="row"],[role="listitem"],li,[data-stu],[data-student],button[class*="student" i]',
    )
    const parent = row && row.parentElement
    if (!parent || !parent.children || parent.children.length < 3) {
      first.push(candidate)
      continue
    }
    const groups = seenGroups.get(parent) ?? new Set()
    seenGroups.set(parent, groups)
    const group = [row.tagName, candidate.tag, candidate.role, row === candidate.element ? '' : candidate.name].join(':')
    const target = groups.has(group) ? repeats : first
    target.push(candidate)
    groups.add(group)
  }
  const ranked = [...first, ...repeats]
  const selected = params.onlySelector === undefined ? ranked.slice(0, maxActions)
    : ranked.filter((candidate) => candidate.selector === params.onlySelector)
  return {
    actions: selected.map((candidate) => ({
      selector: candidate.selector,
      label: candidate.label,
      role: candidate.role,
      tag: candidate.tag,
      name: candidate.name,
      score: candidate.score,
    })),
    totalActions: sorted.length,
    deferredRepeatedActions: repeats.length,
    cutoff: params.navigationOnly && params.onlySelector === undefined
      ? ranked.slice(maxActions, maxActions + 12).map(({ label, role, score }) => ({ label, role, score })) : [],
    blocked,
    skippedExternal,
    scannedElements,
    scanTruncated,
    truncated: sorted.length > selected.length || scanTruncated,
  }
}

/**
 * Capture a compact, comparable description of the currently rendered UI.
 * The structural hash is based on the visible element skeleton, roles,
 * headings, interactive labels and ARIA selected state. It intentionally does
 * not include arbitrary body text, so selecting a different data row does not
 * turn every data permutation into a new page.
 *
 * @param {{ maxText?: number, maxElements?: number, semantic?: boolean }} [params]
 */
export function captureExplorationState(params = {}) {
  const maxText = Number.isInteger(params.maxText) && params.maxText > 0 ? params.maxText : 4000
  const maxElements = Number.isInteger(params.maxElements) && params.maxElements > 0 ? params.maxElements : 6000
  const INTERACTIVE_ROLES = new Set([
    'button',
    'link',
    'tab',
    'menuitem',
    'menuitemcheckbox',
    'menuitemradio',
    'option',
    'checkbox',
    'radio',
    'switch',
    'summary',
  ])
  const SKIP_TAGS = new Set([
    'script',
    'style',
    'noscript',
    'template',
    'svg',
    'img',
    'canvas',
    'input',
    'select',
    'textarea',
    'option',
  ])
  const STATE_ATTRIBUTES = [
    'aria-selected',
    'aria-current',
    'aria-expanded',
    'aria-pressed',
    'aria-checked',
    'aria-modal',
    'aria-haspopup',
    'open',
  ]
  const STATE_CLASS_NAMES = new Set([
    'on',
    'off',
    'active',
    'inactive',
    'selected',
    'unselected',
    'current',
    'open',
    'opened',
    'closed',
    'show',
    'shown',
    'hide',
    'hidden',
    'visible',
    'invisible',
    'expanded',
    'collapsed',
    'disabled',
    'enabled',
  ])

  const normalize = (value) => String(value ?? '').replace(/\s+/g, ' ').trim()
  const clip = (value, length) => (value.length > length ? `${value.slice(0, length - 1)}…` : value)

  function createHasher() {
    let a = 0x811c9dc5
    let b = 0x9e3779b9
    return {
      feed(value) {
        const text = String(value)
        for (let index = 0; index < text.length; index += 1) {
          const code = text.charCodeAt(index)
          a = Math.imul(a ^ code, 0x01000193)
          b = Math.imul(b ^ code, 0x85ebca6b)
          b = Math.imul(b ^ (b >>> 13), 0xc2b2ae35)
        }
        a = Math.imul(a ^ 0x1f, 0x01000193)
        b = Math.imul(b ^ 0x1f, 0x85ebca6b)
      },
      hex() {
        return `${(a >>> 0).toString(16).padStart(8, '0')}${(b >>> 0).toString(16).padStart(8, '0')}`
      },
    }
  }

  function isVisible(element) {
    const rect = element.getBoundingClientRect()
    if (rect.width <= 1 || rect.height <= 1) return false
    const style = getComputedStyle(element)
    if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse') return false
    if (Number(style.opacity) === 0) return false
    return true
  }

  function accessibleName(element) {
    const labelledBy = normalize(element.getAttribute('aria-labelledby'))
    if (labelledBy !== '') {
      const labelled = labelledBy
        .split(/\s+/)
        .map((id) => document.getElementById(id))
        .filter(Boolean)
        .map((node) => normalize(node.textContent))
        .join(' ')
      if (labelled !== '') return labelled
    }
    const ariaLabel = normalize(element.getAttribute('aria-label'))
    if (ariaLabel !== '') return ariaLabel
    const tag = element.tagName.toLowerCase()
    if (tag === 'input' || tag === 'select' || tag === 'textarea') {
      return normalize(element.getAttribute('placeholder') || element.getAttribute('value') || '')
    }
    return normalize(element.innerText || element.textContent || '')
  }

  const structure = createHasher()
  const layout = createHasher()
  const tokens = {
    headings: [],
    overlayLabels: [],
  }
  let visibleElements = 0
  let truncated = false

  function visit(node) {
    if (truncated || !node) return
    if (node.nodeType !== 1) {
      if (node.childNodes) for (const child of node.childNodes) visit(child)
      return
    }
    const element = node
    const tag = element.tagName.toLowerCase()
    if (SKIP_TAGS.has(tag)) return
    if (element.closest('[inert]')) return
    if (!isVisible(element)) return

    visibleElements += 1
    if (visibleElements > maxElements) {
      truncated = true
      return
    }

    const explicitRole = (element.getAttribute('role') || '').trim().toLowerCase()
    const implicit = tag === 'a' && element.hasAttribute('href')
      ? 'link'
      : tag === 'button' || tag === 'summary' ? 'button' : ''
    const role = explicitRole || implicit
    const nativeInteractive = (tag === 'a' && element.hasAttribute('href')) || tag === 'button' || tag === 'summary'
    const interactive = nativeInteractive || INTERACTIVE_ROLES.has(role)
    const heading = /^h[1-6]$/.test(tag) || role === 'heading'
    const dialog = tag === 'dialog' || role === 'dialog' || role === 'alertdialog' || element.getAttribute('aria-modal') === 'true'

    structure.feed(`<${tag}`)
    if (role) structure.feed(` role=${role}`)
    if (element.id && (dialog || heading)) structure.feed(` id=${element.id}`)
    const stateTokens = []
    for (const name of STATE_ATTRIBUTES) {
      const value = element.getAttribute(name)
      if (value !== null && value !== '' && value !== 'false') {
        structure.feed(` ${name}=${value}`)
        stateTokens.push(`${name}=${value}`)
      }
    }

    if (heading) {
      const headingText = clip(accessibleName(element), 100)
      structure.feed(` heading=${headingText}`)
      if (headingText !== '' && tokens.headings.length < 12 && !tokens.headings.includes(headingText)) {
        tokens.headings.push(headingText)
      }
    } else if (interactive) {
      const nameText = clip(accessibleName(element), 100)
      structure.feed(` name=${nameText}`)
    }

    if (dialog) {
      const dialogLabel = clip(accessibleName(element), 100)
      structure.feed(` dialog=${dialogLabel}`)
      if (dialogLabel !== '' && tokens.overlayLabels.length < 8 && !tokens.overlayLabels.includes(dialogLabel)) {
        tokens.overlayLabels.push(dialogLabel)
      }
    }

    layout.feed(`<${tag}`)
    if (role) layout.feed(` role=${role}`)
    if (element.id && (dialog || heading)) layout.feed(` id=${element.id}`)
    for (const token of stateTokens) layout.feed(` ${token}`)
    if (dialog) layout.feed(` dialog=${clip(accessibleName(element), 100)}`)

    if (element.shadowRoot) {
      for (const child of element.shadowRoot.children) visit(child)
    }
    for (const child of element.children) visit(child)
  }

  if (document.body) visit(document.body)

  const visibleText = normalize(document.body?.innerText || '')
  const dataHasher = createHasher()
  dataHasher.feed(visibleText.slice(0, maxText))

  const panelSignatures = collectPanelSignatures()
  const layoutHash = layout.hex()
  const pageSignature = panelSignatures.length > 0
    ? `panels:${panelSignatures.join(' | ')}`
    : `layout:${layoutHash}`

  return {
    url: location.href,
    title: document.title,
    headings: tokens.headings,
    overlayLabels: tokens.overlayLabels,
    textSample: clip(visibleText, 240),
    structureHash: structure.hex(),
    layoutHash,
    panelSignatures,
    pageSignature,
    ...(params.semantic ? { semantic: describeView() } : {}),
    dataHash: dataHasher.hex(),
    visibleElements,
    truncated,
    scroll: { x: window.scrollX, y: window.scrollY },
    viewport: { width: window.innerWidth, height: window.innerHeight },
  }

  // Business cues are independent of URL, selector and click order. Scope
  // headings to the active content so a persistent sidebar cannot name every page.
  function describeView() {
    const visible = (root, selector) => Array.from(root.querySelectorAll(selector))
      .filter((element) => !element.closest('[hidden], [inert], [aria-hidden="true"]') && isVisible(element))
    const main = visible(document, 'main, [role="main"]')[0] || document.body
    const tabSelector = '[role="tab"][aria-selected="true"], [role="tablist"] .active, [class*="tabs" i] > :is(.on,.active,.selected), [class*="tabs" i] > [class*="-active"]'
    const tab = visible(main, tabSelector)[0] || visible(document, tabSelector)[0]
    const activeTab = tab ? clip(accessibleName(tab), 60) : ''
    const panel = visible(main, '[role="tabpanel"], .view.on, .view.active')[0] || main
    const headings = visible(panel, 'h1,h2,h3,h4,[role="heading"]')
      .filter((h) => !h.closest('aside,nav,dialog,[role="dialog"],[aria-modal="true"],button,[role="button"]'))
    const mainHeadings = [...new Set(headings.map((h) => clip(accessibleName(h), 80)).filter(Boolean))].slice(0, 8)
    const text = normalize(panel.innerText).slice(0, 1200)
    const empty = visible(panel, '[class*="empty" i], [data-empty]')
      .find((el) => /请选择|请从.{0,12}选择|暂无.{0,10}(?:数据|信息|内容)|no (?:results|data)|select .{0,16} to/i.test(el.innerText))
    const emptyLabel = clip(normalize(empty?.innerText || text.match(/^(请(?:从.{0,12})?选择.{0,30}|暂无.{0,10}(?:数据|信息|内容)|select .{0,24} to .{1,20})/i)?.[0]), 80)
    const identity = visible(panel, '[data-compare-entity], [class*="identity" i], [class*="profile-head" i]')[0]
    const identityHeading = identity && visible(identity, 'h1,h2,h3,[role="heading"]')[0]
    const entityLabel = identityHeading ? clip(accessibleName(identityHeading), 60) : ''
    const entityKey = clip(normalize(identity?.getAttribute('data-compare-entity') ||
      normalize(identity?.innerText).match(/(?:学号|工号|编号|\bID)\s*[:：]?\s*([\w-]{4,})/i)?.[1]), 64)
    const isDetail = Boolean(entityKey || entityLabel)
    const loadError = !isDetail && !tokens.overlayLabels.length && visible(panel, '[role="alert"]')
      .some((el) => /失败|无法加载|出错|不可用|error|failed/i.test(el.innerText))
    return { activeTab, mainHeadings, emptyLabel: isDetail ? '' : emptyLabel, entityLabel, entityKey, isDetail, loadError }
  }

  function collectPanelSignatures() {
    const descriptors = new Set()
    const viewportArea = Math.max(1, window.innerWidth * window.innerHeight)
    const elements = document.querySelectorAll('body *')
    for (const element of elements) {
      if (!isVisible(element)) continue
      const rect = element.getBoundingClientRect()
      const areaRatio = (rect.width * rect.height) / viewportArea
      const style = getComputedStyle(element)
      const floating = (style.position === 'fixed' || style.position === 'absolute')
        && Number.parseInt(style.zIndex || '0', 10) > 0
        && areaRatio >= 0.15
      let toggledSibling = false
      if (areaRatio >= 0.2 && element.parentElement) {
        const ownTokens = stableClassTokens(element)
        if (ownTokens.length > 0) {
          for (const sibling of element.parentElement.children) {
            if (sibling === element || isVisible(sibling) || sibling.tagName !== element.tagName) continue
            const siblingTokens = stableClassTokens(sibling)
            if (ownTokens.some((token) => siblingTokens.includes(token))) {
              toggledSibling = true
              break
            }
          }
        }
      }
      if (!floating && !toggledSibling) continue
      const tag = element.tagName.toLowerCase()
      const role = (element.getAttribute('role') || '').trim().toLowerCase()
      const classTokens = stableClassTokens(element).slice(0, 4)
      descriptors.add(`${tag}#${element.id}${role ? `[role=${role}]` : ''}${classTokens.length > 0 ? `.${classTokens.join('.')}` : ''}`)
    }
    return Array.from(descriptors).sort()
  }

  function stableClassTokens(element) {
    return Array.from(element.classList).filter(
      (name) => name.length <= 40 && !STATE_CLASS_NAMES.has(name.toLowerCase()),
    )
  }
}
