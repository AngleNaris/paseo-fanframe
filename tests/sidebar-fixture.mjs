// Synthetic RN Web controls using the structure of left-sidebar.tsx (v0.21.2)
// and sidebar-nav-rows.tsx / sidebar-header-row.tsx (v0.20.2). No app data.
const icons = {
  search: '<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
  new: '<path d="M12 5v14M5 12h14"/>',
  menu: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M10 4v16"/>',
  history: '<path d="M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2"/>',
  close: '<path d="M6 6l12 12M6 18 18 6"/>',
};

function icon(name) {
  return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
}

function control(id, name, label, withText = false) {
  return `<div data-testid="${id}" role="button" tabindex="0" aria-label="${label}">${icon(name)}${withText ? `<span>${label}</span>` : ""}</div>`;
}

const search = ["sidebar-search", "search", "搜索"];
const create = ["sidebar-global-new-workspace", "new", "新建工作区"];
const history = ["sidebar-sessions", "history", "历史记录"];
const compact = args => `<div class="item"><div class="row">${control(...args, true)}</div></div>`;

export const topbar = `<div class="chrome">
  ${control("sidebar-toggle", "menu", "切换侧边栏")}<div class="spacer"></div>
  <div class="actions">${control(...search)}${control(...create)}</div>
</div>`;

export function menu({ mobile = false, plugins = false } = {}) {
  const first = mobile
    ? `<div class="first"><div>${compact(create)}</div>${control("sidebar-close", "close", "关闭")}</div>`
    : compact(create);
  const rows = plugins
    ? compact(["plugin-sidebar-a-recent", "history", "最近"]) + compact(["plugin-sidebar-b-find", "search", "检索"])
    : first + compact(history) + compact(search);
  return `<div data-testid="sidebar-nav-scroll"><div><div class="nav">${rows}
    <div class="widget"><button title="保留">自定义组件</button><button>更多</button></div>
  </div></div></div>`;
}

// Synthetic 0.21.5 header nav rows:
// - Plugin SidebarRow wraps SidebarHeaderRow in an outer single-child View (.srow).
// - SidebarHeaderRow -> PressRow renders an absolute-fill press layer beside the
//   pointer-events:none icon/label content View and optional trailing slot.
export function row0215(testID, label, trailing = "", { wrapped = true } = {}) {
  const headerRow = `<div class="hrow"><div class="hrow-row">
    <div class="hrow-press" role="button" tabindex="0" data-testid="${testID}" aria-label="${label}"></div>
    <div class="hrow-content">${icon("menu")}<div class="hrow-label">${label}</div></div>
    ${trailing}
  </div></div>`;
  return wrapped ? `<div class="srow">${headerRow}</div>` : headerRow;
}

export function menu0215(items = [
  ["plugin-sidebar-paseo-moonphase-moonphase", "月相仪", ""],
  ["plugin-sidebar-paseo-watch-watchtower", "观星台",
    '<div class="hrow-trailing"><div class="hrow-badge"><span>5</span></div></div>'],
], options = {}) {
  return `<div data-testid="sidebar-nav-scroll"><div><div class="hgroup">${
    items.map(item => row0215(...item, options)).join("")
  }</div></div></div>`;
}

// Synthetic 0.21.5 compact/mobile PhoneListTopView -> PhonePluginsGroup:
// sidebar-nav-scroll is absent; plugin rows live directly inside [data-testid="sidebar-plugins"]
// with SidebarHeaderRow(variant="inline") (0 horizontal padding, 36px touch height) inside
// PhonePluginsGroup's 8px-padded wrapper.
export function phonePlugins0215(items = [
  ["plugin-sidebar-paseo-moonphase-moonphase", "月相仪", ""],
  ["plugin-sidebar-paseo-watch-watchtower", "观星台",
    '<div class="hrow-trailing" tabindex="0"><div class="hrow-badge"><span>5</span></div></div>'],
], { collapsed = false } = {}) {
  const rows = items.map(([id, label, trailing = ""]) =>
    `<div class="srow"><div class="hrow-inline"><div class="hrow-row hrow-row-touch">
      <div class="hrow-press" role="button" tabindex="0" data-testid="${id}" aria-label="${label}"></div>
      <div class="hrow-content hrow-content-touch">${icon("menu")}<div class="hrow-label">${label}</div></div>
      ${trailing}
    </div></div></div>`).join("");
  const body = collapsed ? "" : `<div class="pbody"><div class="prows" data-testid="sidebar-plugins">${rows}</div></div>`;
  return `<div class="phone-top">
    <div class="phone-logo-bar"><div class="phone-logo" data-testid="sidebar-phone-logo">Paseo</div></div>
    <div class="pgroup">
      <div class="phead"><div class="hrow-press" role="button" tabindex="0" data-testid="sidebar-plugins-header" aria-label="插件"></div><div class="phead-title">插件 ▾</div></div>
      ${body}
    </div>
  </div>`;
}

// PhoneListTopView and FloatingBar landmarks from the 0.21.5 compact shell.
export function phoneControls() {
  return `<div data-testid="compact-shell"><div data-testid="leading-region-slot">
    <div style="padding-top:8px"><div style="display:flex;justify-content:space-between">
      <div data-testid="sidebar-phone-logo">Paseo</div>
      <div class="capsule" data-testid="sidebar-phone-top-capsule">
        <div>${control("sidebar-hosts-trigger", "menu", "Hosts")}</div>
        ${control("sidebar-close", "close", "关闭")}
      </div>
    </div></div>
    <div style="padding:4px 8px"><div><button data-testid="sidebar-usage" style="min-height:44px">5h / wk</button></div></div>
    <div data-testid="sidebar-floating-bar">
      <div style="opacity:.7"><div data-testid="sidebar-floating-bar-scrim"><svg width="100%" height="108">
        <defs><linearGradient id="fade"><stop offset="1" stop-opacity="0"/></linearGradient></defs>
      </svg></div></div>
      <div class="actions">
        <div><div class="capsule">${control(...search)}${control("sidebar-settings", "menu", "设置")}${control("sidebar-more", "history", "更多")}</div></div>
        <div class="spacer"></div><div style="display:contents">${control(...create)}</div>
      </div>
    </div>
    <style>
      .capsule { display:flex; align-items:center; height:48px; padding:0 3px; border:1px solid grey; background:#333 }
      .capsule [role=button] { width:40px; height:40px }
      [data-testid=sidebar-floating-bar] .actions { margin:0; padding:0 16px }
      [data-testid=sidebar-floating-bar] [data-testid=sidebar-global-new-workspace] { width:48px; height:48px; background:purple }
    </style>
  </div></div>`;
}

export function fixture(header) {
  return `<!doctype html><html lang="zh-CN" class="dark"><meta charset="utf-8">
    <style>
      * { box-sizing: border-box }
      body { margin: 0; background: #1c1e23; color: #d6ccbc; font: 13px/20px "Segoe UI","Microsoft YaHei",sans-serif }
      #root { background: #202228; overflow: hidden; width: 320px; border-right: 1px solid #353a44 }
      [role=button], .actions, .chrome, .row, .first, .project, .widget { display: flex; flex-direction: row; align-items: center }
      [role=button] { justify-content: center; color: #bebbb5; cursor: pointer }
      .chrome { height: 36px; border-bottom: 1px solid transparent; padding: 0 20px 0 11px; overflow: hidden }
      .chrome [role=button] { width: 26px; height: 26px; flex-shrink: 0 }
      .spacer, .first > div:first-child { flex: 1 }
      .actions { gap: 2px; margin-right: -11px }
      .nav { display: flex; flex-direction: column; gap: 2px; padding: 4px 0 }
      .item { padding: 0 8px }
      .row { min-height: 32px }
      .row [role=button] { gap: 8px; flex: 1; justify-content: flex-start; padding: 4px 8px }
      .widget { padding: 4px 12px; justify-content: space-between }
      button { color: #9c9993; background: transparent; font: inherit; border: 0 }
      .project { height: 28px; padding: 0 16px; gap: 8px; font-weight: 600; color: #a6bdd7 }
      .project b { text-align: center; font: 600 11px/16px "Segoe UI"; width: 16px; background: #344357 }
      .workspace { margin: 0 8px; padding: 4px 12px 4px 32px; height: 28px }
      .selected { background: #333845 }
      section { padding: 8px 0 14px; border-top: 1px solid #353a44 }
      .hgroup { display: flex; flex-direction: column; gap: 2px; padding-bottom: 6px }
      .srow { display: flex; flex-direction: column }
      .hrow { padding: 0 8px }
      .hrow-row { position: relative; display: flex; flex-direction: row; align-items: center; min-height: 28px }
      .hrow-press { position: absolute; top: 0; left: 0; right: 0; bottom: 0 }
      .hrow-content { flex: 1; min-width: 0; display: flex; flex-direction: row; align-items: center;
        gap: 8px; min-height: 28px; padding: 4px 8px; pointer-events: none }
      .hrow-label { flex-shrink: 1; white-space: nowrap }
      /* RN Web View paints the interactive trailing slot above the absolute press layer. */
      .hrow-trailing { position: relative; z-index: 0; display: flex; align-items: center; gap: 4px; padding-right: 8px }
      .hrow-badge { min-width: 18px; height: 18px; display: flex; align-items: center; justify-content: center;
        background: #8b7ce0; color: #101216; font: 600 11px/16px "Segoe UI"; padding: 0 5px }
      .phone-logo-bar { height: 48px; display: flex; align-items: center; padding: 8px 16px 0 }
      .phone-logo { font: 700 18px/22px "Segoe UI",sans-serif; letter-spacing: -.02em; color: #d6ccbc }
      .pgroup { padding: 0 8px }
      .phead { position: relative; height: 34px; display: flex; align-items: center; padding: 0 8px; color: #9c9993; font-size: 12px }
      .pbody { padding-bottom: 6px }
      .prows { display: flex; flex-direction: column; row-gap: 2px; padding-bottom: 2px }
      .hrow-inline { width: 100%; display: flex; flex-direction: column; justify-content: center }
      .hrow-row-touch, .hrow-content-touch { min-height: 36px }
    </style><body><div id="root">${header}
      <section><div class="project"><b>F</b>paseo-fanframe</div>
        <div class="workspace selected">侧栏布局回归</div>
        <div class="workspace">正文阅读试点</div>
      </section></div></body></html>`;
}
