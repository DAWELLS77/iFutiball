// iFutiball — interface : accueil, création de carrière, ligues eFootball,
// mon calendrier, saisie des résultats, statistiques, réglages.
import {
  CLUB_COLORS, CLUB_SUGGESTIONS, DIFFICULTIES,
  createCareer, createMatch, computeStats, matchOutcome,
  nextMatch, seasonLabel, sortMatches, initialsFromName,
  evaluateMissions, missionLabel, renewMissions,
} from "./model.js";
import { PATHS, COACHES, findPath, findCoach, coachesByPath, searchCoaches, playstyleLabel } from "./data-coaches.js";
import { loadCareer, saveCareer, deleteCareer, exportCareerJson, parseImportedCareer } from "./store.js";
import { LEAGUES, findLeague, findClub, searchClubs, starsLabel, totalClubs, leaguesByDivision } from "./data-leagues.js";
import { LOGO_ATLAS, LOGO_INDEX, LOGO_COLS, LOGO_ROWS } from "./data-logos.js";
import { PORTRAIT_ATLAS, PORTRAIT_INDEX, PORTRAIT_COLS, PORTRAIT_ROWS } from "./data-coach-portraits.js";

// Atlas des logos officiels : décodé en Blob URL (URL courte), jamais en
// variable CSS ni en data URL géante — une valeur CSS de ~2,5 M de
// caractères est rejetée silencieusement par le navigateur et aucun logo
// ne s'affiche (bug v5). Tant que l'image n'est pas chargée et décodée,
// crestHtml() affiche l'écusson généré : jamais d'espace vide.
let logoAtlasUrl = null;
let logosReady = false;
(function initLogos() {
  try {
    const bin = atob(LOGO_ATLAS);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    logoAtlasUrl = URL.createObjectURL(new Blob([bytes], { type: "image/webp" }));
    const img = new Image();
    img.onload = () => { logosReady = true; try { render(); } catch { /* boot pas fini */ } };
    img.onerror = () => { logosReady = false; };
    img.src = logoAtlasUrl;
  } catch { logosReady = false; }
})();

// Atlas des portraits d'entraîneurs (étape 5) : même mécanisme que les
// logos — Blob URL, préchargement, repli avatar initiales+couleur tant
// que l'image n'est pas décodée. Jamais de variable CSS géante.
let portraitAtlasUrl = null;
let portraitsReady = false;
(function initPortraits() {
  try {
    const bin = atob(PORTRAIT_ATLAS);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    portraitAtlasUrl = URL.createObjectURL(new Blob([bytes], { type: "image/webp" }));
    const img = new Image();
    img.onload = () => { portraitsReady = true; try { render(); } catch { /* boot pas fini */ } };
    img.onerror = () => { portraitsReady = false; };
    img.src = portraitAtlasUrl;
  } catch { portraitsReady = false; }
})();

const app = document.getElementById("app");
const menu = document.getElementById("main-menu");
const menuButton = document.getElementById("menu-button");
const saveIndicator = document.getElementById("save-indicator");
const sheet = document.getElementById("sheet");
const sheetBackdrop = document.getElementById("sheet-backdrop");
const sheetTitle = document.getElementById("sheet-title");
const sheetBody = document.getElementById("sheet-body");
const toast = document.getElementById("toast");

let career = null;
let toastTimer = null;
let pendingClub = null; // club choisi depuis l'écran Ligues avant création
let selectedLeagueId = null;
let leaguesQuery = "";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function showToast(message) {
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 2600);
}

async function persist() {
  if (!career) return;
  const ok = await saveCareer(career);
  const time = new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  saveIndicator.textContent = ok ? `Sauvegardé ✓ ${time}` : "Sauvegarde impossible";
}

// Écussons générés maison (aucun logo officiel) : forme et motif déterministes
// selon le club, aux couleurs du club, pour se rapprocher de vrais logos.
const CREST_SHAPES = ["shield", "round", "sash", "stripes", "band", "split"];
function crestSeed(text) {
  let h = 0;
  for (const ch of String(text || "")) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return h;
}
function crestBackground(color, shape) {
  const dark = "#05070d";
  switch (shape) {
    case "sash": // bande diagonale blanche sur couleur du club
      return `linear-gradient(135deg, ${color} 0 38%, rgba(255,255,255,.92) 38% 62%, ${color} 62% 100%)`;
    case "stripes": // rayures verticales couleur / blanc
      return `repeating-linear-gradient(90deg, ${color} 0 18%, rgba(255,255,255,.92) 18% 36%)`;
    case "band": // bande horizontale centrale
      return `linear-gradient(180deg, ${color} 0 34%, rgba(255,255,255,.92) 34% 66%, ${color} 66% 100%)`;
    case "split": // moitié couleur, moitié sombre
      return `linear-gradient(90deg, ${color} 0 50%, ${dark} 50% 100%)`;
    default: // shield / round : dégradé couleur du club
      return `linear-gradient(150deg, ${color}, ${dark} 165%)`;
  }
}
function crestHtml(club, size) {
  const px = size || 64;
  const logoIndex = club.logoId ? LOGO_INDEX[club.logoId] : undefined;
  if (logoIndex !== undefined && logosReady && logoAtlasUrl) {
    const col = logoIndex % LOGO_COLS;
    const row = Math.floor(logoIndex / LOGO_COLS);
    const style = `width:${px}px;height:${px}px;background-image:url(${logoAtlasUrl});background-size:${LOGO_COLS * px}px ${LOGO_ROWS * px}px;background-position:${-col * px}px ${-row * px}px`;
    return `<div class="crest crest-logo" style="${style}" aria-hidden="true"></div>`;
  }
  // Repli : écusson généré maison (club libre ou logo manquant).
  const shape = club.plain ? "plain" : CREST_SHAPES[crestSeed(club.seed || club.initials) % CREST_SHAPES.length];
  const style = `background:${crestBackground(club.color, shape)}${size ? `;width:${size}px;height:${size}px` : ""}`;
  return `<div class="crest crest-${shape}" style="${style}" aria-hidden="true"><span>${esc(club.initials)}</span></div>`;
}

function dataCrestHtml(club, size) {
  return crestHtml({ initials: initialsFromName(club.nom), color: club.couleur, seed: club.id, logoId: club.id }, size);
}

function clubSubLabel(league, club) {
  const parts = [];
  if (club.nomReel && club.nomReel !== club.nom) parts.push(club.nomReel);
  if (club.ville) parts.push(club.ville);
  if (league) parts.push(league.nom);
  if (!club.verifie) parts.push("nom à vérifier");
  return parts.join(" · ");
}

function careerLeagueLabel() {
  if (!career || !career.club.leagueId) return "";
  const found = findClub(career.club.leagueId, career.club.clubId);
  return found ? `${found.league.nom} · ${found.league.pays}` : "";
}

function coachAvatarHtml(coach, size) {
  const px = size || 64;
  const portraitIndex = PORTRAIT_INDEX[coach.id];
  if (portraitIndex !== undefined && portraitsReady && portraitAtlasUrl) {
    const col = portraitIndex % PORTRAIT_COLS;
    const row = Math.floor(portraitIndex / PORTRAIT_COLS);
    const style = `width:${px}px;height:${px}px;background-image:url(${portraitAtlasUrl});background-size:${PORTRAIT_COLS * px}px ${PORTRAIT_ROWS * px}px;background-position:${-col * px}px ${-row * px}px`;
    return `<div class="crest coach-avatar coach-portrait" style="${style}" role="img" aria-label="Portrait de ${esc(coach.nom)}"></div>`;
  }
  // Repli : avatar généré initiales + couleur (atlas pas encore prêt).
  const style = `background:linear-gradient(150deg, ${coach.couleur}, #05070d 170%)${size ? `;width:${size}px;height:${size}px` : ""}`;
  return `<div class="crest coach-avatar" style="${style}" aria-hidden="true">${esc(initialsFromName(coach.nom))}</div>`;
}
function coachInfoHtml(coach, text) {
  if (!coach) return "";
  return `<span class="coach-info-row">${coachAvatarHtml(coach, 52)}<span>${esc(text)}</span></span>`;
}
function coachCardHtml(coach) {
  const path = career && career.pathId ? findPath(career.pathId) : findPath(coach.parcours[0]);
  return `<div class="club-head">
    ${coachAvatarHtml(coach)}
    <div>
      <strong>${esc(coach.nom)}</strong>
      <div class="club-meta">${path ? `${path.icon} ${esc(path.nom)} · ` : ""}${esc(coach.nationalite)}<br>
      🔒 Formation ${esc(coach.formation)} · ${coach.styles.map((st) => esc(playstyleLabel(st))).join(" · ")}</div>
    </div>
  </div>`;
}
function missionsSummaryHtml() {
  if (!career || !career.missions) return "";
  const ev = evaluateMissions(career);
  const done = ev.missions.filter((m) => m.status === "accomplie").length;
  return `<section class="card">
    <h2 style="margin-top:0">🎯 Missions de la direction</h2>
    <div class="confidence"><div class="confidence-bar" style="width:${ev.confidence}%"></div></div>
    <p class="club-meta" style="margin:8px 0 0">Confiance de la direction : <strong>${ev.confidence} %</strong> ·
    ${done}/${ev.missions.length} mission${done > 1 ? "s" : ""} accomplie${done > 1 ? "s" : ""}</p>
    <div class="match-actions"><a class="btn btn-ghost btn-small" href="#/missions">Voir mes missions</a></div>
  </section>`;
}

function outcomeBadge(match) {
  const o = matchOutcome(match);
  return o ? `<span class="badge badge-${o}" aria-label="${o === "V" ? "Victoire" : o === "N" ? "Nul" : "Défaite"}">${o}</span>` : "";
}

function matchTitle(match) {
  return match.venue === "domicile"
    ? `${esc(career.club.name)} – ${esc(match.opponent)}`
    : `${esc(match.opponent)} – ${esc(career.club.name)}`;
}

function matchMeta(match) {
  const parts = [match.venue === "domicile" ? "🏠 Domicile" : "✈️ Extérieur"];
  if (match.matchday) parts.push(`Journée ${esc(match.matchday)}`);
  if (match.date) parts.push(new Date(match.date + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" }));
  if (match.competition) parts.push(esc(match.competition));
  return parts.join(" · ");
}

function statsRow(stats) {
  return `<div class="stat-row">
    <div class="stat-box"><b>${stats.played}</b><span>Joués</span></div>
    <div class="stat-box"><b>${stats.wins}</b><span>Victoires</span></div>
    <div class="stat-box"><b>${stats.draws}</b><span>Nuls</span></div>
    <div class="stat-box"><b>${stats.losses}</b><span>Défaites</span></div>
  </div>`;
}

/* ---------- Feuille du bas ---------- */
function openSheet(title, bodyHtml) {
  sheetTitle.textContent = title;
  sheetBody.innerHTML = bodyHtml;
  sheet.hidden = false;
  sheetBackdrop.hidden = false;
}
function closeSheet() {
  sheet.hidden = true;
  sheetBackdrop.hidden = true;
  sheetBody.innerHTML = "";
}
sheetBackdrop.addEventListener("click", closeSheet);

/* ---------- Écrans ---------- */
function viewHome() {
  if (!career) {
    app.innerHTML = `
      <section class="card hero">
        <div class="big-ball" aria-hidden="true"></div>
        <h1>Ta Master League commence ici</h1>
        <p class="lead">Crée ta carrière, ajoute tes matchs, saisis tes résultats.
        Tout est sauvegardé automatiquement sur ton téléphone.</p>
        <a class="btn btn-primary" href="#/nouvelle">⚽ Nouvelle carrière</a>
        <a class="btn btn-ghost" href="#/ligues">🏆 Voir les ligues eFootball</a>
        <a class="btn btn-ghost" href="#/entraineurs">🧠 Voir les entraîneurs</a>
        <button class="btn btn-ghost" id="home-import" type="button">Importer une carrière</button>
      </section>`;
    document.getElementById("home-import").addEventListener("click", () => importCareerFlow());
    return;
  }
  const stats = computeStats(career);
  const next = nextMatch(career);
  app.innerHTML = `
    <section class="card">
      <div class="club-head">
        ${crestHtml({ ...career.club, seed: career.club.clubId || career.club.name, logoId: career.club.clubId })}
        <div>
          <h1>${esc(career.club.name)}</h1>
          <div class="club-meta">Manager : ${esc(career.manager)}<br>
          Saison ${esc(seasonLabel(career))} · Difficulté ${esc(career.difficulty)}${careerLeagueLabel() ? `<br>🏆 ${esc(careerLeagueLabel())}` : ""}</div>
        </div>
      </div>
      ${career.coachId && findCoach(career.coachId) ? `<div class="coach-home">${coachCardHtml(findCoach(career.coachId))}</div>` : ""}
      ${statsRow(stats)}
      ${stats.form.length ? `<p style="margin:16px 0 0">Forme : <span class="form-badges" style="display:inline-flex;vertical-align:middle">${stats.form.map((o) => `<span class="badge badge-${o}">${o}</span>`).join("")}</span></p>` : ""}
    </section>
    <section class="card">
      <h2 style="margin-top:0">Prochain match</h2>
      ${next ? `
        <div class="match-teams">${matchTitle(next)}</div>
        <div class="match-meta">${matchMeta(next)}</div>
        <div class="match-actions">
          <button class="btn btn-primary" id="home-result" type="button">✍️ Saisir le résultat</button>
        </div>`
      : `<p class="lead" style="margin:0">Aucun match à venir. Ajoute ton prochain match à ton calendrier.</p>
         <div class="match-actions"><a class="btn btn-primary" href="#/calendrier">📅 Ajouter un match</a></div>`}
    </section>
    ${missionsSummaryHtml()}
    <a class="btn btn-primary" href="#/calendrier">▶️ Continuer</a>
    <a class="btn btn-ghost" href="#/missions">🎯 Missions de la direction</a>
    <a class="btn btn-ghost" href="#/entraineurs">🧠 Entraîneurs eFootball</a>
    <a class="btn btn-ghost" href="#/ligues">🏆 Ligues eFootball</a>
    <a class="btn btn-ghost" href="#/stats">📊 Statistiques</a>`;
  const btn = document.getElementById("home-result");
  if (btn) btn.addEventListener("click", () => resultSheet(next));
}

function viewCreate() {
  if (career) { location.hash = "#/accueil"; return; }
  let mode = "efootball"; // "efootball" | "libre"
  let color = CLUB_COLORS[0];
  let difficulty = "Pro";
  let leagueId = pendingClub ? pendingClub.leagueId : LEAGUES[0].id;
  let clubId = pendingClub ? pendingClub.clubId : null;
  const year = new Date().getFullYear();
  app.innerHTML = `
    <h1>Nouvelle carrière</h1>
    <p class="lead">Choisis un club des ligues eFootball — avec son nom du jeu, faux nom compris —
    ou crée ton club libre. Tout pourra évoluer ensuite.</p>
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
      <button class="btn btn-primary" type="submit">🚀 Créer ma carrière</button>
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
  document.getElementById("create-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const coach = pathId ? findCoach(coachId) : null;
    const base = {
      manager: document.getElementById("f-manager").value,
      difficulty,
      seasonStartYear: Number(document.getElementById("f-season").value),
      pathId: pathId || null,
      coachId: coach ? coach.id : null,
      formation: coach ? coach.formation : null,
      playstyle: coach ? coach.styles[0] : null,
    };
    if (mode === "efootball") {
      const found = currentDataClub();
      career = createCareer({ ...base, clubName: found.club.nom, color: found.club.couleur,
        leagueId: found.league.id, clubId: found.club.id });
    } else {
      if (!clubInput.value.trim()) { clubInput.focus(); showToast("Donne un nom à ton club"); return; }
      career = createCareer({ ...base, clubName: clubInput.value, color });
    }
    pendingClub = null;
    await persist();
    showToast(`Carrière créée : ${career.club.name} ⚽`);
    location.hash = "#/calendrier";
  });
}

function matchCard(match) {
  const score = match.played
    ? `<div class="match-score">${match.venue === "domicile" ? `${match.scoreFor} – ${match.scoreAgainst}` : `${match.scoreAgainst} – ${match.scoreFor}`}</div>`
    : "";
  return `<article class="card match-card" data-match="${match.id}">
    <div class="match-top">
      <div class="match-teams">${matchTitle(match)}</div>
      ${score}${outcomeBadge(match)}
    </div>
    <div class="match-meta">${matchMeta(match)}${match.played && match.scorers ? `<br>⚽ ${esc(match.scorers)}` : ""}</div>
    <div class="match-actions">
      ${match.played
        ? `<button class="btn btn-ghost btn-small" data-act="result" type="button">✍️ Modifier le résultat</button>`
        : `<button class="btn btn-primary btn-small" data-act="result" type="button">✍️ Résultat</button>`}
      <button class="btn btn-ghost btn-small" data-act="edit" type="button">Modifier</button>
      <button class="btn btn-ghost btn-small" data-act="delete" type="button">Supprimer</button>
    </div>
  </article>`;
}

function viewCalendar() {
  if (!career) { location.hash = "#/accueil"; return; }
  const { upcoming, played } = sortMatches(career.matches);
  app.innerHTML = `
    <h1>Mon calendrier</h1>
    <p class="lead">Ton calendrier, rien que le tien : ajoute tes matchs et saisis les résultats quand ils sont joués.</p>
    <button class="btn btn-primary" id="add-match" type="button">➕ Ajouter un match</button>
    <h2>À venir (${upcoming.length})</h2>
    ${upcoming.length ? upcoming.map(matchCard).join("") : `<div class="card empty">Aucun match à venir.<br>Appuie sur « Ajouter un match » pour commencer.</div>`}
    <h2>Joués (${played.length})</h2>
    ${played.length ? played.map(matchCard).join("") : `<div class="card empty">Aucun résultat pour l'instant.</div>`}`;
  document.getElementById("add-match").addEventListener("click", () => matchFormSheet(null));
  app.querySelectorAll("[data-match]").forEach((card) => {
    const match = career.matches.find((m) => m.id === card.dataset.match);
    card.querySelector('[data-act="result"]').addEventListener("click", () => resultSheet(match));
    card.querySelector('[data-act="edit"]').addEventListener("click", () => matchFormSheet(match));
    card.querySelector('[data-act="delete"]').addEventListener("click", () => confirmSheet(
      "Supprimer ce match ?",
      `${matchTitle(match).replace(/<[^>]+>/g, "")} sera retiré de ton calendrier.`,
      async () => {
        career.matches = career.matches.filter((m) => m.id !== match.id);
        await persist(); closeSheet(); render(); showToast("Match supprimé");
      }
    ));
  });
}

function matchFormSheet(existing, preset) {
  const m = existing || createMatch(preset || {});
  let venue = m.venue;
  openSheet(existing ? "Modifier le match" : "Ajouter un match", `
    <form id="match-form">
      <div class="field">
        <label for="m-opponent">Adversaire</label>
        <input id="m-opponent" type="text" value="${esc(m.opponent)}" placeholder="Ex. Manchester B, Man Blue, Real Madrid…" required autocomplete="off">
        <div class="hint">Tape un nom pour choisir dans les clubs eFootball, ou écris librement.</div>
        <div id="m-opponent-results" class="club-results"></div>
      </div>
      <div class="field">
        <label>Lieu</label>
        <div class="segmented two" id="m-venue">
          <button type="button" data-venue="domicile" aria-pressed="${venue === "domicile"}">🏠 Domicile</button>
          <button type="button" data-venue="exterieur" aria-pressed="${venue === "exterieur"}">✈️ Extérieur</button>
        </div>
      </div>
      <div class="field">
        <label for="m-matchday">Journée (optionnel)</label>
        <input id="m-matchday" type="text" inputmode="numeric" value="${esc(m.matchday)}" placeholder="Ex. 3">
      </div>
      <div class="field">
        <label for="m-date">Date (optionnel)</label>
        <input id="m-date" type="date" value="${esc(m.date)}">
      </div>
      <div class="field">
        <label for="m-competition">Compétition (optionnel)</label>
        <input id="m-competition" type="text" value="${esc(m.competition)}" placeholder="Ex. Championnat">
      </div>
      <button class="btn btn-primary" type="submit">${existing ? "Enregistrer" : "Ajouter au calendrier"}</button>
      <button class="btn btn-ghost" type="button" id="m-cancel">Annuler</button>
    </form>`);
  sheetBody.querySelectorAll("[data-venue]").forEach((b) =>
    b.addEventListener("click", () => {
      venue = b.dataset.venue;
      sheetBody.querySelectorAll("[data-venue]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    }));
  let opponentLeagueId = m.opponentLeagueId || null;
  let opponentClubId = m.opponentClubId || null;
  const opponentInput = document.getElementById("m-opponent");
  const resultsBox = document.getElementById("m-opponent-results");
  opponentInput.addEventListener("input", () => {
    opponentLeagueId = null; opponentClubId = null;
    const found = searchClubs(opponentInput.value, 8);
    resultsBox.innerHTML = found.map(({ league, club }) => `
      <button type="button" class="club-row" data-league="${league.id}" data-club="${club.id}">
        ${dataCrestHtml(club, 40)}
        <span class="club-info"><strong>${esc(club.nom)}</strong><small>${esc(clubSubLabel(league, club))}</small></span>
        <span class="stars">${starsLabel(club.force)}</span>
      </button>`).join("");
    resultsBox.querySelectorAll("[data-club]").forEach((b) =>
      b.addEventListener("click", () => {
        const picked = findClub(b.dataset.league, b.dataset.club);
        if (!picked) return;
        opponentInput.value = picked.club.nom;
        opponentLeagueId = picked.league.id;
        opponentClubId = picked.club.id;
        const comp = document.getElementById("m-competition");
        if (!comp.value.trim()) comp.value = picked.league.nom;
        resultsBox.innerHTML = "";
      }));
  });
  document.getElementById("m-cancel").addEventListener("click", closeSheet);
  document.getElementById("match-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const values = {
      opponent: document.getElementById("m-opponent").value,
      venue,
      matchday: document.getElementById("m-matchday").value,
      date: document.getElementById("m-date").value,
      competition: document.getElementById("m-competition").value,
      opponentLeagueId, opponentClubId,
    };
    if (existing) Object.assign(existing, createMatch(values), { id: existing.id, played: existing.played, scoreFor: existing.scoreFor, scoreAgainst: existing.scoreAgainst, scorers: existing.scorers });
    else career.matches.push(createMatch(values));
    await persist(); closeSheet(); render();
    showToast(existing ? "Match modifié ✓" : "Match ajouté ✓");
  });
}

function resultSheet(match) {
  let scoreFor = match.scoreFor ?? 0;
  let scoreAgainst = match.scoreAgainst ?? 0;
  const side = (label, key) => `
    <div class="score-side">
      <div class="team">${esc(label)}</div>
      <div class="stepper">
        <button type="button" class="minus" data-step="${key}:-1" aria-label="Retirer un but à ${esc(label)}">−</button>
        <output id="score-${key}">${key === "for" ? scoreFor : scoreAgainst}</output>
        <button type="button" data-step="${key}:1" aria-label="Ajouter un but à ${esc(label)}">+</button>
      </div>
    </div>`;
  openSheet(match.played ? "Modifier le résultat" : "Résultat du match", `
    <p class="lead">${matchMeta(match)}</p>
    <div class="score-entry">
      ${side(career.club.name, "for")}
      <div class="score-dash">–</div>
      ${side(match.opponent, "against")}
    </div>
    <div class="field">
      <label for="r-scorers">Buteurs (optionnel)</label>
      <input id="r-scorers" type="text" value="${esc(match.scorers)}" placeholder="Ex. Pépé 23', 67'">
    </div>
    <button class="btn btn-primary" id="r-save" type="button">✅ Valider le résultat</button>
    ${match.played ? `<button class="btn btn-ghost" id="r-unplay" type="button">Remettre en « à venir »</button>` : ""}
    <button class="btn btn-ghost" id="r-cancel" type="button">Annuler</button>`);
  sheetBody.querySelectorAll("[data-step]").forEach((b) =>
    b.addEventListener("click", () => {
      const [key, delta] = b.dataset.step.split(":");
      if (key === "for") scoreFor = Math.max(0, Math.min(30, scoreFor + Number(delta)));
      else scoreAgainst = Math.max(0, Math.min(30, scoreAgainst + Number(delta)));
      document.getElementById("score-for").textContent = scoreFor;
      document.getElementById("score-against").textContent = scoreAgainst;
    }));
  document.getElementById("r-cancel").addEventListener("click", closeSheet);
  document.getElementById("r-save").addEventListener("click", async () => {
    match.played = true;
    match.scoreFor = scoreFor;
    match.scoreAgainst = scoreAgainst;
    match.scorers = document.getElementById("r-scorers").value.trim();
    await persist(); closeSheet(); render();
    const o = matchOutcome(match);
    showToast(o === "V" ? "Victoire ! 🎉" : o === "N" ? "Match nul" : "Défaite… on repart au travail");
  });
  const unplay = document.getElementById("r-unplay");
  if (unplay) unplay.addEventListener("click", async () => {
    match.played = false; match.scoreFor = null; match.scoreAgainst = null;
    await persist(); closeSheet(); render(); showToast("Match remis en « à venir »");
  });
}

function confirmSheet(title, text, onConfirm) {
  openSheet(title, `
    <p class="lead">${esc(text)}</p>
    <button class="btn btn-danger" id="c-yes" type="button">Oui, supprimer</button>
    <button class="btn btn-ghost" id="c-no" type="button">Annuler</button>`);
  document.getElementById("c-no").addEventListener("click", closeSheet);
  document.getElementById("c-yes").addEventListener("click", onConfirm);
}


function clubRowHtml(league, club) {
  const isMine = career && career.club.leagueId === league.id && career.club.clubId === club.id;
  const action = isMine
    ? `<span class="badge badge-V" aria-label="Ton club">★</span>`
    : career
      ? `<button type="button" class="btn btn-ghost btn-small" data-add-match="${league.id}:${club.id}">➕ Match</button>`
      : `<button type="button" class="btn btn-ghost btn-small" data-pick-club="${league.id}:${club.id}">Choisir</button>`;
  return `<div class="club-row static">
    ${dataCrestHtml(club, 48)}
    <span class="club-info"><strong>${esc(club.nom)}</strong>
    <small>${esc(clubSubLabel(league, club))}</small></span>
    <span class="stars" title="Force estimée">${starsLabel(club.force)}</span>
    ${action}
  </div>`;
}

function bindClubActions() {
  app.querySelectorAll("[data-add-match]").forEach((b) =>
    b.addEventListener("click", () => {
      const [leagueId, clubId] = b.dataset.addMatch.split(":");
      const found = findClub(leagueId, clubId);
      if (!found) return;
      matchFormSheet(null, { opponent: found.club.nom, competition: found.league.nom,
        opponentLeagueId: leagueId, opponentClubId: clubId });
    }));
  app.querySelectorAll("[data-pick-club]").forEach((b) =>
    b.addEventListener("click", () => {
      const [leagueId, clubId] = b.dataset.pickClub.split(":");
      pendingClub = { leagueId, clubId };
      location.hash = "#/nouvelle";
    }));
}

function viewLeagues() {
  const league = selectedLeagueId ? findLeague(selectedLeagueId) : null;
  if (league && !leaguesQuery) {
    app.innerHTML = `
      <button class="btn btn-ghost btn-small" id="leagues-back" type="button">← Toutes les ligues</button>
      <h1>${esc(league.nom)}${league.division === 2 ? " · D2" : ""}</h1>
      <p class="lead">${esc(league.pays)}${league.division === 2 ? " · deuxième division" : ""} · ${league.clubs.length} clubs · noms tels qu'affichés dans eFootball.
      La force en étoiles est une estimation pour le futur moteur, pas une note officielle Konami.</p>
      <section class="card club-list">${league.clubs.map((c) => clubRowHtml(league, c)).join("")}</section>`;
    document.getElementById("leagues-back").addEventListener("click", () => { selectedLeagueId = null; render(); });
    bindClubActions();
    return;
  }
  const results = leaguesQuery ? searchClubs(leaguesQuery, 30) : [];
  app.innerHTML = `
    <h1>Ligues eFootball</h1>
    <p class="lead">${LEAGUES.length} ligues · ${totalClubs()} clubs, avec les noms du jeu :
    Manchester City devient « Manchester B », le Real Madrid « Madrid Chamartin B »…
    ${career ? "Appuie sur ➕ Match pour ajouter un club à ton calendrier." : "Appuie sur « Choisir » pour commencer ta carrière avec un club."}
    <br><small>Logos des clubs : football-logos.cc · jeu fan gratuit, non affilié à Konami ni aux clubs.</small></p>
    <div class="field">
      <label for="leagues-search">Rechercher un club</label>
      <input id="leagues-search" type="search" value="${esc(leaguesQuery)}" placeholder="Ex. Man Blue, Real Madrid, Miami, Flamengo…" autocomplete="off">
    </div>
    ${leaguesQuery
      ? (results.length
          ? `<section class="card club-list">${results.map(({ league: l, club }) => clubRowHtml(l, club)).join("")}</section>`
          : `<div class="card empty">Aucun club trouvé pour « ${esc(leaguesQuery)} ».</div>`)
      : [1, 2].map((div) => leaguesByDivision(div).length ? `
        <h2 class="division-title">${div === 1 ? "🏆 Premières divisions" : "🥈 Deuxièmes divisions"}</h2>
        ${leaguesByDivision(div).map((l) => `
        <button type="button" class="card league-card" data-league="${l.id}">
          <strong>${esc(l.nom)}${div === 2 ? " · D2" : ""}</strong>
          <small>${esc(l.pays)} · ${l.clubs.length} clubs</small>
          <span class="league-top">${l.clubs.slice(0, 3).map((c) => esc(c.nom)).join(" · ")}…</span>
        </button>`).join("")}` : "").join("")}`;
  const search = document.getElementById("leagues-search");
  search.addEventListener("input", () => {
    leaguesQuery = search.value;
    const pos = search.selectionStart;
    render();
    const again = document.getElementById("leagues-search");
    again.focus();
    try { again.setSelectionRange(pos, pos); } catch (_) {}
  });
  app.querySelectorAll("[data-league]").forEach((b) =>
    b.addEventListener("click", () => { selectedLeagueId = b.dataset.league; render(); }));
  bindClubActions();
}

function viewStats() {
  if (!career) { location.hash = "#/accueil"; return; }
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

function importCareerFlow() {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "application/json,.json";
  input.addEventListener("change", async () => {
    const file = input.files[0];
    if (!file) return;
    try {
      const imported = parseImportedCareer(await file.text());
      const apply = async () => {
        career = imported;
        await persist(); closeSheet();
        location.hash = "#/accueil"; render();
        showToast(`Carrière importée : ${career.club.name} ✓`);
      };
      if (career) {
        confirmSheet("Remplacer la carrière actuelle ?",
          `L'import de « ${imported.club.name} » remplacera ta carrière en cours (${career.club.name}). Pense à exporter l'actuelle d'abord si tu veux la garder.`,
          apply);
      } else await apply();
    } catch (_) {
      showToast("Fichier invalide : ce n'est pas une carrière iFutiball");
    }
  });
  input.click();
}

function viewCoaches() {
  app.innerHTML = `
    <h1>Entraîneurs eFootball</h1>
    <p class="lead">${COACHES.length} entraîneurs réellement présents dans le jeu, classés selon leur vrai parcours.
    Un entraîneur peut apparaître dans deux parcours. Choisir un entraîneur verrouille sa formation et son style.
    Les légendes sans carte entraîneur dans le jeu (Ancelotti, Simeone, Zidane…) ne sont pas là : pas de faux noms.
    <br><small>Portraits : cartes manager eFootball via PesLig, photos TheSportsDB · jeu fan gratuit, non affilié à Konami.</small></p>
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
        ${coaches.map((c) => `<article class="coach-row">
          ${coachAvatarHtml(c, 52)}
          <div>
            <strong>${esc(c.nom)}</strong> <span class="club-meta">${esc(c.nationalite)} · ${esc(c.statut)}</span>
            <div class="club-meta">🔒 ${esc(c.formation)} · ${c.styles.map((st) => esc(playstyleLabel(st))).join(" · ")}</div>
            <div class="club-meta">${esc(c.resume)}</div>
          </div>
        </article>`).join("")}
      </section>`;
    }).join("") || `<section class="card"><p class="lead" style="margin:0">Aucun entraîneur trouvé.</p></section>`;
  };
  renderList("");
  document.getElementById("coach-q").addEventListener("input", (e) => renderList(e.target.value.trim()));
}

function viewMissions() {
  if (!career) { location.hash = "#/accueil"; return; }
  const ev = evaluateMissions(career);
  const coach = career.coachId ? findCoach(career.coachId) : null;
  const path = career.pathId ? findPath(career.pathId) : null;
  app.innerHTML = `
    <h1>🎯 Missions de la direction</h1>
    <p class="lead">La direction de ${esc(career.club.name)} te fixe des objectifs sur tes ${20} premiers matchs joués.
    ${path ? `Parcours : ${path.icon} ${esc(path.nom)}.` : "Manager libre."}
    ${coach ? `Entraîneur : ${esc(coach.nom)} (🔒 ${esc(coach.formation)} · ${coach.styles.map((st) => esc(playstyleLabel(st))).join(" · ")}).` : ""}</p>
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
    async () => { renewMissions(career); await persist(); closeSheet(); render(); showToast("Nouvelles missions reçues 🎯"); }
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
      Object.assign(career, { pathId: mPath.value, coachId: coach.id,
        formation: coach.formation, playstyle: coach.styles[0], manager: coach.nom });
      renewMissions(career);
      await persist();
      showToast(`${coach.nom} prend l'équipe 🧠`);
      render();
    });
  }
}

function viewSettings() {
  app.innerHTML = `
    <h1>Réglages</h1>
    <p class="lead">Ta carrière est sauvegardée automatiquement sur cet appareil.
    Exporte-la de temps en temps pour ne jamais la perdre.</p>
    ${career ? `
    <section class="card settings-row">
      <strong>Exporter ma carrière</strong>
      <small>Télécharge un fichier JSON avec ton club, ton calendrier et tes résultats.</small>
      <button class="btn btn-primary" id="s-export" type="button">⬇️ Exporter</button>
    </section>` : ""}
    <section class="card settings-row">
      <strong>Importer une carrière</strong>
      <small>Restaure un fichier exporté depuis iFutiball.</small>
      <button class="btn btn-ghost" id="s-import" type="button">⬆️ Importer</button>
    </section>
    <section class="card settings-row">
      <strong>Connexion Google</strong>
      <small>Bientôt : synchroniser ta carrière entre tes appareils. Pour l'instant, tout reste sur ton téléphone.</small>
      <button class="btn btn-ghost" type="button" disabled>Bientôt disponible</button>
    </section>
    ${career ? `
    <section class="card settings-row">
      <strong>Supprimer ma carrière</strong>
      <small>Efface définitivement ${esc(career.club.name)} et tout son calendrier de cet appareil.</small>
      <button class="btn btn-danger" id="s-delete" type="button">🗑️ Supprimer la carrière</button>
    </section>` : ""}
    <p class="lead" style="text-align:center">iFutiball — Master League · Étape 3</p>`;
  const exp = document.getElementById("s-export");
  if (exp) exp.addEventListener("click", () => {
    const blob = new Blob([exportCareerJson(career)], { type: "application/json" });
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
    `${career.club.name}, son calendrier et tous ses résultats seront effacés de cet appareil. Cette action est définitive.`,
    async () => {
      await deleteCareer();
      career = null;
      saveIndicator.textContent = "";
      closeSheet();
      location.hash = "#/accueil"; render();
      showToast("Carrière supprimée");
    }
  ));
}

/* ---------- Routage ---------- */
const routes = {
  accueil: viewHome,
  nouvelle: viewCreate,
  calendrier: viewCalendar,
  ligues: viewLeagues,
  entraineurs: viewCoaches,
  missions: viewMissions,
  stats: viewStats,
  reglages: viewSettings,
};

function render() {
  const name = (location.hash.replace("#/", "") || "accueil").split("?")[0];
  (routes[name] || viewHome)();
  menu.querySelectorAll("a").forEach((a) =>
    a.classList.toggle("active", a.dataset.route === name));
  menu.hidden = true;
  menuButton.setAttribute("aria-expanded", "false");
  window.scrollTo(0, 0);
}

menuButton.addEventListener("click", () => {
  menu.hidden = !menu.hidden;
  menuButton.setAttribute("aria-expanded", String(!menu.hidden));
});
window.addEventListener("hashchange", render);

(async () => {
  career = await loadCareer();
  if (career) {
    const time = new Date(career.updatedAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
    saveIndicator.textContent = `Sauvegardé ✓ ${time}`;
  }
  render();
})();

// Enregistrement + mise à jour du service worker : script inline dans
// index.html (v7), pour débloquer aussi les clients prisonniers d'un
// ancien SW qui sert encore un vieux js/app.js depuis son cache.
