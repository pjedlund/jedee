// Photo defaults, in JS for the build-time EXIF (src/_config/utils/exif.js). `photoExif` is top-level, not under `photo`, to avoid a self-reference in the data cascade.
import { extractPhotoExif } from '../../_config/utils/exif.js';
import { ogImage } from '../../_config/utils/og-image.js';

export default {
  layout: 'photo',
  tags: 'posts',
  category: 'photo',
  permalink: '/photos/{{ page.fileSlug | slugify }}/index.html',
  eleventyComputed: {
    photoExif: async data => (data.photo && data.photo.src ? await extractPhotoExif(data.photo.src) : null),
    ogImage: async data => await ogImage(data.photo && data.photo.src)
  }
};
