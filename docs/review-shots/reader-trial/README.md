# FanFrame × xHighLight v2.4 正文阅读验收

基于上游 xHighLight `a9ef624`（含 `f69af5c`：正式集成等亮度 OKLCH 数字染色晕散 `numberBleed`——默认开启、半径 `1.25em`、强度 `100%`，锁死邻字各自原本亮度 `L`、自动绕开括注/书名/引语/领起/代码/链接；同时采用夜庭菱钻纯实 `1px` 纹样线并仅引文保留 `2px` 左竖线与双端菱钻，H1/`hr` 双端空心菱钻、H2 底线起端空心菱钻、全块左轴同齐、零渐变/零伪编号/零圆角/零 DOM/不改原文）构建产物，叠加 FanFrame 校准的 **6 套低眩光舒适阅读背景预设（深浅宿主跨主题可用）**、**段落 / 句群三阶循环感知亮度分层（`~12–14 : 1 → ~6.0 : 1 → ~3.5 : 1`）** 及 **循环档位等亮度晕散重映射**（确保中档/柔档循环段落里的数字邻字同样锁死自身亮度不跳亮），在隔离离线 Chromium（`159.0.8154.59`，DPR 2，3 核串行 `ProcessorAffinity = 7`）中加载 Paseo 已安装客户端的 `MarkdownRenderer`、`EnrichedMarkdownText`、WASM 解析器、`HighlightedCodeBlock` 与选区序列化模块实拍。

## 数字染色晕散局部特写（关闭 vs 默认 `1.25em` / `100%`）

| 实拍 | 主题 | 验证要点 | 像素 |
| --- | --- | --- | --- |
| [dark-number-bleed-closeup.png](dark-number-bleed-closeup.png) | 深色 | 上半 `21px` 局部特写 + 下半 `17px` 真实长回复语境：左栏关闭晕散（`0` 范围），右栏默认晕散（`32` 范围，含引文 `2`）；正文档、循环中档/柔档及引文内数字邻字柔和暖化而严格锁死各自原有亮度 `L`，自动跳过括注`（最多 3 次）`、书名`《夜行》`、引语`“已到站”`、链接`[超时 200 ms]`与行内代码`` `99 ms` ``（`protected = 0`）。 | 2888 × 2022 |
| [light-number-bleed-closeup.png](light-number-bleed-closeup.png) | 浅色 | 同上全项验证（浅色宿主主题），`32` 晕散范围（含引文 `2`），`protected = 0`，原文与代码/链接前景色 100% 一致。 | 2888 × 2022 |

## 真实长对话回复改前（`002d701` / `b873913`）vs 改后（`a9ef624`）同框对照

| 实拍 | 主题 | 验证要点 | 像素 |
| --- | --- | --- | --- |
| [dark-long-reply-compare.png](dark-long-reply-compare.png) | 深色 | 左栏 `002d701`（旧版 `b873913`），右栏 `a9ef624`：12 类块左缘同轴实测 `axisSpread = 0px`、`44` 处等亮度数字晕散（含循环档位等亮度重映射）；全程零渐变线、零伪元素文字；H1 与 `hr` 双端空心菱钻、H2 底线起端空心菱钻、段间纯实菱钻短线、仅引文保留 `2px` 左脊柱与双端菱钻（导语/列表/`dd` 无多余左竖线）、代码块 `1px` 框 + 右上角标、`1px` 三线表 + 偶数行微底纹；原文逐字与代码/链接前景色 100% 一致。 | 2968 × 6650 |
| [light-long-reply-compare.png](light-long-reply-compare.png) | 浅色 | 同上全项验证（浅色宿主主题），`axisSpread = 0px`，`44` 处等亮度数字晕散，全元素零圆角、零新增 DOM 节点、复制选区零伪元素污染。 | 2968 × 6650 |

## 舒适阅读背景预设与三阶循环分段亮度

| 实拍 | 宿主 × 阅读底色 | 实测三阶对比度（主墨 → 中档 → 柔次级） | 像素 |
| --- | --- | --- | --- |
| [comfort-backgrounds-grid.png](comfort-backgrounds-grid.png) | 6 套护眼底色全景拼版（含深色宿主切暖纸/松绿、浅色宿主切蓝墨/纯黑跨极性实拍，同步验证菱钻纹样与等亮度数字晕散跨极性自适应） | 纸白 `14.61 → 5.98 → 3.49 : 1` · 暖纸 `13.81 → 5.78 → 3.39 : 1` · 松绿 `13.30 → 5.58 → 3.34 : 1` · 夜墨 `11.18 → 6.04 → 3.66 : 1` · 蓝墨 `12.27 → 6.51 → 3.87 : 1` · 纯黑 `12.86 → 6.42 → 3.56 : 1` | 3240 × 1724 |
| [bg-parchment.png](bg-parchment.png) | 深色宿主 × 暖纸羊皮（`#F4EFE6` 跨主题浅底） | `13.81 → 5.78 → 3.39 : 1` | 1840 × 1316 |
| [bg-navy.png](bg-navy.png) | 浅色宿主 × 深海蓝墨（`#171E26` 跨主题深底） | `12.27 → 6.51 → 3.87 : 1` | 1840 × 1316 |

- **六套校准护眼底色（`comfortBg`）**：除默认 `auto` 跟随当前深浅主题外，提供柔雾纸白 `#F3F5F8`、暖纸羊皮 `#F4EFE6`、浅灰松绿 `#E7EFE9`、曜石夜墨 `#211F1D`、深海蓝墨 `#171E26`、静谧纯黑 `#000000` 六套低眩光底色；深浅 Paseo 主题下均可独立切换，自动联动正文主墨、菱钻填充色 `--xhl-orn-fill`、等亮度晕散基色、Markdown 色板、用户气泡及跨极性代码块配色，绝不污染宿主主题检测或聊天区行内 `style`。
- **一眼可辨且干净不脏的循环分段亮度**：基于 `oklab` 同色相感知混色校准三档韦伯等比对比阶梯（纯黑 OLED 单独抬升第 2/3 档混色占比防黑洞吞字），在长段句群与跨自然段之间连续推进 `主墨 → 温润中墨 → 柔和次级墨色 → 主墨` 三拍循环（零 DOM `paseo-fanframe-cycle-mid/soft`，优先级低于朱墨领起、书名、引语、括注与数字高亮，并与 `numberBleed` 同步等亮度重映射）。

## 长文、流式与图文混排 / Markdown 全景

| 场景 | 主题 | 经典基线（`f1bd63b`） | xHighLight v2.4（`a9ef624`）+ 三阶循环亮度 | 像素 |
| --- | --- | --- | --- | --- |
| 夜行列车校对长文（菱钻底线 H2 + 双端菱钻楷体引文 + 等亮度数字晕散） | 深色 | [dark-article-before.png](dark-article-before.png) | [dark-article-after.png](dark-article-after.png) | 2160 × 1314 |
| 夜行列车校对长文（菱钻底线 H2 + 双端菱钻楷体引文 + 等亮度数字晕散） | 浅色 | [light-article-before.png](light-article-before.png) | [light-article-after.png](light-article-after.png) | 2160 × 1314 |
| 流式回复（`1px` 三线数据表 + `1px` 角标代码块 + 菱钻分段线 + 数字晕散） | 深色 | [dark-stream-before.png](dark-stream-before.png) | [dark-stream-after.png](dark-stream-after.png) | 2160 × 1974 |
| 流式回复（`1px` 三线数据表 + `1px` 角标代码块 + 菱钻分段线 + 数字晕散） | 浅色 | [light-stream-before.png](light-stream-before.png) | [light-stream-after.png](light-stream-after.png) | 2160 × 1974 |
| 对齐菱钻分段线（左/中/右）+ 图文混排 + 夜庭菱钻 Markdown 全景 | 深色 | — | [dark-markdown-media.png](dark-markdown-media.png) | 2160 × 4040 |
| 对齐菱钻分段线（左/中/右）+ 图文混排 + 夜庭菱钻 Markdown 全景 | 浅色 | — | [light-markdown-media.png](light-markdown-media.png) | 2160 × 4040 |

- **对齐感知纯实菱钻分段线（`dividers`）**：相邻纯文本段落 `p + p` 之间按段落对齐轴绘制零 DOM 纯色 `1px` SVG 遮罩菱钻纹样短线（`9px` 高、空内容、零渐变、零伪造编号）——左对齐菱钻贴左起轴（`120px`）、右对齐/RTL 菱钻贴右、居中双翼菱钻居中对称（`168px`），并在单图、多图并排网格与 `figure` 上下自动收起，绝不进入复制选区。
- **图文混排**：行内小图标保持 `display: inline; vertical-align: middle` 不断段；宿主解包独立单图（`.enrm-text > img`）、`data-xhl-media="single"` 与 `figure` 保持自身宽高比、去除默认 `40px` 缩进并包裹 `1px` 细描边；同段多图（`data-xhl-media="grid"`）自动切换为自适应双列/多列并排网格，`figcaption` 在 `kaiti` 声部下启用楷体次级色。
- **夜庭菱钻纯实 Markdown 秩序**：统一收敛 H1 双端空心菱钻底线、H2 底线起端空心菱钻、仅 `blockquote` 保留 `2px` 左脊柱与双端 `5px` 空心菱钻、三级全直角无序列表（实心菱钻 → `1px` 空心菱钻 → `1px` 短横，贴齐左轴无多余左竖线）与无重菱钻悬挂任务清单（`input[type="checkbox"]`）、原生数字有序列表、`1px` 三线学术数据表（顶线/表头底线/末行底线统一 `1px` + 偶数行极淡底纹，无竖框左对齐 `tabular-nums`）、`1px` 细框 + 右上角标代码块与行内代码、双底边 `kbd`、纯实 `1px` 双端空心菱钻 `hr`、`1px` 细删除线、低饱和暖色 `mark`、`0.22em` 偏移 `1px` 细下划线链接以及 `line-height: 0` 角标 `sup`/`sub` 与 `1px` 顶线 `.footnotes` 注文区；全元素锁定 `0px` 直角（即使单独关闭全局直角开关亦保持四角 `0px`）。
- **代码与链接边界**：前后两套渲染的原文字符、行内代码、链接及代码块语法令牌前景色完全一致，`protectedRanges = 0`。

## 句级提灯、琥珀驻留书签与设置面板

| 实拍 | 验证要点 |
| --- | --- |
| [dark-lantern-bookmark.png](dark-lantern-bookmark.png) · [light-lantern-bookmark.png](light-lantern-bookmark.png) | 悬停首段第二句触发暖烛光 `::highlight(xhl-focus)`，左键点击切换为琥珀驻留书签（`[data-xhl-pinned]`），鼠标移至 `(8, 8)` 并失焦后书签保持原位，非当前段柔和退暗，聚焦滚动区无外框且支持 `←` / `→` 逐句步进与 `Esc` 清除。 |
| [dark-settings-tuning.png](dark-settings-tuning.png) | 顶部「舒适阅读背景色」7 项下拉（`auto` + 6 套校准护眼底色），打开「试用 xHighLight」后在同卡展开预设、字体声部、尺度 3 项下拉，朱墨领起开关，**数字染色晕散（等亮度 OKLCH）开关 + 半径（默认 `1.25em`）/强度（默认 `100%`）下拉（关闭晕散自动置灰禁用）**，以及块级体裁层级、段间菱钻短线、转折微底、句级提灯开关；760 / 920 / 1280 px 零横向溢出、零裁切、零焦点外框。 |

## 五万字流式压测（[measurements.json](measurements.json)，3 核串行）

| 观测项 | 深色 | 浅色 |
| --- | ---: | ---: |
| React 与解析，ms/批 | 1.01 | 1.00 |
| 高度读取、滚动及布局，ms/批 | 1.17 | 1.19 |
| 阅读层同步与范围更新，ms/批 | 1.94 | 2.00 |
| 其中视口扫描与绘制，ms/批 | 0.57 | 0.65 |
| 末屏在册 StaticRange 数 | 205 | 205 |
| 平均 FPS（200 批 × 250 字 / 30 ms） | 59.34 | 59.84 |
| 超 25 ms 帧间隔 / 50 ms 长任务 | 4 / 0 | 1 / 0 |
| 选区序列化与 Ctrl+C / Ctrl+V 回贴 | 50,000 / 50,000 | 50,000 / 50,000 |

## 复跑

```powershell
[System.Diagnostics.Process]::GetCurrentProcess().ProcessorAffinity = [IntPtr]7
npm run typecheck
npm run build
node --test --test-concurrency=1 tests/*.test.mjs
node tests/review-reader.mjs ../xHighLight
```
