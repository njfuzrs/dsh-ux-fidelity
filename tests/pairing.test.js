import assert from 'node:assert/strict'
import test from 'node:test'

import { explainPairCandidates, pairExploredStates } from '../lib/pairing/pairing.js'
import { assistPairing, createModelPairer, listPairModels } from '../lib/pairing/model-pairing.js'

function state(id, name, options = {}) {
  const entry = id === 'S0'
  return {
    id, name, entry, title: '应用', depth: entry ? 0 : 1, parentStateId: entry ? '' : 'S0',
    headings: [name], overlayLabels: [], pathSummary: entry ? [] : [name],
    screenshot: `${id}.png`, replayable: true, ...options,
  }
}

function side(states, status = 'done') {
  return { status, states }
}

function byPairId(pairs, id) {
  const pair = pairs.find((entry) => entry.id === id)
  assert.ok(pair, `missing pair ${id}`)
  return pair
}

test('keeps the startup reminder and pairs the uncovered overview with the implementation entry', () => {
  const overview = { activeTab: '整体分析', mainHeadings: ['关注总览'] }
  const alice = { activeTab: '个体分析', mainHeadings: ['个体分析'], entityLabel: '测试甲' }
  const bob = { ...alice, entityLabel: '测试乙' }
  const design = side([
    state('S0', '新增关注提醒', { isOverlay: true, overlayLabels: ['新增关注提醒'], semantic: overview }),
    state('S1', '整体分析', { semantic: overview, pathSummary: ['关闭提醒'] }),
    state('S2', '测试甲', {
      semantic: alice, parentStateId: 'S1', depth: 2, pathSummary: ['关闭提醒', '查看测试甲个体分析'],
      url: 'file:///design/sketch.html',
    }),
  ])
  const app = side([
    state('S0', '整体分析', { semantic: overview, url: 'https://example.test/#/counselor' }),
    state('S1', '个体分析', { semantic: { activeTab: '个体分析', emptyLabel: '请选择学生' } }),
    state('S2', '测试乙', { semantic: bob, pathSummary: ['从学生名单选择'] }),
    state('S3', '测试甲', {
      semantic: alice, pathSummary: ['选择测试甲'], screenshot: '', screenshotUrl: '/capture/S3.png',
    }),
  ])

  const pairs = pairExploredStates(design, app)
  assert.deepEqual(pairs[0], {
    id: 'entry', name: '初始页面', designId: 'S0', appId: 'S0', status: 'ready',
    reason: 'entry-state-different', candidateAppIds: [],
  })
  assert.equal(byPairId(pairs, 'design:S1').appId, 'S0')
  assert.equal(byPairId(pairs, 'design:S1').status, 'ready')
  assert.equal(byPairId(pairs, 'design:S2').appId, 'S3')
  assert.equal(byPairId(pairs, 'design:S2').name, '个体分析')
  assert.equal(byPairId(pairs, 'design:S2').status, 'ready')
  assert.equal(byPairId(pairs, 'app:S1').name, '个体分析 · 空态')
  assert.equal(byPairId(pairs, 'app:S2').status, 'unmatched')
  assert.equal(pairs.filter((pair) => pair.appId === 'S0').length, 2)
})

test('does not duplicate matching startup states and uses titles and actions for legacy states', () => {
  const design = side([state('S0', '项目总览'), state('S1', '报表'), state('S2', '资料索引')])
  const app = side([
    state('S0', '项目总览'),
    state('S7', ' 报表！ ', { pathSummary: ['查看报表 →'], url: 'https://example.test/?x=2' }),
    state('S8', '资料索引（全部）', { headings: ['资料索引（全部）'], pathSummary: ['查看资料索引'] }),
  ])
  const pairs = pairExploredStates(design, app)
  assert.deepEqual(pairs.map(({ id }) => id), ['entry', 'design:S1', 'design:S2', 'app:S8'])
  assert.equal(pairs[0].reason, undefined)
  assert.equal(pairs[1].status, 'ready')
  assert.equal(pairs[1].appId, 'S7')
  assert.equal(pairs[2].status, 'review')
  assert.equal(pairs[2].reason, 'uncertain')
  assert.equal(pairs[2].appId, null)
  assert.deepEqual(pairs[2].candidateAppIds, ['S8'])
})

test('prefers the uncovered landing page over a deeper subview under the same tab', () => {
  const overview = { activeTab: '整体分析' }
  const design = side([
    state('S0', '关注提醒', { overlayLabels: ['关注提醒'], semantic: overview }),
    state('S1', '今日概况', { semantic: overview, pathSummary: ['关闭'] }),
    state('S2', '学生名单', { semantic: overview, parentStateId: 'S1', pathSummary: ['关闭', '查看名单'] }),
  ])
  const app = side([state('S0', '关注概览', { semantic: overview })])
  const pairs = pairExploredStates(design, app)
  assert.equal(byPairId(pairs, 'design:S1').appId, 'S0')
  assert.equal(byPairId(pairs, 'design:S2').appId, null)
  assert.equal(pairs.filter((pair) => pair.appId === 'S0').length, 2)
})

test('treats generic titles and unnamed dialogs as weak evidence even under matching tabs', () => {
  const first = state('S0', '应用首页')
  const generic = state('S1', '详情')
  const modal = state('S2', '弹窗', { semantic: { activeTab: '整体分析' }, isOverlay: true })
  const pairs = pairExploredStates(side([first, generic, modal]), side([first, generic, modal]))
  for (const id of ['design:S1', 'design:S2']) {
    assert.equal(byPairId(pairs, id).appId, null)
    assert.equal(byPairId(pairs, id).reason, 'uncertain')
    assert.equal(byPairId(pairs, id).candidateAppIds.length, 1)
  }
})

test('asks for confirmation when the only matching profile has different sample data', () => {
  const profile = (id, entityLabel) => state(id, entityLabel, { semantic: { activeTab: '个体分析', entityLabel } })
  const pairs = pairExploredStates(
    side([state('S0', '整体分析'), profile('S1', '测试甲')]),
    side([state('S0', '整体分析'), profile('S2', '测试乙')]),
  )
  assert.deepEqual(byPairId(pairs, 'design:S1'), {
    id: 'design:S1', name: '个体分析', designId: 'S1', appId: 'S2',
    status: 'review', reason: 'data-different', candidateAppIds: ['S2'],
  })
})

test('prefers entity keys to potentially masked or duplicate display labels', () => {
  const profile = (entityKey, entityLabel) => side([state('S0', '概览'), state('S1', '报告', {
    semantic: { isDetail: true, entityKey, entityLabel },
  })])
  const design = profile('case-1', '测试甲')
  assert.equal(pairExploredStates(design, profile('case-1', '测*甲'))[1].status, 'ready')
  assert.equal(pairExploredStates(design, profile('case-2', '测试甲'))[1].reason, 'data-different')
  assert.equal(pairExploredStates(design, profile('', '测试甲'))[1].status, 'ready')
})

test('does not offer an individual analysis empty state as a profile candidate', () => {
  const entry = state('S0', '整体分析')
  const profile = state('S1', '个体分析', { semantic: { activeTab: '个体分析', entityLabel: '测试甲' } })
  const empty = state('S1', '个体分析', {
    textSample: '分析 整体分析 个体分析 请从左侧选择学生，查看个体分析',
    semantic: { activeTab: '个体分析' },
  })
  const pairs = pairExploredStates(side([entry, profile]), side([entry, empty]))
  assert.deepEqual(byPairId(pairs, 'design:S1').candidateAppIds, [])
  assert.equal(byPairId(pairs, 'design:S1').reason, 'not-discovered')
  assert.equal(byPairId(pairs, 'app:S1').name, '个体分析 · 空态')
  assert.deepEqual(explainPairCandidates(side([entry, profile]), side([entry, empty])).rejectionsByDesignId,
    { S1: { 'empty-kind-mismatch': 1 } })
})

test('leaves equally plausible candidates for review in a stable order', () => {
  const design = [state('S0', '整体分析'), state('S3', '资质记录')]
  const app = [state('S0', '整体分析'), state('S10', '资质记录'), state('S4', '资质记录')]
  const pairs = pairExploredStates(side(design), side(app))
  assert.deepEqual(byPairId(pairs, 'design:S3'), {
    id: 'design:S3', name: '资质记录', designId: 'S3', appId: null, status: 'review',
    reason: 'ambiguous', candidateAppIds: ['S4', 'S10'],
  })
  assert.deepEqual(pairs, pairExploredStates(side([...design].reverse()), side([...app].reverse())))
  assert.equal(byPairId(pairs, 'app:S4').status, 'unmatched')
  assert.equal(byPairId(pairs, 'app:S10').status, 'unmatched')
})

test('model suggestions rank only eligible previews and keep manual review', async () => {
  const design = side([state('S0', '首页'), state('S3', '工作记录', {
    pathSummary: ['查看工作记录 测试姓名 13812345678'], semantic: { entityKey: 'private-id' },
  })])
  const app = side([state('S0', '首页'), state('S4', '工作记录'), state('S10', '工作记录')])
  const pairs = pairExploredStates(design, app)
  const diagnostics = explainPairCandidates(design, app)
  const llm = { async *stream(request) {
    assert.equal(request.provider, 'test-provider')
    const { text } = request.messages[0].content[0]
    assert.doesNotMatch(text, /测试姓名|13812345678|private-id/)
    assert.match(text, /work-record/)
    yield { type: 'text-delta', text: '{"suggestions":[{"row":1,"candidate":0},{"row":0,"candidate":1}]}' }
    yield { type: 'finish', reason: { kind: 'stop' } }
  } }
  const rank = createModelPairer({ get: (name) => name === 'llm' ? llm
    : { currentSelection: () => ({ provider: 'test-provider', model: 'test-model' }) } })
  const updates = []
  const result = await assistPairing({ enabled: true, rank, pairs, diagnostics, design, app, onRank: (count) => updates.push(count) })
  assert.deepEqual(updates, [1])
  assert.equal(result.status, 'done')
  const pair = byPairId(pairs, 'design:S3')
  assert.equal(pair.status, 'review')
  assert.equal(pair.appId, null)
  assert.deepEqual(pair.candidateAppIds, ['S10', 'S4'])
  assert.equal(pair.modelSuggestedAppId, 'S10')
})

test('model picker exposes catalog metadata and dispatches the selected provider and model', async () => {
  const calls = []
  const defaults = { provider: 'first', model: 'shared' }
  const services = {
    agentDefaultModel: { currentSelection: () => defaults },
    modelController: { catalog: async () => ({
      default: defaults,
      groups: [
        { id: 'first', name: 'First', models: [{ id: 'shared', name: 'Shared model' }] },
        { id: 'second', name: 'Second', models: [{ id: 'shared', name: 'Shared model' }] },
      ],
      failures: [{ id: 'failed', message: 'do not expose this provider error' }],
    }) },
    llm: { async *stream({ provider, model }) {
      calls.push({ provider, model })
      yield { type: 'text-delta', text: '{"suggestions":[]}' }
      yield { type: 'finish', reason: { kind: 'stop' } }
    } },
  }
  const ctx = { get: (name) => services[name] }
  const catalog = await listPairModels(ctx)
  assert.equal(catalog.failedProviders, 1)
  assert.deepEqual(catalog.defaultModel, defaults)
  assert.deepEqual(catalog.models.map(({ provider, model, isDefault }) => [provider, model, isDefault]), [
    ['first', 'shared', true], ['second', 'shared', false],
  ])
  assert.doesNotMatch(JSON.stringify(catalog), /do not expose/)

  const rank = createModelPairer(ctx)
  const { signal } = new AbortController()
  const override = { provider: 'second', model: 'shared' }
  await rank([], signal, override)
  assert.equal(await rank([], signal, { provider: 'second', model: 'deleted' }), null)
  await rank([], signal)
  assert.deepEqual(calls, [override, defaults])
})

test('does not assign the same implementation screen to competing design states', () => {
  const design = [state('S0', '整体分析'), state('S3', '资质记录'), state('S4', '资质记录')]
  const app = [state('S0', '整体分析'), state('S1', '资质记录')]
  const pairs = pairExploredStates(side(design), side(app))
  for (const id of ['design:S3', 'design:S4']) {
    const pair = byPairId(pairs, id)
    assert.equal(pair.status, 'review')
    assert.equal(pair.reason, 'ambiguous')
    assert.equal(pair.appId, null)
  }
  assert.equal(byPairId(pairs, 'app:S1').status, 'unmatched')
})

test('preserves local view names and never auto-pairs incompatible choices under the same tab', () => {
  const chart = (id, variant) => state(id, `统计 · ${variant}`, {
    semantic: { activeTab: '统计', mainHeadings: ['行为趋势'], variant }, pathSummary: ['查看趋势'],
  })
  const design = side([state('S0', '首页'), chart('S1', '近七天'), chart('S2', '本月')])
  const pairs = pairExploredStates(design, side([state('S0', '首页'), chart('S1', '本月'), chart('S2', '近七天')]))
  assert.equal(byPairId(pairs, 'design:S1').name, '统计 · 近七天')
  assert.equal(byPairId(pairs, 'design:S1').appId, 'S2')
  assert.equal(byPairId(pairs, 'design:S2').appId, 'S1')
  const other = pairExploredStates(design, side([state('S0', '首页'), chart('S1', '本年')]))
  assert.equal(other.some((p) => p.designId === 'S1' && p.status === 'ready'), false)
})

test('uses the parent business page to separate dialogs with identical titles', () => {
  function dialog(id, parentStateId, action) {
    return state(id, '操作说明', {
      depth: 2, parentStateId, isOverlay: true, overlayLabels: ['操作说明'], pathSummary: [action],
    })
  }
  const pairs = pairExploredStates(
    side([state('S0', '开始'), state('S1', '学情看板'), state('S2', '辅导工具'), dialog('S3', 'S1', '打开弹窗')]),
    side([
      state('S0', '开始'), state('S1', '辅导工具'), state('S2', '学情看板'),
      dialog('S3', 'S1', '帮助'), dialog('S4', 'S2', '帮助'),
    ]),
  )
  assert.equal(byPairId(pairs, 'design:S3').status, 'ready')
  assert.equal(byPairId(pairs, 'design:S3').appId, 'S4')
})

test('keeps single-sided results and distinguishes an unavailable side from coverage', () => {
  const design = side([state('S0', '整体分析'), state('S1', '个体分析')])
  for (const status of ['error', 'partial']) {
    const pairs = pairExploredStates(design, side([], status))
    const reason = status === 'error' ? 'side-unavailable' : 'not-discovered'
    assert.equal(pairs[0].designId, 'S0')
    assert.equal(pairs[0].appId, null)
    assert.equal(pairs[0].reason, reason)
    assert.equal(byPairId(pairs, 'design:S1').reason, reason)
  }
  const appOnly = pairExploredStates(side([], 'error'), design)
  assert.equal(appOnly[0].appId, 'S0')
  assert.equal(byPairId(appOnly, 'app:S1').reason, 'side-unavailable')
  assert.deepEqual(pairExploredStates(side([], 'error'), side([], 'error')), [])
})

test('requires both screenshots and paths that have not failed replay', () => {
  const design = side([state('S0', '整体分析', { screenshot: '' }), state('S1', '资质记录'), state('S2', '审批记录')])
  const app = side([
    state('S0', '整体分析'), state('S2', '资质记录', { replayable: false }),
    state('S3', '审批记录', { semantic: { loadError: true } }),
  ])
  const pairs = pairExploredStates(design, app)
  assert.equal(pairs[0].status, 'review')
  assert.equal(pairs[0].reason, 'unreplayable')
  assert.equal(pairs[1].appId, 'S2')
  assert.equal(pairs[1].status, 'review')
  assert.equal(pairs[1].reason, 'unreplayable')
  assert.equal(pairs[2].status, 'review')
  assert.equal(pairs[2].reason, 'unreplayable')
  assert.deepEqual(pairs[2].candidateAppIds, [])
})
