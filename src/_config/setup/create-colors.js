import fs from 'node:fs';
import Color from 'colorjs.io';
import slugify from 'slugify';
import {TOKENS_DIR, loadTokens} from '../utils/theme.js';
import {offsetColor, roleColor} from '../utils/color-system.js';

const colorsBase = loadTokens('colorsBase.json');
const system = loadTokens('colorSystem.json');

// Starting colors worked out from colorSystem.json; colorsBase.json adds the colors typed by hand.
const derivedPalette = {
  'base-darkest': system.base,
  'base-lightest': roleColor(system, 'bg', 'light'),
  'base-rule': roleColor(system, 'line', 'light'),
  'base-rule-dark': roleColor(system, 'line', 'dark')
};
const paletteOrder = ['base-darkest', 'base-dark', 'base-light', 'base-lightest', 'base-rule', 'base-rule-dark', 'base-subdued', 'base-white', 'base-black'];
const palette = paletteOrder.map(name => ({name, value: derivedPalette[name] ?? colorsBase.palette.find(color => color.name === name)?.value}));
const shadesNeutral = [{name: 'Gray', value: system.base}];
const shadesVibrant = [{name: 'Orange', value: offsetColor(system, system.accent)}];
const lightDark = ['red', 'blue', 'green'].map(name => ({name, ...system.family[name]}));
const standalone = [{group: 'gray', label: '250', value: roleColor(system, 'text', 'dark')}];

const nameSlug = text => slugify(text, {lower: true});

const generatePalette = (baseColorHex, steps) => {
  const baseColor = new Color(baseColorHex).to('oklch');

  return steps.map(step => {
    const color = new Color('oklch', [step.lightness, baseColor.c * step.chromaFactor, baseColor.h]).to('srgb');
    const [r, g, b] = color.coords.map(value => Math.round(Math.min(Math.max(value * 255, 0), 255)));
    const hexValue = `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;

    return {label: step.label, value: hexValue};
  });
};

const vibrantSteps = [
  {label: '100', lightness: 0.96, chromaFactor: 0.19},
  {label: '200', lightness: 0.94, chromaFactor: 0.45},
  {label: '300', lightness: 0.86, chromaFactor: 0.78},
  {label: '400', lightness: 0.75, chromaFactor: 0.9},
  {label: '500', lightness: 0.62, chromaFactor: 1},
  {label: '600', lightness: 0.5, chromaFactor: 1},
  {label: '700', lightness: 0.42, chromaFactor: 1},
  {label: '800', lightness: 0.36, chromaFactor: 0.85},
  {label: '900', lightness: 0.2, chromaFactor: 0.55}
];

const neutralSteps = [
  {label: '100', lightness: 0.98, chromaFactor: 0.12},
  {label: '200', lightness: 0.92, chromaFactor: 0.14},
  {label: '300', lightness: 0.75, chromaFactor: 0.14},
  {label: '400', lightness: 0.6, chromaFactor: 0.25},
  {label: '500', lightness: 0.5, chromaFactor: 0.3},
  {label: '600', lightness: 0.4, chromaFactor: 0.35},
  {label: '700', lightness: 0.35, chromaFactor: 0.3},
  {label: '800', lightness: 0.3, chromaFactor: 0.27},
  {label: '900', lightness: 0.2, chromaFactor: 0.25}
];

const colorTokens = {'$type': 'color'};

// Shade palettes (neutral) — nested group e.g. { gray: { "100": { $value: "#..." } } }
shadesNeutral.forEach(color => {
  const groupKey = nameSlug(color.name);
  colorTokens[groupKey] = {};
  generatePalette(color.value, neutralSteps).forEach(shade => {
    colorTokens[groupKey][shade.label] = {'$value': shade.value};
  });
});

// Shade palettes (vibrant)
shadesVibrant.forEach(color => {
  const groupKey = nameSlug(color.name);
  colorTokens[groupKey] = {};
  generatePalette(color.value, vibrantSteps).forEach(shade => {
    colorTokens[groupKey][shade.label] = {'$value': shade.value};
  });
});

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
