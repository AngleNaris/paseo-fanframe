# xHighLight 阅读设置复验

2026-12-17 · FanFrame 网页与桌面设置组件

顶部仅保留带暗纹的字标开关。旧的正文分层值只影响经典模式。在试读区悬停色样可临时预览，离开恢复，选中后保存并切回「当前」。三档明暗交替、自动行距、楷体引文和 135% 色彩浓淡仍是出厂设置。

| 场景 | 实拍 |
| --- | --- |
| 字标与状态 | [初始](00-factory.png) · [关闭](01-closed.png) · [悬停字标](08-prism.png) · [浅色关闭](13-off-light.png) |
| 预览与配色 | [深色](02-dark.png) · [柔雾纸白](10-paper.png) · [临时浅色](04-tinted.png) · [下拉菜单](11-picker.png) |
| 分组与说明 | [配色说明](03-help.png) · [数字](05-numbers.png) · [浅色主题搭配深海蓝墨](06-light.png) · [排版说明](12-layout-help.png) |
| 窄窗与细节 | [浅色窄窗](07-narrow.png) · [深色窄窗搭配纸白](09-paper-narrow.png) · [数字选项停用](14-disabled.png) · [三倍控件图](15-controls.png) |

实拍使用离线 Chromium 151、安装版 Paseo 的 React 渲染器、隔离存储和真实设置组件，宿主外壳由测试夹具提供。未修改个人设置。测试窗口覆盖 390 至 1280 像素。六种固定背景逐项对照聊天区的底色和墨色，跟随主题单独检查。验证鼠标试色、方向键选色、拖动与重置、深浅对照、键盘开关、说明开合、快速反向操作与减少动态。旧分层关闭的存档仍可直接开启字标开关。

类型检查、构建和 52 项串行测试通过。KFL 清单五个状态通过，三倍图六个控件无切边。Canvas 字标悬停另由像素断言检查。插件级重载后状态为 running，日志为 Plugin ready。

## 复拍主流程

在 FanFrame 仓库设置 KFL_CHROMIUM 为本机 Chromium 路径后执行下列命令，可重拍 00 至 11。

```powershell
$env:FANFRAME_READER_SHOTS = "docs/review-shots/xhighlight-refinement"
node tests/review-reader.mjs ../xHighLight --settings
```
