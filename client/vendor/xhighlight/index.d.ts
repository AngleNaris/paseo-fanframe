export type Preset = "raw" | "structure" | "numbers" | "two-tone" | "classic" | "adaptive-v2" | "adaptive" | "hierarchy";
export type ComfortPreset = "off" | "reading" | "all";
export type Scale = "auto" | "compact" | "balanced" | "relaxed";
export type Voice = "auto" | "sans" | "kaiti";
export interface Rules {
  structure: "on" | "off";
  numbers: "off" | "unit" | "classic";
  brackets: "off" | "symbols" | "full";
  rhythm: "off" | "two-sentence" | "three-stop" | "adaptive-v2" | "adaptive";
  levels: "off" | "two" | "three" | "hierarchy";
  guard: "on" | "off";
}
export interface Comfort {
  type: boolean;
  hierarchy: boolean;
  dividers: boolean;
  spacing: boolean;
  trim: boolean;
  /** Split single-text-node paragraphs at safe stops. Leave off for framework-owned DOM. */
  groups: boolean;
  lamp: boolean;
  flow: boolean;
  cues: boolean;
  paper: boolean;
  grain: boolean;
}
export interface NumberBleedOptions {
  enabled?: boolean;
  /** Shared bleed radius in em on both sides of numbers (default 1.25). */
  radius?: number;
  left?: number;
  right?: number;
  /** Chromatic falloff strength multiplier in [0, 1.5] (default 1 = 100%). */
  strength?: number;
}
export interface NumberBleed {
  enabled: boolean;
  left: number;
  right: number;
  strength: number;
}
export interface PaletteTransformOptions {
  /** Proportional OKLCH hue shift ratio in [0, 1) (normalized mod 1; 0.5 = +180deg warm/cool swap, default 0). */
  hueShift?: number;
  /** Mirror all OKLCH hues across the 152deg warm-cool bisector axis (default false). */
  hueMirror?: boolean;
  /** Proportional chroma multiplier in [0, 1.5] keeping OKLCH lightness L constant (default 1). */
  chromaScale?: number;
}
export interface Options extends Partial<Rules>, PaletteTransformOptions {
  titles?: boolean;
  quotes?: boolean;
  limits?: boolean;
  anchors?: boolean;
  numberBleed?: boolean | NumberBleedOptions;
  scale?: Scale;
  voice?: Voice;
  preset?: Preset;
  theme?: "auto" | "light" | "dark";
  comfort?: ComfortPreset | Partial<Comfort>;
}
export interface MountOptions extends Options {
  blocks?: string;
  /** Extra protected selectors, in addition to built-in interactive elements. */
  exclude?: string;
  watchAttributes?: string[];
  /** When false only matching block elements are considered. */
  fallback?: boolean;
  scroller?: HTMLElement | null;
  observe?: boolean;
  /** Correct browser clipboard normalization only for raw text readers. */
  plainText?: boolean;
}
export type Run = [start:number,end:number,role:number];
export class Scanner {
  constructor(options?: Partial<Rules> & {anchors?: boolean; prose?: boolean});
  readonly read: number;
  readonly cursor: number;
  readonly runs: Run[];
  readonly cues: Run[];
  readonly finished: boolean;
  push(delta:string, final?:boolean): Run[];
  preview(): Run[];
  pendingPair(end:number): boolean;
}
export interface Stats { characters:number; scans:number; ranges:number; blocks:number }
export class Controller {
  constructor(root:HTMLElement, options?:MountOptions);
  readonly root: HTMLElement;
  readonly stats: Stats;
  update(options:Options): void;
  refresh(): void;
  append(delta:string, target?:HTMLElement): void;
  flush(): {scan:number; chars:number; jobs:number} | undefined;
  destroy(): void;
}
export function mount(root:HTMLElement,options?:MountOptions): Controller;
export function available(doc?:Document): boolean;
export const presets: Readonly<Record<Preset,Readonly<Rules>>>;
export const comfortPresets: Readonly<Record<ComfortPreset,Readonly<Comfort>>>;
export function resolveOptions(options?:Options): Rules & {anchors:boolean; comfort:Comfort; numberBleed:NumberBleed; hueShift:number; hueMirror:boolean; chromaScale:number; preset:Preset; scale:Scale; voice:Voice};
export function transformPalette(theme?:"dark"|"light",options?:PaletteTransformOptions): Record<string,string>;
export function cuts(text:string,continued?:boolean): number[];
export function sentences(text:string): [start:number,end:number][];
export function atTail(view:HTMLElement): boolean;
export function legacy(text:string,options:Partial<Rules>): Run[];
export function createReactHook(react:{
  useEffect(fn:()=>void | (()=>void),deps:readonly unknown[]):void;
  useRef<T>(initial:T):{current:T};
}):(element:HTMLElement|null,options?:MountOptions)=>{current:Controller|null};
export const directive: {
  mounted(el:HTMLElement,binding:{value?:MountOptions}):void;
  updated(el:HTMLElement,binding:{value?:Options}):void;
  unmounted(el:HTMLElement):void;
};
export function mountWordmark(host:HTMLElement): () => void;
