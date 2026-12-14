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
    </style><body><div id="root">${header}
      <section><div class="project"><b>F</b>paseo-fanframe</div>
        <div class="workspace selected">侧栏布局回归</div>
        <div class="workspace">正文阅读试点</div>
      </section></div></body></html>`;
}
