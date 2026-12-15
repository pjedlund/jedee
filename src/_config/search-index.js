import {unwikilink} from './filters/unwikilink.js';

// Builds the /search.json index. Pure functions over collection items, so the whole thing is unit-testable without Eleventy — see tests/search-index.test.js.

// ⚠ Order matters: fenced code and images go before links, or their inner brackets are eaten as link syntax first.
export const stripMarkdown = text => {
  if (!text) return '';
  return String(text)
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/\{[{%][\s\S]*?[}%]\}/g, ' ')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/!\[\[[^\]]*\]\]/g, ' ')
    .replace(/\[\[[^\]|]*\|([^\]]*)\]\]/g, '$1')
    .replace(/\[\[([^\]]*)\]\]/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, ' ')
    .replace(/[*_~>#|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};

export const excerpt = (text, limit = 140) => {
  const plain = stripMarkdown(text);
  if (plain.length <= limit) return plain;
  const cut = plain.substring(0, limit);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > 0 ? cut.substring(0, lastSpace) : cut).trim();
};

// Drops accents so "agren" finds "Ågren"; search.js folds the query the same way.
export const fold = text => String(text).normalize('NFD').replace(/\p{Diacritic}/gu, '');

// A body-less activity's line: where and how long, or for a club training with only numbers, "Training · 6.18 km".
const activityLine = data => {
  const place = [data.organiser, data.place, data.town, data.map, data.region, data.raceDistance].filter(Boolean);
  const fallback = [data.eventType && data.eventType[0].toUpperCase() + data.eventType.slice(1), data.distanceKm && `${data.distanceKm} km`].filter(Boolean);
  return (place.length ? place : fallback).join(' · ');
};

// A live, DJ-set or radio jam's breadcrumb line ("Four Tet at Way Out West", "Title on BBC"), put before its excerpt; mirrors breadcrumb-leaf.njk.
const names = (value, and) => {
  const list = [unwikilink(value)].flat().filter(Boolean);
  return list.length > 1 ? `${list.slice(0, -1).join(', ')} ${and} ${list.at(-1)}` : list.join('');
};
export const eventLine = (data, words = {}) => {
  if (data.category !== 'jam') return '';
  if (['live', 'dj-set'].includes(data.jamKind) && data.artist) return `${names(data.artist, words.and ?? 'and')} ${words.atEvent ?? 'at'} ${data.eventName || data.title}`;
  if (data.jamKind === 'radio' && data.station && data.station !== data.title) return `${data.title} ${words.onStation ?? 'on'} ${data.station}`;
  return '';
};

// The line shown under a result whose post has no body: its description, the computed one jams, films and books get (og-card.js), or the activity line.
const summaryLine = data => data.description || data.autoDescription || (data.category === 'activity' ? activityLine(data) : '');

// Every key in the `only` map for a type has to match that item's frontmatter, or the item is dropped.
const matchesOnly = (item, rules) =>
  !rules || Object.entries(rules).every(([key, value]) => item.data[key] === value);

// Every text value at a dotted front-matter path (`photo.caption`), lists and nested objects included.
export const fieldText = (data, path) => {
  const collect = value => {
    if (value == null || value === '') return [];
    if (Array.isArray(value)) return value.flatMap(collect);
    if (typeof value === 'object') return value instanceof Date ? [] : Object.values(value).flatMap(collect);
    return [String(value)];
  };
  return collect(path.split('.').reduce((value, key) => value?.[key], data)).join(' ');
};

// `searchTerms:` in front matter adds words the page doesn't say itself (acronyms, nicknames) to the match text only; `fields` (settings.yaml `search.fields`) adds the type's front-matter fields, such as a jam's artist.
const toEntry = (item, fields = [], typeWords = '', words = {}) => {
  const {title = '', description = '', tags = [], searchTerms = ''} = item.data;
  const body = item.data.page?.rawInput ?? '';
  const searchableTags = tags.filter(tag => tag !== 'posts' && tag !== 'searchable');
  return {
    url: item.url,
    title,
    type: item.data.category || 'page',
    date: item.date ? item.date.getTime() : 0,
    text: excerpt([eventLine(item.data, words), stripMarkdown(body) || summaryLine(item.data)].filter(Boolean).join(' · ')),
    ...((searchTerms.length || typeWords) && {terms: fold(`${[searchTerms].flat().join(' ')} ${typeWords}`.trim().toLowerCase())}),
    keywords: fold(stripMarkdown(`${title} ${description} ${searchableTags.join(' ')} ${[searchTerms].flat().join(' ')} ${fields.map(path => fieldText(item.data, path)).join(' ')} ${typeWords} ${body}`).toLowerCase())
  };
};

// `archiveLines` maps a type to the line under its archive entry (its breadcrumb tagline, else its archive page's description).
// `postTypes` (navigation.js) puts the type's name — "jam", "Jams" — in every post's `terms`, so a post outranks pages that merely mention its type, and adds one entry per archive page, dated just after its newest post so it leads the title matches.
export const buildIndex = (collections, {types = [], only = {}, fields = {}} = {}, postTypes = [], words = {}, archiveLines = {}) =>
  types.flatMap(type => {
    const nav = postTypes.find(postType => postType.collection === type);
    const entries = (collections[type] || []).filter(item => matchesOnly(item, only[type])).map(item => toEntry(item, fields[type], nav ? `${type} ${nav.text}` : '', words));
    if (!nav || !entries.length) return entries;
    const archive = {url: nav.url, title: nav.text, type, date: Math.max(...entries.map(entry => entry.date)) + 1, text: excerpt(archiveLines[type] ?? ''), keywords: `${type} ${nav.text}`.toLowerCase()};
    return [archive, ...entries];
  });
