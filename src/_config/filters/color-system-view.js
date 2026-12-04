// colorSystem.json as the Design System page shows it: the base, the hues counted from it, and each role's lightness with the color it gives.
import {baseOklch, oklchHex, roleColor} from '../utils/color-system.js';

const round = (value, places = 3) => Math.round(value * 10 ** places) / 10 ** places;
const degrees = angle => `${angle > 0 ? '+' : angle < 0 ? '−' : '±'}${Math.abs(angle)}°`;

export const colorSystemView = system => {
  const base = baseOklch(system);
  // A hue shown at one even lightness and colorfulness, so the swatches compare as hues; the live formula follows the tuner, the hex is for browsers without relative colors.
  const hue = (name, angle, use, offsetVar) => ({
    name,
    angle: angle === null ? 'the base’s hue' : degrees(angle),
    use,
    hex: oklchHex(0.62, 0.07, base.h + (angle ?? 0)),
    live: `oklch(from var(--color-base) 0.62 0.07 calc(h + ${offsetVar ?? 0}))`
  });
  return {
    base: {hex: system.base, hue: Math.round(base.h), chroma: round(base.c)},
    tint: system.tint,
    chromaCap: system.chromaCap,
    hues: [
      hue('Ink', null, 'Text, lines and dark surfaces'),
      hue('Paper', system.paperHue, 'Light surfaces and light lines', 'var(--hue-paper)'),
      hue('Accent', system.accent.hue, 'Links, focus, the logo mark', 'var(--hue-accent)'),
      hue('Red', system.family.red.color.hue, 'Errors and the red family', 'var(--hue-red)'),
      hue('Green', system.family.green.color.hue, 'Success and the green family', 'var(--hue-green)'),
      hue('Blue', system.family.blue.color.hue, 'Secondary buttons and the blue family', 'var(--hue-blue)')
    ],
    roles: Object.entries(system.roles).map(([key, themes]) => ({
      key,
      ...Object.fromEntries(['light', 'dark'].map(theme => [theme, {l: themes[theme].l, hue: themes[theme].hue, hex: roleColor(system, key, theme)}]))
    }))
  };
};
