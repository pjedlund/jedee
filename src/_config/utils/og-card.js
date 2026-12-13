import { existsSync } from 'node:fs';
import path from 'node:path';
import { slugifyString } from '../filters/slugify.js';
import { unwikilink } from '../filters/unwikilink.js';

const CARDS_DIR = 'src/assets/og-images';

// The social card drawn by `npm run og:cards`, or null so the head falls back to the bare artwork; cards are made on the laptop and committed, so a new post has none until it is re-run.
export const ogCard = (type, slug) => {
  if (!type || !slug) return null;
  const file = `${slugifyString(slug)}.jpeg`;
  return existsSync(path.join(CARDS_DIR, type, file)) ? `/${path.join('assets/og-images', type, file)}` : null;
};

const list = value => (Array.isArray(value) ? value : [value]).filter(Boolean);
const credit = (value, separator = ', ') => list(unwikilink(value)).join(separator);
const genres = data => list(unwikilink(data.genre)).join(', ');
const join = parts => parts.filter(Boolean).join(' · ');

// A card's line when a post has no `description:`, built from fields the posts carry; null when there is nothing to say.
export const autoDescription = {
  // The album is dropped when it only repeats the title; a classical jam leads with the composer (three or more: the performers) and drops the album.
  jam: data => {
    const composer = list(data.composer).length <= 2 ? credit(data.composer, ' & ') : '';
    const artist = composer
      ? [composer, credit([data.artist, data.conductor].flat())].filter(Boolean).join(' — ')
      : credit(data.artist, ' & ');
    if (!artist) return null;
    const album = !data.composer && data.album && data.album !== data.title ? ` — ${data.album}` : '';
    const year = data.year ? ` (${data.year})` : '';
    return join([`${artist}${album}${year}`, genres(data)]);
  },
  // Every watching post carries a `plot` — a real sentence about the film, and better than anything composable.
  watching: data => data.plot || join([credit(data.director), data.year, genres(data)]) || null,
  // A sentence, since the author's name alone would read as a caption.
  reading: data => (credit(data.author) ? join([`A book by ${credit(data.author)}`, genres(data)]) : null)
};
