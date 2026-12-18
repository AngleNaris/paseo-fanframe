import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

// Resolve cap with the element's actual font and zoom. Compare the installed
// cascade to a reference declaration, then put the host's inline styles back.
export async function assertInlineMetrics(locator) {
  const metrics = await locator.evaluate(el => {
    const key = el.matches("kbd");
    const css = getComputedStyle(el);
    const size = parseFloat(css.fontSize);
    const actual = css.verticalAlign;
    const padding = [css.paddingTop, css.paddingBottom].map(v=>parseFloat(v)/size);
    const old = el.getAttribute("style");
    el.style.setProperty("vertical-align", key ? "max(.11em, .425em - .5cap)" : "max(1.1px, .4em - .5cap)", "important");
    const expected = css.verticalAlign;
    if (old === null) el.removeAttribute("style");
    else el.setAttribute("style",old);
    return {actual,expected,padding,key};
  });
  assert.equal(metrics.actual,metrics.expected,String(locator));
  const expected = metrics.key ? [.14,.04] : [.12,.08];
  assert.ok(metrics.padding.every((v,i)=>Math.abs(v-expected[i])<.002),JSON.stringify(metrics));
}

// Use Paseo's Markdown code and code-link nodes. Its parser does not emit
// kbd/mark/samp, so add these siblings to the very same line after rendering.
function renderRows() {
  const fonts = [
    ["Default", "", ""],
    ["Microsoft YaHei UI / Consolas", '"Microsoft YaHei UI", sans-serif', "Consolas, monospace"],
    ["Segoe UI + Microsoft YaHei / Courier New", '"Segoe UI", "Microsoft YaHei", sans-serif', '"Courier New", monospace'],
  ];
  FF.updateFanframePrefs({xhighlightDividers:false, xhighlightLamp:false});
  const sizes = [14,16,18,20];
  const sample = "正文`docs`按查[`docs`](https://example.org)，核对";
  renderMessage(Array(12).fill(sample).join("\n\n"));
  const paragraphs = [...reply.querySelectorAll(".enrm-text > p")];
  paragraphs.forEach((p,i) => {
    const [label,sans,mono] = fonts[Math.floor(i/4)];
    if (i%4 === 0) {
      const header = document.createElement("header");
      header.textContent = label;
      p.before(header);
    }
    const size = sizes[i%4];
    p.dataset.size = size;
    p.style.fontSize = size+"px";
    if (sans) p.style.setProperty("--xhl-body-font",sans);
    if (mono) p.style.setProperty("--xhl-mono",mono);
    const code = p.querySelector("code");
    const ref = document.createElement("span");
    ref.textContent = "正文";
    code.previousSibling.replaceWith(ref);
    const key = document.createElement("kbd");
    key.textContent = "Ctrl";
    code.nextSibling.replaceWith("，按",key,"查看");
    p.insertAdjacentHTML("beforeend","<mark>正文</mark>和 API 输出 <samp>docs</samp>，共 683 文件。");
  });
}

// As in upstream tests/inline.cjs, isolate glyph pixels and painted rectangles
// by changing only colors in a second exposure. DOM line boxes alone miss
// shifts of the actual ink inside an apparently centered background.
async function measure(png) {
  const img = new Image();
  img.src = "data:image/png;base64,"+png;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(img,0,0);
  const data = ctx.getImageData(0,0,img.width,img.height).data;
  const scale = devicePixelRatio;
  return [...reply.querySelectorAll("p[data-size]")].map((p,i) => {
    const row = p.getBoundingClientRect();
    const cells = [...p.querySelectorAll(":scope > span:first-child,code,kbd,mark,samp")];
    const centers = cells.map(el => {
      const {left,right} = el.getBoundingClientRect();
      let min = Infinity, max = -Infinity, top = Infinity, bottom = -Infinity;
      for (let y=Math.ceil(row.top*scale); y<Math.floor(row.bottom*scale); y++) {
        for (let x=Math.ceil(left*scale); x<Math.floor(right*scale); x++) {
          const j = (y*img.width+x)*4;
          if (data[j]<170) { min=Math.min(min,y); max=Math.max(max,y); }
          if (data[j]-data[j+1]>190) { top=Math.min(top,y); bottom=Math.max(bottom,y); }
        }
      }
      return [(min+max)/2/scale,(top+bottom)/2/scale];
    });
    const ref = centers[0][0];
    const [code,kbd,linked,mark,samp] = centers.slice(1).map(([ink,box]) => [ink-ref,box-ref,ink-box]);
    return {font:Math.floor(i/4),size:parseFloat(getComputedStyle(p).fontSize),
      mono:getComputedStyle(cells[1]).fontFamily,body:getComputedStyle(p).fontFamily,
      sharedMono:[2,3,5].every(j=>getComputedStyle(cells[j]).fontFamily===getComputedStyle(cells[1]).fontFamily),
      code,kbd,linked,mark,samp:samp[0]};
  });
}

function verify(rows,dpr) {
  const limit = dpr>=2 ? 1 : 1.75;
  assert.equal(rows.length,12);
  assert.equal(new Set(rows.map(r=>r.body)).size,3);
  assert.equal(new Set(rows.map(r=>r.mono)).size,3);
  for (const [i,row] of rows.entries()) {
    const detail = JSON.stringify({dpr,...row});
    assert.equal(row.size,14+(i%4)*2,detail);
    assert.ok(row.sharedMono,detail);
    for (const cell of [row.code,row.kbd,row.linked]) {
      assert.ok(cell.every(x=>Number.isFinite(x) && Math.abs(x)<=limit),detail);
    }
    assert.ok(Math.abs(row.mark[0])<=1 && row.mark.every(x=>Math.abs(x)<=Math.max(limit,1.25)),detail);
    assert.ok(Math.abs(row.samp)<=limit,detail);
  }
  if (dpr===3) for (const key of ["code","kbd","linked"]) {
    for (const i of [0,1,2]) {
      const mean = rows.reduce((sum,r)=>sum+Math.abs(r[key][i]),0)/rows.length;
      assert.ok(mean<.6,key+" mean absolute offset "+i+" = "+mean);
    }
  }
}

export async function verifyInline({browser,bundle,open,settle,shots}) {
  const results = [];
  console.log("Chromium",browser.version());
  for (const theme of ["dark","light"]) for (const dpr of [3,2,1.5,1.25,1]) {
    const {page,errors} = await open(browser,bundle,theme,false,dpr);
    try {
      await page.setViewportSize({width:800,height:720});
      await page.addStyleTag({content:`
        :root { --paseo-ui-font: system-ui,"Segoe UI",sans-serif }
        :is(#root,#overlay-root) *:not([data-pmono]):not([data-pmono] *):not([role="math"]):not([role="math"] *):not(.katex):not(.katex *) {font-family:var(--paseo-ui-font)}
        #chat {padding:8px 22px}
        #reply header {font:600 13px/38px "Segoe UI";opacity:.72}
        #reply p[data-size] {margin:0!important;height:48px;white-space:nowrap}
        #reply p[data-size]::before {content:attr(data-size) "px";display:inline-block;width:52px;font:12px "Segoe UI";opacity:.65}
      `});
      await page.evaluate(renderRows);
      await settle(page);
      assert.equal(await page.locator("#reply p[data-xhl-block] a code").count(),12);
      assert.ok(await page.locator("#chat").evaluate(el=>el.scrollWidth===el.clientWidth));
      if (dpr===3) await page.screenshot({path:join(shots,theme+"-after.png"),fullPage:true});
      await page.evaluate(()=>CSS.highlights.clear());
      await page.addStyleTag({content:`
        html body #root #chat #reply p[data-size] {background:white!important}
        html body #root #chat #reply p[data-size] * {color:black!important;border-color:red!important;text-decoration-color:transparent!important}
        html body #root #chat #reply p[data-size] :is(code,kbd,mark) {background:red!important}
      `});
      const pixels = await page.screenshot({fullPage:true});
      const rows = await page.evaluate(measure,pixels.toString("base64"));
      results.push({theme,dpr,rows:rows.map(({font,size,code,kbd,linked,mark,samp})=>
        ({font,size,code,kbd,linked,mark,samp}))});
      console.log(theme,dpr,rows.length,"rows");
      verify(rows,dpr);
      assert.deepEqual(errors,[]);
    } finally { await page.close(); }
  }
  writeFileSync(join(shots,"after.json"),JSON.stringify({chromium:browser.version(),results},
    (_,v)=>typeof v==="number" ? Math.round(v*1000)/1000 : v)+"\n");
}
