'use strict';

/*
 * Writes assets/js/wordlists/eff-long.js and eff-short.js from EFF's official files.
 * Download them first; a file whose SHA-256 differs from the one recorded here is refused.
 * Usage: node tools/build-wordlists.js <folder with the two .txt files>
 */
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const LISTS = [
  {
    out: 'eff-long.js', name: 'WordlistLong', title: 'EFF\'s long word list, 7,776 words', count: 7776,
    url: 'https://www.eff.org/files/2016/07/18/eff_large_wordlist.txt',
    sha256: 'addd35536511597a02fa0a9ff1e5284677b8883b83e986e43f15a3db996b903e'
  },
  {
    out: 'eff-short.js', name: 'WordlistShort', title: 'EFF\'s first short word list, 1,296 words of 3 to 5 letters', count: 1296,
    url: 'https://www.eff.org/files/2016/09/08/eff_short_wordlist_1.txt',
    sha256: '8f5ca830b8bffb6fe39c9736c024a00a6a6411adb3f83a9be8bfeeb6e067ae69'
  }
];

function build(folder) {
  for (const list of LISTS) {
    const raw = fs.readFileSync(path.join(folder, path.basename(list.url)));
    const sha256 = crypto.createHash('sha256').update(raw).digest('hex');
    if (sha256 !== list.sha256) throw new Error(`${path.basename(list.url)}: SHA-256 is ${sha256}, expected ${list.sha256}`);
    const words = raw.toString('utf8').trim().split('\n').map((line) => line.split('\t')[1]);
    const lines = [];
    for (const w of words) {
      if (lines.length && lines[lines.length - 1].length + w.length < 110) lines[lines.length - 1] += ' ' + w;
      else lines.push(w);
    }
    const js = `/*
 * ${list.name}: ${list.title}, as an array in EFF's order.
 * By the Electronic Frontier Foundation, licensed under CC BY 4.0; see LICENSE.txt here.
 * Source: ${list.url}
 * SHA-256 of that file: ${list.sha256}
 * Change: only the words are kept, without the dice numbers. Written by tools/build-wordlists.js.
 */
const ${list.name} = (
${lines.map((l, i) => `  '${l}${i < lines.length - 1 ? " ' +" : "'"}`).join('\n')}
).split(' ');

if (typeof module !== 'undefined' && module.exports) module.exports = ${list.name};
`;
    fs.writeFileSync(path.join(__dirname, '..', 'assets', 'js', 'wordlists', list.out), js);
    console.log(`${list.out}: ${words.length} words`);
  }
}

module.exports = { LISTS };
if (require.main === module) build(path.resolve(process.argv[2] || '.'));
