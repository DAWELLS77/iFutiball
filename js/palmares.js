// iFutiball — palmarès personnel du manager (Dawells, 2026-12-22 :
// « le joueur puisse regarder son palmarès personnel. Ces ligues
// gagné avec le moteur efootball. Ces coupes gagné en simulation.
// Ces distinction personnel Etc... »).
//
// Logique pure, aucun DOM, testable en Node. Tout vient des données
// réelles de la carrière, rien n'est inventé :
// - Ligues gagnées « moteur eFootball » : ton championnat, joué match
//   par match dans eFootball, résultats saisis par toi. Le titre est
//   lu dans l'historique du monde (champions par saison) et, pour la
//   saison en cours terminée, dans le bilan en attente.
// - Coupes / Europe gagnées « simulation iFutiball » : coupes
//   nationales, Ligue des Champions, Europa, Conférence simulées par
//   le monde vivant, sans pouvoir du joueur sur les résultats.
// - Distinctions : entraîneur du mois (cérémonies mensuelles),
//   entraîneur de l'année et nominations (cérémonie annuelle),
//   missions de la direction accomplies, objectifs de bloc réussis.
// - Finales perdues, montées/descentes, frise saison par saison,
//   records personnels depuis tes résultats saisis, clubs dirigés.
//
// Historique : les saisons d'avant la v30 n'ont pas d'instantané
// « mon club » dans world.history ; elles sont attribuées à ton club
// actuel (même règle que les écussons de carrière existants) et le
// drapeau `legacyAttribution` le signale honnêtement à l'écran.
// À partir de la v30, chaque bilan historise club, classement,
// points, stats eFootball et finalistes : attribution exacte même
// après un changement de club.

function seasonLabelOf(career, season) {
  const start = (career.seasonStartYear || 2026) + (season - 1);
  return `${start}-${start + 1}`;
}

function leagueName(leagues, leagueId) {
  const league = (leagues || []).find((l) => l.id === leagueId);
  return league ? league.nom : (leagueId || "");
}

function clubName(leagues, clubId, fallback) {
  for (const league of leagues || []) {
    const club = league.clubs.find((c) => c.id === clubId);
    if (club) return club.nom;
  }
  return fallback || clubId || "";
}

// Classement d'une ligue depuis les tables du monde (même tri que
// world.standings, sans dépendre du module monde).
function tableRows(world, leagues, leagueId) {
  const ids = (world && world.compositions && world.compositions[leagueId]) || [];
  const table = (world && world.tables && world.tables[leagueId]) || {};
  const forceOf = (clubId) => {
    for (const league of leagues || []) {
      const club = league.clubs.find((c) => c.id === clubId);
      if (club) return club.force || 0;
    }
    return 0;
  };
  return ids.map((id) => {
    const s = table[id] || [0, 0, 0, 0, 0, 0, 0, 0];
    return { clubId: id, played: s[0], wins: s[1], draws: s[2],
      losses: s[3], gf: s[4], ga: s[5], gd: s[4] - s[5], points: s[6] };
  // Même tri que world.standings (points, diff, buts, force, nom) :
  // avant, à égalité parfaite le palmarès pouvait afficher un rang
  // différent de celui du Monde vivant.
  }).sort((a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf ||
    forceOf(b.clubId) - forceOf(a.clubId) ||
    clubName(leagues, a.clubId).localeCompare(clubName(leagues, b.clubId)))
    .map((row, i) => ({ ...row, rank: i + 1 }));
}

function leagueOfClub(world, clubId) {
  if (!world || !clubId) return null;
  for (const [leagueId, ids] of Object.entries(world.compositions || {})) {
    if (ids.includes(clubId)) return leagueId;
  }
  return null;
}

// Finaliste d'une compétition à élimination directe terminée.
function finalistOf(comp) {
  if (!comp || !comp.winner || !Array.isArray(comp.rounds)) return null;
  for (let i = comp.rounds.length - 1; i >= 0; i--) {
    const matches = comp.rounds[i].matches || [];
    const final = matches.find((m) => m.winner === comp.winner &&
      m.home && m.away);
    if (final) return final.home === comp.winner ? final.away : final.home;
  }
  return null;
}

// Stats eFootball (résultats saisis par le joueur) par saison.
function matchStatsBySeason(career) {
  const bySeason = new Map();
  const played = (career.matches || []).filter((m) =>
    m.played && m.scoreFor != null && m.scoreAgainst != null);
  for (const m of played) {
    const season = m.worldSeason || m.season || null;
    if (!season) continue;
    const row = bySeason.get(season) || { season, played: 0, wins: 0,
      draws: 0, losses: 0, gf: 0, ga: 0, points: 0, cleanSheets: 0 };
    row.played++;
    row.gf += m.scoreFor;
    row.ga += m.scoreAgainst;
    if (m.scoreAgainst === 0) row.cleanSheets++;
    if (m.scoreFor > m.scoreAgainst) { row.wins++; row.points += 3; }
    else if (m.scoreFor < m.scoreAgainst) row.losses++;
    else { row.draws++; row.points += 1; }
    bySeason.set(season, row);
  }
  return bySeason;
}

export function computeManagerPalmares(career, leagues) {
  const empty = {
    manager: career ? career.manager : "",
    counts: { leagueTitles: 0, cups: 0, europe: 0, totalTrophies: 0,
      finalsLost: 0, promotions: 0, relegations: 0, coachOfMonth: 0,
      coachOfYear: 0, missionsDone: 0, blockObjectivesDone: 0 },
    leagueTitles: [], simulatedTrophies: [], finalsLost: [],
    distinctions: [], playerDistinctions: [], international: [],
    missionsDone: [], movements: [], timeline: [], clubs: [],
    records: null, currentSeason: null, legacyAttribution: false,
    hasAnything: false,
  };
  if (!career) return empty;

  const world = career.world || null;
  const myId = career.club ? career.club.clubId : null;
  // Une saison historisée deux fois (double validation ancienne) ne
  // compte pas ses trophées deux fois : on garde la dernière entrée.
  const historyBySeason = new Map();
  for (const h of (world && Array.isArray(world.history)) ? world.history : []) {
    if (h && h.season != null) historyBySeason.set(h.season, h);
  }
  const history = [...historyBySeason.values()];
  const historySeasons = new Set(history.map((h) => h.season));
  const matchStats = matchStatsBySeason(career);

  const leagueTitles = [];
  const simulatedTrophies = [];
  const finalsLost = [];
  const movements = [];
  const timeline = [];
  let legacyAttribution = false;

  const addSimulated = (season, kind, comp, mineId, mineName, current) => {
    if (!comp || !mineId) return;
    if (comp.winner === mineId) {
      simulatedTrophies.push({ season, label: seasonLabelOf(career, season),
        kind, compId: comp.id, compName: comp.nom, clubId: mineId,
        clubName: mineName, current: Boolean(current) });
    } else if (comp.finalist === mineId && comp.winner) {
      finalsLost.push({ season, label: seasonLabelOf(career, season),
        kind, compId: comp.id, compName: comp.nom, clubId: mineId,
        clubName: mineName, winnerId: comp.winner,
        winnerName: clubName(leagues, comp.winner), current: Boolean(current) });
    }
  };

  // ---- Saisons passées (historique du monde) ----
  for (const h of [...history].sort((a, b) => a.season - b.season)) {
    const snap = h.myClub && h.myClub.clubId ? h.myClub : null;
    const mineId = snap ? snap.clubId : myId;
    if (!snap && mineId) legacyAttribution = true;
    const mineName = snap ? (snap.clubName || clubName(leagues, mineId))
      : (career.club ? career.club.name : clubName(leagues, mineId));
    const label = seasonLabelOf(career, h.season);
    const seasonTrophies = [];

    // Titre de ligue (moteur eFootball : ton championnat joué dans le jeu).
    let championLeagueId = null;
    for (const [leagueId, championId] of Object.entries(h.champions || {})) {
      if (mineId && championId === mineId) championLeagueId = leagueId;
    }
    if (championLeagueId) {
      leagueTitles.push({ season: h.season, label,
        leagueId: championLeagueId,
        leagueName: leagueName(leagues, championLeagueId),
        clubId: mineId, clubName: mineName,
        points: snap ? snap.points : null,
        wins: snap ? snap.wins : null, draws: snap ? snap.draws : null,
        losses: snap ? snap.losses : null,
        gf: snap ? snap.gf : null, ga: snap ? snap.ga : null,
        current: false });
      seasonTrophies.push(leagueName(leagues, championLeagueId));
    }
    for (const w of h.cupWinners || []) {
      addSimulated(h.season, "coupe", w, mineId, mineName, false);
      if (w.winner === mineId) seasonTrophies.push(w.nom);
    }
    for (const w of h.europeWinners || []) {
      addSimulated(h.season, "europe", w, mineId, mineName, false);
      if (w.winner === mineId) seasonTrophies.push(w.nom);
    }
    for (const mv of h.movements || []) {
      if (mineId && (mv.promoted || []).includes(mineId)) {
        movements.push({ season: h.season, label, type: "promotion",
          clubId: mineId, clubName: mineName,
          fromLeagueId: mv.d2, toLeagueId: mv.d1,
          fromLeagueName: leagueName(leagues, mv.d2),
          toLeagueName: leagueName(leagues, mv.d1) });
      }
      if (mineId && (mv.relegated || []).includes(mineId)) {
        movements.push({ season: h.season, label, type: "relegation",
          clubId: mineId, clubName: mineName,
          fromLeagueId: mv.d1, toLeagueId: mv.d2,
          fromLeagueName: leagueName(leagues, mv.d1),
          toLeagueName: leagueName(leagues, mv.d2) });
      }
    }
    const stats = h.mySeasonStats || matchStats.get(h.season) || null;
    timeline.push({ season: h.season, label, clubId: mineId,
      clubName: mineName,
      leagueId: snap ? snap.leagueId : (championLeagueId || null),
      leagueName: snap ? leagueName(leagues, snap.leagueId)
        : (championLeagueId ? leagueName(leagues, championLeagueId) : ""),
      rank: snap ? snap.rank : (h.myRank || null),
      points: snap ? snap.points : null,
      wins: snap ? snap.wins : null, draws: snap ? snap.draws : null,
      losses: snap ? snap.losses : null,
      gf: snap ? snap.gf : null, ga: snap ? snap.ga : null,
      played: stats ? stats.played : null,
      matchStats: stats, champion: Boolean(championLeagueId),
      trophies: seasonTrophies, trophyChallenge: Boolean(h.trophyAchieved),
      current: false, complete: true });
  }

  // ---- Saison en cours ----
  let currentSeason = null;
  if (world && world.season === career.season &&
      !historySeasons.has(career.season)) {
    const label = seasonLabelOf(career, career.season);
    const seasonTrophies = [];
    for (const comp of world.competitions || []) {
      if (!comp.winner) continue;
      const entry = { id: comp.id, nom: comp.nom, winner: comp.winner,
        finalist: finalistOf(comp) };
      addSimulated(career.season, comp.type === "europe" ? "europe" : "coupe",
        entry, myId, career.club.name, true);
      if (comp.winner === myId) seasonTrophies.push(comp.nom);
    }
    const myLeagueId = leagueOfClub(world, myId) ||
      (career.club ? career.club.leagueId : null);
    const rows = myLeagueId ? tableRows(world, leagues, myLeagueId) : [];
    const myRow = rows.find((r) => r.clubId === myId) || null;
    const seasonDone = Boolean(world.completed || world.pendingReview);
    let champion = false;
    if (seasonDone && myId) {
      const champions = world.pendingReview
        ? (world.pendingReview.champions || {}) : {};
      if (world.pendingReview) {
        champion = myLeagueId != null && champions[myLeagueId] === myId;
      } else if (rows.length) {
        champion = rows[0].clubId === myId;
      }
      if (champion) {
        leagueTitles.push({ season: career.season, label,
          leagueId: myLeagueId, leagueName: leagueName(leagues, myLeagueId),
          clubId: myId, clubName: career.club.name,
          points: myRow ? myRow.points : null,
          wins: myRow ? myRow.wins : null, draws: myRow ? myRow.draws : null,
          losses: myRow ? myRow.losses : null,
          gf: myRow ? myRow.gf : null, ga: myRow ? myRow.ga : null,
          current: true });
        seasonTrophies.unshift(leagueName(leagues, myLeagueId));
      }
    }
    const stats = matchStats.get(career.season) || null;
    currentSeason = { season: career.season, label,
      leagueId: myLeagueId, leagueName: leagueName(leagues, myLeagueId),
      rank: myRow ? myRow.rank : null,
      points: myRow ? myRow.points : null,
      wins: myRow ? myRow.wins : null, draws: myRow ? myRow.draws : null,
      losses: myRow ? myRow.losses : null,
      gf: myRow ? myRow.gf : null, ga: myRow ? myRow.ga : null,
      round: world.round || 0, complete: seasonDone, champion,
      trophies: seasonTrophies, matchStats: stats };
    timeline.push({ season: career.season, label, clubId: myId,
      clubName: career.club.name, leagueId: myLeagueId,
      leagueName: leagueName(leagues, myLeagueId),
      rank: currentSeason.rank, points: currentSeason.points,
      wins: currentSeason.wins, draws: currentSeason.draws,
      losses: currentSeason.losses, gf: currentSeason.gf,
      ga: currentSeason.ga, played: stats ? stats.played : null,
      matchStats: stats, champion, trophies: seasonTrophies,
      trophyChallenge: Boolean(world.trophyAchieved),
      current: true, complete: seasonDone });
  }

  // ---- Distinctions personnelles ----
  const distinctions = [];
  const playerDistinctions = [];
  const monthlyByKey = new Map();
  for (const a of (world && Array.isArray(world.monthlyAwards))
    ? world.monthlyAwards : []) {
    if (a) monthlyByKey.set(`${a.season}|${a.round}`, a);
  }
  const monthly = [...monthlyByKey.values()];
  // Club dirigé LA saison de la distinction (instantané historique),
  // pas le club actuel : après un changement de club, les anciennes
  // distinctions restaient perdues ou faussement attribuées.
  const myClubIdForSeason = (season) => {
    const h = historyBySeason.get(season);
    if (h && h.myClub && h.myClub.clubId) return h.myClub.clubId;
    return myId;
  };
  for (const award of monthly) {
    const label = seasonLabelOf(career, award.season);
    const coach = award.coach;
    const seasonClubId = myClubIdForSeason(award.season);
    const mineCoach = coach && (
      (career.coachId && coach.coachId === career.coachId) ||
      (coach.clubId && coach.clubId === seasonClubId &&
        coach.coachNom === career.manager));
    if (mineCoach) {
      distinctions.push({ season: award.season, label, icon: "🧠",
        title: `Entraîneur du mois — ${award.monthNom || ""}`.trim(),
        detail: `${coach.points} pts sur le mois (${coach.wins}V, ${coach.gf} buts pour, ${coach.ga} contre) avec ${clubName(leagues, coach.clubId, career.club.name)}` });
    }
    if (award.player && award.player.clubId === seasonClubId) {
      playerDistinctions.push({ season: award.season, label, icon: "⭐",
        title: `Joueur du mois du championnat — ${award.monthNom || ""}`.trim(),
        detail: `${award.player.name} (${award.player.goals || 0} buts sur le mois)` });
    }
    if (award.young && award.young.clubId === seasonClubId) {
      playerDistinctions.push({ season: award.season, label, icon: "🌱",
        title: `Jeune joueur du mois — ${award.monthNom || ""}`.trim(),
        detail: `${award.young.name}${award.young.age ? ` (${award.young.age} ans)` : ""}` });
    }
  }
  const annualBySeason = new Map();
  for (const a of career.annualAwards || []) {
    if (a && a.season != null) annualBySeason.set(a.season, a);
  }
  for (const awards of annualBySeason.values()) {
    const label = seasonLabelOf(career, awards.season);
    for (const category of awards.categories || []) {
      const winner = category.winner;
      if (category.id === "entraineur") {
        const mineWinner = winner && (winner.mine ||
          (career.coachId && winner.coachId === career.coachId) ||
          winner.name === career.manager);
        if (mineWinner) {
          distinctions.push({ season: awards.season, label, icon: "🏆",
            title: "Entraîneur de l'année",
            detail: `${winner.points || 0} pts · ${winner.rank || "—"}e du championnat · note de saison ${winner.score}` });
        } else if ((category.nominees || []).some((n) => n.mine ||
            (career.coachId && n.coachId === career.coachId) ||
            n.name === career.manager)) {
          distinctions.push({ season: awards.season, label, icon: "🎖️",
            title: "Nominé entraîneur de l'année",
            detail: `Dans les finalistes, lauréat : ${winner ? winner.name : "—"}` });
        }
      } else if (category.id === "equipe") {
        const mineTeam = (category.team || []).filter((p) => p.mine);
        if (mineTeam.length) {
          playerDistinctions.push({ season: awards.season, label, icon: "⭐",
            title: `Équipe de l'année : ${mineTeam.length} de tes joueurs`,
            detail: mineTeam.map((p) => p.name).join(", ") });
        }
      } else if (winner && winner.mine) {
        playerDistinctions.push({ season: awards.season, label,
          icon: category.icon || "🏅",
          title: `${category.label} : ${winner.name}`,
          detail: `⚽ ${winner.goals || 0} buts · 🎯 ${winner.assists || 0} passes · note de saison ${winner.score}` });
      }
    }
  }
  // Défi trophée réussi (scénario défi) : distinction marquante.
  for (const t of timeline) {
    if (t.trophyChallenge) {
      distinctions.push({ season: t.season, label: t.label, icon: "🏆",
        title: "Défi du club réussi",
        detail: `Le trophée rêvé par ${t.clubName} a été remporté cette saison-là.` });
    }
  }
  distinctions.sort((a, b) => b.season - a.season);
  playerDistinctions.sort((a, b) => b.season - a.season);

  // ---- Missions & objectifs de direction ----
  const missionsSeen = new Set();
  const missionsDone = (Array.isArray(career.missionsHistory)
    ? career.missionsHistory : []).filter((m) => {
      const key = `${m.season}|${m.label || m.type}|${m.clubName || ""}`;
      if (missionsSeen.has(key)) return false;
      missionsSeen.add(key);
      return true;
    }).map((m) => ({
      season: m.season, label: seasonLabelOf(career, m.season),
      title: m.label || m.type, clubName: m.clubName || "",
      progress: m.progress, target: m.target }));
  const judgments = (career.camps && career.camps.direction &&
    Array.isArray(career.camps.direction.judgments))
    ? career.camps.direction.judgments : [];
  const blockDone = judgments.filter((j) => j.verdict === "reussi");

  // ---- International : tes joueurs champions avec leur sélection ----
  const international = [];
  const seenIntl = new Set();
  for (const sel of (world && world.selections) || []) {
    if (sel.eventType !== "tournoi" || sel.stage !== "Vainqueur") continue;
    const key = `${sel.season}|${sel.eventName}|${sel.playerName}`;
    if (seenIntl.has(key)) continue;
    seenIntl.add(key);
    international.push({ season: sel.season,
      label: seasonLabelOf(career, sel.season),
      compName: sel.eventName, playerName: sel.playerName,
      nation: sel.nation, clubName: sel.clubName || "" });
  }
  international.sort((a, b) => b.season - a.season);

  // ---- Records personnels (résultats saisis, moteur eFootball) ----
  const playedAll = (career.matches || []).filter((m) =>
    m.played && m.scoreFor != null && m.scoreAgainst != null)
    .sort((a, b) => (a.worldSeason || a.season || 0) -
      (b.worldSeason || b.season || 0) ||
      (a.worldRound || 0) - (b.worldRound || 0) ||
      String(a.date || "").localeCompare(String(b.date || "")));
  let records = null;
  if (playedAll.length) {
    let wins = 0, draws = 0, losses = 0, gf = 0, ga = 0, cleanSheets = 0;
    let bestWinStreak = 0, curWin = 0, bestUnbeaten = 0, curUnbeaten = 0;
    let biggestWin = null;
    for (const m of playedAll) {
      gf += m.scoreFor; ga += m.scoreAgainst;
      if (m.scoreAgainst === 0) cleanSheets++;
      if (m.scoreFor > m.scoreAgainst) {
        wins++; curWin++; curUnbeaten++;
        const margin = m.scoreFor - m.scoreAgainst;
        if (!biggestWin || margin > biggestWin.margin) {
          biggestWin = { margin, scoreFor: m.scoreFor,
            scoreAgainst: m.scoreAgainst, opponent: m.opponent,
            season: m.worldSeason || m.season || null,
            label: (m.worldSeason || m.season)
              ? seasonLabelOf(career, m.worldSeason || m.season) : "" };
        }
      } else if (m.scoreFor < m.scoreAgainst) {
        losses++; curWin = 0; curUnbeaten = 0;
      } else { draws++; curWin = 0; curUnbeaten++; }
      bestWinStreak = Math.max(bestWinStreak, curWin);
      bestUnbeaten = Math.max(bestUnbeaten, curUnbeaten);
    }
    const seasonRows = [...matchStats.values()]
      .filter((r) => r.played >= 5);
    const bestOf = (key) => seasonRows.length
      ? seasonRows.reduce((best, r) => (r[key] > best[key] ? r : best))
      : null;
    const bestPoints = bestOf("points");
    const mostWins = bestOf("wins");
    const mostGoals = bestOf("gf");
    const rankedSeasons = timeline.filter((t) => t.rank);
    records = {
      played: playedAll.length, wins, draws, losses, gf, ga, cleanSheets,
      points: wins * 3 + draws,
      bestWinStreak, bestUnbeaten, biggestWin,
      bestPointsSeason: bestPoints ? { season: bestPoints.season,
        label: seasonLabelOf(career, bestPoints.season),
        value: bestPoints.points, played: bestPoints.played } : null,
      mostWinsSeason: mostWins ? { season: mostWins.season,
        label: seasonLabelOf(career, mostWins.season),
        value: mostWins.wins, played: mostWins.played } : null,
      mostGoalsSeason: mostGoals ? { season: mostGoals.season,
        label: seasonLabelOf(career, mostGoals.season),
        value: mostGoals.gf, played: mostGoals.played } : null,
      bestRank: rankedSeasons.length
        ? Math.min(...rankedSeasons.map((t) => t.rank)) : null,
    };
  }

  // ---- Clubs dirigés (dérivés de la frise + club actuel) ----
  const clubs = [];
  for (const t of timeline) {
    if (!t.clubId && !t.clubName) continue;
    const last = clubs[clubs.length - 1];
    if (last && last.clubId === t.clubId && last.clubName === t.clubName) {
      last.toSeason = t.season;
      last.seasons.push(t.season);
    } else {
      clubs.push({ clubId: t.clubId, clubName: t.clubName,
        fromSeason: t.season, toSeason: t.season, seasons: [t.season],
        current: false });
    }
  }
  if (!clubs.length && career.club) {
    clubs.push({ clubId: myId, clubName: career.club.name,
      fromSeason: career.season, toSeason: career.season,
      seasons: [career.season], current: true });
  }
  for (const club of clubs) {
    club.current = club.clubId === myId &&
      club.toSeason === career.season;
    club.titles = club.clubId
      ? leagueTitles.filter((t) => t.clubId === club.clubId).length +
        simulatedTrophies.filter((t) => t.clubId === club.clubId).length
      : 0;
  }

  leagueTitles.sort((a, b) => b.season - a.season);
  simulatedTrophies.sort((a, b) => b.season - a.season);
  finalsLost.sort((a, b) => b.season - a.season);
  movements.sort((a, b) => b.season - a.season);
  timeline.sort((a, b) => b.season - a.season);

  const counts = {
    leagueTitles: leagueTitles.length,
    cups: simulatedTrophies.filter((t) => t.kind === "coupe").length,
    europe: simulatedTrophies.filter((t) => t.kind === "europe").length,
    totalTrophies: leagueTitles.length + simulatedTrophies.length,
    finalsLost: finalsLost.length,
    promotions: movements.filter((m) => m.type === "promotion").length,
    relegations: movements.filter((m) => m.type === "relegation").length,
    coachOfMonth: distinctions.filter((d) =>
      d.title.startsWith("Entraîneur du mois")).length,
    coachOfYear: distinctions.filter((d) =>
      d.title === "Entraîneur de l'année").length,
    missionsDone: missionsDone.length,
    blockObjectivesDone: blockDone.length,
  };

  return {
    manager: career.manager, coachId: career.coachId || null,
    currentClub: { clubId: myId, clubName: career.club.name,
      leagueId: career.club.leagueId || null },
    counts, leagueTitles, simulatedTrophies, finalsLost, distinctions,
    playerDistinctions, international, missionsDone,
    blockObjectives: { done: blockDone.length, total: judgments.length,
      recent: blockDone.slice(0, 6).map((j) => ({
        season: j.season, label: seasonLabelOf(career, j.season),
        objectiveLabel: j.objectiveLabel, progress: j.progress,
        target: j.target })) },
    movements, timeline, clubs, records, currentSeason,
    legacyAttribution,
    hasAnything: counts.totalTrophies > 0 || distinctions.length > 0 ||
      timeline.length > 0 || Boolean(records),
  };
}
