import fs from 'node:fs';
import slugify from 'slugify';
import {TOKENS_DIR, loadTokens} from '../utils/theme.js';
import {accentColor, greyColor, mixHex, offsetColor, rampColor, roleColor} from '../utils/color-system.js';

const colorsBase = loadTokens('colorsBase.json');
const system = loadTokens('colorSystem.json');

// Starting colors worked out from colorSystem.json; colorsBase.json adds the colors typed by hand.
const derivedPalette = {
  'base-darkest': system.base,
  'base-lightest': roleColor(system, 'bg', 'light'),
  'base-rule': roleColor(system, 'line', 'light'),
  'base-rule-dark': roleColor(system, 'line', 'dark'),
  ...Object.fromEntries(Object.keys(system.greys).map(name => [name, greyColor(system, name)]))
};
const paletteOrder = ['base-darkest', 'base-dark', 'base-light', 'base-lightest', 'base-rule', 'base-rule-dark', 'base-subdued', 'base-white', 'base-black'];
const palette = paletteOrder.map(name => ({name, value: derivedPalette[name] ?? colorsBase.palette.find(color => color.name === name)?.value}));
const lightDark = ['red', 'blue', 'green'].map(name => ({name, ...system.family[name]}));
const standalone = [{group: 'gray', label: '250', value: roleColor(system, 'text', 'dark')}];

const nameSlug = text => slugify(text, {lower: true});

const colorTokens = {'$type': 'color'};

// The gray and orange ramps — nested groups e.g. { gray: { "100": { $value: "#..." } } }
for (const ramp of Object.keys(system.ramps)) {
  colorTokens[ramp] = {};
  for (const step of Object.keys(system.ramps[ramp].steps)) colorTokens[ramp][step] = {'$value': rampColor(system, ramp, step)};
}

// Light/dark colors — each gets a $value plus a "subdued" child (dark theme's) and a "vivid" child (same in both themes; icons, map dots, the route line)
lightDark.forEach(color => {
  const key = nameSlug(color.name);
  colorTokens[key] = {'$value': offsetColor(system, color.color)};
  colorTokens[key]['subdued'] = {'$value': offsetColor(system, color.subdued)};
  colorTokens[key]['vivid'] = {'$value': offsetColor(system, color.vivid)};
});

// Palette colors (base theme colors) — flat keys e.g. "base-darkest"
palette.forEach(color => {
  if (!color.value) throw new Error(`${color.name} is set in neither colorSystem.json nor colorsBase.json`);
  colorTokens[nameSlug(color.name)] = {'$value': color.value};
});

// Standalone individual shades merged into existing groups
standalone.forEach(({group, label, value}) => {
  const groupKey = nameSlug(group);
  if (!colorTokens[groupKey]) colorTokens[groupKey] = {};
  colorTokens[groupKey][label] = {'$value': value};
});

fs.writeFileSync(`./${TOKENS_DIR}/colors.json`, JSON.stringify(colorTokens, null, 2));

// The flattened copies the design file reads (figcraft:tokens): the color-mix() results in variables.css, button.css and main-nav.css, worked out per theme. ⚠ Change a mix there and change it here too.
const writeTokens = (file, update) => {
  const tokens = loadTokens(file);
  update(tokens);
  fs.writeFileSync(`./${TOKENS_DIR}/${file}`, JSON.stringify(tokens, null, 2) + '\n');
};
const themeColors = theme => {
  const role = name => roleColor(system, name, theme);
  const family = name => offsetColor(system, system.family[name][theme === 'light' ? 'color' : 'subdued']);
  return {role, text: role('text'), bg: role('bg'), accent: accentColor(system), secondary: family('blue'), green: family('green'), light: rampColor(system, 'gray', '100'), dark: rampColor(system, 'gray', '900')};
};
const upper = hex => hex.toUpperCase();

writeTokens('semanticColors.json', tokens => {
  for (const theme of ['light', 'dark']) {
    for (const name of ['bg-low', 'bg-high', 'text-muted', 'text-faint']) tokens.themes[theme][name] = roleColor(system, name, theme);
  }
});

writeTokens('buttonColors.json', tokens => {
  for (const theme of ['light', 'dark']) {
    const {text, bg, accent, secondary, green, light, dark} = themeColors(theme);
    const tertiary = mixHex(green, 20, bg);
    Object.assign(tokens.themes[theme], {
      'button.default.text': upper(mixHex(text, 10, bg)),
      'button.default.bg-hover': upper(mixHex(text, 90, bg)),
      'button.primary.text': upper(mixHex(accent, 5, light)),
      'button.primary.bg-hover': upper(mixHex(accent, 90, bg)),
      'button.secondary.text': upper(mixHex(secondary, 5, light)),
      'button.secondary.bg-hover': upper(mixHex(secondary, 90, bg)),
      'button.tertiary.bg': upper(tertiary),
      'button.tertiary.bg-hover': upper(mixHex(tertiary, 90, bg)),
      'button.ghost.bg-hover': upper(mixHex(bg, 95, dark))
    });
  }
});

writeTokens('megamenuColors.json', tokens => {
  for (const theme of ['light', 'dark']) {
    const {role, text, bg} = themeColors(theme);
    Object.assign(tokens.themes[theme], {
      'megamenu.surface': upper(role('bg-high')),
      'megamenu.row-bg-hover': upper(mixHex(text, 2, bg)),
      'megamenu.count': upper(role('text-muted')),
      'megamenu.dots': upper(role('text-faint')),
      'megamenu.toggle-border': upper(role('line-strong')),
      'megamenu.toggle-border-hover': upper(role('text-faint'))
    });
  }
});
