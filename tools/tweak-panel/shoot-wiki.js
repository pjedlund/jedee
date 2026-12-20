// Shoots the tweak panel for the wiki page "Tuning in the browser", light and dark. Run with npm start and npm run tweaks going: node tools/tweak-panel/shoot-wiki.js
import puppeteer from 'puppeteer';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const chromePath = process.env.PA11Y_CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const dest = 'src/assets/images/wiki';
// ⚠ Shots go to a temporary folder first: a PNG landing in src/ makes the dev server rebuild and reload the page mid-shoot.
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'tweak-shots-'));
for (const scheme of ['light', 'dark']) {
  // A fresh browser per theme: a second page in the same one loaded half-styled.
  const browser = await puppeteer.launch({executablePath: chromePath, headless: 'new'});
  const page = await browser.newPage();
  await page.setViewport({width: 1440, height: 900, deviceScaleFactor: 2});
  await page.emulateMediaFeatures([{name: 'prefers-color-scheme', value: scheme}, {name: 'prefers-reduced-motion', value: 'reduce'}]);
  await page.goto('http://localhost:8090/wiki/tuning-in-the-browser/', {waitUntil: 'load'});
  await page.waitForFunction(() => document.querySelector('#tweak-panel-host')?.shadowRoot?.querySelector('.toggle') && document.getElementById('where-the-values-go'));
  // The site's stylesheet can arrive after load; wait until the body is in the site's font.
  await page.waitForFunction(() => getComputedStyle(document.body).fontFamily.includes('Source'), {timeout: 60000});
  await page.evaluate(() => Promise.all(['400 16px "Source Sans"', '700 16px "Source Serif"', '400 16px "Source Code Pro"'].map(f => document.fonts.load(f))).then(() => document.fonts.ready));
  await new Promise(r => setTimeout(r, 1000));
  // Open the panel, pick the "Where the values go" heading, and scroll it into the upper part of the window.
  const clip = await page.evaluate(async () => {
    const sr = document.querySelector('#tweak-panel-host').shadowRoot;
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const h = document.getElementById('where-the-values-go');
    scrollTo({top: h.getBoundingClientRect().top + scrollY - 140, behavior: 'instant'});
    await wait(300);
    sr.querySelector('.toggle').click();
    sr.querySelector('[data-tab=pick]').click();
    sr.querySelector('.pick').click();
    h.dispatchEvent(new MouseEvent('click', {bubbles: true, cancelable: true}));
    await wait(800);
    sr.querySelector('.body').scrollTop = 0;
    const left = Math.max(0, Math.floor(h.getBoundingClientRect().left) - 48);
    // Top and bottom edges fall in the gaps between blocks, so no line of text is cut.
    const box = el => { const r = el.getBoundingClientRect(); return {top: r.top + scrollY, bottom: r.bottom + scrollY}; };
    const prev = h.previousElementSibling;
    const top = Math.round(prev ? box(prev).bottom + Math.min(16, (box(h).top - box(prev).bottom) / 4) : box(h).top - 140);
    let bottom = top + 600;
    for (let el = h; el; el = el.nextElementSibling) {
      const b = box(el);
      if (b.bottom > top + innerHeight) break;
      const next = el.nextElementSibling;
      bottom = b.bottom + (next ? Math.min(24, (box(next).top - b.bottom) / 2) : 24);
    }
    return {x: left, y: top, width: innerWidth - left, height: Math.round(bottom - top)};
  });
  // The window is resized to the cut, so the panel's footer sits at the bottom of the picture.
  await page.setViewport({width: 1440, height: clip.height, deviceScaleFactor: 2});
  await page.evaluate(async y => {
    scrollTo({top: y, behavior: 'instant'});
    await new Promise(r => setTimeout(r, 500));
    document.querySelector('#tweak-panel-host').shadowRoot.querySelector('.body').scrollTop = 0;
  }, clip.y);
  const sfx = scheme === 'dark' ? '-dark' : '';
  await page.screenshot({path: `${out}/tweak-panel-pick${sfx}.png`, clip});
  // The Adjust tab with Colors open, showing the tokens the picked heading uses.
  await page.evaluate(async () => {
    const sr = document.querySelector('#tweak-panel-host').shadowRoot;
    sr.querySelector('[data-tab=adjust]').click();
    sr.querySelector('.ramp').open = true;
    await new Promise(r => setTimeout(r, 400));
    sr.querySelector('.body').scrollTop = 0;
  });
  await page.screenshot({path: `${out}/tweak-panel-adjust${sfx}.png`, clip});
  console.log(scheme, clip);
  await browser.close();
}
for (const f of fs.readdirSync(out)) fs.copyFileSync(path.join(out, f), path.join(dest, f));
