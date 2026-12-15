/**
 * Self-contained HTML report. Screenshots and the diff image sit beside the
 * report and are referenced with relative paths.
 */

const STYLE_PRIORITY = [
  'color',
  'backgroundColor',
  'borderTopWidth',
  'borderTopStyle',
  'borderTopColor',
  'borderRightWidth',
  'borderRightColor',
  'borderBottomWidth',
  'borderBottomColor',
  'borderLeftWidth',
  'borderLeftColor',
  'borderTopLeftRadius',
  'borderTopRightRadius',
  'borderBottomLeftRadius',
  'borderBottomRightRadius',
  'fontFamily',
  'fontSize',
  'fontWeight',
  'lineHeight',
  'letterSpacing',
  'textAlign',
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
]

/**
 * @param {object} result
 */
export function renderReport(result) {
  const warnings = result.warnings || []
  const regionCards = (result.regions || []).map(renderRegion).join('\n')
  const warningBlock = warnings.length > 0
    ? `<section class="warnings"><h2>先核对这些问题</h2><ul>${warnings.map((warning) => `<li>${esc(warning)}</li>`).join('')}</ul></section>`
    : ''
  const regionSection = result.regions?.length > 0
    ? `<section class="regions"><div class="section-head"><div><h2>差异区域</h2><p>按差异能量从高到低排列。区域来自像素网格聚类，边界为粗粒度位置。</p></div><span class="count">${result.diff.regionCount} 个区域</span></div>${regionCards}</section>`
    : `<section class="empty"><h2>未发现超过阈值的像素差异</h2><p>这只能说明当前视口和当前状态下，没有检测到明显的像素颜色差异；不能证明所有状态、数据量和响应式尺寸都与设计稿一致。</p></section>`
  const styleFindingSection = renderStyleFindings(result.styleFindings || [], result.styleFindingCount || 0)

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>设计还原度检查 · ${esc(stateLabel(result))}</title>
  <style>
    :root {
      color-scheme: light;
      --bg: #f4f5f9;
      --panel: #ffffff;
      --ink: #182033;
      --muted: #667085;
      --line: #e3e7f0;
      --accent: #5058d8;
      --accent-soft: #eef0ff;
      --danger: #c4324f;
      --danger-soft: #fff0f3;
      --warn: #93610b;
      --warn-soft: #fff7e6;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: var(--bg);
      color: var(--ink);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
      line-height: 1.55;
    }
    main { max-width: 1640px; margin: 0 auto; padding: 32px 28px 64px; }
    .eyebrow { margin: 0 0 8px; color: var(--accent); font-size: 12px; font-weight: 700; letter-spacing: .16em; text-transform: uppercase; }
    h1 { margin: 0; font-size: 30px; letter-spacing: -.02em; }
    .lead { max-width: 980px; margin: 10px 0 0; color: var(--muted); }
    .meta-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin-top: 24px; }
    .meta-card { padding: 16px 18px; border: 1px solid var(--line); border-radius: 12px; background: var(--panel); }
    .meta-card .label { display: block; margin-bottom: 6px; color: var(--muted); font-size: 12px; }
    .meta-card .value { display: block; overflow-wrap: anywhere; font-size: 16px; font-weight: 650; }
    .meta-card .sub { display: block; margin-top: 4px; color: var(--muted); font-size: 12px; }
    .warnings { margin-top: 18px; padding: 16px 18px; border: 1px solid #f2d391; border-radius: 12px; background: var(--warn-soft); }
    .warnings h2 { margin: 0 0 8px; color: var(--warn); font-size: 15px; }
    .warnings ul { margin: 0; padding-left: 20px; color: #6e4b0c; font-size: 13px; }
    section { margin-top: 28px; }
    .section-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; margin-bottom: 12px; }
    h2 { margin: 0; font-size: 20px; letter-spacing: -.01em; }
    .section-head p { margin: 4px 0 0; color: var(--muted); font-size: 13px; }
    .count { color: var(--muted); font-size: 13px; white-space: nowrap; }
    .shots { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
    figure { min-width: 0; margin: 0; padding: 12px; border: 1px solid var(--line); border-radius: 12px; background: var(--panel); }
    figure img { display: block; width: 100%; height: auto; border: 1px solid var(--line); border-radius: 6px; background: #fff; }
    figcaption { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin-bottom: 10px; }
    figcaption strong { font-size: 14px; }
    figcaption strong { flex: 0 0 auto; white-space: nowrap; }
    figcaption span { flex: 1 1 auto; min-width: 0; overflow: hidden; color: var(--muted); font-size: 12px; text-align: right; text-overflow: ellipsis; white-space: nowrap; }
    .note { margin: 10px 0 0; color: var(--muted); font-size: 12px; }
    .region-card { margin-top: 14px; padding: 18px; border: 1px solid var(--line); border-radius: 12px; background: var(--panel); }
    .region-head { display: flex; align-items: baseline; flex-wrap: wrap; gap: 10px 18px; }
    .region-head h3 { margin: 0; font-size: 17px; }
    .region-head .metric { color: var(--muted); font-size: 12px; }
    .region-head .metric strong { color: var(--ink); }
    .candidate-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-top: 14px; }
    .side-box { min-width: 0; padding: 14px; border-radius: 9px; background: #fafbff; border: 1px solid #ebeff8; }
    .side-box h4 { margin: 0 0 10px; color: var(--muted); font-size: 12px; font-weight: 650; }
    .candidate { padding: 10px 0; border-top: 1px dashed #dde3ef; }
    .candidate:first-of-type { border-top: 0; padding-top: 0; }
    .candidate .topline { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
    .tag { display: inline-block; padding: 1px 6px; border-radius: 5px; background: var(--accent-soft); color: var(--accent); font-size: 11px; font-weight: 700; }
    code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12px; }
    .candidate .selector { overflow-wrap: anywhere; color: #344054; }
    .candidate .text { margin: 6px 0 0; color: var(--muted); font-size: 12px; overflow-wrap: anywhere; }
    details { margin-top: 8px; }
    summary { cursor: pointer; color: var(--accent); font-size: 12px; }
    .style-table { width: 100%; margin-top: 8px; border-collapse: collapse; table-layout: fixed; }
    .style-table th, .style-table td { padding: 6px 8px; border-top: 1px solid #e8ecf5; vertical-align: top; text-align: left; font-size: 11px; overflow-wrap: anywhere; }
    .style-table th { width: 28%; color: var(--muted); font-weight: 600; }
    .style-table th:first-child { width: 28%; }
    .diff-block { margin-top: 14px; padding: 14px; border-radius: 9px; background: var(--danger-soft); border: 1px solid #f7cdd8; }
    .diff-block h4 { margin: 0 0 4px; color: var(--danger); font-size: 13px; }
    .diff-block .note { margin: 0 0 8px; color: #8a4657; }
    .diff-table { width: 100%; border-collapse: collapse; table-layout: fixed; }
    .diff-table th, .diff-table td { padding: 6px 8px; border-top: 1px solid #f0d4db; text-align: left; vertical-align: top; font-size: 11px; overflow-wrap: anywhere; }
    .diff-table th { color: #8a4657; font-weight: 600; }
    .empty { padding: 26px; border: 1px solid #cde6d5; border-radius: 12px; background: #f2fbf5; }
    .empty h2 { color: #1d6b3e; }
    .empty p { margin: 8px 0 0; color: #37684d; }
    .match-list { display: grid; gap: 14px; }
    .match-card { padding: 18px; border: 1px solid var(--line); border-radius: 12px; background: var(--panel); }
    .match-head { display: flex; align-items: baseline; justify-content: space-between; flex-wrap: wrap; gap: 8px 16px; }
    .match-head h3 { margin: 0; font-size: 17px; }
    .match-head .metric { color: var(--muted); font-size: 12px; }
    .match-pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-top: 10px; }
    .match-pair .side-box { padding: 10px 12px; }
    .match-pair h4 { margin-bottom: 6px; }
    .match-pair code { overflow-wrap: anywhere; }
    .match-card .diff-block { margin-top: 12px; }
    .box-line { margin: 10px 0 0; color: var(--muted); font-size: 12px; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; overflow-wrap: anywhere; }
    .capture-details { margin-top: 18px; padding: 14px 16px; border: 1px solid var(--line); border-radius: 12px; background: var(--panel); }
    .capture-details h2 { font-size: 15px; }
    .capture-row { margin-top: 10px; }
    .capture-row strong { display: block; margin-bottom: 3px; font-size: 12px; }
    .capture-row code, .capture-row p { color: var(--muted); overflow-wrap: anywhere; }
    .capture-row p { margin: 3px 0; font-size: 12px; }
    footer { margin-top: 28px; color: var(--muted); font-size: 12px; }
    @media (max-width: 1100px) {
      .meta-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .shots { grid-template-columns: 1fr; }
    }
    @media (max-width: 760px) {
      main { padding: 22px 14px 40px; }
      h1 { font-size: 24px; }
      .meta-grid, .candidate-grid { grid-template-columns: 1fr; }
      .match-pair { grid-template-columns: 1fr; }
      .section-head { align-items: flex-start; flex-direction: column; }
    }
  </style>
</head>
<body>
<main>
  <p class="eyebrow">Design fidelity</p>
  <h1>设计还原度检查</h1>
  <p class="lead">${esc(result.summary || '')}</p>

  <div class="meta-grid">
    <div class="meta-card">
      <span class="label">差异像素</span>
      <span class="value">${formatNumber(result.diff.changedPixels)} / ${formatNumber(result.diff.totalPixels)}</span>
      <span class="sub">${result.diff.differencePercent}% of compared pixels</span>
    </div>
    <div class="meta-card">
      <span class="label">差异区域</span>
      <span class="value">${result.diff.regionCount} 个</span>
      <span class="sub">报告展示前 ${result.diff.shownRegionCount} 个</span>
    </div>
    <div class="meta-card">
      <span class="label">截图条件</span>
      <span class="value">${result.capture.viewport.width} × ${result.capture.viewport.height}</span>
      <span class="sub">${esc(result.capture.locale)} · ${esc(result.capture.colorScheme)} · DPR 1</span>
    </div>
    <div class="meta-card">
      <span class="label">像素差异阈值</span>
      <span class="value">RGB Δ &gt; ${result.capture.threshold}</span>
      <span class="sub">单通道最大差值；更小的差异不在本次统计内</span>
    </div>
  </div>

  ${warningBlock}

  <section>
    <div class="section-head">
      <div>
        <h2>截图对比</h2>
        <p>差异图中的橙色/红色像素表示超过阈值；灰色是被弱化的实现截图。</p>
      </div>
    </div>
    <div class="shots">
      <figure>
        <figcaption><strong>设计稿</strong><span>${esc(result.design.title || result.design.requestedUrl)}</span></figcaption>
        <a href="./design.png"><img src="./design.png" alt="设计稿截图"></a>
        <p class="note">${sideNote(result.design)}</p>
      </figure>
      <figure>
        <figcaption><strong>实现</strong><span>${esc(result.app.title || result.app.requestedUrl)}</span></figcaption>
        <a href="./app.png"><img src="./app.png" alt="实现截图"></a>
        <p class="note">${sideNote(result.app)}</p>
      </figure>
      <figure>
        <figcaption><strong>差异</strong><span>changed pixels</span></figcaption>
        <a href="./diff.png"><img src="./diff.png" alt="差异图"></a>
        <p class="note">颜色越偏红，通道差值越大。点击图片可查看原尺寸。</p>
      </figure>
    </div>
  </section>

  ${styleFindingSection}

  ${regionSection}

  <section class="capture-details">
    <h2>采集信息</h2>
    ${renderCaptureRow('设计稿', result.design, result.diff.designImageSize)}
    ${renderCaptureRow('实现', result.app, result.diff.appImageSize)}
    <p class="note">环境：${esc(result.capture.browserChannel)} · 浏览器视口 ${result.capture.viewport.width}×${result.capture.viewport.height} · locale ${esc(result.capture.locale)} · prefers-color-scheme ${esc(result.capture.colorScheme)}. 工具不登录、不启动服务，也不会修改被检查页面。若页面依赖登录态或特定数据，请先保证两边处于同一状态。</p>
  </section>

  <footer>
    Generated by @local/design-fidelity ${esc(result.version ? `v${result.version}` : '')} · ${esc(formatDate(result.generatedAt))}
  </footer>
</main>
</body>
</html>`
}

function renderRegion(region, index) {
  const designCandidate = region.designCandidates?.[0] || null
  const appCandidate = region.appCandidates?.[0] || null
  return `<article class="region-card">
    <div class="region-head">
      <h3>${esc(region.id)}</h3>
      <span class="metric"><strong>${formatNumber(region.changedPixels)}</strong> changed px</span>
      <span class="metric">bbox <strong>${region.bbox.x}, ${region.bbox.y}</strong> · ${region.bbox.width}×${region.bbox.height}</span>
      <span class="metric">score <strong>${region.score}</strong></span>
    </div>
    <div class="candidate-grid">
      <div class="side-box">
        <h4>设计稿候选元素</h4>
        ${designCandidate ? renderCandidate(designCandidate) : '<p class="note">没有找到覆盖这个区域的可见元素。</p>'}
      </div>
      <div class="side-box">
        <h4>实现候选元素</h4>
        ${appCandidate ? renderCandidate(appCandidate) : '<p class="note">没有找到覆盖这个区域的可见元素。</p>'}
      </div>
    </div>
    ${renderStyleDiff(region.candidateStyleDiff)}
  </article>`
}

function renderStyleFindings(findings, totalCount) {
  if (!Array.isArray(findings) || findings.length === 0) return ''
  const cards = findings.map((finding) => {
    const differences = finding.styleDiffs.map((item) => `<tr><td><code>${esc(item.property)}</code></td><td><code>${esc(displayValue(item.design))}</code></td><td><code>${esc(displayValue(item.app))}</code></td></tr>`).join('')
    const geometry = finding.geometry
      ? `<p class="box-line">box: design ${finding.design.rect.x},${finding.design.rect.y} ${finding.design.rect.width}×${finding.design.rect.height} → app ${finding.app.rect.x},${finding.app.rect.y} ${finding.app.rect.width}×${finding.app.rect.height} · delta x ${signed(finding.geometry.x)} / y ${signed(finding.geometry.y)} / w ${signed(finding.geometry.width)} / h ${signed(finding.geometry.height)}</p>`
      : ''
    return `<article class="match-card">
      <div class="match-head">
        <h3>“${esc(finding.text)}”</h3>
        <span class="metric">${finding.styleDiffs.length} 项计算样式不同</span>
      </div>
      <div class="match-pair">
        <div class="side-box">
          <h4>设计稿</h4>
          <code>${esc(finding.design.selector)}</code>
          ${finding.design.role ? `<span class="metric"> · role=${esc(finding.design.role)}</span>` : ''}
        </div>
        <div class="side-box">
          <h4>实现</h4>
          <code>${esc(finding.app.selector)}</code>
          ${finding.app.role ? `<span class="metric"> · role=${esc(finding.app.role)}</span>` : ''}
        </div>
      </div>
      <div class="diff-block">
        <h4>计算样式差异</h4>
        <table class="diff-table">
          <thead><tr><th>属性</th><th>设计稿</th><th>实现</th></tr></thead>
          <tbody>${differences}</tbody>
        </table>
      </div>
      ${geometry}
    </article>`
  }).join('\n')
  const more = totalCount > findings.length ? `，当前展示前 ${findings.length} 处` : ''
  return `<section class="style-findings">
    <div class="section-head">
      <div>
        <h2>同名元素的精确样式差异</h2>
        <p>这些元素在两边有相同的唯一可见文本，因此按浏览器计算样式直接对比；不受像素差异阈值影响。位置数据以截图左上角为原点。共 ${totalCount} 处${more}。</p>
      </div>
    </div>
    <div class="match-list">${cards}</div>
  </section>`
}

function signed(value) {
  const number = Number(value || 0)
  return number > 0 ? `+${number}` : String(number)
}

function renderCandidate(candidate) {
  const meta = [
    candidate.role ? `role=${candidate.role}` : '',
    candidate.ariaLabel ? `aria-label=${candidate.ariaLabel}` : '',
    candidate.inShadow ? 'shadow DOM' : '',
  ].filter(Boolean).join(' · ')
  const styles = STYLE_PRIORITY
    .filter((key) => candidate.styles?.[key] !== undefined)
    .map((key) => `<tr><th>${esc(key)}</th><td><code>${esc(candidate.styles[key])}</code></td></tr>`)
    .join('')
  return `<div class="candidate">
    <div class="topline"><span class="tag">${esc(candidate.tag)}</span><code class="selector">${esc(candidate.selector)}</code></div>
    ${candidate.text ? `<p class="text">${esc(candidate.text)}</p>` : ''}
    ${meta ? `<p class="text">${esc(meta)}</p>` : ''}
    <details>
      <summary>查看计算样式</summary>
      <table class="style-table"><tbody>${styles || '<tr><td>无样式数据</td></tr>'}</tbody></table>
    </details>
  </div>`
}

function renderStyleDiff(differences) {
  if (!differences || differences.length === 0) return ''
  return `<div class="diff-block">
    <h4>同区域候选元素的样式差异</h4>
    <p class="note">两边按区域中心或重叠面积选出的最深可见元素，可能不是同一语义组件；以下差异只作为定位线索，不等同于已确认缺陷。</p>
    <table class="diff-table">
      <thead><tr><th>属性</th><th>设计稿</th><th>实现</th></tr></thead>
      <tbody>${differences.map((item) => `<tr><td><code>${esc(item.property)}</code></td><td><code>${esc(displayValue(item.design))}</code></td><td><code>${esc(displayValue(item.app))}</code></td></tr>`).join('')}</tbody>
    </table>
  </div>`
}

function renderCaptureRow(label, side, imageSize) {
  const issueParts = []
  if (side.issues?.failedRequestCount) issueParts.push(`${side.issues.failedRequestCount} 个 4xx/5xx 响应`)
  if (side.issues?.requestFailureCount) issueParts.push(`${side.issues.requestFailureCount} 个请求失败`)
  if (side.issues?.consoleErrorCount) issueParts.push(`${side.issues.consoleErrorCount} 条 console error`)
  if (side.issues?.pageErrorCount) issueParts.push(`${side.issues.pageErrorCount} 个未捕获异常`)
  const issueText = issueParts.length > 0 ? issueParts.join('，') : '未记录到请求或脚本错误'
  return `<div class="capture-row">
    <strong>${esc(label)}</strong>
    <p><code>${esc(side.requestedUrl)}</code>${side.selector ? ` · selector <code>${esc(side.selector)}</code>` : ' · viewport capture'}</p>
    <p>标题：${esc(side.title || '—')} · 截图 ${imageSize.width}×${imageSize.height} · 文档 ${side.documentSize.width}×${side.documentSize.height} · ${esc(issueText)}</p>
  </div>`
}

function sideNote(side) {
  const mode = side.mode === 'element' ? `selector ${esc(side.selector)}` : '视口截图'
  return `${mode} · ${side.imageSize.width}×${side.imageSize.height}`
}

function stateLabel(result) {
  const title = result.app?.title
  return title ? `${title} vs ${result.design?.title || 'design'}` : 'design vs implementation'
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString('en-US')
}

function formatDate(value) {
  if (!value) return '—'
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toLocaleString('zh-CN', { hour12: false })
}

function displayValue(value) {
  if (value === null || value === undefined) return '—'
  return String(value)
}

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character])
}
