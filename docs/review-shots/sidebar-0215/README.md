# Paseo 0.21.5 侧栏左上角菜单三列网格修复验证（桌面端 + 移动端）

## 桌面端（`wide` · `sidebar-nav-scroll`）

| 修复前（`HEAD` · `ead1d43`） | 修复后（320px 暗色） |
| --- | --- |
| ![桌面端修复前纵向整行](before-0215-dark.png) | ![桌面端修复后三列网格](after-0215-dark-320.png) |

| 窄桌面三项（260px 暗色） | 亮色主题（320px 亮色） |
| --- | --- |
| ![260px 三项含角标与省略](after-0215-dark-260-three.png) | ![亮色三列网格](after-0215-light-320.png) |

## 移动端 / 窄屏（`compact` · `PhonePluginsGroup` → `sidebar-plugins`）

| 手机端修复前（390px 暗色） | 手机端修复后（390px 暗色） |
| --- | --- |
| ![手机端修复前纵向整行](before-0215-mobile-390.png) | ![手机端修复后三列网格](after-0215-mobile-390.png) |

| 手机端窄屏三项（360px 暗色） |
| --- |
| ![360px 手机端三项含角标与省略](after-0215-mobile-360-three.png) |

## 根因与修复要点

1. **PressRow 结构变化**：Paseo 0.21.5 将 `SidebarHeaderRow` 改为 `PressRow`（`role="button"` 为 `position: absolute` 的空点击层，图标与文字在同级 content 容器中）。已通过 `resolveNavRow` / `findLabelLeaf` 兼容新旧两种结构，并新增 `data-ff-sidebar-nav-press` 与 `data-ff-sidebar-nav-content`。
2. **桌面端插件 `SidebarRow` 多一层外包容器**：0.21.5 移除内置文字菜单后，`sidebar-nav-scroll` 内仅剩插件 `SidebarRow` 入口，其外层多包了一层单子节点 `<View>`。现沿单子节点行容器向上匹配到 `sidebarHeaderGroup`（不越界到 ScrollView 内容容器），中间容器标为 `data-ff-sidebar-nav-pad` 清零左右内边距。
3. **移动端 / 窄屏完全更换了挂载容器**：当 `useIsCompactFormFactor()` 为真时，Paseo 0.21.5 根本不渲染 `[data-testid="sidebar-nav-scroll"]`，而是由 `PhoneSidebarChrome → PhoneListTopView → PhonePluginsGroup` 将「插件」折叠组内的入口直接挂在 `[data-testid="sidebar-plugins"]` 下（行高 36px 触控尺寸，外层 `PhonePluginsGroup` 自带 8px 左右留白）。现同时监听并识别 `[data-testid="sidebar-plugins"]` 作为三列网格容器，保持 `0px` 左右内边距（不双重缩进）与 `36px` 触控行高，且支持「插件」组折叠/展开自动清理与恢复。
4. **多主机热重载单例版本**：Paseo 0.21.5 客户端通过 `status.plugin_catalog_changed`（在线热更）与重连 `snapshot`（自动拉 `plugin.catalog.get.request`）更新插件包；多主机共用 `window.__paseoFanframeWeb` 单例时须递增 `FANFRAME_WEB_SINGLETON_VERSION`（现为 `26`）才能在 `paseo plugin reload` 后立即接管旧单例。

## 范围说明

Paseo 0.21.5 中「新建工作区 / 搜索」已移至顶部纯图标栏，「计划」等移至底部图标栏，「会话」项取消；移动端底部「更多」悬浮菜单不属顶部插件网格。FanFrame 三列网格仅作用于桌面端 `sidebar-nav-scroll` 与移动端 `sidebar-plugins` 内的带文字入口。
