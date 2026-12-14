// Site search: fetches /search.json on first open and filters it in the browser; a plain substring scan is fast enough, so no search library.

const toggle = document.querySelector('#search-toggle');
const panel = document.querySelector('#search-panel');
const input = document.querySelector('#search-input');
const clear = document.querySelector('#search-clear');
const results = document.querySelector('#search-results');
const more = document.querySelector('#search-more');
const root = document.querySelector('.site-search');
// Copy lives in meta.js and arrives on data attributes, so there is one source of truth for it.
const copy = {more: more.dataset.more, empty: more.dataset.empty};

const LIMIT = 8;
let indexRequest = null;
let active = -1;

// One shared request: a keystroke before it lands waits for it instead of searching nothing. A failed load is retried on the next keystroke or open.
const loadIndex = () =>
  (indexRequest ??= fetch('/search.json')
    .then(response => response.json())
    .then(data => data.search)
    .catch(() => {
      indexRequest = null;
      return [];
    }));

const iconFor = type => {
  const template = document.querySelector(`[data-search-icon="${type}"]`) || document.querySelector('[data-search-icon="page"]');
  return template ? template.content.cloneNode(true) : document.createDocumentFragment();
};

// Drops accents, as the index does (search-index.js), so "agren" and "ågren" both find Ågren.
const fold = text => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

// Title and searchTerms matches rank above body-only matches; newest first within each group.
const rank = (entries, query) => {
  const titled = entry => fold(`${entry.title} ${entry.terms || ''}`).includes(query);
  return entries.sort((a, b) => titled(b) - titled(a) || b.date - a.date);
};

const search = (index, query) => {
  const terms = fold(query).split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  return rank(index.filter(entry => terms.every(term => entry.keywords.includes(term))), fold(query));
};

const row = (entry, position) => {
  const li = document.createElement('li');
  li.className = 'search-result';
  li.id = `search-result-${position}`;
  li.setAttribute('role', 'option');
  li.setAttribute('aria-selected', 'false');

  const link = document.createElement('a');
  link.href = entry.url;
  link.appendChild(iconFor(entry.type));

  const title = document.createElement('span');
  title.className = 'search-result-title';
  title.textContent = entry.title;
  link.appendChild(title);

  // An entry with neither body nor summary line has no text: leave the element out rather than render an empty gap.
  if (entry.text) {
    const text = document.createElement('span');
    text.className = 'search-result-text';
    text.textContent = entry.text;
    link.appendChild(text);
  }

  li.appendChild(link);
  return li;
};

const setActive = next => {
  const items = [...results.children];
  if (!items.length) return;
  active = (next + items.length) % items.length;
  items.forEach((item, i) => item.setAttribute('aria-selected', String(i === active)));
  input.setAttribute('aria-activedescendant', items[active].id);
  items[active].scrollIntoView({block: 'nearest'});
};

const render = matches => {
  results.replaceChildren(...matches.slice(0, LIMIT).map(row));
  active = -1;
  input.removeAttribute('aria-activedescendant');
  input.setAttribute('aria-expanded', String(matches.length > 0));

  const extra = matches.length - LIMIT;
  if (!input.value.trim()) more.textContent = '';
  else if (!matches.length) more.textContent = copy.empty;
  else more.textContent = extra > 0 ? `${extra} ${copy.more}` : '';
};

const close = () => {
  toggle.setAttribute('aria-expanded', 'false');
  input.setAttribute('aria-expanded', 'false');
};

const open = async () => {
  toggle.setAttribute('aria-expanded', 'true');
  // Close the mega-menu: both panels anchor to the same header row with the same alignment, so open together they sit on top of each other.
  document.querySelector('[data-menu-toggle]')?.setAttribute('aria-expanded', 'false');
  input.focus();
  await loadIndex();
};

toggle.addEventListener('click', () => {
  if (toggle.getAttribute('aria-expanded') === 'true') close();
  else open();
});

input.addEventListener('input', async () => {
  clear.hidden = !input.value;
  const query = input.value;
  const index = await loadIndex();
  if (query !== input.value) return; // a later keystroke renders its results
  render(query.trim() ? search(index, query) : []);
});

clear.addEventListener('click', () => {
  input.value = '';
  clear.hidden = true;
  render([]);
  input.focus();
});

// Match on event.key, not event.code, which is empty from virtual keyboards and some assistive tech.
panel.addEventListener('keydown', event => {
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    setActive(active + 1);
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    setActive(active - 1);
  } else if (event.key === 'Enter' && active > -1) {
    event.preventDefault();
    results.children[active].querySelector('a').click();
  } else if (event.key === 'Escape') {
    close();
    toggle.focus();
  }
});

// ⌘K / Ctrl+K opens the search from anywhere on the page.
document.addEventListener('keydown', event => {
  if (event.key.toLowerCase() !== 'k' || !(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return;
  event.preventDefault();
  open();
});

document.addEventListener('click', event => {
  if (!root.contains(event.target)) close();
});
