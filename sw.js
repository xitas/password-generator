/*
 * Service worker: keeps the app's own files, so it works offline. Registered by
 * assets/js/pwa-view.js over https or on localhost only; from file:// there is none.
 *
 * It never sees a password: what is made, typed or copied stays in the page and is never part of a
 * request. It answers only for the files listed below, and only ever keeps those.
 *
 * - FILES, the app itself, are all kept when this version installs.
 * - EXTRAS, the large files for Check and QR codes, are kept when they are first used, or all at
 *   once when the page asks ("save-extras", behind Make Check available offline).
 * - Each kind has its own cache, named after its contents, and every name starts with
 *   "password-generator." (all my apps share one origin). Other caches with that start are
 *   deleted when a new version activates. Extras that didn't change are not fetched again.
 * - A new version waits until the user clicks Reload ("skip-waiting"). Nothing reloads by itself.
 *
 * tools/build-sw.js writes the list, with a hash of each file (npm run build-sw). A unit test
 * fails when a file changed without it.
 */
'use strict';

// <files> written by tools/build-sw.js; do not edit by hand
const VERSION = '6ce916fbd604';
const FILES = {
  "index.html": "85c6f684452b8796",
  "manifest.webmanifest": "dbba910f5095b7b0",
  "assets/css/style.css": "c349fcc23f650419",
  "assets/js/app.js": "ec203c58db7f2873",
  "assets/js/batch.js": "aacf51c1cbdfbd44",
  "assets/js/charsets.js": "ac578cea9e096726",
  "assets/js/check.js": "6481f3eed449bd05",
  "assets/js/entropy.js": "cac636d204210176",
  "assets/js/export.js": "68a266d0f06279ba",
  "assets/js/passphrase.js": "b50790a07757f6e1",
  "assets/js/password.js": "c58d0e5bd028692d",
  "assets/js/pin.js": "dc8afb846344acdb",
  "assets/js/pronounceable.js": "cf6daf031811350b",
  "assets/js/pwa-view.js": "0fde57a85ecfa1cb",
  "assets/js/pwa.js": "27afc1ad40d2f871",
  "assets/js/qr.js": "b14052312b5e5618",
  "assets/js/random.js": "f424c7d3ba1554a6",
  "assets/js/rules.js": "ecf55bd6b47adae4",
  "assets/js/settings.js": "80b8a75a8dc132b7",
  "assets/js/wordlists/eff-long.js": "234f851fd9b6ce4a",
  "assets/js/wordlists/eff-short.js": "3a7fe4f5619e632d",
  "assets/icons/apple-touch-icon.png": "c59be4b2df5c0089",
  "assets/icons/favicon.ico": "112f95141ff7d58c",
  "assets/icons/favicon.svg": "547ae3b2924acd29",
  "assets/icons/icon-192.png": "ab2195c678304050",
  "assets/icons/icon-512.png": "d703b7dbe2f05e42",
  "assets/icons/maskable-192.png": "9c857583eb92f04f",
  "assets/icons/maskable-512.png": "8081407b73159edd"
};
const EXTRAS_VERSION = '814a5be647da';
const EXTRAS = {
  "assets/js/vendor/qrcode-generator/qrcode.js": {
    "hash": "79ec86f82856005b",
    "size": 56694
  },
  "assets/js/vendor/zxcvbn-ts/core.js": {
    "hash": "d6f1d29f7e9b89d5",
    "size": 161336
  },
  "assets/js/vendor/zxcvbn-ts/language-common.js": {
    "hash": "4541249ca2e66623",
    "size": 433299
  },
  "assets/js/vendor/zxcvbn-ts/language-en.js": {
    "hash": "8097ebef4edc2ecd",
    "size": 1201803
  }
};
// </files>

const PREFIX = 'password-generator.';
const CACHE = `${PREFIX}app-${VERSION}`;
const EXTRAS_START = `${PREFIX}extras-`;
const EXTRAS_CACHE = EXTRAS_START + EXTRAS_VERSION;
const SCOPE = self.registration.scope; // https://xitas.github.io/password-generator/

const has = (list, file) => Object.prototype.hasOwnProperty.call(list, file);
const find = (file, cacheName) => caches.match(SCOPE + file, { cacheName });

/* A listed file, fetched fresh: the hash in the address gets past any copy kept on the way. */
async function fetchFile(file, signal) {
  const hash = has(FILES, file) ? FILES[file] : EXTRAS[file].hash;
  const response = await fetch(new Request(`${SCOPE}${file}?v=${hash}`, { cache: 'no-cache', signal }));
  if (!response.ok) throw new Error(`Could not fetch ${file}`);
  return response;
}

/* Keeps a listed file under its plain address. */
async function keep(file, response) {
  const cache = await caches.open(has(FILES, file) ? CACHE : EXTRAS_CACHE);
  await cache.put(SCOPE + file, response);
}

/* ---------- Installing and activating ---------- */
self.addEventListener('install', (event) => {
  event.waitUntil(Promise.all(Object.keys(FILES).map(async (file) => keep(file, await fetchFile(file)))).then(renewExtras));
});

/* Extras that changed: fetches the ones an older version kept, so Check goes on working offline.
   The app installs without them if that fails. */
async function renewExtras() {
  const older = (await caches.keys()).filter((name) => name.startsWith(EXTRAS_START) && name !== EXTRAS_CACHE);
  if (older.length === 0) return;
  await Promise.all(Object.keys(EXTRAS).map(async (file) => {
    try {
      const copies = await Promise.all(older.map((name) => find(file, name)));
      if (copies.some(Boolean) && !(await find(file, EXTRAS_CACHE))) await keep(file, await fetchFile(file));
    } catch (e) { /* kept when it is used next */ }
  }));
}

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const old = (await caches.keys()).filter((name) => name.startsWith(PREFIX) && name !== CACHE && name !== EXTRAS_CACHE);
    await Promise.all(old.map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

/* ---------- Answering for the listed files ---------- */
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || !url.href.startsWith(SCOPE)) return;
  const path = url.pathname.slice(new URL(SCOPE).pathname.length);
  // The page itself, with any query (the app's shortcuts).
  const file = path === '' && request.mode === 'navigate' ? 'index.html' : path;
  if (has(FILES, file)) event.respondWith(find(file, CACHE).then((kept) => kept || fetch(request)));
  else if (has(EXTRAS, file)) event.respondWith(useExtra(event, file));
  // Anything else goes to the network as usual, and is never kept.
});

const keeping = new Set(); // extras being written to the cache

async function useExtra(event, file) {
  const kept = await find(file, EXTRAS_CACHE);
  if (kept) return kept;
  const response = await fetchFile(file);
  const writing = keep(file, response.clone()).catch(() => { /* no room: it still works online */ });
  keeping.add(writing);
  event.waitUntil(writing.then(() => keeping.delete(writing)));
  return response;
}

/* ---------- What the page can ask ---------- */
self.addEventListener('message', (event) => {
  const { type, files } = event.data || {};
  const [port] = event.ports;
  if (type === 'skip-waiting') self.skipWaiting();
  if (type === 'extras-used') event.waitUntil(keepUsed(files));
  if (type === 'extras-state' && port) event.waitUntil(state().then((s) => port.postMessage(s)));
  if (type === 'save-extras' && port) event.waitUntil(saveExtras(port));
});

/* The extras still to fetch, and how many bytes of how many are kept. */
async function state() {
  await Promise.all(keeping);
  const names = Object.keys(EXTRAS);
  const kept = await Promise.all(names.map((file) => find(file, EXTRAS_CACHE)));
  const bytes = (list) => list.reduce((sum, file) => sum + EXTRAS[file].size, 0);
  const missing = names.filter((file, i) => !kept[i]);
  return { missing, total: bytes(names), saved: bytes(names) - bytes(missing) };
}

/* Extras the page loaded before this worker looked after it. */
async function keepUsed(files) {
  const { missing } = await state();
  for (const file of missing) {
    if (!Array.isArray(files) || !files.includes(file)) continue;
    try { await keep(file, await fetchFile(file)); } catch (e) { /* kept when it is used next */ }
  }
}

/* Fetches every missing extra, reporting { saved, total } and at the end { end }. The page cancels
   by sending "cancel" back. Files already complete stay; a half one is never kept. */
async function saveExtras(port) {
  const stop = new AbortController();
  port.onmessage = ({ data }) => { if (data === 'cancel') stop.abort(); };
  try {
    const { missing, total, saved: before } = await state();
    let saved = before;
    for (const file of missing) {
      const response = await fetchFile(file, stop.signal);
      const reader = response.body.getReader();
      const parts = [];
      let length = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (stop.signal.aborted) throw new Error('Cancelled');
        if (done) break;
        parts.push(value);
        length += value.length;
        port.postMessage({ saved: saved + Math.min(length, EXTRAS[file].size), total });
      }
      await keep(file, new Response(new Blob(parts), { headers: { 'Content-Type': response.headers.get('Content-Type') || 'text/javascript' } }));
      saved += EXTRAS[file].size;
    }
    port.postMessage({ end: 'saved' });
  } catch (e) {
    port.postMessage({ end: stop.signal.aborted ? 'cancelled' : 'failed' });
  }
}
