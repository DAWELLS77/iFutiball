// iFutiball — écran « Sélectionner les joueurs volontaires »
// (Dawells, 2026-12-22), chargé à la demande seulement quand on
// construit une équipe de volontaires (création mort / périlleuse,
// ou complément dans le mercato). Recherche indexée une fois sur la
// base complète, listes plafonnées, portraits patchés en place :
// fluidité A15 et anti-clignotement v26 respectés.

import {
  LEAGUES, PLAYER_LEAGUE_IDS, closeSheet, ensurePlayers,
  ensurePortraitAtlas, esc, openSheet, showToast,
} from "./app.js";
import { formatEUR } from "./mercato.js";
import {
  VOLUNTEER_MAX, VOLUNTEER_ROLES, defaultVolunteerContract,
  evaluateVolunteerRenewal, evaluateVolunteerRequest,
  normalizeVolunteerContract, validateVolunteerSelection,
  volunteerContractAdvantage, volunteerLineOf, volunteerProfile,
  volunteerRoleLabel, volunteerSquadRecord,
} from "./volontaires.js";
import { playerAvatarHtml, positionChipsHtml } from "./screen-players.js";

const RESULT_CAP = 30;
// Génération par conteneur : un montage lent (chargement base) ne
// doit jamais écraser un montage plus récent du même conteneur
// après un changement rapide de club/scénario.
const mountGenerations = new WeakMap();
let eligibleIndex = null;
let eligibleTotal = 0;

function normalizeText(value) {
  return String(value || "").toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

async function loadEligibleIndex() {
  if (eligibleIndex) return eligibleIndex;
  const mod = await ensurePlayers();
  if (!mod) return null;
  const entries = mod.searchPlayers({ limit: 10000 }).entries;
  eligibleIndex = [];
  for (const entry of entries) {
    const profile = volunteerProfile(entry);
    if (!profile.eligible) continue;
    eligibleIndex.push({
      entry,
      profile,
      searchText: normalizeText(
        `${entry.player.name} ${entry.club.nom} ${entry.club.nomReel || ""} ${entry.league.nom}`),
      nameText: normalizeText(entry.player.name),
    });
  }
  eligibleTotal = eligibleIndex.length;
  return eligibleIndex;
}

export function volunteerEligibleTotal() {
  return eligibleTotal;
}

function ensureState(state) {
  if (!Array.isArray(state.accepted)) state.accepted = [];
  if (!Array.isArray(state.removedAccepted)) state.removedAccepted = [];
  if (!Array.isArray(state.askedKeys)) state.askedKeys = [];
  if (!Array.isArray(state.refused)) state.refused = [];
  return state;
}

function summaryHtml(state, mod) {
  const validation = validateVolunteerSelection(state.accepted);
  const line = (label, count, target) =>
    `<span class="vol-line${count >= target ? " ok" : ""}">${label} <strong>${count}</strong></span>`;
  const positionCounts = Object.entries(validation.byPosition)
    .filter(([pos]) => mod.POSITIONS[pos])
    .sort((a, b) => Number(a[0]) - Number(b[0]))
    .map(([pos, count]) => `${mod.POSITIONS[pos].code} ${count}`).join(" · ");
  return `<div class="vol-summary-head">
      <strong>🙋 Volontaires acceptés : ${validation.count}/${VOLUNTEER_MAX}</strong>
      <span>${validation.healthy ? "✅ Base saine" : validation.canStart ? "Base jouable, à compléter si possible" : "Base incomplète"}</span>
    </div>
    <div class="vol-lines">
      ${line("🧤 Gardiens", validation.byLine.Gardiens, 1)}
      ${line("🛡️ Défense", validation.byLine.Défense, 6)}
      ${line("🎩 Milieu", validation.byLine.Milieu, 6)}
      ${line("⚽ Attaque", validation.byLine.Attaque, 4)}
    </div>
    ${positionCounts ? `<p class="club-meta" style="margin:6px 0 0">Par poste : ${esc(positionCounts)}</p>` : ""}
    ${validation.errors.map((e) => `<p class="vol-warning error">⛔ ${esc(e)}</p>`).join("")}
    ${validation.warnings.map((w) => `<p class="vol-warning">⚠️ ${esc(w)}</p>`).join("")}`;
}

function acceptedHtml(state, mod, canRemove) {
  if (!state.accepted.length) {
    return `<p class="club-meta">Aucun volontaire accepté pour l'instant. Cherche un joueur, puis demande-lui s'il est volontaire avec un contrat.</p>`;
  }
  return `<div class="vol-accepted-list">${state.accepted.map((record) => `
    <div class="vol-accepted-row">
      ${playerAvatarHtml(record, { couleur: "#123b68" }, record.leagueId, 42)}
      <span class="club-info"><strong>${esc(record.name)}</strong>
      <small>${esc((mod.POSITIONS[record.pos] || {}).code || "?")} · ${record.age || "?"} ans · venu de ${esc(record.volunteer?.fromClubName || "")} · ${esc(formatEUR(record.volunteer?.contract?.salaryEUR || 0))}/an · ${esc(volunteerRoleLabel(record.volunteer?.contract?.role))}</small></span>
      ${canRemove ? `<button class="btn btn-ghost btn-small" type="button" data-vol-remove="${esc(record.key)}">Retirer</button>` : ""}
    </div>`).join("")}</div>`;
}

export async function mountVolunteerPicker(container, options) {
  if (!container) return null;
  const state = ensureState(options.state || {});
  const scenarioId = options.scenarioId || "mort";
  const getTarget = options.getTarget || (() => ({
    club: { id: null, nom: "Ton club", force: 2.5 },
    league: { id: null, nom: "Club libre", division: 1 },
  }));
  const canRemove = options.canRemoveAccepted !== false;
  const existingSquadKeys = options.existingSquadKeys || new Set();
  const filters = { q: "", pos: "", line: "", age: "", leagueId: "", clubId: "",
    maxValue: "", profile: "" };
  const generation = (mountGenerations.get(container) || 0) + 1;
  mountGenerations.set(container, generation);
  const isCurrent = () => mountGenerations.get(container) === generation;

  container.innerHTML = `<section class="card empty">⏳ Chargement des joueurs volontaires éligibles…</section>`;
  const index = await loadEligibleIndex();
  if (!container.isConnected || !isCurrent()) return null;
  if (!index) {
    container.innerHTML = `<section class="card empty">La base joueurs n'a pas pu se charger. Vérifie ta connexion puis rouvre cet écran.</section>`;
    return null;
  }
  const mod = await ensurePlayers();
  const playerLeagues = LEAGUES.filter((l) => PLAYER_LEAGUE_IDS.includes(l.id));

  container.innerHTML = `
    <section class="card vol-picker">
      <h3 style="margin-top:0">🙋 Sélectionner les joueurs volontaires</h3>
      <p class="lead" style="margin-top:0">Construction d'équipe, pas un transfert : aucun prix payé au club d'origine.
      Joueurs de 2nd classe seulement — <strong>${eligibleTotal.toLocaleString("fr-FR")} éligibles</strong> dans la base.
      Tu demandes à chaque joueur s'il est volontaire avec un contrat : <strong>une seule demande par joueur</strong>,
      un refus est définitif en volontaire pour cette carrière.</p>
      <div id="vol-summary" aria-live="polite"></div>
      <div class="vol-quick" role="group" aria-label="Besoins de la base saine">
        <button class="chip" type="button" data-vol-quick="">Tous</button>
        <button class="chip" type="button" data-vol-quick="0">🧤 Gardiens</button>
        <button class="chip" type="button" data-vol-quick="def">🛡️ Défense</button>
        <button class="chip" type="button" data-vol-quick="mid">🎩 Milieu</button>
        <button class="chip" type="button" data-vol-quick="att">⚽ Attaque</button>
      </div>
      <div class="field">
        <label for="vol-q">Rechercher un joueur volontaire</label>
        <input id="vol-q" type="search" placeholder="Ex. Balde, un vétéran, un jeune…" autocomplete="off">
      </div>
      <div class="vol-filters">
        <div class="field"><label for="vol-pos">Poste</label>
          <select id="vol-pos"><option value="">Tous les postes</option>
          ${mod.POSITIONS.map((p, i) => `<option value="${i}">${esc(p.code)} — ${esc(p.label)}</option>`).join("")}
          </select></div>
        <div class="field"><label for="vol-age">Âge</label>
          <select id="vol-age"><option value="">Tous les âges</option>
            <option value="u21">21 ans et moins</option>
            <option value="22-24">22 à 24 ans</option>
            <option value="25-31">25 à 31 ans</option>
            <option value="32+">32 ans et plus (vétérans)</option>
          </select></div>
        <div class="field"><label for="vol-profile">Profil 2nd classe</label>
          <select id="vol-profile"><option value="">Tous les profils</option>
            <option value="jeune">Jeune en quête de temps de jeu</option>
            <option value="veteran">Vétéran qui veut continuer</option>
            <option value="secondaire">Championnat secondaire / D2</option>
            <option value="valeur">Valeur sous 40 M€</option>
          </select></div>
        <div class="field"><label for="vol-value">Valeur maximum</label>
          <select id="vol-value"><option value="">Toutes les valeurs éligibles</option>
            <option value="5000000">5 M€</option>
            <option value="10000000">10 M€</option>
            <option value="20000000">20 M€</option>
            <option value="40000000">40 M€</option>
            <option value="90000000">90 M€ (jeunes de grand club)</option>
          </select></div>
        <div class="field"><label for="vol-league">Championnat</label>
          <select id="vol-league"><option value="">Tous les championnats</option>
          ${playerLeagues.map((l) => `<option value="${esc(l.id)}">${esc(l.nom)} — ${esc(l.pays)}</option>`).join("")}
          </select></div>
        <div class="field"><label for="vol-club">Club d'origine</label>
          <select id="vol-club"><option value="">Tous les clubs</option></select></div>
      </div>
      <p class="club-meta" id="vol-count" aria-live="polite"></p>
      <div id="vol-results"></div>
      <h4>✅ Ton groupe de volontaires</h4>
      <div id="vol-accepted"></div>
    </section>`;

  const $ = (id) => container.querySelector(`#${id}`);
  const summaryEl = $("vol-summary");
  const resultsEl = $("vol-results");
  const acceptedEl = $("vol-accepted");
  const countEl = $("vol-count");

  const fillClubs = () => {
    const league = playerLeagues.find((l) => l.id === filters.leagueId);
    const clubSelect = $("vol-club");
    if (!league) {
      // Avant : les 416 clubs de la base dans un seul <select>,
      // lourd sur A15. On choisit d'abord le championnat.
      filters.clubId = "";
      clubSelect.disabled = true;
      clubSelect.innerHTML = `<option value="">Choisis d'abord un championnat</option>`;
      return;
    }
    clubSelect.disabled = false;
    clubSelect.innerHTML = `<option value="">Tous les clubs du championnat</option>` +
      league.clubs.map((c) => `<option value="${esc(c.id)}">${esc(c.nom)}</option>`).join("");
    if (!league.clubs.some((c) => c.id === filters.clubId)) filters.clubId = "";
    clubSelect.value = filters.clubId;
  };

  const refreshSummary = () => {
    summaryEl.innerHTML = summaryHtml(state, mod);
    acceptedEl.innerHTML = acceptedHtml(state, mod, canRemove);
    acceptedEl.querySelectorAll("[data-vol-remove]").forEach((b) =>
      b.addEventListener("click", () => {
        const record = state.accepted.find((r) => r.key === b.dataset.volRemove);
        if (!record) return;
        state.accepted = state.accepted.filter((r) => r.key !== record.key);
        if (!state.removedAccepted.some((r) => r.key === record.key)) {
          state.removedAccepted.push(record);
        }
        showToast(`${record.name} retiré du groupe (il avait accepté : tu pourras le reprendre sans redemander)`);
        refreshAll();
        if (options.onChange) options.onChange(state);
      }));
    for (const leagueId of new Set(state.accepted.map((r) => r.leagueId).filter(Boolean))) {
      ensurePortraitAtlas(leagueId);
    }
  };

  const statusOf = (key) => {
    if (state.accepted.some((r) => r.key === key)) return "accepted";
    if (state.removedAccepted.some((r) => r.key === key)) return "removed";
    if (state.refused.some((r) => r.key === key)) return "refused";
    if (existingSquadKeys.has(key)) return "squad";
    // askedKeys garde la trace des demandes. Seul un refus bloque
    // définitivement : une acceptation pour un autre club/projet,
    // effacée par l'écran de création, peut être redemandée ici.
    return "available";
  };

  const filtered = () => {
    const q = normalizeText(filters.q.trim());
    const validation = validateVolunteerSelection(state.accepted);
    const rows = [];
    for (const row of index) {
      const { entry, profile } = row;
      const p = entry.player;
      if (q && !row.searchText.includes(q)) continue;
      if (filters.pos !== "") {
        const pos = Number(filters.pos);
        if (p.pos !== pos && !(p.alt || []).includes(pos)) continue;
      }
      if (filters.line && volunteerLineOf(p.pos) !== filters.line) continue;
      if (filters.age === "u21" && !(p.age <= 21)) continue;
      if (filters.age === "22-24" && !(p.age >= 22 && p.age <= 24)) continue;
      if (filters.age === "25-31" && !(p.age >= 25 && p.age <= 31)) continue;
      if (filters.age === "32+" && !(p.age >= 32)) continue;
      if (filters.leagueId && entry.league.id !== filters.leagueId) continue;
      if (filters.clubId && entry.club.id !== filters.clubId) continue;
      if (filters.maxValue && profile.valueEUR > Number(filters.maxValue)) continue;
      if (filters.profile && profile.profile !== filters.profile &&
          !(filters.profile === "valeur" && profile.valueEUR < 40000000)) continue;
      let rank = profile.valueEUR / 1000000;
      if (q) {
        if (row.nameText === q) rank += 10000;
        else if (row.nameText.startsWith(q)) rank += 5000;
        else if (row.nameText.includes(q)) rank += 2500;
      }
      // Base saine : les lignes manquantes remontent dans les
      // suggestions, sans jamais favoriser un joueur en match.
      const line = volunteerLineOf(p.pos);
      const need = line === "Gardiens" ? Math.max(0, 2 - validation.byLine.Gardiens) * 18
        : line === "Défense" ? Math.max(0, 7 - validation.byLine.Défense) * 4
        : line === "Milieu" ? Math.max(0, 7 - validation.byLine.Milieu) * 4
        : Math.max(0, 5 - validation.byLine.Attaque) * 5;
      rows.push({ ...row, rank: rank + need });
    }
    rows.sort((a, b) => b.rank - a.rank);
    return rows;
  };

  const cardHtml = ({ entry, profile }, validation) => {
    const p = entry.player;
    const status = statusOf(p.key);
    const full = validation.count >= VOLUNTEER_MAX;
    const gkFull = p.pos === 0 && validation.byLine.Gardiens >= 2;
    let action = "";
    if (status === "accepted") {
      action = `<span class="vol-status ok">✅ Volontaire accepté</span>`;
    } else if (status === "removed") {
      action = `<button class="btn btn-primary btn-small" type="button" data-vol-retake="${esc(p.key)}" ${full || gkFull ? "disabled" : ""}>Le reprendre</button>`;
    } else if (status === "refused") {
      action = `<span class="vol-status refused">🚪 Refus définitif en volontaire<br><small>Accessible seulement au mercato</small></span>`;
    } else if (status === "squad") {
      action = `<span class="vol-status">Déjà dans ton effectif</span>`;
    } else if (full) {
      action = `<span class="vol-status">Groupe plein (23/23)</span>`;
    } else if (gkFull) {
      action = `<span class="vol-status">Déjà 2 gardiens</span>`;
    } else {
      action = `<button class="btn btn-primary btn-small" type="button" data-vol-ask="${esc(p.key)}">🙋 Demander s'il est volontaire</button>`;
    }
    return `<div class="vol-card">
      ${playerAvatarHtml(p, entry.club, entry.league.id, 56)}
      <span class="club-info">
        <strong>${p.shirt ? `<span class="shirt-no">${p.shirt}</span> ` : ""}${esc(p.name)}</strong>
        <small>${esc(entry.club.nom)} · ${esc(entry.league.nom)} · ${p.age || "?"} ans${p.nat ? ` · ${esc(p.nat)}` : ""}</small>
        <small>Valeur estimée <strong>${esc(formatEUR(profile.valueEUR))}</strong> · aucun prix de transfert</small>
        <small class="vol-reasons">${profile.reasons.map((r) => `• ${esc(r)}`).join("<br>")}</small>
      </span>
      <span class="pos-chips">${positionChipsHtml(mod, p)}</span>
      <span class="club-actions">${action}</span>
    </div>`;
  };

  const refreshResults = () => {
    const rows = filtered();
    const visible = rows.slice(0, RESULT_CAP);
    countEl.textContent = `${rows.length.toLocaleString("fr-FR")} volontaires éligibles avec ces filtres` +
      (rows.length > visible.length ? ` · ${visible.length} affichés, affine la recherche` : "");
    const validation = validateVolunteerSelection(state.accepted);
    resultsEl.innerHTML = visible.length
      ? `<section class="card club-list vol-results">${visible.map((row) => cardHtml(row, validation)).join("")}</section>`
      : `<section class="card empty">Aucun volontaire éligible avec ces filtres. Élargis la recherche.</section>`;
    for (const leagueId of new Set(visible.map((r) => r.entry.league.id))) {
      ensurePortraitAtlas(leagueId);
    }
    resultsEl.querySelectorAll("[data-vol-ask]").forEach((b) =>
      b.addEventListener("click", () => {
        const row = index.find((r) => r.entry.player.key === b.dataset.volAsk);
        if (row) openAskSheet(row.entry, row.profile);
      }));
    resultsEl.querySelectorAll("[data-vol-retake]").forEach((b) =>
      b.addEventListener("click", () => {
        const record = state.removedAccepted.find((r) => r.key === b.dataset.volRetake);
        if (!record) return;
        const validation = validateVolunteerSelection(state.accepted);
        if (state.accepted.some((r) => r.key === record.key) ||
            validation.count >= VOLUNTEER_MAX ||
            (record.pos === 0 && validation.byLine.Gardiens >= 2)) {
          showToast("Impossible de le reprendre : groupe plein, déjà 2 gardiens ou déjà dans le groupe");
          refreshAll();
          return;
        }
        state.removedAccepted = state.removedAccepted.filter((r) => r.key !== record.key);
        state.accepted.push(record);
        showToast(`✅ ${record.name} reprend sa place de volontaire`);
        refreshAll();
        if (options.onChange) options.onChange(state);
      }));
  };

  const refreshAll = () => { refreshSummary(); refreshResults(); };

  function openAskSheet(entry, profile) {
    const p = entry.player;
    const target = getTarget();
    const defaults = defaultVolunteerContract(entry, scenarioId);
    openSheet(`🙋 ${p.name} est-il volontaire ?`, `
      <div class="club-head">
        ${playerAvatarHtml(p, entry.club, entry.league.id, 72)}
        <div><strong style="font-size:1.15rem">${esc(p.name)}</strong>
        <div class="club-meta">${esc(mod.POSITIONS[p.pos].code)} — ${esc(mod.POSITIONS[p.pos].label)} · ${p.age || "?"} ans<br>
        ${esc(entry.club.nom)} · ${esc(entry.league.nom)} · valeur ${esc(formatEUR(profile.valueEUR))}</div></div>
      </div>
      <section class="card" style="margin-top:12px">
        <strong>Pourquoi il peut être volontaire</strong>
        ${profile.reasons.map((r) => `<p style="margin:6px 0">• ${esc(r)}</p>`).join("")}
        <p class="club-meta">Construction d'équipe : aucun prix de transfert pour ${esc(entry.club.nom)}.
        Première saison dans l'esprit volontaire, puis négociation après la première saison pour rester.</p>
      </section>
      <form id="vol-ask-form">
        <div class="field"><label for="vol-salary">Salaire annuel promis (milliers d'euros)</label>
          <input id="vol-salary" type="number" inputmode="numeric" min="0" max="3000" step="10"
            value="${Math.round(defaults.salaryEUR / 1000)}">
          <div class="hint">Ex. 450 = 450 k€/an. Plus le contrat est avantageux pour lui, plus il peut accepter.</div></div>
        <div class="field"><label for="vol-years">Années de contrat</label>
          <select id="vol-years">${[1, 2, 3, 4].map((y) =>
            `<option value="${y}" ${y === defaults.years ? "selected" : ""}>${y} an${y > 1 ? "s" : ""}${y === 1 ? " puis négociation pour rester" : ""}</option>`).join("")}
          </select></div>
        <div class="field"><label for="vol-role">Promesse de temps de jeu / rôle</label>
          <select id="vol-role">${VOLUNTEER_ROLES.map((r) =>
            `<option value="${r.id}" ${r.id === defaults.role ? "selected" : ""}>${esc(r.label)}</option>`).join("")}
          </select>
          <div class="hint" id="vol-role-info"></div></div>
        <p class="nego-message" id="vol-advantage" aria-live="polite"></p>
        <p class="vol-warning">⚠️ Une seule demande par joueur. S'il refuse, c'est définitif en volontaire
        pour cette carrière : il ne restera accessible que sur le marché des transferts.</p>
        <button class="btn btn-primary" type="submit">📨 Lui proposer ce contrat de volontaire</button>
        <button class="btn btn-ghost" id="vol-ask-cancel" type="button">Pas encore, réfléchir</button>
      </form>`);
    ensurePortraitAtlas(entry.league.id);
    const salaryEl = document.getElementById("vol-salary");
    const yearsEl = document.getElementById("vol-years");
    const roleEl = document.getElementById("vol-role");
    const readContract = () => normalizeVolunteerContract({
      salaryEUR: Math.round((Number(salaryEl.value) || 0) * 1000),
      years: Number(yearsEl.value),
      role: roleEl.value,
    }, entry, scenarioId);
    const refreshAdvantage = () => {
      const contract = readContract();
      const advantage = volunteerContractAdvantage(entry, contract, scenarioId);
      const role = VOLUNTEER_ROLES.find((r) => r.id === contract.role);
      document.getElementById("vol-role-info").textContent = role ? role.desc : "";
      document.getElementById("vol-advantage").innerHTML =
        `<strong>${esc(advantage.label)}</strong><br>` +
        `Salaire proposé ${esc(formatEUR(contract.salaryEUR))}/an · niveau attendu pour lui ` +
        `${esc(formatEUR(advantage.expectedSalaryEUR))}/an · ${contract.years} an${contract.years > 1 ? "s" : ""} · ` +
        `${esc(volunteerRoleLabel(contract.role))}.<br>` +
        `<small>Sa situation compte aussi : club actuel, temps de jeu probable, risque du projet. Rien n'est garanti.</small>`;
    };
    [salaryEl, yearsEl, roleEl].forEach((el) => {
      el.addEventListener("input", refreshAdvantage);
      el.addEventListener("change", refreshAdvantage);
    });
    refreshAdvantage();
    document.getElementById("vol-ask-cancel").addEventListener("click", closeSheet);
    let askSubmitting = false;
    document.getElementById("vol-ask-form").addEventListener("submit", async (event) => {
      event.preventDefault();
      if (askSubmitting) return;
      // askedKeys garde la trace, mais une acceptation effacée par
      // un changement de club/scénario/manager peut être redemandée
      // pour le nouveau projet (le bouton l'annonce). Seuls un refus
      // définitif, une acceptation en cours ou l'effectif bloquent.
      if (statusOf(p.key) !== "available") {
        showToast("Demande déjà faite à ce joueur : pas de harcèlement");
        closeSheet();
        return;
      }
      const validation = validateVolunteerSelection(state.accepted);
      if (validation.count >= VOLUNTEER_MAX ||
          (p.pos === 0 && validation.byLine.Gardiens >= 2)) {
        showToast(validation.count >= VOLUNTEER_MAX
          ? "Groupe plein (23/23) : retire un volontaire avant de demander à un autre"
          : "Déjà 2 gardiens : retire-en un avant de demander à un autre gardien");
        return;
      }
      askSubmitting = true;
      const verdict = evaluateVolunteerRequest({
        entry,
        targetClub: target.club,
        targetLeague: target.league,
        scenarioId,
        contract: readContract(),
        selectedCount: validation.count,
        positionCount: validation.byPosition[p.pos] || 0,
      });
      if (!state.askedKeys.includes(p.key)) state.askedKeys.push(p.key);
      let record = null;
      if (verdict.accepted) {
        record = volunteerSquadRecord(entry, verdict.contract, scenarioId,
          options.joinedSeason || 1);
        state.accepted.push(record);
        if (options.onAccepted) await options.onAccepted(record, state);
      } else {
        state.refused.push({ key: p.key, name: p.name,
          reasons: verdict.reasons, season: options.joinedSeason || 1 });
        if (options.onRefused) await options.onRefused(entry, verdict, state);
      }
      if (options.onChange) options.onChange(state);
      openSheet(verdict.accepted
        ? `✅ ${p.name} accepte d'être volontaire`
        : `🚪 ${p.name} décline`, `
        <p class="lead">${verdict.accepted
          ? `<strong>${esc(p.name)}</strong> rejoint la construction d'équipe sans prix de transfert.
             Contrat : ${esc(formatEUR(verdict.contract.salaryEUR))}/an promis · ${verdict.contract.years} an${verdict.contract.years > 1 ? "s" : ""} ·
             ${esc(volunteerRoleLabel(verdict.contract.role))}. Négociation après la première saison pour rester.`
          : `<strong>${esc(p.name)}</strong> refuse de venir en volontaire. Refus définitif en volontaire
             pour cette carrière ; il reste accessible uniquement sur le marché des transferts.`}</p>
        ${verdict.reasons.map((r) => `<p style="margin:6px 0">• ${esc(r)}</p>`).join("")}
        <button class="btn btn-primary" id="vol-verdict-ok" type="button">Continuer la sélection</button>`);
      document.getElementById("vol-verdict-ok").addEventListener("click", () => {
        closeSheet();
        refreshAll();
      });
      refreshAll();
    });
  }

  let debounce = null;
  const onSearch = () => {
    filters.q = $("vol-q").value;
    clearTimeout(debounce);
    debounce = setTimeout(refreshResults, 180);
  };
  $("vol-q").addEventListener("input", onSearch);
  $("vol-q").addEventListener("paste", () => setTimeout(onSearch, 0));
  $("vol-q").addEventListener("change", onSearch);
  $("vol-q").addEventListener("search", onSearch);
  $("vol-pos").addEventListener("change", (e) => {
    filters.pos = e.target.value; filters.line = ""; refreshResults();
  });
  $("vol-age").addEventListener("change", (e) => { filters.age = e.target.value; refreshResults(); });
  $("vol-profile").addEventListener("change", (e) => { filters.profile = e.target.value; refreshResults(); });
  $("vol-value").addEventListener("change", (e) => { filters.maxValue = e.target.value; refreshResults(); });
  $("vol-league").addEventListener("change", (e) => {
    filters.leagueId = e.target.value;
    filters.clubId = "";
    fillClubs();
    refreshResults();
  });
  $("vol-club").addEventListener("change", (e) => { filters.clubId = e.target.value; refreshResults(); });
  container.querySelectorAll("[data-vol-quick]").forEach((b) =>
    b.addEventListener("click", () => {
      const quick = b.dataset.volQuick;
      // Défense/Milieu/Attaque filtrent la ligne entière, pas un
      // seul poste (avant : Défense = DC seulement, Attaque = BU).
      if (quick === "def") { filters.line = "Défense"; filters.pos = ""; }
      else if (quick === "mid") { filters.line = "Milieu"; filters.pos = ""; }
      else if (quick === "att") { filters.line = "Attaque"; filters.pos = ""; }
      else { filters.line = ""; filters.pos = quick; }
      $("vol-pos").value = filters.pos;
      refreshResults();
    }));

  fillClubs();
  refreshAll();
  return { state, refresh: refreshAll, eligibleTotal };
}

// Négociation après la première saison : le volontaire négocie pour
// rester. Acceptation, contre-proposition à prendre ou à laisser,
// ou refus et départ libre.
export function openVolunteerRenewalSheet(player, options) {
  const scenarioId = options.scenarioId || "mort";
  const entry = { player, club: options.club, league: options.league };
  const current = player.volunteer?.contract || {};
  const defaults = {
    salaryEUR: Math.max(current.salaryEUR || 0,
      Math.round((player.volunteer?.valueEUR || 5000000) * 0.05 / 10000) * 10000),
    years: 2,
    role: current.role || "rotation",
  };
  openSheet(`📝 ${player.name} négocie pour rester`, `
    <p class="lead">Il a donné sa première saison dans l'esprit volontaire.
    Maintenant il négocie un vrai contrat pour rester. S'il refuse, il part libre, sans indemnité.</p>
    <section class="card">
      <p style="margin:0"><strong>${esc(player.name)}</strong> · ${player.age || "?"} ans ·
      venu de ${esc(player.volunteer?.fromClubName || "la base")} en volontaire<br>
      <span class="club-meta">Contrat de départ : ${esc(formatEUR(current.salaryEUR || 0))}/an promis ·
      ${esc(volunteerRoleLabel(current.role))} · moral ${Math.round(player.morale ?? 55)} % ·
      ton budget : ${esc(formatEUR(options.budgetEUR || 0))}</span></p>
    </section>
    <form id="vol-renew-form">
      <div class="field"><label for="vol-renew-salary">Salaire annuel proposé (milliers d'euros)</label>
        <input id="vol-renew-salary" type="number" inputmode="numeric" min="0" max="5000" step="10"
          value="${Math.round(defaults.salaryEUR / 1000)}">
        <div class="hint">La première année de salaire sera débitée de ton budget si il accepte.</div></div>
      <div class="field"><label for="vol-renew-years">Années de contrat</label>
        <select id="vol-renew-years">${[1, 2, 3, 4].map((y) =>
          `<option value="${y}" ${y === defaults.years ? "selected" : ""}>${y} an${y > 1 ? "s" : ""}</option>`).join("")}
        </select></div>
      <div class="field"><label for="vol-renew-role">Rôle promis</label>
        <select id="vol-renew-role">${VOLUNTEER_ROLES.map((r) =>
          `<option value="${r.id}" ${r.id === defaults.role ? "selected" : ""}>${esc(r.label)}</option>`).join("")}
        </select></div>
      <button class="btn btn-primary" type="submit">📨 Proposer la prolongation</button>
      <button class="btn btn-ghost" id="vol-renew-cancel" type="button">Plus tard</button>
    </form>`);
  document.getElementById("vol-renew-cancel").addEventListener("click", closeSheet);
  let renewalSettled = false;
  const settleOnce = async (fn) => {
    if (renewalSettled) return;
    renewalSettled = true;
    await fn();
    closeSheet();
  };
  document.getElementById("vol-renew-form").addEventListener("submit", (event) => {
    event.preventDefault();
    if (renewalSettled) return;
    const offer = normalizeVolunteerContract({
      salaryEUR: Math.round((Number(document.getElementById("vol-renew-salary").value) || 0) * 1000),
      years: Number(document.getElementById("vol-renew-years").value),
      role: document.getElementById("vol-renew-role").value,
    }, entry, scenarioId);
    const verdict = evaluateVolunteerRenewal({
      player,
      club: options.club,
      league: options.league,
      scenarioId,
      offer,
      budgetEUR: options.budgetEUR || 0,
      confidence: options.confidence,
      fans: options.fans,
    });
    if (verdict.outcome === "accepte") {
      openSheet(`✅ ${player.name} prolonge`, `
        ${verdict.reasons.map((r) => `<p style="margin:6px 0">• ${esc(r)}</p>`).join("")}
        <button class="btn btn-primary" id="vol-renew-ok" type="button">Valider la prolongation</button>`);
      document.getElementById("vol-renew-ok").addEventListener("click", () =>
        settleOnce(() => options.onAccept(verdict.contract)));
      return;
    }
    if (verdict.outcome === "contre") {
      openSheet(`↩️ Contre-proposition de ${player.name}`, `
        ${verdict.reasons.map((r) => `<p style="margin:6px 0">• ${esc(r)}</p>`).join("")}
        <button class="btn btn-primary" id="vol-renew-counter" type="button">
          Accepter ${esc(formatEUR(verdict.counterEUR))}/an</button>
        <button class="btn btn-ghost" id="vol-renew-leave" type="button">
          Refuser : il part libre</button>`);
      document.getElementById("vol-renew-counter").addEventListener("click", () =>
        settleOnce(() => options.onAccept(
          { ...verdict.contract, salaryEUR: verdict.counterEUR })));
      document.getElementById("vol-renew-leave").addEventListener("click", () =>
        settleOnce(() => options.onDepart(
          "Contre-proposition refusée après la première saison")));
      return;
    }
    openSheet(`🚪 ${player.name} part libre`, `
      ${verdict.reasons.map((r) => `<p style="margin:6px 0">• ${esc(r)}</p>`).join("")}
      <button class="btn btn-primary" id="vol-renew-depart" type="button">Acter son départ</button>`);
    document.getElementById("vol-renew-depart").addEventListener("click", () =>
      settleOnce(() => options.onDepart("Négociation de prolongation refusée")));
  });
}
