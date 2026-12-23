// iFutiball — module d'écran chargé à la demande (v17 découpage).
import { COACH_STYLES_TERRAIN, COACH_STYLES_HORS, TROPHY_TARGETS, openSheet, closeSheet, findStyleTerrain, findStyleHors, findSubTactic, findSubPhilosophy, playerMatchesCoachProfile, coachCardHtml, findCoach, suggestedShirt, shirtCoherence, validateDossards, pickBalanced23, playerValueEUR, myClubInfo, OWNER_TYPES, defaultOwners, ownerObjectives, contractDemandsDefault, evaluateContract, applyRoleChoices, directionShirtChangeDecision, SCENARIOS, app, career, dossardsReady, ensureBudget, ensurePlayers, ensureSquad, ensureWorld, esc, findLeague, findOwnerType, findScenario, formatEUR, initialsFromName, jealousyLabel, leaguesByDivision, loadMarket, marketKeyOf, persist, playedThisSeason, playedTotal, playersModule, render, renewMissions, roleBadgesHtml, saveMarket, showToast, viewNeedCareer } from "./app.js";
import { bindPlayersRetry, playerAvatarHtml, playersLoadingHtml } from "./screen-players.js";
import { mountVolunteerPicker } from "./screen-volontaires.js";
import { validateVolunteerSelection } from "./volontaires.js";

/* ---------- Vestiaire (étape 10) ---------- */
// Préféré, capitaine, tireurs, dossards et vrai 23, jalousie,
// relations, style, contrat, propriétaires, marché après licenciement.
export async function viewVestiaire() {
  if (!career) { viewNeedCareer("🗳️ Vestiaire", "Ton vestiaire, tes dossards, ton capitaine et les votes du joueur du mois vivent dans ta carrière."); return; }
  ensureBudget();
  if (!playersModule) {
    app.innerHTML = playersLoadingHtml("🗳️ Vestiaire");
    bindPlayersRetry();
    ensurePlayers().then(() => { if (location.hash.startsWith("#/vestiaire")) render(); });
    return;
  }
  const mod = playersModule;
  await ensureSquad();
  if (location.hash && !location.hash.startsWith("#/vestiaire")) return;
  ensureWorld();
  const v = career.vestiaire;
  // Clés mortes (joueur parti) : nettoyées avant affichage, sinon
  // les selects montrent « à choisir » pendant que le résumé et les
  // votes gardent un capitaine/préféré/chouchou fantôme.
  const squadKeys = new Set(career.squad.map((pl) => pl.key));
  for (const role of ["favoriteKey", "captainKey", "fkKey", "cornerKey", "penaltyKey"]) {
    if (v[role] && !squadKeys.has(v[role])) v[role] = null;
  }
  if (v.fansFavoriteKey && !squadKeys.has(v.fansFavoriteKey)) {
    v.fansFavoriteKey = null;
    v.fansFavoriteSinceRound = null;
  }
  v.vrai23 = [...new Set((v.vrai23 || []).filter((key) => squadKeys.has(key)))];
  const posCode = (pl) => (mod.POSITIONS[pl.pos] || {}).code || "?";
  const squad = [...career.squad].sort((a, b) =>
    (Number.isInteger(a.pos) ? a.pos : 99) - (Number.isInteger(b.pos) ? b.pos : 99) ||
    (a.shirt || 99) - (b.shirt || 99) ||
    String(a.name).localeCompare(String(b.name)));
  const options = (selected) => `<option value="">— à choisir —</option>` +
    squad.map((pl) => `<option value="${esc(pl.key)}" ${pl.key === selected ? "selected" : ""}>${esc(pl.name)} (${esc(posCode(pl))}${pl.age ? `, ${pl.age} ans` : ""})</option>`).join("");
  const taken = new Set(squad.map((pl) => pl.shirt)
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 99));
  const freeShirtChange = playedThisSeason() === 0 || !dossardsReady();
  const coach = career.coachId ? findCoach(career.coachId) : null;
  const terrain = COACH_STYLES_TERRAIN.find(
    (x) => x.id === (career.coachStyle && career.coachStyle.terrain));
  const hors = COACH_STYLES_HORS.find(
    (x) => x.id === (career.coachStyle && career.coachStyle.horsTerrain));
  const subStyles = [["Sous-tactique", findSubTactic(career.coachStyle && career.coachStyle.subTactic)],
    ["Sous-philosophie", findSubPhilosophy(career.coachStyle && career.coachStyle.subPhilosophy)]]
    .filter(([, x]) => x.id !== "aucune");
  const jealousyPct = Math.max(0, Math.min(100, Math.round(v.jealousy || 0)));
  const playerOf = (key) => squad.find((pl) => pl.key === key) || null;
  const roleCard = (icon, label, id, key) => {
    const pl = playerOf(key);
    return `<article class="card card--compact">
      <div class="badge-row"><span class="chip chip--gold">${icon} ${label}</span>
      ${pl ? `<span class="chip chip--muted">${esc(posCode(pl))}${pl.age ? ` · ${pl.age} ans` : ""}${pl.shirt ? ` · n°${pl.shirt}` : ""}</span>` : ""}</div>
      <div class="list-row">
        ${pl ? playerAvatarHtml(pl, myClubInfo().club, pl.leagueId, 52) : ""}
        <strong class="hero-num">${pl ? esc(pl.name) : "À choisir"}</strong>
      </div>
      <div class="field"><label for="${id}">${icon} ${label}</label>
        <select id="${id}">${options(key)}</select></div>
    </article>`;
  };
  const owners = career.owners;
  const ownersPatience = owners
    ? Math.max(0, Math.min(100, Math.round(owners.patience || 0))) : 0;
  app.innerHTML = `
    <header class="screen-head">
      <h1>🗳️ Vestiaire</h1>
      <span class="chip chip--muted">${esc(career.club.name)}</span>
    </header>

    <section class="card hero-card">
      <div class="club-meta">🎭 Ton identité d'entraîneur</div>
      <div class="hero-num">${coach ? esc(coach.nom) : "Manager"}</div>
      <div class="badge-row">
        ${terrain ? `<span class="chip chip--blue">${terrain.icon} ${esc(terrain.nom)}</span>` : ""}
        ${hors ? `<span class="chip chip--blue">${hors.icon} ${esc(hors.nom)}</span>` : ""}
        ${subStyles.map(([, x]) => `<span class="chip chip--gold">${x.icon} ${esc(x.nom)}</span>`).join("")}
        ${!terrain && !hors ? `<span class="chip chip--muted">Style non renseigné</span>` : ""}
      </div>
      <details class="fold"><summary>Voir plus</summary>
        ${coach ? coachCardHtml(coach) : ""}
        ${terrain && hors ? `<p class="club-meta">Base automatique du manager :
           ${terrain.icon} <strong>${esc(terrain.nom)}</strong> ·
           ${hors.icon} <strong>${esc(hors.nom)}</strong><br>
           ${esc(terrain.effet || terrain.desc || "")} ${esc(hors.effet || hors.desc || "")}</p>`
          : `<p class="club-meta">Style d'entraîneur non renseigné dans cette carrière (ancienne sauvegarde ou import).</p>`}
        ${subStyles.map(([label, x]) => `<p class="club-meta">${label} : ${x.icon} <strong>${esc(x.nom)}</strong> — ${esc(x.effet)}</p>`).join("")}
        <p class="club-meta">Les joueurs de ton profil — base du manager ou profils ciblés par ta touche personnelle — te respectent plus, signent plus facilement et ton vote pour eux passe mieux dans le vestiaire. Ton style hors terrain et ta couche personnelle modulent la jalousie, les fans et la direction.</p>
      </details>
      <div class="match-actions">
        <a class="btn btn-ghost btn-small" href="#/ceremonie">🗳️ Vote du joueur du mois</a>
        <a class="btn btn-ghost btn-small" href="#/mon-effectif">👥 Mon effectif</a>
        <a class="btn btn-ghost btn-small" href="#/mercato">🔁 Mercato</a>
      </div>
    </section>

    <section class="card card--compact">
      <p style="margin:0 0 4px">😤 Jalousie du vestiaire : <strong>${jealousyPct} %</strong></p>
      <div class="gauge"><div class="gauge-fill" style="width:${jealousyPct}%"></div></div>
      <div class="badge-row">
        <span class="chip ${jealousyPct >= 50 ? "chip--gold" : "chip--blue"}">${esc(jealousyLabel(v.jealousy || 0))}</span>
        ${playerOf(v.fansFavoriteKey) ? `<span class="chip chip--muted">📣 Chouchou des fans : ${esc(playerOf(v.fansFavoriteKey).name)}</span>` : ""}
      </div>
      <details class="fold"><summary>Voir plus</summary>
        <p class="club-meta">Tes choix d'entraîneur vivent ici : joueur préféré, capitaine, tireurs,
        dossards et vrai 23. Ils peuvent créer de la jalousie — les bons résultats l'apaisent,
        les mauvais l'aggravent. Cumuler préféré + capitaine + tireurs sur le même joueur la fait monter.
        À refaire à chaque nouvelle équipe.</p>
      </details>
    </section>

    ${career.fired ? `<h2 class="section-title">🧳 Marché des entraîneurs</h2>
    <section class="card card--compact">
      <div class="badge-row"><span class="chip chip--gold">🚪 Tu as été licencié</span></div>
      <details class="fold"><summary>Voir plus</summary>
        <p class="club-meta">Choisis un nouveau club et un scénario, négocie ton contrat.
        Si le club refuse, pas de renégociation avec lui, même après une saison simulée.</p>
      </details>
      <div class="field"><label for="job-league">Ligue</label>
        <select id="job-league">${[1, 2].map((div) => `<optgroup label="${div === 1 ? "Premières divisions" : "Deuxièmes divisions"}">
          ${leaguesByDivision(div).map((l) => `<option value="${l.id}">${esc(l.nom)} — ${esc(l.pays)}</option>`).join("")}</optgroup>`).join("")}</select></div>
      <div class="field"><label for="job-club">Club</label><select id="job-club"></select></div>
      <div class="field"><label for="job-scenario">Scénario</label>
        <select id="job-scenario">${SCENARIOS.map((sc) => `<option value="${sc.id}">${sc.icon} ${esc(sc.nom)}</option>`).join("")}</select></div>
      <div class="field" id="job-owner-field" hidden><label for="job-owner">Propriétaires</label>
        <select id="job-owner">${OWNER_TYPES.map((o) => `<option value="${o.id}">${o.icon} ${esc(o.nom)}</option>`).join("")}</select></div>
      <div class="field" id="job-trophy-field" hidden><label for="job-trophy">Le trophée dont le club rêve</label>
        <select id="job-trophy">${TROPHY_TARGETS.map((t) => `<option value="${t.id}" ${t.id === career.trophyTarget ? "selected" : ""}>${esc(t.label)}</option>`).join("")}</select></div>
      <div class="field" id="job-team-field" hidden><label for="job-team-mode">Ton équipe de départ</label>
        <select id="job-team-mode">
          <option value="authentique">🏟️ ÉQUIPE AUTHENTIQUE</option>
          <option value="volontaires">🙋 ÉQUIPE AVEC JOUEURS VOLONTAIRES</option>
        </select>
        <div class="hint" id="job-team-info"></div>
        <div id="job-volunteers"></div></div>
      <div class="field"><label for="job-salaire">Salaire annuel demandé (M€)</label>
        <input id="job-salaire" type="number" inputmode="decimal" min="0" step="0.01"></div>
      <div class="field"><label for="job-annees">Années de contrat</label>
        <input id="job-annees" type="number" inputmode="numeric" min="1" max="6"></div>
      <div class="field"><label for="job-budget">Budget garanti minimum (M€)</label>
        <input id="job-budget" type="number" inputmode="decimal" min="0" step="0.1"></div>
      <div class="field"><label for="job-pouvoir">Pouvoir sur les transferts</label>
        <select id="job-pouvoir"><option value="total">Total</option><option value="partage">Partagé</option><option value="direction">Direction</option></select></div>
      <div class="field"><label for="job-clause">Clause de départ (M€)</label>
        <input id="job-clause" type="number" inputmode="decimal" min="0" step="0.1"></div>
      <button class="btn btn-primary" id="job-apply" type="button">📝 Proposer mon contrat</button>
      <button class="btn btn-ghost" id="job-sim" type="button">⏭️ Simuler une saison sur le marché</button>
    </section>` : ""}

    <h2 class="section-title">⭐ Tes choix dans le vestiaire</h2>
    ${roleCard("⭐", "Joueur préféré du coach", "role-favorite", v.favoriteKey)}
    ${roleCard("©️", "Capitaine", "role-captain", v.captainKey)}
    ${roleCard("🎯", "Tireur de coups francs", "role-fk", v.fkKey)}
    ${roleCard("🚩", "Tireur de corners", "role-corner", v.cornerKey)}
    ${roleCard("🥅", "Tireur de penaltys", "role-penalty", v.penaltyKey)}
    <button class="btn btn-primary" id="roles-save" type="button">Valider mes choix</button>

    <h2 class="section-title">👕 Dossards et vrai 23</h2>
    <section class="card card--compact">
      <div class="stat-grid">
        <div class="stat-tile"><strong id="dossards-count">${(v.vrai23 || []).length}/23</strong><small>Vrai 23 sélectionné</small></div>
        <div class="stat-tile"><strong>${career.squad.length}</strong><small>Effectif complet</small></div>
      </div>
      <div class="badge-row">
        <span class="chip ${dossardsReady() ? "chip--blue" : "chip--gold"}">${dossardsReady() ? "✅ Vrai 23 validé pour la saison" : "⚠️ À valider avant de jouer"}</span>
      </div>
      <details class="fold"><summary>Voir plus</summary>
        <p class="club-meta">${dossardsReady()
          ? "Vrai 23 validé pour la saison. En cours de saison, un changement de dossard passe par une demande à la direction ; au début de la saison suivante, changements libres."
          : "Impossible de commencer tes matchs avant d'avoir donné ton vrai 23, chacun avec son dossard. Chaque joueur suggère son numéro préféré, cohérent avec son poste : tu peux l'ignorer, son moral prendra un petit coup, sans gravité si l'équipe a de bons résultats. Le 10 à un défenseur ? La direction réagira."}
        Le vrai 23 est ton groupe de match ; les autres restent dans l'effectif, avec un dossard unique aussi.</p>
      </details>
      <div class="match-actions">
        <button class="btn btn-ghost btn-small" id="dossards-auto" type="button">✨ Remplir automatiquement (23 + numéros préférés)</button>
      </div>
      <div id="dossards-list">
      ${squad.map((pl) => {
        const preferred = pl.shirtPreferred || pl.shirt || suggestedShirt(pl, taken);
        const coherence = pl.shirt ? shirtCoherence(pl, pl.shirt) : null;
        const relation = Math.round(v.relations[pl.key] || 0);
        return `<div class="dossard-row list-row" data-player="${esc(pl.key)}">
          <label class="check-row" style="flex:1">
            <input type="checkbox" data-vrai23="${esc(pl.key)}" ${(v.vrai23 || []).includes(pl.key) ? "checked" : ""}>
            <span><strong>${esc(pl.name)}</strong>
            <span class="badge-row">
              <span class="chip">${esc(posCode(pl))}</span>
              ${pl.age ? `<span class="chip chip--muted">${pl.age} ans</span>` : ""}
              <span class="chip chip--muted">Préfère le ${preferred}</span>
              <span class="chip chip--muted">Moral ${Math.round(pl.morale ?? 55)} %</span>
              <span class="chip chip--muted">Relation ${relation > 0 ? "+" : ""}${relation}</span>
              ${playerMatchesCoachProfile(career, pl) ? `<span class="chip chip--gold">🎯 Ton profil</span>` : ""}
              ${(v.vrai23 || []).includes(pl.key) ? `<span class="chip chip--blue">👕 Vrai 23</span>` : ""}
            </span>
            ${roleBadgesHtml(pl) ? `<small class="club-meta">${roleBadgesHtml(pl)}</small>` : ""}</span>
          </label>
          <input type="number" inputmode="numeric" min="1" max="99" data-shirt="${esc(pl.key)}"
            value="${pl.shirt || ""}" placeholder="${preferred}" aria-label="Dossard de ${esc(pl.name)}">
          ${coherence && coherence.niveau !== "parfait" && coherence.niveau !== "coherent"
            ? `<small class="club-meta" style="flex-basis:100%">${coherence.niveau === "scandale" ? "🚨" : "👀"} ${esc(coherence.message)}</small>` : ""}
          ${dossardsReady() && !freeShirtChange
            ? `<button class="btn btn-ghost btn-small" type="button" data-shirt-request="${esc(pl.key)}">Demander à la direction</button>` : ""}
        </div>`;
      }).join("") || `<div class="empty-state">Effectif vide : recrute d'abord au mercato${career.scenarioId === "mort" ? " (volontaires, vétérans, jeunes du centre, anciens prêtés, collection en GP)" : ""}.</div>`}
      </div>
      <button class="btn btn-primary" id="dossards-validate" type="button">✅ Valider mon vrai 23 et ses dossards</button>
    </section>

    <h2 class="section-title">📝 Ton contrat</h2>
    ${career.contract ? `<section class="card card--compact">
      <div class="stat-grid">
        <div class="stat-tile"><strong>${esc(formatEUR(career.contract.salaireEUR))}/an</strong><small>Salaire</small></div>
        <div class="stat-tile"><strong>${career.contract.annees} an${career.contract.annees > 1 ? "s" : ""}</strong><small>Durée</small></div>
        <div class="stat-tile"><strong>${esc(formatEUR(career.contract.budgetGarantiEUR))}</strong><small>Budget garanti minimum</small></div>
        <div class="stat-tile"><strong>${esc(formatEUR(career.contract.clauseDepartEUR))}</strong><small>Clause de départ</small></div>
      </div>
      <div class="badge-row">
        <span class="chip chip--muted">Pouvoir transferts : ${esc(career.contract.pouvoirTransferts)}</span>
        <span class="chip chip--blue">Budget mercato actuel : ${esc(formatEUR(career.mercato.budgetEUR || 0))}</span>
      </div>
    </section>` : `<section class="card empty-state">Aucun contrat enregistré dans cette carrière.</section>`}

    ${owners ? `<h2 class="section-title">💰 Propriétaires</h2>
    <section class="card card--compact">
      <strong>${esc(owners.nom || findOwnerType(owners.type).nom)}</strong>
      <p style="margin:8px 0 4px">Patience : <strong>${ownersPatience} %</strong></p>
      <div class="gauge"><div class="gauge-fill" style="width:${ownersPatience}%"></div></div>
      ${(owners.objectives || []).length ? `<div class="badge-row">${owners.objectives.map((o) => `<span class="chip chip--gold">${esc(o.icon || "🎯")} ${esc(o.label)}</span>`).join("")}</div>` : ""}
      ${owners.fired ? `<p style="margin:8px 0 0">🚪 <strong>Tu as été licencié.</strong> Cherche un nouveau club dans le Vestiaire, négocie ton contrat, ou simule une saison sur le marché.</p>` : ""}
    </section>` : ""}

    ${career.scenarioId === "mort" ? `<h2 class="section-title">💀 Reconstruction</h2>
    <section class="card card--compact">
      <div class="stat-grid">
        <div class="stat-tile"><strong>${esc(formatEUR(career.mercato.budgetEUR || 0))}</strong><small>Budget</small></div>
        <div class="stat-tile"><strong>${Number(career.mercato.gpBalance || 0).toLocaleString("fr-FR")} GP</strong><small>Collection</small></div>
        <div class="stat-tile"><strong>${esc(formatEUR(career.mercato.gateTotalEUR || 0))}</strong><small>Billetterie cumulée</small></div>
        <div class="stat-tile"><strong>${career.squad.length}</strong><small>Effectif</small></div>
      </div>
      <p class="club-meta">Volontaires, vétérans, jeunes du centre et anciens prêtés t'attendent au mercato.</p>
    </section>` : ""}`;

  const updateCount = () => {
    const n = app.querySelectorAll("[data-vrai23]:checked").length;
    const el = document.getElementById("dossards-count");
    if (el) el.textContent = `${n}/23`;
  };
  updateCount();
  app.querySelectorAll("[data-vrai23]").forEach((c) =>
    c.addEventListener("change", updateCount));

  document.getElementById("roles-save").addEventListener("click", async (event) => {
    const btn = event.currentTarget;
    if (btn.disabled) return;
    btn.disabled = true;
    const choices = {
      favoriteKey: document.getElementById("role-favorite").value || null,
      captainKey: document.getElementById("role-captain").value || null,
      fkKey: document.getElementById("role-fk").value || null,
      cornerKey: document.getElementById("role-corner").value || null,
      penaltyKey: document.getElementById("role-penalty").value || null,
    };
    const res = applyRoleChoices(career, choices);
    v.setupClubId = career.club.clubId;
    await persist();
    render();
    showToast(res.messages && res.messages.length
      ? res.messages[0] : "⭐ Choix du vestiaire enregistrés");
  });

  document.getElementById("dossards-auto").addEventListener("click", async (event) => {
    const btn = event.currentTarget;
    if (btn.disabled) return;
    btn.disabled = true;
    // Équilibré par poste, meilleurs profils d'abord (avant : 4
    // gardiens et aucun attaquant). Numéros préférés ou suggérés,
    // uniques dans TOUT l'effectif, pas seulement les 23.
    const { club: myClub, league: myLeague } = myClubInfo();
    const chosen = pickBalanced23(career.squad, mod.POSITIONS,
      (pl) => playerValueEUR(pl, myClub, myLeague));
    v.vrai23 = chosen.map((pl) => pl.key);
    const used = new Set();
    for (const pl of chosen) {
      const preferred = pl.shirtPreferred || pl.shirt;
      if (preferred && !used.has(preferred)) pl.shirt = preferred;
      else pl.shirt = suggestedShirt(pl, used);
      used.add(pl.shirt);
      if (!pl.shirtPreferred) pl.shirtPreferred = pl.shirt;
    }
    const chosenKeys = new Set(chosen.map((pl) => pl.key));
    for (const pl of career.squad) {
      if (chosenKeys.has(pl.key)) continue;
      // Plus de 99 joueurs : impossible d'avoir 100 numéros uniques,
      // on laisse sans dossard plutôt que créer un doublon n°99.
      if (used.size >= 99) { pl.shirt = null; continue; }
      if (!pl.shirt || used.has(pl.shirt)) pl.shirt = suggestedShirt(pl, used);
      used.add(pl.shirt);
    }
    await persist();
    render();
    showToast(chosen.length >= 23
      ? "✨ Vrai 23 rempli : vérifie, puis valide."
      : `Effectif de ${chosen.length} joueurs : il en faut 23, recrute au mercato.`);
  });

  document.getElementById("dossards-validate").addEventListener("click", async (event) => {
    const btn = event.currentTarget;
    if (btn.disabled) return;
    btn.disabled = true;
    const vrai23 = [...app.querySelectorAll("[data-vrai23]:checked")]
      .map((c) => c.dataset.vrai23);
    for (const input of app.querySelectorAll("[data-shirt]")) {
      const pl = career.squad.find((x) => x.key === input.dataset.shirt);
      if (!pl) continue;
      const val = Number(input.value);
      pl.shirt = Number.isInteger(val) && val >= 1 && val <= 99 ? val : null;
    }
    const verdict = validateDossards(career.squad, vrai23);
    // Conserver la sélection cochée même en cas d'erreur, sinon le
    // re-rendu fait perdre tout le travail de sélection.
    v.vrai23 = vrai23;
    if (!verdict.ok) {
      await persist();
      showToast(`👕 ${verdict.errors[0] || "Vrai 23 incomplet"}`);
      render();
      return;
    }
    const firstValidation = v.dossardsValidatedSeason !== career.season;
    v.dossardsValidatedSeason = career.season;
    // Moral seulement à la première validation de la saison :
    // revalider en boucle ne doit pas farmer +5 de moral.
    let scandals = 0;
    for (const key of vrai23) {
      const pl = career.squad.find((x) => x.key === key);
      if (!pl) continue;
      if (firstValidation && pl.shirtPreferred && pl.shirt === pl.shirtPreferred) {
        pl.morale = Math.min(100, (pl.morale ?? 55) + 5);
      } else if (firstValidation && pl.shirtPreferred) {
        pl.morale = Math.max(0, (pl.morale ?? 55) - 4);
      }
      if (shirtCoherence(pl, pl.shirt).niveau === "scandale") scandals++;
      if (pl.promisedShirt && pl.shirt === pl.promisedShirt) pl.promisedShirt = null;
    }
    if (scandals && firstValidation) {
      career.mercato.confidenceDelta -= 3 * scandals;
      career.mercato.fans = Math.max(0, career.mercato.fans - 2 * scandals);
    }
    await persist();
    render();
    showToast(scandals
      ? "👕 Vrai 23 validé… mais la direction réagit à tes numéros scandaleux. Confiance et fans en prennent un coup."
      : "👕 Vrai 23 validé, dossards attribués. À toi de jouer !");
  });

  app.querySelectorAll("[data-shirt-request]").forEach((b) =>
    b.addEventListener("click", async () => {
      if (b.disabled) return;
      const pl = career.squad.find((x) => x.key === b.dataset.shirtRequest);
      if (!pl) return;
      const input = app.querySelector(`[data-shirt="${CSS.escape(pl.key)}"]`);
      const newShirt = Number(input && input.value);
      if (!Number.isInteger(newShirt) || newShirt < 1 || newShirt > 99) {
        showToast("Entre le nouveau numéro demandé"); return;
      }
      if (pl.shirt === newShirt) {
        showToast(`${pl.name} porte déjà le n°${newShirt}`); return;
      }
      b.disabled = true;
      if (career.squad.some((x) => x.key !== pl.key && x.shirt === newShirt)) {
        showToast(`Le ${newShirt} est déjà pris`); return;
      }
      const decision = directionShirtChangeDecision(career, pl, newShirt);
      if (decision.approved) {
        pl.shirt = newShirt;
        pl.morale = Math.min(100, (pl.morale ?? 55) + 4);
      } else {
        pl.morale = Math.max(0, (pl.morale ?? 55) - 3);
      }
      await persist();
      render();
      showToast(decision.reason);
    }));

  // Marché après licenciement.
  const jobLeague = document.getElementById("job-league");
  if (jobLeague) {
    const jobClub = document.getElementById("job-club");
    const jobScenario = document.getElementById("job-scenario");
    const jobTeamMode = document.getElementById("job-team-mode");
    // Volontaires du nouveau projet : les refus définitifs de la
    // carrière sont conservés, les acceptations repartent à zéro
    // à chaque changement de club/scénario/route.
    const jobVolunteers = {
      accepted: [], removedAccepted: [],
      askedKeys: [...((career.teamConstruction || {}).askedKeys || [])],
      refused: [...((career.teamConstruction || {}).refused || [])],
    };
    let jobPickerKey = "";
    const jobVolunteerMode = () => jobScenario.value === "mort" ||
      (jobScenario.value === "perilleux" && jobTeamMode.value === "volontaires");
    const resetJobVolunteers = (reason) => {
      const had = jobVolunteers.accepted.length + jobVolunteers.removedAccepted.length;
      jobVolunteers.accepted = [];
      jobVolunteers.removedAccepted = [];
      jobPickerKey = "";
      if (had && reason) showToast(reason);
    };
    const refreshJobTeam = () => {
      const field = document.getElementById("job-team-field");
      const info = document.getElementById("job-team-info");
      const picker = document.getElementById("job-volunteers");
      document.getElementById("job-owner-field").hidden = jobScenario.value !== "argent";
      document.getElementById("job-trophy-field").hidden = jobScenario.value !== "defi";
      if (jobScenario.value === "mort") {
        jobTeamMode.value = "volontaires";
        jobTeamMode.disabled = true;
        field.hidden = false;
        info.textContent = "Parcours de la mort : volontaires seulement, pas d'équipe authentique.";
      } else if (jobScenario.value === "perilleux") {
        jobTeamMode.disabled = false;
        field.hidden = false;
        info.textContent = jobTeamMode.value === "volontaires"
          ? "Route périlleuse avec volontaires : tu construis ton groupe, 23 maximum, 1 ou 2 gardiens."
          : "Route périlleuse authentique : effectif du club en crise, cadres en vente.";
      } else {
        jobTeamMode.value = "authentique";
        jobTeamMode.disabled = true;
        field.hidden = true;
      }
      if (!jobVolunteerMode()) {
        picker.innerHTML = "";
        jobPickerKey = "";
        return;
      }
      const league = findLeague(jobLeague.value);
      const club = league.clubs.find((c) => c.id === jobClub.value) || league.clubs[0];
      const key = `${jobScenario.value}|${league.id}|${club.id}`;
      if (jobPickerKey === key && picker.children.length) return;
      jobPickerKey = key;
      mountVolunteerPicker(picker, {
        scenarioId: jobScenario.value,
        state: jobVolunteers,
        joinedSeason: career.season,
        canRemoveAccepted: true,
        getTarget: () => {
          const l = findLeague(jobLeague.value);
          const c = l.clubs.find((x) => x.id === jobClub.value) || l.clubs[0];
          return { club: c, league: l };
        },
      });
    };
    const fillJobContract = () => {
      const league = findLeague(jobLeague.value);
      const club = league.clubs.find((c) => c.id === jobClub.value) || league.clubs[0];
      const d = contractDemandsDefault(club, league, jobScenario.value, career.managerProfile ? career.managerProfile.reputation : null);
      // Même précision exacte qu'à la création (10 k€ / 100 k€).
      document.getElementById("job-salaire").value = Math.round(d.salaireEUR / 10000) / 100;
      document.getElementById("job-annees").value = d.annees;
      document.getElementById("job-budget").value = Math.round(d.budgetGarantiEUR / 100000) / 10;
      document.getElementById("job-pouvoir").value = d.pouvoirTransferts;
      document.getElementById("job-clause").value = Math.round(d.clauseDepartEUR / 100000) / 10;
      refreshJobTeam();
    };
    const fillJobClubs = () => {
      const league = findLeague(jobLeague.value);
      jobClub.innerHTML = league.clubs.map((c) =>
        `<option value="${c.id}">${esc(c.nom)}</option>`).join("");
      fillJobContract();
    };
    const jobContextChanged = (reason) => {
      resetJobVolunteers(reason);
      fillJobContract();
    };
    jobLeague.addEventListener("change", () => {
      resetJobVolunteers("Club changé : les volontaires avaient accepté pour l'ancien projet, il faut redemander aux autres");
      fillJobClubs();
    });
    jobClub.addEventListener("change", () =>
      jobContextChanged("Club changé : les volontaires avaient accepté pour l'ancien projet, il faut redemander aux autres"));
    jobScenario.addEventListener("change", () =>
      jobContextChanged("Scénario changé : les volontaires avaient accepté pour l'ancien projet, il faut redemander aux autres"));
    jobTeamMode.addEventListener("change", () => {
      if (jobTeamMode.value !== "volontaires" && jobVolunteers.accepted.length) {
        jobVolunteers.removedAccepted = [
          ...jobVolunteers.removedAccepted,
          ...jobVolunteers.accepted.filter((r) =>
            !jobVolunteers.removedAccepted.some((x) => x.key === r.key))];
        jobVolunteers.accepted = [];
        jobPickerKey = "";
        showToast("Équipe authentique choisie : le groupe de volontaires est mis de côté");
      }
      refreshJobTeam();
    });
    fillJobClubs();
    document.getElementById("job-sim").addEventListener("click", async (event) => {
      const btn = event.currentTarget;
      if (btn.disabled) return;
      btn.disabled = true;
      career.season += 1;
      career.mercato.seasonStartPlayed = playedTotal();
      career.mercato.missionStartPlayed = playedTotal();
      renewMissions(career);
      career.world = null;
      ensureWorld();
      await persist();
      render();
      showToast("⏭️ Une saison passe sur le marché. Les clubs qui t'ont refusé ne renégocieront toujours pas.");
    });
    let jobApplying = false;
    const applyJob = async () => {
      if (jobApplying) return;
      const league = findLeague(jobLeague.value);
      const club = league.clubs.find((c) => c.id === jobClub.value);
      if (!club) { showToast("Choisis un club"); return; }
      const scenarioId = jobScenario.value;
      const volunteerMode = jobVolunteerMode();
      if (volunteerMode) {
        const validation = validateVolunteerSelection(jobVolunteers.accepted);
        if (!validation.canStart) {
          showToast(`🙋 ${validation.errors[0]}`);
          document.getElementById("job-volunteers")
            .scrollIntoView({ behavior: "smooth", block: "start" });
          return;
        }
        if (validation.warnings.length && !applyJob.warned) {
          openSheet("🙋 Base de volontaires incomplète", `
            <p class="lead">Tu peux signer avec ${validation.count} volontaires, mais la base n'est pas encore saine :</p>
            ${validation.warnings.map((w) => `<p style="margin:6px 0">⚠️ ${esc(w)}</p>`).join("")}
            <button class="btn btn-primary" id="job-vol-anyway" type="button">Signer quand même</button>
            <button class="btn btn-ghost" id="job-vol-back" type="button">Retour à la sélection</button>`);
          document.getElementById("job-vol-anyway").addEventListener("click", async () => {
            applyJob.warned = true;
            closeSheet();
            await applyJob();
            applyJob.warned = false;
          });
          document.getElementById("job-vol-back").addEventListener("click", closeSheet);
          return;
        }
      }
      const market = loadMarket();
      const key = marketKeyOf(club.id, scenarioId);
      if (market.refused.includes(key)) {
        showToast(`🚪 ${club.nom} a déjà refusé tes exigences : renégociation impossible, même après une saison simulée.`);
        return;
      }
      jobApplying = true;
      const applyBtn = document.getElementById("job-apply");
      if (applyBtn) applyBtn.disabled = true;
      try {
        const eur = (id) => Math.max(0,
          Math.round((Number(document.getElementById(id).value) || 0) * 1000000));
        const demands = {
          salaireEUR: eur("job-salaire"),
          annees: Math.max(1, Math.min(6,
            Math.round(Number(document.getElementById("job-annees").value) || 1))),
          budgetGarantiEUR: eur("job-budget"),
          pouvoirTransferts: document.getElementById("job-pouvoir").value,
          clauseDepartEUR: eur("job-clause"),
        };
        const reputation = career.managerProfile
          ? career.managerProfile.reputation : null;
        const verdict = evaluateContract({ club, league, scenarioId,
          pathId: career.pathId, demands, reputation });
        if (!verdict.accepted) {
          market.refused.push(key);
          saveMarket(market);
          showToast(`🚪 ${club.nom} refuse : ${verdict.reasons[1] || verdict.reasons[0] || "exigences trop grosses"}. Pas de renégociation avec eux.`);
          return;
        }
        if (!Array.isArray(career.clubHistory)) career.clubHistory = [];
        const previousClub = career.clubHistory[career.clubHistory.length - 1];
        if (previousClub && previousClub.toSeason === null) {
          previousClub.toSeason = career.season;
        }
        career.clubHistory.push({ clubId: club.id, clubName: club.nom,
          leagueId: league.id, fromSeason: career.season, toSeason: null });
        career.club = { name: club.nom, initials: initialsFromName(club.nom),
          color: club.couleur, leagueId: league.id, clubId: club.id };
        career.scenarioId = scenarioId;
        if (scenarioId === "defi") {
          career.trophyTarget = document.getElementById("job-trophy").value;
        }
        career.contract = { ...demands, signedSeason: career.season,
          prestige: verdict.prestige, reputation };
        career.fired = false;
        career.teamConstruction = {
          mode: volunteerMode ? "volontaires" : "authentique",
          scenarioId,
          askedKeys: [...new Set(jobVolunteers.askedKeys)],
          acceptedKeys: volunteerMode
            ? jobVolunteers.accepted.map((r) => r.key) : [],
          refused: jobVolunteers.refused,
          departedVolunteers: [],
        };
        career.squad = volunteerMode
          ? jobVolunteers.accepted.map((r) => JSON.parse(JSON.stringify(r))) : [];
        career.mercato.squadInitialized = false;
        career.mercato.budgetEUR = null;
        career.mercato.targets = [];
        career.mercato.offers = [];
        career.mercato.events = [];
        career.mercato.negotiations = {};
        career.mercato.generatedWindows = [];
        career.mercato.unavailableKeys = [];
        career.mercato.seasonStartPlayed = playedTotal();
        career.mercato.missionStartPlayed = playedTotal();
        career.mercato.fans = findScenario(scenarioId).fans;
        career.mercato.confidenceDelta = findScenario(scenarioId).confidenceDelta;
        // Nouvelle équipe : aucun rôle, relation, jalousie ni streak
        // de l'ancien vestiaire ne doit suivre.
        career.vestiaire = { ...career.vestiaire,
          favoriteKey: null, captainKey: null, fkKey: null, cornerKey: null,
          penaltyKey: null, fansFavoriteKey: null, fansFavoriteSinceRound: null,
          jealousy: 0, relations: {}, coachVoteStreak: { key: null, count: 0 },
          vrai23: [], dossardsValidatedSeason: null, setupClubId: null };
        career.owners = scenarioId === "argent"
          ? { ...defaultOwners("argent", document.getElementById("job-owner").value),
              objectives: ownerObjectives(club, league, document.getElementById("job-owner").value) }
          : null;
        career.mort = scenarioId === "mort"
          ? { active: true, departed: [], loansUsed: 0, gateTotalEUR: 0, promises: [] } : null;
        career.world = null;
        renewMissions(career);
        ensureBudget();
        ensureWorld();
        await ensureSquad();
        saveMarket({ refused: [], simulatedSeasons: 0, yearOffset: 0 });
        await persist();
        render();
        showToast(`📝 Contrat signé avec ${club.nom} ! Nouvelle équipe : choisis ton capitaine, ton préféré, tes tireurs et ton vrai 23.`);
      } finally {
        jobApplying = false;
        const btn = document.getElementById("job-apply");
        if (btn) btn.disabled = false;
      }
    };
    document.getElementById("job-apply").addEventListener("click", applyJob);
  }

}

