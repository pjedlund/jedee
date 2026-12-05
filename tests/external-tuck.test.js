import {test} from 'node:test';
import assert from 'node:assert/strict';
import {markdownLib} from '../src/_config/plugins/markdown.js';

const render = src => markdownLib.renderInline(src);

test('an outbound link followed by a comma or period is marked', () => {
  assert.match(render('[a](https://a.com), b'), /<a href="https:\/\/a.com" data-external-tuck=""/);
  assert.match(render('[a](https://a.com).'), /data-external-tuck/);
});

test('an outbound link followed by a space, bracket or colon is not marked', () => {
  for (const src of ['[a](https://a.com) b', '([a](https://a.com))', '[a](https://a.com): b', '[a](https://a.com)']) {
    assert.doesNotMatch(render(src), /data-external-tuck/, src);
  }
});

test('an internal link is never marked', () => {
  assert.doesNotMatch(render('[a](/about/), b'), /data-external-tuck/);
});
