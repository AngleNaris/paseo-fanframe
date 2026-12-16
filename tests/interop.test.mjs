import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, cpSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { build } from "esbuild";

const root = fileURLToPath(new URL("..", import.meta.url));
const watch = process.env.PASEO_WATCH_SOURCE ?? resolve(root, "../paseo-watch/plugin");
const fence = String.fromCharCode(96).repeat(3);
const media = (name, path) => [fence + name, JSON.stringify({ path }), fence].join("\n");
const marker = "[[fanframe-viz:chart-2]]";

async function bundle(contents) {
  const output = await build({ stdin: { contents, resolveDir: root }, bundle: true, write: false, platform: "node", format: "esm" });
  return import("data:text/javascript;base64," + Buffer.from(output.outputFiles[0].contents).toString("base64"));
}

const ff = await bundle('export * from "./shared/rich-message"; export * from "./client/rich-fence";');
test("FanFrame alone preserves Markdown and renders its own ordered media and chart", () => {
  const text = ["intro", media("fanframe-media", "/tmp/plot.png"), marker, "tail"].join("\n\n");
  assert.deepEqual(ff.parseRichMessageSegments(text).segments.map(s => s.kind), ["markdown", "media", "viz", "markdown"]);
  assert.equal(ff.parseRichMessageSegments(media("example-media", "/tmp/picture.png")), null);
  assert.equal(ff.parseRichMessageSegments(fence + "text\n" + marker + "\n" + fence), null);
  assert.equal(ff.parseRichMessageSegments("prose " + marker), null);
  assert.equal(ff.parseRichMessageSegments("![x](https://example.com/a.png)"), null);
});

test("first-result-wins host: same row mixes Watch media and FanFrame viz in either order", {
  skip: !process.env.PASEO_WATCH_SOURCE && !existsSync(watch) ? "Watch source not present" : false,
}, async () => {
  const { transformWatchMedia, registerRichFence, hasRichMarkerOwner } = await bundle(
    "export * from " + JSON.stringify(join(watch, "shared/timeline-media.ts").replaceAll("\\", "/")) + "; export * from " +
    JSON.stringify(join(watch, "client/rich-fence.ts").replaceAll("\\", "/")) + ";"
  );
  const block = media("watch-media", "C:/cache/chart-source.pdf");
  const text = ["intro", block, "between", marker, "tail"].join("\n\n");
  const fan = (text) => {
    const data = ff.parseRichMessageSegments(text);
    return data ? { items: [{ kind: ff.RICH_MESSAGE_TIMELINE_KIND, data }] } : undefined;
  };
  const first = (ordered, text) => ordered.reduce((winner, transform) => winner ?? transform(text), undefined);
  const watchOnA = text => transformWatchMedia(text, info => hasRichMarkerOwner(info, "a"));
  assert.equal(watchOnA(text).items[0].kind, "watch-rich-message");
  const removeMarker = ff.registerRichMarkerOwner("fanframe-viz", () => "a");
  assert.equal(hasRichMarkerOwner("fanframe-viz", "other"), false);
  try {
  for (const order of [[fan, watchOnA], [watchOnA, fan]]) {
    const winningRow = first(order, text).items[0];
    assert.equal(winningRow.kind, ff.RICH_MESSAGE_TIMELINE_KIND);
    assert.equal(ff.richMessageTimelineDataSchema.safeParse(winningRow.data).success, true);
    assert.deepEqual(winningRow.data.segments.map(s => s.kind), ["markdown", "fence", "markdown", "viz", "markdown"]);
    assert.equal(winningRow.data.segments[1].source, block);
    assert.equal(first(order, block).items[0].kind, "watch-rich-message");
  }
  } finally { removeMarker(); }
  assert.equal(await ff.resolveRichFence("watch-media", "a"), null);
  const A = () => null, B = () => null;
  let changes = 0;
  const unsubscribe = ff.subscribeRichFences(() => changes++);
  const removeA = registerRichFence("watch-media", async host => host === "a" ? A : null);
  const removeB = registerRichFence("watch-media", async host => host === "b" ? B : null);
  try {
    assert.equal(await ff.resolveRichFence("watch-media", "a"), A);
    assert.equal(await ff.resolveRichFence("watch-media", "b"), B);
    assert.equal(await ff.resolveRichFence("watch-media", "foreign"), null);
  } finally { removeA(); removeB(); unsubscribe(); }
  assert.equal(changes, 4);
  assert.equal(await ff.resolveRichFence("watch-media", "a"), null);
});

test("clean FanFrame store source compiles both entries with only host externals", async t => {
  const scratch = mkdtempSync(join(tmpdir(), "fanframe-clean-store-"));
  t.after(() => rmSync(scratch, { recursive: true, force: true }));
  for (const name of ["client", "server", "shared", "index.client.tsx", "index.server.ts", "paseo-plugin.json"]) {
    cpSync(join(root, name), join(scratch, name), { recursive: true });
  }
  assert.equal(existsSync(join(scratch, "node_modules")), false);
  const sdk = ["@getpaseo/plugin", "@getpaseo/plugin/client", "@getpaseo/plugin/client/ui", "@getpaseo/plugin/server"];
  for (const target of ["server", "client"]) {
    const client = target === "client";
    const result = await build({ absWorkingDir: scratch, entryPoints: [client ? "index.client.tsx" : "index.server.ts"],
      bundle: true, write: false, format: "cjs", platform: client ? "neutral" : "node",
      target: client ? "es2020" : "node20", jsx: "automatic", supported: client ? { "async-await": false } : {},
      external: [...sdk, "zod", ...(client ? ["react", "react/jsx-runtime", "react-native", "@tanstack/react-query"] : [])],
      metafile: true,
    });
    assert.ok(result.outputFiles[0].contents.length > 10000);
    const inputs = Object.keys(result.metafile.inputs);
    assert.equal(inputs.some(path => path.endsWith("vendor/xhighlight/index.js")), client);
    assert.ok(inputs.every(path => !path.includes("node_modules") && !path.startsWith((client ? "server" : "client") + "/")));
    assert.doesNotMatch(result.outputFiles[0].text, /@getpaseo\/client/);
  }
});

test("xHighLight vendor and FanFrame web CSS enforce strict zero border-radius geometry", () => {
  for (const rel of ["client/vendor/xhighlight/index.js", "client/web.ts"]) {
    const src = readFileSync(join(root, rel), "utf8");
    assert.doesNotMatch(src, /--xhl-radius/);
    for (const match of src.matchAll(/border-radius\s*:\s*([^;}"]+)/g)) {
      const val = match[1].trim().replace(/\s*!important$/i, "").trim();
      assert.equal(val, "0", `Non-zero border-radius "${match[0]}" in ${rel}`);
    }
  }
});
