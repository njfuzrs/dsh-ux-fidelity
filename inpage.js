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
 * Find actionable elements and return stable, replayable interaction targets.
 * Selectors are private to the side that was explored. Paired exploration
 * restricts automatic clicks to navigation and view-only controls.
 *
 * @param {{ maxActions?: number, maxElements?: number, navigationOnly?: boolean, scanScroll?: boolean, onlySelector?: string }} [params]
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
    'combobox',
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
    'textarea',
    'option',
  ])
  const EXPLICIT_ATTRIBUTES = ['onclick', 'onmousedown', 'onpointerup', 'data-act', 'data-action', 'aria-haspopup', 'aria-expanded', 'aria-controls']
  const prototype = location.protocol === 'file:'
  const dialogs = 'dialog[open], [role="dialog"], [role="alertdialog"], [aria-modal="true"]'
  const disabled = ':disabled,[disabled],[aria-disabled="true"],[data-disabled="true"],.arco-select-option-disabled'
  const syntheticQuery = 'dsh-no-match-7q9'
  const filterName = /分组|维度|筛选|排序|视图|分类|时间|周期|范围|日期|本周|本月|近[一七十\d]+[周月天]|filter|group|sort|view|dimension|period|range|week|month/i
  const searchField = 'input[type="search"],input[role="searchbox"]:is([type="text"],:not([type]))'
  const selectTrigger = '[role="combobox"],[aria-haspopup="listbox"]'
  const parentOf = (element) => element.parentElement || element.getRootNode().host
  function closest(element, selector) {
    for (let node = element; node; node = node.getRootNode().host) {
      const match = node.closest(selector)
      if (match) return match
    }
    return null
  }

  const normalize = (value) => String(value ?? '').replace(/\s+/g, ' ').trim()
  const clip = (value, length) => (value.length > length ? `${value.slice(0, length - 1)}…` : value)

  function isVisible(element) {
    if (!(element instanceof Element)) return false
    if (!element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false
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
        .map((id) => element.getRootNode().getElementById(id))
        .filter(Boolean)
        .map((node) => normalize(node.textContent))
        .join(' ')
      if (labelled !== '') return labelled
    }
    const ariaLabel = normalize(element.getAttribute('aria-label'))
    if (ariaLabel !== '') return ariaLabel
    const title = normalize(element.getAttribute('title'))
    if (title !== '') return title
    if (element.matches('input,select')) {
      const labels = Array.from(element.labels || [], (label) => normalize(label.innerText)).filter(Boolean)
      if (labels.length) return labels.join(' ')
      if (element.matches(searchField)) return normalize(element.placeholder) || '搜索'
      if (element.matches('select')) return normalize(element.name || element.id)
      return '' // Never use typed input values as names or replay metadata.
    }
    const text = normalize(element.innerText || element.textContent || '')
    if (text !== '') return text
    return normalize(element.getAttribute('value') || element.getAttribute('alt') || '')
  }

  function implicitRole(element) {
    const tag = element.tagName.toLowerCase()
    if (tag === 'a' && element.hasAttribute('href')) return 'link'
    if (tag === 'button' || tag === 'summary') return 'button'
    if (element.matches(searchField)) return 'searchbox'
    if (element.matches('input[type="radio"]') || element.control?.type === 'radio') return 'radio'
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

  function hitTest(element, rect) {
    let { left, top, right, bottom } = rect
    // A mounted child can be outside an inner scrollport but still have a
    // viewport coordinate. Testing that point would hit an unrelated sibling.
    // Keep such targets for Playwright to scroll to; only test the intersection.
    for (let parent = parentOf(element); parent && parent !== document.scrollingElement; parent = parentOf(parent)) {
      const style = getComputedStyle(parent)
      if (style.overflowX === 'visible' && style.overflowY === 'visible') continue
      const box = parent.getBoundingClientRect()
      if (style.overflowX !== 'visible') {
        left = Math.max(left, box.left + parent.clientLeft)
        right = Math.min(right, box.left + parent.clientLeft + parent.clientWidth)
        if (right - left < 1) return /auto|scroll|overlay/.test(style.overflowX) ? 'offscreen' : 'occluded'
      }
      if (style.overflowY !== 'visible') {
        top = Math.max(top, box.top + parent.clientTop)
        bottom = Math.min(bottom, box.top + parent.clientTop + parent.clientHeight)
        if (bottom - top < 1) return /auto|scroll|overlay/.test(style.overflowY) ? 'offscreen' : 'occluded'
      }
    }
    left = Math.max(0, left)
    top = Math.max(0, top)
    right = Math.min(window.innerWidth, right)
    bottom = Math.min(window.innerHeight, bottom)
    if (right - left < 1 || bottom - top < 1) return 'offscreen'
    const x = (left + right) / 2
    const y = (top + bottom) / 2
    let topmost = document.elementFromPoint(x, y)
    while (topmost?.shadowRoot && !element.contains(topmost)) {
      const inner = topmost.shadowRoot.elementFromPoint(x, y)
      if (!inner || inner === topmost) break
      topmost = inner
    }
    return topmost && topmost !== element && !element.contains(topmost) ? 'occluded' : 'visible'
  }

  function selectorFor(element) {
    const root = element.getRootNode()
    // Playwright's CSS engine pierces open roots. Qualify selectors that are
    // only unique *within* a component, including nested instances of it.
    return (root.host ? `${selectorFor(root.host)} >> css=` : '') + localSelector(element, root)
  }

  function localSelector(element, root) {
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
        if (!value || value.length > 120 || /[\r\n]/.test(value)) continue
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
    while (current && current.nodeType === 1) {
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

  let modal = null
  const dismiss = /^(?:关闭|返回|我已了解|知道了|我知道了|close|back|dismiss|understood|got it|×|✕)/i
  const sensitive = /电话|手机|联系人|联系方式|联系地址|邮箱|宿舍(?!楼)|寝室|(?:^|[\W_])(?:phone|mobile|telephone|contacts?|emergency|e-?mail|dorm(?:itory)?)(?=$|[\W_])/i
  const actionHint = (el, name) => [name, el.title, el.getAttribute('href'), el.dataset.act, el.dataset.action,
    el.dataset.kind, el.getAttribute('name'), el.id,
    el.matches('button,a,[role="button"],[role="option"]') && el.innerText].filter(Boolean).join(' ')
  const unsafeOwner = (el) => el.form || closest(el, 'form,[role="form"],[contenteditable]:not([contenteditable="false"]),[download]')
  const radioFor = (el) => el.matches('input[type="radio"]') ? el : el.control?.type === 'radio' ? el.control : null
  const visibleLabel = (radio) => Array.from(radio.labels || []).find(isVisible)
  const groupLabel = (el) => {
    const group = closest(el, '[role="radiogroup"],fieldset')
    return group ? group.getAttribute('aria-label') || group.querySelector('legend')?.innerText : ''
  }

  // A portalled option is safe only if its own listbox or the *associated*
  // open trigger is a read-only filter. Never infer intent from option text.
  const filterOwners = new Map()
  function filterOwner(list) {
    if (!list || list.matches('[aria-multiselectable="true"]')) return null
    if (filterOwners.has(list)) return filterOwners.get(list)
    const owner = list.id && Array.from(list.getRootNode().querySelectorAll(selectTrigger)).find((el) =>
      [el.getAttribute('aria-controls'), el.getAttribute('aria-owns')].some((ids) => ids?.split(/\s+/).includes(list.id)))
    const source = owner || list
    const named = owner ? accessibleName(owner) : source.hasAttribute('aria-labelledby') ? accessibleName(source) : source.getAttribute('aria-label')
    const safe = (!owner || (isVisible(owner) && !owner.matches('[aria-expanded="false"]')))
      && !unsafeOwner(source) && !closest(source, disabled) && filterName.test(actionHint(source, named))
      && !policyReason(source, actionHint(source, named))
    filterOwners.set(list, safe ? source : null)
    return filterOwners.get(list)
  }

  function hasTooltip(el, name) {
    if (el.matches('[role="tooltip"], [aria-hidden="true"], [role="presentation"], [role="none"]')) return false
    if (el.hasAttribute('data-tooltip') || el.matches('[data-trigger="hover"],[data-hover="tooltip"]')) return true
    const ids = el.getAttribute('aria-describedby')?.split(/\s+/) ?? []
    if (ids.some((id) => el.getRootNode().getElementById(id)?.matches('[role="tooltip"]'))) return true
    return el.matches('button,[role="button"],[tabindex="0"],[aria-label]')
      && (/^(?:查看.{0,48}说明|提示|帮助|说明|关于|info(?:rmation)?\b|help\b|tooltip\b)/i.test(name) || getComputedStyle(el).cursor === 'help')
  }

  function pressKeys(el, name) {
    if (!el.matches('[role="button"]') || el.tabIndex < 0 || el.matches('button,a,summary,input,label,select,textarea')
      || !/^(?:查看|展开|收起|切换|详情|帮助|说明|view\b|show\b|details\b|expand\b|collapse\b|help\b)/i.test(name)) return []
    const keys = normalize(el.getAttribute('aria-keyshortcuts'))
    return ['Enter', 'Space'].filter((key) => !keys || keys.split(' ').includes(key))
  }

  // Do not assume a button is harmless just because the browser context is
  // disposable. Server-side changes would survive closing that context.
  function policyReason(element, hint) {
    if (unsafeOwner(element) || element.matches('button[type="submit"],button[type="reset"]')) return 'form'
    if (!prototype && sensitive.test(hint)) return 'sensitive'
    if (!prototype && /新增|新建|创建|添加/.test(hint)) return 'mutation'
    if (/删除|移除|清空|重置|退出|注销|登录|登出|更新|提交|保存|修改|新增记录|补充记录|编辑|导入|导出|发送|上传|下载|分享|打印|支付|购买|下单|确认|同意|拒绝|撤销|接收|转介|转交|同步|发布|停用|启用|\b(delete|remove|clear|reset|logout|sign[- _]?(?:out|in)|log[- _]?(?:out|in)|save|submit|apply|commit|publish|create|update|edit|add|upload|download|import|export|send|print|buy|checkout|pay|confirm|accept|reject|approve|subscribe|unsubscribe|cancel)\b/i.test(hint)) return 'mutation'
    if (/取消|结算|下架|清除|绑定|解绑|重启|执行|运行|邀请|授权|重试|锁定|\b(?:run|execute|revoke|install|destroy|disable|enable|purchase|invite|authorize)\b/i.test(hint)) return 'mutation'
    return ''
  }
  function isNavigation(element, name, role) {
    const hint = actionHint(element, name)
    if (!name || policyReason(element, hint) || element.matches('[aria-current="page"]')) return false
    if (element.matches('[aria-selected="true"]') && !(prototype && role === 'tab' && element.getBoundingClientRect().top >= innerHeight)) return false
    if (element.matches(searchField)) return !element.readOnly && !element.value && !element.matches('[aria-readonly="true"],[list]')
      && (element.maxLength < 0 || element.maxLength >= syntheticQuery.length)
    if (element.matches('select')) return !element.multiple && filterName.test(hint)
    if (element.matches(selectTrigger)) return filterName.test(hint) && !element.matches('[aria-expanded="true"]')
    if (role === 'option') return !!filterOwner(closest(element, '[role="listbox"]'))
    const radio = radioFor(element)
    if (radio) return !radio.checked && !closest(radio, disabled) && !policyReason(radio, actionHint(radio, name))
      && filterName.test(`${hint} ${radio.name} ${groupLabel(radio)}`)
    if (hasTooltip(element, name)) return true
    if (['tab', 'link', 'menuitem', 'summary'].includes(role) || element.matches('summary, [aria-haspopup="dialog"]')) return true
    if (element.matches('[aria-expanded], [aria-controls], [aria-haspopup="menu"], [aria-haspopup="listbox"]')) return true
    if (/(?:^|[-_ ])(?:go|jump|toggle|expand|collapse|show|view|open|filter|switch|tab|page)(?:[-_ ]|$)/i.test(element.dataset.act || element.dataset.action || '')) return true
    // Local prototypes often delegate to data-* attributes on plain cards.
    // Do not turn arbitrary buttons on a live site into navigation actions.
    if (prototype && (element.matches('button, [role="button"], [tabindex="0"], [onclick]') || typeof element.onclick === 'function')) return true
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
  const scrollTargets = []
  const rejected = { occluded: 0, policy: 0, background: 0, disabled: 0, external: 0, nested: 0,
    unnamed: 0, form: 0, mutation: 0, sensitive: 0, selected: 0 }
  const rejectedSamples = []
  let scannedElements = 0
  let blocked = 0
  let skippedExternal = 0
  let scanTruncated = false
  let order = 0

  function reject(element, reason, role, countBlocked = true) {
    if (countBlocked) blocked++
    rejected[reason]++
    if (params.onlySelector !== undefined || rejectedSamples.length >= 12 || rejected[reason] > 2) return
    // A regular replay selector can embed data attributes, arbitrary IDs,
    // labels or URLs. Diagnostic samples use anonymous structural paths only.
    const parts = []
    for (let el = element; el && parts.length < 6; el = parentOf(el)) {
      let index = 1
      for (let prev = el.previousElementSibling; prev; prev = prev.previousElementSibling) if (prev.localName === el.localName) index++
      const tag = /^[a-z]+$/.test(el.localName) ? el.localName : '*'
      parts.unshift(`${tag}:nth-of-type(${index})`)
    }
    rejectedSamples.push({ reason, tag: /^[a-z]+$/.test(element.localName) ? element.localName : '*',
      role: INTERACTIVE_ROLES.has(role) || role === 'searchbox' ? role : '', selector: parts.join(' > ') })
  }

  function scrollTarget(element, style, viewport = false) {
    const width = viewport ? innerWidth : element.clientWidth
    const height = viewport ? innerHeight : element.clientHeight
    if (width <= 1 || height <= 1) return null
    const enabled = (overflow) => viewport ? !/hidden|clip/.test(overflow) : /auto|scroll|overlay/.test(overflow)
    const max = enabled(style.overflowY) ? Math.max(0, element.scrollHeight - height) : 0
    const maxLeft = enabled(style.overflowX) ? Math.max(0, element.scrollWidth - width) : 0
    if (max <= 1 && maxLeft <= 1) return null
    if (!viewport && element.matches('[role="presentation"],[role="none"],[role="img"],pre,code')
      && !element.querySelector('button,a[href],input,select,[tabindex],[aria-expanded],[role="button"]')) return null
    return { element, top: element.scrollTop, left: element.scrollLeft, width, height, max, maxLeft }
  }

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
    if (tag === 'input' && !element.matches(searchField) && !element.matches('input[type="radio"],input[role="combobox"][readonly]:is([type="text"],:not([type]))')) return
    if (scannedElements >= maxElements) {
      scanTruncated = true
      return
    }
    scannedElements += 1
    if (element.matches('[inert], [aria-hidden="true"]')) return

    if (isVisible(element)) {
      const style = getComputedStyle(element)
      if (element.matches(dialogs)) modal = element
      if (params.scanScroll && element !== document.scrollingElement && /auto|scroll|overlay/.test(style.overflowX + style.overflowY)) {
        const target = scrollTarget(element, style)
        if (target) scrollTargets.push(target)
      }
      const native = (tag === 'a' && element.hasAttribute('href')) || tag === 'button' || tag === 'summary' || tag === 'select'
      const explicitRole = (element.getAttribute('role') || '').trim().toLowerCase()
      const role = explicitRole || implicitRole(element)
      const radio = radioFor(element)
      const label = radio && visibleLabel(radio)
      const search = element.matches(searchField)
      const hasExplicitAttribute = EXPLICIT_ATTRIBUTES.some((name) => element.hasAttribute(name)) || typeof element.onclick === 'function'
        || (element.tabIndex === 0 && Object.keys(element.dataset).length > 0) || !!radio || search
        || (element.matches('[aria-describedby],[aria-label],[data-tooltip],[data-trigger],[data-hover]') && hasTooltip(element, accessibleName(element)))
      const pointer = style.cursor === 'pointer'
      const isCandidate = (native || INTERACTIVE_ROLES.has(role) || hasExplicitAttribute || pointer)
        && (!label || label === element) && !(tag === 'label' && element.control && !radio)
      if (isCandidate && (closest(element, disabled) || (radio && closest(radio, disabled)))) {
        reject(element, 'disabled', role, false)
      } else if (isCandidate && !linkIsNotAFlight(element)) {
        skippedExternal++
        reject(element, 'external', role, false)
      } else if (isCandidate) {
        const name = accessibleName(element) || (radio && accessibleName(radio)) || ''
        const explicit = native || INTERACTIVE_ROLES.has(role) || hasExplicitAttribute
        if (name !== '' || explicit) {
          const rect = element.getBoundingClientRect()
          const tooltip = hasTooltip(element, name)
          const keys = pressKeys(element, name)
          const restricted = params.navigationOnly || search || radio || tooltip || keys.length || tag === 'select'
            || role === 'option' || element.matches(selectTrigger)
          const reason = policyReason(element, actionHint(element, name))
          const hit = hitTest(element, rect)
          if (hit === 'occluded') {
            reject(element, 'occluded', role)
          } else if (reason || (restricted && !isNavigation(element, name, role))) {
            const selected = radio?.checked || element.matches('[aria-selected="true"],[aria-current="page"]')
            reject(element, reason || (!name ? 'unnamed' : selected ? 'selected' : 'policy'), role)
          } else {
            const roleScore = {
              link: 100,
              tab: 110,
              menuitem: 105,
              menuitemcheckbox: 105,
              menuitemradio: 105,
              combobox: 105,
              searchbox: 110,
              button: 90,
              summary: 80,
              option: 130,
              checkbox: 60,
              radio: 105,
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
              if (element.matches('[aria-expanded], [aria-haspopup]')) score += 32
              if (/^(查看|打开|进入|展开|show|view|open)/i.test(name)) score += 40
              if (element.matches('[aria-pressed="true"],.on,.active')) score -= 80
              if (element.matches('[data-stu],tr,[role="row"]')) score -= 90
              if (role === 'tab' || element.closest('[class*="tabs" i]')) score += 60
              if (element.matches('[data-student], [data-stu], [class*="student" i]') || /个体分析/.test(name)) score += 40
            }
            if (name !== '' && name.length <= 60) score += 5
            const selector = selectorFor(element)
            candidates.push({
              selector,
              tooltip,
              keys,
              ...(search ? { type: 'fill', value: syntheticQuery } : {}),
              label: clip(name, 80),
              name: clip(name, 160),
              role,
              tag,
              explicit,
              pointer,
              offscreen: hit === 'offscreen',
              score,
              order: order++,
              element,
            })
          }
        } else reject(element, 'unnamed', role, false)
      }
    }

    if (element.shadowRoot) {
      for (const child of element.shadowRoot.children) visit(child)
    }
    for (const child of element.children) visit(child)
  }

  if (document.body) visit(document.body)

  function inForeground(element) {
    if (!modal || closest(element, dialogs) === modal) return true
    const owner = filterOwner(closest(element, '[role="listbox"]'))
    return owner && closest(owner, dialogs) === modal
  }
  const candidateByElement = new Map(candidates.map((candidate) => [candidate.element, candidate]))
  const nestedFiltered = candidates.filter((candidate) => {
    if (!inForeground(candidate.element)) {
      reject(candidate.element, 'background', candidate.role)
      return false
    }
    let parent = parentOf(candidate.element)
    while (parent) {
      const ancestor = candidateByElement.get(parent)
      // A child inheriting cursor:pointer must not resurrect a rejected action.
      if ((ancestor && (!candidate.explicit || INTERACTIVE_ROLES.has(ancestor.role)))
        || parent.matches('button,a,summary,label,[role="button"],[role="option"],[role="combobox"],[onclick],[data-act],[data-action]')) {
        const boundLabel = parent.localName === 'label' && parent.control === candidate.element
        const boundOption = candidate.role === 'option' && parent.matches(selectTrigger) && filterOwner(closest(candidate.element, '[role="listbox"]')) === parent
        if (boundLabel || boundOption) {
          parent = parentOf(parent)
          continue
        }
        reject(candidate.element, 'nested', candidate.role, false)
        return false
      }
      parent = parentOf(parent)
    }
    return true
  })

  const unique = new Map()
  const add = (candidate) => unique.set(JSON.stringify([candidate.selector, candidate.type, candidate.value, candidate.key]), candidate)
  for (const candidate of nestedFiltered) {
    if (!candidate.selector) continue
    if (candidate.tag === 'select') {
      for (const option of candidate.element.options) {
        if (option.selected || option.matches(':disabled') || option.hidden || !option.value || option.value.length > 200) continue
        const label = clip(`${candidate.name} · ${normalize(option.label)}`, 80)
        if (!isNavigation(candidate.element, `${candidate.name} · ${option.label} ${option.value}`, 'select')) continue
        add({ ...candidate, type: 'select', value: option.value, label })
      }
    } else if (candidate.type === 'fill') {
      add(candidate)
    } else {
      if (candidate.tooltip) add({ ...candidate, type: 'hover', score: candidate.score + 5 })
      if (!candidate.tooltip || candidate.element.matches('a,button,[role="button"],[onclick],[aria-expanded],[aria-haspopup]')) add(candidate)
      for (const key of candidate.keys) add({ ...candidate, type: 'press', key, score: candidate.score - 10 })
    }
  }
  const sorted = Array.from(unique.values()).sort((a, b) => b.score - a.score || a.order - b.order)
  const first = []
  const repeats = []
  const seenGroups = new Map()
  for (const candidate of sorted) {
    // Lists of repeated cards often use plain buttons instead of table rows.
    // Keep one representative up front, without dropping any other targets.
    const row = params.navigationOnly && candidate.element.closest(
      'tr,[role="row"],[role="listitem"],li,[data-stu],[data-student],button[class*="student" i],[role="option"],button[aria-pressed]',
    )
    const parent = row && row.parentElement
    if (!parent || !parent.children || parent.children.length < 3) {
      first.push(candidate)
      continue
    }
    const groups = seenGroups.get(parent) ?? new Set()
    seenGroups.set(parent, groups)
    const slot = []
    for (let el = candidate.element; el && el !== row; el = el.parentElement) {
      let position = 0
      for (let prev = el.previousElementSibling; prev; prev = prev.previousElementSibling) {
        if (prev.localName === el.localName) position++
      }
      slot.push(`${el.localName}:${position}`)
    }
    const group = [row.tagName, candidate.tag, candidate.role, slot.join('/')].join(':')
    candidate.rowGroup = `${selectorFor(parent)}:${group}`
    // Do not let a long list of options consume the view budget before its
    // first few choices have exposed any dependent controls.
    if (row.matches('[role="option"],button[aria-pressed]') && parent.querySelectorAll(':scope > [role="option"],:scope > button[aria-pressed]').length >= 5) {
      candidate.wideGroup = candidate.rowGroup
    }
    const target = groups.has(group) ? repeats : first
    target.push(candidate)
    groups.add(group)
  }
  const ranked = [...first, ...repeats]
  const selected = params.onlySelector === undefined ? ranked.slice(0, maxActions)
    : ranked.filter((candidate) => candidate.selector === params.onlySelector)
  const scopes = new Map()
  function scopeOf(element) {
    const root = element.closest('section,aside,nav,dialog,[role="dialog"],[role="tabpanel"],main') || element.getRootNode().host || document.body
    if (!scopes.has(root)) {
      const state = []
      if (root.dataset.view) state.push(root.dataset.view)
      for (const el of root.querySelectorAll(`details[open],[aria-selected="true"],[aria-expanded="true"],[aria-pressed="true"],[aria-checked="true"],[data-view],button.active,button.on,[role="button"].on,select,output,input[type="radio"]:checked,${searchField},${selectTrigger}`)) {
        if (el.matches('input[type="radio"]:checked') && !el.form && (isVisible(el) || visibleLabel(el))) {
          state.push(`radio:${clip(accessibleName(el), 60)}`)
          continue
        }
        if (!isVisible(el) || el.matches('[data-page], [data-stu], [data-key]')) continue
        if (el.closest('section,aside,nav,dialog,[role="dialog"],[role="tabpanel"],main') !== root && root !== document.body) continue
        if (el.localName === 'output') {
          if (/^\d+\s*\/\s*\d+$/.test(normalize(el.innerText))) state.push(normalize(el.innerText))
          continue
        }
        if (el.matches(searchField)) {
          state.push(el.value ? 'search:filled' : 'search:empty')
          continue
        }
        if (el.matches(selectTrigger)) state.push(`choice:${clip(normalize(el.innerText), 60)}`)
        state.push(el.dataset.view || (el.localName === 'select' ? el.value : clip(accessibleName(el), 60)))
      }
      scopes.set(root, { scope: selectorFor(root), context: state.sort() })
    }
    const { scope, context } = scopes.get(root)
    // Choosing B in the same tab strip replaces A; it does not depend on A.
    // A neighbouring period switch, however, must stay in the context.
    const exclude = element.matches('select') ? element.value : element.matches('[role="tab"]')
      ? accessibleName(element.parentElement.querySelector('[aria-selected="true"]') || element) : null
    return { scope, context: exclude ? context.filter((item) => item !== exclude) : context }
  }
  if (params.scanScroll && !modal && document.scrollingElement) {
    const el = document.scrollingElement
    const viewport = scrollTarget(el, getComputedStyle(el), true)
    if (viewport) scrollTargets.unshift(viewport)
  }
  const reachableScrolls = scrollTargets.filter(({ element }) => inForeground(element))
  return {
    actions: selected.map((candidate) => ({
      selector: candidate.selector,
      ...(candidate.type ? { type: candidate.type } : {}),
      ...(candidate.value !== undefined ? { value: candidate.value } : {}),
      ...(candidate.key ? { key: candidate.key } : {}),
      ...scopeOf(candidate.element),
      rowGroup: candidate.rowGroup,
      wideGroup: candidate.wideGroup,
      offscreen: candidate.offscreen,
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
    rejected,
    rejectedSamples,
    scrollTargetCount: reachableScrolls.length,
    scrollTargets: reachableScrolls.slice(0, 64).map(({ element, ...size }) => ({
      selector: element === document.scrollingElement ? 'html' : selectorFor(element), ...size,
    })),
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
        .map((id) => element.getRootNode().getElementById(id))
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
  const surfaces = []
  const facets = new Set()
  const controls = new Set()
  const rowSelector = 'tr,[role="row"],[role="listitem"],[data-stu],[data-student],[data-key],button[class*="student" i],button[class*="person" i]'
  const controlSelector = 'button,summary,select,[role="tab"],[role="button"],[role="combobox"],[aria-haspopup="listbox"],[aria-expanded],[aria-pressed],[aria-selected],[aria-checked],[aria-current],[data-act],[data-action]'
  const searchField = 'input[type="search"],input[role="searchbox"]:is([type="text"],:not([type]))'
  const stableCaption = (text) => clip(normalize(text).replace(/\s*[(（]?\d+\s*(?:条|人|项|次)[)）]?/g, '').replace(/\d{3,}/g, '#'), 60)

  // Native controls expose state through DOM properties, not the attributes
  // present in the initial markup. A styled label may be the only visible box.
  function inputState(element) {
    if (element.form || element.closest(`form,[role="form"],[hidden],[inert],[aria-hidden="true"],${rowSelector}`)) return ''
    if (element.matches(searchField) && isVisible(element)) return element.value ? 'search:filled' : 'search:empty'
    if (!element.matches('input[type="radio"]:checked')) return ''
    const label = Array.from(element.labels || []).find(isVisible)
    if (!label && !isVisible(element)) return ''
    const choice = stableCaption(label?.innerText || element.getAttribute('aria-label'))
    if (!choice) return ''
    const group = element.closest('[role="radiogroup"],fieldset')
    const caption = stableCaption(group?.getAttribute('aria-label') || group?.querySelector('legend')?.innerText)
    return `radio:${caption ? `${caption} · ` : ''}${choice}`
  }

  function chartSignal(element) {
    // Stable chart type and selected legend, never individual data points,
    // changing axis values, auto-generated SVG ids or pixel geometry.
    const kind = element.getAttribute('data-chart-type') || element.getAttribute('data-chart')
    const named = element.getAttribute('aria-label') || element.getAttribute('aria-labelledby')
    if (!kind && !named) return
    const labelledByTab = element.getAttribute('aria-labelledby')?.split(/\s+/).some((id) =>
      element.getRootNode().getElementById(id)?.matches('[role="tab"]'))
    const chart = element.matches('canvas,svg,[data-chart-type],[data-chart],[class*="chart" i],[role="img"]')
      || (labelledByTab && element.querySelector('canvas,svg,[role="img"]'))
    if (!chart || element.closest(`button,[aria-hidden="true"],${rowSelector}`)) return
    const caption = named ? stableCaption(accessibleName(element)) : ''
    if (!kind && /\blegend icon\b/i.test(caption)) return
    if (!kind && !labelledByTab && !/图表|趋势|变化|分布|轨迹|chart|graph|trend|plot/i.test(caption)
      && !element.matches('[class*="chart" i],canvas,svg[aria-labelledby]')) return
    const type = kind && /^[\p{L}_-]{1,32}$/u.test(kind) ? kind : element.localName
    facets.add(`chart:${type}${caption ? ` · ${caption}` : ''}`)
  }

  // Capture the active values of *all* controls, not just the first main tab.
  // Avoid positions, generated IDs, input contents and the names of data rows.
  function collectSignals(element, tag, role) {
    if (element.matches('dialog,[role="dialog"],[role="alertdialog"],[aria-modal="true"]')) surfaces.push(element)
    if (element.closest(rowSelector)) return
    if (role === 'tooltip' && !element.closest('[aria-hidden="true"]') && normalize(element.innerText)) {
      const title = element.getAttribute('aria-label') || element.querySelector('.arco-popover-title,[role="heading"]')?.innerText
      const trigger = element.id && Array.from(element.getRootNode().querySelectorAll('[aria-describedby]'))
        .find((el) => el.getAttribute('aria-describedby').split(/\s+/).includes(element.id))
      facets.add(`tip:${stableCaption(title || (trigger && accessibleName(trigger))) || 'tooltip'}`)
    }
    if (element.matches('[data-chart-type],[data-chart],[role="img"],[aria-labelledby]')) chartSignal(element)
    if (role === 'listbox') facets.add(`listbox:${stableCaption(element.getAttribute('aria-label')) || 'open'}`)
    const control = element.matches(controlSelector)
    const caption = () => clip(normalize(element.getAttribute('aria-label') || element.innerText || element.title), 60)
      .replace(/[⌄⌃▴▾↓↑]/g, '').trim()
    if (element.matches('details[open]')) facets.add(`open:${normalize(element.querySelector('summary')?.innerText)}`)
    if (element.matches('.collapsed,.is-collapsed,[data-state="collapsed"]')) facets.add(`collapsed:${element.getAttribute('aria-label') || tag}`)
    if (element.matches('[data-view]')) facets.add(`view:${clip(element.dataset.view, 48)}`)
    if (tag === 'output' && /^\d+\s*\/\s*\d+$/.test(normalize(element.innerText))) facets.add(`page:${normalize(element.innerText)}`)
    if (!control) return
    if (tag === 'select') {
      if (!element.form) facets.add(`choice:${normalize(element.getAttribute('aria-label'))} · ${normalize(element.selectedOptions[0]?.label)}`)
      return
    }
    if (role === 'combobox' || element.matches('[aria-haspopup="listbox"]')) {
      if (element.closest('form,[role="form"]')) return
      const choice = element.querySelector('.arco-select-view-value,[aria-selected="true"]')?.innerText || element.innerText
      facets.add(`choice:${stableCaption(element.getAttribute('aria-label'))} · ${stableCaption(choice)}`)
    }
    if (role === 'option') return
    const label = caption()
    if (!label) return
    if (element.matches('[aria-current="page"]') && /^(?:第\s*\d+\s*页|\d+|page\s+\d+)$/i.test(label)) facets.add(`page:${label}`)
    if (role === 'tab' && element.matches('[aria-selected="true"]')) {
      const rect = element.getBoundingClientRect()
      // Only a named, below-the-fold panel becoming visible counts. Pixel
      // offsets and docking an existing toolbar are not distinct views.
      if (rect.top + scrollY >= innerHeight && rect.top < innerHeight && rect.bottom > 0) facets.add(`section:${label}`)
    }
    if (element.matches('[aria-expanded="true"]')) facets.add(`expanded:${label}`)
    if (element.matches('[aria-selected="true"],[aria-pressed="true"],[aria-checked="true"]') || (element.matches('[aria-current="page"]') && !element.matches('[data-page]'))) facets.add(`selected:${label}`)
    if (element.matches('.active,.on,.selected,.is-active,.is-selected,[data-state="active"]')
      && !element.closest('aside')
      && !element.matches('[data-page]') && !element.closest('[class*="pagination" i]')) facets.add(`active:${label}`)
    // This also exposes previously unreachable branches when a control is
    // inserted without a corresponding heading or ARIA change.
    if (!element.matches('[data-page],[aria-pressed],[aria-expanded],[role="tab"]') && !/^(?:返回|back|[←‹])$/i.test(label)
      && !element.closest('[disabled],[aria-disabled="true"],[data-disabled="true"],[inert]')) {
      controls.add(`${role || tag}:${label}`)
    }
  }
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
    if (params.semantic && tag === 'input') {
      const state = inputState(element)
      if (state) facets.add(state)
    }
    if (params.semantic && (tag === 'svg' || tag === 'canvas') && isVisible(element)) chartSignal(element)
    if (SKIP_TAGS.has(tag)) return
    if (element.closest('[inert]')) return
    if (!isVisible(element)) {
      // Zero-sized layout wrappers (including a body with fixed children)
      // and display:contents hosts can still contain rendered controls.
      if (getComputedStyle(element).display !== 'none' && Number(getComputedStyle(element).opacity) !== 0) {
        if (element.shadowRoot) for (const child of element.shadowRoot.children) visit(child)
        for (const child of element.children) visit(child)
      }
      return
    }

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
    if (params.semantic) collectSignals(element, tag, role)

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

  const foreground = surfaces.at(-1)
  if (foreground) {
    const title = normalize(foreground.getAttribute('aria-label') || (foreground.hasAttribute('aria-labelledby') && accessibleName(foreground))
      || foreground.querySelector('h1,h2,h3,[role="heading"]')?.innerText || accessibleName(foreground) || 'Dialog')
    tokens.overlayLabels = [clip(title, 100)]
  }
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
    const text = normalize(panel.innerText)
    // Empty cards inside a populated dashboard are not page-level empties.
    // Require the message to account for the body of the active panel, not
    // simply the first node whose class happens to contain "empty".
    const emptyPattern = /^(?:请选择|请从.{0,12}选择|暂无.{0,10}(?:数据|信息|内容|结果|记录)|无(?:匹配)?结果|no (?:results|data)|select .{0,16} to)/i
    const content = mainHeadings.reduce((body, label) => body.startsWith(label) ? body.slice(label.length).trim() : body, text)
    const empty = visible(panel, '[class*="empty" i], [data-empty]')
      .find((el) => !el.closest('aside,nav,article,dialog,[role="dialog"],tr,[role="row"]')
        && emptyPattern.test(normalize(el.innerText)) && normalize(el.innerText) === content)
    const plainEmpty = content.length <= 100 && emptyPattern.test(content) && !visible(panel, 'article,table,section,[role="region"],[role="listitem"],canvas,svg[role="img"]').length
    const emptyLabel = clip(normalize(empty?.innerText || (plainEmpty ? content : '')), 80)
    // A docked toolbar can prepend a compact identity badge while scrolling.
    // Prefer the actual profile heading over a sticky name-only copy.
    const identities = visible(panel, '[data-compare-entity], [class*="identity" i], [class*="profile-head" i]')
    const identity = identities.find((el) => el.hasAttribute('data-compare-entity'))
      || identities.find((el) => visible(el, 'h1,h2,h3,[role="heading"]').length) || identities[0]
    const identityHeading = identity && visible(identity, 'h1,h2,h3,[role="heading"]')[0]
    const entityLabel = identityHeading ? clip(accessibleName(identityHeading), 60) : ''
    const entityKey = clip(normalize(identity?.getAttribute('data-compare-entity') ||
      normalize(identity?.innerText).match(/(?:学号|工号|编号|\bID)\s*[:：]?\s*([\w-]{4,})/i)?.[1]), 64)
    const isDetail = Boolean(entityKey || entityLabel)
    const loadError = !isDetail && !tokens.overlayLabels.length && visible(panel, '[role="alert"]')
      .some((el) => /失败|无法加载|出错|不可用|error|failed/i.test(el.innerText))
    const actions = createHasher()
    const entityTokens = [entityLabel, entityKey].filter(Boolean)
    const normalizedControls = new Set([...controls].map((control) => {
      // Remove the actual subject before replacing arbitrary numbers. A
      // numeric identifier must not remove the placeholder from every label.
      const caption = entityTokens.reduce((value, sample) => value.replaceAll(sample, ''), control)
      return stableCaption(caption).replace(/\d+/g, '#')
    }))
    const controlTokens = [...normalizedControls].sort()
    for (const value of controlTokens) actions.feed(value)
    const overlay = createHasher()
    const overlayTemplate = createHasher()
    if (foreground) {
      // Only the foreground determines modal equivalence. Different forms or
      // content under the same title are not necessarily the same dialog.
      const surface = foreground.id || stableClassTokens(foreground).join('.')
      const replaceSubject = (value) => [entityLabel, entityKey].filter(Boolean).reduce((text, sample) => text.replaceAll(sample, ''), value)
      const declaredSubject = foreground.matches('[data-person],[data-student],[data-entity],[data-compare-entity]')
      overlay.feed(surface)
      overlayTemplate.feed(surface)
      overlayTemplate.feed(replaceSubject(tokens.overlayLabels[0]))
      for (const el of visible(foreground, `${controlSelector},input,textarea,h1,h2,h3,[role="heading"],form`)) {
        const label = el.matches('input,select,textarea,form')
          ? el.getAttribute('aria-label') || el.getAttribute('name') || el.getAttribute('placeholder') || '' : accessibleName(el)
        const control = [el.localName, el.getAttribute('type'), el.getAttribute('role'), el.getAttribute('aria-expanded'),
          el.getAttribute('aria-pressed'), el.getAttribute('aria-selected'), el.getAttribute('aria-checked'),
          el.matches('input') ? inputState(el) : ''].join(':')
        overlay.feed(`${control}:${clip(label, 80)}`)
        overlayTemplate.feed(`${control}:${clip(replaceSubject(label), 80)}`)
      }
      if (!foreground.querySelector('form,input,textarea')) {
        const body = normalize(foreground.innerText).slice(0, 1000)
        overlay.feed(body)
        if (!declaredSubject) overlayTemplate.feed(replaceSubject(body))
      }
    }
    return { activeTab, mainHeadings, emptyLabel: isDetail ? '' : emptyLabel, entityLabel, entityKey, isDetail, loadError,
      facets: [...facets].sort(), controlKey: actions.hex(), controlTokens,
      ...(foreground ? { overlayKey: overlay.hex(), overlayTemplateKey: overlayTemplate.hex() } : {}) }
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
