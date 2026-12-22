// iFutiball — interface : accueil, création de carrière, ligues eFootball,
// mon calendrier, saisie des résultats, statistiques, réglages.
import {
  CLUB_COLORS, CLUB_SUGGESTIONS, DIFFICULTIES,
  createCareer, createMatch, computeStats, matchOutcome,
  nextMatch, seasonLabel, sortMatches, initialsFromName,
  evaluateMissions, missionLabel, renewMissions,
} from "./model.js";
import { PATHS, COACHES, findPath, findCoach, coachesByPath, searchCoaches, playstyleLabel } from "./data-coaches.js";
import { loadCareer, saveCareer, deleteCareer, exportCareerJson, parseImportedCareer,
  loadCustomPortraits, saveCustomPortrait, deleteCustomPortrait,
  replaceCustomPortraits, parseImportedPortraits } from "./store.js";
import { LEAGUES, findLeague, findClub, searchClubs, starsLabel, totalClubs, leaguesByDivision } from "./data-leagues.js";
import { formatGP, clubBudgetGP, startingBudgetGP, seasonEnvelopeGP,
  playerValueGP, askingPriceGP, isStar, windowState, windowId,
  evaluateOffer, analyzeSquad, directionPriority, generateIncomingOffers,
  generateEvents, applyEventChoice, MAX_NEGOTIATION_ROUNDS } from "./mercato.js";

// Atlas logos (2,67 Mo) et portraits coachs (312 Ko) : chargés
// PARESSEUSEMENT après le premier rendu (étape 7, retour Dawells :
// « ultra lent » sur Galaxy A15). Avant : importés statiquement et
// décodés base64 au démarrage, ~3 Mo bloquaient l'ouverture à chaque
// mise à jour. Maintenant l'accueil s'affiche d'abord (écussons
// générés en repli), puis les atlas arrivent en arrière-plan et
// l'écran se re-rend. Décodage base64 natif via fetch(data:) au lieu
// d'une boucle JS octet par octet sur le fil principal.
let LOGO_INDEX = {}, LOGO_COLS = 0, LOGO_ROWS = 0;
let logoAtlasUrl = null;
let logosReady = false;
let PORTRAIT_INDEX = {}, PORTRAIT_COLS = 0, PORTRAIT_ROWS = 0;
let portraitAtlasUrl = null;
let portraitsReady = false;

async function base64BlobUrl(base64) {
  try {
    const res = await fetch(`data:image/webp;base64,${base64}`);
    return URL.createObjectURL(await res.blob());
  } catch (_) {
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return URL.createObjectURL(new Blob([bytes], { type: "image/webp" }));
  }
}
function loadAtlasImage(url, onReady) {
  const img = new Image();
  img.onload = onReady;
  img.src = url;
}
async function initLogos() {
  try {
    const mod = await import("./data-logos.js");
    LOGO_INDEX = mod.LOGO_INDEX; LOGO_COLS = mod.LOGO_COLS; LOGO_ROWS = mod.LOGO_ROWS;
    logoAtlasUrl = await base64BlobUrl(mod.LOGO_ATLAS);
    loadAtlasImage(logoAtlasUrl, () => { logosReady = true; try { render(); } catch { /* boot pas fini */ } });
  } catch { logosReady = false; }
}
async function initCoachPortraits() {
  try {
    const mod = await import("./data-coach-portraits.js");
    PORTRAIT_INDEX = mod.PORTRAIT_INDEX; PORTRAIT_COLS = mod.PORTRAIT_COLS; PORTRAIT_ROWS = mod.PORTRAIT_ROWS;
    portraitAtlasUrl = await base64BlobUrl(mod.PORTRAIT_ATLAS);
    loadAtlasImage(portraitAtlasUrl, () => { portraitsReady = true; try { render(); } catch { /* boot pas fini */ } });
  } catch { portraitsReady = false; }
}
function initAtlasesWhenIdle() {
  const start = () => { initLogos(); initCoachPortraits(); };
  if ("requestIdleCallback" in window) requestIdleCallback(start, { timeout: 2500 });
  else setTimeout(start, 600);
}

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

// Étape 6 : base joueurs (Europe d'abord). Le fichier de données et les
// atlas de portraits sont chargés paresseusement, seulement quand un
// écran joueurs/effectif s'ouvre : l'ouverture de l'app reste légère.
const PLAYER_LEAGUE_IDS = ["english", "spanish", "italian", "german", "ligue1",
  "portugal", "eredivisie", "scotland", "belgium", "turkey",
  "english2", "spanish2", "italian2", "french2"];
let playersModule = null;
let playersLoadError = false;
const portraitAtlases = new Map(); // leagueId -> { url, cols, rows, ready }
let customPortraits = {}; // clé joueur -> data URL (portrait mis par l'utilisateur)
const playersFilter = { q: "", pos: "", leagueId: "", clubId: "" };

async function ensurePlayers() {
  if (playersModule) return playersModule;
  try {
    playersModule = await import("./data-players.js");
    playersLoadError = false;
  } catch (_) {
    playersLoadError = true;
  }
  return playersModule;
}

function ensurePortraitAtlas(leagueId, onReady) {
  if (!PLAYER_LEAGUE_IDS.includes(leagueId)) return;
  const existing = portraitAtlases.get(leagueId);
  if (existing) return; // déjà chargé ou en cours : pas de re-rendu en boucle
  const entry = { url: null, cols: 0, rows: 0, ready: false };
  portraitAtlases.set(leagueId, entry);
  import(`./data-portraits-${leagueId}.js`).then(async (mod) => {
    entry.url = await base64BlobUrl(mod.ATLAS);
    entry.cols = mod.COLS;
    entry.rows = mod.ROWS;
    const img = new Image();
    img.onload = () => { entry.ready = true; if (onReady) onReady(); };
    img.onerror = () => { entry.ready = false; };
    img.src = entry.url;
  }).catch(() => { entry.ready = false; });
}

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


/* ---------- Mercato (étape 7) ---------- */
// GP bleus façon eFootball, budgets par club, fenêtres mi-saison et
// fin de saison, négociation dure, staff, propriétaire et fans.
function gpHtml(n) {
  return `<span class="gp">🔵 ${esc(formatGP(n))}</span>`;
}
function myClubInfo() {
  if (!career) return { club: null, league: null };
  if (career.club.leagueId && career.club.clubId) {
    const found = findClub(career.club.leagueId, career.club.clubId);
    if (found) return found;
  }
  // Club libre : force moyenne supposée pour budgets et prix.
  return { club: { id: null, nom: career.club.name, couleur: career.club.color, force: 2.5 },
           league: { id: null, nom: "Club libre", division: 1 } };
}
function playedTotal() {
  return career ? career.matches.filter((m) => m.played).length : 0;
}
function playedThisSeason() {
  if (!career) return 0;
  return Math.max(0, playedTotal() - (career.mercato.seasonStartPlayed || 0));
}
function currentWindow() {
  return windowState(playedThisSeason());
}
function currentWindowId() {
  return windowId(career.season, currentWindow().phase);
}
// Budget attribué selon le club (migration douce des anciennes
// carrières : gp null -> enveloppe de départ de leur club).
function ensureBudget() {
  if (!career || career.mercato.gp !== null) return false;
  const { club, league } = myClubInfo();
  career.mercato.gp = startingBudgetGP(club, league, career.pathId, career.difficulty);
  return true;
}
// Effectif initial : celui du club dans la base joueurs si club
// européen, sinon vide (à construire au mercato / collection).
async function ensureSquad() {
  if (!career || career.mercato.squadInitialized) return;
  const { club, league } = myClubInfo();
  if (club.id && PLAYER_LEAGUE_IDS.includes(league.id)) {
    const mod = await ensurePlayers();
    if (mod) {
      career.squad = mod.squadOf(club.id).map((pl) => ({
        ...pl, leagueId: league.id, clubId: club.id, source: "base", transferListed: false,
      }));
    }
  }
  career.mercato.squadInitialized = true;
  await persist();
}
function snapshotOf(entry) {
  const { player, club, league } = entry;
  return { ...player, alt: [...player.alt], leagueId: league.id, clubId: club.id,
           source: "base", transferListed: false };
}
function inMySquad(key) {
  return career.squad.some((p) => p.key === key);
}
function isTarget(key) {
  return career.mercato.targets.some((t) => t.key === key);
}
async function addTarget(entry) {
  if (inMySquad(entry.player.key)) { showToast("Il est déjà dans ton effectif"); return; }
  if (isTarget(entry.player.key)) { showToast("Déjà dans tes cibles 🎯"); return; }
  career.mercato.targets.push(snapshotOf(entry));
  await persist();
  showToast(`🎯 ${entry.player.name} ajouté à tes cibles`);
  render();
}
// Signature d'une recrue : GP débités, effectif, historique, fans,
// missions propriétaire/fans honorées si le poste correspond.
async function signPlayer(record, feeGP, fromClubName) {
  const m = career.mercato;
  m.gp -= feeGP;
  career.squad.push({ ...record, source: record.source === "collection" ? "collection" : "recrue",
    transferListed: false });
  m.targets = m.targets.filter((t) => t.key !== record.key);
  m.transfers.unshift({
    id: `tr-${Date.now()}`, season: career.season, window: currentWindow().phase,
    type: record.source === "collection" ? "collection" : "achat",
    playerName: record.name, fromClub: fromClubName, toClub: career.club.name,
    feeGP, date: new Date().toISOString(),
  });
  const seller = record.clubId ? findClub(record.leagueId, record.clubId) : null;
  if (seller && isStar(record, seller.club)) m.fans = Math.min(100, m.fans + 6);
  if (m.ownerTargetPos !== null && record.pos === m.ownerTargetPos) {
    m.confidenceDelta += 6; m.fans = Math.min(100, m.fans + 4); m.ownerTargetPos = null;
    showToast("👔 Le propriétaire est ravi : recrue au poste demandé !");
  }
  if (m.fanPromisePos !== null && record.pos === m.fanPromisePos) {
    m.fans = Math.min(100, m.fans + 8); m.fanPromisePos = null;
    showToast("📣 Promesse tenue : les fans exultent !");
  }
  await persist();
}
// Promesses non tenues quand la fenêtre se referme : pénalités, une fois.
async function expirePromises() {
  const m = career.mercato;
  if (currentWindow().open) return false;
  let changed = false;
  if (m.fanPromisePos !== null) {
    m.fans = Math.max(0, m.fans - 8); m.fanPromisePos = null; changed = true;
    showToast("📣 Les fans n'ont pas eu leur recrue promise…");
  }
  if (m.ownerTargetPos !== null) {
    m.confidenceDelta -= 8; m.ownerTargetPos = null; changed = true;
    showToast("👔 Le propriétaire n'a pas eu sa recrue. Il est furieux.");
  }
  if (changed) await persist();
  return changed;
}
// Génération des scénarios et offres reçues, une fois par fenêtre
// (plus un scénario hors fenêtre à partir de 5 matchs joués).
async function ensureWindowContent() {
  const m = career.mercato;
  const win = currentWindow();
  const wid = win.open ? currentWindowId() : `s${career.season}-hors`;
  if (m.generatedWindows.includes(wid)) return;
  if (!win.open && playedThisSeason() < 5) return;
  const mod = playersModule;
  const needs = mod ? analyzeSquad(career.squad, mod.POSITIONS) : [];
  const { club, league } = myClubInfo();
  m.events.push(...generateEvents({
    seed: `${career.id}-${wid}`, phase: win.phase, squad: career.squad,
    myClub: club, positions: mod ? mod.POSITIONS : [], staffNeeds: needs,
    count: win.open ? 2 : 1,
  }));
  if (win.open) {
    const allClubs = LEAGUES.flatMap((l) => l.clubs.map((c) => ({ club: c, league: l })));
    m.offers.push(...generateIncomingOffers({
      squad: career.squad, myClub: club, myLeague: league, allClubs,
      positions: mod ? mod.POSITIONS : [], seed: `${career.id}-${wid}`,
    }));
  }
  m.generatedWindows.push(wid);
  await persist();
}
function mercatoSummaryHtml() {
  if (!career) return "";
  ensureBudget();
  const win = currentWindow();
  return `<section class="card">
    <h2 style="margin-top:0">🔁 Mercato</h2>
    <p style="margin:0">Budget : ${gpHtml(career.mercato.gp)} ·
    Fans : <strong>${career.mercato.fans} %</strong></p>
    <div class="confidence"><div class="confidence-bar fans-bar" style="width:${career.mercato.fans}%"></div></div>
    <p class="club-meta" style="margin:8px 0 0">${win.open ? "🟢" : "🔒"} ${esc(win.label)} — ${esc(win.detail)}</p>
    <div class="match-actions">
      <a class="btn btn-ghost btn-small" href="#/mercato">Ouvrir le mercato</a>
      <a class="btn btn-ghost btn-small" href="#/mon-effectif">👥 Mon effectif (${career.squad.length})</a>
    </div>
  </section>`;
}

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
        <a class="btn btn-ghost" href="#/joueurs">👟 Joueurs (Europe)</a>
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
    ${mercatoSummaryHtml()}
    <a class="btn btn-primary" href="#/calendrier">▶️ Continuer</a>
    <a class="btn btn-ghost" href="#/mercato">🔁 Mercato</a>
    <a class="btn btn-ghost" href="#/missions">🎯 Missions de la direction</a>
    <a class="btn btn-ghost" href="#/entraineurs">🧠 Entraîneurs eFootball</a>
    <a class="btn btn-ghost" href="#/ligues">🏆 Ligues eFootball</a>
    <a class="btn btn-ghost" href="#/joueurs">👟 Joueurs (Europe)</a>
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
    ensureBudget();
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
  const squadBtn = PLAYER_LEAGUE_IDS.includes(league.id)
    ? `<button type="button" class="btn btn-ghost btn-small" data-squad="${league.id}:${club.id}">👟 Effectif</button>`
    : "";
  return `<div class="club-row static">
    ${dataCrestHtml(club, 48)}
    <span class="club-info"><strong>${esc(club.nom)}</strong>
    <small>${esc(clubSubLabel(league, club))}</small></span>
    <span class="stars" title="Force estimée">${starsLabel(club.force)}</span>
    <span class="club-actions">${action}${squadBtn}</span>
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
  app.querySelectorAll("[data-squad]").forEach((b) =>
    b.addEventListener("click", () => {
      const [leagueId, clubId] = b.dataset.squad.split(":");
      location.hash = `#/effectif?${leagueId}:${clubId}`;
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


/* ---------- Joueurs (étape 6, Europe) ---------- */
function playerAvatarHtml(player, club, leagueId, size) {
  const px = size || 52;
  const custom = customPortraits[player.key];
  if (custom) {
    return `<img class="player-avatar" src="${custom}" width="${px}" height="${px}" alt="Portrait de ${esc(player.name)}">`;
  }
  const atlas = portraitAtlases.get(leagueId);
  if (player.portrait !== null && player.portrait !== undefined && atlas && atlas.ready && atlas.url) {
    const col = player.portrait % atlas.cols;
    const row = Math.floor(player.portrait / atlas.cols);
    const style = `width:${px}px;height:${px}px;background-image:url(${atlas.url});background-size:${atlas.cols * px}px ${atlas.rows * px}px;background-position:${-col * px}px ${-row * px}px`;
    return `<div class="player-avatar player-portrait" style="${style}" role="img" aria-label="Portrait de ${esc(player.name)}"></div>`;
  }
  // Repli : avatar généré initiales + couleur du club.
  const style = `background:linear-gradient(150deg, ${club ? club.couleur : "#0066ff"}, #05070d 170%);width:${px}px;height:${px}px`;
  return `<div class="player-avatar" style="${style}" aria-hidden="true">${esc(initialsFromName(player.name))}</div>`;
}

function positionChipsHtml(mod, player) {
  const main = mod.POSITIONS[player.pos];
  const subs = player.alt.map((i) => mod.POSITIONS[i]).filter(Boolean);
  return `<span class="pos-chip pos-main" title="${esc(main.label)}">${esc(main.code)}</span>` +
    subs.map((s) => `<span class="pos-chip" title="Peut aussi jouer : ${esc(s.label)}">${esc(s.code)}</span>`).join("");
}

function playerMetaText(player) {
  const parts = [];
  if (player.shirt) parts.push(`n°${player.shirt}`);
  if (player.age) parts.push(`${player.age} ans`);
  if (player.nat) parts.push(player.nat);
  return parts.join(" · ");
}

function playerRowHtml(mod, entry) {
  const { player, club, league } = entry;
  return `<button type="button" class="player-row" data-player="${esc(player.key)}">
    ${playerAvatarHtml(player, club, league.id, 52)}
    <span class="club-info"><strong>${player.shirt ? `<span class="shirt-no">${player.shirt}</span> ` : ""}${esc(player.name)}</strong>
    <small>${esc(club.nom)} · ${esc(league.nom)}${playerMetaText(player) ? ` · ${esc(playerMetaText(player))}` : ""}</small></span>
    <span class="pos-chips">${positionChipsHtml(mod, player)}</span>
  </button>`;
}

function bindPlayerRows(mod, entries) {
  const byKey = new Map(entries.map((e) => [e.player.key, e]));
  app.querySelectorAll("[data-player]").forEach((b) =>
    b.addEventListener("click", () => {
      const entry = byKey.get(b.dataset.player);
      if (entry) playerSheet(mod, entry);
    }));
}

function playerSheet(mod, entry) {
  const { player, club, league } = entry;
  const main = mod.POSITIONS[player.pos];
  const subs = player.alt.map((i) => mod.POSITIONS[i]).filter(Boolean);
  const hasCustom = Boolean(customPortraits[player.key]);
  openSheet(player.name, `
    <div class="club-head">
      ${playerAvatarHtml(player, club, league.id, 96)}
      <div>
        <strong style="font-size:1.2rem">${player.shirt ? `n°${player.shirt} · ` : ""}${esc(player.name)}</strong>
        <div class="club-meta">${esc(club.nom)}${club.nomReel !== club.nom ? ` (${esc(club.nomReel)})` : ""}<br>
        ${esc(league.nom)} · ${esc(league.pays)} · saison 2026/27</div>
      </div>
      ${dataCrestHtml(club, 56)}
    </div>
    <section class="card" style="margin-top:14px">
      <p style="margin:0"><strong>Poste principal :</strong> ${esc(main.code)} — ${esc(main.label)}</p>
      <p style="margin:8px 0 0"><strong>Sous-postes possibles :</strong> ${
        subs.length ? subs.map((s) => `${esc(s.code)} (${esc(s.label)})`).join(" · ") : "aucun connu"}</p>
      <p style="margin:8px 0 0"><strong>Âge :</strong> ${player.age ? `${player.age} ans` : "non renseigné"}
      · <strong>Dossard :</strong> ${player.shirt ? `n°${player.shirt}` : "non renseigné"}
      · <strong>Nationalité :</strong> ${player.nat ? esc(player.nat) : "non renseignée"}</p>
    </section>
    <section class="card" style="margin-top:14px">
      <p style="margin:0">💰 Valeur estimée : ${gpHtml(playerValueGP(player, club, league))}
      · prix demandé par ${esc(club.nom)} : <strong>${esc(formatGP(askingPriceGP(player, club, league)))}</strong></p>
      <p class="club-meta" style="margin:6px 0 0">Budget mercato de ${esc(club.nom)} : ${esc(formatGP(clubBudgetGP(club, league)))} (estimation selon la force et la division du club).</p>
      ${career && !inMySquad(player.key) ? `<div class="match-actions">
        <button class="btn btn-ghost btn-small" id="p-target" type="button">${isTarget(player.key) ? "🎯 Dans tes cibles" : "🎯 Ajouter aux cibles mercato"}</button>
        <a class="btn btn-ghost btn-small" href="#/mercato">🔁 Aller au mercato</a>
      </div>` : ""}
    </section>
    <div class="match-actions" style="flex-direction:column;align-items:stretch">
      <button class="btn btn-primary" id="p-custom" type="button">📷 ${hasCustom ? "Changer le portrait" : "Mettre un portrait"}</button>
      ${hasCustom ? `<button class="btn btn-ghost" id="p-custom-remove" type="button">↩️ Retirer mon portrait (revenir à celui du jeu)</button>` : ""}
      <button class="btn btn-ghost" id="p-close" type="button">Fermer</button>
    </div>
    <p class="club-meta">Ton portrait reste sur ton téléphone, aucun envoi serveur.
    Il est inclus dans l'export de carrière.</p>`);
  document.getElementById("p-close").addEventListener("click", closeSheet);
  const targetBtn = document.getElementById("p-target");
  if (targetBtn) targetBtn.addEventListener("click", async () => {
    ensureBudget();
    await addTarget(entry);
    closeSheet();
  });
  document.getElementById("p-custom").addEventListener("click", () => pickCustomPortrait(mod, entry));
  const remove = document.getElementById("p-custom-remove");
  if (remove) remove.addEventListener("click", async () => {
    delete customPortraits[player.key];
    await deleteCustomPortrait(player.key);
    showToast("Portrait personnalisé retiré ↩️");
    playerSheet(mod, entry);
    render();
  });
}

function pickCustomPortrait(mod, entry) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*";
  input.addEventListener("change", async () => {
    const file = input.files[0];
    if (!file) return;
    try {
      const dataUrl = await processPortraitImage(file);
      customPortraits[entry.player.key] = dataUrl;
      const ok = await saveCustomPortrait(entry.player.key, dataUrl);
      showToast(ok ? `Portrait de ${entry.player.name} enregistré 📷` : "Portrait gardé pour cette session (stockage plein ?)");
      playerSheet(mod, entry);
      render();
    } catch (_) {
      showToast("Image illisible, essaie une autre photo");
    }
  });
  input.click();
}

// Recadrage carré centré + redimensionnement 256 px, compression WebP/JPEG.
async function processPortraitImage(file) {
  const bitmap = await createImageBitmap(file).catch(() => null);
  let source = bitmap;
  if (!source) {
    source = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = URL.createObjectURL(file);
    });
  }
  const w = source.width, h = source.height;
  const side = Math.min(w, h);
  const sx = Math.round((w - side) / 2);
  const sy = Math.round((h - side * 0.92) / 2); // léger biais vers le haut (visage)
  const canvas = document.createElement("canvas");
  canvas.width = 256; canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(source, sx, Math.max(0, sy), side, side, 0, 0, 256, 256);
  const webp = canvas.toDataURL("image/webp", 0.85);
  return webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", 0.85);
}

function playersLoadingHtml() {
  return `<h1>👟 Joueurs</h1>
    <section class="card empty">${playersLoadError
      ? "La base joueurs n'a pas pu se charger. Vérifie ta connexion et rouvre cet écran."
      : "⏳ Chargement de la base joueurs…"}</section>`;
}

function viewPlayers() {
  if (!playersModule) {
    app.innerHTML = playersLoadingHtml();
    ensurePlayers().then(() => { if (location.hash.startsWith("#/joueurs")) render(); });
    return;
  }
  const mod = playersModule;
  const europeLeagues = LEAGUES.filter((l) => PLAYER_LEAGUE_IDS.includes(l.id));
  const f = playersFilter;
  app.innerHTML = `
    <h1>👟 Joueurs</h1>
    <p class="lead">${mod.PLAYERS_TOTAL.toLocaleString("fr-FR")} joueurs des clubs européens du jeu,
    saison 2026/27 : poste principal, sous-postes possibles, âge et dossard.
    Appuie sur un joueur pour sa fiche et pour lui mettre ton propre portrait.
    <br><small>Effectifs : dataset EA FC 27 (snapshot sept. 2026) · dossards : PesLig (clubs allemands : Wikipédia) ·
    portraits : FUTBIN · jeu fan gratuit, non affilié à Konami ni à EA.</small></p>
    <div class="field">
      <label for="players-q">Rechercher un joueur</label>
      <input id="players-q" type="search" value="${esc(f.q)}" placeholder="Ex. Mbappé, Haaland, Bellingham…" autocomplete="off">
    </div>
    <div class="players-filters">
      <div class="field"><label for="players-pos">Poste</label>
        <select id="players-pos">
          <option value="">Tous les postes</option>
          ${mod.POSITIONS.map((p, i) => `<option value="${i}"${String(i) === f.pos ? " selected" : ""}>${esc(p.code)} — ${esc(p.label)}</option>`).join("")}
        </select></div>
      <div class="field"><label for="players-league">Ligue</label>
        <select id="players-league">
          <option value="">Toutes (Europe)</option>
          ${europeLeagues.map((l) => `<option value="${l.id}"${l.id === f.leagueId ? " selected" : ""}>${esc(l.nom)}${l.division === 2 ? " · D2" : ""}</option>`).join("")}
        </select></div>
      <div class="field"><label for="players-club">Club</label>
        <select id="players-club"><option value="">Tous les clubs</option></select></div>
    </div>
    <div id="players-results"></div>`;
  const resultsEl = document.getElementById("players-results");
  const clubSelect = document.getElementById("players-club");
  const fillClubs = () => {
    const league = europeLeagues.find((l) => l.id === f.leagueId);
    clubSelect.innerHTML = `<option value="">Tous les clubs</option>` +
      (league ? league.clubs.map((c) =>
        `<option value="${c.id}"${c.id === f.clubId ? " selected" : ""}>${esc(c.nom)}</option>`).join("") : "");
    clubSelect.disabled = !league;
  };
  const renderList = () => {
    const { total, entries } = mod.searchPlayers({
      query: f.q, position: f.pos === "" ? null : Number(f.pos),
      leagueId: f.leagueId || null, clubId: f.clubId || null, limit: 80,
    });
    resultsEl.innerHTML = entries.length
      ? `<p class="club-meta">${total.toLocaleString("fr-FR")} joueur${total > 1 ? "s" : ""}${
          total > entries.length ? ` · ${entries.length} affichés, précise ta recherche` : ""}</p>
         <section class="card club-list">${entries.map((e) => playerRowHtml(mod, e)).join("")}</section>`
      : `<section class="card empty">Aucun joueur trouvé avec ces filtres.</section>`;
    bindPlayerRows(mod, entries);
    // Portraits : charge les atlas des ligues présentes dans les résultats.
    for (const leagueId of new Set(entries.map((e) => e.league.id))) {
      ensurePortraitAtlas(leagueId, () => {
        if (location.hash.startsWith("#/joueurs")) renderList();
      });
    }
  };
  fillClubs();
  renderList();
  document.getElementById("players-q").addEventListener("input", (e) => {
    f.q = e.target.value;
    renderList();
  });
  document.getElementById("players-pos").addEventListener("change", (e) => {
    f.pos = e.target.value; renderList();
  });
  document.getElementById("players-league").addEventListener("change", (e) => {
    f.leagueId = e.target.value; f.clubId = ""; fillClubs(); renderList();
  });
  clubSelect.addEventListener("change", (e) => {
    f.clubId = e.target.value; renderList();
  });
}

function viewSquad(param) {
  const [leagueId, clubId] = String(param || "").split(":");
  const found = leagueId && clubId ? findClub(leagueId, clubId) : null;
  if (!found) { location.hash = "#/ligues"; return; }
  const { league, club } = found;
  if (!playersModule) {
    app.innerHTML = playersLoadingHtml();
    ensurePlayers().then(() => { if (location.hash.startsWith("#/effectif")) render(); });
    return;
  }
  const mod = playersModule;
  const squad = mod.squadOf(club.id);
  ensurePortraitAtlas(league.id, () => {
    if (location.hash.startsWith("#/effectif")) render();
  });
  const lines = ["Gardiens", "Défense", "Milieu", "Attaque"];
  app.innerHTML = `
    <button class="btn btn-ghost btn-small" id="squad-back" type="button">← ${esc(league.nom)}</button>
    <div class="club-head" style="margin-top:12px">
      ${dataCrestHtml(club, 64)}
      <div><h1 style="margin:0">${esc(club.nom)}</h1>
      <div class="club-meta">${esc(clubSubLabel(league, club))}<br>
      Effectif 2026/27 · ${squad.length} joueurs · poste, sous-postes, âge, dossard<br>
      Budget mercato estimé : ${esc(formatGP(clubBudgetGP(club, league)))}</div></div>
    </div>
    ${squad.length ? lines.map((line) => {
      const players = squad.filter((pl) => mod.POSITIONS[pl.pos].line === line);
      if (!players.length) return "";
      return `<h2 class="division-title">${line} <small>(${players.length})</small></h2>
        <section class="card club-list">${players.map((player) =>
          playerRowHtml(mod, { player, club, league })).join("")}</section>`;
    }).join("") : `<section class="card empty">Effectif pas encore disponible pour ce club.</section>`}
    <p class="lead"><small>Appuie sur un joueur pour sa fiche et pour lui mettre ton propre portrait 📷</small></p>`;
  document.getElementById("squad-back").addEventListener("click", () => {
    selectedLeagueId = league.id;
    location.hash = "#/ligues";
  });
  bindPlayerRows(mod, squad.map((player) => ({ player, club, league })));
}

/* ---------- Mercato (étape 7) : écran, négociation, effectif ---------- */
const mercatoFilter = { q: "", pos: "" };

function recordEntry(record) {
  // Retrouve club/ligue d'origine d'un snapshot (cible, effectif).
  const found = record.clubId ? findClub(record.leagueId, record.clubId) : null;
  if (found) return { player: record, club: found.club, league: found.league };
  const mine = myClubInfo();
  return { player: record, club: mine.club, league: mine.league };
}

function mercatoRowHtml(mod, record, actionsHtml) {
  const { club, league } = recordEntry(record);
  const value = record.source === "collection"
    ? Math.round(playerValueGP(record, myClubInfo().club, myClubInfo().league) * 0.2 / 1000) * 1000
    : playerValueGP(record, club, league);
  const asking = record.source === "collection" ? value : askingPriceGP(record, club, league);
  return `<div class="player-row static">
    ${playerAvatarHtml(record, club, record.leagueId, 52)}
    <span class="club-info"><strong>${record.shirt ? `<span class="shirt-no">${record.shirt}</span> ` : ""}${esc(record.name)}</strong>
    <small>${record.source === "collection" ? "🃏 Ta collection" : `${esc(club.nom)} · ${esc(league.nom)}`}${playerMetaText(record) ? ` · ${esc(playerMetaText(record))}` : ""}<br>
    Valeur ${esc(formatGP(value))} · demandé <strong>${esc(formatGP(asking))}</strong></small></span>
    <span class="pos-chips">${positionChipsHtml(mod, record)}</span>
    <span class="club-actions">${actionsHtml}</span>
  </div>`;
}

async function viewMercato() {
  if (!career) { location.hash = "#/accueil"; return; }
  ensureBudget();
  if (!playersModule) {
    app.innerHTML = `<h1>🔁 Mercato</h1><section class="card empty">${playersLoadError
      ? "La base joueurs n'a pas pu se charger. Vérifie ta connexion et rouvre cet écran."
      : "⏳ Chargement du mercato…"}</section>`;
    ensurePlayers().then(() => { if (location.hash.startsWith("#/mercato")) render(); });
    return;
  }
  const mod = playersModule;
  await ensureSquad();
  await expirePromises();
  await ensureWindowContent();
  if (location.hash && !location.hash.startsWith("#/mercato")) return;
  const m = career.mercato;
  const win = currentWindow();
  const { club: myClub, league: myLeague } = myClubInfo();
  const needs = analyzeSquad(career.squad, mod.POSITIONS);
  const dirPos = directionPriority(evaluateMissions(career));
  // Cibles suggérées par le staff : poste à renforcer, abordables.
  const suggested = [];
  for (const need of needs.slice(0, 2)) {
    const { entries } = mod.searchPlayers({ position: need.pos, limit: 400 });
    const affordable = entries
      .filter((e) => e.club.id !== myClub.id && !inMySquad(e.player.key) &&
        !m.unavailableKeys.includes(e.player.key) &&
        playerValueGP(e.player, e.club, e.league) <= m.gp)
      .sort((a, b) => playerValueGP(b.player, b.club, b.league) -
                      playerValueGP(a.player, a.club, a.league))
      .slice(0, 3);
    suggested.push(...affordable);
  }
  for (const leagueId of new Set([...career.squad, ...m.targets].map((p) => p.leagueId).filter(Boolean))) {
    ensurePortraitAtlas(leagueId, () => { if (location.hash.startsWith("#/mercato")) render(); });
  }
  const pendingEvents = m.events.filter((e) => e.status === "pending");
  const pendingOffers = m.offers.filter((o) => o.status === "pending");
  app.innerHTML = `
    <h1>🔁 Mercato</h1>
    <section class="card">
      <div class="club-head">
        ${crestHtml({ ...career.club, seed: career.club.clubId || career.club.name, logoId: career.club.clubId }, 56)}
        <div>
          <strong style="font-size:1.15rem">${esc(career.club.name)}</strong>
          <div class="club-meta">Budget : ${gpHtml(m.gp)}<br>
          Budget de référence du club : ${esc(formatGP(clubBudgetGP(myClub, myLeague)))} ·
          Effectif : ${career.squad.length} joueurs</div>
        </div>
      </div>
      <p style="margin:12px 0 0">${win.open ? "🟢" : "🔒"} <strong>${esc(win.label)}</strong><br>
      <span class="club-meta">${esc(win.detail)} Saison ${esc(seasonLabel(career))} ·
      ${playedThisSeason()}/${20} matchs joués cette saison.</span></p>
      <p style="margin:10px 0 0">📣 Humeur des fans : <strong>${m.fans} %</strong></p>
      <div class="confidence"><div class="confidence-bar fans-bar" style="width:${m.fans}%"></div></div>
      ${m.ownerTargetPos !== null ? `<p class="club-meta" style="margin:8px 0 0">👔 Mission du propriétaire : recruter un ${esc(mod.POSITIONS[m.ownerTargetPos].label.toLowerCase())} avant la fin de la fenêtre.</p>` : ""}
      ${m.fanPromisePos !== null ? `<p class="club-meta" style="margin:8px 0 0">📣 Promesse aux fans : recruter un ${esc(mod.POSITIONS[m.fanPromisePos].label.toLowerCase())} avant la fin de la fenêtre.</p>` : ""}
      ${win.phase === "fin" ? `<div class="match-actions">
        <button class="btn btn-primary btn-small" id="close-season" type="button">🏁 Clôturer la saison et passer à la suivante</button></div>` : ""}
    </section>

    ${pendingEvents.length ? `<h2>🎭 Scénarios : propriétaire, fans, rumeurs</h2>
    ${pendingEvents.map((ev) => `<section class="card event-card">
      <strong>${esc(ev.title)}</strong>
      <p class="lead" style="margin:8px 0">${esc(ev.text)}</p>
      <div class="match-actions" style="flex-direction:column;align-items:stretch">
        ${ev.choices.map((c) => `<button class="btn btn-ghost btn-small" type="button"
          data-event="${esc(ev.id)}" data-choice="${esc(c.id)}">${esc(c.label)}</button>`).join("")}
      </div>
    </section>`).join("")}` : ""}

    ${pendingOffers.length ? `<h2>📨 Offres reçues pour tes joueurs</h2>
    <section class="card club-list">
      ${pendingOffers.map((o) => {
        const player = career.squad.find((p) => p.key === o.playerKey);
        return `<div class="player-row static">
          ${player ? playerAvatarHtml(player, myClub, player.leagueId, 52) : ""}
          <span class="club-info"><strong>${esc(o.playerName)}</strong>
          <small>${esc(o.buyerClubName)} propose ${gpHtml(o.feeGP)}${m.protectedPlayerKey === o.playerKey ? "<br>👔 Vente interdite par le propriétaire" : ""}</small></span>
          <span class="club-actions">
            <button class="btn btn-primary btn-small" type="button" data-offer-accept="${esc(o.id)}">Vendre</button>
            <button class="btn btn-ghost btn-small" type="button" data-offer-refuse="${esc(o.id)}">Refuser</button>
          </span>
        </div>`;
      }).join("")}
    </section>` : ""}

    <h2>🧑‍🏫 Le staff technique te parle</h2>
    <section class="card">
      ${dirPos !== null ? `<p style="margin:0 0 8px">🎯 <strong>Priorité de la direction</strong> (missions en retard) :
        recruter un ${esc(mod.POSITIONS[dirPos].label.toLowerCase())} (${esc(mod.POSITIONS[dirPos].code)}).</p>` : ""}
      ${needs.length ? needs.map((n) => `<p style="margin:0 0 8px">${"⭐".repeat(n.urgency)}
        <strong>${esc(mod.POSITIONS[n.pos].code)} — ${esc(mod.POSITIONS[n.pos].label)}</strong><br>
        <span class="club-meta">${esc(n.reason)}</span></p>`).join("")
        : `<p style="margin:0">Le staff est satisfait : aucun trou évident dans l'effectif.</p>`}
      ${suggested.length ? `<p class="club-meta" style="margin:10px 0 4px">Cibles suggérées par le staff (abordables avec ton budget) :</p>` : ""}
    </section>
    ${suggested.length ? `<section class="card club-list">
      ${suggested.map((e) => mercatoRowHtml(mod, snapshotOf(e), `
        <button class="btn btn-ghost btn-small" type="button" data-target="${esc(e.player.key)}">${isTarget(e.player.key) ? "🎯 Cible ✓" : "🎯 Cibler"}</button>
        ${win.open ? `<button class="btn btn-primary btn-small" type="button" data-negotiate="${esc(e.player.key)}">Négocier</button>` : ""}`)).join("")}
    </section>` : ""}

    <h2>🎯 Mes cibles (${m.targets.length})</h2>
    ${m.targets.length ? `<section class="card club-list">
      ${m.targets.map((t) => mercatoRowHtml(mod, t, `
        ${win.open ? (t.source === "collection"
          ? `<button class="btn btn-primary btn-small" type="button" data-sign-collection="${esc(t.key)}">Signer</button>`
          : `<button class="btn btn-primary btn-small" type="button" data-negotiate="${esc(t.key)}">Négocier</button>`)
          : `<span class="club-meta">🔒 fenêtre fermée</span>`}
        <button class="btn btn-ghost btn-small" type="button" data-untarget="${esc(t.key)}">Retirer</button>`)).join("")}
    </section>` : `<section class="card empty">Aucune cible préparée. Cherche un joueur ci-dessous${win.open ? "" : " — même fenêtre fermée, tu peux préparer tes cibles"}.</section>`}

    <h2>🃏 Puiser dans ta collection</h2>
    <section class="card">
      <p class="lead" style="margin:0 0 10px">Ajoute un joueur de tes cartes eFootball : tu le possèdes déjà,
      sa signature ne coûte que 20 % de sa valeur en GP pendant une fenêtre ouverte.</p>
      <button class="btn btn-ghost" id="add-collection" type="button">➕ Ajouter un joueur de ma collection</button>
    </section>

    <h2>🔎 Marché des transferts</h2>
    <div class="field">
      <label for="mercato-q">Rechercher un joueur à recruter</label>
      <input id="mercato-q" type="search" value="${esc(mercatoFilter.q)}" placeholder="Ex. Mbappé, Haaland…" autocomplete="off">
    </div>
    <div class="field"><label for="mercato-pos">Poste</label>
      <select id="mercato-pos">
        <option value="">Tous les postes</option>
        ${mod.POSITIONS.map((p, i) => `<option value="${i}"${String(i) === mercatoFilter.pos ? " selected" : ""}>${esc(p.code)} — ${esc(p.label)}</option>`).join("")}
      </select></div>
    <div id="mercato-results"></div>

    <h2>🧾 Historique des transferts</h2>
    ${m.transfers.length ? `<section class="card club-list">
      ${m.transfers.map((t) => `<div class="player-row static">
        <span class="club-info"><strong>${t.type === "vente" ? "↗️" : "↙️"} ${esc(t.playerName)}</strong>
        <small>${esc(t.fromClub)} → ${esc(t.toClub)} · saison ${esc(seasonLabel({ ...career, season: t.season }))} · fenêtre ${t.window === "mi" ? "mi-saison" : "fin de saison"}</small></span>
        <span class="gp">${esc(formatGP(t.feeGP))}</span>
      </div>`).join("")}
    </section>` : `<section class="card empty">Aucun transfert pour l'instant. Le premier s'écrira pendant une fenêtre ouverte.</section>`}
    <p class="lead"><small>Prix et budgets : estimations maison en GP selon la force du club, la division,
    l'âge, le poste et le dossard du joueur. Aucune note de jeu utilisée.</small></p>`;

  // Recherche marché
  const resultsEl = document.getElementById("mercato-results");
  const renderMarket = () => {
    const { total, entries } = mod.searchPlayers({
      query: mercatoFilter.q,
      position: mercatoFilter.pos === "" ? null : Number(mercatoFilter.pos),
      limit: 60,
    });
    const visible = entries.filter((e) => e.club.id !== myClub.id && !inMySquad(e.player.key));
    resultsEl.innerHTML = visible.length
      ? `<p class="club-meta">${total.toLocaleString("fr-FR")} joueurs sur le marché · ${visible.length} affichés</p>
         <section class="card club-list">${visible.map((e) => mercatoRowHtml(mod, snapshotOf(e), `
           <button class="btn btn-ghost btn-small" type="button" data-target="${esc(e.player.key)}">${isTarget(e.player.key) ? "🎯 Cible ✓" : "🎯 Cibler"}</button>
           ${win.open ? `<button class="btn btn-primary btn-small" type="button" data-negotiate="${esc(e.player.key)}">Négocier</button>` : ""}`)).join("")}</section>`
      : `<section class="card empty">Aucun joueur trouvé. Essaie un nom ou un poste.</section>`;
    bindMercatoActions(mod, visible.map((e) => snapshotOf(e)));
  };
  renderMarket();
  document.getElementById("mercato-q").addEventListener("input", (e) => {
    mercatoFilter.q = e.target.value; renderMarket();
  });
  document.getElementById("mercato-pos").addEventListener("change", (e) => {
    mercatoFilter.pos = e.target.value; renderMarket();
  });
  bindMercatoActions(mod, [...m.targets, ...suggested.map((e) => snapshotOf(e))]);
  document.getElementById("add-collection").addEventListener("click", () => collectionFormSheet(mod));

  app.querySelectorAll("[data-event]").forEach((b) =>
    b.addEventListener("click", async () => {
      const ev = m.events.find((e) => e.id === b.dataset.event);
      if (!ev || ev.status !== "pending") return;
      const summary = applyEventChoice(m, ev, b.dataset.choice);
      await persist();
      showToast(summary || "Décision enregistrée");
      render();
    }));
  app.querySelectorAll("[data-offer-accept]").forEach((b) =>
    b.addEventListener("click", async () => {
      const offer = m.offers.find((o) => o.id === b.dataset.offerAccept);
      if (!offer || offer.status !== "pending") return;
      if (m.protectedPlayerKey === offer.playerKey) {
        showToast("👔 Le propriétaire interdit cette vente !");
        return;
      }
      const player = career.squad.find((p) => p.key === offer.playerKey);
      if (!player) { offer.status = "refused"; await persist(); render(); return; }
      const wasStar = isStar(player, myClub);
      m.gp += offer.feeGP;
      career.squad = career.squad.filter((p) => p.key !== player.key);
      m.unavailableKeys.push(player.key);
      m.transfers.unshift({
        id: `tr-${Date.now()}`, season: career.season, window: win.phase,
        type: "vente", playerName: player.name, fromClub: career.club.name,
        toClub: offer.buyerClubName, feeGP: offer.feeGP, date: new Date().toISOString(),
      });
      offer.status = "accepted";
      m.offers = m.offers.filter((o) => o.playerKey !== player.key || o === offer);
      m.fans = Math.max(0, m.fans - (wasStar ? 8 : 2));
      await persist();
      showToast(wasStar
        ? `💸 ${player.name} vendu ${formatGP(offer.feeGP)}… les fans sont furieux 📣`
        : `💸 ${player.name} vendu ${formatGP(offer.feeGP)}`);
      render();
    }));
  app.querySelectorAll("[data-offer-refuse]").forEach((b) =>
    b.addEventListener("click", async () => {
      const offer = m.offers.find((o) => o.id === b.dataset.offerRefuse);
      if (!offer) return;
      offer.status = "refused";
      m.fans = Math.min(100, m.fans + 2);
      await persist();
      showToast("Offre refusée. Les fans approuvent 📣");
      render();
    }));
  const closeBtn = document.getElementById("close-season");
  if (closeBtn) closeBtn.addEventListener("click", () => confirmSheet(
    "Clôturer la saison ?",
    `La saison ${seasonLabel(career)} se termine : nouvelle enveloppe GP de la direction, missions renouvelées, joueurs +1 an, fenêtre de fin de saison fermée. Tes matchs et résultats restent dans l'historique.`,
    async () => {
      const confidence = evaluateMissions(career).confidence;
      const envelope = seasonEnvelopeGP(myClub, myLeague, confidence);
      m.gp += envelope;
      career.season += 1;
      m.seasonStartPlayed = playedTotal();
      career.squad.forEach((p) => { if (p.age) p.age += 1; p.transferListed = false; });
      m.negotiations = {};
      m.offers = m.offers.filter((o) => o.status !== "pending");
      m.events = m.events.filter((e) => e.status !== "pending");
      m.unavailableKeys = [];
      m.protectedPlayerKey = null;
      m.fans = Math.round(m.fans + (55 - m.fans) * 0.3);
      renewMissions(career);
      await persist();
      closeSheet();
      showToast(`🏁 Nouvelle saison ! Enveloppe reçue : ${formatGP(envelope)}`);
      render();
    }
  ));
}

function bindMercatoActions(mod, records) {
  const byKey = new Map(records.map((r) => [r.key, r]));
  app.querySelectorAll("[data-target]").forEach((b) => {
    if (b.dataset.bound) return;
    b.dataset.bound = "1";
    b.addEventListener("click", async () => {
      const record = byKey.get(b.dataset.target);
      if (!record) return;
      await addTarget(recordEntry(record));
    });
  });
  app.querySelectorAll("[data-untarget]").forEach((b) =>
    b.addEventListener("click", async () => {
      career.mercato.targets = career.mercato.targets.filter((t) => t.key !== b.dataset.untarget);
      await persist(); render();
    }));
  app.querySelectorAll("[data-negotiate]").forEach((b) => {
    if (b.dataset.bound) return;
    b.dataset.bound = "1";
    b.addEventListener("click", () => {
      const record = byKey.get(b.dataset.negotiate);
      if (record) negotiationSheet(mod, record);
    });
  });
  app.querySelectorAll("[data-sign-collection]").forEach((b) =>
    b.addEventListener("click", async () => {
      const record = career.mercato.targets.find((t) => t.key === b.dataset.signCollection);
      if (!record) return;
      const fee = Math.round(playerValueGP(record, myClubInfo().club, myClubInfo().league) * 0.2 / 1000) * 1000;
      if (career.mercato.gp < fee) {
        showToast(`Pas assez de GP : il faut ${formatGP(fee)} de frais de signature`);
        return;
      }
      await signPlayer(record, fee, "Ta collection 🃏");
      showToast(`🃏 ${record.name} rejoint ton effectif depuis ta collection !`);
      render();
    }));
}

function negotiationSheet(mod, record) {
  const { club: sellerClub, league: sellerLeague } = recordEntry(record);
  const { club: myClub, league: myLeague } = myClubInfo();
  const m = career.mercato;
  const win = currentWindow();
  const wid = currentWindowId();
  const nego = m.negotiations[record.key] || { attempts: 0, blockedWindow: null, windowId: wid };
  if (nego.windowId !== wid) { nego.attempts = 0; nego.windowId = wid; }
  m.negotiations[record.key] = nego;
  const asking = askingPriceGP(record, sellerClub, sellerLeague);
  const value = playerValueGP(record, sellerClub, sellerLeague);
  let message = "";
  const draw = () => {
    const blocked = nego.blockedWindow === wid;
    openSheet(`Négocier : ${record.name}`, `
      <div class="club-head">
        ${playerAvatarHtml(record, sellerClub, record.leagueId, 72)}
        <div><strong style="font-size:1.15rem">${esc(record.name)}</strong>
        <div class="club-meta">${esc(sellerClub.nom)} · ${esc(sellerLeague.nom)}${playerMetaText(record) ? `<br>${esc(playerMetaText(record))}` : ""}<br>
        ${positionChipsHtml(mod, record)}</div></div>
        ${dataCrestHtml(sellerClub, 52)}
      </div>
      <section class="card" style="margin-top:14px">
        <p style="margin:0">Valeur estimée : ${gpHtml(value)}<br>
        ${esc(sellerClub.nom)} demande : <strong>${esc(formatGP(asking))}</strong>${isStar(record, sellerClub) ? " ⭐ (star du club : ça va être dur)" : ""}<br>
        Ton budget : ${gpHtml(m.gp)} · Allers-retours restants : ${Math.max(0, MAX_NEGOTIATION_ROUNDS - nego.attempts)}</p>
        ${message ? `<p class="nego-message">${esc(message)}</p>` : ""}
      </section>
      ${blocked ? `<p class="lead">🚪 ${esc(sellerClub.nom)} ne négocie plus pour ce joueur pendant cette fenêtre.</p>
        <button class="btn btn-ghost" id="n-close" type="button">Fermer</button>`
      : `<div class="field">
          <label for="n-offer">Ton offre en GP</label>
          <input id="n-offer" type="number" inputmode="numeric" min="0" step="1000"
            value="${Math.min(m.gp, Math.round(asking * 0.85 / 1000) * 1000)}">
          <div class="chips">
            ${[0.7, 0.85, 1].map((f) => `<button type="button" class="chip" data-offer-frac="${f}">${Math.round(f * 100)} % du prix demandé</button>`).join("")}
          </div>
        </div>
        <button class="btn btn-primary" id="n-send" type="button">📨 Envoyer l'offre</button>
        <button class="btn btn-ghost" id="n-close" type="button">Plus tard</button>`}`);
    document.getElementById("n-close").addEventListener("click", closeSheet);
    sheetBody.querySelectorAll("[data-offer-frac]").forEach((b) =>
      b.addEventListener("click", () => {
        document.getElementById("n-offer").value =
          Math.min(m.gp, Math.round(asking * Number(b.dataset.offerFrac) / 1000) * 1000);
      }));
    const send = document.getElementById("n-send");
    if (send) send.addEventListener("click", async () => {
      const offer = Math.round(Number(document.getElementById("n-offer").value) || 0);
      if (offer <= 0) { showToast("Entre une offre en GP"); return; }
      if (offer > m.gp) { showToast(`Pas assez de GP : ton budget est de ${formatGP(m.gp)}`); return; }
      const verdict = evaluateOffer({
        offerGP: offer, player: record, sellerClub, sellerLeague,
        buyerClub: myClub, buyerLeague: myLeague,
        attempts: nego.attempts, phase: win.phase,
      });
      nego.attempts += 1;
      if (verdict.outcome === "accepte") {
        await signPlayer(record, offer, sellerClub.nom);
        closeSheet();
        showToast(`✅ ${record.name} signe chez toi pour ${formatGP(offer)} !`);
        render();
        return;
      }
      if (verdict.outcome === "rupture" || verdict.outcome === "joueur-refuse") {
        nego.blockedWindow = wid;
      }
      message = verdict.message;
      await persist();
      draw();
      if (verdict.outcome === "contre" && verdict.counterGP <= m.gp) {
        const acceptBtn = document.createElement("button");
        acceptBtn.className = "btn btn-primary";
        acceptBtn.type = "button";
        acceptBtn.textContent = `✅ Accepter leur contre-proposition : ${formatGP(verdict.counterGP)}`;
        acceptBtn.addEventListener("click", async () => {
          await signPlayer(record, verdict.counterGP, sellerClub.nom);
          closeSheet();
          showToast(`✅ ${record.name} signe chez toi pour ${formatGP(verdict.counterGP)} !`);
          render();
        });
        sheetBody.insertBefore(acceptBtn, document.getElementById("n-close"));
      }
    });
  };
  draw();
}

function collectionFormSheet(mod) {
  openSheet("🃏 Ajouter un joueur de ma collection", `
    <form id="collection-form">
      <div class="field"><label for="c-name">Nom du joueur (ta carte)</label>
        <input id="c-name" type="text" placeholder="Ex. ma pépite inutilisée" required></div>
      <div class="field"><label for="c-pos">Poste principal</label>
        <select id="c-pos">${mod.POSITIONS.map((p, i) =>
          `<option value="${i}">${esc(p.code)} — ${esc(p.label)}</option>`).join("")}</select></div>
      <div class="field"><label for="c-alt">Sous-poste possible (optionnel)</label>
        <select id="c-alt"><option value="">Aucun</option>
          ${mod.POSITIONS.map((p, i) =>
            `<option value="${i}">${esc(p.code)} — ${esc(p.label)}</option>`).join("")}</select></div>
      <div class="field"><label for="c-age">Âge (optionnel)</label>
        <input id="c-age" type="number" inputmode="numeric" min="15" max="45" placeholder="Ex. 21"></div>
      <div class="field"><label for="c-shirt">Dossard souhaité (optionnel)</label>
        <input id="c-shirt" type="number" inputmode="numeric" min="1" max="99" placeholder="Ex. 10"></div>
      <div class="field"><label for="c-nat">Nationalité (optionnel)</label>
        <input id="c-nat" type="text" placeholder="Ex. Haïti"></div>
      <button class="btn btn-primary" type="submit">🎯 Ajouter à mes cibles</button>
      <button class="btn btn-ghost" type="button" id="c-cancel">Annuler</button>
      <p class="club-meta">Tu pourras lui mettre ton propre portrait depuis sa fiche,
      et le signer pendant une fenêtre ouverte pour 20 % de sa valeur en GP.</p>
    </form>`);
  document.getElementById("c-cancel").addEventListener("click", closeSheet);
  document.getElementById("collection-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = document.getElementById("c-name").value.trim();
    if (!name) return;
    const alt = document.getElementById("c-alt").value;
    const record = {
      key: `collection|${name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")}`,
      name,
      pos: Number(document.getElementById("c-pos").value),
      alt: alt === "" ? [] : [Number(alt)],
      age: Number(document.getElementById("c-age").value) || null,
      shirt: Number(document.getElementById("c-shirt").value) || null,
      nat: document.getElementById("c-nat").value.trim(),
      portrait: null, leagueId: null, clubId: null,
      source: "collection", transferListed: false,
    };
    if (inMySquad(record.key) || isTarget(record.key)) {
      showToast("Ce joueur est déjà dans ton effectif ou tes cibles");
      return;
    }
    career.mercato.targets.push(record);
    await persist();
    closeSheet();
    showToast(`🃏 ${name} ajouté à tes cibles depuis ta collection`);
    render();
  });
}

async function viewMySquad() {
  if (!career) { location.hash = "#/accueil"; return; }
  ensureBudget();
  if (!playersModule) {
    app.innerHTML = `<h1>👥 Mon effectif</h1><section class="card empty">⏳ Chargement…</section>`;
    ensurePlayers().then(() => { if (location.hash.startsWith("#/mon-effectif")) render(); });
    return;
  }
  const mod = playersModule;
  await ensureSquad();
  if (location.hash && !location.hash.startsWith("#/mon-effectif")) return;
  const { club: myClub, league: myLeague } = myClubInfo();
  const win = currentWindow();
  const lines = ["Gardiens", "Défense", "Milieu", "Attaque"];
  for (const leagueId of new Set(career.squad.map((p) => p.leagueId).filter(Boolean))) {
    ensurePortraitAtlas(leagueId, () => { if (location.hash.startsWith("#/mon-effectif")) render(); });
  }
  app.innerHTML = `
    <h1>👥 Mon effectif</h1>
    <p class="lead">${esc(career.club.name)} · ${career.squad.length} joueurs ·
    Budget mercato : ${gpHtml(career.mercato.gp)}<br>
    ${win.open ? "🟢 " + esc(win.label) : "🔒 " + esc(win.label) + " — " + esc(win.detail)}</p>
    ${career.squad.length ? lines.map((line) => {
      const players = career.squad.filter((pl) => mod.POSITIONS[pl.pos].line === line);
      if (!players.length) return "";
      return `<h2 class="division-title">${line} <small>(${players.length})</small></h2>
        <section class="card club-list">${players.map((player) => `
          <div class="player-row static">
            ${playerAvatarHtml(player, myClub, player.leagueId, 52)}
            <span class="club-info"><strong>${player.shirt ? `<span class="shirt-no">${player.shirt}</span> ` : ""}${esc(player.name)}${player.transferListed ? " 🏷️" : ""}</strong>
            <small>${player.source === "collection" ? "🃏 Ta collection" : player.source === "recrue" ? "↙️ Recrue" : esc(myClub.nom)}${playerMetaText(player) ? ` · ${esc(playerMetaText(player))}` : ""}<br>
            Valeur ${esc(formatGP(playerValueGP(player, myClub, myLeague)))}</small></span>
            <span class="pos-chips">${positionChipsHtml(mod, player)}</span>
            <span class="club-actions">
              <button class="btn btn-ghost btn-small" type="button" data-myplayer="${esc(player.key)}">Fiche</button>
              <button class="btn btn-ghost btn-small" type="button" data-list="${esc(player.key)}">${player.transferListed ? "Retirer de la liste" : "🏷️ À vendre"}</button>
            </span>
          </div>`).join("")}</section>`;
    }).join("") : `<section class="card empty">Effectif vide pour l'instant.<br>
      ${myClub.id ? "" : "Ton club n'est pas dans la base joueurs européenne : "}
      Recrute au mercato ou puise dans ta collection 🃏</section>`}
    <a class="btn btn-primary" href="#/mercato">🔁 Aller au mercato</a>`;
  app.querySelectorAll("[data-myplayer]").forEach((b) =>
    b.addEventListener("click", () => {
      const player = career.squad.find((p) => p.key === b.dataset.myplayer);
      if (player) playerSheet(mod, { player, club: myClub, league: myLeague });
    }));
  app.querySelectorAll("[data-list]").forEach((b) =>
    b.addEventListener("click", async () => {
      const player = career.squad.find((p) => p.key === b.dataset.list);
      if (!player) return;
      player.transferListed = !player.transferListed;
      await persist();
      showToast(player.transferListed
        ? `🏷️ ${player.name} est sur la liste des transferts`
        : `${player.name} retiré de la liste des transferts`);
      render();
    }));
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
      const text = await file.text();
      const imported = parseImportedCareer(text);
      const importedPortraits = parseImportedPortraits(text);
      const apply = async () => {
        career = imported;
        if (Object.keys(importedPortraits).length) {
          customPortraits = await replaceCustomPortraits(importedPortraits);
        }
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
    <p class="lead" style="text-align:center">iFutiball — Master League · Étape 7</p>`;
  const exp = document.getElementById("s-export");
  if (exp) exp.addEventListener("click", () => {
    const blob = new Blob([exportCareerJson(career, customPortraits)], { type: "application/json" });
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
  joueurs: viewPlayers,
  mercato: viewMercato,
  "mon-effectif": viewMySquad,
  effectif: viewSquad,
  entraineurs: viewCoaches,
  missions: viewMissions,
  stats: viewStats,
  reglages: viewSettings,
};

function render() {
  const [name, param] = (location.hash.replace("#/", "") || "accueil").split("?");
  (routes[name] || viewHome)(param);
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
  if (career && ensureBudget()) await persist();
  customPortraits = await loadCustomPortraits().catch(() => ({}));
  if (career) {
    const time = new Date(career.updatedAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
    saveIndicator.textContent = `Sauvegardé ✓ ${time}`;
  }
  render();
  initAtlasesWhenIdle();
})();

// Enregistrement + mise à jour du service worker : script inline dans
// index.html (v7), pour débloquer aussi les clients prisonniers d'un
// ancien SW qui sert encore un vieux js/app.js depuis son cache.
