// The color system's settings must give today's colors back, within one step of 255 per channel. Run: node --test tests/color-system.test.js
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { roleColor, accentColor, offsetColor, shadowInk, colorSystemProperties } from '../src/_config/utils/color-system.js'

const system = JSON.parse(fs.readFileSync(new URL('../src/_includes/themes/jedee/tokens/colorSystem.json', import.meta.url)))
const channels = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
const steps = (a, b) => Math.max(...channels(a).map((v, i) => Math.abs(v - channels(b)[i])))
const close = (got, want, label) => assert.ok(steps(got, want) <= 1, `${label}: ${got}, today ${want}`)

// Today's lean greys (2026-12-04), worked out from variables.css before the system existed.
const TODAY = {
  light: { 'bg-low': '#eaeae8', bg: '#f4f4f2', 'bg-high': '#f9f9f8', 'bg-higher': '#ffffff', 'text-strong': '#495464', text: '#495464', 'text-muted': '#5f6977', 'text-faint': '#9298a1', line: '#d5d6ce', 'line-strong': '#acaeb1' },
  dark: { 'bg-low': '#0c0d10', bg: '#141619', 'bg-high': '#212326', 'bg-higher': '#383b3f', 'text-strong': '#f4f4f2', text: '#c8cacc', 'text-muted': '#a4a6a8', 'text-faint': '#707275', line: '#222423', 'line-strong': '#44484d' }
}

test('every lean grey role matches today in light and dark', () => {
  for (const theme of ['light', 'dark']) for (const [role, want] of Object.entries(TODAY[theme])) close(roleColor(system, role, theme), want, `${theme} ${role}`)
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
  const used = new Set([...css.matchAll(/var\(--((?:l|k|c|hue|alpha)-[a-z-]+|color-base|tint|chroma-cap)\)/g)].map(m => m[1]))
  for (const name of used) assert.ok(name in props, `--${name} is read by variables.css but not written`)
  assert.equal(props['hue-bg-light'], 'var(--hue-paper)')
  assert.equal(props['hue-bg-dark'], 0)
})
