/* AI Command Studio — Service Worker
   Strategy:
   - App shell: precached, cache-first with background refresh (stale-while-revalidate).
   - Navigations: network-first, offline fallback to cached index.
   - CDN hosts (ES modules for local engines): stale-while-revalidate runtime cache.
   - API calls (chat providers): never intercepted. */
const VERSION = 'acs-v1.0.0';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/main.css',
  './js/app.js',
  './js/i18n.js',
  './js/store.js',
  './js/ui.js',
  './js/gateway.js',
  './js/catalog.js',
  './js/net.js',
  './js/local-llm.js',
  './js/modules/picker.js',
  './js/modules/home.js',
  './js/modules/hub.js',
  './js/modules/chat.js',
  './js/modules/prompts.js',
  './js/modules/optimizer.js',
  './js/modules/benchmark.js',
  './js/modules/debate.js',
  './js/modules/routing.js',
  './js/modules/monitor.js',
  './js/modules/history.js',
  './js/modules/settings.js',
  './js/modules/about.js',
  './icons/favicon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/icon-180.png',
  './LICENSE',
  './README.md'
];
const CDN_HOSTS = ['cdn.jsdelivr.net', 'esm.sh', 'esm.run', 'unpkg.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

function isCdn(url) {
  return CDN_HOSTS.includes(url.hostname);
}

async function swr(request, cacheName = VERSION) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request, { ignoreVary: true });
  const network = fetch(request)
    .then((response) => {
      if (response && (response.ok || response.type === 'opaque')) {
        cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    })
    .catch(() => cached);
  return cached || network;
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  // Cross-origin API traffic is never intercepted (chat providers, model CDNs, HF hub)
  if (url.origin !== self.location.origin && !isCdn(url)) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(VERSION).then((c) => c.put('./index.html', copy)).catch(() => {});
          return response;
        })
        .catch(async () => (await caches.match('./index.html')) || Response.error())
    );
    return;
  }

  if (url.origin === self.location.origin) {
    event.respondWith(swr(request));
    return;
  }
  if (isCdn(url)) {
    event.respondWith(swr(request, VERSION + '-cdn'));
  }
});
