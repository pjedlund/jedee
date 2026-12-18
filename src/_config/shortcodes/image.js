import Image from '@11ty/eleventy-img';
import sharp from 'sharp';
import path from 'node:path';

// Escapes a value for the hand-built markup: this shortcode's raw HTML skips Nunjucks' escaping, and a straight `"` in alt or caption breaks the production build.
const HTML_ESCAPES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
};

export const escapeHtml = value =>
  value == null ? '' : String(value).replace(/[&<>"']/g, char => HTML_ESCAPES[char]);

const stringifyAttributes = attributeMap => {
  return Object.entries(attributeMap)
    .map(([attribute, value]) => {
      if (typeof value === 'undefined') return '';
      return `${attribute}="${escapeHtml(value)}"`;
    })
    .join(' ');
};

// Drops the XMP parts that locate a person: GPS (element or attribute form) and the IPTC creator contact block (address, phone, email).
export const cleanXmp = xmp =>
  xmp
    .replace(/<(exif:GPS\w+|Iptc4xmpCore:CreatorContactInfo)\b[^>]*\/>/g, '')
    .replace(/<(exif:GPS\w+|Iptc4xmpCore:CreatorContactInfo)\b[^>]*>[\s\S]*?<\/\1>/g, '')
    .replace(/\s(exif:GPS\w+|Iptc4xmpCore:Ci\w+)="[^"]*"/g, '');

// Originals keep the color profile and their XMP (licence, title, caption) but never EXIF, so camera GPS stays out. Only for files that are yours to publish: activity map scans carry GPS.
export const keepOriginalMetadata = async sharp => {
  sharp.keepIccProfile();
  const {xmp} = await sharp.metadata();
  if (xmp) sharp.withXmp(cleanXmp(xmp.toString('utf8')));
};

// Thumbnail cut from one spot of the image rather than the whole of it (activity maps): `scale` is how far the largest thumbnail zooms the source (0.5 = half size), `focus` the spot's center as "x% y%", `aspect` width / height.
const detailCrop = async (src, {focus = '50% 50%', scale = 0.5, aspect = 3 / 4, widths}) => {
  const {width, height} = await sharp(src).metadata();
  const w = Math.min(width, Math.round(Math.max(...widths) / scale));
  const h = Math.min(height, Math.round(w / aspect));
  const [fx, fy = fx] = String(focus).split(/\s+/).map(v => parseFloat(v) / 100);
  const clamp = (v, max) => Math.min(Math.max(v, 0), max);
  const left = clamp(Math.round(fx * width - w / 2), width - w);
  const top = clamp(Math.round(fy * height - h / 2), height - h);
  const heightFor = target => Math.round((target * h) / w);
  // ⚠ eleventy-img reports the source's shape for a transformed file, so the shortcode takes the height from heightFor, not from its metadata.
  const transform = function cropToDetail(image, {width: target}) {
    image.extract({left, top, width: w, height: h}).resize(target, heightFor(target));
  };
  return {transform, heightFor};
};

const errorSrcRequired = shortcodeName => {
  throw new Error(`src parameter is required for {% ${shortcodeName} %} shortcode`);
};

// Handles image processing
const processImage = async options => {
  let {
    src,
    alt = '',
    caption = '',
    loading = 'lazy',
    containerClass,
    imageClass,
    widths,
    sizes,
    formats = ['avif', 'webp', 'jpeg'],
    lightbox = false,
    keepMetadata = false,
    crop
  } = options;

  // Positional callers pass null to skip an argument, which skips the destructuring default, so it is set here.
  loading = loading ?? 'lazy';

  // Set sizes based on loading (if not provided)
  if (sizes == null) {
    sizes = loading === 'lazy' ? 'auto' : '100vw';
  }

  // Lightbox images get a larger top candidate: it doubles as the zoom target.
  if (widths == null) {
    widths = lightbox ? [650, 960, 1400, 2000] : [650, 960, 1400];
  }

  // Prepend "./src" if not present
  if (!src.startsWith('./src')) {
    src = `./src${src}`;
  }

  const imageOptions = (suffix = '') => ({
    formats: [...formats],
    urlPath: '/assets/images/',
    outputDir: './dist/assets/images/',
    filenameFormat: (id, src, width, format, options) => {
      const extension = path.extname(src);
      const name = path.basename(src, extension);
      return `${name}${suffix}-${width}w.${format}`;
    }
  });

  const metadata = await Image(src, {
    ...imageOptions(),
    widths: [...widths],
    ...(keepMetadata && {transform: keepOriginalMetadata})
  });

  // With `crop` the page shows a detail and the lightbox the whole image. ⚠ A same-named output file is never redone, so the name carries the spot ("-detail-35-65"): change it too if you change detailCrop's scale or aspect.
  const cropWidths = crop?.widths ?? [224, 448];
  const cropSpot = crop && crop.focus && crop.focus !== '50% 50%' ? `-${String(crop.focus).replace(/%/g, '').trim().split(/\s+/).join('-')}` : '';
  const detail = crop && (await detailCrop(src, {...crop, widths: cropWidths}));
  const pictureMetadata = crop
    ? await Image(src, {
        ...imageOptions(`-detail${cropSpot}`),
        widths: cropWidths,
        transform: detail.transform
      })
    : metadata;

  // JPEG for the fallback src and the lightbox target; without jpeg in the formats, the last format listed.
  const fallbackFormat = metadata.jpeg ?? Object.values(metadata).at(-1);
  const lowsrc = fallbackFormat[fallbackFormat.length - 1];
  const pictureFallback = pictureMetadata.jpeg ?? Object.values(pictureMetadata).at(-1);
  const pictureSrc = pictureFallback.at(-1);

  const imageSources = Object.values(pictureMetadata)
    .map(imageFormat => {
      return `  <source type="${imageFormat[0].sourceType}" srcset="${imageFormat
        .map(entry => entry.srcset)
        .join(', ')}" sizes="${escapeHtml(sizes)}">`;
    })
    .join('\n');

  const imageAttributes = stringifyAttributes({
    'src': pictureSrc.url,
    'width': pictureSrc.width,
    'height': detail ? detail.heightFor(pictureSrc.width) : pictureSrc.height,
    alt,
    loading,
    'decoding': loading === 'eager' ? 'sync' : 'async',
    // An eager image is above the fold and likely the LCP element, so it is fetched first.
    ...(loading === 'eager' && {'fetchpriority': 'high'}),
    // HTML lets a <source> use sizes="auto" only when its <img> repeats it.
    ...(String(sizes).startsWith('auto') && {sizes}),
    ...(imageClass && { class: imageClass }),
    'eleventy:ignore': ''
  });

  const pictureElement = `<picture> ${imageSources}<img ${imageAttributes}></picture>`;

  // Lightbox mode: <photo-lightbox> gets the largest JPEG as the no-JS link and slide size, and the srcsets for PhotoSwipe; it puts the <figcaption> outside the link.
  if (lightbox) {
    const lightboxAttributes = stringifyAttributes({
      '@href': lowsrc.url,
      '@width': lowsrc.width,
      '@height': lowsrc.height,
      '@srcset': fallbackFormat.map(entry => entry.srcset).join(', '),
      ...(metadata.avif && {'@avif': metadata.avif.map(entry => entry.srcset).join(', ')}),
      ...(crop && {'@cropped': 'true'}),
      // data-pswp-cropped: a thumbnail cut by object-fit (the 16:9 featured image) zooms open from its visible part; a matching shape is unaffected.
      ...(!crop && {'@centercrop': 'true'}),
      ...(caption && {'@caption': caption})
    });
    // The <div> keeps markdown-it from escaping the @-props of <photo-lightbox>. containerClass goes on it, since breakout classes only work on direct children of .wrapper.
    return `<div${containerClass ? ` class="${escapeHtml(containerClass)}"` : ''}><photo-lightbox ${lightboxAttributes}><picture slot="image"> ${imageSources}<img ${imageAttributes}></picture></photo-lightbox></div>`;
  }

  return caption ?
    `<figure slot="image"${containerClass ? ` class="${escapeHtml(containerClass)}"` : ''}>${pictureElement}<figcaption>${escapeHtml(caption)}</figcaption></figure>` :
    `<picture slot="image"${containerClass ? ` class="${escapeHtml(containerClass)}"` : ''}>${imageSources}<img ${imageAttributes}></picture>`;
};

// Positional parameters (legacy)
export const imageShortcode = async (
  src,
  alt,
  caption,
  loading,
  containerClass,
  imageClass,
  widths,
  sizes,
  formats
) => {
  if (!src) {
    errorSrcRequired('image');
  }
  return processImage({
    src,
    alt,
    caption,
    loading,
    containerClass,
    imageClass,
    widths,
    sizes,
    formats
  });
};

// Named parameters
export const imageKeysShortcode = async (options = {}) => {
  if (!options.src) {
    errorSrcRequired('imageKeys');
  }
  return processImage(options);
};

// An image that opens in the lightbox, in the same order as {% image %} (null to skip): {% lightbox "/assets/images/foo.jpg", "alt", "caption" %}. Named parameters: {% imageKeys %} with "lightbox": true.
export const lightboxShortcode = async (
  src,
  alt,
  caption,
  loading,
  containerClass,
  imageClass,
  widths,
  sizes,
  formats
) => {
  if (!src) {
    errorSrcRequired('lightbox');
  }
  return processImage({
    src,
    alt,
    caption,
    loading,
    containerClass,
    imageClass,
    widths,
    sizes,
    formats,
    lightbox: true
  });
};
