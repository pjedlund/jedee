---
description: "Searching a static site without a server or a search library: a JSON index written at build time, fetched once and filtered in the browser."
date: 2026-09-02
updated: 2026-12-14
---

A static site has no server to ask, so search has to happen somewhere else. Three places are available, and the choice is mostly about how many entries there are.

**A hosted service** (Algolia, [Pagefind's](https://pagefind.app/) cloud tier, a site-search widget) crawls the site and answers queries over the network. It scales to any size and costs a dependency on someone else's uptime, plus a privacy question — every query a visitor types leaves the page.

**A search library over a prebuilt index** ([lunr](https://lunrjs.com/), [Fuse.js](https://fusejs.io/), Pagefind) puts stemming, fuzzy matching and ranking in the browser. Pagefind additionally shards its index so a large site only downloads the fragments a query touches — the right answer somewhere in the thousands of pages.

**A plain JSON file and `Array.filter`** is the third, and for a few hundred entries it is not a compromise. A substring scan over a few hundred strings completes in well under a millisecond; the library would cost more bytes than the index it searches. The work is entirely in deciding what goes into the index.

The build-time-index technique for Eleventy is written up in Ariel Salminen's [Building Search Index with Eleventy](https://arielsalminen.com/2025/building-search-index-with-eleventy/) (2025). Her version assembles the JSON through a Nunjucks template piping a collection into a custom filter, and much of the code is regex stripping characters — quotes, backslashes, pipes, newlines — that would otherwise break the JSON being interpolated as a string. That is a symptom of the template, not of the problem: write the index as a JavaScript template instead and `JSON.stringify` escapes all of it correctly by construction.

## Getting the body text out of a page

The hard part is not the search, it is reaching a page's prose while the collection is being built.

`templateContent` is the rendered output, and it is not available at collection time — reading it throws *"Tried to use templateContent too early"*. That error is what pushes most implementations into defining a separate collection just for the index, so the body has been rendered by the time the index template runs.

Eleventy sets **`page.rawInput`** on every template ([`src/Template.js`](https://github.com/11ty/eleventy)), and it is populated on collection items. It is the page's raw source with the front matter already removed:

```js
const body = item.data.page?.rawInput ?? '';
```

No premature-use error, no separate collection, and no HTML to strip out afterwards. The cost is the mirror image: `rawInput` is the source *before* rendering, so everything the template layer would have resolved or removed is still sitting in it — template expressions, HTML comments, shortcode calls. Whatever the site's authors write has to be stripped by hand.

## In jedee

One dial in `src/_data/settings.yaml` switches the whole feature:

```yaml
search:
  enabled: true
  types: [article, note, reading, watching, jam, photo, recipe, event, audio, video, activity, searchable]
  only:
    activity:
      activityType: orienteering
  fields:
    jam: [artist, album, genre, favoriteTrack, similar, eventName, place]
    watching: [director, cast, genre, year, plot]
```

`enabled: false` does three things at once and only one of them is written anywhere: the index template's `permalink` returns `false` so no `/search.json` is emitted; one `{% if %}` in `partials/header.njk` skips the partial; and because the partial is what pulls in its CSS and JS through `{% css "local" %}` and `{% js "defer" %}`, skipping it is what actually stops both from shipping. That last point is why the panel is a plain Nunjucks partial rather than a WebC component — the same reason [[The main menu]] is one.

`types` is a curated list, not every collection. The response types (likes, replies, reposts, RSVPs, bookmarks) stay out because they would drown prose results. The keys are **collection keys, and they are singular** — `article`, not `articles`; the plurals are archive URLs and produce an empty index with a green build. See [[Anatomy of a post type]].

Activities are the one type where the whole collection is the wrong unit, so `only` narrows them by a front-matter key: 113 of 180 are orienteering, with real event and forest names worth looking up months later, while the rest carry Strava's defaults including 24 posts called "Morning Run". `only` is deliberately a general key/value match rather than an orienteering flag — it is the same few lines either way, and it keeps the answer to "what is searchable?" inside the dial.

`fields` (shortened above; the file has one list per type) adds a type's front-matter values to `keywords`, because several types keep their most searched words outside the body: a jam's artist, a book's author and translator, a film's director and cast, a film's plot, a photo's film stock, an event's venue, a recording's gear, a live jam's venue and event, an orienteering race's club, region and map. A dotted path reaches into an object (`photo.caption`, `event.location`), and lists and wikilinks are flattened like the body. ⚠ Until 2026-11-26 none of these were indexed: *Kapten Röd* found nothing, because the artist lives only in `artist: "[[Kapten Röd]]"`. A new post type with new fields needs its list here too.

Standalone prose pages are not in any post collection, so they opt in with `tags: ["searchable"]`, which gives a real `collections.searchable` the index can list beside the post types. `searchable` has to join `SYSTEM_TAGS` in `src/_config/collections.js` in the same edit — every other tag on this site is a public page, and without that one word `/tags/searchable/` quietly appears in the tag index.

### The index

`src/search.json.11ty.js` is a thin wrapper; all the logic is in `src/_config/search-index.js` as pure functions, so it is unit-testable without Eleventy. Two wrinkles in the template are worth knowing:

```js
permalink: data => (data.settings.search.enabled ? '/search.json' : false),
eleventyImport: {collections: search.types}
```

`permalink` as a function receives the **data object**, so it is `data.settings`, not a bare `settings`. And `eleventyImport.collections` is resolved *before* the data cascade runs, so the type list cannot come from `data` — the template reads `settings.yaml` off disk at module load, the same way `eleventy.config.js` already does for the wiki dial.

Each entry carries `url`, `title`, `type`, `date`, a ~140-character `text` excerpt, and a `keywords` string holding title, description, tags, the type's `fields` and the whole body. Only `keywords` is matched against; the rest is for rendering.

`keywords` and `terms` are lowercased and have their accents removed (`fold()`: `normalize('NFD')`, then drop `\p{Diacritic}`), and `search.js` folds the query the same way, so *agren* and *ågren* both find Ågren. Before 2026-12-14 the letters had to be typed exactly, which on a site full of Swedish names meant a keyboard without å, ä and ö found nothing.

The type's name is in every post too. `search.json.11ty.js` passes `navigation.postTypes` to the builder, which adds the collection key and the menu label (`jam Jams`, `watching Watching`) to each post's `keywords` and `terms`, and adds one entry per archive page (*Jams*, `/jams/`), dated a millisecond after its newest post so it leads. Before 2026-11-29 *jam* found only *Jamie* in a title and pages mentioning jams in passing, because no post names its type.

A page can add words it never says itself with a `searchTerms:` front matter field, a string or a list. It joins `keywords`, and is copied to a short `terms` field that ranks with the title, so it is never shown. The wiki uses it for acronyms: *Progressive web apps* carries `PWA`, *Accessibility* carries `a11y WCAG ARIA`, *Eleventy* carries `11ty`. In `keywords` alone it would not be enough: results rank title matches first and the rest newest first, and on 2026-11-13 *pwa* put the September PWA page below seventy newer pages that mention PWA, or *upward*, in passing.

### What `rawInput` still contains

Both of these shipped into the index before being caught, and both are the general trap above in concrete form:

```js
.replace(/<!--[\s\S]*?-->/g, ' ')      // authoring TODOs made /about/ findable by searching "todo"
.replace(/\{[{%][\s\S]*?[}%]\}/g, ' ') // /imprint/ indexed "{{ personal.address }}" verbatim
```

The rest of the strip is ordinary markdown: fenced code and images before links, or their inner brackets are eaten as link syntax first; `[[wikilinks]]` reduced to their label ([[Wikilinks]]); heading markers and emphasis to spaces; whitespace collapsed. The excerpt cuts at the last word boundary rather than mid-word.

### The panel

`partials/search.njk` sits in the header between the MENU trigger and the theme toggle, inside `<is-land on:idle>` — a control that cannot work never appears, and there is no no-JS fallback by design, exactly like [[The theme toggle]]. The input is a `role="combobox"` over a `role="listbox"`, so ↑↓ move the highlight through results via `aria-activedescendant` without focus ever leaving the field. <kbd>Esc</kbd> closes and returns focus to the magnifier; a click outside closes. `data-tooltip="Search"` on the magnifier reuses the block described in [[Tooltips]], suppressed while the panel is open so it cannot sit on top of it.

Result rows are built client-side, so their per-type icons cannot be rendered per result. The partial emits one `<template data-search-icon="<type>">` per searchable type and the script clones the matching one.

Close to half the index has no body at all — 153 of 342 entries counted on 2026-09-20, mostly jams (82) and orienteering activities (63), which carry a title and front matter and nothing else. Until 2026-12-14 those rows showed an icon and a title only. Now `text` falls back when the body is empty: the hand-written `description`, then the `autoDescription` that jams, films and books compute for their share cards (`og-card.js` — a jam's artist, year and genre, a film's plot, a book's author), then for an activity its organiser, map, region and race distance, or for a club training with only numbers its type and distance (*Training · 6.18 km*). The line also shows why a post matched: *Monica* finds *Waltz for Debby* by its artist, and the row now says so. A live, DJ-set or radio jam leads its line with the same words as its breadcrumb, *Four Tet at Way Out West* or *Title on BBC*, before the excerpt, because those titles name only the event; `eventLine()` repeats the rules of `breadcrumb-leaf.njk` and reads its connecting words from `words`, so a change to one needs the other. The archive entries show their breadcrumb tagline (`settings.taglines`), or the archive page's `description` for a type with none. The row still omits the excerpt element when `text` is empty rather than leave a gap.

<figure class="popout" data-wiki-mockup>
  <img eleventy:formats="webp,png" src="/assets/images/wiki/site-search-panel.png" alt="A browser window with the search panel open under the header. The field holds the word night; below it seven results, each with a small type icon and a bold title. The first two, both orienteering activities, carry one short line naming the clubs, the region and the race length; the five below them — three wiki pages, a recipe and a jam — each carry two lines of gray excerpt text." width="1284" height="810">
  <figcaption>The panel open on seven real hits for <code>night</code>, at a 1280px window. The two activities have no body, so their line is built from the clubs, region and race length.</figcaption>
</figure>

The include in `header.njk` is wrapped in an `{% if %}`, and the partial calls `{% svg %}`. That is the exact shape that once blanked the entire nav — see [[The interlinker's second render pass]]. It is safe only because `{% svg %}` is synchronous. If the panel ever renders empty with a green build, that is the first thing to check, not a template typo.

### Opening it, and clearing it

Focusing the field on open reads like one line and depends on a second one two files away. `input.focus()` did nothing at all — no error, no rejected promise, `document.activeElement` simply unchanged — because of the panel's transition:

```css
transition: opacity 0.2s ease, transform 0.2s ease, visibility 0.2s linear;
```

⚠ A transitioned `visibility` is still `hidden` on the frame the transition starts, and `focus()` on a hidden element is a silent no-op. `visibility` is in that list for two good reasons — a closed panel's links must not be Tab-focusable, and the panel has to stay visible through its fade out — and both survive flipping it instantly one way and delaying it the other:

```css
.search-panel { transition: opacity 0.2s ease, transform 0.2s ease, visibility 0s linear; }
.search-toggle[aria-expanded='false'] + .search-panel { transition: opacity 0.2s ease, transform 0.2s ease, visibility 0s linear 0.2s; }
```

The bug hid behind its fade: reopening the panel *within* the closing 200ms worked, because `visibility` had not reached `hidden` yet, so only the very first open of a page session failed — the case you stop testing once you are iterating. The reduced-motion branch never had it, having no transition to be mid-way through.

The clear button was the same shape of mistake one property along. It ships with a `hidden` attribute that the script toggles, and it rendered regardless:

```css
.search-clear { display: inline-flex; }   /* an author rule */
.search-clear[hidden] { display: none; }  /* the line that was missing */
```

`[hidden]` is a *UA* rule of `display: none`, and an author rule beats a UA rule at equal specificity — the class does not have to outrank it, only to exist. Here it meant a dead X sat in the field from the moment the panel opened, clearing an already-empty input. The first fix restated `[hidden]` for this one button, as above. Since 2026-11-13 the site's reset does it for every element instead, `[hidden]:not([hidden='until-found']) { display: none !important; }` in `base/reset.css`, so a class that sets `display` can no longer show a hidden element, and the `.search-clear[hidden]` line is gone.

The field is `<input type="text" enterkeyhint="search">`, not `type="search"`. [ARIA in HTML](https://www.w3.org/TR/html-aria/) allows `role="combobox"` on a text input but on a search input only its own `searchbox` role, and the W3C checker (`npm run test:html`) reports the pair as an error. `enterkeyhint` keeps the search key on phone keyboards. A side effect: WebKit no longer draws its cancel button, which was painted at a fixed pixel size and needed a `::-webkit-search-cancel-button { display: none; }` rule to keep it from doubling the styled one, sized in `em`.

### Two panels, one anchor

The search panel and the mega-menu both anchor to the header row (`.repel.ontop`) with `inset-inline-end: 0`, so open together they sit on top of each other. Each trigger's click handler sets the other's `aria-expanded` to `false`.

`search.css` redeclares the panel surface rather than reading the nav's `--megamenu-surface`, because that property is declared on `.mainnav` — which does not exist at all in a production build while the soft-launch dial hides the nav. An inherited custom property that is only sometimes in scope is the failure in [[Undefined custom properties]].

The panel only stays on top while nothing between it and the page makes a new layer. In the Home Screen app on an iPad, taps on results did nothing until 2026-11-27: pull to refresh (`pull-to-refresh.js`) set `data-pull` at the end of every tap at the top of the page, and its `translate` on each child of `body` gave `<main>` a separate layer, later in the page than the header and so painted above the panel, at the moment the tap landed. A tap that never travels more than 10px is now ignored by it ([[Progressive web apps]] has the rest of the installed app).

The panel also had no `font-size` at first, so it inherited the header's ~26px and every `em`-sized icon scaled off that: the magnifier rendered at 34px beside the theme toggle's 21px. The result rows now sit on `--size-step-min-1`, and since 2026-11-09 their icons are `1.35em` of that, the same as the open mega-menu's (`main-nav.css`). The field is laid out like a row — the same inline padding, the same icon box with the smaller magnifier centred in it, the same gap — so the magnifier sits over the type icons and the typed text starts where the titles do.

### Contrast on a lifted panel

The excerpt color cleared 4.5:1 against the panel at `color-mix(… 80%, …)` and then failed at **4.31** on the *highlighted* row, whose 4% tint darkens the ground beneath it. A `color-mix()` is only valid on the surface it was tuned on, and a row that changes background on hover is two surfaces. Shipped 84% in light, 72% in dark — light and dark run out of headroom at different percentages, so one number does not fix both. Since 2026-12-03 the excerpt, the placeholder and the "more results" link take `--color-text-muted` instead, a token tuned to clear 4.5:1 on all four surfaces; the 4% hover tint stays a mix, because it darkens in light and lightens in dark.

Since 2026-11-17 the result titles rest in that excerpt color too, set once on the link as `--search-result-text-color` (rest value `--search-result-text-rest`), and hover, keyboard focus and the arrow-key selection raise title and excerpt to `--color-text`, matching The main menu. At rest the pair measures 5.32:1 in light and 6.42:1 in dark on the panel. The icons rest on `--search-result-text-rest` with a separate 0.2s fade rather than `currentColor`, which flashed bright on mouse-out once the titles started fading ([[Icons]]).

Measure these with an oklab→sRGB conversion, not a regex over `getComputedStyle().color`. Chromium serializes an oklab mix as `oklab(L a b)`, and a parser expecting `rgb()` reads those three floats as channels and reports a confident pass — it scored the failing values above as 1.00 and 2.73 before the conversion went in.

pa11y only ever sees the panel closed, since it does not click ([[The accessibility test]]). The combobox, the listbox and the options exist only in the open state and have to be checked by hand.

Related: [[The main menu]] — the other header disclosure, whose surface, shadow, drop distance and reduced-motion gate this one reuses. [[The activities archive]] — the type the `only` map exists for, and where the 113 orienteering entries come from.

Raw sources: `src/_raw/Building Search Index with Eleventy.md`, `src/_raw/dev-notes/How the search panel opens and clears.md`
