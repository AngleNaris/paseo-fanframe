import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { build, stop } from "esbuild";
import { chromium } from "playwright-core";
import { fixture, menu, menu0215, phoneControls, phonePlugins0215, topbar } from "./sidebar-fixture.mjs";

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

// Paseo 0.21.5 StatusRingFrame and FanFrame RunningStatusRing share track / rotator / dot.
test("sidebar running rings stay square through hidden mounts, reuse and host rotation", async t => {
  const rows = ["观测站", "_sample_lab", "示例工作台", "Demo"].map((name, i) => `
    <div tabindex="0" data-testid="sidebar-${i < 2 ? "workspace" : "project"}-row-${i}">
      <div data-testid="${i < 2 ? "fanframe-status-ring" : "status-ring"}" class="ring">
        <div class="track"></div><div class="spin" style="transform:rotate(${[40, 133, 0, 0][i]}deg)"><div class="arc"></div></div><div class="dot"></div>
      </div>${name}
    </div>`).join("");
  const page = await open(t, `<style>
    #rings { padding:8px; width:240px; background:#202228 }
    #rings > div { display:flex; align-items:center; gap:10px; height:28px; padding-left:8px }
    #rings > div:hover, #rings > div:focus { background:#333845 }
    .ring { display:flex; align-items:center; justify-content:center; position:relative; width:14px; height:14px; --ink:#5caaf6 }
    .spin,.track { position:absolute; width:12px; height:12px }
    .track,.arc { width:12px; height:12px; border-radius:999px; border:1.5px solid var(--ink); opacity:.3 }
    .arc { border-color:transparent; border-top-color:var(--ink); opacity:.9 }
    .dot { position:relative; width:6px; height:6px; border-radius:999px; background:var(--ink) }
  </style><div id="rings" hidden>${rows}</div>`);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.evaluate(async () => {
    for (const spin of document.querySelectorAll('[data-testid="status-ring"] .spin')) {
      const a = spin.animate([{ transform:"rotate(0deg)", easing:"steps(27)" }, { transform:"rotate(360deg)" }],
        { duration:900, iterations:Infinity });
      a.pause();
      a.currentTime = 110;
    }
    window.release = FF.installFanframeWeb();
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
    document.querySelector("#rings").hidden = false;
  });
  const rings = page.locator("#rings");
  const review = process.env.FANFRAME_RING_SHOTS === "1";
  const frame = async ms => {
    const angle = await page.evaluate(time => {
      for (const a of document.getAnimations()) {
        if (a.animationName !== "fanframe-sidebar-orbit") continue;
        a.pause();
        a.currentTime = time;
      }
      return getComputedStyle(document.querySelector(".dot"), "::before").getPropertyValue("--ff-ring-angle");
    }, ms);
    if (review) await rings.screenshot({ path: join(root, "docs/review-shots/sidebar-ring", `after-${ms}.png`) });
    return angle;
  };
  const angles = new Set([await frame(0)]);
  const inspect = () => rings.locator(".ring").evaluateAll(els => els.map(el => {
    const orbit = getComputedStyle(el.lastElementChild, "::before");
    return [getComputedStyle(el.children[1]).display, orbit.animationName, orbit.transform,
      orbit.backgroundColor, orbit.width, orbit.height];
  }));
  const expected = ["none", "fanframe-sidebar-orbit", "none", "rgb(92, 170, 246)", "12px", "12px"];
  assert.deepEqual(await inspect(), Array(4).fill(expected));
  await rings.locator(".ring").first().hover();
  await rings.locator("[tabindex]").last().focus();
  for (const ms of [225, 450, 675]) angles.add(await frame(ms));
  assert.equal(angles.size, 4);
  assert.deepEqual(await inspect(), Array(4).fill(expected));
  await page.evaluate(() => {
    const ring = document.querySelector(".ring");
    ring.style.setProperty("--ink", "#2563eb");
    ring.remove();
    document.querySelector("#rings > div").prepend(ring);
  });
  assert.equal((await inspect())[0][3], "rgb(37, 99, 235)");
  await rings.locator(".ring").last().evaluate(el => el.dataset.testid = "status-waiting-ring");
  assert.equal((await inspect())[3][1], "none");
  await rings.locator(".ring").last().evaluate(el => el.dataset.testid = "status-ring");
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.ok((await inspect()).every(([display, name]) => display === "none" && name === "none"));
  await page.evaluate(() => FF.updateFanframePrefs({ sharpCorners: false }));
  assert.ok((await inspect()).every(([display, name]) => display !== "none" && name === "none"));
  await page.evaluate(() => release());
  await assertClean(page);
});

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

test("0.21.5 PressRow header rows keep the 28px three-column grid beside the absolute press layer", async t => {
  const page = await open(t, topbar + menu0215());
  await page.evaluate(() => {
    window.clicks = [];
    for (const el of document.querySelectorAll(".hrow-press")) {
      el.addEventListener("click", () => window.clicks.push(el.dataset.testid));
    }
    window.remove = FF.installFanframeWeb();
  });
  assert.equal(await page.locator(grid).count(), 1);
  assert.equal(await page.locator('.hgroup' + grid).count(), 1);
  assert.equal(await page.locator('.srow[data-ff-sidebar-nav-cell="true"]').count(), 2);
  assert.equal(await page.locator('.hrow[data-ff-sidebar-nav-pad="true"]').count(), 2);
  assert.equal(await page.locator('[data-ff-sidebar-nav-content="true"]').count(), 2);
  assert.equal(await page.locator('[data-ff-sidebar-nav-btn="true"]').count(), 0);
  const geo = await page.evaluate(() => {
    const cells = Array.from(document.querySelectorAll('[data-ff-sidebar-nav-cell="true"]')).map(el => {
      const r = el.getBoundingClientRect();
      const row = el.querySelector('[data-ff-sidebar-nav-row="true"]');
      const pad = el.querySelector('[data-ff-sidebar-nav-pad="true"]');
      const label = el.querySelector('[data-ff-sidebar-nav-label="true"]');
      const press = el.querySelector('[data-ff-sidebar-nav-press="true"]');
      const badge = el.querySelector(".hrow-badge");
      const cs = getComputedStyle(press);
      return { x: r.x, y: r.y, w: r.width, h: r.height, rowH: row.getBoundingClientRect().height,
        padLeft: getComputedStyle(pad).paddingLeft, padRight: getComputedStyle(pad).paddingRight,
        label: label.textContent, title: press.getAttribute("title"), role: press.getAttribute("role"),
        pos: cs.position, display: cs.display, dir: getComputedStyle(label.parentElement).flexDirection,
        ellipsis: getComputedStyle(label).textOverflow, labelW: label.getBoundingClientRect().width,
        badgeRight: badge ? badge.getBoundingClientRect().right : null };
    });
    const group = document.querySelector('[data-ff-sidebar-nav-grid="true"]').getBoundingClientRect();
    return { cells, group: { x: group.x, w: group.width } };
  });
  assert.deepEqual(geo.cells.map(c => c.label), ["月相仪", "观星台"]);
  assert.equal(geo.cells[0].y, geo.cells[1].y);
  assert.ok(geo.cells[0].x < geo.cells[1].x);
  const expected = (geo.group.w - 16 - 8) / 3;
  for (const [i, cell] of geo.cells.entries()) {
    assert.ok(Math.abs(cell.x - (geo.group.x + 8 + i * (expected + 4))) < 1.5, `cell ${i} x=${cell.x}`);
    assert.ok(Math.abs(cell.w - expected) < 1.5, `cell ${i} w=${cell.w} vs ${expected}`);
    assert.equal(cell.h, 28);
    assert.equal(cell.rowH, 28);
    assert.equal(cell.padLeft, "0px");
    assert.equal(cell.padRight, "0px");
    assert.equal(cell.title, cell.label);
    assert.equal(cell.role, "button");
    assert.equal(cell.pos, "absolute");
    assert.equal(cell.dir, "row");
    assert.equal(cell.ellipsis, "ellipsis");
    assert.ok(cell.labelW > 20 && cell.labelW < cell.w);
    if (cell.badgeRight !== null) assert.ok(cell.badgeRight <= cell.x + cell.w + 0.5);
  }
  // Clicking over the pass-through content hits the underlying absolute press layer.
  await page.mouse.click(geo.cells[0].x + geo.cells[0].w / 2, geo.cells[0].y + 14);
  await page.mouse.click(geo.cells[1].x + geo.cells[1].w / 2, geo.cells[1].y + 14);
  assert.deepEqual(await page.evaluate(() => window.clicks), [
    "plugin-sidebar-paseo-moonphase-moonphase",
    "plugin-sidebar-paseo-watch-watchtower",
  ]);
  await capture(page, "v0215-grid");
  // Long labels ellipsize inside their column instead of widening the grid.
  await page.evaluate(() => {
    document.querySelector(".hrow-label").textContent = "一个特别长的插件侧栏入口名称";
  });
  await page.waitForFunction(() => {
    const label = document.querySelector('[data-ff-sidebar-nav-label="true"]');
    return label.scrollWidth > label.clientWidth + 1;
  });
  await page.evaluate(() => window.remove());
  await assertClean(page);
  assert.equal(await page.locator("[title]").count(), 0);
});

test("0.21.5 direct SidebarHeaderRow items without a SidebarRow wrapper also form the three-column grid", async t => {
  const page = await open(t, menu0215(undefined, { wrapped: false }));
  await page.evaluate(() => { window.remove = FF.installFanframeWeb(); });
  assert.equal(await page.locator('.hgroup' + grid).count(), 1);
  assert.equal(await page.locator('.hrow[data-ff-sidebar-nav-cell="true"]').count(), 2);
  assert.equal(await page.locator('[data-ff-sidebar-nav-pad="true"]').count(), 0);
  await page.evaluate(() => window.remove());
  await assertClean(page);
});

test("a single 0.21.5 header row keeps the host row layout instead of a grid", async t => {
  const page = await open(t, menu0215([["plugin-sidebar-paseo-moonphase-moonphase", "月相仪", ""]]));
  await page.evaluate(() => { window.remove = FF.installFanframeWeb(); });
  assert.equal(await page.locator(grid).count(), 0);
  assert.equal(await page.locator("[data-ff-sidebar-nav-cell]").count(), 0);
  await page.evaluate(() => window.remove());
  await assertClean(page);
});

test("compact sidebar keeps host targets and theme feedback without changing the standalone title bar", async t => {
  const page = await open(t, topbar + phoneControls());
  const phone = page.getByTestId("leading-region-slot");
  const native = await measure(page, ".chrome");
  const controls = phone.locator('[role="button"],button');
  await page.evaluate(() => {
    window.clicks = [];
    for (const el of document.querySelectorAll('[data-testid="leading-region-slot"] :is([role="button"],button)')) {
      el.addEventListener("click", () => window.clicks.push(el.dataset.testid));
    }
    window.remove = FF.installFanframeWeb();
  });
  for (const el of await phone.locator(".capsule").all()) {
    assert.deepEqual(await el.evaluate(n => [n.offsetHeight, getComputedStyle(n).borderWidth]), [40, "0px"]);
  }
  const plus = phone.getByTestId("sidebar-global-new-workspace");
  assert.deepEqual(await plus.evaluate(n => [n.offsetWidth, getComputedStyle(n).backgroundColor]), [48, "rgba(0, 0, 0, 0)"]);
  assert.equal(await phone.locator("stop").evaluate(n => getComputedStyle(n).stopOpacity), "1");
  assert.equal(await phone.getByTestId("sidebar-floating-bar-scrim").evaluate(n => getComputedStyle(n.parentElement).opacity), "1");
  assert.notEqual(await phone.locator("svg:has(stop)").evaluate(n => getComputedStyle(n).maskImage), "none");
  for (const button of await controls.all()) {
    assert.ok((await button.boundingBox()).height >= 34);
    await button.click();
  }
  assert.deepEqual(await page.evaluate(() => window.clicks), [
    "sidebar-hosts-trigger", "sidebar-close", "sidebar-usage", "sidebar-search", "sidebar-settings", "sidebar-more", "sidebar-global-new-workspace",
  ]);
  assert.deepEqual(await measure(page, ".chrome"), native);
  await page.evaluate(() => window.remove());
  assert.equal(await plus.evaluate(n => getComputedStyle(n).backgroundColor), "rgb(128, 0, 128)");
  await assertClean(page);
});

test("phone plugin disclosure shares a 36px row with two entries and survives collapse/expand", async t => {
  const page = await open(t, phonePlugins0215());
  await page.evaluate(() => {
    window.clicks = [];
    for (const el of document.querySelectorAll('[data-testid="sidebar-plugins"] .hrow-press')) {
      el.addEventListener("click", () => window.clicks.push(el.dataset.testid));
    }
    window.remove = FF.installFanframeWeb();
  });
  assert.equal(await page.locator('[data-testid="sidebar-nav-scroll"]').count(), 0);
  assert.equal(await page.locator('[data-testid="sidebar-plugins"]' + grid).count(), 1);
  assert.equal(await page.locator('.srow[data-ff-sidebar-nav-cell="true"]').count(), 2);
  assert.equal(await page.locator('.hrow-inline[data-ff-sidebar-nav-pad="true"]').count(), 2);
  assert.equal(await page.locator('[data-testid="sidebar-plugins-header"][data-ff-sidebar-nav-press]').count(), 0);
  const geo = await page.evaluate(() => {
    const g = document.querySelector('[data-testid="sidebar-plugins"]');
    const gr = g.getBoundingClientRect();
    const gcs = getComputedStyle(g);
    const cells = Array.from(g.querySelectorAll('[data-ff-sidebar-nav-cell="true"]')).map(el => {
      const r = el.getBoundingClientRect();
      const row = el.querySelector('[data-ff-sidebar-nav-row="true"]');
      const label = el.querySelector('[data-ff-sidebar-nav-label="true"]');
      const press = el.querySelector('[data-ff-sidebar-nav-press="true"]');
      const badge = el.querySelector(".hrow-badge");
      return { x: r.x, y: r.y, w: r.width, h: r.height, rowH: row.getBoundingClientRect().height,
        label: label.textContent, title: press.getAttribute("title"), pos: getComputedStyle(press).position,
        badgeRight: badge ? badge.getBoundingClientRect().right : null };
    });
    return { group: { x: gr.x, w: gr.width, padL: gcs.paddingLeft, padR: gcs.paddingRight }, cells };
  });
  assert.equal(geo.group.padL, "0px");
  assert.equal(geo.group.padR, "0px");
  assert.deepEqual(geo.cells.map(c => c.label), ["月相仪", "观星台"]);
  assert.equal(geo.cells[0].y, geo.cells[1].y);
  assert.ok(geo.cells[0].x < geo.cells[1].x);
  const disclosure = await page.getByTestId("sidebar-plugins-header").boundingBox();
  assert.equal(disclosure.y, geo.cells[0].y);
  assert.ok(disclosure.x + disclosure.width <= geo.group.x);
  const expected = (geo.group.w - 4) / 2;
  for (const [i, cell] of geo.cells.entries()) {
    assert.ok(Math.abs(cell.x - (geo.group.x + i * (expected + 4))) < 1.5, `mobile cell ${i} x=${cell.x}`);
    assert.ok(Math.abs(cell.w - expected) < 1.5, `mobile cell ${i} w=${cell.w} vs ${expected}`);
    assert.equal(cell.h, 36);
    assert.equal(cell.rowH, 36);
    assert.equal(cell.pos, "absolute");
    assert.equal(cell.title, cell.label);
    if (cell.badgeRight !== null) assert.ok(cell.badgeRight <= cell.x + cell.w + 0.5);
  }
  await page.mouse.click(geo.cells[0].x + geo.cells[0].w / 2, geo.cells[0].y + 18);
  await page.mouse.click(geo.cells[1].x + geo.cells[1].w / 2, geo.cells[1].y + 18);
  assert.deepEqual(await page.evaluate(() => window.clicks), [
    "plugin-sidebar-paseo-moonphase-moonphase",
    "plugin-sidebar-paseo-watch-watchtower",
  ]);
  const badge = page.locator(".hrow-trailing");
  const box = await badge.boundingBox();
  assert.ok(box.width >= 28 && box.height >= 32);
  await badge.evaluate(el => el.addEventListener("click", () => window.clicks.push("badge")));
  await badge.click();
  assert.deepEqual(await page.evaluate(() => window.clicks.slice(2)), ["badge"]);
  // Collapsing "插件" removes sidebar-plugins and cleans up; re-expanding restores the grid.
  await page.evaluate(() => {
    window.savedBody = document.querySelector(".pbody");
    window.savedBody.remove();
  });
  assert.equal(await page.locator(grid).count(), 0);
  assert.equal(await page.evaluate(() => window.savedBody.innerHTML.includes("data-ff-sidebar-nav-")), false);
  await page.evaluate(() => document.querySelector(".pgroup").append(window.savedBody));
  assert.equal(await page.locator('[data-testid="sidebar-plugins"]' + grid).count(), 1);
  assert.equal(await page.locator('.srow[data-ff-sidebar-nav-cell="true"]').count(), 2);
  await page.evaluate(() => window.remove());
  await assertClean(page);
});

test("phone grid returns to three tracks for additional items and preserves full-width widgets", async t => {
  const page = await open(t, phonePlugins0215());
  await page.evaluate(() => {
    window.remove = FF.installFanframeWeb();
    const rows = document.querySelector(".prows");
    const third = rows.firstElementChild.cloneNode(true);
    third.querySelector(".hrow-label").textContent = "Long label ".repeat(10);
    rows.append(third);
  });
  const rows = page.getByTestId("sidebar-plugins");
  const tracks = () => rows.evaluate(el => getComputedStyle(el).gridTemplateColumns.split(" ").length);
  assert.equal(await tracks(), 3);
  assert.equal(await page.locator("[data-ff-sidebar-nav-pair]").count(), 0);
  assert.ok((await rows.boundingBox()).y > (await page.locator(".phead").boundingBox()).y);
  await rows.evaluate(el => {
    el.lastElementChild.remove();
    el.lastElementChild.innerHTML = "<button>Custom</button><button>More</button>";
  });
  assert.equal(await page.locator("[data-ff-sidebar-nav-custom]").count(), 1);
  assert.equal(await page.locator("[data-ff-sidebar-nav-pair]").count(), 0);
  assert.equal((await page.locator("[data-ff-sidebar-nav-custom]").boundingBox()).width, (await rows.boundingBox()).width);
  await page.evaluate(() => window.remove());
  await assertClean(page);
});

test("a single mobile sidebar-plugins item keeps the host row layout", async t => {
  const page = await open(t, phonePlugins0215([["plugin-sidebar-paseo-moonphase-moonphase", "月相仪", ""]]));
  await page.evaluate(() => { window.remove = FF.installFanframeWeb(); });
  assert.equal(await page.locator(grid).count(), 0);
  assert.equal(await page.evaluate(() => document.body.innerHTML.includes("data-ff-sidebar-nav-")), false);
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

test("xHighLight starts with adaptive reading, applies tuning switches and releases its chat controller on disable", async t => {
  const page = await open(t, topbar + '<div data-testid="agent-chat-scroll"><div data-testid="assistant-message">' +
    '<div class="enrm-text"><h2>章节导引</h2><p style="font-size:17px">核心原则：夜车在《明日》开出前停靠了 20 分钟；乘客仍在核对时刻表，等待发车铃响。首先，站台尽头的钟慢了 3 分钟。</p></div></div></div>');
  await page.evaluate(() => { window.release = FF.installFanframeWeb(); });
  await page.waitForSelector('[data-xhl-theme][data-xhl-voice="kaiti"]:not([data-xhl-scale])[data-xhl-rhythm="adaptive"][data-xhl-levels="three"][data-xhl-hierarchy][data-xhl-dividers][data-xhl-lamp] [data-xhl-block]');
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
  await page.waitForSelector("[data-xhl-theme] [data-xhl-block]");
  assert.equal(await page.evaluate(() => FF.readFanframePrefs().proseLayering), false);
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
    window.__paseoFanframeWeb = { version: 21, refCount: 7, openFileInvokers: new Map(),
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
