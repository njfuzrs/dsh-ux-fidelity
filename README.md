# dsh-ux-fidelity（UX还原度检查）

这是一个 DeepSeek Harness（DSH）Host 插件。它把一个设计 HTML 原型和一个正在运行的实现页面放进同一个无头 Chrome 里截图，生成本地差异报告；在每个差异区域上给出候选 DOM 元素，并对两边具有相同唯一可见文本的元素比较浏览器计算样式。

它是“发现并解释差异”的工具，不是自动判定最终结论的审核器。报告中的候选元素是按位置选出的，不一定就是设计稿和实现中的同一个语义组件。

## 安装与依赖

- 插件依赖 `playwright-core`，使用本机已经安装的 Google Chrome（`browserChannel: chrome`）。
- 插件可以检测运行环境：`playwright-core` 是否可加载、配置的浏览器 channel 是否能启动。缺少依赖时会显示可复制的安装命令；缺少浏览器时显示下载地址和修改 `browserChannel` 的提示。检测只读，不会自动安装。
- 安装后会多出 `design_fidelity_check`、`design_fidelity_setup` 和 `design_fidelity_environment` 三个工具。当前版本没有独立的 DSH 报告页面。
- 安装后左侧边栏会出现“UX还原度检查”入口，点开是一个逐步准备的页面。
- 如果要从本地目录重新安装，在 DSH 的 Plugins 页面选择本目录，或使用 `plugin_manager` 的 `install_bundle`，target 指向本目录。
- 在另一台机器上使用前，在插件目录执行 `pnpm install`（安装 `playwright-core`），并确认本机有可用的 Google Chrome（或配置其他已安装的 `browserChannel`）。
- 截图和报告留在本机，工具只把摘要、警告、候选选择器和同名元素的计算样式差异返回给模型。
- 浏览器执行层使用 Playwright 和系统 Chrome，不依赖 DSH computer-use，也不需要 macOS 辅助功能或屏幕录制权限。

## 页面入口与前置步骤

打开页面时会先自动执行运行环境预检：检查 `playwright-core` 是否可加载、配置的浏览器 channel 能否启动。

- 检测期间显示阻塞遮罩，不能操作页面；页面顶部也会显示正在检查。
- 通过后遮罩自动关闭，页面顶部保留“环境已就绪 · 浏览器 channel: …”和“重新检测”入口。
- 未通过时，遮罩弹窗逐项显示检测结果、可复制的安装命令或官方下载地址；如果检测请求本身失败（例如接口错误、超时），则单独显示请求错误，不把它误报成“环境未就绪”。
- 两种失败情况下都可以“重新检测”，也可以点“查看配置”先进入页面；运行环境未就绪时不能启动对比。
- 检测只读，不会自动安装依赖或浏览器。

接下来是入口配置：

1. 决定是否使用项目配置。“使用项目配置”开关默认打开，页面会记住上次选择。
2. 开关打开时，确定项目根目录并点“读取配置”。项目根目录是 `dsh-ux-fidelity.config.json` 的读写位置，不会启动服务。页面默认带出上次使用的项目；首次使用时，如果 DSH 里只有一个工作区会自动填入；有多个工作区时从“DSH 工作区”列表选择；也可以点“选择目录”或输入绝对路径。monorepo 里的子项目请选择到具体项目目录。点“读取配置”后，页面从项目根目录的 `dsh-ux-fidelity.config.json` 读取已有值；文件不存在时显示默认值。关闭开关或把项目根目录留空时，页面不读写配置文件，下面的入口和截图条件只在当前页面生效。
3. 填写设计稿地址、实现页面地址和截图条件。只有打开开关并读取配置后才能保存；两个地址都是必填项，必须是绝对路径、`file://` URL 或 `http(s)` URL。

页面顶部是流程条：左侧标明 **入口配置 → 页面与状态 → 对比分析**，右侧固定放流程操作按钮。第一、二步点“下一步”进入下一步，第三步点“开始对比”运行，完成后按钮变为“重新对比”；第二、三步都可以用“上一步”返回修改。左侧步骤标签也可以直接点击切换：切换到后面的步骤时仍会校验当前步骤的必填项和 JSON 格式，返回前面的步骤不受校验限制；对比运行期间不能切换步骤。“保存配置”是配置表单的动作，留在入口配置区域内，不占流程按钮的位置。

第二步是页面与状态，均为可选项：

1. 可以填写设计稿和实现页面的选择器，只比较该选择器匹配的元素；留空时比较整个视口。
2. 可以分别填写设计稿和实现页面的动作 JSON 数组（`click`、`fill`、`press`、`waitFor`、`wait`），在截图前依次执行，让两边进入同一个状态；留空时不执行动作。

第三步是对比分析：

1. 页面先展示本次对比的文件入口、截图条件、比较区域和动作数量。
2. 点“开始对比”后，页面通过 Host 路由调用与 `design_fidelity_check` 相同的引擎：启动本机无头 Chrome、分别截图、生成报告。运行需要运行环境检查已通过。
3. 完成后显示差异像素、差异区域、样式差异和警告，并自动在页面内的报告查看器中打开报告；关闭后可以点“查看报告”再次打开。报告通过带认证的本机路由加载；截图和 `result.json` 也保留在报告目录。如果项目配置有未保存修改，本次对比直接使用页面当前填写的值，不会写入配置文件。

报告查看器使用页面内的对话框和 iframe，而不是 `target="_blank"`。Desktop 的页面运行在 `dsh-app://` 下，新窗口到该协议的链接会被主进程直接拒绝（`setWindowOpenHandler` 只对外部 http(s) 链接做系统浏览器跳转），所以原来的“查看报告”链接点击后没有反应；页面内加载则复用当前页面的认证上下文，也能避开浏览器对非用户手势弹窗的拦截。

页面状态保存在插件的内存 store 和当前标签页的 `sessionStorage` 中。切到“对话”或其他侧栏页面再回来，项目目录、入口、截图条件、选择器、动作、当前步骤、字段提示和最近一次对比结果都会保留；对比在后台完成时，回到页面也能直接看到结果。关闭窗口或重启 DSH 后这类临时状态会清空，已保存的项目配置仍会按原逻辑读取。

`design_fidelity_check` 在启动浏览器前会先做同样的环境检查；不满足条件时直接返回包含安装命令或下载地址的明确错误，不会创建不完整的报告目录。`cli.js` 也使用同一预检。

环境检查也可以由 Agent 通过 `design_fidelity_environment` 读取：

- 不传参数，返回 `{ ok, browserChannel, checks }`，`checks` 中每项包含 `id`、`status`、`message`、`detail`、`installCommand`、`downloadUrl`。
- 只读，不安装依赖或浏览器，也不运行对比。

配置也可以由 Agent 通过 `design_fidelity_setup` 读写：

- `action: "read"` 读取项目配置。
- `action: "save"` 合并保存字段；省略字段保留原值。合并后的配置必须同时包含有效的设计稿地址和实现页面地址。

页面和这个工具使用同一份校验和读写逻辑。配置文件位置固定为项目根目录的 `dsh-ux-fidelity.config.json`。

页面读取配置时会记录文件的 revision，保存时把它带回去；如果配置在此期间被另一个页面或 `design_fidelity_setup` 更新，保存会返回冲突并提示重新读取，避免静默覆盖。页面上有未保存修改时，重新读取或切换项目会先要求确认。

侧边栏入口通过 DSH Client 插槽注册。如果安装后在当前窗口没有看到入口，刷新或重开一次 DSH 窗口。

## 调用示例

先让设计稿和实现页面都在本机可以打开：应用可以启动在本地，也可以是开发环境/线上 URL。插件不负责启动服务，也不负责登录。

整体页面对比：

```json
{
  "designUrl": "/absolute/path/to/design.html",
  "appUrl": "http://localhost:5173/page",
  "width": 1440,
  "height": 900
}
```

先进入同一个状态，再比较两个区域：

```json
{
  "designUrl": "file:///absolute/path/design.html",
  "appUrl": "http://localhost:5173/page",
  "designSelector": "main",
  "appSelector": "[data-page='profile']",
  "designActions": [
    { "type": "click", "selector": "button[data-tab='profile']" },
    { "type": "waitFor", "selector": "[data-screen='profile']" }
  ],
  "appActions": [
    { "type": "click", "selector": "button[role='tab']:has-text('个体分析')" }
  ]
}
```

当前支持的动作：

- `click`：点击元素。
- `fill`：向输入框填入文本。
- `press`：向元素或页面发送按键。
- `waitFor`：等待元素进入 `visible` / `hidden` / `attached` / `detached`。
- `wait`：等待固定毫秒数。

动作使用的是 Playwright 选择器/定位器语法。工具会在视口截图前把页面滚回顶部；如果指定了 `designSelector` / `appSelector`，则比较该元素的截图。

也可以不经过 DSH，直接运行引擎：

```bash
node cli.js --design /absolute/path/design.html \
  --app http://localhost:5173/page \
  --reports-root ./dsh-ux-fidelity-reports
```

本地开发：

- `pnpm install`：安装 `playwright-core`。
- 目录与插件名为 `dsh-ux-fidelity`，`package.json`、`cordis.patch.yml`、Client 模块 id 和路由前缀保持一致。
- `npm run check`：对全部 `.js` 文件做语法检查。
- `npm test`：运行单元测试和基于 `fixtures/` 的 Chrome 冒烟测试（本机没有 Chrome 时冒烟测试自动跳过）。
- `npm run smoke`：只运行 Chrome 冒烟测试，用 `fixtures/design.html` 和 `fixtures/app.html` 生成临时报告并校验产物。

## 输出

每次检查会生成一个目录，主要包含：

- `report.html`：并排截图、差异图、同名元素的精确样式差异、差异区域、候选元素和候选样式差异。
- `result.json`：所有结构化结果，包括采集条件、警告、同名元素样式差异和每个区域的候选元素。
- `design.png`、`app.png`、`diff.png`：原始截图和差异图。

报告会明确列出 4xx/5xx 请求、请求失败、console error 和页面异常。它们不能直接被判定为还原度问题，但在这些问题存在时，截图差异可能来自数据或状态不一致。

## 当前限制

- 两边必须显示相同的数据和业务状态。插件不会自动匹配数据、登录账号、路由或权限。
- 当前配置只覆盖入口地址和基础截图条件；页面/状态映射目前只支持选择器和动作 JSON，还没有启动命令、登录态和数据就绪检查；这些准备步骤完成前，不要直接把差异当成最终还原度结论。
- 保存配置要求两个入口地址都有效，不能只保存半成品；如果目录中选择的配置尚未创建完整，先补全这两个地址再保存。
- 同名元素样式对比只使用可见文本或 `aria-label` 在两边都唯一出现的元素。重复标签（例如多个“查看详情”）、非文本组件和容器不会自动配对；因此它的结果不是完整的样式差异清单。
- 第一版只做视口或单个选择器元素截图；没有整页滚动拼接，也没有视觉对齐/搜索最佳偏移。差异从截图左上角开始比较。
- 像素差异只统计 RGB 最大通道差大于阈值的像素；阈值默认 16。阈值以下的颜色差异只有落在同名文本元素上时才会出现在计算样式对比里。
- 候选元素通过几何位置选取。它可以帮助定位，但不等同于自动建立设计稿与 DOM 的语义对应关系，也不自动给出 React/Vue 源码位置。
- 依赖 Google Chrome。没有 Chrome 的环境需要自行接入可用的 Chromium/Chrome channel。
- 登录态、测试数据、深色主题、多语言、不同 DPR 都需要通过参数或动作显式准备；当前版本只接受统一视口、统一 locale 和 `prefers-color-scheme`。

## 配置

`cordis.patch.yml` 中的 `config` 可以调整：

- `browserChannel`：默认 `chrome`。环境检查和对比都使用这个值。
- `threshold`：默认 `16`。

## 下一步方向

继续补齐登录态、数据准备、启动命令和更多页面/状态映射能力；之后再考虑业务数据归一化、组件级采集入口、DSH 内报告面板（当前为独立 HTML 报告）、批量页面检查和 CI 集成。
