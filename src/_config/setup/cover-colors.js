// Gives every post with a `cover:` a `coverColor:` (red, orange, green, blue or gray): the site color family closest to the cover's dominant hue. The cover grid paints the tile and the duotone in that family.
//
//   node ./src/_config/setup/cover-colors.js           — show what would be written, change nothing
//   node ./src/_config/setup/cover-colors.js --write   — write it into the .md files
//   add --force to redo posts that already have one (a hand-set value is otherwise kept)

import fs from 'node:fs';
import fg from 'fast-glob';
import matter from 'gray-matter';
import sharp from 'sharp';
import Fetch from '@11ty/eleventy-fetch';

const FOLDERS = ['jams', 'reading', 'watching'];
const write = process.argv.includes('--write');
const force = process.argv.includes('--force');

// Reference hues (OKLCH degrees) of each family's vivid token in themes/jedee/tokens/colors.json. ⚠ Update if those tokens change hue.
const FAMILIES = {red: 27, orange: 48, green: 148, blue: 248};
// Pixels below this chroma are black, white or grey and don't vote for a hue.
const PIXEL_CHROMA = 0.04;
// A cover with fewer colored pixels than this share is gray: a small accent is enough to name a hue.
const COLORED_SHARE = 0.08;

const toLinear = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/** sRGB 0–255 → OKLCH {l, c, h}. */
export function oklch(r, g, b) {
  const [R, G, B] = [r, g, b].map(v => toLinear(v / 255));
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return {l: L, c: Math.hypot(a, bb), h: ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360};
}

const hueDistance = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

/** Raw RGB pixel buffer → family name. Each colored pixel votes for its nearest family, weighted by its chroma. */
export function pickFamily(pixels) {
  const votes = Object.fromEntries(Object.keys(FAMILIES).map(name => [name, 0]));
  let colored = 0;
  const count = pixels.length / 3;

  for (let i = 0; i < pixels.length; i += 3) {
    const {c, h} = oklch(pixels[i], pixels[i + 1], pixels[i + 2]);
    if (c < PIXEL_CHROMA) continue;
    colored++;
    const nearest = Object.entries(FAMILIES).sort((x, y) => hueDistance(h, x[1]) - hueDistance(h, y[1]))[0][0];
    votes[nearest] += c;
  }

  if (colored / count < COLORED_SHARE) return 'gray';
  return Object.entries(votes).sort((x, y) => y[1] - x[1])[0][0];
}

async function coverBuffer(src) {
  if (/^https?:/.test(src)) return Fetch(src, {duration: '*', type: 'buffer'});
  return fs.readFileSync(src.startsWith('/') ? `src${src}` : src);
}

async function main() {
  const files = await fg(FOLDERS.map(folder => `src/posts/${folder}/**/*.md`));
  let changed = 0;

  for (const file of files.sort()) {
    const text = fs.readFileSync(file, 'utf8');
    const {data} = matter(text);
    if (!data.cover || (data.coverColor && !force)) continue;

    let family;
    try {
      const {data: pixels} = await sharp(await coverBuffer(data.cover)).resize(32, 32, {fit: 'fill'}).removeAlpha().raw().toBuffer({resolveWithObject: true});
      family = pickFamily(pixels);
    } catch (error) {
      console.warn(`✗ ${file}: ${error.message}`);
      continue;
    }

    if (data.coverColor === family) continue;
    console.log(`${family.padEnd(6)} ${file}`);
    changed++;
    if (!write) continue;

    // Edit the text rather than re-serialise the YAML, so nothing else in the front matter moves.
    const next = /^coverColor:.*$/m.test(text) ? text.replace(/^coverColor:.*$/m, `coverColor: ${family}`) : text.replace(/^(cover:.*)$/m, `$1\ncoverColor: ${family}`);
    fs.writeFileSync(file, next);
  }

  console.log(`${changed} post${changed === 1 ? '' : 's'} ${write ? 'written' : 'would change (add --write)'}.`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
