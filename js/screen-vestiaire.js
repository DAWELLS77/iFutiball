// iFutiball — module d'écran chargé à la demande (v17 découpage).
import { findStyleTerrain, findStyleHors, findSubTactic, findSubPhilosophy, playerMatchesCoachProfile, managerIdentityHtml, coachCardHtml, findCoach, suggestedShirt, shirtCoherence, validateDossards, pickBalanced23, playerValueEUR, myClubInfo, OWNER_TYPES, defaultOwners, ownerObjectives, contractDemandsDefault, evaluateContract, applyRoleChoices, directionShirtChangeDecision, SCENARIOS, app, career, dossardsReady, ensureBudget, ensurePlayers, ensureSquad, ensureWorld, esc, findLeague, findScenario, initialsFromName, jealousyLabel, leaguesByDivision, loadMarket, marketKeyOf, persist, playedThisSeason, playedTotal, playersModule, render, renewMissions, roleBadgesHtml, saveMarket, showToast, vestiaireSummaryHtml, viewNeedCareer } from "./app.js";
import { bindPlayersRetry, playersLoadingHtml } from "./screen-players.js";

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
  const squad = [...career.squad].sort((a, b) =>
    a.pos - b.pos || (a.shirt || 99) - (b.shirt || 99) || a.name.localeCompare(b.name));
  const options = (selected) => `<option value="">— à choisir —</option>` +
    squad.map((pl) => `<option value="${esc(pl.key)}" ${pl.key === selected ? "selected" : ""}>${esc(pl.name)} (${esc(mod.POSITIONS[pl.pos].code)}${pl.age ? `, ${pl.age} ans` : ""})</option>`).join("");
  const taken = new Set(squad.map((pl) => pl.shirt).filter(Boolean));
  const freeShirtChange = playedThisSeason() === 0 || !dossardsReady();
  app.innerHTML = `
    <h1>🗳️ Vestiaire</h1>
    <p class="lead">Tes choix d'entraîneur vivent ici : joueur préféré, capitaine, tireurs,
    dossards et vrai 23. Ils peuvent créer de la jalousie — les bons résultats l'apaisent,
    les mauvais l'aggravent.</p>
    ${vestiaireSummaryHtml()}
    ${career.fired ? `<section class="card">
      <h2 style="margin-top:0">🧳 Marché des entraîneurs</h2>
      <p class="lead" style="margin-top:0">Tu as été licencié. Choisis un nouveau club et un scénario,
      négocie ton contrat. Si le club refuse, pas de renégociation avec lui : tu peux simuler une saison.</p>
      <div class="field"><label for="job-league">Ligue</label>
        <select id="job-league">${[1, 2].map((div) => `<optgroup label="${div === 1 ? "Premières divisions" : "Deuxièmes divisions"}">
          ${leaguesByDivision(div).map((l) => `<option value="${l.id}">${esc(l.nom)} — ${esc(l.pays)}</option>`).join("")}</optgroup>`).join("")}</select></div>
      <div class="field"><label for="job-club">Club</label><select id="job-club"></select></div>
      <div class="field"><label for="job-scenario">Scénario</label>
        <select id="job-scenario">${SCENARIOS.map((sc) => `<option value="${sc.id}">${sc.icon} ${esc(sc.nom)}</option>`).join("")}</select></div>
      <div class="field" id="job-owner-field" hidden><label for="job-owner">Propriétaires</label>
        <select id="job-owner">${OWNER_TYPES.map((o) => `<option value="${o.id}">${o.icon} ${esc(o.nom)}</option>`).join("")}</select></div>
      <div class="field"><label for="job-salaire">Salaire annuel demandé (M€)</label>
        <input id="job-salaire" type="number" inputmode="decimal" min="0" step="0.1"></div>
      <div class="field"><label for="job-annees">Années de contrat</label>
        <input id="job-annees" type="number" inputmode="numeric" min="1" max="6"></div>
      <div class="field"><label for="job-budget">Budget garanti minimum (M€)</label>
        <input id="job-budget" type="number" inputmode="decimal" min="0" step="1"></div>
      <div class="field"><label for="job-pouvoir">Pouvoir sur les transferts</label>
        <select id="job-pouvoir"><option value="total">Total</option><option value="partage">Partagé</option><option value="direction">Direction</option></select></div>
      <div class="field"><label for="job-clause">Clause de départ (M€)</label>
        <input id="job-clause" type="number" inputmode="decimal" min="0" step="1"></div>
      <button class="btn btn-primary" id="job-apply" type="button">📝 Proposer mon contrat</button>
      <button class="btn btn-ghost" id="job-sim" type="button">⏭️ Simuler une saison sur le marché</button>
    </section>` : ""}
    <section class="card">
      <h2 style="margin-top:0">⭐ Tes choix dans le vestiaire</h2>
      <p class="club-meta" style="margin-top:0">À refaire à chaque nouvelle équipe. Cumuler préféré + capitaine + tireurs sur le même joueur fait monter la jalousie.</p>
      <div class="field"><label for="role-favorite">⭐ Joueur préféré du coach</label>
        <select id="role-favorite">${options(v.favoriteKey)}</select></div>
      <div class="field"><label for="role-captain">©️ Capitaine</label>
        <select id="role-captain">${options(v.captainKey)}</select></div>
      <div class="field"><label for="role-fk">🎯 Tireur de coups francs</label>
        <select id="role-fk">${options(v.fkKey)}</select></div>
      <div class="field"><label for="role-corner">🚩 Tireur de corners</label>
        <select id="role-corner">${options(v.cornerKey)}</select></div>
      <div class="field"><label for="role-penalty">🥅 Tireur de penaltys</label>
        <select id="role-penalty">${options(v.penaltyKey)}</select></div>
      <button class="btn btn-primary" id="roles-save" type="button">Valider mes choix</button>
      <p class="club-meta">Jalousie actuelle : <strong>${Math.round(v.jealousy || 0)} %</strong> — ${jealousyLabel(v.jealousy || 0)}</p>
    </section>
    <h2>👕 Dossards et vrai 23</h2>
    <section class="card">
      <p class="lead" style="margin-top:0">${dossardsReady()
        ? "Vrai 23 validé pour la saison. En cours de saison, un changement de dossard passe par une demande à la direction ; au début de la saison suivante, changements libres."
        : "Impossible de commencer tes matchs avant d'avoir donné ton vrai 23, chacun avec son dossard. Chaque joueur suggère son numéro préféré, cohérent avec son poste : tu peux l'ignorer, son moral prendra un petit coup, sans gravité si l'équipe a de bons résultats. Le 10 à un défenseur ? La direction réagira."}</p>
      <div class="match-actions">
        <button class="btn btn-ghost btn-small" id="dossards-auto" type="button">✨ Remplir automatiquement (23 + numéros préférés)</button>
      </div>
      <p class="club-meta" id="dossards-count"></p>
      <p class="club-meta">Effectif complet : ${career.squad.length} joueurs. Le vrai 23 ci-dessous est ton groupe de match ; les autres restent dans l'effectif, avec un dossard unique aussi.</p>
      <div id="dossards-list">
      ${squad.map((pl) => {
        const preferred = pl.shirtPreferred || pl.shirt || suggestedShirt(pl, taken);
        const coherence = pl.shirt ? shirtCoherence(pl, pl.shirt) : null;
        const relation = Math.round(v.relations[pl.key] || 0);
        return `<div class="dossard-row" data-player="${esc(pl.key)}">
          <label class="check-row" style="flex:1">
            <input type="checkbox" data-vrai23="${esc(pl.key)}" ${(v.vrai23 || []).includes(pl.key) ? "checked" : ""}>
            <span><strong>${esc(pl.name)}</strong>
            <small class="club-meta">${esc(mod.POSITIONS[pl.pos].code)}${pl.age ? ` · ${pl.age} ans` : ""} · préfère le ${preferred} · moral ${Math.round(pl.morale ?? 55)} % · relation coach ${relation > 0 ? "+" : ""}${relation}${playerMatchesCoachProfile(career, pl) ? " · 🎯 ton profil" : ""}${roleBadgesHtml(pl)}</small></span>
          </label>
          <input type="number" inputmode="numeric" min="1" max="99" data-shirt="${esc(pl.key)}"
            value="${pl.shirt || ""}" placeholder="${preferred}" aria-label="Dossard de ${esc(pl.name)}">
          ${coherence && coherence.niveau !== "parfait" && coherence.niveau !== "coherent"
            ? `<small class="club-meta" style="flex-basis:100%">${coherence.niveau === "scandale" ? "🚨" : "👀"} ${esc(coherence.message)}</small>` : ""}
          ${dossardsReady() && !freeShirtChange
            ? `<button class="btn btn-ghost btn-small" type="button" data-shirt-request="${esc(pl.key)}">Demander à la direction</button>` : ""}
        </div>`;
      }).join("") || `<p class="club-meta">Effectif vide : recrute d'abord au mercato${career.scenarioId === "mort" ? " (volontaires, vétérans, jeunes du centre, anciens prêtés, collection en GP)" : ""}.</p>`}
      </div>
      <button class="btn btn-primary" id="dossards-validate" type="button">✅ Valider mon vrai 23 et ses dossards</button>
    </section>
    <section class="card">
      <h2 style="margin-top:0">🎭 Ton identité d'entraîneur</h2>
      ${career.coachId && findCoach(career.coachId) ? coachCardHtml(findCoach(career.coachId)) : ""}
      ${managerIdentityHtml()}
      <p style="margin:8px 0 0">Base automatique du manager :
      ${findStyleTerrain(career.coachStyle && career.coachStyle.terrain).icon}
      <strong>${esc(findStyleTerrain(career.coachStyle && career.coachStyle.terrain).nom)}</strong> ·
      ${findStyleHors(career.coachStyle && career.coachStyle.horsTerrain).icon}
      <strong>${esc(findStyleHors(career.coachStyle && career.coachStyle.horsTerrain).nom)}</strong></p>
      ${[findSubTactic(career.coachStyle && career.coachStyle.subTactic),
         findSubPhilosophy(career.coachStyle && career.coachStyle.subPhilosophy)]
        .filter((x) => x.id !== "aucune")
        .map((x) => `<p class="club-meta" style="margin:6px 0 0">${x.icon} <strong>${esc(x.nom)}</strong> — ${esc(x.effet)}</p>`).join("")}
      <p class="club-meta">Les joueurs de ton profil — base du manager ou profils ciblés par ta touche personnelle — te respectent plus, signent plus facilement et ton vote pour eux passe mieux dans le vestiaire. Ton style hors terrain et ta couche personnelle modulent la jalousie, les fans et la direction.</p>
      <div class="match-actions">
        <a class="btn btn-ghost btn-small" href="#/ceremonie">🗳️ Vote du joueur du mois</a>
        <a class="btn btn-ghost btn-small" href="#/mon-effectif">👥 Mon effectif</a>
        <a class="btn btn-ghost btn-small" href="#/mercato">🔁 Mercato</a>
      </div>
    </section>`;

  const updateCount = () => {
    const n = app.querySelectorAll("[data-vrai23]:checked").length;
    const el = document.getElementById("dossards-count");
    if (el) el.textContent = `Vrai 23 : ${n}/23 sélectionnés`;
  };
  updateCount();
  app.querySelectorAll("[data-vrai23]").forEach((c) =>
    c.addEventListener("change", updateCount));

  document.getElementById("roles-save").addEventListener("click", async () => {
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

  document.getElementById("dossards-auto").addEventListener("click", async () => {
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
    for (const pl of career.squad) {
      if (chosen.includes(pl)) continue;
      if (!pl.shirt || used.has(pl.shirt)) pl.shirt = suggestedShirt(pl, used);
      used.add(pl.shirt);
    }
    await persist();
    render();
    showToast(chosen.length >= 23
      ? "✨ Vrai 23 rempli : vérifie, puis valide."
      : `Effectif de ${chosen.length} joueurs : il en faut 23, recrute au mercato.`);
  });

  document.getElementById("dossards-validate").addEventListener("click", async () => {
    const vrai23 = [...app.querySelectorAll("[data-vrai23]:checked")]
      .map((c) => c.dataset.vrai23);
    for (const input of app.querySelectorAll("[data-shirt]")) {
      const pl = career.squad.find((x) => x.key === input.dataset.shirt);
      if (!pl) continue;
      const val = Number(input.value);
      pl.shirt = Number.isInteger(val) && val >= 1 && val <= 99 ? val : null;
    }
    const verdict = validateDossards(career.squad, vrai23);
    if (!verdict.ok) {
      await persist();
      showToast(`👕 ${verdict.errors[0] || "Vrai 23 incomplet"}`);
      render();
      return;
    }
    v.vrai23 = vrai23;
    const firstValidation = v.dossardsValidatedSeason !== career.season;
    v.dossardsValidatedSeason = career.season;
    // Moral : préférence respectée ou ignorée, 10 à un défenseur.
    let scandals = 0;
    for (const key of vrai23) {
      const pl = career.squad.find((x) => x.key === key);
      if (!pl) continue;
      if (pl.shirtPreferred && pl.shirt === pl.shirtPreferred) {
        pl.morale = Math.min(100, (pl.morale ?? 55) + 5);
      } else if (pl.shirtPreferred) {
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
      const pl = career.squad.find((x) => x.key === b.dataset.shirtRequest);
      const input = app.querySelector(`[data-shirt="${CSS.escape(pl.key)}"]`);
      const newShirt = Number(input && input.value);
      if (!Number.isInteger(newShirt) || newShirt < 1 || newShirt > 99) {
        showToast("Entre le nouveau numéro demandé"); return;
      }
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
    const fillJobClubs = () => {
      const league = findLeague(jobLeague.value);
      jobClub.innerHTML = league.clubs.map((c) =>
        `<option value="${c.id}">${esc(c.nom)}</option>`).join("");
      fillJobContract();
    };
    const fillJobContract = () => {
      const league = findLeague(jobLeague.value);
      const club = league.clubs.find((c) => c.id === jobClub.value) || league.clubs[0];
      document.getElementById("job-owner-field").hidden = jobScenario.value !== "argent";
      const d = contractDemandsDefault(club, league, jobScenario.value, career.managerProfile ? career.managerProfile.reputation : null);
      document.getElementById("job-salaire").value = Math.round(d.salaireEUR / 100000) / 10;
      document.getElementById("job-annees").value = d.annees;
      document.getElementById("job-budget").value = Math.round(d.budgetGarantiEUR / 1000000);
      document.getElementById("job-pouvoir").value = d.pouvoirTransferts;
      document.getElementById("job-clause").value = Math.round(d.clauseDepartEUR / 1000000);
    };
    jobLeague.addEventListener("change", fillJobClubs);
    jobClub.addEventListener("change", fillJobContract);
    jobScenario.addEventListener("change", fillJobContract);
    fillJobClubs();
    document.getElementById("job-sim").addEventListener("click", async () => {
      career.season += 1;
      career.mercato.seasonStartPlayed = playedTotal();
      career.mercato.missionStartPlayed = playedTotal();
      renewMissions(career);
      career.world = null;
      ensureWorld();
      await persist();
      render();
      showToast("⏭️ Une saison passe sur le marché. À toi de trouver un club.");
    });
    document.getElementById("job-apply").addEventListener("click", async () => {
      const league = findLeague(jobLeague.value);
      const club = league.clubs.find((c) => c.id === jobClub.value);
      const scenarioId = jobScenario.value;
      const market = loadMarket();
      const key = marketKeyOf(club.id, scenarioId);
      if (market.refused.includes(key)) {
        showToast(`🚪 ${club.nom} a déjà refusé tes exigences : renégociation impossible.`);
        return;
      }
      const demands = {
        salaireEUR: Math.round((Number(document.getElementById("job-salaire").value) || 0) * 1000000),
        annees: Math.max(1, Math.min(6, Number(document.getElementById("job-annees").value) || 1)),
        budgetGarantiEUR: Math.round((Number(document.getElementById("job-budget").value) || 0) * 1000000),
        pouvoirTransferts: document.getElementById("job-pouvoir").value,
        clauseDepartEUR: Math.round((Number(document.getElementById("job-clause").value) || 0) * 1000000),
      };
      const verdict = evaluateContract({ club, league, scenarioId,
        pathId: career.pathId, demands,
        reputation: career.managerProfile ? career.managerProfile.reputation : null });
      if (!verdict.accepted) {
        market.refused.push(key);
        saveMarket(market);
        showToast(`🚪 ${club.nom} refuse : ${verdict.reasons[0] || "exigences trop grosses"}. Pas de renégociation avec eux.`);
        return;
      }
      // Nouveau club : l'histoire de carrière continue, nouvelle équipe.
      // Palmarès personnel : fermer le club précédent, ouvrir le nouveau.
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
      career.contract = { ...demands, signedSeason: career.season, prestige: verdict.prestige };
      career.fired = false;
      career.squad = [];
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
      career.vestiaire = { ...career.vestiaire,
        favoriteKey: null, captainKey: null, fkKey: null, cornerKey: null,
        penaltyKey: null, fansFavoriteKey: null, vrai23: [],
        dossardsValidatedSeason: null, setupClubId: null };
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
    });
  }
}

