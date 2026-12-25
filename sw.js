const CACHE_NAME = 'pixel-hub-shell-v1';
const APP_SHELL = [
  './',
  './pixel_tablet_hub_mode_v2_mockup.html',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png'
];

// Never cache live API, OAuth, or cloud sync responses.
const BYPASS_HOSTS = [
  'api.github.com',
  'api.weatherapi.com',
  'generativelanguage.googleapis.com',
  'www.googleapis.com',
  'gmail.googleapis.com',
  'tasks.googleapis.com',
  'accounts.google.com',
  'oauth2.googleapis.com'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL.map((url) => new Request(url, { cache: 'reload' }))))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }

  // Always go straight to network for live APIs & Google OAuth
  if (BYPASS_HOSTS.includes(url.hostname) || url.hostname.endsWith('.googleapis.com')) {
    return;
  }

  // Same-origin app shell: network-first so GitHub Pages updates appear immediately,
  // falling back to cache when offline.
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() =>
          caches.match(req).then((cached) => cached || caches.match('./pixel_tablet_hub_mode_v2_mockup.html'))
        )
    );
    return;
  }

  // Non-API third-party assets (fonts, Tailwind CDN, WeatherAPI icons): cache-first with background refresh
  event.respondWith(
    caches.match(req).then((cached) => {
      const netFetch = fetch(req)
        .then((res) => {
          if (res && (res.status === 200 || res.type === 'opaque')) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || netFetch;
    })
  );
});
