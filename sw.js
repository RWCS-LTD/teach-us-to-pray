/* Service worker: stores every file below on first visit so the app works with no
 * connection. Change CACHE whenever any file below changes, so that phones
 * pick up the new version.
 *
 * Books of the Bible (bible/<CODE>.json) are not listed: the app keeps each one in
 * its own cache, BIBLE, the first time it is opened. BIBLE is named after the
 * version in bible/index.json (tools/verify.py checks they match), so books kept on
 * a phone survive app updates and are replaced only when the Bible files change.
 * Cross-reference files (tsk/<CODE>.json) are kept the same way, in TSK. */
const CACHE = 'teach-us-to-pray-v45';
const BIBLE = 'teach-us-to-pray-bible-436f2947e2';
const TSK = 'teach-us-to-pray-tsk-e0305c51f1';
const FILES = [
  './',
  'index.html',
  'css/app.css',
  'js/app.js',
  'js/theme.js',
  'lang/en.json',
  'scripture/en-web.json',
  'bible/index.json',
  'tsk/index.json',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/favicon-16.png',
  'icons/favicon-32.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

// After a Bible update, kept books that are unchanged (checksum in bible/index.json) move to BIBLE.
async function carryBooks(names) {
  const old = names.filter((n) => n.startsWith('teach-us-to-pray-bible-') && n !== BIBLE);
  if (!old.length) return;
  try {
    const sha = {};
    for (const b of (await (await caches.match('bible/index.json', { cacheName: CACHE })).json()).books) sha[b.code] = b.sha256;
    const to = await caches.open(BIBLE);
    for (const n of old) {
      const from = await caches.open(n);
      for (const req of await from.keys()) {
        const code = req.url.split('/').pop().replace(/\.json$/, '');
        if (!sha[code] || await to.match(req)) continue;
        const res = await from.match(req);
        const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', await res.clone().arrayBuffer()));
        if (Array.from(hash, (x) => x.toString(16).padStart(2, '0')).join('').startsWith(sha[code])) await to.put(req, res);
      }
    }
  } catch (e) { /* the books are downloaded again when opened */ }
}

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => carryBooks(names).then(() => names))
      .then((names) => Promise.all(names.filter((n) => n !== CACHE && n !== BIBLE && n !== TSK && !n.startsWith('teach-us-to-pray-audio-')).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  // Recorded chapters and background music (/audio-ot1/, /audio-nt/, /audio-music/ …) go straight to the network, with the
  // browser's own handling of partial (Range) requests. Recordings kept for offline use are in
  // their own cache (teach-us-to-pray-audio-…), which the page reads itself and which is never
  // deleted here.
  if (/^\/audio-[a-z0-9]+\//.test(new URL(event.request.url).pathname)) return;
  // The app asks for a book with 'reload' when the copy kept here is not the current edition.
  if (event.request.cache === 'reload') { event.respondWith(fetch(event.request)); return; }
  // A book is answered only from the current BIBLE cache, never from an earlier edition's.
  const book = /\/bible\/[A-Z0-9]{3}\.json$/.test(new URL(event.request.url).pathname);
  event.respondWith(
    caches.match(event.request, book ? { ignoreSearch: true, cacheName: BIBLE } : { ignoreSearch: true }).then((hit) => hit || fetch(event.request))
  );
});
