# Paseo 侧栏回归验收

| 0.21.2 · FanFrame v0.3.7 | 0.21.2 · 本地修复 |
| --- | --- |
| ![搜索与加号竖排，上下被裁切](before.png) | ![搜索和加号保持原生单行布局](after.png) |
| 操作区 54px，搜索顶部 −9.5px，加号底部 44.5px | 操作区 26px，两按钮顶部 4.5px、底部 30.5px |

两张图使用相同的 36px 顶栏。坐标取自浏览器的 `getBoundingClientRect()`，单位为 CSS 像素，截图为 3 倍像素密度。修复后的两个按钮都与未加载插件时的位置和尺寸一致。基线直接编译 `e6f4c68:client/web.ts`。

## 旧菜单

<img src="legacy-020.png" width="480" alt="0.20.2 的新建工作区、历史记录和搜索同处一行，自定义组件独占下一行">

0.20.2 桌面端将带文字的常规按钮排成 28px 高的三列菜单。移动端首行保留关闭按钮。插件自定义组件保持内部布局，搜索和新建工作区的悬浮快捷键不会挤占列宽。

## 复现范围

离线 Chromium 使用合成内容与实际 FanFrame 客户端代码。测试页按 [0.21.2 顶栏](https://github.com/getpaseo/paseo/blob/v0.21.2/packages/app/src/components/left-sidebar.tsx#L659-L723)、[0.20.2 菜单组](https://github.com/getpaseo/paseo/blob/v0.20.2/packages/app/src/components/sidebar/sidebar-nav-rows.tsx#L52-L86) 和 [旧按钮结构](https://github.com/getpaseo/paseo/blob/v0.20.2/packages/app/src/components/sidebar/sidebar-header-row.tsx#L70-L114) 还原相关 DOM。未启动 Paseo 客户端入口，也未连接真实主机。窗口拖动、真实插件安装与 WORK 端更新仍需在目标设备上验收。

同一个窗口只共享一套增强。显式主机路由仅对仍启用插件的主机生效。无主机 ID 的设置页沿用上次已识别的主机。窗口尚未识别过主机时，公共页面沿用共享配置。主机标识查询失败后，恢复联网或重新聚焦窗口会重试。旧版本交接仅保留可注销的主机登记，避免复制无法释放的引用计数。

## 复跑

仓库根目录完成 `npm ci` 后，使用本机 Chromium（可设置 `KFL_CHROMIUM` 指向可执行文件）或先运行 `npx playwright-core install chromium`。普通 `npm test` 不重写图片。以下 PowerShell 命令同时运行回归、加载旧提交并重拍三张图，需要本地存在 `e6f4c68`。

```powershell
$env:FANFRAME_REVIEW_SHOTS = '1'
try { npm test } finally { Remove-Item Env:FANFRAME_REVIEW_SHOTS }
```

`npm run typecheck` 检查 TypeScript。`npm run build` 在系统临时目录复制商店源文件，分别打包客户端和服务端，检查两端都未引入 `node_modules`，且仅客户端包含 xHighLight。
