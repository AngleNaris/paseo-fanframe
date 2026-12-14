// Local review only. Load installed web renderer modules into an offline page.
// Do not boot the app, connect a daemon, read messages, or redistribute the bundle.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";

export function installedRenderer() {
  const dir = process.env.PASEO_WEB_ASSETS || join(process.env.LOCALAPPDATA,
    "Programs/Paseo/resources/app-dist/_expo/static/js/web");
  const file = readdirSync(dir).find(name => /^index-.*\.js$/.test(name) && statSync(join(dir,name)).size>1e7);
  const source = readFileSync(join(dir,file),"utf8");
  // Module numbers are version-specific. Stop if the local app has changed.
  const ids = new Set([29,46,47,96,97,98,99,100,115,116,320,321,437,438,2762,2763,2764,2766,2777,2778,2780,2781,2782,2783,2784]);
  const modules = new Map();
  for (const row of source.split(/\n(?=__d\()/)) {
    const match = /\},(\d+),(?:\[[\d,]*\]|\{"0":.*\})\);$/.exec(row);
    if (!match) continue;
    const id = Number(match[1]);
    if (ids.has(id) || (id >= 355 && id <= 427) || (id >= 2406 && id <= 2632)) modules.set(id,row);
  }
  for (const [id,token] of [[2475,"MarkdownRenderer"],[2477,"EnrichedMarkdownText"],[2485,"WebAssembly"],
    [2500,"createStreamingMarkdownSplitter"],[2762,"HighlightedCodeBlock"],[2780,"createAssistantSelectionClipboardContent"]]) {
    assert.ok(modules.get(id)?.includes(token),"Unsupported installed client module "+id);
  }
  console.log("Installed renderer",file);
  return "window.factories=new Map();window.__d=(fn,id,deps)=>factories.set(id,{fn,deps});\n"+[...modules.values()].join("\n");
}

// These shims provide the application contexts that are absent in a standalone
// tab. Markdown, the WASM parser, streaming split/stabilization, syntax tokenizer,
// code block, React DOM and the selection serializer are installed production modules.
export async function mountRenderer(colors) {
  const cache = new Map();
  const use = id => {
    if (cache.has(id)) return cache.get(id);
    const mod = {exports:{}};
    cache.set(id,mod.exports);
    const entry = window.factories.get(id);
    if (!entry) throw Error("Missing offline renderer dependency "+id);
    entry.fn(window,use,x => use(x).default ?? use(x),use,mod,mod.exports,entry.deps);
    cache.set(id,mod.exports);
    return mod.exports;
  };
  const React = use(46);
  const h = React.createElement;
  const dark = colors.background === "#1c1e23";
  const syntax = dark
    ? {keyword:"#c8a6dd",string:"#a5c7ad",number:"#e6b67e",comment:"#999789",function:"#92b9de",definition:"#96c6ce",type:"#d7ba87"}
    : {keyword:"#7e458b",string:"#32694e",number:"#8c501b",comment:"#606570",function:"#2e5689",definition:"#316472",type:"#8b641f"};
  const theme = {
    colors:{...colors,foregroundMuted:colors.mutedForeground,accentBright:colors.accent,
      surface0:colors.background,surface1:colors.raised,surface2:colors.control,
      syntax,terminal:{selectionBackground:colors.sidebarSelected}},
    fontFamily:{ui:'"Microsoft YaHei UI","Microsoft YaHei",sans-serif',mono:'Consolas,monospace'},
    fontSize:{content:17,base:15,code:15,sm:13},fontWeight:{normal:"400"}
  };
  function primitive(tag) {
    return ({style,dataSet,children,...props}) => {
      const attrs = {};
      for (const [key,value] of Object.entries(dataSet || {})) {
        attrs["data-"+key.replace(/[A-Z]/g,c=>"-"+c.toLowerCase())] = value;
      }
      const css = Array.isArray(style) ? Object.assign({},...style) : {...style};
      delete css.uni__dependencies;
      if (tag === "div") {
        css.display = "flex";
        css.flexDirection = "column";
      }
      if (typeof css.lineHeight==="number") css.lineHeight+="px";
      if (tag==="span" && dataSet?.paseoMarkdownTag==="code") css.whiteSpace="pre-wrap";
      return h(tag,{...props,...attrs,style:css},children);
    };
  }
  const wrap = Component => ({uniProps,...props}) => h(Component,{...uniProps?.(theme,{}),...props});
  const passthrough = ({children})=>children;
  for (const [id,value] of [
    [161,{withUnistyles:wrap,StyleSheet:{create:factory=>typeof factory==="function"?factory(theme):factory}}],
    [176,{}],[264,{}],[352,{isWeb:true}],[748,{View:primitive("div")}],[1052,{Text:primitive("span")}],
    [1159,{useTranslation:()=>({t:key=>key})}],[1187,{useRevealsWithoutHover:()=>false}],
    [1382,{density:{blockGap:14},resolveDensity:(_,value)=>value}],
    [2191,{useStableEvent:fn=>fn}],[2633,{useAgentCommandHints:()=>null}],
    [2635,{LinkMenu:passthrough,useLinkMenuLongPress:()=>({})}],[2637,{}],
    [2389,{useAssistantFileLinkEnvironment:()=>({}),useAssistantFileLinkActions:()=>({})}],
    [2698,{useForgeShorthand:()=>null}],[2650,{useOptionalToast:()=>null}],
    [2713,{useMarkdownSource:markdown=>({markdown,linkSource:url=>url})}],
    [2765,{BlockCopyButton:({visible})=>visible?h("button",{"data-paseo-markdown-ignore":"true"},"复制"):null}],
    [2779,{WebBlockquote:({blockquoteProps,children})=>h("blockquote",blockquoteProps,children)}]
  ]) cache.set(id,value);
  const native = use(2778).WEB_RENDERERS;
  cache.set(2778,{WEB_RENDERERS:{codeBlock:native.codeBlock,blockquote:native.blockquote}});
  await use(2476).preloadMarkdownParser();
  const renderer = use(2475).MarkdownRenderer;
  const root = use(96).createRoot(document.querySelector('[data-testid="assistant-message"]'),{
    onUncaughtError:e=>{ window.renderError=String(e); console.error(e.stack); }
  });
  window.renderMessage = (text,streaming=false) => use(99).flushSync(() =>
    root.render(h(renderer,{text,streaming,agentCommands:true})));
  window.serializeSelection = () => use(2780).createAssistantSelectionClipboardContent(getSelection());
  window.disposeMessage = () => root.unmount();
}
