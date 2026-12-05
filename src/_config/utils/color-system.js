// Works out colors from the theme's colorSystem.json (one base color drives the rest). Plan: _local/generated/Plan - Base color system.md.
import Color from 'colorjs.io';

// ⚠ Out-of-gamut colors are clipped per channel, not gamut-mapped: colors.json has always been made this way.
export const oklchHex = (l, c, h) => {
  const color = new Color('oklch', [l, c, h]).to('srgb');
  return '#' + color.coords.map(value => Math.round(Math.min(Math.max(value * 255, 0), 255)).toString(16).padStart(2, '0')).join('');
};

const srgbHex = color => '#' + color.to('srgb').coords.map(value => Math.round(Math.min(Math.max(value * 255, 0), 255)).toString(16).padStart(2, '0')).join('');

// CSS color-mix(in oklab, a share%, b), as hex.
export const mixHex = (a, share, b) => srgbHex(Color.mix(a, b, 1 - share / 100, {space: 'oklab'}));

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

// Dark theme's accent text: the accent's hue, lighter. A theme without the setting uses the accent itself.
const darkText = system => system.accent.text.dark ?? {l: system.accent.l, cRatio: 1};
export const accentTextDarkColor = system => offsetColor(system, {hue: system.accent.hue, l: darkText(system).l, c: system.accent.c * darkText(system).cRatio});

// A lean grey role in 'light' or 'dark'.
export const roleColor = (system, role, theme) => {
  const base = baseOklch(system);
  const {l, k, hue} = system.roles[role][theme];
  const h = hue === 'paper' ? base.h + system.paperHue : base.h;
  return oklchHex(l, Math.min(base.c, system.chromaCap) * k * system.tint, h);
};

// One of the slate greys that match no role.
export const greyColor = (system, name) => {
  const base = baseOklch(system);
  const {l, k, hue} = system.greys[name];
  return oklchHex(l, Math.min(base.c, system.chromaCap) * k * system.tint, base.h + hue);
};

// A step of the gray (base hue) or accent (accent hue) ramp.
export const rampColor = (system, ramp, step) => {
  const base = baseOklch(system);
  const {hue, steps} = system.ramps[ramp];
  const {l, k} = steps[step];
  if (ramp === 'accent') return oklchHex(l, system.accent.c * k, base.h + system.accent.hue + hue);
  return oklchHex(l, Math.min(base.c, system.chromaCap) * k * system.tint, base.h + hue);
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
  Object.assign(props, {'hue-accent-text': system.accent.text.hue, 'l-accent-text': system.accent.text.l, 'k-accent-text': system.accent.text.cRatio, 'l-accent-text-dark': darkText(system).l, 'k-accent-text-dark': darkText(system).cRatio});
  Object.assign(props, {'hue-shadow': system.shadow.hue, 'l-shadow': system.shadow.l, 'k-shadow': system.shadow.k, 'alpha-shadow': system.shadow.alpha});
  for (const [family, shades] of Object.entries(system.family)) {
    for (const [shade, value] of Object.entries(shades)) color(shade === 'color' ? family : `${family}-${shade}`, value);
  }
  for (const [name, hex] of Object.entries(system.fixed ?? {})) props[`color-fixed-${name}`] = hex;
  for (const [name, {l, k, hue}] of Object.entries(system.greys ?? {})) Object.assign(props, {[`l-${name}`]: l, [`k-${name}`]: k, [`hue-${name}`]: hue});
  for (const [ramp, {hue, steps}] of Object.entries(system.ramps ?? {})) {
    props[`hue-ramp-${ramp}`] = hue; // ⚠ not hue-${ramp}: --hue-accent is the accent's angle
    for (const [step, {l, k}] of Object.entries(steps)) Object.assign(props, {[`l-${ramp}-${step}`]: l, [`k-${ramp}-${step}`]: k});
  }
  for (const [role, themes] of Object.entries(system.roles)) {
    for (const [theme, {l, k, hue}] of Object.entries(themes)) {
      Object.assign(props, {[`l-${role}-${theme}`]: l, [`k-${role}-${theme}`]: k, [`hue-${role}-${theme}`]: hue === 'paper' ? 'var(--hue-paper)' : 0});
    }
  }
  return props;
};

// WCAG 2.1 contrast between two hex colors.
export const contrast = (a, b) => new Color(a).contrast(new Color(b), 'WCAG21');

// The accent and its text color at an absolute hue, keeping the accent's lightness (unless l is given) and colorfulness.
export const accentAtHue = (system, hue, l = system.accent.l) => ({
  accent: oklchHex(l, system.accent.c, hue),
  text: oklchHex(system.accent.text.l, system.accent.c * system.accent.text.cRatio, hue + system.accent.text.hue - system.accent.hue),
  textDark: oklchHex(darkText(system).l, system.accent.c * darkText(system).cRatio, hue)
});

// Every pairing the accent picker checks: each theme's accent text color as text, the accent as a graphic.
const accentPairings = (system, {accent, text, textDark}) =>
  ['light', 'dark'].flatMap(theme =>
    ['bg-low', 'bg', 'bg-high', 'bg-higher'].flatMap(bg => {
      const surface = roleColor(system, bg, theme);
      return [
        {theme, bg, use: 'text', ratio: contrast(theme === 'light' ? text : textDark, surface), needs: 4.5},
        {theme, bg, use: 'graphic', ratio: contrast(accent, surface), needs: 3}
      ];
    })
  );

// The picker's hues that pass: each must clear 4.5:1 as text and 3:1 as a graphic on every surface where the default accent clears them.
export const pickerHues = system => {
  const picker = system.picker?.hues ?? {};
  const defaults = accentPairings(system, {accent: accentColor(system), text: accentTextColor(system), textDark: accentTextDarkColor(system)});
  return Object.entries(picker)
    .map(([name, value]) => {
      const {hue, l} = typeof value === 'number' ? {hue: value} : value;
      return {name, hue, ...(l === undefined ? {} : {l}), ...accentAtHue(system, hue, l)};
    })
    .filter(candidate =>
      accentPairings(system, candidate).every((pair, i) => defaults[i].ratio < pair.needs || pair.ratio >= pair.needs)
    );
};
