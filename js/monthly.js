// iFutiball — rythme mensuel de Dawells (étape 9).
//
// Tous les 5 matchs joués, un mois passe dans le monde, matchs
// simulés compris. À chaque fin de mois (journées 5, 10, 15, 20…) :
// actualisation du classement des meilleurs buteurs du championnat
// de Dawells et cérémonie des récompenses du mois — joueur du mois,
// jeune joueur du mois (21 ans et moins), entraîneur du mois.
// L'historique des lauréats est conservé dans world.monthlyAwards.
//
// Les buteurs des matchs simulés sont attribués de façon déterministe
// (graine carrière + journée + match) aux vrais joueurs des effectifs,
// pondérés par poste : un avant-centre marque plus qu'un défenseur.
// Les buts de Dawells viennent de ses buteurs saisis quand il les
// écrit, sinon de son effectif. Aucune note de jeu utilisée.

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
    const cleaned = part.replace(/\d+\s*['’]?\s*(\+\d+)?/g, " ").trim();
    if (cleaned) current = cleaned;
    if (current) out.set(current, (out.get(current) || 0) + 1);
  }
  return [...out.entries()].map(([name, goals]) => ({ name, goals }));
}

function clubOf(clubId) {
  for (const league of LEAGUES) {
    const club = league.clubs.find((c) => c.id === clubId);
    if (club) return { club, league };
  }
  return null;
}

function pickScorer(mod, clubId, rng, weights = POS_WEIGHT, excludeKey = null) {
  const squad = mod.squadOf(clubId) || [];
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
export function computeScorers(career, mod, fromRound, toRound) {
  const world = career.world;
  const leagueId = career.club.clubId
    ? clubLeagueId(world, career.club.clubId) : null;
  if (!leagueId || !mod) return { leagueId, scorers: [] };
  const tally = new Map();
  const add = (player, clubId, goals, assists = 0) => {
    if (!player || (!goals && !assists)) return;
    const key = player.key || `${clubId}|${player.name.toLowerCase()}`;
    const row = tally.get(key) || {
      key, name: player.name, clubId, leagueId,
      age: player.age || null, shirt: player.shirt || null,
      nat: player.nat || "", pos: player.pos ?? null,
      portrait: player.portrait ?? null, goals: 0, assists: 0,
    };
    row.goals += goals;
    row.assists += assists;
    tally.set(key, row);
  };
  // ~3 buts sur 4 ont un passeur décisif.
  const addAssist = (clubId, rng, scorerKey) => {
    if (rng() > 0.75) return;
    const passer = pickScorer(mod, clubId, rng, ASSIST_WEIGHT, scorerKey);
    if (passer) add(passer, clubId, 0, 1);
  };
  const myMatches = (career.matches || [])
    .filter((m) => m.played && m.worldSeason === career.season &&
      m.worldRound >= fromRound && m.worldRound <= toRound);
  for (let round = fromRound; round <= toRound; round++) {
    const results = ((world.resultsByRound || {})[round] || {})[leagueId] || [];
    for (const m of results) {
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
            const inSquad = (career.squad || []).find((pl) =>
              pl.name.toLowerCase().includes(s.name.toLowerCase()) ||
              s.name.toLowerCase().includes(pl.name.toLowerCase()));
            const counted = Math.min(s.goals, remaining);
            const scorer = inSquad ||
              { name: s.name, key: `collection|${s.name.toLowerCase()}` };
            add(scorer, side.clubId, counted);
            for (let g = 0; g < counted; g++) addAssist(side.clubId, rng, scorer.key);
            remaining -= counted;
          }
        }
        // Étape 10 : buteurs adverses écrits par Dawells. Le joueur qui
        // marque contre nous voit son compteur actualisé immédiatement
        // dans le classement vivant, avant la cérémonie mensuelle.
        if (m.mine && side.clubId !== career.club.clubId) {
          const mine = myMatches.find((x) => x.worldRound === round);
          for (const sc of parseScorersText(mine && mine.opponentScorers)) {
            const inSquad = (mod.squadOf(side.clubId) || []).find((pl) =>
              pl.name.toLowerCase().includes(sc.name.toLowerCase()) ||
              sc.name.toLowerCase().includes(pl.name.toLowerCase()));
            const counted = Math.min(sc.goals, remaining);
            const scorer = inSquad ||
              { name: sc.name, key: `${side.clubId}|${sc.name.toLowerCase()}` };
            add(scorer, side.clubId, counted);
            for (let g = 0; g < counted; g++) addAssist(side.clubId, rng, scorer.key);
            remaining -= counted;
          }
        }
        for (let g = 0; g < remaining; g++) {
          const scorer = pickScorer(mod, side.clubId, rng);
          if (scorer) {
            add(scorer, side.clubId, 1);
            addAssist(side.clubId, rng, scorer.key);
          } else {
            const found = clubOf(side.clubId);
            add({ name: `Buteur de ${found ? found.club.nom : "l'équipe"}`,
              key: `${side.clubId}|buteur` }, side.clubId, 1);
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

// Crée les cérémonies des mois terminés pas encore célébrés.
// Retourne le nombre ajouté (l'appelant sauvegarde).
export function ensureMonthlyAwardsData(career, mod) {
  if (!career || !career.world || !mod) return 0;
  if (!Array.isArray(career.world.monthlyAwards)) {
    career.world.monthlyAwards = [];
  }
  let added = 0;
  for (let round = ROUNDS_PER_MONTH;
       round <= career.world.round;
       round += ROUNDS_PER_MONTH) {
    const idx = career.world.monthlyAwards.findIndex((a) =>
      a.season === career.season && a.round === round);
    if (idx === -1) {
      career.world.monthlyAwards.push(computeMonthlyAward(career, mod, round));
      added++;
    } else if (!career.world.monthlyAwards[idx].votes &&
               career.world.monthlyAwards[idx].season === career.season) {
      // Cérémonie d'avant l'étape 10 : on ajoute le vote à 5 voix,
      // en attente du vote de l'entraîneur, sans changer les lauréats
      // déjà affichés tant qu'il n'a pas voté.
      const old = career.world.monthlyAwards[idx];
      const fresh = computeMonthlyAward(career, mod, round);
      career.world.monthlyAwards[idx] = { ...fresh,
        player: old.player || fresh.player, young: old.young || fresh.young,
        coach: old.coach || fresh.coach };
      added++;
    } else if (!career.world.monthlyAwards[idx].topAssists) {
      // Cérémonie d'avant les passeurs : on la complète (top 20 + assists).
      career.world.monthlyAwards[idx] = computeMonthlyAward(career, mod, round);
      added++;
    }
  }
  return added;
}
