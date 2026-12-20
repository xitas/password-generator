'use strict';

/*
 * Writes the list of files that sw.js keeps, with a hash of each file's contents and a version
 * made from the hashes. Run it after changing any file of the app; a unit test fails until then.
 * Usage: node tools/build-sw.js [folder]   (or: npm run build-sw)
 */
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const START = '// <files> written by tools/build-sw.js; do not edit by hand';
const END = '// </files>';
const TEXT = /\.(html|css|js|webmanifest|svg)$/;
const VENDOR = 'assets/js/vendor/';

/* Files under a folder, with forward slashes, sorted. */
function walk(root, folder) {
  return fs.readdirSync(path.join(root, folder), { withFileTypes: true })
    .flatMap((entry) => (entry.isDirectory() ? walk(root, `${folder}/${entry.name}`) : [`${folder}/${entry.name}`]))
    .sort();
}

const scripts = (root) => walk(root, 'assets/js').filter((file) => file.endsWith('.js'));

/* The app itself: everything the page loads at the start, its icons and its manifest. */
const files = (root = ROOT) => ['index.html', 'manifest.webmanifest', 'assets/css/style.css',
  ...scripts(root).filter((file) => !file.startsWith(VENDOR)), ...walk(root, 'assets/icons')];

/* The large files, loaded when Check or a QR code is first used. */
const extras = (root = ROOT) => scripts(root).filter((file) => file.startsWith(VENDOR));

/* With \n line ends in text files, so a Windows checkout gives the same hash as the site. */
function contents(root, file) {
  const data = fs.readFileSync(path.join(root, file));
  return TEXT.test(file) ? Buffer.from(data.toString('utf8').replace(/\r\n/g, '\n')) : data;
}

const sha = (data, length) => crypto.createHash('sha256').update(data).digest('hex').slice(0, length);
const version = (hashes) => sha(JSON.stringify(hashes), 12);

function filesBlock(root = ROOT) {
  const list = Object.fromEntries(files(root).map((file) => [file, sha(contents(root, file), 16)]));
  const extra = Object.fromEntries(extras(root).map((file) => {
    const data = contents(root, file);
    return [file, { hash: sha(data, 16), size: data.length }];
  }));
  return [START,
    `const VERSION = '${version(list)}';`, `const FILES = ${JSON.stringify(list, null, 2)};`,
    `const EXTRAS_VERSION = '${version(extra)}';`, `const EXTRAS = ${JSON.stringify(extra, null, 2)};`,
    END].join('\n');
}

const readWorker = (root) => fs.readFileSync(path.join(root, 'sw.js'), 'utf8').replace(/\r\n/g, '\n');

/* The block as it is in sw.js now. */
function currentBlock(root = ROOT) {
  const worker = readWorker(root);
  const [from, to] = [worker.indexOf(START), worker.indexOf(END)];
  if (from < 0 || to < from) throw new Error('sw.js has no <files> block');
  return worker.slice(from, to + END.length);
}

/* Writes the block into sw.js; true when it changed. */
function writeBlock(root = ROOT) {
  const before = readWorker(root);
  const after = before.replace(currentBlock(root), () => filesBlock(root));
  if (after !== before) fs.writeFileSync(path.join(root, 'sw.js'), after);
  return after !== before;
}

module.exports = { ROOT, files, extras, filesBlock, currentBlock, writeBlock };

if (require.main === module) {
  const root = process.argv[2] ? path.resolve(process.argv[2]) : ROOT;
  console.log(writeBlock(root) ? 'sw.js: new file list written' : 'sw.js: already up to date');
}
