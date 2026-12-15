---
description: "Spacing a page in fractions of its body text's line-height, how far CSS can hold headings, lists, figures, tables and small text to that beat, its musical side, Ariel Salminen's Scale.css, the quarter-line system jedee ran in late 2026 and then retired, and the cluster spacing that replaced it."
date: 2026-09-30
updated: 2026-12-15
---

**Vertical rhythm** is spacing a page in measured intervals of one unit, the line-height of its body text, so that the text resumes on the same beat after every interruption: a heading, a list, a figure, a table. Bringhurst puts it as a musical analogy: "Space in typography is like time in music. It is infinitely divisible, but a few proportional intervals can be much more useful than a limitless choice of arbitrary quantities." His rule for it is to [add and delete vertical space in measured intervals](http://webtypography.net/2.2.2).

There are two schools, and the difference is how much each one holds to the unit:

- **A baseline grid** puts every line of every element on a fixed lattice, as in print. Richard Rutter carried it to CSS in [Compose to a vertical rhythm](https://24ways.org/2006/compose-to-a-vertical-rhythm/) (24 ways, 2006): line-height is the unit, smaller text gets a line-height that fits the unit, and borders are paid for out of padding. Vincent Bernat's [CSS & vertical rhythm for text, images, and tables](https://vincent.bernat.ch/en/blog/2026-css-vertical-rhythm) (2026) does it with the `rlh` unit, JavaScript padding for images, and [incremental leading](https://markboulton.co.uk/journal/incremental-leading/) for tables. With all three in place his text returns after each intrusion "precisely on beat and in phase", and he ends: "None of this is necessary. But once you start looking, you can't unsee it." Ariel Salminen's [Scale.css](https://github.com/arielsalminen/Scale) (2012) belongs here too, with its proportions taken from music (see its section below).
- **A spacing system** keeps every gap on one scale and in one direction, without promising that lines land on a grid. Harry Roberts' [single-direction margin declarations](https://csswizardry.com/2012/06/single-direction-margin-declarations/) (2012) is the classic statement: "This isn't just about something as pretentious as vertical rhythm, this is about spacing in general." The [flow utility](https://piccalil.li/quick-tip/flow-utility/) that jedee uses is this school (see [[Microformats]], where its one rule is quoted).

## The unit

The unit is one line of body text: its line-height as a length. At jedee's body size and its site-wide leading of 1.45 that is 28.16px on a phone and 40.56px at 1552px and wider, because the body size is fluid, 19px to 28px ([[Design token sync]]). The rhythm's leading is fluid too (below), so in rhythm pages it is 27px and 42px.

CSS has two units for it, both [Baseline widely available](https://web-platform-dx.github.io/web-features/) since May 2026 (Chrome 109/111, Firefox 120, Safari 16.4):

- `lh` is the line-height of the element it is used on.
- `rlh` is the line-height of the root element, `<html>`.

Each has a trap on a site built like this one:

- **`lh` resolves on every element separately.** `--flow-space: 1lh` gives a paragraph one of its lines and a blockquote, set larger, one of *its* lines. jedee tried exactly that on 2026-09-21 and a blockquote got 61px above it against 31px for a paragraph ([[Typographic conventions]]).
- **`rlh` is only the body line if the body type is set on the root.** Bernat sets `html { font-size: 112.5%; line-height: 1.5 }`. jedee sets its type on `body` and leaves the root at the browser's 16px, which every `rem`-based token assumes. `1rlh` here is the `normal` line-height of the browser's default serif, 18px in Chromium: not a body line, and not even the site's font.

A **registered custom property** gives the unit without either trap. A property registered as a `<length>` computes to pixels on the element that sets it, and descendants inherit the pixels, not the expression. The wiki's caption measure is built the same way ([[Figures]]).

```css
@property --line {
  syntax: '<length>';
  inherits: true;
  initial-value: 0px;
}

.prose { --line: 1lh; }  /* 28.16px, inherited as 28.16px by a blockquote too */
```

**The initial value must not depend on anything.** `initial-value: 1.5rem` is refused because a `rem` depends on the root's font size, and a refused `@property` rule is dropped whole, silently. `--line` then stays an ordinary custom property holding the text `1lh`, and every element resolves it again: the first trap, back in place. Found while building the prototype below; `0px` works.

⚠ **A fractional line drifts.** Layout stores lengths in 1/64px steps, so a 28.16px line box is stored as 28.156px and a three-quarter line as 21.109px. Each block comes out a few hundredths of a pixel off the lattice, and it adds up: about 0.6px by the end of the style guide sample. Rounding the unit to a whole pixel and setting it as the line-height too makes every quarter line a multiple of 0.25px, which layout stores exactly:

```css
.prose {
  --line: round(clamp(1.4em, 1.3635rem + 1.4951vw, 1.5em), 1px);  /* 27px, 42px */
  line-height: var(--line);
}
```

It is computed from the font size rather than from `1lh`, which on this element would read the line-height it is setting. Rounding moves the leading by up to half a pixel.

**Leading by measure.** Longer lines need looser leading, as Salminen's 2013 post and Scale.css's widest step argue (below). jedee's prose lines run from about 40 characters on a phone to the 54ch measure on a wide screen, so the line is fluid: 1.4 of the body size at 320px, 1.5 at 1350px, the two ends of the [Utopia](https://utopia.fyi/) type scale. The middle term of the `clamp()` is a straight line between 1.4 × 19px and 1.5 × 28px, the body size at those two widths; the `em` bounds hold the ratio between 1.4 and 1.5 whatever happens in between. The middle term is tuned to `--size-step-0`'s two ends and has to be worked out again if they change. A fluid number (`1.4 + 0.1 × progress`) would need a length divided by a length, which not every browser does yet. Every step of the lattice is a fraction of the line, so the whole rhythm opens up with it.

## Strict grid or soft rhythm

Holding every element to a baseline grid costs something at each kind of interruption:

- **Images** have a height the CSS does not know. Bernat measures each one with a `ResizeObserver` and pads it to the next line. [CSS Rhythmic Sizing](https://www.w3.org/TR/css-rhythm-1/) would do it natively with `block-step-size`, but it is still a Working Draft (2026-02-17) with no implementation.
- **Tables** at one line a row feel cramped and at two lines waste space, Bernat found; his rows align one in five, with `:has()` rules that pad the table by how many rows it has.
- **Small text** needs a leading chosen for the grid rather than for the text.
- **Borders** add their width to the height: a 1px frame pushes everything after it off by 2px.

`text-box-trim` does not help with any of this. It trims the space above the capitals and below the baseline off a text box ([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/text-box-trim); in every engine since Firefox 154, 2026-08-18), which is how a button's label is centered (jedee's `src/assets/css/local/button.css` uses it). A rhythm counts whole line boxes, and trimming cuts the first and last of them short.

In a single column of prose nobody compares baselines: there is no second column to compare them with. What the eye sees is proportion, whether a gap after a heading is always the same fraction of a line and whether a caption's leading sits right against the text's. Alignment only becomes visible where columns stand side by side.

**Recommendation: a soft rhythm on a quarter-line lattice.** Every gap and every line box that is not body text is a whole number of quarter lines. That is strict wherever CSS makes it free: spacing, headings, small text, rules, tables, code. It lets an image of unknown height sit off the lattice by its remainder; everything after it keeps the same beat from a shifted start. Snapping images is possible without JavaScript, from the ratio the image's attributes give (below), so it is an option, not a requirement.

## Element by element

How the quarter-line system jedee ran until 2026-12-13 held each element to the lattice, measured at 375px and 1360px on one prose sample under the old CSS and under the prototype (the pictures are under "In jedee").

Table: What each element takes now and in the quarter-line prototype (375px / 1360px)
| element | now | prototype | how |
| --- | --- | --- | --- |
| gap between paragraphs | 14.9 / 31.0 px | 20.25 / 31.5 px (¾ line) | `--flow-space` |
| space above an `h3` | 41.8 / 65.9 px | 40.5 / 63 px (1½ lines) | `--flow-space` on the heading |
| space under a heading | 14.9–19.7 / 31.0 px | 13.5 / 21 px (½ line) | `:is(h1, h2, h3, h4) + *` |
| heading line | 1.2 × its size | nearest quarter line to 1.2 × its size | `round()` |
| caption, meta, code, footnote line | 23.6 / 31.9 px (1.45) | 20.25 / 31.5 px (¾ line) | `line-height` |
| list items | `--space-s` apart | ¼ line apart | `padding-block-start` |
| table body row | 48.6–49.6 / 68.5–69.5 px | 40.5 / 63 px (1½ lines) | cell padding ¼ line |
| space above and below a rule | 15 and 30 / 32 and 62 px | 35 and 35 / 51 and 51 px | a one-line `hr`, rule painted in its middle |
| blocks on the lattice | 4 / 2 of 20 | 20 / 20 of 20 | |

### Headings

More space above than below, so a heading binds to the text it opens: two lines above an `h2`, one and a half above an `h3`, one above an `h4`, half a line under all of them. A heading's line box is rounded to the nearest quarter line, so a heading of any size and any number of lines keeps the lattice:

```css
.prose :is(h1, h2, h3, h4) {
  --heading-leading: 1.2;
  line-height: calc(var(--line-quarter) * round(nearest, tan(atan2(calc(1em * var(--heading-leading)), calc(var(--line-exact) / 4))), 1));
}
```

The count of quarter lines is taken against `--line-exact`, the line before its pixel rounding, and `tan(atan2(a, b))` is the CSS way to divide one length by another. The plainer `round(nearest, 1.2em, var(--line-quarter))` does the same sum against the rounded line, and there the count can drop by one each time the line grows a pixel: while the browser is resized, an `h1` of 85.8px went from 90px lines at 1040px wide to 99px at 1050px and back to 92.5px at 1060px. Counted against the exact line, the line box only ever grows with the screen, one quarter line at a time. Those steps are the price of the lattice; a heading whose lines glide smoothly while resizing would need its own box rounded with `calc-size()` (Chromium only), which moves the jump to whatever sits below it, so it was left out on 2026-12-07.

At 375px an `h2` of 41.4px gets 47.25px lines (1.14) and an `h3` of 27.9px gets 33.75px (1.21); at 1360px, 84px (1.24) and 52.5px (1.20). `round()` has been Baseline since 2024.

The result is a length, and a length line-height inherits as a length, not as a ratio. Anything inside the heading at another size, such as inline `code`, sits in the heading's line box. That is what a heading wants.

### Lists

Items a quarter line apart. jedee gives a list, a code block and a rule more space below than above on purpose (Typographic conventions); the prototype keeps that as an explicit half line under a list or code block instead of the browser's `1em`, which is neither on the lattice nor the same at every size.

### Small text

Captions, the meta line, table heads and captions, code blocks and footnotes are set a step smaller (16px on a phone, 22px wide). A three-quarter line fits them: 20.25px on a phone (1.25, the tight end of what text takes) and 31.5px wide (1.43). Four of their lines take exactly three body lines, so where small text stands beside body text the two meet every third body line. That is Mark Boulton's incremental leading, at a ratio of 4:3.

<figure class="popout" data-wiki-mockup>
  <img eleventy:formats="webp,png" src="/assets/images/wiki/vertical-rhythm-lattice.png" alt="Three columns side by side over faint horizontal rules at every body line, with a stronger rule every three body lines. Each column has orange ticks at the top of each of its lines. Left, body text, ticked every line. Middle, an italic caption in smaller type, ticked every three-quarter line: its fifth tick meets the body text's fourth on the strong rule. Right, four table rows, ticked every one and a half lines: the third tick lands on the same strong rule." width="2000" height="528">
  <figcaption>Body text, caption and table rows, each ticked at the top of every line. All three meet on the strong rule, three body lines down.</figcaption>
</figure>

### Figures and images

A figure gets a line above it and a line and a half after its caption; the caption is a quarter line under the image. The image itself is where the lattice gives way: its height is its width times its ratio, and nothing makes that a multiple of anything.

Given the ratio, CSS can pad it out. A percentage margin is measured against the width of the box the image fills, its `<picture>` or else the figure, so `100%` times the ratio is the image's rendered height, and the padding is the difference between that and the next quarter line:

```css
:is(figure, picture) img {
  --img-block-size: calc(100% * var(--img-ratio, attr(height type(<number>)) / attr(width type(<number>))));
  margin-block-end: calc(round(up, var(--img-block-size), var(--line-quarter)) - var(--img-block-size));
}
```

The ratio is read from the image's `width` and `height` attributes with typed `attr()`, which eleventy-img always writes, so no figure needs a hand-set ratio. Typed `attr()` is in Chrome and Edge 133 and Firefox 155, not yet in Safari. There the margin is invalid, falls back to 0, and the figure sits off the lattice by its remainder: the soft default. The pad is at most a quarter line, 4.7px under the sample's photo on a phone. `--img-ratio` on a figure still overrides, for an embed with a fixed ratio such as a 16:9 video. The first version measured the figure as a size container (`100cqi`), which went wrong as soon as a wiki caption sat beside a narrower image on a phone; the percentage follows the image wherever it sits. A `<picture>` outside a figure is padded the same way; a bare `<img>` in a paragraph is not.

The caption's quarter line under the image is padding, not margin. eleventy-img wraps the image in a block `<picture>`, and a margin on the caption would collapse with the pad under the picture: the larger of the two wins and the pad disappears. A bare `<img>` is inline and hides this, which is how the mockup missed it and the built style guide caught it.

It holds only while the image is as wide as the figure. An image narrower than its container, at its intrinsic width, would need `min()` against that width.

Prose images used to have a 1px hairline, which the prototype drew as an outline with a negative offset so it added no height. Since 2026-10-26 images and videos have no hairline at all: the `--shadow` shadow edges an image, and a shadow takes no space.

### Tables

A body row is one line and two quarter-line paddings, one and a half lines. That is tighter than now (40.5px against 48.6px on a phone) and looser than Bernat's rows. The head and the caption are small text, a three-quarter line with the same padding, so a table of any length ends on the lattice without counting its rows. jedee already paints its row rules into the cells instead of bordering them, for their two-tone look ([[Tables]]), so they cost no height; the prototype paints the thicker band rules around the head and the last row the same way.

### Blockquotes, code and rules

- **Blockquote.** Its larger lines keep the standard leading, 1.45 × its size rounded to the nearest quarter line (40.5px on a phone, 63px wide). Its padding is three-quarters of a line, and the source line under the quote goes back to one body line.
- **Code block.** Small text at a three-quarter line, padded by the same. Its 1px frame is an inset box-shadow instead of a border.
- **Rule.** An `hr` is a box one line tall with the hairline painted across its middle. The space on both sides is then the same, 33.75px on a phone, where now it is 15px above and 30px below.

### Meta lines, disclosures and footnotes

- **Meta line.** The date and revision line is small text on a three-quarter line, with a quarter line between rows if it wraps. On a post it is an eyebrow above the title since 2026-12-12, a quarter line above it (the line belongs to the title, so it sits closer than a paragraph would); on a wiki page it stays a quarter line under the title (half a line until 2026-11-22).
- **Media metadata.** The capture details under a photograph (`local/media-meta.css`) keep their rule, painted, a half line of padding under it, and a quarter line between rows.
- **Disclosure.** A `<details>` puts half a line between its summary and what it opens.
- **Footnotes.** Small text again, a quarter line apart.

### Optical gaps

Two gaps that are equal in CSS can look unequal. A gap set with margins runs from the bottom of one line box to the top of the next, but the eye judges the space between letters: from the baseline (or the descenders) of one line to the x-height or capitals of the next. What a line box adds around its letters depends on its font's metrics, its size and its line-height, so equal box gaps between differently sized type leave unequal ink gaps. CSS has a property for making the box hug the letters, [`text-box`](https://developer.mozilla.org/en-US/docs/Web/CSS/text-box) (`text-box: trim-both cap alphabetic` trims a line box to the capitals and the baseline), but a trimmed box is no longer a whole number of quarter lines, so it trades the lattice for the ink.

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

#### In the post header

The post header is the date line, then an `<hgroup>`: a title and, on jams, films and books, a subtitle. The date line sits a quarter line above the title, and the title and subtitle a quarter line apart, so the block keeps to the lattice:

```css
.prose .meta + :is(h1, hgroup) {
  --flow-space: var(--line-quarter, var(--space-2xs));
}
```

Until 2026-12-12 the date line came under the heading. Measured on a jam at a 1024px window, a quarter line under a subtitle left the date's capitals 20.3px under the subtitle's baseline, which looked tighter than the 14.6px from the serif title's "y" to the subtitle above it. Of six variants compared side by side, three-eighths of a line under a subtitle was chosen by eye, the one gap on the page that was not a whole quarter line. Moving the date above the title removed that gap: the header now ends on the subtitle, and the text after it takes the ordinary prose gap. The subtitle and date weights (Light 300 and Semibold 600) were compared at 200–500 and 400–700 and kept.

## Pitch and time

A musical scale says which pitches a piece may use; its rhythm says when they fall. Type has the same two layers: a type scale sets the sizes, and a vertical rhythm sets the space around them. Bringhurst's rule for the first ([3.1.1](http://webtypography.net/3.1.1)) could be a composer's: "Use the old familiar scale, or use new scales of your own devising, but limit yourself, at first, to a modest set of distinct and related intervals."

**Pitch.** Type scales step by the same ratios that tune musical intervals:

- jedee's scale (Utopia, inherited from Eleventy Excellent) steps by 1.2 on a phone and by 1.25 on a wide screen: a minor third (6:5) opening out to a major third (5:4).
- Every Layout's ratio of 1.5 is a perfect fifth (3:2).
- Ariel Salminen's Scale.css (below) takes its sizes from the Pythagorean chromatic scale, where every interval is built from stacked fifths.

**Time.** jedee has had the pitch layer from the start. What it lacks is the time layer: a beat. In the prototype the body line is the beat and the quarter line is its subdivision, and every other element is a note value or a rest counted in it.

Table: The prototype's intervals read as rhythm
| element | lines | as rhythm |
| --- | --- | --- |
| body text | 1 | the beat |
| quarter line | ¼ | the subdivision everything is counted in |
| gap between paragraphs | ¾ | a short rest |
| space under a heading | ½ | a breath that ties the heading to its phrase |
| space above an `h2` | 2 | a longer rest before a new section |
| caption, meta, code or footnote line | ¾ | four against three: four lines in three beats |
| table row | 1½ | three against two, a hemiola: two rows in three beats |
| image of any height | any | a fermata: held as long as it needs, then the beat resumes |

A strict baseline grid is playing to a click track: every note on the grid, nothing held longer than the grid allows. A soft rhythm is closer to a band keeping time together: every interval is measured, and a held note may run long without the band losing the beat. The figure under Small text shows the two cross-rhythms meeting every three beats.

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
- **Every Layout.** Its [modular scale](https://every-layout.dev/rudiments/modular-scale/) takes the line-height as the basis for white space: with a ratio of 1.5 and a line-height of 1.5, `--s1` is exactly one line and `--s2` one and a half. The scale is geometric, though: `--s3` is 2.25 lines, `--s4` 3.375, and the steps below `--s1` are ⅔, 4/9 and 8/27 of `--s1`, so only three steps sit on a quarter-line lattice. The [Stack](https://every-layout.dev/layouts/stack/) is the flow utility under another name.
- **Eleventy Excellent.** It has no rhythm unit. Its Utopia tokens run in pixels between two viewport widths, body text is at leading 1.4, and the paragraph gap `--space-m-l` is about half a line on a phone and four-fifths of one on a desktop. Heading space is `1.5em` of the heading's size, and smaller text keeps the body's leading ratio, so its line boxes are not fractions of a body line. Table cells are padded by `--space-s` with 1px borders between rows. jedee inherited all of it and has since changed the leading to 1.45 and the table rules ([[What jedee kept from Eleventy Excellent]]).

The `every-layout` skill used to write this site's compositions maps `--s1` to `--space-m`, 14–21px, which is about half a body line. Whatever Every Layout's scale has of a rhythm is lost in that translation. If the prototype below is adopted, the `cube-css` and `every-layout` skills should both name the line tokens.

## Ariel Salminen's Scale.css

Ariel Salminen's [On Typography](https://arielsalminen.com/2012/on-typography/) (2012) set out to make "a typographic scale out of a musical scale that would not only be very readable, but also aesthetically pleasing". It grew out of a [24 ways article on music, harmony and proportion](http://24ways.org/2011/composing-the-new-canon) (2011), and it credits [Iain Lamb](http://lamb.cc/typograph/) and [Alex Charchar](http://retinart.net/typography/typographicscale/). Salminen chose the Pythagorean chromatic scale and found that every combination tried came out "very similar to the centuries old Typographic Scale". Then came the space: "I added a 1.5em baseline grid into the mix and with the help of that calculated optimal white space needed for the headings, paragraphs and other elements." That is both layers, pitch and time.

The result is Scale.css, set entirely in ems so that its breakpoints change little more than the body's font size: 12px, then 14, 16 and 18px. Its README tabulates the Pythagorean ratios the CSS draws on. In `css/scale.css`:

- **The unit is the line**, `line-height: 1.5em` on the body. Paragraphs, lists, definition lists, blockquotes and images all end with `margin-bottom: 1.5em`, exactly one line under every block.
- **Headings are tuned so their line boxes land on the line.** From 250px up an `h2` is set at 81/64 of the body with a line-height of 16/9, and 81/64 × 16/9 = 9/4: a 2.25em line box, one and a half lines. An `h3` (3/2 at a line-height of 1.5) comes to the same. The `h1` grows from 1½ lines to 2¼ and then 3. The heading margins are in the heading's ems and do not land on the line.
- **Code gets more room**: a code block ends with `3em` of its smaller type, about 1.9 lines.
- **Lists** are indented by one line (`1.5em`) on the narrowest screens and hang in the margin from 479px, with `list-style-type: circle`. A blockquote is indented by 1.80203em, the A♯ of the ratio table.
- **At the widest step, 1599px and up, the grid gives way.** The leading opens to `1.75em` while the gaps stay at `1.5em`, so long lines read looser instead of staying on the grid. A background grid image (`grid.gif`) is still in the file, commented out.

Table: Scale.css, jedee now, and the prototype
| | Scale.css (2012) | jedee now | prototype |
| --- | --- | --- | --- |
| unit | the line, 1.5em | none: Utopia space tokens | a quarter of the body line |
| gap between paragraphs | 1 line | 0.53–0.76 line | ¾ line |
| list indent | 1 line, hanging from 479px | 1 line (`1lh`) | as now |
| unordered list marker | hollow circle | hollow ring (◦) | as now |
| space under code | about 1.9 lines | the gap + 1em of code | the gap + ½ line |
| heading line | ratios that multiply out to 1½, 2¼ or 3 lines | 1.2 × its size | the nearest quarter line |
| sizes | Pythagorean ratios, in ems | Utopia, fluid | as now |
| leading | 1.5, 1.75 from 1599px | 1.45 | 1.4 to 1.5 with the width (a whole-pixel line) |
| responsive by | the body's font size per breakpoint | `clamp()` tokens | as now |

jedee already shares three of its choices: the one-line list indent, the hollow ring, and more space under code than above it. The prototype is closest to Scale.css in method: one unit for all the space, with the heading line boxes brought onto it, by ratios there and by `round()` here. It differs in the gap, which it keeps below a full line, and in counting in quarters, so that small text and table rows can run their cross-rhythms. Scale.css's widest step makes the case for a soft rhythm: faced with long lines, it chose the leading over the grid.

**Later writing.** No newer piece on vertical rhythm turned up. The article points to a follow-up, "Scaling with EM units", which could not be found. [Prototyping Responsive Typography](https://arielsalminen.com/2013/prototyping-responsive-typography/) (2013) adds that leading should tighten on a narrow measure and loosen on a wide one, with media queries or Mat Marquis's Molten Leading plugin. [Typography for User Interfaces](https://arielsalminen.com/2016/typography-for-user-interfaces/) (2016) is about typefaces, x-height and system fonts. After that the practice shows in design-system tokens rather than articles, and there the space comes from the type scale on a pixel grid, not from the line:

- [Vue Design System](https://github.com/arielsalminen/vue-design-system) (2018): space in steps of 4, 8, 16, 24, 48, 64 and 128px, line-heights of 1.6, 1.3 and 1, sizes from 11 to 64px.
- Duet, the design system Salminen led from 2019 to 2021 ([`@duetds/tokens`](https://www.npmjs.com/package/@duetds/tokens) 2.2.2, June 2021): space from 2 to 72px, six of its steps the same numbers as font sizes (12, 16, 20, 36, 48 and 72px), line-heights of 1.5, 1.25 and 1.1. The body line, 16 × 1.5 = 24px, is not one of the space steps. Its documentation says the space scale is based on the type scale.

That is the Utopia approach, the one jedee inherited: space from the sizes, not from the line.

arielsalminen.com could not be opened from the session. The 2012 article is quoted from Johan's clip, the later posts are summarized from search results, and the tokens were read from GitHub and npm.

## In jedee

jedee spaced its prose on a quarter-line rhythm from 2026-10-01 to 2026-12-13, and has used a spacing system since: the flow composition and the space tokens, the approach Eleventy Excellent ships.

### The spacing now

Prose takes its gaps from `--flow-space`, the published property of the flow composition ([[Configuring a layout composition]]), set from the Utopia space tokens in `src/assets/css/local/prose.css`. Paragraphs keep a gap of their own; headings take theirs from the cluster spacing below:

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
--heading-space: calc(var(--cluster-space) / 2);
--snug-space: calc(var(--cluster-space) / 8);
```

`--cluster-space` is the gap above a heading, between content clusters and above the first content of a page. `--section-space` is the padding of a region, the utility that separates a page's sections, and regions in a row share one gap rather than adding their paddings. `--heading-space` sits between a heading and its content, half the space above it, so a heading reads as the start of what follows it. `--snug-space` is the small step in the page chrome: the top bar, the header's padding (three of it), the mega-menu's rows and its panel padding (two of it), and the gaps under an eyebrow and over a subtitle. Those were quarter lines in the old rhythm, and the nearest space tokens, `space-xs` and `space-2xs`, came out about a third smaller; an eighth of the master lands within a pixel of the old quarter line from a tablet up. The tuner's "Cluster spacing" slider steps the master through the space tokens, so the chrome moves with it. The design system page uses the same three steps and has no spacing values of its own.

Line heights are the leading tokens as plain numbers: 1.45 for text, 1.2 for headings, 1.1 for the page title. A number is inherited as a number, so every element works out its line from its own font size, and small text, inline code and quotes need no rules of their own. The space tokens grow with the screen between 320px and 1350px, so the spacing stays in proportion to the text without being counted in lines.

### The quarter-line rhythm, 2026-10-01 to 2026-12-13

For ten weeks the unit was one line of body text, registered as a length, `--line`, rounded to a whole pixel, and every gap in prose and every line box that was not body text was a whole number of quarter lines of it. Headings counted their quarter lines with `round()` and `tan(atan2())`; images, maps and video players were padded down to the next quarter line from their width and height; table rules were painted as inset shadows so they added no height; the header was two lines tall and the first region rounded itself back onto the lattice under it. <kbd><kbd>⌥</kbd><kbd>R</kbd></kbd> drew the lines over any page, and the design system page had a demo and a section of its own on the lattice. A sweep of 147 pages on 2026-10-01 found 291 of 294 views on the lattice.

<figure class="popout" data-wiki-mockup>
  <img eleventy:formats="webp,png" src="/assets/images/wiki/vertical-rhythm-drift-top.png" alt="Two copies of the same prose sample, 375 pixels wide, side by side over blue rules at every body line and fainter ones at every quarter line. A label beside each block gives its distance in pixels from the nearest quarter line. Left, the site's current CSS: the heading 0, meta line +1.3, the two paragraphs −2.5 and −1.6, the h3 −2.1, the list +1.8, the paragraph after it 0, the figure +1.0, the paragraph after the figure −1.5; two of nine blocks on the lattice. Right, the prototype: every label reads 0, nine of nine." width="2152" height="2302">
  <figcaption>The first half of the sample on a phone. Each label is how far that block's top edge is from the nearest quarter line; half a pixel or less counts as on it.</figcaption>
</figure>

<figure class="popout" data-wiki-mockup>
  <img eleventy:formats="webp,png" src="/assets/images/wiki/vertical-rhythm-drift-end.png" alt="The second half of the same comparison. Left, the current CSS: table −0.7, blockquote −2.7, code block −3.1, paragraph −0.6, rule 0, numbered list +2.8, disclosure −1.9, photo metadata −1.1, paragraph 0, footnote rule +0.9, footnotes −3.4; four of twenty blocks on the lattice over the whole page. Right, the prototype: every label 0, twenty of twenty. The prototype's table rows, code block and rule are visibly more even." width="2152" height="2534">
  <figcaption>The second half, from the table on. The lattice is still counted from the page's first block.</figcaption>
</figure>

The pictures compare the old spacing with the rhythm's prototype on a phone. Their mockup was removed with the rhythm; the pictures are kept as the record.

A lint of the whole site on 2026-12-13 found the rhythm behind most of its pixel-exact CSS: the heading arithmetic, a hand-kept list of small-text elements that needed a line height of their own because a length line-height inherits as a length, typed `attr()` (which Safari lacks) for the image padding, the painted table rules, header controls sized by hand, and about 240 lines of rules for the design system page alone. The misses it corrected were 2–5px, not visible by themselves, which is the point the section on strict grids and soft rhythm makes. It was retired the same day for the spacing above.

Each line step had a space token within a few pixels of it across the fluid range (¾ line and `--space-l`, ½ line and `--space-m`, 1½ lines and `--space-xl`, 2 lines and `--space-2xl`, ¼ line and `--space-xs`), so the swap moved pages by a few pixels to about 50 in total height, and nothing jumped.

Source: research session 2026-09-30. jedee's CSS was audited in the repository, and Eleventy Excellent's read from [its repository](https://github.com/madrilene/eleventy-excellent). Bernat's article and Roberts' post were read from their sources on GitHub, and the browser support dates are from the web-features data. The Every Layout and Piccalilli pages could not be fetched from the session; they are paraphrased, not quoted.

Raw source: `src/_raw/On Typography.md` (Ariel Salminen, 2012, clipped 2026-09-30); `src/_raw/dev-notes/How the post header spacing works.md` (session 2026-12-11).
