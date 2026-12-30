const CACHE_NAME = 'asowak-elbarka-v22';
const ASSETS = [
  './',
  './index.html',
  './admin.html',
  './delivery.html',
  './dispatch.html',
  './styles.css',
  './data.js',
  './app.js',
  './admin.js',
  './delivery.js',
  './dispatch.js',
  './manifest.json',
  './manifest-admin.json',
  './manifest-dispatch.json',
  './manifest-delivery.json',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/logo.jpg',
  './assets/hero-box.jpg',
  './assets/tomatoes.jpg',
  './assets/cucumbers.jpg',
  './assets/potatoes.jpg',
  './assets/peppers.jpg',
  './assets/onions.jpg',
  './assets/garlic.jpg',
  './assets/carrots.jpg',
  './assets/zucchini.jpg',
  './assets/eggplant.jpg',
  './assets/lemons.jpg',
  './assets/oranges.jpg',
  './assets/bananas.jpg',
  './assets/mangoes.jpg',
  './assets/strawberries.jpg',
  './assets/apples.jpg',
  './assets/grapes.jpg',
  './assets/watermelon.jpg',
  './assets/peach.jpg',
  './assets/herbs.jpg',
  './assets/mint.jpg',
  './assets/lettuce.jpg',
  './assets/arugula.jpg',
  './assets/dates.jpg',
  './assets/honey.jpg',
  './assets/black-honey.jpg',
  './assets/cat-vegetables.jpg',
  './assets/cat-fruits.jpg',
  './assets/cat-herbs.jpg',
  './assets/cat-dates.jpg',
  './assets/cat-honey.jpg',
  './assets/cat-canned.jpg',
  './assets/nuts.jpg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const req = event.request;
  const url = new URL(req.url);

  // Only handle same-origin requests; let Firebase, Nominatim, fonts, etc. go straight to network
  if (url.origin !== self.location.origin) return;

  const isAppShell =
    req.mode === 'navigate' ||
    /\.(html|js|css|json)(\?.*)?$/i.test(url.pathname) ||
    url.pathname.endsWith('/');

  if (isAppShell) {
    // Network-First: every customer gets new updates immediately when online, falls back to cache offline
    event.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then((res) => {
          if (res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // Cache-First for images/static media so browsing stays fast and saves data
  event.respondWith(
    caches.match(req).then((cached) => {
      return (
        cached ||
        fetch(req)
          .then((res) => {
            if (res && res.status === 200 && res.type === 'basic') {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
            }
            return res;
          })
          .catch(() => cached)
      );
    })
  );
});
