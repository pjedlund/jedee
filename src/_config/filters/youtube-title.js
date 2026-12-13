import EleventyFetch from '@11ty/eleventy-fetch';

// The video's YouTube title for the caption, from the keyless oEmbed endpoint and cached; a filter because webc:setup can't run async. Any miss returns `fallback`, the post title.

export const youtubeTitle = async (slug, fallback = '') => {
  if (!slug) return fallback;
  const url = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${slug}&format=json`;
  try {
    const data = await EleventyFetch(url, { duration: '1w', type: 'json' });
    // Some YouTube titles store å/ä/ö as a letter plus a separate accent, which the font subsets lack; NFC joins them.
    return data.title?.normalize('NFC') || fallback;
  } catch {
    return fallback;
  }
};
