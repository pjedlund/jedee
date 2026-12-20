---
description: "A label that appears on hover or focus; why its text must never be the control's only accessible name, and why CSS alone is enough for the decorative case."
date: 2026-09-02
updated: 2026-12-05
---

A tooltip is a small label that appears when a pointer rests on a control or the control takes keyboard focus. On the web it comes in three forms, and they are not interchangeable.

**The `title` attribute** is the native one. It costs nothing, works with no CSS and no JavaScript, and is contributed to the accessible name — but it is [widely discouraged](https://www.tpgi.com/using-the-html-title-attribute-updated/) for anything that matters: it never appears on touch, most browsers never show it to keyboard users, its delay and styling are the operating system's, and it is truncated without warning. Treat it as a fallback of last resort rather than a feature. [[Abbreviations]] is the one place on this site where it is used deliberately anyway — an `<abbr>` has nowhere else to put its expansion, and there the `title` is a bonus for pointer users rather than the mechanism anything depends on.

**A CSS-generated tooltip** — a `::after` on the control, with `content: attr(data-tooltip)` — is the lightweight custom version. It needs no script, positions itself in the control's coordinate space, and can be styled to match the design. Its limit is that generated content is not dependable as an accessible name.

**A scripted tooltip** — a real element, `aria-describedby`, positioning against the viewport, dismissable per [WCAG 1.4.13 Content on Hover or Focus](https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html) — is what you need when the tooltip carries information that exists nowhere else on the page. If a visitor cannot complete a task without reading it, it is not decoration and CSS alone is not enough.

## Generated content is not an accessible name

This is the decision the other three follow from. `content: attr(…)` is exposed to assistive technology inconsistently across browser and screen-reader combinations, and it vanishes entirely with author styles disabled. So a control whose only label is in a `::after` has, for some visitors, no label at all.

The way out is to stop asking the tooltip to be the label:

```html
<button data-tooltip="Toggle dark mode">
  <svg aria-hidden="true">…</svg>
  <span class="visually-hidden">Toggle dark mode</span>
</button>
```

The `visually-hidden` span is the accessible name. The tooltip shows sighted pointer and keyboard users the same string visually. The duplication is the design, not a smell — and it means the tooltip can be dropped entirely without breaking anything.

It follows that a CSS tooltip must never carry information that is not already available another way. The moment it does, it needs the scripted treatment.

### Where the two strings are allowed to differ

Being decoration also buys the tooltip a freedom the accessible name does not have. On a **toggle button** — `aria-pressed`, a control whose meaning flips — the accessible name has to stay put. [ARIA's guidance on toggle buttons](https://www.w3.org/WAI/ARIA/apg/patterns/button/) is explicit: the state is `aria-pressed`, and changing the label as well announces the state twice, in two vocabularies that will sooner or later disagree. "Show light mode, toggle button, pressed" is a sentence nobody can act on.

A visible tooltip carries no state to assistive technology, so it is free to say what a click *will* do — which is the more useful thing for someone looking at an ambiguous icon. A static accessible name plus a dynamic tooltip is correct on both counts, and it is the one case where the two strings should not match.

## Hover is not the only trigger

The common failure in copy-and-paste tooltip CSS is a `:hover`-only selector. A keyboard user tabbing through a row of icon buttons then sees nothing. `:is(:hover, :focus-visible)` costs one selector:

```css
[data-tooltip]:is(:hover, :focus-visible)::after { opacity: 1; visibility: visible; }
```

`:focus-visible` rather than `:focus`, so a mouse click on the control doesn't leave the tooltip stuck open afterwards. When the tooltip sits on a `<label>` wrapped around its control, the label is never focused itself, so jedee's selector adds `:has(:focus-visible)`; the footer's accent picker dots work this way ([[Base color system]]).

Touch is the third case, and the honest answer is that a hover tooltip does not exist there — a tap fires neither `:hover` nor `:focus-visible` in any useful way. That is another reason the content has to be redundant.

## Positioning and the page edge

A tooltip centered under its control is `inset-inline-start: 50%` plus a `-50%` translate. That is correct until the control sits at the edge of the page, where half the label lands outside the viewport and the document grows a scrollbar — on every page, not just when the tooltip is showing, because a `visibility: hidden` element still takes part in layout and overflow.

The vertical version of the same thing is easier to miss: a tooltip *below* a control near the foot of the page extends past the document, adding dead scroll under the footer that nothing visible accounts for. Both are worth measuring rather than eyeballing — compare `documentElement.scrollWidth` / `scrollHeight` against `clientWidth` / `clientHeight` with the tooltip hidden.

<figure class="popout" data-wiki-mockup>
  <img eleventy:formats="webp,png" src="/assets/images/wiki/tooltip-edge-anchors.png" alt="Two frames standing in for a page, one above the other. In the upper frame, labeled &quot;centred and below on every control&quot;, three dark tooltips are cut off by the frame edges: a Home label clipped at the left, a &quot;Show dark mode&quot; label clipped mid-word at the right, and an Atom feed label clipped at the bottom. In the lower frame, labeled &quot;align=start, align=end, position=top&quot;, the same three labels sit fully inside the frame — the first two anchored to the controls' edges, the third opening upwards above its control." width="1040" height="884">
  <figcaption>Above, every tooltip centered below its control, three of them leaving the page. Below, <code>align=start</code>, <code>align=end</code> and <code>position=top</code> keep all three in. A real page does not clip; it grows a scrollbar.</figcaption>
</figure>

Without the CSS Anchor Positioning API (not yet broadly available) the cheap fix is explicit placement exceptions, chosen in the markup by whoever places the control: anchor the label to the control's leading or trailing edge instead of its center, and flip it above the control instead of below.

Keeping the two axes independent is worth a little care, or a control that needs both gets one and loses the other. Expressing the placement as two custom properties the exceptions rewrite — one inline nudge, one block nudge — lets an alignment and a position combine, where two rules each rewriting the whole `translate` cannot.

## Transitioning `visibility`

Fading a tooltip with `opacity` alone leaves it in the hit-testing and layout picture while invisible. `visibility: hidden` takes it out, and it can be transitioned alongside opacity — `visibility` animates as a step function, so it flips at the end of the delay rather than interpolating. Transition both, or the fade-out reveals the element snapping away.

## In jedee

One CUBE block, `src/assets/css/local/tooltip.css`. It and its script load only where something carries a label: the header, the footer, the shortcuts dialog, or a `data-tooltip` in the page's content, and not at all with the `tooltips` switch off. The block itself is CSS only; a control may opt into one extra behavior with one extra line of script (see "Dismissing after use" below). Not Eleventy Excellent stock — EE ships no tooltip. Adapted from the header tooltip on [arielsalminen.com](https://arielsalminen.com/), retokenized and given the triggers below.

Nine controls use it. In the header, only the light/dark toggle (see [[The theme toggle]]). The breadcrumb logomark (`Home`) and the search magnifier had one until 2026-11-17 and lost it: a site's logomark at the start of the breadcrumb is where people expect the way home, and a magnifier reads as search, both without a label, and the guidance on tooltips treats one on an icon-only button as a nice extra whose absence costs little. The toggle kept its tooltip because its icon shows the theme you are in, and the tooltip is the only thing that says what a click will do. In the footer, the whole icon row — the Atom feed link and seven platform links, all of them icon-only with a `visually-hidden` label. The header controls that had a tooltip previously carried a `title`, which was removed: with `data-tooltip` in place the browser draws its native tooltip alongside the styled one. The star rating on book and film posts and cards (`partials/rating.njk`) uses the block too, on a `<span>` that also carries a visually hidden "Rated … out of 5".

The theme toggle is the divergence case described above. Its accessible name is a fixed "Toggle dark mode" with `aria-pressed` carrying the state, while its tooltip is set by `theme-toggle.js` on every theme change — "Show dark mode" in light, "Show light mode" in dark. The markup carries no `data-tooltip` at all; the script adds it, which is honest, since the button is already hidden until its island upgrades.

The colors need no dark-mode rules. Background is `--color-text` and text is `--color-bg`, so the label inverts against the page in both themes by itself; and since 2026-12-03 the shadow does too: it is `--shadow-high`, whose color follows the theme ([[Shadows]]). It used to swap `--box-shadow-popup` for `--box-shadow-popup-dark` in a dark-theme rule.

Three behaviors the source design did not have:

- **`:focus-visible` as well as `:hover`.** Verified with a real <kbd>Tab</kbd> press — Chromium does not honor `element.focus({focusVisible: true})` from script, so a scripted focus reports `:focus-visible` as false and reads as broken CSS.
- **Two edge anchors**, `data-tooltip-align="start"` and `="end"`, because the header's controls sat at opposite edges (the toggle still uses `end`; `start` has no user since the logomark lost its tooltip, and stays in the block for the next control at the left edge), and a `data-tooltip-position="top"` for the footer's feed icon, which sits close enough to the bottom of the document that a tooltip below it added 16px of dead scroll — measured, not guessed. The defaults stay centered and below for anything placed inland.
- **Suppressed on `aria-current`.** The source spells this `:not(.active)` on its nav items; the attribute already carries the state, so `[data-tooltip][aria-current]::after` does it without a class. On the start page the logomark *was* the current page, and its tooltip would have landed on top of the wordmark typing itself in (see [[Choreographing CSS animations]]); the logomark no longer has a tooltip at all.

### A `::after` inherits from a control styled not to look like text

Both header controls are deliberately unlike body text, and four of those properties reached the label: weight, case, tracking and leading. Resetting case and tracking was obvious. Weight was not, because the reset that was written did not work:

```css
font-weight: var(--font-normal);   /* --font-normal does not exist */
```

The weight tokens here are `--font-regular`, `--font-bold`, `--font-extra-bold`. So the declaration was invalid at computed-value time, the property fell to `unset`, and — `font-weight` being inherited — that meant taking the host button's `700`. The label rendered bold and looked deliberate; `getComputedStyle(el, '::after').fontWeight` returned `"700"` while the stylesheet said otherwise. See [[Undefined custom properties]], of which this is the inherited-branch twin.

`line-height` is pinned for the same reason rather than inherited: a tooltip should read identically on every control it attaches to.

### Dismissing after use

`:active` hides the tooltip for the length of the press, and that is all CSS can express: on mouseup the pointer is still over the control, `:hover` still matches, and the label comes back over a button the visitor has just finished using. There is no CSS state for "hidden until the pointer leaves and returns."

`:hover:not(:focus)` is the usual trick and was rejected. It relies on a click focusing the button, which Chrome and Firefox do and Safari on macOS does not, so the behavior would be absent on one engine and the tooltip would additionally stay suppressed for as long as the button kept focus — including after the pointer left and came back.

Instead the control's script sets a `data-tooltip-dismissed` attribute on click and removes it on `pointerleave` or `blur`; the block hides on that attribute alongside `:active`. Four lines inside the existing theme-toggle click handler, correct in every engine, and keyboard-safe — nothing is blurred, so an <kbd>Enter</kbd> press leaves focus where it was. The attribute is part of the block's contract, so any control can opt in the same way.

### Esc

WCAG 1.4.13 does not exempt a tooltip for repeating a hidden label: anything that appears on hover or focus and covers other content has to be dismissible without moving the pointer or focus. The footer tooltips open upwards over the footer links, so they cover content. Since 2026-10-08 `bundle/tooltip.js`, included on every page from `base.njk`, listens for <kbd>Esc</kbd> on the document and sets the same `data-tooltip-dismissed` on whichever `[data-tooltip]` matches `:hover` or `:focus-visible`, clearing it on that control's next `pointerleave` or `blur`. Focus stays where it was. It runs alongside the other Esc handlers (the menu, the search, the shortcuts dialog), which close their things.

### Hoverable

WCAG 1.4.13 also asks that the pointer can move onto the tooltip without it vanishing, which matters to people using a screen magnifier: the magnifier shows a small area that follows the pointer, so reading a label means moving onto it. Until 2026-11-17 both pseudo-elements carried `pointer-events: none` and the label vanished the moment the pointer left the control. Now they take the pointer, and since a pseudo-element counts as part of its control for `:hover`, resting on the label keeps the control hovered. A hidden label (`visibility: hidden`) still takes no pointer, so the invisible box never catches anything.

The gap between control and label is bridged by the arrow. Its box now reaches all the way back to the control as a clear band the width of the arrow, and the `clip-path` draws the band and the triangle as one shape, with a gradient that keeps the band transparent. Measured in headless Chrome by walking the pointer down 1px at a time from the toggle and up from the footer's feed icon, in both themes at 1200px and 375px: the old CSS lost the hover after 2–3px, the new keeps it all the way onto the label, and screenshots of both are identical pixel for pixel.

⚠ Pointing at a label is pointing at its control, so a click on the label activates the control: "Show dark mode" switches the theme, a footer label follows its link. The footer labels open upward over the footer links, which they already hid.

### The arrow

Since 2026-11-09 a small triangle (`::before`, 0.75 × 0.375rem, the tooltip's background) points at the control, and the gap grew from `--space-2xs` to `--space-xs` to hold it. It is positioned on the control, not on the tooltip: always at the control's horizontal centre, on the side the tooltip opens. An `align` exception slides the box sideways but leaves the arrow where it is, so the six align × position combinations need one extra rule (for `top`, which flips the triangle) rather than six. It overlaps the box by half a pixel so no hairline shows at the seam, and it shows and hides with the same selectors as the label.

### What is not built

No `bottom`/`left`/`right` placements beyond the three that a real control needed, no delay knob, no JS repositioning — nothing measures the viewport, so placement is the author's call rather than automatic. The MENU button briefly had a tooltip and lost it — it already carries a visible label, so the tooltip was pure decoration there. It left the padding behind (`var(--space-xs) var(--space-s)`, taken from `.menu-toggle`) so the label reads at the same density as the header's one bordered control.

Related: [[Accessibility]] — where this page sits among the site's accessibility work. [[The theme toggle]] — the other half of the header's right-hand cluster, and the control the first tooltip was built for. [[Focus rings and paint containment]] — the other case where a decoration positioned outside a control's box gets clipped or overflows by surprise.

The figure is `src/wiki/_sources/tooltips.html`, drawn with real controls against the site's compiled `global.css` — the offsets, the two nudge properties and all three placement exceptions are the block's rather than a redrawing. The one thing the mockup overrides is visibility: a tooltip exists only on `:hover` / `:focus-visible`, and a screenshot has neither.

Raw source: `src/_raw/dev-notes/How the header tooltips work.md`
