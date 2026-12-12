---
description: "A small arrow after a link that leaves the site: when it needs announcing, where it earns its place, how to draw it so it can change color, how to space it so the text after it flows, how to animate it without letting it wrap alone, and the specificity trap in its selector."
date: 2026-10-29
updated: 2026-12-12
---

An external-link icon is a small mark, usually ↗, after a link that leads to another site. It tells a reader before they click that they are about to leave. It is decoration when the link opens in the same tab. When a link opens a new tab or window, that has to be said in text, because the change of context is something a screen-reader user cannot see.

The usual way to add the icon is a `::after` on links whose `href` starts with `http`, with exclusions for the site's domain, so internal links (written relative, `/about/`) never match.

## Where it earns its place

The arrow tells a reader that one link in a sentence leads elsewhere, while they are reading it. In a list of sources, a table of references or a block of footnotes, nearly every link is outbound, so an arrow on each line repeats itself and says nothing. Leaving those contexts out keeps the arrow meaningful where it remains. The exclusion can go in the same `:where()` as the others, so it adds no specificity:

```css
a[href^='http']:where(:not([href*='example.com'], [data-link-only], :is(td, th, figcaption, .footnotes) a))::after { … }
```

A list is the hard case, because it can be either. A tracklist is a list of links; a list of points is running text broken into items, and a link in one of those reads like a link in a paragraph. Leaving out every `li` loses the arrow on the second kind, and then a link to another site looks the same as a link to a page on this one. CSS cannot tell the two apart, since it cannot see whether an item holds words besides its link. The Markdown renderer can, so it marks the link when it is the whole item:

```js
md.core.ruler.push('link_only_item', state => {
  // inline token right after a list item's paragraph_open: if its only content is one outbound link, set data-link-only on it
});
```

## Drawing it so it can change color

An SVG used as `background-image` keeps the colors written into its file; it cannot follow `currentColor` or change on hover. Using the same SVG as a [`mask`](https://developer.mozilla.org/en-US/docs/Web/CSS/mask) with a `background-color` behind it gives an icon in any color the CSS sets:

```css
a::after {
  background-color: color-mix(in oklab, var(--color-accent) 60%, transparent);
  mask: url('/external.svg') no-repeat right top / 0.5em;
}

a:hover::after {
  background-color: var(--link-hover-color);
}
```

## Keeping it on the line

An empty `inline-block` for the icon is an atomic box: the line can break before it, leaving the arrow alone at the start of the next line. A plain inline box that holds a word joiner (`content: '\2060'`) cannot, because the joiner glues it to the link's last letter. The width for the icon then comes from padding.

The cost is motion. [`transform`](https://developer.mozilla.org/en-US/docs/Web/CSS/transform) does not apply to a non-replaced inline box, so the icon cannot be nudged with `translate`. Moving `mask-position` (or `background-position`) inside a box with a little spare padding does the same job, and the spare padding is handed back with a negative margin so the text after the link does not move.

## Spacing it into the line

The arrow is small and sits high, near the cap height, so the space below it looks empty. Given the full width it takes up, the word after the link looks pushed away, even when the measured gap is smaller than a word space. A negative end margin lets the text after the link start before the arrow's right edge, so the next word comes in under that empty corner.

A comma or period can come in further, right under the arrow's tail, since both sit on the baseline. Not all the way to the link's last letter, though: a comma and a space together are narrower than the arrow, so the word after the comma would end up touching it. Brackets, colons, quotes and an apostrophe are tall enough to hit the arrow, so they keep the normal spacing.

CSS cannot see which character comes after an element, so the tighter spacing needs a mark on the link, added when the page is built:

```js
md.core.ruler.push('external_tuck', state => {
  // at each link_close: if the next token is text starting with . , or …, set data-external-tuck on the link_open
});
```

```css
a[href^='http'][data-external-tuck]::after {
  --external-advance: 0.16em; /* where the text after the link starts */
}
```

A possessive is better solved in the text: `[Phosphor's](…)` puts the arrow after the s, where `[Phosphor](…)'s` leaves it between the name and its ending.

## Next to a code chip

When the link text is inline code drawn as a chip (padding, background, rounded corners), the chip's end padding plus the icon's lead-in leave a visible gap, and the arrow seems to float free of the link. A negative start margin the size of the chip's padding pulls it back over the chip's top-right corner, like a small badge. The `::after` comes after the `<code>`, so it paints on top:

```css
a[href^='http']:has(> code:last-child)::after {
  margin-inline-start: calc(var(--chip-padding-inline) * -1);
}
```

`:last-child` ignores text nodes, so a link with words after its chip would match too.

The word joiner does not hold the arrow to a chip. A chip inside a link is an `inline-block` (so the link's underline skips it), and the line can still break after an inline-block even when a word joiner follows. Which breaks are allowed between two pieces of a line is set by the `white-space` of the element that holds both, here the link, so `nowrap` on the link removes that break and its children go back to wrapping as usual:

```css
a[href^='http']:has(> code:last-child) {
  white-space: nowrap;
}

a[href^='http']:has(> code:last-child) > * {
  white-space: normal;
}
```

Words before the chip inside the same link (`MDN on corner-shape`) then stay on one line with it, which is fine for a few words. When the chip alone fills the line, the arrow sticks out past the text edge by up to 8px instead of starting a line of its own.

## Safari and masks on inline boxes

Safari draws a mask on an inline box differently from Chrome. With `mask-repeat: no-repeat` the tile covers only part of the box, and Chrome hides the rest of the box. Safari leaves the rest visible, so the arrow sits on a block of its background color the height of the line. Prefixed `-webkit-mask`, `mask-mode`, `mask-clip` and `box-decoration-break` change nothing. `display: inline-block` fixes it, but brings back the arrow wrapping alone.

A second mask layer that covers the whole box and lets nothing through hides the rest of the box in both engines:

```css
a::after {
  mask:
    url('/external.svg') no-repeat right top / 0.5em,
    linear-gradient(transparent 0 0);
}

a:hover::after {
  mask-position: right 0 top -0.1em, 0 0; /* one position per layer */
}
```

With two layers, any rule that sets `mask-position` has to give a position for each, or the list is filled in by repeating and the second layer moves too.

Safari can be tested on a Mac without Safari itself: a few lines of Swift open a `WKWebView`, the same engine, inject a style with `evaluateJavaScript` and save `takeSnapshot` as a PNG. That made it quick to try a dozen variants side by side.

## ⚠ The exclusions out-rank the hover rule

Every `:not()` in the selector counts as much as its argument, so three exclusions such as `:not([href*='example.com']):not([href*='localhost']):not(.no-indicator)` lift the base rule above a simpler `a[href^='http']:hover::after`. The hover rule then silently loses: no error, the icon just never changes. Wrapping the exclusions in [`:where()`](https://developer.mozilla.org/en-US/docs/Web/CSS/:where), which always counts for nothing, keeps the base rule as weak as its plain part:

```css
a[href^='http']:where(:not([href*='example.com'], [href*='localhost'], .no-indicator))::after { … }
```

If the dim color is mixed from `currentColor`, a link whose color changes on hover will tint the icon anyway, which can make a broken hover rule look half-working.

## In jedee

Eleventy Excellent ships an `external-link.css` that marks every outbound link on the site except buttons, as an absolutely positioned `inline-block` from `/assets/images/template/external.svg`, with visually hidden text "(external link)" read out as its alternative. jedee replaced it with a decorative arrow scoped to body text: links open in the same tab, so nothing is announced.

The rule is `src/assets/css/local/external-link.css`, scoped to `:is(.prose, .design-system)` and using EE's SVG as a mask. At rest the arrow is the accent at 80% in light mode and 60% in dark (`--external-color-rest`, through `light-dark()`; at 60% it looked paler than the underline on the light background), so it goes with the accent underline beneath the link, and follows the visitor's accent pick; until 2026-12-04 it was `currentColor` at 45%, like the dimmed dots under an [[Abbreviations|abbreviation]]. On hover it turns the full accent (`--external-color-hover`), and lifts `--external-lift` (0.1em, about 2px) up and to the right by moving the mask. The lift eases in like a plane leaving a runway and settles back with `--ease-out-quad`; with reduced motion only the color changes (see [[Choreographing CSS animations]] for the site's other motion). A block can set both properties on its links: `button.css` makes an outbound button's arrow follow the button text instead of the accent. `.no-indicator` opts a link out, for links whose content is a picture rather than words.

The arrow is drawn at `--external-size` (0.44em since 2026-12-05, was 0.5em); `--external-inset` keeps a smaller arrow centered where the 0.5em one sat, so the spacing around it grows instead of the arrow sliding toward the top right, and the hover position adds the same inset. Below about 0.4em the stroke thins enough that the arrow fades. The spacing comes from two properties on the `::after`: `--external-lead` (0.48em, the room between the link's last letter and the arrow) and `--external-advance` (0.32em, where the text after the link starts). Since 2026-12-05 the `external_tuck` rule in `src/_config/plugins/markdown.js` marks Markdown links followed by `,`, `.` or `…` with `data-external-tuck`, which sets the advance to 0.16em; links written as HTML in templates and posts carry the attribute by hand. Tested in `tests/external-tuck.test.js`.

The arrow is for running text only: links inside `td`, `th`, `figcaption` and `.footnotes` go without it, and so does a list item that is nothing but its link, marked `data-link-only` by the `link_only_item` rule in `src/_config/plugins/markdown.js` (tested in `tests/link-only-item.test.js`). From 2026-11-21 every link in a list went without it; since 2026-12-12 a list item with words besides its link gets the arrow, because almost all the wiki's list links sat in sentence-length items, where a link to another site could not be told from a wiki link. The link-only lists are the jam tracklists. A link that ends in an inline code chip (`code.css`) pulls the arrow back by the chip's `--space-xs` end padding, onto its corner.

Outbound links still without an arrow, on purpose: the footer's SDG and JEDEE links (site chrome, not reading text), and, opting out with `no-indicator`, the headline links on bookmark, like, RSVP and repost cards, the author links on webmentions and imported jam comments, and the download buttons on photo and audio posts.

Raw source: `src/_raw/dev-notes/How the external-link arrow works.md`, `src/_raw/dev-notes/How the Safari arrow and pamphlet fixes were found.md`
