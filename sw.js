// Service worker Gatar Gear: membuat website bisa dipasang sebagai aplikasi dan tetap terbuka saat offline.
// Halaman selalu diambil dari internet dulu (supaya update langsung terlihat), salinan dipakai saat offline.
// Permintaan ke Google (spreadsheet & server sinkron) tidak pernah disimpan di cache.
const CACHE = 'gatar-gear-v5';
const SHELL = ['./admin.html', './index.html', './manifest.webmanifest', './icons/logo-192.png', './icons/logo-512.png', './icons/logo-favicon-32.png', './icons/logo-64.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Google Sheets, Apps Script, dll: langsung ke internet
  e.respondWith(
    fetch(req, {cache: 'no-cache'}).then(res => { // selalu cek versi terbaru di server
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, {ignoreSearch: true}).then(r => r || (req.mode === 'navigate' ? caches.match(/\/admin(\.html)?$/.test(url.pathname) || url.pathname.endsWith('/') ? './admin.html' : './index.html') : undefined)))
  );
});

// Klik notifikasi request barang: buka/fokuskan aplikasi di menu Request barang
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || './admin#request';
  e.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(list => {
    const ada = list.find(c => c.url.split('#')[0] === url.split('#')[0]);
    if (ada) { ada.navigate(url).catch(() => {}); return ada.focus(); }
    return self.clients.openWindow(url);
  }));
});
