// Service Worker Básico para SAF
const CACHE_NAME = "saf-v1";
const urlsToCache = [
  "./",
  "./index.html",
  "./estilos.css",
  "./cerebro.js",
  "./gauss.js",
  "./logo.png",
  "./manifest.json"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(urlsToCache);
    })
  );
});

self.addEventListener("fetch", event => {
  event.respondWith(
    caches.match(event.request).then(response => {
      return response || fetch(event.request);
    })
  );
});