'use strict';

/* Link previews and search engines: the tags, the picture, the structured data, robots and sitemap. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PNG } = require('pngjs');

const root = path.join(__dirname, '..', '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n');
const URL_ = 'https://xitas.github.io/password-generator/';
const html = read('index.html');
const meta = (name) => (html.match(new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)">`)) || [])[1];

test('the link preview is complete, with full addresses', () => {
  assert.equal(meta('og:title'), 'Password Generator');
  assert.equal(meta('og:description'), meta('description'));
  assert.equal(meta('og:type'), 'website');
  assert.equal(meta('og:url'), URL_);
  assert.equal(meta('og:image'), `${URL_}og-image.png`);
  assert.ok(meta('og:image:alt').length > 40);
  assert.equal(meta('twitter:card'), 'summary_large_image');
  assert.ok(html.includes(`<link rel="canonical" href="${URL_}">`));
  const { width, height } = PNG.sync.read(fs.readFileSync(path.join(root, 'og-image.png')));
  assert.deepEqual([width, height], [1200, 630]);
  assert.deepEqual([meta('og:image:width'), meta('og:image:height')], ['1200', '630']);
});

test('the structured data is valid and says the same as the page', () => {
  const data = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  assert.equal(data['@context'], 'https://schema.org');
  assert.equal(data['@type'], 'WebApplication');
  assert.deepEqual([data.name, data.url, data.description, data.image], [meta('og:title'), URL_, meta('description'), meta('og:image')]);
  assert.equal(data.license, 'https://polyformproject.org/licenses/noncommercial/1.0.0');
});

test('robots.txt allows everything and names the sitemap, which lists the page', () => {
  assert.equal(read('robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${URL_}sitemap.xml\n`);
  assert.deepEqual([...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]), [URL_]);
});
