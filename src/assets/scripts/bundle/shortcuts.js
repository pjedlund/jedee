// ⌥L opens the keyboard-shortcuts dialog (partials/shortcuts.njk); Esc and its Close button are native to <dialog>.
const dialog = document.getElementById('shortcuts');

if (!/Mac|iPhone|iPad/.test(navigator.platform)) {
  for (const key of dialog.querySelectorAll('[data-pc]')) key.textContent = key.dataset.pc;
}

// A click on the backdrop closes, like Esc; `closedby="any"` does this natively where supported.
dialog.addEventListener('click', event => {
  const box = dialog.getBoundingClientRect();
  const inside = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
  if (event.target === dialog && !inside) dialog.close();
});

// The footer button only on keyboard-and-mouse devices; phones keep it hidden.
const opener = document.querySelector('[data-shortcuts-open]');
if (opener && matchMedia('(hover: hover) and (pointer: fine)').matches) {
  opener.hidden = false;
  opener.addEventListener('click', () => dialog.showModal());
}

// Only fields that take typed text swallow the shortcuts; a checkbox or button keeps focus after a click and must not.
const typing = 'input:not([type=checkbox], [type=radio], [type=button], [type=submit], [type=reset], [type=range], [type=color], [type=file], [type=image]), textarea, select, [contenteditable]';

document.addEventListener('keydown', event => {
  // event.code, because on a Mac ⌥L arrives as event.key "¬".
  if (event.code !== 'KeyL' || !event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
  if (event.target.closest(typing)) return;
  event.preventDefault();
  if (dialog.open) dialog.close();
  else dialog.showModal();
});
