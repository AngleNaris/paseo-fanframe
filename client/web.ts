import { Platform } from "react-native";
import {
  mount as mountReader,
  Scanner,
  sentences as splitReaderSentences,
  type Controller,
  type Preset as XHighlightPreset,
  type Scale as XHighlightScale,
  type Voice as XHighlightVoice,
} from "./vendor/xhighlight";
import {
  type CrossFileKind,
  MAX_CROSS_FILE_BYTES,
  inferCrossFileKind,
} from "../shared/cross-file";
import type { MediaKind } from "../shared/media";
import { type OpenLocalFileMode, normalizeOpenFileHref } from "../shared/open-file";

export interface WebOpenFileRequest {
  path: string;
  agentId?: string;
  workspaceId?: string;
}

export interface WebOpenFileResponse {
  ok: boolean;
  mode?: OpenLocalFileMode;
  blocked?: boolean;
  resolvedPath?: string;
  error?: string;
}

export type WebOpenFileInvoker = (req: WebOpenFileRequest) => Promise<WebOpenFileResponse>;

interface WebOpenFileEntry {
  serverId: string | null;
  loadServerId?: () => Promise<string | null>;
  resolveServerId: Promise<string | null> | null;
  invoke: WebOpenFileInvoker;
}

export type FanframeXHighlightPreset = Extract<
  XHighlightPreset,
  "hierarchy" | "adaptive" | "adaptive-v2" | "two-tone" | "numbers"
>;
export type FanframeXHighlightScale = XHighlightScale;
export type FanframeXHighlightVoice = XHighlightVoice;
export type FanframeComfortBg =
  | "auto"
  | "paper"
  | "parchment"
  | "sage"
  | "night"
  | "navy"
  | "oled";

export interface FanframeComfortBgSpec {
  readonly id: Exclude<FanframeComfortBg, "auto">;
  readonly label: string;
  readonly polarity: "light" | "dark";
  readonly bg: string;
  readonly ink: string;
  readonly muted: string;
  readonly surface1: string;
  readonly surface2: string;
  readonly rule: string;
  readonly lineStrong: string;
  readonly mixMid: string;
  readonly mixSoft: string;
}

export const FANFRAME_COMFORT_BG_SPECS: Readonly<
  Record<Exclude<FanframeComfortBg, "auto">, FanframeComfortBgSpec>
> = {
  paper: {
    id: "paper",
    label: "柔雾纸白（低眩光冷白 · #F3F5F8）",
    polarity: "light",
    bg: "#f3f5f8",
    ink: "#2f271e",
    muted: "#69625a",
    surface1: "#eaeef4",
    surface2: "#e3e8f0",
    rule: "rgba(47, 39, 30, 0.13)",
    lineStrong: "rgba(47, 39, 30, 0.22)",
    mixMid: "88%",
    mixSoft: "76%",
  },
  parchment: {
    id: "parchment",
    label: "暖纸羊皮（护眼暖书页 · #F4EFE6）",
    polarity: "light",
    bg: "#f4efe6",
    ink: "#2f271e",
    muted: "#655e53",
    surface1: "#ebe4d7",
    surface2: "#e4dccd",
    rule: "rgba(46, 38, 26, 0.14)",
    lineStrong: "rgba(46, 38, 26, 0.23)",
    mixMid: "88%",
    mixSoft: "76%",
  },
  sage: {
    id: "sage",
    label: "浅灰松绿（低饱和青绿 · #E7EFE9）",
    polarity: "light",
    bg: "#e7efe9",
    ink: "#1c2620",
    muted: "#536359",
    surface1: "#dce7df",
    surface2: "#d3e0d7",
    rule: "rgba(28, 38, 32, 0.13)",
    lineStrong: "rgba(28, 38, 32, 0.22)",
    mixMid: "88%",
    mixSoft: "76%",
  },
  night: {
    id: "night",
    label: "曜石夜墨（暖炭黑底 · #211F1D）",
    polarity: "dark",
    bg: "#211f1d",
    ink: "#ddd4c5",
    muted: "#9b9387",
    surface1: "#292623",
    surface2: "#2f2c28",
    rule: "rgba(221, 212, 197, 0.14)",
    lineStrong: "rgba(221, 212, 197, 0.23)",
    mixMid: "90%",
    mixSoft: "80%",
  },
  navy: {
    id: "navy",
    label: "深海蓝墨（静夜靛青 · #171E26）",
    polarity: "dark",
    bg: "#171e26",
    ink: "#d5dde8",
    muted: "#8b97a7",
    surface1: "#1e2732",
    surface2: "#232e3b",
    rule: "rgba(213, 221, 232, 0.14)",
    lineStrong: "rgba(213, 221, 232, 0.23)",
    mixMid: "90%",
    mixSoft: "80%",
  },
  oled: {
    id: "oled",
    label: "静谧纯黑（防光晕黑底 · #000000）",
    polarity: "dark",
    bg: "#000000",
    ink: "#cfcac0",
    muted: "#8a857d",
    surface1: "#0e1013",
    surface2: "#13161b",
    rule: "rgba(207, 202, 192, 0.15)",
    lineStrong: "rgba(207, 202, 192, 0.24)",
    mixMid: "90%",
    mixSoft: "80%",
  },
};

export interface FanframePrefs {
  sharpCorners: boolean;
  markdownPalette: boolean;
  comfortBg: FanframeComfortBg;
  proseLayering: boolean;
  xhighlightTrial: boolean;
  xhighlightPreset: FanframeXHighlightPreset;
  xhighlightAnchors: boolean;
  xhighlightNumberBleed: boolean;
  xhighlightNumberBleedRadius: number;
  xhighlightNumberBleedStrength: number;
  xhighlightChromaScale: number;
  xhighlightHueShift: number;
  xhighlightHueMirror: boolean;
  xhighlightBlockHierarchy: boolean;
  xhighlightDividers: boolean;
  xhighlightScale: FanframeXHighlightScale;
  xhighlightVoice: FanframeXHighlightVoice;
  xhighlightCues: boolean;
  xhighlightLamp: boolean;
  smoothMotion: boolean;
  crossImagePill: boolean;
  sidebarNavGrid: boolean;
  askQuestionPanel: boolean;
  openChatFilesWithDefaultApp: boolean;
}

const COMFORT_BGS = new Set<FanframeComfortBg>([
  "auto",
  "paper",
  "parchment",
  "sage",
  "night",
  "navy",
  "oled",
]);
const XHIGHLIGHT_PRESETS = new Set<FanframeXHighlightPreset>([
  "hierarchy",
  "adaptive",
  "adaptive-v2",
  "two-tone",
  "numbers",
]);
const XHIGHLIGHT_SCALES = new Set<FanframeXHighlightScale>([
  "auto",
  "compact",
  "balanced",
  "relaxed",
]);
const XHIGHLIGHT_VOICES = new Set<FanframeXHighlightVoice>([
  "auto",
  "sans",
  "kaiti",
]);

export const DEFAULT_PREFS: Readonly<FanframePrefs> = {
  sharpCorners: true,
  markdownPalette: true,
  comfortBg: "auto",
  proseLayering: true,
  xhighlightTrial: true,
  xhighlightPreset: "adaptive",
  xhighlightAnchors: true,
  xhighlightNumberBleed: true,
  xhighlightNumberBleedRadius: 1.25,
  xhighlightNumberBleedStrength: 1,
  xhighlightChromaScale: 1.35,
  xhighlightHueShift: 0,
  xhighlightHueMirror: false,
  xhighlightBlockHierarchy: true,
  xhighlightDividers: true,
  xhighlightScale: "auto",
  xhighlightVoice: "kaiti",
  xhighlightCues: true,
  xhighlightLamp: true,
  smoothMotion: true,
  crossImagePill: true,
  sidebarNavGrid: true,
  askQuestionPanel: true,
  openChatFilesWithDefaultApp: false,
};

const STORAGE_KEY = "paseo-fanframe:prefs:v1";
const STYLE_ATTR = "data-paseo-fanframe";
const MODE_ATTR = "data-fanframe-mode";
const PROSE_MODE_ATTR = "data-fanframe-prose-mode";
const BG_ATTR = "data-fanframe-bg";

export function resolveProsePolarity(
  comfortBg: FanframeComfortBg,
  hostDark: boolean,
): "dark" | "light" {
  if (comfortBg !== "auto") {
    return FANFRAME_COMFORT_BG_SPECS[comfortBg].polarity;
  }
  return hostDark ? "dark" : "light";
}

// Minimal DOM declarations so the plugin typechecks without adding "DOM" to tsconfig.json.
interface DomNode {
  readonly nodeType: number;
  readonly firstChild: DomNode | null;
  readonly nextSibling: DomNode | null;
  readonly previousSibling?: DomNode | null;
  readonly parentElement: DomElement | null;
}
interface DomText extends DomNode {
  readonly data: string;
}
interface DomElement extends DomNode {
  readonly isConnected: boolean;
  readonly tagName?: string;
  scrollTop: number;
  readonly scrollHeight: number;
  readonly clientHeight: number;
  textContent: string | null;
  readonly dataset: Record<string, string | undefined>;
  readonly style: {
    setProperty(name: string, value: string): void;
    removeProperty(name: string): void;
    getPropertyValue?(name: string): string;
  };
  readonly children?: ArrayLike<DomElement> & Iterable<DomElement>;
  matches(selector: string): boolean;
  closest(selector: string): DomElement | null;
  contains?(other: DomNode | null): boolean;
  querySelector(selector: string): DomElement | null;
  querySelectorAll(selector: string): Iterable<DomElement>;
  getBoundingClientRect(): { left: number; right: number; top: number; bottom: number; width: number; height: number };
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
  cloneNode?(deep?: boolean): DomElement;
  insertBefore?(newNode: DomElement, referenceNode: DomNode | null): DomElement;
  scrollTo?(...args: unknown[]): void;
  addEventListener(
    type: string,
    listener: (event: unknown) => void,
    options?: boolean | { passive?: boolean; capture?: boolean; once?: boolean },
  ): void;
  removeEventListener(
    type: string,
    listener: (event: unknown) => void,
    options?: boolean | { passive?: boolean; capture?: boolean; once?: boolean },
  ): void;
  animate?(
    keyframes: Array<Record<string, string | number>>,
    options: { duration: number; easing?: string; fill?: string },
  ): { cancel(): void; onfinish?: (() => void) | null; oncancel?: (() => void) | null };
  getAnimations?(): Array<{ cancel(): void }>;
  remove(): void;
  appendChild(child: DomElement): DomElement;
}
interface DomMutationRecord {
  readonly type: string;
  readonly attributeName: string | null;
  readonly target: DomNode;
  readonly addedNodes: Iterable<DomNode>;
  readonly removedNodes: Iterable<DomNode>;
  readonly previousSibling: DomNode | null;
  readonly nextSibling: DomNode | null;
}
interface DomMutationObserver {
  observe(target: DomNode, options: Record<string, boolean | string[]>): void;
  disconnect(): void;
}
interface DomIntersectionEntry {
  readonly target: DomElement;
  readonly isIntersecting: boolean;
}
interface DomIntersectionObserver {
  observe(target: DomElement): void;
  unobserve(target: DomElement): void;
  disconnect(): void;
}
interface DomStaticRange {
  readonly startContainer: DomNode;
  readonly startOffset: number;
  readonly endContainer: DomNode;
  readonly endOffset: number;
}
interface DomHighlight extends Iterable<DomStaticRange> {
  priority?: number;
  readonly size?: number;
  add(range: DomStaticRange): void;
  delete(range: DomStaticRange): void;
  clear?(): void;
}

declare const document: {
  readonly head: DomElement;
  readonly body: DomElement;
  readonly documentElement: DomElement;
  createElement(tag: string): DomElement;
  querySelector(selector: string): DomElement | null;
  querySelectorAll(selector: string): Iterable<DomElement>;
};
interface DomIdbRequest<T = unknown> {
  readonly result: T;
  readonly error: unknown;
  onsuccess: (() => void) | null;
  onerror: (() => void) | null;
}
interface DomIdbOpenRequest extends DomIdbRequest<DomIdbDatabase> {
  onupgradeneeded: (() => void) | null;
}
interface DomIdbObjectStore {
  get(key: string): DomIdbRequest<unknown>;
  put(value: unknown): DomIdbRequest<unknown>;
  delete(key: string): DomIdbRequest<unknown>;
  getAll(): DomIdbRequest<unknown[]>;
}
interface DomIdbTransaction {
  objectStore(name: string): DomIdbObjectStore;
  oncomplete: (() => void) | null;
  onerror: (() => void) | null;
  onabort: (() => void) | null;
}
interface DomIdbDatabase {
  readonly objectStoreNames: { contains(name: string): boolean };
  createObjectStore(name: string, options?: { keyPath: string }): DomIdbObjectStore;
  transaction(storeName: string, mode?: "readonly" | "readwrite"): DomIdbTransaction;
  close(): void;
}

interface FanframeWebSingleton {
  readonly version: number;
  refCount: number;
  openFileInvokers: Map<string | symbol, WebOpenFileEntry>;
  reapply: () => void;
  syncHost: () => void;
  syncMode?: (darkHint?: boolean) => void;
  syncPalette?: () => void;
  teardown: () => void;
}

declare const window: {
  __paseoFanframeWeb?: FanframeWebSingleton;
  readonly indexedDB?: {
    open(name: string, version?: number): DomIdbOpenRequest;
  };
  readonly location?: {
    readonly href?: string;
    readonly pathname?: string;
    readonly hash?: string;
    readonly search?: string;
  };
  readonly navigation?: {
    addEventListener(type: string, listener: () => void): void;
    removeEventListener(type: string, listener: () => void): void;
  };
  getSelection?(): {
    readonly isCollapsed?: boolean;
    toString(): string;
  } | null;
  readonly localStorage?: {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
  };
  readonly CSS?: {
    readonly highlights?: Map<string, DomHighlight>;
  };
  getComputedStyle?(el: DomElement): {
    display?: string;
    backgroundColor?: string;
    color?: string;
    colorScheme?: string;
    position?: string;
    overflowY?: string;
    opacity?: string;
    borderTopColor?: string;
    borderRightColor?: string;
    borderBottomColor?: string;
    borderLeftColor?: string;
    borderTopWidth?: string;
    getPropertyValue?(prop: string): string;
  };
  matchMedia?(query: string): {
    matches: boolean;
    addEventListener?(type: string, listener: () => void): void;
    removeEventListener?(type: string, listener: () => void): void;
  };
  requestAnimationFrame(cb: () => void): number;
  cancelAnimationFrame(id: number): void;
  setTimeout(cb: () => void, ms: number): number;
  clearTimeout(id: number): void;
  addEventListener(
    type: string,
    listener: (event: unknown) => void,
    options?: boolean | { passive?: boolean; capture?: boolean },
  ): void;
  removeEventListener(
    type: string,
    listener: (event: unknown) => void,
    options?: boolean | { passive?: boolean; capture?: boolean },
  ): void;
};
declare const navigator:
  | {
      readonly clipboard?: {
        writeText?(text: string): Promise<void>;
      };
    }
  | undefined;
declare const performance: { now(): number };
declare const URL: {
  createObjectURL(blob: unknown): string;
  revokeObjectURL(url: string): void;
};
declare const Blob: new (parts: Uint8Array[], options?: { type?: string }) => { readonly size: number; readonly type: string };
declare const TextDecoder: new (encoding?: string) => { decode(input: Uint8Array): string };
declare const TextEncoder: new () => { encode(input: string): Uint8Array };
interface DomWebFile {
  readonly name?: string;
  readonly type?: string;
  readonly size: number;
  arrayBuffer(): Promise<ArrayBuffer>;
}
interface DomImageElement {
  onload: (() => void) | null;
  onerror: (() => void) | null;
  src: string;
  readonly naturalWidth: number;
  readonly naturalHeight: number;
}
interface DomCanvasContext {
  drawImage(img: DomImageElement, dx: number, dy: number, dw: number, dh: number): void;
  getImageData(sx: number, sy: number, sw: number, sh: number): { readonly data: Uint8ClampedArray };
}
interface DomCanvasElement {
  width: number;
  height: number;
  getContext(type: "2d"): DomCanvasContext | null;
  toBlob(cb: (blob: { readonly type: string; arrayBuffer(): Promise<ArrayBuffer> } | null) => void, mime?: string, quality?: number): void;
}
interface DomInputElement extends DomElement {
  type: string;
  accept: string;
  multiple: boolean;
  readonly files: ArrayLike<DomWebFile> | null;
  click(): void;
}
declare const Image: new () => DomImageElement;
declare const MutationObserver: new (cb: (records: DomMutationRecord[]) => void) => DomMutationObserver;
declare const IntersectionObserver: new (
  cb: (entries: DomIntersectionEntry[]) => void,
  options?: { rootMargin?: string },
) => DomIntersectionObserver;
declare const StaticRange: new (init: {
  startContainer: DomText;
  startOffset: number;
  endContainer: DomText;
  endOffset: number;
}) => DomStaticRange;
declare const Highlight: new () => DomHighlight;

const PROSE_BLOCKS = "p,li,td,th,dt,dd";
const PROSE_EXCLUDED =
  'pre,code,kbd,samp,a,button,input,textarea,select,math,svg,[role="math"],.katex,.katex-display,[contenteditable],summary';
const PROSE_HIDDEN = '[hidden],[aria-hidden="true"]';
const PROSE_SEMANTIC = "strong,b,em,i,mark,del,s,strike,q,blockquote";
const PROSE_CJK_BREAK = /[，。！？；、：…]/;
const PROSE_ASCII_BREAK = /[.,;:!?]/;
const PROSE_ANY_BREAK = /[，。！？；、：….,;:!?]/;
const PROSE_SPACE = /\s/;
const PROSE_STOPS = "（(［[【〔〖〘〚｛{〈《「『＜";
const PROSE_ENDS = "）)］]】〕〗〙〛｝}〉》」』＞";
const PROSE_NAMES: ReadonlyArray<string | null> = [
  null,
  "paseo-fanframe-bracket",
  "paseo-fanframe-number",
  "paseo-fanframe-bright",
  "paseo-fanframe-soft",
  "paseo-fanframe-mid",
];
const PROSE_BUDGET = 16000;

let activePrefs: FanframePrefs = { ...DEFAULT_PREFS };
let activeTeardown: (() => void) | null = null;
let activeSyncMode: ((darkHint?: boolean) => void) | null = null;
let activeSyncPalette: (() => void) | null = null;
let lastReportedThemeDark: boolean | null = null;
const prefListeners = new Set<() => void>();

function normalizeHueShiftRatio(value: number): number {
  const mod = ((value % 1) + 1) % 1;
  return mod === 1 ? 0 : mod;
}

export function readSidebarPreference(key: "sidebar.view" | "@paseo:app-settings"): string | null {
  if (Platform.OS !== "web") return null;
  try {
    const scope = globalThis as { localStorage?: { getItem(key: string): string | null } };
    return scope.localStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

export function readFanframePrefs(): FanframePrefs {
  if (Platform.OS !== "web") return { ...DEFAULT_PREFS };
  try {
    const raw = window.localStorage?.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<FanframePrefs>;
    return {
      sharpCorners:
        typeof parsed.sharpCorners === "boolean" ? parsed.sharpCorners : DEFAULT_PREFS.sharpCorners,
      markdownPalette:
        typeof parsed.markdownPalette === "boolean"
          ? parsed.markdownPalette
          : DEFAULT_PREFS.markdownPalette,
      comfortBg:
        typeof parsed.comfortBg === "string" &&
        COMFORT_BGS.has(parsed.comfortBg as FanframeComfortBg)
          ? (parsed.comfortBg as FanframeComfortBg)
          : DEFAULT_PREFS.comfortBg,
      proseLayering:
        typeof parsed.proseLayering === "boolean"
          ? parsed.proseLayering
          : DEFAULT_PREFS.proseLayering,
      xhighlightTrial:
        typeof parsed.xhighlightTrial === "boolean" ? parsed.xhighlightTrial : DEFAULT_PREFS.xhighlightTrial,
      xhighlightPreset:
        typeof parsed.xhighlightPreset === "string" &&
        XHIGHLIGHT_PRESETS.has(parsed.xhighlightPreset as FanframeXHighlightPreset)
          ? (parsed.xhighlightPreset as FanframeXHighlightPreset)
          : DEFAULT_PREFS.xhighlightPreset,
      xhighlightAnchors:
        typeof parsed.xhighlightAnchors === "boolean"
          ? parsed.xhighlightAnchors
          : DEFAULT_PREFS.xhighlightAnchors,
      xhighlightNumberBleed:
        typeof parsed.xhighlightNumberBleed === "boolean"
          ? parsed.xhighlightNumberBleed
          : DEFAULT_PREFS.xhighlightNumberBleed,
      xhighlightNumberBleedRadius:
        typeof parsed.xhighlightNumberBleedRadius === "number" &&
        Number.isFinite(parsed.xhighlightNumberBleedRadius)
          ? Math.min(4, Math.max(0, parsed.xhighlightNumberBleedRadius))
          : DEFAULT_PREFS.xhighlightNumberBleedRadius,
      xhighlightNumberBleedStrength:
        typeof parsed.xhighlightNumberBleedStrength === "number" &&
        Number.isFinite(parsed.xhighlightNumberBleedStrength)
          ? Math.min(1.5, Math.max(0, parsed.xhighlightNumberBleedStrength))
          : DEFAULT_PREFS.xhighlightNumberBleedStrength,
      xhighlightChromaScale:
        typeof parsed.xhighlightChromaScale === "number" &&
        Number.isFinite(parsed.xhighlightChromaScale)
          ? Math.min(1.5, Math.max(0, parsed.xhighlightChromaScale))
          : DEFAULT_PREFS.xhighlightChromaScale,
      xhighlightHueShift:
        typeof parsed.xhighlightHueShift === "number" &&
        Number.isFinite(parsed.xhighlightHueShift)
          ? normalizeHueShiftRatio(parsed.xhighlightHueShift)
          : DEFAULT_PREFS.xhighlightHueShift,
      xhighlightHueMirror:
        typeof parsed.xhighlightHueMirror === "boolean"
          ? parsed.xhighlightHueMirror
          : DEFAULT_PREFS.xhighlightHueMirror,
      xhighlightBlockHierarchy:
        typeof parsed.xhighlightBlockHierarchy === "boolean"
          ? parsed.xhighlightBlockHierarchy
          : DEFAULT_PREFS.xhighlightBlockHierarchy,
      xhighlightDividers:
        typeof parsed.xhighlightDividers === "boolean"
          ? parsed.xhighlightDividers
          : DEFAULT_PREFS.xhighlightDividers,
      xhighlightScale:
        typeof parsed.xhighlightScale === "string" &&
        XHIGHLIGHT_SCALES.has(parsed.xhighlightScale as FanframeXHighlightScale)
          ? (parsed.xhighlightScale as FanframeXHighlightScale)
          : DEFAULT_PREFS.xhighlightScale,
      xhighlightVoice:
        typeof parsed.xhighlightVoice === "string" &&
        XHIGHLIGHT_VOICES.has(parsed.xhighlightVoice as FanframeXHighlightVoice)
          ? (parsed.xhighlightVoice as FanframeXHighlightVoice)
          : DEFAULT_PREFS.xhighlightVoice,
      xhighlightCues:
        typeof parsed.xhighlightCues === "boolean"
          ? parsed.xhighlightCues
          : DEFAULT_PREFS.xhighlightCues,
      xhighlightLamp:
        typeof parsed.xhighlightLamp === "boolean"
          ? parsed.xhighlightLamp
          : DEFAULT_PREFS.xhighlightLamp,
      smoothMotion:
        typeof parsed.smoothMotion === "boolean"
          ? parsed.smoothMotion
          : DEFAULT_PREFS.smoothMotion,
      crossImagePill:
        typeof parsed.crossImagePill === "boolean"
          ? parsed.crossImagePill
          : DEFAULT_PREFS.crossImagePill,
      sidebarNavGrid:
        typeof parsed.sidebarNavGrid === "boolean"
          ? parsed.sidebarNavGrid
          : DEFAULT_PREFS.sidebarNavGrid,
      askQuestionPanel:
        typeof parsed.askQuestionPanel === "boolean"
          ? parsed.askQuestionPanel
          : DEFAULT_PREFS.askQuestionPanel,
      openChatFilesWithDefaultApp:
        typeof parsed.openChatFilesWithDefaultApp === "boolean"
          ? parsed.openChatFilesWithDefaultApp
          : DEFAULT_PREFS.openChatFilesWithDefaultApp,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

const PALETTE_ONLY_PREF_KEYS: ReadonlySet<string> = new Set([
  "xhighlightChromaScale",
  "xhighlightHueShift",
  "xhighlightHueMirror",
]);

export function updateFanframePrefs(patch: Partial<FanframePrefs>): FanframePrefs {
  // Different hosts may load separate copies of the client bundle in the same window.
  const normalizedPatch: Partial<FanframePrefs> = { ...patch };
  if (typeof normalizedPatch.xhighlightChromaScale === "number" && Number.isFinite(normalizedPatch.xhighlightChromaScale)) {
    normalizedPatch.xhighlightChromaScale = Math.min(1.5, Math.max(0, normalizedPatch.xhighlightChromaScale));
  }
  if (typeof normalizedPatch.xhighlightHueShift === "number" && Number.isFinite(normalizedPatch.xhighlightHueShift)) {
    normalizedPatch.xhighlightHueShift = normalizeHueShiftRatio(normalizedPatch.xhighlightHueShift);
  }
  activePrefs = { ...readFanframePrefs(), ...normalizedPatch };
  if (Platform.OS === "web") {
    try {
      window.localStorage?.setItem(STORAGE_KEY, JSON.stringify(activePrefs));
    } catch {
      // Ignore storage quota or private-mode failures.
    }
    const patchKeys = Object.keys(normalizedPatch);
    const paletteOnly =
      patchKeys.length > 0 &&
      patchKeys.every((k) => PALETTE_ONLY_PREF_KEYS.has(k)) &&
      typeof window.__paseoFanframeWeb?.syncPalette === "function";
    if (paletteOnly) {
      window.__paseoFanframeWeb?.syncPalette?.();
    } else {
      window.__paseoFanframeWeb?.reapply();
    }
  }
  for (const listener of prefListeners) listener();
  return activePrefs;
}

export function subscribeFanframePrefs(listener: () => void): () => void {
  prefListeners.add(listener);
  return () => {
    prefListeners.delete(listener);
  };
}

export function parseOpaqueColorLuminance(raw: string | undefined): number | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (
    !trimmed ||
    trimmed === "transparent" ||
    trimmed === "none" ||
    trimmed === "initial" ||
    trimmed === "inherit"
  ) {
    return null;
  }

  if (trimmed.startsWith("#")) {
    const hex = trimmed.slice(1);
    let r: number;
    let g: number;
    let b: number;
    let a = 1;
    if (hex.length === 3 || hex.length === 4) {
      r = parseInt(hex[0]! + hex[0]!, 16);
      g = parseInt(hex[1]! + hex[1]!, 16);
      b = parseInt(hex[2]! + hex[2]!, 16);
      if (hex.length === 4) a = parseInt(hex[3]! + hex[3]!, 16) / 255;
    } else if (hex.length === 6 || hex.length === 8) {
      r = parseInt(hex.slice(0, 2), 16);
      g = parseInt(hex.slice(2, 4), 16);
      b = parseInt(hex.slice(4, 6), 16);
      if (hex.length === 8) a = parseInt(hex.slice(6, 8), 16) / 255;
    } else {
      return null;
    }
    if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b) || a <= 0.05) {
      return null;
    }
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  }

  const rgbMatch = trimmed.match(
    /^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/,
  );
  if (rgbMatch) {
    const r = Number(rgbMatch[1]);
    const g = Number(rgbMatch[2]);
    const b = Number(rgbMatch[3]);
    let a = 1;
    if (rgbMatch[4] !== undefined) {
      a = rgbMatch[4].endsWith("%") ? Number(rgbMatch[4].slice(0, -1)) / 100 : Number(rgbMatch[4]);
    }
    if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b) || !Number.isFinite(a) || a <= 0.05) {
      return null;
    }
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  }

  const hslMatch = trimmed.match(
    /^hsla?\(\s*([+-]?[\d.]+)(?:deg)?\s*[,\s]\s*([\d.]+)%\s*[,\s]\s*([\d.]+)%(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/,
  );
  if (hslMatch) {
    const h = ((Number(hslMatch[1]) % 360) + 360) % 360;
    const s = Number(hslMatch[2]) / 100;
    const l = Number(hslMatch[3]) / 100;
    let a = 1;
    if (hslMatch[4] !== undefined) {
      a = hslMatch[4].endsWith("%") ? Number(hslMatch[4].slice(0, -1)) / 100 : Number(hslMatch[4]);
    }
    if (!Number.isFinite(h) || !Number.isFinite(s) || !Number.isFinite(l) || !Number.isFinite(a) || a <= 0.05) {
      return null;
    }
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    let r1 = 0;
    let g1 = 0;
    let b1 = 0;
    if (h < 60) [r1, g1, b1] = [c, x, 0];
    else if (h < 120) [r1, g1, b1] = [x, c, 0];
    else if (h < 180) [r1, g1, b1] = [0, c, x];
    else if (h < 240) [r1, g1, b1] = [0, x, c];
    else if (h < 300) [r1, g1, b1] = [x, 0, c];
    else [r1, g1, b1] = [c, 0, x];
    const r = (r1 + m) * 255;
    const g = (g1 + m) * 255;
    const b = (b1 + m) * 255;
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  }

  return null;
}

export function isDarkColor(raw: string | undefined, fallback = true): boolean {
  const lum = parseOpaqueColorLuminance(raw);
  return lum === null ? fallback : lum < 0.5;
}

export function detectDarkModeFromClassList(classAttr: string | null | undefined): boolean | null {
  if (!classAttr) return null;
  const tokens = classAttr.trim().split(/\s+/).filter(Boolean);
  for (let i = tokens.length - 1; i >= 0; i--) {
    const token = tokens[i]!;
    if (token === "light" || token === "pluginLight" || /^light[A-Z]/.test(token)) {
      return false;
    }
    if (token === "dark" || token === "pluginDark" || /^dark[A-Z]/.test(token)) {
      return true;
    }
  }
  return null;
}

export interface ThemeDetectionSignals {
  readonly rootSurface0?: string;
  readonly rootBackground?: string;
  readonly rootForeground?: string;
  readonly rootColorScheme?: string;
  readonly rootClassName?: string | null;
  readonly surfaceBackgrounds?: ReadonlyArray<string | undefined>;
  readonly reactThemeDark?: boolean | null;
  readonly prefersDark?: boolean | null;
}

export function resolveDarkModeFromSignals(signals: ThemeDetectionSignals): boolean {
  for (const raw of [signals.rootSurface0, signals.rootBackground]) {
    const lum = parseOpaqueColorLuminance(raw);
    if (lum !== null) return lum < 0.5;
  }
  const fgLum = parseOpaqueColorLuminance(signals.rootForeground);
  if (fgLum !== null) return fgLum >= 0.5;

  const scheme = signals.rootColorScheme?.trim().toLowerCase();
  if (scheme === "light") return false;
  if (scheme === "dark") return true;

  const classDark = detectDarkModeFromClassList(signals.rootClassName);
  if (classDark !== null) return classDark;

  if (signals.surfaceBackgrounds) {
    for (const bg of signals.surfaceBackgrounds) {
      const lum = parseOpaqueColorLuminance(bg);
      if (lum !== null) return lum < 0.5;
    }
  }

  if (typeof signals.reactThemeDark === "boolean") {
    return signals.reactThemeDark;
  }

  if (typeof signals.prefersDark === "boolean") {
    return signals.prefersDark;
  }

  return true;
}

export function syncFanframeThemeMode(
  theme?: { readonly colors?: { readonly surface0?: string; readonly foreground?: string } } | null,
): void {
  if (Platform.OS !== "web") return;
  let darkHint: boolean | undefined;
  const surfaceLum = parseOpaqueColorLuminance(theme?.colors?.surface0);
  if (surfaceLum !== null) {
    darkHint = surfaceLum < 0.5;
  } else {
    const fgLum = parseOpaqueColorLuminance(theme?.colors?.foreground);
    if (fgLum !== null) darkHint = fgLum >= 0.5;
  }
  if (typeof darkHint === "boolean") {
    lastReportedThemeDark = darkHint;
  }
  window.__paseoFanframeWeb?.syncMode?.(darkHint);
}

function detectDarkMode(): boolean {
  try {
    // 1. Authoritative Paseo Unistyles theme CSS custom properties & classes on :root.
    const rootStyle = window.getComputedStyle?.(document.documentElement);
    const rootEl = document.querySelector("#root");
    const rootChild =
      rootEl?.firstChild && rootEl.firstChild.nodeType === 1
        ? (rootEl.firstChild as DomElement)
        : null;
    const candidates: Array<DomElement | null> = [
      rootChild,
      rootEl,
      document.documentElement,
      document.body,
      ...(activePrefs.comfortBg === "auto"
        ? [document.querySelector('[data-testid="agent-chat-scroll"]')]
        : []),
    ];
    const surfaceBackgrounds = candidates.map((el) =>
      el ? window.getComputedStyle?.(el)?.backgroundColor : undefined,
    );
    const prefersDark = window.matchMedia
      ? window.matchMedia("(prefers-color-scheme: dark)").matches
      : null;

    return resolveDarkModeFromSignals({
      rootSurface0: rootStyle?.getPropertyValue?.("--colors-surface0"),
      rootBackground: rootStyle?.getPropertyValue?.("--colors-background"),
      rootForeground: rootStyle?.getPropertyValue?.("--colors-foreground"),
      rootColorScheme: rootStyle?.getPropertyValue?.("--color-scheme"),
      rootClassName: document.documentElement.getAttribute("class"),
      surfaceBackgrounds,
      reactThemeDark: lastReportedThemeDark,
      prefersDark,
    });
  } catch {
    // Fallback to dark when computed style is unavailable.
  }
  return lastReportedThemeDark ?? true;
}

function buildProseSurfaceRules(): string {
  const presetRules = Object.values(FANFRAME_COMFORT_BG_SPECS)
    .map(
      (s) => `
html[${BG_ATTR}="${s.id}"] {
  --ff-prose-bg: ${s.bg};
  --ff-prose-ink: ${s.ink};
  --ff-prose-muted: ${s.muted};
  --ff-prose-surface1: ${s.surface1};
  --ff-prose-surface2: ${s.surface2};
  --ff-prose-rule: ${s.rule};
  --ff-prose-line-strong: ${s.lineStrong};
  --ff-mix-mid: ${s.mixMid};
  --ff-mix-soft: ${s.mixSoft};
}`,
    )
    .join("\n");

  return `
/* FanFrame: Eye-comfort reading surfaces & calibrated 3-tier perceptual brightness */
html[${PROSE_MODE_ATTR}="dark"] {
  --ff-prose-scheme: dark;
  --ff-prose-bg: #1c1e23;
  --ff-prose-ink: #d6ccbc;
  --ff-prose-muted: #9c9993;
  --ff-prose-surface1: #24272e;
  --ff-prose-surface2: #2a2e36;
  --ff-prose-rule: rgba(214, 204, 188, 0.14);
  --ff-prose-line-strong: rgba(214, 204, 188, 0.22);
  --ff-mix-mid: 90%;
  --ff-mix-soft: 80%;
}
html[${PROSE_MODE_ATTR}="light"] {
  --ff-prose-scheme: light;
  --ff-prose-bg: #f7f8fa;
  --ff-prose-ink: #282117;
  --ff-prose-muted: #69625a;
  --ff-prose-surface1: #ffffff;
  --ff-prose-surface2: #eef0f5;
  --ff-prose-rule: rgba(40, 33, 23, 0.16);
  --ff-prose-line-strong: rgba(40, 33, 23, 0.28);
  --ff-mix-mid: 88%;
  --ff-mix-soft: 76%;
}
${presetRules}
html[${PROSE_MODE_ATTR}] {
  --ff-tier-mid: color-mix(in oklab, var(--ff-prose-ink) var(--ff-mix-mid), var(--ff-prose-bg));
  --ff-tier-soft: color-mix(in oklab, var(--ff-prose-ink) var(--ff-mix-soft), var(--ff-prose-bg));
}
html[${MODE_ATTR}][${BG_ATTR}] [data-testid="agent-chat-scroll"] {
  background-color: var(--ff-prose-bg) !important;
  color: var(--ff-prose-ink) !important;
  color-scheme: var(--ff-prose-scheme) !important;
}
html[${MODE_ATTR}][${BG_ATTR}] [data-testid="agent-chat-scroll"] :is([data-testid="assistant-message"], [data-testid="fanframe-rich-message"]) .enrm-text :is(p, li, ul, ol, dl, dt, dd, td) {
  color: var(--ff-prose-ink) !important;
}
html[${MODE_ATTR}][${BG_ATTR}] [data-testid="agent-chat-scroll"] [data-testid="user-message"] > div > div:nth-child(2) {
  background-color: var(--ff-prose-surface2) !important;
  border-color: var(--ff-prose-rule) !important;
}
html[${MODE_ATTR}][${BG_ATTR}] [data-testid="agent-chat-scroll"] [data-testid="user-message"] :is(p, span) {
  color: var(--ff-prose-ink) !important;
}
html[${MODE_ATTR}][${BG_ATTR}] [data-testid="agent-chat-scroll"] [data-testid="user-message"] [data-testid="user-message-timestamp"],
html[${MODE_ATTR}][${BG_ATTR}] [data-testid="agent-chat-scroll"] :is([data-testid="turn-summary"], [data-testid="tool-call-badge"], [data-testid="tool-call-group"]) :is(span, svg) {
  color: var(--ff-prose-muted) !important;
}
html[${MODE_ATTR}][${BG_ATTR}] [data-testid="agent-chat-scroll"] :is([data-paseo-markdown-tag="pre"], pre) {
  background-color: var(--ff-prose-surface2) !important;
  border-color: var(--ff-prose-rule) !important;
}
html[${MODE_ATTR}="dark"][${PROSE_MODE_ATTR}="light"][${BG_ATTR}] [data-testid="agent-chat-scroll"] :is([data-paseo-markdown-tag="code"], pre > code):not(:is([data-paseo-markdown-tag="code"], code) *) {
  background-color: transparent !important;
  color: #dcd8cf;
  filter: invert(0.84) hue-rotate(180deg);
}
html[${MODE_ATTR}="light"][${PROSE_MODE_ATTR}="dark"][${BG_ATTR}] [data-testid="agent-chat-scroll"] :is([data-paseo-markdown-tag="code"], pre > code):not(:is([data-paseo-markdown-tag="code"], code) *) {
  background-color: transparent !important;
  color: #24292e;
  filter: invert(0.88) hue-rotate(180deg);
}
`;
}

const DARK_MARKDOWN_TOKENS = `
  --ff-accent: #916db0;
  --ff-ink-blue: #9cb8dc;
  --ff-ink-amber: #ddbc86;
  --ff-md-h1: #b9c9df;
  --ff-md-h1-border: rgba(185, 201, 223, 0.25);
  --ff-md-h2: #a4cccc;
  --ff-md-h2-border: rgba(164, 204, 204, 0.2);
  --ff-md-h3: #cbb7e1;
  --ff-md-minor-heading: #d6ccbc;
  --ff-md-bold: #c3aee0;
  --ff-md-italic: #dca8b9;
  --ff-md-code: #dfcd9a;
  --ff-md-code-bg: rgba(223, 205, 154, 0.1);
  --ff-md-code-border: rgba(223, 205, 154, 0.28);
  --ff-md-quote: #c3cbd8;
  --ff-md-quote-bg: rgba(145, 109, 176, 0.08);
  --ff-md-mark: #d9c68c;
  --ff-md-mark-bg: rgba(217, 198, 140, 0.22);
  --ff-md-deleted: #8b949e;
  --ff-md-deleted-line: #cf8188;
  --ff-md-ul-marker: #d2b489;
  --ff-md-ol-marker: #d3bb92;
  --ff-md-summary: #9bb8d9;
  --ff-md-summary-hover: #abc5e3;
  --ff-md-table-th: rgba(145, 109, 176, 0.12);
  --ff-md-kbd-text: #d6ccbc;
  --ff-md-kbd-bg: #21262d;
  --ff-md-kbd-border: #484f58;
  --ff-md-kbd-bottom: #565f6c;`;

const LIGHT_MARKDOWN_TOKENS = `
  --ff-accent: #6f4c91;
  --ff-ink-blue: #42658e;
  --ff-ink-amber: #815817;
  --ff-md-h1: hsl(214.74, 37.25%, 32%);
  --ff-md-h1-border: rgba(66, 101, 142, 0.22);
  --ff-md-h2: hsl(180, 28.17%, 32%);
  --ff-md-h2-border: rgba(58, 105, 105, 0.2);
  --ff-md-h3: hsl(268.57, 41.18%, 32%);
  --ff-md-minor-heading: hsl(218.18, 21.57%, 28%);
  --ff-md-bold: hsl(265.2, 44.64%, 32%);
  --ff-md-italic: hsl(340.38, 42.62%, 32%);
  --ff-md-code: hsl(44.35, 51.88%, 30%);
  --ff-md-code-bg: rgba(129, 88, 23, 0.08);
  --ff-md-code-border: rgba(129, 88, 23, 0.24);
  --ff-md-quote: hsl(217.14, 21.21%, 34%);
  --ff-md-quote-bg: rgba(111, 76, 145, 0.07);
  --ff-md-mark: hsl(45.19, 50.33%, 30%);
  --ff-md-mark-bg: rgba(180, 146, 62, 0.2);
  --ff-md-deleted: hsl(211.58, 8.92%, 38%);
  --ff-md-deleted-line: hsl(354.62, 44.83%, 32%);
  --ff-md-ul-marker: hsl(35.34, 44.79%, 32%);
  --ff-md-ol-marker: hsl(37.85, 42.48%, 32%);
  --ff-md-summary: hsl(211.94, 44.93%, 32%);
  --ff-md-summary-hover: hsl(212.14, 50%, 36%);
  --ff-md-table-th: rgba(111, 76, 145, 0.1);
  --ff-md-kbd-text: var(--ff-prose-ink, #282117);
  --ff-md-kbd-bg: #eef0f5;
  --ff-md-kbd-border: #c8cfd9;
  --ff-md-kbd-bottom: #aeb7c5;`;

// Paseo 0.21.5/6 PhoneListTopView and FloatingBar. The drawer can be mounted
// offscreen, so match its own landmarks rather than measuring viewport width.
function phoneSidebarStyles(): string {
  const phone = `html[${MODE_ATTR}] [data-testid="compact-shell"] [data-testid="leading-region-slot"]`;
  const top = `${phone} [data-testid="sidebar-phone-top-capsule"]`;
  const bar = `${phone} [data-testid="sidebar-floating-bar"]`;
  const create = `${bar} [data-testid="sidebar-global-new-workspace"]`;
  const tools = `:is(${top}, ${bar}) :is([data-testid="sidebar-display-preferences-menu"],
    [data-testid="sidebar-hosts-trigger"], [data-testid="sidebar-close"],
    [data-testid="sidebar-search"], [data-testid="sidebar-settings"], [data-testid="sidebar-more"])`;
  return `
${phone} div:has(> div > [data-testid="sidebar-phone-logo"]) {
  padding-top: 4px !important;
  margin-bottom: 0 !important;
}
${phone} div:has(> [data-testid="sidebar-phone-logo"]) {
  height: auto !important;
  min-height: 40px !important;
  padding-right: 8px !important;
}
${top},
${bar} div:has(> [data-testid="sidebar-search"]):has(> [data-testid="sidebar-settings"]) {
  background: transparent !important;
  box-shadow: none !important;
  border: 0 !important;
  padding: 0 !important;
  height: 40px !important;
}
${tools} svg {
  width: 19px !important;
  height: 19px !important;
}
${bar} div:has(> div > [data-testid="sidebar-global-new-workspace"]) {
  padding-inline: 8px 4px !important;
}
${phone} div:has(> div > [data-testid="sidebar-usage"]) {
  padding-block: 0 !important;
}
${phone} [data-testid="sidebar-usage"] {
  min-height: 34px !important;
}
${phone} div:has(> :is([data-testid="sidebar-plugins-header"],
    [data-testid="sidebar-pinned-section-header"], [data-testid="sidebar-workspaces-section-header"])) {
  padding-block: 7px !important;
  min-height: 30px !important;
}
${phone} div:has(> [data-testid="sidebar-plugins"]) {
  padding-block: 0 !important;
}
/* The native fade assumes opaque capsules. Keep the host's theme color
   solid under the controls, fading only over the optional list overhang. */
${bar} > div:has(> [data-testid="sidebar-floating-bar-scrim"]) {
  opacity: 1 !important;
}
${bar} [data-testid="sidebar-floating-bar-scrim"] svg:has(stop) {
  mask-image: linear-gradient(to bottom, transparent, black clamp(0px, 100% - 60px, 48px));
}
${bar} [data-testid="sidebar-floating-bar-scrim"] svg stop {
  stop-opacity: 1 !important;
}
/* Preserve the launcher's rotating glyph, press overlay and long-press anchor. */
${create} {
  border-color: transparent !important;
  background-color: transparent !important;
  box-shadow: none !important;
}
html[${MODE_ATTR}="dark"] [data-testid="sidebar-floating-bar"] { --ff-new-ink: #c3a0e0; }
html[${MODE_ATTR}="light"] [data-testid="sidebar-floating-bar"] { --ff-new-ink: #6f4c91; }
${create} svg, ${create} svg path {
  stroke: var(--ff-new-ink) !important;
  stroke-width: 2.25 !important;
}
:is(${tools}, ${create}, ${phone} [data-ff-sidebar-nav-press],
    ${phone} [data-testid="fanframe-workspace-tools"] [role="button"]):is(:focus-visible, :active) {
  background-color: rgba(145, 109, 176, 0.19) !important;
}
`;
}

function buildStylesheet(prefs: FanframePrefs): string {
  const parts: string[] = [];
  parts.push(buildProseSurfaceRules(), phoneSidebarStyles());

  parts.push(`
/* FanFrame: Clear context-window usage ring (composer bottom-right) */
html[${MODE_ATTR}="dark"] [data-testid="context-window-meter"] svg circle:first-of-type {
  stroke: rgba(214, 204, 188, 0.18) !important;
  stroke-width: 1.8 !important;
}
html[${MODE_ATTR}="light"] [data-testid="context-window-meter"] svg circle:first-of-type {
  stroke: rgba(30, 34, 42, 0.16) !important;
  stroke-width: 1.8 !important;
}
html[${MODE_ATTR}="dark"] [data-testid="context-window-meter"] svg circle[stroke-dasharray] {
  stroke-width: 2.3 !important;
}
html[${MODE_ATTR}="light"] [data-testid="context-window-meter"] svg circle[stroke-dasharray] {
  stroke-width: 2.3 !important;
}
html[${MODE_ATTR}="dark"] [data-testid="context-window-meter"] svg circle[stroke-dasharray]:not([stroke="#f59e0b" i]):not([stroke="#c64f43" i]):not([stroke="#b04138" i]) {
  stroke: #7ec4cf !important;
}
html[${MODE_ATTR}="light"] [data-testid="context-window-meter"] svg circle[stroke-dasharray]:not([stroke="#f59e0b" i]):not([stroke="#c64f43" i]):not([stroke="#b04138" i]) {
  stroke: #2f7480 !important;
}
html[${MODE_ATTR}="dark"] [data-testid="context-window-meter"] svg circle[stroke-dasharray][stroke="#c64f43" i] {
  stroke: #e06c65 !important;
}
html[${MODE_ATTR}="light"] [data-testid="context-window-meter"] svg circle[stroke-dasharray][stroke="#f59e0b" i] {
  stroke: #d97706 !important;
}
/* FanFrame: Never allow legacy collapse ghosts inside chat scroll (guards multi-host mixed versions) */
html[${MODE_ATTR}] [data-testid="agent-chat-scroll"] [data-ff-collapse-ghost="true"]:not([data-ff-collapse-drawer="true"]) {
  display: none !important;
}
/* FanFrame: Match sidebar project & workspace row height (28px) to top-left sidebar nav buttons */
html[${MODE_ATTR}] [data-testid^="sidebar-workspace-row-"],
html[${MODE_ATTR}] [data-testid^="sidebar-project-new-workspace-row-"] {
  min-height: 28px !important;
  padding-top: 4px !important;
  padding-bottom: 4px !important;
}
html[${MODE_ATTR}] [data-testid^="sidebar-project-row-"] {
  min-height: 28px !important;
  height: 28px !important;
  padding-top: 2px !important;
  padding-bottom: 2px !important;
  margin-bottom: 2px !important;
}
html[${MODE_ATTR}] [data-ff-project-title="true"] {
  color: var(--ff-project-color) !important;
}
`);

  if (prefs.sharpCorners) {
    // Both sidebar implementations render track, rotator and dot in that order.
    // Hidden rows have no measurable arc when the generic spinner probe runs.
    const sidebarRing = `html[${MODE_ATTR}] :is(
      [data-testid="fanframe-status-ring"],
      :is([data-testid^="sidebar-project-row-"], [data-testid^="sidebar-workspace-row-"]) [data-testid="status-ring"]
    )`;
    parts.push(`
/* FanFrame: Global sharp corners, opaque popups, non-outline focus */
html[${MODE_ATTR}] *,
html[${MODE_ATTR}] *::before,
html[${MODE_ATTR}] *::after {
  border-radius: 0 !important;
}
html[${MODE_ATTR}] ::-webkit-scrollbar-thumb,
html[${MODE_ATTR}] ::-webkit-scrollbar-track {
  border-radius: 0 !important;
}
html[${MODE_ATTR}] [role="menu"],
html[${MODE_ATTR}] [role="listbox"],
html[${MODE_ATTR}] [role="dialog"] {
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
}
html[${MODE_ATTR}] *:focus,
html[${MODE_ATTR}] *:focus-visible {
  outline: none !important;
  outline-width: 0 !important;
}
/* Keep the native track and dot. Only the mask angle changes, never the box. */
@property --ff-ring-angle {
  syntax: "<angle>";
  inherits: false;
  initial-value: 0deg;
}
@keyframes fanframe-sidebar-orbit {
  to { --ff-ring-angle: 360deg; }
}
${sidebarRing} > div:nth-child(2):nth-last-child(2) {
  display: none !important;
}
${sidebarRing} > div:nth-child(3):last-child {
  position: relative;
  overflow: visible;
}
${sidebarRing} > div:nth-child(3):last-child::before {
  content: "";
  position: absolute;
  inset: -3px;
  box-sizing: border-box;
  padding: 1.5px;
  background-color: inherit;
  opacity: 0.9;
  mask: conic-gradient(from var(--ff-ring-angle), transparent 230deg, #000 310deg),
        linear-gradient(#000 0 0) content-box;
  mask-composite: subtract;
  pointer-events: none;
}
@media (prefers-reduced-motion: no-preference) {
  ${sidebarRing} > div:nth-child(3):last-child::before {
    animation: fanframe-sidebar-orbit 900ms steps(27) infinite;
  }
}
/* FanFrame: Square-perimeter running status spinner (no skewed rotating border-top) */
@keyframes fanframe-square-orbit {
  from { transform: translate(-50%, -50%) rotate(0deg); }
  to { transform: translate(-50%, -50%) rotate(360deg); }
}
html[${MODE_ATTR}] [data-ff-tab-spinner="true"] {
  display: none !important;
}
html[${MODE_ATTR}] [data-ff-square-spinner="true"] {
  transform: none !important;
  overflow: hidden !important;
  contain: layout paint style !important;
  isolation: isolate !important;
}
html[${MODE_ATTR}] [data-ff-square-arc="true"] {
  border: 0 !important;
  box-sizing: border-box !important;
  background: transparent !important;
  position: relative !important;
  overflow: hidden !important;
  contain: layout paint !important;
  transform: translateZ(0) !important;
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  mask-composite: exclude;
  padding: 1.5px !important;
}
html[${MODE_ATTR}] [data-ff-square-arc="true"]::before {
  content: "" !important;
  position: absolute !important;
  top: 50% !important;
  left: 50% !important;
  width: 220% !important;
  height: 220% !important;
  background: conic-gradient(from 0deg, transparent 0deg 230deg, var(--ff-spinner-color, #5caaf6) 310deg 360deg) !important;
  will-change: transform !important;
  animation: fanframe-square-orbit 900ms linear infinite !important;
  pointer-events: none !important;
}
@media (prefers-reduced-motion: reduce) {
  html[${MODE_ATTR}] [data-ff-square-arc="true"]::before {
    animation: none !important;
  }
}
/* FanFrame: Anchor scroll-to-bottom button to bottom-right aligned with composer */
html[${MODE_ATTR}] [data-ff-scroll-host="true"] {
  align-items: flex-end !important;
  padding-right: var(--ff-scroll-right, 20px) !important;
  pointer-events: none !important;
}
html[${MODE_ATTR}] [data-testid="scroll-to-bottom-button"] {
  pointer-events: auto !important;
  width: 36px !important;
  height: 36px !important;
  border: 1px solid rgba(255, 255, 255, 0.14) !important;
}
html[${MODE_ATTR}="light"] [data-testid="scroll-to-bottom-button"] {
  border-color: rgba(30, 34, 42, 0.16) !important;
}
`);
  }

  if (prefs.markdownPalette) {
    parts.push(`
/* FanFrame: Low-saturation Markdown hierarchy (dark & light adaptive, plus comfort reading surface polarity) */
html[${MODE_ATTR}="dark"],
html[${PROSE_MODE_ATTR}="dark"] [data-testid="agent-chat-scroll"] {${DARK_MARKDOWN_TOKENS}
}
html[${MODE_ATTR}="light"],
html[${PROSE_MODE_ATTR}="light"] [data-testid="agent-chat-scroll"] {${LIGHT_MARKDOWN_TOKENS}
}
html[${MODE_ATTR}] h1,
html[${MODE_ATTR}] [role="heading"][aria-level="1"] {
  color: var(--ff-md-h1) !important;
  border-bottom: 1px solid var(--ff-md-h1-border) !important;
  padding-bottom: 0.28em !important;
}
html[${MODE_ATTR}] h2,
html[${MODE_ATTR}] [role="heading"][aria-level="2"] {
  color: var(--ff-md-h2) !important;
  border-bottom: 1px solid var(--ff-md-h2-border) !important;
  padding-bottom: 0.22em !important;
}
html[${MODE_ATTR}] h3,
html[${MODE_ATTR}] [role="heading"][aria-level="3"] {
  color: var(--ff-md-h3) !important;
}
html[${MODE_ATTR}] h4,
html[${MODE_ATTR}] h5,
html[${MODE_ATTR}] h6,
html[${MODE_ATTR}] [role="heading"][aria-level="4"],
html[${MODE_ATTR}] [role="heading"][aria-level="5"],
html[${MODE_ATTR}] [role="heading"][aria-level="6"] {
  color: var(--ff-md-minor-heading) !important;
}
html[${MODE_ATTR}] strong,
html[${MODE_ATTR}] b {
  color: var(--ff-md-bold) !important;
  font-weight: 600 !important;
}
html[${MODE_ATTR}] em,
html[${MODE_ATTR}] i {
  color: var(--ff-md-italic) !important;
  font-style: italic !important;
}
html[${MODE_ATTR}] strong em,
html[${MODE_ATTR}] em strong,
html[${MODE_ATTR}] b i,
html[${MODE_ATTR}] i b {
  color: var(--ff-md-italic) !important;
}
html[${MODE_ATTR}] del,
html[${MODE_ATTR}] s,
html[${MODE_ATTR}] strike {
  color: var(--ff-md-deleted) !important;
  text-decoration: line-through !important;
  text-decoration-color: var(--ff-md-deleted-line) !important;
}
html[${MODE_ATTR}] a {
  color: var(--ff-ink-blue) !important;
}
html[${MODE_ATTR}] code:not(:where(pre *,code *,kbd *,samp *,button *,[role="button"] *)) {
  color: var(--ff-md-code) !important;
  background: var(--ff-md-code-bg) !important;
  border: 1px solid var(--ff-md-code-border) !important;
  padding: .12em .36em .08em !important;
}
html[${MODE_ATTR}] blockquote {
  border-left: 3px solid var(--ff-accent) !important;
  background-color: var(--ff-md-quote-bg) !important;
  color: var(--ff-md-quote) !important;
  padding: 0.55em 0.9em !important;
}
html[${MODE_ATTR}] blockquote :where(p, li) {
  color: var(--ff-md-quote) !important;
}
html[${MODE_ATTR}] mark {
  background: var(--ff-md-mark-bg) !important;
  color: var(--ff-md-mark) !important;
  padding: .06em .28em .1em !important;
}
html[${MODE_ATTR}] kbd {
  font-family: var(--xhl-mono, ui-monospace, "Cascadia Mono", "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace) !important;
  color: var(--ff-md-kbd-text) !important;
  background: var(--ff-md-kbd-bg) !important;
  border: 1px solid var(--ff-md-kbd-border) !important;
  border-bottom: 2px solid var(--ff-md-kbd-bottom) !important;
  padding: .14em .42em .04em !important;
  font-size: 0.83em !important;
  line-height: 1 !important;
}
html[${MODE_ATTR}] hr {
  border: none !important;
  border-top: 1px solid color-mix(in srgb, var(--ff-accent) 30%, transparent) !important;
}
html[${MODE_ATTR}] details:not(.ff-reader *) {
  border-left: 2px solid color-mix(in srgb, var(--ff-md-summary) 40%, transparent) !important;
  padding-left: 0.75rem !important;
}
html[${MODE_ATTR}] details:not(.ff-reader *) > summary {
  color: var(--ff-md-summary) !important;
  font-weight: 600 !important;
}
html[${MODE_ATTR}] details:not(.ff-reader *) > summary:hover {
  color: var(--ff-md-summary-hover) !important;
}
html[${MODE_ATTR}] th {
  background: var(--ff-md-table-th) !important;
  color: var(--ff-md-h3) !important;
}
html[${MODE_ATTR}] ul > li::marker {
  color: var(--ff-md-ul-marker) !important;
  font-weight: 600 !important;
}
html[${MODE_ATTR}] ol > li::marker {
  color: var(--ff-md-ol-marker) !important;
  font-weight: 600 !important;
}
html[${MODE_ATTR}] li input[type="checkbox"] {
  font-size: inherit !important;
  vertical-align: -0.14em !important;
  accent-color: var(--ff-accent) !important;
}
`);
  }

  const chatScope = ':is([data-testid="assistant-message"], [data-testid="fanframe-rich-message"]) .enrm-text';
  const xhlSafe =
    ':not(:where(.enrm-admonition, .enrm-admonition *, [data-paseo-markdown-tag="pre"], [data-paseo-markdown-tag="pre"] *, [data-paseo-markdown-ignore], [data-paseo-markdown-ignore] *, [data-testid^="fanframe-media-"] *, [data-testid^="fanframe-rich-viz"] *, [data-testid^="fanframe-ask-question-"] *, [data-testid^="fanframe-custom-"] *, [data-xhl-ignore], [data-xhl-ignore] *))';
  const prose = `html[${PROSE_MODE_ATTR}] [data-testid="agent-chat-scroll"] ${chatScope}`;
  if (prefs.proseLayering || prefs.xhighlightTrial) {
    // Auto follows the host surface, but its inline paragraph color can still be cold blue.
    parts.push(`
html[${PROSE_MODE_ATTR}="light"]:not([${BG_ATTR}]) [data-testid="agent-chat-scroll"] ${chatScope} :is(p, li, dt, dd, td):not(blockquote *, pre *, button *)${xhlSafe} {
  color: var(--ff-prose-ink) !important;
}
`);
  }
  if (prefs.markdownPalette || (prefs.xhighlightTrial && prefs.xhighlightBlockHierarchy)) {
    const textLink = `${prose} a:any-link:not(:where(button, [role="button"], [role="doc-noteref"], sup > a, :has(> :is(img, code):only-child)))${xhlSafe}`;
    const codeLink = `${prose} a:any-link:has(> code:only-child):not(:where(button, [role="button"]))${xhlSafe}`;
    const inlineText = `html[${PROSE_MODE_ATTR}] :is(.enrm-text, .ff-reader-text, .pw-bc-rich, [id="paseo-watch-project-thread"])`;
    const inlineSafe =
      ':not(:where([data-paseo-markdown-tag="pre"], [data-paseo-markdown-tag="pre"] *, [data-paseo-markdown-ignore], [data-paseo-markdown-ignore] *, [data-testid^="fanframe-media-"] *, [data-testid^="fanframe-rich-viz"] *, [data-xhl-ignore], [data-xhl-ignore] *))';
    const fragment = ':not(:where(pre *, code *, kbd *, samp *, button *, [role="button"] *))';
    parts.push(`
/* Paseo sets inline font styles and a global UI face. Match the font whose cap height sets the offset. */
${inlineText} :is(code,samp,kbd)${fragment}${inlineSafe} {
  font-family: var(--xhl-mono, var(--xhl-mono-stack, ui-monospace, "Cascadia Mono", "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace)) !important;
  font-size: .875em !important;
  line-height: 1 !important;
  vertical-align: .1em !important;
  vertical-align: max(1.1px, .4em - .5cap) !important;
}
${inlineText} code${fragment}${inlineSafe} {
  padding-block: .12em .08em !important;
}
${inlineText} kbd${fragment}${inlineSafe} {
  font-size: .83em !important;
  vertical-align: .11em !important;
  vertical-align: max(.11em, .425em - .5cap) !important;
  padding-block: .14em .04em !important;
}
${inlineText} mark${fragment}${inlineSafe} {
  padding-block: .06em .1em !important;
}
${textLink} {
  text-decoration-line: underline !important;
  text-underline-offset: .22em !important;
  text-decoration-thickness: 1px !important;
  text-decoration-color: var(--xhl-link-line, color-mix(in srgb, currentColor 76%, transparent)) !important;
}
${textLink}:is(:hover, :focus) {
  text-decoration-color: currentColor !important;
}
${codeLink} {
  text-decoration-line: none !important;
}
${codeLink}:is(:hover, :focus) > code {
  border-color: currentColor !important;
}
`);
  }

  if (prefs.xhighlightTrial) {
    const xhlRoot = `:is(${READER_ROOTS})[data-xhl-theme]`;
    const xhlScope = `:is(${chatScope}, .ff-reader-text)`;
    const xhlReply = `${xhlRoot} ${xhlScope}`;
    parts.push(`
/* Bridge xHighLight v2.4 Scheme E semantic palette, live OKLCH hue/chroma transform (zero rescan), unified sans + Kaiti quote accent, zero tracking, script-aware leading, NightGarden diamond rule motifs (left rail limited to blockquotes), constant-lightness OKLCH numberBleed halo, mixed media layout, three-line tables, calibrated 3-tier cyclic brightness & lantern while keeping host column width and code/link/card boundaries. */
html[${PROSE_MODE_ATTR}],
${xhlRoot} {
  --xhl-ink: var(--ff-prose-ink);
  --xhl-surface: var(--ff-prose-bg);
  --xhl-rule: var(--ff-prose-rule);
  --xhl-line-strong: color-mix(in srgb, var(--ff-prose-ink) 29%, transparent);
  --xhl-caption: var(--ff-prose-muted);
  --xhl-div-line: color-mix(in srgb, var(--ff-prose-ink) 28%, transparent);
  --xhl-div-dot: color-mix(in srgb, var(--ff-prose-ink) 56%, transparent);
  --xhl-orn-fill: var(--ff-prose-bg);
  --xhl-orn-corner: color-mix(in srgb, var(--ff-prose-ink) 38%, transparent);
  --xhl-row-alt: color-mix(in srgb, var(--ff-prose-ink) 2.6%, transparent);
}
html[${PROSE_MODE_ATTR}] ${xhlRoot} {
  /* The paragraph cycle and number halo must use the reader's actual ink steps. */
  --ff-tier-mid: var(--xhl-step-ink);
  --ff-tier-soft: var(--xhl-dim-ink);
  --ff-md-h1: var(--xhl-h1);
  --ff-md-h1-border: var(--xhl-rule, var(--xhl-rule-ink));
  --ff-md-h2: var(--xhl-h2);
  --ff-md-h2-border: var(--xhl-rule, var(--xhl-rule-ink));
  --ff-md-h3: var(--xhl-h3);
  --ff-md-minor-heading: var(--xhl-h4);
  --ff-md-bold: var(--xhl-strong-ink);
  --ff-md-italic: var(--xhl-em-ink);
  --ff-md-code: var(--xhl-code-ink);
  --ff-md-code-bg: var(--xhl-code-fill);
  --ff-md-code-border: color-mix(in srgb, var(--xhl-code-ink) 32%, transparent);
  --ff-md-quote: var(--xhl-quote-ink);
  --ff-md-quote-bg: var(--xhl-quote-fill);
  --ff-md-mark: var(--xhl-mark-ink);
  --ff-md-mark-bg: var(--xhl-mark-fill);
  --ff-md-table-th: color-mix(in srgb, var(--xhl-h1) 9%, transparent);
  --ff-md-ul-marker: var(--xhl-marker-ink);
  --ff-md-ol-marker: var(--xhl-marker-ink);
  --ff-ink-blue: var(--xhl-link-ink);
}
html[${PROSE_MODE_ATTR}] ${xhlRoot}:is([data-xhl-rhythm="three-stop"], [data-xhl-rhythm="two-sentence"]) {
  --ff-tier-mid: var(--xhl-mid-ink);
  --ff-tier-soft: var(--xhl-soft-ink);
}
/* Chromium can drop the hue of #2f271e in a relative OKLCH conversion.
   Keep the paper ink's 74° hue from xHighLight's palette for both steps. */
@supports (color: oklch(from black l c h)) {
  html:is([${BG_ATTR}="paper"], [${BG_ATTR}="parchment"]) ${xhlRoot}:not([data-ff-reader-preview])[data-xhl-rhythm="adaptive"],
  ${xhlRoot}:is([data-ff-paper="paper"],[data-ff-paper="parchment"])[data-xhl-rhythm="adaptive"] {
    --xhl-step-ink: oklch(from var(--xhl-primary) calc(l + var(--xhl-d1)) c 74);
    --xhl-dim-ink: oklch(from var(--xhl-primary) calc(l + var(--xhl-d2)) c 74);
  }
}
${xhlRoot}::highlight(paseo-fanframe-summary-number) {
  color: var(--xhl-number, var(--xhl-n));
}
${xhlRoot}::highlight(paseo-fanframe-cycle-mid) {
  color: var(--ff-tier-mid);
}
${xhlRoot}::highlight(paseo-fanframe-cycle-soft) {
  color: var(--ff-tier-soft);
}
${xhlRoot}::highlight(paseo-fanframe-nb-s1) { color: var(--xhl-nb-s1); }
${xhlRoot}::highlight(paseo-fanframe-nb-s2) { color: var(--xhl-nb-s2); }
${xhlRoot}::highlight(paseo-fanframe-nb-s3) { color: var(--xhl-nb-s3); }
${xhlRoot}::highlight(paseo-fanframe-nb-s4) { color: var(--xhl-nb-s4); }
${xhlRoot}::highlight(paseo-fanframe-nb-d1) { color: var(--xhl-nb-d1); }
${xhlRoot}::highlight(paseo-fanframe-nb-d2) { color: var(--xhl-nb-d2); }
${xhlRoot}::highlight(paseo-fanframe-nb-d3) { color: var(--xhl-nb-d3); }
${xhlRoot}::highlight(paseo-fanframe-nb-d4) { color: var(--xhl-nb-d4); }
@media print, (forced-colors: active) {
  ${xhlRoot}::highlight(paseo-fanframe-summary-number),
  ${xhlRoot}::highlight(paseo-fanframe-cycle-mid),
  ${xhlRoot}::highlight(paseo-fanframe-cycle-soft),
  ${xhlRoot}::highlight(paseo-fanframe-nb-s1),
  ${xhlRoot}::highlight(paseo-fanframe-nb-s2),
  ${xhlRoot}::highlight(paseo-fanframe-nb-s3),
  ${xhlRoot}::highlight(paseo-fanframe-nb-s4),
  ${xhlRoot}::highlight(paseo-fanframe-nb-d1),
  ${xhlRoot}::highlight(paseo-fanframe-nb-d2),
  ${xhlRoot}::highlight(paseo-fanframe-nb-d3),
  ${xhlRoot}::highlight(paseo-fanframe-nb-d4) {
    color: CanvasText;
  }
  ${xhlRoot}[data-xhl-hierarchy] ${xhlScope} [data-paseo-markdown-tag="pre"]::after {
    display: none !important;
  }
}
${xhlRoot}:focus,
${xhlRoot}:focus-visible {
  outline: none !important;
  box-shadow: none !important;
}
/* Avoid main-thread opacity transitions across hundreds of offscreen chat blocks on hover/scroll. */
${xhlRoot}[data-xhl-lamp] [data-xhl-block] {
  transition: none !important;
}
${xhlRoot}::-webkit-scrollbar-thumb,
${xhlRoot} *::-webkit-scrollbar-thumb {
  border-radius: 0 !important;
}
${xhlRoot} :is(h1, h2, h3, h4, h5, h6, p, blockquote, ul, ol, dl, figure, table, pre, hr, .table-wrap, .footnotes, [role="doc-endnotes"], [data-footnotes]) {
  max-inline-size: 100% !important;
}
/* Pre-apply baseline paragraph/list typography before xHighLight marks [data-xhl-block] so newly mounted virtualized rows keep stable heights and avoid host ResizeObserver flushSync cascades. */
${xhlReply} p:not([data-xhl-media])${xhlSafe},
${xhlReply} p[data-xhl-block][data-xhl-type] {
  line-height: var(--xhl-leading, var(--xhl-auto-leading, 1.8)) !important;
  letter-spacing: var(--xhl-tracking, normal);
}
${xhlReply} p:not([data-xhl-media]):not(:last-child)${xhlSafe},
${xhlReply} p[data-xhl-block][data-xhl-type]:not([data-xhl-media]):not(:last-child) {
  margin-bottom: var(--xhl-gap, var(--xhl-auto-gap, 1.36em)) !important;
}
${xhlRoot}[data-xhl-dividers] ${xhlScope} p[data-xhl-block][data-xhl-type][data-xhl-div-prev]:not([data-xhl-media]):not(:empty) {
  margin-bottom: var(--xhl-divider-gap, calc(var(--xhl-gap, var(--xhl-auto-gap, 1.36em)) * 0.62)) !important;
}
${xhlReply} :is(td, th)${xhlSafe},
${xhlReply} :is(td, th)[data-xhl-block][data-xhl-type] {
  line-height: 1.55 !important;
  letter-spacing: 0 !important;
  font-variant-numeric: tabular-nums;
}
${xhlReply} :is(td, th)[data-xhl-block][data-xhl-type]:is([data-xhl-latin], :lang(en)) {
  line-height: 1.4 !important;
}
${xhlRoot}:not([data-xhl-voice]) ${xhlScope} :is(p, li, dt, dd, td, th)${xhlSafe} {
  font-family: var(--xhl-punct, "xhl-punctuation"), var(--xhl-apos, "xhl-apostrophe"), var(--xhl-sans-stack) !important;
}
${xhlRoot}[data-xhl-voice] ${xhlScope} :is(p, li, dt, dd)${xhlSafe} {
  font-family: var(--xhl-punct, "xhl-punctuation"), var(--xhl-apos, "xhl-apostrophe"), var(--xhl-body-font) !important;
}
${xhlRoot}[data-xhl-voice] ${xhlScope} :is(td, th)${xhlSafe} {
  font-family: "xhl-punctuation", "xhl-apostrophe", var(--xhl-sans, var(--xhl-sans-stack)) !important;
}
${xhlRoot}[data-xhl-voice] ${xhlScope} :is(h1, h2, h3, h4, h5, h6)${xhlSafe} {
  font-family: var(--xhl-head-punct, "xhl-punctuation"), var(--xhl-head-apos, "xhl-apostrophe"), var(--xhl-heading-font) !important;
}
${xhlRoot}[data-xhl-voice] ${xhlScope} blockquote${xhlSafe},
${xhlRoot}[data-xhl-voice] ${xhlScope} blockquote${xhlSafe} p[data-xhl-block],
${xhlRoot}[data-xhl-voice="kaiti"] ${xhlScope} :is(q, figcaption)${xhlSafe} {
  font-family: var(--xhl-quote-font) !important;
}
/* Keep inline prose descendants inheriting the active xHighLight voice instead of Paseo's universal --paseo-ui-font rule. */
${xhlRoot} ${xhlScope} :is(p, li, dt, dd, td, th, h1, h2, h3, h4, h5, h6, blockquote, figcaption)${xhlSafe} :is(span, a, strong, b, em, i, del, s, strike, u, mark, sup, sub, small, q, cite, abbr):not(:where(code, code *, kbd, kbd *, pre, pre *, samp, samp *, [data-pmono], [data-pmono] *, [role="math"], [role="math"] *, .katex, .katex *, button, button *, [role="button"], [role="button"] *, [data-paseo-markdown-ignore], [data-paseo-markdown-ignore] *, [data-xhl-ignore], [data-xhl-ignore] *)) {
  font-family: inherit !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} h1${xhlSafe} {
  position: relative !important;
  font-size: calc(var(--ff-xhl-base, 17px) * 1.46) !important;
  font-weight: 650 !important;
  line-height: 1.35 !important;
  letter-spacing: normal;
  text-wrap: balance;
  margin-top: 0 !important;
  margin-bottom: 1.15em !important;
  padding-bottom: 0.48em !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} h2${xhlSafe} {
  position: relative !important;
  font-size: calc(var(--ff-xhl-base, 17px) * 1.2) !important;
  font-weight: 620 !important;
  line-height: 1.4 !important;
  letter-spacing: normal;
  text-wrap: balance;
  margin-top: var(--xhl-section-gap, 2.2em) !important;
  margin-bottom: 0.92em !important;
  padding-bottom: 0.4em !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} h3${xhlSafe} {
  font-size: calc(var(--ff-xhl-base, 17px) * 1.07) !important;
  font-weight: 600 !important;
  line-height: 1.45 !important;
  letter-spacing: normal;
  text-wrap: balance;
  margin-top: calc(var(--xhl-section-gap, 2.2em) * 0.76) !important;
  margin-bottom: 0.58em !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} :is(h4, h5, h6)${xhlSafe} {
  font-size: var(--ff-xhl-base, 17px) !important;
  font-weight: 620 !important;
  line-height: 1.5 !important;
  letter-spacing: normal;
  text-wrap: balance;
  margin-top: 1.35em !important;
  margin-bottom: 0.44em !important;
}
${xhlRoot}[data-xhl-hierarchy]:is([data-xhl-latin], :lang(en)) ${xhlScope} h1${xhlSafe},
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} h1:lang(en)${xhlSafe} {
  line-height: 1.25 !important;
}
${xhlRoot}[data-xhl-hierarchy]:is([data-xhl-latin], :lang(en)) ${xhlScope} h2${xhlSafe},
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} h2:lang(en)${xhlSafe} {
  line-height: 1.3 !important;
}
${xhlRoot}[data-xhl-hierarchy]:is([data-xhl-latin], :lang(en)) ${xhlScope} h3${xhlSafe},
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} h3:lang(en)${xhlSafe} {
  line-height: 1.35 !important;
}
${xhlRoot}[data-xhl-hierarchy]:is([data-xhl-latin], :lang(en)) ${xhlScope} :is(h4, h5, h6)${xhlSafe},
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} :is(h4, h5, h6):lang(en)${xhlSafe} {
  line-height: 1.4 !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} :is(h1, h2, h3) + :is(h2, h3, h4)${xhlSafe} {
  margin-top: 0.6em !important;
}
${xhlReply} p[data-xhl-block][data-xhl-hierarchy]:not([data-xhl-media]):is(h1 + p, [data-xhl-lead]) {
  box-sizing: border-box !important;
  font-size: calc(var(--ff-xhl-base, 17px) * 1.035) !important;
  line-height: var(--xhl-lead-leading, 1.75) !important;
}
${xhlReply} p[data-xhl-block][data-xhl-hierarchy]:not([data-xhl-media]):is(h1 + p, [data-xhl-lead]):is([data-xhl-latin], :lang(en)) {
  line-height: var(--xhl-lead-leading, 1.5) !important;
}
${xhlReply} p[data-xhl-block][data-xhl-hierarchy]:not([data-xhl-media]):is(h1 + p, [data-xhl-lead]):not(:last-child) {
  margin-bottom: calc(var(--xhl-gap, var(--xhl-auto-gap, 1.36em)) * 1.05) !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} blockquote${xhlSafe} {
  position: relative !important;
  box-sizing: border-box !important;
  font-size: calc(var(--ff-xhl-base, 17px) * 0.95) !important;
  line-height: 1.8 !important;
  margin: 1.5em 0 !important;
  padding: 0.82em 1.2em !important;
  border-inline-start-width: 2px !important;
  border-left-width: 2px !important;
  border-inline-start-color: var(--xhl-marker-ink) !important;
  border-left-color: var(--xhl-marker-ink) !important;
  --xhl-border: var(--xhl-marker-ink);
  border-radius: 0 !important;
}
${xhlRoot}[data-xhl-hierarchy][data-xhl-voice="kaiti"] ${xhlScope} blockquote${xhlSafe} {
  font-size: var(--ff-xhl-base, 17px) !important;
}
${xhlRoot}[data-xhl-hierarchy]:is([data-xhl-latin], :lang(en)) ${xhlScope} blockquote${xhlSafe},
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} blockquote:lang(en)${xhlSafe} {
  line-height: 1.55 !important;
}
${xhlReply} blockquote p[data-xhl-block][data-xhl-hierarchy] {
  font-size: 1em !important;
  line-height: 1.8 !important;
}
${xhlReply} blockquote p[data-xhl-block][data-xhl-hierarchy]:is([data-xhl-latin], :lang(en)) {
  line-height: 1.55 !important;
}
${xhlReply} blockquote p[data-xhl-block][data-xhl-hierarchy]:not(:last-child) {
  margin-bottom: 0.75em !important;
}
${xhlReply} blockquote p[data-xhl-block][data-xhl-hierarchy]:last-child {
  margin-bottom: 0 !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} p:not([data-xhl-media]) img${xhlSafe} {
  display: inline !important;
  vertical-align: middle !important;
  border-radius: 0 !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} :is(figure, p[data-xhl-media])${xhlSafe} {
  box-sizing: border-box !important;
  margin: 1.3em 0 !important;
  border-radius: 0 !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} > img${xhlSafe},
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} :is(figure, p[data-xhl-media])${xhlSafe} :is(img, video, svg) {
  display: block !important;
  box-sizing: border-box !important;
  width: auto !important;
  max-width: 100% !important;
  height: auto !important;
  max-height: 360px;
  margin: 0 auto 0 0 !important;
  border: 1px solid var(--xhl-rule, var(--xhl-rule-ink)) !important;
  border-radius: 0 !important;
  background-color: var(--xhl-media-bg, transparent);
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} > img${xhlSafe} {
  align-self: flex-start !important;
  margin: 1.3em auto 1.3em 0 !important;
}
${xhlRoot}[data-xhl-hierarchy][data-xhl-align="center"] ${xhlScope} > img:not([data-xhl-align])${xhlSafe},
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} > img:is([data-xhl-align="center"], [align="center"])${xhlSafe} {
  align-self: center !important;
  margin-left: auto !important;
  margin-right: auto !important;
}
${xhlRoot}[data-xhl-hierarchy][data-xhl-align="right"] ${xhlScope} > img:not([data-xhl-align])${xhlSafe},
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} > img:is([data-xhl-align="right"], [align="right"])${xhlSafe} {
  align-self: flex-end !important;
  margin-left: auto !important;
  margin-right: 0 !important;
}
${xhlRoot}[data-xhl-hierarchy][data-xhl-align="center"] ${xhlScope} :is(figure:not([data-xhl-align]), p[data-xhl-media="single"]:not([data-xhl-align]))${xhlSafe} :is(img, video, svg),
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} :is(figure, p[data-xhl-media="single"]):is([data-xhl-align="center"], [align="center"])${xhlSafe} :is(img, video, svg) {
  margin-left: auto !important;
  margin-right: auto !important;
}
${xhlRoot}[data-xhl-hierarchy][data-xhl-align="right"] ${xhlScope} :is(figure:not([data-xhl-align]), p[data-xhl-media="single"]:not([data-xhl-align]))${xhlSafe} :is(img, video, svg),
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} :is(figure, p[data-xhl-media="single"]):is([data-xhl-align="right"], [align="right"])${xhlSafe} :is(img, video, svg) {
  margin-left: auto !important;
  margin-right: 0 !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} :is(p[data-xhl-media="grid"], figure:has(> :is(img, picture, video, a) + :is(img, picture, video, a)))${xhlSafe} {
  display: grid !important;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 11.5em), 1fr)) !important;
  gap: 0.75em !important;
  align-items: start !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} p[data-xhl-media="grid"]${xhlSafe} > br {
  display: none !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} :is(p[data-xhl-media="grid"], figure:has(> :is(img, picture, video, a) + :is(img, picture, video, a)))${xhlSafe} :is(img, video, svg) {
  width: 100% !important;
  max-height: none !important;
  margin: 0 !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} figure > figcaption${xhlSafe} {
  margin-top: 0.52em !important;
  font-size: 0.875em !important;
  line-height: 1.6 !important;
  color: var(--xhl-caption, var(--xhl-caption-ink));
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} figure:has(> :is(img, picture, video, a) + :is(img, picture, video, a)) > figcaption${xhlSafe} {
  grid-column: 1 / -1 !important;
  margin-top: 0.05em !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} :is(ul, ol)${xhlSafe} {
  box-sizing: border-box !important;
  margin-top: 0.5em !important;
  padding-inline-start: 1.3em !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} :is(ul, ol)${xhlSafe}:not(:last-child) {
  margin-bottom: var(--xhl-gap, var(--xhl-auto-gap, 1.36em)) !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} ul${xhlSafe} {
  list-style: none !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} ol${xhlSafe} {
  list-style-type: decimal !important;
  padding-inline-start: 1.45em !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} ul > li:not(:where([data-xhl-task], .task-list-item))${xhlSafe}::before {
  background-color: ${prefs.markdownPalette ? "var(--ff-md-ul-marker)" : "var(--xhl-div-dot)"};
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} ul ul > li:not(:where([data-xhl-task], .task-list-item))${xhlSafe}::before {
  background-color: transparent;
  border-color: ${prefs.markdownPalette ? "var(--ff-md-ul-marker)" : "var(--xhl-div-dot)"};
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} ul ul ul > li:not(:where([data-xhl-task], .task-list-item))${xhlSafe}::before {
  background-color: ${prefs.markdownPalette ? "var(--ff-md-ul-marker)" : "var(--xhl-div-dot)"};
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} li > :is(ul, ol)${xhlSafe} {
  margin-top: 0.48em !important;
  margin-bottom: 0.2em !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} :is(li[data-xhl-task], li.task-list-item)${xhlSafe} {
  list-style: none !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} :is(li[data-xhl-task], li.task-list-item)${xhlSafe}::before {
  display: none !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} :is(li > input[type="checkbox"], li > span > input[type="checkbox"], li > p > input[type="checkbox"])${xhlSafe} {
  font-size: inherit !important;
  width: 0.94em !important;
  height: 0.94em !important;
  margin: 0 0.36em 0 -1.3em !important;
  vertical-align: -0.14em !important;
  border-radius: 0 !important;
  accent-color: var(--xhl-bracket, var(--xhl-b)) !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} li${xhlSafe},
${xhlReply} li[data-xhl-block][data-xhl-hierarchy] {
  line-height: var(--xhl-list-leading, var(--xhl-auto-list, 1.7)) !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} li${xhlSafe} + li${xhlSafe},
${xhlReply} li[data-xhl-block][data-xhl-hierarchy] + li[data-xhl-block][data-xhl-hierarchy] {
  margin-top: var(--xhl-list-gap, 0.58em) !important;
  margin-bottom: 0 !important;
}
${xhlReply} li[data-xhl-block][data-xhl-hierarchy]::marker {
  font-variant-numeric: tabular-nums;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} dl${xhlSafe} {
  box-sizing: border-box !important;
  margin-top: 0 !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} dl${xhlSafe}:not(:last-child) {
  margin-bottom: var(--xhl-gap, var(--xhl-auto-gap, 1.36em)) !important;
}
${xhlReply} dt[data-xhl-block][data-xhl-hierarchy] {
  font-size: calc(var(--ff-xhl-base, 17px) * 0.96) !important;
  font-weight: 600 !important;
  line-height: 1.55 !important;
  letter-spacing: normal;
  margin-bottom: 0.26em !important;
}
${xhlReply} dt[data-xhl-block][data-xhl-hierarchy]:is([data-xhl-latin], :lang(en)) {
  line-height: 1.4 !important;
}
${xhlReply} dd[data-xhl-block][data-xhl-hierarchy] {
  box-sizing: border-box !important;
  line-height: var(--xhl-list-leading, var(--xhl-auto-list, 1.7)) !important;
  margin-inline-start: 0 !important;
  padding-inline-start: 1.3em !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} > div:has(> table),
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} > div:has(> [data-paseo-markdown-tag="pre"]),
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} :is(table:not(div > table), pre, .table-wrap)${xhlSafe} {
  margin: 1.45em 0 !important;
  border-radius: 0 !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} div > table${xhlSafe} {
  margin: 0 !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} table${xhlSafe} {
  width: 100% !important;
  border-collapse: collapse !important;
  border-spacing: 0 !important;
  border-top: 1px solid var(--xhl-line-strong) !important;
  border-bottom: 1px solid var(--xhl-line-strong) !important;
  border-left: 0 !important;
  border-right: 0 !important;
  border-radius: 0 !important;
  font-size: calc(var(--ff-xhl-base, 17px) * 0.925) !important;
  font-variant-numeric: tabular-nums !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} tbody tr${xhlSafe} {
  background-color: transparent !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} tbody tr:nth-child(even)${xhlSafe} {
  background-color: var(--xhl-row-alt) !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} :is(th, td)${xhlSafe} {
  padding: 0.52em 0.66em !important;
  text-align: start;
  vertical-align: top !important;
  border-top: 0 !important;
  border-left: 0 !important;
  border-right: 0 !important;
  border-bottom: 1px solid var(--xhl-rule, var(--xhl-rule-ink)) !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} thead th${xhlSafe} {
  border-bottom-color: var(--xhl-line-strong) !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} tbody tr:last-child :is(th, td)${xhlSafe} {
  border-bottom: 1px solid var(--xhl-line-strong) !important;
}
${xhlReply} th[data-xhl-block][data-xhl-hierarchy] {
  font-weight: 600 !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} [data-paseo-markdown-tag="pre"],
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} pre${xhlSafe} {
  position: relative !important;
  box-sizing: border-box !important;
  padding: 0.92em 1.12em !important;
  border: 1px solid var(--xhl-rule, var(--xhl-rule-ink)) !important;
  border-radius: 0 !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} [data-paseo-markdown-tag="pre"]::after {
  content: "";
  position: absolute;
  inset-block-start: -1px;
  inset-inline-end: -1px;
  inline-size: 10px;
  block-size: 10px;
  border-block-start: 1px solid var(--xhl-orn-corner);
  border-inline-end: 1px solid var(--xhl-orn-corner);
  pointer-events: none;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} code:not(:where(pre *, code *, kbd *, samp *, button *, [role="button"] *))${xhlSafe} {
  padding-inline: 0.36em !important;
  border: 1px solid ${prefs.markdownPalette ? "var(--ff-md-code-border)" : "var(--xhl-rule, var(--xhl-rule-ink))"} !important;
  ${prefs.markdownPalette ? "" : "background-color: var(--xhl-code-bg, var(--xhl-code-fill)) !important;"}
  border-radius: 0 !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} kbd:not(:where(pre *, code *, kbd *, samp *, button *, [role="button"] *))${xhlSafe} {
  padding-inline: 0.42em !important;
  border-width: 1px 1px 2px !important;
  border-style: solid !important;
  ${prefs.markdownPalette ? "" : "background-color: var(--xhl-code-bg, var(--xhl-code-fill)) !important;\n  border-color: var(--xhl-line-strong) !important;"}
  border-radius: 0 !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} hr${xhlSafe} {
  position: relative !important;
  overflow: visible !important;
  border: 0 !important;
  height: 1px !important;
  width: 100% !important;
  margin: 2em auto 2em 0 !important;
  background-color: var(--xhl-line-strong) !important;
  background-image: none !important;
}
${xhlRoot}[data-xhl-hierarchy][data-xhl-align="center"] ${xhlScope} hr${xhlSafe} {
  margin-left: auto !important;
  margin-right: auto !important;
}
${xhlRoot}[data-xhl-hierarchy][data-xhl-align="right"] ${xhlScope} hr${xhlSafe} {
  margin: 2em 0 2em auto !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} :is(del, s, strike)${xhlSafe} {
  text-decoration-line: line-through !important;
  text-decoration-thickness: 1px !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} mark${xhlSafe} {
  padding-inline: .28em !important;
  border-radius: 0 !important;
  ${prefs.markdownPalette ? "" : "background-color: var(--xhl-mark-bg, var(--xhl-mark-fill)) !important;\n  color: var(--xhl-mark, var(--xhl-mark-ink)) !important;"}
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} :is(sup, sub)${xhlSafe} {
  font-size: 0.75em !important;
  line-height: 0 !important;
  position: relative !important;
  vertical-align: baseline !important;
  font-variant-numeric: tabular-nums;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} sup${xhlSafe} {
  top: -0.52em !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} sub${xhlSafe} {
  bottom: -0.22em !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} :is(sup > a:any-link, a[role="doc-noteref"])${xhlSafe} {
  text-decoration-line: none !important;
  padding-inline: 0.08em !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} :is(sup > a:any-link, a[role="doc-noteref"]):is(:hover, :focus-visible)${xhlSafe} {
  text-decoration-line: underline !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} :is(.footnotes, [role="doc-endnotes"], [data-footnotes])${xhlSafe} {
  box-sizing: border-box !important;
  margin-top: 2em !important;
  padding-top: 0.92em !important;
  border-top: 1px solid var(--xhl-rule, var(--xhl-rule-ink)) !important;
  font-size: calc(var(--ff-xhl-base, 17px) * 0.875) !important;
  color: var(--xhl-caption, var(--xhl-caption-ink)) !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} :is(.footnotes, [role="doc-endnotes"], [data-footnotes])${xhlSafe} :is(ol, ul) {
  margin-bottom: 0 !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} :is(.footnotes, [role="doc-endnotes"], [data-footnotes])${xhlSafe} li[data-xhl-block] {
  line-height: 1.65 !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} > :is(h1, h2, h3, h4, h5, h6, blockquote, table, pre, figure, hr, img, p[data-xhl-media], .table-wrap, div:has(> table), div:has(> [data-paseo-markdown-tag="pre"])):first-child {
  margin-top: 0 !important;
}
${xhlRoot}[data-xhl-hierarchy] ${xhlScope} > :is(h1, h2, h3, h4, h5, h6, blockquote, ul, ol, dl, table, pre, figure, hr, img, p[data-xhl-media], .table-wrap, div:has(> table), div:has(> [data-paseo-markdown-tag="pre"])):last-child {
  margin-bottom: 0 !important;
}
${xhlReply} [data-xhl-block] :is(code, kbd, pre, samp, button, [data-paseo-markdown-tag="code"]) {
  letter-spacing: normal !important;
  text-autospace: no-autospace;
  text-spacing-trim: space-all;
  hanging-punctuation: none;
  font-feature-settings: normal;
}
`);
  } else if (prefs.proseLayering) {
    parts.push(`
/* FanFrame: CSS Custom Highlight API prose brightness layering (comfort-bg & polarity aware) */
html[${PROSE_MODE_ATTR}="dark"]::highlight(paseo-fanframe-bracket) { color: #9cb8dc; }
html[${PROSE_MODE_ATTR}="light"]::highlight(paseo-fanframe-bracket) { color: #42658e; }
html[${PROSE_MODE_ATTR}="dark"]::highlight(paseo-fanframe-number) { color: #ddbc86; }
html[${PROSE_MODE_ATTR}="light"]::highlight(paseo-fanframe-number) { color: #815817; }
html[${PROSE_MODE_ATTR}]::highlight(paseo-fanframe-bright) { color: var(--ff-prose-ink); }
html[${PROSE_MODE_ATTR}]::highlight(paseo-fanframe-mid) { color: var(--ff-tier-mid); }
html[${PROSE_MODE_ATTR}]::highlight(paseo-fanframe-soft) { color: var(--ff-tier-soft); }
@media (forced-colors: active) {
  html[${PROSE_MODE_ATTR}]::highlight(paseo-fanframe-bright),
  html[${PROSE_MODE_ATTR}]::highlight(paseo-fanframe-soft),
  html[${PROSE_MODE_ATTR}]::highlight(paseo-fanframe-mid) {
    color: CanvasText;
  }
}
`);
  }

  if (prefs.smoothMotion) {
    parts.push(`
/* FanFrame: Smooth micro-transitions on interactive controls (RNW Pressable + native controls) */
@media (prefers-reduced-motion: no-preference) {
  html[${MODE_ATTR}] :is(
    button,
    a,
    summary,
    input,
    select,
    textarea,
    [role="button"],
    [role="tab"],
    [role="menuitem"],
    [role="option"],
    [role="treeitem"],
    [role="switch"],
    [role="checkbox"],
    [tabindex="0"],
    [data-testid="tool-call-badge"],
    [data-testid="scroll-to-bottom-button"]
  ):not([role="dialog"]):not([role="menu"]):not([role="listbox"]):not([data-testid="agent-chat-scroll"]):not([data-ff-square-spinner]):not([data-ff-square-arc]):not([data-ff-scroll-host]):not([data-ff-collapse-ghost]):not([data-ff-collapse-drawer]) {
    transition-property: background-color, color, border-color, opacity, fill, stroke !important;
    transition-duration: 140ms !important;
    transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1) !important;
  }
  html[${MODE_ATTR}] :is(button, summary, [role="button"], [tabindex="0"], [data-testid="tool-call-badge"]):not([data-ff-square-spinner]) svg {
    transition: transform 180ms cubic-bezier(0.16, 1, 0.3, 1), color 140ms ease, opacity 140ms ease !important;
  }
  html[${MODE_ATTR}="dark"] [data-testid="scroll-to-bottom-button"]:hover {
    background-color: #2f343f !important;
    border-color: rgba(255, 255, 255, 0.26) !important;
  }
  html[${MODE_ATTR}="light"] [data-testid="scroll-to-bottom-button"]:hover {
    background-color: #e6e9f0 !important;
    border-color: rgba(30, 34, 42, 0.28) !important;
  }
  html[${MODE_ATTR}="dark"] [data-testid="tool-call-badge"]:hover {
    background-color: rgba(214, 204, 188, 0.05) !important;
  }
  html[${MODE_ATTR}="light"] [data-testid="tool-call-badge"]:hover {
    background-color: rgba(30, 34, 42, 0.045) !important;
  }
}
`);
  }

  if (prefs.sidebarNavGrid) {
    const navScroll = `html[${MODE_ATTR}] ${SIDEBAR_NAV_SCROLL}`;
    const navPlugins = `html[${MODE_ATTR}] ${SIDEBAR_PLUGINS_GROUP}`;
    const pair = `html[${MODE_ATTR}] [data-ff-sidebar-nav-pair-wrap="true"]`;
    const nav = `html[${MODE_ATTR}] :is(${SIDEBAR_NAV_SCROLL}, ${SIDEBAR_PLUGINS_GROUP})`;
    parts.push(`
/* Wide sidebar renders plugin rows in sidebar-nav-scroll; compact/mobile renders them in
   sidebar-plugins (inside PhonePluginsGroup, which already owns 8px horizontal padding).
   The desktop title bar stays a separate flex row. */
${navScroll} [data-ff-sidebar-nav-grid="true"] {
  display: grid !important;
  grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
  column-gap: 4px !important;
  row-gap: 2px !important;
  padding-left: 8px !important;
  padding-right: 8px !important;
  align-items: stretch !important;
}
${navPlugins}[data-ff-sidebar-nav-grid="true"] {
  display: grid !important;
  grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
  column-gap: 4px !important;
  row-gap: 2px !important;
  padding-left: 0 !important;
  padding-right: 0 !important;
  align-items: stretch !important;
}
/* Only two standard destinations fit beside the disclosure. Keep the other
   layouts (including full-width custom rows) independent of wrapper depth. */
${pair} {
  display: grid !important;
  grid-template-columns: fit-content(30%) minmax(0, 1fr) !important;
  align-items: center !important;
}
${pair} > [data-ff-sidebar-nav-pair-head="true"] {
  margin-inline: 0 !important;
  padding: 8px !important;
  min-height: 36px !important;
}
${pair} > [data-ff-sidebar-nav-pair-body="true"] {
  min-width: 0 !important;
  padding: 0 !important;
}
${pair} [data-ff-sidebar-nav-pair] {
  grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
  padding-bottom: 0 !important;
}
/* A focusable trailing badge has its own action beside the press layer. */
${pair} [data-ff-sidebar-nav-content] + [tabindex="0"] {
  min-width: 28px !important;
  min-height: 32px !important;
  align-items: center !important;
  justify-content: center !important;
}
/* These two companion glyphs include their own square frame in the SVG. */
${navPlugins} :is([data-testid^="plugin-sidebar-paseo-moonphase-"],
    [data-testid^="plugin-sidebar-paseo-watch-"]) + [data-ff-sidebar-nav-content] svg > rect[x="2.25"][width="19.5"] {
  display: none !important;
}
${navScroll} [data-ff-sidebar-nav-custom="true"] {
  grid-column: 1 / -1 !important;
  min-width: 0 !important;
  width: auto !important;
  margin-left: -8px !important;
  margin-right: -8px !important;
}
${navPlugins} [data-ff-sidebar-nav-custom="true"] {
  grid-column: 1 / -1 !important;
  min-width: 0 !important;
  width: auto !important;
  margin-left: 0 !important;
  margin-right: 0 !important;
}
${nav} [data-ff-sidebar-nav-full="true"] {
  grid-column: 1 / -1 !important;
  min-width: 0 !important;
  width: 100% !important;
  padding-left: 0 !important;
  padding-right: 0 !important;
}
${nav} [data-ff-sidebar-nav-full="true"] [data-ff-sidebar-nav-pad="true"] {
  padding-left: 0 !important;
  padding-right: 0 !important;
}
${nav} [data-ff-sidebar-nav-full="true"] [data-ff-sidebar-nav-row="true"],
${nav} [data-ff-sidebar-nav-full="true"] [data-ff-sidebar-nav-btn="true"] {
  min-height: 28px !important;
  height: 28px !important;
}
${nav} [data-ff-sidebar-nav-full="true"] [data-ff-sidebar-nav-btn="true"] {
  padding-top: 3px !important;
  padding-bottom: 3px !important;
}
${nav} [data-ff-sidebar-nav-full="true"] > button,
${nav} [data-ff-sidebar-nav-full="true"] > [role="button"] {
  margin-right: 0 !important;
  min-height: 28px !important;
  height: 28px !important;
  min-width: 28px !important;
  width: 28px !important;
}
${nav} [data-ff-sidebar-nav-cell="true"] {
  min-width: 0 !important;
  width: 100% !important;
  padding-left: 0 !important;
  padding-right: 0 !important;
}
${nav} [data-ff-sidebar-nav-cell="true"] [data-ff-sidebar-nav-pad="true"] {
  min-width: 0 !important;
  width: 100% !important;
  padding-left: 0 !important;
  padding-right: 0 !important;
}
${nav} [data-ff-sidebar-nav-cell="true"] [data-ff-sidebar-nav-row="true"] {
  min-width: 0 !important;
  width: 100% !important;
  min-height: 28px !important;
  height: 28px !important;
  overflow: hidden !important;
}
${nav} [data-ff-sidebar-nav-cell="true"] [data-ff-sidebar-nav-btn="true"],
${nav} [data-ff-sidebar-nav-cell="true"] [data-ff-sidebar-nav-content="true"] {
  display: flex !important;
  flex-direction: row !important;
  align-items: center !important;
  justify-content: flex-start !important;
  flex: 1 1 0% !important;
  min-width: 0 !important;
  width: 100% !important;
  min-height: 28px !important;
  height: 28px !important;
  gap: 5px !important;
  padding-left: 5px !important;
  padding-right: 5px !important;
  padding-top: 3px !important;
  padding-bottom: 3px !important;
  overflow: hidden !important;
}
${nav} [data-ff-sidebar-nav-cell="true"] [data-ff-sidebar-nav-btn="true"] svg,
${nav} [data-ff-sidebar-nav-cell="true"] [data-ff-sidebar-nav-content="true"] svg {
  flex-shrink: 0 !important;
}
${nav} [data-ff-sidebar-nav-cell="true"] [data-ff-sidebar-nav-label="true"] {
  flex: 1 1 0% !important;
  min-width: 0 !important;
  display: block !important;
  overflow: hidden !important;
  text-overflow: ellipsis !important;
  white-space: nowrap !important;
}
${nav} [data-ff-sidebar-nav-cell="true"] [data-ff-sidebar-nav-content="true"] + * {
  flex-shrink: 0 !important;
  padding-right: 4px !important;
}
${nav} [data-ff-sidebar-nav-cell="true"] :is([data-testid="sidebar-search"],[data-testid="sidebar-global-new-workspace"]):not([data-ff-sidebar-nav-press="true"]) + *,
${nav} [data-ff-sidebar-nav-cell="true"] :is([data-testid="sidebar-search"],[data-testid="sidebar-global-new-workspace"])[data-ff-sidebar-nav-press="true"] ~ [data-ff-sidebar-nav-content="true"] + * {
  display: none !important;
}
${navPlugins} [data-ff-sidebar-nav-cell="true"] [data-ff-sidebar-nav-row="true"],
${navPlugins} [data-ff-sidebar-nav-cell="true"] [data-ff-sidebar-nav-btn="true"],
${navPlugins} [data-ff-sidebar-nav-cell="true"] [data-ff-sidebar-nav-content="true"] {
  min-height: 36px !important;
  height: 36px !important;
}
`);
  }

  return parts.join("\n");
}

function computeProseTones(text: string, startStep = 0): Uint8Array {
  const n = text.length;
  const tone = new Uint8Array(n);
  const pairs = new Int32Array(n + 1);
  const stack: Array<[number, number]> = [];

  for (let i = 0; i < n; i++) {
    const ch = text[i]!;
    const open = PROSE_STOPS.indexOf(ch);
    const close = PROSE_ENDS.indexOf(ch);
    if (open >= 0) {
      stack.push([open, i]);
    } else if (close >= 0) {
      const top = stack.pop();
      if (top && top[0] === close) {
        pairs[top[1]]!++;
        pairs[i + 1]!--;
      } else {
        stack.length = 0;
      }
    } else if (ch === "\n") {
      stack.length = 0;
    }
  }

  let openDepth = 0;
  for (let i = 0; i < n; i++) {
    openDepth += pairs[i]!;
    if (openDepth > 0) tone[i] = 1;
  }

  const numbers =
    /[+\-−＋－]?[0-9０-９]+(?:[,，][0-9０-９]{3}(?![0-9０-９]))*(?:[.．:：/／][0-9０-９]+)*(?:[%％])?/g;
  let match: RegExpExecArray | null;
  while ((match = numbers.exec(text)) !== null) {
    tone.fill(2, match.index, numbers.lastIndex);
  }

  const PROSE_STRONG_STOP = /[。！？；…!?;\n]/;
  const TIER_ORDER: ReadonlyArray<number> = [3, 5, 4]; // bright -> mid -> soft
  let step = startStep % 3;
  let segChars = 0;
  for (let i = 0; i < n; i++) {
    if (!tone[i]) tone[i] = TIER_ORDER[step]!;
    const ch = text[i]!;
    if (ch !== "\u0000" && !PROSE_SPACE.test(ch)) segChars++;
    if (
      openDepth === 0 &&
      tone[i] !== 1 &&
      tone[i] !== 2 &&
      (ch === "\n" ||
        PROSE_CJK_BREAK.test(ch) ||
        (PROSE_ASCII_BREAK.test(ch) && (i + 1 === n || PROSE_SPACE.test(text[i + 1] ?? ""))))
    ) {
      const isStrong = PROSE_STRONG_STOP.test(ch);
      if (!PROSE_ANY_BREAK.test(text[i + 1] ?? "") && segChars >= (isStrong ? 12 : 22)) {
        step = (step + 1) % 3;
        segChars = 0;
      }
    }
  }

  return tone;
}

function resolveBlockSiblingStep(block: DomElement): number {
  let idx = 0;
  let prev = block.previousSibling ?? null;
  while (prev) {
    if (prev.nodeType === 1 && (prev as DomElement).tagName === block.tagName) {
      idx++;
    }
    prev = prev.previousSibling ?? null;
  }
  return idx % 3;
}

function collectProseRanges(block: DomElement, summaryOnly: boolean): Array<Array<DomStaticRange> | undefined> {
  let text = "";
  const leaves: Array<[DomText, number, number, boolean]> = [];
  let budget = 1800;
  const buckets: Array<Array<DomStaticRange> | undefined> = [];

  function visit(node: DomNode, neutral: boolean, depth: number) {
    if (--budget < 0 || depth > 48 || text.length >= PROSE_BUDGET) return;
    if (node.nodeType === 3) {
      const textNode = node as DomText;
      const part = textNode.data.slice(0, PROSE_BUDGET - text.length);
      if (part) {
        leaves.push([textNode, text.length, part.length, neutral]);
        text += part;
      }
      return;
    }
    if (node.nodeType !== 1) return;
    const el = node as DomElement;
    if (el !== block && el.matches(`${PROSE_BLOCKS},br`)) {
      text += "\n";
      return;
    }
    if (el.matches(`${PROSE_EXCLUDED},${PROSE_HIDDEN}`) ||
        (summaryOnly && el.matches('[role="link"],[data-paseo-markdown-tag="code"],[data-paseo-markdown-tag="a"],[data-paseo-markdown-ignore],[data-xhl-ignore]'))) {
      text += "\u0000";
      return;
    }
    const nextNeutral = neutral && !el.matches(PROSE_SEMANTIC);
    for (
      let child = el.firstChild;
      child && budget >= 0 && text.length < PROSE_BUDGET;
      child = child.nextSibling
    ) {
      visit(child, nextNeutral, depth + 1);
    }
  }

  // Paseo's ExpandableBadge puts the disclosure first and expanded details in a sibling.
  if (summaryOnly) {
    const header = block.querySelector(":scope > div:first-child");
    const label = header?.querySelector('[role="button"],button') ?? header ?? block;
    if (label.closest(`${PROSE_HIDDEN},a,code,pre,[role="link"],[data-xhl-ignore]`)) return [];
    for (let child = label.firstChild; child; child = child.nextSibling) visit(child, true, 0);
  } else {
    visit(block, !block.closest(PROSE_SEMANTIC), 0);
  }
  if (!text || budget < 0 || text.length >= PROSE_BUDGET) return [];

  const tones = summaryOnly ? new Uint8Array(text.length) : computeProseTones(text, resolveBlockSiblingStep(block));
  if (summaryOnly) {
    for (const [from, to, role] of new Scanner().push(text, true)) {
      if (role === 2 || role === 7) tones.fill(2, from, to);
    }
  }
  let rangeCount = 0;

  for (const [leafNode, base, size, leafNeutral] of leaves) {
    let tone = 0;
    let start = 0;
    for (let i = 0; i <= size; i++) {
      let next = i < size ? (tones[base + i] ?? 0) : 0;
      if (next >= 3 && !leafNeutral) next = 0;
      if (next === tone) continue;
      if (PROSE_NAMES[tone]) {
        if (++rangeCount > 768) return [];
        const bucket = buckets[tone] ?? (buckets[tone] = []);
        bucket.push(
          new StaticRange({
            startContainer: leafNode,
            startOffset: start,
            endContainer: leafNode,
            endOffset: i,
          }),
        );
      }
      start = i;
      tone = next;
    }
  }

  return buckets;
}

function mountProseLayer(summaryOnly = false): () => void {
  const registry = window.CSS?.highlights;
  if (
    !registry ||
    typeof Highlight !== "function" ||
    typeof StaticRange !== "function" ||
    typeof IntersectionObserver !== "function"
  ) {
    return () => {};
  }

  const selector = summaryOnly ? CHAT_ROW_DISCLOSURE_SELECTOR : PROSE_BLOCKS;
  const names = summaryOnly ? [null, null, "paseo-fanframe-summary-number"] : PROSE_NAMES;
  const channels = names.map((name) => (name ? new Highlight() : null));
  channels.forEach((hl, i) => {
    const name = names[i];
    if (hl && name) registry.set(name, hl);
  });

  type Entry = { visible: boolean; ranges: Array<Array<DomStaticRange> | undefined> | null };
  const blocks = new Map<DomElement, Entry>();
  const pending = new Set<DomElement>();
  let frame = 0;

  const clearEntry = (entry: Entry) => {
    if (!entry.ranges) return;
    entry.ranges.forEach((ranges, tone) => {
      const channel = channels[tone];
      if (!ranges || !channel) return;
      for (const range of ranges) channel.delete(range);
    });
    entry.ranges = null;
  };

  const eligible = (el: DomElement) =>
    (!summaryOnly || !!el.closest(CHAT_SCROLL_SELECTOR)) &&
    !el.closest(PROSE_EXCLUDED) && !el.closest(PROSE_HIDDEN) && !el.closest('[role="navigation"]');

  const render = () => {
    frame = 0;
    const deadline = performance.now() + 4;
    let count = 0;
    for (const el of pending) {
      pending.delete(el);
      const entry = blocks.get(el);
      if (entry) {
        clearEntry(entry);
        if (entry.visible && el.isConnected && eligible(el)) {
          entry.ranges = collectProseRanges(el, summaryOnly);
          entry.ranges.forEach((ranges, tone) => {
            const channel = channels[tone];
            if (!ranges || !channel) return;
            for (const range of ranges) channel.add(range);
          });
        }
      }
      if (++count >= 8 || performance.now() > deadline) break;
    }
    if (pending.size > 0) {
      frame = window.requestAnimationFrame(render);
    }
  };

  const enqueue = (el: DomElement) => {
    const entry = blocks.get(el);
    if (!entry || !entry.visible) return;
    pending.add(el);
    if (!frame) frame = window.requestAnimationFrame(render);
  };

  const visibility = new IntersectionObserver(
    (changes) => {
      for (const change of changes) {
        const entry = blocks.get(change.target);
        if (!entry) continue;
        entry.visible = change.isIntersecting;
        if (entry.visible) enqueue(change.target);
        else {
          pending.delete(change.target);
          clearEntry(entry);
        }
      }
    },
    { rootMargin: "420px 0px" },
  );

  const track = (el: DomElement) => {
    if (blocks.has(el) || !eligible(el)) return;
    blocks.set(el, { visible: false, ranges: null });
    visibility.observe(el);
  };

  const untrack = (el: DomElement) => {
    const entry = blocks.get(el);
    if (!entry) return;
    visibility.unobserve(el);
    pending.delete(el);
    clearEntry(entry);
    blocks.delete(el);
  };

  const scanNode = (node: DomNode) => {
    if (node.nodeType !== 1) return;
    const el = node as DomElement;
    if (el.matches(selector)) track(el);
    for (const child of el.querySelectorAll(selector)) track(child);
  };

  const dropNode = (node: DomNode) => {
    if (node.nodeType !== 1) return;
    const el = node as DomElement;
    if (blocks.has(el)) untrack(el);
    for (const child of el.querySelectorAll(selector)) {
      if (blocks.has(child)) untrack(child);
    }
  };

  scanNode(document.body);

  const observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.type === "attributes") {
        const target = m.target as DomElement;
        if (blocks.has(target) && !target.matches(selector)) untrack(target);
        if (target.matches(selector)) track(target);
      }
      if (m.type === "characterData" || summaryOnly) {
        const parentBlock = (m.target.nodeType === 1 ? m.target as DomElement : m.target.parentElement)?.closest(selector);
        if (parentBlock) {
          if (!blocks.has(parentBlock)) track(parentBlock);
          enqueue(parentBlock);
        }
        if (m.type !== "childList") continue;
      }
      for (const removed of m.removedNodes) dropNode(removed);
      for (const added of m.addedNodes) scanNode(added);
    }
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
    ...(summaryOnly ? { attributes: true, attributeFilter: ["data-testid"] } : {}),
  });

  return () => {
    observer.disconnect();
    visibility.disconnect();
    if (frame) window.cancelAnimationFrame(frame);
    for (const entry of blocks.values()) clearEntry(entry);
    blocks.clear();
    pending.clear();
    names.forEach((name, index) => {
      if (name && registry.get(name) === channels[index]) registry.delete(name);
    });
  };
}

const CYCLE_MID_NAME = "paseo-fanframe-cycle-mid";
const CYCLE_SOFT_NAME = "paseo-fanframe-cycle-soft";
const CYCLE_SKIP_SELECTOR = [
  "a", "button", "code", "pre", "kbd", "samp", "strong", "b", "em", "i",
  "mark", "del", "s", "strike", "q", "blockquote", "th",
  "h1", "h2", "h3", "h4", "h5", "h6",
  "math", "svg", '[role="math"]', ".katex", ".katex-display", "[data-math-source]",
  '[role="button"]', '[role="link"]', "[contenteditable]", "summary", "iframe", "canvas",
  "[data-paseo-markdown-tag]", "[data-paseo-markdown-ignore]", "[data-paseo-markdown-fence-source]",
  '[data-testid^="fanframe-media-"]', '[data-testid^="fanframe-rich-viz"]',
  '[data-testid^="fanframe-ask-question-"]', '[data-testid^="fanframe-custom-"]',
  "[data-xhl-ignore]", "[hidden]", '[aria-hidden="true"]',
].join(",");

function buildLargeProseChunks(text: string): Array<[number, number]> {
  const raw = splitReaderSentences(text);
  if (raw.length === 0) return [];
  const expanded: Array<[number, number]> = [];
  for (const [s, e] of raw) {
    if (e - s < 84) {
      expanded.push([s, e]);
      continue;
    }
    let start = s;
    let depth = 0;
    for (let i = s; i < e - 20; i++) {
      const ch = text[i]!;
      if (PROSE_STOPS.indexOf(ch) >= 0) depth++;
      else if (PROSE_ENDS.indexOf(ch) >= 0) depth = Math.max(0, depth - 1);
      else if (
        depth === 0 &&
        i - start >= 34 &&
        (ch === "；" || ch === ";" || (i - start >= 44 && (ch === "，" || (ch === "," && /\s/.test(text[i + 1] ?? "")))))
      ) {
        expanded.push([start, i + 1]);
        start = i + 1;
      }
    }
    if (start < e) expanded.push([start, e]);
  }
  const merged: Array<[number, number]> = [];
  for (const seg of expanded) {
    const prev = merged[merged.length - 1];
    if (prev && prev[1] - prev[0] < 22) {
      prev[1] = seg[1];
    } else {
      merged.push([seg[0], seg[1]]);
    }
  }
  if (merged.length > 1) {
    const last = merged[merged.length - 1]!;
    if (last[1] - last[0] < 16) {
      merged[merged.length - 2]![1] = last[1];
      merged.pop();
    }
  }
  return merged;
}

export function readerOptions(prefs: FanframePrefs): import("./vendor/xhighlight").Options {
  return {
    preset: prefs.xhighlightPreset,
    anchors: prefs.xhighlightAnchors,
    numberBleed: {
      enabled: prefs.xhighlightNumberBleed,
      radius: prefs.xhighlightNumberBleedRadius,
      strength: prefs.xhighlightNumberBleedStrength,
    },
    chromaScale: prefs.xhighlightChromaScale,
    hueShift: prefs.xhighlightHueShift,
    hueMirror: prefs.xhighlightHueMirror,
    scale: prefs.xhighlightScale,
    voice: prefs.xhighlightVoice,
    structure: "off",
    comfort: {
      type: true,
      hierarchy: prefs.xhighlightBlockHierarchy,
      dividers: prefs.xhighlightDividers,
      cues: prefs.xhighlightCues,
      lamp: prefs.xhighlightLamp,
      groups: false,
      flow: false,
    },
  };
}

// One document-wide Highlight registry. The sample is a reader root, never a chat scroll target.
const PREVIEW_THEME = "data-ff-reader-preview";
const READER_ROOTS = `[data-testid="agent-chat-scroll"], [${PREVIEW_THEME}]`;

function mountChatReader(): () => void {
  const stopSummaryNumbers = mountProseLayer(true);
  const registry = window.CSS?.highlights;
  const canCycle =
    !!registry &&
    typeof Highlight === "function" &&
    typeof StaticRange === "function" &&
    activePrefs.xhighlightPreset !== "numbers";
  const tierCount = activePrefs.xhighlightPreset === "two-tone" || activePrefs.xhighlightPreset === "adaptive-v2" ? 2 : 3;
  const cycleMid = canCycle ? new Highlight() : null;
  const cycleSoft = canCycle && tierCount === 3 ? new Highlight() : null;
  if (cycleMid && registry) {
    cycleMid.priority = -1;
    registry.set(CYCLE_MID_NAME, cycleMid);
  }
  if (cycleSoft && registry) {
    cycleSoft.priority = -1;
    registry.set(CYCLE_SOFT_NAME, cycleSoft);
  }
  const canBleedTone = canCycle && activePrefs.xhighlightNumberBleed;
  const nbMidNames = [
    "paseo-fanframe-nb-s1",
    "paseo-fanframe-nb-s2",
    "paseo-fanframe-nb-s3",
    "paseo-fanframe-nb-s4",
  ] as const;
  const nbSoftNames = [
    "paseo-fanframe-nb-d1",
    "paseo-fanframe-nb-d2",
    "paseo-fanframe-nb-d3",
    "paseo-fanframe-nb-d4",
  ] as const;
  const nbMidHighlights = canBleedTone ? nbMidNames.map(() => new Highlight()) : [];
  const nbSoftHighlights = canBleedTone && tierCount === 3 ? nbSoftNames.map(() => new Highlight()) : [];
  if (registry) {
    nbMidHighlights.forEach((h, idx) => {
      h.priority = 2;
      registry.set(nbMidNames[idx]!, h);
    });
    nbSoftHighlights.forEach((h, idx) => {
      h.priority = 2;
      registry.set(nbSoftNames[idx]!, h);
    });
  }

  type ParaCache = {
    raw: string;
    chunks: Array<[number, number]>;
    paintedRaw?: string;
    paintedStep?: number;
    midRanges: DomStaticRange[];
    softRanges: DomStaticRange[];
  };
  type MsgParaCache = {
    structureVersion: number;
    textVersion: number;
    paras: DomElement[];
    steps: number[];
    entries: ParaCache[];
  };
  const paraCache = new WeakMap<DomElement, ParaCache>();
  const msgParaCache = new WeakMap<DomElement, MsgParaCache>();

  interface ReaderEntry {
    reader: Controller;
    hadStyle: boolean;
    activeParas: Set<DomElement>;
    onScroll: () => void;
    messages: DomElement[] | null;
    structureVersion: number;
    textVersion: number;
    baseFontSize: string | null;
    resize: DomResizeObserver | null;
  }
  const readers = new Map<DomElement, ReaderEntry>();
  const theme = (root: DomElement) =>
    (root.getAttribute(PREVIEW_THEME) ?? document.documentElement.getAttribute(PROSE_MODE_ATTR)) === "light" ? "light" : "dark";
  const blocks = ':is([data-testid="assistant-message"],[data-testid="fanframe-rich-message"]) .enrm-text :is(p,li,td,th,dt,dd)';
  const exclude = [
    ".katex", ".katex-display", "[data-math-source]", '[role="navigation"]', '[role="toolbar"]',
    '[data-paseo-markdown-tag="pre"]', '[data-paseo-markdown-tag="code"]',
    '[data-paseo-markdown-tag="a"]', "[data-paseo-markdown-ignore]", "[data-paseo-markdown-fence-source]",
    '[data-testid^="fanframe-media-"]', '[data-testid^="fanframe-rich-viz"]',
    '[data-testid^="fanframe-ask-question-"]', '[data-testid^="fanframe-custom-"]',
  ].join(",");

  const clearParaRanges = (cached: ParaCache | undefined) => {
    if (!cached) return;
    if (cycleMid) for (const r of cached.midRanges) cycleMid.delete(r);
    if (cycleSoft) for (const r of cached.softRanges) cycleSoft.delete(r);
    cached.midRanges = [];
    cached.softRanges = [];
    cached.paintedRaw = undefined;
    cached.paintedStep = undefined;
  };

  const buildParaRanges = (p: DomElement, chunks: Array<[number, number]>, startStep: number) => {
    const leaves: Array<{ node: DomText; base: number; length: number; skip: boolean }> = [];
    let flat = "";
    const walk = (node: DomNode, skip: boolean) => {
      if (node.nodeType === 3) {
        const tn = node as DomText;
        if (tn.data.length > 0) {
          leaves.push({ node: tn, base: flat.length, length: tn.data.length, skip });
          flat += tn.data;
        }
        return;
      }
      if (node.nodeType !== 1) return;
      const el = node as DomElement;
      // Match p.textContent offsets. A br contributes no characters.
      const nextSkip = skip || el.matches(CYCLE_SKIP_SELECTOR);
      for (let c = el.firstChild; c; c = c.nextSibling) walk(c, nextSkip);
    };
    walk(p, false);
    const midRanges: DomStaticRange[] = [];
    const softRanges: DomStaticRange[] = [];
    if (!leaves.length) return { midRanges, softRanges };

    let leafIdx = 0;
    let step = startStep;
    for (const [a, b] of chunks) {
      const tier = step % tierCount;
      step = (step + 1) % tierCount;
      if (tier === 0) continue;
      const target = tier === 1 ? midRanges : softRanges;
      while (leafIdx < leaves.length && leaves[leafIdx]!.base + leaves[leafIdx]!.length <= a) {
        leafIdx++;
      }
      for (let j = leafIdx; j < leaves.length; j++) {
        const leaf = leaves[j]!;
        if (leaf.base >= b) break;
        if (leaf.skip) continue;
        const from = Math.max(0, a - leaf.base);
        const to = Math.min(leaf.length, b - leaf.base);
        if (from < to) {
          target.push(
            new StaticRange({
              startContainer: leaf.node,
              startOffset: from,
              endContainer: leaf.node,
              endOffset: to,
            }),
          );
        }
      }
    }
    return { midRanges, softRanges };
  };

  const syncCycleForScroll = (
    scroll: DomElement,
    entry: ReaderEntry,
  ): { changed: boolean; hasWindowed: boolean } => {
    if (!canCycle || !registry) return { changed: false, hasWindowed: false };
    for (const lowName of ["xhl-step", "xhl-dim"]) {
      const ch = registry.get(lowName);
      if (ch && ch.priority !== -2) ch.priority = -2;
    }
    const box = scroll.getBoundingClientRect();
    if (box.width === 0 && box.height === 0) {
      if (entry.activeParas.size) {
        for (const oldP of entry.activeParas) clearParaRanges(paraCache.get(oldP));
        entry.activeParas.clear();
        return { changed: true, hasWindowed: false };
      }
      return { changed: false, hasWindowed: false };
    }
    const viewH = box.height > 0 ? box.height : 960;
    const top = box.top - viewH * 0.75;
    const bottom = box.bottom + viewH * 0.75;
    const nextActive = new Set<DomElement>();
    let changed = false;
    let hasWindowed = false;

    let messages = entry.messages;
    if (!messages) {
      messages = scroll.getAttribute(PREVIEW_THEME) !== null ? [scroll] : Array.from(
        scroll.querySelectorAll(
          '[data-testid="assistant-message"],[data-testid="fanframe-rich-message"]',
        ),
      );
      entry.messages = messages;
    }

    let msgStart = 0;
    let monotonic = false;
    if (messages.length > 16) {
      const firstTop = messages[0]!.getBoundingClientRect().top;
      const lastTop = messages[messages.length - 1]!.getBoundingClientRect().top;
      if (firstTop <= lastTop) {
        monotonic = true;
        let lo = 0;
        let hi = messages.length;
        while (lo < hi) {
          const mid = (lo + hi) >>> 1;
          const r = messages[mid]!.getBoundingClientRect();
          if (r.height > 0 && r.bottom < top) lo = mid + 1;
          else hi = mid;
        }
        msgStart = lo;
      }
    }

    for (let m = msgStart; m < messages.length; m++) {
      const msg = messages[m]!;
      const msgRect = msg.getBoundingClientRect();
      if (monotonic && msgRect.height > 0 && msgRect.top > bottom) break;
      if (msgRect.height === 0 || msgRect.bottom < top || msgRect.top > bottom) continue;

      let msgCached = msgParaCache.get(msg);
      if (!msgCached || msgCached.structureVersion !== entry.structureVersion) {
        const paras: DomElement[] = [];
        for (const p of msg.querySelectorAll(msg === scroll ? ".ff-reader-text > p" : ".enrm-text > p")) {
          if (p.getAttribute("data-xhl-media") !== null) continue;
          if (p.closest(exclude) || p.closest('[data-xhl-ignore],[hidden],[aria-hidden="true"]')) continue;
          const pKids = p.children;
          if (pKids && pKids.length === 1 && pKids[0]?.tagName === "SPAN") {
            const sKids = pKids[0].children;
            if (sKids && sKids.length === 1 && sKids[0]?.tagName === "A") {
              const aKids = sKids[0].children;
              if (aKids && aKids.length === 1 && aKids[0]?.tagName === "IMG") continue;
            }
          }
          paras.push(p);
        }
        msgCached = {
          structureVersion: entry.structureVersion,
          textVersion: -1,
          paras,
          steps: [],
          entries: [],
        };
        msgParaCache.set(msg, msgCached);
      }
      const { paras } = msgCached;
      if (!paras.length) continue;

      if (msgCached.textVersion !== entry.textVersion) {
        const steps: number[] = [];
        const entries: ParaCache[] = [];
        let step = 0;
        for (const p of paras) {
          const raw = p.textContent ?? "";
          let cached = paraCache.get(p);
          if (!cached) {
            cached = { raw, chunks: buildLargeProseChunks(raw), midRanges: [], softRanges: [] };
            paraCache.set(p, cached);
          } else if (cached.raw !== raw) {
            cached.raw = raw;
            cached.chunks = buildLargeProseChunks(raw);
          }
          steps.push(step);
          entries.push(cached);
          step = (step + Math.max(1, cached.chunks.length)) % tierCount;
        }
        msgCached.steps = steps;
        msgCached.entries = entries;
        msgCached.textVersion = entry.textVersion;
      }

      const { steps, entries } = msgCached;

      let startIdx = 0;
      if (paras.length > 16) {
        let lo = 0;
        let hi = paras.length;
        while (lo < hi) {
          const mid = (lo + hi) >>> 1;
          if (paras[mid]!.getBoundingClientRect().bottom < top) lo = mid + 1;
          else hi = mid;
        }
        startIdx = lo;
      }

      for (let i = startIdx; i < paras.length; i++) {
        const p = paras[i]!;
        if (p.getAttribute("data-xhl-media") !== null) continue;
        const rect = p.getBoundingClientRect();
        if (rect.height > 0 && rect.top > bottom) break;
        if (rect.height === 0 || rect.bottom < top) continue;
        nextActive.add(p);
        const cached = entries[i]!;
        if (cached.raw.length >= 640) hasWindowed = true;
        const startStep = steps[i]!;
        if (cached.paintedRaw === cached.raw && cached.paintedStep === startStep) continue;
        clearParaRanges(cached);
        if (cached.chunks.length > 0) {
          const built = buildParaRanges(p, cached.chunks, startStep);
          cached.midRanges = built.midRanges;
          cached.softRanges = built.softRanges;
          if (cycleMid) for (const r of cached.midRanges) cycleMid.add(r);
          if (cycleSoft) for (const r of cached.softRanges) cycleSoft.add(r);
        }
        cached.paintedRaw = cached.raw;
        cached.paintedStep = startStep;
        changed = true;
      }
    }

    for (const oldP of entry.activeParas) {
      if (!nextActive.has(oldP)) {
        clearParaRanges(paraCache.get(oldP));
        changed = true;
      }
    }
    entry.activeParas = nextActive;
    return { changed, hasWindowed };
  };

  const syncBleedToneOverlay = () => {
    if (!canBleedTone || !registry) return;
    for (const h of nbMidHighlights) h.clear?.();
    for (const h of nbSoftHighlights) h.clear?.();
    const cycleByNode = new Map<DomNode, Array<[number, number, 1 | 2]>>();
    const addCycleSpans = (hl: DomHighlight | null, tier: 1 | 2) => {
      if (!hl || !hl.size) return;
      for (const r of hl) {
        if (r.startContainer !== r.endContainer) continue;
        let list = cycleByNode.get(r.startContainer);
        if (!list) {
          list = [];
          cycleByNode.set(r.startContainer, list);
        }
        list.push([r.startOffset, r.endOffset, tier]);
      }
    };
    addCycleSpans(cycleMid, 1);
    addCycleSpans(cycleSoft, 2);
    if (!cycleByNode.size) return;
    for (const slot of ["b", "s", "d"] as const) {
      for (let tier = 1; tier <= 4; tier++) {
        const src = registry.get(`xhl-nb-${slot}${tier}`);
        if (!src || !src.size) continue;
        for (const r of src) {
          if (r.startContainer !== r.endContainer) continue;
          const spans = cycleByNode.get(r.startContainer);
          if (!spans) continue;
          for (const [cStart, cEnd, cTier] of spans) {
            const lo = Math.max(r.startOffset, cStart);
            const hi = Math.min(r.endOffset, cEnd);
            if (lo >= hi) continue;
            if (cTier === 1 && slot !== "s") {
              nbMidHighlights[tier - 1]?.add(
                new StaticRange({
                  startContainer: r.startContainer as DomText,
                  startOffset: lo,
                  endContainer: r.endContainer as DomText,
                  endOffset: hi,
                }),
              );
            } else if (cTier === 2 && slot !== "d") {
              nbSoftHighlights[tier - 1]?.add(
                new StaticRange({
                  startContainer: r.startContainer as DomText,
                  startOffset: lo,
                  endContainer: r.endContainer as DomText,
                  endOffset: hi,
                }),
              );
            }
          }
        }
      }
    }
  };

  let cycleFrame = 0;
  let bleedFrame = 0;
  let bleedDirty = true;
  let allScrollsDirty = true;
  const dirtyScrolls = new Set<DomElement>();
  const scheduleCycle = (markBleed = false, targetScroll?: DomElement | null) => {
    if (markBleed) bleedDirty = true;
    if (targetScroll) dirtyScrolls.add(targetScroll);
    else allScrollsDirty = true;
    if (!canCycle || cycleFrame) return;
    cycleFrame = window.requestAnimationFrame(() => {
      cycleFrame = 0;
      let anyChanged = false;
      let anyWindowed = false;
      const targets = allScrollsDirty
        ? Array.from(readers.entries())
        : Array.from(dirtyScrolls)
            .map((s) => {
              const entry = readers.get(s);
              return entry ? ([s, entry] as const) : null;
            })
            .filter((x): x is readonly [DomElement, ReaderEntry] => x !== null);
      allScrollsDirty = false;
      dirtyScrolls.clear();
      for (const [scroll, entry] of targets) {
        if (scroll.isConnected) {
          const res = syncCycleForScroll(scroll, entry);
          if (res.changed) anyChanged = true;
          if (res.hasWindowed) anyWindowed = true;
        }
      }
      if (canBleedTone && (anyChanged || bleedDirty || anyWindowed)) {
        const immediate = anyChanged || bleedDirty;
        bleedDirty = false;
        if (immediate) syncBleedToneOverlay();
        if (!bleedFrame) {
          bleedFrame = window.requestAnimationFrame(() => {
            bleedFrame = 0;
            syncBleedToneOverlay();
          });
        }
      }
    });
  };

  const syncBaseFontSize = (scroll: DomElement, entry?: ReaderEntry) => {
    const sample = scroll.querySelector(
      ':is([data-testid="assistant-message"],[data-testid="fanframe-rich-message"]) .enrm-text :is(p:not(h1 + p),ul,ol)',
    );
    const size = sample?.style?.getPropertyValue?.("font-size")?.trim();
    if (size && /^\d+(?:\.\d+)?px$/.test(size)) {
      if (entry) entry.baseFontSize = size;
      if (scroll.style.getPropertyValue?.("--ff-xhl-base") !== size) {
        scroll.style.setProperty("--ff-xhl-base", size);
      }
    }
  };
  const detach = (scroll: DomElement) => {
    const entry = readers.get(scroll);
    if (!entry) return;
    scroll.removeEventListener("scroll", entry.onScroll);
    entry.resize?.disconnect();
    for (const p of entry.activeParas) clearParaRanges(paraCache.get(p));
    entry.activeParas.clear();
    entry.reader.destroy();
    scroll.style.removeProperty("--ff-xhl-base");
    if (!entry.hadStyle && scroll.getAttribute("style") === "") {
      scroll.removeAttribute("style");
    }
    readers.delete(scroll);
  };
  const attach = (scroll: DomElement) => {
    if (!scroll.isConnected || readers.has(scroll)) return;
    const hadStyle = scroll.getAttribute("style") !== null;
    const reader = mountReader(scroll, {
      blocks: scroll.getAttribute(PREVIEW_THEME) !== null ? ".ff-reader-text p" : blocks,
      exclude,
      scroller: scroll,
      fallback: false,
      theme: theme(scroll),
      watchAttributes: ["data-paseo-markdown-tag", "data-paseo-markdown-ignore", "data-testid"],
      ...readerOptions(activePrefs),
    });
    const onScroll = () => scheduleCycle(false, scroll);
    scroll.addEventListener("scroll", onScroll, { passive: true });
    const entry: ReaderEntry = {
      reader,
      hadStyle,
      activeParas: new Set(),
      onScroll,
      messages: null,
      structureVersion: 0,
      textVersion: 0,
      baseFontSize: null,
      resize: canCycle && typeof ResizeObserver === "function" ? new ResizeObserver(onScroll) : null,
    };
    readers.set(scroll, entry);
    entry.resize?.observe(scroll);
    syncBaseFontSize(scroll, entry);
    scheduleCycle(true);
  };
  for (const scroll of document.querySelectorAll(READER_ROOTS)) attach(scroll);
  const syncPalette = () => {
    if (activeSyncPalette !== syncPalette) return;
    const paletteOpts = {
      chromaScale: activePrefs.xhighlightChromaScale,
      hueShift: activePrefs.xhighlightHueShift,
      hueMirror: activePrefs.xhighlightHueMirror,
    };
    for (const { reader } of readers.values()) reader.update(paletteOpts);
  };
  activeSyncPalette = syncPalette;
  const observer = new MutationObserver((changes) => {
    let detachedAny = false;
    for (const scroll of Array.from(readers.keys())) {
      if (scroll.isConnected && scroll.matches(READER_ROOTS)) continue;
      detach(scroll);
      detachedAny = true;
    }
    let needsCycle = detachedAny;
    const structureDirtyScrolls = new Set<DomElement>();
    const textDirtyScrolls = new Set<DomElement>();
    for (const change of changes) {
      // React may replace or split text nodes without changing textContent.
      // StaticRanges still reference the old nodes, so invalidate just the edited paragraph.
      const targetEl =
        change.target.nodeType === 1
          ? (change.target as DomElement)
          : change.target.parentElement;
      const p = targetEl?.closest("p");
      const cached = p && paraCache.get(p);
      if (cached) cached.paintedRaw = undefined;
      if (change.type === "attributes") {
        if (change.target === document.documentElement) {
          for (const [root, { reader }] of readers) reader.update({ theme: theme(root) });
        } else if (targetEl) {
          if (targetEl.matches(READER_ROOTS)) {
            const entry = readers.get(targetEl);
            if (!entry) attach(targetEl);
            else if (change.attributeName === PREVIEW_THEME) entry.reader.update({ theme: theme(targetEl) });
          } else {
            const hostScroll = targetEl.closest(READER_ROOTS);
            if (hostScroll && readers.has(hostScroll)) {
              structureDirtyScrolls.add(hostScroll);
              textDirtyScrolls.add(hostScroll);
              needsCycle = true;
            }
          }
        }
        continue;
      }
      const hostScroll = targetEl?.closest(READER_ROOTS) ?? null;
      if (change.type === "characterData") {
        if (hostScroll && readers.has(hostScroll)) {
          textDirtyScrolls.add(hostScroll);
          needsCycle = true;
        }
        continue;
      }
      if (hostScroll) {
        if (readers.has(hostScroll)) {
          structureDirtyScrolls.add(hostScroll);
          textDirtyScrolls.add(hostScroll);
          needsCycle = true;
        }
        continue;
      }
      for (const node of change.addedNodes) {
        if (node.nodeType !== 1) continue;
        const el = node as DomElement;
        if (el.matches(READER_ROOTS)) attach(el);
        else {
          for (const scroll of el.querySelectorAll(READER_ROOTS)) attach(scroll);
        }
      }
    }
    for (const scroll of structureDirtyScrolls) {
      const entry = readers.get(scroll);
      if (!entry) continue;
      entry.messages = null;
      entry.structureVersion += 1;
      if (!entry.baseFontSize) syncBaseFontSize(scroll, entry);
      dirtyScrolls.add(scroll);
    }
    for (const scroll of textDirtyScrolls) {
      const entry = readers.get(scroll);
      if (entry) {
        entry.textVersion += 1;
        dirtyScrolls.add(scroll);
      }
    }
    if (needsCycle) {
      if (detachedAny) scheduleCycle(true);
      else if (dirtyScrolls.size) {
        for (const s of dirtyScrolls) {
          scheduleCycle(true, s);
          break;
        }
      }
    }
  });
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["data-testid", PREVIEW_THEME, "data-paseo-markdown-tag", "data-paseo-markdown-ignore", "data-xhl-ignore", "hidden", "aria-hidden"],
  });
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: [MODE_ATTR, PROSE_MODE_ATTR],
  });
  return () => {
    stopSummaryNumbers();
    if (activeSyncPalette === syncPalette) activeSyncPalette = null;
    if (cycleFrame) window.cancelAnimationFrame(cycleFrame);
    if (bleedFrame) window.cancelAnimationFrame(bleedFrame);
    observer.disconnect();
    for (const scroll of Array.from(readers.keys())) detach(scroll);
    if (registry) {
      if (cycleMid && registry.get(CYCLE_MID_NAME) === cycleMid) registry.delete(CYCLE_MID_NAME);
      if (cycleSoft && registry.get(CYCLE_SOFT_NAME) === cycleSoft) registry.delete(CYCLE_SOFT_NAME);
      nbMidHighlights.forEach((h, idx) => {
        if (registry.get(nbMidNames[idx]!) === h) registry.delete(nbMidNames[idx]!);
      });
      nbSoftHighlights.forEach((h, idx) => {
        if (registry.get(nbSoftNames[idx]!) === h) registry.delete(nbSoftNames[idx]!);
      });
    }
  };
}

function removeWebEnhancements(): void {
  activeTeardown?.();
  activeTeardown = null;
}

function applyWebEnhancements(): void {
  if (Platform.OS !== "web") return;
  removeWebEnhancements();

  let modeFrame = 0;
  const syncMode = (darkHint?: boolean) => {
    if (activeSyncMode !== syncMode) return;
    const isDark = typeof darkHint === "boolean" ? darkHint : detectDarkMode();
    if (typeof darkHint === "boolean") {
      lastReportedThemeDark = darkHint;
    }
    const next = isDark ? "dark" : "light";
    if (document.documentElement.getAttribute(MODE_ATTR) !== next) {
      document.documentElement.setAttribute(MODE_ATTR, next);
    }
    const proseMode = resolveProsePolarity(activePrefs.comfortBg, isDark);
    if (document.documentElement.getAttribute(PROSE_MODE_ATTR) !== proseMode) {
      document.documentElement.setAttribute(PROSE_MODE_ATTR, proseMode);
    }
    if (activePrefs.comfortBg === "auto") {
      if (document.documentElement.getAttribute(BG_ATTR) !== null) {
        document.documentElement.removeAttribute(BG_ATTR);
      }
    } else if (document.documentElement.getAttribute(BG_ATTR) !== activePrefs.comfortBg) {
      document.documentElement.setAttribute(BG_ATTR, activePrefs.comfortBg);
    }
  };
  const scheduleSyncMode = () => {
    if (!modeFrame) {
      modeFrame = window.requestAnimationFrame(() => {
        modeFrame = 0;
        syncMode();
      });
    }
  };
  activeSyncMode = syncMode;
  syncMode();

  // Catch async AppearanceProvider effects and Unistyles CSSOM insertRule() updates after hot-reload.
  const settleTimers: number[] = [
    window.setTimeout(() => syncMode(), 50),
    window.setTimeout(() => syncMode(), 250),
    window.setTimeout(() => syncMode(), 900),
  ];

  const style = document.createElement("style");
  style.setAttribute(STYLE_ATTR, "true");
  style.textContent = buildStylesheet(activePrefs);
  document.head.appendChild(style);

  const modeObserver = new MutationObserver(() => scheduleSyncMode());
  modeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class", "style", "data-theme"],
  });
  modeObserver.observe(document.body, {
    attributes: true,
    attributeFilter: ["class", "style", "data-theme"],
  });
  const rootElForMode = document.querySelector("#root");
  if (rootElForMode) {
    modeObserver.observe(rootElForMode, {
      attributes: true,
      attributeFilter: ["class", "style", "data-theme"],
    });
  }
  const headObserver = new MutationObserver((records) => {
    for (const rec of records) {
      const targetEl =
        rec.target.nodeType === 1
          ? (rec.target as DomElement)
          : rec.target.parentElement;
      if (targetEl?.getAttribute(STYLE_ATTR) === "true") continue;
      if (targetEl?.getAttribute("data-xhl-styles") !== null) continue;
      const targetId = targetEl?.getAttribute("id") ?? "";
      if (targetId.startsWith("Reanimated") || targetId.startsWith("enrm-")) continue;
      scheduleSyncMode();
      break;
    }
  });
  headObserver.observe(document.head, {
    childList: true,
    subtree: true,
    characterData: true,
  });
  const colorSchemeMedia = window.matchMedia?.("(prefers-color-scheme: dark)") ?? null;
  colorSchemeMedia?.addEventListener?.("change", scheduleSyncMode);
  window.addEventListener("focus", scheduleSyncMode);

  // The retired preference only controls classic highlighting for existing profiles.
  const stopProse = activePrefs.xhighlightTrial ? mountChatReader()
    : activePrefs.proseLayering ? mountProseLayer() : () => {};
  const stopMotion = activePrefs.smoothMotion ? mountFanframeMotion() : () => {};

  // Keep the scroll-to-bottom button's right edge aligned with the composer box.
  // Scope --ff-scroll-right directly on the button host (never documentElement, which would
  // invalidate styles across the entire document on the first upward scroll) and keep both the
  // attribute and variable on the host until unmount so exit animations never snap back to center.
  let alignFrame = 0;
  let lastHost: DomElement | null = null;
  let cachedScrollRight: string | null = null;
  let alignNeedsMeasure = true;
  let hostResizeObserver: DomResizeObserver | null = null;
  const clearHost = () => {
    hostResizeObserver?.disconnect();
    hostResizeObserver = null;
    if (lastHost) {
      lastHost.removeAttribute("data-ff-scroll-host");
      lastHost.style.removeProperty("--ff-scroll-right");
      lastHost = null;
    }
  };
  const alignScrollButton = () => {
    alignFrame = 0;
    if (lastHost && !lastHost.isConnected) {
      hostResizeObserver?.disconnect();
      hostResizeObserver = null;
      lastHost = null;
    }
    const btn = document.querySelector('[data-testid="scroll-to-bottom-button"]');
    if (!btn) return;
    // Find the nearest ancestor with position: absolute (scrollToBottomContainer).
    let host: DomElement | null = null;
    let probe = btn.parentElement;
    for (let depth = 0; probe && probe !== document.body && depth < 4; depth++) {
      if (probe === lastHost || window.getComputedStyle?.(probe)?.position === "absolute") {
        host = probe;
        break;
      }
      probe = probe.parentElement;
    }
    if (!host) return;
    const isNewHost = lastHost !== host;
    if (isNewHost && lastHost) {
      hostResizeObserver?.disconnect();
      hostResizeObserver = null;
      lastHost.removeAttribute("data-ff-scroll-host");
      lastHost.style.removeProperty("--ff-scroll-right");
    }
    lastHost = host;
    if (isNewHost && typeof ResizeObserver === "function") {
      hostResizeObserver = new ResizeObserver(() => {
        alignNeedsMeasure = true;
        scheduleAlign();
      });
      hostResizeObserver.observe(host);
    }

    let nextValue = cachedScrollRight;
    if (isNewHost || alignNeedsMeasure || nextValue === null) {
      const textarea = document.querySelector("textarea");
      if (textarea) {
        const hostRect = host.getBoundingClientRect();
        if (hostRect.width > 0) {
          let composerEl: DomElement = textarea;
          let cur = textarea.parentElement;
          while (cur && cur !== document.body) {
            const r = cur.getBoundingClientRect();
            if (r.width > 0 && r.width < hostRect.width - 8) {
              composerEl = cur;
            } else if (r.width >= hostRect.width - 8) {
              break;
            }
            cur = cur.parentElement;
          }
          const composerRect = composerEl.getBoundingClientRect();
          if (composerRect.width > 0) {
            const inset = Math.max(12, Math.round(hostRect.right - composerRect.right));
            nextValue = `${inset}px`;
            cachedScrollRight = nextValue;
            alignNeedsMeasure = false;
          }
        }
      }
    }

    if (host.getAttribute("data-ff-scroll-host") !== "true") {
      host.setAttribute("data-ff-scroll-host", "true");
    }
    if (nextValue && host.style.getPropertyValue?.("--ff-scroll-right") !== nextValue) {
      host.style.setProperty("--ff-scroll-right", nextValue);
    }
  };
  const scheduleAlign = () => {
    if (!alignFrame) alignFrame = window.requestAnimationFrame(alignScrollButton);
  };
  const onAlignResize = () => {
    alignNeedsMeasure = true;
    scheduleAlign();
  };
  scheduleAlign();
  const alignObserver = new MutationObserver((records) => {
    let relevant = Boolean(lastHost && !lastHost.isConnected);
    if (!relevant) {
      for (const rec of records) {
        const target =
          rec.target.nodeType === 1 ? (rec.target as DomElement) : rec.target.parentElement;
        if (target?.closest(CHAT_SCROLL_SELECTOR)) continue;
        for (const node of rec.addedNodes) {
          if (node.nodeType !== 1) continue;
          const el = node as DomElement;
          if (
            el.matches('[data-testid="scroll-to-bottom-button"],textarea') ||
            el.querySelector('[data-testid="scroll-to-bottom-button"],textarea')
          ) {
            relevant = true;
            if (el.matches("textarea") || el.querySelector("textarea")) alignNeedsMeasure = true;
            break;
          }
        }
        if (relevant) break;
      }
    }
    if (relevant) scheduleAlign();
  });
  alignObserver.observe(document.body, { childList: true, subtree: true });
  window.addEventListener("resize", onAlignResize);

  const stopSquareSpinners = mountSquareSpinners();
  const stopProjectTitleColors = mountProjectTitleColors();
  const stopSidebarNavGrid = activePrefs.sidebarNavGrid ? mountSidebarNavGrid() : () => {};
  const stopChatScrollGuard = mountChatScrollGuard();
  const stopChatFileLinks = activePrefs.openChatFilesWithDefaultApp
    ? mountChatFileLinkInterceptor()
    : () => {};

  activeTeardown = () => {
    if (activeSyncMode === syncMode) activeSyncMode = null;
    for (const timer of settleTimers) window.clearTimeout(timer);
    if (modeFrame) window.cancelAnimationFrame(modeFrame);
    if (alignFrame) window.cancelAnimationFrame(alignFrame);
    window.removeEventListener("focus", scheduleSyncMode);
    window.removeEventListener("resize", onAlignResize);
    alignObserver.disconnect();
    clearHost();
    document.documentElement.removeAttribute("data-ff-scroll-right");
    document.documentElement.style.removeProperty("--ff-scroll-right");
    stopChatFileLinks();
    stopChatScrollGuard();
    stopSidebarNavGrid();
    stopProjectTitleColors();
    stopSquareSpinners();
    stopMotion();
    stopProse();
    colorSchemeMedia?.removeEventListener?.("change", scheduleSyncMode);
    headObserver.disconnect();
    modeObserver.disconnect();
    style.remove();
    document.documentElement.removeAttribute(MODE_ATTR);
    document.documentElement.removeAttribute(PROSE_MODE_ATTR);
    document.documentElement.removeAttribute(BG_ATTR);
  };
}

function parseRouteContextFromLocation(): {
  serverId?: string;
  agentId?: string;
  workspaceId?: string;
} {
  const pathname = window.location?.pathname ?? "";
  const hash = window.location?.hash ?? "";
  const href = window.location?.href ?? "";
  const source = `${pathname} ${hash} ${href}`;
  const decodeSafe = (value: string): string => {
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  };
  const route = hash.startsWith("#/") ? hash.slice(1) : pathname + (window.location?.search ?? "");
  const hostMatch = route.match(/^\/(?:h|settings\/(?:device-)?hosts)\/([^/?#\s]+)/);
  const newWorkspaceHost = route.startsWith("/new?")
    ? route.match(/[?&]serverId=([^&#]+)/)?.[1]?.replace(/\+/g, " ")
    : undefined;
  const hostId = hostMatch?.[1] ?? newWorkspaceHost;
  const agentMatch = source.match(/\/agent\/([^/?#\s]+)/);
  const wsMatch = source.match(/\/workspace\/([^/?#\s]+)/);
  return {
    ...(hostId ? { serverId: decodeSafe(hostId) } : {}),
    ...(agentMatch?.[1] ? { agentId: decodeSafe(agentMatch[1]) } : {}),
    ...(wsMatch?.[1] ? { workspaceId: decodeSafe(wsMatch[1]) } : {}),
  };
}

let webToastEl: DomElement | null = null;
let webToastTimer = 0;

function clearWebToast(): void {
  if (webToastTimer) {
    window.clearTimeout(webToastTimer);
    webToastTimer = 0;
  }
  if (webToastEl) {
    webToastEl.remove();
    webToastEl = null;
  }
}

function showWebToast(message: string, variant: "info" | "error"): void {
  if (Platform.OS !== "web") return;
  clearWebToast();
  const isDark = document.documentElement.getAttribute(MODE_ATTR) !== "light";
  const toast = document.createElement("div");
  toast.setAttribute("data-ff-toast", "true");
  toast.setAttribute("role", "status");
  toast.textContent = message;
  toast.style.setProperty("position", "fixed");
  toast.style.setProperty("right", "18px");
  toast.style.setProperty("bottom", "18px");
  toast.style.setProperty("z-index", "2147483000");
  toast.style.setProperty("max-width", "380px");
  toast.style.setProperty("padding", "8px 12px");
  toast.style.setProperty("font-size", "12.5px");
  toast.style.setProperty("line-height", "1.45");
  toast.style.setProperty("pointer-events", "none");
  toast.style.setProperty("border-radius", "0");
  toast.style.setProperty(
    "background-color",
    isDark ? "#23262d" : "#f7f8fa",
  );
  toast.style.setProperty(
    "color",
    variant === "error"
      ? isDark
        ? "#e06c65"
        : "#b04138"
      : isDark
        ? "#d6ccbc"
        : "#1e222a",
  );
  toast.style.setProperty(
    "border",
    variant === "error"
      ? isDark
        ? "1px solid rgba(224, 108, 101, 0.55)"
        : "1px solid rgba(176, 65, 56, 0.45)"
      : isDark
        ? "1px solid rgba(214, 204, 188, 0.24)"
        : "1px solid rgba(30, 34, 42, 0.2)",
  );
  document.body.appendChild(toast);
  webToastEl = toast;
  webToastTimer = window.setTimeout(() => {
    clearWebToast();
  }, variant === "error" ? 4200 : 3200);
}

async function resolveInvokerForServer(
  invokers: Map<string | symbol, WebOpenFileEntry>,
  serverId?: string,
): Promise<WebOpenFileInvoker | null> {
  if (invokers.size === 0) return null;
  if (serverId) {
    for (const entry of invokers.values()) {
      if (entry.serverId === serverId) return entry.invoke;
    }
    const pending = Array.from(invokers.values())
      .map((entry) => entry.resolveServerId)
      .filter((p): p is Promise<string | null> => p !== null);
    if (pending.length > 0) {
      await Promise.allSettled(pending);
      for (const entry of invokers.values()) {
        if (entry.serverId === serverId) return entry.invoke;
      }
    }
    return null;
  }
  if (invokers.size === 1) {
    return invokers.values().next().value?.invoke ?? null;
  }
  return null;
}

function mountChatFileLinkInterceptor(): () => void {
  if (Platform.OS !== "web") return () => {};

  const onClickCapture = (rawEvent: unknown) => {
    if (!activePrefs.openChatFilesWithDefaultApp) return;
    const ev = rawEvent as {
      button?: number;
      ctrlKey?: boolean;
      metaKey?: boolean;
      shiftKey?: boolean;
      altKey?: boolean;
      defaultPrevented?: boolean;
      target?: DomNode | null;
      preventDefault?: () => void;
      stopPropagation?: () => void;
      stopImmediatePropagation?: () => void;
    };
    if (
      ev.defaultPrevented ||
      ev.button !== 0 ||
      ev.ctrlKey ||
      ev.metaKey ||
      ev.shiftKey ||
      ev.altKey
    ) {
      return;
    }

    const sel = window.getSelection?.();
    if (sel && sel.isCollapsed === false && sel.toString().trim().length > 0) {
      return;
    }

    const target = ev.target;
    if (!target) return;
    const el: DomElement | null =
      target.nodeType === 1 ? (target as DomElement) : target.parentElement;
    if (!el) return;

    const anchor = el.closest("a");
    if (!anchor) return;
    if (!anchor.closest('[data-testid="agent-chat-scroll"]')) return;
    if (anchor.getAttribute("download") !== null) return;

    const rawHref = anchor.getAttribute("href") ?? "";
    const normalizedPath = normalizeOpenFileHref(rawHref);
    if (!normalizedPath) return;

    const invokers = window.__paseoFanframeWeb?.openFileInvokers;
    if (!invokers || invokers.size === 0) return;

    ev.preventDefault?.();
    ev.stopPropagation?.();
    ev.stopImmediatePropagation?.();

    const route = parseRouteContextFromLocation();
    void (async () => {
      try {
        const invoke = await resolveInvokerForServer(invokers, route.serverId);
        if (!invoke) {
          showWebToast("无法匹配当前会话所属主机，请稍后重试。", "error");
          return;
        }
        const res = await invoke({
          path: normalizedPath,
          ...(route.agentId ? { agentId: route.agentId } : {}),
          ...(route.workspaceId ? { workspaceId: route.workspaceId } : {}),
        });
        if (res.ok) {
          if (res.mode === "revealed_executable") {
            showWebToast("已打开所在目录（安全策略不直接运行可执行文件）", "info");
          }
          return;
        }
        showWebToast(res.error ?? "无法使用系统默认应用打开该文件。", "error");
      } catch (err) {
        showWebToast(
          err instanceof Error ? `打开失败：${err.message}` : "无法使用系统默认应用打开该文件。",
          "error",
        );
      }
    })();
  };

  window.addEventListener("click", onClickCapture, true);
  return () => {
    window.removeEventListener("click", onClickCapture, true);
    clearWebToast();
  };
}

function resolveHostId(entry: WebOpenFileEntry): Promise<string | null> | undefined {
  if (!entry.loadServerId || entry.resolveServerId || entry.serverId) return;
  entry.resolveServerId = Promise.resolve().then(entry.loadServerId).catch(() => null).then((id) => {
    entry.serverId = id;
    entry.resolveServerId = null;
    return id;
  });
  return entry.resolveServerId;
}

const FANFRAME_WEB_SINGLETON_VERSION = 36;

function createWebSingleton(previous?: FanframeWebSingleton): FanframeWebSingleton {
  previous?.teardown();
  // A hot reload can leave markers from an earlier, already detached observer.
  document.documentElement.removeAttribute(MODE_ATTR);
  document.documentElement.removeAttribute(PROSE_MODE_ATTR);
  document.documentElement.removeAttribute(BG_ATTR);
  document.documentElement.removeAttribute("data-ff-scroll-right");
  document.documentElement.style.removeProperty("--ff-scroll-right");
  for (const style of document.head.querySelectorAll(`style[${STYLE_ATTR}="true"]`)) style.remove();
  const navMarkers = SIDEBAR_NAV_ATTRS.map((attr) => `[${attr}]`).join(",");
  for (const el of document.body.querySelectorAll(navMarkers)) {
    for (const attr of SIDEBAR_NAV_ATTRS) el.removeAttribute(attr);
  }

  // An old bundle's release closes over its own refCount, but unregisters its
  // host via the window's current map. Carry live registrations, never its count.
  class HostRegistrations extends Map<string | symbol, WebOpenFileEntry> {
    override set(key: string | symbol, entry: WebOpenFileEntry): this {
      super.set(key, entry);
      void (entry.resolveServerId ?? resolveHostId(entry))?.then(syncHost);
      syncHost();
      return this;
    }
    override delete(key: string | symbol): boolean {
      const removed = super.delete(key);
      if (removed) syncHost();
      return removed;
    }
  }

  const hosts = new HostRegistrations();
  let lastHost: string | undefined;
  const syncHost = () => {
    if (window.__paseoFanframeWeb !== singleton) return;
    if (singleton.refCount === 0 && hosts.size === 0) {
      singleton.teardown();
      delete window.__paseoFanframeWeb;
      return;
    }
    // Settings can cover a workspace without including its host in their URL.
    // Keep that workspace's scope until navigation identifies a different host.
    lastHost = parseRouteContextFromLocation().serverId ?? lastHost;
    const enabled = !lastHost || !hosts.size ||
      Array.from(hosts.values()).some((host) => host.serverId === lastHost);
    if (enabled && !activeTeardown) applyWebEnhancements();
    if (!enabled && activeTeardown) removeWebEnhancements();
  };
  const retryPendingHosts = () => {
    for (const entry of hosts.values()) void resolveHostId(entry)?.then(syncHost);
  };
  let lastHref = window.location?.href;
  const routeObserver = new MutationObserver(() => {
    if (lastHref === window.location?.href) return;
    lastHref = window.location?.href;
    syncHost();
  });
  const singleton: FanframeWebSingleton = {
    version: FANFRAME_WEB_SINGLETON_VERSION,
    refCount: 0,
    openFileInvokers: hosts,
    syncHost,
    reapply: () => {
      if (window.__paseoFanframeWeb !== singleton) return;
      activePrefs = readFanframePrefs();
      removeWebEnhancements();
      syncHost();
    },
    syncMode: (darkHint?: boolean) => {
      activeSyncMode?.(darkHint);
    },
    syncPalette: () => {
      if (window.__paseoFanframeWeb !== singleton) return;
      activePrefs = readFanframePrefs();
      activeSyncPalette?.();
    },
    teardown: () => {
      routeObserver.disconnect();
      window.removeEventListener("online", retryPendingHosts);
      window.removeEventListener("focus", retryPendingHosts);
      window.navigation?.removeEventListener("currententrychange", syncHost);
      window.removeEventListener("popstate", syncHost);
      window.removeEventListener("hashchange", syncHost);
      removeWebEnhancements();
      clearWebToast();
    },
  };
  for (const [key, entry] of previous?.openFileInvokers ?? []) hosts.set(key, entry);
  // Also catch SPA transitions in webviews without Navigation API events.
  routeObserver.observe(document.body, { childList: true, subtree: true });
  window.addEventListener("online", retryPendingHosts);
  window.addEventListener("focus", retryPendingHosts);
  window.navigation?.addEventListener("currententrychange", syncHost);
  window.addEventListener("popstate", syncHost);
  window.addEventListener("hashchange", syncHost);
  window.__paseoFanframeWeb = singleton;
  return singleton;
}

let localWebInstalls = 0;

export function installFanframeWeb(host?: {
  invoke: WebOpenFileInvoker;
  loadServerId: () => Promise<string | null>;
}): () => void {
  if (Platform.OS !== "web") return () => {};
  activePrefs = readFanframePrefs();
  const existing = window.__paseoFanframeWeb;
  const singleton = existing && existing.version >= FANFRAME_WEB_SINGLETON_VERSION
    ? existing : createWebSingleton(existing);
  localWebInstalls += 1;
  singleton.refCount += 1;
  // A per-module sequence would collide when two hosts evaluate the bundle separately.
  const key = Symbol("fanframe-host");
  if (host) {
    singleton.openFileInvokers.set(key, { ...host, serverId: null, resolveServerId: null });
  } else {
    singleton.syncHost();
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--localWebInstalls === 0) {
      clearCrossImageUrlCache();
      clearMediaMemoryCache();
    }
    singleton.refCount -= 1;
    if (host) window.__paseoFanframeWeb?.openFileInvokers.delete(key);
    singleton.syncHost();
  };
}

function isTransparentColor(value: string | undefined): boolean {
  if (!value) return true;
  const v = value.replace(/\s+/g, "").toLowerCase();
  return v === "transparent" || v === "rgba(0,0,0,0)";
}

function mountSquareSpinners(): () => void {
  if (Platform.OS !== "web") return () => {};
  const markedArcs = new Set<DomElement>();
  const markedHosts = new Set<DomElement>();
  const markedTabBadges = new Set<DomElement>();
  const checkedDivs = new WeakSet<DomElement>();
  const pendingRoots = new Set<DomElement>();
  let needsFullScan = true;
  let needsPrune = false;
  let frame = 0;

  interface SpinnerMatch {
    el: DomElement;
    topColor: string;
    parent: DomElement | null;
    tabBadge: DomElement | null;
  }

  const probe = (el: DomElement, matches: SpinnerMatch[]) => {
    // Spinner arcs are always empty leaf <div>s.
    if (markedArcs.has(el) || checkedDivs.has(el) || el.firstChild || !el.isConnected) return;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return;
    checkedDivs.add(el);
    if (rect.width < 10 || rect.width > 18 || Math.abs(rect.width - rect.height) > 2) return;
    const cs = window.getComputedStyle?.(el);
    if (!cs) return;
    const topColor = cs.borderTopColor;
    if (
      !topColor ||
      isTransparentColor(topColor) ||
      !isTransparentColor(cs.borderRightColor) ||
      !isTransparentColor(cs.borderBottomColor) ||
      !isTransparentColor(cs.borderLeftColor)
    ) {
      return;
    }
    const parent = el.parentElement && el.parentElement !== document.body ? el.parentElement : null;
    let tabBadge: DomElement | null = null;
    if (parent && parent.closest('[role="tab"]')) {
      const badgeContainer = parent.parentElement;
      if (badgeContainer && badgeContainer !== document.body) {
        const br = badgeContainer.getBoundingClientRect();
        if (br.width >= 10 && br.width <= 20 && br.height >= 10 && br.height <= 20) {
          tabBadge = badgeContainer;
        }
      }
    }
    matches.push({ el, topColor, parent, tabBadge });
  };

  const scanRoot = (root: DomElement, matches: SpinnerMatch[]) => {
    if (!root.isConnected) return;
    if (root.matches("div") && !root.firstChild) {
      probe(root, matches);
      return;
    }
    for (const el of root.querySelectorAll("div:empty")) {
      probe(el, matches);
    }
  };

  const scan = () => {
    frame = 0;
    if (needsPrune) {
      needsPrune = false;
      for (const el of Array.from(markedArcs)) {
        if (!el.isConnected) markedArcs.delete(el);
      }
      for (const el of Array.from(markedHosts)) {
        if (!el.isConnected) markedHosts.delete(el);
      }
      for (const el of Array.from(markedTabBadges)) {
        if (!el.isConnected) markedTabBadges.delete(el);
      }
    }

    const matches: SpinnerMatch[] = [];
    if (needsFullScan) {
      needsFullScan = false;
      pendingRoots.clear();
      scanRoot(document.body, matches);
    } else if (pendingRoots.size > 0) {
      const roots = Array.from(pendingRoots);
      pendingRoots.clear();
      for (const root of roots) scanRoot(root, matches);
    }

    // Apply DOM writes in a single pass after all geometry/style reads.
    for (const { el, topColor, parent, tabBadge } of matches) {
      markedArcs.add(el);
      el.setAttribute("data-ff-square-arc", "true");
      el.style.setProperty("--ff-spinner-color", topColor);
      if (parent) {
        markedHosts.add(parent);
        parent.setAttribute("data-ff-square-spinner", "true");
      }
      if (tabBadge) {
        markedTabBadges.add(tabBadge);
        tabBadge.setAttribute("data-ff-tab-spinner", "true");
      }
    }
  };

  const schedule = () => {
    if (!frame) frame = window.requestAnimationFrame(scan);
  };

  schedule();
  const observer = new MutationObserver((records) => {
    let hasWork = false;
    for (const rec of records) {
      for (const removed of rec.removedNodes) {
        if (removed.nodeType === 1) {
          needsPrune = true;
          hasWork = true;
          break;
        }
      }
      for (const added of rec.addedNodes) {
        if (added.nodeType !== 1) continue;
        const el = added as DomElement;
        if (el.getAttribute("data-ff-collapse-drawer") === "true") continue;
        if (el.matches("div") || el.firstChild) {
          pendingRoots.add(el);
          hasWork = true;
        }
      }
    }
    if (hasWork) schedule();
  });
  observer.observe(document.body, { childList: true, subtree: true });

  return () => {
    if (frame) window.cancelAnimationFrame(frame);
    observer.disconnect();
    for (const el of markedArcs) {
      el.removeAttribute("data-ff-square-arc");
      el.style.removeProperty("--ff-spinner-color");
    }
    for (const el of markedHosts) {
      el.removeAttribute("data-ff-square-spinner");
    }
    for (const el of markedTabBadges) {
      el.removeAttribute("data-ff-tab-spinner");
    }
    markedArcs.clear();
    markedHosts.clear();
    markedTabBadges.clear();
  };
}

const SIDEBAR_NAV_SCROLL = '[data-testid="sidebar-nav-scroll"]';
const SIDEBAR_PLUGINS_GROUP = '[data-testid="sidebar-plugins"]';
const SIDEBAR_NAV_ROOT = `${SIDEBAR_NAV_SCROLL},${SIDEBAR_PLUGINS_GROUP}`;
const SIDEBAR_NAV_ATTRS = [
  "data-ff-sidebar-nav-grid",
  "data-ff-sidebar-nav-pair",
  "data-ff-sidebar-nav-pair-wrap",
  "data-ff-sidebar-nav-pair-head",
  "data-ff-sidebar-nav-pair-body",
  "data-ff-sidebar-nav-custom",
  "data-ff-sidebar-nav-full",
  "data-ff-sidebar-nav-cell",
  "data-ff-sidebar-nav-pad",
  "data-ff-sidebar-nav-row",
  "data-ff-sidebar-nav-btn",
  "data-ff-sidebar-nav-press",
  "data-ff-sidebar-nav-content",
  "data-ff-sidebar-nav-label",
] as const;

function mountSidebarNavGrid(): () => void {
  if (Platform.OS !== "web") return () => {};

  const STANDARD_NAV_BTN_SELECTOR =
    '[data-testid="sidebar-global-new-workspace"],[data-testid="sidebar-sessions"],[data-testid="sidebar-search"],[data-testid="sidebar-schedules"],[data-testid^="plugin-sidebar-"]';
  const tracked = new Set<DomElement>();
  const titledBtns = new Map<DomElement, string>();
  let frame = 0;

  const mark = (el: DomElement, attr: (typeof SIDEBAR_NAV_ATTRS)[number]) => {
    if (el.getAttribute(attr) !== "true") {
      el.setAttribute(attr, "true");
    }
    tracked.add(el);
  };

  const clearElement = (el: DomElement) => {
    for (const attr of SIDEBAR_NAV_ATTRS) {
      if (el.getAttribute(attr) !== null) el.removeAttribute(attr);
    }
  };

  const collectGridItems = (root: DomElement): DomElement[] => {
    const out: DomElement[] = [];
    if (!root.children) return out;
    for (const child of root.children) {
      if (window.getComputedStyle?.(child)?.display === "contents") {
        out.push(...collectGridItems(child));
      } else {
        out.push(child);
      }
    }
    return out;
  };

  const findLabelChild = (btn: DomElement): DomElement | null => {
    if (!btn.children) return null;
    for (const child of btn.children) {
      if (child.matches("svg") || child.querySelector("svg")) continue;
      if ((child.textContent ?? "").trim().length > 0) return child;
    }
    return null;
  };

  // 0.21.5 renders sidebar rows through PressRow: the role=button is an
  // absolute-fill press layer beside the icon/label content instead of wrapping it.
  const hasOwnText = (el: DomElement): boolean => {
    for (let node = el.firstChild; node; node = node.nextSibling) {
      if (node.nodeType === 3 && ((node as DomText).data ?? "").trim().length > 0) return true;
    }
    return false;
  };

  const findLabelLeaf = (root: DomElement): DomElement | null => {
    let leaf: DomElement | null = null;
    const walk = (el: DomElement) => {
      if (leaf || !el.children) return;
      for (const child of el.children) {
        if (leaf) return;
        if (child.matches("svg")) continue;
        if ((child.textContent ?? "").trim().length === 0) continue;
        if (hasOwnText(child)) {
          leaf = child;
          return;
        }
        walk(child);
      }
    };
    walk(root);
    return leaf;
  };

  type NavRow = {
    rowEl: DomElement;
    itemEl: DomElement;
    contentEl: DomElement | null;
    labelEl: DomElement | null;
  };

  const resolveNavRow = (btn: DomElement): NavRow | null => {
    const rowEl = btn.parentElement;
    const itemEl = rowEl?.parentElement ?? null;
    if (!rowEl || !itemEl) return null;
    const labelInBtn = findLabelChild(btn);
    if (labelInBtn) return { rowEl, itemEl, contentEl: null, labelEl: labelInBtn };
    // PressRow model: the button itself is empty and absolute-fill; the label
    // lives in the sibling content View before the trailing slot.
    if (btn.querySelector("svg") || (btn.textContent ?? "").trim().length > 0) return null;
    if (window.getComputedStyle?.(btn)?.position !== "absolute") return null;
    let contentEl: DomElement | null = null;
    for (const sibling of Array.from(rowEl.children ?? [])) {
      if (sibling === btn) continue;
      if ((sibling.textContent ?? "").trim().length === 0) continue;
      contentEl = sibling;
      break;
    }
    if (!contentEl) return null;
    const labelEl = findLabelLeaf(contentEl);
    if (!labelEl) return null;
    return { rowEl, itemEl, contentEl, labelEl };
  };

  // In 0.20 each labeled button lives in a row and a padded item. In 0.21
  // the same search/new IDs also occur on standalone, icon-only titlebar buttons.
  // In 0.21.5 wide desktop wraps plugin rows in SidebarRow inside sidebar-nav-scroll,
  // while compact/mobile renders them directly inside [data-testid="sidebar-plugins"].
  const findNavRows = (root: DomElement): DomElement | null => {
    if (root.matches(SIDEBAR_PLUGINS_GROUP)) {
      for (const btn of root.querySelectorAll(STANDARD_NAV_BTN_SELECTOR)) {
        if (!btn.matches('button,[role="button"]')) continue;
        if (resolveNavRow(btn)) return root;
      }
      return null;
    }
    for (const btn of root.querySelectorAll(STANDARD_NAV_BTN_SELECTOR)) {
      if (!btn.matches('button,[role="button"]')) continue;
      const row = resolveNavRow(btn);
      if (!row || row.itemEl === root) continue;
      let group: DomElement | null = row.itemEl.parentElement;
      let extraWrappers = 0;
      while (group && group !== root) {
        // Mobile wraps the first item next to the close button.
        if (group.parentElement?.querySelector(':scope > [data-testid="sidebar-close"]')) {
          group = group.parentElement.parentElement;
          continue;
        }
        if (window.getComputedStyle?.(group)?.display === "contents") {
          group = group.parentElement;
          continue;
        }
        if (collectGridItems(group).length >= 2) break;
        const parent = group.parentElement;
        if (!parent || parent === root || parent.parentElement === root || extraWrappers >= 2) {
          break;
        }
        group = parent;
        extraWrappers += 1;
      }
      if (group && group !== root && root.contains?.(group) && collectGridItems(group).length >= 2) {
        return group;
      }
    }
    return null;
  };

  const clearTitle = (btn: DomElement, title: string) => {
    if (btn.getAttribute("title") === title) btn.removeAttribute("title");
    titledBtns.delete(btn);
  };

  const scan = () => {
    frame = 0;

    const nextMarkedAttrs = new Map<DomElement, Set<(typeof SIDEBAR_NAV_ATTRS)[number]>>();
    const markActive = (el: DomElement, attr: (typeof SIDEBAR_NAV_ATTRS)[number]) => {
      mark(el, attr);
      let attrs = nextMarkedAttrs.get(el);
      if (!attrs) {
        attrs = new Set();
        nextMarkedAttrs.set(el, attrs);
      }
      attrs.add(attr);
    };

    for (const root of document.body.querySelectorAll(SIDEBAR_NAV_ROOT)) {
      const gridEl = findNavRows(root);
      if (!gridEl) continue;
      const items = collectGridItems(gridEl);
      if (items.length < 2) continue;

      markActive(gridEl, "data-ff-sidebar-nav-grid");

      for (const item of items) {
        const buttons = Array.from(item.querySelectorAll('button,[role="button"]'));
        const standardButtons = buttons.filter((btn) => btn.matches(STANDARD_NAV_BTN_SELECTOR));

        // Preserve custom plugin header widgets (e.g. Paseo Bots) and separators untouched internally
        // while letting them span full edge-to-edge sidebar width.
        if (standardButtons.length === 0) {
          markActive(item, "data-ff-sidebar-nav-custom");
          continue;
        }

        const hasMobileCloseSibling =
          standardButtons.length === 1 &&
          buttons.length === 2 &&
          buttons.some((btn) => btn.parentElement === item && btn.matches('[data-testid="sidebar-close"]'));
        if (hasMobileCloseSibling) {
          markActive(item, "data-ff-sidebar-nav-full");
          for (const btn of buttons) {
            markActive(btn, "data-ff-sidebar-nav-btn");
            const rowEl = btn.parentElement;
            if (rowEl && item.contains?.(rowEl) && rowEl !== item) {
              markActive(rowEl, "data-ff-sidebar-nav-row");
              const padEl = rowEl.parentElement;
              if (padEl && item.contains?.(padEl) && padEl !== item) {
                markActive(padEl, "data-ff-sidebar-nav-pad");
              }
            }
          }
          continue;
        }

        if (standardButtons.length !== 1 || buttons.length !== 1) {
          markActive(item, "data-ff-sidebar-nav-custom");
          continue;
        }

        const btn = standardButtons[0]!;
        const row = resolveNavRow(btn);
        if (!row) {
          markActive(item, "data-ff-sidebar-nav-custom");
          continue;
        }
        markActive(item, "data-ff-sidebar-nav-cell");

        if (item.contains?.(row.rowEl)) {
          markActive(row.rowEl, "data-ff-sidebar-nav-row");
          for (
            let padEl = row.rowEl.parentElement;
            padEl && padEl !== item && item.contains?.(padEl);
            padEl = padEl.parentElement
          ) {
            markActive(padEl, "data-ff-sidebar-nav-pad");
          }
        }

        if (row.contentEl) {
          markActive(btn, "data-ff-sidebar-nav-press");
          markActive(row.contentEl, "data-ff-sidebar-nav-content");
        } else {
          markActive(btn, "data-ff-sidebar-nav-btn");
        }
        const labelEl = row.labelEl;
        if (labelEl) {
          markActive(labelEl, "data-ff-sidebar-nav-label");
          const labelText = (labelEl.textContent ?? "").trim();
          if (labelText && !btn.getAttribute("title")) {
            btn.setAttribute("title", labelText);
            titledBtns.set(btn, labelText);
          }
        }
      }
      if (root.matches(SIDEBAR_PLUGINS_GROUP) && items.length === 2 &&
          items.every(item => nextMarkedAttrs.get(item)?.has("data-ff-sidebar-nav-cell"))) {
        markActive(gridEl, "data-ff-sidebar-nav-pair");
        const pairBody = gridEl.parentElement;
        const pairWrap = pairBody?.parentElement;
        if (pairBody?.tagName === "DIV" && pairWrap?.tagName === "DIV" && pairWrap.children) {
          let pairHead: DomElement | null = null;
          for (const child of pairWrap.children) {
            if (child === pairBody || child.tagName !== "DIV") continue;
            if (child.querySelector(':scope > [data-testid="sidebar-plugins-header"]')) {
              pairHead = child;
              break;
            }
          }
          if (pairHead) {
            markActive(pairWrap, "data-ff-sidebar-nav-pair-wrap");
            markActive(pairHead, "data-ff-sidebar-nav-pair-head");
            markActive(pairBody, "data-ff-sidebar-nav-pair-body");
          }
        }
      }
    }

    // Clear stale attributes from elements no longer part of a sidebar nav grid or whose role changed.
    for (const [btn, title] of titledBtns) {
      const active = nextMarkedAttrs.get(btn);
      if (!active?.has("data-ff-sidebar-nav-btn") && !active?.has("data-ff-sidebar-nav-press")) {
        clearTitle(btn, title);
      }
    }
    for (const el of Array.from(tracked)) {
      const activeAttrs = nextMarkedAttrs.get(el);
      if (!activeAttrs) {
        clearElement(el);
        tracked.delete(el);
      } else {
        for (const attr of SIDEBAR_NAV_ATTRS) {
          if (!activeAttrs.has(attr) && el.getAttribute(attr) !== null) {
            el.removeAttribute(attr);
          }
        }
      }
    }
  };

  let scheduled = false;
  const runScan = () => {
    scheduled = false;
    frame = 0;
    scan();
  };

  const schedule = () => {
    if (scheduled) return;
    scheduled = true;
    frame = window.requestAnimationFrame(runScan);
    // Fallback for background tabs or immediate drawer transitions where rAF may be deferred.
    void Promise.resolve().then(() => {
      if (scheduled) {
        if (frame) window.cancelAnimationFrame(frame);
        runScan();
      }
    });
  };

  scan();
  const affectsSidebarNav = (records: DomMutationRecord[]): boolean => {
    for (const rec of records) {
      const target =
        rec.target.nodeType === 1 ? (rec.target as DomElement) : rec.target.parentElement;
      if (target?.closest(CHAT_SCROLL_SELECTOR)) continue;
      if (rec.type === "attributes") return true;
      if (target?.closest(SIDEBAR_NAV_ROOT) || target?.closest('[data-testid="sidebar-plugins-header"]')) return true;
      for (const node of rec.addedNodes) {
        if (node.nodeType !== 1) continue;
        const el = node as DomElement;
        if (el.matches(SIDEBAR_NAV_ROOT) || el.querySelector(SIDEBAR_NAV_ROOT)) return true;
      }
      for (const node of rec.removedNodes) {
        if (node.nodeType !== 1) continue;
        const el = node as DomElement;
        if (tracked.has(el) || el.matches(SIDEBAR_NAV_ROOT) || el.querySelector(SIDEBAR_NAV_ROOT)) {
          return true;
        }
      }
    }
    return false;
  };
  const observer = new MutationObserver((records) => {
    if (affectsSidebarNav(records)) schedule();
  });
  observer.observe(document.body, {
    childList: true, subtree: true, attributes: true, attributeFilter: ["data-testid", "role"],
  });

  return () => {
    scheduled = false;
    if (frame) window.cancelAnimationFrame(frame);
    observer.disconnect();
    for (const el of tracked) clearElement(el);
    tracked.clear();
    for (const [btn, title] of titledBtns) clearTitle(btn, title);
  };
}

function mountProjectTitleColors(): () => void {
  if (Platform.OS !== "web") return () => {};

  const coloredRows = new Set<DomElement>();
  const coloredTitles = new Set<DomElement>();
  let scheduled = false;

  const findIconBgColor = (iconBox: DomElement): string | null => {
    if (iconBox.querySelector("img")) return null;
    const candidates: DomElement[] = [iconBox, ...Array.from(iconBox.querySelectorAll("div"))];
    for (const el of candidates) {
      const bg = window.getComputedStyle?.(el)?.backgroundColor;
      if (bg && !isTransparentColor(bg)) return bg;
    }
    return null;
  };

  const scan = () => {
    scheduled = false;

    for (const row of Array.from(coloredRows)) {
      if (!row.isConnected) coloredRows.delete(row);
    }
    for (const el of Array.from(coloredTitles)) {
      if (!el.isConnected) coloredTitles.delete(el);
    }

    const activeRows = new Set<DomElement>();
    const activeTitles = new Set<DomElement>();

    for (const row of document.body.querySelectorAll('[data-testid^="sidebar-project-row-"]')) {
      const rowKids = row.children ? Array.from(row.children) : [];
      const left = rowKids[0];
      if (!left || !left.children) continue;
      const leftKids = Array.from(left.children);
      const iconBox = leftKids[0];
      const titleBox = leftKids[1];
      if (!iconBox || !titleBox) continue;

      const bgColor = findIconBgColor(iconBox);
      if (!bgColor) continue;

      row.style.setProperty("--ff-project-color", bgColor);
      coloredRows.add(row);
      activeRows.add(row);

      const titleTargets: DomElement[] = [titleBox, ...Array.from(titleBox.querySelectorAll("div,span"))];
      for (const t of titleTargets) {
        if (t.getAttribute("data-ff-project-title") !== "true") {
          t.setAttribute("data-ff-project-title", "true");
        }
        coloredTitles.add(t);
        activeTitles.add(t);
      }
    }

    for (const row of Array.from(coloredRows)) {
      if (!activeRows.has(row)) {
        row.style.removeProperty("--ff-project-color");
        coloredRows.delete(row);
      }
    }
    for (const el of Array.from(coloredTitles)) {
      if (!activeTitles.has(el)) {
        el.removeAttribute("data-ff-project-title");
        coloredTitles.delete(el);
      }
    }
  };

  const schedule = () => {
    if (scheduled) return;
    scheduled = true;
    void Promise.resolve().then(() => {
      if (scheduled) scan();
    });
  };

  scan();
  const PROJECT_ROW_SELECTOR = '[data-testid^="sidebar-project-row-"]';
  const affectsProjectRows = (records: DomMutationRecord[]): boolean => {
    for (const rec of records) {
      const target =
        rec.target.nodeType === 1 ? (rec.target as DomElement) : rec.target.parentElement;
      if (target?.closest(CHAT_SCROLL_SELECTOR)) continue;
      if (target?.closest(PROJECT_ROW_SELECTOR)) return true;
      for (const node of rec.addedNodes) {
        if (node.nodeType !== 1) continue;
        const el = node as DomElement;
        if (el.matches(PROJECT_ROW_SELECTOR) || el.querySelector(PROJECT_ROW_SELECTOR)) return true;
      }
      for (const node of rec.removedNodes) {
        if (node.nodeType !== 1) continue;
        const el = node as DomElement;
        if (
          coloredRows.has(el) ||
          el.matches(PROJECT_ROW_SELECTOR) ||
          el.querySelector(PROJECT_ROW_SELECTOR)
        ) {
          return true;
        }
      }
    }
    return false;
  };
  const observer = new MutationObserver((records) => {
    if (affectsProjectRows(records)) schedule();
  });
  observer.observe(document.body, { childList: true, subtree: true });

  return () => {
    scheduled = false;
    observer.disconnect();
    for (const row of coloredRows) row.style.removeProperty("--ff-project-color");
    for (const el of coloredTitles) el.removeAttribute("data-ff-project-title");
    coloredRows.clear();
    coloredTitles.clear();
  };
}

const CHAT_SCROLL_SELECTOR = '[data-testid="agent-chat-scroll"]';
const CHAT_ROW_DISCLOSURE_SELECTOR = '[data-testid="turn-summary"],[data-testid="tool-call-group"]';
const CHAT_DISCLOSURE_SELECTOR =
  '[data-testid="turn-summary"],[data-testid="tool-call-group"],[data-testid="tool-call-badge"],summary';

function mountChatScrollGuard(): () => void {
  if (Platform.OS !== "web") return () => {};

  const BOTTOM_EPSILON = 24;
  const INITIAL_GRACE_MS = 900;
  const ROUTE_GRACE_MS = 700;
  const EXPLICIT_JUMP_MS = 1000;
  const DOWNWARD_INPUT_WINDOW_MS = 1200;

  interface GuardState {
    el: DomElement;
    followingBottom: boolean;
    initialGraceUntil: number;
    explicitJumpUntil: number;
    lastDownwardInputAt: number;
    inAllowedAutoScroll: boolean;
    lastScrollTop: number;
    lastScrollHeight: number;
    lastClientHeight: number;
    lastHref: string;
    lastTouchY: number | null;
    scrollbarDragging: boolean;
    cleanup: () => void;
  }

  const guards = new Map<DomElement, GuardState>();

  const isEditableTarget = (target: DomNode | null | undefined): boolean => {
    if (!target || target.nodeType !== 1) return false;
    const editable = (target as DomElement).closest("input,textarea,[contenteditable]");
    if (!editable) return false;
    const tag = (editable.tagName ?? "").toLowerCase();
    return (
      tag === "input" ||
      tag === "textarea" ||
      (editable.getAttribute("contenteditable") ?? "").toLowerCase() !== "false"
    );
  };

  const hasInnerScrollable = (
    target: DomNode | null | undefined,
    stopEl: DomElement,
    dir: "up" | "down",
  ): boolean => {
    let cur: DomElement | null = target && target.nodeType === 1 ? (target as DomElement) : null;
    while (cur && cur !== stopEl && cur !== document.body) {
      const oy = window.getComputedStyle?.(cur)?.overflowY;
      if ((oy === "auto" || oy === "scroll") && cur.scrollHeight > cur.clientHeight + 1) {
        if (dir === "up" && cur.scrollTop > 0) return true;
        if (dir === "down" && cur.scrollTop + cur.clientHeight < cur.scrollHeight - 1) return true;
      }
      cur = cur.parentElement;
    }
    return false;
  };

  const distanceFromBottom = (el: DomElement): number =>
    Math.max(0, el.scrollHeight - el.clientHeight - el.scrollTop);

  const detach = (state: GuardState) => {
    state.followingBottom = false;
    state.initialGraceUntil = 0;
    state.explicitJumpUntil = 0;
  };

  const attach = (el: DomElement) => {
    if (guards.has(el)) return;

    const isHiddenInitial = window.getComputedStyle?.(el)?.opacity === "0";
    const initialDist = distanceFromBottom(el);
    const fitsViewport = el.clientHeight === 0 || el.scrollHeight <= el.clientHeight + 2;

    const hadOwnScrollTo = Object.prototype.hasOwnProperty.call(el, "scrollTo");
    const origScrollTo = el.scrollTo;

    const state: GuardState = {
      el,
      followingBottom: isHiddenInitial || fitsViewport || initialDist <= BOTTOM_EPSILON,
      initialGraceUntil: isHiddenInitial || el.clientHeight === 0 ? performance.now() + INITIAL_GRACE_MS : 0,
      explicitJumpUntil: 0,
      lastDownwardInputAt: 0,
      inAllowedAutoScroll: false,
      lastScrollTop: el.scrollTop,
      lastScrollHeight: el.scrollHeight,
      lastClientHeight: el.clientHeight,
      lastHref: window.location?.href ?? "",
      lastTouchY: null,
      scrollbarDragging: false,
      cleanup: () => {},
    };

    const syncMetrics = () => {
      state.lastScrollTop = el.scrollTop;
      state.lastScrollHeight = el.scrollHeight;
      state.lastClientHeight = el.clientHeight;
    };

    if (typeof origScrollTo === "function") {
      el.scrollTo = (...args: unknown[]) => {
        const href = window.location?.href ?? "";
        if (href && href !== state.lastHref) {
          state.lastHref = href;
          state.followingBottom = true;
          state.initialGraceUntil = performance.now() + ROUTE_GRACE_MS;
        }

        let targetTop: number | undefined;
        if (args.length >= 1 && typeof args[0] === "object" && args[0] !== null) {
          const maybeTop = (args[0] as { top?: unknown }).top;
          if (typeof maybeTop === "number") targetTop = maybeTop;
        } else if (args.length >= 2 && typeof args[1] === "number") {
          targetTop = args[1];
        }

        const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
        const isBottomJump =
          typeof targetTop === "number" && maxScroll > 2 && targetTop >= maxScroll - 4;

        if (!isBottomJump) {
          origScrollTo.apply(el, args);
          syncMetrics();
          return;
        }

        const now = performance.now();
        const hidden = window.getComputedStyle?.(el)?.opacity === "0";
        const inExplicitJump = now < state.explicitJumpUntil;
        const inInitialGrace = now < state.initialGraceUntil;

        const prevMax = Math.max(0, state.lastScrollHeight - state.lastClientHeight);
        const wasFarFromBottom =
          prevMax > 2 &&
          prevMax - state.lastScrollTop > BOTTOM_EPSILON * 2 &&
          el.scrollTop < maxScroll - BOTTOM_EPSILON * 2;

        if (!hidden && !inExplicitJump && !inInitialGrace && wasFarFromBottom) {
          state.followingBottom = false;
        }

        const allowed = hidden || inExplicitJump || inInitialGrace || state.followingBottom;
        if (!allowed) {
          state.lastScrollHeight = el.scrollHeight;
          state.lastClientHeight = el.clientHeight;
          return;
        }

        state.inAllowedAutoScroll = true;
        try {
          origScrollTo.apply(el, args);
        } finally {
          state.inAllowedAutoScroll = false;
        }
        syncMetrics();
      };
    }

    const noteDownwardInput = () => {
      state.lastDownwardInputAt = performance.now();
      if (distanceFromBottom(el) <= BOTTOM_EPSILON) {
        state.followingBottom = true;
      }
    };

    const onWheel = (rawEvent: unknown) => {
      const ev = rawEvent as { ctrlKey?: boolean; deltaY?: number; target?: DomNode | null };
      if (ev.ctrlKey || typeof ev.deltaY !== "number") return;
      if (ev.deltaY < 0) {
        if (
          (state.followingBottom || state.initialGraceUntil > 0 || state.explicitJumpUntil > 0) &&
          !hasInnerScrollable(ev.target, el, "up")
        ) {
          detach(state);
        }
      } else if (ev.deltaY > 0) {
        if (!hasInnerScrollable(ev.target, el, "down")) {
          noteDownwardInput();
        }
      }
    };

    const onKeyDown = (rawEvent: unknown) => {
      const ev = rawEvent as { key?: string; shiftKey?: boolean; target?: DomNode | null };
      if (isEditableTarget(ev.target)) return;
      const key = ev.key ?? "";
      if (
        key === "ArrowUp" ||
        key === "PageUp" ||
        key === "Home" ||
        (key === " " && ev.shiftKey)
      ) {
        if (!hasInnerScrollable(ev.target, el, "up")) {
          detach(state);
        }
      } else if (
        key === "ArrowDown" ||
        key === "PageDown" ||
        key === "End" ||
        (key === " " && !ev.shiftKey)
      ) {
        if (!hasInnerScrollable(ev.target, el, "down")) {
          noteDownwardInput();
        }
      }
    };

    const onTouchStart = (rawEvent: unknown) => {
      const ev = rawEvent as { touches?: ArrayLike<{ clientY?: number }> };
      const y = ev.touches && ev.touches.length > 0 ? ev.touches[0]?.clientY : undefined;
      state.lastTouchY = typeof y === "number" ? y : null;
    };

    const onTouchMove = (rawEvent: unknown) => {
      const ev = rawEvent as {
        touches?: ArrayLike<{ clientY?: number }>;
        target?: DomNode | null;
      };
      const y = ev.touches && ev.touches.length > 0 ? ev.touches[0]?.clientY : undefined;
      if (typeof y !== "number") return;
      if (state.lastTouchY !== null) {
        if (
          y > state.lastTouchY + 2 &&
          (state.followingBottom || state.initialGraceUntil > 0 || state.explicitJumpUntil > 0) &&
          !hasInnerScrollable(ev.target, el, "up")
        ) {
          detach(state);
        } else if (y < state.lastTouchY - 2 && !hasInnerScrollable(ev.target, el, "down")) {
          noteDownwardInput();
        }
      }
      state.lastTouchY = y;
    };

    const onTouchEnd = () => {
      state.lastTouchY = null;
    };

    const onScroll = () => {
      if (state.inAllowedAutoScroll) {
        syncMetrics();
        return;
      }
      const curTop = el.scrollTop;
      const curHeight = el.scrollHeight;
      const curClient = el.clientHeight;
      const dist = Math.max(0, curHeight - curClient - curTop);
      const shrank = curHeight < state.lastScrollHeight - 2;

      if (!shrank && curTop < state.lastScrollTop - 2 && dist > BOTTOM_EPSILON) {
        detach(state);
      } else if (dist <= BOTTOM_EPSILON) {
        const movedDown = curTop > state.lastScrollTop + 1;
        const recentDownInput =
          performance.now() - state.lastDownwardInputAt <= DOWNWARD_INPUT_WINDOW_MS;
        if (movedDown && (recentDownInput || state.scrollbarDragging)) {
          state.followingBottom = true;
        }
      }
      state.lastScrollTop = curTop;
      state.lastScrollHeight = curHeight;
      state.lastClientHeight = curClient;
    };

    el.addEventListener?.("wheel", onWheel, { capture: true, passive: true });
    el.addEventListener?.("keydown", onKeyDown, { capture: true, passive: true });
    el.addEventListener?.("touchstart", onTouchStart, { capture: true, passive: true });
    el.addEventListener?.("touchmove", onTouchMove, { capture: true, passive: true });
    el.addEventListener?.("touchend", onTouchEnd, { capture: true, passive: true });
    el.addEventListener?.("touchcancel", onTouchEnd, { capture: true, passive: true });
    el.addEventListener?.("scroll", onScroll, { capture: true, passive: true });

    state.cleanup = () => {
      el.removeEventListener?.("wheel", onWheel, { capture: true, passive: true });
      el.removeEventListener?.("keydown", onKeyDown, { capture: true, passive: true });
      el.removeEventListener?.("touchstart", onTouchStart, { capture: true, passive: true });
      el.removeEventListener?.("touchmove", onTouchMove, { capture: true, passive: true });
      el.removeEventListener?.("touchend", onTouchEnd, { capture: true, passive: true });
      el.removeEventListener?.("touchcancel", onTouchEnd, { capture: true, passive: true });
      el.removeEventListener?.("scroll", onScroll, { capture: true, passive: true });
      if (typeof origScrollTo === "function") {
        if (hadOwnScrollTo) {
          el.scrollTo = origScrollTo;
        } else {
          delete (el as { scrollTo?: unknown }).scrollTo;
        }
      }
    };

    guards.set(el, state);
  };

  const scan = () => {
    for (const [el, state] of Array.from(guards.entries())) {
      if (!el.isConnected) {
        state.cleanup();
        guards.delete(el);
      }
    }
    for (const el of document.querySelectorAll(CHAT_SCROLL_SELECTOR)) {
      attach(el);
    }
  };

  const findGuardForNode = (node: DomElement | null): GuardState | null => {
    if (!node) return null;
    const direct = node.closest(CHAT_SCROLL_SELECTOR);
    if (direct && guards.has(direct)) return guards.get(direct) ?? null;
    let cur: DomElement | null = node.parentElement;
    for (let depth = 0; cur && cur !== document.body && depth < 6; depth++) {
      for (const candidate of cur.querySelectorAll(CHAT_SCROLL_SELECTOR)) {
        const state = guards.get(candidate);
        if (!state) continue;
        const rect = candidate.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) return state;
      }
      cur = cur.parentElement;
    }
    return null;
  };

  const markScrollJumpFromTarget = (target: DomNode | null | undefined, allowScrollbarDrag: boolean) => {
    if (!target || target.nodeType !== 1) return;
    const el = target as DomElement;
    const jumpBtn = el.closest('[data-testid="scroll-to-bottom-button"]');
    if (jumpBtn) {
      const targetGuard = findGuardForNode(jumpBtn);
      const targets = targetGuard ? [targetGuard] : Array.from(guards.values());
      const until = performance.now() + EXPLICIT_JUMP_MS;
      for (const state of targets) {
        state.followingBottom = true;
        state.explicitJumpUntil = until;
      }
      return;
    }
    if (allowScrollbarDrag) {
      const grab = el.closest('[data-testid="workspace-overlay-scrollbar-grab"]');
      if (grab) {
        const targetGuard = findGuardForNode(grab);
        if (targetGuard) targetGuard.scrollbarDragging = true;
        return;
      }
    }
    const disclosure = el.closest(CHAT_DISCLOSURE_SELECTOR);
    if (disclosure) {
      const scrollEl = disclosure.closest(CHAT_SCROLL_SELECTOR);
      const state = scrollEl ? guards.get(scrollEl) : null;
      if (state) detach(state);
    }
  };

  const onGlobalPointerDown = (rawEvent: unknown) => {
    const target = (rawEvent as { target?: DomNode | null })?.target;
    markScrollJumpFromTarget(target, true);
  };

  const onGlobalClick = (rawEvent: unknown) => {
    const target = (rawEvent as { target?: DomNode | null })?.target;
    markScrollJumpFromTarget(target, false);
  };

  const onGlobalKeyDown = (rawEvent: unknown) => {
    const ev = rawEvent as { key?: string; target?: DomNode | null };
    if (ev.key === "Enter" || ev.key === " ") {
      markScrollJumpFromTarget(ev.target, false);
    }
  };

  const endScrollbarDrag = () => {
    for (const state of guards.values()) {
      state.scrollbarDragging = false;
    }
  };

  window.addEventListener("pointerdown", onGlobalPointerDown, true);
  window.addEventListener("click", onGlobalClick, true);
  window.addEventListener("keydown", onGlobalKeyDown, true);
  window.addEventListener("pointerup", endScrollbarDrag, true);
  window.addEventListener("pointercancel", endScrollbarDrag, true);
  window.addEventListener("blur", endScrollbarDrag);

  let frame = 0;
  const schedule = () => {
    if (!frame) {
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        scan();
      });
    }
  };

  scan();
  const observer = new MutationObserver((records) => {
    for (const [el] of guards) {
      if (!el.isConnected) {
        schedule();
        return;
      }
    }
    for (const rec of records) {
      const target =
        rec.target.nodeType === 1 ? (rec.target as DomElement) : rec.target.parentElement;
      if (target?.closest(CHAT_SCROLL_SELECTOR)) continue;
      for (const node of rec.addedNodes) {
        if (node.nodeType !== 1) continue;
        const el = node as DomElement;
        if (el.matches(CHAT_SCROLL_SELECTOR) || el.querySelector(CHAT_SCROLL_SELECTOR)) {
          schedule();
          return;
        }
      }
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });

  return () => {
    if (frame) window.cancelAnimationFrame(frame);
    observer.disconnect();
    window.removeEventListener("pointerdown", onGlobalPointerDown, true);
    window.removeEventListener("click", onGlobalClick, true);
    window.removeEventListener("keydown", onGlobalKeyDown, true);
    window.removeEventListener("pointerup", endScrollbarDrag, true);
    window.removeEventListener("pointercancel", endScrollbarDrag, true);
    window.removeEventListener("blur", endScrollbarDrag);
    for (const state of guards.values()) state.cleanup();
    guards.clear();
  };
}

function mountFanframeMotion(): () => void {
  if (Platform.OS !== "web") return () => {};
  const reducedMotion = () =>
    Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  const CARD_SELECTOR = '[data-fan-inline-viz],[data-fan-media-preview],details > :not(summary)';
  const TRIGGER_SELECTOR =
    'button,[role="button"],[tabindex="0"],[data-testid="tool-call-badge"],[data-testid="tool-call-group"],[data-testid="turn-summary"],summary';
  const IDENTITY_ATTRS = [
    "id",
    "data-testid",
    "data-history-row-id",
    "data-message-id",
    "data-index",
    "data-ff-square-spinner",
    "data-ff-square-arc",
  ] as const;
  const IDENTITY_SELECTOR = IDENTITY_ATTRS.map((a) => `[${a}]`).join(",");

  interface ClickScopeMeta {
    ts: number;
    triggerTop: number;
    triggerBottom: number;
    inChatScroll: boolean;
    scrollEl: DomElement | null;
    preScrollTop: number;
  }

  interface PreCollapseRect {
    top: number;
    height: number;
  }

  const animated = new WeakSet<DomElement>();
  const recentClickScopes = new Map<DomElement, ClickScopeMeta>();
  const preCollapseRects = new WeakMap<DomElement, PreCollapseRect>();
  const activeDrawers = new Set<{ el: DomElement; cleanup: () => void }>();

  const isInsideChatScroll = (el: DomElement | null): boolean =>
    Boolean(el?.closest(CHAT_SCROLL_SELECTOR));

  const isSyntheticGhost = (el: DomElement): boolean =>
    el.getAttribute("data-ff-collapse-ghost") === "true" ||
    el.getAttribute("data-ff-collapse-drawer") === "true";

  const clearActiveDrawersIn = (container: DomElement | null) => {
    for (const entry of Array.from(activeDrawers)) {
      if (!container || !entry.el.isConnected || container.contains?.(entry.el)) {
        entry.cleanup();
      }
    }
  };

  const stripCloneIdentity = (root: DomElement) => {
    for (const attr of IDENTITY_ATTRS) root.removeAttribute(attr);
    for (const desc of root.querySelectorAll(IDENTITY_SELECTOR)) {
      for (const attr of IDENTITY_ATTRS) desc.removeAttribute(attr);
    }
  };

  const cancelForeignAnimations = (el: DomElement) => {
    const anims = el.getAnimations?.();
    if (!anims) return;
    for (const anim of anims) {
      try {
        anim.cancel();
      } catch {
        // Ignore already-finished animations.
      }
    }
  };

  const recordScopeFromTarget = (target: DomNode | null | undefined) => {
    if (!target || target.nodeType !== 1) return;
    const trigger = (target as DomElement).closest(TRIGGER_SELECTOR);
    if (!trigger) return;
    const now = performance.now();
    const scrollEl = trigger.closest(CHAT_SCROLL_SELECTOR);
    const inChatScroll = Boolean(scrollEl);
    const triggerRect = trigger.getBoundingClientRect();
    const isRowLevelDisclosure = Boolean(trigger.closest(CHAT_ROW_DISCLOSURE_SELECTOR));
    const triggerRow = inChatScroll ? trigger.closest("[data-history-row-id]") : null;
    const chatListContainer = isRowLevelDisclosure ? triggerRow?.parentElement ?? null : null;

    // Clear any in-flight collapse drawer in this area before starting a new toggle.
    clearActiveDrawersIn(chatListContainer ?? triggerRow ?? trigger.parentElement);

    const meta: ClickScopeMeta = {
      ts: now,
      triggerTop: triggerRect.top,
      triggerBottom: triggerRect.bottom,
      inChatScroll,
      scrollEl,
      preScrollTop: scrollEl ? scrollEl.scrollTop : 0,
    };

    let scope = trigger.parentElement;
    for (let depth = 0; scope && scope !== document.body && depth < 5; depth++) {
      if (scope.matches(CHAT_SCROLL_SELECTOR)) break;
      recentClickScopes.set(scope, meta);
      if (scope.children) {
        for (const child of scope.children) {
          if (child === trigger || child.contains?.(trigger)) continue;
          if (isSyntheticGhost(child)) continue;
          const r = child.getBoundingClientRect();
          if (r.height >= 12 && r.height <= 1600) {
            preCollapseRects.set(child, { top: r.top, height: Math.round(r.height) });
          }
        }
      }
      if (inChatScroll) {
        if (isRowLevelDisclosure && scope === chatListContainer) break;
        if (!isRowLevelDisclosure && scope === triggerRow) break;
      }
      scope = scope.parentElement;
    }
  };

  const onPointerDown = (rawEvent: unknown) => {
    const target = (rawEvent as { target?: DomNode | null })?.target;
    recordScopeFromTarget(target);
  };

  const onKeyDown = (rawEvent: unknown) => {
    const ev = rawEvent as { key?: string; target?: DomNode | null };
    if (ev?.key === "Enter" || ev?.key === " ") {
      recordScopeFromTarget(ev.target);
    }
  };

  window.addEventListener("pointerdown", onPointerDown, true);
  window.addEventListener("keydown", onKeyDown, true);

  const findRecentClickScope = (el: DomElement | null): ClickScopeMeta | null => {
    if (!el) return null;
    const now = performance.now();
    for (const [scope, meta] of recentClickScopes) {
      if (now - meta.ts > 420 || !scope.isConnected) {
        recentClickScopes.delete(scope);
      }
    }
    let cur: DomElement | null = el;
    for (let depth = 0; cur && cur !== document.body && depth < 5; depth++) {
      const meta = recentClickScopes.get(cur);
      if (meta) return meta;
      if (cur.matches(CHAT_SCROLL_SELECTOR)) break;
      cur = cur.parentElement;
    }
    return null;
  };

  const playFade = (el: DomElement, duration: number, liftPx: number) => {
    if (reducedMotion() || animated.has(el) || typeof el.animate !== "function") return;
    animated.add(el);
    const keyframes =
      liftPx !== 0
        ? [
            { opacity: 0, transform: `translateY(${liftPx}px)` },
            { opacity: 1, transform: "translateY(0px)" },
          ]
        : [{ opacity: 0 }, { opacity: 1 }];
    el.animate(keyframes, { duration, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
  };

  const playOutsideDisclosureExpand = (el: DomElement) => {
    if (reducedMotion() || animated.has(el) || typeof el.animate !== "function") return;
    if (isSyntheticGhost(el)) return;
    if (el.closest('[role="dialog"],[role="menu"],[role="listbox"]')) return;
    const rect = el.getBoundingClientRect();
    if (rect.height < 14 || rect.height > 1200) return;
    animated.add(el);
    el.animate(
      [
        { opacity: 0, height: "0px", overflow: "hidden", transform: "translateY(-3px)" },
        { opacity: 1, height: `${Math.round(rect.height)}px`, overflow: "hidden", transform: "translateY(0px)" },
      ],
      { duration: 200, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
    );
  };

  const playChatExpandBatch = (
    parent: DomElement,
    addedEls: DomElement[],
    meta: ClickScopeMeta,
  ) => {
    if (reducedMotion() || addedEls.length === 0) return;
    if (parent.closest('[role="dialog"],[role="menu"],[role="listbox"]')) return;

    // Defer by one microtask (still strictly before browser paint) so any competing legacy
    // height:0 animation from an un-updated remote host can be cancelled cleanly first.
    void Promise.resolve().then(() => {
      if (reducedMotion() || !parent.isConnected) return;
      const connected = addedEls.filter(
        (el) => el.isConnected && !animated.has(el) && !isSyntheticGhost(el),
      );
      if (connected.length === 0) return;

      for (const el of connected) cancelForeignAnimations(el);

      const scrollRect = meta.scrollEl?.getBoundingClientRect() ?? null;
      const visible: Array<{ el: DomElement; height: number }> = [];
      let totalAddedHeight = 0;

      for (const el of connected) {
        const rect = el.getBoundingClientRect();
        if (rect.height < 10) continue;
        totalAddedHeight += rect.height;
        const inView =
          !scrollRect ||
          (rect.bottom >= scrollRect.top - 40 && rect.top <= scrollRect.bottom + 80);
        if (inView && visible.length < 18) {
          visible.push({ el, height: rect.height });
        }
      }

      if (visible.length === 0) return;

      // Pure GPU compositor reveal: zero height mutation, zero ResizeObserver churn, zero hitch.
      const duration = 180;
      const easing = "cubic-bezier(0.2, 0.8, 0.2, 1)";
      for (const { el } of visible) {
        animated.add(el);
        el.animate?.(
          [
            { opacity: 0, transform: "translateY(-8px)" },
            { opacity: 1, transform: "translateY(0px)" },
          ],
          { duration, easing },
        );
      }

      // GPU FLIP slide on the immediate surviving sibling below so the list glides open smoothly.
      const lastAdded = connected[connected.length - 1];
      const slidePx = Math.min(Math.round(totalAddedHeight), 96);
      if (lastAdded && slidePx >= 16) {
        let nextNode = lastAdded.nextSibling;
        let slid = 0;
        while (nextNode && slid < 2) {
          if (nextNode.nodeType === 1) {
            const sib = nextNode as DomElement;
            if (!isSyntheticGhost(sib) && typeof sib.animate === "function") {
              const sr = sib.getBoundingClientRect();
              const sibInView =
                !scrollRect || (sr.bottom >= scrollRect.top - 20 && sr.top <= scrollRect.bottom + 120);
              if (sibInView && sr.height > 0) {
                cancelForeignAnimations(sib);
                sib.animate(
                  [
                    { transform: `translateY(${-slidePx}px)` },
                    { transform: "translateY(0px)" },
                  ],
                  { duration, easing },
                );
                slid += 1;
              }
            }
          }
          nextNode = nextNode.nextSibling;
        }
      }
    });
  };

  const playCollapseBatch = (
    parent: DomElement,
    removedEntries: Array<{
      el: DomElement;
      prevSibling: DomNode | null;
      nextSibling: DomNode | null;
    }>,
    meta: ClickScopeMeta,
  ) => {
    if (reducedMotion() || removedEntries.length === 0 || typeof parent.insertBefore !== "function") {
      return;
    }
    if (parent.closest('[role="dialog"],[role="menu"],[role="listbox"]')) return;

    // Keep only removed nodes that had measured height and sat below/inside the clicked trigger
    // (collapsing nodes strictly above the trigger would shift the trigger upward).
    const candidates: Array<{
      el: DomElement;
      rect: PreCollapseRect;
      prevSibling: DomNode | null;
      nextSibling: DomNode | null;
    }> = [];
    for (const entry of removedEntries) {
      if (isSyntheticGhost(entry.el)) continue;
      if (typeof entry.el.cloneNode !== "function") continue;
      const rect = preCollapseRects.get(entry.el);
      if (!rect || rect.height < 12) continue;
      preCollapseRects.delete(entry.el);
      if (meta.inChatScroll && rect.top < meta.triggerTop - 4) continue;
      candidates.push({ ...entry, rect });
    }
    if (candidates.length === 0) return;

    // Resolve the exact surviving anchor in `parent`; never blindly append to the end of a list.
    let refNode: DomNode | null = null;
    let resolvedAnchor = false;
    for (let i = candidates.length - 1; i >= 0; i--) {
      const next = candidates[i]!.nextSibling;
      if (next && next.parentElement === parent) {
        refNode = next;
        resolvedAnchor = true;
        break;
      }
    }
    if (!resolvedAnchor) {
      for (let i = 0; i < candidates.length; i++) {
        const prev = candidates[i]!.prevSibling;
        if (prev && prev.parentElement === parent) {
          refNode = prev.nextSibling;
          resolvedAnchor = true;
          break;
        }
      }
    }
    if (!resolvedAnchor) {
      const hasRemainingChildren = Boolean(parent.firstChild);
      if (hasRemainingChildren) return;
      refNode = null;
    }

    const totalHeight = candidates.reduce((sum, c) => sum + c.rect.height, 0);
    if (totalHeight < 14) return;

    // Cap visual collapse height to the visible area below the trigger (+60px) so the entire
    // easing curve is visible inside the viewport without over-animating offscreen rows.
    let maxVisualHeight = 480;
    if (meta.scrollEl) {
      const scrollRect = meta.scrollEl.getBoundingClientRect();
      const visibleBelow = Math.max(0, Math.round(scrollRect.bottom - meta.triggerBottom));
      maxVisualHeight = Math.min(480, Math.max(160, visibleBelow + 60));
    }
    const visualHeight = Math.min(totalHeight, maxVisualHeight);

    const drawer = document.createElement("div");
    drawer.setAttribute("data-ff-collapse-drawer", "true");
    // Also mark with data-ff-collapse-ghost so any legacy remote-host bundle skips animating it.
    drawer.setAttribute("data-ff-collapse-ghost", "true");
    drawer.setAttribute("aria-hidden", "true");
    drawer.style.setProperty("pointer-events", "none");
    drawer.style.setProperty("overflow", "hidden");
    drawer.style.setProperty("width", "100%");
    drawer.style.setProperty("flex-shrink", "0");
    drawer.style.setProperty("box-sizing", "border-box");

    let clonedHeight = 0;
    for (const c of candidates) {
      if (clonedHeight >= visualHeight + 120) break;
      const clone = c.el.cloneNode!(true);
      stripCloneIdentity(clone);
      drawer.appendChild(clone);
      clonedHeight += c.rect.height;
    }

    parent.insertBefore(drawer, refNode);

    // If removing the rows caused the browser to clamp scrollTop downward before paint,
    // restore preScrollTop while the drawer is at full visualHeight so collapse glides smoothly.
    if (meta.scrollEl && meta.scrollEl.scrollTop < meta.preScrollTop - 1) {
      const maxNow = Math.max(0, meta.scrollEl.scrollHeight - meta.scrollEl.clientHeight);
      const restoreTop = Math.min(meta.preScrollTop, maxNow);
      if (restoreTop > meta.scrollEl.scrollTop + 1) {
        meta.scrollEl.scrollTop = restoreTop;
      }
    }

    let cleaned = false;
    let fallbackTimer = 0;
    const entry = {
      el: drawer,
      cleanup: () => {
        if (cleaned) return;
        cleaned = true;
        if (fallbackTimer) {
          window.clearTimeout(fallbackTimer);
          fallbackTimer = 0;
        }
        activeDrawers.delete(entry);
        drawer.remove();
      },
    };
    activeDrawers.add(entry);

    const duration = 170;
    const anim = drawer.animate?.(
      [
        { opacity: 1, height: `${visualHeight}px`, overflow: "hidden" },
        { opacity: 0, height: "0px", overflow: "hidden" },
      ],
      { duration, easing: "cubic-bezier(0.32, 0.72, 0, 1)", fill: "forwards" },
    );
    if (anim) {
      anim.onfinish = entry.cleanup;
      anim.oncancel = entry.cleanup;
      fallbackTimer = window.setTimeout(entry.cleanup, duration + 140);
    } else {
      entry.cleanup();
    }
  };

  const observer = new MutationObserver((records) => {
    if (reducedMotion()) return;

    const chatAddedByParent = new Map<DomElement, { els: DomElement[]; meta: ClickScopeMeta }>();
    const removedByParent = new Map<
      DomElement,
      {
        entries: Array<{ el: DomElement; prevSibling: DomNode | null; nextSibling: DomNode | null }>;
        meta: ClickScopeMeta;
      }
    >();

    for (const record of records) {
      if (record.type !== "childList") continue;
      const parentEl = record.target.nodeType === 1 ? (record.target as DomElement) : null;
      const scopeMeta =
        parentEl && recentClickScopes.size > 0 ? findRecentClickScope(parentEl) : null;

      for (const added of record.addedNodes) {
        if (added.nodeType !== 1) continue;
        const el = added as DomElement;
        if (isSyntheticGhost(el)) continue;
        if (el.matches(CARD_SELECTOR)) {
          playFade(el, 180, 4);
          continue;
        }
        if (parentEl && scopeMeta) {
          if (scopeMeta.inChatScroll || isInsideChatScroll(el)) {
            let group = chatAddedByParent.get(parentEl);
            if (!group) {
              group = { els: [], meta: scopeMeta };
              chatAddedByParent.set(parentEl, group);
            }
            group.els.push(el);
          } else {
            playOutsideDisclosureExpand(el);
          }
          continue;
        }
        if (el.children && el.children.length > 0) {
          for (const card of el.querySelectorAll(CARD_SELECTOR)) {
            playFade(card, 180, 4);
          }
        }
      }

      if (parentEl && scopeMeta) {
        for (const removed of record.removedNodes) {
          if (removed.nodeType !== 1) continue;
          const el = removed as DomElement;
          if (isSyntheticGhost(el)) continue;
          let group = removedByParent.get(parentEl);
          if (!group) {
            group = { entries: [], meta: scopeMeta };
            removedByParent.set(parentEl, group);
          }
          group.entries.push({
            el,
            prevSibling: record.previousSibling,
            nextSibling: record.nextSibling,
          });
        }
      }
    }

    for (const [parentEl, { els, meta }] of chatAddedByParent) {
      playChatExpandBatch(parentEl, els, meta);
    }
    for (const [parentEl, { entries, meta }] of removedByParent) {
      playCollapseBatch(parentEl, entries, meta);
    }
  });

  observer.observe(document.body, { childList: true, subtree: true });
  return () => {
    window.removeEventListener("pointerdown", onPointerDown, true);
    window.removeEventListener("keydown", onKeyDown, true);
    clearActiveDrawersIn(null);
    recentClickScopes.clear();
    observer.disconnect();
  };
}

// ==========================================================================
// FanFrame Visualize Sandboxed Iframe Host (Web / Desktop only)
// ==========================================================================

const VISUALIZE_ICONS_SVG = (() => {
  const icons: Record<string, string> = {
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19"/>',
    cloud: '<path d="M7 18a4 4 0 0 1-.4-8A5.6 5.6 0 0 1 17 8.6a4.8 4.8 0 0 1 .5 9.4Z"/>',
    "cloud-sun":
      '<path d="M3.5 10a3.8 3.8 0 0 1 6.8-3.2M7 2v1.5M2.4 4.4l1 1M11.6 4.4l-1 1M2 9h1.5M8 19a3.4 3.4 0 0 1-.4-6.8 4.8 4.8 0 0 1 8.9-1.2 4 4 0 0 1 .5 8Z"/>',
    rain: '<path d="M6.5 14a3.2 3.2 0 0 1-.3-6.4 5.3 5.3 0 0 1 9.7-1.4 4 4 0 0 1 1.6 7.8ZM8 17l-1 3m6-3-1 3m6-3-1 3"/>',
    storm:
      '<path d="M7 14a3.5 3.5 0 0 1-.4-7 5 5 0 0 1 9.2-1.3 4.2 4.2 0 0 1 1.7 8.3H16m-4-2-2.5 5h4l-2.5 5"/>',
    snow: '<path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 3.5l3 3 3-3m-6 17 3-3 3 3M3.5 10.4l4.1-1.1-1.1-4.1m11 13.6-1.1-4.1 4.1-1.1m-17 0 4.1 1.1-1.1 4.1m11-13.6-1.1 4.1 4.1 1.1"/>',
    wind: '<path d="M3 8h12a2.5 2.5 0 1 0-2.4-3M2 12h17a2 2 0 1 0-1.8-2.8M4 16h10a2.5 2.5 0 1 1-2.4 3"/>',
    thermometer:
      '<path d="M10 14.1V5a2 2 0 1 1 4 0v9.1a4 4 0 1 1-4 0ZM12 10v7"/><circle cx="12" cy="17.5" r="1" fill="currentColor" stroke="none"/>',
    "trend-up": '<path d="m3 17 6-6 4 4 7-8m-5 0h5v5"/>',
    "trend-down": '<path d="m3 7 6 6 4-4 7 8m-5 0h5v-5"/>',
    calendar:
      '<rect x="3" y="5" width="18" height="16"/><path d="M7 3v4m10-4v4M3 10h18m-13 5h2m4 0h2"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v2"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    "chevron-right": '<path d="m9 5 7 7-7 7"/>',
  };
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" id="fanframe-viz-symbols" aria-hidden="true" focusable="false" width="0" height="0" style="position:absolute;overflow:hidden" fill="none"><defs>' +
    Object.keys(icons)
      .map(
        (name) =>
          `<symbol id="fanframe-icon-${name}" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="butt" stroke-linejoin="miter">${icons[name]}</g></symbol>`,
      )
      .join("") +
    "</defs></svg>"
  );
})();

export interface MountVisualizeCardOptions {
  host: unknown;
  channel: string;
  html: string;
  isDark: boolean;
  colors: {
    background: string;
    foreground: string;
    muted: string;
    border: string;
    accent: string;
  };
  onHeight: (height: number) => void;
}

export function mountVisualizeCard(options: MountVisualizeCardOptions): () => void {
  if (Platform.OS !== "web") return () => {};
  const host = options.host as DomElement | null;
  if (!host || typeof host.appendChild !== "function") return () => {};

  const { channel, html, isDark, colors, onHeight } = options;
  const series1 = isDark ? "#ddbc86" : "#815817";
  const series2 = isDark ? "#9cb8dc" : "#42658e";
  const highlight = isDark ? "#a4cccc" : "hsl(180, 28.17%, 32%)";
  const scheme = isDark ? "dark" : "light";
  const channelJson = JSON.stringify(channel).replace(/</g, "\\u003c");

  const srcdoc = `<!doctype html>
<html style="color-scheme:${scheme};--fanframe-viz-background:${colors.background};--fanframe-viz-foreground:${colors.foreground};--fanframe-viz-muted:${colors.muted};--fanframe-viz-border:${colors.border};--fanframe-viz-accent:${colors.accent};--fanframe-viz-focus:${colors.accent};--fanframe-viz-series-1:${series1};--fanframe-viz-series-2:${series2};--fanframe-viz-highlight:${highlight};">
<head>
<meta charset="utf-8" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:;" />
<style>
*, *::before, *::after { box-sizing: border-box; }
/* The first layer wins over !important rules in later card stylesheets. */
@layer fanframe-geometry {
  *, *::before, *::after { border-radius: 0 !important; }
  rect { rx: 0 !important; ry: 0 !important; }
  rect, line, polyline, polygon, path { stroke-linecap: butt !important; stroke-linejoin: miter !important; }
  input::-webkit-slider-thumb { border-radius: 0 !important; }
  input::-webkit-slider-runnable-track { border-radius: 0 !important; }
  input::-moz-range-thumb { border-radius: 0 !important; }
  input::-moz-range-track { border-radius: 0 !important; }
  input::-moz-range-progress { border-radius: 0 !important; }
  progress::-webkit-progress-bar { border-radius: 0 !important; }
  progress::-webkit-progress-value { border-radius: 0 !important; }
  progress::-moz-progress-bar { border-radius: 0 !important; }
  meter::-webkit-meter-bar { border-radius: 0 !important; }
  meter::-webkit-meter-optimum-value { border-radius: 0 !important; }
  meter::-webkit-meter-suboptimum-value { border-radius: 0 !important; }
  meter::-webkit-meter-even-less-good-value { border-radius: 0 !important; }
  meter::-moz-meter-bar { border-radius: 0 !important; }
}
:root { overflow-x: auto; overflow-y: hidden; background: color-mix(in srgb, var(--fanframe-viz-background) 96%, var(--fanframe-viz-foreground)); color: var(--fanframe-viz-foreground); font-family: system-ui, -apple-system, "Segoe UI", sans-serif; font-size: 13px; line-height: 1.5; }
body { margin: 0; overflow-x: auto; overflow-y: hidden; }
#fanframe-visualize-content {
  padding: 10px 14px 12px;
  --fan-viz-control-border: color-mix(in srgb, var(--fanframe-viz-muted) 24%, var(--fanframe-viz-background));
  --fan-viz-control-hover: color-mix(in srgb, var(--fanframe-viz-foreground) 8%, var(--fanframe-viz-background));
  --fan-viz-control-ink: var(--fanframe-viz-foreground);
  --fan-viz-control-focus: var(--fanframe-viz-focus);
}
#fanframe-visualize-content :is(button, select) {
  color: var(--fan-viz-control-ink); background: var(--fanframe-viz-background); border: 1px solid var(--fan-viz-control-border);
  min-block-size: 28px; padding: 3px 9px; font: inherit; cursor: pointer; outline: none;
}
#fanframe-visualize-content :is(button, select):hover { background: var(--fan-viz-control-hover); }
#fanframe-visualize-content :is(button, select):focus-visible { border-color: var(--fan-viz-control-focus); }
#fanframe-visualize-content button { appearance: none; }
#fanframe-visualize-content :is(progress, meter) {
  appearance: none; border: 0; background: var(--fanframe-viz-border);
}
#fanframe-visualize-content progress:indeterminate { background: var(--fanframe-viz-highlight); }
@media (prefers-reduced-motion: no-preference) {
  progress:indeterminate { animation: fanframe-viz-pulse 1s ease-in-out infinite alternate; }
  @keyframes fanframe-viz-pulse { from { opacity: .35; } to { opacity: .85; } }
}
progress::-webkit-progress-bar { background: transparent; }
progress::-webkit-progress-value { background: var(--fanframe-viz-highlight); }
progress::-moz-progress-bar { background: var(--fanframe-viz-highlight); }
meter::-webkit-meter-inner-element { display: block; height: 100%; }
meter::-webkit-meter-bar { position: static; transform: none; height: 100%; margin: 0; border: 0; background: transparent; }
meter::-webkit-meter-optimum-value { background: var(--fanframe-viz-highlight); }
meter::-webkit-meter-suboptimum-value { background: var(--fanframe-viz-series-1); }
meter::-webkit-meter-even-less-good-value { background: light-dark(#a53330, #ed928a); }
#fanframe-visualize-content input[type=checkbox] {
  appearance: none; width: 1em; height: 1em; vertical-align: -0.13em; cursor: pointer;
  border: 1px solid var(--fanframe-viz-muted); background: var(--fanframe-viz-background);
}
#fanframe-visualize-content input[type=checkbox]:is(:checked, :indeterminate) {
  background: var(--fanframe-viz-highlight); border-color: transparent;
}
#fanframe-visualize-content input[type=checkbox]:is(:checked, :indeterminate)::before {
  content: ""; display: block; width: 100%; height: 100%; background: var(--fanframe-viz-background);
  clip-path: polygon(8% 51%, 20% 39%, 41% 60%, 80% 18%, 92% 30%, 41% 83%);
}
#fanframe-visualize-content input[type=checkbox]:indeterminate::before { clip-path: inset(42% 14%); }
#fanframe-visualize-content input[type=checkbox]:focus-visible { border-color: var(--fan-viz-control-focus); }
#fanframe-visualize-content input[type=checkbox]:disabled { opacity: .55; cursor: default; }
@media (forced-colors: active) {
  #fanframe-visualize-content input[type=checkbox] { appearance: auto; }
  #fanframe-visualize-content input[type=checkbox]::before { display: none !important; }
}
#fanframe-visualize-content input[type=range] { appearance: none; inline-size: 10em; block-size: 24px; background: none; cursor: pointer; outline: none; }
#fanframe-visualize-content input[type=range]::-webkit-slider-runnable-track { height: 1px; background: var(--fan-viz-control-border); }
#fanframe-visualize-content input[type=range]::-webkit-slider-thumb { appearance: none; width: 10px; height: 10px; margin-top: -4.5px; background: var(--fan-viz-control-ink); transform: rotate(45deg); }
#fanframe-visualize-content input[type=range]:is(:hover,:focus-visible)::-webkit-slider-thumb { background: var(--fan-viz-control-focus); }
#fanframe-visualize-content input[type=range]::-moz-range-track { height: 1px; background: var(--fan-viz-control-border); }
#fanframe-visualize-content input[type=range]::-moz-range-thumb { width: 10px; height: 10px; border: 0; background: var(--fan-viz-control-ink); transform: rotate(45deg); }
#fanframe-visualize-content input[type=range]:is(:hover,:focus-visible)::-moz-range-thumb { background: var(--fan-viz-control-focus); }
</style>
<script>
(function(){
  var ch = ${channelJson};
  // Keep legacy Canvas cards square before their first draw, inside this iframe only.
  [window.CanvasRenderingContext2D, window.OffscreenCanvasRenderingContext2D, window.Path2D].forEach(function(type){
    if(type && type.prototype.roundRect) type.prototype.roundRect = type.prototype.rect;
  });
  // Inline !important outranks every stylesheet layer. Drop only conflicting overrides.
  function clearOverrides(el){
    if(!el.style || !(el.getAttribute('style') || '').includes('!')) return;
    var style = el.style;
    Array.from(style).forEach(function(key){
      if(!style.getPropertyPriority(key)) return;
      if(/^border-.*radius$/.test(key) || (el.matches('rect') && (key === 'rx' || key === 'ry')) ||
         (el.matches('rect,line,polyline,polygon,path') && (key === 'stroke-linecap' || key === 'stroke-linejoin'))){
        style.removeProperty(key);
      }
    });
  }
  function checkTree(el){
    if(el.nodeType !== 1) return;
    clearOverrides(el);
    el.querySelectorAll('[style*="!"]').forEach(clearOverrides);
  }
  var frame = 0;
  function measure(){
    frame = 0;
    var root = document.getElementById('fanframe-visualize-content');
    if(!root) return;
    var h = Math.ceil(Math.max(root.scrollHeight, root.getBoundingClientRect().height)) + 2;
    parent.postMessage({ type: 'paseo-fanframe:viz:height', channel: ch, height: h }, '*');
  }
  function schedule(){ if(!frame) frame = requestAnimationFrame(measure); }
  window.addEventListener('load', schedule);
  window.addEventListener('resize', schedule);
  document.addEventListener('DOMContentLoaded', function(){
    var root = document.getElementById('fanframe-visualize-content');
    if(root && typeof ResizeObserver === 'function'){ new ResizeObserver(schedule).observe(root); }
    if(root && typeof MutationObserver === 'function'){
      checkTree(root);
      new MutationObserver(function(changes){
        changes.forEach(function(change){
          if(change.attributeName === 'style') clearOverrides(change.target);
          if(change.type === 'childList') change.addedNodes.forEach(checkTree);
        });
        schedule();
      }).observe(root, { childList:true, subtree:true, attributes:true, characterData:true });
    }
    schedule();
  }, { once: true });
})();
</script>
</head>
<body>${VISUALIZE_ICONS_SVG}<div id="fanframe-visualize-content">${html}</div></body>
</html>`;

  const iframe = document.createElement("iframe") as DomElement & { readonly contentWindow: unknown };
  iframe.setAttribute("sandbox", "allow-scripts");
  iframe.setAttribute("scrolling", "no");
  iframe.setAttribute("srcdoc", srcdoc);
  iframe.setAttribute("title", "FanFrame Visualization");
  iframe.style.setProperty("width", "100%");
  iframe.style.setProperty("height", "100%");
  iframe.style.setProperty("border", "0");
  iframe.style.setProperty("border-radius", "0");
  iframe.style.setProperty("display", "block");
  host.appendChild(iframe);

  const onMessage = (rawEvent: unknown) => {
    const ev = rawEvent as {
      source?: unknown;
      data?: { type?: string; channel?: string; height?: number };
    };
    if (
      ev?.data?.type === "paseo-fanframe:viz:height" &&
      ev.source != null && ev.source === iframe.contentWindow &&
      ev.data.channel === channel &&
      typeof ev.data.height === "number"
    ) {
      onHeight(ev.data.height);
    }
  };
  window.addEventListener("message", onMessage);

  return () => {
    window.removeEventListener("message", onMessage);
    iframe.remove();
  };
}

// ==========================================================================
// FanFrame Cross-Device Image Compression & DOM Helpers (Web / Desktop only)
// ==========================================================================

export type CrossImageMime = "image/jpeg" | "image/png" | "image/webp" | "image/gif";

export interface PreparedWebImage {
  name: string;
  mimeType: CrossImageMime;
  width: number;
  height: number;
  bytes: Uint8Array;
  originalSize: number;
  compressedSize: number;
  previewUrl: string;
}

const MAX_RAW_CROSS_IMAGE_BYTES = 20 * 1024 * 1024;
const MAX_COMPRESSED_LONG_EDGE = 1600;
const JPEG_QUALITY = 0.85;
const WEBP_QUALITY = 0.86;
const MAX_SHARED_URL_CACHE = 80;

const sharedImageUrlCache = new Map<string, string>();
const sharedImagePending = new Map<string, Promise<string>>();

export function clearCrossImageUrlCache(): void {
  if (Platform.OS === "web") {
    for (const url of sharedImageUrlCache.values()) {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignore cleanup errors.
      }
    }
  }
  sharedImageUrlCache.clear();
  sharedImagePending.clear();
}

export function createWebBlobUrl(bytes: Uint8Array, mimeType: string): string {
  if (Platform.OS !== "web") return "";
  return URL.createObjectURL(new Blob([bytes], { type: mimeType }));
}

export function decodeUtf8Bytes(bytes: Uint8Array, maxChars = 65536): string {
  if (typeof TextDecoder === "function") {
    return new TextDecoder("utf-8").decode(bytes).slice(0, maxChars);
  }
  let out = "";
  const limit = Math.min(bytes.length, maxChars);
  for (let i = 0; i < limit; i++) {
    out += String.fromCharCode(bytes[i] ?? 0);
  }
  return out;
}

export interface WebMediaPlayerState {
  playing: boolean;
  currentTime: number;
  duration: number;
  muted: boolean;
  ready: boolean;
  ended: boolean;
}

export interface WebMediaPlayerHandle {
  togglePlay(): void;
  seek(seconds: number): void;
  seekRatio(ratio: number): void;
  toggleMute(): void;
  download(): void;
  toggleFullscreen(): void;
  destroy(): void;
}

interface DomMediaElement extends DomElement {
  src: string;
  currentTime: number;
  readonly duration: number;
  readonly paused: boolean;
  readonly ended: boolean;
  muted: boolean;
  load?: () => void;
  play(): Promise<void> | void;
  pause(): void;
  requestFullscreen?: () => Promise<void> | void;
}

interface DomPointerTarget extends DomElement {
  setPointerCapture?(pointerId: number): void;
  releasePointerCapture?(pointerId: number): void;
  addEventListener(
    type: string,
    listener: (ev: unknown) => void,
    options?: boolean | { passive?: boolean; capture?: boolean },
  ): void;
  removeEventListener(
    type: string,
    listener: (ev: unknown) => void,
    options?: boolean | { passive?: boolean; capture?: boolean },
  ): void;
}

interface DomAnchorElement extends DomElement {
  href: string;
  download: string;
  click(): void;
}

export function createWebMediaPlayer(
  host: unknown,
  options: {
    kind: "audio" | "video";
    bytes: Uint8Array;
    mime: string;
    filename: string;
    onState: (state: WebMediaPlayerState) => void;
  },
): WebMediaPlayerHandle | null {
  if (Platform.OS !== "web") return null;
  const container = host as DomElement | null;
  if (!container || typeof container.appendChild !== "function") return null;

  const blobUrl = URL.createObjectURL(new Blob([options.bytes], { type: options.mime }));
  const media = document.createElement(options.kind) as unknown as DomMediaElement;
  // Local blob is already in memory; preload="auto" ensures mobile browsers decode duration immediately.
  media.setAttribute(
    "preload",
    options.kind === "audio" || options.bytes.byteLength <= 8 * 1024 * 1024 ? "auto" : "metadata",
  );
  if (options.kind === "video") {
    media.setAttribute("playsinline", "");
    media.style.setProperty("display", "block");
    media.style.setProperty("width", "100%");
    media.style.setProperty("max-height", "360px");
    media.style.setProperty("height", "auto");
    media.style.setProperty("background", "#000");
    media.style.setProperty("cursor", "pointer");
  } else {
    media.style.setProperty("display", "none");
  }
  media.src = blobUrl;

  let pendingSeekRatio: number | null = null;

  const readDuration = (): number =>
    Number.isFinite(media.duration) && media.duration > 0 ? media.duration : 0;

  const emit = () => {
    const dur = readDuration();
    if (dur > 0 && pendingSeekRatio !== null) {
      const target = Math.max(0, Math.min(dur, pendingSeekRatio * dur));
      pendingSeekRatio = null;
      media.currentTime = target;
    }
    const cur = Number.isFinite(media.currentTime) && media.currentTime >= 0 ? media.currentTime : 0;
    options.onState({
      playing: !media.paused && !media.ended,
      currentTime: dur > 0 ? Math.min(cur, dur) : cur,
      duration: dur,
      muted: Boolean(media.muted),
      ready: dur > 0,
      ended: Boolean(media.ended),
    });
  };

  const togglePlay = () => {
    if (media.paused || media.ended) {
      if (media.ended) media.currentTime = 0;
      const p = media.play();
      if (p && typeof (p as Promise<void>).catch === "function") {
        void (p as Promise<void>).catch(() => undefined);
      }
    } else {
      media.pause();
    }
    emit();
  };

  const onVideoClick = () => {
    if (options.kind === "video") togglePlay();
  };

  const events = [
    "loadedmetadata",
    "loadeddata",
    "canplay",
    "durationchange",
    "timeupdate",
    "seeking",
    "seeked",
    "play",
    "pause",
    "ended",
    "volumechange",
  ];
  for (const ev of events) media.addEventListener(ev, emit);
  if (options.kind === "video") media.addEventListener("click", onVideoClick);

  container.appendChild(media);
  media.load?.();
  emit();

  return {
    togglePlay,
    seek(seconds: number) {
      const dur = readDuration();
      if (dur <= 0) return;
      media.currentTime = Math.max(0, Math.min(dur, seconds));
      emit();
    },
    seekRatio(ratio: number) {
      const clamped = Math.max(0, Math.min(1, ratio));
      const dur = readDuration();
      if (dur > 0) {
        pendingSeekRatio = null;
        media.currentTime = clamped * dur;
        emit();
      } else {
        pendingSeekRatio = clamped;
        media.load?.();
      }
    },
    toggleMute() {
      media.muted = !media.muted;
      emit();
    },
    download() {
      const a = document.createElement("a") as unknown as DomAnchorElement;
      a.href = blobUrl;
      a.download = options.filename || (options.kind === "audio" ? "audio" : "video");
      a.style.setProperty("display", "none");
      document.body.appendChild(a);
      a.click();
      a.remove();
    },
    toggleFullscreen() {
      if (options.kind === "video") {
        const res = media.requestFullscreen?.();
        if (res && typeof (res as Promise<void>).catch === "function") {
          void (res as Promise<void>).catch(() => undefined);
        }
      }
    },
    destroy() {
      media.pause();
      for (const ev of events) media.removeEventListener(ev, emit);
      if (options.kind === "video") media.removeEventListener("click", onVideoClick);
      media.remove();
      revokeWebPreviewUrl(blobUrl);
    },
  };
}

export function bindWebScrubber(
  host: unknown,
  onRatio: (ratio: number) => void,
  onScrubbingChange?: (scrubbing: boolean) => void,
): () => void {
  if (Platform.OS !== "web") return () => {};
  const el = host as DomPointerTarget | null;
  if (!el || typeof el.addEventListener !== "function") return () => {};

  el.style.setProperty("touch-action", "none");
  el.style.setProperty("user-select", "none");
  el.style.setProperty("-webkit-user-select", "none");
  el.style.setProperty("cursor", "pointer");

  let pointerDragging = false;
  let touchDragging = false;
  let activePointerId: number | null = null;

  const ratioFromClientX = (clientX: number): number => {
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  };

  const extractTouchX = (rawEvent: unknown): number | null => {
    const ev = rawEvent as {
      touches?: ArrayLike<{ clientX?: number }>;
      changedTouches?: ArrayLike<{ clientX?: number }>;
    };
    const point =
      (ev.touches && ev.touches.length > 0 ? ev.touches[0] : null) ??
      (ev.changedTouches && ev.changedTouches.length > 0 ? ev.changedTouches[0] : null);
    return typeof point?.clientX === "number" ? point.clientX : null;
  };

  const onTouchStart = (rawEvent: unknown) => {
    const x = extractTouchX(rawEvent);
    if (x === null) return;
    (rawEvent as { preventDefault?: () => void }).preventDefault?.();
    (rawEvent as { stopPropagation?: () => void }).stopPropagation?.();
    touchDragging = true;
    onScrubbingChange?.(true);
    onRatio(ratioFromClientX(x));
  };

  const onTouchMove = (rawEvent: unknown) => {
    if (!touchDragging) return;
    const x = extractTouchX(rawEvent);
    if (x === null) return;
    (rawEvent as { preventDefault?: () => void }).preventDefault?.();
    (rawEvent as { stopPropagation?: () => void }).stopPropagation?.();
    onRatio(ratioFromClientX(x));
  };

  const onTouchEnd = (rawEvent: unknown) => {
    if (!touchDragging) return;
    const x = extractTouchX(rawEvent);
    if (x !== null) onRatio(ratioFromClientX(x));
    touchDragging = false;
    onScrubbingChange?.(false);
  };

  const onPointerDown = (rawEvent: unknown) => {
    const ev = rawEvent as {
      pointerType?: string;
      pointerId?: number;
      clientX?: number;
      preventDefault?: () => void;
      stopPropagation?: () => void;
    };
    if (ev.pointerType === "touch") return;
    ev.preventDefault?.();
    ev.stopPropagation?.();
    pointerDragging = true;
    onScrubbingChange?.(true);
    if (typeof ev.pointerId === "number") {
      activePointerId = ev.pointerId;
      try {
        el.setPointerCapture?.(ev.pointerId);
      } catch {
        // Ignore capture failure on synthetic events.
      }
    }
    if (typeof ev.clientX === "number") onRatio(ratioFromClientX(ev.clientX));
  };

  const onPointerMove = (rawEvent: unknown) => {
    if (!pointerDragging) return;
    const ev = rawEvent as {
      pointerType?: string;
      clientX?: number;
      preventDefault?: () => void;
      stopPropagation?: () => void;
    };
    if (ev.pointerType === "touch") return;
    ev.preventDefault?.();
    ev.stopPropagation?.();
    if (typeof ev.clientX === "number") onRatio(ratioFromClientX(ev.clientX));
  };

  const onPointerEnd = () => {
    if (!pointerDragging) return;
    pointerDragging = false;
    onScrubbingChange?.(false);
    if (activePointerId !== null) {
      try {
        el.releasePointerCapture?.(activePointerId);
      } catch {
        // Ignore release errors.
      }
      activePointerId = null;
    }
  };

  el.addEventListener("touchstart", onTouchStart, { passive: false });
  el.addEventListener("touchmove", onTouchMove, { passive: false });
  el.addEventListener("touchend", onTouchEnd);
  el.addEventListener("touchcancel", onTouchEnd);
  el.addEventListener("pointerdown", onPointerDown);
  el.addEventListener("pointermove", onPointerMove);
  el.addEventListener("pointerup", onPointerEnd);
  el.addEventListener("pointercancel", onPointerEnd);

  return () => {
    el.removeEventListener("touchstart", onTouchStart, { passive: false });
    el.removeEventListener("touchmove", onTouchMove, { passive: false });
    el.removeEventListener("touchend", onTouchEnd);
    el.removeEventListener("touchcancel", onTouchEnd);
    el.removeEventListener("pointerdown", onPointerDown);
    el.removeEventListener("pointermove", onPointerMove);
    el.removeEventListener("pointerup", onPointerEnd);
    el.removeEventListener("pointercancel", onPointerEnd);
  };
}

export function mountWebMediaElement(
  host: unknown,
  options: {
    kind: "video" | "audio" | "pdf";
    bytes: Uint8Array;
    mime: string;
    title: string;
  },
): () => void {
  if (Platform.OS !== "web") return () => {};
  const container = host as DomElement | null;
  if (!container || typeof container.appendChild !== "function") return () => {};

  const blobUrl = URL.createObjectURL(new Blob([options.bytes], { type: options.mime }));
  let el: DomElement;

  if (options.kind === "video") {
    el = document.createElement("video");
    el.setAttribute("controls", "");
    el.setAttribute("preload", "metadata");
    el.setAttribute("playsinline", "");
    el.setAttribute("src", blobUrl);
    el.style.setProperty("display", "block");
    el.style.setProperty("width", "100%");
    el.style.setProperty("max-height", "360px");
    el.style.setProperty("height", "auto");
    el.style.setProperty("background", "#000");
  } else if (options.kind === "audio") {
    el = document.createElement("audio");
    el.setAttribute("controls", "");
    el.setAttribute("preload", "metadata");
    el.setAttribute("src", blobUrl);
    el.style.setProperty("display", "block");
    el.style.setProperty("width", "100%");
    el.style.setProperty("padding", "6px 8px");
    el.style.setProperty("box-sizing", "border-box");
  } else {
    el = document.createElement("iframe");
    el.setAttribute("src", blobUrl);
    el.setAttribute("title", options.title);
    el.style.setProperty("display", "block");
    el.style.setProperty("width", "100%");
    el.style.setProperty("height", "420px");
    el.style.setProperty("border", "0");
  }

  container.appendChild(el);
  return () => {
    el.remove();
    revokeWebPreviewUrl(blobUrl);
  };
}

export function revokeWebPreviewUrl(url: string | null | undefined): void {
  if (Platform.OS !== "web" || !url) return;
  try {
    URL.revokeObjectURL(url);
  } catch {
    // Ignore revoke failures.
  }
}

function normalizeImageMime(type: string | undefined, name: string | undefined): CrossImageMime | null {
  const lower = (type ?? "").toLowerCase().trim();
  if (lower === "image/jpeg" || lower === "image/jpg") return "image/jpeg";
  if (lower === "image/png") return "image/png";
  if (lower === "image/webp") return "image/webp";
  if (lower === "image/gif") return "image/gif";
  const fileLower = (name ?? "").toLowerCase();
  if (fileLower.endsWith(".jpg") || fileLower.endsWith(".jpeg")) return "image/jpeg";
  if (fileLower.endsWith(".png")) return "image/png";
  if (fileLower.endsWith(".webp")) return "image/webp";
  if (fileLower.endsWith(".gif")) return "image/gif";
  return null;
}

function canvasHasTransparency(ctx: DomCanvasContext, width: number, height: number): boolean {
  try {
    const data = ctx.getImageData(0, 0, width, height).data;
    for (let i = 3; i < data.length; i += 4) {
      if ((data[i] ?? 255) < 252) return true;
    }
    return false;
  } catch {
    return true;
  }
}

function encodeCanvasBlob(
  canvas: DomCanvasElement,
  mime: CrossImageMime,
  quality: number,
): Promise<Uint8Array | null> {
  return new Promise((resolve) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          resolve(null);
          return;
        }
        void blob
          .arrayBuffer()
          .then((ab) => resolve(new Uint8Array(ab)))
          .catch(() => resolve(null));
      },
      mime,
      quality,
    );
  });
}

function loadDomImage(blobUrl: string): Promise<DomImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("无法解码图片内容"));
    img.src = blobUrl;
  });
}

export async function prepareCrossImageFile(
  rawFile: unknown,
  options: { keepOriginal: boolean },
): Promise<PreparedWebImage> {
  if (Platform.OS !== "web") {
    throw new Error("当前运行环境不支持浏览器图片处理。");
  }
  const file = rawFile as DomWebFile | null;
  if (!file || typeof file.arrayBuffer !== "function") {
    throw new Error("无效的图片文件。");
  }
  const mime = normalizeImageMime(file.type, file.name);
  if (!mime) {
    throw new Error("仅支持 JPG、PNG、WebP 或 GIF 图片。");
  }
  if (file.size <= 0) {
    throw new Error("图片文件为空。");
  }
  if (file.size > MAX_RAW_CROSS_IMAGE_BYTES) {
    throw new Error("单张图片不能超过 20 MiB。");
  }

  const rawBytes = new Uint8Array(await file.arrayBuffer());
  const rawName = (file.name ?? "").trim() || `image.${mime.split("/")[1] ?? "png"}`;
  const tempUrl = URL.createObjectURL(new Blob([rawBytes], { type: mime }));

  let width = 0;
  let height = 0;
  let finalBytes: Uint8Array = rawBytes;
  let finalMime: CrossImageMime = mime;

  try {
    const img = await loadDomImage(tempUrl);
    width = img.naturalWidth || 0;
    height = img.naturalHeight || 0;

    // Never rasterize animated GIFs or explicit keepOriginal uploads.
    if (!options.keepOriginal && mime !== "image/gif" && width > 0 && height > 0) {
      const longEdge = Math.max(width, height);
      const scale = longEdge > MAX_COMPRESSED_LONG_EDGE ? MAX_COMPRESSED_LONG_EDGE / longEdge : 1;
      const targetW = Math.max(1, Math.round(width * scale));
      const targetH = Math.max(1, Math.round(height * scale));
      const canvas = document.createElement("canvas") as unknown as DomCanvasElement;
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const checkAlpha = mime === "image/png" || mime === "image/webp";
        const hasAlpha = checkAlpha && canvasHasTransparency(ctx, targetW, targetH);
        const candidateMime: CrossImageMime = hasAlpha ? "image/webp" : "image/jpeg";
        const quality = hasAlpha ? WEBP_QUALITY : JPEG_QUALITY;
        const encoded = await encodeCanvasBlob(canvas, candidateMime, quality);
        const shrunk = scale < 1;
        if (encoded && (shrunk || encoded.byteLength < rawBytes.byteLength)) {
          finalBytes = encoded;
          finalMime = candidateMime;
          width = targetW;
          height = targetH;
        }
      }
    }
  } finally {
    revokeWebPreviewUrl(tempUrl);
  }

  const previewUrl = URL.createObjectURL(new Blob([finalBytes], { type: finalMime }));
  return {
    name: rawName,
    mimeType: finalMime,
    width,
    height,
    bytes: finalBytes,
    originalSize: rawBytes.byteLength,
    compressedSize: finalBytes.byteLength,
    previewUrl,
  };
}

export function packCrossImageUploadPacket(
  header: { agentId: string; name: string; mimeType: CrossImageMime; width: number; height: number },
  bytes: Uint8Array,
): Uint8Array {
  const headerBytes = new TextEncoder().encode(JSON.stringify(header));
  const out = new Uint8Array(4 + headerBytes.byteLength + bytes.byteLength);
  new DataView(out.buffer).setUint32(0, headerBytes.byteLength, false);
  out.set(headerBytes, 4);
  out.set(bytes, 4 + headerBytes.byteLength);
  return out;
}

export function encodeBytesToDataUri(bytes: Uint8Array, mimeType: string): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i] ?? 0;
    const hasB1 = i + 1 < bytes.length;
    const hasB2 = i + 2 < bytes.length;
    const b1 = bytes[i + 1] ?? 0;
    const b2 = bytes[i + 2] ?? 0;
    const triplet = (b0 << 16) | (b1 << 8) | b2;
    out += alphabet[(triplet >> 18) & 0x3f];
    out += alphabet[(triplet >> 12) & 0x3f];
    out += hasB1 ? alphabet[(triplet >> 6) & 0x3f] : "=";
    out += hasB2 ? alphabet[triplet & 0x3f] : "=";
  }
  return `data:${mimeType};base64,${out}`;
}

export function getCachedCrossImagePreviewUri(imageId: string): string | null {
  const cached = sharedImageUrlCache.get(imageId);
  if (!cached) return null;
  // Refresh LRU order.
  sharedImageUrlCache.delete(imageId);
  sharedImageUrlCache.set(imageId, cached);
  return cached;
}

export function hasInflightCrossImagePreview(imageId: string): boolean {
  return sharedImagePending.has(imageId);
}

function storeCrossImagePreviewUri(
  imageId: string,
  bytes: Uint8Array,
  mimeType: CrossImageMime,
): string {
  const uri =
    Platform.OS === "web"
      ? URL.createObjectURL(new Blob([bytes], { type: mimeType }))
      : encodeBytesToDataUri(bytes, mimeType);
  if (sharedImageUrlCache.size >= MAX_SHARED_URL_CACHE) {
    const oldestKey = sharedImageUrlCache.keys().next().value;
    if (oldestKey) {
      const oldestUrl = sharedImageUrlCache.get(oldestKey);
      sharedImageUrlCache.delete(oldestKey);
      if (Platform.OS === "web" && oldestUrl) revokeWebPreviewUrl(oldestUrl);
    }
  }
  sharedImageUrlCache.set(imageId, uri);
  return uri;
}

export async function readCachedCrossImagePreviewUri(
  imageId: string,
  mimeType: CrossImageMime,
): Promise<string | null> {
  const cached = getCachedCrossImagePreviewUri(imageId);
  if (cached) return cached;
  if (Platform.OS !== "web") return null;
  const idbKey = `cross-image::${imageId}`;
  const diskHit = await readPersistentCachedMedia(idbKey);
  if (!diskHit || diskHit.bytes.byteLength === 0) return null;
  return storeCrossImagePreviewUri(imageId, diskHit.bytes, mimeType);
}

export async function resolveCrossImagePreviewUri(
  imageId: string,
  mimeType: CrossImageMime,
  readBytes: (imageId: string) => Promise<Uint8Array>,
): Promise<string> {
  const cached = getCachedCrossImagePreviewUri(imageId);
  if (cached) return cached;
  const existing = sharedImagePending.get(imageId);
  if (existing) return existing;

  const task = (async () => {
    const idbKey = `cross-image::${imageId}`;
    let bytes: Uint8Array | null = null;
    if (Platform.OS === "web") {
      const diskHit = await readPersistentCachedMedia(idbKey);
      if (diskHit && diskHit.bytes.byteLength > 0) {
        bytes = diskHit.bytes;
      }
    }
    if (!bytes) {
      bytes = await readBytes(imageId);
      if (Platform.OS === "web" && bytes.byteLength > 0) {
        void writePersistentCachedMedia(
          idbKey,
          { kind: "image", mime: mimeType, name: imageId, size: bytes.byteLength },
          bytes,
        );
      }
    }
    return storeCrossImagePreviewUri(imageId, bytes, mimeType);
  })().finally(() => {
    sharedImagePending.delete(imageId);
  });

  sharedImagePending.set(imageId, task);
  return task;
}

export interface PreparedWebFile {
  name: string;
  mimeType: string;
  kind: CrossFileKind;
  width: number;
  height: number;
  bytes: Uint8Array;
  originalSize: number;
  compressedSize: number;
  previewUrl: string | null;
}

function inferFallbackMime(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".json")) return "application/json";
  if (lower.endsWith(".md") || lower.endsWith(".markdown")) return "text/markdown";
  if (lower.endsWith(".txt") || lower.endsWith(".log")) return "text/plain";
  if (lower.endsWith(".csv")) return "text/csv";
  if (lower.endsWith(".html") || lower.endsWith(".htm")) return "text/html";
  if (lower.endsWith(".xml")) return "application/xml";
  if (lower.endsWith(".zip")) return "application/zip";
  if (lower.endsWith(".mp3")) return "audio/mpeg";
  if (lower.endsWith(".wav")) return "audio/wav";
  if (lower.endsWith(".ogg")) return "audio/ogg";
  if (lower.endsWith(".m4a")) return "audio/mp4";
  if (lower.endsWith(".flac")) return "audio/flac";
  if (lower.endsWith(".mp4") || lower.endsWith(".m4v")) return "video/mp4";
  if (lower.endsWith(".webm")) return "video/webm";
  if (lower.endsWith(".mov")) return "video/quicktime";
  if (lower.endsWith(".svg")) return "image/svg+xml";
  return "application/octet-stream";
}

export async function prepareCrossFile(
  rawFile: unknown,
  options: { keepOriginal: boolean },
): Promise<PreparedWebFile> {
  if (Platform.OS !== "web") {
    throw new Error("当前运行环境不支持浏览器文件处理。");
  }
  const file = rawFile as DomWebFile | null;
  if (!file || typeof file.arrayBuffer !== "function") {
    throw new Error("无效的文件对象。");
  }
  if (file.size <= 0) {
    throw new Error("文件为空，无法发送。");
  }
  if (file.size > MAX_CROSS_FILE_BYTES) {
    throw new Error("单个文件不能超过 50 MiB。");
  }

  const imageMime = normalizeImageMime(file.type, file.name);
  if (imageMime && file.size <= MAX_RAW_CROSS_IMAGE_BYTES) {
    try {
      const preparedImg = await prepareCrossImageFile(rawFile, options);
      return {
        ...preparedImg,
        kind: "image",
      };
    } catch {
      // Fall back to raw file upload if canvas/image decode fails.
    }
  }

  const rawBytes = new Uint8Array(await file.arrayBuffer());
  const rawName = (file.name ?? "").trim() || "file";
  const mimeType = (file.type ?? "").trim() || inferFallbackMime(rawName);
  const kind = inferCrossFileKind(mimeType, rawName);

  return {
    name: rawName,
    mimeType,
    kind,
    width: 0,
    height: 0,
    bytes: rawBytes,
    originalSize: rawBytes.byteLength,
    compressedSize: rawBytes.byteLength,
    previewUrl: null,
  };
}

export function packCrossFileChunkPacket(
  header: { uploadId: string; chunkIndex: number },
  chunkBytes: Uint8Array,
): Uint8Array {
  const headerBytes = new TextEncoder().encode(JSON.stringify(header));
  const out = new Uint8Array(4 + headerBytes.byteLength + chunkBytes.byteLength);
  new DataView(out.buffer).setUint32(0, headerBytes.byteLength, false);
  out.set(headerBytes, 4);
  out.set(chunkBytes, 4 + headerBytes.byteLength);
  return out;
}

export function downloadWebFileBytes(bytes: Uint8Array, mimeType: string, fileName: string): void {
  if (Platform.OS !== "web") return;
  const blobUrl = URL.createObjectURL(new Blob([bytes], { type: mimeType || "application/octet-stream" }));
  const a = document.createElement("a") as unknown as DomAnchorElement;
  a.href = blobUrl;
  a.download = fileName || "download";
  a.style.setProperty("display", "none");
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => revokeWebPreviewUrl(blobUrl), 1500);
}

export async function copyWebText(text: string): Promise<boolean> {
  if (Platform.OS !== "web" || !text) return false;
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Ignore clipboard rejection.
  }
  return false;
}

export function openWebFilePicker(onFiles: (files: unknown[]) => void): () => void {
  if (Platform.OS !== "web") return () => {};
  const input = document.createElement("input") as unknown as DomInputElement;
  input.type = "file";
  input.multiple = true;

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    input.removeEventListener("change", onChange);
    input.removeEventListener("cancel", cleanup);
    input.remove();
  };
  const onChange = () => {
    const selected = input.files ? Array.from(input.files) : [];
    cleanup();
    if (selected.length > 0) onFiles(selected);
  };

  input.addEventListener("change", onChange, { once: true });
  input.addEventListener("cancel", cleanup, { once: true });
  input.style.setProperty("display", "none");
  document.body.appendChild(input);
  input.click();
  return cleanup;
}

export function openWebImagePicker(onFiles: (files: unknown[]) => void): () => void {
  if (Platform.OS !== "web") return () => {};
  const input = document.createElement("input") as unknown as DomInputElement;
  input.type = "file";
  input.accept = "image/jpeg,image/png,image/webp,image/gif,image/*";
  input.multiple = true;

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    input.removeEventListener("change", onChange);
    input.removeEventListener("cancel", cleanup);
    input.remove();
  };
  const onChange = () => {
    const selected = input.files ? Array.from(input.files) : [];
    cleanup();
    if (selected.length > 0) onFiles(selected);
  };

  input.addEventListener("change", onChange, { once: true });
  input.addEventListener("cancel", cleanup, { once: true });
  input.style.setProperty("display", "none");
  document.body.appendChild(input);
  input.click();
  return cleanup;
}

export function attachWebPasteAndDrop(
  host: unknown,
  callbacks: {
    onFiles: (files: unknown[]) => void;
    onDragChange?: (dragging: boolean) => void;
  },
): () => void {
  if (Platform.OS !== "web") return () => {};
  const el = host as (DomElement & {
    addEventListener?(type: string, fn: (ev: unknown) => void): void;
    removeEventListener?(type: string, fn: (ev: unknown) => void): void;
  }) | null;

  let dragDepth = 0;

  const extractClipboardFiles = (rawEvent: unknown): DomWebFile[] => {
    const cd = (rawEvent as {
      clipboardData?: {
        files?: ArrayLike<DomWebFile>;
        items?: ArrayLike<{ kind?: string; type?: string; getAsFile?: () => DomWebFile | null }>;
      };
    })?.clipboardData;
    if (!cd) return [];
    const out: DomWebFile[] = [];
    if (cd.items) {
      for (let i = 0; i < cd.items.length; i++) {
        const item = cd.items[i];
        if (item?.kind === "file" && typeof item.getAsFile === "function") {
          const f = item.getAsFile();
          if (f) out.push(f);
        }
      }
    }
    if (out.length === 0 && cd.files) {
      for (let i = 0; i < cd.files.length; i++) {
        const f = cd.files[i];
        if (f) out.push(f);
      }
    }
    return out;
  };

  const onPaste = (rawEvent: unknown) => {
    const files = extractClipboardFiles(rawEvent);
    if (files.length === 0) return;
    (rawEvent as { preventDefault?: () => void }).preventDefault?.();
    callbacks.onFiles(files);
  };

  const hasFileTransfer = (rawEvent: unknown): boolean => {
    const types = (rawEvent as { dataTransfer?: { types?: ArrayLike<string> } })?.dataTransfer?.types;
    if (!types) return false;
    for (let i = 0; i < types.length; i++) {
      if (types[i] === "Files") return true;
    }
    return false;
  };

  const onDragEnter = (rawEvent: unknown) => {
    if (!hasFileTransfer(rawEvent)) return;
    (rawEvent as { preventDefault?: () => void }).preventDefault?.();
    dragDepth += 1;
    callbacks.onDragChange?.(true);
  };

  const onDragOver = (rawEvent: unknown) => {
    if (!hasFileTransfer(rawEvent)) return;
    (rawEvent as { preventDefault?: () => void }).preventDefault?.();
  };

  const onDragLeave = (rawEvent: unknown) => {
    if (!hasFileTransfer(rawEvent)) return;
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) callbacks.onDragChange?.(false);
  };

  const onDrop = (rawEvent: unknown) => {
    (rawEvent as { preventDefault?: () => void }).preventDefault?.();
    dragDepth = 0;
    callbacks.onDragChange?.(false);
    const files = (rawEvent as { dataTransfer?: { files?: ArrayLike<DomWebFile> } })?.dataTransfer?.files;
    if (!files || files.length === 0) return;
    const list: DomWebFile[] = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      if (f) list.push(f);
    }
    if (list.length > 0) callbacks.onFiles(list);
  };

  window.addEventListener("paste", onPaste);
  el?.addEventListener?.("dragenter", onDragEnter);
  el?.addEventListener?.("dragover", onDragOver);
  el?.addEventListener?.("dragleave", onDragLeave);
  el?.addEventListener?.("drop", onDrop);

  return () => {
    window.removeEventListener("paste", onPaste);
    el?.removeEventListener?.("dragenter", onDragEnter);
    el?.removeEventListener?.("dragover", onDragOver);
    el?.removeEventListener?.("dragleave", onDragLeave);
    el?.removeEventListener?.("drop", onDrop);
  };
}

// ==========================================================================
// FanFrame 2-Tier Local Media Cache (RAM LRU + Persistent IndexedDB on Web)
// ==========================================================================

export interface CachedMediaMeta {
  kind: MediaKind;
  mime: string;
  name: string;
  size: number;
  mtimeMs?: number;
}

export interface CachedMediaEntry {
  key: string;
  meta: CachedMediaMeta;
  bytes: Uint8Array;
  imageUri?: string;
  imageDims?: { w: number; h: number } | null;
  checkedAt: number;
}

interface PersistentMediaRecord {
  key: string;
  meta: CachedMediaMeta;
  bytes: ArrayBuffer;
  imageDims?: { w: number; h: number } | null;
  byteLength: number;
  savedAt: number;
  lastUsedAt: number;
}

const MEDIA_RAM_MAX_BYTES = 160 * 1024 * 1024;
const MEDIA_RAM_MAX_ENTRIES = 80;
const MEDIA_IDB_NAME = "paseo-fanframe-media-cache-v1";
const MEDIA_IDB_STORE = "entries";
const MEDIA_IDB_MAX_BYTES = 256 * 1024 * 1024;
const MEDIA_IDB_MAX_ENTRIES = 120;
const MEDIA_IDB_MAX_SINGLE_BYTES = 64 * 1024 * 1024;

const mediaRamCache = new Map<string, CachedMediaEntry>();
let mediaRamTotalBytes = 0;
let mediaIdbPromise: Promise<DomIdbDatabase | null> | null = null;

export function buildMediaCacheKey(agentId: string, rawPath: string): string {
  return `${agentId.trim()}::${rawPath.trim()}`;
}

function evictMediaRamIfNeeded(): void {
  while (
    mediaRamCache.size > MEDIA_RAM_MAX_ENTRIES ||
    (mediaRamTotalBytes > MEDIA_RAM_MAX_BYTES && mediaRamCache.size > 1)
  ) {
    const oldestKey = mediaRamCache.keys().next().value;
    if (!oldestKey) break;
    const evicted = mediaRamCache.get(oldestKey);
    mediaRamCache.delete(oldestKey);
    if (evicted) {
      mediaRamTotalBytes = Math.max(0, mediaRamTotalBytes - evicted.bytes.byteLength);
      if (Platform.OS === "web" && evicted.imageUri?.startsWith("blob:")) {
        revokeWebPreviewUrl(evicted.imageUri);
      }
    }
  }
}

export function getMemoryCachedMedia(key: string): CachedMediaEntry | null {
  const existing = mediaRamCache.get(key);
  if (!existing) return null;
  // Refresh LRU recency.
  mediaRamCache.delete(key);
  mediaRamCache.set(key, existing);
  return existing;
}

export function putMemoryCachedMedia(entry: CachedMediaEntry): CachedMediaEntry {
  const prev = mediaRamCache.get(entry.key);
  if (prev) {
    mediaRamTotalBytes = Math.max(0, mediaRamTotalBytes - prev.bytes.byteLength);
    if (
      Platform.OS === "web" &&
      prev.imageUri &&
      prev.imageUri !== entry.imageUri &&
      prev.imageUri.startsWith("blob:")
    ) {
      revokeWebPreviewUrl(prev.imageUri);
    }
    mediaRamCache.delete(entry.key);
  }
  mediaRamCache.set(entry.key, entry);
  mediaRamTotalBytes += entry.bytes.byteLength;
  evictMediaRamIfNeeded();
  return entry;
}

export function clearMediaMemoryCache(): void {
  for (const entry of mediaRamCache.values()) {
    if (Platform.OS === "web" && entry.imageUri?.startsWith("blob:")) {
      revokeWebPreviewUrl(entry.imageUri);
    }
  }
  mediaRamCache.clear();
  mediaRamTotalBytes = 0;
}

function openMediaCacheDb(): Promise<DomIdbDatabase | null> {
  if (Platform.OS !== "web") return Promise.resolve(null);
  const idb = window.indexedDB;
  if (!idb || typeof idb.open !== "function") return Promise.resolve(null);
  if (mediaIdbPromise) return mediaIdbPromise;

  mediaIdbPromise = new Promise<DomIdbDatabase | null>((resolve) => {
    try {
      const req = idb.open(MEDIA_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        try {
          const db = req.result;
          if (!db.objectStoreNames.contains(MEDIA_IDB_STORE)) {
            db.createObjectStore(MEDIA_IDB_STORE, { keyPath: "key" });
          }
        } catch {
          // Ignore upgrade errors.
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        mediaIdbPromise = null;
        resolve(null);
      };
    } catch {
      mediaIdbPromise = null;
      resolve(null);
    }
  });
  return mediaIdbPromise;
}

function pruneMediaCacheDb(db: DomIdbDatabase): void {
  try {
    const tx = db.transaction(MEDIA_IDB_STORE, "readwrite");
    const store = tx.objectStore(MEDIA_IDB_STORE);
    const req = store.getAll();
    req.onsuccess = () => {
      const records = (Array.isArray(req.result) ? req.result : []) as PersistentMediaRecord[];
      let totalBytes = 0;
      for (const r of records) {
        totalBytes += typeof r?.byteLength === "number" ? r.byteLength : 0;
      }
      if (records.length <= MEDIA_IDB_MAX_ENTRIES && totalBytes <= MEDIA_IDB_MAX_BYTES) return;
      records.sort((a, b) => (a.lastUsedAt ?? 0) - (b.lastUsedAt ?? 0));
      let remainingCount = records.length;
      for (const rec of records) {
        if (remainingCount <= MEDIA_IDB_MAX_ENTRIES && totalBytes <= MEDIA_IDB_MAX_BYTES) break;
        if (rec?.key) {
          store.delete(rec.key);
          remainingCount -= 1;
          totalBytes = Math.max(0, totalBytes - (rec.byteLength ?? 0));
        }
      }
    };
  } catch {
    // Ignore background prune errors.
  }
}

export async function readPersistentCachedMedia(key: string): Promise<{
  meta: CachedMediaMeta;
  bytes: Uint8Array;
  imageDims?: { w: number; h: number } | null;
} | null> {
  const db = await openMediaCacheDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(MEDIA_IDB_STORE, "readwrite");
      const store = tx.objectStore(MEDIA_IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => {
        const rec = req.result as PersistentMediaRecord | undefined;
        if (!rec || !rec.meta || !(rec.bytes instanceof ArrayBuffer)) {
          resolve(null);
          return;
        }
        // Touch lastUsedAt for LRU ordering.
        try {
          store.put({ ...rec, lastUsedAt: Date.now() });
        } catch {
          // Ignore touch failures.
        }
        resolve({
          meta: rec.meta,
          bytes: new Uint8Array(rec.bytes),
          imageDims: rec.imageDims ?? null,
        });
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function writePersistentCachedMedia(
  key: string,
  meta: CachedMediaMeta,
  bytes: Uint8Array,
  imageDims?: { w: number; h: number } | null,
): Promise<void> {
  if (bytes.byteLength <= 0 || bytes.byteLength > MEDIA_IDB_MAX_SINGLE_BYTES) return;
  const db = await openMediaCacheDb();
  if (!db) return;

  const copied = new Uint8Array(bytes.byteLength);
  copied.set(bytes);
  const now = Date.now();
  const record: PersistentMediaRecord = {
    key,
    meta,
    bytes: copied.buffer,
    imageDims: imageDims ?? null,
    byteLength: bytes.byteLength,
    savedAt: now,
    lastUsedAt: now,
  };

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(MEDIA_IDB_STORE, "readwrite");
      const store = tx.objectStore(MEDIA_IDB_STORE);
      store.put(record);
      tx.oncomplete = () => {
        pruneMediaCacheDb(db);
        resolve();
      };
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function invalidateMediaCacheEntry(key: string): void {
  const prev = mediaRamCache.get(key);
  if (prev) {
    mediaRamTotalBytes = Math.max(0, mediaRamTotalBytes - prev.bytes.byteLength);
    if (Platform.OS === "web" && prev.imageUri?.startsWith("blob:")) {
      revokeWebPreviewUrl(prev.imageUri);
    }
    mediaRamCache.delete(key);
  }
  if (Platform.OS === "web") {
    void openMediaCacheDb().then((db) => {
      if (!db) return;
      try {
        const tx = db.transaction(MEDIA_IDB_STORE, "readwrite");
        tx.objectStore(MEDIA_IDB_STORE).delete(key);
      } catch {
        // Ignore delete failures.
      }
    });
  }
}

// ==========================================================================
// FanFrame Fullscreen Image Lightbox Web Bridge (mirrors Paseo ZoomableViewport)
// ==========================================================================

export interface WebLightboxPoint {
  x: number;
  y: number;
}

export interface WebLightboxSize {
  width: number;
  height: number;
}

export interface WebLightboxCallbacks {
  onResize(size: WebLightboxSize): void;
  onWheelZoom(factor: number, focalPoint: WebLightboxPoint): void;
  onPanStart(): boolean;
  onPanMove(delta: WebLightboxPoint): void;
  onPanEnd(): void;
  onPinchUpdate(scaleFactor: number, panDelta: WebLightboxPoint, focalPoint: WebLightboxPoint): void;
  onClick(point: WebLightboxPoint, wasDragging: boolean): void;
  onDoubleClick(): void;
  onEscape(): void;
  onDraggingChange?(dragging: boolean): void;
}

interface DomPointerEvent {
  readonly pointerId: number;
  readonly pointerType: string;
  readonly button: number;
  readonly clientX: number;
  readonly clientY: number;
  readonly currentTarget: DomElement & {
    setPointerCapture?(id: number): void;
    hasPointerCapture?(id: number): boolean;
    releasePointerCapture?(id: number): void;
  };
}

interface DomWheelEvent {
  readonly deltaY: number;
  readonly clientX: number;
  readonly clientY: number;
  preventDefault(): void;
}

interface DomMouseClickEvent {
  readonly clientX: number;
  readonly clientY: number;
  readonly target: unknown;
}

interface DomKeyEvent {
  readonly key: string;
  preventDefault(): void;
  stopPropagation(): void;
}

interface DomResizeObserverEntry {
  readonly contentRect: { readonly width: number; readonly height: number };
}
interface DomResizeObserver {
  observe(target: DomElement): void;
  disconnect(): void;
}
declare const ResizeObserver:
  | (new (cb: (entries: DomResizeObserverEntry[]) => void) => DomResizeObserver)
  | undefined;

export function setWebLightboxViewportCursor(host: unknown, cursor: "default" | "grab" | "grabbing"): void {
  if (Platform.OS !== "web" || !host) return;
  const el = host as DomElement;
  el.style?.setProperty("cursor", cursor);
}

export function attachWebImageLightbox(
  host: unknown,
  callbacks: WebLightboxCallbacks,
): () => void {
  if (Platform.OS !== "web" || !host) return () => {};
  const el = host as DomElement & {
    setPointerCapture?(id: number): void;
    hasPointerCapture?(id: number): boolean;
    releasePointerCapture?(id: number): void;
  };

  el.style?.setProperty("touch-action", "none");
  el.style?.setProperty("user-select", "none");

  const reportRect = () => {
    const rect = el.getBoundingClientRect?.();
    if (rect && rect.width > 0 && rect.height > 0) {
      callbacks.onResize({ width: rect.width, height: rect.height });
    }
  };
  reportRect();

  let resizeObserver: DomResizeObserver | null = null;
  if (typeof ResizeObserver === "function") {
    resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry && entry.contentRect.width > 0 && entry.contentRect.height > 0) {
        callbacks.onResize({
          width: entry.contentRect.width,
          height: entry.contentRect.height,
        });
      }
    });
    resizeObserver.observe(el);
  }
  const onWindowResize = () => reportRect();
  window.addEventListener("resize", onWindowResize);

  const pointers = new Map<number, WebLightboxPoint>();
  type GestureState =
    | { type: "drag"; pointerId: number; startPoint: WebLightboxPoint }
    | { type: "pinch"; distance: number; midpoint: WebLightboxPoint }
    | null;
  let gesture: GestureState = null;
  let dragged = false;

  const midpoint = (pts: WebLightboxPoint[]): WebLightboxPoint => ({
    x: (pts[0]!.x + pts[1]!.x) / 2,
    y: (pts[0]!.y + pts[1]!.y) / 2,
  });
  const distance = (pts: WebLightboxPoint[]): number =>
    Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y);

  const onWheel = (raw: unknown) => {
    const ev = raw as DomWheelEvent;
    ev.preventDefault();
    const rect = el.getBoundingClientRect();
    const factor = Math.min(1.25, Math.max(0.8, Math.exp(0.01 * -ev.deltaY)));
    callbacks.onWheelZoom(factor, {
      x: ev.clientX - rect.left,
      y: ev.clientY - rect.top,
    });
  };

  const onPointerDown = (raw: unknown) => {
    const ev = raw as DomPointerEvent;
    if (ev.pointerType === "mouse" && ev.button !== 0) return;
    if (pointers.size === 0) dragged = false;
    try {
      ev.currentTarget.setPointerCapture?.(ev.pointerId);
    } catch {
      // Ignore capture failures on synthetic events.
    }
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    const list = Array.from(pointers.values());
    if (list.length >= 2) {
      gesture = {
        type: "pinch",
        distance: Math.max(1, distance(list)),
        midpoint: midpoint(list),
      };
      callbacks.onDraggingChange?.(true);
      return;
    }
    const canDrag = callbacks.onPanStart();
    gesture = {
      type: "drag",
      pointerId: ev.pointerId,
      startPoint: list[0]!,
    };
    callbacks.onDraggingChange?.(canDrag);
  };

  const onPointerMove = (raw: unknown) => {
    const ev = raw as DomPointerEvent;
    if (!pointers.has(ev.pointerId)) return;
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    const list = Array.from(pointers.values());
    if (gesture?.type === "pinch" && list.length >= 2) {
      dragged = true;
      const nextMid = midpoint(list);
      const nextDist = Math.max(1, distance(list));
      const rect = el.getBoundingClientRect();
      callbacks.onPinchUpdate(
        nextDist / gesture.distance,
        { x: nextMid.x - gesture.midpoint.x, y: nextMid.y - gesture.midpoint.y },
        { x: nextMid.x - rect.left, y: nextMid.y - rect.top },
      );
      gesture = { type: "pinch", distance: nextDist, midpoint: nextMid };
      return;
    }
    if (gesture?.type === "drag" && gesture.pointerId === ev.pointerId) {
      const dx = ev.clientX - gesture.startPoint.x;
      const dy = ev.clientY - gesture.startPoint.y;
      if (Math.hypot(dx, dy) > 3) dragged = true;
      callbacks.onPanMove({ x: dx, y: dy });
    }
  };

  const onPointerUp = (raw: unknown) => {
    const ev = raw as DomPointerEvent;
    pointers.delete(ev.pointerId);
    try {
      if (ev.currentTarget.hasPointerCapture?.(ev.pointerId)) {
        ev.currentTarget.releasePointerCapture?.(ev.pointerId);
      }
    } catch {
      // Ignore capture release errors.
    }
    const remaining = Array.from(pointers.entries());
    if (remaining.length === 1) {
      const [id, pt] = remaining[0]!;
      const canDrag = callbacks.onPanStart();
      gesture = { type: "drag", pointerId: id, startPoint: pt };
      callbacks.onDraggingChange?.(canDrag);
      return;
    }
    gesture = null;
    callbacks.onPanEnd();
    callbacks.onDraggingChange?.(false);
  };

  const onClick = (raw: unknown) => {
    const ev = raw as DomMouseClickEvent;
    const wasDragging = dragged;
    dragged = false;
    const rect = el.getBoundingClientRect();
    callbacks.onClick(
      { x: ev.clientX - rect.left, y: ev.clientY - rect.top },
      wasDragging,
    );
  };

  const onDoubleClick = () => {
    callbacks.onDoubleClick();
  };

  const onKeyDown = (raw: unknown) => {
    const ev = raw as DomKeyEvent;
    if (ev.key === "Escape") {
      ev.preventDefault();
      ev.stopPropagation();
      callbacks.onEscape();
    }
  };

  el.addEventListener("wheel", onWheel, { passive: false });
  el.addEventListener("pointerdown", onPointerDown);
  el.addEventListener("pointermove", onPointerMove);
  el.addEventListener("pointerup", onPointerUp);
  el.addEventListener("pointercancel", onPointerUp);
  el.addEventListener("click", onClick);
  el.addEventListener("dblclick", onDoubleClick);
  window.addEventListener("keydown", onKeyDown, true);

  return () => {
    resizeObserver?.disconnect();
    window.removeEventListener("resize", onWindowResize);
    el.removeEventListener("wheel", onWheel, { passive: false });
    el.removeEventListener("pointerdown", onPointerDown);
    el.removeEventListener("pointermove", onPointerMove);
    el.removeEventListener("pointerup", onPointerUp);
    el.removeEventListener("pointercancel", onPointerUp);
    el.removeEventListener("click", onClick);
    el.removeEventListener("dblclick", onDoubleClick);
    window.removeEventListener("keydown", onKeyDown, true);
  };
}
