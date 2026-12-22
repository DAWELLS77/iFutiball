// iFutiball — module d'écran chargé à la demande (v17 découpage).
import { COACH_STYLES_TERRAIN, COACH_STYLES_HORS, findStyleTerrain, findStyleHors, OWNER_TYPES, findOwnerType, contractDemandsDefault, evaluateContract, CLUB_COLORS, CLUB_SUGGESTIONS, COACHES, DIFFICULTIES, LEAGUES, PATHS, SCENARIOS, TROPHY_TARGETS, app, career, closeSheet, clubSubLabel, coachInfoHtml, coachesByPath, createCareer, crestHtml, dataCrestHtml, ensureBudget, ensureSquad, ensureWorld, esc, findClub, findCoach, findLeague, findPath, findScenario, initialsFromName, leaguesByDivision, loadMarket, marketKeyOf, openSheet, pendingClub, persist, playstyleLabel, render, saveMarket, searchCoaches, setCareer, setPendingClub, showToast, starsLabel } from "./app.js";

function groupedStyleOptions(styles) {
  const families = [];
  for (const style of styles) {
    const family = style.famille || "Autres styles";
    let group = families.find((g) => g.family === family);
    if (!group) { group = { family, styles: [] }; families.push(group); }
    group.styles.push(style);
  }
  return families.map((group) => `<optgroup label="${esc(group.family)}">
    ${group.styles.map((st) => `<option value="${st.id}">${st.icon} ${esc(st.nom)}</option>`).join("")}
  </optgroup>`).join("");
}

export function viewCreate() {
  if (career) {
    showToast(`Tu as déjà une carrière : ${career.club.name}. Supprime-la dans Réglages pour en créer une autre.`);
    location.hash = "#/accueil"; return;
  }
  const market = loadMarket();
  let mode = "efootball"; // "efootball" | "libre"
  let color = CLUB_COLORS[0];
  let difficulty = "Pro";
  let leagueId = pendingClub ? pendingClub.leagueId : LEAGUES[0].id;
  let clubId = pendingClub ? pendingClub.clubId : null;
  const year = new Date().getFullYear();
  app.innerHTML = `
    <h1>Nouvelle carrière</h1>
    <p class="lead">Choisis un club des ligues eFootball — avec son nom du jeu, faux nom compris —
    ou crée ton club libre. Avant de signer, tu négocies ton contrat : salaire, années,
    budget garanti, pouvoir sur les transferts, clause de départ. Si le club refuse tes
    exigences, pas de renégociation avec lui : tu restes sur le marché.</p>
    ${market.refused.length || market.simulatedSeasons ? `<section class="card">
      <strong>🧳 Sur le marché des entraîneurs</strong>
      <p class="club-meta" style="margin:6px 0">${market.refused.length} club${market.refused.length > 1 ? "s ont" : " a"} refusé tes exigences (renégociation impossible avec eux).
      ${market.simulatedSeasons ? `Saisons simulées en attendant : ${market.simulatedSeasons}.` : ""}</p>
      <button class="btn btn-ghost btn-small" id="f-sim-season" type="button">⏭️ Simuler une saison sur le marché</button>
    </section>` : ""}
    <form id="create-form" class="card">
      <div class="field">
        <label for="f-manager">Ton nom de manager</label>
        <input id="f-manager" type="text" autocomplete="name" placeholder="Ex. Dawells" required>
      </div>
      <div class="field">
        <label>Ton club</label>
        <div class="segmented two" id="f-mode">
          <button type="button" data-mode="efootball" aria-pressed="true">🏆 Club eFootball</button>
          <button type="button" data-mode="libre" aria-pressed="false">✏️ Club libre</button>
        </div>
      </div>
      <div id="panel-efootball">
        <div class="field">
          <label for="f-league">Ligue</label>
          <select id="f-league">
            ${[1, 2].map((div) => leaguesByDivision(div).length ? `<optgroup label="${div === 1 ? "Premières divisions" : "Deuxièmes divisions"}">
              ${leaguesByDivision(div).map((l) => `<option value="${l.id}" ${l.id === leagueId ? "selected" : ""}>${esc(l.nom)} — ${esc(l.pays)} (${l.clubs.length} clubs)</option>`).join("")}
            </optgroup>` : "").join("")}
          </select>
        </div>
        <div class="field">
          <label for="f-club-select">Club (nom dans le jeu)</label>
          <select id="f-club-select"></select>
          <div class="hint" id="f-club-info"></div>
        </div>
      </div>
      <div id="panel-libre" hidden>
        <div class="field">
          <label for="f-club">Nom de ton club</label>
          <input id="f-club" type="text" placeholder="Ex. Mon Club FC">
          <div class="chips">${CLUB_SUGGESTIONS.map((c) => `<button type="button" class="chip" data-club="${esc(c)}">${esc(c)}</button>`).join("")}</div>
        </div>
        <div class="field">
          <label>Couleur de l'écusson</label>
          <div class="swatches" id="f-colors">
            ${CLUB_COLORS.map((c) => `<button type="button" class="swatch" data-color="${c}" style="background:${c}" aria-label="Couleur ${c}" aria-pressed="${c === color}"></button>`).join("")}
          </div>
        </div>
      </div>
      <div class="field">
        <label for="f-path">Ton parcours d'entraîneur</label>
        <select id="f-path">
          <option value="">✏️ Manager libre (toutes formations et styles)</option>
          ${PATHS.map((pp) => `<option value="${pp.id}">${pp.icon} ${esc(pp.nom)}</option>`).join("")}
        </select>
        <div class="hint" id="f-path-info">La direction te donnera des missions de saison selon ton parcours : un génie absolu reçoit des missions plus dures qu'un ancien du staff.</div>
      </div>
      <div class="field" id="f-coach-field" hidden>
        <label for="f-coach-search">Chercher un entraîneur du jeu</label>
        <input id="f-coach-search" type="search" placeholder="Ex. Guardiola, Xabi, Mourinho…">
        <label for="f-coach" style="margin-top:10px">Entraîneur (formation et style verrouillés)</label>
        <select id="f-coach"></select>
        <div class="hint" id="f-coach-info"></div>
      </div>
      <div class="field">
        <label for="f-scenario">Scénario de départ de carrière</label>
        <select id="f-scenario">
          ${SCENARIOS.map((sc) => `<option value="${sc.id}">${sc.icon} ${esc(sc.nom)}</option>`).join("")}
        </select>
        <div class="hint" id="f-scenario-info"></div>
      </div>
      <div class="field" id="f-trophy-field" hidden>
        <label for="f-trophy">Le trophée dont le club rêve</label>
        <select id="f-trophy">
          ${TROPHY_TARGETS.map((t) => `<option value="${t.id}">${esc(t.label)}</option>`).join("")}
        </select>
      </div>
      <div class="field">
        <label for="f-style-terrain">Ton style d'entraîneur sur le terrain (${COACH_STYLES_TERRAIN.length} profils)</label>
        <select id="f-style-terrain" class="style-select" aria-describedby="f-style-terrain-info">
          ${groupedStyleOptions(COACH_STYLES_TERRAIN)}
        </select>
        <div class="hint" id="f-style-terrain-info"></div>
      </div>
      <div class="field">
        <label for="f-style-hors">Ton style hors du terrain (${COACH_STYLES_HORS.length} profils)</label>
        <select id="f-style-hors" class="style-select" aria-describedby="f-style-hors-info">
          ${groupedStyleOptions(COACH_STYLES_HORS)}
        </select>
        <div class="hint" id="f-style-hors-info"></div>
      </div>
      <div class="field" id="f-owner-field" hidden>
        <label for="f-owner">Qui a racheté le club ?</label>
        <select id="f-owner">
          ${OWNER_TYPES.map((o) => `<option value="${o.id}">${o.icon} ${esc(o.nom)}</option>`).join("")}
        </select>
        <div class="hint" id="f-owner-info"></div>
      </div>
      <fieldset class="field contract-box">
        <legend>📝 Négociation de contrat</legend>
        <p class="hint" style="margin-top:0">Plus le club est prestigieux, plus les exigences et objectifs sont grands et les négociations dures.
        La carrière commence seulement si un club te donne un contrat.</p>
        <label for="f-salaire">Salaire annuel demandé (millions d'euros)</label>
        <input id="f-salaire" type="number" inputmode="decimal" min="0" step="0.1">
        <label for="f-annees" style="margin-top:10px">Années de contrat</label>
        <input id="f-annees" type="number" inputmode="numeric" min="1" max="6" step="1">
        <label for="f-budget-garanti" style="margin-top:10px">Budget mercato garanti minimum (millions d'euros)</label>
        <input id="f-budget-garanti" type="number" inputmode="decimal" min="0" step="1">
        <label for="f-pouvoir" style="margin-top:10px">Pouvoir sur les transferts</label>
        <select id="f-pouvoir">
          <option value="total">Total : je décide de tout</option>
          <option value="partage">Partagé avec la direction</option>
          <option value="direction">La direction décide, je coache</option>
        </select>
        <label for="f-clause" style="margin-top:10px">Clause de départ (millions d'euros)</label>
        <input id="f-clause" type="number" inputmode="decimal" min="0" step="1">
        <div class="hint" id="f-contract-info"></div>
        <button class="btn btn-ghost btn-small" id="f-contract-reasonable" type="button">Exigences raisonnables pour ce club</button>
      </fieldset>
      <div class="field">
        <label>Difficulté</label>
        <div class="segmented" id="f-difficulty">
          ${DIFFICULTIES.map((d) => `<button type="button" data-difficulty="${d}" aria-pressed="${d === difficulty}">${d}</button>`).join("")}
        </div>
      </div>
      <div class="field">
        <label for="f-season">Saison de départ</label>
        <select id="f-season">
          ${[year - 1, year, year + 1].map((y) => `<option value="${y}" ${y === year ? "selected" : ""}>${y}-${y + 1}</option>`).join("")}
        </select>
      </div>
      <div class="field preview">
        <div id="f-preview"></div>
        <div><strong id="f-preview-name">Ton club</strong><div class="club-meta" id="f-preview-meta">Aperçu de l'écusson</div></div>
      </div>
      <button class="btn btn-primary" type="submit">📝 Proposer mon contrat au club</button>
    </form>`;
  let pathId = "";
  let coachId = null;
  const pathSelect = document.getElementById("f-path");
  const coachField = document.getElementById("f-coach-field");
  const coachSelect = document.getElementById("f-coach");
  const coachSearch = document.getElementById("f-coach-search");
  const fillCoaches = () => {
    if (!pathId) { coachField.hidden = true; coachId = null; return; }
    coachField.hidden = false;
    const q = coachSearch.value.trim();
    let list = coachesByPath(pathId);
    if (q) {
      const found = searchCoaches(q, 60).map((c) => c.id);
      list = list.filter((c) => found.includes(c.id));
    }
    coachSelect.innerHTML = list.length
      ? list.map((c) => `<option value="${c.id}">${esc(c.nom)} — ${esc(c.formation)} · ${c.styles.map((st) => esc(playstyleLabel(st))).join("/")}</option>`).join("")
      : `<option value="">Aucun entraîneur trouvé dans ce parcours</option>`;
    if (!list.some((c) => c.id === coachId)) coachId = list.length ? list[0].id : null;
    coachSelect.value = coachId || "";
    const coach = findCoach(coachId);
    document.getElementById("f-coach-info").innerHTML = coach
      ? coachInfoHtml(coach, `${coach.resume} Formation verrouillée : ${coach.formation}. Styles du jeu : ${coach.styles.map(playstyleLabel).join(", ")}.`)
      : "";
    const managerInput = document.getElementById("f-manager");
    if (coach && (!managerInput.value.trim() || COACHES.some((c) => c.nom === managerInput.value.trim()))) {
      managerInput.value = coach.nom;
    }
  };
  pathSelect.addEventListener("change", () => {
    pathId = pathSelect.value;
    const path = findPath(pathId);
    document.getElementById("f-path-info").textContent = path
      ? path.desc
      : "La direction te donnera des missions de saison selon ton parcours : un génie absolu reçoit des missions plus dures qu'un ancien du staff.";
    fillCoaches();
  });
  coachSearch.addEventListener("input", fillCoaches);
  coachSelect.addEventListener("change", () => { coachId = coachSelect.value || null; fillCoaches(); });
  let scenarioId = "normal";
  const scenarioSelect = document.getElementById("f-scenario");
  const trophyField = document.getElementById("f-trophy-field");
  const fillScenario = () => {
    scenarioId = scenarioSelect.value;
    const sc = findScenario(scenarioId);
    document.getElementById("f-scenario-info").textContent = sc.desc;
    trophyField.hidden = scenarioId !== "defi";
    document.getElementById("f-owner-field").hidden = scenarioId !== "argent";
  };
  scenarioSelect.addEventListener("change", fillScenario);
  fillScenario();
  const clubInput = document.getElementById("f-club");
  const leagueSelect = document.getElementById("f-league");
  const clubSelect = document.getElementById("f-club-select");

  const currentDataClub = () => findClub(leagueId, clubId);
  const fillClubs = () => {
    const league = findLeague(leagueId);
    clubSelect.innerHTML = league.clubs.map((c) =>
      `<option value="${c.id}">${esc(c.nom)}${c.nomReel !== c.nom ? ` (${esc(c.nomReel)})` : ""}</option>`).join("");
    if (!league.clubs.some((c) => c.id === clubId)) clubId = league.clubs[0].id;
    clubSelect.value = clubId;
  };
  const preview = () => {
    if (mode === "efootball") {
      const found = currentDataClub();
      if (!found) return;
      document.getElementById("f-preview").innerHTML = dataCrestHtml(found.club);
      document.getElementById("f-preview-name").textContent = found.club.nom;
      document.getElementById("f-preview-meta").textContent =
        `${clubSubLabel(found.league, found.club)} · Force estimée ${starsLabel(found.club.force)}`;
      document.getElementById("f-club-info").textContent =
        clubSubLabel(found.league, found.club) + ` · Force estimée ${starsLabel(found.club.force)} (estimation, pas une note officielle)`;
    } else {
      const name = clubInput.value.trim() || "Ton club";
      document.getElementById("f-preview").innerHTML =
        crestHtml({ initials: initialsFromName(name), color, seed: name });
      document.getElementById("f-preview-name").textContent = name;
      document.getElementById("f-preview-meta").textContent = "Club libre — aperçu de l'écusson";
    }
  };
  fillClubs();
  preview();
  leagueSelect.addEventListener("change", () => { leagueId = leagueSelect.value; clubId = null; fillClubs(); preview(); });
  clubSelect.addEventListener("change", () => { clubId = clubSelect.value; preview(); });
  clubInput.addEventListener("input", preview);
  app.querySelectorAll("[data-mode]").forEach((b) =>
    b.addEventListener("click", () => {
      mode = b.dataset.mode;
      app.querySelectorAll("[data-mode]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      document.getElementById("panel-efootball").hidden = mode !== "efootball";
      document.getElementById("panel-libre").hidden = mode !== "libre";
      clubInput.required = mode === "libre";
      preview();
    }));
  app.querySelectorAll("[data-club]").forEach((b) =>
    b.addEventListener("click", () => { clubInput.value = b.dataset.club; preview(); }));
  app.querySelectorAll("[data-color]").forEach((b) =>
    b.addEventListener("click", () => {
      color = b.dataset.color;
      app.querySelectorAll("[data-color]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      preview();
    }));
  app.querySelectorAll("[data-difficulty]").forEach((b) =>
    b.addEventListener("click", () => {
      difficulty = b.dataset.difficulty;
      app.querySelectorAll("[data-difficulty]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    }));

  // Étape 10 : style d'entraîneur, propriétaires, négociation de contrat.
  const styleTerrainSelect = document.getElementById("f-style-terrain");
  const styleHorsSelect = document.getElementById("f-style-hors");
  const fillStyles = () => {
    const t = findStyleTerrain(styleTerrainSelect.value);
    const h = findStyleHors(styleHorsSelect.value);
    document.getElementById("f-style-terrain-info").textContent =
      `${t.famille || ""} · ${t.desc || ""} Effet : ${t.effet || ""}`;
    document.getElementById("f-style-hors-info").textContent =
      `${h.famille || ""} · ${h.desc || ""} Effet : ${h.effet || ""}`;
  };
  styleTerrainSelect.addEventListener("change", fillStyles);
  styleHorsSelect.addEventListener("change", fillStyles);
  fillStyles();
  const ownerSelect = document.getElementById("f-owner");
  const fillOwner = () => {
    const o = findOwnerType(ownerSelect.value);
    document.getElementById("f-owner-info").textContent =
      `${o.desc || ""} Patience de départ : ${o.patienceStart} %.`;
  };
  ownerSelect.addEventListener("change", fillOwner);
  fillOwner();
  let contractTouched = false;
  const contractClubLeague = () => {
    if (mode === "efootball") {
      const found = currentDataClub();
      if (found) return { club: found.club, league: found.league, clubId: found.club.id };
    }
    return { club: { id: null, nom: clubInput.value.trim() || "Ton club", force: 2.5 },
             league: { id: null, nom: "Club libre", division: 1 }, clubId: null };
  };
  const fillContract = (force = false) => {
    if (contractTouched && !force) return;
    const { club, league } = contractClubLeague();
    const d = contractDemandsDefault(club, league, scenarioId);
    document.getElementById("f-salaire").value = Math.round(d.salaireEUR / 100000) / 10;
    document.getElementById("f-annees").value = d.annees;
    document.getElementById("f-budget-garanti").value = Math.round(d.budgetGarantiEUR / 1000000);
    document.getElementById("f-pouvoir").value = d.pouvoirTransferts;
    document.getElementById("f-clause").value = Math.round(d.clauseDepartEUR / 1000000);
    document.getElementById("f-contract-info").textContent =
      `Exigences raisonnables pour ${club.nom} (${scenarioId === "mort" ? "budget 0 : salaire symbolique, promesses" : "selon prestige et scénario"}). Tu peux demander plus, mais un refus ferme la porte de ce club.`;
  };
  for (const id of ["f-salaire", "f-annees", "f-budget-garanti", "f-pouvoir", "f-clause"]) {
    document.getElementById(id).addEventListener("input", () => { contractTouched = true; });
    document.getElementById(id).addEventListener("change", () => { contractTouched = true; });
  }
  document.getElementById("f-contract-reasonable").addEventListener("click", () => {
    contractTouched = false; fillContract(true);
  });
  leagueSelect.addEventListener("change", () => fillContract());
  clubSelect.addEventListener("change", () => fillContract());
  scenarioSelect.addEventListener("change", () => fillContract());
  fillContract();
  const simSeasonBtn = document.getElementById("f-sim-season");
  if (simSeasonBtn) simSeasonBtn.addEventListener("click", () => {
    market.simulatedSeasons += 1;
    market.yearOffset += 1;
    saveMarket(market);
    showToast("⏭️ Une saison passe sur le marché. Les clubs qui t'ont refusé ne renégocieront toujours pas.");
    render();
  });
  document.getElementById("create-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const coach = pathId ? findCoach(coachId) : null;
    // Étape 10 : négociation de contrat. Refus = pas de renégociation
    // avec ce club, entraîneur sur le marché, carrière pas commencée.
    const { club: contractClub, league: contractLeague, clubId: contractClubId } = contractClubLeague();
    const refusedKey = marketKeyOf(contractClubId || contractClub.nom, scenarioId);
    if (market.refused.includes(refusedKey)) {
      showToast(`🚪 ${contractClub.nom} a déjà refusé tes exigences : renégociation impossible. Choisis un autre club ou simule une saison.`);
      return;
    }
    const demands = {
      salaireEUR: Math.round((Number(document.getElementById("f-salaire").value) || 0) * 1000000),
      annees: Math.max(1, Math.min(6, Number(document.getElementById("f-annees").value) || 1)),
      budgetGarantiEUR: Math.round((Number(document.getElementById("f-budget-garanti").value) || 0) * 1000000),
      pouvoirTransferts: document.getElementById("f-pouvoir").value,
      clauseDepartEUR: Math.round((Number(document.getElementById("f-clause").value) || 0) * 1000000),
    };
    const verdict = evaluateContract({
      club: contractClub, league: contractLeague, scenarioId,
      pathId: pathId || null, demands,
    });
    if (!verdict.accepted) {
      market.refused.push(refusedKey);
      saveMarket(market);
      openSheet("🚪 Contrat refusé", `
        <p class="lead"><strong>${esc(contractClub.nom)}</strong> refuse tes exigences.
        Pas de renégociation avec ce club : tu restes sur le marché des entraîneurs.</p>
        ${verdict.reasons.map((r) => `<p style="margin:6px 0">• ${esc(r)}</p>`).join("")}
        <p class="club-meta">Prestige du club : ${verdict.prestige}/100. Choisis un autre club,
        ajuste tes exigences pour lui, ou simule une saison en attendant.</p>
        <button class="btn btn-primary" id="refused-ok" type="button">Retour au marché</button>`);
      document.getElementById("refused-ok").addEventListener("click", () => { closeSheet(); render(); });
      return;
    }
    const base = {
      manager: document.getElementById("f-manager").value,
      difficulty,
      seasonStartYear: Number(document.getElementById("f-season").value) + (market.yearOffset || 0),
      pathId: pathId || null,
      coachId: coach ? coach.id : null,
      formation: coach ? coach.formation : null,
      playstyle: coach ? coach.styles[0] : null,
      scenarioId,
      trophyTarget: document.getElementById("f-trophy").value,
      coachStyle: { terrain: styleTerrainSelect.value, horsTerrain: styleHorsSelect.value },
      contract: { ...demands, signedSeason: 1, prestige: verdict.prestige },
      ownerType: ownerSelect.value,
    };
    if (mode === "efootball") {
      const found = currentDataClub();
      setCareer(createCareer({ ...base, clubName: found.club.nom, color: found.club.couleur,
        leagueId: found.league.id, clubId: found.club.id }));
    } else {
      if (!clubInput.value.trim()) { clubInput.focus(); showToast("Donne un nom à ton club"); return; }
      setCareer(createCareer({ ...base, clubName: clubInput.value, color }));
    }
    setPendingClub(null);
    saveMarket({ refused: [], simulatedSeasons: 0, yearOffset: 0 });
    ensureBudget();
    ensureWorld();
    await ensureSquad();
    await persist();
    showToast(`📝 Contrat signé avec ${career.club.name} ! Donne ton vrai 23 et tes dossards dans le Vestiaire avant de jouer.`);
    location.hash = "#/vestiaire";
  });
}

// Calendrier façon eFootball (captures de Dawells) : uniquement son
// équipe, journée par journée, logos des deux clubs, score au centre,
// « – » pour les matchs à venir. C'est le repère principal du joueur :
// calendrier → saisir le score → autres résultats → classement → top 20.
