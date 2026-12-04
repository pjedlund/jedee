// The visitor's accent hue: applied before first paint (inlined in <head>, like theme-toggle.js), and the footer's color dots that change it. See the wiki "Base color system".
const storageKey = 'accent-preference';
// The hues on offer (data/accentPicker.js), each with the accent lightness it needs or '' for the default; a stored hue no longer offered is ignored.
const offered = Object.fromEntries('{% for hue in accentPicker.hues %}{{ hue.hue }}:{{ hue.l }}{% if not loop.last %},{% endif %}{% endfor %}'.split(',').map(pair => pair.split(':')));
// ⚠ Without relative colors the accent can't change hue, so neither the stored choice nor the picker applies.
const supported = window.CSS && CSS.supports('color', 'oklch(from red l c h)');

function storedHue() {
  try {
    const hue = localStorage.getItem(storageKey);
    return hue in offered ? hue : '';
  } catch (error) {
    return '';
  }
}

function applyHue(hue) {
  const root = document.documentElement;
  if (hue) root.style.setProperty('--accent-pick', hue);
  else root.style.removeProperty('--accent-pick');
  if (offered[hue]) root.style.setProperty('--accent-pick-l', offered[hue]);
  else root.style.removeProperty('--accent-pick-l');
}

function saveHue(hue) {
  try {
    if (hue) localStorage.setItem(storageKey, hue);
    else localStorage.removeItem(storageKey);
  } catch (error) {
    // not remembered, but this page still shows the choice
  }
}

function reflectHue(picker, hue) {
  const input = picker.querySelector(`input[value="${hue}"]`);
  if (input) input.checked = true;
}

function setUpPicker() {
  const picker = document.getElementById('accent-picker');
  if (!picker) return;
  for (const input of picker.querySelectorAll('input[value]:not([value=""])')) {
    input.style.setProperty('--swatch-h', input.value);
    if (input.dataset.l) input.style.setProperty('--swatch-l', input.dataset.l);
  }
  reflectHue(picker, storedHue());
  picker.addEventListener('change', ({target}) => {
    applyHue(target.value);
    saveHue(target.value);
  });
  picker.hidden = false;
}

if (supported) {
  applyHue(storedHue());
  document.addEventListener('DOMContentLoaded', setUpPicker);
  // Another open tab picked a color or cleared the choice: follow it.
  window.addEventListener('storage', ({key}) => {
    if (key !== storageKey && key !== null) return;
    const hue = storedHue();
    applyHue(hue);
    const picker = document.getElementById('accent-picker');
    if (picker) reflectHue(picker, hue);
  });
}
