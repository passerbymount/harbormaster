// Harbormaster service worker — harbormaster-v1
// Pre-caches the shell on install; navigation requests are network-first (3 s
// timeout, error-status fallback); all other GET requests are cache-first.
const CACHE = 'harbormaster-v1';
const PRECACHE = [
  '/',
  '/index.html',
  '/og-image.png',
  '/fonts/manrope-latin.woff2',
  '/fonts/instrument-serif-latin.woff2',
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  // Only handle GET requests for http(s) URLs.
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Network-first for navigation requests (HTML page loads).
  const isNavigation = event.request.mode === 'navigate' ||
    url.pathname === '/' || url.pathname === '/index.html';

  if (isNavigation) {
    event.respondWith((async () => {
      // Race the network against a 3-second timeout.
      const networkPromise = fetch(event.request).then(response => {
        // Save successful responses to cache (even if we already served from cache).
        if (response.ok && url.origin === self.location.origin) {
          const clone = response.clone();
          caches.open(CACHE).then(cache => cache.put(event.request, clone));
        }
        return response;
      }).catch(() => null);

      const timeoutPromise = new Promise(resolve => setTimeout(() => resolve(null), 3000));

      const networkResponse = await Promise.race([networkPromise, timeoutPromise]);

      // Return the network response only if it arrived in time and is ok.
      if (networkResponse && networkResponse.ok) return networkResponse;

      // Timeout or error status: fall back to cache.
      const cached = await caches.match(event.request)
        .then(c => c || caches.match('/index.html'));
      if (cached) return cached;

      // Nothing in cache; wait for the network result even if it was an error.
      const finalResponse = await networkPromise;
      return finalResponse || new Response('Offline', { status: 503 });
    })());
    return;
  }

  // Cache-first for all other GET requests (assets, fonts, images, etc.).
  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;
      return fetch(event.request).then(response => {
        // Cache successful same-origin responses.
        if (response.ok && url.origin === self.location.origin) {
          const clone = response.clone();
          caches.open(CACHE).then(cache => cache.put(event.request, clone));
        }
        return response;
      });
    }).catch(() => caches.match('/index.html'))
  );
});
