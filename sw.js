const CACHE = 'noor-safra-v10';
const SHELL = ['./','./manifest.json','./icons/icon-192.png','./icons/icon-512.png','./icons/apple-touch-icon.png','./icons/maskable-192.png','./icons/maskable-512.png'];
const NET_TIMEOUT = 4000; // slow network la 4s kulla response illana cache use pannum

self.addEventListener('install', e => {
  // each file separately: oru icon missing aanalum service worker install fail aagathu
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  // never touch Supabase / API / non-GET / cross-origin: data always live
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const fromCache = () => caches.match(req).then(r => r || caches.match('./'));
  // network-first (with timeout) so updates show up; cache is the offline / slow-network fallback
  e.respondWith(new Promise(resolve => {
    let done = false;
    const t = setTimeout(() => { if (!done) fromCache().then(r => { if (r && !done) { done = true; resolve(r); } }); }, NET_TIMEOUT);
    fetch(req).then(res => {
      clearTimeout(t);
      if (res.ok && res.status === 200) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      if (!done) { done = true; resolve(res); }
    }).catch(() => {
      clearTimeout(t);
      if (!done) fromCache().then(r => { done = true; resolve(r || Response.error()); });
    });
  }));
});