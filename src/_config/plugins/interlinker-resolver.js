// The interlinker's default resolver with one change: a dead link prints as escaped plain text, never as the raw [[wikilink]].

const escapeHTML = value =>
  String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Dead links arrive with href === false only because eleventy.config.js registers the plugin with stubUrl: false.
export const resolveOrPlainText = async link => {
  const text = escapeHTML(link.title ?? link.name);

  if (!link.href) return text;

  const href = link.anchor ? `${link.href}#${link.anchor}` : link.href;
  return `<a href="${href}">${text}</a>`;
};
