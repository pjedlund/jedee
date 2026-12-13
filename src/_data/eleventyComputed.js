// `breadcrumbs` feeds both partials/breadcrumb.njk and schemas/BreadcrumbList.njk, so the two never drift; each entry is { isHome, url, label, current }.

import {looksSwedish} from '../_config/utils/looks-swedish.js';

const PAGINATION = /^page-\d+$/;

// Section labels titleCase gets wrong, or that aren't in the main nav.
const extraLabels = words => ({rsvps: words.rsvps, tags: words.tagPlural});

const titleCase = segment =>
  segment.replace(/-/g, ' ').replace(/\b\w/g, character => character.toUpperCase());

const sectionLabel = (segment, words) => extraLabels(words)[segment] || titleCase(segment);

export default {
  // A front-matter titleLang wins; otherwise a Swedish-looking activity title gets lang="sv" (not on a Swedish site, where every title already is).
  titleLang: data =>
    data.titleLang ?? (data.category === 'activity' && data.meta?.lang !== 'sv' && looksSwedish(data.title) ? 'sv' : undefined),

  breadcrumbs: data => {
    const url = data && data.page && data.page.url;
    if (typeof url !== 'string' || !url.startsWith('/')) return [];

    const segments = url.split('/').filter(segment => segment && !PAGINATION.test(segment));

    const siteName = (data.meta && data.meta.siteName) || data.words.home;
    const crumbs = [{ isHome: true, url: '/', label: siteName, current: url === '/' }];

    let path = '';
    segments.forEach((segment, index) => {
      path += `/${segment}`;
      const isLast = index === segments.length - 1;
      crumbs.push({
        isHome: false,
        url: `${path}/`,
        label: isLast ? data.title || titleCase(segment) : sectionLabel(segment, data.words),
        current: isLast,
      });
    });

    return crumbs;
  },
};
