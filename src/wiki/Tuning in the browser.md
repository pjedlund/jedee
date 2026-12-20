---
description: "Changing values by eye on the running page instead of in the source, and the two ways those values get back into the code: written straight in, or saved as proposals to fit afterwards."
date: 2026-12-16
updated: 2026-12-20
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

The script builds a sidebar inside a shadow root, so the site's CSS and the panel's CSS never meet. The sidebar has two tabs.

**Pick** works on one element. Clicking Pick element clears any earlier selection, so the page can be seen as it is, and then the next click picks; a click on a heading's anchor link climbs to the heading. Only a plain `display: inline` element climbs: a button is `inline-flex`, and climbing past it picked the list item around it until 2026-12-19. The picked element gets four small corner marks, and the panel shows only the properties it has: type for text, the background and border colors for a box, margins for a block, one "space around" row (`margin-inline`, both sides at once) for an inline element such as a separator, a gap for a flex or grid container and its parent's gap for an item inside one, radius, border and shadow for anything boxy. Under the element's name sits a short excerpt of the HTML around it: the grandparent and parent, the siblings next to it and its first three children, one line each, with the picked element in bold. Clicking a line picks that element, and pointing at one outlines it on the page. The `style` attribute is left out, since the panel's tweaks are written there. Each property is a row of buttons, one per token, so a choice always lands on a token:

```javascript
const opts = [ZERO, ...tokenOpts('spacing', n => !n.includes('-')), ...(rhythm ? RHYTHM.map(o => ({...o, v: resolvePx(o.cssVar)})) : [])];
```

The button for the site's own value has a dashed edge, and a value that matches no token reads "not a token". Colors are the site's roles (`text-strong`, `bg-low`, `line`…), matched against the element's color in the current theme, so a code block reads as `bg-low` rather than the nearest palette grey. A color that matches no role in its row is looked up among all the `--color-*` variables, which is how a subtitle separator shows `separator`. A color the element would fail WCAG contrast with is greyed out; there is no switch to turn this off.

<figure class="feature" data-wiki-mockup>
  <div data-wiki-window>
  <img eleventy:formats="webp,png" src="/assets/images/wiki/tweak-panel-pick.png" alt="A wiki page with the tweak panel open on the right. The heading Where the values go is picked: small orange corner marks sit at its corners and a tag above it reads h3. The panel's Pick tab lists the heading's own properties as rows of buttons, with the current token filled in orange: font-size step 2, weight bold, line height fine, color text-strong, and cluster as the space above. In the light theme the faintest text color, text-faint, is crossed out." width="2560" height="1800">
  </div>
  <figcaption>The Pick tab with a heading picked. Each row is the heading's own property, each button a token. A color that would fail contrast is crossed out, as text-faint is in the light theme.</figcaption>
</figure>

**Adjust** changes what the tokens are worth across the site: the type scale (the four Utopia numbers behind every `--size-step-*`), the [[Base color system|colors]], the cluster-spacing master token from [[Vertical rhythm]], the [[Shadows|shadow]] steps, the buttons, the table spacing and the cover card. These set CSS custom properties on the page root, so the site's formulas redraw everything from the new value. The tokens the last picked element uses sit at the top as buttons that open the section setting each one.

<figure class="feature" data-wiki-mockup>
  <div data-wiki-window>
  <img eleventy:formats="webp,png" src="/assets/images/wiki/tweak-panel-adjust.png" alt="The same page with the panel's Adjust tab open. Under Used by h3 sit the tokens the heading uses: step-2, bold, fine, text-strong and cluster-space. Below, the Colors section is open, with the base color #495464, a tint slider, a paper hue slider and the family color sliders." width="2560" height="1800">
  </div>
  <figcaption>The Adjust tab. The tokens the picked heading uses open the section that sets them; here Colors is open.</figcaption>
</figure>

**Buttons** changes every button of a kind rather than the one picked; a picked button links to it. Its values are the `--button-*` variables of `button.css`, and the panel lays them over that file inside the same cascade layer:

```javascript
btStyle.textContent = `@layer blocks {\n${btCss()}\n}`;
```

A rule there comes later in the `blocks` layer than `button.css`, so it wins at the same specificity and loses to a more specific one. A shared padding on `.button` therefore leaves the small and icon buttons with the padding they set for themselves, as an edit to `button.css` would. The section shows text contrast for every kind, at rest and on hover, in both themes at once: hidden sample buttons sit in two wrappers set to `color-scheme: light` and `dark`, and `light-dark()` resolves inside each. It counts 4.5:1 as the pass mark, because a button's `step-0` text is under 24px on narrow screens. A checkbox shows every button on the page as hovered, since the panel otherwise reads and shows elements at rest.

**Tables** steps the cell padding of every table through the space tokens: above and below the text, between columns, and the inset of the caption and the outer columns. Below the sliders, the head background, head text, lines and row stripes each take a color role, and a checkbox turns off the lines down the table's sides. **Date line** has one slider, for `--meta-title-gap` in `meta.css`: the space between the date line and the capitals of the title below it, in the title's em. The values are the `--table-*` padding variables at the top of `table.css`. The panel needs to know what the file sets them to, so it can mark a moved slider, but the computed style of a custom property has its `var()` already resolved to a size. The panel reads the stylesheet rule instead, where the value is still written as `var(--space-xs)`:

```javascript
for (const r of sheet.cssRules) if (r.selectorText === '.table-wrapper') r.style.getPropertyValue('--table-cell-padding-block');
```

<kbd><kbd>⌘</kbd><kbd>Z</kbd></kbd> and <kbd><kbd>Shift</kbd><kbd>⌘</kbd><kbd>Z</kbd></kbd> undo and redo every change in either tab. A snapshot of everything the panel can change is taken before each change, and a slider drag counts as one step. Inside a note's text field the keys keep the field's own undo. <kbd>Esc</kbd> stops picking, then deselects.

The panel has its own size, set with A− and A+ and kept between visits. It also undoes the browser's page zoom, so <kbd><kbd>⌘</kbd><kbd>+</kbd></kbd> grows the site and leaves the panel alone. Chrome reports page zoom as a change in `devicePixelRatio`, which the panel divides out with CSS `zoom`; Safari doesn't, so there the panel zooms with the page.

### Where the values go

Saving writes `_local/generated/Tweaks - <date>.md`, with a JSON twin the panel reads back on reload. The file never leaves the laptop. One entry reads like this:

```markdown
### 1. p.intro — “Hej hej!”

`main > p` · window 1280px wide · dark theme

Contrast: 3.9:1 → 4.8:1, needs 4.5 for text — passes AA

- **padding-block:** l (25.8px) → xl (48.2px)

Note: Remove the border / and move it up
```

Claude reads the file and fits each tweak into the tokens, checked in light and dark. Picked tweaks are already tokens; whole-site changes come as new token values, with a note where they had to differ from what was tried. The notes often carry the real request ("remove the border"), which no slider could express. A first version of the panel saved straight into the token JSON and was dropped: values picked by eye went into the system without that check.

### Running it

Start `npm start` first, then `npm run tweaks`, and open a page on `localhost:8090`. `tests/tweak-panel.test.js` checks that the notes file reads as described above. The pictures on this page are the real panel, shot with `node tools/tweak-panel/shoot-wiki.js` while both servers run; they don't follow the panel by themselves, so re-shoot them after a change to its look. The panel moved into the repo on 2026-12-16; before that it lived in the local-only `_local/` folder. The place map does not load on 8090, because its map tiles are only allowed on 8080.

Raw sources: `src/_raw/Anime.js  JavaScript Animation Engine.md`, `tools/tweak-panel/`
