import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { compileFunction } from "node:vm";
import { build } from "esbuild";
import { isValidElement } from "react";
import * as jsx from "react/jsx-runtime";

const now = Date.parse("2026-01-01T12:00:00Z");
const ago = minutes => new Date(now - minutes * 60_000).toISOString();
const identity = value => value;
const noop = () => {};

// Exercise the real sidebar with synchronous host hooks. Expose private components only in memory.
const source = fileURLToPath(new URL("../client/sidebar-status-projects.tsx", import.meta.url));
const bundle = await build({
  stdin: {
    contents: readFileSync(source, "utf8") + `
      export { getStatusPresentation, isWorkspaceInRecentStaging, StatusBucketSection,
        RecentActiveSection, WorkspaceActionsModal, RunningStatusRing };`,
    resolveDir: dirname(source), loader: "tsx",
  },
  bundle: true, write: false, jsx: "automatic", platform: "node", format: "cjs",
  external: ["react", "react-native", "@getpaseo/plugin"],
});
const loadSidebar = compileFunction(bundle.outputFiles[0].text, ["module", "require", "Date"], {
  filename: source,
});

function workspace(indicator, key = "w", extra = {}) {
  return {
    indicator, ref: { key, hostId: "host" }, hostId: "host", name: key, title: null,
    project: { key: "p" }, projectId: "p", projectDisplayName: "Project", labels: [],
    lastPromptAt: null, statusEnteredAt: ago(90), createdAt: ago(120),
    pinnedAt: null, archivingAt: null, indicatorLabel: null, ...extra,
  };
}

function sidebar(workspaces, dark = true, locale = "en") {
  const theme = { colors: {
    surface0: dark ? "#111111" : "#ffffff", foregroundMuted: "#808080",
    statusWarning: "orange", statusDanger: "red", statusSuccess: "green",
  } };
  const view = { theme, active: { workspace: null }, layout: { compact: false } };
  const host = {
    defineTranslations: identity, useHosts: () => [], useSettings: () => ({}), usePaseo: noop,
    useTranslation: ({ resources }) => ({
      t(key) {
        const value = key.split(".").reduce((obj, field) => obj?.[field], resources[locale]);
        assert.equal(typeof value, "string", "Missing translation: " + key);
        return value;
      },
    }),
    useWorkspace(ref, select = identity) {
      const ws = workspaces.find(item => item.ref.key === ref.key);
      return ws ? select(ws) : null;
    },
    useWorkspaces({ where, orderBy, groupBy }) {
      const groups = new Map();
      for (const ws of workspaces.filter(where).sort(orderBy)) {
        for (const group of groupBy(ws)) {
          if (!groups.has(group.key)) groups.set(group.key, { ...group, items: [] });
          groups.get(group.key).items.push(ws.ref);
        }
      }
      return [...groups.values()];
    },
  };
  const modules = {
    "@getpaseo/plugin": { defineSettings: identity },
    "@getpaseo/plugin/client": host,
    "@getpaseo/plugin/client/ui": {
      Icon: "Icon", ScrollView: "ScrollView", TextInput: "TextInput", useToast: noop,
      Modal: Object.assign(({ open, children }) => open ? children : null, { Content: "Content" }),
    },
    react: {
      memo: identity, useCallback: identity, useEffect: noop, useMemo: fn => fn(),
      useRef: current => ({ current }),
      useState: init => [typeof init === "function" ? init() : init, noop],
    },
    "react/jsx-runtime": jsx,
    "react-native": { View: "View", Pressable: "Pressable", Text: "Text", Platform: { OS: "web" } },
  };
  const mod = { exports: {} };
  loadSidebar(mod, name => {
    assert.ok(Object.hasOwn(modules, name), "Unexpected host import: " + name);
    return modules[name];
  }, class extends Date { static now() { return now; } });
  const api = mod.exports;

  // Keep the animation as a leaf so rendering never starts a timer or a native driver.
  function find(node, type) {
    if (Array.isArray(node)) return node.flatMap(child => find(child, type));
    if (!isValidElement(node)) return [];
    const matches = node.type === type ? [node.props] : [];
    if (node.type === api.RunningStatusRing) return matches;
    const children = typeof node.type === "function" ? node.type(node.props) : node.props.children;
    return matches.concat(find(children, type));
  }
  const render = () => api.StatusByProjectSidebarView(view);
  const rows = tree => find(tree, "View").filter(p => p.testID?.startsWith("sidebar-workspace-row-"));
  const buckets = () => find(render(), api.StatusBucketSection);
  const recent = () => find(render(), api.RecentActiveSection).flatMap(p => rows(api.RecentActiveSection(p)));
  const modal = ws => api.WorkspaceActionsModal({
    target: { ref: ws.ref, visibleKeys: [ws.ref.key] }, open: true, view, hostLabelById: new Map(),
  });
  return { ...api, render, find, rows, buckets, recent, modal, theme };
}

const states = [
  ["needs_input", "CircleAlert", "orange", "Needs input", "等待输入"],
  ["failed", "CircleX", "red", "Failed", "失败"],
  ["attention", "CircleCheck", "green", "Ready to review", "待查看"],
  ["running", "CircleDot", null, "Working", "运行中"],
  ["waiting", "CircleDashed", null, "Waiting", "等待中"],
  ["done", "CircleCheck", "#808080", "Done", "已完成"],
];
const unknowns = ["unknown", "future_state", null, undefined, "__proto__", "__fanframe_recent__", 42, {}, Symbol("future")];

function assertRow(ui, row, { status, icon, color, pinned, loading }) {
  assert.ok(row, "Workspace must be visible");
  const rings = ui.find(row.children, ui.RunningStatusRing);
  const icons = ui.find(row.children, "Icon");
  const styles = ui.find(row.children, "View").map(p => p.style);
  if (loading || status === "running") {
    assert.equal(rings.length, 1);
    assert.equal(rings[0].color, color);
    assert.equal(icons.length, 0);
    return;
  }
  assert.equal(rings.length, 0);
  if (status === "waiting" || status === "unknown" || (!pinned && ["needs_input", "failed"].includes(status))) {
    assert.ok(icons.some(i => i.name === icon && i.color === color));
  } else if (pinned && status === "done") {
    assert.equal(icons.length, 0);
    assert.ok(!styles.some(s => s.width === 8));
  } else {
    assert.ok(styles.some(s => s.backgroundColor === color && s.width === (pinned ? 8 : 6)));
  }
}

for (const dark of [true, false]) {
  const mode = dark ? "dark" : "light";
  const blue = dark ? "#5caaf6" : "#2563eb";
  for (const [status, icon, fixedColor, en, zh] of states) {
    test(`${mode} / ${status}: presentation, project, pinned, recent, archive and translations`, () => {
      const color = fixedColor ?? blue;
      const ws = workspace(status);
      const pin = workspace(status, "pinned", { pinnedAt: ago(10) });
      for (const [locale, label] of [["en", en], ["zh-CN", zh]]) {
        const ui = sidebar([ws, pin], dark, locale);
        assert.deepEqual(ui.getStatusPresentation(status, ui.theme, dark), { icon, color });
        const groups = ui.buckets();
        assert.deepEqual(groups.map(g => g.data.bucket), status === "running" ? [] : [status]);
        if (groups.length) {
          const section = ui.StatusBucketSection(groups[0]);
          assert.ok(ui.find(section, "Pressable").some(p => p.accessibilityLabel === label));
          assert.ok(ui.find(section, "Icon").some(i => i.name === icon && i.color === color && i.size === 14));
        }
        assert.ok(ui.find(ui.modal(ws), "Text").some(p => p.children === "Project · " + label));
        const rows = ui.rows(ui.render());
        for (const item of [ws, pin]) {
          const row = rows.find(r => r.testID === "sidebar-workspace-row-" + item.ref.key);
          assertRow(ui, row, { status, icon, color, pinned: item === pin });
        }
        assert.equal(ui.recent().length, status === "running" ? 2 : 0);
      }
      ws.statusEnteredAt = ago(1);
      const ui = sidebar([ws, pin], dark);
      const recent = ui.recent();
      assert.equal(recent.length, status === "running" ? 2 : 1);
      for (const row of recent) assertRow(ui, row, { status, icon, color });
      ws.archivingAt = pin.archivingAt = ago(1);
      const archiving = ui.rows(ui.render());
      assert.equal(archiving.length, 3);
      for (const row of archiving) {
        assertRow(ui, row, { loading: true, color: blue });
        assert.ok(ui.find(row.children, "Text").some(p => p.children === "Archiving..."));
      }
    });
  }

  test(mode + " / future or missing statuses stay visible in Other, including pinned and recent", () => {
    const gray = dark ? "#9ca3af" : "#6b7280";
    const items = unknowns.map((value, i) => workspace(value, "other-" + i, { statusEnteredAt: ago(10) }));
    const pins = unknowns.map((value, i) => workspace(value, "pin-" + i, { pinnedAt: ago(1) }));
    const ui = sidebar([...items, ...pins, workspace("done", "done")], dark, "zh-CN");
    const groups = ui.buckets();
    assert.deepEqual(groups.map(g => g.data.bucket), ["done", "unknown"]);
    assert.deepEqual(groups[0].data.projects[0].items.map(ref => ref.key), ["done"]);
    const other = ui.StatusBucketSection(groups[1]);
    assert.ok(ui.find(other, "Pressable").some(p => p.accessibilityLabel === "其他状态"));
    assert.ok(ui.find(other, "Icon").some(i => i.name === "CircleHelp" && i.color === gray && i.size === 14));
    assert.equal(ui.rows(other).length, items.length);
    assert.equal(ui.recent().length, items.length);
    const rows = ui.rows(ui.render());
    for (const item of [...items, ...pins]) {
      assert.deepEqual(ui.getStatusPresentation(item.indicator, ui.theme, dark), { icon: "CircleHelp", color: gray });
      const visible = rows.filter(r => r.testID === "sidebar-workspace-row-" + item.ref.key);
      assert.equal(visible.length, item.pinnedAt ? 1 : 2);
      for (const row of visible) assertRow(ui, row, { status: "unknown", icon: "CircleHelp", color: gray });
      assert.ok(ui.find(ui.modal(item), "Text").some(p => p.children === "Project · 其他状态"));
      item.archivingAt = ago(1);
    }
    const archiving = ui.rows(ui.render()).filter(r => r.testID !== "sidebar-workspace-row-done");
    assert.equal(archiving.length, 3 * items.length);
    for (const row of archiving) assertRow(ui, row, { loading: true, color: blue });
  });
}

test("group order includes Waiting and Other, with no separate Working group", () => {
  const items = ["future", "done", "waiting", "running", "attention", "failed", "needs_input"]
    .map(value => workspace(value, value));
  const ui = sidebar(items);
  const groups = ui.buckets();
  assert.deepEqual(groups.map(g => g.data.bucket), ["needs_input", "failed", "attention", "waiting", "done", "unknown"]);
  assert.deepEqual(ui.recent().map(row => row.testID), ["sidebar-workspace-row-running"]);
  assert.equal(ui.rows(ui.render()).length, items.length);
  const other = groups.at(-1);
  for (const value of unknowns) {
    let toggled;
    const section = ui.StatusBucketSection({
      ...other, data: { ...other.data, bucket: value }, onToggleBucket: key => { toggled = key; },
    });
    const header = ui.find(section, "Pressable").find(p => p.accessibilityLabel === "Other statuses");
    assert.ok(header);
    header.onPress();
    assert.equal(toggled, "unknown");
  }
  items[0].indicatorLabel = "   ";
  assert.ok(ui.find(ui.modal(items[0]), "Text").some(p => p.children === "Project · Other statuses"));
  items[0].indicatorLabel = "Host status";
  assert.ok(ui.find(ui.modal(items[0]), "Text").some(p => p.children === "Project · Host status"));
});

test("waiting stays grouped inside, at and outside the recent activity boundary", () => {
  const ws = workspace("waiting");
  const ui = sidebar([ws]);
  for (const minutes of [5, 60, 61]) {
    ws.statusEnteredAt = ago(minutes);
    assert.equal(ui.recent().length, minutes <= 60 ? 1 : 0);
    assert.deepEqual(ui.buckets().map(g => g.data.bucket), ["waiting"]);
    assert.equal(ui.isWorkspaceInRecentStaging(ws, now, 0), false);
  }
  ws.lastPromptAt = ago(2);
  assert.equal(ui.recent().length, 1);
  ws.lastPromptAt = ws.statusEnteredAt = ws.createdAt = null;
  assert.equal(ui.recent().length, 0);
  assert.equal(ui.rows(ui.render()).length, 1);
});

test("running → waiting → done updates the same row without a stale spinner or a lost workspace", () => {
  const ws = workspace("running");
  const ui = sidebar([ws]);
  assert.equal(ui.isWorkspaceInRecentStaging(ws, now, 0), true);
  assert.equal(ui.buckets().length, 0);
  assert.equal(ui.recent().length, 1);
  assertRow(ui, ui.recent()[0], { status: "running", color: "#5caaf6" });

  for (const [status, icon, color] of [["waiting", "CircleDashed", "#5caaf6"], ["done", "CircleCheck", "#808080"]]) {
    ws.indicator = status;
    ws.statusEnteredAt = ago(0);
    assert.deepEqual(ui.buckets().map(g => g.data.bucket), [status]);
    const rows = ui.rows(ui.render());
    assert.equal(rows.length, 2);
    for (const row of rows) {
      assert.equal(row.testID, "sidebar-workspace-row-w");
      assertRow(ui, row, { status, icon, color });
    }
    ws.statusEnteredAt = ago(61);
    assert.equal(ui.recent().length, 0);
    assert.equal(ui.rows(ui.render()).length, 1);
  }
});
