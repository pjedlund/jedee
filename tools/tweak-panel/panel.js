// Tweak panel UI, injected into every page by server.js. Lives in a shadow root so site CSS and panel CSS never meet.
// Two tabs: Pick sets which token a picked element uses; Adjust changes what the site-wide tokens are worth. ⌘Z / ⇧⌘Z undo and redo both.
const PAGE = location.pathname;
const [tokens, saved, savedScale, savedRamp, savedShadows, system, savedCoverCard, savedCluster, savedButtons, savedTables, savedTitleGap] = await Promise.all([fetch('/__tweaks/tokens').then(r => r.json()), fetch(`/__tweaks/list?page=${encodeURIComponent(PAGE)}`).then(r => r.json()), fetch('/__tweaks/scale').then(r => r.json()), fetch('/__tweaks/ramp').then(r => r.json()), fetch('/__tweaks/shadows').then(r => r.json()), fetch('/__tweaks/system').then(r => r.json()), fetch('/__tweaks/cover-card').then(r => (r.ok ? r.json() : null)).catch(() => null), fetch('/__tweaks/cluster-space').then(r => (r.ok ? r.json() : null)).catch(() => null), fetch('/__tweaks/buttons').then(r => (r.ok ? r.json() : null)).catch(() => null), fetch('/__tweaks/tables').then(r => (r.ok ? r.json() : null)).catch(() => null), fetch('/__tweaks/title-gap').then(r => (r.ok ? r.json() : null)).catch(() => null)]);
let entries = saved; // [{selector, label, text, width, tweaks: {prop: {from, to, token, exact?}}, note}]
let current = null; // {entry, el, base, used}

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
// Text held in inline children counts too, so a heading whose words sit in its anchor link still gets type rows.
const textish = el => hasText(el) || (!!el.textContent.trim() && el.children.length > 0 && [...el.children].every(c => /^inline/.test(getComputedStyle(c).display)));
const contrastFor = el => {
  if (!(el instanceof SVGElement) && !textish(el) && el.querySelector('svg')) el = el.querySelector('svg');
  const cs = getComputedStyle(el);
  const graphic = el instanceof SVGElement;
  if (!graphic && !textish(el)) return null;
  // Lines have no fill area, so a fill color on them means nothing; their stroke is what you see.
  const paint = graphic ? (isColor(cs.fill) && !/^(line|polyline)$/.test(el.localName) ? cs.fill : cs.stroke) : cs.color;
  if (!isColor(paint)) return null;
  const bg = backdrop(graphic ? el.closest('svg').parentElement : el);
  if (!bg) return {ratio: null, needs: null, kind: 'text'};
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

// --- The tokens an element can pick from, resolved at this window width and theme.
const SHADOWS = ['--shadow-low', '--shadow', '--shadow-high'];
const ZERO = {name: '0', label: '0', css: '0', v: 0};
const tokenOpts = (file, keep = () => true, label = n => n) => tokens[file].filter(t => keep(t.name)).map(t => ({name: t.name, label: label(t.name), css: `var(${t.cssVar})`, v: resolvePx(t.cssVar)}));
const numberOpts = file => tokens[file].map(t => ({name: t.name, label: t.name, css: `var(${t.cssVar})`, v: t.value}));
const sizeOpts = () => tokenOpts('textSizes', () => true, n => n.replace('step-min-', '−').replace('step-', ''));
// Single space steps, plus the rhythm spaces from variables.css on margins; an in-between pair (s-m, l-xl…) joins when the element already uses one.
const RHYTHM = ['snug', 'heading', 'cluster', 'section'].map(n => ({name: `${n}-space`, label: n, css: `var(--${n}-space)`, cssVar: `--${n}-space`}));
const spaceOpts = (site, rhythm) => {
  const opts = [ZERO, ...tokenOpts('spacing', n => !n.includes('-')), ...(rhythm ? RHYTHM.map(o => ({...o, v: resolvePx(o.cssVar)})) : [])];
  const pair = !opts.some(o => Math.abs(o.v - site) < 0.5) && tokenOpts('spacing', n => n.includes('-')).find(o => Math.abs(o.v - site) < 0.5);
  return pair ? [...opts, pair] : opts;
};
const roleHex = name => { probe.style.cssText = `position:absolute;visibility:hidden;color:var(${name})`; return toHex(getComputedStyle(probe).color); };
// The site's color roles, read from the page: text roles lightest first, backgrounds and lines darkest first.
const ROLE_SETS = {text: [/^--color-(text(-|$)|.+-text$)/, -1], bg: [/^--color-bg(-|$)/, 1], line: [/^--color-(line|separator)/, 1]};
const roleOpts = (set, none) => {
  const [re, dir] = ROLE_SETS[set];
  const list = [...getComputedStyle(document.documentElement)].filter(p => re.test(p)).map(name => ({name: name.replace(/^--color-/, ''), label: name.replace(/^--color-/, ''), css: `var(${name})`, v: roleHex(name), swatch: true})).filter(o => o.v).sort((a, b) => dir * (luminance(toRgba(a.v)) - luminance(toRgba(b.v))));
  return none ? [{name: 'none', label: 'none', css: 'transparent', v: null, swatch: true}, ...list] : list;
};
// Every color variable, roles before palette steps, for a color that matches nothing in its own row (a separator's --color-separator, say).
const anyRole = hex => [...getComputedStyle(document.documentElement)].filter(p => p.startsWith('--color-')).sort((a, b) => /\d$/.test(a) - /\d$/.test(b)).map(name => ({name: name.replace(/^--color-/, ''), label: name.replace(/^--color-/, ''), css: `var(${name})`, v: roleHex(name), swatch: true})).find(o => o.v === hex);
const shadowOpts = () => [{name: 'none', css: 'none'}, ...SHADOWS.map(s => ({name: s.slice(2), css: `var(${s})`}))].map(o => { probe.style.cssText = `box-shadow:${o.css}`; return {...o, label: o.name, v: getComputedStyle(probe).boxShadow}; });

// --- Which properties an element gets: only those it has, each a row of token buttons.
const round1 = v => Math.round(v * 10) / 10;
const pxCtl = (group, prop, read, opts) => ({group, prop, opts, read, eq: (a, b) => a != null && b != null && Math.abs(a - b) < 0.5, show: v => `${round1(v)}px`});
const numCtl = (group, prop, read, opts) => ({group, prop, opts, read, eq: (a, b) => Math.abs(a - b) < 0.01, show: v => String(Math.round(v * 100) / 100)});
const colorCtl = (prop, read, opts) => {
  const site = read(), extra = site && !opts.some(o => o.v === site) && anyRole(site);
  return {group: 'Color', prop, opts: extra ? [...opts, extra] : opts, read, eq: (a, b) => a === b, show: v => v || 'transparent', color: true};
};
const sizeTargetOf = el => (el instanceof SVGElement ? el.closest('svg') : /^(img|video|canvas)$/.test(el.localName) ? el : el.querySelector('svg')) || el;
const controlsFor = el => {
  const cs = getComputedStyle(el);
  const n = v => parseFloat(v) || 0;
  const now = () => getComputedStyle(el);
  const svg = el instanceof SVGElement;
  const text = !svg && textish(el);
  const list = [];
  const colorOf = prop => () => { const [t, p] = targetOf(el, prop); return toHex(getComputedStyle(t).getPropertyValue(p)); };
  // Boxy things (images, panels, cards) get edge rows even with no border today, so a border or shadow can be tried.
  const boxy = !svg && (/^(img|picture|video|canvas|iframe|figure|pre)$/.test(el.localName) || toHex(cs.backgroundColor) || cs.boxShadow !== 'none' || n(cs.borderTopLeftRadius) > 0 || n(cs.borderTopWidth) > 0);

  if (text) {
    list.push(pxCtl('Type', 'font-size', () => n(now().fontSize), sizeOpts()));
    list.push(numCtl('Type', 'font-weight', () => n(now().fontWeight), numberOpts('textWeights')));
    list.push(numCtl('Type', 'line-height', () => { const c = now(); return c.lineHeight === 'normal' ? 1.2 : n(c.lineHeight) / n(c.fontSize); }, numberOpts('textLeading')));
  }

  // ⚠ SVG shapes are painted by fill/stroke, not color, so the logo mark needs these.
  if (svg) {
    if (isColor(cs.fill)) list.push(colorCtl('fill', colorOf('fill'), roleOpts('text')));
    if (isColor(cs.stroke)) list.push(colorCtl('stroke', colorOf('stroke'), roleOpts('text')));
  } else {
    if (text) list.push(colorCtl('color', colorOf('color'), roleOpts('text')));
    const inner = el.querySelector('svg');
    // currentColor icons already follow color; only a hard-coded fill needs its own row.
    if (!text && inner && toHex(getComputedStyle(inner).fill) && toHex(getComputedStyle(inner).fill) !== toHex(cs.color)) list.push(colorCtl('svg fill', colorOf('svg fill'), roleOpts('text')));
    if (boxy) list.push(colorCtl('background-color', colorOf('background-color'), roleOpts('bg', true)));
    if (n(cs.borderTopWidth) > 0) list.push(colorCtl('border-color', () => toHex(now().borderTopColor), roleOpts('line')));
  }

  if (!svg) {
    if (boxy || n(cs.paddingTop) || n(cs.paddingLeft)) {
      list.push(pxCtl('Space', 'padding-block', () => n(now().paddingTop), spaceOpts(n(cs.paddingTop))));
      list.push(pxCtl('Space', 'padding-inline', () => n(now().paddingLeft), spaceOpts(n(cs.paddingLeft))));
    }
    // An inline element (a separator, an icon in a line) carries its own air: one row for both sides, so it stays even.
    if (/^inline/.test(cs.display)) list.push(pxCtl('Space', 'margin-inline', () => n(now().marginLeft), spaceOpts(n(cs.marginLeft))));
    // An item in a flex or grid row is spaced by its parent's gap, not by margins of its own.
    const pcs = el.parentElement && getComputedStyle(el.parentElement);
    if (pcs && /flex|grid/.test(pcs.display)) list.push(pxCtl('Space', 'parent gap', () => { const c = getComputedStyle(el.parentElement); return n(c.columnGap) || n(c.rowGap); }, spaceOpts(n(pcs.columnGap) || n(pcs.rowGap))));
    if (!/^(inline|contents)/.test(cs.display)) {
      list.push(pxCtl('Space', 'margin-block-start', () => n(now().marginTop), spaceOpts(n(cs.marginTop), true)));
      list.push(pxCtl('Space', 'margin-block-end', () => n(now().marginBottom), spaceOpts(n(cs.marginBottom), true)));
    }
    // A grid's or a column flexbox's gap is up-and-down; a row flexbox's gap is sideways.
    if (/grid/.test(cs.display) || (/flex/.test(cs.display) && /column/.test(cs.flexDirection))) list.push(pxCtl('Space', 'row-gap', () => n(now().rowGap), spaceOpts(n(cs.rowGap))));
    else if (/flex/.test(cs.display)) list.push(pxCtl('Space', 'gap', () => n(now().columnGap), spaceOpts(n(cs.columnGap))));
  }

  if (boxy) {
    list.push(pxCtl('Shape', 'border-radius', () => n(now().borderTopLeftRadius), [ZERO, ...tokenOpts('borderRadius')]));
    const bw = pxCtl('Shape', 'border-width', () => n(now().borderTopWidth), [ZERO, ...tokenOpts('borderWidth')]);
    // ⚠ A width does nothing while border-style is none, so a border added from nothing also gets style solid, recorded as its own tweak.
    if (cs.borderTopStyle === 'none') bw.also = (v, entry) => {
      if (v > 0) { setStyle(el, 'border-style', 'solid'); entry.tweaks['border-style'] = {from: 'none', to: 'solid'}; }
      else { clearStyle(el, 'border-style'); delete entry.tweaks['border-style']; }
    };
    list.push(bw);
    list.push({group: 'Shape', prop: 'box-shadow', opts: shadowOpts(), read: () => now().boxShadow, eq: (a, b) => a === b, show: () => 'its own shadow', plain: true});
  }

  // Icons and images are sized by width, not font-size.
  if (svg || /^(img|video|canvas)$/.test(el.localName) || (!text && el.querySelector('svg'))) {
    const t = sizeTargetOf(el);
    list.push(pxCtl('Size', 'size', () => t.getBoundingClientRect().width, sizeOpts()));
  }
  return list;
};

// --- Applying tweaks to the page.
// A key like "svg fill" is the fill of the svg inside the picked element (the logo's link, say); "parent gap" is the gap of the element around it.
const targetOf = (el, key) => (key.startsWith('svg ') ? [el.querySelector('svg') || el, key.slice(4)] : key.startsWith('parent ') ? [el.parentElement || el, key.slice(7)] : [el, key]);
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
  for (const [key, t] of Object.entries(entry.tweaks)) setStyle(el, key, t.exact ? t.to : t.to.replace(/ .*/, ''));
};
const unapply = (el, entry) => Object.keys(entry.tweaks).forEach(key => clearStyle(el, key));
const restoreProp = (el, entry, key) => (entry.tweaks[key] ? setStyle(el, key, entry.tweaks[key].exact ? entry.tweaks[key].to : entry.tweaks[key].to.replace(/ .*/, '')) : clearStyle(el, key));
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
const icon = d => `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
shadow.innerHTML = `
<style>
  :host {
    all: initial;
    --tp-bg: #fbfbfa; --tp-surface: #f0f0ee; --tp-well: #e6e6e3; --tp-raised: #fff; --tp-text: #1d1f22; --tp-muted: #5d6167; --tp-line: #dcdcd8;
    --tp-accent: #b84e0f; --tp-on-accent: #fff; --tp-fail-text: #a3221a;
    --tp-shadow: 0 0 0 1px rgb(0 0 0 / .06), -8px 0 24px rgb(0 0 0 / .1);
    --tp-mark: #c45500;
    --tp-zone-ok: #3a9a52; --tp-zone-fail: #d0261d;
  }
  :host([data-dark]) {
    --tp-bg: #1f2125; --tp-surface: #2a2d32; --tp-well: #17191d; --tp-raised: #3a3d43; --tp-text: #e3e5e8; --tp-muted: #9a9ea5; --tp-line: #33363c;
    --tp-accent: #f08a4b; --tp-on-accent: #17191d; --tp-fail-text: #ffaaa3;
    --tp-shadow: 0 0 0 1px rgb(255 255 255 / .06), -8px 0 24px rgb(0 0 0 / .5);
    --tp-mark: #f08a4b;
    --tp-zone-ok: #5cc272; --tp-zone-fail: #ff5a4f;
  }
  .panel { position: fixed; inset-block: 0; inset-inline-end: 0; z-index: 2147483647; inline-size: 320px; display: flex; flex-direction: column; background: var(--tp-bg); color: var(--tp-text); font: 13px/1.45 system-ui, sans-serif; box-shadow: var(--tp-shadow); color-scheme: light; accent-color: var(--tp-accent); }
  :host([data-dark]) .panel { color-scheme: dark; }
  [hidden] { display: none !important; }
  header { display: grid; gap: 8px; padding: 10px 12px; border-block-end: 1px solid var(--tp-line); }
  .top { display: flex; align-items: center; gap: 6px; }
  .top strong { margin-inline-end: auto; font-size: 14px; }
  .size-up { margin-inline-end: 8px; }
  .icon { inline-size: 30px; block-size: 30px; padding: 0; display: grid; place-items: center; }
  .icon:disabled { opacity: .4; cursor: default; }
  .tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 3px; padding: 3px; border-radius: 8px; background: var(--tp-well); }
  .tabs button { block-size: 28px; border: 0; background: none; color: var(--tp-muted); }
  .tabs button[aria-selected=true] { background: var(--tp-raised); color: var(--tp-text); font-weight: 600; box-shadow: 0 1px 2px rgb(0 0 0 / .15); }
  button.pick { display: flex; align-items: center; justify-content: center; gap: 6px; block-size: 32px; font-weight: 600; }
  .hint, .status { margin: 0; font-size: 12px; color: var(--tp-muted); }
  .status:empty { display: none; }
  footer { display: flex; gap: 8px; align-items: center; padding: 7px 12px; border-block-start: 1px solid var(--tp-line); font-size: 11px; color: var(--tp-muted); }
  footer .saved { flex: 1; min-inline-size: 0; overflow-wrap: anywhere; }
  .body { overflow-y: auto; flex: 1; padding: 0 12px 12px; scrollbar-width: thin; }
  h3 { font-size: 10.5px; font-weight: 600; text-transform: uppercase; letter-spacing: .07em; color: var(--tp-muted); margin: 14px 0 2px; }
  .el-label { font-family: ui-monospace, monospace; font-size: 12px; overflow-wrap: anywhere; }
  .el-text { color: var(--tp-muted); font-size: 12px; }
  .picked { display: flex; gap: 8px; align-items: baseline; padding-block: 10px 0; }
  .picked .el-text { flex: 1; min-inline-size: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .row { padding-block: 5px 3px; }
  .row-head { display: flex; justify-content: space-between; gap: 8px; align-items: baseline; }
  .prop { font-family: ui-monospace, monospace; font-size: 12px; }
  .row.changed .prop { color: var(--tp-accent); font-weight: 600; }
  .readout { font-size: 11.5px; color: var(--tp-muted); text-align: end; font-variant-numeric: tabular-nums; }
  .readout.off { color: var(--tp-accent); }
  .ratio { font-size: 11px; padding: 0 4px; border-radius: 3px; background: var(--tp-surface); margin-inline-start: 6px; }
  .ratio.fail { color: var(--tp-fail-text); font-weight: 600; }
  .rail { display: flex; flex-wrap: wrap; gap: 3px; margin-block-start: 5px; }
  .rail button { flex: 1 1 auto; min-inline-size: 0; block-size: 28px; padding: 0 5px; font-size: 11px; display: inline-flex; align-items: center; justify-content: center; gap: 4px; white-space: nowrap; }
  .rail button.site { border-style: dashed; border-color: var(--tp-muted); }
  .rail button:disabled { opacity: .35; cursor: not-allowed; text-decoration: line-through; }
  .sw { inline-size: 10px; block-size: 10px; border-radius: 2px; flex: none; box-shadow: 0 0 0 1px rgb(128 128 128 / .6); }
  .other li { cursor: default; }
  .excerpt { margin-block-start: 8px; padding-block: 4px; border-radius: 6px; background: var(--tp-well); font: 11px/1.5 ui-monospace, monospace; }
  .ex-line { display: block; inline-size: 100%; box-sizing: border-box; padding: 0 6px; border: 0; border-radius: 0; background: none; color: var(--tp-muted); font: inherit; text-align: start; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  button.ex-line:hover { color: var(--tp-text); text-decoration: underline; }
  .ex-line.picked { color: var(--tp-text); font-weight: 700; background: var(--tp-raised); box-shadow: inset 2px 0 var(--tp-accent); }
  .bt-table { display: grid; grid-template-columns: auto 1fr 1fr; gap: 3px 8px; font-size: 11px; color: var(--tp-muted); }
  .bt-table .on { color: var(--tp-text); font-weight: 600; }
  .bt-table .ratio { margin-inline-start: 2px; }
  .actions { display: flex; gap: 12px; margin-block-start: 6px; }
  .scale { margin-block-start: 10px; padding: 8px 10px; border-radius: 6px; background: var(--tp-surface); }
  .scale summary { cursor: pointer; font-weight: 600; }
  .sc-state, .rp-state, .sh-state, .cs-state, .cm-state, .bt-state, .tb-state, .tg-state { font-weight: 400; color: var(--tp-accent); font-size: 11px; }
  .scale-body, .ramp-body { display: grid; gap: 8px; margin-block-start: 8px; }
  .ctl { display: grid; grid-template-columns: 1fr auto; gap: 0 6px; padding-block: 3px; }
  .ctl.changed .prop { color: var(--tp-accent); font-weight: 600; }
  .val { font-size: 12px; text-align: end; font-variant-numeric: tabular-nums; }
  .ctl select { max-inline-size: 170px; min-inline-size: 0; }
  .ctl input[type=range] { grid-column: 1 / -1; inline-size: 100%; margin: 3px 0 1px; }
  .ctl:not(.changed) .prop .link { display: none; }
  .near { grid-column: 1 / -1; font-size: 11px; color: var(--tp-muted); }
  .seg { display: flex; flex-wrap: wrap; gap: 4px; }
  select { font: inherit; font-size: 12px; color: var(--tp-text); background: var(--tp-bg); border: 1px solid var(--tp-line); border-radius: 6px; padding: 2px 4px; }
  .rp-row { display: grid; grid-template-columns: 16px 1fr auto; gap: 2px 6px; align-items: center; padding-block: 4px; border-radius: 4px; }
  .rp-row.flash { outline: 2px solid var(--tp-accent); outline-offset: 2px; }
  .rp-row .cs { inline-size: 16px; block-size: 16px; border-radius: 3px; box-shadow: 0 0 0 1px var(--tp-line); }
  .rp-row .prop { white-space: nowrap; }
  .rp-row .val { font-family: ui-monospace, monospace; font-size: 11px; }
  .rp-row label { grid-column: 1 / -1; display: grid; grid-template-columns: 12px 1fr; gap: 0 4px; align-items: center; font-size: 10.5px; color: var(--tp-muted); }
  .rp-row .trk { display: grid; gap: 1px; }
  .rp-row label input { inline-size: 100%; margin: 2px 0 0; }
  .rp-row:not(.changed) .prop .link { display: none; }
  .zone { block-size: 3px; border-radius: 2px; opacity: .7; }
  .bc-base { display: flex; gap: 6px; align-items: center; margin-block: 6px; }
  .bc-base input[type=color] { inline-size: 40px; block-size: 28px; padding: 0; border: 1px solid var(--tp-line); border-radius: 4px; background: none; }
  .bc-base input[type=text] { inline-size: 74px; font: 12px ui-monospace, monospace; padding: 4px; }
  .bc-info { font-size: 11px; color: var(--tp-muted); }
  .stopper { display: inline-flex; gap: 5px; align-items: center; font-size: 12px; cursor: pointer; }
  .stopper input { margin: 0; }
  .chips { display: flex; flex-wrap: wrap; gap: 4px; }
  .chips > * { font-size: 11.5px; padding: 2px 8px; border-radius: 12px; border: 1px solid var(--tp-line); background: var(--tp-surface); color: var(--tp-text); }
  .chips button { border-color: var(--tp-accent); }
  textarea { inline-size: 100%; box-sizing: border-box; min-block-size: 64px; font: inherit; padding: 6px 8px; color: var(--tp-text); background: var(--tp-surface); border: 1px solid var(--tp-line); border-radius: 6px; resize: vertical; margin-block-start: 4px; }
  textarea:focus-visible, button:focus-visible, input:focus-visible, select:focus-visible { outline: 2px solid var(--tp-accent); outline-offset: 2px; }
  button { font: inherit; font-size: 12px; padding: 4px 10px; cursor: pointer; color: var(--tp-text); background: var(--tp-surface); border: 1px solid var(--tp-line); border-radius: 6px; }
  button:hover:not(:disabled) { border-color: var(--tp-muted); }
  button[aria-pressed=true] { background: var(--tp-accent); border-color: var(--tp-accent); color: var(--tp-on-accent); font-weight: 600; }
  button.link { border: 0; background: none; padding: 0; color: var(--tp-accent); font-size: 11.5px; border-radius: 2px; }
  .prop .link { margin-inline-start: 8px; font-family: system-ui, sans-serif; font-weight: 400; }
  ol { padding-inline-start: 22px; margin: 4px 0; }
  li { padding-block: 4px; cursor: pointer; }
  li::marker { color: var(--tp-muted); font-size: 12px; }
  li:hover .el-label { color: var(--tp-accent); }
  .missing { color: var(--tp-fail-text) !important; }
  .toggle { position: fixed; inset-block-end: 12px; inset-inline-end: 12px; z-index: 2147483647; font: 600 12px/1 system-ui, sans-serif; padding: 8px 12px; color: var(--tp-text); background: var(--tp-bg); border: 1px solid var(--tp-line); border-radius: 999px; box-shadow: var(--tp-shadow); }
  .panel:not([hidden]) ~ .toggle { inset-inline-end: 332px; }
  /* The picked element gets four corner marks, outside its edge so borders and radii stay visible; they fade while you drag. */
  .box { position: absolute; z-index: 2147483646; pointer-events: none; transition: opacity .15s; }
  .box i { position: absolute; inline-size: 10px; block-size: 10px; border: 0 solid color-mix(in srgb, var(--tp-mark) 85%, transparent); }
  .box i:nth-of-type(1) { inset-block-start: -7px; inset-inline-start: -7px; border-block-start-width: 1.5px; border-inline-start-width: 1.5px; }
  .box i:nth-of-type(2) { inset-block-start: -7px; inset-inline-end: -7px; border-block-start-width: 1.5px; border-inline-end-width: 1.5px; }
  .box i:nth-of-type(3) { inset-block-end: -7px; inset-inline-start: -7px; border-block-end-width: 1.5px; border-inline-start-width: 1.5px; }
  .box i:nth-of-type(4) { inset-block-end: -7px; inset-inline-end: -7px; border-block-end-width: 1.5px; border-inline-end-width: 1.5px; }
  .box b { position: absolute; inset-block-start: -30px; inset-inline-start: -7px; font: 600 11px/18px system-ui, sans-serif; padding: 0 6px; border-radius: 4px; background: var(--tp-bg); color: var(--tp-text); box-shadow: 0 0 0 1px var(--tp-line); white-space: nowrap; }
  .box.quiet { opacity: .15; }
  .box.hover { outline: 1px solid color-mix(in srgb, var(--tp-mark) 55%, transparent); outline-offset: 2px; }
  .box.hover i, .box.hover b { display: none; }
  .marker { position: absolute; z-index: 2147483646; min-inline-size: 18px; block-size: 18px; box-sizing: border-box; padding-inline: 5px; border-radius: 9px; background: var(--tp-mark); color: #fff; font: 700 10px/18px system-ui, sans-serif; text-align: center; cursor: pointer; opacity: .85; box-shadow: 0 0 0 2px var(--tp-bg); }
</style>
<div class="layer"></div>
<div class="panel" hidden>
  <header>
    <div class="top">
      <strong>Tweaks</strong>
      <button class="icon size-down" aria-label="Smaller panel" title="Smaller panel"><span aria-hidden="true" style="font-size:11px;font-weight:600">A−</span></button>
      <button class="icon size-up" aria-label="Larger panel" title="Larger panel"><span aria-hidden="true" style="font-size:14px;font-weight:600">A+</span></button>
      <button class="icon undo" aria-label="Undo (⌘Z)" title="Undo ⌘Z" disabled>${icon('<path d="M5 3 2 6l3 3"/><path d="M2 6h7.5a4 4 0 0 1 0 8H7"/>')}</button>
      <button class="icon redo" aria-label="Redo (⇧⌘Z)" title="Redo ⇧⌘Z" disabled>${icon('<path d="m11 3 3 3-3 3"/><path d="M14 6H6.5a4 4 0 0 0 0 8H9"/>')}</button>
    </div>
    <div class="tabs" role="tablist" aria-label="Mode">
      <button role="tab" data-tab="pick" aria-selected="true">Pick</button>
      <button role="tab" data-tab="adjust" aria-selected="false">Adjust</button>
    </div>
    <button class="pick" aria-pressed="false">${icon('<circle cx="8" cy="8" r="5"/><path d="M8 1v3M8 12v3M1 8h3M12 8h3"/>')}<span>Pick element</span></button>
    <p class="hint" hidden>Changes here move every page that uses the token.</p>
    <p class="status" role="status"></p>
  </header>
  <div class="body">
    <section class="pane pick-pane">
      <section class="editor" hidden></section>
      <div class="nothing">
        <p class="el-text nothing-text">Nothing picked: the page shows as a visitor sees it, tweaks and all.</p>
        <h3>On this page</h3>
        <ol class="entries"></ol>
      </div>
    </section>
    <section class="pane adjust-pane" hidden>
      <div class="used" hidden><h3 class="used-title"></h3><div class="chips"></div></div>
      <details class="scale type-scale"><summary>Type scale <span class="sc-state"></span></summary><div class="scale-body sc-body"></div></details>
      <details class="scale ramp"><summary>Colors <span class="rp-state"></span></summary><div class="ramp-body"></div></details>
      <details class="scale cluster-space"><summary>Cluster spacing <span class="cs-state"></span></summary><div class="scale-body cs-body"></div></details>
      <details class="scale shadows"><summary>Shadows <span class="sh-state"></span></summary><div class="scale-body sh-body"></div></details>
      <details class="scale buttons"><summary>Buttons <span class="bt-state"></span></summary><div class="scale-body bt-body"></div></details>
      <details class="scale title-gap"><summary>Date line <span class="tg-state"></span></summary><div class="scale-body tg-body"></div></details>
      <details class="scale tables"><summary>Tables <span class="tb-state"></span></summary><div class="scale-body tb-body"></div></details>
      <details class="scale cover-card"><summary>Cover card <span class="cm-state"></span></summary><div class="scale-body cm-body"></div></details>
    </section>
  </div>
  <footer><span class="saved" title="In _local/generated/">Saves to Tweaks - ${new Date().toLocaleDateString('sv-SE')}.md</span><button class="link reset-everything" hidden>Reset all</button><span>⌘Z ⇧⌘Z Esc</span></footer>
</div>
<button class="toggle">Tweaks</button>`;

const $ = s => shadow.querySelector(s);
const panel = $('.panel');
const layer = $('.layer');
const status = $('.status');
const editor = $('.editor');
const nothing = $('.nothing');
const pickBtn = $('.pick');
const box = cls => { const b = Object.assign(document.createElement('div'), {className: cls, hidden: true}); b.innerHTML = '<i></i><i></i><i></i><i></i><b></b>'; return b; };
const hoverBox = box('box hover');
const selBox = box('box');
layer.append(hoverBox, selBox);

const place = (b, el) => {
  const r = el.getBoundingClientRect();
  Object.assign(b.style, {top: `${r.top + scrollY}px`, left: `${r.left + scrollX}px`, width: `${r.width}px`, height: `${r.height}px`});
  b.hidden = false;
};

// While a slider is held, the corner marks fade so the edge being tweaked is unobstructed.
panel.addEventListener('pointerdown', e => e.target.type === 'range' && selBox.classList.add('quiet'));
addEventListener('pointerup', () => selBox.classList.remove('quiet'));

// --- Tabs: Pick works on one element, Adjust on the site-wide tokens; the page's marks only show while picking.
let tab = 'pick';
try { tab = sessionStorage.getItem('tweak-panel-tab') || 'pick'; } catch {}
const showLayer = () => (layer.hidden = panel.hidden || tab !== 'pick');
const setTab = t => {
  tab = t;
  shadow.querySelectorAll('[role=tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === t));
  $('.pick-pane').hidden = t !== 'pick';
  $('.adjust-pane').hidden = t !== 'adjust';
  pickBtn.hidden = t !== 'pick';
  $('.hint').hidden = t !== 'adjust';
  if (t !== 'pick') setPicking(false);
  if (t === 'adjust') renderUsed();
  showLayer();
  try { sessionStorage.setItem('tweak-panel-tab', t); } catch {}
};
shadow.querySelectorAll('[role=tab]').forEach(b => (b.onclick = () => setTab(b.dataset.tab)));

// --- Saving: debounced, the whole page's entries each time.
let timer;
const save = () => {
  clearTimeout(timer);
  $('.saved').textContent = 'Saving…';
  timer = setTimeout(async () => {
    const res = await fetch('/__tweaks/save', {method: 'POST', body: JSON.stringify({page: PAGE, entries})});
    const out = await res.json();
    $('.saved').textContent = res.ok ? `Saved · ${out.file}` : `Not saved: ${out.error}`;
  }, 400);
};

// --- Undo: a snapshot of everything the panel can change, taken before each change; a slider drag counts as one step.
const past = [], future = [];
let lastKey = '', lastAt = 0;
const snap = () => JSON.stringify({entries, scale, bc, sh, cm, cs, bt, tb, tg});
const refreshUndo = () => { $('.undo').disabled = !past.length; $('.redo').disabled = !future.length; };
const remember = key => {
  const now = Date.now();
  if (key && key === lastKey && now - lastAt < 1000) return void (lastAt = now);
  lastKey = key || '';
  lastAt = now;
  past.push(snap());
  if (past.length > 200) past.shift();
  future.length = 0;
  refreshUndo();
};
shadow.addEventListener('change', () => (lastKey = ''), true);
const restore = json => {
  const s = JSON.parse(json);
  for (const e of entries) { const el = find(e); if (el) unapply(el, e); }
  entries = s.entries;
  for (const e of entries) { const el = find(e); if (el) apply(el, e); }
  save();
  const differs = (a, b) => JSON.stringify(a) !== JSON.stringify(b);
  if (differs(scale, s.scale)) { scale = s.scale; applyScale(); showScale(); saveScale(); }
  if (differs(bc, s.bc)) { bc = s.bc; applyBase(); showBase(); saveBase(); }
  if (differs(sh, s.sh)) { sh = s.sh; applyShadows(); showShadows(); saveShadows(); }
  if (differs(cm, s.cm)) { cm = s.cm; applyCoverCard(); showCoverCard(); saveCoverCard(); }
  if (differs(cs, s.cs)) { cs = s.cs; applyCluster(); showCluster(); saveCluster(); }
  if (differs(bt, s.bt)) { bt = s.bt; applyButtons(); showButtons(); saveButtons(); }
  if (differs(tb, s.tb)) { tb = s.tb; applyTables(); showTables(); saveTables(); }
  if (differs(tg, s.tg)) { tg = s.tg; applyTitleGap(); showTitleGap(); saveTitleGap(); }
  if (current) {
    const {selector} = current.entry;
    current.entry = entries.find(e => e.selector === selector) || {...current.entry, tweaks: {}, note: ''};
    renderEditor();
  }
  renderList();
  if (tab === 'adjust') renderUsed();
  refreshResetAll();
  refreshUndo();
};
const undo = () => { if (!past.length) return; future.push(snap()); restore(past.pop()); lastKey = ''; status.textContent = ''; };
const redo = () => { if (!future.length) return; past.push(snap()); restore(future.pop()); lastKey = ''; status.textContent = ''; };
$('.undo').onclick = undo;
$('.redo').onclick = redo;

// --- Rendering.
const renderList = () => {
  layer.querySelectorAll('.marker').forEach(m => m.remove());
  $('.entries').innerHTML = entries.length ? '' : '<li class="el-text">Nothing yet.</li>';
  entries.forEach((entry, i) => {
    const el = find(entry);
    const li = document.createElement('li');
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
      Object.assign(m.style, {top: `${Math.max(4, r.top + scrollY - 24)}px`, left: `${Math.max(4, r.left + scrollX - 24)}px`});
      m.onclick = () => select(el);
      layer.append(m);
    }
  });
  if (current) place(selBox, current.el);
  refreshResetAll();
};

// Keep only entries that hold something; an untouched pick leaves no trace in the file.
const persist = () => {
  const {entry} = current;
  const has = Object.keys(entry.tweaks).length || entry.note.trim();
  if (has && !entries.includes(entry)) entries.push(entry);
  if (!has) entries = entries.filter(e => e !== entry);
  save();
  renderList();
};
// Recorded on the entry so the notes file says whether a tweak helps or hurts contrast.
const recordContrast = () => {
  const {entry, el, base} = current;
  const now = atRest(() => contrastFor(el));
  entry.theme = theme();
  if (now?.ratio) entry.contrast = {from: base?.ratio, to: now.ratio, needs: now.needs, kind: now.kind, pass: now.pass};
  else delete entry.contrast;
  return now;
};
// The contrast stop: a color the element would fail with, and that is worse than today, can't be picked.
const blocked = (r, now) => r?.ratio != null && now?.ratio != null && r.ratio < r.needs && r.ratio < now.ratio - 1e-9;

const choose = (c, o) => {
  const {entry, el} = current;
  remember();
  const site = c.opts.find(x => c.eq(x.v, c.site));
  const named = (x, v) => (c.plain ? x.name : `${x.name} (${c.show(v)})`);
  if (c.eq(o.v, c.site)) { clearStyle(el, c.prop); delete entry.tweaks[c.prop]; }
  else {
    setStyle(el, c.prop, o.css);
    entry.tweaks[c.prop] = {from: site ? named(site, c.site) : c.show(c.site), to: o.css, token: named(o, o.v), exact: true};
  }
  c.also?.(o.v, entry);
  persist();
  renderEditor();
};

// --- HTML excerpt: the picked element with its parent, grandparent, nearest siblings and first children, one line each; a line picks its element.
const VOID = /^(img|br|hr|input|meta|link|source|wbr|area|col|embed|track)$/;
const NOT_SHOWN = 'script, style, template, #tweak-panel-host, [data-tp-probe]';
const shorten = (v, n) => (v.length > n ? v.slice(0, n - 1) + '…' : v);
// The panel's own tweaks live in style="", so that attribute is left out.
const openTag = el => `<${el.localName}${[...el.attributes].filter(a => a.name !== 'style').map(a => ` ${a.name}${a.value ? `="${shorten(a.value, 28)}"` : ''}`).join('')}>`;
const oneLine = el => (VOID.test(el.localName) ? openTag(el) : `${openTag(el)}${el.children.length ? '…' : shorten(el.textContent.trim().replace(/\s+/g, ' '), 24)}</${el.localName}>`);
const kids = el => [...el.children].filter(c => !c.matches(NOT_SHOWN));
const excerptFor = el => {
  const lines = [], add = (depth, text, target, picked) => lines.push({depth, text, target, picked});
  const parent = el.parentElement, grand = parent && parent !== document.body ? parent.parentElement : null;
  let d = 0;
  if (grand) add(d++, openTag(grand), grand);
  if (parent) add(d++, openTag(parent), parent);
  const sibs = parent ? kids(parent) : [el], i = sibs.indexOf(el);
  if (i > 1) add(d, '…');
  if (i > 0) add(d, oneLine(sibs[i - 1]), sibs[i - 1]);
  const inside = kids(el);
  if (!inside.length) add(d, oneLine(el), el, true);
  else {
    add(d, openTag(el), el, true);
    inside.slice(0, 3).forEach(c => add(d + 1, oneLine(c), c));
    if (inside.length > 3) add(d + 1, `… ${inside.length - 3} more`);
    add(d, `</${el.localName}>`, el, true);
  }
  if (i < sibs.length - 1) add(d, oneLine(sibs[i + 1]), sibs[i + 1]);
  if (i < sibs.length - 2) add(d, '…');
  if (parent) add(--d, `</${parent.localName}>`, parent);
  if (grand) add(--d, `</${grand.localName}>`, grand);
  const box = Object.assign(document.createElement('div'), {className: 'excerpt'});
  for (const l of lines) {
    const row = Object.assign(document.createElement(l.target && !l.picked ? 'button' : 'div'), {className: `ex-line${l.picked ? ' picked' : ''}`, textContent: l.text, title: l.text});
    row.style.paddingInlineStart = `${6 + l.depth * 12}px`;
    if (l.target && !l.picked) {
      row.title = `Pick ${ownLabel(l.target)}`;
      row.onclick = () => select(l.target);
      row.onmouseenter = () => place(hoverBox, l.target);
      row.onmouseleave = () => (hoverBox.hidden = true);
    }
    box.append(row);
  }
  return box;
};

const renderEditor = () => {
  const {entry, el} = current;
  // Read the site's values with this entry's tweaks taken off, so "from" is always the original.
  unapply(el, entry);
  const controls = atRest(() => controlsFor(el).map(c => ({...c, site: c.read()})));
  current.base = atRest(() => contrastFor(el));
  apply(el, entry);
  const values = atRest(() => controls.map(c => c.read()));
  const nowC = recordContrast();
  // Each color button is tried on the element once, so a failing one can be greyed out before it's clicked.
  const ratios = atRest(() => controls.map(c => (c.color && /^(color|background-color)$/.test(c.prop) && nowC?.ratio != null ? c.opts.map(o => { setStyle(el, c.prop, o.css); const r = contrastFor(el); restoreProp(el, entry, c.prop); return r; }) : null)));
  current.used = [];

  editor.hidden = false;
  nothing.hidden = true;
  editor.innerHTML = `<div class="picked"><span class="el-label"></span><span class="el-text"></span><button class="link deselect">Deselect</button></div>`;
  editor.querySelector('.el-label').textContent = entry.label;
  editor.querySelector('.el-text').textContent = entry.text && `“${entry.text}”`;
  editor.querySelector('.deselect').onclick = deselect;
  editor.append(excerptFor(el));
  if (!controls.length) editor.append(Object.assign(document.createElement('p'), {className: 'el-text', textContent: 'Nothing here takes a token. Write a note instead, or pick the element around it.'}));
  // A tweak here changes this one button; the Buttons section changes every button of its kind.
  if (el.classList.contains('button')) {
    const kind = BT_VARIANTS.findLast(v => el.matches(v.sel));
    const shape = el.hasAttribute('data-icon') ? ' icon' : el.hasAttribute('data-small-button') ? ' small' : '';
    const p = Object.assign(document.createElement('p'), {className: 'el-text', textContent: `A ${kind.label.toLowerCase()}${shape} button. Rows here change this one only. `});
    const go = Object.assign(document.createElement('button'), {className: 'link', textContent: `Change every ${kind.label.toLowerCase()} button`});
    go.onclick = () => { btVariant = kind.key; setTab('adjust'); btBox.open = true; showButtons(); btBox.scrollIntoView({block: 'start'}); };
    p.append(go);
    editor.append(p);
  }

  let group;
  controls.forEach((c, i) => {
    if (c.group !== group) editor.append(Object.assign(document.createElement('h3'), {textContent: (group = c.group)}));
    const v = values[i];
    const match = c.opts.find(o => c.eq(o.v, v));
    const site = c.opts.find(o => c.eq(o.v, c.site));
    if (match && match.name !== '0' && match.name !== 'none') current.used.push({name: match.name, prop: c.prop, color: !!c.color});
    const row = document.createElement('div');
    row.className = 'row';
    row.classList.toggle('changed', !!entry.tweaks[c.prop]);
    row.innerHTML = `<div class="row-head"><span class="prop"></span><span class="readout"></span></div><div class="rail"></div>`;
    row.querySelector('.prop').textContent = c.prop;
    const readout = row.querySelector('.readout');
    readout.textContent = match ? (c.plain ? match.name : `${match.name} · ${c.show(v)}`) : `not a token · ${c.show(v)}`;
    readout.classList.toggle('off', !match);
    if (ratios[i] && nowC) readout.append(Object.assign(document.createElement('span'), {className: `ratio${nowC.pass ? '' : ' fail'}`, textContent: `${nowC.ratio}:1`, title: `Contrast, needs ${nowC.needs} for ${nowC.kind}`}));
    const rail = row.querySelector('.rail');
    c.opts.forEach((o, k) => {
      const b = document.createElement('button');
      b.textContent = o.label;
      if (o.swatch) b.prepend(Object.assign(document.createElement('span'), {className: 'sw', style: `background:${o.v || 'transparent'}`}));
      b.title = c.plain || c.color ? o.name : `${o.name} · ${c.show(o.v)}`;
      b.setAttribute('aria-pressed', o === match);
      if (o === site) { b.classList.add('site'); b.title += ' (the site’s value)'; }
      const r = ratios[i]?.[k];
      if (o !== match && blocked(r, nowC)) { b.disabled = true; b.title += ` — contrast would drop to ${r.ratio}:1, needs ${r.needs}`; }
      b.onclick = () => choose(c, o);
      rail.append(b);
    });
    editor.append(row);
  });

  // Tweaks from an older panel, or on a property this element no longer offers, still apply and can be removed.
  const shown = new Set([...controls.map(c => c.prop), 'border-style']);
  const other = Object.entries(entry.tweaks).filter(([k]) => !shown.has(k));
  if (other.length) {
    editor.append(Object.assign(document.createElement('h3'), {textContent: 'Other tweaks'}));
    const ol = Object.assign(document.createElement('ol'), {className: 'other'});
    for (const [k, t] of other) {
      const li = document.createElement('li');
      li.textContent = `${k}: ${t.from} → ${t.to} `;
      const rm = Object.assign(document.createElement('button'), {className: 'link', textContent: 'remove'});
      rm.onclick = () => { remember(); clearStyle(el, k); delete entry.tweaks[k]; persist(); renderEditor(); };
      li.append(rm);
      ol.append(li);
    }
    editor.append(ol);
  }

  editor.append(Object.assign(document.createElement('h3'), {textContent: 'Note'}));
  const note = Object.assign(document.createElement('textarea'), {value: entry.note, placeholder: 'Anything easier said than picked — “remove the border”, “move this section to the top”'});
  note.oninput = () => { remember(`note:${entry.selector}`); entry.note = note.value; persist(); };
  const actions = Object.assign(document.createElement('div'), {className: 'actions'});
  const resetEl = Object.assign(document.createElement('button'), {className: 'link', textContent: 'Reset this element', hidden: !Object.keys(entry.tweaks).length});
  resetEl.onclick = () => { remember(); unapply(el, entry); entry.tweaks = {}; persist(); renderEditor(); status.textContent = 'This element is back to the site’s values.'; };
  const remove = Object.assign(document.createElement('button'), {className: 'link', textContent: 'Remove this entry', hidden: !entries.includes(entry)});
  remove.onclick = () => { remember(); unapply(el, entry); entries = entries.filter(e => e !== entry); save(); deselect(); };
  actions.append(resetEl, remove);
  editor.append(note, actions);
  selBox.querySelector('b').textContent = ownLabel(el);
  place(selBox, el);
};

// --- Adjust tab: the tokens the last picked element uses, each a way into the section that sets it.
function renderUsed() {
  const used = current?.used || [];
  $('.used').hidden = !used.length;
  if (!used.length) return;
  $('.used-title').textContent = `Used by ${current.entry.label}`;
  const chips = $('.used .chips');
  chips.innerHTML = '';
  const seen = new Set();
  for (const u of used) {
    if (seen.has(u.name)) continue;
    seen.add(u.name);
    const roleRow = u.color && rpBody.querySelector(`.rp-row[data-key="${u.name}"]`);
    const step = u.prop === 'font-size' && sc(`.sc-step option[value="${stepOf(u.name)}"]`);
    const space = /^(padding|margin|gap|row-gap)/.test(u.prop);
    const rhythm = /-space$/.test(u.name);
    const open = rhythm ? () => { csBox.open = true; csBox.scrollIntoView({block: 'start'}); }
      : roleRow ? () => { rampBox.open = true; roleRow.scrollIntoView({block: 'center'}); roleRow.classList.add('flash'); setTimeout(() => roleRow.classList.remove('flash'), 1200); }
      : step ? () => { scaleBox.open = true; sc('.sc-step').value = stepOf(u.name); showScale(); scaleBox.scrollIntoView({block: 'start'}); }
      : space ? () => { scaleBox.open = true; scaleBox.scrollIntoView({block: 'start'}); status.textContent = 'Space tokens follow the body size: tick “Spacing follows the body size” in Type scale.'; }
      : null;
    const chip = document.createElement(open ? 'button' : 'span');
    chip.textContent = u.name;
    if (open) { chip.onclick = open; chip.title = 'Open the section that sets it'; } else chip.title = 'No site-wide control for this token here';
    chips.append(chip);
  }
}

// --- Reset all: every value in the panel (type scale, colors, shadows, spacing, buttons, cover card and each element on this page); notes stay.
let panelReady = false;
function refreshResetAll() {
  if (!panelReady) return;
  const any = !isToday() || baseMoved() || shOn() || cmMoved() || csMoved() || btMoved() || tbMoved() || tgMoved() || entries.some(e => Object.keys(e.tweaks).length);
  $('.reset-everything').hidden = !any;
}
function resetEverything() {
  remember();
  scale = fresh(); applyScale(); showScale(); saveScale();
  bc = freshBase(); applyBase(); buildBase(); saveBase();
  sh = freshShadows(); applyShadows(); buildShadows(); saveShadows();
  cm = {...CM_START}; applyCoverCard(); buildCoverCard(); saveCoverCard();
  cs = CS_START; applyCluster(); showCluster(); saveCluster();
  bt = freshButtons(); applyButtons(); showButtons(); saveButtons();
  tb = {...TB_START, colors: {}, sides: true}; applyTables(); showTables(); saveTables();
  tg = TG_START; applyTitleGap(); showTitleGap(); saveTitleGap();
  for (const e of entries) { const el = find(e); if (el) unapply(el, e); e.tweaks = {}; }
  entries = entries.filter(e => e.note.trim());
  save();
  renderList();
  if (current) renderEditor();
  refreshResetAll();
  status.textContent = 'Everything is back to the site’s values. Notes are kept; ⌘Z brings it back.';
}

const select = el => {
  setTab('pick');
  const selector = selectorFor(el);
  const entry = entries.find(e => e.selector === selector) || {selector, label: labelFor(el), text: textFor(el), width: innerWidth, tweaks: {}, note: ''};
  current = {entry, el};
  status.textContent = '';
  renderEditor();
  renderList();
  el.scrollIntoView({block: 'nearest', behavior: 'smooth'});
};
function deselect() {
  current = null;
  editor.hidden = true;
  editor.innerHTML = '';
  nothing.hidden = false;
  selBox.hidden = true;
  renderList();
}

// --- Picking: Pick element clears the selection first, so the page can be seen as it is before the next pick.
const inPanel = e => e.composedPath().includes(host);
// A click on a heading's words lands on its anchor link; climb from a plain inline element to the block that holds the same text. ⚠ Only plain inline: a button is inline-flex and is a box worth picking.
const pickTarget = el => {
  while (el.parentElement && el.parentElement !== document.body && !(el instanceof SVGElement) && getComputedStyle(el).display === 'inline' && el.parentElement.textContent.trim() === el.textContent.trim()) el = el.parentElement;
  return el;
};
const onMove = e => !inPanel(e) && place(hoverBox, pickTarget(e.target));
const onPick = e => {
  if (inPanel(e)) return;
  e.preventDefault();
  e.stopPropagation();
  setPicking(false);
  select(pickTarget(e.target));
};
function setPicking(on) {
  pickBtn.setAttribute('aria-pressed', on);
  pickBtn.querySelector('span').textContent = on ? 'Click something on the page…' : 'Pick element';
  for (const [type, fn] of [['click', onPick], ['mousemove', onMove]]) document[on ? 'addEventListener' : 'removeEventListener'](type, fn, true);
  hoverBox.hidden = true;
}
pickBtn.onclick = () => {
  const on = pickBtn.getAttribute('aria-pressed') !== 'true';
  deselect();
  setPicking(on);
};

// --- Keys: ⌘Z and ⇧⌘Z undo and redo, except while typing, where the field keeps its own undo; Esc stops picking, then deselects.
addEventListener('keydown', e => {
  if (panel.hidden) return;
  const t = e.composedPath()[0];
  const typing = t?.isContentEditable || /^(textarea|select)$/.test(t?.localName) || (t?.localName === 'input' && !/^(range|checkbox|radio|button|color)$/.test(t.type));
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !typing) {
    e.preventDefault();
    e.stopPropagation();
    e.shiftKey ? redo() : undo();
  } else if (e.key === 'Escape') {
    if (pickBtn.getAttribute('aria-pressed') === 'true') setPicking(false);
    else if (current) deselect();
  }
}, true);

// --- Start: put saved tweaks back, show the list, keep the panel open across reloads.
entries.forEach(e => { const el = find(e); if (el) apply(el, e); });
renderList();
addEventListener('resize', renderList);
// A theme flip changes every color, so the open element's rows are rebuilt too.
const syncTheme = () => {
  host.toggleAttribute('data-dark', theme() === 'dark');
  if (current) renderEditor();
};
syncTheme();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', syncTheme);
new MutationObserver(syncTheme).observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme']});

// --- Type scale: the four Utopia numbers (body size and ratio at each end) behind every --size-step-*, moved live on the page root and saved for the whole site.
const VP = tokens.viewports;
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
const applyScale = () => {
  const root = document.documentElement.style, today = isToday(), spaced = scale.spacing && baseChanged();
  for (const t of tokens.textSizes) today ? root.removeProperty(t.cssVar) : root.setProperty(t.cssVar, clampCss(r1(sizeOf('phone', t)), r1(sizeOf('wide', t))), 'important');
  for (const t of tokens.spacing) spaced ? root.setProperty(t.cssVar, clampCss(r1(spaceOf('phone', t)), r1(spaceOf('wide', t))), 'important') : root.removeProperty(t.cssVar);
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
      space: scale.spacing && baseChanged() ? Object.fromEntries(tokens.spacing.map(t => [t.name, {min: Math.round(spaceOf('phone', t)), max: Math.round(spaceOf('wide', t))}])) : null
    }};
    const res = await fetch('/__tweaks/scale', {method: 'POST', body: JSON.stringify(body)});
    const out = await res.json();
    $('.saved').textContent = res.ok ? `Saved · ${out.file}` : `Not saved: ${out.error}`;
  }, 400);
};

const STEPS = [[6, 'H1'], [5, ''], [4, 'H2'], [3, ''], [2, 'H3'], [1, ''], [0, 'Body'], [-1, 'Small'], [-2, '']];
const scBody = $('.sc-body');
scBody.innerHTML = `
  <div class="ctl"><span class="prop">size to change</span><select class="sc-step">${STEPS.map(([n, l]) => `<option value="${n}"${n === 4 ? ' selected' : ''}>${l ? `${l} · ` : ''}${stepName(n)}</option>`).join('')}</select></div>
  <div class="seg"><button class="sc-end" data-end="phone" aria-pressed="false">Phone · ${VP.min}px</button><button class="sc-end" data-end="wide" aria-pressed="true">Wide · ${VP.max}px</button></div>
  <div class="ctl sc-row"><span class="prop">its size<button class="link sc-reset">reset</button></span><span class="val sc-val"></span><input type="range" class="sc-size" min="8" max="220" step="0.5"><span class="near sc-near"></span></div>
  <div class="seg"><button class="sc-mode" data-mode="all" aria-pressed="true">Whole scale follows</button><button class="sc-mode" data-mode="stretch" aria-pressed="false">Body stays, the rest stretch</button></div>
  <label class="stopper"><input type="checkbox" class="sc-space"> Spacing follows the body size</label>
  <div class="el-text sc-numbers"></div>`;
const sc = s => scBody.querySelector(s);
const scStep = () => +sc('.sc-step').value;
function showScale() {
  const n = scStep(), here = (probe.style.cssText = `position:absolute;visibility:hidden;font-size:var(--size-${stepName(n)})`, r1(parseFloat(getComputedStyle(probe).fontSize)));
  sc('.sc-size').value = r1(sizeOf(scEnd, tok(n)));
  sc('.sc-val').textContent = `${r1(sizeOf(scEnd, tok(n)))}px`;
  sc('.sc-near').textContent = `at this window (${innerWidth}px): ${here}px`;
  sc('.sc-numbers').textContent = `${VP.min}px: body ${r1(scale.phone.base)}px × ${r3(scale.phone.ratio)} · ${VP.max}px: body ${r1(scale.wide.base)}px × ${r3(scale.wide.ratio)}${isToday() ? ' (today’s scale)' : ` — today ${r1(TODAY.phone.base)} × ${r3(TODAY.phone.ratio)} · ${r1(TODAY.wide.base)} × ${r3(TODAY.wide.ratio)}`}`;
  // The slider's reset only shows when the end being edited differs from today; Reset all covers both ends.
  sc('.sc-row').classList.toggle('changed', !same(scale[scEnd].base, TODAY[scEnd].base) || !same(scale[scEnd].ratio, TODAY[scEnd].ratio));
  refreshResetAll();
  $('.sc-state').textContent = isToday() ? '' : '· changed';
  sc('.sc-space').checked = scale.spacing;
  const stretchOff = n === 0;
  sc('[data-mode=stretch]').disabled = stretchOff;
  if (stretchOff && scMode === 'stretch') setMode('all');
}
const setMode = m => { scMode = m; scBody.querySelectorAll('.sc-mode').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m)); };
sc('.sc-size').oninput = e => {
  remember('sc-size');
  const n = scStep(), v = +e.target.value, t = tok(n).value[edge(scEnd)], s = scale[scEnd], T = TODAY[scEnd];
  if (scMode === 'all' || n === 0) s.base = (T.base * v) / (t * (s.ratio / T.ratio) ** n);
  else s.ratio = Math.min(2, Math.max(1, T.ratio * (v / (t * (s.base / T.base))) ** (1 / n)));
  applyScale();
  showScale();
  saveScale();
};
// An open element's rows read the page, so they're rebuilt once the drag ends.
sc('.sc-size').onchange = () => current && renderEditor();
sc('.sc-step').onchange = showScale;
scBody.querySelectorAll('.sc-end').forEach(b => (b.onclick = () => { scEnd = b.dataset.end; scBody.querySelectorAll('.sc-end').forEach(x => x.setAttribute('aria-pressed', x === b)); showScale(); }));
scBody.querySelectorAll('.sc-mode').forEach(b => (b.onclick = () => setMode(b.dataset.mode)));
sc('.sc-space').onchange = e => { remember(); scale.spacing = e.target.checked; applyScale(); showScale(); saveScale(); };
sc('.sc-reset').onclick = () => { remember(); scale[scEnd] = {...TODAY[scEnd]}; applyScale(); showScale(); saveScale(); current && renderEditor(); };
const keepOpen = (el, key) => {
  try { el.open = sessionStorage.getItem(key) === '1'; } catch {}
  el.addEventListener('toggle', () => { try { sessionStorage.setItem(key, el.open ? '1' : ''); } catch {} });
};
const scaleBox = $('.type-scale');
keepOpen(scaleBox, 'tweak-panel-scale-open');
applyScale();
showScale();
addEventListener('resize', showScale);

// --- Colors: the starting values come from the theme's colorSystem.json; moving anything overrides the settings variables (--color-base, the angles, --tint, each role's --l-*) and the site's formulas in variables.css do the rest.
const HINTS = {'bg-low': 'darkened', bg: 'the page', 'bg-high': 'raised', 'bg-higher': 'fields, cards', 'text-strong': 'headings', text: 'body', 'text-muted': 'header links, counts', 'text-dimmed': 'date line, placeholder', 'text-faint': 'decoration', line: 'rules', 'line-strong': 'field borders'};
const ROLES = Object.entries(system.roles).map(([key, themes]) => ({key, hint: HINTS[key] ?? '', ...themes}));
const role = key => ROLES.find(r => r.key === key);
const BGS = ['bg-low', 'bg', 'bg-high', 'bg-higher'].map(role), TEXTS = ['text-strong', 'text', 'text-muted'].map(role);
// Family colors: each shade keeps its distance from the family's angle (the vivid twins sit a few degrees off); the -subdued twins are dark theme's.
const FAMILY = Object.fromEntries(Object.entries(system.family).map(([fam, shades]) => [fam, Object.entries(shades).map(([shade, v]) => ({name: shade === 'color' ? fam : `${fam}-${shade}`, extra: v.hue - shades.color.hue}))]));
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
// The accent keys stay in the state, unmoved, so a saved round still lists a complete colorSystem.json.
const freshBase = () => ({base: system.base, tint: system.tint, paper: system.paperHue, acc: system.accent.hue, accC: system.accent.c, accH: null, famFollow: true, ...Object.fromEntries(Object.keys(system.family).map(fam => [fam, system.family[fam].color.hue])), l: Object.fromEntries(['light', 'dark'].map(t => [t, Object.fromEntries(ROLES.map(r => [r.key, r[t].l]))]))});
const sameState = (a, b) => JSON.stringify(a) === JSON.stringify(b);
let bc = savedRamp?.state?.base ? {...freshBase(), ...savedRamp.state} : freshBase();
const baseMoved = () => !sameState(bc, freshBase());
const roleMoved = key => ['light', 'dark'].some(t => Math.abs(bc.l[t][key] - freshBase().l[t][key]) > 1e-9);
const B = () => toOklch(bc.base);
const hueOf = (which, b = B()) => (which === 'paper' ? b.h + bc.paper : b.h);
const roleHexOf = (t, r, L = bc.l[t][r.key]) => { const b = B(), sp = r[t]; return oklchHex(L, Math.min(b.c, system.chromaCap) * sp.k * bc.tint, hueOf(sp.hue, b)); };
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
function applyBase() {
  if (!baseMoved()) return (bcStyle.textContent = '');
  const n = nextSystem();
  const d = [`--color-base: ${n.base}`, `--tint: ${n.tint}`, `--hue-paper: ${n.paperHue}`, `--hue-accent: ${n.accent.hue}`, `--c-accent: ${n.accent.c}`, `--hue-accent-text: ${n.accent.text.hue}`];
  for (const [fam, shades] of Object.entries(n.family)) for (const [shade, v] of Object.entries(shades)) d.push(`--hue-${shade === 'color' ? fam : `${fam}-${shade}`}: ${v.hue}`);
  for (const [key, themes] of Object.entries(n.roles)) for (const t of ['light', 'dark']) d.push(`--l-${key}-${t}: ${themes[t].l}`);
  bcStyle.textContent = `:root { ${d.map(x => `${x} !important;`).join(' ')} }`;
}
const shown = (t, r) => roleHexOf(t, r);
const ratioHex = (a, b) => { const [l1, l2] = [luminance([...rgb(a), 1]), luminance([...rgb(b), 1])].sort((x, y) => y - x); return (l1 + 0.05) / (l2 + 0.05); };
// Required pairs: strong, body and muted text on every background, at 4.5:1.
const pairsFor = t => TEXTS.flatMap(tx => BGS.map(bg => ({tx: tx.key, bg: bg.key, r: ratioHex(shown(t, tx), shown(t, bg))})));
const blocker = (before, after) => after.find((p, k) => p.r < 4.5 && p.r < before[k].r - 1e-9);
// The stop, always on: a move that would push a required pair under 4.5:1 stops at the last value that kept it.
const guardedMove = (set, from, to, step, themes) => {
  set(to);
  if (from === to) return {value: to};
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
    const hex = roleHexOf(t, r, L);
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
function buildBase() {
  const t = theme();
  rpBody.innerHTML = `
    <div class="el-text">Every theme color comes from the base's hue and colorfulness. Both themes follow; a slider stops by itself where text would drop under 4.5:1.</div>
    <div class="bc-base"><input type="color" class="bc-pick" aria-label="Base color"><input type="text" class="bc-hex" spellcheck="false" aria-label="Base color hex"><span class="bc-info"></span></div>
    ${bcSlider('tint', 'tint in the greys', 0, 3, 0.05)}
    ${bcSlider('paper', 'paper hue <small>from base</small>', -180, 180, 1)}
    <h3>Family colors</h3>
    <label class="stopper"><input type="checkbox" class="bc-fam"> Red, green and blue follow the base</label>
    ${bcSlider('red', 'red <small>from base</small>', -180, 180, 1)}${bcSlider('green', 'green <small>from base</small>', -180, 180, 1)}${bcSlider('blue', 'blue <small>from base</small>', -180, 180, 1)}
    <h3>Lightness, ${t} theme <small>switch the site's theme to edit the other</small></h3>
    ${ROLES.map(r => `<div class="rp-row" data-key="${r.key}"><span class="cs"></span><span class="prop" title="${r.hint}">${r.key}<button class="link rp-reset">reset</button></span><span class="val"></span>
      <label>L<span class="trk"><input type="range" data-l min="0" max="1" step="0.001" aria-label="${r.key} lightness"><span class="zone"></span></span></label></div>`).join('')}
    <button class="link rp-reset-all">Back to the site's colors</button>`;
  showBase();
}
function showBase() {
  const t = theme(), b = B();
  rp('.bc-pick').value = bc.base; rp('.bc-hex').value = bc.base;
  rp('.bc-info').textContent = `hue ${Math.round(b.h)}°, colorfulness ${r3(b.c)}${b.c > system.chromaCap ? ` (greys take ${system.chromaCap})` : ''}`;
  const outs = {tint: `${Math.round(bc.tint * 100)}%`, paper: `${bc.paper}°`, red: `${bc.red}°`, green: `${bc.green}°`, blue: `${bc.blue}°`};
  for (const [k, v] of Object.entries(outs)) { rp(`[data-out="${k}"]`).textContent = v; const i = rp(`[data-bc="${k}"]`); i.value = bc[k]; i.disabled = ['red', 'green', 'blue'].includes(k) && !bc.famFollow; }
  rp('.bc-fam').checked = bc.famFollow;
  for (const r of ROLES) {
    const row = rp(`.rp-row[data-key="${r.key}"]`), hex = shown(t, r);
    // Text roles show their weakest pair: the lowest contrast on any of the four backgrounds.
    const worst = TEXTS.includes(r) ? ` · ${Math.min(...BGS.map(bg => ratioHex(hex, shown(t, bg)))).toFixed(1)}:1` : '';
    row.querySelector('.cs').style.background = hex;
    row.querySelector('.val').textContent = `${hex} · ${bc.l[t][r.key].toFixed(3)}${worst}`;
    row.classList.toggle('changed', roleMoved(r.key));
    const i = row.querySelector('input'); i.value = bc.l[t][r.key];
    i.closest('.trk').querySelector('.zone').style.background = zoneFor(t, r);
  }
  const any = baseMoved();
  rp('.rp-reset-all').hidden = !any;
  $('.rp-state').textContent = any ? '· changed' : '';
  refreshResetAll();
}
let bcTimer;
function saveBase() {
  clearTimeout(bcTimer);
  $('.saved').textContent = 'Saving…';
  bcTimer = setTimeout(async () => {
    const colors = Object.fromEntries(ROLES.map(r => [r.key, {vars: r.vars, light: roleHexOf('light', r), dark: roleHexOf('dark', r)}]));
    const res = await fetch('/__tweaks/ramp', {method: 'POST', body: JSON.stringify({ramp: baseMoved() ? {state: bc, from: system, system: nextSystem(), colors, accent: accentHex(), css: bcStyle.textContent} : null})});
    const out = await res.json();
    $('.saved').textContent = res.ok ? `Saved · ${out.file}` : `Not saved: ${out.error}`;
  }, 400);
}
const stopMsg = res => { if (res.hit) status.textContent = `Stopped at the contrast limit: ${res.hit.tx} on ${res.hit.bg} would drop below 4.5:1.`; };
const bcChanged = () => { applyBase(); showBase(); saveBase(); current && renderEditor(); };
rpBody.addEventListener('input', e => {
  const el = e.target, t = theme();
  if (el.classList.contains('bc-pick')) { remember('bc-pick'); bc.base = el.value; }
  else if (el.dataset.bc) {
    const k = el.dataset.bc, step = +el.step;
    remember(`bc:${k}`);
    // Tint and paper change every grey at once, so the stop checks both themes.
    const res = ['tint', 'paper'].includes(k) ? guardedMove(v => (bc[k] = v), bc[k], +el.value, step, ['light', 'dark']) : (bc[k] = +el.value, {value: +el.value});
    if (res.value !== +el.value) el.value = res.value;
    stopMsg(res);
  } else if (el.hasAttribute('data-l')) {
    const key = el.closest('.rp-row').dataset.key, L = bc.l[t];
    remember(`bc-l:${key}`);
    const res = guardedMove(v => (L[key] = v), L[key], +el.value, 0.001, [t]);
    if (res.value !== +el.value) el.value = res.value;
    stopMsg(res);
  } else if (el.classList.contains('bc-fam')) { remember(); bc.famFollow = el.checked; }
  else return;
  bcChanged();
});
rpBody.addEventListener('change', e => {
  if (!e.target.classList.contains('bc-hex')) return;
  const v = e.target.value.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(v)) { remember(); bc.base = v; bcChanged(); }
});
rpBody.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.classList.contains('rp-reset')) { remember(); const key = b.closest('.rp-row').dataset.key, f = freshBase(); for (const th of ['light', 'dark']) bc.l[th][key] = f.l[th][key]; }
  else if (b.classList.contains('rp-reset-all')) { remember(); bc = freshBase(); }
  else return;
  bcChanged();
  if (b.classList.contains('rp-reset-all')) status.textContent = 'Back to the site’s colors.';
});
const rampBox = $('.ramp');
keepOpen(rampBox, 'tweak-panel-ramp-open');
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
function applyShadows() {
  if (!sh.on) return (shStyle.textContent = '');
  const decl = [`--shadow-ink: ${shInk()} !important;`];
  for (const l of LEVELS) for (const v of l.vars) decl.push(`${v}: ${shValue(l.key)} !important;`);
  for (const v of HOVER_VARS) decl.push(`${v}: ${shValue(sh.hover)} !important;`);
  // Component variables are set on their own element, so every element gets the overrides, not just the root.
  shStyle.textContent = `:root, :root * { ${decl.join(' ')} }`;
}
const shBody = $('.sh-body');
const shq = q => shBody.querySelector(q);
const shSlider = (path, label, min, max, step) => `<div class="ctl"><span class="prop">${label}</span><span class="val" data-out="${path}"></span><input type="range" data-path="${path}" min="${min}" max="${max}" step="${step}"></div>`;
const shGet = path => path.split('.').reduce((o, k) => o[k], sh);
const shSet = (path, v) => { const ks = path.split('.'), last = ks.pop(); ks.reduce((o, k) => o[k], sh)[last] = v; };
function buildShadows() {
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
}
function showShadows() {
  shBody.querySelectorAll('.sh-mode').forEach(b => b.setAttribute('aria-pressed', String(!!+b.dataset.on === sh.on)));
  shBody.querySelectorAll('input[type=range]').forEach(i => { i.value = shGet(i.dataset.path); i.disabled = !sh.on; });
  shBody.querySelectorAll('[data-out]').forEach(o => (o.textContent = shGet(o.dataset.out)));
  shq('.sh-tint').checked = sh.tint; shq('.sh-tint').disabled = !sh.on;
  shq('.sh-hover').value = sh.hover; shq('.sh-hover').disabled = !sh.on;
  $('.sh-state').textContent = sh.on ? '· three levels' : '';
  refreshResetAll();
}
let shTimer;
function saveShadows() {
  clearTimeout(shTimer);
  $('.saved').textContent = 'Saving…';
  shTimer = setTimeout(async () => {
    const res = await fetch('/__tweaks/shadows', {method: 'POST', body: JSON.stringify({shadows: sh.on ? {state: sh, css: shCss()} : null})});
    const out = await res.json();
    $('.saved').textContent = res.ok ? `Saved · ${out.file}` : `Not saved: ${out.error}`;
  }, 400);
}
shBody.addEventListener('input', e => {
  const el = e.target;
  if (el.dataset.path) { remember(`sh:${el.dataset.path}`); shSet(el.dataset.path, +el.value); }
  else if (el.classList.contains('sh-tint')) { remember(); sh.tint = el.checked; }
  else if (el.classList.contains('sh-hover')) { remember(); sh.hover = el.value; }
  else return;
  applyShadows(); showShadows(); saveShadows();
});
shBody.addEventListener('click', e => {
  if (e.target.classList.contains('sh-mode')) { remember(); sh.on = !!+e.target.dataset.on; }
  else if (e.target.classList.contains('sh-reset')) { remember(); sh = {...freshShadows(), on: sh.on}; }
  else return;
  applyShadows(); showShadows(); saveShadows();
});
keepOpen($('.shadows'), 'tweak-panel-shadows-open');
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
  const c = getComputedStyle(el);
  return Object.fromEntries(Object.entries(CM_VARS).map(([k, v]) => { const n = parseFloat(c.getPropertyValue(v)); return [k, Number.isFinite(n) ? n : fallback[k]]; }));
};
const CM_START = cmFromCss();
let cm = {...CM_START, ...(savedCoverCard?.state || {})};
const cmMoved = () => Object.keys(CM_VARS).some(k => cm[k] !== CM_START[k]);
const cmCss = () => `/* --card-l-* sit on :root in media-meta.css, the rest on .cover-meta in cover.css */\n.cover-meta {\n${Object.entries(CM_VARS).map(([k, v]) => `  ${v}: ${cmVal(k)};`).join('\n')}\n}`;
const cmStyle = Object.assign(document.createElement('style'), {id: 'tweak-panel-cover-card'});
document.head.append(cmStyle);
function applyCoverCard() { cmStyle.textContent = cmMoved() ? `.cover-meta, .media-meta { ${Object.entries(CM_VARS).map(([k, v]) => `${v}: ${cmVal(k)} !important;`).join(' ')} }` : ''; }
const cmBody = $('.cm-body');
const cmSlider = (key, label, min, max, step) => `<div class="ctl" data-key="${key}"><span class="prop">${label} <button class="link cm-undo" data-key="${key}">reset</button></span><span class="val" data-out="${key}"></span><input type="range" data-key="${key}" min="${min}" max="${max}" step="${step}"></div>`;
function buildCoverCard() {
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
}
const cmRead = () => {
  const el = cmCard(), out = cmBody.querySelector('.cm-read');
  if (!el || !out) return;
  const bg = toRgba(getComputedStyle(el).backgroundColor), page = toRgba(getComputedStyle(document.body).backgroundColor);
  const ratio = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100; };
  const text = el.querySelector('dd, p'), label = el.querySelector('dt');
  out.textContent = `${theme()} theme, ${el.dataset.coverColor || 'no'} family: card ${toHex(getComputedStyle(el).backgroundColor)}, ${luminance(bg) < luminance(page) ? 'darker' : 'lighter'} than the page by ${ratio(bg, page)}:1` + (text ? ` · text ${ratio(toRgba(getComputedStyle(text).color), bg)}:1` : '') + (label ? ` · labels ${ratio(toRgba(getComputedStyle(label).color), bg)}:1` : '');
};
function showCoverCard() {
  cmBody.querySelectorAll('input[type=range]').forEach(i => (i.value = cm[i.dataset.key]));
  cmBody.querySelectorAll('[data-out]').forEach(o => (o.textContent = cmVal(o.dataset.out)));
  cmBody.querySelectorAll('.ctl[data-key]').forEach(c => c.classList.toggle('changed', cm[c.dataset.key] !== CM_START[c.dataset.key]));
  $('.cm-state').textContent = cmMoved() ? '· moved' : '';
  cmRead();
  refreshResetAll();
}
let cmTimer;
function saveCoverCard() {
  clearTimeout(cmTimer);
  $('.saved').textContent = 'Saving…';
  cmTimer = setTimeout(async () => {
    const res = await fetch('/__tweaks/cover-card', {method: 'POST', body: JSON.stringify({coverCard: cmMoved() ? {state: cm, from: CM_START, css: cmCss()} : null})});
    const out = await res.json().catch(() => ({error: 'restart the tweak panel (npm run tweaks) to save the cover card'}));
    $('.saved').textContent = res.ok && out.file ? `Saved · ${out.file}` : `Not saved: ${out.error}`;
  }, 400);
}
cmBody.addEventListener('input', e => {
  const el = e.target;
  if (el.type === 'range') { remember(`cm:${el.dataset.key}`); cm[el.dataset.key] = +el.value; applyCoverCard(); showCoverCard(); saveCoverCard(); }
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
  if (e.target.classList.contains('cm-undo')) { remember(); cm[e.target.dataset.key] = CM_START[e.target.dataset.key]; }
  else if (e.target.classList.contains('cm-reset')) { remember(); cm = {...CM_START}; }
  else return;
  applyCoverCard(); showCoverCard(); saveCoverCard();
});
// The theme switch fades the colors, so read again once it has settled.
new MutationObserver(() => setTimeout(cmRead, 700)).observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme']});
const cmBox = $('.cover-card');
keepOpen(cmBox, 'tweak-panel-cover-card-open');
cmBox.addEventListener('toggle', cmRead);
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
function applyCluster() { csStyle.textContent = csMoved() ? `:root { --cluster-space: var(${cs}) !important; }` : ''; }
const csBody = $('.cs-body');
function showCluster() {
  const i = CS_STEPS.indexOf(cs);
  csBody.innerHTML = `
    <div class="el-text">The gap between content clusters: above every section heading and between sections. The other two follow it: sections 1.5 times it, a heading to its content a quarter of it. Paragraph spacing is separate.</div>
    <div class="ctl${csMoved() ? ' changed' : ''}"><span class="prop">master <button class="link cs-undo">reset</button></span><span class="val">${cs}</span><input type="range" min="0" max="${CS_STEPS.length - 1}" step="1" value="${i}" aria-label="Cluster spacing"></div>
    <div class="el-text">At ${innerWidth}px wide: clusters ${csPx('var(--cluster-space)')}px · sections ${csPx('var(--section-space)')}px · heading to content ${csPx('var(--heading-space)')}px${csMoved() ? ` (the site has ${CS_START})` : ''}.</div>`;
  $('.cs-state').textContent = csMoved() ? '· moved' : '';
  refreshResetAll();
}
let csTimer;
function saveCluster() {
  clearTimeout(csTimer);
  $('.saved').textContent = 'Saving…';
  csTimer = setTimeout(async () => {
    const res = await fetch('/__tweaks/cluster-space', {method: 'POST', body: JSON.stringify({clusterSpace: csMoved() ? {state: {step: cs}, from: CS_START, width: innerWidth} : null})});
    const out = await res.json().catch(() => ({error: 'restart the tweak panel (npm run tweaks) to save the cluster spacing'}));
    $('.saved').textContent = res.ok && out.file ? `Saved · ${out.file}` : `Not saved: ${out.error}`;
  }, 400);
}
// ⚠ While dragging, update the readout in place: re-rendering replaces the slider and ends the drag. The full redraw waits for the release.
csBody.addEventListener('input', e => { if (e.target.type !== 'range') return; remember('cs'); cs = CS_STEPS[+e.target.value]; applyCluster(); e.target.closest('.ctl').querySelector('.val').textContent = cs; e.target.closest('.ctl').classList.toggle('changed', csMoved()); $('.cs-state').textContent = csMoved() ? '· moved' : ''; refreshResetAll(); saveCluster(); });
csBody.addEventListener('change', e => { if (e.target.type !== 'range') return; showCluster(); csBody.querySelector('input[type=range]').focus(); });
csBody.addEventListener('click', e => { if (!e.target.classList.contains('cs-undo')) return; remember(); cs = CS_START; applyCluster(); showCluster(); saveCluster(); });
addEventListener('resize', () => showCluster());
const csBox = $('.cluster-space');
keepOpen(csBox, 'tweak-panel-cluster-space-open');
applyCluster();
showCluster();

// --- Tables: the cell padding values at the top of table.css, stepped through the space tokens and laid over every table.
const TB_STEPS = ['--space-3xs', '--space-2xs', '--space-xs', '--space-xs-s', '--space-s', '--space-s-m', '--space-m', '--space-m-l', '--space-l', '--space-l-xl', '--space-xl'];
const TB_PROPS = {block: {label: 'cell padding-block', prop: '--table-cell-padding-block', hint: 'above and below the text in every cell'}, inline: {label: 'cell padding-inline', prop: '--table-cell-padding-inline', hint: 'between columns, half on each side of a cell'}, edge: {label: 'edge padding', prop: '--table-edge-padding', also: '--table-popout-edge-padding', hint: 'the inset of the caption and the first and last columns'}};
// The values as table.css writes them (var(--space-…)), read from the rule rather than the computed style, which resolves the var().
const tbFromCss = () => {
  const out = {block: '--space-xs-s', inline: '--space-s', edge: '--space-m-l'}; // ⚠ a copy of table.css, used on pages without a table
  for (const sheet of document.styleSheets) {
    let rules;
    try { rules = sheet.cssRules; } catch { continue; }
    for (const r of rules) {
      if (r.selectorText !== '.table-wrapper') continue;
      for (const [k, {prop}] of Object.entries(TB_PROPS)) { const m = r.style.getPropertyValue(prop).match(/--space-[\w-]+/); if (m) out[k] = m[0]; }
    }
  }
  return out;
};
const TB_START = tbFromCss();
// The theme's --color-* roles and ramps, read from the stylesheet rules too: not every browser lists custom properties in a computed style.
const tbColorOpts = () => {
  const names = new Set([...getComputedStyle(document.documentElement)].filter(p => p.startsWith('--color-')));
  const walk = rules => { for (const r of rules) { if (r.style) for (const p of r.style) if (p.startsWith('--color-')) names.add(p); if (r.cssRules) walk(r.cssRules); } };
  for (const sheet of document.styleSheets) { try { walk(sheet.cssRules); } catch {} }
  return [...names].filter(n => /^--color-(bg|text|line|accent|base|gray)/.test(n) && roleHex(n)).sort((a, b) => /\d$/.test(a) - /\d$/.test(b) || a.localeCompare(b));
};
const TB_COLORS = {head: ['head background', '--table-head-bg'], headText: ['head text', '--table-head-color'], rule: ['lines', '--table-rule-color'], stripe: ['row stripes', '--table-stripe']};
let tb = {...TB_START, colors: {}, sides: true, ...(savedTables?.state || {})};
const tbMoved = () => Object.keys(TB_PROPS).some(k => tb[k] !== TB_START[k]) || Object.keys(tb.colors).length > 0 || !tb.sides;
const tbStyle = Object.assign(document.createElement('style'), {id: 'tweak-panel-tables'});
document.head.append(tbStyle);
const tbCss = () => `.table-wrapper.table-wrapper {\n${[...Object.entries(TB_PROPS).filter(([k]) => tb[k] !== TB_START[k]).flatMap(([k, d]) => [d.prop, d.also].filter(Boolean).map(p => `  ${p}: var(${tb[k]});`)), ...Object.entries(tb.colors).map(([k, name]) => `  ${TB_COLORS[k][1]}: var(${name});`), ...(tb.sides ? [] : ['  --table-side: none;'])].join('\n')}\n}`;
function applyTables() { tbStyle.textContent = tbMoved() ? tbCss() : ''; }
const tbBody = $('.tb-body');
function showTables() {
  const count = document.querySelectorAll('.table-wrapper').length;
  tbBody.innerHTML = `
    <div class="el-text">Every table's cell spacing, from the values at the top of <code>table.css</code>. ${count ? `${count} table${count > 1 ? 's' : ''} on this page.` : 'No table on this page: open one with a table to see the change.'}</div>
    ${Object.entries(TB_PROPS).map(([k, d]) => `<div class="ctl${tb[k] !== TB_START[k] ? ' changed' : ''}" data-key="${k}"><span class="prop" title="${d.hint}">${d.label} <button class="link tb-undo">reset</button></span><span class="val">${tb[k].replace('--space-', '')} · ${csPx(`var(${tb[k]})`)}px</span><input type="range" min="0" max="${TB_STEPS.length - 1}" step="1" value="${TB_STEPS.indexOf(tb[k])}" aria-label="${d.label}"></div>`).join('')}
    <div class="el-text">Pixels at ${innerWidth}px wide. The site has ${Object.keys(TB_PROPS).map(k => TB_START[k].replace('--space-', '')).join(' · ')}.</div>
    <h3>Colors and lines</h3>
    ${Object.keys(TB_COLORS).map(k => `<div class="ctl${tb.colors[k] ? ' changed' : ''}"><span class="prop">${TB_COLORS[k][0]}${tb.colors[k] ? ` <button class="link tb-undo" data-color="${k}">reset</button>` : ''}</span><select data-color="${k}"><option value="">as in table.css</option>${tbColorOpts().map(n => `<option value="${n}"${tb.colors[k] === n ? ' selected' : ''}>${n.replace(/^--color-/, '')} ${roleHex(n) || ''}</option>`).join('')}</select></div>`).join('')}
    <label class="stopper"><input type="checkbox" class="tb-sides"${tb.sides ? ' checked' : ''}> Lines down the table's sides</label>`;
  $('.tb-state').textContent = tbMoved() ? '· moved' : '';
  refreshResetAll();
}
let tbTimer;
function saveTables() {
  clearTimeout(tbTimer);
  $('.saved').textContent = 'Saving…';
  tbTimer = setTimeout(async () => {
    const res = await fetch('/__tweaks/tables', {method: 'POST', body: JSON.stringify({tables: tbMoved() ? {state: tb, from: TB_START, width: innerWidth, css: tbCss().replace('.table-wrapper.table-wrapper', '.table-wrapper')} : null})});
    const out = await res.json().catch(() => ({error: 'restart the tweak panel (npm run tweaks) to save the table spacing'}));
    $('.saved').textContent = res.ok && out.file ? `Saved · ${out.file}` : `Not saved: ${out.error}`;
  }, 400);
}
tbBody.addEventListener('input', e => { if (e.target.type !== 'range') return; const k = e.target.closest('[data-key]').dataset.key; remember(`tb-${k}`); tb = {...tb, [k]: TB_STEPS[+e.target.value]}; applyTables(); const ctl = e.target.closest('.ctl'); ctl.querySelector('.val').textContent = `${tb[k].replace('--space-', '')} · ${csPx(`var(${tb[k]})`)}px`; ctl.classList.toggle('changed', tb[k] !== TB_START[k]); $('.tb-state').textContent = tbMoved() ? '· moved' : ''; refreshResetAll(); saveTables(); });
tbBody.addEventListener('click', e => {
  if (!e.target.classList.contains('tb-undo')) return;
  remember();
  const color = e.target.dataset.color;
  if (color) { const {[color]: _, ...rest} = tb.colors; tb = {...tb, colors: rest}; } else { const k = e.target.closest('[data-key]').dataset.key; tb = {...tb, [k]: TB_START[k]}; }
  applyTables(); showTables(); saveTables();
});
tbBody.addEventListener('change', e => {
  if (e.target.matches('select[data-color]')) { remember(); const k = e.target.dataset.color, {[k]: _, ...rest} = tb.colors; tb = {...tb, colors: e.target.value ? {...rest, [k]: e.target.value} : rest}; }
  else if (e.target.matches('.tb-sides')) { remember(); tb = {...tb, sides: e.target.checked}; }
  else return;
  applyTables(); showTables(); saveTables();
});
addEventListener('resize', () => showTables());
keepOpen($('.tables'), 'tweak-panel-tables-open');
applyTables();
showTables();

// --- Date line: --meta-title-gap in meta.css, the space between the date line and the capitals of the title below it, in the title's em.
const TG_SEL = '.meta + h1, .meta + hgroup > h1:first-child';
const tgFromCss = () => {
  const walk = rules => { for (const r of rules) { if (r.selectorText?.replace(/\s+/g, ' ') === TG_SEL) { const v = parseFloat(r.style.getPropertyValue('--meta-title-gap')); if (!isNaN(v)) return v; } if (r.cssRules) { const v = walk(r.cssRules); if (v != null) return v; } } return null; };
  for (const sheet of document.styleSheets) { try { const v = walk(sheet.cssRules); if (v != null) return v; } catch {} }
  return 0.11;
};
const TG_START = tgFromCss();
let tg = savedTitleGap?.state?.em ?? TG_START;
const tgMoved = () => Math.abs(tg - TG_START) > 0.001;
const tgStyle = Object.assign(document.createElement('style'), {id: 'tweak-panel-title-gap'});
document.head.append(tgStyle);
function applyTitleGap() { tgStyle.textContent = tgMoved() ? `${TG_SEL} { --meta-title-gap: ${tg}em !important; }` : ''; }
const tgBody = $('.tg-body');
function showTitleGap() {
  const h = document.querySelector(TG_SEL);
  tgBody.innerHTML = `
    <div class="el-text">The space between the date line and the capitals of the title below it, in the title's em: 0 is flush, about 0.22 the old gap.</div>
    <div class="ctl${tgMoved() ? ' changed' : ''}"><span class="prop">--meta-title-gap <button class="link tg-undo">reset</button></span><span class="val">${tg}em${h ? ` · ${Math.round(parseFloat(getComputedStyle(h).paddingTop))}px` : ''}</span><input type="range" min="0" max="0.3" step="0.01" value="${tg}" aria-label="Date line gap"></div>
    <div class="el-text">${h ? '' : 'No title under a date line on this page: open a post to see it. '}The site has ${TG_START}em.</div>`;
  $('.tg-state').textContent = tgMoved() ? '· moved' : '';
  refreshResetAll();
}
let tgTimer;
function saveTitleGap() {
  clearTimeout(tgTimer);
  $('.saved').textContent = 'Saving…';
  tgTimer = setTimeout(async () => {
    const res = await fetch('/__tweaks/title-gap', {method: 'POST', body: JSON.stringify({titleGap: tgMoved() ? {state: {em: tg}, from: TG_START} : null})});
    const out = await res.json().catch(() => ({error: 'restart the tweak panel (npm run tweaks) to save the date line gap'}));
    $('.saved').textContent = res.ok && out.file ? `Saved · ${out.file}` : `Not saved: ${out.error}`;
  }, 400);
}
// ⚠ Update the readout in place while dragging: re-rendering the section replaces the input and ends the drag after one step.
function updateTitleGap() {
  const h = document.querySelector(TG_SEL);
  tgBody.querySelector('.val').textContent = `${tg}em${h ? ` · ${Math.round(parseFloat(getComputedStyle(h).paddingTop))}px` : ''}`;
  tgBody.querySelector('.ctl').classList.toggle('changed', tgMoved());
  $('.tg-state').textContent = tgMoved() ? '· moved' : '';
  refreshResetAll();
}
tgBody.addEventListener('input', e => { if (e.target.type !== 'range') return; remember('tg'); tg = Math.round(+e.target.value * 100) / 100; applyTitleGap(); updateTitleGap(); saveTitleGap(); });
tgBody.addEventListener('click', e => { if (!e.target.classList.contains('tg-undo')) return; remember(); tg = TG_START; applyTitleGap(); showTitleGap(); saveTitleGap(); });
keepOpen($('.title-gap'), 'tweak-panel-title-gap-open');
applyTitleGap();
showTitleGap();

// --- Buttons: the --button-* values in button.css, laid over it inside the blocks layer, so small, icon and pill buttons keep the values they set.
const BT_VARIANTS = [['default', 'Default', '.button', {}], ['primary', 'Primary', ".button[data-button-variant='primary']", {buttonVariant: 'primary'}], ['secondary', 'Secondary', ".button[data-button-variant='secondary']", {buttonVariant: 'secondary'}], ['tertiary', 'Tertiary', ".button[data-button-variant='tertiary']", {buttonVariant: 'tertiary'}], ['ghost', 'Ghost', '.button[data-ghost-button]', {ghostButton: ''}]].map(([key, label, sel, data]) => ({key, label, sel, data}));
const BT_COLORS = {bg: ['background', '--button-bg'], text: ['text', '--button-color'], border: ['border', '--button-border-color']};
// The two mixes in button.css, as percentages of the button's background; ⚠ keep in step with button.css by hand.
const BT_MIX = {hover: {label: 'hover: background kept (%)', start: 90, css: n => `color-mix(in oklab, var(--button-bg) ${n}%, var(--button-hover-mix))`, prop: '--button-hover-bg'}, borderMix: {label: 'border: background kept (%)', start: 80, css: n => `color-mix(in oklab, var(--button-bg) ${n}%, var(--color-text))`, prop: '--button-border-color'}};
// Hidden sample buttons, one set per theme: light-dark() follows the color-scheme around them, so both themes can be read at once.
const btProbes = Object.fromEntries(['light', 'dark'].map(t => {
  const wrap = Object.assign(document.createElement('div'), {ariaHidden: 'true'});
  wrap.dataset.tpProbe = '';
  wrap.style.cssText = `position:absolute;inset-block-start:0;inset-inline-start:-9999px;visibility:hidden;pointer-events:none;color-scheme:${t};background:var(--color-bg)`;
  const map = {};
  for (const v of BT_VARIANTS) for (const state of ['rest', 'hover']) {
    const b = Object.assign(document.createElement('a'), {className: 'button', textContent: 'Aa'});
    Object.assign(b.dataset, v.data, {tpProbe: ''});
    // Hover read from the same variables the :hover rules use; inline styles beat the layered CSS.
    if (state === 'hover') b.style.cssText = v.key === 'ghost' ? 'background:var(--_ghost-hover-bg);color:var(--button-color)' : 'background:var(--button-hover-bg);color:var(--button-hover-color)';
    map[`${v.key}:${state}`] = b;
    wrap.append(b);
  }
  document.body.append(wrap);
  return [t, {wrap, map}];
}));
const btLoaded = () => !!getComputedStyle(btProbes.light.map['default:rest']).getPropertyValue('--button-bg').trim();
const BT_SHARED = {
  padY: {label: 'padding-block', opts: () => [ZERO, ...tokenOpts('spacing', n => !n.includes('-'))], read: c => parseFloat(c.paddingTop)},
  padX: {label: 'padding-inline', opts: () => [ZERO, ...tokenOpts('spacing', n => !n.includes('-'))], read: c => parseFloat(c.paddingLeft)},
  radius: {label: 'border-radius', opts: () => [ZERO, ...tokenOpts('borderRadius')], read: c => parseFloat(c.borderTopLeftRadius), prop: '--button-radius'},
  border: {label: 'border-width', opts: () => [ZERO, ...tokenOpts('borderWidth')], read: c => parseFloat(c.borderTopWidth), prop: '--button-border-width'},
  size: {label: 'font-size', opts: sizeOpts, read: c => parseFloat(c.fontSize), prop: '--button-font-size'},
  weight: {label: 'font-weight', opts: () => numberOpts('textWeights'), read: c => parseFloat(c.fontWeight), prop: '--button-font-weight', num: true}
};
const btEq = (k, a, b) => Math.abs(a - b) < (BT_SHARED[k].num ? 0.01 : 0.5);
// What button.css gives today, read off the default sample at this window width.
const btSite = () => {
  const laid = btStyle.textContent;
  btStyle.textContent = '';
  const c = getComputedStyle(btProbes.light.map['default:rest']);
  const out = Object.fromEntries(Object.entries(BT_SHARED).map(([k, s]) => { const v = s.read(c); return [k, {v, opt: s.opts().find(o => btEq(k, o.v, v))}]; }));
  btStyle.textContent = laid;
  return out;
};
const freshButtons = () => ({shared: {}, mix: {}, colors: {}});
let bt = {...freshButtons(), ...(savedButtons?.state || {})};
let btVariant = 'default', btHover = false;
const btMoved = () => Object.keys(bt.shared).length > 0 || Object.keys(bt.mix).length > 0 || Object.values(bt.colors).some(c => Object.keys(c).length);
const btColorOpts = () => [...getComputedStyle(document.documentElement)].filter(p => p.startsWith('--color-')).sort((a, b) => /\d$/.test(a) - /\d$/.test(b) || a.localeCompare(b));
const btRules = () => {
  const site = btSite(), rules = [], shared = [];
  const css = k => (bt.shared[k] ? BT_SHARED[k].opts().find(o => o.name === bt.shared[k])?.css : site[k].opt?.css || `${round1(site[k].v)}px`);
  if (bt.shared.padY || bt.shared.padX) shared.push(`--button-padding: ${css('padY')} ${css('padX')};`);
  for (const k of ['radius', 'border', 'size', 'weight']) if (bt.shared[k]) shared.push(`${BT_SHARED[k].prop}: ${css(k)};`);
  for (const [k, m] of Object.entries(BT_MIX)) if (bt.mix[k] != null) shared.push(`${m.prop}: ${m.css(bt.mix[k])};`);
  if (shared.length) rules.push({sel: '.button', decls: shared});
  for (const v of BT_VARIANTS) {
    const c = bt.colors[v.key] || {}, decls = Object.entries(c).map(([k, name]) => `${BT_COLORS[k][1]}: var(${name});`);
    if (decls.length) rules.push(v.key === 'default' && shared.length ? (rules[0].decls.push(...decls), null) : {sel: v.sel, decls});
  }
  return rules.filter(Boolean);
};
const btCss = () => btRules().map(r => `${r.sel} {\n${r.decls.map(d => `  ${d}`).join('\n')}\n}`).join('\n');
// Appended at the end of body, so in the blocks layer it comes after button.css and wins at the same specificity.
const btStyle = Object.assign(document.createElement('style'), {id: 'tweak-panel-buttons'});
const btHoverStyle = Object.assign(document.createElement('style'), {id: 'tweak-panel-buttons-hover'});
document.body.append(btStyle, btHoverStyle);
function applyButtons() { btStyle.textContent = btMoved() ? `@layer blocks {\n${btCss()}\n}` : ''; }
const btHoverCss = `.button:not([data-tp-probe]) { background: var(--button-hover-bg) !important; color: var(--button-hover-color) !important; } .button[data-ghost-button]:not([data-tp-probe]) { background: var(--_ghost-hover-bg) !important; color: var(--button-color) !important; }`;
// Text contrast in both themes, at rest and on hover; the button's background is laid over the page's when it lets the page through.
const btContrast = () => Object.fromEntries(BT_VARIANTS.map(v => [v.key, Object.fromEntries(['light', 'dark'].map(t => [t, Object.fromEntries(['rest', 'hover'].map(s => {
  const b = btProbes[t].map[`${v.key}:${s}`], c = getComputedStyle(b);
  const bg = over(toRgba(c.backgroundColor), over(toRgba(getComputedStyle(btProbes[t].wrap).backgroundColor), [255, 255, 255, 1]));
  const [l1, l2] = [luminance(over(toRgba(c.color), bg)), luminance(bg)].sort((a, b) => b - a);
  return [s, Math.round(((l1 + 0.05) / (l2 + 0.05)) * 100) / 100];
}))]))]));
const BT_NEEDS = 4.5;
const btRatio = r => `<span class="ratio${r < BT_NEEDS ? ' fail' : ''}">${r}:1${r < BT_NEEDS ? ' fails' : ''}</span>`;
const btBody = $('.bt-body');
function showButtons() {
  if (!btLoaded()) { btBody.innerHTML = '<div class="el-text"><strong>No buttons on this page,</strong> so button.css isn’t loaded here. Open /design-system/ to see every kind.</div>'; $('.bt-state').textContent = btMoved() ? '· moved' : ''; return; }
  const site = btSite(), con = btContrast(), v = BT_VARIANTS.find(x => x.key === btVariant), c = bt.colors[v.key] || {};
  const rail = (k, s) => { const opts = s.opts(), pick = bt.shared[k] || site[k].opt?.name; return `<div class="row${bt.shared[k] ? ' changed' : ''}"><div class="row-head"><span class="prop">${s.label}${bt.shared[k] ? ' <button class="link bt-undo" data-key="' + k + '">reset</button>' : ''}</span><span class="readout">${site[k].opt ? '' : `not a token · ${round1(site[k].v)}px`}</span></div><div class="rail">${opts.map(o => `<button data-shared="${k}" data-name="${o.name}" aria-pressed="${o.name === pick}" class="${o.name === site[k].opt?.name ? 'site' : ''}" title="${o.name} · ${s.num ? o.v : round1(o.v) + 'px'}${o.name === site[k].opt?.name ? ' (the site’s value)' : ''}">${o.label}</button>`).join('')}</div></div>`; };
  const mix = (k, m) => { const n = bt.mix[k] ?? m.start; return `<div class="ctl${bt.mix[k] != null ? ' changed' : ''}"><span class="prop">${m.label} <button class="link bt-undo" data-mix="${k}">reset</button></span><span class="val">${n}%</span><input type="range" data-mix="${k}" min="50" max="100" step="1" value="${n}"></div>`; };
  const colors = btColorOpts();
  const sel = k => `<div class="ctl${c[k] ? ' changed' : ''}"><span class="prop">${BT_COLORS[k][0]}${c[k] ? ` <button class="link bt-undo" data-color="${k}">reset</button>` : ''}</span><select data-color="${k}"><option value="">as in button.css</option>${colors.map(n => `<option value="${n}"${c[k] === n ? ' selected' : ''}>${n.replace(/^--color-/, '')} ${roleHex(n) || ''}</option>`).join('')}</select></div>`;
  btBody.innerHTML = `
    <div class="el-text">Every button on the site. The shared values cover all kinds; small, icon and pill buttons keep the ones they set for themselves.</div>
    <label class="stopper"><input type="checkbox" class="bt-hover"${btHover ? ' checked' : ''}> Show every button as hovered</label>
    <h3>All buttons</h3>
    ${Object.entries(BT_SHARED).map(([k, s]) => rail(k, s)).join('')}
    ${Object.entries(BT_MIX).map(([k, m]) => mix(k, m)).join('')}
    <h3>Colors of one kind</h3>
    <div class="seg">${BT_VARIANTS.map(x => `<button class="bt-variant" data-variant="${x.key}" aria-pressed="${x.key === btVariant}">${x.label}${Object.keys(bt.colors[x.key] || {}).length ? ' •' : ''}</button>`).join('')}</div>
    ${Object.keys(BT_COLORS).map(sel).join('')}
    <h3>Text contrast, needs ${BT_NEEDS}</h3>
    <div class="bt-table">${BT_VARIANTS.map(x => `<span class="${x.key === btVariant ? 'on' : ''}">${x.label}</span>${['light', 'dark'].map(t => `<span>${t} ${btRatio(con[x.key][t].rest)} hover ${btRatio(con[x.key][t].hover)}</span>`).join('')}`).join('')}</div>
    <button class="link bt-reset">Back to button.css</button>`;
  $('.bt-state').textContent = btMoved() ? '· moved' : '';
  refreshResetAll();
}
// What changed, in words, for the notes file.
const btChanges = () => {
  const site = btSite(), out = [];
  for (const [k, name] of Object.entries(bt.shared)) out.push(`**${BT_SHARED[k].label}** (all buttons): ${site[k].opt?.name || `${round1(site[k].v)}px`} → ${name}`);
  for (const [k, n] of Object.entries(bt.mix)) out.push(`**${BT_MIX[k].label}** (all buttons): ${BT_MIX[k].start} → ${n}`);
  for (const v of BT_VARIANTS) for (const [k, name] of Object.entries(bt.colors[v.key] || {})) out.push(`**${v.label} ${BT_COLORS[k][0]}:** as in button.css → ${name.replace(/^--color-/, '')}`);
  return out;
};
let btTimer;
function saveButtons() {
  clearTimeout(btTimer);
  $('.saved').textContent = 'Saving…';
  btTimer = setTimeout(async () => {
    const con = btContrast();
    const body = {buttons: btMoved() ? {state: bt, width: innerWidth, changes: btChanges(), css: btCss(), contrast: Object.fromEntries(BT_VARIANTS.map(v => [v.label, con[v.key]])), needs: BT_NEEDS} : null};
    const res = await fetch('/__tweaks/buttons', {method: 'POST', body: JSON.stringify(body)});
    const out = await res.json().catch(() => ({error: 'restart the tweak panel (npm run tweaks) to save the buttons'}));
    $('.saved').textContent = res.ok && out.file ? `Saved · ${out.file}` : `Not saved: ${out.error}`;
  }, 400);
}
const btChange = () => { applyButtons(); showButtons(); saveButtons(); };
btBody.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.classList.contains('bt-variant')) { btVariant = b.dataset.variant; return showButtons(); }
  remember();
  if (b.dataset.shared) { const k = b.dataset.shared, site = btSite()[k].opt?.name; b.dataset.name === site ? delete bt.shared[k] : (bt.shared[k] = b.dataset.name); }
  else if (b.classList.contains('bt-undo')) { if (b.dataset.key) delete bt.shared[b.dataset.key]; if (b.dataset.mix) delete bt.mix[b.dataset.mix]; if (b.dataset.color) delete (bt.colors[btVariant] || {})[b.dataset.color]; }
  else if (b.classList.contains('bt-reset')) bt = freshButtons();
  else return;
  btChange();
});
btBody.addEventListener('input', e => {
  const el = e.target;
  if (el.classList.contains('bt-hover')) { btHover = el.checked; btHoverStyle.textContent = btHover ? btHoverCss : ''; return; }
  // ⚠ A mix slider updates in place while dragging, as a redraw would end the drag; the contrast table redraws on release.
  if (el.dataset.mix) { remember(`bt:${el.dataset.mix}`); const k = el.dataset.mix; +el.value === BT_MIX[k].start ? delete bt.mix[k] : (bt.mix[k] = +el.value); el.closest('.ctl').querySelector('.val').textContent = `${el.value}%`; el.closest('.ctl').classList.toggle('changed', bt.mix[k] != null); $('.bt-state').textContent = btMoved() ? '· moved' : ''; refreshResetAll(); applyButtons(); return saveButtons(); }
  else if (el.dataset.color) { remember(); const c = (bt.colors[btVariant] ??= {}); el.value ? (c[el.dataset.color] = el.value) : delete c[el.dataset.color]; }
  else return;
  btChange();
});
btBody.addEventListener('change', e => { const k = e.target.dataset.mix; if (!k || e.target.type !== 'range') return; showButtons(); btBody.querySelector(`input[data-mix="${k}"]`)?.focus(); });
const btBox = $('.buttons');
keepOpen(btBox, 'tweak-panel-buttons-open');
btBox.addEventListener('toggle', () => btBox.open && showButtons());
// A theme flip changes the swatches in the menus; the contrast table already shows both themes.
new MutationObserver(() => setTimeout(showButtons, 700)).observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme']});
addEventListener('resize', () => btBox.open && showButtons());
applyButtons();
showButtons();

$('.reset-everything').onclick = resetEverything;
panelReady = true;
refreshResetAll();

const toggle = $('.toggle');
const setOpen = open => {
  panel.hidden = !open;
  if (!open) setPicking(false);
  showLayer();
  try { sessionStorage.setItem('tweak-panel-open', open ? '1' : ''); } catch {}
};
toggle.onclick = () => setOpen(panel.hidden);

// Panel size: its own steps (A− / A+), and it undoes the browser's page zoom, so ⌘+ grows only the site. ⚠ Chrome reports page zoom in devicePixelRatio; Safari doesn't, so there the panel zooms with the page.
const SIZES = [1, 1.1, 1.25, 1.5, 1.75];
const NATIVE = devicePixelRatio < 1.6 ? 1 : 2;
let uiSize = 1.25;
try { uiSize = +localStorage.getItem('tweak-panel-size') || 1.25; } catch {}
const fitSize = () => {
  const z = uiSize / (devicePixelRatio / NATIVE);
  panel.style.zoom = z;
  toggle.style.zoom = z;
  $('.size-down').disabled = uiSize <= SIZES[0];
  $('.size-up').disabled = uiSize >= SIZES.at(-1);
};
const stepSize = dir => {
  const i = SIZES.findIndex(s => s >= uiSize - 1e-9);
  uiSize = SIZES[Math.min(SIZES.length - 1, Math.max(0, i + dir))];
  try { localStorage.setItem('tweak-panel-size', uiSize); } catch {}
  fitSize();
};
$('.size-down').onclick = () => stepSize(-1);
$('.size-up').onclick = () => stepSize(1);
addEventListener('resize', fitSize);
fitSize();
setTab(tab);
try { setOpen(!!sessionStorage.getItem('tweak-panel-open')); } catch { setOpen(false); }
