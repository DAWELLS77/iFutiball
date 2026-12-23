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
import { defaultCamps, ensureCamps, PRESS_MEMORY_LIMITS } from "./defaults.js";
export { defaultCamps, ensureCamps };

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

// ---------------------------------------------------------------------
// Mémoire anti-répétition : cooldown des questions, réponses, médias
// et gabarits récemment utilisés. pickFresh choisit parmi ce qui
// n'est pas en mémoire ; si tout y est (petit pool), il prend le
// moins récemment utilisé — jamais deux fois de suite le même.
// ---------------------------------------------------------------------


function rememberPress(camps, key, id) {
  if (!id) return;
  const list = camps.pressMemory[key];
  const at = list.indexOf(id);
  if (at >= 0) list.splice(at, 1);
  list.unshift(id);
  if (list.length > PRESS_MEMORY_LIMITS[key]) list.length = PRESS_MEMORY_LIMITS[key];
}

function pickFresh(rng, items, recentIds, idOf) {
  if (!items.length) return null;
  const fresh = items.filter((item) => !recentIds.includes(idOf(item)));
  if (fresh.length) return pick(rng, fresh);
  // Tout a servi récemment : le moins récent d'abord (plus grand index
  // dans la liste du plus récent au plus ancien).
  let best = items[0], bestAge = -1;
  for (const item of items) {
    const age = recentIds.indexOf(idOf(item));
    if (age > bestAge) { bestAge = age; best = item; }
  }
  return best;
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
  { sujet: "clan-vestiaire",
    titre: () => "Deux clans dans le vestiaire ?",
    texte: (c) => `Un groupe de joueurs se réunirait sans ${c.coach} pour parler de la situation. Le club parle d'un simple repas entre amis.` },
  { sujet: "salaire-star",
    titre: (c) => `${c.joueur} réclame un salaire de star ?`,
    texte: (c) => `L'entourage de ${c.joueur} aurait demandé une revalorisation immédiate. La direction temporiserait, le vestiaire observerait.` },
  { sujet: "jeune-poussee",
    titre: (c) => `Un jeune va bousculer la hiérarchie chez ${c.club} ?`,
    texte: (c) => `${c.coach} préparerait un jeune du centre à entrer dans la rotation. Certains cadres verraient ça d'un mauvais œil.` },
  { sujet: "direction-divisee",
    titre: (c) => `La direction de ${c.club} divisée sur le mercato ?`,
    texte: () => "Deux lignes s'affronteraient en coulisses : investir fort tout de suite, ou serrer les cordons. Le coach attendrait l'arbitrage." },
  { sujet: "joueur-ecarte",
    titre: (c) => `${c.joueur} écarté du groupe ?`,
    texte: (c) => `${c.joueur} se serait entraîné à l'écart cette semaine. Version officielle : gestion de charge. Version des couloirs : sanction déguisée.` },
  { sujet: "offre-refusee",
    titre: (c) => `${c.club} a refusé une offre énorme ?`,
    texte: (c) => `Une proposition très sérieuse serait arrivée pour ${c.joueur}, refusée sans discussion. Le joueur, lui, aurait été mis au courant après coup.` },
  { sujet: "systeme-conteste",
    titre: (c) => `Le système de ${c.coach} contesté en interne ?`,
    texte: () => "Plusieurs cadres demanderaient un retour à un schéma plus simple. Le coach tiendrait bon, pour l'instant." },
  { sujet: "fans-pression",
    titre: (c) => `Les ultras de ${c.club} ont demandé une réunion ?`,
    texte: () => "Les groupes de supporters auraient exigé des explications sur la trajectoire du club. La direction aurait accepté le principe d'une rencontre." },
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
    // Noms citables dans une rumeur : la star, le capitaine, le
    // chouchou des fans et le reste de l'effectif — le cooldown évite
    // de toujours mettre le même joueur en une.
    noms: [...new Set([star, nameOf(v.captainKey), nameOf(v.fansFavoriteKey),
      ...squad.map((x) => x.name)].filter(Boolean))],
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
  const rng = rngFor(career, `rumeur-${round}-${camps.rumorSeq}`);
  if (!options.force && rng() > 0.55) return null;
  // Cooldown : pas toujours la même rédaction, le même sujet ni le
  // même joueur en une d'une rumeur à l'autre.
  const media = pickFresh(rng, medias, camps.pressMemory.medias, (m) => m.id);
  rememberPress(camps, "medias", media.id);
  const journalist = journalistForMedia(media.id);
  const style = journalist.style;
  const memory = camps.journalistMemory[media.id] || {};
  const ctx = rumorContext(career);
  let template = pickFresh(rng, RUMOR_TEMPLATES, camps.pressMemory.templates,
    (t) => `rumeur-sujet:${t.sujet}`);
  if (style.id === "rancunier" && memory.rancune) {
    template = RUMOR_TEMPLATES.find((t) => t.sujet === "coach-menace");
  }
  rememberPress(camps, "templates", `rumeur-sujet:${template.sujet}`);
  if (template.sujet === "capitaine-doute") ctx.joueur = ctx.capitaine;
  else if (ctx.noms.length > 1) {
    ctx.joueur = pickFresh(rng, ctx.noms, camps.pressMemory.templates,
      (nom) => `rumeur-joueur:${nom}`);
    rememberPress(camps, "templates", `rumeur-joueur:${ctx.joueur}`);
  }

  // Vérité secrète : jamais affichée avant révélation.
  const roll = rng();
  let verite;
  if (roll < style.fiabilite * 0.7) verite = "vraie";
  else if (roll < style.fiabilite * 0.7 + 0.35) verite = "exageree";
  else verite = "fausse";

  camps.rumorSeq += 1;
  const rumor = {
    // Seq persisté : l'id reste unique même quand la liste est
    // plafonnée à 12 (avant : collisions possibles le même round).
    id: `r${career.season}-${round}-${camps.rumorSeq}`,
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
    // Verdicts variés avec cooldown (plus la même phrase à chaque
    // révélation) ; les deltas de crédibilité ne changent pas.
    const rngVerdict = rngFor(career, `revelation-${rumor.id}`);
    const verdictOf = (key, variants) => {
      const picked = pickFresh(rngVerdict, variants.map((texte, i) => ({ texte, i })),
        camps.pressMemory.templates, ({ i }) => `verdict:${key}:${i}`);
      rememberPress(camps, "templates", `verdict:${key}:${picked.i}`);
      return picked.texte;
    };
    let verdict;
    if (rumor.verite === "vraie") {
      delta = 8;
      verdict = verdictOf("vraie", [
        "C'était vrai. Le scoop était réel, la rédaction savoure.",
        "Confirmé : l'info était bonne, la rédaction peut pavoiser.",
        "Vrai de bout en bout. Les sceptiques en sont pour leurs frais."]);
    } else if (rumor.verite === "exageree") {
      delta = -3;
      verdict = verdictOf("exageree", [
        "Il y avait un fond de vérité, mais largement exagéré pour faire vendre.",
        "Un noyau vrai, beaucoup d'enrobage : la réalité était bien plus calme.",
        "Partiellement vrai, surtout gonflé pour l'audience."]);
    } else {
      delta = -12;
      verdict = verdictOf("fausse", [
        "C'était faux. Un ragots inventé de toutes pièces.",
        "Totalement inventé. La rédaction va devoir s'expliquer.",
        "Faux sur toute la ligne : du vent vendu comme un scoop."]);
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

function fanPost(career, archetypeId, round, texte, source = null) {
  const a = FAN_ARCHETYPES.find((x) => x.id === archetypeId) || FAN_ARCHETYPES[0];
  return { archetypeId: a.id, pseudo: a.pseudo, icon: a.icon, nom: a.nom,
    texte, round, season: career.season, source };
}

export function fanPostsForRumor(career, rumor, rng) {
  const camps = ensureCamps(career);
  const posts = [];
  const cred = mediaCredibility(camps, rumor.mediaId);
  // Les fans croient selon la crédibilité du média et leur archétype :
  // le troll croit tout ce qui buzze, l'analyste attend les preuves.
  // Variantes par archétype + cooldown : plus les mêmes posts à
  // chaque rumeur.
  const reactions = [
    ["troll", [
      `🚨 ${rumor.titre} Je le savais, ça sentait le roussi depuis des semaines !`,
      `ALERTE 🚨 « ${rumor.titre} » — et après on dit que j'exagère 🤡`,
      `Je vous avais prévenus pour « ${rumor.titre} », personne n'écoute le troll jusqu'au jour où…`]],
    ["ultra", cred >= 60 ? [
      `Si ${rumor.mediaNom} le dit, c'est sérieux. On veut des réponses, coach.`,
      `${rumor.mediaNom} ne sort pas ça pour rien. Le club doit parler, vite.`,
      `On défendra le club, mais d'abord on veut la vérité sur « ${rumor.titre} ».`] : [
      `${rumor.mediaNom} raconte n'importe quoi comme d'habitude. On ne touche pas à notre club.`,
      `Encore un délire de ${rumor.mediaNom}. Nous, on reste derrière l'équipe, point.`,
      `Crédibilité ${cred}/100, et ils osent publier ça ? On n'y croit pas une seconde.`]],
    ["analyste", [
      `Rumeur ${rumor.mediaNom} (crédibilité ${cred}/100). Attendons les faits avant de paniquer.`,
      `Source : ${rumor.mediaNom}, fiabilité ${cred}/100. Probabilité réelle : à confirmer. Restons calmes.`,
      `« ${rumor.titre} » — avant de conclure, regardons qui publie et avec quel historique.`]],
    ["optimiste", [
      `Et si c'était une bonne nouvelle déguisée ? Restons derrière l'équipe 💪`,
      `Même si c'était vrai, ce groupe a surmonté pire. On y croit 🌈`,
      `Pas de panique les amis, le terrain parlera plus fort que les rumeurs.`]],
    ["ancien", [
      `Des rumeurs, j'en ai vu passer depuis les années 90. Celle-là sent le remplissage.`,
      `À mon époque, on attendait le match pour juger. Faites pareil.`,
      `« ${rumor.titre} »… on a connu des tempêtes bien pires, croyez-moi.`]],
    ["jeune", [
      `« ${rumor.titre} » ça part en trend direct 📱 on attend le démenti en story`,
      `Si c'est vrai, le mercato va être CINÉMA 🎬`,
      `Quelqu'un a le résumé de « ${rumor.titre} » en 10 secondes ? 📱`]],
  ];
  const count = 2 + Math.floor(rng() * 2);
  const chosenArch = [];
  const archPool = reactions.map(([arch], i) => ({ arch, i }));
  for (let k = 0; k < count && archPool.length; k++) {
    const picked = pickFresh(rng, archPool, camps.pressMemory.templates,
      ({ arch }) => `fan-rumeur-arch:${arch}`);
    rememberPress(camps, "templates", `fan-rumeur-arch:${picked.arch}`);
    chosenArch.push(picked.arch);
    archPool.splice(archPool.indexOf(picked), 1);
  }
  for (const arch of chosenArch) {
    const variants = reactions.find(([a]) => a === arch)[1];
    const picked = pickFresh(rng, variants.map((texte, i) => ({ texte, i })),
      camps.pressMemory.templates, ({ i }) => `fan-rumeur:${arch}:${i}`);
    rememberPress(camps, "templates", `fan-rumeur:${arch}:${picked.i}`);
    const post = fanPost(career, arch, rumor.createdRound, picked.texte, "rumeur");
    pushFanPost(camps, post);
    posts.push(post);
  }
  // Agitation : une rumeur crue fait monter la pression.
  if (cred >= 55) camps.fanMood = clamp(camps.fanMood - 8, -100, 100);
  return posts;
}

export function fanPostsForResult(career, match, outcome, round) {
  const camps = ensureCamps(career);
  // Anti-doublon : rappeler l'après-match de la même journée ne doit
  // pas republier les mêmes réactions de fans (ni re-déplacer l'humeur).
  if (camps.fanPosts.some((p) => p.source === "resultat"
      && p.round === round && p.season === career.season)) return [];
  const rng = rngFor(career, `fans-${round}-${camps.fanPosts.length}`);
  const score = `${match.scoreFor}–${match.scoreAgainst}`;
  const opp = match.opponent;
  const v = career.vestiaire || {};
  const fav = (career.squad || []).find((x) => x.key === v.fansFavoriteKey);
  // Pools élargis + cooldown par gabarit : les mêmes pseudos, mais
  // plus les mêmes phrases match après match.
  const pools = {
    V: [
      ["ultra", `VICTOIRE ${score} contre ${opp} 🔥 C'est ça, notre club !`],
      ["ultra", `${score} contre ${opp}. Le virage a tremblé, et ce n'est pas fini 🧨`],
      ["optimiste", `Je vous l'avais dit ! ${score}, on est lancés 🌈`],
      ["optimiste", `Encore une victoire ${score} ! La saison devient belle, les amis 💪`],
      ["analyste", `${score} contre ${opp}. Efficacité devant, solidité derrière : copie propre.`],
      ["analyste", `Victoire ${score} : le plan a fonctionné, les chiffres le confirment 📊`],
      ["jeune", fav ? `${fav.name} en mode highlight encore une fois 📱✨` : `Ce match va tourner en boucle sur les réseaux 📱`],
      ["jeune", `${score} !!! Les edits de ce match vont être partout ce soir 🎬`],
      ["ancien", `Ça me rappelle la grande époque. Continuez comme ça, les gars.`],
      ["ancien", `Victoire ${score} avec la manière. Les anciens approuvent 👴`],
      ["troll", `Bon… ${score} contre ${opp}, je retire ce que j'ai dit. Pour cette semaine 🤡`],
    ],
    N: [
      ["ultra", `Nul ${score} contre ${opp}. On devait gagner ce match, point.`],
      ["ultra", `${score}… on laisse des points en route, ça va nous coûter cher.`],
      ["optimiste", `Un point pris, on avance. Le prochain, on le gagne 💪`],
      ["optimiste", `Nul ${score} mais l'équipe n'a rien lâché, c'est l'essentiel 🌈`],
      ["analyste", `${score} : occasion manquée, mais la série sans défaite continue de compter.`],
      ["analyste", `Match nul ${score} : domination stérile, le réalisme reste le chantier n°1 📊`],
      ["troll", `Encore un nul. Le coach joue pour ne pas perdre, comme d'habitude 🤡`],
      ["troll", `${score} contre ${opp}. Le spectacle, c'était pour les autres ce soir 😴`],
      ["jeune", `Nul ${score}, aucun highlight à poster… déception 📱`],
      ["ancien", `Un nul à l'ancienne. Ni à jeter, ni à encadrer.`],
    ],
    D: [
      ["ultra", `Défaite ${score} contre ${opp}. Inacceptable. On veut des explications.`],
      ["ultra", `${score}… le virage ne pardonnera pas deux fois de suite 🧨`],
      ["troll", `${score} 😂 Je l'avais annoncé. Changement de coach quand ?`],
      ["troll", `Défaite ${score} contre ${opp}. Quelqu'un a encore des excuses en stock ? 🤡`],
      ["optimiste", `Mauvais jour, ça arrive. On se relève dès le prochain match.`],
      ["optimiste", `${score}, ça pique, mais ce groupe a du cœur. On repart 💪`],
      ["ancien", `De mon temps, on ne perdait pas comme ça à domicile…`],
      ["ancien", `Défaite ${score}. J'ai vu pire, mais pas souvent, et ça m'inquiète.`],
      ["analyste", `${score} contre ${opp} : le problème est structurel, pas un accident. À corriger vite.`],
      ["analyste", `Défaite ${score} : les signaux faibles deviennent des signaux forts 📊`],
      ["jeune", `${score}… je supprime l'appli jusqu'au prochain match 📱💀`],
    ],
  };
  const pool = (pools[outcome] || pools.N)
    .map(([arch, texte], i) => ({ arch, texte, i }));
  const count = outcome === "D" ? 3 : 2;
  const chosen = [];
  const remaining = [...pool];
  for (let k = 0; k < count && remaining.length; k++) {
    // Gabarit frais d'abord, et pas deux fois le même pseudo dans le lot.
    const candidates = remaining.filter(
      (p) => !chosen.some((c) => c.arch === p.arch));
    if (!candidates.length) break;
    const picked = pickFresh(rng, candidates, camps.pressMemory.templates,
      (p) => `fan-resultat:${outcome}:${p.i}`);
    rememberPress(camps, "templates", `fan-resultat:${outcome}:${picked.i}`);
    chosen.push(picked);
    remaining.splice(remaining.indexOf(picked), 1);
  }
  const posts = [];
  for (const { arch, texte } of chosen) {
    const post = fanPost(career, arch, round, texte, "resultat");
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
  // Anti-doublon : rappeler l'avant-match pour le même match ne doit
  // pas republier un second prono dans le fil.
  const existing = camps.feed.find((f) => f.kind === "prono"
    && f.round === round && f.season === career.season
    && f.titre && f.titre.includes(match.opponent));
  if (existing) return existing;
  const rng = rngFor(career, `prono-${round}-${match.id || match.opponent}`);
  const media = pickFresh(rng, medias, camps.pressMemory.medias, (m) => m.id);
  rememberPress(camps, "medias", media.id);
  const journalist = journalistForMedia(media.id);
  const myForce = Number.isFinite(options.myForce) ? options.myForce : 2.5;
  const oppForce = Number.isFinite(options.oppForce) ? options.oppForce : 2.5;
  const homeBonus = match.venue !== "exterieur" ? 0.35 : -0.2;
  const edge = (myForce - oppForce) + homeBonus;
  // Biais : un média pro-club voit son favori plus beau qu'il n'est.
  const biais = media.biaisClubs.includes(career.club.clubId) ? 0.6 : 0;
  const favi = edge + biais;
  const verdict = favi > 0.7 ? "victoire" : favi < -0.7 ? "defaite" : "nul";
  // Score prédit et formulation variés (cooldown) : plus le même
  // « 2–1 » et la même citation à chaque avant-match. Le verdict,
  // lui, reste calculé comme avant (forces + biais du média).
  const scores = {
    victoire: favi > 1.8 ? ["3–0", "3–1", "2–0"] : ["2–1", "1–0", "2–0", "3–1"],
    defaite: favi < -1.8 ? ["0–3", "1–3", "0–2"] : ["1–2", "0–1", "0–2", "1–3"],
    nul: ["1–1", "0–0", "2–2"],
  }[verdict];
  const scorePicked = pickFresh(rng, scores.map((s, i) => ({ s, i })),
    camps.pressMemory.templates, ({ i }) => `prono-score:${verdict}:${i}`);
  rememberPress(camps, "templates", `prono-score:${verdict}:${scorePicked.i}`);
  const scorePredit = scorePicked.s;
  const citations = {
    victoire: biais ? [
      "À domicile, avec ce public, je ne vois pas comment ça peut échapper à notre équipe.",
      "Ce groupe a le niveau, le public fera le reste : victoire, et sans trembler.",
      "On connaît cette équipe par cœur : elle ne laissera pas passer ce match."] : [
      "La dynamique et l'effectif penchent du bon côté.",
      "Sur le papier comme sur le terrain ces dernières semaines, l'avantage est clair.",
      "Si le plan est respecté, les trois points sont pour eux.",
      "L'adversaire aura ses moments, mais la logique devrait parler."],
    defaite: [
      "Il faudra un match parfait, et encore.",
      "L'écart de niveau semble trop grand ce week-end, soyons honnêtes.",
      "Tout peut arriver dans le football, mais il faudrait un exploit.",
      "Défensivement, je ne vois pas comment ils tiendront 90 minutes."],
    nul: [
      "Deux équipes qui se respectent trop pour se découvrir.",
      "Match fermé en perspective : le premier qui marque fermera boutique.",
      "Équilibre parfait sur le papier, nul logique à l'arrivée.",
      "Personne ne voudra perdre, et ça se verra."],
  }[verdict];
  const citPicked = pickFresh(rng, citations.map((texte, i) => ({ texte, i })),
    camps.pressMemory.templates, ({ i }) => `prono-citation:${verdict}:${i}`);
  rememberPress(camps, "templates", `prono-citation:${verdict}:${citPicked.i}`);
  const intros = {
    victoire: [
      `${media.nom} voit ${career.club.name} s'imposer ${scorePredit} contre ${match.opponent}.`,
      `Prono ${media.nom} : victoire ${scorePredit} de ${career.club.name} face à ${match.opponent}.`,
      `${media.nom} mise sur ${career.club.name} : ${scorePredit} annoncé contre ${match.opponent}.`],
    defaite: [
      `${media.nom} craint le pire : ${match.opponent} favori, défaite ${scorePredit} annoncée pour ${career.club.name}.`,
      `Prono sombre de ${media.nom} : ${career.club.name} battu ${scorePredit} par ${match.opponent}.`,
      `${media.nom} ne voit pas ${career.club.name} exister face à ${match.opponent} : ${scorePredit}.`],
    nul: [
      `${media.nom} annonce un match fermé : nul ${scorePredit} entre ${career.club.name} et ${match.opponent}.`,
      `Prono ${media.nom} : partage des points, ${scorePredit} entre ${career.club.name} et ${match.opponent}.`,
      `${media.nom} hésite et tranche pour le nul ${scorePredit} face à ${match.opponent}.`],
  }[verdict];
  const introPicked = pickFresh(rng, intros.map((texte, i) => ({ texte, i })),
    camps.pressMemory.templates, ({ i }) => `prono-intro:${verdict}:${i}`);
  rememberPress(camps, "templates", `prono-intro:${verdict}:${introPicked.i}`);
  const texte = `${introPicked.texte} ${journalist.nom} (${journalist.style.nom.toLowerCase()}) : « ${citPicked.texte} »`;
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
  // Anti-doublon : un seul commentaire de résultat par journée.
  const existing = camps.feed.find((f) => f.kind === "resultat"
    && f.round === round && f.season === career.season);
  if (existing) return existing;
  const rng = rngFor(career, `resultat-${round}`);
  const media = pickFresh(rng, medias, camps.pressMemory.medias, (m) => m.id);
  rememberPress(camps, "medias", media.id);
  const journalist = journalistForMedia(media.id);
  const score = `${match.scoreFor}–${match.scoreAgainst}`;
  const proNous = media.biaisClubs.includes(career.club.clubId);
  const titres = {
    V: [`${career.club.name} s'impose ${score} : le travail paie`,
        `${score} contre ${match.opponent} : ${career.manager} tient son équipe`,
        `Victoire ${score} : ${career.club.name} avance, ${match.opponent} repart bredouille`,
        `${career.club.name} fait le travail ${score}, sans trembler`],
    N: [`${career.club.name} accroché ${score} par ${match.opponent}`,
        `Nul ${score} : des regrets, mais un point`,
        `${score} contre ${match.opponent} : ni vainqueur, ni convaincu`,
        `Partage des points ${score} : ${career.manager} reste sur sa faim`],
    D: [`${career.club.name} tombe ${score} contre ${match.opponent}`,
        `Défaite ${score} : les questions commencent pour ${career.manager}`,
        `${score} : ${match.opponent} punit ${career.club.name}, soirée à oublier`,
        `Coup d'arrêt ${score} : ${career.club.name} doit réagir vite`],
  };
  const textes = {
    V: proNous ? [
      `${journalist.nom} savoure : « C'est exactement le visage qu'on attendait. ${career.manager} a trouvé la formule. »`,
      `${journalist.nom} exulte : « Voilà l'équipe qu'on aime ! ${career.manager} peut être fier. »`,
      `${journalist.nom} : « Quand ce groupe joue comme ça, personne ne peut le suivre. »`] : [
      `${journalist.nom} reconnaît la copie : « Victoire logique, même si tout n'a pas été parfait. »`,
      `${journalist.nom} : « Succès mérité, construit avec sérieux. À confirmer. »`,
      `${journalist.nom} note la maîtrise : « Ils ont contrôlé les temps forts et les temps faibles. »`,
      `${journalist.nom} : « Trois points qui comptent, et une copie plutôt propre. »`],
    N: [
      `${journalist.nom} reste mesuré : « Un point qui comptera peut-être, mais le contenu doit progresser. »`,
      `${journalist.nom} : « On attendait mieux des deux côtés, le nul est logique. »`,
      `${journalist.nom} soupire : « Des occasions, pas de tueur : l'histoire se répète. »`,
      `${journalist.nom} : « Ni catastrophe ni référence, un match de milieu de saison. »`],
    D: proNous ? [
      `${journalist.nom} protège les siens : « Le score est dur, l'arbitrage et la réussite ont pesé. Pas de panique. »`,
      `${journalist.nom} relativise : « Un accident, pas une tendance. Ce groupe vaut mieux que ça. »`,
      `${journalist.nom} : « Défendre ce groupe, oui ; nier le match raté, non. Réaction attendue. »`] : [
      `${journalist.nom} ne mâche pas ses mots : « ${career.manager} va devoir expliquer ce naufrage. La direction regarde. »`,
      `${journalist.nom} charge : « Sans idées, sans réaction : soirée très inquiétante. »`,
      `${journalist.nom} : « À ce niveau d'exigence, ce genre de copie ne passe pas. »`,
      `${journalist.nom} s'interroge : « Accident ou vrai niveau ? Le prochain match dira. »`],
  };
  const titrePool = (titres[outcome] || titres.N).map((texte, i) => ({ texte, i }));
  const titrePicked = pickFresh(rng, titrePool, camps.pressMemory.templates,
    ({ i }) => `resultat-titre:${outcome}:${i}`);
  rememberPress(camps, "templates", `resultat-titre:${outcome}:${titrePicked.i}`);
  const textePool = (textes[outcome] || textes.N).map((texte, i) => ({ texte, i }));
  const textePicked = pickFresh(rng, textePool, camps.pressMemory.templates,
    ({ i }) => `resultat-texte:${outcome}:${i}:${proNous ? "pro" : "neutre"}`);
  rememberPress(camps, "templates", `resultat-texte:${outcome}:${textePicked.i}:${proNous ? "pro" : "neutre"}`);
  const item = {
    kind: "resultat", round, season: career.season,
    mediaId: media.id, mediaNom: media.nom, journaliste: journalist.nom,
    titre: titrePicked.texte,
    texte: textePicked.texte,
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

// Banque de conférences : plusieurs formulations par thème, plusieurs
// réponses par archétype. Les effets par archétype sont ceux d'origine
// (neutralité : la formulation ne change jamais les conséquences),
// seule la phrase change — et le cooldown (pressMemory) empêche de
// ressortir une question ou une réponse récente. Les questions sont
// ancrées dans l'état réel : forme, série, score, marge, rumeur,
// objectif de bloc, avertissements, humeur des fans, chouchou,
// capitaine, adversaire et lieu. Certaines formulations n'existent
// que si le contexte s'y prête (when).
const A = (id, ton, effets, labels, extra = {}) =>
  ({ id, ton, effets, labels, ...extra });

const CONF_BANK = {
  "avant-adversaire": {
    questions: [
      (c) => `Coach, ${c.opp} arrive ${c.lieu}. Vous jouez la victoire ou vous assurez d'abord ?`,
      (c) => `${c.opp}, ${c.lieu}. Qu'est-ce qui vous inquiète le plus chez eux, honnêtement ?`,
      (c) => `On vous sent ${c.formePositive ? "en confiance" : "sous pression"} avant ${c.opp}. C'est le match qui peut lancer (ou plomber) votre saison ?`,
      (c) => `Votre plan contre ${c.opp} : imposer votre jeu dès le début, ou les laisser venir pour les piquer ?`,
      (c) => `Les supporters attendent un message fort contre ${c.opp}. Vous leur promettez quoi, ce soir ?`,
      (c) => `${c.opp} n'est pas l'adversaire le plus glamour, mais c'est souvent là que les points se perdent. Vous avez mis le groupe en garde ?`,
      { when: (c) => c.streakTxt, q: (c) => `${c.streakTxt} avant de recevoir ${c.opp}. La série continue, ou vous craignez le relâchement ?` },
      { when: (c) => c.venue === "exterieur", q: (c) => `Déplacement chez ${c.opp}, public hostile annoncé. Ça change votre approche ou pas du tout ?` },
      { when: (c) => c.venue !== "exterieur", q: (c) => `À domicile contre ${c.opp}, vos fans veulent du spectacle. Vous jouez pour eux ou pour les trois points d'abord ?` },
      (c) => `Si vous deviez résumer ${c.opp} en un danger principal, ce serait lequel — et vous l'avez préparé comment ?`,
    ],
    choices: [
      A("ambitieux", "ambitieux", { fans: 3, direction: 1, vestiaire: 2, presse: 1 }, [
        "On joue pour gagner, point.",
        (c) => `Contre ${c.opp} comme contre tout le monde : on vient chercher les trois points.`,
        "Notre ambition ne dépend pas de l'adversaire, elle dépend de nous.",
        "Je veux une équipe qui assume son statut dès la première minute.",
        "Prudents ? Non. Concentrés, oui — et déterminés à gagner.",
        "Le plan est simple : imposer notre jeu et repartir avec la victoire.",
      ]),
      A("prudent", "prudent", { fans: -1, direction: 1, vestiaire: 0, presse: 2 }, [
        "Respect à l'adversaire, on prendra ce qu'il y a à prendre.",
        (c) => `${c.opp} mérite du respect : un match se gagne d'abord en ne le perdant pas bêtement.`,
        "Chaque point compte, on ne va pas se découvrir pour faire plaisir aux caméras.",
        "On connaît leurs forces, on a préparé ça sérieusement, sans fanfaronnade.",
        "L'humilité d'abord : le terrain décidera, pas les déclarations.",
        "Je préfère un match maîtrisé à un match spectaculaire perdu.",
      ]),
      A("provocateur", "provocateur", { fans: 5, direction: -2, vestiaire: 3, presse: 3 }, [
        "Qu'ils viennent, on les attend de pied ferme.",
        (c) => `${c.opp} peut préparer ce qu'il veut : chez nous, c'est nous qui commandons.`,
        "S'ils pensent repartir avec quelque chose, ils vont être déçus.",
        "On va leur montrer dès l'échauffement à qui ils ont affaire.",
        "La peur doit changer de camp, et vite.",
        "Je sens un groupe qui a faim. L'adversaire est prévenu.",
      ], { differe: "pression-adversaire" }),
    ],
  },
  "avant-rumeur": {
    questions: [
      (c) => `On parle beaucoup de cette histoire : « ${c.rumorTitre} » Vous confirmez, vous démentez ?`,
      (c) => `${c.rumorMedia} a sorti « ${c.rumorTitre} ». Vos supporters méritent une réponse claire, non ?`,
      (c) => `La rumeur du moment, « ${c.rumorTitre} », elle vous agace ou elle vous fait rire ?`,
      (c) => `« ${c.rumorTitre} » — si c'était faux, vous attaqueriez le média qui l'a publié ?`,
      (c) => `Vos joueurs lisent la presse, coach. « ${c.rumorTitre} », ça perturbe la préparation du match ?`,
      (c) => `On vous dit furieux après l'article « ${c.rumorTitre} ». C'est vrai ?`,
      (c) => `Dernière chance de clarifier avant le match : « ${c.rumorTitre} », oui ou non ?`,
      (c) => `La direction vous a demandé de calmer le jeu sur « ${c.rumorTitre} », ou elle vous laisse gérer ?`,
    ],
    choices: [
      A("dementi", "ferme", { fans: 2, direction: 2, vestiaire: 1, presse: -1 }, [
        "C'est faux, et je le dis clairement.",
        "Il n'y a rien de vrai là-dedans, je mets ma parole dessus.",
        "Je démens formellement, et je n'y reviendrai pas.",
        "Inventé de toutes pièces. Que les supporters soient rassurés.",
        "Faux, archi-faux. Passons au football.",
        "Si je devais commenter chaque invention, je ne préparerais plus de match.",
      ], { rumeur: "dementi" }),
      A("flou", "flou", { fans: -1, direction: 0, vestiaire: 0, presse: 1 }, [
        "Je ne commente pas les rumeurs.",
        "Ce qui se dit dehors ne regarde pas mon vestiaire.",
        "Ni confirmation, ni démenti : je parle du match, c'est mon travail.",
        "Les rumeurs vivent leur vie, nous on prépare le terrain.",
        "Je laisse les rédactions s'occuper de leurs histoires.",
        "Vous connaissez ma ligne : le terrain, rien que le terrain.",
      ], { rumeur: "flou" }),
      A("attaque", "attaque", { fans: 3, direction: -1, vestiaire: 2, presse: -4 }, [
        "Certains inventent pour vendre du papier.",
        "Quand on n'a pas d'info, on invente : c'est devenu un métier, apparemment.",
        "Ce genre d'article, c'est du mépris pour ce club et ses supporters.",
        "Ils feraient mieux de regarder les matchs plutôt que d'écrire des romans.",
        "Je note les noms, et le vestiaire aussi.",
        "Du vent, vendu comme un scoop. Les supporters ne sont pas dupes.",
      ], { rumeur: "attaque", differe: "rancune-presse" }),
    ],
  },
  "avant-objectif": {
    questions: [
      (c) => `La direction vous a fixé : « ${c.blockLabel} ». C'est réaliste ou c'est de la pression gratuite ?`,
      (c) => `« ${c.blockLabel} » : vous avez négocié cet objectif, ou on vous l'a imposé ?`,
      (c) => `Votre président parle d'objectifs, vous parlez de terrain. « ${c.blockLabel} », vous signez où ?`,
      { when: (c) => c.warnings > 0, q: (c) => `Avec déjà ${c.warnings} avertissement${c.warnings > 1 ? "s" : ""}, l'objectif « ${c.blockLabel} » devient une question de survie pour vous, non ?` },
      (c) => `Si l'objectif du bloc (« ${c.blockLabel} ») n'est pas atteint, vous assumez quoi, concrètement ?`,
      (c) => `Les supporters trouvent l'objectif « ${c.blockLabel} » trop timide. Vous les comprenez ?`,
      (c) => `Un objectif par bloc de 5 matchs, ça aide un entraîneur ou ça l'étouffe ?`,
      (c) => `« ${c.blockLabel} » : le vestiaire y croit, ou c'est juste un chiffre sur un tableau ?`,
    ],
    choices: [
      A("assume", "assume", { fans: 1, direction: 4, vestiaire: 1, presse: 1 }, [
        "Objectif clair, on l'assume collectivement.",
        "La direction fixe un cap, nous on le tient : c'est un travail d'équipe.",
        "C'est réaliste si on fait les choses dans l'ordre, match après match.",
        "Je préfère un objectif écrit noir sur blanc aux grandes promesses vagues.",
        "On sait où on va, et tout le club tire dans le même sens.",
        "L'objectif est le nôtre maintenant, pas seulement celui du bureau.",
      ]),
      A("defie", "defie", { fans: 4, direction: 2, vestiaire: 2, presse: 2 }, [
        "On vise plus haut que l'objectif, en fait.",
        "L'objectif, c'est le plancher. Nous, on regarde le plafond.",
        "Si on se contente du minimum demandé, on n'avancera jamais.",
        "Je veux que ce groupe se fixe ses propres limites, plus haut.",
        "Atteindre l'objectif ne suffira pas à me rendre heureux.",
        "On peut faire beaucoup mieux que ce qui est écrit, je le sais.",
      ], { differe: "promesse-publique" }),
      A("critique", "critique", { fans: 2, direction: -5, vestiaire: 3, presse: 2 }, [
        "Les objectifs, c'est mon vestiaire qui les fixe.",
        "Les chiffres dans un bureau ne gagnent pas de matchs.",
        "Je réponds de mon équipe, pas d'un tableau Excel.",
        "Qu'on me laisse entraîner, et on comptera les points à la fin.",
        "La pression gratuite n'a jamais fait marquer un but.",
        "Mon objectif à moi : que ce groupe progresse chaque semaine.",
      ]),
    ],
  },
  "avant-forme": {
    questions: [
      (c) => `Votre forme récente : ${c.formTxt}. C'est le vrai niveau de cette équipe ?`,
      { when: (c) => c.streakTxt, q: (c) => `${c.streakTxt}. Qu'est-ce qui a changé, coach — le système, les hommes, la tête ?` },
      (c) => `On parle beaucoup de votre dynamique (${c.formTxt}). Vous la sentez fragile ou solide ?`,
      (c) => `Physiquement, le groupe tient le rythme ? La forme du moment (${c.formTxt}) peut-elle durer ?`,
      (c) => `Vos derniers matchs racontent quoi de votre équipe, selon vous ?`,
      (c) => `Le classement ne dit pas tout : dans le contenu, vous êtes où, honnêtement ?`,
      (c) => `Il y a eu des hauts et des bas récemment. Le groupe a appris quoi de cette période ?`,
      (c) => `Si la saison s'arrêtait aujourd'hui, vous signeriez pour cette forme-là ?`,
    ],
    choices: [
      A("confiant", "confiant", { fans: 3, direction: 2, vestiaire: 2, presse: 1 }, [
        "Le groupe est en confiance, et ça se voit à l'entraînement.",
        "On est sur la bonne pente, le travail paie enfin.",
        "Je sens une équipe qui sait ce qu'elle fait, c'est nouveau et précieux.",
        "La dynamique est réelle, à nous de la protéger.",
        "On avance, et les joueurs le savent : ça change tout.",
      ]),
      A("lucide", "lucide", { fans: 1, direction: 2, vestiaire: 1, presse: 3 }, [
        "Il y a du mieux, mais je connais nos fragilités mieux que personne.",
        "La forme, ça se perd en un match si on relâche.",
        "On progresse, sans être arrivés nulle part.",
        "Je regarde le contenu plus que la série : il reste du travail.",
        "Ni euphorie, ni panique : c'est ma ligne depuis le début.",
      ]),
      A("provocateur", "provocateur", { fans: 5, direction: -1, vestiaire: 3, presse: 3 }, [
        "Que les autres commencent à nous prendre au sérieux, ce serait bien.",
        "On n'a peur de personne en ce moment, et ça doit se savoir.",
        "Cette équipe peut battre n'importe qui quand elle joue comme ça.",
        "Les sceptiques vont devoir réviser leurs pronostics.",
        "On arrive, et on ne compte pas s'excuser d'exister.",
      ], { differe: "pression-adversaire" }),
    ],
  },
  "avant-joueur": {
    questions: [
      (c) => `${c.joueur} est au centre de toutes les attentions. Vous le protégez comment, de cette pression ?`,
      (c) => `Votre capitaine, ${c.capitaine}, son rôle dans le vestiaire a grandi cette saison, non ?`,
      (c) => `On dit ${c.joueur} intouchable dans votre onze. C'est vrai, ou tout le monde peut sauter ?`,
      (c) => `Le chouchou des fans, c'est ${c.joueur}. Ça crée des jalousies dans le groupe ?`,
      (c) => `${c.capitaine} en capitaine : choix du cœur ou choix tactique, coach ?`,
      (c) => `Si ${c.joueur} traverse un passage à vide, vous le maintenez ou vous le sortez ?`,
      (c) => `Un joueur vous a particulièrement impressionné à l'entraînement cette semaine ?`,
    ],
    choices: [
      A("protege", "protecteur", { fans: 2, direction: 1, vestiaire: 4, presse: 1 }, [
        "Mes joueurs, je les protège en public et je leur parle en privé.",
        (c) => `${c.joueur} n'a pas à porter le club tout seul : c'est un collectif.`,
        "La pression, c'est moi qui l'encaisse, pas eux.",
        "Un vestiaire qui se sent protégé donne le double sur le terrain.",
        "Je ne livrerai jamais un de mes joueurs à la vindicte.",
      ]),
      A("exigeant", "exigeant", { fans: 2, direction: 2, vestiaire: -2, presse: 2 }, [
        "Personne n'est intouchable ici, même pas les stars.",
        "Le talent ouvre la porte, le travail la garde ouverte.",
        "J'attends plus de mes cadres, et ils le savent.",
        "Le brassard et le statut se méritent chaque semaine.",
        "Si quelqu'un baisse le pied, un autre prendra sa place.",
      ]),
      A("evasif", "flou", { fans: -1, direction: 0, vestiaire: 1, presse: 0 }, [
        "Je ne parle pas des cas individuels en conférence.",
        "Le onze, vous le verrez au coup d'envoi, comme tout le monde.",
        "Les choix de joueurs se font à l'entraînement, pas devant les micros.",
        "Chaque joueur compte, c'est tout ce que je dirai.",
        "Vous voulez des noms, moi je veux des points.",
      ]),
    ],
  },
  "avant-fans": {
    questions: [
      { when: (c) => c.fanMood < -15, q: () => "Les réseaux grondent contre vous ces derniers jours. Vous les lisez, ces messages ?" },
      { when: (c) => c.fanMood > 25, q: () => "Les supporters vous adorent en ce moment sur les réseaux. Ça vous touche ou ça vous inquiète ?" },
      (c) => `Vos supporters attendent beaucoup de ce match contre ${c.opp}. Un message pour eux ?`,
      () => "L'ambiance autour du club, vous la sentez comment, de l'intérieur ?",
      () => "Certains fans réclament plus de jeunes, d'autres plus de stars. Vous écoutez qui ?",
      () => "Le public peut-il vraiment faire gagner un match, selon vous ?",
      () => "On vous a vu applaudir les supporters après le dernier match. C'est un rituel ou un message ?",
    ],
    choices: [
      A("proche", "proche", { fans: 4, direction: 1, vestiaire: 2, presse: 1 }, [
        "Nos supporters sont notre douzième homme, je le pense vraiment.",
        "Leur passion nous oblige : on doit tout donner pour eux.",
        "Quand le stade pousse, cette équipe se transcende.",
        "Je lis leur soutien, et les joueurs aussi : merci à eux.",
        "Ce club appartient à ses fans, nous on est de passage.",
      ]),
      A("focus", "focus", { fans: 0, direction: 2, vestiaire: 1, presse: 2 }, [
        "Les réseaux, je les laisse aux autres : mon bureau, c'est le terrain.",
        "Le meilleur message aux fans, c'est trois points.",
        "Ni les louanges ni les critiques ne changent ma préparation.",
        "L'ambiance suivra les résultats, comme toujours.",
        "Je préfère répondre avec des victoires qu'avec des tweets.",
      ]),
      A("chambreur", "provocateur", { fans: 4, direction: -2, vestiaire: 2, presse: 3 }, [
        "Que les sceptiques viennent au stade, ils vont changer d'avis.",
        "On va leur donner de quoi chanter, promis.",
        "Ceux qui doutent de nous vont bientôt manquer de voix.",
        "Préparez les banderoles, la fête commence.",
        "Les fans méritent du spectacle, on va leur en offrir.",
      ], { differe: "pression-adversaire" }),
    ],
  },
  "apres-V": {
    questions: [
      (c) => `Victoire ${c.score} contre ${c.opp}. C'est le match référence de votre saison, coach ?`,
      { when: (c) => c.margin >= 3, q: (c) => `${c.score}, une démonstration. Vous attendiez un écart pareil contre ${c.opp} ?` },
      { when: (c) => c.ga === 0, q: (c) => `Victoire ${c.score} sans encaisser. La solidité défensive, c'est votre signature qui s'installe ?` },
      { when: (c) => c.margin === 1, q: (c) => `${c.score}, ça s'est joué à un fil. Vous avez tremblé jusqu'au bout ?` },
      (c) => `Qu'est-ce qui a fait la différence ce soir contre ${c.opp}, selon vous ?`,
      (c) => `Vos joueurs ont fêté ça comme un titre. Vous les laissez savourer ou vous recadrez déjà ?`,
      { when: (c) => c.streakTxt, q: (c) => `${c.streakTxt} après ce ${c.score}. Jusqu'où peut aller cette équipe ?` },
      (c) => `Le plan de match a fonctionné à la lettre, ou les joueurs ont improvisé ?`,
      (c) => `Cette victoire ${c.score}, elle change quoi pour la suite de votre saison ?`,
      (c) => `Un joueur à ressortir du lot ce soir, ou victoire 100 % collective ?`,
    ],
    choices: [
      A("fier", "fier", { fans: 3, direction: 2, vestiaire: 4, presse: 2 }, [
        "Fier des joueurs, c'est leur victoire.",
        "Ce soir, le groupe a montré son vrai visage, je suis fier d'eux.",
        "Ils ont tout donné, le mérite leur revient entièrement.",
        "Quand on joue avec cette envie, on est très difficiles à battre.",
        "Je savoure pour eux : ils ont travaillé dur pour ce moment.",
        "C'est la récompense d'un vestiaire uni, tout simplement.",
      ]),
      A("mesure", "mesure", { fans: 1, direction: 3, vestiaire: 1, presse: 3 }, [
        "Un match, pas une saison. On continue de travailler.",
        "Content, oui. Satisfait, jamais : il y a encore des choses à corriger.",
        "On prend les points, on garde la tête froide.",
        "La victoire ne doit pas cacher ce qu'on a moins bien fait.",
        "Demain, entraînement : le prochain match arrive vite.",
        "Je connais ce championnat, l'euphorie y est dangereuse.",
      ]),
      A("vantard", "vantard", { fans: 5, direction: 0, vestiaire: 1, presse: 3 }, [
        "Je l'avais annoncé : cette équipe est injouable.",
        "Que tout le monde le note : on est là, et pour longtemps.",
        "Ce soir, on a envoyé un message à tout le championnat.",
        "Ceux qui nous voyaient en difficulté peuvent réviser leur copie.",
        "On ne compte pas s'arrêter là, croyez-moi.",
        "Cette équipe a faim, et elle vient de le prouver.",
      ], { differe: "promesse-publique" }),
    ],
  },
  "apres-D": {
    questions: [
      (c) => `Défaite ${c.score} contre ${c.opp}. Qu'est-ce qui n'a pas fonctionné, et qui est responsable ?`,
      { when: (c) => c.margin <= -3, q: (c) => `${c.score}, c'est une claque. Vous présentez des excuses aux supporters ?` },
      { when: (c) => c.gf === 0, q: (c) => `Zéro but marqué, défaite ${c.score}. Le problème est offensif, ou plus profond ?` },
      { when: (c) => c.margin === -1, q: (c) => `${c.score}, défaite d'un but. La frustration est double quand c'est si serré, non ?` },
      (c) => `Votre plan contre ${c.opp} a volé en éclats. Vous assumez les choix de départ ?`,
      { when: (c) => c.streakTxt, q: (c) => `${c.streakTxt} après ce ${c.score}. Vous sentez votre poste menacé ?` },
      (c) => `Le vestiaire, il est comment après un match pareil : abattu, en colère, silencieux ?`,
      (c) => `Qu'est-ce que vous changez dès le prochain match, concrètement ?`,
      (c) => `Les supporters ont sifflé à la fin. Vous comprenez leur colère ?`,
      (c) => `C'est un accident de parcours ou le symptôme de quelque chose de plus grave ?`,
    ],
    choices: [
      A("assume", "assume", { fans: 1, direction: 2, vestiaire: 4, presse: 3 }, [
        "Je suis responsable, on corrigera ensemble.",
        "Les choix étaient les miens, l'échec aussi. On va travailler.",
        "Je ne me cacherai pas derrière les joueurs ce soir.",
        "On a perdu ensemble, on se relèvera ensemble.",
        "C'est à moi de trouver les solutions, et vite.",
        "Je protège mon groupe : le premier coupable, c'est moi.",
      ]),
      A("joueurs", "dur", { fans: 2, direction: 0, vestiaire: -6, presse: 2 }, [
        "Certains joueurs n'étaient pas au niveau, ils le savent.",
        "On ne peut pas gagner avec des attitudes pareilles, point.",
        "Il y a des places qui vont se libérer si ça continue.",
        "Je veux des guerriers, pas des spectateurs en maillot.",
        "Le talent sans envie ne sert à rien dans ce championnat.",
        "Quelques-uns doivent se regarder dans le miroir ce soir.",
      ], { differe: "vestiaire-blesse" }),
      A("arbitre", "plainte", { fans: 4, direction: -2, vestiaire: 2, presse: -2 }, [
        "On ne va pas parler de l'arbitrage, mais tout le monde a vu.",
        "Certaines décisions ce soir sont difficiles à avaler.",
        "Je ne cherche pas d'excuses, mais le match a basculé sur des détails… très orientés.",
        "Mes joueurs méritaient mieux que ce traitement.",
        "On nous demande du respect, encore faut-il qu'il soit réciproque.",
        "Je préfère me taire plutôt que de dire ce que je pense vraiment.",
      ]),
    ],
  },
  "apres-N": {
    questions: [
      (c) => `Match nul ${c.score} contre ${c.opp}. Un point gagné ou deux points perdus ?`,
      { when: (c) => c.gf >= 2, q: (c) => `${c.score}, un nul spectaculaire. Le public s'est régalé, mais vous, coach ?` },
      { when: (c) => c.gf === 0, q: (c) => `0–0 contre ${c.opp}. On s'est ennuyés, non ? C'était le plan ?` },
      (c) => `Vous avez eu les occasions pour gagner ce match. Le manque de réalisme vous inquiète ?`,
      (c) => `Ce point pris contre ${c.opp}, il comptera en fin de saison selon vous ?`,
      { when: (c) => c.streakTxt, q: (c) => `${c.streakTxt} après ce nul ${c.score}. La série vous rassure ou vous frustre ?` },
      (c) => `Le vestiaire est plutôt soulagé ou déçu ce soir ?`,
      (c) => `Qu'est-ce qui a manqué pour faire basculer ce match de votre côté ?`,
    ],
    choices: [
      A("positif", "positif", { fans: 1, direction: 1, vestiaire: 2, presse: 1 }, [
        "Un point qui comptera, l'équipe avance.",
        "On ne perd pas, on construit : c'est aussi ça, une saison.",
        "Le contenu était là, le résultat suivra.",
        "Je retiens la solidité et l'état d'esprit du groupe.",
        "Chaque point pris à l'extérieur de notre zone de confort vaut de l'or.",
        "On avance pas à pas, sans brûler les étapes.",
      ]),
      A("frustre", "frustre", { fans: 2, direction: 1, vestiaire: -1, presse: 2 }, [
        "Deux points perdus, on doit être plus tueurs.",
        "On avait ce match en main, c'est rageant.",
        "Le réalisme devant le but nous coûte cher, encore.",
        "Je suis frustré, et les joueurs aussi, heureusement.",
        "À ce niveau, les occasions manquées se paient cash.",
        "On doit apprendre à tuer les matchs quand on les domine.",
      ]),
      A("neutre", "neutre", { fans: -1, direction: 0, vestiaire: 0, presse: 0 }, [
        "Le championnat est long, on verra à la fin.",
        "Un nul, ni bon ni mauvais : on passe au suivant.",
        "Je ne tirerai pas de grandes conclusions ce soir.",
        "Les matchs nuls font partie du paysage, on avance.",
        "Rien à signaler, rendez-vous au prochain match.",
        "On prend ce qu'il y a à prendre et on continue.",
      ]),
    ],
  },
  "apres-rumeur": {
    questions: [
      (c) => `Et cette rumeur qui circule, « ${c.rumorTitre} » — un mot pour vos supporters ?`,
      (c) => `Le match est fini, revenons à « ${c.rumorTitre} » : vous maintenez votre position ?`,
      (c) => `${c.rumorMedia} maintient son info « ${c.rumorTitre} ». Vous répondez quoi, ce soir ?`,
      (c) => `« ${c.rumorTitre} » a occupé toute la semaine. Ça a pesé sur le match, oui ou non ?`,
      (c) => `Vos supporters chantent contre la presse à cause de « ${c.rumorTitre} ». Vous les soutenez ?`,
      (c) => `Si la vérité sur « ${c.rumorTitre} » sort bientôt, vous êtes serein ?`,
      (c) => `Dernière question, coach : « ${c.rumorTitre} », on en parle ou on enterre le sujet ?`,
    ],
    choices: [
      A("dementi", "ferme", { fans: 3, direction: 2, vestiaire: 1, presse: -1 }, [
        "Faux. Que les supporters restent derrière l'équipe.",
        "Je répète : c'est faux, et le temps me donnera raison.",
        "Rien de vrai, je le garantis aux supporters.",
        "Qu'on laisse ce groupe travailler en paix, l'histoire est inventée.",
        "Démenti clair, définitif. Sujet clos de mon côté.",
        "Les supporters peuvent dormir tranquilles, il n'y a rien.",
      ], { rumeur: "dementi" }),
      A("flou", "flou", { fans: 0, direction: 1, vestiaire: 0, presse: 1 }, [
        "Je parle football, pas ragots.",
        "Le match vient de se terminer, parlons du match.",
        "Je ne nourrirai pas cette histoire, ni ce soir ni demain.",
        "Ce qui doit se savoir se saura, en temps voulu.",
        "Ni oui ni non : ma réponse ne changera pas.",
        "Les rumeurs passent, le club reste.",
      ], { rumeur: "flou" }),
      A("attaque", "attaque", { fans: 4, direction: -1, vestiaire: 2, presse: -4 }, [
        "Ceux qui inventent ça ne respectent pas ce club.",
        "Assez : cette campagne contre nous doit cesser.",
        "Ils vendent du vent et salissent des gens honnêtes.",
        "Le vestiaire en a marre, et moi aussi.",
        "Quand la vérité sortira, j'espère qu'ils auront le courage de s'excuser.",
        "Du journalisme de caniveau, voilà ce que c'est.",
      ], { rumeur: "attaque", differe: "rancune-presse" }),
    ],
  },
  "apres-objectif": {
    questions: [
      (c) => c.progTxt
        ? `Objectif du bloc : ${c.progTxt} pour l'instant. Vous y croyez toujours ?`
        : `Objectif du bloc : « ${c.blockLabel} ». Où en êtes-vous, honnêtement ?`,
      (c) => `Après ce match, l'objectif « ${c.blockLabel} » se rapproche ou s'éloigne ?`,
      { when: (c) => c.warnings > 0, q: (c) => `Avec ${c.warnings} avertissement${c.warnings > 1 ? "s" : ""} au compteur, chaque match devient un examen. Vous dormez bien, coach ?` },
      (c) => `La direction regarde les chiffres du bloc (« ${c.blockLabel} »). Vous, vous regardez quoi ?`,
      (c) => `Si le bloc se termine sans l'objectif atteint, vous craignez quoi de la direction ?`,
      (c) => `Le groupe parle de cet objectif entre lui, ou c'est un sujet de bureau ?`,
      (c) => `« ${c.blockLabel} » : à ce rythme, vous signez tout de suite pour la trajectoire actuelle ?`,
      (c) => `On vous sent détendu malgré la pression des objectifs. C'est de la confiance ou du bluff ?`,
    ],
    choices: [
      A("confiant", "confiant", { fans: 2, direction: 3, vestiaire: 2, presse: 1 }, [
        "On est dans les temps, le groupe y croit.",
        "La trajectoire est bonne, on tient le cap fixé.",
        "Je n'ai aucun doute sur ce groupe pour atteindre l'objectif.",
        "Les chiffres suivent le travail, c'est rassurant.",
        "On avance comme prévu, bloc après bloc.",
        "La direction peut être tranquille, on fait le job.",
      ]),
      A("lucide", "lucide", { fans: 1, direction: 1, vestiaire: 1, presse: 2 }, [
        "Ce sera dur, mais on ne lâchera rien.",
        "Rien n'est acquis, chaque match du bloc comptera.",
        "On est en retard sur certains points, je ne vais pas le cacher.",
        "L'objectif reste atteignable si on élève le niveau.",
        "Je préfère la lucidité aux promesses en l'air.",
        "Le chemin est étroit, mais il existe.",
      ]),
      A("pression", "critique", { fans: 2, direction: -5, vestiaire: 2, presse: 3 }, [
        "Demandez à la direction si l'objectif était réaliste.",
        "Les objectifs sans moyens, c'est de la communication, pas du sport.",
        "Je fais avec ce que j'ai, et ce que j'ai, c'est ce groupe.",
        "Qu'on juge mon travail sur le terrain, pas sur un tableur.",
        "La pression du bureau ne m'a jamais fait gagner un match.",
        "Si l'objectif était si simple, on n'aurait pas besoin d'entraîneur.",
      ]),
    ],
  },
  "apres-forme": {
    questions: [
      (c) => `Votre forme du moment : ${c.formTxt}. On est en train de voir la vraie identité de cette équipe ?`,
      { when: (c) => c.streakTxt, q: (c) => `${c.streakTxt}. Le groupe commence à y croire pour de bon ?` },
      (c) => `Physiquement et mentalement, le groupe est où après ce match ?`,
      (c) => `La dynamique actuelle, elle tient à quoi selon vous : système, confiance, calendrier ?`,
      (c) => `Vous regardez le classement ce soir, ou vous l'évitez soigneusement ?`,
      (c) => `Qu'est-ce qui doit encore progresser pour que cette forme devienne une habitude ?`,
      (c) => `Le prochain match arrive vite : cette dynamique peut-elle tenir le rythme ?`,
    ],
    choices: [
      A("serein", "serein", { fans: 2, direction: 2, vestiaire: 2, presse: 2 }, [
        "Le groupe est serein, c'est notre plus grande force du moment.",
        "On sait où on va, et ça se ressent dans le jeu.",
        "La confiance grandit sans faire de bruit, j'aime ça.",
        "On construit quelque chose de solide, match après match.",
        "L'identité de l'équipe se dessine, enfin.",
      ]),
      A("lucide", "lucide", { fans: 1, direction: 2, vestiaire: 1, presse: 3 }, [
        "La forme est là, la régularité reste à prouver.",
        "Je sais ce qui peut nous faire dérailler, on reste vigilants.",
        "Ni triomphalisme ni inquiétude : on continue de bosser.",
        "Le contenu progresse, les détails feront la différence.",
        "On n'est pas encore l'équipe que je veux, mais on s'en approche.",
      ]),
      A("vantard", "vantard", { fans: 5, direction: 0, vestiaire: 2, presse: 3 }, [
        "Personne ne veut nous affronter en ce moment, et je comprends pourquoi.",
        "Cette équipe peut regarder tout le monde dans les yeux.",
        "On est lancés, et ce n'est que le début.",
        "Les autres sont prévenus : il faudra compter avec nous.",
        "Je sens un groupe qui peut aller très loin cette saison.",
      ], { differe: "promesse-publique" }),
    ],
  },
  "apres-joueur": {
    questions: [
      (c) => `${c.joueur} a encore fait parler de lui ce soir. Il est en train de changer de dimension ?`,
      (c) => `Votre capitaine ${c.capitaine} a montré l'exemple. C'est votre relais sur le terrain ?`,
      (c) => `Un joueur a tiré l'équipe vers le haut ce soir selon vous, ou c'est collectif ?`,
      (c) => `${c.joueur}, les fans l'adorent. Vous devez le gérer différemment des autres ?`,
      (c) => `Certains cadres ont semblé en dedans. Fatigue, méforme, ou simple accident ?`,
      (c) => `Le vestiaire a un leader naturel qui émerge cette saison ?`,
      (c) => `Vous avez chambré un joueur en particulier après le match, ou félicité tout le monde ?`,
    ],
    choices: [
      A("protege", "protecteur", { fans: 2, direction: 1, vestiaire: 4, presse: 1 }, [
        "Je félicite le groupe entier, les individualités suivront.",
        (c) => `${c.joueur} brille parce que l'équipe le met en valeur, et inversement.`,
        "Mes joueurs savent que je serai toujours derrière eux.",
        "Un vestiaire protégé, c'est un vestiaire qui ose.",
        "Les éloges comme les critiques, je les partage avec tout le monde.",
      ]),
      A("exigeant", "exigeant", { fans: 2, direction: 2, vestiaire: -2, presse: 2 }, [
        "J'attends encore plus de mes cadres, ils le savent.",
        "Le niveau affiché ce soir doit devenir la norme, pas l'exception.",
        "Personne ne peut se reposer sur un bon match ici.",
        "Les leaders doivent l'être tous les week-ends.",
        "Il y a de la concurrence à chaque poste, et c'est sain.",
      ]),
      A("evasif", "flou", { fans: -1, direction: 0, vestiaire: 1, presse: 0 }, [
        "Je ne distribue pas les bons points en conférence.",
        "Ce qui se dit dans le vestiaire reste dans le vestiaire.",
        "Les cas individuels, on les gère en interne.",
        "Vous avez vu le match comme moi, tirez vos conclusions.",
        "Le collectif d'abord, toujours.",
      ]),
    ],
  },
  "apres-fans": {
    questions: [
      { when: (c) => c.fanMood < -15, q: () => "Les réseaux sont durs avec vous ce soir. Un mot pour calmer les supporters ?" },
      { when: (c) => c.fanMood > 25, q: () => "Les supporters chantent votre nom sur les réseaux. Ça vous gêne, cette popularité ?" },
      (c) => `Le public a poussé jusqu'au bout contre ${c.opp}. Vous l'avez senti depuis le banc ?`,
      () => "L'ambiance autour du club grandit. Vous en profitez ou vous vous en méfiez ?",
      () => "Les fans réclament du spectacle chaque semaine. C'est une pression supplémentaire ?",
      () => "Un message pour ceux qui ont fait le déplacement / rempli le stade ce soir ?",
      () => "On dit que ce club vit au rythme de ses supporters. Vous confirmez ?",
    ],
    choices: [
      A("remercie", "proche", { fans: 4, direction: 1, vestiaire: 2, presse: 1 }, [
        "Merci à eux : ce soir, ils ont fait partie de l'équipe.",
        "Leur soutien nous porte dans les moments durs, on ne l'oublie pas.",
        "Ce public mérite qu'on se batte pour lui chaque semaine.",
        "Quand ils chantent comme ça, les joueurs volent.",
        "Je leur dédie ce match, sincèrement.",
      ]),
      A("focus", "focus", { fans: 0, direction: 2, vestiaire: 1, presse: 2 }, [
        "Le meilleur remerciement, ce sera le prochain match.",
        "L'ambiance est belle, le travail continue demain.",
        "Ni la ferveur ni la colère ne doivent nous détourner du cap.",
        "Les fans vivent les émotions, moi je dois garder la tête froide.",
        "On répondra sur le terrain, comme toujours.",
      ]),
      A("chambreur", "provocateur", { fans: 4, direction: -2, vestiaire: 2, presse: 3 }, [
        "Qu'ils préparent leurs voix, la suite va être bruyante.",
        "Ceux qui doutaient peuvent rejoindre la fête, il reste de la place.",
        "On va leur donner des soirées dont ils se souviendront.",
        "Le stade va trembler encore souvent cette saison.",
        "Nos fans sont les meilleurs, et les autres le savent.",
      ], { differe: "promesse-publique" }),
    ],
  },
};


// Extensions de banque (appendues : les indices existants, donc les
// ids de cooldown déjà persistés, ne bougent pas). Les thèmes vus à
// chaque match — adversaire, résultat — ont les plus gros pools :
// c'est là que la répétition se voyait le plus.
const CONF_BANK_EXTRA = {
  "avant-adversaire": {
    questions: [
      (c) => `${c.opp}, c'est un match piège ou un match test pour votre groupe, coach ?`,
      (c) => `Vous avez étudié ${c.opp} à la vidéo : qu'est-ce qui vous a frappé chez eux ?`,
      (c) => `Le public attend une réaction / une confirmation contre ${c.opp}. Vous sentez cette attente dans le vestiaire ?`,
      (c) => `Si ${c.opp} marque en premier, votre équipe a les ressources mentales pour revenir ?`,
      (c) => `On parle de rotation d'effectif avant ${c.opp}. Vous gardez votre onze type ou vous soufflez ?`,
      (c) => `Votre prédécesseur disait que ${c.opp} était l'adversaire le plus dur à manœuvrer. Vous partagez ?`,
      (c) => `Un nul contre ${c.opp}, vous le signeriez tout de suite ou ce serait un échec ?`,
      (c) => `Les duels, l'intensité, le jeu sans ballon : contre ${c.opp}, qu'est-ce qui fera la différence ?`,
    ],
    labels: {
      ambitieux: [
        "On ne vient pas pour négocier, on vient pour gagner.",
        "Mon équipe doit jouer son football, pas celui de l'adversaire."],
      prudent: [
        "Un match se prépare avec respect, sinon il vous punit.",
        "Patience et rigueur : ce sont souvent les matchs les plus fermés qui comptent."],
      provocateur: [
        "Qu'ils garent le bus, on a les clés pour l'ouvrir.",
        "Je sens que ça va être une belle soirée pour nous, et longue pour eux."],
    },
  },
  "apres-V": {
    questions: [
      (c) => `${c.score} contre ${c.opp} : le vestiaire chantait, on l'entendait d'ici. Vous avez chanté avec eux ?`,
      (c) => `Cette victoire ${c.score}, elle vaut plus que trois points pour la confiance du groupe ?`,
      (c) => `Vous avez fait des changements qui ont pesé. C'est votre meilleure lecture de match cette saison ?`,
      (c) => `Les supporters réclament déjà le prochain match. Vous tempérez ou vous surfez sur la vague ?`,
      (c) => `Qu'est-ce que vous avez dit aux joueurs à la mi-temps pour obtenir ce ${c.score} ?`,
      (c) => `Cette équipe commence à faire peur, coach. Vous l'assumez, ce nouveau statut ?`,
    ],
    labels: {
      fier: [
        "Ils ont été grands ce soir, je n'ai fait que les guider.",
        "Ce groupe grandit à vue d'œil, et ce soir il l'a prouvé."],
      mesure: [
        "On savoure ce soir, on bosse demain : c'est la règle.",
        "La victoire est belle, la saison est encore longue."],
      vantard: [
        "Continuez à nous sous-estimer, ça nous arrange très bien.",
        "Le message est passé, je crois. À qui le tour ?"],
    },
  },
  "apres-D": {
    questions: [
      (c) => `${c.score} contre ${c.opp}. Vous avez dormi comment, après un match pareil — enfin, vous dormirez comment ?`,
      (c) => `La direction vous a appelé après le match, ou silence radio pour l'instant ?`,
      (c) => `Vos changements n'ont rien apporté ce soir. Vous vous en voulez ?`,
      (c) => `Les fans demandent des têtes. Vous protégez encore tout le monde ?`,
      (c) => `C'est le pire match de votre saison, ou vous avez vu pire de l'intérieur ?`,
      (c) => `Qu'est-ce qui vous empêche de tout remettre en question après ce ${c.score} ?`,
    ],
    labels: {
      assume: [
        "Je prends tout sur moi ce soir, les joueurs ont besoin de soutien, pas de procès.",
        "L'échec est collectif et je suis le premier responsable, c'est mon rôle."],
      joueurs: [
        "À un moment, les discours ne suffisent plus : il faut des actes sur le terrain.",
        "Certains ont baissé la tête trop tôt, ce n'est pas l'identité de ce club."],
      arbitre: [
        "Je ne commenterai pas certaines décisions, mais les images parleront d'elles-mêmes.",
        "On nous juge sévèrement, eux beaucoup moins. C'est un fait, pas une excuse."],
    },
  },
  "apres-N": {
    questions: [
      (c) => `${c.score} contre ${c.opp} : vous applaudissez vos joueurs ou vous les secouez ?`,
      (c) => `Ce nul, il ressemble à vos derniers matchs ou il raconte autre chose ?`,
      (c) => `Le public a sifflé par moments. Vous trouvez ça injuste ?`,
      (c) => `Un point, c'est le minimum syndical ou un vrai pas en avant ce soir ?`,
    ],
    labels: {
      positif: [
        "On construit, et ce point fait partie de la construction.",
        "L'état d'esprit était là, le reste viendra."],
      frustre: [
        "On doit convertir notre domination, c'est notre chantier urgent.",
        "Ce match était à nous, et on l'a laissé filer."],
      neutre: [
        "On analysera à froid, pas ce soir devant les micros.",
        "Un nul de plus au compteur, on avance."],
    },
  },
  "avant-rumeur": {
    questions: [
      (c) => `« ${c.rumorTitre} » : vous avez demandé des comptes à ${c.rumorMedia} ?`,
      (c) => `Cette histoire (« ${c.rumorTitre} ») tombe toujours avant les gros matchs. Coïncidence ?`,
      (c) => `Vos joueurs vous ont posé des questions sur « ${c.rumorTitre} » à l'entraînement ?`,
      (c) => `Si on vous prouve que « ${c.rumorTitre} » est inventé, vous portez plainte ?`,
    ],
    labels: {
      dementi: [
        "Je le redis pour ceux qui n'auraient pas entendu : c'est faux.",
        "Aucun fondement, aucune source sérieuse, rien."],
      flou: [
        "Je ne ferai pas la promotion de cette histoire en la commentant.",
        "Mon silence n'est pas un aveu, c'est une méthode."],
      attaque: [
        "Ils salissent, puis ils s'étonnent qu'on ne leur parle plus.",
        "Ce n'est plus du journalisme, c'est du feuilleton."],
    },
  },
  "apres-rumeur": {
    questions: [
      (c) => `« ${c.rumorTitre} » : le match a fait oublier l'histoire, ou elle repart de plus belle demain ?`,
      (c) => `Vous avez un message pour ${c.rumorMedia} après ce match ?`,
      (c) => `La vérité sur « ${c.rumorTitre} » sortira bientôt, dit-on. Vous êtes prêt ?`,
      (c) => `Cette rumeur vous a rapproché du vestiaire, paradoxalement ?`,
    ],
    labels: {
      dementi: [
        "Toujours faux, et le vestiaire le sait, c'est l'essentiel.",
        "Je maintiens chaque mot de mon démenti."],
      flou: [
        "Le sujet est clos de mon côté, définitivement.",
        "Je laisse les feuilletonistes à leurs feuilletons."],
      attaque: [
        "Qu'ils viennent au stade voir le vrai football, pour changer.",
        "Leur crédibilité, pas la mienne, est en jeu dans cette histoire."],
    },
  },
  "avant-objectif": {
    questions: [
      (c) => `« ${c.blockLabel} » : vous en parlez aux joueurs, ou vous les protégez de cette pression ?`,
      (c) => `L'objectif du bloc, il est affiché dans le vestiaire ?`,
      (c) => `Vous préférez les objectifs chiffrés ou les objectifs de contenu, coach ?`,
      (c) => `Si le bloc est réussi, vous demandez quoi à la direction : du temps, des joueurs, les deux ?`,
    ],
    labels: {
      assume: [
        "Un cap clair aide tout le monde, joueurs comme staff.",
        "On connaît la cible, on avance ensemble vers elle."],
      defie: [
        "L'objectif ne doit jamais devenir un plafond de verre.",
        "Je veux des joueurs qui visent au-delà des chiffres."],
      critique: [
        "Les vrais objectifs se vivent, ils ne se décrètent pas.",
        "Qu'on me juge sur la progression de l'équipe, pas sur un bloc."],
    },
  },
  "apres-objectif": {
    questions: [
      (c) => `Le bloc avance, l'objectif « ${c.blockLabel} » aussi. Vous faites les comptes après chaque match ?`,
      (c) => `Ce résultat change votre lecture de l'objectif du bloc ?`,
      (c) => `La direction vous a félicité / recadré récemment sur la trajectoire du bloc ?`,
      (c) => `Vous sentez le vestiaire libéré ou crispé par cet objectif ?`,
    ],
    labels: {
      confiant: [
        "La trajectoire est la bonne, on ne changera pas de cap.",
        "Le groupe répond présent, l'objectif suivra."],
      lucide: [
        "Chaque match du bloc sera une finale, on le sait.",
        "Rien n'est joué, mais rien n'est perdu non plus."],
      pression: [
        "Je préfère qu'on parle de football plutôt que de tableaux.",
        "Les comptes, on les fera à la fin du bloc, pas avant."],
    },
  },
};
for (const [poolId, extra] of Object.entries(CONF_BANK_EXTRA)) {
  const pool = CONF_BANK[poolId];
  if (!pool) continue;
  pool.questions.push(...extra.questions);
  for (const tpl of pool.choices) {
    if (extra.labels[tpl.id]) tpl.labels.push(...extra.labels[tpl.id]);
  }
}

// Forme récente réelle (derniers matchs joués de la carrière) : sert à
// ancrer les questions dans l'état du moment plutôt que dans du vide.
function conferenceForm(career) {
  const played = (career.matches || [])
    .filter((m) => m && m.played && Number.isFinite(m.scoreFor) && Number.isFinite(m.scoreAgainst))
    .slice(-5);
  const outcomes = played.map((m) => m.scoreFor > m.scoreAgainst ? "V" : m.scoreFor === m.scoreAgainst ? "N" : "D");
  const wins = outcomes.filter((o) => o === "V").length;
  const draws = outcomes.filter((o) => o === "N").length;
  const losses = outcomes.filter((o) => o === "D").length;
  const formTxt = played.length
    ? `${wins} victoire${wins > 1 ? "s" : ""}, ${draws} nul${draws > 1 ? "s" : ""}, ${losses} défaite${losses > 1 ? "s" : ""} sur les ${played.length} derniers matchs`
    : "début de saison, pas encore de série à raconter";
  let streakTxt = "";
  if (outcomes.length >= 2) {
    const last = outcomes[outcomes.length - 1];
    let run = 0;
    for (let i = outcomes.length - 1; i >= 0 && outcomes[i] === last; i--) run++;
    let unbeaten = 0;
    for (let i = outcomes.length - 1; i >= 0 && outcomes[i] !== "D"; i--) unbeaten++;
    let winless = 0;
    for (let i = outcomes.length - 1; i >= 0 && outcomes[i] !== "V"; i--) winless++;
    if (last === "V" && run >= 2) streakTxt = `${run} victoires de suite`;
    else if (last === "D" && run >= 2) streakTxt = `${run} défaites de suite`;
    else if (winless >= 3) streakTxt = `${winless} matchs sans victoire`;
    else if (unbeaten >= 3) streakTxt = `${unbeaten} matchs sans défaite`;
  }
  return { formTxt, streakTxt, formePositive: wins >= 3 || (played.length > 0 && losses === 0 && wins >= 2) };
}

export function buildConference(career, kind, context = {}) {
  const camps = ensureCamps(career);
  const medias = careerMedias(career);
  const round = context.round || 0;
  const rng = rngFor(career, `conf-${kind}-${round}-${context.matchId || ""}-${camps.pressMemory.questions.length}-${camps.conferences.avant + camps.conferences.apres + camps.conferences.skipped}`);
  const questions = [];
  const activeRumors = camps.rumors.filter((r) => !r.revealed);
  // La rumeur interrogée : de préférence une pas encore posée en
  // conférence (cooldown par id de rumeur), pas toujours la première.
  const activeRumor = activeRumors.length
    ? pickFresh(rng, activeRumors, camps.pressMemory.templates, (r) => `rumeur:${r.id}`)
    : null;
  const dir = camps.direction;
  const block = dir.blockObjective;
  const rc = rumorContext(career);
  const form = conferenceForm(career);
  const scoreParts = String(context.score || "").split(/[–-]/).map((x) => parseInt(x, 10));
  const ctx = {
    opp: context.opponent || "l'adversaire",
    venue: context.venue || null,
    lieu: context.venue === "exterieur" ? "chez lui, devant son public" : "chez vous",
    score: context.score || "",
    gf: Number.isFinite(scoreParts[0]) ? scoreParts[0] : 0,
    ga: Number.isFinite(scoreParts[1]) ? scoreParts[1] : 0,
    formTxt: form.formTxt, streakTxt: form.streakTxt, formePositive: form.formePositive,
    blockLabel: block ? block.label : "",
    progTxt: context.blockProgress
      ? `${context.blockProgress.progress}/${context.blockProgress.target}` : "",
    warnings: dir.warnings || 0,
    fanMood: camps.fanMood || 0,
    rumorTitre: activeRumor ? activeRumor.titre : "",
    rumorMedia: activeRumor ? activeRumor.mediaNom : "",
    joueur: rc.joueur, capitaine: rc.capitaine,
    club: career.club.name, coach: career.manager || "l'entraîneur",
  };
  ctx.margin = ctx.gf - ctx.ga;

  const usedMediaIds = new Set();
  const ask = (poolId, theme) => {
    const pool = CONF_BANK[poolId];
    if (!pool) return;
    // Journaliste : jamais le même média deux fois dans la conférence,
    // et cooldown entre conférences (rotation des rédactions).
    const mediaPool = medias.filter((m) => !usedMediaIds.has(m.id));
    const media = mediaPool.length
      ? pickFresh(rng, mediaPool, camps.pressMemory.medias, (m) => m.id) : null;
    if (media) { usedMediaIds.add(media.id); rememberPress(camps, "medias", media.id); }
    const journalist = media ? journalistForMedia(media.id) : null;
    const entries = pool.questions
      .map((entry, i) => ({ entry, i }))
      .filter(({ entry }) => typeof entry === "function" || !entry.when || entry.when(ctx));
    const chosen = pickFresh(rng, entries, camps.pressMemory.questions,
      ({ i }) => `${poolId}:q${i}`);
    rememberPress(camps, "questions", `${poolId}:q${chosen.i}`);
    const qFn = typeof chosen.entry === "function" ? chosen.entry : chosen.entry.q;
    const choices = pool.choices.map((tpl) => {
      const labels = tpl.labels.map((label, i) => ({ label, i }));
      const picked = pickFresh(rng, labels, camps.pressMemory.answers,
        ({ i }) => `${poolId}:${tpl.id}:a${i}`);
      rememberPress(camps, "answers", `${poolId}:${tpl.id}:a${picked.i}`);
      return {
        id: tpl.id, ton: tpl.ton, effets: tpl.effets,
        ...(tpl.rumeur ? { rumeur: tpl.rumeur } : {}),
        ...(tpl.differe ? { differe: tpl.differe } : {}),
        label: typeof picked.label === "function" ? picked.label(ctx) : picked.label,
      };
    });
    questions.push({
      theme,
      poolId,
      rumorId: theme === "rumeur" && activeRumor ? activeRumor.id : null,
      mediaId: media ? media.id : null,
      mediaNom: media ? media.nom : "Presse locale",
      journaliste: journalist ? journalist.nom : "Un journaliste",
      styleId: journalist ? journalist.style.id : "serieux",
      question: qFn(ctx),
      choices,
    });
    if (theme === "rumeur" && activeRumor) {
      rememberPress(camps, "templates", `rumeur:${activeRumor.id}`);
    }
    rememberPress(camps, "templates", `theme:${poolId}`);
  };

  // Deuxième question : la rumeur chaude passe toujours (c'est
  // l'actualité), sinon rotation fraîche entre objectif du bloc,
  // forme, joueur et fans — plus le même enchaînement à chaque match.
  const secondPool = (prefix) => {
    if (activeRumor) return [`${prefix}-rumeur`, "rumeur"];
    const candidates = [
      // Objectif en double entrée : il revient plus souvent que les
      // autres thèmes (c'est le cap de la direction), sans monopoliser.
      ...(block ? [[`${prefix}-objectif`, "objectif"], [`${prefix}-objectif`, "objectif"]] : []),
      [`${prefix}-forme`, "forme"],
      [`${prefix}-joueur`, "joueur"],
      [`${prefix}-fans`, "fans"],
    ];
    return pickFresh(rng, candidates, camps.pressMemory.templates, ([id]) => `theme:${id}`);
  };

  if (kind === "avant") {
    ask("avant-adversaire", "adversaire");
    const [poolId, theme] = secondPool("avant");
    ask(poolId, theme);
  } else {
    const outcome = context.outcome || "N";
    ask(`apres-${["V", "N", "D"].includes(outcome) ? outcome : "N"}`, "resultat");
    const [poolId, theme] = secondPool("apres");
    ask(poolId, theme);
  }

  return {
    kind, round, matchId: context.matchId || null,
    opponent: context.opponent || null,
    questions: questions.slice(0, 2),
  };
}

// Flux séquentiel d'une conférence (demande Dawells 2026-12-23 :
// « les questions viennent l'une après l'autre, pas juste une
// liste »). Logique d'état pure, aucun DOM : l'écran affiche une
// seule question, la réponse (ou le passage) la verrouille et fait
// arriver la suivante. Les effets restent appliqués en UNE fois à
// la fin par applyConferenceAnswers, exactement comme avant : mêmes
// questions tirées, mêmes effets, skip sans punition, anti-rejeu
// inchangé. Une réponse verrouillée ne se rejoue ni ne se modifie.
export function conferenceFlowKey(kind, matchId) {
  return matchId ? `${kind}:${matchId}` : null;
}

export function createConferenceFlow(conference) {
  const total = conference && Array.isArray(conference.questions)
    ? conference.questions.length : 0;
  return {
    conference: conference || null,
    key: conference ? conferenceFlowKey(conference.kind, conference.matchId) : null,
    total,
    index: 0, // prochaine question à poser
    answers: [], // une entrée par question résolue : réponse ou null (passée)
    done: total === 0,
    submitted: false, // effets déjà appliqués : plus rien ne passe
  };
}

// Question courante + progression affichable, ou null si terminé.
export function conferenceFlowCurrent(flow) {
  if (!flow || flow.done || flow.index >= flow.total) return null;
  return {
    index: flow.index,
    total: flow.total,
    question: flow.conference.questions[flow.index],
    label: `Question ${flow.index + 1}/${flow.total}`,
    progress: flow.total ? (flow.index + 1) / flow.total : 1,
  };
}

function normalizeConferenceAnswer(question, answer) {
  if (!question || !answer || typeof answer !== "object") return null;
  // Texte libre prioritaire sur le choix, comme l'ancien envoi groupé.
  const free = answer.freeText && String(answer.freeText).trim()
    ? String(answer.freeText).trim() : null;
  if (free) return { freeText: free };
  if (answer.choiceId
      && question.choices.some((c) => c.id === answer.choiceId)) {
    return { choiceId: answer.choiceId };
  }
  return null;
}

function advanceConferenceFlow(flow, entry) {
  flow.answers.push(entry);
  flow.index += 1;
  flow.done = flow.index >= flow.total;
  return { ok: true, done: flow.done, index: flow.index };
}

// Répond à la question courante et la verrouille. Double-clic,
// réponse à une question déjà passée ou choix inconnu : refusés
// sans avancer, donc sans effet possible en double.
export function answerConferenceFlow(flow, answer) {
  const current = conferenceFlowCurrent(flow);
  if (!current || flow.submitted) return { ok: false, reason: "done" };
  const normalized = normalizeConferenceAnswer(current.question, answer);
  if (!normalized) return { ok: false, reason: "invalid" };
  return advanceConferenceFlow(flow, normalized);
}

// Passe la question courante, sans punition, et enchaîne.
export function skipConferenceFlowQuestion(flow) {
  if (!conferenceFlowCurrent(flow) || flow.submitted) {
    return { ok: false, reason: "done" };
  }
  return advanceConferenceFlow(flow, null);
}

// Passe toutes les questions restantes (ancien « Passer la
// conférence » en un tap, conservé).
export function skipConferenceFlowRemaining(flow) {
  let last = { ok: false, reason: "done" };
  while (conferenceFlowCurrent(flow) && !flow.submitted) {
    last = skipConferenceFlowQuestion(flow);
  }
  return last;
}

// Réponses à donner à applyConferenceAnswers : tableau aligné sur
// les questions (null = passée), ou [] si tout a été passé — c'est
// le signal « conférence passée sans punition » historique.
export function conferenceFlowAnswers(flow) {
  if (!flow || !flow.answers.some(Boolean)) return [];
  return flow.answers.slice();
}

export function conferenceFlowSummary(flow) {
  const answered = flow ? flow.answers.filter(Boolean).length : 0;
  const resolved = flow ? flow.answers.length : 0;
  return {
    total: flow ? flow.total : 0,
    answered,
    skipped: resolved - answered,
    remaining: flow ? Math.max(0, flow.total - flow.index) : 0,
    done: Boolean(flow && flow.done),
  };
}

// Verrou d'envoi : un seul appel gagne, les suivants (double-clic,
// réouverture) sont refusés avant même applyConferenceAnswers.
export function markConferenceFlowSubmitted(flow) {
  if (!flow || flow.submitted || !flow.done) return false;
  flow.submitted = true;
  return true;
}

// Reprise après fermeture au milieu : reconstruit le flux depuis un
// instantané { answers, submitted }. Chaque réponse est revalidée
// contre sa question ; à la première entrée invalide on tronque là,
// la reprise repart donc toujours sur une question non répondue.
export function restoreConferenceFlow(conference, snapshot) {
  const flow = createConferenceFlow(conference);
  const saved = snapshot && Array.isArray(snapshot.answers)
    ? snapshot.answers : [];
  for (let i = 0; i < Math.min(saved.length, flow.total); i++) {
    if (saved[i] === null) { advanceConferenceFlow(flow, null); continue; }
    const normalized = normalizeConferenceAnswer(
      flow.conference.questions[i], saved[i]);
    if (!normalized) break;
    advanceConferenceFlow(flow, normalized);
  }
  if (snapshot && snapshot.submitted && flow.done) flow.submitted = true;
  return flow;
}

// Applique les réponses du coach. Réponse libre : ton détecté
// simplement (mots-clés), effets doux — le coach écrit ce qu'il
// veut, on ne joue jamais à sa place. Skip = aucune punition.
export function applyConferenceAnswers(career, conference, answers, round) {
  const camps = ensureCamps(career);
  const messages = [];
  const confKey = conference && conference.matchId
    ? `${conference.kind}:${conference.matchId}` : null;
  // Anti-rejeu : rouvrir la feuille du même match (ou double-cliquer
  // Envoyer) ne doit ni recompter la conférence ni refarmer ses
  // effets, rancunes et conséquences différées.
  if (confKey && camps.conferences.answered.includes(confKey)) {
    return { messages: ["🎙️ Conférence déjà tenue pour ce match : les journalistes ont déjà leurs réponses."],
      skipped: false, already: true };
  }
  if (!answers || !answers.length) {
    if (!confKey || !camps.conferences.skippedMatchIds.includes(confKey)) {
      camps.conferences.skipped += 1;
      if (confKey) {
        camps.conferences.skippedMatchIds.unshift(confKey);
        camps.conferences.skippedMatchIds.length =
          Math.min(60, camps.conferences.skippedMatchIds.length);
      }
    }
    return { messages: ["🎙️ Conférence passée : aucune conséquence, tu enchaînes."], skipped: true };
  }
  // Réponses valides seulement : un choiceId inconnu (feuille périmée)
  // sans texte libre ne doit ni rapporter d'effets « par défaut » ni
  // publier une citation vide dans le fil.
  const valid = conference.questions.map((q, i) => {
    const answer = answers[i];
    if (!answer) return null;
    const choice = answer.choiceId
      ? q.choices.find((c) => c.id === answer.choiceId) : null;
    const rawLibre = answer.freeText && String(answer.freeText).trim()
      ? String(answer.freeText).trim() : null;
    if (!choice && !rawLibre) return null;
    const libre = rawLibre
      ? rawLibre.slice(0, 240) + (rawLibre.length > 240 ? "…" : "") : null;
    return { q, choice, libre };
  }).filter(Boolean);
  if (!valid.length) {
    return { messages: ["🎙️ Aucune réponse retenue : la conférence reste à faire, sans punition."],
      skipped: true, invalid: true };
  }
  if (conference.kind === "avant") {
    camps.conferences.avant += 1;
    camps.conferences.lastAvantMatchId = conference.matchId;
  } else {
    camps.conferences.apres += 1;
    camps.conferences.lastApresMatchId = conference.matchId;
  }
  if (confKey) {
    camps.conferences.answered.unshift(confKey);
    camps.conferences.answered.length =
      Math.min(60, camps.conferences.answered.length);
  }

  let fansDelta = 0, directionDelta = 0, vestiaireDelta = 0, presseDelta = 0;
  for (const { q, choice, libre } of valid) {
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

    // Réaction à une rumeur : notée sur LA rumeur posée en question
    // (pas la première venue si une autre est née entre-temps), la
    // vérité sortira plus tard et jugera la parole du coach. Si elle
    // est déjà révélée, la parole n'est plus un pronostic : pas de
    // jugement différé.
    if (choice && choice.rumeur) {
      const rumor = q.rumorId
        ? camps.rumors.find((r) => r.id === q.rumorId)
        : camps.rumors.find((r) => !r.revealed);
      if (rumor && !rumor.revealed) {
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
  }

  applyCampDeltas(career, { fansDelta, directionDelta, vestiaireDelta, presseDelta });
  // Messages de réaction variés (cooldown) : plus la même phrase à
  // chaque conférence.
  const rngMsg = rngFor(career, `conf-msg-${conference.kind}-${round}-${conference.matchId || ""}`);
  const react = (key, variants) => {
    const picked = pickFresh(rngMsg, variants.map((texte, i) => ({ texte, i })),
      camps.pressMemory.templates, ({ i }) => `msg:${key}:${i}`);
    rememberPress(camps, "templates", `msg:${key}:${picked.i}`);
    messages.push(picked.texte);
  };
  if (fansDelta >= 4) react("fans-plus", [
    "📣 Les fans adorent tes déclarations : les réseaux s'enflamment pour toi.",
    "📣 Tes mots ont fait mouche : les supporters reprennent tes phrases en boucle.",
    "📣 Ambiance de feu sur les réseaux, les fans sont derrière toi à fond."]);
  if (fansDelta <= -2) react("fans-moins", [
    "📣 Les fans trouvent tes réponses fades : les réseaux grognent.",
    "📣 Réponses jugées trop molles par les supporters, ça râle en ligne.",
    "📣 Les réseaux attendaient plus de caractère, ils le font savoir."]);
  if (directionDelta >= 4) react("dir-plus", [
    "🏛️ La direction apprécie ta communication : confiance en hausse.",
    "🏛️ En haut lieu, on a aimé ta sortie : image du club soignée.",
    "🏛️ Le bureau valide ta ligne : confiance en progression."]);
  if (directionDelta <= -4) react("dir-moins", [
    "🏛️ La direction n'a pas aimé tes sorties : confiance en baisse.",
    "🏛️ Le bureau a grimacé devant tes déclarations : confiance entamée.",
    "🏛️ Ta communication a agacé la direction, on te le fera savoir."]);
  if (vestiaireDelta >= 4) react("vest-plus", [
    "🗳️ Le vestiaire se sent protégé par son coach : moral en hausse.",
    "🗳️ Tes joueurs ont apprécié d'être couverts : groupe soudé.",
    "🗳️ Le vestiaire te rendra ça sur le terrain, moral au beau fixe."]);
  if (vestiaireDelta <= -4) react("vest-moins", [
    "🗳️ Le vestiaire a mal pris tes déclarations : jalousies en hausse.",
    "🗳️ Tes mots ont piqué le vestiaire : ambiance à surveiller.",
    "🗳️ Quelques joueurs n'ont pas digéré la sortie publique."]);
  if (!messages.length) react("neutre", [
    "🎙️ Conférence terminée, les journalistes repartent avec leurs citations.",
    "🎙️ Fin de conférence : pas de vague, le groupe reste concentré.",
    "🎙️ Les micros se rangent, place au terrain."]);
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
  // Reportée par le coach : elle ne réapparaît pas dans la même
  // journée (avant, « Reporter » la faisait disparaître sans trace,
  // puis elle pouvait ressurgir immédiatement au prochain appel).
  if (camps.decisionPostponedRound != null && round <= camps.decisionPostponedRound) {
    return null;
  }
  const activeRumor = camps.rumors.find((r) => !r.revealed);
  const pressure = (camps.fanMood < -25 ? 1 : 0) +
    (activeRumor && mediaCredibility(camps, activeRumor.mediaId) >= 65 ? 1 : 0) +
    (camps.direction.warnings >= 1 ? 1 : 0);
  if (pressure < 2) return null;
  // Formulations variées avec cooldown (effets inchangés).
  const rng = rngFor(career, `decision-${round}-${camps.pressMemory.templates.length}`);
  const variant = (key, variants) => {
    const picked = pickFresh(rng, variants.map((texte, i) => ({ texte, i })),
      camps.pressMemory.templates, ({ i }) => `decision:${key}:${i}`);
    rememberPress(camps, "templates", `decision:${key}:${picked.i}`);
    return picked.texte;
  };
  const decision = {
    id: `d${career.season}-${round}`,
    round, season: career.season,
    titre: variant("titre", [
      "⚖️ Les camps s'agitent, coach",
      "⚖️ Pression autour du club, coach",
      "⚖️ Presse, fans, direction : tout le monde attend ta ligne"]),
    texte: activeRumor
      ? variant("texte-rumeur", [
        `La rumeur « ${activeRumor.titre} » (${activeRumor.mediaNom}) agite les réseaux, et la direction commence à s'inquiéter de l'image du club. À toi de trancher la ligne à tenir.`,
        `« ${activeRumor.titre} » (${activeRumor.mediaNom}) tourne en boucle, les fans s'échauffent et le bureau veut une ligne claire. Tu tranches comment ?`,
        `Entre la rumeur « ${activeRumor.titre} », des réseaux en ébullition et une direction nerveuse, il faut une réponse du coach. Laquelle ?`])
      : variant("texte", [
        "Les réseaux grondent et la direction s'inquiète de l'image du club. À toi de trancher la ligne à tenir.",
        "Fans en colère, bureau inquiet : le club a besoin d'entendre son entraîneur. Tu dis quoi ?",
        "La pression monte de tous les côtés. Une ligne claire, coach, et vite."]),
    choices: [
      { id: "rassurer", label: variant("rassurer", [
          "Rassurer tout le monde : message clair aux fans et à la direction.",
          "Prendre la parole calmement et rassurer fans, direction et vestiaire.",
          "Message d'apaisement public : le club est uni, la trajectoire est claire."]),
        effets: { fans: 4, direction: 4, vestiaire: 1, presse: 1 } },
      { id: "fermer", label: variant("fermer", [
          "Fermer les écoutilles : on ne parle que football.",
          "Silence radio : le groupe se concentre sur le terrain, rien d'autre.",
          "Refuser le bruit extérieur et protéger le vestiaire du tumulte."]),
        effets: { fans: -2, direction: 1, vestiaire: 3, presse: -2 } },
      { id: "contre-attaquer", label: variant("contre", [
          "Contre-attaquer : dénoncer les ragots et souder le groupe contre l'extérieur.",
          "Passer à l'offensive : dénoncer la campagne et souder le vestiaire.",
          "Répondre fort, publiquement, et transformer la pression en carburant."]),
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
  const freeText = answer && answer.freeText && String(answer.freeText).trim()
    ? String(answer.freeText).trim() : null;
  if (!answer || (!answer.choiceId && !freeText)) {
    camps.pendingDecision = null;
    camps.decisionPostponedRound = round;
    return { messages: ["⚖️ Décision reportée : les camps continuent de s'agiter en arrière-plan, elle reviendra à la prochaine journée."],
      postponed: true };
  }
  const choice = answer.choiceId
    ? decision.choices.find((c) => c.id === answer.choiceId) : null;
  // Choix inconnu sans réponse libre (feuille périmée, double envoi) :
  // on ne consomme pas la décision et on n'applique pas d'effets
  // « par défaut » — avant, le message affichait même « undefined ».
  if (!choice && !freeText) {
    return { messages: ["⚖️ Ce choix n'existe plus : la décision reste à prendre."],
      invalid: true };
  }
  camps.pendingDecision = null;
  camps.decisionPostponedRound = null;
  const effets = applyCoachStyleToCampEffects(career, choice ? choice.effets : freeTextEffects(freeText));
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
  const shown = choice ? choice.label
    : freeText.slice(0, 160) + (freeText.length > 160 ? "…" : "");
  const messages = [`⚖️ Ta ligne est tenue : « ${shown} » Les camps ont entendu.`];
  pushFeed(camps, {
    kind: "decision", round, season: career.season,
    mediaId: null, mediaNom: "Le club", journaliste: career.manager,
    titre: decision.titre,
    texte: `Le coach tranche : « ${shown} »`,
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
