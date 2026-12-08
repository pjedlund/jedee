// Directory data for the jam post type. Ported from jams.json so the cover's lightbox target can be computed at build time (see src/_config/utils/cover-zoom.js).
import { coverZoom } from '../../_config/utils/cover-zoom.js';
import { coverSquare } from '../../_config/utils/cover-square.js';
import { ogImage } from '../../_config/utils/og-image.js';
import { ogCard, autoDescription } from '../../_config/utils/og-card.js';

export default {
  layout: 'jam',
  tags: 'posts',
  category: 'jam',
  permalink: '/jams/{{ (slug or page.fileSlug) | slugify }}/index.html',
  eleventyComputed: {
    coverZoom: async data => await coverZoom(data.cover),
    coverSquare: async data => await coverSquare(data.cover),
    ogImage: async data => await ogImage(data.cover),
    ogCard: data => ogCard('jam', data.slug || data.page.fileSlug),
    autoDescription: data => autoDescription.jam(data),
    // `kind` is written by hand only for live, dj-set and radio; everything else is an album when the title is the album's name, otherwise a track.
    jamKind: data => data.kind || (data.album && data.album === data.title ? 'album' : 'track'),
    // Who "by" names: a single composer when there is one, otherwise the artist (a recital of several composers is credited to its performer).
    maker: data => {
      const composers = [data.composer].flat().filter(Boolean);
      return composers.length === 1 ? composers : data.artist;
    }
  }
};
