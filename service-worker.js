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
// - Le précache d'installation revalide le cache HTTP (« no-cache »)
//   pour ne jamais précacher des fichiers périmés, sans re-télécharger
//   en entier les fichiers inchangés.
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
// v34 : joueurs volontaires (parcours de la mort volontaires
// seulement, route périlleuse authentique ou volontaires, demande
// de contrat joueur par joueur, refus définitif, négociation après
// la première saison).
// v37 : menus séparés (principal / sous-menu / contenu, panneau
// overlay), Monde et Presse en onglets, atlas logos découpé par
// championnat et chargé quand visible seulement (patch en place).
// v38 : ligue du joueur en scores réels saisis journée par journée
// (jamais simulée), autres ligues/coupes simulées, classement de sa
// ligue modifiable seulement mi/fin de saison, top 20 buteurs et
// passeurs réel modifiable, anciens simulés marqués/remplaçables.
// v39 : mise à jour mercato réel téléchargeable, aperçu et
// application protégée à une carrière en cours, vérification
// automatique seulement pendant les fenêtres de mercato réel.
// v40 : chantier anti-bugs (filet erreur + journal, sauvegardes
// automatiques rotatives, validation de carrière, budget
// performance et vérificateur de publication, fuzz/invariants,
// conférences de presse question par question).
// v41 : guide intégré nouveaux joueurs (surlignage du vrai menu,
// activable/désactivable, chargé à la demande) + correctif menu
// Plus (entrée de rubrique appartenant à la rubrique).
// v42 : correctif accueil au démarrage (bindings paresseux).
// v43 : plein écran exact / verrouillage de l'agrandissement,
// désactivable dans Réglages (zoom libre pour l'accessibilité).
// Garder CACHE_VERSION en accord avec js/version.js.
const CACHE_VERSION = "ifutiball-v43";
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
  // v40 anti-bugs : filet erreur/journal, sauvegardes auto,
  // validation de carrière au chargement.
  "js/error-journal.js",
  // v43 : plein écran exact, au démarrage.
  "js/display-mode.js",
  "js/backups-auto.js",
  "js/career-validation.js",
  // Refonte FM : rubriques horizontales + Bientôt disponible.
  "js/navigation.js",
  "js/deletion-code.js",
  "js/version.js",
  "js/data-transfer.js",
  "js/app-update.js",
  "js/model.js",
  "js/defaults.js",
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
  // v41 : guide nouveaux joueurs, chargé à la demande.
  "js/guide.js",
  "js/screen-monde.js",
  "js/screen-vestiaire.js",
  // v34 : joueurs volontaires, logique + écran à la demande.
  "js/volontaires.js",
  "js/screen-volontaires.js",
  // Mercato réel : logique + écran à la demande, fichier de
  // transferts confirmés précaché pour le hors-ligne.
  "js/mercato-reel.js",
  "js/screen-mercato-reel.js",
  "data/mercato-reel.json",
  // v30 : palmarès personnel, chargé à la demande.
  "js/palmares.js",
  "js/screen-palmares.js",
  // v28 : nouveau logo officiel (blason or), nouvelles adresses pour
  // ne jamais resservir l'ancien logo depuis le cache precedent.
  // Chasse aux bugs socle : seules les icônes réellement affichées par
  // l'app sont précachées. Les icônes d'installation du manifeste
  // (icon-or*.svg, icon-512.png, icon-maskable-512.png, ~422 Ko) sont
  // récupérées par le navigateur au moment de l'installation, jamais
  // par l'app hors-ligne : les précacher gonflait chaque première
  // installation sur A15 sans aucun bénéfice. Elles restent dans le
  // manifeste et sur le disque, rien n'est supprimé.
  "icons/logo-or.svg",
  "icons/logo-or-small.svg",
  "icons/icon-192.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then(async (cache) => {
      // « no-cache » revalide auprès du serveur (ETag/Last-Modified de
      // GitHub Pages) : fichier inchangé = 304 sans corps, fichier
      // changé = copie fraîche. Avant, « reload » re-téléchargeait
      // tout le précache en entier à chaque version, même ce que la
      // page venait de télécharger pour s'afficher.
      const fresh = (url) => new Request(url, { cache: "no-cache" });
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
      // Nettoyage : d'anciennes versions ont pu ranger
      // js/data-transfer.js (du code, pas des données) dans le cache
      // données persistant ; il n'y a plus rien à y faire.
      .then(() => caches.open(DATA_CACHE))
      .then(async (cache) => {
        const keys = await cache.keys();
        await Promise.all(keys
          .filter((r) => new URL(r.url).pathname.endsWith("/js/data-transfer.js"))
          .map((r) => cache.delete(r)));
      })
      .catch(() => {})
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // aucun appel externe à cacher

  // Mercato réel : réseau d'abord pour voir les nouvelles versions
  // dès leur publication, copie en cache en repli hors ligne.
  if (url.pathname.endsWith("/data/mercato-reel.json")) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_VERSION);
      try {
        const res = await fetch(request, { cache: "no-cache" });
        if (res.ok) cache.put("data/mercato-reel.json", res.clone());
        return res;
      } catch (_) {
        return (await cache.match("data/mercato-reel.json")) ||
          new Response("", { status: 504 });
      }
    })());
    return;
  }

  // v17 : page et code cache-first (lancement immédiat sur A15 même
  // réseau lent ou coupé). La fraîcheur vient du nouveau service
  // worker, qui précache la nouvelle version puis recharge une fois.
  // Attention au piège de nom : js/data-transfer.js est du CODE
  // (export/import), pas un atlas de données. Sans l'exception
  // ci-dessous, il tombait dans le cache données persistant et une
  // ancienne version pouvait être resservie jusqu'à 6 h après une
  // mise à jour, en mélange avec le reste du nouveau code.
  if (request.mode === "navigate" || url.pathname.endsWith("index.html") ||
      /\.(?:js|css)$/.test(url.pathname) &&
        (!url.pathname.includes("/js/data-") ||
         url.pathname.endsWith("/js/data-leagues.js") ||
         url.pathname.endsWith("/js/data-coaches.js") ||
         url.pathname.endsWith("/js/data-transfer.js")) ||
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
      // Hors-ligne sans copie : la coquille pour une navigation,
      // jamais du HTML à la place d'un module JS (erreur d'analyse
      // illisible) — un 504 propre que les chargeurs savent gérer.
      (request.mode === "navigate"
        ? await caches.match("index.html") : null) ||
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
  // Hors-ligne sans copie : 504 propre plutôt qu'une promesse rejetée.
  event.respondWith(
    caches.match(request).then((hit) => hit || fetch(request).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
      }
      return res;
    })).catch(() => new Response("", { status: 504 }))
  );
});
