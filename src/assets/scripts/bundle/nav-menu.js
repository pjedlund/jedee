// The main menu: one disclosure button that drops the post-type panel from the header; without this script the panel is a plain list of links. Pattern: Manuel Matuzović, https://web.dev/website-navigation/ and the Web Accessibility Cookbook.

// Target the main nav by id, not the first <nav> on the page: the breadcrumb (partials/breadcrumb.njk) is a <nav> that precedes this one in the DOM.
const nav = document.querySelector('#mainnav');
const list = nav.querySelector('ul');
const menuClone = document.querySelector('#menu-template').content.cloneNode(true);
const buttonMenu = menuClone.querySelector('button[data-menu-toggle]');

// nav-menu-cls.css hides the panel while JS is on, so it can't flash open; from here aria-expanded opens and closes it.
list.style.setProperty('display', 'grid');

buttonMenu.addEventListener('click', () => {
  const isOpen = buttonMenu.getAttribute('aria-expanded') === 'true';
  buttonMenu.setAttribute('aria-expanded', String(!isOpen));
  // Both panels anchor to the same header row with the same alignment, so open together they overlap.
  if (!isOpen) document.querySelector('#search-toggle')?.setAttribute('aria-expanded', 'false');
});

const closeMenu = () => {
  buttonMenu.setAttribute('aria-expanded', 'false');
};

// Close on Escape and return focus to the trigger; match event.key, not event.code, which is empty from virtual keyboards and some assistive tech.
nav.addEventListener('keyup', event => {
  if (event.key === 'Escape') {
    closeMenu();
    buttonMenu.focus();
  }
});

// close on click outside the nav
document.addEventListener('click', event => {
  if (!nav.contains(event.target)) {
    closeMenu();
  }
});

// avoid the panel flashing on page load
document.addEventListener('DOMContentLoaded', () => {
  setTimeout(() => {
    list.removeAttribute('data-no-flash');
  }, 100);
});

nav.insertBefore(menuClone, list);
