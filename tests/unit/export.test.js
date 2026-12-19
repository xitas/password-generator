'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Exporter = require('../../assets/js/export.js');

/* Reads a .csv back, as a spreadsheet would. */
function parse(text) {
  const rows = [[]];
  for (const [, quoted, plain, end] of text.matchAll(/(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r\n)/g)) {
    rows[rows.length - 1].push(quoted === undefined ? plain : quoted.replace(/""/g, '"'));
    if (end !== ',') rows.push([]);
  }
  return rows.slice(0, -1);
}

test('.txt has one result per line, exactly as made', () => {
  assert.equal(Exporter.txt(['=a b', '"x",', '0042']), '=a b\n"x",\n0042\n');
  assert.equal(Exporter.txt([]), '');
});

test('.csv is numbered, has a heading, and starts with the UTF-8 mark', () => {
  assert.equal(Exporter.csv(['abc', 'd-e'], 'password'), '\uFEFFnumber,password\r\n1,abc\r\n2,d-e\r\n');
});

test('.csv protects every cell a spreadsheet could run as a formula', () => {
  const risky = ['=1+1', '+1', '-1', '@x', '\tx', '\rx', '=HYPERLINK("http://x","y")'];
  const safe = ['a=1', '1+1', 'x-', '#@', ' =1', "'=1"];
  risky.forEach((v) => assert.equal(Exporter.isRisky(v), true, v));
  safe.forEach((v) => assert.equal(Exporter.isRisky(v), false, v));
  const cells = parse(Exporter.csv([...risky, ...safe], 'password').slice(1)).slice(1).map((row) => row[1]);
  assert.deepEqual(cells, [...risky.map((v) => `'${v}`), ...safe]);
  for (const c of cells) assert.doesNotMatch(c, /^[=+\-@\t\r]/);
});

test('.csv keeps quotes, commas, spaces and other characters', () => {
  const values = ['a"b', 'a,b', 'two words', '""', ',', '§€😀', 'x'];
  assert.deepEqual(parse(Exporter.csv(values, 'password').slice(1)).slice(1), values.map((v, i) => [String(i + 1), v]));
});
