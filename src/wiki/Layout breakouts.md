---
description: "A named-column grid that lets an element step wider than the text column it sits in, and the direct-child constraint that makes it awkward in practice."
date: 2026-08-23
updated: 2026-12-15
---

A reading page wants one narrow column for prose and the occasional element wider than it — a diagram, a code block, a full-bleed image. The old way was negative margins, which fight the page's padding and break at small widths.

The current technique is [Ryan Mulligan's layout breakouts](https://ryanmulligan.dev/blog/layout-breakouts/): make the container a grid with several symmetric named columns, put everything in the middle one by default, and let an element opt into a wider pair of grid lines. Nothing is positioned; the element simply spans different named lines.

```css
.wrapper {
  --gap: var(--space-l-2xl);
  --full: minmax(var(--gap), 1fr);
  --content: min(var(--wrapper-width, 97rem), 100% - var(--gap) * 2);
  --popout: minmax(0, 2rem);
  --feature: minmax(0, 6.25rem);

  display: grid;
  grid-template-columns:
    [full-start] var(--full)
    [feature-start] var(--feature)
    [popout-start] var(--popout)
    [content-start] var(--content) [content-end]
    var(--popout) [popout-end]
    var(--feature) [feature-end]
    var(--full) [full-end];
}

.wrapper > * { grid-column: content; }
.popout      { grid-column: popout; }
.feature     { grid-column: feature; }
.full        { grid-column: full; }
```

<figure class="popout" data-wiki-mockup>
  <img eleventy:formats="webp,png" src="/assets/images/wiki/layout-breakouts-tracks.png" alt="A diagram of the seven grid tracks in a row, drawn as dashed boxes. Below them four stacked bars of increasing width, each centered. The narrowest is green and spans the content track. The three wider ones are blue, each reaching one track further out on both sides." width="2080" height="428">
  <figcaption>The seven tracks (<code>1fr</code>, <code>6.25rem</code>, <code>2rem</code>, <code>--wrapper-width</code>, then mirrored) and the four spans across them: content, <code>.popout</code>, <code>.feature</code>, <code>.full</code>. Every bar is a real grid item.</figcaption>
</figure>

Two details do most of the work. The `[name-start]` / `[name-end]` line names mean `grid-column: popout` is a complete instruction — CSS resolves a bare name to its `-start`/`-end` pair. And `--content` is a `min()` of a maximum width and `100% - gap * 2`, so the content column is capped on a wide screen and still leaves a margin on a narrow one, with no media query anywhere.

**The catch is that these classes only work on a direct child of the grid.** `grid-column` is a property of a grid *item*, and a grid item is a direct child. Wrap the content in anything — a container element, a component's root, a plugin's output — and every breakout class inside it silently does nothing. There is no error; the element just renders at content width, which is exactly what it would do if the class were misspelled. This is the single thing that makes breakouts fiddly in real templates, and it has more than one answer depending on what did the wrapping.

<figure class="popout" data-wiki-mockup>
  <img eleventy:formats="webp,png" src="/assets/images/wiki/layout-breakouts-direct-child.png" alt="Three stacked panels, each showing a green content-width bar above a blue popout bar. In the first, the blue bar is wider than the green one. In the second, it is exactly as wide as the green one. In the third, it is wider once more." width="1520" height="680">
  <figcaption><code>.popout</code> (blue) at three depths. It steps out as a direct child of <code>.wrapper</code>, silently stays content width inside a plain <code>div</code>, and steps out again inside <code>.wrapper-pass</code>.</figcaption>
</figure>

`subgrid` is the general answer where the wrapper is yours: a direct child that spans the full track and re-declares `grid-template-columns: subgrid` republishes the parent's named lines to its children, so the breakout classes work one level deeper.

## The second silent failure: a breakout doesn't exist until the content column stops growing

The technique has a second way to go quietly wrong, and it is the opposite shape of the first. Here the class is on the right element, it is a direct grid child, and it still does nothing — on most screens.

The outer tracks are sized `minmax(0, 2rem)` and `minmax(0, 6.25rem)`: a **zero** minimum and a fixed maximum. The content track, meanwhile, is `min(--wrapper-width, 100% - gap * 2)`, so below a certain width it grows with the container and takes all the space there is. Only once the container is wide enough for `--wrapper-width` to win that `min()` does any free space appear for the outer tracks to grow into. The threshold is exactly `--wrapper-width + 2 × --gap`, and **below it every breakout class renders at content width** — identical to no class at all.

Past the threshold the free space is handed to the four growable inner tracks in step, so `.popout` reaches its full `2rem` a further `4 × 2rem = 128px` up, and `.feature` keeps growing after that. Measured against the stylesheet. `--gap` is fluid, so the threshold is wherever the viewport minus two gaps reaches `--wrapper-width`:

| `--wrapper-width` | container | content column | `.popout` − content |
| --- | --- | --- | --- |
| 97rem | 1650 | 1482 | 0 |
| 97rem | 1720 | 1552 | 0 |
| 97rem | 1760 | 1552 | 20 |
| 97rem | 1848 | 1552 | 64 |
| 64rem | 1150 | 1024 | 0 |
| 64rem | 1240 | 1024 | 40 |
| 64rem | 1293 | 1024 | 64 |

The practical consequence: **the wider you set `--wrapper-width`, the further off-screen you push your breakouts.** At `64rem` the popout is live from 1150px, an ordinary laptop. At `97rem` it stays dead until 1720px and only reaches full width at 1848px — so on a 1440px laptop it is invisible, and on an external display it suddenly makes the element 4rem wider than the widest text on the page. A breakout in a wide container is therefore not a subtler version of a breakout in a narrow one; it is a class that does nothing most of the time and something unintended the rest.

Which says what the classes are actually for: stepping out of a **reading measure**. A container already sized for a wide layout has nothing to break out of, and the right answer there is the content column itself.

## In jedee

`src/assets/css/global/compositions/wrapper.css` is Eleventy Excellent stock, Ryan Mulligan's technique credited in the file. `--wrapper-width` is `97rem` (`variables.css`, raised from EE's `85rem` — see the grid section below) and `.prose` narrows it to `64rem`, so a post body's content column is the narrow one while the breakouts stay measured from it. That is a composition knob in the [[Configuring a layout composition]] sense — a block sets `--wrapper-width` rather than redeclaring `grid-template-columns`.

`.prose-wrapper`, which sets the same `64rem`, is EE stock. The post layouts use `.prose` instead, which does the same job on the same element; `.prose-wrapper` is used only on the card sections of `/now/`, the homepage's featured list and `/design-system/`.

### The 12-column grid

The design file's layout grid (in Penpot until 2026-11-17, now in FigCraft) is 12 columns of 100px with 32px gutters, 1552px in all, and the wrapper is sized to match it: `--wrapper-width: 97rem`, raised from EE's `85rem` on 2026-10-05. The prose widths already sat on that grid. The prose column (`64rem`, 1024px) is exactly columns 3–10, and `.popout` adds one 32px gutter on each side. `.feature` was moved from `5rem` to `6.25rem` so that a prose feature spans columns 2–11 (1288px) instead of stopping halfway into a column.

The breakout offsets are shared by both wrapper widths, so only the prose breakouts land on the grid. In the 97rem wrapper a `.feature` would reach 1752px, outside the grid altogether — one more reason the classes belong to prose.

The card listings follow the same grid through `.grid`'s `data-layout` variants (`compositions/grid.css`). At 1552px, `33-33-33` gives four cards of three grid columns each, from an `18rem` minimum that is just too wide for a fifth. `50-50` gives three cards of four columns each, and a two-item `50-50` or `thirds` listing stretches to two cards of six columns each. Inside the 1024px prose column, `halves` gives two cards of four columns each; it is `auto-fill`, so a lone card keeps that width instead of stretching (`/now/`). The grid gap is `--space-s-m`, 31px at its maximum against the design grid's 32, so each card is about a pixel off the guide.

The grid only holds at full width. Below it the breakout tracks shrink before the content does: on a prose page at a 1200px window `.popout` and `.feature` are about 16px each rather than 32 and 100, and below about 1120px they are 0, so every breakout is as wide as the text. The <kbd><kbd>⌥</kbd><kbd>G</kbd></kbd> overlay (`local/dev-grid.css`, `bundle/dev-grid.js`) shows this rather than hiding it. Since 2026-12-01 it is itself a `.wrapper` with the page's `--wrapper-width`, its dashed lines are the `.feature` edges and its dotted lines the `.popout` edges (drawn on prose pages only, since nothing on a 97rem page uses those two classes), and the design-file columns are drawn only inside the content track: 12 on a 97rem page, 8 on a prose page. They scale with the track and turn faint once it is narrower than full width, which is when they stop being the design grid's 100px columns. Before that the overlay drew twelve fixed columns centered on the prose width, which put the `.feature` edge about 90px too far out at medium widths and showed columns in the margins of narrow windows.

⚠ None of those variants applied between 2026-09-06 and 2026-10-05. Removing the masonry script left `custom-masonry.webc` with `webc:root webc:keep` on a tag of its name, which WebC renders as the tag nested inside itself. The outer copy had no `data-layout`, so every listing was squeezed into its first 16rem column. `webc:root="override"` renders it once.

### Four ways around the direct-child rule

Every post body hits the constraint, because the mf2 `e-content` wrapper (see [[Microformats]]) is an element between `.wrapper` and the markdown. jedee's addition to the composition is the subgrid pass-through:

```css
@supports (grid-template-columns: subgrid) {
  .wrapper > .wrapper-pass {
    grid-column: full;
    display: grid;
    grid-template-columns: subgrid;
  }

  :where(.wrapper > .wrapper-pass) > * { grid-column: content; }
}
```

Used as `<div class="e-content | wrapper-pass flow">` in every post-type layout except `photo.njk` (in `post.njk` and `note.njk` only, until videos went to popout width on 2026-10-02), and without the mf2 class in `wiki.njk`. Two things in there are deliberate. The `:where()` keeps the "default back to content" rule at zero specificity, so a single class like `.popout` still beats it — mirroring how `.wrapper > *` loses to the breakout classes at the top level. And the whole block is inside `@supports`, so a browser without subgrid gets a plain content-column container and breakouts that render at content width: narrower than intended, never broken.

The other three cases are wrappers jedee doesn't control the shape of:

- **A separate markup wrapper** — `audio.njk` and `photo.njk` put the location map in a plain `<div class="feature">` (`.popout` until 2026-10-26), the direct child, and let the component sit inside it, until the map moved into the details card on 2026-12-12.
- **A shortcode's generated markup** — the image/lightbox shortcode takes a `containerClass` parameter that lands on the outer `<div>` it emits rather than on the inner `<picture>`, for exactly this reason. The `<div>` is load-bearing anyway: markdown-it rejects a bare `<photo-lightbox @…>` line because the `@`-prefixed WebC props aren't valid HTML attributes.
- **A WebC component root** — `<place-map>` puts `webc:root` on the inner element, so a `class="popout"` on the invocation merges onto *that*, a grid grandchild under the component's `<is-land>`. The component takes a `@breakout` prop instead and applies the class to the `<is-land>` root, which is the real grid child. See [[The place map]].

The pattern across all four: find the element that is genuinely the direct child of `.wrapper`, and get the class onto it. When that element is generated by something else, the component has to expose a way in.

### Three breakouts that had nothing to break out of

On 2026-09-19 the second failure mode above turned up in three places. `.prose` narrows `--wrapper-width` to `64rem`, but only when it is on the `.wrapper` element itself — the post layouts all do that, so their content column is 1024 and `.popout` is 1088. `partials/archive-listing.njk` puts `.prose` on a *child* instead (it is the intro paragraph's class, not the page's), so custom-property inheritance never reaches the grid and the archive wrapper stays at the stock `85rem`. Its content column is 1360, and the `.popout` on `/activities/`'s map-and-table block measured 1424 — wider than every line of prose on the page, and 161px short of the `.full` header it looked like it was competing with. Two styleguide tables had the same class in the same wide wrapper.

All three had the class removed rather than the wrapper narrowed; 1360 was the width that page was designed at (1552 since 2026-10-05). The interesting part is the reporting: the misuse had been shipping for a while and was only visible above 1456px, so it took a wide display to see it at all. Every remaining `.popout` in the site is in a layout with `.prose` on the wrapper — the post types, the wiki, and the wiki's figures — which is the rule the class is worth holding to.

One thing the removal disturbed, and a correction worth recording with it. `--table-edge-padding` (see [[Tables]]) is `var(--space-m-l)`, 31px at its maximum, applied as `padding-inline-start` to a table's caption and first column, and it is tuned against the `2rem` popout track: at popout width the table's box starts 32px outside the content column and that 31px puts the first column's text back on the content line. Two comments in `table.css` said so, and removing the breakout from the activities table looked at first like it had made them stale.

It hadn't. The markdown renderer writes `<div class="table-wrapper | popout">` around **every** table in a post, note or wiki body (Tables), and those bodies are all prose wrappers — so the great majority of the site's tables are still in a breakout and the comments are still describing them accurately. What changed is only that the two hand-written tables outside a prose body are no longer, and there the 31px is now an inset that lines up with nothing. On the activities table the first column is the center-aligned icon column, so it reads as the icon sitting about 15px right of its column's true center.

The general lesson is about the comments rather than the CSS: a comment that explains one value by naming *another* value describes a pair, and a pair can be broken from either end while only one end is looking. The near-miss here was deleting an accurate comment because one of its several subjects had moved.

Both figures are `src/wiki/_sources/layout-breakouts.html`, drawn with real `.wrapper` elements against the site's compiled `global.css` — the tracks, the gap clamp and the subgrid pass-through are the stylesheet's rather than a redrawing. `--gap` is the fluid `--space-l-2xl` token (19px to 84px between 320px and 1350px wide), so the gutter in a shot is the *shooter's viewport's*, not the specimen's; at 1400px it sits at the 84px maximum, which is the gutter a desktop reader gets. Eleventy Excellent ships `clamp(1rem, 6vw, 3rem)` here; jedee moved the gutter onto the space scale on 2026-12-15, so it follows the same tokens as the rest of the spacing. Under 800px the two give nearly the same gutter; above that the token keeps growing where the clamp stopped at 48px, until a 64rem text column is narrower than the space left and sets the margin itself (from about 1150px wide).

Source: `src/assets/css/global/compositions/wrapper.css`, checked against live code 2026-08-23. Technique and the file's credit: Ryan Mulligan, "Layout Breakouts with CSS Grid". The track-sizing thresholds and the three misplaced breakouts: the session of 2026-09-19, measured in the browser against the compiled stylesheet. Raw source: `src/_raw/dev-notes/How the popout breakout was pulled back to prose width.md`.
