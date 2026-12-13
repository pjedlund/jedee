import Image from '@11ty/eleventy-img';

// 1200px JPEG of a post's artwork for og:image, as {url, width, height} or null (default card). Computed data: Nunjucks can't await a filter inside {% if %}. See the wiki "Open Graph images".

export const ogImage = async source => {
  if (!source) return null;
  // A site-absolute cover (/assets/…) is a local file: eleventy-img needs the path on disk, not the URL. A photo's `./src/…` is already that path.
  const input = source.startsWith('/') ? `./src${source}` : source;
  try {
    const metadata = await Image(input, {
      widths: [1200],
      formats: ['jpeg'],
      urlPath: '/assets/images/og/',
      outputDir: './dist/assets/images/og/'
    });
    const card = metadata.jpeg.at(-1);
    // The reported height can be 1px short of the file, so don't use these numbers for layout. Facebook and Mastodon ignore an og:image under 200px on a side.
    if (card.width < 200 || card.height < 200) return null;
    return {url: card.url, width: card.width, height: card.height};
  } catch {
    // Dead or unreachable artwork: fall back to the default card rather than break the build.
    return null;
  }
};
