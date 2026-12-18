import {author, webmentions as webmentionSettings} from '../../_data/meta.js';

// Three small webmention filters that slice the flat JF2 `children`; partials/webmentions.njk does the grouping (Lene Saile's pattern).

/** All mentions whose `wm-target` is this page's absolute URL — or any of a list, so language twins share theirs. One source reacting the same way to both twins counts once. */
export const webmentionGetForUrl = (webmentions, urls, blocked = webmentionSettings.blocked) => {
  const targets = [urls].flat();
  const seen = new Set();
  return webmentions.children.filter(entry => {
    if (!targets.includes(entry['wm-target'])) return false;
    if (webmentionIsBlocked(entry, blocked)) return false;
    const key = entry['wm-source'] && `${entry['wm-source']} ${entry['wm-property']}`;
    if (key && seen.has(key)) return false;
    if (key) seen.add(key);
    return true;
  });
};

const hostOf = address => {
  try {
    return new URL(address).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
};

/** True when the mention's source, its url or its author's url is on a blocked domain or one of its subdomains. */
export const webmentionIsBlocked = (webmention, blocked = webmentionSettings.blocked) => {
  if (!blocked.length) return false;
  const hosts = [webmention['wm-source'], webmention.url, webmention.author?.url].filter(Boolean).map(hostOf);
  return hosts.some(host => host && blocked.some(domain => host === domain || host.endsWith(`.${domain}`)));
};

/** True when the mention is this site echoing itself, so the template can leave it out; silo profiles such as Flickr aren't in the identity list, so genuine comments still show. */
export const webmentionisOwn = webmention => {
  // (1) Bridgy backfeeds the silo post itself: a brid.gy `/post/` source, never a real response.
  const source = webmention['wm-source'] || '';
  if (/^https?:\/\/brid\.gy\/post\//.test(source)) return true;

  // (2) The author is one of this site's identities (POSSE copies coming back).
  const urls = [author.website, ...author.me];
  const authorUrl = webmention.author ? webmention.author.url : false;
  return authorUrl && urls.includes(authorUrl);
};

/** Oldest first by `published`; sorts in place, as Lene's original does. */
export const webmentionSort = mentions => {
  return mentions.sort((a, b) => {
    if (a['published'] < b['published']) {
      return -1;
    }
    if (a['published'] > b['published']) {
      return 1;
    }
    return 0;
  });
};
