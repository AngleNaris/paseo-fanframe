# FanFrame × xHighLight v2.4 正文阅读验收

基于上游 xHighLight `b873913`（全元素零圆角直角门禁、对齐感知 `dividers` 段间细线、图文混排与图段分割线自动避让、极简克制 Markdown 细节格式、全黑体打底 + `kaiti` 楷体引文/图注点缀、连续句阶染色、零额外字距与中英分档行高）构建产物，在隔离离线 Chromium（`159.0.8154.59`，DPR 2，3 核串行 `ProcessorAffinity = 7`）中加载 Paseo 已安装客户端的 `MarkdownRenderer`、`EnrichedMarkdownText`、WASM 解析器、`HighlightedCodeBlock` 与选区序列化模块实拍。基线直接编译 `f1bd63b:client/web.ts` 经典三档染色。

## 长文、流式与图文混排 / Markdown 全景

| 场景 | 主题 | 经典基线（`f1bd63b`） | xHighLight v2.4（`b873913`） | 像素 |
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
| [dark-settings-tuning.png](dark-settings-tuning.png) | 打开「试用 xHighLight」后在同卡展开预设、字体声部（`kaiti` / `sans` / `auto`）、尺度 3 项下拉与朱墨领起、块级体裁层级、段间对齐渐隐细线、转折微底、句级提灯 5 项开关，760 / 920 / 1280 px 零横向溢出、零裁切、零焦点外框。 |

## 五万字流式压测（[measurements.json](measurements.json)，3 核串行）

| 观测项 | 深色 | 浅色 |
| --- | ---: | ---: |
| React 与解析，ms/批 | 0.90 | 0.87 |
| 高度读取、滚动及布局，ms/批 | 0.70 | 0.69 |
| 阅读层同步与范围更新，ms/批 | 1.34 | 1.29 |
| 其中视口扫描与绘制，ms/批 | 0.46 | 0.44 |
| 末屏在册 StaticRange 数 | 150 | 150 |
| 平均 FPS（200 批 × 250 字 / 30 ms） | 60.00 | 60.00 |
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
