// iFutiball — étape 12 (Dawells, 2026-12-22) : calendrier facile,
// amicaux de pré-saison simulés, cérémonies de tirages.
//
// 1. Calendrier sans bordel : génération en un tap des matchs contre
//    les équipes du MÊME championnat (journée par journée, ordre
//    chronologique, aucun doublon adversaire+lieu), recherche allégée
//    limitée par défaut à son championnat, réordonnancement propre.
// 2. Amicaux de pré-saison simulés avant la journée 1 : adversaires et
//    prestige selon les résultats de la saison précédente (beau
//    parcours = affiches prestigieuses, saison difficile = amicaux
//    modestes). Hors calendrier de championnat : ils ne comptent ni
//    dans les 20 matchs, ni dans les blocs de 5, ni dans le monde.
// 3. Cérémonies Europe / international : données du tirage (chapeaux,
//    affiches révélées une à une) et des résultats/vainqueur, à
//    regarder quand on veut. Simulation inchangée : aucun pouvoir du
//    joueur sur ces résultats.
//
// Logique pure, aucun DOM, déterministe (graines par carrière/saison),
// testable en Node. Module chargé à la demande, rien au démarrage.

export const SEASON_TARGET_MATCHES = 20;
export const SEARCH_LIMIT = 12;

function hashSeed(text) {
  let h = 2166136261;
  const s = String(text || "");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
export function seededRng12(seed) {
  let a = hashSeed(seed) || 1;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffled(list, rng) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
export function foldText(s) {
  return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().trim();
}
function isoDate(year, month, day) {
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.toISOString().slice(0, 10);
}
function addDaysIso(iso, days) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
// Journée 1 : début août de l'année de départ de la saison, puis un
// match par semaine. Les amicaux de pré-saison tombent en juillet.
export function leagueDateForMatchday(seasonStartYear, matchday) {
  return addDaysIso(isoDate(seasonStartYear, 8, 8),
    (Math.max(1, matchday) - 1) * 7);
}

/* ---------- Recherche allégée : son championnat d'abord ---------- */
// Par défaut on ne cherche QUE dans les clubs du championnat de
// Dawells (une vingtaine de clubs, résultats plafonnés) au lieu des
// 416 clubs du jeu : barre de recherche légère, pas de bordel.
export function searchSameLeague(clubs, query, options = {}) {
  const limit = options.limit || SEARCH_LIMIT;
  const pool = (clubs || []).filter((c) => c && c.id !== options.excludeId);
  const q = foldText(query);
  if (!q) {
    return [...pool]
      .sort((a, b) => (b.force || 0) - (a.force || 0) ||
        String(a.nom).localeCompare(String(b.nom)))
      .slice(0, limit);
  }
  const scored = [];
  for (const club of pool) {
    const hay = foldText(`${club.nom} ${club.nomReel || ""} ` +
      `${club.alias || ""} ${club.ville || ""}`);
    const idx = hay.indexOf(q);
    if (idx < 0) continue;
    // Préfixe du nom d'abord, puis force : le bon club en premier.
    const prefix = foldText(club.nom).startsWith(q) ? 0 : 1;
    scored.push({ club, prefix, idx });
  }
  return scored
    .sort((a, b) => a.prefix - b.prefix || a.idx - b.idx ||
      (b.club.force || 0) - (a.club.force || 0))
    .slice(0, limit)
    .map((x) => x.club);
}

/* ---------- Génération du calendrier du championnat ---------- */
// Complète la saison jusqu'à 20 matchs avec des adversaires du même
// championnat uniquement. Aucun doublon adversaire+lieu (l'aller chez
// eux et le retour chez nous restent possibles), lieux alternés,
// journées et dates chronologiques. Les matchs déjà au calendrier
// (joués ou à venir, saisis à la main) sont respectés et comptés.
export function buildLeagueFixtures(options) {
  const {
    careerId, season, seasonStartYear, league, myClubId,
    existing = [], target = SEASON_TARGET_MATCHES,
  } = options || {};
  if (!league || !Array.isArray(league.clubs) || !myClubId) return [];
  const opponents = league.clubs.filter((c) => c.id !== myClubId);
  if (!opponents.length) return [];
  const missing = Math.max(0, target - existing.length);
  if (!missing) return [];
  const taken = new Set(existing
    .filter((m) => m.opponentClubId)
    .map((m) => `${m.opponentClubId}|${m.venue === "exterieur" ? "exterieur" : "domicile"}`));
  const rng = seededRng12(`${careerId}-calendrier-s${season}-${league.id}`);
  const firstLeg = shuffled(opponents, rng);
  // Deuxième passage : matchs retour, lieu inversé, ordre remélangé.
  const secondLeg = shuffled(opponents, rng);
  const startVenueHome = rng() < 0.5;
  const queue = [];
  firstLeg.forEach((club, i) => queue.push({
    club, venue: (i % 2 === 0) === startVenueHome ? "domicile" : "exterieur",
  }));
  secondLeg.forEach((club, i) => {
    const first = queue.find((q) => q.club.id === club.id);
    queue.push({
      club,
      venue: first
        ? (first.venue === "domicile" ? "exterieur" : "domicile")
        : (i % 2 === 0 ? "exterieur" : "domicile"),
    });
  });
  // Troisième passage si petit championnat : on continue d'alterner.
  let cycle = 2;
  while (queue.length < missing + taken.size + opponents.length && cycle < 6) {
    shuffled(opponents, rng).forEach((club, i) => queue.push({
      club, venue: (i + cycle) % 2 === 0 ? "domicile" : "exterieur",
    }));
    cycle++;
  }
  // Journées bornées à la saison : un match saisi à la main avec une
  // journée aberrante (ex. 99) ne repousse plus tout le calendrier
  // généré en journées 100+, dates des années suivantes. On complète
  // après les matchs existants, dans les 20 journées de la saison ;
  // le nettoyage d'ordre renumérote proprement si besoin.
  let matchday = existing.length + 1;
  const fixtures = [];
  const pushFixture = (item) => {
    fixtures.push({
      opponent: item.club.nom,
      opponentLeagueId: league.id,
      opponentClubId: item.club.id,
      venue: item.venue,
      matchday: String(matchday),
      date: leagueDateForMatchday(seasonStartYear, matchday),
      competition: league.nom,
      season,
      kind: "championnat",
      generated: true,
    });
    matchday++;
  };
  for (const item of queue) {
    if (fixtures.length >= missing) break;
    const key = `${item.club.id}|${item.venue}`;
    if (taken.has(key)) continue;
    taken.add(key);
    pushFixture(item);
  }
  // Très petit championnat : toutes les combinaisons adversaire+lieu
  // sont épuisées avant d'atteindre la cible. On recommence un cycle
  // plutôt que de livrer une saison incomplète en silence.
  let guard = 0;
  while (fixtures.length < missing && queue.length && guard < missing + queue.length) {
    pushFixture(queue[guard % queue.length]);
    guard++;
  }
  return fixtures;
}

// Nettoyage de l'ordre : les matchs à venir de la saison sont triés
// (journée, puis date, puis ordre actuel) et reçoivent des journées et
// dates chronologiques propres, après les matchs déjà joués. Les
// matchs joués ne sont jamais touchés.
export function cleanUpcomingOrder(matches, options = {}) {
  const playedCount = options.playedCount || 0;
  const seasonStartYear = options.seasonStartYear || 2026;
  const upcoming = (matches || [])
    .map((m, i) => ({ m, i }))
    .filter(({ m }) => !m.played)
    .sort((a, b) => {
      const da = Number.parseInt(a.m.matchday, 10) || 999;
      const db = Number.parseInt(b.m.matchday, 10) || 999;
      return da - db ||
        String(a.m.date || "9999").localeCompare(String(b.m.date || "9999")) ||
        a.i - b.i;
    })
    .map(({ m }) => m);
  upcoming.forEach((m, i) => {
    const matchday = playedCount + i + 1;
    m.matchday = String(matchday);
    m.date = leagueDateForMatchday(seasonStartYear, matchday);
  });
  return upcoming;
}

// Monter/descendre un match à venir dans le calendrier, puis
// renuméroter proprement. Retourne true si l'ordre a changé.
export function moveUpcomingMatch(matches, matchId, direction, options = {}) {
  const playedCount = options.playedCount || 0;
  const seasonStartYear = options.seasonStartYear || 2026;
  // Échec sans effet de bord : si le déplacement est impossible, les
  // journées/dates d'origine sont restaurées (avant, le nettoyage
  // interne mutait le calendrier même quand rien ne bougeait).
  const snapshot = (matches || []).map((m) =>
    ({ m, matchday: m.matchday, date: m.date }));
  const upcoming = cleanUpcomingOrder(matches,
    { playedCount, seasonStartYear });
  const index = upcoming.findIndex((m) => m.id === matchId);
  const swapWith = index + (direction < 0 ? -1 : 1);
  if (index < 0 || swapWith < 0 || swapWith >= upcoming.length) {
    for (const { m, matchday, date } of snapshot) {
      m.matchday = matchday; m.date = date;
    }
    return false;
  }
  [upcoming[index], upcoming[swapWith]] =
    [upcoming[swapWith], upcoming[index]];
  upcoming.forEach((m, i) => {
    const matchday = playedCount + i + 1;
    m.matchday = String(matchday);
    m.date = leagueDateForMatchday(seasonStartYear, matchday);
  });
  return true;
}

/* ---------- Amicaux de pré-saison simulés ---------- */
// Le prestige de la tournée dépend des résultats de la saison
// précédente : champion / vainqueur européen = affiches de gala,
// saison difficile = amicaux modestes pour se reconstruire.
export function preseasonTier(career, context = {}) {
  const history = career && career.world && Array.isArray(career.world.history)
    ? career.world.history : [];
  const last = history.length ? history[history.length - 1] : null;
  const clubForce = context.clubForce || 2.5;
  if (career && career.scenarioId === "mort") {
    return { id: "reconstruction", label: "Préparation de reconstruction",
      basedOn: "club en reconstruction : des amicaux modestes, des volontaires, du travail",
      forceMin: 1.8, forceMax: 3.0, gateFactor: 0.35 };
  }
  if (last) {
    const myId = career.club && career.club.clubId;
    const champion = myId && Object.values(last.champions || {}).includes(myId);
    const europe = myId && (last.europeWinners || [])
      .some((w) => w.winner === myId);
    const cup = myId && (last.cupWinners || []).some((w) => w.winner === myId);
    const rank = last.myRank || null;
    if (champion || europe) {
      return { id: "gala", label: "Tournée de gala",
        basedOn: europe
          ? "vainqueur européen la saison passée : les géants veulent t'affronter"
          : "champion la saison passée : les géants veulent t'affronter",
        forceMin: 4.2, forceMax: 5.0, gateFactor: 2.2 };
    }
    if ((rank && rank <= 4) || cup) {
      return { id: "prestige", label: "Amicaux de prestige",
        basedOn: cup
          ? "vainqueur de coupe la saison passée : belle affiche en préparation"
          : `${rank}e la saison passée : les gros clubs acceptent l'invitation`,
        forceMin: 3.8, forceMax: 4.7, gateFactor: 1.6 };
    }
    if (rank && rank >= 15) {
      return { id: "modeste", label: "Préparation modeste",
        basedOn: `${rank}e la saison passée : on se reconstruit contre plus modeste`,
        forceMin: 2.3, forceMax: 3.4, gateFactor: 0.6 };
    }
    return { id: "standard", label: "Préparation classique",
      basedOn: rank
        ? `${rank}e la saison passée : préparation équilibrée`
        : "saison passée moyenne : préparation équilibrée",
      forceMin: 3.1, forceMax: 4.2, gateFactor: 1.0 };
  }
  // Première saison : le prestige du club (et le rachat) décide.
  if (career && career.scenarioId === "argent") {
    return { id: "prestige", label: "Tournée des nouveaux propriétaires",
      basedOn: "les propriétaires veulent montrer leur nouveau jouet au monde entier",
      forceMin: 3.9, forceMax: 4.8, gateFactor: 1.8 };
  }
  if (clubForce >= 4.3) {
    return { id: "prestige", label: "Amicaux de prestige",
      basedOn: "club de renom : les affiches de pré-saison suivent",
      forceMin: 3.9, forceMax: 4.8, gateFactor: 1.6 };
  }
  if (clubForce <= 3.0) {
    return { id: "modeste", label: "Préparation modeste",
      basedOn: "petit club : préparation humble, adversaires à ta taille",
      forceMin: 2.3, forceMax: 3.4, gateFactor: 0.6 };
  }
  return { id: "standard", label: "Préparation classique",
    basedOn: "première saison : préparation équilibrée",
    forceMin: 3.1, forceMax: 4.2, gateFactor: 1.0 };
}

function poisson12(rng, lambda) {
  const limit = Math.exp(-lambda);
  let k = 0, p = 1;
  do { k++; p *= rng(); } while (p > limit && k < 8);
  return k - 1;
}
function friendlyScore(myForce, oppForce, venue, rng) {
  const homeEdge = venue === "domicile" ? 0.18 : -0.12;
  const diff = myForce - oppForce + homeEdge;
  return [
    poisson12(rng, Math.max(0.25, Math.min(3.4, 1.4 + diff * 0.55))),
    poisson12(rng, Math.max(0.2, Math.min(3.0, 1.15 - diff * 0.5))),
  ];
}

// Génère (une seule fois par saison) les 3 amicaux de pré-saison et
// applique leurs effets légers : billetterie, fans, confiance, forme.
// Ne touche ni au calendrier de championnat, ni au monde, ni aux
// blocs de 5. Si la saison a déjà commencé, on ne réécrit pas le
// passé : pré-saison marquée passée, sans effet rétroactif.
export function ensurePreseason(career, leagues, context = {}) {
  if (!career) return null;
  const season = career.season || 1;
  if (career.preseason && career.preseason.season === season) {
    return career.preseason;
  }
  const startYear = (career.seasonStartYear || 2026) + (season - 1);
  if ((context.playedThisSeason || 0) > 0) {
    career.preseason = { season, skipped: true, matches: [],
      label: "Pré-saison déjà passée",
      basedOn: "la saison avait déjà commencé quand les amicaux sont arrivés dans le jeu",
      summary: "", gateEUR: 0, fansDelta: 0, formPoints: 0 };
    return career.preseason;
  }
  const tier = preseasonTier(career, context);
  const myId = career.club && career.club.clubId;
  const myLeagueId = context.leagueId || (career.club && career.club.leagueId);
  // Pool : compositions actuelles du monde (montées/descentes comprises)
  // si disponibles, sinon la base statique.
  const clubById = new Map();
  for (const league of leagues || []) {
    for (const club of league.clubs) clubById.set(club.id, { club, league });
  }
  const compositions = career.world && career.world.compositions;
  const pool = [];
  if (compositions) {
    for (const [leagueId, ids] of Object.entries(compositions)) {
      for (const id of ids) {
        const found = clubById.get(id);
        if (found) pool.push({ club: found.club, leagueId });
      }
    }
  } else {
    for (const { club, league } of clubById.values()) {
      pool.push({ club, leagueId: league.id });
    }
  }
  const rng = seededRng12(`${career.id}-preseason-s${season}`);
  const center = (tier.forceMin + tier.forceMax) / 2;
  const candidates = pool
    .filter(({ club }) => club.id !== myId)
    .map((entry) => ({
      ...entry,
      score: Math.abs((entry.club.force || 2.5) - center) + rng() * 0.55
        // Les affiches de gala se jouent loin de chez soi ; la
        // préparation modeste reste près de la maison.
        + (tier.id === "gala" || tier.id === "prestige"
          ? (entry.leagueId === myLeagueId ? 0.35 : 0)
          : (entry.leagueId === myLeagueId ? -0.15 : 0.1)),
    }))
    .sort((a, b) => a.score - b.score);
  const picked = [];
  const usedLeagues = new Set();
  for (const entry of candidates) {
    if (picked.length >= 3) break;
    if (picked.some((p) => p.club.id === entry.club.id)) continue;
    // Variété : pas trois fois le même championnat si on peut l'éviter.
    if (usedLeagues.has(entry.leagueId) && candidates.length > 12 &&
        picked.length < 2) continue;
    picked.push(entry);
    usedLeagues.add(entry.leagueId);
  }
  const dates = [isoDate(startYear, 7, 18), isoDate(startYear, 7, 25),
    isoDate(startYear, 8, 1)];
  const myForce = context.clubForce || 2.5;
  let gateEUR = 0, formPoints = 0, wins = 0, draws = 0, losses = 0;
  const matches = picked.map((entry, i) => {
    const venue = i === 1 ? "exterieur" : "domicile";
    const [scoreFor, scoreAgainst] =
      friendlyScore(myForce, entry.club.force || 2.5, venue, rng);
    const outcome = scoreFor > scoreAgainst ? "V"
      : scoreFor < scoreAgainst ? "D" : "N";
    formPoints += outcome === "V" ? 3 : outcome === "N" ? 1 : 0;
    if (outcome === "V") wins++; else if (outcome === "N") draws++;
    else losses++;
    let gate = 0;
    if (venue === "domicile") {
      gate = Math.round((180000 + myForce * 140000 +
        (entry.club.force || 2.5) * 90000) * tier.gateFactor / 1000) * 1000;
      gateEUR += gate;
    }
    return {
      opponent: entry.club.nom,
      opponentClubId: entry.club.id,
      opponentLeagueId: entry.leagueId,
      opponentForce: entry.club.force || 2.5,
      venue, date: dates[i], scoreFor, scoreAgainst, outcome, gateEUR: gate,
    };
  });
  const fansDelta = Math.max(-3, Math.min(5,
    Math.round((formPoints - 4) * 0.8) +
    (tier.id === "gala" || tier.id === "prestige" ? 2 : 0)));
  const confidenceDelta = formPoints >= 7 ? 2 : formPoints >= 4 ? 1
    : formPoints <= 1 ? -2 : 0;
  const summary = `${wins}V ${draws}N ${losses}D en préparation` +
    (formPoints >= 7 ? " : l'équipe arrive en forme, les fans y croient."
      : formPoints <= 1 ? " : préparation inquiétante, la presse s'interroge."
      : " : préparation correcte, place au championnat.");
  career.preseason = {
    season, skipped: false,
    tier: tier.id, label: tier.label, basedOn: tier.basedOn,
    matches, summary, gateEUR, fansDelta, formPoints,
    pressLine: tier.id === "gala" || tier.id === "prestige"
      ? `📰 La presse a suivi la tournée de ${career.club.name} : ${summary}`
      : `📰 Préparation de ${career.club.name} terminée : ${summary}`,
    effectsApplied: true,
  };
  // Effets légers, une seule fois (effectsApplied + saison stockée).
  if (career.mercato) {
    career.mercato.fans = Math.max(0, Math.min(100,
      (career.mercato.fans ?? 55) + fansDelta));
    career.mercato.confidenceDelta =
      (career.mercato.confidenceDelta || 0) + confidenceDelta;
    if (Number.isFinite(career.mercato.budgetEUR)) {
      career.mercato.budgetEUR += gateEUR;
      career.mercato.gateTotalEUR =
        (career.mercato.gateTotalEUR || 0) + gateEUR;
      if (career.mort) {
        career.mort.gateTotalEUR = (career.mort.gateTotalEUR || 0) + gateEUR;
      }
    } else {
      // Budget pas encore attribué : la billetterie attendra
      // l'attribution (voir ensureBudget dans app.js).
      career.preseason.gatePendingEUR = gateEUR;
    }
  }
  return career.preseason;
}

/* ---------- Cérémonies tirages & résultats ---------- */
// Chapeaux du tirage : participants déjà triés par force dans le
// monde vivant, répartis en 4 chapeaux (2 si petit tableau).
export function drawPots(participants) {
  const list = participants || [];
  const potCount = list.length >= 16 ? 4 : list.length >= 8 ? 2 : 1;
  const perPot = Math.ceil(list.length / potCount);
  const pots = [];
  for (let i = 0; i < potCount; i++) {
    pots.push(list.slice(i * perPot, (i + 1) * perPot));
  }
  return pots.filter((p) => p.length);
}
function potOf(pots, id) {
  const index = pots.findIndex((pot) => pot.includes(id));
  return index >= 0 ? index + 1 : null;
}
// Données de cérémonie d'une compétition (Europe, coupe ou
// internationale) : étapes du tirage du premier tour, à révéler une
// à une, et étapes de résultats des tours déjà joués + vainqueur.
// Déterministe : mêmes données, même cérémonie, rejouable à volonté.
export function competitionCeremony(comp) {
  if (!comp) return null;
  const participants = [...new Set(comp.participants || [])];
  const pots = drawPots(participants);
  const firstRound = (comp.rounds && comp.rounds[0]) || { label: "", matches: [] };
  const drawSteps = firstRound.matches.map((m, i) => ({
    index: i,
    label: `Affiche ${i + 1}`,
    home: m.home, away: m.away,
    homePot: m.home ? potOf(pots, m.home) : null,
    awayPot: m.away ? potOf(pots, m.away) : null,
    bye: Boolean(m.winner && m.hg === null),
  }));
  const resultRounds = (comp.rounds || [])
    .filter((round) => round.matches.some((m) => m.hg !== null))
    .map((round) => ({
      label: round.label,
      matches: round.matches.map((m) => ({
        home: m.home, away: m.away, hg: m.hg, ag: m.ag,
        pens: m.pens || null, winner: m.winner,
      })),
    }));
  const finalRound = resultRounds[resultRounds.length - 1] || null;
  const finalMatch = finalRound && finalRound.matches.length === 1
    ? finalRound.matches[0] : null;
  return {
    id: comp.id, nom: comp.nom, type: comp.type,
    participants, pots, drawSteps, resultRounds,
    winner: comp.winner || null,
    finalist: finalMatch && comp.winner
      ? (finalMatch.winner === finalMatch.home
        ? finalMatch.away : finalMatch.home)
      : null,
    roundsPlayed: resultRounds.length,
    totalRounds: (comp.rounds || []).length,
  };
}

/* ---------- Grande cérémonie annuelle (étape 12, ajout Dawells) ----------
   Ballon d'Or, Joueur, Défenseur, Milieu, Attaquant et Entraîneur de
   l'année + Équipe de l'année (onze type). Lauréats calculés sur les
   stats et résultats simulés de la saison du monde vivant ; les
   joueurs de Dawells et Dawells lui-même (entraîneur) sont éligibles.
   Révélations une à une côté écran, nominés et suspense, skippable. */

// Postes base joueurs : 0 GB, 1 DG, 2 DC, 3 DD, 4 MDF, 5 MC, 6 MO,
// 7 MG, 8 MD, 9 AG, 10 AD, 11 SA, 12 BU.
export const POSITION_GROUPS = {
  gardien: [0],
  defenseur: [1, 2, 3],
  milieu: [4, 5, 6, 7, 8],
  attaquant: [9, 10, 11, 12],
};
function groupOf(pos) {
  for (const [group, positions] of Object.entries(POSITION_GROUPS)) {
    if (positions.includes(pos)) return group;
  }
  return "milieu";
}
// Note de saison d'un joueur : production offensive pondérée par
// poste, solidité défensive de son équipe, réussite collective
// (classement, trophées). Aucune note de jeu inventée : que du vécu
// de la saison simulée.
export function annualPlayerScore(candidate) {
  const goals = candidate.goals || 0;
  const assists = candidate.assists || 0;
  const group = groupOf(candidate.pos);
  const offensive = group === "attaquant" ? goals * 3 + assists * 2
    : group === "milieu" ? goals * 2.2 + assists * 2.6
    : group === "defenseur" ? goals * 2 + assists * 1.8
    : assists;
  const team = (candidate.clubPoints || 0) * 0.35
    + Math.max(0, 34 - (candidate.clubGa ?? 34)) * (group === "gardien" ? 1.1
      : group === "defenseur" ? 0.8 : 0.25)
    + (candidate.trophies || 0) * 9
    // Rang inconnu (null) : aucun bonus. Avant, null <= 4 valait vrai
    // et offrait +4 à un joueur sans classement.
    + (candidate.clubRank === 1 ? 8
      : candidate.clubRank != null && candidate.clubRank <= 4 ? 4 : 0);
  return Math.round((offensive + team) * 10) / 10;
}
function category(id, icon, label, ranked, nomineeCount = 3) {
  const nominees = ranked.slice(0, nomineeCount);
  return {
    id, icon, label,
    nominees,
    winner: nominees[0] || null,
  };
}
// candidates : joueurs du championnat avec stats de saison ;
// coaches : entraîneurs des clubs du championnat (Dawells inclus).
export function computeAnnualAwards(options) {
  const { season, candidates = [], coaches = [] } = options || {};
  const scoredAll = candidates
    .filter((c) => c && c.name)
    .map((c) => ({ ...c, group: groupOf(c.pos),
      score: annualPlayerScore(c) }))
    .sort((a, b) => b.score - a.score || (b.goals || 0) - (a.goals || 0) ||
      a.name.localeCompare(b.name));
  // Un même joueur présent deux fois dans le pool (base + stats) ne
  // prend pas deux places de nominé : on garde sa meilleure ligne.
  const seenKeys = new Set();
  const scored = scoredAll.filter((c) => {
    const key = c.key || c.name;
    if (seenKeys.has(key)) return false;
    seenKeys.add(key);
    return true;
  });
  const byGroup = (group) => scored.filter((c) => c.group === group);
  const coachRanked = [...coaches]
    .filter((c) => c && c.name)
    .map((c) => ({
      ...c,
      // Surperformance : points obtenus contre force attendue du club.
      score: Math.round(((c.points || 0)
        + ((c.points || 0) - (c.clubForce || 2.5) * 11) * 0.8
        + (c.trophies || 0) * 12
        + (c.rank === 1 ? 10
          : c.rank != null && c.rank <= 4 ? 5 : 0)) * 10) / 10,
    }))
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  // Équipe de l'année en 4-3-3, joueurs distincts.
  const used = new Set();
  const pick = (group, count) => {
    const out = [];
    for (const candidate of byGroup(group)) {
      if (out.length >= count) break;
      if (used.has(candidate.key)) continue;
      used.add(candidate.key);
      out.push(candidate);
    }
    return out;
  };
  const teamOfYear = [
    ...pick("gardien", 1).map((c) => ({ ...c, slot: "Gardien" })),
    ...pick("defenseur", 4).map((c) => ({ ...c, slot: "Défense" })),
    ...pick("milieu", 3).map((c) => ({ ...c, slot: "Milieu" })),
    ...pick("attaquant", 3).map((c) => ({ ...c, slot: "Attaque" })),
  ];
  const categories = [
    category("defenseur", "🛡️", "Défenseur de l'année", byGroup("defenseur")),
    category("milieu", "🎩", "Milieu de l'année", byGroup("milieu")),
    category("attaquant", "⚽", "Attaquant de l'année", byGroup("attaquant")),
    category("entraineur", "🧠", "Entraîneur de l'année", coachRanked),
    {
      id: "equipe", icon: "⭐", label: "Équipe de l'année",
      nominees: [], winner: null, team: teamOfYear,
    },
    category("joueur", "👑", "Joueur de l'année", scored),
    // Le Ballon d'Or clôt la soirée : 5 nominés, suspense maximal.
    category("ballon-or", "🏆", "Ballon d'Or", scored, 5),
  ];
  return {
    season,
    categories,
    teamOfYear,
    ballonDor: categories[categories.length - 1].winner,
    computedAtRound: options.round || null,
    provisional: Boolean(options.provisional),
  };
}
