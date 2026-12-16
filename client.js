/**
 * UX fidelity — Client half.
 *
 * Review screenshot pairs from one analysis, then compare the selected rows.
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
    const ANALYZE_ROUTE = '/dsh-ux-fidelity/api/analyze'
    const FINISH_ROUTE = '/dsh-ux-fidelity/api/finish-exploration'
    const MODELS_ROUTE = '/dsh-ux-fidelity/api/models'
    const COMPARE_ROUTE = '/dsh-ux-fidelity/api/compare-pair'
    const EXPLORE_ROUTE = '/dsh-ux-fidelity/api/explore'
    const EXPLORE_LIMIT_FIELDS = ['maxDepth', 'maxActionsPerState', 'maxStates', 'maxDurationMs']
    const EXPLORE_LIMIT_LABELS = {
      maxDepth: 'exploreRangeMaxDepth',
      maxActionsPerState: 'exploreRangeMaxActions',
      maxStates: 'exploreRangeMaxStates',
      maxDurationMs: 'exploreRangeMaxDuration',
    }
    const EXPLORE_LIMIT_HELP = {
      maxDepth: 'helpMaxDepth',
      maxActionsPerState: 'helpMaxActions',
      maxStates: 'helpMaxStates',
      maxDurationMs: 'helpMaxDuration',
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

    const STEPS = [
      { key: 'stepEntry' },
      { key: 'stepPages' },
      { key: 'stepCompare' },
    ]

    const ENTRY_FIELD_IDS = {
      designUrl: 'dsh-df-design-url',
      appUrl: 'dsh-df-app-url',
      width: 'dsh-df-width',
      height: 'dsh-df-height',
      locale: 'dsh-df-locale',
    }
    const zh = {
      sidebarLabel: 'UX还原度检查',
      eyebrow: 'UX FIDELITY',
      title: 'UX还原度检查',
      subtitle: '填写两个入口，核对页面截图，再对勾选的页面进行还原度检查。',
      flowLabel: '准备流程',
      flowActionsLabel: '流程操作',
      stepEntry: '入口设置',
      stepPages: '页面解析',
      stepCompare: '差异对比',
      stepDone: '已完成',
      projectTitle: '入口设置',
      projectConfigSwitch: '使用项目配置（可选）',
      projectConfigHelp: '打开并填写项目根目录后，可读取和保存该目录下的 dsh-ux-fidelity.config.json。',
      projectConfigNeedRoot: '请选择项目根目录并读取配置，开启后才会使用项目默认值。',
      projectConfigOffHint: '当前仅在此标签页使用。开启后可读取和保存项目默认值。',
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
      entryIntro: '两个地址都会自动检测，均可访问后即可进入下一步。',
      designLabel: '设计稿地址',
      designHelp: '原型网址或本地 HTML 文件的绝对路径',
      designPlaceholder: 'file:///path/to/design.html',
      appLabel: '页面地址',
      appHelp: '运行中的页面网址或本地 HTML 文件的绝对路径',
      appPlaceholder: 'http://localhost:5173/page',
      checkingEntry: '正在检查地址…',
      entryFileReady: '文件可读取',
      entryPageReady: '页面可访问',
      entryRetry: '重新检测',
      entryTooLong: '地址不能超过 4096 个字符。',
      entryCheckInvalid: '地址格式无效。',
      entryCheckUnsupported: '仅支持 http(s)、file:// 或本地绝对路径。',
      entryCheckFileMissing: '文件不存在，请检查路径',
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
      configTitle: '配置中心',
      configOpen: '配置中心',
      configClose: '关闭配置中心',
      configIntro: '统一设置插件的行为和参数。截图条件、分析范围与模型辅助配对都在这里配置，也可以读取或保存项目默认值。',
      configSummaryTitle: '当前配置',
      configEdit: '修改设置',
      configSectionCapture: '截图条件',
      configSectionCaptureDesc: '设计稿和页面共用同一组视口、语言和外观设置。',
      configSectionScope: '分析范围',
      configSectionScopeDesc: '两侧分别探索，找不到更多可尝试的控件时就结束，不必用满以下上限。',
      configSectionModel: '模型辅助配对',
      configSectionModelDesc: '在规则匹配不确定时，让 DSH 模型对候选画面给出排序建议。',
      configSectionProject: '项目默认',
      configSectionProjectDesc: '可选：从项目目录读取默认值，或把当前表单保存为项目默认值。',
      configSummaryCapture: '截图条件',
      configSummaryScope: '分析范围',
      configSummaryModel: '模型辅助',
      configSummaryProject: '项目配置',
      configModelOff: '未启用',
      configModelInactive: '当前范围不生效',
      configProjectStatusOff: '设置仅在当前标签页生效',
      configProjectStatusNoRoot: '未设置项目目录',
      configProjectStatusLoaded: '已加载项目默认值',
      configProjectStatusNotLoaded: '待读取',
      configApply: '应用',
      configApplying: '应用中…',
      configAppliedHint: '点击“应用”后生效；在“项目默认”中保存会立即写入并应用。模型辅助设置只保存在当前页面，不会写入项目配置。',
      configApplyBlockedProject: '请先在“项目默认”中读取当前项目配置，再点击“应用”。',
      configApplyBlockedModel: '请选择用于辅助配对的模型，或关闭模型辅助配对。',
      configReadBeforeSave: '请先读取当前项目配置后再保存。',
      configReadReplaceTitle: '读取项目配置会替换当前表单',
      configReadConfirmBody: '读取会替换当前的入口地址、截图条件和分析范围；尚未应用的修改会丢失。',
      configSavedApplied: '配置已保存并应用到当前页面。',
      configScopeReset: '恢复插件默认值',
      configScopeInvalid: '请先修正分析范围中的输入。',
      configModelInactiveHint: '当前分析范围不点击控件，模型辅助配对不会启用。',
      configModelPrivacyHint: '只发送脱敏后的界面类别和规则证据，配对仍需你确认。',
      configProjectNeedsRead: '项目路径已填写，请先读取配置再应用。',
      configProjectReadHint: '读取配置会把文件中的入口地址、截图条件和分析范围填入当前表单；读取后仍需点击“应用”。',
      configProjectSaveHint: '保存会写入项目配置文件，并同时应用到当前页面；模型辅助配对不会保存。',
      configEntryRequiredForSave: '保存项目配置需要有效的设计稿地址和页面地址，请返回第一步补全后再试。',
      configEntryAddresses: '入口地址',
      helpShow: '查看“{label}”说明',
      helpWidth: '浏览器视口的宽度（像素），默认 1440，范围 320–3840。两侧始终使用相同宽度。宽度会影响响应式布局、换行和元素位置；修改后需要重新分析并重新勾选画面。',
      helpHeight: '浏览器视口的高度（像素），默认 900，范围 240–3000，决定首屏能显示多少内容。两侧始终使用相同高度；修改后需要重新分析并重新勾选画面。',
      helpLocale: '浏览器页面使用的语言（locale），例如 zh-CN 或 en-US。它会影响页面语言、日期和数字格式，以及其他依赖语言的文案。两侧始终使用同一个语言，避免语言不同造成假差异。',
      helpColorScheme: '设置浏览器 prefers-color-scheme，决定页面按浅色还是深色主题渲染。两侧必须一致，否则颜色和对比度差异不能作为还原度依据。',
      helpMaxDepth: '从入口画面开始，最多连续交互多少步。点击或切换选项各算一步，滚动补扫不计步。设为 0 时只采集入口。',
      helpMaxActions: '每个画面最多尝试的候选动作数。同一个下拉框的不同选项分别计数。插件会跳过可识别的提交、删除、退出等操作。',
      helpMaxStates: '每侧最多保留多少个页面或弹窗画面（包含入口）。达到上限后会停止发现新画面，并在分析详情中标记为触达上限。',
      helpMaxDuration: '每侧一次探索最多持续多少秒。达到时间上限时会返回已经发现的部分结果并标记为触达上限；调大可以覆盖更多路径，但也会等待更久。',
      helpModelAssist: '开启后，对于规则无法确定且有多个候选的画面，插件会把界面和操作类别、路径深度、弹窗标记以及规则评分和证据发送给所选的 DSH 模型，让模型给出候选排序建议。模型只调整候选顺序，不会自动确认配对；关闭时只使用本地规则。该设置只保存在当前页面，请只使用脱敏测试数据。',
      helpPairingModel: '选择辅助配对使用的 DSH 模型，列表来自当前 DSH 可用的服务商和模型。调用失败、超时或没有候选项时，会保留规则配对结果；分析完成后可以在分析详情里确认实际使用的模型。',
      helpProjectConfig: '打开后，插件会在项目根目录读取和写入 dsh-ux-fidelity.config.json，保存入口地址、截图条件和分析范围，方便再次使用或供 Agent 工具复用。关闭后所有设置只在当前标签页生效。',
      helpProjectRoot: '配置文件所在的项目根目录，必须是绝对路径。插件只读写这个目录下的 dsh-ux-fidelity.config.json，不会启动服务或修改其他文件。monorepo 中请选择具体子项目目录。',
      helpWorkspace: '从 DSH 已知的工作区快速填入项目根目录。选择工作区只会填入路径，读取配置后才会使用其中的值。',
      helpReadConfig: '从项目根目录读取 dsh-ux-fidelity.config.json 并填入当前表单；文件不存在时填入默认值。读取后还需要点击“应用”才会生效。如果表单中有未保存的修改，会先询问是否替换。',
      helpSaveConfig: '把当前表单中的设计稿地址和页面地址、截图条件和分析范围写入项目配置文件，并同时应用到当前页面。模型辅助配对属于当前页面设置，不会写入项目配置文件。',
      helpProjectFile: '显示当前读取的配置文件位置，以及它是否已经存在。保存时如果文件原本不存在，会创建新文件。',
      helpEntryAddresses: '入口地址决定分析从哪里开始：设计稿是用于对照的原型，页面是正在运行的待检查页面。读取项目配置会替换这里显示的地址，保存项目配置也会写入它们；要修改入口地址请回到第一步。',
      notLoaded: '请在配置中心填写项目根目录并读取配置后再继续。',
      chosenNotLoaded: '请在配置中心重新读取项目配置，或关闭“使用项目配置”后手动填写。',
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
      switchHint: '项目目录已修改；请在配置中心读取配置后切换到新项目。',
      projectRequired: '请先选择项目目录。',
      designRequired: '请填写设计稿地址。',
      designInvalid: '设计稿地址必须是 http(s)、file:// URL 或本地绝对路径。',
      appRequired: '请填写页面地址。',
      appInvalid: '页面地址必须是 http(s)、file:// URL 或本地绝对路径。',
      invalidWidth: '宽度必须是 320–3840 之间的整数。',
      invalidHeight: '高度必须是 240–3000 之间的整数。',
      invalidLocale: '语言不能为空。',
      envIntro: '检查运行对比所需的依赖和浏览器。只做检测，不会自动安装或修改环境。',
      envChecking: '检查中…',
      envCheckingTitle: '正在检查运行环境',
      envCheckingBody: '正在检测 playwright-core 和浏览器，可能需要几秒钟。只做检测，不会自动安装或修改环境。',
      envBlockedTitle: '运行环境未就绪',
      envReadySummary: '环境就绪',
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
      pagesTitle: '页面解析',
      pagesIntro: '自动匹配两侧的页面和弹窗，分析完成后即可勾选要对比的画面。',
      pagesIntroEntry: '只截取两侧的入口画面，不会自动点击控件。',
      pagesSettings: '本次分析设置',
      pagesPerSide: '每侧上限',
      pagesDepthLimit: '每条路径从入口最多交互 {maxDepth} 步',
      pagesActionLimit: '每个画面最多尝试 {maxActionsPerState} 个动作',
      pagesViewLimit: '最多保留 {maxStates} 个画面',
      pagesTimeLimit: '最长探索 {seconds} 秒',
      pagesRulesOnly: '未启用，仅按本地规则配对',
      pagesSetup: '设置并分析',
      pagesStart: '开始分析',
      pagesCancel: '取消分析',
      pagesFinish: '结束探索并配对',
      pagesFinishing: '正在完成当前操作…',
      pagesFinishFailed: '未能提前结束，分析仍在继续。请重试。',
      pagesFinishedEarly: '已提前结束探索，以下配对基于已发现的画面。',
      pagesCancelled: '已取消分析。',
      pagesSetupTitle: '确认分析设置',
      pagesCapture: '两侧使用相同的截图条件和分析范围，每侧单独计数。',
      pagesReplace: '分析完成后会替换当前截图，需重新勾选。',
      pagesConfigMismatch: '分析范围或模型设置已修改，重新分析后生效。',
      pagesPassive: '只采集两侧首次打开的画面，不点击控件。',
      pagesActive: '将在两侧滚动、点击控件，并可切换本地原型的视图选项。请使用测试环境和测试数据。',
      pagesProgress: '正在查找页面',
      pagesPairing: '正在匹配两侧画面',
      livePrepare: '正在准备分析',
      liveLaunch: '正在启动浏览器',
      liveOpen: '正在打开入口',
      liveCapture: '正在截图并识别画面',
      liveReplay: '正在核对路径',
      liveClick: '正在测试控件',
      liveLayerEnd: '正在汇总本层结果',
      liveSave: '正在整理结果',
      liveModel: '模型正在为 {count} 组候选画面排序',
      liveElapsed: '已用时 {time}',
      liveRemaining: '距探索上限 {time}',
      liveTimeout: '已达到探索时限',
      liveLayer: '第 {depth} 层 · 已检查 {done}/{total} 个动作',
      liveAttempts: '尝试 {count} 次',
      liveAll: '查看全部',
      liveRecent: '只看最新 3 个',
      pagesSideRunning: '分析中',
      pagesSideDone: '完成',
      pagesSidePartial: '已获取部分结果',
      pagesSideError: '分析失败',
      pagesSideCount: '发现 {count} 个画面',
      pagesPartialHint: '部分页面可能未被发现。可以先对比已有配对，或调整范围后重新分析。',
      pagesNone: '没有找到页面。请检查入口或查看分析详情后重试。',
      pagesDetails: '分析详情',
      pagesDebugStored: '分析结束或取消时，诊断摘要保存在任务目录的 debug.json。对比后报告目录也会保留一份。原始截图和探索日志可能含敏感信息，请勿直接分享。',
      analysisEyebrow: 'ANALYSIS REPORT',
      analysisDialogSubtitle: '本次探索的条件、范围与结果',
      analysisBodyLabel: '分析详情内容',
      analysisClose: '关闭',
      analysisVerdictDoneTitle: '两侧探索均在设定范围内完成',
      analysisVerdictDoneText: '可以继续核对截图并选择需要对比的画面。',
      analysisVerdictPartialTitle: '部分页面可能未被发现',
      analysisVerdictOneSideErrorTitle: '有一侧分析失败',
      analysisVerdictOneSideErrorText: '另一侧结果仍可查看；请检查失败侧的入口后重试。',
      analysisVerdictErrorTitle: '两侧分析均失败',
      analysisVerdictErrorText: '请检查入口和运行环境后重新分析。',
      analysisKpiStates: '发现画面',
      analysisKpiPairs: '可对比配对',
      analysisKpiProbes: '探索尝试',
      analysisKpiTime: '最长耗时',
      analysisKpiErrors: '页面错误',
      analysisKpiSidesSub: '设计稿 {design} · 页面 {app}',
      analysisKpiPairsSub: '共 {total} 组 · 待确认 {review}',
      analysisKpiErrorsSub: 'console {console} · 未捕获 {page}',
      analysisTimeValue: '{value} 秒',
      analysisUnitSeconds: '秒',
      analysisSectionFindings: '关键发现',
      analysisSectionConditions: '分析条件',
      analysisSectionSides: '两侧探索',
      analysisSectionPairs: '配对结果',
      analysisNoFindings: '本次没有触达上限，也没有发现页面级异常。',
      analysisQueueDone: '已处理完当前队列。时限是上限，不代表所有业务状态均已覆盖。',
      analysisQueueShort: '候选队列已空',
      analysisPartialShort: '结果不完整',
      analysisEarlyShort: '手动结束',
      analysisEntryShort: '仅采集入口',
      analysisUnavailable: '不能对比',
      analysisCaptureMissing: '截图缺失或页面加载失败，无法加入对比。',
      analysisGap: '未完成：{reasons}',
      analysisScanLabel: '候选扫描失败',
      analysisScrollLabel: '滚动未完成',
      analysisPendingLabel: '尚有待处理动作',
      analysisCaptureLabel: '截图失败',
      analysisVerifyLabel: '部分路径尚未验证',
      analysisEntryOnly: '按设置只采集入口，未执行交互。',
      analysisStopReason: '结束原因：',
      analysisIncomplete: '部分动作、路径或截图未能完成，请检查原始提示。',
      analysisScanFailure: '有 {count} 个画面未能采集候选动作，请重试。',
      analysisScrollLimit: '滚动扫描上限',
      analysisScrollLimited: '滚动范围未全部扫描，可能遗漏延迟出现的控件。',
      analysisScrollFailure: '滚动补扫失败 {count} 次，部分区域可能未被检查。',
      analysisRemaining: '待探索动作 {pending} · 未展开画面 {views}',
      analysisPolicyBlocked: '浏览策略拦截',
      analysisPolicyDetail: '浏览模式累计拦截 {count} 次请求（含重放时的重复请求）。依赖这些请求的内容可能未加载。',
      analysisReplayTotals: '路径重放：已验证 {verified} · 未验证 {unknown} · 失败 {failed}',
      analysisReplayHint: '未验证表示尚未重放，不代表路径失败。对比时会重新验证。',
      analysisStateVerified: '已重放',
      analysisStateUnverified: '未验证',
      analysisOutcomes: '交互结果：新画面 {found} · 复访 {revisit} · 数据变化 {data} · 无变化 {noop} · 失败 {failed}',
      analysisOtherOutcomes: '其他结果 {count} 次（如外部跳转或达到上限）',
      analysisMoreMetrics: '查看扫描和耗时明细',
      analysisActionFilter: '过滤候选 {blocked} 次 · 跳过同区域等价动作 {skipped} 次',
      analysisEfficiency: '每分钟新增 {rate} 个画面（不含入口）',
      analysisLastDiscovery: '最后发现画面在第 {last} 秒，此后运行 {tail} 秒',
      analysisPhaseTime: '累计任务用时（秒，部分工作并行）',
      analysisPhases: '开页 {open} · 等待稳定 {settle} · 重放 {replay} · 验证 {verify} · 交互 {action} · 采集 {capture} · 扫描 {scan} · 截图 {screenshot} · 滚动 {scroll}',
      analysisScrollDetail: '滚动补扫 {stops} 次，新增 {added} 个候选动作',
      analysisProbeDetail: '跳过 {skipped} 个同区域等价动作；状态跳转中有 {revisits} 次复访',
      analysisFindingDepth: '深度上限',
      analysisFindingDepthDetail: '更深的界面状态没有继续展开。',
      analysisFindingStates: '画面数量上限',
      analysisFindingStatesDetail: '达到画面数量上限，已停止继续探索。',
      analysisFindingActions: '动作数量上限',
      analysisFindingActionsDetail: '部分画面的候选动作超过上限，只探索了优先级最高的动作。',
      analysisFindingScan: 'DOM 扫描上限',
      analysisFindingScanDetail: '部分状态的 DOM 扫描达到元素数量上限，可能遗漏可点击元素。',
      analysisFindingTime: '时间上限',
      analysisFindingTimeDetail: '探索达到时间上限，结果是部分结果。',
      analysisFindingClicks: '交互失败',
      analysisFindingClicksDetail: '有 {count} 个动作未能执行或采集结果，未继续探索这些分支。',
      analysisFindingPathReplay: '路径重放失败',
      analysisFindingPathReplayDetail: '有 {count} 次路径重放失败，相关分支已停止继续探索。',
      analysisFindingLoadErrors: '画面加载失败',
      analysisFindingLoadErrorsDetail: '部分画面显示加载错误，请检查服务和测试数据后重新分析。',
      analysisFindingPageErrors: '页面报错',
      analysisFindingPageErrorsDetail: '{console} 条 console error、{page} 个未捕获异常。',
      analysisFindingNetwork: '网络请求异常',
      analysisFindingNetworkDetail: '{http} 个 4xx/5xx 响应、{request} 个请求失败。',
      analysisFindingDialogs: '浏览器对话框',
      analysisFindingDialogsDetail: '探索期间处理了 {count} 个浏览器原生对话框（已自动取消）。',
      analysisFindingPopups: '新窗口',
      analysisFindingPopupsDetail: '探索期间拦截并关闭了 {count} 个新窗口。',
      analysisFindingCrashes: '页面崩溃',
      analysisFindingCrashesDetail: '探索期间页面发生 {count} 次崩溃。',
      analysisFindingNote: '提示',
      analysisLimitDepth: '交互深度',
      analysisLimitActions: '候选动作',
      analysisLimitStates: '画面数量',
      analysisLimitTime: '探索时长',
      analysisLimitDepthValue: '{value} 步',
      analysisLimitActionsValue: '{value} 个/界面',
      analysisLimitStatesValue: '{value} 个',
      analysisLimitScanValue: '{value} 个元素',
      analysisViewport: '视口',
      analysisEntries: '分析对象',
      analysisModelTitle: '模型辅助配对',
      analysisModelOff: '本次未启用',
      analysisStatesTitle: '发现的画面',
      analysisStateEntryTag: '入口',
      analysisStateOverlayTag: '弹层',
      analysisStateDepth: '深度 {depth}',
      analysisStateUnreplayable: '不可重放',
      analysisUsageStates: '画面',
      analysisUsageAttempts: '尝试交互',
      analysisUsageTime: '用时',
      analysisUsageLimit: '上限 {value}',
      analysisUsageTransitions: '状态跳转 {count}',
      analysisRawNotes: '原始提示',
      analysisNoStates: '没有发现画面。',
      analysisPairReady: '可对比',
      analysisPairReview: '待确认',
      analysisPairUnmatched: '未配对',
      analysisCandidates: '规则推荐 {suggested} · 可手选 {count}',
      analysisPairCount: '共 {count} 组',
      analysisNoPairs: '没有可展示的配对。',
      analysisNotDiscovered: '未发现',
      pagesModelAssist: '启用 DSH 模型辅助配对',
      pagesModelLabel: '本次配对模型',
      pagesModelDefault: 'DSH 默认',
      pagesModelChoose: '选择服务商和模型',
      pagesModelLoading: '正在读取 DSH 模型列表…',
      pagesModelListError: '无法读取 DSH 模型列表。',
      pagesModelListPartial: '部分服务商的模型暂未加载。',
      pagesModelListEmpty: 'DSH 暂无可选模型。',
      pagesModelDefaultMissing: 'DSH 默认模型 {provider} / {model} 当前不在可选列表中。',
      pagesModelRetry: '重新读取模型',
      pagesModelHelp: '发送界面和操作类别、路径深度、弹窗标记及规则评分和证据。请使用脱敏测试数据，配对仍需确认。',
      pagesModelSuggested: '模型建议',
      pagesModelDone: '已运行模型辅助配对',
      pagesModelSkipped: '本次没有需要模型排序的候选',
      pagesModelFallback: '模型辅助未完成，已保留规则结果',
      pagesModelTimeout: '模型辅助超时，已保留规则结果',
      pagesModelUnavailable: '本次配对模型不可用，已保留规则结果',
      pagesModelAbstained: '模型没有给出有效建议，已保留规则排序',
      pagesCoverageLimited: '对侧探索未完成',
      pagesNoRuleCandidate: '没有通过规则筛选的候选',
      pagesExpired: '本次分析已过期，请重新分析并勾选需要对比的页面。',
      pagesNext: '下一步 · 已选 {count} 对',
      pagesHint: '勾选需要对比的页面。点击任一截图，可放大查看两侧画面。',
      pagesReviewHint: '先核对两侧截图，确认配对后再勾选。也可以更换右侧画面。',
      pagesRetryHint: '当前没有可对比的配对。请核对入口和分析范围后重试。',
      pagesPick: '加入对比',
      pagesPickAll: '全选可对比项',
      pagesClear: '清空选择',
      pagesPairSummary: '可对比 {ready} · 待确认 {review} · 未配对 {missing}',
      pagesEntry: '初始页面',
      pagesReview: '待确认',
      pagesMissing: '本次未发现',
      pagesNoShot: '截图加载失败',
      pagesNoPair: '未配对',
      pagesChoose: '选择实现画面',
      pagesReplaceApp: '更换实现画面',
      pagesResetApp: '取消配对',
      pagesConfirm: '确认配对',
      pagesConfirmed: '已确认配对。勾选「加入对比」后才会进入下一步。',
      pagesCandidates: '请选择右侧画面。确认后，仍需勾选才会加入对比。',
      pagesCandidatesNone: '没有可用的实现画面。可先取消其他行的配对，或调整分析范围后重试。',
      pagesSuggested: '推荐',
      pagesEntryDiff: '首屏内容可能不同，请核对截图。',
      pagesDataDiff: '两侧数据可能不同，请核对截图。',
      pagesAmbiguous: '有多个可能的实现画面。',
      pagesUncertain: '请核对对应画面。',
      pagesUnreplayable: '无法再次打开此画面，请重新分析。',
      pagesSideUnavailable: '此侧分析失败',
      pagesPaths: '查看路径',
      pagesZoom: '放大',
      pagesFit: '适应窗口',
      batchIntro: '将按顺序重新打开已选的 {count} 对页面，核对画面并分别生成报告。',
      batchPending: '等待对比',
      batchStop: '停止对比',
      batchStopped: '已停止对比。已完成的报告仍可查看。',
      batchRunning: '正在对比第 {current} / {count} 对',
      batchResult: '对比完成 · 成功 {done} 对 · 失败 {failed} 对',
      batchChanged: '页面未能回到所选状态，请返回上一步重新分析。',
      exploreRerun: '重新分析',
      exploreRange: '分析范围',
      exploreRangeValues: '{maxDepth} 步 · 每界面 {maxActionsPerState} 个动作 · 最多 {maxStates} 个界面 · {maxDurationMs} 秒',
      exploreRangeLoading: '正在读取分析参数…',
      exploreRangeLoadError: '无法读取分析参数。',
      exploreRangeRetry: '重试读取参数',
      exploreRangeSave: '将截图条件和分析范围保存为项目默认值',
      exploreRangeCreate: '保存入口与项目默认值',
      exploreRangeAllowed: '范围 {min}–{max}，插件默认 {value}。',
      exploreRangeInvalid: '请输入 {min}–{max} 范围内的整数。',
      exploreRangeInvalidTime: '请输入 {min}–{max} 秒，最多保留三位小数。',
      exploreRangeEntryOnly: '设为 0 只截取入口画面，不点击控件。',
      exploreRangeMaxDepth: '每条路径最多交互（步）',
      exploreRangeMaxActions: '每个界面最多尝试的动作数',
      exploreRangeMaxStates: '最多保留的界面数（含入口）',
      exploreRangeMaxDuration: '最长探索时间（秒）',
      exploreFailed: '分析失败',
      exploreInvalidResponse: '分析服务返回了无效的结果。',
      exploreEntryPath: '从入口直接开始，无需动作',
      exploreCancel: '取消',
      exploreScreenshotOpen: '放大截图',
      exploreScreenshotUnavailable: '没有可用截图',
      exploreScreenshotClose: '关闭截图',
      compareTitle: '差异对比',
      compareDesign: '设计稿',
      compareApp: '页面',
      compareCapture: '截图条件',
      runButton: '开始对比',
      rerunButton: '重新对比',
      runningButton: '正在对比…',
      runEnvNotReady: '运行环境未就绪，暂时不能对比；请打开上方的“查看详情”处理后再重新检测。',
      runEnvChecking: '正在检查运行环境，通过后才能运行对比。',
      runFailed: '对比失败',
      runInvalidResponse: '对比服务返回了无效结果。',
      resultDifference: '差异像素',
      resultRegions: '差异区域',
      resultStyleFindings: '样式差异',
      resultWarnings: '注意',
      viewReport: '查看报告',
      reportViewerTitle: '对比报告',
      reportViewerClose: '关闭报告',
      reportViewerFrameTitle: '对比报告内容',
      toastRegion: '页面提示',
      toastDismiss: '关闭提示',
    }

    const en = {
      sidebarLabel: 'UX fidelity check',
      eyebrow: 'UX FIDELITY',
      title: 'UX fidelity check',
      subtitle: 'Enter two addresses, review the screenshots, then compare the selected views.',
      flowLabel: 'Preparation flow',
      flowActionsLabel: 'Flow actions',
      stepEntry: 'Entry setup',
      stepPages: 'Pages & states',
      stepCompare: 'Comparison',
      stepDone: 'done',
      projectTitle: 'Entry setup',
      projectConfigSwitch: 'Use project config (optional)',
      projectConfigHelp: 'When on and a project root is entered, the page can read and save dsh-ux-fidelity.config.json there.',
      projectConfigNeedRoot: 'Choose a project root and read the config to use project defaults.',
      projectConfigOffHint: 'Changes apply to this tab only. Turn on to read and save project defaults.',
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
      entryIntro: 'Enter the design and app addresses for the same page. Both are checked automatically before you continue.',
      designLabel: 'Design source',
      designHelp: 'Prototype URL or absolute path to a local HTML file',
      designPlaceholder: 'file:///path/to/design.html',
      appLabel: 'App URL',
      appHelp: 'Running app URL or absolute path to a local HTML file',
      appPlaceholder: 'http://localhost:5173/page',
      checkingEntry: 'Checking address…',
      entryFileReady: 'File is readable',
      entryPageReady: 'Page is reachable',
      entryRetry: 'Check again',
      entryTooLong: 'Use no more than 4096 characters for the address.',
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
      configTitle: 'Settings',
      configOpen: 'Settings',
      configClose: 'Close settings',
      configIntro: 'Set the plugin’s behavior and parameters in one place. Capture conditions, exploration limits, and model-assisted pairing all live here, along with project defaults.',
      configSummaryTitle: 'Current settings',
      configEdit: 'Edit settings',
      configSectionCapture: 'Capture settings',
      configSectionCaptureDesc: 'The design and app share one viewport, locale, and appearance.',
      configSectionScope: 'Exploration limits',
      configSectionScopeDesc: 'Each side stops when there are no more controls to try. These limits are ceilings, not targets.',
      configSectionModel: 'Model-assisted pairing',
      configSectionModelDesc: 'Let a DSH model rank ambiguous candidates when matching rules are unsure.',
      configSectionProject: 'Project defaults',
      configSectionProjectDesc: 'Optional: read shared defaults from a project directory, or save the current form as project defaults.',
      configSummaryCapture: 'Capture',
      configSummaryScope: 'Limits',
      configSummaryModel: 'Model assist',
      configSummaryProject: 'Project config',
      configModelOff: 'Off',
      configModelInactive: 'Not active for these limits',
      configProjectStatusOff: 'Settings apply to this tab only',
      configProjectStatusNoRoot: 'No project directory',
      configProjectStatusLoaded: 'Project defaults loaded',
      configProjectStatusNotLoaded: 'Needs reading',
      configApply: 'Apply',
      configApplying: 'Applying…',
      configAppliedHint: 'Changes apply after you choose Apply; saving under “Project defaults” writes and applies immediately. Model assistance stays on this page and is never written to the project config.',
      configApplyBlockedProject: 'Read the current project config under “Project defaults” before applying.',
      configApplyBlockedModel: 'Select a model for assisted pairing, or turn model assistance off.',
      configReadBeforeSave: 'Read the current project config before saving.',
      configReadReplaceTitle: 'Reading the project config will replace the current form',
      configReadConfirmBody: 'Reading replaces the current entry addresses, capture settings, and exploration limits; unapplied edits will be lost.',
      configSavedApplied: 'Settings saved and applied to this page.',
      configScopeReset: 'Restore plugin defaults',
      configScopeInvalid: 'Fix the exploration limit inputs first.',
      configModelInactiveHint: 'These limits do not click controls, so model-assisted pairing is not active.',
      configModelPrivacyHint: 'Sends only sanitized UI categories and rule evidence; you still confirm every match.',
      configProjectNeedsRead: 'Enter a project path, then read the config before applying.',
      configProjectReadHint: 'Reading replaces the form with the entry addresses, capture settings, and limits from the file. You still need to click Apply.',
      configProjectSaveHint: 'Saving writes the project config file and applies the values to this page. Model assistance is not saved.',
      configEntryRequiredForSave: 'Saving project config needs valid design and app addresses. Return to step 1 and complete them first.',
      configEntryAddresses: 'Entry addresses',
      helpShow: 'Show explanation for “{label}”',
      helpWidth: 'Browser viewport width in pixels. Default 1440, range 320–3840. Both sides always use the same width. Width changes responsive layout, wrapping, and positions, so re-analyze and select the views again after changing it.',
      helpHeight: 'Browser viewport height in pixels. Default 900, range 240–3000. It determines how much appears above the fold. Both sides always use the same height; re-analyze and select views again after changing it.',
      helpLocale: 'The locale used by the browser page, for example zh-CN or en-US. It affects page language, date and number formats, and other locale-dependent copy. Both sides always use the same locale to avoid false differences.',
      helpColorScheme: 'Sets the browser’s prefers-color-scheme, so pages render in light or dark theme. Both sides must match; otherwise color and contrast differences are not a fidelity finding.',
      helpMaxDepth: 'Maximum steps from the entry view. Each click or option change counts as one step; scroll scans do not count. 0 captures only the entry view.',
      helpMaxActions: 'Maximum actions tried per view. Different choices in one view selector count separately. Recognizable submit, delete, and sign-out actions are skipped.',
      helpMaxStates: 'Maximum views (including the entry) kept per side. When reached, the explorer stops discovering new views, and analysis details mark the limit as reached.',
      helpMaxDuration: 'Maximum exploration seconds for each side. When time runs out, the plugin returns the views found so far and marks the limit as reached. Larger values cover more paths but wait longer.',
      helpModelAssist: 'When on, views with multiple candidates that matching rules cannot resolve are sent to the selected DSH model with UI and action categories, path depth, dialog flags, and rule scores and evidence. The model only ranks candidates and never confirms a match. Off uses local rules only. This setting stays on this page. Use sanitized test data only.',
      helpPairingModel: 'Choose the DSH model used for assisted pairing from the providers and models available to this DSH instance. Failed, timed-out, or no-candidate runs keep the rule-based result; analysis details show the model actually used.',
      helpProjectConfig: 'When on, the plugin reads and writes dsh-ux-fidelity.config.json in the project root, storing entry addresses, capture settings, and exploration limits for reuse and for Agent tools. When off, settings stay in this browser tab.',
      helpProjectRoot: 'Absolute path of the project directory that holds the config file. The plugin only reads and writes dsh-ux-fidelity.config.json there; it starts no services and changes no other files. For a monorepo, choose the specific subproject.',
      helpWorkspace: 'Fill the project root from a workspace known to DSH. Selecting a workspace only fills the path; read the config to use its values.',
      helpReadConfig: 'Read dsh-ux-fidelity.config.json from the project root into the form, or use defaults when the file does not exist. The values still need Apply to take effect. If the form has unsaved edits, you will be asked before they are replaced.',
      helpSaveConfig: 'Write the current design and app addresses, capture settings, and exploration limits to the project config file and apply them to this page. Model-assisted pairing is a page setting and is not written to the project config.',
      helpProjectFile: 'Shows where the loaded config file lives and whether it already exists. Saving creates the file when it is missing.',
      helpEntryAddresses: 'The entry addresses decide where analysis starts: the design source is the reference prototype, and the app page is the running frontend under test. Reading the project config replaces the addresses shown here, and saving writes them; edit them in step 1.',
      notLoaded: 'Open Settings, enter a project root, and read the config before continuing.',
      chosenNotLoaded: 'Open Settings to reload the project config or turn it off to enter addresses manually.',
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
      switchHint: 'The project directory changed; open Settings and read the config to use the new project.',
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
      pagesIntro: 'Analysis matches pages and dialogs on both sides so you can select the pairs to compare.',
      pagesIntroEntry: 'Only the initial views are captured, without clicking any controls.',
      pagesSettings: 'Settings for this analysis',
      pagesPerSide: 'Limits per side',
      pagesDepthLimit: 'Max. steps per path from entry: {maxDepth}',
      pagesActionLimit: 'Max. actions tried per view: {maxActionsPerState}',
      pagesViewLimit: 'Max. views kept: {maxStates}',
      pagesTimeLimit: 'Exploration time limit: {seconds} s',
      pagesRulesOnly: 'Off — matching uses local rules only',
      pagesSetup: 'Set up analysis',
      pagesStart: 'Start analysis',
      pagesCancel: 'Cancel analysis',
      pagesCancelled: 'Analysis canceled.',
      pagesSetupTitle: 'Confirm analysis settings',
      pagesCapture: 'Both sides use the same capture settings and limits. Each limit applies independently to each side.',
      pagesReplace: 'A completed analysis replaces these screenshots and clears your selection.',
      pagesConfigMismatch: 'Exploration limits or model assistance changed; analyze again to apply them.',
      pagesFinish: 'Stop exploring and pair views',
      pagesFinishing: 'Finishing current action…',
      pagesFinishFailed: 'Could not finish early. Analysis is still running. Please retry.',
      pagesFinishedEarly: 'Exploration ended early. Pairs are based on the views found so far.',
      pagesPassive: 'Capture only the two initial views without clicking any controls.',
      pagesActive: 'Analysis scrolls and clicks on both sides, and may switch view options in local prototypes. Use test environments and test data.',
      pagesProgress: 'Finding views',
      pagesPairing: 'Matching views',
      livePrepare: 'Preparing analysis',
      liveLaunch: 'Launching the browser',
      liveOpen: 'Opening the entry page',
      liveCapture: 'Capturing and identifying the view',
      liveReplay: 'Checking the path',
      liveClick: 'Testing control',
      liveLayerEnd: 'Collecting results for this depth',
      liveSave: 'Preparing results',
      liveModel: 'Ranking candidates for {count} groups with the model',
      liveElapsed: 'Elapsed {time}',
      liveRemaining: '{time} until exploration limit',
      liveTimeout: 'Exploration time limit reached',
      liveLayer: 'Depth {depth} · Controls checked: {done}/{total}',
      liveAttempts: 'Attempts: {count}',
      liveAll: 'Show all',
      liveRecent: 'Show latest 3',
      pagesSideRunning: 'Analyzing',
      pagesSideDone: 'Complete',
      pagesSidePartial: 'Partial results',
      pagesSideError: 'Analysis failed',
      pagesSideCount: 'Found {count} views',
      pagesPartialHint: 'Some views may be missing. Compare available pairs or adjust the scope and analyze again.',
      pagesNone: 'No views found. Check the entries or analysis details and try again.',
      pagesDetails: 'Analysis details',
      pagesDebugStored: 'Analysis writes debug.json in the run directory even on cancellation. A copy is also saved with each comparison report. Original images and exploration logs can contain sensitive data.',
      analysisEyebrow: 'ANALYSIS REPORT',
      analysisDialogSubtitle: 'Conditions, scope and results of this run',
      analysisBodyLabel: 'Analysis details content',
      analysisClose: 'Close',
      analysisVerdictDoneTitle: 'Both sides finished within the configured limits',
      analysisVerdictDoneText: 'Review the screenshots and choose the pairs to compare.',
      analysisVerdictPartialTitle: 'Some views may be missing',
      analysisVerdictOneSideErrorTitle: 'One side failed',
      analysisVerdictOneSideErrorText: 'The other side is still available. Check the failed entry and try again.',
      analysisVerdictErrorTitle: 'Both sides failed',
      analysisVerdictErrorText: 'Check the entries and runtime environment, then analyze again.',
      analysisKpiStates: 'Views found',
      analysisKpiPairs: 'Ready pairs',
      analysisKpiProbes: 'Exploration attempts',
      analysisKpiTime: 'Longest run',
      analysisKpiErrors: 'Page errors',
      analysisKpiSidesSub: 'Design {design} · App {app}',
      analysisKpiPairsSub: '{total} pairs · {review} to review',
      analysisKpiErrorsSub: 'console {console} · uncaught {page}',
      analysisTimeValue: '{value} s',
      analysisUnitSeconds: 's',
      analysisSectionFindings: 'Key findings',
      analysisSectionConditions: 'Run settings',
      analysisSectionSides: 'Exploration by side',
      analysisSectionPairs: 'Pairing results',
      analysisNoFindings: 'No limits were reached and no page-level issues were found.',
      analysisQueueDone: 'No eligible actions remain. The time limit is a ceiling, not a guarantee of full coverage.',
      analysisQueueShort: 'Queue exhausted',
      analysisPartialShort: 'Partial results',
      analysisEarlyShort: 'Ended manually',
      analysisEntryShort: 'Entry only',
      analysisUnavailable: 'Cannot compare',
      analysisCaptureMissing: 'The screenshot is missing or the page did not load. This view cannot be compared.',
      analysisGap: 'Incomplete: {reasons}',
      analysisScanLabel: 'Action scan failed',
      analysisScrollLabel: 'Scroll incomplete',
      analysisPendingLabel: 'Pending actions',
      analysisCaptureLabel: 'Screenshot failed',
      analysisVerifyLabel: 'Unverified paths',
      analysisEntryOnly: 'Only the entry was captured, as configured. No interactions were attempted.',
      analysisStopReason: 'Reason for stopping: ',
      analysisIncomplete: 'Some actions, paths or captures failed. Check the notes.',
      analysisScanFailure: 'Could not collect actions in {count} views. Try again.',
      analysisScrollLimit: 'Scroll scan limit',
      analysisScrollLimited: 'Some scrollable areas were not fully scanned. Controls that appear later may be missing.',
      analysisScrollFailure: '{count} scroll scans failed. Some areas may not have been checked.',
      analysisRemaining: 'Pending actions: {pending} · Unexpanded views: {views}',
      analysisPolicyBlocked: 'Blocked by browsing policy',
      analysisPolicyDetail: 'View-only mode blocked {count} requests, including repeats during replay. Dependent content may be missing.',
      analysisReplayTotals: 'Path replays: {verified} verified · {unknown} unverified · {failed} failed',
      analysisReplayHint: 'Unverified paths have not been replayed. They are not failures and will be checked at comparison time.',
      analysisStateVerified: 'Replayed',
      analysisStateUnverified: 'Unverified',
      analysisOutcomes: 'Outcomes: {found} new views · {revisit} revisits · {data} data changes · {noop} unchanged · {failed} failed',
      analysisOtherOutcomes: '{count} other outcomes, such as external navigation or limits',
      analysisMoreMetrics: 'Scan details and timing',
      analysisActionFilter: 'Filtered candidates: {blocked} · Equivalent actions skipped: {skipped}',
      analysisEfficiency: '{rate} new views per minute, excluding the entry',
      analysisLastDiscovery: 'Last view found at {last} s; {tail} s elapsed afterward',
      analysisPhaseTime: 'Total worker time in seconds (some tasks overlap)',
      analysisPhases: 'Open {open} · Settle {settle} · Replay {replay} · Verify {verify} · Interact {action} · Capture {capture} · Scan {scan} · Screenshot {screenshot} · Scroll {scroll}',
      analysisScrollDetail: '{stops} scroll scans found {added} new candidate actions',
      analysisProbeDetail: '{skipped} equivalent actions skipped in the same regions; transitions include {revisits} revisits',
      analysisFindingDepth: 'Depth limit',
      analysisFindingDepthDetail: 'Deeper views were not expanded.',
      analysisFindingStates: 'View limit',
      analysisFindingStatesDetail: 'The view limit was reached and exploration stopped.',
      analysisFindingActions: 'Control limit',
      analysisFindingActionsDetail: 'Some views had more controls than the limit; only the highest-priority actions were tried.',
      analysisFindingScan: 'DOM scan limit',
      analysisFindingScanDetail: 'Some views hit the DOM element scan limit; clickable elements may be missing.',
      analysisFindingTime: 'Time limit',
      analysisFindingTimeDetail: 'The exploration time limit was reached; results are partial.',
      analysisFindingClicks: 'Interaction failures',
      analysisFindingClicksDetail: '{count} actions could not be completed or captured. Their branches were not explored further.',
      analysisFindingPathReplay: 'Path replay failures',
      analysisFindingPathReplayDetail: '{count} path replays failed; affected branches stopped exploring.',
      analysisFindingLoadErrors: 'View load errors',
      analysisFindingLoadErrorsDetail: 'Some views reported load errors. Check the service and test data, then analyze again.',
      analysisFindingPageErrors: 'Page errors',
      analysisFindingPageErrorsDetail: '{console} console errors and {page} uncaught exceptions.',
      analysisFindingNetwork: 'Network errors',
      analysisFindingNetworkDetail: '{http} 4xx/5xx responses and {request} failed requests.',
      analysisFindingDialogs: 'Browser dialogs',
      analysisFindingDialogsDetail: '{count} native browser dialogs were handled and dismissed.',
      analysisFindingPopups: 'Popups',
      analysisFindingPopupsDetail: '{count} popup windows were intercepted and closed.',
      analysisFindingCrashes: 'Page crashes',
      analysisFindingCrashesDetail: 'The page crashed {count} times during exploration.',
      analysisFindingNote: 'Note',
      analysisLimitDepth: 'Interaction depth',
      analysisLimitActions: 'Actions per view',
      analysisLimitStates: 'Views',
      analysisLimitTime: 'Exploration time',
      analysisLimitDepthValue: '{value} steps',
      analysisLimitActionsValue: '{value} per view',
      analysisLimitStatesValue: '{value}',
      analysisLimitScanValue: '{value} elements',
      analysisViewport: 'Viewport',
      analysisEntries: 'Analyzed entries',
      analysisModelTitle: 'Model-assisted pairing',
      analysisModelOff: 'Not enabled for this run',
      analysisStatesTitle: 'Views found',
      analysisStateEntryTag: 'Entry',
      analysisStateOverlayTag: 'Overlay',
      analysisStateDepth: 'Depth {depth}',
      analysisStateUnreplayable: 'Not replayable',
      analysisUsageStates: 'Views',
      analysisUsageAttempts: 'Attempts',
      analysisUsageTime: 'Time',
      analysisUsageLimit: 'Limit {value}',
      analysisUsageTransitions: '{count} transitions',
      analysisRawNotes: 'Raw notes',
      analysisNoStates: 'No views found.',
      analysisPairReady: 'Ready',
      analysisPairReview: 'Needs review',
      analysisPairUnmatched: 'Unpaired',
      analysisCandidates: '{suggested} recommended · {count} selectable',
      analysisPairCount: '{count} pairs',
      analysisNoPairs: 'No pairs to show.',
      analysisNotDiscovered: 'Not found',
      pagesModelAssist: 'Use a DSH model to suggest pairs',
      pagesModelLabel: 'Pairing model for this run',
      pagesModelDefault: 'DSH default',
      pagesModelChoose: 'Select a provider and model',
      pagesModelLoading: 'Loading DSH models…',
      pagesModelListError: 'Could not load DSH models.',
      pagesModelListPartial: 'Some providers’ models could not be loaded.',
      pagesModelListEmpty: 'No DSH models are available.',
      pagesModelDefaultMissing: 'The DSH default {provider} / {model} is currently unavailable in this list.',
      pagesModelRetry: 'Reload models',
      pagesModelHelp: 'Sends screen and action categories, path depth, dialog flags, and rule scores and evidence. Use sanitized test data and confirm suggested pairs.',
      pagesModelSuggested: 'Model suggestion',
      pagesModelDone: 'Model-assisted pairing completed',
      pagesModelSkipped: 'No candidates needed model ranking',
      pagesModelFallback: 'Model assistance did not complete. Rule-based results are available.',
      pagesModelTimeout: 'Model assistance timed out. Rule-based results are available.',
      pagesModelUnavailable: 'The pairing model is unavailable. Rule-based results are available.',
      pagesModelAbstained: 'The model returned no valid suggestions. Rule-based ordering is shown.',
      pagesCoverageLimited: 'Exploration is incomplete on this side',
      pagesNoRuleCandidate: 'No candidates passed the matching rules',
      pagesExpired: 'This analysis has expired. Analyze again and select the pairs you want to compare.',
      pagesNext: 'Next · {count} selected',
      pagesHint: 'Select the pairs to compare. Click either screenshot to enlarge both.',
      pagesReviewHint: 'Confirm a match before including it in the comparison. You can also replace the app screenshot.',
      pagesRetryHint: 'No pairs are available. Check both entries and the analysis scope, then try again.',
      pagesPick: 'Include in comparison',
      pagesPickAll: 'Select available pairs',
      pagesClear: 'Clear selection',
      pagesPairSummary: 'Ready {ready} · Review {review} · Unpaired {missing}',
      pagesEntry: 'Initial view',
      pagesReview: 'Review',
      pagesMissing: 'Not found in this run',
      pagesNoShot: 'Screenshot failed to load',
      pagesNoPair: 'Unpaired',
      pagesChoose: 'Choose app view',
      pagesReplaceApp: 'Change app view',
      pagesResetApp: 'Unpair',
      pagesConfirm: 'Confirm match',
      pagesConfirmed: 'Match confirmed. Select “Include in comparison” to compare this pair.',
      pagesCandidates: 'Choose the app view on the right. Confirming a match does not select it for comparison.',
      pagesCandidatesNone: 'No app views are available. Unpair another row or adjust the scope and analyze again.',
      pagesSuggested: 'Suggested',
      pagesEntryDiff: 'The initial views may differ. Check the screenshots.',
      pagesDataDiff: 'The data may differ. Review both screenshots.',
      pagesAmbiguous: 'Several app views might match.',
      pagesUncertain: 'Check that these views match.',
      pagesUnreplayable: 'This view could not be reopened. Please analyze again.',
      pagesSideUnavailable: 'Analysis failed on this side',
      pagesPaths: 'View paths',
      pagesZoom: 'Zoom in',
      pagesFit: 'Fit to window',
      batchIntro: 'Reopen the {count} selected pairs in order, verify their states, and create a report for each.',
      batchPending: 'Queued',
      batchStop: 'Stop comparison',
      batchStopped: 'Comparison stopped. Completed reports are still available.',
      batchRunning: 'Comparing {current} of {count}',
      batchResult: 'Comparison complete · {done} succeeded · {failed} failed',
      batchChanged: 'Could not return to the selected view. Go back and analyze again.',
      exploreRerun: 'Analyze again',
      exploreRange: 'Exploration limits',
      exploreRangeValues: '{maxDepth} steps · {maxActionsPerState} actions per view · up to {maxStates} views · {maxDurationMs} s',
      exploreRangeLoading: 'Loading exploration limits…',
      exploreRangeLoadError: 'Could not load exploration limits.',
      exploreRangeRetry: 'Retry loading limits',
      exploreRangeSave: 'Save capture settings and limits as project defaults',
      exploreRangeCreate: 'Save entry points and project defaults',
      exploreRangeAllowed: 'Range {min}–{max}, plugin default {value}.',
      exploreRangeInvalid: 'Enter an integer from {min} to {max}.',
      exploreRangeInvalidTime: 'Enter {min}–{max} seconds with up to three decimal places.',
      exploreRangeEntryOnly: 'Use 0 to capture the entry view without clicking.',
      exploreRangeMaxDepth: 'Maximum steps per path from entry',
      exploreRangeMaxActions: 'Maximum actions tried per view',
      exploreRangeMaxStates: 'Maximum views to keep (including the entry)',
      exploreRangeMaxDuration: 'Maximum exploration time (seconds)',
      exploreFailed: 'Analysis failed',
      exploreInvalidResponse: 'The analysis service returned an invalid result.',
      exploreEntryPath: 'Starts at the entry with no actions',
      exploreCancel: 'Cancel',
      exploreScreenshotOpen: 'Open screenshot',
      exploreScreenshotUnavailable: 'No screenshot available',
      exploreScreenshotClose: 'Close screenshot',
      compareTitle: 'Comparison',
      compareDesign: 'Design',
      compareApp: 'App',
      compareCapture: 'Capture settings',
      runButton: 'Run comparison',
      rerunButton: 'Run again',
      runningButton: 'Comparing…',
      runEnvNotReady: 'The runtime environment is not ready, so a comparison cannot run yet. Open "View details" above, resolve it, then check again.',
      runEnvChecking: 'The runtime environment is still being checked. A comparison can run after it passes.',
      runFailed: 'Comparison failed',
      runInvalidResponse: 'The comparison service returned an invalid result.',
      resultDifference: 'Changed pixels',
      resultRegions: 'Difference regions',
      resultStyleFindings: 'Style findings',
      resultWarnings: 'Notes',
      viewReport: 'View report',
      reportViewerTitle: 'Comparison report',
      reportViewerClose: 'Close report',
      reportViewerFrameTitle: 'Comparison report content',
      toastRegion: 'Page notifications',
      toastDismiss: 'Dismiss notification',
    }

    const CSS = `
.dsh-df-page {
  height: 100%;
  overflow-y: auto;
  scrollbar-gutter: stable;
  box-sizing: border-box;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
}
.dsh-df-inner {
  width: 100%;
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
.dsh-df-title { margin: 0; font-size: 24px; line-height: 1.25; font-weight: 600; }
.dsh-df-subtitle {
  max-width: 760px;
  margin: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 13px;
  line-height: 1.6;
}
.dsh-df-flow {
  position: sticky;
  top: 0;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 4px;
  border-radius: 12px;
  background: var(--dsw-alias-bg-layer-2);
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
  border-radius: 10px;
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
  border-color: var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-layer-1);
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
  flex-wrap: wrap;
  box-sizing: border-box;
  max-width: 100%;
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
.dsh-df-project-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.dsh-df-entry-ref {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
  padding: 9px 11px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-2);
}
.dsh-df-entry-ref-title {
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  font-weight: 600;
  line-height: 1.4;
}
.dsh-df-entry-ref-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
}
.dsh-df-entry-ref-line {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
  margin: 0;
  font-size: 11.5px;
  line-height: 1.5;
}
.dsh-df-entry-ref-label { flex: none; color: var(--dsw-alias-label-secondary); }
.dsh-df-entry-ref-value {
  flex: 1 1 auto;
  min-width: 0;
  color: var(--dsw-alias-label-primary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  overflow-wrap: anywhere;
}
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
.dsh-df-label-row { display: flex; align-items: center; flex-wrap: wrap; gap: 2px 4px; }
.dsh-df-required-mark { color: var(--dsw-alias-state-error-primary); font-weight: 600; line-height: 1; }
.dsh-df-field-help { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 1.5; }
.dsh-df-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px 16px; margin-top: 12px; }
.dsh-df-wide { grid-column: 1 / -1; }
.dsh-df-entries {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 22px;
  margin-top: 22px;
}
.dsh-df-entries .dsh-df-label {
  font-size: 13px;
  font-weight: 600;
  line-height: 20px;
}
.dsh-df-page .dsh-df-entries .dsh-df-input {
  field-sizing: content;
  min-width: 0;
  min-height: 42px;
  padding: 10px 12px;
  line-height: 20px;
  resize: none;
  overflow-wrap: anywhere;
  scroll-margin-top: 110px;
}
.dsh-df-entry-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}
.dsh-df-entry-heading .dsh-df-label { flex: none; flex-wrap: nowrap; }
.dsh-df-entry-feedback {
  display: flex;
  align-items: flex-start;
  min-width: 0;
  gap: 2px;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 20px;
  overflow-wrap: anywhere;
}
.dsh-df-entry-retry {
  display: inline-grid;
  place-items: center;
  flex: none;
  width: 24px;
  height: 24px;
  margin-block: -2px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  color: var(--dsw-alias-label-secondary);
  background: transparent;
  cursor: pointer;
}
.dsh-df-entry-retry:hover, .dsh-df-entry-retry:focus-visible {
  color: var(--dsw-alias-brand-primary);
  background: var(--dsw-alias-bg-layer-2);
}
.dsh-df-entry-retry:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 1px;
}
.dsh-df-entry-announcement {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.dsh-df-page :is(.dsh-df-input, .dsh-df-select) {
  --dsh-df-field-accent: var(--dsw-alias-brand-primary);
  width: 100%;
  min-height: 34px;
  padding: 7px 10px;
  box-sizing: border-box;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 8px;
  outline: none;
  box-shadow: none;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 13px;
  line-height: 18px;
}
.dsh-df-page .dsh-df-input:not([type=number]) { appearance: none; }
.dsh-df-input::placeholder { color: var(--dsw-alias-label-secondary); opacity: .75; }
.dsh-df-page :is(.dsh-df-input, .dsh-df-select)[aria-invalid=true] {
  --dsh-df-field-accent: var(--dsw-alias-state-error-primary);
  border-color: var(--dsh-df-field-accent);
}
.dsh-df-page :is(.dsh-df-input, .dsh-df-select):focus {
  border-color: var(--dsh-df-field-accent);
  outline: 2px solid transparent;
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsh-df-field-accent) 14%, transparent);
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
  background: var(--dsw-alias-label-primary);
  color: var(--dsw-alias-bg-base);
  font-weight: 500;
}
.dsh-df-button-primary:hover:not(:disabled) {
  border-color: transparent;
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 86%, var(--dsw-alias-bg-base));
  color: var(--dsw-alias-bg-base);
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
}
.dsh-df-check-status {
  display: inline-flex;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 20px;
  overflow-wrap: anywhere;
}
.dsh-df-check-status::before {
  content: '';
  flex: none;
  width: 7px;
  height: 7px;
  margin-top: calc((1lh - 7px) / 2);
  border-radius: 50%;
  background: currentColor;
}
.dsh-df-check-status.is-success { color: var(--dsw-alias-state-success-primary); }
.dsh-df-check-status.is-error { color: var(--dsw-alias-state-error-primary); }
.dsh-df-env-dialog {
  width: min(560px, calc(100vw - 32px));
  max-height: min(84vh, 760px);
  padding: 0;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 14px;
  background: var(--dsw-alias-bg-overlay);
  color: var(--dsw-alias-label-primary);
  box-shadow: 0 18px 48px var(--dsw-alias-border-l2);
  overflow: hidden;
}
.dsh-df-env-dialog:not([open]) { display: none; }
.dsh-df-env-dialog::backdrop,
.dsh-df-report-dialog::backdrop,
.dsh-df-pair-dialog::backdrop,
.dsh-df-analysis-dialog::backdrop,
.dsh-df-config-dialog::backdrop { background: color-mix(in srgb, var(--dsw-alias-label-secondary) 42%, transparent); }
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
  box-shadow: 0 18px 48px var(--dsw-alias-border-l2);
  overflow: hidden;
}
.dsh-df-report-dialog:not([open]) { display: none; }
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
  background: var(--dsw-alias-bg-base);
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
  border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 28%, transparent);
  border-radius: 8px;
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 7%, var(--dsw-alias-bg-layer-1));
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
  color: var(--dsw-alias-bg-base);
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
  .dsh-df-toast { animation: none; }
}
.dsh-df-page input[type=checkbox], .dsh-df-page input[type=radio] {
  width: 16px;
  height: 16px;
  flex: none;
  margin: 0;
  accent-color: var(--dsw-alias-brand-primary);
  cursor: pointer;
}
.dsh-df-capture summary, .dsh-df-pair-details summary {
  width: fit-content;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}
.dsh-df-capture[open] summary { margin-bottom: 8px; }
.dsh-df-review-bar, .dsh-df-pair-bar, .dsh-df-pair-footer, .dsh-df-toggle {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 12px;
  font-size: 12.5px;
  line-height: 1.5;
}
.dsh-df-toggle { cursor: pointer; gap: 7px; }
.dsh-df-review-bar { margin-top: 12px; }
.dsh-df-pair-details { min-width: 0; color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; }
.dsh-df-pair-details p { margin: 6px 0; }
.dsh-df-pair-footer .dsh-df-pair-details { flex: 1 1 150px; }
.dsh-df-pair {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
  margin-top: 16px;
  padding: 14px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 12px;
  background: var(--dsw-alias-bg-base);
}
.dsh-df-pair.is-checked {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 4%, var(--dsw-alias-bg-layer-1));
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 56%, transparent);
}
.dsh-df-pair-bar h3 {
  margin: 0 auto 0 0;
  color: var(--dsw-alias-label-primary);
  font-size: 15px;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.dsh-df-pair-bar .dsh-df-toggle { padding: 4px 0; font-weight: 500; }
.dsh-df-pair-footer { align-items: baseline; }
.dsh-df-shots {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.dsh-df-shot-side { display: grid; grid-template-rows: auto 1fr; min-width: 0; gap: 6px; }
.dsh-df-shot-name { color: var(--dsw-alias-label-secondary); font-weight: 500; font-size: 12px; }
.dsh-df-shot-viewport, .dsh-df-shot-button, .dsh-df-shot-blank {
  display: grid;
  place-items: center;
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
}
.dsh-df-shot-viewport {
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-2);
}
.dsh-df-shot-button { padding: 0; border: none; border-radius: inherit; background: transparent; cursor: zoom-in; }
.dsh-df-shot-button:hover { box-shadow: 0 0 0 1px var(--dsw-alias-brand-primary); }
.dsh-df-shot-button:focus-visible, .dsh-df-page summary:focus-visible, .dsh-df-toggle input:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 2px;
}
.dsh-df-shot { display: block; width: 100%; max-height: 58vh; object-fit: contain; border-radius: inherit; }
.dsh-df-shot-blank {
  min-height: 108px;
  padding: 12px;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  text-align: center;
  overflow-wrap: anywhere;
}
.dsh-df-analysis-progress {
  --dsh-df-side: var(--dsw-alias-brand-primary);
  margin-top: 18px;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
  font-size: 13px;
  line-height: 1.5;
  font-variant-numeric: tabular-nums;
}
.dsh-df-live-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 10px;
  min-width: 0;
}
.dsh-df-live-row > strong { margin-right: auto; font-size: 14px; font-weight: 600; }
.dsh-df-live-row > button { margin-left: auto; }
.dsh-df-live-sides {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 310px), 1fr));
  align-items: start;
  gap: 12px;
}
.dsh-df-live-sides .dsh-df-analysis-side {
  gap: 10px;
  border-top: 1px solid var(--dsw-alias-border-l1);
}
.dsh-df-live-sides .dsh-df-analysis-side-head { flex-wrap: wrap; }
.dsh-df-live-activity { display: grid; grid-template-columns: minmax(0, 1fr); gap: 5px; min-width: 0; }
.dsh-df-live-activity .dsh-df-hint { margin-left: auto; }
.dsh-df-live-ellipsis { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.dsh-df-live-activity .dsh-df-live-ellipsis { flex: 1 1 130px; }
.dsh-df-live-gallery {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px 8px;
  max-height: 245px;
  overflow-y: auto;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 12px;
}
.dsh-df-live-gallery li { display: grid; grid-template-columns: minmax(0, 1fr); gap: 4px; min-width: 0; }
.dsh-df-live-gallery .dsh-df-analysis-thumb { width: 100%; height: auto; aspect-ratio: 1.6; }
.dsh-df-live-gallery .dsh-df-shot-button { border-radius: 7px; outline-offset: -2px; }
.dsh-df-live-gallery .dsh-df-shot-button:hover .dsh-df-analysis-thumb { border-color: var(--dsw-alias-brand-primary); }
.dsh-df-live-preview .dsh-df-shot { max-height: 70vh; }
.dsh-df-live-preview.is-zoom .dsh-df-shot { width: 200%; max-width: none; max-height: none; }
.dsh-df-analysis-progress .dsh-df-analysis-meter { display: flex; }
.dsh-df-analysis-progress .dsh-df-analysis-meter > span + span { opacity: .28; }
.dsh-df-analysis-progress .dsh-df-analysis-meter.is-busy > span {
  width: 33.333%;
  animation: dsh-df-live-scan 1.6s ease-in-out infinite alternate;
}
@keyframes dsh-df-live-scan { to { transform: translateX(200%); } }
@media (prefers-reduced-motion: reduce) {
  .dsh-df-analysis-progress .dsh-df-analysis-meter.is-busy > span {
    animation: none;
    width: 100%;
    background: repeating-linear-gradient(110deg, var(--dsh-df-side) 0 4px, transparent 4px 8px);
  }
}
.dsh-df-progress { display: block; width: 100%; height: 8px; margin: 10px 0; accent-color: var(--dsw-alias-brand-primary); }
.dsh-df-tone-success { --dsh-df-tone: var(--dsw-alias-state-success-primary); }
.dsh-df-tone-warn { --dsh-df-tone: var(--dsw-alias-state-warn-primary); }
.dsh-df-tone-error { --dsh-df-tone: var(--dsw-alias-state-error-primary); }
.dsh-df-tone-brand { --dsh-df-tone: var(--dsw-alias-brand-primary); }
.dsh-df-tone-neutral { --dsh-df-tone: var(--dsw-alias-label-secondary); }
.dsh-df-analysis-trigger {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 32px;
  padding: 5px 10px 5px 7px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 25%, var(--dsw-alias-border-l1));
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 7%, var(--dsw-alias-bg-layer-1));
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  line-height: 1.4;
  white-space: nowrap;
  cursor: pointer;
  transition: background .15s ease, border-color .15s ease, box-shadow .15s ease;
}
.dsh-df-analysis-trigger:hover {
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 11%, var(--dsw-alias-bg-layer-1));
  box-shadow: 0 2px 8px color-mix(in srgb, var(--dsw-alias-brand-primary) 16%, transparent);
}
.dsh-df-analysis-trigger:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, transparent);
  outline-offset: 2px;
}
.dsh-df-analysis-trigger-icon {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, transparent);
  color: var(--dsw-alias-brand-primary);
}
.dsh-df-analysis-trigger-label { white-space: nowrap; }
.dsh-df-analysis-trigger > svg {
  flex: none;
  color: var(--dsw-alias-label-secondary);
  transition: transform .15s ease, color .15s ease;
}
.dsh-df-analysis-trigger:hover > svg {
  color: var(--dsw-alias-brand-primary);
  transform: translateX(1px);
}
.dsh-df-analysis-status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 8px;
  border: 1px solid color-mix(in srgb, var(--dsh-df-tone) 34%, transparent);
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsh-df-tone) 9%, transparent);
  color: var(--dsh-df-tone);
  font-size: 11px;
  font-weight: 500;
  line-height: 1.5;
  white-space: nowrap;
}
.dsh-df-analysis-status::before {
  content: '';
  flex: none;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: currentColor;
}
.dsh-df-analysis-dialog {
  box-sizing: border-box;
  width: min(1040px, calc(100vw - 40px));
  max-width: none;
  max-height: calc(100vh - 40px);
  margin: auto;
  padding: 0;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 18px;
  background: var(--dsw-alias-bg-overlay);
  color: var(--dsw-alias-label-primary);
  box-shadow: 0 22px 56px var(--dsw-alias-border-l2);
  overflow: hidden;
}
.dsh-df-analysis-dialog:not([open]) { display: none; }
.dsh-df-analysis-dialog[open] { animation: dsh-df-analysis-in 180ms ease-out; }
@keyframes dsh-df-analysis-in {
  from { opacity: 0; transform: translateY(8px) scale(.985); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
.dsh-df-analysis-panel {
  display: flex;
  flex-direction: column;
  width: 100%;
  min-height: 0;
  max-height: calc(100vh - 42px);
  box-sizing: border-box;
}
.dsh-df-analysis-head {
  flex: none;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 18px 16px 22px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
  background: linear-gradient(135deg, color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, var(--dsw-alias-bg-overlay)) 0%, var(--dsw-alias-bg-overlay) 58%);
}
.dsh-df-analysis-head-main { display: flex; align-items: flex-start; gap: 12px; min-width: 0; }
.dsh-df-analysis-head-icon {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 22%, transparent);
  border-radius: 13px;
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 13%, var(--dsw-alias-bg-layer-1));
  color: var(--dsw-alias-brand-primary);
}
.dsh-df-analysis-head-copy { min-width: 0; }
.dsh-df-analysis-eyebrow {
  margin: 1px 0 0;
  color: var(--dsw-alias-brand-primary);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: .14em;
  line-height: 1.4;
}
.dsh-df-analysis-title-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 10px;
  margin-top: 2px;
}
.dsh-df-analysis-title { margin: 0; font-size: 18px; line-height: 1.35; font-weight: 600; }
.dsh-df-analysis-sub {
  margin: 4px 0 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
.dsh-df-analysis-close {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 10px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
}
.dsh-df-analysis-close:hover {
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 6%, transparent);
  color: var(--dsw-alias-label-primary);
}
.dsh-df-analysis-close:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, transparent);
  outline-offset: 1px;
}
.dsh-df-analysis-body {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-height: 0;
  padding: 18px 22px 22px;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: var(--dsw-alias-border-l2) transparent;
}
.dsh-df-analysis-body:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 45%, transparent);
  outline-offset: -2px;
}
.dsh-df-analysis-foot {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px 16px;
  padding: 13px 18px 14px 22px;
  border-top: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
}
.dsh-df-analysis-note {
  flex: 1 1 320px;
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
  margin: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 1.55;
}
.dsh-df-analysis-note-icon { flex: none; margin-top: 1px; color: var(--dsw-alias-label-secondary); }
.dsh-df-analysis-summary {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 16px 16px 14px;
  border: 1px solid color-mix(in srgb, var(--dsh-df-tone) 26%, var(--dsw-alias-border-l1));
  border-radius: 16px;
  background: linear-gradient(135deg, color-mix(in srgb, var(--dsh-df-tone) 11%, var(--dsw-alias-bg-layer-1)) 0%, var(--dsw-alias-bg-layer-1) 58%);
}
.dsh-df-analysis-verdict { display: flex; align-items: flex-start; gap: 12px; padding: 0 2px; }
.dsh-df-analysis-verdict-icon {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--dsh-df-tone) 14%, transparent);
  color: var(--dsh-df-tone);
}
.dsh-df-analysis-verdict-main { min-width: 0; }
.dsh-df-analysis-verdict-title {
  margin: 0;
  color: var(--dsw-alias-label-primary);
  font-size: 14px;
  font-weight: 600;
  line-height: 1.45;
}
.dsh-df-analysis-verdict-text {
  margin: 2px 0 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
.dsh-df-analysis-kpis { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px; }
.dsh-df-analysis-kpi {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  padding: 10px 11px 10px 12px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 12px;
  background: var(--dsw-alias-bg-layer-1);
}
.dsh-df-analysis-kpi-head {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 1.4;
}
.dsh-df-analysis-kpi-icon { flex: none; display: inline-flex; color: var(--dsh-df-tone); }
.dsh-df-analysis-kpi-value {
  color: var(--dsw-alias-label-primary);
  font-size: 19px;
  font-weight: 650;
  line-height: 1.25;
  letter-spacing: -.01em;
  overflow-wrap: anywhere;
}
.dsh-df-analysis-kpi-sub {
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 1.45;
  overflow-wrap: anywhere;
}
.dsh-df-analysis-section { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
.dsh-df-analysis-section-head { display: flex; align-items: center; gap: 8px; min-width: 0; }
.dsh-df-analysis-section-icon {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 8px;
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent);
  color: var(--dsw-alias-brand-primary);
}
.dsh-df-analysis-section-title { margin: 0; font-size: 13.5px; font-weight: 600; line-height: 1.4; }
.dsh-df-analysis-section-aside {
  margin-left: auto;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 1.4;
  white-space: nowrap;
}
.dsh-df-analysis-findings { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.dsh-df-analysis-finding {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  min-width: 0;
  padding: 11px 12px;
  border: 1px solid color-mix(in srgb, var(--dsh-df-tone) 26%, var(--dsw-alias-border-l1));
  border-radius: 12px;
  background: color-mix(in srgb, var(--dsh-df-tone) 5%, var(--dsw-alias-bg-layer-1));
}
.dsh-df-analysis-finding-icon {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 9px;
  background: color-mix(in srgb, var(--dsh-df-tone) 13%, transparent);
  color: var(--dsh-df-tone);
}
.dsh-df-analysis-finding-body { flex: 1 1 auto; min-width: 0; }
.dsh-df-analysis-finding-head { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 8px; }
.dsh-df-analysis-finding-title { margin: 0; font-size: 12.5px; font-weight: 600; line-height: 1.45; }
.dsh-df-analysis-finding-value {
  display: inline-flex;
  align-items: center;
  padding: 1px 7px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsh-df-tone) 12%, transparent);
  color: var(--dsh-df-tone);
  font-size: 11px;
  font-weight: 600;
  line-height: 1.5;
  white-space: nowrap;
}
.dsh-df-analysis-finding-text {
  margin: 3px 0 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
.dsh-df-analysis-finding-sides { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
.dsh-df-analysis-finding-side {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 1.5;
  white-space: nowrap;
}
.dsh-df-analysis-finding-side::before {
  content: '';
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--dsw-alias-label-secondary);
}
.dsh-df-analysis-finding-side.is-design::before { background: var(--dsw-alias-brand-primary); }
.dsh-df-analysis-finding-side.is-app::before { background: var(--dsw-alias-state-success-primary); }
.dsh-df-analysis-clean {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 13px 14px;
  border: 1px solid color-mix(in srgb, var(--dsh-df-tone) 26%, var(--dsw-alias-border-l1));
  border-radius: 12px;
  background: color-mix(in srgb, var(--dsh-df-tone) 5%, var(--dsw-alias-bg-layer-1));
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 1.55;
}
.dsh-df-analysis-clean-icon { flex: none; display: inline-flex; color: var(--dsh-df-tone); }
.dsh-df-analysis-clean p { margin: 0; }
.dsh-df-analysis-facts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.dsh-df-analysis-fact-card {
  min-width: 0;
  padding: 12px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 12px;
  background: var(--dsw-alias-bg-layer-1);
}
.dsh-df-analysis-fact-head { display: flex; align-items: center; gap: 7px; margin-bottom: 10px; }
.dsh-df-analysis-fact-icon { flex: none; display: inline-flex; color: var(--dsw-alias-label-secondary); }
.dsh-df-analysis-fact-title { margin: 0; font-size: 12px; font-weight: 600; line-height: 1.4; }
.dsh-df-analysis-fact-list { display: flex; flex-wrap: wrap; gap: 8px; }
.dsh-df-analysis-fact {
  flex: 1 1 128px;
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
  padding: 8px 10px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-border-l1) 65%, transparent);
  border-radius: 9px;
  background: var(--dsw-alias-bg-layer-2);
}
.dsh-df-analysis-fact-label {
  display: flex;
  align-items: center;
  gap: 5px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 1.4;
}
.dsh-df-analysis-fact-value {
  color: var(--dsw-alias-label-primary);
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.45;
  overflow-wrap: anywhere;
}
.dsh-df-analysis-entry { display: flex; align-items: flex-start; gap: 9px; min-width: 0; }
.dsh-df-analysis-entry + .dsh-df-analysis-entry {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px dashed var(--dsw-alias-border-l1);
}
.dsh-df-analysis-entry-icon {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 8px;
}
.dsh-df-analysis-entry-icon.is-design {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, transparent);
  color: var(--dsw-alias-brand-primary);
}
.dsh-df-analysis-entry-icon.is-app {
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 12%, transparent);
  color: var(--dsw-alias-state-success-primary);
}
.dsh-df-analysis-entry-main { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.dsh-df-analysis-entry-label { color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 1.4; }
.dsh-df-analysis-entry-url {
  display: block;
  overflow: hidden;
  color: var(--dsw-alias-label-primary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  line-height: 1.5;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dsh-df-analysis-model-text {
  margin: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
.dsh-df-analysis-model-code {
  display: inline-block;
  max-width: 100%;
  margin-top: 8px;
  padding: 2px 7px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 6px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-primary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.dsh-df-analysis-sides { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; align-items: start; }
.dsh-df-analysis-side {
  --dsh-df-side: var(--dsw-alias-brand-primary);
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  padding: 14px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-top: 2px solid color-mix(in srgb, var(--dsh-df-side) 45%, var(--dsw-alias-border-l1));
  border-radius: 14px;
  background: var(--dsw-alias-bg-layer-1);
}
.dsh-df-analysis-side.is-app { --dsh-df-side: var(--dsw-alias-state-success-primary); }
.dsh-df-analysis-side-head { display: flex; align-items: center; gap: 9px; min-width: 0; }
.dsh-df-analysis-side-icon {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--dsh-df-side) 12%, transparent);
  color: var(--dsh-df-side);
}
.dsh-df-analysis-side-title { margin: 0; font-size: 13.5px; font-weight: 600; line-height: 1.4; }
.dsh-df-analysis-side-head .dsh-df-analysis-status { margin-left: auto; }
.dsh-df-analysis-side-stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.dsh-df-analysis-scan { display: grid; gap: 4px; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.6; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
.dsh-df-analysis-scan strong { color: var(--dsw-alias-label-primary); font-weight: 600; }
.dsh-df-analysis-scan details[open] summary { margin-bottom: 6px; }
.dsh-df-analysis-side-stat {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
  padding: 9px 10px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 10px;
  background: var(--dsw-alias-bg-base);
}
.dsh-df-analysis-side-stat-label {
  display: flex;
  align-items: center;
  gap: 4px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 1.4;
}
.dsh-df-analysis-side-stat-label svg { flex: none; }
.dsh-df-analysis-side-stat-value {
  display: flex;
  align-items: baseline;
  gap: 3px;
  color: var(--dsw-alias-label-primary);
  font-size: 17px;
  font-weight: 650;
  line-height: 1.25;
}
.dsh-df-analysis-side-stat.is-warn .dsh-df-analysis-side-stat-value { color: var(--dsw-alias-state-warn-primary); }
.dsh-df-analysis-side-stat-unit { color: var(--dsw-alias-label-secondary); font-size: 11px; font-weight: 500; }
.dsh-df-analysis-side-stat-sub {
  color: var(--dsw-alias-label-secondary);
  font-size: 10.5px;
  line-height: 1.4;
  overflow-wrap: anywhere;
}
.dsh-df-analysis-meter {
  height: 5px;
  margin-top: 2px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 8%, transparent);
  overflow: hidden;
}
.dsh-df-analysis-meter > span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--dsh-df-side);
}
.dsh-df-analysis-states-head { display: flex; align-items: center; gap: 6px; margin-top: 2px; }
.dsh-df-analysis-states-title { color: var(--dsw-alias-label-secondary); font-size: 11px; font-weight: 600; line-height: 1.4; }
.dsh-df-analysis-states {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.dsh-df-analysis-state {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  min-width: 0;
  padding: 7px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 10px;
  background: var(--dsw-alias-bg-base);
}
.dsh-df-analysis-thumb {
  flex: none;
  width: 72px;
  height: 45px;
  box-sizing: border-box;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 7px;
  background: var(--dsw-alias-bg-layer-2);
  object-fit: cover;
  object-position: top center;
}
.dsh-df-analysis-thumb.is-mini { width: 38px; height: 24px; border-radius: 5px; }
.dsh-df-analysis-thumb.is-empty {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--dsw-alias-label-secondary);
}
.dsh-df-analysis-state-main { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.dsh-df-analysis-state-top { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 6px; min-width: 0; }
.dsh-df-analysis-state-id {
  flex: none;
  padding: 0 5px;
  border-radius: 5px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 10.5px;
  line-height: 1.6;
}
.dsh-df-analysis-state-name {
  min-width: 0;
  overflow-wrap: anywhere;
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  font-weight: 600;
  line-height: 1.4;
}
.dsh-df-analysis-tags { display: inline-flex; flex-wrap: wrap; gap: 4px; }
.dsh-df-analysis-tag {
  display: inline-flex;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
  font-size: 10.5px;
  line-height: 1.55;
  white-space: nowrap;
}
.dsh-df-analysis-tag.is-entry {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 9%, transparent);
  color: var(--dsw-alias-brand-primary);
}
.dsh-df-analysis-tag.is-warn {
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 9%, transparent);
  color: var(--dsw-alias-state-warn-primary);
}
.dsh-df-analysis-state-path {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  margin: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 1.45;
}
.dsh-df-analysis-state-path svg { flex: none; }
.dsh-df-analysis-state-path span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsh-df-analysis-empty {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px;
  border: 1px dashed var(--dsw-alias-border-l2);
  border-radius: 10px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 1.5;
}
.dsh-df-analysis-side-error {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 30%, transparent);
  border-radius: 10px;
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 7%, transparent);
  color: var(--dsw-alias-state-error-primary);
  font-size: 12px;
  line-height: 1.55;
}
.dsh-df-analysis-side-error-icon { flex: none; margin-top: 1px; display: inline-flex; }
.dsh-df-analysis-side-error p { margin: 0; overflow-wrap: anywhere; }
.dsh-df-analysis-raw { padding-top: 2px; }
.dsh-df-analysis-raw summary {
  width: fit-content;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  font-weight: 500;
  line-height: 1.5;
  cursor: pointer;
}
.dsh-df-analysis-raw summary:hover { color: var(--dsw-alias-label-primary); }
.dsh-df-analysis-raw ul {
  margin: 8px 0 0;
  padding-left: 18px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
.dsh-df-analysis-raw li + li { margin-top: 4px; }
.dsh-df-analysis-pair-summary {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 12px;
  background: var(--dsw-alias-bg-layer-1);
}
.dsh-df-analysis-pair-bar {
  display: flex;
  height: 8px;
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-2);
  overflow: hidden;
}
.dsh-df-analysis-pair-bar-seg { display: block; height: 100%; flex: none; }
.dsh-df-analysis-pair-bar-seg.is-ready { background: var(--dsw-alias-state-success-primary); }
.dsh-df-analysis-pair-bar-seg.is-review { background: var(--dsw-alias-state-warn-primary); }
.dsh-df-analysis-pair-bar-seg.is-unmatched {
  background: color-mix(in srgb, var(--dsw-alias-label-secondary) 45%, transparent);
}
.dsh-df-analysis-pair-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 14px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 1.5;
}
.dsh-df-analysis-pair-legend span { display: inline-flex; align-items: center; gap: 6px; }
.dsh-df-analysis-pair-legend-dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--dsw-alias-label-secondary);
}
.dsh-df-analysis-pair-legend-dot.is-ready { background: var(--dsw-alias-state-success-primary); }
.dsh-df-analysis-pair-legend-dot.is-review { background: var(--dsw-alias-state-warn-primary); }
.dsh-df-analysis-pair-legend-dot.is-unmatched {
  background: color-mix(in srgb, var(--dsw-alias-label-secondary) 45%, transparent);
}
.dsh-df-analysis-pairs {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.dsh-df-analysis-pair {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
  padding: 9px 11px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 10px;
  background: var(--dsw-alias-bg-layer-1);
}
.dsh-df-analysis-pair-main { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; min-width: 0; }
.dsh-df-analysis-pair-names {
  flex: 1 1 auto;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 8px;
  min-width: 0;
}
.dsh-df-analysis-pair-side { display: flex; align-items: center; gap: 6px; min-width: 0; }
.dsh-df-analysis-pair-name {
  min-width: 0;
  max-width: 260px;
  overflow: hidden;
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  font-weight: 500;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dsh-df-analysis-pair-side.is-missing .dsh-df-analysis-pair-name {
  color: var(--dsw-alias-label-secondary);
  font-weight: 400;
}
.dsh-df-analysis-pair-arrow { flex: none; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1; }
.dsh-df-analysis-pair-status {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 1px 7px;
  border: 1px solid color-mix(in srgb, var(--dsh-df-tone) 32%, transparent);
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsh-df-tone) 8%, transparent);
  color: var(--dsh-df-tone);
  font-size: 11px;
  font-weight: 500;
  line-height: 1.5;
  white-space: nowrap;
}
.dsh-df-analysis-pair-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 10px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 1.45;
}
.dsh-df-analysis-pair-tag {
  display: inline-flex;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
  font-size: 10.5px;
  line-height: 1.55;
  white-space: nowrap;
}
.dsh-df-analysis-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 12px;
  margin: 12px 0 4px;
}
.dsh-df-analysis-bar .dsh-df-hint { flex: 1 1 240px; min-width: 0; }
.dsh-df-review-bar .dsh-df-analysis-trigger { margin-left: auto; }
@media (max-width: 900px) {
  .dsh-df-analysis-kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .dsh-df-analysis-findings,
  .dsh-df-analysis-facts,
  .dsh-df-analysis-sides { grid-template-columns: 1fr; }
}
@media (max-width: 620px) {
  .dsh-df-analysis-dialog { width: calc(100vw - 20px); max-height: calc(100vh - 20px); border-radius: 14px; }
  .dsh-df-analysis-panel { max-height: calc(100vh - 22px); }
  .dsh-df-analysis-head { padding: 16px 14px 12px; }
  .dsh-df-analysis-head-icon { width: 36px; height: 36px; border-radius: 11px; }
  .dsh-df-analysis-title { font-size: 16px; }
  .dsh-df-analysis-body { padding: 14px; gap: 16px; }
  .dsh-df-analysis-foot { padding: 12px 14px; }
  .dsh-df-analysis-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .dsh-df-analysis-side-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .dsh-df-analysis-pair-names { flex-basis: 100%; }
  .dsh-df-analysis-pair-name { max-width: 190px; }
}
@media (prefers-reduced-motion: reduce) {
  .dsh-df-analysis-dialog[open],
  .dsh-df-config-dialog[open],
  .dsh-df-analysis-trigger,
  .dsh-df-analysis-trigger > svg { animation: none; transition: none; }
  .dsh-df-analysis-trigger:hover > svg { transform: none; }
}
.dsh-df-pair-dialog {
  width: min(540px, calc(100vw - 28px));
  box-sizing: border-box;
  max-width: none;
  max-height: calc(100vh - 28px);
  margin: auto;
  padding: 0;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 14px;
  background: var(--dsw-alias-bg-overlay);
  color: var(--dsw-alias-label-primary);
  box-shadow: 0 18px 48px var(--dsw-alias-border-l2);
  overflow: hidden;
}
.dsh-df-pair-dialog:not([open]) { display: none; }
.dsh-df-pair-dialog.is-wide { width: calc(100vw - 32px); }
.dsh-df-dialog-stack { display: flex; flex-direction: column; max-height: calc(100vh - 32px); margin: 0; }
.dsh-df-dialog-stack > h2 { padding: 18px 20px 0; overflow-wrap: anywhere; }
.dsh-df-dialog-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px 20px;
  min-height: 0;
  overflow: auto;
}
.dsh-df-dialog-body > * { flex: none; }
.dsh-df-dialog-stack > .dsh-df-env-dialog-actions { padding: 14px 20px; border-top: 1px solid var(--dsw-alias-border-l1); }
.dsh-df-dialog-body .dsh-df-grid { margin-top: 0; }
.dsh-df-dialog-body .dsh-df-field-error { color: var(--dsw-alias-state-error-primary); margin: 0; font-size: 12px; }
.dsh-df-capture-line { background: var(--dsw-alias-bg-layer-2); border-radius: 8px; padding: 10px 12px; font-size: 13px; }
.dsh-df-candidate {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 8px;
  font-size: 13px;
  cursor: pointer;
}
.dsh-df-candidate.is-current {
  border-color: var(--dsw-alias-brand-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 6%, transparent);
}
.dsh-df-preview-scroll { overflow: auto; max-height: 70vh; }
.dsh-df-preview-scroll .dsh-df-shots.is-zoom { width: 200%; }
.dsh-df-preview-scroll .is-zoom .dsh-df-shot { max-height: none; }
.dsh-df-candidates { display: flex; gap: 12px; overflow-x: auto; padding: 2px 2px 10px; }
.dsh-df-candidate { flex: 0 0 200px; align-items: stretch; flex-direction: column; overflow-wrap: anywhere; }
.dsh-df-candidate .dsh-df-shot { height: 106px; }
.dsh-df-header-tools { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.dsh-df-button { gap: 6px; }
.dsh-df-gate-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 12px;
  margin-top: 10px;
}
.dsh-df-gate-row .dsh-df-gate { margin-top: 0; }
.dsh-df-notice.is-success {
  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 35%, transparent);
  color: var(--dsw-alias-state-success-primary);
}
.dsh-df-switch-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dsh-df-help-button {
  position: relative;
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  padding: 0;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 50%;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 10px;
  font-weight: 700;
  line-height: 1;
  cursor: pointer;
  transition: border-color .15s ease, background .15s ease, color .15s ease;
}
.dsh-df-help-button::before {
  content: '';
  position: absolute;
  inset: -4px;
  border-radius: 50%;
}
.dsh-df-help-button:hover,
.dsh-df-help-button:has(+ .dsh-df-help-panel:popover-open) {
  border-color: var(--dsw-alias-brand-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent);
  color: var(--dsw-alias-brand-primary);
}
.dsh-df-help-button:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, transparent);
  outline-offset: 2px;
}
.dsh-df-help-panel {
  position: fixed;
  inset: auto;
  box-sizing: border-box;
  margin: 0;
  padding: 10px 12px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 10px;
  background: var(--dsw-alias-bg-overlay);
  box-shadow: 0 6px 22px var(--dsw-alias-border-l2);
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  font-weight: 400;
  line-height: 1.6;
  overflow: auto;
  overscroll-behavior: contain;
  overflow-wrap: anywhere;
  text-align: left;
  white-space: normal;
}
.dsh-df-plan-warning {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 8px;
  margin: 12px 0 0;
  overflow-wrap: anywhere;
  line-height: 1.6;
  padding: 10px 12px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 9%, var(--dsw-alias-bg-layer-1));
  font-size: 12.5px;
}
.dsh-df-plan-warning svg { margin-top: 2px; color: var(--dsw-alias-state-warn-primary); }
.dsh-df-config-summary {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 12px;
  padding: 11px 13px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 12px;
  background: var(--dsw-alias-bg-layer-2);
}
.dsh-df-group > .dsh-df-config-summary:first-child { margin-top: 0; }
.dsh-df-config-summary-head { display: flex; align-items: center; gap: 6px; min-width: 0; }
.dsh-df-config-summary-icon {
  flex: none;
  display: inline-flex;
  color: var(--dsw-alias-label-secondary);
}
.dsh-df-config-summary-title {
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  font-weight: 600;
  line-height: 1.4;
}
.dsh-df-config-summary-head .dsh-df-link { margin-left: auto; }
.dsh-df-config-summary-items { display: flex; flex-wrap: wrap; gap: 5px 14px; margin: 0; }
.dsh-df-config-summary-item {
  display: inline-flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px;
  min-width: 0;
  font-size: 11.5px;
  line-height: 1.5;
}
.dsh-df-config-summary-label { color: var(--dsw-alias-label-secondary); }
.dsh-df-config-summary-value {
  margin: 0;
  color: var(--dsw-alias-label-primary);
  overflow-wrap: anywhere;
}
.dsh-df-config-summary.is-plan { container-type: inline-size; padding: 14px 16px; gap: 12px; }
.dsh-df-config-summary.is-plan .dsh-df-config-summary-title { font-size: 13px; }
.dsh-df-config-summary.is-plan .dsh-df-config-summary-items {
  display: grid;
  grid-template-columns: fit-content(34%) minmax(0, 1fr);
  gap: 9px 18px;
  font-size: 12.5px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}
.dsh-df-config-summary.is-plan .dsh-df-config-summary-item { display: contents; font: inherit; }
.dsh-df-plan-limits { display: flex; flex-wrap: wrap; gap: 4px 18px; }
@container (max-width: 380px) {
  .dsh-df-config-summary.is-plan .dsh-df-config-summary-items { grid-template-columns: minmax(0, 1fr); gap: 2px; }
  .dsh-df-config-summary-item + .dsh-df-config-summary-item .dsh-df-config-summary-label { margin-top: 6px; }
  .dsh-df-plan-limits { flex-direction: column; }
}
.dsh-df-config-loading { display: flex; align-items: flex-start; gap: 12px; padding: 4px 0; }
.dsh-df-config-loading .dsh-df-hint { margin: 0; padding-top: 2px; }
.dsh-df-config-dialog {
  box-sizing: border-box;
  width: min(860px, calc(100vw - 32px));
  max-width: none;
  max-height: calc(100vh - 32px);
  margin: auto;
  padding: 0;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 18px;
  background: var(--dsw-alias-bg-overlay);
  color: var(--dsw-alias-label-primary);
  box-shadow: 0 22px 56px var(--dsw-alias-border-l2);
  overflow: hidden;
}
.dsh-df-config-dialog:not([open]) { display: none; }
.dsh-df-config-dialog[open] { animation: dsh-df-analysis-in 180ms ease-out; }
.dsh-df-config-panel {
  display: flex;
  flex-direction: column;
  width: 100%;
  min-height: 0;
  max-height: calc(100vh - 34px);
  box-sizing: border-box;
}
.dsh-df-config-head {
  flex: none;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 18px 16px 22px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
  background: linear-gradient(135deg, color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, var(--dsw-alias-bg-overlay)) 0%, var(--dsw-alias-bg-overlay) 58%);
}
.dsh-df-config-head-main { display: flex; align-items: flex-start; gap: 12px; min-width: 0; }
.dsh-df-config-head-icon {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 22%, transparent);
  border-radius: 13px;
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 13%, var(--dsw-alias-bg-layer-1));
  color: var(--dsw-alias-brand-primary);
}
.dsh-df-config-head-copy { min-width: 0; }
.dsh-df-config-eyebrow {
  margin: 1px 0 0;
  color: var(--dsw-alias-brand-primary);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: .14em;
  line-height: 1.4;
}
.dsh-df-config-title { margin: 2px 0 0; font-size: 18px; line-height: 1.35; font-weight: 600; }
.dsh-df-config-sub {
  margin: 4px 0 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
.dsh-df-config-close {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 10px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
}
.dsh-df-config-close:hover:not(:disabled) {
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 6%, transparent);
  color: var(--dsw-alias-label-primary);
}
.dsh-df-config-close:disabled { opacity: .45; cursor: not-allowed; }
.dsh-df-config-close:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, transparent);
  outline-offset: 1px;
}
.dsh-df-config-body {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-height: 0;
  padding: 18px 22px 22px;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: var(--dsw-alias-border-l2) transparent;
}
.dsh-df-config-section {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
  padding: 16px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 14px;
  background: var(--dsw-alias-bg-layer-1);
}
.dsh-df-config-section-head { display: flex; align-items: flex-start; gap: 10px; }
.dsh-df-config-section-icon {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 9px;
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent);
  color: var(--dsw-alias-brand-primary);
}
.dsh-df-config-section-title { margin: 0; font-size: 13.5px; line-height: 1.4; font-weight: 600; }
.dsh-df-config-section-desc {
  margin: 3px 0 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
.dsh-df-config-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 16px;
}
.dsh-df-config-item { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.dsh-df-config-model-status { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.dsh-df-config-model-status .dsh-df-hint { flex: 1 1 240px; min-width: 0; }
.dsh-df-config-section-head .dsh-df-link { flex: none; margin-inline-start: auto; }
.dsh-df-config-foot {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px 16px;
  padding: 13px 18px 14px 22px;
  border-top: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
}
.dsh-df-config-note {
  flex: 1 1 320px;
  min-width: 0;
  margin: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
.dsh-df-config-note.is-blocked { color: var(--dsw-alias-state-warn-primary); }
.dsh-df-config-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
@media (max-width: 720px) {
  .dsh-df-config-dialog { width: calc(100vw - 20px); max-height: calc(100vh - 20px); border-radius: 14px; }
  .dsh-df-config-panel { max-height: calc(100vh - 22px); }
  .dsh-df-config-head { padding: 16px 14px 12px; }
  .dsh-df-config-head-icon { width: 36px; height: 36px; border-radius: 11px; }
  .dsh-df-config-title { font-size: 16px; }
  .dsh-df-config-body { padding: 14px; gap: 14px; }
  .dsh-df-config-section { padding: 14px; }
  .dsh-df-config-grid { grid-template-columns: 1fr; }
  .dsh-df-config-foot { padding: 12px 14px; }
  .dsh-df-config-actions { width: 100%; }
  .dsh-df-config-actions .dsh-df-button { flex: 1 1 120px; }
  .dsh-df-header-tools { width: 100%; }
}
@media (prefers-reduced-motion: reduce) {
  .dsh-df-config-dialog[open] { animation: none; }
  .dsh-df-help-button { transition: none; }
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
  .dsh-df-pair { padding: 10px; }
  .dsh-df-shots { gap: 6px; }
  .dsh-df-pair-bar h3 { font-size: 14px; }
  .dsh-df-toasts { width: calc(100vw - 20px); }
}
`

    function messageOf(error) {
      return error instanceof Error ? error.message : String(error)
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

    function normalizeLimitValues(values) {
      const result = {}
      for (const key of EXPLORE_LIMIT_FIELDS) result[key] = values[key]
      return result
    }

    function exploreLimitsAllowed(values, spec) {
      return plainObject(values) && Boolean(spec) && EXPLORE_LIMIT_FIELDS.every((key) => {
        const range = spec[key]
        return range && Number.isInteger(values[key])
          && values[key] >= range.minimum && values[key] <= range.maximum
      })
    }

    function storedExploreLimits(value) {
      return plainObject(value)
        && EXPLORE_LIMIT_FIELDS.every((key) => Number.isInteger(value[key]) && value[key] >= 0)
        ? normalizeLimitValues(value)
        : null
    }

    function resolveExploreLimits(values, spec) {
      if (!spec) return null
      const limits = Object.fromEntries(EXPLORE_LIMIT_FIELDS.map((key) => [key, values?.[key] ?? spec[key].default]))
      return exploreLimitsAllowed(limits, spec) ? limits : null
    }

    function pairingModelOf(value) {
      return plainObject(value)
        && typeof value.provider === 'string' && value.provider.trim() !== ''
        && typeof value.model === 'string' && value.model.trim() !== ''
        ? { provider: value.provider, model: value.model }
        : null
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
      const preference = safeStorageGet(USE_CONFIG_KEY)
      return preference === '1' || (preference === '' && safeStorageGet(LAST_PROJECT_KEY) !== '')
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

    // Only infer a scheme for a bare host. Keep paths, explicit schemes and
    // the original path/query/fragment spelling intact on repeated checks.
    function completeEntryAddress(raw) {
      const value = raw.trim().replace(/^(https?:\/\/)\1+/i, '$1')
      if (!value || /[\s\\]/.test(value)) return value
      const host = value.split(/[/?#]/, 1)[0].replace(/:\d+$/, '')
      if (/^(?:localhost|127(?:\.\d{1,3}){3}|\[::1\])$/i.test(host)) return `http://${value}`
      if (/\.html?$/i.test(host)) return value
      const domain = /^(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]{0,61}[\p{L}\p{N}])?\.)+(?:\p{L}{2,63}|xn--[a-z0-9-]+)$/iu
      return domain.test(host) ? `https://${value}` : value
    }

    function isEntryReference(value) {
      if (/[\r\n\t]/.test(value) || /^(?:https?:\/\/){2}/i.test(value)) return false
      if (value.startsWith('/') || /^[A-Za-z]:[\\/]/.test(value) || value.startsWith('\\\\')) {
        return true
      }
      if (/^(?:https?|file):\/\//i.test(value)) {
        try {
          const parsed = new URL(value)
          return !parsed.username && !parsed.password
        } catch {
          return false
        }
      }
      return false
    }

    function validateForm(form, t) {
      const errors = {}
      const designUrl = completeEntryAddress(form.designUrl)
      if (designUrl === '') errors.designUrl = t('designRequired')
      else if (designUrl.length > 4096) errors.designUrl = t('entryTooLong')
      else if (!isEntryReference(designUrl)) errors.designUrl = t('designInvalid')
      const appUrl = completeEntryAddress(form.appUrl)
      if (appUrl === '') errors.appUrl = t('appRequired')
      else if (appUrl.length > 4096) errors.appUrl = t('entryTooLong')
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

    function useEntryCheck(side, value, formatError, active, t) {
      const [result, setResult] = React.useState(null)
      const [attempt, setAttempt] = React.useState(0)
      const lastAttempt = React.useRef(0)
      const invalid = Boolean(formatError)
      React.useEffect(() => {
        const retrying = lastAttempt.current !== attempt
        lastAttempt.current = attempt
        setResult(retrying ? { value, checking: true } : null)
        if (!active || !value) return
        const controller = new AbortController()
        const { signal } = controller
        const timer = setTimeout(async () => {
          if (invalid) {
            setResult({ value, invalid: true })
            return
          }
          if (!retrying) setResult({ value, checking: true })
          // The paired endpoint skips I/O for a blank address. Only inspect this side.
          const payload = { designUrl: '', appUrl: '', [`${side}Url`]: value }
          try {
            const response = await requestEntryCheck(payload, signal)
            if (signal.aborted) return
            const entry = entryCheckResultIsValid(response) ? response.entries[side] : null
            setResult({ value, entry })
          } catch (error) {
            if (!signal.aborted) setResult({ value, failure: messageOf(error) })
          }
        }, retrying ? 0 : 450)
        return () => {
          clearTimeout(timer)
          controller.abort()
        }
      }, [side, value, active, invalid, attempt])

      // A changed address must lose its previous success even before effect cleanup.
      if (!active || !value || result?.value !== value) return {}
      if (result.invalid) return { error: formatError }
      if (result.checking) return { checking: true }
      if (result.entry?.ok) return { ok: true, file: result.entry.kind === 'file' }
      const error = result.entry ? entryCheckMessage(result.entry, t)
        : result.failure ? t('entryCheckFailed').replace('{detail}', () => result.failure)
          : t('entryCheckInvalidResponse')
      return { error, retry: () => setAttempt((n) => n + 1) }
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

    function analysisIsValid(result) {
      const validSide = (side) => plainObject(side) && ['done', 'partial', 'error'].includes(side.status)
        && Array.isArray(side.states) && Array.isArray(side.warnings)
        && side.states.every((state) => typeof state?.id === 'string' && typeof state.name === 'string'
          && Array.isArray(state.pathSummary) && state.pathSummary.every((label) => typeof label === 'string'))
      return typeof result?.analysisId === 'string' && result.analysisId !== ''
        && validSide(result.sides?.design) && validSide(result.sides?.app)
        && Array.isArray(result.pairs) && result.pairs.every((pair) => typeof pair?.id === 'string'
          && typeof pair.name === 'string' && ['ready', 'review', 'unmatched'].includes(pair.status)
          && Array.isArray(pair.candidateAppIds))
    }

    async function analyzePages(payload, signal, onProgress, t) {
      const response = await fetch(ANALYZE_ROUTE, {
        method: 'POST', credentials: 'same-origin', signal,
        headers: { accept: 'application/x-ndjson, application/json', 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!response.ok) {
        const failure = await response.json().catch(() => null)
        throw new Error(failure?.message || `${response.status} ${response.statusText}`)
      }
      const invalid = () => new Error(t('exploreInvalidResponse'))
      if (!response.body) throw invalid()
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let pending = ''
      try {
        while (true) {
          const { value, done } = await reader.read()
          pending += decoder.decode(value, { stream: !done })
          const lines = pending.split('\n')
          pending = done ? '' : lines.pop()
          for (const line of lines) {
            if (line.trim() === '') continue
            let event
            try { event = JSON.parse(line) } catch { throw invalid() }
            if (event?.type === 'error') throw new Error(event.message || t('exploreFailed'))
            if (event?.type === 'progress') onProgress(event)
            if (event?.type === 'result') {
              if (!analysisIsValid(event.result)) throw invalid()
              return event.result
            }
          }
          if (done) throw invalid()
        }
      } finally {
        reader.releaseLock()
      }
    }

    async function requestEntryCheck(payload, signal) {
      const response = await fetch(ENTRY_CHECK_ROUTE, {
        signal,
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

    async function requestCheck(payload, signal) {
      const response = await fetch(COMPARE_ROUTE, {
        signal,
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
        error.code = response.status === 410 ? 'analysis-expired' : parsed?.code
        throw error
      }
      return parsed
    }

    async function readLimitSpec(signal) {
      const response = await fetch(EXPLORE_ROUTE, {
        credentials: 'same-origin', headers: { accept: 'application/json' }, signal,
      })
      if (!response.ok) throw new Error(response.statusText)
      return await response.json()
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

    function HelpHint({ id, label, text, t }) {
      const generatedId = React.useId()
      const tipId = id ?? generatedId
      const panel = React.useRef(null)
      const place = (event) => {
        const button = event.currentTarget
        const tip = panel.current
        if (tip.matches(':popover-open')) return // Let the native button action close it.
        event.preventDefault()
        const rect = button.getBoundingClientRect()
        const viewport = button.ownerDocument.documentElement
        const edge = 12
        const gap = 6
        const width = Math.min(340, viewport.clientWidth - edge * 2)
        const left = Math.min(viewport.clientWidth - width - edge, Math.max(edge, rect.right))
        const spaceAbove = rect.top - gap - edge
        const spaceBelow = viewport.clientHeight - rect.bottom - gap - edge
        // Measure in the top layer before paint, preferring the icon's upper-right corner.
        Object.assign(tip.style, { width: `${width}px`, left: `${left}px`, maxHeight: 'none' })
        tip.showPopover({ source: button })
        const above = spaceAbove >= spaceBelow || tip.getBoundingClientRect().height <= spaceAbove
        Object.assign(tip.style, {
          top: above ? 'auto' : `${rect.bottom + gap}px`,
          bottom: above ? `${viewport.clientHeight - rect.top + gap}px` : 'auto',
          maxHeight: `${above ? spaceAbove : spaceBelow}px`,
        })
      }
      return h(React.Fragment, null,
        h('button', {
          type: 'button', className: 'dsh-df-help-button',
          'aria-label': exploreText(t('helpShow'), { label }),
          'aria-describedby': tipId,
          'aria-controls': tipId,
          popoverTarget: tipId,
          onClick: place,
          onKeyDown: (event) => {
            const tip = panel.current
            if (!tip.matches(':popover-open')) return
            if (event.key === 'Tab') return tip.hidePopover()
            if (tip.scrollHeight <= tip.clientHeight) return
            // Keep focus on the trigger even when a long explanation needs scrolling.
            const page = Math.max(40, tip.clientHeight - 24)
            const delta = { ArrowUp: -40, ArrowDown: 40, PageUp: -page, PageDown: page }[event.key]
            if (delta) {
              event.preventDefault()
              tip.scrollTop += delta
            }
          },
        }, '?'),
        h('span', {
          ref: panel, className: 'dsh-df-help-panel', id: tipId, role: 'tooltip', popover: 'auto',
        }, text))
    }

    function ConfigSwitch({
      id, label, tip, hint, checked, disabled, onChange, t,
    }) {
      const tipId = React.useId()
      const describedBy = [hint ? `${id}-hint` : null, tip ? tipId : null].filter(Boolean).join(' ')
      return h('div', { className: 'dsh-df-switch-row' },
        h('button', {
          id,
          type: 'button',
          role: 'switch',
          'aria-checked': checked,
          'aria-labelledby': `${id}-label`,
          'aria-describedby': describedBy || undefined,
          className: `dsh-df-switch${checked ? ' is-on' : ''}`,
          disabled,
          onClick: () => onChange(!checked),
        }, h('span', { className: 'dsh-df-switch-thumb', 'aria-hidden': true })),
        h('div', { className: 'dsh-df-switch-main' },
          h('div', { className: 'dsh-df-label-row' },
            h('label', {
              id: `${id}-label`, htmlFor: id, className: 'dsh-df-switch-label',
            }, label),
            tip ? h(HelpHint, { id: tipId, label, text: tip, t }) : null),
          hint ? h('p', { id: `${id}-hint`, className: 'dsh-df-switch-help' }, hint) : null))
    }

    function Field({
      id, label, help, tip, error, wide = false, required = false, t, children,
    }) {
      const helpId = help ? `${id}-help` : null
      const errorId = error ? `${id}-error` : null
      const tipId = React.useId()
      const control = React.isValidElement(children)
        ? React.cloneElement(children, {
          id,
          'aria-describedby': [helpId, tip ? tipId : null, errorId].filter(Boolean).join(' ') || undefined,
          'aria-invalid': error ? true : undefined,
          ...(required ? { required: true, 'aria-required': true } : {}),
        })
        : children
      return h('div', { className: `dsh-df-field${wide ? ' dsh-df-wide' : ''}` },
        h('div', { className: 'dsh-df-label-row' },
          h('label', { className: 'dsh-df-label', htmlFor: id }, label),
          required ? h('span', { className: 'dsh-df-required-mark', 'aria-hidden': true }, '*') : null,
          tip ? h(HelpHint, { id: tipId, label, text: tip, t }) : null),
        control,
        help ? h('p', { className: 'dsh-df-field-help', id: helpId }, help) : null,
        error ? h('p', { className: 'dsh-df-field-error', id: errorId }, error) : null)
    }

    function EntryField({ side, value, address, check, disabled, onChange, onEnter, t }) {
      const id = ENTRY_FIELD_IDS[`${side}Url`]
      const label = t(`${side}Label`)
      const [touched, setTouched] = React.useState(false)
      const input = React.useRef(null)
      const composing = React.useRef(false)
      const complete = () => {
        if (address !== value.trim()) onChange(address)
      }
      // The preflight already uses the completed address. Reflect it without
      // moving a caret in the middle of an edit or triggering another probe.
      React.useEffect(() => {
        if (!check.checking && !check.ok && !check.retry) return
        if (!composing.current && input.current.selectionStart === value.length) complete()
      }, [check.checking, check.ok, Boolean(check.retry), address, value])
      React.useLayoutEffect(() => {
        if (window.CSS?.supports('field-sizing', 'content')) return
        const node = input.current
        const fit = () => {
          node.style.height = 'auto'
          node.style.height = `${node.scrollHeight + 2}px`
        }
        fit()
        let width = node.clientWidth
        const observer = new ResizeObserver(() => {
          if (node.clientWidth === width) return
          width = node.clientWidth
          fit()
        })
        observer.observe(node)
        return () => observer.disconnect()
      }, [value])

      const error = !disabled && touched && !value.trim() ? t(`${side}Required`) : check.error
      const hasValue = value.trim() !== ''
      // Keep the feedback area empty while an entered address is still being
      // checked, so only the final success/error message appears.
      const message = error || (check.ok ? t(check.file ? 'entryFileReady' : 'entryPageReady')
        : hasValue ? '' : t(`${side}Help`))
      const hasStatus = Boolean(error || check.ok)
      const checking = !disabled && hasValue && !error && !check.ok
      const announcement = hasStatus
        ? `${label}: ${message}`
        : checking ? `${label}: ${t('checkingEntry')}` : ''
      const tone = error ? ' is-error' : check.ok ? ' is-success' : ''
      return h('div', { className: 'dsh-df-field' },
        h('div', { className: 'dsh-df-entry-heading' },
          h('label', { className: 'dsh-df-label dsh-df-label-row', htmlFor: id }, label,
            h('span', { className: 'dsh-df-required-mark', 'aria-hidden': true }, '*')),
          h('div', { className: 'dsh-df-entry-feedback' },
            h('span', {
              id: `${id}-feedback`, className: hasStatus ? `dsh-df-check-status${tone}` : undefined,
            }, message),
            check.retry ? h('button', {
              type: 'button', className: 'dsh-df-entry-retry', title: t('entryRetry'),
              onClick: () => {
                input.current?.focus({ preventScroll: true })
                check.retry()
              },
              'aria-label': `${t('entryRetry')} · ${label}`,
            }, h(DetailIcon, { name: 'refresh' })) : null)),
        h('span', { className: 'dsh-df-entry-announcement', role: 'status', 'aria-atomic': true },
          announcement),
        h('textarea', {
          ref: input, id, className: 'dsh-df-input', rows: 1, wrap: 'soft',
          value, disabled, required: true, placeholder: t(`${side}Placeholder`),
          inputMode: 'url', spellCheck: false, autoComplete: 'off', autoCapitalize: 'none',
          'aria-invalid': error ? true : undefined,
          'aria-describedby': `${id}-feedback`,
          onChange: (event) => onChange(event.target.value),
          onCompositionStart: () => { composing.current = true },
          onCompositionEnd: () => { composing.current = false },
          onBlur: () => {
            setTouched(true)
            complete()
          },
          onKeyDown: (event) => {
            if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
            event.preventDefault()
            setTouched(true)
            complete()
            onEnter()
          },
        }))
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

    function exploreText(template, values) {
      if (typeof template !== 'string') return ''
      return template.replace(/\{(\w+)\}/g, (match, key) => (
        values && Object.prototype.hasOwnProperty.call(values, key) ? String(values[key]) : match
      ))
    }

    function captureSummary(form, t) {
      return `${form.width} × ${form.height} · ${form.locale.trim()} · ${t(form.colorScheme === 'dark' ? 'darkLabel' : 'lightLabel')}`
    }

    function configFormOfDraft(draft) {
      return {
        designUrl: typeof draft.designUrl === 'string' ? draft.designUrl : '',
        appUrl: typeof draft.appUrl === 'string' ? draft.appUrl : '',
        width: String(draft.width ?? ''),
        height: String(draft.height ?? ''),
        locale: typeof draft.locale === 'string' ? draft.locale : '',
        colorScheme: draft.colorScheme === 'dark' ? 'dark' : 'light',
      }
    }

    function configDraftKey(draft) {
      return JSON.stringify({
        designUrl: draft.designUrl,
        appUrl: draft.appUrl,
        width: draft.width,
        height: draft.height,
        locale: draft.locale,
        colorScheme: draft.colorScheme,
        limitInputs: draft.limitInputs,
      })
    }

    function capturesEntryOnly(scope) {
      return scope.maxDepth === 0 || scope.maxStates === 1
    }

    function PlanLimits({ scope, t }) {
      const values = { ...scope, seconds: scope.maxDurationMs / 1000 }
      const limits = capturesEntryOnly(scope) ? ['pagesTimeLimit']
        : ['pagesDepthLimit', 'pagesActionLimit', 'pagesViewLimit', 'pagesTimeLimit']
      return h('span', { className: 'dsh-df-plan-limits' },
        limits.map((key) => h('span', { key }, exploreText(t(key), values))))
    }

    function appliedModelSummary(scope, modelAssist, pairingModel, t) {
      if (!modelAssist) return t('configModelOff')
      if (!scope) {
        return pairingModel ? `${pairingModel.provider} / ${pairingModel.model}` : t('pagesModelChoose')
      }
      if (capturesEntryOnly(scope)) return t('configModelInactive')
      return pairingModel ? `${pairingModel.provider} / ${pairingModel.model}` : t('pagesModelChoose')
    }

    function ConfigSummary({
      t, form, scope, planning, modelText, projectText, onEdit,
    }) {
      const items = [
        [t('configSummaryCapture'), captureSummary(form, t)],
        planning ? [t('pagesPerSide'), h(PlanLimits, { scope, t })]
          : [t('configSummaryScope'), !scope ? '—' : capturesEntryOnly(scope) ? t('pagesPassive') : exploreRangeText(scope, t)],
        [t(planning ? 'configSectionModel' : 'configSummaryModel'), modelText],
        [t('configSummaryProject'), projectText],
      ]
      return h('div', { className: `dsh-df-config-summary${planning ? ' is-plan' : ''}` },
        h('div', { className: 'dsh-df-config-summary-head' },
          h('span', { className: 'dsh-df-config-summary-icon' },
            h(DetailIcon, { name: 'sliders', size: 14 })),
          h('span', { className: 'dsh-df-config-summary-title' }, t(planning ? 'pagesSettings' : 'configSummaryTitle')),
          onEdit
            ? h('button', {
              type: 'button', className: 'dsh-df-link', onClick: onEdit, 'aria-haspopup': 'dialog',
            }, t('configEdit'))
            : null),
        h('dl', { className: 'dsh-df-config-summary-items' },
          items.map(([label, value]) => h('div', {
            key: label, className: 'dsh-df-config-summary-item',
          },
          h('dt', { className: 'dsh-df-config-summary-label' }, label),
          h('dd', { className: 'dsh-df-config-summary-value' }, value)))))
    }

    function canUseView(state) {
      return Boolean(state?.screenshotUrl && state.replayable !== false)
    }

    // Startup is an independent baseline. Only business rows reserve an app view;
    // a suggestion does not own the view until the user has confirmed the match.
    function buildRows(analysis, overrides) {
      if (!analysis) return []
      const { sides, pairs } = analysis
      const designs = new Map(sides.design.states.map((state) => [state.id, state]))
      const apps = new Map(sides.app.states.map((state) => [state.id, state]))
      const reserved = new Map()
      const rows = []
      for (const pair of pairs) {
        const entry = pair.id === 'entry'
        const design = designs.get(pair.designId)
        if (!design && !entry) continue
        const changed = !entry && Object.hasOwn(overrides, pair.id)
        const app = apps.get(changed ? overrides[pair.id] : pair.appId)
        const confirmed = changed ? Boolean(app) : pair.status === 'ready'
        const ready = confirmed && canUseView(design) && canUseView(app) && !reserved.has(app.id)
        if (!entry && ready) reserved.set(app.id, pair.id)
        rows.push({ ...pair, design, app, entry, changed, ready })
      }
      for (const row of rows) {
        row.candidates = []
        if (row.entry || !canUseView(row.design)) continue
        const candidates = sides.app.states.filter((state) => canUseView(state)
          && !(row.design.entry && state.entry)
          && (!reserved.has(state.id) || reserved.get(state.id) === row.id))
        const priority = new Map(row.candidateAppIds.map((id, index) => [id, index]))
        row.candidates = candidates.sort((a, b) => (priority.get(a.id) ?? priority.size) - (priority.get(b.id) ?? priority.size))
        if (!row.ready && reserved.has(row.app?.id)) row.app = undefined
        if (!row.changed && row.status === 'review' && !row.app) {
          row.app = candidates.find((state) => priority.has(state.id))
        }
        row.review = !row.ready && !row.changed && row.status === 'review' && canUseView(row.app)
      }
      // Rebuild single-sided rows as matches change, so moving or unpairing an
      // app screenshot never makes it disappear or duplicates a confirmed row.
      const visible = new Set(rows.map((row) => row.app?.id))
      for (const app of sides.app.states) {
        if (visible.has(app.id)) continue
        const original = pairs.find((pair) => !pair.designId && pair.appId === app.id)
        rows.push({ id: original?.id || `app:${app.id}`, name: original?.name || app.name, app, reason: original?.reason })
      }
      return rows
    }

    function PairDialog({ title, onClose, children, wide = false, actions, onSubmit }) {
      const ref = React.useRef(null)
      const titleId = React.useId()
      React.useLayoutEffect(() => {
        const dialog = ref.current
        dialog.showModal()
        return () => dialog.close()
      }, [])
      return h('dialog', {
        ref, className: `dsh-df-pair-dialog${wide ? ' is-wide' : ''}`, 'aria-labelledby': titleId,
        onCancel: (event) => { event.preventDefault(); onClose() },
        onClick: (event) => { if (event.target === event.currentTarget) onClose() },
      }, h(onSubmit ? 'form' : 'div', {
        className: 'dsh-df-dialog-stack',
        onSubmit: onSubmit ? (event) => { event.preventDefault(); onSubmit() } : undefined,
        noValidate: onSubmit ? true : undefined,
      },
      h('h2', { id: titleId, className: 'dsh-df-env-dialog-title' }, title),
      h('div', { className: 'dsh-df-dialog-body' }, children),
      h('div', { className: 'dsh-df-env-dialog-actions' }, actions)))
    }

    function modelKeyOf(model) {
      return JSON.stringify([model.provider, model.model])
    }

    function modelFromKey(key) {
      if (typeof key !== 'string' || key === '') return null
      try {
        const [provider, model] = JSON.parse(key)
        if (typeof provider === 'string' && provider !== ''
          && typeof model === 'string' && model !== '') {
          return { provider, model }
        }
      } catch {
        // A malformed stored key is treated as no model.
      }
      return null
    }

    function ConfigLoadingDialog({ t, failed, onRetry, onClose }) {
      return h(PairDialog, {
        title: t('configTitle'),
        onClose,
        actions: h(React.Fragment, null,
          h(Button, { onClick: onClose }, t('analysisClose')),
          h(Button, { onClick: onRetry, primary: true }, t('exploreRangeRetry'))),
      }, h('div', { className: 'dsh-df-config-loading' },
        failed ? null : h('span', { className: 'dsh-df-env-spinner', 'aria-hidden': true }),
        h('p', { className: 'dsh-df-hint', role: 'status' },
          t(failed ? 'exploreRangeLoadError' : 'exploreRangeLoading'))))
    }

    function ConfigCenter({
      t, form, savedForm, spec, projectExploreLimits,
      useConfig, projectRoot, loadedRoot, configPath, exists, revision,
      exploreLimits, modelAssist, pairingModel,
      pickDirectory, workspaceHook, onApply, onClose,
    }) {
      const dialogRef = React.useRef(null)
      const titleId = React.useId()
      const descId = React.useId()
      const [draft, setDraft] = React.useState(() => {
        const initialLimits = readExploreLimitDraft(spec, exploreLimits)
        const storedModel = pairingModelOf(pairingModel)
        return {
          designUrl: form.designUrl,
          appUrl: form.appUrl,
          width: form.width,
          height: form.height,
          locale: form.locale,
          colorScheme: form.colorScheme,
          limitInputs: initialLimits.inputs,
          modelAssist,
          modelKey: storedModel ? modelKeyOf(storedModel) : '',
        }
      })
      const [baseKey, setBaseKey] = React.useState(() => configDraftKey(draft))
      const [project, setProject] = React.useState(() => ({
        useConfig, root: projectRoot, loadedRoot, configPath, exists, revision, projectExploreLimits,
      }))
      const [savedSnapshot, setSavedSnapshot] = React.useState(() => normalizeFormState(savedForm))
      const [busy, setBusy] = React.useState('')
      const [projectNotice, setProjectNotice] = React.useState(null)
      const [pendingRead, setPendingRead] = React.useState(null)
      const [modelCatalog, setModelCatalog] = React.useState(null)
      const [modelCatalogError, setModelCatalogError] = React.useState(false)
      const [modelReload, setModelReload] = React.useState(0)

      const dismissHelp = React.useCallback(() => {
        dialogRef.current?.querySelector('.dsh-df-help-panel:popover-open')?.hidePopover()
      }, [])
      React.useEffect(() => {
        window.addEventListener('resize', dismissHelp)
        return () => window.removeEventListener('resize', dismissHelp)
      }, [dismissHelp])

      React.useLayoutEffect(() => {
        const dialog = dialogRef.current
        if (!dialog) return undefined
        if (typeof dialog.showModal === 'function') {
          try {
            dialog.showModal()
          } catch {
            dialog.setAttribute('open', '')
          }
        } else {
          dialog.setAttribute('open', '')
        }
        const firstField = dialog.querySelector('.dsh-df-config-body input, .dsh-df-config-body select')
        if (firstField && typeof firstField.focus === 'function') {
          firstField.focus({ preventScroll: true })
        }
        return () => {
          if (dialog.open && typeof dialog.close === 'function') dialog.close()
          else dialog.removeAttribute('open')
        }
      }, [])

      const limitDraft = readExploreLimitDraft(spec, null, draft.limitInputs)
      const resolvedScope = limitDraft.invalid.length ? null : limitDraft.values
      const draftForm = configFormOfDraft(draft)
      const formValidation = validateForm(draftForm, t)
      const captureErrors = {}
      for (const key of ['width', 'height', 'locale']) {
        if (formValidation.errors[key]) captureErrors[key] = formValidation.errors[key]
      }
      const rootValue = project.root.trim()
      const projectReady = project.useConfig && project.loadedRoot !== '' && project.loadedRoot === rootValue
      const modelInactive = capturesEntryOnly(limitDraft.values)
      const useModel = draft.modelAssist && !modelInactive
      const modelGroups = new Map()
      for (const model of modelCatalog?.models ?? []) {
        if (!modelGroups.has(model.provider)) modelGroups.set(model.provider, [])
        modelGroups.get(model.provider).push(model)
      }
      const selectedModel = modelCatalog?.models.find((model) => modelKeyOf(model) === draft.modelKey)
      const defaultMissing = modelCatalog?.defaultModel && !modelCatalog.models.some((model) => model.isDefault)
      const projectNeedsRead = project.useConfig && rootValue !== '' && !projectReady
      const storedDraftModel = modelFromKey(draft.modelKey)
      const modelMissing = useModel && !selectedModel && (Boolean(modelCatalog) || !storedDraftModel)
      const modelBlockReason = modelMissing
        ? (!modelCatalog && !modelCatalogError ? t('pagesModelLoading') : t('configApplyBlockedModel'))
        : ''
      const applyBlockedReason = projectNeedsRead
        ? t('configApplyBlockedProject')
        : modelBlockReason
      const applyDisabled = busy !== '' || projectNeedsRead || modelMissing
      const savedExplore = projectReady ? storedExploreLimits(project.projectExploreLimits) : null
      const draftScopeDirty = Boolean(projectReady && resolvedScope && savedExplore
        && EXPLORE_LIMIT_FIELDS.some((key) => resolvedScope[key] !== savedExplore[key]))
      const formDirty = !sameForm(draftForm, savedSnapshot) || draftScopeDirty
      const saveDisabled = busy !== '' || !projectReady

      React.useEffect(() => {
        if (!useModel) return undefined
        const controller = new AbortController()
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15000)])
        setModelCatalogError(false)
        fetch(MODELS_ROUTE, { credentials: 'same-origin', signal }).then(async (response) => {
          if (!response.ok) throw new Error('model catalog unavailable')
          const catalog = await response.json()
          if (!Array.isArray(catalog.models)) throw new Error('invalid model catalog')
          if (controller.signal.aborted) return
          setModelCatalog(catalog)
          setDraft((previous) => {
            if (catalog.models.some((model) => modelKeyOf(model) === previous.modelKey)) return previous
            const fallback = catalog.models.find((model) => model.isDefault)
            return fallback ? { ...previous, modelKey: modelKeyOf(fallback) } : previous
          })
        }).catch(() => {
          if (!controller.signal.aborted) setModelCatalogError(true)
        })
        return () => controller.abort()
      }, [useModel, modelReload])

      const draftDirty = () => configDraftKey(draft) !== baseKey
      const readWouldDiscard = () => {
        if (draftDirty()) return true
        if (!sameForm(draftForm, savedSnapshot)) return true
        const fileInputs = readExploreLimitDraft(spec, projectReady ? project.projectExploreLimits : null).inputs
        return EXPLORE_LIMIT_FIELDS.some((key) => fileInputs[key] !== draft.limitInputs[key])
      }

      const readConfig = async (rootInput) => {
        const target = String(rootInput ?? project.root).trim()
        if (target === '') {
          setProjectNotice({ kind: 'error', text: t('projectRequired') })
          return
        }
        setBusy('reading')
        setProjectNotice(null)
        setPendingRead(null)
        try {
          const payload = await requestConfig('GET', target)
          const nextForm = formFromConfig(payload.config)
          const nextLimits = payload.config.explore ?? null
          const nextDraft = {
            ...draft,
            ...nextForm,
            limitInputs: readExploreLimitDraft(spec, nextLimits).inputs,
          }
          setDraft(nextDraft)
          setProject({
            ...project,
            useConfig: true,
            root: payload.projectRoot,
            loadedRoot: payload.projectRoot,
            configPath: payload.configPath,
            exists: Boolean(payload.exists),
            revision: payload.revision ?? null,
            projectExploreLimits: nextLimits,
          })
          setSavedSnapshot(nextForm)
          setBaseKey(configDraftKey(nextDraft))
          setProjectNotice({
            kind: 'info',
            text: payload.exists ? t('loadedExisting') : t('loadedDefaults'),
          })
        } catch (error) {
          setProjectNotice({ kind: 'error', text: `${t('readFailed')}: ${messageOf(error)}` })
        } finally {
          setBusy('')
        }
      }

      const requestRead = (rootInput) => {
        if (busy !== '') return
        const target = String(rootInput ?? project.root).trim()
        if (target === '') {
          setProjectNotice({ kind: 'error', text: t('projectRequired') })
          return
        }
        if (readWouldDiscard()) {
          setPendingRead({ target })
          return
        }
        void readConfig(target)
      }

      const confirmPendingRead = () => {
        const target = pendingRead?.target
        setPendingRead(null)
        if (target) void readConfig(target)
      }

      const pick = async () => {
        if (busy !== '' || typeof pickDirectory !== 'function') return
        setProjectNotice(null)
        setPendingRead(null)
        setBusy('picking')
        try {
          const picked = await pickDirectory()
          if (typeof picked === 'string' && picked.trim() !== '') {
            const target = picked.trim()
            setProject((previous) => ({ ...previous, root: target }))
            if (readWouldDiscard()) setPendingRead({ target })
            else await readConfig(target)
          }
        } catch (error) {
          setProjectNotice({ kind: 'error', text: `${t('pickFailed')}: ${messageOf(error)}` })
        } finally {
          setBusy('')
        }
      }

      const chooseWorkspace = (root) => {
        if (busy !== '') return
        const target = String(root ?? '').trim()
        if (target === '') return
        setProject((previous) => ({ ...previous, root: target }))
        if (readWouldDiscard()) setPendingRead({ target })
        else void readConfig(target)
      }

      const applyPayloadOf = (draftValues, projectValues, snapshot) => {
        let nextModel = pairingModelOf(pairingModel)
        const draftModel = modelFromKey(draftValues.modelKey)
        if (draftModel) nextModel = draftModel
        if (selectedModel) nextModel = { provider: selectedModel.provider, model: selectedModel.model }
        return {
          form: configFormOfDraft(draftValues),
          savedForm: normalizeFormState(snapshot),
          exploreLimits: resolvedScope,
          modelAssist: draftValues.modelAssist,
          pairingModel: nextModel,
          project: {
            useConfig: projectValues.useConfig,
            projectRoot: projectValues.root.trim(),
            loadedRoot: projectValues.loadedRoot,
            configPath: projectValues.configPath,
            exists: projectValues.exists,
            revision: projectValues.revision,
            projectExploreLimits: projectValues.projectExploreLimits,
          },
        }
      }

      const save = async () => {
        if (busy !== '') return
        if (!project.useConfig || rootValue === '') {
          setProjectNotice({ kind: 'error', text: t('projectRequired') })
          return
        }
        if (!projectReady) {
          setProjectNotice({ kind: 'error', text: t('configReadBeforeSave') })
          return
        }
        if (!resolvedScope) {
          document.getElementById(exploreLimitInputId(limitDraft.invalid[0]))?.focus()
          setProjectNotice({ kind: 'error', text: t('configScopeInvalid') })
          return
        }
        const validationErrors = formValidation.errors
        if (Object.keys(validationErrors).length) {
          const entryInvalid = Boolean(validationErrors.designUrl || validationErrors.appUrl)
          const captureMessages = ['width', 'height', 'locale']
            .map((key) => validationErrors[key])
            .filter(Boolean)
          const captureText = [...new Set(captureMessages)].join(' · ')
          const text = entryInvalid
            ? `${t('configEntryRequiredForSave')}${captureText ? ` ${captureText}` : ''}`
            : errorMessages(validationErrors).join(' · ')
          setProjectNotice({ kind: 'error', text })
          const focusErrors = {}
          for (const key of ['width', 'height', 'locale']) {
            if (validationErrors[key]) focusErrors[key] = validationErrors[key]
          }
          if (Object.keys(focusErrors).length) focusFirstError(focusErrors, ENTRY_FIELD_IDS)
          return
        }
        setBusy('saving')
        setProjectNotice(null)
        setPendingRead(null)
        try {
          const saved = await requestConfig('POST', project.loadedRoot, {
            ...formValidation.patch,
            explore: resolvedScope,
          }, project.revision)
          const nextForm = formFromConfig(saved.config)
          const nextLimits = saved.config.explore ?? resolvedScope
          const nextDraft = { ...draft, ...nextForm }
          const nextProject = {
            ...project,
            useConfig: true,
            root: saved.projectRoot,
            loadedRoot: saved.projectRoot,
            configPath: saved.configPath,
            exists: true,
            revision: saved.revision ?? null,
            projectExploreLimits: nextLimits,
          }
          setDraft(nextDraft)
          setProject(nextProject)
          setSavedSnapshot(nextForm)
          setBaseKey(configDraftKey(nextDraft))
          setProjectNotice({ kind: 'success', text: t('configSavedApplied') })
          onApply(applyPayloadOf(nextDraft, nextProject, nextForm))
        } catch (error) {
          setProjectNotice({
            kind: 'error',
            text: error?.code === 'config-conflict'
              ? t('configConflict')
              : `${t('saveFailed')}: ${messageOf(error)}`,
          })
        } finally {
          setBusy('')
        }
      }

      const apply = () => {
        if (applyDisabled) return
        if (Object.keys(captureErrors).length) {
          focusFirstError(captureErrors, ENTRY_FIELD_IDS)
          return
        }
        if (!resolvedScope) {
          setProjectNotice({ kind: 'error', text: t('configScopeInvalid') })
          document.getElementById(exploreLimitInputId(limitDraft.invalid[0]))?.focus()
          return
        }
        onApply(applyPayloadOf(draft, project, savedSnapshot))
        onClose()
      }

      const requestClose = () => {
        if (busy === '') onClose()
      }

      const setDraftField = (key) => (event) => {
        const value = event.target.value
        setDraft((previous) => ({ ...previous, [key]: value }))
        setProjectNotice(null)
      }
      const setLimitField = (key) => (event) => {
        const value = event.target.value
        setDraft((previous) => ({
          ...previous,
          limitInputs: { ...previous.limitInputs, [key]: value },
        }))
        setProjectNotice(null)
      }
      const changeRoot = (event) => {
        const value = event.target.value
        setProject((previous) => ({ ...previous, root: value }))
        setPendingRead(null)
        setProjectNotice(null)
      }
      const changeUseConfig = (next) => {
        setProject((previous) => ({ ...previous, useConfig: next }))
        setPendingRead(null)
        setProjectNotice(null)
      }
      const changeModelAssist = (next) => {
        setDraft((previous) => ({ ...previous, modelAssist: next }))
        setProjectNotice(null)
        if (next) setModelCatalogError(false)
      }
      const reloadModels = () => {
        if (busy !== '' || (!modelCatalog && !modelCatalogError)) return
        setModelCatalog(null)
        setModelCatalogError(false)
        setModelReload((value) => value + 1)
      }

      const captureSection = h('section', { className: 'dsh-df-config-section' },
        h('div', { className: 'dsh-df-config-section-head' },
          h('span', { className: 'dsh-df-config-section-icon' },
            h(DetailIcon, { name: 'camera', size: 16 })),
          h('div', null,
            h('h3', { className: 'dsh-df-config-section-title' }, t('configSectionCapture')),
            h('p', { className: 'dsh-df-config-section-desc' }, t('configSectionCaptureDesc')))),
        h('div', { className: 'dsh-df-config-grid' },
          h(Field, {
            id: ENTRY_FIELD_IDS.width, label: t('widthLabel'), required: true,
            help: '320–3840', tip: t('helpWidth'), error: captureErrors.width, t,
          }, h('input', {
            className: 'dsh-df-input', type: 'number', min: 320, max: 3840, step: 1,
            value: draft.width, disabled: busy !== '', onChange: setDraftField('width'),
          })),
          h(Field, {
            id: ENTRY_FIELD_IDS.height, label: t('heightLabel'), required: true,
            help: '240–3000', tip: t('helpHeight'), error: captureErrors.height, t,
          }, h('input', {
            className: 'dsh-df-input', type: 'number', min: 240, max: 3000, step: 1,
            value: draft.height, disabled: busy !== '', onChange: setDraftField('height'),
          })),
          h(Field, {
            id: ENTRY_FIELD_IDS.locale, label: t('localeLabel'), required: true,
            tip: t('helpLocale'), error: captureErrors.locale, t,
          }, h('input', {
            className: 'dsh-df-input', type: 'text', value: draft.locale, maxLength: 40,
            disabled: busy !== '', spellCheck: false, autoComplete: 'off',
            onChange: setDraftField('locale'),
          })),
          h(Field, {
            id: 'dsh-df-color-scheme', label: t('colorSchemeLabel'),
            tip: t('helpColorScheme'), t,
          }, h('select', {
            className: 'dsh-df-select', value: draft.colorScheme, disabled: busy !== '',
            onChange: setDraftField('colorScheme'),
          }, h('option', { value: 'light' }, t('lightLabel')),
          h('option', { value: 'dark' }, t('darkLabel'))))))

      const scopeSection = h('section', { className: 'dsh-df-config-section' },
        h('div', { className: 'dsh-df-config-section-head' },
          h('span', { className: 'dsh-df-config-section-icon' },
            h(DetailIcon, { name: 'route', size: 16 })),
          h('div', null,
            h('h3', { className: 'dsh-df-config-section-title' }, t('configSectionScope')),
            h('p', { className: 'dsh-df-config-section-desc' }, t('configSectionScopeDesc'))),
          h('button', {
            type: 'button', className: 'dsh-df-link', disabled: busy !== '',
            onClick: () => {
              setDraft((previous) => ({ ...previous, limitInputs: readExploreLimitDraft(spec).inputs }))
              setProjectNotice(null)
            },
          }, t('configScopeReset'))),
        h('div', { className: 'dsh-df-config-grid' }, EXPLORE_LIMIT_FIELDS.map((key) => {
          const seconds = key === 'maxDurationMs'
          const scale = seconds ? 1000 : 1
          const { minimum, maximum, default: defaultValue } = spec[key]
          const range = { min: minimum / scale, max: maximum / scale, value: defaultValue / scale }
          const help = exploreText(t('exploreRangeAllowed'), range)
          return h(Field, {
            key, id: exploreLimitInputId(key), label: t(EXPLORE_LIMIT_LABELS[key]), required: true,
            help: key === 'maxDepth' ? `${help} ${t('exploreRangeEntryOnly')}` : help,
            tip: t(EXPLORE_LIMIT_HELP[key]),
            error: limitDraft.invalid.includes(key)
              ? exploreText(t(seconds ? 'exploreRangeInvalidTime' : 'exploreRangeInvalid'), range) : '',
            t,
          }, h('input', {
            className: 'dsh-df-input', type: 'number',
            min: range.min, max: range.max, step: 1 / scale,
            value: draft.limitInputs[key] ?? '', disabled: busy !== '', onChange: setLimitField(key),
          }))
        })),
        resolvedScope
          ? h('p', { className: 'dsh-df-hint', role: 'status' },
            t(capturesEntryOnly(resolvedScope) ? 'pagesPassive' : 'pagesActive'))
          : h('p', { className: 'dsh-df-run-status is-error', role: 'alert' }, t('configScopeInvalid')))

      const modelSection = h('section', { className: 'dsh-df-config-section' },
        h('div', { className: 'dsh-df-config-section-head' },
          h('span', { className: 'dsh-df-config-section-icon' },
            h(DetailIcon, { name: 'cpu', size: 16 })),
          h('div', null,
            h('h3', { className: 'dsh-df-config-section-title' }, t('configSectionModel')),
            h('p', { className: 'dsh-df-config-section-desc' }, t('configSectionModelDesc')))),
        h(ConfigSwitch, {
          id: 'dsh-df-config-model-assist',
          label: t('pagesModelAssist'),
          tip: t('helpModelAssist'),
          hint: t(modelInactive ? 'configModelInactiveHint' : 'configModelPrivacyHint'),
          checked: draft.modelAssist,
          disabled: busy !== '' || modelInactive,
          onChange: changeModelAssist,
          t,
        }),
        useModel && modelCatalog?.models.length
          ? h(Field, {
            id: 'dsh-df-pair-model', label: t('pagesModelLabel'),
            tip: t('helpPairingModel'), t,
          }, h('select', {
            className: 'dsh-df-select', value: draft.modelKey, disabled: busy !== '',
            onChange: (event) => {
              const value = event.target.value
              setDraft((previous) => ({ ...previous, modelKey: value }))
              setProjectNotice(null)
            },
          }, h('option', { value: '', disabled: true }, t('pagesModelChoose')),
          Array.from(modelGroups, ([provider, models]) => h('optgroup', {
            key: provider, label: models[0].providerName,
          }, models.map((model) => h('option', { key: model.model, value: modelKeyOf(model) }, [
            model.name === model.model ? model.name : `${model.name} (${model.model})`,
            model.isDefault ? t('pagesModelDefault') : '',
          ].filter(Boolean).join(' · ')))))))
          : null,
        useModel && defaultMissing
          ? h('p', { className: 'dsh-df-hint' },
            exploreText(t('pagesModelDefaultMissing'), modelCatalog.defaultModel))
          : null,
        useModel
          ? h('div', { className: 'dsh-df-config-model-status' },
            h('span', { className: 'dsh-df-hint', role: 'status' },
              modelCatalogError ? t('pagesModelListError')
                : !modelCatalog ? t('pagesModelLoading')
                  : !modelCatalog.models.length ? t('pagesModelListEmpty')
                    : modelCatalog.failedProviders ? t('pagesModelListPartial') : ''),
            h(Button, {
              onClick: reloadModels,
              disabled: busy !== '',
              'aria-disabled': !modelCatalog && !modelCatalogError,
            }, t('pagesModelRetry')))
          : null)

      const projectSection = h('section', { className: 'dsh-df-config-section' },
        h('div', { className: 'dsh-df-config-section-head' },
          h('span', { className: 'dsh-df-config-section-icon' },
            h(DetailIcon, { name: 'folder', size: 16 })),
          h('div', null,
            h('h3', { className: 'dsh-df-config-section-title' }, t('configSectionProject')),
            h('p', { className: 'dsh-df-config-section-desc' }, t('configSectionProjectDesc')))),
        h(ConfigSwitch, {
          id: 'dsh-df-config-enabled',
          label: t('projectConfigSwitch'),
          tip: t('helpProjectConfig'),
          hint: t(project.useConfig
            ? (project.root.trim() === '' ? 'projectConfigNeedRoot' : 'projectConfigHelp')
            : 'projectConfigOffHint'),
          checked: project.useConfig,
          disabled: busy !== '',
          onChange: changeUseConfig,
          t,
        }),
        project.useConfig
          ? h(React.Fragment, null,
            h('div', { className: 'dsh-df-row dsh-df-project-row' },
              h('div', { className: 'dsh-df-project-field' },
                h(Field, {
                  id: 'dsh-df-project-root', label: t('projectLabel'),
                  tip: t('helpProjectRoot'), t,
                }, h('input', {
                  className: 'dsh-df-input dsh-df-project-input', type: 'text',
                  value: project.root, placeholder: t('projectPlaceholder'),
                  disabled: busy !== '', spellCheck: false, autoComplete: 'off',
                  onChange: changeRoot,
                  onKeyDown: (event) => {
                    if (event.key === 'Enter' && busy === '') {
                      event.preventDefault()
                      requestRead(project.root)
                    }
                  },
                }))),
              h('div', { className: 'dsh-df-project-actions' },
                h(Button, {
                  onClick: pick,
                  disabled: busy !== '' || typeof pickDirectory !== 'function',
                }, t('pickDirectory')),
                h(Button, {
                  onClick: () => requestRead(project.root),
                  disabled: busy !== '' || rootValue === '',
                }, busy === 'reading' ? t('reading') : t('readConfig')),
                h(HelpHint, {
                  label: t('readConfig'), text: t('helpReadConfig'), t,
                }))),
            workspaceHook
              ? h(WorkspaceChooser, {
                useWorkspaces: workspaceHook,
                t,
                projectRoot: project.root,
                busy,
                autoSeed: project.root.trim() === '',
                onSelect: chooseWorkspace,
                onSeed: (root) => {
                  if (busy === '') {
                    setProject((previous) => ({ ...previous, root }))
                    setPendingRead(null)
                    setProjectNotice(null)
                  }
                },
              })
              : null,
            h('div', { className: 'dsh-df-file-row' },
              h('span', null, t('configFile')),
              h(HelpHint, {
                label: t('configFile'), text: t('helpProjectFile'), t,
              }),
              project.configPath && project.loadedRoot === rootValue
                ? h('code', { className: 'dsh-df-path' }, project.configPath)
                : h('span', { className: 'dsh-df-hint' }, t('configFileUnloaded')),
              project.configPath && project.loadedRoot === rootValue
                ? h('span', { className: `dsh-df-badge${project.exists ? '' : ' is-new'}` },
                  project.exists ? t('configFileExists') : t('configFileNew'))
                : null),
            h('p', { className: 'dsh-df-field-help' }, t('configProjectReadHint')),
            h('div', {
              className: 'dsh-df-entry-ref',
              role: 'group',
              'aria-label': t('configEntryAddresses'),
            },
            h('div', { className: 'dsh-df-entry-ref-head' },
              h('span', { className: 'dsh-df-entry-ref-title' }, t('configEntryAddresses')),
              h(HelpHint, {
                label: t('configEntryAddresses'),
                text: t('helpEntryAddresses'),
                t,
              })),
            h('p', { className: 'dsh-df-entry-ref-line' },
              h('span', { className: 'dsh-df-entry-ref-label' }, t('designLabel')),
              h('code', { className: 'dsh-df-entry-ref-value' }, draft.designUrl || '—')),
            h('p', { className: 'dsh-df-entry-ref-line' },
              h('span', { className: 'dsh-df-entry-ref-label' }, t('appLabel')),
              h('code', { className: 'dsh-df-entry-ref-value' }, draft.appUrl || '—'))),
            projectNeedsRead
              ? h('p', { className: 'dsh-df-gate' }, t('configProjectNeedsRead'))
              : null,
            projectNotice
              ? h('p', {
                className: `dsh-df-notice${projectNotice.kind === 'error' ? ' is-error' : projectNotice.kind === 'success' ? ' is-success' : ''}`,
                role: projectNotice.kind === 'error' ? 'alert' : 'status',
              }, projectNotice.text)
              : null,
            pendingRead
              ? h('div', { className: 'dsh-df-confirm', role: 'alert' },
                h('p', { className: 'dsh-df-confirm-copy' },
                  h('strong', null, t('configReadReplaceTitle')),
                  h('br'),
                  t('configReadConfirmBody')),
                h('p', { className: 'dsh-df-confirm-target' },
                  h('span', null, `${t('projectLabel')} · `),
                  h('code', { className: 'dsh-df-path' }, pendingRead.target)),
                h('div', { className: 'dsh-df-confirm-actions' },
                  h(Button, { onClick: () => setPendingRead(null) }, t('discardCancel')),
                  h(Button, { onClick: confirmPendingRead, danger: true }, t('discardContinue'))))
              : null,
            h('div', { className: 'dsh-df-form-actions' },
              h('span', {
                className: `dsh-df-status${formDirty && projectReady ? ' is-warn' : ''}`,
                role: 'status',
              }, formDirty && projectReady ? t('unsaved') : ''),
              h(Button, {
                onClick: save,
                disabled: saveDisabled,
              }, busy === 'saving' ? t('saving') : t('saveButton')),
              h(HelpHint, { label: t('saveButton'), text: t('helpSaveConfig'), t })),
            h('p', { className: 'dsh-df-field-help' }, t('configProjectSaveHint')))
          : null)

      return h('dialog', {
        ref: dialogRef,
        className: 'dsh-df-config-dialog',
        'aria-labelledby': titleId,
        'aria-describedby': descId,
        'aria-busy': busy !== '' ? true : undefined,
        onCancel: (event) => {
          event.preventDefault()
          requestClose()
        },
        onClick: (event) => {
          if (event.target === event.currentTarget) requestClose()
        },
      }, h('div', { className: 'dsh-df-config-panel' },
        h('div', { className: 'dsh-df-config-head' },
          h('div', { className: 'dsh-df-config-head-main' },
            h('span', { className: 'dsh-df-config-head-icon' },
              h(DetailIcon, { name: 'sliders', size: 20 })),
            h('div', { className: 'dsh-df-config-head-copy' },
              h('p', { className: 'dsh-df-config-eyebrow' }, t('eyebrow')),
              h('h2', { id: titleId, className: 'dsh-df-config-title' }, t('configTitle')),
              h('p', { id: descId, className: 'dsh-df-config-sub' }, t('configIntro')))),
          h('button', {
            type: 'button',
            className: 'dsh-df-config-close',
            'aria-label': t('configClose'),
            title: t('configClose'),
            disabled: busy !== '',
            onClick: requestClose,
          }, h(DetailIcon, { name: 'close', size: 18 }))),
        h('div', { className: 'dsh-df-config-body', onScroll: dismissHelp },
          captureSection,
          scopeSection,
          modelSection,
          projectSection),
        h('div', { className: 'dsh-df-config-foot' },
          h('p', {
            className: `dsh-df-config-note${applyBlockedReason ? ' is-blocked' : ''}`,
            role: applyBlockedReason ? 'status' : undefined,
          }, applyBlockedReason || t('configAppliedHint')),
          h('div', { className: 'dsh-df-config-actions' },
            h(Button, { onClick: requestClose, disabled: busy !== '' }, t('exploreCancel')),
            h(Button, {
              onClick: apply,
              primary: true,
              disabled: applyDisabled,
            }, t('configApply'))))))
    }

    function missingView(row, side, t) {
      if (side.status === 'error') return t('pagesSideUnavailable')
      if (!row.changed && row.reason === 'not-discovered') {
        return t(side.status === 'partial' ? 'pagesCoverageLimited' : 'pagesNoRuleCandidate')
      }
      return t('pagesNoPair')
    }

    function viewPath(state, t) {
      if (state.entry || !state.pathSummary.length) return t('exploreEntryPath')
      return state.pathSummary.join(' → ')
    }

    function rowTitle(row, t) {
      return row.entry ? t('pagesEntry') : row.name || row.design?.name || row.app?.name
    }

    function ScreenImage({ state, sideName, fallback, onPreview, onFailure, t }) {
      const [broken, setBroken] = React.useState(false)
      const available = state?.screenshotUrl && !broken
      const title = `${sideName} · ${state?.name || ''}`
      const image = available ? h('img', {
        className: 'dsh-df-shot', src: state.screenshotUrl, alt: title, loading: 'lazy',
        onError: () => { setBroken(true); onFailure?.(state.screenshotUrl) },
      }) : h('span', { className: 'dsh-df-shot-blank' }, broken ? t('pagesNoShot')
        : state ? t('exploreScreenshotUnavailable') : fallback)
      if (!onPreview || !available) return image
      return h('button', {
        type: 'button', className: 'dsh-df-shot-button', onClick: onPreview,
        'aria-label': `${t('exploreScreenshotOpen')} · ${title}`, 'aria-haspopup': 'dialog',
      }, image)
    }

    function Screens({ row, sides, onPreview, onFailure, zoom = false, t }) {
      return h('div', { className: `dsh-df-shots${zoom ? ' is-zoom' : ''}` }, ['design', 'app'].map((key) => {
        const sideName = t(key === 'design' ? 'compareDesign' : 'compareApp')
        const state = row[key]
        const fallback = missingView(row, sides[key], t)
        return h('div', { key, className: 'dsh-df-shot-side' },
          h('div', { className: 'dsh-df-shot-name' }, sideName),
          h('div', { className: 'dsh-df-shot-viewport' }, h(ScreenImage, {
            key: state?.screenshotUrl || 'empty', sideName, fallback, state, onPreview, onFailure, t,
          })))
      }))
    }

    function PictureDialog({ row, sides, choosing, onClose, onConfirm, onFailure, t }) {
      const [app, setApp] = React.useState(row.app)
      const [zoom, setZoom] = React.useState(false)
      const selected = choosing && row.candidates?.some((item) => item.id === app?.id)
      return h(PairDialog, {
        title: rowTitle(row, t), wide: true, onClose,
        actions: h(React.Fragment, null,
          h(Button, { onClick: () => setZoom(!zoom), 'aria-pressed': zoom }, t(zoom ? 'pagesFit' : 'pagesZoom')),
          h(Button, { onClick: onClose }, t(choosing ? 'exploreCancel' : 'exploreScreenshotClose')),
          choosing ? h(Button, {
            primary: true, disabled: !selected, onClick: () => onConfirm(app.id),
          }, t('pagesConfirm')) : null),
      },
      h('div', { className: 'dsh-df-preview-scroll' }, h(Screens, { row: { ...row, app }, sides, zoom, onFailure, t })),
      choosing ? h(React.Fragment, null,
        h('p', { className: 'dsh-df-hint' }, t(row.candidates.length ? 'pagesCandidates' : 'pagesCandidatesNone')),
        h('div', { className: 'dsh-df-candidates' }, row.candidates.map((state) => h('label', {
          key: state.id, className: `dsh-df-candidate${app?.id === state.id ? ' is-current' : ''}`,
        }, h(ScreenImage, { state, sideName: t('compareApp'), onFailure, t }),
        h('span', { className: 'dsh-df-toggle' },
          h('input', { type: 'radio', name: 'dsh-df-candidate', checked: app?.id === state.id,
            onChange: () => { setZoom(false); setApp(state) } }),
          state.name, row.candidateAppIds.includes(state.id) ? h('span', { className: 'dsh-df-badge' },
            t(row.modelSuggestedAppId === state.id ? 'pagesModelSuggested' : 'pagesSuggested')) : null),
        h('span', { className: 'dsh-df-hint' }, viewPath(state, t)))))) : null)
    }

    function rowIssue(row, t) {
      if ([row.design, row.app].some((s) => s?.replayable === false && s.verificationStatus && s.verificationStatus !== 'failed')) return t('analysisCaptureMissing')
      if (row.design?.replayable === false || row.app?.replayable === false) return t('pagesUnreplayable')
      if (row.changed) return ''
      if (row.reason === 'entry-state-different') return t('pagesEntryDiff')
      if (row.reason === 'data-different') return t('pagesDataDiff')
      if (row.reason === 'ambiguous') return t('pagesAmbiguous')
      if (row.reason === 'uncertain') return t('pagesUncertain')
      return ''
    }

    function PairRow({ row, sides, checked, onSelect, onOpen, onChange, onFailure, t }) {
      const name = rowTitle(row, t)
      const issue = rowIssue(row, t)
      const canChange = !row.entry && canUseView(row.design) && sides.app.status !== 'error'
      return h('article', { className: `dsh-df-pair${checked ? ' is-checked' : ''}` },
        h('div', { className: 'dsh-df-pair-bar' },
          h('h3', null, name),
          !row.ready ? h('span', { className: 'dsh-df-badge is-new' }, t(row.review ? 'pagesReview' : 'pagesNoPair')) : null,
          issue ? h('span', { className: 'dsh-df-hint' }, issue) : null,
          !row.changed && row.app?.id && row.app.id === row.modelSuggestedAppId
            ? h('span', { className: 'dsh-df-badge' }, t('pagesModelSuggested')) : null,
          row.ready ? h('label', { className: 'dsh-df-toggle' },
            h('input', { type: 'checkbox', checked, 'aria-label': `${t('pagesPick')} · ${name}`,
              onChange: (event) => onSelect(event.target.checked) }), t('pagesPick')) : null,
          row.review ? h(Button, { onClick: () => onChange(row.app.id) }, t('pagesConfirm')) : null),
        h(Screens, { row, sides, onPreview: () => onOpen('preview'), onFailure, t }),
        h('div', { className: 'dsh-df-pair-footer' },
          h('details', { className: 'dsh-df-pair-details' },
            h('summary', null, t('pagesPaths')),
            h('p', null, t('compareDesign'), ' · ', row.design ? viewPath(row.design, t) : missingView(row, sides.design, t)),
            h('p', null, t('compareApp'), ' · ', row.app ? viewPath(row.app, t) : missingView(row, sides.app, t))),
          canChange && row.ready ? h('button', {
            type: 'button', className: 'dsh-df-link', onClick: () => onChange(null),
          }, t('pagesResetApp')) : null,
          canChange ? h('button', {
            type: 'button', className: 'dsh-df-link', onClick: () => onOpen('choose'), 'aria-haspopup': 'dialog',
          }, t(row.app ? 'pagesReplaceApp' : 'pagesChoose')) : null))
    }

    function liveTime(seconds) {
      return [Math.floor(seconds / 60), seconds % 60].map((part) => String(part).padStart(2, '0')).join(':')
    }

    function AnalysisClock({ startedAt, deadline, t }) {
      const [now, setNow] = React.useState(Date.now)
      React.useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 1000)
        return () => clearInterval(timer)
      }, [])
      const elapsed = Math.max(0, Math.floor((now - startedAt) / 1000))
      const remaining = Math.ceil((deadline - Date.now()) / 1000)
      return h('span', { className: 'dsh-df-live-row dsh-df-hint' },
        h(DetailIcon, { name: 'clock', size: 14 }),
        h('span', null, exploreText(t('liveElapsed'), { time: liveTime(elapsed) })),
        deadline ? h('span', null, remaining > 0
          ? exploreText(t('liveRemaining'), { time: liveTime(remaining) }) : t('liveTimeout')) : null)
    }

    function LiveMeter({ label, completed, total, active }) {
      const measured = total > 0 && Number.isInteger(completed)
      return h('div', {
        className: `dsh-df-analysis-meter${measured ? '' : ' is-busy'}`,
        role: 'progressbar', 'aria-label': label,
        ...(measured ? { 'aria-valuemin': 0, 'aria-valuemax': total, 'aria-valuenow': completed } : {}),
      }, h('span', { style: measured ? { width: `${100 * completed / total}%` } : undefined }),
      measured && active && completed < total ? h('span', { style: { width: `${100 / total}%` } }) : null)
    }

    function AnalysisSideHeader({ sideKey, status, t }) {
      const tone = status === 'running' ? 'brand' : analysisStatusTone(status)
      return h('div', { className: 'dsh-df-analysis-side-head' },
        h('span', { className: 'dsh-df-analysis-side-icon', 'aria-hidden': true },
          sideKey === 'design' ? h(DesignSourceIcon) : h(AppPageIcon)),
        h('h4', { className: 'dsh-df-analysis-side-title' }, t(sideKey === 'design' ? 'compareDesign' : 'compareApp')),
        h('span', { className: `dsh-df-analysis-status dsh-df-tone-${tone}` }, t(sideStatusKey(status))))
    }

    function LivePreview({ state, onClose, t }) {
      const [zoom, setZoom] = React.useState(false)
      const sideName = t(state.side === 'design' ? 'compareDesign' : 'compareApp')
      return h(PairDialog, {
        title: `${sideName} · ${state.name}`, wide: true, onClose,
        actions: h(React.Fragment, null,
          h(Button, { onClick: () => setZoom(!zoom), 'aria-pressed': zoom }, t(zoom ? 'pagesFit' : 'pagesZoom')),
          h(Button, { onClick: onClose }, t('exploreScreenshotClose'))),
      }, h('div', { className: `dsh-df-preview-scroll dsh-df-live-preview${zoom ? ' is-zoom' : ''}` },
        h(ScreenImage, { state, sideName, t })))
    }

    function LiveSide({ sideKey, progress, onPreview, t }) {
      const [expanded, setExpanded] = React.useState(false)
      const status = progress[sideKey]
      const name = t(sideKey === 'design' ? 'compareDesign' : 'compareApp')
      const { stage, label, probeCount, depth, completed, total, timedOut, error } = progress.activity?.[sideKey] || {}
      const states = progress.previews[sideKey]
      const stageKey = { open: 'liveOpen', capture: 'liveCapture', replay: 'liveReplay', click: 'liveClick', layerEnd: 'liveLayerEnd', save: 'liveSave' }[stage]
      const action = [t(stageKey || (progress.phase === 'prepare' ? 'livePrepare' : 'liveLaunch')), label].filter(Boolean).join(' · ')
      const layer = total > 0 ? exploreText(t('liveLayer'), { depth, done: completed, total }) : ''
      const count = progress[`${sideKey}Count`] ?? states.length
      return h('section', { className: `dsh-df-analysis-side is-${sideKey}`, 'aria-label': name },
        h(AnalysisSideHeader, { sideKey, status, t }),
        status === 'running' ? h('div', { className: 'dsh-df-live-activity' },
          h('div', { className: 'dsh-df-live-row' },
            h('span', { className: 'dsh-df-live-ellipsis', title: action }, action),
            layer ? h('span', { className: 'dsh-df-hint' }, layer) : null),
          h(LiveMeter, { label: `${name} · ${layer || action}`, completed, total, active: stage !== 'layerEnd' })) : null,
        error ? h('div', { className: 'dsh-df-analysis-side-error', role: 'alert' }, h('p', null, error)) : null,
        timedOut ? h('span', { className: 'dsh-df-hint' }, t('liveTimeout')) : null,
        status !== 'error' ? h('div', { className: 'dsh-df-live-row' },
          h('span', { role: 'status', 'aria-label': name }, exploreText(t('pagesSideCount'), { count })),
          probeCount > 0 ? h('span', { className: 'dsh-df-hint' }, exploreText(t('liveAttempts'), { count: probeCount })) : null,
          states.length > 3 ? h('button', {
            type: 'button', className: 'dsh-df-link', 'aria-expanded': expanded,
            'aria-label': `${t(expanded ? 'liveRecent' : 'liveAll')} · ${name}`,
            onClick: () => setExpanded((value) => !value),
          }, t(expanded ? 'liveRecent' : 'liveAll')) : null) : null,
        states.length ? h('ul', { className: 'dsh-df-live-gallery', 'aria-label': t('analysisStatesTitle') },
          (expanded ? states : states.slice(-3)).map((state) => h('li', { key: state.id, title: state.name },
            h(StateThumb, { state, onPreview: () => onPreview(state),
              openLabel: `${t('exploreScreenshotOpen')} · ${name} · ${state.name}` }),
            h('span', { className: 'dsh-df-live-ellipsis' }, state.name)))) : null)
    }

    function AnalysisProgress({ progress, t, onFocus, onPreview }) {
      const pairing = progress.phase === 'pair' || progress.phase === 'model'
      const title = progress.phase === 'model' ? exploreText(t('liveModel'), { count: progress.count })
        : t(pairing ? 'pagesPairing' : progress.finishing ? 'pagesFinishing'
          : progress.phase === 'prepare' ? 'livePrepare' : 'pagesProgress')
      return h('div', { className: 'dsh-df-analysis-progress', onFocus },
        h('div', { className: 'dsh-df-live-row' },
          h('strong', { role: 'status' }, title),
          h(AnalysisClock, { startedAt: progress.startedAt, deadline: progress.deadline, t })),
        pairing ? h(LiveMeter, { label: title }) : null,
        h('div', { className: 'dsh-df-live-sides' }, ['design', 'app'].map((sideKey) =>
          h(LiveSide, { key: sideKey, sideKey, progress, onPreview, t }))))
    }

    function DetailIcon({ name, size = 16 }) {
      const common = {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.7,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
        focusable: false,
      }
      switch (name) {
        case 'report':
          return h('svg', common, h('path', { d: 'M4.5 19.5v-6M9.8 19.5V7.5M15.1 19.5v-4M20.4 19.5V4.5' }))
        case 'close':
          return h('svg', common, h('path', { d: 'M6 6l12 12M18 6 6 18' }))
        case 'refresh':
          return h('svg', common, h('path', { d: 'M20 5v5h-5M20 10a8.2 8.2 0 1 0-.4 5' }))
        case 'chevron':
          return h('svg', common, h('path', { d: 'm9 6 6 6-6 6' }))
        case 'check':
          return h('svg', common,
            h('circle', { cx: 12, cy: 12, r: 8.5 }),
            h('path', { d: 'm8.2 12.2 2.5 2.5 5.1-5.2' }))
        case 'alert':
          return h('svg', common,
            h('path', { d: 'M12 4.2 21 19.5H3L12 4.2Z' }),
            h('path', { d: 'M12 9.4v4.4' }),
            h('circle', { cx: 12, cy: 16.8, r: 0.8, fill: 'currentColor', stroke: 'none' }))
        case 'error':
          return h('svg', common,
            h('circle', { cx: 12, cy: 12, r: 8.5 }),
            h('path', { d: 'm9.2 9.2 5.6 5.6M14.8 9.2l-5.6 5.6' }))
        case 'layers':
          return h('svg', common,
            h('path', { d: 'm12 3.8 8.4 4.4-8.4 4.4L3.6 8.2 12 3.8Z' }),
            h('path', { d: 'm4.2 12 7.8 4.1 7.8-4.1' }),
            h('path', { d: 'm4.2 15.8 7.8 4.1 7.8-4.1' }))
        case 'link':
          return h('svg', common,
            h('path', { d: 'M10.2 13.8a4.2 4.2 0 0 0 5.9 0l2.4-2.4a4.2 4.2 0 0 0-5.9-5.9l-1.2 1.2' }),
            h('path', { d: 'M13.8 10.2a4.2 4.2 0 0 0-5.9 0l-2.4 2.4a4.2 4.2 0 0 0 5.9 5.9l1.2-1.2' }))
        case 'cursor':
          return h('svg', common, h('path', { d: 'm5.6 3.9 11.9 6.7-5 1.5-2.2 4.9L5.6 3.9Z' }))
        case 'clock':
          return h('svg', common,
            h('circle', { cx: 12, cy: 12, r: 8.5 }),
            h('path', { d: 'M12 7.2v5l3.2 1.9' }))
        case 'camera':
          return h('svg', common,
            h('path', { d: 'M4 8.6h3l1.4-2.1h7.2L17 8.6h3v9.6H4V8.6Z' }),
            h('circle', { cx: 12, cy: 13.2, r: 2.8 }))
        case 'sliders':
          return h('svg', common,
            h('path', { d: 'M4 7h9M17 7h3M4 17h3M11 17h9M4 12h4M12 12h8' }),
            h('circle', { cx: 15, cy: 7, r: 2 }),
            h('circle', { cx: 9, cy: 17, r: 2 }),
            h('circle', { cx: 10, cy: 12, r: 2 }))
        case 'route':
          return h('svg', common,
            h('circle', { cx: 5.5, cy: 18.5, r: 2 }),
            h('circle', { cx: 18.5, cy: 5.5, r: 2 }),
            h('path', { d: 'M7.5 18.5h4a3 3 0 0 0 3-3v-6a3 3 0 0 1 3-3h.9' }))
        case 'image':
          return h('svg', common,
            h('rect', { x: 3.5, y: 4.5, width: 17, height: 15, rx: 2 }),
            h('circle', { cx: 8.5, cy: 9.5, r: 1.4 }),
            h('path', { d: 'M4 17.5l4.8-4.8 3.4 3.4 2.6-2.6 4.9 4.9' }))
        case 'folder':
          return h('svg', common,
            h('path', { d: 'M3.5 7.2A1.7 1.7 0 0 1 5.2 5.5h4l1.8 2h7.8a1.7 1.7 0 0 1 1.7 1.7v7.6a1.7 1.7 0 0 1-1.7 1.7H5.2a1.7 1.7 0 0 1-1.7-1.7V7.2Z' }))
        case 'globe':
          return h('svg', common,
            h('circle', { cx: 12, cy: 12, r: 8.5 }),
            h('path', { d: 'M3.5 12h17' }),
            h('path', { d: 'M12 3.5a13.2 13.2 0 0 1 0 17M12 3.5a13.2 13.2 0 0 0 0 17' }))
        case 'sun':
          return h('svg', common,
            h('circle', { cx: 12, cy: 12, r: 3.8 }),
            h('path', { d: 'M12 3.3v2.2M12 18.5v2.2M3.3 12h2.2M18.5 12h2.2M5.8 5.8l1.6 1.6M16.6 16.6l1.6 1.6M18.2 5.8l-1.6 1.6M7.4 16.6l-1.6 1.6' }))
        case 'moon':
          return h('svg', common, h('path', { d: 'M19.5 14.3A8.2 8.2 0 0 1 9.7 4.5a8.5 8.5 0 1 0 9.8 9.8Z' }))
        case 'cpu':
          return h('svg', common,
            h('rect', { x: 7, y: 7, width: 10, height: 10, rx: 2.2 }),
            h('path', { d: 'M9.5 3.5v2.2M14.5 3.5v2.2M9.5 18.3v2.2M14.5 18.3v2.2M3.5 9.5h2.2M3.5 14.5h2.2M18.3 9.5h2.2M18.3 14.5h2.2' }))
        case 'shield':
          return h('svg', common,
            h('path', { d: 'M12 3.5 19 6v5.4c0 4.3-2.8 7.3-7 9.1-4.2-1.8-7-4.8-7-9.1V6l7-2.5Z' }),
            h('path', { d: 'm9 12 2.1 2.1 4-4.2' }))
        case 'terminal':
          return h('svg', common,
            h('rect', { x: 3.5, y: 5, width: 17, height: 14, rx: 2 }),
            h('path', { d: 'm7.2 9.5 2.7 2.5-2.7 2.5M12.5 15h4' }))
        case 'search':
          return h('svg', common,
            h('circle', { cx: 11, cy: 11, r: 6.8 }),
            h('path', { d: 'm16 16 4.2 4.2' }))
        case 'external':
          return h('svg', common,
            h('path', { d: 'M13.5 5.5h5v5M18.5 5.5 11 13' }),
            h('path', { d: 'M18.5 13.5v3.2a1.8 1.8 0 0 1-1.8 1.8H6.8A1.8 1.8 0 0 1 5 16.7V6.8A1.8 1.8 0 0 1 6.8 5h3.2' }))
        default:
          return null
      }
    }

    function StateThumb({ state, mini = false, onPreview, openLabel }) {
      const [broken, setBroken] = React.useState(false)
      const src = typeof state?.screenshotUrl === 'string' ? state.screenshotUrl : ''
      if (!src || broken) {
        return h('span', {
          className: `dsh-df-analysis-thumb${mini ? ' is-mini' : ''} is-empty`, 'aria-hidden': true,
        }, h(DetailIcon, { name: 'image', size: mini ? 14 : 18 }))
      }
      const image = h('img', {
        className: `dsh-df-analysis-thumb${mini ? ' is-mini' : ''}`,
        src, alt: '', 'aria-hidden': true, loading: 'lazy', onError: () => setBroken(true),
      })
      if (!onPreview) return image
      return h('button', {
        type: 'button', className: 'dsh-df-shot-button', onClick: onPreview,
        title: openLabel, 'aria-label': openLabel, 'aria-haspopup': 'dialog',
      }, image)
    }

    function sideStatusKey(status) {
      return {
        done: 'pagesSideDone', partial: 'pagesSidePartial',
        error: 'pagesSideError', running: 'pagesSideRunning',
      }[status] || 'pagesSideRunning'
    }

    function analysisStatusOf(analysis) {
      const statuses = ['design', 'app'].map((key) => analysis?.sides?.[key]?.status || 'error')
      const errors = statuses.filter((status) => status === 'error').length
      if (errors === 2) return 'error'
      if (errors > 0 || statuses.some((status) => status !== 'done')) return 'partial'
      return 'done'
    }

    function analysisStatusTone(status) {
      return status === 'done' ? 'success' : status === 'error' ? 'error' : 'warn'
    }

    function analysisStatusLabel(status, t) {
      return t(analysisStatusTone(status) === 'success' ? 'pagesSideDone'
        : analysisStatusTone(status) === 'error' ? 'pagesSideError' : 'pagesSidePartial')
    }

    function modelStatusKey(status) {
      return {
        done: 'pagesModelDone', 'no-candidates': 'pagesModelSkipped', 'no-suggestions': 'pagesModelAbstained',
        timeout: 'pagesModelTimeout', unavailable: 'pagesModelUnavailable', error: 'pagesModelFallback',
        off: 'analysisModelOff',
      }[status] || ''
    }

    function pairStatusKey(status) {
      return status === 'ready' ? 'analysisPairReady'
        : status === 'review' ? 'analysisPairReview' : 'analysisPairUnmatched'
    }

    function analysisPairCounts(rows) {
      const counts = { ready: 0, review: 0, unmatched: 0 }
      for (const row of Array.isArray(rows) ? rows : []) {
        if (row?.ready) counts.ready += 1
        else if (row?.review) counts.review += 1
        else counts.unmatched += 1
      }
      return counts
    }

    function analysisFindings(analysis, t) {
      const limits = plainObject(analysis?.limits) ? analysis.limits : {}
      const groups = new Map()
      const push = (sideKey, finding) => {
        const groupKey = [finding.code, finding.value || '', finding.detail || ''].join('|')
        const existing = groups.get(groupKey)
        if (existing) {
          if (sideKey && !existing.sides.includes(sideKey)) existing.sides.push(sideKey)
          return
        }
        groups.set(groupKey, { ...finding, key: groupKey, sides: sideKey ? [sideKey] : [] })
      }
      const timeSeconds = (ms) => (Number.isInteger(ms) && ms >= 0 ? ms / 1000 : null)
      for (const sideKey of ['design', 'app']) {
        const side = analysis?.sides?.[sideKey]
        if (!plainObject(side) || side.status === 'error') continue
        const sideLimits = plainObject(side.limits) ? side.limits : null
        const sideStats = plainObject(side.stats) ? side.stats : null
        const sideIssues = plainObject(side.issues) ? side.issues : null
        if (!sideLimits && !sideStats && !sideIssues) {
          for (const warning of Array.isArray(side.warnings) ? side.warnings : []) {
            if (typeof warning !== 'string' || warning === '') continue
            push(sideKey, {
              code: 'note', order: 250, tone: 'warn', icon: 'alert',
              title: t('analysisFindingNote'), detail: warning,
            })
          }
          continue
        }
        if (sideLimits) {
          if (sideLimits.finishedEarly) {
            push(sideKey, {
              code: 'early', order: 5, tone: 'warn', icon: 'clock',
              title: t('pagesFinish'), detail: t('pagesFinishedEarly'),
            })
          }
          if (sideLimits.reachedMaxDepth) {
            const value = Number.isInteger(sideLimits.maxDepth) ? sideLimits.maxDepth : limits.maxDepth
            push(sideKey, {
              code: 'depth', order: 10, tone: 'warn', icon: 'layers',
              title: t('analysisFindingDepth'), detail: t('analysisFindingDepthDetail'),
              value: Number.isInteger(value) ? exploreText(t('analysisLimitDepthValue'), { value }) : '',
            })
          }
          if (sideLimits.reachedMaxStates) {
            const value = Number.isInteger(sideLimits.maxStates) ? sideLimits.maxStates : limits.maxStates
            push(sideKey, {
              code: 'states', order: 20, tone: 'warn', icon: 'image',
              title: t('analysisFindingStates'), detail: t('analysisFindingStatesDetail'),
              value: Number.isInteger(value) ? exploreText(t('analysisLimitStatesValue'), { value }) : '',
            })
          }
          if (sideLimits.reachedActionLimit) {
            const value = Number.isInteger(sideLimits.maxActionsPerState)
              ? sideLimits.maxActionsPerState : limits.maxActionsPerState
            push(sideKey, {
              code: 'actions', order: 30, tone: 'warn', icon: 'cursor',
              title: t('analysisFindingActions'), detail: t('analysisFindingActionsDetail'),
              value: Number.isInteger(value) ? exploreText(t('analysisLimitActionsValue'), { value }) : '',
            })
          }
          if (sideLimits.reachedScanLimit) {
            const value = Number.isInteger(sideLimits.maxScanElements) ? sideLimits.maxScanElements : null
            push(sideKey, {
              code: 'scan', order: 35, tone: 'warn', icon: 'search',
              title: t('analysisFindingScan'), detail: t('analysisFindingScanDetail'),
              value: value === null ? '' : exploreText(t('analysisLimitScanValue'), { value }),
            })
          }
          if (sideLimits.reachedScrollLimit) {
            push(sideKey, {
              code: 'scroll', order: 36, tone: 'warn', icon: 'search',
              title: t('analysisScrollLimit'), detail: t('analysisScrollLimited'),
            })
          }
          if (sideLimits.timedOut) {
            const value = timeSeconds(Number.isInteger(sideLimits.maxDurationMs)
              ? sideLimits.maxDurationMs : limits.maxDurationMs)
            push(sideKey, {
              code: 'time', order: 40, tone: 'warn', icon: 'clock',
              title: t('analysisFindingTime'), detail: t('analysisFindingTimeDetail'),
              value: value === null ? '' : exploreText(t('analysisTimeValue'), { value }),
            })
          }
        }
        if (sideStats) {
          if (sideStats.scanFailureCount > 0) {
            push(sideKey, {
              code: 'scan-failed', order: 45, tone: 'warn', icon: 'search', title: t('analysisFindingNote'),
              detail: exploreText(t('analysisScanFailure'), { count: sideStats.scanFailureCount }),
            })
          }
          if (sideStats.scrollFailureCount > 0) {
            push(sideKey, {
              code: 'scroll-failed', order: 46, tone: 'warn', icon: 'search', title: t('analysisFindingNote'),
              detail: exploreText(t('analysisScrollFailure'), { count: sideStats.scrollFailureCount }),
            })
          }
          if (sideStats.policyBlockedRequestCount > 0) {
            push(sideKey, {
              code: 'policy', order: 81, tone: 'warn', icon: 'globe', title: t('analysisPolicyBlocked'),
              detail: exploreText(t('analysisPolicyDetail'), { count: sideStats.policyBlockedRequestCount }),
            })
          }
          if (sideStats.clickFailureCount > 0) {
            push(sideKey, {
              code: 'clicks', order: 50, tone: 'warn', icon: 'cursor',
              title: t('analysisFindingClicks'),
              detail: exploreText(t('analysisFindingClicksDetail'), { count: sideStats.clickFailureCount }),
            })
          }
          if (sideStats.pathReplayFailureCount > 0) {
            push(sideKey, {
              code: 'path-replay', order: 55, tone: 'warn', icon: 'route',
              title: t('analysisFindingPathReplay'),
              detail: exploreText(t('analysisFindingPathReplayDetail'), { count: sideStats.pathReplayFailureCount }),
            })
          }
        }
        if (Number.isInteger(side.loadErrorCount) && side.loadErrorCount > 0) {
          push(sideKey, {
            code: 'load-errors', order: 60, tone: 'error', icon: 'alert',
            title: t('analysisFindingLoadErrors'), detail: t('analysisFindingLoadErrorsDetail'),
          })
        }
        if (sideIssues) {
          const consoleErrors = Number.isInteger(sideIssues.consoleErrorCount) ? sideIssues.consoleErrorCount : 0
          const pageErrors = Number.isInteger(sideIssues.pageErrorCount) ? sideIssues.pageErrorCount : 0
          if (consoleErrors > 0 || pageErrors > 0) {
            push(sideKey, {
              code: 'page-errors', order: 70, tone: 'warn', icon: 'terminal',
              title: t('analysisFindingPageErrors'),
              detail: exploreText(t('analysisFindingPageErrorsDetail'), { console: consoleErrors, page: pageErrors }),
            })
          }
          const httpErrors = Number.isInteger(sideIssues.httpErrorCount) ? sideIssues.httpErrorCount : 0
          const requestFailures = Number.isInteger(sideIssues.requestFailureCount) ? sideIssues.requestFailureCount : 0
          if (httpErrors > 0 || requestFailures > 0) {
            push(sideKey, {
              code: 'network', order: 80, tone: 'warn', icon: 'globe',
              title: t('analysisFindingNetwork'),
              detail: exploreText(t('analysisFindingNetworkDetail'), { http: httpErrors, request: requestFailures }),
            })
          }
          const dialogs = Number.isInteger(sideIssues.dialogCount) ? sideIssues.dialogCount : 0
          if (dialogs > 0) {
            push(sideKey, {
              code: 'dialogs', order: 90, tone: 'warn', icon: 'alert',
              title: t('analysisFindingDialogs'),
              detail: exploreText(t('analysisFindingDialogsDetail'), { count: dialogs }),
            })
          }
          const popups = Number.isInteger(sideIssues.popupCount) ? sideIssues.popupCount : 0
          if (popups > 0) {
            push(sideKey, {
              code: 'popups', order: 92, tone: 'warn', icon: 'external',
              title: t('analysisFindingPopups'),
              detail: exploreText(t('analysisFindingPopupsDetail'), { count: popups }),
            })
          }
          const crashes = Number.isInteger(sideIssues.crashCount) ? sideIssues.crashCount : 0
          if (crashes > 0) {
            push(sideKey, {
              code: 'crashes', order: 94, tone: 'error', icon: 'error',
              title: t('analysisFindingCrashes'),
              detail: exploreText(t('analysisFindingCrashesDetail'), { count: crashes }),
            })
          }
        }
      }
      return Array.from(groups.values()).sort((left, right) => left.order - right.order)
    }

    function AnalysisTrigger({ analysis, onOpen, t }) {
      const status = analysisStatusOf(analysis)
      return h('button', {
        type: 'button', className: 'dsh-df-analysis-trigger', 'aria-haspopup': 'dialog', onClick: onOpen,
      },
      h('span', { className: 'dsh-df-analysis-trigger-icon', 'aria-hidden': true },
        h(DetailIcon, { name: 'report', size: 15 })),
      h('span', { className: 'dsh-df-analysis-trigger-label' }, t('pagesDetails')),
      h('span', { className: `dsh-df-analysis-status dsh-df-tone-${analysisStatusTone(status)}` },
        analysisStatusLabel(status, t)),
      h(DetailIcon, { name: 'chevron', size: 14 }))
    }

    function shortStopReason(side, t) {
      if (side.status === 'error') return t('pagesSideError')
      const reason = side.stats?.stopReason
      if (reason === 'queue-exhausted' && (side.status === 'partial' || side.stats.incompleteReasons?.length)) return t('analysisPartialShort')
      const label = {
        'queue-exhausted': 'analysisQueueShort', 'entry-only': 'analysisEntryShort', 'user-finish': 'analysisEarlyShort',
        'time-limit': 'analysisFindingTime', 'state-limit': 'analysisFindingStates', 'depth-limit': 'analysisFindingDepth',
        'action-limit': 'analysisFindingActions', 'scan-limit': 'analysisFindingScan', 'scroll-limit': 'analysisScrollLimit',
        incomplete: 'analysisPartialShort', cancelled: 'pagesCancelled', error: 'pagesSideError',
      }[reason]
      return label ? t(label) : t(sideStatusKey(side.status))
    }

    function AnalysisMetrics({ side, t }) {
      const scan = side.stats
      if (!scan) return null
      const reason = {
        'queue-exhausted': 'analysisQueueDone', 'entry-only': 'analysisEntryOnly', 'user-finish': 'pagesFinishedEarly',
        'time-limit': 'analysisFindingTimeDetail', 'state-limit': 'analysisFindingStatesDetail',
        'depth-limit': 'analysisFindingDepthDetail', 'action-limit': 'analysisFindingActionsDetail',
        'scan-limit': 'analysisFindingScanDetail', 'scroll-limit': 'analysisScrollLimited', incomplete: 'analysisIncomplete',
        cancelled: 'pagesCancelled', error: 'pagesSideError',
      }[scan.stopReason]
      const entryOnly = scan.stopReason === 'entry-only'
      const effects = scan.edgeEffects
      const seconds = (ms) => Number.isFinite(ms) ? (ms / 1000).toFixed(1) : '—'
      const count = (n) => Number.isInteger(n) && n >= 0 ? n : '—'
      const lines = []
      const details = []
      const gaps = { 'scan-failed': 'analysisScanLabel', 'scroll-failed': 'analysisScrollLabel', 'action-failed': 'analysisFindingClicks',
        'replay-failed': 'analysisFindingPathReplay', 'screenshot-failed': 'analysisCaptureLabel', 'load-error': 'analysisFindingLoadErrors',
        'pending-actions': 'analysisPendingLabel', 'verification-pending': 'analysisVerifyLabel' }
      const reasons = (scan.incompleteReasons || []).map((key) => gaps[key]).filter(Boolean).map((key) => t(key))
      if (reason) lines.push(h('div', { key: 'reason' }, h('strong', null, t('analysisStopReason')),
        reasons.length && scan.stopReason === 'queue-exhausted' ? t('analysisQueueShort') : t(reason)))
      if (reasons.length) lines.push(h('div', { key: 'gaps' }, exploreText(t('analysisGap'), { reasons: reasons.join(' · ') })))
      if (!entryOnly && Number.isInteger(scan.verifiedStateCount)) {
        lines.push(h('div', { key: 'replay' }, exploreText(t('analysisReplayTotals'), {
          verified: scan.verifiedStateCount, unknown: count(scan.unverifiedStateCount), failed: count(scan.failedVerificationCount),
        })))
        if (scan.unverifiedStateCount) lines.push(h('div', { key: 'unverified' }, t('analysisReplayHint')))
      }
      if (plainObject(effects) && side.probeCount > 0) {
        const found = (effects.state || 0) + (effects.overlay || 0) + (effects.navigate || 0)
        const failed = (effects.failed || 0) + (effects['replay-failed'] || 0)
        const other = side.probeCount - found - failed - (effects.revisit || 0) - (effects.data || 0) - (effects.noop || 0)
        lines.push(h('div', { key: 'outcomes' }, exploreText(t('analysisOutcomes'), {
          found, failed, revisit: effects.revisit || 0, data: effects.data || 0, noop: effects.noop || 0,
        })))
        if (other > 0) lines.push(h('div', { key: 'other' }, exploreText(t('analysisOtherOutcomes'), { count: other })))
        if (side.elapsedMs > 0) details.push(exploreText(t('analysisEfficiency'), { rate: (60000 * found / side.elapsedMs).toFixed(2) }))
      }
      if (!entryOnly && (Number.isInteger(scan.pendingActionCount) || side.limits?.unexpandedStateCount > 0)) {
        lines.push(h('div', { key: 'remaining' }, exploreText(t('analysisRemaining'), {
          pending: count(scan.pendingActionCount), views: count(side.limits?.unexpandedStateCount),
        })))
      }
      if (!entryOnly && Number.isInteger(scan.scrollStops)) details.push(exploreText(t('analysisScrollDetail'), {
        stops: scan.scrollStops, added: count(scan.revealedByScroll),
      }))
      if (!entryOnly && Number.isInteger(scan.skippedEquivalent)) details.push(effects
        ? exploreText(t('analysisActionFilter'), { blocked: count(scan.blockedCandidateCount), skipped: scan.skippedEquivalent })
        : exploreText(t('analysisProbeDetail'), { revisits: count(scan.revisitCount), skipped: scan.skippedEquivalent }))
      if (!entryOnly && Number.isFinite(scan.lastDiscoveryMs) && Number.isFinite(side.elapsedMs)) {
        details.push(exploreText(t('analysisLastDiscovery'), {
          last: seconds(scan.lastDiscoveryMs), tail: seconds(Math.max(0, side.elapsedMs - scan.lastDiscoveryMs)),
        }))
      }
      if (plainObject(scan.phaseMs)) {
        const phases = ['open', 'settle', 'replay', 'verify', 'action', 'capture', 'scan', 'screenshot', 'scroll']
        details.push(t('analysisPhaseTime'), exploreText(t('analysisPhases'),
          Object.fromEntries(phases.map((key) => [key, seconds(scan.phaseMs[key])]))))
      }
      if (!lines.length && !details.length) return null
      return h('div', { className: 'dsh-df-analysis-scan' }, lines,
        details.length ? h('details', { className: 'dsh-df-analysis-raw' },
          h('summary', null, t('analysisMoreMetrics')),
          details.map((line, index) => h('div', { key: index }, line))) : null)
    }

    function AnalysisSideCard({ sideKey, side, limits, t }) {
      const safeSide = plainObject(side) ? side : { status: 'error', states: [], warnings: [] }
      const states = Array.isArray(safeSide.states) ? safeSide.states : []
      const status = safeSide.status || 'error'
      const sideName = t(sideKey === 'design' ? 'compareDesign' : 'compareApp')
      const stateMax = Number.isInteger(limits?.maxStates) ? limits.maxStates : null
      const timeMax = Number.isInteger(limits?.maxDurationMs) ? limits.maxDurationMs : null
      const elapsed = Number.isFinite(safeSide.elapsedMs) ? safeSide.elapsedMs : null
      const probes = Number.isInteger(safeSide.probeCount) ? safeSide.probeCount : null
      const transitions = Number.isInteger(safeSide.stats?.transitionCount) ? safeSide.stats.transitionCount : null
      const header = h(AnalysisSideHeader, { sideKey, status, t })
      if (status === 'error') {
        return h('div', { className: `dsh-df-analysis-side is-${sideKey}` },
          header,
          h('div', { className: 'dsh-df-analysis-side-error' },
            h('span', { className: 'dsh-df-analysis-side-error-icon' },
              h(DetailIcon, { name: 'error', size: 16 })),
            h('p', null, safeSide.error || t('pagesSideError'))))
      }
      const stat = (key, icon, label, value, unit, sub, warn) => h('div', {
        key, className: `dsh-df-analysis-side-stat${warn ? ' is-warn' : ''}`,
      },
      h('span', { className: 'dsh-df-analysis-side-stat-label' },
        h(DetailIcon, { name: icon, size: 12 }), label),
      h('span', { className: 'dsh-df-analysis-side-stat-value' },
        value,
        unit ? h('span', { className: 'dsh-df-analysis-side-stat-unit' }, unit) : null),
      sub ? h('span', { className: 'dsh-df-analysis-side-stat-sub' }, sub) : null)
      const stats = h('div', { className: 'dsh-df-analysis-side-stats' },
        stat('states', 'image', t('analysisUsageStates'), String(states.length), null,
          stateMax ? exploreText(t('analysisUsageLimit'), { value: stateMax }) : null,
          safeSide.limits?.reachedMaxStates === true),
        stat('attempts', 'cursor', t('analysisUsageAttempts'), probes === null ? '—' : String(probes), null,
          transitions === null ? null : exploreText(t('analysisUsageTransitions'), { count: transitions })),
        stat('time', 'clock', t('analysisUsageTime'),
          elapsed === null ? '—' : (elapsed / 1000).toFixed(1),
          elapsed === null ? null : t('analysisUnitSeconds'),
          timeMax ? exploreText(t('analysisUsageLimit'), {
            value: exploreText(t('analysisTimeValue'), { value: timeMax / 1000 }),
          }) : null,
          safeSide.limits?.timedOut === true))
      const rawWarnings = Array.isArray(safeSide.warnings)
        ? safeSide.warnings.filter((warning) => typeof warning === 'string' && warning !== '') : []
      return h('div', { className: `dsh-df-analysis-side is-${sideKey}` },
        header,
        stats,
        h(AnalysisMetrics, { side: safeSide, t }),
        h('div', { className: 'dsh-df-analysis-states-head' },
          h('span', { className: 'dsh-df-analysis-states-title' }, t('analysisStatesTitle'))),
        states.length === 0
          ? h('div', { className: 'dsh-df-analysis-empty' },
            h(DetailIcon, { name: 'image', size: 16 }),
            h('span', null, t('analysisNoStates')))
          : h('ul', { className: 'dsh-df-analysis-states' }, states.map((state, index) => {
            const tags = []
            if (state.entry) tags.push({ key: 'entry', className: 'is-entry', label: t('analysisStateEntryTag') })
            if (state.isOverlay) tags.push({ key: 'overlay', className: '', label: t('analysisStateOverlayTag') })
            if (Number.isInteger(state.depth) && state.depth > 0) {
              tags.push({
                key: 'depth', className: '',
                label: exploreText(t('analysisStateDepth'), { depth: state.depth }),
              })
            }
            if (state.replayable === false) {
              tags.push({ key: 'unreplayable', className: 'is-warn', label: t(state.verificationStatus === 'failed' ? 'analysisStateUnreplayable' : 'analysisUnavailable') })
            }
            if (state.verificationStatus === 'verified') {
              tags.push({ key: 'verified', className: '', label: t('analysisStateVerified') })
            } else if (state.verificationStatus === 'unverified') {
              tags.push({ key: 'unverified', className: '', label: t('analysisStateUnverified') })
            }
            const path = Array.isArray(state.pathSummary) ? viewPath(state, t) : t('exploreEntryPath')
            return h('li', { key: `${state.id || 'state'}-${index}`, className: 'dsh-df-analysis-state' },
              h(StateThumb, { state }),
              h('div', { className: 'dsh-df-analysis-state-main' },
                h('div', { className: 'dsh-df-analysis-state-top' },
                  h('span', { className: 'dsh-df-analysis-state-id' }, String(state.id || '')),
                  h('span', { className: 'dsh-df-analysis-state-name', title: state.name || '' },
                    state.name || ''),
                  tags.length ? h('span', { className: 'dsh-df-analysis-tags' }, tags.map((tag) =>
                    h('span', { key: tag.key, className: `dsh-df-analysis-tag${tag.className ? ` ${tag.className}` : ''}` },
                      tag.label))) : null),
                h('p', { className: 'dsh-df-analysis-state-path', title: path },
                  h(DetailIcon, { name: 'route', size: 12 }),
                  h('span', null, path))))
          })),
        rawWarnings.length ? h('details', { className: 'dsh-df-analysis-raw' },
          h('summary', null, t('analysisRawNotes'), ` · ${rawWarnings.length}`),
          h('ul', null, rawWarnings.map((warning, index) =>
            h('li', { key: `${index}-${warning}` }, warning)))) : null)
    }

    function AnalysisDialog({ analysis, rows, onClose, t }) {
      const dialogRef = React.useRef(null)
      const bodyRef = React.useRef(null)
      const titleId = React.useId()
      const subtitleId = React.useId()
      React.useLayoutEffect(() => {
        const dialog = dialogRef.current
        if (!dialog) return undefined
        if (typeof dialog.showModal === 'function') {
          try {
            dialog.showModal()
          } catch {
            dialog.setAttribute('open', '')
          }
        } else {
          dialog.setAttribute('open', '')
        }
        bodyRef.current?.focus({ preventScroll: true })
        return () => {
          if (dialog.open) {
            if (typeof dialog.close === 'function') dialog.close()
            else dialog.removeAttribute('open')
          }
        }
      }, [])
      const rawSides = analysis.sides || {}
      const sides = {
        design: plainObject(rawSides.design) ? rawSides.design : { status: 'error', states: [], warnings: [] },
        app: plainObject(rawSides.app) ? rawSides.app : { status: 'error', states: [], warnings: [] },
      }
      const designStates = Array.isArray(sides.design.states) ? sides.design.states : []
      const appStates = Array.isArray(sides.app.states) ? sides.app.states : []
      const form = plainObject(analysis.form) ? analysis.form : null
      const limits = plainObject(analysis.limits) ? analysis.limits : {}
      const pairs = Array.isArray(rows) ? rows : []
      const pairCounts = analysisPairCounts(pairs)
      const status = analysisStatusOf(analysis)
      const statusTone = analysisStatusTone(status)
      const findings = analysisFindings(analysis, t)
      const textOrDash = (value) => (typeof value === 'string' && value !== '' ? value : '—')
      const captureSummaryText = form ? captureSummary(form, t) : ''
      const subtitle = [t('analysisDialogSubtitle'), captureSummaryText].filter(Boolean).join(' · ')
      const sideList = ['design', 'app']
      const sideErrors = sideList.some((key) => sides[key].status === 'error')
      const verdict = status === 'error'
        ? { icon: 'error', title: t('analysisVerdictErrorTitle'), text: t('analysisVerdictErrorText') }
        : sideErrors
          ? { icon: 'alert', title: t('analysisVerdictOneSideErrorTitle'), text: t('analysisVerdictOneSideErrorText') }
          : status === 'partial'
            ? { icon: 'alert', title: t('analysisVerdictPartialTitle'), text: t('pagesPartialHint') }
            : { icon: 'check', title: t('analysisVerdictDoneTitle'), text: t('analysisVerdictDoneText') }
      const designProbe = Number.isInteger(sides.design.probeCount) ? sides.design.probeCount : null
      const appProbe = Number.isInteger(sides.app.probeCount) ? sides.app.probeCount : null
      const probeValues = [designProbe, appProbe].filter((value) => value !== null)
      const probeTotal = probeValues.length ? probeValues.reduce((total, value) => total + value, 0) : null
      const probeSub = exploreText(t('analysisKpiSidesSub'), {
        design: designProbe === null ? '—' : designProbe,
        app: appProbe === null ? '—' : appProbe,
      })
      const designElapsed = Number.isFinite(sides.design.elapsedMs) ? sides.design.elapsedMs : null
      const appElapsed = Number.isFinite(sides.app.elapsedMs) ? sides.app.elapsedMs : null
      const elapsedValues = [designElapsed, appElapsed].filter((value) => value !== null)
      const maxElapsed = elapsedValues.length ? Math.max(...elapsedValues) : null
      const timeSub = exploreText(t('analysisKpiSidesSub'), {
        design: designElapsed === null ? '—' : (designElapsed / 1000).toFixed(1),
        app: appElapsed === null ? '—' : (appElapsed / 1000).toFixed(1),
      })
      const designIssues = plainObject(sides.design.issues) ? sides.design.issues : null
      const appIssues = plainObject(sides.app.issues) ? sides.app.issues : null
      const issueSources = [designIssues, appIssues].filter(Boolean)
      const issueTotals = issueSources.length
        ? {
          console: issueSources.reduce((total, issues) => total
            + (Number.isInteger(issues.consoleErrorCount) ? issues.consoleErrorCount : 0), 0),
          page: issueSources.reduce((total, issues) => total
            + (Number.isInteger(issues.pageErrorCount) ? issues.pageErrorCount : 0), 0),
        }
        : null
      const errorTotal = issueTotals ? issueTotals.console + issueTotals.page : null
      const timedOut = sides.design.limits?.timedOut === true || sides.app.limits?.timedOut === true
      const designStateCount = sides.design.status === 'error' ? '—' : designStates.length
      const appStateCount = sides.app.status === 'error' ? '—' : appStates.length
      const bothStateError = sides.design.status === 'error' && sides.app.status === 'error'
      const kpis = [
        {
          key: 'states', icon: 'image', tone: 'brand', label: t('analysisKpiStates'),
          value: bothStateError ? '—' : String(designStates.length + appStates.length),
          sub: exploreText(t('analysisKpiSidesSub'), { design: designStateCount, app: appStateCount }),
        },
        {
          key: 'pairs', icon: 'link',
          tone: pairCounts.ready > 0 ? 'success' : pairCounts.review > 0 ? 'warn' : 'neutral',
          label: t('analysisKpiPairs'),
          value: String(pairCounts.ready),
          sub: exploreText(t('analysisKpiPairsSub'), { total: pairs.length, review: pairCounts.review }),
        },
        {
          key: 'probes', icon: 'cursor', tone: 'brand', label: t('analysisKpiProbes'),
          value: probeTotal === null ? '—' : String(probeTotal), sub: probeSub,
        },
        {
          key: 'time', icon: 'clock', tone: timedOut ? 'warn' : 'brand', label: t('analysisKpiTime'),
          value: maxElapsed === null ? '—' : exploreText(t('analysisTimeValue'), {
            value: (maxElapsed / 1000).toFixed(1),
          }),
          sub: timeSub,
        },
        {
          key: 'errors', icon: 'terminal', tone: errorTotal > 0 ? 'error' : 'neutral', label: t('analysisKpiErrors'),
          value: errorTotal === null ? '—' : String(errorTotal),
          sub: issueTotals ? exploreText(t('analysisKpiErrorsSub'), {
            console: issueTotals.console, page: issueTotals.page,
          }) : '—',
        },
      ]
      const sectionHead = (icon, title, aside = null) => h('div', { className: 'dsh-df-analysis-section-head' },
        h('span', { className: 'dsh-df-analysis-section-icon' },
          h(DetailIcon, { name: icon, size: 15 })),
        h('h3', { className: 'dsh-df-analysis-section-title' }, title),
        aside ? h('span', { className: 'dsh-df-analysis-section-aside' }, aside) : null)
      const summary = h('section', { className: `dsh-df-analysis-summary dsh-df-tone-${statusTone}` },
        h('div', { className: 'dsh-df-analysis-verdict' },
          h('span', { className: 'dsh-df-analysis-verdict-icon', 'aria-hidden': true },
            h(DetailIcon, { name: verdict.icon, size: 18 })),
          h('div', { className: 'dsh-df-analysis-verdict-main' },
            h('p', { className: 'dsh-df-analysis-verdict-title' }, verdict.title),
            h('p', { className: 'dsh-df-analysis-verdict-text' }, verdict.text))),
        h('div', { className: 'dsh-df-analysis-kpis' }, kpis.map((kpi) => h('div', {
          key: kpi.key, className: `dsh-df-analysis-kpi dsh-df-tone-${kpi.tone}`,
        },
        h('span', { className: 'dsh-df-analysis-kpi-head' },
          h('span', { className: 'dsh-df-analysis-kpi-icon' },
            h(DetailIcon, { name: kpi.icon, size: 14 })),
          kpi.label),
        h('strong', { className: 'dsh-df-analysis-kpi-value' }, kpi.value),
        h('span', { className: 'dsh-df-analysis-kpi-sub' }, kpi.sub)))))
      const findingsSection = findings.length === 0
        ? (status === 'done' ? h('section', { className: 'dsh-df-analysis-section' },
          sectionHead('report', t('analysisSectionFindings')),
          h('div', { className: 'dsh-df-analysis-clean dsh-df-tone-success' },
            h('span', { className: 'dsh-df-analysis-clean-icon' },
              h(DetailIcon, { name: 'check', size: 16 })),
            h('p', null, t('analysisNoFindings')))) : null)
        : h('section', { className: 'dsh-df-analysis-section' },
          sectionHead('report', t('analysisSectionFindings')),
          h('div', { className: 'dsh-df-analysis-findings' }, findings.map((finding) => h('div', {
            key: finding.key,
            className: `dsh-df-analysis-finding dsh-df-tone-${finding.tone}`,
          },
          h('span', { className: 'dsh-df-analysis-finding-icon', 'aria-hidden': true },
            h(DetailIcon, { name: finding.icon, size: 16 })),
          h('div', { className: 'dsh-df-analysis-finding-body' },
            h('div', { className: 'dsh-df-analysis-finding-head' },
              h('h4', { className: 'dsh-df-analysis-finding-title' }, finding.title),
              finding.value
                ? h('span', { className: 'dsh-df-analysis-finding-value' }, finding.value)
                : null),
            h('p', { className: 'dsh-df-analysis-finding-text' }, finding.detail),
            finding.sides.length
              ? h('div', { className: 'dsh-df-analysis-finding-sides' },
                finding.sides.map((sideKey) => h('span', {
                  key: sideKey, className: `dsh-df-analysis-finding-side is-${sideKey}`,
                }, t(sideKey === 'design' ? 'compareDesign' : 'compareApp'))))
              : null)))))
      const captureItems = form ? [
        {
          key: 'viewport', icon: 'camera', label: t('analysisViewport'),
          value: `${textOrDash(String(form.width ?? ''))} × ${textOrDash(String(form.height ?? ''))}`,
        },
        { key: 'locale', icon: 'globe', label: t('localeLabel'), value: textOrDash(form.locale) },
        {
          key: 'appearance', icon: form.colorScheme === 'dark' ? 'moon' : 'sun',
          label: t('colorSchemeLabel'), value: t(form.colorScheme === 'dark' ? 'darkLabel' : 'lightLabel'),
        },
      ] : []
      const limitItems = []
      if (Number.isInteger(limits.maxDepth)) {
        limitItems.push({
          key: 'depth', icon: 'layers', label: t('analysisLimitDepth'),
          value: exploreText(t('analysisLimitDepthValue'), { value: limits.maxDepth }),
        })
      }
      if (Number.isInteger(limits.maxActionsPerState)) {
        limitItems.push({
          key: 'actions', icon: 'cursor', label: t('analysisLimitActions'),
          value: exploreText(t('analysisLimitActionsValue'), { value: limits.maxActionsPerState }),
        })
      }
      if (Number.isInteger(limits.maxStates)) {
        limitItems.push({
          key: 'states', icon: 'image', label: t('analysisLimitStates'),
          value: exploreText(t('analysisLimitStatesValue'), { value: limits.maxStates }),
        })
      }
      if (Number.isInteger(limits.maxDurationMs)) {
        limitItems.push({
          key: 'time', icon: 'clock', label: t('analysisLimitTime'),
          value: exploreText(t('analysisTimeValue'), {
            value: limits.maxDurationMs / 1000,
          }),
        })
      }
      const factList = (items) => h('div', { className: 'dsh-df-analysis-fact-list' },
        items.map((item) => h('div', { key: item.key, className: 'dsh-df-analysis-fact' },
          h('span', { className: 'dsh-df-analysis-fact-label' },
            h(DetailIcon, { name: item.icon, size: 12 }), item.label),
          h('strong', { className: 'dsh-df-analysis-fact-value' }, item.value))))
      const factCard = (key, icon, title, content) => h('div', {
        key, className: 'dsh-df-analysis-fact-card',
      },
      h('div', { className: 'dsh-df-analysis-fact-head' },
        h('span', { className: 'dsh-df-analysis-fact-icon' },
          h(DetailIcon, { name: icon, size: 15 })),
        h('h4', { className: 'dsh-df-analysis-fact-title' }, title)),
      content)
      const entriesCard = factCard('entries', 'link', t('analysisEntries'),
        h('div', null, sideList.map((key) => {
          const url = form ? textOrDash(key === 'design' ? form.designUrl : form.appUrl) : '—'
          return h('div', { key, className: 'dsh-df-analysis-entry' },
            h('span', { className: `dsh-df-analysis-entry-icon is-${key}`, 'aria-hidden': true },
              key === 'design' ? h(DesignSourceIcon) : h(AppPageIcon)),
            h('div', { className: 'dsh-df-analysis-entry-main' },
              h('span', { className: 'dsh-df-analysis-entry-label' },
                t(key === 'design' ? 'designLabel' : 'appLabel')),
              h('code', { className: 'dsh-df-analysis-entry-url', title: url }, url)))
        })))
      const modelKey = modelStatusKey(analysis.modelStatus) || 'analysisModelOff'
      const modelCard = factCard('model', 'cpu', t('analysisModelTitle'),
        h(React.Fragment, null,
          h('p', { className: 'dsh-df-analysis-model-text' }, t(modelKey)),
          analysis.modelSelection
            ? h('code', { className: 'dsh-df-analysis-model-code' },
              `${analysis.modelSelection.provider} / ${analysis.modelSelection.model}`)
            : null))
      const conditionsSection = h('section', { className: 'dsh-df-analysis-section' },
        sectionHead('sliders', t('analysisSectionConditions')),
        h('div', { className: 'dsh-df-analysis-facts' },
          form ? factCard('capture', 'camera', t('captureTitle'), factList(captureItems)) : null,
          limitItems.length ? factCard('limits', 'sliders', t('exploreRange'), factList(limitItems)) : null,
          entriesCard,
          modelCard))
      const sidesSection = h('section', { className: 'dsh-df-analysis-section' },
        sectionHead('layers', t('analysisSectionSides')),
        h('div', { className: 'dsh-df-analysis-sides' },
          sideList.map((key) => h(AnalysisSideCard, {
            key, sideKey: key, side: sides[key], limits, t,
          }))))
      const pairSegments = pairs.length === 0 ? [] : [
        { key: 'ready', count: pairCounts.ready },
        { key: 'review', count: pairCounts.review },
        { key: 'unmatched', count: pairCounts.unmatched },
      ].filter((segment) => segment.count > 0).map((segment) => h('span', {
        key: segment.key,
        className: `dsh-df-analysis-pair-bar-seg is-${segment.key}`,
        style: { width: `${(segment.count / pairs.length) * 100}%` },
      }))
      const legend = [
        ['ready', 'analysisPairReady'],
        ['review', 'analysisPairReview'],
        ['unmatched', 'analysisPairUnmatched'],
      ].map(([key, labelKey]) => h('span', { key },
        h('i', { className: `dsh-df-analysis-pair-legend-dot is-${key}`, 'aria-hidden': true }),
        `${t(labelKey)} ${pairCounts[key]}`))
      const pairItems = pairs.map((row, index) => {
        const designState = row?.design || null
        const appState = row?.app || null
        const pairState = row?.ready ? 'ready' : row?.review ? 'review' : 'unmatched'
        const pairTone = pairState === 'ready' ? 'success' : pairState === 'review' ? 'warn' : 'neutral'
        const reason = rowIssue(row, t)
        const candidates = Array.isArray(row?.candidates) ? row.candidates.length : 0
        const showCandidates = candidates > 0 && pairState !== 'ready'
        const modelSuggested = Boolean(row?.modelSuggestedAppId)
          && !row?.changed && row?.app?.id === row.modelSuggestedAppId
        const meta = []
        if (row?.entry) meta.push(h('span', { key: 'entry', className: 'dsh-df-analysis-pair-tag' }, t('pagesEntry')))
        if (modelSuggested) {
          meta.push(h('span', { key: 'model', className: 'dsh-df-analysis-pair-tag' }, t('pagesModelSuggested')))
        }
        if (reason) meta.push(h('span', { key: 'reason' }, reason))
        if (showCandidates) {
          meta.push(h('span', { key: 'candidates' },
            exploreText(t('analysisCandidates'), { count: candidates,
              suggested: row.candidates.filter((item) => row.candidateAppIds?.includes(item.id)).length })))
        }
        return h('li', { key: row?.id || `pair-${index}`, className: 'dsh-df-analysis-pair' },
          h('div', { className: 'dsh-df-analysis-pair-main' },
            h('div', { className: 'dsh-df-analysis-pair-names' },
              h('div', { className: `dsh-df-analysis-pair-side is-design${designState ? '' : ' is-missing'}` },
                designState ? h(StateThumb, { state: designState, mini: true }) : null,
                h('span', {
                  className: 'dsh-df-analysis-pair-name', title: designState?.name || '',
                }, designState?.name || missingView(row, sides.design, t))),
              h('span', { className: 'dsh-df-analysis-pair-arrow', 'aria-hidden': true }, '→'),
              h('div', { className: `dsh-df-analysis-pair-side is-app${appState ? '' : ' is-missing'}` },
                appState ? h(StateThumb, { state: appState, mini: true }) : null,
                h('span', {
                  className: 'dsh-df-analysis-pair-name', title: appState?.name || '',
                }, appState?.name || missingView(row, sides.app, t)))),
            h('span', {
              className: `dsh-df-analysis-pair-status dsh-df-tone-${pairTone}`,
            }, t(pairStatusKey(pairState)))),
          meta.length ? h('div', { className: 'dsh-df-analysis-pair-meta' }, meta) : null)
      })
      const pairsSection = h('section', { className: 'dsh-df-analysis-section' },
        sectionHead('link', t('analysisSectionPairs'),
          pairs.length ? exploreText(t('analysisPairCount'), { count: pairs.length }) : null),
        pairs.length === 0
          ? h('div', { className: 'dsh-df-analysis-empty' },
            h(DetailIcon, { name: 'link', size: 16 }),
            h('span', null, t('analysisNoPairs')))
          : h(React.Fragment, null,
            h('div', { className: 'dsh-df-analysis-pair-summary' },
              h('div', { className: 'dsh-df-analysis-pair-bar', 'aria-hidden': true }, pairSegments),
              h('div', { className: 'dsh-df-analysis-pair-legend' }, legend)),
            h('ul', { className: 'dsh-df-analysis-pairs' }, pairItems)))
      const footer = h('footer', { className: 'dsh-df-analysis-foot' },
        h('p', { className: 'dsh-df-analysis-note' },
          h('span', { className: 'dsh-df-analysis-note-icon' },
            h(DetailIcon, { name: 'shield', size: 16 })),
          h('span', null, t('pagesDebugStored'))),
        h(Button, { onClick: onClose, primary: true }, t('analysisClose')))
      return h('dialog', {
        ref: dialogRef,
        className: 'dsh-df-analysis-dialog',
        'aria-labelledby': titleId,
        'aria-describedby': subtitleId,
        onCancel: (event) => { event.preventDefault(); onClose() },
        onClick: (event) => { if (event.target === event.currentTarget) onClose() },
      },
      h('div', { className: 'dsh-df-analysis-panel' },
        h('header', { className: 'dsh-df-analysis-head' },
          h('div', { className: 'dsh-df-analysis-head-main' },
            h('span', { className: 'dsh-df-analysis-head-icon', 'aria-hidden': true },
              h(DetailIcon, { name: 'report', size: 22 })),
            h('div', { className: 'dsh-df-analysis-head-copy' },
              h('p', { className: 'dsh-df-analysis-eyebrow' }, t('analysisEyebrow')),
              h('div', { className: 'dsh-df-analysis-title-row' },
                h('h2', { id: titleId, className: 'dsh-df-analysis-title' }, t('pagesDetails')),
                h('span', { className: `dsh-df-analysis-status dsh-df-tone-${statusTone}` },
                  analysisStatusLabel(status, t))),
              h('p', { id: subtitleId, className: 'dsh-df-analysis-sub' }, subtitle))),
          h('button', {
            type: 'button', className: 'dsh-df-analysis-close',
            'aria-label': t('analysisClose'), onClick: onClose,
          }, h(DetailIcon, { name: 'close', size: 16 }))),
        h('div', {
          ref: bodyRef, className: 'dsh-df-analysis-body',
          tabIndex: 0, role: 'region', 'aria-label': t('analysisBodyLabel'),
        },
          summary, findingsSection, sidesSection, pairsSection, conditionsSection),
        footer))
    }

    function BatchResults({ rows, reports, running, stopped, onView, t }) {
      const done = rows.filter((row) => reports[row.id]?.result).length
      const failed = rows.filter((row) => reports[row.id]?.error).length
      const count = rows.length
      const completed = done + failed
      return h(React.Fragment, null,
        h('p', { className: 'dsh-df-copy', role: 'status' }, running
          ? exploreText(t('batchRunning'), { current: Math.min(completed + 1, count), count })
          : stopped ? t('batchStopped') : completed === count ? exploreText(t('batchResult'), { done, failed }) : exploreText(t('batchIntro'), { count })),
        running ? h('progress', { className: 'dsh-df-progress', max: count, value: completed, 'aria-label': t('runningButton') }) : null,
        rows.map((row, index) => {
          const { result, error } = reports[row.id] || {}
          const comparing = running && index === completed
          return h('article', { key: row.id, className: 'dsh-df-pair' },
            h('div', { className: 'dsh-df-pair-bar' },
              h('h3', null, rowTitle(row, t)),
              result ? h(Button, { onClick: () => onView(result) }, t('viewReport'))
                : h('span', { className: 'dsh-df-hint' }, t(error ? 'runFailed' : comparing ? 'runningButton' : 'batchPending'))),
            error ? h('p', { className: 'dsh-df-run-status is-error' }, error) : null,
            result ? h('p', { className: 'dsh-df-hint' },
              `${t('resultDifference')} ${result.differencePercent}% · ${t('resultRegions')} ${result.regionCount} · ${t('resultStyleFindings')} ${result.styleFindingCount}`,
              result.warnings.length ? ` · ${t('resultWarnings')} ${result.warnings.length}` : '') : null)
        }))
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
          tip: t('helpWorkspace'),
          wide: true,
          t,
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
        step: 1,
        envPhase: 'checking',
        envReport: null,
        envError: '',
        runPhase: 'idle',
        reports: {},
        analysis: null,
        analysisProgress: null,
        analysisError: '',
        analysisExpired: false,
        overrides: {},
        selections: [],
        projectExploreLimits: null,
        exploreLimits: null,
        modelAssist: false,
        pairingModel: null,
      }
    }

    function normalizePanelState(saved) {
      const next = createEmptyPanelState()
      if (!plainObject(saved)) return next
      for (const key of ['projectRoot', 'loadedRoot', 'configPath', 'envError']) {
        if (typeof saved[key] === 'string') next[key] = saved[key]
      }
      if (typeof saved.useConfig === 'boolean') next.useConfig = saved.useConfig
      next.form = normalizeFormState(saved.form)
      next.savedForm = normalizeFormState(saved.savedForm)
      if (typeof saved.exists === 'boolean') next.exists = saved.exists
      if (saved.revision === null || typeof saved.revision === 'string') next.revision = saved.revision
      next.loadNotice = normalizeNoticeState(saved.loadNotice)
      if (saved.step === 1 || saved.step === 2 || saved.step === 3) next.step = saved.step
      if (EXPLORE_LIMIT_FIELDS.every((key) => Number.isInteger(saved.projectExploreLimits?.[key]))) {
        next.projectExploreLimits = saved.projectExploreLimits
      }
      // Older tabs kept inactive custom values even when inheriting defaults.
      // Never turn a previously passive tab into an automatic-click run.
      const legacyMode = saved.exploreMode ?? (!Object.hasOwn(saved, 'exploreLimits') ? saved.analysis?.mode : null)
      if (legacyMode === 'entry') {
        const base = next.useConfig && next.exists ? next.projectExploreLimits : null
        next.exploreLimits = { ...base, maxDepth: 0 }
      } else if (legacyMode !== 'common') {
        next.exploreLimits = storedExploreLimits(saved.exploreLimits)
          ?? (saved.exploreLimits?.maxDepth === 0 ? { maxDepth: 0 } : null)
          ?? (saved.exploreLimits === undefined || legacyMode === 'custom' ? storedExploreLimits(saved.analysis?.limits) : null)
      }
      if (typeof saved.modelAssist === 'boolean') next.modelAssist = saved.modelAssist
      else if (pairingModelOf(saved.analysis?.modelSelection) && saved.analysis?.modelStatus !== 'off') {
        next.modelAssist = true
      }
      const storedModel = pairingModelOf(saved.pairingModel)
      if (storedModel) next.pairingModel = storedModel
      else {
        const analysisModel = pairingModelOf(saved.analysis?.modelSelection)
        if (analysisModel) next.pairingModel = analysisModel
      }
      if (saved.envPhase === 'checking' || saved.envPhase === 'ready'
        || saved.envPhase === 'blocked' || saved.envPhase === 'error') {
        next.envPhase = saved.envPhase
      }
      if (plainObject(saved.envReport)) next.envReport = saved.envReport
      if (analysisIsValid(saved.analysis) && plainObject(saved.analysis.form)
        && EXPLORE_LIMIT_FIELDS.every((key) => Number.isInteger(saved.analysis.limits?.[key]))
        && sameForm(next.form, saved.analysis.form) && saved.analysis.root === (next.useConfig ? next.projectRoot.trim() : '')) {
        next.analysis = saved.analysis
        next.analysisExpired = saved.analysisExpired === true
        next.overrides = plainObject(saved.overrides) ? saved.overrides : {}
        const restored = buildRows(next.analysis, next.overrides)
        for (const row of restored) {
          if (!row.ready || !Array.isArray(saved.selections) || !saved.selections.includes(row.id)) continue
          next.selections.push(row.id)
          const report = saved.reports?.[row.id]
          if (checkResultIsValid(report?.result) || typeof report?.error === 'string') next.reports[row.id] = report
        }
        if (next.selections.length && next.selections.every((id) => Object.hasOwn(next.reports, id))) next.runPhase = 'done'
      }
      if (next.step === 3 && (!next.selections.length || next.analysisExpired)) next.step = 2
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
        setState(updater, persist = true) {
          const next = typeof updater === 'function' ? updater(state) : updater
          if (next === state) return
          state = next
          try {
            if (persist) window.sessionStorage.setItem(
              PANEL_SESSION_KEY,
              JSON.stringify({ version: PANEL_SESSION_VERSION, state: { ...state, analysisProgress: null } }),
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
    // Survives sidebar navigation just like panelStore. Never serialize a controller.
    let activeAnalysis = null
    let activeBatch = null

    function usePanelState(key) {
      const getSnapshot = React.useCallback(() => panelStore.getState()[key], [key])
      const value = React.useSyncExternalStore(panelStore.subscribe, getSnapshot)
      const setValue = React.useCallback((updater) => {
        panelStore.setState((current) => {
          const nextValue = typeof updater === 'function' ? updater(current[key]) : updater
          if (Object.is(nextValue, current[key])) return current
          return { ...current, [key]: nextValue }
        }, key !== 'analysisProgress')
      }, [key])
      return [value, setValue]
    }

    function DesignFidelityPage(props) {
      const t = typeof props.t === 'function' ? props.t : (key) => key
      const pickDirectory = props.pickDirectory
      const workspaceHook = typeof props.useWorkspaces === 'function' ? props.useWorkspaces : null
      const [projectRoot, setProjectRoot] = usePanelState('projectRoot')
      const [useConfig, setUseConfig] = usePanelState('useConfig')
      const [loadedRoot, setLoadedRoot] = usePanelState('loadedRoot')
      const [form, setForm] = usePanelState('form')
      const [savedForm, setSavedForm] = usePanelState('savedForm')
      const [configPath, setConfigPath] = usePanelState('configPath')
      const [exists, setExists] = usePanelState('exists')
      const [revision, setRevision] = usePanelState('revision')
      const [busy, setBusy] = React.useState('')
      const [loadNotice, setLoadNotice] = usePanelState('loadNotice')
      const requestSequence = React.useRef(0)
      const firstPanelMount = React.useRef(!panelStore.booted).current
      const [envPhase, setEnvPhase] = usePanelState('envPhase')
      const [envReport, setEnvReport] = usePanelState('envReport')
      const [envError, setEnvError] = usePanelState('envError')
      const [envGateOpen, setEnvGateOpen] = React.useState(firstPanelMount)
      const envSequence = React.useRef(0)
      const envStarted = React.useRef(false)
      const [step, setStep] = usePanelState('step')
      const [runPhase, setRunPhase] = usePanelState('runPhase')
      const [reports, setReports] = usePanelState('reports')
      const [analysis, setAnalysis] = usePanelState('analysis')
      const [analysisProgress, setAnalysisProgress] = usePanelState('analysisProgress')
      const [analysisError, setAnalysisError] = usePanelState('analysisError')
      const [analysisExpired, setAnalysisExpired] = usePanelState('analysisExpired')
      const [overrides, setOverrides] = usePanelState('overrides')
      const [selections, setSelections] = usePanelState('selections')
      const [exploreLimits, setExploreLimits] = usePanelState('exploreLimits')
      const [modelAssist, setModelAssist] = usePanelState('modelAssist')
      const [pairingModel, setPairingModel] = usePanelState('pairingModel')
      const [report, setReport] = React.useState(null)
      const [modal, setModal] = React.useState(null)
      const [analysisOpen, setAnalysisOpen] = React.useState(false)
      const [configOpen, setConfigOpen] = React.useState(false)
      const [projectExploreLimits, setProjectExploreLimits] = usePanelState('projectExploreLimits')
      const [exploreLimitSpec, setExploreLimitSpec] = React.useState(null)
      const [exploreLimitReadError, setExploreLimitReadError] = React.useState(false)
      const [exploreLimitRetry, setExploreLimitRetry] = React.useState(0)
      const [toasts, setToasts] = React.useState([])
      const toastSequence = React.useRef(0)
      const pageRef = React.useRef(null)
      const previousStep = React.useRef(1)

      const resetRun = () => {
        setRunPhase('idle')
        setReports({})
        setReport(null)
      }

      const resetExplore = () => {
        setAnalysis(null)
        setAnalysisError('')
        setAnalysisExpired(false)
        setSelections([])
        setOverrides({})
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
        setLoadNotice(null)
        try {
          const payload = await requestConfig('GET', root)
          if (requestSequence.current !== sequence) return
          const nextForm = formFromConfig(payload.config)
          setProjectRoot(payload.projectRoot)
          setLoadedRoot(payload.projectRoot)
          setConfigPath(payload.configPath)
          setExists(Boolean(payload.exists))
          setRevision(payload.revision ?? null)
          setForm(nextForm)
          setSavedForm(nextForm)
          setProjectExploreLimits(payload.config.explore ?? null)
          if (payload.projectRoot !== loadedRoot || !sameForm(nextForm, form)) resetExplore()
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
          const dialogOpen = document.querySelector('dialog[open]') !== null
          if (!dialogOpen && title && typeof title.focus === 'function') {
            title.focus({ preventScroll: true })
          }
        }
        previousStep.current = step
      }, [step])

      React.useEffect(() => {
        if (exploreLimitSpec) return undefined
        const controller = new AbortController()
        setExploreLimitReadError(false)
        readLimitSpec(controller.signal).then((payload) => {
          if (controller.signal.aborted) return
          if (!isExploreLimitSpec(payload?.limits)) throw new Error('Invalid exploration limits')
          setExploreLimitSpec(payload.limits)
        }).catch(() => {
          if (!controller.signal.aborted) setExploreLimitReadError(true)
        })
        return () => controller.abort()
      }, [exploreLimitRetry, exploreLimitSpec])

      const rootFilled = projectRoot.trim() !== ''
      const configActive = useConfig && rootFilled
      const isLoaded = configActive && loadedRoot !== '' && projectRoot.trim() === loadedRoot
      const fieldsDisabled = busy !== '' || (configActive && !isLoaded)
      const pathMismatch = configActive && loadedRoot !== '' && projectRoot.trim() !== loadedRoot
      const appliedScope = resolveExploreLimits(exploreLimits ?? (isLoaded && exists ? projectExploreLimits : null), exploreLimitSpec)
      const appliedModelActive = modelAssist && Boolean(appliedScope) && !capturesEntryOnly(appliedScope)
      const appliedPairingModel = appliedModelActive ? pairingModelOf(pairingModel) : null
      const appliedModelReady = !appliedModelActive || Boolean(appliedPairingModel)
      const fileScopeDirty = Boolean(isLoaded && appliedScope && projectExploreLimits
        && EXPLORE_LIMIT_FIELDS.some((key) => appliedScope[key] !== projectExploreLimits[key]))
      const projectDirty = configActive && (!sameForm(form, savedForm) || fileScopeDirty)
      const configSummaryModel = appliedModelSummary(appliedScope, modelAssist, pairingModelOf(pairingModel), t)
      const configSummaryProject = !useConfig
        ? t('configProjectStatusOff')
        : projectRoot.trim() === ''
          ? t('configProjectStatusNoRoot')
          : isLoaded
            ? `${t('configProjectStatusLoaded')}${projectDirty ? ` · ${t('unsaved')}` : ''}`
            : t('configProjectStatusNotLoaded')

      const setField = (key) => (value) => {
        if (panelStore.getState().form[key] === value) return
        setForm((previous) => ({ ...previous, [key]: value }))
        setLoadNotice(null)
        resetRun()
        resetExplore()
      }

      const checkEntries = step === 1 && !fieldsDisabled
      const { patch: addresses, errors: formErrors } = validateForm(form, t)
      const designCheck = useEntryCheck('design', addresses.designUrl, formErrors.designUrl, checkEntries, t)
      const appCheck = useEntryCheck('app', addresses.appUrl, formErrors.appUrl, checkEntries, t)
      const entriesReady = designCheck.ok && appCheck.ok

      const comparing = runPhase === 'running'
      const analyzing = analysisProgress !== null
      const livePreviewOpen = modal?.type === 'live-preview'
      const analysisFocus = React.useRef(null)
      const rememberAnalysisFocus = (event) => { analysisFocus.current = event.target }
      React.useEffect(() => {
        // The dialog restores its opener. Keep a fallback if the live gallery
        // changes or disappears while the screenshot is open.
        if (livePreviewOpen) return
        const previous = analysisFocus.current
        analysisFocus.current = null
        if (!previous || previous.isConnected || document.activeElement !== document.body) return
        const target = analyzing ? '#dsh-df-analysis-cancel' : '#dsh-df-step-title-2'
        pageRef.current?.querySelector(target)?.focus({ preventScroll: true })
      }, [analyzing, livePreviewOpen])
      const working = comparing || analyzing
      const analysisRoot = configActive ? projectRoot.trim() : ''
      const current = analysis && sameForm(form, analysis.form) && analysisRoot === analysis.root ? analysis : null
      React.useEffect(() => {
        if (!current) setAnalysisOpen(false)
      }, [current])
      const rows = React.useMemo(() => buildRows(current, overrides), [current, overrides])
      const ready = rows.filter((row) => row.ready)
      const reviewCount = rows.filter((row) => row.review).length
      const needsAnalysis = !current || analysisExpired || (!ready.length && !reviewCount && !rows.some((row) => row.candidates?.length))
      const selected = ready.filter((row) => selections.includes(row.id))
      const canCompare = !analysisExpired && selected.length > 0 && !fieldsDisabled
      const canAnalyze = !working && !fieldsDisabled && envPhase === 'ready'
        && Boolean(exploreLimitSpec) && Boolean(appliedScope) && appliedModelReady
      const currentSettingsSignature = current
        ? JSON.stringify({
          limits: normalizeLimitValues(current.limits),
          model: pairingModelOf(current.modelSelection),
        })
        : ''
      const appliedSettingsSignature = appliedScope
        ? JSON.stringify({
          limits: appliedScope,
          model: appliedModelActive ? appliedPairingModel : null,
        })
        : ''
      const scopeMismatch = Boolean(current) && Boolean(appliedScope)
        && currentSettingsSignature !== appliedSettingsSignature
      const appliedModelMessage = appliedScope && appliedModelActive && !appliedPairingModel
        ? t('configApplyBlockedModel')
        : ''
      const appliedScopeMessage = exploreLimitSpec && !appliedScope
        ? t('configScopeInvalid')
        : ''
      const goToStep = (target) => {
        if (working || busy !== '' || step === target) return
        if (target > 1 && (fieldsDisabled || (target === 3 && !canCompare))) return
        if (step === 1 && (!entriesReady || showValidationErrors(formErrors))) return
        setStep(target)
      }

      const openConfig = () => {
        if (working || busy !== '') return
        setConfigOpen(true)
      }

      const applyConfigDraft = (next) => {
        const nextForm = normalizeFormState(next.form)
        const nextProject = next.project
        const nextRoot = nextProject.useConfig ? nextProject.projectRoot.trim() : ''
        const previousRoot = configActive ? projectRoot.trim() : ''
        const formChanged = !sameForm(form, nextForm)
        const rootChanged = nextRoot !== previousRoot
        setForm(nextForm)
        setSavedForm(normalizeFormState(next.savedForm))
        setUseConfig(nextProject.useConfig)
        setProjectRoot(nextProject.projectRoot)
        setLoadedRoot(nextProject.loadedRoot)
        setConfigPath(nextProject.configPath)
        setExists(nextProject.exists)
        setRevision(nextProject.revision)
        setProjectExploreLimits(nextProject.projectExploreLimits)
        setExploreLimits(next.exploreLimits)
        setModelAssist(next.modelAssist)
        setPairingModel(next.pairingModel)
        setLoadNotice(null)
        safeStorageSet(USE_CONFIG_KEY, nextProject.useConfig ? '1' : '0')
        if (nextProject.useConfig && nextProject.projectRoot.trim() !== '') {
          safeStorageSet(LAST_PROJECT_KEY, nextProject.projectRoot.trim())
        }
        if (formChanged || rootChanged) {
          resetRun()
          resetExplore()
          if (step === 3) setStep(2)
        }
      }

      const cancelAnalysis = () => {
        activeAnalysis?.abort()
        activeAnalysis = null
        setAnalysisProgress(null)
        pushToast(t('pagesCancelled'))
      }

      const finishExploration = async () => {
        const controller = activeAnalysis
        if (!controller || !analysisProgress?.runId || analysisProgress.finishing) return
        setAnalysisProgress((previous) => ({ ...previous, finishing: true }))
        try {
          const response = await fetch(FINISH_ROUTE, {
            method: 'POST', credentials: 'same-origin',
            signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
            headers: { 'content-type': 'application/json' }, body: JSON.stringify({ runId: analysisProgress.runId }),
          })
          if (!response.ok && response.status !== 410) throw new Error('finish failed')
        } catch {
          if (activeAnalysis !== controller) return
          setAnalysisProgress((previous) => ({ ...previous, finishing: false }))
          pushToast(t('pagesFinishFailed'), 'error')
        }
      }

      const startAnalysis = async () => {
        if (!canAnalyze || activeAnalysis || !appliedScope) return
        const { patch, errors } = validateForm(form, t)
        if (Object.keys(errors).length) {
          setModal(null)
          showValidationErrors(errors)
          if (step > 1) setStep(1)
          focusFirstError(errors, ENTRY_FIELD_IDS)
          return
        }
        const activePairing = appliedModelActive ? appliedPairingModel : null
        const controller = new AbortController()
        activeAnalysis = controller
        setModal(null)
        setConfigOpen(false)
        setAnalysisError('')
        const startedAt = Date.now()
        const previews = { design: [], app: [] }
        setAnalysisProgress({ phase: 'prepare', design: 'running', app: 'running', startedAt, previews: { ...previews } })
        try {
          const result = await analyzePages({
            ...patch,
            projectRoot: analysisRoot,
            ...appliedScope,
            modelAssist: Boolean(activePairing),
            ...(activePairing ? { pairingModel: activePairing } : {}),
          }, controller.signal,
            (event) => {
              if (activeAnalysis !== controller) return
              const { preview, remainingMs } = event
              if (preview) previews[preview.side] = [...previews[preview.side], preview]
              const deadline = Number.isFinite(remainingMs) ? Date.now() + remainingMs : null
              setAnalysisProgress((previous) => ({
                ...event, startedAt, deadline, previews: { ...previews }, finishing: previous?.finishing,
              }))
            }, t)
          if (activeAnalysis !== controller) return
          // Keep the previous batch usable on cancellation or request failure.
          resetRun()
          setSelections([])
          setOverrides({})
          setAnalysisExpired(false)
          const analyzedForm = formFromConfig(patch)
          setForm(analyzedForm)
          setAnalysis({
            ...result, form: analyzedForm, root: analysisRoot, limits: appliedScope,
          })
        } catch (error) {
          if (activeAnalysis === controller) setAnalysisError(messageOf(error))
        } finally {
          if (activeAnalysis === controller) {
            activeAnalysis = null
            setAnalysisProgress(null)
          }
        }
      }

      const chooseRows = (ids) => {
        setSelections(ids)
        setRunPhase(ids.length && ids.every((id) => reports[id]) ? 'done' : 'idle')
      }
      const requestStart = () => {
        if (!canAnalyze || activeAnalysis) return
        if (current) {
          setModal({ type: 'start-confirm' })
          return
        }
        void startAnalysis()
      }
      const changePair = (row, appId) => {
        if (row.entry || (appId && !row.candidates?.some((candidate) => candidate.id === appId))) return
        setModal(null)
        if (row.ready && row.app.id === appId) return
        setOverrides((previous) => ({ ...previous, [row.id]: appId }))
        setReports((previous) => {
          const next = { ...previous }
          delete next[row.id]
          return next
        })
        chooseRows(selections.filter((id) => id !== row.id))
        if (appId) pushToast(t('pagesConfirmed'), 'success', 3500)
      }
      const shotFailed = React.useCallback((url) => {
        setAnalysis((previous) => {
          if (!previous) return previous
          const sides = { ...previous.sides }
          for (const key of ['design', 'app']) {
            sides[key] = { ...sides[key], states: sides[key].states.map((state) =>
              state.screenshotUrl === url ? { ...state, screenshotUrl: '' } : state) }
          }
          return { ...previous, sides }
        })
      }, [setAnalysis])

      const stopBatch = () => {
        activeBatch?.abort()
        activeBatch = null
        setRunPhase('stopped')
      }
      const runBatch = async () => {
        if (working || activeBatch || !canCompare || envPhase !== 'ready' || !current) return
        const controller = new AbortController()
        activeBatch = controller
        setRunPhase('running')
        setReports({})
        setReport(null)
        try {
          for (const row of selected) {
            try {
              const result = await requestCheck({
                analysisId: current.analysisId, designId: row.design.id, appId: row.app.id,
              }, controller.signal)
              if (controller.signal.aborted) return
              if (!checkResultIsValid(result)) throw new Error(t('runInvalidResponse'))
              setReports((previous) => ({ ...previous, [row.id]: { result } }))
            } catch (error) {
              if (controller.signal.aborted) return
              if (error?.code === 'analysis-expired') {
                setAnalysisExpired(true)
                setRunPhase('idle')
                setStep(2)
                return
              }
              const reason = error?.code === 'analysis-state-changed' ? t('batchChanged') : messageOf(error)
              setReports((previous) => ({ ...previous, [row.id]: { error: reason } }))
            }
          }
          setRunPhase('done')
        } finally {
          if (activeBatch === controller) activeBatch = null
        }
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
      const gateView = configActive && !isLoaded && busy !== 'loading'
        ? h('div', { className: 'dsh-df-gate-row' },
          h('p', { className: 'dsh-df-gate', id: 'dsh-df-entry-gate' }, gateText),
          h(Button, {
            onClick: openConfig,
            disabled: working || busy !== '',
          }, t('configOpen')))
        : null
      const envStatusText = envPhase === 'ready'
        ? t('envReadySummary')
        : envPhase === 'blocked'
          ? t('envNotReadySummary')
          : envPhase === 'error'
            ? t('envCheckFailed')
            : t('envChecking')
      const envStatusDetail = envPhase === 'ready'
        && envReport
        && typeof envReport.browserChannel === 'string'
        ? `${envStatusText} · ${t('envChannel')}: ${envReport.browserChannel}`
        : envStatusText
      const envSummaryClass = envPhase === 'ready'
        ? ' is-success'
        : envPhase === 'blocked' || envPhase === 'error'
          ? ' is-error'
          : ''
      const envSummary = h('div', { className: 'dsh-df-env-summary' },
        h('span', {
          className: `dsh-df-check-status${envSummaryClass}`,
          role: 'status',
          'aria-live': 'polite',
          title: envStatusDetail,
        }, envStatusText),
        envPhase === 'blocked' || envPhase === 'error'
          ? h(Button, { onClick: () => setEnvGateOpen(true) }, t('envDetails'))
          : null,
        envPhase === 'checking'
          ? null
          : h(Button, { onClick: () => { void checkEnvironment() } }, t('envRetry')))

      const planning = !current && !analyzing && !analysisExpired && Boolean(appliedScope)
      const entryOnly = appliedScope && capturesEntryOnly(appliedScope)
      const startButton = (primary) => h(Button, {
        key: 'start', primary, disabled: !canAnalyze,
        'aria-describedby': planning ? (entryOnly ? 'dsh-df-analysis-plan' : 'dsh-df-click-warning') : undefined,
        onClick: requestStart, onFocus: rememberAnalysisFocus,
      }, t(current ? 'exploreRerun' : 'pagesStart'))
      const flowActions = [
        step > 1 && !analyzing ? h(Button, {
          key: 'back', onClick: () => goToStep(step - 1), disabled: working || busy !== '',
        }, t('previousStep')) : null,
        step === 1 ? h(Button, {
          key: 'next', primary: true, onClick: () => goToStep(2), disabled: !entriesReady,
          'aria-describedby': gateView ? 'dsh-df-entry-gate' : undefined,
        }, t('nextStep')) : null,
        step === 2 && analyzing ? h(Button, {
          key: 'cancel', id: 'dsh-df-analysis-cancel', onClick: cancelAnalysis, onFocus: rememberAnalysisFocus,
        }, t('pagesCancel')) : null,
        step === 2 && analysisProgress?.phase === 'explore' && analysisProgress.runId
          && analysisProgress.designCount > 0 && analysisProgress.appCount > 0 && !entryOnly ? h(Button, {
            key: 'finish', primary: true, onClick: finishExploration, onFocus: rememberAnalysisFocus,
            disabled: analysisProgress.finishing,
          }, t(analysisProgress.finishing ? 'pagesFinishing' : 'pagesFinish')) : null,
        step === 2 && !analyzing && needsAnalysis ? startButton(true) : null,
        step === 2 && !analyzing && !needsAnalysis ? h(Button, {
          key: 'review', primary: true, onClick: () => goToStep(3), disabled: !canCompare,
        }, exploreText(t('pagesNext'), { count: selected.length })) : null,
        step === 3 && comparing ? h(Button, { key: 'stop', onClick: stopBatch }, t('batchStop')) : null,
        step === 3 && !comparing ? h(Button, {
          key: 'batch', primary: true, onClick: runBatch, disabled: working || !canCompare || envPhase !== 'ready',
        }, t(runPhase === 'done' ? 'rerunButton' : 'runButton')) : null,
      ]
      const limitMessage = !exploreLimitSpec ? h('p', { className: 'dsh-df-run-status', role: 'status' },
        t(exploreLimitReadError ? 'exploreRangeLoadError' : 'exploreRangeLoading'), ' ',
        exploreLimitReadError ? h('button', {
          type: 'button', className: 'dsh-df-link', onClick: () => setExploreLimitRetry((value) => value + 1),
        }, t('exploreRangeRetry')) : null) : null
      const environmentMessage = envPhase === 'ready' ? null : h('p', { className: 'dsh-df-run-status is-error' },
        t(envPhase === 'checking' ? 'runEnvChecking' : 'runEnvNotReady'))
      const configSummary = h(ConfigSummary, {
        t,
        form,
        scope: appliedScope,
        planning,
        modelText: planning && !modelAssist ? t('pagesRulesOnly') : configSummaryModel,
        projectText: configSummaryProject,
        onEdit: working || busy !== '' ? null : openConfig,
      })
      const configIssueMessage = appliedScopeMessage || appliedModelMessage
      const configIssueView = configIssueMessage
        ? h('p', { className: 'dsh-df-run-status is-error', role: 'alert' }, configIssueMessage)
        : null
      const scopeMismatchView = scopeMismatch
        ? h('p', { className: 'dsh-df-run-status', role: 'status' }, t('pagesConfigMismatch'))
        : null
      const pagesView = step === 2 ? h('section', { className: 'dsh-df-card' },
        h('div', { className: 'dsh-df-card-head' },
          h('h2', { id: 'dsh-df-step-title-2', className: 'dsh-df-card-title', tabIndex: -1 }, t('pagesTitle')),
          !needsAnalysis && !analyzing ? startButton(false) : null),
        planning ? h('p', { className: 'dsh-df-copy', id: 'dsh-df-analysis-plan', role: 'status' },
          t(entryOnly ? 'pagesIntroEntry' : 'pagesIntro')) : null,
        planning && !entryOnly ? h('p', { className: 'dsh-df-plan-warning', id: 'dsh-df-click-warning' },
          h(DetailIcon, { name: 'alert', size: 16 }), t('pagesActive')) : null,
        configSummary,
        scopeMismatchView, configIssueView, environmentMessage, limitMessage,
        analysisError ? h('p', { className: 'dsh-df-run-status is-error', role: 'alert' }, `${t('exploreFailed')} · ${analysisError}`) : null,
        analyzing ? h(AnalysisProgress, {
          progress: analysisProgress, t, onFocus: rememberAnalysisFocus,
          onPreview: (state) => setModal({ type: 'live-preview', state }),
        })
          : analysisExpired ? h('p', { className: 'dsh-df-run-status is-error', role: 'alert' }, t('pagesExpired'))
            : !current ? null
              : h(React.Fragment, null,
                Object.values(current.sides).some((side) => side.stats?.stopReason)
                  ? h('p', { className: 'dsh-df-hint', role: 'status' }, ['design', 'app'].map((key) =>
                    `${t(key === 'design' ? 'compareDesign' : 'compareApp')} · ${shortStopReason(current.sides[key], t)}`).join(' / '))
                  : Object.values(current.sides).some((side) => side.limits?.finishedEarly)
                    ? h('p', { className: 'dsh-df-hint', role: 'status' }, t('pagesFinishedEarly')) : null,
                h('p', { className: 'dsh-df-copy' }, t(!rows.length ? 'pagesNone'
                  : needsAnalysis ? 'pagesRetryHint' : ready.length ? 'pagesHint' : 'pagesReviewHint')),
                ['design', 'app'].map((key) => current.sides[key].status === 'error' ? h('p', {
                  key, role: 'alert', className: 'dsh-df-run-status is-error',
                }, t(key === 'design' ? 'compareDesign' : 'compareApp'), ' · ', t('pagesSideError'), ' · ', current.sides[key].error) : null),
                h('div', { className: 'dsh-df-review-bar' },
                  h('span', { className: 'dsh-df-hint', role: 'status' }, exploreText(t('pagesPairSummary'), {
                    ready: ready.length, review: reviewCount, missing: rows.length - ready.length - reviewCount,
                  })),
                  ready.length ? h('button', {
                    type: 'button', className: 'dsh-df-link',
                    onClick: () => chooseRows(selected.length === ready.length ? [] : ready.map((row) => row.id)),
                  }, t(selected.length === ready.length ? 'pagesClear' : 'pagesPickAll')) : null,
                  h(AnalysisTrigger, { analysis: current, onOpen: () => setAnalysisOpen(true), t })),
                rows.map((row) => h(PairRow, {
                  key: `${current.analysisId}:${row.id}`, row, sides: current.sides, checked: row.ready && selections.includes(row.id),
                  onSelect: (checked) => chooseRows(checked ? [...selections, row.id] : selections.filter((id) => id !== row.id)),
                  onOpen: (type) => setModal({ type, id: row.id }), onChange: (id) => changePair(row, id), onFailure: shotFailed, t,
                })))) : null
      const compareView = step === 3 ? h('section', { className: 'dsh-df-card' },
        h('h2', { id: 'dsh-df-step-title-3', className: 'dsh-df-card-title', tabIndex: -1 }, t('compareTitle')),
        environmentMessage,
        scopeMismatchView,
        current ? h('div', { className: 'dsh-df-analysis-bar' },
          h('span', { className: 'dsh-df-hint' }, captureSummary(current.form, t)),
          h(AnalysisTrigger, { analysis: current, onOpen: () => setAnalysisOpen(true), t })) : null,
        h(BatchResults, { rows: selected, reports, running: comparing, stopped: runPhase === 'stopped', onView: setReport, t })) : null
      const modalRow = modal?.id ? rows.find((row) => row.id === modal.id) : null
      const closeModal = () => setModal(null)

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
          open: Boolean(report),
          reportUrl: report?.reportUrl,
          t,
          onClose: () => setReport(null),
        }),
        configOpen && exploreLimitSpec ? h(ConfigCenter, {
          t,
          form,
          savedForm,
          spec: exploreLimitSpec,
          projectExploreLimits,
          useConfig,
          projectRoot,
          loadedRoot,
          configPath,
          exists,
          revision,
          exploreLimits: appliedScope ?? exploreLimits,
          modelAssist,
          pairingModel,
          pickDirectory,
          workspaceHook,
          onApply: applyConfigDraft,
          onClose: () => setConfigOpen(false),
        }) : null,
        configOpen && !exploreLimitSpec ? h(ConfigLoadingDialog, {
          t,
          failed: exploreLimitReadError,
          onRetry: () => setExploreLimitRetry((value) => value + 1),
          onClose: () => setConfigOpen(false),
        }) : null,
        modal?.type === 'start-confirm' && current ? h(PairDialog, {
          title: t('exploreRerun'),
          onClose: closeModal,
          actions: h(React.Fragment, null,
            h(Button, { onClick: closeModal }, t('exploreCancel')),
            h(Button, {
              primary: true,
              disabled: !canAnalyze,
              onFocus: rememberAnalysisFocus,
              onClick: () => { setModal(null); void startAnalysis() },
            }, t('exploreRerun'))),
        }, h('p', { className: 'dsh-df-hint' }, t('pagesReplace'))) : null,
        livePreviewOpen ? h(LivePreview, { state: modal.state, onClose: closeModal, t }) : null,
        modalRow ? h(PictureDialog, {
          t, row: modalRow, sides: current.sides, choosing: modal.type === 'choose', onClose: closeModal,
          onConfirm: (appId) => changePair(modalRow, appId), onFailure: shotFailed,
        }) : null,
        analysisOpen && current ? h(AnalysisDialog, {
          analysis: current, rows, onClose: () => setAnalysisOpen(false), t,
        }) : null,
        h('div', { className: 'dsh-df-inner' },
          h('header', { className: 'dsh-df-header' },
            h('div', { className: 'dsh-df-header-row' },
              h('div', { className: 'dsh-df-header-main' },
                h('h1', { className: 'dsh-df-title' }, t('title'))),
              h('div', { className: 'dsh-df-header-tools' },
                envSummary,
                h(Button, {
                  onClick: openConfig,
                  disabled: working || busy !== '',
                  'aria-haspopup': 'dialog',
                }, h(DetailIcon, { name: 'sliders', size: 15 }),
                h('span', null, t('configOpen'))))),
            h('p', { className: 'dsh-df-subtitle' }, t('subtitle'))),

          h('div', { className: 'dsh-df-flow' },
            h('ol', { className: 'dsh-df-steps', 'aria-label': t('flowLabel') },
              STEPS.map((stepDef, index) => {
                const target = index + 1
                const current = step === target
                const done = step > target
                const locked = working || (target === 3 && !canCompare)
                  || (target > 1 && (fieldsDisabled || (step === 1 && !entriesReady)))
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
            h('p', { className: 'dsh-df-copy' }, t('entryIntro')),
            h('div', { className: 'dsh-df-entries' },
              h(EntryField, {
                side: 'design', value: form.designUrl, address: addresses.designUrl, check: designCheck, disabled: fieldsDisabled, t,
                onChange: setField('designUrl'),
                onEnter: () => document.getElementById(ENTRY_FIELD_IDS.appUrl)?.focus(),
              }),
              h(EntryField, {
                side: 'app', value: form.appUrl, address: addresses.appUrl, check: appCheck, disabled: fieldsDisabled, t,
                onChange: setField('appUrl'), onEnter: () => goToStep(2),
              })),
            loadNoticeView !== null || gateView !== null
              ? h('div', { className: 'dsh-df-group' }, loadNoticeView, gateView)
              : null
          ) : null,

          step === 2 ? pagesView : null,
          step === 3 ? compareView : null))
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
