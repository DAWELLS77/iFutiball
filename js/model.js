// iFutiball — modèle de données et logique pure (aucun DOM, testable en Node).
// Étape 1 : carrière, calendrier personnel, résultats, statistiques simples.
// Les étapes suivantes (joueurs, effectif, moteur de match) s'ajouteront ici
// sans casser les sauvegardes : schemaVersion + migrations.

import { defaultMercato, defaultMercatoReel, sanitizeMercatoReel, formatEUR, defaultVestiaire, defaultOwners, defaultCamps, ensureCamps, STYLE_TERRAIN_IDS, STYLE_HORS_IDS, SUB_TACTIC_IDS, SUB_PHILOSOPHY_IDS, normalizeStyleId } from "./defaults.js";
import { findCoach, coachProfile, coachFromProfile } from "./data-coaches.js";

export const SCHEMA_VERSION = 6;

// Étape 3 : parcours de l'entraîneur (choisi à la création de carrière).
// Le génie absolu reçoit les missions les plus dures, l'ancien du staff
// les plus douces : c'est le facteur d'exigence de la direction.
export const PATH_IDS = ["legende", "pro", "staff", "genie"];
export const PATH_MISSION_FACTOR = { legende: 1.15, pro: 1, staff: 0.8, genie: 1.35 };
const DIFFICULTY_FACTOR = { Amateur: 0.8, Pro: 1, "Légende": 1.2 };

// Étape 8 : scénarios de départ de carrière (Dawells). Ils modifient
// concrètement budget, missions, confiance/fans de départ et événements.
export const SCENARIOS = [
  { id: "normal", icon: "🟢", nom: "Parcours normal",
    desc: "Un job normal : tu étais disponible, le club cherchait un entraîneur. Budget, missions et confiance standards.",
    budgetFactor: 1, missionFactor: 1, fans: 55, confidenceDelta: 0 },
  { id: "perilleux", icon: "🟠", nom: "Parcours périlleux",
    desc: "Le club est dans la merde : budget réduit de plus de moitié, vestiaire en crise, confiance basse. Missions de survie, plus douces mais pression partout.",
    budgetFactor: 0.45, missionFactor: 0.75, fans: 42, confidenceDelta: -12 },
  { id: "mort", icon: "💀", nom: "Parcours de la mort",
    desc: "Le club est détruit, il va déposer le bilan : budget 0, tous les joueurs quittent le club. Tu reconstruis avec des volontaires, des vétérans, les jeunes du centre, des anciens prêtés 10 matchs et ta collection en GP. Salaire gratuit et promesses, les fans aident par la billetterie si les résultats montent.",
    budgetFactor: 0, missionFactor: 0.6, fans: 35, confidenceDelta: -25 },
  { id: "argent", icon: "💰", nom: "L'argent va gagner",
    desc: "Ton club vient d'être racheté par des propriétaires richissimes. Budget énorme, refonte complète possible, mais tu es dominé par la direction : objectifs absurdes, rêves fous, et une jauge de patience qui descend vite. Quelques mauvais résultats et c'est le licenciement.",
    budgetFactor: 3.2, missionFactor: 1.45, fans: 62, confidenceDelta: 0 },
  { id: "defi", icon: "🏆", nom: "Parcours défi",
    desc: "Le club rêve d'un trophée précis. Budget adapté au rêve, fans en feu, mais la direction ne pardonnera pas un rêve éteint.",
    budgetFactor: 1.35, missionFactor: 1.2, fans: 65, confidenceDelta: 5 },
];
export const TROPHY_TARGETS = [
  { id: "championnat", label: "🏆 Championnat" },
  { id: "coupe", label: "🥇 Coupe nationale" },
  { id: "ldc", label: "⭐ Ligue des Champions" },
  { id: "europa", label: "🟠 Europa League" },
  { id: "conference", label: "🟢 Conférence League" },
];
export function findScenario(id) {
  return SCENARIOS.find((x) => x.id === id) || SCENARIOS[0];
}

// Missions de saison données par la direction. Horizon : 20 matchs joués.
export const MISSION_HORIZON = 20;
const MISSION_TEMPLATES = [
  { type: "wins", icon: "🏆", label: (t) => `Gagner ${t} matchs`, base: 8 },
  { type: "points", icon: "📈", label: (t) => `Prendre ${t} points`, base: 25 },
  { type: "goals", icon: "⚽", label: (t) => `Marquer ${t} buts`, base: 20 },
  { type: "winStreak", icon: "🔥", label: (t) => `Enchaîner ${t} victoires de suite`, base: 3 },
  { type: "cleanSheets", icon: "🧱", label: (t) => `Garder ${t} fois ta cage inviolée`, base: 5 },
  { type: "unbeatenStreak", icon: "🛡️", label: (t) => `Rester ${t} matchs sans perdre`, base: 5 },
];

export function generateMissions(pathId, difficulty, season, scenarioId = "normal", trophyTarget = null) {
  const scenario = findScenario(scenarioId);
  const factor = (PATH_MISSION_FACTOR[pathId] || 1) *
    (DIFFICULTY_FACTOR[difficulty] || 1) * scenario.missionFactor;
  const missions = MISSION_TEMPLATES.map((tpl) => ({
    id: `s${season || 1}-${tpl.type}`,
    type: tpl.type,
    icon: tpl.icon,
    target: Math.max(2, Math.round(tpl.base * factor)),
    season: season || 1,
  }));
  if (scenario.id === "defi") {
    missions.push({
      id: `s${season || 1}-trophy`, type: "trophy", icon: "🏆",
      target: 1, season: season || 1,
      trophyTarget: trophyTarget || "championnat",
    });
  }
  return missions;
}

export function missionLabel(mission) {
  if (mission.type === "trophy") {
    const t = TROPHY_TARGETS.find((x) => x.id === mission.trophyTarget);
    return `Remporter ${t ? t.label.replace(/^\S+\s/, "").toLowerCase() : "le trophée rêvé"} (défi du club)`;
  }
  const tpl = MISSION_TEMPLATES.find((t) => t.type === mission.type);
  return tpl ? tpl.label(mission.target) : mission.type;
}

export const DIFFICULTIES = ["Amateur", "Pro", "Légende"];

export const CLUB_COLORS = [
  "#0066ff", // bleu électrique eFootball
  "#00c2ff", // cyan
  "#e1062c", // rouge
  "#ffb300", // or
  "#00b36b", // vert
  "#7c3aed", // violet
  "#ff6a00", // orange
  "#111827", // noir
];

export const CLUB_SUGGESTIONS = [
  "Real Madrid",
  "Manchester United",
  "FC Barcelone",
  "Paris Saint-Germain",
  "Inter Milan",
  "Arsenal",
  "Liverpool",
  "Bayern Munich",
];

function uid() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return "id-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
}

export function initialsFromName(name) {
  const generic = new Set(["FC", "CF", "SC", "CA", "CD", "GD", "RC", "AS", "AC", "SL", "CR", "SE", "EC", "SK", "JK", "FK", "AFC", "1."]);
  const words = String(name || "")
    .trim()
    .split(/\s+/)
    .filter((w) => w && !generic.has(w.toUpperCase()));
  if (!words.length) return "FC";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

// Joueurs volontaires (Dawells, 2026-12-22) : construction d'équipe
// pour le parcours de la mort (volontaires seulement) et la route
// périlleuse (équipe authentique OU équipe avec joueurs volontaires).
// L'état garde les demandes déjà faites : un refus est définitif en
// volontaire pour cette carrière, le joueur ne reste accessible que
// sur le marché des transferts.
export function defaultTeamConstruction(scenarioId, input = null) {
  const scenario = findScenario(scenarioId).id;
  const raw = input && typeof input === "object" ? input : {};
  const mode = scenario === "mort" ? "volontaires"
    : scenario === "perilleux" && raw.mode === "volontaires" ? "volontaires"
    : "authentique";
  const cleanKeys = (value) => Array.isArray(value)
    ? [...new Set(value.filter((k) => typeof k === "string" && k))].slice(0, 400)
    : [];
  return {
    mode,
    scenarioId: scenario,
    askedKeys: cleanKeys(raw.askedKeys),
    acceptedKeys: cleanKeys(raw.acceptedKeys),
    refused: Array.isArray(raw.refused)
      ? raw.refused.filter((r) => r && typeof r.key === "string")
          .map((r) => ({ key: r.key,
            name: typeof r.name === "string" ? r.name : "",
            reasons: Array.isArray(r.reasons)
              ? r.reasons.filter((x) => typeof x === "string").slice(0, 8) : [],
            season: Number.isInteger(r.season) ? r.season : 1 }))
          .slice(0, 400)
      : [],
    departedVolunteers: Array.isArray(raw.departedVolunteers)
      ? raw.departedVolunteers.filter((r) => r && typeof r.key === "string")
          .map((r) => ({ key: r.key,
            name: typeof r.name === "string" ? r.name : "",
            season: Number.isInteger(r.season) ? r.season : 1,
            reason: typeof r.reason === "string" ? r.reason : "" }))
          .slice(0, 100)
      : [],
  };
}

export function createCareer({ manager, clubName, color, difficulty, seasonStartYear, leagueId, clubId, pathId, coachId, formation, playstyle, scenarioId, trophyTarget, coachStyle, contract, ownerType, managerProfile, teamConstruction, initialSquad }) {
  const now = new Date().toISOString();
  // Manager réel incarné (Dawells, 2026-12-22) : si un manager de la
  // base est choisi, la carrière porte SON nom, sa formation et son
  // style du jeu sont verrouillés, et ses styles terrain/hors terrain
  // de base priment. Le joueur ajoute seulement sa sous-tactique et
  // sa sous-philosophie. Sans coachId, anciennes carrières libres et
  // tests continuent de fonctionner.
  // Manager de la base OU manager personnalisé verrouillé : dans le
  // second cas, l'instantané fourni à la création fait foi (nom,
  // formation, styles, philosophie, portrait), même si le manager a
  // ensuite été retiré de la bibliothèque.
  const snapshotCoach = managerProfile && managerProfile.coachId === coachId
    ? coachFromProfile(managerProfile) : null;
  const coach = findCoach(coachId) || snapshotCoach;
  const profile = coach
    ? { ...coachProfile(coach), ...(managerProfile && typeof managerProfile === "object" ? managerProfile : {}),
        coachId: coach.id, nom: coach.nom,
        custom: Boolean(coach.custom), locked: Boolean(coach.custom),
        portrait: coach.custom ? (coach.portrait || null) : null }
    : null;
  const baseTerrain = profile ? profile.baseTerrain : (coachStyle && coachStyle.terrain);
  const baseHors = profile ? profile.baseHorsTerrain : (coachStyle && coachStyle.horsTerrain);
  const construction = defaultTeamConstruction(scenarioId, teamConstruction);
  const volunteerSquad = construction.mode === "volontaires" &&
      Array.isArray(initialSquad)
    ? initialSquad.filter((p) => p && typeof p.name === "string" &&
        Number.isInteger(p.pos)).slice(0, 23)
        .map((p) => JSON.parse(JSON.stringify(p)))
    : [];
  if (volunteerSquad.length) {
    construction.acceptedKeys = [...new Set([
      ...construction.acceptedKeys,
      ...volunteerSquad.map((p) => p.key).filter(Boolean)])];
    construction.askedKeys = [...new Set([
      ...construction.askedKeys, ...construction.acceptedKeys,
      ...construction.refused.map((r) => r.key)])];
  }
  return {
    schemaVersion: SCHEMA_VERSION,
    id: uid(),
    createdAt: now,
    updatedAt: now,
    manager: coach ? coach.nom : (String(manager || "").trim() || "Manager"),
    club: {
      name: String(clubName || "").trim() || "Mon Club",
      initials: initialsFromName(clubName),
      color: HEX_COLOR.test(color || "") ? color : CLUB_COLORS[0],
      // Étape 2 : club choisi dans la base eFootball (optionnel).
      // null = club libre / carrière étape 1, qui continue de fonctionner.
      leagueId: typeof leagueId === "string" && leagueId ? leagueId : null,
      clubId: typeof clubId === "string" && clubId ? clubId : null,
    },
    difficulty: DIFFICULTIES.includes(difficulty) ? difficulty : "Pro",
    seasonStartYear: Number.isInteger(seasonStartYear) ? seasonStartYear : 2026,
    season: 1,
    // Étape 3 : parcours + entraîneur eFootball (optionnels ; null =
    // manager libre, comportement des étapes 1-2). Formation et style
    // sont ceux de l'entraîneur choisi, verrouillés.
    // Parcours choisi par le joueur APRÈS le manager, indépendant de
    // sa réputation et de son vrai parcours.
    pathId: PATH_IDS.includes(pathId) ? pathId : null,
    coachId: coach ? coach.id : null,
    formation: coach ? coach.formation
      : (typeof formation === "string" && formation ? formation : null),
    playstyle: coach ? (coach.styles[0] || null)
      : (typeof playstyle === "string" && playstyle ? playstyle : null),
    // Instantané d'identité du manager incarné (réputation,
    // philosophie, club actuel indiqué dans la base, styles de base).
    managerProfile: profile,
    // Étape 8 : scénario de départ (normal / périlleux / mort / défi).
    scenarioId: findScenario(scenarioId).id,
    trophyTarget: TROPHY_TARGETS.some((t) => t.id === trophyTarget)
      ? trophyTarget : "championnat",
    // Missions de la direction pour la saison en cours.
    missions: generateMissions(pathId, difficulty, 1, scenarioId, trophyTarget),
    // Palmarès personnel (Dawells, 2026-12-22) : missions accomplies
    // archivées avant chaque renouvellement, et clubs dirigés avec
    // leurs saisons. Avant, les missions remplacées étaient perdues.
    missionsHistory: [],
    clubHistory: [{ clubId: typeof clubId === "string" && clubId ? clubId : null,
      clubName: String(clubName || "").trim() || "Mon Club",
      leagueId: typeof leagueId === "string" && leagueId ? leagueId : null,
      fromSeason: 1, toSeason: null }],
    matches: [],
    // Étape 7 : effectif de la carrière (initialisé depuis la base
    // joueurs si club européen, sinon construit au mercato / collection)
    // et état mercato (budget en euros, fans, cibles, transferts).
    // Joueurs volontaires : l'effectif de départ est celui construit
    // à la création, sans prix de transfert.
    squad: volunteerSquad,
    teamConstruction: construction,
    mercato: { ...defaultMercato(),
      fans: findScenario(scenarioId).fans,
      confidenceDelta: findScenario(scenarioId).confidenceDelta },
    // Mise à jour mercato réel : overlay de transferts confirmés,
    // applicable même à une carrière déjà créée, club du joueur protégé.
    mercatoReel: defaultMercatoReel(),
    // Étape 8 : monde vivant (initialisé par app.js avec les ligues).
    world: null,
    // Étape 10 : style d'entraîneur (effets réels), contrat négocié,
    // vestiaire (préféré, capitaine, tireurs, jalousie, dossards, vrai 23),
    // propriétaires (parcours « L'argent va gagner »), reconstruction mort.
    coachStyle: {
      terrain: normalizeStyleId(STYLE_TERRAIN_IDS, baseTerrain),
      horsTerrain: normalizeStyleId(STYLE_HORS_IDS, baseHors),
      // Couche personnelle du joueur, par-dessus la base du manager.
      subTactic: normalizeStyleId(SUB_TACTIC_IDS, coachStyle && coachStyle.subTactic),
      subPhilosophy: normalizeStyleId(SUB_PHILOSOPHY_IDS, coachStyle && coachStyle.subPhilosophy),
    },
    contract: contract && typeof contract === "object" ? { ...contract } : null,
    vestiaire: defaultVestiaire(),
    owners: defaultOwners(findScenario(scenarioId).id, ownerType),
    mort: findScenario(scenarioId).id === "mort"
      ? { active: true, departed: [], loansUsed: 0, gateTotalEUR: 0, promises: [] }
      : null,
    fired: false,
    // Étape 11 : les camps vivants (presse, direction, fans).
    camps: defaultCamps(),
    // Étape 12 : amicaux de pré-saison simulés (générés une fois par
    // saison par calendrier.js, avant la journée 1).
    preseason: null,
    // Étape 12 : historique de la grande cérémonie annuelle
    // (Ballon d'Or et récompenses), conservé entre les saisons.
    annualAwards: [],
  };
}

export function seasonLabel(career) {
  const start = career.seasonStartYear + (career.season - 1);
  return `${start}-${start + 1}`;
}

export function createMatch({ opponent, venue, date, matchday, competition, opponentLeagueId, opponentClubId, season, kind, generated }) {
  return {
    id: uid(),
    opponent: String(opponent || "").trim(),
    opponentLeagueId: typeof opponentLeagueId === "string" && opponentLeagueId ? opponentLeagueId : null,
    opponentClubId: typeof opponentClubId === "string" && opponentClubId ? opponentClubId : null,
    venue: venue === "exterieur" ? "exterieur" : "domicile",
    date: String(date || "").trim(),
    matchday: String(matchday || "").trim(),
    competition: String(competition || "").trim(),
    // Étape 12 : saison du match et origine (généré en un tap depuis
    // son championnat, ou saisi à la main) pour un calendrier propre.
    season: Number.isInteger(season) && season > 0 ? season : null,
    kind: typeof kind === "string" && kind ? kind : null,
    generated: Boolean(generated),
    played: false,
    scoreFor: null,
    scoreAgainst: null,
    scorers: "",
    // Étape 10 : buteurs adverses saisis par Dawells (le joueur qui
    // marque contre nous voit son compteur de buteur actualisé tout de suite).
    opponentScorers: "",
    // Passeurs réels saisis (2026-12-23), jamais inventés.
    assists: "",
    opponentAssists: "",
    // Étape 8 : résultat déjà intégré au monde vivant (anti double comptage).
    worldApplied: false,
    worldSeason: null,
    worldRound: null,
    worldScoreFor: null,
    worldScoreAgainst: null,
    worldOpponentClubId: null,
    worldVenue: null,
  };
}

export function matchOutcome(match) {
  if (!match.played || match.scoreFor == null || match.scoreAgainst == null) return null;
  if (match.scoreFor > match.scoreAgainst) return "V";
  if (match.scoreFor < match.scoreAgainst) return "D";
  return "N";
}

// Tri du calendrier : les matchs à venir d'abord (par date si connue),
// puis les matchs joués du plus récent au plus ancien.
export function sortMatches(matches) {
  const upcoming = matches.filter((m) => !m.played);
  const played = matches.filter((m) => m.played);
  const byDate = (a, b) => String(a.date || "9999").localeCompare(String(b.date || "9999"));
  upcoming.sort(byDate);
  played.sort((a, b) => byDate(b, a));
  return { upcoming, played };
}

export function nextMatch(career) {
  return sortMatches(career.matches).upcoming[0] || null;
}

export function computeStats(career) {
  const played = career.matches.filter((m) => m.played);
  const stats = {
    played: played.length,
    wins: 0,
    draws: 0,
    losses: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    goalDiff: 0,
    points: 0,
    streak: null, // { type: "V"|"N"|"D", count }
    form: [], // 5 derniers résultats, du plus ancien au plus récent
  };
  // Ordre chronologique : par date ; sans date, après les datés,
  // dans l'ordre d'ajout (tri stable).
  const chrono = [...played].sort((a, b) =>
    String(a.date || "9999").localeCompare(String(b.date || "9999"))
  );
  for (const m of chrono) {
    const outcome = matchOutcome(m);
    stats.goalsFor += m.scoreFor || 0;
    stats.goalsAgainst += m.scoreAgainst || 0;
    if (outcome === "V") { stats.wins++; stats.points += 3; }
    if (outcome === "N") { stats.draws++; stats.points += 1; }
    if (outcome === "D") { stats.losses++; }
  }
  stats.goalDiff = stats.goalsFor - stats.goalsAgainst;
  stats.form = chrono.slice(-5).map(matchOutcome);
  if (chrono.length) {
    const last = matchOutcome(chrono[chrono.length - 1]);
    let count = 0;
    for (let i = chrono.length - 1; i >= 0; i--) {
      if (matchOutcome(chrono[i]) === last) count++;
      else break;
    }
    stats.streak = { type: last, count };
  }
  return stats;
}

// Progression des missions, calculée depuis les résultats saisis.
// État : "accomplie" si l'objectif est atteint, "echouee" si l'horizon
// de 20 matchs joués est dépassé sans l'atteindre, sinon "en-cours".
// La confiance de la direction part de 50 % : +12 par mission accomplie,
// -10 par mission échouée, bornée entre 0 et 100.
export function evaluateMissions(career) {
  // Étape 9 : les missions se jugent sur la saison en cours, pas sur
  // toute la carrière (sinon saison 2 : missions nées accomplies/échouées).
  const seasonStart = Math.max(
    (career.mercato && career.mercato.seasonStartPlayed) || 0,
    (career.mercato && career.mercato.missionStartPlayed) || 0);
  const seasonCareer = { ...career,
    matches: career.matches.filter((m) => m.played).slice(seasonStart)
      .concat(career.matches.filter((m) => !m.played)) };
  const stats = computeStats(seasonCareer);
  const played = seasonCareer.matches.filter((m) => m.played);
  const chrono = [...played].sort((a, b) =>
    String(a.date || "9999").localeCompare(String(b.date || "9999"))
  );
  let bestWinStreak = 0, curWin = 0, bestUnbeaten = 0, curUnbeaten = 0, cleanSheets = 0;
  for (const m of chrono) {
    const o = matchOutcome(m);
    curWin = o === "V" ? curWin + 1 : 0;
    curUnbeaten = o === "D" ? 0 : curUnbeaten + 1;
    bestWinStreak = Math.max(bestWinStreak, curWin);
    bestUnbeaten = Math.max(bestUnbeaten, curUnbeaten);
    if ((m.scoreAgainst || 0) === 0) cleanSheets++;
  }
  const progressByType = {
    wins: stats.wins,
    points: stats.points,
    goals: stats.goalsFor,
    winStreak: bestWinStreak,
    cleanSheets,
    unbeatenStreak: bestUnbeaten,
    trophy: career.world && career.world.trophyAchieved ? 1 : 0,
  };
  const missions = (career.missions || []).map((mission) => {
    const progress = progressByType[mission.type] || 0;
    const status = progress >= mission.target
      ? "accomplie"
      : stats.played >= MISSION_HORIZON
        ? "echouee"
        : "en-cours";
    return { ...mission, label: missionLabel(mission), progress, status };
  });
  const done = missions.filter((m) => m.status === "accomplie").length;
  const failed = missions.filter((m) => m.status === "echouee").length;
  const confidence = Math.max(0, Math.min(100, 50 + done * 12 - failed * 10 +
    ((career.mercato && career.mercato.confidenceDelta) || 0)));
  return { missions, done, failed, total: missions.length, confidence, played: stats.played };
}

// Palmarès personnel : archive les missions accomplies avant qu'elles
// ne soient remplacées, pour que les distinctions restent visibles
// saison après saison. Dédupliqué par saison + identifiant de mission.
export function archiveAccomplishedMissions(career) {
  if (!career || !Array.isArray(career.missions)) return 0;
  if (!Array.isArray(career.missionsHistory)) career.missionsHistory = [];
  const ev = evaluateMissions(career);
  let added = 0;
  for (const m of ev.missions) {
    if (m.status !== "accomplie") continue;
    const season = m.season || career.season || 1;
    if (career.missionsHistory.some((h) =>
        h.season === season && h.id === m.id)) continue;
    career.missionsHistory.push({
      id: m.id, type: m.type, label: m.label, season,
      target: m.target, progress: m.progress,
      clubId: career.club ? career.club.clubId : null,
      clubName: career.club ? career.club.name : "",
    });
    added++;
  }
  if (career.missionsHistory.length > 80) {
    career.missionsHistory = career.missionsHistory.slice(-80);
  }
  return added;
}

// Nouvelle série de missions (nouvelle saison de missions) : la direction
// redonne des objectifs adaptés au parcours et à la difficulté.
export function renewMissions(career) {
  archiveAccomplishedMissions(career);
  const nextSeason = Math.max(career.season || 1,
    Math.max(1, ...((career.missions || []).map((m) => m.season || 1))) + 1);
  // Nouvelle série = nouveau compteur : on repart des matchs déjà joués.
  if (career.mercato) {
    career.mercato.missionStartPlayed =
      career.matches.filter((m) => m.played).length;
  }
  career.missions = generateMissions(career.pathId, career.difficulty, nextSeason, career.scenarioId, career.trophyTarget);
  return career.missions;
}

// Validation douce d'une carrière importée / relue depuis le stockage.
export function normalizeCareer(raw) {
  if (!raw || typeof raw !== "object") return null;
  if (!raw.club || typeof raw.club.name !== "string") return null;
  const career = createCareer({
    manager: raw.manager,
    clubName: raw.club.name,
    color: raw.club.color,
    difficulty: raw.difficulty,
    seasonStartYear: raw.seasonStartYear,
    leagueId: raw.club.leagueId,
    clubId: raw.club.clubId,
    pathId: raw.pathId,
    coachId: raw.coachId,
    formation: raw.formation,
    playstyle: raw.playstyle,
    scenarioId: raw.scenarioId,
    trophyTarget: raw.trophyTarget,
    coachStyle: raw.coachStyle,
    managerProfile: raw.managerProfile,
    contract: raw.contract,
    ownerType: raw.owners && raw.owners.type,
    teamConstruction: raw.teamConstruction,
  });
  career.id = typeof raw.id === "string" ? raw.id : career.id;
  career.createdAt = raw.createdAt || career.createdAt;
  career.updatedAt = raw.updatedAt || career.updatedAt;
  career.club.initials =
    typeof raw.club.initials === "string" && raw.club.initials
      ? raw.club.initials.slice(0, 3).toUpperCase()
      : career.club.initials;
  career.season = Number.isInteger(raw.season) && raw.season > 0 ? raw.season : 1;
  career.matches = Array.isArray(raw.matches)
    ? raw.matches
        .filter((m) => m && typeof m.opponent === "string")
        .map((m) => ({
          ...createMatch(m),
          id: typeof m.id === "string" ? m.id : uid(),
          played: Boolean(m.played),
          scoreFor: Number.isInteger(m.scoreFor) ? m.scoreFor : null,
          scoreAgainst: Number.isInteger(m.scoreAgainst) ? m.scoreAgainst : null,
          scorers: typeof m.scorers === "string" ? m.scorers : "",
          opponentScorers: typeof m.opponentScorers === "string" ? m.opponentScorers : "",
          assists: typeof m.assists === "string" ? m.assists : "",
          opponentAssists: typeof m.opponentAssists === "string" ? m.opponentAssists : "",
          worldApplied: Boolean(m.worldApplied),
          worldSeason: Number.isInteger(m.worldSeason) ? m.worldSeason : null,
          worldRound: Number.isInteger(m.worldRound) ? m.worldRound : null,
          worldScoreFor: Number.isInteger(m.worldScoreFor) ? m.worldScoreFor : null,
          worldScoreAgainst: Number.isInteger(m.worldScoreAgainst) ? m.worldScoreAgainst : null,
          worldOpponentClubId: typeof m.worldOpponentClubId === "string" ? m.worldOpponentClubId : null,
          worldVenue: m.worldVenue === "exterieur" ? "exterieur" : (m.worldVenue === "domicile" ? "domicile" : null),
        }))
    : [];
  career.squad = Array.isArray(raw.squad)
    ? raw.squad.filter((p) => p && typeof p.name === "string" && Number.isInteger(p.pos))
        .map((p) => ({
          key: typeof p.key === "string" ? p.key : `collection|${p.name.toLowerCase()}`,
          name: p.name,
          pos: Math.max(0, Math.min(12, p.pos)),
          alt: Array.isArray(p.alt)
            ? p.alt.filter((i) => Number.isInteger(i) && i >= 0 && i <= 12) : [],
          age: Number.isInteger(p.age) ? p.age : null,
          shirt: Number.isInteger(p.shirt) ? p.shirt : null,
          nat: typeof p.nat === "string" ? p.nat : "",
          portrait: Number.isInteger(p.portrait) ? p.portrait : null,
          leagueId: typeof p.leagueId === "string" ? p.leagueId : null,
          clubId: typeof p.clubId === "string" ? p.clubId : null,
          source: typeof p.source === "string" ? p.source : "base",
          transferListed: Boolean(p.transferListed),
          fatigue: Number.isFinite(p.fatigue) ? Math.max(0, Math.min(100, p.fatigue)) : 0,
          injuredUntilRound: Number.isInteger(p.injuredUntilRound) ? p.injuredUntilRound : null,
          // Étape 8 : sélections nationales — indisponibilité datée et
          // humeur au retour selon les résultats de la sélection.
          moodValue: Number.isFinite(p.moodValue) ? Math.max(-3, Math.min(3, p.moodValue)) : 0,
          moodLabel: typeof p.moodLabel === "string" ? p.moodLabel : null,
          moodReason: typeof p.moodReason === "string" ? p.moodReason : null,
          moodSeason: Number.isInteger(p.moodSeason) ? p.moodSeason : null,
          moodUntilRound: Number.isInteger(p.moodUntilRound) ? p.moodUntilRound : null,
          unavailableFromDate: typeof p.unavailableFromDate === "string" ? p.unavailableFromDate : null,
          unavailableUntilDate: typeof p.unavailableUntilDate === "string" ? p.unavailableUntilDate : null,
          unavailableReason: typeof p.unavailableReason === "string" ? p.unavailableReason : null,
          unavailableSeason: Number.isInteger(p.unavailableSeason) ? p.unavailableSeason : null,
          unavailableUntilRound: Number.isInteger(p.unavailableUntilRound) ? p.unavailableUntilRound : null,
          // Étape 10 : dossard préféré, moral, prêt d'ancien (mort), promesse.
          shirtPreferred: Number.isInteger(p.shirtPreferred) ? p.shirtPreferred : null,
          morale: Number.isFinite(p.morale) ? Math.max(0, Math.min(100, p.morale)) : 55,
          loanMatchesLeft: Number.isInteger(p.loanMatchesLeft) ? p.loanMatchesLeft : null,
          promisedShirt: Number.isInteger(p.promisedShirt) ? p.promisedShirt : null,
          salaryFree: Boolean(p.salaryFree),
          // Joueurs volontaires : contrat, club d'origine et
          // négociation après la première saison, relus tels quels.
          volunteer: p.volunteer && typeof p.volunteer === "object" ? {
            fromClubId: typeof p.volunteer.fromClubId === "string" ? p.volunteer.fromClubId : null,
            fromClubName: typeof p.volunteer.fromClubName === "string" ? p.volunteer.fromClubName : "",
            fromLeagueId: typeof p.volunteer.fromLeagueId === "string" ? p.volunteer.fromLeagueId : null,
            fromLeagueName: typeof p.volunteer.fromLeagueName === "string" ? p.volunteer.fromLeagueName : "",
            valueEUR: Number.isFinite(p.volunteer.valueEUR) ? p.volunteer.valueEUR : null,
            reasons: Array.isArray(p.volunteer.reasons)
              ? p.volunteer.reasons.filter((x) => typeof x === "string").slice(0, 8) : [],
            contract: p.volunteer.contract && typeof p.volunteer.contract === "object"
              ? { salaryEUR: Number.isFinite(p.volunteer.contract.salaryEUR) ? p.volunteer.contract.salaryEUR : 0,
                  years: Number.isInteger(p.volunteer.contract.years) ? p.volunteer.contract.years : 1,
                  role: typeof p.volunteer.contract.role === "string" ? p.volunteer.contract.role : "rotation",
                  renegotiationAfterSeason: 1 }
              : null,
            joinedSeason: Number.isInteger(p.volunteer.joinedSeason) ? p.volunteer.joinedSeason : 1,
            renewalDueSeason: Number.isInteger(p.volunteer.renewalDueSeason) ? p.volunteer.renewalDueSeason : 2,
            renewalStatus: ["a-negocier", "renouvele", "parti"].includes(p.volunteer.renewalStatus)
              ? p.volunteer.renewalStatus : "a-negocier",
            salaryEUR: Number.isFinite(p.volunteer.salaryEUR) ? p.volunteer.salaryEUR : null,
            rolePromise: typeof p.volunteer.rolePromise === "string" ? p.volunteer.rolePromise : null,
            renewedSeason: Number.isInteger(p.volunteer.renewedSeason) ? p.volunteer.renewedSeason : null,
          } : null,
        }))
    : [];
  // Joueurs volontaires : l'effectif fait foi pour les acceptés,
  // les refus restent définitifs en volontaire pour cette carrière.
  career.teamConstruction = defaultTeamConstruction(
    career.scenarioId, raw.teamConstruction);
  const squadVolunteerKeys = career.squad
    .filter((p) => p.source === "volontaire" && p.volunteer)
    .map((p) => p.key);
  if (squadVolunteerKeys.length) {
    career.teamConstruction.mode = "volontaires";
    career.teamConstruction.acceptedKeys = [...new Set([
      ...career.teamConstruction.acceptedKeys, ...squadVolunteerKeys])];
    career.teamConstruction.askedKeys = [...new Set([
      ...career.teamConstruction.askedKeys,
      ...career.teamConstruction.acceptedKeys,
      ...career.teamConstruction.refused.map((r) => r.key)])];
  }
  // Mercato (étape 7) : migration douce, les anciennes carrières
  // reçoivent l'état par défaut, budget attribué par app.js selon le club.
  career.mercato = { ...defaultMercato(),
    ...(raw.mercato && typeof raw.mercato === "object" ? raw.mercato : {}) };
  // Étape 8 : conversion ancienne monnaie -> euros (1 ancienne unité = 100 €, ce qui met
  // le budget d'un géant à 250 M€). Solde, historique, offres et
  // événements en attente sont convertis, plus aucune mention de l'ancienne monnaie.
  const OLD_CURRENCY = "g" + "p";
  const OLD_FEE = "fee" + "G" + "P";
  const oldMercato = raw.mercato && typeof raw.mercato === "object" ? raw.mercato : {};
  if (!Number.isFinite(career.mercato.budgetEUR)) {
    career.mercato.budgetEUR = Number.isFinite(oldMercato[OLD_CURRENCY])
      ? Math.round(oldMercato[OLD_CURRENCY] * 100) : null;
  }
  delete career.mercato[OLD_CURRENCY];
  const convertFee = (obj) => {
    if (obj && !Number.isFinite(obj.feeEUR) && Number.isFinite(obj[OLD_FEE])) {
      obj.feeEUR = Math.round(obj[OLD_FEE] * 100);
    }
    if (obj) delete obj[OLD_FEE];
    return obj;
  };
  if (Array.isArray(career.mercato.transfers)) {
    career.mercato.transfers = career.mercato.transfers.map(convertFee);
  }
  if (Array.isArray(career.mercato.offers)) {
    career.mercato.offers = career.mercato.offers.map(convertFee);
  }
  if (Array.isArray(career.mercato.events)) {
    for (const ev of career.mercato.events) {
      for (const choice of ev.choices || []) {
        const fx = choice.effects || {};
        if (!Number.isFinite(fx.eur) && Number.isFinite(fx[OLD_CURRENCY])) fx.eur = fx[OLD_CURRENCY] * 100;
        delete fx[OLD_CURRENCY];
        choice.label = String(choice.label || "").replace(
          /([0-9][0-9\s]*) (?:G[P])\b/g,
          (_, amount) => formatEUR(Number(amount.replace(/\s/g, "")) * 100));
      }
      ev.text = String(ev.text || "").replace(/\bG[P]\b/g, "euros");
    }
  }
  // Monde vivant : relu tel quel s'il est cohérent, sinon app.js
  // l'initialise à la saison en cours (migration douce).
  career.world = raw.world && typeof raw.world === "object" &&
    raw.world.compositions && raw.world.tables
    ? JSON.parse(JSON.stringify(raw.world)) : null;
  if (career.world) {
    // Import abîmé : garantir les tableaux/objets lus par les écrans.
    for (const k of ["competitions", "selections", "news", "history",
                     "internationalWindows", "internationalCompetitions",
                     "internationalHistory", "monthlyAwards"]) {
      if (!Array.isArray(career.world[k])) career.world[k] = [];
    }
    if (!career.world.lastResults || typeof career.world.lastResults !== "object") {
      career.world.lastResults = {};
    }
    if (!career.world.nationalForm || typeof career.world.nationalForm !== "object") {
      career.world.nationalForm = {};
    }
    if (!career.world.resultsByRound ||
        typeof career.world.resultsByRound !== "object") {
      career.world.resultsByRound = {};
    }
    if (!Number.isInteger(career.world.round) || career.world.round < 0) {
      career.world.round = 0;
    }
  }
  // Étape 10 : migration douce vestiaire / propriétaires / mort / contrat.
  career.vestiaire = { ...defaultVestiaire(),
    ...(raw.vestiaire && typeof raw.vestiaire === "object" ? raw.vestiaire : {}) };
  if (!career.vestiaire.relations || typeof career.vestiaire.relations !== "object") {
    career.vestiaire.relations = {};
  }
  if (!Array.isArray(career.vestiaire.vrai23)) career.vestiaire.vrai23 = [];
  if (!career.vestiaire.coachVoteStreak ||
      typeof career.vestiaire.coachVoteStreak !== "object") {
    career.vestiaire.coachVoteStreak = { key: null, count: 0 };
  }
  // Carrières d'avant l'étape 10 déjà en cours de saison : dossards
  // considérés validés (on ne bloque pas une saison commencée) ; le
  // vrai 23 se réglera au début de la saison suivante.
  const playedBefore = career.matches.filter((m) => m.played).length;
  if (raw.schemaVersion === undefined || raw.schemaVersion < 6) {
    if (playedBefore > 0 && !career.vestiaire.dossardsValidatedSeason) {
      career.vestiaire.dossardsValidatedSeason = career.season;
      if (!career.vestiaire.vrai23.length) {
        career.vestiaire.vrai23 = career.squad.slice(0, 23).map((pl) => pl.key);
      }
    }
  }
  if (raw.owners && typeof raw.owners === "object") {
    career.owners = { ...career.owners, ...raw.owners };
    if (!Array.isArray(career.owners.objectives)) career.owners.objectives = [];
  }
  career.mort = raw.mort && typeof raw.mort === "object" ? raw.mort : career.mort;
  if (career.mort) {
    if (!Array.isArray(career.mort.departed)) career.mort.departed = [];
    if (!Array.isArray(career.mort.promises)) career.mort.promises = [];
    if (!Number.isFinite(career.mort.gateTotalEUR)) career.mort.gateTotalEUR = 0;
    if (!Number.isInteger(career.mort.loansUsed)) career.mort.loansUsed = 0;
  }
  career.fired = Boolean(raw.fired);
  // Étape 11 : migration douce des camps (presse, direction, fans).
  // Les anciennes carrières démarrent les camps à leur prochain
  // match, rien n'est perdu ni réécrit.
  career.camps = raw.camps && typeof raw.camps === "object"
    ? JSON.parse(JSON.stringify(raw.camps)) : defaultCamps();
  ensureCamps(career);
  // Étape 12 : pré-saison relue si cohérente, sinon régénérée à la
  // prochaine ouverture du calendrier (saison pas encore commencée).
  career.preseason = raw.preseason && typeof raw.preseason === "object" &&
    Number.isInteger(raw.preseason.season) &&
    Array.isArray(raw.preseason.matches)
    ? JSON.parse(JSON.stringify(raw.preseason)) : null;
  career.annualAwards = Array.isArray(raw.annualAwards)
    ? JSON.parse(JSON.stringify(raw.annualAwards))
        .filter((a) => a && Number.isInteger(a.season) &&
          Array.isArray(a.categories))
    : [];
  // Migration douce mercato réel : anciennes carrières sans état.
  career.mercatoReel = sanitizeMercatoReel(raw.mercatoReel);
  career.mercato.fans = Number.isFinite(career.mercato.fans)
    ? Math.max(0, Math.min(100, career.mercato.fans)) : 55;
  for (const k of ["targets", "transfers", "offers", "events",
                   "generatedWindows", "unavailableKeys"]) {
    if (!Array.isArray(career.mercato[k])) career.mercato[k] = [];
  }
  if (!career.mercato.negotiations || typeof career.mercato.negotiations !== "object") {
    career.mercato.negotiations = {};
  }
  // Cibles importées : mêmes bornes que l'effectif, pas de crash d'écran.
  career.mercato.targets = career.mercato.targets
    .filter((t) => t && typeof t.name === "string" && Number.isInteger(t.pos))
    .map((t) => ({ ...t, pos: Math.max(0, Math.min(12, t.pos)),
      alt: Array.isArray(t.alt)
        ? t.alt.filter((i) => Number.isInteger(i) && i >= 0 && i <= 12) : [] }));
  for (const k of ["fanPromisePos", "ownerTargetPos"]) {
    if (!Number.isInteger(career.mercato[k]) ||
        career.mercato[k] < 0 || career.mercato[k] > 12) {
      career.mercato[k] = null;
    }
  }
  // Missions : relues si valides, sinon régénérées (carrières étapes 1-2
  // sans missions : la direction leur en donne à la première ouverture).
  const validTypes = new Set([...MISSION_TEMPLATES.map((t) => t.type), "trophy"]);
  if (Array.isArray(raw.missions) && raw.missions.length) {
    const kept = raw.missions
      .filter((m) => m && validTypes.has(m.type) && Number.isInteger(m.target) && m.target > 0)
      .map((m) => ({
        id: typeof m.id === "string" ? m.id : `s${m.season || 1}-${m.type}`,
        type: m.type,
        icon: typeof m.icon === "string" ? m.icon : "🎯",
        target: m.target,
        season: Number.isInteger(m.season) && m.season > 0 ? m.season : 1,
        trophyTarget: typeof m.trophyTarget === "string" ? m.trophyTarget : undefined,
      }));
    if (kept.length) career.missions = kept;
  }
  // Palmarès personnel : historique des missions accomplies et des
  // clubs dirigés, relus si cohérents. Anciennes carrières sans ces
  // champs : on démarre l'historique des clubs au club actuel, sans
  // inventer les saisons passées (fromSeason inconnu = null).
  career.missionsHistory = Array.isArray(raw.missionsHistory)
    ? raw.missionsHistory
        .filter((m) => m && typeof m.label === "string" &&
          Number.isInteger(m.season))
        .map((m) => ({
          id: typeof m.id === "string" ? m.id : `s${m.season}-${m.type || "mission"}`,
          type: typeof m.type === "string" ? m.type : "mission",
          label: m.label, season: m.season,
          target: Number.isInteger(m.target) ? m.target : null,
          progress: Number.isInteger(m.progress) ? m.progress : null,
          clubId: typeof m.clubId === "string" ? m.clubId : null,
          clubName: typeof m.clubName === "string" ? m.clubName : "",
        })).slice(-80)
    : [];
  career.clubHistory = Array.isArray(raw.clubHistory) && raw.clubHistory.length
    ? raw.clubHistory
        .filter((c) => c && typeof c.clubName === "string")
        .map((c) => ({
          clubId: typeof c.clubId === "string" ? c.clubId : null,
          clubName: c.clubName,
          leagueId: typeof c.leagueId === "string" ? c.leagueId : null,
          fromSeason: Number.isInteger(c.fromSeason) ? c.fromSeason : null,
          toSeason: Number.isInteger(c.toSeason) ? c.toSeason : null,
        })).slice(-20)
    : [{ clubId: career.club.clubId, clubName: career.club.name,
        leagueId: career.club.leagueId, fromSeason: null, toSeason: null }];
  return career;
}
