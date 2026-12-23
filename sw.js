// Marigold service worker: caches the app shell so it opens offline, straight from the
// home screen icon. Never fetches anything else — there is nothing else to fetch.
const CACHE = "marigold-v26";
const SHELL = [
  "./",
  "./index.html",
  "./css/style.css",
  "./js/intro.js",
  "./js/decoy.js",
  "./js/app.js",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-512-maskable.png",
  "./fonts/manrope-variable.woff2",
  "./fonts/fraunces-variable.woff2"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(names.filter((n) => n !== CACHE).map((n) => caches.delete(n)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});
