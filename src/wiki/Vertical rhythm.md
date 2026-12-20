---
description: "Spacing a page in fractions of its body text's line-height: the baseline-grid and spacing-system schools, what a grid costs for images, tables and small text, why equal gaps can look unequal, its musical side, Ariel Salminen's Scale.css, the cluster spacing and page-top space jedee uses, and how its date line sits on a title's capitals."
date: 2026-09-30
updated: 2026-12-20
---

**Vertical rhythm** is spacing a page in measured intervals of one unit, the line-height of its body text, so that the text resumes on the same beat after every interruption: a heading, a list, a figure, a table. Bringhurst puts it as a musical analogy: "Space in typography is like time in music. It is infinitely divisible, but a few proportional intervals can be much more useful than a limitless choice of arbitrary quantities." His rule for it is to [add and delete vertical space in measured intervals](http://webtypography.net/2.2.2).

There are two schools, and the difference is how much each one holds to the unit:

- **A baseline grid** puts every line of every element on a fixed lattice, as in print. Richard Rutter carried it to CSS in [Compose to a vertical rhythm](https://24ways.org/2006/compose-to-a-vertical-rhythm/) (24 ways, 2006): line-height is the unit, smaller text gets a line-height that fits the unit, and borders are paid for out of padding. Vincent Bernat's [CSS & vertical rhythm for text, images, and tables](https://vincent.bernat.ch/en/blog/2026-css-vertical-rhythm) (2026) does it with the `rlh` unit, JavaScript padding for images, and [incremental leading](https://markboulton.co.uk/journal/incremental-leading/) for tables. With all three in place his text returns after each intrusion "precisely on beat and in phase", and he ends: "None of this is necessary. But once you start looking, you can't unsee it." Ariel Salminen's [Scale.css](https://github.com/arielsalminen/Scale) (2012) belongs here too, with its proportions taken from music (see its section below).
- **A spacing system** keeps every gap on one scale and in one direction, without promising that lines land on a grid. Harry Roberts' [single-direction margin declarations](https://csswizardry.com/2012/06/single-direction-margin-declarations/) (2012) is the classic statement: "This isn't just about something as pretentious as vertical rhythm, this is about spacing in general." The [flow utility](https://piccalil.li/quick-tip/flow-utility/) that jedee uses is this school (see [[Microformats]], where its one rule is quoted).

## The unit

The unit is one line of body text: its line-height as a length. At jedee's body size and its site-wide leading of 1.45 that is 28.16px on a phone and 40.56px at 1552px and wider, because the body size is fluid, 19px to 28px ([[Design token sync]]).

CSS has two units for it, both [Baseline widely available](https://web-platform-dx.github.io/web-features/) since May 2026 (Chrome 109/111, Firefox 120, Safari 16.4):

- `lh` is the line-height of the element it is used on.
- `rlh` is the line-height of the root element, `<html>`.

Each has a trap on a site built like this one:

- **`lh` resolves on every element separately.** `--flow-space: 1lh` gives a paragraph one of its lines and a blockquote, set larger, one of *its* lines. jedee tried exactly that on 2026-09-21 and a blockquote got 61px above it against 31px for a paragraph ([[Typographic conventions]]).
- **`rlh` is only the body line if the body type is set on the root.** Bernat sets `html { font-size: 112.5%; line-height: 1.5 }`. jedee sets its type on `body` and leaves the root at the browser's 16px, which every `rem`-based token assumes. `1rlh` here is the `normal` line-height of the browser's default serif, 18px in Chromium: not a body line, and not even the site's font.

## Strict grid or soft rhythm

Holding every element to a baseline grid costs something at each kind of interruption:

- **Images** have a height the CSS does not know. Bernat measures each one with a `ResizeObserver` and pads it to the next line. [CSS Rhythmic Sizing](https://www.w3.org/TR/css-rhythm-1/) would do it natively with `block-step-size`, but it is still a Working Draft (2026-02-17) with no implementation.
- **Tables** at one line a row feel cramped and at two lines waste space, Bernat found; his rows align one in five, with `:has()` rules that pad the table by how many rows it has.
- **Small text** needs a leading chosen for the grid rather than for the text.
- **Borders** add their width to the height: a 1px frame pushes everything after it off by 2px.

`text-box-trim` does not help with any of this. It trims the space above the capitals and below the baseline off a text box ([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/text-box-trim); in every engine since Firefox 154, 2026-08-18), which is how a button's label is centered (jedee's `src/assets/css/local/button.css` uses it). A rhythm counts whole line boxes, and trimming cuts the first and last of them short.

In a single column of prose nobody compares baselines: there is no second column to compare them with. What the eye sees is proportion, whether a gap after a heading is always the same fraction of a line and whether a caption's leading sits right against the text's. Alignment only becomes visible where columns stand side by side.

**A soft rhythm** sits between the two: every gap is a measured fraction of the line, and an image or anything else of unknown height may sit off the beat, after which the text picks it up again from a shifted start.

## Optical gaps

Two gaps that are equal in CSS can look unequal. A gap set with margins runs from the bottom of one line box to the top of the next, but the eye judges the space between letters: from the baseline (or the descenders) of one line to the x-height or capitals of the next. What a line box adds around its letters depends on its font's metrics, its size and its line-height, so equal box gaps between differently sized type leave unequal ink gaps. CSS has a property for making the box hug the letters, [`text-box`](https://developer.mozilla.org/en-US/docs/Web/CSS/text-box) (`text-box: trim-both cap alphabetic` trims a line box to the capitals and the baseline), but a trimmed box is no longer a whole number of lines, so it trades the rhythm for the ink.

To measure the ink, take the baseline from a zero-size inline-block put at the start of the element, and the cap height from a canvas measurement in the element's font:

```js
const baseline = (el) => {
  const probe = Object.assign(document.createElement('span'), { style: 'display:inline-block;width:0;height:0;vertical-align:baseline' });
  el.prepend(probe);
  const y = probe.getBoundingClientRect().top;
  probe.remove();
  return y;
};
const ctx = document.createElement('canvas').getContext('2d');
const capHeight = (el) => {
  const cs = getComputedStyle(el);
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  return ctx.measureText('H').actualBoundingBoxAscent;
};
// Ink gap from a's baseline to the top of b's capitals:
// baseline(b) - capHeight(b) - baseline(a)
```

## Pitch and time

A musical scale says which pitches a piece may use; its rhythm says when they fall. Type has the same two layers: a type scale sets the sizes, and a vertical rhythm sets the space around them. Bringhurst's rule for the first ([3.1.1](http://webtypography.net/3.1.1)) could be a composer's: "Use the old familiar scale, or use new scales of your own devising, but limit yourself, at first, to a modest set of distinct and related intervals."

**Pitch.** Type scales step by the same ratios that tune musical intervals:

- jedee's scale (Utopia, inherited from Eleventy Excellent) steps by 1.2 on a phone and by 1.25 on a wide screen: a minor third (6:5) opening out to a major third (5:4).
- Every Layout's ratio of 1.5 is a perfect fifth (3:2).
- Ariel Salminen's Scale.css (below) takes its sizes from the Pythagorean chromatic scale, where every interval is built from stacked fifths.

**Time.** A vertical rhythm is the time layer: the body line is the beat, and every gap is a note value or a rest counted in it. The gap between paragraphs is a short rest, the space under a heading a breath that ties it to its phrase, the space above a new section a longer rest. An image of any height is a fermata: held as long as it needs, then the beat resumes.

A strict baseline grid is playing to a click track: every note on the grid, nothing held longer than the grid allows. A soft rhythm is closer to a band keeping time together: every interval is measured, and a held note may run long without the band losing the beat.

The words are an analogy, not a proof. A scale and a beat say what is in tune and in time; whether a page reads well is still decided by eye, the way a player decides by ear.

## CUBE CSS, Every Layout and Eleventy Excellent

None of the three sets out to hold a vertical rhythm, and none has a unit for it.

Table: How the three sources space a page vertically
| | spacing unit | tied to the line-height | non-text elements | rhythm |
| --- | --- | --- | --- | --- |
| CUBE CSS | the flow utility's `1em`: the font size of each element it spaces | no | left to each block | consistent, not measured |
| Every Layout | a modular scale whose ratio is the line-height | from `--s1` to `--s3` | left to each layout | closest in intent |
| Eleventy Excellent | Utopia's fluid space scale | no | stock styles at the body's leading | none |

- **CUBE CSS.** Andy Bell's flow utility spaces siblings by `--flow-space`, `1em` by default: the font size of the element being spaced, so a larger element gets more room. Its rhythm is consistency: one rule, one direction, one custom property to override. The fluid Utopia scales that CUBE projects use derive space from the font size at each end of the viewport range; line-height is not one of their inputs.
- **Every Layout.** Its [modular scale](https://every-layout.dev/rudiments/modular-scale/) takes the line-height as the basis for white space: with a ratio of 1.5 and a line-height of 1.5, `--s1` is exactly one line and `--s2` one and a half. The scale is geometric, though: `--s3` is 2.25 lines, `--s4` 3.375, and the steps below `--s1` are ⅔, 4/9 and 8/27 of `--s1`, so past `--s2` the steps stop landing on whole or half lines. The [Stack](https://every-layout.dev/layouts/stack/) is the flow utility under another name.
- **Eleventy Excellent.** It has no rhythm unit. Its Utopia tokens run in pixels between two viewport widths, body text is at leading 1.4, and the paragraph gap `--space-m-l` is about half a line on a phone and four-fifths of one on a desktop. Heading space is `1.5em` of the heading's size, and smaller text keeps the body's leading ratio, so its line boxes are not fractions of a body line. Table cells are padded by `--space-s` with 1px borders between rows. jedee inherited all of it and has since changed the leading to 1.45 and the table rules ([[What jedee kept from Eleventy Excellent]]).

The `every-layout` skill used to write this site's compositions maps `--s1` to `--space-m`, 14–21px, which is about half a body line. Whatever Every Layout's scale has of a rhythm is lost in that translation.

## Ariel Salminen's Scale.css

Ariel Salminen's [On Typography](https://arielsalminen.com/2012/on-typography/) (2012) set out to make "a typographic scale out of a musical scale that would not only be very readable, but also aesthetically pleasing". It grew out of a [24 ways article on music, harmony and proportion](http://24ways.org/2011/composing-the-new-canon) (2011), and it credits [Iain Lamb](http://lamb.cc/typograph/) and [Alex Charchar](http://retinart.net/typography/typographicscale/). Salminen chose the Pythagorean chromatic scale and found that every combination tried came out "very similar to the centuries old Typographic Scale". Then came the space: "I added a 1.5em baseline grid into the mix and with the help of that calculated optimal white space needed for the headings, paragraphs and other elements." That is both layers, pitch and time.

The result is Scale.css, set entirely in ems so that its breakpoints change little more than the body's font size: 12px, then 14, 16 and 18px. Its README tabulates the Pythagorean ratios the CSS draws on. In `css/scale.css`:

- **The unit is the line**, `line-height: 1.5em` on the body. Paragraphs, lists, definition lists, blockquotes and images all end with `margin-bottom: 1.5em`, exactly one line under every block.
- **Headings are tuned so their line boxes land on the line.** From 250px up an `h2` is set at 81/64 of the body with a line-height of 16/9, and 81/64 × 16/9 = 9/4: a 2.25em line box, one and a half lines. An `h3` (3/2 at a line-height of 1.5) comes to the same. The `h1` grows from 1½ lines to 2¼ and then 3. The heading margins are in the heading's ems and do not land on the line.
- **Code gets more room**: a code block ends with `3em` of its smaller type, about 1.9 lines.
- **Lists** are indented by one line (`1.5em`) on the narrowest screens and hang in the margin from 479px, with `list-style-type: circle`. A blockquote is indented by 1.80203em, the A♯ of the ratio table.
- **At the widest step, 1599px and up, the grid gives way.** The leading opens to `1.75em` while the gaps stay at `1.5em`, so long lines read looser instead of staying on the grid. A background grid image (`grid.gif`) is still in the file, commented out.

Table: Scale.css and jedee
| | Scale.css (2012) | jedee |
| --- | --- | --- |
| unit | the line, 1.5em | none: Utopia space tokens |
| gap between paragraphs | 1 line | 0.69–0.76 line |
| list indent | 1 line, hanging from 479px | 1 line (`1lh`) |
| unordered list marker | hollow circle | hollow ring (◦) |
| space under code | about 1.9 lines | the gap + 1em of code |
| heading line | ratios that multiply out to 1½, 2¼ or 3 lines | 1.2 × its size |
| sizes | Pythagorean ratios, in ems | Utopia, fluid |
| leading | 1.5, 1.75 from 1599px | 1.45 |
| responsive by | the body's font size per breakpoint | `clamp()` tokens |

jedee shares three of its choices: the one-line list indent, the hollow ring, and more space under code than above it. Scale.css's widest step makes the case for a soft rhythm: faced with long lines, it chose the leading over the grid.

**Later writing.** No newer piece on vertical rhythm turned up. The article points to a follow-up, "Scaling with EM units", which could not be found. [Prototyping Responsive Typography](https://arielsalminen.com/2013/prototyping-responsive-typography/) (2013) adds that leading should tighten on a narrow measure and loosen on a wide one, with media queries or Mat Marquis's Molten Leading plugin. [Typography for User Interfaces](https://arielsalminen.com/2016/typography-for-user-interfaces/) (2016) is about typefaces, x-height and system fonts. After that the practice shows in design-system tokens rather than articles, and there the space comes from the type scale on a pixel grid, not from the line:

- [Vue Design System](https://github.com/arielsalminen/vue-design-system) (2018): space in steps of 4, 8, 16, 24, 48, 64 and 128px, line-heights of 1.6, 1.3 and 1, sizes from 11 to 64px.
- Duet, the design system Salminen led from 2019 to 2021 ([`@duetds/tokens`](https://www.npmjs.com/package/@duetds/tokens) 2.2.2, June 2021): space from 2 to 72px, six of its steps the same numbers as font sizes (12, 16, 20, 36, 48 and 72px), line-heights of 1.5, 1.25 and 1.1. The body line, 16 × 1.5 = 24px, is not one of the space steps. Its documentation says the space scale is based on the type scale.

That is the Utopia approach, the one jedee inherited: space from the sizes, not from the line.

arielsalminen.com could not be opened from the session. The 2012 article is quoted from Johan's clip, the later posts are summarized from search results, and the tokens were read from GitHub and npm.

## In jedee

jedee uses a spacing system: the flow composition and the space tokens, the approach Eleventy Excellent ships.

### The spacing now

Prose takes its gaps from `--flow-space`, the published property of the flow composition ([[Configuring a layout composition]]), set from the Utopia space tokens in `src/assets/css/local/prose.css`. Paragraphs keep a separate gap; headings take theirs from the cluster spacing below:

```css
.prose {
  --flow-space: var(--space-l);
}

.prose :is(figure, picture),
.prose :is(figure, picture) + * {
  --flow-space: var(--space-xl);
}

.prose :is(h2, h3, h4, h5, h6) {
  --flow-space: var(--cluster-space);
}

.prose :is(h4, h5, h6) {
  --flow-space: var(--space-xl);
}

.prose :is(h1, h2, h3, h4, h5, h6) + * {
  --flow-space: var(--heading-space);
}
```

The minor headings, `h4` to `h6`, take `--space-xl` above them instead of the cluster gap, since a small heading with an `h2`'s gap above it looks cut off from the text before it. That was the gap above `h3` and `h4` before the cluster spacing. Their type is on [[Typographic conventions]].

### Cluster spacing

Everything larger than a paragraph gap comes from one master token in `variables.css`, so one change moves the whole site:

```css
--cluster-space: var(--space-xl-2xl);
--section-space: calc(var(--cluster-space) * 1.5);
--heading-space: calc(var(--cluster-space) / 4);
--snug-space: calc(var(--cluster-space) / 8);
```

`--cluster-space` is the gap above a heading and between content clusters, and the value of `--page-space` below. `--section-space` is the padding of a region, the utility that separates a page's sections, and regions in a row share one gap rather than adding their paddings. `--heading-space` sits between a heading and its content, a quarter of the space above it, so a heading reads as the start of what follows it. `--snug-space` is the small step in the page chrome: the header's padding (three of it), the mega-menu's rows and its panel padding (two of it), and the gaps under an eyebrow and over a subtitle. The nearest space tokens, `space-xs` and `space-2xs`, came out about a third too small for them, and an eighth of the master fits. The tuner's "Cluster spacing" slider steps the master through the space tokens, so the chrome moves with it. The top bar, the colored border along the top of the page, stays a fixed `space-xs` (5–7px): an eighth of the master made it 10.5px on a wide screen, heavier than wanted. The design system page uses the same three steps and has no separate spacing values.

### The gap under a heading

What the eye reads as the gap is not the box gap. Below a heading it adds the heading's own leading under its capitals, then the paragraph's half-leading and the room above its capitals. At half the cluster gap, 32px between the boxes at 1024px wide showed as 48px from the heading's baseline to the paragraph's capitals, more than the 34px between a paragraph and the next block, so the heading looked further from its own text than that text from what follows. A quarter gives 16px between the boxes and about 32–37px as seen, against 71–87px above the heading: about 2:1, and closer than block to block. The half dated from the quarter-line rhythm, where a heading's gap was counted in lines rather than measured by eye. Measured on 2026-12-20 on /design-system/ (an `h4`) and a recipe (an `h2`).

### The page top

Every page starts its content at one distance below the header, `--page-space`, set in `variables.css` from the master:

```css
--page-space: var(--cluster-space);
```

The region utility applies it to the first region in `<main>`, in `src/assets/css/global/utilities/region.css`:

```css
main > .region:first-child {
  --region-space-top: var(--page-space);
}
```

Eleventy Excellent sets the page top in each layout instead, as an inline `style="--region-space-top: var(--space-xl-2xl)"` on the layout's first region; the region utility and its `--region-space-top` hook are EE stock. jedee had grown that inline style on 23 layouts and partials, with three different values: single posts and pages had the cluster space, the archives and /events/ had `--space-m`, and /activities/ had none and fell back to the section space, one and a half times the gap. One rule replaced them all on 2026-12-18, and the archives now start where a single post does.

⚠ The rule only reaches a region that is the first child of `<main>`. A page whose first region sits inside another element, as /events/ did inside a bare `.wrapper`, gets the section space with no error; the region class goes on the outermost element, as in `<div class="[ wrapper ] [ region ]">`.

The same box gap does not make a photo and a heading look as if they start at the same height: a picture's edge is its box edge, while a heading's letters sit below the space its line height adds above them. [Optical gaps](#optical-gaps) above covers why and how to measure it. `text-box: trim-both cap alphabetic` on a page's first heading would trim that space where browsers support it; jedee trims button labels this way (`local/button.css`), and the top of a title under the date line (below).

Line heights are the leading tokens as plain numbers: 1.45 for text, 1.2 for headings, 1 for the page title (`flat`, since 2026-12-20). A number is inherited as a number, so every element works out its line from its font size, and small text, inline code and quotes need no separate rules. The space tokens grow with the screen between 320px and 1350px, so the spacing stays in proportion to the text without being counted in lines.

### The date line over a title

A post opens with its date line, the `.meta` paragraph, directly above the title. The title's line box adds space above its capitals, and at the size of an `h1` (85px on a wide screen) that space read as a gap between the two, though the boxes were only 8px apart. Setting the title flat, at a line-height of 1, removed a little of it; trimming the box to the capitals removes the rest:

```css
.meta + h1,
.meta + hgroup > h1:first-child {
  --meta-title-gap: 0.11em;

  text-box: trim-start cap alphabetic;
  padding-block-start: var(--meta-title-gap);
}
```

The rule is in `local/meta.css`. `trim-start` trims only the first line, so a title that wraps keeps its spacing between lines, and the `.meta +` selector leaves titles without a date line alone. Trimmed flush, the date line sat too close, so `--meta-title-gap` puts space back in the title's own em: `0` is flush, about `0.22em` gives back the whole gap, and `0.11em` (9px on an 85px title) is half. Because it is in em, the gap grows and shrinks with the title. The tweak panel's Date line slider sets it on the page ([[Tuning in the browser]]). Firefox does not support `text-box` yet; there the padding adds to the untrimmed box, so the date line sits a little further off than before.

Wiki pages open the same way since 2026-12-20; their date line used to sit under the title. ⚠ The trimmed title's line box still reaches up over the bottom of the date line, and as the later element it is painted on top: it took the clicks on the lower edge of the date links and covered their focus ring. `.meta` has `position: relative; z-index: 1` to keep the date line above it.

Source: research session 2026-09-30. jedee's CSS was audited in the repository, and Eleventy Excellent's read from [its repository](https://github.com/madrilene/eleventy-excellent). Bernat's article and Roberts' post were read from their sources on GitHub, and the browser support dates are from the web-features data. The Every Layout and Piccalilli pages could not be fetched from the session; they are paraphrased, not quoted. The page-top section is from a work session on 2026-12-18, and the date-line section from one on 2026-12-20, both measured in the dev server.

Raw source: `src/_raw/On Typography.md` (Ariel Salminen, 2012, clipped 2026-09-30). Page top: `src/_raw/dev-notes/How the page-top space works.md`. Date line: `src/_raw/dev-notes/How the date line sits on the title.md`.
