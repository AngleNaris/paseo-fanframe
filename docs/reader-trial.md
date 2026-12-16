# 正文阅读试点

桌面或网页端进入「设置 → 插件 → FanFrame」的「正文阅读与排版层级 · Prose & xHighLight」，保持「正文三档亮度分层」开启，再打开「试用 xHighLight」。试用默认关闭，仅布尔值 `true` 会启用；开启后即默认采用 xHighLight v2.4 推荐甜点位（`hierarchy` 主从层级、话语领起朱墨锚点、`editorial` 宋黑对位、`balanced` 均衡尺度、块级体裁层级、转折微底提示、零 DOM 句级提灯与琥珀驻留书签），并在同一卡片内展开各项微调控件。关闭试用即可恢复经典染色，Markdown 配色开关仍独立生效。渲染包随客户端分发，无新增运行时依赖。

## 渲染边界与新增层级

- 每个聊天滚动容器共享一个控制器，仅选择助手消息或富消息中的 `.enrm-text` 正文块（`p, li, td, th, dt, dd`）。观察容器进入、离开和根主题切换。沿用安装单例和引用计数，重建或调整开关时先释放原实例与内联基准字号变量。
- **句阶主从与朱墨领起**：默认 `preset: "hierarchy"` + `anchors: true`。长句按「句首主干 → 句内承接 → 句尾补充」递进降阶，句末或分号重锚回主色，连续短句自动退化为两档轻交替；段首短标签（如 `核心原则：`）与句首序列/论证路标（如 `首先，`、`换言之，`）点亮低饱和朱墨色，自动跳过版本号、端口与引述。
- **宋黑对位与块级体裁尺度**：默认 `voice: "editorial"`、`scale: "balanced"`、`comfort.hierarchy: true`。正文、标题、强调、定义词条与表头默认额外字距全部归零（`letter-spacing: normal` / `0`），保留西文 kerning 与连字；中文及混排正文行高 `1.80`（`compact` `1.70`、`relaxed` `1.95`），自动识别纯拉丁块（`[data-xhl-latin]` / `:lang(en)`）收紧至 `1.55`（`1.50 / 1.55 / 1.65`），并将 `U+2018–2019` 绑定本地比例西文撇号面以消除英文 `don’t` 全宽裂隙。标题、定义词条与数据表保持黑体骨架，正文行文切换宋体并匹配衬线标点面 `"xhl-punctuation-serif"`，缩进引用块切回 `0.95em` 黑体变声；建立 H1–H6 字号/字重与上大下小章节留白、章首导语（`1.75` / 拉丁 `1.50`）、紧凑列表（`1.70` / 拉丁 `1.50`）与 `1.55`（拉丁 `1.40`）行高等宽数字表格。列宽与主题仍由宿主消息栏决定，不触发固定 `em` 截断或百分比折算收缩。
- **句级提灯与琥珀驻留书签**：默认 `comfort.lamp: true`。悬停时柔和退暗非当前段并以零 DOM 的 `::highlight(xhl-focus)` 铺暖烛光底纹；左键点击句子可将琥珀书签驻留原地（鼠标移出、滚动或切窗失焦均保持，拖选文字、点链接或点卡片控件不误触），聚焦聊天滚动区且无焦点外框时支持方向键逐句/逐段步进与 `Esc`/复点取消。
- **内容与交互保护**：React 负责文本节点，不启用 `groups` 拆段，不接管宿主跟尾（`flow: false`）、光学底色（`paper: false`）、纸纹（`grain: false`）或剪贴板序列化。完整保留原生 Markdown 配色开关、链接、行内代码、代码块语法令牌、数学公式、媒体播放器、可视化沙箱图卡与点选提问卡片。移动原生端不挂载。

## 组件来源

`client/vendor/xhighlight/index.js` 和 `index.d.ts` 原样取自 xHighLight v2.4（`63699ed`）构建产物。干净商店打包不带 `node_modules`，因此只在客户端引用自包含 ESM，CSS 随组件按需挂载。请在上游修改源文件再重新构建、复制这两个文件和更新校验值。

| 文件 | SHA-256 |
| --- | --- |
| index.js | `174c78ebd11315f80bace51c50f601aa5151d54c9ecb34b8af1530f4df84a549` |
| index.d.ts | `a98d093774246d5b611397c9c1ed2e6cfa3a024e2fde4ef99a4b5d019486c157` |

## 本地验证

```sh
npm ci
npm run typecheck
npm run build
npm test
node tests/review-reader.mjs ../xHighLight
```

最后一项需要同机的 xHighLight 源仓和 Playwright Chromium。可通过 `KFL_CHROMIUM` 指定浏览器，通过 `PASEO_WEB_ASSETS` 指定当前已安装客户端的静态 JS 目录。脚本只读已安装的公开前端资源，按本次版本的模块编号引入 Markdown、React、WASM、语法着色和选区序列化，未启动客户端入口。若安装版本不匹配必须重新核对模块表。窗口、主题上下文、部分 RN 控件、链接动作和消息输入由测试页提供。基线读取 Git 的 `f1bd63b:client/web.ts`。全部页面使用独立配置和合成文本，屏蔽外部网络，不调用守护进程。

产出位于本仓的 `docs/review-shots/reader-trial/`（可通过 `FANFRAME_READER_SHOTS` 覆盖输出目录）。脚本会重拍深浅双色长文、流式回复及句级驻留书签实拍图，并重写 `measurements.json`。检查开关回退、微调项切换、多次安装、容器移除、卡片保护、宋黑字族对位、代码与链接计算色、驻留提灯交互、五万字回贴和约 60 Hz 流式目标。
