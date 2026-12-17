# xHighLight 阅读设置验收

2026-12-17 · 桌面与网页端

## 出厂配置

[空白存储的首次打开](00-factory.png)使用跟随主题、三档明暗交替、自动行距、楷体引文与 135% 色彩浓淡。浏览器回归还验证了保存关闭状态、突出句首和 100% 浓淡后，重新挂载仍保留这些选择。桌面实拍使用已有个人设置。

## Paseo 桌面端

插件重载后进入「设置 → 插件 → FanFrame → 正文阅读」。[当前背景](09-paseo-desktop.jpg)和[临时浅色](10-paseo-light-preview.jpg)均来自正在运行的桌面应用。原有「三档明暗交替」保持选中，预览切回「当前」后返回原工作区。插件状态为 running，日志显示 Plugin ready。

## 浏览器实测

以下图片在本机离线 Chromium 中拍摄。测试使用安装版 Paseo 的 React 渲染器、替代宿主外壳、实际 FanFrame 设置组件和独立的浏览器存储。

- [关闭](01-closed.png) · [开启](02-dark.png) · [展开说明](03-help.png) · [调色并切换浅色预览](04-tinted.png)
- [数字](05-numbers.png) · [浅色排版](06-light.png) · [窄窗](07-narrow.png) · [悬停字标](08-prism.png)
- [独立试读页](Tuning.png) · [舒适选项](Comfort.png) · [开关和滑块三倍特写](micro.png) · [独立页滑块三倍特写](demo-micro.png)
- [配色全窗](Colors.png) · [排版说明](Layout.png) · [数字选项停用](Numbers.png)

使用 390 至 1280 像素窗口复验面板。检查等宽按钮位置、帮助开合、开关依赖、键盘操作、五种阅读风格、滑块拖动和重置、字色更新、背景隔离、句子固定与取消、减少动态效果和悬停火花。设置值在隔离环境中读回。KFL 清单的五个状态均通过，Canvas 另由悬停绘制断言及实拍核对。

两仓构建与类型检查通过。FanFrame 串行测试 52 项通过。xHighLight 单元测试 3 项通过，组件和演示回归在 Chromium 151 和 Chrome 159 通过。Chrome 159 的纸面暖灰曾失去色相，现已在两仓改为只改明暗并保留原颜色分量。移动原生端仍不挂载阅读器。

## 复拍

在 FanFrame 仓库使用本机 Chromium 和相邻的 xHighLight 仓库。命令重拍 00 至 08。

```powershell
$env:FANFRAME_READER_SHOTS = "docs/review-shots/xhighlight-settings"
node tests/review-reader.mjs ../xHighLight --settings
```
