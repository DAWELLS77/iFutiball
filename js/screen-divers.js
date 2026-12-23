// iFutiball — module d'écran chargé à la demande (v17 découpage).
import { APP_CACHE_VERSION, APP_VERSION } from "./version.js";
import { checkForAppUpdate, currentCacheVersion, UPDATE_STATES } from "./app-update.js";
import { bindMercatoReelButtons, mercatoReelStatusHtml } from "./screen-mercato-reel.js";
import { COACHES, LEAGUES, PATHS, TROPHY_TARGETS, app, career, closeSheet, coachAvatarHtml, coachCurrentClub, coachInfoHtml, coachProfile, coachesByPath, computeStats, confirmSheet, customManagers, customPortraits, deleteCareer, deleteCustomManager, esc, evaluateMissions, exportCareerJson, exportableSettings, findCoach, findPath, findScenario, importCareerFlow, persist, playstyleLabel, render, renewMissions, replaceCustomPortraits, saveIndicator, managerIdentityHtml, searchCoaches, seasonLabel, setCareer, setCustomPortraits, showToast, statsRow, viewNeedCareer } from "./app.js";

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
      <strong>🌍 Mise à jour mercato réel</strong>
      <small>Transferts confirmés du monde réel, appliqués à ta carrière
      après aperçu. Ton club et tes joueurs sont protégés. Vérification
      automatique seulement pendant les fenêtres de mercato réel.</small>
      ${mercatoReelStatusHtml()}
      <button class="btn btn-primary" type="button" data-mercato-reel>
        ⬇️ Télécharger la mise à jour mercato réel</button>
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
      <small>Efface définitivement ${esc(career.club.name)}, son calendrier et les portraits joueurs personnalisés de cet appareil. Tes managers créés restent dans ta bibliothèque.</small>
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
  bindMercatoReelButtons(app);
  document.getElementById("s-import").addEventListener("click", importCareerFlow);
  const del = document.getElementById("s-delete");
  if (del) del.addEventListener("click", () => confirmSheet(
    "Supprimer ta carrière ?",
    `${career.club.name}, son calendrier, tous ses résultats et les portraits joueurs personnalisés seront effacés de cet appareil. Tes managers créés resteront choisissables. Cette action est définitive.`,
    async () => {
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
