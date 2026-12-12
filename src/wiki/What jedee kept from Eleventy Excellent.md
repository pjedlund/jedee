---
description: "A systematic inventory of what jedee keeps unchanged from Eleventy Excellent and where it has deliberately diverged."
searchTerms: "EE"
date: 2026-07-31
updated: 2026-12-05
---

jedee is a fork of [Eleventy Excellent](https://eleventy-excellent.netlify.app/) by Lene Saile. Every other page in this wiki states EE-stock-versus-jedee where it happens to matter locally; this page states it systematically, so a claim on another page can be checked against one inventory.

The source is Lene's documentation collection, `src/docs/` in a local checkout of the [upstream repo](https://github.com/madrilene/eleventy-excellent) — 22 files, about 3,800 words, read in place and never edited. The checkout sits on tag `4.6.1`; jedee merged **4.6.0** in May 2026, one patch behind. Since then jedee has also merged 4.7.0 (August 2026) and 4.8.0 (15 September 2026); [Taking a new release](#taking-a-new-release) covers what the 4.8.0 merge showed about upgrading a fork.

**The docs are dated 30 March 2026 and are already stale in Lene's repo.** `details.md` describes a `<custom-details>` WebC component at length — and the string `custom-details` appears nowhere in the 4.6.1 source tree except inside that doc file. The component was folded back into a plain `<details>`/`<summary>` partial and the doc was never updated. Treat every claim here as verified against code on **2026-07-31**, not as a transcription of Lene's prose.

## Stock and untouched

These are EE's, unchanged, and this wiki should not describe them as jedee inventions:

- **The config module layout.** `src/_config/` splits into `collections.js`, `events.js`, `filters.js`, `plugins.js`, `shortcodes.js`, each a barrel over a folder of the same name, plus `setup/` and `utils/`. jedee's tree matches EE's file for file, plus one extra module, `search-index.js`. `eleventy.config.js` only registers; the logic lives in the modules.
- **The cascade layer order**, the same in both `global/global.css` apart from three things: jedee calls the utilities layer `cubeUtilities` (see [[Tailwind]]), its fonts arrive from the active theme, and a last `theme` layer holds the theme's CSS. The `blocks` layer has no `@import` in jedee: each block arrives through a page's local CSS and wraps itself in `@layer blocks`. See [[Eleventy]].

  ```css
  @import 'tailwindcss/base' layer(tailwindBase);
  @import 'base/reset.css' layer(reset);
  @import 'theme-fonts' layer(fonts);
  @import 'tailwindcss/components' layer(tailwindComponents);
  @import 'base/variables.css' layer(variables);
  @import 'base/global-styles.css' layer(global);
  @import 'compositions/*.css' layer(compositions);
  @import 'utilities/*.css' layer(cubeUtilities);
  @import 'tailwindcss/utilities' layer(tailwindUtilities);
  @import 'theme' layer(theme);
  ```

  Including the consequence Lene spells out in `css.md`: the "local" bundle uses no layers, so a per-page stylesheet outranks the whole global bundle regardless of selector specificity. jedee's moved block files are the exception: they wrap themselves in `@layer blocks` so they keep their old place.
- **Two CSS streams, not three.** `css.md` documents a third destination, `src/assets/css/components/`, for stylesheets a WebC component references from the output folder — and `_config/events/build-css.js` does glob it, identically in both repos. But the folder exists in **neither** checkout: not in jedee, and not in vanilla 4.6.1 either. It is a wired-up route with nothing routed through it, on both sides.
- **Tailwind as a token pipeline, not a utility framework.** No utility classes in the markup on either side.
- **The two JS bundles** (`js-inline.njk`, `js-defer.njk`) and the two source folders behind them — `scripts/components/` ships to the output folder for custom elements to load directly, `scripts/bundle/` ships to `_includes/scripts/` for the `{% js %}` shortcode.
- **The three image routes** (HTML Transform, markdown syntax, `{% image %}` / `{% imageKeys %}`) — see [[Self-hosting remote images at build time]] for the one place jedee leans on a route Lene documents but does not use much.
- **OG image generation, favicon generation, the pa11y config generator, the `_redirects` template** — all four still the stock pipelines. See [[The accessibility test]] for what jedee changed in how pa11y is *run*.
- **`<custom-card>`, `<custom-masonry>`, `<custom-youtube>`, `<custom-peertube>`, `<custom-svg>`** — the five WebC components EE 4.6.1 actually ships, all still present. (The folder holds seven `.webc` files; `custom-youtube-link.webc` and `custom-peertube-link.webc` are the no-JS fallback partners of the two embeds, not components by themselves. Counts on this page exclude them on both sides.)
- **Smooth scrolling for in-page links**, `html:focus-within { scroll-behavior: smooth }` in `base/reset.css`, switched off under reduced motion — see [[Smooth scrolling]].

## Extended

Table: What jedee extended from the stock starter
| Area | EE stock | jedee |
|---|---|---|
| Post types | two (`articles`, `notes`), typed through `tags` | sixteen, typed through `category` with `tags` reserved for the public vocabulary — see [[Anatomy of a post type]] |
| Design tokens | nine files in `src/_data/designTokens/`, two-step `colorsBase.json` → `colors.json` via `npm run colors` | the same two-step color pipeline, plus `semanticColors.json` and `typography.json` — eighteen files in the theme's `tokens/` folder, with Utopia fluid scales, a Penpot export (`npm run penpot:tokens`) and a generated `DESIGN.md` |
| Fonts | two families (Red Hat Display, Atkinson Hyperlegible) | three, all Adobe Source: Source Sans, Source Serif, Source Code Pro (EE's two and Figtree were dropped on 2026-11-08) |
| WebC components | five | eight — adds `photo-lightbox.webc` ([[The PhotoSwipe lightbox]]), `place-map.webc` and `sortable-table.webc` |
| Header chrome | `navigation.drawerNav` and `navigation.subMenu` booleans in `meta.js` | neither key exists; replaced by `breadcrumb` and `hideNav`, and one `nav-menu.js` in place of EE's `nav-drawer.js` + `nav-sub.js` |
| Wikilinks | not shipped at all | `@photogabble/eleventy-plugin-interlinker` — see [[Wikilinks]] |
| Per-page CSS | ten files in `css/local/` | thirty-four on 2026-10-27 |
| npm scripts | adds `screenshots` | drops `screenshots`; adds, among others, `design:md`, `penpot:tokens`, `figcraft:tokens`, `fallback-font-style`, `test:unit`, `mockups`, `flags` |

**The interlinker is the consequential addition.** Vanilla EE does not ship it, which is exactly what made a vanilla checkout the decisive control when jedee's navigation rendered blank — see [[The interlinker's second render pass]]. Any oddity that only reproduces here and not upstream should be tested against that checkout before anything else.

The design-token divergence is narrower than it looks from the file count: jedee kept Lene's `colorsBase.json` → `colors.json` generation step and her `npm run colors` script verbatim, and added a semantic layer and composite typography tokens on top. It did not replace the pipeline.

## Deleted

`what-delete.md` is Lene's list of what a fork can safely remove, which makes it a fair measure of how much of the starter jedee actually kept. Against that list:

Table: Lene Saile's list of removable files, against jedee
| Lene's item | jedee |
|---|---|
| `src/_data/github.js` | deleted |
| `src/_data/builtwith.json` | deleted |
| the `src/docs/` directory | deleted |
| `src/assets/images/screenshots` | deleted |
| all files in `src/posts` | replaced wholesale |
| all pages in `src/pages` | replaced wholesale |
| `blocks/code.css` ([[Syntax highlighting]]) | kept, now `local/code.css` |
| `src/assets/images/blog`, `gallery`, `template` | kept |

So jedee removed almost exactly the set Lene marks as optional, and nothing beyond it. The starter's structure survived the fork intact.

## ⚠ Left behind by those deletions

One piece of EE machinery is still in the tree with nothing referencing it, the residue of a deletion, not a decision:

- **`scripts/bundle/dialog.js`** — the script half of EE's `<dialog>`-based lightbox, superseded by PhotoSwipe. Its partial, `partials/gallery.njk`, was deleted on 2026-10-17; nothing loads the script.

It is a few kilobytes of source that compiles but ships to no page — the JS equivalent of the orphan `local/*.css` problem. Nothing is broken; the note exists so the next reader doesn't take its presence as evidence the feature is in use.

`scripts/components/custom-easteregg.js` was another until 2026-09-11, when the easter egg was switched on in `settings.yaml` (`easteregg: true`). `base.njk` gates it behind `{% if meta.easteregg %}` (stock EE behavior), so it now loads on every page. Since 2026-09-15 it carries `canvas-confetti` inside it, as in EE 4.8, instead of fetching it from esm.run when the keyword is typed: 12 KB (4.9 KB compressed) on every page, where it was 1.9 KB.

## Taking a new release

jedee takes an EE release as a git merge of upstream's `main` into a branch, following Lene's procedure. [[Themes and starters]] makes the case for this over a theme system: a merge conflict names the file and shows both versions, where a stale override says nothing. The 4.8.0 merge on 2026-09-15 showed where that stops being true.

### What a merge brings in

**Files upstream adds merge in without a conflict.** A file that is new upstream and absent from the fork is simply added; git has nothing to compare it with. 4.8.0 added six. One of them, `src/common/llms.11tydata.js`, is a directory data file that sets the permalink of `src/common/llms.njk` through `eleventyComputed`:

```js
export default {
  eleventyComputed: {
    permalink(data) {
      return data.meta.robots.generateLlmsTxt ? '/llms.txt' : false;
    }
  }
};
```

jedee already had its `llms.njk`, sectioned by post type and fed from `settings.yaml`. Computed data outranks front matter, so this file would have taken over the address of jedee's page, and it reads `meta.robots`, a key jedee's `meta.js` doesn't have. Nothing in the merge output flagged it. The check that does is reading the `A ` lines in `git status` before committing. That time they also held a speculation-rules include, a view-transitions stylesheet (jedee has one, gated on reduced motion), an `escapeHtml` filter that only upstream's new `svg.js` calls, a demo GIF and a doc page. All six were removed. The speculation-rules include came back the same day on a separate branch, with jedee's exclusions added ([[Prefetching]]): removing an added file in the merge doesn't rule it out, it moves the decision to a separate commit.

**A file upstream changes back looks like any other conflict.** Keeping jedee's side is usually right, but the conflict looks the same whether upstream fixed a bug or undid something jedee changed on purpose. In 4.8.0, EE's `svg.js` became `async` again; jedee keeps it synchronous, because an async shortcode inside a conditional include renders empty under the interlinker (The interlinker's second render pass). The same merge showed the opposite case in `theme-toggle.js`: upstream fixed swapped dark and light `theme-color` values that jedee's reworked single-button toggle still carried, so that fix was merged in by hand rather than dropped with the rest of upstream's file.

**Orphans keep taking upstream's changes.** The details partial and script (the disclosure UI for EE's `/get-started/` docs) were both rewritten by the 4.8.0 merge with nothing on the site to show for it, which is why they were deleted on 2026-09-28 along with `local/details.css` and `meta.details`. Expect the next upstream merge to offer them back; decline.

### Point releases and hidden dependencies

**Check for a newer point release before resolving anything.** The 4.9.0 merge on 2026-10-18 stopped at 26 conflicts, most from 4.9.0 splitting `scripts/bundle/` into `inline/` and `defer/`. 4.9.1, released two days later, put the scripts back in `bundle/` and kept only the part that mattered (is-land as a separate module file), so merging 4.9.1 instead left 12 conflicts and no folder moves. `git fetch upstream --tags` and a look at the newest tag cost nothing.

**A file that merges cleanly can still depend on something you didn't take.** 4.9.1 rewrote `custom-svg.webc` from `require()` to `import`, and it merged in silently. That syntax only works with the WebC 0.12 beta, which jedee left at 0.11.2, so the file went back to jedee's version, along with the YouTube and PeerTube components, whose `export` in `webc:setup` has the same need. When a dependency stays behind, search the merged files for whatever new syntax that dependency introduced.

### Dependency updates

**A dependency update can change the output without an error.** EE 4.10 moved to markdown-it 15, which brings linkify-it 6, and linkify-it 6 switched `fuzzyLink` off by default. Bare addresses such as `schema.org` or `Klimat.app` in running text stopped becoming links. The build passed, no warning appeared, and every page looked normal. What caught it was building main first, building the merge, and comparing every HTML page after removing the differences already expected (the new CSS rule, the Eleventy version in the generator tag). One line in `src/_config/plugins/markdown.js`, `md.linkify.set({fuzzyLink: true})`, brought the links back. The same comparison then showed the remaining 20 differing pages were only image attributes in a new order.

**A dependency update can change what reaches a third party.** lite-youtube-embed 0.4 loads the YouTube iframe on iPhone and iPad Safari as soon as the embed is set up, before the reader taps play, so the page talks to YouTube unasked. That goes against how [[The YouTube embed]] is meant to work, so jedee holds the package at 0.3.x while EE moves on. Nothing in the version number says this; reading the diff of the package's script in `dist/assets/components/` did.

### When upstream rewrites its history

The ordinary merge also depends on the fork still sharing history with upstream. Between 4.6.0 and 4.7.0 upstream rewrote its history (same file trees, new commits), so 4.7.0 was applied as a diff by hand and recorded with `git merge -s ours`, which gave 4.8.0 a normal merge base again.

Source: `src/docs/` in a local checkout of Eleventy Excellent at tag `4.6.1` (docs dated 2026-03-30), every claim checked against both checkouts on 2026-07-31.

Raw source: the 4.9.1 merge itself (commit `609987d`, 2026-10-18); src/_raw/dev-notes/How the Eleventy Excellent 4.10 upgrade went.md (2026-11-30); src/_raw/dev-notes/How the Eleventy Excellent 4.8 upgrade went.md (the "Taking a new release" section and the easter egg update, 2026-09-15); src/_raw/dev-notes/How hover prefetching was added.md (the speculation rules and the bundled confetti, 2026-09-15)
