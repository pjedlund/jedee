// Works out colors from the theme's colorSystem.json (one base color drives the rest). Plan: _local/generated/Plan - Base color system.md.
import Color from 'colorjs.io';

// ⚠ Out-of-gamut colors are clipped per channel, not gamut-mapped: colors.json has always been made this way.
export const oklchHex = (l, c, h) => {
  const color = new Color('oklch', [l, c, h]).to('srgb');
  return '#' + color.coords.map(value => Math.round(Math.min(Math.max(value * 255, 0), 255)).toString(16).padStart(2, '0')).join('');
};

export const baseOklch = system => {
  const [l, c, h] = new Color(system.base).to('oklch').coords;
  return {l, c, h};
};

// A color given as {hue, l, c}, its hue counted from the base's hue.
export const offsetColor = (system, {hue, l, c}) => oklchHex(l, c, baseOklch(system).h + hue);

export const accentColor = system => offsetColor(system, system.accent);

export const accentTextColor = system => {
  const {hue, l, cRatio} = system.accent.text;
  return offsetColor(system, {hue, l, c: system.accent.c * cRatio});
};

// A lean grey role in 'light' or 'dark'.
export const roleColor = (system, role, theme) => {
  const base = baseOklch(system);
  const {l, k, hue} = system.roles[role][theme];
  const h = hue === 'paper' ? base.h + system.paperHue : base.h;
  return oklchHex(l, Math.min(base.c, system.chromaCap) * k * system.tint, h);
};
