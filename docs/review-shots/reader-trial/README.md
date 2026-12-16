# FanFrame × xHighLight v2.4 正文阅读验收

基于上游 xHighLight `f2e3ff4`（移除宋黑混排、全黑体打底 + `kaiti` 楷体引文点缀、连续句阶染色、`dividers` 段间居中渐隐细线、零额外字距与中英分档行高）构建产物，在隔离离线 Chromium（`159.0.8154.59`，DPR 2，3 核串行 `ProcessorAffinity = 7`）中加载 Paseo 已安装客户端的 `MarkdownRenderer`、`EnrichedMarkdownText`、WASM 解析器、`HighlightedCodeBlock` 与选区序列化模块实拍。基线直接编译 `f1bd63b:client/web.ts` 经典三档染色。

## 长文与流式对比

| 场景 | 主题 | 经典基线（`f1bd63b`） | xHighLight v2.4（`f2e3ff4`） | 像素 |
| --- | --- | --- | --- | --- |
| 夜行列车校对长文（楷体引文 + 段间渐隐细线） | 深色 | [dark-article-before.png](dark-article-before.png) | [dark-article-after.png](dark-article-after.png) | 2160 × 1212 |
| 夜行列车校对长文（楷体引文 + 段间渐隐细线） | 浅色 | [light-article-before.png](light-article-before.png) | [light-article-after.png](light-article-after.png) | 2160 × 1212 |
| 流式回复（数据表 + 代码块 + 段间渐隐细线） | 深色 | [dark-stream-before.png](dark-stream-before.png) | [dark-stream-after.png](dark-stream-after.png) | 2160 × 1898 |
| 流式回复（数据表 + 代码块 + 段间渐隐细线） | 浅色 | [light-stream-before.png](light-stream-before.png) | [light-stream-after.png](light-stream-after.png) | 2160 × 1898 |

- **连续句阶主从与朱墨领起**：`核心原则：`、`值班备忘：`、`排查顺序：`、`首先`、`其次`、`换言之` 注册 `xhl-anchor` 低饱和朱墨色；句末与分号后重锚回正文主色，连续短句保持统一主色，顶层括注（如 `（修订记录见《地名索引》）`）、书名、引语与序数量词（如 `第 12 章`、`1 批`）保持连续整段单色，行内标签不打断子句明暗连续性。
- **黑体统一打底、楷体引文点缀与段间细线**：`voice: "kaiti"` + `scale: "balanced"` + `comfort: { hierarchy: true, dividers: true }` 下，标题、正文、列表与数据表（`1.55` 行高 + `tabular-nums`）全部统一干净黑体且零额外字距，仅缩进 `blockquote` 引文切换 `1em / 1.80` 楷体点缀；中文及混排行高 `1.80`（`relaxed` `1.95`），纯拉丁块（`[data-xhl-latin]`）自动收紧至 `1.55`（`relaxed` `1.65`）；相邻正文段落 `p + p` 之间绘制居中渐隐双翼 `1px` 细线与微圆节点（零 DOM、不进选区）。列宽沿用宿主消息栏 `100%`。
- **代码与链接边界**：前后两套渲染的原文字符、行内代码、链接及代码块语法令牌计算色完全一致，`protectedRanges = 0`。

## 句级提灯、琥珀驻留书签与设置面板

| 实拍 | 验证要点 |
| --- | --- |
| [dark-lantern-bookmark.png](dark-lantern-bookmark.png) · [light-lantern-bookmark.png](light-lantern-bookmark.png) | 悬停首段第二句触发暖烛光 `::highlight(xhl-focus)`，左键点击切换为琥珀驻留书签（`[data-xhl-pinned]`），鼠标移至 `(8, 8)` 并失焦后书签保持原位，非当前段柔和退暗，聚焦滚动区无外框且支持 `←` / `→` 逐句步进与 `Esc` 清除。 |
| [dark-settings-tuning.png](dark-settings-tuning.png) | 打开「试用 xHighLight」后在同卡展开预设、字体声部（`kaiti` / `sans` / `auto`，已彻底移除 `editorial` / `serif`）、尺度 3 项下拉与朱墨领起、块级层级、段间渐隐细线、转折微底、句级提灯 5 项开关，760 / 920 / 1280 px 零横向溢出、零裁切、零焦点外框。 |

## 五万字流式压测（[measurements.json](measurements.json)，3 核串行）

| 观测项 | 深色 | 浅色 |
| --- | ---: | ---: |
| React 与解析，ms/批 | 0.99 | 1.01 |
| 高度读取、滚动及布局，ms/批 | 0.67 | 0.75 |
| 阅读层同步与范围更新，ms/批 | 1.04 | 1.08 |
| 其中视口扫描与绘制，ms/批 | 0.54 | 0.56 |
| 末屏在册 StaticRange 数 | 125 | 125 |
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
