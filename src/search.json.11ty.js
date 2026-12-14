import fs from 'node:fs';
import {load as yamlLoad} from 'js-yaml';
import {buildIndex} from './_config/search-index.js';
import navigation from './_data/navigation.js';

// Read the dial here too, not from the data cascade: `eleventyImport` is resolved before the cascade runs, so the type list has to exist at module load. Same reason eleventy.config.js reads this file directly.
const {search = {}} = yamlLoad(fs.readFileSync('./src/_data/settings.yaml', 'utf8'));

export default class {
  data() {
    return {
      permalink: data => (data.settings.search?.enabled ? '/search.json' : false),
      eleventyExcludeFromCollections: true,
      eleventyImport: {collections: search.types ?? []}
    };
  }

  render({collections, words}) {
    return JSON.stringify({search: buildIndex(collections, search, navigation.postTypes, words)});
  }
}
