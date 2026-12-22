// Keeps the app working with no signal. App files are cached; a new version is picked up on the next open.
const CACHE = 'omex-pilot-v3';
const FILES = ['./', 'index.html', 'app.css', 'app.js', 'store.js', 'cloud.js', 'hotelmap.js', 'icons.js', 'logo.png', 'icon-192.png', 'manifest.webmanifest'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
// Network first, so a new version shows as soon as there is signal; cache when offline.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
