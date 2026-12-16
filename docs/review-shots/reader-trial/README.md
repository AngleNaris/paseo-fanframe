# FanFrame × xHighLight v2.4 正文阅读验收

基于上游 xHighLight `63699ed`（排版度量校准版：零额外字距、中文 `1.80` / 纯拉丁 `1.55` 分档行高、`relaxed` `1.95`、`U+2018–2019` 比例西文撇号面）构建产物，在隔离离线 Chromium（`159.0.8154.59`，DPR 2，3 核串行 `ProcessorAffinity = 7`）中加载 Paseo 已安装客户端的 `MarkdownRenderer`、`EnrichedMarkdownText`、WASM 解析器、`HighlightedCodeBlock` 与选区序列化模块实拍。基线直接编译 `f1bd63b:client/web.ts` 经典三档染色。

## 长文与流式对比

| 场景 | 主题 | 经典基线（`f1bd63b`） | xHighLight v2.4（`63699ed`） | 像素 |
| --- | --- | --- | --- | --- |
| 夜行列车校对长文（含引文与朱墨领起） | 深色 | [dark-article-before.png](dark-article-before.png) | [dark-article-after.png](dark-article-after.png) | 2160 × 1122 |
| 夜行列车校对长文（含引文与朱墨领起） | 浅色 | [light-article-before.png](light-article-before.png) | [light-article-after.png](light-article-after.png) | 2160 × 1122 |
| 流式回复（含数据表与 TypeScript 代码块） | 深色 | [dark-stream-before.png](dark-stream-before.png) | [dark-stream-after.png](dark-stream-after.png) | 2160 × 1718 |
| 流式回复（含数据表与 TypeScript 代码块） | 浅色 | [light-stream-before.png](light-stream-before.png) | [light-stream-after.png](light-stream-after.png) | 2160 × 1718 |

- **句阶主从与朱墨领起**：`核心原则：`、`排查顺序：`、`首先`、`其次`、`换言之` 注册 `xhl-anchor` 低饱和朱墨色；句号与分号后重锚回正文主色，长句内按主干 → 承接 → 补充递进降阶。
- **宋黑对位与校准排版尺度**：`voice: "editorial"` + `scale: "balanced"` + `comfort.hierarchy: true` 下，正文、标题、强调与表头额外字距全部归零（`letter-spacing: normal`）；中文及混排行高 `1.80`（`relaxed` `1.95`），纯拉丁块（`[data-xhl-latin]`）自动收紧至 `1.55`（`relaxed` `1.65`）；标题与数据表保持黑体骨架（表格 `1.55` 行高 + `tabular-nums`），正文切换宋体并匹配 `"xhl-punctuation-serif"` 与 `"xhl-apostrophe-serif"`，缩进引用块切换 `0.95em / 1.80` 黑体变声；列宽沿用宿主消息栏 `100%`。
- **代码与链接边界**：前后两套渲染的原文字符、行内代码、链接及代码块语法令牌计算色完全一致，`protectedRanges = 0`。

## 句级提灯、琥珀驻留书签与设置面板

| 实拍 | 验证要点 |
| --- | --- |
| [dark-lantern-bookmark.png](dark-lantern-bookmark.png) · [light-lantern-bookmark.png](light-lantern-bookmark.png) | 悬停首段第二句触发暖烛光 `::highlight(xhl-focus)`，左键点击切换为琥珀驻留书签（`[data-xhl-pinned]`），鼠标移至 `(8, 8)` 并失焦后书签保持原位，非当前段柔和退暗，聚焦滚动区无外框且支持 `←` / `→` 逐句步进与 `Esc` 清除。 |
| [dark-settings-tuning.png](dark-settings-tuning.png) | 打开「试用 xHighLight」后在同卡展开预设、声部、尺度（`1.80 / 1.55`、`1.70 / 1.50`、`1.95 / 1.65`）3 项下拉与朱墨领起、块级层级、转折微底、句级提灯 4 项开关，760 / 920 / 1280 px 零横向溢出、零裁切、零焦点外框。 |

## 五万字流式压测（[measurements.json](measurements.json)，3 核串行）

| 观测项 | 深色 | 浅色 |
| --- | ---: | ---: |
| React 与解析，ms/批 | 0.96 | 0.97 |
| 高度读取、滚动及布局，ms/批 | 0.59 | 0.62 |
| 阅读层同步与范围更新，ms/批 | 1.13 | 1.00 |
| 其中视口扫描与绘制，ms/批 | 0.55 | 0.56 |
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
