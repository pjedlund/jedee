// Fetched in production only, adding to `.cache/webmentions.json` with `&since=`; any failure falls back to the cache, so the build stays green and the section is empty until WEBMENTION_IO_TOKEN is set. See the wiki "Webmentions".
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import {domain, switches} from './meta.js';
import {fetchWebmentions} from '../_config/utils/webmention-fetch.js';

dotenv.config();

const CACHE_DIR = '.cache';
const CACHE_FILE = path.join(CACHE_DIR, 'webmentions.json');
const TOKEN = process.env.WEBMENTION_IO_TOKEN;

function mergeWebmentions(a, b) {
  const map = new Map();
  [...(a.children || []), ...(b.children || [])].forEach(entry => map.set(entry['wm-id'], entry));
  return [...map.values()];
}

function writeToCache(data) {
  if (!fs.existsSync(CACHE_DIR)) fs.mkdirSync(CACHE_DIR);
  fs.writeFileSync(CACHE_FILE, JSON.stringify(data, null, 2));
  console.log(`>>> webmentions saved to ${CACHE_FILE}`);
}

function readFromCache() {
  if (fs.existsSync(CACHE_FILE)) {
    return JSON.parse(fs.readFileSync(CACHE_FILE, 'utf-8'));
  }
  return {lastFetched: null, children: []};
}

export default async function () {
  // Off: nothing is fetched and nothing is read, so the build holds no mentions at all.
  if (!switches.webmentions) return {lastFetched: null, children: []};
  const cache = readFromCache();

  if (cache.children.length) {
    console.log(`>>> ${cache.children.length} webmentions loaded from cache`);
  }

  if (process.env.ELEVENTY_ENV === 'production') {
    const feed = await fetchWebmentions({domain, token: TOKEN, since: cache.lastFetched});
    if (feed) {
      const webmentions = {
        lastFetched: new Date().toISOString(),
        children: mergeWebmentions(cache, feed)
      };
      writeToCache(webmentions);
      return webmentions;
    }
  }

  return cache;
}
