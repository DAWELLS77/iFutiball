// iFutiball — service worker. Bump CACHE_VERSION à chaque publication.
//
// v17 (correctif urgent lenteur A15, Dawells 2026-12-22 « ça bug max,
// ça ne se lance pas, c'est lent ») : le code n'est PLUS en
// network-first. Avant, chaque lancement attendait le réseau pour
// index.html + 11 fichiers js/css, même avec un cache complet : sur
// connexion lente, l'app ne se lançait pas. Maintenant coquille et
// code sont servis cache-first depuis le cache de la version, donc
// lancement immédiat ; la mise à jour passe par le nouveau SW
// (script vérifié avec updateViaCache:"none" dans index.html,
// précache frais, skipWaiting, rechargement unique). Aucun mélange
// de versions : un cache = une version.
// - Le précache d'installation contourne le cache HTTP (« reload ») pour
//   ne jamais précacher des fichiers périmés.
// - skipWaiting + clients.claim : le nouveau SW prend le contrôle dès
//   l'installation ; le script inline de index.html écoute
//   controllerchange et recharge une fois (voir index.html).
// v29 : création par manager incarné (64 managers réels ou manager
// personnalisé créé puis verrouillé, identité automatique,
// sous-tactique/sous-philosophie, club actuel pré-rempli) et code
// aléatoire de 4 chiffres pour tout effacement.
// v30 : palmarès personnel du manager (ligues moteur eFootball,
// coupes/Europe simulation, distinctions, frise, records) — l'ancien
// item « Bientôt disponible » de la rubrique Plus devient un écran.
// v31 : bouton « Mettre à jour » dans les Réglages (vérification
// forcée quand une version ne veut pas apparaître, sans jamais
// effacer les données), export/import partageable versionné avec
// aperçu et intégrité, terrain préparé pour les futures versions.
// v32 : option « Soutenir iFutiball » (comme ezWinner) dans Plus et
// les Réglages — soutien volontaire, aucun avantage dans le jeu.
// v33 : joueurs volontaires (parcours de la mort volontaires
// seulement, route périlleuse authentique ou volontaires, demande
// de contrat joueur par joueur, refus définitif, négociation après
// la première saison).
// Garder CACHE_VERSION en accord avec js/version.js.
const CACHE_VERSION = "ifutiball-v33";
// Cache données PERSISTANT (étape 7, lenteur A15) : les gros fichiers
// de données (atlas logos/portraits, base joueurs) vivent ici et ne
// sont PAS purgés à chaque nouvelle version. Servis en
// stale-while-revalidate : réponse immédiate depuis le cache,
// revalidation en arrière-plan. Une mise à jour ne re-télécharge
// donc plus ~3 à 8 Mo de données inchangées.
const DATA_CACHE = "ifutiball-data-v1";

// Critiques : si l'un échoue, l'installation du SW est abandonnée proprement.
const CRITICAL = ["./", "index.html", "manifest.webmanifest"];
// Optionnels : échec toléré un par un. Les gros fichiers de données
// (atlas logos 2,67 Mo, portraits coachs, base joueurs, atlas
// portraits joueurs) ne sont PAS précachés : chargés paresseusement
// après le premier rendu / à l'ouverture des écrans concernés, puis
// gardés dans le cache données persistant ci-dessous.
const OPTIONAL = [
  "css/app.css",
  "js/app.js",
  // Refonte FM : rubriques horizontales + Bientôt disponible.
  "js/navigation.js",
  "js/deletion-code.js",
  "js/version.js",
  "js/data-transfer.js",
  "js/app-update.js",
  "js/model.js",
  "js/store.js",
  "js/data-leagues.js",
  "js/data-coaches.js",
  "js/mercato.js",
  "js/world.js",
  "js/monthly.js",
  "js/vestiaire.js",
  // Étape 11 : camps vivants + presse, chargés à la demande,
  // précachés en arrière-plan pour le hors-ligne.
  "js/camps.js",
  // Étape 12 : calendrier/pré-saison/cérémonies, à la demande.
  "js/calendrier.js",
  "js/screen-tirages.js",
  "js/presse.js",
  "js/screen-presse.js",
  // v18 découpage : modules d'écran chargés à la demande, précachés
  // en arrière-plan à l'installation pour le hors-ligne.
  "js/screen-create.js",
  "js/screen-calendar.js",
  "js/screen-players.js",
  "js/screen-mercato.js",
  "js/screen-divers.js",
  "js/screen-monde.js",
  "js/screen-vestiaire.js",
  // v33 : joueurs volontaires, logique + écran à la demande.
  "js/volontaires.js",
  "js/screen-volontaires.js",
  // v30 : palmarès personnel, chargé à la demande.
  "js/palmares.js",
  "js/screen-palmares.js",
  // v28 : nouveau logo officiel (blason or), nouvelles adresses pour
  // ne jamais resservir l'ancien logo depuis le cache precedent.
  "icons/logo-or.svg",
  "icons/logo-or-small.svg",
  "icons/icon-or.svg",
  "icons/icon-or-maskable.svg",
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
      // v17 : activer dès la coquille critique précachée, sans attendre
      // tout le code optionnel sur réseau lent. Le précache continue
      // dans waitUntil ; un fichier pas encore précaché sera cherché
      // en réseau puis mis en cache à la première demande.
      await self.skipWaiting();
      await Promise.allSettled(OPTIONAL.map(async (url) => {
        // Étape 9 : le code est toujours précaché en frais (sinon hors
        // ligne juste après mise à jour = vieux JS + nouvel index).
        // Seules les icônes, inchangées, sont reprises de l'ancien cache.
        if (url.startsWith("icons/")) {
          const previous = await caches.match(url);
          if (previous) { await cache.put(url, previous); return; }
        }
        await cache.add(fresh(url));
      }));
    })
  );
});

// Bouton « Mettre à jour » : activation immédiate sur demande.
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((k) => k !== CACHE_VERSION && k !== DATA_CACHE)
        .map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // aucun appel externe à cacher

  // v17 : page et code cache-first (lancement immédiat sur A15 même
  // réseau lent ou coupé). La fraîcheur vient du nouveau service
  // worker, qui précache la nouvelle version puis recharge une fois.
  if (request.mode === "navigate" || url.pathname.endsWith("index.html") ||
      /\.(?:js|css)$/.test(url.pathname) &&
        (!url.pathname.includes("/js/data-") ||
         url.pathname.endsWith("/js/data-leagues.js") ||
         url.pathname.endsWith("/js/data-coaches.js")) ||
      url.pathname.endsWith("manifest.webmanifest")) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_VERSION);
      const key = request.mode === "navigate" ? "index.html" : request;
      const hit = await cache.match(key, { ignoreSearch: true });
      if (hit) return hit;
      const res = await fetch(request, { cache: "no-cache" });
      if (res.ok) cache.put(key, res.clone());
      return res;
    })().catch(async () =>
      (await caches.match("index.html")) ||
      new Response("", { status: 504 })));
    return;
  }

  // Gros fichiers de données (js/data-*.js) : cache persistant
  // d'abord, réponse immédiate. Revalidation en arrière-plan
  // seulement si la copie a plus de 6 h (avant : à chaque lancement,
  // 4 atlas + portraits revalidés en réseau = bande passante et CPU
  // gaspillés sur A15). Un fichier de données modifié doit changer
  // de nom (précédent data-competition-logos-v2.js) ou attendre 6 h.
  if (url.pathname.includes("/js/data-")) {
    event.respondWith(
      caches.open(DATA_CACHE).then(async (cache) => {
        const hit = await cache.match(request);
        const ageMs = hit && hit.headers.get("date")
          ? Date.now() - Date.parse(hit.headers.get("date")) : Infinity;
        if (!hit || ageMs > 6 * 60 * 60 * 1000) {
          const network = fetch(request, { cache: "no-cache" }).then((res) => {
            if (res.ok) cache.put(request, res.clone());
            return res;
          }).catch(() => hit || new Response("", { status: 504 }));
          if (!hit) return network;
          event.waitUntil(network.catch(() => {}));
        }
        return hit;
      })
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
