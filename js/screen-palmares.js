// iFutiball — palmarès personnel du manager (Dawells, 2026-12-22).
// Écran chargé à la demande seulement. Il remplace l'ancien item
// « Bientôt disponible » de la rubrique Plus : la route existe, le
// badge disparaît automatiquement (détection v27).
//
// Deux familles de trophées, clairement étiquetées :
// - 🏆 Ligues gagnées avec le moteur eFootball : ton championnat,
//   joué match par match dans eFootball, résultats saisis par toi.
// - 🎲 Coupes & Europe gagnées en simulation iFutiball : monde
//   vivant, aucun pouvoir du joueur sur ces résultats.
import { LEAGUES, app, career, clubAnywhere, coachAvatarHtml,
  compLogoHtml, dataCrestHtml, ensureWorld, esc, evaluateMissions,
  findCoach, managerIdentityHtml, seasonLabel, viewNeedCareer } from "./app.js";
import { computeManagerPalmares } from "./palmares.js";

const LIMIT = 24; // listes plafonnées (fluidité A15)

function crestFor(clubId, clubName, size) {
  const found = clubId ? clubAnywhere(clubId) : null;
  if (found) return dataCrestHtml(found.club, size || 36);
  return `<div class="crest" style="width:${size || 36}px;height:${size || 36}px" aria-hidden="true"><span>${esc(String(clubName || "?").slice(0, 2).toUpperCase())}</span></div>`;
}

function trophyRow(logoId, logoName, title, detail) {
  return `<p class="trophy-row palmares-row">${compLogoHtml(logoId, logoName, 40)}
    <span><strong>${esc(title)}</strong>${detail ? `<br><small class="club-meta">${esc(detail)}</small>` : ""}</span></p>`;
}

export function viewPalmares() {
  if (!career) {
    viewNeedCareer("🏛️ Palmarès personnel",
      "Tes ligues gagnées avec le moteur eFootball, tes coupes gagnées en simulation et tes distinctions personnelles apparaîtront ici dès ta première carrière.");
    return;
  }
  ensureWorld();
  const p = computeManagerPalmares(career, LEAGUES);
  const coach = career.coachId ? findCoach(career.coachId) : null;

  // Missions accomplies de la saison en cours, pas encore archivées.
  const currentMissions = evaluateMissions(career).missions
    .filter((m) => m.status === "accomplie")
    .filter((m) => !p.missionsDone.some((done) =>
      done.season === career.season && done.title === m.label))
    .map((m) => ({ season: career.season, label: seasonLabel(career),
      title: m.label, clubName: career.club.name,
      progress: m.progress, target: m.target, current: true }));
  const missionsDone = [...currentMissions, ...p.missionsDone];
  const missionsCount = missionsDone.length;

  const empty = p.counts.totalTrophies === 0 && !p.distinctions.length;
  const cur = p.currentSeason;

  app.innerHTML = `
    <h1>🏛️ Palmarès personnel</h1>
    <section class="card palmares-head">
      <div class="club-head">
        ${coach ? coachAvatarHtml(coach, 72) : crestFor(p.currentClub.clubId, p.currentClub.clubName, 64)}
        <div>
          <h2>${esc(p.manager)}</h2>
          <div class="club-meta">${esc(p.currentClub.clubName)} · Saison ${esc(seasonLabel(career))}${cur && cur.rank ? ` · ${cur.rank}e de ${esc(cur.leagueName)} (${cur.points} pts)` : ""}</div>
          ${managerIdentityHtml()}
        </div>
      </div>
      <div class="stat-row palmares-counters">
        <div class="stat-box"><b>${p.counts.totalTrophies}</b><span>🏆 Trophées</span></div>
        <div class="stat-box"><b>${p.counts.leagueTitles}</b><span>Ligues eFootball</span></div>
        <div class="stat-box"><b>${p.counts.cups + p.counts.europe}</b><span>Coupes & Europe (simu)</span></div>
        <div class="stat-box"><b>${p.counts.coachOfMonth + p.counts.coachOfYear}</b><span>Distinctions coach</span></div>
      </div>
      <div class="stat-row palmares-counters">
        <div class="stat-box"><b>${p.counts.finalsLost}</b><span>Finales perdues</span></div>
        <div class="stat-box"><b>${p.counts.promotions}</b><span>⬆️ Montées</span></div>
        <div class="stat-box"><b>${missionsCount}</b><span>🎯 Missions accomplies</span></div>
        <div class="stat-box"><b>${p.timeline.length}</b><span>Saisons</span></div>
      </div>
    </section>

    ${empty ? `<section class="card hero palmares-empty">
      <img class="hero-logo" src="icons/logo-or-small.svg" alt="" width="84" height="93">
      <h2 style="margin-top:0">Ton premier trophée t'attend 🏆</h2>
      <p class="lead">Aucun titre pour l'instant, et c'est normal : le palmarès se construit saison après saison.
      Gagne ton championnat dans eFootball, laisse la simulation te porter en coupe, et tout s'écrira ici, saison par saison.</p>
      <a class="btn btn-primary" href="#/calendrier">📅 Jouer mon prochain match</a>
      <a class="btn btn-ghost" href="#/monde">🌍 Voir le monde vivant</a>
    </section>` : ""}

    <section class="card">
      <h2 style="margin-top:0">🏆 Ligues gagnées — moteur eFootball</h2>
      <p class="club-meta">Ton championnat, joué match par match dans eFootball, résultats saisis par toi. Gagné sur le terrain, rien d'offert.</p>
      ${p.leagueTitles.length ? p.leagueTitles.slice(0, LIMIT).map((t) =>
        trophyRow(t.leagueId, t.leagueName,
          `${t.leagueName} — ${t.label}${t.current ? " · saison en cours" : ""}`,
          `Champion avec ${t.clubName}${t.points != null ? ` · ${t.points} pts (${t.wins}V ${t.draws}N ${t.losses}D, ${t.gf}–${t.ga})` : ""}`)).join("")
        : `<p class="club-meta">Pas encore de titre de champion. ${cur && cur.rank ? `Cette saison : ${cur.rank}e de ${esc(cur.leagueName)} pour l'instant.` : ""}</p>`}
    </section>

    <section class="card">
      <h2 style="margin-top:0">🎲 Coupes & Europe gagnées — simulation iFutiball</h2>
      <p class="club-meta">Coupes nationales, Ligue des Champions, Europa et Conférence simulées par le monde vivant, selon la force et la forme des équipes. Tu ne décides de rien ici, ton club joue sa chance comme les autres.</p>
      ${p.simulatedTrophies.length ? p.simulatedTrophies.slice(0, LIMIT).map((t) =>
        trophyRow(t.compId, t.compName,
          `${t.compName} — ${t.label}${t.current ? " · saison en cours" : ""}`,
          `Vainqueur avec ${t.clubName} · simulation iFutiball`)).join("")
        : `<p class="club-meta">Pas encore de coupe ni de trophée européen en simulation.</p>`}
      ${p.finalsLost.length ? `<h3>🥈 Finales perdues</h3>
        ${p.finalsLost.slice(0, LIMIT).map((t) =>
          trophyRow(t.compId, t.compName,
            `${t.compName} — ${t.label}`,
            `Finale perdue avec ${t.clubName} contre ${t.winnerName} · simulation iFutiball`)).join("")}` : ""}
      ${p.international.length ? `<h3>🌍 Tes joueurs champions avec leur sélection</h3>
        <p class="club-meta">Tournois internationaux simulés : ce sont tes joueurs qui soulèvent le trophée avec leur pays, pas toi comme manager.</p>
        ${p.international.slice(0, LIMIT).map((t) =>
          `<p class="trophy-row palmares-row"><span aria-hidden="true">🌍</span>
           <span><strong>${esc(t.compName)} — ${esc(t.label)}</strong><br>
           <small class="club-meta">${esc(t.playerName)} champion avec ${esc(t.nation)}${t.clubName ? ` · joueur de ${esc(t.clubName)}` : ""}</small></span></p>`).join("")}` : ""}
    </section>

    <section class="card">
      <h2 style="margin-top:0">🎖️ Distinctions personnelles</h2>
      ${p.distinctions.length ? p.distinctions.slice(0, LIMIT).map((d) =>
        `<p class="palmares-line">${esc(d.icon)} <strong>${esc(d.title)}</strong> · ${esc(d.label)}<br>
         <small class="club-meta">${esc(d.detail)}</small></p>`).join("")
        : `<p class="club-meta">Pas encore d'entraîneur du mois ni de l'année. Le jeu est neutre : tout dépend de tes résultats, comme pour les autres coachs.</p>`}
      ${p.playerDistinctions.length ? `<h3>⭐ Tes joueurs distingués</h3>
        ${p.playerDistinctions.slice(0, LIMIT).map((d) =>
          `<p class="palmares-line">${esc(d.icon)} <strong>${esc(d.title)}</strong> · ${esc(d.label)}<br>
           <small class="club-meta">${esc(d.detail)}</small></p>`).join("")}` : ""}
      <h3>🎯 Missions & objectifs de la direction</h3>
      <p class="club-meta">${missionsCount} mission${missionsCount > 1 ? "s" : ""} accomplie${missionsCount > 1 ? "s" : ""} · objectifs de bloc réussis : ${p.blockObjectives.done}/${p.blockObjectives.total} jugés.</p>
      ${missionsDone.slice(0, LIMIT).map((m) =>
        `<p class="palmares-line">✅ <strong>${esc(m.title)}</strong> · ${esc(m.label)}${m.current ? " · saison en cours" : ""}${m.clubName ? `<br><small class="club-meta">${esc(m.clubName)} · ${m.progress}/${m.target}</small>` : ""}</p>`).join("")}
      ${p.blockObjectives.recent.map((j) =>
        `<p class="palmares-line">🏛️ <strong>Objectif de bloc réussi</strong> · ${esc(j.label)}<br>
         <small class="club-meta">${esc(j.objectiveLabel)} (${j.progress}/${j.target})</small></p>`).join("")}
    </section>

    ${p.records ? `<section class="card">
      <h2 style="margin-top:0">📊 Records personnels — moteur eFootball</h2>
      <p class="club-meta">Depuis tes résultats saisis, toutes saisons confondues.</p>
      <div class="stat-row">
        <div class="stat-box"><b>${p.records.played}</b><span>Matchs joués</span></div>
        <div class="stat-box"><b>${p.records.wins}</b><span>Victoires</span></div>
        <div class="stat-box"><b>${p.records.gf}</b><span>Buts pour</span></div>
        <div class="stat-box"><b>${p.records.cleanSheets}</b><span>Clean sheets</span></div>
      </div>
      <p class="palmares-line">🔥 Plus longue série de victoires : <strong>${p.records.bestWinStreak}</strong> · invincibilité : <strong>${p.records.bestUnbeaten} matchs</strong>${p.records.bestRank ? ` · meilleur classement : <strong>${p.records.bestRank}e</strong>` : ""}</p>
      ${p.records.biggestWin ? `<p class="palmares-line">💥 Plus large victoire : <strong>${p.records.biggestWin.scoreFor}–${p.records.biggestWin.scoreAgainst}</strong> contre ${esc(p.records.biggestWin.opponent)}${p.records.biggestWin.label ? ` (${esc(p.records.biggestWin.label)})` : ""}</p>` : ""}
      ${p.records.bestPointsSeason ? `<p class="palmares-line">🏅 Meilleure saison aux points : <strong>${p.records.bestPointsSeason.value} pts</strong> en ${esc(p.records.bestPointsSeason.label)} (${p.records.bestPointsSeason.played} matchs saisis) · plus de victoires : <strong>${p.records.mostWinsSeason.value}</strong> (${esc(p.records.mostWinsSeason.label)}) · plus de buts : <strong>${p.records.mostGoalsSeason.value}</strong> (${esc(p.records.mostGoalsSeason.label)})</p>` : ""}
    </section>` : ""}

    <section class="card">
      <h2 style="margin-top:0">🧭 Frise de carrière, saison par saison</h2>
      ${p.timeline.length ? p.timeline.slice(0, LIMIT).map((t) => `
        <div class="palmares-season${t.champion ? " palmares-champion" : ""}">
          ${crestFor(t.clubId, t.clubName, 36)}
          <div>
            <strong>${esc(t.label)}${t.current ? " · en cours" : ""}</strong> — ${esc(t.clubName)}${t.leagueName ? ` · ${esc(t.leagueName)}` : ""}
            <div class="club-meta">${t.rank ? `${t.rank}e${t.points != null ? ` · ${t.points} pts` : ""}${t.wins != null ? ` (${t.wins}V ${t.draws}N ${t.losses}D)` : ""}` : "Classement non historisé pour cette saison"}${t.matchStats ? ` · tes matchs eFootball : ${t.matchStats.played} joués, ${t.matchStats.wins}V ${t.matchStats.draws}N ${t.matchStats.losses}D, ${t.matchStats.gf}–${t.matchStats.ga}` : ""}</div>
            ${t.trophies.length ? `<div class="palmares-trophies">🏆 ${t.trophies.map((name) => esc(name)).join(" · ")}</div>` : ""}
          </div>
        </div>`).join("")
        : `<p class="club-meta">Ta frise commencera à la fin de ta première saison.</p>`}
      ${p.movements.length ? `<h3>⬆️⬇️ Montées et descentes</h3>
        ${p.movements.slice(0, LIMIT).map((m) =>
          `<p class="palmares-line">${m.type === "promotion" ? "⬆️" : "⬇️"} <strong>${m.type === "promotion" ? "Montée" : "Descente"} — ${esc(m.label)}</strong><br>
           <small class="club-meta">${esc(m.clubName)} : ${esc(m.fromLeagueName)} → ${esc(m.toLeagueName)}</small></p>`).join("")}` : ""}
      <h3>🏟️ Clubs dirigés</h3>
      ${p.clubs.slice(0, LIMIT).map((club) => `
        <div class="palmares-season">
          ${crestFor(club.clubId, club.clubName, 36)}
          <div><strong>${esc(club.clubName)}</strong>${club.current ? " · club actuel" : ""}
            <div class="club-meta">${club.seasons.length} saison${club.seasons.length > 1 ? "s" : ""} · ${club.titles} trophée${club.titles > 1 ? "s" : ""} gagné${club.titles > 1 ? "s" : ""} sous tes ordres</div>
          </div>
        </div>`).join("")}
      ${p.legacyAttribution ? `<p class="club-meta">Note honnête : les saisons d'avant cette mise à jour n'avaient pas d'instantané de ton club dans l'historique ; elles sont attribuées à ton club actuel. À partir de maintenant, chaque bilan historise club, classement, points et finalistes : l'attribution restera exacte même si tu changes de club.</p>` : ""}
    </section>

    <div class="match-actions">
      <a class="btn btn-ghost btn-small" href="#/ballon-or">🏆 Ballon d'Or</a>
      <a class="btn btn-ghost btn-small" href="#/ceremonie">🎉 Cérémonie du mois</a>
      <a class="btn btn-ghost btn-small" href="#/bilan-saison">🏁 Bilan de saison</a>
      <a class="btn btn-ghost btn-small" href="#/accueil">🏠 Tableau de bord</a>
    </div>`;
}
