// iFutiball — module d'écran chargé à la demande (v17 découpage).
import { monthProgressHtml, adjustWorldUserResult, ROUNDS_PER_MONTH, setSelectedLeagueId, LEAGUES, PLAYER_LEAGUE_IDS, app, applyMatchEffects, career, closeSheet, clubAnywhere, clubSubLabel, compLogoHtml, compTitleHtml, confirmSheet, createMatch, crestHtml, currentLeagueOfClub, dataCrestHtml, dossardsReady, effectiveLeague, ensureBudget, ensurePreseason, ensureSquad, ensureWorld, esc, findClub, findLeague, honoursHtml, initialsFromName, internationalClashHtml, leaguesByDivision, leaguesQuery, matchMeta, matchTitle, openSheet, persist, playedThisSeason, preseasonSummaryHtml, render, searchClubs, seasonMatchesChronological, selectedLeagueId, setLeaguesQuery, setPendingClub, sheetBody, showToast, starsLabel, totalClubs, userResultOf, viewNeedCareer, campsBeforeMatch, myClubInfo, buildLeagueFixtures, cleanUpcomingOrder, moveUpcomingMatch, searchSameLeague, SEASON_TARGET_MATCHES } from "./app.js";

export function scheduleRowHtml(match, journee, isNext) {
  const home = match.venue !== "exterieur";
  const oppFound = match.opponentClubId ? clubAnywhere(match.opponentClubId) : null;
  const myCrest = crestHtml({ ...career.club,
    seed: career.club.clubId || career.club.name, logoId: career.club.clubId }, 40);
  const oppCrest = oppFound ? dataCrestHtml(oppFound.club, 40)
    : crestHtml({ name: match.opponent, color: "#33415e", seed: match.opponent, initials: initialsFromName(match.opponent) }, 40);
  const left = home
    ? { nom: career.club.name, crest: myCrest }
    : { nom: match.opponent, crest: oppCrest };
  const right = home
    ? { nom: match.opponent, crest: oppCrest }
    : { nom: career.club.name, crest: myCrest };
  const score = match.played
    ? (home ? `${match.scoreFor} – ${match.scoreAgainst}`
            : `${match.scoreAgainst} – ${match.scoreFor}`)
    : "–";
  return `<article class="card match-card schedule-card${isNext ? " schedule-next" : ""}" data-match="${match.id}">
    <p class="schedule-day">Journée ${esc(match.matchday || journee)}${isNext ? " · ⭐ prochain match" : ""}${match.competition ? ` · ${esc(match.competition)}` : ""}${match.date ? ` · ${esc(match.date)}` : ""}</p>
    <div class="schedule-row">
      <span class="schedule-team">${left.crest}<strong>${esc(left.nom)}</strong></span>
      <span class="schedule-score">${score}</span>
      <span class="schedule-team schedule-away"><strong>${esc(right.nom)}</strong>${right.crest}</span>
    </div>
    ${match.played && match.scorers ? `<div class="match-meta">⚽ ${esc(match.scorers)}</div>` : ""}
    ${match.played && match.opponentScorers ? `<div class="match-meta">⚽ Adverses : ${esc(match.opponentScorers)}</div>` : ""}
    ${internationalClashHtml(match)}
    <div class="match-actions">
      ${match.played
        ? `<button class="btn btn-ghost btn-small" data-act="result" type="button">✍️ Modifier le résultat</button>`
        : `<button class="btn ${isNext ? "btn-primary" : "btn-ghost"} btn-small" data-act="result" type="button">🏁 Fin du match : saisir le score</button>
           ${isNext ? `<button class="btn btn-ghost btn-small" data-act="conference-avant" type="button">🎙️ Conférence d'avant-match</button>` : ""}`}
      ${match.played ? "" : `<button class="btn btn-ghost btn-small" data-act="up" type="button" aria-label="Monter ce match dans le calendrier">↑</button>
      <button class="btn btn-ghost btn-small" data-act="down" type="button" aria-label="Descendre ce match dans le calendrier">↓</button>`}
      <button class="btn btn-ghost btn-small" data-act="edit" type="button">Modifier</button>
      <button class="btn btn-ghost btn-small" data-act="delete" type="button">Supprimer</button>
    </div>
  </article>`;
}


// Étape 12 : matchs de la saison en cours (joués de la saison +
// à venir étiquetés saison courante ou anciens sans étiquette).
export function seasonCalendarMatches() {
  const played = seasonMatchesChronological();
  const upcoming = career.matches.filter((m) => !m.played &&
    (!m.season || m.season === career.season));
  return [...played, ...upcoming];
}
export function myLeagueClubs() {
  const { league } = myClubInfo();
  if (!league || !league.id) return { league: null, clubs: [] };
  const effective = effectiveLeague(findLeague(league.id)) || league;
  return { league: effective, clubs: effective.clubs || [] };
}
export function calendarGeneratorHtml() {
  const { league } = myLeagueClubs();
  if (!league || !career.club.clubId) return "";
  const seasonMatches = seasonCalendarMatches();
  const missing = Math.max(0, SEASON_TARGET_MATCHES - seasonMatches.length);
  return `<section class="card">
    <h2 style="margin-top:0">⚡ Calendrier du championnat en un tap</h2>
    <p class="club-meta" style="margin-top:0">${esc(league.nom)} · ${seasonMatches.length}/${SEASON_TARGET_MATCHES}
    matchs cette saison. Génère les matchs contre les équipes de ton championnat,
    journée par journée, dans l'ordre, sans doublon bordélique. Tu gardes la main :
    ajoute, retire et réordonne avec ↑ ↓.</p>
    <div class="match-actions">
      ${missing ? `<button class="btn btn-primary btn-small" id="gen-calendar" type="button">
        ⚡ Générer mes ${missing} match${missing > 1 ? "s" : ""} de championnat</button>`
      : `<span class="badge badge-V">✅ Saison complète : ${SEASON_TARGET_MATCHES} matchs</span>`}
      <button class="btn btn-ghost btn-small" id="clean-calendar" type="button">🧹 Nettoyer l'ordre</button>
    </div>
  </section>`;
}
export function generateCalendarSheet() {
  const { league } = myLeagueClubs();
  if (!league) return;
  const seasonMatches = seasonCalendarMatches();
  const fixtures = buildLeagueFixtures({
    careerId: career.id, season: career.season,
    seasonStartYear: career.seasonStartYear + (career.season - 1),
    league, myClubId: career.club.clubId,
    existing: seasonMatches, target: SEASON_TARGET_MATCHES,
  });
  if (!fixtures.length) { showToast("Ton calendrier de saison est déjà complet ✓"); return; }
  openSheet("⚡ Ton calendrier de championnat", `
    <p class="lead">${fixtures.length} match${fixtures.length > 1 ? "s" : ""} contre les équipes de
    ${esc(league.nom)}, journée par journée, lieux alternés, aucun doublon.
    Rien n'est ajouté avant ton accord.</p>
    <section class="card club-list">
      ${fixtures.map((f) => {
        const opp = clubAnywhere(f.opponentClubId);
        return `<div class="player-row static">
          <span class="standing-rank"><strong>J${esc(f.matchday)}</strong></span>
          ${opp ? dataCrestHtml(opp.club, 36) : ""}
          <span class="club-info"><strong>${f.venue === "domicile"
            ? `${esc(career.club.name)} – ${esc(f.opponent)}`
            : `${esc(f.opponent)} – ${esc(career.club.name)}`}</strong>
          <small>${f.venue === "domicile" ? "🏠 Domicile" : "✈️ Extérieur"} · ${esc(f.date)}</small></span>
        </div>`;
      }).join("")}
    </section>
    <button class="btn btn-primary" id="gen-confirm" type="button">✅ Ajouter ces ${fixtures.length} matchs</button>
    <button class="btn btn-ghost" id="gen-cancel" type="button">Annuler</button>`);
  document.getElementById("gen-cancel").addEventListener("click", closeSheet);
  let genBusy = false;
  document.getElementById("gen-confirm").addEventListener("click", async () => {
    if (genBusy) return; // double tap : pas de calendrier en double
    genBusy = true;
    // Re-vérifie au moment de l'ajout : la saison a pu se compléter
    // entre l'aperçu et la confirmation.
    const room = Math.max(0, SEASON_TARGET_MATCHES -
      seasonCalendarMatches().length);
    const toAdd = fixtures.slice(0, room);
    for (const f of toAdd) career.matches.push(createMatch(f));
    await persist(); closeSheet(); render();
    showToast(`⚡ ${toAdd.length} matchs de championnat ajoutés, dans l'ordre ✓`);
  });
}

export function viewCalendar() {
  if (!career) { viewNeedCareer("📅 Mon calendrier", "Ton calendrier personnel, tes matchs et tes résultats vivent dans ta carrière. Crée-la pour commencer à jouer."); return; }
  ensureBudget();
  ensureWorld();
  if (ensurePreseason()) persist();
  // Chronologique, comme le Schedule d'eFootball : journées jouées
  // puis à venir, uniquement les matchs de son équipe ET de la saison
  // en cours (avant, toutes les saisons passées s'affichaient aussi,
  // modifiables, et la liste grossissait sans fin sur l'A15).
  const chrono = seasonCalendarMatches().sort((a, b) =>
    String(a.date || "9999").localeCompare(String(b.date || "9999")) ||
    (Number.parseInt(a.matchday, 10) || 999) -
      (Number.parseInt(b.matchday, 10) || 999));
  const next = chrono.find((m) => !m.played) || null;
  const playedCount = chrono.filter((m) => m.played).length;
  app.innerHTML = `
    <header class="screen-head"><p class="eyebrow">Compétitions</p>
    <h1>📅 Mon calendrier</h1>
    <p class="muted">Ton équipe, journée par journée.</p></header>
    <details class="fold"><summary>Comment ça marche — Voir plus</summary><div class="fold-body">
    <p class="club-meta">Joue ton match dans eFootball, puis saisis le score final ici. Ton championnat n'est jamais simulé : après ton match, tu saisis les vrais scores de toute la journée dans Monde → Classement. Les autres ligues et les coupes, elles, sont simulées. Tous les ${ROUNDS_PER_MONTH} matchs, un mois passe : cérémonie du mois.</p>
    </div></details>
    <p class="club-meta">${monthProgressHtml()} · ${playedCount} match${playedCount > 1 ? "s" : ""} joué${playedCount > 1 ? "s" : ""}</p>
    ${career.fired ? `<section class="card"><strong>🚪 Tu as été licencié par les propriétaires.</strong>
      <p class="club-meta" style="margin:6px 0">Tu ne peux plus jouer de matchs avec ce club. Cherche un nouveau club et négocie ton contrat dans le Vestiaire.</p>
      <a class="btn btn-primary btn-small" href="#/vestiaire">🧳 Marché des entraîneurs</a></section>` : ""}
    ${!dossardsReady() ? `<section class="card"><strong>👕 Vrai 23 et dossards à donner avant de jouer.</strong>
      <p class="club-meta" style="margin:6px 0">Choisis tes 23, attribue chaque dossard (les joueurs suggèrent leur numéro préféré), ton capitaine, ton préféré et tes tireurs.</p>
      <a class="btn btn-primary btn-small" href="#/vestiaire">🗳️ Aller au Vestiaire</a></section>` : ""}
    ${preseasonSummaryHtml()}
    ${calendarGeneratorHtml()}
    <button class="btn btn-primary" id="add-match" type="button">➕ Ajouter un match</button>
    ${chrono.length ? chrono.map((m, i) =>
      scheduleRowHtml(m, i + 1, next && m.id === next.id)).join("")
    : `<div class="card empty">Aucun match pour l'instant.<br>Appuie sur « Ajouter un match » pour commencer ta saison.</div>`}
    <div class="match-actions">
      <a class="btn btn-ghost btn-small" href="#/monde">📊 Classement et autres résultats</a>
      <a class="btn btn-ghost btn-small" href="#/ceremonie">⚽ Top 20 buteurs et passeurs</a>
    </div>`;
  document.getElementById("add-match").addEventListener("click", () => matchFormSheet(null));
  const genBtn = document.getElementById("gen-calendar");
  if (genBtn) genBtn.addEventListener("click", generateCalendarSheet);
  const cleanBtn = document.getElementById("clean-calendar");
  if (cleanBtn) cleanBtn.addEventListener("click", async () => {
    cleanUpcomingOrder(
      career.matches.filter((m) => !m.season || m.season === career.season),
      { playedCount: seasonMatchesChronological().length,
        seasonStartYear: career.seasonStartYear + (career.season - 1) });
    await persist(); render();
    showToast("🧹 Calendrier nettoyé : journées et dates dans l'ordre ✓");
  });
  app.querySelectorAll("[data-match]").forEach((card) => {
    const match = career.matches.find((m) => m.id === card.dataset.match);
    card.querySelector('[data-act="result"]').addEventListener("click", () => resultSheet(match));
    const confAvant = card.querySelector('[data-act="conference-avant"]');
    if (confAvant) confAvant.addEventListener("click", async () => {
      // Étape 11 : prono presse + objectif rappelé, puis conférence
      // d'avant-match. Skippable sans punition, comme après le match.
      try {
        const oppFound = match.opponentClubId ? clubAnywhere(match.opponentClubId) : null;
        const res = campsBeforeMatch(career, match,
          (career.world ? career.world.round : 0) + 1, {
            clubForce: myClubInfo().club.force,
            myForce: myClubInfo().club.force,
            oppForce: oppFound ? oppFound.club.force : 2.5,
          });
        if (res.messages.length) showToast(res.messages[res.messages.length - 1]);
        await persist();
      } catch { /* les camps ne bloquent jamais le calendrier */ }
      (await import("./screen-monde.js")).conferenceSheet("avant", match);
    });
    for (const [act, dir] of [["up", -1], ["down", 1]]) {
      const btn = card.querySelector(`[data-act="${act}"]`);
      if (btn) btn.addEventListener("click", async () => {
        const moved = moveUpcomingMatch(
          career.matches.filter((m) => !m.season || m.season === career.season),
          match.id, dir,
          { playedCount: seasonMatchesChronological().length,
            seasonStartYear: career.seasonStartYear + (career.season - 1) });
        if (moved) { await persist(); render(); }
        else showToast(dir < 0 ? "Déjà en tête du calendrier" : "Déjà en fin de calendrier");
      });
    }
    card.querySelector('[data-act="edit"]').addEventListener("click", () => matchFormSheet(match));
    card.querySelector('[data-act="delete"]').addEventListener("click", () => {
      if (match.played && career.world && career.world.pendingReview) {
        showToast("🏁 Bilan de saison déjà préparé : les résultats de la saison sont figés");
        return;
      }
      confirmSheet(
      "Supprimer ce match ?",
      `${matchTitle(match).replace(/<[^>]+>/g, "")} sera retiré de ton calendrier.`,
      async () => {
        if (match.worldApplied && match.worldSeason === career.season) {
          ensureWorld();
          adjustWorldUserResult(career, LEAGUES, {
            opponentClubId: match.worldOpponentClubId, venue: match.worldVenue,
            scoreFor: match.worldScoreFor, scoreAgainst: match.worldScoreAgainst,
            round: match.worldRound,
            isLeagueMatch: userResultOf(match).isLeagueMatch,
          }, null);
        }
        career.matches = career.matches.filter((m) => m.id !== match.id);
        await persist(); closeSheet(); render(); showToast("Match supprimé");
      });
    });
  });
}

export function matchFormSheet(existing, preset) {
  const m = existing || createMatch(preset || {});
  let venue = m.venue;
  // Étape 12 : recherche allégée — par défaut uniquement les équipes
  // de son championnat (liste courte, un tap), tous les clubs du jeu
  // seulement si Dawells le demande.
  const { league: myLeague, clubs: myLeagueClubList } = myLeagueClubs();
  let searchScope = myLeague ? "championnat" : "tous";
  openSheet(existing ? "Modifier le match" : "Ajouter un match", `
    <form id="match-form">
      <div class="field">
        <label for="m-opponent">Adversaire</label>
        ${myLeague ? `<div class="segmented two" id="m-scope">
          <button type="button" data-scope="championnat" aria-pressed="true">🏆 Mon championnat</button>
          <button type="button" data-scope="tous" aria-pressed="false">🌍 Tous les clubs</button>
        </div>` : ""}
        <input id="m-opponent" type="text" value="${esc(m.opponent)}" placeholder="${myLeague ? "Cherche dans ton championnat…" : "Ex. Manchester B, Man Blue, Real Madrid…"}" required autocomplete="off">
        <div class="hint" id="m-opponent-hint">${myLeague
          ? `Équipes de ${esc(myLeague.nom)} en un tap, recherche légère. Ou écris librement.`
          : "Tape un nom pour choisir dans les clubs eFootball, ou écris librement."}</div>
        <div id="m-opponent-results" class="club-results"></div>
      </div>
      <div class="field">
        <label>Lieu</label>
        <div class="segmented two" id="m-venue">
          <button type="button" data-venue="domicile" aria-pressed="${venue === "domicile"}">🏠 Domicile</button>
          <button type="button" data-venue="exterieur" aria-pressed="${venue === "exterieur"}">✈️ Extérieur</button>
        </div>
      </div>
      <div class="field">
        <label for="m-matchday">Journée (optionnel)</label>
        <input id="m-matchday" type="text" inputmode="numeric" value="${esc(m.matchday)}" placeholder="Ex. 3">
      </div>
      <div class="field">
        <label for="m-date">Date (optionnel)</label>
        <input id="m-date" type="date" value="${esc(m.date)}">
      </div>
      <div class="field">
        <label for="m-competition">Compétition (optionnel)</label>
        <input id="m-competition" type="text" value="${esc(m.competition)}" placeholder="Ex. Championnat">
      </div>
      <button class="btn btn-primary" type="submit">${existing ? "Enregistrer" : "Ajouter au calendrier"}</button>
      <button class="btn btn-ghost" type="button" id="m-cancel">Annuler</button>
    </form>`);
  sheetBody.querySelectorAll("[data-venue]").forEach((b) =>
    b.addEventListener("click", () => {
      venue = b.dataset.venue;
      sheetBody.querySelectorAll("[data-venue]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    }));
  let opponentLeagueId = m.opponentLeagueId || null;
  let opponentClubId = m.opponentClubId || null;
  const opponentInput = document.getElementById("m-opponent");
  const resultsBox = document.getElementById("m-opponent-results");
  const scheduledIds = new Set(seasonCalendarMatches()
    .map((x) => x.opponentClubId).filter(Boolean));
  let searchTimer = null;
  const renderOpponentResults = () => {
    const found = searchScope === "championnat" && myLeague
      ? searchSameLeague(myLeagueClubList, opponentInput.value,
          { excludeId: career.club.clubId })
          .map((club) => ({ league: myLeague, club }))
      : searchClubs(opponentInput.value, 8);
    resultsBox.innerHTML = found.length ? found.map(({ league, club }) => `
      <button type="button" class="club-row" data-league="${league.id}" data-club="${club.id}">
        ${dataCrestHtml(club, 40)}
        <span class="club-info"><strong>${esc(club.nom)}</strong><small>${esc(clubSubLabel(league, club))}${scheduledIds.has(club.id) ? " · déjà au calendrier" : ""}</small></span>
        <span class="stars">${starsLabel(club.force)}</span>
      </button>`).join("")
      : `<p class="club-meta">Aucun club trouvé${searchScope === "championnat" ? " dans ton championnat — essaie « Tous les clubs »" : ""}.</p>`;
    resultsBox.querySelectorAll("[data-club]").forEach((b) =>
      b.addEventListener("click", () => {
        const foundClub = clubAnywhere(b.dataset.club) ||
          findClub(b.dataset.league, b.dataset.club);
        if (!foundClub) return;
        const league = currentLeagueOfClub(b.dataset.club) || foundClub.league;
        opponentInput.value = foundClub.club.nom;
        opponentLeagueId = league.id;
        opponentClubId = foundClub.club.id;
        const comp = document.getElementById("m-competition");
        if (!comp.value.trim()) comp.value = league.nom;
        resultsBox.innerHTML = "";
      }));
  };
  opponentInput.addEventListener("input", () => {
    opponentLeagueId = null; opponentClubId = null;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(renderOpponentResults, 120);
  });
  sheetBody.querySelectorAll("[data-scope]").forEach((b) =>
    b.addEventListener("click", () => {
      searchScope = b.dataset.scope;
      sheetBody.querySelectorAll("[data-scope]").forEach((x) =>
        x.setAttribute("aria-pressed", String(x === b)));
      document.getElementById("m-opponent-hint").textContent =
        searchScope === "championnat"
          ? `Équipes de ${myLeague.nom} en un tap, recherche légère. Ou écris librement.`
          : "Tous les clubs eFootball. Tape au moins 2 lettres, ou écris librement.";
      renderOpponentResults();
    }));
  // Liste de son championnat affichée d'emblée : un tap suffit.
  if (searchScope === "championnat" && !existing) renderOpponentResults();
  document.getElementById("m-cancel").addEventListener("click", closeSheet);
  let matchFormBusy = false;
  document.getElementById("match-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (matchFormBusy) return;
    if (opponentClubId && opponentClubId === career.club.clubId) {
      showToast("Tu ne peux pas jouer contre ton propre club");
      return;
    }
    if (existing && existing.played && career.world &&
        career.world.pendingReview) {
      showToast("🏁 Bilan de saison déjà préparé : les résultats de la saison sont figés");
      return;
    }
    matchFormBusy = true;
    const values = {
      opponent: document.getElementById("m-opponent").value,
      venue,
      matchday: document.getElementById("m-matchday").value,
      date: document.getElementById("m-date").value,
      competition: document.getElementById("m-competition").value,
      opponentLeagueId, opponentClubId,
      season: existing ? existing.season : career.season,
      kind: opponentLeagueId && myLeague && opponentLeagueId === myLeague.id
        ? "championnat" : "libre",
      generated: existing ? existing.generated : false,
    };
    if (existing) Object.assign(existing, createMatch(values), {
      id: existing.id, played: existing.played,
      scoreFor: existing.scoreFor, scoreAgainst: existing.scoreAgainst,
      scorers: existing.scorers,
      opponentScorers: existing.opponentScorers || "",
      assists: existing.assists || "",
      opponentAssists: existing.opponentAssists || "",
      worldApplied: existing.worldApplied, worldSeason: existing.worldSeason,
      worldRound: existing.worldRound, worldScoreFor: existing.worldScoreFor,
      worldScoreAgainst: existing.worldScoreAgainst,
      worldOpponentClubId: existing.worldOpponentClubId,
      worldVenue: existing.worldVenue,
    });
    else career.matches.push(createMatch(values));
    await persist(); closeSheet(); render();
    showToast(existing ? "Match modifié ✓" : "Match ajouté ✓");
  });
}

export function resultSheet(match) {
  let scoreFor = match.scoreFor ?? 0;
  let scoreAgainst = match.scoreAgainst ?? 0;
  const side = (label, key) => `
    <div class="score-side">
      <div class="team">${esc(label)}</div>
      <div class="stepper">
        <button type="button" class="minus" data-step="${key}:-1" aria-label="Retirer un but à ${esc(label)}">−</button>
        <output id="score-${key}">${key === "for" ? scoreFor : scoreAgainst}</output>
        <button type="button" data-step="${key}:1" aria-label="Ajouter un but à ${esc(label)}">+</button>
      </div>
    </div>`;
  openSheet(match.played ? "Modifier le résultat" : "Résultat du match", `
    <p class="lead">${matchMeta(match)}</p>
    ${match.played ? "" : internationalClashHtml(match)}
    <div class="score-entry">
      ${side(career.club.name, "for")}
      <div class="score-dash">–</div>
      ${side(match.opponent, "against")}
    </div>
    <div class="field">
      <label for="r-scorers">Tes buteurs (optionnel)</label>
      <input id="r-scorers" type="text" value="${esc(match.scorers)}" placeholder="Ex. Pépé 23', 67'">
    </div>
    <div class="field">
      <label for="r-opp-scorers">Buteurs adverses (optionnel)</label>
      <input id="r-opp-scorers" type="text" value="${esc(match.opponentScorers || "")}" placeholder="Ex. le jeune qui a marqué contre nous">
      <div class="hint">Si un joueur adverse a marqué contre toi, écris-le : son compteur au classement des buteurs s'actualise tout de suite, avant la cérémonie mensuelle.</div>
    </div>
    <div class="field">
      <label for="r-assists">Tes passeurs décisifs (optionnel)</label>
      <input id="r-assists" type="text" value="${esc(match.assists || "")}" placeholder="Ex. Doku, Doku">
    </div>
    <div class="field">
      <label for="r-opp-assists">Passeurs adverses (optionnel)</label>
      <input id="r-opp-assists" type="text" value="${esc(match.opponentAssists || "")}" placeholder="Ex. le passeur du but adverse">
      <div class="hint">Buteurs et passeurs de ta ligue : seuls les noms que tu saisis comptent, rien n'est inventé. Top 20 modifiable dans Monde → Buteurs.</div>
    </div>
    <button class="btn btn-primary" id="r-save" type="button">✅ Valider le résultat</button>
    ${match.played ? `<button class="btn btn-ghost" id="r-unplay" type="button">Remettre en « à venir »</button>` : ""}
    <button class="btn btn-ghost" id="r-cancel" type="button">Annuler</button>`);
  sheetBody.querySelectorAll("[data-step]").forEach((b) =>
    b.addEventListener("click", () => {
      const [key, delta] = b.dataset.step.split(":");
      if (key === "for") scoreFor = Math.max(0, Math.min(30, scoreFor + Number(delta)));
      else scoreAgainst = Math.max(0, Math.min(30, scoreAgainst + Number(delta)));
      document.getElementById("score-for").textContent = scoreFor;
      document.getElementById("score-against").textContent = scoreAgainst;
    }));
  document.getElementById("r-cancel").addEventListener("click", closeSheet);
  let resultBusy = false; // anti double tap validation
  document.getElementById("r-save").addEventListener("click", async () => {
    if (resultBusy) return;
    resultBusy = true;
    const unlock = () => { resultBusy = false; };
    // Étape 10 : pas de match avant le vrai 23 et ses dossards,
    // et plus de match après un licenciement.
    if (!match.played && career.fired) {
      unlock();
      showToast("🚪 Tu as été licencié : cherche un nouveau club dans le Vestiaire.");
      return;
    }
    if (match.played && career.world && career.world.pendingReview) {
      unlock();
      showToast("🏁 Bilan de saison déjà préparé : les résultats de la saison sont figés");
      return;
    }
    // Saison de 20 matchs : au-delà, direction le bilan. Avant, un
    // 21e résultat redévoilait les scores de la journée 20 et
    // relançait la cérémonie du mois.
    if (!match.played && playedThisSeason() >= SEASON_TARGET_MATCHES) {
      unlock();
      closeSheet();
      showToast("🏁 Saison de 20 matchs terminée : direction le bilan de saison");
      location.hash = "#/bilan-saison";
      return;
    }
    if (!match.played && !dossardsReady()) {
      unlock();
      closeSheet();
      showToast("👕 Donne d'abord ton vrai 23 et ses dossards dans le Vestiaire.");
      location.hash = "#/vestiaire";
      return;
    }
    const wasApplied = match.worldApplied && match.worldSeason === career.season;
    const oldResult = wasApplied ? {
      opponentClubId: match.worldOpponentClubId, venue: match.worldVenue,
      scoreFor: match.worldScoreFor, scoreAgainst: match.worldScoreAgainst,
      round: match.worldRound,
      isLeagueMatch: userResultOf(match).isLeagueMatch,
    } : null;
    match.played = true;
    match.scoreFor = scoreFor;
    match.scoreAgainst = scoreAgainst;
    match.scorers = document.getElementById("r-scorers").value.trim();
    match.opponentScorers = document.getElementById("r-opp-scorers").value.trim();
    match.assists = document.getElementById("r-assists").value.trim();
    match.opponentAssists = document.getElementById("r-opp-assists").value.trim();
    await ensureSquad();
    ensureWorld();
    // Correction d'un score déjà intégré : ensureWorld a pu reconstruire
    // le monde avec le NOUVEAU score (détection d'écart dans app.js) et
    // mettre worldScore à jour. Dans ce cas, ajuster encore compterait
    // l'écart deux fois dans le classement. On n'ajuste que si le monde
    // porte encore l'ancien score.
    if (wasApplied && (oldResult.scoreFor !== scoreFor || oldResult.scoreAgainst !== scoreAgainst) &&
        (match.worldScoreFor !== scoreFor ||
         match.worldScoreAgainst !== scoreAgainst)) {
      adjustWorldUserResult(career, LEAGUES, oldResult, userResultOf(match));
      match.worldScoreFor = scoreFor;
      match.worldScoreAgainst = scoreAgainst;
    }
    const effectMessages = wasApplied ? [] : await applyMatchEffects(match);
    await persist();
    render();
    if (wasApplied) {
      closeSheet();
      showToast("Résultat corrigé ✓");
    } else {
      // Étape 9 : fin de match — c'est maintenant, et seulement
      // maintenant, que les autres scores finaux se dévoilent.
      await (await import("./screen-monde.js")).endMatchSheet(match, effectMessages);
    }
  });
  const unplay = document.getElementById("r-unplay");
  if (unplay) unplay.addEventListener("click", async () => {
    if (resultBusy) return;
    resultBusy = true;
    if (career.world && career.world.pendingReview) {
      resultBusy = false;
      showToast("🏁 Bilan de saison déjà préparé : les résultats de la saison sont figés");
      return;
    }
    if (match.worldApplied && match.worldSeason === career.season) {
      ensureWorld();
      adjustWorldUserResult(career, LEAGUES, {
        opponentClubId: match.worldOpponentClubId, venue: match.worldVenue,
        scoreFor: match.worldScoreFor, scoreAgainst: match.worldScoreAgainst,
        round: match.worldRound,
        isLeagueMatch: userResultOf(match).isLeagueMatch,
      }, null);
      match.worldApplied = false;
    }
    match.played = false; match.scoreFor = null; match.scoreAgainst = null;
    await persist(); closeSheet(); render(); showToast("Match remis en « à venir »");
  });
}

export function clubRowHtml(league, club) {
  const isMine = career && career.club.clubId === club.id;
  const action = isMine
    ? `<span class="badge badge-V" aria-label="Ton club">★</span>`
    : career
      ? `<button type="button" class="btn btn-ghost btn-small" data-add-match="${league.id}:${club.id}">➕ Match</button>`
      : `<button type="button" class="btn btn-ghost btn-small" data-pick-club="${league.id}:${club.id}">Choisir</button>`;
  const squadBtn = PLAYER_LEAGUE_IDS.includes(league.id)
    ? `<button type="button" class="btn btn-ghost btn-small" data-squad="${league.id}:${club.id}">👟 Effectif</button>`
    : "";
  return `<div class="club-row static">
    ${dataCrestHtml(club, 48)}
    <span class="club-info"><strong>${esc(club.nom)}</strong>
    <small>${esc(clubSubLabel(league, club))}</small>
    ${honoursHtml(league, club, 32)}</span>
    <span class="stars" title="Force estimée">${starsLabel(club.force)}</span>
    <span class="club-actions">${action}${squadBtn}</span>
  </div>`;
}

export function bindClubActions() {
  app.querySelectorAll("[data-add-match]").forEach((b) =>
    b.addEventListener("click", () => {
      const [leagueId, clubId] = b.dataset.addMatch.split(":");
      // Étape 9 : club promu/relégué — la ligue affichée n'est plus sa
      // ligue d'origine dans la base statique, findClub échouait en silence.
      const found = clubAnywhere(clubId) || findClub(leagueId, clubId);
      if (!found) { showToast("Club introuvable"); return; }
      const league = currentLeagueOfClub(clubId) || found.league;
      matchFormSheet(null, { opponent: found.club.nom, competition: league.nom,
        opponentLeagueId: league.id, opponentClubId: clubId });
    }));
  app.querySelectorAll("[data-squad]").forEach((b) =>
    b.addEventListener("click", () => {
      const [leagueId, clubId] = b.dataset.squad.split(":");
      location.hash = `#/effectif?${leagueId}:${clubId}`;
    }));
  app.querySelectorAll("[data-pick-club]").forEach((b) =>
    b.addEventListener("click", () => {
      const [leagueId, clubId] = b.dataset.pickClub.split(":");
      setPendingClub({ leagueId, clubId });
      location.hash = "#/nouvelle";
    }));
}

export let leaguesDebounce = null;
export function viewLeagues() {
  if (career) ensureWorld();
  const league = selectedLeagueId ? effectiveLeague(findLeague(selectedLeagueId)) : null;
  if (league && !leaguesQuery) {
    app.innerHTML = `
      <button class="btn btn-ghost btn-small" id="leagues-back" type="button">← Toutes les ligues</button>
      <h1>${compTitleHtml(league.id, league.nom + (league.division === 2 ? " · D2" : ""), 56)}</h1>
      <p class="lead">${esc(league.pays)}${league.division === 2 ? " · deuxième division" : ""} · ${league.clubs.length} clubs · noms tels qu'affichés dans eFootball.
      La force en étoiles est une estimation pour le futur moteur, pas une note officielle Konami.</p>
      <section class="card club-list">${league.clubs.map((c) => clubRowHtml(league, c)).join("")}</section>`;
    document.getElementById("leagues-back").addEventListener("click", () => { setSelectedLeagueId(null); render(); window.scrollTo(0, 0); });
    bindClubActions();
    return;
  }
  app.innerHTML = `
    <header class="screen-head"><p class="eyebrow">Compétitions</p>
    <h1>Ligues eFootball</h1>
    <p class="muted">${LEAGUES.length} ligues · ${totalClubs()} clubs, noms du jeu.</p></header>
    <details class="fold"><summary>Comment ça marche — Voir plus</summary><div class="fold-body">
    <p class="club-meta">${career ? "Compositions actuelles de ta carrière (montées/descentes comprises). " : ""}Manchester City devient « Manchester B », le Real Madrid « Madrid Chamartin B »… ${career ? "Appuie sur ➕ Match pour ajouter un club à ton calendrier." : "Appuie sur « Choisir » pour commencer ta carrière avec un club."}</p>
    <p class="club-meta">Logos des clubs et des compétitions : football-logos.cc / TheSportsDB · jeu fan gratuit et non commercial, non affilié à Konami, aux clubs ni aux fédérations.</p>
    </div></details>
    <div class="field">
      <label for="leagues-search">Rechercher un club</label>
      <input id="leagues-search" type="search" value="${esc(leaguesQuery)}" placeholder="Ex. Man Blue, Real Madrid, Miami, Flamengo…" autocomplete="off">
    </div>
    <div id="leagues-body"></div>`;
  const body = document.getElementById("leagues-body");
  // Mise à jour partielle : la frappe ne re-rend que les résultats,
  // le champ de recherche (et le clavier du téléphone) reste en place.
  const renderBody = () => {
    const results = leaguesQuery ? searchClubs(leaguesQuery, 30) : [];
    body.innerHTML = leaguesQuery
      ? (results.length
          ? `<section class="card club-list">${results.map(({ league: l, club }) => clubRowHtml(currentLeagueOfClub(club.id) || l, club)).join("")}</section>`
          : `<div class="card empty">Aucun club trouvé pour « ${esc(leaguesQuery)} ».</div>`)
      : [1, 2].map((div) => leaguesByDivision(div).length ? `
        <h2 class="division-title">${div === 1 ? "🏆 Premières divisions" : "🥈 Deuxièmes divisions"}</h2>
        ${leaguesByDivision(div).map((l) => `
        <button type="button" class="card league-card" data-league="${l.id}">
          ${compLogoHtml(l.id, l.nom, 52)}
          <strong>${esc(l.nom)}${div === 2 ? " · D2" : ""}</strong>
          <small>${esc(l.pays)} · ${l.clubs.length} clubs</small>
          <span class="league-top">${l.clubs.slice(0, 3).map((c) => esc(c.nom)).join(" · ")}…</span>
        </button>`).join("")}` : "").join("");
    body.querySelectorAll("[data-league]").forEach((b) =>
      b.addEventListener("click", () => { setSelectedLeagueId(b.dataset.league); setLeaguesQuery(""); render(); window.scrollTo(0, 0); }));
    bindClubActions();
  };
  renderBody();
  document.getElementById("leagues-search").addEventListener("input", (e) => {
    setLeaguesQuery(e.target.value);
    clearTimeout(leaguesDebounce);
    leaguesDebounce = setTimeout(renderBody, 120);
  });
}

/* ---------- Joueurs (étape 6, Europe) ---------- */
