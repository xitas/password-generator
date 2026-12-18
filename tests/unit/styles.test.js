'use strict';

/* The stylesheet: every color is a variable, defined once for light and once for dark. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..', '..');
const css = fs.readFileSync(path.join(root, 'assets', 'css', 'style.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/* The variable blocks at the top, and the rest of the stylesheet. */
function split() {
  const blocks = [];
  let rest = css.trimStart();
  for (;;) {
    const m = rest.match(/^((?:@media[^{]*\{\s*)?(?::root(?:\[[^\]]*\])?)\s*\{)([^}]*)\}\s*(\}\s*)?/);
    if (!m || !/--[\w-]+\s*:\s*#/.test(m[2])) break;
    blocks.push({ selector: m[1].replace(/\s+/g, ' ').trim(), body: m[2] });
    rest = rest.slice(m[0].length);
  }
  return { blocks, rest };
}

const vars = (body) => Object.fromEntries([...body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));

// All CSS named colors, so a word like "red" can't slip through.
const NAMED = ('aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood ' +
  'cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen ' +
  'darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray ' +
  'darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia ' +
  'gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender ' +
  'lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink ' +
  'lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon ' +
  'mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise ' +
  'mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid ' +
  'palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red ' +
  'rosybrown royalblue saddlebrown salmon seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen ' +
  'steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen').split(' ');

test('the stylesheet starts with one light and one dark block of color variables', () => {
  const { blocks } = split();
  assert.equal(blocks.length, 2, blocks.map((b) => b.selector).join(' | '));
  const [light, dark] = blocks.map((b) => vars(b.body));
  const colors = (v) => Object.keys(v).filter((k) => v[k].startsWith('#')).sort();
  assert.deepEqual(colors(dark), colors(light), 'both blocks define the same colors');
  assert.ok(colors(light).length >= 8);
});

test('no literal color appears below the variable blocks', () => {
  const { rest } = split();
  assert.doesNotMatch(rest, /#[0-9a-f]{3,8}\b/i, 'hex color');
  assert.doesNotMatch(rest, /\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix|light-dark)\(/i, 'color function');
  const words = new Set(rest.toLowerCase().match(/[a-z][a-z-]*/g)); // white-space is not white
  assert.deepEqual(NAMED.filter((n) => words.has(n)), [], 'named color');
  assert.doesNotMatch(rest, /\bfilter\s*:/, 'filters change colors too');
});

test('only grays: every color has equal red, green and blue, and none is pure black', () => {
  for (const block of split().blocks) {
    for (const [name, value] of Object.entries(vars(block.body))) {
      if (!value.startsWith('#')) continue;
      const hex = value.length === 4 ? value.replace(/[0-9a-f]/gi, (c) => c + c) : value;
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
      assert.ok(r === g && g === b, `${name}: ${value} is not a gray`);
      assert.notEqual(r, 0, `${name}: pure black`);
    }
  }
});

test('index.html sets no colors of its own', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.doesNotMatch(html, /\bstyle\s*=/i);
  assert.doesNotMatch(html, /#[0-9a-f]{6}\b|\brgba?\(/i);
});
