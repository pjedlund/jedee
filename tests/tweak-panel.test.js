// The tweak panel's notes file reads the way Claude expects. Run: node --test tests/tweak-panel.test.js
import {test} from 'node:test';
import assert from 'node:assert';
import {systemChanges, toMarkdown} from '../tools/tweak-panel/server.js';

test('page tweaks read as a notes file', () => {

const md = toMarkdown(
  {
    pages: {
      '/': [
        {label: 'p.intro', text: 'Hej hej!', selector: 'main > p', width: 1280, theme: 'dark', contrast: {from: 3.9, to: 4.8, needs: 4.5, kind: 'text', pass: true}, tweaks: {'padding-block': {from: '21px', to: '28px', token: 'space-l (27px)'}}, note: 'Remove the border\nand move it up'},
        {label: 'h2', text: '', selector: 'main > h2', width: 1280, tweaks: {}, note: ''},
        {label: 'pre', text: '', selector: 'main > pre', width: 1280, tweaks: {'background-color': {from: 'bg-low (#0b0d10)', to: 'var(--color-bg)', token: 'bg (#141619)', exact: true}}, note: ''}
      ]
    }
  },
  '2026-10-26'
);

assert.match(md, /^# Tweaks – 2026-10-26\n/);
assert.match(md, /## `\/`/);
assert.match(md, /### 1\. p\.intro — “Hej hej!”/);
assert.match(md, /- \*\*padding-block:\*\* 21px → 28px \(closest: space-l \(27px\)\)/);
assert.match(md, /Note: Remove the border \/ and move it up/);
assert.match(md, /· dark theme\n\nContrast: 3\.9:1 → 4\.8:1, needs 4\.5 for text — passes AA/);
assert.match(md, /### 2\. h2\n/);
assert.doesNotMatch(md, /Note: \n/);
assert.match(md, /- \*\*background-color:\*\* bg-low \(#0b0d10\) → bg \(#141619\)\n/);
});

test('a base color round lists the colorSystem.json changes', () => {

const from = {base: '#495464', accent: {hue: 149.4, c: 0.158}, roles: {bg: {light: {l: 0.967}}}};
const to = {base: '#5d4a63', accent: {hue: 149.4, c: 0.17}, roles: {bg: {light: {l: 0.96}}}};
assert.deepStrictEqual(systemChanges(from, to), [['base', '#495464', '#5d4a63'], ['accent.c', 0.158, 0.17], ['roles.bg.light.l', 0.967, 0.96]]);
const rampMd = toMarkdown({pages: {}, ramp: {state: {base: '#5d4a63', tint: 1, paper: -151, accH: null, accC: 0.17, famFollow: true}, from, system: to, accent: '#e0703a', colors: {bg: {light: '#f5f3f6', dark: '#2a2030'}}, css: ':root {}'}}, '2026-12-04');
assert.match(rampMd, /New values for `colorSystem\.json`/);
assert.match(rampMd, /- `accent\.c`: 0\.158 → 0\.17/);
});

test('a buttons round lists the changes, both themes and the CSS', () => {

const md = toMarkdown({pages: {}, buttons: {width: 1440, needs: 4.5, changes: ['**padding-inline** (all buttons): m → l', '**Primary background:** as in button.css → accent-text'], contrast: {Default: {light: {rest: 7.1, hover: 6.4}, dark: {rest: 6.8, hover: 6}}, Primary: {light: {rest: 4.1, hover: 4.6}, dark: {rest: 5, hover: 5.2}}}, css: '.button {\n  --button-padding: var(--space-xs) var(--space-l);\n}'}}, '2026-12-19');
assert.match(md, /## Buttons \(whole site\)\n\nTried at 1440px wide\./);
assert.match(md, /- \*\*padding-inline\*\* \(all buttons\): m → l/);
assert.match(md, /- \*\*Default:\*\* light 7\.1:1, hover 6\.4:1 · dark 6\.8:1, hover 6:1\n/);
assert.match(md, /- \*\*Primary:\*\* .* — \*\*fails\*\*/);
assert.match(md, /```css\n\.button \{\n  --button-padding/);
});
