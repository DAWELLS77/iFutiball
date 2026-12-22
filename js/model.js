// iFutiball — modèle de données et logique pure (aucun DOM, testable en Node).
// Étape 1 : carrière, calendrier personnel, résultats, statistiques simples.
// Les étapes suivantes (joueurs, effectif, moteur de match) s'ajouteront ici
// sans casser les sauvegardes : schemaVersion + migrations.

export const SCHEMA_VERSION = 2;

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

export function createCareer({ manager, clubName, color, difficulty, seasonStartYear, leagueId, clubId }) {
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
    matches: [],
    // Réservé aux étapes suivantes (base joueurs, effectif, finances…) :
    squad: [],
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
  career.squad = Array.isArray(raw.squad) ? raw.squad : [];
  return career;
}
