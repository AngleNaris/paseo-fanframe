# 正文阅读试点

试点提交 `fa4961a` 已合入本地 `main`。桌面或网页端进入「设置 → 插件 → FanFrame」，保持「正文三档亮度分层」开启，再打开「试用 xHighLight」。试用默认关闭，仅布尔值 `true` 会启用。关闭试用即可恢复经典染色，Markdown 配色开关仍独立生效。渲染包随客户端分发，无新增运行时依赖。

## 渲染边界

- 每个聊天滚动容器共享一个控制器，仅选择助手消息或富消息中的 `.enrm-text` 正文。观察容器进入、离开和根主题切换。沿用安装单例和引用计数，重建开关时先释放原实例。
- 开启自适应三档、完整数量与配对、条件保护、转折淡底、混排和标点间距。正文段落行高为 1.82，列宽和主题由宿主决定。保留原生 Markdown 标题、链接、代码样式和代码令牌。保护交互、图表、媒体、提问卡片、数学与 Markdown 复制标记。
- React 负责文本节点，试点不拆长段。保留宿主跟尾与回看策略，避免双重滚动。未启用提灯、光学底色和纸纹。组件不接管 Markdown 复制或 HTML 序列化。移动原生端不挂载。

## 组件来源

`client/vendor/xhighlight/index.js` 和 `index.d.ts` 原样取自 xHighLight 2.3.0 的 `cf5741d` 构建产物。干净商店打包不带 node_modules，因此只在客户端引用自包含 ESM，CSS 随组件按需挂载。请在上游修改源文件再重新构建、复制这两个文件和更新校验值。

| 文件 | SHA-256 |
| --- | --- |
| index.js | `df8597584b9714cc82205f8a0c7c2adf3b198a055369eb360ef61f06db706aa7` |
| index.d.ts | `c319e5aa8d5f5badd30bce56351e51863cba4d21ed696605e841c69ff76595fd` |

## 本地验证

```sh
npm ci
npm run typecheck
npm run build
npm test
node tests/review-reader.mjs ../xHighLight
```

最后一项需要同机的 xHighLight 源仓和 Playwright Chromium。可通过 `KFL_CHROMIUM` 指定浏览器，通过 `PASEO_WEB_ASSETS` 指定当前已安装客户端的静态 JS 目录。脚本只读已安装的公开前端资源，按本次版本的模块编号引入 Markdown、React、WASM、语法着色和选区序列化，未启动客户端入口。若安装版本不匹配必须重新核对模块表。窗口、主题上下文、部分 RN 控件、链接动作和消息输入由测试页提供。基线读取 Git 的 `f1bd63b:client/web.ts`。全部页面使用独立配置和合成文本，屏蔽外部网络，不调用守护进程。

产出位于源仓的 `docs/review-shots/fanframe-trial/`。脚本会重拍图片并重写测量 JSON。检查开关回退、多次安装、容器移除、卡片保护、代码与链接计算色、五万字回贴和约 60 Hz 目标。报告以该目录的验收记录为准。

验收后已移除独立工作树，保留 `trial/xhighlight` 分支。合入本地仓库不会自动切换已安装插件的来源。
