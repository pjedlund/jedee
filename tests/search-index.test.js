// Unit tests for the search index builder (src/_config/search-index.js): the strip must survive wikilinks, fenced code and image refs, the excerpt must cope with posts that have no body, and `only` must narrow activities to orienteering. Run: node --test tests/search-index.test.js

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { stripMarkdown, excerpt, fold, buildIndex } from '../src/_config/search-index.js'

// Minimal stand-in for an Eleventy collection item.
const item = (data, rawInput = '', url = '/x/') => ({
  url,
  date: new Date('2026-01-01'),
  data: { ...data, page: { rawInput } }
})

test('stripMarkdown: keeps link text and drops the URL', () => {
  assert.equal(stripMarkdown('see [the notes](/notes/) here'), 'see the notes here')
})

test('stripMarkdown: drops wikilink brackets but keeps the label', () => {
  assert.equal(stripMarkdown('a [[Blackgaze]] record'), 'a Blackgaze record')
})

test('stripMarkdown: keeps the alias, not the target, in a piped wikilink', () => {
  assert.equal(stripMarkdown('[[post-metal|Post-Metal]] again'), 'Post-Metal again')
})

test('stripMarkdown: removes fenced code blocks entirely', () => {
  assert.equal(stripMarkdown('before\n```js\nconst x = 1\n```\nafter'), 'before after')
})

test('stripMarkdown: removes image references', () => {
  assert.equal(stripMarkdown('look ![a moon](/moon.jpg) there'), 'look there')
})

test('stripMarkdown: removes heading markers but keeps the heading text', () => {
  assert.equal(stripMarkdown('## A Heading\nbody'), 'A Heading body')
})

test('stripMarkdown: removes HTML comments, so authoring TODOs stay unsearchable', () => {
  assert.equal(stripMarkdown('body <!-- TODO: add photos --> more'), 'body more')
})

test('stripMarkdown: collapses runs of whitespace', () => {
  assert.equal(stripMarkdown('a   b\n\n\nc'), 'a b c')
})

test('stripMarkdown: empty input returns an empty string', () => {
  assert.equal(stripMarkdown(''), '')
  assert.equal(stripMarkdown(undefined), '')
})

test('excerpt: cuts to the limit and trims', () => {
  assert.equal(excerpt('abcdef ghij', 7), 'abcdef')
})

test('excerpt: cuts at a word boundary, never mid-word', () => {
  assert.equal(excerpt('the quick brown fox jumps', 14), 'the quick')
})

test('excerpt: text shorter than the limit is returned whole', () => {
  assert.equal(excerpt('short', 140), 'short')
})

test('stripMarkdown: removes Nunjucks expressions, which rawInput still carries', () => {
  assert.equal(stripMarkdown('{{ personal.address }} and {% if x %}y{% endif %}'), 'and y')
})

test('excerpt: a body-less post yields an empty excerpt, not a crash', () => {
  assert.equal(excerpt(''), '')
})

test('buildIndex: an entry carries url, title, type, date, text and keywords', () => {
  const collections = { note: [item({ title: 'A Note', category: 'note' }, 'Body text here.', '/notes/a-note/')] }
  const [entry] = buildIndex(collections, { types: ['note'], only: {} })
  assert.equal(entry.url, '/notes/a-note/')
  assert.equal(entry.title, 'A Note')
  assert.equal(entry.type, 'note')
  assert.equal(entry.date, new Date('2026-01-01').getTime())
  assert.equal(entry.text, 'Body text here.')
  assert.match(entry.keywords, /a note/)
  assert.match(entry.keywords, /body text here/)
})

test('buildIndex: keywords are lowercased and include the tags', () => {
  const collections = { note: [item({ title: 'Loud', category: 'note', tags: ['music', 'Gear'] }, 'Hi')] }
  const [entry] = buildIndex(collections, { types: ['note'], only: {} })
  assert.match(entry.keywords, /music/)
  assert.match(entry.keywords, /gear/)
  assert.equal(entry.keywords, entry.keywords.toLowerCase())
})

test('buildIndex: `only` narrows activities to orienteering', () => {
  const collections = {
    activity: [
      item({ title: 'ParkOL', category: 'activity', activityType: 'orienteering' }),
      item({ title: 'Morning Run', category: 'activity', activityType: 'run' })
    ]
  }
  const entries = buildIndex(collections, { types: ['activity'], only: { activity: { activityType: 'orienteering' } } })
  assert.equal(entries.length, 1)
  assert.equal(entries[0].title, 'ParkOL')
})

test('buildIndex: a type absent from `only` is indexed whole', () => {
  const collections = { note: [item({ title: 'A', category: 'note' }), item({ title: 'B', category: 'note' })] }
  assert.equal(buildIndex(collections, { types: ['note'], only: { activity: { activityType: 'orienteering' } } }).length, 2)
})

test('buildIndex: a page with no category is typed as `page`', () => {
  const collections = { searchable: [item({ title: 'About' }, 'Hello', '/about/')] }
  const [entry] = buildIndex(collections, { types: ['searchable'], only: {} })
  assert.equal(entry.type, 'page')
})

test('buildIndex: a missing collection is skipped, not thrown on', () => {
  assert.deepEqual(buildIndex({}, { types: ['note', 'jam'], only: {} }), [])
})

test('buildIndex: a body-less post still produces an entry', () => {
  const collections = { activity: [item({ title: 'Snogeholmsskogen', category: 'activity' }, '')] }
  const [entry] = buildIndex(collections, { types: ['activity'], only: {} })
  assert.equal(entry.text, '')
  assert.match(entry.keywords, /snogeholmsskogen/)
})

test('buildIndex: no settings at all gives an empty index', () => {
  assert.deepEqual(buildIndex({ note: [] }, undefined), [])
  assert.deepEqual(buildIndex({}, { enabled: false }), [])
})

test('buildIndex: searchTerms (string or list) are matched but not shown', () => {
  const collections = { searchable: [item({ title: 'Progressive web apps', searchTerms: 'PWA' }, 'Body'), item({ title: 'X', searchTerms: ['a11y', 'WCAG'] }, 'Body')] }
  const [a, b] = buildIndex(collections, { types: ['searchable'], only: {} })
  assert.match(a.keywords, /\bpwa\b/)
  assert.match(b.keywords, /a11y wcag/)
  assert.equal(a.text, 'Body')
  assert.equal(a.terms, 'pwa')
  assert.equal(b.terms, 'a11y wcag')
  assert.equal(buildIndex({ searchable: [item({ title: 'Y' }, 'Body')] }, { types: ['searchable'], only: {} })[0].terms, undefined)
})

test('buildIndex: `fields` adds front-matter values, wikilinks, lists and nested paths included', () => {
  const jam = item({ title: 'Röd Jord', category: 'jam', artist: '[[Kapten Röd]]', genre: ['[[reggae]]'] }, 'Body')
  const photo = item({ title: 'Pier', category: 'photo', photo: { caption: 'Harbour pier at dusk', film: 'Kodak Ektar 100' } }, 'Body')
  const [j, p] = buildIndex({ jam: [jam], photo: [photo] }, { types: ['jam', 'photo'], fields: { jam: ['artist', 'genre', 'missing'], photo: ['photo.caption', 'photo.film'] } })
  assert.match(j.keywords, /kapten rod/)
  assert.match(j.keywords, /reggae/)
  assert.match(p.keywords, /harbour pier at dusk/)
  assert.match(p.keywords, /kodak ektar/)
  assert.equal(j.text, 'Body')
})

test('buildIndex: a type without `fields` is indexed as before', () => {
  const [entry] = buildIndex({ note: [item({ title: 'N', category: 'note', artist: 'Hidden' }, 'Body')] }, { types: ['note'], fields: { jam: ['artist'] } })
  assert.doesNotMatch(entry.keywords, /hidden/)
})

test('buildIndex: postTypes adds the type name to each post and an archive entry first', () => {
  const postTypes = [{ text: 'Jams', url: '/jams/', collection: 'jam' }]
  const collections = { jam: [item({ title: 'Röd Jord', category: 'jam' }, 'Body', '/jams/rod-jord/')] }
  const [archive, post] = buildIndex(collections, { types: ['jam'] }, postTypes)
  assert.equal(archive.url, '/jams/')
  assert.equal(archive.title, 'Jams')
  assert.equal(archive.type, 'jam')
  assert.ok(archive.date > post.date)
  assert.match(post.keywords, /\bjams?\b/)
  assert.equal(post.terms, 'jam jams')
})

test('buildIndex: an empty type gets no archive entry', () => {
  assert.deepEqual(buildIndex({ jam: [] }, { types: ['jam'] }, [{ text: 'Jams', url: '/jams/', collection: 'jam' }]), [])
})

test('fold: drops accents but keeps the letters', () => {
  assert.equal(fold('Ågren Öberg Järvi café'), 'Agren Oberg Jarvi cafe')
})

test('buildIndex: keywords and terms are folded, so a plain-letter query finds an accented name', () => {
  const [entry] = buildIndex({ jam: [item({ title: 'X', category: 'jam', searchTerms: 'Ågren' }, 'Mats Öberg')] }, { types: ['jam'] })
  assert.match(entry.keywords, /mats oberg/)
  assert.equal(entry.terms, 'agren')
})

test('buildIndex: a body-less post shows its description, then its computed description', () => {
  const [a, b] = buildIndex({ jam: [item({ title: 'A', category: 'jam', description: 'Hand-written line', autoDescription: 'Computed' }), item({ title: 'B', category: 'jam', autoDescription: 'Monica Zetterlund (1964) · jazz' })] }, { types: ['jam'] })
  assert.equal(a.text, 'Hand-written line')
  assert.equal(b.text, 'Monica Zetterlund (1964) · jazz')
})

test('buildIndex: the body wins over the description for the shown text', () => {
  const [entry] = buildIndex({ note: [item({ title: 'N', category: 'note', description: 'Desc' }, 'Body')] }, { types: ['note'] })
  assert.equal(entry.text, 'Body')
})

test('buildIndex: a body-less activity shows organiser, map, region and race distance', () => {
  const [entry] = buildIndex({ activity: [item({ title: 'O', category: 'activity', organiser: 'Lunds OK', region: 'Småland', raceDistance: 'Long' })] }, { types: ['activity'] })
  assert.equal(entry.text, 'Lunds OK · Småland · Long')
})

test('buildIndex: a body-less training with only numbers shows its type and distance', () => {
  const [entry] = buildIndex({ activity: [item({ title: 'MOK Thursday', category: 'activity', eventType: 'training', distanceKm: 6.18 })] }, { types: ['activity'] })
  assert.equal(entry.text, 'Training · 6.18 km')
})

test('buildIndex: a live jam puts "Artist at Event" before its excerpt', () => {
  const jams = [
    item({ title: 'Way Out West', category: 'jam', jamKind: 'dj-set', artist: '[[Four Tet]]' }, 'Embedding it here.'),
    item({ title: 'Joke title', category: 'jam', jamKind: 'live', artist: ['[[A]]', '[[B|Bee]]', 'C'], eventName: 'Fasching' }),
    item({ title: 'Show', category: 'jam', jamKind: 'radio', station: 'BBC' }),
    item({ title: 'Album', category: 'jam', jamKind: 'album', artist: 'X' }, 'Body')
  ]
  const [a, b, c, d] = buildIndex({ jam: jams }, { types: ['jam'] })
  assert.equal(a.text, 'Four Tet at Way Out West · Embedding it here.')
  assert.equal(b.text, 'A, Bee and C at Fasching')
  assert.equal(c.text, 'Show on BBC')
  assert.equal(d.text, 'Body')
})

test('buildIndex: an archive entry shows its line from archiveLines', () => {
  const postTypes = [{ text: 'Jams', url: '/jams/', collection: 'jam' }]
  const [archive] = buildIndex({ jam: [item({ title: 'X', category: 'jam' }, 'Body')] }, { types: ['jam'] }, postTypes, {}, { jam: 'Mostly instrumental.' })
  assert.equal(archive.text, 'Mostly instrumental.')
})
