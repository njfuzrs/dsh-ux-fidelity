/**
 * Design fidelity — Client half.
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
    const LAST_PROJECT_KEY = 'dsh-ux-fidelity.last-project'
    const USE_CONFIG_KEY = 'dsh-ux-fidelity.use-project-config'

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

    const zh = {
      sidebarLabel: '设计还原度',
      eyebrow: 'DESIGN FIDELITY',
      title: '设计还原度',
      subtitle: '打开页面会先自动检查运行环境；准备好项目、入口和截图条件后再运行对比分析。',
      flowLabel: '准备流程',
      stepEntry: '入口配置',
      stepPages: '页面与状态',
      stepCompare: '对比分析',
      stepSoon: '后续',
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
      nextTitle: '接下来',
      nextBody: '本页已完成入口配置与截图条件。页面与状态映射、登录与数据准备以及对比分析会在后续接入。',
    }

    const en = {
      sidebarLabel: 'Design fidelity',
      eyebrow: 'DESIGN FIDELITY',
      title: 'Design fidelity',
      subtitle: 'The runtime environment is checked automatically on open. Prepare the project, entry points and capture settings before running a comparison.',
      flowLabel: 'Preparation flow',
      stepEntry: 'Entry setup',
      stepPages: 'Pages & states',
      stepCompare: 'Comparison',
      stepSoon: 'later',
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
      nextTitle: 'Next',
      nextBody: 'This page completes entry setup and capture settings. Page/state mapping, login and data preparation, and comparison will be added next.',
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
  max-width: 1040px;
  margin: 0 auto;
  padding: 30px 24px 56px;
  display: flex;
  flex-direction: column;
  gap: 18px;
  box-sizing: border-box;
}
.dsh-df-header { display: flex; flex-direction: column; gap: 6px; }
.dsh-df-eyebrow {
  margin: 0;
  color: var(--dsw-alias-brand-primary);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: .14em;
}
.dsh-df-title { margin: 0; font-size: 24px; line-height: 1.25; font-weight: 600; }
.dsh-df-subtitle { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 1.6; }
.dsh-df-steps {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.dsh-df-step {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 32px;
  padding: 5px 10px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  box-sizing: border-box;
}
.dsh-df-step.is-current {
  border-color: var(--dsw-alias-brand-primary);
  color: var(--dsw-alias-label-primary);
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
.dsh-df-step-soon {
  color: var(--dsw-alias-label-secondary);
  font-size: 10.5px;
  opacity: .8;
}
.dsh-df-card {
  padding: 20px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 12px;
  background: var(--dsw-alias-bg-layer-1);
}
.dsh-df-card-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 4px;
}
.dsh-df-card-title { margin: 0; font-size: 16px; line-height: 1.4; font-weight: 600; }
.dsh-df-card-index {
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  letter-spacing: .08em;
  white-space: nowrap;
}
.dsh-df-copy { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 12.5px; line-height: 1.65; }
.dsh-df-group { margin-top: 18px; padding-top: 18px; border-top: 1px solid var(--dsw-alias-border-l1); }
.dsh-df-group:first-of-type { margin-top: 14px; padding-top: 0; border-top: 0; }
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
  border-color: var(--dsw-alias-brand-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 8%, var(--dsw-alias-bg-layer-1));
  color: var(--dsw-alias-brand-primary);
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
  gap: 8px 10px;
  padding: 10px 12px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 10px;
  background: var(--dsw-alias-bg-layer-1);
}
.dsh-df-env-summary.is-success {
  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 35%, transparent);
}
.dsh-df-env-summary.is-error {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 35%, transparent);
}
.dsh-df-env-summary-text {
  flex: 1 1 240px;
  min-width: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 1.55;
  overflow-wrap: anywhere;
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
.dsh-df-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid var(--dsw-alias-border-l1);
}
.dsh-df-status {
  flex: 1 1 260px;
  min-width: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
.dsh-df-status.is-error { color: var(--dsw-alias-state-error-primary); }
.dsh-df-status.is-success { color: var(--dsw-alias-state-success-primary); }
.dsh-df-status.is-warn { color: var(--dsw-alias-state-warn-primary); }
.dsh-df-hint {
  margin: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 1.55;
}
.dsh-df-next {
  padding: 14px 16px;
  border: 1px dashed var(--dsw-alias-border-l2);
  border-radius: 12px;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 1.65;
}
.dsh-df-next-title { margin: 0 0 3px; color: var(--dsw-alias-label-primary); font-size: 13px; font-weight: 600; }
.dsh-df-next-copy { margin: 0; }
@media (prefers-reduced-motion: reduce) {
  .dsh-df-switch, .dsh-df-switch-thumb { transition: none; }
}
@media (max-width: 720px) {
  .dsh-df-inner { padding: 22px 14px 40px; }
  .dsh-df-title { font-size: 21px; }
  .dsh-df-card { padding: 16px; }
  .dsh-df-grid { grid-template-columns: 1fr; }
  .dsh-df-wide { grid-column: auto; }
  .dsh-df-project-actions { width: 100%; }
  .dsh-df-project-actions .dsh-df-button { flex: 1 1 auto; }
}
`

    function messageOf(error) {
      return error instanceof Error ? error.message : String(error)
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

    function Button({ children, onClick, disabled = false, primary = false, danger = false, autoFocus = false }) {
      return h('button', {
        type: 'button',
        className: `dsh-df-button${primary ? ' dsh-df-button-primary' : ''}${danger ? ' dsh-df-button-danger' : ''}`,
        onClick,
        disabled,
        autoFocus,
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

    function DesignFidelityPage(props) {
      const t = typeof props.t === 'function' ? props.t : (key) => key
      const pickDirectory = props.pickDirectory
      const workspaceHook = typeof props.useWorkspaces === 'function' ? props.useWorkspaces : null
      const [projectRoot, setProjectRoot] = React.useState(() => safeStorageGet(LAST_PROJECT_KEY))
      const hadRememberedProject = React.useRef(projectRoot !== '')
      const [useConfig, setUseConfig] = React.useState(storedUseConfig)
      const [loadedRoot, setLoadedRoot] = React.useState('')
      const [form, setForm] = React.useState(EMPTY_FORM)
      const [savedForm, setSavedForm] = React.useState(EMPTY_FORM)
      const [configPath, setConfigPath] = React.useState('')
      const [exists, setExists] = React.useState(false)
      const [revision, setRevision] = React.useState(null)
      const [busy, setBusy] = React.useState('')
      const [loadNotice, setLoadNotice] = React.useState(null)
      const [saveNotice, setSaveNotice] = React.useState(null)
      const [fieldErrors, setFieldErrors] = React.useState({})
      const [pendingDiscard, setPendingDiscard] = React.useState(null)
      const requestSequence = React.useRef(0)
      const [envPhase, setEnvPhase] = React.useState('checking')
      const [envReport, setEnvReport] = React.useState(null)
      const [envError, setEnvError] = React.useState('')
      const [envGateOpen, setEnvGateOpen] = React.useState(true)
      const envSequence = React.useRef(0)
      const envStarted = React.useRef(false)

      const checkEnvironment = async () => {
        const sequence = envSequence.current + 1
        envSequence.current = sequence
        setEnvGateOpen(true)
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
        setPendingDiscard(null)
        setLoadNotice(null)
        setSaveNotice(null)
        setFieldErrors({})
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
        const remembered = safeStorageGet(LAST_PROJECT_KEY)
        if (remembered !== '' && storedUseConfig()) void load(remembered)
      }, [])

      React.useEffect(() => {
        if (envStarted.current) return
        envStarted.current = true
        void checkEnvironment()
      }, [])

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
      }

      const toggleConfig = (next) => {
        if (busy !== '') return
        setUseConfig(next)
        safeStorageSet(USE_CONFIG_KEY, next ? '1' : '0')
        setPendingDiscard(null)
        setLoadNotice(null)
        setSaveNotice(null)
        setFieldErrors({})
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
        ? h('p', { className: 'dsh-df-gate' }, gateText)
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
      const saveStatus = configActive
        ? saveNotice
          ? {
            text: saveNotice.text,
            className: saveNotice.kind === 'error' ? ' is-error' : saveNotice.kind === 'success' ? ' is-success' : '',
            role: saveNotice.kind === 'error' ? 'alert' : 'status',
          }
          : dirty
            ? { text: t('unsaved'), className: ' is-warn', role: 'status' }
            : { text: '', className: '', role: 'status' }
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

      return h('div', { className: 'dsh-df-page' },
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
        h('div', { className: 'dsh-df-inner' },
          h('header', { className: 'dsh-df-header' },
            h('p', { className: 'dsh-df-eyebrow' }, t('eyebrow')),
            h('h1', { className: 'dsh-df-title' }, t('title')),
            h('p', { className: 'dsh-df-subtitle' }, t('subtitle'))),
          envSummary,

          h('ol', { className: 'dsh-df-steps', 'aria-label': t('flowLabel') },
            STEPS.map((step, index) => {
              const available = step.key === 'stepEntry'
              return h('li', {
                key: step.key,
                className: `dsh-df-step${index === 0 ? ' is-current' : ''}`,
                'aria-current': index === 0 ? 'step' : undefined,
              },
              h('span', { className: 'dsh-df-step-no' }, String(index + 1)),
              h('span', null, t(step.key)),
              available
                ? null
                : h('span', { className: 'dsh-df-step-soon' }, t('stepSoon')))
            })),

          h('section', { className: 'dsh-df-card', 'aria-busy': busy !== '' },
            h('div', { className: 'dsh-df-card-head' },
              h('h2', { className: 'dsh-df-card-title' }, t('projectTitle')),
              h('span', { className: 'dsh-df-card-index' }, '01 / 03')),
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

            useConfig
              ? h('div', { className: 'dsh-df-actions' },
                h('span', {
                  className: `dsh-df-status${saveStatus.className}`,
                  role: saveStatus.role,
                  'aria-live': 'polite',
                }, saveStatus.text),
                h(Button, {
                  onClick: save,
                  disabled: busy !== '' || !isLoaded,
                  primary: true,
                }, busy === 'saving' ? t('saving') : t('saveButton')))
              : null),

          h('aside', { className: 'dsh-df-next' },
            h('h2', { className: 'dsh-df-next-title' }, t('nextTitle')),
            h('p', { className: 'dsh-df-next-copy' }, t('nextBody')))))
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
