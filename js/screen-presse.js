// iFutiball — écran Presse (2026-12-22, demande de Dawells, Portugal
// inclus). Étape 11 : les camps vivants — fil presse (ragots,
// rumeurs, pronos, résultats commentés, conférences), journalistes
// récurrents et leur crédibilité, objectifs et jugements de la
// direction, posts des fans sur les réseaux, décision des camps en
// 3 choix + réponse libre. L'atlas des logos n'est chargé qu'à
// l'ouverture de cet écran (ou de la cérémonie), jamais au démarrage.
import { app, career, clubAnywhere, esc, initPresseLogos, presseLogoHtml, PRESSE_LOGO_COVERAGE,
  ensureCamps, applyCampDecision, mediaCredibility, journalistForMedia,
  blockProgress, persist, render, showToast, viewNeedCareer,
  seasonMatchesChronological, managerIdentityHtml } from "./app.js";
import { PRESSE, PRESSE_CHAMPIONNATS, presseForLeague, presseLeagueId, presseVoiceMedia } from "./presse.js";

function biaisLabel(media) {
  if (!media.biaisClubs.length) return "Aucun club favori";
  const noms = media.biaisClubs.map((id) => {
    const found = clubAnywhere(id);
    return found ? (found.club.nomReel || found.club.nom) : id;
  });
  return `Club(s) de cœur : ${noms.join(", ")}`;
}

function profilLabel(media) {
  const p = media.profil;
  const traits = [];
  if (p.buts >= 4) traits.push("buts d'abord");
  if (p.passes >= 2.5) traits.push("valorise les passeurs");
  if (p.star >= 2) traits.push("les stars font vendre");
  if (p.jeune >= 1.5) traits.push("œil sur les jeunes");
  if (p.biais >= 3) traits.push("partisan assumé");
  if (!traits.length) traits.push("stats équilibrées");
  return traits.join(" · ");
}

const FEED_ICONS = {
  rumeur: "🗞️", revelation: "🔎", prono: "🔮", resultat: "📰",
  conference: "🎙️", decision: "⚖️",
};

function feedHtml(camps) {
  if (!camps.feed.length) {
    return `<section class="card empty">Le fil presse démarre à ton prochain match :
      prono avant, conférence avant et après, résultat commenté, et les rumeurs
      arriveront quand les rédactions auront quelque chose à se mettre sous la dent.</section>`;
  }
  return `<section class="card club-list">
    ${camps.feed.slice(0, 20).map((item) => `
      <div class="presse-row">
        ${item.mediaId ? presseLogoHtml(item.mediaId, item.mediaNom, 96) : ""}
        <div class="club-info">
          <strong>${FEED_ICONS[item.kind] || "📰"} ${esc(item.titre)}</strong>
          <small>${esc(item.texte)}</small>
          <small class="club-meta">${esc(item.mediaNom)}${item.journaliste ? ` · ${esc(item.journaliste)}` : ""}
          · journée ${item.round}${item.kind === "revelation" && item.verite ? ` · vérité : ${esc(item.verite)}` : ""}</small>
        </div>
      </div>`).join("")}
  </section>`;
}

function directionHtml(camps) {
  const dir = camps.direction;
  if (!dir.seasonObjective && !dir.blockObjective) {
    return `<section class="card empty">La direction annoncera ton objectif de saison
      et ton objectif par bloc de 5 matchs dès ton prochain match.</section>`;
  }
  let blockLine = "";
  if (dir.blockObjective) {
    const seasonMatches = seasonMatchesChronological();
    const start = dir.blockObjective.blockIndex * 5;
    const prog = blockProgress(dir.blockObjective,
      seasonMatches.slice(start, start + 5));
    blockLine = `<p style="margin:8px 0 0">🎯 <strong>Bloc en cours</strong> (matchs
      ${dir.blockObjective.fromRound}-${dir.blockObjective.toRound}) :
      ${esc(dir.blockObjective.label)}<br>
      <span class="club-meta">Progression : <strong>${prog.progress}/${prog.target}</strong>
      · ${prog.played}/5 matchs joués · jugement à la fin du bloc :
      félicitations, avertissement, budget modifié…</span></p>`;
  }
  const judgments = (dir.judgments || []).slice(0, 4).map((j) => `
    <p class="club-meta" style="margin:6px 0">
      ${j.verdict === "reussi" ? "✅" : j.verdict === "partiel" ? "🟡" : "⚠️"}
      Bloc ${j.blockIndex + 1} (saison ${j.season}) : ${esc(j.objectiveLabel)} —
      <strong>${j.progress}/${j.target}</strong>
      ${j.budgetDeltaEUR ? ` · budget ${j.budgetDeltaEUR > 0 ? "+" : ""}${Math.round(j.budgetDeltaEUR / 100000) / 10} M€` : ""}
      ${j.fired ? " · 🚪 licenciement" : ""}</p>`).join("");
  return `<section class="card">
    ${dir.seasonObjective ? `<p style="margin:0">🏛️ <strong>Objectif de saison</strong> :
      ${esc(dir.seasonObjective.label)}<br>
      <span class="club-meta">${esc(dir.seasonObjective.raison)}</span></p>` : ""}
    ${blockLine}
    <p class="club-meta" style="margin:8px 0 0">Avertissements en cours :
      <strong>${dir.warnings}/3</strong> — trois avertissements et c'est le licenciement
      (sauf reconstruction mort, où on ne licencie pas le sauveur).</p>
    ${judgments}
  </section>`;
}

function fansHtml(camps) {
  const mood = Math.round(camps.fanMood || 0);
  const moodLabel = mood >= 40 ? "les réseaux t'adorent"
    : mood >= 10 ? "les réseaux sont plutôt contents"
    : mood > -10 ? "les réseaux observent"
    : mood > -40 ? "les réseaux grondent"
    : "les réseaux sont en ébullition contre toi";
  if (!camps.fanPosts.length) {
    return `<section class="card empty">Les fans parleront sur les réseaux dès ton
      prochain match : l'ultra, l'optimiste, l'analyste, le troll…</section>`;
  }
  return `<section class="card club-list">
    <p class="club-meta" style="margin:0 0 8px">Humeur des réseaux :
      <strong>${mood > 0 ? "+" : ""}${mood}</strong> — ${moodLabel}.</p>
    ${camps.fanPosts.slice(0, 12).map((post) => `
      <div class="presse-row">
        <div class="club-info">
          <strong>${esc(post.icon)} ${esc(post.pseudo)}</strong>
          <small class="club-meta">${esc(post.nom)} · journée ${post.round}</small>
          <small>${esc(post.texte)}</small>
        </div>
      </div>`).join("")}
  </section>`;
}

function decisionHtml(camps) {
  const decision = camps.pendingDecision;
  if (!decision) return "";
  return `<section class="card">
    <h2 style="margin-top:0">${esc(decision.titre)}</h2>
    <p class="lead">${esc(decision.texte)}</p>
    <p class="club-meta">3 choix, ou ta propre réponse. Personne ne décide à ta place, coach.</p>
    <div class="match-actions" style="flex-direction:column;align-items:stretch">
      ${decision.choices.map((c) => `
        <button class="btn btn-ghost" type="button" data-decision="${esc(c.id)}">${esc(c.label)}</button>`).join("")}
    </div>
    <div class="field">
      <label for="decision-free">Ou ta réponse libre</label>
      <input id="decision-free" type="text" maxlength="240" placeholder="Écris ta ligne, avec tes mots">
    </div>
    <button class="btn btn-primary" type="button" id="decision-free-send">Envoyer ma réponse</button>
    <button class="btn btn-ghost" type="button" id="decision-postpone">Reporter la décision</button>
  </section>`;
}

export function viewPresse(param) {
  if (!career) {
    viewNeedCareer("📰 Presse, direction & fans",
      "Les camps vivants de ta carrière : rumeurs à vérité secrète, conférences avant et après chaque match, objectifs de la direction par bloc de 5 matchs, fans sur les réseaux.");
    return;
  }
  const camps = ensureCamps(career);
  const myLeague = presseLeagueId(career.club.leagueId);
  const myMedia = career.world
    ? presseVoiceMedia(career.club.leagueId, career.season, career.world.round || 5)
    : null;
  const coverage = PRESSE_LOGO_COVERAGE
    ? `${PRESSE_LOGO_COVERAGE.withLogo}/${PRESSE_LOGO_COVERAGE.total} logos réels`
    : `${PRESSE.length} médias`;
  const activeRumors = camps.rumors.filter((r) => !r.revealed);

  // v37 : onglets, un camp à la fois. Décision toujours visible.
  const tabs = [["fil", "🗞️ Fil presse"], ["direction", "🏛️ Direction"],
    ["fans", "📣 Fans"], ["medias", "🎙️ Médias"]];
  const tab = param === "conferences" || param === "decisions" ? "fil"
    : tabs.some(([id]) => id === param) ? param : "fil";
  const fold = (label, inner, open) =>
    `<details class="fold"${open ? " open" : ""}><summary>${label} — Voir plus</summary><div class="fold-body">${inner}</div></details>`;
  let body = "";
  if (tab === "direction") {
    body = `<h2 id="direction">🏛️ La direction</h2>${directionHtml(camps)}`;
  } else if (tab === "fans") {
    body = `<h2 id="fans">📣 Les fans sur les réseaux</h2>${fansHtml(camps)}`;
  } else if (tab === "medias") {
    body = `
    ${myMedia ? `<section class="card">
      <h2 style="margin-top:0">🎙️ La voix presse de ta carrière ce mois-ci</h2>
      <div class="presse-row">
        ${presseLogoHtml(myMedia.id, myMedia.nom, 128)}
        <div class="club-info"><strong>${esc(myMedia.nom)}</strong>
        <small>${esc(myMedia.ligne)}<br>Ton : ${esc(myMedia.ton)} · ${esc(biaisLabel(myMedia))}
        <br>Crédibilité : <strong>${mediaCredibility(camps, myMedia.id)}/100</strong></small></div>
      </div>
      <p class="club-meta">Elle portera la voix presse à la prochaine cérémonie du mois, puis une autre rédaction prendra le relais.</p>
    </section>` : `<section class="card"><p class="club-meta">Ton championnat n'est pas dans les 6 suivis par la presse du jeu : pas de rédaction dédiée, mais la direction et les fans vivent quand même.</p></section>`}
    ${PRESSE_CHAMPIONNATS.map((champ) => fold(
      `${esc(champ.pays)} — ${esc(champ.championnat)}${champ.leagueId === myLeague ? " ⭐ ton championnat" : ""}`,
      `<section class="card club-list">
        ${presseForLeague(champ.leagueId).map((media) => {
          const journalist = journalistForMedia(media.id);
          const memory = camps.journalistMemory[media.id] || {};
          return `
          <div class="presse-row${myMedia && media.id === myMedia.id ? " presse-row-active" : ""}">
            ${presseLogoHtml(media.id, media.nom, 112)}
            <div class="club-info">
              <strong>${esc(media.nom)}</strong> <small class="club-meta">${esc(media.type)} · crédibilité ${mediaCredibility(camps, media.id)}/100</small>
              <small>${esc(media.ligne)}</small>
              <small>Ton : ${esc(media.ton)} · ${esc(biaisLabel(media))}<br>Vote : ${esc(profilLabel(media))}</small>
              ${journalist ? `<small>${esc(journalist.style.icon)} <strong>${esc(journalist.nom)}</strong> — ${esc(journalist.style.nom.toLowerCase())} : ${esc(journalist.style.desc)}
              ${memory.scoops ? ` · ${memory.scoops} scoop${memory.scoops > 1 ? "s" : ""} confirmé${memory.scoops > 1 ? "s" : ""}` : ""}
              ${memory.faux ? ` · ${memory.faux} faux ragots` : ""}
              ${memory.rancune ? ` · 🐍 rancune contre toi (${memory.rancune})` : ""}</small>` : ""}
            </div>
          </div>`;
        }).join("")}
      </section>`, champ.leagueId === myLeague)).join("")}
    ${fold("Sources & marques", `<p class="club-meta">Logos et noms des médias : marques de leurs propriétaires respectifs, affichés dans un jeu de fan non commercial. Sources : sites officiels des médias et Wikimedia. Aucun asset extrait d'eFootball/Konami. Retrait sur demande des ayants droit. Les journalistes sont des personnages inventés du jeu.</p>`)}`;
  } else {
    body = `
    <h2 id="fil">🗞️ Le fil presse</h2>
    ${activeRumors.length ? `<div class="badge-row" style="margin-bottom:12px">${activeRumors.slice(0, 3).map((r) =>
      `<span class="chip">🗞️ « ${esc(r.titre)} » · ${esc(r.mediaNom)} · crédibilité ${mediaCredibility(camps, r.mediaId)}/100</span>`).join("")}${activeRumors.length > 3 ? `<span class="chip chip--muted">+${activeRumors.length - 3} rumeurs</span>` : ""}</div>
    <p class="club-meta">La vérité sortira dans quelques matchs.</p>` : ""}
    ${feedHtml(camps)}`;
  }
  app.innerHTML = `
    <header class="screen-head">
      <p class="eyebrow">Actualités</p>
      <h1>📰 Presse, direction & fans</h1>
      <p class="muted">${coverage} · conférences avant et après chaque match.</p>
    </header>
    ${fold("Comment ça marche", `<p class="club-meta">Trois camps, chacun ses intérêts, sa mémoire et sa logique. La presse publie ragots, rumeurs et pronos — parfois elle ment, et sa crédibilité évolue quand la vérité sort. La direction juge par bloc de 5 matchs. Les fans parlent sur les réseaux. Et toi, tu tranches. Les conférences sont skippables sans punition.</p>
    ${managerIdentityHtml() ? `<section class="card">${managerIdentityHtml()}</section>` : ""}`)}
    <div id="decisions">${decisionHtml(camps)}</div>
    <nav class="screen-tabs" aria-label="Sections presse">
      ${tabs.map(([id, label]) => `<a class="screen-tab${id === tab ? " active" : ""}" href="#/presse?${id}"${id === tab ? ` aria-current="page"` : ""}>${label}</a>`).join("")}
    </nav>
    ${body}`;

  const round = career.world ? career.world.round : 0;
  // Anti-double-clic : dès qu'une action part, tous les boutons de
  // décision se désactivent (pas de double application ni de
  // re-rendu en cascade sur A15).
  const lockDecision = () => {
    app.querySelectorAll("[data-decision], #decision-free-send, #decision-postpone")
      .forEach((b) => { b.disabled = true; });
  };
  app.querySelectorAll("[data-decision]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      lockDecision();
      const res = applyCampDecision(career, { choiceId: btn.dataset.decision }, round);
      await persist();
      render();
      showToast(res.messages[0] || "⚖️ Décision tenue");
    }));
  const freeSend = document.getElementById("decision-free-send");
  if (freeSend) freeSend.addEventListener("click", async () => {
    const text = document.getElementById("decision-free").value.trim();
    if (!text) { showToast("Écris ta réponse, ou choisis une des trois lignes"); return; }
    lockDecision();
    const res = applyCampDecision(career, { freeText: text }, round);
    await persist();
    render();
    showToast(res.messages[0] || "⚖️ Décision tenue");
  });
  const postpone = document.getElementById("decision-postpone");
  if (postpone) postpone.addEventListener("click", async () => {
    lockDecision();
    const res = applyCampDecision(career, null, round);
    await persist();
    render();
    showToast(res.messages[0] || "⚖️ Décision reportée");
  });
}
