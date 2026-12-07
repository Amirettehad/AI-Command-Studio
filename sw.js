/* AI Command Studio — Service Worker (offline-first app shell, never caches API traffic) */
const VERSION = 'acs-v1.0.0';
const CORE = [
  './', './index.html', './offline.html', './manifest.webmanifest',
  './css/styles.css',
  './js/i18n.js', './js/store.js', './js/gateway.js', './js/ui.js', './js/app.js',
  './js/hub.js', './js/chat.js', './js/prompts.js', './js/bench.js', './js/debate.js',
  './js/monitor.js', './js/settings.js',
  './icons/icon.svg', './icons/maskable.svg', './favicon.svg',
  './data/verification.json', './LICENSE', './README.md'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(VERSION)
      .then((cache) => cache.addAll(CORE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (e) => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return; // API POSTs pass straight through, untouched
  const url = new URL(req.url);

  // Cross-origin traffic (fonts, CDN, AI provider APIs) is never intercepted
  if (url.origin !== self.location.origin) return;

  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const isNav = req.mode === 'navigate';
    const cached = await cache.match(req, { ignoreSearch: isNav });

    // Refresh in background
    const refresh = fetch(req).then((res) => {
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    }).catch(() => null);

    if (cached) return cached;
    try {
      const fresh = await refresh;
      if (fresh) return fresh;
    } catch { /* fall through */ }
    if (isNav) {
      const fb = (await cache.match('./index.html')) || (await cache.match('./offline.html'));
      return fb || new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
    return new Response('', { status: 504 });
  })());
});
