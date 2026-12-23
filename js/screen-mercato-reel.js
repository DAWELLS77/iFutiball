// iFutiball — écran mise à jour mercato réel (chargé à la demande).
// Aperçu avant application, conflits protégés, historique, annulation.
import { career, closeSheet, clubAnywhere, esc, formatEUR, openSheet,
  persist, render, showToast, takeAutoBackup } from "./app.js";
import { ensurePlayers, playersModule } from "./app.js";
import { applyMercatoReel, ensureMercatoReel, fetchMercatoReelUpdate,
  mercatoReelTypeLabel, mercatoWindowStatus, previewMercatoReel,
  undoLastMercatoReel } from "./mercato-reel.js";

function clubName(clubId) {
  if (!clubId) return "Libre";
  const found = clubAnywhere(clubId);
  return found ? (found.club.nomReel || found.club.nom) : clubId;
}
function fmtDate(iso) {
  if (!iso) return "jamais";
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  return Number.isNaN(d.getTime()) ? iso
    : d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
}
function moveLine(item) {
  const m = item.move;
  const fee = m.feeEUR ? ` · ${esc(formatEUR(m.feeEUR))}` : "";
  return `<li><strong>${esc(m.player)}</strong>
    <small class="club-meta">${esc(clubName(m.fromClubId))} → ${esc(clubName(m.toClubId))}
    · ${esc(mercatoReelTypeLabel(m.type))} · ${esc(fmtDate(m.date))}${fee}</small></li>`;
}

export function mercatoReelStatusHtml() {
  const status = mercatoWindowStatus();
  const state = career ? ensureMercatoReel(career) : null;
  const windowText = status.open
    ? `🟢 ${esc(status.current.label)} en cours, vérification automatique une fois par jour.`
    : `⚪ Hors fenêtre de mercato : aucune vérification automatique.
       Prochaine fenêtre : ${esc(status.next.label)} dès le ${esc(fmtDate(status.next.start.toISOString().slice(0, 10)))}.`;
  const applied = state && state.appliedVersion
    ? `Version appliquée : <strong>v${state.appliedVersion}</strong>${state.lastAppliedAt ? ` le ${esc(fmtDate(state.lastAppliedAt))}` : ""}.`
    : "Aucune mise à jour mercato réel appliquée pour l'instant.";
  const available = state && state.availableVersion > state.appliedVersion
    ? `<span class="chip chip--gold">Nouvelle version v${state.availableVersion} disponible</span>` : "";
  const lastCheck = state
    ? `Dernière vérification : ${esc(fmtDate(state.lastCheckAt))}.` : "";
  return `<p class="club-meta">${windowText}</p>
    <p class="club-meta">${applied} ${lastCheck}</p>${available}`;
}

export function bindMercatoReelButtons(root = document) {
  root.querySelectorAll("[data-mercato-reel]").forEach((btn) => {
    if (btn.dataset.bound) return;
    btn.dataset.bound = "1";
    btn.addEventListener("click", () => openMercatoReelSheet());
  });
}

export async function openMercatoReelSheet() {
  const state = career ? ensureMercatoReel(career) : null;
  const history = state && state.history.length ? `
    <h3 class="section-title">Historique</h3>
    <ul class="plain-list">
      ${[...state.history].reverse().slice(0, 10).map((h) => `<li>
        <strong>v${h.version}</strong>
        <small class="club-meta">publiée le ${esc(fmtDate(h.publishedAt))},
        appliquée le ${esc(fmtDate(h.appliedAt))} ·
        ${h.moveIds.length} mouvement(s)${h.conflicts.length ? ` · ${h.conflicts.length} conflit(s) protégé(s)` : ""}</small>
      </li>`).join("")}
    </ul>
    <button class="btn btn-ghost btn-small" id="mr-undo" type="button">
      ↩️ Annuler la dernière mise à jour (v${state.history[state.history.length - 1].version})</button>` : "";
  openSheet("🌍 Mercato réel", `
    <p class="lead">Les transferts confirmés du monde réel, téléchargés
    puis appliqués à ta carrière après ton aperçu. Ton club et tes
    joueurs de carrière sont protégés : jamais déplacés par une mise à jour.</p>
    ${mercatoReelStatusHtml()}
    ${career ? "" : `<p class="club-meta">Crée d'abord une carrière pour appliquer une mise à jour.</p>`}
    <div class="match-actions" style="flex-direction:column;align-items:stretch">
      <button class="btn btn-primary" id="mr-download" type="button" ${career ? "" : "disabled"}>
        ⬇️ Télécharger la mise à jour mercato réel</button>
      <button class="btn btn-ghost" id="mr-close" type="button">Fermer</button>
    </div>
    <div id="mr-result" role="status" aria-live="polite"></div>
    ${history}`);
  document.getElementById("mr-close").addEventListener("click", closeSheet);
  const undo = document.getElementById("mr-undo");
  if (undo) undo.addEventListener("click", async () => {
    const mod = await ensurePlayers();
    const res = undoLastMercatoReel(career, mod);
    if (res.undone) {
      await persist();
      showToast(`Mise à jour mercato réel v${res.version} annulée ↩️`);
      closeSheet();
      render();
    }
  });
  const download = document.getElementById("mr-download");
  if (download) download.addEventListener("click", async () => {
    download.disabled = true;
    download.textContent = "⏳ Téléchargement…";
    const result = document.getElementById("mr-result");
    try {
      const [update, mod] = await Promise.all([
        fetchMercatoReelUpdate(), ensurePlayers()]);
      if (!mod) throw new Error("Base joueurs impossible à charger. Rien n'a été modifié.");
      const st = ensureMercatoReel(career);
      st.lastCheckAt = new Date().toISOString();
      st.availableVersion = Math.max(st.availableVersion, update.version);
      await persist();
      const preview = previewMercatoReel(career, update, mod);
      showPreview(preview, mod);
    } catch (err) {
      result.innerHTML = `<p class="club-meta">⚠️ ${esc(err.message || "Téléchargement impossible. Rien n'a été modifié.")}</p>`;
      download.disabled = false;
      download.textContent = "⬇️ Télécharger la mise à jour mercato réel";
    }
  });
}

function showPreview(preview, mod) {
  const { update, counts } = preview;
  const conflicts = preview.items.filter((i) =>
    i.status === "conflict" || i.status === "unmatched" || i.status === "future");
  const clubSections = preview.byClub.slice(0, 30).map((bucket) => `
    <h4 class="section-title">${esc(clubName(bucket.clubId))}</h4>
    ${bucket.arrivals.length ? `<p class="club-meta">Arrivées</p>
      <ul class="plain-list">${bucket.arrivals.slice(0, 20).map(moveLine).join("")}</ul>` : ""}
    ${bucket.loans.length ? `<p class="club-meta">Prêts / retours de prêt</p>
      <ul class="plain-list">${bucket.loans.slice(0, 20).map(moveLine).join("")}</ul>` : ""}
    ${bucket.departures.length ? `<p class="club-meta">Départs</p>
      <ul class="plain-list">${bucket.departures.slice(0, 20).map(moveLine).join("")}</ul>` : ""}`).join("");
  openSheet(`🌍 Aperçu mercato réel v${update.version}`, `
    <p class="lead">Publiée le ${esc(fmtDate(update.publishedAt))}.
    ${esc(update.note || "")}</p>
    <div class="badge-row">
      <span class="chip chip--gold">${counts.apply} à appliquer</span>
      <span class="chip">${counts.conflict} conflit(s) protégé(s)</span>
      <span class="chip chip--muted">${counts.already} déjà fait(s)</span>
      ${counts.unmatched ? `<span class="chip">${counts.unmatched} introuvable(s)</span>` : ""}
      ${counts.future ? `<span class="chip">${counts.future} pas encore effectif(s)</span>` : ""}
    </div>
    ${clubSections || `<p class="club-meta">Aucun mouvement à appliquer dans cette version.</p>`}
    ${conflicts.length ? `<h3 class="section-title">🛡️ Conflits et mouvements non appliqués</h3>
      <ul class="plain-list">${conflicts.slice(0, 30).map((item) => `
        <li><strong>${esc(item.move.player)}</strong>
        <small class="club-meta">${esc(clubName(item.move.fromClubId))} → ${esc(clubName(item.move.toClubId))} · ${esc(item.reason)}</small></li>`).join("")}</ul>` : ""}
    <p class="club-meta">Source : ${esc(update.source || "Spark")}.
    Ton effectif, ta collection et ton club ne seront pas touchés.</p>
    <div class="match-actions" style="flex-direction:column;align-items:stretch">
      <button class="btn btn-primary" id="mr-apply" type="button" ${counts.apply ? "" : "disabled"}>
        ✅ Appliquer à ma carrière (${counts.apply})</button>
      <button class="btn btn-ghost" id="mr-cancel" type="button">Annuler, ne rien appliquer</button>
    </div>`);
  document.getElementById("mr-cancel").addEventListener("click", closeSheet);
  const apply = document.getElementById("mr-apply");
  if (apply) apply.addEventListener("click", async () => {
    apply.disabled = true;
    try {
      // Filet joueur : sauvegarde automatique avant application.
      // Échec non bloquant ici (l'application reste annulable via
      // l'historique mercato réel) : journalisé, on continue.
      await takeAutoBackup("avant-mercato-reel");
      const res = applyMercatoReel(career, preview, mod);
      await persist();
      closeSheet();
      render();
      showToast(res.alreadyApplied
        ? `Mercato réel v${update.version} déjà appliqué, rien en double ✓`
        : `Mercato réel v${update.version} appliqué : ${res.applied} mouvement(s) 🌍`);
    } catch (err) {
      apply.disabled = false;
      showToast(err.message || "Application impossible, rien n'a été modifié.");
    }
  });
}
