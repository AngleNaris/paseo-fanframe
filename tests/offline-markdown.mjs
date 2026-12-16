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
  const ids = new Set([29,46,47,96,97,98,99,100,115,116,321,322,438,439,2307,2659,2660,2747,2756,2757,2758,2760,2771,2772,2774,2775,2776,2777,2778]);
  const modules = new Map();
  for (const row of source.split(/\n(?=__d\()/)) {
    const match = /\},(\d+),(?:\[[\d,]*\]|\{"0":.*\})\);$/.exec(row);
    if (!match) continue;
    const id = Number(match[1]);
    if (ids.has(id) || (id >= 356 && id <= 428) || (id >= 2396 && id <= 2620)) modules.set(id,row);
  }
  for (const [id,token] of [[2465,"MarkdownRenderer"],[2467,"EnrichedMarkdownText"],[2475,"WebAssembly"],
    [2490,"createStreamingMarkdownSplitter"],[2756,"HighlightedCodeBlock"],[2774,"createAssistantSelectionClipboardContent"]]) {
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
    fontSize:{content:17,base:15,code:15,sm:13},fontWeight:{normal:"400",medium:"500",semibold:"600"},
    spacing:{0.5:2,1:4,2:8,3:12,4:16}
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
    [162,{withUnistyles:wrap,StyleSheet:{create:factory=>typeof factory==="function"?factory(theme):factory}}],
    [177,{}],[265,{}],[353,{isWeb:true}],[481,{}],[809,{getIsElectronRuntime:()=>false,useIsCompactFormFactor:()=>false}],
    [882,{View:primitive("div")}],[1183,{Text:primitive("span")}],
    [706,{useTranslation:()=>({t:key=>key})}],[1293,{Tooltip:passthrough}],[1294,{useRevealsWithoutHover:()=>false}],
    [1459,{MARKDOWN_BLOCK_GAP:{compact:12,wide:14},density:{blockGap:14},resolveDensity:(_,value)=>value,useIsCompactFormFactor:()=>false}],
    [1600,{openExternalUrl:()=>{}}],[1612,{VALID_EXTERNAL_PROTOCOL_PATTERN:/^https?:/i}],[1613,{PASEO_LINK_SCHEME:"paseo:"}],
    [2251,{useStableEvent:fn=>fn}],[2380,{}],[2623,{markdownLinkSource:(_m,url)=>url,isRecognizedLink:()=>false}],
    [2652,{pluginOverviewPolicy:null}],[2661,{useAgentCommandHints:()=>null}],
    [2663,{LinkMenu:passthrough,useLinkMenuLongPress:()=>({})}],[2665,{}],
    [2379,{useAssistantFileLinkEnvironment:()=>({}),useAssistantFileLinkActions:()=>({})}],
    [2731,{useForgeShorthand:()=>null}],[2678,{useOptionalToast:()=>null}],
    [2621,{retainEphemeralMarkdownOccurrence:()=>()=>{},useMarkdownSource:markdown=>({markdown,linkSource:url=>url})}],
    [2746,{splitMermaidFences:text=>use(2747).splitMermaidFences(text),MermaidFence:()=>null}],
    [2759,{BlockCopyButton:({visible})=>visible?h("button",{"data-paseo-markdown-ignore":"true"},"复制"):null}],
    [2773,{WebBlockquote:({blockquoteProps,children})=>h("blockquote",blockquoteProps,children)}],
    [2780,{AttachmentLightbox:()=>null}],[4500,{}]
  ]) cache.set(id,value);
  const native = use(2772).WEB_RENDERERS;
  cache.set(2772,{WEB_RENDERERS:{codeBlock:native.codeBlock,blockquote:native.blockquote}});
  await use(2466).preloadMarkdownParser();
  const renderer = use(2465).MarkdownRenderer;
  const root = use(96).createRoot(document.querySelector('[data-testid="assistant-message"]'),{
    onUncaughtError:e=>{ window.renderError=String(e); console.error(e.stack); }
  });
  window.renderMessage = (text,streaming=false) => use(99).flushSync(() =>
    root.render(h(renderer,{text,streaming,agentCommands:true})));
  window.serializeSelection = () => use(2774).createAssistantSelectionClipboardContent(getSelection());
  window.disposeMessage = () => root.unmount();
}
