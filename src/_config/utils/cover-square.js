import Image from '@11ty/eleventy-img';

// A jam cover cut square from its center and self-hosted at build: {src, srcset, width, height}, or null so the layout falls back to the plain cover. Computed data, like coverZoom.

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
    // eleventy-img reports the source's height when the width is unchanged, so the square's height is its width.
    return {src: largest.url, srcset: metadata.webp.map(entry => entry.srcset).join(', '), width: largest.width, height: largest.width};
  } catch {
    return null;
  }
};
