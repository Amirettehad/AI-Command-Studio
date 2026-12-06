/* AI Command Studio — service worker: offline app shell + runtime cache for fonts/CDN libs. */
const VERSION = 'acs-v1.0.0';
const SCOPE_HREF = self.registration.scope;
const url = p => new URL(p, SCOPE_HREF).href;

const CORE = [
  'index.html', 'manifest.webmanifest', 'css/styles.css',
  'js/ui.js', 'js/i18n.js', 'js/store.js', 'js/crypto.js', 'js/catalog.js',
  'js/gateway.js', 'js/hub.js', 'js/chat.js', 'js/prompts.js', 'js/settings.js', 'js/main.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/favicon.svg'
];

const EXT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'cdn.jsdelivr.net', 'esm.run'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    // resilient precache: a single failure must not break installation
    await Promise.allSettled(CORE.map(async p => {
      try {
        const res = await fetch(url(p), { cache: 'reload' });
        if (res.ok) await cache.put(url(p), res);
      } catch {}
    }));
  })());
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== VERSION && !k.startsWith(VERSION + '-ext')).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);

  // App origin
  if (u.origin === self.location.origin){
    if (req.mode === 'navigate'){
      e.respondWith((async () => {
        try { return await fetch(req); }
        catch {
          const cache = await caches.open(VERSION);
          return (await cache.match(url('index.html'))) || new Response('Offline', { status: 503 });
        }
      })());
      return;
    }
    e.respondWith((async () => {
      const cache = await caches.open(VERSION);
      const hit = await cache.match(req, { ignoreSearch: false });
      const net = fetch(req).then(res => {
        if (res && res.ok) cache.put(req, res.clone()).catch(() => {});
        return res;
      }).catch(() => hit || Response.error());
      return hit || net;
    })());
    return;
  }

  // Selected cross-origin static resources (fonts / ESM CDN) — stale-while-revalidate
  if (EXT_HOSTS.includes(u.hostname)){
    e.respondWith((async () => {
      const cache = await caches.open(VERSION + '-ext');
      const hit = await cache.match(req);
      const net = fetch(req).then(res => {
        if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()).catch(() => {});
        return res;
      }).catch(() => hit);
      return hit || net;
    })());
  }
  // everything else (API endpoints, model weights): untouched, straight to network
});
