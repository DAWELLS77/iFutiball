// iFutiball — module d'écran chargé à la demande (v17 découpage).
import { COACHES, LEAGUES, PATHS, TROPHY_TARGETS, app, career, closeSheet, coachAvatarHtml, coachCurrentClub, coachInfoHtml, coachProfile, coachesByPath, computeStats, confirmSheet, customManagers, customPortraits, deleteCareer, deleteCustomManager, esc, evaluateMissions, exportCareerJson, findCoach, findPath, findScenario, importCareerFlow, persist, playstyleLabel, render, renewMissions, replaceCustomPortraits, saveIndicator, managerIdentityHtml, searchCoaches, seasonLabel, setCareer, setCustomPortraits, showToast, statsRow, viewNeedCareer } from "./app.js";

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
    <h1>Entraîneurs</h1>
    <p class="lead">${COACHES.length} managers réellement présents dans eFootball, classés selon leur vrai parcours,
    plus tes managers personnalisés créés et verrouillés. À la création, tu incarnes celui que tu choisis :
    la carrière porte son nom, sa formation, ses styles et sa philosophie sont automatiques,
    et tu ajoutes ta sous-tactique / sous-philosophie personnelle.
    Les légendes sans carte entraîneur dans le jeu (Ancelotti, Simeone, Zidane…) ne sont pas là : pas de faux noms.
    <br><small>Portraits base : cartes manager eFootball via PesLig, photos TheSportsDB · jeu fan gratuit, non affilié à Konami.</small></p>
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
        ${coaches.map((c) => {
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
  document.getElementById("coach-q").addEventListener("input", (e) => renderList(e.target.value.trim()));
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
    document.getElementById("m-apply").addEventListener("click", async () => {
      const coach = findCoach(mCoach.value);
      if (!coach) return;
      const profile = coachProfile(coach, LEAGUES);
      Object.assign(career, { pathId: mPath.value, coachId: coach.id,
        formation: coach.formation, playstyle: coach.styles[0], manager: coach.nom,
        managerProfile: profile,
        coachStyle: { terrain: profile.baseTerrain, horsTerrain: profile.baseHorsTerrain,
          subTactic: "aucune", subPhilosophy: "aucune" } });
      renewMissions(career);
      await persist();
      showToast(`${coach.nom} prend l'équipe 🧠`);
      render();
    });
  }
}

export function viewSettings() {
  app.innerHTML = `
    <h1>Réglages</h1>
    <p class="lead">Ta carrière est sauvegardée automatiquement sur cet appareil.
    Exporte-la de temps en temps pour ne jamais la perdre.</p>
    ${career && managerIdentityHtml() ? `<section class="card">${managerIdentityHtml()}</section>` : ""}
    ${career ? `
    <section class="card settings-row">
      <strong>Exporter ma carrière</strong>
      <small>Télécharge un fichier JSON complet : club, calendrier, résultats, mercato, monde vivant, portraits personnalisés et managers créés.</small>
      <button class="btn btn-primary" id="s-export" type="button">⬇️ Exporter</button>
    </section>` : ""}
    <section class="card settings-row">
      <strong>Importer une carrière</strong>
      <small>Restaure un fichier exporté depuis iFutiball.</small>
      <button class="btn btn-ghost" id="s-import" type="button">⬆️ Importer</button>
    </section>
    <section class="card settings-row">
      <strong>Mes managers personnalisés</strong>
      <small>${customManagers.length} manager${customManagers.length > 1 ? "s" : ""} créé${customManagers.length > 1 ? "s" : ""}, verrouillé${customManagers.length > 1 ? "s" : ""} après confirmation. Modification impossible ; effacement avec code seulement.</small>
      <a class="btn btn-ghost" href="#/manager-personnalise">⭐ Gérer / créer</a>
    </section>
    <section class="card settings-row">
      <strong>Connexion Google</strong>
      <small>Bientôt : synchroniser ta carrière entre tes appareils. Pour l'instant, tout reste sur ton téléphone.</small>
      <button class="btn btn-ghost" type="button" disabled>Bientôt disponible</button>
    </section>
    ${career ? `
    <section class="card settings-row">
      <strong>Supprimer ma carrière</strong>
      <small>Efface définitivement ${esc(career.club.name)}, son calendrier et les portraits joueurs personnalisés de cet appareil. Tes managers créés restent dans ta bibliothèque.</small>
      <button class="btn btn-danger" id="s-delete" type="button">🗑️ Supprimer la carrière</button>
    </section>` : ""}
    <p class="lead" style="text-align:center">iFutiball — Master League · Étape 11 · camps vivants v21</p>`;
  const exp = document.getElementById("s-export");
  if (exp) exp.addEventListener("click", () => {
    const blob = new Blob([exportCareerJson(career, customPortraits, customManagers)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `ifutiball-${career.club.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    showToast("Carrière exportée ✓");
  });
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

