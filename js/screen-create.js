// iFutiball — module d'écran chargé à la demande (v17 découpage).
// Création par manager réel (Dawells, 2026-12-22) : on ne tape plus
// un nom, on choisit un manager de la base eFootball. Sa formation,
// ses styles, sa philosophie et ses profils de base sont automatiques.
// Le joueur ajoute sa sous-tactique / sous-philosophie, choisit son
// parcours après (indépendant de la réputation), et le club est
// pré-rempli sur le club actuel du manager quand la base le connaît.
import {
  CLUB_COLORS, CLUB_SUGGESTIONS, COACHES, COACH_STYLES_HORS,
  COACH_STYLES_TERRAIN, DIFFICULTIES, LEAGUES, MANAGER_FORMATIONS,
  MANAGER_PHILOSOPHIES, PATHS, PLAYSTYLES, SCENARIOS, SUB_PHILOSOPHIES,
  SUB_TACTICS, TROPHY_TARGETS, addCustomManager, allCoaches, app, career,
  closeSheet, clubSubLabel, coachAvatarHtml, coachCurrentClub, confirmSheet,
  customManagers, deleteCustomManager,
  coachProfile, contractDemandsDefault, createCareer, crestHtml,
  dataCrestHtml, ensureBudget, ensureSquad, ensureWorld, esc,
  evaluateContract, filterCoaches, findClub, findCoach, findLeague,
  findOwnerType, findPath, findScenario, findStyleHors, findStyleTerrain,
  findSubPhilosophy, findSubTactic, initialsFromName, leaguesByDivision,
  loadMarket, marketKeyOf, openSheet, pendingClub, persist, playstyleLabel,
  render, saveMarket, setCareer, setPendingClub, showToast, starsLabel,
  takeAutoBackup,
  OWNER_TYPES,
} from "./app.js";
import { mountVolunteerPicker } from "./screen-volontaires.js";
import { validateVolunteerSelection } from "./volontaires.js";

const MANAGER_LIST_CAP = 24;
let createDraft = null;

function coachForPendingClub(pending) {
  if (!pending) return null;
  return allCoaches().find((coach) => {
    const current = coachCurrentClub(coach, LEAGUES);
    return current && current.league.id === pending.leagueId &&
      current.club.id === pending.clubId;
  }) || null;
}

function defaultDraft() {
  const pendingCoach = coachForPendingClub(pendingClub);
  const coach = pendingCoach || findCoach("guardiola") || COACHES[0];
  const current = coachCurrentClub(coach, LEAGUES);
  return {
    coachId: coach.id,
    query: "",
    filterPath: "",
    filterStyle: "",
    filterLeague: "",
    subTactic: "aucune",
    subPhilosophy: "aucune",
    // Pré-rempli sur le vrai parcours du manager, modifiable ensuite :
    // le parcours de carrière reste le choix du joueur.
    pathId: coach.parcours[0],
    mode: "efootball",
    leagueId: pendingClub ? pendingClub.leagueId
      : (current ? current.league.id : LEAGUES[0].id),
    clubId: pendingClub ? pendingClub.clubId
      : (current ? current.club.id : null),
    clubName: "",
    color: CLUB_COLORS[0],
    scenarioId: "normal",
    // Joueurs volontaires (Dawells, 2026-12-22) : route périlleuse =
    // équipe authentique OU équipe avec joueurs volontaires ;
    // parcours de la mort = volontaires seulement.
    teamMode: "authentique",
    volunteers: { accepted: [], removedAccepted: [], askedKeys: [], refused: [] },
    trophyTarget: TROPHY_TARGETS[0].id,
    ownerType: OWNER_TYPES[0].id,
    difficulty: "Pro",
    season: new Date().getFullYear(),
    contract: null,
    contractTouched: false,
    pendingKey: pendingClub ? `${pendingClub.leagueId}|${pendingClub.clubId}` : "",
  };
}

// Pré-remplissage brouillon depuis un manager : parcours, club
// actuel s'il est connu, contrat à recalculer, volontaires effacés
// (ils avaient accepté pour l'ancien projet/manager). Utilisé après
// effacement d'un manager créé et en défense si le brouillon pointe
// sur un manager disparu.
function applyCoachPrefillToDraft(draft, coach) {
  draft.coachId = coach.id;
  draft.pathId = coach.parcours[0];
  const current = coachCurrentClub(coach, LEAGUES);
  if (current) {
    draft.mode = "efootball";
    draft.leagueId = current.league.id;
    draft.clubId = current.club.id;
  }
  draft.contractTouched = false;
  if (draft.volunteers) {
    draft.volunteers.accepted = [];
    draft.volunteers.removedAccepted = [];
  }
  draft.volunteerSignature = "";
}

let customManagerDraft = null;
function defaultCustomManagerDraft() {
  return {
    nom: "", nationalite: "", statut: "Manager créé par le joueur",
    parcours: "pro", formation: "4-3-3", style1: "possession", style2: "",
    philosophy: MANAGER_PHILOSOPHIES[0], philosophyCustom: "",
    baseTerrain: "milieu-createur", baseHorsTerrain: "travailleur",
    reputation: 70, currentClubLeagueId: "", currentClubId: "",
    couleur: "#087bff", resume: "", portrait: null,
  };
}
function groupedStyleOptions(styles, selected) {
  const families = [...new Set(styles.map((style) => style.famille))];
  return families.map((family) => `<optgroup label="${esc(family)}">${
    styles.filter((style) => style.famille === family).map((style) =>
      `<option value="${esc(style.id)}" ${style.id === selected ? "selected" : ""}>${style.icon} ${esc(style.nom)}</option>`).join("")
  }</optgroup>`).join("");
}
function customManagerInput(draft) {
  return {
    nom: draft.nom.trim(),
    nationalite: draft.nationalite.trim(),
    statut: draft.statut.trim() || "Manager créé par le joueur",
    parcours: [draft.parcours],
    formation: draft.formation,
    styles: [draft.style1, draft.style2].filter(Boolean),
    philosophy: draft.philosophyCustom.trim() || draft.philosophy,
    baseTerrain: draft.baseTerrain,
    baseHorsTerrain: draft.baseHorsTerrain,
    reputation: Number(draft.reputation),
    currentClubLeagueId: draft.currentClubLeagueId || null,
    currentClubId: draft.currentClubId || null,
    couleur: draft.couleur,
    resume: draft.resume.trim(),
    portrait: draft.portrait,
  };
}
function customManagerSummaryHtml(input) {
  const path = findPath(input.parcours[0]);
  const styleT = findStyleTerrain(input.baseTerrain);
  const styleH = findStyleHors(input.baseHorsTerrain);
  const league = input.currentClubLeagueId ? findLeague(input.currentClubLeagueId) : null;
  const club = league && input.currentClubId ? findClub(league.id, input.currentClubId) : null;
  const preview = { ...input, id: "custom-preview", custom: true, locked: true };
  return `<div class="manager-selected-head">
      ${coachAvatarHtml(preview, 84)}
      <div><strong>${esc(input.nom)}</strong>
        <span class="manager-reputation">Réputation ${input.reputation}/100</span>
        <div class="club-meta">${esc(input.nationalite || "Non renseignée")} · ${esc(input.statut)}<br>
        ${path ? `${path.icon} ${esc(path.nom)}` : ""}</div></div>
    </div>
    ${input.resume ? `<p class="club-meta">${esc(input.resume)}</p>` : ""}
    <div class="manager-auto-grid">
      <div><span>🔒 Formation / tactique</span><strong>${esc(input.formation)}</strong></div>
      <div><span>🔒 Styles eFootball</span><strong>${input.styles.map((st) => esc(playstyleLabel(st))).join(" · ")}</strong></div>
      <div><span>🧠 Philosophie</span><strong>${esc(input.philosophy)}</strong></div>
      <div><span>🎯 Profil de joueur préféré</span><strong>${styleT.icon} ${esc(styleT.nom)}</strong><small>${esc(styleT.effet)}</small></div>
      <div><span>👥 Style hors terrain</span><strong>${styleH.icon} ${esc(styleH.nom)}</strong><small>${esc(styleH.effet)}</small></div>
      <div><span>🏟️ Club actuel</span><strong>${club ? esc(club.club.nom) : "Aucun club actuel"}</strong>
      <small>${club ? `${esc(club.league.nom)} · pré-rempli à la création, modifiable` : "Le club de carrière se choisira librement"}</small></div>
      <div><span>📷 Portrait</span><strong>${input.portrait ? "Portrait personnalisé local" : "Avatar initiales + couleur"}</strong>
      <small>Conservé sur cet appareil et dans l'export de carrière</small></div>
    </div>`;
}

// Création d'un manager personnalisé : toutes les options des managers
// de la base, récapitulatif obligatoire, puis verrouillage définitif.
// Aucune modification possible ensuite ; seulement l'effacement avec code.
export function openCustomManagerSheet(onCreated) {
  if (!customManagerDraft) customManagerDraft = defaultCustomManagerDraft();
  const draft = customManagerDraft;
  const leagueOptions = LEAGUES.map((league) =>
    `<option value="${esc(league.id)}" ${league.id === draft.currentClubLeagueId ? "selected" : ""}>${esc(league.nom)} — ${esc(league.pays)}</option>`).join("");
  openSheet("⭐ Créer mon manager personnalisé", `
    <p class="lead">Prends ton temps : après le récapitulatif et ta confirmation,
    ce manager sera <strong>définitif et impossible à modifier</strong>. Tu pourras
    seulement l'effacer, avec le code de confirmation.</p>
    <form id="custom-manager-form">
      <div class="field"><label for="cm-nom">Nom du manager *</label>
        <input id="cm-nom" type="text" maxlength="40" value="${esc(draft.nom)}" placeholder="Ex. Dawells le Stratège" autocomplete="off"></div>
      <div class="field"><label for="cm-nationalite">Nationalité</label>
        <input id="cm-nationalite" type="text" maxlength="40" value="${esc(draft.nationalite)}" placeholder="Ex. Haïti" autocomplete="off"></div>
      <div class="field"><label for="cm-statut">Statut</label>
        <input id="cm-statut" type="text" maxlength="80" value="${esc(draft.statut)}" autocomplete="off"></div>
      <div class="field"><label for="cm-parcours">Parcours</label>
        <select id="cm-parcours">${PATHS.map((pp) => `<option value="${pp.id}" ${pp.id === draft.parcours ? "selected" : ""}>${pp.icon} ${esc(pp.nom)}</option>`).join("")}</select></div>
      <div class="field"><label for="cm-formation">Formation / tactique principale</label>
        <select id="cm-formation">${MANAGER_FORMATIONS.map((f) => `<option value="${esc(f)}" ${f === draft.formation ? "selected" : ""}>${esc(f)}</option>`).join("")}</select></div>
      <div class="field"><label for="cm-style1">Style eFootball principal</label>
        <select id="cm-style1">${Object.entries(PLAYSTYLES).map(([id, label]) => `<option value="${id}" ${id === draft.style1 ? "selected" : ""}>${esc(label)}</option>`).join("")}</select></div>
      <div class="field"><label for="cm-style2">Style eFootball secondaire (optionnel)</label>
        <select id="cm-style2"><option value="">Aucun</option>${Object.entries(PLAYSTYLES).map(([id, label]) => `<option value="${id}" ${id === draft.style2 ? "selected" : ""}>${esc(label)}</option>`).join("")}</select></div>
      <div class="field"><label for="cm-philosophy">Philosophie</label>
        <select id="cm-philosophy">${MANAGER_PHILOSOPHIES.map((text) => `<option value="${esc(text)}" ${text === draft.philosophy ? "selected" : ""}>${esc(text)}</option>`).join("")}</select></div>
      <div class="field"><label for="cm-philosophy-custom">Ou ta philosophie personnelle (remplace le choix ci-dessus)</label>
        <input id="cm-philosophy-custom" type="text" maxlength="160" value="${esc(draft.philosophyCustom)}" placeholder="Ex. Presser haut, jouer vite, ne jamais reculer" autocomplete="off"></div>
      <div class="field"><label for="cm-terrain">Style terrain — profil de joueur préféré</label>
        <select id="cm-terrain" class="style-select">${groupedStyleOptions(COACH_STYLES_TERRAIN, draft.baseTerrain)}</select>
        <div class="hint" id="cm-terrain-info"></div></div>
      <div class="field"><label for="cm-hors">Style hors terrain</label>
        <select id="cm-hors" class="style-select">${groupedStyleOptions(COACH_STYLES_HORS, draft.baseHorsTerrain)}</select>
        <div class="hint" id="cm-hors-info"></div></div>
      <div class="field"><label for="cm-reputation">Réputation : <strong id="cm-reputation-value">${draft.reputation}/100</strong></label>
        <input id="cm-reputation" type="range" min="40" max="100" step="1" value="${draft.reputation}">
        <div class="hint">Elle sert à l'affichage et à la négociation de contrat. Aucun bonus sportif : le jeu reste neutre.</div></div>
      <div class="field"><label for="cm-league">Club actuel (optionnel)</label>
        <select id="cm-league"><option value="">Aucun club actuel</option>${leagueOptions}</select></div>
      <div class="field" id="cm-club-field" ${draft.currentClubLeagueId ? "" : "hidden"}><label for="cm-club">Club</label>
        <select id="cm-club"></select>
        <div class="hint">Pré-rempli à la création de carrière, toujours modifiable avant signature.</div></div>
      <div class="field"><label for="cm-resume">Présentation / résumé</label>
        <input id="cm-resume" type="text" maxlength="240" value="${esc(draft.resume)}" placeholder="Ex. Ancien capitaine devenu entraîneur exigeant" autocomplete="off"></div>
      <div class="field"><label>Couleur de l'avatar</label>
        <div class="swatches" id="cm-colors">${CLUB_COLORS.map((c) => `<button type="button" class="swatch" data-cm-color="${c}" style="background:${c}" aria-label="Couleur ${c}" aria-pressed="${c === draft.couleur}"></button>`).join("")}</div></div>
      <div class="field"><label>Portrait personnalisé (optionnel, image locale)</label>
        <div class="custom-manager-portrait">
          <span id="cm-portrait-preview">${coachAvatarHtml({ ...customManagerInput(draft), id: "custom-preview", custom: true }, 72)}</span>
          <button class="btn btn-ghost btn-small" id="cm-portrait" type="button">📷 ${draft.portrait ? "Changer le portrait" : "Mettre un portrait"}</button>
        </div>
        <div class="hint">Recadré en carré 256 px, gardé sur ton téléphone, inclus dans la sauvegarde/export. Jamais envoyé sur un serveur.</div></div>
      <div class="hint deletion-code-error" id="cm-error" aria-live="polite"></div>
      <button class="btn btn-primary" type="submit">Voir le récapitulatif avant validation définitive</button>
      <button class="btn btn-ghost" id="cm-cancel" type="button">Annuler</button>
    </form>`);
  const $ = (id) => document.getElementById(id);
  const read = () => {
    draft.nom = $("cm-nom").value;
    draft.nationalite = $("cm-nationalite").value;
    draft.statut = $("cm-statut").value;
    draft.parcours = $("cm-parcours").value;
    draft.formation = $("cm-formation").value;
    draft.style1 = $("cm-style1").value;
    draft.style2 = $("cm-style2").value === draft.style1 ? "" : $("cm-style2").value;
    draft.philosophy = $("cm-philosophy").value;
    draft.philosophyCustom = $("cm-philosophy-custom").value;
    draft.baseTerrain = $("cm-terrain").value;
    draft.baseHorsTerrain = $("cm-hors").value;
    draft.reputation = Number($("cm-reputation").value);
    draft.currentClubLeagueId = $("cm-league").value;
    draft.currentClubId = draft.currentClubLeagueId ? $("cm-club").value : "";
    draft.resume = $("cm-resume").value;
  };
  const fillClubs = () => {
    const league = findLeague(draft.currentClubLeagueId);
    $("cm-club-field").hidden = !league;
    if (!league) { draft.currentClubId = ""; return; }
    if (!league.clubs.some((c) => c.id === draft.currentClubId)) draft.currentClubId = league.clubs[0].id;
    $("cm-club").innerHTML = league.clubs.map((c) =>
      `<option value="${esc(c.id)}" ${c.id === draft.currentClubId ? "selected" : ""}>${esc(c.nom)}${c.nomReel !== c.nom ? ` (${esc(c.nomReel)})` : ""}</option>`).join("");
  };
  const fillStyleInfo = () => {
    const t = findStyleTerrain(draft.baseTerrain);
    const h = findStyleHors(draft.baseHorsTerrain);
    $("cm-terrain-info").textContent = `${t.desc} Effet : ${t.effet}`;
    $("cm-hors-info").textContent = `${h.desc} Effet : ${h.effet}`;
  };
  fillClubs(); fillStyleInfo();
  const syncStyle2 = () => {
    if ($("cm-style2").value && $("cm-style2").value === $("cm-style1").value) {
      $("cm-style2").value = "";
      showToast("Style secondaire retiré : c'est déjà ton style principal");
    }
  };
  $("cm-style1").addEventListener("change", syncStyle2);
  $("cm-style2").addEventListener("change", syncStyle2);
  $("cm-league").addEventListener("change", () => { read(); draft.currentClubId = ""; fillClubs(); });
  $("cm-club").addEventListener("change", read);
  $("cm-terrain").addEventListener("change", () => { read(); fillStyleInfo(); });
  $("cm-hors").addEventListener("change", () => { read(); fillStyleInfo(); });
  $("cm-reputation").addEventListener("input", () => {
    draft.reputation = Number($("cm-reputation").value);
    $("cm-reputation-value").textContent = `${draft.reputation}/100`;
  });
  document.querySelectorAll("[data-cm-color]").forEach((b) => b.addEventListener("click", () => {
    draft.couleur = b.dataset.cmColor;
    document.querySelectorAll("[data-cm-color]").forEach((x) =>
      x.setAttribute("aria-pressed", String(x === b)));
    if (!draft.portrait) $("cm-portrait-preview").innerHTML =
      coachAvatarHtml({ ...customManagerInput(draft), id: "custom-preview", custom: true }, 72);
  }));
  $("cm-portrait").addEventListener("click", () => {
    read();
    const input = document.createElement("input");
    input.type = "file"; input.accept = "image/*";
    input.addEventListener("change", async () => {
      const file = input.files[0];
      if (!file) return;
      try {
        const mod = await import("./screen-players.js");
        draft.portrait = await mod.processPortraitImage(file);
        $("cm-portrait-preview").innerHTML =
          coachAvatarHtml({ ...customManagerInput(draft), id: "custom-preview", custom: true }, 72);
        $("cm-portrait").textContent = "📷 Changer le portrait";
        showToast("Portrait du manager prêt 📷");
      } catch (_) { showToast("Image illisible, essaie une autre photo"); }
    });
    input.click();
  });
  $("cm-cancel").addEventListener("click", closeSheet);
  $("custom-manager-form").addEventListener("submit", (e) => {
    e.preventDefault(); read();
    const input = customManagerInput(draft);
    if (input.nom.length < 2) {
      $("cm-error").textContent = "Donne un nom d'au moins 2 lettres à ton manager.";
      $("cm-nom").focus(); return;
    }
    openSheet("⚠️ Récapitulatif — validation définitive", `
      <p class="lead"><strong>Après confirmation, ce manager ne pourra plus être modifié.</strong>
      Ni le nom, ni la formation, ni la philosophie, ni les styles, ni le parcours,
      ni le club actuel, ni la réputation, ni le portrait. Vérifie tout maintenant.
      Il pourra seulement être effacé, avec le code de confirmation.</p>
      <section class="manager-selected">${customManagerSummaryHtml(input)}</section>
      <label class="custom-manager-lock-confirm">
        <input id="cm-lock-check" type="checkbox">
        <span>Je comprends : je crée ce manager définitivement et je ne pourrai plus le modifier.</span>
      </label>
      <button class="btn btn-primary" id="cm-confirm" type="button" disabled>🔒 Je confirme, créer définitivement</button>
      <button class="btn btn-ghost" id="cm-back" type="button">Retour, je veux encore modifier</button>`);
    const check = document.getElementById("cm-lock-check");
    const confirm = document.getElementById("cm-confirm");
    check.addEventListener("change", () => { confirm.disabled = !check.checked; });
    document.getElementById("cm-back").addEventListener("click", () => openCustomManagerSheet(onCreated));
    confirm.addEventListener("click", async () => {
      if (!check.checked) return;
      confirm.disabled = true;
      try {
        const manager = await addCustomManager(input);
        customManagerDraft = null;
        closeSheet();
        showToast(`⭐ ${manager.nom} rejoint tes managers, verrouillé 🔒`);
        if (onCreated) onCreated(manager);
      } catch (_) {
        confirm.disabled = false;
        showToast("Impossible d'enregistrer ce manager sur cet appareil");
      }
    });
  });
}

export function viewCustomManager() {
  app.innerHTML = `
    <h1>⭐ Mon manager personnalisé</h1>
    <p class="lead">Crée un manager avec les mêmes options que les ${COACHES.length} managers
    de la base. Après le récapitulatif et ta confirmation, il sera définitif :
    impossible à modifier, seulement effaçable avec le code de confirmation.
    Il rejoindra la liste des managers choisissables pour une nouvelle carrière.</p>
    ${customManagers.length ? `<section class="card"><h2 style="margin-top:0">Tes managers créés (${customManagers.length})</h2>
      ${customManagers.map((coach) => `<article class="coach-row">${coachAvatarHtml(coach, 52)}
        <div><strong>${esc(coach.nom)}</strong> <span class="manager-custom-badge">⭐ créé par toi · verrouillé</span>
        <div class="club-meta">🔒 ${esc(coach.formation)} · ${coach.styles.map((st) => esc(playstyleLabel(st))).join(" · ")} · réputation ${coach.reputation}/100</div></div>
        <button class="btn btn-ghost btn-small" type="button" data-delete-custom-manager="${esc(coach.id)}">Effacer</button>
      </article>`).join("")}</section>` : ""}
    <button class="btn btn-primary" id="custom-manager-open" type="button">⭐ Créer mon manager personnalisé</button>
    <a class="btn btn-ghost" href="#/entraineurs">Voir tous les entraîneurs</a>`;
  document.getElementById("custom-manager-open").addEventListener("click", () =>
    openCustomManagerSheet(() => render()));
  app.querySelectorAll("[data-delete-custom-manager]").forEach((b) =>
    b.addEventListener("click", () => {
      const coach = customManagers.find((c) => c.id === b.dataset.deleteCustomManager);
      if (!coach) return;
      confirmSheet("Effacer ce manager créé ?",
        `${coach.nom} sera retiré de ta liste de managers choisissables. Une carrière en cours qui l'incarne gardera son identité verrouillée. Cette action est définitive.`,
        async () => {
          // Filet joueur : sauvegarde avant effacement, annulation
          // si elle échoue (jamais détruire sans filet).
          const backup = await takeAutoBackup("avant-effacement-manager");
          if (!backup.ok) {
            closeSheet();
            showToast("Effacement annulé : sauvegarde automatique impossible (stockage plein ?). Exporte tes données d'abord.");
            return;
          }
          if (await deleteCustomManager(coach.id)) {
            if (createDraft && createDraft.coachId === coach.id) {
              applyCoachPrefillToDraft(createDraft,
                findCoach("guardiola") || COACHES[0]);
            }
            closeSheet(); render(); showToast(`${coach.nom} effacé`);
          } else showToast("Effacement impossible sur cet appareil");
        }, "Oui, effacer ce manager");
    }));
}


function optionList(items, selected) {
  return items.map((item) =>
    `<option value="${esc(item.id)}" ${item.id === selected ? "selected" : ""}>${item.icon} ${esc(item.nom)}</option>`
  ).join("");
}

export function viewCreate() {
  if (career) {
    showToast(`Tu as déjà une carrière : ${career.club.name}. Supprime-la dans Réglages pour en créer une autre.`);
    location.hash = "#/accueil"; return;
  }
  const market = loadMarket();
  if (!createDraft) createDraft = defaultDraft();
  const draft = createDraft;
  // Arrivée depuis les ligues avec un club choisi : il gagne sur le
  // brouillon, sans effacer le manager déjà sélectionné.
  const pendingKey = pendingClub ? `${pendingClub.leagueId}|${pendingClub.clubId}` : "";
  if (pendingClub && pendingKey !== draft.pendingKey) {
    draft.pendingKey = pendingKey;
    draft.mode = "efootball";
    draft.leagueId = pendingClub.leagueId;
    draft.clubId = pendingClub.clubId;
    draft.contractTouched = false;
    if (draft.volunteers) {
      draft.volunteers.accepted = [];
      draft.volunteers.removedAccepted = [];
    }
    draft.volunteerSignature = "";
  }
  if (!draft.volunteers) {
    draft.volunteers = { accepted: [], removedAccepted: [], askedKeys: [], refused: [] };
  }
  if (!draft.teamMode) draft.teamMode = "authentique";
  // Défense brouillon : manager effacé depuis un autre écran,
  // saison hors options affichées, scénario/mode inconnus. Sans ça,
  // l'écran affiche un manager/une saison et en soumet un autre.
  if (!findCoach(draft.coachId)) {
    applyCoachPrefillToDraft(draft, findCoach("guardiola") || COACHES[0]);
  }
  if (!SCENARIOS.some((sc) => sc.id === draft.scenarioId)) draft.scenarioId = "normal";
  if (!["efootball", "libre"].includes(draft.mode)) draft.mode = "efootball";
  const currentYear = new Date().getFullYear();
  if (![currentYear - 1, currentYear, currentYear + 1].includes(draft.season)) {
    draft.season = currentYear;
  }
  if (!findLeague(draft.leagueId)) {
    draft.leagueId = LEAGUES[0].id;
    draft.clubId = null;
  }
  const year = new Date().getFullYear();
  const mappedLeagueIds = [...new Set(allCoaches()
    .map((coach) => coachCurrentClub(coach, LEAGUES))
    .filter(Boolean).map((current) => current.league.id))];
  const mappedLeagues = LEAGUES.filter((league) => mappedLeagueIds.includes(league.id));

  app.innerHTML = `
    <h1>Nouvelle carrière</h1>
    <p class="lead">Choisis le manager que tu incarnes, comme dans eFootball :
    un des ${COACHES.length} managers réels de la base, ou ton manager personnalisé créé.
    La carrière portera son nom, sa formation et sa philosophie sont automatiques.
    Ajoute ta touche personnelle, choisis ton parcours, puis ton club — pré-rempli
    sur son club actuel quand il est connu — et négocie ton contrat.</p>
    ${market.refused.length || market.simulatedSeasons ? `<section class="card">
      <strong>🧳 Sur le marché des entraîneurs</strong>
      <p class="club-meta" style="margin:6px 0">${market.refused.length} club${market.refused.length > 1 ? "s ont" : " a"} refusé tes exigences (renégociation impossible avec eux).
      ${market.simulatedSeasons ? `Saisons simulées en attendant : ${market.simulatedSeasons}.` : ""}</p>
      <button class="btn btn-ghost btn-small" id="f-sim-season" type="button">⏭️ Simuler une saison sur le marché</button>
    </section>` : ""}
    <form id="create-form" class="card">
      <h2 class="create-step">1. Ton manager</h2>
      <div class="manager-create-row">
        <button class="btn btn-ghost" id="f-create-custom-manager" type="button">⭐ Créer mon manager personnalisé</button>
        <span class="club-meta">${customManagers.length
          ? `${customManagers.length} manager${customManagers.length > 1 ? "s" : ""} créé${customManagers.length > 1 ? "s" : ""} par toi dans la liste, verrouillé${customManagers.length > 1 ? "s" : ""}.`
          : "Mêmes options que la base, portrait local possible, verrouillé après récapitulatif."}</span>
      </div>
      <div class="field">
        <label for="f-manager-search">Chercher parmi les ${COACHES.length} managers de la base${customManagers.length ? ` + ${customManagers.length} créé${customManagers.length > 1 ? "s" : ""}` : ""}</label>
        <input id="f-manager-search" type="search" placeholder="Ex. Guardiola, Mourinho, possession, Arsenal…"
          value="${esc(draft.query)}" autocomplete="off">
      </div>
      <div class="manager-filters">
        <div class="field">
          <label for="f-filter-path">Vrai parcours</label>
          <select id="f-filter-path">
            <option value="">Tous les parcours</option>
            ${PATHS.map((pp) => `<option value="${pp.id}" ${pp.id === draft.filterPath ? "selected" : ""}>${pp.icon} ${esc(pp.nom)}</option>`).join("")}
          </select>
        </div>
        <div class="field">
          <label for="f-filter-style">Style eFootball</label>
          <select id="f-filter-style">
            <option value="">Tous les styles</option>
            ${Object.entries(PLAYSTYLES).map(([id, label]) =>
              `<option value="${id}" ${id === draft.filterStyle ? "selected" : ""}>${esc(label)}</option>`).join("")}
          </select>
        </div>
        <div class="field">
          <label for="f-filter-league">Championnat du club actuel</label>
          <select id="f-filter-league">
            <option value="">Tous les championnats</option>
            ${mappedLeagues.map((league) =>
              `<option value="${league.id}" ${league.id === draft.filterLeague ? "selected" : ""}>${esc(league.nom)} — ${esc(league.pays)}</option>`).join("")}
            <option value="__sans-club" ${draft.filterLeague === "__sans-club" ? "selected" : ""}>Sélections / sans club actuel dans la base</option>
          </select>
        </div>
      </div>
      <p class="club-meta" id="f-manager-count" aria-live="polite"></p>
      <div id="f-manager-list" class="manager-list" role="listbox" aria-label="Managers disponibles"></div>
      <section class="manager-selected" id="f-manager-selected" aria-live="polite"></section>

      <h2 class="create-step">2. Ta touche personnelle</h2>
      <p class="club-meta">La base du manager reste verrouillée. Tu ajoutes une couche à toi,
      avec des effets légers sur le recrutement, le vestiaire, les fans et la direction.</p>
      <div class="field">
        <label for="f-sub-tactic">Ta sous-tactique</label>
        <select id="f-sub-tactic" class="style-select">${optionList(SUB_TACTICS, draft.subTactic)}</select>
        <div class="hint" id="f-sub-tactic-info"></div>
      </div>
      <div class="field">
        <label for="f-sub-philosophy">Ta sous-philosophie</label>
        <select id="f-sub-philosophy" class="style-select">${optionList(SUB_PHILOSOPHIES, draft.subPhilosophy)}</select>
        <div class="hint" id="f-sub-philosophy-info"></div>
      </div>

      <h2 class="create-step">3. Ton parcours de carrière</h2>
      <div class="field">
        <label for="f-path">Parcours choisi après le manager</label>
        <select id="f-path">
          ${PATHS.map((pp) => `<option value="${pp.id}" ${pp.id === draft.pathId ? "selected" : ""}>${pp.icon} ${esc(pp.nom)}</option>`).join("")}
        </select>
        <div class="hint" id="f-path-info"></div>
      </div>

      <h2 class="create-step">4. Ton club</h2>
      <div class="field">
        <label>Club</label>
        <div class="segmented two" id="f-mode">
          <button type="button" data-mode="efootball" aria-pressed="${draft.mode === "efootball"}">🏆 Club eFootball</button>
          <button type="button" data-mode="libre" aria-pressed="${draft.mode === "libre"}">✏️ Club libre</button>
        </div>
        <div class="hint" id="f-club-prefill-info"></div>
      </div>
      <div id="panel-efootball" ${draft.mode !== "efootball" ? "hidden" : ""}>
        <div class="field">
          <label for="f-league">Ligue</label>
          <select id="f-league">
            ${[1, 2].map((div) => leaguesByDivision(div).length ? `<optgroup label="${div === 1 ? "Premières divisions" : "Deuxièmes divisions"}">
              ${leaguesByDivision(div).map((l) => `<option value="${l.id}" ${l.id === draft.leagueId ? "selected" : ""}>${esc(l.nom)} — ${esc(l.pays)} (${l.clubs.length} clubs)</option>`).join("")}
            </optgroup>` : "").join("")}
          </select>
        </div>
        <div class="field">
          <label for="f-club-select">Club (nom dans le jeu)</label>
          <select id="f-club-select"></select>
          <div class="hint" id="f-club-info"></div>
        </div>
      </div>
      <div id="panel-libre" ${draft.mode !== "libre" ? "hidden" : ""}>
        <div class="field">
          <label for="f-club">Nom de ton club</label>
          <input id="f-club" type="text" placeholder="Ex. Mon Club FC" value="${esc(draft.clubName)}">
          <div class="chips">${CLUB_SUGGESTIONS.map((c) => `<button type="button" class="chip" data-club="${esc(c)}">${esc(c)}</button>`).join("")}</div>
        </div>
        <div class="field">
          <label>Couleur de l'écusson</label>
          <div class="swatches" id="f-colors">
            ${CLUB_COLORS.map((c) => `<button type="button" class="swatch" data-color="${c}" style="background:${c}" aria-label="Couleur ${c}" aria-pressed="${c === draft.color}"></button>`).join("")}
          </div>
        </div>
      </div>
      <div class="field">
        <label for="f-scenario">Scénario de départ de carrière</label>
        <select id="f-scenario">
          ${SCENARIOS.map((sc) => `<option value="${sc.id}" ${sc.id === draft.scenarioId ? "selected" : ""}>${sc.icon} ${esc(sc.nom)}</option>`).join("")}
        </select>
        <div class="hint" id="f-scenario-info"></div>
      </div>
      <div class="field" id="f-trophy-field" ${draft.scenarioId !== "defi" ? "hidden" : ""}>
        <label for="f-trophy">Le trophée dont le club rêve</label>
        <select id="f-trophy">
          ${TROPHY_TARGETS.map((t) => `<option value="${t.id}" ${t.id === draft.trophyTarget ? "selected" : ""}>${esc(t.label)}</option>`).join("")}
        </select>
      </div>
      <div class="field" id="f-owner-field" ${draft.scenarioId !== "argent" ? "hidden" : ""}>
        <label for="f-owner">Qui a racheté le club ?</label>
        <select id="f-owner">${optionList(OWNER_TYPES, draft.ownerType)}</select>
        <div class="hint" id="f-owner-info"></div>
      </div>
      <div class="field" id="f-team-field">
        <label>Ton équipe de départ</label>
        <div id="f-team-choice"></div>
        <div class="hint" id="f-team-info"></div>
        <div id="f-volunteers"></div>
      </div>

      <h2 class="create-step">5. Ton contrat</h2>
      <fieldset class="field contract-box">
        <legend>📝 Négociation de contrat</legend>
        <p class="hint" style="margin-top:0">Plus le club est prestigieux, plus les exigences et objectifs sont grands et les négociations dures.
        Ta réputation de manager compte aussi. La carrière commence seulement si un club te donne un contrat.</p>
        <label for="f-salaire">Salaire annuel demandé (millions d'euros)</label>
        <input id="f-salaire" type="number" inputmode="decimal" min="0" step="0.01">
        <label for="f-annees" style="margin-top:10px">Années de contrat</label>
        <input id="f-annees" type="number" inputmode="numeric" min="1" max="6" step="1">
        <label for="f-budget-garanti" style="margin-top:10px">Budget mercato garanti minimum (millions d'euros)</label>
        <input id="f-budget-garanti" type="number" inputmode="decimal" min="0" step="0.1">
        <label for="f-pouvoir" style="margin-top:10px">Pouvoir sur les transferts</label>
        <select id="f-pouvoir">
          <option value="total">Total : je décide de tout</option>
          <option value="partage">Partagé avec la direction</option>
          <option value="direction">La direction décide, je coache</option>
        </select>
        <label for="f-clause" style="margin-top:10px">Clause de départ (millions d'euros)</label>
        <input id="f-clause" type="number" inputmode="decimal" min="0" step="0.1">
        <div class="hint" id="f-contract-info"></div>
        <button class="btn btn-ghost btn-small" id="f-contract-reasonable" type="button">Exigences raisonnables pour ce club et ce manager</button>
      </fieldset>
      <div class="field">
        <label>Difficulté</label>
        <div class="segmented" id="f-difficulty">
          ${DIFFICULTIES.map((d) => `<button type="button" data-difficulty="${d}" aria-pressed="${d === draft.difficulty}">${d}</button>`).join("")}
        </div>
      </div>
      <div class="field">
        <label for="f-season">Saison de départ</label>
        <select id="f-season">
          ${[year - 1, year, year + 1].map((y) => `<option value="${y}" ${y === draft.season ? "selected" : ""}>${y}-${y + 1}</option>`).join("")}
        </select>
      </div>
      <div class="field preview">
        <div id="f-preview"></div>
        <div><strong id="f-preview-name">Ton club</strong><div class="club-meta" id="f-preview-meta">Aperçu de l'écusson</div></div>
      </div>
      <button class="btn btn-primary" id="f-submit" type="submit">📝 Proposer mon contrat au club</button>
    </form>`;

  const $ = (id) => document.getElementById(id);
  const selectedCoach = () => findCoach(draft.coachId) || COACHES[0];
  const selectedProfile = () => coachProfile(selectedCoach(), LEAGUES);
  const currentDataClub = () => findClub(draft.leagueId, draft.clubId);

  const fillSelectedManager = () => {
    const coach = selectedCoach();
    const profile = selectedProfile();
    const current = coachCurrentClub(coach, LEAGUES);
    const styleT = findStyleTerrain(profile.baseTerrain);
    const styleH = findStyleHors(profile.baseHorsTerrain);
    const realPaths = coach.parcours.map((id) => findPath(id)).filter(Boolean);
    $("f-manager-selected").innerHTML = `
      <div class="manager-selected-head">
        ${coachAvatarHtml(coach, 72)}
        <div>
          <strong>${esc(coach.nom)}</strong>${coach.custom ? ` <span class="manager-custom-badge">⭐ créé par toi · verrouillé</span>` : ""}
          <span class="manager-reputation">Réputation ${profile.reputation}/100 · ${esc(profile.reputationLabel)}</span>
          <div class="club-meta">${esc(coach.nationalite)} · ${esc(coach.statut)}<br>
          Vrai parcours : ${realPaths.map((pp) => `${pp.icon} ${esc(pp.nom)}`).join(" · ")}</div>
        </div>
      </div>
      <p class="club-meta">${esc(coach.resume)}</p>
      <div class="manager-auto-grid">
        <div><span>🔒 Formation automatique</span><strong>${esc(coach.formation)}</strong></div>
        <div><span>🔒 Styles eFootball</span><strong>${coach.styles.map((st) => esc(playstyleLabel(st))).join(" · ")}</strong></div>
        <div><span>🧠 Philosophie automatique</span><strong>${esc(profile.philosophy)}</strong></div>
        <div><span>🎯 Profil de joueur préféré</span><strong>${styleT.icon} ${esc(styleT.nom)}</strong><small>${esc(styleT.effet)}</small></div>
        <div><span>👥 Style hors terrain</span><strong>${styleH.icon} ${esc(styleH.nom)}</strong><small>${esc(styleH.effet)}</small></div>
        <div><span>🏟️ Club actuel${coach.custom ? "" : " dans la base"}</span><strong>${current
          ? `${esc(current.club.nom)}${current.club.nomReel !== current.club.nom ? ` (${esc(current.club.nomReel)})` : ""}`
          : "Aucun club jouable indiqué"}</strong><small>${current
          ? `${esc(current.league.nom)} · pré-rempli ci-dessous, modifiable`
          : "Sélection, légende historique ou sans club dans la base : tu choisis librement"}</small></div>
      </div>
      ${coach.custom ? `<div class="match-actions">
        <button class="btn btn-ghost btn-small" id="f-delete-custom-manager" type="button">🗑️ Effacer ce manager créé</button>
        <span class="club-meta">Modification impossible : il est verrouillé depuis sa création.</span>
      </div>` : ""}`;
    const deleteCustom = document.getElementById("f-delete-custom-manager");
    if (deleteCustom) deleteCustom.addEventListener("click", () => confirmSheet(
      "Effacer ce manager créé ?",
      `${coach.nom} sera retiré de ta liste de managers choisissables. Cette action est définitive.`,
      async () => {
        const backup = await takeAutoBackup("avant-effacement-manager");
        if (!backup.ok) {
          closeSheet();
          showToast("Effacement annulé : sauvegarde automatique impossible (stockage plein ?). Exporte tes données d'abord.");
          return;
        }
        if (await deleteCustomManager(coach.id)) {
          applyCoachPrefillToDraft(draft, findCoach("guardiola") || COACHES[0]);
          closeSheet(); render(); showToast(`${coach.nom} effacé`);
        } else showToast("Effacement impossible sur cet appareil");
      }, "Oui, effacer ce manager"));
  };

  const managerCardHtml = (coach) => {
    const profile = coachProfile(coach, LEAGUES);
    const current = coachCurrentClub(coach, LEAGUES);
    const styleT = findStyleTerrain(profile.baseTerrain);
    const selected = coach.id === draft.coachId;
    return `<button class="manager-card${selected ? " selected" : ""}" type="button"
      role="option" aria-selected="${selected}" data-coach-id="${esc(coach.id)}">
      ${coachAvatarHtml(coach, 56)}
      <span class="manager-card-main">
        <strong>${esc(coach.nom)}${coach.custom ? " ⭐" : ""}</strong>
        <small>${coach.custom ? "Manager créé par toi · verrouillé · " : ""}${current
          ? `${esc(current.club.nom)}${current.club.nomReel !== current.club.nom ? ` (${esc(current.club.nomReel)})` : ""} · ${esc(current.league.nom)}`
          : esc(coach.statut)}</small>
        <small>🔒 ${esc(coach.formation)} · ${coach.styles.map((st) => esc(playstyleLabel(st))).join(" · ")}</small>
        <small>${esc(profile.philosophy)}</small>
        <small>🎯 ${styleT.icon} ${esc(styleT.nom)}</small>
      </span>
      <span class="manager-card-rep">${profile.reputation}<small>réputation</small></span>
    </button>`;
  };

  const fillManagers = () => {
    const filtered = filterCoaches({
      query: draft.query,
      pathId: draft.filterPath,
      playstyle: draft.filterStyle,
      leagueId: draft.filterLeague,
    }, LEAGUES);
    // Liste plafonnée pour l'A15 ; le manager sélectionné reste
    // visible en premier s'il fait partie des résultats.
    const ordered = [...filtered].sort((a, b) =>
      (b.id === draft.coachId) - (a.id === draft.coachId));
    const shown = ordered.slice(0, MANAGER_LIST_CAP);
    $("f-manager-count").textContent = filtered.length
      ? `${filtered.length} manager${filtered.length > 1 ? "s" : ""} trouvé${filtered.length > 1 ? "s" : ""}` +
        (filtered.length > shown.length ? ` · ${shown.length} affichés, affine la recherche ou les filtres` : "") +
        ` · sélectionné : ${selectedCoach().nom}`
      : `Aucun manager ne correspond. Sélection conservée : ${selectedCoach().nom}.`;
    $("f-manager-list").innerHTML = shown.length
      ? shown.map(managerCardHtml).join("")
      : `<p class="club-meta">Aucun résultat avec ces filtres.</p>`;
  };

  const fillSubInfo = () => {
    const subT = findSubTactic(draft.subTactic);
    const subP = findSubPhilosophy(draft.subPhilosophy);
    $("f-sub-tactic-info").textContent = `${subT.desc} Effet : ${subT.effet}`;
    $("f-sub-philosophy-info").textContent = `${subP.desc} Effet : ${subP.effet}`;
  };

  const fillPathInfo = () => {
    const coach = selectedCoach();
    const path = findPath(draft.pathId);
    const realPaths = coach.parcours.map((id) => findPath(id)).filter(Boolean);
    $("f-path-info").textContent =
      `${path ? path.desc : ""} Pré-rempli sur le vrai parcours de ${coach.nom} ` +
      `(${realPaths.map((pp) => pp.nom).join(" / ")}), mais tu choisis librement : ` +
      `le parcours de carrière ne dépend pas de sa réputation (${selectedProfile().reputation}/100).`;
  };

  const fillClubs = () => {
    const league = findLeague(draft.leagueId) || LEAGUES[0];
    draft.leagueId = league.id;
    const clubSelect = $("f-club-select");
    clubSelect.innerHTML = league.clubs.map((c) =>
      `<option value="${c.id}">${esc(c.nom)}${c.nomReel !== c.nom ? ` (${esc(c.nomReel)})` : ""}</option>`).join("");
    if (!league.clubs.some((c) => c.id === draft.clubId)) draft.clubId = league.clubs[0].id;
    clubSelect.value = draft.clubId;
    $("f-league").value = draft.leagueId;
  };

  const preview = () => {
    const coach = selectedCoach();
    const current = coachCurrentClub(coach, LEAGUES);
    const isCurrentClub = draft.mode === "efootball" && current &&
      current.league.id === draft.leagueId && current.club.id === draft.clubId;
    $("f-club-prefill-info").textContent = current
      ? (isCurrentClub
        ? `🏟️ Pré-rempli sur le club actuel de ${coach.nom} dans la base : ${current.club.nom}. Tu peux changer de ligue, de club, ou créer un club libre.`
        : `Club actuel de ${coach.nom} dans la base : ${current.club.nom} (${current.league.nom}). Ton choix actuel est différent, c'est ton droit.`)
      : `${coach.nom} n'a pas de club actuel jouable indiqué dans la base (${coach.statut}) : choisis ton club librement.`;
    if (draft.mode === "efootball") {
      const found = currentDataClub();
      if (!found) return;
      $("f-preview").innerHTML = dataCrestHtml(found.club);
      $("f-preview-name").textContent = found.club.nom;
      $("f-preview-meta").textContent =
        `${coach.nom} · ${clubSubLabel(found.league, found.club)} · Force estimée ${starsLabel(found.club.force)}`;
      $("f-club-info").textContent =
        clubSubLabel(found.league, found.club) + ` · Force estimée ${starsLabel(found.club.force)} (estimation, pas une note officielle)`;
    } else {
      const name = draft.clubName.trim() || "Ton club";
      $("f-preview").innerHTML =
        crestHtml({ initials: initialsFromName(name), color: draft.color, seed: name });
      $("f-preview-name").textContent = name;
      $("f-preview-meta").textContent = `${coach.nom} · Club libre — aperçu de l'écusson`;
    }
  };

  const fillScenario = () => {
    const sc = findScenario(draft.scenarioId);
    $("f-scenario-info").textContent = sc.desc;
    $("f-trophy-field").hidden = draft.scenarioId !== "defi";
    $("f-owner-field").hidden = draft.scenarioId !== "argent";
    const owner = findOwnerType(draft.ownerType);
    $("f-owner-info").textContent =
      `${owner.desc || ""} Patience de départ : ${owner.patienceStart} %.`;
    fillTeamConstruction();
  };

  // Joueurs volontaires : mort = volontaires seulement, périlleuse =
  // choix explicite, autres scénarios = équipe authentique.
  let volunteerPickerKey = "";
  const volunteerMode = () => draft.scenarioId === "mort" ||
    (draft.scenarioId === "perilleux" && draft.teamMode === "volontaires");
  const resetVolunteerAccepted = (reason, keepRemoved = false) => {
    const had = draft.volunteers.accepted.length +
      draft.volunteers.removedAccepted.length;
    if (keepRemoved) {
      draft.volunteers.removedAccepted = [
        ...draft.volunteers.removedAccepted,
        ...draft.volunteers.accepted.filter((r) =>
          !draft.volunteers.removedAccepted.some((x) => x.key === r.key))];
    } else {
      draft.volunteers.removedAccepted = [];
    }
    draft.volunteers.accepted = [];
    draft.volunteerSignature = "";
    volunteerPickerKey = "";
    if (had && reason) showToast(reason);
  };
  function fillTeamConstruction() {
    const choiceEl = $("f-team-choice");
    const infoEl = $("f-team-info");
    const pickerEl = $("f-volunteers");
    if (!choiceEl || !infoEl || !pickerEl) return;
    if (draft.scenarioId === "mort") {
      draft.teamMode = "volontaires";
      choiceEl.innerHTML = `<div class="segmented two">
        <button type="button" aria-pressed="true">🙋 ÉQUIPE AVEC JOUEURS VOLONTAIRES</button>
        <button type="button" aria-pressed="false" disabled>ÉQUIPE AUTHENTIQUE</button>
      </div>`;
      infoEl.textContent = "Parcours de la mort : volontaires seulement, pas d'équipe authentique. " +
        "Tous les joueurs du club sont partis ; tu construis ton équipe avec des joueurs de 2nd classe volontaires, " +
        "23 maximum, 1 ou 2 gardiens. Aucun prix de transfert.";
    } else if (draft.scenarioId === "perilleux") {
      choiceEl.innerHTML = `<div class="segmented two" id="f-team-mode">
        <button type="button" data-team-mode="authentique" aria-pressed="${draft.teamMode !== "volontaires"}">🏟️ ÉQUIPE AUTHENTIQUE</button>
        <button type="button" data-team-mode="volontaires" aria-pressed="${draft.teamMode === "volontaires"}">🙋 ÉQUIPE AVEC JOUEURS VOLONTAIRES</button>
      </div>`;
      infoEl.textContent = draft.teamMode === "volontaires"
        ? "Route périlleuse avec volontaires : tu ne gardes pas l'équipe authentique en crise, " +
          "tu construis ton groupe avec des joueurs de 2nd classe volontaires, 23 maximum, 1 ou 2 gardiens, sans prix de transfert."
        : "Route périlleuse authentique : comportement actuel conservé, effectif du club en crise, cadres en vente, budget réduit.";
      choiceEl.querySelectorAll("[data-team-mode]").forEach((b) =>
        b.addEventListener("click", () => {
          if (draft.teamMode === b.dataset.teamMode) return;
          draft.teamMode = b.dataset.teamMode;
          if (draft.teamMode !== "volontaires") {
            resetVolunteerAccepted("Équipe authentique choisie : le groupe de volontaires est mis de côté", true);
          }
          fillTeamConstruction();
        }));
    } else {
      draft.teamMode = "authentique";
      choiceEl.innerHTML = `<div class="segmented two">
        <button type="button" aria-pressed="true">🏟️ ÉQUIPE AUTHENTIQUE</button>
        <button type="button" aria-pressed="false" disabled>🙋 JOUEURS VOLONTAIRES</button>
      </div>`;
      infoEl.textContent = "Les joueurs volontaires sont réservés au parcours de la mort et à la route périlleuse.";
    }
    if (!volunteerMode()) {
      pickerEl.innerHTML = "";
      volunteerPickerKey = "";
      return;
    }
    const { club, league, clubId } = contractClubLeague();
    const key = `${draft.scenarioId}|${clubId || club.nom}|${league.id || ""}`;
    if (volunteerPickerKey === key && pickerEl.children.length) return;
    volunteerPickerKey = key;
    mountVolunteerPicker(pickerEl, {
      scenarioId: draft.scenarioId,
      state: draft.volunteers,
      joinedSeason: 1,
      canRemoveAccepted: true,
      getTarget: () => {
        const target = contractClubLeague();
        return { club: target.club, league: target.league };
      },
      onChange: (state) => {
        draft.volunteerSignature = state.accepted.length
          ? volunteerSignature() : "";
      },
    });
  }

  const contractClubLeague = () => {
    if (draft.mode === "efootball") {
      const found = currentDataClub();
      if (found) return { club: found.club, league: found.league, clubId: found.club.id };
    }
    return { club: { id: null, nom: draft.clubName.trim() || "Ton club", force: 2.5 },
             league: { id: null, nom: "Club libre", division: 1 }, clubId: null };
  };

  // Signature du projet pour lequel les volontaires ont accepté :
  // scénario + manager + club (id ou nom libre). Tout changement
  // de signature invalide les acceptations.
  const volunteerSignature = () => [
    draft.scenarioId, draft.coachId, draft.mode,
    draft.mode === "efootball"
      ? `${draft.leagueId}|${draft.clubId || ""}`
      : draft.clubName.trim().toLowerCase(),
  ].join("|");

  const writeContractInputs = () => {
    if (!draft.contract) return;
    // Précision exacte des défauts (salaire 10 k€, budget/clause
    // 100 k€) : avant, 60 k€ de salaire mort s'affichaient 0,1 M€
    // et repartaient à 100 k€ à la soumission sans y toucher.
    $("f-salaire").value = Math.round(draft.contract.salaireEUR / 10000) / 100;
    $("f-annees").value = draft.contract.annees;
    $("f-budget-garanti").value = Math.round(draft.contract.budgetGarantiEUR / 100000) / 10;
    $("f-pouvoir").value = draft.contract.pouvoirTransferts;
    $("f-clause").value = Math.round(draft.contract.clauseDepartEUR / 100000) / 10;
  };

  const fillContract = (force = false) => {
    const { club, league } = contractClubLeague();
    const profile = selectedProfile();
    if (!draft.contract || force || !draft.contractTouched) {
      draft.contract = contractDemandsDefault(
        club, league, draft.scenarioId, profile.reputation);
      writeContractInputs();
    }
    $("f-contract-info").textContent =
      `Exigences raisonnables pour ${club.nom} avec ${selectedCoach().nom} ` +
      `(réputation ${profile.reputation}/100, ${profile.reputationLabel.toLowerCase()}` +
      `${draft.scenarioId === "mort" ? " ; budget 0 : salaire symbolique, promesses" : ""}). ` +
      `Tu peux demander plus, mais un refus ferme la porte de ce club.`;
  };

  const selectCoach = (coachId) => {
    const coach = findCoach(coachId);
    if (!coach) return;
    const coachChanged = draft.coachId !== coach.id;
    // Re-cliquer le manager déjà sélectionné ne doit pas écraser
    // le parcours/club choisis depuis.
    if (!coachChanged) return;
    draft.coachId = coach.id;
    if (coachChanged) {
      // Même club, autre manager = autre projet pour les
      // volontaires, et autre réputation pour le contrat.
      resetVolunteerAccepted("Manager changé : les volontaires avaient accepté pour l'ancien projet, il faut redemander aux autres");
      draft.contractTouched = false;
    }
    // Parcours pré-rempli après le choix du manager, puis libre.
    draft.pathId = coach.parcours[0];
    $("f-path").value = draft.pathId;
    const current = coachCurrentClub(coach, LEAGUES);
    if (current) {
      const clubChanged = draft.mode !== "efootball" ||
        draft.leagueId !== current.league.id || draft.clubId !== current.club.id;
      draft.mode = "efootball";
      draft.leagueId = current.league.id;
      draft.clubId = current.club.id;
      app.querySelectorAll("[data-mode]").forEach((x) =>
        x.setAttribute("aria-pressed", String(x.dataset.mode === draft.mode)));
      $("panel-efootball").hidden = false;
      $("panel-libre").hidden = true;
      if (clubChanged && !coachChanged) {
        resetVolunteerAccepted("Club changé : les volontaires avaient accepté pour l'ancien projet, il faut redemander aux autres");
      }
      fillClubs();
    }
    fillManagers();
    fillSelectedManager();
    fillPathInfo();
    preview();
    fillContract();
    fillTeamConstruction();
  };

  // Initialisation depuis le brouillon (survit aux re-rendus atlas).
  fillManagers();
  fillSelectedManager();
  fillSubInfo();
  fillPathInfo();
  fillClubs();
  fillScenario();
  preview();
  fillContract();

  $("f-create-custom-manager").addEventListener("click", () =>
    openCustomManagerSheet((manager) => {
      draft.query = ""; draft.filterPath = ""; draft.filterStyle = ""; draft.filterLeague = "";
      $("f-manager-search").value = "";
      $("f-filter-path").value = ""; $("f-filter-style").value = ""; $("f-filter-league").value = "";
      selectCoach(manager.id);
    }));
  let managerSearchDebounce = null;
  $("f-manager-search").addEventListener("input", (e) => {
    draft.query = e.target.value;
    clearTimeout(managerSearchDebounce);
    managerSearchDebounce = setTimeout(fillManagers, 140);
  });
  $("f-filter-path").addEventListener("change", (e) => {
    draft.filterPath = e.target.value; fillManagers();
  });
  $("f-filter-style").addEventListener("change", (e) => {
    draft.filterStyle = e.target.value; fillManagers();
  });
  $("f-filter-league").addEventListener("change", (e) => {
    draft.filterLeague = e.target.value; fillManagers();
  });
  $("f-manager-list").addEventListener("click", (e) => {
    const card = e.target.closest("[data-coach-id]");
    if (card) selectCoach(card.dataset.coachId);
  });
  $("f-sub-tactic").addEventListener("change", (e) => {
    draft.subTactic = e.target.value; fillSubInfo();
  });
  $("f-sub-philosophy").addEventListener("change", (e) => {
    draft.subPhilosophy = e.target.value; fillSubInfo();
  });
  $("f-path").addEventListener("change", (e) => {
    draft.pathId = e.target.value; fillPathInfo();
  });

  app.querySelectorAll("[data-mode]").forEach((b) =>
    b.addEventListener("click", () => {
      draft.mode = b.dataset.mode;
      app.querySelectorAll("[data-mode]").forEach((x) =>
        x.setAttribute("aria-pressed", String(x === b)));
      $("panel-efootball").hidden = draft.mode !== "efootball";
      $("panel-libre").hidden = draft.mode !== "libre";
      draft.contractTouched = false;
      resetVolunteerAccepted("Club changé : les volontaires avaient accepté pour l'ancien projet, il faut redemander aux autres");
      preview();
      fillContract();
      fillTeamConstruction();
    }));
  $("f-league").addEventListener("change", (e) => {
    draft.leagueId = e.target.value;
    draft.clubId = null;
    draft.contractTouched = false;
    resetVolunteerAccepted("Club changé : les volontaires avaient accepté pour l'ancien projet, il faut redemander aux autres");
    fillClubs(); preview(); fillContract(); fillTeamConstruction();
  });
  $("f-club-select").addEventListener("change", (e) => {
    draft.clubId = e.target.value;
    draft.contractTouched = false;
    resetVolunteerAccepted("Club changé : les volontaires avaient accepté pour l'ancien projet, il faut redemander aux autres");
    preview(); fillContract(); fillTeamConstruction();
  });
  const libreClubRenamed = () => {
    if (draft.volunteers.accepted.length && draft.volunteerSignature &&
        draft.volunteerSignature !== volunteerSignature()) {
      resetVolunteerAccepted("Club renommé : les volontaires avaient accepté pour l'ancien projet, il faut redemander aux autres");
      fillTeamConstruction();
    }
    draft.contractTouched = false;
    fillContract();
  };
  $("f-club").addEventListener("input", (e) => {
    draft.clubName = e.target.value; preview();
  });
  $("f-club").addEventListener("change", libreClubRenamed);
  app.querySelectorAll("[data-club]").forEach((b) =>
    b.addEventListener("click", () => {
      draft.clubName = b.dataset.club;
      $("f-club").value = draft.clubName;
      preview();
      libreClubRenamed();
    }));
  app.querySelectorAll("[data-color]").forEach((b) =>
    b.addEventListener("click", () => {
      draft.color = b.dataset.color;
      app.querySelectorAll("[data-color]").forEach((x) =>
        x.setAttribute("aria-pressed", String(x === b)));
      preview();
    }));
  $("f-scenario").addEventListener("change", (e) => {
    draft.scenarioId = e.target.value;
    // Mort/argent/périlleux n'ont pas les mêmes défauts : garder
    // d'anciennes exigences peut fermer définitivement le club.
    draft.contractTouched = false;
    if (draft.scenarioId === "perilleux" && draft.teamMode !== "volontaires") {
      draft.teamMode = "authentique";
    }
    resetVolunteerAccepted("Scénario changé : les volontaires avaient accepté pour l'ancien projet, il faut redemander aux autres");
    fillScenario(); fillContract();
  });
  $("f-trophy").addEventListener("change", (e) => {
    draft.trophyTarget = e.target.value;
  });
  $("f-owner").addEventListener("change", (e) => {
    draft.ownerType = e.target.value; fillScenario();
  });
  app.querySelectorAll("[data-difficulty]").forEach((b) =>
    b.addEventListener("click", () => {
      draft.difficulty = b.dataset.difficulty;
      app.querySelectorAll("[data-difficulty]").forEach((x) =>
        x.setAttribute("aria-pressed", String(x === b)));
    }));
  $("f-season").addEventListener("change", (e) => {
    draft.season = Number(e.target.value);
  });

  const readContractInputs = () => {
    const eur = (id) => Math.max(0,
      Math.round((Number($(id).value) || 0) * 1000000));
    draft.contract = {
      salaireEUR: eur("f-salaire"),
      annees: Math.max(1, Math.min(6, Math.round(Number($("f-annees").value) || 1))),
      budgetGarantiEUR: eur("f-budget-garanti"),
      pouvoirTransferts: $("f-pouvoir").value,
      clauseDepartEUR: eur("f-clause"),
    };
    draft.contractTouched = true;
  };
  for (const id of ["f-salaire", "f-annees", "f-budget-garanti", "f-pouvoir", "f-clause"]) {
    $(id).addEventListener("input", readContractInputs);
    $(id).addEventListener("change", readContractInputs);
  }
  $("f-contract-reasonable").addEventListener("click", () => {
    draft.contractTouched = false;
    fillContract(true);
  });

  const simSeasonBtn = $("f-sim-season");
  if (simSeasonBtn) simSeasonBtn.addEventListener("click", () => {
    market.simulatedSeasons += 1;
    market.yearOffset += 1;
    saveMarket(market);
    showToast("⏭️ Une saison passe sur le marché. Les clubs qui t'ont refusé ne renégocieront toujours pas.");
    render();
  });

  let creating = false;
  const attemptCreate = async () => {
    if (creating) return;
    // Club libre sans nom : valider AVANT le contrat, sinon un
    // refus définitif pouvait être enregistré pour « Ton club ».
    if (draft.mode === "libre" && !draft.clubName.trim()) {
      $("f-club").focus();
      showToast("Donne un nom à ton club");
      return;
    }
    if (draft.mode === "efootball" && !currentDataClub()) {
      showToast("Choisis un club dans la liste");
      return;
    }
    creating = true;
    const submitBtn = $("f-submit");
    if (submitBtn) submitBtn.disabled = true;
    try {
    const coach = selectedCoach();
    const profile = selectedProfile();
    const { club: contractClub, league: contractLeague, clubId: contractClubId } =
      contractClubLeague();
    const refusedKey = marketKeyOf(contractClubId || contractClub.nom, draft.scenarioId);
    if (market.refused.includes(refusedKey)) {
      showToast(`🚪 ${contractClub.nom} a déjà refusé tes exigences : renégociation impossible, même après une saison simulée. Choisis un autre club.`);
      return;
    }
    readContractInputs();
    const demands = { ...draft.contract };
    const verdict = evaluateContract({
      club: contractClub, league: contractLeague, scenarioId: draft.scenarioId,
      pathId: draft.pathId, demands, reputation: profile.reputation,
    });
    if (!verdict.accepted) {
      market.refused.push(refusedKey);
      saveMarket(market);
      openSheet("🚪 Contrat refusé", `
        <p class="lead"><strong>${esc(contractClub.nom)}</strong> refuse les exigences de
        <strong>${esc(coach.nom)}</strong> (réputation ${profile.reputation}/100).
        Pas de renégociation avec ce club : tu restes sur le marché des entraîneurs.</p>
        ${verdict.reasons.map((r) => `<p style="margin:6px 0">• ${esc(r)}</p>`).join("")}
        <p class="club-meta">Prestige du club : ${verdict.prestige}/100. Choisis un autre club,
        ajuste tes exigences pour un autre club : celui-ci ne renégociera pas, même après une saison simulée.</p>
        <button class="btn btn-primary" id="refused-ok" type="button">Retour au marché</button>`);
      $("refused-ok").addEventListener("click", () => { closeSheet(); render(); });
      return;
    }
    const base = {
      manager: coach.nom,
      difficulty: draft.difficulty,
      seasonStartYear: draft.season + (market.yearOffset || 0),
      pathId: draft.pathId,
      coachId: coach.id,
      formation: coach.formation,
      playstyle: coach.styles[0],
      managerProfile: profile,
      scenarioId: draft.scenarioId,
      trophyTarget: draft.trophyTarget,
      coachStyle: {
        terrain: profile.baseTerrain,
        horsTerrain: profile.baseHorsTerrain,
        subTactic: draft.subTactic,
        subPhilosophy: draft.subPhilosophy,
      },
      contract: { ...demands, signedSeason: 1, prestige: verdict.prestige,
        reputation: profile.reputation },
      ownerType: draft.ownerType,
      teamConstruction: {
        mode: volunteerMode() ? "volontaires" : "authentique",
        askedKeys: draft.volunteers.askedKeys,
        acceptedKeys: draft.volunteers.accepted.map((r) => r.key),
        refused: draft.volunteers.refused,
      },
      initialSquad: volunteerMode() ? draft.volunteers.accepted : [],
    };
    if (draft.mode === "efootball") {
      const found = currentDataClub();
      setCareer(createCareer({ ...base, clubName: found.club.nom, color: found.club.couleur,
        leagueId: found.league.id, clubId: found.club.id }));
    } else {
      setCareer(createCareer({ ...base, clubName: draft.clubName, color: draft.color }));
    }
    createDraft = null;
    setPendingClub(null);
    saveMarket({ refused: [], simulatedSeasons: 0, yearOffset: 0 });
    ensureBudget();
    ensureWorld();
    await ensureSquad();
    await persist();
    showToast(volunteerMode()
      ? `📝 ${coach.nom} signe avec ${career.club.name} ! ${career.squad.length} volontaires construisent l'équipe. Donne ton vrai 23 et tes dossards dans le Vestiaire avant de jouer.`
      : `📝 ${coach.nom} signe avec ${career.club.name} ! Donne ton vrai 23 et tes dossards dans le Vestiaire avant de jouer.`);
    location.hash = "#/vestiaire";
    } finally {
      creating = false;
      const btn = document.getElementById("f-submit");
      if (btn) btn.disabled = false;
    }
  };

  $("create-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (volunteerMode()) {
      if (draft.volunteers.accepted.length && draft.volunteerSignature &&
          draft.volunteerSignature !== volunteerSignature()) {
        resetVolunteerAccepted("Projet changé depuis les acceptations : il faut redemander aux volontaires pour ce club, ce scénario et ce manager");
        fillTeamConstruction();
        return;
      }
      const validation = validateVolunteerSelection(draft.volunteers.accepted);
      if (!validation.canStart) {
        showToast(`🙋 ${validation.errors[0]}`);
        const picker = $("f-volunteers");
        if (picker) picker.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      if (validation.warnings.length) {
        openSheet("🙋 Base de volontaires incomplète", `
          <p class="lead">Tu peux démarrer avec ${validation.count} volontaires, mais la base n'est pas encore saine :</p>
          ${validation.warnings.map((w) => `<p style="margin:6px 0">⚠️ ${esc(w)}</p>`).join("")}
          <p class="club-meta">Tu pourras compléter le groupe dans le mercato. Le vrai 23 restera à valider dans le Vestiaire.</p>
          <button class="btn btn-primary" id="vol-start-anyway" type="button">Démarrer quand même</button>
          <button class="btn btn-ghost" id="vol-start-back" type="button">Retour à la sélection</button>`);
        $("vol-start-anyway").addEventListener("click", async () => {
          closeSheet();
          await attemptCreate();
        });
        $("vol-start-back").addEventListener("click", () => {
          closeSheet();
          const picker = $("f-volunteers");
          if (picker) picker.scrollIntoView({ behavior: "smooth", block: "start" });
        });
        return;
      }
    }
    await attemptCreate();
  });
}
