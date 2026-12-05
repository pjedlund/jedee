---
description: "Icon sets, outline versus filled styles, inline SVG colored by currentColor, labeling icons for assistive technology, and the filled Phosphor set this site uses."
date: 2026-10-14
updated: 2026-12-05
---

An icon on a web page is a small picture standing in for a word: a type of post, an action, a place to go. Almost every site takes its icons from a published **icon set** rather than drawing them, because a set is drawn to one grid, one corner radius and one line weight, and those shared rules are what make thirty unrelated pictures read as a family.

## Outline and filled

Sets come in two broad styles. **Outline** icons are strokes on an empty ground; [Lucide](https://lucide.dev/), Feather and Tabler's default style are of this kind. **Filled** icons are solid shapes, often with details cut out of them. Neither is better. The choice follows what the icons sit beside: lines next to light, airy type and line drawings, solid shapes next to a solid logo or heavy type.

A filled style is not always a separate set. Some families draw every icon in several **weights**, so an icon can change style without leaving the family:

- [Phosphor](https://phosphoricons.com/) — six weights per icon (thin, light, regular, bold, fill, duotone).
- Material Symbols and Fluent — every icon has a filled twin.
- Tabler, Heroicons, Remix Icon, Boxicons and Eva Icons — a filled style that covers part of the set, from about 245 icons (Eva) to about 1,500 (Remix).

That partial coverage is what usually decides between sets. A set is only as good as its worst match for the icons a site actually needs, and a missing icon either gets drawn by hand or replaced by a loose stand-in (a medal for a dumbbell, a map for footprints). Comparing candidates by name against a real list is quicker than browsing their sites: [Iconify](https://iconify.design/) publishes over 200 sets in one JSON format (`@iconify-json/<prefix>` on npm), so one script can look up the same names across all of them.

**A filled weight only fills closed shapes.** An icon that is only open strokes — an arrow, a pulse line, a repeat loop — has nothing to fill, so its filled version looks close to the outline. Every filled set has a few of these.

**Brand logos** are a separate problem. A company's mark is not redrawn to a set's style; it is the mark. [Simple Icons](https://simpleicons.org/) collects brand marks as single-color SVG paths, each on a 24 grid, edge to edge.

## Inline SVG and currentColor

Icons used to ship as an icon font, one glyph per icon. Inline SVG replaced it: it renders crisply at any size, cannot be swapped for a fallback font, and is styled with ordinary CSS. Chris Coyier's [Inline SVG vs Icon Fonts](https://css-tricks.com/icon-fonts-vs-svg/) (2014) sets out the comparison; it still holds.

The convention that makes inline SVG easy is `currentColor`. An icon drawn with `fill="currentColor"` (or `stroke="currentColor"` for an outline) takes the text color of whatever contains it, so a link's hover color, a dark theme or an active state reaches the icon with no rule. Sizing it in `em` (`width="1em" height="1em"`) does the same for size.

The handoff breaks when the text color is animated and the icon's own color is not. A link with `transition: color 0.2s` fades its text, and an icon resting on `currentColor` follows that fade frame by frame. If the icon has a hover color of its own (an orange icon beside a white label, say), mouse-out snaps the icon to `currentColor`, which at that instant is still the link's hover color, and only then fades down with the text: orange, then a flash of the bright hover color, then the rest color. The fix is to give the icon a fixed rest color instead of `currentColor` and a color transition of its own, so it fades directly from its hover color to its rest color.

```css
.row a svg {
  --icon-rest: var(--row-text-rest); /* a fixed value, not currentColor */
  color: var(--icon-color, var(--icon-rest));
  transition: color 0.2s ease-out;
}
.row a:hover svg { --icon-color: var(--color-accent); }
```

## Labels

An icon next to a text label that says the same thing is decoration: it gets `aria-hidden="true"` so a screen reader does not announce it twice ([[Alt text]]). An icon-only control needs its name from somewhere else, usually a visually hidden span inside the button. Sara Soueidan's [Accessible Icon Buttons](https://www.sarasoueidan.com/blog/accessible-icon-buttons/) (2019) covers the techniques and which ones fail. A [[Tooltips|tooltip]] can show the name to sighted users as well, but is not the accessible name.

## In jedee

The site's icons are filled, to match the solid logo mark. Until 2026-10-14 they were Lucide outlines; eight filled sets were compared against the 28 icons in use, and Phosphor's fill weight was the only one with a real match for all 28. Phosphor's rounded shapes are also the closest to the logo's.

The files live in `src/assets/svg/`, by role:

Table: The icon folders
| Folder | Holds | Source |
| --- | --- | --- |
| `posts/` | One icon per post type, used by the main menu and search results, and the activity type on an activity's meta line | Phosphor fill |
| `misc/` | Interface glyphs: gallery arrows, the menu caret, search, clear, the feed, the wiki banner's info icon | Phosphor fill; search and clear are Phosphor regular |
| `activity/` | One icon per activity type, in the activities table and on the design system page; the meta line uses the `posts/` glyphs instead | Phosphor fill |
| `platform/` | Footer platform logos, the video-link icons, and the GitHub mark before the meta line's dates | Simple Icons |

Each Phosphor file is the icon's path in a `viewBox="0 0 256 256"` with `width="1em" height="1em" fill="currentColor"`. `{% svg 'posts/camera' %}` inlines one, runs it through svgo and adds `aria-hidden="true"` unless an accessible name is passed, in which case it adds `role="img"` and the name as `aria-label` ([[The interlinker's second render pass]] covers why the shortcode must stay synchronous). Eleventy Excellent ships the shortcode and the folder; the choice of set is jedee's.

The files kept their Lucide names when their contents changed, so no template or data file had to change, and `src/_data/navigation.js` still names a post type's icon by the old word. Several no longer describe what they draw: `dumbbell.svg` a barbell, `repeat-2.svg` Phosphor's repeat, `reply.svg` a bent arrow. The design system page lists every icon with its file name.

**Icons take the color of their text.** An icon beside a text label (a mega-menu row, a search result, the search field) is as strong as its label, and it turns to the accent (orange by default, see [[Base color system]]) where its row or link is hovered. The search field uses `currentColor`. Mega-menu rows and search results rest on a fixed muted color with a 0.2s fade of their own, because their labels fade between a muted and a bright color and a `currentColor` icon flashed bright on mouse-out in dark mode; they were fixed on 2026-11-17, once their labels started resting muted. The meta line had the same fix on 2026-11-16 and dropped its icons on 2026-11-21: it now reads `14 Jul 2026 · Edited 8 Aug 2026`, and only an activity's type keeps a glyph. An icon that is the whole control in the header — the MENU chevron, the search toggle — rests in `--color-text-muted`, like the breadcrumb links beside it, and hovers to `--color-text-strong`. The theme toggle's sun is the exception in light mode: it rests in the accessible accent text color, `--color-accent-text` (since 2026-11-29); the moon keeps the grey. The logomark is the exception: it rests in the accent (`--color-logo-icon`, since 2026-11-28) and hovers to `--color-text-strong` like the search toggle (since 2026-11-29), except on the start page, where it stays in the accent; see [[Breadcrumb]]. From 9 to 13 November 2026 the labelled icons had a blue-grey of their own, `--color-icon`; it measured about 2:1 against the page, under the 3:1 an icon-only control needs ([[Accessibility]]), and was dropped for the text color.

**Search and clear are the two outline icons**, a choice made on seeing their filled versions in place. Both use Phosphor's bold weight (regular until 2026-11-09, when it read too thin), which keeps them in the family; filled, the clear button's X is cut out of a rounded square.

**Platform logos come from Simple Icons**, not Phosphor. Phosphor has no mark for Bluesky, Flickr, Ko-fi, PeerTube or Strava, and the two sets differ in size side by side: Phosphor pads a logo inside its 256 grid, Simple Icons runs it to the edge of 24. The X link shows the old Twitter bird, which Simple Icons still carries, rather than the X wordmark.

Three post types sit uneasily in the filled set because their icons are open strokes: Reposts, Replies and Activities. They read as outlines in the menu.

⚠ **A `stroke-width` rule on a filled icon does nothing, without warning.** Phosphor files have no stroke, so any CSS that set a line weight on the old outlines now has no effect: `.menu-toggle svg { stroke-width: 3 }` in `main-nav.css`, and the `stroke-width: var(--caption-icon-stroke)` plus `vector-effect: non-scaling-stroke` that matched the YouTube and PeerTube link icons to the caption icon ([[Figures]]). Changing those values changes nothing on the page.

One icon-like graphic is not a file and was not part of the change: the theme toggle's sun and moon, drawn as SVG shapes that animate ([[The theme toggle]]). It is still lines. Figure captions had a CSS-drawn info icon too, until 2026-11-13, when captions dropped it ([[Figures]]). Since 2026-11-22 the "Part of the jedee wiki" banner at the top of every wiki page opens with an info icon, and that one is a file: Phosphor's filled info icon, `misc/info.svg`, two lines high, in `--color-red-vivid` (orange at first; Johan changed it on 2026-11-23).

Raw source: `src/_raw/dev-notes/How the icon set was chosen.md`; the mega-menu and search flash: `src/_raw/dev-notes/How the menu icons flashed white on mouse-out.md`
