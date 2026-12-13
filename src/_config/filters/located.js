/** The posts with lat and lon in front matter, newest first, for the place-map overview; a filter because selectattr can't reach "data.lat". */
export const located = (posts) => posts.filter((p) => p.data.lat && p.data.lon).reverse();
