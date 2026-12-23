// iFutiball — rythme mensuel de Dawells (étape 9).
//
// Tous les 5 matchs joués, un mois passe dans le monde, matchs
// simulés compris. À chaque fin de mois (journées 5, 10, 15, 20…) :
// actualisation du classement des meilleurs buteurs du championnat
// de Dawells et cérémonie des récompenses du mois — joueur du mois,
// jeune joueur du mois (21 ans et moins), entraîneur du mois.
// L'historique des lauréats est conservé dans world.monthlyAwards.
//
// Règle Dawells 2026-12-23 : les buteurs/passeurs de SA ligue ne
// sont plus aléatoires. Seuls comptent les noms qu'il saisit (ses
// buteurs, les adverses, les buteurs/passeurs de chaque vrai score
// de la journée) ou son instantané top 20 réel. Les anciennes
// journées simulées gardent leur attribution déterministe, marquée
// « ancien simulé » et remplaçable. Aucune note de jeu utilisée.

import { LEAGUES, findLeague } from "./data-leagues.js";
import { COACHES } from "./data-coaches.js";
import { clubLeagueId, monthOfRound, ROUNDS_PER_MONTH } from "./world.js";
import { computeMonthlyVotes } from "./vestiaire.js";

const POS_WEIGHT = { GB: 0, DG: 1, DC: 0.5, DD: 1, MDF: 1.5, MC: 2.5,
  MO: 5, MG: 4, MD: 4, AG: 7, AD: 7, SA: 9, BU: 12 };
// Passeurs : les milieux et ailiers créent, les buteurs finissent.
const ASSIST_WEIGHT = { GB: 0, DG: 2, DC: 0.5, DD: 2, MDF: 2, MC: 4,
  MO: 7, MG: 6, MD: 6, AG: 6, AD: 6, SA: 4, BU: 2.5 };
export const TOP_LIMIT = 20; // Dawells : seulement les 20 meilleurs

function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function seededRng(seedText) {
  let state = hashSeed(seedText) || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

// « Pépé 23', 67' » -> [{ name: "Pépé", goals: 2 }]
// « Mbappé 12', Haaland 80' » -> un but chacun.
export function parseScorersText(text) {
  const out = new Map();
  if (!text) return [];
  let current = null;
  for (const part of String(text).split(/[,;]/)) {
    // Segment vide (double virgule, virgule finale) : aucun but.
    // Avant, « Pépé 23', , 67' » comptait 3 buts au lieu de 2.
    if (!part.trim()) continue;
    // « Pépé x2 » / « Pépé ×2 » : doublé explicite.
    const multiplier = part.match(/[x×]\s*(\d+)\s*$/i);
    const cleaned = part
      .replace(/\([^)]*\)/g, " ")          // (pen.), (csc)…
      .replace(/[x×]\s*\d+\s*$/i, " ")
      .replace(/\d+\s*(\+\s*\d+)?\s*['’]?/g, " ") // 23', 45+2'
      .replace(/\s+/g, " ").trim();
    if (cleaned) current = cleaned;
    if (current) {
      const goals = multiplier
        ? Math.max(1, Math.min(10, Number(multiplier[1]) || 1)) : 1;
      out.set(current, (out.get(current) || 0) + goals);
    }
  }
  return [...out.entries()].map(([name, goals]) => ({ name, goals }));
}

function foldName(s) {
  return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().trim();
}
// Retrouve un buteur écrit à la main dans un effectif : nom complet,
// nom de famille seul, ou inclusion franche (accents ignorés). Évite
// qu'un « Pépé 45+2' » crée un deuxième compteur fantôme.
function findWrittenScorer(squad, written) {
  const q = foldName(written);
  if (!q) return null;
  const rows = (squad || []).map((pl) => ({ pl, name: foldName(pl.name) }));
  return (rows.find((r) => r.name === q) ||
    rows.find((r) => r.name.split(" ").pop() === q) ||
    (q.length >= 4 ? rows.find((r) => r.name.includes(q) || q.includes(r.name)) : null) ||
    {}).pl || null;
}

function clubOf(clubId) {
  for (const league of LEAGUES) {
    const club = league.clubs.find((c) => c.id === clubId);
    if (club) return { club, league };
  }
  return null;
}

function pickScorer(mod, clubId, rng, weights = POS_WEIGHT, excludeKey = null,
  pool = null) {
  const squad = pool || mod.squadOf(clubId) || [];
  const weighted = squad
    .map((pl) => ({ pl, w: weights[(mod.POSITIONS[pl.pos] || {}).code] || 0 }))
    .filter((x) => x.w > 0 && x.pl.key !== excludeKey);
  if (!weighted.length) return null;
  const total = weighted.reduce((sum, x) => sum + x.w, 0);
  let roll = rng() * total;
  for (const x of weighted) {
    roll -= x.w;
    if (roll <= 0) return x.pl;
  }
  return weighted[weighted.length - 1].pl;
}

// Classement des buteurs du championnat de Dawells, journées
// fromRound..toRound incluses. Scores finaux uniquement, comme
// demandé : rien n'existe avant la fin de son match, puisque la
// journée simulée naît de sa saisie.
function computeScorersBase(career, mod, fromRound, toRound) {
  const world = career.world;
  const leagueId = career.club.clubId
    ? clubLeagueId(world, career.club.clubId) : null;
  if (!leagueId || !mod) return { leagueId, scorers: [] };
  // Pool de buteurs simulés cohérent avec le mercato : ton club
  // marque avec TON effectif actuel (recrues comprises, vendus partis),
  // et un joueur que tu as acheté ne marque plus pour son ancien club.
  // Avant, tout venait de la base statique : un vendu continuait de
  // marquer pour toi, une recrue jamais, et un acheté marquait des
  // deux côtés. Cache par club pour la fluidité (A15).
  const myKeys = new Set((career.squad || []).map((pl) => pl.key));
  const poolCache = new Map();
  const poolFor = (clubId) => {
    if (!poolCache.has(clubId)) {
      poolCache.set(clubId, clubId === career.club.clubId &&
          (career.squad || []).length
        ? career.squad
        : (mod.squadOf(clubId) || []).filter((pl) => !myKeys.has(pl.key)));
    }
    return poolCache.get(clubId);
  };
  const tally = new Map();
  const add = (player, clubId, goals, assists = 0, simulated = false) => {
    if (!player || (!goals && !assists)) return;
    const key = player.key || `${clubId}|${player.name.toLowerCase()}`;
    const row = tally.get(key) || {
      key, name: player.name, clubId, leagueId,
      age: player.age || null, shirt: player.shirt || null,
      nat: player.nat || "", pos: player.pos ?? null,
      portrait: player.portrait ?? null, goals: 0, assists: 0,
      simulatedGoals: 0, simulatedAssists: 0, source: "reel",
    };
    row.goals += goals;
    row.assists += assists;
    if (simulated) {
      row.simulatedGoals += goals;
      row.simulatedAssists += assists;
      if (row.simulatedGoals >= row.goals &&
          row.simulatedAssists >= row.assists) row.source = "ancien-simule";
    } else if (row.goals > row.simulatedGoals ||
               row.assists > row.simulatedAssists) {
      row.source = "reel";
    }
    tally.set(key, row);
  };
  // ~3 buts sur 4 ont un passeur décisif.
  const addAssist = (clubId, rng, scorerKey) => {
    if (rng() > 0.75) return;
    const passer = pickScorer(mod, clubId, rng, ASSIST_WEIGHT, scorerKey,
      poolFor(clubId));
    if (passer) add(passer, clubId, 0, 1, true);
  };
  // Noms saisis pour un vrai score : « Domicile x2 | Extérieur »
  // pour les buteurs, même format pour les passeurs.
  const writtenSide = (text, isHome) => {
    const parts = String(text || "").split("|");
    return parseScorersText(isHome ? parts[0] : parts[1] || "");
  };
  const addWritten = (clubId, list, kind, cap) => {
    let left = cap;
    for (const sc of list) {
      if (left <= 0) break;
      const inSquad = findWrittenScorer(poolFor(clubId), sc.name);
      const counted = Math.min(sc.goals, left);
      const player = inSquad ||
        { name: sc.name, key: `${clubId}|${sc.name.toLowerCase()}` };
      if (kind === "goals") add(player, clubId, counted);
      else add(player, clubId, 0, counted);
      left -= counted;
    }
    return cap - left;
  };
  const myMatches = (career.matches || [])
    .filter((m) => m.played && m.worldSeason === career.season &&
      m.worldRound >= fromRound && m.worldRound <= toRound);
  for (let round = fromRound; round <= toRound; round++) {
    const results = ((world.resultsByRound || {})[round] || {})[leagueId] || [];
    for (const m of results) {
      if (m.hg == null || m.ag == null) continue; // score réel à saisir
      const legacy = m.source === "ancien-simule" ||
        (!m.source && !m.mine);
      const rng = seededRng(`${career.id}-buteurs-${career.season}-${round}-${m.h}-${m.a}`);
      const sides = [
        { clubId: m.h, goals: m.hg },
        { clubId: m.a, goals: m.ag },
      ];
      for (const side of sides) {
        let remaining = side.goals;
        if (m.mine && side.clubId === career.club.clubId) {
          // Les buteurs écrits par Dawells comptent d'abord.
          const mine = myMatches.find((x) => x.worldRound === round);
          for (const s of parseScorersText(mine && mine.scorers)) {
            const inSquad = findWrittenScorer(career.squad, s.name);
            const counted = Math.min(s.goals, remaining);
            const scorer = inSquad ||
              { name: s.name, key: `collection|${s.name.toLowerCase()}` };
            add(scorer, side.clubId, counted);
            remaining -= counted;
          }
          const mineMatch = myMatches.find((x) => x.worldRound === round);
          addWritten(side.clubId,
            parseScorersText(mineMatch && mineMatch.assists), "assists", side.goals);
        }
        // Étape 10 : buteurs adverses écrits par Dawells. Le joueur qui
        // marque contre nous voit son compteur actualisé immédiatement
        // dans le classement vivant, avant la cérémonie mensuelle.
        if (m.mine && side.clubId !== career.club.clubId) {
          const mine = myMatches.find((x) => x.worldRound === round);
          for (const sc of parseScorersText(mine && mine.opponentScorers)) {
            const inSquad = findWrittenScorer(poolFor(side.clubId), sc.name);
            const counted = Math.min(sc.goals, remaining);
            const scorer = inSquad ||
              { name: sc.name, key: `${side.clubId}|${sc.name.toLowerCase()}` };
            add(scorer, side.clubId, counted);
            remaining -= counted;
          }
          const mineMatch = myMatches.find((x) => x.worldRound === round);
          addWritten(side.clubId,
            parseScorersText(mineMatch && mineMatch.opponentAssists),
            "assists", side.goals);
        }
        if (!legacy) {
          // Vrai score : seuls les buteurs/passeurs saisis comptent.
          const isHome = side.clubId === m.h;
          if (!m.mine) {
            addWritten(side.clubId, writtenSide(m.scorersText, isHome),
              "goals", side.goals);
            addWritten(side.clubId, writtenSide(m.assistsText, isHome),
              "assists", side.goals);
          }
          remaining = 0;
        }
        for (let g = 0; g < remaining; g++) {
          const scorer = pickScorer(mod, side.clubId, rng, POS_WEIGHT, null,
            poolFor(side.clubId));
          if (scorer) {
            add(scorer, side.clubId, 1, 0, true);
            addAssist(side.clubId, rng, scorer.key);
          } else {
            const found = clubOf(side.clubId);
            add({ name: `Buteur de ${found ? found.club.nom : "l'équipe"}`,
              key: `${side.clubId}|buteur` }, side.clubId, 1, 0, true);
          }
        }
      }
    }
  }
  const all = [...tally.values()];
  const scorers = [...all].sort((a, b) =>
    b.goals - a.goals || b.assists - a.assists || a.name.localeCompare(b.name));
  const assisters = [...all].filter((x) => x.assists > 0).sort((a, b) =>
    b.assists - a.assists || b.goals - a.goals || a.name.localeCompare(b.name));
  return { leagueId, scorers, assisters };
}

// Instantané top 20 réel saisi par Dawells : il fait foi pour la
// saison à sa journée ; les noms saisis des journées suivantes
// s'ajoutent par-dessus. Pour une période mensuelle, la différence
// entre deux instantanés (début/fin) donne le mois, sinon on garde
// le calcul par noms saisis / anciens simulés marqués.
export function computeScorers(career, mod, fromRound, toRound) {
  const base = computeScorersBase(career, mod, fromRound, toRound);
  const snapshots = career.world?.realLeague?.scorers?.snapshots || {};
  const rounds = Object.keys(snapshots).map(Number)
    .filter((r) => r >= 1 && r <= toRound).sort((a, b) => a - b);
  if (!rounds.length || !base.leagueId) return base;
  const latestRound = rounds[rounds.length - 1];
  let snapshotEntries = null;
  let baseFrom = null;
  if (fromRound <= 1) {
    snapshotEntries = snapshots[String(latestRound)] || [];
    baseFrom = latestRound + 1;
  } else if (snapshots[String(fromRound - 1)] && latestRound >= fromRound) {
    const before = new Map((snapshots[String(fromRound - 1)] || [])
      .map((e) => [e.key, e]));
    snapshotEntries = (snapshots[String(latestRound)] || []).map((e) => {
      const prev = before.get(e.key);
      return { ...e,
        goals: Math.max(0, e.goals - (prev ? prev.goals : 0)),
        assists: Math.max(0, e.assists - (prev ? prev.assists : 0)) };
    }).filter((e) => e.goals || e.assists);
    baseFrom = latestRound + 1;
  }
  if (!snapshotEntries) return base;
  const tally = new Map();
  const enrich = (entry) => {
    const known = [...(base.scorers || []), ...(base.assisters || [])]
      .find((x) => x.key === entry.key ||
        (x.clubId === entry.clubId &&
         x.name.toLowerCase() === entry.name.toLowerCase()));
    return { age: null, shirt: null, nat: "", pos: null, portrait: null,
      simulatedGoals: 0, simulatedAssists: 0, source: "reel",
      ...(known || {}), ...entry,
      simulatedGoals: 0, simulatedAssists: 0, source: "reel" };
  };
  for (const e of snapshotEntries) tally.set(e.key, enrich(e));
  if (baseFrom <= toRound) {
    const extra = computeScorersBase(career, mod, baseFrom, toRound);
    for (const row of extra.scorers || []) {
      const cur = tally.get(row.key) ||
        [...tally.values()].find((x) => x.clubId === row.clubId &&
          x.name.toLowerCase() === row.name.toLowerCase());
      if (cur) {
        cur.goals += row.goals; cur.assists += row.assists;
        cur.simulatedGoals += row.simulatedGoals || 0;
        cur.simulatedAssists += row.simulatedAssists || 0;
      } else tally.set(row.key, { ...row });
    }
  }
  const all = [...tally.values()].filter((x) => x.goals || x.assists);
  const scorers = [...all].sort((a, b) =>
    b.goals - a.goals || b.assists - a.assists || a.name.localeCompare(b.name));
  const assisters = [...all].filter((x) => x.assists > 0).sort((a, b) =>
    b.assists - a.assists || b.goals - a.goals || a.name.localeCompare(b.name));
  return { leagueId: base.leagueId, scorers, assisters,
    manualSnapshotRound: latestRound };
}


function periodPoints(career, leagueId, fromRound, toRound) {
  const table = new Map();
  const row = (clubId) => {
    if (!table.has(clubId)) {
      table.set(clubId, { clubId, points: 0, gf: 0, ga: 0, wins: 0 });
    }
    return table.get(clubId);
  };
  for (let round = fromRound; round <= toRound; round++) {
    const results = ((career.world.resultsByRound || {})[round] || {})[leagueId] || [];
    for (const m of results) {
      if (m.hg == null || m.ag == null) continue;
      const home = row(m.h), away = row(m.a);
      home.gf += m.hg; home.ga += m.ag;
      away.gf += m.ag; away.ga += m.hg;
      if (m.hg > m.ag) { home.points += 3; home.wins++; }
      else if (m.hg < m.ag) { away.points += 3; away.wins++; }
      else { home.points++; away.points++; }
    }
  }
  return [...table.values()].sort((a, b) =>
    b.points - a.points || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf);
}

export function coachOfClub(club) {
  if (!club) return null;
  return COACHES.find((c) =>
    String(c.statut || "").split(" /")[0].trim() === club.nom) || null;
}

// Une cérémonie de fin de mois : lauréats de la période + classement
// des buteurs de la saison actualisé à cette date.
export function computeMonthlyAward(career, mod, round) {
  const month = monthOfRound(round);
  const fromRound = round - ROUNDS_PER_MONTH + 1;
  const period = computeScorers(career, mod, fromRound, round);
  const season = computeScorers(career, mod, 1, round);
  const league = findLeague(period.leagueId);
  const bestClubRow = period.leagueId
    ? periodPoints(career, period.leagueId, fromRound, round)[0] : null;
  const bestClub = bestClubRow ? clubOf(bestClubRow.clubId) : null;
  // Si le meilleur club du mois est le tien, l'entraîneur du mois
  // candidat est le manager réel que tu incarnes, pas le manager
  // par défaut du club dans la base.
  const coach = bestClub && bestClub.club.id === career.club.clubId
    ? (career.coachId ? { id: career.coachId, nom: career.manager } : null)
    : (bestClub ? coachOfClub(bestClub.club) : null);
  const young = period.scorers.find((s) => s.age && s.age <= 21) ||
    season.scorers.find((s) => s.age && s.age <= 21) || null;
  // Étape 10 : résultats de l'équipe sur le mois (jalousie, patience)
  // et vote du joueur du mois à 5 voix égales, en attente du vote de
  // l'entraîneur. Le lauréat provisoire reste le meilleur buteur du
  // mois tant que Dawells n'a pas voté.
  const myRow = bestClubRow && period.leagueId
    ? periodPoints(career, period.leagueId, fromRound, round)
        .find((r) => r.clubId === career.club.clubId) : null;
  const periodTeam = myRow
    ? { points: myRow.points, wins: myRow.wins,
        draws: Math.max(0, ROUNDS_PER_MONTH - myRow.wins -
          Math.max(0, Math.round((ROUNDS_PER_MONTH * 3 - myRow.points) / 3))),
        losses: 0, gf: myRow.gf, ga: myRow.ga }
    : { points: 0, wins: 0, draws: 0, losses: 0, gf: 0, ga: 0 };
  // Pertes déduites proprement des résultats de mon club.
  {
    let w = 0, d = 0, l = 0;
    for (let r = fromRound; r <= round; r++) {
      const res = ((career.world.resultsByRound || {})[r] || {})[period.leagueId] || [];
      for (const m of res) {
        if (m.hg == null || m.ag == null) continue;
        if (m.h !== career.club.clubId && m.a !== career.club.clubId) continue;
        const gf = m.h === career.club.clubId ? m.hg : m.ag;
        const ga = m.h === career.club.clubId ? m.ag : m.hg;
        if (gf > ga) w++; else if (gf < ga) l++; else d++;
      }
    }
    periodTeam.wins = w; periodTeam.draws = d; periodTeam.losses = l;
    periodTeam.points = w * 3 + d;
  }
  const awardBase = {
    season: career.season, round, monthNumero: month.numero,
    monthNom: month.nom, leagueId: period.leagueId,
  };
  const votes = computeMonthlyVotes({
    career, award: awardBase,
    periodScorers: period.scorers, seasonScorers: season.scorers,
  });
  return {
    season: career.season,
    round,
    monthNumero: month.numero,
    monthNom: month.nom,
    leagueId: period.leagueId,
    leagueNom: league ? league.nom : "",
    player: period.scorers[0] || null,
    teamPlayer: null,
    votes,
    votesApplied: false,
    periodTeam,
    periodScorers: period.scorers.slice(0, TOP_LIMIT),
    young,
    coach: bestClub ? {
      coachId: coach ? coach.id : null,
      coachNom: coach ? coach.nom
        : (bestClub.club.id === career.club.clubId ? career.manager : `Le staff de ${bestClub.club.nom}`),
      clubId: bestClub.club.id,
      points: bestClubRow.points,
      wins: bestClubRow.wins,
      gf: bestClubRow.gf,
      ga: bestClubRow.ga,
    } : null,
    topScorers: season.scorers.slice(0, TOP_LIMIT),
    topAssists: season.assisters.slice(0, TOP_LIMIT),
  };
}

// Empreinte des données qui nourrissent une cérémonie : scores finaux
// du championnat jusqu'à sa journée, buteurs écrits, effectif actuel.
// Si Dawells corrige un résultat ou un buteur après la cérémonie,
// l'empreinte change et la cérémonie est actualisée au lieu de garder
// les anciens chiffres (le vote déjà appliqué, lui, est conservé).
function awardFingerprint(career, round) {
  const leagueId = career.club.clubId
    ? clubLeagueId(career.world, career.club.clubId) : null;
  const parts = [career.season, round, leagueId || ""];
  for (let r = 1; r <= round; r++) {
    const results = ((career.world.resultsByRound || {})[r] || {})[leagueId] || [];
    for (const m of results) {
      parts.push(`${m.h}:${m.hg}-${m.ag}:${m.a}:${m.source || ""}:` +
        `${m.scorersText || ""}|${m.assistsText || ""}`);
    }
  }
  for (const m of career.matches || []) {
    if (m.played && m.worldSeason === career.season &&
        m.worldRound >= 1 && m.worldRound <= round) {
      parts.push(`mine:${m.worldRound}:${m.scoreFor}-${m.scoreAgainst}:` +
        `${m.scorers || ""}|${m.opponentScorers || ""}|` +
        `${m.assists || ""}|${m.opponentAssists || ""}`);
    }
  }
  const snapshots = career.world?.realLeague?.scorers?.snapshots || {};
  for (const [r, entries] of Object.entries(snapshots)) {
    if (Number(r) <= round) {
      parts.push(`top20:${r}:` + (entries || [])
        .map((e) => `${e.key}:${e.goals}/${e.assists}`).join(","));
    }
  }
  // L'effectif n'entre pas dans l'empreinte : un transfert ne réécrit
  // pas les cérémonies passées, seule une correction de résultat le fait.
  return hashSeed(parts.join(";")).toString(36);
}

// Crée les cérémonies des mois terminés pas encore célébrés, et
// actualise celles dont les données ont changé (édition de résultat).
// La saison fait 20 matchs : jamais de cérémonie au-delà de la
// journée 20, même si le monde simule ses journées restantes au bilan
// (avant, une cérémonie fantôme de journée 25 apparaissait).
// Retourne le nombre ajouté/actualisé (l'appelant sauvegarde).
export function ensureMonthlyAwardsData(career, mod) {
  if (!career || !career.world || !mod) return 0;
  if (!Array.isArray(career.world.monthlyAwards)) {
    career.world.monthlyAwards = [];
  }
  let added = 0;
  const before = career.world.monthlyAwards.length;
  career.world.monthlyAwards = career.world.monthlyAwards.filter((a) =>
    !(a.season === career.season && a.round > 20));
  if (career.world.monthlyAwards.length !== before) added++;
  const lastRound = Math.min(career.world.round, 20);
  for (let round = ROUNDS_PER_MONTH;
       round <= lastRound;
       round += ROUNDS_PER_MONTH) {
    const idx = career.world.monthlyAwards.findIndex((a) =>
      a.season === career.season && a.round === round);
    const fingerprint = awardFingerprint(career, round);
    if (idx === -1) {
      const award = computeMonthlyAward(career, mod, round);
      award.fingerprint = fingerprint;
      career.world.monthlyAwards.push(award);
      added++;
    } else if (career.world.monthlyAwards[idx].fingerprint !== fingerprint ||
               !career.world.monthlyAwards[idx].votes ||
               !career.world.monthlyAwards[idx].topAssists) {
      const old = career.world.monthlyAwards[idx];
      const fresh = computeMonthlyAward(career, mod, round);
      fresh.fingerprint = fingerprint;
      if (old.votesApplied) {
        // Le vote a eu lieu : lauréats et voix figés, seuls les
        // classements et chiffres du mois sont actualisés.
        fresh.votes = old.votes;
        fresh.votesApplied = true;
        fresh.player = old.player || fresh.player;
        fresh.teamPlayer = old.teamPlayer || null;
      } else if (!old.votes && old.player) {
        // Cérémonie d'avant les votes : on ajoute le vote sans changer
        // les lauréats déjà affichés tant que Dawells n'a pas voté,
        // sauf si les données ont changé depuis (édition).
        if (old.fingerprint === fingerprint) {
          fresh.player = old.player;
          fresh.young = old.young || fresh.young;
          fresh.coach = old.coach || fresh.coach;
        }
      }
      career.world.monthlyAwards[idx] = fresh;
      added++;
    }
  }
  return added;
}
