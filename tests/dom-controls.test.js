import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import test, { after } from 'node:test'
import { chromium } from 'playwright-core'
import { captureExplorationState, collectExplorationActions } from '../lib/core/inpage.js'

const hasChrome = [process.env.CHROME_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable'].some((path) => path && existsSync(path))
let browser
after(async () => { await browser?.close() })

function fixture(name, html, check) {
  test(name, { skip: !hasChrome && 'Google Chrome not found', timeout: 25000 }, async (t) => {
    browser ??= await chromium.launch({ channel: 'chrome' })
    const page = await browser.newPage({ viewport: { width: 800, height: 600 }, offline: true })
    t.after(() => page.close())
    page.setDefaultTimeout(2500)
    await page.setContent(`<!doctype html><meta charset="utf-8">${html}`)
    const scan = (options = {}) => page.evaluate(collectExplorationActions,
      { navigationOnly: true, maxActions: 100, scanScroll: true, ...options })
    const state = async () => (await page.evaluate(captureExplorationState, { semantic: true })).semantic
    const replay = async (action) => {
      assert.ok(action, 'expected a replayable candidate')
      const { actions } = await scan({ onlySelector: action.selector, scanScroll: false })
      assert.ok(actions.some((other) => ['selector', 'type', 'label', 'key', 'value'].every((key) => action[key] === other[key])))
      const target = page.locator(action.selector)
      if (action.type === 'press') await target.press(action.key)
      else if (action.type === 'fill') await target.fill(action.value)
      else if (action.type === 'hover') await target.hover()
      else if (action.type === 'select') await target.selectOption({ value: action.value })
      else await target.click()
    }
    await check({ page, scan, state, replay })
  })
}

fixture('hidden and associated period radios combine with selected tabs without duplicate input clicks', `
  <main><h1>分析</h1><section>
    <div role="tablist"><button role="tab" aria-selected="true">趋势</button><button role="tab">分布</button></div>
    <div role="radiogroup" aria-label="周期">
      <label id="week"><input name="range" type="radio" style="opacity:0;width:1px">本周</label>
      <label for="month" id="month-label">本月</label><input type="radio" id="month" name="range" checked>
      <label><input type="radio" name="range" disabled>不可用</label>
    </div>
  </section></main>`, async ({ scan, state, replay }) => {
  const first = (await scan()).actions
  const radio = first.filter((action) => action.role === 'radio')
  assert.deepEqual(radio.map((el) => el.selector), ['#week'])
  assert.ok(radio[0].context.includes('趋势'))
  assert.ok(first.find((a) => a.role === 'tab').context.includes('radio:本月'))
  await replay(radio[0])
  assert.ok((await state()).facets.some((facet) => facet.includes('本周')))
  const second = (await scan()).actions
  assert.ok(second.find((a) => a.role === 'tab').context.includes('radio:本周'))
  await replay(second.find((a) => a.selector === '#month-label'))
  assert.ok((await state()).facets.some((facet) => facet.includes('本月')))
})

fixture('linked listbox options, native filter selects and search use safe replay values', `
  <main><h1>概览</h1>
    <select aria-label="排序"><option value="recent">最近</option><option value="previous">较早</option>
      <option value="delete">删除</option><option value="skip" disabled>跳过</option></select>
    <div role="combobox" tabindex="0" aria-label="分组维度" aria-haspopup="listbox" aria-expanded="false" aria-controls="choices"
      onclick="this.setAttribute('aria-expanded','true'); choices.hidden=false"><span class="arco-select-view-value">甲</span></div>
    <input id="term" type="search" placeholder="搜索">
    <label>筛选<input id="other" role="searchbox"></label>
  </main>
  <div id="choices" role="listbox" hidden><div><div role="option" aria-selected="true">甲</div>
    <div id="pick" role="option" aria-selected="false" onclick="document.querySelector('[role=combobox]').innerText='乙'; choices.hidden=true">乙</div>
    <div role="option" aria-disabled="true">丙</div><div role="option">导出</div></div></div>
  <div role="listbox"><div role="option">未关联</div></div>`, async ({ page, scan, state, replay }) => {
  const first = (await scan()).actions
  assert.deepEqual(first.filter((a) => a.type === 'select').map((a) => a.value), ['previous'])
  await replay(first.find((a) => a.type === 'select'))
  assert.ok((await state()).facets.some((f) => f.includes('较早')))
  await replay(first.find((a) => a.role === 'combobox'))
  const options = (await scan()).actions.filter((a) => a.role === 'option')
  assert.deepEqual(options.map((a) => a.selector), ['#pick'])
  await replay(options[0])
  assert.ok((await state()).facets.some((f) => f.includes('分组维度') && f.includes('乙')))
  assert.deepEqual(first.filter((a) => a.type === 'fill').map((a) => a.value), ['dsh-no-match-7q9', 'dsh-no-match-7q9'])
  await replay(first.find((a) => a.selector === '#term'))
  assert.equal(await page.locator('#term').inputValue(), 'dsh-no-match-7q9')
  assert.ok(!(await scan()).actions.some((a) => a.selector === '#term'))
  assert.ok((await state()).facets.includes('search:filled'))
})

fixture('meaningful hover and keyboard gestures survive selector revalidation, decoration does not', `
  <button id="help" aria-label="查看图表说明" aria-describedby="tip" onmouseenter="tip.hidden=false">?</button>
  <div id="tip" role="tooltip" hidden>指标说明</div>
  <div role="button" tabindex="0" id="show" onkeydown="this.setAttribute('aria-expanded','true')">展开列表</div>
  <div role="button" tabindex="0" id="unsafe">删除记录</div>
  <span role="presentation" id="decoration" data-tooltip="none">★</span>`, async ({ scan, state, replay }) => {
  const { actions } = await scan()
  assert.deepEqual(actions.filter((a) => a.type === 'press').map((a) => a.key), ['Enter', 'Space'])
  assert.ok(!actions.some((a) => a.selector === '#unsafe' || a.selector === '#decoration'))
  assert.ok(!(await state()).facets.some((f) => f.startsWith('tip:')))
  await replay(actions.find((a) => a.type === 'hover'))
  assert.ok((await state()).facets.some((f) => f.startsWith('tip:')))
  await replay(actions.find((a) => a.key === 'Space'))
  assert.ok((await state()).facets.includes('expanded:展开列表'))
})

fixture('policy excludes sensitive reads, mutations, disabled ancestors, arbitrary forms and unrelated inputs', `
  <button id="private-fixture" aria-haspopup="dialog">查看电话</button>
  <button aria-haspopup="dialog">宿舍</button><button aria-haspopup="dialog">紧急联系人</button>
  <button aria-label="查看说明">手机</button><button aria-label="查看说明">导出</button>
  <button>导出个体档案</button><button title="删除">查看记录</button>
  <article aria-disabled="true"><button aria-label="查看说明">查看帮助</button></article>
  <form id="draft"><select aria-label="周期"><option>本周</option><option>本月</option></select>
    <input type="search"><input id="external" name="range" type="radio"></form>
  <label for="external">本月</label><input type="search" form="draft">
  <input type="password" role="searchbox"><input type="search" value="fixture-value">
  <input type="search" readonly><input type="search" role="combobox" aria-label="筛选" value="fixture-value">
  <input aria-label="搜索" type="text"><button type="submit">查看详情</button>
  <div role="combobox" aria-controls="bound" aria-label="导出筛选" aria-expanded="true">甲</div>
  <div id="bound" role="listbox" aria-label="筛选"><div role="option">乙</div></div>
  ${'<button disabled>查看跳过</button>'.repeat(20)}`, async ({ scan, state }) => {
  const result = await scan()
  assert.deepEqual(result.actions, [])
  for (const reason of ['sensitive', 'mutation', 'disabled', 'form']) assert.ok(result.rejected[reason] > 0, reason)
  assert.ok(result.rejectedSamples.length <= 12)
  assert.doesNotMatch(JSON.stringify(result.rejectedSamples), /fixture|电话|宿舍|紧急联系人|导出|查看/)
  assert.doesNotMatch(JSON.stringify(await state()), /fixture-value/)
})

fixture('window, nested and shadow scrollports report both axes, decorative surfaces are ignored', `
  <style>body{height:1200px;width:1000px}.pane{width:130px;height:70px;overflow:auto}</style>
  <div class="pane" id="x"><div style="width:300px">横向</div></div>
  <div class="pane" id="decor" role="img"><div style="height:200px"></div></div>
  <div class="pane" id="outer"><div style="height:250px"><div class="pane" id="inner"><div style="height:160px">纵向</div></div></div></div>
  <div id="host"></div>
  <script>host.attachShadow({mode:'open'}).innerHTML='<div id="both" style="width:150px;height:80px;overflow:auto"><div style="width:310px;height:210px">双轴</div></div>'</script>`,
async ({ page, scan }) => {
  const { scrollTargets, scrollTargetCount } = await scan()
  assert.equal(scrollTargetCount, 5)
  assert.deepEqual(scrollTargets.map((el) => el.selector), ['html', '#x', '#outer', '#inner', '#host >> css=#both'])
  assert.equal(scrollTargets[1].max, 0)
  assert.ok(scrollTargets[1].maxLeft > 0)
  for (const target of scrollTargets) {
    assert.ok(target.height && target.width && (target.max || target.maxLeft))
    assert.equal(await page.locator(target.selector).count(), 1)
  }
  await page.evaluate(() => { document.body.insertAdjacentHTML('beforeend', '<div class="pane"><div style="height:130px">更多</div></div>'.repeat(70)) })
  const capped = await scan()
  assert.equal(capped.scrollTargets.length, 64)
  assert.equal(capped.scrollTargetCount, 75)
})

fixture('an offscreen shadow filter inside a scroller can be replayed, an occluded one cannot', `
  <div id="viewport" style="height:90px;overflow:auto"><div style="height:200px"></div><div id="panel"></div></div>
  <div style="overflow:clip;height:40px"><div style="height:60px"></div><button id="clipped">查看不可达</button></div>
  <div style="height:60px;position:relative"><button id="hidden">查看被遮挡</button><div style="position:absolute;inset:0"></div></div>
  <script>panel.attachShadow({mode:'open'}).innerHTML='<select aria-label="维度"><option>A</option><option>B</option></select>'</script>`,
async ({ page, scan, replay }) => {
  const { actions, rejected } = await scan()
  assert.equal(rejected.occluded, 2)
  assert.equal(actions.length, 1)
  assert.equal(actions[0].offscreen, true)
  assert.match(actions[0].selector, /#panel >> css=/)
  await replay(actions[0])
  assert.equal(await page.locator('select').inputValue(), 'B')
})

fixture('a local empty card is not a page empty, samples merge but new controls and chart types still distinguish details', `
  <main><h1>分析</h1><article class="factor-empty">暂无足够信息</article>
    <div id="identity" data-compare-entity="sample-a"><h2>样例甲</h2></div>
    <button id="records">查看样例甲工作记录3条</button>
    <aside><button class="student" aria-pressed="true">样例甲</button></aside>
    <canvas data-chart-type="bars" aria-label="轨迹"></canvas></main>`, async ({ page, state }) => {
  const first = await state()
  await page.evaluate(() => {
    document.querySelector('h2').innerText = '样例乙'
    document.querySelector('#identity').dataset.compareEntity = 'sample-b'
    document.querySelector('#records').innerText = '查看样例乙工作记录16条'
    document.querySelector('aside button').innerText = '样例乙'
  })
  const second = await state()
  assert.equal(first.controlKey, second.controlKey)
  assert.deepEqual(first.facets, second.facets)
  await page.evaluate(() => { document.querySelector('main').insertAdjacentHTML('beforeend', '<button>查看报告</button>') })
  assert.notEqual((await state()).controlKey, first.controlKey)
  await page.locator('canvas').evaluate((el) => { el.dataset.chartType = 'lines' })
  assert.notDeepEqual((await state()).facets, second.facets)
  await page.locator('#identity').evaluate((el) => el.remove())
  assert.equal((await state()).emptyLabel, '')
  await page.setContent('<main><div class="empty">请选择对象</div></main>')
  assert.equal((await state()).emptyLabel, '请选择对象')
})

fixture('a sticky identity badge and decorative legend do not split the same profile', `
  <main><section class="identity"><h3>样例甲</h3><span>编号: TEST-101</span></section>
    <h3>趋势</h3><canvas data-chart-type="bars" aria-label="趋势图表"></canvas></main>`,
async ({ page, state }) => {
  const before = await state()
  await page.evaluate(() => document.querySelector('main').insertAdjacentHTML('afterbegin',
    '<div class="sticky-identity">样例甲</div><svg class="recharts-surface" aria-label="图表 legend icon"></svg>'))
  const after = await state()
  assert.equal(after.isDetail, true)
  assert.equal(after.entityKey, 'TEST-101')
  assert.deepEqual(after, before)
})
