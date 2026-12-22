// iFutiball — écran Presse (2026-12-22, demande de Dawells, Portugal
// inclus). Vrais médias des 6 championnats suivis, vrais logos,
// ligne éditoriale et logique de vote de chacun. L'atlas des logos
// n'est chargé qu'à l'ouverture de cet écran (ou de la cérémonie).
// Les scénarios de presse viendront plus tard.
import { app, career, clubAnywhere, esc, initPresseLogos, presseLogoHtml, PRESSE_LOGO_COVERAGE } from "./app.js";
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

export function viewPresse() {
  initPresseLogos();
  const myLeague = career && career.club ? presseLeagueId(career.club.leagueId) : null;
  const myMedia = career && career.world
    ? presseVoiceMedia(career.club.leagueId, career.season, career.world.round || 5)
    : null;
  const coverage = PRESSE_LOGO_COVERAGE
    ? `${PRESSE_LOGO_COVERAGE.withLogo}/${PRESSE_LOGO_COVERAGE.total} logos réels`
    : `${PRESSE.length} médias`;

  app.innerHTML = `
    <h1>📰 Presse sportive européenne</h1>
    <p class="lead">Les vraies rédactions des championnats que tu suis, avec leur ligne et leur logique propre.
    Au vote du joueur du mois, la voix « presse » est portée par un média de ton championnat, en rotation mois après mois :
    Marca ne vote pas comme Mundo Deportivo, Bild ne vote pas comme The Athletic.</p>
    <p class="club-meta">${coverage} · les scénarios de presse arriveront plus tard, comme tu l'as demandé.</p>
    ${myMedia ? `<section class="card">
      <h2 style="margin-top:0">🎙️ La voix presse de ta carrière ce mois-ci</h2>
      <div class="presse-row">
        ${presseLogoHtml(myMedia.id, myMedia.nom, 128)}
        <div class="club-info"><strong>${esc(myMedia.nom)}</strong>
        <small>${esc(myMedia.ligne)}<br>Ton : ${esc(myMedia.ton)} · ${esc(biaisLabel(myMedia))}</small></div>
      </div>
      <p class="club-meta">Elle portera la voix presse à la prochaine cérémonie du mois, puis une autre rédaction prendra le relais.</p>
    </section>` : career
      ? `<section class="card"><p class="club-meta">Ton championnat n'est pas dans les 6 suivis par la presse du jeu : la voix presse du vote suivra les chiffres, sans rédaction dédiée.</p></section>`
      : `<section class="card"><p class="club-meta">Crée une carrière dans un des 6 championnats pour qu'une de ces rédactions porte la voix presse de ton vote du mois.</p></section>`}
    ${PRESSE_CHAMPIONNATS.map((champ) => `
      <h2>${esc(champ.pays)} — ${esc(champ.championnat)}${champ.leagueId === myLeague ? " ⭐ ton championnat" : ""}</h2>
      <section class="card club-list">
        ${presseForLeague(champ.leagueId).map((media) => `
          <div class="presse-row${myMedia && media.id === myMedia.id ? " presse-row-active" : ""}">
            ${presseLogoHtml(media.id, media.nom, 112)}
            <div class="club-info">
              <strong>${esc(media.nom)}</strong> <small class="club-meta">${esc(media.type)}</small>
              <small>${esc(media.ligne)}</small>
              <small>Ton : ${esc(media.ton)} · ${esc(biaisLabel(media))}<br>Vote : ${esc(profilLabel(media))}</small>
            </div>
          </div>`).join("")}
      </section>`).join("")}
    <section class="card">
      <p class="club-meta">Logos et noms des médias : marques de leurs propriétaires respectifs, affichés dans un jeu de fan non commercial.
      Sources : sites officiels des médias et Wikimedia. Aucun asset extrait d'eFootball/Konami. Retrait sur demande des ayants droit.</p>
    </section>`;
}
