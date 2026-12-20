// The color system's settings must give today's colors back, within one step of 255 per channel. Run: node --test tests/color-system.test.js
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { roleColor, accentColor, offsetColor, shadowInk, colorSystemProperties, rampColor, greyColor, mixHex, pickerHues, contrast, roleColor as surface } from '../src/_config/utils/color-system.js'

const system = JSON.parse(fs.readFileSync(new URL('../src/_includes/themes/jedee/tokens/colorSystem.json', import.meta.url)))
const channels = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
const steps = (a, b) => Math.max(...channels(a).map((v, i) => Math.abs(v - channels(b)[i])))
const close = (got, want, label) => assert.ok(steps(got, want) <= 1, `${label}: ${got}, today ${want}`)

// Today's lean greys (2026-12-04), worked out from variables.css before the system existed.
const TODAY = {
  light: { 'bg-low': '#eaeae8', bg: '#f4f4f2', 'bg-high': '#f9f9f8', 'bg-higher': '#ffffff', 'text-strong': '#495464', text: '#495464', 'text-muted': '#5f6977', 'text-faint': '#9298a1', line: '#d5d6ce', 'line-strong': '#acaeb1' },
  dark: { 'bg-low': '#0c0d10', bg: '#141619', 'bg-high': '#212326', 'bg-higher': '#25282b', 'text-strong': '#f4f4f2', text: '#c8cacc', 'text-muted': '#a4a6a8', 'text-faint': '#707275', line: '#222423', 'line-strong': '#44484d' }
}

test('every lean grey role matches today in light and dark', () => {
  for (const theme of ['light', 'dark']) for (const [role, want] of Object.entries(TODAY[theme])) close(roleColor(system, role, theme), want, `${theme} ${role}`)
})

test('text-dimmed is the faintest readable text: 4.5:1 on the page, fainter than muted', () => {
  for (const theme of ['light', 'dark']) {
    const bg = roleColor(system, 'bg', theme), dimmed = roleColor(system, 'text-dimmed', theme)
    const ratio = contrast(dimmed, bg)
    assert.ok(ratio >= 4.5 && ratio < 4.8, `${theme} text-dimmed on bg: ${ratio.toFixed(2)}`)
    assert.ok(ratio < contrast(roleColor(system, 'text-muted', theme), bg), `${theme} text-dimmed is fainter than text-muted`)
  }
})

test('accent and family colors match today', () => {
  close(accentColor(system), '#d0621e', 'accent')
  const want = { red: ['#644b49', '#614d4b', '#d6403a'], green: ['#626449', '#62644e', '#2e9d4f'], blue: ['#245375', '#2f536e', '#3d8ecc'] }
  for (const [name, [color, subdued, vivid]] of Object.entries(want)) {
    const family = system.family[name]
    close(offsetColor(system, family.color), color, name)
    close(offsetColor(system, family.subdued), subdued, `${name} subdued`)
    close(offsetColor(system, family.vivid), vivid, `${name} vivid`)
  }
})

test('light shadow ink matches today', () => {
  const ink = shadowInk(system)
  close(ink.hex, '#414958', 'shadow ink')
  assert.equal(ink.alpha, 0.42)
})

test('every setting the CSS formulas read is written as a custom property', () => {
  const props = colorSystemProperties(system)
  const css = fs.readFileSync(new URL('../src/assets/css/global/base/variables.css', import.meta.url), 'utf8')
  const used = new Set([...css.matchAll(/var\(--((?:l|k|c|hue|alpha)-[a-z0-9-]+|color-base|tint|chroma-cap)\)/g)].map(m => m[1]))
  for (const name of used) assert.ok(name in props, `--${name} is read by variables.css but not written`)
  const fixedUsed = new Set()
  for (const file of fs.readdirSync(new URL('../src/assets/css/local/', import.meta.url))) {
    for (const m of fs.readFileSync(new URL(`../src/assets/css/local/${file}`, import.meta.url), 'utf8').matchAll(/var\(--(color-fixed-[a-z0-9-]+)\)/g)) fixedUsed.add(m[1])
  }
  assert.ok(fixedUsed.size > 0, 'no fixed colors found in the local CSS')
  for (const theme of ['jedee', 'sample']) {
    const themed = colorSystemProperties(JSON.parse(fs.readFileSync(new URL(`../src/_includes/themes/${theme}/tokens/colorSystem.json`, import.meta.url))))
    for (const name of [...used, ...fixedUsed]) assert.ok(name in themed, `the ${theme} theme has no --${name}`)
  }
  assert.equal(props['hue-bg-light'], 'var(--hue-paper)')
  assert.equal(props['hue-bg-dark'], 0)
})

test('the gray and accent ramps and the slate greys match today', () => {
  const want = {
    gray: { 100: '#f7f8fb', 200: '#e3e5e7', 300: '#acaeb1', 400: '#7d8085', 500: '#606368', 600: '#44484d', 700: '#383b3f', 800: '#2b2e32', 900: '#141619' },
    accent: { 400: '#f68f5a', 500: '#d0621e', 600: '#a73c00' }
  }
  for (const [ramp, stepsWanted] of Object.entries(want)) for (const [step, hex] of Object.entries(stepsWanted)) close(rampColor(system, ramp, step), hex, `${ramp}-${step}`)
  for (const [name, hex] of Object.entries({ 'base-dark': '#bbbfca', 'base-light': '#dddee8', 'base-subdued': '#576374' })) close(greyColor(system, name), hex, name)
})

test('mixHex works like color-mix(in oklab)', () => {
  assert.equal(mixHex('#000000', 100, '#ffffff'), '#000000')
  assert.equal(mixHex('#000000', 0, '#ffffff'), '#ffffff')
  close(mixHex('#495464', 90, '#f4f4f2'), '#586371', 'default button hover')
})

// Fails after a colorSystem.json edit until `npm run colors` has rewritten the token files.
test('the color token files on disk are what colorSystem.json gives', async () => {
  const { computedColorTokens } = await import('../src/_config/utils/color-tokens.js')
  const { loadTokens } = await import('../src/_config/utils/theme.js')
  for (const [file, tokens] of Object.entries(computedColorTokens())) assert.deepEqual(tokens, loadTokens(`${file}.json`), file)
})

test('the accent picker offers only hues that pass the contrast check', () => {
  const offered = pickerHues(system)
  assert.deepEqual(offered.map(hue => hue.name), ['red', 'green', 'blue', 'violet', 'purple', 'pink'], 'teal misses 4.5:1 as light accent text; green passes at its own lightness')
  for (const {name, accent, text} of offered) {
    for (const bg of ['bg-low', 'bg', 'bg-high', 'bg-higher']) {
      assert.ok(contrast(text, surface(system, bg, 'light')) >= 4.5, `${name} text on light ${bg}`)
      assert.ok(contrast(accent, surface(system, bg, 'light')) >= 3, `${name} graphic on light ${bg}`)
    }
    for (const bg of ['bg-low', 'bg']) assert.ok(contrast(accent, surface(system, bg, 'dark')) >= 4.5, `${name} text on dark ${bg}`)
    assert.ok(contrast(accent, surface(system, 'bg-high', 'dark')) >= 3, `${name} graphic on dark bg-high`)
  }
  assert.deepEqual(pickerHues({ ...system, picker: undefined }), [], 'no picker settings, no hues')
})

