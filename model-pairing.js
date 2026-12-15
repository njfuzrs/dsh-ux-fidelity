const MAX_ROWS = 8
const MAX_CANDIDATES = 4
const TIMEOUT_MS = 15_000
// Transmit recognized UI concepts only. Page text, paths, identifiers and
// screenshots can contain personal or clinical information.
const CONCEPTS = [
  ['overview', /整体分析|总览|概览|overview/iu],
  ['individual', /个体分析|学生详情|个人详情|individual analysis|student profile/iu],
  ['reminder', /关注提醒|关注名单|reminder|watchlist/iu],
  ['attribution', /归因|查看分析|attribution/iu],
  ['phone', /电话|手机|phone/iu],
  ['dorm', /宿舍|dorm/iu],
  ['emergency-contact', /紧急联系人|emergency contact/iu],
  ['work-record', /工作记录|跟进记录|work log|follow.up record/iu],
  ['roster', /学生名单|学生列表|roster/iu],
  ['dismiss', /关闭|我已了解|我知道了|dismiss|got it/iu],
]

function describe(state) {
  const semantic = state.semantic || {}
  const concepts = (values) => CONCEPTS.filter(([, pattern]) => values.some((value) => pattern.test(value || '')))
    .map(([name]) => name)
  return {
    depth: state.depth,
    overlay: Boolean(state.isOverlay),
    headings: concepts([semantic.activeTab, ...(semantic.mainHeadings || []), ...(state.overlayLabels || [])]),
    actions: (state.pathSummary || []).slice(-3).map((label) => concepts([label])),
  }
}

// Project only selector metadata. In particular, keep provider errors and
// configuration out of the web response and agent output.
export async function listPairModels(ctx) {
  const catalog = await ctx.get('modelController')?.catalog()
  if (!catalog) throw new Error('DSH model catalog unavailable')
  const models = catalog.groups.flatMap((group) => group.models.map(({ id, name }) => ({
    provider: group.id, providerName: group.name, model: id, name,
    isDefault: catalog.default?.provider === group.id && catalog.default?.model === id,
  })))
  const defaultModel = catalog.default?.provider && catalog.default?.model
    ? { provider: catalog.default.provider, model: catalog.default.model }
    : undefined
  return { models, ...(defaultModel && { defaultModel }), failedProviders: catalog.failures.length }
}

export function createModelPairer(ctx) {
  return async (rows, signal, requested) => {
    const llm = ctx.get('llm')
    const selection = requested ?? ctx.get('agentDefaultModel')?.currentSelection()
    if (!llm || !selection?.provider || !selection?.model) return null
    let output = ''
    const { provider, model } = selection
    if (requested) {
      const { models } = await listPairModels(ctx)
      if (!models.some((item) => item.provider === provider && item.model === model)) return null
      signal.throwIfAborted()
    }
    for await (const chunk of llm.stream({
      provider, model, signal, maxTokens: 1024,
      system: 'Rank UX state candidates by screen intent. Use only the given evidence. Omit a row when evidence is insufficient. Return JSON only: {"suggestions":[{"row":0,"candidate":0}]}. Numbers are indices from the input. No prose.',
      messages: [{ role: 'user', content: [{ type: 'text', text: JSON.stringify(rows) }] }],
    })) {
      if (chunk.type === 'text-delta') output += chunk.text
      if (output.length > 8192) throw new Error('model-output-limit')
      if (chunk.type === 'finish') {
        if (chunk.reason.kind !== 'stop') throw new Error('model-incomplete')
        return { provider, model, ...parseModelOutput(output) }
      }
    }
    throw new Error('model-incomplete')
  }
}

function parseModelOutput(output) {
  const value = JSON.parse(output.trim().replace(/^```(?:json)?\s*|\s*```$/giu, ''))
  if (!Array.isArray(value?.suggestions)) throw new Error('model-invalid-output')
  return { suggestions: value.suggestions }
}

export async function assistPairing({ enabled, rank, pairs, diagnostics, design, app, signal, requested, onRank }) {
  if (!enabled) return { status: 'off' }
  if (!rank) return { status: 'unavailable' }
  const designs = new Map(design.states.map((state) => [state.id, state]))
  const apps = new Map(app.states.map((state) => [state.id, state]))
  const scores = new Map(diagnostics.candidates.map((item) => [`${item.designId}:${item.appId}`, item]))
  const targets = pairs.filter((pair) => pair.status === 'review' && !pair.appId && pair.candidateAppIds.length > 1)
    .slice(0, MAX_ROWS).map((pair) => ({ pair, ids: pair.candidateAppIds.slice(0, MAX_CANDIDATES) }))
  if (!targets.length) return { status: 'no-candidates' }
  const rows = targets.map(({ pair, ids }, row) => ({
    row, design: describe(designs.get(pair.designId)),
    candidates: ids.map((id, candidate) => {
      const { score, dataDifferent, evidence } = scores.get(`${pair.designId}:${id}`)
      return { candidate, app: describe(apps.get(id)), score, dataDifferent, evidence }
    }),
  }))
  const started = Date.now()
  const deadline = AbortSignal.timeout(TIMEOUT_MS)
  const controller = signal ? AbortSignal.any([signal, deadline]) : deadline
  let onAbort
  try {
    const canceled = new Promise((_, reject) => {
      onAbort = () => reject(controller.reason)
      if (controller.aborted) onAbort()
      else controller.addEventListener('abort', onAbort, { once: true })
    })
    const result = await Promise.race([Promise.resolve().then(() => {
      controller.throwIfAborted()
      onRank?.(rows.length)
      return rank(rows, controller, requested)
    }), canceled])
    if (!result) return { status: 'unavailable' }
    if (!Array.isArray(result.suggestions)) throw new Error('model-invalid-output')
    const suggestions = []
    const seen = new Set()
    for (const item of result.suggestions.slice(0, MAX_ROWS)) {
      if (!Number.isInteger(item?.row) || !Number.isInteger(item.candidate) || seen.has(item.row)) continue
      const target = targets[item.row]
      const id = target?.ids[item.candidate]
      if (!id) continue
      seen.add(item.row)
      target.pair.candidateAppIds = [id, ...target.pair.candidateAppIds.filter((candidate) => candidate !== id)]
      target.pair.modelSuggestedAppId = id
      suggestions.push({ designId: target.pair.designId, appId: id })
    }
    return { status: suggestions.length ? 'done' : 'no-suggestions', provider: result.provider,
      model: result.model, elapsedMs: Date.now() - started, evaluatedRows: rows.length, suggestions }
  } catch {
    signal?.throwIfAborted()
    return { status: deadline.aborted ? 'timeout' : 'error', elapsedMs: Date.now() - started }
  } finally {
    controller.removeEventListener('abort', onAbort)
  }
}
