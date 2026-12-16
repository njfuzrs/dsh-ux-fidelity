# dsh-ux-fidelity 与 dsh-ui-restore 对比分析及改进清单

- 分析日期：2026-12-16
- 本文对象：
  - 当前插件：`dsh-ux-fidelity`（本仓库，version `0.1.0`）
  - 参考插件：`/Users/zhourusheng/.dsh/profiles/desktop/node_modules/dsh-ui-restore`（`dsh-ui-restore@0.11.0`）
- 分析范围：两边的 Host 工具、Client/预设入口、浏览器采集、像素差异、计算样式/契约探针、报告、配置/档案、基线与知识沉淀、Agent 集成、测试与发布结构。
- 结论：两个插件定位不同，不能整体替换。`dsh-ux-fidelity` 的自动双端探索、状态配对、人工确认、页面交互和安全限制是独有优势；`dsh-ui-restore` 在**契约化期望、报告输出与外部消费、基线回归、项目档案化和 Agent 方法化**上功能更完整，值得分层评估。这些能力是否引入要按真实需求和代价判断；报告输出形态更多，不等于我们都应补齐。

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
| 权限与安全 | 探索时限制为浏览型 GET/HEAD/OPTIONS、禁跨站导航、隔离 WebSocket、跳过提交型操作 | 工作区路径限制、只读验收预设、规则命令只来自档案（命令本身不是沙箱） |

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

**我们的现状与已核实事实**：`inpage.js:19` 的 `analyzeImages`

- 宽高取两张图的最小值，从左上角开始只比较重叠区域；尺寸不一致时产生 warning，不缩放。`engine.js:240-278` 已输出 `changedPixels`、`totalPixels`、`differencePercent`、两侧截图尺寸和精确的 `dimensionsMatch`。其中 `totalPixels` 是重叠区面积，尺寸不同的那部分没有进入量化。
- 设计和实现共用同一 `contextOptions`（`engine.js:139-149`），DPR 固定为 1；两侧都没有 selector 时，同一视口截图的像素尺寸必然相同。本地当前保留的 12 份 `result.json` 也全部是 viewport 模式、DPR 1、`dimensionsMatch: true`。样本很小，不能据此估计发生率，但符合代码结构；主要可能遇到尺寸分支的是 selector 模式和未来增加的 fullPage。
- 报告已经三分栏并排展示设计、实现、差异三张图（`report.js:208-224`）；没有拼成一张 `sideBySidePng`，但不存在“看不到左右对照”的空缺。
- `differencePercent` 已经是超过阈值的像素占比；`region.score` 是区域差异能量和，与“整体相似度”不是同一量纲。再加一个 `score = 1 - diffRatio` 没有新增信息，还会与 `region.score` 混淆。
- `totalRegionCount` 已返回，展示区域数也已知，`droppedRegions` 可以相减得到；真正没有直接汇总的是被截断区域包含的 changed pixels（`droppedPixels`）。当前 12 份样本均未发生区域截断，这只能算低优先级的覆盖透明度补全。
- 浏览器上下文固定 `deviceScaleFactor: 1`（`engine.js:141`、`explore.js:224`），`captureSide`/`captureTarget` 只有 viewport 或单个 selector 模式，没有 DPR、全页截图参数；报告元信息写死“DPR 1”（`report.js:190`）。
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
- **只有实际引入 DPR 或 fullPage 时，才需要坐标联动改造**，且不是对齐变换：`engine.js:164-171` 用 `diff.regions[].bbox + captureOrigin` 生成文档坐标；`captureOrigin` 在 viewport 模式是 `scrollX/scrollY`，selector 模式是元素文档位置 `rect.left/top + scrollX/Y`（`engine.js:430-449`）。DPR 模式下需从原始截图 px 除以 DPR 得到 CSS 偏移，再结合滚动/元素原点到文档坐标；fullPage 则以文档原点计并单独定义滚动语义。必须覆盖 `mapCandidates`（`engine.js:554-565`）、`collectTextElements` 的 `area`（`engine.js:178-190`）和样式 finding 的 `imageBox`（`engine.js:675`）。只改截图不改这些消费者会让候选元素、文本样式筛选和样式坐标一起错位；测试应覆盖 DPR=2、全页截图、selector/viewport 混合及非零滚动，以及文本 area / 样式 box-line 坐标。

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

**我们的现状/问题**（已核对当前代码；`engine.js:604` 的 `buildStyleFindings`、`inpage.js:447` 的 `collectTextElements`）

- `design_fidelity_check` 已有 `designSelector`、`appSelector` 和分离的 `designActions`、`appActions`（`index.js:729-732`），但选择器目前用于裁剪截图或限定采集区域，不能把一对组件保存成可复用检查，也缺少基于这对组件的属性比较。因此不是“没有显式选择器配对”，缺的是可复用的语义绑定和断言。
- 自动样式证据只比较两侧各自唯一的可见文本或 `aria-label`（`engine.js:619-673`）：重复文本组会被整组跳过；没有自身文本/`aria-label` 的非文本元素不会被采集；只承载子元素文本的容器没有自己的样式条目。带唯一 `aria-label` 的图标按钮**会**进入比较，并非所有图标按钮都会被跳过。
- 样式比较是原始字符串严格相等（`diffStyleObjects`），没有类型化、容差、严重级别。
- 区域卡片的样式差异只比较两边第一个几何候选（`engine.js:225`），只是提示，不具备语义可靠性。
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

- `engine.js` 的 `result.json` 已记录 `generatedAt`、`capture`、`input`、两侧元数据、各阶段耗时和 warnings（`engine.js:247-295`），结果 schema 已有 `version: 1`；`reportPath` 是工具返回值，不在 `result.json` 内。没有截图/配置哈希或插件版本。
- 页面分析的 `analysisId`、`designId`、`appId` 与对比记录在 `debug.json` 中，但对比结果 `result.json` 没有直接写入这些字段。`debug.json` 的对比记录也不带显式 `reportPath`，与具体报告只能靠目录和记录顺序关联，因此可追溯性存在但不直接；工具摘要也不返回这些元数据。
- `design_fidelity_check` 使用 `threshold: input.threshold ?? config.threshold`（`index.js:726-740`）。这里的 `threshold` 是 1–255 的每像素通道差，不是 0–1 通过线；不存在“覆盖阈值绕过 verdict”的问题。`capture.threshold` 已记录实际生效值，缺少的是来源标记，不是门禁。
- `project-config.js` 的 revision 是对配置文件原始文本的哈希，用于写锁冲突检测。页面可使用尚未保存的表单值分析，直接工具也有自己的调用参数；因此分析条件不一定等于某个配置文件 revision，不能直接把 revision 当作“本次参数来源”。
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
- **配置来源分清三种概念。** `project-config.js` 的 revision 是文件冲突检测用的原始文本哈希；实际条件来自页面表单、项目配置或工具参数；用于复现的是规范化后的生效条件快照及可选内容哈希。只有确实从某版配置文件读取且未被表单改写时，才能记录该 revision 作为来源；未保存修改、直接调用和插件默认应分别标记来源。若以后记录配置来源并做比较，配置变化时旧报告仍是当时条件的真实记录，应仅提示“基于旧配置”，不要自动判为无效。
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

**我们的现状与已核实事实**：`report.js`

- 当前报告在 DSH 侧栏的 iframe 中通过 owner 鉴权路由加载，正文、三张图、候选元素和同名元素样式差异可在一次对比后直接查看。对“本人在 DSH 内查看，然后回到工程修改”的主流程，缺的不是另一个交付格式。
- 报告正文只有单个 `report.html`（同目录还有 `result.json`、`debug.json` 和三张图），图片以相对路径引用（`design.png`、`app.png`、`diff.png`）。只拷贝 HTML 或脱离报告目录打开会破图；直接分享报告链接也不可行：报告路由要求登录且仅 owner 可访问（`routes.js:72-84`），图片还是相对路径。
- 报告文字主要为硬编码中文；`locale/` 主要用于客户端界面，不用于报告正文。报告有区域、候选元素、样式差异和警告，但没有 Markdown 版本、修复清单、基线对比段、历史分数曲线或可选 CI 导出。
- 当前自动候选来自像素区域和几何位置，样式比较只覆盖同名且唯一的可见文本或 `aria-label`；报告明确把区域候选样式差异标为“定位线索，不等同于已确认缺陷”（`report.js:342-351`）。报告也没有到源码文件、行号或修复位置的映射。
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
- **自包含 HTML 只在确认存在外部观看需求后做，并由用户主动触发。** 保留相对路径 HTML 供 DSH 内快速加载，导出是独立副本，不自动上传、不每次对比自动生成。导出前提示包含页面截图、页面标题、URL/本机路径和警告；导出文件不再受报告路由的 owner 鉴权保护，也不能把路由鉴权说成导出文件的保护。仍使用 `esc()` 转义文本；若经路由提供，需同步 `REPORT_FILES`、content-type 和 CSP（现有 CSP 已允许 `img-src 'self' data:`，但只对 `report.html` 设置）。当前图片由 `<a href="./design.png">` 等包住用于点击原图（`report.js:208-224`）：只替换 `img` 的 src 会让点击仍访问不存在的相对路径，导出要明确改写或移除这个交互。验收需在没有 DSH、没有原报告目录的环境中确认正文和三图可读、图片点击行为正常，并给出上文的体积提示。
- **现在不生成“修复清单”。** 在 P1-1 的显式语义绑定之前，最多把现有证据整理成“待核对索引”：区域/候选目标、实际差异值、证据来源，并明确标注“自动候选，未确认”。不凭空生成 `severity` 或用像素差异量冒充业务严重度，也不给确定的修复方向。等有显式绑定和确认证据后，再区分“已确认差异”与“自动候选”生成下一步建议。
- **Markdown 只作为经确认的外发文本摘要。** 它无法承载并排截图；图片用相对路径仍会破链，内嵌 base64 也未必被目标平台接受。若做，要明确它不等于完整视觉证据；Agent 可直接读取结构化结果，不需要为此新增一份 Markdown。
- **报告语言延迟到有真实非中文用户时再做。** 届时报告语言必须用独立配置/参数决定，不能复用控制页面渲染的 `capture.locale`；当前 `<html lang="zh-CN">` 写死在 `report.js:56` 是已知事实，但不构成当前优先级。
- **SARIF / JUnit 保持在 P2。** 至少要等有稳定、可复现的判定语义、规则/发现标识和明确的 CI 使用方；当前没有默认通过/失败结论，候选差异也不是稳定测试结果，强行导出会让 CI 出现假门禁。资产完整性校验归 P0-2，不在本节重复。
- **先用小样本验证，再考虑实现。** 可以从最近 10–20 次真实对比开始，记录到底有多少次需要发给 DSH 外的人；用手工单文件样例让目标接收者实际打开并记录成功率、看懂证据所需时间。要评估“待核对索引/修复建议”，让页面作者给一组真实发现标注“已确认、只是线索、无关”，再看准确率和是否节省时间。没有这些记录，不把 2.4 变成代码任务。

---

### 2.5 基线与纵向回归

**对方实现**：`lib/baseline.js`

- `save` / `compare` / `list`：
  - 保存基线截图及 `meta.json`（视口、阈值、hash、来源）；
  - 将当前截图与基线比较，输出 `compare.json`、差异图、左右对照图；
  - 记录分数/差异率 delta、视口 delta、截图尺寸 delta、上次对比信息；
  - 重新保存基线时先将旧基线归档到 `history/`，不删除旧文件；
  - `compare.json` 基线截图 hash 与当前基线不一致时标记 stale；
  - 报告可展示基线对比段。
- 对方基线实际存放在各自 run 目录下（`baseline/<name>/`），主要解决单次 run 内的复用。

**我们的现状/问题**：

- 只支持「设计稿 ↔ 当前实现页面」单轮对比。
- 没有「已确认实现画面作为基线，之后每轮只和基线比较」的回归流程。
- 每次回归仍需要重新分析、配对、勾选，尽管已有状态图和配对数据。
- 历史结果只是磁盘目录，没有统一基线索引和趋势分析。

**建议与落地约束**：

- 增加基线能力，复用已有分析/配对数据：
  - 对某个配对/固定选择器执行「接受当前页面截图为基线」；
  - 后续重新截同一入口/动作/选择器并与基线比较；
  - 基线按项目 + 设备条件 + 稳定标识（入口 URL + 动作路径 + 选择器/状态指纹 + 截图 hash）版本化，旧版本归档到历史；不能使用当前按单次分析生成的配对 id（`entry`、`design:S1`、`app:S2`，`pairing.js:211,272,295`），重新分析后这些 id 不稳定；
  - 明确基线是「实现页 vs 基线截图」的第三种比较模式，定义它与现有设计↔实现配对、候选采集、样式证据和报告 schema 的关系，以及基线存储位置（profile 报告根或显式工作区导出）和隐私边界；
  - 报告显示相对基线的分数变化和改善/退化。
- 如果做成跨 run 持久化，必须记录设备/DPR/locale/外观/选择器/动作与截图 hash，基线条件不匹配时标 stale；不能只按名字复用导致错配。
- 持久化分析 manifest 后可免去每轮重新探索，只重放已确认路径/选择器；重放仍要经过现有状态校验（`replayView`/`analysis-state-changed`），页面变化导致状态不匹配时应明确报 stale/失败，不能静默回退到入口。

---

### 2.6 项目档案与夹具声明

**对方实现**：`lib/profile.js`、`profiles/`、`schemas/`

- 档案包含：
  - 多设备 `devices[]`（width/height/dpr）；
  - `thresholds`（score、maxRounds）；
  - `rules`（cwd、command、required）；
  - `tokens.files/prefix`；
  - `baseline.pages`；
  - `designSource.kind`（none/image/mcp）及元数据；
  - `design.mode`（reference/from-scratch）、brief、styleRefs、outputs；
  - `api` 接线约定（source/env/enabled/allow/authEnv）；
  - `styleBaseline`、`knowledgeRoot`、`knownIssues`、`notes`。
- 有默认档案、示例配置；`ui-spec` 有 `schemas/ui-spec.schema.json` schema 校验，档案本身由 `lib/profile.js` 归一化并对非法字段给出 warning（不是独立 JSON Schema）。
- 档案文件哈希被写进证据，用于判断规则/评审证据是否过期。

**我们的现状/问题**：`project-config.js`

- 项目配置只有：`version`、`designUrl`、`appUrl`、`width`、`height`、`locale`、`colorScheme`、`threshold`、`explore`（maxDepth/maxStates/maxActionsPerState/maxDurationMs）。
- 单视口、单设备；不能声明多设备回归、已知问题、选择器别名、契约文件、视觉基线等。
- 已有 revision 并发写锁（写页面和工具共享），这是对方没有的优点，应保留。
- `pairing.js:1-8` 中使用了较明显的领域硬编码词表（例如「个体分析」「学生详情」「请选择学生」「暂无数据」等中英文匹配）和专用规则；当前这些正则主要用于 detail/empty 分类（`pairing.js:5-6`），其余评分使用通用结构语义，“跨项目是否自动配对退化”需要跨领域 fixture 验证，不能作为既定结论。

**建议与落地约束**：

- 扩展现有配置 schema（保持兼容，新增字段可选）：
  - `devices[]`：多视口/DPR/语言/外观；需明确一次分析跑全部设备还是选一台、配对/报告/基线/manifest 如何按设备区分、旧 `width/height` 与 `devices` 的优先级和兼容方式；
  - `knownIssues`：文本、选择器或区域标注/忽略；明确它是标注还是抑制，抑制时必须显式列出被忽略项与原因，不能静默隐藏（对方 `knownIssues` 以证据一致性检查为主，也不自动抑制）；
  - `selectors` / `aliases`：显式设计↔实现选择器映射；
  - `specs`：契约文件路径（期望样式/几何断言）；
  - `baseline`：基线标识与模式；
  - 可选 `tokens` 文件引用与 `audit` 开关。
- 保留 revision 冲突检测与原子写锁。
- 新增字段的非法值/缺失值要给出校验 warning 或报错策略并在 schema 中写清；注意现有 `normalizeConfig` 对非法 `width`/`height`/`threshold` 等是抛出 `SetupError`（`project-config.js:242-247`），不要把现有错误契约静默改成 warning；现有阈值等字段要继续兼容旧配置文件。
- 把 `pairing.js` 的领域词表移入配置（项目术语表/通用结构信号 `aria-label`、heading、active tab、overlay、实体文本），或者默认去掉项目专用正则，只用通用标签/结构/路径语义。

---

### 2.7 Agent 方法化：skill、预设边界与知识库

**对方实现**：

- `lib/skill.js` 通过 `ctx.inject(['skills'])` 注册包内 `skills/ui-restore/SKILL.md`；没有 skills service 时静默跳过，不影响工具挂载。
- SKILL 写明固定工作流：先建/读项目档案 → 能力探测 → 选择设计源/模式 → 执行流程 → 阈值与轮次 → 报告判定；并写明安全边界、输出契约、常见失败处理。
- 5 个预设：队长、设计师、画师、验收者、接线者；用挂载工具和 persona 划分职责；验收者只读且预设不挂 shell，设计评审和规则门禁由 Host 工具写入。
- 知识库 CLI `scripts/kb.mjs`：按项目/案例/patterns 组织，限制在知识根内相对路径，禁止删除，案例只在用户明确要求时写，失败案例保留；`docs/knowledge/README.md` 说明格式。
- 对方 README 描述 Paper 直读、设计图、参考页、无素材、from-scratch 五种素材路径，但代码里 `designSource.kind` 枚举只有 `none | image | mcp`，另有 `design.mode` 的 `reference | from-scratch`（`lib/profile.js:61-63`）；from-scratch 时先由设计角色产出设计包，验收者用 `ui_review` 写评审并由 `designHash` 校验。
- 另外提供 `paper-export.mjs`、`paper-to-ui-spec.mjs`、`baseline.mjs`、`selftest.mjs`、`benchmark.mjs` 等工具脚本。

**我们的现状/问题**：

- 已有 5 个工具和详细描述，但缺少随包自动注册的 skill/playbook，Agent 需要自己理解「先分析→配对→确认→对比」、何时使用模型辅助、哪些操作需要人工确认。
- 没有角色/权限模型；这对我们不是必需，但一个只读复检/诊断预设可能有用。
- 没有案例/知识沉淀；每次分析的经验只留在当前会话或 `debug.json`。
- 打包清单（`package.json` files）包含当前必需文件，但没有方法文档、skill 资产。

**建议与落地约束**：

- 先加一个轻量 skill（例如 `skills/design-fidelity/SKILL.md`），由插件加载时通过可选 `ctx.inject(['skills'])` 注册，内容覆盖：
  - 推荐工具顺序与状态确认要求；
  - `design_fidelity_pages` analyze/compare 的用法与限制；
  - 模型辅助配对何时开启、哪些数据会发送；
  - 如何从差异区域/选择器定位代码；
  - 安全约束（测试环境、禁止误点、深度 0 的含义）。
- 可选加一个只读「UX 复检」预设，不要一次引入五预设体系。
- 可选增加轻量项目知识文件（如 `knownIssues`/案例摘要）随项目配置或报告根保存，避免完整知识库 CLI 的复杂度。
- 关于对方的设计源与评审门：其 Paper 直读、设计角色、五个预设和 `ui_review`/`designHash` 属于完整的「从零设计→实现→验收」闭环。当前我们聚焦「已有设计 HTML/页面 ↔ 实现页面」的差异诊断，**只借鉴哈希/评审/证据机制**；不为学习对方引入 Paper MCP 或设计角色，将来支持图片设计稿时再考虑设计图/Paper 导出脚本。
- 权限上的边界按对方文档同样成立：预设级移除 shell 只作用于该预设，Host 平面挂载的工具仍可能被继承；`ui_rules` 只执行档案声明的命令，但命令继承用户权限、不是沙箱。因此我们不应引入 shell 规则执行，除非明确作为可选且高风险能力。

---

### 2.8 浏览器与采集工程细节

**对方实现**：`lib/browser.js`

- 浏览器启动顺序：`executablePath` → `chromium` → `chrome` → `msedge`，逐个尝试并汇总失败原因。
- `playwright-core` 解析顺序：包内依赖、`DSH_UI_RESTORE_PLAYWRIGHT`、profile 的 node_modules、DSH 安装目录。
- 上下文写死 `ignoreHTTPSErrors: true`（`lib/browser.js:187`，不是可配置项）与 locale；注入 `FREEZE_STYLE` 冻结动画/过渡/光标；提供 `withBrowserSession` 复用浏览器。
- `ui_capture` 支持 `fullPage`、`selector`、`dpr`、`waitMs`，返回真实像素尺寸、CSS 尺寸和 channel。

**我们的现状/问题**：

- `engine.js:123` 用固定 `chromium.launch({ channel: browserChannel, headless: true })`，只尝试单一 channel；环境检查也只检测配置 channel（`environment.js`）。
- `engine.js:141` 与 `explore.js:224` 都固定 `deviceScaleFactor: 1`；报告元信息写死“DPR 1”（`report.js:190`）；没有 fullPage；本地/远端页面等待已有 `settleView`/`waitForPageReady`（这点不错）。
- 已有动画处理：截图时 `animations: 'disabled'`，本地页 `settleView` 会 finish 短动画；但没有统一注入冻结样式，也没有可选的 HTTPS 证书忽略（默认保持证书校验）。
- 缺少 `executablePath` 自定义浏览器、profile/DSH 安装目录解析 playwright 的兜底。
- 我们的优势：环境预检、可复制安装命令、缺浏览器时的明确错误；探索时的安全路由拦截和状态探索去重是对方没有的。

**建议与落地约束**：

- 保留环境预检，扩展为支持：
  - channel 尝试顺序（配置数组）+ `executablePath`；
  - 如引入 HTTPS 证书忽略，必须显式配置且默认保持证书校验（不要照搬对方的写死 `true`）；
  - playwright 解析兜底（包内 → 环境变量 → profile → 安装目录）；
  - 采集参数 `dpr`、`fullPage`（以及等待时间）。
- 环境检查与回退策略必须一致：`environment.js` 应返回每个 channel 的尝试结果和实际可用 channel；`browserChannel` 保持单字符串兼容，同时可新增 `channels` 数组，`executablePath` 优先级最高。
- `fullPage` 与单个 `selector` 同时传入时明确定义优先级并写 warning，结果中记录实际截图模式；保持缺浏览器时不创建不完整报告目录的现有约束。
- 批量对比时复用浏览器实例，减少每组重新启动开销；注意当前 `compare-pair` 每次经 `comparePages` 启动并关闭浏览器（`engine.js:123-124,302`），跨请求复用需要设计生命周期、取消和崩溃恢复。
- 保留并继续强化双侧探索的安全限制（GET/HEAD/OPTIONS 白名单、禁止跨站导航、WebSocket 隔离、跳过提交型操作）。

---

### 2.9 测试、夹具与工程化

**对方实现**：

- `scripts/selftest.mjs`（核心无需浏览器 + `--browser` 浏览器链路）、`scripts/e2e.mjs`、`scripts/benchmark.mjs`、`scripts/fixtures/`、`coverage`（c8）、`oxlint`、发布脚本 `release.mjs`。
- `package.json` 提供 `selftest`、`selftest:browser`、`coverage`、`check` 等脚本。
- 路径安全、哈希绑定、报告资产校验等都有自测覆盖。

**我们的现状/优势**：

- 已有较完整的 `tests/` 单测与 Chrome 冒烟：`engine-smoke.test.js`、`paired-smoke.test.js`、`routes.test.js`、`pairing.test.js`、`project-config.test.js`、`report.test.js`、`explore.test.js` 等，以及 `npm run check` / `npm test` / `npm run smoke`。
- 缺少：
  - 结果 schema/契约的 golden fixture 测试；
  - 报告资产校验测试（当前没有该功能）；
  - 跨重启持久化（分析 manifest）测试；
  - 基线回归测试；
  - 实际引入 DPR/fullPage 后的坐标变换测试（候选区域与样式 box-line 坐标；报告叠加框目前不存在，如新增需单独测试）；
  - 性能基线/性能门槛断言：当前已有 `bench/coverage.js`、`fixtures/coverage.html` 与 `package.json` 的 `bench:coverage`，但未接入 CI 或作为断言；
  - lint（目前只有 `node --check` 语法检查）。

**建议与落地约束**：

- 为新增的像素比较边界/未比较面积统计、契约比较、几何断言、契约哈希、基线归档分别加确定性单测；若按 2.4 实现自包含导出，再测相对路径改写、转义、体积提示和导出副本完整性。若实际引入 DPR/fullPage，再补相应坐标变换测试。
- 在 `tests/engine-smoke.test.js` 及探索/分析测试中加入尺寸不一致时共同区/两侧独有面积断言；若引入 DPR=2、fullPage，再加入不同宽高、selector/viewport 混合、滚动偏移非零时的候选坐标与文本证据 area / 样式坐标断言（报告叠加框若实现再单独断言）；注意现有 `engine-smoke.test.js` 在没有本机 Chrome 时跳过。
- 引入 lint 或至少增加静态检查脚本；保持现有测试不被削弱。

---

## 3. 我们当前代码中已识别的具体问题清单

按影响排序（☐ 待处理，作为改进工作项）；其中 12–14 是待验证的报告增强机会，不应仅因能力缺失直接排入 P0：

1. **尺寸不一致时，未比较区域只有 warning、没有量化**：`inpage.js:19` 取宽高最小值，只比较左上重叠区；`totalPixels` 与 `differencePercent` 的分母都是重叠区。默认同视口同 DPR 的两张视口截图本来同尺寸，当前 12 份样本也全部 `dimensionsMatch: true`；selector 或未来 fullPage 才更常触发。应单列一起比较的面积与两侧独有面积，不应以缩放或居中填补。
2. **量化字段已经够用，不应把 `score` 当还原度；截断覆盖可按需补**：现有 `changedPixels`/`totalPixels`/`differencePercent` 已表达整体像素差，报告也已并排展示三图（`report.js:208-224`）；再增整体 `score`/`diffRatio` 或左右拼图没有新信息。`droppedRegions` 可由 `totalRegionCount` 减展示数得到，`droppedPixels` 是可选的低优先级覆盖率补全；当前 12 份样本均未发生区域截断。
3. **计算样式对比覆盖面窄**：`engine.js:604` 仅唯一匹配可见文本/aria-label 的元素；重复文本组、无自身文本/`aria-label` 的非文本元素、仅承载子元素文本的容器不覆盖（带唯一 aria-label 的图标仍可进入比较）。
4. **样式比较是严格字符串相等，缺少显式容差**：`diffStyleObjects` 没有类型化容差和严重级别。2026-12-16 的小样本没有发现仅因颜色语法不同而产生的差异；常见写法已被浏览器归一化，归一化主要对手写期望值和少量现代 CSS 表示有价值，不应优先建设通用归一化规则库。
5. **候选样式差异语义不可靠**：`engine.js:225` 只比较区域几何候选中的第一个元素，不能当结论。
6. **缺少可复用的显式语义绑定与属性检查**：`design_fidelity_check` 已有 `designSelector`/`appSelector`/`designActions`/`appActions`，但只用于截图裁剪和状态；没有把确认过的组件关系保存为带状态作用域的可复用检查，也不能对这些任意组件比较计算样式或报告缺失选择器。自动样式证据只覆盖两侧唯一同名文本/`aria-label`，重复文本组、没有自身文本的非文本元素和只承载子元素的容器不会得到样式证据（2026-12-16 已用合成夹具和一份真实原型核对其机制，未验证普遍频率）。
7. **没有几何断言，但不能直接打包实现**：先做选择器存在性和显式 bbox；`withinViewport`/`notClipped`/`noOverlap`/`visible` 需要先定义滚动、裁切、遮挡、成对重叠等语义并测误报，不能按对方清单全量照搬。
8. **没有页面审计模式**：溢出、缺 alt、硬编码颜色、焦点样式、空态等属于通用可访问性/lint，不是设计↔实现对等性；保留为独立的可选项，不并入 2.2 核心。
9. **来源字段不完整，优先级低于当前差异质量问题**：`engine.js` 未记录截图哈希、工具版本等；`result.json` 未直接写入 analysis/配对 id，`debug.json` 中已有 `analysisId` 和 comparison id，但没有显式 `reportPath`。补齐有可追溯性价值，但不应上升为抗篡改或改变 verdict 定位。
10. **阈值可逐次覆盖是有意的灵敏度设置，不是缺陷**：`index.js:735` 允许 `input.threshold` 覆盖配置（该值是 1–255 像素通道差），`capture.threshold` 已记录本次生效值。可以补来源字段，但不要按参考实现锁死参数、给正常覆盖发 warning 或引入 `declared/effective` 强制语义；将来若做门禁，应另设独立判定字段。
11. **分析重放依赖内存**：Host 仅保留最近 32 次分析（README 说明），重启/淘汰后需要重新分析；磁盘缺少分析 manifest。
12. **报告的外部可携带性有限，但需求未验证**：报告依赖相对路径图片和 DSH 内 owner 路由，单拷 HTML 会破图；这只影响对外分享，不影响当前侧栏内查看。本机 13 份样本 HTML 中位约 53KB、三张 PNG 合计约 805KB，内联估算中位约 1.1MB，且没有外发频率数据。先验证外发需求，再决定是否做按需自包含导出（2.4）。
13. **没有可靠的修复清单，不要用自动候选凑**：现有区域、候选和样式差异只是定位证据；几何候选不保证语义对应，也没有源码位置或业务严重度，不能推出修复方向。P1-1 前最多生成标明“自动候选、未确认”的待核对索引；基线对比和历史趋势属 2.5，不是报告模板缺口。
14. **报告正文硬编码中文**：`report.js` 未接入 `locale/` 文件；仅在确认有非中文用户后再做。届时报告语言应由独立于 `capture.locale` 的配置决定。
15. **缺少基线回归能力**：不能「接受当前画面为基线」并进行后续回归、历史归档、stale 检测。
16. **项目配置字段不足**：`project-config.js` 仅单视口与少量字段；无多设备、knownIssues、选择器别名、契约路径、基线/审计配置。
17. **配对语义存在领域硬编码**：`pairing.js:1-8` 依赖中文/英文学生场景词表做 detail/empty 分类，其他项目泛化需要清理或配置化，并用跨领域 fixture 验证。
18. **缺少随包 skill/方法文档**：Agent 使用流程与安全约束没有通过 `ctx.inject(['skills'], ...)` → `skillCtx.skills.register()` 自动提供给模型（参考对方 `lib/skill.js:87-91`；缺少 skills service 时应跳过注册而不影响工具挂载）。
19. **无案例/知识沉淀**：没有项目级 knownIssues 案例库或协作沉淀机制（即使不做完整 CLI，也应提供最小记录方式）。
20. **浏览器启动无回退与自定义路径**：只支持单一 `browserChannel`，无 `chromium → chrome → msedge` 回退、无 `executablePath`；也未提供可选的 HTTPS 证书忽略（默认保持校验是安全优势）。
21. **缺少多设备/DPR/fullPage 采集能力（独立能力，按需）**：`explore.js:224` / `engine.js:141` 固定 DPR，`report.js:190` 写死“DPR 1”，不能满足 H5、Retina、长页面场景；相关 DOM 坐标转换也尚未实现。引入时两侧使用同一 DPR，不因此增加画布缩放；fullPage 的高度差应按 2.1 单列，不能自动对齐。
22. **工程化仍缺 lint 与 CI 性能门槛**：语法检查为 `node --check`、测试为 `node --test`，已有 `bench:coverage` 与 `bench/coverage.js`、`fixtures/coverage.html`，但缺少 lint、golden fixture 和 CI 中的性能基线/回归断言。
23. **分析配对/重放无法跨会话复用**：重启后 Host 内存中的配对/动作路径丢失，需重新分析（报告、截图、result.json 仍保存在磁盘）；契约与基线功能尚未实现，目前不存在其哈希过期检查。

---

## 4. 我们已有的优势（不要为学习对方而丢失）

1. **双侧自动探索**：真实点击建立页面状态图，状态去重、深度/状态/动作/时长上限、动作截断说明；对方没有。
2. **状态配对**：按 active tab、主标题、overlay/empty/detail、实体/样本、路径语义和规则评分自动配对候选，并支持 LLM 辅助排序（`pairing.js`、`model-pairing.js`）。
3. **人工确认流程与侧边栏页面**：逐步流程、配置中心、候选确认、勾选控制、分析详情弹窗、报告页内查看（`client.js`、`routes.js`）。
4. **探索安全限制**：只允许浏览型方法、同源导航限制、WebSocket 隔离、跳过表单/提交/删除/退出等操作（`page-state.js:10`、`explore.js`）。
5. **良好的状态稳定性设计**：`settleView` 等待 loading/skeleton/字体/动画，重放时校验页面 key，避免静默回退入口（`page-state.js` `replayView`、`engine.js:311-321`）。
6. **配置并发安全**：`project-config.js:40` 写锁 + revision 冲突检测，防止页面与工具互相覆盖。
7. **环境预检与可操作错误**：缺 playwright/chrome 时返回安装命令或下载地址，不自动安装，不创建不完整报告（`environment.js`）。
8. **已有较完善的测试基础**：`tests/` 覆盖路由、配对、配置、报告、探索和 Chrome 冒烟。

---

## 5. 不建议照搬对方的部分

| 对方机制 | 原因 |
| --- | --- |
| 默认复合 `verdict = pass/fail` 作为唯一结论 | 我们的定位是发现并解释差异，默认输出应保持证据性；可做**可选**契约门禁，不应改变默认行为。 |
| 默认把截图 contain 缩放到设计画布并报告整体 `score` | 我们比较的是同条件采集的活页面，同尺寸是正常路径；缩放会掩盖几何差，居中会制造假差异，`score` 不表示还原度或严重度（见 2.1）。 |
| 五个固定 Agent 预设 | 对诊断工具过重；先通过 skill + 可选单只读预设解决使用引导即可。 |
| `ui_rules` 执行 shell 命令 | 引入命令执行/权限风险；我们当前不执行项目命令、不启动服务，是安全优势。命令继承用户权限且不是沙箱。 |
| 强制所有产物写入项目工作区 | 我们使用 DSH profile 报告根有隐私/隔离考虑；应保留默认位置，额外提供可选导出/项目级共享。 |
| 只能以静态 `ui-spec` 为主入口 | 我们的自动探索和配对是核心价值，契约应作为补充层，不替代发现流程。 |
| 固定评审/知识库的重流程 | 可以借鉴 `knownIssues`、案例记录思想，但不必引入完整五人角色、复杂知识根 CLI 和发布流水。 |
| Paper MCP / 设计角色 / from-scratch 设计包 | 属于「从零设计→实现」的闭环，当前我们只做「已有设计 HTML/页面 ↔ 实现页面」诊断；将来支持图片设计稿时再按需引入。 |

---

## 6. 分阶段改进路线

执行顺序遵循三件前置设计决策：**(1)** 像素比较保持原始坐标，不缩放也不居中，尺寸不同的未比较面积单列；若将来引入 DPR/fullPage，再将其与 DOM 证据坐标一起设计；**(2)** 契约 schema 支持设计/实现双选择器；**(3)** 持久化、基线与受管报告查看遵守 profile 隐私边界和路由鉴权；自包含导出是用户主动触发的离界动作，导出文件不受报告路由的 owner 鉴权保护。P0 只依赖这些数据模型的兼容扩展，P1 再叠加上层能力。

### P0：低风险、先完善证据质量与可解释性

- **P0-1 像素比较边界与覆盖率**
  - 涉及：`inpage.js`、`engine.js`、`report.js`、`tests/engine-smoke.test.js`、`tests/report.test.js`
  - 内容：保持原始像素坐标、现有阈值和“只比较左上重叠区”，不做缩放或居中。尺寸不一致时除现有 warning 外，单列共同比较区、设计独有区、实现独有区及各自占比；独有区不算 changed pixels，也不混入现有百分比分母，同时保留两侧原始尺寸和采集模式。可按需增加“前 N 个差异区域覆盖多少 changed pixels”的覆盖率。不新增全局 `score`/`diffRatio` 近义字段或通过线，不为此做 side-by-side 拼图、白底合成；DPR/fullPage 不在本项捆绑，若做则按 2.1 独立设计并先与 2.6 的 `devices[]` 统一。
  - 验收：同尺寸结果完全不变；selector 造成的尺寸不一致不做缩放，报告能看出共同区、设计独有区、实现独有区及其占比；未参与比较的像素不计入 `changedPixels`/`differencePercent`；新增断言覆盖两侧更宽/更高/宽高比不同。若将来引入 DPR/fullPage，再单独验收坐标、候选和文本证据。
- **P0-2 产物完整性与最小来源记录**
  - 涉及：`engine.js`、`analysis.js`、`index.js`、`report.js`、`summarize-result.js`、相关测试
  - 内容：保留现有 `threshold` 的 1–255 语义和逐次覆盖。写盘后核对固定产物：`design.png`、`app.png`、`diff.png`、`report.html` 存在且非空，`result.json` 可解析，并记录报告是否完整；缺失时给出 warning。页面分析把 `analysisId`/`designId`/`appId` 直接写入结果，直接调用使用局部 run id；补插件版本和浏览器版本。不要将配置文件 revision 当作生效条件，不要默认写入 cwd/session id。
  - 验收：完整报告的所有固定产物可读；删除/清空其中任意一项能标出不完整；分步分析的报告能直接关联分析及配对 id；默认阈值调用和“不判定最终通过/失败”的定位不变。
  - 不在本项内：截图哈希绑定、配置变化提示、通用 HTML 资产扫描与哈希 manifest。共享报告需求先按 2.4 验证再看 P1-7；基线、CI 需求另行判断；证据来源哈希按 P1-6。
- **P0-3 分析持久化**
  - 涉及：`analysis.js`、`routes.js`、`index.js`、`client.js`、README
  - 内容：将分析任务、双侧状态、配对、重放路径、报告目录写入报告根目录 manifest；采用原子写入、权限收敛、owner 校验、独立于 `handleReport` 的严格路径规则（manifest 目录通不过现有 `isTaskArtifactDir`）、保留期限与旧版本降级读取；明确 manifest 清理只删索引不删报告。
  - 验收：重启 Host 后仍能列出/重放上次分析的配对；旧内存淘汰不再导致历史分析不可用；非法路径/未认证请求被拒绝；manifest 路径越界/指向任意目录时被拒绝。

### P1：提升核心能力与长期价值

- **P1-1 显式语义绑定 + 有限属性比较（先验证，再扩）**
  - 涉及：新增绑定/检查模块（例如 `binding.js` / `probe.js`）、`inpage.js`、`engine.js`、`project-config.js`、`client.js`、`report.js`
  - 先验证：用真实页面比较现有自动证据与新增检查，记录增量真缺陷、误报、制作耗时和改动后复用率；无证据不扩为完整契约/几何体系。
  - 内容：把已确认的 `designSelector`↔`appSelector` 与两侧各自动作保存为带状态作用域的检查（不依赖临时分析配对 id）；同状态实时比较设计侧/实现侧计算样式；属性白名单、显式小范围数值容差、`selectorMisses`（标明侧别）、重复/隐藏命中规则；报告分栏且不输出整体 verdict。字面期望值、哈希 stale、几何断言、严重级/门禁均为后续可选项（见 2.2）。
  - 验收：固定夹具上的重复同名按钮改色、无名称图标改背景、卡片容器改圆角，在当前自动样式证据为 0 时显式绑定能报出属性差及两侧选择器；缺失选择器按侧报告；重复/多状态按定义处理；容差有确定性测试；无默认 pass/fail。几何/审计另立验证门槛。
- **P1-2 基线与回归**
  - 涉及：新增基线模块、`analysis.js`、`routes.js`、`report.js`、`client.js`
  - 内容：接受当前状态为基线、按同一路径/选择器重放对比、基线版本归档、stale 检测、报告对比段；基线标识使用入口 URL + 动作路径 + 选择器/状态指纹 + 设备条件等稳定指纹（不使用单次分析的配对 id）；定义「实现页 vs 基线」第三比较模式与现有设计↔实现配对/候选/样式证据/报告 schema 的关系；明确基线存储位置与隐私边界；跨 run 基线记录设备/DPR/locale/外观/动作/截图 hash；重放基于状态校验，失效时标 stale。
  - 验收：二次篡改页面样式可得到退化结果；基线重新保存不覆盖历史；条件不匹配或 hash 变化/重放失效的基线被识别为 stale。
- **P1-3 项目配置扩展与去硬编码**
  - 涉及：`project-config.js`、`client.js`、`pairing.js`、`index.js`
  - 内容：多设备/DPR（定义分析/devices 选择/配对报告/manifest 的设备维度、旧 width/height 兼容与优先级）、knownIssues（区分标注与抑制，抑制项显式列出）、选择器别名/语义词表、契约/基线路径；将 `pairing.js` 领域词表移出核心或配置化；保留配置 revision 冲突保护与旧配置兼容；明确新增字段非法值策略，不改变现有 `normalizeConfig` 的 `SetupError` 契约。
  - 验收：同一套配对逻辑换一个领域的 fixture 仍能基于结构信号工作；旧配置文件可读；配置冲突仍返回明确错误；多设备报告/重放标识可区分。
- **P1-4 Agent skill 自动注册与轻量方法沉淀**
  - 涉及：新增 `skills/` 资产、`index.js`、`package.json`、README
  - 内容：可选 `ctx.inject(['skills'], skillCtx => skillCtx.effect(() => skillCtx.skills.register(...)))` 注册使用方法和安全边界（缺少 skills service 时跳过注册）；可选只读复检预设；knownIssues/案例最小记录；不引入 shell 规则执行；同步更新 `package.json` 的 `files` 白名单，纳入新增的 skill 与所有新增核心模块（如 `spec.js`/`probe.js`/`baseline.js`）。
  - 验收：缺 skills service 时不影响工具挂载；skill 能指导正确调用顺序；构建发布包包含所有新增文件。
- **P1-5 浏览器层增强**
  - 涉及：`environment.js`、`engine.js`、`explore.js`
  - 内容：channel 回退顺序、`executablePath`、可选的 HTTPS 证书忽略（默认保持校验）、playwright 多路径解析、批量对比复用浏览器（设计跨请求生命周期/取消/崩溃恢复）；环境检查与回退一致，返回每个 channel 尝试结果与实际可用 channel；fullPage/selector 优先级明确。
  - 验收：主 channel 不可用时可自动回退；环境检查报告每个 channel 尝试结果与实际命中 channel；缺浏览器不产生不完整报告目录。
- **P1-6 证据来源哈希与配置来源（有明确使用场景再做）**
  - 先验证：报告是否会被再次打开、分享或作为验收依据，是否出现过配置或条件混用；没有这些需求时只保留 P0-2 的最小记录。
  - 涉及：`engine.js`、`analysis.js`、`report.js`、`routes.js`（如需读取时校验）、相关测试
  - 内容：冻结生效条件快照/哈希和来源；对固定产物记录 SHA-256/字节清单并按需验证；区分“文件在生成后改动”和“配置已过期”，旧报告仍可读。若用于外部验收，另设可信锚点，不依赖同目录摘要。
  - 验收：能发现生成后被替换的图片或空产物；能区分来源是项目配置、未保存表单还是工具调用；修改配置不会把旧报告标成伪造或直接不可用。
- **P1-7 报告外部导出与阅读辅助（先验证需求，再按子项决定）**
  - 先验证：按 2.4 的实际外发需求与接收者试用结果决定是否立项；修复清单须等 P1-1，报告语言须有明确的目标语言用户。
  - 涉及：`report.js`、`routes.js`、`locale/`、`project-config.js`、`client.js`
  - 内容：验证通过后，先做用户主动触发的自包含 HTML 导出，保留相对路径报告为默认，不自动生成或上传；导出前说明包含页面截图、标题、URL/本机路径等，导出文件不再受 owner 鉴权保护。同步处理图片原图链接、文件大小提示和导出后完整性校验；若经路由提供则更新 `REPORT_FILES`、content-type 和 CSP。Markdown 只作经确认的外发文本摘要；报告语言使用独立于 `capture.locale` 的配置，不复用浏览器页面语言。本项不生成“修复清单”，最多提供标明“自动候选/已确认”的待核对索引。
  - 验收：有验证需求确实存在且重复出现的记录；导出的单文件在无 DSH、无原报告目录时可读三张图和正文，点图行为正常；导出由用户主动触发并提示内容范围；默认报告、相对路径加载和权限边界不变。

### P2：按需增强

- SARIF 2.1.0 / JUnit XML 导出（有稳定可复现的判定、规则/发现标识和确定的 CI 使用方后再评估）；
- 风格指标（色板/明度/饱和/边缘密度/填充率）作为参考证据；
- benchmark / lint / golden fixtures / CI 流程完善；
- 更丰富的知识库/案例共享；
- 有真实需求与误报数据后，再评估字面期望值/哈希 stale/门禁、更多几何断言（`withinViewport`/`noOverlap`/`notClipped`/`visible`）和页面审计模式；
- 如将来需要支持图片/Paper 设计稿，再评估设计图导出与 Paper 相关脚本。

---

## 7. 关键代码对照索引

| 能力 | 我们 | 对方 |
| --- | --- | --- |
| 像素差 | `inpage.js:19` `analyzeImages`、`engine.js:155` 调用 | `lib/diff.js` `diffImages`、`resampleRgb`、`findRegions` |
| 文本样式证据 | `inpage.js:447` `collectTextElements`、`engine.js:604` `buildStyleFindings` | `lib/probe.js` `pageReadStyles`、`lib/spec.js` `compareProperty` |
| 页面审计/几何 | 无 | `lib/probe.js` `pageAudit`、`lib/spec.js` `validateExpect` |
| 截图 | `engine.js:328` `captureSide`、`explore.js:321-323` `saveScreenshot`（DPR 固定见 `explore.js:224`） | `lib/browser.js` `capturePage`（fullPage/dpr/channels） |
| 报告 | `report.js:44` `renderReport` | `lib/report.js` `buildReport`、`renderMarkdown`、`renderHtml`、`buildFixList`、`validateReportAssets` |
| 配置/档案 | `project-config.js` | `lib/profile.js`、`profiles/`、`schemas/ui-spec.schema.json` |
| 配对 | `pairing.js`、`model-pairing.js`、`analysis.js` | 无自动配对；依赖设计源/契约 |
| 基线与回归 | 无 | `lib/baseline.js` `saveBaseline`、`compareBaseline`、`listBaselines` |
| 评审/规则 | 无 | `lib/review.js`、`ui_rules`（`lib/index.js`）、`evaluateRulesGate`（`lib/report.js`） |
| Agent 集成 | `index.js` 注册 5 个工具、`client.js` 侧栏页面 | `lib/skill.js` + `skills/ui-restore/SKILL.md`、`cordis.patch.yml` 五个预设 |
| 路径安全 | owner 路由校验、配置根校验、报告/探索预览路径使用无签名 base64 编码（不是鉴权 token，靠目录规则 + realpath 边界） | `lib/paths.js` `assertWorkspacePath`、`lib/review.js` 不跟符号链接 |
| 环境/浏览器 | `environment.js` 预检与安装提示 | `lib/browser.js` 多 channel 回退与 playwright 解析 |

---

## 8. 后续实现约束

1. 保持默认行为向后兼容：现有 `design_fidelity_check`、`design_fidelity_pages`、配置格式、报告字段不删不改名；新增字段作为扩展。现有 `threshold` 参数（1–255 像素通道差）必须保留语义与兼容性；不新增全局 `score` 或 `scoreThreshold` 通过线。像素阈值只作为灵敏度，保留逐次覆盖语义并记录实际生效值；不要把正常覆盖升级为 warning，也不要引入 declared/effective 的强制锁定。
2. 不改变我们「默认不自动判定最终结论」的产品定位；契约判定/门禁必须显式开启并标明是显式期望还是自动候选。
3. 所有新增比较逻辑必须有确定性夹具测试；边界（尺寸不一致时的共同区/独有区、未比较面积不进入分母、空资产、选择器缺失、失效哈希、重启恢复、基线条件不匹配）纳入测试；若未来引入 DPR/fullPage，再把相应坐标边界纳入测试。
4. 保留已有安全与并发设计：探索请求限制、配置 revision 写锁、报告路由 owner 校验、环境只读预检；新增 manifest/导出一律明确路径校验规则与鉴权边界（现有 `isTaskArtifactDir` 对报告根的直接子目录判定过宽，不能直接复用到 manifest；base64 路径编码不是鉴权 token；新增报告文件需更新路由白名单与 CSP）。自包含导出必须是用户主动触发的离界动作，说明会带走的内容；导出文件不再受 owner 路由鉴权保护。
5. 领域词表和项目语义放在配置/fixture，不写死在核心配对算法里。
6. 像素比较保持原始像素、左上重叠与现有阈值，不做缩放或居中对齐；尺寸不同的未比较面积必须单列。契约选择器、持久化位置和（若实际引入的）DPR/fullPage 坐标模型仍须在实现前确定；不能先做采集缩放再临时补 DOM 坐标转换、文本证据 area/样式坐标，也不能假设报告已有图像叠加框（当前无叠加框，如新增须单独定义坐标与测试）。
