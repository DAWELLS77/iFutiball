// iFutiball — étape 12 : cérémonies des compétitions européennes et
// internationales (demande Dawells). Le joueur peut aller regarder le
// tirage en direct, affiche par affiche, ou les résultats et le
// vainqueur, quand il veut depuis le Monde vivant. Règle inchangée :
// son équipe n'a aucun pouvoir sur ces résultats, tout est simulé
// selon la force et la forme. Module chargé à la demande seulement.
import { app, career, clubAnywhere, coachAvatarHtml, compLogoHtml,
  compTitleHtml, competitionCeremony, dataCrestHtml, ensureAnnualAwards,
  ensurePortraitAtlas, ensureWorld, esc, findCoach, render, seasonLabel,
  viewNeedCareer } from "./app.js";
import { playerAvatarHtml } from "./screen-players.js";

// État de la cérémonie en cours (pas sauvegardé : rejouable à volonté).
const ceremonyState = { key: null, tab: "tirage", revealed: 0, timer: null, auto: false };

function stopAuto() {
  ceremonyState.auto = false;
  if (ceremonyState.timer) {
    clearInterval(ceremonyState.timer);
    ceremonyState.timer = null;
  }
}
function findCompetition(param) {
  const world = career.world;
  if (!param) return null;
  if (param.startsWith("intl:")) {
    const id = param.slice(5);
    const comp = (world.internationalCompetitions || [])
      .find((c) => c.id === id);
    return comp ? { comp, international: true } : null;
  }
  if (param.startsWith("hist:")) {
    const id = param.slice(5);
    const comp = (world.internationalHistory || []).find((c) => c.id === id);
    return comp ? { comp, international: true } : null;
  }
  const comp = (world.competitions || []).find((c) => c.id === param);
  return comp ? { comp, international: false } : null;
}
function nameOf(id, international) {
  if (!id) return "—";
  return international ? id : (clubAnywhere(id)?.club.nom || id);
}
function crestOf(id, international, size) {
  if (!id || international) return "";
  const found = clubAnywhere(id);
  return found ? dataCrestHtml(found.club, size || 36) : "";
}
function isMine(id, international) {
  if (!id) return false;
  if (!international) return id === career.club.clubId;
  return (career.squad || []).some((pl) => pl.nat === id);
}

export function viewTirage(param) {
  if (!career) {
    viewNeedCareer("🎲 Cérémonie des tirages",
      "Tirages et vainqueurs de l'Europe et des compétitions internationales, en direct, dans ta carrière.");
    return;
  }
  ensureWorld();
  const found = findCompetition(param || "ldc");
  if (!found) {
    app.innerHTML = `<h1>🎲 Cérémonie des tirages</h1>
      <section class="card empty">Compétition introuvable cette saison.
      Choisis-en une dans le Monde vivant.</section>
      <a class="btn btn-primary" href="#/monde">🌍 Monde vivant</a>`;
    return;
  }
  const { comp, international } = found;
  const ceremony = competitionCeremony(comp);
  const key = `${career.season}:${param}`;
  if (ceremonyState.key !== key) {
    ceremonyState.key = key;
    ceremonyState.tab = ceremony.winner ? "resultats" : "tirage";
    ceremonyState.revealed = 0;
    stopAuto();
  }
  const logoId = international ? comp.slug : comp.id;
  const total = ceremony.drawSteps.length;
  const revealed = Math.min(ceremonyState.revealed, total);
  const myPath = ceremony.resultRounds.flatMap((round) =>
    round.matches
      .filter((m) => isMine(m.home, international) || isMine(m.away, international))
      .map((m) => ({ round: round.label, ...m })));
  app.innerHTML = `
    <button class="btn btn-ghost btn-small" id="tirage-back" type="button">← Monde vivant</button>
    <h1>${compTitleHtml(logoId, comp.nom, 60)}</h1>
    <p class="lead">🎲 Cérémonie du tirage et des résultats — ${ceremony.participants.length}
    ${international ? "nations" : "clubs"}, élimination directe simulée selon la force et la forme.
    ${international
      ? "Les équipes nationales sont inutilisables : tu regardes, tu subis les convocations."
      : "Ton club n'a aucun pouvoir sur ces résultats, même s'il y participe."}</p>
    ${ceremony.winner ? `<section class="card award-card">
      <p class="award-title">🏆 Vainqueur</p>
      <div class="club-head">
        ${compLogoHtml(logoId, comp.nom, 72)}
        ${crestOf(ceremony.winner, international, 64)}
        <div><strong style="font-size:1.35rem">${esc(nameOf(ceremony.winner, international))}</strong>
        <div class="club-meta">${esc(comp.nom)}${ceremony.finalist
          ? ` · finaliste : ${esc(nameOf(ceremony.finalist, international))}` : ""}</div></div>
      </div>
    </section>` : ""}
    <div class="segmented two" role="tablist" aria-label="Cérémonie">
      <button type="button" data-tab="tirage" aria-pressed="${ceremonyState.tab === "tirage"}">🎲 Tirage en direct</button>
      <button type="button" data-tab="resultats" aria-pressed="${ceremonyState.tab === "resultats"}">🏆 Résultats & vainqueur</button>
    </div>
    ${ceremonyState.tab === "tirage" ? `
    <h2>🎩 Les chapeaux</h2>
    ${ceremony.pots.map((pot, i) => `<section class="card">
      <strong>Chapeau ${i + 1}</strong>
      <p class="club-meta" style="margin:6px 0 0">${pot.map((id) =>
        isMine(id, international)
          ? `<strong>${esc(nameOf(id, international))}</strong>`
          : esc(nameOf(id, international))).join(" · ")}</p>
    </section>`).join("")}
    <h2>🎲 Le tirage — ${revealed}/${total} affiches révélées</h2>
    <div class="match-actions">
      ${revealed < total ? `
      <button class="btn btn-primary" id="draw-next" type="button">🎱 Révéler la prochaine affiche</button>
      <button class="btn btn-ghost" id="draw-auto" type="button">${ceremonyState.auto ? "⏸️ Arrêter le tirage en direct" : "▶️ Tirage en direct (auto)"}</button>
      <button class="btn btn-ghost" id="draw-all" type="button">⏩ Tout révéler</button>`
      : `<p class="lead" style="margin:0">✅ Tirage terminé : le tableau est complet. Que les matchs commencent — simulés, sans ton pouvoir.</p>
      <button class="btn btn-ghost" id="draw-restart" type="button">🔁 Revoir le tirage</button>`}
    </div>
    <div class="bracket">
      ${ceremony.drawSteps.slice(0, revealed).map((step) => `
      <div class="bracket-match draw-reveal${isMine(step.home, international) || isMine(step.away, international) ? " mine" : ""}">
        <span>${crestOf(step.home, international, 30)} ${esc(nameOf(step.home, international))}
          ${step.homePot ? `<small class="club-meta">chapeau ${step.homePot}</small>` : ""}</span>
        <strong>vs</strong>
        <span>${esc(nameOf(step.away, international))} ${crestOf(step.away, international, 30)}
          ${step.awayPot ? `<small class="club-meta">chapeau ${step.awayPot}</small>` : ""}</span>
        <small>${esc(step.label)}${step.bye ? " · exempté au premier tour" : ""}</small>
      </div>`).join("")}
      ${revealed < total ? `<div class="bracket-match draw-waiting">
        <span>🎱</span><strong>…</strong><span>🎱</span>
        <small>Encore ${total - revealed} affiche${total - revealed > 1 ? "s" : ""} dans le chapeau</small>
      </div>` : ""}
    </div>`
    : `
    <h2>🏆 Résultats</h2>
    ${ceremony.resultRounds.length ? ceremony.resultRounds.map((round) => `
      <h3>${esc(round.label)}</h3>
      <div class="bracket">
      ${round.matches.map((m) => `<div class="bracket-match${isMine(m.home, international) || isMine(m.away, international) ? " mine" : ""}">
        <span>${crestOf(m.home, international, 30)} ${esc(nameOf(m.home, international))}</span>
        <strong>${m.hg === null ? "vs" : `${m.hg}–${m.ag}${m.pens ? ` (${m.pens[0]}–${m.pens[1]} t.a.b.)` : ""}`}</strong>
        <span>${esc(nameOf(m.away, international))} ${crestOf(m.away, international, 30)}</span>
        ${m.winner ? `<small>✅ ${esc(nameOf(m.winner, international))} passe</small>` : ""}
      </div>`).join("")}
      </div>`).join("")
    : `<section class="card empty">Aucun tour joué pour l'instant : les résultats apparaîtront
       au fil de tes journées de championnat. En attendant, regarde le tirage en direct.</section>`}
    ${myPath.length ? `<h2>${international ? "🌍 Tes nations dans le tournoi" : "⭐ Le parcours de ton club"}</h2>
    <section class="card">${myPath.map((m) => `
      <p style="margin:6px 0"><strong>${esc(m.round)}</strong> :
      ${esc(nameOf(m.home, international))} ${m.hg}–${m.ag} ${esc(nameOf(m.away, international))}
      ${m.pens ? `(${m.pens[0]}–${m.pens[1]} t.a.b.)` : ""}</p>`).join("")}
    </section>` : ""}
    <p class="club-meta">Simulation selon force et forme des équipes, comme tout le monde vivant :
    tu regardes la cérémonie, tu ne décides de rien ici.</p>`}
    <div class="match-actions">
      <a class="btn btn-ghost btn-small" href="#/monde">🌍 Monde vivant</a>
      <a class="btn btn-ghost btn-small" href="#/calendrier">📅 Mon calendrier</a>
    </div>`;
  document.getElementById("tirage-back").addEventListener("click", () => {
    location.hash = "#/monde";
  });
  app.querySelectorAll("[data-tab]").forEach((b) =>
    b.addEventListener("click", () => {
      stopAuto();
      ceremonyState.tab = b.dataset.tab;
      render();
    }));
  const next = document.getElementById("draw-next");
  if (next) next.addEventListener("click", () => {
    ceremonyState.revealed = Math.min(total, revealed + 1);
    render();
  });
  const all = document.getElementById("draw-all");
  if (all) all.addEventListener("click", () => {
    ceremonyState.revealed = total;
    render();
  });
  const restart = document.getElementById("draw-restart");
  if (restart) restart.addEventListener("click", () => {
    ceremonyState.revealed = 0;
    render();
  });
  const auto = document.getElementById("draw-auto");
  if (auto) auto.addEventListener("click", () => {
    if (ceremonyState.auto) { stopAuto(); render(); return; }
    ceremonyState.auto = true;
    ceremonyState.timer = setInterval(() => {
      if (!location.hash.startsWith("#/tirage") ||
          ceremonyState.tab !== "tirage") { stopAuto(); return; }
      ceremonyState.revealed = Math.min(total, ceremonyState.revealed + 1);
      if (ceremonyState.revealed >= total) stopAuto();
      render();
    }, 900);
    render();
  });
}

/* ---------- Grande cérémonie annuelle (étape 12, ajout Dawells) ----------
   Ballon d'Or, Joueur, Défenseur, Milieu, Attaquant, Entraîneur de
   l'année et Équipe de l'année. Le joueur assiste à tout le
   déroulement, révélations une à une, animations dorées légères.
   Neutralité totale : ni le coach ni ses joueurs ne sont favorisés
   ni garantis dans les listes ; tout dépend des résultats. */
const annualState = { key: null, revealed: 0, timer: null, auto: false };
function stopAnnualAuto() {
  annualState.auto = false;
  if (annualState.timer) {
    clearInterval(annualState.timer);
    annualState.timer = null;
  }
}
function nomineeHtml(entry, isWinner, revealed) {
  if (!entry) return "";
  const found = entry.clubId ? clubAnywhere(entry.clubId) : null;
  const club = found ? found.club : { nom: "", couleur: "#0066ff" };
  const leagueId = entry.leagueId || found?.league.id;
  if (entry.portrait !== null && entry.portrait !== undefined && leagueId) {
    ensurePortraitAtlas(leagueId, () => {
      if (location.hash.startsWith("#/ballon-or")) render();
    });
  }
  const coach = entry.coachId ? findCoach(entry.coachId) : null;
  return `<div class="nominee${revealed && isWinner ? " nominee-winner" : ""}${revealed && !isWinner ? " nominee-loser" : ""}">
    ${coach ? coachAvatarHtml(coach, 72)
      : playerAvatarHtml(entry, club, leagueId, 72)}
    <strong>${esc(entry.name)}${entry.mine ? " ⭐" : ""}</strong>
    <small class="club-meta">${esc(club.nom)}${entry.age ? ` · ${entry.age} ans` : ""}${entry.nat ? ` · ${esc(entry.nat)}` : ""}</small>
    <small>${entry.goals !== undefined
      ? `⚽ ${entry.goals || 0} · 🎯 ${entry.assists || 0} · note de saison ${entry.score}`
      : `${entry.points || 0} pts · ${entry.rank || "—"}e du championnat · note ${entry.score}`}</small>
    ${revealed && isWinner ? `<span class="award-ribbon">🏆 Lauréat</span>` : ""}
  </div>`;
}
function categoryHtml(category, revealed) {
  if (category.id === "equipe") {
    return `<section class="card award-stage${revealed ? " award-revealed" : ""}">
      <p class="award-title">${category.icon} ${esc(category.label)}</p>
      ${revealed ? `<div class="team-of-year">
        ${(category.team || []).map((player) => `
        <div class="team-slot">
          <small class="club-meta">${esc(player.slot)}</small>
          ${nomineeHtml(player, false, false)}
        </div>`).join("")}
      </div>` : `<p class="lead">Le onze type de la saison, poste par poste…</p>`}
    </section>`;
  }
  const winnerKey = category.winner && category.winner.key;
  // Nominés présentés sans ordre de classement : le suspense reste
  // entier jusqu'à la révélation du lauréat.
  const nominees = [...(category.nominees || [])]
    .sort((a, b) => a.name.localeCompare(b.name));
  return `<section class="card award-stage${revealed ? " award-revealed" : ""}${category.id === "ballon-or" ? " ballon-or-stage" : ""}">
    <p class="award-title">${category.icon} ${esc(category.label)}</p>
    <div class="nominees">
      ${nominees.map((entry) =>
        nomineeHtml(entry, entry.key === winnerKey, revealed)).join("")}
    </div>
    ${revealed && category.winner ? `<p class="award-announce">
      ${category.icon} <strong>${esc(category.winner.name)}</strong>
      ${category.id === "ballon-or" ? "remporte le Ballon d'Or !" : "est élu !"}
      ${category.winner.mine ? " ⭐ C'est chez toi, coach — gagné sur le terrain, rien d'offert." : ""}</p>`
    : `<p class="club-meta">Et le lauréat est…</p>`}
  </section>`;
}
export async function viewAnnualAwards() {
  if (!career) {
    viewNeedCareer("🏆 Ballon d'Or & récompenses de l'année",
      "La grande cérémonie de fin de saison : Ballon d'Or, équipe de l'année, entraîneur de l'année.");
    return;
  }
  ensureWorld();
  app.innerHTML = `<h1>🏆 Ballon d'Or & récompenses de l'année</h1>
    <section class="card empty">✨ Préparation de la grande soirée…</section>`;
  const result = await ensureAnnualAwards();
  if (!location.hash.startsWith("#/ballon-or")) return;
  if (!result) {
    app.innerHTML = `<h1>🏆 Ballon d'Or & récompenses de l'année</h1>
      <section class="card empty">La cérémonie a besoin d'un championnat :
      elle s'ouvrira quand ton club jouera dans une ligue du monde vivant.</section>
      <a class="btn btn-primary" href="#/monde">🌍 Monde vivant</a>`;
    return;
  }
  const { awards, stored } = result;
  const key = `${awards.season}:${stored ? "officiel" : "provisoire"}`;
  if (annualState.key !== key) {
    annualState.key = key;
    annualState.revealed = 0;
    stopAnnualAuto();
  }
  const total = awards.categories.length;
  const revealed = Math.min(annualState.revealed, total);
  const nextCategory = awards.categories[revealed];
  const history = (career.annualAwards || [])
    .filter((a) => a.season !== awards.season)
    .sort((a, b) => b.season - a.season);
  const confetti = revealed >= total
    ? `<div class="confetti" aria-hidden="true">${Array.from({ length: 36 },
        (_, i) => `<span style="left:${(i * 37) % 100}%;animation-delay:${(i % 12) * 0.18}s"></span>`).join("")}</div>`
    : "";
  app.innerHTML = `
    ${confetti}
    <button class="btn btn-ghost btn-small" id="awards-back" type="button">← Monde vivant</button>
    <h1>🏆 Ballon d'Or & récompenses de l'année</h1>
    <p class="lead">Saison ${esc(seasonLabel({ ...career, season: awards.season }))} ·
    la grande soirée du championnat, en direct. Défenseur, milieu, attaquant,
    entraîneur, équipe de l'année, joueur de l'année… et le Ballon d'Or pour finir.</p>
    ${stored ? `<p class="club-meta">✅ Cérémonie officielle de fin de saison, lauréats figés dans l'historique.</p>`
      : `<section class="card"><strong>⏳ Favoris provisoires</strong>
        <p class="club-meta" style="margin:6px 0">La saison n'est pas terminée (journée ${career.world.round}/20) :
        voici qui mène la course aujourd'hui. La cérémonie officielle aura lieu en fin de saison,
        quand tu auras passé la saison — reviens alors assister à la vraie soirée.</p></section>`}
    <p class="club-meta">⚖️ Jeu neutre : ni toi ni tes joueurs n'êtes favorisés ou garantis
    dans les listes. Tout dépend des résultats et des stats de la saison, comme pour les autres clubs.
    Si ta saison est moyenne, tu assistes à la cérémonie sans y figurer — et c'est normal.</p>
    <div class="match-actions">
      ${revealed < total ? `
      <button class="btn btn-primary" id="award-next" type="button">✨ Révéler : ${esc(nextCategory.label)}</button>
      <button class="btn btn-ghost" id="award-auto" type="button">${annualState.auto ? "⏸️ Arrêter la cérémonie" : "▶️ Assister à toute la cérémonie"}</button>
      <button class="btn btn-ghost" id="award-all" type="button">⏩ Tout révéler</button>`
      : `<p class="lead" style="margin:0">🎆 Cérémonie terminée. ${awards.ballonDor
          ? `<strong>${esc(awards.ballonDor.name)}</strong> soulève le Ballon d'Or ${esc(seasonLabel({ ...career, season: awards.season }))}.`
          : ""}</p>
      <button class="btn btn-ghost" id="award-restart" type="button">🔁 Revoir la cérémonie</button>`}
    </div>
    ${awards.categories.slice(0, revealed)
      .map((category) => categoryHtml(category, true)).join("")}
    ${revealed < total ? categoryHtml(nextCategory, false) : ""}
    ${history.length ? `<h2>🏛️ Palmarès des cérémonies passées</h2>
    <section class="card">${history.map((a) => `
      <p style="margin:8px 0"><strong>Saison ${esc(seasonLabel({ ...career, season: a.season }))}</strong><br>
      <small class="club-meta">${a.categories
        .filter((c) => c.winner)
        .map((c) => `${c.icon} ${esc(c.label)} : ${esc(c.winner.name)}`)
        .join(" · ")}</small></p>`).join("")}
    </section>` : ""}
    <div class="match-actions">
      <a class="btn btn-ghost btn-small" href="#/monde">🌍 Monde vivant</a>
      <a class="btn btn-ghost btn-small" href="#/ceremonie">🎉 Cérémonie du mois</a>
      <a class="btn btn-ghost btn-small" href="#/calendrier">📅 Mon calendrier</a>
    </div>`;
  document.getElementById("awards-back").addEventListener("click", () => {
    stopAnnualAuto();
    location.hash = "#/monde";
  });
  const next = document.getElementById("award-next");
  if (next) next.addEventListener("click", () => {
    annualState.revealed = Math.min(total, revealed + 1);
    render();
  });
  const all = document.getElementById("award-all");
  if (all) all.addEventListener("click", () => {
    stopAnnualAuto();
    annualState.revealed = total;
    render();
  });
  const restart = document.getElementById("award-restart");
  if (restart) restart.addEventListener("click", () => {
    annualState.revealed = 0;
    render();
  });
  const auto = document.getElementById("award-auto");
  if (auto) auto.addEventListener("click", () => {
    if (annualState.auto) { stopAnnualAuto(); render(); return; }
    annualState.auto = true;
    annualState.timer = setInterval(() => {
      if (!location.hash.startsWith("#/ballon-or")) {
        stopAnnualAuto();
        return;
      }
      annualState.revealed = Math.min(total, annualState.revealed + 1);
      if (annualState.revealed >= total) stopAnnualAuto();
      render();
    }, 2200);
    render();
  });
}
