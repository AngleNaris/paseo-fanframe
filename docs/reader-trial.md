# 正文阅读试点

在桌面或网页端进入「设置 → 插件 → FanFrame → 正文阅读」。首次使用时 xHighLight 已启用。点按字标所在行即可启用或关闭。以前保存的分层偏好只在经典模式下使用，不再限制 xHighLight。

在「实时预览」下方悬停色样即可试色，离开恢复原底色。点击、轻触或用方向键选择后保存，并返回「当前」。深浅对照不会改动已保存的背景。

出厂设置跟随主题，采用三档明暗交替、楷体引文和自动行距。色彩浓淡为 135%，整体色调为 0%，不互换冷暖。突出段首提示、标题与引文、段落分隔线、转折与条件提示、逐句聚光和书签均开启。数字颜色向两侧延伸 1.25 个字宽，邻字颜色浓淡为 100%。

「配色」调整阅读风格、色彩浓淡、整体色调和冷暖搭配。「排版」控制字体、行距、段落与逐句聚光。「数字」调整邻字的颜色范围和浓淡。每组的说明默认收起。试读区的「深色」「浅色」只用于对照，「当前」使用实际阅读背景。更改阅读背景会自动回到「当前」。

[设置与背景操作](review-shots/xhighlight-refinement/README.md) · 使用 `node tests/review-reader.mjs ../xHighLight --settings` 单独复验设置。

## 渲染边界与新增层级

- 每个聊天滚动容器共享一个控制器，仅选择助手消息或富消息中的 `.enrm-text` 正文块（`p, li, td, th, dt, dd`）。观察容器进入、离开和根主题切换。沿用安装单例和引用计数，重建或调整开关时先释放原实例与内联基准字号变量；仅调整 `chromaScale` / `hueShift` / `hueMirror` 时走快速通道 `syncPalette()`，只向既有控制器调用 `reader.update(...)` 而不卸载或重新扫描正文节点（`reader.stats.scans` 不变）。
- **方案 E 语义配色与零重扫 OKLCH 色板变换**：默认内置方案 E（深色数字 `#aacfac` / 浅色 `#406542`、代码与链接蓝、H1/H2 紫与 H3 青、括注金黄、加粗略降明度，标题族与书名彩度拉平并锁原明度 `L`），并通过 `html[data-fanframe-prose-mode] [data-testid="agent-chat-scroll"][data-xhl-theme]` 将 `--ff-md-*` 与 `--ff-ink-blue` 桥接到 `--xhl-*`，使标题、行内代码、链接、引文与标记在调整饱和度（`chromaScale`）、色相比例偏移（`hueShift`）或冷暖镜像（`hueMirror`）时与 CSS Custom Highlight 正文范围及等亮度数字晕散保持完全同步；回到未调色的原始组合（`chromaScale: 1, hueShift: 0, hueMirror: false`）时自动调用 `resetPalette()` 清理全部内联变量；代码块内部语法高亮令牌始终保持独立不受干扰。
- **三档正文与阅读底色**沿用六套背景和跨主题切换。浅色自动模式的正文用 `#282117`，柔雾纸白与暖纸羊皮用 `#2f271e`。默认 `adaptive` 下，句内和跨段循环共用 xHighLight 的 OKLCH 明度步长。深色后两档相对主墨减去 `0.065 / 0.13`，浅色加上 `0.09 / 0.18`。关闭 xHighLight 时，原生三档仍用 OKLab 混色，深色保留 `90% / 80%` 主墨，浅色保留 `88% / 76%`。
- **行内排版**将文字链接的下划线设为文字颜色的 76%，悬停或聚焦时为 100%，线宽 `1px`，偏移 `.22em`；纯代码链接（`a:has(> code:only-child)`）抑制重叠下划线并在悬停/聚焦时高亮代码边框。行内代码和 `samp` 采用 `max(1.1px, .4em - .5cap)`，键帽采用 `max(.11em, .425em - .5cap)`，共用等宽字族和 `line-height: 1`。代码、键帽和标记的上下内边距分别为 `.12em/.08em`、`.14em/.04em`、`.06em/.1em`。任务复选框继承列表字号（`font-size: inherit`、`vertical-align: -.14em`），并保护行内 `span/a/strong/em/del/mark` 继承当前 xHighLight 声部字族不被宿主通用 `--paseo-ui-font` 规则覆盖。代码块保持原基线。
- **自适应三档、朱墨领起与等亮度 OKLCH 数字染色晕散**：默认 `preset: "adaptive"`、`anchors: true`、`numberBleed: { enabled: true, radius: 1.25, strength: 1 }`。正文按意群循环切换三档明暗，行内代码/链接/加粗不打断子句明暗连续性，顶层括注、书名与引语各自维持统一色相；段首短标签（如 `核心原则：`）与句首序列/论证路标（如 `首先，`、`换言之，`）点亮低饱和朱墨色，自动跳过版本号、端口与引述。数字高亮开启时，邻近 `1.25em` 内的普通字符通过相对 OKLCH 仅柔和过渡色相与彩度而严格锁死各自原有亮度 `L`（自动跳过括注、书名、引语、领起、代码与链接），FanFrame 同步以零 DOM 高优先级通道（`paseo-fanframe-nb-s1..4` / `d1..4`）按三阶循环明暗档位重映射，确保中档/柔档段落内的数字邻字同样等亮度不跳亮且随 `chromaScale`/`hueShift`/`hueMirror` 实时联动；设置面板支持开关与半径（`0.25em`–`2.5em`）/强度（`20%`–`150%`）调节。
- **黑体统一打底、楷体引文点缀与夜庭菱钻纯实分段线**：彻底移除宋黑混排与大面积宋体。默认 `voice: "kaiti"`、`scale: "auto"`、`comfort.hierarchy: true`、`comfort.dividers: true`。正文、标题、列表、词条与数据表全部统一干净黑体骨架，仅在 `blockquote` 引文块（字号恢复 `1em` 匹配楷体字面率）、`<q>` 与 `figcaption` 点缀本地楷体（西文数字保持比例无衬线，缺字回退黑体）。正文、标题、强调与表头默认额外字距全部归零（`letter-spacing: normal` / `0`）；中文及混排行高 `1.80`（`compact` `1.70`、`relaxed` `1.95`），纯拉丁块（`[data-xhl-latin]` / `:lang(en)`）收紧至 `1.55`（`1.50 / 1.55 / 1.65`），并将 `U+2018–2019` 绑定比例西文撇号面。`dividers` 在相邻纯文本段落（`p + p`）之间按段落对齐轴绘制零 DOM 纯色 `1px` SVG 遮罩菱钻纹样短线（空内容纯几何，零渐变、零伪造编号；左对齐菱钻贴左 `120px`、右对齐/RTL 菱钻贴右、居中双翼菱钻居中 `168px`，图段上下自动收起），绝不进入复制选区。列宽与主题仍由宿主消息栏决定。
- **夜庭菱钻纯实纹样与「仅引文保留左竖线」**：全元素维持 `0px` 零圆角、零渐变、零伪元素注入文字与零 DOM 包装，全部体裁块（标题、导语、正文、列表、引文、代码块、表格、图块与注文）左缘对齐同一条版心左轴。① **标题与导语**：H1 底线两端镶 `6px` `1px` 空心菱钻；H2 底线起端落一枚 `5px` `1px` 空心菱钻（标题文字贴齐左轴不偏挪）；H3–H6 与 `h1 + p` 导语保持素净无多余竖线。② **仅引文独占左竖线**：取消导语、无序/有序列表与 `dd` 的左竖线，仅 `blockquote` 保留 `2px` 左脊柱并饰双端 `5px` 空心菱钻（随 `--xhl-marker-ink` 联动）；无序列表三级（实心菱钻 → `1px` 空心菱钻 → `1px` 短横）直接贴齐左轴，任务清单（含 Paseo `li > span > input[type="checkbox"]`）悬挂对齐并抑制菱钻，有序列表保持原生数字序号。③ **代码、分割线与 `1px` 三线表**：代码块（`pre` 及宿主 `[data-paseo-markdown-tag="pre"]`）采用统一 `1px` 实线边框与右上 `10px` `1px` L 型角标；`hr` 为纯色 `1px` 实线 + 双端 `6px` 空心菱钻（底色随当前护眼底色自适应）；表格统一 `1px` 顶线 / `1px` 表头底线 / `1px` 末行底线三线秩序 + 无竖框左对齐 `tabular-nums` + 偶数行极淡底纹；同时保留行内小图标、单图（`1px` 直角细框）与多图并排网格、双底边 `kbd`、`1px` 删除线、暖色 `mark`、`0.22em` 细下划线链接、`line-height: 0` 角标与 `1px` 顶线 `.footnotes`，且代码块语法令牌前景计算色保持 100% 不变。
- **句级提灯与琥珀驻留书签**：默认 `comfort.lamp: true`。悬停时柔和退暗非当前段并以零 DOM 的 `::highlight(xhl-focus)` 铺暖烛光底纹；左键点击句子可将琥珀书签驻留原地（鼠标移出、滚动或切窗失焦均保持，拖选文字、点链接或点卡片控件不误触），聚焦聊天滚动区且无焦点外框时支持方向键逐句/逐段步进与 `Esc`/复点取消。
- **内容与交互保护**：React 负责文本节点，宿主保持 `groups: false` 不拆 DOM 文本节点（超长段节奏由零 DOM 三阶循环亮度承担），不接管宿主跟尾（`flow: false`）、光学底色（`paper: false`）、纸纹（`grain: false`）或剪贴板序列化。完整保留原生 Markdown 配色开关、链接、行内代码、代码块语法令牌、数学公式、媒体播放器、可视化沙箱图卡与点选提问卡片。移动原生端不挂载。

## 组件来源

`client/vendor/xhighlight/index.js` 和 `index.d.ts` 基于 xHighLight 工作树（`997491e` 加 2026-12-18 本地改动）的 ESM 构建产物。上游 `dist/index.js` SHA-256 为 `a85799fc352f0575ad69985d535abe5805f19105cb52a0260ef380d9ed81ca19`。已同步亮度、暖墨、数字识别和行内排版，`mountWordmark` 从同版源码模块导出，字标和字体各保留一份。本仓在 `index.js` 上附带对话滚动性能补丁：`Surface.paint()` 视口二分定位与隐藏标签页短路、`schedule(target)` 定向调度与窗口滚动过滤、`Controller.sync()` 增量 `childList` 索引与批量 `markBatch()`、`[data-xhl-theme]::highlight(...)` 作用域收敛避免 Blink 全局伪元素重算、热路径 `:has()` 改为属性标记、`lantern` 悬停先定位再切属性；下次同步上游时需合入或保留。干净商店打包不带 `node_modules`，因此只在客户端引用随包分发的本地 ESM，CSS 随组件按需挂载。

| 文件 | SHA-256 |
| --- | --- |
| index.js | `7e1d42ef4f467d3d691601b5f2b0f385223ef9ed97077b9cc04a3e6845598b7f` |
| index.d.ts | `f227768752e1967bdc12c3687366c7bd981b1695f305a4fae38b4c20c960d3fd` |
| wordmark.js | `d6ddd69db7cb0d157124c16d0e944409207667456cd2a2552ea1078a21f3d9b5` |
| wordmark-font.js | `cdc7c3941529f7cab1d46255548610b6638e9d255f5b7c11bca0d24bab195c32` |
| wordmark.d.ts | `e5e2a9ed3217700a72dd6028bb43d01fbc273aaf964a35670e2b410d0f91b8b2` |

## 本地验证

用 `node tests/review-reader.mjs ../xHighLight --versions` 复验版本号与斜杠组合。测试覆盖正文版本、括号、紧邻中文的短数字、技术名列表、组合量和保护反例。正文用 `prose:true`，工具摘要继续用默认扫描器。两仓的扫描器和旧版分词器已同步，后续更新仍需保留 FanFrame 的滚动、增量索引及样式补丁。

用 `node tests/review-reader.mjs ../xHighLight --inline` 运行行内字形与边框实测。通过 `FANFRAME_READER_SHOTS` 指定输出目录。

用 `node tests/review-reader.mjs ../xHighLight --paragraphs` 复验段落漏染。测试覆盖流式收尾、加粗跨节点、短编号和斜杠组合量。下次同步 vendor 时还需保留本地的正文数字识别、强调节点映射、脱离文档的段落清理和批量插入排序。

2026-12-18 同步了 xHighLight 构建产物中的 `scanner.js` 和 `legacy.js` 两段，保留上面的宿主性能补丁。正文识别「72 条」「683 文件」「3×」。工具摘要的数字由同一个扫描器识别，单独使用数字前景色，不改变按钮排版，也不扫描展开的详情。

在环境变量 `FANFRAME_READER_SHOTS=docs/review-shots/numbers-20261218` 下执行 `node tests/review-reader.mjs ../xHighLight --numbers` 可复拍浅色和深色。正文通过本机 Paseo 的 Markdown 模块离线渲染，摘要按安装包内 `ExpandableBadge` 的标题行、按钮和文本结构搭建。脚本核对高亮范围、摘要与正文的数字色、正文晕散及代码和链接对照。

```sh
npm ci
npm run typecheck
npm run build
npm test
node tests/review-reader.mjs ../xHighLight
```

只复核本次对话正文时，可执行 `node tests/review-reader.mjs ../xHighLight --ink`。设置 `FANFRAME_READER_SHOTS=docs/review-shots/ink-20261217` 可复拍[深色](review-shots/ink-20261217/dark-auto.png)、[浅色](review-shots/ink-20261217/light-auto.png)、[柔雾纸白](review-shots/ink-20261217/light-paper.png)和[六套底色](review-shots/ink-20261217/comfort-backgrounds-grid.png)。

最后一项需要同机的 xHighLight 源仓和 Playwright Chromium。可通过 `KFL_CHROMIUM` 指定浏览器，通过 `PASEO_WEB_ASSETS` 指定当前已安装客户端的静态 JS 目录。脚本只读已安装的公开前端资源，按本次版本的模块编号引入 Markdown、React、WASM、语法着色和选区序列化，未启动客户端入口。若安装版本不匹配必须重新核对模块表。窗口、主题上下文、部分 RN 控件、链接动作和消息输入由测试页提供。基线读取 Git 的 `f1bd63b:client/web.ts`。全部页面使用独立配置和合成文本，屏蔽外部网络，不调用守护进程。

产出位于本仓的 `docs/review-shots/reader-trial/`（可通过 `FANFRAME_READER_SHOTS` 覆盖输出目录）。脚本会重拍深浅双色方案 E 与实时 OKLCH 色相/饱和度变换四象限对比（默认方案 E / `hueShift=0.5` 冷暖互换 / `chromaScale=0.45` 低饱和 / `chromaScale=1.40 + hueMirror` 高饱和镜像，断言 `reader.stats.scans` 零重扫与恢复默认清理内联变量）、深浅双色长对话改前（`002d701`）/改后（`997491e`）同框对比、深浅数字染色晕散局部特写（21px 特写 + 17px 长回复语境，关闭 vs 默认）、深浅长文、流式回复、六套舒适阅读底色与三阶循环亮度拼版（含深浅跨主题验证）、图文混排与菱钻分段线 / 全直角 Markdown 全景、句级驻留书签及设置微调卡实拍图，并重写 `measurements.json`。检查开关回退、微调项与饱和度/色相滑块、冷暖镜像开关、数字晕散开关/半径/强度联动、跨主题舒适底色极性与三阶对比度阶梯、多次安装、容器移除、卡片保护、黑体统一与楷体引文字族、12 类块左轴 `0px` 同齐、零渐变线与零伪元素文字、H1/hr 双端空心菱钻、H2 底线起端空心菱钻、仅引文保留左竖线、左/中/右对齐菱钻分段线、等亮度数字晕散与语义边界隔离、方案 E 配色与零重扫实时调色、图文混排与图段避让、全元素零圆角直角门禁、无序列表菱钻/短实线与原生有序号、代码块 `1px` 右上角标、`1px` 三线表与偶数行微底纹、代码块语法令牌计算色、驻留提灯交互、五万字回贴和约 60 Hz 流式目标。
