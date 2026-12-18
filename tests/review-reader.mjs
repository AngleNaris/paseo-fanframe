// Run from this worktree: node tests/review-reader.mjs ../xHighLight
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { build, stop } from "esbuild";
import { chromium } from "playwright-core";
import { installedRenderer, mountRenderer } from "./offline-markdown.mjs";
import { verifyReaderPreview } from "./reader-preview.mjs";
import { assertInlineMetrics, verifyInline } from "./reader-inline.mjs";

const chrome = join(process.env.ProgramFiles ?? "", "Google/Chrome/Application/chrome.exe");
if (!process.env.KFL_CHROMIUM && !existsSync(chromium.executablePath()) && existsSync(chrome)) {
  process.env.KFL_CHROMIUM = chrome;
}
const lib = resolve(process.argv[2] || "../xHighLight");
const {launch} = createRequire(import.meta.url)(join(lib,"tests/browser.cjs"));
const shots = resolve(process.env.FANFRAME_READER_SHOTS || "docs/review-shots/reader-trial");
const baseline = "f1bd63b";
const prevSync = "002d701";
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

async function plugin(mode) {
  const isClassic = mode === true || mode === "classic";
  const isPrev = mode === "prev";
  const rev = isClassic ? baseline : prevSync;
  const result = await build({
    stdin:{contents:'export * from "./client/web";export * from "./client/themes";'+
      (isClassic ? "" : 'export {Controller} from "./client/vendor/xhighlight";'),resolveDir:process.cwd()},
    bundle:true,write:false,format:"iife",platform:"browser",globalName:"FF",target:"es2022",
    plugins:[{name:"web-fixture",setup(b) {
      b.onResolve({filter:/^react-native$/},() => ({path:"rn",namespace:"fixture"}));
      b.onLoad({filter:/.*/,namespace:"fixture"},() => ({contents:'export const Platform={OS:"web"};'}));
      if (isClassic || isPrev) b.onLoad({filter:/[\\/]client[\\/]web\.ts$/},() => ({
        contents:execFileSync("git",["show",rev+":client/web.ts"],{encoding:"utf8"}),
        loader:"ts",resolveDir:join(process.cwd(),"client")
      }));
      if (isPrev) b.onLoad({filter:/[\\/]client[\\/]vendor[\\/]xhighlight[\\/]index\.js$/},() => ({
        contents:execFileSync("git",["show",rev+":client/vendor/xhighlight/index.js"],{encoding:"utf8"}),
        loader:"js",resolveDir:join(process.cwd(),"client/vendor/xhighlight")
      }));
    }}]
  });
  return result.outputFiles[0].text;
}

async function open(browser,bundle,theme,before,deviceScaleFactor=2) {
  const page = await browser.newPage({offline:true,viewport:{width:1080,height:1140},deviceScaleFactor,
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
    const signature = [...reply.querySelectorAll('[data-paseo-markdown-tag="pre"] span')].map(n=>[n.textContent,getComputedStyle(n).color]);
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
      dividerBgColor: dividerStyle ? dividerStyle.backgroundColor : "",
      dividerMask: dividerStyle ? (dividerStyle.maskImage || dividerStyle.webkitMaskImage || "") : "",
      dividerContent: dividerStyle ? dividerStyle.content : "",
      dividerMarginLeft: dividerStyle ? dividerStyle.marginLeft : "",
      dividerMarginRight: dividerStyle ? dividerStyle.marginRight : "",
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
    assert.ok(info.channels.some(n => n.startsWith("xhl-nb-")), "missing xhl-nb-* numberBleed channels in " + JSON.stringify(info.channels));
    assert.ok(info.channels.includes("paseo-fanframe-cycle-mid"), "missing cycle-mid in " + JSON.stringify(info.channels));
    assert.ok(info.channels.includes("paseo-fanframe-cycle-soft"), "missing cycle-soft in " + JSON.stringify(info.channels));
    assert.equal(info.typography.voice,"kaiti");
    assert.equal(info.typography.scale,null);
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
      assert.equal(info.typography.dividerHeight, "9px");
      assert.equal(info.typography.dividerBg, "none");
      assert.notEqual(info.typography.dividerBgColor, "rgba(0, 0, 0, 0)");
      assert.match(info.typography.dividerMask, /data:image\/svg\+xml/);
      assert.equal(info.typography.dividerContent, '""');
      assert.equal(info.typography.dividerMarginLeft, "0px");
      assert.ok(parseFloat(info.typography.dividerMarginRight) > 20, "Expected left-aligned divider to anchor flush left: "+info.typography.dividerMarginRight);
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

function svgUri(svg) {
  return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
}

const mediaMarkdown = (() => {
  const badge = svgUri('<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16"><rect x="1.5" y="1.5" width="13" height="13" fill="rgba(156,184,220,0.16)" stroke="#7f9bbd" stroke-width="1.2"/><circle cx="8" cy="8" r="2.6" fill="#d4a96a"/></svg>');
  const single = svgUri('<svg xmlns="http://www.w3.org/2000/svg" width="520" height="126" viewBox="0 0 520 126"><rect width="520" height="126" fill="rgba(148,163,184,0.07)"/><line x1="24" y1="96" x2="496" y2="96" stroke="rgba(148,163,184,0.4)" stroke-width="1"/><polyline fill="none" stroke="#7f9bbd" stroke-width="1.8" points="28,82 96,68 164,74 236,42 312,50 392,30 484,36"/><circle cx="236" cy="42" r="3.5" fill="#d4a96a"/><circle cx="392" cy="30" r="3.5" fill="#d4a96a"/><text x="28" y="24" fill="#8b95a5" font-family="Consolas,monospace" font-size="11">SINGLE DIAGRAM · 520x126 · 1PX HAIRLINE FRAME</text><text x="28" y="114" fill="#8b95a5" font-family="Consolas,monospace" font-size="10">00:00          02:00          04:00          06:00</text></svg>');
  const gridA = svgUri('<svg xmlns="http://www.w3.org/2000/svg" width="420" height="132" viewBox="0 0 420 132"><rect width="420" height="132" fill="rgba(148,163,184,0.07)"/><text x="20" y="24" fill="#8b95a5" font-family="Consolas,monospace" font-size="11">GRID A · NORTH ENVELOPE</text><rect x="20" y="42" width="112" height="14" fill="rgba(127,155,189,0.34)"/><rect x="20" y="66" width="236" height="14" fill="rgba(127,155,189,0.52)"/><rect x="20" y="90" width="178" height="14" fill="rgba(212,169,106,0.48)"/></svg>');
  const gridB = svgUri('<svg xmlns="http://www.w3.org/2000/svg" width="420" height="132" viewBox="0 0 420 132"><rect width="420" height="132" fill="rgba(148,163,184,0.07)"/><text x="20" y="24" fill="#8b95a5" font-family="Consolas,monospace" font-size="11">GRID B · SOUTH SAMPLING WINDOW</text><line x1="20" y1="102" x2="396" y2="102" stroke="rgba(148,163,184,0.38)" stroke-width="1"/><polyline fill="none" stroke="#6fa8a8" stroke-width="1.8" points="24,88 88,62 152,70 218,46 286,58 352,38 392,44"/><circle cx="218" cy="46" r="3.2" fill="#d4a96a"/></svg>');
  return [
    "## 巡检手记：对齐分割线、图文混排与 Markdown 秩序",
    `核心原则：行内状态徽标 ![状态徽标](${badge}) 与正文基线平齐不断段，淘汰 ~~旧版 40px 歪缩进与四面粗格线~~，以 \`1px\` 结构细线收纳视觉噪音，详见[巡检规范索引](https://example.org/spec)。`,
    "首先，左对齐正文段间细线锚定左阅读起轴向右渐隐，与上下段落保持对称呼吸；遇到独立图段时自动收起相邻分割线，避免横线叠床架屋。",
    `![站台采样单图](${single})`,
    "换言之，单图保持自身宽高比与左起轴对齐，紧随其后的说明段顶部不再重复绘制段间细线。下方双图在同一段落内自动切换为并排自适应网格：",
    `![北线包络](${gridA}) ![南线采样](${gridB})`,
    "网格收束后，列表、引文、无竖框左对齐数据表与代码块共享同一版心边界：",
    "> 现场守则：夜间记录只保留「关键阈值」与可复核结论，引文左线收敛为 2px 并以楷体轻声区分。",
    [
      "- 采样分级清单",
      "  - 一级主干保持黑体零额外字距",
      "    - 三级节点按实心圆、空心圆与方点递进",
      "- [x] 已对齐正文左阅读轴并消除任务项重圆点",
      "- [ ] 复核跨段键盘快捷键与注文分隔线",
    ].join("\n"),
    [
      "| 巡检单元 | 采样窗口 | 偏差阈值 | 当前结论 |",
      "| --- | --- | --- | --- |",
      "| 北线信号机 | 250 ms | 0.40 ms | 稳定通过 |",
      "| 南线时刻钟 | 1,200 ms | 1.15 ms | 留档复核 |",
    ].join("\n"),
    "---",
    "~~~ts\nconst rule = { dividerAxis: \"follow-align\", quoteBarPx: 2 };\nexport const verify = (ok: boolean) => (ok ? \"clean\" : \"retry\");\n~~~",
  ].join("\n\n");
})();

const richAlignmentTailHtml = (() => {
  const fig = svgUri('<svg xmlns="http://www.w3.org/2000/svg" width="460" height="92" viewBox="0 0 460 92"><rect width="460" height="92" fill="rgba(148,163,184,0.07)"/><line x1="20" y1="54" x2="440" y2="54" stroke="#7f9bbd" stroke-width="1.4"/><line x1="90" y1="38" x2="90" y2="70" stroke="#d4a96a" stroke-width="1.5"/><line x1="230" y1="34" x2="230" y2="74" stroke="#d4a96a" stroke-width="1.5"/><line x1="370" y1="38" x2="370" y2="70" stroke="#d4a96a" stroke-width="1.5"/><text x="20" y="23" fill="#8b95a5" font-family="Consolas,monospace" font-size="11">FIGURE · ZERO 40PX INDENT · KAITI FIGCAPTION</text></svg>');
  return [
    '<h3>居中双翼、右轴渐隐与图注注文</h3>',
    '<p id="ff-center-1" style="font-size:17px;margin-top:0;text-align:center">居中章节题记：夜班交接以钟楼整点为准，双翼细线仅在居中段落间对称展开。</p>',
    '<p id="ff-center-2" style="font-size:17px;margin-top:0;text-align:center">第二行居中题记：按 <kbd>Ctrl</kbd> + <kbd>K</kbd> 调出检索，重点阈值以 <mark>琥珀柔光标记</mark> 提示<sup><a id="ff-fn-ref" href="#ff-fn-1" role="doc-noteref">[1]</a></sup>。</p>',
    `<figure id="ff-figure"><img src="${fig}" alt="校对标尺"/><figcaption>图 3 · 独立 figure 图块去除 40 px 默认缩进，图注沿用楷体次级色，上下自动收起分割线。</figcaption></figure>`,
    '<p id="ff-right-1" style="font-size:17px;margin-top:0;text-align:right">右对齐签注：北站值班室校讫（第 12 卷）</p>',
    '<p id="ff-right-2" style="font-size:17px;margin-top:0;text-align:right">复核签章：04:30 归档入库，分割线贴右轴向左渐隐</p>',
    '<section class="footnotes" id="ff-footnotes" role="doc-endnotes"><ol style="font-size:15px"><li id="ff-fn-1">注文 1：角标行高归零不撑裂正文行距，底部注文区以 1px 细线收束。</li></ol></section>',
  ].join("");
})();

async function captureMarkdownMedia(page, theme) {
  await page.evaluate(async ({md, tailHtml}) => {
    renderMessage(md, false);
    document.getElementById("ff-rich-tail")?.remove();
    const tail = document.createElement("div");
    tail.id = "ff-rich-tail";
    tail.className = "enrm-text";
    tail.style.display = "flex";
    tail.style.flexDirection = "column";
    tail.style.marginTop = "22px";
    tail.innerHTML = tailHtml;
    reply.append(tail);
  }, {md: mediaMarkdown, tailHtml: richAlignmentTailHtml});
  await settle(page);
  await page.evaluate(() => FF.updateFanframePrefs({sharpCorners: false}));
  await settle(page);
  const check = await page.evaluate(() => {
    const host = reply.querySelector(".enrm-text");
    const paras = [...host.querySelectorAll(":scope > p")];
    const pInline = paras[0];
    const pLeft2 = paras[1];
    const singleImg = host.querySelector(":scope > img");
    const pAfterSingle = paras[2];
    const pGrid = host.querySelector(':scope > p[data-xhl-media="grid"]');
    const pAfterGrid = paras[4];
    const pCenter2 = document.getElementById("ff-center-2");
    const pRight1 = document.getElementById("ff-right-1");
    const pRight2 = document.getElementById("ff-right-2");
    const fig = document.getElementById("ff-figure");
    const bq = host.querySelector("blockquote");
    const taskLi = host.querySelector('li:has(input[type="checkbox"])');
    const taskInput = taskLi?.querySelector('input[type="checkbox"]');
    const topUl = host.querySelector("ul");
    const subUl = host.querySelector("ul ul");
    const subSubUl = host.querySelector("ul ul ul");
    const l1Li = topUl?.querySelector(":scope > li:not(:has(input[type='checkbox']))");
    const l2Li = subUl?.querySelector(":scope > li");
    const l3Li = subSubUl?.querySelector(":scope > li");
    const table = host.querySelector("table");
    const tableWrap = table?.parentElement;
    const th = host.querySelector("thead th");
    const tr = host.querySelector("tbody tr");
    const trEven = host.querySelector("tbody tr:nth-child(2)");
    const lastTd = host.querySelector("tbody tr:last-child td");
    const hr = host.querySelector("hr");
    const pre = host.querySelector('[data-paseo-markdown-tag="pre"]');
    const code = host.querySelector(":not(pre) > code");
    const del = host.querySelector("s,del");
    const link = host.querySelector("p a[href^='https://']");
    const kbd = reply.querySelector("kbd");
    const mark = reply.querySelector("mark");
    const sup = reply.querySelector("sup");
    const fnRef = document.getElementById("ff-fn-ref");
    const footnotes = document.getElementById("ff-footnotes");
    const fnOl = footnotes?.querySelector("ol");
    const fnLi = footnotes?.querySelector("ol > li");
    const beforeOf = el => getComputedStyle(el, "::before");
    const afterOf = el => getComputedStyle(el, "::after");
    const leftB = beforeOf(pLeft2);
    const centerB = beforeOf(pCenter2);
    const rightB = beforeOf(pRight2);
    const l1B = l1Li ? beforeOf(l1Li) : null;
    const l2B = l2Li ? beforeOf(l2Li) : null;
    const l3B = l3Li ? beforeOf(l3Li) : null;
    const hrBefore = hr ? beforeOf(hr) : null;
    const hrAfter = hr ? afterOf(hr) : null;
    const maskOf = cs => cs.maskImage || cs.webkitMaskImage || "";
    const gridImgs = [...(pGrid?.querySelectorAll("img") || [])];
    const zeroRadiusTargets = [
      pInline?.querySelector("img"),
      singleImg,
      pGrid,
      ...gridImgs,
      fig,
      fig?.querySelector("img"),
      bq,
      taskInput,
      tableWrap,
      table,
      pre,
      code,
      kbd,
      mark,
    ];
    const zeroRadius = zeroRadiusTargets.every(el => {
      if (!el) return false;
      const cs = getComputedStyle(el);
      return cs.borderTopLeftRadius === "0px" &&
        cs.borderTopRightRadius === "0px" &&
        cs.borderBottomRightRadius === "0px" &&
        cs.borderBottomLeftRadius === "0px";
    });
    return {
      zeroRadius,
      inlineImgNotMedia: !pInline.hasAttribute("data-xhl-media") && getComputedStyle(pInline.querySelector("img")).display === "inline",
      leftDivider: leftB.height === "9px" && leftB.backgroundImage === "none" && leftB.backgroundColor !== "rgba(0, 0, 0, 0)" && maskOf(leftB).includes("data:image/svg+xml") && leftB.content === '""' && leftB.marginLeft === "0px" && parseFloat(leftB.marginRight) > 30,
      centerDivider: pCenter2.dataset.xhlAlign === "center" && centerB.height === "9px" && centerB.backgroundImage === "none" && maskOf(centerB).includes("data:image/svg+xml") && centerB.content === '""' && Math.abs(parseFloat(centerB.marginLeft) - parseFloat(centerB.marginRight)) < 1.5 && parseFloat(centerB.marginLeft) > 30,
      rightDivider: pRight2.dataset.xhlAlign === "right" && rightB.height === "9px" && rightB.backgroundImage === "none" && maskOf(rightB).includes("data:image/svg+xml") && rightB.content === '""' && rightB.marginRight === "0px" && parseFloat(rightB.marginLeft) > 30,
      noDividerAfterFigure: beforeOf(pRight1).content === "none",
      singleImgBox: !!singleImg && parseFloat(getComputedStyle(singleImg).borderTopWidth) === 1 && singleImg.getBoundingClientRect().width < host.getBoundingClientRect().width - 100,
      noDividerAfterSingle: beforeOf(pAfterSingle).content === "none",
      gridLayout: !!pGrid && getComputedStyle(pGrid).display === "grid" && gridImgs.length === 2 &&
        gridImgs.every(img => img.getBoundingClientRect().height > 80 && parseFloat(getComputedStyle(img).borderTopWidth) === 1) &&
        Math.abs(gridImgs[0].getBoundingClientRect().top - gridImgs[1].getBoundingClientRect().top) < 2,
      noDividerGrid: beforeOf(pGrid).content === "none" && beforeOf(pAfterGrid).content === "none",
      figureNoIndent: getComputedStyle(fig).marginInlineStart === "0px" && /Kaiti|KaiTi|STKaiti/i.test(getComputedStyle(fig.querySelector("figcaption")).fontFamily) && beforeOf(fig.querySelector("figcaption")).content === "none",
      quote2px: parseFloat(getComputedStyle(bq).borderInlineStartWidth) === 2 && getComputedStyle(bq).backgroundImage === "none" &&
        beforeOf(bq).transform !== "none" && parseFloat(beforeOf(bq).borderTopWidth) === 1 &&
        afterOf(bq).transform !== "none" && parseFloat(afterOf(bq).borderTopWidth) === 1,
      nestedDiamonds: getComputedStyle(topUl).listStyleType === "none" &&
        parseFloat(getComputedStyle(topUl).borderInlineStartWidth) === 0 &&
        getComputedStyle(subUl).listStyleType === "none" &&
        parseFloat(getComputedStyle(subUl).borderInlineStartWidth) === 0 &&
        l1B?.transform !== "none" &&
        l2B?.transform !== "none" && parseFloat(l2B?.borderTopWidth || "0") === 1 &&
        l3B?.transform === "none" && parseFloat(l3B?.width || "0") >= 5.5 && parseFloat(l3B?.height || "0") === 1,
      orderedNative: !!fnOl && getComputedStyle(fnOl).listStyleType === "decimal" &&
        parseFloat(getComputedStyle(fnOl).borderInlineStartWidth) === 0 &&
        !!fnLi && beforeOf(fnLi).content === "none",
      taskHanging: getComputedStyle(taskLi).listStyleType === "none" && beforeOf(taskLi).display === "none" && parseFloat(getComputedStyle(taskInput).marginLeft) < -10,
      tableClean: getComputedStyle(table).borderCollapse === "collapse" &&
        parseFloat(getComputedStyle(table).borderTopWidth) === 1 &&
        parseFloat(getComputedStyle(table).borderBottomWidth) === 1 &&
        parseFloat(getComputedStyle(table).borderLeftWidth) === 0 &&
        parseFloat(getComputedStyle(th).borderLeftWidth) === 0 &&
        parseFloat(getComputedStyle(th).borderRightWidth) === 0 &&
        parseFloat(getComputedStyle(th).borderBottomWidth) === 1 &&
        !!lastTd && getComputedStyle(lastTd).borderBottomColor === getComputedStyle(th).borderBottomColor &&
        /left|start/.test(getComputedStyle(th).textAlign) &&
        getComputedStyle(tr).backgroundColor === "rgba(0, 0, 0, 0)" &&
        !!trEven && getComputedStyle(trEven).backgroundColor !== "rgba(0, 0, 0, 0)",
      hrDiamond: parseFloat(getComputedStyle(hr).height) === 1 && parseFloat(getComputedStyle(hr).borderTopWidth) === 0 &&
        getComputedStyle(hr).backgroundImage === "none" && getComputedStyle(hr).backgroundColor !== "rgba(0, 0, 0, 0)" &&
        !!hrBefore && hrBefore.transform !== "none" && parseFloat(hrBefore.borderTopWidth) === 1 &&
        !!hrAfter && hrAfter.transform !== "none" && parseFloat(hrAfter.borderTopWidth) === 1,
      preCorners: parseFloat(getComputedStyle(pre).borderTopWidth) === 1 &&
        parseFloat(getComputedStyle(pre).borderInlineStartWidth) === 1 &&
        getComputedStyle(pre).backgroundImage === "none" &&
        parseFloat(afterOf(pre).borderTopWidth) === 1 && parseFloat(afterOf(pre).borderRightWidth) === 1,
      code1px: parseFloat(getComputedStyle(code).borderTopWidth) === 1,
      del1px: getComputedStyle(del).textDecorationLine.includes("line-through") && getComputedStyle(del).textDecorationThickness === "1px",
      linkUnderline: getComputedStyle(link).textDecorationLine.includes("underline") && getComputedStyle(link).textDecorationThickness === "1px",
      kbd2px: parseFloat(getComputedStyle(kbd).borderBottomWidth) === 2,
      markTinted: getComputedStyle(mark).backgroundColor !== "rgb(255, 255, 0)",
      supZeroLeading: getComputedStyle(sup).lineHeight === "0px" && getComputedStyle(fnRef).textDecorationLine === "none",
      footnotes1px: parseFloat(getComputedStyle(footnotes).borderTopWidth) === 1 && getComputedStyle(footnotes).backgroundImage === "none",
    };
  });
  assert.ok(Object.values(check).every(Boolean), "Markdown/media check failed: " + JSON.stringify(check));
  await page.evaluate(() => FF.updateFanframePrefs({sharpCorners: true}));
  await settle(page);
  const height = await page.evaluate(() => Math.ceil(chat.getBoundingClientRect().height));
  await page.setViewportSize({width: 1080, height});
  await settle(page);
  const file = theme + "-markdown-media.png";
  await page.screenshot({path: join(shots, file), animations: "disabled"});
  console.log(file, 1080 * 2, height * 2, "dividers:left/center/right+media+md");
  await page.setViewportSize({width: 1080, height: 1140});
  await page.evaluate(content => {
    document.getElementById("ff-rich-tail")?.remove();
    renderMessage(content, false);
  }, article);
  await settle(page);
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
  await settle(page);
  assert.ok(await page.evaluate(()=>!!CSS.highlights.get("xhl-title")?.size));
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
  let result;
  for (let attempt = 1; attempt <= 3; attempt++) {
    if (attempt > 1) await new Promise(r => setTimeout(r, 400));
    result = await page.evaluate(async()=>{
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
    let reader, origPaint;
    prototype.sync=function(records){
      const start=performance.now();
      if(!reader){
        reader=this;
        origPaint=this.surface.paint;
        this.surface.paint=function(...args){
          const start=performance.now();
          try {return origPaint.apply(this,args);} finally {clocks.paint+=performance.now()-start;}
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
    if(reader && origPaint) reader.surface.paint=origPaint;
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
    if (result.fps >= 59) break;
    console.log(`${theme} benchmark attempt ${attempt} fps=${result.fps} (<59, retrying once after cooldown)`);
  }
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
        const rnStyle = (raw, base = {}) => {
          const merged = Array.isArray(raw) ? Object.assign({}, ...raw.filter(Boolean)) : (raw || {});
          const out = { ...base };
          for (const [k, v] of Object.entries(merged)) {
            if (v === undefined) continue;
            if (k === "paddingHorizontal") { out.paddingLeft = v; out.paddingRight = v; }
            else if (k === "paddingVertical") { out.paddingTop = v; out.paddingBottom = v; }
            else if (k === "marginHorizontal") { out.marginLeft = v; out.marginRight = v; }
            else if (k === "marginVertical") { out.marginTop = v; out.marginBottom = v; }
            else if (k === "lineHeight" && typeof v === "number") { out.lineHeight = v + "px"; }
            else { out[k] = v; }
          }
          if (out.borderWidth && !out.borderStyle) out.borderStyle = "solid";
          if (out.borderBottomWidth && !out.borderBottomStyle) out.borderBottomStyle = "solid";
          if (out.borderTopWidth && !out.borderTopStyle) out.borderTopStyle = "solid";
          return out;
        };
        export const Platform = { OS: "web" };
        export const View = ({ style, children }) => React.createElement("div", { style: rnStyle(style, { display: "flex", flexDirection: "column", boxSizing: "border-box" }) }, children);
        export const Text = ({ style, children }) => React.createElement("span", { style: rnStyle(style, { fontFamily: '"Microsoft YaHei UI","Microsoft YaHei",system-ui,sans-serif' }) }, children);
        export const Pressable = ({ style, onPress, disabled, children, accessibilityLabel }) => React.createElement("button", { type: "button", disabled, "aria-label": accessibilityLabel, onClick: onPress, style: rnStyle(style, { display: "flex", boxSizing: "border-box", cursor: disabled ? "default" : "pointer" }) }, children);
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
  page.setDefaultTimeout(4500);
  const errors = [];
  page.on("pageerror",e=>errors.push(String(e)));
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
      window.__hostJsx = use(321);
      window.__hostCreateRoot = use(96).createRoot;
    });
    await page.addScriptTag({content:settingsCode});
    await page.evaluate(()=>{
      window.__releaseWeb = FFS.installFanframeWeb();
      const root = window.__hostCreateRoot(document.getElementById("settings-root"));
      window.showSettings = (light,key = "initial") => {
        const base = (light ? FFS.FANFRAME_LIGHT_THEME : FFS.FANFRAME_DARK_THEME).colors;
        const c = {...base,surface0:base.background,surface1:base.raised,surface2:base.control,foregroundMuted:base.mutedForeground,accentForeground:"#ffffff",statusDanger:"#e06c75"};
        window.__settingsColors = c;
        document.documentElement.style.background = c.surface0;
        document.body.style.background = c.surface0;
        root.render(window.__hostReact.createElement(FFS.FanframeSettings,{key,theme:{colors:c},layout:{compact:false}}));
      };
      showSettings(false);
    });
    await settle(page);
    const section = page.locator('[data-section="正文阅读"]');
    const shot = name => section.screenshot({path:join(shots,name+".png"),animations:"disabled"});
    const click = name => section.getByRole("button",{name,exact:true}).click();
    const trial = section.locator(".ff-sigil");
    const sample = section.locator("article");
    const ink = () => sample.evaluate(el=>getComputedStyle(el).getPropertyValue("--xhl-n"));
    const help = section.locator("summary");
    const group = section.locator(".ff-tools .ff-choices button");
    const tracks = () => group.evaluateAll(bs=>bs.map(b=>[b.offsetLeft,b.offsetWidth]));
    assert.equal(await section.locator(".ff-wordmark svg").count(),1);
    assert.equal(await section.locator(".xhl-symbol[data-live]").count(),0);
    assert.equal(await trial.getAttribute("aria-checked"),"true");
    await sample.waitFor();
    assert.equal(await sample.getAttribute("data-xhl-rhythm"),"adaptive");
    assert.equal(await sample.getAttribute("data-xhl-levels"),"three");
    assert.equal(await sample.getAttribute("data-xhl-scale"),null);
    assert.equal(await section.getByLabel("色彩浓淡",{exact:true}).inputValue(),"1.35");
    assert.equal(await section.getByLabel("重置色彩浓淡").count(),0);
    await shot("00-factory");
    await trial.click();
    await settle(page);
    assert.equal(await page.evaluate(()=>FFS.readFanframePrefs().xhighlightTrial),false);
    await shot("01-closed");
    assert.equal(await section.locator(".ff-orbit,.ff-basics").count(),0);
    assert.doesNotMatch(await section.textContent(),/正文分层|仅助手回复/);
    assert.equal(await trial.locator(".ff-state").innerText(),"关闭");
    assert.equal(await sample.isVisible(),false);
    await trial.press("Space");
    await settle(page);
    assert.equal(await trial.locator(".ff-state").innerText(),"启用");
    const swatch = name => section.getByRole("radio",{name,exact:true});
    const background = () => sample.evaluate(el=>getComputedStyle(el).backgroundColor);
    const papers = [["auto","跟随主题"],["paper","柔雾纸白"],["parchment","暖羊皮纸"],["sage","浅灰松绿"],
      ["night","曜石夜墨"],["navy","深海蓝墨"],["oled","静谧纯黑"]];
    const verifyPapers = async () => {
      const host = await background();
      await click("深色");
      await swatch("柔雾纸白").hover();
      await settle(page);
      assert.equal(await background(),"rgb(243, 245, 248)");
      assert.equal(await page.evaluate(()=>FFS.readFanframePrefs().comfortBg),"auto");
      await page.mouse.move(0,0);
      assert.equal(await sample.getAttribute("data-xhl-theme"),"dark");
      for (const [id,name] of [...papers.slice(1),papers[0]]) {
        await swatch(name).click();
        await page.mouse.move(0,0);
        await settle(page);
        assert.equal(await page.evaluate(()=>FFS.readFanframePrefs().comfortBg),id);
        assert.ok(await swatch(name).isChecked());
        assert.equal(await section.getByRole("button",{name:"当前",exact:true}).getAttribute("aria-pressed"),"true");
        assert.equal(await page.locator("html").getAttribute("data-fanframe-bg"),id==="auto"?null:id);
        if (id === "auto") { assert.equal(await background(),host); continue; }
        const render = await sample.evaluate(el=>{
          const chat = document.createElement("div");
          chat.dataset.testid = "agent-chat-scroll";
          document.body.append(chat);
          const result = [el,chat].map(n=>[getComputedStyle(n).backgroundColor,getComputedStyle(n).color]);
          chat.remove();
          return result;
        });
        assert.deepEqual(render[0],render[1],id);
        assert.equal(await sample.getAttribute("data-xhl-theme"),await page.locator("html").getAttribute("data-fanframe-prose-mode"));
      }
    };
    await verifyPapers();
    await swatch("跟随主题").press("ArrowRight");
    assert.ok(await swatch("柔雾纸白").isChecked());
    await swatch("柔雾纸白").press("ArrowLeft");
    assert.ok(await swatch("跟随主题").isChecked());
    assert.equal(await page.locator('select[aria-label="阅读风格"]').inputValue(),"adaptive");
    await sample.waitFor();
    await settle(page);
    assert.equal(await sample.getAttribute("data-xhl-theme"),"dark");
    assert.ok(await page.evaluate(()=>[...CSS.highlights.get("xhl-number")].some(r=>document.querySelector(".ff-preview").contains(r.startContainer))));
    assert.equal(await section.locator("dl").isVisible(),false);
    const axes = await tracks();
    assert.ok(Math.max(...axes.map(a=>a[1]))-Math.min(...axes.map(a=>a[1]))<=1);
    await help.click();
    assert.equal(await section.locator("dl").isVisible(),true);
    assert.deepEqual(await tracks(),axes);
    await shot("03-help");
    await help.press("Enter");
    assert.equal(await section.locator("dl").isVisible(),false);
    await page.mouse.move(0,0);
    await page.keyboard.press("Tab");
    await shot("02-dark");
    await verifyReaderPreview({page,section,sample,click,settle,shots});
    await sample.locator(".ff-reader-text > p").first().click();
    assert.equal(await sample.getAttribute("data-xhl-pinned"),"");
    await sample.press("Escape");
    assert.equal(await sample.getAttribute("data-xhl-pinned"),null);
    await click("排版");
    assert.equal(await page.locator('select[aria-label="字体"]').inputValue(),"kaiti");
    assert.deepEqual(await page.locator('select[aria-label="字体"] option').evaluateAll(opts=>opts.map(o=>o.value)),["kaiti","sans","auto"]);
    assert.equal(await page.locator('select[aria-label="行距"]').inputValue(),"auto");
    for (const name of ["突出标题和引文","段落分隔线","突出段首提示","标出转折和条件","逐句聚光"]) {
      const control = section.getByRole("switch",{name});
      await control.click();
      assert.equal(await control.getAttribute("aria-checked"),"false");
      await control.press("Space");
    }
    await section.getByLabel("字体").selectOption("sans");
    assert.equal(await sample.getAttribute("data-xhl-voice"),"sans");
    await section.getByLabel("字体").selectOption("kaiti");
    await click("配色");
    const chromaRange = page.locator('input[type="range"][aria-label="色彩浓淡"]');
    const hueRange = page.locator('input[type="range"][aria-label="整体色调"]');
    const mirrorSwitch = page.locator('button[role="switch"][aria-label="互换冷暖"]');
    assert.equal(await chromaRange.inputValue(),"1.35");
    assert.equal(await hueRange.inputValue(),"0");
    assert.equal(await mirrorSwitch.getAttribute("aria-checked"),"false");
    const before = await ink();
    await chromaRange.scrollIntoViewIfNeeded();
    const box = await chromaRange.boundingBox();
    await page.mouse.move(box.x+box.width*.9, box.y+box.height/2);
    await page.mouse.down();
    await page.mouse.move(box.x+box.width*.2, box.y+box.height/2,{steps:6});
    await page.mouse.up();
    await settle(page);
    assert.notEqual(await ink(),before);
    await chromaRange.fill("0.6");
    assert.equal(await page.evaluate(()=>FFS.readFanframePrefs().xhighlightChromaScale),0.6);
    await hueRange.fill("0.5");
    assert.equal(await page.evaluate(()=>FFS.readFanframePrefs().xhighlightHueShift),0.5);
    await settle(page);
    const changed = await ink();
    assert.notEqual(changed,before);
    await mirrorSwitch.click();
    await settle(page);
    assert.notEqual(changed,await ink());
    await click("浅色");
    assert.equal(await sample.getAttribute("data-xhl-theme"),"light");
    assert.equal(await page.evaluate(()=>FFS.readFanframePrefs().comfortBg),"auto");
    await settle(page);
    assert.ok(await sample.evaluate(el => {
      const css = getComputedStyle(el);
      return css.getPropertyValue("--xhl-ink").trim() === "#282117" &&
        ["h3","a"].every(tag => Number(getComputedStyle(el.querySelector(tag)).color.match(/\d+/)[0]) < 150);
    }), "The preview must not inherit dark-host ink on light paper");
    await shot("04-tinted");
    await click("深色");
    assert.equal(await sample.getAttribute("data-xhl-theme"),"dark");
    await click("当前");
    await swatch("暖羊皮纸").click();
    assert.equal(await sample.getAttribute("data-xhl-theme"),"light");
    assert.equal(await sample.evaluate(el=>getComputedStyle(el).backgroundColor),"rgb(244, 239, 230)");
    await swatch("跟随主题").click();
    assert.equal(await page.evaluate(()=>FFS.readFanframePrefs().xhighlightHueMirror),true);
    await page.locator('button[aria-label="重置色彩浓淡"]').click();
    await page.locator('button[aria-label="重置整体色调"]').click();
    await mirrorSwitch.click();
    assert.equal(await page.evaluate(()=>FFS.readFanframePrefs().xhighlightChromaScale),1.35);
    await settle(page);
    assert.equal(await ink(),before);
    assert.equal(await page.evaluate(()=>FFS.readFanframePrefs().xhighlightHueShift),0);
    assert.equal(await page.evaluate(()=>FFS.readFanframePrefs().xhighlightHueMirror),false);
    for(const value of ["numbers","two-tone","adaptive-v2","hierarchy","adaptive"]){
      await section.getByLabel("阅读风格").selectOption(value);
      assert.equal(await page.evaluate(()=>FFS.readFanframePrefs().xhighlightPreset),value);
    }
    await click("数字");
    assert.equal(await page.locator('button[role="switch"][aria-label="数字颜色向外延伸"]').getAttribute("aria-checked"),"true");
    assert.equal(await page.locator('select[aria-label="向两侧延伸"]').inputValue(),"1.25");
    assert.equal(await page.locator('select[aria-label="邻字颜色浓淡"]').inputValue(),"1");
    await page.locator('select[aria-label="向两侧延伸"]').selectOption("1.75");
    assert.equal(await page.evaluate(()=>FFS.readFanframePrefs().xhighlightNumberBleedRadius),1.75);
    await page.locator('select[aria-label="邻字颜色浓淡"]').selectOption("0.8");
    assert.equal(await page.evaluate(()=>FFS.readFanframePrefs().xhighlightNumberBleedStrength),0.8);
    await shot("05-numbers");
    await page.locator('button[role="switch"][aria-label="数字颜色向外延伸"]').click();
    assert.equal(await page.evaluate(()=>FFS.readFanframePrefs().xhighlightNumberBleed),false);
    assert.equal(await page.locator('select[aria-label="向两侧延伸"]').isDisabled(),true);
    assert.equal(await page.locator('select[aria-label="邻字颜色浓淡"]').isDisabled(),true);
    await page.locator('button[role="switch"][aria-label="数字颜色向外延伸"]').click();
    await page.locator('select[aria-label="向两侧延伸"]').selectOption("1.25");
    await page.locator('select[aria-label="邻字颜色浓淡"]').selectOption("1");
    assert.equal(await page.evaluate(()=>FFS.readFanframePrefs().xhighlightNumberBleed),true);
    await page.evaluate(()=>showSettings(true));
    await click("排版");
    await settle(page);
    await verifyPapers();
    await swatch("深海蓝墨").click();
    await page.mouse.move(0,0);
    await shot("06-light");
    await swatch("跟随主题").click();
    assert.equal(await page.locator('button[role="switch"][aria-label="段落分隔线"]').getAttribute("aria-checked"),"true");
    await page.locator('button[role="switch"][aria-label="段落分隔线"]').click();
    assert.equal(await page.evaluate(()=>FFS.readFanframePrefs().xhighlightDividers),false);
    await page.locator('button[role="switch"][aria-label="段落分隔线"]').click();
    assert.equal(await page.evaluate(()=>FFS.readFanframePrefs().xhighlightDividers),true);
    await page.locator('select[aria-label="行距"]').selectOption("compact");
    assert.equal(await page.evaluate(()=>FFS.readFanframePrefs().xhighlightScale),"compact");
    await page.locator('select[aria-label="行距"]').selectOption("balanced");
    assert.equal(await page.evaluate(()=>FFS.readFanframePrefs().xhighlightScale),"balanced");
    await section.getByLabel("行距").selectOption("auto");
    for (const width of [760, 920, 1280]) {
      await page.setViewportSize({width,height:1080});
      await settle(page);
      const overflow = await page.evaluate(()=>document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.equal(overflow,0,"Unexpected horizontal overflow at "+width+"px");
    }
    await page.setViewportSize({width:920,height:1080});
    await settle(page);
    const noOutlines = await page.evaluate(()=>{
      for (const el of document.querySelectorAll('[data-section^="正文阅读"] :is(button,select,input)')) {
        el.focus();
        const cs = getComputedStyle(el);
        if (cs.outlineStyle !== "none" && cs.outlineWidth !== "0px") return false;
      }
      document.activeElement?.blur?.();
      return true;
    });
    assert.equal(noOutlines,true);
    await click("配色");
    for(const width of [390,532,536,702,708,1280]) {
      await page.setViewportSize({width,height:1100});
      await settle(page);
      assert.ok(await section.evaluate(el=>el.scrollWidth<=el.clientWidth+1),"Panel overflow "+width);
      if(width===390) await shot("07-narrow");
    }
    await page.evaluate(()=>showSettings(false));
    await page.setViewportSize({width:390,height:1160});
    await swatch("柔雾纸白").click();
    await page.mouse.move(0,0);
    await settle(page);
    await shot("09-paper-narrow");
    await page.setViewportSize({width:920,height:1080});
    await shot("10-paper");
    await section.getByLabel("阅读风格").click();
    await page.waitForTimeout(200);
    await page.screenshot({path:join(shots,"11-picker.png"),animations:"disabled"});
    await page.keyboard.press("Escape");
    await swatch("跟随主题").click();
    await page.emulateMedia({reducedMotion:"no-preference"});
    await section.evaluate(el => {
      window.readerTransitions = [];
      el.addEventListener("transitionrun",e=>window.readerTransitions.push(e.propertyName));
      el.addEventListener("animationstart",e=>window.readerTransitions.push(e.animationName));
    });
    await trial.click();
    await page.waitForTimeout(60);
    await trial.click();
    await page.waitForTimeout(260);
    assert.equal(await sample.isVisible(),true);
    await click("数字");
    await help.click();
    await page.waitForTimeout(250);
    await help.click();
    await click("配色");
    await swatch("柔雾纸白").hover();
    await page.waitForTimeout(210);
    assert.equal(await background(),"rgb(243, 245, 248)");
    await chromaRange.hover();
    await page.waitForTimeout(220);
    const motion = await page.evaluate(()=>[...new Set(readerTransitions)]);
    console.log("Reading panel motion",motion);
    for(const prop of ["transform","background-color","grid-template-rows","ff-reveal"]) assert.ok(motion.includes(prop),prop);
    await trial.click();
    await page.waitForTimeout(260);
    assert.equal(await sample.count(),0);
    await trial.click();
    await page.waitForTimeout(260);
    assert.equal(await sample.getAttribute("data-xhl-theme"),"dark");
    await page.mouse.move(0, 0);
    await trial.scrollIntoViewIfNeeded();
    await page.waitForSelector(".xhl-symbol[data-live]");
    const letters = trial.locator('[id$="-litGroup"] > *');
    await letters.nth(9).waitFor({state:"attached"});
    assert.equal(await letters.count(),10);
    assert.ok(await page.evaluate(()=>[...document.fonts].some(f=>f.family==="Almendra" && f.status==="loaded")));
    await page.waitForFunction(()=>Number(document.querySelector(".xhl-prism").getAttribute("opacity"))===0);
    const beforeBreath = await letters.evaluateAll(nodes=>nodes.map(n=>n.getAttribute("opacity")));
    await page.waitForFunction(previous=>[...document.querySelectorAll('.ff-wordmark [id$="-litGroup"] > *')]
      .some((node,i)=>node.getAttribute("opacity")!==previous[i]),beforeBreath);
    const sparks = () => page.waitForFunction(()=>{
      const canvas = document.querySelector(".ff-wordmark canvas");
      return canvas.getContext("2d").getImageData(0,0,canvas.width,canvas.height).data.some(n=>n>0);
    },null,{polling:100});
    await sparks();
    await trial.screenshot({path:join(shots,"08-breath.png")});
    await section.locator(".ff-wordmark").hover();
    await page.waitForFunction(()=>Number(document.querySelector(".xhl-prism").getAttribute("opacity"))>.5);
    const offset = () => trial.locator('[id$="-prismGrad"]').getAttribute("gradientTransform");
    const firstOffset = await offset();
    await page.waitForTimeout(250);
    assert.notEqual(await offset(),firstOffset);
    await sparks();
    await trial.screenshot({path:join(shots,"08-hover.png")});
    await section.screenshot({path:join(shots,"08-prism.png")});
    await page.emulateMedia({reducedMotion:"reduce"});
    await settle(page);
    assert.equal(await section.locator(".xhl-symbol[data-live]").count(),0);
    await section.getByLabel("阅读风格").selectOption("hierarchy");
    await chromaRange.fill("1");
    await trial.press("Space");
    await settle(page);
    assert.equal(await sample.isVisible(),false);
    assert.equal(await sample.count(),0);
    await page.evaluate(() => {
      FFS.updateFanframePrefs({proseLayering:false});
      window.__releaseWeb();
      window.__releaseWeb = FFS.installFanframeWeb();
      showSettings(false,"reopened");
    });
    await settle(page);
    assert.equal(await trial.getAttribute("aria-checked"),"false");
    await trial.click();
    assert.equal(await sample.isVisible(),true);
    assert.equal(await page.evaluate(()=>FFS.readFanframePrefs().proseLayering),false);
    assert.equal(await chromaRange.inputValue(),"1");
    assert.equal(await section.getByLabel("阅读风格").inputValue(),"hierarchy");
    await trial.click();
    assert.equal(await page.evaluate(()=>FFS.readFanframePrefs().xhighlightTrial),false);
    assert.deepEqual(errors,[]);
    console.log("Verified logo, keyboard, help, live preview, colors, controls, storage, responsive layout");
    await page.evaluate(()=>window.__releaseWeb());
  } finally {
    await page.close();
  }
}

async function captureComfortBackgrounds(browser, afterBundle) {
  const cases = [
    { id: "paper",     hostTheme: "light", title: "柔雾纸白 · #F3F5F8（浅色宿主）" },
    { id: "parchment", hostTheme: "dark",  title: "暖纸羊皮 · #F4EFE6（深色宿主跨主题）" },
    { id: "sage",      hostTheme: "dark",  title: "浅灰松绿 · #E7EFE9（深色宿主跨主题）" },
    { id: "night",     hostTheme: "dark",  title: "曜石夜墨 · #211F1D（深色宿主）" },
    { id: "navy",      hostTheme: "light", title: "深海蓝墨 · #171E26（浅色宿主跨主题）" },
    { id: "oled",      hostTheme: "light", title: "静谧纯黑 · #000000（浅色宿主跨主题）" },
  ];
  const sample = [
    "## 夜班阅读底色与三阶循环分段亮度",
    "暮色沉入机房走廊尽头，慢慢带走白天最后的喧嚣。桌上的巡检记录按月份整齐排在值班台灯下，纸页边角已经随着梅雨季的潮气微微卷起。翻到《沿线小站志》第 12 章时，窗外的路灯亮了起来。",
    "第二自然段承接上文循环相位回到首档清亮主墨，相邻大块段落之间既有左起轴渐隐细线分隔，也有清晰的明暗交替节拍。",
    "第三自然段退入第二档温润中墨，在收束前核对 `12 ms` 采样窗口与[巡检清单](https://example.org/check)并保持清晰可读。",
    "第四自然段沉入第三档柔和次级墨色，读完自动衔接下一轮首档主墨，长篇多段回复不再连成灰白一片。",
    "> 值班附记：引文块保持 2px 左线与楷体点缀，深浅宿主主题下均可直接切换六套护眼底色。",
    "~~~ts\nconst comfort = { preset: \"eye-care\", levels: 3 };\n~~~",
  ].join("\n\n");

  const panels = [];
  for (const item of cases) {
    const { page, errors } = await open(browser, afterBundle, item.hostTheme, false);
    try {
      await page.evaluate(({ id, md }) => {
        FF.updateFanframePrefs({ comfortBg: id, xhighlightTrial: true });
        renderMessage(md, false);
      }, { id: item.id, md: sample });
      await settle(page);

      const audit = await page.evaluate((id) => {
        const spec = FF.FANFRAME_COMFORT_BG_SPECS[id];
        const cv = document.createElement("canvas");
        cv.width = 1;
        cv.height = 1;
        const ctx = cv.getContext("2d", { willReadFrequently: true });
        const toSrgb = computedColor => {
          ctx.clearRect(0, 0, 1, 1);
          ctx.fillStyle = "#000000";
          ctx.fillStyle = computedColor;
          ctx.fillRect(0, 0, 1, 1);
          const d = ctx.getImageData(0, 0, 1, 1).data;
          return [d[0], d[1], d[2]];
        };
        const lin = c => {
          const v = c / 255;
          return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        };
        const lum = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
        const ratio = (a, b) => {
          const l1 = lum(a), l2 = lum(b);
          return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
        };
        const probeColor = cssColor => {
          const el = document.createElement("span");
          el.style.color = cssColor;
          chat.append(el);
          const rgb = toSrgb(getComputedStyle(el).color);
          el.remove();
          return rgb;
        };
        const bgRgb = toSrgb(getComputedStyle(chat).backgroundColor);
        const t1Rgb = probeColor("var(--ff-prose-ink)");
        const t2Rgb = probeColor("var(--ff-tier-mid)");
        const t3Rgb = probeColor("var(--ff-tier-soft)");
        const c1 = ratio(t1Rgb, bgRgb);
        const c2 = ratio(t2Rgb, bgRgb);
        const c3 = ratio(t3Rgb, bgRgb);
        const expectedBg = probeColor(spec.bg);
        return {
          hostMode: document.documentElement.getAttribute("data-fanframe-mode"),
          proseMode: document.documentElement.getAttribute("data-fanframe-prose-mode"),
          xhlTheme: chat.getAttribute("data-xhl-theme"),
          expectedPolarity: spec.polarity,
          bgMatch: bgRgb.every((v, idx) => Math.abs(v - expectedBg[idx]) <= 1),
          hasMid: (CSS.highlights.get("paseo-fanframe-cycle-mid")?.size ?? 0) >= 2,
          hasSoft: (CSS.highlights.get("paseo-fanframe-cycle-soft")?.size ?? 0) >= 2,
          c1: Math.round(c1 * 100) / 100,
          c2: Math.round(c2 * 100) / 100,
          c3: Math.round(c3 * 100) / 100,
        };
      }, item.id);

      assert.equal(audit.hostMode, item.hostTheme);
      assert.equal(audit.proseMode, audit.expectedPolarity);
      assert.equal(audit.xhlTheme, audit.expectedPolarity);
      assert.equal(audit.bgMatch, true, `Background mismatch for ${item.id}: ${JSON.stringify(audit)}`);
      assert.equal(audit.hasMid && audit.hasSoft, true, `Missing cycle tiers on ${item.id}: ${JSON.stringify(audit)}`);
      assert.ok(
        audit.c1 > audit.c2 * 1.15 && audit.c2 > audit.c3 * 1.15 && audit.c3 >= 4.5,
        `Insufficient 3-tier contrast separation on ${item.id}: ${JSON.stringify(audit)}`,
      );

      const height = await page.evaluate(() => Math.ceil(chat.getBoundingClientRect().height));
      await page.setViewportSize({ width: 920, height });
      await settle(page);
      if (item.id === "parchment" || item.id === "navy") {
        const singleFile = `bg-${item.id}.png`;
        await page.screenshot({ path: join(shots, singleFile), animations: "disabled" });
        console.log(singleFile, 920 * 2, height * 2, `${audit.c1}/${audit.c2}/${audit.c3}:1`);
      }
      const buf = await page.screenshot({ type: "png", animations: "disabled" });
      panels.push({ ...item, dataUri: "data:image/png;base64," + buf.toString("base64"), audit });
      await page.evaluate(() => { disposeMessage(); uninstall(); });
      assert.deepEqual(errors, []);
    } finally {
      await page.close();
    }
  }

  const plate = await browser.newPage({
    offline: true,
    viewport: { width: 1620, height: 1120 },
    deviceScaleFactor: 2,
    reducedMotion: "reduce",
  });
  try {
    const cardsHtml = panels
      .map(
        p => `<div class="card">
          <div class="bar"><span>${p.title}</span><span>三阶对比 ${p.audit.c1} → ${p.audit.c2} → ${p.audit.c3} : 1</span></div>
          <img src="${p.dataUri}" alt="${p.id}" />
        </div>`,
      )
      .join("");
    await plate.route("**/*", route =>
      route.request().url() === entry
        ? route.fulfill({
            contentType: "text/html",
            body: `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>
              *{box-sizing:border-box;border-radius:0}
              body{margin:0;padding:22px;background:#16181c;color:#d6ccbc;font-family:"Microsoft YaHei UI","Microsoft YaHei",system-ui,sans-serif}
              .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}
              .card{border:1px solid rgba(214,204,188,0.2);background:#1c1e23;display:flex;flex-direction:column}
              .bar{display:flex;justify-content:space-between;align-items:center;padding:8px 12px;font-size:12px;border-bottom:1px solid rgba(214,204,188,0.16);color:#cfc6b6}
              .card img{display:block;width:100%;height:auto}
            </style></head><body><div class="grid" id="plate">${cardsHtml}</div></body></html>`,
          })
        : route.abort(),
    );
    await plate.goto(entry);
    await plate.evaluate(async () => {
      await Promise.all([...document.images].map(img => img.decode().catch(() => {})));
    });
    const plateH = await plate.evaluate(() => Math.ceil(document.body.getBoundingClientRect().height));
    await plate.setViewportSize({ width: 1620, height: plateH });
    await plate.screenshot({ path: join(shots, "comfort-backgrounds-grid.png"), animations: "disabled" });
    console.log("comfort-backgrounds-grid.png", 1620 * 2, plateH * 2, panels.map(p => `${p.id}:${p.audit.c1}/${p.audit.c2}/${p.audit.c3}`).join(" "));
  } finally {
    await plate.close();
  }
}

const longReplyMarkdown = [
  "# 长对话回复的阅读节奏与版面秩序重构方案",
  "在真实的多轮对话里，单次长回复动辄超过 1,200 字且混合了多段说明、小标题、嵌套清单、数据表与代码片段。如果不对连续段落建立清晰的空间留白与统一左起轴，整屏文字在背光下就会塌成一片均质的灰墙，扫读定位与回头核对的成本都会成倍上升。",
  "我们先把问题拆回到最常见的日常场景：昨晚 23:40 起的 18 分钟窗口里，边缘节点把 P99 延迟从 48 ms 拉高到 310 ms，其中 64% 的超时集中在单次重试间隔不足 500 ms 的热路径上；把退避基准放宽到 1.5 s 后，错误率在 3 分钟内从 4.2% 回落到 0.08%。",
  "很多人会误以为把段落硬拆成一行一句话或者堆满花哨标签就能缓解，但那样反而会切断完整论述的呼吸感。真正有效的做法是在不改动任何原文字符、不插入多余包装节点、也不引入伪造编号的前提下，靠舒展留白、纯色 1px 夜庭菱钻纹样线与等亮度 OKLCH 数字染色晕散，把密不透风的字墙收拾成有章法的阅读块。",
  "核心原则：先把每句话的主干稳定在最清楚的一档，再让括号补充（例如「最多重试 3 次，不触发写锁」）与次要从句自然退后半步。首先，每个句号与分号落下后立刻重锚回正文主色，数字周边的 1.25em 邻字柔和承接暖琥珀色相而锁死原本亮度 L；同时配合跨段落三阶循环亮度，让连片长文一眼拉开前后纵深。",
  "其次，连续段落之间用舒展留白配一条跟随对齐轴的纯色 1px 菱钻纹样短线拉开层次，不渐变也不抢戏；最后，仅引文块保留 2px 左脊柱与双端空心菱钻，其余标题、正文、列表与表格严守同一条左起轴。换言之，就算只花 5 秒钟纵向扫一眼，也能迅速抓住全文骨架与关键数字。",
  "## 夜庭菱钻纹样与等亮度数字晕散策略",
  "观察真实对话里最容易显得杂乱的两处细节，一处是到处乱竖的普通灰线，另一处则是纯硬切的数字色块与周边正文割裂。本轮把线条收拢到克制、统一且有辨识度的 1px 纯实体系，并正式集成零 DOM 等亮度数字染色晕散：",
  [
    "- **夜庭菱钻纹样线**：H1 底线与水平线两端镶 `1px` 空心菱钻，H2 底线起端落一枚 `1px` 空心菱钻（标题文字对齐左轴不偏挪），相邻正文段间为跟随对齐轴的纯色 `1px` 菱钻纹样短线。",
    "  - 左对齐默认菱钻锚定左起轴，居中文本菱钻居中对称，右对齐与 RTL 镜像靠右。",
    "    - 无序列表一级实心菱钻直接贴齐左轴、二级空心菱钻、三级短实线，不多画多余左竖线。",
    "- **等亮度 OKLCH 数字晕散**：屏幕每隔 20 秒刷新一次、可用率保持 99.95% 且等待 120 ms 时，数字两侧默认 1.25em 邻字按距离柔和过渡色相与彩度，但严格锁死各档原有亮度 L；自动跳过括注（最多 3 次）、书名《夜行》、引语“已到站”、领起路标、行内代码与链接。",
    "- [x] 已核验 `getSelection().toString()` 与原生复制逐码元一致，所有伪元素均为空内容纯几何绘制。",
    "- [ ] 复核跨多轮对话切换与六套护眼底色下的菱钻纹样与数字晕散一致性。",
  ].join("\n"),
  "> 排版备忘：值班日志要求每隔 15 秒复核一次，超过 30 秒立即切备。当你核对「峰值延迟 ≤ 45 ms」「连续 3 次探针失败」等硬指标时，清晰留白、左轴秩序与柔和数字晕散让你少漏一行；当你沉浸通读时，它又安静退回版面边缘。",
  "## 接入步骤与最小配置示例",
  "### 挂载与运行时参数",
  "保持原有挂载接口零破坏性变更，开启「试用 xHighLight」即可在宿主正文内直接获得夜庭菱钻纹样、等亮度数字晕散（默认开启、半径 1.25em、强度 100%）与留白节奏；如需古典批注质感，默认保留 `voice: \"kaiti\"`（仅点缀引文与图注，正文与标题始终黑体打底）。",
  [
    "1. 确定正文容器节点（避免包裹工具栏或输入框），按需通过 `exclude` 排除宿主挂件与富媒体卡片。",
    "2. 挂载时选用 `preset: \"hierarchy\"`、`scale: \"balanced\"` 与默认 `numberBleed: { enabled: true, radius: 1.25, strength: 1 }`。",
    "3. 流式回复场景传入真实滚动容器 `scroller`，回看或拖选文字时自动暂停跟尾，回底后恢复。",
  ].join("\n"),
  "#### 推荐初始化代码",
  "~~~ts\nimport { mount } from \"./vendor/xhighlight\";\n\nconst reader = mount(scrollContainer, {\n  preset: \"hierarchy\",\n  scale: \"balanced\",\n  voice: \"kaiti\",\n  numberBleed: { enabled: true, radius: 1.25, strength: 1 },\n  comfort: { type: true, hierarchy: true, dividers: true, lamp: true, groups: false },\n});\n~~~",
  "---",
  "## 关键指标与兼容性核对",
  "下表汇总了本次视觉秩序与数字晕散升级后的核心约束核查结果，所有数值均按 `tabular-nums` 等宽对齐，表格线条统一 `1px` 纯实线：",
  [
    "| 核对维度 | 实现机制 | 边界保障 |",
    "| --- | --- | --- |",
    "| 数字染色晕散 | 16 通道相对 OKLCH 锁 L | 默认 1.25em / 100%，绕开括注/书名/引语/代码/链接 |",
    "| 线条与纹样 | 统一 1px 纯实色 + 夜庭菱钻 | 零渐变、零伪编号、仅引文带 2px 左竖线 |",
    "| 流式性能 | 增量扫描 + 视口裁剪 | 50,000 字 200 批维持 60 FPS |",
  ].join("\n"),
  "总结来看，这次升级把夜庭菱钻纹样线、左轴秩序与等亮度数字晕散收敛进同一套零 DOM 视觉语言，详见[阅读试点说明](https://example.org/reader-trial)。",
  "即使整条 AI 回复里包含大段连续说明、密集性能数字、嵌套列表、引文、代码与三线表，每一层信息也都能清爽立住，彻底摆脱「一大片乌泱泱」的拥挤感。",
].join("\n\n");

async function captureLongReplyCompare(browser, prevBundle, afterBundle) {
  for (const theme of ["dark", "light"]) {
    const prevCtx = await open(browser, prevBundle, theme, false);
    const afterCtx = await open(browser, afterBundle, theme, false);
    try {
      const snaps = [];
      for (const [idx, ctx] of [prevCtx, afterCtx].entries()) {
        await ctx.page.setViewportSize({ width: 720, height: 1200 });
        await ctx.page.evaluate(md => {
          chat.style.padding = "28px 34px 36px";
          renderMessage(md, false);
        }, longReplyMarkdown);
        await settle(ctx.page);
        const info = await ctx.page.evaluate((isAfter) => {
          const host = reply.querySelector(".enrm-text");
          const h1 = host.querySelector("h1");
          const h2 = host.querySelector("h2");
          const h3 = host.querySelector("h3");
          const h4 = host.querySelector("h4");
          const lead = host.querySelector("h1 + p");
          const p2 = host.querySelector("h1 + p + p");
          const bq = host.querySelector("blockquote");
          const pre = host.querySelector('[data-paseo-markdown-tag="pre"]');
          const hr = host.querySelector("hr");
          const table = host.querySelector("table");
          const ol = host.querySelector("ol");
          const olLi = host.querySelector("ol > li");
          const ul = host.querySelector("ul");
          const subUl = host.querySelector("ul ul");
          const signature = [...reply.querySelectorAll('[data-paseo-markdown-tag="pre"] span')].map(n => [n.textContent, getComputedStyle(n).color]);
          const axisTargets = [h1, lead, p2, h2, h3, h4, ul, ol, bq, pre, hr, table].filter(Boolean);
          const lefts = axisTargets.map(el => Math.round(el.getBoundingClientRect().left * 10) / 10);
          const axisSpread = lefts.length ? Math.max(...lefts) - Math.min(...lefts) : 999;
          const noGradientTargets = [h1, h2, h3, h4, lead, bq, pre, hr].filter(Boolean);
          const maskOf = cs => cs.maskImage || cs.webkitMaskImage || "";
          const bleedRanges = [...CSS.highlights]
            .filter(([name, ch]) => name.startsWith("xhl-nb-") && ch.size)
            .flatMap(([, ch]) => [...ch]);
          const bleedProtected = bleedRanges.filter(r =>
            r.startContainer.parentElement.closest('a,button,code,pre,[data-paseo-markdown-tag],iframe'),
          ).length;
          const checks = isAfter ? {
            sharedLeftAxis: axisTargets.length === 12 && axisSpread <= 0.5,
            noGradients: noGradientTargets.every(el => getComputedStyle(el).backgroundImage === "none") &&
              getComputedStyle(p2, "::before").backgroundImage === "none",
            noSyntheticText: [
              getComputedStyle(h1, "::before").content,
              getComputedStyle(h1, "::after").content,
              getComputedStyle(h2, "::before").content,
              getComputedStyle(h3, "::before").content,
              getComputedStyle(p2, "::before").content,
              getComputedStyle(olLi, "::before").content,
            ].every(c => c === "none" || c === '""'),
            h1DualDiamonds: !!h1 && getComputedStyle(h1, "::before").transform !== "none" && getComputedStyle(h1, "::after").transform !== "none",
            h2BaselineDiamond: !!h2 && getComputedStyle(h2, "::before").position === "absolute" && getComputedStyle(h2, "::before").transform !== "none" && parseFloat(getComputedStyle(h2, "::before").borderTopWidth) === 1,
            h3Clean: !!h3 && getComputedStyle(h3, "::before").content === "none",
            leftRailQuoteOnly: [lead, ul, subUl, ol].every(el => !!el && parseFloat(getComputedStyle(el).borderInlineStartWidth) === 0) &&
              !!bq && parseFloat(getComputedStyle(bq).borderInlineStartWidth) === 2 &&
              getComputedStyle(bq, "::before").transform !== "none" && getComputedStyle(bq, "::after").transform !== "none",
            diamondDivider: !!p2 && getComputedStyle(p2, "::before").height === "9px" && maskOf(getComputedStyle(p2, "::before")).includes("data:image/svg+xml"),
            pre1pxCorner: !!pre && parseFloat(getComputedStyle(pre).borderTopWidth) === 1 && parseFloat(getComputedStyle(pre).borderInlineStartWidth) === 1 &&
              parseFloat(getComputedStyle(pre, "::after").borderTopWidth) === 1 && parseFloat(getComputedStyle(pre, "::after").borderRightWidth) === 1,
            hrDualDiamonds: !!hr && parseFloat(getComputedStyle(hr).height) === 1 && getComputedStyle(hr).backgroundColor !== "rgba(0, 0, 0, 0)" &&
              getComputedStyle(hr, "::before").transform !== "none" && getComputedStyle(hr, "::after").transform !== "none",
            table1pxThreeLine: !!table && parseFloat(getComputedStyle(table).borderTopWidth) === 1 && parseFloat(getComputedStyle(table).borderBottomWidth) === 1 &&
              getComputedStyle(table.querySelector("tbody tr:last-child td")).borderBottomColor === getComputedStyle(table.querySelector("thead th")).borderBottomColor,
            olNative: !!ol && getComputedStyle(ol).listStyleType === "decimal",
            bleedActive: bleedRanges.length >= 12 && bleedProtected === 0,
          } : null;
          return {
            height: Math.ceil(chat.getBoundingClientRect().height),
            text: reply.textContent,
            signature,
            checks,
            axisSpread,
            bleedCount: bleedRanges.length,
          };
        }, idx === 1);
        if (idx === 1) {
          assert.ok(Object.values(info.checks).every(Boolean), `Long-reply ${theme} check failed: ${JSON.stringify(info.checks)} spread=${info.axisSpread} bleed=${info.bleedCount}`);
        }
        snaps.push({ ctx, info });
      }
      assert.equal(snaps[0].info.text, snaps[1].info.text);
      assert.deepEqual(snaps[0].info.signature, snaps[1].info.signature);
      const height = Math.max(snaps[0].info.height, snaps[1].info.height);
      const uris = [];
      for (const s of snaps) {
        await s.ctx.page.setViewportSize({ width: 720, height });
        await settle(s.ctx.page);
        const buf = await s.ctx.page.screenshot({ type: "png", animations: "disabled" });
        uris.push("data:image/png;base64," + buf.toString("base64"));
      }
      const plate = await browser.newPage({
        offline: true,
        viewport: { width: 1484, height: height + 86 },
        deviceScaleFactor: 2,
        colorScheme: theme,
        reducedMotion: "reduce",
      });
      try {
        const dark = theme === "dark";
        const bg = dark ? "#16181c" : "#eceef2";
        const cardBg = dark ? "#1c1e23" : "#f7f8fa";
        const ink = dark ? "#d6ccbc" : "#1e222a";
        const muted = dark ? "#9c9993" : "#5c6472";
        const border = dark ? "rgba(214,204,188,0.2)" : "rgba(30,34,42,0.16)";
        const accent = dark ? "#c9b38a" : "#7a5826";
        await plate.route("**/*", route =>
          route.request().url() === entry
            ? route.fulfill({
                contentType: "text/html",
                body: `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>
                  *{box-sizing:border-box;border-radius:0}
                  body{margin:0;padding:18px;background:${bg};color:${ink};font-family:"Microsoft YaHei UI","Microsoft YaHei",system-ui,sans-serif}
                  .grid{display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:start}
                  .col{border:1px solid ${border};background:${cardBg};display:flex;flex-direction:column}
                  .bar{display:flex;justify-content:space-between;align-items:center;padding:9px 14px;border-bottom:1px solid ${border};font-size:12px}
                  .bar strong{font-weight:600;color:${ink}}
                  .bar.after strong{color:${accent}}
                  .bar span{color:${muted};font-size:11px}
                  .col img{display:block;width:100%;height:auto}
                </style></head><body><div class="grid">
                  <div class="col"><div class="bar"><strong>${dark ? "深色" : "浅色"} · 改前（FanFrame ${prevSync} / xHighLight b873913）</strong><span>旧版配色 · 渐隐短线 · 原生列表圆点 · 无数字晕散</span></div><img src="${uris[0]}" alt="before"/></div>
                  <div class="col"><div class="bar after"><strong>${dark ? "深色" : "浅色"} · 改后（FanFrame + xHighLight 997491e · 方案 E）</strong><span>方案 E 配色（数字绿 / 代码链接蓝 / 标题紫青 / 括注金黄）· 等亮度晕散 · 夜庭菱钻</span></div><img src="${uris[1]}" alt="after"/></div>
                </div></body></html>`,
              })
            : route.abort(),
        );
        await plate.goto(entry);
        await plate.evaluate(async () => {
          await Promise.all([...document.images].map(img => img.decode().catch(() => {})));
        });
        const plateH = await plate.evaluate(() => Math.ceil(document.body.getBoundingClientRect().height));
        await plate.setViewportSize({ width: 1484, height: plateH });
        const file = `${theme}-long-reply-compare.png`;
        await plate.screenshot({ path: join(shots, file), animations: "disabled" });
        console.log(file, 1484 * 2, plateH * 2, `prev:${prevSync} vs after:997491e axisSpread:${snaps[1].info.axisSpread}px bleedRanges:${snaps[1].info.bleedCount}`);
      } finally {
        await plate.close();
      }
      assert.deepEqual(prevCtx.errors, []);
      assert.deepEqual(afterCtx.errors, []);
    } finally {
      await prevCtx.page.evaluate(() => { disposeMessage(); uninstall(); }).catch(() => {});
      await afterCtx.page.evaluate(() => { disposeMessage(); uninstall(); }).catch(() => {});
      await prevCtx.page.close();
      await afterCtx.page.close();
    }
  }
}

const numberBleedCloseupMd = [
  "屏幕每隔 20 秒刷新一次，可用率保持 99.95% 且重试不超过 3 次，随后在慢路径里回退等待 120 ms，并在边缘补充记录 42 次心跳确认。",
  "语义边界：跳过括注（最多 3 次）、书名《夜行》“已到站”、链接[超时 200 ms](https://example.org/timeout) 与 `99 ms`，仅晕染普通邻字。",
  "> 引文亮度保持：值班日志要求每隔 15 秒复核一次，超过 30 秒立即切备。",
  "## 网关超时与重试策略",
  "结论先行：先重试（最多 3 次），再等 20 秒；仍失败就直接切读日志，不要把上游雪崩拖进主线程。",
  "昨晚 23:40 起的 18 分钟窗口里，边缘节点把 P99 延迟从 48 ms 拉高到 310 ms，其中 64% 的超时集中在单次重试间隔不足 500 ms 的热路径上；把退避基准放宽到 1.5 s 后，错误率在 3 分钟内从 4.2% 回落到 0.08%。",
  [
    "- 热路径读请求：超时阈值 120 ms，最多重试 2 次，两次之间抖动退避 80 ms。",
    "- 写链路幂等任务：保留 30 秒租约，超过 5 次失败自动转入死信队列待人工复核。",
  ].join("\n"),
].join("\n\n");

async function captureNumberBleedCloseup(browser, afterBundle) {
  for (const theme of ["dark", "light"]) {
    const offCtx = await open(browser, afterBundle, theme, false);
    const onCtx = await open(browser, afterBundle, theme, false);
    try {
      const snaps = [];
      for (const [idx, ctx] of [offCtx, onCtx].entries()) {
        const enabled = idx === 1;
        await ctx.page.setViewportSize({ width: 700, height: 1000 });
        await ctx.page.evaluate(({ md, enabled }) => {
          chat.style.padding = "24px 30px 28px";
          FF.updateFanframePrefs({
            xhighlightTrial: true,
            xhighlightNumberBleed: enabled,
            xhighlightNumberBleedRadius: 1.25,
            xhighlightNumberBleedStrength: 1,
          });
          renderMessage(md, false);
          // Magnify the top 3 blocks (prose + semantic boundary + blockquote) to 21px for close-up inspection.
          const host = reply.querySelector(".enrm-text");
          for (const el of [...host.children].slice(0, 3)) {
            if (el.tagName === "P") el.style.fontSize = "21px";
            if (el.tagName === "BLOCKQUOTE") {
              el.style.setProperty("--ff-xhl-base", "21px");
              el.style.fontSize = "21px";
            }
          }
        }, { md: numberBleedCloseupMd, enabled });
        await settle(ctx.page);
        const info = await ctx.page.evaluate(() => {
          const nb = [...CSS.highlights].filter(([n, ch]) => n.startsWith("xhl-nb-") && ch.size);
          const nbRanges = nb.flatMap(([, ch]) => [...ch]);
          const nbProtected = nbRanges.filter(r =>
            r.startContainer.parentElement.closest('a,button,code,pre,[data-paseo-markdown-tag],iframe'),
          ).length;
          const nbQuoteCount = nb.filter(([n]) => n.startsWith("xhl-nb-q")).reduce((s, [, ch]) => s + ch.size, 0);
          const signature = [...reply.querySelectorAll('a,code')].map(n => [n.textContent, getComputedStyle(n).color]);
          return {
            height: Math.ceil(chat.getBoundingClientRect().height),
            text: reply.textContent,
            signature,
            nbTotal: nbRanges.length,
            nbProtected,
            nbQuoteCount,
            nbChannels: nb.map(([n]) => n),
          };
        });
        if (!enabled) {
          assert.equal(info.nbTotal, 0, "Expected zero numberBleed ranges when disabled: " + JSON.stringify(info));
        } else {
          assert.ok(info.nbTotal >= 18, "Expected rich numberBleed ranges when enabled: " + JSON.stringify(info));
          assert.equal(info.nbProtected, 0, "numberBleed leaked into protected nodes");
          assert.ok(info.nbQuoteCount >= 2, "Expected quote-slot numberBleed ranges: " + JSON.stringify(info));
        }
        snaps.push({ ctx, info });
      }
      assert.equal(snaps[0].info.text, snaps[1].info.text);
      assert.deepEqual(snaps[0].info.signature, snaps[1].info.signature);
      const height = Math.max(snaps[0].info.height, snaps[1].info.height);
      const uris = [];
      for (const s of snaps) {
        await s.ctx.page.setViewportSize({ width: 700, height });
        await settle(s.ctx.page);
        const buf = await s.ctx.page.screenshot({ type: "png", animations: "disabled" });
        uris.push("data:image/png;base64," + buf.toString("base64"));
      }
      const plate = await browser.newPage({
        offline: true,
        viewport: { width: 1444, height: height + 106 },
        deviceScaleFactor: 2,
        colorScheme: theme,
        reducedMotion: "reduce",
      });
      try {
        const dark = theme === "dark";
        const bg = dark ? "#16181c" : "#eceef2";
        const cardBg = dark ? "#1c1e23" : "#f7f8fa";
        const ink = dark ? "#d6ccbc" : "#1e222a";
        const muted = dark ? "#9c9993" : "#5c6472";
        const border = dark ? "rgba(214,204,188,0.2)" : "rgba(30,34,42,0.16)";
        const accent = dark ? "#ddbc86" : "#815817";
        await plate.route("**/*", route =>
          route.request().url() === entry
            ? route.fulfill({
                contentType: "text/html",
                body: `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>
                  *{box-sizing:border-box;border-radius:0}
                  body{margin:0;padding:18px;background:${bg};color:${ink};font-family:"Microsoft YaHei UI","Microsoft YaHei",system-ui,sans-serif}
                  .head{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;padding-bottom:10px;border-bottom:1px solid ${border}}
                  .head h1{margin:0;font-size:15px;font-weight:600;color:${ink}}
                  .head span{font-size:12px;color:${muted}}
                  .grid{display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:start}
                  .col{border:1px solid ${border};background:${cardBg};display:flex;flex-direction:column}
                  .bar{display:flex;justify-content:space-between;align-items:center;padding:9px 14px;border-bottom:1px solid ${border};font-size:12px}
                  .bar strong{font-weight:600;color:${ink}}
                  .bar.after strong{color:${accent}}
                  .bar span{color:${muted};font-size:11px}
                  .col img{display:block;width:100%;height:auto}
                  .foot{display:flex;justify-content:space-between;margin-top:10px;font-size:11.5px;color:${muted}}
                </style></head><body>
                  <div class="head"><h1>FanFrame 宿主正文 · 数字染色晕散局部特写（${dark ? "深色" : "浅色"} · 等亮度 OKLCH）</h1><span>上半 21px 局部特写 · 下半 17px 长回复语境 · 零 DOM 包装</span></div>
                  <div class="grid">
                    <div class="col"><div class="bar"><strong>关闭晕散</strong><span>numberBleed: false</span></div><img src="${uris[0]}" alt="bleed-off"/></div>
                    <div class="col"><div class="bar after"><strong>默认晕散</strong><span>半径 1.25em · 强度 100% · 锁各自原本亮度 L</span></div><img src="${uris[1]}" alt="bleed-on"/></div>
                  </div>
                  <div class="foot"><span>语义边界：自动跳过括注 / 书名 / 引语 / 领起 / 代码 / 链接（protected = 0）</span><span>晕散 Highlight Range 总数：${snaps[1].info.nbTotal}（含引文 ${snaps[1].info.nbQuoteCount}）</span></div>
                </body></html>`,
              })
            : route.abort(),
        );
        await plate.goto(entry);
        await plate.evaluate(async () => {
          await Promise.all([...document.images].map(img => img.decode().catch(() => {})));
        });
        const plateH = await plate.evaluate(() => Math.ceil(document.body.getBoundingClientRect().height));
        await plate.setViewportSize({ width: 1444, height: plateH });
        const file = `${theme}-number-bleed-closeup.png`;
        await plate.screenshot({ path: join(shots, file), animations: "disabled" });
        console.log(file, 1444 * 2, plateH * 2, `bleedRanges:${snaps[1].info.nbTotal} quote:${snaps[1].info.nbQuoteCount}`);
      } finally {
        await plate.close();
      }
      assert.deepEqual(offCtx.errors, []);
      assert.deepEqual(onCtx.errors, []);
    } finally {
      await offCtx.page.evaluate(() => { disposeMessage(); uninstall(); }).catch(() => {});
      await onCtx.page.evaluate(() => { disposeMessage(); uninstall(); }).catch(() => {});
      await offCtx.page.close();
      await onCtx.page.close();
    }
  }
}

const paletteSampleMd = [
  "# 方案 E 语义配色与 OKLCH 实时变换",
  "核心原则：昨晚 23:40 起的 18 分钟窗口里，边缘节点把 P99 延迟从 48 ms 降至 12 ms（仅限只读探针，最多 3 次），参考《沿线小站志》与[延迟规范](https://example.org/spec)中的 **关键阈值** 与 `retryMs = 500` 参数。",
  "## 实时零重扫验证 · 标题青与紫",
  "其次，调用 `transformPalette` 旋转色相或缩放彩度时，**加粗强调**与 *斜体附注* 连同数字晕散一起锁死原明度 L，并在“零重扫”下瞬时生效。",
  "> 排版备忘：引文保留 2px 左脊柱与双端空心菱钻，每隔 15 秒复核一次并记录 99.95% 可用率。",
  "~~~ts\nconst opts = { hueShift: 0.5, hueMirror: false, chromaScale: 1.0 };\n~~~",
].join("\n\n");

async function capturePaletteTransforms(browser, afterBundle) {
  const modes = [
    { id: "default", title: "原始配色 · 方案 E（数字绿 / 代码蓝 / 标题紫青 / 括注金黄）", meta: "chromaScale 1.00× · hueShift 0%", prefs: { xhighlightChromaScale: 1, xhighlightHueShift: 0, xhighlightHueMirror: false } },
    { id: "swap", title: "冷暖互换 · hueShift 50%（+180°）", meta: "chromaScale 1.00× · hueShift 0.50 · 0 次重扫", prefs: { xhighlightChromaScale: 1, xhighlightHueShift: 0.5, xhighlightHueMirror: false } },
    { id: "muted", title: "低饱和素雅 · chromaScale 0.45×", meta: "chromaScale 0.45× · hueShift 0% · 锁 L 降彩度", prefs: { xhighlightChromaScale: 0.45, xhighlightHueShift: 0, xhighlightHueMirror: false } },
    { id: "vivid-mirror", title: "高饱和 + 冷暖镜像 · 1.40× / hueMirror", meta: "chromaScale 1.40× · 152° 镜像 · 0 次重扫", prefs: { xhighlightChromaScale: 1.4, xhighlightHueShift: 0, xhighlightHueMirror: true } },
  ];
  for (const theme of ["dark", "light"]) {
    const { page, errors } = await open(browser, afterBundle, theme, false);
    try {
      await page.setViewportSize({ width: 720, height: 960 });
      await page.evaluate(md => {
        chat.style.padding = "24px 28px 28px";
        window.__paletteReader = null;
        const origUpdate = FF.Controller.prototype.update;
        FF.Controller.prototype.update = function(...args) {
          window.__paletteReader = this;
          return origUpdate.apply(this, args);
        };
        renderMessage(md, false);
      }, paletteSampleMd);
      await settle(page);
      const height = await page.evaluate(() => Math.ceil(chat.getBoundingClientRect().height));
      await page.setViewportSize({ width: 720, height });
      await settle(page);

      const initialCodeSig = await page.evaluate(() =>
        [...reply.querySelectorAll('[data-paseo-markdown-tag="pre"] span')].map(n => [n.textContent, getComputedStyle(n).color]),
      );
      const snaps = [];
      let baselineScans = null;
      for (const mode of modes) {
        await page.evaluate(patch => FF.updateFanframePrefs(patch), mode.prefs);
        await settle(page);
        const state = await page.evaluate(() => {
          const cs = getComputedStyle(chat);
          const h1 = reply.querySelector(".enrm-text h1");
          const code = reply.querySelector(".enrm-text :not(pre) > code");
          const link = reply.querySelector(".enrm-text a");
          const codeSig = [...reply.querySelectorAll('[data-paseo-markdown-tag="pre"] span')].map(n => [n.textContent, getComputedStyle(n).color]);
          return {
            scans: window.__paletteReader ? window.__paletteReader.stats.scans : null,
            xhlN: cs.getPropertyValue("--xhl-n").trim(),
            xhlB: cs.getPropertyValue("--xhl-b").trim(),
            xhlNbH: cs.getPropertyValue("--xhl-nb-h").trim(),
            h1Color: h1 ? getComputedStyle(h1).color : "",
            codeColor: code ? getComputedStyle(code).color : "",
            linkColor: link ? getComputedStyle(link).color : "",
            inlineN: chat.style.getPropertyValue("--xhl-n").trim(),
            codeSig,
          };
        });
        assert.deepEqual(state.codeSig, initialCodeSig, "Fenced code syntax colors changed during palette transform");
        if (mode.id === "default") {
          assert.equal(state.inlineN, "", "Identity transform should not write inline palette vars");
        } else {
          assert.notEqual(state.inlineN, "", `Expected live inline palette var for ${mode.id}`);
          assert.ok(state.scans !== null, "Controller.update was not invoked via live zero-rescan syncPalette path");
          if (baselineScans === null) baselineScans = state.scans;
          else assert.equal(state.scans, baselineScans, `Expected zero rescans on ${mode.id}: ${state.scans} !== ${baselineScans}`);
        }
        const buf = await page.screenshot({ type: "png", animations: "disabled" });
        snaps.push({ ...mode, state, uri: "data:image/png;base64," + buf.toString("base64") });
      }
      // Verify default Scheme E vs swap/muted/mirror actually changed computed colors.
      assert.notEqual(snaps[0].state.xhlN, snaps[1].state.xhlN);
      assert.notEqual(snaps[0].state.h1Color, snaps[1].state.h1Color);
      assert.notEqual(snaps[0].state.codeColor, snaps[1].state.codeColor);
      assert.notEqual(snaps[0].state.xhlN, snaps[2].state.xhlN);
      assert.notEqual(snaps[0].state.xhlN, snaps[3].state.xhlN);

      // Reset back to identity and verify inline vars clean up with 0 rescans.
      await page.evaluate(() => FF.updateFanframePrefs({ xhighlightChromaScale: 1, xhighlightHueShift: 0, xhighlightHueMirror: false }));
      await settle(page);
      const resetState = await page.evaluate(() => ({
        scans: window.__paletteReader?.stats.scans ?? null,
        inlineN: chat.style.getPropertyValue("--xhl-n").trim(),
      }));
      assert.equal(resetState.inlineN, "", "Resetting to identity should remove inline palette vars");
      assert.equal(resetState.scans, baselineScans, "Resetting palette should perform zero rescans");

      const plate = await browser.newPage({
        offline: true,
        viewport: { width: 1484, height: height * 2 + 160 },
        deviceScaleFactor: 2,
        colorScheme: theme,
        reducedMotion: "reduce",
      });
      try {
        const dark = theme === "dark";
        const bg = dark ? "#16181c" : "#eceef2";
        const cardBg = dark ? "#1c1e23" : "#f7f8fa";
        const ink = dark ? "#d6ccbc" : "#1e222a";
        const muted = dark ? "#9c9993" : "#5c6472";
        const border = dark ? "rgba(214,204,188,0.2)" : "rgba(30,34,42,0.16)";
        const cards = snaps
          .map(s => `<div class="col"><div class="bar"><strong>${s.title}</strong><span>${s.meta}</span></div><img src="${s.uri}" alt="${s.id}"/></div>`)
          .join("");
        await plate.route("**/*", route =>
          route.request().url() === entry
            ? route.fulfill({
                contentType: "text/html",
                body: `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>
                  *{box-sizing:border-box;border-radius:0}
                  body{margin:0;padding:18px;background:${bg};color:${ink};font-family:"Microsoft YaHei UI","Microsoft YaHei",system-ui,sans-serif}
                  .head{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;padding-bottom:10px;border-bottom:1px solid ${border}}
                  .head h1{margin:0;font-size:15px;font-weight:600;color:${ink}}
                  .head span{font-size:12px;color:${muted}}
                  .grid{display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:start}
                  .col{border:1px solid ${border};background:${cardBg};display:flex;flex-direction:column}
                  .bar{display:flex;justify-content:space-between;align-items:center;padding:9px 14px;border-bottom:1px solid ${border};font-size:12px}
                  .bar strong{font-weight:600;color:${ink}}
                  .bar span{color:${muted};font-size:11px}
                  .col img{display:block;width:100%;height:auto}
                </style></head><body>
                  <div class="head"><h1>FanFrame × xHighLight 997491e · 方案 E 与实时 OKLCH 色相/饱和度变换（${dark ? "深色" : "浅色"}）</h1><span>同一实例实时调参 · 0 次重扫（scans=${baselineScans} 不变）· 锁死原明度 L</span></div>
                  <div class="grid">${cards}</div>
                </body></html>`,
              })
            : route.abort(),
        );
        await plate.goto(entry);
        await plate.evaluate(async () => {
          await Promise.all([...document.images].map(img => img.decode().catch(() => {})));
        });
        const plateH = await plate.evaluate(() => Math.ceil(document.body.getBoundingClientRect().height));
        await plate.setViewportSize({ width: 1484, height: plateH });
        const file = `${theme}-palette-transforms.png`;
        await plate.screenshot({ path: join(shots, file), animations: "disabled" });
        console.log(file, 1484 * 2, plateH * 2, `zeroRescan:scans=${baselineScans} n:${snaps[0].state.xhlN}->${snaps[1].state.xhlN}`);
      } finally {
        await plate.close();
      }
      assert.deepEqual(errors, []);
    } finally {
      await page.evaluate(() => { disposeMessage(); uninstall(); }).catch(() => {});
      await page.close();
    }
  }
}

async function captureInk(browser, bundle) {
  const sample = [
    "## 夜班巡检记录",
    "暮色沉入机房走廊尽头，慢慢带走白天最后的喧嚣。桌上的巡检记录按月份整齐排在值班台灯下，纸页边角已经随着梅雨季的潮气微微卷起。",
    "交班前请核对[夜班巡检记录](https://example.org/night)，并参阅 [Reading Guide](https://example.org/guide)。",
    "### 检索与回看",
    "在终端运行 `git log --oneline`，再按快捷键查找最近一次修改。每条记录都附有提交时间和作者，方便下一班同事接着查阅。",
    "第一轮检查用了 12 分钟，温度稳定在 24 °C。第二轮结束后，把结果写进 `report.md`，再合上桌上的值班手册。",
    "~~~ts\nconst report = { shift: 'night', minutes: 12 };\n~~~",
  ].join("\n\n");
  for (const [theme, comfortBg, ink] of [
    ["dark", "auto", "rgb(214, 204, 188)"], ["light", "auto", "rgb(40, 33, 23)"],
    ["light", "paper", "rgb(47, 39, 30)"],
  ]) {
    const { page, errors } = await open(browser, bundle, theme, false);
    try {
      await page.evaluate(({ comfortBg, sample }) => {
        FF.updateFanframePrefs({ comfortBg });
        renderMessage(sample);
        // Paseo renders Markdown code and links. Supply the HTML keyboard element separately.
        const walker = document.createTreeWalker(reply, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          const node = walker.currentNode;
          const pos = node.data.indexOf("快捷键");
          if (pos < 0) continue;
          const tail = node.splitText(pos);
          tail.deleteData(0, 3);
          const key = document.createElement("kbd");
          key.textContent = "Ctrl + F";
          tail.before(key);
          break;
        }
      }, { comfortBg, sample });
      await settle(page);
      const link = page.locator("p a:any-link").first();
      const audit = await page.evaluate(() => {
        const p = reply.querySelector(".enrm-text > p");
        const code = reply.querySelector("p code");
        const key = reply.querySelector("kbd");
        const a = getComputedStyle(reply.querySelector("p a:any-link"));
        const align = el => parseFloat(getComputedStyle(el).verticalAlign) / parseFloat(getComputedStyle(el).fontSize);
        const color = name => getComputedStyle(p, "::highlight(" + name + ")").color;
        const tiers = ["xhl-bright", "xhl-step", "xhl-dim"].map(color);
        const cycle = ["paseo-fanframe-cycle-mid", "paseo-fanframe-cycle-soft"];
        return { tiers, cycle: cycle.map(color), ranges: cycle.map(n => CSS.highlights.get(n)?.size),
          base: getComputedStyle(p).color, levels: chat.dataset.xhlLevels,
          code: align(code), key: align(key), line: a.textDecorationColor, stroke: a.textDecorationThickness,
          offset: parseFloat(a.textUnderlineOffset) / parseFloat(a.fontSize),
          fenced: getComputedStyle(reply.querySelector('[data-paseo-markdown-tag="pre"] [data-paseo-markdown-tag="code"]')).verticalAlign };
      });
      console.log(theme, comfortBg, JSON.stringify(audit));
      assert.equal(audit.levels, "three");
      assert.equal(audit.base, ink);
      assert.equal(audit.tiers[0], ink);
      assert.deepEqual(audit.cycle, audit.tiers.slice(1));
      if (comfortBg === "paper") assert.ok(audit.cycle.every(c => c.endsWith(" 74)")));
      assert.ok(audit.ranges.every(n => n > 0));
      const lightness = audit.cycle.map(c => parseFloat(c.match(/^oklch\(([\d.]+)/)[1]));
      const step = theme === "dark" ? -.065 : .09;
      assert.ok(Math.abs(lightness[1] - lightness[0] - step) < .001);
      await assertInlineMetrics(page.locator("#reply p code").first());
      await assertInlineMetrics(page.locator("#reply kbd").first());
      assert.equal(audit.fenced, "baseline");
      assert.match(audit.line, /\/ 0\.76\)$/);
      assert.equal(audit.stroke, "1px");
      assert.ok(Math.abs(audit.offset - .22) < .001);
      await page.locator("#chat").screenshot({ path: join(shots, theme + "-" + comfortBg + ".png"), animations: "disabled" });
      const opaque = () => link.evaluate(el => getComputedStyle(el).textDecorationColor === getComputedStyle(el).color);
      await link.hover();
      assert.ok(await opaque());
      await page.mouse.move(0, 0);
      await link.focus();
      assert.ok(await opaque());
      await page.evaluate(() => { disposeMessage(); uninstall(); });
      assert.deepEqual(errors, []);
    } finally { await page.close(); }
  }
}

async function captureNumbers(browser, bundle) {
  const summary = "编辑了 14 个文件, 运行了 1 个命令, 读取了 2 个文件, 并使用了 3 个其他工具";
  const content = [
    "示例图库已生成索引，正在检查缩略图和预览……",
    "图库有 72 条记录和 683 文件，正在生成 3× 预览……",
    "编辑了 14个文件，运行了 1 个命令、读取了 2 个文件，并使用了 3 个其他工具。",
    "对照组　行内代码 `3×`、[14 个文件](https://example.org/14)、路径 /tmp/683文件/3×.png、版本 v3.1.2。"
  ].join("\n\n");
  for (const theme of ["light","dark"]) {
    const {page,errors} = await open(browser,bundle,theme,false);
    try {
      await page.evaluate(({summary,content}) => {
        renderMessage(content);
        // Mirror ExpandableBadge's header, disclosure, icon and label row from the installed client.
        const badge = document.createElement("div");
        badge.dataset.testid = "turn-summary";
        badge.innerHTML = '<div><div role="button" aria-expanded="false"><div aria-hidden="true">›</div><div><span></span></div></div></div>';
        badge.querySelector("span").textContent = summary;
        badge.firstChild.firstChild.style.cssText = "display:flex;gap:10px;align-items:center";
        badge.style.cssText = "font:14px/24px Microsoft YaHei UI,sans-serif;color:var(--ff-prose-muted);margin-bottom:16px";
        reply.before(badge);
      },{summary,content});
      await settle(page);
      const audit = await page.evaluate(() => {
        const read = name => Array.from(CSS.highlights.get(name) || [],r =>
          r.startContainer.data.slice(r.startOffset,r.endOffset)).sort();
        const summaryName = "paseo-fanframe-summary-number";
        const span = chat.querySelector('[data-testid="turn-summary"] span');
        const p = reply.querySelector(".enrm-text p");
        return {numbers:read("xhl-number"),summary:read(summaryName),
          color:getComputedStyle(p,"::highlight(xhl-number)").color,
          summaryColor:getComputedStyle(span,"::highlight("+summaryName+")").color,
          base:getComputedStyle(p).color,muted:getComputedStyle(span).color,
          halo:[...CSS.highlights].some(([name,h])=>name.startsWith("xhl-nb-") && h.size),
          protected:!!reply.querySelector("code") && !!reply.querySelector("a")};
      });
      console.log(theme,audit);
      assert.deepEqual(audit.numbers,["72 条","683 文件","3×","14个","1 个","2 个","3 个","v3.1.2"].sort());
      assert.deepEqual(audit.summary,["14 个","1 个","2 个","3 个"].sort());
      assert.equal(audit.color,audit.summaryColor);
      assert.notEqual(audit.color,audit.base);
      assert.notEqual(audit.summaryColor,audit.muted);
      assert.ok(audit.halo && audit.protected);
      assert.deepEqual(errors,[]);
      await page.locator("#chat").screenshot({path:join(shots,"numbers-"+theme+".png")});
    } finally { await page.close(); }
  }
}

async function captureParagraphs(browser, bundle) {
  // Synthetic rankings preserve the number, emphasis and streaming boundaries.
  const paragraphs = [
    "展览收到了 10 种海报，观众选中了**05 夜航**（它和 08 晨曦同得 81 分，但 05 更适合夜场）。排名：08 / 05 81 分、02 79、04 78、10 72、07 71、01 68、06 67、03 65、09 64。",
    "关键发现：05 的图例为 14px，间距为 7px，图面留白占 45.6%。示例规格：24/30px 图标用 14px 标记、30%/46% 亮度，标签用 20px、12%/24%，页脚用 20px、10%/20%。请核对深浅两种底色下的效果。",
    "**复核结果：** 图标用 **14px**，标签用 **20**px。保留 `14px` 和 [20px](https://example.org) 的原样式。",
  ];
  for (const theme of ["light","dark"]) {
    const {page,errors} = await open(browser,bundle,theme,false);
    try {
      // Stabilize the same Markdown from a partially streamed second paragraph.
      const text = paragraphs.join("\n\n");
      await page.evaluate(s => renderMessage(s,true),text.slice(0,text.indexOf("24/30px")+4));
      await settle(page);
      await page.evaluate(s => renderMessage(s,true),text);
      await settle(page);
      await page.evaluate(s => renderMessage(s),text);
      await settle(page);
      const audit = await page.evaluate(() => [...reply.querySelectorAll("p")].map(p => {
        const read = name => [...(CSS.highlights.get(name) || [])]
          .filter(r => p.contains(r.startContainer))
          .map(r => r.startContainer.data.slice(r.startOffset,r.endOffset));
        return {text:p.textContent,marked:p.hasAttribute("data-xhl-block"),
          numbers:read("xhl-number"),anchors:read("xhl-anchor"),
          tiers:["xhl-step","xhl-dim","paseo-fanframe-cycle-mid","paseo-fanframe-cycle-soft"].map(read)};
      }));
      console.log(theme,audit.map(({numbers,anchors})=>({numbers,anchors})));
      assert.deepEqual(errors,[]);
      await page.locator("#chat").screenshot({path:join(shots,"after-"+theme+".png")});
      assert.deepEqual(audit.map(p=>p.text),[
        paragraphs[0].replaceAll("**",""), paragraphs[1],
        "复核结果： 图标用 14px，标签用 20px。保留 14px 和 20px 的原样式。",
      ]);
      assert.ok(audit.every(p=>p.marked && p.tiers.some(t=>t.length)));
      assert.deepEqual(audit.map(p=>p.anchors),[[],["关键发现："],["复核结果："]]);
      assert.deepEqual(audit.map(p=>p.numbers),[
        ["10 种","05","08","81 分","05","08","05","81 分","02","79","04","78","10","72",
          "07","71","01","68","06","67","03","65","09","64"],
        ["05","14px","7px","45.6%","24/30px","14px","30%/46%","20px","12%/24%","20px","10%/20%"],
        ["14px","20","px"],
      ]);
    } finally { await page.close(); }
  }
}

async function captureVersions(browser, bundle) {
  const text = [
    "示例应用（Demo · sample）已完成检查。② 核对 Manager（v0.2.6）的共享运行时和 FFmpeg/Python/ONNX runtime/模型权重等。",
    "从端口取回重载后的客户端包确认是 v35（含新 cap 对齐公式）。",
    "刷新后也看到 1.1.3 了，所以之前显示的版本需要再核对。",
    "版本号：V35，已更新到2.2.2了。括号内（35），这里也看到35了。",
    "图标用 24/30px、24px / 30px、24／30／36 px，显影用 30%/46%，延时为 16/33ms。",
    "跨节点复核　**v**35、**1.1**.3、**24**/30px。",
    "保护对照　`v35`、[1.1.3](https://example.org/v35)、/tmp/v35、C:\\tmp\\2.2.2、v35.js、1.1.3.zip、端口 80、127.0.0.1、2026.12.18。",
    '~~~js\nconst version = "v35"; // 1.1.3\n~~~'
  ].join("\n\n");
  for (const theme of ["light","dark"]) {
    const {page,errors} = await open(browser,bundle,theme,false,1.5);
    try {
      await page.evaluate(s=>renderMessage(s,true),text.slice(0,text.indexOf("v0.2.6")+4));
      await settle(page);
      await page.evaluate(s=>renderMessage(s,true),text);
      await settle(page);
      await page.evaluate(s=>renderMessage(s),text);
      await settle(page);
      const audit = await page.evaluate(()=>{
        const ranges = [...CSS.highlights.get("xhl-number") || []];
        const paragraphs = [...reply.querySelectorAll(".enrm-text > p")];
        const protectedNodes = 'a,code,pre,[data-paseo-markdown-tag="pre"]';
        const numbers = paragraphs.map(p=>ranges.filter(r=>p.contains(r.startContainer))
          .map(r=>r.startContainer.data.slice(r.startOffset,r.endOffset)));
        const p = paragraphs[0];
        return {numbers,protectedCount:reply.querySelectorAll(protectedNodes).length,
          leaks:ranges.filter(r=>r.startContainer.parentElement.closest(protectedNodes)).length,
          color:getComputedStyle(p,"::highlight(xhl-number)").color,base:getComputedStyle(p).color};
      });
      console.log(theme,audit);
      await page.locator("#chat").screenshot({path:join(shots,"versions-"+theme+".png")});
      assert.deepEqual(audit.numbers,[
        ["v0.2.6"],["v35"],["1.1.3"],["V35","2.2.2","35","35"],
        ["24/30px","24px / 30px","24／30／36 px","30%/46%","16/33ms"],
        ["v","35","1.1",".3","24","/30px"],[]
      ]);
      assert.ok(audit.protectedCount >= 3);
      assert.equal(audit.leaks,0);
      assert.notEqual(audit.color,audit.base);
      assert.deepEqual(errors,[]);
    } finally { await page.close(); }
  }
}

async function run() {
  if (process.argv.includes("--versions")) {
    const bundle = await plugin(false);
    stop();
    const browser = await launch();
    try { await captureVersions(browser,bundle); } finally { await browser.close(); }
    return;
  }
  if (process.argv.includes("--inline")) {
    const bundle = await plugin(false);
    stop();
    const browser = await launch();
    try {
      await verifyInline({browser,bundle,open,settle,shots});
    } finally { await browser.close(); }
    return;
  }
  if (process.argv.includes("--paragraphs")) {
    const bundle = await plugin(false);
    stop();
    const browser = await launch();
    try { await captureParagraphs(browser,bundle); } finally { await browser.close(); }
    return;
  }
  if (process.argv.includes("--numbers")) {
    const bundle = await plugin(false);
    stop();
    const browser = await launch();
    try { await captureNumbers(browser,bundle); } finally { await browser.close(); }
    return;
  }
  if (process.argv.includes("--settings")) {
    const code = await settingsPlugin();
    stop();
    const browser = await launch();
    try { await captureSettings(browser,code); } finally { await browser.close(); }
    return;
  }
  if (process.argv.includes("--ink")) {
    const bundle = await plugin(false);
    stop();
    const browser = await launch();
    try {
      await captureInk(browser, bundle);
      await captureComfortBackgrounds(browser, bundle);
    } finally { await browser.close(); }
    return;
  }
  const [beforeBundle,prevBundle,afterBundle,settingsCode] = await Promise.all([plugin("classic"),plugin("prev"),plugin(false),settingsPlugin()]);
  const bundles = [beforeBundle,afterBundle];
  stop();
  const browser = await launch();
  try {
    const results = [];
    console.log("Chromium",browser.version());
    await captureSettings(browser,settingsCode);
    await captureComfortBackgrounds(browser,afterBundle);
    await captureLongReplyCompare(browser,prevBundle,afterBundle);
    await captureNumberBleedCloseup(browser,afterBundle);
    await capturePaletteTransforms(browser,afterBundle);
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
        if(i) await captureMarkdownMedia(page,theme);
        if(i && theme==="dark") await exercise(page);
        await page.evaluate(()=>{disposeMessage();uninstall();});
        assert.deepEqual(await page.evaluate(()=>[CSS.highlights.size,document.querySelectorAll("[data-xhl-styles],[data-xhl-theme],[data-paseo-fanframe]").length]),[0,0]);
        assert.deepEqual(errors,[]);
        await page.close();
      }
    }
    for(const theme of ["dark","light"]) {
      const {page,errors} = await open(browser,afterBundle,theme,false);
      results.push(await benchmark(page,theme));
      await page.evaluate(()=>{disposeMessage();uninstall();});
      assert.deepEqual(await page.evaluate(()=>[CSS.highlights.size,document.querySelectorAll("[data-xhl-styles],[data-xhl-theme],[data-paseo-fanframe]").length]),[0,0]);
      assert.deepEqual(errors,[]);
      await page.close();
    }
    writeFileSync(join(shots,"measurements.json"),JSON.stringify({chromium:browser.version(),baseline,results},null,2)+"\n");
  } finally { await browser.close(); }
}
run().catch(error=>{stop();console.error(error);process.exitCode=1;});
