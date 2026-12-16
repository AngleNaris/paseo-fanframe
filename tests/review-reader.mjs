// Run from this worktree: node tests/review-reader.mjs ../xHighLight
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { build, stop } from "esbuild";
import { chromium } from "playwright-core";
import { installedRenderer, mountRenderer } from "./offline-markdown.mjs";

const chrome = join(process.env.ProgramFiles ?? "", "Google/Chrome/Application/chrome.exe");
if (!process.env.KFL_CHROMIUM && !existsSync(chromium.executablePath()) && existsSync(chrome)) {
  process.env.KFL_CHROMIUM = chrome;
}
const lib = resolve(process.argv[2] || "../xHighLight");
const {launch} = createRequire(import.meta.url)(join(lib,"tests/browser.cjs"));
const shots = resolve(process.env.FANFRAME_READER_SHOTS || "docs/review-shots/reader-trial");
const baseline = "f1bd63b";
const entry = "https://reader.invalid/";
const renderer = installedRenderer();
mkdirSync(shots,{recursive:true});

const article = [
  "## 夜行列车上的校对记录",
  "核心原则：列车开出山口时，窗外还看得见最后一排路灯，桌上的《沿线小站志》恰好翻到第 12 章；校对员对着玻璃里的倒影说：“这一页，得等天亮了再看。”她在页边画了一枚小小的月亮（这是夜班留下的记号），又把折起的车票夹回书里。首先，车厢里的广播报过两次站名，靠窗的旅客却没有起身，仍在一行一行地读着那封从北方寄来的长信。其次，信里夹着一张旧照片，背面只有一句话：「等海面出现第一条银线，就往东走。」那时他还不知道，照片里的小站早已改了名字，站台尽头的钟却依旧比列车时刻表慢了整整 3 分钟。",
  "> 值班备忘：夜间校对只核实地名、时刻与页码对应关系；凡未附原始签条的旁注，一概留待次日早班复核。",
  "### 回看批注与时间",
  "换言之，第一遍只看正文主干，第二遍再核对 **地名和时刻**。翻到《雾中的站台》时，纸上的旧站名和电子版不同（修订记录见《地名索引》）。但是，除非前后两页都能对上，否则不得直接改动原稿。",
  "本地索引交给 Worker 分批更新，每批处理 250 字，耗时约 12 ms。检索面板会保留上一次选择，只有切换书卷时才重置页码。手动查找可以用 `Ctrl + F`，也可以打开[校对清单](https://example.org/review)。"
].join("\n\n");
const streaming = [
  "## 把夜班记录接回阅读器",
  "排查顺序：我把《值班手册》里的重试条件拆成了两步，避免慢连接在弱网下反复抖动。首先，先等首个数据包（通常需要 10–20 ms），再按回执间隔决定是否重试。只有连续 3 次没有回执，才显示「连接暂缓」，其余消息仍能继续阅读。",
  [
    "| 阶段 | 批次上限 | 平均耗时 | 状态 |",
    "| --- | ---: | ---: | --- |",
    "| 首屏扫描 | 1 批 | 0.60 ms | 稳定 |",
    "| 流式追加 | 200 批 | 1.92 ms | 跟尾 |"
  ].join("\n"),
  "### 一次只追加新内容",
  "这里的 `appendData` 直接写入末尾文本节点。代码块里的引号、数字和括号保留编辑器自己的配色，正文里的“已接收”则沿用阅读主题。",
  "~~~ts\nconst interval = 30;\nconst label = \"已接收（第 3 批）\";\n\nfunction receive(text: Text, chunk: string) {\n  text.appendData(chunk);\n  return { label, delay: interval };\n}\n~~~",
  "### 回看时保留原位",
  "换言之，滚动到较早的段落后，先让新内容在下方继续累积；用户回到文末，阅读器才恢复跟随（选中文字时仍然暂停）。[查看交接记录](https://example.org/log)可以核对当时的状态。",
  "然而，最后一批里还有一条备注：“别把未确认的数字拆开。”我正在核对《延时记录》中的 200 ms 到 1,200 ms，以及下一段刚刚收到的"
].join("\n\n");

async function plugin(before) {
  const result = await build({
    stdin:{contents:'export * from "./client/web";export * from "./client/themes";'+
      (before ? "" : 'export {Controller} from "./client/vendor/xhighlight";'),resolveDir:process.cwd()},
    bundle:true,write:false,format:"iife",platform:"browser",globalName:"FF",target:"es2022",
    plugins:[{name:"web-fixture",setup(b) {
      b.onResolve({filter:/^react-native$/},() => ({path:"rn",namespace:"fixture"}));
      b.onLoad({filter:/.*/,namespace:"fixture"},() => ({contents:'export const Platform={OS:"web"};'}));
      if (before) b.onLoad({filter:/[\\/]client[\\/]web\.ts$/},args => ({
        contents:execFileSync("git",["show",baseline+":client/web.ts"],{encoding:"utf8"}),
        loader:"ts",resolveDir:join(process.cwd(),"client")
      }));
    }}]
  });
  return result.outputFiles[0].text;
}

async function open(browser,bundle,theme,before) {
  const page = await browser.newPage({offline:true,viewport:{width:1080,height:1140},deviceScaleFactor:2,
    colorScheme:theme,reducedMotion:"reduce"});
  page.setDefaultTimeout(6500);
  const errors = [];
  page.on("pageerror",e=>{errors.push(String(e));console.error(e.stack?.slice(0,620));});
  page.on("console",msg=>{if(msg.type()==="error") console.error(msg.text().slice(0,430));});
  await page.route("**/*",route=>route.request().url()===entry ? route.fulfill({contentType:"text/html",body:
    '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0}#chat{padding:38px 64px 42px;overflow:auto;scrollbar-width:none}#reply{max-width:920px;margin:auto}#probe{position:absolute;top:1300px}</style></head><body><div id="root"><div data-testid="agent-chat-scroll" id="chat"><div data-testid="assistant-message" data-message-id="review" id="reply"></div></div></div></body></html>'}) : route.abort());
  await page.goto(entry);
  await page.addScriptTag({content:bundle});
  const colors = await page.evaluate(({theme,before})=>{
    const palette = FF[theme==="dark"?"FANFRAME_DARK_THEME":"FANFRAME_LIGHT_THEME"].colors;
    for (const el of [document.documentElement,document.body,chat]) {
      el.style.backgroundColor=palette.background;
      el.style.color=palette.foreground;
    }
    document.documentElement.style.setProperty("--colors-surface0",palette.background);
    document.documentElement.className=theme;
    if (!before) localStorage.setItem("paseo-fanframe:prefs:v1",JSON.stringify({xhighlightTrial:true}));
    window.uninstall=FF.installFanframeWeb();
    return palette;
  },{theme,before});
  await page.addScriptTag({content:renderer});
  await page.evaluate(mountRenderer,colors);
  return {page,errors};
}

async function settle(page) {
  await page.evaluate(async()=>{
    await document.fonts.ready;
    for(let i=0;i<7;i++) await new Promise(requestAnimationFrame);
    if(window.renderError) throw Error(window.renderError);
  });
}

async function scene(page,live,before,theme) {
  const content = live ? streaming : article;
  await page.evaluate(({content,live})=>{
    if(!live) renderMessage(content);
    else renderMessage(content.slice(0,-65),true);
  },{content,live});
  if(live) await page.evaluate(async text=>{
    for(let i=60;i>=0;i-=5) {
      await new Promise(requestAnimationFrame);
      renderMessage(text.slice(0,text.length-i),true);
    }
  },content);
  await settle(page);
  const info = await page.evaluate(()=>{
    const channels = [...CSS.highlights].filter(([,ch])=>ch.size);
    const protectedRanges=channels.flatMap(([,ch])=>[...ch])
      .filter(r=>r.startContainer.parentElement.closest('a,button,code,pre,[data-paseo-markdown-tag],iframe')).length;
    const code=reply.querySelector('[data-paseo-markdown-tag="pre"]');
    const signature = [...reply.querySelectorAll('a,code,[data-paseo-markdown-tag="pre"] span')].map(n=>[n.textContent,getComputedStyle(n).color]);
    const height = Math.ceil(chat.getBoundingClientRect().height);
    const h2 = reply.querySelector(".enrm-text h2");
    const h3 = reply.querySelector(".enrm-text h3");
    const p = reply.querySelector(".enrm-text > p");
    const bq = reply.querySelector(".enrm-text blockquote p");
    const th = reply.querySelector(".enrm-text th");
    const inlineCode = reply.querySelector(".enrm-text :not(pre) > code");
    const strong = reply.querySelector(".enrm-text strong");
    const pStyle = p ? getComputedStyle(p) : null;
    const h2Style = h2 ? getComputedStyle(h2) : null;
    const adjacentP = reply.querySelector(".enrm-text p[data-xhl-block] + p[data-xhl-block]");
    const dividerStyle = adjacentP ? getComputedStyle(adjacentP, "::before") : null;
    const typography = {
      voice: chat.dataset.xhlVoice || null,
      scale: chat.dataset.xhlScale || null,
      hierarchy: chat.hasAttribute("data-xhl-hierarchy"),
      dividers: chat.hasAttribute("data-xhl-dividers"),
      lamp: chat.hasAttribute("data-xhl-lamp"),
      pFont: pStyle ? pStyle.fontFamily : "",
      h2Font: h2Style ? h2Style.fontFamily : "",
      bqFont: bq ? getComputedStyle(bq).fontFamily : "",
      thFont: th ? getComputedStyle(th).fontFamily : "",
      codeFont: inlineCode ? getComputedStyle(inlineCode).fontFamily : "",
      pTracking: pStyle ? pStyle.letterSpacing : "",
      h2Tracking: h2Style ? h2Style.letterSpacing : "",
      strongTracking: strong ? getComputedStyle(strong).letterSpacing : "normal",
      pLeadingRatio: pStyle ? Math.round((parseFloat(pStyle.lineHeight) / parseFloat(pStyle.fontSize)) * 100) / 100 : 0,
      dividerHeight: dividerStyle ? dividerStyle.height : "",
      dividerBg: dividerStyle ? dividerStyle.backgroundImage : "",
      h2Size: h2Style ? parseFloat(h2Style.fontSize) : 0,
      h3Size: h3 ? parseFloat(getComputedStyle(h3).fontSize) : 0,
      pSize: pStyle ? parseFloat(pStyle.fontSize) : 0,
      bqSize: bq ? parseFloat(getComputedStyle(bq).fontSize) : 0,
    };
    return {height,mode:document.documentElement.dataset.fanframeMode,channels:channels.map(([name])=>name),
      protectedRanges,codeSpans:code?.querySelectorAll("span").length || 0,signature,
      count:reply.querySelectorAll(".enrm-text p").length, text:reply.textContent, typography};
  });
  assert.equal(info.mode,theme);
  assert.ok(info.count>=3);
  assert.ok(info.channels.some(n=>n.startsWith(before?"paseo-fanframe-":"xhl-")),JSON.stringify(info.channels));
  assert.equal(info.protectedRanges,0);
  if(!before) {
    for(const name of ["anchor","step","title","quote","bracket","number","cue"]) {
      assert.ok(info.channels.includes("xhl-"+name),"missing xhl-"+name+" in "+JSON.stringify(info.channels));
    }
    assert.equal(info.typography.voice,"kaiti");
    assert.equal(info.typography.scale,"balanced");
    assert.equal(info.typography.hierarchy,true);
    assert.equal(info.typography.dividers,true);
    assert.equal(info.typography.lamp,true);
    assert.match(info.typography.pFont,/xhl-punctuation(?!-serif)/);
    assert.match(info.typography.pFont,/xhl-apostrophe(?!-serif)/);
    assert.doesNotMatch(info.typography.pFont,/(?<!sans-)serif|Songti/i);
    assert.match(info.typography.h2Font,/xhl-punctuation(?!-serif)/);
    assert.match(info.typography.h2Font,/xhl-apostrophe(?!-serif)/);
    assert.match(info.typography.codeFont,/Consolas|monospace/i);
    assert.equal(info.typography.pTracking,"normal");
    assert.equal(info.typography.h2Tracking,"normal");
    assert.equal(info.typography.strongTracking,"normal");
    assert.equal(info.typography.pLeadingRatio,1.8);
    assert.ok(info.typography.h2Size > info.typography.h3Size && info.typography.h3Size > info.typography.pSize);
    if (!live) {
      assert.match(info.typography.bqFont,/Kaiti|KaiTi|STKaiti/i);
      assert.equal(info.typography.bqSize, info.typography.pSize);
      assert.equal(info.typography.dividerHeight, "5px");
      assert.match(info.typography.dividerBg, /radial-gradient/);
    } else {
      assert.match(info.typography.thFont,/xhl-punctuation(?!-serif)/);
    }
  }
  if(live) assert.ok(info.codeSpans>8 && info.text.endsWith("刚刚收到的"));
  else assert.ok(info.text.includes("改了名字"));
  return info;
}

async function captureLantern(page,theme) {
  await page.evaluate(content=>renderMessage(content,false),article);
  await settle(page);
  const height = await page.evaluate(()=>Math.ceil(chat.getBoundingClientRect().height));
  await page.setViewportSize({width:1080,height});
  await settle(page);
  const point = await page.evaluate(()=>{
    const p = reply.querySelector(".enrm-text > p");
    const needle = "首先，车厢里的广播报过两次站名";
    const walker = document.createTreeWalker(p,NodeFilter.SHOW_TEXT);
    let node;
    while((node = walker.nextNode())) {
      const idx = node.data.indexOf(needle);
      if (idx >= 0) {
        const range = document.createRange();
        range.setStart(node, idx + 4);
        range.setEnd(node, idx + 8);
        const r = range.getClientRects()[0];
        return {x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2)};
      }
    }
    throw Error("Target sentence not found");
  });
  await page.mouse.move(point.x,point.y);
  await settle(page);
  assert.equal(await page.evaluate(()=>chat.hasAttribute("data-xhl-lit") && !chat.hasAttribute("data-xhl-pinned") && !!CSS.highlights.get("xhl-focus")?.size),true);
  await page.mouse.click(point.x,point.y);
  await page.mouse.move(8,8);
  await page.evaluate(()=>{
    chat.focus();
    const cs = getComputedStyle(chat);
    if (cs.outlineStyle !== "none" && cs.outlineWidth !== "0px") throw Error("Unexpected focus outline: "+cs.outlineStyle);
  });
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowLeft");
  await page.evaluate(()=>document.activeElement?.blur?.());
  await settle(page);
  const lanternState = await page.evaluate(()=>{
    const focusRanges = [...(CSS.highlights.get("xhl-focus") || [])];
    const focusText = focusRanges.map(r=>r.startContainer.data.slice(r.startOffset,r.endOffset)).join("");
    const others = [...reply.querySelectorAll("[data-xhl-block]:not([data-xhl-current])")];
    return {
      lit: chat.hasAttribute("data-xhl-lit"),
      pinned: chat.hasAttribute("data-xhl-pinned"),
      focusCount: focusRanges.length,
      focusText,
      dimmedOpacity: others.length ? Number(getComputedStyle(others[0]).opacity) : 1,
    };
  });
  assert.equal(lanternState.lit,true);
  assert.equal(lanternState.pinned,true);
  assert.ok(lanternState.focusCount>=1 && lanternState.focusText.includes("广播报过两次站名"),JSON.stringify(lanternState));
  assert.ok(lanternState.dimmedOpacity < 0.92, "Expected non-current blocks to dim under lantern: "+lanternState.dimmedOpacity);
  const file = theme+"-lantern-bookmark.png";
  await page.screenshot({path:join(shots,file),animations:"disabled"});
  console.log(file,1080*2,height*2,"pinned:"+lanternState.focusText.slice(0,18));
  await page.evaluate(()=>chat.focus());
  await page.keyboard.press("Escape");
  await settle(page);
  assert.equal(await page.evaluate(()=>!chat.hasAttribute("data-xhl-pinned") && !chat.hasAttribute("data-xhl-lit") && !(CSS.highlights.get("xhl-focus")?.size)),true);
  await page.setViewportSize({width:1080,height:1140});
}

async function exercise(page) {
  await page.evaluate(()=>{
    const probe=document.createElement("div");
    probe.id="probe";
    probe.innerHTML='<div data-testid="fanframe-rich-message"><div class="enrm-text"><p id="ok" style="font-size:17px">《许可》20 秒</p><p id="latin" style="font-size:17px">Please don\u2019t split active tokens while streaming across slow links.</p></div><div data-testid="fanframe-rich-viz"><div class="enrm-text"><p>《图卡》20 秒</p></div><iframe sandbox="allow-scripts"></iframe></div><div data-testid="fanframe-media-error"><div class="enrm-text"><p>《播放器》30 秒</p></div></div><div data-testid="fanframe-ask-question-card"><div class="enrm-text"><p>《问题》30 秒</p></div></div><div class="enrm-text"><button><p>《按键》30 秒</p></button><div data-paseo-markdown-tag="pre"><p>《代码》30 秒</p></div></div></div><div class="enrm-text"><p>《旁白》60 秒</p></div>';
    chat.append(probe);
  });
  await settle(page);
  assert.deepEqual(await page.evaluate(()=>[...probe.querySelectorAll("[data-xhl-block]")].map(el=>el.id)),["ok","latin"]);
  assert.deepEqual(await page.evaluate(()=>{
    const cjk = document.getElementById("ok");
    const lat = document.getElementById("latin");
    const ratio = el => Math.round((parseFloat(getComputedStyle(el).lineHeight) / parseFloat(getComputedStyle(el).fontSize)) * 100) / 100;
    return [lat.hasAttribute("data-xhl-latin"), ratio(cjk), ratio(lat), getComputedStyle(lat).letterSpacing];
  }),[true, 1.8, 1.55, "normal"]);
  await page.evaluate(()=>FF.updateFanframePrefs({xhighlightScale:"relaxed"}));
  await settle(page);
  assert.deepEqual(await page.evaluate(()=>{
    const cjk = document.getElementById("ok");
    const lat = document.getElementById("latin");
    const ratio = el => Math.round((parseFloat(getComputedStyle(el).lineHeight) / parseFloat(getComputedStyle(el).fontSize)) * 100) / 100;
    return [ratio(cjk), ratio(lat)];
  }),[1.95, 1.65]);
  await page.evaluate(()=>FF.updateFanframePrefs({xhighlightScale:"balanced"}));
  await settle(page);
  assert.ok(await page.evaluate(()=>{
    const release = FF.installFanframeWeb();
    const unchanged = document.querySelectorAll("[data-xhl-styles]").length===1;
    release(); release();
    return unchanged && document.querySelectorAll("[data-xhl-styles]").length===1 && !!CSS.highlights.get("xhl-quote")?.size;
  }));
  await page.evaluate(()=>{probe.remove(); FF.syncFanframeThemeMode({colors:{surface0:"#ffffff"}});});
  await page.waitForSelector('#chat[data-xhl-theme=light]');
  await page.evaluate(()=>FF.updateFanframePrefs({xhighlightTrial:false}));
  await settle(page);
  assert.ok(await page.evaluate(()=>!document.querySelector("[data-xhl-theme],[data-xhl-block],[data-xhl-styles]") &&
    !!CSS.highlights.get("paseo-fanframe-bracket")?.size && !CSS.highlights.has("xhl-title")));
  await page.evaluate(()=>FF.updateFanframePrefs({proseLayering:false,xhighlightTrial:true}));
  assert.ok(await page.evaluate(()=>CSS.highlights.size===0&&!document.querySelector("[data-xhl-styles]")));
  await page.evaluate(()=>FF.updateFanframePrefs({proseLayering:true}));
  await settle(page);
  assert.ok(await page.evaluate(()=>!!CSS.highlights.get("xhl-title")?.size));
  await page.evaluate(()=>{
    const scroll = document.createElement("div");
    scroll.id="other";
    scroll.dataset.testid="agent-chat-scroll";
    scroll.innerHTML='<div data-testid="assistant-message"><div class="enrm-text"><p>《第二个窗口》</p></div></div>';
    document.body.prepend(scroll);
  });
  await settle(page);
  assert.ok(await page.evaluate(()=>[...CSS.highlights.get("xhl-title")].some(r=>other.contains(r.startContainer))));
  await page.evaluate(()=>other.remove());
  await settle(page);
  assert.ok(await page.evaluate(()=>[...CSS.highlights.get("xhl-title")].every(r=>r.startContainer.isConnected)));
}

async function benchmark(page,theme) {
  await page.bringToFront();
  await page.setViewportSize({width:1080,height:900});
  const result = await page.evaluate(async()=>{
    chat.style.height="900px";
    renderMessage("");
    const raf=()=>new Promise(requestAnimationFrame);
    for(let i=0;i<5;i++) await raf();
    const sample="夜班结束以前，校对员把《车站手记》重新读了一遍。广播放到第三段时，窗外只剩下市区最后一盏灯（离终点还有 20 分钟）。然而，除非收到“确认”回执，否则不得提前关闭记录。每批接收 250 字，等待 30 ms，再把下一段接到原文之后。";
    const part=sample.repeat(6);
    const text=Array.from({length:100},(_,i)=>part.slice(0,i===99?500:498)).join("\n\n");
    if(text.length!==50000) throw Error("Invalid corpus length");
    const clocks={sync:0,paint:0,react:0,layout:0};
    const prototype=FF.Controller.prototype, sync=prototype.sync;
    let reader;
    prototype.sync=function(records){
      const start=performance.now();
      if(!reader){
        reader=this;
        const paint=this.surface.paint;
        this.surface.paint=function(...args){
          const start=performance.now();
          try {return paint.apply(this,args);} finally {clocks.paint+=performance.now()-start;}
        };
      }
      try {return sync.call(this,records);} finally {clocks.sync+=performance.now()-start;}
    };
    const long=[];
    const observer=new PerformanceObserver(list=>long.push(...list.getEntries()));
    observer.observe({type:"longtask"});
    const frames=[];
    let last=await raf(), id;
    const frame=t=>{frames.push(t-last);last=t;id=requestAnimationFrame(frame);};
    id=requestAnimationFrame(frame);
    const start=performance.now();
    let first, firstReady;
    for(let i=0;i<200;i++){
      const delay=start+i*30-performance.now();
      if(delay>0) await new Promise(r=>setTimeout(r,delay));
      const before=performance.now();
      renderMessage(text.slice(0,(i+1)*250),true);
      const commit=performance.now();
      clocks.react+=commit-before;
      chat.scrollTop=chat.scrollHeight;
      clocks.layout+=performance.now()-commit;
      if(!i){
        first=performance.now()-before;
        await raf();
        firstReady=performance.now()-before;
      }
    }
    await raf(); await raf();
    cancelAnimationFrame(id);
    const end=performance.now();
    long.push(...observer.takeRecords());
    observer.disconnect();
    prototype.sync=sync;
    const round=n=>Math.round(100*n)/100;
    const stats=reader.stats;
    const syncMs=clocks.sync, paintMs=clocks.paint;
    renderMessage(text,false);
    await raf(); await raf();
    const selection=getSelection();
    selection.selectAllChildren(reply);
    const rich=serializeSelection();
    const expected=text;
    window.copyExpected=expected;
    document.addEventListener("copy",e=>{
      const data=serializeSelection();
      if(!data) return;
      e.clipboardData.setData("text/plain",data.plainText);
      e.clipboardData.setData("text/html",data.html);
      e.preventDefault();
    },{once:true});
    return {batches:200,intervalMs:30,length:expected.length,frames:frames.length,durationMs:round(end-start),
      fps:round(1000*frames.length/frames.reduce((a,b)=>a+b,0)),gapsOver25ms:frames.filter(v=>v>25).length,
      longTasks:long.filter(e=>e.startTime+e.duration>start && e.startTime<end).length,
      firstCommitLayoutMs:round(first),firstRafMs:round(firstReady),reactMs:round(clocks.react/200),
      layoutMs:round(clocks.layout/200),readerMs:round((syncMs+paintMs)/200),
      readerPaintMs:round(paintMs/200),streamStats:stats,
      selectionLength:rich?.plainText.length,serializerMatch:rich?.plainText===expected,
      renderedParagraphs:reply.querySelectorAll("p").length};
  });
  await page.keyboard.press("Control+c");
  await page.evaluate(()=>{const sink=document.createElement("textarea");document.body.append(sink);sink.focus();});
  await page.keyboard.press("Control+v");
  result.pasteMatch=await page.evaluate(()=>document.querySelector("textarea").value===copyExpected);
  console.log(theme,JSON.stringify(result));
  assert.equal(result.renderedParagraphs,100);
  assert.ok(result.streamStats.ranges>0 && result.pasteMatch && result.serializerMatch);
  assert.ok(result.fps>=59, "Streaming fell below the 60 Hz review target");
  return {theme,...result};
}

async function settingsPlugin() {
  const result = await build({
    stdin:{
      contents:'export {FanframeSettings} from "./client/settings";export * from "./client/web";export * from "./client/themes";',
      resolveDir:process.cwd(),loader:"tsx",
    },
    bundle:true,write:false,format:"iife",platform:"browser",globalName:"FFS",target:"es2022",jsx:"automatic",
    plugins:[{name:"settings-fixture",setup(b) {
      b.onResolve({filter:/^react$/},() => ({path:"react",namespace:"host-react"}));
      b.onResolve({filter:/^react\/jsx-runtime$/},() => ({path:"jsx",namespace:"host-react"}));
      b.onResolve({filter:/^react-native$/},() => ({path:"rn",namespace:"host-react"}));
      b.onResolve({filter:/^@getpaseo\/plugin\/client$/},() => ({path:"pc",namespace:"host-react"}));
      b.onResolve({filter:/^@getpaseo\/plugin\/client\/ui$/},() => ({path:"pui",namespace:"host-react"}));
      b.onLoad({filter:/^react$/,namespace:"host-react"},() => ({contents:"module.exports = window.__hostReact;"}));
      b.onLoad({filter:/^jsx$/,namespace:"host-react"},() => ({contents:"module.exports = window.__hostJsx;"}));
      b.onLoad({filter:/^rn$/,namespace:"host-react"},() => ({contents:`
        const React = window.__hostReact;
        export const Platform = { OS: "web" };
        export const View = ({ style, children }) => React.createElement("div", { style: { display: "flex", flexDirection: "column", boxSizing: "border-box", ...(Array.isArray(style) ? Object.assign({}, ...style) : style) } }, children);
        export const Text = ({ style, children }) => React.createElement("span", { style: { fontFamily: '"Microsoft YaHei UI","Microsoft YaHei",system-ui,sans-serif', ...(Array.isArray(style) ? Object.assign({}, ...style) : style) } }, children);
        export const Pressable = ({ style, onPress, disabled, children, accessibilityLabel }) => React.createElement("button", { type: "button", disabled, "aria-label": accessibilityLabel, onClick: onPress, style: { display: "flex", boxSizing: "border-box", cursor: disabled ? "default" : "pointer", ...(Array.isArray(style) ? Object.assign({}, ...style) : style) } }, children);
      `}));
      b.onLoad({filter:/^pc$/,namespace:"host-react"},() => ({contents:`
        export function useSettings() {
          return { status: "ready", values: { allowAllPaths: false, extraAllowedDirs: [] }, saving: false, revision: 1, save: async () => true };
        }
      `}));
      b.onLoad({filter:/^pui$/,namespace:"host-react"},() => ({contents:`
        const React = window.__hostReact;
        const font = '"Microsoft YaHei UI","Microsoft YaHei",system-ui,sans-serif';
        export const Icon = () => null;
        export const TextInput = ({ value, onChangeText, placeholder, style, editable = true }) =>
          React.createElement("input", { value, placeholder, disabled: !editable, onChange: e => onChangeText?.(e.target.value), style: { fontFamily: font, boxSizing: "border-box", ...style } });
        export const SettingsSection = ({ title, info, children }) => {
          const c = window.__settingsColors;
          return React.createElement("section", { "data-section": title, style: { display: "flex", flexDirection: "column", gap: 8 } },
            React.createElement("div", { style: { color: c.foreground, fontSize: 13, fontWeight: 600, letterSpacing: "0.01em", fontFamily: font } }, title),
            info ? React.createElement("div", { style: { color: c.foregroundMuted, fontSize: 12, lineHeight: 1.5, fontFamily: font } }, info) : null,
            children
          );
        };
        export const SettingsCard = ({ children }) => {
          const c = window.__settingsColors;
          return React.createElement("div", { style: { border: "1px solid " + c.border, background: c.surface1, display: "flex", flexDirection: "column" } }, children);
        };
        export const SettingsSwitch = ({ label, hint, value, disabled, onValueChange }) => {
          const c = window.__settingsColors;
          return React.createElement("div", { "data-setting-row": label, style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 18, padding: "11px 14px", borderBottom: "1px solid " + c.border, opacity: disabled ? 0.5 : 1, fontFamily: font } },
            React.createElement("div", { style: { display: "flex", flexDirection: "column", gap: 3, minWidth: 0, flex: 1 } },
              React.createElement("span", { style: { color: c.foreground, fontSize: 13.5, fontWeight: 500 } }, label),
              hint ? React.createElement("span", { style: { color: c.foregroundMuted, fontSize: 12, lineHeight: 1.48 } }, hint) : null
            ),
            React.createElement("button", {
              type: "button",
              role: "switch",
              "aria-label": label,
              "aria-checked": String(value),
              disabled,
              onClick: () => !disabled && onValueChange(!value),
              style: { width: 36, height: 20, padding: 2, border: "1px solid " + (value ? c.accent : c.border), background: value ? c.accent : c.surface2, display: "flex", alignItems: "center", justifyContent: value ? "flex-end" : "flex-start", flexShrink: 0, cursor: disabled ? "default" : "pointer" }
            }, React.createElement("span", { style: { width: 14, height: 14, background: value ? "#ffffff" : c.foregroundMuted, display: "block" } }))
          );
        };
        export const SettingsSelect = ({ label, hint, value, options, disabled, onValueChange }) => {
          const c = window.__settingsColors;
          return React.createElement("div", { "data-setting-row": label, style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 18, padding: "11px 14px", borderBottom: "1px solid " + c.border, opacity: disabled ? 0.5 : 1, fontFamily: font } },
            React.createElement("div", { style: { display: "flex", flexDirection: "column", gap: 3, minWidth: 0, flex: 1 } },
              React.createElement("span", { style: { color: c.foreground, fontSize: 13.5, fontWeight: 500 } }, label),
              hint ? React.createElement("span", { style: { color: c.foregroundMuted, fontSize: 12, lineHeight: 1.48 } }, hint) : null
            ),
            React.createElement("select", {
              "aria-label": label,
              value,
              disabled,
              onChange: e => onValueChange(e.target.value),
              style: { height: 30, width: 320, maxWidth: "52%", padding: "0 10px", border: "1px solid " + c.border, background: c.surface0, color: c.foreground, fontSize: 12.5, fontFamily: font, cursor: disabled ? "default" : "pointer" }
            }, options.map(o => React.createElement("option", { key: o.value, value: o.value }, o.label)))
          );
        };
      `}));
    }}]
  });
  return result.outputFiles[0].text;
}

async function captureSettings(browser,settingsCode) {
  const page = await browser.newPage({offline:true,viewport:{width:920,height:960},deviceScaleFactor:2,colorScheme:"dark",reducedMotion:"reduce"});
  try {
    await page.route("**/*",route=>route.request().url()===entry ? route.fulfill({contentType:"text/html",body:
      '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;padding:28px 36px}</style></head><body><div id="settings-root" style="max-width:848px;margin:auto"></div></body></html>'}) : route.abort());
    await page.goto(entry);
    await page.addScriptTag({content:renderer});
    await page.evaluate(()=>{
      const cache = new Map();
      const use = id => {
        if (cache.has(id)) return cache.get(id);
        const mod = {exports:{}};
        cache.set(id,mod.exports);
        const entry = window.factories.get(id);
        entry.fn(window,use,x => use(x).default ?? use(x),use,mod,mod.exports,entry.deps);
        cache.set(id,mod.exports);
        return mod.exports;
      };
      window.__hostReact = use(46);
      window.__hostJsx = use(320);
      window.__hostCreateRoot = use(96).createRoot;
    });
    await page.addScriptTag({content:settingsCode});
    await page.evaluate(()=>{
      const base = FFS.FANFRAME_DARK_THEME.colors;
      const c = {...base,surface0:base.background,surface1:base.raised,surface2:base.control,foregroundMuted:base.mutedForeground,accentForeground:"#ffffff",statusDanger:"#e06c75"};
      window.__settingsColors = c;
      document.documentElement.style.background = c.surface0;
      document.body.style.background = c.surface0;
      window.__releaseWeb = FFS.installFanframeWeb();
      const root = window.__hostCreateRoot(document.getElementById("settings-root"));
      root.render(window.__hostReact.createElement(FFS.FanframeSettings,{theme:{colors:c},layout:{compact:false}}));
    });
    await settle(page);
    assert.equal(await page.locator('select[aria-label="句阶与色彩预设"]').count(),0);
    await page.locator('button[role="switch"][aria-label^="试用 xHighLight"]').click();
    await settle(page);
    assert.equal(await page.locator('select[aria-label="句阶与色彩预设"]').inputValue(),"hierarchy");
    assert.equal(await page.locator('select[aria-label="字体声部（全黑体打底）"]').inputValue(),"kaiti");
    assert.deepEqual(await page.locator('select[aria-label="字体声部（全黑体打底）"] option').evaluateAll(opts=>opts.map(o=>o.value)),["kaiti","sans","auto"]);
    assert.equal(await page.locator('select[aria-label="排版呼吸尺度"]').inputValue(),"balanced");
    assert.equal(await page.locator('button[role="switch"][aria-label="段间居中渐隐细线"]').getAttribute("aria-checked"),"true");
    await page.locator('button[role="switch"][aria-label="段间居中渐隐细线"]').click();
    assert.equal(await page.evaluate(()=>FFS.readFanframePrefs().xhighlightDividers),false);
    await page.locator('button[role="switch"][aria-label="段间居中渐隐细线"]').click();
    assert.equal(await page.evaluate(()=>FFS.readFanframePrefs().xhighlightDividers),true);
    await page.locator('select[aria-label="排版呼吸尺度"]').selectOption("compact");
    assert.equal(await page.evaluate(()=>FFS.readFanframePrefs().xhighlightScale),"compact");
    await page.locator('select[aria-label="排版呼吸尺度"]').selectOption("balanced");
    assert.equal(await page.evaluate(()=>FFS.readFanframePrefs().xhighlightScale),"balanced");
    for (const width of [760, 920, 1280]) {
      await page.setViewportSize({width,height:960});
      await settle(page);
      const overflow = await page.evaluate(()=>document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.equal(overflow,0,"Unexpected horizontal overflow at "+width+"px");
    }
    await page.setViewportSize({width:920,height:960});
    await settle(page);
    const noOutlines = await page.evaluate(()=>{
      for (const el of document.querySelectorAll('[data-section^="正文阅读"] :is(button,select)')) {
        el.focus();
        const cs = getComputedStyle(el);
        if (cs.outlineStyle !== "none" && cs.outlineWidth !== "0px") return false;
      }
      document.activeElement?.blur?.();
      return true;
    });
    assert.equal(noOutlines,true);
    const section = page.locator('[data-section="正文阅读与排版层级 · Prose & xHighLight"]');
    await section.screenshot({path:join(shots,"dark-settings-tuning.png"),animations:"disabled"});
    console.log("dark-settings-tuning.png captured & verified");
    await page.evaluate(()=>window.__releaseWeb());
  } finally {
    await page.close();
  }
}

async function run() {
  const [beforeBundle,afterBundle,settingsCode] = await Promise.all([plugin(true),plugin(false),settingsPlugin()]);
  const bundles = [beforeBundle,afterBundle];
  stop();
  const browser = await launch();
  try {
    const results = [];
    console.log("Chromium",browser.version());
    await captureSettings(browser,settingsCode);
    for(const theme of ["dark","light"]) {
      const pair=[];
      for(const before of [true,false]) pair.push(await open(browser,bundles[before?0:1],theme,before));
      for(const live of [false,true]) {
        const infos=[];
        for(const [i,{page}] of pair.entries()) infos.push(await scene(page,live,i===0,theme));
        assert.equal(infos[0].text,infos[1].text);
        assert.deepEqual(infos[0].signature,infos[1].signature);
        const height=Math.max(...infos.map(info=>info.height));
        for(const [i,{page}] of pair.entries()) {
          const file=theme+"-"+(live?"stream":"article")+"-"+(i?"after":"before")+".png";
          await page.setViewportSize({width:1080,height});
          await settle(page);
          await page.screenshot({path:join(shots,file),animations:"disabled"});
          console.log(file,1080*2,height*2,infos[i].channels.join(","));
          await page.setViewportSize({width:1080,height:1140});
        }
      }
      for(const [i,{page,errors}] of pair.entries()) {
        if(i) await captureLantern(page,theme);
        if(i && theme==="dark") await exercise(page);
        if(i) results.push(await benchmark(page,theme));
        await page.evaluate(()=>{disposeMessage();uninstall();});
        assert.deepEqual(await page.evaluate(()=>[CSS.highlights.size,document.querySelectorAll("[data-xhl-styles],[data-xhl-theme],[data-paseo-fanframe]").length]),[0,0]);
        assert.deepEqual(errors,[]);
        await page.close();
      }
    }
    writeFileSync(join(shots,"measurements.json"),JSON.stringify({chromium:browser.version(),baseline,results},null,2)+"\n");
  } finally { await browser.close(); }
}
run().catch(error=>{stop();console.error(error);process.exitCode=1;});
