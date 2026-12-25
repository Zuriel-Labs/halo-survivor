/* Installable app service worker. Game code uses network-first with cached fallback. Sprites, icons and fonts are cached on demand. External services and /api/ requests bypass this cache. */
const CODE = 'halo-0.3.11-code-v1', ART = 'halo-0.3.11-art-v1';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CODE).then(c => c.addAll(['./', './index.html', './css/style.css', './manifest.webmanifest'])).catch(() => {}));
  self.skipWaiting();
});

const pruneHaloCaches=()=>caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('halo-')&&k!==CODE&&k!==ART).map(k=>caches.delete(k))));
self.addEventListener('activate', e => {
  e.waitUntil(pruneHaloCaches()
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if(req.mode==='navigate')e.waitUntil(pruneHaloCaches());
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  // Sign-in and cloud saves always go to the network and are never cached.
  if (url.pathname.startsWith('/api/')) return;
  const art = /\/assets\/(pokemon|icons|fonts|halo)\//.test(url.pathname);
  if (art) {
    e.respondWith(caches.open(ART).then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) c.put(req, res.clone());
      return res;
    }));
    return;
  }
  e.respondWith(fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CODE).then(c => c.put(req, copy)); }
    return res;
  }).catch(async () => {
    // Offline: use the cached response; the home page is a fallback only
    // for navigation, never for scripts or images.
    const hit = await caches.match(req);
    if (hit) return hit;
    if (req.mode === 'navigate') return (await caches.match('./index.html')) || Response.error();
    return Response.error();
  }));
});
