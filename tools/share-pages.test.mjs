import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { sharePage, sitemap } from '../scripts/share-pages.mjs';

// The real homepage, so a change to its title or tags is checked against the place pages.
const home = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
const all = (html, pattern) => [...html.matchAll(pattern)].map(m => m[1]);

test('a place page has one title, one canonical and its own share tags', () => {
  const html = sharePage(home, { id: 'midtown', name: 'Midtown', cam: '0,0,0,48,640' });
  const title = 'Midtown · Sim Atlanta', url = 'https://atlanta.solomon.io/s/midtown/';
  const image = 'https://atlanta.solomon.io/previews/midtown.jpg';
  assert.deepEqual(all(html, /<title>([^<]*)<\/title>/g), [title]);
  assert.deepEqual(all(html, /<link rel="canonical" href="([^"]*)"/g), [url]);
  for (const [key, value] of [['og:url', url], ['og:title', title], ['twitter:title', title], ['og:image', image], ['twitter:image', image]])
    assert.deepEqual(all(html, new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`, 'g')), [value], key);
  assert.ok(!html.includes(home.match(/<title>([^<]*)<\/title>/)[1]), 'homepage title left on the page');
});

test('names are escaped, a page without a camera uses the default picture, a missing tag fails', () => {
  const html = sharePage(home, { id: 'a-b', name: 'A & "B" $&' });
  assert.ok(html.includes('<title>A &amp; &quot;B&quot; $&amp; · Sim Atlanta</title>'));
  assert.ok(html.includes('previews/default.jpg'));
  assert.throws(() => sharePage(home.replace('rel="canonical"', 'rel="other"'), { id: 'x', name: 'X' }), /found 0/);
});

test('the sitemap lists only place pages whose bare URLs open their own camera', () => {
  const pages = new Map([
    ['inman-park', { cam: '3016,-800,0,48,640' }],
    ['midtown', { cam: '565,-3965,-101,55,421' }],
    ['board-edge', { cam: '1800,0,0,48,640' }],
    ['place-without-camera', {}],
    ['view-east', { cam: '3016,-800,0,48,640' }],
  ]);
  assert.deepEqual(all(sitemap(pages, 1800), /<loc>([^<]*)<\/loc>/g), ['/', '/about', '/s/inman-park/']
    .map(path => 'https://atlanta.solomon.io' + path));
});
