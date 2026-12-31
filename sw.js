// Offline support. The cache is named after js/version.js: bump that to ship an update.
importScripts('js/version.js');
const VERSION = `tenfold-v${self.TENFOLD_VERSION}`;
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/style.css',
  'js/version.js', 'js/ui.js', 'js/table.js', 'js/map.js', 'js/dom.js', 'js/store.js', 'js/sound.js', 'js/art.js',
  'js/engine.js', 'js/solver.js', 'js/ai.js', 'js/journey.js', 'js/blockpop.js', 'js/mergegarden.js',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION)
    .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  // Other sites can share this origin on GitHub Pages: only touch our own caches.
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('tenfold-') && k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const hit = await cache.match(e.request, { ignoreSearch: true });
    if (hit) return hit;
    try { return await fetch(e.request); } catch (err) {
      if (e.request.mode === 'navigate') return cache.match('./');
      throw err;
    }
  })());
});
