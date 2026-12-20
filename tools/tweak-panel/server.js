// Tweak panel: proxies the dev server (:8080) on :8090 and adds a sidebar for trying values and leaving notes on picked elements; the wiki page "Tuning in the browser" covers it.
// Run: npm run tweaks (with `npm start` already running). It writes only the Tweaks files in _local/generated/, never src/.
import http from 'node:http';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {TOKENS_DIR} from '../../src/_config/utils/theme.js';

const here = path.dirname(fileURLToPath(import.meta.url));
// The active theme's token folder, found the same way the site finds it.
const tokenDir = path.resolve(here, '../..', TOKENS_DIR);
const outDir = path.resolve(here, '../../_local/generated');
const TARGET = 8080;
const PORT = Number(process.env.TWEAK_PORT || 8090);

// File → CSS custom property prefix, as tailwind.config.js names them; used for the "closest token" hints.
const FILES = {
  colors: 'color',
  spacing: 'space',
  textSizes: 'size',
  textLeading: 'leading',
  textWeights: 'font',
  borderRadius: 'border-radius',
  borderWidth: 'border-width'
};

const readJson = name => JSON.parse(fs.readFileSync(path.join(tokenDir, `${name}.json`), 'utf8'));

// Same walk as dtcgToTailwind, keeping the key path for the token's name.
const flatten = (node, trail = [], out = []) => {
  for (const [key, child] of Object.entries(node)) {
    if (key.startsWith('$') || child === null || typeof child !== 'object') continue;
    if (child.$value !== undefined) out.push({name: [...trail, key].join('-'), value: child.$value});
    flatten(child, [...trail, key], out);
  }
  return out;
};

const listTokens = () => ({
  ...Object.fromEntries(Object.entries(FILES).map(([file, prefix]) => [file, flatten(readJson(file)).map(t => ({...t, cssVar: `--${prefix}-${t.name}`}))])),
  viewports: readJson('viewports')
});

// --- Tweak file: a JSON store the panel reads back, and the markdown made from it that Claude reads.
const today = () => new Date().toLocaleDateString('sv-SE');
const storePath = date => path.join(outDir, `Tweaks - ${date}.json`);
const mdPath = date => path.join(outDir, `Tweaks - ${date}.md`);
const readStore = date => (fs.existsSync(storePath(date)) ? JSON.parse(fs.readFileSync(storePath(date), 'utf8')) : {pages: {}});

// Every setting that differs between two colorSystem.json objects, as [dotted key, from, to].
export const systemChanges = (from, to, trail = []) => Object.entries(to).flatMap(([key, value]) => {
  const was = from?.[key], path = [...trail, key];
  if (value && typeof value === 'object') return systemChanges(was, value, path);
  return value === was ? [] : [[path.join('.'), was, value]];
});

export const toMarkdown = (store, date) => {
  const out = [`# Tweaks – ${date}`, '', 'Values tried in the browser and notes, to be fitted into the token system. "Closest" is the nearest token at the window width the tweak was made at.'];
  const s = store.scale;
  if (s) {
    const end = e => `${s.viewports[e === 'phone' ? 'min' : 'max']}px: body ${s.from[e].base}px × ${s.from[e].ratio} → ${s.to[e].base}px × ${s.to[e].ratio}`;
    out.push('', '## Type scale (whole site)', '', `- **Phone end,** ${end('phone')}`, `- **Wide end,** ${end('wide')}`, `- **Spacing follows the body size:** ${s.spacing ? 'yes' : 'no'}`);
    out.push('', 'New `textSizes.json` values (px):', '', ...Object.entries(s.steps).map(([n, v]) => `- \`${n}\`: { "min": ${v.min}, "max": ${v.max} }`));
    if (s.space) out.push('', 'New `spacing.json` values (px):', '', ...Object.entries(s.space).map(([n, v]) => `- \`${n}\`: { "min": ${v.min}, "max": ${v.max} }`));
  }
  const r = store.ramp;
  if (r?.state?.base) {
    const st = r.state, fam = st.famFollow ? 'follow the base' : 'held at the file’s hues';
    out.push('', '## Base color (whole site)', '', `- **Base:** ${st.base}, tint in the greys ${Math.round(st.tint * 100)}%, paper hue ${st.paper}° from the base`, `- **Accent:** ${st.accH == null ? 'follows the base' : `held at ${st.accH}°`}, strength ${st.accC} → ${r.accent}`, `- **Family colors:** ${fam}`);
    if (r.system && r.from) {
      const changes = systemChanges(r.from, r.system);
      out.push('', 'New values for `colorSystem.json` (hues count from the base):', '', ...(changes.length ? changes.map(([key, from, to]) => `- \`${key}\`: ${JSON.stringify(from)} → ${JSON.stringify(to)}`) : ['- (none)']));
    }
    out.push('', 'The colors it gives:', '', ...Object.entries(r.colors).map(([k, v]) => `- **${k}:** light ${v.light} · dark ${v.dark}`), '', 'The overrides the panel laid over the site:', '', '```css', r.css, '```');
  }
  const sh = store.shadows;
  if (sh) {
    const st = sh.state, lv = k => `reach ${st[k].reach}px, strength ${st[k].strength}%`;
    out.push('', '## Shadows (whole site)', '', `- **Low:** ${lv('low')}`, `- **Default:** ${lv('mid')}`, `- **High:** ${lv('high')}`, `- **Dark ×** ${st.darkK}, light tint ${st.tint ? 'blue-grey #414958' : 'none (black)'}, cover hover → ${st.hover === 'mid' ? 'default' : 'high'}`, '', '```css', sh.css, '```');
  }
  const cm = store.coverCard;
  if (cm) {
    const st = cm.state, f = cm.from || {}, v = k => (f[k] !== undefined && f[k] !== st[k] ? `${f[k]} → ${st[k]}` : `${st[k]}`);
    out.push('', '## Cover card (jams, books, films)', '', `- **Light:** lightness ${v('lLight')}, color strength ${v('cLight')}`, `- **Dark:** lightness ${v('lDark')}, color strength ${v('cDark')}`, ...(st.leaderFade !== undefined ? [`- **Leader dots:** fade ${v('leaderFade')}%, gap ${v('leaderGap')}em`] : []), '', 'New values for `.cover-meta` in `cover.css`:', '', '```css', cm.css, '```');
  }
  const cl = store.clusterSpace;
  if (cl) out.push('', '## Cluster spacing (whole site)', '', `- **Master:** ${cl.from} → ${cl.state.step} (tried at ${cl.width}px wide)`, '', 'New value in `variables.css`:', '', '```css', `--cluster-space: var(${cl.state.step});`, '```');
  const bt = store.buttons;
  if (bt) {
    const pair = r => `${r.rest}:1, hover ${r.hover}:1`;
    out.push('', '## Buttons (whole site)', '', `Tried at ${bt.width}px wide.`, '', ...bt.changes.map(c => `- ${c}`));
    out.push('', `Text contrast after the change, needs ${bt.needs}:`, '', ...Object.entries(bt.contrast).map(([kind, t]) => `- **${kind}:** light ${pair(t.light)} · dark ${pair(t.dark)}${[t.light.rest, t.light.hover, t.dark.rest, t.dark.hover].some(r => r < bt.needs) ? ' — **fails**' : ''}`));
    out.push('', 'New values for `button.css` (inside its `@layer blocks`):', '', '```css', bt.css, '```');
  }
  const tg = store.titleGap;
  if (tg) out.push('', '## Date line (whole site)', '', `- **--meta-title-gap:** ${tg.from}em → ${tg.state.em}em`, '', 'New value in `meta.css`:', '', '```css', `--meta-title-gap: ${tg.state.em}em;`, '```');
  const tb = store.tables;
  if (tb) {
    const names = {block: 'cell padding-block', inline: 'cell padding-inline', edge: 'edge padding'};
    out.push('', '## Tables (whole site)', '', `Tried at ${tb.width}px wide.`, '', ...Object.entries(names).filter(([k]) => tb.state[k] !== tb.from[k]).map(([k, n]) => `- **${n}:** ${tb.from[k]} → ${tb.state[k]}`), ...Object.entries(tb.state.colors || {}).map(([k, c]) => `- **${{head: 'head background', headText: 'head text', rule: 'lines', stripe: 'row stripes'}[k]}:** → ${c}`), ...(tb.state.sides === false ? ['- **lines down the sides:** off'] : []), '', 'New values for `.table-wrapper` in `table.css`:', '', '```css', tb.css, '```');
  }
  for (const [page, entries] of Object.entries(store.pages)) {
    out.push('', `## \`${page}\``);
    entries.forEach((e, i) => {
      out.push('', `### ${i + 1}. ${e.label}${e.text ? ` — “${e.text}”` : ''}`, '', `\`${e.selector}\` · window ${e.width}px wide${e.theme ? ` · ${e.theme} theme` : ''}`);
      const c = e.contrast;
      if (c) out.push('', `Contrast: ${c.from && c.from !== c.to ? `${c.from}:1 → ` : ''}${c.to}:1, needs ${c.needs} for ${c.kind} — ${c.pass ? 'passes' : '**fails**'} AA`);
      const tweaks = Object.entries(e.tweaks || {});
      if (tweaks.length) out.push('', ...tweaks.map(([prop, t]) => (t.exact ? `- **${prop}:** ${t.from} → ${t.token}` : `- **${prop}:** ${t.from} → ${t.to}${t.role && t.delta ? ` (${t.role})` : ''}${t.delta ? `, ${t.delta > 0 ? 'lighter' : 'darker'} by ${Math.abs(t.delta)} OKLCH lightness` : ''}${t.token ? ` (closest: ${t.token})` : ''}`)));
      if (e.note?.trim()) out.push('', `Note: ${e.note.trim().replace(/\s*\n+\s*/g, ' / ')}`);
    });
  }
  return out.join('\n') + '\n';
};

const writeStore = (store, date) => {
  fs.mkdirSync(outDir, {recursive: true});
  fs.writeFileSync(storePath(date), JSON.stringify(store, null, 2) + '\n');
  fs.writeFileSync(mdPath(date), toMarkdown(store, date));
  return path.basename(mdPath(date));
};

// The type scale and theme ramp are for the whole site, so they sit beside the pages, not in one; null clears them.
const saveSiteWide = (key, value) => {
  const date = today();
  const store = readStore(date);
  value ? (store[key] = value) : delete store[key];
  return writeStore(store, date);
};

const saveTweaks = ({page, entries}) => {
  const date = today();
  const store = readStore(date);
  entries.length ? (store.pages[page] = entries) : delete store.pages[page];
  return writeStore(store, date);
};

const send = (res, status, body, type = 'application/json') => {
  res.writeHead(status, {'content-type': type, 'cache-control': 'no-store'});
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/__tweaks/panel.js') return send(res, 200, fs.readFileSync(path.join(here, 'panel.js'), 'utf8'), 'text/javascript');
  if (url.pathname === '/__tweaks/tokens') return send(res, 200, listTokens());
  if (url.pathname === '/__tweaks/system') return send(res, 200, readJson('colorSystem'));
  if (url.pathname === '/__tweaks/list') return send(res, 200, readStore(today()).pages[url.searchParams.get('page')] || []);
  const siteWide = {'/__tweaks/scale': 'scale', '/__tweaks/ramp': 'ramp', '/__tweaks/shadows': 'shadows', '/__tweaks/cover-card': 'coverCard', '/__tweaks/cluster-space': 'clusterSpace', '/__tweaks/buttons': 'buttons', '/__tweaks/tables': 'tables', '/__tweaks/title-gap': 'titleGap'}[url.pathname];
  if (siteWide && req.method === 'GET') return send(res, 200, readStore(today())[siteWide] || null);
  if ((url.pathname === '/__tweaks/save' || siteWide) && req.method === 'POST') {
    let body = '';
    req.on('data', d => (body += d));
    req.on('end', () => {
      try {
        const data = JSON.parse(body);
        send(res, 200, {file: siteWide ? saveSiteWide(siteWide, data[siteWide]) : saveTweaks(data)});
      } catch (e) {
        send(res, 400, {error: e.message});
      }
    });
    return;
  }

  const upstream = http.request(
    {port: TARGET, path: req.url, method: req.method, headers: {...req.headers, host: `localhost:${TARGET}`, 'accept-encoding': 'identity'}},
    up => {
      if (!(up.headers['content-type'] || '').includes('text/html')) {
        res.writeHead(up.statusCode, up.headers);
        return up.pipe(res);
      }
      let html = '';
      up.setEncoding('utf8');
      up.on('data', d => (html += d));
      up.on('end', () => {
        const headers = {...up.headers};
        delete headers['content-length'];
        res.writeHead(up.statusCode, headers);
        res.end(html.replace('</body>', '<script type="module" src="/__tweaks/panel.js"></script></body>'));
      });
    }
  );
  upstream.on('error', () => send(res, 502, `Dev server not reachable on :${TARGET} — run npm start first.`, 'text/plain'));
  req.pipe(upstream);
});

// Pass the dev server's live-reload websocket straight through.
server.on('upgrade', (req, socket, head) => {
  const up = net.connect(TARGET, 'localhost', () => {
    up.write(`${req.method} ${req.url} HTTP/1.1\r\n${Object.entries(req.headers).map(([k, v]) => `${k}: ${v}`).join('\r\n')}\r\n\r\n`);
    up.write(head);
    up.pipe(socket).pipe(up);
  });
  up.on('error', () => socket.destroy());
  socket.on('error', () => up.destroy());
});

if (process.argv[1] === fileURLToPath(import.meta.url)) server.listen(PORT, () => console.log(`Tweak panel on http://localhost:${PORT}`));
