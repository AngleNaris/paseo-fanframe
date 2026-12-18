import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { build, stop } from "esbuild";
import { chromium } from "playwright-core";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = file => readFileSync(join(root, file), "utf8");
const shots = join(root, "docs/review-shots/visualize");
const capture = process.env.FANFRAME_REVIEW_SHOTS === "1";

test("visualization source and generation guidance require square corners", () => {
  const web = read("client/web.ts").split("const VISUALIZE_ICONS_SVG =")[1].split("export type CrossImageMime")[0];
  const rich = read("client/rich-message.tsx").split("function InlineVizSegmentCard(")[1].split("function ExternalFence(")[0];
  assert.match(web, /@layer fanframe-geometry/);
  assert.doesNotMatch(web, /<rect\b[^>]*\br[xy]\s*=|stroke-line(?:cap|join)="round"/i);
  for (const match of web.matchAll(/(?:border(?:-[\w-]+)?-radius|\br[xy])\s*:\s*([^;}]+)/gi)) {
    assert.match(match[1].trim(), /^0(?:\s*!important)?$/i);
  }
  for (const source of [rich, read("client/visualize.tsx")]) {
    assert.match(source, /borderRadius:\s*0,/);
    for (const match of source.matchAll(/border\w*Radius:\s*([^,}]+)/g)) assert.equal(match[1].trim(), "0");
  }
  const server = read("index.server.ts");
  assert.match(server, /Use square corners.*SVG rect without rx\/ry.*Canvas rect/);
  assert.match(server, /HTML_PARAM_DESCRIPTION =[^;]*VISUALIZE_GEOMETRY/);
});

async function bundle() {
  try {
    const result = await build({
      stdin: { contents: 'export { mountVisualizeCard } from "./client/web";', resolveDir: root },
      bundle: true, write: false, platform: "browser", format: "iife", globalName: "FF",
      plugins: [{ name: "web-platform", setup(b) {
        b.onResolve({ filter: /^react-native$/ }, () => ({ path: "rn", namespace: "fixture" }));
        b.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({ contents: 'export const Platform={OS:"web"}' }));
      } }],
    });
    return result.outputFiles[0].text;
  } finally { await stop(); }
}

async function checkCard(browser, source, dark, width) {
  const page = await browser.newPage({ offline: true, deviceScaleFactor: 2,
    viewport: { width, height: 700 }, colorScheme: dark ? "dark" : "light" });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", err => errors.push(err.message));
  try {
    await page.setContent('<!doctype html><html lang="zh-CN"><body style="margin:0"><main><header>夜间观测站  /  示例数据</header><div id="host"></div></main></body></html>');
    await page.addScriptTag({ content: source });
    await page.evaluate(({ dark, html }) => {
      const colors = dark
        ? { background:"#1c1e23", foreground:"#eee5d6", muted:"#bbb7b1", border:"#373b44", accent:"#a4cccc" }
        : { background:"#fffefa", foreground:"#302d28", muted:"#69645e", border:"#d7d5ce", accent:"#336965" };
      const host = document.querySelector("#host");
      document.body.style.cssText = "margin:0;padding:12px;background:" + colors.background;
      document.querySelector("main").style.cssText = "border:1px solid " + colors.border;
      document.querySelector("header").style.cssText = "padding:8px 12px;font:600 13px/20px system-ui;color:" +
        colors.foreground + ";border-bottom:1px solid " + colors.border;
      window.detach = FF.mountVisualizeCard({ host, html, colors, isDark:dark, channel:"test",
        onHeight: height => { host.style.height = height + "px"; } });
    }, { dark, html:read("tests/visualize-fixture.html") });
    await page.waitForFunction(() => document.querySelector("#host").offsetHeight > 250);
    const iframe = page.locator("iframe");
    assert.equal(await iframe.getAttribute("sandbox"), "allow-scripts");
    assert.equal(await page.evaluate(async () => {
      const host = document.querySelector("#host");
      const before = host.style.height;
      await new Promise(resolve => {
        function received(event) {
          if (event.source !== window || event.data?.height !== 901) return;
          window.removeEventListener("message", received);
          resolve();
        }
        window.addEventListener("message", received);
        window.postMessage({ type: "paseo-fanframe:viz:height", channel: "test", height: 901 }, "*");
      });
      return host.style.height === before;
    }), true, "only the card's iframe may resize it");
    assert.equal(await iframe.evaluate(el => getComputedStyle(el).borderRadius), "0px");
    const frame = iframe.contentFrame();
    const content = frame.locator("#fanframe-visualize-content");
    const verify = async () => {
      const issues = await content.evaluate(root => {
        const issues = [];
        if (root.scrollWidth > root.clientWidth || root.scrollHeight > innerHeight) issues.push("overflow");
        for (const el of document.querySelectorAll("*")) {
          const css = getComputedStyle(el);
          if (css.borderRadius !== "0px") issues.push([el.outerHTML.slice(0,90), css.borderRadius]);
          if (el.matches("rect") && (parseFloat(css.rx) !== 0 || parseFloat(css.ry) !== 0)) issues.push("rounded rect");
          if (el.matches("rect,path") && (css.strokeLinecap !== "butt" || css.strokeLinejoin !== "miter")) issues.push("stroke");
        }
        if (getComputedStyle(root.querySelector(".key span"), "::before").borderRadius !== "0px") issues.push("legend");
        if (!root.querySelector(".metric").style.getPropertyPriority("flex-grow")) issues.push("unrelated styles");
        if (root.querySelector("canvas").getContext("2d").getImageData(0,0,1,1).data[3] !== 255) issues.push("canvas");
        const path = new Path2D();
        path.roundRect(0,0,10,10,5);
        if (!root.querySelector("canvas").getContext("2d").isPointInPath(path,1,1)) issues.push("Path2D");
        return issues;
      });
      assert.deepEqual(issues, []);
    };
    await verify();
    if (capture) {
      mkdirSync(shots, { recursive: true });
      await page.locator("body").screenshot({ path: join(shots, (dark ? "dark-" : "light-") + width + ".png") });
    }
    await frame.getByRole("checkbox").uncheck();
    assert.equal(await frame.locator(".row span").first().isVisible(), false);
    await frame.getByRole("checkbox").check();
    await frame.getByRole("slider").press("ArrowRight");
    assert.equal(await frame.locator("output").textContent(), "76%");
    await frame.getByRole("combobox").selectOption({ label:"升序" });
    assert.match(await frame.locator(".row").first().textContent(), /南湾/);
    await frame.getByRole("button").click();
    await frame.getByText("已重绘").waitFor();
    await verify();
    const previousHeight = await iframe.evaluate(el => el.offsetHeight);
    await content.evaluate(root => {
      root.insertAdjacentHTML("beforeend", '<div id="gauges" style="display:grid;grid-template-columns:auto 1fr;gap:10px;align-items:center;padding:14px">' +
        '<label for="p">采样进度</label><progress id="p" style="width:100%" value="0.64"></progress>' +
        '<label for="m">设备电量</label><meter id="m" style="width:100%" value="0.8"></meter></div>');
    });
    await page.waitForFunction(h => document.querySelector("#host").offsetHeight > h, previousHeight);
    await verify();
    for (const el of await frame.locator("progress,meter").all()) {
      assert.equal(await el.evaluate(node => getComputedStyle(node).appearance), "none");
    }
    if (capture && width === 760) {
      await frame.locator("#gauges").screenshot({ path: join(shots, (dark ? "dark" : "light") + "-gauges.png") });
    }
    assert.deepEqual(await content.evaluate(root => {
      root.insertAdjacentHTML("beforeend", '<svg><circle r="6"/><ellipse rx="9" ry="4"/></svg>');
      return ["circle","ellipse"].map(s => root.querySelector(s).getBBox().width);
    }), [12,18]);
    await page.evaluate(() => window.detach());
    assert.equal(await iframe.count(), 0);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
}

test("sandbox preserves square HTML, SVG and Canvas on load and redraw", async t => {
  const source = await bundle();
  const chrome = join(process.env.ProgramFiles ?? "", "Google/Chrome/Application/chrome.exe");
  const executablePath = process.env.KFL_CHROMIUM ||
    (!existsSync(chromium.executablePath()) && existsSync(chrome) ? chrome : undefined);
  const server = await chromium.launchServer({ headless:true, host:"127.0.0.1", port:0, executablePath });
  const child = server.process();
  const port = Number(new URL(server.wsEndpoint()).port);
  console.log(JSON.stringify({ purpose:"offline visualization tests", started:new Date(),
    pid:child.pid, port, command:child.spawnargs.join(" ") }));
  let browser;
  try {
    browser = await chromium.connect(server.wsEndpoint());
    for (const dark of [true,false]) for (const width of [760,390]) {
      await t.test((dark ? "dark " : "light ") + width, () => checkCard(browser,source,dark,width));
    }
  } finally {
    try { await browser?.close(); } finally { await server.close(); }
    assert.ok(child.exitCode !== null || child.signalCode !== null);
    await new Promise((resolve,reject) => {
      const probe = createServer();
      probe.once("error",reject);
      probe.listen(port,"127.0.0.1", () => probe.close(resolve));
    });
    console.log("Browser exited",child.pid,"released",port);
  }
});
