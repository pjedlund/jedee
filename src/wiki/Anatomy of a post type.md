---
description: "The nine places a new post type must be wired in before it works, and where the sixteen types legitimately diverge."
date: 2026-07-31
updated: 2026-10-31
---

jedee has **sixteen** post types. Adding one is not a design problem but a wiring problem: there are nine places a type has to appear before it works, and fifteen of the sixteen fill them the same way. This page is the checklist and the places types legitimately diverge.

The sixteen: article, note, reading, watching, jam, photo, recipe, event, bookmark, reply, repost, like, rsvp, audio, video, activity. A site may build only some of them: `settings.postTypes` lists the ones to build, a missing list builds all sixteen, and `[]` builds none. A type left out has its posts, archive page and feeds ignored, so it has no menu link either (see [[Eleventy]]). Fifteen have a written spec in `_local/project_docs/`; **activities has none** — it arrived through a different route (see [[The activities archive]]) and is the type most likely to be the exception below.

## The four-key folder data file

Every type is a folder under `src/posts/` with a data file of the same name, and every one of the sixteen carries these four keys:

```json
{
  "layout": "note",
  "tags": "posts",
  "category": "note",
  "permalink": "/notes/{{ page.fileSlug | slugify }}/index.html"
}
```

**`category` is the type; `tags` is the user's vocabulary.** This split is the load-bearing decision of the whole system. Eleventy's natural instinct is to put the type in `tags` — but `tags` also drives the public `/tags/` index, so a type name in there would publish a `/tags/note/` page nobody asked for. Instead the type lives in `category`, and `tags: "posts"` puts every post into one firehose collection. `collections.js` keeps a `SYSTEM_TAGS` list (`posts`, `docs`, `all`, `searchable`) that `tagList` filters out, so the tag index only ever shows words Johan chose.

This is a **jedee divergence** — Eleventy Excellent ships two types (`articles`, `notes`) and tags them directly.

**Six types are configured in JavaScript, not JSON.** Ten types have a `<type>.json`; photos, jams, reading, watching, recipes and videos have a `<type>.11tydata.js`, an ES module carrying the same four keys plus computed ones. Photo's was the first, with a fifth key:

```js
eleventyComputed: {
  photoExif: async data => (data.photo && data.photo.src ? await extractPhotoExif(data.photo.src) : null)
}
```

It was ported from `photos.json` so EXIF could be read from the file at build time — and `photoExif` is a **top-level** key rather than nested under `photo`, because a computed key that reads its parent is a self-reference in the data cascade. Worth knowing before writing a script that globs `src/posts/*/*.json` expecting sixteen hits: it finds ten. Jams, reading and watching followed photo into JavaScript on 2026-08-29 and 2026-09-09, for lightbox covers and Open Graph cards, and recipes and videos on 2026-10-11, so their Open Graph cards could use their artwork.

## Registration: one array, explicit aliases

`src/_config/collections.js` exports the type list and a factory:

```js
export const byCategory = cat => collection =>
  collection.getFilteredByGlob('./src/posts/**/*.md')
    .filter(item => item.data.category === cat)
    .reverse();

export const POST_TYPES = ['article', 'note', 'reading', /* … */ 'activity'];
```

`eleventy.config.js` loops it: `POST_TYPES.forEach(type => eleventyConfig.addCollection(type, byCategory(type)))`. All sixteen collections are registered whatever the setting; `enabledPostTypes(settings)` and `POST_TYPE_DIRS`, defined in `src/_config/collections.js` and used by `eleventy.config.js`, decide which types' posts, archive pages and feeds Eleventy ignores, and a name in `postTypes` that is not a post type stops the build.

**The layout aliases are not looped, and must not be.** `article` is in `POST_TYPES` but there is no `article.njk` — articles use `post.njk`, EE's stock layout name. A generic `addLayoutAlias(t, t + '.njk')` loop would emit a bogus alias for it. All nineteen aliases are written out one per line instead (in `eleventy.config.js` — the sixteen types minus `article`, plus `base`, `page`, `post` and `tags`). The comment in `collections.js` says so; it is the single most repeated warning across the fifteen specs.

## One archive template, fifteen wrappers

`src/_includes/partials/archive-listing.njk` is the whole archive page — a visually hidden heading and the masonry of cards, every post on one page. The visible title sits in the breadcrumb instead, followed by the type's tagline from `settings.yaml` → `taglines`, picked by the page's `archiveType` front matter. The page keeps a `pagination:` block of size 100000 only because pagination over an empty collection builds no page, so a type with no published posts gets no archive page at all (and no feed), and there is no empty state. A type's archive page in `src/pages/` is frontmatter plus a few lines:

```njk
{% set cardPartial = "card-note.njk" %}
{% set masonryLayout = "33-33-33" %}

{% include "partials/archive-listing.njk" %}
```

Jams, Reading and Watching set `archiveBody` instead of a card partial: `partials/cover-grid.njk`, a grid of covers only (square for albums, 2:3 for books and films).

**Events is the one type that doesn't use it.** `events.njk` partitions the collection into Upcoming and Past with the `filterUpcoming`/`filterPast` date filters, which a single list can't express, so it hand-rolls two `<custom-masonry>` sections. The cost is a copy of the header markup that now has to be kept in step by hand.

⚠ Note what `archive-listing.njk` loops with: `{% asyncEach item in pagination.items %}`, not `{% for %}`. Seven of the card partials call the async `{% image %}` shortcode, and an async shortcode reached through an `{% include %}` inside a plain `{% for %}` is exactly the shape the interlinker silently blanks — see [[The interlinker's second render pass]]. `events.njk` gets away with a plain `{% for %}` only because `card-event.njk` has no image shortcode in it: it fills the card's image slot with a date badge.

## The other five slots

- **Layout** — `src/_layouts/<type>.njk`. All sixteen exist. All sixteen open with `<article class="wrapper flow prose h-entry">`; see [[Microformats]].
- **Card** — `src/_includes/partials/card-<type>.njk`. Ten types have one each; the five response types share one, and activities have none — see [[The title-less post types]].
- **Feed** — fourteen types have one; two deliberately don't (reposts, events). See [[Per-type feeds]].
- **Navigation** — one entry in `src/_data/navigation.js` with a Phosphor icon ([[Icons]]) and the collection key for the count. All sixteen are listed. Jam is asymmetric: URL `/jams/`, collection key `jam`.
- **Schema** — a `schema:` line in the layout's front matter. See [[One JSON-LD envelope for sixteen types]].

Source: the fifteen per-type specs in `_local/project_docs/`, checked against live code 2026-07-31.
