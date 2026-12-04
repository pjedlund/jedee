// The per-type feeds for the /feeds/ page, read from the file names in src/feeds/, in the main menu's order. ⚠ Default export only — Eleventy 3 ignores a default export sitting beside named ones.
import { readdirSync } from 'node:fs';
import navigation from './navigation.js';

export default () => {
  const files = readdirSync('src/feeds');
  return navigation.postTypes
    .map(item => {
      const dir = item.url.replaceAll('/', '');
      const has = suffix => files.includes(`${dir}${suffix}`);
      return {
        collection: item.collection,
        key: dir[0].toUpperCase() + dir.slice(1), // words: feed<Key> and feed<Key>Description
        atom: has('.xml.njk') ? `/${dir}/feed.xml` : null,
        json: has('.json.njk') ? `/${dir}/feed.json` : null,
        podcast: has('-podcast.xml.njk') ? `/${dir}/podcast.xml` : null
      };
    })
    .filter(type => type.atom || type.json || type.podcast);
};
