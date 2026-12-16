# 正文阅读试点

桌面或网页端进入「设置 → 插件 → FanFrame」的「正文阅读与排版层级 · Prose & xHighLight」，保持「正文三档亮度分层」开启，再打开「试用 xHighLight」。试用默认关闭，仅布尔值 `true` 会启用；开启后即默认采用 xHighLight v2.4 推荐甜点位（`hierarchy` 连续句阶主从、话语领起朱墨锚点、`kaiti` 黑体打底 + 楷体引文点缀、`balanced` 均衡尺度、块级体裁层级、`dividers` 段间居中渐隐细线、柔和转折微底、零 DOM 句级提灯与琥珀驻留书签），并在同一卡片内展开各项微调控件。关闭试用即可恢复经典染色，Markdown 配色开关仍独立生效。渲染包随客户端分发，无新增运行时依赖。

## 渲染边界与新增层级

- 每个聊天滚动容器共享一个控制器，仅选择助手消息或富消息中的 `.enrm-text` 正文块（`p, li, td, th, dt, dd`）。观察容器进入、离开和根主题切换。沿用安装单例和引用计数，重建或调整开关时先释放原实例与内联基准字号变量。
- **连续句阶主从与朱墨领起**：默认 `preset: "hierarchy"` + `anchors: true`。句末标点、分号与句尾引语后重锚回正文主色，连续短句保持主色不交替闪烁，长句按「句首主干 → 句内承接 → 句尾补充」递进降阶，行内代码/链接/加粗不打断子句明暗连续性，顶层括注、书名与引语各自维持统一色相；段首短标签（如 `核心原则：`）与句首序列/论证路标（如 `首先，`、`换言之，`）点亮低饱和朱墨色，自动跳过版本号、端口与引述。
- **黑体统一打底、楷体引文点缀与段间细线**：彻底移除宋黑混排与大面积宋体。默认 `voice: "kaiti"`、`scale: "balanced"`、`comfort.hierarchy: true`、`comfort.dividers: true`。正文、标题、列表、词条与数据表全部统一干净黑体骨架，仅在 `blockquote` 引文块（字号恢复 `1em` 匹配楷体字面率）、`<q>` 与 `figcaption` 点缀本地楷体（西文数字保持比例无衬线，缺字回退黑体）。正文、标题、强调与表头默认额外字距全部归零（`letter-spacing: normal` / `0`）；中文及混排行高 `1.80`（`compact` `1.70`、`relaxed` `1.95`），纯拉丁块（`[data-xhl-latin]` / `:lang(en)`）收紧至 `1.55`（`1.50 / 1.55 / 1.65`），并将 `U+2018–2019` 绑定比例西文撇号面。`dividers` 仅在相邻正文段落（`p + p`）之间绘制零 DOM 居中渐隐双翼细线与微圆节点，不进入复制选区。列宽与主题仍由宿主消息栏决定。
- **句级提灯与琥珀驻留书签**：默认 `comfort.lamp: true`。悬停时柔和退暗非当前段并以零 DOM 的 `::highlight(xhl-focus)` 铺暖烛光底纹；左键点击句子可将琥珀书签驻留原地（鼠标移出、滚动或切窗失焦均保持，拖选文字、点链接或点卡片控件不误触），聚焦聊天滚动区且无焦点外框时支持方向键逐句/逐段步进与 `Esc`/复点取消。
- **内容与交互保护**：React 负责文本节点，不启用 `groups` 拆段，不接管宿主跟尾（`flow: false`）、光学底色（`paper: false`）、纸纹（`grain: false`）或剪贴板序列化。完整保留原生 Markdown 配色开关、链接、行内代码、代码块语法令牌、数学公式、媒体播放器、可视化沙箱图卡与点选提问卡片。移动原生端不挂载。

## 组件来源

`client/vendor/xhighlight/index.js` 和 `index.d.ts` 原样取自 xHighLight v2.4（`f2e3ff4`）构建产物。干净商店打包不带 `node_modules`，因此只在客户端引用自包含 ESM，CSS 随组件按需挂载。请在上游修改源文件再重新构建、复制这两个文件和更新校验值。

| 文件 | SHA-256 |
| --- | --- |
| index.js | `3c5d33d53b1cd7895b85276768e2debb2db1c0690b8b49b7fa4b3906e0d139a4` |
| index.d.ts | `6506508d9d34e424dbea6f0d90a371c41bb3bc35b217be81e90dd671e6037230` |

## 本地验证

```sh
npm ci
npm run typecheck
npm run build
npm test
node tests/review-reader.mjs ../xHighLight
```

最后一项需要同机的 xHighLight 源仓和 Playwright Chromium。可通过 `KFL_CHROMIUM` 指定浏览器，通过 `PASEO_WEB_ASSETS` 指定当前已安装客户端的静态 JS 目录。脚本只读已安装的公开前端资源，按本次版本的模块编号引入 Markdown、React、WASM、语法着色和选区序列化，未启动客户端入口。若安装版本不匹配必须重新核对模块表。窗口、主题上下文、部分 RN 控件、链接动作和消息输入由测试页提供。基线读取 Git 的 `f1bd63b:client/web.ts`。全部页面使用独立配置和合成文本，屏蔽外部网络，不调用守护进程。

产出位于本仓的 `docs/review-shots/reader-trial/`（可通过 `FANFRAME_READER_SHOTS` 覆盖输出目录）。脚本会重拍深浅双色长文、流式回复、句级驻留书签与设置微调卡实拍图，并重写 `measurements.json`。检查开关回退、微调项切换、多次安装、容器移除、卡片保护、黑体统一与楷体引文字族、段间细线、代码与链接计算色、驻留提灯交互、五万字回贴和约 60 Hz 流式目标。
