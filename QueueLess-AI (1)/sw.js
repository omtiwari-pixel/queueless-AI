// QueueLess AI — minimal offline app-shell cache.
// This is intentionally simple: cache the core shell on install, serve it
// from cache when offline, and let everything else (fonts, translate
// widget) fall through to the network as usual.
const CACHE_NAME = 'queueless-shell-v9';
const SHELL_FILES = [
  '/',
  '/index.html',
  '/css/style.css',
  '/js/app.js',
  '/js/copilot.js',
  '/js/chat.js',
  '/js/poster.js',
  '/js/vendor/qrcode.js',
  '/poster.html',
  '/js/i18n.js',
  '/site.webmanifest',
  '/images/icons/icon-192.png',
  '/images/icons/icon-512.png',
  '/404.html'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  // Only handle same-origin GET requests; let everything else (fonts,
  // Google Translate, any API calls) go straight to the network.
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== location.origin) {
    return;
  }
  // Never serve live queue data from cache — a stale wait time is worse
  // than no wait time.
  if (url.pathname.startsWith('/api/')) {
    return;
  }

  // The page shell (HTML/CSS/JS) is network-first: cache-first meant a
  // returning visitor could keep seeing a stale build until the next
  // reload, which is exactly the wrong behaviour mid-demo. The cache is
  // still there as the offline fallback.
  const isShell = event.request.mode === 'navigate' ||
    /\.(?:html|css|js)$/.test(url.pathname) ||
    url.pathname === '/';

  if (isShell) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => caches.match(event.request).then((cached) => cached || caches.match('/index.html')))
    );
    return;
  }

  // Everything else (icons, manifest) stays cache-first for speed.
  event.respondWith(
    caches.match(event.request).then((cached) => {
      const network = fetch(event.request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => cached || caches.match('/index.html'));
      return cached || network;
    })
  );
});
