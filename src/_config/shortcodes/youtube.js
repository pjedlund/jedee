import {youtubePoster} from '../filters/youtube-poster.js';
import {youtubeTitle} from '../filters/youtube-title.js';

// A YouTube player inside a post's text: {% youtube "slug" %}, or {% youtube "slug", "Caption" %} where the caption otherwise is the video's YouTube title. The <div> keeps markdown from wrapping it in a <p>.
const attr = value => String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;');

export const youtubeShortcode = async (slug, label) => {
  const poster = await youtubePoster(slug);
  const caption = label || (await youtubeTitle(slug, slug));
  return `<div><custom-youtube @slug="${attr(slug)}" @poster="${attr(poster)}" @label="${attr(caption)}"></custom-youtube></div>`;
};
