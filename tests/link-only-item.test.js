import {test} from 'node:test';
import assert from 'node:assert/strict';
import {markdownLib} from '../src/_config/plugins/markdown.js';

const render = src => markdownLib.render(src);

test('a list item that is only an outbound link is marked', () => {
  assert.match(render('- [Malachite](https://a.com/1)\n- [Pneumonic](https://a.com/2)'), /<a href="https:\/\/a.com\/1" data-link-only=""/);
  assert.match(render('- [`code`](https://a.com)'), /data-link-only/);
  assert.match(render('1. [a](https://a.com)\n\n2. [b](https://b.com)'), /data-link-only/);
});

test('a list item with words beside its link is not marked', () => {
  for (const src of ['- **[mf2](https://a.com)** — the class vocabulary', '- See [a](https://a.com)', '- [a](https://a.com) and [b](https://b.com)', '- [a](https://a.com).']) {
    assert.doesNotMatch(render(src), /data-link-only/, src);
  }
});

test('internal links and links outside lists are never marked', () => {
  assert.doesNotMatch(render('- [a](/about/)'), /data-link-only/);
  assert.doesNotMatch(render('[a](https://a.com)'), /data-link-only/);
});
