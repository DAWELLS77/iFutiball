// iFutiball — valeurs par défaut et petits utilitaires partagés.
// Extrait lors de la chasse aux bugs du 2026-12-22 : model.js
// importait statiquement mercato/vestiaire/camps (~266 Ko parsés
// avant le premier rendu sur le Galaxy A15), annulant le chargement
// paresseux des écrans. Ce module léger porte les défauts d'état,
// formatEUR et les propriétaires ; les gros modules ré-exportent
// ces noms pour garder leurs API publiques inchangées.

export function formatEUR(n) {
  const v = Number(n) || 0;
  const sign = v < 0 ? "-" : "";
  const abs = Math.abs(v);
  if (abs >= 1000000) {
    const m = abs / 1000000;
    // Montant exact à 0,1 M€ près, même au-delà de 100 M€ : une
    // contre-proposition de 166,6 M€ ne doit jamais s'afficher
    // « 167 M€ » (test mercato du 2026-12-22).
    const text = m.toFixed(1).replace(".", ",").replace(/,0$/, "");
    return `${sign}${text} M€`;
  }
  if (abs >= 1000) return `${sign}${Math.round(abs / 1000)} k€`;
  return `${sign}${Math.round(abs)} €`;
}

export function defaultMercato() {
  return {
    budgetEUR: null,        // null = pas encore attribué (selon le club)
    fans: 55,               // humeur des fans, 0-100
    confidenceDelta: 0,     // bonus/malus de confiance (événements)
    seasonStartPlayed: 0,   // matchs joués au début de la saison mercato
    squadInitialized: false,
    targets: [],            // cibles préparées (snapshots joueurs)
    transfers: [],          // historique des transferts
    offers: [],             // offres reçues de clubs IA
    events: [],             // scénarios propriétaire/fans
    negotiations: {},       // playerKey -> { attempts, blockedWindow }
    generatedWindows: [],   // fenêtres pour lesquelles offres/événements générés
    unavailableKeys: [],    // joueurs vendus cette saison (pas de rachat immédiat)
    ownerTargetPos: null,
    fanPromisePos: null,
    protectedPlayerKey: null,
    // Étape 10 : GP de collection (joueurs de base du parcours de la
    // mort) et billetterie cumulée. Les GP restent la monnaie de la
    // collection eFootball ; les transferts du club sont en euros.
    gpBalance: 150000,
    gateTotalEUR: 0,
  };
}

// Mise à jour mercato réel (Dawells, 2026-12-23) : état persisté
// dans la carrière. Les mouvements appliqués vivent ici en overlay
// sur la base joueurs statique ; l'effectif de carrière n'est jamais
// touché par une mise à jour.
export function defaultMercatoReel() {
  return {
    appliedVersion: 0,
    availableVersion: 0,
    lastCheckAt: null,
    lastAppliedAt: null,
    moves: [],
    history: [],
  };
}

const MERCATO_REEL_TYPES = ["transfert", "pret", "retour-pret", "libre"];
export function sanitizeMercatoReelMove(m) {
  if (!m || typeof m !== "object") return null;
  if (typeof m.id !== "string" || !m.id || m.id.length > 160) return null;
  if (typeof m.player !== "string" || !m.player.trim()) return null;
  const club = (v) => v === null ? null
    : (typeof v === "string" && /^[a-z0-9-]+$/.test(v) ? v : undefined);
  const fromClubId = club(m.fromClubId);
  const toClubId = club(m.toClubId);
  if (fromClubId === undefined || toClubId === undefined) return null;
  if (!fromClubId && !toClubId) return null;
  if (!MERCATO_REEL_TYPES.includes(m.type)) return null;
  if (typeof m.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(m.date)) return null;
  const details = m.playerDetails && typeof m.playerDetails === "object"
    ? {
        pos: Number.isInteger(m.playerDetails.pos)
          ? Math.max(0, Math.min(12, m.playerDetails.pos)) : 5,
        alt: Array.isArray(m.playerDetails.alt)
          ? m.playerDetails.alt.filter((i) => Number.isInteger(i) && i >= 0 && i <= 12).slice(0, 4) : [],
        age: Number.isInteger(m.playerDetails.age) ? m.playerDetails.age : null,
        shirt: Number.isInteger(m.playerDetails.shirt) ? m.playerDetails.shirt : null,
        nat: typeof m.playerDetails.nat === "string" ? m.playerDetails.nat.slice(0, 60) : "",
      }
    : null;
  return {
    id: m.id,
    player: m.player.trim().slice(0, 100),
    fromClubId,
    toClubId,
    type: m.type,
    date: m.date,
    feeEUR: Number.isFinite(m.feeEUR) && m.feeEUR >= 0 ? Math.round(m.feeEUR) : null,
    sourceUrl: typeof m.sourceUrl === "string" && /^https:\/\//.test(m.sourceUrl)
      ? m.sourceUrl.slice(0, 500) : null,
    note: typeof m.note === "string" ? m.note.slice(0, 500) : "",
    ...(details ? { playerDetails: details } : {}),
  };
}

export function sanitizeMercatoReel(raw) {
  const out = defaultMercatoReel();
  if (!raw || typeof raw !== "object") return out;
  out.appliedVersion = Number.isInteger(raw.appliedVersion) && raw.appliedVersion > 0
    ? raw.appliedVersion : 0;
  out.availableVersion = Number.isInteger(raw.availableVersion) && raw.availableVersion > 0
    ? raw.availableVersion : 0;
  out.lastCheckAt = typeof raw.lastCheckAt === "string" ? raw.lastCheckAt : null;
  out.lastAppliedAt = typeof raw.lastAppliedAt === "string" ? raw.lastAppliedAt : null;
  const seen = new Set();
  out.moves = (Array.isArray(raw.moves) ? raw.moves : [])
    .map(sanitizeMercatoReelMove)
    .filter((m) => m && !seen.has(m.id) && seen.add(m.id))
    .slice(-2000);
  out.history = (Array.isArray(raw.history) ? raw.history : [])
    .filter((h) => h && Number.isInteger(h.version) && h.version > 0)
    .map((h) => ({
      version: h.version,
      publishedAt: typeof h.publishedAt === "string" ? h.publishedAt : null,
      appliedAt: typeof h.appliedAt === "string" ? h.appliedAt : null,
      moveIds: Array.isArray(h.moveIds)
        ? h.moveIds.filter((id) => typeof id === "string").slice(0, 1000) : [],
      conflicts: Array.isArray(h.conflicts)
        ? h.conflicts.filter((c) => c && typeof c.player === "string")
            .map((c) => ({ id: String(c.id || ""), player: c.player.slice(0, 100),
              reason: typeof c.reason === "string" ? c.reason.slice(0, 300) : "" }))
            .slice(0, 200) : [],
      keyChanges: Array.isArray(h.keyChanges)
        ? h.keyChanges.filter((k) => k && typeof k.oldKey === "string" &&
            typeof k.newKey === "string")
            .map((k) => ({ oldKey: k.oldKey, newKey: k.newKey,
              oldClubId: typeof k.oldClubId === "string" ? k.oldClubId : null,
              newClubId: typeof k.newClubId === "string" ? k.newClubId : null,
              oldLeagueId: typeof k.oldLeagueId === "string" ? k.oldLeagueId : null,
              newLeagueId: typeof k.newLeagueId === "string" ? k.newLeagueId : null }))
            .slice(0, 500) : [],
    }))
    .slice(-50);
  if (!out.history.length) out.appliedVersion = 0;
  return out;
}

export function defaultVestiaire() {
  return {
    favoriteKey: null,        // joueur préféré de l'entraîneur
    captainKey: null,         // capitaine
    fkKey: null,              // tireur de coups francs
    cornerKey: null,          // tireur de corners
    penaltyKey: null,         // tireur de penalties
    jealousy: 0,              // jalousie du groupe, 0-100
    relations: {},            // key -> -10..10 (relation avec l'entraîneur)
    fansFavoriteKey: null,    // chouchou des fans
    fansFavoriteSinceRound: null,
    dossardsValidatedSeason: null,
    vrai23: [],
    coachVoteStreak: { key: null, count: 0 },
    setupClubId: null,
  };
}

export const OWNER_TYPES = [
  { id: "qatari", icon: "🇶🇦", nom: "Fonds souverain qatari",
    desc: "Un État derrière le club : budget illimité, image à soigner, Ligue des Champions ou rien.",
    patienceStart: 70, exigence: 9 },
  { id: "saoudien", icon: "🇸🇦", nom: "Fonds souverain saoudien",
    desc: "L'argent coule à flots et les stars doivent suivre. La patience, elle, est très courte.",
    patienceStart: 65, exigence: 10 },
  { id: "chinois", icon: "🇨🇳", nom: "Consortium chinois",
    desc: "Un groupe industriel qui veut des résultats et une vitrine en Asie.",
    patienceStart: 80, exigence: 7 },
  { id: "americain", icon: "🇺🇸", nom: "Fonds d'investissement américain",
    desc: "Des investisseurs qui veulent du spectacle, des chiffres et une marque mondiale.",
    patienceStart: 85, exigence: 6 },
  { id: "multinationale", icon: "🏢", nom: "Multinationale",
    desc: "Un géant mondial qui achète le club comme un panneau publicitaire géant.",
    patienceStart: 90, exigence: 5 },
];

export function findOwnerType(id) {
  return OWNER_TYPES.find((o) => o.id === id) || OWNER_TYPES[0];
}

export function defaultOwners(scenarioId, ownerTypeId) {
  if (scenarioId !== "argent") return null;
  const type = findOwnerType(ownerTypeId);
  return {
    type: type.id,
    nom: type.nom,
    patience: type.patienceStart,
    patienceMax: 100,
    objectives: [],
    fired: false,
    licenciementMessage: null,
  };
}

export const PRESS_MEMORY_LIMITS = { questions: 96, answers: 144, medias: 8, templates: 64 };

export function defaultCamps() {
  return {
    // Fil presse : articles, rumeurs, pronos, résultats commentés.
    // Plafonné (fluidité + sauvegarde légère).
    feed: [],
    // Rumeurs actives : vérité secrète stockée, jamais affichée
    // avant la révélation.
    rumors: [],
    // Crédibilité par média et par journaliste (0-100, départ 60).
    credibility: {},
    journalistCredibility: {},
    // Mémoire des journalistes : rancunes, scoops, humiliations.
    journalistMemory: {},
    // Objectifs direction : saison + bloc de 5 matchs en cours.
    direction: {
      seasonObjective: null,
      blockObjective: null,
      blockIndex: 0,
      warnings: 0,
      judgments: [],
      announcedSeason: null,
    },
    // Fans : posts récents plafonnés, humeur des réseaux.
    fanPosts: [],
    fanMood: 0, // -100..100, mémoire courte des réseaux
    // Conséquences différées des décisions du coach.
    pendingEffects: [],
    // Décisions en attente présentées au coach (jamais jouées à sa place).
    pendingDecision: null,
    // Conférences faites / skippées (skip = aucune punition).
    // answered/skippedMatchIds : « avant:<matchId> » / « apres:<matchId> »,
    // plafonnés — empêchent de rejouer (et farmer) la même conférence
    // en rouvrant la feuille ou en double-cliquant Envoyer.
    conferences: { avant: 0, apres: 0, skipped: 0, lastAvantMatchId: null,
      lastApresMatchId: null, answered: [], skippedMatchIds: [] },
    // Mémoire anti-répétition de la presse (bug signalé par Dawells :
    // « toujours les mêmes questions et mêmes réponses »). Ids des
    // questions, réponses proposées, médias et gabarits (rumeurs,
    // pronos, posts fans…) récemment utilisés, du plus récent au plus
    // ancien, plafonnés : la génération évite tout ce qui est dedans
    // tant qu'il reste du frais. Persistée dans l'état existant,
    // migration douce (défaut vide) pour les anciennes sauvegardes.
    pressMemory: { questions: [], answers: [], medias: [], templates: [] },
    decisionPostponedRound: null, // décision reportée : pas recréée le même round
    rumorSeq: 0, // ids de rumeurs uniques même après plafonnement de la liste
    lastBlockJudged: -1, // aucun bloc jugé (le bloc 0 reste à juger)
    lastRumorRound: -10,
  };
}

export function ensureCamps(career) {
  if (!career.camps || typeof career.camps !== "object") {
    career.camps = defaultCamps();
    return career.camps;
  }
  const d = defaultCamps();
  for (const k of Object.keys(d)) {
    if (career.camps[k] === undefined) career.camps[k] = d[k];
  }
  for (const k of ["feed", "rumors", "fanPosts", "pendingEffects"]) {
    if (!Array.isArray(career.camps[k])) career.camps[k] = [];
  }
  for (const k of ["credibility", "journalistCredibility", "journalistMemory"]) {
    if (!career.camps[k] || typeof career.camps[k] !== "object") career.camps[k] = {};
  }
  if (!career.camps.direction || typeof career.camps.direction !== "object") {
    career.camps.direction = d.direction;
  }
  if (!Array.isArray(career.camps.direction.judgments)) career.camps.direction.judgments = [];
  if (!career.camps.conferences || typeof career.camps.conferences !== "object") {
    career.camps.conferences = d.conferences;
  }
  // Sanitisation (imports abîmés / anciennes sauvegardes) : compteurs
  // numériques (sinon undefined+1 = NaN), listes d'objets, mémoires
  // journalistes objets (sinon affecter une propriété à un primitif
  // lève en mode strict), mémoire anti-répétition plafonnée.
  const camps = career.camps;
  for (const k of ["feed", "rumors", "fanPosts", "pendingEffects"]) {
    camps[k] = camps[k].filter((x) => x && typeof x === "object");
  }
  for (const k of ["credibility", "journalistCredibility"]) {
    for (const id of Object.keys(camps[k])) {
      if (!Number.isFinite(camps[k][id])) delete camps[k][id];
    }
  }
  for (const id of Object.keys(camps.journalistMemory)) {
    if (!camps.journalistMemory[id] || typeof camps.journalistMemory[id] !== "object") {
      camps.journalistMemory[id] = {};
    }
  }
  if (!Number.isFinite(camps.direction.warnings)) camps.direction.warnings = 0;
  if (!Number.isFinite(camps.fanMood)) camps.fanMood = 0;
  if (!Number.isFinite(camps.lastRumorRound)) camps.lastRumorRound = -10;
  if (!Number.isFinite(camps.lastBlockJudged)) camps.lastBlockJudged = -1;
  if (!Number.isFinite(camps.rumorSeq)) camps.rumorSeq = 0;
  const conf = camps.conferences;
  for (const k of ["avant", "apres", "skipped"]) {
    if (!Number.isFinite(conf[k])) conf[k] = 0;
  }
  for (const k of ["answered", "skippedMatchIds"]) {
    conf[k] = Array.isArray(conf[k])
      ? conf[k].filter((x) => typeof x === "string").slice(0, 60) : [];
  }
  // Amorçage depuis l'ancien format : la dernière conférence tenue
  // avant la mise à jour ne doit pas pouvoir être rejouée.
  if (conf.lastAvantMatchId && !conf.answered.includes(`avant:${conf.lastAvantMatchId}`)) {
    conf.answered.push(`avant:${conf.lastAvantMatchId}`);
  }
  if (conf.lastApresMatchId && !conf.answered.includes(`apres:${conf.lastApresMatchId}`)) {
    conf.answered.push(`apres:${conf.lastApresMatchId}`);
  }
  if (!camps.pressMemory || typeof camps.pressMemory !== "object") {
    camps.pressMemory = d.pressMemory;
  }
  for (const k of Object.keys(PRESS_MEMORY_LIMITS)) {
    camps.pressMemory[k] = Array.isArray(camps.pressMemory[k])
      ? camps.pressMemory[k].filter((x) => typeof x === "string")
        .slice(0, PRESS_MEMORY_LIMITS[k])
      : [];
  }
  return career.camps;
}

// Ids de styles valides (miroir léger des listes de vestiaire.js,
// vérifié par tests-bugs-integration.mjs) : model.js normalise les
// ids sans charger tout vestiaire.js au démarrage.
export const STYLE_TERRAIN_IDS = ["gardien-moderne", "gardien-ligne", "gardien-libero", "defenseur-rugueux", "defenseur-relanceur", "defenseur-rapide", "lateral-offensif", "lateral-defensif", "stoppeur", "milieu-createur", "box-to-box", "recuperateur", "meneur-recule", "milieu-ancre", "milieu-offensif-libre", "ailier-rapide", "ailier-dribbleur", "ailier-rentrant", "ailier-centreur", "pivot", "renard-surfaces", "faux-9", "attaquant-complet", "second-attaquant", "sprinteur-profondeur", "polyvalent"];
export const STYLE_HORS_IDS = ["travailleur", "franc", "leader-silencieux", "showman", "loyal", "exigeant", "protecteur-jeunes", "mercenaire", "stratege", "motivateur", "pere-famille", "disciplinaire", "innovateur", "pragmatique", "romantique-beau-jeu", "gagneur"];
export const SUB_TACTIC_IDS = ["aucune", "pressing-haut", "bloc-bas", "largeur-max", "axe-renforce", "transitions-eclair", "possession-securisee", "jeunes-lances", "cadres-veterans"];
export const SUB_PHILOSOPHY_IDS = ["aucune", "gagner-dabord", "beau-jeu", "groupe-soude", "meritocratie", "confiance-jeunes", "discipline", "spectacle", "pragmatisme"];
export const normalizeStyleId = (ids, id) => ids.includes(id) ? id : ids[0];
