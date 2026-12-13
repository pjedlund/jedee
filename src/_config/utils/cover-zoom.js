import Image from '@11ty/eleventy-img';

// A cover at full size for the lightbox, self-hosted at build: {url, width, height, avif, placeholder}, or null when there is nothing bigger. Computed data: Nunjucks can't await a filter inside {% set %} or {% if %}.

export const coverZoom = async cover => {
  if (!cover) return null;
  // A site-absolute cover (/assets/…) is a local file: eleventy-img needs the path on disk, not the URL.
  const source = cover.startsWith('/') ? `./src${cover}` : cover;
  try {
    const metadata = await Image(source, {
      widths: [448, null],
      formats: ['avif', 'jpeg'],
      urlPath: '/assets/images/covers/',
      outputDir: './dist/assets/images/covers/'
    });
    const full = metadata.jpeg.at(-1);
    // A cover smaller than the 14rem display size gets no lightbox: it would open to nothing bigger than the thumbnail.
    if (full.width <= 448) return null;
    // avif is a one-entry srcset; photo-lightbox.js swaps it in where the browser can show AVIF.
    return {url: full.url, width: full.width, height: full.height, avif: metadata.avif.at(-1).srcset, placeholder: metadata.jpeg[0].url};
  } catch {
    // Dead or unreachable cover: no lightbox, and the <img> falls back to its placeholder; never break the build over it.
    return null;
  }
};
