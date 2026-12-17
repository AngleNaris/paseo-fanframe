export const readerStyles = `
.ff-reader {
  container-type:inline-size; width:100%; min-width:0; font:14px/1.55 "Microsoft YaHei UI",system-ui,sans-serif;
  color:var(--ink); background:var(--panel); accent-color:var(--accent);
  --ease:cubic-bezier(.2,.7,.25,1); --quick:140ms; --fold:200ms;
}
.ff-reader *, .ff-reader *::before {box-sizing:border-box}
.ff-reader :is(button,select,input,summary) {
  cursor:pointer; font:inherit; color:inherit; border-radius:0;
  transition:color var(--quick), background-color var(--quick), border-color var(--quick), opacity var(--quick);
}
.ff-reader button {margin:0; border:0; padding:0; background:none}
.ff-reader :is(button,select,input,article,summary):focus-visible {
  outline:none; border-color:var(--accent);
}
.ff-reader .ff-field:has(:disabled) {opacity:.6}
.ff-reader :disabled {cursor:default}
.ff-reader .ff-field {display:flex; width:100%; gap:8px; align-items:center; justify-content:space-between; min-height:36px; transition:opacity var(--quick)}
.ff-reader select {min-width:0; width:55%; min-height:32px; background:var(--paper); border:1px solid var(--line); padding:2px 8px}
.ff-reader select:enabled:hover {border-color:var(--muted)}
.ff-reader option {background:var(--paper);color:var(--ink)}
@supports (appearance:base-select) {
  .ff-reader select,.ff-reader select::picker(select) {appearance:base-select}
  .ff-reader select {align-items:center}
  .ff-reader select::picker-icon {color:var(--muted); transition:transform var(--quick) var(--ease)}
  .ff-reader select:open::picker-icon {transform:rotate(180deg)}
  .ff-reader select::picker(select) {
    color:var(--ink); background:var(--paper); border:1px solid var(--line); padding:3px;
    opacity:0; transform:translateY(-3px); transition:opacity var(--quick), transform var(--quick) var(--ease),
      display var(--quick) allow-discrete,overlay var(--quick) allow-discrete;
  }
  .ff-reader select:open::picker(select) {opacity:1;transform:none}
  @starting-style { .ff-reader select:open::picker(select) {opacity:0;transform:translateY(-3px)} }
  .ff-reader option {padding:6px 8px;transition:background-color var(--quick)}
  .ff-reader option:is(:checked,:hover,:focus-visible) {background:var(--wash);color:var(--ink)}
}
.ff-reader button.ff-sigil {
  width:100%; display:flex; align-items:center; gap:12px; padding:6px 18px; min-height:64px; color:#d6dde5;
  background-color:#171b21;
  background-image:repeating-linear-gradient(125deg,#ffffff06 0 1px,transparent 1px 4px);
}
.ff-reader button.ff-sigil:is(:hover,:focus-visible) {background-color:#20262e}
.ff-wordmark {display:block;width:min(52%,174px);flex-shrink:0}
.ff-state {margin-left:auto; font-size:13px; min-width:2em}
.ff-toggle {width:36px;height:20px;display:flex;align-items:center;flex:none; background:#69717b;padding:3px;
  transition:background-color var(--quick), filter var(--quick)}
.ff-toggle::before {content:"";width:14px;height:14px;background:#fff;transition:transform var(--fold) var(--ease)}
.ff-reader [aria-checked=true] .ff-toggle {background:#527790}
.ff-reader [aria-checked=true] .ff-toggle::before {transform:translateX(16px)}
.ff-reader .ff-sigil[aria-checked=true] .ff-toggle {background:#86a6be}
.ff-reader button[role=switch]:is(:hover,:focus-visible) .ff-toggle {filter:brightness(1.16)}
.ff-reader .ff-field:is(button:hover,button:focus-visible) {color:var(--accent)}
.ff-fold {display:grid;grid-template-rows:0fr;opacity:0;visibility:hidden;
  transition:grid-template-rows var(--fold) var(--ease), opacity var(--quick),visibility 0s var(--fold)}
.ff-fold[data-open=true] {grid-template-rows:1fr;opacity:1;visibility:visible;transition-delay:0s}
.ff-fold>div {min-height:0;overflow:clip}
.ff-workbench {display:grid;grid-template-columns:minmax(0,1.12fr) minmax(0,1fr);gap:22px;padding:18px}
.ff-preview,.ff-tools {min-width:0}
.ff-preview {align-self:start;container-type:inline-size}
.ff-preview>.ff-field {font-weight:600;min-height:34px;margin-bottom:12px}
.ff-papers {display:flex;align-items:center;gap:12px;min-height:38px;margin-bottom:10px}
.ff-papers span {font-size:13px;color:var(--muted);margin-left:5px}
.ff-papers [role=radiogroup] {display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:3px;flex:1}
.ff-reader .ff-papers input {appearance:none;margin:0;display:block;width:100%;min-width:0;height:28px;padding:3px;border:1px solid transparent;background:none}
.ff-papers input::before {content:"";display:block;width:100%;height:100%;background:var(--swatch);
  border:1px solid #868c954f;transition:transform var(--quick) var(--ease)}
.ff-reader .ff-papers input:checked {border-color:var(--ink)}
.ff-reader .ff-papers input:is(:hover,:focus-visible) {border-color:var(--accent)}
.ff-papers input:is(:hover,:focus-visible)::before {transform:scale(.89)}
.ff-papers input:active::before {transform:scale(.78)}
.ff-preview article {
  padding:14px 16px; border:1px solid var(--line);font-size:16px;line-height:1.8;overflow-wrap:anywhere;
  background-color:var(--xhl-surface);color:var(--xhl-ink);
  transition:color var(--quick),background-color var(--quick),border-color var(--quick);
  --ff-md-h3:var(--xhl-h3); --ff-ink-blue:var(--xhl-link-ink);
  --ff-md-quote:var(--xhl-quote-ink); --ff-md-quote-bg:var(--xhl-quote-fill);
  --xhl-div-line:color-mix(in srgb,var(--xhl-ink) 28%,transparent);
  --xhl-div-dot:color-mix(in srgb,var(--xhl-ink) 56%,transparent);
  --xhl-orn-fill:var(--xhl-surface);
}
.ff-preview :where(h3,p,blockquote) {margin:0}
.ff-preview :where(p + p,blockquote) {margin-top:10px}
.ff-preview h3 {color:var(--xhl-h3);font-size:1.15em}
.ff-preview a {white-space:nowrap;color:var(--xhl-link-ink);text-underline-offset:3px}
.ff-choices {display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:4px}
.ff-reader .ff-choices button {font-size:13px;line-height:1.5;min-height:34px;background:var(--paper);border:1px solid var(--line)}
.ff-reader .ff-preview .ff-choices button {min-height:30px;padding:0 10px;font-weight:400}
.ff-reader .ff-choices [aria-pressed=true] {color:var(--ink);border-color:var(--muted);background:var(--wash);font-weight:600}
.ff-reader .ff-choices button:is(:hover,:focus-visible) {background:var(--wash);border-color:var(--accent)}
.ff-controls {display:flex;flex-direction:column;gap:6px;animation:ff-reveal var(--fold) var(--ease)}
@keyframes ff-reveal {from {opacity:0;transform:translateY(3px)} to {opacity:1;transform:none}}
.ff-tools>.ff-choices {margin-bottom:12px}
.ff-controls>.ff-field {min-height:38px}
.ff-options {padding-top:6px; border-top:1px solid var(--line)}
.ff-tint .ff-field {justify-content:flex-start}
.ff-tint span {margin-left:auto;color:var(--accent);font-variant-numeric:tabular-nums}
.ff-reader .ff-tint button {color:var(--accent);font-size:12px;padding:4px 6px;animation:ff-reveal var(--quick) var(--ease)}
.ff-tint button:hover {background:var(--wash)}
.ff-tint input {display:block;appearance:none;width:100%;margin:0;height:26px;
  --rail:linear-gradient(90deg,var(--muted),var(--accent)); background:var(--rail) center/100% 4px no-repeat}
.ff-tint input[data-tone=true] {--rail:linear-gradient(90deg,#ca838a,#d9b779,#83c28e,#70c6d6,#9d99de,#d590bd,#ca838a)}
.ff-tint input::-webkit-slider-thumb {appearance:none;width:12px;height:16px;background:var(--accent);border:2px solid var(--panel);transition:transform var(--quick) var(--ease)}
.ff-tint input::-moz-range-thumb {width:10px;height:14px;background:var(--accent);border:2px solid var(--panel);border-radius:0;transition:transform var(--quick) var(--ease)}
.ff-tint input:is(:hover,:focus-visible)::-webkit-slider-thumb {transform:scaleY(1.25)}
.ff-tint input:is(:hover,:focus-visible)::-moz-range-thumb {transform:scaleY(1.25)}
.ff-tint input:active::-webkit-slider-thumb {transform:scaleY(1.4)}
.ff-reader details {border-top:1px solid var(--line);font-size:13px}
.ff-reader summary {display:flex;align-items:center;gap:10px;padding:10px 18px;color:var(--accent);list-style:none}
.ff-reader summary::before {content:"";width:7px;height:7px;border:solid currentColor;border-width:1px 1px 0 0;transform:rotate(45deg);transition:transform var(--fold) var(--ease)}
.ff-reader details[open] summary::before {transform:rotate(135deg)}
.ff-reader summary:is(:hover,:focus-visible),.ff-reader .ff-tint button:focus-visible {background:var(--wash)}
@supports (interpolate-size:allow-keywords) {
  .ff-reader details::details-content {interpolate-size:allow-keywords;block-size:0;opacity:0;overflow:clip;
    transition:block-size var(--fold) var(--ease),opacity var(--quick),content-visibility var(--fold) allow-discrete}
  .ff-reader details[open]::details-content {block-size:auto;opacity:1}
}
.ff-reader dl {margin:0;padding:0 18px 12px;display:grid;grid-template-columns:auto 1fr;gap:8px 16px}
.ff-reader dl>div {display:contents}
.ff-reader dd {margin:0;color:var(--muted);line-height:1.7}
@container (max-width:630px) {
  .ff-workbench {grid-template-columns:minmax(0,1fr);gap:16px;padding:14px}
}
@container (max-width:460px) {
  .ff-reader button.ff-sigil {padding:6px 14px;gap:8px;min-height:56px}
  .ff-reader dl {grid-template-columns:1fr;gap:4px}
  .ff-reader dd {margin-bottom:6px}
}
@container (max-width:338px) {
  .ff-papers {display:block}
  .ff-papers [role=radiogroup] {margin-top:6px}
}
.ff-reader[data-motion=false] {--quick:0s;--fold:0s}
@media (prefers-reduced-motion:reduce) {
  .ff-reader {--quick:0s;--fold:0s}
  .ff-reader .ff-controls,.ff-reader .ff-tint button {animation:none}
}
`;
