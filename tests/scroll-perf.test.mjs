import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { build, stop } from "esbuild";
import { chromium } from "playwright-core";
import { assertInlineMetrics } from "./reader-inline.mjs";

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
  console.log("Scroll test Chromium", server.process().pid, "port", new URL(server.wsEndpoint()).port,
    new Date().toISOString(), server.process().spawnfile, "--headless");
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
  console.log("Browser exited", child.pid, "released", port);
});

async function openChat(t, prefs = {}, deviceScaleFactor = 1) {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 860 },
    deviceScaleFactor,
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

test("xHighLight paints split quantities in summary headers and Markdown, leaving details and code alone", async t => {
  const page = await openChat(t);
  const sample = await page.evaluate(async () => {
    const wait = async () => {
      for (let i = 0; i < 7; i++) await new Promise(requestAnimationFrame);
    };
    const col = document.getElementById("chat-col");
    col.innerHTML = `
      <div data-testid="turn-summary"><div><div role="button"><span>编辑了 1</span><span>4 个文件, 运行了 1 个命令, 读取了 2 个文件, 并使用了 3 个其他工具</span></div></div>
        <div>详情有 55 个文件</div></div>
      <div data-testid="tool-call-group"><div><button>检查 6 个文件<a>7 个</a><code>8 个</code></button></div></div>
      <div data-testid="assistant-message"><div class="enrm-text"><p>72 条单测和 <span>68</span>3 文件，正在跑 3<span>×</span>。
        <code>3×</code><a href="/3">14 个</a><span data-paseo-markdown-tag="code">9 个</span>
        /tmp/3×/14个文件、C:\\tmp\\3×、v3.1.2、https://example.org/3×</p></div></div>`;
    await wait();
    const ranges = name => Array.from(CSS.highlights.get(name) || [])
      .filter(r => col.contains(r.startContainer))
      .sort((a,b) => a.startContainer === b.startContainer ? a.startOffset - b.startOffset :
        a.startContainer.compareDocumentPosition(b.startContainer) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1)
      .map(r => r.startContainer.data.slice(r.startOffset, r.endOffset)).join("");
    const summary = "paseo-fanframe-summary-number";
    const first = ranges(summary);
    const prose = ranges("xhl-number");
    const header = col.querySelector('[role="button"]');
    header.textContent = "读取了 15 个文件";
    col.querySelector('[data-testid="tool-call-group"]').remove();
    await wait();
    const updated = ranges(summary);
    header.firstChild.data = "读取了 2 个文件";
    await wait();
    const streamed = ranges(summary);
    FF.updateFanframePrefs({xhighlightTrial:false});
    await wait();
    return {first,prose,updated,streamed,clean:!CSS.highlights.has(summary)};
  });
  assert.deepEqual(sample, {first:"14 个1 个2 个3 个6 个",prose:"72 条683 文件3×v3.1.2",
    updated:"15 个",streamed:"2 个",clean:true});
});

test("xHighLight covers mixed paragraphs through streaming, replacement and tab restoration", async t => {
  const page = await openChat(t);
  const result = await page.evaluate(async () => {
    const settle = async () => {
      for (let i = 0; i < 7; i++) await new Promise(requestAnimationFrame);
    };
    const col = document.getElementById("chat-col");
    col.innerHTML = '<div data-testid="assistant-message"><div class="enrm-text">' +
      '<p>GPT 把 10 种底纹都评完了，排名：02 79、04 78。</p>' +
      '<p><strong>关键发现：</strong>05 标称 <strong>14</strong>px，图标用 24/3</p>' +
      '<p>保留 <code>14px</code> <a href="#">30%/46%</a> v3.1.2、/tmp/24/30px、端口 8080、1/2。</p>' +
      '<p>Manager（v0.2.6）和 FFmpeg/Python/ONNX，确认是 <strong>v</strong>35、V35，看到1.1.3了，更新到2.2.2（35），还有35种。图标 24／30／36 px。</p>' +
      '<p><code>v35</code> <a href="#">1.1.3</a> v35.js、1.1.3.zip、/tmp/V35、C:\\tmp\\2.2.2、10.0.0.1:35、2026.12.18、id35。</p>' +
      '</div></div>';
    const [first, second, control] = col.querySelectorAll("p");
    const read = (el,name) => [...(CSS.highlights.get(name) || [])]
      .filter(r => el.contains(r.startContainer))
      .sort((a,b) => a.startContainer === b.startContainer ? a.startOffset - b.startOffset :
        a.startContainer.compareDocumentPosition(b.startContainer) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1)
      .map(r => r.startContainer.data.slice(r.startOffset,r.endOffset)).join("");
    const numbers = p => read(p,"xhl-number");
    const cycle = () => read(second,"paseo-fanframe-cycle-mid");
    const staleRanges = () => [...CSS.highlights.values()].some(h => [...h].some(r => !r.startContainer.isConnected));
    await settle();
    second.lastChild.appendData("0px、30%/46%。");
    await settle();
    const initial = [...col.querySelectorAll("p")].map(numbers);
    const lead = read(second,"xhl-anchor");
    const before = cycle();
    const top = control.getBoundingClientRect().top;
    second.innerHTML = second.innerHTML;
    await settle();
    const replaced = cycle();
    const stale = staleRanges();
    const jump = control.getBoundingClientRect().top - top;
    const chat = document.getElementById("chat");
    chat.style.display = "none";
    second.lastChild.appendData("另用 12%/24%。");
    await settle();
    chat.style.display = "";
    await settle();
    const restored = [numbers(second), cycle()];
    second.dataset.xhlIgnore = "";
    await settle();
    const ignored = [numbers(second),cycle()];
    delete second.dataset.xhlIgnore;
    await settle();
    const resumed = [numbers(second),cycle()];
    first.parentElement.remove();
    await settle();
    return {initial,lead,before,replaced,stale,jump,restored,ignored,resumed,detached:staleRanges()};
  });
  assert.deepEqual(result.initial,["10 种02790478","0514px24/30px30%/46%","v3.1.2",
    "v0.2.6v35V351.1.32.2.23535种24／30／36 px",""]);
  assert.equal(result.lead,"关键发现：");
  assert.ok(result.before.includes("标称"));
  assert.equal(result.replaced,result.before);
  assert.equal(result.stale,false);
  assert.equal(result.jump,0);
  assert.deepEqual(result.restored,["0514px24/30px30%/46%12%/24%",result.before+"另用 12%/24%。"]);
  assert.deepEqual(result.ignored,["",""]);
  assert.deepEqual(result.resumed,result.restored);
  assert.equal(result.detached,false);
});

test("xHighLight upgrades an existing v35 reader on the same DOM and keeps highlights after release", async t => {
  const page = await openChat(t);
  await page.evaluate(() => {
    window.previousReader = window.__paseoFanframeWeb;
    previousReader.version = 35;
    window.oldNumbers = CSS.highlights.get("xhl-number");
  });
  await page.addScriptTag({content:source});
  const state = await page.evaluate(async () => {
    const dispose = FF.installFanframeWeb();
    window.remove();
    for (let i = 0; i < 7; i++) await new Promise(requestAnimationFrame);
    const current = window.__paseoFanframeWeb;
    const numbers = CSS.highlights.get("xhl-number");
    const state = {upgraded:current !== previousReader && current.version > 35,
      fresh:!!numbers?.size && numbers !== oldNumbers, styles:document.querySelectorAll("[data-xhl-styles]").length};
    dispose();
    return {...state,clean:!CSS.highlights.has("xhl-number")};
  });
  assert.deepEqual(state,{upgraded:true,fresh:true,styles:1,clean:true});
});

test("classic prose and xHighLight share warm paper ink and aligned inline Markdown", async t => {
  const page = await openChat(t, { comfortBg: "paper", xhighlightTrial: false });
  await page.evaluate(() => {
    const p = document.querySelector("#chat-col .enrm-text > p");
    p.innerHTML = '查看<a href="#guide">指南</a>，运行 <code>git log</code> 或按 <kbd>Ctrl</kbd>。';
  });
  for (const trial of [false, true]) {
    if (trial) await page.evaluate(() => FF.updateFanframePrefs({ xhighlightTrial: true }));
    const ink = await page.evaluate(() => {
      const p = document.querySelector("#chat-col .enrm-text > p");
      const style = el => getComputedStyle(p.querySelector(el));
      const prop = name => getComputedStyle(p).getPropertyValue(name).trim();
      return { body: getComputedStyle(p).color, line: style("a").textDecorationColor,
        mix: [prop("--ff-mix-mid"), prop("--ff-mix-soft")],
        levels: document.getElementById("chat").dataset.xhlLevels };
    });
    assert.equal(ink.body, "rgb(47, 39, 30)");
    assert.equal(ink.levels, trial ? "three" : undefined);
    assert.deepEqual(ink.mix, ["88%", "76%"]);
    assert.match(ink.line, /\/ 0\.76\)$/);
    for (const tag of ["code","kbd"]) await assertInlineMetrics(page.locator("#chat-col .enrm-text > p").first().locator(tag));
  }
});

// Compare painted glyphs, not just the two CSS declarations. In the reported
// desktop case .08em was applied, but the lowercase ink still sat below 在.
test("CJK and inline monospace ink share an optical center at desktop scaling", async t => {
  const page = await openChat(t, { xhighlightTrial: true }, 1.5);
  await page.evaluate(() => {
    const col = document.getElementById("chat-col");
    col.innerHTML = '<div data-testid="assistant-message"><div class="enrm-text"></div></div>';
    const markdown = col.querySelector(".enrm-text");
    for (const size of [14, 18]) {
      const p = document.createElement("p");
      p.id = "ink-" + size;
      p.style.cssText = 'margin:0;padding:12px;font-family:"Microsoft YaHei UI",sans-serif;font-size:' + size + 'px';
      p.innerHTML = '<span>在</span> <code style="font: .875em Consolas,monospace">paseo-watch</code> 插件中按 <kbd style="font-family:Consolas,monospace">Ctrl</kbd>。';
      markdown.append(p);
    }
    col.insertAdjacentHTML("beforeend", [
      '<div data-testid="assistant-message"><div class="enrm-text"><div class="enrm-admonition"><p style="font-size:15px">在 <code id="admon-code">paseo-watch</code> 按 <kbd id="admon-kbd">Ctrl</kbd></p></div><div data-paseo-markdown-tag="pre"><span id="paseo-fenced" data-paseo-markdown-tag="code">fenced</span></div></div></div>',
      '<div class="pw-bc-rich"><p>在 <code class="pw-md-code">paseo</code></p></div>',
      '<div id="paseo-watch-project-thread"><p>在 <code id="thread-code" class="pw-md-code">paseo</code></p></div>',
      '<pre><code>fenced</code></pre>',
    ].join(""));
    document.body.insertAdjacentHTML(
      "beforeend",
      '<div data-testid="fanframe-ask-question-1"><div class="enrm-text"><p style="font-size:15px">提问 <code id="outside-code">paseo-fanframe</code> 按 <kbd id="outside-kbd">Esc</kbd></p><button><code id="btn-code">btn</code></button></div></div>',
    );
  });
  for (const [trial, bg] of [[true, "night"], [true, "paper"], [false, "paper"], [false, "night"]]) {
    await page.evaluate(([xhighlightTrial, comfortBg]) => FF.updateFanframePrefs({ xhighlightTrial, comfortBg }), [trial, bg]);
    await page.evaluate(async () => {
      await document.fonts.ready;
      for (let i = 0; i < 5; ++i) await new Promise(requestAnimationFrame);
    });
    for (const sel of [".pw-bc-rich .pw-md-code", "#admon-code", "#thread-code", "#outside-code", "#admon-kbd", "#outside-kbd"]) {
      await assertInlineMetrics(page.locator(sel));
    }
    for (const sel of ["#chat-col pre code", "#paseo-fenced", "#btn-code"]) {
      assert.equal(await page.locator(sel).evaluate(el => getComputedStyle(el).verticalAlign), "baseline", `${sel} must remain baseline`);
    }
    for (const size of [14, 18]) {
      const sample = page.locator("#ink-" + size);
      const png = await sample.screenshot({ animations: "disabled" });
      const offsets = await sample.evaluate(async (p, { data, dark }) => {
        const img = new Image();
        img.src = "data:image/png;base64," + data;
        await img.decode();
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0);
        const pixels = ctx.getImageData(0, 0, img.width, img.height).data;
        const origin = p.getBoundingClientRect();
        const center = (selector, start, end) => {
          const node = p.querySelector(selector).firstChild;
          const range = document.createRange();
          range.setStart(node, start);
          range.setEnd(node, end);
          const rect = range.getBoundingClientRect();
          const left = Math.ceil((rect.left - origin.left) * devicePixelRatio);
          const right = Math.floor((rect.right - origin.left) * devicePixelRatio);
          const rows = [];
          for (let y = 0; y < img.height; ++y) {
            let count = 0;
            for (let x = left; x < right; ++x) {
              const green = pixels[(y * img.width + x) * 4 + 1];
              if (dark ? green > 134 : green < 142) count++;
            }
            if (count && count < right - left - 1) rows.push(y);
          }
          if (!rows.length) throw Error("No painted ink for " + selector);
          return (rows[0] + rows.at(-1)) / 2;
        };
        const han = center("span", 0, 1);
        // "aseo" contains only x-height letters. Their center sits below the
        // cap center by half the font's cap-to-x gap. Also check "watch"
        // directly, including its ascender and excluding the descender of p.
        const css = getComputedStyle(p.querySelector("code"));
        ctx.font = css.fontWeight + " " + parseFloat(css.fontSize)*devicePixelRatio + "px " + css.fontFamily;
        const ascent = text => ctx.measureText(text).actualBoundingBoxAscent;
        const gap = (ascent("H") - ascent("x")) / 2;
        return [center("code", 1, 5) - han - gap, center("code", 6, 11) - han, center("kbd", 0, 4) - han];
      }, { data: png.toString("base64"), dark: bg === "night" });
      t.diagnostic((trial ? "reader " : "default ") + bg + " " + size + "px, aseo (cap adjusted)/watch/Ctrl in device pixels " + offsets);
      assert.ok(offsets.every(offset => Math.abs(offset) <= 1.5), JSON.stringify({ trial, bg, size, offsets }));
    }
  }
});

test("mixed CJK/Latin inline elements, task checkboxes, code-links and vendor xHighLight stay synced", async t => {
  const vendorCss = await import("node:fs").then((fs) =>
    fs.readFileSync(join(root, "client/vendor/xhighlight/index.js"), "utf8"),
  );
  for (const declaration of ["vertical-align: max(1.1px, .4em - .5cap)", "vertical-align: max(.11em, .425em - .5cap)",
    "padding: .12em .36em .08em", "padding: .14em .42em .04em", "padding: .06em .28em .1em"]) {
    assert.ok(vendorCss.includes(declaration), declaration);
  }
  assert.doesNotMatch(vendorCss, /vertical-align:\s*\.08em;/);
  assert.doesNotMatch(vendorCss, /vertical-align:\s*\.14em;/);

  const page = await openChat(t, { xhighlightTrial: true }, 1.5);
  await page.evaluate(() => {
    document.documentElement.style.setProperty(
      "--paseo-ui-font",
      'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
    );
    const uiStyle = document.createElement("style");
    uiStyle.id = "paseo-ui-font";
    uiStyle.textContent =
      ':is(#root, #overlay-root) *:not([data-pmono]):not([data-pmono] *):not([role="math"]):not([role="math"] *):not(.katex):not(.katex *){font-family:var(--paseo-ui-font);}';
    document.head.appendChild(uiStyle);

    const col = document.getElementById("chat-col");
    col.innerHTML = [
      '<div data-testid="assistant-message"><div class="enrm-text">',
      '<p id="mix-p" style="font-size:18px">正文 <strong id="mix-strong">加粗 Bold</strong> <em id="mix-em">斜体 Italic</em> <del id="mix-del">删除 Del</del> <mark id="mix-mark">标记 Mark</mark> <a id="mix-link" href="#a">链接 Link</a> <a id="mix-code-link" href="#b"><code>C:\\\\path</code></a> <kbd id="mix-kbd">Ctrl</kbd></p>',
      '<ul style="font-size:18px"><li id="mix-li"><span>普通条目 Mixed</span></li><li id="mix-task"><span><input id="mix-cb" type="checkbox" checked>已完成 Task</span></li></ul>',
      '</div></div>',
    ].join("");
  });

  for (const trial of [true, false]) {
    await page.evaluate((xhighlightTrial) => FF.updateFanframePrefs({ xhighlightTrial }), trial);
    await page.evaluate(async () => {
      await document.fonts.ready;
      for (let i = 0; i < 6; ++i) await new Promise(requestAnimationFrame);
    });
    const state = await page.evaluate(() => {
      const cs = (sel) => getComputedStyle(document.querySelector(sel));
      const pFont = cs("#mix-p").fontFamily;
      const kbd = cs("#mix-kbd");
      const kbdFs = parseFloat(kbd.fontSize);
      const cb = cs("#mix-cb");
      const cbFs = parseFloat(cb.fontSize);
      return {
        pFont,
        inlineInherit: ["#mix-strong", "#mix-em", "#mix-del", "#mix-mark", "#mix-link", "#mix-li > span"].every(
          (sel) => cs(sel).fontFamily === pFont,
        ),
        textLinkDeco: cs("#mix-link").textDecorationLine,
        codeLinkDeco: cs("#mix-code-link").textDecorationLine,
        kbdMono: /Cascadia|Consolas|mono/i.test(kbd.fontFamily),
        kbdLh: parseFloat(kbd.lineHeight) / kbdFs,
        cbFs,
        cbVa: parseFloat(cb.verticalAlign) / cbFs,
      };
    });
    assert.equal(state.textLinkDeco, "underline", JSON.stringify({ trial, state }));
    assert.equal(state.codeLinkDeco, "none", JSON.stringify({ trial, state }));
    assert.equal(state.kbdMono, true, JSON.stringify({ trial, state }));
    assert.ok(Math.abs(state.kbdLh - 1) < 0.05, JSON.stringify({ trial, state }));
    await assertInlineMetrics(page.locator("#mix-kbd"));
    await assertInlineMetrics(page.locator("#mix-code-link code"));
    assert.ok(Math.abs(state.cbFs - 18) < 0.5, JSON.stringify({ trial, state }));
    assert.ok(Math.abs(state.cbVa - (-0.14)) < 0.005, JSON.stringify({ trial, state }));
    if (trial) {
      assert.equal(state.inlineInherit, true, JSON.stringify({ trial, state }));
      assert.match(state.pFont, /xhl-punctuation/);
    }
  }
});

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

test("scoped ::highlight rules inherit cleanly and hidden retained tabs stay idle during scroll", async (t) => {
  const page = await openChat(t, {
    proseLayering: true,
    xhighlightTrial: true,
    xhighlightDividers: true,
    xhighlightBlockHierarchy: true,
    xhighlightLamp: true,
  });

  const result = await page.evaluate(async () => {
    // Add a second hidden RetainedPanel-style chat scroll container plus task/linked-media samples.
    const activeChat = document.querySelector('[data-testid="agent-chat-scroll"]');
    const sampleTurn = document.createElement("div");
    sampleTurn.innerHTML = `
      <div data-testid="assistant-message">
        <div class="enrm-text">
          <p style="font-size:17px"><span><a href="https://example.com"><img src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" width="10" height="10"></a></span></p>
          <p style="font-size:17px">第一段用于验证相邻段落 divider 标记与 128ms 数字高亮继承。</p>
          <p style="font-size:17px">第二段跟在第一段后面，应当产生分隔线并让第一段带上 div-prev 标记。</p>
          <ul>
            <li><input type="checkbox" checked> 已完成任务项</li>
            <li>普通列表项</li>
          </ul>
        </div>
      </div>`;
    activeChat.appendChild(sampleTurn);

    const hiddenWrap = document.createElement("div");
    hiddenWrap.style.display = "none";
    const hiddenChat = activeChat.cloneNode(true);
    hiddenChat.id = "hidden-retained-chat";
    hiddenWrap.appendChild(hiddenChat);
    document.body.appendChild(hiddenWrap);

    for (let i = 0; i < 6; i++) await new Promise(requestAnimationFrame);

    // 1. Verify zero unscoped ::highlight(...) selectors exist in FanFrame/xHighLight style tags.
    const unscopedHighlights = [];
    for (const st of document.head.querySelectorAll("style")) {
      const text = st.textContent || "";
      const re = /(^|[\n,{;}])\s*::highlight\(/g;
      let m;
      while ((m = re.exec(text)) !== null) {
        unscopedHighlights.push(text.slice(Math.max(0, m.index - 10), m.index + 40).trim());
      }
    }

    // 2. Verify highlight colors inherit onto descendant <p> via [data-xhl-theme]::highlight(...).
    const prosePs = sampleTurn.querySelectorAll(".enrm-text > p");
    const mediaP = prosePs[0];
    const firstP = prosePs[1];
    const secondP = prosePs[2];
    const lis = sampleTurn.querySelectorAll(".enrm-text ul > li");
    const hlNumColor = getComputedStyle(firstP, "::highlight(xhl-number)").color;
    const hlCycleColor = getComputedStyle(firstP, "::highlight(paseo-fanframe-cycle-mid)").color;
    const baseTextColor = getComputedStyle(firstP).color;

    // 3. Verify attribute replacements for hot :has() selectors.
    const mediaAttr = mediaP.getAttribute("data-xhl-media");
    const divPrevFirst = firstP.hasAttribute("data-xhl-div-prev");
    const divPrevSecond = secondP.hasAttribute("data-xhl-div-prev");
    const taskLiAttr = lis[0].hasAttribute("data-xhl-task");
    const plainLiAttr = lis[1].hasAttribute("data-xhl-task");

    // 4. Verify hidden retained tab blocks are NOT measured when scrolling the active tab.
    activeChat.scrollTop = activeChat.scrollHeight;
    for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);

    let hiddenBlockGbcr = 0;
    const origGbcr = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = function () {
      if (this !== hiddenChat && hiddenChat.contains(this)) hiddenBlockGbcr++;
      return origGbcr.call(this);
    };
    for (let i = 0; i < 8; i++) {
      activeChat.scrollTop -= 160;
      await new Promise(requestAnimationFrame);
    }
    Element.prototype.getBoundingClientRect = origGbcr;

    return {
      unscopedHighlights,
      hlNumColor,
      hlCycleColor,
      baseTextColor,
      mediaAttr,
      divPrevFirst,
      divPrevSecond,
      taskLiAttr,
      plainLiAttr,
      hiddenBlockGbcr,
    };
  });

  assert.deepEqual(result.unscopedHighlights, [], "Found unscoped ::highlight rules: " + JSON.stringify(result.unscopedHighlights));
  assert.notEqual(result.hlNumColor, result.baseTextColor, "xhl-number highlight color should inherit onto prose <p>");
  assert.notEqual(result.hlCycleColor, result.baseTextColor, "cycle-mid highlight color should inherit onto prose <p>");
  assert.equal(result.mediaAttr, "single");
  assert.equal(result.divPrevFirst, true);
  assert.equal(result.divPrevSecond, false);
  assert.equal(result.taskLiAttr, true);
  assert.equal(result.plainLiAttr, false);
  assert.equal(result.hiddenBlockGbcr, 0, "Hidden retained chat blocks must not be measured on active scroll");
});
