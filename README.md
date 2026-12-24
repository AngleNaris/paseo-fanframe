<div align="center">
  <img src="./assets/icon.svg" alt="FanFrame · 繁界" width="88" height="88" />
  <h1>繁界 · FanFrame</h1>
  <p><strong>Sharp-cornered gothic-minimal themes &amp; reading/media enhancements for Paseo.</strong></p>
  <p>为 <a href="https://paseo.sh">Paseo</a> 打造的低饱和深浅双色直角主题，兼顾长文阅读层次、紧凑侧栏、AI 提问点选卡片与跨主机媒体播放。</p>

  <p>
    <a href="#preview--效果预览">Preview</a> ·
    <a href="#install--安装">Install</a> ·
    <a href="#features--功能特性">Features</a> ·
    <a href="#interactive-visualizations--内嵌可视化">Visualizations</a> ·
    <a href="#motion--micro-animations--克制动效系统">Motion</a> ·
    <a href="#configuration--配置开关">Configuration</a> ·
    <a href="#data--privacy--数据与权限边界">Privacy</a>
  </p>
</div>

---

## Preview · 效果预览

<p align="center">
  <img src="./assets/preview-workspace.png" alt="FanFrame Dark with xHighLight, inline code, a table and a quotation" width="100%" />
</p>

<p align="center">
  <img src="./assets/preview-themes.png" alt="FanFrame Dark and FanFrame Light in Paseo Settings -> Appearance" width="76%" />
</p>

---

## Features · 功能特性

### 🎨 Themes & Visual Refinement · 主题与视觉层次
- **FanFrame Dark / FanFrame Light** — Two low-saturation, eye-friendly palettes (`Settings → Appearance`) tailored for long coding and reading sessions.
- **Sharp 0px Geometry & Solid Overlays** — Removes rounded bubbles, translucent blur overlays, and harsh focus outlines in favor of crisp 1px borders and clean color-change focus cues.
- **Low-Saturation Markdown Palette** — Distinct, restrained hues for headings, bold, italic, inline code, quotes, markers, and tables across both dark and light modes.
- **xHighLight** — On desktop and web, adjust prose brightness, number highlights, typography and reading backgrounds in the [reader settings](docs/reader-trial.md). Click the animated wordmark to turn the reader on or off.
- **Restrained Motion** — Subtle micro-transitions for controls, square-orbit running spinners, and smooth expand/collapse feedback that respects `prefers-reduced-motion`.

### 🧭 Sidebar Density & Views · 侧栏布局与自定义视图
- **Status · By Project with Progress (`状态 · 按项目分组与进度`)** — Choose this view in Settings → Sidebar. Keep recently active projects at the top, filter conversations and sort by time, name or manual order. Use `+` to start a conversation or the row menu to rename, pin or archive it. The single view keeps the original `status-by-project` ID and device settings. Desktop and web clients migrate the temporary progress selection when storage is available. Update all connected installations together because Paseo uses the first matching plugin and view ID.
- **Project icons** — Open Settings → your host → Projects → project → pencil. Choose an image or enter a URL, then save. Repeat to replace it or select Automatic to clear the override. Paseo 0.22.2 accepts PNG, JPEG, GIF, WebP and ICO uploads up to 512 KiB. The client resolves URLs. Paseo stores validated bytes under `$PASEO_HOME/projects/icons/` (default `~/.paseo/projects/icons/`) with a project revision. FanFrame uses Paseo's ProjectIcon for project headers and pins, including its cache, automatic discovery and initial fallback. No new file access or upload permission is required. Clients without ProjectIcon keep colored initials.
- **Moonphase** — Enable [Moonphase 0.3.2 or later](https://github.com/AngleNaris/paseo-moonphase) (Paseo 0.21.5+) with the `paseo-moonphase.sidebar.v1` bridge on each workspace host and track the desired projects. Moonphase matches each workspace and supplies the same accessible badge used by its native contribution. Untracked, archived, unknown or unavailable projects leave no empty row. One reader per active host coalesces events and retries after a minute. The desktop/web Show preference is checked on mount and on the sidebar's 30-second clock. FanFrame never opens the ledger. On a host without the bridge, the rest of the view works normally.
- **3-Column Top Navigation Grid** — Groups labeled items inside the scrolling sidebar menu. On Paseo 0.21 the separate Search and New Workspace buttons keep their native horizontal layout. See the [0.20 and 0.21 browser checks](./docs/review-shots/topbar-021-fix/README.md).
- **Unified 28px Row Cadence** — Aligns project rows, workspace rows, and nav buttons to the same clean 28px height.
- **Project-Matched Title Colors** — Automatically tints project titles to match their letter-badge icon colors for instant visual scanning.

### ⚡ Interaction & Cross-Host Media · 交互与跨主机媒体
- **Interactive Question Cards** — Automatically upgrades plain-text `[1] / [2]` option prompts (e.g. Antigravity over ACP) into clickable multi-step cards with auto-advance, one-tap recommended selection, custom notes, and automatic collapse once answered.
- **Host-Scoped Inline Media & Custom Player** — Renders ` ```fanframe-media ` blocks across **both local and remote hosts**, featuring per-conversation sequential loading queues (with waiting states, instant cache hits, high-priority user retries/expands, and auto-cancel on unmount), chunked download progress bars, 2-tier local caching (RAM LRU + persistent IndexedDB with size/mtime validation), layout-preserving loading skeletons, Paseo-matched fullscreen zoom/pan image lightbox (wheel/pinch zoom, drag pan, double-click reset, backdrop/Esc close), expandable PDF/text previews, and a custom sharp-cornered audio/video player (play/pause, drag scrubber, mute, fullscreen, download).
- **Cross-Device File Transfer (`传文件`)** — Adds a composer `传文件` pill supporting images (auto-compressed to ≤1600px by default, with an original-quality toggle) and arbitrary files up to 50 MiB via chunked upload/download, forwarding native attachments to the active agent and rendering synchronized preview/download cards across desktop and mobile clients.
- **Open Chat File Links with System Default App** — Optional web/desktop toggle (off by default) that intercepts unmodified left-clicks on local file links inside conversation Markdown and opens them with the host OS default app (reusing the same workspace/allowlist scope; executable/script/shortcut files such as `.exe`, `.bat`, `.ps1`, `.sh`, `.msi` reveal their containing folder instead of executing). Holding `Ctrl` or `Alt` keeps Paseo's built-in file viewer.

---

## Interactive Visualizations · 内嵌可视化

FanFrame equips every agent session with the built-in **`fanframe_visualize`** tool so data trends, comparisons, distributions, and interactive calculators render directly inside the conversation instead of walls of numbers:

- **Graphics-First & Zero Friction** — Agents proactively generate clean HTML / SVG / Canvas cards when structured data benefits from visual encoding; cards can be placed inline anywhere in a reply via `[[fanframe-viz:<cardId>]]` or appended cleanly at turn end.
- **Strict Sandbox & Auto-Sizing** — Every card runs inside an isolated `sandbox="allow-scripts"` iframe (`Content-Security-Policy: default-src 'none'`, zero external requests) with automatic height tracking via `ResizeObserver` and `MutationObserver`.
- **Theme-Synced Tokens & Controls** — Automatically injects dark/light palette variables (`--fanframe-viz-series-1` soft amber, `--fanframe-viz-series-2` mist blue, `--fanframe-viz-highlight` teal, surface/border/muted tokens), styled sharp-cornered native controls (`<button>`, `<select>`, `<input type="checkbox">`, and diamond-thumb `<input type="range">` sliders), plus 15 built-in stroke SVG icons (`sun`, `cloud`, `trend-up`, `trend-down`, `calendar`, `clock`, etc.).
- **Smooth Placeholder Loading** — Reserves the card frame with an animated progress sweep while fetching cached card HTML across local or remote hosts.
- **Square corners · 繁界直角** — Keep frames, cards, bars, tracks, icon tiles, tags, legends and controls square. Use zero CSS radii, SVG rectangles without `rx` or `ry`, flat stroke caps, miter joins and Canvas `rect` or `fillRect`. Preserve circles, ellipses and curves that encode data. See the [renderer checks](tests/visualize.test.mjs).

---

## Motion & Micro-Animations · 克制动效系统

FanFrame replaces abrupt UI snapping with a calm, sharp-edged motion language designed to stay unobtrusive during long sessions:

- **Interactive Micro-Transitions** — 140ms–180ms `cubic-bezier` transitions on background, ink, border, opacity, and icon states across buttons, tabs, switches, menus, and tool-call badges.
- **Fluid Expand & Collapse Disclosures** — Layout-neutral GPU FLIP expand transitions (`180ms`) and single-drawer anchored collapse (`170ms`) keep collapsible AI details and tool panels smooth without scroll jumps, paired with a bottom-only auto-scroll guard that immediately yields when you scroll up during streaming.
- **Square-Perimeter Orbit Spinner** — Transforms rounded spinning borders into a crisp 0px square-orbit conic-gradient progress ring (`900ms`) that fits FanFrame's angular aesthetic, while removing redundant overlapping tab spinners.
- **Animated Loading Sweep Bars** — Pre-sized skeletons for images, audio/video players, documents, and visualization cards carry a 2px accent sweep bar so remote assets settle into place without sudden layout jumps.
- **Reduced-Motion Friendly** — Automatically honors `prefers-reduced-motion: reduce`, disabling orbit and disclosure motion cleanly when requested by the OS.

---

## Install · 安装

Enable plugins first in Paseo (**Settings → Plugins → Enable plugins**), then run:

```bash
paseo plugin install https://github.com/AngleNaris/paseo-fanframe.git
```

Update to the latest version anytime:

```bash
paseo plugin update paseo-fanframe
```

After installation:
1. Open **Settings → Appearance** and select **FanFrame Dark · 繁界深色** or **FanFrame Light · 繁界浅色**.
2. Open **Settings → Plugins → FanFrame** to toggle individual modules.

> **Multi-host tip · 多主机提示**: When using Paseo across a local machine and remote hosts, install/update `paseo-fanframe` on each daemon host whose conversations use inline media previews, cross-device image uploads, or `fanframe_visualize`.

---

## Configuration · 配置开关

Every enhancement can be toggled independently in **Settings → Plugins → FanFrame** and cleans up automatically when turned off:

| Module | Default | Description |
| :--- | :---: | :--- |
| **Sharp Corners & Solid Overlays** | On | 0px corners, opaque popups, non-outline focus, square running spinner |
| **Low-Saturation Markdown Palette** | On | Adaptive dark/light syntax colors for Markdown elements |
| **Eye-Comfort Reading Background (`舒适阅读背景色`)** | Auto | Six low-glare calibrated surfaces (`Paper Mist #F3F5F8`, `Warm Parchment #F4EFE6`, `Sage Mist #E7EFE9`, `Night Ink #211F1D`, `Navy Ink #171E26`, `Pure Black #000000`) usable under both dark and light themes |
| **xHighLight** | On | The wordmark toggles the reader directly. Hover a background swatch to preview it, then select to save it. The retired layering preference only applies in classic mode. Upgrades assistant replies on web and desktop with the bundled xHighLight v2.4 (`997491e`) reader featuring the **Scheme E semantic palette** (green numbers, blue inline code/links, violet+cyan headings, warm gold brackets, lower-L bold), **zero-rescan live OKLCH palette controls** in settings (chroma scale slider `chromaScale`, hue ratio shift slider `hueShift` with `0.5 = +180°` warm/cool swap, and `152°` `hueMirror` toggle), three-level `adaptive` rhythm with 135% color saturation, vermilion discourse `anchors`, constant-lightness OKLCH `numberBleed` halo (on by default at `1.25em` / `100%` with cycle-tier lightness sync), unified sans prose with optional `kaiti` quote accents, `auto` script-aware scale, shared left-axis NightGarden diamond rule motifs with left rails limited to `2px` dual-diamond blockquotes, `1px` three-line tables, alignment-aware solid diamond paragraph dividers, mixed media layout, and zero-DOM sentence spotlight + persistent amber bookmark. Turn it off to restore classic highlighting. |
| **Restrained Micro-Motion** | On | Smooth color & disclosure transitions (`prefers-reduced-motion` aware) |
| **Cross-Device File Pill (`传文件`)** | On | Chunked file & compressed image upload button in the composer track bar |
| **3-Column Sidebar Nav Grid** | On | Compact 3-column grid for top sidebar navigation (desktop & mobile web) |
| **Interactive AI Question Cards** | On | Upgrades `[1] / [2]` text prompts into clickable selection panels |
| **Open Chat File Links with Default App** | Off | Opens local Markdown file links in chat via host OS default app (reveals folder for executables; `Ctrl`/`Alt` keeps Paseo viewer) |

---

## Media & Visualization Blocks · 内嵌媒体与图表

Agents on any connected host can embed local media inline using a fenced `fanframe-media` (or `dsh-media`) JSON block:

````markdown
```fanframe-media
{"path": "/absolute/path/to/preview.png", "title": "Preview image"}
```
````

Supported formats:
- **Images**: `.png`, `.jpg`, `.jpeg`, `.webp`, `.gif` (up to 24 MiB, click to zoom)
- **Audio**: `.wav`, `.mp3`, `.ogg`, `.m4a`, `.flac` (up to 32–48 MiB, custom sharp player)
- **Video**: `.mp4`, `.webm`, `.mov`, `.m4v` (up to 128 MiB, custom sharp player + fullscreen)
- **Documents**: `.pdf` (up to 32 MiB), `.txt`, `.md`, `.csv`, `.tsv`, `.json` (up to 2 MiB, expandable)

For interactive charts, agents can call the built-in `fanframe_visualize` tool and optionally place `[[fanframe-viz:<cardId>]]` inline in their reply.

---

## Data & Privacy · 数据与权限边界

- **Agent data** — FanFrame has no telemetry. Your selected agent provider receives the visualization instructions, tool results, submitted answers and attachments through Paseo.
- **Local storage**: Visual toggle states are stored in browser `localStorage`; compatible hosts make a separate copy of sent images in the Paseo uploads directory for chat history. Cross-device uploaded files are stored under `~/.paseo/plugin-data/paseo-fanframe/shared-files/` (plus legacy `shared-images/`, auto-pruned by age and count) and forwarded as image or native file attachments to the selected agent provider.
- **Host file access (workspace-scoped by default)**: Inline media previews and the optional "Open chat file links with default app" action share the same server-side `realpath` containment against the active conversation's workspace directory, plus any user-added per-host allowlist directories or the opt-in **"Allow all paths"** switch (off by default) under **Settings → Plugins → FanFrame**. Media previews stay bounded by an extension allowlist and per-type size limits, and default-app opening never executes executable/installer/script/shortcut files directly (revealing their containing folder instead).
- **Sandboxed visualizations**: All `fanframe_visualize` cards render inside `sandbox="allow-scripts"` iframes with `Content-Security-Policy: default-src 'none'`.

---

## Development · 开发

```bash
npm install
npm run typecheck
paseo plugin install /absolute/path/to/paseo-fanframe
paseo plugin reload paseo-fanframe
```

---

## License

[MIT](./LICENSE) © FanFrame contributors

## Optional inline-media adapters

FanFrame owns its visualization markers and renders mixed assistant replies in order. A host-scoped `paseo.rich-fence.v1` adapter can supply a component for a namespaced `*-media` fence. The adapter keeps its own RPC and file-access rules. A missing or unloaded adapter leaves the original fence readable as Markdown. No external plugin is required for FanFrame charts or native FanFrame media.

`npm test` checks sidebar layout and host cleanup in an isolated browser, reader settings, workspace statuses, standalone rendering, both transformer orders when the sibling Watch checkout (or `PASEO_WATCH_SOURCE`) is available, and clean store compilation. Set `KFL_CHROMIUM` to a local Chromium executable or run `npx playwright-core install chromium` once. On Windows the tests can also launch installed Chrome with a temporary profile. `npm run build` runs the clean store compilation check alone and needs no browser.
