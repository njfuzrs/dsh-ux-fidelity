import assert from 'node:assert/strict'
import test from 'node:test'

import { renderReport } from '../lib/report/report.js'

function baseResult(overrides = {}) {
  const side = {
    requestedUrl: 'file:///fixtures/design.html',
    finalUrl: 'file:///fixtures/design.html',
    title: '样例',
    selector: null,
    mode: 'viewport',
    viewport: { width: 480, height: 320 },
    documentSize: { width: 480, height: 320 },
    imageSize: { width: 480, height: 320 },
    selectorRect: null,
    captureOrigin: { x: 0, y: 0 },
    screenshot: 'design.png',
    issues: {},
  }
  return {
    version: 1,
    generatedAt: '2026-12-15T00:00:00.000Z',
    summary: 'summary',
    warnings: [],
    capture: {
      viewport: { width: 480, height: 320 },
      deviceScaleFactor: 1,
      locale: 'zh-CN',
      colorScheme: 'light',
      browserChannel: 'chrome',
      threshold: 16,
      cellSize: 24,
    },
    design: side,
    app: { ...side, requestedUrl: 'file:///fixtures/app.html', screenshot: 'app.png' },
    diff: {
      changedPixels: 0,
      totalPixels: 153600,
      differencePercent: 0,
      dimensionsMatch: true,
      designImageSize: { width: 480, height: 320 },
      appImageSize: { width: 480, height: 320 },
      regionCount: 0,
      shownRegionCount: 0,
    },
    regions: [],
    styleFindings: [],
    styleFindingCount: 0,
    ...overrides,
  }
}

test('renderReport escapes user-controlled text and renders empty state', () => {
  const html = renderReport(baseResult({
    summary: 'summary <script>alert(1)</script>',
    warnings: ['warn & <b>bold</b>'],
    design: {
      ...baseResult().design,
      title: 'Design <img src=x onerror=alert(1)>',
    },
  }))

  assert.match(html, /^<!doctype html>/)
  assert.equal(html.includes('<script>alert(1)</script>'), false)
  assert.equal(html.includes('<b>bold</b>'), false)
  assert.equal(html.includes('<img src=x onerror=alert(1)>'), false)
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'))
  assert.ok(html.includes('warn &amp; &lt;b&gt;bold&lt;/b&gt;'))
  assert.ok(html.includes('未发现超过阈值的像素差异'))
})

test('renderReport renders regions and style findings', () => {
  const html = renderReport(baseResult({
    summary: '发现 1 个差异区域',
    regions: [
      {
        id: 'R1',
        bbox: { x: 24, y: 24, width: 160, height: 96 },
        changedPixels: 1234,
        score: 12.5,
        designCandidates: [
          {
            tag: 'div',
            selector: 'body > div.swatch',
            text: '',
            role: '',
            ariaLabel: '',
            inShadow: false,
            styles: { backgroundColor: 'rgb(37, 99, 235)' },
          },
        ],
        appCandidates: [
          {
            tag: 'div',
            selector: 'body > div.swatch',
            text: '',
            role: '',
            ariaLabel: '',
            inShadow: false,
            styles: { backgroundColor: 'rgb(245, 158, 11)' },
          },
        ],
        candidateStyleDiff: [
          { property: 'backgroundColor', design: 'rgb(37, 99, 235)', app: 'rgb(245, 158, 11)' },
        ],
      },
    ],
    styleFindings: [
      {
        text: '样例标题',
        design: { selector: 'h1', tag: 'h1', role: '', rect: { x: 24, y: 24, width: 96, height: 29 } },
        app: { selector: 'h1', tag: 'h1', role: '', rect: { x: 24, y: 24, width: 96, height: 29 } },
        styleDiffs: [{ property: 'color', design: 'rgb(67, 56, 202)', app: 'rgb(180, 35, 24)' }],
        geometry: { x: 0, y: 0, width: 0, height: 0 },
      },
    ],
    styleFindingCount: 1,
  }))

  assert.ok(html.includes('R1'))
  assert.ok(html.includes('body &gt; div.swatch'))
  assert.ok(html.includes('样例标题'))
  assert.ok(html.includes('rgb(67, 56, 202)'))
  assert.ok(html.includes('rgb(180, 35, 24)'))
})
