---
description: "Who a recording is credited to depends on the genre: one artist for most music, composer, work and performers for classical. What schema.org and Apple's two music sites carry, and how jedee's jams store it."
date: 2026-11-28
updated: 2026-12-14
---

Most recorded music is credited to its **artist**: the person or band who made and performs it. A split release or a collaboration names two or more; a guest is usually written into the track title as "feat.", which is how streaming services print it. Jazz names a leader and leaves the rest of the band to the liner notes. A film score has a composer.

Classical music splits the credit three ways. The **composer** wrote the work, often centuries before the recording. The **work** is the piece itself ("Symphony No. 9 in D Minor, WAB 109"), usually in several movements, each a track. The **performers** (an orchestra and its conductor, a soloist, a choir) made this particular recording. Listeners choose between recordings of the same work, so the conductor and orchestra matter as much as the composer, and a recital album turns the usual order around: one performer, many composers and works. MusicBrainz's [classical style guide](https://musicbrainz.org/doc/Style/Classical) is the standard reference for crediting it.

## What the pages carry

[schema.org](https://schema.org/) models the split directly. A `MusicAlbum` has `byArtist`; each `MusicRecording` (a track) can point at the piece it records with [`recordingOf`](https://schema.org/recordingOf), a [`MusicComposition`](https://schema.org/MusicComposition) that carries a separate `name` and `composer`. `byArtist` is a plain list of performers. It has no way to say which of them conducted.

Apple runs two public sites over the same catalogue, and their JSON-LD differs:

| | music.apple.com | classical.music.apple.com |
|---|---|---|
| Performers (`byArtist`) | all, no roles | all, no roles |
| Composer, per track | no | yes, through `recordingOf` |
| Work, per track | only inside the track title, "Work: Movement" | yes, and the track title is the movement alone |
| Genre | yes, in the storefront's language (the Swedish store says "Klassiskt", "Musik") | no |
| Release date | yes | no; the year is only in the page markup |
| Roles (Composer, Conductor, Orchestra, Violin) | no | only in the visible "on this album" list |

Both are ordinary public pages: everything above loads without signing in or subscribing. A subscription is only needed to play full tracks.

## In jedee

Jams store credits as flat front-matter fields. Every one takes a single name or a list, and names are `[[wikilinked]]` so they join the Obsidian graph; `unwikilink` strips the brackets for the page.

| Field | Holds | Which jams |
|---|---|---|
| `artist` | the performers | all |
| `composer` | who wrote the music | classical, film scores |
| `work` | the pieces, not wikilinked | classical |
| `arranger` | who arranged the work, when the recording plays an arrangement far from the original | arrangements |
| `conductor` | who conducted | orchestral |

```yaml
composer:
  - "[[Anton Bruckner]]"
work:
  - "Symphony No. 9 in D Minor, WAB 109"
conductor:
  - "[[Paavo Järvi]]"
artist:
  - "[[Tonhalle-Orchester Zürich]]"
```

**Separate fields, not one list of names with roles.** A list of `{name, role}` objects would model the credits more faithfully, but the Web Clipper cannot write nested objects and Obsidian's properties panel cannot edit them; [[The authoring tool decides the data model]] is the general rule. Five flat fields cover what this site needs.

**Where the fields show:**

- **The details list** on a jam page shows for every jam since 2026-12-07, beside the square cover at the end of the post, in the order films and books use: who made it (Composer, Work, Arranger, Conductor, then Performer or Artist), the album, the place and station for a set or broadcast, the date, a favorite track, then a "View on …" button for the source (none when the source is the YouTube video already embedded in the post; "Listen on …" for a radio jam) and an "Other services" button for the song.link page. Classical names keep the Performer label; other jams say Artist. Works go one per line, because work names carry commas ("Ayres for the Violin, Book 1") and a comma-joined list of them cannot be read. The values sit on the grid's fourth column, which every English label fits inside (Arrangement did not, so it became Arranger).
- **The breadcrumb** reads "*by*" and the artist; several artists read "A, B *and* C". A live show or DJ set turns it round, "Four Tet *at* Way Out West"; see [[Breadcrumb]] and the next section.
- **A classical jam** since 2026-12-08: "*by*" names whoever wrote the music. With one composer the title is the work ("Symphony No. 9"), the breadcrumb and archive tile read "Symphony No. 9 *by* Anton Bruckner", and the subtitle names the players: "Tonhalle-Orchester Zürich | Paavo Järvi" (the arranger was dropped from it on 2026-12-10; the details still list one). A recital of several composers is credited to its performer, "Solo *by* Isabelle Faust". The rule is the computed `maker` in `jams.11tydata.js`, which the cover grids read as their by line.
- **The fallback description**, for a jam without a `description:`, leads with the composer: "Anton Bruckner — Tonhalle-Orchester Zürich, Paavo Järvi (2024)". **The social card's** line under the title is composer · conductor. An album with three or more composers leads with the performers instead in both places, since six names will not fit the card's one line. See [[Open Graph images]].
- **Search** matches all five fields (`search.fields.jam` in `settings.yaml`).
- **The genre script** searches MusicBrainz by the first artist only.

The 120 older jams store `artist` as a plain string. The code reads both forms, so they were left alone.

## Sets, live shows and radio

A DJ set or a concert has no album: what names it is the event. Such a jam sets `kind:` (`live`, `dj-set` or `radio`; every other jam is worked out as an album when its title is its album's name, otherwise a track, as `jamKind` in `jams.11tydata.js`). The title is the event ("Way Out West"), the performer stays in `artist`, and `place`, `region` and `eventDate` say where and when, the same `place` and `region` that field recordings use; `placeUrl` links the venue's name in the details list ("[Fasching](https://www.fasching.se/), Stockholm"), the town staying plain. A radio jam names its `station`.

```yaml
title: Way Out West
kind: dj-set
artist: "[[Four Tet]]"
place: Slottsskogen
region: Gothenburg
eventDate: 2026-08-14
```

The page then reads "Four Tet *at* Way Out West" in the breadcrumb, and the heading gets a subtitle, "Four Tet | DJ set in Gothenburg | 14 Aug 2026", which a front-matter `subtitle:` overrides. Every jam's subtitle starts with the artist, names joined "A, B and C"; a set or show follows with its kind and town (`region`, or `place` when there is no region), and its day in the short date format, the "and" and the "in" in plain type, unlike the italic connector words of the breadcrumb; the venue stays in the details list. Until 2026-12-10 a set's subtitle started with "DJ set" or "Live", and until 2026-12-14 it named the venue in place of the kind. A radio jam still shows its place. The separator is a vertical line in its own span, `.subtitle-separator` in `post.css`, in `--color-separator`, fainter than the breadcrumb chevron: the rule color in light mode, halfway to `--color-line-strong` in dark, where the rule color alone vanishes. A jam with no kind has nothing after the artist, and until 2026-12-14 its subtitle still ended in a separator: `jam.njk` marks the place part `| safe` before `| select` drops the empty parts, and Nunjucks's `safe` wraps even an empty string in an object that counts as filled in. The template now tests the trimmed text first, `(performedText | safe) if performedText else ""`. A set with no `eventDate` is dated by its `year`, labelled Performed rather than Released. Because many sets share an event name, the file name carries the artist and year (`Four Tet at Way Out West 2026.md`, so the address is unique) while the title stays short. When the title is not the event ("Make Mats-Morgan Great Again"), `eventName: Fasching` names it for the breadcrumb, "Mats/Morgan *at* Fasching". ⚠ The field is `eventName`, not `event`: the event post type already uses `event:` for an object with a start date.

### The clipper templates

`apple-music-classical-clipper.json` triggers on `https://classical.music.apple.com/` and reads the per-track composer and work, deduplicated with the `unique` filter so a five-movement symphony lists its composer once:

```json
{"name": "composer", "value": "{{schema:@MusicAlbum:track[*].recordingOf.composer.name|unique|wikilink}}", "type": "multitext"},
{"name": "work",     "value": "{{schema:@MusicAlbum:track[*].recordingOf.name|unique}}", "type": "multitext"},
{"name": "artist",   "value": "{{schema:@MusicAlbum:byArtist[*].name|wikilink}}", "type": "multitext"},
{"name": "year",     "value": "{{selector:[data-testid=\"container-detail-header-year\"]}}", "type": "number"},
{"name": "cover",    "value": "{{schema:@MusicAlbum:image|replace:\"486x486bb.webp\":\"1200x630bb.jpg\"}}", "type": "text"}
```

Genre is fixed to `[[classical]]`, since the page has none. The conductor arrives among the performers, because the roles exist only in the visible list, and is moved to `conductor` by hand. The body lists the movements as "Work: Movement". The paths were checked against the page data of two albums (a symphony and a six-composer recital); the template had not yet run through the clipper itself when this page was written.

The Apple Music and Bandcamp templates write `artist` as a list too, all performers rather than the first. Bandcamp gives a split release as one string ("Kiasmos & Rival Consoles"), and nothing can safely split it automatically ("Simon & Garfunkel" is one act), so such a post is split by hand. Making `artist` a list does not break a name with a comma in it; [[Web Clipper templates]] explains why.

Raw source: src/_raw/dev-notes/How music credits work.md
