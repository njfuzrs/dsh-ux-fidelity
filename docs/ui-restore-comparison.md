# dsh-ux-fidelity 与 dsh-ui-restore 对比分析及改进清单

- 分析日期：2026-12-16
- 本文对象：
  - 当前插件：`dsh-ux-fidelity`（本仓库，version `0.1.0`）
  - 参考插件：`/Users/zhourusheng/.dsh/profiles/desktop/node_modules/dsh-ui-restore`（`dsh-ui-restore@0.11.0`）
- 分析范围：两边的 Host 工具、Client/预设入口、浏览器采集、像素差异、计算样式/契约探针、报告、配置/档案、基线与知识沉淀、Agent 集成、测试与发布结构。
- 结论：两个插件定位不同，不能整体替换。`dsh-ux-fidelity` 的自动双端探索、状态配对、人工确认、页面交互和安全限制是独有优势；`dsh-ui-restore` 在**契约化期望、报告输出与外部消费、run 内基线截图对比、项目档案化和 Agent 方法化**上功能更完整，值得分层评估。这些能力是否引入要按真实需求和代价判断；报告输出形态更多，不等于我们都应补齐。对方的基线只是 run 内 CLI 的截图对比，不等于已验证的跨 run 回归（见 2.5）。

---

## 1. 定位对照

| 维度 | dsh-ux-fidelity（我们） | dsh-ui-restore（对方） |
| --- | --- | --- |
| 核心目标 | 发现并解释设计稿与实现页面的视觉/样式差异 | 把前端 UI 还原做成可复用的多智能体实现与验收闭环 |
| 最终产物 | 差异报告、候选 DOM、同名文本计算样式差异、配对列表 | 项目档案、截图、像素/属性/几何证据、复合 verdict 报告、评审/规则证据 |
| 默认是否判定通过/失败 | 否，明确是「发现并解释差异」的工具 | 是，`ui_report` 输出 `summary.verdict = pass / fail` 的复合判定 |
| 使用方式 | DSH 侧边栏页面 + Host 工具 | Host 工具 + 5 个 Agent 预设 + 包内自动注册 skill |
| 页面状态获取 | 双侧自动探索真实点击路径，自动/模型辅助配对 | 由档案/设计源/`ui-spec` 和 Agent 准备的 URL + 动作驱动，不自动建状态图 |
| 证据定位 | 像素差异区域 + 按几何选出的候选元素 + 同文本元素样式对比 | 归一化像素分数 + 契约属性对比 + 几何断言 + 审计问题 + 风格指标 |
| 报告 | 单 HTML，页面内 iframe 查看 | Markdown + HTML + 自包含 inline HTML，可选 SARIF/JUnit，可带基线/评审/判定段 |
| 运行产物位置 | DSH profile 目录下的报告根 | 工作区 `output/ui-restore/<run>/` |
| 权限与安全 | 探索时限制为浏览型 GET/HEAD/OPTIONS、禁跨站导航、隔离 WebSocket、跳过提交型操作 | 工作区路径限制、只读验收预设（工具组合，不是权限边界）、规则命令只来自档案（命令本身不是沙箱） |

三个贯穿后续所有改进的前置原则：

1. **像素比较先保持原始坐标；确需变换时，再连同 DOM 证据一起设计**：不做缩放或居中对齐，尺寸不同的未比较区域单独报告（详见 2.1）。只有将来引入 DPR、fullPage 等会改变图像坐标与 CSS 坐标对应关系的采集能力时，才必须同步改造全部坐标消费者，不能只改 diff。
2. **契约要接受「设计选择器 ≠ 实现选择器」**：不能直接照搬对方单一 `selector` 的 ui-spec（详见 2.2）。
3. **持久化、基线与受管报告查看遵守现有 profile 隐私边界与路由鉴权；自包含导出是显式的离界动作**：不能为了功能把报告根强制迁到工作区，或绕开现有 token/owner 校验。导出文件一旦脱离报告目录，就不再受报告路由的 owner 鉴权保护，必须由用户主动触发并说明内容范围（详见 2.3、2.4、2.5）。

---

## 2. 对方值得学习的具体机制

以下按「对方实现 → 我们现状 → 建议与落地约束」记录。

### 2.1 像素比较的画布对齐与量化结果

**先给结论**：不建议把“缩放到设计画布再比较”和全局 `score` 作为当前插件的改进项。我们比较的是同一浏览器、同一视口和 DPR 下的设计 HTML 与实现 HTML，默认截图本来同像素尺寸，缩放没有收益；尺寸不同通常正是要发现的布局或内容问题，缩放会把问题归一化，居中还可能制造新差异。量化字段大多已经存在或是同义重命名。建议保留原始逐像素比较，把“哪些区域没有参与比较”说清楚；DPR、fullPage 作为独立采集能力评估，不与画布对齐捆绑。

**对方实现**：`lib/diff.js` 的 `diffImages`

- 按设计画布尺寸将截图等比缩放（`resampleRgb`），居中放到设计画布上再比较。
- 返回 `score`、`diffRatio`、`mismatchPixels`、`totalPixels`、`scale`、`canvas`。
- 记录 `sizeMismatch`：设计尺寸、截图尺寸、缩放后尺寸、偏移、`aspectDelta`、是否不匹配。
- 先 `compositeOnWhite` 处理 RGBA 透明通道再比较 RGB。
- 区域发现支持 `minRegionPixels` / `maxRegions`（`findRegions` 内部使用 `minPixels` / `maxRegions` 默认值），统计 `droppedRegions` / `droppedPixels`。
- 生成热力图 `diffPng` 和左右对照图 `sideBySidePng`。
- 像素判定 `pass = diffRatio <= threshold`，阈值来自语义化的 `1 - score`。

**我们的现状与已核实事实**：`lib/core/inpage.js:19` 的 `analyzeImages`

- 宽高取两张图的最小值，从左上角开始只比较重叠区域；尺寸不一致时产生 warning，不缩放。`lib/core/engine.js:240-278` 已输出 `changedPixels`、`totalPixels`、`differencePercent`、两侧截图尺寸和精确的 `dimensionsMatch`。其中 `totalPixels` 是重叠区面积，尺寸不同的那部分没有进入量化。
- 设计和实现共用同一 `contextOptions`（`lib/core/engine.js:139-149`），DPR 固定为 1；两侧都没有 selector 时，同一视口截图的像素尺寸必然相同。本地当前保留的 12 份 `result.json` 也全部是 viewport 模式、DPR 1、`dimensionsMatch: true`。样本很小，不能据此估计发生率，但符合代码结构；主要可能遇到尺寸分支的是 selector 模式和未来增加的 fullPage。
- 报告已经三分栏并排展示设计、实现、差异三张图（`lib/report/report.js:208-224`）；没有拼成一张 `sideBySidePng`，但不存在“看不到左右对照”的空缺。
- `differencePercent` 已经是超过阈值的像素占比；`region.score` 是区域差异能量和，与“整体相似度”不是同一量纲。再加一个 `score = 1 - diffRatio` 没有新增信息，还会与 `region.score` 混淆。
- `totalRegionCount` 已返回，展示区域数也已知，`droppedRegions` 可以相减得到；真正没有直接汇总的是被截断区域包含的 changed pixels（`droppedPixels`）。当前 12 份样本均未发生区域截断，这只能算低优先级的覆盖透明度补全。
- 浏览器上下文固定 `deviceScaleFactor: 1`（`lib/core/engine.js:141`、`lib/exploration/explore.js:238`），`captureSide`/`captureTarget` 只有 viewport 或单个 selector 模式，没有 DPR、全页截图参数；报告元信息写死“DPR 1”（`lib/report/report.js:190`）。
- 当前报告目录的 36 张 PNG 中，设计/实现输入图都是 RGB；其余 RGBA 图 alpha 也全为 255。现有链路产出不透明截图，比较前合成白底不会改变当前结果，只有将来支持透明图源时才有意义。

**受控反例**：直接调用参考实现的 `diffImages`（纯色合成 PNG，默认 tolerance 24）得到下列结果。它们证明机制存在，不代表真实项目中的发生率：

| 合成样例 | 未缩放、左上重叠差异率 | 对齐后 `score` | 对齐后 `diffRatio` | 发生了什么 |
| --- | ---: | ---: | ---: | --- |
| 设计 400×240，实现按同样布局整体放大 10% 到 440×264 | 17.36% | 99.92% | 0.08% | `scale=0.9091` 把几何差几乎消掉；宽高比相同，`sizeMismatch` 仍为 `false` |
| 设计 400×300，实现 400×200，顶部 200 像素完全一致 | 0 | 49.42% | 50.58% | 参考实现居中，`offsetY=50`，原本一致的内容整体下移后产生差异 |
| 设计 400×300 纯色，实现 400×400，顶部 300 像素完全一致、下方多 100 像素 | 0 | 75% | 25% | `scale=0.75`、`offsetX=50`，多出的高度被改写成两侧空白边，而不是“实现独有区域” |
| 1440×900 页面只消失一个 120×40 的色块 | 0.37% | 99.63% | 0.37% | 全局分仍很高，但不能说明消失的色块不重要 |

在两侧本应以同一 CSS 像素尺寸呈现的前提下，第一条说明缩放能掩盖真实的几何差，并且对方 `sizeMismatch.mismatch` 只检查宽高比，不能替代我们精确的尺寸比较；第二条说明居中对齐会给顶部对齐的活页面制造假差异；第三条说明 fullPage 高度差不应靠缩放量化，应该单列“实现独有面积”；第四条说明 `score` 只能描述超过阈值的像素有多少，不能当还原度或严重度。第二、三例中原来只比较重叠区得到 0 也不正确——正确做法是报告未比较面积，而不是用缩放或平移让它产生一个看起来完整的分数。

**建议与落地约束**：

- **不把 contain 缩放对齐加入默认或可选功能**。当前保留左上角原始像素坐标和现有 `threshold` 语义；如果未来要支持固定尺寸的静态设计图片，或用户明确要比较不同采样比例的两张已有图片，再把它做成分离的模式，先显式声明“比较的是缩放后的内容”，并同时保留原始尺寸、原始像素和未缩放证据。不能用对齐后的单一分数替代原结果。
- **先补“比较边界”而不是“对齐”**：尺寸不一致时继续只对重叠区做像素比较，另外单列 `comparedArea`、设计独有面积、实现独有面积及占各自截图比例；它们不算 changed pixels，也不混入百分比分母。这样既不制造假差异，也不会像当前只给 warning 那样让用户忽略没有被比较的区域。报告应保留两侧原始像素尺寸和 selector/viewport 采集模式。
- **量化只保留一套有明确语义的字段**：`changedPixels`、`totalPixels`、`differencePercent` 足够表达当前像素差；不新增全局 `score`，不新增 `pass` / 通过线，也不把现有通道阈值和比例阈值混用。若下游确实需要机器友好的比例，沿用或明确声明一个规范字段即可，不同时存在 `score` / `diffRatio` / `differencePercent` 三套近义值。
- **截断覆盖按需补**：保留 `totalRegionCount` 与展示数；可顺手加“前 N 个区域覆盖了多少 changed pixels / 占全部 changed pixels 的比例”，`droppedRegions` 无需单独加。当前样本没有触发截断，这项排后。`sideBySidePng` 主要只有导出/分享价值，现有报告已能并排查看；白底合成只对透明输入有意义，两者都不作为当前必需项。
- **DPR 与 fullPage 是独立采集能力，不是画布对齐的前提**：两侧同 DPR 时按原始像素比较即可，不需要缩放；若配置不同，应把采集条件设成一致，而不是靠缩小归一化。fullPage 的文档高度差本身就是待报告差异；与 selector 同时传入要明确定义优先级和实际模式。还需定义 fixed/sticky、懒加载、滚动位置对探索截图、配对缩略图和重放的影响；这些都不是一个 `fullPage: true` 参数就能自动解决的。
- **只有实际引入 DPR 或 fullPage 时，才需要坐标联动改造**，且不是对齐变换：`lib/core/engine.js:164-171` 用 `diff.regions[].bbox + captureOrigin` 生成文档坐标；`captureOrigin` 在 viewport 模式是 `scrollX/scrollY`，selector 模式是元素文档位置 `rect.left/top + scrollX/Y`（`lib/core/engine.js:430-449`）。DPR 模式下需从原始截图 px 除以 DPR 得到 CSS 偏移，再结合滚动/元素原点到文档坐标；fullPage 则以文档原点计并单独定义滚动语义。必须覆盖 `mapCandidates`（`lib/core/engine.js:554-565`）、`collectTextElements` 的 `area`（`lib/core/engine.js:178-190`）和样式 finding 的 `imageBox`（`lib/core/engine.js:675`）。只改截图不改这些消费者会让候选元素、文本样式筛选和样式坐标一起错位；测试应覆盖 DPR=2、全页截图、selector/viewport 混合及非零滚动，以及文本 area / 样式 box-line 坐标。

---

### 2.2 可验证的期望契约、属性归一化和几何断言

**对方实现**：`lib/spec.js`、`lib/probe.js`

- `ui-spec.json` 声明元素选择器、期望计算样式属性、可选几何断言 `expect`。
- 属性校验知识库：
  - 长度类：数值按 px，或带单位字符串，支持容差；
  - 颜色类：hex/rgb/rgba/hsl/hsla/常用关键字归一化；
  - 数值、关键字、阴影、字体族、长度或关键字分别有比较规则。
- `element.properties` 支持显式期望值；比较输出 `expected/actual/delta/deltaText/severity/pass`。
- `selectorMisses` 记录选择器找不到的期望元素，不静默跳过。
- 几何断言：`bbox`（宽高必有，x/y 可选，带 tolerance）、`withinViewport`、`noOverlap`（与指定选择器）、`notClipped`、`visible`。
- 审计模式 `pageAudit`：溢出（scrollWidth/clientWidth 等）、超出视口、硬编码颜色（inline style）、图片缺 alt、交互元素无可见焦点样式、大块空容器（潜在空态），以及页面色板/字号/间距分布统计。

**我们的现状/问题**（已核对当前代码；`lib/core/engine.js:604` 的 `buildStyleFindings`、`lib/core/inpage.js:447` 的 `collectTextElements`）

- `design_fidelity_check` 已有 `designSelector`、`appSelector` 和分离的 `designActions`、`appActions`（`lib/index.js:729-732`），但选择器目前用于裁剪截图或限定采集区域，不能把一对组件保存成可复用检查，也缺少基于这对组件的属性比较。因此不是“没有显式选择器配对”，缺的是可复用的语义绑定和断言。
- 自动样式证据只比较两侧各自唯一的可见文本或 `aria-label`（`lib/core/engine.js:619-673`）：重复文本组会被整组跳过；没有自身文本/`aria-label` 的非文本元素不会被采集；只承载子元素文本的容器没有自己的样式条目。带唯一 `aria-label` 的图标按钮**会**进入比较，并非所有图标按钮都会被跳过。
- 样式比较是原始字符串严格相等（`diffStyleObjects`），没有类型化、容差、严重级别。
- 区域卡片的样式差异只比较两边第一个几何候选（`lib/core/engine.js:225`），只是提示，不具备语义可靠性。
- 没有显式检查的持久化 schema、缺失选择器报告、几何断言和页面审计模式。现有配置有 revision 并发保护，未来契约文件必须同样明确路径边界、校验和版本规则。

**本轮复核数据**（2026-12-16；本机小样本，非用户调研，无人工真值标注）：

- 合成夹具 700×420，用当前 `comparePages` 实跑：同时改第二个同名“查看详情”按钮的背景、无名称图标按钮的背景和卡片容器圆角后，像素差异 6423px（2.185%）、3 个区域，但 `styleFindingCount = 0`。把带 `aria-label="收藏"` 的图标按钮改色，则自动报出 1 个样式 finding。这验证了覆盖盲区和带名称图标会被采集的边界，只证明机制，不证明发生频率或业务重要性。
- 一份真实原型（`mental-3.2-prototype-v2.html`）全文档：`collectTextElements` 采集 143 个候选、94 个不同文本；28 个重复文本覆盖 77 个候选（约 54%），按唯一性条件都不会进入自动样式比较。这是一份设计稿的统计，不能外推普遍比例，也未判断这些候选是否重要。
- 同一 Chrome 对 28 对等价或近似等价的 CSS 写法取 `getComputedStyle`：22 对输出已相同（hex/rgb/hsl/关键字及 alpha、padding 的 rem/em/% 解析、font-weight、引号字体族、box-shadow 空格等）；仍有 `color(srgb 1 0 0)` 对 `#ff0000`、`line-height: normal` 对 `24px`、`transform: translate(0,0)` 对 `none` 等差异。常见书写差异大多已由浏览器归一化，归一化的主要价值是处理“手写期望值 vs computed 值”和少量现代 CSS 表示，而不是重做两套 computed style 的格式。
- 本机 profile 已有 13 份 `result.json`，按结果内容去重后 12 份，共 129 个唯一的（文本、属性、design 值、app 值）差异项。70 个颜色差异全部是实际数值不同，没有仅因语法不同产生的；没有 ≤0.5px 的数值差；有 12 个 ≤1px，其中含 `font-size: 14px → 13px`、`16px → 17px`、`border-width: 1px → 0px`。在这个样本上，颜色归一化没有消除任何现有差异；统一 1px 容差反而会吞掉真实差异。样本来自同一项目和 fixture，不能外推。
- 受控几何页面：被透明层覆盖的按钮 `checkVisibility(...) = true`，但 `elementFromPoint` 返回覆盖层；角标与按钮包围盒有 315px² 的预期重叠；横向滚动容器 `clientWidth = 200`、`scrollWidth = 600`。这说明 `visible`、`noOverlap`、`notClipped` 等有多种都说得通的语义，必须先定义；没有真实页面误报率数据。
- 目前没有：用户需求与重复使用频率、写一组检查的耗时、设计变化后的维护成本、几何断言真实误报率、增量缺陷发现率。因此 2.2 的收益和优先级是待验证假设；原有“验收”只是功能正确性验收，不等于使用价值验证。

**价值判断与建议落地顺序**：

1. **先验证，优先做“显式语义绑定”，不要把“字面期望契约”作为第一形态。** 最值得验证的增量是：把已确认的设计元素与实现元素绑定保存为可复用检查（id、状态作用域、`designSelector`/`appSelector`、两侧各自动作或稳定状态引用），在同一状态比较两侧实时 `getComputedStyle`，给出 design/actual/delta（不需要用户先写死期望值）。它补的是自动证据的盲区，保持我们“发现并解释差异”的默认定位。实现前先在真实页面测：相对自动证据新增多少真缺陷、误报多少、制作耗时、页面改动一次后还能复用多少。若这些数据不成立，就不应扩成完整契约体系。
2. **字面期望值只作为可选验收模式。** 设计稿会变，从设计采样后固化等于复制一份可能过期的真相；采样值还可能只是设计稿的实现细节。只有需要跨时间比较、交接或明确验收意图时才提供字面期望。若设计侧、实现侧各有期望，必须分侧字段，不能共用一个 `assertSide`。若保存来源，应记录来自设计采样还是手写、时间、设计稿/配置版本，并可用哈希标 stale；哈希只能说明契约变了，不能说明它仍正确。
3. **schema 必须先处理状态和匹配歧义。** 状态作用域要用当前 API 的方式分开 `designActions`/`appActions`，不要写成两侧共用的单个 `actions`（两侧 DOM 不同，动作通常不能共用），并记录会影响结果的 viewport/locale/colorScheme 或引用稳定的分析状态。同一选择器可能在多个状态、隐藏元素或重复元素中命中，必须明确是报错、全部检查还是取第 N 个；不能静默 `querySelector` 取第一个。缺选择器要按设计侧/实现侧记 `selectorMisses`。检查不能依赖当前临时生成的分析配对 id。第一版绑定形态示意（字段名待定，字面 `expect` 为可选，且不含几何断言）：

```json
{
  "id": "hero-card",
  "scope": {
    "designUrl": "/design",
    "appUrl": "/app",
    "designActions": [],
    "appActions": []
  },
  "designSelector": "[data-design-id='hero']",
  "appSelector": ".hero-card",
  "compare": {
    "properties": ["backgroundColor", "fontSize", "borderTopLeftRadius"],
    "tolerance": { "length": 0.5 }
  },
  "expect": {
    "app": { "backgroundColor": "#ffffff" }
  }
}
```

4. **类型化比较只做窄而明确的子集。** 采用属性白名单，支持浏览器规范化后的颜色/长度数值和显式容差；手写期望值优先借助浏览器上下文规范化，不自己造通用 CSS 解析器。不承诺 `em`/`%` 跨上下文换算、`line-height: normal`、简写展开或字体实际渲染。输出 design/expected/actual/delta、比较口径和未比较项，不自动算总 pass。`severity` 如保留只能由用户指定，不能当置信度。容差必须按属性显式设置，不能用一个全局 1px。第一阶段不应建设“颜色/长度/阴影/字体归一化知识库”。
5. **几何断言拆开，定义清楚再上。** 选择器存在/缺失最便宜可靠；显式 `bbox` 其次，但应取设计侧同状态的值或给明确容差，不能写死在动态内容上。`withinViewport`、`notClipped`、`noOverlap`、`visible` 要分别写清视口/滚动容器、可滚动与有意裁切、成对指定且允许豁免的 overlap、CSS 可见与遮挡/可交互的区别。没有固定夹具和真实页面误报率前不做“全套几何断言”；`noOverlap` 不能定义成全局“任意两个元素不得相交”。
6. **审计模式不并入 2.2 核心。** 溢出、缺 alt、硬编码颜色、焦点样式、空态等属于通用可访问性/lint，和“设计↔实现对等性”不是一类，容易重复现有工具且语义复杂。等有明确需求再独立评估。
7. **报告与默认行为。** 报告/结果把自动像素区域、同名文本样式证据和显式绑定检查分栏；显式检查显示两侧选择器、状态、比较属性、design/expected/actual、容差和 `selectorMisses`。不能把“显式绑定通过”变成“UI 通过”，仍不默认输出整体 verdict，也不改变现有 `threshold` 语义。只有持久化字面契约时才需要规范化内容哈希（排除哈希字段自身或放 sidecar）和旧结果的 stale 标记。

---

### 2.3 证据来源、产物完整性与路径边界

**先给结论**：这一节真正值得借鉴的是“来源可追溯”和“固定产物完整性”，不是“抗篡改”。`dsh-ui-restore` 的阈值锁定、档案/评审/规则哈希都服务于 `ui_report` 的 pass/fail 与门禁：证据与当前档案或设计包不匹配，就不应继续用于判定。我们默认只展示差异和警告，不输出 verdict、不执行规则，直接照搬这些机制容易只得到记录字段而没有对应的决策收益。建议当前只做低成本部分：记录实际生效条件、直接关联分析与报告、校验固定产物是否完整；截图哈希、配置 revision 绑定和哈希 manifest 等，待共享报告、基线或 CI 验收有明确需求后再做（见 P1-6）。同目录 SHA-256 只能核对字节是否与记录一致，不能称为“抗篡改”。

**对方实现**：

- 阈值/容差锁定：`ui_diff`、`ui_report` 只从档案 `thresholds.score` 和插件配置取有效值；调用参数里的 `threshold` / `tolerance` 被忽略并写 warning，同时保存 `declared` 与 `effective`。
- 证据身份：工具在 `meta.json` / `diff.json` 写入会话信息、cwd、工具调用 id、时间、设计稿/截图 SHA-256；`buildEvidence` 在工具执行时聚合。
- 档案哈希绑定：规则结果 `rules.json` 必须记录当前档案 `profile.hash`，否则门禁不认可；档案或规则结果过期可被发现。
- 设计评审哈希绑定：`ui_review` 自动计算 `<run>/design` 设计包 SHA-256，`design-review.json` 带 `designHash` 与 `reviewer`；报告校验哈希是否匹配。
- 报告资产校验：`validateReportAssets` 检查 Markdown/HTML 引用的图片存在且字节数 > 0，缺失/空文件写入 warnings 和 `meta.reportAssets`。
- 所有工具输入/输出限制在工作区内（`assertWorkspacePath`）；设计评审哈希不跟随符号链接，只排除设计包顶层的 `review/` 目录。
- `knownIssues` 在档案、`meta.profile`、`diff.profile`、`probe.profile` 的条数不一致时产生 warning。
- 上述哈希和计数用于发现旧证据或档案不一致，不是密码学签名：没有独立可信存储或密钥边界，有写权限的一方可以连同哈希一起改写。路径限制是另一项独立保护，由路径解析、realpath 边界和工具输入约束实现，不能由哈希代替；`knownIssues` 条数检查依赖其档案体系，我们目前没有对应概念，不应为设想中的副本一致性增加告警。

**我们的现状与已核实问题**：

- `lib/core/engine.js` 的 `result.json` 已记录 `generatedAt`、`capture`、`input`、两侧元数据、各阶段耗时和 warnings（`lib/core/engine.js:247-295`），结果 schema 已有 `version: 1`；`reportPath` 是工具返回值，不在 `result.json` 内。没有截图/配置哈希或插件版本。
- 页面分析的 `analysisId`、`designId`、`appId` 与对比记录在 `debug.json` 中，但对比结果 `result.json` 没有直接写入这些字段。`debug.json` 的对比记录也不带显式 `reportPath`，与具体报告只能靠目录和记录顺序关联，因此可追溯性存在但不直接；工具摘要也不返回这些元数据。
- `design_fidelity_check` 使用 `threshold: input.threshold ?? config.threshold`（`lib/index.js:726-740`）。这里的 `threshold` 是 1–255 的每像素通道差，不是 0–1 通过线；不存在“覆盖阈值绕过 verdict”的问题。`capture.threshold` 已记录实际生效值，缺少的是来源标记，不是门禁。
- `lib/config/project-config.js` 的 revision 是对配置文件原始文本的哈希，用于写锁冲突检测。页面可使用尚未保存的表单值分析，直接工具也有自己的调用参数；因此分析条件不一定等于某个配置文件 revision，不能直接把 revision 当作“本次参数来源”。
- 报告写盘后没有校验图片和 JSON 是否存在、非空、可解析。
- 跨重启的分析重放依赖内存快照，磁盘没有分析 manifest；这是持久化/重放能力（P0-3、2.5），不是证据完整性校验的前提，本节不重复设计它。
- `debug.json` 记录最近 100 次对比尝试和模型状态，但不记录截图哈希。

**本轮只读复核（2026-12-16）**：

- 本机报告根有 13 份 `result.json`：13/13 的 `report.html` 与三张图片存在且非空，未发现缺图；13/13 均无 `sha256`、`analysisId`、`designId`、`appId`、配置哈希等字段；13/13 的 `capture.threshold` 都是 16。这是本机开发/测试样本，没有观察到缺图或阈值变化，不能据此推断真实发生率或用户是否需要调整阈值。
- 15 份 `debug.json` 都含 `analysisId`，其中 14 份有 `comparisons`；没有显式 `reportPath`。所以“result 没有绑定”的说法准确，但“分析、配对信息完全断链”不准确。
- 对报告根 272 张 PNG（66,336,963 字节）做 30 次 SHA-256，本机中位总耗时约 19.12 ms。计算和存储成本可忽略，成本主要是字段设计、校验逻辑、兼容和维护。

**建议与落地约束**：

- **把“证据链”收窄为“来源记录与产物完整性”。** SHA-256 证明的是字节与记录一致，不证明状态选对、配对正确或差异算法正确；同目录记录也不构成防恶意篡改的安全边界。若未来报告被用作外部验收依据，需要另行设计签名或独立可信锚点，不能用当前元数据代替。
- **只补最小、有人使用的来源信息。** 保留现有 `capture`/`input`/耗时，增加插件版本、浏览器实际 channel/版本和本次运行标识。页面分析的结果直接写入 `analysisId`/`designId`/`appId`；直接 `design_fidelity_check` 没有分析与配对，生成局部 `runId` 即可。不要把 cwd、session id 默认写入对外报告，它们增加隐私暴露，却没有当前的消费场景。
- **配置来源分清三种概念。** `lib/config/project-config.js` 的 revision 是文件冲突检测用的原始文本哈希；实际条件来自页面表单、项目配置或工具参数；用于复现的是规范化后的生效条件快照及可选内容哈希。只有确实从某版配置文件读取且未被表单改写时，才能记录该 revision 作为来源；未保存修改、直接调用和插件默认应分别标记来源。若以后记录配置来源并做比较，配置变化时旧报告仍是当时条件的真实记录，应仅提示“基于旧配置”，不要自动判为无效。
- **不锁 `threshold`，也不为正常覆盖发 warning。** 保持 1–255 和逐次覆盖语义，`capture.threshold` 继续记录实际生效值。若确实需要来源，可另加来源字段；不要引入参考实现的 `declared/effective` 二选一语义、通过线或 `score`。只有将来明确做门禁时，才另设独立判定字段与可信策略。
- **资产校验只查固定清单。** 生成后检查 `design.png`、`app.png`、`diff.png`、`report.html` 以及 JSON 的存在、非空与可解析性，并记录报告是否完整；缺失时写入 warning。不要解析任意 HTML 链接去读文件。用临时目录 + rename 或完成标记，避免半写入报告被当成完整报告。生成时校验只能发现当前目录的产物问题，之后删除或替换仍需按需复验。
- **哈希字段等有明确消费者再做。** 若接入基线、导出、CI 或“原报告核验”，在固定资产写盘后记录 `{名称, 字节数, SHA-256}`，读取时按需比对；不一致只能说明“文件在生成后被改动或报告不完整”，不能说明原因或恶意。哈希对象必须明确（三张最终截图、结果或导出副本），不要把不同变换后的图片当作同一对象。没有独立可信锚点时不要宣传“抗篡改”。
- **保留现有路径边界，manifest 另立规则。** 继续使用 profile 报告根和 Host 生成的运行目录；报告路由已有 owner 校验与 realpath 约束，新增目录不能复制旧的宽规则。现有 `isTaskArtifactDir` 对报告根的直接子目录会直接返回 true，不是严格的白名单；`decodeReportToken` 是无签名路径编码，不是鉴权 token。若新增 manifest，应使用服务端生成的 ID、固定根/目录名白名单和 realpath 边界，不接受任意绝对路径；不要迁到项目工作区。

---

### 2.4 报告的可交付性与可操作性

**对方实现**：`lib/report.js`

- 输出 `report.md`、`report.html`，并额外输出图片 base64 内联的 `report.inline.html`，适合预览器/HTTP/单文件分享。
- 报告内容：概览、内联 SVG 分数历史曲线、设计稿/截图/热力图三图、风格指标、区域表、属性/几何表、修复清单、来源声明、基线对比、设计评审、复合判定门槛明细。
- `buildFixList` 按严重度生成可执行修复项：目标（选择器/属性或区域）+ 动作提示（例如颜色、长度、阴影、字体、区域偏移）。
- 报告支持 `zh/en` 语言（`locale/zh.json`、`locale/en.json` 等）。
- 可选导出 SARIF 2.1.0 和 JUnit XML，供 CI 集成。
- 报告 HTML 无 JavaScript、无外链、可打印；写盘后校验图片引用。

这些能力服务于对方的契约、评审、基线和 verdict 体系；历史曲线、基线对比、评审和复合判定需要先有相应数据，不能只靠补报告模板得到。对方有这些功能，也不构成我们逐项补齐的理由。

**我们的现状与已核实事实**：`lib/report/report.js`

- 当前报告在 DSH 侧栏的 iframe 中通过 owner 鉴权路由加载，正文、三张图、候选元素和同名元素样式差异可在一次对比后直接查看。对“本人在 DSH 内查看，然后回到工程修改”的主流程，缺的不是另一个交付格式。
- 报告正文只有单个 `report.html`（同目录还有 `result.json`、`debug.json` 和三张图），图片以相对路径引用（`design.png`、`app.png`、`diff.png`）。只拷贝 HTML 或脱离报告目录打开会破图；直接分享报告链接也不可行：报告路由要求登录且仅 owner 可访问（`lib/routes.js:72-84`），图片还是相对路径。
- 报告文字主要为硬编码中文；`locale/` 主要用于客户端界面，不用于报告正文。报告有区域、候选元素、样式差异和警告，但没有 Markdown 版本、修复清单、基线对比段、历史分数曲线或可选 CI 导出。
- 当前自动候选来自像素区域和几何位置，样式比较只覆盖同名且唯一的可见文本或 `aria-label`；报告明确把区域候选样式差异标为“定位线索，不等同于已确认缺陷”（`lib/report/report.js:342-351`）。报告也没有到源码文件、行号或修复位置的映射。
- 我们的优势：页面内 iframe 查看报告、配置中心、交互式放大比对、CSP 与鉴权路由，这些应保留。报告固定产物的完整性校验属于 2.3/P0-2，这里不重复立项。

**本轮只读复核（2026-12-16）**：

- 本机报告根下 13 个含 `report.html` 的目录（含 fixture，只有 2 个设计 URL、4 个实现 URL；属于同一台机器的开发/测试样本，不是用户样本）中，HTML 中位约 53KB，三张 PNG 合计中位约 805KB；按每张 PNG base64 内联一次估算，内联 HTML 中位约 1.1MB，约为原 HTML 的 26 倍。该估算不含图片锚点再嵌一份的情况。
- 13 份 `result.json` 均可解析；26/26 个设计或实现侧带 `requestedUrl` 和 `title`，其中 23/26 是本地文件 URL，报告还包含页面截图。导出会扩大这些内容的传播范围，但没有证据表明已经发生泄露。
- 13/13 的三张图片均存在且非空；没有观察到缺图或零字节文件（同 2.3 样本）。这不代表真实发生率，也不足以证明资产校验应当优先。
- 仓库没有报告访问、导出、分享或阅读耗时的统计，也没有外部分享需求、修复提示准确率的调研数据。上述数据只支持“文件大小和内容范围”，不能证明外发需求强弱或收益大小。

**价值判断**：“可交付性”和“可操作性”应分开看，不能都当成 P0 缺口。

- “可交付性”的新增价值主要发生在报告跨越 DSH 或本机目录边界时：发给没有 DSH 的同事、贴进 PR/缺陷单、单独归档。这个场景合理，但“现在不支持”不等于“用户需要且经常需要”；没有外发频率、接收者试用或耗时数据前，它只是待验证机会，不能据此定为 P0。
- “可操作性”不是换个输出格式就能提高的。读者真正需要的是知道自己该检查什么、哪些结论可信；当前优先瓶颈是自动证据的语义可靠性（2.2）。Markdown、修复清单和 inline 文件都不会让几何候选变成已确认的组件差异或源码位置。把同样的候选内容再排成“修复清单”，反而可能让不确定证据看起来更确定。
- Markdown、报告语言和 SARIF/JUnit 的价值更依赖具体消费者：PR/团队评审、英文用户、已有稳定判定语义的 CI。当前方案没有给出这些需求的数据。因此不整体立项，只在对应需求被验证后分子项实施。

**建议与落地约束**：

- **保持当前报告为默认入口。** 不为了对齐参考实现增加派生格式、自动生成副本或改动默认报告；继续保留 iframe 查看、CSP、owner 鉴权和现有相对路径资产。
- **自包含 HTML 只在确认存在外部观看需求后做，并由用户主动触发。** 保留相对路径 HTML 供 DSH 内快速加载，导出是独立副本，不自动上传、不每次对比自动生成。导出前提示包含页面截图、页面标题、URL/本机路径和警告；导出文件不再受报告路由的 owner 鉴权保护，也不能把路由鉴权说成导出文件的保护。仍使用 `esc()` 转义文本；若经路由提供，需同步 `REPORT_FILES`、content-type 和 CSP（现有 CSP 已允许 `img-src 'self' data:`，但只对 `report.html` 设置）。当前图片由 `<a href="./design.png">` 等包住用于点击原图（`lib/report/report.js:208-224`）：只替换 `img` 的 src 会让点击仍访问不存在的相对路径，导出要明确改写或移除这个交互。验收需在没有 DSH、没有原报告目录的环境中确认正文和三图可读、图片点击行为正常，并给出上文的体积提示。
- **现在不生成“修复清单”。** 在 P1-1 的显式语义绑定之前，最多把现有证据整理成“待核对索引”：区域/候选目标、实际差异值、证据来源，并明确标注“自动候选，未确认”。不凭空生成 `severity` 或用像素差异量冒充业务严重度，也不给确定的修复方向。等有显式绑定和确认证据后，再区分“已确认差异”与“自动候选”生成下一步建议。
- **Markdown 只作为经确认的外发文本摘要。** 它无法承载并排截图；图片用相对路径仍会破链，内嵌 base64 也未必被目标平台接受。若做，要明确它不等于完整视觉证据；Agent 可直接读取结构化结果，不需要为此新增一份 Markdown。
- **报告语言延迟到有真实非中文用户时再做。** 届时报告语言必须用独立配置/参数决定，不能复用控制页面渲染的 `capture.locale`；当前 `<html lang="zh-CN">` 写死在 `lib/report/report.js:56` 是已知事实，但不构成当前优先级。
- **SARIF / JUnit 保持在 P2。** 至少要等有稳定、可复现的判定语义、规则/发现标识和明确的 CI 使用方；当前没有默认通过/失败结论，候选差异也不是稳定测试结果，强行导出会让 CI 出现假门禁。资产完整性校验归 P0-2，不在本节重复。
- **先用小样本验证，再考虑实现。** 可以从最近 10–20 次真实对比开始，记录到底有多少次需要发给 DSH 外的人；用手工单文件样例让目标接收者实际打开并记录成功率、看懂证据所需时间。要评估“待核对索引/修复建议”，让页面作者给一组真实发现标注“已确认、只是线索、无关”，再看准确率和是否节省时间。没有这些记录，不把 2.4 变成代码任务。

---

### 2.5 基线与纵向回归

**先给结论**：这是一个真实但尚未验证的需求方向：从「像不像设计稿」扩展到「和上次确认的实现画面比，是否发生变化」。它不是现有设计↔实现诊断的自然延伸，而是新增「参考快照 / 变更对照」这一参照物。当前没有用户需求、复查频率、误报或成本数据；应把 2.5 当作待验证机会，不作为 P1-2 的既定承诺。先做 P0-3 持久化，再用真实复查样本验证；成立后才考虑单个用户确认状态的窄版本。

**对方实现**：`lib/baseline.js`、`scripts/baseline.mjs`

- `save` / `compare` / `list`：
  - 保存基线截图及 `meta.json`（视口、阈值、hash、来源）；
  - 将当前截图与基线比较，输出 `compare.json`、差异图、左右对照图；
  - 记录分数/差异率 delta、视口 delta、截图尺寸 delta、上次对比信息；
  - 重新保存基线时先将旧基线归档到 `history/`，不删除旧文件；
  - `compare.json` 基线截图 hash 与当前基线不一致时标记 stale；
  - 报告可展示基线对比段。
- 基线存放在各自 run 目录下（`<run>/baseline/<name>/`），入口是 CLI，需要手工传 `--shot`；没有看到接入 Host 工具或自动探索、状态重放、跨 run 持久化。它主要解决单次 run 内的截图对截图比较，不能作为「跨 run 纵向回归已被验证」的依据。

**我们的现状/已核实事实**：

- 只支持「设计稿 ↔ 当前实现页面」对比；`result.json` 只有 design/app 两侧，没有基线模块、基线索引或基线段。
- 没有「已确认实现画面作为基线」的产品语义。插件默认只发现并解释差异，不输出通过/失败；「接受当前截图为基线」也不存在。
- 分析快照只在 Host 内存保留最近 32 次；重启、重载或淘汰后需重新分析（`lib/core/analysis.js` 的 `MAX_SNAPSHOTS`）。同一 `analysisId` 可以多次 `compare`，所以「每次回归都必须重新分析、配对、勾选」并不成立；真正的缺口是跨会话持久化（P0-3）。
- 自动样式证据是双侧的：`buildStyleFindings` 需要设计侧和实现侧的可匹配文本，区域候选也分 design/app 两侧。只保存基线截图时，这些证据不能自动复用。
- `viewKey` 等状态指纹用于确认重放后仍是分析时的同一状态，不匹配会抛 `analysis-state-changed`；它不是跨时间识别基线的稳定身份。配对 id（`design:S1`、`app:S2` 等）也确实不能作基线标识。
- 本机只读统计（2026-12-16）：报告根有 24 个任务目录、14 份 `result.json`、按 `analysisId` 去重 8 次分析、14 条对比记录且全部 `done`；app 来源为 2 份 fixture、9 份 prototype 文件、3 份 localhost，共 5 个不同的 app URL。都是本机开发/原型/测试样本，不是用户使用数据；本机样本量随本地测试运行而增加，前文各轮的 12、13 份是不同时点统计。一个分析生成 8 个 report，但对应 `S0→S0` 到 `S7→S7` 的 8 个不同配对，不是对同一画面的重复回归。
- 同一 localhost 页面的 3 次独立分析：设计截图一致；app 截图前两次一致，第三次按阈值 16 有 1.216% 像素不同，而设计差异率只从 21.971% 变为 22.026%。这说明基线对比可能看到设计差异率不明显的变化；但没有记录说明第三次改动是回归、正常改版还是数据噪声，也没有已确认基线。该观察只能说明机制，不能说明价值或优先级。
- 没有以下数据：同一画面被复查的频率、跨重启后才需要重查的比例、真的没有设计稿或已接受差异的比例、基线噪声误报率、基线省下的时间或相对设计对比新增的真回归数。

**价值判断（待验证）**：

- 若成立，主要收益不是提高设计还原判断，而是回答另一个问题：哪些差异是已接受的旧差异、哪些是新变化；设计稿缺失或已确认实现与设计稿存在有意偏差时尤其有用。若已确认实现等于设计稿且设计稿未变，新的回归也会出现在设计对比里，基线的独有价值主要是更快的「相对上次」视图和跳过设计侧采集/配对（后者依赖 P0-3）。
- 它不提高候选元素和样式证据的可靠性，也不覆盖未探索状态；不能替代 2.2 的证据质量问题。基线不是「正确状态」，只是「上一次」，不能当通过线。
- 主要前置缺失：没有「已确认」的语义和操作；没有长期稳定的目标身份；只存截图会失去双侧样式证据；跨时间比较有数据/时间/字体等噪声，目前没有忽略区域、固定测试数据或接受变更的流程；存储位置和清理策略未定。

**建议与落地约束**：

- **先验证，不立项。** 用最近 5–10 个真实会反复修改的页面做手工实验：拿上次 `app.png` 与这次截图比较，记录复查频率、设计差异率看不出但基线看到的变化、其中真正的回归/正常改版/数据噪声、重放成功率和耗时。文档对 2.2、2.4 已要求先验证；2.5 没有做同等验证，不应把它当作既定 P1-2 承诺。验证不成立就不做。
- **先做 P0-3 持久化。** 基线所需的「稳定标识不能是临时配对 id」「采集条件需可复现」应先进入分析 manifest；没有持久化，基线的核心收益（同状态重放、免重复探索配对）无法兑现。持久化本身也先于、独立于基线。
- **如果验证通过，先做最小范围：**
  - 只支持一个用户明确选择并命名的状态/选择器；由用户显式「接受为参考快照」（不是自动通过），保存时记录意图、时间和条件；
  - 把三件事分开：长期基线 ID、到达目标所需的目标规格（入口 URL + 动作路径 + 选择器）、基线文件的字节 hash。截图 hash 和 `viewKey` 都不能用作跨时间身份，它们表示内容相同，而回归检测恰要处理内容变化；状态校验失败应明确报“无法确认到达同一状态”，不得静默回退到入口；
  - 记录视口/DPR/locale/外观/threshold/browser 版本等采集条件；条件不匹配时提示可能不可比，不按名称盲目复用。threshold 会改变差异率，应一并记录；
  - 第一版只做像素：基线/当前/差异三图、新增/消失区域、changedPixels 与 differencePercent 的变化。基线侧没有 DOM，不能承诺自动同名文本样式对比；要做样式级回归，需另存基线侧 DOM/样式快照，另行评估隐私和 schema 成本；
  - 不新增 `score`、pass/fail，或「改善/退化」结论。基线不是正确状态，差异变小不等于改善。只描述「与基线相比的变化」，并与设计↔实现对比分开显示；
  - 重新保存时归档旧基线（`history/`）是对的，但要有保留/删除策略；先不做趋势图、全状态自动基线、CI 门禁或自动更新基线；
  - 存储留在 profile 报告根并沿用 owner 路由/鉴权，不自动导出到工作区；导出基线属于显式离界动作，需说明内容与隐私边界。自动把当前画面接受为新基线只会把噪声和缺陷固化成基线，必须由用户主动确认。
- **明确不做**：用基线替代设计对比，或用基线差异变化判断「改善/退化」；没有验证就发布；用临时 pairing id、`viewKey` 或截图 hash 做基线身份；全状态自动基线/趋势图。

---

### 2.6 项目档案与夹具声明

**先给结论**：这一节有局部价值，但不应把“项目档案扩展”当作独立 P1 能力整体立项。它主要是其他能力的配置投影：显式绑定（2.2）需要选择器映射，基线（2.5）需要基线声明，多设备采集需要设备档。没有这些消费者时，扩出来的字段大部分只能“被填写”，不会带来新的证据或判断。当前可独立推进的只有 `lib/pairing/pairing.js` 的领域词表去硬编码；其余字段随对应功能落地，先验证需求再定 schema。

**对方实现**：`lib/profile.js`、`profiles/`、`schemas/`

- 档案是人和 Agent 共用的“验收夹具声明”，包含 `devices[]`、`thresholds`（score/maxRounds）、`rules`、`tokens`、`baseline.pages`、`designSource`、`design`（mode/brief/styleRefs/outputs）、`api`、`styleBaseline`、`knowledgeRoot`、`knownIssues`、`notes`。它服务于对方多角色、默认输出复合 verdict 的验收闭环；档案哈希用于判断规则/评审证据是否过期。
- 两个容易误读的点需要校正：
  - `devices[]` 只是设备档清单，代码把 `devices[0]` 当作缺省视口（`lib/profile.js:414-416`；`profiles/_schema.md:71`），**没有按全部设备自动逐台采集的能力**。把它当作“多设备回归字段”会低估成本。
  - `knownIssues` 是字符串数组，只在报告中展示，并检查 profile/meta/diff/probe 的条数一致（`lib/report.js:643-644,1876-1890`）；**不是按选择器/区域抑制差异的机制**。`selectors`、`specs`、`audit` 也不在对方 profile 的字段表内，属于 2.2 的显式绑定/契约/审计议题，不是可直接照搬的档案能力。
- `rules`（执行项目命令并门禁）、`designSource`/`design`（从零设计流程）、`api`、`knowledgeRoot`、`styleBaseline` 绑定对方的验收和设计生成流程；我们当前不执行 shell 规则、不输出 verdict，不引入这些字段。

**我们的现状与已核实事实**：`lib/config/project-config.js`

- 当前配置已有 `version`、`designUrl`、`appUrl`、`width`、`height`、`locale`、`colorScheme`、`threshold`、`explore`，以及页面/`design_fidelity_setup` 的读写和 revision 写锁；不是没有项目档案，缺的是多套条件和项目知识字段。
- 但配置目前只是“页面默认值”，不是所有入口共同使用的有效条件：`design_fidelity_check` 没有 `projectRoot`，宽高使用内置 `DEFAULTS`（`lib/index.js:733-737`），页面路由用表单 `body.config`（`lib/routes.js:250-296`）。**实际条件以 `result.json` 的 `capture` 为准**（viewport/DPR/locale/colorScheme/threshold）。若把配置称为“夹具声明”，先统一各入口的条件解析并记录来源/实际值（P0-2），否则只有默认值的效力。
- 当前是单视口、DPR 固定为 1（`lib/core/engine.js:141`、`lib/exploration/explore.js:238`），结果只有一个 `capture.viewport`；没有按设备执行、配对、报告、重放和 manifest 的设备维度。
- 配置校验是严格的：`normalizeConfig` 只返回已知字段（注释写明 unknown keys are not carried forward），非法值抛 `SetupError`；旧版本读到新字段后再保存会把新增字段丢掉。扩字段前必须定版本和未知字段策略，并保持现有错误契约。
- `lib/pairing/pairing.js:5-6` 仍有学生场景的 `DETAIL_LABEL`/`EMPTY_LABEL` 硬编码，用于 detail/empty 分类；17 个测试文件中有 6 个含学生场景词，没有跨领域 fixture。它是代码泛化问题，不是档案字段能解决的。
- 本地只读样本（2026-12-16 复核，报告根 14 份 `result.json`）：全部 `zh-CN`，每份仅一个视口（1442×900 8 份、1440×900 4 份、760×600 1 份、800×600 1 份），0 份使用 selector 对比；深浅色都出现过（dark 9 / light 5）。样本来自本机开发/测试和同一个真实原型，**不能当作需求频率或用户调研**，只能说明目前没有多设备矩阵的使用迹象。

**价值判断（逐项）**：

| 2.6 的候选项 | 可能收益 | 前提与代价 | 当前判断 |
| --- | --- | --- | --- |
| `devices[]` | 复用设备/主题/语言条件，潜在的多断点覆盖 | 运行层目前单视口、DPR 固定 1；要按设备重复探索、配对、报告、重放和 manifest，locale 还会影响文本配对；成本×N。参考实现也只把 `devices[0]` 当默认视口 | 先有跨设备需求证据和运行能力，再谈声明；只做默认预设时价值有限 |
| `knownIssues` | 记录产品已确认的差异，减少重复解释 | 参考实现只是文本备注，不抑制。抑制需要稳定身份（状态+selector+设备），当前没有持久化状态/基线；会漏回归 | 当前最多做只读备注，不做自动忽略 |
| `selectors` / `aliases` | 补自动样式证据的盲区（重复文本、无文本元素、容器） | 必须带两侧各自动作、状态、属性和容差、重复命中规则，正是 2.2 显式绑定的内容 | 并入 P1-1，不在 2.6 另立扁平映射表 |
| `specs` | 可复用的字面期望值 | 依赖 2.2 的契约比较和校验；目前没有消费者 | 随 2.2 验证通过后再做 |
| `baseline` | 回归比较入口 | 依赖 2.5；参考的 `baseline.pages` 语义也不同 | 随 2.5 |
| `tokens` / `audit` | 设计 token、通用审计 | 新子系统，与通用 a11y/lint 重叠，不属于设计↔实现对等核心 | 当前不做 |
| 去领域词表 | 降低学生场景过拟合风险，提高跨领域泛化 | 硬编码存在，但缺跨领域 fixture，退化频率未验证 | 可立即做的小项：清理/泛化 + fixture，不必先做术语配置 |

**建议与落地约束**：

1. **不把 2.6 作为独立 P1 项整体立项。** P1-3 只保留“配对领域词表去硬编码”这个小项：优先通用结构信号 + 跨领域 fixture，必要时才考虑可选的项目术语配置。新增 `devices`/`knownIssues`/`selectors`/`specs`/`baseline`/`tokens`/`audit` 字段都不先写进 schema。
2. **字段跟着消费者走**：`selectors`/`aliases` 并入 P1-1 的显式语义绑定（带两侧各自动作、状态作用域、比较属性/容差、重复命中规则）；`specs` 等 2.2 的契约比较有结论后再加；`baseline` 随 2.5；`devices[]` 先验证跨设备需求，先做运行时能力（多视口/DPR/fullPage 属于 2.1/2.8 的独立采集能力，需先定义设备轴如何进入配对、报告、重放和 manifest）。
3. **`knownIssues` 只做只读备注，不做抑制。** 对方也是文本备注；在 P0-3 持久化/稳定状态身份和 P1-1 之前，没有可靠方式把区域或选择器绑定到“上次确认的问题”。抑制会漏回归；以后即使做，也必须逐项显式、可审计。
4. **验证门槛**：用最近 10–20 次真实对比，统计同一项目跨视口/主题/语言的重复采集频率、耗时和手工改配置次数；有重复证据才考虑 `devices[]` 或项目级设备档。跨领域去硬编码用 2–3 个非学生场景 fixture 做前后对照。没有这些数据，不把 2.6 变成代码任务。
5. **若以后扩展配置**：所有入口从同一处解析项目默认，并继续把实际生效条件写进结果（不要记录配置文件 revision 当作生效条件）；保留 revision 写锁和现有 `SetupError` 错误契约；先定义新增字段的校验策略、版本迁移和未知字段保留方案（否则旧版本保存会抹掉新字段）；不引入 `thresholds.score` 或把 `threshold` 改成通过线。

---

### 2.7 Agent 方法化：skill、预设边界与知识库

**先给结论**：这是使用层的改进，不是证据层的改进。它可以让 Agent 更容易选对工具、少走流程、少作过度结论，但不会让像素差异、配对或样式证据更可靠。三部分并不同等成立：轻量 skill 可以先做小样本验证，验证通过前不算既定 P1；只读复检预设不成立，因为 agent preset 不是权限边界；知识库缺少“已确认差异”的稳定语义，应暂缓，并归口到 2.6 的 `knownIssues` 评估。优先级仍低于 2.2 的显式绑定和 P0-3 的持久化。

**对方实现**：

- `lib/skill.js` 通过 `ctx.inject(['skills'])` 注册包内 `skills/ui-restore/SKILL.md`；没有 skills service 时静默跳过，不影响工具挂载。
- SKILL 写明固定工作流：先建/读项目档案 → 能力探测 → 选择设计源/模式 → 执行流程 → 阈值与轮次 → 报告判定；并写明安全边界、输出契约、常见失败处理。
- 5 个预设：队长、设计师、画师、验收者、接线者；用挂载工具和 persona 划分职责；验收者只读且预设不挂 shell，设计评审和规则门禁由 Host 工具写入。
- 知识库 CLI `scripts/kb.mjs`：按项目/案例/patterns 组织，限制在知识根内相对路径，禁止删除，案例只在用户明确要求时写，失败案例保留；`docs/knowledge/README.md` 说明格式。
- 对方 README 描述 Paper 直读、设计图、参考页、无素材、from-scratch 五种素材路径，但代码里 `designSource.kind` 枚举只有 `none | image | mcp`，另有 `design.mode` 的 `reference | from-scratch`（`lib/profile.js:61-63`）；from-scratch 时先由设计角色产出设计包，验收者用 `ui_review` 写评审并由 `designHash` 校验。
- 另外提供 `paper-export.mjs`、`paper-to-ui-spec.mjs`、`baseline.mjs`、`selftest.mjs`、`benchmark.mjs` 等工具脚本。
- 其 `skills/ui-restore/SKILL.md` 实测 61,808 字节、837 行，比下面建议的轻量 skill 大一个数量级；它是“方法文档可以写多长”的反例，不是要照抄的模板。

**我们的现状/问题**：

- 五个工具的参数和部分边界已经有模型可见的说明：`maxDepth: 0` 已在参数 schema（`lib/index.js:213-214`），结果尾部也写明候选元素未必是同一语义组件（`lib/index.js:894`）；README 有 Agent 用法（`README.md:67,83`）但不在模型默认上下文。2026-12-16 当前会话的 request/header 中，5 个 `design_fidelity_*` 工具的 schema 约 9,698 字符（40 个工具共 47,108 字符）；5 个工具的 schema 文本里 `confirm`、`确认`、`restart`、`重启`、`过期`、`内存` 均为 0 次出现。缺口主要是**跨工具选择、分析生命周期（Host 内存最近 32 次，重启/淘汰即过期，`README.md:65`）、用户确认约定、模型辅助的数据范围（`README.md:36`）与预算提醒**，不是参数说明。
- 页面流程要求对不确定候选先确认（`README.md:51`），但工具层的 `design_fidelity_pages.compare` 只校验 analysis 快照与两侧 id 存在（`lib/core/analysis.js:239-244`），不校验这条配对是否经过确认。skill 不能把这条变成强制约束；若确认是硬要求，应改工具接口或校验层。
- 没有随包 skill 或 Agent 预设。`design_fidelity_*` 在 Host 层注册（`lib/index.js:598-635`），会被各预设继承；DSH 的 `ctx.tools.restrict()` 只能限制继承工具，预设自己的注册、独立 prompt section 与 skill 目录仍可能保留（DSH 0.3.0-rc.2 的 `@deepseek-ai/dsh-tools` 文档）。因此“只读复检”预设不是权限边界：即使不挂 shell，`design_fidelity_*` 仍会启动浏览器、点击和滚动。真正限制文件改写的是 DSH 的 permission preset（sandbox + approval），不是 agent preset。
- 没有项目级知识库，也还没有“已确认差异”的语义：当前结果只有候选区域、选择器和样式差异，没有 pass/fail、稳定身份或基线；`lib/config/project-config.js` 也尚无 `knownIssues` 等字段。参考实现的知识库案例带 passed/failed 状态，建立在其契约、评审和判定体系上，不能直接搬进当前“只发现并解释差异”的定位。
- `package.json` 的 `files` 包含当前必需文件，但没有 skill 资产（当前也没有 skill）。

**本轮只读复核（2026-12-16，本机单用户样本，不是用户调研）**：

- 99 个会话中 95 个出现 `available_skills` 目录，目录正文中位 1,973 字符；86 次 `skill` 工具调用、涉及 72 个会话，全部加载 `dsh-doc`。这说明 skill 目录/加载链路可用，不能说明新增 UX skill 的收益。
- 99 个会话中只有 11 个调用过 `design_fidelity_*`，共 34 次（check 13、pages 10、setup 6、explore 3、environment 2）；这 11 个会话的首条用户消息都明显属于本插件的开发/调试。34 次中 3 次失败（2 次 environment 渲染错误、1 次 pages 非 lossless JSON），从错误文本看是实现/输出校验问题，不是 Agent 用错流程。以上不能外推为用户需求，也没有有/无 skill 的对照数据。
- DSH 机制核对：Host 插件注册的 skill 进入全局层，目录只展示 `description`，正文按需加载并作为普通工具结果；标准预设的 tool-result-pruner 阈值是 8,192 字符。当前 Web/Desktop 的 standard/cordis/ptc 预设都挂载 `tool-skill`，所以新增的全局 skill 会在这些预设的会话目录出现。

**建议与落地约束**：

- **把 2.7 降为“先验证、再决定”，不把 P1-4 当作既定改进。** 用 3–5 个真实任务做有/无 skill 的对照（同模型、同设置，并平衡任务顺序），记录：首次选对工具/参数的概率、无效调用与重试次数、轮次和耗时、是否把候选说成已确认、以及新增目录条目的 token 成本。没有可测收益就不做，不能把“存在 skill 文件”当作验收。
- **若验证通过，只做一个轻量 skill。** 例如 `skills/design-fidelity/SKILL.md`，由插件加载时通过可选 `ctx.inject(['skills'])` → `skills.register()` 注册，缺 skills service 时跳过注册。内容只写 schema 没覆盖的跨工具方法：何时用 `design_fidelity_check` / `design_fidelity_pages` / `explore` / `setup` / `environment`；analyze → 用户确认配对 → compare 的约定及工具并不强制确认；分析的内存生命周期；模型辅助何时开启、发送什么；默认探索预算和直接 check 的显式动作与自动探索过滤的边界。不要重复参数规则（`maxDepth: 0` 等），不要照抄 README，不要声称可以根据候选选择器定位源码——插件只给几何候选，不提供源码位置或严重度。
- **按 DSH 的 skill 机制控制成本。** 触发语写进 `description`（目录只显示描述）；正文控制在 8,192 字符以内，超出部分做成按需读取的 reference；不要复制参考实现 61,808 字节的 `SKILL.md`。同步更新 `package.json` 的 `files` 白名单；缺 skills service 时不影响工具挂载。
- **不把 skill 当护栏。** 模型可以不加载 skill；`design_fidelity_pages.compare` 也不会因为 skill 写了“先确认”而拒绝。需要保证的规则放在工具描述、结果渲染或工具校验里；skill 只做软性的流程和解释引导。
- **只读复检预设现在不做。** 若以后确实有独立复检/委派角色需求，最多评估一个最小预设，并用 `ctx.tools.restrict` 等措施明确边界；不要用“不挂 shell”宣称只读，也不要引入五人预设体系。
- **知识库先不做。** 在 2.2 的显式绑定提供带状态作用域的稳定身份、2.5 的确认基线有语义之前，案例会把候选/猜测写成经验；它也与 2.6 的 `knownIssues` 形成两个事实来源。将来若反复使用证据成立，先并入项目配置的单一 `knownIssues`/已确认偏差记录：可见、带原因和来源、不做静默抑制，不新增独立知识库 CLI。
- 关于对方的设计源与评审门：其 Paper 直读、设计角色、五个预设和 `ui_review`/`designHash` 属于完整的「从零设计→实现→验收」闭环。当前我们聚焦「已有设计 HTML/页面 ↔ 实现页面」的差异诊断，**只借鉴哈希/评审/证据机制**；不为学习对方引入 Paper MCP 或设计角色，将来支持图片设计稿时再考虑设计图/Paper 导出脚本。
- 权限上的边界按对方文档同样成立：预设级移除 shell 只作用于该预设，Host 平面挂载的工具仍可能被继承；`ui_rules` 只执行档案声明的命令，但命令继承用户权限、不是沙箱。因此我们不应引入 shell 规则执行，除非明确作为可选且高风险能力。

---

### 2.8 浏览器与采集工程细节

**先给结论**：2.8 多数事项属于环境可用性、可选覆盖面与性能的外围增强，不会提高像素比较、候选元素或自动样式证据本身的可靠性，因此不宜作为 P1-5 整包承诺。优先做的是统一环境检查与实际启动、记录实际生效的浏览器条件；`executablePath`、显式 channel 候选和可选 HTTPS 证书忽略可作为小范围可用性增强。`playwright-core` 多路径解析、跨 compare 复用浏览器、`waitMs` 当前不建议做；动画冻结、DPR、fullPage 需要先验证需求和语义成本。fullPage 不能直接判为无需求：本地样本有 21/28 侧文档比视口高 10px 以上、12/28 高于 1.25 倍；但“有首屏以下内容”与“值得做整页状态比较”不是一件事。

**对方实现**：`lib/browser.js`

- 浏览器启动顺序：`executablePath` → `chromium` → `chrome` → `msedge`，逐个尝试并汇总失败原因。
- `playwright-core` 解析顺序：包内依赖、`DSH_UI_RESTORE_PLAYWRIGHT`、profile 的 node_modules、DSH 安装目录。
- 上下文写死 `ignoreHTTPSErrors: true`（`lib/browser.js:187`，不是可配置项）与 locale；`openTarget` 在 `freezeAnimations !== false`（默认开启）时调用 `emulateMedia({ reducedMotion: 'reduce' })` 并注入 `FREEZE_STYLE`（animation/transition 的时长和延迟归零、迭代 1 次、caret-color 透明）。`withPage` 默认每次启动并关闭浏览器；`withBrowserSession` 是单次 launch 内顺序执行多任务的批处理入口。
- `ui_capture` 接受 `fullPage`、`selector`、`dpr`、`waitMs`，返回 PNG 实际像素尺寸和 channel；但它的 `cssWidth`/`cssHeight` 只是请求的 viewport 宽高，selector 分支仍如此，`fullPage` 与 selector 同传时实际优先 selector、`fullPage` 仍只回显请求值。这能证明有这些参数，不能当作“已正确记录实际生效模式”的成熟实现。

**我们的现状/已核实事实**：

- `lib/core/engine.js:123` 用固定 `chromium.launch({ channel: browserChannel, headless: true })`，只尝试单一 channel；环境检查也只检测配置 channel（`lib/config/environment.js`）。
- `lib/core/engine.js:141` 与 `lib/exploration/explore.js:238` 都固定 `deviceScaleFactor: 1`；报告元信息写死“DPR 1”（`lib/report/report.js:190`）；没有 fullPage；本地/远端页面等待已有 `settleView`/`waitForPageReady`（这点不错）。
- 已有动画处理：截图时 `animations: 'disabled'`，本地页 `settleView` 会 finish 短动画；但没有统一注入冻结样式，也没有可选的 HTTPS 证书忽略（默认保持证书校验）。
- 缺少 `executablePath` 自定义浏览器、profile/DSH 安装目录解析 playwright 的兜底。
- `design_fidelity_check` 先做环境预检，预检内部启动一次浏览器；随后 `comparePages` 再次启动浏览器（`lib/index.js:720,726`、`lib/config/environment.js:118`、`lib/core/engine.js:123`）。对比本身的设计稿、应用页和像素比较共用一个 browser，探索一整轮也共用一个；缺的是跨 compare 复用。
- 我们的优势：环境预检、可复制安装命令、缺浏览器时的明确错误；探索时的安全路由拦截和状态探索去重是对方没有的。

**本机复核数据（2026-12-16；开发/测试样本，不是用户需求证据）**：

- 14 份 `result.json` 中设计/应用两侧共 28 个截图全部是 viewport，14/14 为 DPR 1、`dimensionsMatch: true`、`threshold: 16`、`browserChannel: chrome`。样本集中在同一个心理原型和两个 fixture，没有 DPR/fullPage 的使用记录，也没有同状态重复对比，无法据此量化动画抖动率。
- 同一批样本中，28 个侧文档有 21 个比视口高 10px 以上，12 个高于 1.25 倍，最大 3.49 倍：首屏以下内容客观存在，fullPage 不是凭空需求。
- 14 条 `diagnostics` 中 browser-launch 的中位数为 270ms（172–368ms），单次对比总耗时中位数约 5.9 秒；同一分析连续生成 8 个报告的一批，浏览器启动合计 1,796ms、总计 43,355ms，占 4.14%。
- 本机连续 3 次 `checkEnvironment` 为 837ms、504ms、431ms；当前 `design_fidelity_check` 的预检和对比各启动一次浏览器，预检重复启动可能比跨 compare 复用更值得优先处理。
- 实测 `chrome` 可启动，`msedge` 与 Playwright 自带 `chromium` 不存在且立即失败；缺 channel 的主要代价不是尝试耗时，而是不同浏览器构建造成结果条件不可比。

**价值判断**：

- 2.8 的改动不提高像素差异定位、候选元素或同名文本样式证据的可靠性。可兑换的收益只有三类：环境兼容性（少一些“装不上/起不来”的死路）、可选覆盖（DPR/fullPage 才涉及）、少量速度（浏览器复用）。
- 代价是环境条件变多：不同浏览器构建、DPR、全页截图和样式注入都会改变页面呈现或证据坐标；若不记录实际条件和模式，同一配置在不同机器或不同次运行的结果更难解释。动画冻结和 fullPage 还会改变被测页面或状态语义，不是中性的工程开关。
- 本地数据只能说明目前没有使用记录，不能证明需求不存在；网络可用性、DPR/fullPage、动画噪声都要用真实样本或对照实验验证。

**建议与落地约束**：

- **先做：统一解析并记录实际条件。** 环境检查与实际启动共用同一套解析，检查结果返回每个 channel 的尝试和实际命中项；结果元信息记录实际 channel、浏览器版本、是否回退。`browserChannel` 保持单字符串兼容，`executablePath` 优先级最高。当前两者都是单 channel，已经一致；这项主要是防止以后加候选或自定义路径后出现“预检说可用、实际换了浏览器”的漂移。
- **优先评估消除同一调用的重复启动。** `design_fidelity_check` 的预检和 `comparePages` 各启动一次浏览器，本机预检测得 431–837ms，大于对比自身的启动耗时中位数。先确认取消生命周期和“缺浏览器时不创建不完整报告目录”不变，再决定是否让两者承担同一次启动；不要直接把跨请求浏览器池当答案。
- **按需的小范围可用性增强。** `executablePath` 只放宿主级插件配置，不放项目配置文件（否则仓库可以指定任意可执行文件）；候选 channel 必须显式配置，默认仍只尝试 `chrome`，如发生回退要记录实际 channel、浏览器版本并提示结果条件可能不同。可选 HTTPS 证书忽略必须默认关闭、显式开启并在结果中记录，不要照搬对方的写死 `true`。
- **当前不做：** playwright-core 多路径解析（自有依赖 + 明确安装错误更可维护；当前 profile 的顶层 `playwright-core` 来自 `dsh-ui-restore` 的依赖，不是本插件的契约，跨插件解析可能引入版本漂移）；跨 compare 浏览器池（本机 8 组批次启动只占 4.14%，却要处理取消、崩溃和并发；当前取消会关闭整个 browser）；新增 `waitMs`（已有 `wait`/`waitFor` 动作和就绪等待，固定睡眠不能证明就绪）。也不要默认静默轮换浏览器。
- **先验证再决定：动画冻结。** 截图已用 `animations: 'disabled'`，本地页 `settleView` 会快进短动画，但没有同状态重复对比数据，无法算出动画造成的实际抖动。全局注入会改变页面的 transition/animation 状态与回调；若验证后采用，也只能显式开启、限定在采集阶段，不能默认注入。
- **DPR/fullPage 是独立能力，不随本项捆绑。** DPR 2 会使像素数变为 4 倍，并且 `mapCandidates`、文本证据 `area`、样式 `imageBox`、`captureOrigin` 等坐标消费者都要先按截图 px 除以 DPR 转换；当前 14 份样本全是 DPR 1。fullPage 要先定义 fixed/sticky、懒加载、虚拟列表、滚动位置和与 selector 的优先级，再定义整页坐标；不能只加一个布尔参数。若将来实现，两侧必须使用同一 DPR，fullPage 的高度差按 2.1 单列，不自动对齐。
- **保留现有约束：** 环境预检只读、不自动安装、缺浏览器时不产生不完整报告目录；保留允许的浏览方法、同源导航限制、WebSocket 隔离和提交型动作跳过；保留 `waitForPageReady`/`settleView`。`fullPage` 与 selector 同传时若将来实现，须明确定义优先级并在结果中记录实际截图模式。

---

### 2.9 测试、夹具与工程化

**先给结论**：2.9 不是独立的用户功能，价值取决于它保护了哪些证据。值得投入的是贴着 P0/P1 新语义走的确定性测试与夹具：尺寸不一致时的未比较面积与分母、产物完整性、跨重启持久化、显式绑定等；参考实现的 golden、lint、覆盖率、性能门槛、CI、发布脚本只按条件取舍，不应作为“工程化补齐”阶段整体照搬。本机实测：测试基本盘不差（95 项，含 Chrome 端到端），但缺 Chrome 时 0 失败、32 跳过；代码覆盖率对 `lib/core/inpage.js`/`lib/client.js` 结构性失真；未归一化的 golden 每次会因时间字段变化；`bench:coverage` 是探索质量基准，不是性能门槛。

**对方实现**：

- `scripts/selftest.mjs`（核心无需浏览器 + `--browser` 浏览器链路）、`scripts/e2e.mjs`、`scripts/benchmark.mjs`、`scripts/fixtures/`、`coverage`（c8）、`oxlint`、发布脚本 `release.mjs`。
- `package.json` 提供 `selftest`、`selftest:browser`、`coverage`、`check` 等脚本。
- 路径安全、哈希绑定、报告资产校验等都有自测覆盖。

**我们的现状/已核实事实**（2026-12-16 本机，Node 26.3.0 且有 Chrome；开发/测试样本，不是用户数据）：

- 17 个测试文件，配 `npm run check` / `npm test` / `npm run smoke` / `npm run bench:coverage`；已有 Chrome 冒烟、探索、配对、路由鉴权、配置、报告等测试。
- 有 Chrome 时 `npm test`：95 个测试，93 通过，2 跳过（需 `UX_DESIGN_URL` / `UX_APP_URL` 的外部样例）；两次整套耗时 42.9 秒 / 36.4 秒。93 个有耗时的测试累计 151.4 秒；≥1 秒的 25 个测试占 148.3 秒（约 98%），耗时主要在 Chrome 端到端。
- 在临时拷贝中把 Chrome 探测路径改成不存在（不改本仓库）：63 通过、32 跳过、0 失败、0.26 秒。缺 Chrome 时套件同样是“全绿”，只是约 1/3 的测试没跑；现有“找不到 Chrome 就跳过”的逻辑适合本地开发，不能用于 CI 的通过判定。
- Node 26 内置覆盖率：全文件行 70.11%、分支 81.47%、函数 84.59%；但 `lib/core/inpage.js` 只有 3.65% 行（函数在 `page.evaluate` 中执行，Node 覆盖率看不到），`lib/client.js`（7,235 行）不在表中，`bench/coverage.js` 43.93%。覆盖率对浏览器侧代码失真，不适合作为质量门槛，也不需要为此引入 c8。
- 同一 fixture 连续两次 `comparePages`：两份 `result.json` 同为约 13.5KB、结构相同，但有 8 个叶子值不同（`generatedAt`、`diagnostics.elapsedMs`、6 个 `timings`）。未归一化的 golden 每次都会失败。仓库当前没有 golden/.snap 文件；抽查一份 `result.json` 含 6 处 `/Users/` 绝对路径。
- `bench:coverage` 是 14 个目标的探索质量基准（accuracy / recall / replaySuccessRate），`--strict` 只在 accuracy 或 recall 不为 1 时退出码非 0，不判耗时；一次保存的运行约 32.8 秒（explore 23.8 秒 + verification 8.9 秒）；`--baseline` 比较要求 scenario（含 browserVersion）完全一致。把它称为“性能基线/性能门槛”是误称。`tests/coverage.test.js` 覆盖了评分函数和 14 个目标的独立可达路径，但完整基准不在 `npm test` 中。
- 分析时无 `.github` 工作流、无 lint 配置、无 devDependencies；当时 19 个顶层 JS 逐个列入语法检查和打包清单。目录迁移后，`npm run check` 递归检查 `lib/` 下的 JS（不含 tests/bench），`package.json` 的 `files` 整体收录 `lib/`，非代码资源仍需核对打包清单。分析时 git 历史为 2026-12-15 起的 26 个提交、同一作者，尚无 PR/多人协作样本。
- 与 P0/P1 直接相关的缺口：现有测试从未直接调用 `analyzeImages`；`dimensionsMatch`、`totalPixels` 只出现在静态报告数据、路由 mock 和诊断文本里，没有断言。P0-1 的尺寸不一致、未比较面积和分母语义没有直接测试。

**价值判断**：

- **高价值、应随改动一起做**：为新增语义写确定性单测。P0-1 的边界与分母不变式、P0-2 的产物完整性、P0-3 的重启恢复与路径边界、P1-1 的重复文本/无名称图标/容器圆角/缺失选择器/容差；若以后引入 DPR/fullPage，再补坐标消费者测试。它们直接保护“数字和结论不被悄悄改错”，也是向后兼容承诺（同尺寸结果不变）的护栏。
- **中高价值**：把临时验证固化成夹具和测试，尤其是自动证据的盲区；用跨领域 fixture 防止学生场景词表过拟合。合成夹具只能证明机制存在，不能证明发生频率或业务重要性。
- **按条件做**：golden 先归一化时间字段并只做字段/类型契约断言，不做整份快照；lint 可先小范围试跑看告警质量；CI 在有 PR/多人协作后再上，且必须让缺 Chrome 失败；`bench:coverage --strict` 在改探索逻辑时手跑或定期跑，只作质量门槛，不设耗时阈值。
- **当前不做**：c8（Node 26 自带覆盖率）、发布脚本 `release.mjs`（插件私有、按本地目录安装）、覆盖率百分比门槛、性能耗时阈值。
- **数据边界**：以上是本机开发/测试样本，不是用户需求数据。没有测量：写测试/维护成本、lint 实际告警、CI 的实际收益、漏测缺陷率。因此 lint/CI/golden 的“延后”是基于成本与收益的工程判断，不是数据结论；要用数据决定可做小试验（临时跑一次 linter 统计告警；归一化 golden 连跑两次；`bench:coverage` 连跑 5–10 次看耗时分布）。

**建议与落地约束**：

- **不新立“2.9 阶段”。** 将测试写入对应工作项的验收：P0-1 补 `analyzeImages` 的尺寸不一致（设计/实现分别更宽、更高、宽高比不同）断言，并断言未比较面积不计入 `changedPixels` / `differencePercent` / 分母，同尺寸结果不变；P0-2 补缺图/空文件可检出；P0-3 补重启后 manifest 可恢复、非法路径与未认证请求被拒；P1-1 用固定夹具覆盖重复文本、无名称图标、容器圆角、缺失选择器、容差与无默认 verdict。若实际引入 DPR/fullPage，再补混合 selector/viewport、非零滚动、候选坐标与文本 area / 样式 box-line 坐标断言。保持现有测试不被削弱。
- **两个成本很低的小项现在做**：`package.json files` 白名单测试（确保新增模块不会漏列）；给 Chrome 相关测试加“必须找到 Chrome，否则失败”的 CI 模式（本地仍可跳过）。可顺带把 `check` + `test` 合成一个 `verify` 脚本。
- **基准不要改名成性能门槛**：改探索逻辑时运行 `bench:coverage --strict`，记录 elapsed 但只作趋势；不在 CI 中设耗时阈值。若把基准接入 CI，需接受其 scenario 中的 browserVersion 一致性要求；跨环境基线会判不可比。
- **延后四项**：golden（先归一化时间字段并只做契约断言）、lint（先试跑看告警质量，只开小规则集）、CI（有协作需求后再上，最小化即可）、性能门槛（没有 SLA 和噪声模型）。不引入 c8、`release.mjs`。

---

## 3. 我们当前代码中已识别的具体问题清单

按影响排序（☐ 待处理，作为改进工作项）；其中 12–15 是需求未验证的增强机会，不应仅因能力缺失直接排入 P0 或视为已承诺的 P1 项：

1. **尺寸不一致时，未比较区域只有 warning、没有量化**：`lib/core/inpage.js:19` 取宽高最小值，只比较左上重叠区；`totalPixels` 与 `differencePercent` 的分母都是重叠区。默认同视口同 DPR 的两张视口截图本来同尺寸，当前 12 份样本也全部 `dimensionsMatch: true`；selector 或未来 fullPage 才更常触发。应单列一起比较的面积与两侧独有面积，不应以缩放或居中填补。
2. **量化字段已经够用，不应把 `score` 当还原度；截断覆盖可按需补**：现有 `changedPixels`/`totalPixels`/`differencePercent` 已表达整体像素差，报告也已并排展示三图（`lib/report/report.js:208-224`）；再增整体 `score`/`diffRatio` 或左右拼图没有新信息。`droppedRegions` 可由 `totalRegionCount` 减展示数得到，`droppedPixels` 是可选的低优先级覆盖率补全；当前 12 份样本均未发生区域截断。
3. **计算样式对比覆盖面窄**：`lib/core/engine.js:604` 仅唯一匹配可见文本/aria-label 的元素；重复文本组、无自身文本/`aria-label` 的非文本元素、仅承载子元素文本的容器不覆盖（带唯一 aria-label 的图标仍可进入比较）。
4. **样式比较是严格字符串相等，缺少显式容差**：`diffStyleObjects` 没有类型化容差和严重级别。2026-12-16 的小样本没有发现仅因颜色语法不同而产生的差异；常见写法已被浏览器归一化，归一化主要对手写期望值和少量现代 CSS 表示有价值，不应优先建设通用归一化规则库。
5. **候选样式差异语义不可靠**：`lib/core/engine.js:225` 只比较区域几何候选中的第一个元素，不能当结论。
6. **缺少可复用的显式语义绑定与属性检查**：`design_fidelity_check` 已有 `designSelector`/`appSelector`/`designActions`/`appActions`，但只用于截图裁剪和状态；没有把确认过的组件关系保存为带状态作用域的可复用检查，也不能对这些任意组件比较计算样式或报告缺失选择器。自动样式证据只覆盖两侧唯一同名文本/`aria-label`，重复文本组、没有自身文本的非文本元素和只承载子元素的容器不会得到样式证据（2026-12-16 已用合成夹具和一份真实原型核对其机制，未验证普遍频率）。
7. **没有几何断言，但不能直接打包实现**：先做选择器存在性和显式 bbox；`withinViewport`/`notClipped`/`noOverlap`/`visible` 需要先定义滚动、裁切、遮挡、成对重叠等语义并测误报，不能按对方清单全量照搬。
8. **没有页面审计模式**：溢出、缺 alt、硬编码颜色、焦点样式、空态等属于通用可访问性/lint，不是设计↔实现对等性；保留为独立的可选项，不并入 2.2 核心。
9. **来源字段不完整，优先级低于当前差异质量问题**：`lib/core/engine.js` 未记录截图哈希、工具版本等；`result.json` 未直接写入 analysis/配对 id，`debug.json` 中已有 `analysisId` 和 comparison id，但没有显式 `reportPath`。补齐有可追溯性价值，但不应上升为抗篡改或改变 verdict 定位。
10. **阈值可逐次覆盖是有意的灵敏度设置，不是缺陷**：`lib/index.js:735` 允许 `input.threshold` 覆盖配置（该值是 1–255 像素通道差），`capture.threshold` 已记录本次生效值。可以补来源字段，但不要按参考实现锁死参数、给正常覆盖发 warning 或引入 `declared/effective` 强制语义；将来若做门禁，应另设独立判定字段。
11. **分析重放依赖内存**：Host 仅保留最近 32 次分析（README 说明），重启/淘汰后需要重新分析；磁盘缺少分析 manifest。
12. **报告的外部可携带性有限，但需求未验证**：报告依赖相对路径图片和 DSH 内 owner 路由，单拷 HTML 会破图；这只影响对外分享，不影响当前侧栏内查看。本机 13 份样本 HTML 中位约 53KB、三张 PNG 合计约 805KB，内联估算中位约 1.1MB，且没有外发频率数据。先验证外发需求，再决定是否做按需自包含导出（2.4）。
13. **没有可靠的修复清单，不要用自动候选凑**：现有区域、候选和样式差异只是定位证据；几何候选不保证语义对应，也没有源码位置或业务严重度，不能推出修复方向。P1-1 前最多生成标明“自动候选、未确认”的待核对索引；基线对比和历史趋势属 2.5，不是报告模板缺口。
14. **报告正文硬编码中文**：`lib/report/report.js` 未接入 `locale/` 文件；仅在确认有非中文用户后再做。届时报告语言应由独立于 `capture.locale` 的配置决定。
15. **基线/参考快照能力缺失，但需求未验证**：没有「用户确认过的实现画面作为基线」的跨轮对照、版本归档或条件不匹配提示。它依赖 P0-3 持久化，并新增「已确认状态」的产品语义；目前没有复查频率、误报或增量价值数据，因此按 2.5 先验证，不直接排入 P1-2。也不能把「每次回归都要重新分析」当理由：同一 `analysisId` 可以多次 `compare`，缺的是跨会话持久化。
16. **项目配置只是页面默认值，不是全入口共用的“夹具声明”**：`lib/config/project-config.js` 仅有基础字段；`design_fidelity_check` 不读取它（`lib/index.js:733-737` 用内置默认），页面路由用表单 `body.config`。字段不多本身不是缺陷：多设备、knownIssues、选择器别名、契约/基线配置分别是 2.2、2.5、多设备采集的派生项（见 2.6）；扩字段前还要处理 `normalizeConfig` 丢弃未知字段及旧版本保存的问题。
17. **配对语义存在领域硬编码（独立小项）**：`lib/pairing/pairing.js:1-8` 依赖中文/英文学生场景词表做 detail/empty 分类，其他项目泛化需要清理/泛化，并补跨领域 fixture 验证；这是代码泛化问题，不依赖扩大项目配置。
18. **Agent 方法化仍待验证，不是“补一个 skill 就补齐”**：5 个工具的 schema 已说明参数（当前会话中 5 个工具约 9,698 字符，且已有 `maxDepth: 0` 等），但跨工具选择、分析生命周期（内存 32 次、重启过期）和确认约定不在模型可见文本里；是否用轻量 skill 补、能否带来可测收益尚未验证（见 2.7）。
19. **项目知识沉淀尚无成立前提**：没有“已确认差异”的语义和稳定标识，也没有知识库的使用频率、复用或误报数据；现在建设会把候选固化为经验，并与 2.6 的 `knownIssues` 重叠。应先有 2.2 的显式绑定等前置，再考虑单一项目级备注，不另起知识库 CLI。
20. **浏览器环境只有单一路径，但不是整包补齐的优先项**：只支持单一 `browserChannel`，无 `executablePath`、无候选 channel 回退与可选 HTTPS 证书忽略。环境预检本身会启动浏览器，`design_fidelity_check` 随后又在 `comparePages` 再启动一次；本机 3 次预检 431–837ms，大于跨 compare 复用浏览器的可省空间。优先统一解析、记录实际 channel/版本并处理重复预检；`executablePath`/显式候选/ignoreHTTPS 是小范围可用性增强；playwright 多路径解析、跨 compare 浏览器池、`waitMs` 当前不建议做（见 2.8）。
21. **DPR/fullPage 是未验证需求的独立采集能力**：当前固定 DPR 1、无 fullPage。但本机样本中 21/28 侧文档比视口高 10px 以上、12/28 高于 1.25 倍，说明首屏以下内容确实存在，不能把 fullPage 当作无需求。它需要先定义 sticky/懒加载/虚拟列表、滚动位置、与 selector 的优先级，以及 DPR 下的坐标消费者；引入时两侧使用同一 DPR，不因此增加画布缩放；fullPage 的高度差应按 2.1 单列，不能自动对齐。
22. **工程化缺口要按证据质量取舍，不能照清单补齐**：`npm test` 有 Chrome 时 95 项、93 通过、2 跳过（42.9/36.4 秒）；临时去掉 Chrome 则 63 通过、32 跳过、0 失败 → CI 可能假绿。Node 内置覆盖率总行 70.11%，但 `lib/core/inpage.js` 仅 3.65%，`lib/client.js` 不在统计内 → 不宜作门槛。`bench:coverage --strict` 只判 accuracy/recall，不是性能门槛（约 32.8 秒）。无 CI、无 lint，`files` 白名单无测试。P0-1 的 `analyzeImages` 尺寸差异/未比较面积语义没有直接测试（详见 2.9）。
23. **分析配对/重放无法跨会话复用**：重启后 Host 内存中的配对/动作路径丢失，需重新分析（报告、截图、result.json 仍保存在磁盘）；契约与基线功能尚未实现，目前不存在其哈希过期检查。

---

## 4. 我们已有的优势（不要为学习对方而丢失）

1. **双侧自动探索**：真实点击建立页面状态图，状态去重、深度/状态/动作/时长上限、动作截断说明；对方没有。
2. **状态配对**：按 active tab、主标题、overlay/empty/detail、实体/样本、路径语义和规则评分自动配对候选，并支持 LLM 辅助排序（`lib/pairing/pairing.js`、`lib/pairing/model-pairing.js`）。
3. **人工确认流程与侧边栏页面**：逐步流程、配置中心、候选确认、勾选控制、分析详情弹窗、报告页内查看（`lib/client.js`、`lib/routes.js`）。
4. **探索安全限制**：只允许浏览型方法、同源导航限制、WebSocket 隔离、跳过表单/提交/删除/退出等操作（`lib/exploration/page-state.js:10`、`lib/exploration/explore.js`）。
5. **良好的状态稳定性设计**：`settleView` 等待 loading/skeleton/字体/动画，重放时校验页面 key，避免静默回退入口（`lib/exploration/page-state.js` `replayView`、`lib/core/engine.js:311-321`）。
6. **配置并发安全**：`lib/config/project-config.js:40` 写锁 + revision 冲突检测，防止页面与工具互相覆盖。
7. **环境预检与可操作错误**：缺 playwright/chrome 时返回安装命令或下载地址，不自动安装，不创建不完整报告（`lib/config/environment.js`）。
8. **已有较完善的测试基础**：`tests/` 覆盖路由、配对、配置、报告、探索和 Chrome 冒烟。

---

## 5. 不建议照搬对方的部分

| 对方机制 | 原因 |
| --- | --- |
| 默认复合 `verdict = pass/fail` 作为唯一结论 | 我们的定位是发现并解释差异，默认输出应保持证据性；可做**可选**契约门禁，不应改变默认行为。 |
| 默认把截图 contain 缩放到设计画布并报告整体 `score` | 我们比较的是同条件采集的活页面，同尺寸是正常路径；缩放会掩盖几何差，居中会制造假差异，`score` 不表示还原度或严重度（见 2.1）。 |
| 五个固定 Agent 预设 | 对诊断工具过重；先用一个待验证的轻量 skill 解决使用引导，暂不做只读预设。 |
| `ui_rules` 执行 shell 命令 | 引入命令执行/权限风险；我们当前不执行项目命令、不启动服务，是安全优势。命令继承用户权限且不是沙箱。 |
| 强制所有产物写入项目工作区 | 我们使用 DSH profile 报告根有隐私/隔离考虑；应保留默认位置，额外提供可选导出/项目级共享。 |
| 只能以静态 `ui-spec` 为主入口 | 我们的自动探索和配对是核心价值，契约应作为补充层，不替代发现流程。 |
| 固定评审/知识库的重流程 | `knownIssues` 已在 2.6 评估；在确认语义成立前不引入知识库/案例记录，也不引入完整五人角色、复杂知识根 CLI 和发布流水。 |
| Paper MCP / 设计角色 / from-scratch 设计包 | 属于「从零设计→实现」的闭环，当前我们只做「已有设计 HTML/页面 ↔ 实现页面」诊断；将来支持图片设计稿时再按需引入。 |

---

## 6. 分阶段改进路线

执行顺序遵循三件前置设计决策：**(1)** 像素比较保持原始坐标，不缩放也不居中，尺寸不同的未比较面积单列；若将来引入 DPR/fullPage，再将其与 DOM 证据坐标一起设计；**(2)** 契约 schema 支持设计/实现双选择器；**(3)** 持久化、基线与受管报告查看遵守 profile 隐私边界和路由鉴权；自包含导出是用户主动触发的离界动作，导出文件不受报告路由的 owner 鉴权保护。P0 只依赖这些数据模型的兼容扩展，P1 再叠加上层能力。

### P0：低风险、先完善证据质量与可解释性

- **P0-1 像素比较边界与覆盖率**
  - 涉及：`lib/core/inpage.js`、`lib/core/engine.js`、`lib/report/report.js`、`tests/engine-smoke.test.js`、`tests/report.test.js`
  - 内容：保持原始像素坐标、现有阈值和“只比较左上重叠区”，不做缩放或居中。尺寸不一致时除现有 warning 外，单列共同比较区、设计独有区、实现独有区及各自占比；独有区不算 changed pixels，也不混入现有百分比分母，同时保留两侧原始尺寸和采集模式。可按需增加“前 N 个差异区域覆盖多少 changed pixels”的覆盖率。不新增全局 `score`/`diffRatio` 近义字段或通过线，不为此做 side-by-side 拼图、白底合成；DPR/fullPage 不在本项捆绑，若做则按 2.1 独立设计，并与 2.6 讨论的采集条件/设备档设计统一。
  - 验收：同尺寸结果完全不变；selector 造成的尺寸不一致不做缩放，报告能看出共同区、设计独有区、实现独有区及其占比；未参与比较的像素不计入 `changedPixels`/`differencePercent`；新增断言覆盖两侧更宽/更高/宽高比不同。若将来引入 DPR/fullPage，再单独验收坐标、候选和文本证据。
- **P0-2 产物完整性与最小来源记录**
  - 涉及：`lib/core/engine.js`、`lib/core/analysis.js`、`lib/index.js`、`lib/report/report.js`、`lib/report/summarize-result.js`、相关测试
  - 内容：保留现有 `threshold` 的 1–255 语义和逐次覆盖。写盘后核对固定产物：`design.png`、`app.png`、`diff.png`、`report.html` 存在且非空，`result.json` 可解析，并记录报告是否完整；缺失时给出 warning。页面分析把 `analysisId`/`designId`/`appId` 直接写入结果，直接调用使用局部 run id；补插件版本和浏览器版本。不要将配置文件 revision 当作生效条件，不要默认写入 cwd/session id。
  - 验收：完整报告的所有固定产物可读；删除/清空其中任意一项能标出不完整；分步分析的报告能直接关联分析及配对 id；默认阈值调用和“不判定最终通过/失败”的定位不变。
  - 不在本项内：截图哈希绑定、配置变化提示、通用 HTML 资产扫描与哈希 manifest。共享报告需求先按 2.4 验证再看 P1-7；基线、CI 需求另行判断；证据来源哈希按 P1-6。
- **P0-3 分析持久化**
  - 涉及：`lib/core/analysis.js`、`lib/routes.js`、`lib/index.js`、`lib/client.js`、README
  - 内容：将分析任务、双侧状态、配对、重放路径、报告目录写入报告根目录 manifest；采用原子写入、权限收敛、owner 校验、独立于 `handleReport` 的严格路径规则（manifest 目录通不过现有 `isTaskArtifactDir`）、保留期限与旧版本降级读取；明确 manifest 清理只删索引不删报告。
  - 验收：重启 Host 后仍能列出/重放上次分析的配对；旧内存淘汰不再导致历史分析不可用；非法路径/未认证请求被拒绝；manifest 路径越界/指向任意目录时被拒绝。

### P1：提升核心能力与长期价值

（P1-2、P1-4 为待验证项，验证通过前不实施，也不算本轮承诺；其余 P1 项按各自「先验证」条件推进。）

- **P1-1 显式语义绑定 + 有限属性比较（先验证，再扩）**
  - 涉及：新增绑定/检查模块（例如 `binding.js` / `probe.js`）、`lib/core/inpage.js`、`lib/core/engine.js`、`lib/config/project-config.js`、`lib/client.js`、`lib/report/report.js`
  - 先验证：用真实页面比较现有自动证据与新增检查，记录增量真缺陷、误报、制作耗时和改动后复用率；无证据不扩为完整契约/几何体系。
  - 内容：把已确认的 `designSelector`↔`appSelector` 与两侧各自动作保存为带状态作用域的检查（不依赖临时分析配对 id）；同状态实时比较设计侧/实现侧计算样式；属性白名单、显式小范围数值容差、`selectorMisses`（标明侧别）、重复/隐藏命中规则；报告分栏且不输出整体 verdict。字面期望值、哈希 stale、几何断言、严重级/门禁均为后续可选项（见 2.2）。
  - 验收：固定夹具上的重复同名按钮改色、无名称图标改背景、卡片容器改圆角，在当前自动样式证据为 0 时显式绑定能报出属性差及两侧选择器；缺失选择器按侧报告；重复/多状态按定义处理；容差有确定性测试；无默认 pass/fail。几何/审计另立验证门槛。
- **P1-2 基线与参考快照（先验证，验证通过前不实施）**
  - 先验证：按 2.5 用 5–10 个真实复查样本判断需求频率、设计对比看不到的回归、噪声误报、重放成功率与耗时；没有这些数据就不立项。它以 P0-3 持久化为前置，不能把「复用已有分析/配对数据」当成现状。
  - 内容（仅验证通过后）：用户明确命名并确认的单个参考快照；把长期基线 ID、目标规格（入口 URL + 动作 + 选择器）和采集条件快照、基线文件 hash 分开；用 P0-3 的持久化重放路径到达同一状态后，按现有像素比较生成基线对照段（新增/消失区域、changedPixels/differencePercent 变化）；旧版本归档；条件不匹配或无法确认到同一状态时明确提示。第一版只做像素与当前侧候选；样式级回归需另存基线 DOM/样式快照，另行评估。
  - 涉及（仅验证通过后）：新增基线模块、`lib/core/analysis.js`、`lib/routes.js`、`lib/report/report.js`、`lib/client.js`
  - 不做：默认自动接受基线、全状态自动基线、趋势图、score/pass/fail、改善/退化结论、用基线替代设计对比。
  - 验收（仅在验证通过并实现后）：用户显式确认/重新保存不覆盖历史；条件不匹配、无法重放或基线文件 hash 不一致可识别；二次修改页面样式能得到相对基线的像素变化；默认设计↔实现流程与不判定通过的定位不变。
- **P1-3 配对领域词表去硬编码（独立小项）**
  - 涉及：`lib/pairing/pairing.js`、`tests/pairing.test.js` 及相关 fixture
  - 内容：把 `lib/pairing/pairing.js` 的 `DETAIL_LABEL`/`EMPTY_LABEL` 学生场景词移出核心，优先用通用结构信号（必要时才考虑可选术语配置），并补跨领域 fixture。2.6 其余配置字段随对应能力落地：`selectors` 归 P1-1，`baseline` 归 2.5/P1-2，`specs` 等 2.2 有结论后再做，`devices[]` 先验证需求，运行时采集能力按 2.1/2.8 独立评估；当前不新增这些 schema 字段。
  - 先验证/验收：跨领域 fixture 上不依赖学生词表仍能按结构信号工作；现有学生场景测试不退化；旧配置仍可读、冲突仍报错；不为未验证字段增加 UI/schema。若以后扩配置，先统一各入口条件解析并记录实际生效条件，保留 `normalizeConfig` 的 `SetupError` 契约与未知字段/版本策略。
- **P1-4 Agent skill 小样本验证（先验证，再决定是否随包）**
  - 先验证：用 3–5 个真实任务做有/无 skill 的对照（同模型、同设置），记录首次选对工具、无效调用/重试、轮次、耗时与 token、把候选说成已确认结论的次数，以及 skill 目录增量；没有可测收益就不做（见 2.7）。只考虑一个轻量 skill；暂不做只读预设和知识库。
  - 涉及：新增 `skills/` 资产、`lib/index.js`、`package.json`、README
  - 内容（仅验证确有收益后）：通过可选 `ctx.inject(['skills'])` → `skills.register()` 注册一个简短 skill，只写工具 schema 未覆盖的跨工具方法和边界（工具选择、分析生命周期、确认约定、预算、模型辅助数据范围）；不重复参数说明，不照抄参考实现的 61.8KB SKILL；安全约束若属硬要求，应在工具层强制而不是只写 skill；同步更新 `package.json` 的 `files` 白名单。
  - 验收：缺 skills service 时不注册也不影响工具挂载；发布包包含 skill 资产；对照实验显示可测收益；skill 正文与工具 schema 无重复，长度控制在 8,192 字符以内（标准预设工具结果裁剪阈值）。
- **P1-5 浏览器解析与采集条件（只做 2.8 的小项；大能力另验证）**
  - 涉及：`lib/config/environment.js`、`lib/core/engine.js`、`lib/exploration/explore.js`、`lib/report/report.js`、`lib/index.js`
  - 内容：统一环境检查与实际启动的浏览器解析，返回每个尝试及实际命中结果；结果记录实际 channel、浏览器版本和是否回退（版本字段随 P0-2）。宿主级配置支持 `executablePath` 与显式 channel 候选；`browserChannel` 保持兼容，默认仍为 `chrome`，不默认静默轮换。可选的 `ignoreHTTPSErrors` 必须默认关闭并显式开启。评估消除 `design_fidelity_check` 预检与 `comparePages` 的重复启动，先确认取消生命周期和“缺浏览器不创建不完整报告目录”不变。
  - 不做（本项内）：playwright-core 多路径解析、跨 compare 浏览器池、`waitMs`；DPR/fullPage/动画冻结属于另需验证的采集能力，不随本项搭车。
  - 验收：环境检查报告的尝试顺序与实际启动一致，任一候选被选中后报告记录实际 channel、版本与是否回退；显式 `executablePath` 优先；缺浏览器时不产生不完整报告目录；`chrome` 默认行为不变。只有显式配置候选后，才验收自动回退。
- **P1-6 证据来源哈希与配置来源（有明确使用场景再做）**
  - 先验证：报告是否会被再次打开、分享或作为验收依据，是否出现过配置或条件混用；没有这些需求时只保留 P0-2 的最小记录。
  - 涉及：`lib/core/engine.js`、`lib/core/analysis.js`、`lib/report/report.js`、`lib/routes.js`（如需读取时校验）、相关测试
  - 内容：冻结生效条件快照/哈希和来源；对固定产物记录 SHA-256/字节清单并按需验证；区分“文件在生成后改动”和“配置已过期”，旧报告仍可读。若用于外部验收，另设可信锚点，不依赖同目录摘要。
  - 验收：能发现生成后被替换的图片或空产物；能区分来源是项目配置、未保存表单还是工具调用；修改配置不会把旧报告标成伪造或直接不可用。
- **P1-7 报告外部导出与阅读辅助（先验证需求，再按子项决定）**
  - 先验证：按 2.4 的实际外发需求与接收者试用结果决定是否立项；修复清单须等 P1-1，报告语言须有明确的目标语言用户。
  - 涉及：`lib/report/report.js`、`lib/routes.js`、`locale/`、`lib/config/project-config.js`、`lib/client.js`
  - 内容：验证通过后，先做用户主动触发的自包含 HTML 导出，保留相对路径报告为默认，不自动生成或上传；导出前说明包含页面截图、标题、URL/本机路径等，导出文件不再受 owner 鉴权保护。同步处理图片原图链接、文件大小提示和导出后完整性校验；若经路由提供则更新 `REPORT_FILES`、content-type 和 CSP。Markdown 只作经确认的外发文本摘要；报告语言使用独立于 `capture.locale` 的配置，不复用浏览器页面语言。本项不生成“修复清单”，最多提供标明“自动候选/已确认”的待核对索引。
  - 验收：有验证需求确实存在且重复出现的记录；导出的单文件在无 DSH、无原报告目录时可读三张图和正文，点图行为正常；导出由用户主动触发并提示内容范围；默认报告、相对路径加载和权限边界不变。

### P2：按需增强

- SARIF 2.1.0 / JUnit XML 导出（有稳定可复现的判定、规则/发现标识和确定的 CI 使用方后再评估）；
- 风格指标（色板/明度/饱和/边缘密度/填充率）作为参考证据；
- 通用工程化按 2.9 的结论按需做：探索质量基准在改探索逻辑时手跑（`bench:coverage --strict`），lint、golden、CI、性能门槛不整体立项；
- 更丰富的知识库/案例共享（须先有 2.2 的确认语义与 2.6 的 `knownIssues`，不另建一套）；
- 有真实需求与误报数据后，再评估字面期望值/哈希 stale/门禁、更多几何断言（`withinViewport`/`noOverlap`/`notClipped`/`visible`）和页面审计模式；
- 如将来需要支持图片/Paper 设计稿，再评估设计图导出与 Paper 相关脚本。

---

## 7. 关键代码对照索引

| 能力 | 我们 | 对方 |
| --- | --- | --- |
| 像素差 | `lib/core/inpage.js:19` `analyzeImages`、`lib/core/engine.js:155` 调用 | `lib/diff.js` `diffImages`、`resampleRgb`、`findRegions` |
| 文本样式证据 | `lib/core/inpage.js:447` `collectTextElements`、`lib/core/engine.js:604` `buildStyleFindings` | `lib/probe.js` `pageReadStyles`、`lib/spec.js` `compareProperty` |
| 页面审计/几何 | 无 | `lib/probe.js` `pageAudit`、`lib/spec.js` `validateExpect` |
| 截图 | `lib/core/engine.js:328` `captureSide`、`lib/exploration/explore.js:321-323` `saveScreenshot`（DPR 固定见 `lib/exploration/explore.js:238`） | `lib/browser.js` `capturePage`（fullPage/dpr/channels） |
| 报告 | `lib/report/report.js:44` `renderReport` | `lib/report.js` `buildReport`、`renderMarkdown`、`renderHtml`、`buildFixList`、`validateReportAssets` |
| 配置/档案 | `lib/config/project-config.js` | `lib/profile.js`、`profiles/`、`schemas/ui-spec.schema.json` |
| 配对 | `lib/pairing/pairing.js`、`lib/pairing/model-pairing.js`、`lib/core/analysis.js` | 无自动配对；依赖设计源/契约 |
| 基线与回归 | 无（2.5 待验证，未立项） | `lib/baseline.js`、`scripts/baseline.mjs`；run 内 CLI 截图对比 |
| 评审/规则 | 无 | `lib/review.js`、`ui_rules`（`lib/index.js`）、`evaluateRulesGate`（`lib/report.js`） |
| Agent 集成 | `lib/index.js` 注册 5 个工具、`lib/client.js` 侧栏页面；无 skill/预设（2.7 待验证） | `lib/skill.js` + `skills/ui-restore/SKILL.md`、`cordis.patch.yml` 五个预设 |
| 路径安全 | owner 路由校验、配置根校验、报告/探索预览路径使用无签名 base64 编码（不是鉴权 token，靠目录规则 + realpath 边界） | `lib/paths.js` `assertWorkspacePath`、`lib/review.js` 不跟符号链接 |
| 环境/浏览器 | `lib/config/environment.js` 预检与安装提示 | `lib/browser.js` 多 channel 回退与 playwright 解析 |

---

## 8. 后续实现约束

1. 保持默认行为向后兼容：现有 `design_fidelity_check`、`design_fidelity_pages`、配置格式、报告字段不删不改名；新增字段作为扩展。现有 `threshold` 参数（1–255 像素通道差）必须保留语义与兼容性；不新增全局 `score` 或 `scoreThreshold` 通过线。像素阈值只作为灵敏度，保留逐次覆盖语义并记录实际生效值；不要把正常覆盖升级为 warning，也不要引入 declared/effective 的强制锁定。
2. 不改变我们「默认不自动判定最终结论」的产品定位；契约判定/门禁必须显式开启并标明是显式期望还是自动候选。
3. 所有新增比较逻辑必须有确定性夹具测试；边界（尺寸不一致时的共同区/独有区、未比较面积不进入分母、空资产、选择器缺失、失效哈希、重启恢复）纳入测试；若 2.5 验证通过并实施基线，再把基线条件不匹配纳入测试；若未来引入 DPR/fullPage，再把相应坐标边界纳入测试。
4. 保留已有安全与并发设计：探索请求限制、配置 revision 写锁、报告路由 owner 校验、环境只读预检；新增 manifest/导出一律明确路径校验规则与鉴权边界（现有 `isTaskArtifactDir` 对报告根的直接子目录判定过宽，不能直接复用到 manifest；base64 路径编码不是鉴权 token；新增报告文件需更新路由白名单与 CSP）。自包含导出必须是用户主动触发的离界动作，说明会带走的内容；导出文件不再受 owner 路由鉴权保护。
5. 领域词表不写死在核心配对算法里：优先用通用结构信号和 fixture 验证（跨领域对照）；确有项目专用术语需求时，再考虑可选配置，不先做术语表 schema。
6. 像素比较保持原始像素、左上重叠与现有阈值，不做缩放或居中对齐；尺寸不同的未比较面积必须单列。契约选择器、持久化位置和（若实际引入的）DPR/fullPage 坐标模型仍须在实现前确定；不能先做采集缩放再临时补 DOM 坐标转换、文本证据 area/样式坐标，也不能假设报告已有图像叠加框（当前无叠加框，如新增须单独定义坐标与测试）。
7. 测试与工程化按 2.9 取舍：测试跟着新语义验收走，不设覆盖率百分比或耗时门槛；存在浏览器依赖的测试在 CI 中不得以“缺 Chrome → skip → 全绿”通过；`package.json` 的 `files` 白名单要有测试守护。
