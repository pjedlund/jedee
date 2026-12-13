// by Chris Burnell: https://chrisburnell.com/article/some-eleventy-filters/#markdown-format

import markdownParser from 'markdown-it';

const markdown = markdownParser();

export const markdownFormat = input => {
  // Clipped or Micropub content, or an Obsidian property typed as a list, can arrive as an array, and markdown-it's render() throws on anything but a string.
  if (input == null) return '';
  const string = Array.isArray(input) ? input.join(', ') : String(input);
  return markdown.render(string);
};
