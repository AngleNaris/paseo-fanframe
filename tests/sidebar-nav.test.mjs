import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { build, stop } from "esbuild";
import { chromium } from "playwright-core";
import { fixture, menu, topbar } from "./sidebar-fixture.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const shots = process.env.FANFRAME_REVIEW_SHOTS === "1" && join(root, "docs/review-shots/topbar-021-fix");
const oldCommit = "e6f4c68";
const entry = "https://fanframe.invalid";
const style = 'style[data-paseo-fanframe="true"]';
const grid = '[data-ff-sidebar-nav-grid="true"]';
let server, browser, source;

async function bundle(commit) {
  const result = await build({
    absWorkingDir: root, entryPoints: ["client/web.ts"], bundle: true, write: false,
    platform: "browser", format: "iife", globalName: "FF",
    plugins: [{ name: "isolated-web", setup(b) {
      b.onResolve({ filter: /^react-native$/ }, () => ({ path: "rn", namespace: "fixture" }));
      b.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({ contents: 'export const Platform={OS:"web"}' }));
      if (commit) b.onLoad({ filter: /[\\/]client[\\/]web\.ts$/ }, () => ({
        contents: execFileSync("git", ["show", commit + ":client/web.ts"], { cwd: root, encoding: "utf8" }),
        resolveDir: join(root, "client"), loader: "ts",
      }));
    } }],
  });
  return result.outputFiles[0].text;
}

before(async () => {
  source = await bundle();
  // launchServer exposes the owned browser PID and an ephemeral, loopback-only endpoint.
  const chrome = join(process.env.ProgramFiles ?? "", "Google/Chrome/Application/chrome.exe");
  const executablePath = process.env.KFL_CHROMIUM ||
    (!existsSync(chromium.executablePath()) && existsSync(chrome) ? chrome : undefined);
  server = await chromium.launchServer({ headless: true, host: "127.0.0.1", port: 0, executablePath });
  const child = server.process();
  console.log(JSON.stringify({ purpose: "offline FanFrame sidebar tests", started: new Date(),
    pid: child.pid, port: new URL(server.wsEndpoint()).port, command: child.spawnargs.join(" ") }));
  browser = await chromium.connect(server.wsEndpoint());
  if (shots) mkdirSync(shots, { recursive: true });
});

after(async () => {
  stop();
  if (!server) return;
  const child = server.process();
  const port = Number(new URL(server.wsEndpoint()).port);
  try { await browser?.close(); } finally { await server.close(); }
  assert.ok(child.exitCode !== null || child.signalCode !== null);
  await new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(port, "127.0.0.1", () => probe.close(resolve));
  });
  console.log("Browser exited", child.pid, "released", port);
});

async function open(t, header, path = "/", code = source) {
  const page = await browser.newPage({ viewport: { width: 360, height: 460 }, deviceScaleFactor: 3,
    offline: true, serviceWorkers: "block", colorScheme: "dark", reducedMotion: "reduce" });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  page.setDefaultTimeout(4500);
  await page.route("**/*", route => route.request().url() === entry + path
    ? route.fulfill({ contentType: "text/html; charset=utf-8", body: fixture(header) })
    : route.abort());
  await page.goto(entry + path);
  await page.addScriptTag({ content: code });
  return page;
}

async function measure(page, parent) {
  return page.locator(parent).evaluate(el => {
    const rect = node => {
      const { x, y, width, height } = node.getBoundingClientRect();
      return { x, y, width, height };
    };
    const button = id => rect(el.querySelector('[data-testid="' + id + '"]'));
    return { box: rect(el), search: button("sidebar-search"), create: button("sidebar-global-new-workspace") };
  });
}

function assertHorizontal({ box, search, create }, size) {
  assert.equal(search.y, create.y);
  assert.ok(search.x + search.width <= create.x || create.x + create.width <= search.x);
  for (const button of [search, create]) {
    assert.equal(button.height, size);
    assert.ok(button.width >= size);
    assert.ok(button.y >= box.y && button.y + button.height <= box.y + box.height);
    assert.ok(button.x >= box.x && button.x + button.width <= box.x + box.width);
  }
}

async function capture(page, name) {
  if (shots) await page.locator("#root").screenshot({ path: join(shots, name + ".png"), animations: "disabled" });
}

async function assertClean(page) {
  assert.equal(await page.locator(style + ", html[data-fanframe-mode]").count(), 0);
  assert.equal(await page.evaluate(() => document.body.innerHTML.includes("data-ff-sidebar-nav-")), false);
}

test("0.21 standalone search and new workspace stay in the native 36px bar, including during remount", async t => {
  const page = await open(t, topbar);
  const native = await measure(page, ".chrome");
  await page.evaluate(() => {
    // Simulate stale markers and a stylesheet left by a superseded plugin.
    document.querySelector(".actions").setAttribute("data-ff-sidebar-nav-grid", "true");
    document.querySelector(".actions > div").setAttribute("data-ff-sidebar-nav-custom", "true");
    document.head.insertAdjacentHTML("beforeend", '<style data-paseo-fanframe="true"></style>');
    window.remove = FF.installFanframeWeb();
  });
  assert.equal(await page.locator(style).count(), 1);
  const result = await measure(page, ".chrome");
  assert.deepEqual(result, native);
  assert.equal(result.box.height, 36);
  assertHorizontal(result, 26);
  assert.equal(await page.locator(".actions").evaluate(el => el.offsetHeight), 26);
  assert.equal(await page.locator("#root").evaluate(el => el.innerHTML.includes("data-ff-sidebar-nav-")), false);
  await capture(page, "after");
  await page.evaluate(() => {
    window.plus = document.querySelector(".actions").lastElementChild;
    plus.remove();
  });
  assert.equal(await page.locator(grid).count(), 0);
  await page.evaluate(() => document.querySelector(".actions").append(plus));
  assert.deepEqual(await measure(page, ".chrome"), native);
  await page.evaluate(() => { FF.updateFanframePrefs({ sidebarNavGrid: false }); FF.updateFanframePrefs({ sidebarNavGrid: true }); });
  assert.deepEqual(await measure(page, ".chrome"), native);
  await page.evaluate(() => window.remove());
  await assertClean(page);
});

test("0.20 labeled rows share a 28px grid row, keep custom widgets intact and release detached nodes", async t => {
  const page = await open(t, menu());
  await page.evaluate(() => { window.remove = FF.installFanframeWeb(); });
  assert.equal(await page.locator(grid).count(), 1);
  assert.equal(await page.locator('[data-ff-sidebar-nav-cell="true"]').count(), 3);
  assertHorizontal(await measure(page, ".nav"), 28);
  assert.equal(await page.locator(".widget[data-ff-sidebar-nav-custom] button[data-ff-sidebar-nav-btn]").count(), 0);
  assert.equal(await page.locator(".widget[data-ff-sidebar-nav-custom]").count(), 1);
  await capture(page, "legacy-020");
  await page.evaluate(() => {
    for (const id of ["sidebar-global-new-workspace", "sidebar-search"]) {
      document.querySelector('[data-testid="' + id + '"]').insertAdjacentHTML("afterend", '<div class="shortcut">Ctrl K</div>');
    }
  });
  assert.equal(await page.locator(".shortcut:visible").count(), 0);
  assertHorizontal(await measure(page, ".nav"), 28);
  await page.evaluate(() => {
    window.menuNode = document.querySelector('[data-testid="sidebar-nav-scroll"]');
    window.menuNode.remove();
  });
  assert.equal(await page.evaluate(() => menuNode.innerHTML.includes("data-ff-sidebar-nav-")), false);
  assert.equal(await page.evaluate(() => menuNode.querySelector("[role=button]").hasAttribute("title")), false);
  await page.evaluate(() => {
    document.querySelector("#root").prepend(menuNode);
    FF.updateFanframePrefs({ sidebarNavGrid: false });
  });
  assert.equal(await page.locator(grid).count(), 0);
  assert.equal(await page.locator(".widget button").first().getAttribute("title"), "保留");
  await page.evaluate(() => FF.updateFanframePrefs({ sidebarNavGrid: true }));
  assertHorizontal(await measure(page, ".nav"), 28);
  await page.evaluate(() => window.remove());
  await assertClean(page);
});

test("a mobile close row, plugin menu and independent topbar never share a grid", async t => {
  const page = await open(t, topbar + menu({ mobile: true }) + menu({ plugins: true }));
  await page.evaluate(() => { window.remove = FF.installFanframeWeb(); });
  assert.equal(await page.locator(".nav" + grid).count(), 2);
  assert.equal(await page.locator('.first[data-ff-sidebar-nav-full="true"]').count(), 1);
  assert.equal(await page.locator('.chrome [data-ff-sidebar-nav-custom], .chrome ' + grid).count(), 0);
  assertHorizontal(await measure(page, ".chrome"), 26);
  await page.evaluate(() => {
    document.querySelectorAll(".nav")[0].parentElement.parentElement.removeAttribute("data-testid");
  });
  assert.equal(await page.locator(grid).count(), 1);
  assert.equal(await page.locator(".first[data-ff-sidebar-nav-full]").count(), 0);
  await page.evaluate(() => window.remove());
  await assertClean(page);
});

test("a single labeled button stays inside its own menu even beside an icon-only titlebar", async t => {
  const page = await open(t, topbar + menu());
  await page.evaluate(() => {
    const nav = document.querySelector(".nav");
    nav.querySelectorAll(".item").forEach((item, i) => { if (i < 2) item.remove(); });
    const control = nav.querySelector("[role=button]");
    const button = document.createElement("button");
    button.dataset.testid = control.dataset.testid;
    button.innerHTML = control.innerHTML;
    control.replaceWith(button);
    window.remove = FF.installFanframeWeb();
  });
  assert.equal(await page.locator(".nav" + grid).count(), 1);
  assert.equal(await page.locator("button[data-ff-sidebar-nav-btn]").count(), 1);
  assertHorizontal(await measure(page, ".chrome"), 26);
  await page.evaluate(() => window.remove());
  await assertClean(page);
});

test("two independently evaluated hosts follow the current route and release only their own registration", async t => {
  const page = await open(t, topbar + menu(), "/h/A/workspace/one");
  await page.evaluate(() => {
    window.A = FF;
    window.releaseA = A.installFanframeWeb({ invoke: async () => ({ ok: true }), loadServerId: async () => "A" });
  });
  await page.addScriptTag({ content: source });
  await page.evaluate(() => {
    window.releaseB = FF.installFanframeWeb({ invoke: async () => ({ ok: true }), loadServerId: async () => "B" });
    if (FF === A) throw new Error("Expected distinct bundles");
  });
  assert.equal(await page.evaluate(() => window.__paseoFanframeWeb.openFileInvokers.size), 2);
  assert.equal(await page.locator(style).count(), 1);
  assert.equal(await page.locator(grid).count(), 1);
  await page.evaluate(() => {
    history.pushState({}, "", "/settings/plugins");
    releaseA();
    releaseA();
    FF.updateFanframePrefs({ xhighlightTrial: true });
  });
  await assertClean(page);
  assert.deepEqual(await page.evaluate(() => {
    const shared = window.__paseoFanframeWeb;
    return [shared.refCount, ...Array.from(shared.openFileInvokers.values(), h => h.serverId)];
  }), [1, "B"]);
  await page.evaluate(() => history.pushState({}, "", "/h/B/agent/two"));
  assert.equal(await page.locator(style).count(), 1);
  assert.equal(await page.locator(grid).count(), 1);
  await page.evaluate(() => history.replaceState({}, "", "/settings/hosts/A/plugins"));
  await assertClean(page);
  await page.evaluate(() => history.replaceState({}, "", "/#/h/B/agent/three"));
  assert.equal(await page.locator(style).count(), 1);
  await page.evaluate(() => history.replaceState({}, "", "/new?dir=project&serverId=A"));
  await assertClean(page);
  await page.evaluate(() => history.replaceState({}, "", "/h/B"));
  assert.equal(await page.locator(style).count(), 1);
  await page.evaluate(() => {
    releaseB();
    FF.syncFanframeThemeMode({ colors: { surface0: "#fff" } });
    FF.updateFanframePrefs({ sidebarNavGrid: true });
    history.pushState({}, "", "/h/B");
  });
  await assertClean(page);
  assert.equal(await page.evaluate(() => window.__paseoFanframeWeb), undefined);
});

test("an offline lookup retries on reconnect and duplicate installations release independently", async t => {
  const page = await open(t, menu(), "/h/A%20B");
  await page.evaluate(() => {
    window.lookups = 0;
    window.release = FF.installFanframeWeb({
      invoke: async () => ({ ok: true }),
      loadServerId: async () => {
        if (++window.lookups === 1) throw new Error("offline");
        return "A B";
      },
    });
  });
  await assertClean(page);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  assert.equal(await page.locator(grid).count(), 1);
  await page.evaluate(() => {
    window.second = FF.installFanframeWeb({ invoke: async () => ({ ok: true }), loadServerId: async () => "A B" });
  });
  await page.evaluate(() => { release(); window.dispatchEvent(new Event("focus")); });
  assert.equal(await page.evaluate(() => window.lookups), 2);
  assert.equal(await page.locator(style).count(), 1);
  await page.evaluate(() => second());
  await assertClean(page);
});

test("xHighLight is opt-in, applies v2.4 tuning switches and releases its chat controller on disable", async t => {
  const page = await open(t, topbar + '<div data-testid="agent-chat-scroll"><div data-testid="assistant-message">' +
    '<div class="enrm-text"><h2>章节导引</h2><p style="font-size:17px">核心原则：夜车在《明日》开出前停靠了 20 分钟；乘客仍在核对时刻表，等待发车铃响。首先，站台尽头的钟慢了 3 分钟。</p></div></div></div>');
  await page.evaluate(() => { window.release = FF.installFanframeWeb(); });
  assert.equal(await page.locator("[data-xhl-theme]").count(), 0);
  await page.evaluate(() => FF.updateFanframePrefs({ xhighlightTrial: true }));
  await page.waitForSelector('[data-xhl-theme][data-xhl-voice="kaiti"][data-xhl-scale="balanced"][data-xhl-hierarchy][data-xhl-dividers][data-xhl-lamp] [data-xhl-block]');
  assert.equal(await page.evaluate(() => {
    const scroll = document.querySelector('[data-testid="agent-chat-scroll"]');
    scroll.focus();
    const cs = getComputedStyle(scroll);
    return cs.outlineStyle === "none" || cs.outlineWidth === "0px";
  }), true);
  assert.equal(await page.evaluate(() => !!CSS.highlights.get("xhl-anchor")?.size), true);
  await page.evaluate(() => FF.updateFanframePrefs({
    xhighlightPreset: "adaptive",
    xhighlightAnchors: false,
    xhighlightVoice: "sans",
    xhighlightScale: "compact",
    xhighlightBlockHierarchy: false,
    xhighlightDividers: false,
    xhighlightLamp: false,
  }));
  await page.waitForSelector('[data-xhl-theme][data-xhl-voice="sans"][data-xhl-scale="compact"]:not([data-xhl-hierarchy]):not([data-xhl-dividers]):not([data-xhl-lamp])');
  assert.equal(await page.evaluate(() => !CSS.highlights.get("xhl-anchor")?.size), true);
  assert.equal(await page.evaluate(() => document.querySelector('[data-testid="agent-chat-scroll"]').hasAttribute("tabindex")), false);
  await page.evaluate(() => FF.updateFanframePrefs({ proseLayering: false }));
  assert.equal(await page.locator("[data-xhl-theme],[data-xhl-styles],[data-xhl-block]").count(), 0);
  await page.evaluate(() => FF.updateFanframePrefs({ proseLayering: true }));
  await page.waitForSelector("[data-xhl-theme] [data-xhl-block]");
  await page.evaluate(() => FF.updateFanframePrefs({ xhighlightTrial: false }));
  assert.equal(await page.locator("[data-xhl-theme],[data-xhl-styles],[data-xhl-block]").count(), 0);
  assert.equal(await page.evaluate(() => document.querySelector('[data-testid="agent-chat-scroll"]').hasAttribute("style")), false);
  assert.equal(await page.evaluate(() => CSS.highlights.has("paseo-fanframe-bracket")), true);
  await page.evaluate(() => release());
  await assertClean(page);
});

test("older host registrations can leave first without leaking or consuming a new owner's reference", async t => {
  const page = await open(t, menu(), "/h/A");
  await page.evaluate(() => {
    const old = new Map(["A", "B"].map(id => [id, { serverId: id, resolveServerId: null }]));
    window.__paseoFanframeWeb = { version: 9, refCount: 2, openFileInvokers: old, teardown() {} };
    window.release = FF.installFanframeWeb({ invoke: async () => ({ ok: true }), loadServerId: async () => "C" });
  });
  assert.equal(await page.locator(grid).count(), 1);
  await page.evaluate(() => {
    window.__paseoFanframeWeb.openFileInvokers.delete("A");
    window.__paseoFanframeWeb.openFileInvokers.delete("B");
  });
  await assertClean(page);
  await page.evaluate(() => history.replaceState({}, "", "/h/C"));
  assert.equal(await page.locator(grid).count(), 1);
  await page.evaluate(() => release());
  await assertClean(page);
  assert.equal(await page.evaluate(() => window.__paseoFanframeWeb), undefined);
});

test("upgrade ignores unreachable reference counts and late host lookups cannot revive a disposed window", async t => {
  const page = await open(t, menu(), "/h/A");
  await page.evaluate(() => {
    window.oldCleanups = 0;
    window.__paseoFanframeWeb = { version: 9, refCount: 7, openFileInvokers: new Map(),
      teardown() { window.oldCleanups++; } };
    window.release = FF.installFanframeWeb({ invoke: async () => ({ ok: true }),
      loadServerId: () => new Promise(resolve => { window.resolveId = resolve; }) });
  });
  assert.equal(await page.evaluate(() => window.oldCleanups), 1);
  assert.equal(await page.evaluate(() => window.__paseoFanframeWeb.refCount), 1);
  await page.evaluate(() => { release(); resolveId("A"); });
  await assertClean(page);
  assert.equal(await page.evaluate(() => window.__paseoFanframeWeb), undefined);
});

if (shots) test("reproduce v0.3.7 clipping and hot-upgrade the same DOM with a live legacy host", async t => {
  const page = await open(t, topbar, "/h/A", await bundle(oldCommit));
  await page.evaluate(() => {
    window.oldRelease = FF.installFanframeWeb();
    window.oldUnregister = FF.registerWebFileLinkInvoker(async () => ({ ok: true }), async () => "A");
  });
  const before = await measure(page, ".chrome");
  assert.equal(await page.locator(".actions" + grid).count(), 1);
  assert.equal(await page.locator(".actions").evaluate(el => el.offsetHeight), 54);
  assert.ok(before.search.y < before.box.y && before.create.y + before.create.height > before.box.height);
  await capture(page, "before");
  await page.addScriptTag({ content: source });
  await page.evaluate(() => {
    window.releaseB = FF.installFanframeWeb({ invoke: async () => ({ ok: true }), loadServerId: async () => "B" });
  });
  const after = await measure(page, ".chrome");
  assertHorizontal(after, 26);
  assert.equal(await page.locator(style).count(), 1);
  assert.equal(await page.locator(".actions").evaluate(el => el.offsetHeight), 26);
  console.log("0.21.2 geometry (CSS px)", JSON.stringify({ before, after }));
  await page.evaluate(() => releaseB());
  assert.equal(await page.locator(style).count(), 1);
  await page.evaluate(() => { oldUnregister(); oldRelease(); });
  await assertClean(page);
  assert.equal(await page.evaluate(() => window.__paseoFanframeWeb), undefined);
});
