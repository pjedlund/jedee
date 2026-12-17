---
description: "Changing values by eye on the running page instead of in the source, and the two ways those values get back into the code: written straight in, or saved as proposals to fit afterwards."
date: 2026-12-16
updated: 2026-12-17
---

Some values are judged by eye: a gap, a color's lightness, a shadow's strength, an easing curve. Editing them in a source file means change, save, wait, look, and again. Tuning in the browser turns that around: the running page gets sliders or handles, and the value changes on screen while you drag. A browser's developer tools do this for any CSS property, one element at a time.

Changing the page is the easy half. The hard half is the way back: a value tried in the browser is gone on reload unless something carries it into the code. Tools take one of two routes.

## Straight into the source

The tool reads the code, shows it as controls, and writes each change back into the same file. The [Anime.js editor](https://animejs.com/editor), released with Anime.js 5.0 in December 2026, works this way. It runs beside the local dev server, shows each animation on a timeline (segments to drag, keyframes, easing and stagger editors), and saves the result as ordinary Anime.js code:

```javascript
tl.add(moduleMesh, {
  scale: [{ to: 1.35, duration: 850 }, { to: 1, duration: 950 }],
  ease: cubicBezier(.5, 0, .5, 1),
});
```

Because the code is the only copy, a coding agent and the editor can take turns: the agent writes an animation, the editor tunes it and saves, and the agent's next change shows up in the editor after a reload. Chrome's developer tools can also save CSS edits back to disk (Workspaces), but they are slow to set up and work one property at a time, so they are rarely worth it.

This route fits when the tuned number is the code: an animation's duration is a number in a function call and nothing else depends on it.

## As proposals to fit afterwards

The tool writes nothing to the source. It saves what was tried, the old value, the new one and a note, to a separate file, and fitting those values into the code is a second step. This costs one more step and gains a check: a value picked by eye is compared with the design system before it lands. Does a token already sit close to it? Does it pass contrast in both themes? Does it change one element, or a token that a hundred elements share?

This route fits a site built on design tokens, where one value feeds many places and a raw number pasted into a component is a value outside the system.

## In jedee

jedee uses the second route, through a tweak panel in `tools/tweak-panel/`. The site has little animation, all of it in CSS (see [[Choreographing CSS animations]]), so the Anime.js editor has no use here. The panel covers layout, type and color.

### What the panel does

`npm run tweaks` starts a small server on port 8090 that passes every request on to the dev server on 8080. Into each HTML page it adds one script before `</body>`:

```javascript
res.end(html.replace('</body>', '<script type="module" src="/__tweaks/panel.js"></script></body>'));
```

The script builds a sidebar inside a shadow root, so the site's CSS and the panel's CSS never meet. Picking an element gives sliders for what that element has: color lightness in OKLCH (the hue stays put), padding and gaps, font size, border, radius and shadow. Each slider names the closest token at the current window width. A text color can also be switched to one of the site's text color roles from a menu above its slider; the role is kept as `var(--color-text-strong)` and so on, so it follows the theme toggle, and the slider then lightens or darkens it. A color slider stops before the element drops below its WCAG contrast minimum, and a page-wide check lists every text element that fails.

Some sections change the whole site at once: the type scale (the four Utopia numbers behind every `--size-step-*`), the [[Base color system|base color]], the [[Shadows|shadow]] steps, the cover card and the cluster-spacing master token from [[Vertical rhythm]]. These set the CSS custom properties on the page root, so the site's formulas redraw everything from the new value.

### Where the values go

Saving writes `_local/generated/Tweaks - <date>.md`, with a JSON twin the panel reads back on reload. The file never leaves the laptop. One entry reads like this:

```markdown
### 1. p.intro — “Hej hej!”

`main > p` · window 1280px wide · dark theme

Contrast: 3.9:1 → 4.8:1, needs 4.5 for text — passes AA

- **padding-block:** 21px → 28px (closest: space-l (27px))

Note: Remove the border / and move it up
```

Claude reads the file and fits each tweak into the tokens: the nearest token or a mix of two, checked in light and dark, with a note where it had to differ from what was tried. The notes often carry the real request ("remove the border"), which no slider could express. A first version of the panel saved straight into the token JSON and was dropped: values picked by eye went into the system without that check.

### Running it

Start `npm start` first, then `npm run tweaks`, and open a page on `localhost:8090`. `tests/tweak-panel.test.js` checks that the notes file reads as described above. The panel moved into the repo on 2026-12-16; before that it lived in the local-only `_local/` folder. The place map does not load on 8090, because its map tiles are only allowed on 8080.

Raw sources: `src/_raw/Anime.js  JavaScript Animation Engine.md`, `tools/tweak-panel/`
