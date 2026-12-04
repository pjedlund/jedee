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

// The light shadow ink: a darker, slightly bluer ink at an alpha.
export const shadowInk = system => {
  const base = baseOklch(system);
  const {hue, l, k, alpha} = system.shadow;
  return {hex: oklchHex(l, Math.min(base.c, system.chromaCap) * k * system.tint, base.h + hue), alpha};
};

// The settings as CSS custom properties, for the formulas in variables.css. Hues are offsets from the base's hue.
export const colorSystemProperties = system => {
  const props = {'color-base': system.base, tint: system.tint, 'chroma-cap': system.chromaCap, 'hue-paper': system.paperHue};
  const color = (name, {hue, l, c}) => Object.assign(props, {[`hue-${name}`]: hue, [`l-${name}`]: l, [`c-${name}`]: c});
  color('accent', system.accent);
  Object.assign(props, {'hue-accent-text': system.accent.text.hue, 'l-accent-text': system.accent.text.l, 'k-accent-text': system.accent.text.cRatio});
  Object.assign(props, {'hue-shadow': system.shadow.hue, 'l-shadow': system.shadow.l, 'k-shadow': system.shadow.k, 'alpha-shadow': system.shadow.alpha});
  for (const [family, shades] of Object.entries(system.family)) {
    for (const [shade, value] of Object.entries(shades)) color(shade === 'color' ? family : `${family}-${shade}`, value);
  }
  for (const [role, themes] of Object.entries(system.roles)) {
    for (const [theme, {l, k, hue}] of Object.entries(themes)) {
      Object.assign(props, {[`l-${role}-${theme}`]: l, [`k-${role}-${theme}`]: k, [`hue-${role}-${theme}`]: hue === 'paper' ? 'var(--hue-paper)' : 0});
    }
  }
  return props;
};
