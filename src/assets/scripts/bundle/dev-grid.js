// ⌥G toggles the column grid, ⌥R the rhythm lines (dev-grid.css), Esc turns both off. State lasts for the tab via sessionStorage.
const keys = {KeyG: 'devGrid', KeyR: 'devRhythm'};
const root = document.documentElement;

// The overlay is a real .wrapper, so its feature/popout/content edges are the page's tracks at every width.
const grid = document.createElement('div');
grid.className = 'dev-grid';
grid.innerHTML = '<div class="wrapper"><div class="feature"></div><div class="popout"></div><div data-columns></div></div>';
document.body.append(grid);
const columns = grid.querySelector('[data-columns]');

// Copy the page's content width (97rem wide, 64rem prose) and count the design-file columns that fill it.
const pageWrapper = document.querySelector('main .wrapper');
const wrapperWidth = pageWrapper && getComputedStyle(pageWrapper).getPropertyValue('--wrapper-width').trim();
if (wrapperWidth) grid.firstChild.style.setProperty('--wrapper-width', wrapperWidth);
// data-wide: the page keeps the site's full width, where no .popout or .feature is used, so their lines are hidden.
grid.toggleAttribute('data-wide', !wrapperWidth || wrapperWidth === getComputedStyle(root).getPropertyValue('--wrapper-width').trim());
const probe = document.createElement('div');
probe.style.cssText = `position: absolute; visibility: hidden; inline-size: ${wrapperWidth || 'var(--wrapper-width)'}`;
document.body.append(probe);
const fullWidth = probe.offsetWidth;
probe.remove();
const rem = parseFloat(getComputedStyle(root).fontSize);
const style = getComputedStyle(grid);
const col = parseFloat(style.getPropertyValue('--dev-grid-col'));
const gutter = parseFloat(style.getPropertyValue('--dev-grid-gutter'));
const count = Math.max(1, Math.round((fullWidth / rem + gutter) / (col + gutter)));
grid.style.setProperty('--dev-grid-count', count);
columns.append(...Array.from({length: count}, () => document.createElement('div')));

// data-scaled: the content track is narrower than its full width, so the columns are no longer the design file's.
new ResizeObserver(() => {
  if (!columns.offsetWidth) return;
  grid.toggleAttribute('data-scaled', columns.offsetWidth < fullWidth - 1);
}).observe(columns);

// The rhythm lines run from the top of the page, one per body line-height (dev-grid.css); this only stretches them to the page's full height.
const rhythm = document.createElement('div');
rhythm.className = 'dev-rhythm';
document.body.append(rhythm);
new ResizeObserver(() => {
  rhythm.style.blockSize = `${root.scrollHeight}px`;
}).observe(document.body);

for (const name of Object.values(keys)) {
  if (sessionStorage.getItem(name)) root.dataset[name] = '';
}

// Only fields that take typed text swallow the shortcuts; a checkbox or button keeps focus after a click and must not.
const typing = 'input:not([type=checkbox], [type=radio], [type=button], [type=submit], [type=reset], [type=range], [type=color], [type=file], [type=image]), textarea, select, [contenteditable]';

// Esc turns both off, but only once nothing else is open to close: a dialog, the search, a menu or a text field takes it first.
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || event.defaultPrevented) return;
  if (!Object.values(keys).some(name => name in root.dataset)) return;
  if (event.target.closest(typing)) return;
  if (document.querySelector('dialog[open], [aria-expanded="true"]')) return;
  for (const name of Object.values(keys)) {
    delete root.dataset[name];
    sessionStorage.removeItem(name);
  }
});

document.addEventListener('keydown', event => {
  // event.code, because on a Mac ⌥G arrives as event.key "©".
  const name = keys[event.code];
  if (!name || !event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
  if (event.target.closest(typing)) return;
  event.preventDefault();
  if (name in root.dataset) {
    delete root.dataset[name];
    sessionStorage.removeItem(name);
  } else {
    root.dataset[name] = '';
    sessionStorage.setItem(name, '1');
  }
});
