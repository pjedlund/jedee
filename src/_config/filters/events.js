/** Event dates against build time, so an event moves from Upcoming to Past only on a rebuild; it stays upcoming until its `end` (or `start`), cancelled or not. */

/** True while event.end (or event.start, if no end) is at/after build time. */
export const isUpcoming = event => {
  const boundary = event && (event.end || event.start);
  if (!boundary) return false;
  return new Date(boundary) >= new Date();
};

export const isPast = event => !isUpcoming(event);

/** Upcoming and past events for events.njk. */
export const filterUpcoming = posts => posts.filter(p => isUpcoming(p.data.event));
export const filterPast = posts => posts.filter(p => isPast(p.data.event));

/** byCategory() gives newest-published first, so the page sorts by event.start: soonest first for upcoming, latest first for past. */
export const sortByStartAsc = posts =>
  posts.toSorted((a, b) => new Date(a.data.event.start) - new Date(b.data.event.start));
export const sortByStartDesc = posts =>
  posts.toSorted((a, b) => new Date(b.data.event.start) - new Date(a.data.event.start));
