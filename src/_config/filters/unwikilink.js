// Strips [[wikilink]] brackets for display, keeping the label: "[[Target|Display]]" gives "Display"; lists map, other values pass through.

const stripOne = value => {
  if (typeof value !== 'string') return value;
  return value.replace(/\[\[([^\]]+)\]\]/g, (_match, inner) => inner.split('|').pop().trim());
};

export const unwikilink = value =>
  Array.isArray(value) ? value.map(stripOne) : stripOne(value);
