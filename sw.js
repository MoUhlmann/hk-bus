// Offline-Speicher für die App selbst. Live-Daten gehen immer direkt ins Netz.
const APP_VER = 'app-20';
const DATA_VER = '20261209';
const CACHE = 'hkbus-' + APP_VER + '-' + DATA_VER;
const SHELL = ['./', 'index.html', 'app.js', 'manifest.webmanifest', 'data/hk.json', 'vendor/leaflet.js', 'vendor/leaflet.css', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
const LIBS = 'https://cdnjs.cloudflare.com/';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('hkbus-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = e.request.url;
  if (e.request.method !== 'GET') return;
  // Linien-Datenbank: aus dem Speicher (spart Datenvolumen); neue Daten kommen mit neuer DATA_VER
  if (url.startsWith(self.registration.scope) && url.includes('/data/')) {
    e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(r => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return r;
    })));
    return;
  }
  // übrige eigene Dateien: erst Netz (damit Updates ankommen), sonst Speicher
  if (url.startsWith(self.registration.scope)) {
    e.respondWith(fetch(e.request, { cache: 'no-cache' }).catch(() => fetch(e.request)).then(r => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
    return;
  }
  // Kartenbibliothek: aus dem Speicher, wenn vorhanden
  if (url.startsWith(LIBS)) {
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => {
      const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r;
    })));
  }
});
