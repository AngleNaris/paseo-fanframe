import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { build } from "esbuild";

const root = fileURLToPath(new URL("..", import.meta.url));

async function loadWebHelpers() {
  const output = await build({
    stdin: {
      contents: `export {
        FANFRAME_COMFORT_BG_SPECS,
        parseOpaqueColorLuminance,
        isDarkColor,
        detectDarkModeFromClassList,
        resolveDarkModeFromSignals,
        resolveProsePolarity,
        syncFanframeThemeMode,
        readFanframePrefs,
      } from "./client/web";`,
      resolveDir: root,
    },
    bundle: true,
    write: false,
    platform: "node",
    format: "esm",
    plugins: [
      {
        name: "mock-react-native",
        setup(b) {
          b.onResolve({ filter: /^react-native$/ }, () => ({
            path: "react-native",
            namespace: "mock-rn",
          }));
          b.onLoad({ filter: /.*/, namespace: "mock-rn" }, () => ({
            contents: 'export const Platform = { OS: "web" };',
            loader: "js",
          }));
        },
      },
    ],
  });
  return import(
    "data:text/javascript;base64," +
      Buffer.from(output.outputFiles[0].contents).toString("base64")
  );
}

const web = await loadWebHelpers();

test("reading existing profiles preserves explicit choices, including the old defaults and zero", () => {
  const prevWindow = globalThis.window;
  try {
    for (const xhighlightChromaScale of [1, 0, 0.75]) {
      const saved = {
        comfortBg: "night", proseLayering: false, xhighlightTrial: false,
        xhighlightPreset: "hierarchy", xhighlightVoice: "sans", xhighlightScale: "balanced",
        xhighlightChromaScale, xhighlightHueShift: 0.25, xhighlightHueMirror: true,
        xhighlightAnchors: false, xhighlightNumberBleed: false,
        xhighlightNumberBleedRadius: 1.75, xhighlightNumberBleedStrength: 0,
        xhighlightBlockHierarchy: false, xhighlightDividers: false,
        xhighlightCues: false, xhighlightLamp: false,
      };
      let writes = 0;
      globalThis.window = {localStorage: {getItem: () => JSON.stringify(saved), setItem: () => writes++}};
      const prefs = web.readFanframePrefs();
      for (const [key, value] of Object.entries(saved)) assert.equal(prefs[key], value, key);
      assert.equal(writes, 0);
    }
  } finally {
    globalThis.window = prevWindow;
  }
});

test("xHighLight starts with the factory reading profile and sanitizes invalid prefs", () => {
  const prevWindow = globalThis.window;
  try {
    for (const [raw, expected, enabled] of [
      [null, true, true],
      ['{"proseLayering":false}', true, false],
      ['{"xhighlightTrial":"false"}', true, true],
      ['{"xhighlightTrial":false}', false, true],
      ['{"xhighlightTrial":true,"proseLayering":false}', true, false],
      ["invalid JSON", true, true],
    ]) {
      globalThis.window = {localStorage: {getItem: () => raw}};
      const prefs = web.readFanframePrefs();
      assert.equal(prefs.xhighlightTrial, expected);
      assert.equal(prefs.proseLayering, enabled);
      assert.equal(prefs.comfortBg, "auto");
      assert.equal(prefs.xhighlightPreset, "adaptive");
      assert.equal(prefs.xhighlightAnchors, true);
      assert.equal(prefs.xhighlightNumberBleed, true);
      assert.equal(prefs.xhighlightNumberBleedRadius, 1.25);
      assert.equal(prefs.xhighlightNumberBleedStrength, 1);
      assert.equal(prefs.xhighlightChromaScale, 1.35);
      assert.equal(prefs.xhighlightHueShift, 0);
      assert.equal(prefs.xhighlightHueMirror, false);
      assert.equal(prefs.xhighlightBlockHierarchy, true);
      assert.equal(prefs.xhighlightDividers, true);
      assert.equal(prefs.xhighlightScale, "auto");
      assert.equal(prefs.xhighlightVoice, "kaiti");
      assert.equal(prefs.xhighlightCues, true);
      assert.equal(prefs.xhighlightLamp, true);
    }

    globalThis.window = {
      localStorage: {
        getItem: () =>
          JSON.stringify({
            comfortBg: "neon-magenta",
            xhighlightTrial: true,
            xhighlightPreset: "unknown-preset",
            xhighlightScale: "giant",
            xhighlightVoice: "editorial",
            xhighlightAnchors: "no",
            xhighlightNumberBleed: false,
            xhighlightNumberBleedRadius: 9,
            xhighlightNumberBleedStrength: -1,
            xhighlightChromaScale: 2.8,
            xhighlightHueShift: 1.5,
            xhighlightHueMirror: true,
            xhighlightBlockHierarchy: false,
            xhighlightDividers: false,
            xhighlightCues: false,
            xhighlightLamp: false,
          }),
      },
    };
    const sanitized = web.readFanframePrefs();
    assert.equal(sanitized.comfortBg, "auto");
    assert.equal(sanitized.xhighlightTrial, true);
    assert.equal(sanitized.xhighlightPreset, "adaptive");
    assert.equal(sanitized.xhighlightScale, "auto");
    assert.equal(sanitized.xhighlightVoice, "kaiti");
    assert.equal(sanitized.xhighlightAnchors, true);
    assert.equal(sanitized.xhighlightNumberBleed, false);
    assert.equal(sanitized.xhighlightNumberBleedRadius, 4);
    assert.equal(sanitized.xhighlightNumberBleedStrength, 0);
    assert.equal(sanitized.xhighlightChromaScale, 1.5);
    assert.equal(sanitized.xhighlightHueShift, 0.5);
    assert.equal(sanitized.xhighlightHueMirror, true);
    assert.equal(sanitized.xhighlightBlockHierarchy, false);
    assert.equal(sanitized.xhighlightDividers, false);
    assert.equal(sanitized.xhighlightCues, false);
    assert.equal(sanitized.xhighlightLamp, false);
  } finally {
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
  }
});

test("comfortBg presets preserve valid eye-care palettes and resolve reading polarity across dark and light host themes", () => {
  const prevWindow = globalThis.window;
  try {
    assert.equal(web.resolveProsePolarity("auto", true), "dark");
    assert.equal(web.resolveProsePolarity("auto", false), "light");
    for (const id of ["paper", "parchment", "sage"]) {
      globalThis.window = { localStorage: { getItem: () => JSON.stringify({ comfortBg: id }) } };
      assert.equal(web.readFanframePrefs().comfortBg, id);
      assert.equal(web.resolveProsePolarity(id, true), "light");
      assert.equal(web.resolveProsePolarity(id, false), "light");
      assert.equal(web.isDarkColor(web.FANFRAME_COMFORT_BG_SPECS[id].bg), false);
      assert.equal(web.isDarkColor(web.FANFRAME_COMFORT_BG_SPECS[id].ink), true);
    }
    for (const id of ["night", "navy", "oled"]) {
      globalThis.window = { localStorage: { getItem: () => JSON.stringify({ comfortBg: id }) } };
      assert.equal(web.readFanframePrefs().comfortBg, id);
      assert.equal(web.resolveProsePolarity(id, true), "dark");
      assert.equal(web.resolveProsePolarity(id, false), "dark");
      assert.equal(web.isDarkColor(web.FANFRAME_COMFORT_BG_SPECS[id].bg), true);
      assert.equal(web.isDarkColor(web.FANFRAME_COMFORT_BG_SPECS[id].ink), false);
    }
  } finally {
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
  }
});

test("isDarkColor parses 3/4/6/8-digit hex, rgb/rgba, and hsl/hsla accurately", () => {
  assert.equal(web.isDarkColor("#fff"), false);
  assert.equal(web.isDarkColor("#ffff"), false);
  assert.equal(web.isDarkColor("#f7f8fa"), false);
  assert.equal(web.isDarkColor("#f7f8faff"), false);
  assert.equal(web.isDarkColor("rgb(247, 248, 250)"), false);
  assert.equal(web.isDarkColor("rgba(255 255 255 / 95%)"), false);
  assert.equal(web.isDarkColor("hsl(220, 20%, 97%)"), false);
  assert.equal(web.isDarkColor("hsla(0 0% 100% / 1)"), false);

  assert.equal(web.isDarkColor("#000"), true);
  assert.equal(web.isDarkColor("#1c1e23"), true);
  assert.equal(web.isDarkColor("rgb(24, 27, 26)"), true);
  assert.equal(web.isDarkColor("hsl(220, 14%, 12%)"), true);

  assert.equal(web.parseOpaqueColorLuminance("transparent"), null);
  assert.equal(web.parseOpaqueColorLuminance("rgba(0, 0, 0, 0)"), null);
  assert.equal(web.isDarkColor("transparent", false), false);
});

test("detectDarkModeFromClassList recognizes Paseo Unistyles light and dark root classes", () => {
  assert.equal(web.detectDarkModeFromClassList("light"), false);
  assert.equal(web.detectDarkModeFromClassList("pluginLight"), false);
  assert.equal(web.detectDarkModeFromClassList("dark pluginLight"), false);
  assert.equal(web.detectDarkModeFromClassList("dark"), true);
  assert.equal(web.detectDarkModeFromClassList("pluginDark"), true);
  assert.equal(web.detectDarkModeFromClassList("darkZinc"), true);
  assert.equal(web.detectDarkModeFromClassList("darkPureBlack"), true);
  assert.equal(web.detectDarkModeFromClassList("custom-app"), null);
});

test("resolveDarkModeFromSignals prefers Paseo theme signals over dark OS/body fallback", () => {
  assert.equal(
    web.resolveDarkModeFromSignals({
      rootSurface0: "#f7f8fa",
      surfaceBackgrounds: ["rgb(24, 27, 26)"],
      prefersDark: true,
    }),
    false,
  );
  assert.equal(
    web.resolveDarkModeFromSignals({
      rootSurface0: "",
      rootForeground: "#1e222a",
      surfaceBackgrounds: ["rgb(24, 27, 26)"],
      prefersDark: true,
    }),
    false,
  );
  assert.equal(
    web.resolveDarkModeFromSignals({
      rootColorScheme: "light",
      surfaceBackgrounds: ["rgb(24, 27, 26)"],
      prefersDark: true,
    }),
    false,
  );
  assert.equal(
    web.resolveDarkModeFromSignals({
      rootClassName: "pluginLight",
      surfaceBackgrounds: ["rgb(24, 27, 26)"],
      prefersDark: true,
    }),
    false,
  );
  assert.equal(
    web.resolveDarkModeFromSignals({
      surfaceBackgrounds: ["transparent", "rgba(0, 0, 0, 0)"],
      reactThemeDark: false,
      prefersDark: true,
    }),
    false,
  );
  assert.equal(
    web.resolveDarkModeFromSignals({
      rootSurface0: "#1c1e23",
      rootClassName: "pluginDark",
      prefersDark: false,
    }),
    true,
  );
});

test("syncFanframeThemeMode immediately updates data-fanframe-mode even without DOM mutations", () => {
  const attrs = new Map([["data-fanframe-mode", "dark"]]);
  const prevWindow = globalThis.window;
  const prevDocument = globalThis.document;
  let syncedHint = null;
  globalThis.document = {
    documentElement: {
      getAttribute: (k) => attrs.get(k) ?? null,
      setAttribute: (k, v) => attrs.set(k, v),
    },
  };
  globalThis.window = {
    __paseoFanframeWeb: {
      version: 9,
      refCount: 1,
      openFileInvokers: new Map(),
      reapply() {},
      syncMode(hint) {
        syncedHint = hint;
        if (typeof hint === "boolean") {
          attrs.set("data-fanframe-mode", hint ? "dark" : "light");
        }
      },
      teardown() {},
    },
  };
  try {
    web.syncFanframeThemeMode({ colors: { surface0: "#f7f8fa", foreground: "#1e222a" } });
    assert.equal(syncedHint, false);
    assert.equal(attrs.get("data-fanframe-mode"), "light");

    web.syncFanframeThemeMode({ colors: { surface0: "#1c1e23", foreground: "#d6ccbc" } });
    assert.equal(syncedHint, true);
    assert.equal(attrs.get("data-fanframe-mode"), "dark");
  } finally {
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
    if (prevDocument === undefined) delete globalThis.document;
    else globalThis.document = prevDocument;
  }
});
