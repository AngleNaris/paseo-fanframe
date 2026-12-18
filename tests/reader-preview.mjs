import assert from "node:assert/strict";
import { join } from "node:path";
import { mkdirSync } from "node:fs";

// Exercise the settings controls with a second, chat-owned reader in the same document.
export async function verifyReaderPreview({page,section,sample,click,settle,shots}) {
  const dir = join(shots,"preview");
  mkdirSync(dir,{recursive:true});
  await sample.evaluate(el=>{
    const chat = document.createElement("div");
    chat.id = "preview-twin";
    chat.dataset.testid = "agent-chat-scroll";
    chat.style.cssText = "width:416px;font-size:16px";
    const message = document.createElement("div");
    message.dataset.testid = "assistant-message";
    const text = el.querySelector(".ff-reader-text").cloneNode(true);
    text.className = "enrm-text";
    // The Markdown renderer sets inline sizes. FanFrame reads the paragraph size on each mount.
    for (const p of text.querySelectorAll(":scope > p")) p.style.fontSize="16px";
    text.querySelector("h3").style.fontSize="16px";
    for (const node of text.querySelectorAll("*")) {
      for (const attr of node.getAttributeNames()) if (attr.startsWith("data-xhl-")) node.removeAttribute(attr);
    }
    message.append(text);
    chat.append(message);
    document.body.append(chat);
  });
  const control = name=>section.getByRole("switch",{name,exact:true});
  const select = (name,value)=>section.getByLabel(name,{exact:true}).selectOption(value);
  const frame = name=>sample.screenshot({path:join(dir,name+".png")});
  const read = async label=>{
    await settle(page);
    const pair = await page.evaluate(()=>[".ff-preview article","#preview-twin"].map(selector=>{
      const root = document.querySelector(selector);
      const css = (s,pseudo)=>getComputedStyle(root.querySelector(s),pseudo);
      const ranges = {};
      for (const [key,highlight] of CSS.highlights) {
        const parts = [...highlight].filter(r=>root.contains(r.startContainer))
          .map(r=>r.startContainer.data.slice(r.startOffset,r.endOffset)).sort();
        if (parts.length) ranges[key]=parts;
      }
      const style = getComputedStyle(root);
      const palette = ["--xhl-n","--xhl-a","--xhl-c","--xhl-step-ink","--xhl-nb-s1","--xhl-nb-d1"]
        .map(name=>style.getPropertyValue(name).trim());
      return {ranges,palette,body:css("p").fontFamily,quote:css("blockquote p").fontFamily,
        leading:css("p").lineHeight,latin:css("p[lang]").lineHeight,gap:css("p[lang]").marginBottom,
        divider:css("p+p","::before").maskImage,heading:css("h3").fontSize,
        rail:css("blockquote").borderLeftWidth,quotePadding:css("blockquote").paddingLeft};
    }));
    assert.deepEqual(pair[0],pair[1],"Preview vs chat: "+label);
    return pair[0];
  };
  try {
    await page.mouse.move(0,0);
    const initial = await read("factory");
    assert.deepEqual(initial.ranges["xhl-cue"],["然而","只有"].sort());
    assert.deepEqual(initial.ranges["xhl-anchor"],["观测记录："]);
    assert.ok(initial.ranges["paseo-fanframe-cycle-mid"] && initial.ranges["paseo-fanframe-cycle-soft"]);
    assert.ok(initial.ranges["paseo-fanframe-nb-s1"] && initial.ranges["paseo-fanframe-nb-d1"]);
    assert.match(initial.quote,/KaiTi/i);
    assert.match(initial.divider,/svg/);
    await frame("default");
    const styles = new Set();
    for (const preset of ["numbers","two-tone","adaptive-v2","hierarchy","adaptive"]) {
      await select("阅读风格",preset);
      const {ranges} = await read(preset);
      assert.equal(!!ranges["paseo-fanframe-cycle-mid"],preset!=="numbers");
      styles.add(JSON.stringify(Object.entries(ranges).sort()));
      await frame(preset);
    }
    assert.equal(styles.size,5);
    const palette = async (name,value,id)=>{
      const input = section.getByLabel(name,{exact:true});
      await input.fill(value);
      assert.notDeepEqual((await read(id)).palette,initial.palette);
      await frame(id);
      await input.fill(name==="色彩浓淡"?"1.35":"0");
    };
    await palette("色彩浓淡","0.2","chroma");
    await palette("整体色调","0.5","hue");
    await control("互换冷暖").click();
    assert.notDeepEqual((await read("mirror")).palette,initial.palette);
    await frame("mirror");
    await control("互换冷暖").click();
    await click("排版");
    for (const voice of ["sans","auto","kaiti"]) {
      await select("字体",voice);
      const {quote}=await read(voice);
      assert.equal(/KaiTi/i.test(quote),voice==="kaiti");
      await frame(voice);
    }
    const spacing = new Set();
    for (const scale of ["compact","balanced","relaxed","auto"]) {
      await select("行距",scale);
      const {leading,latin,gap}=await read(scale);
      spacing.add([leading,latin,gap].join("/"));
      await frame("spacing-"+scale);
    }
    assert.equal(spacing.size,4);
    for (const [name,id] of [["突出标题和引文","hierarchy-off"],["段落分隔线","divider-off"],
      ["突出段首提示","anchor-off"],["标出转折和条件","cue-off"]]) {
      await control(name).click();
      const state=await read(id);
      if (id==="hierarchy-off") {
        assert.notEqual(state.heading,initial.heading);
        assert.notEqual(state.quotePadding,initial.quotePadding);
      }
      if (id==="divider-off") assert.equal(state.divider,"none");
      if (id==="anchor-off") assert.equal(state.ranges["xhl-anchor"],undefined);
      if (id==="cue-off") assert.equal(state.ranges["xhl-cue"],undefined);
      await frame(id);
      await control(name).click();
    }
    const p = sample.locator(".ff-reader-text > p").first();
    const focus = ()=>sample.evaluate(el=>[...CSS.highlights.get("xhl-focus")??[]]
      .filter(r=>el.contains(r.startContainer)).map(r=>r.startContainer.data.slice(r.startOffset,r.endOffset)).join(""));
    await p.hover({position:{x:32,y:12}});
    await settle(page);
    assert.match(await focus(),/观测记录/);
    assert.ok(await sample.locator("p+p").first().evaluate(el=>+getComputedStyle(el).opacity<1));
    await frame("lamp");
    await p.click({position:{x:32,y:12}});
    await page.mouse.move(0,0);
    assert.equal(await sample.getAttribute("data-xhl-pinned"),"");
    await frame("bookmark");
    await sample.press("Escape");
    await sample.press("ArrowDown");
    const first = await focus();
    await sample.press("ArrowRight");
    assert.notEqual(await focus(),first);
    await sample.press("Escape");
    await control("逐句聚光").click();
    await p.hover();
    await p.click();
    assert.equal(await focus(),"");
    assert.equal(await sample.getAttribute("data-xhl-pinned"),null);
    await frame("lamp-off");
    await control("逐句聚光").click();
    await click("数字");
    const halo = state=>Object.entries(state.ranges).filter(([k])=>k.includes("-nb-")).sort();
    for (const [name,id,reset] of [["向两侧延伸","radius","1.25"],["邻字颜色浓淡","strength","1"]]) {
      const values = await section.getByLabel(name,{exact:true}).locator("option").evaluateAll(opts=>opts.map(o=>o.value));
      const bands = new Set();
      for (const value of values) {
        await select(name,value);
        const state=await read(id+value);
        bands.add(JSON.stringify(halo(state)));
        if (value===values[0] || value===values.at(-1)) await frame(id+"-"+value);
      }
      assert.equal(bands.size,values.length,id+" visible bands");
      await select(name,reset);
    }
    await control("数字颜色向外延伸").click();
    const off=await read("bleed off");
    assert.deepEqual(halo(off),[]);
    assert.deepEqual(off.ranges["xhl-number"],initial.ranges["xhl-number"]);
    await frame("bleed-off");
    await control("数字颜色向外延伸").click();
    await click("配色");
    await click("浅色");
    await settle(page);
    assert.equal(await page.locator("#preview-twin").getAttribute("data-xhl-theme"),"dark");
    assert.equal(await sample.getAttribute("data-xhl-theme"),"light");
    await frame("light");
    await click("当前");
    await read("restored");
    console.log("Verified shared chat and preview ranges, palette, typography, lamp and bleed controls");
  } finally {
    await page.locator("#preview-twin").evaluate(el=>el.remove());
  }
}
