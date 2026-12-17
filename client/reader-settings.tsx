import type { PluginSurfaceProps } from "@getpaseo/plugin/client";
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { available, mount, type Controller } from "./vendor/xhighlight";
import { mountWordmark } from "./vendor/xhighlight/wordmark";
import {
  DEFAULT_PREFS, FANFRAME_COMFORT_BG_SPECS as backgrounds, type FanframePrefs, type FanframeComfortBg,
  parseOpaqueColorLuminance, readerOptions,
} from "./web";
import { FANFRAME_DARK_THEME, FANFRAME_LIGHT_THEME } from "./themes";
import { readerStyles } from "./reader-styles";

type Props = {
  prefs: FanframePrefs;
  onChange: (patch: Partial<FanframePrefs>) => void;
  colors: PluginSurfaceProps["theme"]["colors"];
};
const papers: Record<FanframeComfortBg, string> = {
  auto: "跟随主题", paper: "柔雾纸白", parchment: "暖羊皮纸", sage: "浅灰松绿",
  night: "曜石夜墨", navy: "深海蓝墨", oled: "静谧纯黑",
};
const groups = ["配色", "排版", "数字"] as const;
const guide = {
  配色: [
    ["阅读风格", "突出句首适合长文。交替明暗方便换行时找回上一句，也可以只突出数字和括号。"],
    ["色彩浓淡", "往左拉，颜色逐渐淡到灰色。往右拉，颜色更鲜明。"],
    ["整体色调", "沿着色带换一组颜色。调到一半，原本偏暖的文字会变冷。"],
    ["互换冷暖", "交换不同文字的冷暖搭配，保留你选的浓淡和色调。"],
  ],
  排版: [
    ["字体与行距", "楷体只用于引文和图注。行距选自动时，会按中英文调整。"],
    ["突出标题和引文", "用字号、留白和细线区分标题、引文和表格。"],
    ["段落分隔线", "在相邻段落间加一条短线，复制时不会带走。"],
    ["突出段首提示", "标出段首的小标题和「首先」等提示词。"],
    ["标出转折和条件", "给「然而」「除非」这类词加一层浅底色。"],
    ["逐句聚光", "悬停点亮一句，单击固定。聚焦正文后用方向键移动，按 Esc 取消。"],
  ],
  数字: [
    ["数字颜色向外延伸", "将数字的颜色轻轻铺到两侧，书名、引语和链接保留原色。"],
    ["向两侧延伸", "按一个汉字的宽度估算。范围越大，染上颜色的文字越多。"],
    ["邻字颜色浓淡", "调低会让邻字更接近正文颜色，调高会让它们更接近数字的颜色。"],
  ],
};

function Wordmark() {
  const el = useRef<HTMLSpanElement>(null);
  useEffect(() => { if (el.current) return mountWordmark(el.current); }, []);
  return <span ref={el} className="ff-wordmark" aria-hidden="true" />;
}

function Switch({label, checked, change, children}: {
  label: string; checked: boolean; change: (value: boolean) => void; children?: ReactNode;
}) {
  return <button type="button" className={children ? "ff-sigil" : "ff-field"} role="switch"
    aria-label={label} aria-checked={checked} onClick={() => change(!checked)}>
    {children || label}<span aria-hidden="true" className="ff-toggle" />
  </button>;
}

function Choice<T extends string>({label, options, value, change, disabled}: {
  label: string; options: Record<T,string>; value: T; change: (value:T) => void; disabled?: boolean;
}) {
  return <label className="ff-field">{label}
    <select value={value} aria-label={label} disabled={disabled}
      onChange={e => change((e.target as {value:string}).value as T)}>
      {Object.keys(options).sort((a,b) => Number(a)-Number(b)).map(key => <option key={key} value={key}>{options[key as T]}</option>)}
    </select>
  </label>;
}

function Tint({label, value, initial, max, step, change}: {
  label:string; value:number; initial:number; max:number; step:number; change:(value:number)=>void;
}) {
  const percent = Math.round(value * 100) + "%";
  return <div className="ff-tint">
    <div className="ff-field">{label}
      {value !== initial && <button type="button" aria-label={"重置"+label} onClick={() => change(initial)}>重置</button>}
      <span>{percent}</span>
    </div>
    <input type="range" data-tone={initial === 0} min="0" max={max} step={step} value={value}
      aria-label={label} aria-valuetext={percent} onChange={e => change(Number((e.target as {value:string}).value))}/>
  </div>;
}

function Preview({prefs, dark, colors, onChange}: Props & {dark:boolean}) {
  const root = useRef<HTMLElement>(null);
  const reader = useRef<Controller | null>(null);
  const paperGroup = useId();
  const [mode, setMode] = useState("当前");
  const [hover, setHover] = useState<FanframeComfortBg | null>(null);
  const selected = hover ?? prefs.comfortBg;
  const bg = selected === "auto" ? null : backgrounds[selected];
  const sample = hover || mode === "当前" ? null : mode === "深色" ? FANFRAME_DARK_THEME : FANFRAME_LIGHT_THEME;
  const theme = sample?.appearance ?? bg?.polarity ?? (dark ? "dark" : "light");
  const paper = sample?.colors.background ?? bg?.bg ?? colors.surface0;
  const ink = sample?.colors.foreground ?? bg?.ink ?? (dark ? colors.foreground : FANFRAME_LIGHT_THEME.colors.foreground);
  useEffect(() => () => {
    reader.current?.destroy();
    reader.current = null;
  }, []);
  useEffect(() => {
    if (!root.current) return;
    const options = { ...readerOptions(prefs), theme };
    if (reader.current) reader.current.update(options);
    else reader.current = mount(root.current, {...options, observe:false});
  }, [prefs, theme]);
  return <div className="ff-preview">
    <div className="ff-field">实时预览
      <div className="ff-choices" role="group" aria-label="预览底色">
        {["当前","深色","浅色"].map(m => <button type="button" key={m}
          aria-pressed={m===mode} onClick={() => setMode(m)}>{m}</button>)}
      </div>
    </div>
    <div className="ff-papers">
      <div>阅读背景 <span>{papers[selected]}</span></div>
      <div role="radiogroup" aria-label="阅读背景" onPointerLeave={() => setHover(null)}>
        {(Object.keys(papers) as FanframeComfortBg[]).map(id =>
          <input key={id} type="radio" name={paperGroup} value={id} aria-label={papers[id]} checked={id === prefs.comfortBg}
            style={{"--swatch": id === "auto" ? "linear-gradient(135deg,#f3f5f8 50%,#24272e 50%)" : backgrounds[id].bg} as CSSProperties}
            onPointerEnter={event => { if (event.pointerType === "mouse") setHover(id); }}
            onClick={() => { setMode("当前"); setHover(null); }}
            onChange={() => onChange({comfortBg:id})}/>
        )}
      </div>
    </div>
    <article ref={root} tabIndex={0} aria-label="试读文字" style={{
      "--xhl-ink":ink, "--xhl-surface":paper, "--xhl-rule":bg && !sample ? bg.rule : undefined,
    } as CSSProperties}>
      <h3>夜航手记</h3>
      <p>观测记录：翻开《星图》，在北方找到 Polaris（北极星）。等了 12 分钟，云层终于散开。</p>
      <p>然而，最亮的那颗星并不在正北方。对照<a href="https://zh.wikipedia.org/wiki/北极星" target="_blank" rel="noreferrer">星位资料</a>，再向东看。</p>
      <blockquote><p>“灯暗了，星星就亮了。”</p></blockquote>
    </article>
    {!available() && <div>当前环境仅显示基础排版。</div>}
  </div>;
}

// Keep the reader intact during exit. With reduced motion there are no transitions to await.
function Fold({open, children}: {open:boolean; children:ReactNode}) {
  const panel = useRef<HTMLDivElement>(null);
  const [present, setPresent] = useState(open);
  useEffect(() => {
    if (open) { setPresent(true); return; }
    const node = panel.current as {getAnimations?: () => {finished:Promise<unknown>}[]} | null;
    let cancelled = false;
    const animations = node?.getAnimations?.() ?? [];
    Promise.allSettled(animations.map(a => a.finished)).then(() => {
      if (!cancelled) setPresent(false);
    });
    return () => { cancelled = true; };
  }, [open]);
  return <div className="ff-fold" ref={panel} inert={!open} data-open={open}>
    <div>{(open || present) && children}</div>
  </div>;
}

export function ReaderSettings({ prefs:p, colors:c, onChange:save }: Props) {
  const [group, selectGroup] = useState<typeof groups[number]>("配色");
  const dark = (parseOpaqueColorLuminance(c.surface0) ?? 0) < .5;
  const vars = {
    "--ink": c.foreground, "--muted": c.foregroundMuted, "--line": c.border, "--paper": c.surface0,
    "--panel": c.surface1, "--accent": dark ? "#b9cee0" : "#405f76",
    "--wash": dark ? "#343941" : "#e4e8eb", colorScheme: dark ? "dark" : "light",
  } as CSSProperties;
  const enabled = p.xhighlightTrial;
  return <div className="ff-reader" style={vars} data-motion={p.smoothMotion}>
    <style>{readerStyles}</style>
    <Switch label="xHighLight" checked={enabled} change={xhighlightTrial => save({xhighlightTrial})}>
      <Wordmark/>
      <span className="ff-state">{enabled ? "启用" : "关闭"}</span>
    </Switch>
    <Fold open={enabled}>
      <div className="ff-workbench">
        <Preview prefs={p} dark={dark} colors={c} onChange={save}/>
        <div className="ff-tools">
          <div className="ff-choices" role="group" aria-label="阅读选项">
            {groups.map(g => <button key={g} type="button" aria-pressed={group===g} onClick={() => selectGroup(g)}>{g}</button>)}
          </div>
          <div className="ff-controls" key={group}>
            {group==="配色" && <>
              <Choice label="阅读风格" value={p.xhighlightPreset} options={{
                hierarchy:"突出句首", adaptive:"三档明暗交替", "adaptive-v2":"两档明暗交替",
                "two-tone":"逐句交替", numbers:"只标数字和括号",
              }} change={xhighlightPreset => save({xhighlightPreset})}/>
              <Tint label="色彩浓淡" value={p.xhighlightChromaScale} max={1.5} initial={DEFAULT_PREFS.xhighlightChromaScale} step={.05}
                change={xhighlightChromaScale => save({xhighlightChromaScale})}/>
              <Tint label="整体色调" value={p.xhighlightHueShift} max={.99} initial={DEFAULT_PREFS.xhighlightHueShift} step={.01}
                change={xhighlightHueShift => save({xhighlightHueShift})}/>
              <Switch label="互换冷暖" checked={p.xhighlightHueMirror} change={xhighlightHueMirror => save({xhighlightHueMirror})}/>
            </>}
            {group==="排版" && <>
              <Choice label="字体" value={p.xhighlightVoice} options={{kaiti:"引文用楷体", sans:"统一用黑体", auto:"跟随应用"}}
                change={xhighlightVoice => save({xhighlightVoice})}/>
              <Choice label="行距" value={p.xhighlightScale} options={{balanced:"适中", compact:"紧凑",relaxed:"舒展",auto:"自动"}}
                change={xhighlightScale => save({xhighlightScale})}/>
              <div className="ff-options" role="group" aria-label="段落样式">
                <Switch label="突出标题和引文" checked={p.xhighlightBlockHierarchy} change={xhighlightBlockHierarchy => save({xhighlightBlockHierarchy})}/>
                <Switch label="段落分隔线" checked={p.xhighlightDividers} change={xhighlightDividers => save({xhighlightDividers})}/>
              </div>
              <div className="ff-options" role="group" aria-label="阅读提示">
                <Switch label="突出段首提示" checked={p.xhighlightAnchors} change={xhighlightAnchors => save({xhighlightAnchors})}/>
                <Switch label="标出转折和条件" checked={p.xhighlightCues} change={xhighlightCues => save({xhighlightCues})}/>
                <Switch label="逐句聚光" checked={p.xhighlightLamp} change={xhighlightLamp => save({xhighlightLamp})}/>
              </div>
            </>}
            {group==="数字" && <>
              <Switch label="数字颜色向外延伸" checked={p.xhighlightNumberBleed} change={xhighlightNumberBleed => save({xhighlightNumberBleed})}/>
              <Choice label="向两侧延伸" disabled={!p.xhighlightNumberBleed} value={String(p.xhighlightNumberBleedRadius)}
                options={Object.fromEntries([.25,.5,.75,1,1.25,1.5,1.75,2,2.5].map(n => [n,n+" 字宽"]))}
                change={v => save({xhighlightNumberBleedRadius:Number(v)})}/>
              <Choice label="邻字颜色浓淡" disabled={!p.xhighlightNumberBleed} value={String(p.xhighlightNumberBleedStrength)}
                options={Object.fromEntries([20,40,60,80,100,120,150].map(n => [n/100,n+"%"]))}
                change={v => save({xhighlightNumberBleedStrength:Number(v)})}/>
            </>}
          </div>
        </div>
      </div>
      <details>
        <summary>{group}与阅读说明</summary>
        <dl>
          <dt>阅读背景</dt><dd>悬停试色，点选后应用到聊天。深色和浅色只用于对照，点「当前」返回已选背景。</dd>
          {guide[group].map(([term,help]) => <div key={term}><dt>{term}</dt><dd>{help}</dd></div>)}
        </dl>
      </details>
    </Fold>
  </div>;
}
