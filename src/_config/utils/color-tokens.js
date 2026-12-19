// The color token files worked out from the theme's colorSystem.json, in memory: `npm run colors` writes them, and the design-file exports (penpot:tokens, figcraft:tokens, design:md) read them from here so they never lag behind the settings file.
import slugify from 'slugify';
import {loadTokens} from './theme.js';
import {accentColor, greyColor, mixHex, offsetColor, rampColor, roleColor} from './color-system.js';

const nameSlug = text => slugify(text, {lower: true});
const upper = hex => hex.toUpperCase();

// colors.json: the palette, ramps and family colors.
export const paletteTokens = (system, colorsBase) => {
  const derivedPalette = {
    'base-darkest': system.base,
    'base-lightest': roleColor(system, 'bg', 'light'),
    'base-rule': roleColor(system, 'line', 'light'),
    'base-rule-dark': roleColor(system, 'line', 'dark'),
    ...Object.fromEntries(Object.keys(system.greys).map(name => [name, greyColor(system, name)]))
  };
  const paletteOrder = ['base-darkest', 'base-dark', 'base-light', 'base-lightest', 'base-rule', 'base-rule-dark', 'base-subdued', 'base-white', 'base-black'];
  const palette = paletteOrder.map(name => ({name, value: derivedPalette[name] ?? colorsBase.palette.find(color => color.name === name)?.value}));
  const tokens = {'$type': 'color'};

  // The gray and accent ramps — nested groups e.g. { gray: { "100": { $value: "#..." } } }
  for (const ramp of Object.keys(system.ramps)) {
    tokens[ramp] = {};
    for (const step of Object.keys(system.ramps[ramp].steps)) tokens[ramp][step] = {'$value': rampColor(system, ramp, step)};
  }

  // Light/dark colors — each gets a $value plus a "subdued" child (dark theme's) and a "vivid" child (same in both themes; icons, map dots, the route line)
  for (const name of ['red', 'blue', 'green']) {
    const shades = system.family[name];
    tokens[nameSlug(name)] = {'$value': offsetColor(system, shades.color), subdued: {'$value': offsetColor(system, shades.subdued)}, vivid: {'$value': offsetColor(system, shades.vivid)}};
  }

  // Palette colors (base theme colors) — flat keys e.g. "base-darkest"
  for (const color of palette) {
    if (!color.value) throw new Error(`${color.name} is set in neither colorSystem.json nor colorsBase.json`);
    tokens[nameSlug(color.name)] = {'$value': color.value};
  }

  return tokens;
};

// The flattened copies the design file reads: the color-mix() results in variables.css, button.css and main-nav.css, worked out per theme. ⚠ Change a mix there and change it here too.
const themeColors = (system, theme) => {
  const role = name => roleColor(system, name, theme);
  const family = name => offsetColor(system, system.family[name][theme === 'light' ? 'color' : 'subdued']);
  return {role, text: role('text'), bg: role('bg'), accent: accentColor(system), secondary: family('blue'), green: family('green'), light: rampColor(system, 'gray', '100'), dark: rampColor(system, 'gray', '900')};
};

// Dark text is flat too: it is a role, not a ramp step.
export const semanticFlat = (system, theme) => Object.fromEntries([...(theme === 'dark' ? ['text'] : []), 'bg-low', 'bg-high', 'text-muted', 'text-dimmed', 'text-faint'].map(name => [name, roleColor(system, name, theme)]));

export const buttonFlat = (system, theme) => {
  const {text, bg, secondary, green, light, dark} = themeColors(system, theme);
  const tertiary = mixHex(green, 20, bg);
  // The default button swaps between themes: pale with slate text in light, slate with pale text in dark.
  const defaultBg = theme === 'light' ? mixHex(text, 10, bg) : system.base;
  const defaultText = theme === 'light' ? text : mixHex(system.base, 10, roleColor(system, 'text-strong', 'dark'));
  // The primary button follows --color-accent-text: accent 600 in light, 400 in dark.
  const primaryBg = rampColor(system, 'accent', theme === 'light' ? '600' : '400');
  return {
    'button.default.bg': upper(defaultBg),
    'button.default.text': upper(defaultText),
    'button.default.bg-hover': upper(mixHex(defaultBg, 90, defaultText)),
    'button.primary.bg': upper(primaryBg),
    'button.primary.text': upper(theme === 'light' ? light : dark),
    'button.primary.bg-hover': upper(mixHex(primaryBg, 90, bg)),
    'button.secondary.text': upper(mixHex(secondary, 5, light)),
    'button.secondary.bg-hover': upper(mixHex(secondary, 90, bg)),
    'button.tertiary.bg': upper(tertiary),
    'button.tertiary.bg-hover': upper(mixHex(tertiary, 90, bg)),
    'button.ghost.bg-hover': upper(mixHex(bg, 95, dark))
  };
};

export const megamenuFlat = (system, theme) => {
  const {role, text, bg} = themeColors(system, theme);
  return {
    'megamenu.surface': upper(role('bg-high')),
    'megamenu.row-bg-hover': upper(mixHex(text, 2, bg)),
    'megamenu.count': upper(role('text-muted')),
    'megamenu.dots': upper(role('text-faint')),
    'megamenu.toggle-border': upper(role('line-strong')),
    'megamenu.toggle-border-hover': upper(role('text-faint'))
  };
};

// A token file with its per-theme values worked out; the file's other keys (references, descriptions) stay as they are.
const withThemes = (file, flat, system) => {
  const tokens = loadTokens(file);
  for (const theme of ['light', 'dark']) Object.assign(tokens.themes[theme], flat(system, theme));
  return tokens;
};

// Every color token file, worked out from the active theme's colorSystem.json.
export const computedColorTokens = (system = loadTokens('colorSystem.json')) => ({
  colors: paletteTokens(system, loadTokens('colorsBase.json')),
  semanticColors: withThemes('semanticColors.json', semanticFlat, system),
  buttonColors: withThemes('buttonColors.json', buttonFlat, system),
  megamenuColors: withThemes('megamenuColors.json', megamenuFlat, system)
});
