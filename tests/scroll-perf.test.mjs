import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { build, stop } from "esbuild";
import { chromium } from "playwright-core";

const root = fileURLToPath(new URL("..", import.meta.url));
const entry = "https://fanframe-scroll.invalid";
let server, browser, source;

async function bundle() {
  const result = await build({
    absWorkingDir: root,
    entryPoints: ["client/web.ts"],
    bundle: true,
    write: false,
    platform: "browser",
    format: "iife",
    globalName: "FF",
    plugins: [
      {
        name: "isolated-web",
        setup(b) {
          b.onResolve({ filter: /^react-native$/ }, () => ({ path: "rn", namespace: "fixture" }));
          b.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({ contents: 'export const Platform={OS:"web"}' }));
        },
      },
    ],
  });
  return result.outputFiles[0].text;
}

function makeTurn(i, prefix = "") {
  return `
    <div class="history-row" data-history-row-id="row-${prefix}${i}">
      <div data-testid="user-message"><div class="user-bubble"><p>第 ${i + 1} 轮测试问题。</p></div></div>
      <div data-testid="assistant-message" data-message-id="asst-${prefix}${i}">
        <div class="enrm-text">
          <h2>第 ${i + 1} 轮记录</h2>
          <p style="font-size:17px">核心原则：在《性能手册》第 ${(i % 8) + 1} 章里，第 ${i + 1} 轮数据包含 250 字采样（延迟 12 ms）。首先，需要验证视口增量染色；其次，验证跨段三阶亮度节奏。</p>
          <p style="font-size:17px">换言之，滚动到历史段落后仍需保持完整数字高亮与括注边界，不出现残留断开的范围节点。</p>
          <ul><li>条目 A：样本 ${i * 10 + 1} ms</li><li>条目 B：样本 ${i * 10 + 2} ms</li></ul>
        </div>
      </div>
    </div>
  `;
}

function chatFixture(turns = 40) {
  const rows = Array.from({ length: turns }, (_, i) => makeTurn(i)).join("\n");
  const projects = Array.from({ length: 6 }, (_, p) => `
    <div data-testid="sidebar-project-row-p${p}">
      <div style="display:flex;align-items:center;gap:6px">
        <div style="width:16px;height:16px;background-color:rgb(${90 + p * 15}, 120, 160)"></div>
        <div><span>Project ${p}</span></div>
      </div>
    </div>
  `).join("\n");
  return `<!doctype html>
<html lang="zh-CN" class="dark">
<head>
<meta charset="utf-8">
<style>
  * { box-sizing: border-box; }
  html, body { margin: 0; width: 100%; height: 100%; overflow: hidden; background: #1c1e23; color: #d6ccbc; font-family: "Microsoft YaHei UI", sans-serif; }
  :root { --colors-surface0: #1c1e23; --colors-background: #1c1e23; --colors-foreground: #d6ccbc; --color-scheme: dark; }
  #root { display: flex; width: 100vw; height: 100vh; }
  .sidebar { width: 240px; flex-shrink: 0; padding: 8px; }
  .spinner-host { width: 14px; height: 14px; }
  .spinner-arc { width: 12px; height: 12px; border: 2px solid transparent; border-top-color: #5caaf6; }
  .main { flex: 1; min-width: 0; display: flex; flex-direction: column; position: relative; }
  .chat-wrap { flex: 1; min-height: 0; position: relative; }
  [data-testid="agent-chat-scroll"] { width: 100%; height: 100%; overflow-y: auto; padding: 20px 40px; }
  .chat-col { max-width: 760px; margin: 0 auto; display: flex; flex-direction: column; gap: 14px; }
  .enrm-text { display: flex; flex-direction: column; }
  .enrm-text p { margin: 0 0 10px; line-height: 1.7; }
  .scroll-bottom-host { position: absolute; left: 0; right: 0; bottom: 16px; display: flex; flex-direction: column; align-items: center; pointer-events: none; }
  [data-testid="scroll-to-bottom-button"] { width: 40px; height: 40px; background: #2a2e36; border: 1px solid #454a56; pointer-events: auto; }
  .composer-outer { padding: 12px 40px 16px; display: flex; justify-content: center; }
  .composer-box { width: 100%; max-width: 760px; border: 1px solid #353a44; padding: 8px 12px; }
  .composer-box textarea { width: 100%; height: 40px; border: 0; background: transparent; color: #d6ccbc; }
</style>
</head>
<body>
<div id="root">
  <aside class="sidebar" id="sidebar">
    <div class="spinner-host"><div class="spinner-arc" id="init-spinner"></div></div>
    ${projects}
  </aside>
  <main class="main">
    <div class="chat-wrap" id="chat-wrap">
      <div data-testid="agent-chat-scroll" id="chat" tabindex="-1">
        <div class="chat-col" id="chat-col">
          <div id="vslot"></div>
          ${rows}
        </div>
      </div>
    </div>
    <div class="composer-outer"><div class="composer-box" id="composer-box"><textarea></textarea></div></div>
  </main>
</div>
</body>
</html>`;
}

before(async () => {
  source = await bundle();
  const chrome = join(process.env.ProgramFiles ?? "", "Google/Chrome/Application/chrome.exe");
  const executablePath = process.env.KFL_CHROMIUM ||
    (!existsSync(chromium.executablePath()) && existsSync(chrome) ? chrome : undefined);
  server = await chromium.launchServer({ headless: true, host: "127.0.0.1", port: 0, executablePath });
  browser = await chromium.connect(server.wsEndpoint());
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
});

async function openChat(t, prefs = {}) {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 860 },
    deviceScaleFactor: 1,
    offline: true,
    serviceWorkers: "block",
    colorScheme: "dark",
  });
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  page.setDefaultTimeout(5000);
  await page.route("**/*", (route) =>
    route.request().url() === entry + "/"
      ? route.fulfill({ contentType: "text/html; charset=utf-8", body: chatFixture(40) })
      : route.abort(),
  );
  await page.goto(entry + "/");
  await page.addScriptTag({ content: source });
  await page.evaluate((p) => {
    localStorage.setItem("paseo-fanframe:prefs:v1", JSON.stringify(p));
    window.remove = FF.installFanframeWeb();
    const chat = document.getElementById("chat");
    chat.scrollTop = chat.scrollHeight;
  }, prefs);
  await page.evaluate(async () => {
    for (let i = 0; i < 6; i++) await new Promise(requestAnimationFrame);
  });
  return page;
}

test("scroll-to-bottom button aligns to composer via host variable without mutating documentElement", async (t) => {
  const page = await openChat(t, { xhighlightTrial: true });

  const mountResult = await page.evaluate(async () => {
    const htmlMutations = [];
    const mo = new MutationObserver((recs) => {
      for (const r of recs) htmlMutations.push(r.attributeName);
    });
    mo.observe(document.documentElement, { attributes: true });

    const host = document.createElement("div");
    host.className = "scroll-bottom-host";
    host.innerHTML = '<div><button data-testid="scroll-to-bottom-button">v</button></div>';
    document.getElementById("chat-wrap").appendChild(host);
    for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
    mo.disconnect();

    const btnRect = document.querySelector('[data-testid="scroll-to-bottom-button"]').getBoundingClientRect();
    const compRect = document.getElementById("composer-box").getBoundingClientRect();
    return {
      htmlMutations,
      hasHtmlAttr: document.documentElement.hasAttribute("data-ff-scroll-right"),
      htmlVar: document.documentElement.style.getPropertyValue("--ff-scroll-right"),
      hostAttr: host.getAttribute("data-ff-scroll-host"),
      hostVar: host.style.getPropertyValue("--ff-scroll-right"),
      rightDelta: Math.abs(btnRect.right - compRect.right),
    };
  });

  assert.deepEqual(mountResult.htmlMutations, []);
  assert.equal(mountResult.hasHtmlAttr, false);
  assert.equal(mountResult.htmlVar, "");
  assert.equal(mountResult.hostAttr, "true");
  assert.match(mountResult.hostVar, /^\d+px$/);
  assert.ok(mountResult.rightDelta <= 2, "Expected button right edge aligned to composer: " + JSON.stringify(mountResult));

  // Resizing viewport must realign the host without touching documentElement.
  await page.setViewportSize({ width: 1480, height: 860 });
  const afterResize = await page.evaluate(async () => {
    for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
    const btnRect = document.querySelector('[data-testid="scroll-to-bottom-button"]').getBoundingClientRect();
    const compRect = document.getElementById("composer-box").getBoundingClientRect();
    return {
      rightDelta: Math.abs(btnRect.right - compRect.right),
      hasHtmlVar: Boolean(document.documentElement.style.getPropertyValue("--ff-scroll-right")),
    };
  });
  assert.ok(afterResize.rightDelta <= 2, "Expected aligned button after resize: " + JSON.stringify(afterResize));
  assert.equal(afterResize.hasHtmlVar, false);

  // Teardown must remove host attribute and inline CSS custom property.
  const cleaned = await page.evaluate(() => {
    window.remove();
    const host = document.querySelector(".scroll-bottom-host");
    return {
      hostAttr: host.getAttribute("data-ff-scroll-host"),
      hostVar: host.style.getPropertyValue("--ff-scroll-right"),
    };
  });
  assert.equal(cleaned.hostAttr, null);
  assert.equal(cleaned.hostVar, "");
});

test("chat scroll-up mutations stay incremental while dynamic spinners still upgrade", async (t) => {
  const page = await openChat(t, { xhighlightTrial: false });

  const initialMarked = await page.evaluate(() => ({
    initSpinner: document.getElementById("init-spinner").getAttribute("data-ff-square-arc"),
    projectTitles: document.querySelectorAll('[data-ff-project-title="true"]').length,
  }));
  assert.equal(initialMarked.initSpinner, "true");
  assert.ok(initialMarked.projectTitles >= 6);

  const metrics = await page.evaluate(async (virtHtml) => {
    let fullDivScans = 0;
    let gbcrCalls = 0;
    const origQsa = Element.prototype.querySelectorAll;
    Element.prototype.querySelectorAll = function (sel) {
      if (this === document.body && sel === "div") fullDivScans++;
      return origQsa.call(this, sel);
    };
    const origGbcr = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = function () {
      gbcrCalls++;
      return origGbcr.call(this);
    };

    const host = document.createElement("div");
    host.className = "scroll-bottom-host";
    host.innerHTML = '<div><button data-testid="scroll-to-bottom-button">v</button></div>';
    document.getElementById("chat-wrap").appendChild(host);

    const tmp = document.createElement("div");
    tmp.innerHTML = virtHtml;
    document.getElementById("vslot").appendChild(tmp.firstElementChild);

    for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);

    // Dynamically add a new running spinner in sidebar and verify it is upgraded incrementally.
    const late = document.createElement("div");
    late.className = "spinner-host";
    late.innerHTML = '<div class="spinner-arc" id="late-spinner"></div>';
    document.getElementById("sidebar").appendChild(late);
    for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);

    Element.prototype.querySelectorAll = origQsa;
    Element.prototype.getBoundingClientRect = origGbcr;
    return {
      fullDivScans,
      gbcrCalls,
      lateMarked: document.getElementById("late-spinner").getAttribute("data-ff-square-arc"),
    };
  }, makeTurn(99, "v-"));

  assert.equal(metrics.fullDivScans, 0);
  assert.ok(metrics.gbcrCalls < 120, "Expected bounded geometry reads, got " + metrics.gbcrCalls);
  assert.equal(metrics.lateMarked, "true");
});

test("xHighLight incremental virtualized prepend/remove and scroll keep ranges exact with bounded reads", async (t) => {
  const page = await openChat(t, { xhighlightTrial: true });

  const result = await page.evaluate(async (virtRows) => {
    const chat = document.getElementById("chat");
    const vslot = document.getElementById("vslot");
    let gbcrCalls = 0;
    let paraQsaCalls = 0;
    const origGbcr = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = function () {
      gbcrCalls++;
      return origGbcr.call(this);
    };
    const origQsa = Element.prototype.querySelectorAll;
    Element.prototype.querySelectorAll = function (sel) {
      if (sel === ".enrm-text > p") paraQsaCalls++;
      return origQsa.call(this, sel);
    };

    // Scroll up 10 frames from bottom without mutations.
    for (let i = 0; i < 10; i++) {
      chat.scrollTop -= 180;
      await new Promise(requestAnimationFrame);
    }
    const pureScrollGbcr = gbcrCalls;
    const pureScrollParaQsa = paraQsaCalls;

    // Prepend 2 virtualized rows above existing history and scroll right to them.
    const inserted = [];
    for (const html of virtRows) {
      const tmp = document.createElement("div");
      tmp.innerHTML = html;
      const node = tmp.firstElementChild;
      vslot.appendChild(node);
      inserted.push(node);
    }
    chat.scrollTop = 0;
    for (let i = 0; i < 6; i++) await new Promise(requestAnimationFrame);

    const firstVirtP = inserted[0].querySelector(".enrm-text > p");
    const hasBlockAttr = firstVirtP.hasAttribute("data-xhl-block");
    const hasXhlRange = [...(CSS.highlights.get("xhl-number") || [])].some((r) => inserted[0].contains(r.startContainer));
    const hasCycleRange = [
      ...(CSS.highlights.get("paseo-fanframe-cycle-mid") || []),
      ...(CSS.highlights.get("paseo-fanframe-cycle-soft") || []),
    ].some((r) => inserted[0].contains(r.startContainer));

    // Remove the prepended virtualized rows and verify no disconnected ranges remain.
    for (const node of inserted) node.remove();
    for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);

    let disconnectedRanges = 0;
    for (const [, hl] of CSS.highlights) {
      for (const r of hl) {
        if (!r.startContainer.isConnected) disconnectedRanges++;
      }
    }

    Element.prototype.getBoundingClientRect = origGbcr;
    Element.prototype.querySelectorAll = origQsa;
    return {
      pureScrollGbcr,
      pureScrollParaQsa,
      hasBlockAttr,
      hasXhlRange,
      hasCycleRange,
      disconnectedRanges,
    };
  }, [makeTurn(0, "virt-"), makeTurn(1, "virt-")]);

  assert.ok(result.pureScrollGbcr < 1500, "Expected bounded scroll geometry reads, got " + result.pureScrollGbcr);
  assert.ok(result.pureScrollParaQsa <= 12, "Expected cached paragraph lists on scroll, got " + result.pureScrollParaQsa);
  assert.equal(result.hasBlockAttr, true);
  assert.equal(result.hasXhlRange, true);
  assert.equal(result.hasCycleRange, true);
  assert.equal(result.disconnectedRanges, 0);
});
