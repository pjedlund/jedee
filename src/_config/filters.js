import { toISOString, formatDate } from './filters/dates.js';
import { dtcgItems } from './filters/dtcg-items.js';
import { colorRef } from './filters/color-ref.js';
import { colorSystemView } from './filters/color-system-view.js';
import { markdownFormat } from './filters/markdown-format.js';
import { shuffleArray } from './filters/sort-random.js';
import { sortAlphabetically } from './filters/sort-alphabetic.js';
import { splitlines } from './filters/splitlines.js';
import { striptags } from './filters/striptags.js';
import { slugifyString } from './filters/slugify.js';
import { unwikilink } from './filters/unwikilink.js';
import { gitRevision } from './filters/git-revision.js';
import { hostname } from './filters/hostname.js';
import { located } from './filters/located.js';
import { routeGeoJSON } from './filters/route-geojson.js';
import { youtubePoster } from './filters/youtube-poster.js';
import { youtubeTitle } from './filters/youtube-title.js';
import { toISODuration, formatDuration, itunesDuration } from './filters/duration.js';
import { paceOrSpeed, pace } from './filters/pace.js';
import { withMiles } from './filters/distance.js';
import { filterUpcoming, filterPast, sortByStartAsc, sortByStartDesc } from './filters/events.js';
import { enclosureBytes, enclosureType } from './filters/enclosure.js';
import {
  webmentionGetForUrl,
  webmentionisOwn,
  webmentionSort
} from './filters/webmentions.js';
import {twinOf} from './filters/twin.js';

export default {
  toISOString,
  formatDate,
  dtcgItems,
  colorRef,
  colorSystemView,
  markdownFormat,
  splitlines,
  striptags,
  shuffleArray,
  sortAlphabetically,
  slugifyString,
  unwikilink,
  gitRevision,
  hostname,
  located,
  routeGeoJSON,
  youtubePoster,
  youtubeTitle,
  toISODuration,
  formatDuration,
  itunesDuration,
  paceOrSpeed,
  pace,
  withMiles,
  filterUpcoming,
  filterPast,
  sortByStartAsc,
  sortByStartDesc,
  enclosureBytes,
  enclosureType,
  webmentionGetForUrl,
  webmentionisOwn,
  webmentionSort,
  twinOf
};