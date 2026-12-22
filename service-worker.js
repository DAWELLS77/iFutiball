// iFutiball — service worker. Bump CACHE_VERSION à chaque publication.
//
// v7 : plus aucun client prisonnier d'une vieille version.
// - Le code (js/css/manifest) est servi en network-first avec repli cache :
//   en ligne, on tourne toujours sur la dernière version publiée ; hors
//   ligne, le cache prend le relais. « no-cache » revalide auprès du
//   serveur (304 si inchangé) sans retélécharger les gros fichiers.
// - Le précache d'installation contourne le cache HTTP (« reload ») pour
//   ne jamais précacher des fichiers périmés.
// - skipWaiting + clients.claim : le nouveau SW prend le contrôle dès
//   l'installation ; le script inline de index.html écoute
//   controllerchange et recharge une fois (voir index.html).
const CACHE_VERSION = "ifutiball-v10";

// Critiques : si l'un échoue, l'installation du SW est abandonnée proprement.
const CRITICAL = ["./", "index.html", "manifest.webmanifest"];
// Optionnels : échec toléré un par un. La base joueurs et ses atlas de
// portraits (étape 6) ne sont PAS précachés : chargés paresseusement à
// la première ouverture des écrans Joueurs/Effectif/Mercato, puis mis
// en cache par le handler network-first ci-dessous.
const OPTIONAL = [
  "css/app.css",
  "js/app.js",
  "js/model.js",
  "js/store.js",
  "js/data-leagues.js",
  "js/data-coaches.js",
  "js/data-logos.js",
  "js/data-coach-portraits.js",
  "js/mercato.js",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then(async (cache) => {
      const fresh = (url) => new Request(url, { cache: "reload" });
      try {
        await cache.addAll(CRITICAL.map(fresh));
      } catch (err) {
        await caches.delete(CACHE_VERSION);
        throw err;
      }
      await Promise.allSettled(OPTIONAL.map((url) => cache.add(fresh(url))));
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

  // Code et données (js/css/manifest) : network-first, repli cache hors
  // ligne. En ligne, toujours la dernière version publiée — une
  // publication ne peut plus rester prisonnière d'un vieux cache.
  if (/\.(?:js|css)$/.test(url.pathname) || url.pathname.endsWith("manifest.webmanifest")) {
    event.respondWith(
      fetch(request, { cache: "no-cache" })
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
          }
          return res;
        })
        .catch(async () => (await caches.match(request)) || new Response("", { status: 504 }))
    );
    return;
  }

  // Images et icônes : cache d'abord, réseau en repli (et mise en cache).
  event.respondWith(
    caches.match(request).then((hit) => hit || fetch(request).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
      }
      return res;
    }))
  );
});
