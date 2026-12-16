# FanFrame × xHighLight v2.4 正文阅读验收

基于上游 xHighLight `4d74308`（含 `3debd31`：去掉全部渐变线改用纯色 `1px` 实线、统一线宽、移除自动编号与一切伪元素注入文字、全块左缘对齐同一版心左轴、刻意缩进的导语/列表/`dd` 用 `1px` 纯实垂直导轨补齐对准、引文保留 `2px` 左脊柱与右上 `1px` 角标、代码块统一 `1px` 边框与右上 `1px` 角标、纯实空心菱钻 `hr`、`1px` 三线表格 + 偶数行微底纹 + 继续零圆角 / 零 DOM / 不改原文、全黑体打底 + `kaiti` 楷体引文/图注点缀、连续句阶染色、零额外字距与中英分档行高）构建产物，叠加 FanFrame 校准的 **6 套低眩光舒适阅读背景预设（深浅宿主跨主题可用）** 与 **段落 / 句群三阶循环感知亮度分层（`~12–14 : 1 → ~6.0 : 1 → ~3.5 : 1`）**，在隔离离线 Chromium（`159.0.8154.59`，DPR 2，3 核串行 `ProcessorAffinity = 7`）中加载 Paseo 已安装客户端的 `MarkdownRenderer`、`EnrichedMarkdownText`、WASM 解析器、`HighlightedCodeBlock` 与选区序列化模块实拍。

## 真实长对话回复改前（`002d701` / `b873913`）vs 改后（`4d74308`）同框对照

| 实拍 | 主题 | 验证要点 | 像素 |
| --- | --- | --- | --- |
| [dark-long-reply-compare.png](dark-long-reply-compare.png) | 深色 | 左栏 `002d701`（旧版 `b873913`），右栏 `4d74308`：12 类块（H1–H4、导语、正文、无序/有序列表、引文、代码块、`hr`、表格）左缘同轴实测 `axisSpread = 0px`；全程零渐变线、零伪元素注入编号或文字；H2 空心 `1px` 菱钻、H3 `7px × 1px` 短实线；导语、无序/有序列表及嵌套子列表统一以 `1px` 纯实竖导轨补齐缩进；相邻正文段间落纯色 `1px` 短实线；有序列表保持原文本 `1. / 2. / 3.`；引文 `2px` 左脊柱 + 右上 `1px` 角标；代码块 `1px` 框 + 右上 `1px` 角标；纯实 `1px` `hr` + 居中空心菱钻；`1px` 三线表格 + 偶数行微底纹；原文逐字与代码/链接前景色 100% 一致。 | 2968 × 6166 |
| [light-long-reply-compare.png](light-long-reply-compare.png) | 浅色 | 同上全项验证（浅色宿主主题），`axisSpread = 0px`，全元素零圆角、零新增 DOM 节点、复制选区零伪元素污染。 | 2968 × 6166 |

## 舒适阅读背景预设与三阶循环分段亮度

| 实拍 | 宿主 × 阅读底色 | 实测三阶对比度（主墨 → 中档 → 柔次级） | 像素 |
| --- | --- | --- | --- |
| [comfort-backgrounds-grid.png](comfort-backgrounds-grid.png) | 6 套护眼底色全景拼版（含深色宿主切暖纸/松绿、浅色宿主切蓝墨/纯黑跨极性实拍，同步验证纯实 `1px` 分段线 / 角标跨极性自适应） | 纸白 `14.61 → 5.98 → 3.49 : 1` · 暖纸 `13.81 → 5.78 → 3.39 : 1` · 松绿 `13.30 → 5.58 → 3.34 : 1` · 夜墨 `11.18 → 6.04 → 3.66 : 1` · 蓝墨 `12.27 → 6.51 → 3.87 : 1` · 纯黑 `12.86 → 6.42 → 3.56 : 1` | 3240 × 1652 |
| [bg-parchment.png](bg-parchment.png) | 深色宿主 × 暖纸羊皮（`#F4EFE6` 跨主题浅底） | `13.81 → 5.78 → 3.39 : 1` | 1840 × 1252 |
| [bg-navy.png](bg-navy.png) | 浅色宿主 × 深海蓝墨（`#171E26` 跨主题深底） | `12.27 → 6.51 → 3.87 : 1` | 1840 × 1252 |

- **六套校准护眼底色（`comfortBg`）**：除默认 `auto` 跟随当前深浅主题外，提供柔雾纸白 `#F3F5F8`、暖纸羊皮 `#F4EFE6`、浅灰松绿 `#E7EFE9`、曜石夜墨 `#211F1D`、深海蓝墨 `#171E26`、静谧纯黑 `#000000` 六套低眩光底色；深浅 Paseo 主题下均可独立切换，自动联动正文主墨、`1px` 导轨/分段线变量、Markdown 色板、用户气泡及跨极性代码块配色，绝不污染宿主主题检测或聊天区行内 `style`。
- **一眼可辨且干净不脏的循环分段亮度**：基于 `oklab` 同色相感知混色校准三档韦伯等比对比阶梯（纯黑 OLED 单独抬升第 2/3 档混色占比防黑洞吞字），在长段句群与跨自然段之间连续推进 `主墨 → 温润中墨 → 柔和次级墨色 → 主墨` 三拍循环（零 DOM `paseo-fanframe-cycle-mid/soft`，优先级低于朱墨领起、书名、引语、括注与数字高亮，不遮盖任何语义色彩）。

## 长文、流式与图文混排 / Markdown 全景

| 场景 | 主题 | 经典基线（`f1bd63b`） | xHighLight v2.4（`4d74308`）+ 三阶循环亮度 | 像素 |
| --- | --- | --- | --- | --- |
| 夜行列车校对长文（空心菱钻 H2 + `2px` 脊柱角标楷体引文 + 纯实 `1px` 分段线） | 深色 | [dark-article-before.png](dark-article-before.png) | [dark-article-after.png](dark-article-after.png) | 2160 × 1284 |
| 夜行列车校对长文（空心菱钻 H2 + `2px` 脊柱角标楷体引文 + 纯实 `1px` 分段线） | 浅色 | [light-article-before.png](light-article-before.png) | [light-article-after.png](light-article-after.png) | 2160 × 1284 |
| 流式回复（`1px` 三线数据表 + `1px` 角标代码块 + 纯实分段线） | 深色 | [dark-stream-before.png](dark-stream-before.png) | [dark-stream-after.png](dark-stream-after.png) | 2160 × 1952 |
| 流式回复（`1px` 三线数据表 + `1px` 角标代码块 + 纯实分段线） | 浅色 | [light-stream-before.png](light-stream-before.png) | [light-stream-after.png](light-stream-after.png) | 2160 × 1952 |
| 纯实对齐分段线（左/中/右）+ 图文混排 + 全块左轴 `1px` Markdown 全景 | 深色 | — | [dark-markdown-media.png](dark-markdown-media.png) | 2160 × 3976 |
| 纯实对齐分段线（左/中/右）+ 图文混排 + 全块左轴 `1px` Markdown 全景 | 浅色 | — | [light-markdown-media.png](light-markdown-media.png) | 2160 × 3976 |

- **对齐感知纯实 `1px` 分段线（`dividers`）**：相邻纯文本段落 `p + p` 之间按段落对齐轴绘制零 DOM 纯色 `1px` 实线（空内容、零渐变、零伪造编号）——左对齐锚定左阅读起轴（`margin-left: 0`、宽 `min(22%, 7.5em)`），右对齐/RTL 锚定右轴（`margin-right: 0`），仅居中段落才切换为居中对称（`min(32%, 11em)`），并在单图、多图并排网格与 `figure` 上下自动收起，绝不进入复制选区。
- **图文混排**：行内小图标保持 `display: inline; vertical-align: middle` 不断段；宿主解包独立单图（`.enrm-text > img`）、`data-xhl-media="single"` 与 `figure` 保持自身宽高比、去除默认 `40px` 缩进并包裹 `1px` 细描边；同段多图（`data-xhl-media="grid"`）自动切换为自适应双列/多列并排网格，`figcaption` 在 `kaiti` 声部下启用楷体次级色。
- **全块左轴对齐与统一 `1px` 纯实 Markdown 秩序**：统一收敛 H1 纯 `1px` 底线、H2 `1px` 空心菱钻、H3 `7px × 1px` 短实线、导语/无序列表/有序列表/嵌套子列表/`dd` 左轴 `1px` 纯实竖导轨、`2px` 左脊柱 + 右上 `1px` 角标楷体 `blockquote`、三级全直角无序列表（实心菱钻 → `1px` 空心菱钻 → `1px` 短横）与无重菱钻悬挂任务清单（`input[type="checkbox"]`）、原生数字有序列表、`1px` 三线学术数据表（顶线/表头底线/末行底线统一 `1px` + 偶数行极淡底纹，无竖框左对齐 `tabular-nums`）、`1px` 细框 + 右上角标代码块与行内代码、双底边 `kbd`、纯实 `1px` 线 + 居中空心菱钻 `hr`、`1px` 细删除线、低饱和暖色 `mark`、`0.22em` 偏移 `1px` 细下划线链接以及 `line-height: 0` 角标 `sup`/`sub` 与 `1px` 顶线 `.footnotes` 注文区；全元素锁定 `0px` 直角（即使单独关闭全局直角开关亦保持四角 `0px`）。
- **代码与链接边界**：前后两套渲染的原文字符、行内代码、链接及代码块语法令牌前景色完全一致，`protectedRanges = 0`。

## 句级提灯、琥珀驻留书签与设置面板

| 实拍 | 验证要点 |
| --- | --- |
| [dark-lantern-bookmark.png](dark-lantern-bookmark.png) · [light-lantern-bookmark.png](light-lantern-bookmark.png) | 悬停首段第二句触发暖烛光 `::highlight(xhl-focus)`，左键点击切换为琥珀驻留书签（`[data-xhl-pinned]`），鼠标移至 `(8, 8)` 并失焦后书签保持原位，非当前段柔和退暗，聚焦滚动区无外框且支持 `←` / `→` 逐句步进与 `Esc` 清除。 |
| [dark-settings-tuning.png](dark-settings-tuning.png) | 顶部「舒适阅读背景色」7 项下拉（`auto` + 6 套校准护眼底色），打开「试用 xHighLight」后在同卡展开预设、字体声部（`kaiti` / `sans` / `auto`）、尺度 3 项下拉与朱墨领起、块级体裁层级（全块左轴与 `1px` 纯实线条）、段间纯实 `1px` 分段线、转折微底、句级提灯 5 项开关，760 / 920 / 1280 px 零横向溢出、零裁切、零焦点外框。 |

## 五万字流式压测（[measurements.json](measurements.json)，3 核串行）

| 观测项 | 深色 | 浅色 |
| --- | ---: | ---: |
| React 与解析，ms/批 | 0.97 | 0.91 |
| 高度读取、滚动及布局，ms/批 | 0.80 | 0.78 |
| 阅读层同步与范围更新，ms/批 | 1.65 | 1.46 |
| 其中视口扫描与绘制，ms/批 | 0.59 | 0.52 |
| 末屏在册 StaticRange 数 | 150 | 150 |
| 平均 FPS（200 批 × 250 字 / 30 ms） | 60.01 | 60.01 |
| 超 25 ms 帧间隔 / 50 ms 长任务 | 0 / 0 | 0 / 0 |
| 选区序列化与 Ctrl+C / Ctrl+V 回贴 | 50,000 / 50,000 | 50,000 / 50,000 |

## 复跑

```powershell
[System.Diagnostics.Process]::GetCurrentProcess().ProcessorAffinity = [IntPtr]7
npm run typecheck
npm run build
node --test --test-concurrency=1 tests/*.test.mjs
node tests/review-reader.mjs ../xHighLight
```
