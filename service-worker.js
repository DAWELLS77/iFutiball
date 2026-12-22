// iFutiball — service worker. Bump CACHE_VERSION à chaque publication.
const CACHE_VERSION = "ifutiball-v5";

// Critiques : si l'un échoue, l'installation du SW est abandonnée proprement.
const CRITICAL = ["./", "index.html", "manifest.webmanifest"];
// Optionnels : échec toléré un par un.
const OPTIONAL = [
  "css/app.css",
  "js/app.js",
  "js/model.js",
  "js/store.js",
  "js/data-leagues.js",
  "js/data-coaches.js",
  "js/data-logos.js",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then(async (cache) => {
      try {
        await cache.addAll(CRITICAL);
      } catch (err) {
        await caches.delete(CACHE_VERSION);
        throw err;
      }
      await Promise.allSettled(OPTIONAL.map((url) => cache.add(url)));
      await self.skipWaiting();
    })
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // aucun appel externe à cacher

  // Page : réseau d'abord (jamais de vieille version), repli cache hors ligne.
  if (request.mode === "navigate" || url.pathname.endsWith("index.html")) {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put("index.html", copy));
          return res;
        })
        .catch(() => caches.match("index.html"))
    );
    return;
  }
  // Code et assets : cache d'abord, réseau en repli (la version du cache
  // change à chaque publication, donc jamais de mélange de versions).
  event.respondWith(
    caches.match(request).then((hit) => hit || fetch(request))
  );
});
