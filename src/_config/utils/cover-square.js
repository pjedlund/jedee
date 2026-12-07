import Image from '@11ty/eleventy-img';

// A jam cover cut square from its center and self-hosted at build: {src, srcset, width, height}, or null when the cover can't be fetched (the layout then falls back to the plain cover, cropped by CSS).
// Computed data, like coverZoom, because Nunjucks can't await an async filter inside {% set %} or {% if %}.

export const coverSquare = async cover => {
  if (!cover) return null;
  const source = cover.startsWith('/') ? `./src${cover}` : cover;
  try {
    const metadata = await Image(source, {
      widths: [160, 224, 448],
      formats: ['webp', 'jpeg'],
      urlPath: '/assets/images/covers/',
      outputDir: './dist/assets/images/covers/',
      // ⚠ The output folder is cached between builds and a same-named file is never redone: change the "-square" suffix if the crop changes.
      filenameFormat: (id, src, width, format) => `${id}-square-${width}w.${format}`,
      transform: (image, {width}) => {
        image.resize(width, width, {fit: 'cover', position: 'centre'});
      }
    });
    const largest = metadata.jpeg.at(-1);
    // ⚠ eleventy-img keeps the source's height in its metadata when the transform leaves the width unchanged, so the square's height is its width.
    return {src: largest.url, srcset: metadata.webp.map(entry => entry.srcset).join(', '), width: largest.width, height: largest.width};
  } catch {
    return null;
  }
};
