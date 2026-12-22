// iFutiball — modèle de données et logique pure (aucun DOM, testable en Node).
// Étape 1 : carrière, calendrier personnel, résultats, statistiques simples.
// Les étapes suivantes (joueurs, effectif, moteur de match) s'ajouteront ici
// sans casser les sauvegardes : schemaVersion + migrations.

import { defaultMercato } from "./mercato.js";

export const SCHEMA_VERSION = 4;

// Étape 3 : parcours de l'entraîneur (choisi à la création de carrière).
// Le génie absolu reçoit les missions les plus dures, l'ancien du staff
// les plus douces : c'est le facteur d'exigence de la direction.
export const PATH_IDS = ["legende", "pro", "staff", "genie"];
export const PATH_MISSION_FACTOR = { legende: 1.15, pro: 1, staff: 0.8, genie: 1.35 };
const DIFFICULTY_FACTOR = { Amateur: 0.8, Pro: 1, "Légende": 1.2 };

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

export function generateMissions(pathId, difficulty, season) {
  const factor = (PATH_MISSION_FACTOR[pathId] || 1) * (DIFFICULTY_FACTOR[difficulty] || 1);
  return MISSION_TEMPLATES.map((tpl) => ({
    id: `s${season || 1}-${tpl.type}`,
    type: tpl.type,
    icon: tpl.icon,
    target: Math.max(2, Math.round(tpl.base * factor)),
    season: season || 1,
  }));
}

export function missionLabel(mission) {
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

export function createCareer({ manager, clubName, color, difficulty, seasonStartYear, leagueId, clubId, pathId, coachId, formation, playstyle }) {
  const now = new Date().toISOString();
  return {
    schemaVersion: SCHEMA_VERSION,
    id: uid(),
    createdAt: now,
    updatedAt: now,
    manager: String(manager || "").trim() || "Manager",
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
    pathId: PATH_IDS.includes(pathId) ? pathId : null,
    coachId: typeof coachId === "string" && coachId ? coachId : null,
    formation: typeof formation === "string" && formation ? formation : null,
    playstyle: typeof playstyle === "string" && playstyle ? playstyle : null,
    // Missions de la direction pour la saison en cours.
    missions: generateMissions(pathId, difficulty, 1),
    matches: [],
    // Étape 7 : effectif de la carrière (initialisé depuis la base
    // joueurs si club européen, sinon construit au mercato / collection)
    // et état mercato (GP bleus, fans, cibles, transferts, scénarios).
    squad: [],
    mercato: defaultMercato(),
  };
}

export function seasonLabel(career) {
  const start = career.seasonStartYear + (career.season - 1);
  return `${start}-${start + 1}`;
}

export function createMatch({ opponent, venue, date, matchday, competition, opponentLeagueId, opponentClubId }) {
  return {
    id: uid(),
    opponent: String(opponent || "").trim(),
    opponentLeagueId: typeof opponentLeagueId === "string" && opponentLeagueId ? opponentLeagueId : null,
    opponentClubId: typeof opponentClubId === "string" && opponentClubId ? opponentClubId : null,
    venue: venue === "exterieur" ? "exterieur" : "domicile",
    date: String(date || "").trim(),
    matchday: String(matchday || "").trim(),
    competition: String(competition || "").trim(),
    played: false,
    scoreFor: null,
    scoreAgainst: null,
    scorers: "",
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
  const stats = computeStats(career);
  const played = career.matches.filter((m) => m.played);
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

// Nouvelle série de missions (nouvelle saison de missions) : la direction
// redonne des objectifs adaptés au parcours et à la difficulté.
export function renewMissions(career) {
  const nextSeason = Math.max(1, ...((career.missions || []).map((m) => m.season || 1))) + 1;
  career.missions = generateMissions(career.pathId, career.difficulty, nextSeason);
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
        }))
    : [];
  career.squad = Array.isArray(raw.squad)
    ? raw.squad.filter((p) => p && typeof p.name === "string" && Number.isInteger(p.pos))
        .map((p) => ({
          key: typeof p.key === "string" ? p.key : `collection|${p.name.toLowerCase()}`,
          name: p.name, pos: p.pos,
          alt: Array.isArray(p.alt) ? p.alt.filter(Number.isInteger) : [],
          age: Number.isInteger(p.age) ? p.age : null,
          shirt: Number.isInteger(p.shirt) ? p.shirt : null,
          nat: typeof p.nat === "string" ? p.nat : "",
          portrait: Number.isInteger(p.portrait) ? p.portrait : null,
          leagueId: typeof p.leagueId === "string" ? p.leagueId : null,
          clubId: typeof p.clubId === "string" ? p.clubId : null,
          source: typeof p.source === "string" ? p.source : "base",
          transferListed: Boolean(p.transferListed),
        }))
    : [];
  // Mercato (étape 7) : migration douce, les anciennes carrières
  // reçoivent l'état par défaut, budget attribué par app.js selon le club.
  career.mercato = { ...defaultMercato(),
    ...(raw.mercato && typeof raw.mercato === "object" ? raw.mercato : {}) };
  if (!Number.isFinite(career.mercato.gp)) career.mercato.gp = null;
  career.mercato.fans = Number.isFinite(career.mercato.fans)
    ? Math.max(0, Math.min(100, career.mercato.fans)) : 55;
  for (const k of ["targets", "transfers", "offers", "events",
                   "generatedWindows", "unavailableKeys"]) {
    if (!Array.isArray(career.mercato[k])) career.mercato[k] = [];
  }
  if (!career.mercato.negotiations || typeof career.mercato.negotiations !== "object") {
    career.mercato.negotiations = {};
  }
  // Missions : relues si valides, sinon régénérées (carrières étapes 1-2
  // sans missions : la direction leur en donne à la première ouverture).
  const validTypes = new Set(MISSION_TEMPLATES.map((t) => t.type));
  if (Array.isArray(raw.missions) && raw.missions.length) {
    const kept = raw.missions
      .filter((m) => m && validTypes.has(m.type) && Number.isInteger(m.target) && m.target > 0)
      .map((m) => ({
        id: typeof m.id === "string" ? m.id : `s${m.season || 1}-${m.type}`,
        type: m.type,
        icon: typeof m.icon === "string" ? m.icon : "🎯",
        target: m.target,
        season: Number.isInteger(m.season) && m.season > 0 ? m.season : 1,
      }));
    if (kept.length) career.missions = kept;
  }
  return career;
}
