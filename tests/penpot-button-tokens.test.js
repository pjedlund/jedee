// Guards the twelve per-theme button colors in the Penpot export: all must be emitted verbatim (not under color.*), or a re-import deletes them and the Button fills break. Run: node --test tests/penpot-button-tokens.test.js

import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { TOKENS_DIR } from '../src/_config/utils/theme.js'

const run = promisify(execFile)
const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const BUILD = resolve(REPO_ROOT, 'src/_config/setup/build-penpot-tokens.js')
const TEMP = await mkdtemp(resolve(tmpdir(), 'penpot-tokens-'))
const OUTPUT = resolve(TEMP, 'penpot/penpot-tokens.dtcg.json')
after(() => rm(TEMP, { recursive: true, force: true }))
const SOURCE = resolve(REPO_ROOT, TOKENS_DIR, 'buttonColors.json')

// Flatten a DTCG set into { 'dotted.token.name': value }.
function flatten(set) {
  const out = {}
  ;(function walk(node, path) {
    for (const [key, value] of Object.entries(node)) {
      if (key.startsWith('$')) continue
      if (value && typeof value === 'object' && '$value' in value) {
        out[[...path, key].join('.')] = value.$value
      } else if (value && typeof value === 'object') {
        walk(value, [...path, key])
      }
    }
  })(set, [])
  return out
}

async function generate() {
  await run('node', [BUILD], { cwd: REPO_ROOT, env: { ...process.env, PENPOT_TOKENS_OUT: OUTPUT } })
  return JSON.parse(await readFile(OUTPUT, 'utf8'))
}

test('every button color in the source survives into the generated theme sets, verbatim', async () => {
  const source = JSON.parse(await readFile(SOURCE, 'utf8'))
  const dtcg = await generate()

  for (const theme of ['light', 'dark']) {
    const expected = source.themes[theme]
    const generated = flatten(dtcg[`theme/${theme}`])

    assert.ok(
      Object.keys(expected).length > 0,
      `buttonColors.json has no ${theme} colors — the guard is empty`
    )

    for (const [name, value] of Object.entries(expected)) {
      assert.equal(
        generated[name],
        value,
        `theme/${theme} is missing ${name} (or its value changed). ` +
          `Importing this file into Penpot would delete that token and break ` +
          `the Button variants bound to it.`
      )
      assert.ok(
        generated[`color.${name}`] === undefined,
        `theme/${theme} emitted ${name} under the color.* prefix. Penpot's ` +
          `existing bindings reference the bare name, so a prefix is a rename ` +
          `— the bound token disappears.`
      )
    }
  }
})

test('the semanticColors entries still DO get the color.* prefix', async () => {
  // The other direction: the button colors are the exception, so if the two loops were merged these would lose their prefix.
  const dtcg = await generate()
  const light = flatten(dtcg['theme/light'])

  assert.ok(light['color.bg'] !== undefined, 'theme/light lost color.bg')
  assert.ok(light['color.text'] !== undefined, 'theme/light lost color.text')
  assert.ok(light['bg'] === undefined, 'theme/light emitted bg without the color.* prefix')
})
