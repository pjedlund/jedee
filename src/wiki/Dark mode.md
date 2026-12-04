---
description: "How a site offers a dark theme: the system setting, a toggle that overrides it, what color-scheme hands to the browser, light-dark(), and how jedee wires all of it."
date: 2026-11-17
---

A dark theme can reach a page by two routes. The visitor's operating system reports its setting through the [`prefers-color-scheme`](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-color-scheme) media query, which needs no interface at all and covers most visitors. A toggle on the site lets someone override that for one site: dark on a light system, or the other way round. Most of what is hard about dark mode comes from keeping these two routes in step.

## Your colors and the browser's

A stylesheet only recolors what it styles. Everything the browser draws itself (scrollbars, form controls, the clear button in a search field, the open list of a `<select>`, media players, the default page background) follows a separate property, [`color-scheme`](https://developer.mozilla.org/en-US/docs/Web/CSS/color-scheme):

```css
html {
  color-scheme: light dark;
}
```

`light dark` tells the browser the page supports both and lets the system setting choose. A matching `<meta name="color-scheme" content="light dark">` in the head lets the browser pick the right canvas color before the stylesheet has loaded. A toggle has to set the property as well as the colors. Otherwise the page is dark while the scrollbars and inputs stay light, because the browser is still following the system.

## Writing each color once: light-dark()

The traditional way to write a dark theme with a toggle needs every dark value twice: once in a `@media (prefers-color-scheme: dark)` block for visitors who never touch the toggle, and once under the toggle's attribute (`[data-theme='dark']`) for visitors who do. The block inside the media query also has to stand down when the toggle says light, which is why it is usually written as `:root:not([data-theme='light'])`.

[`light-dark()`](https://developer.mozilla.org/en-US/docs/Web/CSS/color_value/light-dark) folds both into one declaration. It returns its first color when the element's used `color-scheme` is light and its second when it is dark:

```css
:root {
  --color-text: light-dark(var(--color-base-darkest), var(--color-gray-250));
  --color-bg: light-dark(var(--color-base-lightest), var(--color-gray-900));
}
```

Since it reads `color-scheme`, a toggle that sets `color-scheme` switches every `light-dark()` value with no extra rule. It reached Baseline in May 2024, so by the usual 30-month rule it became widely available in November 2026. Two limits: it takes colors only (a shadow or a gradient still needs the old pair of blocks, though image values are arriving), and a browser that does not know it drops the whole declaration, leaving the browser's default black on white.

## Respecting the system after a toggle

A toggle has three states to represent, not two: light, dark, and *follow the system*, which is not the same as either. The usual mistake is saving whatever the visitor last picked. Someone who switches to dark and back to light ends up with "light" saved, and the site no longer goes dark in the evening with their system. Google Chrome's *Modern Web Guidance* puts the rule simply: when the visitor picks the scheme the system already shows, clear the saved choice instead of saving it. A saved choice that the system later happens to match is kept, or nobody whose system switches by time of day could pin a scheme at all.

## In jedee

Most of the machinery is Eleventy Excellent stock: the `color-scheme: light dark` rule, the meta tag, the inline script that applies a saved choice before the first paint (see [[The theme toggle]]), and, until 2026-11-17, the doubled `@media` and `[data-theme='dark']` blocks in `variables.css`. Lene Saile considered `light-dark()` for Eleventy Excellent 4.0 and left it out because browser support was still too low; in January 2025 it had been Baseline for only eight months. The reason was the date, not accessibility. Her theme documentation calls dark mode an accessibility feature in its own right and asks that a changed switch keep its accessible name.

jedee's own additions, all from 2026-11-17:

- **`color-scheme` follows the toggle.** Two rules in `global-styles.css`, `html[data-theme='light'] { color-scheme: light }` and the same for dark, carry the choice to the browser's own drawing. Stock Eleventy Excellent still leaves it to the system.
- **A choice that matches the system is cleared.** `setPreference()` in `theme-toggle.js` removes the saved value instead of storing it, and both `theme-color` tags follow the toggle, so the browser bar changes with the page.
- **The audio player stays dark in both themes.** `audio { color-scheme: dark }`. Chrome's light player is `#F1F3F4`, all but invisible on the light page's `#F4F4F2`. It only came to light once `color-scheme` followed the toggle: on a dark system with the site set to light, the player had been dark by accident. [[Design token sync]] carries the same dark pair for both themes.

Everything else that changes between themes is on its own page: the tinted shadows in [[Shadows]], code colors in [[Syntax highlighting]], the map's color properties in [[The place map]], the tooltip's shadow in [[Tooltips]], and icons drawn in `currentColor` in [[Icons]]. [[Figures]] covers the one thing a toggle cannot reach: a `<picture>` that switches screenshots with a media query follows the system setting only. [[The accessibility test]] explains why pa11y checks light mode only and how dark mode is checked separately.

### The light-dark() rework

Also on 2026-11-17, the color tokens moved to `light-dark()`: every theme color in `variables.css`, and the theme colors in six local stylesheets (`code.css`, `main-nav.css`, `search.css`, `search-results.css`, `search-field.css`, `activity-colors.css`). The site looks the same as before: a comparison of the computed colors of every element on the 28 sample pages, before and after, in eight situations (system light or dark, × no choice, chose light, chose dark, plus no JavaScript in each scheme), found no change for any visitor with JavaScript. Without JavaScript in dark mode, two things changed for the better. Several search colors had only been set under `[data-theme='dark']`, which is absent without a script, so they kept their light values. And the two dark blocks had disagreed on the table-header tint (4% against 15%): the 15% that script-running visitors saw is now the only value.

### One base color (2026-12-04)

Since 2026-12-04 the theme colors in `variables.css` are worked out from one base color in OKLCH, so changing `--color-base` recolors the greys, the accent, the red, green and blue and the light shadow ink together. Each role keeps its own lightness, and the base gives only its hue and colorfulness. The pairs still go through `light-dark()`, now holding relative colors, inside a `@supports` block:

```css
@supports (color: oklch(from red l c h)) {
  :root {
    --color-bg: light-dark(
      oklch(from var(--color-base) var(--l-bg-light) calc(min(c, var(--chroma-cap)) * var(--tint) * var(--k-bg-light)) calc(h + var(--hue-bg-light))),
      oklch(from var(--color-base) var(--l-bg-dark) calc(min(c, var(--chroma-cap)) * var(--tint) * var(--k-bg-dark)) calc(h + var(--hue-bg-dark)))
    );
  }
}
```

`l` is the role's lightness, `k` its share of the base's colorfulness (capped at `--chroma-cap`), and the hue is either the base's own (ink) or `--hue-paper` away from it (the light theme's warm surfaces). The numbers come from `colorSystem.json` through the Tailwind plugin (see [[Tailwind]]), so nothing is typed twice. The plain `light-dark()` declarations above stay outside the block as the fallback for a browser without relative colors (all major browsers have had them since 2024). With the slate `#495464` as the base the formulas give back the old colors within one step of 255: a snapshot of every element's colors and shadows on five pages in both themes, before and after, found no larger difference, and with the block removed the fallback matched exactly.

Step 3 of the plan made the rest of the palette follow the same base. The gray and orange 100–900 ramps, the three slate greys from the original palette (`base-dark`, `base-light`, `base-subdued`) and the palette names that match a role (`base-lightest`, `base-rule`, `gray-250`) are formulas in the same block, each step with a fixed lightness and a share of the base's (or, for orange, the accent's) colorfulness. So the stylesheets that read palette names directly (code, tables, the map, the cover grid, the Design System pages) follow as well. Again nothing moved by more than one step of 255 at the slate base.

**What stays put** was decided by eye on 2026-12-04, with the base set to three other colors: the activity colors with the map's route line and start dot, which are a legend, and the cover-tile families, which name each cover's own hue ([[Duotone]]). They read `--color-fixed-*` values, set under `fixed` in `colorSystem.json`. The syntax colors in `code.css` stay hand-set, as before, with their 20% tint of the accent. The favicon and app icons are image files, so they change only when `npm run favicons` is run again. One side effect of a turning accent: the primary button's light text on the accent fill falls from 3.45:1 at slate to 2.83:1 under a base whose accent lands near teal.

⚠ `light-dark()` reads `color-scheme`, not `data-theme`. On a site whose toggle does not also set `color-scheme`, the move silently stops the toggle from changing any color, so the `color-scheme` rules have to come first.

What still uses a pair of blocks, and why:

- **Values that are not colors**: the shadow tiers and the link glow in `variables.css`, and the shadows, opacity, `display`, blend modes and transforms in `tooltip.css`, `book.css`, `pamphlet.css`, `wiki.css`, `textgradient.css`, `sun-and-moon.css`, `dev-grid.css`, `design-system.css` and the inline-code chip in `code.css`. `light-dark()` takes colors only.
- **The place map** (`place-map.css`, `place-map-places.css`). `place-map.js` caches each probed color by the property's text, and a `light-dark()` value reads the same in both themes. Keeping the map's own properties in pairs did not avoid that: several are built from tokens that now use `light-dark()` (`--map-land: var(--color-bg)`), and the `var()` brings the `light-dark()` text along. After a flip the land, roads and labels kept the old theme's colors while water and buildings, which have separate dark values, changed. Since 2026-11-17 the cache keys on the page theme as well (see [[The place map]]). Any script that caches a computed color by its text has the same problem.

A browser that does not know `light-dark()` (before Chrome 123, Firefox 120 or Safari 17.5) drops every token written with it and shows the browser's default black on white. The `design:system` script reads both halves of a `light-dark()` pair, so the design-system tokens did not change.

Raw source: `src/_raw/dev-notes/How dark mode works.md`; the map cache fix: `src/_raw/dev-notes/How the map colors went stale after the light-dark() move.md`
