// iFutiball — module d'écran chargé à la demande (v17 découpage).
import { APP_CACHE_VERSION, APP_VERSION } from "./version.js";
import { checkForAppUpdate, currentCacheVersion, UPDATE_STATES } from "./app-update.js";
import { bindMercatoReelButtons, mercatoReelStatusHtml } from "./screen-mercato-reel.js";
import { COACHES, LEAGUES, PATHS, TROPHY_TARGETS, app, applyImportedSettings, career, closeSheet, coachAvatarHtml, coachCurrentClub, coachInfoHtml, coachProfile, coachesByPath, computeStats, confirmSheet, customManagers, customPortraits, deleteCareer, deleteCustomManager, ensureBudget, ensureWorld, esc, evaluateMissions, exportCareerJson, exportableSettings, findCoach, findPath, findScenario, importCareerFlow, persist, playstyleLabel, render, renewMissions, replaceCustomPortraits, saveCustomManagers, saveIndicator, managerIdentityHtml, searchCoaches, seasonLabel, setCareer, setCustomManagers, setCustomPortraits, showToast, statsRow, takeAutoBackup, viewNeedCareer } from "./app.js";
import { clearJournal, formatJournalExport, loadJournal, recordError }
  from "./error-journal.js";
import { guideDefaultEnabled, loadGuideState, setGuideEnabled, startGuide }
  from "./guide.js";
import { exactDisplayEnabled, setExactDisplay } from "./display-mode.js";

export function viewStats() {
  if (!career) { viewNeedCareer("📊 Statistiques", "Victoires, buts et série en cours apparaîtront dès ta première carrière créée."); return; }
  const s = computeStats(career);
  const streakText = s.streak
    ? `${s.streak.count} ${s.streak.type === "V" ? "victoire(s)" : s.streak.type === "N" ? "nul(s)" : "défaite(s)"} de suite`
    : "—";
  app.innerHTML = `
    <h1>Statistiques</h1>
    <p class="lead">${esc(career.club.name)} · Saison ${esc(seasonLabel(career))}</p>
    <section class="card">
      ${statsRow(s)}
      <div class="stat-row">
        <div class="stat-box"><b>${s.points}</b><span>Points</span></div>
        <div class="stat-box"><b>${s.goalsFor}</b><span>Buts pour</span></div>
        <div class="stat-box"><b>${s.goalsAgainst}</b><span>Buts contre</span></div>
        <div class="stat-box"><b>${s.goalDiff > 0 ? "+" : ""}${s.goalDiff}</b><span>Différence</span></div>
      </div>
      <p style="margin:16px 0 0">Série en cours : <strong>${esc(streakText)}</strong></p>
      ${s.form.length ? `<p style="margin:10px 0 0">Forme : <span class="form-badges" style="display:inline-flex;vertical-align:middle">${s.form.map((o) => `<span class="badge badge-${o}">${o}</span>`).join("")}</span></p>` : ""}
    </section>
    ${s.played === 0 ? `<div class="card empty">Joue ton premier match et saisis le résultat : tes statistiques apparaîtront ici.</div>` : ""}`;
}

export function viewCoaches() {
  app.innerHTML = `
    <header class="screen-head"><p class="eyebrow">Équipe</p>
    <h1>Entraîneurs</h1>
    <p class="muted">${COACHES.length} managers du jeu, classés par vrai parcours.</p></header>
    <details class="fold"><summary>Comment ça marche — Voir plus</summary><div class="fold-body">
    <p class="club-meta">Plus tes managers personnalisés créés et verrouillés. À la création, tu incarnes celui que tu choisis : la carrière porte son nom, sa formation, ses styles et sa philosophie sont automatiques, et tu ajoutes ta sous-tactique / sous-philosophie personnelle. Les légendes sans carte entraîneur dans le jeu (Ancelotti, Simeone, Zidane…) ne sont pas là : pas de faux noms.</p>
    <p class="club-meta">Portraits base : cartes manager eFootball via PesLig, photos TheSportsDB · jeu fan gratuit, non affilié à Konami.</p>
    </div></details>
    <div class="match-actions"><a class="btn btn-primary btn-small" href="#/manager-personnalise">⭐ Créer mon manager personnalisé</a></div>
    <div class="field"><input id="coach-q" type="search" placeholder="🔎 Chercher un entraîneur…" aria-label="Chercher un entraîneur"></div>
    <div id="coach-list"></div>`;
  const listEl = document.getElementById("coach-list");
  const renderList = (q) => {
    const allowed = q ? new Set(searchCoaches(q, 100).map((c) => c.id)) : null;
    listEl.innerHTML = PATHS.map((path) => {
      const coaches = coachesByPath(path.id).filter((c) => !allowed || allowed.has(c.id));
      if (!coaches.length) return "";
      return `<section class="card">
        <h2 style="margin-top:0">${path.icon} ${esc(path.nom)} <small>(${coaches.length})</small></h2>
        <p class="club-meta">${esc(path.desc)}</p>
        ${(q ? coaches : coaches.slice(0, 8)).map((c) => {
          const profile = coachProfile(c, LEAGUES);
          const current = coachCurrentClub(c, LEAGUES);
          return `<article class="coach-row">
          ${coachAvatarHtml(c, 52)}
          <div>
            <strong>${esc(c.nom)}</strong>${c.custom ? ` <span class="manager-custom-badge">⭐ créé par toi · verrouillé</span>` : ""} <span class="club-meta">${esc(c.nationalite)} · réputation ${profile.reputation}/100 (${esc(profile.reputationLabel)})</span>
            <div class="club-meta">${current
              ? `Club actuel${c.custom ? "" : " dans la base"} : ${esc(current.club.nom)}${current.club.nomReel !== current.club.nom ? ` (${esc(current.club.nomReel)})` : ""} · ${esc(current.league.nom)}`
              : esc(c.statut)}</div>
            <div class="club-meta">🔒 ${esc(c.formation)} · ${c.styles.map((st) => esc(playstyleLabel(st))).join(" · ")}</div>
            <div class="club-meta">Philosophie : ${esc(profile.philosophy)}</div>
            <div class="club-meta">${esc(c.resume)}</div>
            ${c.custom ? `<button class="btn btn-ghost btn-small" type="button" data-delete-custom-manager="${esc(c.id)}">🗑️ Effacer ce manager créé</button>` : ""}
          </div>
        </article>`;
        }).join("")}
        ${!q && coaches.length > 8 ? `<p class="club-meta">… et ${coaches.length - 8} autres dans ce parcours : cherche un nom pour les voir.</p>` : ""}
      </section>`;
    }).join("") || `<section class="card"><p class="lead" style="margin:0">Aucun entraîneur trouvé.</p></section>`;
    listEl.querySelectorAll("[data-delete-custom-manager]").forEach((b) =>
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
              closeSheet(); render(); showToast(`${coach.nom} effacé`);
            } else showToast("Effacement impossible sur cet appareil");
          }, "Oui, effacer ce manager");
      }));
  };
  renderList("");
  // Recherche débouncée comme joueurs/mercato : avant, chaque frappe
  // reconstruisait les 64+ cartes entraîneurs sur le fil principal.
  let coachDebounce = null;
  document.getElementById("coach-q").addEventListener("input", (e) => {
    const q = e.target.value.trim();
    clearTimeout(coachDebounce);
    coachDebounce = setTimeout(() => renderList(q), 180);
  });
}

export function viewMissions() {
  if (!career) { viewNeedCareer("🎯 Missions", "La direction te donnera des missions de saison dès ta carrière créée, selon ton parcours d'entraîneur."); return; }
  const ev = evaluateMissions(career);
  const coach = career.coachId ? findCoach(career.coachId) : null;
  const path = career.pathId ? findPath(career.pathId) : null;
  app.innerHTML = `
    <h1>🎯 Missions de la direction</h1>
    <p class="lead">La direction de ${esc(career.club.name)} te fixe des objectifs sur tes ${20} premiers matchs joués.
    ${path ? `Parcours : ${path.icon} ${esc(path.nom)}.` : "Manager libre."}
    Scénario : ${findScenario(career.scenarioId).icon} ${esc(findScenario(career.scenarioId).nom)}${career.scenarioId === "defi" ? ` — rêve : ${esc((TROPHY_TARGETS.find((t) => t.id === career.trophyTarget) || {}).label || "")}` : ""}.
    ${coach ? `Manager incarné : ${esc(coach.nom)} (🔒 ${esc(coach.formation)} · ${coach.styles.map((st) => esc(playstyleLabel(st))).join(" · ")}).` : ""}</p>
    ${managerIdentityHtml() ? `<section class="card">${managerIdentityHtml()}</section>` : ""}
    <section class="card">
      <h2 style="margin-top:0">Confiance de la direction : ${ev.confidence} %</h2>
      <div class="confidence"><div class="confidence-bar" style="width:${ev.confidence}%"></div></div>
      <p class="club-meta" style="margin:8px 0 0">Chaque mission accomplie : +12 %. Chaque mission échouée : −10 %.
      Progression calculée automatiquement depuis tes résultats saisis (${ev.played} match${ev.played > 1 ? "s" : ""} joué${ev.played > 1 ? "s" : ""}).</p>
    </section>
    ${ev.missions.map((m) => `<section class="card mission mission-${m.status}">
      <div class="mission-top"><strong>${esc(m.label)}</strong>
      <span class="badge ${m.status === "accomplie" ? "badge-V" : m.status === "echouee" ? "badge-D" : "badge-N"}">${m.status === "accomplie" ? "Accomplie ✓" : m.status === "echouee" ? "Échouée" : "En cours"}</span></div>
      <div class="confidence"><div class="confidence-bar" style="width:${Math.min(100, Math.round((m.progress / m.target) * 100))}%"></div></div>
      <p class="club-meta" style="margin:8px 0 0">Progression : ${m.progress} / ${m.target}</p>
    </section>`).join("")}
    ${!career.coachId ? `<section class="card">
      <h2 style="margin-top:0">🧠 Choisir ton parcours et ton entraîneur</h2>
      <p class="club-meta">Ta carrière date d'avant l'étape 3 : tu peux ajouter un entraîneur du jeu maintenant.
      Ses missions remplaceront les missions actuelles, adaptées à son parcours.</p>
      <div class="field"><label for="m-path">Parcours</label>
        <select id="m-path">${PATHS.map((pp) => `<option value="${pp.id}">${pp.icon} ${esc(pp.nom)}</option>`).join("")}</select></div>
      <div class="field"><label for="m-coach">Entraîneur</label><select id="m-coach"></select>
      <div class="hint" id="m-coach-info"></div></div>
      <button class="btn btn-primary" id="m-apply" type="button">Valider cet entraîneur</button>
    </section>` : ""}
    <button class="btn btn-ghost" id="m-renew" type="button">🔄 Nouvelles missions de la direction</button>`;
  document.getElementById("m-renew").addEventListener("click", () => confirmSheet(
    "Nouvelles missions ?",
    "La direction te donnera de nouvelles missions, adaptées à ton parcours et à ta difficulté. Les missions actuelles seront remplacées.",
    async () => { renewMissions(career); await persist(); closeSheet(); render(); showToast("Nouvelles missions reçues 🎯"); },
    "Oui, nouvelles missions"
  ));
  const mPath = document.getElementById("m-path");
  if (mPath) {
    const mCoach = document.getElementById("m-coach");
    const fill = () => {
      const list = coachesByPath(mPath.value);
      mCoach.innerHTML = list.map((c) => `<option value="${c.id}">${esc(c.nom)} — ${esc(c.formation)} · ${c.styles.map((st) => esc(playstyleLabel(st))).join("/")}</option>`).join("");
      const coach = findCoach(mCoach.value);
      document.getElementById("m-coach-info").innerHTML = coach ? coachInfoHtml(coach, coach.resume) : "";
    };
    mPath.addEventListener("change", fill);
    mCoach.addEventListener("change", fill);
    fill();
    document.getElementById("m-apply").addEventListener("click", () => {
      const coach = findCoach(mCoach.value);
      if (!coach) return;
      // Remplacement destructif (missions et identité actuelles
      // écrasées) : code de confirmation comme partout ailleurs.
      confirmSheet("Valider cet entraîneur ?",
        `${coach.nom} deviendra ton entraîneur et ses missions remplaceront les missions actuelles de ta carrière.`,
        async () => {
          const profile = coachProfile(coach, LEAGUES);
          Object.assign(career, { pathId: mPath.value, coachId: coach.id,
            formation: coach.formation, playstyle: coach.styles[0], manager: coach.nom,
            managerProfile: profile,
            coachStyle: { terrain: profile.baseTerrain, horsTerrain: profile.baseHorsTerrain,
              subTactic: "aucune", subPhilosophy: "aucune" } });
          renewMissions(career);
          await persist();
          closeSheet();
          showToast(`${coach.nom} prend l'équipe 🧠`);
          render();
        }, "Oui, valider cet entraîneur");
    });
  }
}

// Sécurité & journal (lot A) : sauvegardes automatiques rotatives
// (restauration en un tap, code 4 chiffres si elle écrase la
// carrière actuelle) + journal d'erreurs local partageable.
// Rempli en asynchrone : la liste ne bloque jamais les Réglages.
async function fillSecurityCard() {
  const body = document.getElementById("s-securite-body");
  if (!body) return;
  let backups = [];
  let labels = {};
  try {
    const mod = await import("./backups-auto.js");
    labels = mod.BACKUP_REASON_LABELS;
    backups = await mod.listAutoBackups();
  } catch (_) { /* liste vide, journal ci-dessous quand même */ }
  if (!document.getElementById("s-securite-body")) return;
  const journal = loadJournal();
  const last = journal[journal.length - 1];
  const fmtWhen = (iso) => {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? iso
      : d.toLocaleString("fr-FR", { day: "numeric", month: "short",
        hour: "2-digit", minute: "2-digit" });
  };
  body.innerHTML = `
    ${backups.length ? `<ul class="plain-list">${backups.map((b) => `
      <li><strong>${esc(b.clubName || "Sans carrière")}</strong>${b.season ? ` · saison ${b.season}` : ""}
        <small class="club-meta">${esc(fmtWhen(b.at))} · ${esc(labels[b.reason] || "Sauvegarde automatique")}${b.sansPortraits ? " · sans portraits (trop gros)" : ""}</small>
        <button class="btn btn-ghost btn-small" type="button"
          data-restore-backup="${b.id}">↩️ Restaurer</button></li>`).join("")}
      </ul>`
    : `<small>Aucune sauvegarde automatique pour l'instant : la première
      sera prise au prochain démarrage avec une carrière, ou avant un
      import, un mercato réel ou un effacement.</small>`}
    <small>Journal d'erreurs : <strong>${journal.length}</strong> entrée${journal.length > 1 ? "s" : ""}${last ? ` · dernier souci le ${esc(fmtWhen(last.at))} (écran ${esc(last.route)})` : " · aucun souci enregistré 🎉"}</small>
    <button class="btn btn-ghost" id="s-journal-share" type="button">📤 Partager le journal</button>
    ${journal.length ? `<button class="btn btn-ghost" id="s-journal-clear" type="button">🧹 Vider le journal</button>` : ""}`;
  body.querySelectorAll("[data-restore-backup]").forEach((btn) =>
    btn.addEventListener("click", () =>
      restoreAutoBackup(Number(btn.dataset.restoreBackup))));
  const shareBtn = document.getElementById("s-journal-share");
  if (shareBtn) shareBtn.addEventListener("click", shareJournal);
  const clearBtn = document.getElementById("s-journal-clear");
  if (clearBtn) clearBtn.addEventListener("click", () => {
    clearJournal();
    showToast("Journal vidé ✓");
    fillSecurityCard();
  });
}

async function shareJournal() {
  const text = formatJournalExport(loadJournal());
  const name = `ifutiball-journal-${new Date().toISOString().slice(0, 10)}.txt`;
  try {
    const file = new File([text], name, { type: "text/plain" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file],
        title: "Journal d'erreurs iFutiball" });
      showToast("Journal partagé ✓");
      return;
    }
    if (navigator.share) {
      await navigator.share({ title: "Journal d'erreurs iFutiball", text });
      showToast("Journal partagé ✓");
      return;
    }
    throw new Error("partage natif indisponible");
  } catch (err) {
    if (err && err.name === "AbortError") return; // annulé par Dawells
    try {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      showToast("Journal téléchargé ✓");
    } catch (_) {
      try {
        await navigator.clipboard.writeText(text);
        showToast("Journal copié ✓");
      } catch (__) {
        showToast("Partage du journal impossible sur cet appareil");
      }
    }
  }
}

// Restauration d'une sauvegarde automatique : même validation que
// l'import (checksum, migrations). Code 4 chiffres si elle écrase
// la carrière/portraits/managers actuels ; sauvegarde de l'état
// actuel prise juste avant (rotation), annulation si elle échoue
// alors qu'on écrase quelque chose.
async function restoreAutoBackup(id) {
  let bundle, meta, plan;
  try {
    const mod = await import("./backups-auto.js");
    ({ bundle, meta } = await mod.getAutoBackupBundle(id));
    plan = mod.planRestore(bundle, {
      hasCareer: Boolean(career),
      hasPortraits: Boolean(Object.keys(customPortraits).length),
      hasManagers: Boolean(customManagers.length),
    });
  } catch (err) {
    recordError({ kind: "error", name: "Restauration",
      message: (err && err.message) || "Restauration impossible",
      route: "reglages" });
    showToast((err && err.message) || "Restauration impossible");
    return;
  }
  const apply = async () => {
    const backup = await takeAutoBackup("avant-restauration");
    if (!backup.ok && plan.needsCode) {
      closeSheet();
      showToast("Restauration annulée : sauvegarde de l'état actuel impossible (stockage plein ?). Rien n'a été modifié.");
      return;
    }
    const problems = [];
    try {
      if (bundle.career) {
        setCareer(bundle.career);
        ensureBudget(); ensureWorld();
      }
      if (Object.keys(bundle.customPortraits).length) {
        setCustomPortraits(
          await replaceCustomPortraits(bundle.customPortraits));
      }
      if (bundle.customManagers.length) {
        const saved = await saveCustomManagers(bundle.customManagers);
        if (saved) setCustomManagers(saved);
        else problems.push("managers non enregistrés (stockage plein ?)");
      }
      applyImportedSettings(bundle.settings);
      if (career && !(await persist())) {
        problems.push("sauvegarde impossible sur cet appareil");
      }
    } catch (_) {
      problems.push("une partie de la restauration a échoué");
    }
    closeSheet();
    location.hash = "#/accueil"; render();
    showToast(problems.length
      ? `Restauration partielle : ${problems.join(" ; ")}`
      : `Sauvegarde restaurée : ${meta.clubName || "données"} ✓`);
  };
  const when = new Date(meta.at).toLocaleString("fr-FR",
    { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
  if (plan.needsCode) {
    confirmSheet("Restaurer cette sauvegarde ?",
      `La sauvegarde du ${when} (${meta.clubName || "sans carrière"}${meta.season ? `, saison ${meta.season}` : ""}) remplacera ${plan.overwritesCareer ? `ta carrière actuelle (${career.club.name})` : "des données actuelles"}. L'état actuel sera d'abord gardé en sauvegarde automatique.`,
      apply, "Oui, restaurer");
  } else apply();
}

export function viewSettings() {
  const hasData = Boolean(career || customManagers.length ||
    Object.keys(customPortraits).length);
  app.innerHTML = `
    <h1>Réglages</h1>
    <p class="lead">Ta carrière est sauvegardée automatiquement sur cet appareil.
    Exporte-la de temps en temps pour ne jamais la perdre.</p>
    ${career && managerIdentityHtml() ? `<section class="card">${managerIdentityHtml()}</section>` : ""}
    <section class="card settings-row">
      <strong>🔄 Mise à jour de l'app</strong>
      <small>Version installée : <strong>iFutiball ${APP_VERSION}</strong>
      · cache <span id="s-cache-version">${APP_CACHE_VERSION}</span>. Si une nouvelle version
      ne veut pas apparaître, force la vérification ici. Ta carrière et tes
      données ne sont jamais effacées par une mise à jour.</small>
      <small id="s-update-state" role="status" aria-live="polite"></small>
      <button class="btn btn-primary" id="s-update" type="button">🔄 Vérifier et mettre à jour</button>
    </section>
    <section class="card settings-row">
      <strong>🧭 Guide iFutiball</strong>
      <small>Le guide montre le jeu écran par écran, sur le vrai menu.
      Il ne s'impose jamais : active-le ou désactive-le ici, et refais-le
      quand tu veux.</small>
      <label class="guide-toggle-row">
        <input type="checkbox" id="s-guide-toggle"
          ${guideDefaultEnabled(loadGuideState(), Boolean(career)) ? "checked" : ""}>
        <span>Guide activé</span>
      </label>
      <button class="btn btn-ghost" id="s-guide-redo" type="button">🧭 Refaire le guide</button>
    </section>
    <section class="card settings-row">
      <strong>📱 Plein écran exact</strong>
      <small>L'app épouse exactement l'écran de ton appareil :
      aucun débordement, ni trop gros ni trop petit, et
      l'agrandissement au pincement ou au double-tap est verrouillé
      pour ne pas décaler le jeu. Désactive-le si tu préfères
      zoomer librement, par exemple pour mieux lire.</small>
      <label class="guide-toggle-row">
        <input type="checkbox" id="s-display-toggle"
          ${exactDisplayEnabled() ? "checked" : ""}>
        <span>Plein écran exact / verrouiller l'agrandissement</span>
      </label>
    </section>
    <section class="card settings-row">
      <strong>🌍 Mise à jour mercato réel</strong>
      <small>Transferts confirmés du monde réel, appliqués à ta carrière
      après aperçu. Ton club et tes joueurs sont protégés. Vérification
      automatique seulement pendant les fenêtres de mercato réel.</small>
      ${mercatoReelStatusHtml()}
      <button class="btn btn-primary" type="button" data-mercato-reel>
        ⬇️ Télécharger la mise à jour mercato réel</button>
    </section>
    <section class="card settings-row" id="s-securite">
      <strong>🛡️ Sécurité & journal</strong>
      <small>Sauvegardes automatiques sur cet appareil (3 dernières,
      avant import, mercato réel ou effacement, plus une par jour) et
      journal des soucis techniques, sans aucune donnée de carrière.</small>
      <div id="s-securite-body"><small>Chargement…</small></div>
    </section>
    ${hasData ? `
    <section class="card settings-row">
      <strong>Partager / exporter mes données</strong>
      <small>Un seul fichier partageable : carrière, collection, managers
      créés avec portraits, portraits personnalisés et préférences locales.
      Format versionné, importable dans les futures versions d'iFutiball.</small>
      <button class="btn btn-primary" id="s-share" type="button">📤 Partager mes données</button>
      <button class="btn btn-ghost" id="s-export" type="button">⬇️ Télécharger le fichier</button>
    </section>` : ""}
    <section class="card settings-row">
      <strong>Importer des données</strong>
      <small>Restaure ou reçois un fichier partagé depuis iFutiball.
      Un aperçu te montre le contenu avant tout remplacement.</small>
      <button class="btn btn-ghost" id="s-import" type="button">⬆️ Importer</button>
    </section>
    <section class="card settings-row">
      <strong>Mes managers personnalisés</strong>
      <small>${customManagers.length} manager${customManagers.length > 1 ? "s" : ""} créé${customManagers.length > 1 ? "s" : ""}, verrouillé${customManagers.length > 1 ? "s" : ""} après confirmation. Modification impossible ; effacement avec code seulement.</small>
      <a class="btn btn-ghost" href="#/manager-personnalise">⭐ Gérer / créer</a>
    </section>
    <section class="card settings-row">
      <strong>⭐ Soutenir iFutiball</strong>
      <small>Le jeu est gratuit pour tout le monde. Un soutien volontaire
      aide à le garder gratuit et à continuer à l'améliorer, sans aucun
      avantage dans le jeu.</small>
      <a class="btn btn-ghost" href="#/soutenir">⭐ Soutenir iFutiball</a>
    </section>
    <section class="card settings-row">
      <strong>Connexion Google</strong>
      <small>Bientôt : synchroniser ta carrière entre tes appareils. Pour l'instant, tout reste sur ton téléphone.</small>
      <span class="soon-badge" style="align-self:flex-start">Bientôt disponible</span>
    </section>
    ${career ? `
    <section class="card settings-row">
      <strong>Supprimer ma carrière</strong>
      <small>Efface ${esc(career.club.name)}, son calendrier et les portraits joueurs personnalisés de cet appareil. Tes managers créés restent dans ta bibliothèque. Une sauvegarde automatique est gardée juste avant (restaurable ci-dessus, dans Sécurité & journal).</small>
      <button class="btn btn-danger" id="s-delete" type="button">🗑️ Supprimer la carrière</button>
    </section>` : ""}
    <p class="lead" style="text-align:center">iFutiball — Master League · ${APP_VERSION}</p>`;
  if ("caches" in window) {
    currentCacheVersion(window.caches).then((v) => {
      const el = document.getElementById("s-cache-version");
      if (el) el.textContent = v;
    });
  }
  const updateBtn = document.getElementById("s-update");
  const updateState = document.getElementById("s-update-state");
  updateBtn.addEventListener("click", async () => {
    updateBtn.disabled = true;
    if (career) await persist(); // sauvegarde avant tout rechargement
    const final = await checkForAppUpdate({
      onState: (state) => { updateState.textContent = UPDATE_STATES[state] || ""; },
    });
    // « applying » : installation en cours, le bouton reste bloqué
    // jusqu'au rechargement pour éviter les doubles vérifications.
    if (final !== "available" && final !== "applying") updateBtn.disabled = false;
  });
  const exportFile = () => {
    const json = exportCareerJson(career, customPortraits, customManagers,
      exportableSettings());
    const slug = (career ? career.club.name.toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") : "") || "mes-donnees";
    const name = `ifutiball-${slug}-${new Date().toISOString().slice(0, 10)}.json`;
    return new File([json], name, { type: "application/json" });
  };
  const download = () => {
    try {
      const file = exportFile();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(file);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      showToast("Données exportées ✓");
    } catch (_) {
      showToast("Export impossible sur cet appareil");
    }
  };
  const exp = document.getElementById("s-export");
  if (exp) exp.addEventListener("click", download);
  const share = document.getElementById("s-share");
  if (share) share.addEventListener("click", async () => {
    let file;
    try { file = exportFile(); } catch (_) {
      showToast("Export impossible sur cet appareil");
      return;
    }
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: "Mes données iFutiball",
          text: "Carrière, managers créés et collection iFutiball" });
        showToast("Données partagées ✓");
      } else download(); // pas de partage natif : téléchargement
    } catch (err) {
      if (!err || err.name !== "AbortError") download();
    }
  });
  const guideToggle = document.getElementById("s-guide-toggle");
  if (guideToggle) guideToggle.addEventListener("change", () => {
    setGuideEnabled(guideToggle.checked);
    showToast(guideToggle.checked ? "🧭 Guide activé" : "🧭 Guide désactivé");
  });
  const guideRedo = document.getElementById("s-guide-redo");
  if (guideRedo) guideRedo.addEventListener("click", () =>
    startGuide({ hasCareer: Boolean(career) }));
  const displayToggle = document.getElementById("s-display-toggle");
  if (displayToggle) displayToggle.addEventListener("change", () => {
    // Effet immédiat, sans rechargement ni toucher à la carrière.
    setExactDisplay(displayToggle.checked);
    showToast(displayToggle.checked
      ? "📱 Plein écran exact activé"
      : "📱 Zoom libre activé");
  });
  bindMercatoReelButtons(app);
  document.getElementById("s-import").addEventListener("click", importCareerFlow);
  fillSecurityCard();
  const del = document.getElementById("s-delete");
  if (del) del.addEventListener("click", () => confirmSheet(
    "Supprimer ta carrière ?",
    `${career.club.name}, son calendrier, tous ses résultats et les portraits joueurs personnalisés seront effacés de cet appareil. Tes managers créés resteront choisissables. Une sauvegarde automatique sera gardée juste avant : tu pourras la restaurer dans Réglages → Sécurité & journal.`,
    async () => {
      // Filet joueur : sauvegarde avant effacement. Si elle échoue,
      // on annule plutôt que détruire sans filet.
      const backup = await takeAutoBackup("avant-effacement-carriere");
      if (!backup.ok) {
        closeSheet();
        showToast("Effacement annulé : sauvegarde automatique impossible (stockage plein ?). Exporte tes données d'abord.");
        return;
      }
      await deleteCareer();
      setCustomPortraits({});
      await replaceCustomPortraits({});
      setCareer(null);
      saveIndicator.textContent = "";
      closeSheet();
      location.hash = "#/accueil"; render();
      showToast("Carrière supprimée");
    }
  ));
}

// Soutenir iFutiball (Dawells, 2026-12-22) : même modèle que la
// section « Soutenir ezWinner » — ton professionnel, pas charité ;
// soutien volontaire, jeu gratuit et égal pour tous, aucun premium,
// aucun avantage sportif, aucune influence sur les résultats, les
// récompenses ou le mercato. WhatsApp d'abord, Natcash ensuite,
// mêmes numéros publics que dans ezWinner, aucun lien Natcash inventé.
export function viewSoutenir() {
  app.innerHTML = `
    <div class="support-head">
      <img class="support-logo" src="icons/logo-or-small.svg" alt="" width="84" height="93">
      <p class="support-eyebrow">iFutiball reste gratuit</p>
      <h1>⭐ Soutenir iFutiball</h1>
      <p class="lead">Un jeu de management indépendant, sans publicité,
      construit pour les fans de Master League.</p>
    </div>
    <p class="support-intro"><b>iFutiball est gratuit, sans publicité</b>,
    développé et maintenu bénévolement. Si le jeu te fait vibrer, tu peux
    le soutenir volontairement : ta contribution aide à couvrir les coûts
    et le temps de développement, pour <b>garder iFutiball gratuit</b> et
    continuer à l'améliorer. Merci pour ta confiance.</p>
    <section class="card support-card">
      <h2>💬 Soutenir via WhatsApp</h2>
      <p>Écris-nous directement sur WhatsApp pour soutenir iFutiball et échanger avec l'équipe.</p>
      <span class="support-num">+509 37 90 88 78</span>
      <a class="btn support-wa" href="https://wa.me/50937908878?text=Bonjour%2C%20je%20soutiens%20iFutiball" target="_blank" rel="noopener">Ouvrir WhatsApp</a>
    </section>
    <section class="card support-card">
      <h2>📱 Soutenir via Natcash</h2>
      <p>Envoie ton soutien par transfert Natcash vers ce numéro, du montant de ton choix.</p>
      <span class="support-num">+509 41 58 33 97</span>
      <button class="btn btn-primary" id="soutenir-natcash-copy" type="button">Copier le numéro</button>
    </section>
    <p class="support-note">Le soutien est entièrement volontaire et ne
    change rien à l'accès : toutes les fonctionnalités restent gratuites
    pour tout le monde, sans accès premium. Il ne donne aucun avantage
    sportif et n'influence ni les résultats, ni les récompenses, ni le
    mercato : chaque manager joue à égalité.</p>`;
  const copyBtn = document.getElementById("soutenir-natcash-copy");
  copyBtn.addEventListener("click", async () => {
    try {
      if (!navigator.clipboard || !navigator.clipboard.writeText) {
        throw new Error("clipboard indisponible");
      }
      await navigator.clipboard.writeText("41583397");
      copyBtn.textContent = "Copié ✓";
    } catch (e) {
      copyBtn.textContent = "41583397";
    }
    setTimeout(() => { copyBtn.textContent = "Copier le numéro"; }, 2000);
  });
}
