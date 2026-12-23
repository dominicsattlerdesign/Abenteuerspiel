/*
 * Service Worker: macht das Spiel installierbar und offline spielbar.
 * - Seite (index.html): erst Netz, sonst gespeicherte Fassung → neue Versionen kommen sofort an
 * - alles andere (Skripte mit Hash im Namen, Modelle, Bilder, Schriften): erst Speicher, sonst Netz
 *   und dabei speichern → Gebiete, die man einmal betreten hat, laden danach ohne Netz
 * Wird nur im fertigen Build angemeldet (src/systems/Mobile.js).
 */
const CACHE = 'kaladronien-v1';   // alter Name „funkelwald-v1“ wird beim Aktivieren gelöscht (alles außer CACHE)

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const isPage = req.mode === 'navigate' || req.destination === 'document';
  if (isPage) {
    e.respondWith(fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy));
      return res;
    }).catch(() => caches.match(req).then((r) => r || caches.match('./'))));
    return;
  }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  })));
});
