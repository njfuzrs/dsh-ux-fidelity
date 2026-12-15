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
