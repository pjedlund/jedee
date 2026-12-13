/** The <enclosure> length and type for the podcast feeds (video only with the `file` provider), read from the media file at build; a "./src/assets/…" path minus "./src" is its public URL. */

import { statSync } from 'node:fs';
import path from 'node:path';

/** Extension → MIME for the audio and video formats in use. */
const MIME_BY_EXT = {
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.ogg': 'audio/ogg',
  '.oga': 'audio/ogg',
  '.wav': 'audio/wav',
  '.flac': 'audio/flac',
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime'
};

/** Byte length of the media file, or 0 when it's missing so the feed still builds. */
export const enclosureBytes = src => {
  if (typeof src !== 'string' || !src) return 0;
  try {
    return statSync(src).size;
  } catch {
    return 0;
  }
};

/** MIME type from the file extension; octet-stream as a safe fallback. */
export const enclosureType = src => {
  if (typeof src !== 'string' || !src) return 'application/octet-stream';
  return MIME_BY_EXT[path.extname(src).toLowerCase()] || 'application/octet-stream';
};
