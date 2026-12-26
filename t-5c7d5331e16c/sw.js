// Keeps the app working with no signal. App files are cached; a new version is picked up on the next open.
const CACHE = 'omex-pilot-v30';
const FILES = ['./', 'index.html', 'app.css', 'app.js', 'store.js', 'cloud.js', 'hotelmap.js', 'hotel.js', 'living.js', 'vendors.js', 'assign.js', 'live.js', 'three.min.js', 'icons.js', 'logo.png', 'icon-192.png', 'manifest.webmanifest'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
// Network first, so a new version shows as soon as there is signal; cache when offline.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});

// Push alerts reach the phone even when the app is closed.
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch {}
  e.waitUntil(self.registration.showNotification(d.title || 'Alert', { body: d.body || '', tag: d.tag || 'alert', icon: 'icon-192.png', badge: 'icon-192.png', requireInteraction: d.tag === 'safety' || d.tag === 'sos', data: { url: d.url || './' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => { const c = cs[0]; if (c) { c.focus(); return c.navigate(e.notification.data.url); } return self.clients.openWindow(e.notification.data.url); }));
});
