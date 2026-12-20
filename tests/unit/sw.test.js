'use strict';

/*
 * The service worker. Its file list must match the files as they are: when that test fails, run
 * npm run build-sw and commit sw.js. The other tests run the real sw.js with stand-ins for the
 * browser, and check that it only ever keeps the listed files.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const build = require('../../tools/build-sw.js');

const SCOPE = 'https://xitas.github.io/password-generator/';
const source = fs.readFileSync(path.join(build.ROOT, 'sw.js'), 'utf8').replace(/\r\n/g, '\n');
const listed = (block = build.currentBlock()) => vm.runInNewContext(`${block}\n({ VERSION, FILES, EXTRAS_VERSION, EXTRAS })`);
const { VERSION, FILES, EXTRAS_VERSION, EXTRAS } = listed();
const APP = `password-generator.app-${VERSION}`;
const EXTRA = `password-generator.extras-${EXTRAS_VERSION}`;
const addresses = (list) => Object.keys(list).map((file) => SCOPE + file).sort();

/* sw.js running against stand-ins. store: { cache name: Map of address -> body }. */
function startWorker({ store = {}, code = source, offline = false, fails = () => false } = {}) {
  const handlers = {};
  const world = { store, offline, requests: [], skipped: 0, claimed: 0 };
  const caches = {
    keys: async () => Object.keys(store),
    delete: async (name) => delete store[name],
    open: async (name) => {
      store[name] = store[name] || new Map();
      return { put: async (address, response) => { store[name].set(address, await response.text()); } };
    },
    match: async (address, { cacheName }) => (store[cacheName] && store[cacheName].has(address) ? new Response(store[cacheName].get(address)) : undefined)
  };
  const fetch = async (request) => {
    world.requests.push(request.url);
    if (world.offline || fails(request.url)) throw new TypeError('Failed to fetch');
    return new Response(`from the network: ${request.url}`);
  };
  vm.runInNewContext(code, {
    self: {
      registration: { scope: SCOPE }, skipWaiting: () => { world.skipped++; }, clients: { claim: async () => { world.claimed++; } },
      addEventListener: (type, handler) => { handlers[type] = handler; }
    },
    caches, fetch, Request, Response, URL, Blob, AbortController
  });
  /* Sends an event and waits for all the work it starts. Gives the response, if it answered. */
  world.send = async (type, event = {}) => {
    const work = [];
    let answer;
    handlers[type]({ ports: [], ...event, waitUntil: (p) => work.push(p), respondWith: (p) => { answer = Promise.resolve(p); work.push(answer.catch(() => {})); } });
    for (let i = 0; i < work.length; i++) await work[i]; // more can be added meanwhile
    return answer;
  };
  world.get = (url, more = {}) => world.send('fetch', { request: { url, method: 'GET', mode: 'no-cors', ...more } });
  return world;
}

/* A port that notes what the worker posts. */
const makePort = () => {
  const port = { said: [], postMessage: (data) => port.said.push(JSON.parse(JSON.stringify(data))) };
  return port;
};

test('the file list is current (run npm run build-sw and commit sw.js if not)', () => {
  assert.equal(build.currentBlock(), build.filesBlock(), 'sw.js is out of date: run npm run build-sw and commit sw.js');
});

test('it lists everything the page loads, and nothing else', () => {
  const html = fs.readFileSync(path.join(build.ROOT, 'index.html'), 'utf8');
  const loaded = [...html.matchAll(/<(?:script|link)\b[^>]*\b(?:src|href)="([^"]+)"/g)].map((m) => m[1]).filter((file) => !file.startsWith('https:')); // not the canonical address
  assert.ok(loaded.length > 15);
  for (const file of loaded) assert.ok(file in FILES, file);
  const app = fs.readFileSync(path.join(build.ROOT, 'assets/js/app.js'), 'utf8');
  assert.match(app, /\['core', 'language-common', 'language-en'\]\.map\(\(name\) => `assets\/js\/vendor\/zxcvbn-ts\/\$\{name\}\.js`\)/);
  assert.deepEqual(Object.keys(EXTRAS), ['assets/js/vendor/qrcode-generator/qrcode.js',
    ...['core', 'language-common', 'language-en'].map((name) => `assets/js/vendor/zxcvbn-ts/${name}.js`)]);
  for (const file of Object.keys(FILES)) assert.match(file, /^(index\.html|manifest\.webmanifest|assets\/(css|js|icons)\/[\w/-]+\.(css|js|ico|svg|png))$/);
  assert.ok(!Object.keys(FILES).some((file) => file.includes('vendor/')));
  // The picture for link previews, and files for search engines, are not part of the app.
  for (const file of ['og-image.png', 'robots.txt', 'sitemap.xml']) assert.ok(!(file in FILES) && fs.existsSync(path.join(build.ROOT, file)), file);
});

test('a changed file changes the version; line ends alone do not', (t) => {
  const copy = fs.mkdtempSync(path.join(os.tmpdir(), 'password-generator-'));
  t.after(() => fs.rmSync(copy, { recursive: true, force: true }));
  for (const file of [...build.files(), ...build.extras(), 'sw.js']) {
    fs.mkdirSync(path.dirname(path.join(copy, file)), { recursive: true });
    fs.copyFileSync(path.join(build.ROOT, file), path.join(copy, file));
  }
  const app = path.join(copy, 'assets/js/app.js');
  fs.writeFileSync(app, fs.readFileSync(app, 'utf8').replace(/\r?\n/g, '\r\n'));
  assert.equal(build.filesBlock(copy), build.filesBlock());
  fs.appendFileSync(app, '// changed\n');
  assert.equal(build.writeBlock(copy), true);
  assert.equal(build.currentBlock(copy), build.filesBlock(copy));
  assert.equal(build.writeBlock(copy), false);
  const after = listed(build.currentBlock(copy));
  assert.notEqual(after.VERSION, VERSION);
  assert.equal(after.EXTRAS_VERSION, EXTRAS_VERSION); // so the large files are not fetched again
});

test('installing keeps exactly the app\'s files, and waits for the user', async () => {
  const sw = startWorker();
  await sw.send('install');
  assert.deepEqual(Object.keys(sw.store), [APP]);
  assert.deepEqual([...sw.store[APP].keys()].sort(), addresses(FILES));
  assert.equal(sw.skipped, 0);
  await sw.send('message', { data: { type: 'anything' } });
  await sw.send('message', { data: null });
  assert.equal(sw.skipped, 0);
  await sw.send('message', { data: { type: 'skip-waiting' } });
  assert.equal(sw.skipped, 1);

  // With one file missing, it doesn't install at all.
  await assert.rejects(startWorker({ fails: (url) => url.includes('style.css') }).send('install'));
});

test('activating deletes this app\'s old caches, and no other app\'s', async () => {
  const other = { 'pixel-peek.app-1': new Map(), 'quick-qr-2': new Map(), 'password-generator-other': new Map() };
  const sw = startWorker({ store: { [APP]: new Map(), [EXTRA]: new Map(), 'password-generator.app-old': new Map(), 'password-generator.extras-old': new Map(), ...other } });
  await sw.send('activate');
  assert.deepEqual(Object.keys(sw.store).sort(), [APP, EXTRA, ...Object.keys(other)].sort());
  assert.equal(sw.claimed, 1);
});

test('whatever is requested, only listed files are ever kept', async () => {
  const sw = startWorker();
  await sw.send('install');
  const others = ['README.md', 'sw.js', 'assets/js/app.js.map', 'assets/js/vendor/other.js', 'toString', '__proto__', 'assets/js/../../secret', '?password=hunter2'];
  for (const address of [...others.map((o) => SCOPE + o), 'https://xitas.github.io/quick-qr/index.html', 'https://xitas.github.io/', 'https://example.com/password-generator/index.html']) {
    assert.equal(await sw.get(address), undefined, address); // not answered: the browser does what it always does
  }
  assert.equal(await sw.get(`${SCOPE}index.html`, { method: 'POST' }), undefined);
  for (const file of [...Object.keys(FILES), ...Object.keys(EXTRAS)]) {
    for (const query of ['', '?mode=check', '?password=hunter2']) assert.equal((await sw.get(SCOPE + file + query)).status, 200, file);
  }
  await sw.get(`${SCOPE}?mode=check`, { mode: 'navigate' });
  assert.deepEqual(Object.keys(sw.store).sort(), [APP, EXTRA]);
  assert.deepEqual([...sw.store[APP].keys()].sort(), addresses(FILES));
  assert.deepEqual([...sw.store[EXTRA].keys()].sort(), addresses(EXTRAS));
  assert.ok(!JSON.stringify(Object.values(sw.store).map((m) => [...m])).includes('hunter2'));
  assert.doesNotMatch(source.replace(/\/\*[\s\S]*?\*\//g, ''), /formData|\.json\(|indexedDB|localStorage|importScripts/);
});

test('offline, the app and the extras used before are served, and nothing else', async () => {
  const sw = startWorker();
  await sw.send('install');
  const [first, second] = Object.keys(EXTRAS);
  await sw.get(SCOPE + first);
  sw.offline = true;
  sw.requests.length = 0;
  for (const address of [SCOPE, `${SCOPE}?mode=passphrase`, `${SCOPE}index.html`]) {
    assert.match(await (await sw.get(address, { mode: 'navigate' })).text(), /index\.html\?v=/);
  }
  for (const file of [...Object.keys(FILES), first]) assert.equal((await sw.get(SCOPE + file)).status, 200);
  assert.deepEqual(sw.requests, []); // all from the cache
  await assert.rejects(sw.get(SCOPE + second), /Failed to fetch/);
});

test('"save-extras" keeps every extra, with progress; a failure says so', async () => {
  const sw = startWorker({ fails: (url) => url.includes('language-en') });
  const total = Object.values(EXTRAS).reduce((sum, { size }) => sum + size, 0);
  let port = makePort();
  await sw.send('message', { data: { type: 'save-extras' }, ports: [port] });
  assert.deepEqual(port.said.at(-1), { end: 'failed' });
  assert.equal(sw.store[EXTRA].size, 3); // complete files stay

  const online = startWorker({ store: sw.store });
  port = makePort();
  await online.send('message', { data: { type: 'save-extras' }, ports: [port] });
  assert.deepEqual(port.said.at(-1), { end: 'saved' });
  assert.equal(online.requests.length, 1); // only the missing one
  const progress = port.said.slice(0, -1);
  assert.ok(progress.length > 0 && progress.every((p, i) => p.total === total && p.saved <= total && (i === 0 || p.saved >= progress[i - 1].saved)));
  assert.deepEqual([...online.store[EXTRA].keys()].sort(), addresses(EXTRAS));

  port = makePort();
  await online.send('message', { data: { type: 'extras-state' }, ports: [port] });
  assert.deepEqual(port.said, [{ missing: [], total, saved: total }]);
});

test('cancelling keeps no half file', async () => {
  const sw = startWorker();
  const port = makePort();
  const post = port.postMessage;
  port.postMessage = (data) => { post(data); if (data.saved) port.onmessage({ data: 'cancel' }); };
  await sw.send('message', { data: { type: 'save-extras' }, ports: [port] });
  assert.deepEqual(port.said.at(-1), { end: 'cancelled' });
  assert.equal((sw.store[EXTRA] || new Map()).size, 0);
  assert.equal(sw.requests.length, 1);
});

test('extras the page loaded before the worker was there are kept, and only listed ones', async () => {
  const sw = startWorker();
  const files = [Object.keys(EXTRAS)[1], 'README.md', 'index.html'];
  await sw.send('message', { data: { type: 'extras-used', files } });
  assert.deepEqual([...sw.store[EXTRA].keys()], [SCOPE + files[0]]);
  await sw.send('message', { data: { type: 'extras-used' } });
  assert.equal(sw.store[EXTRA].size, 1);
});

test('an update with changed extras fetches again the ones that were saved, and still installs if it can\'t', async () => {
  const [one, two] = Object.keys(EXTRAS);
  const old = () => ({ 'password-generator.extras-old': new Map([[SCOPE + one, 'old']]) });
  const sw = startWorker({ store: old() });
  await sw.send('install');
  assert.deepEqual([...sw.store[EXTRA].keys()], [SCOPE + one]);
  assert.equal(sw.store[EXTRA].has(SCOPE + two), false);
  await sw.send('activate');
  assert.deepEqual(Object.keys(sw.store).sort(), [APP, EXTRA]);
  await startWorker({ store: old(), fails: (url) => url.includes('vendor') }).send('install');
});
