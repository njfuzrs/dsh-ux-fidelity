/**
 * DSH bundle entry. The tool is intentionally a thin wrapper around the
 * standalone engine; browser work, capture and report generation live outside
 * the DSH process model.
 */

import { ACTION_LIMITS, ACTION_TYPES, WAIT_STATES, comparePages } from './core/engine.js'
import { analysisOptions, createPageAnalyses } from './core/analysis.js'
import { assertEnvironmentReady, checkEnvironment, renderEnvironmentResult } from './config/environment.js'
import { exploreDesign, resolveExploreOptions, summarizeExploreResult } from './exploration/explore.js'
import { createModelPairer, listPairModels } from './pairing/model-pairing.js'
import { EXPLORE_LIMITS, readProjectConfig, saveProjectConfig } from './config/project-config.js'
import { resolveReportRoot } from './report/report-root.js'
import { registerProjectRoutes } from './routes.js'
import { summarizeCheckResult } from './report/summarize-result.js'

export const name = 'dsh-ux-fidelity'
export const inject = ['tools']

const DEFAULTS = {
  browserChannel: 'chrome',
  threshold: 16,
  width: 1440,
  height: 900,
}

const ACTION_SCHEMA = {
  type: 'array',
  maxItems: ACTION_LIMITS.count,
  description: '按顺序执行。显式滚动或悬停后保留当前视口。',
  items: {
    type: 'object',
    additionalProperties: false,
    required: ['type'],
    properties: {
      type: {
        type: 'string',
        enum: ACTION_TYPES,
      },
      selector: {
        type: 'string',
        description: 'Playwright 选择器。wait 不用；press 可省略以向页面发键；其余必填。',
      },
      value: {
        type: 'string',
        description: 'fill 的文本（省略清空），或 select 必填的选项值。',
      },
      top: { type: 'integer', minimum: 0, maximum: ACTION_LIMITS.offset, description: 'scroll 纵向位置（px，必填）。' },
      left: { type: 'integer', minimum: 0, maximum: ACTION_LIMITS.offset, description: 'scroll 横向位置（px，可选）。' },
      key: {
        type: 'string',
        description: 'press 必填，如 Enter 或 Escape。',
      },
      state: {
        type: 'string',
        enum: WAIT_STATES,
        description: 'waitFor 等待的元素状态，默认 visible。',
      },
      ms: {
        type: 'integer',
        minimum: 0,
        maximum: ACTION_LIMITS.waitMs,
        description: 'wait 毫秒数，默认 500。',
      },
      timeoutMs: {
        type: 'integer',
        minimum: ACTION_LIMITS.minTimeoutMs,
        maximum: ACTION_LIMITS.maxTimeoutMs,
        description: '这个动作的超时时间，默认 15000ms。',
      },
    },
  },
}

const PARAMETERS = {
  type: 'object',
  additionalProperties: false,
  required: ['designUrl', 'appUrl'],
  properties: {
    designUrl: {
      type: 'string',
      description: '设计稿 URL、file:// URL 或本地 HTML 绝对路径。',
    },
    appUrl: {
      type: 'string',
      description: '已经运行起来、当前浏览器可以直接访问的页面 URL。',
    },
    designSelector: {
      type: 'string',
      description: '只比较设计稿中该选择器匹配的元素；省略时比较整个视口。建议与应用侧同时提供或同时省略。',
    },
    appSelector: {
      type: 'string',
      description: '只比较页面中该选择器匹配的元素；省略时比较整个视口。适合页面内区域/组件级检查。',
    },
    designActions: ACTION_SCHEMA,
    appActions: ACTION_SCHEMA,
    width: {
      type: 'integer',
      minimum: 320,
      maximum: 3840,
      description: '浏览器视口宽度，默认 1440。',
    },
    height: {
      type: 'integer',
      minimum: 240,
      maximum: 3000,
      description: '浏览器视口高度，默认 900。',
    },
    locale: {
      type: 'string',
      description: '浏览器 locale，默认 zh-CN，两边共用。',
    },
    colorScheme: {
      type: 'string',
      enum: ['light', 'dark'],
      description: '浏览器 prefers-color-scheme，默认 light，两边共用。',
    },
    threshold: {
      type: 'integer',
      minimum: 1,
      maximum: 255,
      description: '单像素 RGB 最大通道差超过此值才算差异，默认 16。',
    },
  },
}

const RESULT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [
    'reportPath',
    'differencePercent',
    'changedPixels',
    'totalPixels',
    'regionCount',
    'shownRegionCount',
    'styleFindingCount',
    'styleFindings',
    'topRegions',
    'warnings',
    'summary',
  ],
  properties: {
    reportPath: { type: 'string' },
    differencePercent: { type: 'number' },
    changedPixels: { type: 'integer' },
    totalPixels: { type: 'integer' },
    regionCount: { type: 'integer' },
    shownRegionCount: { type: 'integer' },
    styleFindingCount: { type: 'integer' },
    styleFindings: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['text', 'appSelector', 'designSelector', 'differences'],
        properties: {
          text: { type: 'string' },
          appSelector: { type: 'string' },
          designSelector: { type: 'string' },
          differences: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['property', 'design', 'app'],
              properties: {
                property: { type: 'string' },
                design: { type: 'string' },
                app: { type: 'string' },
              },
            },
          },
        },
      },
    },
    summary: { type: 'string' },
    warnings: {
      type: 'array',
      items: { type: 'string' },
    },
    topRegions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'id',
          'x',
          'y',
          'width',
          'height',
          'changedPixels',
          'appSelector',
          'designSelector',
        ],
        properties: {
          id: { type: 'string' },
          x: { type: 'integer' },
          y: { type: 'integer' },
          width: { type: 'integer' },
          height: { type: 'integer' },
          changedPixels: { type: 'integer' },
          appSelector: { type: 'string' },
          designSelector: { type: 'string' },
        },
      },
    },
  },
}

const EXPLORE_BUDGET_LABELS = {
  maxDepth: '从入口最多交互的步数（0 表示只采集入口）',
  maxStates: '最多保留的界面状态数',
  maxActionsPerState: '每个状态最多尝试的动作数',
  maxDurationMs: '单侧时间上限（毫秒，队列耗尽即停）',
}
const EXPLORE_BUDGET_FIELDS = Object.fromEntries(
  Object.entries(EXPLORE_LIMITS).map(([field, limit]) => [field, {
    type: 'integer',
    minimum: limit.minimum,
    maximum: limit.maximum,
    description: `${EXPLORE_BUDGET_LABELS[field]}，插件默认 ${limit.default}。`,
  }]),
)
const EXPLORE_BUDGET_VALUES = Object.fromEntries(
  Object.keys(EXPLORE_LIMITS).map((field) => [field, { type: 'integer' }]),
)

const SETUP_CONFIG_INPUT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  description: '要保存的字段；save 时省略的字段保留当前值。',
  properties: {
    designUrl: {
      type: 'string',
      description: '设计稿的本地 HTML 路径、file:// URL 或可访问地址。',
    },
    appUrl: {
      type: 'string',
      description: '运行中的页面 URL。',
    },
    width: {
      type: 'integer',
      minimum: 320,
      maximum: 3840,
      description: '浏览器视口宽度。',
    },
    height: {
      type: 'integer',
      minimum: 240,
      maximum: 3000,
      description: '浏览器视口高度。',
    },
    locale: {
      type: 'string',
      description: '浏览器 locale，例如 zh-CN。',
    },
    colorScheme: {
      type: 'string',
      enum: ['light', 'dark'],
      description: '浏览器 prefers-color-scheme。',
    },
    threshold: {
      type: 'integer',
      minimum: 1,
      maximum: 255,
      description: '像素差异阈值。',
    },
    explore: {
      type: 'object',
      additionalProperties: false,
      description: '项目探索默认值；只更新指定字段。',
      properties: EXPLORE_BUDGET_FIELDS,
    },
  },
}

const SETUP_CONFIG_STORED_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['version', 'designUrl', 'appUrl', 'width', 'height', 'locale', 'colorScheme', 'threshold', 'explore'],
  properties: {
    version: { type: 'integer' },
    designUrl: { type: 'string' },
    appUrl: { type: 'string' },
    width: { type: 'integer' },
    height: { type: 'integer' },
    locale: { type: 'string' },
    colorScheme: { type: 'string' },
    threshold: { type: 'integer' },
    explore: {
      type: 'object',
      additionalProperties: false,
      required: Object.keys(EXPLORE_LIMITS),
      properties: EXPLORE_BUDGET_VALUES,
    },
  },
}

const SETUP_PARAMETERS = {
  type: 'object',
  additionalProperties: false,
  required: ['action', 'projectRoot'],
  properties: {
    action: {
      type: 'string',
      enum: ['read', 'save'],
      description: 'read 读取项目配置；save 合并并保存配置。',
    },
    projectRoot: {
      type: 'string',
      description: '前端项目的绝对根目录。配置文件固定写在根目录的 dsh-ux-fidelity.config.json。',
    },
    config: SETUP_CONFIG_INPUT_SCHEMA,
  },
}

const SETUP_RESULT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['action', 'projectRoot', 'configPath', 'exists', 'config'],
  properties: {
    action: { type: 'string' },
    projectRoot: { type: 'string' },
    configPath: { type: 'string' },
    exists: { type: 'boolean' },
    config: SETUP_CONFIG_STORED_SCHEMA,
  },
}

const ENVIRONMENT_PARAMETERS = {
  type: 'object',
  additionalProperties: false,
  properties: {},
}

const ENVIRONMENT_RESULT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['ok', 'browserChannel', 'checks'],
  properties: {
    ok: { type: 'boolean' },
    browserChannel: { type: 'string' },
    checks: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'status', 'message', 'detail', 'installCommand', 'downloadUrl'],
        properties: {
          id: { type: 'string', enum: ['playwright-core', 'browser'] },
          status: { type: 'string', enum: ['ok', 'missing', 'error', 'skipped'] },
          message: { type: 'string' },
          detail: { type: 'string' },
          installCommand: { type: 'string' },
          downloadUrl: { type: 'string' },
        },
      },
    },
  },
}

const EXPLORE_PARAMETERS = {
  type: 'object',
  additionalProperties: false,
  required: ['designUrl'],
  properties: {
    designUrl: {
      type: 'string',
      description: '设计稿 URL、file:// URL 或本地 HTML 绝对路径。',
    },
    projectRoot: {
      type: 'string',
      description: '可选项目绝对目录。只读取项目探索默认值；本次指定的参数优先，不写回配置。',
    },
    ...EXPLORE_BUDGET_FIELDS,
    width: {
      type: 'integer',
      minimum: 320,
      maximum: 3840,
      description: '浏览器视口宽度，默认 1440。',
    },
    height: {
      type: 'integer',
      minimum: 240,
      maximum: 3000,
      description: '浏览器视口高度，默认 900。',
    },
    locale: {
      type: 'string',
      description: '浏览器 locale，默认 zh-CN。',
    },
    colorScheme: {
      type: 'string',
      enum: ['light', 'dark'],
      description: '浏览器 prefers-color-scheme，默认 light。',
    },
  },
}

const VERIFICATION_STATUS = { type: 'string', enum: ['verified', 'unverified', 'failed', 'entry'] }

// DSH 0.3's output schemas support shapes and enums, but numeric and array
// limits are input-only. Keep the same action fields without those keywords.
const { maxItems: _actionLimit, ...actionOutput } = ACTION_SCHEMA
const EXPLORE_PATH_SCHEMA = {
  ...actionOutput,
  description: '从入口到达该状态的动作序列；可作为 designActions 使用。',
  items: {
    ...ACTION_SCHEMA.items,
    properties: Object.fromEntries(Object.entries(ACTION_SCHEMA.items.properties)
      .map(([key, { minimum: _min, maximum: _max, ...field }]) => [key, field])),
  },
}

// DSH's output schema accepts a boolean additionalProperties. Type known
// counters explicitly while allowing newer effect/phase names in old clients.
function numericMap(keys) {
  return { type: 'object', additionalProperties: true,
    properties: Object.fromEntries(keys.map((key) => [key, { type: 'number' }])) }
}

const EXPLORE_STATE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [
    'id',
    'name',
    'entry',
    'url',
    'title',
    'depth',
    'parentStateId',
    'headings',
    'overlayLabels',
    'isOverlay',
    'textSample',
    'pathSummary',
    'pathActions',
    'screenshot',
    'screenshotPath',
    'replayable',
  ],
  properties: {
    id: { type: 'string' },
    name: { type: 'string' },
    entry: { type: 'boolean' },
    url: { type: 'string' },
    title: { type: 'string' },
    depth: { type: 'integer' },
    parentStateId: { type: 'string' },
    headings: { type: 'array', items: { type: 'string' } },
    overlayLabels: { type: 'array', items: { type: 'string' } },
    isOverlay: { type: 'boolean' },
    textSample: { type: 'string' },
    pathSummary: { type: 'array', items: { type: 'string' } },
    pathActions: EXPLORE_PATH_SCHEMA,
    screenshot: { type: 'string' },
    screenshotPath: { type: 'string' },
    replayable: { type: 'boolean' },
    pathVerified: { type: 'boolean' },
    verificationStatus: VERIFICATION_STATUS,
    discoveredAtMs: { type: 'integer' },
    actionCount: { type: 'integer' },
    actionTotal: { type: 'integer' },
  },
}

const EXPLORE_RESULT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [
    'designUrl',
    'title',
    'entryStateId',
    'outputDir',
    'resultPath',
    'stateCount',
    'edgeCount',
    'states',
    'warnings',
    'truncated',
    'stats',
    'summary',
  ],
  properties: {
    designUrl: { type: 'string' },
    title: { type: 'string' },
    entryStateId: { type: 'string' },
    outputDir: { type: 'string' },
    resultPath: { type: 'string' },
    stateCount: { type: 'integer' },
    edgeCount: { type: 'integer' },
    states: { type: 'array', items: EXPLORE_STATE_SCHEMA },
    warnings: { type: 'array', items: { type: 'string' } },
    truncated: {
      type: 'object',
      additionalProperties: false,
      required: [
        ...Object.keys(EXPLORE_LIMITS),
        'maxScanElements',
        'reachedMaxDepth',
        'reachedMaxStates',
        'reachedActionLimit',
        'reachedScanLimit',
        'timedOut',
        'unexpandedStateCount',
      ],
      properties: {
        ...EXPLORE_BUDGET_VALUES,
        maxScanElements: { type: 'integer' },
        reachedMaxDepth: { type: 'boolean' },
        reachedMaxStates: { type: 'boolean' },
        reachedActionLimit: { type: 'boolean' },
        reachedScanLimit: { type: 'boolean' },
        reachedScrollLimit: { type: 'boolean' },
        finishedEarly: { type: 'boolean' },
        timedOut: { type: 'boolean' },
        unexpandedStateCount: { type: 'integer' },
      },
    },
    stats: {
      type: 'object',
      additionalProperties: false,
      required: [
        'stateCount',
        'edgeCount',
        'transitionCount',
        'probeCount',
        'clickFailureCount',
        'pathReplayFailureCount',
        'externalNavigationCount',
        'blockedCandidateCount',
        'dialogCount',
        'popupCount',
        'elapsedMs',
      ],
      properties: {
        stateCount: { type: 'integer' },
        edgeCount: { type: 'integer' },
        transitionCount: { type: 'integer' },
        probeCount: { type: 'integer' },
        clickFailureCount: { type: 'integer' },
        pathReplayFailureCount: { type: 'integer' },
        externalNavigationCount: { type: 'integer' },
        blockedCandidateCount: { type: 'integer' },
        stopReason: { type: 'string' },
        incompleteReasons: { type: 'array', items: { type: 'string' } },
        scanFailureCount: { type: 'integer' },
        scrollFailureCount: { type: 'integer' },
        pendingActionCount: { type: 'integer' },
        verifiedStateCount: { type: 'integer' },
        unverifiedStateCount: { type: 'integer' },
        failedVerificationCount: { type: 'integer' },
        policyBlockedRequestCount: { type: 'integer' },
        scrollStops: { type: 'integer' },
        revealedByScroll: { type: 'integer' },
        skippedEquivalent: { type: 'integer' },
        offscreen: { type: 'integer' },
        lastDiscoveryMs: { type: 'integer' },
        edgeEffects: numericMap(['state', 'overlay', 'navigate', 'revisit', 'data', 'noop', 'failed', 'replay-failed', 'external', 'budget', 'time-limit']),
        phaseMs: numericMap(['open', 'settle', 'replay', 'verify', 'action', 'capture', 'scan', 'screenshot', 'scroll']),
        dialogCount: { type: 'integer' },
        popupCount: { type: 'integer' },
        elapsedMs: { type: 'integer' },
      },
    },
    summary: { type: 'string' },
  },
}

// Paired previews contain no executable actions. Diagnostics are optional so
// errors and older results without structured exploration stats still render.
const PAGE_SIDE_SCHEMA = {
  type: 'object', required: ['status', 'states', 'warnings'],
  properties: {
    status: { type: 'string', enum: ['done', 'partial', 'error'] }, error: { type: 'string' },
    warnings: { type: 'array', items: { type: 'string' } },
    elapsedMs: { type: 'integer' }, probeCount: { type: 'integer' }, loadErrorCount: { type: 'integer' },
    states: {
      type: 'array', items: { type: 'object', properties: {
        id: { type: 'string' }, name: { type: 'string' }, entry: { type: 'boolean' }, depth: { type: 'integer' },
        isOverlay: { type: 'boolean' }, screenshotPath: { type: 'string' }, replayable: { type: 'boolean' },
        pathSummary: EXPLORE_STATE_SCHEMA.properties.pathSummary,
        verificationStatus: VERIFICATION_STATUS, discoveredAtMs: { type: 'integer' },
      } },
    },
    limits: { type: 'object', properties: EXPLORE_RESULT_SCHEMA.properties.truncated.properties },
    stats: { type: 'object', properties: {
      ...EXPLORE_RESULT_SCHEMA.properties.stats.properties, revisitCount: { type: 'integer' },
    } },
    issues: numericMap(['consoleErrorCount', 'pageErrorCount', 'httpErrorCount', 'requestFailureCount', 'dialogCount', 'popupCount', 'crashCount']),
  },
}

export function apply(ctx, rawConfig) {
  const config = { ...resolveConfig(rawConfig), reportRoot: resolveReportRoot(ctx.get('profileContext')?.dir) }
  const active = new Set()
  const analyses = createPageAnalyses({ rank: createModelPairer(ctx) })
  registerProjectRoutes(ctx, { ...config, analyses })

  ctx.effect(() => {
    return () => {
      for (const entry of active) entry.controller.abort()
      return Promise.allSettled(Array.from(active, (entry) => entry.done))
    }
  }, 'dsh-ux-fidelity: running comparisons')

  ctx.effect(
    () => ctx.tools.register(createTool(config, active)),
    'dsh-ux-fidelity: design_fidelity_check tool',
  )

  ctx.effect(
    () => ctx.tools.register(createSetupTool(config)),
    'dsh-ux-fidelity: design_fidelity_setup tool',
  )

  ctx.effect(
    () => ctx.tools.register(createEnvironmentTool(config)),
    'dsh-ux-fidelity: design_fidelity_environment tool',
  )

  ctx.effect(
    () => ctx.tools.register(createExploreTool(config, active)),
    'dsh-ux-fidelity: design_fidelity_explore tool',
  )

  ctx.effect(
    () => ctx.tools.register(createPagesTool(ctx, config, active, analyses)),
    'dsh-ux-fidelity: design_fidelity_pages tool',
  )
}

function createPagesTool(ctx, config, active, analyses) {
  return {
    name: 'design_fidelity_pages',
    description: 'Explore both URLs with browser interactions and pair views. Use isolated test data, not live personal data. Returns local screenshot paths and coverage diagnostics. Compare by analysisId, designId and appId; paths are revalidated.',
    parameters: {
      type: 'object', additionalProperties: false, required: ['action'],
      properties: {
        action: { type: 'string', enum: ['analyze', 'compare', 'models'], description: 'models lists DSH pairing models and the default without opening either page.' },
        ...EXPLORE_PARAMETERS.properties,
        appUrl: PARAMETERS.properties.appUrl,
        threshold: PARAMETERS.properties.threshold,
        modelAssist: { type: 'boolean', description: 'Opt in to DSH model ranking of ambiguous candidates using recognized UI concepts and rule evidence. Use with test data.' },
        pairingModel: { type: 'object', additionalProperties: false, required: ['provider', 'model'],
          description: 'With modelAssist, use this pair of IDs from action models for this run only. Omit for the DSH default.',
          properties: { provider: { type: 'string' }, model: { type: 'string' } } },
        analysisId: { type: 'string' }, designId: { type: 'string' }, appId: { type: 'string' },
      },
    },
    output: {
      schema: { oneOf: [
        { type: 'object', required: ['models', 'failedProviders'], properties: {
          models: { type: 'array', items: { type: 'object' } }, failedProviders: { type: 'integer' },
          defaultModel: { type: 'object', required: ['provider', 'model'], properties: {
            provider: { type: 'string' }, model: { type: 'string' },
          } },
        } },
        { type: 'object', required: ['analysisId', 'pairs', 'sides'], properties: {
          analysisId: { type: 'string' }, pairs: { type: 'array', items: { type: 'object' } },
          sides: { type: 'object', required: ['design', 'app'], properties: { design: PAGE_SIDE_SCHEMA, app: PAGE_SIDE_SCHEMA } },
          modelStatus: { type: 'string' }, modelSelection: { type: 'object' },
        } },
        RESULT_SCHEMA,
      ] },
      render(args, value) {
        if (args.action === 'models') return [{ type: 'text', text: JSON.stringify(value) }]
        if (args.action === 'compare') return renderResult(args, value)
        const { analysisId, pairs, sides } = value
        const lines = [`analysisId: ${analysisId}`]
        if (value.modelStatus) lines.push(`模型辅助：${value.modelStatus}`)
        if (value.modelSelection) lines.push(`配对模型：${value.modelSelection.provider} / ${value.modelSelection.model}`)
        for (const [label, side] of Object.entries(sides)) {
          lines.push(`${label}: ${side.status} · ${side.states.length} 个画面${side.error ? ` · ${side.error}` : ''}`,
            ...diagnosticLines(side.stats, side.limits, side), ...side.warnings)
          for (const state of side.states) {
            lines.push(`${state.id} ${state.name}${verificationLabel(state)}: ${state.screenshotPath || '—'}`)
          }
        }
        for (const pair of pairs) lines.push(`${pair.name}: ${pair.designId || '—'} ↔ ${pair.appId || '—'} · ${pair.status} ${pair.reason || ''}`)
        return [{ type: 'text', text: lines.join('\n') }]
      },
    },
    async execute(args, exec) {
      const controller = new AbortController()
      const signal = exec?.signal ? AbortSignal.any([controller.signal, exec.signal]) : controller.signal
      const done = (async () => {
        if (args.action === 'models') return listPairModels(ctx)
        if (args.action === 'compare') return summarizeCheckResult(await analyses.compare(args, signal))
        if (args.action !== 'analyze') throw new Error('action 必须是 analyze、compare 或 models')
        const options = await analysisOptions(args, config)
        await assertEnvironmentReady({ browserChannel: config.browserChannel })
        return analyses.analyze(options, { signal })
      })()
      const entry = { controller, done }
      active.add(entry)
      try { return await done } finally { active.delete(entry) }
    },
  }
}

function createTool(config, active) {
  return {
    name: 'design_fidelity_check',
    description:
      'Compare a design prototype and implementation in headless Chrome. Use matching data, viewports, selectors and action paths. '
      + 'Actions interact with the real pages; use test data and avoid sensitive or destructive inputs. Does not start servers or sign in. '
      + 'Returns pixel-difference regions, candidate selectors, computed-style differences for unique text, warnings and a local report path.',
    parameters: PARAMETERS,
    output: {
      schema: RESULT_SCHEMA,
      render: renderResult,
    },
    async execute(args, exec) {
      const input = args && typeof args === 'object' ? args : {}
      await assertEnvironmentReady({ browserChannel: config.browserChannel })
      const controller = new AbortController()
      const signal = exec?.signal
        ? AbortSignal.any([exec.signal, controller.signal])
        : controller.signal

      const done = comparePages({
        designUrl: input.designUrl,
        appUrl: input.appUrl,
        designSelector: input.designSelector,
        appSelector: input.appSelector,
        designActions: input.designActions,
        appActions: input.appActions,
        width: input.width ?? DEFAULTS.width,
        height: input.height ?? DEFAULTS.height,
        threshold: input.threshold ?? config.threshold,
        locale: input.locale,
        colorScheme: input.colorScheme,
        browserChannel: config.browserChannel,
        reportRoot: config.reportRoot,
        signal,
      })
      const entry = { controller, done }
      active.add(entry)
      try {
        return summarizeCheckResult(await done)
      } finally {
        active.delete(entry)
      }
    },
  }
}

function createSetupTool(config) {
  return {
    name: 'design_fidelity_setup',
    description:
      'Read or save the project-level setup for UX fidelity checks. The same configuration is edited by the UX fidelity check page. '
      + 'Use it only when the user asks to inspect or change project setup; do not guess a design source or app URL. '
      + 'save merges the supplied fields with the current config; omitting a field keeps its existing value. '
      + 'A saved config must contain both designUrl and appUrl, as an absolute path, file URL, or http(s) URL. '
      + 'The config file is dsh-ux-fidelity.config.json at the project root. This tool does not run a comparison and does not start servers or sign in.',
    parameters: SETUP_PARAMETERS,
    output: {
      schema: SETUP_RESULT_SCHEMA,
      render: renderSetupResult,
    },
    async execute(args) {
      const action = args?.action === 'save' ? 'save' : args?.action === 'read' ? 'read' : null
      if (action === null) throw new Error('action 必须是 read 或 save')
      const projectRoot = args?.projectRoot
      if (action === 'save') {
        if (args.config === null || typeof args.config !== 'object' || Array.isArray(args.config)) {
          throw new Error('save 需要 config 对象')
        }
        const result = await saveProjectConfig(projectRoot, args.config, { threshold: config.threshold })
        return {
          action,
          projectRoot: result.projectRoot,
          configPath: result.configPath,
          exists: result.exists,
          config: result.config,
        }
      }
      const result = await readProjectConfig(projectRoot, { threshold: config.threshold })
      return {
        action,
        projectRoot: result.projectRoot,
        configPath: result.configPath,
        exists: result.exists,
        config: result.config,
      }
    },
  }
}

function createEnvironmentTool(config) {
  return {
    name: 'design_fidelity_environment',
    description:
      'Check whether the UX fidelity check runtime is ready on this machine: whether playwright-core can be loaded '
      + 'and whether the configured browser channel can launch headless. Read-only: it does not install dependencies or browsers, '
      + 'and it does not run a comparison. Returns each check status plus a copyable install command or download link when missing. '
      + 'Use it when a fidelity check fails to start or the user asks what must be installed.',
    parameters: ENVIRONMENT_PARAMETERS,
    output: {
      schema: ENVIRONMENT_RESULT_SCHEMA,
      render: renderEnvironmentResult,
    },
    async execute() {
      return await checkEnvironment({ browserChannel: config.browserChannel })
    },
  }
}

function createExploreTool(config, active) {
  return {
    name: 'design_fidelity_explore',
    description:
      'Explore only a design prototype in headless Chrome before writing designActions. Uses real browser interactions, including scrolling, '
      + 'hover, selection, keyboard and synthetic search; use isolated test pages, not personal data. Returns discovered views, verification status, action paths for '
      + 'designActions, coverage diagnostics and local screenshot/graph paths. Data variants may merge. Does not start servers or sign in.',
    parameters: EXPLORE_PARAMETERS,
    output: {
      schema: EXPLORE_RESULT_SCHEMA,
      render: renderExploreResult,
    },
    async execute(args, exec) {
      const input = args && typeof args === 'object' ? args : {}
      const normalized = await resolveExploreOptions(input)
      await assertEnvironmentReady({ browserChannel: config.browserChannel })
      const controller = new AbortController()
      const signal = exec?.signal
        ? AbortSignal.any([exec.signal, controller.signal])
        : controller.signal
      const done = exploreDesign({
        ...normalized,
        browserChannel: config.browserChannel,
        reportRoot: config.reportRoot,
        signal,
      })
      const entry = { controller, done }
      active.add(entry)
      try {
        return summarizeExploreResult(await done)
      } finally {
        active.delete(entry)
      }
    },
  }
}

function renderResult(_args, value) {
  const lines = [
    '**UX还原度检查完成**',
    '',
    value.summary,
    '',
    `- 差异像素：${formatNumber(value.changedPixels)} / ${formatNumber(value.totalPixels)}（${value.differencePercent}%）`,
    `- 差异区域：${value.regionCount} 个${value.regionCount > 0 ? `（摘要列出前 ${Math.min(5, value.topRegions.length)} 个）` : ''}`,
  ]

  if (value.topRegions.length > 0) {
    lines.push('', '**主要差异区域**')
    for (const region of value.topRegions) {
      const app = region.appSelector ? `应用 \`${inlineCode(region.appSelector)}\`` : '应用候选元素未找到'
      const design = region.designSelector ? `设计稿 \`${inlineCode(region.designSelector)}\`` : '设计稿候选元素未找到'
      lines.push(
        `${region.id} · (${region.x}, ${region.y}) ${region.width}×${region.height} · `
        + `${formatNumber(region.changedPixels)} px · ${app} · ${design}`,
      )
    }
  }

  if (value.styleFindings.length > 0) {
    lines.push(
      '',
      `**同名文本元素的样式差异**（共 ${value.styleFindingCount} 处，以下是前 ${Math.min(3, value.styleFindings.length)} 处，来自 computed style，不受像素阈值影响）`,
    )
    for (const finding of value.styleFindings.slice(0, 3)) {
      const details = finding.differences.slice(0, 4)
        .map((item) => `${item.property}: ${item.design || '—'} → ${item.app || '—'}`)
        .join('；')
      const more = finding.differences.length > 4 ? '；…' : ''
      const app = finding.appSelector ? `应用 \`${inlineCode(finding.appSelector)}\`` : '应用元素未找到'
      lines.push(`- "${finding.text}" · ${app} · ${details}${more}`)
    }
  }

  if (value.warnings.length > 0) {
    lines.push('', '**注意**')
    for (const warning of value.warnings) lines.push(`- ${warning}`)
  }

  lines.push('', `报告：${value.reportPath}`, '', '候选元素是按差异区域选取的 DOM 线索，未必是两边同一语义组件；请结合报告中的截图确认。')
  return [{ type: 'text', text: lines.join('\n') }]
}

function formatExploreBudget(budget) {
  return `深度 ${budget.maxDepth} · 最多 ${budget.maxStates} 个状态 · 每个状态最多 ${budget.maxActionsPerState} 个动作 · 时限 ${budget.maxDurationMs} 毫秒`
}

function diagnosticLines(stats = {}, limits = {}, run = stats) {
  const lines = []
  if (stats.stopReason) {
    const note = stats.stopReason === 'queue-exhausted' ? '（候选处理完毕，不代表全覆盖）' : ''
    lines.push(`- 结束原因：${stats.stopReason}${note}`)
  }
  if (stats.incompleteReasons?.length) lines.push(`- 未完成原因：${stats.incompleteReasons.join('、')}`)
  if (limits.reachedScrollLimit) lines.push('- 滚动扫描已达上限')
  const add = (title, items) => {
    const parts = Object.entries(items).filter(([, n]) => Number.isFinite(n)).map(([label, n]) => `${label} ${n}`)
    if (parts.length) lines.push(`- ${title}：${parts.join(' · ')}`)
  }
  add('路径重放验证', { 已验证: stats.verifiedStateCount, 未验证: stats.unverifiedStateCount, 失败: stats.failedVerificationCount })
  add('交互', { 尝试: run.probeCount, 待处理: stats.pendingActionCount, 等价跳过: stats.skippedEquivalent,
    屏外: stats.offscreen, 滚动次数: stats.scrollStops, 滚动发现: stats.revealedByScroll })
  add('异常', { 扫描失败: stats.scanFailureCount, 滚动失败: stats.scrollFailureCount, 动作失败: stats.clickFailureCount,
    路径重放失败: stats.pathReplayFailureCount, 策略拦截请求: stats.policyBlockedRequestCount })
  add('动作结果', stats.edgeEffects ?? { 回访: stats.revisitCount })
  add('时间（毫秒）', { 总用时: run.elapsedMs, 最后发现: stats.lastDiscoveryMs })
  if (stats.phaseMs) add('阶段累计（毫秒，并行任务可能重叠）', stats.phaseMs)
  return lines
}

function verificationLabel(state) {
  if (state.replayable === false) return state.verificationStatus === 'failed' ? ' · 验证失败' : ' · 不可对比'
  const labels = { verified: '已验证', unverified: '未验证', failed: '验证失败', entry: '入口' }
  const status = state.verificationStatus ?? (state.pathVerified === false ? 'unverified' : undefined)
  return labels[status] ? ` · ${labels[status]}` : ''
}

function renderExploreResult(_args, value) {
  const lines = [
    '**设计稿页面地图已生成**',
    '',
    value.summary,
    '',
    `- 界面状态：${value.stateCount} 个`,
    `- 动作边：${value.edgeCount} 条`,
    `- 本次探索：${formatExploreBudget(value.truncated)}`,
    ...diagnosticLines(value.stats, value.truncated),
    `- 输出目录：${value.outputDir}`,
    `- 完整图：${value.resultPath}`,
  ]
  const statesToShow = value.states.slice(0, 40)
  if (statesToShow.length > 0) {
    lines.push('', '**已发现的路径**')
    for (const state of statesToShow) {
      if (state.entry) {
        lines.push(`- ${state.id} · ${state.name} · 入口状态，无需动作`)
        continue
      }
      lines.push(`- ${state.id} · ${state.name}${verificationLabel(state)} · 深度 ${state.depth} · ${state.pathSummary.join(' → ') || '—'}`)
      if (state.pathActions.length > 0) {
        const path = JSON.stringify(state.pathActions).replace(/`/g, '\\u0060')
        lines.push(path.length <= 1600 ? `  动作：\`${path}\`` : '  动作路径较长，详见完整图的 pathActions。')
      }
    }
    if (value.states.length > statesToShow.length) {
      lines.push(`- 还有 ${value.states.length - statesToShow.length} 个状态未在消息中展开，请查看完整图。`)
    }
  }
  if (value.warnings.length > 0) {
    lines.push('', '**注意**')
    for (const warning of value.warnings) lines.push(`- ${warning}`)
  }
  lines.push(
    '',
    '路径只驱动设计稿一侧。请核对目标画面与重放验证状态；登录态和测试数据需另行准备。',
  )
  return [{ type: 'text', text: lines.join('\n') }]
}

function renderSetupResult(_args, value) {
  const config = value.config
  const lines = [
    value.action === 'save'
      ? '**UX还原度检查配置已保存**'
      : value.exists ? '**UX还原度检查配置**' : '**UX还原度检查配置尚未创建**',
    '',
    `- 项目：${value.projectRoot}`,
    `- 配置文件：${value.configPath}${value.exists ? '' : '（不存在，以下为默认值）'}`,
    `- 设计稿：${config.designUrl || '未配置'}`,
    `- 页面：${config.appUrl || '未配置'}`,
    `- 截图：${config.width}×${config.height} · ${config.locale} · ${config.colorScheme}`,
    `- 像素阈值：${config.threshold}`,
    `- 探索默认值：${formatExploreBudget(config.explore)}`,
    '',
    '这个工具只读写配置，不会执行差异对比。',
  ]
  return [{ type: 'text', text: lines.join('\n') }]
}

function inlineCode(value) {
  return String(value).replace(/`/g, "'")
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString('en-US')
}

function resolveConfig(raw) {
  const input = raw && typeof raw === 'object' ? raw : {}
  const browserChannel = typeof input.browserChannel === 'string' && input.browserChannel.trim() !== ''
    ? input.browserChannel.trim()
    : DEFAULTS.browserChannel
  const threshold = input.threshold === undefined
    ? DEFAULTS.threshold
    : input.threshold
  if (typeof threshold !== 'number' || !Number.isInteger(threshold) || threshold < 1 || threshold > 255) {
    throw new Error('dsh-ux-fidelity: config.threshold 必须是 1–255 之间的整数')
  }
  return { browserChannel, threshold }
}
