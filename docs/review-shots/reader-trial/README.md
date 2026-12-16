# FanFrame × xHighLight v2.4 正文阅读验收

基于上游 xHighLight `b873913`（全元素零圆角直角门禁、对齐感知 `dividers` 段间细线、图文混排与图段分割线自动避让、极简克制 Markdown 细节格式、全黑体打底 + `kaiti` 楷体引文/图注点缀、连续句阶染色、零额外字距与中英分档行高）构建产物，叠加 FanFrame 校准的 **6 套低眩光舒适阅读背景预设（深浅宿主跨主题可用）** 与 **段落 / 句群三阶循环感知亮度分层（`~12–14 : 1 → ~6.0 : 1 → ~3.5 : 1`）**，在隔离离线 Chromium（`159.0.8154.59`，DPR 2，3 核串行 `ProcessorAffinity = 7`）中加载 Paseo 已安装客户端的 `MarkdownRenderer`、`EnrichedMarkdownText`、WASM 解析器、`HighlightedCodeBlock` 与选区序列化模块实拍。基线直接编译 `f1bd63b:client/web.ts` 经典三档染色。

## 舒适阅读背景预设与三阶循环分段亮度

| 实拍 | 宿主 × 阅读底色 | 实测三阶对比度（主墨 → 中档 → 柔次级） | 像素 |
| --- | --- | --- | --- |
| [comfort-backgrounds-grid.png](comfort-backgrounds-grid.png) | 6 套护眼底色全景拼版（含深色宿主切暖纸/松绿、浅色宿主切蓝墨/纯黑跨极性实拍） | 纸白 `14.61 → 5.98 → 3.49 : 1` · 暖纸 `13.81 → 5.78 → 3.39 : 1` · 松绿 `13.30 → 5.58 → 3.34 : 1` · 夜墨 `11.18 → 6.04 → 3.66 : 1` · 蓝墨 `12.27 → 6.51 → 3.87 : 1` · 纯黑 `12.86 → 6.42 → 3.56 : 1` | 3240 × 1616 |
| [bg-parchment.png](bg-parchment.png) | 深色宿主 × 暖纸羊皮（`#F4EFE6` 跨主题浅底） | `13.81 → 5.78 → 3.39 : 1` | 1840 × 1220 |
| [bg-navy.png](bg-navy.png) | 浅色宿主 × 深海蓝墨（`#171E26` 跨主题深底） | `12.27 → 6.51 → 3.87 : 1` | 1840 × 1220 |

- **六套校准护眼底色（`comfortBg`）**：除默认 `auto` 跟随当前深浅主题外，提供柔雾纸白 `#F3F5F8`、暖纸羊皮 `#F4EFE6`、浅灰松绿 `#E7EFE9`、曜石夜墨 `#211F1D`、深海蓝墨 `#171E26`、静谧纯黑 `#000000` 六套低眩光底色；深浅 Paseo 主题下均可独立切换，自动联动正文主墨、Markdown 色板、用户气泡及跨极性代码块配色，绝不污染宿主主题检测或聊天区行内 `style`。
- **一眼可辨且干净不脏的循环分段亮度**：基于 `oklab` 同色相感知混色校准三档韦伯等比对比阶梯（纯黑 OLED 单独抬升第 2/3 档混色占比防黑洞吞字），在长段句群与跨自然段之间连续推进 `主墨 → 温润中墨 → 柔和次级墨色 → 主墨` 三拍循环（零 DOM `paseo-fanframe-cycle-mid/soft`，优先级低于朱墨领起、书名、引语、括注与数字高亮，不遮盖任何语义色彩）。

## 长文、流式与图文混排 / Markdown 全景

| 场景 | 主题 | 经典基线（`f1bd63b`） | xHighLight v2.4 + 三阶循环亮度 | 像素 |
| --- | --- | --- | --- | --- |
| 夜行列车校对长文（2px 楷体引文 + 左起轴渐隐细线） | 深色 | [dark-article-before.png](dark-article-before.png) | [dark-article-after.png](dark-article-after.png) | 2160 × 1242 |
| 夜行列车校对长文（2px 楷体引文 + 左起轴渐隐细线） | 浅色 | [light-article-before.png](light-article-before.png) | [light-article-after.png](light-article-after.png) | 2160 × 1242 |
| 流式回复（无竖框横线数据表 + 1px 代码块 + 左起轴细线） | 深色 | [dark-stream-before.png](dark-stream-before.png) | [dark-stream-after.png](dark-stream-after.png) | 2160 × 1868 |
| 流式回复（无竖框横线数据表 + 1px 代码块 + 左起轴细线） | 浅色 | [light-stream-before.png](light-stream-before.png) | [light-stream-after.png](light-stream-after.png) | 2160 × 1868 |
| 对齐分割线（左/中/右）+ 图文混排 + Markdown 格式全景 | 深色 | — | [dark-markdown-media.png](dark-markdown-media.png) | 2160 × 3806 |
| 对齐分割线（左/中/右）+ 图文混排 + Markdown 格式全景 | 浅色 | — | [light-markdown-media.png](light-markdown-media.png) | 2160 × 3806 |

- **对齐感知分割线（`dividers`）**：相邻纯文本段落 `p + p` 之间按段落对齐轴绘制零 DOM `1px` 渐隐细线与微圆节点——左对齐锚定左阅读起轴向右渐隐（`margin-left: 0`、宽 `min(38%, 12.5em)`），右对齐/RTL 锚定右轴向左渐隐（`margin-right: 0`），仅居中段落才切换为双翼对称（`min(52%, 17em)`），上下对称留白 `0.68 × gap`，并在单图、多图并排网格与 `figure` 上下自动收起，不进入复制选区。
- **图文混排**：行内小图标保持 `display: inline; vertical-align: middle` 不断段；宿主解包独立单图（`.enrm-text > img`）、`data-xhl-media="single"` 与 `figure` 保持自身宽高比、去除默认 `40px` 缩进并包裹 `1px` 细描边；同段多图（`data-xhl-media="grid"`）自动切换为自适应双列/多列并排网格，`figcaption` 在 `kaiti` 声部下启用楷体次级色。
- **克制统一的全直角 Markdown 格式修饰**：统一收敛 `2px` 左线楷体 `blockquote`、三级嵌套列表（`disc → circle → square`）与无重圆点悬挂对齐任务清单（`input[type="checkbox"]`）、无外框无竖线左对齐 `tabular-nums` 横线表、`1px` 细框代码块与行内代码、双底边 `kbd`、`1px` 水平线 `hr`、`1px` 细删除线、低饱和暖色 `mark`、`0.22em` 偏移 `1px` 细下划线链接以及 `line-height: 0` 角标 `sup`/`sub` 与 `1px` 顶线 `.footnotes` 注文区；图、图框、引文、代码块、行内代码、按键、`mark`、表格、复选框与滚动条滑块全部锁定 `0px` 直角（即使单独关闭全局直角开关亦保持四角 `0px`）。
- **代码与链接边界**：前后两套渲染的原文字符、行内代码、链接及代码块语法令牌前景色完全一致，`protectedRanges = 0`。

## 句级提灯、琥珀驻留书签与设置面板

| 实拍 | 验证要点 |
| --- | --- |
| [dark-lantern-bookmark.png](dark-lantern-bookmark.png) · [light-lantern-bookmark.png](light-lantern-bookmark.png) | 悬停首段第二句触发暖烛光 `::highlight(xhl-focus)`，左键点击切换为琥珀驻留书签（`[data-xhl-pinned]`），鼠标移至 `(8, 8)` 并失焦后书签保持原位，非当前段柔和退暗，聚焦滚动区无外框且支持 `←` / `→` 逐句步进与 `Esc` 清除。 |
| [dark-settings-tuning.png](dark-settings-tuning.png) | 顶部新增「舒适阅读背景色」7 项下拉（`auto` + 6 套校准护眼底色），打开「试用 xHighLight」后在同卡展开预设、字体声部（`kaiti` / `sans` / `auto`）、尺度 3 项下拉与朱墨领起、块级体裁层级、段间对齐渐隐细线、转折微底、句级提灯 5 项开关，760 / 920 / 1280 px 零横向溢出、零裁切、零焦点外框。 |

## 五万字流式压测（[measurements.json](measurements.json)，3 核串行）

| 观测项 | 深色 | 浅色 |
| --- | ---: | ---: |
| React 与解析，ms/批 | 0.97 | 0.80 |
| 高度读取、滚动及布局，ms/批 | 0.81 | 0.69 |
| 阅读层同步与范围更新，ms/批 | 1.53 | 1.28 |
| 其中视口扫描与绘制，ms/批 | 0.51 | 0.44 |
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
