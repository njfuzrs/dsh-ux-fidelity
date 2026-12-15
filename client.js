/**
 * UX fidelity — Client half.
 *
 * One page and its sidebar entry. Opening the page starts with a blocking
 * runtime environment preflight; after it passes the page covers entry setup.
 * Later steps (state mapping, comparison) extend this page without changing
 * the entry point.
 */

window.__ModuleLoader__.load({
  id: 'dsh-ux-fidelity',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const NS = 'dsh-ux-fidelity'
    const PANEL_ID = 'dsh-ux-fidelity'
    const CONFIG_ROUTE = '/dsh-ux-fidelity/api/config'
    const ENVIRONMENT_ROUTE = '/dsh-ux-fidelity/api/environment'
    const ENTRY_CHECK_ROUTE = '/dsh-ux-fidelity/api/entry-check'
    const CHECK_ROUTE = '/dsh-ux-fidelity/api/check'
    const EXPLORE_ROUTE = '/dsh-ux-fidelity/api/explore'
    const EXPLORE_LIMIT_FIELDS = ['maxDepth', 'maxActionsPerState', 'maxStates', 'maxDurationMs']
    const EXPLORE_LIMIT_LABELS = {
      maxDepth: 'exploreRangeMaxDepth',
      maxActionsPerState: 'exploreRangeMaxActions',
      maxStates: 'exploreRangeMaxStates',
      maxDurationMs: 'exploreRangeMaxDuration',
    }
    const LAST_PROJECT_KEY = 'dsh-ux-fidelity.last-project'
    const USE_CONFIG_KEY = 'dsh-ux-fidelity.use-project-config'
    const PANEL_SESSION_KEY = 'dsh-ux-fidelity.panel-state.v1'
    const PANEL_SESSION_VERSION = 1

    const EMPTY_FORM = Object.freeze({
      designUrl: '',
      appUrl: '',
      width: '1440',
      height: '900',
      locale: 'zh-CN',
      colorScheme: 'light',
    })
    const EMPTY_MAPPING = Object.freeze({
      designSelector: '',
      appSelector: '',
      designActions: '',
      appActions: '',
      appliedPage: null,
    })
    // Validation errors used to be stored as an inline notice. Drop those
    // values when restoring a panel session saved by an older client, so a
    // refresh does not bring back the old "fix the highlighted fields" text.
    const LEGACY_FIX_FIELDS = new Set([
      '请先修正标出的字段。',
      'Fix the highlighted fields first.',
    ])

    const STEPS = [
      { key: 'stepEntry' },
      { key: 'stepPages' },
      { key: 'stepCompare' },
    ]

    const ACTION_TYPES = new Set(['click', 'fill', 'press', 'waitFor', 'wait'])
    const ACTION_STATES = new Set(['attached', 'detached', 'hidden', 'visible'])
    const ENTRY_FIELD_IDS = {
      designUrl: 'dsh-df-design-url',
      appUrl: 'dsh-df-app-url',
      width: 'dsh-df-width',
      height: 'dsh-df-height',
      locale: 'dsh-df-locale',
    }
    const MAPPING_FIELD_IDS = {
      designSelector: 'dsh-df-design-selector',
      appSelector: 'dsh-df-app-selector',
      designActions: 'dsh-df-design-actions',
      appActions: 'dsh-df-app-actions',
    }

    const zh = {
      sidebarLabel: 'UX还原度检查',
      eyebrow: 'UX FIDELITY',
      title: 'UX还原度检查',
      subtitle: '打开页面会先自动检查运行环境；准备好项目、入口和截图条件后再运行对比分析。',
      flowLabel: '准备流程',
      flowActionsLabel: '流程操作',
      stepEntry: '入口配置',
      stepPages: '页面与状态',
      stepCompare: '对比分析',
      stepDone: '已完成',
      projectTitle: '项目与入口',
      projectIntro: '选择实际的前端项目。项目配置不是必填项，下面的入口和截图条件可以直接填写。',
      projectConfigSwitch: '使用项目配置（可选）',
      projectConfigHelp: '打开并填写项目根目录后，可读取和保存该目录下的 dsh-ux-fidelity.config.json。',
      projectConfigOffHint: '关闭后不读写配置文件；下面的入口和截图条件只在当前页面生效，不会保存。',
      projectConfigOffDirtyHint: '项目配置已关闭；当前填写包含未保存的修改，只在当前页面生效。',
      projectLabel: '项目根目录',
      projectPlaceholder: '选择项目目录，或输入绝对路径',
      workspaceLabel: 'DSH 工作区',
      workspacePlaceholder: '选择工作区…',
      workspaceHelp: '从 DSH 工作区快速填入项目根目录；monorepo 的子项目请用“选择目录”或输入路径。',
      pickDirectory: '选择目录',
      readConfig: '读取配置',
      reading: '读取中…',
      configFile: '配置文件',
      configFileUnloaded: '读取后显示',
      configFileExists: '已存在',
      configFileNew: '保存后创建',
      loadedExisting: '已读取现有配置。',
      loadedDefaults: '还没有配置文件，已显示默认值；填写后保存即可创建。',
      entryTitle: '设计稿与实现页面',
      entryIntro: '两个地址都是必填项：设计稿是用于对照的原型，实现页面是实际运行中的前端页面，请区分并注意不要填反。',
      designLabel: '设计稿地址',
      designRole: '原型 · 对照参照',
      designHelp: '本地 HTML 路径、file:// URL 或可访问的设计页面地址。',
      designPlaceholder: 'file:///path/to/design.html',
      appLabel: '实现页面地址',
      appRole: '运行中 · 待检查',
      appHelp: '已经运行起来、浏览器可以直接访问的页面。',
      appPlaceholder: 'http://localhost:5173/page',
      requiredLabel: '必填',
      exampleLabel: '示例',
      checkingEntry: '正在检查地址…',
      entryCheckInvalid: '地址格式无效。',
      entryCheckUnsupported: '仅支持 http(s)、file:// 或本地绝对路径。',
      entryCheckFileMissing: '文件不存在，请检查路径。',
      entryCheckFileDirectory: '这是一个目录，请填写 HTML 文件。',
      entryCheckFileUnreadable: '文件无法读取，请检查访问权限。',
      entryCheckHttpStatus: '返回 HTTP {status}，请检查地址和路由。',
      entryCheckConnectionRefused: '无法连接，服务可能尚未启动。',
      entryCheckDns: '域名无法解析，请检查地址拼写。',
      entryCheckTimeout: '访问超时，请确认服务和网络可达。',
      entryCheckTls: 'HTTPS 证书校验失败。',
      entryCheckUnreachable: '主机或网络不可达，请检查地址和网络。',
      entryCheckConnectionReset: '连接被重置，请检查服务状态。',
      entryCheckNetwork: '访问失败：{detail}',
      entryCheckLine: '{label}：{message}',
      entryCheckFailed: '地址检查失败：{detail}',
      entryCheckInvalidResponse: '地址检查服务返回了无效结果。',
      captureTitle: '截图条件',
      captureIntro: '两边使用同一组视口、语言和外观设置。',
      widthLabel: '宽度',
      heightLabel: '高度',
      localeLabel: '语言',
      colorSchemeLabel: '外观',
      lightLabel: '浅色',
      darkLabel: '深色',
      notLoaded: '填写项目根目录并读取配置后才能保存项目配置。',
      chosenNotLoaded: '项目路径已填写；点“读取配置”后即可编辑和保存。',
      saveButton: '保存配置',
      saving: '保存中…',
      saveFailed: '保存失败',
      readFailed: '读取失败',
      pickFailed: '选择目录失败',
      saved: '配置已保存。',
      unsaved: '有未保存的修改。',
      configConflict: '配置文件已被其他操作更新，请先读取最新配置后再保存。',
      discardBody: '有未保存的修改。继续读取或切换项目会丢弃这些修改。',
      discardContinue: '继续并丢弃',
      discardCancel: '取消',
      switchHint: '项目目录已修改；读取配置后切换到新项目。',
      projectRequired: '请先选择项目目录。',
      designRequired: '请填写设计稿地址。',
      designInvalid: '设计稿地址必须是 http(s)、file:// URL 或本地绝对路径。',
      appRequired: '请填写实现页面地址。',
      appInvalid: '实现页面地址必须是 http(s)、file:// URL 或本地绝对路径。',
      invalidWidth: '宽度必须是 320–3840 之间的整数。',
      invalidHeight: '高度必须是 240–3000 之间的整数。',
      invalidLocale: '语言不能为空。',
      envIntro: '检查运行对比所需的依赖和浏览器。只做检测，不会自动安装或修改环境。',
      envChecking: '检查中…',
      envCheckingTitle: '正在检查运行环境',
      envCheckingBody: '正在检测 playwright-core 和浏览器，可能需要几秒钟。只做检测，不会自动安装或修改环境。',
      envBlockedTitle: '运行环境未就绪',
      envReadySummary: '环境已就绪',
      envNotReadySummary: '环境未就绪',
      envRetry: '重新检测',
      envViewConfig: '查看配置',
      envDetails: '查看详情',
      envInvalidResponse: '检测服务返回了无效结果。',
      envChannel: '浏览器 channel',
      envNotReady: '环境未就绪，请按下面的提示处理后重新检查。',
      envCheckFailed: '环境检查失败',
      envItemPlaywright: 'playwright-core',
      envItemBrowser: '浏览器',
      envItemPlaywrightOk: '已安装，可以加载。',
      envItemPlaywrightMissing: '未安装或无法加载 playwright-core。',
      envItemBrowserOk: '浏览器可以启动。',
      envItemBrowserError: '无法启动浏览器。请确认已安装 Google Chrome，或在插件配置中修改 browserChannel。',
      envItemBrowserSkipped: '缺少 playwright-core，暂未检查浏览器。',
      envStatusOk: '通过',
      envStatusFail: '未通过',
      envStatusSkip: '跳过',
      envInstallCommand: '安装命令',
      envDownload: '官方下载',
      envDetail: '详情',
      nextStep: '下一步',
      previousStep: '上一步',
      pagesTitle: '页面与状态',
      pagesIntro: '选择要对比的设计稿画面，再确认实现页面能显示相同内容。不配置时，直接对比两边的入口。',
      exploreTitle: '选择设计稿画面',
      exploreIntro: '自动点击设计稿中的可见控件，找出可以对比的页面和弹窗。',
      exploreStart: '自动分析设计稿',
      exploreRerun: '重新分析',
      exploreRetry: '重新分析',
      exploreRange: '分析范围',
      exploreRangeValues: '{maxDepth} 步 · 每界面 {maxActionsPerState} 个控件 · 最多 {maxStates} 个界面 · {maxDurationMs} 秒',
      exploreRangeUsed: '本次参数',
      exploreRangePrevious: '上次成功分析的参数',
      exploreRangeNext: '改动将在下次分析生效。',
      exploreRangeLoading: '正在读取分析参数…',
      exploreRangeLoadError: '无法读取分析参数。',
      exploreRangeRetry: '重试读取参数',
      exploreRangeReset: '恢复插件默认值',
      exploreRangeSave: '保存为项目默认',
      exploreRangeCreate: '保存入口与项目默认值',
      exploreRangeSaved: '已保存项目分析默认值。',
      exploreRangeLocal: '当前参数只用于此标签页。启用并读取项目配置后可保存为项目默认。',
      exploreRangeAllowed: '范围 {min}–{max}，插件默认 {value}。',
      exploreRangeInvalid: '请输入 {min}–{max} 范围内的整数。',
      exploreRangeInvalidTime: '请输入 {min}–{max} 秒，最多保留三位小数。',
      exploreRangeEntryOnly: '0 步只采集入口截图。',
      exploreRangeMaxDepth: '从入口最多点击（步）',
      exploreRangeMaxActions: '每个界面最多尝试的控件数',
      exploreRangeMaxStates: '最多保留的界面数（含入口）',
      exploreRangeMaxDuration: '最长探索时间（秒）',
      exploreRangeAdjust: '调整 {field}',
      explorePartialScan: '部分界面达到页面元素扫描上限。',
      explorePartialScanCount: '部分界面达到 {n} 个页面元素的扫描上限。',
      exploreRunning: '正在分析…',
      exploreRunningHint: '正在自动点击设计稿并记录页面状态，复杂页面可能需要几十秒到几分钟。',
      exploreEnvNotReady: '运行环境未就绪，暂时不能分析设计稿。',
      exploreDesignRequired: '请先填写有效的设计稿地址。',
      exploreFailed: '分析失败',
      exploreInvalidResponse: '分析服务返回了无效的结果。',
      exploreSummary: '发现 {n} 个界面，其中 {overlays} 个含弹窗',
      exploreEntryBadge: '入口',
      exploreOverlayBadge: '弹窗',
      exploreDepthBadge: '{n} 次点击',
      exploreEntryPath: '从入口直接开始，无需动作',
      exploreApply: '选择此页面进行对比',
      exploreApplyEntry: '选择入口页面进行对比',
      exploreDetails: '分析详情与探索记录',
      exploreDuration: '耗时 {seconds} 秒 · 到达其他界面 {count} 次（含重复到达）',
      exploreSearch: '搜索页面或操作',
      exploreNoMatch: '没有匹配的页面，试试其他关键词。',
      exploreEntryGroup: '入口及直接打开的页面',
      exploreExample: '示例：{name}',
      exploreApplyExample: '用示例进行对比（{name}）',
      exploreExampleHint: '多个操作可到达同类界面。这里只预览和采用下方所示的示例路径，其他入口的数据可能不同。',
      exploreRelated: '查看示例',
      exploreRevisit: '与 {id} 同类，内容可能不同',
      exploreReplayError: '这条路径重放失败，请核对操作后手动配置。',
      exploreApplied: '已选为对比目标',
      exploreReplace: '这会替换已填写的设计稿操作，是否继续？',
      exploreClear: '切换到入口会清空已填写的设计稿操作，是否继续？',
      exploreConfirm: '确认切换',
      exploreCancel: '取消',
      targetsTitle: '当前对比目标',
      targetEntry: '入口页面（无需操作）',
      targetCustom: '自定义操作',
      targetOther: '填写或按键 {n} 次',
      targetWait: '仅等待，不操作页面',
      targetInvalid: '操作有误，请检查 JSON',
      targetEdit: '查看或编辑操作',
      targetConfigure: '配置对应操作',
      targetMismatch: '只有一侧配置了页面操作。请确认另一侧打开入口后就能显示相同内容，或补充对应操作。',
      targetCheck: '两侧的操作已分别配置，请确认截图时显示相同页面和数据。',
      mappingAdvanced: '高级设置 · 比较区域与操作 JSON',
      exploreWarnings: '注意',
      exploreNote: '点击缩略图只会预览。选择对比目标后，仅更新设计稿一侧。',
      exploreEmpty: '没有发现可重放的新页面状态。',
      exploreViewsLabel: '分析结果视图',
      exploreViewStates: '页面列表',
      exploreViewMap: '页面关系图',
      exploreViewLog: '探索记录',
      exploreMetricStates: '发现状态',
      exploreMetricOverlays: '含弹层 {n} 个',
      exploreMetricProbes: '尝试点击',
      exploreMetricEdges: '记录 {n} 条动作',
      exploreMetricMerged: '数据变化（已合并）',
      exploreMetricMergedSub: '不生成新状态',
      exploreMetricFailures: '失败',
      exploreMetricFailureSub: '点击 {click} 次 · 路径重放 {replay} 次',
      explorePartial: '可能还有未发现的界面',
      explorePartialTimedOut: '达到时间上限 {n} 秒',
      explorePartialMaxStates: '达到状态上限 {n}',
      explorePartialMaxDepth: '第 {n} 步到达的界面未继续探索。',
      explorePartialMaxActions: '部分界面的候选控件超过 {n} 个。',
      explorePartialUnexpanded: '{n} 个状态未展开',
      exploreSkipped: '被遮挡的候选控件（累计）{blocked} 个；外部跳转 {external} 个（已忽略）。',
      exploreMethodTitle: '这些结果是怎么得到的',
      exploreMethodBody: '每个候选动作都会在一个全新的浏览器上下文中重新打开设计稿：从入口重放到当前状态，确认界面一致后再执行点击。截图来自真实页面，路径由真实点击产生。',
      exploreMethodLimits: '相同结构的界面会合并为一个状态；数据变化只记为动作边，不生成新状态。状态名称是自动取的，可能不准确，请以截图和路径为准。',
      explorePathTitle: '如何进入这个页面',
      explorePathVerified: '路径已复验',
      explorePathUnverified: '路径未复验',
      exploreVerifiedHelp: '探索时曾从入口重新打开并完整重放到该状态，界面结构一致。',
      exploreUnverifiedHelp: '这次探索没有从入口独立重放到该状态并核对；采用前请以截图为准。',
      exploreActionsTitle: '从这里可以进入',
      exploreActionCandidates: '候选动作 {n} 个',
      exploreActionCandidatesExplored: '纳入探索 {n} 个',
      exploreActionTried: '记录尝试 {n} 次',
      exploreNoAttempts: '没有从这个状态继续尝试动作，可能已达到深度、数量或时间上限，或该状态下没有可见控件。',
      exploreActionJson: '查看将填入的动作 JSON',
      exploreScreenshotOpen: '放大截图',
      exploreScreenshotTitle: '状态截图',
      exploreScreenshotUnavailable: '没有可用截图',
      exploreScreenshotAlt: '状态 {id} 的截图',
      exploreScreenshotClose: '关闭截图',
      exploreSelectHint: '选择一个状态查看截图、路径和动作证据。',
      exploreMapHint: '连线表示发现路径，只画产生新状态的点击。回跳、数据变化、失败等动作见“探索记录”。',
      exploreMapOther: '另有 {n} 次点击没有产生新状态或指向已发现的界面。',
      exploreLogHint: '每一行对应一次真实点击：从哪个状态、执行什么动作、得到什么结果。',
      exploreLogLabel: '探索记录',
      exploreLogFrom: '起点状态',
      exploreLogAction: '动作',
      exploreLogResult: '结果',
      exploreLogEmpty: '没有记录到动作边。',
      exploreLogCoverage: '共尝试 {probes} 次点击，记录了 {edges} 条动作结果；其余尝试没有形成边，见上方注意。',
      exploreEffectNavigate: '页面跳转',
      exploreEffectOverlay: '打开弹层',
      exploreEffectState: '界面切换',
      exploreEffectRevisit: '已发现的页面类型',
      exploreEffectData: '数据变化（已合并）',
      exploreEffectNoop: '无变化',
      exploreEffectFailed: '点击失败',
      exploreEffectExternal: '外部跳转（已忽略）',
      exploreEffectBudget: '达到探索上限',
      exploreEffectOther: '其它',
      designSelectorLabel: '设计稿选择器（可选）',
      appSelectorLabel: '实现页面选择器（可选）',
      selectorHelp: '只比较该选择器匹配的元素；建议设计稿和实现两侧同时填写或同时留空。',
      selectorPlaceholder: 'main',
      designActionsLabel: '设计稿动作（可选，JSON 数组）',
      appActionsLabel: '实现页面动作（可选，JSON 数组）',
      actionsHelp: '截图前依次执行。支持 click、fill、press、waitFor、wait；留空表示不执行动作。',
      actionsPlaceholder: '[{"type":"click","selector":"[data-tab=\\"profile\\"]"}]',
      invalidJson: '不是有效的 JSON',
      actionsMustBeArray: '动作必须是 JSON 数组。',
      actionsInvalid: '动作格式不正确，请检查 type、selector、key 和 state。',
      compareTitle: '对比分析',
      compareIntro: '确认入口与截图条件后运行对比。检查会在本机启动无头 Chrome，分别截图并生成报告。',
      compareDesign: '设计稿',
      compareApp: '实现页面',
      compareCapture: '截图条件',
      compareSelectors: '比较区域',
      compareActions: '页面动作',
      compareWholePage: '整个视口',
      compareNoActions: '无',
      runButton: '开始对比',
      rerunButton: '重新对比',
      runningButton: '正在对比…',
      runStarting: '正在启动浏览器并截图对比，请稍候…',
      runEnvNotReady: '运行环境未就绪，暂时不能对比；请打开上方的“查看详情”处理后再重新检测。',
      runEnvChecking: '正在检查运行环境，通过后才能运行对比。',
      runUnsavedHint: '当前填写有未保存的修改；本次对比会直接使用当前页面填写的值，不会写入配置文件。',
      runInlineHint: '未使用项目配置：本次对比会直接使用当前页面填写的值，不会写入配置文件。',
      runFailed: '对比失败',
      runInvalidResponse: '对比服务返回了无效结果。',
      runDone: '对比完成。',
      resultTitle: '对比结果',
      resultDifference: '差异像素',
      resultRegions: '差异区域',
      resultStyleFindings: '样式差异',
      resultWarnings: '注意',
      resultReport: '报告',
      viewReport: '查看报告',
      reportViewerTitle: '对比报告',
      reportViewerClose: '关闭报告',
      reportViewerFrameTitle: '对比报告内容',
      regionsTitle: '主要差异区域',
      toastRegion: '页面提示',
      toastDismiss: '关闭提示',
    }

    const en = {
      sidebarLabel: 'UX fidelity check',
      eyebrow: 'UX FIDELITY',
      title: 'UX fidelity check',
      subtitle: 'The runtime environment is checked automatically on open. Prepare the project, entry points and capture settings before running a comparison.',
      flowLabel: 'Preparation flow',
      flowActionsLabel: 'Flow actions',
      stepEntry: 'Entry setup',
      stepPages: 'Pages & states',
      stepCompare: 'Comparison',
      stepDone: 'done',
      projectTitle: 'Project and entry',
      projectIntro: 'Choose the actual frontend project. Project config is not required, so the entry and capture fields below can be filled in directly.',
      projectConfigSwitch: 'Use project config (optional)',
      projectConfigHelp: 'When on and a project root is entered, the page can read and save dsh-ux-fidelity.config.json there.',
      projectConfigOffHint: 'When off, no config file is read or written; the entry and capture fields below only apply to this page and are not saved.',
      projectConfigOffDirtyHint: 'Project config is off; the current fields include unsaved changes and only apply to this page.',
      projectLabel: 'Project root',
      projectPlaceholder: 'Choose a project directory, or enter an absolute path',
      workspaceLabel: 'DSH workspace',
      workspacePlaceholder: 'Choose a workspace…',
      workspaceHelp: 'Fill the project root from a DSH workspace. For a package inside a monorepo, use Choose directory or enter the path.',
      pickDirectory: 'Choose directory',
      readConfig: 'Read config',
      reading: 'Reading…',
      configFile: 'Config file',
      configFileUnloaded: 'Shown after reading',
      configFileExists: 'Exists',
      configFileNew: 'Created on save',
      loadedExisting: 'Loaded the existing config.',
      loadedDefaults: 'No config file yet; defaults are shown. Fill in the fields and save to create it.',
      entryTitle: 'Design source and app',
      entryIntro: 'Both fields are required: the design source is the prototype to compare against, and the app URL is the running frontend page. Keep them distinct and do not swap them.',
      designLabel: 'Design source',
      designRole: 'Prototype · reference',
      designHelp: 'Local HTML path, file:// URL, or an accessible design page.',
      designPlaceholder: 'file:///path/to/design.html',
      appLabel: 'App URL',
      appRole: 'Running · to check',
      appHelp: 'A page that is already running and can be opened directly by the browser.',
      appPlaceholder: 'http://localhost:5173/page',
      requiredLabel: 'Required',
      exampleLabel: 'Example',
      checkingEntry: 'Checking addresses…',
      entryCheckInvalid: 'The address is invalid.',
      entryCheckUnsupported: 'Only http(s), file://, and absolute local paths are supported.',
      entryCheckFileMissing: 'The file does not exist; check the path.',
      entryCheckFileDirectory: 'This is a directory; choose an HTML file.',
      entryCheckFileUnreadable: 'The file cannot be read; check its permissions.',
      entryCheckHttpStatus: 'Returned HTTP {status}; check the address and route.',
      entryCheckConnectionRefused: 'Connection refused; the service may not be running.',
      entryCheckDns: 'The domain cannot be resolved; check the address spelling.',
      entryCheckTimeout: 'The request timed out; check that the service is running and reachable.',
      entryCheckTls: 'The HTTPS certificate could not be verified.',
      entryCheckUnreachable: 'The host or network is unreachable; check the address and network.',
      entryCheckConnectionReset: 'The connection was reset; check the service.',
      entryCheckNetwork: 'Request failed: {detail}',
      entryCheckLine: '{label}: {message}',
      entryCheckFailed: 'Address check failed: {detail}',
      entryCheckInvalidResponse: 'The address check service returned an invalid result.',
      captureTitle: 'Capture settings',
      captureIntro: 'Both sides use the same viewport, locale and appearance.',
      widthLabel: 'Width',
      heightLabel: 'Height',
      localeLabel: 'Locale',
      colorSchemeLabel: 'Appearance',
      lightLabel: 'Light',
      darkLabel: 'Dark',
      notLoaded: 'Enter a project root and read the config before saving project config.',
      chosenNotLoaded: 'Project path entered; click Read config to edit and save.',
      saveButton: 'Save config',
      saving: 'Saving…',
      saveFailed: 'Save failed',
      readFailed: 'Read failed',
      pickFailed: 'Directory picker failed',
      saved: 'Config saved.',
      unsaved: 'You have unsaved changes.',
      configConflict: 'The config was changed elsewhere. Read the latest config before saving.',
      discardBody: 'You have unsaved changes. Reading or switching projects will discard them.',
      discardContinue: 'Continue and discard',
      discardCancel: 'Cancel',
      switchHint: 'The project directory changed; read the config to switch to the new project.',
      projectRequired: 'Choose a project directory first.',
      designRequired: 'Enter the design source.',
      designInvalid: 'The design source must be an HTTP(S) or file URL, or an absolute local path.',
      appRequired: 'Enter the app URL.',
      appInvalid: 'The app URL must be an HTTP(S) or file URL, or an absolute local path.',
      invalidWidth: 'Width must be an integer between 320 and 3840.',
      invalidHeight: 'Height must be an integer between 240 and 3000.',
      invalidLocale: 'Locale cannot be empty.',
      envIntro: 'Check the dependencies and browser needed for a comparison. This only probes the environment; it never installs or changes anything.',
      envChecking: 'Checking…',
      envCheckingTitle: 'Checking the runtime environment',
      envCheckingBody: 'Checking playwright-core and the browser. This may take a few seconds. This only probes the environment; it never installs or changes anything.',
      envBlockedTitle: 'Runtime environment not ready',
      envReadySummary: 'Environment ready',
      envNotReadySummary: 'Environment not ready',
      envRetry: 'Check again',
      envViewConfig: 'View setup',
      envDetails: 'View details',
      envInvalidResponse: 'The environment check returned an invalid result.',
      envChannel: 'Browser channel',
      envNotReady: 'Environment is not ready. Follow the guidance below, then check again.',
      envCheckFailed: 'Environment check failed',
      envItemPlaywright: 'playwright-core',
      envItemBrowser: 'Browser',
      envItemPlaywrightOk: 'Installed and can be loaded.',
      envItemPlaywrightMissing: 'playwright-core is missing or cannot be loaded.',
      envItemBrowserOk: 'The browser can start.',
      envItemBrowserError: 'The browser cannot start. Confirm Google Chrome is installed or change browserChannel in the plugin config.',
      envItemBrowserSkipped: 'Skipped because playwright-core is missing.',
      envStatusOk: 'Passed',
      envStatusFail: 'Failed',
      envStatusSkip: 'Skipped',
      envInstallCommand: 'Install command',
      envDownload: 'Official download',
      envDetail: 'Details',
      nextStep: 'Next',
      previousStep: 'Previous',
      pagesTitle: 'Pages & states',
      pagesIntro: 'Choose a design view and check that the app shows the same content. By default, both start at their entry pages.',
      exploreTitle: 'Choose a design view',
      exploreIntro: 'Click through visible controls automatically to discover pages and dialogs.',
      exploreStart: 'Analyze design source',
      exploreRerun: 'Analyze again',
      exploreRetry: 'Analyze again',
      exploreRange: 'Exploration limits',
      exploreRangeValues: '{maxDepth} steps · {maxActionsPerState} controls per view · up to {maxStates} views · {maxDurationMs} s',
      exploreRangeUsed: 'Limits used',
      exploreRangePrevious: 'Limits used in the last successful analysis',
      exploreRangeNext: 'Changes apply to the next analysis.',
      exploreRangeLoading: 'Loading exploration limits…',
      exploreRangeLoadError: 'Could not load exploration limits.',
      exploreRangeRetry: 'Retry loading limits',
      exploreRangeReset: 'Restore plugin defaults',
      exploreRangeSave: 'Save as project defaults',
      exploreRangeCreate: 'Save entry points and project defaults',
      exploreRangeSaved: 'Project exploration defaults saved.',
      exploreRangeLocal: 'These limits apply to this tab. Enable and load project config to save them as project defaults.',
      exploreRangeAllowed: 'Range {min}–{max}, plugin default {value}.',
      exploreRangeInvalid: 'Enter an integer from {min} to {max}.',
      exploreRangeInvalidTime: 'Enter {min}–{max} seconds with up to three decimal places.',
      exploreRangeEntryOnly: 'Use 0 to capture only the entry view.',
      exploreRangeMaxDepth: 'Maximum clicks from the entry',
      exploreRangeMaxActions: 'Maximum controls tried per view',
      exploreRangeMaxStates: 'Maximum views to keep (including the entry)',
      exploreRangeMaxDuration: 'Maximum exploration time (seconds)',
      exploreRangeAdjust: 'Adjust {field}',
      explorePartialScan: 'Some views hit the page element scan limit.',
      explorePartialScanCount: 'Some views hit the scan limit of {n} page elements.',
      exploreRunning: 'Analyzing…',
      exploreRunningHint: 'Clicking through the design source and recording page states. Complex prototypes can take tens of seconds to a few minutes.',
      exploreEnvNotReady: 'The runtime environment is not ready, so the design source cannot be analyzed yet.',
      exploreDesignRequired: 'Fill in a valid design source first.',
      exploreFailed: 'Analysis failed',
      exploreInvalidResponse: 'The analysis service returned an invalid result.',
      exploreSummary: 'Found {n} views, including {overlays} with overlays',
      exploreEntryBadge: 'Entry',
      exploreOverlayBadge: 'Overlay',
      exploreDepthBadge: 'Clicks: {n}',
      exploreEntryPath: 'Starts at the entry with no actions',
      exploreApply: 'Use this view for comparison',
      exploreApplyEntry: 'Compare the entry page',
      exploreDetails: 'Analysis details and activity log',
      exploreDuration: '{seconds} s elapsed · {count} transitions including revisits',
      exploreSearch: 'Search pages or actions',
      exploreNoMatch: 'No matching pages. Try a different search.',
      exploreEntryGroup: 'Entry and directly linked pages',
      exploreExample: 'Example: {name}',
      exploreApplyExample: 'Compare this example ({name})',
      exploreExampleHint: 'Several actions reach this type of view. Only the example path below is previewed and applied. Other paths may show different data.',
      exploreRelated: 'Preview example',
      exploreRevisit: 'Same view type as {id}; content may differ',
      exploreReplayError: 'Replay failed. Check this path and configure the actions manually.',
      exploreApplied: 'Selected for comparison',
      exploreReplace: 'Replace your existing design actions?',
      exploreClear: 'Returning to the entry will clear your design actions. Continue?',
      exploreConfirm: 'Confirm change',
      exploreCancel: 'Cancel',
      targetsTitle: 'Current comparison targets',
      targetEntry: 'Entry page (no actions)',
      targetCustom: 'Custom actions',
      targetOther: 'Fill or key actions: {n}',
      targetWait: 'Wait only, no interaction',
      targetInvalid: 'Invalid actions. Check the JSON.',
      targetEdit: 'Review or edit actions',
      targetConfigure: 'Configure matching actions',
      targetMismatch: 'Only one side has interactions. Check that the other entry already shows the same content or configure matching actions.',
      targetCheck: 'Both sides have actions. Check that they show the same page and data at capture time.',
      mappingAdvanced: 'Advanced · Compared regions and action JSON',
      exploreWarnings: 'Notes',
      exploreNote: 'Thumbnails only preview a view. Choosing a target changes the design side only.',
      exploreEmpty: 'No replayable new page state was discovered.',
      exploreViewsLabel: 'Analysis result views',
      exploreViewStates: 'Pages',
      exploreViewMap: 'Page map',
      exploreViewLog: 'Explore log',
      exploreMetricStates: 'States found',
      exploreMetricOverlays: '{n} overlays',
      exploreMetricProbes: 'Clicks tried',
      exploreMetricEdges: '{n} recorded actions',
      exploreMetricMerged: 'Data changes (merged)',
      exploreMetricMergedSub: 'No new state',
      exploreMetricFailures: 'Failures',
      exploreMetricFailureSub: 'click {click} · path replay {replay}',
      explorePartial: 'Some views may be missing',
      explorePartialTimedOut: 'time limit {n}s',
      explorePartialMaxStates: 'state limit {n}',
      explorePartialMaxDepth: 'Views reached on step {n} were not explored further.',
      explorePartialMaxActions: 'Some views had more than {n} candidate controls.',
      explorePartialUnexpanded: '{n} states not expanded',
      exploreSkipped: 'Blocked controls (cumulative) {blocked}; external navigations {external} (ignored).',
      exploreMethodTitle: 'How these results were produced',
      exploreMethodBody: 'Each candidate action reopens the design source in a fresh browser context, replays the path from the entry to the current state, verifies the interface, then clicks. Screenshots come from the real page; paths come from real clicks.',
      exploreMethodLimits: 'Structurally identical interfaces merge into one state; data-only changes become edges instead of states. State names are generated automatically and may be inaccurate; use the screenshot and path as evidence.',
      explorePathTitle: 'How to reach this view',
      explorePathVerified: 'Path re-verified',
      explorePathUnverified: 'Path not re-verified',
      exploreVerifiedHelp: 'The explorer reopened the design source from the entry and replayed this exact path; the interface matched.',
      exploreUnverifiedHelp: 'This run did not independently replay this full path; check the screenshot before using it.',
      exploreActionsTitle: 'Where you can go from here',
      exploreActionCandidates: '{n} candidate actions',
      exploreActionCandidatesExplored: '{n} explored',
      exploreActionTried: '{n} recorded trials',
      exploreNoAttempts: 'No actions were tried from this state. It may have reached a depth, count or time limit, or have no visible controls.',
      exploreActionJson: 'Show the action JSON to apply',
      exploreScreenshotOpen: 'Open screenshot',
      exploreScreenshotTitle: 'State screenshot',
      exploreScreenshotUnavailable: 'No screenshot available',
      exploreScreenshotAlt: 'Screenshot of state {id}',
      exploreScreenshotClose: 'Close screenshot',
      exploreSelectHint: 'Select a state to see its screenshot, path and action evidence.',
      exploreMapHint: 'Lines show the discovery path and only draw clicks that produced a new state. Revisits, data changes and failures are in the explore log.',
      exploreMapOther: '{n} more clicks did not produce a new state or led to an already discovered interface.',
      exploreLogHint: 'Each row is one real click: which state it started from, what was clicked, and what happened.',
      exploreLogLabel: 'Explore log',
      exploreLogFrom: 'From state',
      exploreLogAction: 'Action',
      exploreLogResult: 'Result',
      exploreLogEmpty: 'No action edges were recorded.',
      exploreLogCoverage: '{probes} clicks were tried and {edges} action results recorded; the rest produced no edge, see the notes above.',
      exploreEffectNavigate: 'Page navigation',
      exploreEffectOverlay: 'Overlay opened',
      exploreEffectState: 'View changed',
      exploreEffectRevisit: 'Known view type',
      exploreEffectData: 'Data change (merged)',
      exploreEffectNoop: 'No change',
      exploreEffectFailed: 'Click failed',
      exploreEffectExternal: 'External navigation (ignored)',
      exploreEffectBudget: 'Exploration limit reached',
      exploreEffectOther: 'Other',
      designSelectorLabel: 'Design selector (optional)',
      appSelectorLabel: 'App selector (optional)',
      selectorHelp: 'Compare only the element this selector matches; fill both sides or leave both empty.',
      selectorPlaceholder: 'main',
      designActionsLabel: 'Design actions (optional, JSON array)',
      appActionsLabel: 'App actions (optional, JSON array)',
      actionsHelp: 'Run in order before capture. Supports click, fill, press, waitFor, wait; leave empty for no actions.',
      actionsPlaceholder: '[{"type":"click","selector":"[data-tab=\\"profile\\"]"}]',
      invalidJson: 'Not valid JSON',
      actionsMustBeArray: 'Actions must be a JSON array.',
      actionsInvalid: 'Invalid action: check type, selector, key and state.',
      compareTitle: 'Comparison',
      compareIntro: 'Confirm the entry points and capture settings, then run the comparison. A headless Chrome captures both sides locally and writes a report.',
      compareDesign: 'Design',
      compareApp: 'App',
      compareCapture: 'Capture settings',
      compareSelectors: 'Compared region',
      compareActions: 'Page actions',
      compareWholePage: 'Whole viewport',
      compareNoActions: 'None',
      runButton: 'Run comparison',
      rerunButton: 'Run again',
      runningButton: 'Comparing…',
      runStarting: 'Starting the browser, capturing and comparing. This can take a few seconds to half a minute…',
      runEnvNotReady: 'The runtime environment is not ready, so a comparison cannot run yet. Open "View details" above, resolve it, then check again.',
      runEnvChecking: 'The runtime environment is still being checked. A comparison can run after it passes.',
      runUnsavedHint: 'The current fields have unsaved changes. This run uses the current values and does not write the config file.',
      runInlineHint: 'Project config is off. This run uses the values on this page and does not write the config file.',
      runFailed: 'Comparison failed',
      runInvalidResponse: 'The comparison service returned an invalid result.',
      runDone: 'Comparison complete.',
      resultTitle: 'Result',
      resultDifference: 'Changed pixels',
      resultRegions: 'Difference regions',
      resultStyleFindings: 'Style findings',
      resultWarnings: 'Notes',
      resultReport: 'Report',
      viewReport: 'View report',
      reportViewerTitle: 'Comparison report',
      reportViewerClose: 'Close report',
      reportViewerFrameTitle: 'Comparison report content',
      regionsTitle: 'Top difference regions',
      toastRegion: 'Page notifications',
      toastDismiss: 'Dismiss notification',
    }

    const CSS = `
.dsh-df-page {
  height: 100%;
  overflow-y: auto;
  box-sizing: border-box;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
}
.dsh-df-inner {
  width: 100%;
  max-width: 1000px;
  margin: 0 auto;
  padding: 28px 24px 48px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  box-sizing: border-box;
}
.dsh-df-header { display: flex; flex-direction: column; gap: 6px; }
.dsh-df-header-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px 20px;
}
.dsh-df-header-main { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
.dsh-df-eyebrow {
  margin: 0;
  color: var(--dsw-alias-brand-primary);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: .14em;
}
.dsh-df-title { margin: 0; font-size: 24px; line-height: 1.25; font-weight: 600; }
.dsh-df-subtitle {
  max-width: 760px;
  margin: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 13px;
  line-height: 1.6;
}
.dsh-df-flow {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 4px;
  border-radius: var(--dsw-radius-lg, 12px);
  background: var(--dsw-alias-bg-module-platform);
}
.dsh-df-steps {
  display: flex;
  flex: 1 1 auto;
  flex-wrap: wrap;
  gap: 2px;
  min-width: 0;
  margin: 0;
  padding: 0;
  list-style: none;
}
.dsh-df-step {
  display: flex;
  flex: none;
}
.dsh-df-step-button {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 34px;
  padding: 0 12px;
  border: .5px solid transparent;
  border-radius: var(--dsw-radius-md, 10px);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 12px;
  line-height: 1;
  white-space: nowrap;
  box-sizing: border-box;
  cursor: pointer;
}
.dsh-df-step-button:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, transparent);
  outline-offset: 1px;
}
.dsh-df-step-button:disabled {
  opacity: .45;
  cursor: not-allowed;
}
.dsh-df-step:not(.is-current) .dsh-df-step-button:hover:not(:disabled) {
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 6%, transparent);
  color: var(--dsw-alias-label-primary);
}
.dsh-df-step.is-current .dsh-df-step-button {
  border-color: var(--dsw-alias-border-l3);
  background: var(--dsw-alias-bg-layer-3);
  color: var(--dsw-alias-label-primary);
  font-weight: 500;
  cursor: default;
}
.dsh-df-step.is-done .dsh-df-step-no {
  color: var(--dsw-alias-state-success-primary);
}
.dsh-df-step.is-current .dsh-df-step-no {
  color: var(--dsw-alias-brand-primary);
}
.dsh-df-step-done {
  color: var(--dsw-alias-state-success-primary);
  font-size: 11px;
  line-height: 1;
}
.dsh-df-step-no {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border: 1px solid currentColor;
  border-radius: 50%;
  font-size: 11px;
  line-height: 1;
}
.dsh-df-flow-actions {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}
.dsh-df-flow-actions .dsh-df-button { min-width: 92px; }
.dsh-df-card {
  padding: 22px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 14px;
  background: var(--dsw-alias-bg-layer-1);
}
.dsh-df-card-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 6px;
}
.dsh-df-card-title { margin: 0; font-size: 18px; line-height: 1.4; font-weight: 600; }
.dsh-df-copy { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 12.5px; line-height: 1.65; }
.dsh-df-group { margin-top: 20px; padding-top: 20px; border-top: 1px solid var(--dsw-alias-border-l1); }
.dsh-df-group:first-of-type { margin-top: 16px; padding-top: 0; border-top: 0; }
.dsh-df-group-title { margin: 0 0 3px; font-size: 13px; font-weight: 600; }
.dsh-df-row { display: flex; align-items: flex-end; flex-wrap: wrap; gap: 10px; }
.dsh-df-project-row { margin-top: 14px; }
.dsh-df-project-field { flex: 1 1 280px; min-width: 0; }
.dsh-df-project-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.dsh-df-switch-row {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  column-gap: 10px;
  row-gap: 2px;
  align-items: center;
}
.dsh-df-switch {
  position: relative;
  display: inline-flex;
  align-items: center;
  width: 40px;
  height: 24px;
  padding: 0;
  box-sizing: border-box;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-2);
  cursor: pointer;
  transition: background .15s ease, border-color .15s ease;
}
.dsh-df-switch-thumb {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--dsw-alias-label-secondary);
  transition: transform .15s ease, background .15s ease;
}
.dsh-df-switch.is-on {
  border-color: var(--dsw-alias-brand-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 20%, var(--dsw-alias-bg-layer-1));
}
.dsh-df-switch.is-on .dsh-df-switch-thumb {
  transform: translateX(16px);
  background: var(--dsw-alias-brand-primary);
}
.dsh-df-switch:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, transparent);
  outline-offset: 2px;
}
.dsh-df-switch:disabled { opacity: .45; cursor: not-allowed; }
.dsh-df-switch-label {
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  font-weight: 500;
  line-height: 1.45;
  cursor: pointer;
  user-select: none;
}
.dsh-df-switch-help {
  grid-column: 2;
  margin: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 1.5;
}
.dsh-df-field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.dsh-df-label { color: var(--dsw-alias-label-primary); font-size: 12px; font-weight: 500; }
.dsh-df-label-row { display: flex; align-items: center; gap: 4px; }
.dsh-df-required-mark { color: var(--dsw-alias-state-error-primary); font-weight: 600; line-height: 1; }
.dsh-df-field-help { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 1.5; }
.dsh-df-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px 16px; margin-top: 12px; }
.dsh-df-wide { grid-column: 1 / -1; }
.dsh-df-entry-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-top: 14px;
}
.dsh-df-entry {
  --dsh-df-entry-accent: var(--dsw-alias-brand-primary);
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  padding: 16px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 12px;
  background: var(--dsw-alias-bg-layer-2);
  transition: border-color 140ms ease, box-shadow 140ms ease;
}
.dsh-df-entry.is-app {
  --dsh-df-entry-accent: var(--dsw-alias-state-success-primary);
}
.dsh-df-entry:focus-within {
  border-color: color-mix(in srgb, var(--dsh-df-entry-accent) 45%, var(--dsw-alias-border-l1));
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--dsh-df-entry-accent) 10%, transparent);
}
.dsh-df-entry-head { display: flex; align-items: center; gap: 10px; min-width: 0; }
.dsh-df-entry-icon {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: color-mix(in srgb, var(--dsh-df-entry-accent) 12%, transparent);
  color: var(--dsh-df-entry-accent);
}
.dsh-df-entry-title { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 8px; min-width: 0; }
.dsh-df-entry-label {
  color: var(--dsw-alias-label-primary);
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
}
.dsh-df-required {
  color: var(--dsw-alias-state-error-primary);
  font-size: 11px;
  font-weight: 600;
  line-height: 1.4;
  white-space: nowrap;
}
.dsh-df-entry-role {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 1.4;
  white-space: nowrap;
}
.dsh-df-entry-role-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--dsh-df-entry-accent);
}
.dsh-df-entry .dsh-df-input { min-height: 38px; padding: 8px 11px; border-radius: 9px; }
.dsh-df-entry .dsh-df-input:focus-visible {
  outline-color: color-mix(in srgb, var(--dsh-df-entry-accent) 55%, transparent);
}
.dsh-df-entry-foot { display: flex; flex-direction: column; gap: 4px; }
.dsh-df-entry-help { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 1.5; }
.dsh-df-entry-example {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 1.5;
}
.dsh-df-entry-example-label { font-weight: 400; }
.dsh-df-entry-example code {
  padding: 1px 5px;
  border-radius: 5px;
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent);
  color: var(--dsw-alias-label-secondary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  overflow-wrap: anywhere;
}
.dsh-df-input, .dsh-df-select {
  width: 100%;
  min-height: 34px;
  padding: 7px 10px;
  box-sizing: border-box;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 8px;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 13px;
  line-height: 18px;
}
.dsh-df-input::placeholder { color: var(--dsw-alias-label-secondary); opacity: .75; }
.dsh-df-input:focus-visible, .dsh-df-select:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, transparent);
  outline-offset: 1px;
}
.dsh-df-input:disabled, .dsh-df-select:disabled { opacity: .5; cursor: not-allowed; }
.dsh-df-textarea {
  min-height: 92px;
  resize: vertical;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  line-height: 1.55;
}
.dsh-df-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 34px;
  padding: 7px 12px;
  box-sizing: border-box;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12.5px;
  line-height: 18px;
  white-space: nowrap;
  cursor: pointer;
}
.dsh-df-button:hover:not(:disabled) {
  border-color: var(--dsw-alias-brand-primary);
  color: var(--dsw-alias-brand-primary);
}
.dsh-df-button:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, transparent);
  outline-offset: 1px;
}
.dsh-df-button:disabled { opacity: .45; cursor: not-allowed; }
.dsh-df-button-primary {
  border-color: transparent;
  background: var(--dsw-alias-button-primary-fill);
  color: var(--dsw-alias-label-primary-foreground);
  font-weight: 500;
}
.dsh-df-button-primary:hover:not(:disabled) {
  border-color: transparent;
  background: var(--dsw-alias-button-primary-hover);
  color: var(--dsw-alias-label-primary-foreground);
}
.dsh-df-button-danger {
  border-color: var(--dsw-alias-state-error-primary);
  color: var(--dsw-alias-state-error-primary);
}
.dsh-df-file-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 1.5;
}
.dsh-df-path {
  max-width: 100%;
  color: var(--dsw-alias-label-secondary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11.5px;
  overflow-wrap: anywhere;
}
.dsh-df-badge {
  display: inline-flex;
  align-items: center;
  padding: 1px 7px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 999px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  white-space: nowrap;
}
.dsh-df-badge.is-new {
  border-color: var(--dsw-alias-state-warn-primary);
  color: var(--dsw-alias-state-warn-primary);
}
.dsh-df-form-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 12px;
}
.dsh-df-gate {
  margin: 10px 0 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 1.55;
}
.dsh-df-notice {
  margin: 10px 0 0;
  padding: 8px 10px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
.dsh-df-notice.is-error {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 35%, transparent);
  color: var(--dsw-alias-state-error-primary);
}
.dsh-df-env-summary {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 8px;
  padding: 5px 7px 5px 10px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-1);
}
.dsh-df-env-summary::before {
  content: '';
  flex: none;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--dsw-alias-label-secondary);
}
.dsh-df-env-summary.is-success {
  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 35%, transparent);
}
.dsh-df-env-summary.is-success::before { background: var(--dsw-alias-state-success-primary); }
.dsh-df-env-summary.is-error {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 35%, transparent);
}
.dsh-df-env-summary.is-error::before { background: var(--dsw-alias-state-error-primary); }
.dsh-df-env-summary-text {
  flex: 0 1 auto;
  min-width: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 1.45;
  overflow-wrap: anywhere;
}
.dsh-df-env-summary .dsh-df-button {
  min-height: 26px;
  padding: 3px 8px;
  border-radius: 999px;
  font-size: 11.5px;
  line-height: 16px;
}
.dsh-df-env-summary.is-success .dsh-df-env-summary-text { color: var(--dsw-alias-state-success-primary); }
.dsh-df-env-summary.is-error .dsh-df-env-summary-text { color: var(--dsw-alias-state-error-primary); }
.dsh-df-env-dialog {
  width: min(560px, calc(100vw - 32px));
  max-height: min(84vh, 760px);
  padding: 0;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 14px;
  background: var(--dsw-alias-bg-overlay);
  color: var(--dsw-alias-label-primary);
  box-shadow: 0 18px 48px rgba(0, 0, 0, .28);
  overflow: hidden;
}
.dsh-df-env-dialog:not([open]) { display: none; }
.dsh-df-env-dialog::backdrop { background: rgba(0, 0, 0, .42); }
.dsh-df-env-dialog-content {
  display: flex;
  flex-direction: column;
  gap: 14px;
  max-height: min(84vh, 760px);
  padding: 20px;
  box-sizing: border-box;
  overflow: auto;
}
.dsh-df-env-dialog-head { display: flex; align-items: flex-start; gap: 12px; }
.dsh-df-env-dialog-title { margin: 0; font-size: 16px; line-height: 1.4; font-weight: 600; }
.dsh-df-env-dialog-copy {
  margin: 6px 0 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 12.5px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}
.dsh-df-env-dialog-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}
.dsh-df-env-dialog-note {
  margin: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 1.55;
}

.dsh-df-report-dialog {
  box-sizing: border-box;
  width: min(1480px, calc(100vw - 24px));
  max-width: none;
  height: min(960px, calc(100vh - 24px));
  max-height: calc(100vh - 24px);
  padding: 0;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 14px;
  background: var(--dsw-alias-bg-overlay);
  color: var(--dsw-alias-label-primary);
  box-shadow: 0 18px 48px rgba(0, 0, 0, .28);
  overflow: hidden;
}
.dsh-df-report-dialog:not([open]) { display: none; }
.dsh-df-report-dialog::backdrop { background: rgba(0, 0, 0, .5); }
.dsh-df-report-dialog-content {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
}
.dsh-df-report-dialog-head {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px 10px 18px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}
.dsh-df-report-dialog-titles {
  display: flex;
  flex: 1 1 auto;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 12px;
  min-width: 0;
}
.dsh-df-report-dialog-title {
  margin: 0;
  font-size: 14px;
  line-height: 1.4;
  font-weight: 600;
  white-space: nowrap;
}
.dsh-df-report-dialog-titles .dsh-df-path {
  flex: 1 1 240px;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dsh-df-report-frame {
  display: block;
  flex: 1 1 auto;
  width: 100%;
  min-height: 0;
  border: 0;
  background: #fff;
}
.dsh-df-env-meta {
  margin: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 1.5;
}
.dsh-df-env-spinner {
  flex: none;
  width: 20px;
  height: 20px;
  margin-top: 2px;
  border: 2px solid var(--dsw-alias-border-l2);
  border-top-color: var(--dsw-alias-brand-primary);
  border-radius: 50%;
  animation: dsh-df-env-spin .9s linear infinite;
}
@keyframes dsh-df-env-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) {
  .dsh-df-env-spinner { animation: none; }
}
.dsh-df-env-list {
  list-style: none;
  margin: 14px 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.dsh-df-env-item {
  padding: 12px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 10px;
  background: var(--dsw-alias-bg-base);
}
.dsh-df-env-item-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.dsh-df-env-item-title { font-size: 12.5px; font-weight: 600; }
.dsh-df-env-badge {
  display: inline-flex;
  align-items: center;
  padding: 1px 7px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 999px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  white-space: nowrap;
}
.dsh-df-env-badge.is-ok {
  border-color: var(--dsw-alias-state-success-primary);
  color: var(--dsw-alias-state-success-primary);
}
.dsh-df-env-badge.is-error {
  border-color: var(--dsw-alias-state-error-primary);
  color: var(--dsw-alias-state-error-primary);
}
.dsh-df-env-message {
  margin: 4px 0 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
.dsh-df-env-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 1.5;
}
.dsh-df-env-command, .dsh-df-env-detail {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11.5px;
  overflow-wrap: anywhere;
}
.dsh-df-env-command {
  padding: 2px 6px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 6px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-primary);
  user-select: all;
}
.dsh-df-env-link {
  color: var(--dsw-alias-brand-primary);
  font-size: 11.5px;
  overflow-wrap: anywhere;
}
.dsh-df-confirm {
  margin-top: 10px;
  padding: 12px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary) 45%, transparent);
  border-radius: 10px;
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 8%, var(--dsw-alias-bg-layer-1));
}
.dsh-df-confirm-copy {
  margin: 0;
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  line-height: 1.55;
}
.dsh-df-confirm-target {
  margin: 8px 0 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.dsh-df-confirm-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 10px;
}
.dsh-df-status {
  flex: 1 1 200px;
  min-width: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
.dsh-df-status.is-error { color: var(--dsw-alias-state-error-primary); }
.dsh-df-status.is-success { color: var(--dsw-alias-state-success-primary); }
.dsh-df-status.is-warn { color: var(--dsw-alias-state-warn-primary); }
.dsh-df-run-status {
  margin: 12px 0 0;
  padding: 8px 10px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-business-primary) 28%, transparent);
  border-radius: 8px;
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 7%, var(--dsw-alias-bg-layer-1));
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
.dsh-df-run-status:empty { display: none; }
.dsh-df-run-status.is-success {
  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 32%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 8%, var(--dsw-alias-bg-layer-1));
  color: var(--dsw-alias-state-success-primary);
}
.dsh-df-run-status.is-error {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 32%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, var(--dsw-alias-bg-layer-1));
  color: var(--dsw-alias-state-error-primary);
}
.dsh-df-hint {
  margin: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 1.55;
}
.dsh-df-explore-toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 12px;
}
.dsh-df-explore-toolbar .dsh-df-hint { flex: 1 1 240px; }
.dsh-df-explore-result {
  container: explore / inline-size;
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 14px;
}
.dsh-df-explore-summary {
  margin: 0;
  color: var(--dsw-alias-label-primary);
  font-size: 12.5px;
  line-height: 1.65;
  overflow-wrap: anywhere;
}
.dsh-df-explore-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.dsh-df-explore-item {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 10px 12px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 10px;
  background: var(--dsw-alias-bg-base);
}
.dsh-df-explore-item-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 8px;
}
.dsh-df-explore-id {
  color: var(--dsw-alias-label-secondary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11.5px;
}
.dsh-df-explore-name {
  min-width: 0;
  color: var(--dsw-alias-label-primary);
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.45;
  overflow-wrap: anywhere;
}
.dsh-df-explore-path {
  margin: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}
.dsh-df-explore-item-foot {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
}
.dsh-df-summary {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 16px;
  padding: 12px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 10px;
  background: var(--dsw-alias-bg-base);
}
.dsh-df-summary-row {
  display: grid;
  grid-template-columns: 88px minmax(0, 1fr);
  gap: 10px;
  align-items: start;
}
.dsh-df-summary-label {
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 1.6;
}
.dsh-df-summary-value {
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}
.dsh-df-result {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin-top: 20px;
  padding-top: 20px;
  border-top: 1px solid var(--dsw-alias-border-l1);
}
.dsh-df-result-title { margin: 0; font-size: 16px; line-height: 1.4; font-weight: 600; }
.dsh-df-metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}
.dsh-df-metric {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 10px;
  background: var(--dsw-alias-bg-base);
}
.dsh-df-metric-label {
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 1.5;
}
.dsh-df-metric-value {
  font-size: 18px;
  font-weight: 600;
  line-height: 1.4;
  overflow-wrap: anywhere;
}
.dsh-df-metric-sub {
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 1.5;
}
.dsh-df-result-summary {
  margin: 0;
  color: var(--dsw-alias-label-primary);
  font-size: 12.5px;
  line-height: 1.65;
  overflow-wrap: anywhere;
}
.dsh-df-result-group { display: flex; flex-direction: column; gap: 6px; }
.dsh-df-result-subtitle { margin: 0; font-size: 12.5px; font-weight: 600; }
.dsh-df-result-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding-left: 18px;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}
.dsh-df-result-region {
  color: var(--dsw-alias-label-primary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11.5px;
}
.dsh-df-result-candidates {
  display: block;
  margin-top: 2px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  overflow-wrap: anywhere;
}
.dsh-df-report-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.dsh-df-result-label {
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
}
.dsh-df-link {
  color: var(--dsw-alias-brand-primary);
  font-size: 12px;
  text-decoration: underline;
  text-underline-offset: 2px;
}
.dsh-df-link:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, transparent);
  outline-offset: 2px;
  border-radius: 4px;
}

button.dsh-df-link {
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.dsh-df-toasts {
  position: fixed;
  top: var(--dsh-frame-overlay-top, 16px);
  left: 50%;
  z-index: 2000;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  width: min(560px, calc(100vw - 32px));
  transform: translateX(-50%);
  pointer-events: none;
}
.dsh-df-toast {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  width: 100%;
  box-sizing: border-box;
  padding: 12px 12px 12px 14px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 38%, transparent);
  border-left: 4px solid var(--dsw-alias-brand-primary);
  border-radius: 12px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-primary);
  box-shadow: 0 14px 40px color-mix(in srgb, var(--dsw-alias-label-primary) 22%, transparent);
  pointer-events: auto;
  animation: dsh-df-toast-in 180ms ease-out;
}
.dsh-df-toast.is-error {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 45%, transparent);
  border-left-color: var(--dsw-alias-state-error-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 9%, var(--dsw-alias-bg-layer-2));
}
.dsh-df-toast.is-success {
  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 45%, transparent);
  border-left-color: var(--dsw-alias-state-success-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 9%, var(--dsw-alias-bg-layer-2));
}
.dsh-df-toast-icon {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--dsw-alias-brand-primary);
  color: var(--dsw-alias-label-primary-foreground);
  font-size: 13px;
  font-weight: 700;
  line-height: 1;
}
.dsh-df-toast.is-error .dsh-df-toast-icon { background: var(--dsw-alias-state-error-primary); }
.dsh-df-toast.is-success .dsh-df-toast-icon { background: var(--dsw-alias-state-success-primary); }
.dsh-df-toast-text {
  flex: 1 1 auto;
  min-width: 0;
  margin: 0;
  font-size: 13px;
  font-weight: 500;
  line-height: 1.55;
  white-space: pre-line;
  overflow-wrap: anywhere;
}
.dsh-df-toast-close {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
}
.dsh-df-toast-close:hover {
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
}
.dsh-df-toast-close:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, transparent);
  outline-offset: 1px;
}
@keyframes dsh-df-toast-in {
  from { opacity: 0; transform: translateY(-8px) scale(.98); }
  to { opacity: 1; transform: translateY(0); }
}
@media (prefers-reduced-motion: reduce) {
  .dsh-df-switch, .dsh-df-switch-thumb { transition: none; }
  .dsh-df-entry { transition: none; }
  .dsh-df-toast { animation: none; }
}
@media (max-width: 720px) {
  .dsh-df-inner { padding: 22px 14px 40px; }
  .dsh-df-title { font-size: 21px; }
  .dsh-df-card { padding: 16px; }
  .dsh-df-card-title { font-size: 17px; }
  .dsh-df-flow { flex-wrap: wrap; gap: 6px; }
  .dsh-df-flow-actions { width: 100%; padding: 0 2px 2px; }
  .dsh-df-form-actions { justify-content: flex-end; }
  .dsh-df-form-actions .dsh-df-button { flex: 1 1 120px; }
  .dsh-df-grid { grid-template-columns: 1fr; }
  .dsh-df-wide { grid-column: auto; }
  .dsh-df-project-actions { width: 100%; }
  .dsh-df-project-actions .dsh-df-button { flex: 1 1 auto; }
  .dsh-df-metrics { grid-template-columns: 1fr; }
  .dsh-df-summary-row { grid-template-columns: 1fr; gap: 2px; }
  .dsh-df-entry-grid { grid-template-columns: 1fr; }
  .dsh-df-toasts { width: calc(100vw - 20px); }
}
.dsh-df-explore-metrics {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  margin-top: 12px;
}
.dsh-df-explore-metric {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: 9px 10px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 10px;
  background: var(--dsw-alias-bg-base);
}
.dsh-df-explore-metric-label {
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 1.45;
}
.dsh-df-explore-metric-value {
  font-size: 17px;
  line-height: 1.35;
  font-weight: 600;
}
.dsh-df-explore-metric-sub {
  color: var(--dsw-alias-label-secondary);
  font-size: 10.5px;
  line-height: 1.45;
  overflow-wrap: anywhere;
}
.dsh-df-explore-meta {
  margin: 8px 0 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
.dsh-df-explore-partial {
  margin: 8px 0 0;
  padding: 8px 10px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary) 35%, transparent);
  border-radius: 8px;
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 8%, var(--dsw-alias-bg-layer-1));
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
.dsh-df-explore-method {
  margin-top: 10px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 1.6;
}
.dsh-df-explore-method summary {
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  cursor: pointer;
}
.dsh-df-explore-method summary:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, transparent);
  outline-offset: 2px;
  border-radius: 4px;
}
.dsh-df-explore-method p {
  margin: 6px 0 0;
  overflow-wrap: anywhere;
}
.dsh-df-explore-method .dsh-df-field-error {
  color: var(--dsw-alias-state-error-primary);
}
.dsh-df-explore-limit-list {
  margin: 4px 0 0;
  padding-inline-start: 18px;
}
.dsh-df-explore-limit-list .dsh-df-link {
  margin-inline-start: 8px;
}
.dsh-df-explore-views {
  display: inline-flex;
  align-self: flex-start;
  flex-wrap: wrap;
  gap: 2px;
  margin-top: 0;
  padding: 3px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 10px;
  background: var(--dsw-alias-bg-base);
}
.dsh-df-explore-view {
  min-height: 30px;
  padding: 4px 10px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 12px;
  line-height: 1.4;
  cursor: pointer;
}
.dsh-df-explore-view:hover {
  color: var(--dsw-alias-label-primary);
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent);
}
.dsh-df-explore-view.is-active {
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-primary);
  font-weight: 500;
}
.dsh-df-explore-view:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, transparent);
  outline-offset: 1px;
}
.dsh-df-explore-workspace {
  display: grid;
  grid-template-columns: minmax(220px, 30%) minmax(0, 1fr);
  gap: 12px;
  align-items: start;
}
.dsh-df-explore-nav {
  min-width: 0;
  max-height: min(74vh, 760px);
  overflow: auto;
  padding: 2px 6px 2px 2px;
}
.dsh-df-explore-nav h4 {
  margin: 12px 0 6px;
  font-size: 12px;
  color: var(--dsw-alias-label-secondary);
  overflow-wrap: anywhere;
}
.dsh-df-explore-nav section:first-child h4 { margin-top: 0; }
.dsh-df-explore-toolbar .dsh-df-input {
  width: min(100%, 240px);
  margin-left: auto;
}
.dsh-df-explore-progress {
  width: 100%;
  height: 6px;
  accent-color: var(--dsw-alias-brand-primary);
}
.dsh-df-targets {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
  gap: 12px;
  margin-top: 10px;
}
.dsh-df-target {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  overflow-wrap: anywhere;
  padding: 12px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-base);
  border-radius: 10px;
  font-size: 13px;
}
.dsh-df-explore-card {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 10px;
  background: var(--dsw-alias-bg-base);
  overflow: hidden;
}
.dsh-df-explore-card.is-selected {
  border-color: var(--dsw-alias-brand-primary);
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--dsw-alias-brand-primary) 35%, transparent);
}
.dsh-df-explore-card-main {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  width: 100%;
  padding: 8px;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.dsh-df-explore-card-main:hover {
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 4%, transparent);
}
.dsh-df-explore-card-main:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, transparent);
  outline-offset: -2px;
}
.dsh-df-explore-card-thumb {
  flex: 0 0 68px;
  aspect-ratio: 16 / 10;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 7px;
  overflow: hidden;
  background: var(--dsw-alias-bg-layer-2);
}
.dsh-df-explore-card-thumb > img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: top center;
}
.dsh-df-explore-card-body {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.dsh-df-explore-verified {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--dsw-alias-state-success-primary);
  font-size: 10.5px;
  line-height: 1.4;
}
.dsh-df-explore-verified-dot {
  flex: none;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}
.dsh-df-explore-image-missing {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  min-height: 70px;
  padding: 8px;
  box-sizing: border-box;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 1.45;
  text-align: center;
}
.dsh-df-explore-detail {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  padding: 13px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 12px;
  background: var(--dsw-alias-bg-base);
}
.dsh-df-explore-detail-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
}
.dsh-df-explore-detail-title {
  display: flex;
  flex: 1 1 220px;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.dsh-df-explore-detail-name {
  margin: 0;
  font-size: 15px;
  line-height: 1.4;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.dsh-df-explore-detail-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.dsh-df-explore-detail-shot {
  position: relative;
  display: block;
  width: 100%;
  padding: 0;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 10px;
  overflow: hidden;
  background: var(--dsw-alias-bg-layer-2);
  cursor: zoom-in;
}
.dsh-df-explore-detail-shot:disabled {
  opacity: .75;
  cursor: default;
}
.dsh-df-explore-detail-shot:hover:not(:disabled) {
  border-color: var(--dsw-alias-brand-primary);
}
.dsh-df-explore-detail-shot:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, transparent);
  outline-offset: 2px;
}
.dsh-df-explore-hero-image {
  display: block;
  width: 100%;
  max-height: min(50vh, 520px);
  height: auto;
  object-fit: contain;
  background: var(--dsw-alias-bg-layer-2);
}
.dsh-df-explore-detail-shot > .dsh-df-explore-image-missing {
  min-height: 160px;
}
.dsh-df-explore-detail-section {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.dsh-df-explore-detail-section-title {
  margin: 0;
  font-size: 12px;
  line-height: 1.45;
  font-weight: 600;
}
.dsh-df-explore-detail-meta,
.dsh-df-explore-detail-note {
  margin: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
.dsh-df-explore-verification {
  margin: 0;
  padding: 6px 8px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.dsh-df-explore-verification.is-verified {
  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 30%, transparent);
  color: var(--dsw-alias-state-success-primary);
}
.dsh-df-explore-verification.is-unverified {
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 30%, transparent);
  color: var(--dsw-alias-state-warn-primary);
}
.dsh-df-explore-edges {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.dsh-df-explore-edge {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px 7px;
  padding: 6px 8px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-2);
  font-size: 11.5px;
  line-height: 1.5;
}
.dsh-df-explore-edge-action {
  min-width: 0;
  color: var(--dsw-alias-label-primary);
  overflow-wrap: anywhere;
}
.dsh-df-explore-edge .dsh-df-explore-target {
  margin-left: auto;
}
.dsh-df-explore-edge-error {
  flex: 1 1 100%;
  color: var(--dsw-alias-state-error-primary);
  font-size: 11px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.dsh-df-explore-effect {
  display: inline-flex;
  align-items: center;
  padding: 1px 7px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 999px;
  color: var(--dsw-alias-label-secondary);
  font-size: 10.5px;
  line-height: 1.5;
  white-space: nowrap;
}
.dsh-df-explore-effect.is-transition {
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 30%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 7%, transparent);
  color: var(--dsw-alias-brand-primary);
}
.dsh-df-explore-effect.is-data {
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-primary);
}
.dsh-df-explore-effect.is-error {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 32%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 7%, transparent);
  color: var(--dsw-alias-state-error-primary);
}
.dsh-df-explore-effect.is-warn {
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 32%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 7%, transparent);
  color: var(--dsw-alias-state-warn-primary);
}
.dsh-df-explore-effect.is-muted {
  color: var(--dsw-alias-label-secondary);
}
.dsh-df-explore-target {
  padding: 0;
  border: 0;
  background: none;
  color: var(--dsw-alias-brand-primary);
  font: inherit;
  font-size: 11.5px;
  line-height: 1.5;
  text-align: left;
  text-decoration: underline;
  text-underline-offset: 2px;
  cursor: pointer;
  overflow-wrap: anywhere;
}
.dsh-df-explore-target:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, transparent);
  outline-offset: 2px;
  border-radius: 4px;
}
.dsh-df-explore-json {
  border-top: 1px dashed var(--dsw-alias-border-l1);
  padding-top: 8px;
}
.dsh-df-explore-json summary {
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 1.5;
  cursor: pointer;
}
.dsh-df-explore-json summary:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, transparent);
  outline-offset: 2px;
  border-radius: 4px;
}
.dsh-df-explore-json pre {
  max-height: 220px;
  margin: 8px 0 0;
  padding: 10px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 1.5;
  white-space: pre-wrap;
  overflow: auto;
  overflow-wrap: anywhere;
}
.dsh-df-explore-storyboard {
  display: flex;
  align-items: flex-start;
  gap: 0;
  margin: 0;
  padding: 0 0 4px;
  list-style: none;
  overflow-x: auto;
}
.dsh-df-explore-story-step {
  display: flex;
  flex: none;
  align-items: flex-start;
}
.dsh-df-explore-story-node {
  display: flex;
  flex-direction: column;
  width: 128px;
  padding: 0;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-1);
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  overflow: hidden;
}
.dsh-df-explore-story-node.is-current {
  border-color: var(--dsw-alias-brand-primary);
}
.dsh-df-explore-story-node:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, transparent);
  outline-offset: 2px;
}
.dsh-df-explore-story-thumb {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 10;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-2);
}
.dsh-df-explore-story-thumb > img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: top center;
}
.dsh-df-explore-story-caption {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  padding: 5px 7px;
}
.dsh-df-explore-story-name {
  overflow: hidden;
  color: var(--dsw-alias-label-primary);
  font-size: 11px;
  line-height: 1.4;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dsh-df-explore-story-link {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  width: 84px;
  min-height: 80px;
  padding: 4px;
  box-sizing: border-box;
  color: var(--dsw-alias-label-secondary);
  font-size: 10px;
  line-height: 1.35;
  text-align: center;
}
.dsh-df-explore-story-arrow {
  color: var(--dsw-alias-brand-primary);
  font-size: 14px;
  line-height: 1;
}
.dsh-df-explore-story-action {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  overflow-wrap: anywhere;
}
.dsh-df-explore-map-scroll {
  max-height: 540px;
  margin-top: 8px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 10px;
  background-color: var(--dsw-alias-bg-base);
  background-image: radial-gradient(
    color-mix(in srgb, var(--dsw-alias-label-secondary) 16%, transparent) 1px,
    transparent 1.2px
  );
  background-size: 18px 18px;
  overflow: auto;
}
.dsh-df-explore-map-inner {
  position: relative;
  width: max-content;
  min-width: 100%;
  padding: 14px;
  box-sizing: border-box;
}
.dsh-df-explore-map-columns {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: flex-start;
  gap: 52px;
}
.dsh-df-explore-map-column {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: 14px;
  width: 196px;
}
.dsh-df-explore-map-node {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: 196px;
  padding: 0;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 10px;
  overflow: hidden;
  background: var(--dsw-alias-bg-layer-1);
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.dsh-df-explore-map-node:hover {
  border-color: var(--dsw-alias-brand-primary);
}
.dsh-df-explore-map-node.is-path {
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 45%, var(--dsw-alias-border-l1));
}
.dsh-df-explore-map-node.is-selected {
  border-color: var(--dsw-alias-brand-primary);
  box-shadow: 0 0 0 1px var(--dsw-alias-brand-primary);
}
.dsh-df-explore-map-node:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, transparent);
  outline-offset: 2px;
}
.dsh-df-explore-map-thumb {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 10;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-2);
}
.dsh-df-explore-map-thumb > img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: top center;
}
.dsh-df-explore-map-meta {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  padding: 6px 8px;
}
.dsh-df-explore-map-name {
  overflow: hidden;
  color: var(--dsw-alias-label-primary);
  font-size: 11.5px;
  line-height: 1.4;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dsh-df-explore-map-id {
  color: var(--dsw-alias-label-secondary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 10px;
  line-height: 1.4;
}
.dsh-df-explore-map-edges {
  position: absolute;
  inset: 0;
  z-index: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  overflow: visible;
}
.dsh-df-explore-map-edge {
  fill: none;
  stroke: var(--dsw-alias-border-l2);
  stroke-width: 1.5;
}
.dsh-df-explore-map-edge.is-path {
  stroke: var(--dsw-alias-brand-primary);
  stroke-width: 2;
}
.dsh-df-explore-map-empty {
  padding: 8px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
}
.dsh-df-explore-effect-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}
.dsh-df-explore-log-scroll {
  max-height: 520px;
  margin-top: 10px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 10px;
  overflow: auto;
  background: var(--dsw-alias-bg-base);
}
.dsh-df-explore-log {
  width: 100%;
  border-collapse: collapse;
  font-size: 11.5px;
  line-height: 1.5;
}
.dsh-df-explore-log th {
  position: sticky;
  top: 0;
  z-index: 1;
  padding: 7px 10px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
  font-size: 10.5px;
  font-weight: 600;
  text-align: left;
  white-space: nowrap;
}
.dsh-df-explore-log td {
  padding: 7px 10px;
  border-top: 1px solid var(--dsw-alias-border-l1);
  vertical-align: top;
  overflow-wrap: anywhere;
}
.dsh-df-explore-log tbody tr:first-child td {
  border-top: 0;
}
.dsh-df-explore-log-state {
  color: var(--dsw-alias-label-primary);
  font-size: 11px;
}
.dsh-df-explore-log-state code {
  color: var(--dsw-alias-label-secondary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 10.5px;
}
.dsh-df-explore-log-action-title {
  color: var(--dsw-alias-label-primary);
}
.dsh-df-explore-log-selector {
  display: block;
  max-width: 320px;
  margin-top: 2px;
  overflow: hidden;
  color: var(--dsw-alias-label-secondary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 10px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dsh-df-explore-log-result {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px 6px;
}
.dsh-df-explore-log-target {
  font-size: 11px;
}
.dsh-df-explore-log-error {
  flex: 1 1 100%;
  color: var(--dsw-alias-state-error-primary);
  font-size: 10.5px;
  line-height: 1.5;
}
.dsh-df-explore-dialog {
  box-sizing: border-box;
  width: min(1280px, calc(100vw - 24px));
  max-width: none;
  max-height: calc(100vh - 24px);
  padding: 0;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 14px;
  background: var(--dsw-alias-bg-overlay);
  color: var(--dsw-alias-label-primary);
  box-shadow: 0 18px 48px rgba(0, 0, 0, .28);
  overflow: hidden;
}
.dsh-df-explore-dialog:not([open]) { display: none; }
.dsh-df-explore-dialog::backdrop { background: rgba(0, 0, 0, .55); }
.dsh-df-explore-dialog-content {
  display: flex;
  flex-direction: column;
  max-height: calc(100vh - 24px);
}
.dsh-df-explore-dialog-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px 10px 16px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}
.dsh-df-explore-dialog-title {
  margin: 0;
  font-size: 14px;
  line-height: 1.4;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.dsh-df-explore-dialog-body {
  padding: 12px;
  overflow: auto;
  background: var(--dsw-alias-bg-base);
}
.dsh-df-explore-lightbox-img {
  display: block;
  max-width: 100%;
  max-height: 78vh;
  margin: 0 auto;
  object-fit: contain;
  border-radius: 8px;
}
.dsh-df-explore-dialog-body > .dsh-df-explore-image-missing {
  min-height: 240px;
}
@container explore (max-width: 680px) {
  .dsh-df-explore-workspace { grid-template-columns: 1fr; }
  .dsh-df-explore-nav { max-height: 28vh; }
  .dsh-df-explore-toolbar .dsh-df-input { width: 100%; }
  .dsh-df-explore-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@container explore (max-width: 420px) {
  .dsh-df-explore-metrics { grid-template-columns: 1fr; }
  .dsh-df-explore-views { width: 100%; box-sizing: border-box; }
  .dsh-df-explore-view { flex: 1 1 auto; }
  .dsh-df-explore-log-selector { max-width: 180px; }
}
`

    function messageOf(error) {
      return error instanceof Error ? error.message : String(error)
    }

    function formatCount(value) {
      return Number(value || 0).toLocaleString()
    }

    function exploreLimitInputId(key) {
      return `dsh-df-explore-limit-${key}`
    }

    function readExploreLimitDraft(spec, saved, draft = {}) {
      const inputs = {}
      const values = {}
      const invalid = []
      for (const key of EXPLORE_LIMIT_FIELDS) {
        const scale = key === 'maxDurationMs' ? 1000 : 1
        const range = spec[key]
        inputs[key] = draft[key] ?? String((saved?.[key] ?? range.default) / scale)
        const text = inputs[key].trim()
        const number = Number(text)
        const allowed = scale === 1 ? /^\d+$/u : /^(?:\d+(?:\.\d{1,3})?|\.\d{1,3})$/u
        const value = Math.round(number * scale)
        if (!allowed.test(text) || value < range.minimum || value > range.maximum) invalid.push(key)
        else values[key] = value
      }
      return { inputs, values, invalid }
    }

    function exploreRangeText(values, t) {
      return exploreText(t('exploreRangeValues'), { ...values, maxDurationMs: values.maxDurationMs / 1000 })
    }

    function focusFirstError(errors, ids) {
      if (typeof document === 'undefined') return
      for (const key of Object.keys(errors)) {
        const id = ids[key]
        if (!id) continue
        const node = document.getElementById(id)
        if (node && typeof node.focus === 'function') {
          const details = node.closest('details')
          if (details) details.open = true
          node.focus()
          return
        }
      }
    }

    function errorMessages(errors) {
      if (!errors || typeof errors !== 'object') return []
      const messages = []
      for (const key of Object.keys(errors)) {
        const message = errors[key]
        if (typeof message === 'string' && message !== '' && !messages.includes(message)) {
          messages.push(message)
        }
      }
      return messages
    }

    function safeStorageGet(key) {
      try {
        return window.localStorage.getItem(key) ?? ''
      } catch {
        return ''
      }
    }

    function safeStorageSet(key, value) {
      try {
        window.localStorage.setItem(key, value)
      } catch {
        // A browser that blocks local storage must not break the setup page.
      }
    }

    function storedUseConfig() {
      return safeStorageGet(USE_CONFIG_KEY) !== '0'
    }

    function formFromConfig(config) {
      return {
        designUrl: typeof config?.designUrl === 'string' ? config.designUrl : '',
        appUrl: typeof config?.appUrl === 'string' ? config.appUrl : '',
        width: String(config?.width ?? 1440),
        height: String(config?.height ?? 900),
        locale: typeof config?.locale === 'string' && config.locale !== '' ? config.locale : 'zh-CN',
        colorScheme: config?.colorScheme === 'dark' ? 'dark' : 'light',
      }
    }

    function sameForm(a, b) {
      return a.designUrl === b.designUrl
        && a.appUrl === b.appUrl
        && a.width === b.width
        && a.height === b.height
        && a.locale === b.locale
        && a.colorScheme === b.colorScheme
    }

    function designCaptureKey(form) {
      return [
        String(form.designUrl ?? '').trim(),
        String(form.width ?? ''),
        String(form.height ?? ''),
        String(form.locale ?? '').trim(),
        String(form.colorScheme ?? ''),
      ].join('\u0001')
    }

    function isEntryReference(value) {
      if (value.startsWith('/') || /^[A-Za-z]:[\\/]/.test(value) || value.startsWith('\\\\')) {
        return true
      }
      if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(value)) {
        try {
          const parsed = new URL(value)
          return parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'file:'
        } catch {
          return false
        }
      }
      return false
    }

    function validateForm(form, t) {
      const errors = {}
      const designUrl = form.designUrl.trim()
      if (designUrl === '') errors.designUrl = t('designRequired')
      else if (!isEntryReference(designUrl)) errors.designUrl = t('designInvalid')
      const appUrl = form.appUrl.trim()
      if (appUrl === '') errors.appUrl = t('appRequired')
      else if (!isEntryReference(appUrl)) errors.appUrl = t('appInvalid')
      const width = Number(form.width)
      if (!Number.isInteger(width) || width < 320 || width > 3840) errors.width = t('invalidWidth')
      const height = Number(form.height)
      if (!Number.isInteger(height) || height < 240 || height > 3000) errors.height = t('invalidHeight')
      const locale = form.locale.trim()
      if (locale === '') errors.locale = t('invalidLocale')
      return {
        errors,
        patch: {
          designUrl,
          appUrl,
          width,
          height,
          locale,
          colorScheme: form.colorScheme === 'dark' ? 'dark' : 'light',
        },
      }
    }

    function parseMappingInput(mapping, t) {
      const errors = {}
      const parseActions = (field) => {
        const text = mapping[field].trim()
        if (text === '') return undefined
        let value
        try {
          value = JSON.parse(text)
        } catch (error) {
          errors[field] = `${t('invalidJson')}: ${messageOf(error)}`
          return undefined
        }
        if (!Array.isArray(value)) {
          errors[field] = t('actionsMustBeArray')
          return undefined
        }
        const valid = value.every((item) => {
          if (!item || typeof item !== 'object' || Array.isArray(item)) return false
          if (!ACTION_TYPES.has(item.type)) return false
          const hasSelector = typeof item.selector === 'string' && item.selector.trim() !== ''
          if (['click', 'fill', 'waitFor'].includes(item.type) && !hasSelector) return false
          if (item.type === 'press' && (typeof item.key !== 'string' || item.key === '')) return false
          if (item.type === 'waitFor' && item.state !== undefined && !ACTION_STATES.has(item.state)) return false
          return true
        })
        if (!valid) {
          errors[field] = t('actionsInvalid')
          return undefined
        }
        return value
      }
      const designActions = parseActions('designActions')
      const appActions = parseActions('appActions')
      return {
        errors,
        values: {
          designSelector: mapping.designSelector.trim(),
          appSelector: mapping.appSelector.trim(),
          designActions,
          appActions,
        },
      }
    }

    function entryCheckEntryIsValid(entry) {
      return entry !== null
        && typeof entry === 'object'
        && typeof entry.ok === 'boolean'
        && typeof entry.reason === 'string'
    }

    function entryCheckResultIsValid(payload) {
      return payload !== null
        && typeof payload === 'object'
        && typeof payload.ok === 'boolean'
        && payload.entries !== null
        && typeof payload.entries === 'object'
        && entryCheckEntryIsValid(payload.entries.design)
        && entryCheckEntryIsValid(payload.entries.app)
    }

    function entryCheckMessage(entry, t) {
      const status = () => String(entry.status ?? '')
      const detail = () => (typeof entry.detail === 'string' && entry.detail !== '' ? entry.detail : '—')
      switch (entry.reason) {
        case 'invalid': return t('entryCheckInvalid')
        case 'unsupported': return t('entryCheckUnsupported')
        case 'file-missing': return t('entryCheckFileMissing')
        case 'file-directory': return t('entryCheckFileDirectory')
        case 'file-unreadable': return t('entryCheckFileUnreadable')
        case 'http-status': return t('entryCheckHttpStatus').replace('{status}', status)
        case 'connection-refused': return t('entryCheckConnectionRefused')
        case 'dns-not-found': return t('entryCheckDns')
        case 'timeout': return t('entryCheckTimeout')
        case 'tls-error': return t('entryCheckTls')
        case 'unreachable': return t('entryCheckUnreachable')
        case 'connection-reset': return t('entryCheckConnectionReset')
        case 'network-error': return t('entryCheckNetwork').replace('{detail}', detail)
        default: return t('entryCheckInvalid')
      }
    }

    function formatEntryCheckFailure(label, entry, t) {
      return t('entryCheckLine')
        .replace('{label}', () => label)
        .replace('{message}', () => entryCheckMessage(entry, t))
    }

    function checkResultIsValid(payload) {
      return payload !== null
        && typeof payload === 'object'
        && typeof payload.reportPath === 'string'
        && typeof payload.reportUrl === 'string'
        && typeof payload.summary === 'string'
        && typeof payload.differencePercent === 'number'
        && Array.isArray(payload.warnings)
    }

    function exploreResultIsValid(payload) {
      return payload !== null
        && typeof payload === 'object'
        && typeof payload.designUrl === 'string'
        && typeof payload.entryStateId === 'string'
        && typeof payload.outputDir === 'string'
        && typeof payload.resultPath === 'string'
        && typeof payload.summary === 'string'
        && Array.isArray(payload.states)
        && payload.states.every((state) => state !== null
          && typeof state === 'object'
          && typeof state.id === 'string'
          && typeof state.name === 'string'
          && Array.isArray(state.pathSummary)
          && Array.isArray(state.pathActions))
        && Array.isArray(payload.edges)
        && Array.isArray(payload.warnings)
        && payload.truncated !== null
        && typeof payload.truncated === 'object'
    }

    async function requestEntryCheck(payload) {
      const response = await fetch(ENTRY_CHECK_ROUTE, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { accept: 'application/json', 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const text = await response.text()
      let parsed
      try {
        parsed = text === '' ? undefined : JSON.parse(text)
      } catch {
        parsed = undefined
      }
      if (!response.ok) {
        const error = new Error(parsed?.message || `${response.status} ${response.statusText}`)
        if (typeof parsed?.code === 'string') error.code = parsed.code
        throw error
      }
      return parsed
    }

    async function requestCheck(payload) {
      const response = await fetch(CHECK_ROUTE, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { accept: 'application/json', 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const text = await response.text()
      let parsed
      try {
        parsed = text === '' ? undefined : JSON.parse(text)
      } catch {
        parsed = undefined
      }
      if (!response.ok) {
        const error = new Error(parsed?.message || `${response.status} ${response.statusText}`)
        if (typeof parsed?.code === 'string') error.code = parsed.code
        throw error
      }
      return parsed
    }

    async function requestExplore(payload, signal) {
      const reading = payload === undefined
      const response = await fetch(EXPLORE_ROUTE, {
        method: reading ? 'GET' : 'POST',
        credentials: 'same-origin',
        headers: reading ? { accept: 'application/json' } : { accept: 'application/json', 'content-type': 'application/json' },
        body: reading ? undefined : JSON.stringify(payload),
        signal,
      })
      const text = await response.text()
      let parsed
      try {
        parsed = text === '' ? undefined : JSON.parse(text)
      } catch {
        parsed = undefined
      }
      if (!response.ok) {
        const error = new Error(parsed?.message || `${response.status} ${response.statusText}`)
        if (typeof parsed?.code === 'string') error.code = parsed.code
        throw error
      }
      return parsed
    }

    function isExploreLimitSpec(spec) {
      return EXPLORE_LIMIT_FIELDS.every((key) => {
        const range = spec?.[key]
        return range && ['minimum', 'maximum', 'default'].every((part) => Number.isInteger(range[part]))
          && range.minimum <= range.default && range.default <= range.maximum
      })
    }

    async function requestConfig(method, projectRoot, config, revision) {
      const isGet = method === 'GET'
      const url = isGet
        ? `${CONFIG_ROUTE}?project=${encodeURIComponent(projectRoot)}`
        : CONFIG_ROUTE
      const response = await fetch(url, {
        method,
        credentials: 'same-origin',
        headers: isGet
          ? { accept: 'application/json' }
          : { accept: 'application/json', 'content-type': 'application/json' },
        body: isGet ? undefined : JSON.stringify({ projectRoot, config, revision }),
      })
      const text = await response.text()
      let payload
      try {
        payload = text === '' ? undefined : JSON.parse(text)
      } catch {
        payload = undefined
      }
      if (!response.ok) {
        const error = new Error(payload?.message || `${response.status} ${response.statusText}`)
        if (typeof payload?.code === 'string') error.code = payload.code
        throw error
      }
      return payload
    }

    async function requestEnvironment() {
      const response = await fetch(ENVIRONMENT_ROUTE, {
        method: 'GET',
        credentials: 'same-origin',
        headers: { accept: 'application/json' },
      })
      const text = await response.text()
      let payload
      try {
        payload = text === '' ? undefined : JSON.parse(text)
      } catch {
        payload = undefined
      }
      if (!response.ok) {
        const error = new Error(payload?.message || `${response.status} ${response.statusText}`)
        if (typeof payload?.code === 'string') error.code = payload.code
        throw error
      }
      return payload
    }

    function environmentItemLabel(check, t) {
      if (check.id === 'playwright-core') return t('envItemPlaywright')
      if (check.id === 'browser') return t('envItemBrowser')
      return String(check.id ?? '')
    }

    function environmentItemMessage(check, t) {
      if (check.id === 'playwright-core') {
        return check.status === 'ok' ? t('envItemPlaywrightOk') : t('envItemPlaywrightMissing')
      }
      if (check.id === 'browser') {
        if (check.status === 'ok') return t('envItemBrowserOk')
        if (check.status === 'skipped') return t('envItemBrowserSkipped')
        return t('envItemBrowserError')
      }
      return typeof check.message === 'string' ? check.message : ''
    }

    function environmentStatusClass(status) {
      if (status === 'ok') return 'is-ok'
      if (status === 'skipped') return ''
      return 'is-error'
    }

    function environmentStatusLabel(status, t) {
      if (status === 'ok') return t('envStatusOk')
      if (status === 'skipped') return t('envStatusSkip')
      return t('envStatusFail')
    }

    function DesignSourceIcon() {
      return h('svg', {
        width: 18,
        height: 18,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.7,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
      },
      h('rect', { x: 3.5, y: 4.5, width: 17, height: 15, rx: 2 }),
      h('circle', { cx: 8.5, cy: 9.5, r: 1.4 }),
      h('path', { d: 'M4 17.5l4.8-4.8 3.4 3.4 2.6-2.6 4.9 4.9' }))
    }

    function AppPageIcon() {
      return h('svg', {
        width: 18,
        height: 18,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.7,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
      },
      h('rect', { x: 3.5, y: 4.5, width: 17, height: 15, rx: 2 }),
      h('path', { d: 'M3.5 8.5h17' }),
      h('circle', { cx: 6.4, cy: 6.5, r: 0.8, fill: 'currentColor', stroke: 'none' }),
      h('path', { d: 'M8 12.5h7M8 16h4' }))
    }

    function Field({ id, label, help, error, wide = false, required = false, children }) {
      const helpId = help ? `${id}-help` : null
      const errorId = error ? `${id}-error` : null
      const control = React.isValidElement(children)
        ? React.cloneElement(children, {
          id,
          'aria-describedby': [helpId, errorId].filter(Boolean).join(' ') || undefined,
          'aria-invalid': error ? true : undefined,
        })
        : children
      return h('div', { className: `dsh-df-field${wide ? ' dsh-df-wide' : ''}` },
        h('div', { className: 'dsh-df-label-row' },
          h('label', { className: 'dsh-df-label', htmlFor: id }, label),
          required ? h('span', { className: 'dsh-df-required-mark', 'aria-hidden': true }, '*') : null),
        control,
        help ? h('p', { className: 'dsh-df-field-help', id: helpId }, help) : null,
        error ? h('p', { className: 'dsh-df-field-error', id: errorId }, error) : null)
    }

    function EntryField({
      id,
      label,
      role,
      tone,
      icon,
      requiredLabel,
      help,
      example,
      exampleLabel,
      children,
    }) {
      const helpId = `${id}-help`
      const control = React.isValidElement(children)
        ? React.cloneElement(children, {
          id,
          'aria-describedby': helpId,
        })
        : children
      return h('div', { className: `dsh-df-entry is-${tone}` },
        h('div', { className: 'dsh-df-entry-head' },
          h('span', { className: 'dsh-df-entry-icon' }, icon),
          h('div', { className: 'dsh-df-entry-title' },
            h('label', { className: 'dsh-df-entry-label', htmlFor: id }, label),
            h('span', { className: 'dsh-df-required' }, requiredLabel),
            h('span', { className: 'dsh-df-entry-role' },
              h('span', { className: 'dsh-df-entry-role-dot', 'aria-hidden': true }),
              role))),
        control,
        h('div', { className: 'dsh-df-entry-foot' },
          h('p', { className: 'dsh-df-entry-help', id: helpId }, help),
          example
            ? h('p', { className: 'dsh-df-entry-example' },
              h('span', { className: 'dsh-df-entry-example-label' }, exampleLabel),
              h('code', null, example))
            : null))
    }

    function Button({ children, onClick, disabled = false, primary = false, danger = false, autoFocus = false, ...rest }) {
      return h('button', {
        type: 'button',
        className: `dsh-df-button${primary ? ' dsh-df-button-primary' : ''}${danger ? ' dsh-df-button-danger' : ''}`,
        onClick,
        disabled,
        autoFocus,
        ...rest,
      }, children)
    }

    function ToastViewport({ toasts, onDismiss, t }) {
      if (!Array.isArray(toasts) || toasts.length === 0) return null
      return h('div', {
        className: 'dsh-df-toasts',
        role: 'region',
        'aria-label': t('toastRegion'),
      }, toasts.map((toast) => h('div', {
        key: toast.id,
        className: `dsh-df-toast is-${toast.kind}`,
        role: toast.kind === 'error' ? 'alert' : 'status',
      },
      h('span', { className: 'dsh-df-toast-icon', 'aria-hidden': true },
        toast.kind === 'error' ? '!' : toast.kind === 'success' ? '✓' : 'i'),
      h('p', { className: 'dsh-df-toast-text' }, toast.text),
      h('button', {
        type: 'button',
        className: 'dsh-df-toast-close',
        'aria-label': t('toastDismiss'),
        onClick: () => onDismiss(toast.id),
      }, '×'))))
    }

    function environmentReportIsValid(report) {
      return report !== null
        && typeof report === 'object'
        && typeof report.ok === 'boolean'
        && typeof report.browserChannel === 'string'
        && Array.isArray(report.checks)
    }

    function EnvironmentCheckList({ report, t }) {
      if (!report || !Array.isArray(report.checks)) return null
      return h(React.Fragment, null,
        h('p', { className: 'dsh-df-env-meta' }, `${t('envChannel')}: ${report.browserChannel}`),
        h('ul', { className: 'dsh-df-env-list' },
          report.checks.map((check) => h('li', {
            key: check.id,
            className: 'dsh-df-env-item',
          },
          h('div', { className: 'dsh-df-env-item-head' },
            h('span', { className: 'dsh-df-env-item-title' }, environmentItemLabel(check, t)),
            h('span', { className: `dsh-df-env-badge ${environmentStatusClass(check.status)}` },
              environmentStatusLabel(check.status, t))),
          h('p', { className: 'dsh-df-env-message' }, environmentItemMessage(check, t)),
          check.detail
            ? h('div', { className: 'dsh-df-env-line' },
              h('span', null, `${t('envDetail')}:`),
              h('code', { className: 'dsh-df-env-detail' }, check.detail))
            : null,
          check.installCommand
            ? h('div', { className: 'dsh-df-env-line' },
              h('span', null, `${t('envInstallCommand')}:`),
              h('code', { className: 'dsh-df-env-command' }, check.installCommand))
            : null,
          check.downloadUrl
            ? h('div', { className: 'dsh-df-env-line' },
              h('a', {
                className: 'dsh-df-env-link',
                href: check.downloadUrl,
                target: '_blank',
                rel: 'noopener noreferrer',
              }, t('envDownload')))
            : null))))
    }

    function EnvironmentGate({ open, phase, report, error, t, onRetry, onClose }) {
      const dialogRef = React.useRef(null)
      const checking = phase === 'checking'
      const blocked = phase === 'blocked'
      const failed = phase === 'error'
      const titleId = 'dsh-df-env-dialog-title'
      const copyId = 'dsh-df-env-dialog-copy'

      React.useEffect(() => {
        const dialog = dialogRef.current
        if (!dialog) return
        if (open) {
          if (!dialog.open) {
            if (typeof dialog.showModal === 'function') {
              try {
                dialog.showModal()
              } catch {
                dialog.setAttribute('open', '')
              }
            } else {
              dialog.setAttribute('open', '')
            }
          }
        } else if (dialog.open) {
          if (typeof dialog.close === 'function') dialog.close()
          else dialog.removeAttribute('open')
        }
      }, [open])

      const title = checking
        ? t('envCheckingTitle')
        : blocked
          ? t('envBlockedTitle')
          : failed
            ? t('envCheckFailed')
            : t('envReadySummary')
      const copy = checking
        ? t('envCheckingBody')
        : blocked
          ? t('envNotReady')
          : failed
            ? error
            : ''

      return h('dialog', {
        ref: dialogRef,
        className: 'dsh-df-env-dialog',
        'aria-labelledby': titleId,
        'aria-describedby': copy === '' ? undefined : copyId,
        'aria-busy': checking ? true : undefined,
        onCancel: (event) => {
          event.preventDefault()
          if (!checking) onClose()
        },
      },
      h('div', { className: 'dsh-df-env-dialog-content' },
        h('div', { className: 'dsh-df-env-dialog-head' },
          checking
            ? h('span', { className: 'dsh-df-env-spinner', 'aria-hidden': true })
            : null,
          h('div', null,
            h('h2', { className: 'dsh-df-env-dialog-title', id: titleId }, title),
            copy
              ? h('p', { className: 'dsh-df-env-dialog-copy', id: copyId }, copy)
              : null)),
        blocked ? h(EnvironmentCheckList, { report, t }) : null,
        blocked || failed
          ? h('div', { className: 'dsh-df-env-dialog-actions' },
            h(Button, { onClick: onClose }, t('envViewConfig')),
            h(Button, { onClick: onRetry, primary: true, autoFocus: true }, t('envRetry')))
          : null,
        blocked || failed
          ? h('p', { className: 'dsh-df-env-dialog-note' }, t('envIntro'))
          : null))
    }

    function ReportViewer({ open, reportUrl, reportPath, t, onClose }) {
      const dialogRef = React.useRef(null)
      const titleId = 'dsh-df-report-dialog-title'

      React.useEffect(() => {
        const dialog = dialogRef.current
        if (!dialog) return
        if (open) {
          if (!dialog.open) {
            if (typeof dialog.showModal === 'function') {
              try {
                dialog.showModal()
              } catch {
                dialog.setAttribute('open', '')
              }
            } else {
              dialog.setAttribute('open', '')
            }
          }
        } else if (dialog.open) {
          if (typeof dialog.close === 'function') dialog.close()
          else dialog.removeAttribute('open')
        }
      }, [open])

      return h('dialog', {
        ref: dialogRef,
        className: 'dsh-df-report-dialog',
        'aria-labelledby': titleId,
        onCancel: (event) => {
          event.preventDefault()
          onClose()
        },
        onClick: (event) => {
          if (event.target === event.currentTarget) onClose()
        },
      },
      h('div', { className: 'dsh-df-report-dialog-content' },
        h('div', { className: 'dsh-df-report-dialog-head' },
          h('div', { className: 'dsh-df-report-dialog-titles' },
            h('h2', { className: 'dsh-df-report-dialog-title', id: titleId }, t('reportViewerTitle')),
            reportPath
              ? h('code', { className: 'dsh-df-path' }, reportPath)
              : null),
          h(Button, {
            onClick: onClose,
            'aria-label': t('reportViewerClose'),
          }, t('reportViewerClose'))),
        open && reportUrl
          ? h('iframe', {
            className: 'dsh-df-report-frame',
            src: reportUrl,
            title: t('reportViewerFrameTitle'),
          })
          : null))
    }

    const EXPLORE_EFFECT_ORDER = Object.freeze([
      'navigate',
      'overlay',
      'state',
      'revisit',
      'data',
      'noop',
      'failed',
      'external',
      'budget',
    ])
    const EXPLORE_EFFECT_LABELS = Object.freeze({
      navigate: 'exploreEffectNavigate',
      overlay: 'exploreEffectOverlay',
      state: 'exploreEffectState',
      revisit: 'exploreEffectRevisit',
      data: 'exploreEffectData',
      noop: 'exploreEffectNoop',
      failed: 'exploreEffectFailed',
      external: 'exploreEffectExternal',
      budget: 'exploreEffectBudget',
    })

    function exploreText(template, values) {
      if (typeof template !== 'string') return ''
      return template.replace(/\{(\w+)\}/g, (match, key) => (
        values && Object.prototype.hasOwnProperty.call(values, key) ? String(values[key]) : match
      ))
    }

    function exploreEffectLabel(effect, t) {
      const key = EXPLORE_EFFECT_LABELS[effect]
      if (key) return t(key)
      if (effect === 'other') return t('exploreEffectOther')
      return typeof effect === 'string' && effect !== '' ? effect : t('exploreEffectOther')
    }

    function exploreEffectTone(effect) {
      if (effect === 'navigate' || effect === 'overlay' || effect === 'state') return ' is-transition'
      if (effect === 'data') return ' is-data'
      if (effect === 'failed') return ' is-error'
      if (effect === 'external' || effect === 'budget') return ' is-warn'
      return ' is-muted'
    }

    function exploreEffectCounts(edges) {
      const counts = {}
      if (!Array.isArray(edges)) return counts
      for (const edge of edges) {
        const effect = edge && typeof edge.effect === 'string' && edge.effect !== ''
          ? edge.effect
          : 'other'
        counts[effect] = (counts[effect] || 0) + 1
      }
      return counts
    }

    function exploreStateIndex(states) {
      return new Map((Array.isArray(states) ? states : []).map((state) => [state.id, state]))
    }

    function explorePathChain(states, stateId) {
      const byId = exploreStateIndex(states)
      const chain = []
      const seen = new Set()
      let current = byId.get(stateId)
      while (current && !seen.has(current.id)) {
        chain.unshift(current)
        seen.add(current.id)
        if (typeof current.parentStateId !== 'string' || current.parentStateId === '') break
        current = byId.get(current.parentStateId)
      }
      return chain
    }

    function exploreStateText(state) {
      if (!state) return '—'
      const name = typeof state.name === 'string' && state.name.trim() !== ''
        ? state.name
        : typeof state.title === 'string' && state.title.trim() !== ''
          ? state.title
          : ''
      return name !== '' ? name : state.id
    }

    function explorePathText(state, t) {
      if (state.entry) return t('exploreEntryPath')
      const summary = Array.isArray(state.pathSummary) ? state.pathSummary : []
      return summary.length > 0 ? summary.map(cleanActionLabel).join(' → ') : '—'
    }

    function cleanActionLabel(label) {
      const text = String(label || '').trim()
      return text.replace(/\s*[→➜›»]+$/u, '').trim() || text
    }

    // Keep the original selectors, names and parent links intact. A revisit is
    // evidence of the same view type, not of identical content or a new path.
    function explorePages(states, edges) {
      const pages = states.map((state) => {
        const incoming = edges.filter((edge) => edge?.to === state.id)
        const labels = incoming.map((edge) => cleanActionLabel(exploreActionText(edge.action)))
        const original = exploreStateText(state)
        const first = cleanActionLabel(state.pathSummary.at(-1))
        const index = first.indexOf(original)
        const prefix = index >= 0 ? first.slice(0, index) : ''
        const suffix = index >= 0 ? first.slice(index + original.length) : ''
        // Only infer a page name from parallel labels that differ in the same slot.
        const typed = index >= 0 && prefix.trim() && suffix.trim().length >= 2 && incoming.some((edge) => {
          if (edge.effect !== 'revisit' || edge.from !== state.parentStateId) return false
          const label = cleanActionLabel(exploreActionText(edge.action))
          return label !== first && label.startsWith(prefix) && label.endsWith(suffix)
            && label.slice(prefix.length, label.length - suffix.length).trim() !== ''
        })
        return {
          ...state,
          name: typed ? suffix.trim() : original,
          example: typed ? original : '',
          shared: incoming.some((edge) => edge.effect === 'revisit'),
          searchText: [original, ...state.pathSummary, ...labels].join(' ').toLowerCase(),
        }
      })
      return pages.map((page) => {
        if (page.example || !page.isOverlay) return page
        const ancestor = explorePathChain(pages, page.id).slice(0, -1).reverse().find((item) => item.example)
        if (!ancestor) return page
        const parts = page.name.split(/\s+·\s+/u)
        const name = parts.filter((part) => part !== ancestor.example).join(' · ')
        return { ...page, name: name || page.name, example: ancestor.example }
      })
    }

    function exploreGroups(states, query, t) {
      const groups = new Map()
      const parents = new Set(states.map((state) => state.parentStateId))
      const filter = query.trim().toLowerCase()
      for (const state of states) {
        const branch = explorePathChain(states, state.id)[1]
        const root = branch && parents.has(branch.id) ? branch : null
        const name = root ? exploreStateText(root) : t('exploreEntryGroup')
        if (filter && !`${name} ${state.name} ${state.searchText}`.toLowerCase().includes(filter)) continue
        const key = root?.id || ''
        if (!groups.has(key)) groups.set(key, { key, name, items: [] })
        groups.get(key).items.push(state)
      }
      return [...groups.values()]
    }

    function exploreDestinations(state, states, edges) {
      const targets = new Map()
      const byId = exploreStateIndex(states)
      for (const edge of edges) {
        if (!edge) continue
        const target = byId.get(edge.to)
        if (!target || edge.from !== state.id) continue
        if (!targets.has(target.id)) targets.set(target.id, { target, labels: new Set() })
        targets.get(target.id).labels.add(cleanActionLabel(exploreActionText(edge.action)))
      }
      return [...targets.values()]
    }

    function comparisonTarget(actions = [], invalid, page, t) {
      const clicks = actions.filter((action) => action.type === 'click').length
      const other = actions.filter((action) => action.type === 'fill' || action.type === 'press').length
      const steps = []
      if (clicks) steps.push(exploreText(t('exploreDepthBadge'), { n: clicks }))
      if (other) steps.push(exploreText(t('targetOther'), { n: other }))
      if (page) steps.push(explorePathText(page, t))
      const title = invalid ? t('targetInvalid') : page ? exploreStateText(page)
        : !actions.length ? t('targetEntry') : clicks || other ? t('targetCustom') : t('targetWait')
      return { title, detail: steps.join(' · '), invalid: Boolean(invalid), interactive: clicks + other > 0 }
    }

    function matchesAdoptedPage(state, adopted) {
      if (!adopted || state.id !== adopted.id || state.name !== adopted.name) return false
      const actions = state.pathActions.length ? JSON.stringify(state.pathActions, null, 2) : ''
      return actions === adopted.actions && JSON.stringify(state.pathSummary) === JSON.stringify(adopted.pathSummary)
    }

    function ComparisonTargets({ design, app, editable, t }) {
      const card = (target, label, field) => h('div', { className: 'dsh-df-target' },
        h('span', { className: 'dsh-df-explore-detail-note' }, label),
        h('strong', null, target.title),
        target.detail ? h('span', { className: 'dsh-df-explore-path' }, target.detail) : null,
        editable ? h('button', {
          type: 'button', className: 'dsh-df-link',
          onClick: () => focusFirstError({ [field]: true }, MAPPING_FIELD_IDS),
        }, t(target.interactive || target.invalid || field === 'designActions' ? 'targetEdit' : 'targetConfigure')) : null)
      const valid = !design.invalid && !app.invalid
      const mismatch = design.interactive !== app.interactive
      return h('section', { className: 'dsh-df-group' },
        h('h3', { className: 'dsh-df-group-title' }, t('targetsTitle')),
        h('div', { className: 'dsh-df-targets' },
          card(design, t('compareDesign'), 'designActions'),
          card(app, t('compareApp'), 'appActions')),
        valid && (mismatch || design.interactive) ? h('p', {
          className: mismatch ? 'dsh-df-explore-partial' : 'dsh-df-hint',
        }, t(mismatch ? 'targetMismatch' : 'targetCheck')) : null)
    }

    function exploreActionText(action) {
      if (!action || typeof action !== 'object') return '—'
      for (const value of [action.label, action.name, action.selector]) {
        if (typeof value === 'string' && value.trim() !== '') return value
      }
      return '—'
    }

    function exploreStateBadges(state, t) {
      const badges = []
      if (state.entry) {
        badges.push(h('span', { key: 'entry', className: 'dsh-df-badge' }, t('exploreEntryBadge')))
      } else {
        badges.push(h('span', { key: 'depth', className: 'dsh-df-badge' },
          exploreText(t('exploreDepthBadge'), { n: state.pathActions.filter((action) => action.type === 'click').length })))
      }
      if (state.isOverlay) {
        badges.push(h('span', { key: 'overlay', className: 'dsh-df-badge' }, t('exploreOverlayBadge')))
      }
      return badges
    }

    function ExploreImage({ src, alt, t, className = '' }) {
      const [failed, setFailed] = React.useState(false)
      React.useEffect(() => {
        setFailed(false)
      }, [src])
      if (typeof src !== 'string' || src === '' || failed) {
        return h('span', {
          className: `dsh-df-explore-image-missing${className ? ` ${className}` : ''}`,
          role: 'img',
          'aria-label': alt,
        }, t('exploreScreenshotUnavailable'))
      }
      return h('img', {
        className,
        src,
        alt,
        loading: 'lazy',
        decoding: 'async',
        onError: () => setFailed(true),
      })
    }

    function ExploreScreenshotDialog({ shot, t, onClose }) {
      const dialogRef = React.useRef(null)
      const titleId = 'dsh-df-explore-screenshot-title'

      React.useEffect(() => {
        const dialog = dialogRef.current
        if (!dialog) return
        if (shot) {
          if (!dialog.open) {
            if (typeof dialog.showModal === 'function') {
              try {
                dialog.showModal()
              } catch {
                dialog.setAttribute('open', '')
              }
            } else {
              dialog.setAttribute('open', '')
            }
          }
        } else if (dialog.open) {
          if (typeof dialog.close === 'function') dialog.close()
          else dialog.removeAttribute('open')
        }
      }, [shot])

      const title = shot
        ? `${t('exploreScreenshotTitle')} · ${shot.id}${shot.name ? ` · ${shot.name}` : ''}`
        : ''

      return h('dialog', {
        ref: dialogRef,
        className: 'dsh-df-explore-dialog',
        'aria-labelledby': titleId,
        onCancel: (event) => {
          event.preventDefault()
          onClose()
        },
        onClick: (event) => {
          if (event.target === event.currentTarget) onClose()
        },
      },
      shot
        ? h('div', { className: 'dsh-df-explore-dialog-content' },
          h('div', { className: 'dsh-df-explore-dialog-head' },
            h('h2', { className: 'dsh-df-explore-dialog-title', id: titleId }, title),
            h(Button, {
              onClick: onClose,
              'aria-label': t('exploreScreenshotClose'),
            }, t('exploreScreenshotClose'))),
          h('div', { className: 'dsh-df-explore-dialog-body' },
            h(ExploreImage, {
              src: shot.src,
              alt: exploreText(t('exploreScreenshotAlt'), { id: shot.id }),
              t,
              className: 'dsh-df-explore-lightbox-img',
            })))
        : null)
    }

    function ExploreStateCard({ state, selected, applied, onSelect, t }) {
      return h('li', { className: `dsh-df-explore-card${selected ? ' is-selected' : ''}` },
        h('button', {
          type: 'button',
          className: 'dsh-df-explore-card-main',
          onClick: () => onSelect(state.id),
          'aria-pressed': selected,
        },
        h('span', { className: 'dsh-df-explore-card-thumb' },
          h(ExploreImage, {
            src: state.screenshotUrl,
            alt: exploreText(t('exploreScreenshotAlt'), { id: state.id }),
            t,
            className: 'dsh-df-explore-thumb-img',
          })),
        h('span', { className: 'dsh-df-explore-card-body' },
          h('span', { className: 'dsh-df-explore-item-head' },
            h('strong', { className: 'dsh-df-explore-name' }, exploreStateText(state))),
          h('span', { className: 'dsh-df-explore-item-head' }, exploreStateBadges(state, t)),
          applied
            ? h('span', { className: 'dsh-df-explore-verified' },
              h('span', { className: 'dsh-df-explore-verified-dot', 'aria-hidden': true }),
              t('exploreApplied'))
            : null)))
    }

    function ExploreStoryboard({ chain, selectedId, onSelect, t }) {
      if (!Array.isArray(chain) || chain.length === 0) return null
      return h('ol', { className: 'dsh-df-explore-storyboard' },
        chain.map((item, index) => {
          const next = chain[index + 1]
          const labels = next && Array.isArray(next.pathSummary) ? next.pathSummary : []
          const actionLabel = cleanActionLabel(labels.at(-1))
          return h('li', { key: item.id, className: 'dsh-df-explore-story-step' },
            h('button', {
              type: 'button',
              className: `dsh-df-explore-story-node${item.id === selectedId ? ' is-current' : ''}`,
              onClick: () => onSelect(item.id),
              'aria-pressed': item.id === selectedId,
            },
            h('span', { className: 'dsh-df-explore-story-thumb' },
              h(ExploreImage, {
                src: item.screenshotUrl,
                alt: exploreText(t('exploreScreenshotAlt'), { id: item.id }),
                t,
              })),
            h('span', { className: 'dsh-df-explore-story-caption' },
              h('span', { className: 'dsh-df-explore-story-name' }, exploreStateText(item)))),
            next
              ? h('span', { className: 'dsh-df-explore-story-link' },
                h('span', { className: 'dsh-df-explore-story-arrow', 'aria-hidden': true }, '→'),
                h('span', {
                  className: 'dsh-df-explore-story-action',
                  title: actionLabel || undefined,
                }, actionLabel || '—'))
              : null)
        }))
    }

    function ExploreInspector({ state, states, edges, chain, t, onSelect, onApply, onOpenShot,
      disabled, applied, replacing, previewRef }) {
      const [confirm, setConfirm] = React.useState(false)
      if (!state) return h('p', { className: 'dsh-df-hint' }, t('exploreSelectHint'))
      const destinations = exploreDestinations(state, states, edges)
      const attempts = edges.filter((edge) => edge.from === state.id).length
      const blocked = state.replayable === false || (!state.entry && !state.pathActions.length)
      const apply = () => {
        setConfirm(false)
        onApply(state)
      }
      const applyLabel = state.example
        ? exploreText(t('exploreApplyExample'), { name: state.example })
        : t(state.entry ? 'exploreApplyEntry' : 'exploreApply')
      return h('div', { className: 'dsh-df-explore-detail', ref: previewRef, tabIndex: -1 },
        h('div', { className: 'dsh-df-explore-detail-head' },
          h('h3', { className: 'dsh-df-explore-detail-name' }, exploreStateText(state)),
          h('div', { className: 'dsh-df-explore-detail-badges' }, exploreStateBadges(state, t))),
        state.example ? h('p', { className: 'dsh-df-explore-detail-note' },
          exploreText(t('exploreExample'), { name: state.example })) : null,
        h('button', {
          type: 'button',
          className: 'dsh-df-explore-detail-shot',
          onClick: () => onOpenShot({ src: state.screenshotUrl, id: state.id, name: exploreStateText(state) }),
          disabled: !state.screenshotUrl,
          title: t('exploreScreenshotOpen'),
          'aria-label': `${t('exploreScreenshotOpen')} · ${exploreStateText(state)}`,
        }, h(ExploreImage, {
          src: state.screenshotUrl,
          alt: exploreText(t('exploreScreenshotAlt'), { id: state.id }),
          t,
          className: 'dsh-df-explore-hero-image',
        })),
        h('div', { className: 'dsh-df-explore-detail-section' },
          h('h4', { className: 'dsh-df-explore-detail-section-title' }, t('explorePathTitle')),
          state.shared && !state.entry
            ? h('p', { className: 'dsh-df-explore-detail-note' }, t('exploreExampleHint')) : null,
          h('p', { className: 'dsh-df-explore-path' }, explorePathText(state, t)),
          !state.entry ? h(ExploreStoryboard, { chain, selectedId: state.id, onSelect, t }) : null,
          blocked ? h('p', { className: 'dsh-df-notice is-error' }, t('exploreReplayError'))
            : !state.entry ? h('small', {
              className: 'dsh-df-explore-detail-note',
              title: t(state.pathVerified ? 'exploreVerifiedHelp' : 'exploreUnverifiedHelp'),
            }, t(state.pathVerified ? 'explorePathVerified' : 'explorePathUnverified')) : null),
        confirm && replacing && !applied
          ? h('div', { className: 'dsh-df-explore-detail-head' },
            h('span', { role: 'alert' }, t(state.entry ? 'exploreClear' : 'exploreReplace')),
            h(Button, { onClick: () => setConfirm(false) }, t('exploreCancel')),
            h(Button, { onClick: apply, disabled: disabled || blocked, primary: true }, t('exploreConfirm')))
          : h(Button, {
            onClick: () => replacing ? setConfirm(true) : apply(),
            primary: !applied,
            disabled: disabled || blocked || applied,
          }, applied ? t('exploreApplied') : applyLabel),
        destinations.length ? h('details', { className: 'dsh-df-explore-json' },
          h('summary', null, `${t('exploreActionsTitle')} · ${destinations.length}`),
          h('ul', { className: 'dsh-df-explore-edges' }, destinations.map(({ target, labels }) =>
            h('li', { key: target.id, className: 'dsh-df-explore-edge' },
              h('span', { className: 'dsh-df-explore-edge-action' }, [...labels].join(' / ')),
              h('button', {
                type: 'button', className: 'dsh-df-explore-target', onClick: () => onSelect(target.id),
              }, `${t('exploreRelated')} · ${exploreStateText(target)}`))))) : null,
        h('details', { className: 'dsh-df-explore-json' },
          h('summary', null, t('exploreActionJson')),
          h('p', { className: 'dsh-df-explore-detail-meta' }, `${state.id} · `,
            attempts ? [
              exploreText(t('exploreActionCandidates'), { n: state.actionTotal }),
              exploreText(t('exploreActionCandidatesExplored'), { n: state.actionCount }),
              exploreText(t('exploreActionTried'), { n: attempts }),
            ].join(' · ') : t('exploreNoAttempts')),
          h('pre', null, JSON.stringify(state.pathActions, null, 2))))
    }

    function ExploreMap({ states, selectedId, pathIds, onSelect, t }) {
      const innerRef = React.useRef(null)
      const nodeRefs = React.useRef(new Map())
      const [edges, setEdges] = React.useState([])
      const maxDepth = states.reduce((max, state) => (
        Number.isFinite(state.depth) ? Math.max(max, state.depth) : max
      ), 0)
      const columns = []
      for (let depth = 0; depth <= maxDepth; depth += 1) {
        columns.push(states.filter((state) => (Number.isFinite(state.depth) ? state.depth : 0) === depth))
      }

      React.useLayoutEffect(() => {
        const inner = innerRef.current
        if (!inner) return undefined
        let frame = 0
        const measure = () => {
          if (frame) cancelAnimationFrame(frame)
          frame = requestAnimationFrame(() => {
            const box = inner.getBoundingClientRect()
            const nextEdges = []
            for (const child of states) {
              if (typeof child.parentStateId !== 'string' || child.parentStateId === '') continue
              const parentEl = nodeRefs.current.get(child.parentStateId)
              const childEl = nodeRefs.current.get(child.id)
              if (!parentEl || !childEl) continue
              const parentRect = parentEl.getBoundingClientRect()
              const childRect = childEl.getBoundingClientRect()
              const fromX = parentRect.right - box.left
              const fromY = parentRect.top - box.top + parentRect.height / 2
              const toX = childRect.left - box.left
              const toY = childRect.top - box.top + childRect.height / 2
              const bend = Math.max(24, Math.abs(toX - fromX) / 2)
              nextEdges.push({
                id: `${child.parentStateId}->${child.id}`,
                from: child.parentStateId,
                to: child.id,
                d: `M ${fromX} ${fromY} C ${fromX + bend} ${fromY}, ${toX - bend} ${toY}, ${toX} ${toY}`,
              })
            }
            setEdges((previous) => {
              if (previous.length === nextEdges.length
                && previous.every((edge, index) => edge.d === nextEdges[index].d && edge.id === nextEdges[index].id)) {
                return previous
              }
              return nextEdges
            })
          })
        }
        measure()
        const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null
        if (observer) observer.observe(inner)
        window.addEventListener('resize', measure)
        return () => {
          if (frame) cancelAnimationFrame(frame)
          if (observer) observer.disconnect()
          window.removeEventListener('resize', measure)
        }
      }, [states])

      return h('div', {
        className: 'dsh-df-explore-map-scroll',
        role: 'group',
        'aria-label': t('exploreViewMap'),
      },
      h('div', { className: 'dsh-df-explore-map-inner', ref: innerRef },
        h('svg', { className: 'dsh-df-explore-map-edges', 'aria-hidden': true },
          edges.map((edge) => h('path', {
            key: edge.id,
            d: edge.d,
            className: `dsh-df-explore-map-edge${
              pathIds && pathIds.has(edge.from) && pathIds.has(edge.to) ? ' is-path' : ''
            }`,
          }))),
        h('div', { className: 'dsh-df-explore-map-columns' },
          columns.map((column, depth) => h('div', {
            key: `depth-${depth}`,
            className: 'dsh-df-explore-map-column',
          },
          column.length === 0
            ? h('span', { className: 'dsh-df-explore-map-empty' }, '—')
            : null,
          column.map((state) => h('button', {
            key: state.id,
            ref: (node) => {
              if (node) nodeRefs.current.set(state.id, node)
              else nodeRefs.current.delete(state.id)
            },
            type: 'button',
            className: `dsh-df-explore-map-node${
              state.id === selectedId ? ' is-selected' : ''
            }${pathIds && pathIds.has(state.id) ? ' is-path' : ''}`,
            onClick: () => onSelect(state.id),
            'aria-pressed': state.id === selectedId,
            title: `${state.id} · ${exploreStateText(state)}`,
          },
          h('span', { className: 'dsh-df-explore-map-thumb' },
            h(ExploreImage, {
              src: state.screenshotUrl,
              alt: exploreText(t('exploreScreenshotAlt'), { id: state.id }),
              t,
            })),
          h('span', { className: 'dsh-df-explore-map-meta' },
            h('span', { className: 'dsh-df-explore-map-name' }, exploreStateText(state)),
            h('span', { className: 'dsh-df-explore-map-id' },
              `${state.id}${state.entry ? ` · ${t('exploreEntryBadge')}` : state.isOverlay ? ` · ${t('exploreOverlayBadge')}` : ''}`)))))))))
    }

    function ExploreLog({ edges, states, probeCount, t }) {
      const stateById = exploreStateIndex(states)
      const counts = exploreEffectCounts(edges)
      const known = EXPLORE_EFFECT_ORDER.filter((effect) => counts[effect] > 0)
      const extras = Object.keys(counts).filter((effect) => !EXPLORE_EFFECT_ORDER.includes(effect))
      const effects = known.concat(extras.sort())
      return h('div', { className: 'dsh-df-explore-log-view' },
        h('p', { className: 'dsh-df-hint' }, t('exploreLogHint')),
        effects.length > 0
          ? h('div', { className: 'dsh-df-explore-effect-bar' },
            effects.map((effect) => h('span', {
              key: effect,
              className: `dsh-df-explore-effect${exploreEffectTone(effect)}`,
            }, `${exploreEffectLabel(effect, t)} ${counts[effect]}`)))
          : null,
        probeCount > edges.length
          ? h('p', { className: 'dsh-df-hint' },
            exploreText(t('exploreLogCoverage'), {
              probes: probeCount,
              edges: edges.length,
            }))
          : null,
        edges.length === 0
          ? h('p', { className: 'dsh-df-hint' }, t('exploreLogEmpty'))
          : h('div', { className: 'dsh-df-explore-log-scroll' },
            h('table', {
              className: 'dsh-df-explore-log',
              'aria-label': t('exploreLogLabel'),
            },
            h('thead', null,
              h('tr', null,
                h('th', null, t('exploreLogFrom')),
                h('th', null, t('exploreLogAction')),
                h('th', null, t('exploreLogResult')))),
            h('tbody', null,
              edges.map((edge, index) => {
                const from = stateById.get(edge.from)
                const target = typeof edge.to === 'string' ? stateById.get(edge.to) : null
                const action = edge && edge.action && typeof edge.action === 'object' ? edge.action : {}
                return h('tr', { key: `${edge.from || 'unknown'}-${index}` },
                  h('td', null,
                    h('span', { className: 'dsh-df-explore-log-state' },
                      h('code', null, edge.from || '—'),
                      from ? ` ${exploreStateText(from)}` : '')),
                  h('td', null,
                    h('span', { className: 'dsh-df-explore-log-action-title' }, exploreActionText(action)),
                    typeof action.selector === 'string' && action.selector !== ''
                      ? h('code', {
                        className: 'dsh-df-explore-log-selector',
                        title: action.selector,
                      }, action.selector)
                      : null),
                  h('td', null,
                    h('div', { className: 'dsh-df-explore-log-result' },
                      h('span', { className: `dsh-df-explore-effect${exploreEffectTone(edge.effect)}` },
                        exploreEffectLabel(edge.effect, t)),
                      target
                        ? h('span', { className: 'dsh-df-explore-log-target' },
                          edge.effect === 'revisit'
                            ? exploreText(t('exploreRevisit'), { id: target.id })
                            : `→ ${target.id} · ${exploreStateText(target)}`)
                        : (typeof edge.to === 'string' && edge.to !== ''
                          ? h('span', { className: 'dsh-df-explore-log-target' }, `→ ${edge.to}`)
                          : null),
                      edge.error
                        ? h('span', { className: 'dsh-df-explore-log-error' }, String(edge.error))
                        : null)))
              })))))
    }

    function PanelIcon({ size = 18 }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        'aria-hidden': true,
        style: { display: 'block' },
      },
      h('path', {
        d: 'M9 4.5a6.5 6.5 0 1 1 0 13a6.5 6.5 0 0 1 0-13Z',
        stroke: 'currentColor',
        strokeWidth: 1.7,
      }),
      h('path', {
        d: 'M13.8 13.8 20 20',
        stroke: 'currentColor',
        strokeWidth: 1.9,
        strokeLinecap: 'round',
      }),
      h('path', { d: 'M6.6 11h4.8', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' }),
      h('path', { d: 'M9 8.6v4.8', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' }))
    }

    function selectWorkspaceItems(state) {
      return state.items
    }

    function selectWorkspacePhase(state) {
      return state.phase
    }

    function WorkspaceChooser({ useWorkspaces, t, projectRoot, busy, autoSeed, onSelect, onSeed }) {
      const items = useWorkspaces(selectWorkspaceItems)
      const phase = useWorkspaces(selectWorkspacePhase)
      const workspaces = Array.isArray(items) ? items : []
      const seeded = React.useRef(false)

      React.useEffect(() => {
        if (seeded.current || workspaces.length === 0 || phase !== 'ready') return
        seeded.current = true
        if (autoSeed && projectRoot.trim() === '' && workspaces.length === 1) onSeed(workspaces[0].path)
      }, [autoSeed, phase, workspaces, projectRoot, onSeed])

      if (workspaces.length === 0) return null
      const currentId = workspaces.find((workspace) => workspace.path === projectRoot.trim())?.workspaceId ?? ''
      return h('div', { className: 'dsh-df-grid' },
        h(Field, {
          id: 'dsh-df-workspace',
          label: t('workspaceLabel'),
          help: t('workspaceHelp'),
          wide: true,
        }, h('select', {
          id: 'dsh-df-workspace',
          className: 'dsh-df-select',
          value: currentId,
          disabled: busy !== '',
          onChange: (event) => {
            const workspace = workspaces.find((item) => item.workspaceId === event.target.value)
            if (workspace) onSelect(workspace.path)
          },
        },
        h('option', { value: '', disabled: true }, t('workspacePlaceholder')),
        workspaces.map((workspace) => h('option', {
          key: workspace.workspaceId,
          value: workspace.workspaceId,
        }, workspace.title && workspace.title !== workspace.path
          ? `${workspace.title} — ${workspace.path}`
          : workspace.path)))))
    }

    function plainObject(value) {
      return value !== null && typeof value === 'object' && !Array.isArray(value)
    }

    function normalizeFormState(value) {
      const result = { ...EMPTY_FORM }
      if (plainObject(value)) {
        for (const key of Object.keys(result)) {
          if (typeof value[key] === 'string') result[key] = value[key]
        }
      }
      return result
    }

    function normalizeMappingState(value) {
      const result = { ...EMPTY_MAPPING }
      if (plainObject(value)) {
        for (const key of Object.keys(result)) {
          if (key !== 'appliedPage' && typeof value[key] === 'string') result[key] = value[key]
        }
        const page = value.appliedPage
        if (plainObject(page) && typeof page.id === 'string' && typeof page.name === 'string'
          && typeof page.entry === 'boolean' && typeof page.actions === 'string'
          && Array.isArray(page.pathSummary) && page.pathSummary.every((label) => typeof label === 'string')) {
          result.appliedPage = page
        }
      }
      return result
    }

    function normalizeNoticeState(value) {
      if (!plainObject(value) || typeof value.text !== 'string') return null
      const kind = value.kind === 'error' || value.kind === 'success' || value.kind === 'info'
        ? value.kind
        : 'info'
      return { kind, text: value.text }
    }

    function createEmptyPanelState() {
      return {
        projectRoot: safeStorageGet(LAST_PROJECT_KEY),
        useConfig: storedUseConfig(),
        loadedRoot: '',
        form: { ...EMPTY_FORM },
        savedForm: { ...EMPTY_FORM },
        configPath: '',
        exists: false,
        revision: null,
        loadNotice: null,
        saveNotice: null,
        step: 1,
        mapping: { ...EMPTY_MAPPING },
        envPhase: 'checking',
        envReport: null,
        envError: '',
        runPhase: 'idle',
        runResult: null,
        runError: '',
        reportOpen: false,
        explorePhase: 'idle',
        exploreResult: null,
        exploreError: '',
        exploreLimitDraft: {},
        projectExploreLimits: null,
      }
    }

    function normalizePanelState(saved) {
      const next = createEmptyPanelState()
      if (!plainObject(saved)) return next
      for (const key of ['projectRoot', 'loadedRoot', 'configPath', 'envError', 'runError']) {
        if (typeof saved[key] === 'string') next[key] = saved[key]
      }
      if (typeof saved.useConfig === 'boolean') next.useConfig = saved.useConfig
      next.form = normalizeFormState(saved.form)
      next.savedForm = normalizeFormState(saved.savedForm)
      if (typeof saved.exists === 'boolean') next.exists = saved.exists
      if (saved.revision === null || typeof saved.revision === 'string') next.revision = saved.revision
      next.loadNotice = normalizeNoticeState(saved.loadNotice)
      next.saveNotice = normalizeNoticeState(saved.saveNotice)
      if (next.saveNotice && LEGACY_FIX_FIELDS.has(next.saveNotice.text)) {
        next.saveNotice = null
      }
      if (saved.step === 1 || saved.step === 2 || saved.step === 3) next.step = saved.step
      next.mapping = normalizeMappingState(saved.mapping)
      next.exploreLimitDraft = Object.fromEntries(EXPLORE_LIMIT_FIELDS
        .filter((key) => typeof saved.exploreLimitDraft?.[key] === 'string')
        .map((key) => [key, saved.exploreLimitDraft[key]]))
      if (EXPLORE_LIMIT_FIELDS.every((key) => Number.isInteger(saved.projectExploreLimits?.[key]))) {
        next.projectExploreLimits = saved.projectExploreLimits
      }
      if (saved.envPhase === 'checking' || saved.envPhase === 'ready'
        || saved.envPhase === 'blocked' || saved.envPhase === 'error') {
        next.envPhase = saved.envPhase
      }
      if (plainObject(saved.envReport)) next.envReport = saved.envReport
      if (saved.runPhase === 'error') {
        const runError = typeof saved.runError === 'string' ? saved.runError : ''
        if (LEGACY_FIX_FIELDS.has(runError)) {
          next.runError = ''
        } else {
          next.runPhase = 'error'
          next.runError = runError
        }
      } else if (saved.runPhase === 'done' && checkResultIsValid(saved.runResult)) {
        next.runPhase = 'done'
        next.runResult = saved.runResult
        next.reportOpen = saved.reportOpen === true
      }
      if (exploreResultIsValid(saved.exploreResult)) {
        next.explorePhase = 'done'
        next.exploreResult = saved.exploreResult
      }
      if (saved.explorePhase === 'error') {
        const exploreError = typeof saved.exploreError === 'string' ? saved.exploreError : ''
        if (!LEGACY_FIX_FIELDS.has(exploreError)) {
          next.explorePhase = 'error'
          next.exploreError = exploreError
        }
      }
      return next
    }

    function readPanelSession() {
      if (typeof window === 'undefined') return null
      try {
        const raw = window.sessionStorage.getItem(PANEL_SESSION_KEY)
        if (raw === null || raw === '') return null
        const parsed = JSON.parse(raw)
        if (!plainObject(parsed) || parsed.version !== PANEL_SESSION_VERSION || !plainObject(parsed.state)) {
          return null
        }
        return normalizePanelState(parsed.state)
      } catch {
        return null
      }
    }

    function createPanelStore() {
      const restored = readPanelSession()
      let state = restored === null ? createEmptyPanelState() : restored
      const listeners = new Set()
      return {
        booted: restored !== null,
        getState: () => state,
        subscribe(listener) {
          listeners.add(listener)
          return () => listeners.delete(listener)
        },
        setState(updater) {
          const next = typeof updater === 'function' ? updater(state) : updater
          if (next === state) return
          state = next
          try {
            window.sessionStorage.setItem(
              PANEL_SESSION_KEY,
              JSON.stringify({ version: PANEL_SESSION_VERSION, state }),
            )
          } catch {
            // The in-memory store still preserves the panel across navigation.
          }
          for (const listener of [...listeners]) {
            try {
              listener()
            } catch {
              // A failing subscriber must not block the remaining subscribers.
            }
          }
        },
      }
    }

    const panelStore = createPanelStore()

    function usePanelState(key) {
      const getSnapshot = React.useCallback(() => panelStore.getState()[key], [key])
      const value = React.useSyncExternalStore(panelStore.subscribe, getSnapshot)
      const setValue = React.useCallback((updater) => {
        panelStore.setState((current) => {
          const nextValue = typeof updater === 'function' ? updater(current[key]) : updater
          if (Object.is(nextValue, current[key])) return current
          return { ...current, [key]: nextValue }
        })
      }, [key])
      return [value, setValue]
    }

    function DesignFidelityPage(props) {
      const t = typeof props.t === 'function' ? props.t : (key) => key
      const pickDirectory = props.pickDirectory
      const workspaceHook = typeof props.useWorkspaces === 'function' ? props.useWorkspaces : null
      const [projectRoot, setProjectRoot] = usePanelState('projectRoot')
      const hadRememberedProject = React.useRef(projectRoot !== '')
      const [useConfig, setUseConfig] = usePanelState('useConfig')
      const [loadedRoot, setLoadedRoot] = usePanelState('loadedRoot')
      const [form, setForm] = usePanelState('form')
      const [savedForm, setSavedForm] = usePanelState('savedForm')
      const [configPath, setConfigPath] = usePanelState('configPath')
      const [exists, setExists] = usePanelState('exists')
      const [revision, setRevision] = usePanelState('revision')
      const [busy, setBusy] = React.useState('')
      const [loadNotice, setLoadNotice] = usePanelState('loadNotice')
      const [saveNotice, setSaveNotice] = usePanelState('saveNotice')
      const [pendingDiscard, setPendingDiscard] = React.useState(null)
      const requestSequence = React.useRef(0)
      const firstPanelMount = React.useRef(!panelStore.booted).current
      const [envPhase, setEnvPhase] = usePanelState('envPhase')
      const [envReport, setEnvReport] = usePanelState('envReport')
      const [envError, setEnvError] = usePanelState('envError')
      const [envGateOpen, setEnvGateOpen] = React.useState(firstPanelMount)
      const envSequence = React.useRef(0)
      const envStarted = React.useRef(false)
      const [step, setStep] = usePanelState('step')
      const [mapping, setMapping] = usePanelState('mapping')
      const [runPhase, setRunPhase] = usePanelState('runPhase')
      const [runResult, setRunResult] = usePanelState('runResult')
      const [runError, setRunError] = usePanelState('runError')
      const [reportOpen, setReportOpen] = usePanelState('reportOpen')
      const [explorePhase, setExplorePhase] = usePanelState('explorePhase')
      const [exploreResult, setExploreResult] = usePanelState('exploreResult')
      const [exploreError, setExploreError] = usePanelState('exploreError')
      const [exploreLimitDraft, setExploreLimitDraft] = usePanelState('exploreLimitDraft')
      const [projectExploreLimits, setProjectExploreLimits] = usePanelState('projectExploreLimits')
      const [exploreLimitSpec, setExploreLimitSpec] = React.useState(null)
      const [exploreLimitReadError, setExploreLimitReadError] = React.useState(false)
      const [exploreLimitRetry, setExploreLimitRetry] = React.useState(0)
      const exploreRangeRef = React.useRef(null)
      const [exploreQuery, setExploreQuery] = React.useState('')
      const previewRef = React.useRef(null)
      const [exploreView, setExploreView] = React.useState('states')
      const [exploreSelectedId, setExploreSelectedId] = React.useState('')
      const [exploreShot, setExploreShot] = React.useState(null)
      const [toasts, setToasts] = React.useState([])
      const toastSequence = React.useRef(0)
      const entryCheckLock = React.useRef(false)
      const exploreSequence = React.useRef(0)
      const pageRef = React.useRef(null)
      const previousStep = React.useRef(1)

      const resetRun = () => {
        setRunPhase('idle')
        setRunResult(null)
        setRunError('')
        setReportOpen(false)
      }

      const resetExplore = () => {
        exploreSequence.current += 1
        setExplorePhase('idle')
        setExploreResult(null)
        setExploreError('')
        setMapping((previous) => previous.appliedPage ? { ...previous, appliedPage: null } : previous)
      }

      const dismissToast = React.useCallback((id) => {
        setToasts((previous) => previous.filter((toast) => toast.id !== id))
      }, [])

      const pushToast = React.useCallback((text, kind = 'info', duration = 6000) => {
        const value = typeof text === 'string' ? text.trim() : ''
        if (value === '') return
        setToasts((previous) => {
          const expiresAt = Date.now() + duration
          const index = previous.findIndex((toast) => toast.text === value && toast.kind === kind)
          if (index >= 0) {
            const next = [...previous]
            next[index] = { ...next[index], expiresAt }
            return next
          }
          toastSequence.current += 1
          return [...previous, {
            id: `dsh-df-toast-${toastSequence.current}`,
            kind,
            text: value,
            expiresAt,
          }].slice(-4)
        })
      }, [])

      const showValidationErrors = React.useCallback((errorsList) => {
        const maps = Array.isArray(errorsList) ? errorsList : [errorsList]
        const messages = []
        for (const errors of maps) {
          for (const message of errorMessages(errors)) {
            if (!messages.includes(message)) messages.push(message)
          }
        }
        if (messages.length === 0) return false
        pushToast(messages.join('\n'), 'error', 7000)
        return true
      }, [pushToast])

      const checkEntryAccess = async (patch) => {
        if (entryCheckLock.current) return false
        entryCheckLock.current = true
        setBusy('checking')
        try {
          let payload
          try {
            payload = await requestEntryCheck({
              designUrl: patch.designUrl,
              appUrl: patch.appUrl,
            })
          } catch (error) {
            pushToast(
              t('entryCheckFailed').replace('{detail}', () => messageOf(error)),
              'error',
              9000,
            )
            return false
          }
          if (!entryCheckResultIsValid(payload)) {
            pushToast(t('entryCheckInvalidResponse'), 'error', 9000)
            return false
          }
          const failures = []
          const errors = {}
          if (!payload.entries.design.ok) {
            failures.push(formatEntryCheckFailure(t('designLabel'), payload.entries.design, t))
            errors.designUrl = true
          }
          if (!payload.entries.app.ok) {
            failures.push(formatEntryCheckFailure(t('appLabel'), payload.entries.app, t))
            errors.appUrl = true
          }
          if (failures.length > 0) {
            pushToast(failures.join('\n'), 'error', 9000)
            focusFirstError(errors, ENTRY_FIELD_IDS)
            return false
          }
          return true
        } finally {
          entryCheckLock.current = false
          setBusy((current) => (current === 'checking' ? '' : current))
        }
      }

      React.useEffect(() => {
        if (toasts.length === 0) return undefined
        const now = Date.now()
        const timers = toasts.map((toast) => setTimeout(
          () => dismissToast(toast.id),
          Math.max(0, toast.expiresAt - now),
        ))
        return () => {
          for (const timer of timers) clearTimeout(timer)
        }
      }, [toasts, dismissToast])

      React.useEffect(() => {
        if (!exploreResult || !Array.isArray(exploreResult.states)) {
          setExploreSelectedId('')
          setExploreShot(null)
          return
        }
        const fallbackId = exploreResult.states[0] ? exploreResult.states[0].id : ''
        const entryId = typeof exploreResult.entryStateId === 'string'
          && exploreResult.states.some((state) => state.id === exploreResult.entryStateId)
          ? exploreResult.entryStateId
          : fallbackId
        const { appliedPage, designActions } = panelStore.getState().mapping
        const selected = appliedPage?.actions === designActions
          ? explorePages(exploreResult.states, exploreResult.edges).find((state) => matchesAdoptedPage(state, appliedPage))
          : null
        setExploreSelectedId(selected?.id || entryId)
        setExploreQuery('')
        setExploreView('states')
        setExploreShot(null)
      }, [exploreResult])

      const checkEnvironment = async (options = {}) => {
        const openGate = options.openGate !== false
        const sequence = envSequence.current + 1
        envSequence.current = sequence
        if (openGate) setEnvGateOpen(true)
        setEnvPhase('checking')
        setEnvReport(null)
        setEnvError('')
        try {
          const payload = await requestEnvironment()
          if (envSequence.current !== sequence) return
          if (!environmentReportIsValid(payload)) {
            throw new Error(t('envInvalidResponse'))
          }
          setEnvReport(payload)
          if (payload.ok) {
            setEnvPhase('ready')
            setEnvGateOpen(false)
          } else {
            setEnvPhase('blocked')
          }
        } catch (error) {
          if (envSequence.current !== sequence) return
          setEnvReport(null)
          setEnvError(messageOf(error))
          setEnvPhase('error')
        }
      }

      const load = async (rootInput) => {
        const root = String(rootInput ?? '').trim()
        if (root === '') {
          setLoadNotice({ kind: 'error', text: t('projectRequired') })
          return
        }
        const sequence = requestSequence.current + 1
        requestSequence.current = sequence
        setBusy('loading')
        resetRun()
        setPendingDiscard(null)
        setLoadNotice(null)
        setSaveNotice(null)
        try {
          const payload = await requestConfig('GET', root)
          if (requestSequence.current !== sequence) return
          const nextForm = formFromConfig(payload.config)
          const previousDesignKey = designCaptureKey(form)
          setProjectRoot(payload.projectRoot)
          setLoadedRoot(payload.projectRoot)
          setConfigPath(payload.configPath)
          setExists(Boolean(payload.exists))
          setRevision(payload.revision ?? null)
          setForm(nextForm)
          setSavedForm(nextForm)
          setProjectExploreLimits(payload.config.explore ?? null)
          if (payload.projectRoot !== loadedRoot) setExploreLimitDraft({})
          if (designCaptureKey(nextForm) !== previousDesignKey) resetExplore()
          safeStorageSet(LAST_PROJECT_KEY, payload.projectRoot)
          setLoadNotice({
            kind: 'info',
            text: payload.exists ? t('loadedExisting') : t('loadedDefaults'),
          })
        } catch (error) {
          if (requestSequence.current !== sequence) return
          setLoadedRoot('')
          setConfigPath('')
          setExists(false)
          setRevision(null)
          setForm(EMPTY_FORM)
          setSavedForm(EMPTY_FORM)
          setProjectExploreLimits(null)
          resetExplore()
          setLoadNotice({ kind: 'error', text: `${t('readFailed')}: ${messageOf(error)}` })
        } finally {
          if (requestSequence.current === sequence) setBusy('')
        }
      }

      const pick = async () => {
        if (busy !== '' || typeof pickDirectory !== 'function') return
        setLoadNotice(null)
        setSaveNotice(null)
        try {
          const picked = await pickDirectory()
          if (typeof picked === 'string' && picked.trim() !== '') {
            setProjectRoot(picked)
            await load(picked)
          }
        } catch (error) {
          setLoadNotice({ kind: 'error', text: `${t('pickFailed')}: ${messageOf(error)}` })
        }
      }

      const save = async () => {
        if (busy !== '' || loadedRoot === '' || !useConfig) return
        const validation = validateForm(form, t)
        setPendingDiscard(null)
        if (Object.keys(validation.errors).length > 0) {
          showValidationErrors(validation.errors)
          focusFirstError(validation.errors, ENTRY_FIELD_IDS)
          return
        }
        setBusy('saving')
        setSaveNotice(null)
        setLoadNotice(null)
        try {
          const payload = await requestConfig('POST', loadedRoot, validation.patch, revision)
          const nextForm = formFromConfig(payload.config)
          setProjectRoot(payload.projectRoot)
          setLoadedRoot(payload.projectRoot)
          setConfigPath(payload.configPath)
          setExists(true)
          setRevision(payload.revision ?? null)
          setForm(nextForm)
          setSavedForm(nextForm)
          setProjectExploreLimits(payload.config.explore ?? null)
          safeStorageSet(LAST_PROJECT_KEY, payload.projectRoot)
          setSaveNotice({ kind: 'success', text: t('saved') })
        } catch (error) {
          const message = error?.code === 'config-conflict'
            ? t('configConflict')
            : `${t('saveFailed')}: ${messageOf(error)}`
          setSaveNotice({ kind: 'error', text: message })
        } finally {
          setBusy('')
        }
      }

      React.useEffect(() => {
        if (panelStore.booted) return
        panelStore.booted = true
        const remembered = safeStorageGet(LAST_PROJECT_KEY)
        if (remembered !== '' && storedUseConfig()) void load(remembered)
      }, [])

      React.useEffect(() => {
        if (envStarted.current) return
        envStarted.current = true
        if (!firstPanelMount && envPhase === 'ready') return
        void checkEnvironment({ openGate: firstPanelMount })
      }, [])

      React.useEffect(() => {
        const node = pageRef.current
        if (node && typeof node.scrollTo === 'function') node.scrollTo({ top: 0 })
        if (previousStep.current !== step && typeof document !== 'undefined') {
          const title = document.getElementById(`dsh-df-step-title-${step}`)
          if (title && typeof title.focus === 'function') title.focus({ preventScroll: true })
        }
        previousStep.current = step
      }, [step])

      React.useEffect(() => {
        if (runPhase !== 'done' || typeof document === 'undefined') return
        const title = document.getElementById('dsh-df-result-title')
        if (!title) return
        if (typeof title.scrollIntoView === 'function') title.scrollIntoView({ block: 'nearest' })
        if (typeof title.focus === 'function') title.focus({ preventScroll: true })
      }, [runPhase])

      React.useEffect(() => {
        if (step !== 2 || exploreLimitSpec) return undefined
        const controller = new AbortController()
        setExploreLimitReadError(false)
        requestExplore(undefined, controller.signal).then((payload) => {
          if (controller.signal.aborted) return
          if (!isExploreLimitSpec(payload?.limits)) throw new Error('Invalid exploration limits')
          setExploreLimitSpec(payload.limits)
        }).catch(() => {
          if (!controller.signal.aborted) setExploreLimitReadError(true)
        })
        return () => controller.abort()
      }, [step, exploreLimitRetry, exploreLimitSpec])

      const rootFilled = projectRoot.trim() !== ''
      const configActive = useConfig && rootFilled
      const isLoaded = configActive && loadedRoot !== '' && projectRoot.trim() === loadedRoot
      const fieldsDisabled = busy !== '' || (configActive && !isLoaded)
      const exploreBudget = exploreLimitSpec
        ? readExploreLimitDraft(exploreLimitSpec, isLoaded ? projectExploreLimits : null, exploreLimitDraft)
        : null
      const dirty = !sameForm(form, savedForm)
      const limitDraftChanged = EXPLORE_LIMIT_FIELDS.some((key) => {
        if (!(key in exploreLimitDraft)) return false
        if (!exploreBudget) return true
        return exploreBudget.values[key] !== (projectExploreLimits?.[key] ?? exploreLimitSpec[key].default)
      })
      const pathMismatch = configActive && loadedRoot !== '' && projectRoot.trim() !== loadedRoot

      const requestLoad = () => {
        if (busy !== '' || projectRoot.trim() === '') return
        if (dirty || (projectRoot.trim() !== loadedRoot && limitDraftChanged)) {
          setPendingDiscard({ action: 'read' })
          return
        }
        void load(projectRoot)
      }

      const requestPick = () => {
        if (busy !== '' || typeof pickDirectory !== 'function') return
        if (dirty || limitDraftChanged) {
          setPendingDiscard({ action: 'pick' })
          return
        }
        void pick()
      }

      const requestWorkspace = (root) => {
        if (busy !== '') return
        const target = String(root ?? '').trim()
        if (target === '') return
        if (dirty || (target !== loadedRoot && limitDraftChanged)) {
          setPendingDiscard({ action: 'workspace', root: target })
          return
        }
        setProjectRoot(target)
        void load(target)
      }

      const confirmDiscard = () => {
        const action = pendingDiscard
        setPendingDiscard(null)
        if (action?.action === 'read') void load(projectRoot)
        else if (action?.action === 'pick') void pick()
        else if (action?.action === 'workspace') {
          setProjectRoot(action.root)
          void load(action.root)
        }
      }

      const setField = (key) => (event) => {
        const value = event.target.value
        setForm((previous) => ({ ...previous, [key]: value }))
        setLoadNotice(null)
        setSaveNotice(null)
        setPendingDiscard(null)
        resetRun()
        if (key !== 'appUrl') resetExplore()
      }

      const toggleConfig = (next) => {
        if (busy !== '') return
        setUseConfig(next)
        setExploreLimitDraft({})
        safeStorageSet(USE_CONFIG_KEY, next ? '1' : '0')
        setPendingDiscard(null)
        setLoadNotice(null)
        setSaveNotice(null)
        resetRun()
      }

      const setMappingField = (key) => (event) => {
        const value = event.target.value
        setMapping((previous) => ({
          ...previous, [key]: value,
          appliedPage: key === 'designActions' ? null : previous.appliedPage,
        }))
        resetRun()
      }

      const validateEntryForm = async () => {
        const validation = validateForm(form, t)
        setPendingDiscard(null)
        if (Object.keys(validation.errors).length > 0) {
          showValidationErrors(validation.errors)
          focusFirstError(validation.errors, ENTRY_FIELD_IDS)
          return false
        }
        setSaveNotice(null)
        return await checkEntryAccess(validation.patch)
      }

      const validateMappingForm = (options = {}) => {
        const parsed = parseMappingInput(mapping, t)
        if (Object.keys(parsed.errors).length > 0) {
          showValidationErrors(parsed.errors)
          if (options.focus !== false) focusFirstError(parsed.errors, MAPPING_FIELD_IDS)
          return false
        }
        return true
      }

      const goToPages = async () => {
        if (runPhase === 'running') return
        if (busy !== '' || (configActive && !isLoaded)) return
        if (step === 1 && !(await validateEntryForm())) return
        setPendingDiscard(null)
        setStep(2)
      }

      const goToEntry = () => {
        if (runPhase === 'running') return
        setStep(1)
      }

      const goToCompare = () => {
        if (runPhase === 'running') return
        if (busy !== '' || (configActive && !isLoaded)) return
        if (!validateMappingForm()) return
        setStep(3)
      }

      const goToStep = async (target) => {
        if (runPhase === 'running' || target === step) return
        if (target === 1) {
          goToEntry()
          return
        }
        if (busy !== '' || (configActive && !isLoaded)) return
        if (target === 2) {
          await goToPages()
          return
        }
        if (step === 1) {
          if (!(await validateEntryForm())) return
          if (!validateMappingForm({ focus: false })) {
            setStep(2)
            requestAnimationFrame(() => focusFirstError(parseMappingInput(mapping, t).errors, MAPPING_FIELD_IDS))
            return
          }
          setStep(3)
          return
        }
        goToCompare()
      }

      const runCheck = async () => {
        if (runPhase === 'running' || busy !== '' || envPhase !== 'ready') return
        const validation = validateForm(form, t)
        const parsed = parseMappingInput(mapping, t)
        if (Object.keys(validation.errors).length > 0 || Object.keys(parsed.errors).length > 0) {
          setRunResult(null)
          showValidationErrors([validation.errors, parsed.errors])
          return
        }
        if (!(await checkEntryAccess(validation.patch))) return
        setRunPhase('running')
        setRunError('')
        setRunResult(null)
        setReportOpen(false)
        try {
          const payload = await requestCheck({
            projectRoot: configActive ? projectRoot.trim() : '',
            config: validation.patch,
            designSelector: parsed.values.designSelector,
            appSelector: parsed.values.appSelector,
            designActions: parsed.values.designActions,
            appActions: parsed.values.appActions,
          })
          if (!checkResultIsValid(payload)) throw new Error(t('runInvalidResponse'))
          setRunResult(payload)
          setRunPhase('done')
          setReportOpen(true)
        } catch (error) {
          setRunResult(null)
          setRunError(`${t('runFailed')}: ${messageOf(error)}`)
          setRunPhase('error')
        }
      }

      const runExplore = async () => {
        if (explorePhase === 'running' || runPhase === 'running' || busy !== '') return
        if (!exploreBudget) return
        if (exploreBudget.invalid.length) {
          focusExploreLimit(exploreBudget.invalid[0])
          return
        }
        if (envPhase !== 'ready') {
          setExplorePhase('error')
          setExploreError(t('exploreEnvNotReady'))
          return
        }
        const validation = validateForm(form, t)
        if (Object.keys(validation.errors).length > 0) {
          showValidationErrors(validation.errors)
          return
        }
        if (!(await checkEntryAccess(validation.patch))) return
        const sequence = exploreSequence.current + 1
        exploreSequence.current = sequence
        setExplorePhase('running')
        setExploreError('')
        try {
          const payload = await requestExplore({
            projectRoot: configActive ? projectRoot.trim() : '',
            designUrl: validation.patch.designUrl,
            width: validation.patch.width,
            height: validation.patch.height,
            locale: validation.patch.locale,
            colorScheme: validation.patch.colorScheme,
            ...exploreBudget.values,
          })
          if (exploreSequence.current !== sequence) return
          if (!exploreResultIsValid(payload)) throw new Error(t('exploreInvalidResponse'))
          setExploreResult(payload)
          setExplorePhase('done')
        } catch (error) {
          if (exploreSequence.current !== sequence) return
          setExploreError(`${t('exploreFailed')}: ${messageOf(error)}`)
          setExplorePhase('error')
        }
      }

      const focusExploreLimit = (key) => {
        const details = exploreRangeRef.current
        if (!details) return
        details.open = true
        details.querySelector(`#${exploreLimitInputId(key)}`)?.focus()
      }

      const saveExploreLimits = async () => {
        if (!isLoaded || busy !== '' || runPhase === 'running' || explorePhase === 'running' || !exploreBudget) return
        if (exploreBudget.invalid.length) {
          focusExploreLimit(exploreBudget.invalid[0])
          return
        }
        const patch = { explore: exploreBudget.values }
        if (!exists) {
          const validation = validateForm(form, t)
          if (showValidationErrors(validation.errors)) return
          Object.assign(patch, validation.patch)
        }
        setBusy('saving')
        try {
          const payload = await requestConfig('POST', loadedRoot, patch, revision)
          setRevision(payload.revision ?? null)
          setExists(true)
          setProjectExploreLimits(payload.config.explore)
          setExploreLimitDraft({})
          if (!exists) setSavedForm(formFromConfig(payload.config))
          pushToast(t('exploreRangeSaved'), 'success')
        } catch (error) {
          const message = error?.code === 'config-conflict' ? t('configConflict') : `${t('saveFailed')} ${messageOf(error)}`
          pushToast(message, 'error')
        } finally {
          setBusy('')
        }
      }

      const applyExplorePath = (state) => {
        if (runPhase === 'running' || explorePhase === 'running') return
        const actions = state.pathActions.length ? JSON.stringify(state.pathActions, null, 2) : ''
        setExploreSelectedId(state.id)
        setMapping((previous) => ({
          ...previous,
          appliedPage: {
            id: state.id, name: exploreStateText(state), entry: state.entry === true,
            pathSummary: state.pathSummary, actions,
          },
          designActions: actions,
        }))
        pushToast(`${t('exploreApplied')} · ${exploreStateText(state)}`, 'info', 3000)
        resetRun()
      }

      const loadNoticeView = loadNotice
        ? h('p', {
          className: `dsh-df-notice${loadNotice.kind === 'error' ? ' is-error' : ''}`,
          role: loadNotice.kind === 'error' ? 'alert' : 'status',
          'aria-live': 'polite',
        }, loadNotice.text)
        : null
      const gateText = !rootFilled
        ? t('notLoaded')
        : pathMismatch
          ? t('switchHint')
          : t('chosenNotLoaded')
      const gateView = useConfig && !isLoaded && loadNotice === null && busy !== 'loading'
        ? h('p', { className: 'dsh-df-gate', id: 'dsh-df-entry-gate' }, gateText)
        : null
      const discardTarget = pendingDiscard === null
        ? ''
        : pendingDiscard.action === 'workspace'
          ? pendingDiscard.root
          : pendingDiscard.action === 'read'
            ? projectRoot.trim()
            : ''
      const discardView = pendingDiscard === null
        ? null
        : h('div', { className: 'dsh-df-confirm', role: 'alert' },
          h('p', { className: 'dsh-df-confirm-copy' }, t('discardBody')),
          discardTarget !== ''
            ? h('p', { className: 'dsh-df-confirm-target' },
              h('span', null, `${t('projectLabel')} · `),
              h('code', { className: 'dsh-df-path' }, discardTarget))
            : null,
          h('div', { className: 'dsh-df-confirm-actions' },
            h(Button, { onClick: () => setPendingDiscard(null) }, t('discardCancel')),
            h(Button, { onClick: confirmDiscard, danger: true }, t('discardContinue'))))
      const saveStatus = saveNotice
        ? {
          text: saveNotice.text,
          className: saveNotice.kind === 'error' ? ' is-error' : saveNotice.kind === 'success' ? ' is-success' : '',
          role: saveNotice.kind === 'error' ? 'alert' : 'status',
        }
        : configActive && dirty
          ? { text: t('unsaved'), className: ' is-warn', role: 'status' }
          : { text: '', className: '', role: 'status' }
      const envStatusText = envPhase === 'ready'
        ? `${t('envReadySummary')}${envReport && typeof envReport.browserChannel === 'string'
          ? ` · ${t('envChannel')}: ${envReport.browserChannel}`
          : ''}`
        : envPhase === 'blocked'
          ? t('envNotReadySummary')
          : envPhase === 'error'
            ? t('envCheckFailed')
            : t('envChecking')
      const envSummaryClass = envPhase === 'ready'
        ? ' is-success'
        : envPhase === 'blocked' || envPhase === 'error'
          ? ' is-error'
          : ''
      const envSummary = h('div', { className: `dsh-df-env-summary${envSummaryClass}` },
        h('span', {
          className: 'dsh-df-env-summary-text',
          role: 'status',
          'aria-live': 'polite',
        }, envStatusText),
        envPhase === 'blocked' || envPhase === 'error'
          ? h(Button, { onClick: () => setEnvGateOpen(true) }, t('envDetails'))
          : null,
        envPhase === 'checking'
          ? null
          : h(Button, { onClick: () => { void checkEnvironment() } }, t('envRetry')))

      const mappingPreview = parseMappingInput(mapping, t)
      const selectorSummary = `${t('compareDesign')}: ${mappingPreview.values.designSelector || t('compareWholePage')} · ${t('compareApp')}: ${mappingPreview.values.appSelector || t('compareWholePage')}`
      const resultWarnings = runResult && Array.isArray(runResult.warnings) ? runResult.warnings : []
      const resultRegions = runResult && Array.isArray(runResult.topRegions) ? runResult.topRegions : []
      const summaryRow = (label, value) => h('div', { className: 'dsh-df-summary-row', key: label },
        h('span', { className: 'dsh-df-summary-label' }, label),
        h('span', { className: 'dsh-df-summary-value' }, value))
      const exploreRunning = explorePhase === 'running'
      const exploreEdges = exploreResult?.edges || []
      const exploreStates = React.useMemo(() => exploreResult
        ? explorePages(exploreResult.states, exploreResult.edges) : [], [exploreResult])
      const adoptedPage = mapping.appliedPage?.actions === mapping.designActions && !mappingPreview.errors.designActions
        ? mapping.appliedPage : null
      const appliedPage = exploreStates.find((page) => matchesAdoptedPage(page, adoptedPage))
      const comparisonTargets = h(ComparisonTargets, {
        design: comparisonTarget(mappingPreview.values.designActions, mappingPreview.errors.designActions, adoptedPage, t),
        app: comparisonTarget(mappingPreview.values.appActions, mappingPreview.errors.appActions, null, t),
        editable: step === 2, t,
      })
      const exploreStats = exploreResult && exploreResult.stats && typeof exploreResult.stats === 'object'
        ? exploreResult.stats
        : {}
      const exploreTruncated = exploreResult && exploreResult.truncated && typeof exploreResult.truncated === 'object'
        ? exploreResult.truncated
        : {}
      const exploreClickFailures = Number(exploreStats.clickFailureCount) || 0
      const exploreReplayFailures = Number(exploreStats.pathReplayFailureCount) || 0
      const exploreProbeCount = Number(exploreStats.probeCount) || 0
      const exploreBlockedCount = Number(exploreStats.blockedCandidateCount) || 0
      const exploreExternalCount = Number(exploreStats.externalNavigationCount) || 0
      const exploreEffectCountsMap = exploreEffectCounts(exploreEdges)
      const exploreDataCount = exploreEffectCountsMap.data || 0
      const exploreOverlayCount = exploreStates.filter((state) => state.isOverlay === true).length
      const entryIdCandidate = exploreResult && typeof exploreResult.entryStateId === 'string'
        ? exploreResult.entryStateId
        : ''
      const exploreEntryId = exploreStates.some((state) => state.id === entryIdCandidate)
        ? entryIdCandidate
        : (exploreStates[0] ? exploreStates[0].id : '')
      const groups = exploreGroups(exploreStates, exploreView === 'states' ? exploreQuery : '', t)
      const visiblePages = groups.flatMap((group) => group.items)
      const exploreActiveState = visiblePages.find((page) => page.id === exploreSelectedId)
        || visiblePages.find((page) => page.id === exploreEntryId) || visiblePages[0]
      const exploreActiveStateId = exploreActiveState?.id
      const selectPreview = (id) => {
        if (!visiblePages.some((page) => page.id === id)) setExploreQuery('')
        setExploreSelectedId(id)
        requestAnimationFrame(() => {
          const preview = previewRef.current
          if (!preview) return
          if (exploreView === 'map' || getComputedStyle(preview.parentElement).gridTemplateColumns.split(' ').length === 1) {
            preview.focus({ preventScroll: true })
            preview.scrollIntoView({ block: 'start' })
          }
        })
      }
      const exploreActiveChain = exploreActiveState
        ? explorePathChain(exploreStates, exploreActiveState.id)
        : []
      const explorePathIds = new Set(exploreActiveChain.map((state) => state.id))
      const exploreDisabled = exploreRunning || runPhase === 'running'
      const runHasLimits = EXPLORE_LIMIT_FIELDS.every((key) => Number.isInteger(exploreTruncated[key]))
      const hasPendingLimits = runHasLimits && exploreBudget && EXPLORE_LIMIT_FIELDS.some((key) =>
        exploreBudget.values[key] !== exploreTruncated[key])
      const exploreLimitHits = [
        ['timedOut', 'maxDurationMs', 'explorePartialTimedOut'],
        ['reachedMaxStates', 'maxStates', 'explorePartialMaxStates'],
        ['reachedMaxDepth', 'maxDepth', 'explorePartialMaxDepth'],
        ['reachedActionLimit', 'maxActionsPerState', 'explorePartialMaxActions'],
      ].filter(([flag, key]) => exploreTruncated[flag] === true && (key !== 'maxDepth' || exploreTruncated.maxDepth > 0))
        .map(([, key, label]) => ({ key, label: exploreText(t(label), {
          n: exploreTruncated[key] / (key === 'maxDurationMs' ? 1000 : 1),
        }) }))
      if (exploreTruncated.reachedScanLimit === true) {
        const scanLimit = exploreTruncated.maxScanElements
        exploreLimitHits.push({ key: 'scan', label: Number.isInteger(scanLimit)
          ? exploreText(t('explorePartialScanCount'), { n: formatCount(scanLimit) })
          : t('explorePartialScan') })
      }
      if (Number(exploreTruncated.unexpandedStateCount) > 0) {
        exploreLimitHits.push({ key: 'unexpanded', label: exploreText(t('explorePartialUnexpanded'), {
          n: exploreTruncated.unexpandedStateCount,
        }) })
      }
      const exploreSkippedText = exploreBlockedCount > 0 || exploreExternalCount > 0
        ? exploreText(t('exploreSkipped'), {
          blocked: exploreBlockedCount,
          external: exploreExternalCount,
        })
        : ''
      // Older reports include limit notices as strings as well as truncation flags.
      const exploreWarnings = [...new Set(exploreResult?.warnings || [])].filter((warning) => !(
        (exploreTruncated.reachedMaxDepth && warning.startsWith('探索达到深度上限'))
        || (exploreTruncated.reachedMaxStates && warning.startsWith('状态数量达到上限'))
        || (exploreTruncated.reachedActionLimit && warning.startsWith('部分状态的可点击元素超过上限'))
        || (exploreTruncated.reachedScanLimit && warning.startsWith('部分状态的 DOM 扫描达到'))
        || (exploreTruncated.timedOut && warning.startsWith('探索达到时间上限'))
      ))
      const exploreMetric = (key, label, value, sub) => h('div', { key, className: 'dsh-df-explore-metric' },
        h('span', { className: 'dsh-df-explore-metric-label' }, label),
        h('strong', { className: 'dsh-df-explore-metric-value' }, formatCount(value)),
        sub ? h('span', { className: 'dsh-df-explore-metric-sub' }, sub) : null)
      const exploreInspector = exploreActiveState ? h(ExploreInspector, {
        key: exploreActiveStateId,
        state: exploreActiveState, states: exploreStates, edges: exploreEdges,
        chain: exploreActiveChain, t, previewRef,
        onSelect: selectPreview, onApply: applyExplorePath, onOpenShot: setExploreShot,
        disabled: exploreDisabled || busy !== '',
        applied: appliedPage?.id === exploreActiveStateId,
        replacing: mapping.designActions.trim() !== '' && !adoptedPage,
      }) : null
      const exploreButtonLabel = exploreRunning
        ? t('exploreRunning')
        : explorePhase === 'done'
          ? t('exploreRerun')
          : explorePhase === 'error'
            ? t('exploreRetry')
            : t('exploreStart')
      const exploreStatus = exploreRunning
        ? t('exploreRunningHint')
        : explorePhase === 'error'
          ? exploreError
          : ''
      const exploreBody = exploreStates.length === 0
        ? h('p', { className: 'dsh-df-hint' }, t('exploreEmpty'))
        : exploreView === 'map'
          ? h(React.Fragment, null,
            h('p', { className: 'dsh-df-hint' }, t('exploreMapHint')),
          h(ExploreMap, {
              states: exploreStates, selectedId: exploreActiveStateId,
              pathIds: explorePathIds, onSelect: selectPreview, t,
            }), exploreInspector)
          : !groups.length ? h('p', { className: 'dsh-df-hint', role: 'status' }, t('exploreNoMatch'))
            : h('div', { className: 'dsh-df-explore-workspace' },
              h('nav', { className: 'dsh-df-explore-nav', 'aria-label': t('exploreViewStates') },
                groups.map((group) => h('section', { key: group.key },
                  h('h4', null, `${group.name} · ${group.items.length}`),
                  h('ul', { className: 'dsh-df-explore-list' },
                    group.items.map((state) => h(ExploreStateCard, {
                      key: state.id, state, selected: state.id === exploreActiveStateId,
                      applied: state.id === appliedPage?.id, onSelect: selectPreview, t,
                    })))))),
              exploreInspector)
      const exploreRangeView = h('details', { ref: exploreRangeRef, className: 'dsh-df-explore-method' },
        h('summary', null, t('exploreRange'), exploreBudget && !exploreBudget.invalid.length
          ? ` · ${exploreRangeText(exploreBudget.values, t)}` : ''),
        exploreBudget ? h(React.Fragment, null,
            h('div', { className: 'dsh-df-grid' }, EXPLORE_LIMIT_FIELDS.map((key) => {
              const time = key === 'maxDurationMs'
              const scale = time ? 1000 : 1
              const spec = exploreLimitSpec[key]
              const range = { min: spec.minimum / scale, max: spec.maximum / scale, value: spec.default / scale }
              const help = exploreText(t('exploreRangeAllowed'), range)
              return h(Field, {
                key,
                id: exploreLimitInputId(key),
                label: t(EXPLORE_LIMIT_LABELS[key]),
                help: key === 'maxDepth' ? `${help} ${t('exploreRangeEntryOnly')}` : help,
                error: exploreBudget.invalid.includes(key)
                  ? exploreText(t(time ? 'exploreRangeInvalidTime' : 'exploreRangeInvalid'), range) : '',
              }, h('input', {
                className: 'dsh-df-input', type: 'number', min: range.min, max: range.max, step: time ? 0.001 : 1,
                value: exploreBudget.inputs[key], disabled: exploreDisabled || fieldsDisabled,
                onChange: (event) => {
                  const value = event.target.value
                  setExploreLimitDraft((previous) => ({ ...previous, [key]: value }))
                },
              }))
            })),
            h('div', { className: 'dsh-df-explore-toolbar' },
              h(Button, {
                disabled: exploreDisabled || fieldsDisabled,
                onClick: () => setExploreLimitDraft(readExploreLimitDraft(exploreLimitSpec).inputs),
              }, t('exploreRangeReset')),
              isLoaded ? h(Button, {
                disabled: exploreDisabled || fieldsDisabled,
                onClick: () => { void saveExploreLimits() },
              }, t(exists ? 'exploreRangeSave' : 'exploreRangeCreate')) : null),
            !isLoaded ? h('p', null, t('exploreRangeLocal')) : null) : null)
      const exploreResultView = exploreResult === null
        ? null
        : h('div', { className: 'dsh-df-explore-result' },
          runHasLimits ? h('p', { className: 'dsh-df-explore-detail-note' },
            `${t(explorePhase === 'done' ? 'exploreRangeUsed' : 'exploreRangePrevious')} · ${exploreRangeText(exploreTruncated, t)}`,
            hasPendingLimits && !exploreRunning ? ` ${t('exploreRangeNext')}` : '') : null,
          exploreLimitHits.length > 0 ? h('div', { className: 'dsh-df-explore-partial' },
            h('strong', null, t('explorePartial')),
            h('ul', { className: 'dsh-df-explore-limit-list' }, exploreLimitHits.map(({ key, label }) =>
              h('li', { key }, label,
                exploreBudget && EXPLORE_LIMIT_LABELS[key] && !exploreDisabled ? h('button', {
                  type: 'button', className: 'dsh-df-link', onClick: () => focusExploreLimit(key),
                }, exploreText(t('exploreRangeAdjust'), { field: t(EXPLORE_LIMIT_LABELS[key]) })) : null)))) : null,
          exploreWarnings.length > 0
            ? h('ul', { className: 'dsh-df-result-list dsh-df-explore-partial', role: 'status' },
              exploreWarnings.map((warning) => h('li', { key: warning }, warning))) : null,
          h('div', { className: 'dsh-df-explore-toolbar' },
            h('div', { className: 'dsh-df-explore-views', role: 'group', 'aria-label': t('exploreViewsLabel') },
              [['states', 'exploreViewStates'], ['map', 'exploreViewMap']].map(([key, labelKey]) => h('button', {
                key, type: 'button',
                className: `dsh-df-explore-view${exploreView === key ? ' is-active' : ''}`,
                'aria-pressed': exploreView === key,
                onClick: () => { setExploreSelectedId(exploreActiveStateId); setExploreQuery(''); setExploreView(key) },
              }, t(labelKey)))),
            exploreView === 'states' ? h('input', {
              className: 'dsh-df-input', type: 'search', placeholder: t('exploreSearch'),
              'aria-label': t('exploreSearch'), value: exploreQuery,
              onChange: (event) => setExploreQuery(event.target.value),
            }) : null),
          exploreBody)
      const exploreDetails = !exploreResult ? null
        : h('details', { className: 'dsh-df-group dsh-df-explore-method dsh-df-explore-result' },
          h('summary', null, t('exploreDetails')),
          h('p', null, exploreText(t('exploreDuration'), {
            seconds: Math.round((exploreStats.elapsedMs || 0) / 1000), count: exploreStats.transitionCount || 0,
          })),
          h('div', { className: 'dsh-df-explore-metrics' },
            exploreMetric('states', t('exploreMetricStates'), exploreStates.length,
              exploreOverlayCount > 0
                ? exploreText(t('exploreMetricOverlays'), { n: exploreOverlayCount })
                : ''),
            exploreMetric('probes', t('exploreMetricProbes'), exploreProbeCount,
              exploreText(t('exploreMetricEdges'), { n: exploreEdges.length })),
            exploreMetric('merged', t('exploreMetricMerged'), exploreDataCount,
              t('exploreMetricMergedSub')),
            exploreMetric('failures', t('exploreMetricFailures'),
              exploreClickFailures + exploreReplayFailures,
              exploreText(t('exploreMetricFailureSub'), {
                click: exploreClickFailures,
                replay: exploreReplayFailures,
              }))),
          exploreSkippedText !== ''
            ? h('p', { className: 'dsh-df-explore-meta' }, exploreSkippedText)
            : null,
          h('details', { className: 'dsh-df-explore-method' },
            h('summary', null, t('exploreMethodTitle')),
            h('p', null, t('exploreMethodBody')),
            h('p', null, t('exploreMethodLimits'))),
          h('h4', { className: 'dsh-df-result-subtitle' }, t('exploreViewLog')),
          h(ExploreLog, { edges: exploreEdges, states: exploreStates, probeCount: exploreProbeCount, t }))
      const flowActions = step === 1
        ? [
          h(Button, {
            key: 'next',
            onClick: goToPages,
            disabled: busy !== '' || (configActive && !isLoaded),
            primary: true,
            'aria-describedby': gateView ? 'dsh-df-entry-gate' : undefined,
          }, busy === 'checking' ? t('checkingEntry') : t('nextStep')),
        ]
        : step === 2
          ? [
            h(Button, {
              key: 'previous',
              onClick: goToEntry,
              disabled: runPhase === 'running' || busy !== '',
            }, t('previousStep')),
            h(Button, {
              key: 'next',
              onClick: goToCompare,
              disabled: runPhase === 'running' || busy !== '',
              primary: true,
            }, t('nextStep')),
          ]
          : [
            h(Button, {
              key: 'previous',
              onClick: goToPages,
              disabled: runPhase === 'running' || busy !== '',
            }, t('previousStep')),
            h(Button, {
              key: 'run',
              onClick: runCheck,
              disabled: runPhase === 'running' || envPhase !== 'ready' || busy !== '',
              primary: true,
            }, busy === 'checking'
              ? t('checkingEntry')
              : runPhase === 'running'
                ? t('runningButton')
                : runPhase === 'done'
                  ? t('rerunButton')
                  : t('runButton')),
          ]

      return h('div', { className: 'dsh-df-page', ref: pageRef },
        h('style', null, CSS),
        h(ToastViewport, {
          toasts,
          onDismiss: dismissToast,
          t,
        }),
        h(EnvironmentGate, {
          open: envGateOpen,
          phase: envPhase,
          report: envReport,
          error: envError,
          t,
          onRetry: () => { void checkEnvironment() },
          onClose: () => setEnvGateOpen(false),
        }),
        h(ReportViewer, {
          open: reportOpen,
          reportUrl: runResult && typeof runResult.reportUrl === 'string' ? runResult.reportUrl : '',
          reportPath: runResult && typeof runResult.reportPath === 'string' ? runResult.reportPath : '',
          t,
          onClose: () => setReportOpen(false),
        }),
        h(ExploreScreenshotDialog, {
          shot: exploreShot,
          t,
          onClose: () => setExploreShot(null),
        }),
        h('div', { className: 'dsh-df-inner' },
          h('header', { className: 'dsh-df-header' },
            h('div', { className: 'dsh-df-header-row' },
              h('div', { className: 'dsh-df-header-main' },
                h('p', { className: 'dsh-df-eyebrow' }, t('eyebrow')),
                h('h1', { className: 'dsh-df-title' }, t('title'))),
              envSummary),
            h('p', { className: 'dsh-df-subtitle' }, t('subtitle'))),

          h('div', { className: 'dsh-df-flow' },
            h('ol', { className: 'dsh-df-steps', 'aria-label': t('flowLabel') },
              STEPS.map((stepDef, index) => {
                const target = index + 1
                const current = step === target
                const done = step > target
                const locked = runPhase === 'running'
                  || (target > 1 && (busy !== '' || (configActive && !isLoaded)))
                return h('li', {
                  key: stepDef.key,
                  className: `dsh-df-step${current ? ' is-current' : ''}${done ? ' is-done' : ''}`,
                },
                h('button', {
                  type: 'button',
                  className: 'dsh-df-step-button',
                  'aria-current': current ? 'step' : undefined,
                  disabled: !current && locked,
                  onClick: () => goToStep(target),
                },
                h('span', { className: 'dsh-df-step-no' }, String(target)),
                h('span', null, t(stepDef.key)),
                done
                  ? h('span', {
                    className: 'dsh-df-step-done',
                    'aria-label': t('stepDone'),
                  }, '✓')
                  : null))
              })),
            h('div', {
              className: 'dsh-df-flow-actions',
              role: 'group',
              'aria-label': t('flowActionsLabel'),
            }, flowActions)),

          step === 1 ? h('section', { className: 'dsh-df-card', 'aria-busy': busy !== '' },
            h('div', { className: 'dsh-df-card-head' },
              h('h2', {
                id: 'dsh-df-step-title-1',
                className: 'dsh-df-card-title',
                tabIndex: -1,
              }, t('projectTitle'))),
            h('p', { className: 'dsh-df-copy' }, t('projectIntro')),

            h('div', { className: 'dsh-df-group' },
              h('div', { className: 'dsh-df-switch-row' },
                h('button', {
                  id: 'dsh-df-config-enabled',
                  type: 'button',
                  role: 'switch',
                  'aria-checked': useConfig,
                  'aria-labelledby': 'dsh-df-config-enabled-label',
                  'aria-describedby': 'dsh-df-config-enabled-help',
                  className: `dsh-df-switch${useConfig ? ' is-on' : ''}`,
                  disabled: busy !== '',
                  onClick: () => toggleConfig(!useConfig),
                }, h('span', { className: 'dsh-df-switch-thumb', 'aria-hidden': true })),
                h('label', {
                  id: 'dsh-df-config-enabled-label',
                  htmlFor: 'dsh-df-config-enabled',
                  className: 'dsh-df-switch-label',
                }, t('projectConfigSwitch')),
                h('p', {
                  className: 'dsh-df-switch-help',
                  id: 'dsh-df-config-enabled-help',
                }, useConfig
                  ? t('projectConfigHelp')
                  : loadedRoot !== '' && dirty
                    ? t('projectConfigOffDirtyHint')
                    : t('projectConfigOffHint'))),

              useConfig
                ? h(React.Fragment, null,
                  h('div', { className: 'dsh-df-row dsh-df-project-row' },
                    h('div', { className: 'dsh-df-project-field' },
                      h('label', { className: 'dsh-df-label', htmlFor: 'dsh-df-project-root' }, t('projectLabel')),
                      h('input', {
                        id: 'dsh-df-project-root',
                        className: 'dsh-df-input dsh-df-project-input',
                        type: 'text',
                        value: projectRoot,
                        placeholder: t('projectPlaceholder'),
                        disabled: busy !== '',
                        spellCheck: false,
                        autoComplete: 'off',
                        required: true,
                        'aria-required': true,
                        onChange: (event) => {
                          setProjectRoot(event.target.value)
                          resetRun()
                          setLoadNotice(null)
                          setSaveNotice(null)
                          setPendingDiscard(null)
                        },
                        onKeyDown: (event) => {
                          if (event.key === 'Enter' && busy === '') {
                            event.preventDefault()
                            requestLoad()
                          }
                        },
                      })),
                    h('div', { className: 'dsh-df-project-actions' },
                      h(Button, {
                        onClick: requestPick,
                        disabled: busy !== '' || typeof pickDirectory !== 'function',
                        primary: !isLoaded && projectRoot.trim() === '',
                      }, t('pickDirectory')),
                      h(Button, {
                        onClick: requestLoad,
                        disabled: busy !== '' || projectRoot.trim() === '',
                        primary: !isLoaded && projectRoot.trim() !== '',
                      }, busy === 'loading' ? t('reading') : t('readConfig')))),

                  workspaceHook
                    ? h(WorkspaceChooser, {
                      useWorkspaces: workspaceHook,
                      t,
                      projectRoot,
                      busy,
                      autoSeed: !hadRememberedProject.current,
                      onSelect: requestWorkspace,
                      onSeed: setProjectRoot,
                    })
                    : null,

                  h('div', { className: 'dsh-df-file-row' },
                    h('span', null, t('configFile')),
                    configPath && isLoaded
                      ? h('code', { className: 'dsh-df-path' }, configPath)
                      : h('span', { className: 'dsh-df-hint' }, t('configFileUnloaded')),
                    configPath && isLoaded
                      ? h('span', { className: `dsh-df-badge${exists ? '' : ' is-new'}` },
                        exists ? t('configFileExists') : t('configFileNew'))
                      : null),
                  loadNoticeView,
                  gateView,
                  discardView)
                : null,
            useConfig || saveStatus.text !== ''
              ? h('div', { className: 'dsh-df-form-actions' },
                h('span', {
                  className: `dsh-df-status${saveStatus.className}`,
                  role: saveStatus.role,
                  'aria-live': 'polite',
                }, saveStatus.text),
                useConfig
                  ? h(Button, {
                    onClick: save,
                    disabled: busy !== '' || !isLoaded,
                  }, busy === 'saving' ? t('saving') : t('saveButton'))
                  : null)
              : null),

            h('div', { className: 'dsh-df-group' },
              h('h3', { className: 'dsh-df-group-title' }, t('entryTitle')),
              h('p', { className: 'dsh-df-copy' }, t('entryIntro')),
              h('div', { className: 'dsh-df-entry-grid' },
                h(EntryField, {
                  id: 'dsh-df-design-url',
                  label: t('designLabel'),
                  role: t('designRole'),
                  tone: 'design',
                  icon: h(DesignSourceIcon),
                  requiredLabel: t('requiredLabel'),
                  help: t('designHelp'),
                  example: 'file:///path/to/design.html',
                  exampleLabel: t('exampleLabel'),
                }, h('input', {
                  id: 'dsh-df-design-url',
                  className: 'dsh-df-input',
                  type: 'text',
                  value: form.designUrl,
                  placeholder: t('designPlaceholder'),
                  disabled: fieldsDisabled,
                  required: true,
                  'aria-required': true,
                  inputMode: 'url',
                  spellCheck: false,
                  autoComplete: 'off',
                  onChange: setField('designUrl'),
                })),
                h(EntryField, {
                  id: 'dsh-df-app-url',
                  label: t('appLabel'),
                  role: t('appRole'),
                  tone: 'app',
                  icon: h(AppPageIcon),
                  requiredLabel: t('requiredLabel'),
                  help: t('appHelp'),
                  example: 'http://localhost:5173/page',
                  exampleLabel: t('exampleLabel'),
                }, h('input', {
                  id: 'dsh-df-app-url',
                  className: 'dsh-df-input',
                  type: 'text',
                  value: form.appUrl,
                  placeholder: t('appPlaceholder'),
                  disabled: fieldsDisabled,
                  required: true,
                  'aria-required': true,
                  inputMode: 'url',
                  spellCheck: false,
                  autoComplete: 'off',
                  onChange: setField('appUrl'),
                })))),

            h('div', { className: 'dsh-df-group' },
              h('h3', { className: 'dsh-df-group-title' }, t('captureTitle')),
              h('p', { className: 'dsh-df-copy' }, t('captureIntro')),
              h('div', { className: 'dsh-df-grid' },
                h(Field, {
                  id: 'dsh-df-width',
                  label: t('widthLabel'),
                  help: '320–3840',
                  required: true,
                }, h('input', {
                  id: 'dsh-df-width',
                  className: 'dsh-df-input',
                  type: 'number',
                  min: 320,
                  max: 3840,
                  step: 1,
                  value: form.width,
                  disabled: fieldsDisabled,
                  required: true,
                  'aria-required': true,
                  onChange: setField('width'),
                })),
                h(Field, {
                  id: 'dsh-df-height',
                  label: t('heightLabel'),
                  help: '240–3000',
                  required: true,
                }, h('input', {
                  id: 'dsh-df-height',
                  className: 'dsh-df-input',
                  type: 'number',
                  min: 240,
                  max: 3000,
                  step: 1,
                  value: form.height,
                  disabled: fieldsDisabled,
                  required: true,
                  'aria-required': true,
                  onChange: setField('height'),
                })),
                h(Field, {
                  id: 'dsh-df-locale',
                  label: t('localeLabel'),
                  required: true,
                }, h('input', {
                  id: 'dsh-df-locale',
                  className: 'dsh-df-input',
                  type: 'text',
                  value: form.locale,
                  disabled: fieldsDisabled,
                  required: true,
                  'aria-required': true,
                  spellCheck: false,
                  autoComplete: 'off',
                  onChange: setField('locale'),
                })),
                h(Field, {
                  id: 'dsh-df-color-scheme',
                  label: t('colorSchemeLabel'),
                }, h('select', {
                  id: 'dsh-df-color-scheme',
                  className: 'dsh-df-select',
                  value: form.colorScheme,
                  disabled: fieldsDisabled,
                  onChange: setField('colorScheme'),
                },
                h('option', { value: 'light' }, t('lightLabel')),
                h('option', { value: 'dark' }, t('darkLabel')))))),

          ) : null,

          step === 2 ? h('section', { className: 'dsh-df-card', 'aria-busy': runPhase === 'running' || explorePhase === 'running' },
            h('div', { className: 'dsh-df-card-head' },
              h('h2', {
                id: 'dsh-df-step-title-2',
                className: 'dsh-df-card-title',
                tabIndex: -1,
              }, t('pagesTitle'))),
            h('p', { className: 'dsh-df-copy' }, t('pagesIntro')),
            h('div', { className: 'dsh-df-group' },
              h('h3', { className: 'dsh-df-group-title', 'aria-live': 'polite' }, exploreResult
                ? exploreText(t('exploreSummary'), { n: exploreStates.length, overlays: exploreOverlayCount })
                : t('exploreTitle')),
              envPhase !== 'ready'
                ? h('p', { className: 'dsh-df-notice is-error' }, t('exploreEnvNotReady'))
                : null,
              h('div', { className: 'dsh-df-explore-toolbar' },
                h(Button, {
                  onClick: () => { void runExplore() },
                   primary: !exploreResult,
                   disabled: exploreRunning || runPhase === 'running' || busy !== ''
                     || !exploreBudget || envPhase !== 'ready' || (configActive && !isLoaded),
                 }, busy === 'checking' ? t('checkingEntry') : exploreButtonLabel),
                 h('p', { className: 'dsh-df-hint' }, t(exploreResult ? 'exploreNote' : 'exploreIntro'))),
              exploreBudget ? exploreRangeView : h('p', { className: 'dsh-df-run-status', role: 'status' },
                exploreLimitReadError ? t('exploreRangeLoadError') : t('exploreRangeLoading'), ' ',
                exploreLimitReadError ? h('button', {
                  type: 'button', className: 'dsh-df-link', onClick: () => setExploreLimitRetry((value) => value + 1),
                }, t('exploreRangeRetry')) : null),
              exploreRunning ? h('progress', { className: 'dsh-df-explore-progress', 'aria-label': t('exploreRunning') }) : null,
              exploreStatus ? h('p', {
                className: `dsh-df-run-status${explorePhase === 'error' ? ' is-error' : ''}`,
                role: explorePhase === 'error' ? 'alert' : 'status',
                'aria-live': 'polite',
              }, exploreStatus) : null,
              exploreResultView),
            comparisonTargets,
            h('details', { className: 'dsh-df-group dsh-df-explore-method' },
              h('summary', null, t('mappingAdvanced')),
              h('div', { className: 'dsh-df-grid' },
                h(Field, {
                  id: 'dsh-df-design-selector',
                  label: t('designSelectorLabel'),
                  help: t('selectorHelp'),
                  wide: true,
                }, h('input', {
                  id: 'dsh-df-design-selector',
                  className: 'dsh-df-input',
                  type: 'text',
                  value: mapping.designSelector,
                  placeholder: t('selectorPlaceholder'),
                  disabled: runPhase === 'running',
                  spellCheck: false,
                  autoComplete: 'off',
                  onChange: setMappingField('designSelector'),
                })),
                h(Field, {
                  id: 'dsh-df-app-selector',
                  label: t('appSelectorLabel'),
                  help: t('selectorHelp'),
                  wide: true,
                }, h('input', {
                  id: 'dsh-df-app-selector',
                  className: 'dsh-df-input',
                  type: 'text',
                  value: mapping.appSelector,
                  placeholder: t('selectorPlaceholder'),
                  disabled: runPhase === 'running',
                  spellCheck: false,
                  autoComplete: 'off',
                  onChange: setMappingField('appSelector'),
                })),
                h(Field, {
                  id: 'dsh-df-design-actions',
                  label: t('designActionsLabel'),
                  help: t('actionsHelp'),
                  wide: true,
                }, h('textarea', {
                  id: 'dsh-df-design-actions',
                  className: 'dsh-df-input dsh-df-textarea',
                  rows: 4,
                  value: mapping.designActions,
                  placeholder: t('actionsPlaceholder'),
                  disabled: runPhase === 'running',
                  spellCheck: false,
                  autoComplete: 'off',
                  onChange: setMappingField('designActions'),
                })),
                h(Field, {
                  id: 'dsh-df-app-actions',
                  label: t('appActionsLabel'),
                  help: t('actionsHelp'),
                  wide: true,
                }, h('textarea', {
                  id: 'dsh-df-app-actions',
                  className: 'dsh-df-input dsh-df-textarea',
                  rows: 4,
                  value: mapping.appActions,
                  placeholder: t('actionsPlaceholder'),
                  disabled: runPhase === 'running',
                  spellCheck: false,
                  autoComplete: 'off',
                  onChange: setMappingField('appActions'),
                })))),
            exploreDetails,

          ) : null,

          step === 3 ? h('section', { className: 'dsh-df-card', 'aria-busy': runPhase === 'running' },
            h('div', { className: 'dsh-df-card-head' },
              h('h2', {
                id: 'dsh-df-step-title-3',
                className: 'dsh-df-card-title',
                tabIndex: -1,
              }, t('compareTitle'))),
            h('p', { className: 'dsh-df-copy' }, t('compareIntro')),
            h('p', {
              className: `dsh-df-run-status${runPhase === 'error' ? ' is-error' : runPhase === 'done' ? ' is-success' : ''}`,
              role: runPhase === 'error' ? 'alert' : 'status',
              'aria-live': 'polite',
            }, runPhase === 'running'
              ? t('runStarting')
              : runPhase === 'error'
                ? runError
                : runPhase === 'done'
                  ? t('runDone')
                  : ''),
            h('div', { className: 'dsh-df-summary' },
              summaryRow(t('compareDesign'), form.designUrl.trim()),
              summaryRow(t('compareApp'), form.appUrl.trim()),
              summaryRow(t('compareCapture'), `${form.width} × ${form.height} · ${form.locale.trim()} · ${form.colorScheme === 'dark' ? t('darkLabel') : t('lightLabel')}`),
              summaryRow(t('compareSelectors'), selectorSummary)),
            comparisonTargets,
            !configActive
              ? h('p', { className: 'dsh-df-notice' }, t('runInlineHint'))
              : isLoaded && dirty
                ? h('p', { className: 'dsh-df-notice' }, t('runUnsavedHint'))
                : null,
            envPhase !== 'ready'
              ? h('p', { className: 'dsh-df-notice is-error' }, envPhase === 'checking' ? t('runEnvChecking') : t('runEnvNotReady'))
              : null,
            runPhase === 'done' && runResult !== null
              ? h('div', { className: 'dsh-df-result' },
                h('h3', {
                  id: 'dsh-df-result-title',
                  className: 'dsh-df-result-title',
                  tabIndex: -1,
                }, t('resultTitle')),
                h('div', { className: 'dsh-df-metrics' },
                  h('div', { className: 'dsh-df-metric' },
                    h('span', { className: 'dsh-df-metric-label' }, t('resultDifference')),
                    h('strong', { className: 'dsh-df-metric-value' },
                      `${formatCount(runResult.changedPixels)} / ${formatCount(runResult.totalPixels)}`),
                    h('span', { className: 'dsh-df-metric-sub' }, `${runResult.differencePercent}%`)),
                  h('div', { className: 'dsh-df-metric' },
                    h('span', { className: 'dsh-df-metric-label' }, t('resultRegions')),
                    h('strong', { className: 'dsh-df-metric-value' }, formatCount(runResult.regionCount))),
                  h('div', { className: 'dsh-df-metric' },
                    h('span', { className: 'dsh-df-metric-label' }, t('resultStyleFindings')),
                    h('strong', { className: 'dsh-df-metric-value' }, formatCount(runResult.styleFindingCount)))),
                h('p', { className: 'dsh-df-result-summary' }, runResult.summary),
                resultWarnings.length > 0
                  ? h('div', { className: 'dsh-df-result-group' },
                    h('h4', { className: 'dsh-df-result-subtitle' }, t('resultWarnings')),
                    h('ul', { className: 'dsh-df-result-list' },
                      resultWarnings.map((warning, index) => h('li', { key: `warning-${index}` }, warning))))
                  : null,
                resultRegions.length > 0
                  ? h('div', { className: 'dsh-df-result-group' },
                    h('h4', { className: 'dsh-df-result-subtitle' }, t('regionsTitle')),
                    h('ul', { className: 'dsh-df-result-list' },
                      resultRegions.map((region) => h('li', { key: String(region.id) },
                        h('code', { className: 'dsh-df-result-region' },
                          `#${region.id} · (${region.x}, ${region.y}) · ${region.width}×${region.height} · ${formatCount(region.changedPixels)} px`),
                        region.appSelector || region.designSelector
                          ? h('span', { className: 'dsh-df-result-candidates' },
                            [
                              region.appSelector ? `${t('compareApp')}: ${region.appSelector}` : '',
                              region.designSelector ? `${t('compareDesign')}: ${region.designSelector}` : '',
                            ].filter(Boolean).join(' · '))
                          : null))))
                  : null,
                h('div', { className: 'dsh-df-report-row' },
                  h('span', { className: 'dsh-df-result-label' }, t('resultReport')),
                  h('code', { className: 'dsh-df-path' }, runResult.reportPath),
                  h('button', {
                    type: 'button',
                    className: 'dsh-df-link',
                    onClick: () => setReportOpen(true),
                  }, t('viewReport'))))
              : null)
          : null))
    }

    function apply(ctx) {
      const t = ctx.locale.bind(NS)
      ctx.effect(
        () => ctx.locale.register(NS, { zh, en }),
        'dsh-ux-fidelity: client dictionaries',
      )
      ctx.slots.inject('main', () => ctx.slots.register({
        name: 'main',
        key: PANEL_ID,
        locale: NS,
        inject: () => ({
          pickDirectory: () => ctx.get('uiWorkspace')?.pickDirectory?.() ?? Promise.resolve(null),
        }),
      }, DesignFidelityPage))
      ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
        name: 'sidebar.panellist',
        id: PANEL_ID,
        order: 20,
        label: () => t('sidebarLabel'),
        locale: NS,
      }, PanelIcon))
    }

    return {
      inject: ['slots', 'locale'],
      apply,
    }
  },
})
