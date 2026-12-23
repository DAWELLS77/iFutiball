// iFutiball — monde vivant (étape 8, demande de Dawells).
//
// Pendant la carrière, les autres championnats jouent en même temps que
// nous : chaque résultat saisi par Dawells fait avancer le monde d'une
// journée. Règle corrigée par Dawells le 2026-12-23 : SON championnat
// n'est jamais simulé. Après son match, il voit toute la journée de sa
// ligue et saisit les vrais scores (My League) ; tant qu'un score réel
// manque, il est affiché « score réel à saisir », jamais remplacé par
// un aléatoire. Seuls les autres championnats et les coupes/Europe
// (y compris celles où il participe) sont simulés ; son propre match
// de coupe joué dans eFootball compte avec son score saisi. Le
// classement de sa ligue n'est modifiable qu'à mi-saison (10 matchs)
// et en fin de saison (20 matchs).
//
// Logique pure, aucun DOM, testable en Node. Simulation incrémentale
// (une journée à la fois, ~208 matchs) et données compactes : classements
// en tableaux, derniers résultats seulement, tableaux de coupe en objets
// courts. Aucun blocage sur Galaxy A15.

import { seededRng } from "./mercato.js";

// Pays où D1 et D2 existent toutes les deux dans le jeu : montées et
// descentes liées. count = nombre d'équipes qui échangent leur place.
export const LEAGUE_PAIRS = [
  { d1: "english", d2: "english2", count: 3 },
  { d1: "spanish", d2: "spanish2", count: 3 },
  { d1: "italian", d2: "italian2", count: 3 },
  { d1: "ligue1", d2: "french2", count: 2 },
  { d1: "brazil", d2: "brazil2", count: 4 },
  { d1: "japan", d2: "japan2", count: 3 },
];

// Ligues européennes du jeu (coupes nationales + qualifications Europe).
export const EUROPE_LEAGUE_IDS = ["english", "spanish", "italian", "german",
  "ligue1", "portugal", "eredivisie", "scotland", "belgium", "turkey"];
const EUROPE_D2 = { english: "english2", spanish: "spanish2",
  italian: "italian2", ligue1: "french2" };
const CUP_NAMES = {
  english: "Coupe d'Angleterre", spanish: "Coupe d'Espagne",
  italian: "Coupe d'Italie", german: "Coupe d'Allemagne",
  ligue1: "Coupe de France", portugal: "Coupe du Portugal",
  eredivisie: "Coupe des Pays-Bas", scotland: "Coupe d'Écosse",
  belgium: "Coupe de Belgique", turkey: "Coupe de Turquie",
};
// Places européennes par ligue (LDC / Europa / Conférence), format
// simplifié en élimination directe, 32 clubs par compétition.
const EUROPE_SPOTS = {
  english: [4, 2, 1], spanish: [4, 2, 1], italian: [4, 2, 1],
  german: [4, 2, 1], ligue1: [3, 2, 1], portugal: [2, 2, 2],
  eredivisie: [2, 2, 2], scotland: [1, 1, 2], belgium: [2, 2, 2],
  turkey: [2, 2, 2],
};

// Équipes nationales : inutilisables en jeu, juste là pour les joueurs
// sélectionnés durant la saison. Noms alignés sur les nationalités de
// la base joueurs, avec confédération et force estimée (1 à 5) pour
// simuler trêves et compétitions internationales (étape 8, ajout
// Dawells : Coupe du Monde, Euro, Copa América, CAN, Coupe d'Asie,
// Gold Cup, Ligue des Nations, aux dates de leur calendrier réel).
const NATIONAL_TEAM_DATA = [
  // Europe
  ["France", "Europe", 5], ["Angleterre", "Europe", 5],
  ["Espagne", "Europe", 5], ["Allemagne", "Europe", 4.7],
  ["Portugal", "Europe", 4.7], ["Pays-Bas", "Europe", 4.6],
  ["Italie", "Europe", 4.6], ["Belgique", "Europe", 4.5],
  ["Croatie", "Europe", 4.4], ["Danemark", "Europe", 4.2],
  ["Suisse", "Europe", 4.1], ["Autriche", "Europe", 4.0],
  ["Ukraine", "Europe", 3.9], ["Turquie", "Europe", 3.9],
  ["Pologne", "Europe", 3.8], ["Suède", "Europe", 3.8],
  ["Norvège", "Europe", 3.9], ["Écosse", "Europe", 3.7],
  ["Pays de Galles", "Europe", 3.6], ["Hongrie", "Europe", 3.6],
  ["Serbie", "Europe", 3.7], ["Tchéquie", "Europe", 3.7],
  ["Grèce", "Europe", 3.6], ["Roumanie", "Europe", 3.5],
  ["Slovaquie", "Europe", 3.5], ["Slovénie", "Europe", 3.4],
  ["Irlande", "Europe", 3.4], ["Islande", "Europe", 3.3],
  ["Albanie", "Europe", 3.3], ["Géorgie", "Europe", 3.4],
  ["Bosnie-Herzégovine", "Europe", 3.3], ["Macédoine du Nord", "Europe", 3.1],
  ["Monténégro", "Europe", 3.1], ["Bulgarie", "Europe", 3.0],
  ["Finlande", "Europe", 3.1], ["Irlande du Nord", "Europe", 3.0],
  ["Israël", "Europe", 3.2], ["Kosovo", "Europe", 3.2],
  ["Biélorussie", "Europe", 2.9], ["Luxembourg", "Europe", 2.8],
  ["Estonie", "Europe", 2.6], ["Chypre", "Europe", 2.6],
  ["Moldavie", "Europe", 2.5], ["Russie", "Europe", 3.8],
  // Amérique du Sud
  ["Argentine", "Amérique du Sud", 5], ["Brésil", "Amérique du Sud", 4.9],
  ["Uruguay", "Amérique du Sud", 4.4], ["Colombie", "Amérique du Sud", 4.3],
  ["Équateur", "Amérique du Sud", 4.0], ["Chili", "Amérique du Sud", 3.8],
  ["Pérou", "Amérique du Sud", 3.6], ["Venezuela", "Amérique du Sud", 3.6],
  ["Paraguay", "Amérique du Sud", 3.7], ["Bolivie", "Amérique du Sud", 3.1],
  // Amérique du Nord et centrale
  ["Mexique", "Amérique du Nord", 4.2], ["États-Unis", "Amérique du Nord", 4.2],
  ["Canada", "Amérique du Nord", 4.0], ["Costa Rica", "Amérique du Nord", 3.5],
  ["Panama", "Amérique du Nord", 3.4], ["Jamaïque", "Amérique du Nord", 3.4],
  ["Haïti", "Amérique du Nord", 3.1], ["Honduras", "Amérique du Nord", 3.2],
  ["Salvador", "Amérique du Nord", 3.0], ["Curaçao", "Amérique du Nord", 3.0],
  ["Suriname", "Amérique du Nord", 2.9],
  ["République dominicaine", "Amérique du Nord", 2.8],
  // Afrique
  ["Maroc", "Afrique", 4.5], ["Sénégal", "Afrique", 4.3],
  ["Nigéria", "Afrique", 4.2], ["Cameroun", "Afrique", 4.0],
  ["Côte d'Ivoire", "Afrique", 4.0], ["Algérie", "Afrique", 4.0],
  ["Égypte", "Afrique", 3.9], ["Mali", "Afrique", 3.8],
  ["Ghana", "Afrique", 3.8], ["RD Congo", "Afrique", 3.7],
  ["Tunisie", "Afrique", 3.7], ["Burkina Faso", "Afrique", 3.6],
  ["Afrique du Sud", "Afrique", 3.6], ["Cap-Vert", "Afrique", 3.5],
  ["Guinée", "Afrique", 3.4], ["Angola", "Afrique", 3.3],
  ["Zambie", "Afrique", 3.3], ["Gabon", "Afrique", 3.3],
  ["Guinée-Bissau", "Afrique", 3.2], ["Gambie", "Afrique", 3.2],
  ["Comores", "Afrique", 3.1], ["Congo", "Afrique", 3.1],
  ["Togo", "Afrique", 3.0], ["Kenya", "Afrique", 3.0],
  ["Mauritanie", "Afrique", 3.0], ["Zimbabwe", "Afrique", 3.0],
  ["Madagascar", "Afrique", 2.9], ["Centrafrique", "Afrique", 2.8],
  ["Mozambique", "Afrique", 2.9], ["Bénin", "Afrique", 3.1],
  // Asie et Océanie
  ["Japon", "Asie", 4.3], ["Corée du Sud", "Asie", 4.1],
  ["Australie", "Asie", 3.9], ["Iran", "Asie", 3.9],
  ["Arabie saoudite", "Asie", 3.6], ["Qatar", "Asie", 3.5],
  ["Ouzbékistan", "Asie", 3.5], ["Irak", "Asie", 3.4],
  ["Indonésie", "Asie", 3.0], ["Nouvelle-Zélande", "Asie", 3.2],
  ["Chine", "Asie", 3.3], ["Émirats arabes unis", "Asie", 3.4],
  ["Jordanie", "Asie", 3.3], ["Oman", "Asie", 3.2],
  ["Bahreïn", "Asie", 3.1], ["Thaïlande", "Asie", 3.0],
  ["Vietnam", "Asie", 3.0], ["Kirghizistan", "Asie", 2.9],
  ["Palestine", "Asie", 2.9], ["Liban", "Asie", 2.8],
];
export const NATIONAL_TEAMS = NATIONAL_TEAM_DATA.map(([nom, confed, force]) =>
  ({ id: nom, nom, confed, force }));
const NATIONAL_BY_NAME = new Map(NATIONAL_TEAMS.map((n) => [n.nom, n]));

// Calendrier international d'une saison : trêves FIFA pendant la saison
// (septembre, octobre, novembre, mars, juin) et grands tournois à leurs
// dates réelles (été des années concernées, hiver pour la Coupe d'Asie).
// Les journées du monde sont abstraites (20 matchs de Dawells = 1 saison) :
// chaque événement est accroché à la journée la plus proche de sa date.
export function seasonStartYearOf(career) {
  return (career.seasonStartYear || 2026) + ((career.season || 1) - 1);
}
export function internationalCalendar(startYear) {
  const y = startYear, end = startYear + 1;
  const events = [
    { id: `treve-sep-${y}`, type: "treve", nom: "Trêve internationale de septembre",
      round: 3, start: `${y}-09-01`, end: `${y}-09-09` },
    { id: `treve-oct-${y}`, type: "treve", nom: "Trêve internationale d'octobre",
      round: 6, start: `${y}-10-06`, end: `${y}-10-14` },
    { id: `treve-nov-${y}`, type: "treve", nom: "Trêve internationale de novembre",
      round: 9, start: `${y}-11-10`, end: `${y}-11-18` },
    { id: `treve-mar-${end}`, type: "treve", nom: "Trêve internationale de mars",
      round: 16, start: `${end}-03-23`, end: `${end}-03-31` },
  ];
  const tournoi = (slug, nom, confed, size, start, endDate, timing) => ({
    id: `${slug}-${end}`, type: "tournoi", slug, nom, confed, size,
    start, end: endDate, timing, round: timing === "hiver" ? 13 : 20,
  });
  // Coupe d'Asie : janvier-février (2027, 2031…).
  if (end % 4 === 3) {
    events.push(tournoi("coupe-asie", "Coupe d'Asie", "Asie", 16,
      `${end}-01-07`, `${end}-02-05`, "hiver"));
  }
  // CAN : édition 2025 jouée fin décembre 2025 - janvier 2026, puis
  // éditions d'été les années impaires (2027, 2029…).
  if (end === 2026) {
    events.push(tournoi("can", "Coupe d'Afrique des Nations", "Afrique", 16,
      `${y}-12-21`, `${end}-01-18`, "hiver"));
  } else if (end % 2 === 1) {
    events.push(tournoi("can", "Coupe d'Afrique des Nations", "Afrique", 16,
      `${end}-06-20`, `${end}-07-17`, "ete"));
  }
  // Gold Cup : été des années impaires.
  if (end % 2 === 1) {
    events.push(tournoi("gold-cup", "Gold Cup", "Amérique du Nord", 12,
      `${end}-06-14`, `${end}-07-06`, "ete"));
    events.push(tournoi("ligue-des-nations", "Ligue des Nations", "Europe", 8,
      `${end}-06-04`, `${end}-06-08`, "ete"));
  }
  // Coupe du Monde : été 2026, 2030, 2034…
  if (end % 4 === 2) {
    events.push(tournoi("coupe-du-monde", "Coupe du Monde", "Monde", 32,
      `${end}-06-11`, `${end}-07-19`, "ete"));
  }
  // Euro et Copa América : été 2028, 2032…
  if (end % 4 === 0) {
    events.push(tournoi("euro", "Euro", "Europe", 16,
      `${end}-06-12`, `${end}-07-12`, "ete"));
    events.push(tournoi("copa-america", "Copa América", "Amérique du Sud", 12,
      `${end}-06-20`, `${end}-07-19`, "ete"));
  }
  // Trêve de juin seulement s'il n'y a pas de grand tournoi d'été :
  // sinon les sélectionnés partent pour le tournoi, pas pour une trêve.
  if (!events.some((e) => e.type === "tournoi" && e.timing === "ete")) {
    events.push({ id: `treve-jun-${end}`, type: "treve",
      nom: "Trêve internationale de juin", round: 20,
      start: `${end}-06-01`, end: `${end}-06-09` });
  }
  return events.sort((a, b) => a.start.localeCompare(b.start));
}

function leagueMap(leagues) {
  return new Map(leagues.map((l) => [l.id, l]));
}
function clubMap(leagues) {
  const map = new Map();
  for (const league of leagues) {
    for (const club of league.clubs) map.set(club.id, { club, league });
  }
  return map;
}

export function clubLeagueId(world, clubId) {
  if (!world || !clubId) return null;
  for (const [leagueId, ids] of Object.entries(world.compositions || {})) {
    if (ids.includes(clubId)) return leagueId;
  }
  return null;
}

function emptyStats() {
  return [0, 0, 0, 0, 0, 0, 0, ""]; // J V N D BP BC Pts forme
}
function formPoints(form) {
  let pts = 0;
  for (const r of String(form || "").slice(-5)) pts += r === "V" ? 3 : r === "N" ? 1 : 0;
  return pts;
}
function effectiveForce(club, stats) {
  const base = club && Number.isFinite(club.force) ? club.force : 2.5;
  // La forme pèse : une équipe en feu joue au-dessus de sa force.
  return base + (formPoints(stats && stats[7]) - 7.5) * 0.035;
}
function poisson(rng, lambda) {
  const limit = Math.exp(-lambda);
  let k = 0, p = 1;
  do { k++; p *= rng(); } while (p > limit && k < 8);
  return k - 1;
}
// Score simulé selon force + forme + avantage du terrain.
export function simulateScore(home, away, homeStats, awayStats, rng) {
  const diff = effectiveForce(home, homeStats) - effectiveForce(away, awayStats);
  const homeLambda = Math.max(0.25, Math.min(3.4, 1.45 + diff * 0.55));
  const awayLambda = Math.max(0.2, Math.min(3.0, 1.15 - diff * 0.5));
  return [poisson(rng, homeLambda), poisson(rng, awayLambda)];
}

function applyToStats(stats, gf, ga) {
  stats[0]++; stats[4] += gf; stats[5] += ga;
  const r = gf > ga ? "V" : gf < ga ? "D" : "N";
  if (r === "V") { stats[1]++; stats[6] += 3; }
  else if (r === "N") { stats[2]++; stats[6] += 1; }
  else stats[3]++;
  stats[7] = (stats[7] + r).slice(-5);
}
function removeFromStats(stats, gf, ga) {
  stats[0] = Math.max(0, stats[0] - 1);
  stats[4] = Math.max(0, stats[4] - gf);
  stats[5] = Math.max(0, stats[5] - ga);
  const r = gf > ga ? "V" : gf < ga ? "D" : "N";
  if (r === "V") { stats[1] = Math.max(0, stats[1] - 1); stats[6] = Math.max(0, stats[6] - 3); }
  else if (r === "N") { stats[2] = Math.max(0, stats[2] - 1); stats[6] = Math.max(0, stats[6] - 1); }
  else stats[3] = Math.max(0, stats[3] - 1);
  const i = stats[7].lastIndexOf(r);
  if (i >= 0) stats[7] = stats[7].slice(0, i) + stats[7].slice(i + 1);
}

// Calendrier aller simple par la méthode du cercle, généré à la volée
// depuis la composition : rien à stocker.
export function scheduleRounds(ids) {
  return ids.length % 2 === 0 ? ids.length - 1 : ids.length;
}
export function pairingsForRound(ids, roundIndex) {
  const teams = [...ids];
  if (teams.length % 2) teams.push(null);
  const n = teams.length;
  const rounds = n - 1;
  const r = ((roundIndex % rounds) + rounds) % rounds;
  const rotated = [teams[0], ...teams.slice(1).slice(r), ...teams.slice(1, 1 + r)];
  const pairs = [];
  for (let i = 0; i < n / 2; i++) {
    const a = rotated[i], b = rotated[n - 1 - i];
    if (a && b) pairs.push(r % 2 ? [b, a] : [a, b]);
  }
  return pairs;
}

export function standings(world, leagues, leagueId) {
  const clubs = clubMap(leagues);
  const ids = (world.compositions && world.compositions[leagueId]) || [];
  const table = (world.tables && world.tables[leagueId]) || {};
  const manualOrder = world.realLeague &&
      world.realLeague.leagueId === leagueId &&
      Array.isArray(world.realLeague.manualOrder)
    ? new Map(world.realLeague.manualOrder.map((id, i) => [id, i]))
    : null;
  return ids.map((id) => {
    const found = clubs.get(id);
    const s = table[id] || emptyStats();
    return {
      clubId: id,
      club: found ? found.club : { id, nom: id, couleur: "#0066ff", force: 2.5 },
      played: s[0], wins: s[1], draws: s[2], losses: s[3],
      gf: s[4], ga: s[5], gd: s[4] - s[5], points: s[6], form: s[7],
    };
  }).sort((a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf ||
    (manualOrder && manualOrder.has(a.clubId) && manualOrder.has(b.clubId)
      ? manualOrder.get(a.clubId) - manualOrder.get(b.clubId) : 0) ||
    (b.club.force || 0) - (a.club.force || 0) || a.club.nom.localeCompare(b.club.nom))
    .map((row, i) => ({ ...row, rank: i + 1 }));
}

/* ---------- Ligue du joueur : scores réels (2026-12-23) ----------
   Dawells : « le championnat du joueur les résultats était
   aléatoire. Pourtant je t'avais dit qu'il peut donner les vrais
   scores après ses matchs. Après chaque match MyLeague donne la
   possibilité de voir tous les matchs joués dans la journée. Je
   t'avais dit de simuler que les matchs des autres ligues et des
   coupes même les coupes que le joueur participe... Et le joueur
   doit avoir la possibilité de modifier le classement de sa ligue
   seulement sa ligue dans la mi et fin de saison. »
   + « Et le classement des buteurs passeurs aussi. »
   Sources d'un score de sa ligue : "reel" (saisi), "a-saisir"
   (hg/ag null, jamais compté), "ancien-simule" (journées d'avant
   cette règle, consultables, marquées, remplaçables une à une). */
export function ensureRealLeagueData(career) {
  const world = career && career.world;
  if (!world) return null;
  if (!world.realLeague || typeof world.realLeague !== "object") {
    world.realLeague = { leagueId: null, manualOrder: null,
      adjustments: [], scorers: { snapshots: {}, history: [] } };
  }
  const rl = world.realLeague;
  if (!Array.isArray(rl.adjustments)) rl.adjustments = [];
  if (!rl.scorers || typeof rl.scorers !== "object") {
    rl.scorers = { snapshots: {}, history: [] };
  }
  if (!rl.scorers.snapshots || typeof rl.scorers.snapshots !== "object") {
    rl.scorers.snapshots = {};
  }
  if (!Array.isArray(rl.scorers.history)) rl.scorers.history = [];
  const myLeagueId = career.club && career.club.clubId
    ? clubLeagueId(world, career.club.clubId) : null;
  if (myLeagueId) rl.leagueId = myLeagueId;
  const annotate = (leagueId, list) => {
    for (const m of list || []) {
      if (!m || typeof m !== "object") continue;
      if (m.hg == null || m.ag == null) { m.hg = null; m.ag = null; m.source = "a-saisir"; }
      else if (!m.source) {
        m.source = m.mine ? "reel"
          : leagueId === myLeagueId ? "ancien-simule" : "simule";
      }
    }
  };
  for (const byLeague of Object.values(world.resultsByRound || {})) {
    for (const [leagueId, list] of Object.entries(byLeague || {})) {
      annotate(leagueId, list);
    }
  }
  for (const [leagueId, list] of Object.entries(world.lastResults || {})) {
    annotate(leagueId, list);
  }
  return rl;
}

export function realLeagueStatus(career) {
  const world = career && career.world;
  if (!world) return null;
  ensureRealLeagueData(career);
  const leagueId = world.realLeague.leagueId;
  const rounds = [];
  let pending = 0, legacy = 0, real = 0;
  for (const [round, byLeague] of Object.entries(world.resultsByRound || {})) {
    const list = (byLeague || {})[leagueId] || [];
    if (!list.length) continue;
    const counts = { round: Number(round), total: list.length,
      pending: 0, legacy: 0, real: 0 };
    for (const m of list) {
      if (m.source === "a-saisir" || m.hg == null) counts.pending++;
      else if (m.source === "ancien-simule") counts.legacy++;
      else counts.real++;
    }
    pending += counts.pending; legacy += counts.legacy; real += counts.real;
    rounds.push(counts);
  }
  rounds.sort((a, b) => a.round - b.round);
  return { leagueId, rounds, pending, legacy, real,
    incompleteRounds: rounds.filter((r) => r.pending > 0).map((r) => r.round),
    legacyRounds: rounds.filter((r) => r.legacy > 0).map((r) => r.round) };
}

// Saisie / correction / effacement d'un vrai score de sa ligue.
// Le match du joueur lui-même se corrige dans le Calendrier (source
// unique, synchronisée avec sa carrière), pas ici.
export function setRealLeagueScore(career, leagues, round, homeId, awayId,
    hg, ag, options = {}) {
  const world = career && career.world;
  if (!world) return { ok: false, error: "Pas de monde vivant." };
  ensureRealLeagueData(career);
  const leagueId = world.realLeague.leagueId;
  const list = ((world.resultsByRound || {})[round] || {})[leagueId] || [];
  const fixture = list.find((m) => m.h === homeId && m.a === awayId);
  if (!fixture) return { ok: false, error: "Match introuvable dans cette journée de ta ligue." };
  if (fixture.mine && !options.allowMine) {
    return { ok: false, error: "Ton match se corrige dans le Calendrier." };
  }
  const cleared = hg == null && ag == null;
  if (!cleared && (!Number.isInteger(hg) || !Number.isInteger(ag) ||
      hg < 0 || ag < 0 || hg > 30 || ag > 30)) {
    return { ok: false, error: "Score invalide (0 à 30 buts)." };
  }
  const table = world.tables[leagueId] || (world.tables[leagueId] = {});
  for (const id of [homeId, awayId]) {
    if (!table[id]) table[id] = emptyStats();
  }
  if (fixture.hg != null && fixture.ag != null) {
    removeFromStats(table[homeId], fixture.hg, fixture.ag);
    removeFromStats(table[awayId], fixture.ag, fixture.hg);
  }
  fixture.hg = cleared ? null : hg;
  fixture.ag = cleared ? null : ag;
  fixture.source = cleared ? "a-saisir"
    : (options.source === "ancien-simule" ? "ancien-simule" : "reel");
  if (typeof options.scorersText === "string") {
    fixture.scorersText = options.scorersText.trim().slice(0, 300);
  }
  if (typeof options.assistsText === "string") {
    fixture.assistsText = options.assistsText.trim().slice(0, 300);
  }
  if (!cleared) {
    applyToStats(table[homeId], hg, ag);
    applyToStats(table[awayId], ag, hg);
  }
  // lastResults peut être une copie distincte après rechargement JSON.
  const last = (world.lastResults || {})[leagueId] || [];
  const lastEntry = last.find((m) => m.h === homeId && m.a === awayId);
  if (lastEntry && lastEntry !== fixture && Number(round) === world.round) {
    Object.assign(lastEntry, { hg: fixture.hg, ag: fixture.ag,
      source: fixture.source, scorersText: fixture.scorersText || "",
      assistsText: fixture.assistsText || "" });
  }
  if (world.pendingReview) world.pendingReview = null;
  void leagues;
  return { ok: true, fixture, status: realLeagueStatus(career) };
}

// Reconstruction du monde (correction d'un résultat du joueur) :
// les scores réels et anciens simulés déjà saisis/consultables sont
// restaurés dans le monde rejoué, sans double comptage. Un
// ajustement de classement déjà appliqué sert de base : ses
// journées ne sont restaurées qu'en consultation, les suivantes
// comptent normalement par-dessus.
export function restoreRealLeagueFixtures(career, leagues, oldResultsByRound) {
  const world = career && career.world;
  if (!world || !oldResultsByRound) return 0;
  ensureRealLeagueData(career);
  const leagueId = world.realLeague.leagueId;
  if (!leagueId) return 0;
  const adjustments = (world.realLeague.adjustments || [])
    .filter((a) => !a.cancelled && a.round <= world.round);
  const latest = adjustments[adjustments.length - 1] || null;
  if (latest && latest.after) {
    const table = world.tables[leagueId] || (world.tables[leagueId] = {});
    for (const [clubId, stats] of Object.entries(latest.after)) {
      table[clubId] = [...stats];
    }
    world.realLeague.manualOrder = latest.order ? [...latest.order] : null;
  }
  let restored = 0;
  const rounds = Object.keys(oldResultsByRound).map(Number)
    .filter((r) => r >= 1 && r <= world.round).sort((a, b) => a - b);
  for (const round of rounds) {
    const oldList = (oldResultsByRound[round] || {})[leagueId] || [];
    for (const old of oldList) {
      if (!old || old.mine || old.hg == null || old.ag == null) continue;
      if (old.source !== "reel" && old.source !== "ancien-simule") continue;
      const list = ((world.resultsByRound[round] ||= {})[leagueId] ||= []);
      let fixture = list.find((m) => m.h === old.h && m.a === old.a);
      if (!fixture) {
        // Les affiches ont pu changer si l'adversaire du joueur a été
        // corrigé : on retire les fixtures en attente des deux clubs
        // et on remet le vrai match saisi à leur place.
        const clash = list.filter((m) => !m.mine && m.hg == null &&
          [m.h, m.a].some((id) => id === old.h || id === old.a));
        if (clash.length !== 2) continue;
        for (const m of clash) list.splice(list.indexOf(m), 1);
        fixture = { h: old.h, a: old.a, hg: null, ag: null, source: "a-saisir" };
        list.push(fixture);
      }
      if (latest && round <= latest.round) {
        Object.assign(fixture, { hg: old.hg, ag: old.ag,
          source: old.source, scorersText: old.scorersText || "",
          assistsText: old.assistsText || "" });
        restored++;
      } else {
        const res = setRealLeagueScore(career, leagues, round, old.h, old.a,
          old.hg, old.ag, { source: old.source,
            scorersText: old.scorersText || "",
            assistsText: old.assistsText || "" });
        if (res.ok) restored++;
      }
    }
    if (round === world.round) {
      world.lastResults[leagueId] =
        ((world.resultsByRound[round] || {})[leagueId] || []);
    }
  }
  return restored;
}

// Fenêtres de modification du classement de SA ligue, seulement :
// mi-saison à 10 matchs joués, fin de saison à 20. Hors fenêtre,
// lecture seule.
export function standingsAdjustmentWindow(career) {
  const round = career && career.world ? career.world.round : 0;
  if (round === 10) return { phase: "mi", round,
    label: "Mi-saison (10 matchs joués)" };
  if (round >= 20) return { phase: "fin", round,
    label: "Fin de saison (20 matchs joués)" };
  return { phase: null, round,
    next: round < 10
      ? `Modification possible à mi-saison, à 10 matchs joués (encore ${10 - round}).`
      : `Modification possible en fin de saison, à 20 matchs joués (encore ${20 - round}).` };
}

export function applyStandingsAdjustment(career, leagues, rows) {
  const world = career && career.world;
  if (!world) return { ok: false, error: "Pas de monde vivant." };
  ensureRealLeagueData(career);
  const win = standingsAdjustmentWindow(career);
  if (!win.phase) return { ok: false, error: win.next };
  const leagueId = world.realLeague.leagueId;
  const ids = (world.compositions || {})[leagueId] || [];
  if (!Array.isArray(rows) || rows.length !== ids.length ||
      new Set(rows.map((r) => r && r.clubId)).size !== ids.length ||
      rows.some((r) => !ids.includes(r.clubId))) {
    return { ok: false, error: "Le classement doit contenir chaque équipe de ta ligue, une fois." };
  }
  const num = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
  for (const r of rows) {
    if (!num(r.played, 60) || !num(r.points, 180) ||
        !Number.isInteger(r.gd) || r.gd < -200 || r.gd > 200) {
      return { ok: false, error: "Valeurs invalides (matchs, points ou différence de buts)." };
    }
  }
  const table = world.tables[leagueId] || (world.tables[leagueId] = {});
  const before = {};
  for (const id of ids) before[id] = [...(table[id] || emptyStats())];
  const beforeManualOrder = world.realLeague.manualOrder
    ? [...world.realLeague.manualOrder] : null;
  for (const r of rows) {
    const stats = table[r.clubId] || (table[r.clubId] = emptyStats());
    stats[0] = r.played;
    stats[6] = r.points;
    if (stats[4] - stats[5] !== r.gd) {
      stats[5] = stats[4] - r.gd;
      if (stats[5] < 0) { stats[4] = r.gd; stats[5] = 0; }
    }
  }
  const after = {};
  for (const id of ids) after[id] = [...table[id]];
  const adjustment = {
    id: `adj-${world.season}-${win.phase}-${win.round}-${world.realLeague.adjustments.length + 1}`,
    season: world.season, phase: win.phase, round: win.round,
    order: rows.map((r) => r.clubId), before, after, beforeManualOrder,
    cancelled: false,
  };
  world.realLeague.manualOrder = [...adjustment.order];
  world.realLeague.adjustments.push(adjustment);
  if (world.pendingReview) world.pendingReview = null;
  void leagues;
  return { ok: true, adjustment };
}

// Annulation possible tant que la fenêtre est ouverte et qu'aucun
// nouveau match n'a été joué depuis l'ajustement.
export function cancelStandingsAdjustment(career, leagues) {
  const world = career && career.world;
  if (!world) return { ok: false, error: "Pas de monde vivant." };
  ensureRealLeagueData(career);
  const win = standingsAdjustmentWindow(career);
  const list = world.realLeague.adjustments.filter((a) => !a.cancelled);
  const latest = list[list.length - 1];
  if (!latest) return { ok: false, error: "Aucun ajustement à annuler." };
  if (!win.phase || win.phase !== latest.phase || win.round !== latest.round) {
    return { ok: false,
      error: "Annulation possible seulement dans la même fenêtre, avant le prochain match." };
  }
  const leagueId = world.realLeague.leagueId;
  const table = world.tables[leagueId] || (world.tables[leagueId] = {});
  for (const [clubId, stats] of Object.entries(latest.before || {})) {
    table[clubId] = [...stats];
  }
  world.realLeague.manualOrder = latest.beforeManualOrder
    ? [...latest.beforeManualOrder] : null;
  latest.cancelled = true;
  if (world.pendingReview) world.pendingReview = null;
  void leagues;
  return { ok: true, adjustment: latest };
}

// Buteurs / passeurs réels de sa ligue : instantané top 20 saisi par
// le joueur, après chaque journée et aux fenêtres mi/fin de saison.
export function saveRealScorers(career, entries) {
  const world = career && career.world;
  if (!world || world.round < 1) {
    return { ok: false, error: "Saisie possible après ta première journée." };
  }
  ensureRealLeagueData(career);
  const leagueId = world.realLeague.leagueId;
  const ids = (world.compositions || {})[leagueId] || [];
  if (!Array.isArray(entries) || entries.length > 20) {
    return { ok: false, error: "Top 20 maximum." };
  }
  const clean = [];
  const seen = new Set();
  for (const e of entries) {
    const name = String((e && e.name) || "").trim().slice(0, 60);
    if (!name) continue;
    if (!ids.includes(e.clubId)) {
      return { ok: false, error: `Club hors de ta ligue pour ${name}.` };
    }
    if (!Number.isInteger(e.goals) || e.goals < 0 || e.goals > 99 ||
        !Number.isInteger(e.assists) || e.assists < 0 || e.assists > 99) {
      return { ok: false, error: `Buts/passes invalides pour ${name}.` };
    }
    const key = `${e.clubId}|${name.toLowerCase()}`;
    if (seen.has(key)) return { ok: false, error: `${name} est en double.` };
    seen.add(key);
    clean.push({ key, name, clubId: e.clubId, leagueId,
      goals: e.goals, assists: e.assists, source: "reel" });
  }
  world.realLeague.scorers.snapshots[String(world.round)] = clean;
  world.realLeague.scorers.history.push(
    { round: world.round, entries: JSON.parse(JSON.stringify(clean)) });
  world.realLeague.scorers.history =
    world.realLeague.scorers.history.slice(-40);
  return { ok: true, entries: clean, round: world.round };
}


function roundLabel(matchCount) {
  if (matchCount <= 1) return "Finale";
  if (matchCount === 2) return "Demi-finales";
  if (matchCount === 4) return "Quarts de finale";
  if (matchCount === 8) return "Huitièmes de finale";
  if (matchCount === 16) return "Seizièmes de finale";
  return "Tour préliminaire";
}

function makeCompetition(id, nom, type, participantIds, leagues, seed) {
  const clubs = clubMap(leagues);
  const seeded = [...new Set(participantIds)].filter((cid) => clubs.has(cid))
    .sort((a, b) => (clubs.get(b).club.force || 0) - (clubs.get(a).club.force || 0));
  let size = 1;
  while (size < seeded.length) size *= 2;
  const totalRounds = Math.max(1, Math.log2(size));
  const matches = [];
  for (let i = 0; i < size / 2; i++) {
    const home = seeded[i] || null;
    const away = seeded[size - 1 - i] || null;
    if (!home && !away) continue;
    matches.push({
      id: `${id}-r0-m${i}`, home, away,
      hg: null, ag: null, pens: null,
      winner: home && !away ? home : (!home && away ? away : null),
    });
  }
  // Les tours tombent entre les journées 3 et 20 du monde.
  const schedule = [];
  for (let i = 0; i < totalRounds; i++) {
    schedule.push(totalRounds === 1 ? 20
      : Math.round(3 + (17 * i) / (totalRounds - 1)));
  }
  return {
    id, nom, type, participants: seeded,
    rounds: [{ label: roundLabel(matches.length), matches }],
    nextRound: 0, schedule, winner: null, seed,
  };
}

function europeParticipants(world, leagues, previousTables) {
  const clubs = clubMap(leagues);
  const ranked = {};
  for (const leagueId of EUROPE_LEAGUE_IDS) {
    const ids = (world.compositions && world.compositions[leagueId]) || [];
    if (previousTables && previousTables[leagueId]) {
      const table = previousTables[leagueId];
      ranked[leagueId] = [...ids].sort((a, b) => {
        const sa = table[a] || emptyStats(), sb = table[b] || emptyStats();
        return sb[6] - sa[6] || (sb[4] - sb[5]) - (sa[4] - sa[5]) || sb[4] - sa[4];
      });
    } else {
      ranked[leagueId] = [...ids].sort((a, b) =>
        (clubs.get(b)?.club.force || 0) - (clubs.get(a)?.club.force || 0));
    }
  }
  const taken = new Set();
  const comps = [[], [], []];
  for (let tier = 0; tier < 3; tier++) {
    for (const leagueId of EUROPE_LEAGUE_IDS) {
      let spots = EUROPE_SPOTS[leagueId][tier];
      for (const cid of ranked[leagueId]) {
        if (!spots) break;
        if (taken.has(cid)) continue;
        taken.add(cid); comps[tier].push(cid); spots--;
      }
    }
    // Complète à 32 avec les meilleurs restants des grandes ligues.
    if (comps[tier].length < 32) {
      const rest = EUROPE_LEAGUE_IDS.flatMap((lid) => ranked[lid])
        .filter((cid) => !taken.has(cid))
        .sort((a, b) => (clubs.get(b)?.club.force || 0) - (clubs.get(a)?.club.force || 0));
      for (const cid of rest) {
        if (comps[tier].length >= 32) break;
        taken.add(cid); comps[tier].push(cid);
      }
    }
  }
  return comps;
}

// Étape 9 (rythme de Dawells) : tous les 5 matchs joués, un mois
// passe dans le monde — matchs simulés compris. À chaque fin de mois :
// actualisation des meilleurs buteurs et cérémonie des récompenses
// (joueur, jeune joueur et entraîneur du mois, calculés dans app.js
// avec la base joueurs, historique conservé dans monthlyAwards).
export const ROUNDS_PER_MONTH = 5;
export const MONTH_NAMES = ["Août", "Septembre", "Octobre", "Novembre",
  "Décembre", "Janvier", "Février", "Mars", "Avril", "Mai"];
export function monthOfRound(round) {
  // round = journées déjà jouées. Mois 1 : journées 1-5, etc.
  const index = Math.max(0, Math.floor((Math.max(1, round) - 1) / ROUNDS_PER_MONTH));
  return { index, numero: index + 1,
    nom: MONTH_NAMES[index % MONTH_NAMES.length],
    fromRound: index * ROUNDS_PER_MONTH + 1,
    toRound: (index + 1) * ROUNDS_PER_MONTH };
}
export function nextCeremonyRound(round) {
  return (Math.floor(round / ROUNDS_PER_MONTH) + 1) * ROUNDS_PER_MONTH;
}

export function createWorld(leagues, career, options = {}) {
  const compositions = options.compositions ||
    Object.fromEntries(leagues.map((l) => [l.id, l.clubs.map((c) => c.id)]));
  const world = {
    version: 1,
    season: career.season || 1,
    round: 0,
    completed: false,
    compositions,
    tables: {},
    lastResults: {},
    competitions: [],
    selections: [],
    internationalWindows: [],
    internationalCompetitions: [],
    internationalHistory: options.internationalHistory || [],
    nationalForm: options.nationalForm || {},
    news: [],
    // Scores finaux de chaque journée, par ligue : dévoilés à Dawells
    // uniquement à la fin de son match, et base des buteurs/cérémonies.
    resultsByRound: {},
    monthlyAwards: options.monthlyAwards || [],
    // Scores réels de la ligue du joueur (2026-12-23) : ajustements
    // de classement historisés + instantanés buteurs/passeurs saisis.
    realLeague: options.realLeague
      ? JSON.parse(JSON.stringify(options.realLeague))
      : { leagueId: null, manualOrder: null, adjustments: [],
          scorers: { snapshots: {}, history: [] } },
    history: options.history || [],
    pendingReview: null,
    trophyAchieved: false,
  };
  for (const league of leagues) {
    world.tables[league.id] = {};
    for (const cid of compositions[league.id] || []) {
      world.tables[league.id][cid] = emptyStats();
    }
  }
  const seed = `${career.id}-s${world.season}`;
  for (const leagueId of EUROPE_LEAGUE_IDS) {
    const participants = [...(compositions[leagueId] || []),
      ...(EUROPE_D2[leagueId] ? compositions[EUROPE_D2[leagueId]] || [] : [])];
    world.competitions.push(makeCompetition(
      `coupe-${leagueId}`, CUP_NAMES[leagueId], "coupe", participants, leagues, seed));
  }
  const [ldc, europa, conference] =
    europeParticipants(world, leagues, options.previousTables || null);
  world.competitions.push(makeCompetition("ldc", "Ligue des Champions", "europe", ldc, leagues, seed));
  world.competitions.push(makeCompetition("europa", "Europa League", "europe", europa, leagues, seed));
  world.competitions.push(makeCompetition("conference", "Conférence League", "europe", conference, leagues, seed));
  // Calendrier international de la saison (trêves + grands tournois).
  const calendar = internationalCalendar(seasonStartYearOf(career));
  world.internationalWindows = calendar.filter((e) => e.type === "treve")
    .map((e) => ({ ...e, status: "a-venir", results: [], calledPlayerKeys: [] }));
  world.internationalCompetitions = calendar
    .filter((e) => e.type === "tournoi")
    .map((e) => makeNationalCompetition(e, seed));
  return world;
}

function pushNews(world, icon, text) {
  world.news.unshift({ season: world.season, round: world.round, icon, text });
  world.news = world.news.slice(0, 80);
}

function checkTrophy(career, leagues) {
  const world = career.world;
  if (!world || world.trophyAchieved || career.scenarioId !== "defi") return;
  const myId = career.club.clubId;
  if (!myId) return;
  const target = career.trophyTarget || "championnat";
  let won = false, label = "";
  if (target === "championnat" && world.completed) {
    const lid = clubLeagueId(world, myId);
    const status = realLeagueStatus(career);
    const settled = !status || !status.pending ||
      (world.realLeague.adjustments || []).some((a) =>
        !a.cancelled && a.phase === "fin");
    won = settled && lid && standings(world, leagues, lid)[0]?.clubId === myId;
    label = "le championnat";
  } else if (target === "coupe") {
    const comp = world.competitions.find((c) => c.type === "coupe" && c.winner === myId);
    won = Boolean(comp); label = comp ? comp.nom : "la coupe";
  } else {
    const comp = world.competitions.find((c) => c.id === target && c.winner === myId);
    won = Boolean(comp); label = comp ? comp.nom : target;
  }
  if (won) {
    world.trophyAchieved = true;
    if (career.mercato) {
      career.mercato.fans = Math.min(100, (career.mercato.fans ?? 55) + 15);
      career.mercato.confidenceDelta = (career.mercato.confidenceDelta || 0) + 15;
    }
    pushNews(world, "🏆", `DÉFI RÉUSSI : ${career.club.name} remporte ${label} ! Le club rêvait de ce trophée.`);
  }
}

function playCompetitionRound(career, leagues, comp, userCupResult = null) {
  const world = career.world;
  const clubs = clubMap(leagues);
  const round = comp.rounds[comp.nextRound];
  if (!round) return;
  const rng = seededRng(`${comp.seed}-${comp.id}-r${comp.nextRound}`);
  for (const match of round.matches) {
    if (match.winner || !match.home || !match.away) continue;
    const homeLeague = clubLeagueId(world, match.home);
    const awayLeague = clubLeagueId(world, match.away);
    // Coupe du joueur (2026-12-23) : s'il a joué ce match de coupe
    // dans eFootball et saisi son score, c'est SON score qui compte ;
    // tout le reste de la coupe est simulé. Neutralité intacte :
    // aucun bonus pour son club dans les matchs simulés.
    const mineCup = userCupResult && !userCupResult.used &&
      (match.home === career.club.clubId || match.away === career.club.clubId) &&
      (match.home === userCupResult.opponentClubId ||
       match.away === userCupResult.opponentClubId);
    let hg, ag;
    if (mineCup) {
      userCupResult.used = true;
      const homeIsMine = match.home === career.club.clubId;
      hg = homeIsMine ? userCupResult.scoreFor : userCupResult.scoreAgainst;
      ag = homeIsMine ? userCupResult.scoreAgainst : userCupResult.scoreFor;
      match.source = "reel";
    } else {
      [hg, ag] = simulateScore(
        clubs.get(match.home)?.club, clubs.get(match.away)?.club,
        homeLeague ? world.tables[homeLeague]?.[match.home] : null,
        awayLeague ? world.tables[awayLeague]?.[match.away] : null, rng);
      match.source = "simule";
    }
    match.hg = hg; match.ag = ag;
    if (hg === ag) {
      const homeEdge = 0.5 + ((clubs.get(match.home)?.club.force || 2.5) -
        (clubs.get(match.away)?.club.force || 2.5)) * 0.06;
      const homeWinsPens = rng() < homeEdge;
      match.pens = homeWinsPens ? [4, 2] : [2, 4];
      match.winner = homeWinsPens ? match.home : match.away;
    } else {
      match.winner = hg > ag ? match.home : match.away;
    }
    if (match.home === career.club.clubId || match.away === career.club.clubId) {
      const mine = match.winner === career.club.clubId;
      pushNews(world, mine ? "🎉" : "😞",
        `${comp.nom} (${round.label}) : ${clubs.get(match.home)?.club.nom} ${hg}–${ag}` +
        `${match.pens ? ` (${match.pens[0]}–${match.pens[1]} t.a.b.)` : ""} ${clubs.get(match.away)?.club.nom}` +
        (match.source === "reel"
          ? ` — ton résultat saisi : ${mine ? "ton club passe." : "ton club est éliminé."}`
          : ` — ${mine ? "ton club passe, sans que tu aies eu la main dessus." : "ton club est éliminé, résultat simulé par la forme des équipes."}`));
    }
  }
  comp.nextRound++;
  const winners = round.matches.map((m) => m.winner).filter(Boolean);
  if (winners.length === 1) {
    comp.winner = winners[0];
    pushNews(world, "🏆",
      `${comp.nom} : ${clubs.get(comp.winner)?.club.nom} remporte le trophée !`);
  } else if (winners.length > 1) {
    const matches = [];
    for (let i = 0; i < winners.length; i += 2) {
      matches.push({ id: `${comp.id}-r${comp.nextRound}-m${i / 2}`,
        home: winners[i], away: winners[i + 1] || null,
        hg: null, ag: null, pens: null, winner: winners[i + 1] ? null : winners[i] });
    }
    comp.rounds.push({ label: roundLabel(matches.length), matches });
  }
  checkTrophy(career, leagues);
}

/* ---------- Compétitions internationales simulées (étape 8) ----------
   Trêves FIFA et grands tournois (Coupe du Monde, Euro, Copa América,
   CAN, Coupe d'Asie, Gold Cup, Ligue des Nations) aux dates de leur
   calendrier. Les sélectionnés de l'effectif de Dawells sont
   indisponibles pendant la fenêtre/le tournoi — surtout pénalisant si
   son petit club joue un amical ou un autre match à ce moment-là — et
   reviennent avec une humeur selon les résultats de leur sélection :
   contents après un bon parcours, fâchés après une élimination.
   L'humeur pèse légèrement et temporairement sur le moral du
   vestiaire, les fans et la confiance. Aucune gestion d'équipe
   nationale : tout est simulé selon force + forme des nations. */

function nationalFormPoints(world, nation) {
  return formPoints(world.nationalForm && world.nationalForm[nation]);
}
function nationalForce(world, nation) {
  const team = NATIONAL_BY_NAME.get(nation);
  const base = team ? team.force : 3;
  return base + (nationalFormPoints(world, nation) - 7.5) * 0.04;
}
function recordNationalResult(world, nation, gf, ga) {
  if (!world.nationalForm) world.nationalForm = {};
  const r = gf > ga ? "V" : gf < ga ? "D" : "N";
  world.nationalForm[nation] = ((world.nationalForm[nation] || "") + r).slice(-5);
}
function simulateNationalScore(world, home, away, rng) {
  const diff = nationalForce(world, home) - nationalForce(world, away);
  const homeLambda = Math.max(0.2, Math.min(3.6, 1.35 + diff * 0.75));
  const awayLambda = Math.max(0.15, Math.min(3.2, 1.2 - diff * 0.7));
  return [poisson(rng, homeLambda), poisson(rng, awayLambda)];
}

function qualifiedNations(event, seed) {
  const rng = seededRng(`${seed}-${event.id}-qualifs`);
  const scored = NATIONAL_TEAMS.map((n) => ({
    ...n, score: n.force + rng() * 0.55,
  })).sort((a, b) => b.score - a.score);
  const pick = (confed, count, into) => {
    for (const n of scored) {
      if (into.length >= count) break;
      if (n.confed === confed && !into.includes(n.nom)) into.push(n.nom);
    }
  };
  const out = [];
  if (event.slug === "coupe-du-monde") {
    // Quotas simplifiés par confédération, 32 nations.
    const quotas = [["Europe", 12], ["Amérique du Sud", 6], ["Afrique", 6],
      ["Amérique du Nord", 5], ["Asie", 3]];
    for (const [confed, count] of quotas) {
      const before = out.length;
      pick(confed, before + count, out);
    }
  } else if (event.slug === "copa-america") {
    pick("Amérique du Sud", 10, out);
    for (const guest of ["États-Unis", "Mexique"]) {
      if (!out.includes(guest)) out.push(guest);
    }
  } else {
    pick(event.confed, event.size, out);
  }
  return out.slice(0, event.size);
}

function makeNationalCompetition(event, seed) {
  const participants = qualifiedNations(event, seed)
    .sort((a, b) => (NATIONAL_BY_NAME.get(b)?.force || 0) -
      (NATIONAL_BY_NAME.get(a)?.force || 0));
  let size = 1;
  while (size < participants.length) size *= 2;
  const matches = [];
  for (let i = 0; i < size / 2; i++) {
    const home = participants[i] || null;
    const away = participants[size - 1 - i] || null;
    if (!home && !away) continue;
    matches.push({
      id: `${event.id}-r0-m${i}`, home, away, hg: null, ag: null, pens: null,
      winner: home && !away ? home : (!home && away ? away : null),
    });
  }
  return {
    id: event.id, slug: event.slug, nom: `${event.nom} ${event.end.slice(0, 4)}`,
    type: "international", confed: event.confed, timing: event.timing,
    start: event.start, end: event.end, round: event.round,
    participants, rounds: [{ label: roundLabel(matches.length), matches }],
    nextRound: 0, winner: null, status: "a-venir", seed,
    stageByNation: {}, effectsApplied: false,
  };
}

// Migration douce : un monde créé avant l'ajout international reçoit
// son calendrier sans être réinitialisé. Les événements déjà passés
// sont marqués terminés (tournoi d'hiver passé : simulé pour le
// palmarès, sans effet rétroactif sur les joueurs).
export function ensureInternationalWorld(career) {
  const world = career && career.world;
  if (!world) return false;
  let changed = false;
  if (!world.nationalForm) { world.nationalForm = {}; changed = true; }
  if (!Array.isArray(world.internationalHistory)) {
    world.internationalHistory = []; changed = true;
  }
  const calendar = internationalCalendar(seasonStartYearOf(career));
  if (!Array.isArray(world.internationalWindows)) {
    world.internationalWindows = calendar.filter((e) => e.type === "treve")
      .map((e) => ({ ...e, status: world.round >= e.round ? "terminee" : "a-venir",
        results: [], calledPlayerKeys: [] }));
    changed = true;
  }
  if (!Array.isArray(world.internationalCompetitions)) {
    const seed = `${career.id}-s${world.season}`;
    world.internationalCompetitions = calendar
      .filter((e) => e.type === "tournoi")
      .map((e) => {
        const comp = makeNationalCompetition(e, seed);
        if (e.timing === "hiver" && world.round >= e.round && !world.completed) {
          playNationalCompetition(career, comp, { silent: true });
          comp.effectsApplied = true;
        }
        return comp;
      });
    changed = true;
  }
  if (!Array.isArray(world.selections)) { world.selections = []; changed = true; }
  return changed;
}

function playNationalCompetition(career, comp, options = {}) {
  const world = career.world;
  if (!world.nationalForm) world.nationalForm = {};
  comp.status = "en-cours";
  while (!comp.winner && comp.rounds[comp.nextRound]) {
    const round = comp.rounds[comp.nextRound];
    const rng = seededRng(`${comp.seed}-${comp.id}-r${comp.nextRound}`);
    for (const match of round.matches) {
      if (match.winner || !match.home || !match.away) continue;
      const [hg, ag] = simulateNationalScore(world, match.home, match.away, rng);
      match.hg = hg; match.ag = ag;
      if (hg === ag) {
        const edge = 0.5 + (nationalForce(world, match.home) -
          nationalForce(world, match.away)) * 0.06;
        const homeWins = rng() < edge;
        match.pens = homeWins ? [4, 2] : [2, 4];
        match.winner = homeWins ? match.home : match.away;
      } else {
        match.winner = hg > ag ? match.home : match.away;
      }
      recordNationalResult(world, match.home, hg, ag);
      recordNationalResult(world, match.away, ag, hg);
      const loser = match.winner === match.home ? match.away : match.home;
      comp.stageByNation[loser] = round.label;
    }
    comp.nextRound++;
    const winners = round.matches.map((m) => m.winner).filter(Boolean);
    if (winners.length === 1) {
      comp.winner = winners[0];
      comp.stageByNation[comp.winner] = "Vainqueur";
      const final = round.matches[0];
      const finalist = final.winner === final.home ? final.away : final.home;
      if (finalist) comp.stageByNation[finalist] = "Finale";
    } else if (winners.length > 1) {
      const matches = [];
      for (let i = 0; i < winners.length; i += 2) {
        matches.push({ id: `${comp.id}-r${comp.nextRound}-m${i / 2}`,
          home: winners[i], away: winners[i + 1] || null,
          hg: null, ag: null, pens: null,
          winner: winners[i + 1] ? null : winners[i] });
      }
      comp.rounds.push({ label: roundLabel(matches.length), matches });
    }
  }
  comp.status = "terminee";
  if (!options.silent) {
    pushNews(world, "🌍", `${comp.nom} : ${comp.winner} remporte le trophée !`);
  }
  return comp;
}

export function moodLabel(value) {
  if (value >= 3) return "🤩 héros national";
  if (value === 2) return "😄 euphorique";
  if (value === 1) return "🙂 content";
  if (value === 0) return "😐 neutre";
  if (value === -1) return "😠 fâché";
  return "😡 très fâché";
}
// Moral du vestiaire : moyenne des humeurs encore actives.
export function teamMorale(career) {
  const world = career && career.world;
  const active = (career.squad || []).filter((p) =>
    Number.isFinite(p.moodValue) && p.moodValue !== 0 &&
    (p.moodSeason > career.season ||
      (p.moodSeason === career.season &&
        (!world || (p.moodUntilRound || 0) >= world.round))));
  if (!active.length) return { value: 0, label: "😐 vestiaire neutre", players: [] };
  const value = Math.round(
    (active.reduce((sum, p) => sum + p.moodValue, 0) / active.length) * 10) / 10;
  const label = value >= 1.5 ? "😄 vestiaire euphorique"
    : value > 0.3 ? "🙂 vestiaire content"
    : value < -1.5 ? "😡 vestiaire en colère"
    : value < -0.3 ? "😠 vestiaire fâché" : "😐 vestiaire partagé";
  return { value, label, players: active };
}

function clubContext(career, leagues) {
  const clubs = clubMap(leagues);
  const found = career.club.clubId ? clubs.get(career.club.clubId) : null;
  const leagueId = career.world && career.club.clubId
    ? clubLeagueId(career.world, career.club.clubId) : null;
  const league = leagueId ? leagueMap(leagues).get(leagueId) : found?.league;
  const force = found?.club.force || 2.5;
  // Petit club : D2, force faible ou club libre. Il joue plus souvent
  // pendant les trêves (amicaux, compétitions qui ne s'arrêtent pas),
  // donc l'indisponibilité des sélectionnés y est plus probable.
  const smallClub = !found || (league && league.division === 2) || force <= 3.2;
  return { club: found?.club || null, league: league || null, force, smallClub };
}

function chooseCalledPlayers(career, leagues, event, nationsSet = null) {
  const ctx = clubContext(career, leagues);
  const eligible = (career.squad || []).filter((p) =>
    p.nat && NATIONAL_BY_NAME.has(p.nat) &&
    (!nationsSet || nationsSet.has(p.nat)));
  if (!eligible.length) return [];
  const scored = eligible.map((player) => {
    const rng = seededRng(
      `${career.id}-${event.id}-appel-${player.key}`);
    const nationForce = NATIONAL_BY_NAME.get(player.nat).force;
    let chance = 0.42
      + (player.shirt && player.shirt <= 11 ? 0.25 : 0)
      + (player.age && player.age >= 20 && player.age <= 32 ? 0.1 : 0)
      + (ctx.force - 3) * 0.06
      - (nationForce - 3.5) * 0.08
      - (ctx.smallClub ? 0.07 : 0);
    chance = Math.max(0.08, Math.min(0.92, chance));
    return { player, called: rng() < chance, score: chance + rng() * 0.2 };
  }).sort((a, b) => b.score - a.score);
  let called = scored.filter((x) => x.called).slice(0, 12)
    .map((x) => x.player);
  // Un effectif avec des internationaux en voit presque toujours
  // partir quelques-uns : au moins 2 en trêve, 1 en tournoi.
  const minimum = Math.min(event.type === "treve" ? 2 : 1, eligible.length);
  if (called.length < minimum) {
    called = scored.slice(0, minimum).map((x) => x.player);
  }
  return called;
}

function applySelectionEffects(career, leagues, event, called, outcomeByNation) {
  const world = career.world;
  const ctx = clubContext(career, leagues);
  const rng = seededRng(`${career.id}-${event.id}-retours`);
  const isTournament = event.type === "tournoi" || event.type === "international";
  const summer = isTournament && event.timing === "ete";
  let moodSum = 0;
  const records = [];
  for (const player of called) {
    const outcome = outcomeByNation[player.nat] || {};
    const mood = Number.isFinite(outcome.mood) ? outcome.mood : 0;
    moodSum += mood;
    player.fatigue = Math.min(100,
      (player.fatigue || 0) + (isTournament ? 25 : 12));
    let injured = false;
    if (rng() < (isTournament ? 0.06 : 0.03)) {
      injured = true;
      player.injuredUntilRound = summer ? 1 : world.round + 2;
    }
    player.moodValue = mood;
    player.moodLabel = moodLabel(mood);
    player.moodReason = outcome.reason || event.nom;
    player.moodSeason = summer ? world.season + 1 : world.season;
    player.moodUntilRound = summer ? 3 : world.round + 4;
    player.unavailableFromDate = event.start;
    player.unavailableUntilDate = event.end;
    player.unavailableReason = event.nom;
    player.unavailableSeason = summer ? world.season + 1 : world.season;
    player.unavailableUntilRound = summer ? 1 : world.round + 1;
    const record = {
      id: `${event.id}-${player.key}`,
      season: world.season, round: world.round,
      eventId: event.id, eventName: event.nom, eventType: isTournament ? "tournoi" : event.type,
      start: event.start, end: event.end,
      unavailableFrom: event.start, unavailableUntil: event.end,
      nation: player.nat, playerKey: player.key, playerName: player.name,
      clubName: career.club.name, injured,
      nationResults: outcome.results || [],
      stage: outcome.stage || null,
      mood, moodLabel: moodLabel(mood), moodReason: player.moodReason,
      status: "rentré",
    };
    records.push(record);
    if (injured) {
      pushNews(world, "🚑",
        `${player.name} revient blessé de sélection (${player.nat}, ${event.nom}) : repos forcé.`);
    }
  }
  world.selections = [...records, ...(world.selections || [])].slice(0, 160);
  if (career.mercato && called.length) {
    const fansDelta = Math.max(-4, Math.min(5,
      Math.round(called.length / 2) + Math.round(moodSum / 2)));
    career.mercato.fans = Math.max(0, Math.min(100,
      (career.mercato.fans ?? 55) + fansDelta));
    career.mercato.confidenceDelta =
      (career.mercato.confidenceDelta || 0) +
      Math.max(-2, Math.min(3, Math.round(moodSum / 3)));
  }
  if (called.length) {
    const byNation = {};
    for (const p of called) (byNation[p.nat] ||= []).push(p.name);
    const summary = Object.entries(byNation)
      .map(([nation, names]) => `${nation} : ${names.join(", ")}`).join(" · ");
    const moods = records.map((r) => `${r.playerName} ${r.moodLabel}`).join(", ");
    pushNews(world, "🌍",
      `${event.nom} (${event.start} → ${event.end}) : ${called.length} joueur${called.length > 1 ? "s" : ""} de ton effectif sélectionné${called.length > 1 ? "s" : ""}. ${summary}. ` +
      `Indisponibles pour tout match de club pendant cette période${ctx.smallClub ? " — et ton petit club joue plus souvent pendant les trêves, attention aux amicaux" : ""}. ` +
      `Humeur au retour : ${moods}.`);
  }
  return records;
}

function simulateInternationalBreak(career, leagues, event) {
  const world = career.world;
  const called = chooseCalledPlayers(career, leagues, event);
  // Deux matchs par nation pendant la trêve, adversaires de la même
  // confédération, résultats selon force + forme.
  const summary = {};
  const results = [];
  for (let matchday = 0; matchday < 2; matchday++) {
    const rng = seededRng(`${career.id}-${event.id}-j${matchday}`);
    const byConfed = {};
    for (const n of NATIONAL_TEAMS) (byConfed[n.confed] ||= []).push(n.nom);
    for (const nations of Object.values(byConfed)) {
      const shuffled = [...nations]
        .map((nom) => ({ nom, k: rng() })).sort((a, b) => a.k - b.k)
        .map((x) => x.nom);
      for (let i = 0; i + 1 < shuffled.length; i += 2) {
        const home = shuffled[i], away = shuffled[i + 1];
        const [hg, ag] = simulateNationalScore(world, home, away, rng);
        recordNationalResult(world, home, hg, ag);
        recordNationalResult(world, away, ag, hg);
        results.push({ home, away, hg, ag });
        for (const [nation, gf, ga] of [[home, hg, ag], [away, ag, hg]]) {
          const s = summary[nation] ||= { points: 0, gf: 0, ga: 0, results: [] };
          s.points += gf > ga ? 3 : gf === ga ? 1 : 0;
          s.gf += gf; s.ga += ga;
          s.results.push(`${nation} ${gf}–${ga} ${nation === home ? away : home}`);
        }
      }
    }
  }
  const outcomeByNation = {};
  for (const [nation, s] of Object.entries(summary)) {
    const mood = s.points >= 6 ? 2 : s.points === 4 ? 1
      : s.points === 3 ? 0 : s.points >= 1 ? -1 : -2;
    outcomeByNation[nation] = {
      mood, results: s.results,
      reason: `${event.nom} : ${s.points} pts en 2 matchs (${s.results.join(" · ")})`,
    };
  }
  event.status = "terminee";
  event.results = results;
  event.calledPlayerKeys = called.map((p) => p.key);
  applySelectionEffects(career, leagues, event, called, outcomeByNation);
}

function tournamentMood(comp, nation) {
  const stage = comp.stageByNation[nation];
  const size = comp.participants.length;
  if (comp.winner === nation) return 3;
  if (stage === "Finale") return 2;
  if (stage === "Demi-finales") return size >= 16 ? 2 : 1;
  if (stage === "Quarts de finale") return size >= 16 ? 1 : size >= 12 ? 0 : -1;
  if (stage === "Huitièmes de finale") return size >= 32 ? 0 : -1;
  return -2;
}

// Tournoi d'été : les convocations partent à la fin de la saison
// (journée 20), les joueurs sont indisponibles en juin-juillet, et le
// tournoi se joue au bilan de saison. L'humeur arrive au retour.
function announceSummerTournament(career, leagues, comp) {
  const world = career.world;
  if (comp.status !== "a-venir") return;
  const called = chooseCalledPlayers(career, leagues, comp,
    new Set(comp.participants));
  comp.status = "convocations";
  comp.calledPlayerKeys = called.map((p) => p.key);
  const records = called.map((player) => {
    player.unavailableFromDate = comp.start;
    player.unavailableUntilDate = comp.end;
    player.unavailableReason = comp.nom;
    player.unavailableSeason = world.season + 1;
    player.unavailableUntilRound = 1;
    return {
      id: `${comp.id}-${player.key}`,
      season: world.season, round: world.round,
      eventId: comp.id, eventName: comp.nom, eventType: "tournoi",
      start: comp.start, end: comp.end,
      unavailableFrom: comp.start, unavailableUntil: comp.end,
      nation: player.nat, playerKey: player.key, playerName: player.name,
      clubName: career.club.name, injured: false,
      nationResults: [], stage: null, mood: null,
      moodLabel: "⏳ en sélection", moodReason: comp.nom,
      status: "en sélection",
    };
  });
  world.selections = [...records, ...(world.selections || [])].slice(0, 160);
  if (called.length) {
    const ctx = clubContext(career, leagues);
    pushNews(world, "🌍",
      `${comp.nom} (${comp.start} → ${comp.end}) : ${called.length} joueur${called.length > 1 ? "s" : ""} de ton effectif convoqué${called.length > 1 ? "s" : ""} (${called.map((p) => `${p.name} (${p.nat})`).join(", ")}). ` +
      `Indisponibles pour tes amicaux et matchs de préparation jusqu'au ${comp.end}${ctx.smallClub ? " — ton petit club joue pendant que les sélections sont parties, prépare-toi" : ""}.`);
  }
}

function finalizeTournamentSelections(career, leagues, comp) {
  const world = career.world;
  if (comp.effectsApplied) return;
  comp.effectsApplied = true;
  const pending = (world.selections || []).filter((r) =>
    r.eventId === comp.id && r.status === "en sélection");
  let called;
  if (pending.length) {
    const byKey = new Map((career.squad || []).map((p) => [p.key, p]));
    called = pending.map((r) => byKey.get(r.playerKey)).filter(Boolean);
    world.selections = world.selections.filter((r) => !pending.includes(r));
  } else {
    called = chooseCalledPlayers(career, leagues, comp,
      new Set(comp.participants));
  }
  const outcomeByNation = {};
  for (const nation of comp.participants) {
    const stage = comp.stageByNation[nation] || "Phase de groupes";
    outcomeByNation[nation] = {
      mood: tournamentMood(comp, nation),
      stage,
      results: [`${comp.nom} : ${stage === "Vainqueur" ? "🏆 vainqueur" : `éliminé en ${stage.toLowerCase()}`}`],
      reason: `${comp.nom} : ${stage === "Vainqueur" ? "🏆 vainqueur du tournoi" : `parcours arrêté en ${stage.toLowerCase()}`}`,
    };
  }
  applySelectionEffects(career, leagues, comp, called, outcomeByNation);
}

function runInternationalEvents(career, leagues) {
  const world = career.world;
  ensureInternationalWorld(career);
  for (const event of world.internationalWindows) {
    if (event.status === "a-venir" && world.round >= event.round) {
      simulateInternationalBreak(career, leagues, event);
    }
  }
  for (const comp of world.internationalCompetitions) {
    if (comp.timing === "hiver" && comp.status === "a-venir" &&
        world.round >= comp.round) {
      playNationalCompetition(career, comp);
      finalizeTournamentSelections(career, leagues, comp);
    } else if (comp.timing === "ete" && comp.status === "a-venir" &&
        world.round >= 20) {
      announceSummerTournament(career, leagues, comp);
    }
  }
  // Fin d'indisponibilité : le joueur redevient utilisable après la
  // journée de retour (l'humeur, elle, dure encore quelques journées).
  for (const p of career.squad || []) {
    if (p.unavailableReason &&
        (p.unavailableSeason < world.season ||
          (p.unavailableSeason === world.season &&
            world.round > (p.unavailableUntilRound || 0)))) {
      p.unavailableFromDate = null;
      p.unavailableUntilDate = null;
      p.unavailableReason = null;
      p.unavailableSeason = null;
      p.unavailableUntilRound = null;
    }
  }
}

export function nextInternationalEvent(career) {
  const world = career && career.world;
  if (!world) return null;
  ensureInternationalWorld(career);
  const upcoming = [
    ...(world.internationalWindows || [])
      .filter((e) => e.status === "a-venir")
      .map((e) => ({ ...e, kind: "treve" })),
    ...(world.internationalCompetitions || [])
      .filter((c) => c.status === "a-venir" || c.status === "convocations")
      .map((c) => ({ ...c, kind: "tournoi" })),
  ].sort((a, b) => a.start.localeCompare(b.start));
  return upcoming[0] || null;
}

// Conflit entre un match de club de Dawells et les sélections :
// joueurs confirmés indisponibles (date du match dans la fenêtre, ou
// amical/autre match sans date pendant l'indisponibilité) et joueurs
// seulement susceptibles d'être appelés si la date tombe dans une
// fenêtre future. Un petit club joue plus souvent pendant les trêves :
// le conflit y est signalé comme très probable, alors qu'un gros club
// voit son championnat officiel normalement en pause (mais pas ses
// amicaux).
export function internationalClashForMatch(career, leagues, match) {
  const empty = { players: [], potentialPlayers: [], smallClub: false,
    isFriendly: false, officialProtected: false, message: "" };
  if (!career || !match || match.played) return empty;
  ensureInternationalWorld(career);
  const world = career.world;
  const ctx = clubContext(career, leagues);
  const isFriendly = /amical|friendly|préparation|preparation/i
    .test(match.competition || "");
  const date = match.date || null;
  const inRange = (start, end) => date && start && end &&
    date >= start && date <= end;
  const players = (career.squad || []).filter((p) => {
    if (!p.unavailableReason) return false;
    if (date) return inRange(p.unavailableFromDate, p.unavailableUntilDate);
    const active = p.unavailableSeason > career.season ||
      (p.unavailableSeason === career.season && world &&
        (p.unavailableUntilRound || 0) >= world.round);
    return active && (isFriendly || ctx.smallClub);
  });
  let potentialPlayers = [];
  if (date && world) {
    const events = [
      ...(world.internationalWindows || []),
      ...(world.internationalCompetitions || []),
    ].filter((e) => inRange(e.start, e.end) &&
      (e.status === "a-venir" || e.status === "convocations"));
    if (events.length) {
      const nations = new Set();
      let allNations = false;
      for (const e of events) {
        if (e.type === "treve") allNations = true;
        else (e.participants || []).forEach((n) => nations.add(n));
      }
      potentialPlayers = (career.squad || []).filter((p) =>
        p.nat && NATIONAL_BY_NAME.has(p.nat) &&
        (allNations || nations.has(p.nat)) &&
        !players.includes(p));
    }
  }
  const officialProtected = !isFriendly && !ctx.smallClub && players.length > 0;
  let message = "";
  if (players.length) {
    message = officialProtected
      ? "Sélectionnés indisponibles : le championnat officiel est normalement en pause pendant la trêve, mais ne les utilise pas si tu joues ce match à cette date."
      : ctx.smallClub
        ? "Sélectionnés indisponibles : ton petit club joue pendant que les sélections sont en équipe nationale, c'est le piège classique. Ne les utilise pas dans ce match."
        : "Sélectionnés indisponibles pour ce match (amical ou autre match pendant la fenêtre internationale). Ne les utilise pas.";
  } else if (potentialPlayers.length) {
    message = "Date en pleine fenêtre internationale : ces joueurs risquent d'être sélectionnés et indisponibles.";
  }
  return { players, potentialPlayers, smallClub: ctx.smallClub,
    isFriendly, officialProtected, message };
}

// Une journée du monde : tous les championnats jouent, coupes et Europe
// avancent si un tour tombe, sélections aux journées prévues.
// userResult (optionnel) : { opponentClubId, venue, scoreFor, scoreAgainst }
// — le résultat saisi par Dawells remplace la simulation de son match.
export function advanceWorldDay(career, leagues, userResult = null) {
  const world = career.world;
  if (!world || world.completed) return world;
  ensureRealLeagueData(career);
  // Un match contre soi-même (saisie libre) ne compte pas comme un
  // résultat de championnat.
  if (userResult && career.club.clubId &&
      userResult.opponentClubId === career.club.clubId) {
    userResult = null;
  }
  const clubs = clubMap(leagues);
  world.round++;
  const round = world.round;
  const myClubId = career.club.clubId;
  const myLeagueId = myClubId ? clubLeagueId(world, myClubId) : null;
  // Match de championnat du joueur : adversaire dans sa ligue et pas
  // un match de coupe/libre saisi au calendrier.
  const leagueMatch = Boolean(userResult && myClubId &&
    userResult.isLeagueMatch !== false &&
    userResult.opponentClubId &&
    (world.compositions[myLeagueId] || []).includes(userResult.opponentClubId));
  const userCupResult = userResult && !leagueMatch &&
      userResult.isLeagueMatch === false
    ? { ...userResult, used: false } : null;

  for (const league of leagues) {
    const ids = world.compositions[league.id] || [];
    if (ids.length < 2) continue;
    const table = world.tables[league.id] ||
      (world.tables[league.id] = Object.fromEntries(ids.map((id) => [id, emptyStats()])));
    const results = [];
    if (league.id === myLeagueId && myClubId) {
      // SA ligue : jamais simulée. Son match compte avec son score
      // saisi ; tous les autres matchs de la journée attendent les
      // vrais scores, affichés « score réel à saisir ».
      if (leagueMatch) {
        const oppId = userResult.opponentClubId;
        const homeId = userResult.venue === "exterieur" ? oppId : myClubId;
        const awayId = userResult.venue === "exterieur" ? myClubId : oppId;
        const hg = userResult.venue === "exterieur" ? userResult.scoreAgainst : userResult.scoreFor;
        const ag = userResult.venue === "exterieur" ? userResult.scoreFor : userResult.scoreAgainst;
        applyToStats(table[myClubId], userResult.scoreFor, userResult.scoreAgainst);
        applyToStats(table[oppId], userResult.scoreAgainst, userResult.scoreFor);
        results.push({ h: homeId, a: awayId, hg, ag, mine: true, source: "reel" });
        const rest = ids.filter((id) => id !== myClubId && id !== oppId);
        for (const [h, a] of pairingsForRound(rest, round - 1)) {
          results.push({ h, a, hg: null, ag: null, source: "a-saisir" });
        }
      } else {
        for (const [h, a] of pairingsForRound(ids, round - 1)) {
          results.push({ h, a, hg: null, ag: null, source: "a-saisir" });
        }
      }
    } else {
      // Autres ligues : simulées, comme Dawells l'a demandé.
      const rng = seededRng(`${career.id}-s${world.season}-${league.id}-j${round}`);
      for (const [h, a] of pairingsForRound(ids, round - 1)) {
        const [hg, ag] = simulateScore(clubs.get(h)?.club, clubs.get(a)?.club,
          table[h], table[a], rng);
        applyToStats(table[h], hg, ag);
        applyToStats(table[a], ag, hg);
        results.push({ h, a, hg, ag, source: "simule" });
      }
    }
    world.lastResults[league.id] = results;
    if (!world.resultsByRound) world.resultsByRound = {};
    (world.resultsByRound[round] ||= {})[league.id] = results;
  }

  for (const comp of world.competitions) {
    if (!comp.winner && comp.nextRound < comp.schedule.length &&
        round >= comp.schedule[comp.nextRound]) {
      playCompetitionRound(career, leagues, comp, userCupResult);
    }
  }
  // Récupération progressive de la fatigue entre les journées, avant
  // les retours de sélection de cette journée.
  for (const p of career.squad || []) {
    if (p.fatigue) p.fatigue = Math.max(0, p.fatigue - 5);
  }
  runInternationalEvents(career, leagues);
  return world;
}

// Correction d'un résultat déjà intégré au monde (édition / remise en
// « à venir ») : on retire l'ancien, on met le nouveau, sans rejouer
// la journée des autres clubs.
export function adjustWorldUserResult(career, leagues, oldResult, newResult) {
  const world = career.world;
  if (!world || !career.club.clubId) return false;
  if ((oldResult && oldResult.isLeagueMatch === false) ||
      (newResult && newResult.isLeagueMatch === false)) return false;
  ensureRealLeagueData(career);
  const leagueId = clubLeagueId(world, career.club.clubId);
  if (!leagueId) return false;
  const table = world.tables[leagueId];
  if (!table || !table[career.club.clubId]) return false;
  // Retrouve l'entrée « mine » du résultat dans les scores finaux de
  // la journée : elle doit suivre la correction, sinon le classement
  // des buteurs et les scores dévoilés gardent l'ancien score alors
  // que le tableau a le nouveau. Elle sert aussi de garde idempotente :
  // réappliquer la même correction (double tap) ne recompte rien.
  const mineEntries = [];
  for (const [round, byLeague] of Object.entries(world.resultsByRound || {})) {
    const entry = ((byLeague || {})[leagueId] || []).find((m) => m.mine);
    if (entry) mineEntries.push({ round: Number(round), entry,
      list: byLeague[leagueId] });
  }
  const expectedEntry = (result) => {
    if (!result) return null;
    const oppId = result.opponentClubId;
    if (!oppId || oppId === career.club.clubId || !table[oppId]) return null;
    return result.venue === "exterieur"
      ? { h: oppId, a: career.club.clubId,
          hg: result.scoreAgainst, ag: result.scoreFor }
      : { h: career.club.clubId, a: oppId,
          hg: result.scoreFor, ag: result.scoreAgainst };
  };
  const oldEntry = expectedEntry(oldResult);
  const wantedRound = oldResult && Number.isInteger(oldResult.round)
    ? oldResult.round : null;
  const found = oldEntry ? mineEntries.find(({ round, entry }) =>
    (wantedRound === null || round === wantedRound) &&
    entry.h === oldEntry.h && entry.a === oldEntry.a &&
    entry.hg === oldEntry.hg && entry.ag === oldEntry.ag) : null;
  if (oldEntry && mineEntries.length && !found) {
    // L'ancien score n'est plus dans les résultats : correction déjà
    // appliquée (ou monde reconstruit avec le nouveau score).
    return false;
  }
  const apply = (result, sign) => {
    if (!result) return;
    const mine = table[career.club.clubId];
    if (sign > 0) applyToStats(mine, result.scoreFor, result.scoreAgainst);
    else removeFromStats(mine, result.scoreFor, result.scoreAgainst);
    const oppId = result.opponentClubId;
    if (oppId && table[oppId] && oppId !== career.club.clubId) {
      if (sign > 0) applyToStats(table[oppId], result.scoreAgainst, result.scoreFor);
      else removeFromStats(table[oppId], result.scoreAgainst, result.scoreFor);
    }
  };
  apply(oldResult, -1);
  apply(newResult, 1);
  // Scores finaux synchronisés avec le tableau corrigé.
  const newEntry = expectedEntry(newResult);
  if (found) {
    if (newEntry) Object.assign(found.entry, newEntry, { source: "reel" });
    else Object.assign(found.entry,
      { hg: null, ag: null, source: "a-saisir" });
    const last = (world.lastResults || {})[leagueId] || [];
    const lastMine = last.find((m) => m.mine);
    if (lastMine && found.round === world.round) {
      if (newEntry) Object.assign(lastMine, newEntry, { source: "reel" });
      else Object.assign(lastMine, { hg: null, ag: null, source: "a-saisir" });
    }
  }
  // Un bilan déjà préparé ne reflète plus les classements corrigés :
  // il sera recalculé à la prochaine ouverture du bilan.
  if (world.pendingReview &&
      JSON.stringify(oldResult) !== JSON.stringify(newResult)) {
    world.pendingReview = null;
  }
  return true;
}

export function maxLeagueRounds(world) {
  return Math.max(20, ...Object.values(world.compositions || {})
    .map((ids) => scheduleRounds(ids)));
}

// Fin de saison du monde : on simule les journées restantes des
// AUTRES championnats et tous les tours de coupe/Europe restants.
// La ligue du joueur n'est pas simulée : ses journées restantes
// attendent ses vrais scores ou son ajustement de fin de saison.
export function completeWorldSeason(career, leagues) {
  const world = career.world;
  if (!world || world.completed) return world;
  const target = maxLeagueRounds(world);
  while (world.round < target) advanceWorldDay(career, leagues, null);
  for (const comp of world.competitions) {
    while (!comp.winner && comp.rounds[comp.nextRound]) {
      playCompetitionRound(career, leagues, comp);
    }
  }
  // Grands tournois de l'été : joués au bilan, sélectionnés de retour
  // avec leur humeur pour la préparation de la nouvelle saison.
  ensureInternationalWorld(career);
  for (const comp of world.internationalCompetitions) {
    if (!comp.winner) playNationalCompetition(career, comp);
    finalizeTournamentSelections(career, leagues, comp);
  }
  world.completed = true;
  const leagueById = leagueMap(leagues);
  for (const league of leagues) {
    const champion = standings(world, leagues, league.id)[0];
    if (champion) {
      const status = league.id === world.realLeague?.leagueId
        ? realLeagueStatus(career) : null;
      pushNews(world, "🏆", status && status.pending
        ? `${league.nom} : ${champion.club.nom} en tête (${champion.points} pts), classement incomplet — ${status.pending} score(s) réel(s) à saisir ou ajustement de fin de saison.`
        : `${league.nom} : ${champion.club.nom} champion (${champion.points} pts).`);
    }
    void leagueById;
  }
  checkTrophy(career, leagues);
  return world;
}

// Bilan de saison : champions, montées/descentes proposées (modifiables
// pour le championnat de Dawells), vainqueurs de coupes et d'Europe.
export function prepareSeasonReview(career, leagues) {
  const world = career.world;
  if (!world) return null;
  if (world.pendingReview && world.pendingReview.season === world.season) {
    return world.pendingReview;
  }
  completeWorldSeason(career, leagues);
  const champions = {};
  for (const league of leagues) {
    const top = standings(world, leagues, league.id)[0];
    if (top) champions[league.id] = top.clubId;
  }
  const pairs = LEAGUE_PAIRS.map((pair) => {
    const d1Table = standings(world, leagues, pair.d1);
    const d2Table = standings(world, leagues, pair.d2);
    return {
      ...pair,
      relegated: d1Table.slice(-pair.count).map((r) => r.clubId),
      promoted: d2Table.slice(0, pair.count).map((r) => r.clubId),
      candidates: d2Table.slice(0, Math.max(pair.count + 5, 8)).map((r) => r.clubId),
    };
  });
  const myLeagueId = career.club.clubId
    ? clubLeagueId(world, career.club.clubId) : null;
  // Palmarès personnel (Dawells, 2026-12-22) : instantané exact de
  // ton club cette saison (attribution juste même après un changement
  // de club), finalistes des coupes/Europe (finales perdues), et tes
  // stats eFootball de la saison depuis les résultats saisis.
  const finalistOfComp = (comp) => {
    if (!comp.winner || !Array.isArray(comp.rounds)) return null;
    for (let i = comp.rounds.length - 1; i >= 0; i--) {
      const final = (comp.rounds[i].matches || []).find((m) =>
        m.winner === comp.winner && m.home && m.away);
      if (final) return final.home === comp.winner ? final.away : final.home;
    }
    return null;
  };
  const myRow = myLeagueId
    ? standings(world, leagues, myLeagueId)
        .find((r) => r.clubId === career.club.clubId) || null
    : null;
  const mySeasonMatches = (career.matches || []).filter((m) =>
    m.played && m.scoreFor != null && m.scoreAgainst != null &&
    (m.worldSeason === world.season ||
      (m.worldSeason == null && m.season === world.season)));
  const mySeasonStats = mySeasonMatches.length ? {
    season: world.season,
    played: mySeasonMatches.length,
    wins: mySeasonMatches.filter((m) => m.scoreFor > m.scoreAgainst).length,
    draws: mySeasonMatches.filter((m) => m.scoreFor === m.scoreAgainst).length,
    losses: mySeasonMatches.filter((m) => m.scoreFor < m.scoreAgainst).length,
    gf: mySeasonMatches.reduce((sum, m) => sum + m.scoreFor, 0),
    ga: mySeasonMatches.reduce((sum, m) => sum + m.scoreAgainst, 0),
    cleanSheets: mySeasonMatches.filter((m) => m.scoreAgainst === 0).length,
  } : null;
  if (mySeasonStats) {
    mySeasonStats.points = mySeasonStats.wins * 3 + mySeasonStats.draws;
  }
  const review = {
    season: world.season,
    champions,
    pairs,
    manager: career.manager,
    coachId: career.coachId || null,
    myClub: {
      clubId: career.club.clubId || null,
      clubName: career.club.name,
      leagueId: myLeagueId,
      rank: myRow ? myRow.rank : null,
      points: myRow ? myRow.points : null,
      wins: myRow ? myRow.wins : null,
      draws: myRow ? myRow.draws : null,
      losses: myRow ? myRow.losses : null,
      gf: myRow ? myRow.gf : null,
      ga: myRow ? myRow.ga : null,
    },
    mySeasonStats,
    cupWinners: world.competitions.filter((c) => c.type === "coupe")
      .map((c) => ({ id: c.id, nom: c.nom, winner: c.winner,
        finalist: finalistOfComp(c) })),
    europeWinners: world.competitions.filter((c) => c.type === "europe")
      .map((c) => ({ id: c.id, nom: c.nom, winner: c.winner,
        finalist: finalistOfComp(c) })),
    internationalWinners: (world.internationalCompetitions || [])
      .map((c) => ({ id: c.id, slug: c.slug, nom: c.nom, winner: c.winner,
        finalist: finalistOfComp(c) })),
    selectionReturns: (world.selections || [])
      .filter((r) => r.season === world.season && r.eventType === "tournoi"),
    myLeagueId,
    myRank: myLeagueId
      ? standings(world, leagues, myLeagueId)
          .find((r) => r.clubId === career.club.clubId)?.rank || null
      : null,
    trophyAchieved: Boolean(world.trophyAchieved),
    myLeagueStatus: realLeagueStatus(career),
  };
  world.pendingReview = review;
  return review;
}

// Valide la nouvelle saison : échanges D1/D2 (avec les promus choisis
// par Dawells pour son championnat), compositions sauvegardées, monde
// régénéré, qualifications européennes selon les classements finaux.
export function applySeasonReview(career, leagues, promotedOverride = null) {
  const world = career.world;
  // Garde anti-saut de saison : on ne valide que le bilan préparé de
  // la saison en cours. Un second appel (double tap, re-rendu) sur le
  // monde frais de la nouvelle saison ne la termine plus en silence.
  if (!world || !world.pendingReview ||
      world.pendingReview.season !== world.season) return null;
  const review = world.pendingReview;
  const compositions = JSON.parse(JSON.stringify(world.compositions));
  const clubs = clubMap(leagues);
  const movements = [];
  const movementNews = [];
  for (const pair of review.pairs) {
    let promoted = pair.promoted;
    const isMyPair = review.myLeagueId === pair.d1 || review.myLeagueId === pair.d2;
    if (isMyPair && Array.isArray(promotedOverride)) {
      // Promus choisis dédupliqués : le même club coché trois fois ne
      // monte pas trois fois (composition D1 avec doublons avant).
      const valid = [...new Set(promotedOverride)]
        .filter((id) => pair.candidates.includes(id));
      if (valid.length === pair.count) promoted = valid;
    }
    compositions[pair.d1] = compositions[pair.d1]
      .filter((id) => !pair.relegated.includes(id)).concat(promoted);
    compositions[pair.d2] = compositions[pair.d2]
      .filter((id) => !promoted.includes(id)).concat(pair.relegated);
    movements.push({ ...pair, promoted });
    // Étape 9 : ces nouvelles partent dans le NOUVEAU monde (avant,
    // poussées dans l'ancien puis jetées, jamais vues).
    for (const id of promoted) {
      movementNews.push(["⬆️", `${clubs.get(id)?.club.nom} monte en ${leagueMap(leagues).get(pair.d1)?.nom}.`]);
    }
    for (const id of pair.relegated) {
      movementNews.push(["⬇️", `${clubs.get(id)?.club.nom} descend en ${leagueMap(leagues).get(pair.d2)?.nom}.`]);
    }
  }
  const previousTables = world.tables;
  const history = [...(world.history || []), {
    season: review.season,
    champions: review.champions,
    cupWinners: review.cupWinners,
    europeWinners: review.europeWinners,
    internationalWinners: review.internationalWinners || [],
    movements: movements.map((m) => ({
      d1: m.d1, d2: m.d2, promoted: m.promoted, relegated: m.relegated })),
    myRank: review.myRank,
    trophyAchieved: review.trophyAchieved,
    // Palmarès personnel : instantané du manager et de son club.
    manager: review.manager || career.manager,
    coachId: review.coachId || career.coachId || null,
    myClub: review.myClub || null,
    mySeasonStats: review.mySeasonStats || null,
    realLeagueAdjustments: (world.realLeague?.adjustments || [])
      .filter((a) => !a.cancelled)
      .map((a) => ({ phase: a.phase, round: a.round, order: a.order })),
    realScorers: world.realLeague?.scorers?.snapshots || {},
  }].slice(-20);
  const selections = world.selections || [];
  const nationalForm = world.nationalForm || {};
  const internationalHistory = [
    ...(world.internationalHistory || []),
    ...(world.internationalCompetitions || []).map((c) => ({
      season: review.season, id: c.id, slug: c.slug, nom: c.nom,
      winner: c.winner, participants: c.participants,
      rounds: c.rounds, stageByNation: c.stageByNation,
    })),
  ].slice(-12);
  career.season = (career.season || 1) + 1;
  career.world = createWorld(leagues, career, {
    compositions, previousTables, history, nationalForm, internationalHistory,
    monthlyAwards: world.monthlyAwards || [],
  });
  career.world.selections = selections;
  for (const [icon, text] of movementNews.reverse()) {
    pushNews(career.world, icon, text);
  }
  // Le club de Dawells peut avoir monté ou descendu.
  const newLeagueId = career.club.clubId
    ? clubLeagueId(career.world, career.club.clubId) : null;
  if (newLeagueId) career.club.leagueId = newLeagueId;
  return { review, movements, newLeagueId };
}

export function userLeaguePosition(career, leagues) {
  const world = career.world;
  if (!world || !career.club.clubId) return null;
  const leagueId = clubLeagueId(world, career.club.clubId);
  if (!leagueId) return null;
  const row = standings(world, leagues, leagueId)
    .find((r) => r.clubId === career.club.clubId);
  return row ? { leagueId, ...row } : null;
}
