import fs from 'node:fs';
import { unwikilink } from './filters/unwikilink.js';
import { slugifyString } from './filters/slugify.js';
import { load as yamlLoad } from 'js-yaml';

/** Posts picked in Sveltia, in their order. Each pick is { type: <folder in src/posts>, post: <path inside it, no .md> }, as Sveltia saves it. */
export const resolvePicks = (items, picks = []) => {
  const byPath = new Map(items.map(item => [item.inputPath, item]));
  return (picks ?? []).flatMap(({ type, post }) => {
    const inputPath = `./src/posts/${type}/${post}.md`;
    // A pick that doesn't exist stops the build, so a renamed post can't drop off a page unnoticed.
    if (!fs.existsSync(inputPath)) throw new Error(`Picked post not found: ${inputPath} (featured.yaml or now.md)`);
    return byPath.get(inputPath) ?? []; // a draft is left out of production builds, like everywhere else
  });
};

/** The Featured list, src/_data/featured.yaml → posts (Sveltia: Featured). Read from the file: collections are built outside the data cascade. */
export const featured = collection =>
  resolvePicks(collection.getAll(), yamlLoad(fs.readFileSync('./src/_data/featured.yaml', 'utf8'))?.posts);

/** All relevant pages as a collection for sitemap.xml */
export const showInSitemap = collection => {
  return collection.getFilteredByGlob('./src/**/*.{md,njk}');
};

/** Per-type collections, filtered on `category` (set in each type's folder data file) and kept out of `tags` so the /tags/ index stays clean. */
export const byCategory = cat => collection =>
  collection
    .getFilteredByGlob('./src/posts/**/*.md')
    .filter(item => item.data.category === cat)
    .reverse();

/** Every per-type collection name; add a type here to register its collection. Layout aliases stay listed by hand in eleventy.config.js, since `article` uses layout: post. */
export const POST_TYPES = ['article', 'note', 'reading', 'jam', 'watching', 'bookmark', 'reply', 'rsvp', 'like', 'repost', 'photo', 'recipe', 'event', 'audio', 'video', 'activity'];

/** Each category's folder in src/posts, also the name of its archive page and feeds; used to ignore a switched-off type. */
export const POST_TYPE_DIRS = {article: 'articles', note: 'notes', reading: 'reading', jam: 'jams', watching: 'watching', bookmark: 'bookmarks', reply: 'replies', rsvp: 'rsvps', like: 'likes', repost: 'reposts', photo: 'photos', recipe: 'recipes', event: 'events', audio: 'audio', video: 'videos', activity: 'activities'};

/** The post types a site builds: settings.postTypes, or all of them when the key is missing; [] means none, and a name that isn't a post type stops the build. */
export const enabledPostTypes = settings => {
  const given = settings?.postTypes;
  if (given === undefined || given === null) return POST_TYPES;
  if (!Array.isArray(given)) throw new Error(`settings.postTypes is ${JSON.stringify(given)}, but it must be a list of post types (${POST_TYPES.join(', ')})`);
  const unknown = given.find(type => !POST_TYPES.includes(type));
  if (unknown !== undefined) throw new Error(`settings.postTypes lists ${JSON.stringify(unknown)}, which is not a post type. The post types are: ${POST_TYPES.join(', ')}`);
  return POST_TYPES.filter(type => given.includes(type));
};

/** All tags shown to readers, without the system tags; keep SYSTEM_TAGS to the firehose and EE's built-ins. */
const SYSTEM_TAGS = ['posts', 'docs', 'all', 'searchable'];

export const tagList = collection => {
  const tagsSet = new Set();
  collection.getAll().forEach(item => {
    if (!item.data.tags) return;
    item.data.tags.filter(tag => !SYSTEM_TAGS.includes(tag)).forEach(tag => tagsSet.add(tag));
  });
  return Array.from(tagsSet).sort();
};

/** Jam genres for /jams/genres/, kept out of `tags` and grouped by slug so "Soundtrack" and "soundtrack" share a page: [{name, slug, items}] by name, newest jam first. */
export const genreList = collection => {
  const groups = new Map();

  collection.getAll().forEach(item => {
    if (item.data.category !== 'jam' || !item.data.genre) return;

    const values = Array.isArray(item.data.genre) ? item.data.genre : [item.data.genre];

    unwikilink(values).forEach(raw => {
      // An empty "[[]]" survives unwikilink, so strip leftover brackets before they reach a URL.
      const name = typeof raw === 'string' ? raw.replace(/[[\]]/g, '').trim() : '';
      if (!name) return;
      const slug = slugifyString(name);
      if (!slug) return;

      if (!groups.has(slug)) groups.set(slug, {slug, spellings: new Map(), items: []});
      const group = groups.get(slug);
      group.spellings.set(name, (group.spellings.get(name) ?? 0) + 1);
      group.items.push(item);
    });
  });

  return Array.from(groups.values())
    .map(({slug, spellings, items}) => ({
      // The most common spelling wins the label, ties alphabetical, so it doesn't depend on read order.
      name: Array.from(spellings.entries()).sort(
        (a, b) => b[1] - a[1] || a[0].localeCompare(b[0])
      )[0][0],
      slug,
      items: items.sort((a, b) => (b.date ?? 0) - (a.date ?? 0))
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
};
