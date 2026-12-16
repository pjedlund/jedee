// Tweak panel UI, injected into every page by server.js. Lives in a shadow root so site CSS and panel CSS never meet.
const PAGE = location.pathname;
const [tokens, saved, savedScale, savedRamp, savedShadows, system, savedCoverCard, savedCluster] = await Promise.all([fetch('/__tweaks/tokens').then(r => r.json()), fetch(`/__tweaks/list?page=${encodeURIComponent(PAGE)}`).then(r => r.json()), fetch('/__tweaks/scale').then(r => r.json()), fetch('/__tweaks/ramp').then(r => r.json()), fetch('/__tweaks/shadows').then(r => r.json()), fetch('/__tweaks/system').then(r => r.json()), fetch('/__tweaks/cover-card').then(r => (r.ok ? r.json() : null)).catch(() => null), fetch('/__tweaks/cluster-space').then(r => (r.ok ? r.json() : null)).catch(() => null)]);
let entries = saved; // [{selector, label, text, width, tweaks: {prop: {from, to, token, delta?}}, note}]
let current = null; // {entry, el}

// --- Helpers: resolve tokens to what they are at this window width, turn any CSS color into hex.
const probe = document.createElement('div');
document.body.append(probe);
const resolvePx = cssVar => {
  probe.style.cssText = `position:absolute;visibility:hidden;width:var(${cssVar})`;
  return parseFloat(getComputedStyle(probe).width);
};
const ctx = Object.assign(document.createElement('canvas'), {width: 1, height: 1}).getContext('2d', {willReadFrequently: true});
const toHex = color => {
  ctx.clearRect(0, 0, 1, 1);
  ctx.fillStyle = '#000';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
  return a === 0 ? null : '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('');
};
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const isColor = v => /^(#|rgb|hsl|hwb|lab|lch|oklab|oklch|color\()/.test(v || '');

// --- Contrast, the WCAG 2.2 way: 4.5:1 for text, 3:1 for large text (24px, or 18.66px bold) and for graphics like the logo mark.
const toRgba = color => {
  ctx.clearRect(0, 0, 1, 1);
  ctx.fillStyle = 'rgb(0 0 0 / 0)';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
  return [r, g, b, a / 255];
};
const over = ([r, g, b, a], [R, G, B]) => [r * a + R * (1 - a), g * a + G * (1 - a), b * a + B * (1 - a), 1];
const luminance = c => c.slice(0, 3).map(v => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
// Walks up to the first solid background, blending any see-through ones on the way; null when an image or gradient is in the way.
const backdrop = el => {
  const layers = [];
  for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
    const cs = getComputedStyle(e);
    if (cs.backgroundImage !== 'none') return null;
    const c = toRgba(cs.backgroundColor);
    if (c[3] > 0) layers.push(c);
    if (c[3] === 1) break;
  }
  return layers.reverse().reduce((acc, c) => over(c, acc), [255, 255, 255, 1]);
};
const hasText = el => [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
const contrastFor = el => {
  if (!(el instanceof SVGElement) && !hasText(el) && el.querySelector('svg')) el = el.querySelector('svg');
  const cs = getComputedStyle(el);
  const graphic = el instanceof SVGElement;
  if (!graphic && !hasText(el)) return null;
  // Lines have no fill area, so a fill color on them means nothing; their stroke is what you see.
  const paint = graphic ? (isColor(cs.fill) && !/^(line|polyline)$/.test(el.localName) ? cs.fill : cs.stroke) : cs.color;
  if (!isColor(paint)) return null;
  const bg = backdrop(graphic ? el.closest('svg').parentElement : el);
  if (!bg) return {ratio: null, needs: null, kind: 'text', note: 'background is an image or gradient — check by eye'};
  const size = parseFloat(cs.fontSize);
  const large = size >= 24 || (size >= 18.66 && +cs.fontWeight >= 700);
  const [l1, l2] = [luminance(over(toRgba(paint), bg)), luminance(bg)].sort((a, b) => b - a);
  const ratio = Math.round(((l1 + 0.05) / (l2 + 0.05)) * 100) / 100;
  const needs = graphic || large ? 3 : 4.5;
  return {ratio, needs, kind: graphic ? 'graphic' : large ? 'large text' : 'text', pass: ratio >= needs};
};
// ⚠ The pointer is still over an element right after it's picked, so its :hover colors would be read as its own; read with hover and active rules switched off.
let hoverRules = null;
const collectHover = () => {
  const out = [];
  const walk = rules => { for (const r of rules) { if (r.selectorText && /:(hover|active)\b/.test(r.selectorText)) out.push({r, sel: r.selectorText}); if (r.cssRules) walk(r.cssRules); } };
  for (const sheet of document.styleSheets) { try { walk(sheet.cssRules); } catch {} }
  return out;
};
// ⚠ Transitions go off too, or a read lands mid-fade between the hover color and the resting one.
const noTransition = Object.assign(document.createElement('style'), {textContent: '*, *::before, *::after { transition: none !important; }'});
const atRest = fn => {
  hoverRules ??= collectHover();
  document.head.append(noTransition);
  // :not(*) never matches, so a:hover stops applying, and :not(:hover) keeps matching as it does at rest.
  for (const h of hoverRules) h.r.selectorText = h.sel.replace(/:(hover|active)\b/g, ':not(*)');
  try { return fn(); } finally {
    for (const h of hoverRules) h.r.selectorText = h.sel;
    // Settle back to the hover state while transitions are still off, so the read never sets off a fade on the page.
    void document.documentElement.offsetWidth;
    noTransition.remove();
  }
};
const theme = () => document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
const describe = c => (!c ? '' : c.ratio === null ? c.note : `${c.ratio}:1, needs ${c.needs} for ${c.kind} — ${c.pass ? 'passes' : 'FAILS'} AA`);

const closest = (list, value, distance, show) => {
  const best = list.reduce((a, t) => (distance(t, value) < distance(a, value) ? t : a), list[0]);
  const exact = distance(best, value) < 0.5;
  return `${exact ? '= ' : ''}${best.name} (${show(best)})`;
};
const nearColor = hex => closest(tokens.colors.filter(t => /^#[0-9a-f]{6}$/i.test(t.value)), hex, (t, v) => Math.hypot(...rgb(t.value.toLowerCase()).map((c, i) => c - rgb(v)[i])), t => t.value.toLowerCase());
const nearPx = file => px => px <= 0 ? 'none' : closest(tokens[file].map(t => ({...t, px: resolvePx(t.cssVar)})), px, (t, v) => Math.abs(t.px - v), t => `${Math.round(t.px * 10) / 10}px`);
const nearNumber = file => n => closest(tokens[file], n, (t, v) => Math.abs(t.value - v) * 100, t => t.value);

// --- Quarter-line steps. ⚠ --line is fluid (27px on a phone, 36–39px on a laptop), so read it at the current width, never hard-code it.
const quarterOf = el => (parseFloat(getComputedStyle(el).getPropertyValue('--line')) || parseFloat(getComputedStyle(document.body).getPropertyValue('--line')) || 24) / 4;
const LINE_STEPS = {1: '--line-quarter', 2: '--line-half', 3: '--line-3q', 4: '--line', 6: '--line-1h', 8: '--line-2'};
// ⚠ No spaces: apply() reads a saved value up to its first space.
const quarterCss = q => (q === 0 ? '0' : LINE_STEPS[q] ? `var(${LINE_STEPS[q]})` : `calc(${q / 4}*var(--line))`);
const quarterWords = q => `${q} quarter line${q === 1 ? '' : 's'}${q && q % 4 === 0 ? ` = ${q / 4} line${q === 4 ? '' : 's'}` : ''}`;
const MODES_KEY = 'tweakSpacingModes';
const modes = JSON.parse(sessionStorage.getItem(MODES_KEY) || '{}');
const modeOf = prop => modes[prop] || 'lines';

// The site's theme-aware shadow names (variables.css), weakest to strongest.
const SHADOWS = ['--shadow-low', '--shadow', '--shadow-high'];

// --- Which controls an element gets. `read` gives today's value as a number; `css` turns a slider number into CSS.
const px = v => `${Math.round(v * 10) / 10}px`;
const controlsFor = el => {
  const cs = getComputedStyle(el);
  const n = v => parseFloat(v) || 0;
  const list = [];
  const color = (prop, read) => {
    const hex = isColor(read) && toHex(read);
    if (hex) list.push({group: 'Color', prop, kind: 'color', base: hex});
  };
  // ⚠ SVG shapes are painted by fill/stroke, not color, so the logo mark needs these.
  if (el instanceof SVGElement) {
    color('fill', cs.fill);
    color('stroke', cs.stroke);
  } else if (el.querySelector('svg')) {
    const svg = getComputedStyle(el.querySelector('svg'));
    // currentColor icons already follow the color slider; only a hard-coded fill needs its own.
    if (toHex(svg.fill) !== toHex(cs.color)) color('svg fill', svg.fill);
  }
  // Boxy things (images, panels, cards) get edge controls even with no border today, so a border or shadow can be tried.
  const boxy = /^(img|picture|video|svg|canvas|iframe|figure)$/.test(el.localName) || toHex(cs.backgroundColor) || cs.boxShadow !== 'none' || n(cs.borderTopLeftRadius) > 0;
  color('color', cs.color);
  color('background-color', cs.backgroundColor);
  if (n(cs.borderTopWidth) > 0 || boxy) color('border-color', cs.borderTopColor);

  const length = (group, prop, value, near, max = Math.max(64, Math.ceil(value * 3))) => list.push({group, prop, kind: 'range', value, min: 0, max, step: 1, css: px, label: px, near});
  // Up-and-down spacing is a rhythm value, so it moves in quarter lines (with a px switch); side spacing stays in px.
  const rhythm = () => (list.at(-1).rhythm = true);
  length('Spacing', 'padding-block', n(cs.paddingTop), nearPx('spacing')); rhythm();
  length('Spacing', 'padding-inline', n(cs.paddingLeft), nearPx('spacing'));
  length('Spacing', 'margin-block-start', n(cs.marginTop), nearPx('spacing')); rhythm();
  length('Spacing', 'margin-block-end', n(cs.marginBottom), nearPx('spacing')); rhythm();
  // A grid's or a column flexbox's row gap is up-and-down; a row flexbox's gap is sideways.
  if (/grid/.test(cs.display) || (/flex/.test(cs.display) && /column/.test(cs.flexDirection))) { length('Spacing', 'row-gap', n(cs.rowGap), nearPx('spacing')); rhythm(); }
  else if (/flex/.test(cs.display)) length('Spacing', 'gap', n(cs.rowGap), nearPx('spacing'));

  // Icons and images are sized by width and height, not font-size, so they get a size slider instead; type sliders mean nothing on an SVG shape.
  const sizeTarget = el instanceof SVGElement || /^(img|video|canvas)$/.test(el.localName) || (!hasText(el) && el.querySelector('svg')) ? sizeTargetOf(el) : null;
  if (sizeTarget) {
    const w = Math.round(sizeTarget.getBoundingClientRect().width * 10) / 10;
    length('Size', 'size', w, sizeTarget instanceof SVGElement ? nearPx('textSizes') : null, Math.max(64, Math.ceil(w * 3)));
  }
  if (!(el instanceof SVGElement)) {
    const size = n(cs.fontSize);
    length('Type', 'font-size', size, nearPx('textSizes'), Math.max(120, size * 2));
    const ratio = cs.lineHeight === 'normal' ? 1.2 : Math.round((n(cs.lineHeight) / size) * 100) / 100;
    list.push({group: 'Type', prop: 'line-height', kind: 'range', value: ratio, min: 0.8, max: 2.4, step: 0.01, css: String, label: String, near: nearNumber('textLeading')});
    list.push({group: 'Type', prop: 'font-weight', kind: 'range', value: n(cs.fontWeight), min: 100, max: 900, step: 100, css: String, label: String, near: nearNumber('textWeights')});
  }

  length('Shape', 'border-radius', n(cs.borderTopLeftRadius), nearPx('borderRadius'), 48);
  if (n(cs.borderTopWidth) > 0 || boxy) {
    length('Shape', 'border-width', n(cs.borderTopWidth), nearPx('borderWidth'), 12);
    // ⚠ A width does nothing while border-style is none, so a border added from nothing also gets style solid, recorded as its own tweak.
    if (cs.borderTopStyle === 'none') list.at(-1).also = (v, entry) => {
      if (v > 0) { el.style.setProperty('border-style', 'solid', 'important'); changed(entry, 'border-style', 'none', 'solid'); }
      else { el.style.removeProperty('border-style'); delete entry.tweaks['border-style']; }
    };
  }
  if (boxy) {
    // Shadow steps through the site's shadow tokens, weakest to strongest; "as is" keeps a shadow that matches none of them.
    const opts = ['none', ...SHADOWS.map(s => `var(${s})`)];
    const resolved = opts.map(o => { probe.style.cssText = `box-shadow:${o}`; return getComputedStyle(probe).boxShadow; });
    let idx = resolved.indexOf(cs.boxShadow);
    if (idx < 0) { opts.splice(1, 0, 'as is'); idx = 1; }
    const css = i => (opts[i] === 'as is' ? cs.boxShadow : opts[i]);
    list.push({group: 'Shape', prop: 'box-shadow', kind: 'range', value: idx, min: 0, max: opts.length - 1, step: 1, css, label: i => opts[i], fromLabel: l => Math.max(0, opts.indexOf(l)), near: null});
  }
  if (cs.maxWidth !== 'none') length('Shape', 'max-inline-size', n(cs.maxWidth), null, Math.max(2000, n(cs.maxWidth) * 2));
  return list;
};

// --- Applying tweaks to the page.
// A key like "svg fill" is the fill of the svg inside the picked element (the logo's link, say).
const targetOf = (el, key) => (key.startsWith('svg ') ? [el.querySelector('svg') || el, key.slice(4)] : [el, key]);
// "size" is the whole icon or image: the svg a picked shape sits in, or the svg inside a picked icon button.
const sizeTargetOf = el => (el instanceof SVGElement ? el.closest('svg') : /^(img|video|canvas)$/.test(el.localName) ? el : el.querySelector('svg')) || el;
const setStyle = (el, key, value) => {
  if (key === 'size') {
    // Width only, height from the shape's own proportions; ⚠ block-size must be overridden too, as the site's CSS sets it alongside the width.
    const t = sizeTargetOf(el);
    t.style.setProperty('inline-size', value, 'important');
    t.style.setProperty('block-size', 'auto', 'important');
    return;
  }
  const [t, prop] = targetOf(el, key);
  t.style.setProperty(prop, value, 'important');
};
const clearStyle = (el, key) => {
  if (key === 'size') { const t = sizeTargetOf(el); t.style.removeProperty('inline-size'); t.style.removeProperty('block-size'); return; }
  const [t, prop] = targetOf(el, key);
  t.style.removeProperty(prop);
};
const apply = (el, entry) => {
  for (const [key, t] of Object.entries(entry.tweaks)) setStyle(el, key, t.to.replace(/ .*/, ''));
};
const unapply = (el, entry) => Object.keys(entry.tweaks).forEach(key => clearStyle(el, key));
const find = entry => { try { return document.querySelector(entry.selector); } catch { return null; } };

// --- Describing an element so both the page and the notes file can find it again.
const selectorFor = el => {
  const parts = [];
  for (; el && el !== document.body; el = el.parentElement) {
    // ⚠ Inlined SVGs repeat their ids (the logo's #shape), so only a unique id is a safe anchor.
    if (el.id && document.querySelectorAll(`#${CSS.escape(el.id)}`).length === 1) { parts.unshift(`#${CSS.escape(el.id)}`); return parts.join(' > '); }
    const same = [...el.parentElement.children].filter(c => c.localName === el.localName);
    parts.unshift(same.length > 1 ? `${el.localName}:nth-of-type(${same.indexOf(el) + 1})` : el.localName);
  }
  return ['body', ...parts].join(' > ');
};
const ownLabel = el => el.localName + [...el.classList].filter(c => /^[\w-]/.test(c)).slice(0, 3).map(c => `.${c}`).join('');
const labelFor = el => {
  const svg = el instanceof SVGElement && el.closest('svg');
  return svg ? [svg.parentElement, svg, el !== svg && el].filter(Boolean).map(ownLabel).join(' › ') : ownLabel(el);
};
const textFor = el => { const t = (el.textContent || '').trim().replace(/\s+/g, ' '); return t.length > 40 ? t.slice(0, 40) + '…' : t; };

// --- Panel markup.
const host = document.createElement('div');
host.id = 'tweak-panel-host';
document.body.append(host);
const shadow = host.attachShadow({mode: 'open'});
shadow.innerHTML = `
<style>
  :host {
    all: initial;
    --tp-bg: #fbfbfa; --tp-surface: #f0f0ee; --tp-text: #1d1f22; --tp-muted: #62666c; --tp-line: #dcdcd8;
    --tp-accent: var(--color-accent-text, #b84e0f); --tp-on-accent: #fff; --tp-ok: #e6f2e7; --tp-ok-text: #1f5a28; --tp-fail: #fbe5e3; --tp-fail-text: #a3221a;
    --tp-shadow: 0 0 0 1px rgb(0 0 0 / .06), -8px 0 24px rgb(0 0 0 / .1);
    --tp-mark: #c45500; --tp-mark-fail: #d0261d;
    --tp-zone-ok: #3a9a52; --tp-zone-fail: #d0261d;
  }
  :host([data-dark]) {
    --tp-bg: #1b1d21; --tp-surface: #26292e; --tp-text: #e3e5e8; --tp-muted: #9a9ea5; --tp-line: #33363c;
    --tp-accent: var(--color-accent-text, #f08a4b); --tp-on-accent: #1b1d21; --tp-ok: #1d3322; --tp-ok-text: #9fd6a8; --tp-fail: #3d1e1c; --tp-fail-text: #ffaaa3;
    --tp-shadow: 0 0 0 1px rgb(255 255 255 / .06), -8px 0 24px rgb(0 0 0 / .5);
    --tp-mark: #f08a4b; --tp-mark-fail: #ff5a4f;
    --tp-zone-ok: #5cc272; --tp-zone-fail: #ff5a4f;
  }
  .panel { position: fixed; inset-block: 0; inset-inline-end: 0; z-index: 2147483647; inline-size: 340px; display: flex; flex-direction: column; background: var(--tp-bg); color: var(--tp-text); font: 13px/1.45 system-ui, sans-serif; box-shadow: var(--tp-shadow); color-scheme: light; accent-color: var(--color-accent, var(--tp-accent)); }
  :host([data-dark]) .panel { color-scheme: dark; }
  .panel[hidden], [hidden] { display: none !important; }
  header { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; padding: 10px 12px; border-block-end: 1px solid var(--tp-line); }
  header strong { margin-inline-end: auto; font-size: 14px; }
  footer { padding: 8px 12px; border-block-start: 1px solid var(--tp-line); font-size: 11px; color: var(--tp-muted); overflow-wrap: anywhere; }
  .body { overflow-y: auto; flex: 1; padding: 0 12px 12px; scrollbar-width: thin; }
  h3 { font-size: 10.5px; font-weight: 600; text-transform: uppercase; letter-spacing: .07em; color: var(--tp-muted); margin: 16px 0 4px; }
  .el-label { font-family: ui-monospace, monospace; font-size: 12px; overflow-wrap: anywhere; margin-block-start: 12px; }
  .el-text { color: var(--tp-muted); font-size: 12px; }
  .ctl { display: grid; grid-template-columns: 1fr auto; gap: 0 6px; padding-block: 5px; }
  .ctl.changed .prop { color: var(--tp-accent); font-weight: 600; }
  .prop { font-family: ui-monospace, monospace; font-size: 12px; }
  .val { font-size: 12px; text-align: end; font-variant-numeric: tabular-nums; }
  .ctl:has(.mode) { grid-template-columns: 1fr auto auto; }
  .mode { font-size: 10.5px; padding: 0 6px; border-radius: 4px; align-self: center; }
  .rhythm-toggle { display: block; font-size: 11.5px; margin-block-end: 2px; }
  .ctl input[type=range] { grid-column: 1 / -1; inline-size: 100%; margin: 3px 0 1px; }
  .near { grid-column: 1 / -1; font-size: 11px; color: var(--tp-muted); }
  .ctl:not(.changed) .prop .link { display: none; }
  .scale { margin-block-start: 12px; padding: 8px 10px; border-radius: 6px; background: var(--tp-surface); }
  .scale summary { cursor: pointer; font-weight: 600; }
  .sc-state { font-weight: 400; color: var(--tp-accent); font-size: 11px; }
  .scale-body { display: grid; gap: 8px; margin-block-start: 8px; }
  .seg { display: flex; flex-wrap: wrap; gap: 4px; }
  select { font: inherit; font-size: 12px; color: var(--tp-text); background: var(--tp-bg); border: 1px solid var(--tp-line); border-radius: 6px; padding: 2px 4px; }
  .reset-all { display: block; margin-block-start: 4px; }
  .rp-row { display: grid; grid-template-columns: 16px 1fr auto; gap: 2px 6px; align-items: center; padding-block: 4px; }
  .rp-row .cs { inline-size: 16px; block-size: 16px; border-radius: 3px; box-shadow: 0 0 0 1px var(--tp-line); }
  .rp-row .prop small { color: var(--tp-muted); font-family: system-ui, sans-serif; font-size: 11px; margin-inline-start: 4px; }
  .rp-row .val { font-family: ui-monospace, monospace; font-size: 11px; }
  .rp-row label { grid-column: 1 / -1; display: grid; grid-template-columns: 12px 1fr; gap: 0 4px; align-items: center; font-size: 10.5px; color: var(--tp-muted); }
  .rp-row .trk { display: grid; gap: 1px; }
  .rp-row label input { inline-size: 100%; margin: 2px 0 0; }
  .rp-row .zone { margin: 0; }
  .rp-row:not(.changed) .prop .link { display: none; }
  .bc-base { display: flex; gap: 6px; align-items: center; margin-block: 6px; }
  .bc-base input[type=color] { inline-size: 40px; block-size: 28px; padding: 0; border: 1px solid var(--tp-line); border-radius: 4px; background: none; }
  .bc-base input[type=text] { inline-size: 74px; font: 12px ui-monospace, monospace; padding: 4px; }
  .bc-info { font-size: 11px; color: var(--tp-muted); }
  .bc-dots { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-block: 4px 8px; }
  .bc-dots .bc-dot { inline-size: 20px; block-size: 20px; border-radius: 50%; padding: 0; border: 0; }
  .bc-dots .bc-dot[aria-pressed=true] { outline: 2px solid var(--tp-text); outline-offset: 2px; background-clip: padding-box; }
  .bc-dots .bc-follow { font-size: 11px; padding: 2px 8px; border-radius: 10px; }
  .rp-matrix { inline-size: 100%; border-collapse: collapse; font-size: 11px; font-variant-numeric: tabular-nums; }
  .rp-matrix th, .rp-matrix td { padding: 2px 3px; text-align: end; white-space: nowrap; }
  .rp-matrix th:first-child, .rp-matrix td:first-child { text-align: start; }
  .rp-matrix .fail { color: var(--tp-fail-text); font-weight: 700; }
  .rp-matrix .deco { color: var(--tp-muted); }
  .zone { grid-column: 1 / -1; block-size: 3px; border-radius: 2px; opacity: .7; margin-block-end: 2px; }
  .stopper { display: inline-flex; gap: 5px; align-items: center; font-size: 12px; cursor: pointer; }
  .stopper input { margin: 0; }
  .swatch { display: inline-block; inline-size: 12px; block-size: 12px; border-radius: 2px; box-shadow: 0 0 0 1px var(--tp-line); vertical-align: -2px; margin-inline-end: 5px; }
  textarea { inline-size: 100%; box-sizing: border-box; min-block-size: 80px; font: inherit; padding: 6px 8px; color: var(--tp-text); background: var(--tp-surface); border: 1px solid var(--tp-line); border-radius: 6px; resize: vertical; }
  textarea:focus-visible, button:focus-visible, input:focus-visible { outline: 2px solid var(--tp-accent); outline-offset: 2px; }
  button { font: inherit; font-size: 12px; padding: 4px 10px; cursor: pointer; color: var(--tp-text); background: var(--tp-surface); border: 1px solid var(--tp-line); border-radius: 6px; }
  button:hover { border-color: var(--tp-muted); }
  button[aria-pressed=true] { background: var(--tp-accent); border-color: var(--tp-accent); color: var(--tp-on-accent); }
  button.link { border: 0; background: none; padding: 0; color: var(--tp-accent); font-size: 11px; border-radius: 2px; }
  .prop .link { margin-inline-start: 8px; font-family: system-ui, sans-serif; font-weight: 400; }
  .editor > .link { margin-block-start: 6px; }
  .status { flex-basis: 100%; font-size: 12px; color: var(--tp-muted); }
  ol { padding-inline-start: 22px; margin: 4px 0; }
  li { padding-block: 4px; cursor: pointer; }
  li::marker { color: var(--tp-muted); font-size: 12px; }
  li:hover .el-label, li[aria-current=true] .el-label { color: var(--tp-accent); }
  li .el-label { margin: 0; }
  .missing { color: var(--tp-fail-text) !important; }
  .toggle { position: fixed; inset-block-end: 12px; inset-inline-end: 12px; z-index: 2147483647; font: 600 12px/1 system-ui, sans-serif; padding: 8px 12px; color: var(--tp-text); background: var(--tp-bg); border: 1px solid var(--tp-line); border-radius: 999px; box-shadow: var(--tp-shadow); }
  .panel:not([hidden]) ~ .toggle { inset-inline-end: 352px; }
  /* Drawn 6px outside the element so its own edge (border, radius, shadow start) stays visible; fades while a slider is dragged. */
  .box { position: absolute; z-index: 2147483646; pointer-events: none; outline: 1.5px dashed var(--tp-mark); outline-offset: 6px; transition: opacity .15s; }
  .box.quiet { opacity: .15; }
  .box.hover { outline-style: solid; outline-color: color-mix(in srgb, var(--tp-mark) 55%, transparent); }
  .contrast { margin-block-start: 10px; padding: 7px 10px; border-radius: 6px; background: var(--tp-ok); color: var(--tp-ok-text); font-size: 12px; }
  .contrast.fail { background: var(--tp-fail); color: var(--tp-fail-text); }
  .contrast:empty { display: none; }
  .fails li .el-text { color: var(--tp-fail-text); }
  .fail-box { position: absolute; z-index: 2147483645; pointer-events: none; outline: 2px solid var(--tp-mark-fail); }
  .fail-box span { position: absolute; inset-block-start: -18px; inset-inline-start: 0; background: var(--tp-mark-fail); color: #fff; font: 600 10px/16px system-ui, sans-serif; padding: 0 4px; border-radius: 3px; white-space: nowrap; }
  .marker { position: absolute; z-index: 2147483646; min-inline-size: 22px; block-size: 22px; box-sizing: border-box; padding-inline: 6px; border-radius: 11px; background: var(--tp-mark); color: #fff; font: 700 11px/22px system-ui, sans-serif; text-align: center; cursor: pointer; box-shadow: 0 0 0 2px var(--tp-bg), 0 2px 6px rgb(0 0 0 / .35); }
</style>
<div class="layer"></div>
<div class="panel" hidden>
  <header>
    <strong>Tweaks</strong>
    <button class="pick" aria-pressed="false">Pick element</button>
    <button class="scan" aria-pressed="false">Check contrast</button>
    <label class="stopper"><input type="checkbox" class="stop"> Stop at contrast limit</label>
    <button class="reset-everything" hidden>Reset all</button>
    <span class="status" role="status">Pick an element to tweak it or leave a note.</span>
  </header>
  <div class="body">
    <details class="scale"><summary>Type scale <span class="sc-state"></span></summary><div class="scale-body"></div></details>
    <details class="scale ramp"><summary>Base color <span class="rp-state"></span></summary><div class="ramp-body"></div></details>
    <details class="scale shadows"><summary>Shadows <span class="sh-state"></span></summary><div class="scale-body sh-body"></div></details>
    <details class="scale cluster-space"><summary>Cluster spacing <span class="cs-state"></span></summary><div class="scale-body cs-body"></div></details>
    <details class="scale cover-card"><summary>Cover card <span class="cm-state"></span></summary><div class="scale-body cm-body"></div></details>
    <section class="editor" hidden></section>
    <section class="scan-results" hidden><h3 class="scan-title"></h3><ol class="fails"></ol></section>
    <h3>On this page</h3>
    <ol class="entries"></ol>
  </div>
  <footer><span class="saved">Saves to _local/generated/Tweaks - ${new Date().toLocaleDateString('sv-SE')}.md</span></footer>
</div>
<button class="toggle">Tweaks</button>`;

const $ = s => shadow.querySelector(s);
const panel = $('.panel');
const layer = $('.layer');
const status = $('.status');
const editor = $('.editor');
const hoverBox = Object.assign(document.createElement('div'), {className: 'box hover', hidden: true});
const selBox = Object.assign(document.createElement('div'), {className: 'box', hidden: true});
layer.append(hoverBox, selBox);

const place = (box, el) => {
  const r = el.getBoundingClientRect();
  Object.assign(box.style, {top: `${r.top + scrollY}px`, left: `${r.left + scrollX}px`, width: `${r.width}px`, height: `${r.height}px`});
  box.hidden = false;
};

// While a slider is held, the selection box fades so the edge being tweaked is unobstructed.
editor.addEventListener('pointerdown', e => e.target.type === 'range' && selBox.classList.add('quiet'));
addEventListener('pointerup', () => selBox.classList.remove('quiet'));

// --- Saving: debounced, the whole page's entries each time.
let timer;
const save = () => {
  clearTimeout(timer);
  $('.saved').textContent = 'Saving…';
  timer = setTimeout(async () => {
    const res = await fetch('/__tweaks/save', {method: 'POST', body: JSON.stringify({page: PAGE, entries})});
    const out = await res.json();
    $('.saved').textContent = res.ok ? `Saved to _local/generated/${out.file}` : `Not saved: ${out.error}`;
  }, 400);
};

// --- Rendering.
const renderList = () => {
  layer.querySelectorAll('.marker').forEach(m => m.remove());
  $('.entries').innerHTML = entries.length ? '' : '<li class="el-text">Nothing yet.</li>';
  entries.forEach((entry, i) => {
    const el = find(entry);
    const li = document.createElement('li');
    li.setAttribute('aria-current', current?.entry === entry);
    const count = Object.keys(entry.tweaks).length;
    li.innerHTML = `<div class="el-label"></div><div class="el-text"></div>`;
    li.querySelector('.el-label').textContent = entry.label;
    li.querySelector('.el-text').textContent = [count && `${count} tweak${count > 1 ? 's' : ''}`, entry.note && `“${entry.note.slice(0, 50)}”`, !el && 'element not found on this page'].filter(Boolean).join(' · ');
    if (!el) li.querySelector('.el-text').classList.add('missing');
    li.onclick = () => el && select(el);
    $('.entries').append(li);
    if (el) {
      const r = el.getBoundingClientRect();
      const m = Object.assign(document.createElement('div'), {className: 'marker', textContent: i + 1, title: entry.label});
      // Outside the element's top-left corner, so it never covers what you tweaked; clamped so it stays whole at the page edge.
      Object.assign(m.style, {top: `${Math.max(4, r.top + scrollY - 28)}px`, left: `${Math.max(4, r.left + scrollX - 28)}px`});
      m.onclick = () => select(el);
      layer.append(m);
    }
  });
  if (current) place(selBox, current.el);
  refreshResetAll();
};

const changed = (entry, prop, from, to, token, extra = {}) => {
  if (to === from) delete entry.tweaks[prop];
  else entry.tweaks[prop] = {from: entry.tweaks[prop]?.from ?? from, to, token, ...extra};
};

const renderEditor = () => {
  const {entry, el} = current;
  editor.hidden = false;
  editor.innerHTML = `<div class="el-label"></div><div class="el-text"></div><button class="link reset-all" hidden>Reset all sliders on this element</button><div class="contrast" role="status"></div>`;
  editor.querySelector('.el-label').textContent = entry.label;
  editor.querySelector('.el-text').textContent = entry.text;
  const resetAll = editor.querySelector('.reset-all');
  resetAll.hidden = !Object.keys(entry.tweaks).length;
  // Puts every slider back but keeps the note.
  resetAll.onclick = () => {
    unapply(el, entry);
    entry.tweaks = {};
    persist();
    renderEditor();
    status.textContent = 'All sliders on this element are back to the site’s values.';
  };

  // Read today's values with this entry's tweaks taken off, so "from" is always the original.
  unapply(el, entry);
  const controls = atRest(() => controlsFor(el));
  current.base = atRest(() => contrastFor(el));
  apply(el, entry);
  showContrast();

  let group;
  for (const c of controls) {
    if (c.group !== group) {
      editor.append(Object.assign(document.createElement('h3'), {textContent: (group = c.group)}));
      if (group === 'Spacing') {
        // Same switch as ⌥R on the page (dev-grid.js), so the two stay in step.
        const root = document.documentElement;
        const lbl = document.createElement('label');
        lbl.className = 'stopper rhythm-toggle';
        lbl.innerHTML = '<input type="checkbox"> Show rhythm lines (⌥R)';
        const box = lbl.querySelector('input');
        box.checked = 'devRhythm' in root.dataset;
        box.onchange = () => { if (box.checked) { root.dataset.devRhythm = ''; sessionStorage.setItem('devRhythm', '1'); } else { delete root.dataset.devRhythm; sessionStorage.removeItem('devRhythm'); } };
        editor.append(lbl);
      }
    }
    const row = document.createElement('div');
    row.className = 'ctl';
    row.innerHTML = `<span class="prop"></span><span class="val"></span><input type="range"><span class="zone" hidden></span><span class="near"></span>`;
    row.querySelector('.prop').textContent = c.prop;
    const [val, input, near] = ['.val', 'input', '.near'].map(s => row.querySelector(s));
    const reset = Object.assign(document.createElement('button'), {className: 'link', textContent: ' reset'});
    const tweak = entry.tweaks[c.prop];

    if (c.kind === 'color') {
      // Lightness in OKLCH, so the hue stays put while it gets lighter or darker.
      Object.assign(input, {min: -0.4, max: 0.4, step: 0.01, value: tweak?.delta ?? 0, title: 'darker ← → lighter'});
      // Paints the color at lightness offset d on the page and returns it as hex.
      const paintAt = d => {
        setStyle(el, c.prop, `oklch(from ${c.base} calc(l + ${d}) c h)`);
        const [t, prop] = targetOf(el, c.prop);
        const hex = toHex(getComputedStyle(t).getPropertyValue(prop)) || c.base;
        setStyle(el, c.prop, hex);
        return hex;
      };
      const show = (hex, d) => {
        val.innerHTML = `<span class="swatch" style="background:${hex}"></span>${hex}`;
        near.textContent = `closest: ${nearColor(hex)}${d ? ` · ${d > 0 ? 'lighter' : 'darker'} by ${Math.abs(d)}` : ''}`;
      };
      let last = +input.value;
      input.oninput = () => {
        const want = +input.value;
        const d = stopAt(paintAt, last, want);
        if (d !== want) input.value = d;
        last = d;
        const hex = paintAt(d);
        show(hex, d);
        changed(entry, c.prop, c.base, d ? hex : c.base, nearColor(hex), {delta: d});
        if (!d) clearStyle(el, c.prop);
        after(row);
      };
      input.onchange = drawZones;
      row.zoneCtl = {paintAt, prop: c.prop};
      reset.onclick = () => ((input.value = 0), (last = 0), input.oninput(), drawZones());
      // ⚠ Show the saved color, not the delta replayed on today's base: once the site's own value changes, a replay would stack the tweak twice.
      show(tweak ? tweak.to : c.base, tweak?.delta);
    } else if (c.rhythm && modeOf(c.prop) === 'lines') {
      const q = quarterOf(el);
      const fromQ = Math.round((c.value / q) * 10) / 10;
      const fromText = Number.isInteger(fromQ) ? `${px(c.value)} (${quarterWords(fromQ)})` : `${px(c.value)} (${fromQ} quarter lines, off the grid)`;
      const startPx = tweak ? (tweak.px ?? parseFloat(tweak.to)) : c.value;
      const start = tweak?.quarters ?? Math.round(startPx / q);
      Object.assign(input, {min: 0, max: Math.max(16, Math.ceil(fromQ * 3), start), step: 1, value: start});
      const show = (k, untouched) => {
        val.textContent = untouched && !Number.isInteger(fromQ) ? px(c.value) : quarterWords(k);
        near.textContent = untouched && !Number.isInteger(fromQ) ? `${fromQ} quarter lines, off the grid — move to snap` : `${quarterCss(k)} · ${px(k * q)} at this width`;
      };
      input.oninput = () => {
        const k = +input.value;
        if (Math.abs(k * q - c.value) < 0.5) { clearStyle(el, c.prop); delete entry.tweaks[c.prop]; }
        else {
          setStyle(el, c.prop, quarterCss(k));
          entry.tweaks[c.prop] = {from: entry.tweaks[c.prop]?.from ?? fromText, to: `${quarterCss(k)} (${quarterWords(k)}, ${px(k * q)} at ${innerWidth}px wide)`, token: null, quarters: k, px: Math.round(k * q * 10) / 10};
        }
        show(k);
        after(row);
      };
      reset.onclick = () => { clearStyle(el, c.prop); delete entry.tweaks[c.prop]; input.value = Math.round(c.value / q); show(+input.value, true); after(row); };
      show(start, !tweak);
    } else {
      const start = tweak ? (c.fromLabel ? c.fromLabel(tweak.to) : (tweak.px ?? parseFloat(tweak.to))) : c.value;
      Object.assign(input, {min: c.min, max: Math.max(c.max, start), step: c.step, value: start});
      const show = v => {
        val.textContent = c.label(v);
        near.textContent = c.near ? `closest: ${c.near(v)}` : '';
      };
      input.oninput = () => {
        const v = +input.value;
        setStyle(el, c.prop, c.css(v));
        if (v === c.value) clearStyle(el, c.prop);
        c.also?.(v, entry);
        changed(entry, c.prop, c.label(c.value), c.label(v), c.near?.(v));
        show(v);
        after(row);
      };
      reset.onclick = () => ((input.value = c.value), input.oninput());
      show(start);
    }
    row.querySelector('.prop').append(reset);
    if (c.rhythm) {
      // The switch: quarter lines for rhythm, px for anything that isn't about the grid.
      const lines = modeOf(c.prop) === 'lines';
      const sw = Object.assign(document.createElement('button'), {className: 'mode', textContent: lines ? '¼ line' : 'px', title: lines ? 'Moves in quarter lines — switch to pixels' : 'Moves in pixels — switch to quarter lines'});
      sw.setAttribute('aria-label', `${c.prop}: ${lines ? 'quarter lines' : 'pixels'}, switch`);
      sw.onclick = () => { modes[c.prop] = lines ? 'px' : 'lines'; sessionStorage.setItem(MODES_KEY, JSON.stringify(modes)); renderEditor(); };
      row.querySelector('.val').before(sw);
    }
    row.classList.toggle('changed', !!entry.tweaks[c.prop]);
    editor.append(row);
  }

  editor.append(Object.assign(document.createElement('h3'), {textContent: 'Note'}));
  const note = Object.assign(document.createElement('textarea'), {value: entry.note, placeholder: 'Anything easier said than slid — “remove the border”, “move this section to the top”'});
  note.oninput = () => ((entry.note = note.value), persist());
  const remove = Object.assign(document.createElement('button'), {className: 'link', textContent: 'Remove this entry'});
  remove.onclick = () => {
    unapply(el, entry);
    entries = entries.filter(e => e !== entry);
    current = null;
    editor.hidden = true;
    selBox.hidden = true;
    save();
    renderList();
  };
  editor.append(note, remove);
  drawZones();
};

// --- Contrast stopper: a color slider may not take the picked element below its WCAG minimum, unless it was already below and the move doesn't make it worse.
const stopBox = () => $('.stop');
const stopOn = () => stopBox().checked;
const worseThan = before => c => c?.ratio != null && before?.ratio != null && c.ratio < c.needs && c.ratio < before.ratio - 1e-9;
const stopAt = (paintAt, from, to) => atRest(() => stopAtRest(paintAt, from, to));
const stopAtRest = (paintAt, from, to) => {
  if (!stopOn() || from === to) return to;
  paintAt(from);
  const worse = worseThan(contrastFor(current.el));
  paintAt(to);
  let hit = contrastFor(current.el);
  if (!worse(hit)) return to;
  // Step from where the slider was toward where it was dragged; keep the last position that still passes.
  const [a, b] = [Math.round(from * 100), Math.round(to * 100)], dir = Math.sign(b - a);
  let ok = from;
  for (let i = a + dir; dir > 0 ? i <= b : i >= b; i += dir) {
    paintAt(i / 100);
    const c = contrastFor(current.el);
    if (worse(c)) { hit = c; break; }
    ok = i / 100;
  }
  status.textContent = `Stopped at the contrast limit: ${hit.needs}:1 for ${hit.kind}. Untick “Stop at contrast limit” to go further.`;
  return ok;
};
// Pass/fail bar under each color slider: green where the element keeps its contrast minimum, red where it fails. Hidden when the slider can't change contrast.
function drawZones() {
  if (current) atRest(drawZonesAtRest);
}
function drawZonesAtRest() {
  const {el} = current;
  for (const row of editor.querySelectorAll('.ctl')) {
    const z = row.zoneCtl, bar = row.querySelector('.zone');
    if (!z || !bar) continue;
    const [t, prop] = targetOf(el, z.prop);
    const inline = t.style.getPropertyValue(prop);
    const res = [];
    for (let i = -40; i <= 40; i++) { z.paintAt(i / 100); res.push(contrastFor(el)); }
    inline ? setStyle(el, z.prop, inline) : clearStyle(el, z.prop);
    const ratios = res.map(c => c?.ratio ?? null);
    if (ratios.every(r => r === null) || ratios.every(r => r === ratios[0])) { bar.hidden = true; continue; }
    const stops = [];
    let prev = null;
    res.forEach((c, i) => {
      const col = c?.ratio == null ? 'transparent' : c.ratio >= c.needs ? 'var(--tp-zone-ok)' : 'var(--tp-zone-fail)';
      const pos = `${((i / 80) * 100).toFixed(2)}%`;
      if (col !== prev) { if (prev) stops.push(`${prev} ${pos}`); stops.push(`${col} ${pos}`); prev = col; }
    });
    stops.push(`${prev} 100%`);
    bar.style.background = `linear-gradient(to right, ${stops.join(', ')})`;
    bar.hidden = false;
  }
}

// Keep only entries that hold something; an untouched pick leaves no trace in the file.
const persist = () => {
  const {entry} = current;
  const has = Object.keys(entry.tweaks).length || entry.note.trim();
  if (has && !entries.includes(entry)) entries.push(entry);
  if (!has) entries = entries.filter(e => e !== entry);
  save();
  renderList();
};
// Live contrast for the picked element, recorded on the entry so the notes file says whether a tweak helps or hurts.
const showContrast = () => {
  const {entry, el, base} = current;
  const now = atRest(() => contrastFor(el));
  const box = editor.querySelector('.contrast');
  box.textContent = now ? `Contrast ${describe(now)}${base?.ratio && base.ratio !== now.ratio ? ` (was ${base.ratio}:1)` : ''}` : '';
  box.classList.toggle('fail', now?.pass === false);
  entry.theme = theme();
  if (now?.ratio) entry.contrast = {from: base?.ratio, to: now.ratio, needs: now.needs, kind: now.kind, pass: now.pass};
  else delete entry.contrast;
};
const after = row => {
  showContrast();
  rescan();
  row.classList.toggle('changed', !!current.entry.tweaks[row.querySelector('.prop').firstChild.textContent]);
  editor.querySelector('.reset-all').hidden = !Object.keys(current.entry.tweaks).length;
  persist();
  refreshResetAll();
};

// --- Reset all: every slider in the panel (type scale, theme colors, and each element's tweaks on this page); notes stay.
let panelReady = false;
function refreshResetAll() {
  if (!panelReady) return;
  const any = !isToday() || baseMoved() || shOn() || cmMoved() || csMoved() || entries.some(e => Object.keys(e.tweaks).length);
  $('.reset-everything').hidden = !any;
}
function resetEverything() {
  scale = fresh(); applyScale(); showScale(); saveScale();
  bc = freshBase(); applyBase(); buildBase(); saveBase();
  sh = freshShadows(); applyShadows(); buildShadows(); saveShadows();
  cm = {...CM_START}; applyCoverCard(); buildCoverCard(); saveCoverCard();
  cs = CS_START; applyCluster(); showCluster(); saveCluster();
  for (const e of entries) { const el = find(e); if (el) unapply(el, e); e.tweaks = {}; }
  entries = entries.filter(e => e.note.trim());
  save();
  renderList();
  if (current) renderEditor();
  refreshResetAll();
  status.textContent = 'Every slider is back to the site’s values. Notes are kept.';
}

const select = el => {
  const selector = selectorFor(el);
  const entry = entries.find(e => e.selector === selector) || {selector, label: labelFor(el), text: textFor(el), width: innerWidth, tweaks: {}, note: ''};
  current = {entry, el};
  renderEditor();
  renderList();
  el.scrollIntoView({block: 'nearest', behavior: 'smooth'});
  status.textContent = 'Drag a slider, or write a note.';
};

// --- Page-wide contrast check: every visible text element and SVG shape, skipping aria-hidden decoration.
const scanBtn = $('.scan');
const scanOn = () => scanBtn.getAttribute('aria-pressed') === 'true';
const candidates = () =>
  [...document.body.querySelectorAll('*')].filter(el => {
    if (host.contains(el) || el.closest('script, style, noscript, template')) return false;
    // ⚠ aria-hidden decoration needs no contrast, but an icon inside a link or button is checked anyway: it may be the only thing you see (the logo).
    if (el instanceof SVGGeometryElement ? !el.closest('a, button') && el.closest('[aria-hidden=true]') : !hasText(el) || el.closest('[aria-hidden=true]')) return false;
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1 && getComputedStyle(el).visibility === 'visible';
  });
const scan = () => {
  layer.querySelectorAll('.fail-box').forEach(b => b.remove());
  $('.fails').innerHTML = '';
  if (!scanOn()) return ($('.scan-results').hidden = true);
  const checked = atRest(() => candidates().map(el => ({el, c: contrastFor(el)})).filter(x => x.c));
  const fails = checked.filter(x => x.c.pass === false);
  const unknown = checked.filter(x => x.c.ratio === null).length;
  $('.scan-results').hidden = false;
  $('.scan-title').textContent = `Contrast (${theme()} theme): ${fails.length} of ${checked.length} fail${unknown ? `, ${unknown} on images to check by eye` : ''}`;
  for (const {el, c} of fails) {
    const box = Object.assign(document.createElement('div'), {className: 'fail-box'});
    box.append(Object.assign(document.createElement('span'), {textContent: `${c.ratio}:1`}));
    place(box, el);
    layer.append(box);
    const li = document.createElement('li');
    li.innerHTML = `<div class="el-label"></div><div class="el-text"></div>`;
    li.querySelector('.el-label').textContent = labelFor(el);
    li.querySelector('.el-text').textContent = `${c.ratio}:1, needs ${c.needs} (${c.kind})${textFor(el) ? ` — “${textFor(el)}”` : ''}`;
    li.onclick = () => select(el);
    $('.fails').append(li);
  }
};
let scanTimer;
const rescan = () => scanOn() && (clearTimeout(scanTimer), (scanTimer = setTimeout(scan, 300)));
scanBtn.onclick = () => {
  scanBtn.setAttribute('aria-pressed', !scanOn());
  scan();
};

// --- Picking.
const pickBtn = $('.pick');
const inPanel = e => e.composedPath().includes(host);
const onMove = e => !inPanel(e) && place(hoverBox, e.target);
const onPick = e => {
  if (inPanel(e)) return;
  e.preventDefault();
  e.stopPropagation();
  setPicking(false);
  select(e.target);
};
const onKey = e => e.key === 'Escape' && setPicking(false);
const setPicking = on => {
  pickBtn.setAttribute('aria-pressed', on);
  for (const [type, fn] of [['click', onPick], ['mousemove', onMove], ['keydown', onKey]]) document[on ? 'addEventListener' : 'removeEventListener'](type, fn, true);
  hoverBox.hidden = true;
  status.textContent = on ? 'Click any element on the page (Esc to cancel).' : status.textContent;
};
pickBtn.onclick = () => setPicking(pickBtn.getAttribute('aria-pressed') !== 'true');

// --- Start: put saved tweaks back, show the list, keep the panel open across reloads.
entries.forEach(e => { const el = find(e); if (el) apply(el, e); });
renderList();
addEventListener('resize', () => (renderList(), rescan()));
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', rescan);
// A theme flip changes every color, so the open element's sliders and contrast are rebuilt too.
const syncTheme = () => {
  host.toggleAttribute('data-dark', theme() === 'dark');
  if (current) renderEditor();
};
syncTheme();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', syncTheme);
new MutationObserver(() => (syncTheme(), rescan())).observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme']});
// --- Type scale: the four Utopia numbers (body size and ratio at each end) behind every --size-step-*, moved live on the page root and saved for the whole site.
const VP = tokens.viewports;
const LINE_VP = 1350; // ⚠ global-styles.css anchors the fluid line height at 1350px, not at the scale's widest viewport.
const stepOf = name => (name.startsWith('step-min-') ? -+name.slice(9) : +name.slice(5));
const stepName = n => (n < 0 ? `step-min-${-n}` : `step-${n}`);
const tok = n => tokens.textSizes.find(t => t.name === stepName(n));
const edge = e => (e === 'phone' ? 'min' : 'max');
// Today's numbers, worked back from the rounded tokens so an untouched scale reproduces them exactly.
const TODAY = Object.fromEntries(['phone', 'wide'].map(e => [e, {base: tok(0).value[edge(e)], ratio: (tok(6).value[edge(e)] / tok(0).value[edge(e)]) ** (1 / 6)}]));
const fresh = () => ({phone: {...TODAY.phone}, wide: {...TODAY.wide}, spacing: true});
let scale = savedScale?.to ? {phone: {...savedScale.to.phone}, wide: {...savedScale.to.wide}, spacing: savedScale.spacing} : fresh();
let scEnd = 'wide', scMode = 'all';
const same = (a, b) => Math.abs(a - b) < 1e-6;
const baseChanged = () => ['phone', 'wide'].some(e => !same(scale[e].base, TODAY[e].base));
const isToday = () => !baseChanged() && ['phone', 'wide'].every(e => same(scale[e].ratio, TODAY[e].ratio));
const r1 = v => Math.round(v * 10) / 10;
const r3 = v => Math.round(v * 1000) / 1000;
const sizeOf = (e, t) => t.value[edge(e)] * (scale[e].base / TODAY[e].base) * (scale[e].ratio / TODAY[e].ratio) ** stepOf(t.name);
const spaceOf = (e, t) => t.value[edge(e)] * (scale[e].base / TODAY[e].base);
// Same formula as clamp-generator.js, so a saved value pastes straight into the token file.
const clampCss = (min, max) => {
  if (min === max) return `${min / 16}rem`;
  const slope = (max - min) / (VP.max - VP.min), at0 = min - VP.min * slope;
  return `clamp(${r3(min / 16)}rem, ${(at0 / 16).toFixed(2)}rem + ${(slope * 100).toFixed(2)}vw, ${r3(max / 16)}rem)`;
};
const lineCss = () => {
  const lo = 1.4 * scale.phone.base, hi = 1.5 * scale.wide.base, slope = (hi - lo) / (LINE_VP - VP.min), at0 = lo - VP.min * slope;
  return `round(clamp(1.4em, ${(at0 / 16).toFixed(4)}rem + ${(slope * 100).toFixed(4)}vw, 1.5em), 1px)`;
};
const applyScale = () => {
  const root = document.documentElement.style, today = isToday(), spaced = scale.spacing && baseChanged();
  for (const t of tokens.textSizes) today ? root.removeProperty(t.cssVar) : root.setProperty(t.cssVar, clampCss(r1(sizeOf('phone', t)), r1(sizeOf('wide', t))), 'important');
  for (const t of tokens.spacing) spaced ? root.setProperty(t.cssVar, clampCss(r1(spaceOf('phone', t)), r1(spaceOf('wide', t))), 'important') : root.removeProperty(t.cssVar);
  baseChanged() ? document.body.style.setProperty('--line', lineCss(), 'important') : document.body.style.removeProperty('--line');
};
let scaleTimer;
const saveScale = () => {
  clearTimeout(scaleTimer);
  $('.saved').textContent = 'Saving…';
  scaleTimer = setTimeout(async () => {
    const pair = s => Object.fromEntries(['phone', 'wide'].map(e => [e, {base: r1(s[e].base), ratio: r3(s[e].ratio)}]));
    const body = isToday() ? {scale: null} : {scale: {
      from: pair(TODAY), to: pair(scale), viewports: {min: VP.min, max: VP.max}, spacing: scale.spacing,
      steps: Object.fromEntries(tokens.textSizes.map(t => [t.name, {min: Math.round(sizeOf('phone', t)), max: Math.round(sizeOf('wide', t))}])),
      space: scale.spacing && baseChanged() ? Object.fromEntries(tokens.spacing.map(t => [t.name, {min: Math.round(spaceOf('phone', t)), max: Math.round(spaceOf('wide', t))}])) : null,
      line: baseChanged() ? lineCss() : null
    }};
    const res = await fetch('/__tweaks/scale', {method: 'POST', body: JSON.stringify(body)});
    const out = await res.json();
    $('.saved').textContent = res.ok ? `Saved to _local/generated/${out.file}` : `Not saved: ${out.error}`;
  }, 400);
};

const STEPS = [[6, 'H1'], [4, 'H2'], [2, 'H3'], [0, 'Body'], [-1, 'Small']];
const scBody = $('.scale-body');
scBody.innerHTML = `
  <div class="ctl"><span class="prop">size to change</span><select class="sc-step">${STEPS.map(([n, l]) => `<option value="${n}"${n === 4 ? ' selected' : ''}>${l} · step ${n}</option>`).join('')}</select></div>
  <div class="seg"><button class="sc-end" data-end="phone" aria-pressed="false">Phone · ${VP.min}px</button><button class="sc-end" data-end="wide" aria-pressed="true">Wide · ${VP.max}px</button></div>
  <div class="ctl sc-row"><span class="prop">its size<button class="link sc-reset">reset</button></span><span class="val sc-val"></span><input type="range" class="sc-size" min="8" max="220" step="0.5"><span class="near sc-near"></span></div>
  <div class="seg"><button class="sc-mode" data-mode="all" aria-pressed="true">Whole scale follows</button><button class="sc-mode" data-mode="stretch" aria-pressed="false">Body stays, the rest stretch</button></div>
  <label class="stopper"><input type="checkbox" class="sc-space"> Spacing follows the body size</label>
  <div class="el-text sc-numbers"></div>`;
const sc = s => scBody.querySelector(s);
const scStep = () => +sc('.sc-step').value;
const showScale = () => {
  const n = scStep(), here = (probe.style.cssText = `position:absolute;visibility:hidden;font-size:var(--size-${stepName(n)})`, r1(parseFloat(getComputedStyle(probe).fontSize)));
  sc('.sc-size').value = r1(sizeOf(scEnd, tok(n)));
  sc('.sc-val').textContent = `${r1(sizeOf(scEnd, tok(n)))}px`;
  sc('.sc-near').textContent = `at this window (${innerWidth}px): ${here}px`;
  sc('.sc-numbers').textContent = `${VP.min}px: body ${r1(scale.phone.base)}px × ${r3(scale.phone.ratio)} · ${VP.max}px: body ${r1(scale.wide.base)}px × ${r3(scale.wide.ratio)}${isToday() ? ' (today’s scale)' : ` — today ${r1(TODAY.phone.base)} × ${r3(TODAY.phone.ratio)} · ${r1(TODAY.wide.base)} × ${r3(TODAY.wide.ratio)}`}`;
  // The slider's reset only shows when the end being edited differs from today; the panel's Reset all covers both ends.
  sc('.sc-row').classList.toggle('changed', !same(scale[scEnd].base, TODAY[scEnd].base) || !same(scale[scEnd].ratio, TODAY[scEnd].ratio));
  refreshResetAll();
  $('.sc-state').textContent = isToday() ? '' : '· changed';
  sc('.sc-space').checked = scale.spacing;
  const stretchOff = n === 0;
  sc('[data-mode=stretch]').disabled = stretchOff;
  if (stretchOff && scMode === 'stretch') setMode('all');
};
const setMode = m => { scMode = m; scBody.querySelectorAll('.sc-mode').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m)); };
sc('.sc-size').oninput = e => {
  const n = scStep(), v = +e.target.value, t = tok(n).value[edge(scEnd)], s = scale[scEnd], T = TODAY[scEnd];
  if (scMode === 'all' || n === 0) s.base = (T.base * v) / (t * (s.ratio / T.ratio) ** n);
  else s.ratio = Math.min(2, Math.max(1, T.ratio * (v / (t * (s.base / T.base))) ** (1 / n)));
  applyScale();
  showScale();
  saveScale();
};
// An open element's font-size slider reads the page, so it's rebuilt once the drag ends.
sc('.sc-size').onchange = () => current && renderEditor();
sc('.sc-step').onchange = showScale;
scBody.querySelectorAll('.sc-end').forEach(b => (b.onclick = () => { scEnd = b.dataset.end; scBody.querySelectorAll('.sc-end').forEach(x => x.setAttribute('aria-pressed', x === b)); showScale(); }));
scBody.querySelectorAll('.sc-mode').forEach(b => (b.onclick = () => setMode(b.dataset.mode)));
sc('.sc-space').onchange = e => { scale.spacing = e.target.checked; applyScale(); showScale(); saveScale(); };
sc('.sc-reset').onclick = () => { scale[scEnd] = {...TODAY[scEnd]}; applyScale(); showScale(); saveScale(); current && renderEditor(); };
const scaleBox = $('.scale');
try { scaleBox.open = sessionStorage.getItem('tweak-panel-scale-open') === '1'; } catch {}
scaleBox.ontoggle = () => { try { sessionStorage.setItem('tweak-panel-scale-open', scaleBox.open ? '1' : ''); } catch {} };
applyScale();
showScale();
addEventListener('resize', showScale);

// --- Base color: the starting values come from the theme's colorSystem.json; moving anything overrides the settings variables (--color-base, the angles, --tint, each role's --l-*) and the site's formulas in variables.css do the rest.
const HINTS = {'bg-low': 'darkened', bg: 'the page', 'bg-high': 'raised', 'bg-higher': 'fields, cards', 'text-strong': 'headings', text: 'body', 'text-muted': 'header links, counts', 'text-dimmed': 'date line, placeholder', 'text-faint': 'decoration', line: 'rules', 'line-strong': 'field borders'};
const ROLES = Object.entries(system.roles).map(([key, themes]) => ({key, hint: HINTS[key] ?? '', ...themes}));
const role = key => ROLES.find(r => r.key === key);
const BGS = ['bg-low', 'bg', 'bg-high', 'bg-higher'].map(role), TEXTS = ['text-strong', 'text', 'text-muted'].map(role);
// Family colors: each shade keeps its distance from the family's angle (the vivid twins sit a few degrees off); the -subdued twins are dark theme's.
const FAMILY = Object.fromEntries(Object.entries(system.family).map(([fam, shades]) => [fam, Object.entries(shades).map(([shade, v]) => ({name: shade === 'color' ? fam : `${fam}-${shade}`, extra: v.hue - shades.color.hue}))]));
const ACCENT_DOTS = [30, 60, 100, 150, 200, 250, 300, 340];
// OKLCH ↔ sRGB, plain maths so the contrast bars can test hundreds of colors per slider move.
const lin = v => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toOklch = hex => {
  const [r, g, b] = rgb(hex).map(lin);
  const [l, m, s] = [0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b, 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b, 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b].map(Math.cbrt);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return {l: L, c: Math.hypot(A, B), h: ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360};
};
const oklchHex = (L, C, H) => {
  const a = C * Math.cos((H * Math.PI) / 180), b = C * Math.sin((H * Math.PI) / 180);
  const [l, m, s] = [L + 0.3963377774 * a + 0.2158037573 * b, L - 0.1055613458 * a - 0.0638541728 * b, L - 0.0894841775 * a - 1.291485548 * b].map(v => v ** 3);
  const out = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  return '#' + out.map(v => Math.round(Math.min(1, Math.max(0, v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)) * 255).toString(16).padStart(2, '0')).join('');
};
const SYS_H = toOklch(system.base).h;
const FROZEN = Object.fromEntries(Object.keys(system.family).map(fam => [fam, SYS_H + system.family[fam].color.hue])); // the family hues at the file's base, kept when they stop following
const freshBase = () => ({base: system.base, tint: system.tint, paper: system.paperHue, acc: system.accent.hue, accC: system.accent.c, accH: null, famFollow: true, ...Object.fromEntries(Object.keys(system.family).map(fam => [fam, system.family[fam].color.hue])), l: Object.fromEntries(['light', 'dark'].map(t => [t, Object.fromEntries(ROLES.map(r => [r.key, r[t].l]))]))});
const sameState = (a, b) => JSON.stringify(a) === JSON.stringify(b);
let bc = savedRamp?.state?.base ? {...freshBase(), ...savedRamp.state} : freshBase();
const baseMoved = () => !sameState(bc, freshBase());
const roleMoved = key => ['light', 'dark'].some(t => Math.abs(bc.l[t][key] - freshBase().l[t][key]) > 1e-9);
const B = () => toOklch(bc.base);
const hueOf = (which, b = B()) => (which === 'paper' ? b.h + bc.paper : b.h);
const roleHex = (t, r, L = bc.l[t][r.key]) => { const b = B(), sp = r[t]; return oklchHex(L, Math.min(b.c, system.chromaCap) * sp.k * bc.tint, hueOf(sp.hue, b)); };
// Angles as the file writes them: counted from the base's hue, also when a hue is held fixed.
const accentAngle = () => (bc.accH == null ? bc.acc : bc.accH - B().h);
const familyAngle = fam => (bc.famFollow ? bc[fam] : FROZEN[fam] - B().h);
const accentHex = () => oklchHex(system.accent.l, bc.accC, B().h + accentAngle());
const r3n = v => Math.round(v * 1000) / 1000;
// The new colorSystem.json, as far as the panel can move it.
const nextSystem = () => {
  const next = structuredClone(system), acc = accentAngle();
  Object.assign(next, {base: bc.base, tint: bc.tint, paperHue: bc.paper});
  Object.assign(next.accent, {hue: r3n(acc), c: bc.accC});
  next.accent.text.hue = r3n(acc - (system.accent.hue - system.accent.text.hue));
  for (const [fam, shades] of Object.entries(FAMILY)) for (const {name, extra} of shades) next.family[fam][name === fam ? 'color' : name.slice(fam.length + 1)].hue = r3n(familyAngle(fam) + extra);
  for (const r of ROLES) for (const t of ['light', 'dark']) next.roles[r.key][t].l = bc.l[t][r.key];
  return next;
};
const bcStyle = Object.assign(document.createElement('style'), {id: 'tweak-panel-ramp'});
document.head.append(bcStyle);
const applyBase = () => {
  if (!baseMoved()) return (bcStyle.textContent = '');
  const n = nextSystem();
  const d = [`--color-base: ${n.base}`, `--tint: ${n.tint}`, `--hue-paper: ${n.paperHue}`, `--hue-accent: ${n.accent.hue}`, `--c-accent: ${n.accent.c}`, `--hue-accent-text: ${n.accent.text.hue}`];
  for (const [fam, shades] of Object.entries(n.family)) for (const [shade, v] of Object.entries(shades)) d.push(`--hue-${shade === 'color' ? fam : `${fam}-${shade}`}: ${v.hue}`);
  for (const [key, themes] of Object.entries(n.roles)) for (const t of ['light', 'dark']) d.push(`--l-${key}-${t}: ${themes[t].l}`);
  bcStyle.textContent = `:root { ${d.map(x => `${x} !important;`).join(' ')} }`;
};
const shown = (t, r) => roleHex(t, r);
const ratioHex = (a, b) => { const [l1, l2] = [luminance([...rgb(a), 1]), luminance([...rgb(b), 1])].sort((x, y) => y - x); return (l1 + 0.05) / (l2 + 0.05); };
// Required pairs: strong, body and muted text on every background, at 4.5:1.
const pairsFor = t => TEXTS.flatMap(tx => BGS.map(bg => ({tx: tx.key, bg: bg.key, r: ratioHex(shown(t, tx), shown(t, bg))})));
const blocker = (before, after) => after.find((p, k) => p.r < 4.5 && p.r < before[k].r - 1e-9);
// The stopper: a move that would push a required pair under 4.5:1 stops at the last value that kept it.
const guardedMove = (set, from, to, step, themes) => {
  set(to);
  if (!stopOn() || from === to) return {value: to};
  set(from); const before = themes.map(pairsFor);
  set(to); let hit = themes.map((t, i) => blocker(before[i], pairsFor(t))).find(Boolean);
  if (!hit) return {value: to};
  const dir = Math.sign(to - from); let ok = from;
  for (let v = from + dir * step; dir > 0 ? v <= to + 1e-9 : v >= to - 1e-9; v = Math.round((v + dir * step) * 1000) / 1000) { set(v); const h = themes.map((t, i) => blocker(before[i], pairsFor(t))).find(Boolean); if (h) { hit = h; break; } ok = v; }
  set(ok);
  return {value: ok, hit};
};
const zoneFor = (t, r) => {
  const isText = TEXTS.includes(r), isBg = BGS.includes(r);
  if (!isText && !isBg && r.key !== 'line-strong') return '';
  const test = L => {
    const hex = roleHex(t, r, L);
    if (isText) return BGS.every(bg => ratioHex(hex, shown(t, bg)) >= 4.5);
    if (isBg) return TEXTS.every(tx => ratioHex(shown(t, tx), hex) >= 4.5);
    return ratioHex(hex, shown(t, role('bg'))) >= 3;
  };
  const bad = r.key === 'line-strong' ? 'var(--tp-mark)' : 'var(--tp-zone-fail)';
  const stops = []; let prev = null;
  for (let v = 0; v <= 100 + 1e-9; v += 1) {
    const col = test(v / 100) ? 'var(--tp-zone-ok)' : bad, pos = `${v}%`;
    if (col !== prev) { if (prev) stops.push(`${prev} ${pos}`); stops.push(`${col} ${pos}`); prev = col; }
  }
  stops.push(`${prev} 100%`);
  return `linear-gradient(to right, ${stops.join(', ')})`;
};
const rpBody = $('.ramp-body');
const rp = s => rpBody.querySelector(s);
const bcSlider = (key, label, min, max, step) => `<div class="ctl"><span class="prop">${label}</span><span class="val" data-out="${key}"></span><input type="range" data-bc="${key}" min="${min}" max="${max}" step="${step}"></div>`;
const buildBase = () => {
  const t = theme();
  rpBody.innerHTML = `
    <div class="el-text">Every theme color is worked out from the base: its hue and colorfulness, never its lightness. Both themes follow. Starts from <code>colorSystem.json</code>; a saved round lists new values for it.</div>
    <div class="bc-base"><input type="color" class="bc-pick"><input type="text" class="bc-hex" spellcheck="false"><span class="bc-info"></span></div>
    ${bcSlider('tint', 'tint in the greys', 0, 3, 0.05)}
    ${bcSlider('paper', 'paper hue <small>from base</small>', -180, 180, 1)}
    <h3>Accent</h3>
    <div class="bc-dots"><button class="bc-follow" data-h="follow">follows base</button>${ACCENT_DOTS.map(h => `<button class="bc-dot" data-h="${h}" title="Hue ${h}°" style="background:${oklchHex(system.accent.l, system.accent.c, h)}"></button>`).join('')}</div>
    ${bcSlider('acc', 'accent hue <small>from base</small>', -180, 180, 1)}
    ${bcSlider('accC', 'accent strength', 0.04, 0.24, 0.002)}
    <h3>Family colors</h3>
    <label class="stopper"><input type="checkbox" class="bc-fam"> Red, green and blue follow the base</label>
    ${bcSlider('red', 'red <small>from base</small>', -180, 180, 1)}${bcSlider('green', 'green <small>from base</small>', -180, 180, 1)}${bcSlider('blue', 'blue <small>from base</small>', -180, 180, 1)}
    <h3>Lightness, ${t} theme <small>switch the site's theme to edit the other</small></h3>
    ${ROLES.map(r => `<div class="rp-row" data-key="${r.key}"><span class="cs"></span><span class="prop">${r.key}<small>${r.hint}</small><button class="link rp-reset">reset</button></span><span class="val"></span>
      <label>L<span class="trk"><input type="range" data-l min="0" max="1" step="0.001"><span class="zone"></span></span></label></div>`).join('')}
    <h3>Contrast, ${t} theme</h3><table class="rp-matrix"></table>
    <button class="link rp-reset-all">Back to the site's colors</button>`;
  showBase();
};
const showBase = () => {
  const t = theme(), b = B();
  rp('.bc-pick').value = bc.base; rp('.bc-hex').value = bc.base;
  rp('.bc-info').textContent = `hue ${Math.round(b.h)}°, colorfulness ${r3(b.c)}${b.c > system.chromaCap ? ` (greys take ${system.chromaCap})` : ''}`;
  const outs = {tint: `${Math.round(bc.tint * 100)}%`, paper: `${bc.paper}°`, acc: bc.accH == null ? `${bc.acc}°` : `fixed ${bc.accH}°`, accC: bc.accC.toFixed(3), red: `${bc.red}°`, green: `${bc.green}°`, blue: `${bc.blue}°`};
  for (const [k, v] of Object.entries(outs)) { rp(`[data-out="${k}"]`).textContent = v; const i = rp(`[data-bc="${k}"]`); i.value = bc[k]; i.disabled = (k === 'acc' && bc.accH != null) || (['red', 'green', 'blue'].includes(k) && !bc.famFollow); }
  rp('.bc-fam').checked = bc.famFollow;
  rpBody.querySelectorAll('.bc-dots button').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.h === String(bc.accH ?? 'follow'))));
  for (const r of ROLES) {
    const row = rp(`.rp-row[data-key="${r.key}"]`), hex = shown(t, r);
    row.querySelector('.cs').style.background = hex;
    row.querySelector('.val').textContent = `${hex} · L ${r3(bc.l[t][r.key])}`;
    row.classList.toggle('changed', roleMoved(r.key));
    const i = row.querySelector('input'); i.value = bc.l[t][r.key];
    i.closest('.trk').querySelector('.zone').style.background = zoneFor(t, r);
  }
  const cell = (r, need) => `<td class="${need === 0 ? 'deco' : r < need ? 'fail' : ''}">${r.toFixed(2)}${need && r < need ? ' ✗' : ''}</td>`;
  rp('.rp-matrix').innerHTML = `<tr><th>on →</th>${BGS.map(x => `<th>${x.key.replace('bg-', '') || 'bg'}</th>`).join('')}</tr>` +
    [...TEXTS, role('text-dimmed'), role('text-faint')].map(tx => `<tr><td>${tx.key}</td>${BGS.map(bg => cell(ratioHex(shown(t, tx), shown(t, bg)), tx.key === 'text-faint' || (tx.key === 'text-dimmed' && bg.key !== 'bg') ? 0 : 4.5)).join('')}</tr>`).join('');
  const any = baseMoved();
  rp('.rp-reset-all').hidden = !any;
  $('.rp-state').textContent = any ? '· changed' : '';
  refreshResetAll();
};
let bcTimer;
const saveBase = () => {
  clearTimeout(bcTimer);
  $('.saved').textContent = 'Saving…';
  bcTimer = setTimeout(async () => {
    const colors = Object.fromEntries(ROLES.map(r => [r.key, {vars: r.vars, light: roleHex('light', r), dark: roleHex('dark', r)}]));
    const res = await fetch('/__tweaks/ramp', {method: 'POST', body: JSON.stringify({ramp: baseMoved() ? {state: bc, from: system, system: nextSystem(), colors, accent: accentHex(), css: bcStyle.textContent} : null})});
    const out = await res.json();
    $('.saved').textContent = res.ok ? `Saved to _local/generated/${out.file}` : `Not saved: ${out.error}`;
  }, 400);
};
const stopMsg = res => { if (res.hit) status.textContent = `Stopped at the contrast limit: ${res.hit.tx} on ${res.hit.bg} would drop below 4.5:1.`; };
const bcChanged = () => { applyBase(); showBase(); saveBase(); current && renderEditor(); };
rpBody.addEventListener('input', e => {
  const el = e.target, t = theme();
  if (el.classList.contains('bc-pick')) bc.base = el.value;
  else if (el.dataset.bc) {
    const k = el.dataset.bc, step = +el.step;
    // Hue, tint and paper change every grey at once, so the stopper checks both themes.
    const res = ['tint', 'paper'].includes(k) ? guardedMove(v => (bc[k] = v), bc[k], +el.value, step, ['light', 'dark']) : (bc[k] = +el.value, {value: +el.value});
    if (res.value !== +el.value) el.value = res.value;
    stopMsg(res);
  } else if (el.hasAttribute('data-l')) {
    const key = el.closest('.rp-row').dataset.key, L = bc.l[t];
    const res = guardedMove(v => (L[key] = v), L[key], +el.value, 0.001, [t]);
    if (res.value !== +el.value) el.value = res.value;
    stopMsg(res);
  } else if (el.classList.contains('bc-fam')) bc.famFollow = el.checked;
  else return;
  bcChanged();
});
rpBody.addEventListener('change', e => {
  if (!e.target.classList.contains('bc-hex')) return;
  const v = e.target.value.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(v)) { bc.base = v; bcChanged(); }
});
rpBody.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.closest('.bc-dots')) bc.accH = b.dataset.h === 'follow' ? null : +b.dataset.h;
  else if (b.classList.contains('rp-reset')) { const key = b.closest('.rp-row').dataset.key, f = freshBase(); for (const th of ['light', 'dark']) bc.l[th][key] = f.l[th][key]; }
  else if (b.classList.contains('rp-reset-all')) bc = freshBase();
  else return;
  bcChanged();
  if (b.classList.contains('rp-reset-all')) status.textContent = 'Back to the site’s colors.';
});
const rampBox = $('.ramp');
try { rampBox.open = sessionStorage.getItem('tweak-panel-ramp-open') === '1'; } catch {}
rampBox.ontoggle = () => { try { sessionStorage.setItem('tweak-panel-ramp-open', rampBox.open ? '1' : ''); } catch {} };
applyBase();
buildBase();
// A theme flip swaps which theme the lightness sliders edit.
new MutationObserver(buildBase).observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme']});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', buildBase);

// --- Shadows: three levels of five equal layers, one ink in light-dark(), laid over today's shadow variables while "Three levels" is on.
// ⚠ Each level replaces every variable listed for it; the pamphlet's sideways shadow stays as it is.
const LEVELS = [
  {key: 'low', name: '--shadow-low', hint: 'cover tiles at rest, inline code', vars: ['--shadow-low', '--shadow-lift', '--cover-grid-shadow', '--inline-code-shadow']},
  {key: 'mid', name: '--shadow', hint: 'images, map, YouTube, book cover', vars: ['--shadow', '--shadow-on-page', '--book-shadow']},
  {key: 'high', name: '--shadow-high', hint: 'menus, search, tooltips, map popup', vars: ['--shadow-high', '--shadow-raised', '--megamenu-shadow', '--search-panel-shadow', '--tooltip-shadow', '--place-popup-shadow', '--book-shadow-back']}
];
const HOVER_VARS = ['--shadow-lift-raised', '--cover-grid-shadow-hover'];
const freshShadows = () => ({on: false, low: {reach: 2, strength: 2.5}, mid: {reach: 7, strength: 8}, high: {reach: 14.5, strength: 10}, darkK: 2.4, tint: true, hover: 'mid'});
let sh = savedShadows?.state || freshShadows();
const shOn = () => sh.on;
const r2 = v => Math.round(v * 100) / 100;
const shLayers = reach => [16, 8, 4, 2, 1].map(d => r2(reach / d));
const shPct = lvl => r2(Math.min(100, sh[lvl].strength * sh.darkK));
const shValue = lvl => shLayers(sh[lvl].reach).map(n => `0 ${n}px ${n}px color-mix(in srgb, var(--shadow-ink) ${shPct(lvl)}%, transparent)`).join(', ');
const shInk = () => `light-dark(rgb(${sh.tint ? '65 73 88' : '0 0 0'} / ${r2(1 / sh.darkK)}), rgb(0 0 0))`;
const shCss = () => `:root {\n  --shadow-ink: ${shInk()};\n${LEVELS.map(l => `  ${l.name}:\n    ${shValue(l.key).split(', 0').join(',\n    0')};`).join('\n')}\n}\n/* Cover grid hover: ${sh.hover === 'mid' ? '--shadow' : '--shadow-high'} */`;
const shStyle = Object.assign(document.createElement('style'), {id: 'tweak-panel-shadows'});
document.head.append(shStyle);
const applyShadows = () => {
  if (!sh.on) return (shStyle.textContent = '');
  const decl = [`--shadow-ink: ${shInk()} !important;`];
  for (const l of LEVELS) for (const v of l.vars) decl.push(`${v}: ${shValue(l.key)} !important;`);
  for (const v of HOVER_VARS) decl.push(`${v}: ${shValue(sh.hover)} !important;`);
  // Component variables are set on their own element, so every element gets the overrides, not just the root.
  shStyle.textContent = `:root, :root * { ${decl.join(' ')} }`;
};
const shBody = $('.sh-body');
const shq = q => shBody.querySelector(q);
const shSlider = (path, label, min, max, step, unit) => `<div class="ctl"><span class="prop">${label}</span><span class="val" data-out="${path}"></span><input type="range" data-path="${path}" min="${min}" max="${max}" step="${step}"></div>`;
const shGet = path => path.split('.').reduce((o, k) => o[k], sh);
const shSet = (path, v) => { const ks = path.split('.'), last = ks.pop(); ks.reduce((o, k) => o[k], sh)[last] = v; };
const buildShadows = () => {
  shBody.innerHTML = `
    <div class="seg"><button class="sh-mode" data-on="0">Today’s shadows</button><button class="sh-mode" data-on="1">Three levels</button></div>
    <div class="el-text">Flip between the two to compare on this page. Both themes follow the same sliders; dark is the light strength × the dark factor, in black.</div>
    ${LEVELS.map(l => `<h3>${l.key === 'mid' ? 'Default' : l.key[0].toUpperCase() + l.key.slice(1)} <code>${l.name}</code></h3><div class="el-text">${l.hint}</div>${shSlider(`${l.key}.reach`, 'reach (px)', 1, 48, 0.5)}${shSlider(`${l.key}.strength`, 'strength (%)', 1, 20, 0.1)}`).join('')}
    <h3>Both themes</h3>
    ${shSlider('darkK', 'dark ×', 1, 6, 0.1)}
    <label class="stopper"><input type="checkbox" class="sh-tint"> Tint light shadows blue-grey (#414958)</label>
    <div class="ctl"><span class="prop">cover hover goes to</span><select class="sh-hover"><option value="mid">Default</option><option value="high">High</option></select></div>
    <button class="link sh-reset">Back to the starting values</button>`;
  showShadows();
};
const showShadows = () => {
  shBody.querySelectorAll('.sh-mode').forEach(b => b.setAttribute('aria-pressed', String(!!+b.dataset.on === sh.on)));
  shBody.querySelectorAll('input[type=range]').forEach(i => { i.value = shGet(i.dataset.path); i.disabled = !sh.on; });
  shBody.querySelectorAll('[data-out]').forEach(o => (o.textContent = shGet(o.dataset.out)));
  shq('.sh-tint').checked = sh.tint; shq('.sh-tint').disabled = !sh.on;
  shq('.sh-hover').value = sh.hover; shq('.sh-hover').disabled = !sh.on;
  $('.sh-state').textContent = sh.on ? '· three levels' : '';
  refreshResetAll();
};
let shTimer;
const saveShadows = () => {
  clearTimeout(shTimer);
  $('.saved').textContent = 'Saving…';
  shTimer = setTimeout(async () => {
    const res = await fetch('/__tweaks/shadows', {method: 'POST', body: JSON.stringify({shadows: sh.on ? {state: sh, css: shCss()} : null})});
    const out = await res.json();
    $('.saved').textContent = res.ok ? `Saved to _local/generated/${out.file}` : `Not saved: ${out.error}`;
  }, 400);
};
shBody.addEventListener('input', e => {
  const el = e.target;
  if (el.dataset.path) shSet(el.dataset.path, +el.value);
  else if (el.classList.contains('sh-tint')) sh.tint = el.checked;
  else if (el.classList.contains('sh-hover')) sh.hover = el.value;
  else return;
  applyShadows(); showShadows(); saveShadows();
});
shBody.addEventListener('click', e => {
  if (e.target.classList.contains('sh-mode')) sh.on = !!+e.target.dataset.on;
  else if (e.target.classList.contains('sh-reset')) sh = {...freshShadows(), on: sh.on};
  else return;
  applyShadows(); showShadows(); saveShadows();
});
const shBox = $('.shadows');
try { shBox.open = sessionStorage.getItem('tweak-panel-shadows-open') === '1'; } catch {}
shBox.ontoggle = () => { try { sessionStorage.setItem('tweak-panel-shadows-open', shBox.open ? '1' : ''); } catch {} };
applyShadows();
buildShadows();

// --- Cover card: the details card on a jam, book or film takes the hue of its cover's color family at a lightness and color strength set per theme (cover.css). Laid over the page only while moved.
const CM_VARS = {lLight: '--card-l-light', cLight: '--cover-meta-c-light', lDark: '--card-l-dark', cDark: '--cover-meta-c-dark', leaderFade: '--cover-meta-leader-fade', leaderGap: '--cover-meta-leader-gap'};
const CM_UNITS = {leaderFade: '%', leaderGap: 'em'};
const cmVal = k => `${cm[k]}${CM_UNITS[k] || ''}`;
const cmCard = () => document.querySelector('.cover-meta, .media-meta');
const cmFromCss = () => {
  const el = cmCard(), fallback = {lLight: 0.94, cLight: 0.02, lDark: 0.15, cDark: 0.025, leaderFade: 40, leaderGap: 0.5};
  if (!el) return fallback;
  const cs = getComputedStyle(el);
  return Object.fromEntries(Object.entries(CM_VARS).map(([k, v]) => { const n = parseFloat(cs.getPropertyValue(v)); return [k, Number.isFinite(n) ? n : fallback[k]]; }));
};
const CM_START = cmFromCss();
let cm = {...CM_START, ...(savedCoverCard?.state || {})};
const cmMoved = () => Object.keys(CM_VARS).some(k => cm[k] !== CM_START[k]);
const cmCss = () => `/* --card-l-* sit on :root in media-meta.css, the rest on .cover-meta in cover.css */\n.cover-meta {\n${Object.entries(CM_VARS).map(([k, v]) => `  ${v}: ${cmVal(k)};`).join('\n')}\n}`;
const cmStyle = Object.assign(document.createElement('style'), {id: 'tweak-panel-cover-card'});
document.head.append(cmStyle);
const applyCoverCard = () => (cmStyle.textContent = cmMoved() ? `.cover-meta, .media-meta { ${Object.entries(CM_VARS).map(([k, v]) => `${v}: ${cmVal(k)} !important;`).join(' ')} }` : '');
const cmBody = $('.cm-body');
const cmSlider = (key, label, min, max, step) => `<div class="ctl" data-key="${key}"><span class="prop">${label} <button class="link cm-undo" data-key="${key}">reset</button></span><span class="val" data-out="${key}"></span><input type="range" data-key="${key}" min="${min}" max="${max}" step="${step}"></div>`;
const buildCoverCard = () => {
  cmBody.innerHTML = `
    <div class="el-text">The card under a jam, book or film takes its cover's hue (the duotone family); these set how light it is and how much color it carries, in each theme. The page is 0.967 light and 0.199 dark.</div>
    ${cmCard() ? '' : '<div class="el-text"><strong>No cover card on this page.</strong> Open a jam, book or film to see it.</div>'}
    <h3>Light theme</h3>
    ${cmSlider('lLight', 'lightness', 0.85, 1, 0.005)}${cmSlider('cLight', 'color strength (max)', 0, 0.08, 0.0025)}
    <h3>Dark theme</h3>
    ${cmSlider('lDark', 'lightness', 0.08, 0.4, 0.005)}${cmSlider('cDark', 'color strength (max)', 0, 0.08, 0.0025)}
    <h3>Leader dots</h3>
    <div class="el-text">From each label to its value, on cards 44rem and wider. Fade mixes the dots' faint text color toward the card; 0% is the faint text color itself.</div>
    ${cmSlider('leaderFade', 'fade toward the card (%)', 0, 90, 5)}${cmSlider('leaderGap', 'gap around the dots (em)', 0, 2, 0.05)}
    <div class="ctl"><span class="prop">preview color family</span><select class="cm-family"><option value="">this post's</option>${['gray', 'red', 'orange', 'green', 'blue'].map(f => `<option>${f}</option>`).join('')}</select></div>
    <div class="el-text cm-read"></div>
    <button class="link cm-reset">Back to the site’s values</button>`;
  showCoverCard();
};
const cmRead = () => {
  const el = cmCard(), out = cmBody.querySelector('.cm-read');
  if (!el || !out) return;
  const bg = toRgba(getComputedStyle(el).backgroundColor), page = toRgba(getComputedStyle(document.body).backgroundColor);
  const ratio = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100; };
  const text = el.querySelector('dd, p'), label = el.querySelector('dt');
  out.textContent = `${theme()} theme, ${el.dataset.coverColor || 'no'} family: card ${toHex(getComputedStyle(el).backgroundColor)}, ${luminance(bg) < luminance(page) ? 'darker' : 'lighter'} than the page by ${ratio(bg, page)}:1` + (text ? ` · text ${ratio(toRgba(getComputedStyle(text).color), bg)}:1` : '') + (label ? ` · labels ${ratio(toRgba(getComputedStyle(label).color), bg)}:1` : '');
};
const showCoverCard = () => {
  cmBody.querySelectorAll('input[type=range]').forEach(i => (i.value = cm[i.dataset.key]));
  cmBody.querySelectorAll('[data-out]').forEach(o => (o.textContent = cmVal(o.dataset.out)));
  cmBody.querySelectorAll('.ctl[data-key]').forEach(c => c.classList.toggle('changed', cm[c.dataset.key] !== CM_START[c.dataset.key]));
  $('.cm-state').textContent = cmMoved() ? '· moved' : '';
  cmRead();
  refreshResetAll();
};
let cmTimer;
const saveCoverCard = () => {
  clearTimeout(cmTimer);
  $('.saved').textContent = 'Saving…';
  cmTimer = setTimeout(async () => {
    const res = await fetch('/__tweaks/cover-card', {method: 'POST', body: JSON.stringify({coverCard: cmMoved() ? {state: cm, from: CM_START, css: cmCss()} : null})});
    const out = await res.json().catch(() => ({error: 'restart the tweak panel (npm run tweaks) to save the cover card'}));
    $('.saved').textContent = res.ok && out.file ? `Saved to _local/generated/${out.file}` : `Not saved: ${out.error}`;
  }, 400);
};
cmBody.addEventListener('input', e => {
  const el = e.target;
  if (el.type === 'range') { cm[el.dataset.key] = +el.value; applyCoverCard(); showCoverCard(); saveCoverCard(); }
  else if (el.classList.contains('cm-family')) {
    const card = cmCard();
    if (!card) return;
    card.dataset.tpFamily ??= card.dataset.coverColor || '';
    const f = el.value || card.dataset.tpFamily;
    f ? (card.dataset.coverColor = f) : card.removeAttribute('data-cover-color');
    cmRead();
  }
});
cmBody.addEventListener('click', e => {
  if (e.target.classList.contains('cm-undo')) cm[e.target.dataset.key] = CM_START[e.target.dataset.key];
  else if (e.target.classList.contains('cm-reset')) cm = {...CM_START};
  else return;
  applyCoverCard(); showCoverCard(); saveCoverCard();
});
// The theme switch fades the colors, so read again once it has settled.
new MutationObserver(() => setTimeout(cmRead, 700)).observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme']});
const cmBox = $('.cover-card');
try { cmBox.open = sessionStorage.getItem('tweak-panel-cover-card-open') === '1'; } catch {}
cmBox.ontoggle = () => { try { sessionStorage.setItem('tweak-panel-cover-card-open', cmBox.open ? '1' : ''); } catch {} cmRead(); };
applyCoverCard();
buildCoverCard();

// --- Cluster spacing: one master (--cluster-space in variables.css) sets the gap between content clusters; the section gap is 1.5 times it and the gap below a heading half of it. The slider steps through the space tokens.
const CS_STEPS = ['--space-l', '--space-l-xl', '--space-xl', '--space-xl-2xl', '--space-2xl', '--space-2xl-3xl', '--space-3xl'];
const csPx = v => { const p = document.createElement('div'); p.style.cssText = `position:absolute;visibility:hidden;block-size:${v}`; document.body.append(p); const h = p.getBoundingClientRect().height; p.remove(); return Math.round(h); };
const csFromCss = () => getComputedStyle(document.documentElement).getPropertyValue('--cluster-space').trim().match(/--space-[\w-]+/)?.[0] || '--space-xl-2xl';
const CS_START = csFromCss();
let cs = savedCluster?.state?.step || CS_START;
const csMoved = () => cs !== CS_START;
const csStyle = Object.assign(document.createElement('style'), {id: 'tweak-panel-cluster-space'});
document.head.append(csStyle);
const applyCluster = () => (csStyle.textContent = csMoved() ? `:root { --cluster-space: var(${cs}) !important; }` : '');
const csBody = $('.cs-body');
const showCluster = () => {
  const i = CS_STEPS.indexOf(cs);
  csBody.innerHTML = `
    <div class="el-text">The gap between content clusters: above every section heading and between sections. The other two follow it: sections 1.5 times it, a heading to its content half of it. Paragraph spacing is separate.</div>
    <div class="ctl${csMoved() ? ' changed' : ''}"><span class="prop">master <button class="link cs-undo">reset</button></span><span class="val">${cs}</span><input type="range" min="0" max="${CS_STEPS.length - 1}" step="1" value="${i}"></div>
    <div class="el-text">At ${innerWidth}px wide: clusters ${csPx('var(--cluster-space)')}px · sections ${csPx('var(--section-space)')}px · heading to content ${csPx('var(--heading-space)')}px${csMoved() ? ` (the site has ${CS_START})` : ''}.</div>`;
  $('.cs-state').textContent = csMoved() ? '· moved' : '';
  refreshResetAll();
};
let csTimer;
const saveCluster = () => {
  clearTimeout(csTimer);
  $('.saved').textContent = 'Saving…';
  csTimer = setTimeout(async () => {
    const res = await fetch('/__tweaks/cluster-space', {method: 'POST', body: JSON.stringify({clusterSpace: csMoved() ? {state: {step: cs}, from: CS_START, width: innerWidth} : null})});
    const out = await res.json().catch(() => ({error: 'restart the tweak panel (npm run tweaks) to save the cluster spacing'}));
    $('.saved').textContent = res.ok && out.file ? `Saved to _local/generated/${out.file}` : `Not saved: ${out.error}`;
  }, 400);
};
csBody.addEventListener('input', e => { if (e.target.type !== 'range') return; cs = CS_STEPS[+e.target.value]; applyCluster(); showCluster(); saveCluster(); });
csBody.addEventListener('click', e => { if (!e.target.classList.contains('cs-undo')) return; cs = CS_START; applyCluster(); showCluster(); saveCluster(); });
addEventListener('resize', () => showCluster());
const csBox = $('.cluster-space');
try { csBox.open = sessionStorage.getItem('tweak-panel-cluster-space-open') === '1'; } catch {}
csBox.ontoggle = () => { try { sessionStorage.setItem('tweak-panel-cluster-space-open', csBox.open ? '1' : ''); } catch {} };
applyCluster();
showCluster();

$('.reset-everything').onclick = resetEverything;
panelReady = true;
refreshResetAll();

// The stopper is on unless it was turned off here before.
try { stopBox().checked = localStorage.getItem('tweak-panel-stop') !== 'off'; } catch { stopBox().checked = true; }
stopBox().onchange = () => { try { localStorage.setItem('tweak-panel-stop', stopOn() ? 'on' : 'off'); } catch {} };
const toggle = $('.toggle');
const setOpen = open => {
  panel.hidden = !open;
  layer.hidden = !open;
  try { sessionStorage.setItem('tweak-panel-open', open ? '1' : ''); } catch {}
};
toggle.onclick = () => setOpen(panel.hidden);
try { setOpen(!!sessionStorage.getItem('tweak-panel-open')); } catch { setOpen(false); }
