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
    const CHECK_ROUTE = '/dsh-ux-fidelity/api/check'
    const EXPLORE_ROUTE = '/dsh-ux-fidelity/api/explore'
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
    })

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
      entryIntro: '这两个地址是当前项目要对照的入口。',
      designLabel: '设计稿地址',
      designHelp: '本地 HTML 路径、file:// URL 或可访问的设计页面地址。',
      designPlaceholder: 'file:///path/to/design.html',
      appLabel: '实现页面地址',
      appHelp: '已经运行起来、浏览器可以直接访问的页面。',
      appPlaceholder: 'http://localhost:5173/page',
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
      fixFields: '请先修正标出的字段。',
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
      pagesIntro: '可选：限定要比较的页面区域，或在截图前执行动作，让两边进入同一个状态。留空时比较整个视口，不执行动作。',
      exploreTitle: '自动分析设计稿',
      exploreIntro: '在无头 Chrome 中真实打开设计稿并自动点击可见控件，发现可达的页面状态和可重放路径。',
      exploreStart: '自动分析设计稿',
      exploreRerun: '重新分析',
      exploreRetry: '重新分析',
      exploreRunning: '正在分析…',
      exploreRunningHint: '正在自动点击设计稿并记录页面状态，复杂页面可能需要几十秒到几分钟。',
      exploreEnvNotReady: '运行环境未就绪，暂时不能分析设计稿。',
      exploreDesignRequired: '请先填写有效的设计稿地址。',
      exploreFailed: '分析失败',
      exploreInvalidResponse: '分析服务返回了无效的结果。',
      exploreSummary: '分析结果',
      exploreEntryBadge: '入口',
      exploreOverlayBadge: '弹层',
      exploreDepthBadge: '深度 {n}',
      exploreEntryPath: '从入口直接开始，无需动作',
      exploreApply: '采用此路径',
      exploreApplyEntry: '使用入口状态',
      exploreAppliedNote: '已把这条路径填入设计稿动作。',
      exploreWarnings: '注意',
      exploreNote: '分析只针对设计稿一侧，并且只探索点击动作；数据变体合并为同一页面状态。填入后仍需为“实现页面动作”准备对应路径。',
      exploreEmpty: '没有发现可重放的新页面状态。',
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
      entryIntro: 'These are the two entry points this project compares.',
      designLabel: 'Design source',
      designHelp: 'Local HTML path, file:// URL, or an accessible design page.',
      designPlaceholder: 'file:///path/to/design.html',
      appLabel: 'App URL',
      appHelp: 'A page that is already running and can be opened directly by the browser.',
      appPlaceholder: 'http://localhost:5173/page',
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
      fixFields: 'Fix the highlighted fields first.',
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
      pagesIntro: 'Optional: limit the compared region, or run actions before capture so both sides reach the same state. Leave empty to compare the whole viewport with no actions.',
      exploreTitle: 'Analyze the design source',
      exploreIntro: 'Open the design source in headless Chrome and click its visible controls to discover reachable page states and replayable paths.',
      exploreStart: 'Analyze design source',
      exploreRerun: 'Analyze again',
      exploreRetry: 'Analyze again',
      exploreRunning: 'Analyzing…',
      exploreRunningHint: 'Clicking through the design source and recording page states. Complex prototypes can take tens of seconds to a few minutes.',
      exploreEnvNotReady: 'The runtime environment is not ready, so the design source cannot be analyzed yet.',
      exploreDesignRequired: 'Fill in a valid design source first.',
      exploreFailed: 'Analysis failed',
      exploreInvalidResponse: 'The analysis service returned an invalid result.',
      exploreSummary: 'Analysis result',
      exploreEntryBadge: 'Entry',
      exploreOverlayBadge: 'Overlay',
      exploreDepthBadge: 'Depth {n}',
      exploreEntryPath: 'Starts at the entry with no actions',
      exploreApply: 'Use this path',
      exploreApplyEntry: 'Use entry state',
      exploreAppliedNote: 'This path has been filled into the design actions.',
      exploreWarnings: 'Notes',
      exploreNote: 'This analyzes only the design side and only explores click actions; data variants are merged into one page state. The app actions still need a matching path.',
      exploreEmpty: 'No replayable new page state was discovered.',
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
.dsh-df-field-help { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 1.5; }
.dsh-df-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px 16px; margin-top: 12px; }
.dsh-df-wide { grid-column: 1 / -1; }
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
.dsh-df-input[aria-invalid="true"], .dsh-df-select[aria-invalid="true"] {
  border-color: var(--dsw-alias-state-error-primary);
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
.dsh-df-field-error {
  margin: 0;
  color: var(--dsw-alias-state-error-primary);
  font-size: 11.5px;
  line-height: 1.5;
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
@media (prefers-reduced-motion: reduce) {
  .dsh-df-switch, .dsh-df-switch-thumb { transition: none; }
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
}
`

    function messageOf(error) {
      return error instanceof Error ? error.message : String(error)
    }

    function formatCount(value) {
      return Number(value || 0).toLocaleString()
    }

    function focusFirstError(errors, ids) {
      if (typeof document === 'undefined') return
      for (const key of Object.keys(errors)) {
        const id = ids[key]
        if (!id) continue
        const node = document.getElementById(id)
        if (node && typeof node.focus === 'function') {
          node.focus()
          return
        }
      }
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
        && Array.isArray(payload.warnings)
        && payload.truncated !== null
        && typeof payload.truncated === 'object'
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

    async function requestExplore(payload) {
      const response = await fetch(EXPLORE_ROUTE, {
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

    function Field({ id, label, help, error, wide = false, children }) {
      const helpId = help ? `${id}-help` : null
      const errorId = error ? `${id}-error` : null
      const describedBy = [helpId, errorId].filter(Boolean).join(' ') || undefined
      const control = React.isValidElement(children)
        ? React.cloneElement(children, {
          id,
          'aria-describedby': describedBy,
          'aria-invalid': error ? true : undefined,
        })
        : children
      return h('div', { className: `dsh-df-field${wide ? ' dsh-df-wide' : ''}` },
        h('label', { className: 'dsh-df-label', htmlFor: id }, label),
        control,
        help ? h('p', { className: 'dsh-df-field-help', id: helpId }, help) : null,
        error ? h('p', { className: 'dsh-df-field-error', id: errorId, role: 'alert' }, error) : null)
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

    function normalizeErrorMap(value) {
      const result = {}
      if (plainObject(value)) {
        for (const [key, message] of Object.entries(value)) {
          if (typeof message === 'string') result[key] = message
        }
      }
      return result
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
        fieldErrors: {},
        mappingErrors: {},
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
      next.fieldErrors = normalizeErrorMap(saved.fieldErrors)
      next.mappingErrors = normalizeErrorMap(saved.mappingErrors)
      if (saved.step === 1 || saved.step === 2 || saved.step === 3) next.step = saved.step
      next.mapping = normalizeMappingState(saved.mapping)
      if (saved.envPhase === 'checking' || saved.envPhase === 'ready'
        || saved.envPhase === 'blocked' || saved.envPhase === 'error') {
        next.envPhase = saved.envPhase
      }
      if (plainObject(saved.envReport)) next.envReport = saved.envReport
      if (saved.runPhase === 'error') {
        next.runPhase = 'error'
        next.runError = typeof saved.runError === 'string' ? saved.runError : ''
      } else if (saved.runPhase === 'done' && checkResultIsValid(saved.runResult)) {
        next.runPhase = 'done'
        next.runResult = saved.runResult
        next.reportOpen = saved.reportOpen === true
      }
      if (saved.explorePhase === 'error') {
        next.explorePhase = 'error'
        next.exploreError = typeof saved.exploreError === 'string' ? saved.exploreError : ''
      } else if (saved.explorePhase === 'done' && exploreResultIsValid(saved.exploreResult)) {
        next.explorePhase = 'done'
        next.exploreResult = saved.exploreResult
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
      const [fieldErrors, setFieldErrors] = usePanelState('fieldErrors')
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
      const [mappingErrors, setMappingErrors] = usePanelState('mappingErrors')
      const [runPhase, setRunPhase] = usePanelState('runPhase')
      const [runResult, setRunResult] = usePanelState('runResult')
      const [runError, setRunError] = usePanelState('runError')
      const [reportOpen, setReportOpen] = usePanelState('reportOpen')
      const [explorePhase, setExplorePhase] = usePanelState('explorePhase')
      const [exploreResult, setExploreResult] = usePanelState('exploreResult')
      const [exploreError, setExploreError] = usePanelState('exploreError')
      const [exploreNotice, setExploreNotice] = React.useState('')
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
        setExploreNotice('')
      }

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
        setFieldErrors({})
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
          resetExplore()
          setFieldErrors({})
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
        setFieldErrors(validation.errors)
        setPendingDiscard(null)
        if (Object.keys(validation.errors).length > 0) {
          setSaveNotice({ kind: 'error', text: t('fixFields') })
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
          setFieldErrors({})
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

      const rootFilled = projectRoot.trim() !== ''
      const configActive = useConfig && rootFilled
      const isLoaded = configActive && loadedRoot !== '' && projectRoot.trim() === loadedRoot
      const fieldsDisabled = busy !== '' || (configActive && !isLoaded)
      const dirty = !sameForm(form, savedForm)
      const pathMismatch = configActive && loadedRoot !== '' && projectRoot.trim() !== loadedRoot

      const requestLoad = () => {
        if (busy !== '' || projectRoot.trim() === '') return
        if (dirty) {
          setPendingDiscard({ action: 'read' })
          return
        }
        void load(projectRoot)
      }

      const requestPick = () => {
        if (busy !== '' || typeof pickDirectory !== 'function') return
        if (dirty) {
          setPendingDiscard({ action: 'pick' })
          return
        }
        void pick()
      }

      const requestWorkspace = (root) => {
        if (busy !== '') return
        const target = String(root ?? '').trim()
        if (target === '') return
        if (dirty) {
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
        setFieldErrors((previous) => {
          if (!(key in previous)) return previous
          const next = { ...previous }
          delete next[key]
          return next
        })
        setLoadNotice(null)
        setSaveNotice(null)
        setPendingDiscard(null)
        resetRun()
        if (key !== 'appUrl') resetExplore()
      }

      const toggleConfig = (next) => {
        if (busy !== '') return
        setUseConfig(next)
        safeStorageSet(USE_CONFIG_KEY, next ? '1' : '0')
        setPendingDiscard(null)
        setLoadNotice(null)
        setSaveNotice(null)
        setFieldErrors({})
        resetRun()
      }

      const setMappingField = (key) => (event) => {
        const value = event.target.value
        setMapping((previous) => ({ ...previous, [key]: value }))
        setMappingErrors((previous) => {
          if (!(key in previous)) return previous
          const next = { ...previous }
          delete next[key]
          return next
        })
        setExploreNotice('')
        resetRun()
      }

      const validateEntryForm = () => {
        const validation = validateForm(form, t)
        setFieldErrors(validation.errors)
        setPendingDiscard(null)
        if (Object.keys(validation.errors).length > 0) {
          setSaveNotice({ kind: 'error', text: t('fixFields') })
          focusFirstError(validation.errors, ENTRY_FIELD_IDS)
          return false
        }
        setSaveNotice(null)
        return true
      }

      const validateMappingForm = (options = {}) => {
        const parsed = parseMappingInput(mapping, t)
        setMappingErrors(parsed.errors)
        if (Object.keys(parsed.errors).length > 0) {
          if (options.focus !== false) focusFirstError(parsed.errors, MAPPING_FIELD_IDS)
          return false
        }
        return true
      }

      const goToPages = () => {
        if (runPhase === 'running') return
        if (busy !== '' || (configActive && !isLoaded)) return
        if (step === 1 && !validateEntryForm()) return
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

      const goToStep = (target) => {
        if (runPhase === 'running' || target === step) return
        if (target === 1) {
          goToEntry()
          return
        }
        if (busy !== '' || (configActive && !isLoaded)) return
        if (target === 2) {
          goToPages()
          return
        }
        if (step === 1) {
          if (!validateEntryForm()) return
          if (!validateMappingForm({ focus: false })) {
            setStep(2)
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
        setFieldErrors(validation.errors)
        const parsed = parseMappingInput(mapping, t)
        setMappingErrors(parsed.errors)
        if (Object.keys(validation.errors).length > 0 || Object.keys(parsed.errors).length > 0) {
          setRunResult(null)
          setRunError(t('fixFields'))
          setRunPhase('error')
          return
        }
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
        if (envPhase !== 'ready') {
          setExploreResult(null)
          setExplorePhase('error')
          setExploreError(t('exploreEnvNotReady'))
          return
        }
        const validation = validateForm(form, t)
        setFieldErrors(validation.errors)
        if (Object.keys(validation.errors).length > 0) {
          setExploreResult(null)
          setExplorePhase('error')
          setExploreError(t('fixFields'))
          return
        }
        const sequence = exploreSequence.current + 1
        exploreSequence.current = sequence
        setExplorePhase('running')
        setExploreError('')
        setExploreResult(null)
        setExploreNotice('')
        try {
          const payload = await requestExplore({
            projectRoot: configActive ? projectRoot.trim() : '',
            designUrl: validation.patch.designUrl,
            width: validation.patch.width,
            height: validation.patch.height,
            locale: validation.patch.locale,
            colorScheme: validation.patch.colorScheme,
          })
          if (exploreSequence.current !== sequence) return
          if (!exploreResultIsValid(payload)) throw new Error(t('exploreInvalidResponse'))
          setExploreResult(payload)
          setExplorePhase('done')
        } catch (error) {
          if (exploreSequence.current !== sequence) return
          setExploreResult(null)
          setExploreError(`${t('exploreFailed')}: ${messageOf(error)}`)
          setExplorePhase('error')
        }
      }

      const applyExplorePath = (state) => {
        if (runPhase === 'running' || explorePhase === 'running') return
        const actions = state && Array.isArray(state.pathActions) ? state.pathActions : []
        setMapping((previous) => ({
          ...previous,
          designActions: actions.length > 0 ? JSON.stringify(actions, null, 2) : '',
        }))
        setMappingErrors((previous) => {
          if (!('designActions' in previous)) return previous
          const next = { ...previous }
          delete next.designActions
          return next
        })
        setExploreNotice(t('exploreAppliedNote'))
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
      const designActionCount = Array.isArray(mappingPreview.values.designActions)
        ? mappingPreview.values.designActions.length
        : 0
      const appActionCount = Array.isArray(mappingPreview.values.appActions)
        ? mappingPreview.values.appActions.length
        : 0
      const selectorSummary = `${t('compareDesign')}: ${mappingPreview.values.designSelector || t('compareWholePage')} · ${t('compareApp')}: ${mappingPreview.values.appSelector || t('compareWholePage')}`
      const actionsSummary = designActionCount === 0 && appActionCount === 0
        ? t('compareNoActions')
        : `${t('compareDesign')}: ${designActionCount} · ${t('compareApp')}: ${appActionCount}`
      const resultWarnings = runResult && Array.isArray(runResult.warnings) ? runResult.warnings : []
      const resultRegions = runResult && Array.isArray(runResult.topRegions) ? runResult.topRegions : []
      const summaryRow = (label, value) => h('div', { className: 'dsh-df-summary-row', key: label },
        h('span', { className: 'dsh-df-summary-label' }, label),
        h('span', { className: 'dsh-df-summary-value' }, value))
      const exploreRunning = explorePhase === 'running'
      const exploreStates = exploreResult && Array.isArray(exploreResult.states) ? exploreResult.states : []
      const exploreWarnings = exploreResult && Array.isArray(exploreResult.warnings)
        ? exploreResult.warnings
        : []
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
          : exploreNotice
      const exploreResultView = exploreResult === null
        ? null
        : h('div', { className: 'dsh-df-explore-result' },
          h('p', { className: 'dsh-df-explore-summary' }, exploreResult.summary),
          exploreWarnings.length > 0
            ? h('div', { className: 'dsh-df-result-group' },
              h('h4', { className: 'dsh-df-result-subtitle' }, t('exploreWarnings')),
              h('ul', { className: 'dsh-df-result-list' },
                exploreWarnings.map((warning, index) => h('li', { key: `explore-warning-${index}` }, warning))))
            : null,
          exploreStates.length === 0
            ? h('p', { className: 'dsh-df-hint' }, t('exploreEmpty'))
            : h('ul', { className: 'dsh-df-explore-list' },
              exploreStates.map((state) => h('li', { key: state.id, className: 'dsh-df-explore-item' },
                h('div', { className: 'dsh-df-explore-item-head' },
                  h('code', { className: 'dsh-df-explore-id' }, state.id),
                  h('strong', { className: 'dsh-df-explore-name' }, state.name || state.title || state.id),
                  state.entry
                    ? h('span', { className: 'dsh-df-badge' }, t('exploreEntryBadge'))
                    : h('span', { className: 'dsh-df-badge' }, t('exploreDepthBadge').replace('{n}', String(state.depth))),
                  state.isOverlay
                    ? h('span', { className: 'dsh-df-badge' }, t('exploreOverlayBadge'))
                    : null),
                h('p', { className: 'dsh-df-explore-path' },
                  state.entry
                    ? t('exploreEntryPath')
                    : (Array.isArray(state.pathSummary) && state.pathSummary.length > 0
                      ? state.pathSummary.join(' → ')
                      : '—')),
                h('div', { className: 'dsh-df-explore-item-foot' },
                  h(Button, {
                    onClick: () => applyExplorePath(state),
                    disabled: exploreRunning || runPhase === 'running',
                  }, state.entry ? t('exploreApplyEntry') : t('exploreApply')))))))
      const flowActions = step === 1
        ? [
          h(Button, {
            key: 'next',
            onClick: goToPages,
            disabled: busy !== '' || (configActive && !isLoaded),
            primary: true,
            'aria-describedby': gateView ? 'dsh-df-entry-gate' : undefined,
          }, t('nextStep')),
        ]
        : step === 2
          ? [
            h(Button, {
              key: 'previous',
              onClick: goToEntry,
              disabled: runPhase === 'running',
            }, t('previousStep')),
            h(Button, {
              key: 'next',
              onClick: goToCompare,
              disabled: runPhase === 'running',
              primary: true,
            }, t('nextStep')),
          ]
          : [
            h(Button, {
              key: 'previous',
              onClick: goToPages,
              disabled: runPhase === 'running',
            }, t('previousStep')),
            h(Button, {
              key: 'run',
              onClick: runCheck,
              disabled: runPhase === 'running' || envPhase !== 'ready' || busy !== '',
              primary: true,
            }, runPhase === 'running' ? t('runningButton') : runPhase === 'done' ? t('rerunButton') : t('runButton')),
          ]

      return h('div', { className: 'dsh-df-page', ref: pageRef },
        h('style', null, CSS),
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
                          setFieldErrors({})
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
              h('div', { className: 'dsh-df-grid' },
                h(Field, {
                  id: 'dsh-df-design-url',
                  label: t('designLabel'),
                  help: t('designHelp'),
                  error: fieldErrors.designUrl,
                  wide: true,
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
                h(Field, {
                  id: 'dsh-df-app-url',
                  label: t('appLabel'),
                  help: t('appHelp'),
                  error: fieldErrors.appUrl,
                  wide: true,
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
                  error: fieldErrors.width,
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
                  error: fieldErrors.height,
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
                  error: fieldErrors.locale,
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
              h('h3', { className: 'dsh-df-group-title' }, t('exploreTitle')),
              h('p', { className: 'dsh-df-copy' }, t('exploreIntro')),
              envPhase !== 'ready'
                ? h('p', { className: 'dsh-df-notice is-error' }, t('exploreEnvNotReady'))
                : null,
              h('div', { className: 'dsh-df-explore-toolbar' },
                h(Button, {
                  onClick: () => { void runExplore() },
                  primary: true,
                  disabled: exploreRunning || runPhase === 'running' || busy !== ''
                    || envPhase !== 'ready' || (configActive && !isLoaded),
                }, exploreButtonLabel),
                h('p', { className: 'dsh-df-hint' }, t('exploreNote'))),
              h('p', {
                className: `dsh-df-run-status${explorePhase === 'error' ? ' is-error' : ''}`,
                role: explorePhase === 'error' ? 'alert' : 'status',
                'aria-live': 'polite',
              }, exploreStatus),
              exploreResultView),
            h('div', { className: 'dsh-df-group' },
              h('div', { className: 'dsh-df-grid' },
                h(Field, {
                  id: 'dsh-df-design-selector',
                  label: t('designSelectorLabel'),
                  help: t('selectorHelp'),
                  error: mappingErrors.designSelector,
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
                  error: mappingErrors.appSelector,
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
                  error: mappingErrors.designActions,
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
                  error: mappingErrors.appActions,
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
              summaryRow(t('compareSelectors'), selectorSummary),
              summaryRow(t('compareActions'), actionsSummary)),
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
