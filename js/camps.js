// iFutiball — les camps vivants (étape 11, 2026-12-22).
//
// Dawells a apporté un brouillon (donné par Claude) : presse,
// direction et fans comme des camps avec intérêts, mémoire et
// logique propre, rumeurs à vérité secrète, conséquences différées,
// décisions du coach en 3 choix + réponse libre. Adapté au jeu
// existant : pas de tour par tour, les camps vivent dans le rythme
// d'iFutiball (saisie de match, mois tous les 5 matchs, cérémonie).
// Précisions Dawells : conférence de presse AVANT et APRÈS chaque
// match, rapide, skippable sans punition.
//
// LA PRESSE : les 21 vrais médias (presse.js, logos, logique par
// média) + journalistes récurrents avec style (le sérieux, le
// provocateur, le pro-club, le rancunier). Ragots, rumeurs,
// résultats commentés, pronostics, conférences. Ils peuvent se
// tromper, exagérer ou mentir pour l'audience : chaque rumeur a une
// VÉRITÉ SECRÈTE stockée (vraie / exagérée / fausse), révélée
// quelques matchs plus tard ; la crédibilité du média et du
// journaliste monte ou chute quand la vérité sort.
//
// LA DIRECTION : objectif de saison + objectif par bloc de 5 matchs,
// clairs et mesurables, annoncés au départ et à chaque bloc.
// Jugement à la fin de chaque bloc : félicitations, avertissement,
// budget modifié, confiance, licenciement si échecs répétés
// (cohérent avec la patience « L'argent va gagner » et la confiance
// des missions). Elle pense résultats, argent et image.
//
// LES FANS : réseaux sociaux, posts courts, pseudos récurrents
// (l'ultra, l'optimiste, l'analyste, le troll). Réactions rapides
// et émotionnelles, rumeurs crues ou rejetées, chouchou intégré.
//
// RÈGLES : chaque camp a mémoire et logique ; les décisions du
// coach ont des conséquences, parfois différées ; les camps
// s'influencent (rumeur -> fans agités -> direction inquiète ->
// pression). On n'invente jamais les choix du coach : événements
// présentés avec 3 choix + réponse libre, conséquences montrées.
//
// Logique pure, aucun DOM, testable en Node. Chargé à la demande
// (ensureLogic) : rien au démarrage, fluidité A15 d'abord.

import { seededRng } from "./mercato.js";
import { PRESSE, presseForLeague, presseLeagueId } from "./presse.js";
import { coachStyleModifiers } from "./vestiaire.js";

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

// Le style hors terrain module les réactions des camps : showman et
// romantique amplifient fans/presse, stratège/pragmatique rassurent
// la direction, motivateur/père de famille protègent le vestiaire,
// innovateur intrigue la presse mais déroute parfois la direction.
export function applyCoachStyleToCampEffects(career, effets = {}) {
  const mods = coachStyleModifiers(career);
  const out = { fans: effets.fans || 0, direction: effets.direction || 0,
    vestiaire: effets.vestiaire || 0, presse: effets.presse || 0 };
  if (out.fans && mods.fansFactor) out.fans = Math.round(out.fans * mods.fansFactor);
  if (out.fans && mods.conferenceFans) out.fans += Math.sign(out.fans) * mods.conferenceFans;
  if (mods.conferenceDirection && out.direction >= 0) out.direction += mods.conferenceDirection;
  if (mods.conferenceDirection && out.direction < 0 && mods.conferenceDirection < 0) {
    out.direction += mods.conferenceDirection;
  }
  if (mods.conferenceVestiaire && out.vestiaire >= 0) out.vestiaire += mods.conferenceVestiaire;
  if (mods.conferencePresse && out.presse >= 0) out.presse += mods.conferencePresse;
  return out;
}
const pick = (rng, arr) => arr[Math.floor(rng() * arr.length) % arr.length];

// ---------------------------------------------------------------------
// Journalistes récurrents : un par média du championnat, style fixe.
// Noms inventés (pas de vrais journalistes) : le média est réel, la
// plume est un personnage du jeu, avec mémoire et crédibilité.
// ---------------------------------------------------------------------

export const JOURNALIST_STYLES = {
  serieux: { id: "serieux", icon: "🧐", nom: "Le sérieux",
    desc: "Vérifie avant de publier. Se trompe rarement, mais n'a pas toujours le scoop.",
    fiabilite: 0.85, exageration: 0.1, audience: 0.4 },
  provocateur: { id: "provocateur", icon: "🔥", nom: "Le provocateur",
    desc: "Cherche la polémique et l'audience. Exagère, parfois invente.",
    fiabilite: 0.4, exageration: 0.8, audience: 1 },
  proclub: { id: "proclub", icon: "📣", nom: "Le pro-club",
    desc: "Défend son club de cœur contre vents et marées, quitte à arranger la vérité.",
    fiabilite: 0.55, exageration: 0.5, audience: 0.6 },
  rancunier: { id: "rancunier", icon: "🐍", nom: "Le rancunier",
    desc: "N'oublie jamais un camouflet. Si tu le ridiculises en conférence, il s'en souviendra.",
    fiabilite: 0.6, exageration: 0.55, audience: 0.7 },
};

// Style par média, cohérent avec sa ligne (presse.js).
const MEDIA_JOURNALIST = {
  "bbc-sport": ["Eleanor Hart", "serieux"],
  "sky-sports": ["Danny Cole", "provocateur"],
  "the-athletic": ["Priya Nair", "serieux"],
  "talksport": ["Big Ron Doyle", "provocateur"],
  "marca": ["Javier Montes", "proclub"],
  "as": ["Lucía Ferrer", "serieux"],
  "mundo-deportivo": ["Oriol Vidal", "proclub"],
  "sport": ["Marc Puig", "provocateur"],
  "gazzetta": ["Alessandro Riva", "serieux"],
  "corriere-sport": ["Marco De Santis", "proclub"],
  "tuttosport": ["Giulia Ferrero", "serieux"],
  "bild": ["Klaus Berger", "provocateur"],
  "kicker": ["Stefan Wagner", "serieux"],
  "sky-sport-de": ["Lena Hoffmann", "provocateur"],
  "lequipe": ["Claire Vasseur", "serieux"],
  "rmc-sport": ["Karim Bensaïd", "provocateur"],
  "foot-mercato": ["Théo Marchand", "rancunier"],
  "a-bola": ["Rui Almeida", "proclub"],
  "record": ["Inês Carvalho", "serieux"],
  "o-jogo": ["Tiago Ferreira", "proclub"],
  "maisfutebol": ["João Pedro Lima", "rancunier"],
};

export function journalistForMedia(mediaId) {
  const found = MEDIA_JOURNALIST[mediaId];
  if (!found) return null;
  const media = PRESSE.find((m) => m.id === mediaId) || null;
  return { mediaId, nom: found[0], style: JOURNALIST_STYLES[found[1]],
    mediaNom: media ? media.nom : mediaId };
}

// ---------------------------------------------------------------------
// Fans : pseudos récurrents, archétypes fixes, mémoire des posts.
// ---------------------------------------------------------------------

export const FAN_ARCHETYPES = [
  { id: "ultra", icon: "🧨", pseudo: "@UltraDuVirage", nom: "L'ultra",
    desc: "Le club avant tout. Adore ou déteste, jamais entre les deux." },
  { id: "optimiste", icon: "🌈", pseudo: "@ToujoursYcroire", nom: "L'optimiste",
    desc: "Voit du positif partout, même après un 0-4." },
  { id: "analyste", icon: "📊", pseudo: "@StatsEtTactique", nom: "L'analyste",
    desc: "Chiffres, xG et schémas. Respecté, parfois insupportable." },
  { id: "troll", icon: "🤡", pseudo: "@CoachDuCanapé", nom: "Le troll",
    desc: "Provoque pour exister. Croit toutes les rumeurs qui arrangent son buzz." },
  { id: "ancien", icon: "👴", pseudo: "@DepuisLesAnnees90", nom: "L'ancien",
    desc: "A tout vu depuis 30 ans. Compare tout à la grande époque." },
  { id: "jeune", icon: "📱", pseudo: "@GenerationHighlight", nom: "Le jeune",
    desc: "Vit pour les highlights et le chouchou du moment." },
];

// ---------------------------------------------------------------------
// État des camps dans la carrière (migration douce : défauts vides,
// rien n'est perdu, les anciennes carrières démarrent les camps à
// leur prochain match).
// ---------------------------------------------------------------------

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
    conferences: { avant: 0, apres: 0, skipped: 0, lastAvantMatchId: null, lastApresMatchId: null },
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
  return career.camps;
}

const FEED_LIMIT = 40;
const FAN_POSTS_LIMIT = 30;
const JUDGMENTS_LIMIT = 12;

function pushFeed(camps, item) {
  camps.feed.unshift(item);
  if (camps.feed.length > FEED_LIMIT) camps.feed.length = FEED_LIMIT;
}
function pushFanPost(camps, post) {
  camps.fanPosts.unshift(post);
  if (camps.fanPosts.length > FAN_POSTS_LIMIT) camps.fanPosts.length = FAN_POSTS_LIMIT;
}

export function mediaCredibility(camps, mediaId) {
  const v = camps.credibility[mediaId];
  return Number.isFinite(v) ? v : 60;
}
export function journalistCredibility(camps, mediaId) {
  const v = camps.journalistCredibility[mediaId];
  return Number.isFinite(v) ? v : 60;
}

function adjustCredibility(camps, mediaId, delta) {
  camps.credibility[mediaId] = clamp(mediaCredibility(camps, mediaId) + delta, 0, 100);
  camps.journalistCredibility[mediaId] =
    clamp(journalistCredibility(camps, mediaId) + delta, 0, 100);
}

// Médias du championnat de la carrière (D2 hérite du pays). Hors des
// 6 championnats suivis : pas de rédaction dédiée, les camps presse
// restent silencieux mais direction et fans vivent quand même.
export function careerMedias(career) {
  const base = presseLeagueId(career && career.club && career.club.leagueId);
  return base ? presseForLeague(base) : [];
}

function rngFor(career, salt) {
  return seededRng(`${career.id}|s${career.season}|${salt}`);
}

// ---------------------------------------------------------------------
// LA DIRECTION : objectif de saison + objectif par bloc de 5 matchs.
// Mesurables : points, victoires, buts, invincibilité, clean sheets.
// Calibrés sur la force du club et le scénario : un géant doit
// gagner, un promu doit survivre, « L'argent va gagner » exige
// l'absurde mais réaliste, le mort demande de reconstruire.
// ---------------------------------------------------------------------

export function directionSeasonObjective(career, clubForce) {
  const force = Number.isFinite(clubForce) ? clubForce : 2.5;
  const scenario = career.scenarioId || "normal";
  let points = Math.round(18 + force * 5); // 20 matchs : 23 (force 1) à 43 (force 5)
  if (scenario === "argent") points = Math.round(points * 1.18);
  if (scenario === "mort") points = Math.max(10, Math.round(points * 0.45));
  if (scenario === "perilleux") points = Math.round(points * 0.75);
  if (scenario === "defi") points = Math.round(points * 1.08);
  return {
    type: "points-saison", target: points, season: career.season,
    label: `${points} points sur la saison (20 matchs)`,
    raison: scenario === "argent"
      ? "Les propriétaires ont payé pour dominer : résultats, image, rien d'autre."
      : scenario === "mort"
        ? "Survivre et reconstruire : chaque point est une brique du nouveau club."
        : "La direction pense résultats, argent et image : un cap clair pour la saison.",
  };
}

export function directionBlockObjective(career, clubForce, blockIndex) {
  const force = Number.isFinite(clubForce) ? clubForce : 2.5;
  const scenario = career.scenarioId || "normal";
  const rng = rngFor(career, `bloc-${blockIndex}`);
  const types = ["points", "victoires", "buts", "invaincu", "cleanSheets"];
  const type = types[Math.floor(rng() * types.length) % types.length];
  let target;
  if (type === "points") {
    target = clamp(Math.round(3 + force * 1.4), 4, 12);
    if (scenario === "argent") target = Math.min(15, target + 2);
    if (scenario === "mort") target = Math.max(2, target - 3);
  } else if (type === "victoires") {
    target = force >= 4 ? 4 : force >= 3 ? 3 : 2;
    if (scenario === "argent") target = Math.min(5, target + 1);
    if (scenario === "mort") target = Math.max(1, target - 1);
  } else if (type === "buts") {
    target = clamp(Math.round(4 + force * 1.6), 5, 13);
  } else if (type === "invaincu") {
    target = force >= 3.5 ? 4 : 3;
  } else {
    target = force >= 3.5 ? 3 : 2;
  }
  const labels = {
    points: `${target} points sur les 5 prochains matchs`,
    victoires: `${target} victoire${target > 1 ? "s" : ""} sur les 5 prochains matchs`,
    buts: `${target} buts marqués sur les 5 prochains matchs`,
    invaincu: `Rester invaincu sur ${target} des 5 prochains matchs`,
    cleanSheets: `${target} match${target > 1 ? "s" : ""} sans encaisser sur les 5 prochains`,
  };
  return {
    type, target, blockIndex,
    fromRound: blockIndex * 5 + 1, toRound: blockIndex * 5 + 5,
    label: labels[type],
    raison: scenario === "argent"
      ? "Objectif des propriétaires : court, chiffré, sans excuses."
      : "Objectif de la direction pour ce bloc de 5 matchs : clair et mesurable.",
  };
}

// Annonce (ou ré-annonce) les objectifs : au départ de la carrière
// et à chaque nouveau bloc. Retourne les messages à montrer.
export function ensureDirectionObjectives(career, clubForce, round) {
  const camps = ensureCamps(career);
  const dir = camps.direction;
  const messages = [];
  if (!dir.seasonObjective || dir.seasonObjective.season !== career.season) {
    dir.seasonObjective = directionSeasonObjective(career, clubForce);
    dir.announcedSeason = career.season;
    messages.push(`🏛️ Direction — objectif de saison : ${dir.seasonObjective.label}. ${dir.seasonObjective.raison}`);
  }
  const blockIndex = Math.floor(Math.max(0, round || 0) / 5);
  if (!dir.blockObjective || dir.blockObjective.blockIndex !== blockIndex) {
    // On n'écrase jamais un bloc terminé mais non jugé : le jugement
    // le remplace et annonce le suivant. lastBlockJudged démarre à
    // -1 (aucun bloc jugé), sinon le bloc 0 passerait pour jugé.
    const current = dir.blockObjective;
    const currentUnjudged = current && camps.lastBlockJudged < current.blockIndex;
    if (!currentUnjudged) {
      dir.blockObjective = directionBlockObjective(career, clubForce, blockIndex);
      dir.blockIndex = blockIndex;
      messages.push(`🏛️ Direction — objectif du bloc (matchs ${dir.blockObjective.fromRound}-${dir.blockObjective.toRound}) : ${dir.blockObjective.label}.`);
    }
  }
  return messages;
}

// Progression mesurable d'un objectif de bloc sur les résultats du bloc.
export function blockProgress(objective, blockMatches) {
  const played = blockMatches.filter((m) => m.played);
  let progress = 0;
  for (const m of played) {
    const gf = m.scoreFor || 0, ga = m.scoreAgainst || 0;
    if (objective.type === "points") progress += gf > ga ? 3 : gf === ga ? 1 : 0;
    else if (objective.type === "victoires") progress += gf > ga ? 1 : 0;
    else if (objective.type === "buts") progress += gf;
    else if (objective.type === "invaincu") progress += gf >= ga ? 1 : 0;
    else if (objective.type === "cleanSheets") progress += ga === 0 ? 1 : 0;
  }
  return { progress, played: played.length, target: objective.target,
    achieved: progress >= objective.target };
}

// Jugement de fin de bloc : félicitations, avertissement, budget
// modifié, confiance, licenciement si échecs répétés. Cohérent avec
// la patience des propriétaires (argent) : là-bas, la jauge décide
// déjà ; ici on la nourrit sans double licenciement en un bloc.
export function judgeDirectionBlock(career, clubForce, blockMatches, options = {}) {
  const camps = ensureCamps(career);
  const dir = camps.direction;
  const objective = dir.blockObjective;
  if (!objective) return null;
  if (camps.lastBlockJudged >= objective.blockIndex) return null;
  const { progress, target, achieved } = blockProgress(objective, blockMatches);
  const ratio = target > 0 ? progress / target : 1;
  const verdict = achieved ? "reussi" : ratio >= 0.6 ? "partiel" : "echoue";
  const messages = [];
  let budgetDeltaEUR = 0;
  let confidenceDelta = 0;
  let fired = false;

  if (!career.mercato) career.mercato = { fans: 55, confidenceDelta: 0, budgetEUR: null };
  const budget = Number.isFinite(career.mercato.budgetEUR) ? career.mercato.budgetEUR : 0;

  if (verdict === "reussi") {
    dir.warnings = Math.max(0, dir.warnings - 1);
    confidenceDelta = 6;
    budgetDeltaEUR = career.scenarioId === "mort" ? 0
      : Math.round(Math.max(200000, budget * 0.03) / 100000) * 100000;
    messages.push(`🏛️ Direction : objectif du bloc atteint (${progress}/${target}). Félicitations, entraîneur${budgetDeltaEUR ? ` — enveloppe mercato +${Math.round(budgetDeltaEUR / 100000) / 10} M€` : ""}.`);
  } else if (verdict === "partiel") {
    confidenceDelta = -3;
    messages.push(`🏛️ Direction : objectif du bloc manqué de peu (${progress}/${target}). Pas d'avertissement formel, mais la confiance s'érode.`);
  } else {
    dir.warnings += 1;
    confidenceDelta = -10;
    budgetDeltaEUR = career.scenarioId === "mort" ? 0
      : -Math.round(Math.min(budget * 0.08, Math.max(200000, budget * 0.05)) / 100000) * 100000;
    messages.push(`🏛️ Direction : objectif du bloc échoué (${progress}/${target}). Avertissement n°${dir.warnings}${budgetDeltaEUR ? ` et enveloppe mercato réduite de ${Math.round(-budgetDeltaEUR / 100000) / 10} M€` : ""}.`);
  }

  // Licenciement : échecs répétés. Trois avertissements = dehors,
  // sauf parcours mort (on ne licencie pas le sauveur d'un club
  // détruit sur un bloc) ; argent : la patience décide, on la
  // pénalise fortement sans court-circuiter sa jauge.
  if (verdict === "echoue" && dir.warnings >= 3 && career.scenarioId !== "mort"
      && career.scenarioId !== "argent" && !career.fired) {
    fired = true;
    career.fired = true;
    messages.push("🚪 Direction : trois avertissements, c'est terminé. Tu es licencié — le marché des entraîneurs t'attend dans le Vestiaire.");
  }
  if (verdict === "echoue" && career.scenarioId === "argent" && career.owners
      && !career.owners.fired) {
    career.owners.patience = clamp((career.owners.patience || 0) - 18, 0, 100);
    messages.push(`💰 Les propriétaires n'ont pas aimé ce bloc : patience à ${Math.round(career.owners.patience)} %.`);
    if (career.owners.patience <= 0) {
      career.owners.fired = true;
      career.fired = true;
      fired = true;
      career.owners.licenciementMessage =
        "Les propriétaires ont perdu patience après l'objectif de bloc échoué : tu es licencié. L'argent a gagné, pas toi.";
      messages.push("🚪 Les propriétaires te licencient. Direction le marché des entraîneurs.");
    }
  }

  if (budgetDeltaEUR && Number.isFinite(career.mercato.budgetEUR)) {
    career.mercato.budgetEUR = Math.max(0, career.mercato.budgetEUR + budgetDeltaEUR);
  }
  career.mercato.confidenceDelta = clamp(
    (career.mercato.confidenceDelta || 0) + confidenceDelta, -60, 60);

  const judgment = {
    season: career.season, blockIndex: objective.blockIndex,
    objectiveLabel: objective.label, progress, target, verdict,
    warnings: dir.warnings, budgetDeltaEUR, confidenceDelta, fired,
    round: options.round ?? objective.toRound,
  };
  dir.judgments.unshift(judgment);
  if (dir.judgments.length > JUDGMENTS_LIMIT) dir.judgments.length = JUDGMENTS_LIMIT;
  camps.lastBlockJudged = Math.max(camps.lastBlockJudged, objective.blockIndex);
  // Nouveau bloc annoncé tout de suite : le coach sait où il va.
  const nextBlock = objective.blockIndex + 1;
  dir.blockObjective = directionBlockObjective(career, clubForce, nextBlock);
  dir.blockIndex = nextBlock;
  messages.push(`🏛️ Nouvel objectif du bloc (matchs ${dir.blockObjective.fromRound}-${dir.blockObjective.toRound}) : ${dir.blockObjective.label}.`);
  return { judgment, messages };
}

// ---------------------------------------------------------------------
// RUMEURS : vérité secrète cohérente, révélation différée,
// crédibilité qui évolue. Sujets ancrés dans l'état réel du club :
// joueur du vestiaire, chouchou, capitaine, entraîneur, mercato.
// ---------------------------------------------------------------------

const RUMOR_TEMPLATES = [
  { sujet: "transfert-star",
    titre: (c) => `${c.joueur} dans le viseur d'un géant européen ?`,
    texte: (c) => `Selon nos informations, ${c.joueur} serait suivi de très près. Le club démentirait en privé, mais le dossier existerait bel et bien.` },
  { sujet: "vestiaire-tension",
    titre: () => "Tensions dans le vestiaire ?",
    texte: (c) => `Plusieurs joueurs s'interrogeraient sur les choix de ${c.coach}. L'ambiance ne serait plus aussi sereine qu'on le dit.` },
  { sujet: "coach-menace",
    titre: (c) => `${c.coach} sur un siège éjectable ?`,
    texte: () => "La direction aurait dressé une liste de successeurs. Encore quelques faux pas et le couperet pourrait tomber." },
  { sujet: "prolongation",
    titre: (c) => `${c.joueur} vers une prolongation surprise ?`,
    texte: (c) => `Les discussions avanceraient en coulisses pour blinder ${c.joueur}. Annonce possible très bientôt.` },
  { sujet: "recrue-cible",
    titre: () => "Une recrue surprise en préparation ?",
    texte: (c) => `${c.club} préparerait un coup en silence pour le prochain mercato. Le nom circule déjà dans les rédactions.` },
  { sujet: "capitaine-doute",
    titre: (c) => `Le brassard de ${c.joueur} remis en question ?`,
    texte: (c) => `Le statut de capitaine de ${c.joueur} ferait débat en interne. ${c.coach} trancherait bientôt.` },
];

function rumorContext(career) {
  const squad = career.squad || [];
  const v = career.vestiaire || {};
  const nameOf = (key) => {
    const pl = squad.find((x) => x.key === key);
    return pl ? pl.name : null;
  };
  const star = nameOf(v.favoriteKey) || nameOf(v.fansFavoriteKey) ||
    (squad[0] && squad[0].name) || "la star de l'équipe";
  return {
    joueur: star,
    capitaine: nameOf(v.captainKey) || star,
    coach: career.manager || "l'entraîneur",
    club: career.club.name,
  };
}

// Crée une rumeur si le rythme le permet (pas à chaque match : la
// presse a aussi ses semaines calmes). La vérité est tirée selon la
// fiabilité du journaliste : le sérieux ment rarement, le
// provocateur invente pour l'audience, le pro-club arrange, le
// rancunier vise le coach s'il a une rancune en mémoire.
export function maybeCreateRumor(career, round, options = {}) {
  const camps = ensureCamps(career);
  const medias = careerMedias(career);
  if (!medias.length) return null;
  if (!options.force && round - camps.lastRumorRound < 2) return null;
  const rng = rngFor(career, `rumeur-${round}-${camps.rumors.length}`);
  if (!options.force && rng() > 0.55) return null;
  const media = pick(rng, medias);
  const journalist = journalistForMedia(media.id);
  const style = journalist.style;
  const memory = camps.journalistMemory[media.id] || {};
  const ctx = rumorContext(career);
  let template = pick(rng, RUMOR_TEMPLATES);
  if (style.id === "rancunier" && memory.rancune) {
    template = RUMOR_TEMPLATES.find((t) => t.sujet === "coach-menace");
  }
  if (template.sujet === "capitaine-doute") ctx.joueur = ctx.capitaine;

  // Vérité secrète : jamais affichée avant révélation.
  const roll = rng();
  let verite;
  if (roll < style.fiabilite * 0.7) verite = "vraie";
  else if (roll < style.fiabilite * 0.7 + 0.35) verite = "exageree";
  else verite = "fausse";

  const rumor = {
    id: `r${career.season}-${round}-${camps.rumors.length}`,
    mediaId: media.id, mediaNom: media.nom,
    journaliste: journalist.nom, styleId: style.id,
    sujet: template.sujet,
    titre: template.titre(ctx),
    texte: template.texte(ctx),
    verite, // secret : ne jamais rendre dans l'UI avant revealRound
    createdRound: round,
    revealRound: round + 2 + Math.floor(rng() * 3), // 2 à 4 matchs plus tard
    revealed: false,
    coachReaction: null,
  };
  camps.rumors.unshift(rumor);
  if (camps.rumors.length > 12) camps.rumors.length = 12;
  camps.lastRumorRound = round;
  pushFeed(camps, {
    kind: "rumeur", round, season: career.season,
    mediaId: media.id, mediaNom: media.nom, journaliste: journalist.nom,
    titre: rumor.titre, texte: rumor.texte, rumorId: rumor.id,
  });
  // Influence entre camps : la rumeur agite les fans tout de suite.
  const fanPosts = fanPostsForRumor(career, rumor, rng);
  return { rumor, fanPosts };
}

// Révélation des rumeurs arrivées à échéance : la vérité sort, la
// crédibilité du média et du journaliste évolue, les fans réagissent
// à avoir cru (ou non) au ragots.
export function revealDueRumors(career, round) {
  const camps = ensureCamps(career);
  const revealed = [];
  const messages = [];
  for (const rumor of camps.rumors) {
    if (rumor.revealed || round < rumor.revealRound) continue;
    rumor.revealed = true;
    let delta = 0;
    let verdict;
    if (rumor.verite === "vraie") {
      delta = 8;
      verdict = "C'était vrai. Le scoop était réel, la rédaction savoure.";
    } else if (rumor.verite === "exageree") {
      delta = -3;
      verdict = "Il y avait un fond de vérité, mais largement exagéré pour faire vendre.";
    } else {
      delta = -12;
      verdict = "C'était faux. Un ragots inventé de toutes pièces.";
    }
    adjustCredibility(camps, rumor.mediaId, delta);
    const memory = camps.journalistMemory[rumor.mediaId] || {};
    memory.scoops = (memory.scoops || 0) + (rumor.verite === "vraie" ? 1 : 0);
    memory.faux = (memory.faux || 0) + (rumor.verite === "fausse" ? 1 : 0);
    camps.journalistMemory[rumor.mediaId] = memory;
    pushFeed(camps, {
      kind: "revelation", round, season: career.season,
      mediaId: rumor.mediaId, mediaNom: rumor.mediaNom,
      journaliste: rumor.journaliste,
      titre: `Vérité sur la rumeur : ${rumor.titre}`,
      texte: `${verdict} Crédibilité de ${rumor.mediaNom} : ${mediaCredibility(camps, rumor.mediaId)}/100.`,
      rumorId: rumor.id, verite: rumor.verite,
    });
    messages.push(`📰 ${rumor.mediaNom} — rumeur « ${rumor.titre} » : ${verdict} (crédibilité ${mediaCredibility(camps, rumor.mediaId)}/100)`);
    // Fans : ceux qui ont cru à une fausse rumeur se sentent floués.
    if (rumor.verite === "fausse") {
      camps.fanMood = clamp(camps.fanMood - 6, -100, 100);
      pushFanPost(camps, fanPost(career, "troll", round,
        `On nous a vendu du vent avec cette histoire. ${rumor.mediaNom}, on s'en souviendra.`));
    } else if (rumor.verite === "vraie") {
      pushFanPost(camps, fanPost(career, "analyste", round,
        `Je l'avais dit : quand ${rumor.journaliste} publie, il faut écouter. Scoop confirmé.`));
    }
    revealed.push(rumor);
  }
  return { revealed, messages };
}

// ---------------------------------------------------------------------
// FANS : posts courts, pseudos récurrents, réactions émotionnelles.
// ---------------------------------------------------------------------

function fanPost(career, archetypeId, round, texte) {
  const a = FAN_ARCHETYPES.find((x) => x.id === archetypeId) || FAN_ARCHETYPES[0];
  return { archetypeId: a.id, pseudo: a.pseudo, icon: a.icon, nom: a.nom,
    texte, round, season: career.season };
}

export function fanPostsForRumor(career, rumor, rng) {
  const camps = ensureCamps(career);
  const posts = [];
  const cred = mediaCredibility(camps, rumor.mediaId);
  // Les fans croient selon la crédibilité du média et leur archétype :
  // le troll croit tout ce qui buzze, l'analyste attend les preuves.
  const reactions = [
    ["troll", `🚨 ${rumor.titre} Je le savais, ça sentait le roussi depuis des semaines !`],
    ["ultra", cred >= 60
      ? `Si ${rumor.mediaNom} le dit, c'est sérieux. On veut des réponses, coach.`
      : `${rumor.mediaNom} raconte n'importe quoi comme d'habitude. On ne touche pas à notre club.`],
    ["analyste", `Rumeur ${rumor.mediaNom} (crédibilité ${cred}/100). Attendons les faits avant de paniquer.`],
    ["optimiste", `Et si c'était une bonne nouvelle déguisée ? Restons derrière l'équipe 💪`],
  ];
  const chosen = reactions
    .sort(() => rng() - 0.5)
    .slice(0, 2 + Math.floor(rng() * 2));
  for (const [arch, texte] of chosen) {
    const post = fanPost(career, arch, rumor.createdRound, texte);
    pushFanPost(camps, post);
    posts.push(post);
  }
  // Agitation : une rumeur crue fait monter la pression.
  if (cred >= 55) camps.fanMood = clamp(camps.fanMood - 8, -100, 100);
  return posts;
}

export function fanPostsForResult(career, match, outcome, round) {
  const camps = ensureCamps(career);
  const rng = rngFor(career, `fans-${round}`);
  const score = `${match.scoreFor}–${match.scoreAgainst}`;
  const opp = match.opponent;
  const v = career.vestiaire || {};
  const fav = (career.squad || []).find((x) => x.key === v.fansFavoriteKey);
  const pools = {
    V: [
      ["ultra", `VICTOIRE ${score} contre ${opp} 🔥 C'est ça, notre club !`],
      ["optimiste", `Je vous l'avais dit ! ${score}, on est lancés 🌈`],
      ["analyste", `${score} contre ${opp}. Efficacité devant, solidité derrière : copie propre.`],
      ["jeune", fav ? `${fav.name} en mode highlight encore une fois 📱✨` : `Ce match va tourner en boucle sur les réseaux 📱`],
      ["ancien", `Ça me rappelle la grande époque. Continuez comme ça, les gars.`],
    ],
    N: [
      ["ultra", `Nul ${score} contre ${opp}. On devait gagner ce match, point.`],
      ["optimiste", `Un point pris, on avance. Le prochain, on le gagne 💪`],
      ["analyste", `${score} : occasion manquée, mais la série sans défaite continue de compter.`],
      ["troll", `Encore un nul. Le coach joue pour ne pas perdre, comme d'habitude 🤡`],
    ],
    D: [
      ["ultra", `Défaite ${score} contre ${opp}. Inacceptable. On veut des explications.`],
      ["troll", `${score} 😂 Je l'avais annoncé. Changement de coach quand ?`],
      ["optimiste", `Mauvais jour, ça arrive. On se relève dès le prochain match.`],
      ["ancien", `De mon temps, on ne perdait pas comme ça à domicile…`],
      ["analyste", `${score} contre ${opp} : le problème est structurel, pas un accident. À corriger vite.`],
    ],
  };
  const pool = pools[outcome] || pools.N;
  const count = outcome === "D" ? 3 : 2;
  const chosen = [...pool].sort(() => rng() - 0.5).slice(0, count);
  const posts = [];
  for (const [arch, texte] of chosen) {
    const post = fanPost(career, arch, round, texte);
    pushFanPost(camps, post);
    posts.push(post);
  }
  camps.fanMood = clamp(camps.fanMood + (outcome === "V" ? 14 : outcome === "N" ? 2 : -16), -100, 100);
  // Humeur des réseaux -> jauge fans existante (douceur : pas de
  // double peine brutale, la mémoire courte influence).
  if (career.mercato && Number.isFinite(career.mercato.fans)) {
    const delta = outcome === "V" ? 2 : outcome === "D" ? -3 : 0;
    career.mercato.fans = clamp(career.mercato.fans + delta, 0, 100);
  }
  return posts;
}

// ---------------------------------------------------------------------
// PRESSE : pronos avant match, résultats commentés après match.
// Logique par média : biais club de cœur, ton, crédibilité.
// ---------------------------------------------------------------------

export function pressPrediction(career, match, round, options = {}) {
  const camps = ensureCamps(career);
  const medias = careerMedias(career);
  if (!medias.length || !match) return null;
  const rng = rngFor(career, `prono-${round}-${match.id || match.opponent}`);
  const media = pick(rng, medias);
  const journalist = journalistForMedia(media.id);
  const myForce = Number.isFinite(options.myForce) ? options.myForce : 2.5;
  const oppForce = Number.isFinite(options.oppForce) ? options.oppForce : 2.5;
  const homeBonus = match.venue !== "exterieur" ? 0.35 : -0.2;
  const edge = (myForce - oppForce) + homeBonus;
  // Biais : un média pro-club voit son favori plus beau qu'il n'est.
  const biais = media.biaisClubs.includes(career.club.clubId) ? 0.6 : 0;
  const favi = edge + biais;
  const verdict = favi > 0.7 ? "victoire" : favi < -0.7 ? "defaite" : "nul";
  const scorePredit = verdict === "victoire" ? "2–1" : verdict === "defaite" ? "1–2" : "1–1";
  const texte = verdict === "victoire"
    ? `${media.nom} voit ${career.club.name} s'imposer ${scorePredit} contre ${match.opponent}. ${journalist.nom} (${journalist.style.nom.toLowerCase()}) : « ${biais ? "À domicile, avec ce public, je ne vois pas comment ça peut échapper à notre équipe." : "La dynamique et l'effectif penchent du bon côté."} »`
    : verdict === "defaite"
      ? `${media.nom} craint le pire : ${match.opponent} favori, défaite ${scorePredit} annoncée pour ${career.club.name}. ${journalist.nom} : « Il faudra un match parfait, et encore. »`
      : `${media.nom} annonce un match fermé : nul ${scorePredit} entre ${career.club.name} et ${match.opponent}. ${journalist.nom} : « Deux équipes qui se respectent trop pour se découvrir. »`;
  const item = {
    kind: "prono", round, season: career.season,
    mediaId: media.id, mediaNom: media.nom, journaliste: journalist.nom,
    titre: `Prono ${media.nom} : ${career.club.name} – ${match.opponent}`,
    texte, verdict, scorePredit,
  };
  pushFeed(camps, item);
  return item;
}

export function pressResultComment(career, match, outcome, round) {
  const camps = ensureCamps(career);
  const medias = careerMedias(career);
  if (!medias.length) return null;
  const rng = rngFor(career, `resultat-${round}`);
  const media = pick(rng, medias);
  const journalist = journalistForMedia(media.id);
  const score = `${match.scoreFor}–${match.scoreAgainst}`;
  const proNous = media.biaisClubs.includes(career.club.clubId);
  const titres = {
    V: [`${career.club.name} s'impose ${score} : le travail paie`,
        `${score} contre ${match.opponent} : ${career.manager} tient son équipe`],
    N: [`${career.club.name} accroché ${score} par ${match.opponent}`,
        `Nul ${score} : des regrets, mais un point`],
    D: [`${career.club.name} tombe ${score} contre ${match.opponent}`,
        `Défaite ${score} : les questions commencent pour ${career.manager}`],
  };
  const textes = {
    V: proNous
      ? `${journalist.nom} savoure : « C'est exactement le visage qu'on attendait. ${career.manager} a trouvé la formule. »`
      : `${journalist.nom} reconnaît la copie : « Victoire logique, même si tout n'a pas été parfait. »`,
    N: `${journalist.nom} reste mesuré : « Un point qui comptera peut-être, mais le contenu doit progresser. »`,
    D: proNous
      ? `${journalist.nom} protège les siens : « Le score est dur, l'arbitrage et la réussite ont pesé. Pas de panique. »`
      : `${journalist.nom} ne mâche pas ses mots : « ${career.manager} va devoir expliquer ce naufrage. La direction regarde. »`,
  };
  const item = {
    kind: "resultat", round, season: career.season,
    mediaId: media.id, mediaNom: media.nom, journaliste: journalist.nom,
    titre: pick(rng, titres[outcome] || titres.N),
    texte: textes[outcome] || textes.N,
  };
  pushFeed(camps, item);
  return item;
}

// ---------------------------------------------------------------------
// CONFÉRENCES DE PRESSE : avant et après CHAQUE match (Dawells),
// rapides, skippables sans punition. Questions des journalistes
// récurrents selon le contexte (adversaire, résultat, rumeur en
// cours, objectif de bloc, chouchou). Réponses du coach : 3 choix
// + réponse libre. Conséquences immédiates et parfois différées.
// ---------------------------------------------------------------------

export function buildConference(career, kind, context = {}) {
  const camps = ensureCamps(career);
  const medias = careerMedias(career);
  const round = context.round || 0;
  const rng = rngFor(career, `conf-${kind}-${round}-${context.matchId || ""}`);
  const questions = [];
  const activeRumor = camps.rumors.find((r) => !r.revealed);
  const dir = camps.direction;
  const block = dir.blockObjective;

  const ask = (theme, question, choices) => {
    const media = medias.length ? pick(rng, medias) : null;
    const journalist = media ? journalistForMedia(media.id) : null;
    questions.push({
      theme,
      mediaId: media ? media.id : null,
      mediaNom: media ? media.nom : "Presse locale",
      journaliste: journalist ? journalist.nom : "Un journaliste",
      styleId: journalist ? journalist.style.id : "serieux",
      question,
      choices,
    });
  };

  if (kind === "avant") {
    const opp = context.opponent || "l'adversaire";
    ask("adversaire",
      `Coach, ${opp} arrive ${context.venue === "exterieur" ? "chez lui, devant son public" : "chez vous"}. Vous jouez la victoire ou vous assurez d'abord ?`,
      [
        { id: "ambitieux", label: "On joue pour gagner, point.", ton: "ambitieux",
          effets: { fans: 3, direction: 1, vestiaire: 2, presse: 1 } },
        { id: "prudent", label: "Respect à l'adversaire, on prendra ce qu'il y a à prendre.", ton: "prudent",
          effets: { fans: -1, direction: 1, vestiaire: 0, presse: 2 } },
        { id: "provocateur", label: "Qu'ils viennent, on les attend de pied ferme.", ton: "provocateur",
          effets: { fans: 5, direction: -2, vestiaire: 3, presse: 3 }, differe: "pression-adversaire" },
      ]);
    if (activeRumor) {
      ask("rumeur",
        `On parle beaucoup de cette histoire : « ${activeRumor.titre} » Vous confirmez, vous démentez ?`,
        [
          { id: "dementi", label: "C'est faux, et je le dis clairement.", ton: "ferme",
            effets: { fans: 2, direction: 2, vestiaire: 1, presse: -1 }, rumeur: "dementi" },
          { id: "flou", label: "Je ne commente pas les rumeurs.", ton: "flou",
            effets: { fans: -1, direction: 0, vestiaire: 0, presse: 1 }, rumeur: "flou" },
          { id: "attaque", label: "Certains inventent pour vendre du papier.", ton: "attaque",
            effets: { fans: 3, direction: -1, vestiaire: 2, presse: -4 }, rumeur: "attaque", differe: "rancune-presse" },
        ]);
    } else if (block) {
      ask("objectif",
        `La direction vous a fixé : « ${block.label} ». C'est réaliste ou c'est de la pression gratuite ?`,
        [
          { id: "assume", label: "Objectif clair, on l'assume collectivement.", ton: "assume",
            effets: { fans: 1, direction: 4, vestiaire: 1, presse: 1 } },
          { id: "defie", label: "On vise plus haut que l'objectif, en fait.", ton: "defie",
            effets: { fans: 4, direction: 2, vestiaire: 2, presse: 2 }, differe: "promesse-publique" },
          { id: "critique", label: "Les objectifs, c'est mon vestiaire qui les fixe.", ton: "critique",
            effets: { fans: 2, direction: -5, vestiaire: 3, presse: 2 } },
        ]);
    }
  } else {
    const outcome = context.outcome || "N";
    const score = context.score || "";
    if (outcome === "V") {
      ask("resultat",
        `Victoire ${score}. C'est le match référence de votre saison, coach ?`,
        [
          { id: "fier", label: "Fier des joueurs, c'est leur victoire.", ton: "fier",
            effets: { fans: 3, direction: 2, vestiaire: 4, presse: 2 } },
          { id: "mesure", label: "Un match, pas une saison. On continue de travailler.", ton: "mesure",
            effets: { fans: 1, direction: 3, vestiaire: 1, presse: 3 } },
          { id: "vantard", label: "Je l'avais annoncé : cette équipe est injouable.", ton: "vantard",
            effets: { fans: 5, direction: 0, vestiaire: 1, presse: 3 }, differe: "promesse-publique" },
        ]);
    } else if (outcome === "D") {
      ask("resultat",
        `Défaite ${score}. Qu'est-ce qui n'a pas fonctionné, et qui est responsable ?`,
        [
          { id: "assume", label: "Je suis responsable, on corrigera ensemble.", ton: "assume",
            effets: { fans: 1, direction: 2, vestiaire: 4, presse: 3 } },
          { id: "joueurs", label: "Certains joueurs n'étaient pas au niveau, ils le savent.", ton: "dur",
            effets: { fans: 2, direction: 0, vestiaire: -6, presse: 2 }, differe: "vestiaire-blesse" },
          { id: "arbitre", label: "On ne va pas parler de l'arbitrage, mais tout le monde a vu.", ton: "plainte",
            effets: { fans: 4, direction: -2, vestiaire: 2, presse: -2 } },
        ]);
    } else {
      ask("resultat",
        `Match nul ${score}. Un point gagné ou deux points perdus ?`,
        [
          { id: "positif", label: "Un point qui comptera, l'équipe avance.", ton: "positif",
            effets: { fans: 1, direction: 1, vestiaire: 2, presse: 1 } },
          { id: "frustre", label: "Deux points perdus, on doit être plus tueurs.", ton: "frustre",
            effets: { fans: 2, direction: 1, vestiaire: -1, presse: 2 } },
          { id: "neutre", label: "Le championnat est long, on verra à la fin.", ton: "neutre",
            effets: { fans: -1, direction: 0, vestiaire: 0, presse: 0 } },
        ]);
    }
    if (activeRumor) {
      ask("rumeur",
        `Et cette rumeur qui circule, « ${activeRumor.titre} » — un mot pour vos supporters ?`,
        [
          { id: "dementi", label: "Faux. Que les supporters restent derrière l'équipe.", ton: "ferme",
            effets: { fans: 3, direction: 2, vestiaire: 1, presse: -1 }, rumeur: "dementi" },
          { id: "flou", label: "Je parle football, pas ragots.", ton: "flou",
            effets: { fans: 0, direction: 1, vestiaire: 0, presse: 1 }, rumeur: "flou" },
          { id: "attaque", label: "Ceux qui inventent ça ne respectent pas ce club.", ton: "attaque",
            effets: { fans: 4, direction: -1, vestiaire: 2, presse: -4 }, rumeur: "attaque", differe: "rancune-presse" },
        ]);
    } else if (block) {
      const prog = context.blockProgress;
      ask("objectif",
        prog
          ? `Objectif du bloc : ${prog.progress}/${prog.target} pour l'instant. Vous y croyez toujours ?`
          : `Objectif du bloc : « ${block.label} ». Où en êtes-vous, honnêtement ?`,
        [
          { id: "confiant", label: "On est dans les temps, le groupe y croit.", ton: "confiant",
            effets: { fans: 2, direction: 3, vestiaire: 2, presse: 1 } },
          { id: "lucide", label: "Ce sera dur, mais on ne lâchera rien.", ton: "lucide",
            effets: { fans: 1, direction: 1, vestiaire: 1, presse: 2 } },
          { id: "pression", label: "Demandez à la direction si l'objectif était réaliste.", ton: "critique",
            effets: { fans: 2, direction: -5, vestiaire: 2, presse: 3 } },
        ]);
    }
  }

  return {
    kind, round, matchId: context.matchId || null,
    opponent: context.opponent || null,
    questions: questions.slice(0, 2),
  };
}

// Applique les réponses du coach. Réponse libre : ton détecté
// simplement (mots-clés), effets doux — le coach écrit ce qu'il
// veut, on ne joue jamais à sa place. Skip = aucune punition.
export function applyConferenceAnswers(career, conference, answers, round) {
  const camps = ensureCamps(career);
  const messages = [];
  if (!answers || !answers.length) {
    camps.conferences.skipped += 1;
    return { messages: ["🎙️ Conférence passée : aucune conséquence, tu enchaînes."], skipped: true };
  }
  if (conference.kind === "avant") {
    camps.conferences.avant += 1;
    camps.conferences.lastAvantMatchId = conference.matchId;
  } else {
    camps.conferences.apres += 1;
    camps.conferences.lastApresMatchId = conference.matchId;
  }

  let fansDelta = 0, directionDelta = 0, vestiaireDelta = 0, presseDelta = 0;
  conference.questions.forEach((q, i) => {
    const answer = answers[i];
    if (!answer) return;
    let choice = null;
    let libre = null;
    if (answer.choiceId) choice = q.choices.find((c) => c.id === answer.choiceId);
    if (answer.freeText && String(answer.freeText).trim()) {
      libre = String(answer.freeText).trim().slice(0, 240);
    }
    const effets = applyCoachStyleToCampEffects(career, choice ? choice.effets : freeTextEffects(libre));
    fansDelta += effets.fans || 0;
    directionDelta += effets.direction || 0;
    vestiaireDelta += effets.vestiaire || 0;
    presseDelta += effets.presse || 0;

    // Mémoire du journaliste : attaqué en conférence, le rancunier
    // (et les autres, un peu) s'en souvient.
    if (q.mediaId) {
      const memory = camps.journalistMemory[q.mediaId] || {};
      if (choice && choice.ton === "attaque") {
        memory.rancune = (memory.rancune || 0) + (q.styleId === "rancunier" ? 3 : 1);
        memory.dernierCamoufletRound = round;
        messages.push(`🐍 ${q.journaliste} (${q.mediaNom}) n'oubliera pas ce camouflet.`);
      } else if (effets.presse >= 2) {
        memory.respect = (memory.respect || 0) + 1;
      }
      camps.journalistMemory[q.mediaId] = memory;
      if (effets.presse) adjustCredibility(camps, q.mediaId, 0); // présence, pas de faux scoop
    }

    // Réaction à une rumeur : notée, la vérité sortira plus tard et
    // jugera la parole du coach (conséquence différée).
    if (choice && choice.rumeur) {
      const rumor = camps.rumors.find((r) => !r.revealed);
      if (rumor) {
        rumor.coachReaction = choice.rumeur;
        camps.pendingEffects.push({
          kind: "parole-rumeur", rumorId: rumor.id,
          reaction: choice.rumeur, dueRound: rumor.revealRound,
        });
      }
    }
    if (choice && choice.differe) {
      camps.pendingEffects.push({
        kind: choice.differe, dueRound: round + 2,
        mediaId: q.mediaId, journaliste: q.journaliste,
      });
    }
    pushFeed(camps, {
      kind: "conference", round, season: career.season,
      mediaId: q.mediaId, mediaNom: q.mediaNom, journaliste: q.journaliste,
      titre: `Conférence ${conference.kind === "avant" ? "d'avant-match" : "d'après-match"} — ${q.journaliste} (${q.mediaNom})`,
      texte: `« ${q.question} » — ${career.manager} : « ${libre || (choice ? choice.label : "")} »`,
    });
  });

  applyCampDeltas(career, { fansDelta, directionDelta, vestiaireDelta, presseDelta });
  if (fansDelta >= 4) messages.push("📣 Les fans adorent tes déclarations : les réseaux s'enflamment pour toi.");
  if (fansDelta <= -2) messages.push("📣 Les fans trouvent tes réponses fades : les réseaux grognent.");
  if (directionDelta >= 4) messages.push("🏛️ La direction apprécie ta communication : confiance en hausse.");
  if (directionDelta <= -4) messages.push("🏛️ La direction n'a pas aimé tes sorties : confiance en baisse.");
  if (vestiaireDelta >= 4) messages.push("🗳️ Le vestiaire se sent protégé par son coach : moral en hausse.");
  if (vestiaireDelta <= -4) messages.push("🗳️ Le vestiaire a mal pris tes déclarations : jalousies en hausse.");
  return { messages, skipped: false,
    deltas: { fansDelta, directionDelta, vestiaireDelta, presseDelta } };
}

function freeTextEffects(text) {
  const t = String(text || "").toLowerCase();
  const effets = { fans: 1, direction: 0, vestiaire: 1, presse: 1 };
  if (/gagner|victoire|ambition|titre|champion/.test(t)) { effets.fans += 2; effets.vestiaire += 1; }
  if (/respect|calme|travail|collectif|équipe|equipe/.test(t)) { effets.direction += 2; effets.vestiaire += 2; }
  if (/arbitre|injuste|vol|scandale/.test(t)) { effets.fans += 2; effets.direction -= 2; effets.presse -= 1; }
  if (/direction|président|president|budget/.test(t)) { effets.direction -= 3; effets.presse += 2; }
  if (/fans|supporters|public/.test(t)) { effets.fans += 2; }
  return effets;
}

function applyCampDeltas(career, { fansDelta, directionDelta, vestiaireDelta }) {
  const camps = ensureCamps(career);
  if (career.mercato && Number.isFinite(career.mercato.fans)) {
    career.mercato.fans = clamp(career.mercato.fans + fansDelta, 0, 100);
  }
  camps.fanMood = clamp(camps.fanMood + fansDelta * 3, -100, 100);
  if (career.mercato) {
    career.mercato.confidenceDelta = clamp(
      (career.mercato.confidenceDelta || 0) + directionDelta, -60, 60);
  }
  if (career.owners && !career.owners.fired && directionDelta) {
    career.owners.patience = clamp((career.owners.patience || 0) + directionDelta, 0, 100);
  }
  if (career.vestiaire) {
    // Vestiaire protégé = jalousie qui baisse ; vestiaire blessé = hausse.
    career.vestiaire.jealousy = clamp(
      (career.vestiaire.jealousy || 0) - vestiaireDelta * 1.5, 0, 100);
  }
}

// Conséquences différées arrivées à échéance : la parole du coach
// jugée quand la vérité de la rumeur sort, promesses publiques,
// rancunes de presse, vestiaire blessé qui rumine.
export function applyDueEffects(career, round) {
  const camps = ensureCamps(career);
  const messages = [];
  const remaining = [];
  for (const fx of camps.pendingEffects) {
    if (round < fx.dueRound) { remaining.push(fx); continue; }
    if (fx.kind === "parole-rumeur") {
      const rumor = camps.rumors.find((r) => r.id === fx.rumorId);
      if (rumor && rumor.revealed) {
        if (fx.reaction === "dementi" && rumor.verite === "vraie") {
          applyCampDeltas(career, { fansDelta: -5, directionDelta: -4, vestiaireDelta: -2 });
          messages.push("📰 Tu avais démenti la rumeur… qui était vraie. Ta parole en prend un coup auprès des fans et de la direction.");
        } else if (fx.reaction === "dementi" && rumor.verite === "fausse") {
          applyCampDeltas(career, { fansDelta: 4, directionDelta: 3, vestiaireDelta: 1 });
          messages.push("📰 Tu avais démenti la rumeur, et tu avais raison : ta parole vaut de l'or maintenant.");
        } else if (fx.reaction === "attaque" && rumor.verite === "vraie") {
          applyCampDeltas(career, { fansDelta: -3, directionDelta: -3, vestiaireDelta: 0 });
          messages.push("📰 Tu avais attaqué la presse sur une rumeur… vraie. La rédaction savoure sa revanche.");
        }
      } else if (rumor && !rumor.revealed) {
        remaining.push(fx); // la vérité n'est pas encore sortie
      }
    } else if (fx.kind === "promesse-publique") {
      // Promesse jugée sur la forme récente : série de résultats.
      const played = (career.matches || []).filter((m) => m.played).slice(-3);
      const wins = played.filter((m) => (m.scoreFor || 0) > (m.scoreAgainst || 0)).length;
      if (wins >= 2) {
        applyCampDeltas(career, { fansDelta: 4, directionDelta: 2, vestiaireDelta: 2 });
        messages.push("🎙️ Tes grandes déclarations d'il y a deux matchs ? Les résultats te donnent raison, les fans jubilent.");
      } else {
        applyCampDeltas(career, { fansDelta: -4, directionDelta: -2, vestiaireDelta: -1 });
        messages.push("🎙️ Tes grandes déclarations te reviennent en boomerang : la presse ressort les citations, les fans doutent.");
      }
    } else if (fx.kind === "rancune-presse") {
      const memory = fx.mediaId ? (camps.journalistMemory[fx.mediaId] || {}) : {};
      if (memory.rancune) {
        camps.fanMood = clamp(camps.fanMood - 5, -100, 100);
        messages.push(`🐍 ${fx.journaliste || "Le journaliste"} règle ses comptes dans un papier salé. Les réseaux s'agitent.`);
      }
    } else if (fx.kind === "vestiaire-blesse") {
      if (career.vestiaire) {
        career.vestiaire.jealousy = clamp((career.vestiaire.jealousy || 0) + 6, 0, 100);
      }
      messages.push("🗳️ Tes critiques publiques contre les joueurs ruminent encore dans le vestiaire.");
    } else if (fx.kind === "pression-adversaire") {
      camps.fanMood = clamp(camps.fanMood + 4, -100, 100);
      messages.push("🔥 Tes provocations d'avant-match ont chauffé les tribunes : ambiance de feu.");
    }
  }
  camps.pendingEffects = remaining;
  return messages;
}

// ---------------------------------------------------------------------
// Décision présentée au coach (événement des camps) : 3 choix +
// réponse libre, jamais jouée à sa place. Générée quand la pression
// monte : rumeur crue + fans agités + direction inquiète.
// ---------------------------------------------------------------------

export function maybeCampDecision(career, round) {
  const camps = ensureCamps(career);
  if (camps.pendingDecision) return camps.pendingDecision;
  const activeRumor = camps.rumors.find((r) => !r.revealed);
  const pressure = (camps.fanMood < -25 ? 1 : 0) +
    (activeRumor && mediaCredibility(camps, activeRumor.mediaId) >= 65 ? 1 : 0) +
    (camps.direction.warnings >= 1 ? 1 : 0);
  if (pressure < 2) return null;
  const decision = {
    id: `d${career.season}-${round}`,
    round, season: career.season,
    titre: "⚖️ Les camps s'agitent, coach",
    texte: activeRumor
      ? `La rumeur « ${activeRumor.titre} » (${activeRumor.mediaNom}) agite les réseaux, et la direction commence à s'inquiéter de l'image du club. À toi de trancher la ligne à tenir.`
      : "Les réseaux grondent et la direction s'inquiète de l'image du club. À toi de trancher la ligne à tenir.",
    choices: [
      { id: "rassurer", label: "Rassurer tout le monde : message clair aux fans et à la direction.",
        effets: { fans: 4, direction: 4, vestiaire: 1, presse: 1 } },
      { id: "fermer", label: "Fermer les écoutilles : on ne parle que football.",
        effets: { fans: -2, direction: 1, vestiaire: 3, presse: -2 } },
      { id: "contre-attaquer", label: "Contre-attaquer : dénoncer les ragots et souder le groupe contre l'extérieur.",
        effets: { fans: 5, direction: -3, vestiaire: 4, presse: -3 }, differe: "rancune-presse" },
    ],
  };
  camps.pendingDecision = decision;
  return decision;
}

export function applyCampDecision(career, answer, round) {
  const camps = ensureCamps(career);
  const decision = camps.pendingDecision;
  if (!decision) return { messages: [] };
  camps.pendingDecision = null;
  if (!answer || (!answer.choiceId && !answer.freeText)) {
    return { messages: ["⚖️ Décision reportée : les camps continuent de s'agiter en arrière-plan."],
      postponed: true };
  }
  const choice = answer.choiceId
    ? decision.choices.find((c) => c.id === answer.choiceId) : null;
  const effets = applyCoachStyleToCampEffects(career, choice ? choice.effets : freeTextEffects(answer.freeText));
  applyCampDeltas(career, {
    fansDelta: effets.fans || 0, directionDelta: effets.direction || 0,
    vestiaireDelta: effets.vestiaire || 0,
  });
  if (choice && choice.differe) {
    camps.pendingEffects.push({ kind: choice.differe, dueRound: round + 2 });
  }
  // Influence entre camps : rassurer calme les réseaux, ce qui
  // rassure la direction ; contre-attaquer soude mais tend la presse.
  if (choice && choice.id === "rassurer") {
    camps.fanMood = clamp(camps.fanMood + 18, -100, 100);
  }
  const messages = [`⚖️ Ta ligne est tenue : « ${choice ? choice.label : String(answer.freeText).slice(0, 120)} » Les camps ont entendu.`];
  pushFeed(camps, {
    kind: "decision", round, season: career.season,
    mediaId: null, mediaNom: "Le club", journaliste: career.manager,
    titre: decision.titre,
    texte: `Le coach tranche : « ${choice ? choice.label : String(answer.freeText).slice(0, 160)} »`,
  });
  return { messages, effets };
}

// ---------------------------------------------------------------------
// Orchestration par match joué : appelée après la saisie d'un
// résultat (fin de match). Révélations, commentaire presse, posts
// fans, rumeur éventuelle, effets différés, jugement de bloc tous
// les 5 matchs, décision si pression. Retourne les messages à
// montrer dans l'écran Fin du match. Ne bloque jamais le jeu.
// ---------------------------------------------------------------------

export function campsAfterMatch(career, match, outcome, round, options = {}) {
  const camps = ensureCamps(career);
  const messages = [];
  // 1. La vérité des rumeurs arrivées à échéance sort d'abord.
  messages.push(...revealDueRumors(career, round).messages);
  // 2. Conséquences différées des décisions passées.
  messages.push(...applyDueEffects(career, round));
  // 3. Résultat commenté par la presse, posts des fans.
  const comment = pressResultComment(career, match, outcome, round);
  if (comment) messages.push(`📰 ${comment.mediaNom} : « ${comment.titre} »`);
  fanPostsForResult(career, match, outcome, round);
  // 4. Nouvelle rumeur éventuelle (rythme calme, pas à chaque match).
  const created = maybeCreateRumor(career, round);
  if (created) {
    messages.push(`🗞️ Rumeur ${created.rumor.mediaNom} (${created.rumor.journaliste}) : « ${created.rumor.titre} »`);
  }
  // 5. Objectifs direction : annonce si besoin, jugement en fin de bloc.
  messages.push(...ensureDirectionObjectives(career, options.clubForce, round));
  let judgment = null;
  if (round > 0 && round % 5 === 0 && camps.direction.blockObjective &&
      camps.direction.blockObjective.toRound === round) {
    const judged = judgeDirectionBlock(career, options.clubForce,
      options.blockMatches || [], { round });
    if (judged) {
      judgment = judged.judgment;
      messages.push(...judged.messages);
    }
  }
  // 6. Décision si les camps s'influencent jusqu'à la pression.
  const decision = maybeCampDecision(career, round);
  return { messages, judgment, decision };
}

// Avant-match : prono presse + objectif rappelé, sans bloquer.
export function campsBeforeMatch(career, match, round, options = {}) {
  const camps = ensureCamps(career);
  const messages = [];
  messages.push(...ensureDirectionObjectives(career, options.clubForce, round));
  const prono = pressPrediction(career, match, round, options);
  if (prono) messages.push(`🔮 ${prono.titre} — ${prono.scorePredit}`);
  return { messages, prono };
}
