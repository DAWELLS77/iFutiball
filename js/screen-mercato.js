// iFutiball — module d'écran chargé à la demande (v17 découpage).
import { clubBudgetEUR, playerValueEUR, askingPriceEUR, collectionFeeEUR, affordableStaffTargets, isStar, windowId, evaluateOffer, analyzeSquad, directionPriority, applyEventChoice, MAX_NEGOTIATION_ROUNDS, playerMatchesCoachProfile, styleRecruitmentBonus, mortPool, gpCostForCollection, addTarget, app, career, closeSheet, clubAnywhere, confirmSheet, crestHtml, currentLeagueOfClub, currentWindow, currentWindowId, dataCrestHtml, ensureBudget, ensurePlayers, ensurePortraitAtlas, ensureSquad, ensureWindowContent, esc, evaluateMissions, expirePromises, findClub, formatEUR, inMySquad, isTarget, myClubInfo, openSheet, persist, playedThisSeason, playersModule, render, roleBadgesHtml, seasonLabel, sheet, sheetBody, showToast, signPlayer, snapshotOf, suggestedShirt, viewNeedCareer } from "./app.js";
import { bindPlayersRetry, playerAvatarHtml, playerMetaText, playerSheet, playersLoadingHtml, positionChipsHtml } from "./screen-players.js";
import { mountVolunteerPicker, openVolunteerRenewalSheet } from "./screen-volontaires.js";
import { volunteerRenewalDue, volunteerRoleLabel } from "./volontaires.js";
import { bindMercatoReelButtons, mercatoReelStatusHtml } from "./screen-mercato-reel.js";

export const mercatoFilter = { q: "", pos: "" };
// État propre à l'ouverture : quitter le mercato efface la recherche,
// elle ne fausse plus la visite suivante (test du 2026-12-22).
if (typeof window !== "undefined" && !window.__mercatoFilterReset) {
  window.__mercatoFilterReset = true;
  window.addEventListener("hashchange", () => {
    if (!location.hash.startsWith("#/mercato")) {
      mercatoFilter.q = ""; mercatoFilter.pos = "";
    }
  });
}

export function recordEntry(record) {
  // Retrouve club/ligue d'origine d'un snapshot (cible, effectif).
  const found = record.clubId
    ? (clubAnywhere(record.clubId) || findClub(record.leagueId, record.clubId)) : null;
  if (found) return { player: record, club: found.club,
    league: currentLeagueOfClub(record.clubId) || found.league };
  const mine = myClubInfo();
  return { player: record, club: mine.club, league: mine.league };
}

export function mercatoRowHtml(mod, record, actionsHtml) {
  const { club, league } = recordEntry(record);
  const value = record.source === "collection"
    ? playerValueEUR(record, myClubInfo().club, myClubInfo().league)
    : playerValueEUR(record, club, league);
  const asking = record.source === "collection"
    ? collectionFeeEUR(record, myClubInfo().club, myClubInfo().league)
    : askingPriceEUR(record, club, league);
  return `<article class="card card--compact list-row">
    ${playerAvatarHtml(record, club, record.leagueId, 56)}
    <span class="club-info">
      <strong>${record.shirt ? `<span class="shirt-no">${record.shirt}</span> ` : ""}${esc(record.name)}</strong>
      <span class="badge-row">
        <span class="chip chip--muted">${record.source === "collection" ? "🃏 Ta collection" : esc(club.nom)}</span>
        ${record.age ? `<span class="chip">${record.age} ans</span>` : ""}
        ${positionChipsHtml(mod, record)}
      </span>
      <small class="club-meta">${record.source === "collection" ? "" : `${esc(league.nom)} · `}Valeur ${esc(formatEUR(value))}</small>
      <span class="badge-row">
        <span class="chip chip--muted">${record.source === "collection" ? "Signature collection (20 %)" : "Demandé"}</span>
        <strong class="hero-num">${esc(formatEUR(asking))}</strong>
      </span>
    </span>
    <span class="club-actions">${actionsHtml}</span>
  </article>`;
}

export async function viewMercato() {
  if (!career) { viewNeedCareer("🔁 Mercato", "Le mercato en euros, les fenêtres de transfert, le staff et les scénarios propriétaire/fans t'attendent dans ta carrière."); return; }
  ensureBudget();
  if (!playersModule) {
    app.innerHTML = playersLoadingHtml("🔁 Mercato");
    bindPlayersRetry();
    ensurePlayers().then(() => { if (location.hash.startsWith("#/mercato")) render(); });
    return;
  }
  const mod = playersModule;
  // v42 : cibles anciennes rafraîchies depuis la base (un snapshot
  // pris avant une correction d'âge affichait Mbappé 28 ans dans
  // Mes cibles contre 27 sur le marché, valeur incohérente).
  if (mod.playerByKey) {
    let refreshed = false;
    for (const t of career.mercato.targets) {
      if (t.source !== "base") continue;
      const fresh = mod.playerByKey(t.key);
      if (!fresh) continue;
      for (const field of ["name", "pos", "alt", "age", "shirt", "nat", "portrait"]) {
        if (JSON.stringify(t[field]) !== JSON.stringify(fresh.player[field])) {
          t[field] = Array.isArray(fresh.player[field])
            ? [...fresh.player[field]] : fresh.player[field];
          refreshed = true;
        }
      }
    }
    if (refreshed) await persist();
  }
  await ensureSquad();
  await expirePromises();
  await ensureWindowContent();
  if (location.hash && !location.hash.startsWith("#/mercato")) return;
  const m = career.mercato;
  const win = currentWindow();
  const { club: myClub, league: myLeague } = myClubInfo();
  const needs = analyzeSquad(career.squad, mod.POSITIONS);
  const dirPos = directionPriority(evaluateMissions(career));
  // Cibles suggérées par le staff : poste à renforcer, abordables.
  // « Abordables » = prix demandé dans le budget, liste dédupliquée
  // et stable d'un rendu à l'autre.
  const staffEntries = [];
  for (const need of needs.slice(0, 2)) {
    staffEntries.push(...mod.searchPlayers({ position: need.pos, limit: 400 }).entries);
  }
  const suggested = affordableStaffTargets(staffEntries, {
    budgetEUR: m.budgetEUR, myClubId: myClub.id,
    inSquadKeys: new Set(career.squad.map((pl) => pl.key)),
    unavailableKeys: m.unavailableKeys, limit: 6,
  });
  // Portraits patchés en place à l'arrivée des atlas, sans re-rendu
  // complet du mercato (correctif clignotement, Dawells 2026-12-22).
  // v37 : portraits chargés quand ils approchent de l'écran (observateur app.js).
  const pendingEvents = m.events.filter((e) => e.status === "pending");
  // Joueurs volontaires : groupe construit à la création, refus
  // définitifs, négociation après la première saison pour rester.
  const volunteerMode = career.teamConstruction &&
    career.teamConstruction.mode === "volontaires";
  const squadVolunteers = career.squad.filter((pl) =>
    pl.source === "volontaire" && pl.volunteer);
  const renewalDue = squadVolunteers.filter((pl) =>
    volunteerRenewalDue(pl, career.season));
  const canComplementVolunteers = volunteerMode && career.season === 1 &&
    squadVolunteers.length < 23;
  const pendingOffers = m.offers.filter((o) => o.status === "pending");
  const vrai23Count = (career.vestiaire.vrai23 || []).length;
  const fansPct = Math.max(0, Math.min(100, Math.round(m.fans || 0)));
  const winLeft = (String(win.detail || "").match(/dans (\d+) match/) || [])[1];
  const winCountdown = win.phase === "fin" ? "Se ferme à la clôture de saison"
    : winLeft ? `${win.open ? "Se referme" : "S'ouvre"} dans ${winLeft} match${Number(winLeft) > 1 ? "s" : ""}`
    : esc(win.detail);
  app.innerHTML = `
    <header class="screen-head">
      <h1>🔁 Mercato</h1>
      <span class="chip chip--muted">Saison ${esc(seasonLabel(career))} · ${playedThisSeason()}/20 matchs</span>
    </header>

    <section class="card hero-card">
      <div class="club-head">
        ${crestHtml({ ...career.club, seed: career.club.clubId || career.club.name, logoId: career.club.clubId }, 56)}
        <div>
          <strong>${esc(career.club.name)}</strong>
          <div class="club-meta">Budget mercato</div>
          <div class="hero-num">${esc(formatEUR(m.budgetEUR))}</div>
        </div>
      </div>
      <div class="badge-row">
        <span class="chip ${win.open ? "chip--blue" : "chip--muted"}">${win.open ? "🟢" : "🔒"} ${esc(win.label)}</span>
        <span class="chip chip--gold">⏳ ${esc(winCountdown)}</span>
      </div>
      <div class="stat-grid">
        <div class="stat-tile"><strong>${career.squad.length}</strong><small>Effectif</small></div>
        <div class="stat-tile"><strong>${vrai23Count}/23</strong><small>Vrai 23${vrai23Count === 23 ? " ✓" : ""}</small></div>
        <div class="stat-tile"><strong>${esc(formatEUR(clubBudgetEUR(myClub, myLeague)))}</strong><small>Budget de référence</small></div>
        ${career.contract ? `<div class="stat-tile"><strong>${esc(formatEUR(career.contract.budgetGarantiEUR))}</strong><small>Garanti au contrat</small></div>` : ""}
      </div>
      <p style="margin:10px 0 4px">📣 Fans : <strong>${fansPct} %</strong></p>
      <div class="gauge"><div class="gauge-fill" style="width:${fansPct}%"></div></div>
      ${m.ownerTargetPos !== null || m.fanPromisePos !== null ? `<div class="badge-row">
        ${m.ownerTargetPos !== null ? `<span class="chip chip--gold">👔 Propriétaire : un ${esc(mod.POSITIONS[m.ownerTargetPos].label.toLowerCase())}</span>` : ""}
        ${m.fanPromisePos !== null ? `<span class="chip chip--blue">📣 Promesse fans : un ${esc(mod.POSITIONS[m.fanPromisePos].label.toLowerCase())}</span>` : ""}
      </div>` : ""}
      <details class="fold"><summary>Voir plus</summary>
        <p class="club-meta">${esc(win.detail)}${vrai23Count === 23 ? " Vrai 23 validé dans le Vestiaire." : ""}</p>
      </details>
      ${win.phase === "fin" ? `<div class="match-actions">
        <a class="btn btn-primary btn-small" href="#/bilan-saison">🏁 Bilan de saison : champions, montées/descentes, coupes</a></div>` : ""}
    </section>

    <section class="card card--compact">
      <strong>🌍 Mercato réel</strong>
      ${mercatoReelStatusHtml()}
      <button class="btn btn-primary btn-small" type="button" data-mercato-reel>
        ⬇️ Télécharger la mise à jour mercato réel</button>
    </section>

    ${pendingEvents.length ? `<h2 class="section-title">🎭 Scénarios</h2>
    ${pendingEvents.map((ev) => `<section class="card card--compact event-card">
      <strong>${esc(ev.title)}</strong>
      <p class="lead" style="margin:8px 0">${esc(ev.text)}</p>
      <div class="match-actions" style="flex-direction:column;align-items:stretch">
        ${ev.choices.map((c) => `<button class="btn btn-ghost btn-small" type="button"
          data-event="${esc(ev.id)}" data-choice="${esc(c.id)}">${esc(c.label)}</button>`).join("")}
      </div>
    </section>`).join("")}` : ""}

    <div id="offres"></div>
    ${pendingOffers.length ? `<h2 class="section-title">📨 Offres reçues (${pendingOffers.length})</h2>
      ${pendingOffers.map((o) => {
        const player = career.squad.find((p) => p.key === o.playerKey);
        return `<article class="card card--compact list-row">
          ${player ? playerAvatarHtml(player, myClub, player.leagueId, 52) : ""}
          <span class="club-info"><strong>${esc(o.playerName)}</strong>
            <span class="badge-row">
              <span class="chip chip--muted">${esc(o.buyerClubName)}</span>
              <span class="chip chip--gold">${esc(formatEUR(o.feeEUR))}</span>
              ${m.protectedPlayerKey === o.playerKey ? `<span class="chip">👔 Vente interdite</span>` : ""}
            </span></span>
          <span class="club-actions">
            ${win.open ? `<button class="btn btn-primary btn-small" type="button" data-offer-accept="${esc(o.id)}">Vendre</button>
            <button class="btn btn-ghost btn-small" type="button" data-offer-refuse="${esc(o.id)}">Refuser</button>`
            : `<span class="chip chip--muted">🔒 Fenêtre fermée</span>`}
          </span>
        </article>`;
      }).join("")}` : ""}

    ${volunteerMode ? `<h2 class="section-title">🙋 Joueurs volontaires</h2>
    <section class="card card--compact">
      <div class="stat-grid">
        <div class="stat-tile"><strong>${squadVolunteers.length}/23</strong><small>Volontaires</small></div>
        <div class="stat-tile"><strong>${career.teamConstruction.refused.length}</strong><small>Refus définitifs</small></div>
      </div>
      <div class="badge-row"><span class="chip chip--blue">${career.scenarioId === "mort" ? "💀 Parcours de la mort" : "Route périlleuse"}</span>
      <span class="chip chip--muted">Sans prix de transfert</span></div>
      <details class="fold"><summary>Voir plus</summary>
        <p class="club-meta">Équipe construite avec des joueurs de 2nd classe volontaires, sans prix de transfert.
        ${career.teamConstruction.refused.length ? `${career.teamConstruction.refused.length} joueur(s) ont refusé définitivement en volontaire : ils ne sont accessibles que sur le marché des transferts ci-dessous.` : ""}</p>
      </details>
      ${renewalDue.length ? `<h3 class="section-title">📝 À prolonger (${renewalDue.length})</h3>
      <details class="fold"><summary>Voir plus</summary>
        <p class="club-meta">Ils ont donné leur première saison dans l'esprit volontaire. Négocie maintenant pour les garder :
        acceptation, contre-proposition, ou départ libre sans indemnité.</p>
      </details>
      ${renewalDue.map((pl) => `
        <article class="card card--compact list-row">
          ${playerAvatarHtml(pl, myClub, pl.leagueId, 46)}
          <span class="club-info"><strong>${esc(pl.name)}</strong>
            <span class="badge-row">
              <span class="chip">${esc(mod.POSITIONS[pl.pos].code)}</span>
              ${pl.age ? `<span class="chip chip--muted">${pl.age} ans</span>` : ""}
              <span class="chip chip--muted">Moral ${Math.round(pl.morale ?? 55)} %</span>
              <span class="chip chip--gold">${esc(formatEUR(pl.volunteer.contract?.salaryEUR || 0))}/an</span>
            </span>
            <small class="club-meta">Venu de ${esc(pl.volunteer.fromClubName || "")} · ${esc(volunteerRoleLabel(pl.volunteer.contract?.role))}</small></span>
          <span class="club-actions"><button class="btn btn-primary btn-small" type="button" data-vol-renew="${esc(pl.key)}">📝 Négocier pour rester</button></span>
        </article>`).join("")}` : ""}
      ${canComplementVolunteers ? `<div id="vol-career-picker"></div>`
        : squadVolunteers.length >= 23 ? `<p class="club-meta">Groupe complet : 23 volontaires. Après la première saison, chacun négociera pour rester.</p>`
        : `<p class="club-meta">La construction volontaire se fait à la création et peut se compléter pendant la première saison. Ensuite, recrutement normal au mercato.</p>`}
    </section>` : ""}

    ${career.scenarioId === "mort" ? `<h2 class="section-title">💀 Reconstruction du club détruit</h2>
    <section class="card card--compact">
      <div class="stat-grid">
        <div class="stat-tile"><strong>${esc(formatEUR(m.budgetEUR))}</strong><small>Budget</small></div>
        <div class="stat-tile"><strong>${Number(m.gpBalance || 0).toLocaleString("fr-FR")} GP</strong><small>Collection</small></div>
        <div class="stat-tile"><strong>${esc(formatEUR(m.gateTotalEUR || 0))}</strong><small>Billetterie cumulée</small></div>
        <div class="stat-tile"><strong>${career.squad.length}/23</strong><small>Effectif minimum</small></div>
      </div>
      <details class="fold"><summary>Voir plus</summary>
        <p class="club-meta">Budget <strong>0 €</strong> au départ, tous les joueurs sont partis.
        Reconstruis avec des <strong>volontaires</strong> et des <strong>vétérans</strong> en salaire gratuit et promesses,
        les <strong>jeunes du centre de formation</strong>, des joueurs de <strong>seconde zone</strong>,
        des <strong>anciens prêtés pour 10 matchs</strong> et ta <strong>collection en GP</strong>.
        Les fans aident à payer par leur présence au stade : la billetterie rentre à chaque match à domicile,
        plus si les résultats montent.</p>
      </details>
      <div class="match-actions">
        <button class="btn btn-primary btn-small" id="mort-fill" type="button">✨ Recruter un groupe de volontaires jusqu'à 23</button>
      </div>
      <h3 class="section-title">🙋 Volontaires, vétérans, centre de formation, seconde zone</h3>
      <div id="mort-pool"></div>
      <h3 class="section-title">↩️ Anciens du club, prêtés 10 matchs</h3>
      <div id="mort-loans"></div>
    </section>` : ""}

    <h2 class="section-title">🧑‍🏫 Priorités du staff</h2>
    <section class="card card--compact">
      ${dirPos !== null || needs.length ? `<div class="badge-row">
        ${dirPos !== null ? `<span class="chip chip--blue">🎯 Direction : ${esc(mod.POSITIONS[dirPos].code)} — ${esc(mod.POSITIONS[dirPos].label)}</span>` : ""}
        ${needs.map((n) => `<span class="chip chip--gold">${"⭐".repeat(n.urgency)} ${esc(mod.POSITIONS[n.pos].code)} — ${esc(mod.POSITIONS[n.pos].label)}</span>`).join("")}
      </div>` : `<div class="empty-state">✅ Le staff est satisfait : aucun trou évident dans l'effectif.</div>`}
      ${dirPos !== null || needs.length ? `<details class="fold"><summary>Voir plus</summary>
        ${dirPos !== null ? `<p class="club-meta">🎯 Priorité de la direction (missions en retard) :
          recruter un ${esc(mod.POSITIONS[dirPos].label.toLowerCase())} (${esc(mod.POSITIONS[dirPos].code)}).</p>` : ""}
        ${needs.map((n) => `<p class="club-meta">${"⭐".repeat(n.urgency)}
          <strong>${esc(mod.POSITIONS[n.pos].code)} — ${esc(mod.POSITIONS[n.pos].label)}</strong> : ${esc(n.reason)}</p>`).join("")}
      </details>` : ""}
    </section>
    ${suggested.length ? `<h3 class="section-title">🎯 Cibles suggérées par le staff</h3>
      ${suggested.map((e) => mercatoRowHtml(mod, snapshotOf(e), `
        <button class="btn btn-ghost btn-small" type="button" data-target="${esc(e.player.key)}">${isTarget(e.player.key) ? "🎯 Cible ✓" : "🎯 Cibler"}</button>
        ${win.open ? `<button class="btn btn-primary btn-small" type="button" data-negotiate="${esc(e.player.key)}">Négocier</button>` : ""}`)).join("")}` : ""}

    <h2 class="section-title" id="cibles">🎯 Mes cibles (${m.targets.length})</h2>
    ${m.targets.length ? `
      ${m.targets.slice(0, 60).map((t) => mercatoRowHtml(mod, t, `
        ${(win.open || (t.source === "collection" && career.squad.length < 23)) ? (t.source === "collection"
          ? `<button class="btn btn-primary btn-small" type="button" data-sign-collection="${esc(t.key)}">${career.scenarioId === "mort" ? "Signer en GP" : "Signer"}</button>`
          : `<button class="btn btn-primary btn-small" type="button" data-negotiate="${esc(t.key)}">Négocier</button>`)
          : `<span class="chip chip--muted">🔒 Fenêtre fermée</span>`}
        <button class="btn btn-ghost btn-small" type="button" data-untarget="${esc(t.key)}">Retirer</button>`)).join("")}
      ${m.targets.length > 60 ? `<p class="club-meta">… et ${m.targets.length - 60} cibles plus anciennes (conservées dans ta sauvegarde).</p>` : ""}`
    : `<section class="card empty-state">Aucune cible préparée. Cherche un joueur ci-dessous${win.open ? "" : " — même fenêtre fermée, tu peux préparer tes cibles"}.</section>`}

    <h2 class="section-title">🃏 Ma collection</h2>
    <section class="card card--compact">
      <div class="badge-row">
        <span class="chip chip--gold">${career.scenarioId === "mort"
          ? `${Number(m.gpBalance || 0).toLocaleString("fr-FR")} GP`
          : "Signature : 20 % de sa valeur"}</span>
        ${career.squad.length < 23 && career.scenarioId !== "mort" ? `<span class="chip chip--blue">Signable fenêtre fermée (&lt; 23 joueurs)</span>` : ""}
      </div>
      <details class="fold"><summary>Voir plus</summary>
        <p class="club-meta">Ajoute un joueur de tes cartes eFootball : tu le possèdes déjà,
        ${career.scenarioId === "mort"
          ? `dans le parcours de la mort, ses joueurs de base s'achètent en <strong>GP</strong> (solde : ${Number(m.gpBalance || 0).toLocaleString("fr-FR")} GP), même fenêtre fermée, pour reconstruire.`
          : career.squad.length < 23
            ? "sa signature ne coûte que 20 % de sa valeur, et tant que ton effectif n'a pas 23 joueurs tu peux signer ta collection même fenêtre fermée pour construire ton vrai 23."
            : "sa signature ne coûte que 20 % de sa valeur pendant une fenêtre ouverte."}</p>
      </details>
      <button class="btn btn-ghost" id="add-collection" type="button">➕ Ajouter un joueur de ma collection</button>
    </section>

    <h2 class="section-title" id="marche">🔎 Marché des transferts</h2>
    <div class="field">
      <label for="mercato-q">Rechercher un joueur à recruter</label>
      <input id="mercato-q" type="search" value="${esc(mercatoFilter.q)}" placeholder="Ex. Mbappé, Haaland…" autocomplete="off">
    </div>
    <div class="field"><label for="mercato-pos">Poste</label>
      <select id="mercato-pos">
        <option value="">Tous les postes</option>
        ${mod.POSITIONS.map((p, i) => `<option value="${i}"${String(i) === mercatoFilter.pos ? " selected" : ""}>${esc(p.code)} — ${esc(p.label)}</option>`).join("")}
      </select></div>
    <div id="mercato-results"></div>

    <h2 class="section-title" id="historique">🧾 Historique des transferts</h2>
    ${m.transfers.length ? `
      ${m.transfers.slice(0, 10).map((t) => `<article class="card card--compact list-row">
        <span class="club-info"><strong>${t.type === "vente" ? "↗️" : "↙️"} ${esc(t.playerName)}</strong>
        <small class="club-meta">${esc(t.fromClub)} → ${esc(t.toClub)} · saison ${esc(seasonLabel({ ...career, season: t.season }))} · fenêtre ${t.window === "mi" ? "mi-saison" : "fin de saison"}</small></span>
        <span class="chip chip--gold">${esc(formatEUR(t.feeEUR))}</span>
      </article>`).join("")}
      ${m.transfers.length > 10 ? `<details class="fold"><summary>Les ${Math.min(m.transfers.length, 60) - 10} transferts précédents — Voir plus</summary><div class="fold-body">${m.transfers.slice(10, 60).map((t) => `<article class="card card--compact list-row"><span class="club-info"><strong>${t.type === "vente" ? "↗️" : "↙️"} ${esc(t.playerName)}</strong><small class="club-meta">${esc(t.fromClub)} → ${esc(t.toClub)} · saison ${esc(seasonLabel({ ...career, season: t.season }))}</small></span><span class="chip chip--gold">${esc(formatEUR(t.feeEUR))}</span></article>`).join("")}</div></details>` : ""}
      ${m.transfers.length > 60 ? `<p class="club-meta">… et ${m.transfers.length - 60} transferts plus anciens (conservés dans ta sauvegarde).</p>` : ""}`
    : `<section class="card empty-state">Aucun transfert pour l'instant. Le premier s'écrira pendant une fenêtre ouverte.</section>`}
    <details class="fold"><summary>Voir plus</summary>
      <p class="club-meta">Prix et budgets : estimations maison en euros selon la force du club, la division,
      l'âge, le poste et le dossard du joueur. Aucune note de jeu utilisée.</p>
    </details>`;

  // Recherche marché
  const resultsEl = document.getElementById("mercato-results");
  const renderMarket = () => {
    const { total, entries } = mod.searchPlayers({
      query: mercatoFilter.q,
      position: mercatoFilter.pos === "" ? null : Number(mercatoFilter.pos),
      limit: 30,
    });
    // Un joueur vendu cette saison n'est pas rachetable tout de suite,
    // même via la recherche (avant, seul le staff le filtrait).
    const visible = entries.filter((e) => e.club.id !== myClub.id &&
      !inMySquad(e.player.key) && !m.unavailableKeys.includes(e.player.key));
    resultsEl.innerHTML = visible.length
      ? `<div class="badge-row"><span class="chip chip--muted">${total.toLocaleString("fr-FR")} joueurs sur le marché</span>
         <span class="chip chip--blue">${visible.length} affichés</span></div>
         ${visible.map((e) => mercatoRowHtml(mod, snapshotOf(e), `
           <button class="btn btn-ghost btn-small" type="button" data-target="${esc(e.player.key)}">${isTarget(e.player.key) ? "🎯 Cible ✓" : "🎯 Cibler"}</button>
           ${win.open ? `<button class="btn btn-primary btn-small" type="button" data-negotiate="${esc(e.player.key)}">Négocier</button>` : ""}`)).join("")}`
      : `<section class="card empty-state">Aucun joueur trouvé. Essaie un nom ou un poste.</section>`;
    bindMercatoActions(mod, visible.map((e) => snapshotOf(e)));
  };
  renderMarket();
  let mercatoDebounce = null;
  const mercatoQ = document.getElementById("mercato-q");
  const onMercatoSearch = () => {
    mercatoFilter.q = mercatoQ.value;
    clearTimeout(mercatoDebounce);
    mercatoDebounce = setTimeout(renderMarket, 220);
  };
  // Frappe, collage (le champ collé ne filtrait pas au test) et
  // effacement du champ de recherche : tous les chemins filtrent.
  mercatoQ.addEventListener("input", onMercatoSearch);
  mercatoQ.addEventListener("paste", () => setTimeout(onMercatoSearch, 0));
  mercatoQ.addEventListener("change", onMercatoSearch);
  mercatoQ.addEventListener("search", onMercatoSearch);
  document.getElementById("mercato-pos").addEventListener("change", (e) => {
    mercatoFilter.pos = e.target.value; renderMarket();
  });
  bindMercatoActions(mod, [...m.targets, ...suggested.map((e) => snapshotOf(e))]);
  // Joueurs volontaires dans le mercato : compléter le groupe en
  // première saison, et négocier les prolongations après la
  // première saison. Aucun prix de transfert à l'arrivée.
  if (volunteerMode) {
    const syncVolunteerState = (state) => {
      career.teamConstruction.askedKeys = [...new Set(state.askedKeys)];
      career.teamConstruction.refused = state.refused;
      career.teamConstruction.acceptedKeys = [...new Set([
        ...career.teamConstruction.acceptedKeys,
        ...career.squad.filter((pl) => pl.source === "volontaire")
          .map((pl) => pl.key)])];
    };
    const pickerEl = document.getElementById("vol-career-picker");
    if (pickerEl && canComplementVolunteers) {
      mountVolunteerPicker(pickerEl, {
        scenarioId: career.scenarioId,
        state: {
          accepted: [...squadVolunteers],
          removedAccepted: [],
          askedKeys: [...career.teamConstruction.askedKeys],
          refused: [...career.teamConstruction.refused],
        },
        joinedSeason: career.season,
        canRemoveAccepted: false,
        existingSquadKeys: new Set(career.squad.map((pl) => pl.key)),
        getTarget: () => ({ club: myClub, league: myLeague }),
        onAccepted: async (record, state) => {
          if (!inMySquad(record.key)) {
            if (record.shirt && career.squad.some((pl) => pl.shirt === record.shirt)) {
              record.shirt = suggestedShirt(record,
                new Set(career.squad.map((pl) => pl.shirt).filter(Boolean)));
            }
            career.squad.push(record);
          }
          syncVolunteerState(state);
          await persist();
        },
        onRefused: async (_entry, _verdict, state) => {
          syncVolunteerState(state);
          await persist();
        },
        onChange: (state) => { syncVolunteerState(state); persist(); },
      });
    }
    app.querySelectorAll("[data-vol-renew]").forEach((b) =>
      b.addEventListener("click", () => {
        const player = career.squad.find((pl) => pl.key === b.dataset.volRenew);
        if (!player) return;
        openVolunteerRenewalSheet(player, {
          scenarioId: career.scenarioId,
          club: myClub,
          league: myLeague,
          budgetEUR: m.budgetEUR || 0,
          confidence: evaluateMissions(career).confidence,
          fans: m.fans,
          onAccept: async (contract) => {
            if (contract.salaryEUR > (m.budgetEUR || 0)) {
              showToast(`Pas assez d'euros pour ce contrat : il faut ${formatEUR(contract.salaryEUR)}, ton budget est de ${formatEUR(m.budgetEUR || 0)}`);
              return;
            }
            m.budgetEUR = (m.budgetEUR || 0) - contract.salaryEUR;
            player.volunteer.contract = contract;
            player.volunteer.salaryEUR = contract.salaryEUR;
            player.volunteer.rolePromise = contract.role;
            player.volunteer.renewalStatus = "a-negocier"; // prochain cycle à la fin du contrat
            player.volunteer.renewedSeason = career.season;
            player.volunteer.renewalDueSeason = career.season + contract.years;
            player.salaryFree = false;
            player.morale = Math.min(95, (player.morale || 55) + 10);
            await persist();
            showToast(`✅ ${player.name} prolonge : ${formatEUR(contract.salaryEUR)}/an, première année débitée du budget`);
            render();
          },
          onDepart: async (reason) => {
            career.squad = career.squad.filter((pl) => pl.key !== player.key);
            career.vestiaire.vrai23 = (career.vestiaire.vrai23 || [])
              .filter((key) => key !== player.key);
            career.teamConstruction.departedVolunteers = [
              ...(career.teamConstruction.departedVolunteers || []),
              { key: player.key, name: player.name,
                season: career.season, reason }];
            await persist();
            showToast(`🚪 ${player.name} part libre, sans indemnité. Il redevient un joueur du marché.`);
            render();
          },
        });
      }));
  }
  document.getElementById("add-collection").addEventListener("click", () => collectionFormSheet(mod));
  // Étape 10 : reconstruction parcours de la mort.
  const mortPoolEl = document.getElementById("mort-pool");
  if (mortPoolEl) {
    const pool = mortPool(`${career.id}-mort-${career.season}`,
      (career.mort && career.mort.departed) || []);
    const available = pool.filter((r) => !inMySquad(r.key));
    const signMort = async (record) => {
      if (inMySquad(record.key)) return; // double tap : pas de doublon
      const costGP = record.coutGP || 0;
      if (costGP > (m.gpBalance || 0)) {
        showToast(`Pas assez de GP : il faut ${costGP.toLocaleString("fr-FR")} GP`);
        return;
      }
      m.gpBalance = (m.gpBalance || 0) - costGP;
      career.squad.push({ ...record, transferListed: false, morale: 62,
        salaryFree: true, shirtPreferred: null,
        shirt: record.shirt && !career.squad.some((pl) => pl.shirt === record.shirt)
          ? record.shirt
          : suggestedShirt(record,
              new Set(career.squad.map((pl) => pl.shirt).filter(Boolean))) });
      if (career.mort) {
        career.mort.promises.push({ playerName: record.name,
          promesse: record.promesse || "Salaire gratuit et promesse de prime si les résultats montent",
          season: career.season });
      }
      await persist();
      showToast(`💀 ${record.name} rejoint la reconstruction (${record.source})`);
      render();
    };
    mortPoolEl.innerHTML = available.length ? `
      ${available.slice(0, 30).map((r) => `<article class="card card--compact list-row">
        <span class="club-info"><strong>${esc(r.name)}</strong>
        <span class="badge-row">
          <span class="chip">${esc(mod.POSITIONS[r.pos].code)}</span>
          ${r.age ? `<span class="chip chip--muted">${r.age} ans</span>` : ""}
          <span class="chip chip--muted">${esc(r.source)}</span>
          <span class="chip chip--gold">${r.coutGP ? `${Number(r.coutGP).toLocaleString("fr-FR")} GP` : "Gratuit + promesse"}</span>
        </span></span>
        <span class="club-actions"><button class="btn btn-primary btn-small" type="button" data-mort-sign="${esc(r.key)}">Signer</button></span>
      </article>`).join("")}`
      : `<div class="empty-state">Plus de volontaires disponibles pour l'instant.</div>`;
    mortPoolEl.querySelectorAll("[data-mort-sign]").forEach((b) =>
      b.addEventListener("click", () => {
        const record = available.find((r) => r.key === b.dataset.mortSign);
        if (record) signMort(record);
      }));
    const loansEl = document.getElementById("mort-loans");
    const departed = ((career.mort && career.mort.departed) || [])
      .filter((pl) => !inMySquad(pl.key));
    loansEl.innerHTML = departed.length ? `
      ${departed.slice(0, 15).map((pl) => `<article class="card card--compact list-row">
        <span class="club-info"><strong>${esc(pl.name)}</strong>
        <span class="badge-row">
          <span class="chip">${esc(mod.POSITIONS[pl.pos].code)}</span>
          ${pl.age ? `<span class="chip chip--muted">${pl.age} ans</span>` : ""}
          <span class="chip chip--blue">↩️ Prêt 10 matchs</span>
        </span></span>
        <span class="club-actions"><button class="btn btn-ghost btn-small" type="button" data-mort-loan="${esc(pl.key)}">Prêter 10 matchs</button></span>
      </article>`).join("")}`
      : `<div class="empty-state">Aucun ancien disponible en prêt.</div>`;
    loansEl.querySelectorAll("[data-mort-loan]").forEach((b) =>
      b.addEventListener("click", async () => {
        const pl = departed.find((x) => x.key === b.dataset.mortLoan);
        if (!pl || inMySquad(pl.key)) return; // double tap
        career.squad.push({ ...pl, source: "pret-ancien", transferListed: false,
          loanMatchesLeft: 10, morale: 60,
          shirt: pl.shirt && !career.squad.some((x) => x.shirt === pl.shirt)
            ? pl.shirt
            : suggestedShirt(pl,
                new Set(career.squad.map((x) => x.shirt).filter(Boolean))) });
        if (career.mort) career.mort.loansUsed += 1;
        await persist();
        showToast(`↩️ ${pl.name} revient en prêt pour 10 matchs`);
        render();
      }));
    document.getElementById("mort-fill").addEventListener("click", async () => {
      let added = 0;
      for (const record of available) {
        if (career.squad.length >= 23) break;
        if (inMySquad(record.key)) continue; // double tap du bouton

        const costGP = record.coutGP || 0;
        if (costGP > (m.gpBalance || 0)) continue;
        m.gpBalance = (m.gpBalance || 0) - costGP;
        career.squad.push({ ...record, transferListed: false, morale: 62,
          salaryFree: true, shirtPreferred: null });
        added++;
      }
      await persist();
      showToast(added
        ? `💀 ${added} volontaires signés. Effectif : ${career.squad.length}. Direction le Vestiaire pour le vrai 23.`
        : "Aucun volontaire ajouté : effectif déjà à 23 ou GP insuffisants.");
      render();
    });
  }


  app.querySelectorAll("[data-event]").forEach((b) =>
    b.addEventListener("click", async () => {
      const ev = m.events.find((e) => e.id === b.dataset.event);
      if (!ev || ev.status !== "pending") return;
      const summary = applyEventChoice(m, ev, b.dataset.choice, career);
      await persist();
      showToast(summary || "Décision enregistrée");
      render();
    }));
  app.querySelectorAll("[data-offer-accept]").forEach((b) =>
    b.addEventListener("click", async () => {
      const offer = m.offers.find((o) => o.id === b.dataset.offerAccept);
      if (!offer || offer.status !== "pending") return;
      if (!currentWindow().open) {
        showToast("🔒 Fenêtre fermée : vente impossible pour l'instant");
        return;
      }
      if (m.protectedPlayerKey === offer.playerKey) {
        showToast("👔 Le propriétaire interdit cette vente !");
        return;
      }
      const player = career.squad.find((p) => p.key === offer.playerKey);
      if (!player) { offer.status = "refused"; await persist(); render(); return; }
      const wasStar = isStar(player, myClub);
      m.budgetEUR += offer.feeEUR;
      career.squad = career.squad.filter((p) => p.key !== player.key);
      // Le vendu sort aussi du vrai 23 (avant, le compteur restait
      // à 23/23 avec un joueur parti).
      if (career.vestiaire) {
        career.vestiaire.vrai23 = (career.vestiaire.vrai23 || [])
          .filter((key) => key !== player.key);
      }
      if (!m.unavailableKeys.includes(player.key)) {
        m.unavailableKeys.push(player.key);
      }
      m.transfers.unshift({
        id: `tr-${Date.now()}`, season: career.season, window: win.phase,
        type: "vente", playerName: player.name, fromClub: career.club.name,
        toClub: offer.buyerClubName, feeEUR: offer.feeEUR, date: new Date().toISOString(),
      });
      offer.status = "accepted";
      m.offers = m.offers.filter((o) => o.playerKey !== player.key || o === offer);
      m.fans = Math.max(0, m.fans - (wasStar ? 8 : 2));
      await persist();
      showToast(wasStar
        ? `💸 ${player.name} vendu ${formatEUR(offer.feeEUR)}… les fans sont furieux 📣`
        : `💸 ${player.name} vendu ${formatEUR(offer.feeEUR)}`);
      render();
    }));
  app.querySelectorAll("[data-offer-refuse]").forEach((b) =>
    b.addEventListener("click", async () => {
      const offer = m.offers.find((o) => o.id === b.dataset.offerRefuse);
      if (!offer || offer.status !== "pending") return; // double tap
      offer.status = "refused";
      m.fans = Math.min(100, m.fans + 2);
      await persist();
      showToast("Offre refusée. Les fans approuvent 📣");
      render();
    }));

  bindMercatoReelButtons(app);
}

export function bindMercatoActions(mod, records) {
  const byKey = new Map(records.map((r) => [r.key, r]));
  app.querySelectorAll("[data-target]").forEach((b) => {
    if (b.dataset.bound) return;
    b.dataset.bound = "1";
    b.addEventListener("click", async () => {
      const record = byKey.get(b.dataset.target);
      if (!record) return;
      await addTarget(recordEntry(record));
    });
  });
  app.querySelectorAll("[data-untarget]").forEach((b) => {
    if (b.dataset.bound) return;
    b.dataset.bound = "1";
    b.addEventListener("click", () => {
      const target = career.mercato.targets.find((t) => t.key === b.dataset.untarget);
      if (!target) return;
      confirmSheet("Retirer cette cible mercato ?",
        `${target.name} sera retiré de tes cibles${target.source === "collection" ? " de collection" : ""}. Tu pourras le rajouter plus tard.`,
        async () => {
          career.mercato.targets = career.mercato.targets.filter((t) => t.key !== target.key);
          await persist(); closeSheet(); render();
          showToast(`${target.name} retiré de tes cibles`);
        }, "Oui, retirer la cible");
    });
  });
  app.querySelectorAll("[data-negotiate]").forEach((b) => {
    if (b.dataset.bound) return;
    b.dataset.bound = "1";
    b.addEventListener("click", () => {
      const record = byKey.get(b.dataset.negotiate);
      if (record) negotiationSheet(mod, record);
    });
  });
  app.querySelectorAll("[data-sign-collection]").forEach((b) => {
    if (b.dataset.bound) return;
    b.dataset.bound = "1";
    b.addEventListener("click", async () => {
      const record = career.mercato.targets.find((t) => t.key === b.dataset.signCollection);
      if (!record || inMySquad(record.key)) return; // double tap : pas de GP perdu
      if (career.scenarioId !== "mort" && !currentWindow().open &&
          career.squad.length >= 23) {
        showToast("🔒 Fenêtre fermée : signature collection à la prochaine fenêtre");
        return;
      }
      // Étape 10 : dans le parcours de la mort, les joueurs de base de
      // ta collection s'achètent en GP, pas en euros.
      if (career.scenarioId === "mort") {
        const costGP = gpCostForCollection(record);
        if ((career.mercato.gpBalance || 0) < costGP) {
          showToast(`Pas assez de GP : il faut ${costGP.toLocaleString("fr-FR")} GP pour ce joueur de base`);
          return;
        }
        career.mercato.gpBalance -= costGP;
        await signPlayer(record, 0, "Ta collection 🃏 (GP)", record.shirt || null);
        showToast(`🃏 ${record.name} signé en GP (${costGP.toLocaleString("fr-FR")} GP) !`);
        render();
        return;
      }
      const fee = collectionFeeEUR(record, myClubInfo().club, myClubInfo().league);
      if (career.mercato.budgetEUR < fee) {
        showToast(`Pas assez d'euros : il faut ${formatEUR(fee)} de frais de signature`);
        return;
      }
      await signPlayer(record, fee, "Ta collection 🃏", record.shirt || null);
      showToast(`🃏 ${record.name} rejoint ton effectif depuis ta collection pour ${formatEUR(fee)} (20 % de sa valeur) !`);
      render();
    });
  });
}

export function negotiationSheet(mod, record) {
  if (career.mercato.unavailableKeys.includes(record.key)) {
    showToast("Ce joueur a été vendu cette saison : pas de rachat immédiat");
    return;
  }
  if (inMySquad(record.key)) {
    showToast("Il est déjà dans ton effectif");
    return;
  }
  const { club: sellerClub, league: sellerLeague } = recordEntry(record);
  const { club: myClub, league: myLeague } = myClubInfo();
  const m = career.mercato;
  const win = currentWindow();
  const wid = currentWindowId();
  const nego = m.negotiations[record.key] || { attempts: 0, blockedWindow: null, windowId: wid, counterEUR: null };
  if (nego.windowId !== wid) { nego.attempts = 0; nego.windowId = wid; nego.counterEUR = null; nego.blockedWindow = null; }
  m.negotiations[record.key] = nego;
  const asking = askingPriceEUR(record, sellerClub, sellerLeague);
  const value = playerValueEUR(record, sellerClub, sellerLeague);
  let message = nego.counterEUR
    ? `${sellerClub.nom} contre-propose : ${formatEUR(nego.counterEUR)}. Accepte leur contre-proposition ou fais une autre offre.`
    : "";
  // Les champs survivent aux allers-retours : offre et dossard promis
  // ne se vident plus à chaque tour (test du 2026-12-22).
  let offerValue = Math.round(Math.min(m.budgetEUR, asking * 0.85) / 100000) / 10;
  let shirtValue = "";
  let negoBusy = false; // anti double tap envoi / acceptation
  const draw = () => {
    const blocked = nego.blockedWindow === wid ||
      nego.attempts >= MAX_NEGOTIATION_ROUNDS;
    const counter = nego.counterEUR || null;
    openSheet(`Négocier : ${record.name}`, `
      <div class="club-head">
        ${playerAvatarHtml(record, sellerClub, record.leagueId, 72)}
        <div><strong style="font-size:1.15rem">${esc(record.name)}</strong>
        <div class="club-meta">${esc(sellerClub.nom)} · ${esc(sellerLeague.nom)}${playerMetaText(record) ? `<br>${esc(playerMetaText(record))}` : ""}<br>
        ${positionChipsHtml(mod, record)}</div></div>
        ${dataCrestHtml(sellerClub, 52)}
      </div>
      <section class="card card--compact" style="margin-top:14px">
        <div class="club-meta">${esc(sellerClub.nom)} demande${isStar(record, sellerClub) ? " ⭐ star du club : ça va être dur" : ""}</div>
        <div class="hero-num">${esc(formatEUR(asking))}</div>
        <div class="stat-grid">
          <div class="stat-tile"><strong>${esc(formatEUR(value))}</strong><small>Valeur estimée</small></div>
          <div class="stat-tile"><strong>${esc(formatEUR(m.budgetEUR))}</strong><small>Ton budget</small></div>
          <div class="stat-tile"><strong>${Math.max(0, MAX_NEGOTIATION_ROUNDS - nego.attempts)}</strong><small>Allers-retours restants</small></div>
        </div>
        ${message ? `<p class="nego-message" id="n-message">${esc(message)}</p>` : ""}
        ${counter ? (counter <= m.budgetEUR
          ? `<button class="btn btn-primary" id="n-accept-counter" type="button" style="margin-top:12px">✅ Accepter leur contre-proposition : ${esc(formatEUR(counter))}</button>`
          : `<p class="club-meta" style="margin:10px 0 0">Leur contre-proposition (${esc(formatEUR(counter))}) dépasse ton budget (${esc(formatEUR(m.budgetEUR))}) : fais une offre plus basse, ils descendront.</p>`) : ""}
      </section>
      ${blocked ? `<p class="lead">🚪 ${esc(sellerClub.nom)} ne négocie plus pour ce joueur pendant cette fenêtre${nego.attempts >= MAX_NEGOTIATION_ROUNDS ? " (allers-retours épuisés)" : ""}.${counter && counter <= m.budgetEUR ? " Leur dernière contre-proposition ci-dessus reste acceptable." : ""}</p>
        <button class="btn btn-ghost" id="n-close" type="button">Fermer</button>`
      : `<div class="field">
          <label for="n-offer">Ton offre (en millions d'euros)</label>
          <input id="n-offer" type="number" inputmode="decimal" min="0" step="0.1"
            value="${offerValue}">
          <div class="chips">
            ${[0.7, 0.85, 1].map((f) => `<button type="button" class="chip" data-offer-frac="${f}">${Math.round(f * 100)} % du prix demandé</button>`).join("")}
          </div>
        </div>
        <div class="field">
          <label for="n-shirt">Dossard promis au joueur (optionnel, fait partie des négociations)</label>
          <input id="n-shirt" type="number" inputmode="numeric" min="1" max="99" value="${esc(shirtValue)}"
            placeholder="Ex. ${record.shirt || 10} — son numéro préféré${record.shirt ? ` : ${record.shirt}` : ""}">
          <div class="hint">${playerMatchesCoachProfile(career, record)
            ? "🎯 C'est ton profil préféré : il pousse pour venir chez toi, négociation plus facile."
            : "Promettre son numéro préféré aide à le convaincre et booste son moral à la signature."}</div>
        </div>
        <button class="btn btn-primary" id="n-send" type="button">📨 Envoyer l'offre</button>
        <button class="btn btn-ghost" id="n-close" type="button">Plus tard</button>`}`);
    // Le dialogue se voit sans défiler : on remonte la feuille sur le
    // message et le bouton d'acceptation à chaque tour.
    if (sheet) sheet.scrollTop = 0;
    document.getElementById("n-close").addEventListener("click", closeSheet);
    const acceptCounter = document.getElementById("n-accept-counter");
    if (acceptCounter) acceptCounter.addEventListener("click", async () => {
      if (negoBusy) return;
      const fee = nego.counterEUR;
      if (!fee || inMySquad(record.key)) return;
      if (fee > m.budgetEUR) {
        showToast(`Pas assez d'euros : il faut ${formatEUR(fee)}`);
        return;
      }
      negoBusy = true;
      const promisedShirt = Number(shirtValue) || null;
      nego.counterEUR = null;
      await signPlayer(record, fee, sellerClub.nom, promisedShirt);
      closeSheet();
      showToast(`✅ ${record.name} signe chez toi pour ${formatEUR(fee)} !`);
      render();
    });
    sheetBody.querySelectorAll("[data-offer-frac]").forEach((b) =>
      b.addEventListener("click", () => {
        offerValue = Math.round(Math.min(m.budgetEUR, asking * Number(b.dataset.offerFrac)) / 100000) / 10;
        document.getElementById("n-offer").value = offerValue;
      }));
    const shirtInput = document.getElementById("n-shirt");
    if (shirtInput) shirtInput.addEventListener("input", () => { shirtValue = shirtInput.value; });
    const offerInput = document.getElementById("n-offer");
    if (offerInput) offerInput.addEventListener("input", () => { offerValue = offerInput.value; });
    const send = document.getElementById("n-send");
    if (send) send.addEventListener("click", async () => {
      if (negoBusy) return;
      negoBusy = true;
      offerValue = document.getElementById("n-offer").value;
      shirtValue = document.getElementById("n-shirt")?.value || "";
      const offer = Math.round((Number(offerValue) || 0) * 1000000 / 100000) * 100000;
      if (offer <= 0) { negoBusy = false; showToast("Entre une offre en millions d'euros"); return; }
      if (offer > m.budgetEUR) { negoBusy = false; showToast(`Pas assez d'euros : ton budget est de ${formatEUR(m.budgetEUR)}`); return; }
      const promisedShirt = Number(shirtValue) || null;
      const verdict = evaluateOffer({
        offerEUR: offer, player: record, sellerClub, sellerLeague,
        buyerClub: myClub, buyerLeague: myLeague,
        attempts: nego.attempts, phase: win.phase,
        previousCounterEUR: nego.counterEUR || null,
        styleBonus: styleRecruitmentBonus(career, record) +
          (promisedShirt && promisedShirt === record.shirt ? 0.02 : 0),
      });
      nego.attempts += 1;
      if (verdict.outcome === "accepte") {
        nego.counterEUR = null;
        await signPlayer(record, offer, sellerClub.nom, promisedShirt);
        closeSheet();
        showToast(`✅ ${record.name} signe chez toi pour ${formatEUR(offer)} !`);
        render();
        return;
      }
      if (verdict.outcome === "rupture" || verdict.outcome === "joueur-refuse") {
        nego.blockedWindow = wid;
        nego.counterEUR = null;
      } else if (verdict.outcome === "contre") {
        nego.counterEUR = verdict.counterEUR;
      }
      message = verdict.message;
      await persist();
      negoBusy = false;
      draw();
    });
  };
  draw();
}

export function collectionFormSheet(mod) {
  openSheet("🃏 Ajouter un joueur de ma collection", `
    <form id="collection-form">
      <div class="field"><label for="c-name">Nom du joueur (ta carte)</label>
        <input id="c-name" type="text" placeholder="Ex. ma pépite inutilisée" required></div>
      <div class="field"><label for="c-pos">Poste principal</label>
        <select id="c-pos">${mod.POSITIONS.map((p, i) =>
          `<option value="${i}">${esc(p.code)} — ${esc(p.label)}</option>`).join("")}</select></div>
      <div class="field"><label for="c-alt">Sous-poste possible (optionnel)</label>
        <select id="c-alt"><option value="">Aucun</option>
          ${mod.POSITIONS.map((p, i) =>
            `<option value="${i}">${esc(p.code)} — ${esc(p.label)}</option>`).join("")}</select></div>
      <div class="field"><label for="c-age">Âge (optionnel)</label>
        <input id="c-age" type="number" inputmode="numeric" min="15" max="45" placeholder="Ex. 21"></div>
      <div class="field"><label for="c-shirt">Dossard souhaité (optionnel)</label>
        <input id="c-shirt" type="number" inputmode="numeric" min="1" max="99" placeholder="Ex. 10"></div>
      <div class="field"><label for="c-nat">Nationalité (optionnel)</label>
        <input id="c-nat" type="text" placeholder="Ex. Haïti"></div>
      <button class="btn btn-primary" type="submit">🎯 Ajouter à mes cibles</button>
      <button class="btn btn-ghost" type="button" id="c-cancel">Annuler</button>
      <p class="club-meta">Après sa signature, tu pourras lui mettre ton propre portrait depuis sa fiche
      dans Mon effectif. Signature pendant une fenêtre ouverte : 20 % de sa valeur.</p>
    </form>`);
  document.getElementById("c-cancel").addEventListener("click", closeSheet);
  let collectionBusy = false;
  document.getElementById("collection-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (collectionBusy) return;
    collectionBusy = true;
    const name = document.getElementById("c-name").value.trim();
    if (!name) return;
    const alt = document.getElementById("c-alt").value;
    const record = {
      key: `collection|${name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")}`,
      name,
      pos: Number(document.getElementById("c-pos").value),
      alt: alt === "" ? [] : [Number(alt)],
      age: Number(document.getElementById("c-age").value) || null,
      shirt: Number(document.getElementById("c-shirt").value) || null,
      nat: document.getElementById("c-nat").value.trim(),
      portrait: null, leagueId: null, clubId: null,
      source: "collection", transferListed: false,
    };
    if (inMySquad(record.key) || isTarget(record.key)) {
      collectionBusy = false;
      showToast("Ce joueur est déjà dans ton effectif ou tes cibles");
      return;
    }
    career.mercato.targets.push(record);
    await persist();
    closeSheet();
    showToast(`🃏 ${name} ajouté à tes cibles depuis ta collection`);
    render();
  });
}

export async function viewMySquad() {
  if (!career) { viewNeedCareer("👥 Mon effectif", "Ton effectif, tes recrues et ta collection vivent dans ta carrière."); return; }
  ensureBudget();
  if (!playersModule) {
    app.innerHTML = playersLoadingHtml("👥 Mon effectif");
    bindPlayersRetry();
    ensurePlayers().then(() => { if (location.hash.startsWith("#/mon-effectif")) render(); });
    return;
  }
  const mod = playersModule;
  // v42 : cibles anciennes rafraîchies depuis la base (un snapshot
  // pris avant une correction d'âge affichait Mbappé 28 ans dans
  // Mes cibles contre 27 sur le marché, valeur incohérente).
  if (mod.playerByKey) {
    let refreshed = false;
    for (const t of career.mercato.targets) {
      if (t.source !== "base") continue;
      const fresh = mod.playerByKey(t.key);
      if (!fresh) continue;
      for (const field of ["name", "pos", "alt", "age", "shirt", "nat", "portrait"]) {
        if (JSON.stringify(t[field]) !== JSON.stringify(fresh.player[field])) {
          t[field] = Array.isArray(fresh.player[field])
            ? [...fresh.player[field]] : fresh.player[field];
          refreshed = true;
        }
      }
    }
    if (refreshed) await persist();
  }
  await ensureSquad();
  if (location.hash && !location.hash.startsWith("#/mon-effectif")) return;
  const { club: myClub, league: myLeague } = myClubInfo();
  const win = currentWindow();
  const lines = ["Gardiens", "Défense", "Milieu", "Attaque"];
  // v37 : portraits chargés quand ils approchent de l'écran (observateur app.js).
  app.innerHTML = `
    <header class="screen-head">
      <h1>👥 Mon effectif</h1>
      <span class="chip ${win.open ? "chip--blue" : "chip--muted"}">${win.open ? "🟢" : "🔒"} ${esc(win.label)}</span>
    </header>
    <section class="card hero-card">
      <strong>${esc(career.club.name)}</strong>
      <div class="stat-grid">
        <div class="stat-tile"><strong>${career.squad.length}</strong><small>Effectif</small></div>
        <div class="stat-tile"><strong>${(career.vestiaire.vrai23 || []).length}/23</strong><small>Vrai 23</small></div>
        <div class="stat-tile"><strong>${esc(formatEUR(career.mercato.budgetEUR))}</strong><small>Budget mercato</small></div>
      </div>
      ${win.open ? "" : `<details class="fold"><summary>Voir plus</summary><p class="club-meta">${esc(win.detail)}</p></details>`}
    </section>
    ${career.squad.length ? [...lines, "Autres"].map((line) => {
      const players = line === "Autres"
        ? career.squad.filter((pl) => !lines.includes((mod.POSITIONS[pl.pos] || {}).line))
        : career.squad.filter((pl) => (mod.POSITIONS[pl.pos] || {}).line === line);
      if (!players.length) return "";
      return `<h2 class="section-title division-title">${line} <small>(${players.length})</small></h2>
        ${players.map((player) => `
          <article class="card card--compact list-row">
            ${playerAvatarHtml(player, myClub, player.leagueId, 52)}
            <span class="club-info"><strong>${player.shirt ? `<span class="shirt-no">${player.shirt}</span> ` : ""}${esc(player.name)}${player.transferListed ? " 🏷️" : ""}</strong>
            <span class="badge-row">
              ${positionChipsHtml(mod, player)}
              ${player.age ? `<span class="chip chip--muted">${player.age} ans</span>` : ""}
              <span class="chip chip--muted">Moral ${Math.round(player.morale ?? 55)} %</span>
              <span class="chip ${(career.vestiaire.vrai23 || []).includes(player.key) ? "chip--gold" : "chip--muted"}">${(career.vestiaire.vrai23 || []).includes(player.key) ? "👕 Vrai 23" : "Hors vrai 23"}</span>
              <span class="chip chip--blue">${esc(formatEUR(playerValueEUR(player, myClub, myLeague)))}</span>
            </span>
            <small class="club-meta">${player.source === "collection" ? "🃏 Ta collection" : player.source === "recrue" ? "↙️ Recrue" : player.source === "pret-ancien" ? `↩️ Ancien prêté (${player.loanMatchesLeft ?? 10} matchs)` : player.source === "volontaire" ? `🙋 Volontaire venu de ${esc(player.volunteer?.fromClubName || "la base")} · négociation saison ${player.volunteer?.renewalDueSeason || 2}` : player.salaryFree ? "🙋 Salaire gratuit et promesse" : esc(myClub.nom)}${roleBadgesHtml(player)}${playerMetaText(player) ? ` · ${esc(playerMetaText(player))}` : ""}${player.fatigue ? ` · 🌍 fatigue sélection ${player.fatigue} %` : ""}${player.injuredUntilRound && career.world && player.injuredUntilRound > career.world.round ? " · 🚑 blessé (sélection)" : ""}${player.unavailableReason ? ` · 🚫 indisponible (${esc(player.unavailableReason)}, jusqu'au ${esc(player.unavailableUntilDate)})` : ""}${player.moodValue ? ` · 💭 humeur ${esc(player.moodLabel || "")}` : ""}</small></span>
            <span class="club-actions">
              <button class="btn btn-ghost btn-small" type="button" data-myplayer="${esc(player.key)}">Fiche</button>
              <button class="btn btn-ghost btn-small" type="button" data-list="${esc(player.key)}">${player.transferListed ? "Retirer de la liste" : "🏷️ À vendre"}</button>
            </span>
          </article>`).join("")}`;
    }).join("") : `<section class="card empty-state">Effectif vide pour l'instant.<br>
      ${myClub.id ? "" : "Ton club n'est pas dans la base joueurs européenne : "}
      Recrute au mercato ou puise dans ta collection 🃏</section>`}
    <a class="btn btn-primary" href="#/mercato">🔁 Aller au mercato</a>`;
  app.querySelectorAll("[data-myplayer]").forEach((b) =>
    b.addEventListener("click", () => {
      const player = career.squad.find((p) => p.key === b.dataset.myplayer);
      if (player) playerSheet(mod, { player, club: myClub, league: myLeague });
    }));
  app.querySelectorAll("[data-list]").forEach((b) =>
    b.addEventListener("click", async () => {
      const player = career.squad.find((p) => p.key === b.dataset.list);
      if (!player) return;
      player.transferListed = !player.transferListed;
      await persist();
      showToast(player.transferListed
        ? `🏷️ ${player.name} est sur la liste des transferts`
        : `${player.name} retiré de la liste des transferts`);
      render();
    }));
}

