'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const qrcode = require('../../assets/js/vendor/qrcode-generator/qrcode.js');
const Qr = require('../../assets/js/qr.js');
const golden = require('../fixtures/golden.json');
const { readMatrix } = require('../helpers/qr.js');

const decode = (text) => readMatrix(Qr.matrix(qrcode, text), Qr.QUIET);

test('a QR code decodes to exactly the text', () => {
  const texts = ['a', '0000', '012345', 'kT9#vLq2!xWm7$Rb4&Zp', 'Correct-Horse-Battery-Staple-42', 'with spaces  and two', ' starts and ends ',
    '<b>&amp;"\'\\`', 'ünï€ 日本 🔒', 'http://example.com', 'WIFI:S:x;;', 'A'.repeat(64), '🔒'.repeat(64), 'abcdefghij-'.repeat(15)];
  for (const text of texts) assert.equal(decode(text), text);
});

test('the results recorded for the page decode exactly', () => {
  const texts = [...new Set(JSON.stringify(golden).match(/"(?:password|passphrase|pin|pronounceable|value|text|output)":"(?:[^"\\]|\\.)+"/g).map((m) => Object.values(JSON.parse(`{${m}}`))[0]))];
  assert.ok(texts.length >= 50, `${texts.length} texts`);
  for (const text of texts.slice(0, 150)) assert.equal(decode(text), text);
});

test('the SVG path draws exactly the dark modules', () => {
  const rows = Qr.matrix(qrcode, 'kT9#vLq2!xWm7$Rb4&Zp');
  const drawn = rows.map((row) => row.map(() => false));
  for (const [, x, y, run, back] of Qr.svgPath(rows).matchAll(/M(\d+) (\d+)h(\d+)v1h-(\d+)z/g)) {
    assert.equal(run, back);
    for (let i = 0; i < Number(run); i++) drawn[y][Number(x) + i] = true;
  }
  assert.deepEqual(drawn, rows);
});
