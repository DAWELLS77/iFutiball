// iFutiball — module d'écran chargé à la demande (v17 découpage).
import { monthProgressHtml, seasonEnvelopeEUR, prepareSeasonReview, applySeasonReview, archiveAccomplishedMissions, standings, clubLeagueId, userLeaguePosition, NATIONAL_TEAMS, LEAGUE_PAIRS, teamMorale, monthOfRound, nextCeremonyRound, ROUNDS_PER_MONTH, ensureMonthlyAwardsData, computeScorers, ownerObjectives, applyCoachVote, COMP_LOGO_COVERAGE, LEAGUES, app, career, closeSheet, clubAnywhere, coachAvatarHtml, compLogoHtml, compTitleHtml, initPresseLogos, presseLogoHtml, currentLeagueOfClub, currentWindow, dataCrestHtml, ensureAnnualAwards, ensureBudget, ensurePlayers, ensurePortraitAtlas, ensureSquad, ensureWorld, esc, evaluateMissions, findCoach, findLeague, findScenario, formatEUR, leaguesByDivision, matchOutcome, myClubInfo, openSheet, persist, playedThisSeason, playedTotal, render, renewMissions, seasonLabel, showToast, viewNeedCareer, worldSummaryHtml, ensureCamps, buildConference, applyConferenceAnswers, blockProgress, seasonMatchesChronological, sheetBody } from "./app.js";
import { playerAvatarHtml } from "./screen-players.js";

/* ---------- Monde vivant (étape 8) ---------- */
export const worldFilter = { leagueId: "", competitionId: "ldc", intlId: "" };

export function clubNameById(id) {
  return clubAnywhere(id)?.club.nom || id || "—";
}
export function competitionHtml(comp) {
  if (!comp) return "";
  return `<section class="card">
    <h2 style="margin-top:0">${compTitleHtml(comp.id, comp.nom, 52)}</h2>
    <p class="club-meta">${comp.participants.length} clubs · élimination directe simulée selon la force et la forme des équipes. Ton club n'a aucun pouvoir sur ces résultats.</p>
    ${comp.winner ? `<p><strong>🏆 Vainqueur : ${esc(clubNameById(comp.winner))}</strong></p>` : ""}
    <div class="match-actions">
      <a class="btn btn-primary btn-small" href="#/tirage?${esc(comp.id)}">🎲 Cérémonie : tirage en direct & résultats</a>
    </div>
    ${comp.rounds.length > 3 ? `<p class="club-meta">Derniers tours affichés ici ; le tableau complet est dans la cérémonie du tirage.</p>` : ""}
    ${comp.rounds.slice(-3).map((round) => `
      <h3>${esc(round.label)}</h3>
      <div class="bracket">
      ${round.matches.map((m) => `<div class="bracket-match${m.home === career.club.clubId || m.away === career.club.clubId ? " mine" : ""}">
        <span>${m.home ? esc(clubNameById(m.home)) : "—"}</span>
        <strong>${m.hg === null ? "vs" : `${m.hg}–${m.ag}${m.pens ? ` (${m.pens[0]}–${m.pens[1]} t.a.b.)` : ""}`}</strong>
        <span>${m.away ? esc(clubNameById(m.away)) : "exempt"}</span>
        ${m.winner && m.hg === null ? `<small>${esc(clubNameById(m.winner))} exempté</small>` : ""}
      </div>`).join("")}
      </div>`).join("")}
  </section>`;
}

export function internationalCompetitionHtml(comp) {
  if (!comp) return "";
  const myNations = new Set((career.squad || []).map((pl) => pl.nat).filter(Boolean));
  const status = comp.winner ? `🏆 Vainqueur : ${esc(comp.winner)}`
    : comp.status === "convocations" ? "📋 Convocations envoyées : tes sélectionnés sont partis, le tournoi se joue cet été."
    : comp.status === "terminee" ? "Tournoi terminé."
    : `À venir : ${esc(comp.start)} → ${esc(comp.end)}.`;
  return `<section class="card">
    <h2 style="margin-top:0">${compTitleHtml(comp.slug, comp.nom, 56)}</h2>
    <p class="club-meta">${comp.participants.length} nations · ${esc(comp.start)} → ${esc(comp.end)} ·
    élimination directe simulée selon la force et la forme des sélections. Équipes nationales inutilisables : tu subis les convocations, l'indisponibilité et l'humeur au retour.</p>
    <p><strong>${status}</strong></p>
    <div class="match-actions">
      <a class="btn btn-primary btn-small" href="#/tirage?intl:${esc(comp.id)}">🎲 Cérémonie : tirage en direct & résultats</a>
    </div>
    <p class="club-meta">Participants : ${comp.participants.map((n) =>
      myNations.has(n) ? `<strong>${esc(n)}</strong>` : esc(n)).join(" · ")}</p>
    ${comp.rounds.length > 3 ? `<p class="club-meta">Derniers tours affichés ici ; le tableau complet est dans la cérémonie du tirage.</p>` : ""}
    ${comp.rounds.slice(-3).map((round) => `
      <h3>${esc(round.label)}</h3>
      <div class="bracket">
      ${round.matches.map((m) => `<div class="bracket-match${myNations.has(m.home) || myNations.has(m.away) ? " mine" : ""}">
        <span>${m.home ? esc(m.home) : "—"}</span>
        <strong>${m.hg === null ? "vs" : `${m.hg}–${m.ag}${m.pens ? ` (${m.pens[0]}–${m.pens[1]} t.a.b.)` : ""}`}</strong>
        <span>${m.away ? esc(m.away) : "exempt"}</span>
        ${m.winner && m.hg === null ? `<small>${esc(m.winner)} exempté</small>` : ""}
      </div>`).join("")}
      </div>`).join("")}
  </section>`;
}

export function selectionRecordHtml(sel) {
  const mood = sel.status === "en sélection" ? "⏳ En sélection"
    : sel.injured ? "🚑 Blessé" : (sel.moodLabel || "");
  const detail = [
    sel.eventName || "Sélection",
    sel.unavailableFrom || sel.start ? `indisponible ${esc(sel.unavailableFrom || sel.start)} → ${esc(sel.unavailableUntil || sel.end || "")}` : "",
    sel.stage ? `parcours : ${esc(sel.stage)}` : "",
    sel.nationResults && sel.nationResults.length ? sel.nationResults.map(esc).join(" · ") : "",
  ].filter(Boolean).join(" · ");
  return `<div class="selection-row">
    <span class="selection-main"><strong>🌍 ${esc(sel.playerName)}</strong>
    <small>${esc(sel.nation)} · ${detail}</small></span>
    ${mood ? `<span class="mood-badge">${esc(mood)}</span>` : ""}
  </div>`;
}


/* ---------- Rythme mensuel & cérémonie (étape 9) ---------- */
// Tous les 5 matchs, un mois passe (simulés compris) : buteurs
// actualisés, joueur / jeune joueur / entraîneur du mois.
export async function ensureMonthlyAwards() {
  if (!career || !career.world || career.world.round < ROUNDS_PER_MONTH) return 0;
  const mod = await ensurePlayers();
  if (!mod) return 0;
  const added = ensureMonthlyAwardsData(career, mod);
  if (added) await persist();
  return added;
}
export function awardPlayerHtml(mod, award, entry, title, icon) {
  if (!entry) return "";
  const found = clubAnywhere(entry.clubId);
  const club = found ? found.club : { nom: "", couleur: "#0066ff" };
  const leagueId = currentLeagueOfClub(entry.clubId)?.id || award.leagueId;
  return `<section class="card award-card">
    <p class="award-title">${icon} ${esc(title)}</p>
    <div class="club-head">
      ${playerAvatarHtml(entry, club, leagueId, 96)}
      <div><strong style="font-size:1.25rem">${esc(entry.name)}</strong>
      <div class="club-meta">${esc(club.nom)}${entry.age ? ` · ${entry.age} ans` : ""}${entry.nat ? ` · ${esc(entry.nat)}` : ""}<br>
      ⚽ <strong>${entry.goals} but${entry.goals > 1 ? "s" : ""}</strong> sur le mois</div></div>
      ${found ? dataCrestHtml(club, 56) : ""}
    </div>
  </section>`;
}
export function topScorersHtml(award, kind) {
  const entries = award ? (kind === "assists" ? award.topAssists : award.topScorers) : null;
  if (!entries || !entries.length) return "";
  return `<section class="card club-list">
    ${entries.map((sc, i) => {
      const found = clubAnywhere(sc.clubId);
      return `<div class="player-row static">
        <span class="standing-rank"><strong>${i + 1}</strong></span>
        ${found ? dataCrestHtml(found.club, 36) : ""}
        <span class="club-info"><strong>${esc(sc.name)}</strong>
        <small>${found ? esc(found.club.nom) : ""}${sc.age ? ` · ${sc.age} ans` : ""}</small></span>
        <span class="money">${kind === "assists" ? `${sc.assists} 🎯` : `${sc.goals} ⚽`}</span>
      </div>`;
    }).join("")}
  </section>`;
}

export function votesHtml(award) {
  if (!award || !award.votes) return "";
  const block = (title, b, kind) => {
    if (!b) return "";
    const voix = b.voix || {};
    const row = (icon, label, v) => v
      ? `<p style="margin:6px 0">${icon} <strong>${esc(label)}</strong> : ${esc(v.name)}<br><small class="club-meta">${esc(v.raison || "")}</small></p>` : "";
    const counts = {};
    for (const v of Object.values(voix)) if (v && v.key) counts[v.key] = (counts[v.key] || 0) + 1;
    if (b.entraineur && b.entraineur.key) counts[b.entraineur.key] = (counts[b.entraineur.key] || 0) + 1;
    return `<section class="card">
      <h3 style="margin-top:0">${esc(title)}</h3>
      <p class="club-meta" style="margin-top:0">5 voix à égalité : entraîneur, vestiaire, direction, fans, presse. Ton vote ne compte pas plus que les autres.</p>
      ${row("👥", "Vestiaire", voix.vestiaire)}
      ${row("👔", "Direction", voix.direction)}
      ${row("📣", "Fans (sur les réseaux)", voix.fans)}
      ${voix.presse ? `<p style="margin:6px 0">${voix.presse.mediaId ? `<span class="presse-voice-logo">${presseLogoHtml(voix.presse.mediaId, voix.presse.mediaNom || "Presse", 84)}</span>` : "📰 "}<strong>${esc(voix.presse.mediaNom ? `Presse — ${voix.presse.mediaNom}` : "Presse")}</strong> : ${esc(voix.presse.name)}<br><small class="club-meta">${esc(voix.presse.raison || "")}</small></p>` : ""}
      ${b.entraineur ? row("🧠", "Toi, l'entraîneur", b.entraineur)
        : `<div class="field"><label for="vote-${kind}">🧠 Ton vote d'entraîneur</label>
           <select id="vote-${kind}">
             ${(b.candidates || []).map((c) => `<option value="${esc(c.key)}">${esc(c.name)}${c.clubId && clubAnywhere(c.clubId) ? ` (${esc(clubAnywhere(c.clubId).club.nom)})` : ""} — ${c.goals || 0} ⚽ ${c.assists || 0} 🎯 sur le mois</option>`).join("")}
           </select></div>`}
      ${b.winner ? `<p style="margin:8px 0 0">🏆 <strong>Lauréat : ${esc(b.winner.name)}</strong> (${counts[b.winner.key] || 0} voix sur 5)</p>` : ""}
    </section>`;
  };
  const pending = award.votes && !award.votesApplied;
  return `<h2>🗳️ Vote du joueur du mois — ${esc(award.monthNom)}</h2>
    ${block("⭐ Joueur du mois de ton équipe", award.votes.team, "team")}
    ${block("🌍 Joueur du mois du championnat (vote général)", award.votes.general, "general")}
    <p class="club-meta">Au vote général, tu peux voter pour un joueur d'une autre équipe que tu as affrontée si tu trouves qu'il le mérite. Tout le monde peut avoir la même préférence, c'est normal. Attention : favoriser toujours le même sans le mériter crée de la jalousie ; les bons résultats l'apaisent, les mauvais l'aggravent.</p>
    ${pending ? `<button class="btn btn-primary" id="vote-submit" type="button">🗳️ Voter (2 votes)</button>` : ""}`;
}
export function liveTopHtml(mod) {
  // Classement vivant : actualisé à chaque saisie, y compris le but
  // d'un adversaire écrit par Dawells. La cérémonie mensuelle reste
  // le moment officiel des votes et des récompenses.
  if (!career.world || career.world.round < 1 || !mod) return "";
  const { scorers, assisters } = computeScorers(career, mod, 1, career.world.round);
  if (!scorers.length) return "";
  const fake = { topScorers: scorers.slice(0, 20), topAssists: assisters.slice(0, 20) };
  return `<h2>⚽ Top 20 des buteurs — classement vivant, journée ${career.world.round}</h2>
    <p class="club-meta">Actualisé tout de suite à chaque résultat saisi, y compris les buteurs adverses que tu écris et les jeunes à 2-3 buts. Le vote et la cérémonie restent mensuels, tous les ${ROUNDS_PER_MONTH} matchs.</p>
    ${topScorersHtml(fake)}
    <h2>🎯 Top 20 des passeurs — classement vivant</h2>
    ${topScorersHtml(fake, "assists")}`;
}
export async function viewCeremony() {
  if (!career) { viewNeedCareer("🎉 Cérémonie du mois", "Tous les 5 matchs, un mois passe dans ta carrière : meilleurs buteurs actualisés et récompenses du mois."); return; }
  ensureWorld();
  app.innerHTML = `<h1>🎉 Cérémonie du mois</h1>
    <section class="card empty">⏳ Préparation de la cérémonie…</section>`;
  const mod = await ensurePlayers();
  if (!location.hash.startsWith("#/ceremonie")) return;
  await ensureMonthlyAwards();
  if (!location.hash.startsWith("#/ceremonie")) return;
  const awards = [...(career.world.monthlyAwards || [])]
    .sort((a, b) => a.season - b.season || a.round - b.round);
  const latest = awards[awards.length - 1];
  const history = awards.slice(0, -1).reverse();
  app.innerHTML = `
    <h1>🎉 Cérémonie du mois</h1>
    <p class="lead">${monthProgressHtml()}<br>
    Tous les ${ROUNDS_PER_MONTH} matchs joués, un mois passe dans le monde — matchs simulés compris.
    Le classement des buteurs de ton championnat est alors actualisé, et les récompenses du mois sont remises.</p>
    ${latest ? `
    <h2>🏆 ${esc(latest.monthNom)} · saison ${esc(seasonLabel({ ...career, season: latest.season }))}</h2>
    <p class="club-meta">Championnat : ${esc(latest.leagueNom)} · cérémonie à la journée ${latest.round}</p>
    ${awardPlayerHtml(mod, latest, latest.player, latest.votesApplied ? "Joueur du mois du championnat (vote général)" : "Meilleur buteur du mois (vote en attente)", "⭐")}
    ${latest.teamPlayer ? awardPlayerHtml(mod, latest, latest.teamPlayer, "Joueur du mois de ton équipe", "🏠") : ""}
    ${votesHtml(latest)}
    ${awardPlayerHtml(mod, latest, latest.young, "Jeune joueur du mois (21 ans et moins)", "🌱")}
    ${latest.coach ? `<section class="card award-card">
      <p class="award-title">🧠 Entraîneur du mois</p>
      <div class="club-head">
        ${latest.coach.coachId && findCoach(latest.coach.coachId)
          ? coachAvatarHtml(findCoach(latest.coach.coachId), 96) : ""}
        <div><strong style="font-size:1.25rem">${esc(latest.coach.coachNom)}</strong>
        <div class="club-meta">${esc(clubNameById(latest.coach.clubId))}<br>
        ${latest.coach.points} pts sur le mois · ${latest.coach.wins} victoire${latest.coach.wins > 1 ? "s" : ""} ·
        ${latest.coach.gf} buts marqués, ${latest.coach.ga} encaissés</div></div>
        ${clubAnywhere(latest.coach.clubId) ? dataCrestHtml(clubAnywhere(latest.coach.clubId).club, 56) : ""}
      </div>
    </section>` : ""}
    ${liveTopHtml(mod)}
    <h2>⚽ Top 20 des buteurs — cérémonie de la journée ${latest.round}</h2>
    ${topScorersHtml(latest)}
    <h2>🎯 Top 20 des passeurs — actualisé à la journée ${latest.round}</h2>
    ${topScorersHtml(latest, "assists")}
    <p class="club-meta">Prochaine actualisation à la journée ${nextCeremonyRound(career.world.round)},
    à la fin de ton ${nextCeremonyRound(career.world.round) - career.world.round}e prochain match.</p>`
    : `<section class="card empty">Pas encore de cérémonie : la première aura lieu à la journée
       ${ROUNDS_PER_MONTH}, après ton ${ROUNDS_PER_MONTH}e match. Encore
       <strong>${ROUNDS_PER_MONTH - career.world.round} match${ROUNDS_PER_MONTH - career.world.round > 1 ? "s" : ""}</strong> à jouer.</section>
    ${liveTopHtml(mod)}`}
    ${history.length ? `<h2>🏛️ Lauréats des mois passés</h2>
    <section class="card">${history.slice(0, 24).map((a) => `
      <p style="margin:8px 0"><strong>${esc(a.monthNom)}</strong>
      <small class="club-meta">saison ${esc(seasonLabel({ ...career, season: a.season }))} · journée ${a.round}</small><br>
      ⭐ ${a.player ? `${esc(a.player.name)} (${a.player.goals} ⚽)` : "—"} ·
      🌱 ${a.young ? esc(a.young.name) : "—"} ·
      🧠 ${a.coach ? esc(a.coach.coachNom) : "—"}</p>`).join("")}
    </section>` : ""}
    <div class="match-actions">
      <a class="btn btn-ghost btn-small" href="#/calendrier">📅 Mon calendrier</a>
      <a class="btn btn-ghost btn-small" href="#/monde">🌍 Monde vivant</a>
    </div>`;
  const voteBtn = document.getElementById("vote-submit");
  if (voteBtn && latest) voteBtn.addEventListener("click", async () => {
    const teamKey = document.getElementById("vote-team")?.value;
    const generalKey = document.getElementById("vote-general")?.value;
    if (!teamKey || !generalKey) { showToast("Choisis tes deux votes"); return; }
    const res = applyCoachVote(career, latest, teamKey, generalKey,
      latest.periodTeam || { points: 0, wins: 0, draws: 0, losses: 0 });
    await persist();
    render();
    showToast(res.messages && res.messages.length
      ? res.messages[0] : "🗳️ Votes enregistrés");
    if (res.messages && res.messages.length > 1) {
      setTimeout(() => showToast(res.messages[1]), 2600);
    }
  });
}
// Étape 11 : conférence de presse avant ET après chaque match
// (Dawells), rapide, skippable sans punition. Questions des
// journalistes récurrents, réponses du coach en 3 choix + libre.
export function conferenceSheet(kind, match, options = {}) {
  const camps = ensureCamps(career);
  const round = career.world ? career.world.round : playedThisSeason();
  const dir = camps.direction;
  let prog = null;
  if (dir.blockObjective) {
    const seasonMatches = seasonMatchesChronological();
    const start = dir.blockObjective.blockIndex * 5;
    prog = blockProgress(dir.blockObjective, seasonMatches.slice(start, start + 5));
  }
  const conference = buildConference(career, kind, {
    round: kind === "avant" ? round + 1 : round,
    matchId: match.id,
    opponent: match.opponent,
    venue: match.venue,
    outcome: options.outcome || matchOutcome(match),
    score: `${match.scoreFor}–${match.scoreAgainst}`,
    blockProgress: prog,
  });
  const answers = conference.questions.map(() => null);
  openSheet(kind === "avant" ? "🎙️ Conférence d'avant-match" : "🎙️ Conférence d'après-match", `
    <p class="lead">${kind === "avant"
      ? `Avant ${esc(career.club.name)} – ${esc(match.opponent)} : les journalistes ont leurs questions.`
      : `Après le match contre ${esc(match.opponent)} : les journalistes attendent tes réponses.`}</p>
    <p class="club-meta">3 choix par question, ou ta réponse libre. Tu peux aussi passer : aucune punition.</p>
    ${conference.questions.map((q, i) => `
      <section class="card">
        <div class="presse-row">
          ${q.mediaId ? presseLogoHtml(q.mediaId, q.mediaNom, 96) : ""}
          <div class="club-info">
            <strong>${esc(q.journaliste)}</strong>
            <small class="club-meta">${esc(q.mediaNom)}</small>
            <small>« ${esc(q.question)} »</small>
          </div>
        </div>
        <div class="match-actions" style="flex-direction:column;align-items:stretch">
          ${q.choices.map((c) => `
            <button class="btn btn-ghost conf-choice" type="button"
              data-q="${i}" data-choice="${esc(c.id)}">${esc(c.label)}</button>`).join("")}
        </div>
        <div class="field">
          <label for="conf-free-${i}">Ou ta réponse libre</label>
          <input id="conf-free-${i}" type="text" placeholder="Avec tes mots, coach">
        </div>
      </section>`).join("")}
    <button class="btn btn-primary" type="button" id="conf-send">🎙️ Envoyer mes réponses</button>
    <button class="btn btn-ghost" type="button" id="conf-skip">Passer la conférence (sans punition)</button>`);
  sheetBody.querySelectorAll(".conf-choice").forEach((btn) =>
    btn.addEventListener("click", () => {
      const i = Number(btn.dataset.q);
      answers[i] = { choiceId: btn.dataset.choice };
      sheetBody.querySelectorAll(`.conf-choice[data-q="${i}"]`).forEach((b) =>
        b.classList.toggle("btn-primary", b === btn));
    }));
  let confBusy = false; // anti double tap envoi/passage
  document.getElementById("conf-skip").addEventListener("click", async () => {
    if (confBusy) return;
    confBusy = true;
    const res = applyConferenceAnswers(career, conference, [], round);
    await persist();
    closeSheet();
    showToast(res.messages[0]);
    render();
  });
  document.getElementById("conf-send").addEventListener("click", async () => {
    if (confBusy) return;
    confBusy = true;
    conference.questions.forEach((q, i) => {
      const free = document.getElementById(`conf-free-${i}`).value.trim();
      if (free) answers[i] = { freeText: free };
    });
    const given = answers.filter(Boolean);
    const res = applyConferenceAnswers(career, conference,
      given.length ? answers : [], round);
    await persist();
    closeSheet();
    render();
    showToast(res.messages[0] || "🎙️ Conférence terminée");
    if (res.messages[1]) setTimeout(() => showToast(res.messages[1]), 2600);
  });
}

// Fin de match : ton score, puis les scores finaux des autres
// équipes de ton championnat — dévoilés uniquement maintenant.
export async function endMatchSheet(match, effectMessages = []) {
  ensureWorld();
  const world = career.world;
  const added = await ensureMonthlyAwards();
  const myLeagueId = career.club.clubId
    ? clubLeagueId(world, career.club.clubId) : null;
  const results = myLeagueId ? (world.lastResults[myLeagueId] || []) : [];
  const others = results.filter((m) => !m.mine);
  const pos = userLeaguePosition(career, LEAGUES);
  const ceremonyDue = world.round > 0 && world.round % ROUNDS_PER_MONTH === 0;
  const o = matchOutcome(match);
  openSheet("🏁 Fin du match", `
    <p class="lead" style="text-align:center;font-size:1.15rem">
      <strong>${esc(career.club.name)} ${match.scoreFor}–${match.scoreAgainst} ${esc(match.opponent)}</strong><br>
      ${o === "V" ? "Victoire ! 🎉" : o === "N" ? "Match nul" : "Défaite… on repart au travail"}
      ${match.scorers ? `<br>⚽ ${esc(match.scorers)}` : ""}
      ${match.opponentScorers ? `<br>⚽ Adverses : ${esc(match.opponentScorers)} — compteur de buteur actualisé tout de suite` : ""}</p>
    ${effectMessages.length ? `<section class="card">${effectMessages.map((m) => `<p style="margin:6px 0">${esc(m)}</p>`).join("")}</section>` : ""}
    <p class="club-meta" style="text-align:center">${monthProgressHtml()}
      ${pos ? `<br>📊 Tu es <strong>${pos.rank}e</strong> de ton championnat (${pos.points} pts)` : ""}</p>
    ${others.length ? `<h3>📋 Les autres scores finaux de la journée ${world.round}</h3>
    <section class="card club-list">
      ${others.map((m) => `<div class="player-row static">
        <span class="club-info"><strong>${esc(clubNameById(m.h))}</strong></span>
        <span class="money">${m.hg}–${m.ag}</span>
        <span class="club-info" style="text-align:right"><strong>${esc(clubNameById(m.a))}</strong></span>
      </div>`).join("")}
    </section>
    <p class="club-meta">Scores finaux uniquement, dévoilés à la fin de ton match — comme dans My League, mais en mieux.</p>`
    : `<p class="club-meta">Pas d'autres résultats à dévoiler pour cette journée.</p>`}
    ${ceremonyDue ? `<p class="lead">🎉 <strong>Un mois vient de passer !</strong>
      Buteurs actualisés, vote du joueur du mois à 5 voix, jeune joueur et entraîneur du mois t'attendent. À toi de voter, entraîneur.</p>
      <a class="btn btn-primary" href="#/ceremonie" id="end-ceremony">🗳️ Voter et voir la cérémonie</a>` : ""}
    <button class="btn btn-primary" type="button" id="end-conference">🎙️ Conférence d'après-match</button>
    <a class="btn btn-ghost" href="#/presse" id="end-presse">📰 Presse, direction & fans</a>
    <a class="btn btn-ghost" href="#/monde" id="end-world">🌍 Classements et monde vivant</a>
    <button class="btn btn-ghost" id="end-close" type="button">Retour au calendrier</button>`);
  document.getElementById("end-conference").addEventListener("click", () =>
    conferenceSheet("apres", match, { outcome: o }));
  document.getElementById("end-close").addEventListener("click", closeSheet);
  for (const id of ["end-ceremony", "end-world", "end-presse"]) {
    const link = document.getElementById(id);
    if (link) link.addEventListener("click", closeSheet);
  }
  void added;
}

export function viewWorld(param) {
  if (!career) { viewNeedCareer("🌍 Monde vivant", "Classements, coupes, Europe et sélections simulées en même temps que ta saison : tout démarre avec ta carrière."); return; }
  ensureWorld();
  ensureMonthlyAwards().then((added) => {
    if (added && location.hash.startsWith("#/monde")) render();
  });
  const world = career.world;
  if (!worldFilter.leagueId) {
    worldFilter.leagueId = (career.club.clubId && clubLeagueId(world, career.club.clubId)) || LEAGUES[0].id;
  }
  const league = findLeague(worldFilter.leagueId) || LEAGUES[0];
  const rows = standings(world, LEAGUES, league.id);
  const pair = LEAGUE_PAIRS.find((x) => x.d1 === league.id || x.d2 === league.id);
  const last = world.lastResults[league.id] || [];
  const comp = world.competitions.find((c) => c.id === worldFilter.competitionId) ||
    world.competitions.find((c) => c.id === "ldc");
  const intlComps = world.internationalCompetitions || [];
  const intlComp = intlComps.find((c) => c.id === worldFilter.intlId) ||
    intlComps.find((c) => c.status === "convocations") || intlComps[0] || null;
  const morale = teamMorale(career);
  const pos = userLeaguePosition(career, LEAGUES);
  const month = monthOfRound(Math.max(1, world.round));
  const inCeremony = nextCeremonyRound(world.round) - world.round;
  // v37 : un onglet à la fois, fini l'empilement. Le paramètre de
  // route est l'onglet (#/monde?selections existait déjà).
  const tabs = [
    ["classement", "📊 Classement"], ["buteurs", "⚽ Buteurs"],
    ["coupes", "🏆 Coupes & Europe"], ["selections", "🌍 Sélections"],
    ["nouvelles", "📰 Nouvelles"],
  ];
  const tab = tabs.some(([id]) => id === param) ? param : "classement";
  const fold = (label, inner, open) =>
    `<details class="fold"${open ? " open" : ""}><summary>${label} — Voir plus</summary><div class="fold-body">${inner}</div></details>`;

  let body = "";
  if (tab === "classement") {
    body = `
    <div class="field"><label for="world-league">Championnat</label>
      <select id="world-league">
        ${[1, 2].map((div) => `<optgroup label="${div === 1 ? "Premières divisions" : "Deuxièmes divisions"}">
          ${leaguesByDivision(div).map((l) => `<option value="${l.id}"${l.id === league.id ? " selected" : ""}>${esc(l.nom)} — ${esc(l.pays)}</option>`).join("")}
        </optgroup>`).join("")}
      </select></div>
    <section class="card table-card">
      <h2 style="margin-top:0">${compTitleHtml(league.id, league.nom + (league.division === 2 ? " · D2" : ""), 52)}</h2>
      ${pair ? `<p class="club-meta">🔗 Liée à ${esc(findLeague(pair.d1 === league.id ? pair.d2 : pair.d1).nom)} : ${pair.count} montées/descentes en fin de saison.</p>` : ""}
      <div class="standings">
        <div class="standing-row standing-head"><span>#</span><span>Club</span><span>J</span><span>Pts</span><span>Diff</span><span>Forme</span></div>
        ${rows.map((r) => `<div class="standing-row${r.clubId === career.club.clubId ? " mine" : ""}">
          <span>${r.rank}</span>
          <span class="standing-club">${dataCrestHtml(r.club, 28)}<strong>${esc(r.club.nom)}</strong></span>
          <span>${r.played}</span><span><strong>${r.points}</strong></span>
          <span>${r.gd > 0 ? "+" : ""}${r.gd}</span>
          <span class="form-mini">${[...r.form].map((o) => `<i class="badge badge-${o}">${o}</i>`).join("")}</span>
        </div>`).join("")}
      </div>
    </section>
    ${last.length ? fold(`Scores finaux de la journée ${world.round}`,
      last.map((m) => `<p class="club-meta" style="margin:4px 0">${esc(clubNameById(m.h))} <strong>${m.hg}–${m.ag}</strong> ${esc(clubNameById(m.a))}${m.mine ? " · ton résultat saisi" : ""}</p>`).join(""))
      : `<section class="card empty">Aucune journée jouée : saisis ton premier résultat pour lancer le monde.</section>`}`;
  } else if (tab === "buteurs") {
    const awards = [...(world.monthlyAwards || [])]
      .filter((a) => a.season === career.season)
      .sort((a, b) => a.round - b.round);
    const latest = awards[awards.length - 1];
    body = latest ? `
      <p class="club-meta">Actualisé à la journée ${latest.round} (${esc(latest.monthNom)}) · prochaine actualisation à la journée ${nextCeremonyRound(world.round)}.</p>
      <h2>⚽ Top 20 des buteurs</h2>
      ${topScorersHtml(latest)}
      ${fold("🎯 Top 20 des passeurs", topScorersHtml(latest, "assists"))}
      <div class="match-actions"><a class="btn btn-ghost btn-small" href="#/ceremonie">🎉 Cérémonie du mois</a></div>`
      : `<section class="card empty">Premier classement des buteurs à la journée ${ROUNDS_PER_MONTH}, à la cérémonie du premier mois. Encore ${Math.max(0, ROUNDS_PER_MONTH - world.round)} match(s) à jouer.</section>`;
  } else if (tab === "coupes") {
    body = `
    <div class="field"><label for="world-comp">Compétition</label>
      <select id="world-comp">
        <optgroup label="Europe">
          ${world.competitions.filter((c) => c.type === "europe").map((c) =>
            `<option value="${c.id}"${comp && c.id === comp.id ? " selected" : ""}>${esc(c.nom)}${c.winner ? ` — 🏆 ${esc(clubNameById(c.winner))}` : ""}</option>`).join("")}
        </optgroup>
        <optgroup label="Coupes nationales">
          ${world.competitions.filter((c) => c.type === "coupe").map((c) =>
            `<option value="${c.id}"${comp && c.id === comp.id ? " selected" : ""}>${esc(c.nom)}${c.winner ? ` — 🏆 ${esc(clubNameById(c.winner))}` : ""}</option>`).join("")}
        </optgroup>
      </select></div>
    ${competitionHtml(comp)}
    <h2>🎲 Tirages en direct</h2>
    <div class="link-grid">
      ${world.competitions.filter((c) => c.type === "europe").map((c) =>
        `<a class="btn btn-ghost btn-small" href="#/tirage?${esc(c.id)}">${esc(c.nom)}${c.winner ? ` · 🏆 ${esc(clubNameById(c.winner))}` : ""}</a>`).join("")}
      ${intlComps.map((c) =>
        `<a class="btn btn-ghost btn-small" href="#/tirage?intl:${esc(c.id)}">${esc(c.nom)}${c.winner ? ` · 🏆 ${esc(c.winner)}` : ""}</a>`).join("")}
    </div>
    <section class="card card--compact" style="margin-top:14px">
      <div class="list-row"><span class="selection-main"><strong>🏆 Ballon d'Or & récompenses de l'année</strong>
      <small>La grande soirée de fin de saison, révélations une à une. Jeu neutre.</small></span>
      <a class="btn btn-primary btn-small" href="#/ballon-or">Assister</a></div>
    </section>`;
  } else if (tab === "selections") {
    const nextIntl = intlComps.find((c) => c.status === "convocations") || intlComps[0] || null;
    const byEvent = new Map();
    for (const sel of world.selections) {
      const key = sel.eventName || "Sélection";
      if (!byEvent.has(key)) byEvent.set(key, []);
      byEvent.get(key).push(sel);
    }
    const groups = [...byEvent.entries()];
    body = `
    <div class="badge-row" style="margin-bottom:12px">
      <span class="chip chip--blue">💭 Moral : ${esc(morale.label)}${morale.players.length ? ` (${morale.value > 0 ? "+" : ""}${morale.value})` : ""}</span>
      <span class="chip">${world.selections.length} sélectionné${world.selections.length > 1 ? "s" : ""}</span>
      ${nextIntl ? `<span class="chip chip--gold">🌍 ${esc(nextIntl.nom)}</span>` : ""}
    </div>
    ${morale.players.length ? `<div class="badge-row" style="margin-bottom:12px">${morale.players.slice(0, 8).map((pl) =>
      `<span class="mood-badge">${esc(pl.name)} ${esc(pl.moodLabel || "")}</span>`).join("")}${morale.players.length > 8 ? `<span class="mood-badge">+${morale.players.length - 8}</span>` : ""}</div>` : ""}
    <section class="card" id="selections">
      <h2 style="margin-top:0">📋 Tes sélectionnés</h2>
      ${groups.length ? groups.map(([event, list]) => `
        <h3>${esc(event)} <small class="club-meta">(${list.length})</small></h3>
        ${list.slice(0, 5).map(selectionRecordHtml).join("")}
        ${list.length > 5 ? fold(`Les ${list.length - 5} autres sélectionnés`, list.slice(5).map(selectionRecordHtml).join("")) : ""}`).join("")
        : `<p class="club-meta">Aucun joueur de ton effectif sélectionné pour l'instant. Les premières convocations tombent à la trêve de septembre.</p>`}
    </section>
    ${fold("📅 Calendrier international de la saison", `
      ${[...(world.internationalWindows || []), ...intlComps]
        .sort((a, b) => a.start.localeCompare(b.start))
        .map((e) => `<p style="margin:6px 0">${e.slug ? compLogoHtml(e.slug, e.nom, 30) : "🌍"}
          <strong>${esc(e.nom)}</strong> <small class="club-meta">${esc(e.start)} → ${esc(e.end)} ·
          ${e.winner ? `🏆 ${esc(e.winner)}` : e.status === "terminee" ? "terminé" : e.status === "convocations" ? "convocations envoyées" : "à venir"}</small></p>`).join("")}
      <p class="club-meta">${NATIONAL_TEAMS.length} équipes nationales créées, inutilisables en jeu.</p>`)}
    ${fold("Comment marchent les sélections", `<p class="club-meta">Coupe du Monde, Euro, Copa América, CAN, Coupe d'Asie, Gold Cup et Ligue des Nations se jouent en simulé, aux dates de leur calendrier, comme les trêves FIFA. Pendant une trêve ou un tournoi, tes sélectionnés sont indisponibles pour tes matchs de club. Au retour, ils reviennent contents ou fâchés selon les résultats de leur sélection : l'humeur pèse quelques journées sur le moral du vestiaire, les fans et la confiance.</p>`)}
    ${intlComps.length ? `<div class="field"><label for="world-intl">Compétition internationale</label>
      <select id="world-intl">
        ${intlComps.map((c) => `<option value="${c.id}"${intlComp && c.id === intlComp.id ? " selected" : ""}>${esc(c.nom)}${c.winner ? ` — 🏆 ${esc(c.winner)}` : ""}</option>`).join("")}
        ${(world.internationalHistory || []).map((c) => `<option value="hist:${c.id}"${worldFilter.intlId === `hist:${c.id}` ? " selected" : ""}>${esc(c.nom)} (saison passée) — 🏆 ${esc(c.winner || "")}</option>`).join("")}
      </select></div>
    ${worldFilter.intlId.startsWith("hist:")
      ? internationalCompetitionHtml((world.internationalHistory || [])
          .find((c) => `hist:${c.id}` === worldFilter.intlId))
      : internationalCompetitionHtml(intlComp)}` : ""}`;
  } else {
    body = `
    <section class="card">
      ${world.news.length ? world.news.slice(0, 10).map((n) =>
        `<p style="margin:6px 0">${esc(n.icon)} ${esc(n.text)} <small class="club-meta">journée ${n.round}</small></p>`).join("")
        : `<p class="club-meta">Le monde attend ton premier résultat.</p>`}
      ${world.news.length > 10 ? fold(`Les ${world.news.length - 10} nouvelles précédentes`,
        world.news.slice(10, 25).map((n) =>
          `<p style="margin:6px 0">${esc(n.icon)} ${esc(n.text)} <small class="club-meta">journée ${n.round}</small></p>`).join("")) : ""}
    </section>
    ${world.history && world.history.length ? fold("🏛️ Palmarès des saisons passées",
      [...world.history].reverse().slice(0, 10).map((h) => `
      <p style="margin:6px 0"><strong>Saison ${esc(seasonLabel({ ...career, season: h.season }))}</strong>
      ${h.myRank ? ` · ton classement : ${h.myRank}e` : ""}${h.trophyAchieved ? " · 🏆 défi réussi" : ""}<br>
      <small class="club-meta">${h.europeWinners.map((w) => `${esc(w.nom)} : ${esc(clubNameById(w.winner))}`).join(" · ")}</small>
      ${(h.internationalWinners || []).length ? `<br><small class="club-meta">🌍 ${(h.internationalWinners || []).map((w) => `${esc(w.nom)} : ${esc(w.winner)}`).join(" · ")}</small>` : ""}</p>`).join("")) : ""}
    ${fold("Sources & logos", `<p class="club-meta">Logos des compétitions${COMP_LOGO_COVERAGE ? ` (${COMP_LOGO_COVERAGE.found}/${COMP_LOGO_COVERAGE.total})` : ""} et des clubs : football-logos.cc / TheSportsDB · jeu fan gratuit et non commercial, non affilié à Konami, aux clubs ni aux fédérations. Les logos restent la propriété de leurs détenteurs.</p>`)}`;
  }

  app.innerHTML = `
    <header class="screen-head">
      <p class="eyebrow">Monde</p>
      <h1>🌍 Monde vivant</h1>
      <p class="muted">Saison ${esc(seasonLabel(career))} · tous les championnats avancent avec tes résultats.</p>
    </header>
    <div class="stat-grid stat-grid--3">
      <div class="stat-tile"><b>${world.round}</b><span>Journée</span></div>
      <div class="stat-tile"><b>${esc(month.nom)}</b><span>Mois ${month.numero}</span></div>
      <div class="stat-tile"><b>${pos ? `${pos.rank}e` : "—"}</b><span>${pos ? `${pos.points} pts` : "Classement"}</span></div>
    </div>
    <div class="badge-row" style="margin-bottom:12px">
      <span class="chip chip--gold">🎉 Cérémonie dans ${inCeremony} match${inCeremony > 1 ? "s" : ""}</span>
      ${fold("Comment ça marche", `<p class="club-meta">Chaque résultat que tu saisis à la fin de ton match fait jouer tous les championnats en même temps, et c'est seulement là que leurs scores finaux se dévoilent. Les coupes et l'Europe sont simulées selon la force et la forme : tu n'as aucun pouvoir dessus.</p>`)}
    </div>
    <nav class="screen-tabs" aria-label="Sections du monde vivant">
      ${tabs.map(([id, label]) => `<a class="screen-tab${id === tab ? " active" : ""}" href="#/monde?${id}"${id === tab ? ` aria-current="page"` : ""}>${label}</a>`).join("")}
    </nav>
    ${body}`;
  const leagueSelect = document.getElementById("world-league");
  if (leagueSelect) leagueSelect.addEventListener("change", (e) => {
    worldFilter.leagueId = e.target.value; render();
  });
  const compSelect = document.getElementById("world-comp");
  if (compSelect) compSelect.addEventListener("change", (e) => {
    worldFilter.competitionId = e.target.value; render();
  });
  const intlSelect = document.getElementById("world-intl");
  if (intlSelect) intlSelect.addEventListener("change", (e) => {
    worldFilter.intlId = e.target.value; render();
  });
}

export let seasonReviewConfirmed = false;
export let seasonValidateBusy = false;
export async function viewSeasonReview() {
  if (!career) { viewNeedCareer("🏁 Bilan de saison", "Le bilan de fin de saison, les champions et les montées/descentes arrivent après 20 matchs joués dans ta carrière."); return; }
  ensureBudget();
  await ensureSquad();
  if (!location.hash.startsWith("#/bilan-saison")) return;
  ensureWorld();
  if (currentWindow().phase !== "fin" && !career.world.pendingReview) {
    app.innerHTML = `<h1>🏁 Bilan de saison</h1>
      <section class="card empty">Le bilan s'ouvrira en fin de saison, à 20 matchs joués
      (${playedThisSeason()}/20 pour l'instant). Le monde finira alors ses championnats,
      ses coupes et l'Europe, puis les montées/descentes seront proposées.</section>
      <a class="btn btn-primary" href="#/monde">🌍 Voir le monde vivant</a>`;
    return;
  }
  // Étape 9 : préparer le bilan termine le monde de façon irréversible.
  // On demande confirmation au lieu de le faire dès l'ouverture.
  if (!career.world.pendingReview && !seasonReviewConfirmed) {
    app.innerHTML = `<h1>🏁 Bilan de saison</h1>
      <section class="card">
        <p class="lead" style="margin-top:0">Prêt à terminer la saison ${esc(seasonLabel(career))} ?
        Le monde jouera ses dernières journées, ses coupes et l'Europe, puis les
        montées/descentes seront proposées. Après ça, les résultats et recrues
        supplémentaires ne compteront plus pour cette saison.</p>
        <button class="btn btn-primary" id="review-confirm" type="button">🏁 Terminer la saison et voir le bilan</button>
        <a class="btn btn-ghost" href="#/mercato">🔁 Pas encore, retour au mercato</a>
      </section>`;
    document.getElementById("review-confirm").addEventListener("click", () => {
      seasonReviewConfirmed = true; render();
    });
    return;
  }
  const review = prepareSeasonReview(career, LEAGUES);
  await persist();
  const myPair = review.pairs.find((x) =>
    x.d1 === review.myLeagueId || x.d2 === review.myLeagueId);
  const leagueName = (id) => findLeague(id)?.nom || id;
  app.innerHTML = `
    <h1>🏁 Bilan de la saison ${esc(seasonLabel(career))}</h1>
    <p class="lead">Le monde a fini de jouer : championnats, coupes et Europe sont terminés.
    ${review.myRank ? `Ton club termine <strong>${review.myRank}e</strong> de ${esc(leagueName(review.myLeagueId))}.` : ""}
    ${career.scenarioId === "defi" ? (review.trophyAchieved
      ? "🏆 <strong>Défi réussi : le trophée rêvé est là !</strong>"
      : "🏆 Le trophée rêvé n'est pas venu cette saison…") : ""}</p>
    <section class="card">
      <h2 style="margin-top:0">⭐ Europe</h2>
      ${review.europeWinners.map((w) => `<p class="trophy-row">${compLogoHtml(w.id, w.nom, 40)}<span>${esc(w.nom)} : <strong>${esc(clubNameById(w.winner))}</strong></span></p>`).join("")}
      <h2>🥇 Coupes nationales</h2>
      ${review.cupWinners.map((w) => `<p class="trophy-row">${compLogoHtml(w.id, w.nom, 40)}<span>${esc(w.nom)} : <strong>${esc(clubNameById(w.winner))}</strong></span></p>`).join("")}
      ${(review.internationalWinners || []).length ? `<h2>🌍 Compétitions internationales</h2>
      ${review.internationalWinners.map((w) => `<p class="trophy-row">${compLogoHtml(w.slug, w.nom, 44)}<span>${esc(w.nom)} : <strong>${esc(w.winner)}</strong></span></p>`).join("")}
      ${(review.selectionReturns || []).length ? `<h3>💭 Retours de sélection</h3>
      ${review.selectionReturns.map(selectionRecordHtml).join("")}` : ""}` : ""}
    </section>
    <section class="card">
      <h2 style="margin-top:0">🏆 Champions</h2>
      ${Object.entries(review.champions).map(([lid, cid]) =>
        `<p class="trophy-row">${compLogoHtml(lid, leagueName(lid), 40)}<span>${esc(leagueName(lid))} : <strong>${esc(clubNameById(cid))}</strong></span></p>`).join("")}
    </section>
    <h2>⬆️⬇️ Montées et descentes</h2>
    ${review.pairs.map((pair) => `<section class="card">
      <strong>${esc(leagueName(pair.d1))} ↔ ${esc(leagueName(pair.d2))}</strong>
      <p class="club-meta" style="margin:8px 0">⬆️ Promus proposés : ${pair.promoted.map((id) => esc(clubNameById(id))).join(", ")}<br>
      ⬇️ Relégués : ${pair.relegated.map((id) => esc(clubNameById(id))).join(", ")}</p>
      ${myPair && pair.d1 === myPair.d1 ? `
        <p><strong>✏️ Ton championnat : choisis les ${pair.count} équipes qui montent</strong>
        <br><small class="club-meta">Coche exactement ${pair.count} clubs parmi les candidats de ${esc(leagueName(pair.d2))}.</small></p>
        ${pair.candidates.map((id) => `<label class="check-row">
          <input type="checkbox" data-promoted="${esc(id)}" ${pair.promoted.includes(id) ? "checked" : ""}>
          ${dataCrestHtml(clubAnywhere(id).club, 32)}<span>${esc(clubNameById(id))}</span>
        </label>`).join("")}` : ""}
    </section>`).join("")}
    ${career.teamConstruction && career.teamConstruction.mode === "volontaires" &&
      career.squad.some((pl) => pl.source === "volontaire" && pl.volunteer &&
        pl.volunteer.renewalStatus === "a-negocier" &&
        (pl.volunteer.renewalDueSeason || 2) <= career.season + 1) ? `
    <section class="card">
      <h2 style="margin-top:0">🙋 Volontaires : négociation pour rester</h2>
      <p class="lead" style="margin-top:0">Après cette première saison, tes volontaires négocient pour rester :
      ${career.squad.filter((pl) => pl.source === "volontaire" && pl.volunteer &&
        pl.volunteer.renewalStatus === "a-negocier" &&
        (pl.volunteer.renewalDueSeason || 2) <= career.season + 1)
        .map((pl) => esc(pl.name)).join(", ")}.
      Valide la nouvelle saison pour recevoir l'enveloppe, puis négocie chacun dans le mercato :
      acceptation, contre-proposition, ou départ libre sans indemnité.</p>
      <a class="btn btn-ghost btn-small" href="#/mercato">🔁 Voir le mercato</a>
    </section>` : ""}
    <a class="btn btn-primary" href="#/ballon-or">🏆 Assister à la cérémonie du Ballon d'Or</a>
    <button class="btn btn-primary" id="validate-season" type="button">✅ Valider et commencer la nouvelle saison</button>
    <a class="btn btn-ghost" href="#/mercato">🔁 Retour au mercato</a>
    <p class="club-meta">Validation : compositions D1/D2 mises à jour et sauvegardées, nouvelle enveloppe en euros,
    missions renouvelées, joueurs +1 an, qualifications européennes selon les classements finaux.</p>`;
  document.getElementById("validate-season").addEventListener("click", async (ev) => {
    // Étape 9 : anti double-tap (une saison sautée sinon).
    if (seasonValidateBusy) return;
    seasonValidateBusy = true;
    ev.currentTarget.disabled = true;
    let promotedOverride = null;
    if (myPair) {
      promotedOverride = [...app.querySelectorAll("[data-promoted]:checked")]
        .map((x) => x.dataset.promoted);
      if (promotedOverride.length !== myPair.count) {
        showToast(`Choisis exactement ${myPair.count} équipes promues`);
        seasonValidateBusy = false;
        document.getElementById("validate-season").disabled = false;
        return;
      }
    }
    const m = career.mercato;
    // Étape 12 : figer la cérémonie annuelle avant que le monde ne
    // soit régénéré pour la nouvelle saison (historique conservé).
    try { await ensureAnnualAwards(); } catch { /* ne bloque jamais le bilan */ }
    // Palmarès personnel : archiver les missions accomplies de la
    // saison avant le renouvellement (sinon elles sont perdues).
    archiveAccomplishedMissions(career);
    const confidence = evaluateMissions(career).confidence;
    const { club: myClub, league: myLeague } = myClubInfo();
    const envelope = seasonEnvelopeEUR(myClub, myLeague, confidence,
      findScenario(career.scenarioId).budgetFactor);
    const result = applySeasonReview(career, LEAGUES, promotedOverride);
    if (!result) {
      // Bilan déjà validé (double tap) : ni enveloppe ni saison en plus.
      seasonValidateBusy = false;
      showToast("🏁 Saison déjà validée");
      render();
      return;
    }
    m.budgetEUR = (m.budgetEUR || 0) + envelope;
    m.seasonStartPlayed = playedTotal();
    career.squad.forEach((pl) => {
      if (pl.age) pl.age += 1;
      pl.transferListed = false;
      // Fatigue et humeur des tournois d'été survivent à la préparation :
      // elles s'estompent pendant les premières journées.
      pl.fatigue = Math.min(pl.fatigue || 0, 25);
      if (!(pl.unavailableSeason >= career.season)) pl.injuredUntilRound = null;
    });
    m.negotiations = {};
    m.offers = m.offers.filter((o) => o.status !== "pending");
    m.events = m.events.filter((e) => e.status !== "pending");
    m.unavailableKeys = [];
    m.protectedPlayerKey = null;
    m.ownerTargetPos = null;
    m.fanPromisePos = null;
    m.fans = Math.round(m.fans + (55 - m.fans) * 0.3);
    // Étape 10 : nouvelle saison = dossards librement modifiables au
    // début, vrai 23 à revalider, contrat qui décompte, patience des
    // propriétaires partiellement restaurée, jalousie qui retombe.
    career.vestiaire.dossardsValidatedSeason = null;
    career.vestiaire.jealousy = Math.round((career.vestiaire.jealousy || 0) * 0.4);
    if (career.contract && career.contract.annees > 1) career.contract.annees -= 1;
    if (career.owners && !career.owners.fired) {
      career.owners.patience = Math.min(100, career.owners.patience + 25);
      const { club: oc, league: ol } = myClubInfo();
      career.owners.objectives = ownerObjectives(oc, ol, career.owners.type);
    }
    renewMissions(career);
    seasonReviewConfirmed = false;
    seasonValidateBusy = false;
    await persist();
    showToast(`🏁 Nouvelle saison ! Enveloppe reçue : ${formatEUR(envelope)}${result && result.newLeagueId ? ` · ${leagueName(result.newLeagueId)}` : ""}`);
    location.hash = "#/monde";
    render();
  });
}


