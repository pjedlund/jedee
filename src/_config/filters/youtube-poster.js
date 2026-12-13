import Image from '@11ty/eleventy-img';

// Self-hosts a YouTube poster at build so a page makes no request to Google (a filter, since webc:setup can't run async). maxres 404s on many videos, so each size falls back to the next smaller one.
const sizes = ['maxresdefault', 'sddefault', 'hqdefault'];

export const youtubePoster = async slug => {
  if (!slug) return '';
  for (const size of sizes) {
    try {
      const metadata = await Image(`https://i.ytimg.com/vi/${slug}/${size}.jpg`, {
        widths: ['auto'],
        formats: ['webp'],
        urlPath: '/assets/images/youtube/',
        outputDir: './dist/assets/images/youtube/',
        filenameFormat: (id, src, width, format) => `${slug}-${width}w.${format}`
      });
      return metadata.webp.at(-1).url;
    } catch {}
  }
  // Every size failed at build (network, YouTube hiccup) → degrade to the remote thumbnail rather than break the build.
  return `https://i.ytimg.com/vi/${slug}/hqdefault.jpg`;
};
