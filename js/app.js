// iFutiball — interface : accueil, création de carrière, ligues eFootball,
// mon calendrier, saisie des résultats, statistiques, réglages.
import {
  CLUB_COLORS, CLUB_SUGGESTIONS, DIFFICULTIES,
  createCareer, createMatch, computeStats, matchOutcome,
  nextMatch, seasonLabel, sortMatches, initialsFromName,
  evaluateMissions, missionLabel, renewMissions, SCENARIOS, TROPHY_TARGETS, findScenario,
} from "./model.js";
import { PATHS, COACHES, findPath, findCoach, coachesByPath, searchCoaches, playstyleLabel } from "./data-coaches.js";
import { loadCareer, saveCareer, deleteCareer, exportCareerJson, parseImportedCareer,
  loadCustomPortraits, saveCustomPortrait, deleteCustomPortrait,
  replaceCustomPortraits, parseImportedPortraits } from "./store.js";
import { LEAGUES, findLeague, findClub, searchClubs, starsLabel, totalClubs, leaguesByDivision } from "./data-leagues.js";
import { formatEUR, clubBudgetEUR, startingBudgetEUR, seasonEnvelopeEUR,
  playerValueEUR, askingPriceEUR, isStar, windowState, windowId,
  evaluateOffer, analyzeSquad, directionPriority, generateIncomingOffers,
  generateEvents, applyEventChoice, MAX_NEGOTIATION_ROUNDS } from "./mercato.js";
import { createWorld, advanceWorldDay, adjustWorldUserResult,
  prepareSeasonReview, applySeasonReview, standings, clubLeagueId,
  userLeaguePosition, NATIONAL_TEAMS, LEAGUE_PAIRS,
  ensureInternationalWorld, teamMorale, nextInternationalEvent,
  internationalClashForMatch, monthOfRound, nextCeremonyRound,
  ROUNDS_PER_MONTH } from "./world.js";
import { ensureMonthlyAwardsData } from "./monthly.js";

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
let COMP_LOGO_INDEX = {}, COMP_LOGO_COLS = 0, COMP_LOGO_ROWS = 0;
let compLogoAtlasUrl = null;
let compLogosReady = false;
let COMP_LOGO_COVERAGE = null;
let CLUB_HONOURS = {};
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
async function initCompetitionLogos() {
  try {
    const mod = await import("./data-competition-logos-v2.js");
    COMP_LOGO_INDEX = mod.COMP_LOGO_INDEX || {};
    COMP_LOGO_COLS = mod.COMP_LOGO_COLS || 0;
    COMP_LOGO_ROWS = mod.COMP_LOGO_ROWS || 0;
    COMP_LOGO_COVERAGE = mod.COMP_LOGO_COVERAGE || null;
    compLogoAtlasUrl = await base64BlobUrl(mod.COMP_LOGO_ATLAS);
    loadAtlasImage(compLogoAtlasUrl, () => { compLogosReady = true; try { render(); } catch { /* boot pas fini */ } });
  } catch { compLogosReady = false; }
}
async function initHonours() {
  try {
    const mod = await import("./data-honours.js");
    CLUB_HONOURS = mod.CLUB_HONOURS || {};
    try { render(); } catch { /* boot pas fini */ }
  } catch { CLUB_HONOURS = {}; }
}
function initAtlasesWhenIdle() {
  const start = () => { initLogos(); initCoachPortraits(); initCompetitionLogos(); initHonours(); };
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
  if (existing) {
    // Étape 9 : ne pas perdre le callback d'un second écran pendant
    // le chargement (les portraits n'apparaissaient qu'au re-rendu suivant).
    if (existing.ready) { if (onReady) onReady(); }
    else if (onReady) existing.waiters.push(onReady);
    return;
  }
  const entry = { url: null, cols: 0, rows: 0, ready: false, waiters: onReady ? [onReady] : [] };
  portraitAtlases.set(leagueId, entry);
  import(`./data-portraits-${leagueId}.js`).then(async (mod) => {
    entry.url = await base64BlobUrl(mod.ATLAS);
    entry.cols = mod.COLS;
    entry.rows = mod.ROWS;
    const img = new Image();
    img.onload = () => { entry.ready = true; entry.waiters.splice(0).forEach((fn) => fn()); };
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

// Vrai logo de compétition (ligues, coupes, Europe, internationales),
// atlas chargé paresseusement. Repli : badge généré avec les initiales
// si le logo manque ou si l'atlas n'est pas encore prêt.
function compLogoHtml(logoId, name, size) {
  const px = size || 48;
  const index = logoId ? COMP_LOGO_INDEX[logoId] : undefined;
  if (index !== undefined && compLogosReady && compLogoAtlasUrl) {
    const col = index % COMP_LOGO_COLS;
    const row = Math.floor(index / COMP_LOGO_COLS);
    const style = `width:${px}px;height:${px}px;background-image:url(${compLogoAtlasUrl});background-size:${COMP_LOGO_COLS * px}px ${COMP_LOGO_ROWS * px}px;background-position:${-col * px}px ${-row * px}px`;
    return `<div class="crest crest-logo comp-logo" style="${style}" role="img" aria-label="Logo ${esc(name)}"></div>`;
  }
  const initials = String(name || "?").split(/\s+/)
    .filter((w) => /^[A-Za-zÀ-ÿ]/.test(w)).slice(0, 2)
    .map((w) => w[0].toUpperCase()).join("") || "?";
  return `<div class="crest comp-logo comp-logo-fallback" style="width:${px}px;height:${px}px" aria-hidden="true"><span>${esc(initials)}</span></div>`;
}
function compTitleHtml(logoId, name, size) {
  return `<span class="comp-title">${compLogoHtml(logoId, name, size || 44)}<strong>${esc(name)}</strong></span>`;
}

// Vrai palmarès des grands clubs européens (data-honours.js, chiffres
// vérifiés) + trophées gagnés pendant la carrière simulée, qui
// s'ajoutent au fil des saisons. Affiché avec les logos des
// compétitions : ex. Real Madrid [logo LDC] ×15 [logo Liga] ×36.
function careerHonoursForClub(clubId) {
  const counts = { league: 0, cup: 0, ldc: 0, europa: 0, conference: 0 };
  if (!career || !career.world || !clubId) return counts;
  const world = career.world;
  const addSeason = (champions, cupWinners, europeWinners) => {
    if (champions && Object.values(champions).includes(clubId)) counts.league++;
    for (const w of cupWinners || []) if (w.winner === clubId) counts.cup++;
    for (const w of europeWinners || []) {
      if (w.winner === clubId && counts[w.id] !== undefined) counts[w.id]++;
    }
  };
  for (const h of world.history || []) {
    addSeason(h.champions, h.cupWinners, h.europeWinners);
  }
  // Saison en cours : coupes/Europe déjà terminées, championnat si le
  // monde a fini sa saison (bilan ouvert).
  const cups = (world.competitions || []).filter((c) => c.type === "coupe" && c.winner)
    .map((c) => ({ id: c.id, winner: c.winner }));
  const europe = (world.competitions || []).filter((c) => c.type === "europe" && c.winner)
    .map((c) => ({ id: c.id, winner: c.winner }));
  let champions = null;
  if (world.completed || world.pendingReview) {
    champions = world.pendingReview ? world.pendingReview.champions : {};
    if (!world.pendingReview) {
      for (const league of LEAGUES) {
        const top = standings(world, LEAGUES, league.id)[0];
        if (top) champions[league.id] = top.clubId;
      }
    }
  }
  addSeason(champions, cups, europe);
  return counts;
}
function honoursHtml(league, club, size) {
  const real = CLUB_HONOURS[club.id];
  const careerCounts = careerHonoursForClub(club.id);
  const baseLeagueId = clubAnywhere(club.id)?.league.id || league.id;
  const items = [
    { key: "ldc", logoId: "ldc", label: "Ligue des Champions" },
    { key: "europa", logoId: "europa", label: "Europa League" },
    { key: "conference", logoId: "conference", label: "Conférence League" },
    { key: "league", logoId: baseLeagueId, label: "Championnat" },
    { key: "cup", logoId: `coupe-${baseLeagueId}`, label: "Coupe nationale" },
  ].map((item) => {
    const realCount = real ? (real[item.key] || 0) : 0;
    const careerCount = careerCounts[item.key] || 0;
    return { ...item, total: realCount + careerCount, careerCount };
  }).filter((item) => item.total > 0);
  if (!items.length) return "";
  const px = size || 36;
  return `<span class="honours-line" title="Palmarès${real ? ` réel de ${esc(real.name || club.nom)}` : ""}${items.some((i) => i.careerCount) ? " + trophées gagnés pendant ta carrière" : ""}">
    ${items.map((item) => `<span class="honour-item">${compLogoHtml(item.logoId, item.label, px)}<strong>×${item.total}</strong>${item.careerCount ? `<small class="honour-career">+${item.careerCount} en carrière</small>` : ""}</span>`).join("")}
  </span>`;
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
  const league = currentLeagueOfClub(career.club.clubId) || findLeague(career.club.leagueId);
  return league ? `${league.nom} · ${league.pays}` : "";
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
const sheetClose = document.getElementById("sheet-close");
if (sheetClose) sheetClose.addEventListener("click", closeSheet);
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (!sheet.hidden) closeSheet();
  else if (!menu.hidden) {
    menu.hidden = true;
    menuButton.setAttribute("aria-expanded", "false");
  }
});


/* ---------- Mercato (étape 7) ---------- */
// Euros, comme un vrai directeur sportif, budgets par club, fenêtres mi-saison et
// fin de saison, négociation dure, staff, propriétaire et fans.
function moneyHtml(n) {
  return `<span class="money">💶 ${esc(formatEUR(n))}</span>`;
}
const CLUB_BY_ID = new Map(LEAGUES.flatMap((l) =>
  l.clubs.map((c) => [c.id, { club: c, league: l }])));
function clubAnywhere(clubId) {
  return clubId ? CLUB_BY_ID.get(clubId) || null : null;
}
// Ligue effective dans le monde vivant : après montées/descentes, un club
// peut jouer dans l'autre division que celle de la base statique.
function effectiveLeague(league) {
  if (!career || !career.world || !league) return league;
  const ids = career.world.compositions[league.id] || league.clubs.map((c) => c.id);
  return { ...league, clubs: ids.map((id) => clubAnywhere(id)?.club).filter(Boolean) };
}
function currentLeagueOfClub(clubId) {
  if (career && career.world) {
    const lid = clubLeagueId(career.world, clubId);
    if (lid) return findLeague(lid);
  }
  return clubAnywhere(clubId)?.league || null;
}
function myClubInfo() {
  if (!career) return { club: null, league: null };
  if (career.club.clubId) {
    const found = clubAnywhere(career.club.clubId);
    if (found) {
      return { club: found.club,
        league: currentLeagueOfClub(found.club.id) || found.league };
    }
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
function seasonMatchesChronological() {
  const played = career.matches.filter((m) => m.played)
    .sort((a, b) => String(a.date || "9999").localeCompare(String(b.date || "9999")));
  return played.slice(career.mercato.seasonStartPlayed || 0);
}
function userResultOf(match) {
  return match ? {
    opponentClubId: match.opponentClubId, venue: match.venue,
    scoreFor: match.scoreFor, scoreAgainst: match.scoreAgainst,
  } : null;
}
// Monde vivant : initialisé si absent (migration), puis synchronisé sur
// les matchs joués cette saison. Chaque résultat saisi = une journée
// pour tous les championnats, coupes et Europe.
function ensureWorld() {
  if (!career) return false;
  let changed = false;
  if (!career.world || career.world.season !== career.season) {
    career.world = createWorld(LEAGUES, career);
    changed = true;
  }
  if (ensureInternationalWorld(career)) changed = true;
  const target = Math.min(20, playedThisSeason());
  const seasonMatches = seasonMatchesChronological();
  // Étape 9 : suppression / remise « à venir » / saisie hors ordre
  // chronologique désynchronisaient le monde (journée sautée ou match
  // compté deux fois). Le monde est déterministe (graines par saison) :
  // en cas d'écart entre les matchs appliqués et la journée du monde,
  // on le reconstruit et on rejoue les résultats de la saison, en
  // restaurant les effets de bord déjà vécus (fatigue, humeurs,
  // sélections, fans, confiance, trophée) pour ne rien perdre.
  if (!career.world.completed && career.world.round > 0) {
    const applied = seasonMatches.filter((m) =>
      m.worldApplied && m.worldSeason === career.season);
    const expected = seasonMatches.slice(0, target);
    const mismatch = career.world.round !== target ||
      applied.length !== target ||
      expected.some((m) => !m.worldApplied || m.worldSeason !== career.season ||
        m.worldScoreFor !== m.scoreFor || m.worldScoreAgainst !== m.scoreAgainst ||
        (m.worldOpponentClubId || null) !== (m.opponentClubId || null) ||
        (m.worldVenue || null) !== (m.venue || null));
    if (mismatch) {
      const old = career.world;
      const squadState = (career.squad || []).map((pl) => ({ ...pl }));
      const fans = career.mercato.fans;
      const confidenceDelta = career.mercato.confidenceDelta;
      career.world = createWorld(LEAGUES, career, {
        compositions: old.compositions, history: old.history,
        internationalHistory: old.internationalHistory,
        nationalForm: old.nationalForm,
      });
      for (const m of seasonMatches) m.worldApplied = false;
      changed = true;
      // Rejeu ci-dessous, puis restauration des effets de bord.
      career._worldRebuilt = { squadState, fans, confidenceDelta,
        selections: old.selections, trophyAchieved: old.trophyAchieved };
    }
  }
  while (career.world.round < target && !career.world.completed) {
    const match = seasonMatches[career.world.round] || null;
    advanceWorldDay(career, LEAGUES, userResultOf(match));
    if (match && !match.worldApplied) {
      match.worldApplied = true;
      match.worldSeason = career.season;
      match.worldRound = career.world.round;
      match.worldScoreFor = match.scoreFor;
      match.worldScoreAgainst = match.scoreAgainst;
      match.worldOpponentClubId = match.opponentClubId;
      match.worldVenue = match.venue;
    }
    changed = true;
  }
  if (career._worldRebuilt) {
    const saved = career._worldRebuilt;
    delete career._worldRebuilt;
    career.squad = saved.squadState;
    career.mercato.fans = saved.fans;
    career.mercato.confidenceDelta = saved.confidenceDelta;
    if (saved.selections && saved.selections.length) {
      career.world.selections = saved.selections;
    }
    if (saved.trophyAchieved) career.world.trophyAchieved = true;
  }
  return changed;
}
function worldSummaryHtml() {
  if (!career) return "";
  ensureWorld();
  const pos = userLeaguePosition(career, LEAGUES);
  const league = pos ? findLeague(pos.leagueId) : null;
  const scenario = findScenario(career.scenarioId);
  const latest = career.world.news[0];
  const nextIntl = nextInternationalEvent(career);
  const morale = teamMorale(career);
  const unavailable = (career.squad || []).filter((pl) => pl.unavailableReason);
  return `<section class="card">
    <h2 style="margin-top:0">🌍 Monde vivant</h2>
    <p style="margin:0">${scenario.icon} <strong>${esc(scenario.nom)}</strong>${
      career.scenarioId === "defi"
        ? ` · rêve : ${esc((TROPHY_TARGETS.find((t) => t.id === career.trophyTarget) || {}).label || "un trophée")}${career.world.trophyAchieved ? " — RÉUSSI 🏆" : ""}` : ""}<br>
    Journée du monde : <strong>${career.world.round}</strong> · 📅 ${esc(monthOfRound(Math.max(1, career.world.round)).nom)} (mois ${monthOfRound(Math.max(1, career.world.round)).numero}) · 🎉 cérémonie dans <strong>${nextCeremonyRound(career.world.round) - career.world.round} match${nextCeremonyRound(career.world.round) - career.world.round > 1 ? "s" : ""}</strong>${
      pos ? ` · ${esc(league.nom)} : <strong>${pos.rank}e</strong> (${pos.points} pts, ${pos.wins}V ${pos.draws}N ${pos.losses}D)` : ""}</p>
    ${nextIntl ? `<p class="club-meta" style="margin:8px 0 0">🌍 Prochain rendez-vous international : <strong>${esc(nextIntl.nom)}</strong> (${esc(nextIntl.start)} → ${esc(nextIntl.end)})${nextIntl.kind === "tournoi" ? " — tes sélectionnés seront indisponibles pour tes amicaux pendant le tournoi" : " — trêve FIFA, sélectionnés indisponibles pendant la fenêtre"}.</p>` : ""}
    ${unavailable.length ? `<p class="club-meta" style="margin:8px 0 0">🚫 Indisponibles (sélection) : ${unavailable.map((pl) => `${esc(pl.name)} (${esc(pl.nat)}, jusqu'au ${esc(pl.unavailableUntilDate)})`).join(", ")}.</p>` : ""}
    ${morale.players.length ? `<p class="club-meta" style="margin:8px 0 0">💭 Moral du vestiaire : <strong>${esc(morale.label)}</strong> (${morale.value > 0 ? "+" : ""}${morale.value}) — ${morale.players.map((pl) => `${esc(pl.name)} ${esc(pl.moodLabel || "")}`).join(", ")}.</p>` : ""}
    ${latest ? `<p class="club-meta" style="margin:8px 0 0">${esc(latest.icon)} ${esc(latest.text)}</p>` : ""}
    <div class="match-actions">
      <a class="btn btn-ghost btn-small" href="#/monde">Classements, coupes & Europe</a>
      <a class="btn btn-ghost btn-small" href="#/monde?selections">🌍 Sélections</a>
      <a class="btn btn-ghost btn-small" href="#/ceremonie">🎉 Cérémonie du mois</a>
    </div>
  </section>`;
}
function internationalClashHtml(match) {
  if (!career || !match || match.played) return "";
  ensureWorld();
  const clash = internationalClashForMatch(career, LEAGUES, match);
  if (!clash.players.length && !clash.potentialPlayers.length) return "";
  const names = clash.players.map((pl) =>
    `${esc(pl.name)} (${esc(pl.nat)}, ${esc(pl.unavailableReason)}, jusqu'au ${esc(pl.unavailableUntilDate)})`).join(", ");
  const potential = clash.potentialPlayers.map((pl) =>
    `${esc(pl.name)} (${esc(pl.nat)})`).join(", ");
  return `<div class="intl-warning">
    <strong>🌍 ${clash.players.length ? "Sélectionnés indisponibles" : "Fenêtre internationale"}</strong><br>
    ${clash.players.length ? `${names}.<br>` : ""}
    ${clash.potentialPlayers.length ? `Risque de sélection : ${potential}.<br>` : ""}
    <small>${esc(clash.message)}</small>
  </div>`;
}

// Budget attribué selon le club (migration douce des anciennes
// carrières : budgetEUR null -> enveloppe de départ de leur club).
function ensureBudget() {
  if (!career || career.mercato.budgetEUR !== null) return false;
  const { club, league } = myClubInfo();
  career.mercato.budgetEUR = startingBudgetEUR(club, league, career.pathId, career.difficulty, findScenario(career.scenarioId).budgetFactor);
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
  // Scénarios périlleux / de la mort : vestiaire en crise, cadres en vente.
  if (career.scenarioId === "perilleux" || career.scenarioId === "mort") {
    const count = career.scenarioId === "mort" ? 8 : 5;
    [...career.squad].sort((a, b) => (a.shirt || 99) - (b.shirt || 99))
      .slice(0, count).forEach((pl) => { pl.transferListed = true; });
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
// Signature d'une recrue : euros débités, effectif, historique, fans,
// missions propriétaire/fans honorées si le poste correspond.
async function signPlayer(record, feeEUR, fromClubName) {
  if (inMySquad(record.key)) { showToast("Il est déjà dans ton effectif"); return; }
  const m = career.mercato;
  m.budgetEUR -= feeEUR;
  career.squad.push({ ...record, source: record.source === "collection" ? "collection" : "recrue",
    transferListed: false });
  m.targets = m.targets.filter((t) => t.key !== record.key);
  m.transfers.unshift({
    id: `tr-${Date.now()}`, season: career.season, window: currentWindow().phase,
    type: record.source === "collection" ? "collection" : "achat",
    playerName: record.name, fromClub: fromClubName, toClub: career.club.name,
    feeEUR, date: new Date().toISOString(),
  });
  const seller = record.clubId ? clubAnywhere(record.clubId) : null;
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
  // Étape 9 : une promesse née hors fenêtre ne doit pas être pénalisée
  // avant qu'une fenêtre ait eu lieu. Avant la mi-saison (matchs < 10),
  // elle attend la fenêtre de mi-saison ; entre mi-saison et fin de
  // saison, elle attend la fenêtre de fin de saison (matchs >= 20,
  // gérée par le bilan). On n'expire donc qu'après la mi-saison fermée.
  const played = playedThisSeason();
  if (played < 15) return false;
  let changed = false;
  if (m.fanPromisePos !== null) {
    m.fans = Math.max(0, m.fans - 8); m.fanPromisePos = null; changed = true;
    showToast("📣 Les fans n'ont pas eu leur recrue promise…");
  }
  if (m.ownerTargetPos !== null) {
    m.confidenceDelta -= 8; m.ownerTargetPos = null; changed = true;
    showToast("👔 Le propriétaire n'a pas eu sa recrue. Il est furieux.");
  }
  if (m.protectedPlayerKey && played >= 15) {
    m.protectedPlayerKey = null; changed = true;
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
    count: win.open ? 2 : 1, budgetEUR: m.budgetEUR || 20000000,
    scenarioId: career.scenarioId,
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
    <p style="margin:0">Budget : ${moneyHtml(career.mercato.budgetEUR)} ·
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
// Étape 9 : plus de redirection silencieuse. Les écrans qui exigent une
// carrière expliquent pourquoi et mènent directement à la création.
function viewNeedCareer(title, desc) {
  app.innerHTML = `
    <h1>${esc(title)}</h1>
    <section class="card hero">
      <div class="big-ball" aria-hidden="true"></div>
      <h2 style="margin-top:0">Crée d'abord une carrière</h2>
      <p class="lead">${esc(desc)}</p>
      <a class="btn btn-primary" href="#/nouvelle">⚽ Nouvelle carrière</a>
      <a class="btn btn-ghost" href="#/ligues">🏆 Voir les ligues eFootball</a>
      <button class="btn btn-ghost" id="need-import" type="button">Importer une carrière</button>
    </section>`;
  document.getElementById("need-import").addEventListener("click", () => importCareerFlow());
}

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
      ${career.club.clubId && clubAnywhere(career.club.clubId) ? honoursHtml(clubAnywhere(career.club.clubId).league, clubAnywhere(career.club.clubId).club, 40) : ""}
      ${statsRow(stats)}
      ${stats.form.length ? `<p style="margin:16px 0 0">Forme : <span class="form-badges" style="display:inline-flex;vertical-align:middle">${stats.form.map((o) => `<span class="badge badge-${o}">${o}</span>`).join("")}</span></p>` : ""}
    </section>
    <section class="card">
      <h2 style="margin-top:0">Prochain match</h2>
      ${next ? `
        <div class="match-teams">${matchTitle(next)}</div>
        <div class="match-meta">${matchMeta(next)}</div>
        ${internationalClashHtml(next)}
        <div class="match-actions">
          <button class="btn btn-primary" id="home-result" type="button">✍️ Saisir le résultat</button>
        </div>`
      : `<p class="lead" style="margin:0">Aucun match à venir. Ajoute ton prochain match à ton calendrier.</p>
         <div class="match-actions"><a class="btn btn-primary" href="#/calendrier">📅 Ajouter un match</a></div>`}
    </section>
    ${missionsSummaryHtml()}
    ${worldSummaryHtml()}
    ${mercatoSummaryHtml()}
    <a class="btn btn-primary" href="#/calendrier">▶️ Continuer</a>
    <a class="btn btn-ghost" href="#/mercato">🔁 Mercato</a>
    <a class="btn btn-ghost" href="#/monde">🌍 Monde vivant</a>
    <a class="btn btn-ghost" href="#/missions">🎯 Missions de la direction</a>
    <a class="btn btn-ghost" href="#/entraineurs">🧠 Entraîneurs eFootball</a>
    <a class="btn btn-ghost" href="#/ligues">🏆 Ligues eFootball</a>
    <a class="btn btn-ghost" href="#/joueurs">👟 Joueurs (Europe)</a>
    <a class="btn btn-ghost" href="#/stats">📊 Statistiques</a>`;
  const btn = document.getElementById("home-result");
  if (btn) btn.addEventListener("click", () => resultSheet(next));
}

function viewCreate() {
  if (career) {
    showToast(`Tu as déjà une carrière : ${career.club.name}. Supprime-la dans Réglages pour en créer une autre.`);
    location.hash = "#/accueil"; return;
  }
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
        <label for="f-scenario">Scénario de départ de carrière</label>
        <select id="f-scenario">
          ${SCENARIOS.map((sc) => `<option value="${sc.id}">${sc.icon} ${esc(sc.nom)}</option>`).join("")}
        </select>
        <div class="hint" id="f-scenario-info"></div>
      </div>
      <div class="field" id="f-trophy-field" hidden>
        <label for="f-trophy">Le trophée dont le club rêve</label>
        <select id="f-trophy">
          ${TROPHY_TARGETS.map((t) => `<option value="${t.id}">${esc(t.label)}</option>`).join("")}
        </select>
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
  let scenarioId = "normal";
  const scenarioSelect = document.getElementById("f-scenario");
  const trophyField = document.getElementById("f-trophy-field");
  const fillScenario = () => {
    scenarioId = scenarioSelect.value;
    const sc = findScenario(scenarioId);
    document.getElementById("f-scenario-info").textContent = sc.desc;
    trophyField.hidden = scenarioId !== "defi";
  };
  scenarioSelect.addEventListener("change", fillScenario);
  fillScenario();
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
      scenarioId,
      trophyTarget: document.getElementById("f-trophy").value,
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
    ensureWorld();
    await ensureSquad();
    await persist();
    showToast(`Carrière créée : ${career.club.name} ⚽`);
    location.hash = "#/calendrier";
  });
}

// Calendrier façon eFootball (captures de Dawells) : uniquement son
// équipe, journée par journée, logos des deux clubs, score au centre,
// « – » pour les matchs à venir. C'est le repère principal du joueur :
// calendrier → saisir le score → autres résultats → classement → top 20.
function scheduleRowHtml(match, journee, isNext) {
  const home = match.venue !== "exterieur";
  const oppFound = match.opponentClubId ? clubAnywhere(match.opponentClubId) : null;
  const myCrest = crestHtml({ ...career.club,
    seed: career.club.clubId || career.club.name, logoId: career.club.clubId }, 40);
  const oppCrest = oppFound ? dataCrestHtml(oppFound.club, 40)
    : crestHtml({ name: match.opponent, color: "#33415e", seed: match.opponent, initials: initialsFromName(match.opponent) }, 40);
  const left = home
    ? { nom: career.club.name, crest: myCrest }
    : { nom: match.opponent, crest: oppCrest };
  const right = home
    ? { nom: match.opponent, crest: oppCrest }
    : { nom: career.club.name, crest: myCrest };
  const score = match.played
    ? (home ? `${match.scoreFor} – ${match.scoreAgainst}`
            : `${match.scoreAgainst} – ${match.scoreFor}`)
    : "–";
  return `<article class="card match-card schedule-card${isNext ? " schedule-next" : ""}" data-match="${match.id}">
    <p class="schedule-day">Journée ${esc(match.matchday || journee)}${isNext ? " · ⭐ prochain match" : ""}${match.competition ? ` · ${esc(match.competition)}` : ""}${match.date ? ` · ${esc(match.date)}` : ""}</p>
    <div class="schedule-row">
      <span class="schedule-team">${left.crest}<strong>${esc(left.nom)}</strong></span>
      <span class="schedule-score">${score}</span>
      <span class="schedule-team schedule-away"><strong>${esc(right.nom)}</strong>${right.crest}</span>
    </div>
    ${match.played && match.scorers ? `<div class="match-meta">⚽ ${esc(match.scorers)}</div>` : ""}
    ${internationalClashHtml(match)}
    <div class="match-actions">
      ${match.played
        ? `<button class="btn btn-ghost btn-small" data-act="result" type="button">✍️ Modifier le résultat</button>`
        : `<button class="btn ${isNext ? "btn-primary" : "btn-ghost"} btn-small" data-act="result" type="button">🏁 Fin du match : saisir le score</button>`}
      <button class="btn btn-ghost btn-small" data-act="edit" type="button">Modifier</button>
      <button class="btn btn-ghost btn-small" data-act="delete" type="button">Supprimer</button>
    </div>
  </article>`;
}

function viewCalendar() {
  if (!career) { viewNeedCareer("📅 Mon calendrier", "Ton calendrier personnel, tes matchs et tes résultats vivent dans ta carrière. Crée-la pour commencer à jouer."); return; }
  ensureWorld();
  // Chronologique, comme le Schedule d'eFootball : journées jouées
  // puis à venir, uniquement les matchs de son équipe.
  const chrono = [...career.matches].sort((a, b) =>
    String(a.date || "9999").localeCompare(String(b.date || "9999")));
  const next = chrono.find((m) => !m.played) || null;
  const playedCount = chrono.filter((m) => m.played).length;
  app.innerHTML = `
    <h1>📅 Mon calendrier</h1>
    <p class="lead">Uniquement ton équipe, journée par journée. Joue ton match dans eFootball,
    puis saisis le score final ici : c'est seulement à ce moment-là que les scores finaux
    des autres équipes de ton championnat se dévoilent.
    Tous les ${ROUNDS_PER_MONTH} matchs, un mois passe : top 20 buteurs et passeurs actualisés, cérémonie du mois.</p>
    <p class="club-meta">${monthProgressHtml()} · ${playedCount} match${playedCount > 1 ? "s" : ""} joué${playedCount > 1 ? "s" : ""}</p>
    <button class="btn btn-primary" id="add-match" type="button">➕ Ajouter un match</button>
    ${chrono.length ? chrono.map((m, i) =>
      scheduleRowHtml(m, i + 1, next && m.id === next.id)).join("")
    : `<div class="card empty">Aucun match pour l'instant.<br>Appuie sur « Ajouter un match » pour commencer ta saison.</div>`}
    <div class="match-actions">
      <a class="btn btn-ghost btn-small" href="#/monde">📊 Classement et autres résultats</a>
      <a class="btn btn-ghost btn-small" href="#/ceremonie">⚽ Top 20 buteurs et passeurs</a>
    </div>`;
  document.getElementById("add-match").addEventListener("click", () => matchFormSheet(null));
  app.querySelectorAll("[data-match]").forEach((card) => {
    const match = career.matches.find((m) => m.id === card.dataset.match);
    card.querySelector('[data-act="result"]').addEventListener("click", () => resultSheet(match));
    card.querySelector('[data-act="edit"]').addEventListener("click", () => matchFormSheet(match));
    card.querySelector('[data-act="delete"]').addEventListener("click", () => confirmSheet(
      "Supprimer ce match ?",
      `${matchTitle(match).replace(/<[^>]+>/g, "")} sera retiré de ton calendrier.`,
      async () => {
        if (match.worldApplied && match.worldSeason === career.season) {
          ensureWorld();
          adjustWorldUserResult(career, LEAGUES, {
            opponentClubId: match.worldOpponentClubId, venue: match.worldVenue,
            scoreFor: match.worldScoreFor, scoreAgainst: match.worldScoreAgainst,
          }, null);
        }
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
    if (existing) Object.assign(existing, createMatch(values), {
      id: existing.id, played: existing.played,
      scoreFor: existing.scoreFor, scoreAgainst: existing.scoreAgainst,
      scorers: existing.scorers,
      worldApplied: existing.worldApplied, worldSeason: existing.worldSeason,
      worldRound: existing.worldRound, worldScoreFor: existing.worldScoreFor,
      worldScoreAgainst: existing.worldScoreAgainst,
      worldOpponentClubId: existing.worldOpponentClubId,
      worldVenue: existing.worldVenue,
    });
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
    ${match.played ? "" : internationalClashHtml(match)}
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
    const wasApplied = match.worldApplied && match.worldSeason === career.season;
    const oldResult = wasApplied ? {
      opponentClubId: match.worldOpponentClubId, venue: match.worldVenue,
      scoreFor: match.worldScoreFor, scoreAgainst: match.worldScoreAgainst,
    } : null;
    match.played = true;
    match.scoreFor = scoreFor;
    match.scoreAgainst = scoreAgainst;
    match.scorers = document.getElementById("r-scorers").value.trim();
    await ensureSquad();
    ensureWorld();
    if (wasApplied && (oldResult.scoreFor !== scoreFor || oldResult.scoreAgainst !== scoreAgainst)) {
      adjustWorldUserResult(career, LEAGUES, oldResult, userResultOf(match));
      match.worldScoreFor = scoreFor;
      match.worldScoreAgainst = scoreAgainst;
    }
    await persist();
    render();
    if (wasApplied) {
      closeSheet();
      showToast("Résultat corrigé ✓");
    } else {
      // Étape 9 : fin de match — c'est maintenant, et seulement
      // maintenant, que les autres scores finaux se dévoilent.
      await endMatchSheet(match);
    }
  });
  const unplay = document.getElementById("r-unplay");
  if (unplay) unplay.addEventListener("click", async () => {
    if (match.worldApplied && match.worldSeason === career.season) {
      ensureWorld();
      adjustWorldUserResult(career, LEAGUES, {
        opponentClubId: match.worldOpponentClubId, venue: match.worldVenue,
        scoreFor: match.worldScoreFor, scoreAgainst: match.worldScoreAgainst,
      }, null);
      match.worldApplied = false;
    }
    match.played = false; match.scoreFor = null; match.scoreAgainst = null;
    await persist(); closeSheet(); render(); showToast("Match remis en « à venir »");
  });
}

function confirmSheet(title, text, onConfirm, confirmLabel) {
  openSheet(title, `
    <p class="lead">${esc(text)}</p>
    <button class="btn btn-danger" id="c-yes" type="button">${esc(confirmLabel || "Oui, supprimer")}</button>
    <button class="btn btn-ghost" id="c-no" type="button">Annuler</button>`);
  document.getElementById("c-no").addEventListener("click", closeSheet);
  document.getElementById("c-yes").addEventListener("click", onConfirm);
}


function clubRowHtml(league, club) {
  const isMine = career && career.club.clubId === club.id;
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
    <small>${esc(clubSubLabel(league, club))}</small>
    ${honoursHtml(league, club, 32)}</span>
    <span class="stars" title="Force estimée">${starsLabel(club.force)}</span>
    <span class="club-actions">${action}${squadBtn}</span>
  </div>`;
}

function bindClubActions() {
  app.querySelectorAll("[data-add-match]").forEach((b) =>
    b.addEventListener("click", () => {
      const [leagueId, clubId] = b.dataset.addMatch.split(":");
      // Étape 9 : club promu/relégué — la ligue affichée n'est plus sa
      // ligue d'origine dans la base statique, findClub échouait en silence.
      const found = clubAnywhere(clubId) || findClub(leagueId, clubId);
      if (!found) { showToast("Club introuvable"); return; }
      const league = currentLeagueOfClub(clubId) || found.league;
      matchFormSheet(null, { opponent: found.club.nom, competition: league.nom,
        opponentLeagueId: league.id, opponentClubId: clubId });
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

let leaguesDebounce = null;
function viewLeagues() {
  if (career) ensureWorld();
  const league = selectedLeagueId ? effectiveLeague(findLeague(selectedLeagueId)) : null;
  if (league && !leaguesQuery) {
    app.innerHTML = `
      <button class="btn btn-ghost btn-small" id="leagues-back" type="button">← Toutes les ligues</button>
      <h1>${compTitleHtml(league.id, league.nom + (league.division === 2 ? " · D2" : ""), 56)}</h1>
      <p class="lead">${esc(league.pays)}${league.division === 2 ? " · deuxième division" : ""} · ${league.clubs.length} clubs · noms tels qu'affichés dans eFootball.
      La force en étoiles est une estimation pour le futur moteur, pas une note officielle Konami.</p>
      <section class="card club-list">${league.clubs.map((c) => clubRowHtml(league, c)).join("")}</section>`;
    document.getElementById("leagues-back").addEventListener("click", () => { selectedLeagueId = null; render(); window.scrollTo(0, 0); });
    bindClubActions();
    return;
  }
  app.innerHTML = `
    <h1>Ligues eFootball</h1>
    <p class="lead">${LEAGUES.length} ligues · ${totalClubs()} clubs, avec les noms du jeu${career ? " et les compositions actuelles de ta carrière (montées/descentes comprises)" : ""} :
    Manchester City devient « Manchester B », le Real Madrid « Madrid Chamartin B »…
    ${career ? "Appuie sur ➕ Match pour ajouter un club à ton calendrier." : "Appuie sur « Choisir » pour commencer ta carrière avec un club."}
    <br><small>Logos des clubs et des compétitions : football-logos.cc / TheSportsDB · jeu fan gratuit et non commercial, non affilié à Konami, aux clubs ni aux fédérations.</small></p>
    <div class="field">
      <label for="leagues-search">Rechercher un club</label>
      <input id="leagues-search" type="search" value="${esc(leaguesQuery)}" placeholder="Ex. Man Blue, Real Madrid, Miami, Flamengo…" autocomplete="off">
    </div>
    <div id="leagues-body"></div>`;
  const body = document.getElementById("leagues-body");
  // Mise à jour partielle : la frappe ne re-rend que les résultats,
  // le champ de recherche (et le clavier du téléphone) reste en place.
  const renderBody = () => {
    const results = leaguesQuery ? searchClubs(leaguesQuery, 30) : [];
    body.innerHTML = leaguesQuery
      ? (results.length
          ? `<section class="card club-list">${results.map(({ league: l, club }) => clubRowHtml(currentLeagueOfClub(club.id) || l, club)).join("")}</section>`
          : `<div class="card empty">Aucun club trouvé pour « ${esc(leaguesQuery)} ».</div>`)
      : [1, 2].map((div) => leaguesByDivision(div).length ? `
        <h2 class="division-title">${div === 1 ? "🏆 Premières divisions" : "🥈 Deuxièmes divisions"}</h2>
        ${leaguesByDivision(div).map((l) => `
        <button type="button" class="card league-card" data-league="${l.id}">
          ${compLogoHtml(l.id, l.nom, 52)}
          <strong>${esc(l.nom)}${div === 2 ? " · D2" : ""}</strong>
          <small>${esc(l.pays)} · ${l.clubs.length} clubs</small>
          <span class="league-top">${l.clubs.slice(0, 3).map((c) => esc(c.nom)).join(" · ")}…</span>
        </button>`).join("")}` : "").join("");
    body.querySelectorAll("[data-league]").forEach((b) =>
      b.addEventListener("click", () => { selectedLeagueId = b.dataset.league; leaguesQuery = ""; render(); window.scrollTo(0, 0); }));
    bindClubActions();
  };
  renderBody();
  document.getElementById("leagues-search").addEventListener("input", (e) => {
    leaguesQuery = e.target.value;
    clearTimeout(leaguesDebounce);
    leaguesDebounce = setTimeout(renderBody, 120);
  });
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
  if (!mod.POSITIONS[player.pos]) return ""; // import abîmé : pas de crash
  const main = mod.POSITIONS[player.pos];
  const subs = (player.alt || []).map((i) => mod.POSITIONS[i]).filter(Boolean);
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
  const main = mod.POSITIONS[player.pos] || mod.POSITIONS[5];
  const subs = (player.alt || []).map((i) => mod.POSITIONS[i]).filter(Boolean);
  const hasCustom = Boolean(customPortraits[player.key]);
  openSheet(player.name, `
    <div class="club-head">
      ${playerAvatarHtml(player, club, league.id, 96)}
      <div>
        <strong style="font-size:1.2rem">${player.shirt ? `n°${player.shirt} · ` : ""}${esc(player.name)}</strong>
        <div class="club-meta">${esc(club.nom)}${club.nomReel && club.nomReel !== club.nom ? ` (${esc(club.nomReel)})` : ""}<br>
        ${esc(league.nom)}${league.pays ? ` · ${esc(league.pays)}` : ""} · saison 2026/27</div>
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
      <p style="margin:0">💰 Valeur estimée : ${moneyHtml(playerValueEUR(player, club, league))}
      · prix demandé par ${esc(club.nom)} : <strong>${esc(formatEUR(askingPriceEUR(player, club, league)))}</strong></p>
      <p class="club-meta" style="margin:6px 0 0">Budget mercato de ${esc(club.nom)} : ${esc(formatEUR(clubBudgetEUR(club, league)))} (estimation selon la force et la division du club).</p>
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

function playersLoadingHtml(title) {
  return `<h1>${esc(title || "👟 Joueurs")}</h1>
    <section class="card empty">${playersLoadError
      ? `La base joueurs n'a pas pu se charger. Vérifie ta connexion puis réessaie.<br>
         <button class="btn btn-primary btn-small" id="players-retry" type="button" style="margin-top:10px">🔄 Réessayer</button>`
      : "⏳ Chargement de la base joueurs…"}</section>`;
}
function bindPlayersRetry() {
  const b = document.getElementById("players-retry");
  if (b) b.addEventListener("click", () => {
    playersLoadError = false; playersModule = null; render();
  });
}

function viewPlayers() {
  if (!playersModule) {
    app.innerHTML = playersLoadingHtml();
    bindPlayersRetry();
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
  let playersDebounce = null;
  document.getElementById("players-q").addEventListener("input", (e) => {
    f.q = e.target.value;
    clearTimeout(playersDebounce);
    playersDebounce = setTimeout(renderList, 140);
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
  // Étape 9 : club promu/relégué, sa ligue actuelle diffère de la base.
  const found = clubId ? (clubAnywhere(clubId) || findClub(leagueId, clubId)) : null;
  if (!found) {
    showToast("Club introuvable, retour aux ligues");
    location.hash = "#/ligues"; return;
  }
  const club = found.club;
  const league = currentLeagueOfClub(clubId) || found.league;
  if (!playersModule) {
    app.innerHTML = playersLoadingHtml("👟 Effectif");
    bindPlayersRetry();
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
      Budget mercato estimé : ${esc(formatEUR(clubBudgetEUR(club, league)))}</div></div>
    </div>
    ${honoursHtml(league, club, 40) ? `<section class="card"><h2 style="margin-top:0">🏆 Palmarès${CLUB_HONOURS[club.id] ? ` de ${esc(CLUB_HONOURS[club.id].name || club.nom)}` : ""}</h2>${honoursHtml(league, club, 40)}<p class="club-meta">Championnat, coupe nationale, LDC, Europa et Conférence League. Les trophées gagnés pendant ta carrière s'ajoutent au palmarès réel.</p></section>` : ""}
    ${squad.length ? lines.map((line) => {
      const players = squad.filter((pl) => (mod.POSITIONS[pl.pos] || {}).line === line);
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
  const found = record.clubId
    ? (clubAnywhere(record.clubId) || findClub(record.leagueId, record.clubId)) : null;
  if (found) return { player: record, club: found.club,
    league: currentLeagueOfClub(record.clubId) || found.league };
  const mine = myClubInfo();
  return { player: record, club: mine.club, league: mine.league };
}

function mercatoRowHtml(mod, record, actionsHtml) {
  const { club, league } = recordEntry(record);
  const value = record.source === "collection"
    ? Math.round(playerValueEUR(record, myClubInfo().club, myClubInfo().league) * 0.2 / 100000) * 100000
    : playerValueEUR(record, club, league);
  const asking = record.source === "collection" ? value : askingPriceEUR(record, club, league);
  return `<div class="player-row static">
    ${playerAvatarHtml(record, club, record.leagueId, 52)}
    <span class="club-info"><strong>${record.shirt ? `<span class="shirt-no">${record.shirt}</span> ` : ""}${esc(record.name)}</strong>
    <small>${record.source === "collection" ? "🃏 Ta collection" : `${esc(club.nom)} · ${esc(league.nom)}`}${playerMetaText(record) ? ` · ${esc(playerMetaText(record))}` : ""}<br>
    Valeur ${esc(formatEUR(value))} · demandé <strong>${esc(formatEUR(asking))}</strong></small></span>
    <span class="pos-chips">${positionChipsHtml(mod, record)}</span>
    <span class="club-actions">${actionsHtml}</span>
  </div>`;
}

async function viewMercato() {
  if (!career) { viewNeedCareer("🔁 Mercato", "Le mercato en euros, les fenêtres de transfert, le staff et les scénarios propriétaire/fans t'attendent dans ta carrière."); return; }
  ensureBudget();
  if (!playersModule) {
    app.innerHTML = playersLoadingHtml("🔁 Mercato");
    bindPlayersRetry();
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
        !m.unavailableKeys.includes(e.player.key))
      .map((e) => ({ e, value: playerValueEUR(e.player, e.club, e.league) }))
      .filter((x) => x.value <= m.budgetEUR)
      .sort((a, b) => b.value - a.value)
      .slice(0, 3)
      .map((x) => x.e);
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
          <div class="club-meta">Budget : ${moneyHtml(m.budgetEUR)}<br>
          Budget de référence du club : ${esc(formatEUR(clubBudgetEUR(myClub, myLeague)))} ·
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
        <a class="btn btn-primary btn-small" href="#/bilan-saison">🏁 Bilan de saison : champions, montées/descentes, coupes</a></div>` : ""}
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
          <small>${esc(o.buyerClubName)} propose ${moneyHtml(o.feeEUR)}${m.protectedPlayerKey === o.playerKey ? "<br>👔 Vente interdite par le propriétaire" : ""}</small></span>
          <span class="club-actions">
            ${win.open ? `<button class="btn btn-primary btn-small" type="button" data-offer-accept="${esc(o.id)}">Vendre</button>
            <button class="btn btn-ghost btn-small" type="button" data-offer-refuse="${esc(o.id)}">Refuser</button>`
            : `<span class="club-meta">🔒 fenêtre fermée : vente impossible pour l'instant</span>`}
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
      sa signature ne coûte que 20 % de sa valeur pendant une fenêtre ouverte.</p>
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
      ${m.transfers.slice(0, 60).map((t) => `<div class="player-row static">
        <span class="club-info"><strong>${t.type === "vente" ? "↗️" : "↙️"} ${esc(t.playerName)}</strong>
        <small>${esc(t.fromClub)} → ${esc(t.toClub)} · saison ${esc(seasonLabel({ ...career, season: t.season }))} · fenêtre ${t.window === "mi" ? "mi-saison" : "fin de saison"}</small></span>
        <span class="money">${esc(formatEUR(t.feeEUR))}</span>
      </div>`).join("")}
      ${m.transfers.length > 60 ? `<p class="club-meta" style="padding:8px 12px">… et ${m.transfers.length - 60} transferts plus anciens (conservés dans ta sauvegarde).</p>` : ""}
    </section>` : `<section class="card empty">Aucun transfert pour l'instant. Le premier s'écrira pendant une fenêtre ouverte.</section>`}
    <p class="lead"><small>Prix et budgets : estimations maison en euros selon la force du club, la division,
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
  let mercatoDebounce = null;
  document.getElementById("mercato-q").addEventListener("input", (e) => {
    mercatoFilter.q = e.target.value;
    clearTimeout(mercatoDebounce);
    mercatoDebounce = setTimeout(renderMarket, 140);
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
      const summary = applyEventChoice(m, ev, b.dataset.choice, career);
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
      m.budgetEUR += offer.feeEUR;
      career.squad = career.squad.filter((p) => p.key !== player.key);
      m.unavailableKeys.push(player.key);
      m.transfers.unshift({
        id: `tr-${Date.now()}`, season: career.season, window: win.phase,
        type: "vente", playerName: player.name, fromClub: career.club.name,
        toClub: offer.buyerClubName, feeEUR: offer.feeEUR, date: new Date().toISOString(),
      });
      offer.status = "accepted";
      m.offers = m.offers.filter((o) => o.playerKey !== player.key || o === offer);
      m.fans = Math.max(0, m.fans - (wasStar ? 8 : 2));
      await persist();
      showToast(wasStar
        ? `💸 ${player.name} vendu ${formatEUR(offer.feeEUR)}… les fans sont furieux 📣`
        : `💸 ${player.name} vendu ${formatEUR(offer.feeEUR)}`);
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
  app.querySelectorAll("[data-untarget]").forEach((b) => {
    if (b.dataset.bound) return;
    b.dataset.bound = "1";
    b.addEventListener("click", async () => {
      career.mercato.targets = career.mercato.targets.filter((t) => t.key !== b.dataset.untarget);
      await persist(); render();
    });
  });
  app.querySelectorAll("[data-negotiate]").forEach((b) => {
    if (b.dataset.bound) return;
    b.dataset.bound = "1";
    b.addEventListener("click", () => {
      const record = byKey.get(b.dataset.negotiate);
      if (record) negotiationSheet(mod, record);
    });
  });
  app.querySelectorAll("[data-sign-collection]").forEach((b) => {
    if (b.dataset.bound) return;
    b.dataset.bound = "1";
    b.addEventListener("click", async () => {
      const record = career.mercato.targets.find((t) => t.key === b.dataset.signCollection);
      if (!record) return;
      const fee = Math.round(playerValueEUR(record, myClubInfo().club, myClubInfo().league) * 0.2 / 100000) * 100000;
      if (career.mercato.budgetEUR < fee) {
        showToast(`Pas assez d'euros : il faut ${formatEUR(fee)} de frais de signature`);
        return;
      }
      await signPlayer(record, fee, "Ta collection 🃏");
      showToast(`🃏 ${record.name} rejoint ton effectif depuis ta collection !`);
      render();
    });
  });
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
  const asking = askingPriceEUR(record, sellerClub, sellerLeague);
  const value = playerValueEUR(record, sellerClub, sellerLeague);
  let message = "";
  const draw = () => {
    const blocked = nego.blockedWindow === wid ||
      nego.attempts >= MAX_NEGOTIATION_ROUNDS;
    openSheet(`Négocier : ${record.name}`, `
      <div class="club-head">
        ${playerAvatarHtml(record, sellerClub, record.leagueId, 72)}
        <div><strong style="font-size:1.15rem">${esc(record.name)}</strong>
        <div class="club-meta">${esc(sellerClub.nom)} · ${esc(sellerLeague.nom)}${playerMetaText(record) ? `<br>${esc(playerMetaText(record))}` : ""}<br>
        ${positionChipsHtml(mod, record)}</div></div>
        ${dataCrestHtml(sellerClub, 52)}
      </div>
      <section class="card" style="margin-top:14px">
        <p style="margin:0">Valeur estimée : ${moneyHtml(value)}<br>
        ${esc(sellerClub.nom)} demande : <strong>${esc(formatEUR(asking))}</strong>${isStar(record, sellerClub) ? " ⭐ (star du club : ça va être dur)" : ""}<br>
        Ton budget : ${moneyHtml(m.budgetEUR)} · Allers-retours restants : ${Math.max(0, MAX_NEGOTIATION_ROUNDS - nego.attempts)}</p>
        ${message ? `<p class="nego-message">${esc(message)}</p>` : ""}
      </section>
      ${blocked ? `<p class="lead">🚪 ${esc(sellerClub.nom)} ne négocie plus pour ce joueur pendant cette fenêtre${nego.attempts >= MAX_NEGOTIATION_ROUNDS ? " (allers-retours épuisés)" : ""}.</p>
        <button class="btn btn-ghost" id="n-close" type="button">Fermer</button>`
      : `<div class="field">
          <label for="n-offer">Ton offre (en millions d'euros)</label>
          <input id="n-offer" type="number" inputmode="decimal" min="0" step="0.5"
            value="${Math.round(Math.min(m.budgetEUR, asking * 0.85) / 100000) / 10}">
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
          Math.round(Math.min(m.budgetEUR, asking * Number(b.dataset.offerFrac)) / 100000) / 10;
      }));
    const send = document.getElementById("n-send");
    if (send) send.addEventListener("click", async () => {
      const offer = Math.round((Number(document.getElementById("n-offer").value) || 0) * 1000000 / 100000) * 100000;
      if (offer <= 0) { showToast("Entre une offre en millions d'euros"); return; }
      if (offer > m.budgetEUR) { showToast(`Pas assez d'euros : ton budget est de ${formatEUR(m.budgetEUR)}`); return; }
      const verdict = evaluateOffer({
        offerEUR: offer, player: record, sellerClub, sellerLeague,
        buyerClub: myClub, buyerLeague: myLeague,
        attempts: nego.attempts, phase: win.phase,
      });
      nego.attempts += 1;
      if (verdict.outcome === "accepte") {
        await signPlayer(record, offer, sellerClub.nom);
        closeSheet();
        showToast(`✅ ${record.name} signe chez toi pour ${formatEUR(offer)} !`);
        render();
        return;
      }
      if (verdict.outcome === "rupture" || verdict.outcome === "joueur-refuse") {
        nego.blockedWindow = wid;
      }
      message = verdict.message;
      await persist();
      draw();
      if (verdict.outcome === "contre" && verdict.counterEUR <= m.budgetEUR) {
        const acceptBtn = document.createElement("button");
        acceptBtn.className = "btn btn-primary";
        acceptBtn.type = "button";
        acceptBtn.textContent = `✅ Accepter leur contre-proposition : ${formatEUR(verdict.counterEUR)}`;
        acceptBtn.addEventListener("click", async () => {
          await signPlayer(record, verdict.counterEUR, sellerClub.nom);
          closeSheet();
          showToast(`✅ ${record.name} signe chez toi pour ${formatEUR(verdict.counterEUR)} !`);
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
      <p class="club-meta">Après sa signature, tu pourras lui mettre ton propre portrait depuis sa fiche
      dans Mon effectif. Signature pendant une fenêtre ouverte : 20 % de sa valeur.</p>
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
  if (!career) { viewNeedCareer("👥 Mon effectif", "Ton effectif, tes recrues et ta collection vivent dans ta carrière."); return; }
  ensureBudget();
  if (!playersModule) {
    app.innerHTML = playersLoadingHtml("👥 Mon effectif");
    bindPlayersRetry();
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
    Budget mercato : ${moneyHtml(career.mercato.budgetEUR)}<br>
    ${win.open ? "🟢 " + esc(win.label) : "🔒 " + esc(win.label) + " — " + esc(win.detail)}</p>
    ${career.squad.length ? lines.map((line) => {
      const players = career.squad.filter((pl) => (mod.POSITIONS[pl.pos] || {}).line === line);
      if (!players.length) return "";
      return `<h2 class="division-title">${line} <small>(${players.length})</small></h2>
        <section class="card club-list">${players.map((player) => `
          <div class="player-row static">
            ${playerAvatarHtml(player, myClub, player.leagueId, 52)}
            <span class="club-info"><strong>${player.shirt ? `<span class="shirt-no">${player.shirt}</span> ` : ""}${esc(player.name)}${player.transferListed ? " 🏷️" : ""}</strong>
            <small>${player.source === "collection" ? "🃏 Ta collection" : player.source === "recrue" ? "↙️ Recrue" : esc(myClub.nom)}${playerMetaText(player) ? ` · ${esc(playerMetaText(player))}` : ""}${player.fatigue ? ` · 🌍 fatigue sélection ${player.fatigue} %` : ""}${player.injuredUntilRound && career.world && player.injuredUntilRound > career.world.round ? " · 🚑 blessé (sélection)" : ""}${player.unavailableReason ? ` · 🚫 indisponible (${esc(player.unavailableReason)}, jusqu'au ${esc(player.unavailableUntilDate)})` : ""}${player.moodValue ? ` · 💭 humeur ${esc(player.moodLabel || "")}` : ""}<br>
            Valeur ${esc(formatEUR(playerValueEUR(player, myClub, myLeague)))}</small></span>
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
        ensureBudget(); ensureWorld();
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
          apply, "Oui, remplacer");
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
    Un entraîneur peut apparaître dans deux parcours. Le choix se fait à la création de ta carrière :
    il verrouille sa formation et son style.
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
  if (!career) { viewNeedCareer("🎯 Missions", "La direction te donnera des missions de saison dès ta carrière créée, selon ton parcours d'entraîneur."); return; }
  const ev = evaluateMissions(career);
  const coach = career.coachId ? findCoach(career.coachId) : null;
  const path = career.pathId ? findPath(career.pathId) : null;
  app.innerHTML = `
    <h1>🎯 Missions de la direction</h1>
    <p class="lead">La direction de ${esc(career.club.name)} te fixe des objectifs sur tes ${20} premiers matchs joués.
    ${path ? `Parcours : ${path.icon} ${esc(path.nom)}.` : "Manager libre."}
    Scénario : ${findScenario(career.scenarioId).icon} ${esc(findScenario(career.scenarioId).nom)}${career.scenarioId === "defi" ? ` — rêve : ${esc((TROPHY_TARGETS.find((t) => t.id === career.trophyTarget) || {}).label || "")}` : ""}.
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
      <small>Télécharge un fichier JSON complet : club, calendrier, résultats, mercato, monde vivant et portraits personnalisés.</small>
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
    <p class="lead" style="text-align:center">iFutiball — Master League · Étape 9</p>`;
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
      customPortraits = {};
      await replaceCustomPortraits({});
      career = null;
      saveIndicator.textContent = "";
      closeSheet();
      location.hash = "#/accueil"; render();
      showToast("Carrière supprimée");
    }
  ));
}

/* ---------- Monde vivant (étape 8) ---------- */
const worldFilter = { leagueId: "", competitionId: "ldc", intlId: "" };

function clubNameById(id) {
  return clubAnywhere(id)?.club.nom || id || "—";
}
function competitionHtml(comp) {
  if (!comp) return "";
  return `<section class="card">
    <h2 style="margin-top:0">${compTitleHtml(comp.id, comp.nom, 52)}</h2>
    <p class="club-meta">${comp.participants.length} clubs · élimination directe simulée selon la force et la forme des équipes. Ton club n'a aucun pouvoir sur ces résultats.</p>
    ${comp.winner ? `<p><strong>🏆 Vainqueur : ${esc(clubNameById(comp.winner))}</strong></p>` : ""}
    ${comp.rounds.map((round) => `
      <h3>${esc(round.label)}</h3>
      <div class="bracket">
      ${round.matches.map((m) => `<div class="bracket-match${m.home === career.club.clubId || m.away === career.club.clubId ? " mine" : ""}">
        <span>${m.home ? esc(clubNameById(m.home)) : "—"}</span>
        <strong>${m.hg === null ? "vs" : `${m.hg}–${m.ag}${m.pens ? ` (${m.pens[0]}–${m.pens[1]} t.a.b.)` : ""}`}</strong>
        <span>${m.away ? esc(clubNameById(m.away)) : "exempt"}</span>
        ${m.winner && m.hg === null ? `<small>${esc(clubNameById(m.winner))} exempté</small>` : ""}
      </div>`).join("")}
      </div>`).join("")}
  </section>`;
}

function internationalCompetitionHtml(comp) {
  if (!comp) return "";
  const myNations = new Set((career.squad || []).map((pl) => pl.nat).filter(Boolean));
  const status = comp.winner ? `🏆 Vainqueur : ${esc(comp.winner)}`
    : comp.status === "convocations" ? "📋 Convocations envoyées : tes sélectionnés sont partis, le tournoi se joue cet été."
    : comp.status === "terminee" ? "Tournoi terminé."
    : `À venir : ${esc(comp.start)} → ${esc(comp.end)}.`;
  return `<section class="card">
    <h2 style="margin-top:0">${compTitleHtml(comp.slug, comp.nom, 56)}</h2>
    <p class="club-meta">${comp.participants.length} nations · ${esc(comp.start)} → ${esc(comp.end)} ·
    élimination directe simulée selon la force et la forme des sélections. Équipes nationales inutilisables : tu subis les convocations, l'indisponibilité et l'humeur au retour.</p>
    <p><strong>${status}</strong></p>
    <p class="club-meta">Participants : ${comp.participants.map((n) =>
      myNations.has(n) ? `<strong>${esc(n)}</strong>` : esc(n)).join(" · ")}</p>
    ${comp.rounds.map((round) => `
      <h3>${esc(round.label)}</h3>
      <div class="bracket">
      ${round.matches.map((m) => `<div class="bracket-match${myNations.has(m.home) || myNations.has(m.away) ? " mine" : ""}">
        <span>${m.home ? esc(m.home) : "—"}</span>
        <strong>${m.hg === null ? "vs" : `${m.hg}–${m.ag}${m.pens ? ` (${m.pens[0]}–${m.pens[1]} t.a.b.)` : ""}`}</strong>
        <span>${m.away ? esc(m.away) : "exempt"}</span>
        ${m.winner && m.hg === null ? `<small>${esc(m.winner)} exempté</small>` : ""}
      </div>`).join("")}
      </div>`).join("")}
  </section>`;
}

function selectionRecordHtml(sel) {
  return `<div class="selection-row">
    <strong>🌍 ${esc(sel.playerName)}</strong> — ${esc(sel.nation)}
    <br><small class="club-meta">${esc(sel.eventName || "Sélection")} · indisponible du ${esc(sel.unavailableFrom || sel.start || "")} au ${esc(sel.unavailableUntil || sel.end || "")}
    ${sel.stage ? ` · parcours : ${esc(sel.stage)}` : ""}
    ${sel.status === "en sélection" ? " · ⏳ en sélection" : sel.moodLabel ? ` · humeur au retour : ${esc(sel.moodLabel)}` : ""}
    ${sel.injured ? " · 🚑 revenu blessé" : ""}
    ${sel.nationResults && sel.nationResults.length ? `<br>${sel.nationResults.map(esc).join(" · ")}` : ""}</small>
  </div>`;
}


/* ---------- Rythme mensuel & cérémonie (étape 9) ---------- */
// Tous les 5 matchs, un mois passe (simulés compris) : buteurs
// actualisés, joueur / jeune joueur / entraîneur du mois.
async function ensureMonthlyAwards() {
  if (!career || !career.world || career.world.round < ROUNDS_PER_MONTH) return 0;
  const mod = await ensurePlayers();
  if (!mod) return 0;
  const added = ensureMonthlyAwardsData(career, mod);
  if (added) await persist();
  return added;
}
function monthProgressHtml() {
  const round = career.world.round;
  const month = monthOfRound(Math.max(1, round));
  const next = nextCeremonyRound(round);
  return `📅 <strong>${esc(month.nom)}</strong> · mois ${month.numero} de la saison
    (journées ${month.fromRound}–${month.toRound}) · journée <strong>${round}</strong> ·
    🎉 prochaine cérémonie dans <strong>${next - round} match${next - round > 1 ? "s" : ""}</strong>
    (journée ${next})`;
}
function awardPlayerHtml(mod, award, entry, title, icon) {
  if (!entry) return "";
  const found = clubAnywhere(entry.clubId);
  const club = found ? found.club : { nom: "", couleur: "#0066ff" };
  const leagueId = currentLeagueOfClub(entry.clubId)?.id || award.leagueId;
  ensurePortraitAtlas(leagueId, () => {
    if (location.hash.startsWith("#/ceremonie")) render();
  });
  return `<section class="card award-card">
    <p class="award-title">${icon} ${esc(title)}</p>
    <div class="club-head">
      ${playerAvatarHtml(entry, club, leagueId, 96)}
      <div><strong style="font-size:1.25rem">${esc(entry.name)}</strong>
      <div class="club-meta">${esc(club.nom)}${entry.age ? ` · ${entry.age} ans` : ""}${entry.nat ? ` · ${esc(entry.nat)}` : ""}<br>
      ⚽ <strong>${entry.goals} but${entry.goals > 1 ? "s" : ""}</strong> sur le mois</div></div>
      ${found ? dataCrestHtml(club, 56) : ""}
    </div>
  </section>`;
}
function topScorersHtml(award, kind) {
  const entries = award ? (kind === "assists" ? award.topAssists : award.topScorers) : null;
  if (!entries || !entries.length) return "";
  return `<section class="card club-list">
    ${entries.map((sc, i) => {
      const found = clubAnywhere(sc.clubId);
      return `<div class="player-row static">
        <span class="standing-rank"><strong>${i + 1}</strong></span>
        ${found ? dataCrestHtml(found.club, 36) : ""}
        <span class="club-info"><strong>${esc(sc.name)}</strong>
        <small>${found ? esc(found.club.nom) : ""}${sc.age ? ` · ${sc.age} ans` : ""}</small></span>
        <span class="money">${kind === "assists" ? `${sc.assists} 🎯` : `${sc.goals} ⚽`}</span>
      </div>`;
    }).join("")}
  </section>`;
}
async function viewCeremony() {
  if (!career) { viewNeedCareer("🎉 Cérémonie du mois", "Tous les 5 matchs, un mois passe dans ta carrière : meilleurs buteurs actualisés et récompenses du mois."); return; }
  ensureWorld();
  app.innerHTML = `<h1>🎉 Cérémonie du mois</h1>
    <section class="card empty">⏳ Préparation de la cérémonie…</section>`;
  const mod = await ensurePlayers();
  if (!location.hash.startsWith("#/ceremonie")) return;
  await ensureMonthlyAwards();
  if (!location.hash.startsWith("#/ceremonie")) return;
  const awards = [...(career.world.monthlyAwards || [])]
    .sort((a, b) => a.season - b.season || a.round - b.round);
  const latest = awards[awards.length - 1];
  const history = awards.slice(0, -1).reverse();
  app.innerHTML = `
    <h1>🎉 Cérémonie du mois</h1>
    <p class="lead">${monthProgressHtml()}<br>
    Tous les ${ROUNDS_PER_MONTH} matchs joués, un mois passe dans le monde — matchs simulés compris.
    Le classement des buteurs de ton championnat est alors actualisé, et les récompenses du mois sont remises.</p>
    ${latest ? `
    <h2>🏆 ${esc(latest.monthNom)} · saison ${esc(seasonLabel({ ...career, season: latest.season }))}</h2>
    <p class="club-meta">Championnat : ${esc(latest.leagueNom)} · cérémonie à la journée ${latest.round}</p>
    ${awardPlayerHtml(mod, latest, latest.player, "Joueur du mois", "⭐")}
    ${awardPlayerHtml(mod, latest, latest.young, "Jeune joueur du mois (21 ans et moins)", "🌱")}
    ${latest.coach ? `<section class="card award-card">
      <p class="award-title">🧠 Entraîneur du mois</p>
      <div class="club-head">
        ${latest.coach.coachId && findCoach(latest.coach.coachId)
          ? coachAvatarHtml(findCoach(latest.coach.coachId), 96) : ""}
        <div><strong style="font-size:1.25rem">${esc(latest.coach.coachNom)}</strong>
        <div class="club-meta">${esc(clubNameById(latest.coach.clubId))}<br>
        ${latest.coach.points} pts sur le mois · ${latest.coach.wins} victoire${latest.coach.wins > 1 ? "s" : ""} ·
        ${latest.coach.gf} buts marqués, ${latest.coach.ga} encaissés</div></div>
        ${clubAnywhere(latest.coach.clubId) ? dataCrestHtml(clubAnywhere(latest.coach.clubId).club, 56) : ""}
      </div>
    </section>` : ""}
    <h2>⚽ Top 20 des buteurs — actualisé à la journée ${latest.round}</h2>
    ${topScorersHtml(latest)}
    <h2>🎯 Top 20 des passeurs — actualisé à la journée ${latest.round}</h2>
    ${topScorersHtml(latest, "assists")}
    <p class="club-meta">Prochaine actualisation à la journée ${nextCeremonyRound(career.world.round)},
    à la fin de ton ${nextCeremonyRound(career.world.round) - career.world.round}e prochain match.</p>`
    : `<section class="card empty">Pas encore de cérémonie : la première aura lieu à la journée
       ${ROUNDS_PER_MONTH}, après ton ${ROUNDS_PER_MONTH}e match. Encore
       <strong>${ROUNDS_PER_MONTH - career.world.round} match${ROUNDS_PER_MONTH - career.world.round > 1 ? "s" : ""}</strong> à jouer.</section>`}
    ${history.length ? `<h2>🏛️ Lauréats des mois passés</h2>
    <section class="card">${history.map((a) => `
      <p style="margin:8px 0"><strong>${esc(a.monthNom)}</strong>
      <small class="club-meta">saison ${esc(seasonLabel({ ...career, season: a.season }))} · journée ${a.round}</small><br>
      ⭐ ${a.player ? `${esc(a.player.name)} (${a.player.goals} ⚽)` : "—"} ·
      🌱 ${a.young ? esc(a.young.name) : "—"} ·
      🧠 ${a.coach ? esc(a.coach.coachNom) : "—"}</p>`).join("")}
    </section>` : ""}
    <div class="match-actions">
      <a class="btn btn-ghost btn-small" href="#/calendrier">📅 Mon calendrier</a>
      <a class="btn btn-ghost btn-small" href="#/monde">🌍 Monde vivant</a>
    </div>`;
}
// Fin de match : ton score, puis les scores finaux des autres
// équipes de ton championnat — dévoilés uniquement maintenant.
async function endMatchSheet(match) {
  ensureWorld();
  const world = career.world;
  const added = await ensureMonthlyAwards();
  const myLeagueId = career.club.clubId
    ? clubLeagueId(world, career.club.clubId) : null;
  const results = myLeagueId ? (world.lastResults[myLeagueId] || []) : [];
  const others = results.filter((m) => !m.mine);
  const pos = userLeaguePosition(career, LEAGUES);
  const ceremonyDue = world.round > 0 && world.round % ROUNDS_PER_MONTH === 0;
  const o = matchOutcome(match);
  openSheet("🏁 Fin du match", `
    <p class="lead" style="text-align:center;font-size:1.15rem">
      <strong>${esc(career.club.name)} ${match.scoreFor}–${match.scoreAgainst} ${esc(match.opponent)}</strong><br>
      ${o === "V" ? "Victoire ! 🎉" : o === "N" ? "Match nul" : "Défaite… on repart au travail"}
      ${match.scorers ? `<br>⚽ ${esc(match.scorers)}` : ""}</p>
    <p class="club-meta" style="text-align:center">${monthProgressHtml()}
      ${pos ? `<br>📊 Tu es <strong>${pos.rank}e</strong> de ton championnat (${pos.points} pts)` : ""}</p>
    ${others.length ? `<h3>📋 Les autres scores finaux de la journée ${world.round}</h3>
    <section class="card club-list">
      ${others.map((m) => `<div class="player-row static">
        <span class="club-info"><strong>${esc(clubNameById(m.h))}</strong></span>
        <span class="money">${m.hg}–${m.ag}</span>
        <span class="club-info" style="text-align:right"><strong>${esc(clubNameById(m.a))}</strong></span>
      </div>`).join("")}
    </section>
    <p class="club-meta">Scores finaux uniquement, dévoilés à la fin de ton match — comme dans My League, mais en mieux.</p>`
    : `<p class="club-meta">Pas d'autres résultats à dévoiler pour cette journée.</p>`}
    ${ceremonyDue ? `<p class="lead">🎉 <strong>Un mois vient de passer !</strong>
      Buteurs actualisés, joueur, jeune joueur et entraîneur du mois t'attendent.</p>
      <a class="btn btn-primary" href="#/ceremonie" id="end-ceremony">🎉 Voir la cérémonie du mois</a>` : ""}
    <a class="btn btn-ghost" href="#/monde" id="end-world">🌍 Classements et monde vivant</a>
    <button class="btn btn-ghost" id="end-close" type="button">Retour au calendrier</button>`);
  document.getElementById("end-close").addEventListener("click", closeSheet);
  for (const id of ["end-ceremony", "end-world"]) {
    const link = document.getElementById(id);
    if (link) link.addEventListener("click", closeSheet);
  }
  void added;
}

function viewWorld(param) {
  if (!career) { viewNeedCareer("🌍 Monde vivant", "Classements, coupes, Europe et sélections simulées en même temps que ta saison : tout démarre avec ta carrière."); return; }
  ensureWorld();
  ensureMonthlyAwards().then((added) => {
    if (added && location.hash.startsWith("#/monde")) render();
  });
  const world = career.world;
  if (!worldFilter.leagueId) {
    worldFilter.leagueId = (career.club.clubId && clubLeagueId(world, career.club.clubId)) || LEAGUES[0].id;
  }
  const league = findLeague(worldFilter.leagueId) || LEAGUES[0];
  const rows = standings(world, LEAGUES, league.id);
  const pair = LEAGUE_PAIRS.find((x) => x.d1 === league.id || x.d2 === league.id);
  const last = world.lastResults[league.id] || [];
  const comp = world.competitions.find((c) => c.id === worldFilter.competitionId) ||
    world.competitions.find((c) => c.id === "ldc");
  const intlComps = world.internationalCompetitions || [];
  const intlComp = intlComps.find((c) => c.id === worldFilter.intlId) ||
    intlComps.find((c) => c.status === "convocations") || intlComps[0] || null;
  const morale = teamMorale(career);
  const showSelections = param === "selections";
  app.innerHTML = `
    <h1>🌍 Monde vivant</h1>
    <p class="lead">Saison ${esc(seasonLabel(career))} · journée du monde <strong>${world.round}</strong> · ${monthProgressHtml()}.
    Chaque résultat que tu saisis à la fin de ton match fait jouer tous les championnats en même temps,
    et c'est seulement là que leurs scores finaux se dévoilent.
    Les coupes et l'Europe sont simulées selon la force et la forme : tu n'as aucun pouvoir dessus.</p>
    ${worldSummaryHtml()}
    <h2>📊 Classements</h2>
    <div class="field"><label for="world-league">Championnat</label>
      <select id="world-league">
        ${[1, 2].map((div) => `<optgroup label="${div === 1 ? "Premières divisions" : "Deuxièmes divisions"}">
          ${leaguesByDivision(div).map((l) => `<option value="${l.id}"${l.id === league.id ? " selected" : ""}>${esc(l.nom)} — ${esc(l.pays)}</option>`).join("")}
        </optgroup>`).join("")}
      </select></div>
    <section class="card table-card">
      <h2 style="margin-top:0">${compTitleHtml(league.id, league.nom + (league.division === 2 ? " · D2" : ""), 52)}</h2>
      ${pair ? `<p class="club-meta">🔗 Liée à ${esc(findLeague(pair.d1 === league.id ? pair.d2 : pair.d1).nom)} :
        ${pair.count} montées/descentes en fin de saison${league.id === (career.club.clubId && clubLeagueId(world, career.club.clubId)) || pair.d1 === (career.club.clubId && clubLeagueId(world, career.club.clubId)) || pair.d2 === (career.club.clubId && clubLeagueId(world, career.club.clubId)) ? " — tu pourras modifier les promus de ton championnat au bilan" : ""}.</p>` : ""}
      <div class="standings">
        <div class="standing-row standing-head"><span>#</span><span>Club</span><span>J</span><span>Pts</span><span>Diff</span><span>Forme</span></div>
        ${rows.map((r) => `<div class="standing-row${r.clubId === career.club.clubId ? " mine" : ""}">
          <span>${r.rank}</span>
          <span class="standing-club">${dataCrestHtml(r.club, 28)}<strong>${esc(r.club.nom)}</strong></span>
          <span>${r.played}</span><span><strong>${r.points}</strong></span>
          <span>${r.gd > 0 ? "+" : ""}${r.gd}</span>
          <span class="form-mini">${[...r.form].map((o) => `<i class="badge badge-${o}">${o}</i>`).join("")}</span>
        </div>`).join("")}
      </div>
      ${last.length ? `<h3>Scores finaux de la journée ${world.round} (dévoilés à la fin de ton match)</h3>
        ${last.map((m) => `<p class="club-meta" style="margin:4px 0">${esc(clubNameById(m.h))} <strong>${m.hg}–${m.ag}</strong> ${esc(clubNameById(m.a))}${m.mine ? " · ton résultat saisi" : ""}</p>`).join("")}` : `<p class="club-meta">Aucune journée jouée : saisis ton premier résultat pour lancer le monde.</p>`}
    </section>
    ${(() => {
      const awards = [...(world.monthlyAwards || [])]
        .filter((a) => a.season === career.season)
        .sort((a, b) => a.round - b.round);
      const latest = awards[awards.length - 1];
      return `<h2>⚽ Top 20 des buteurs de ton championnat</h2>
      ${latest ? `<p class="club-meta">Actualisé à la journée ${latest.round} (${esc(latest.monthNom)}) ·
        prochaine actualisation à la journée ${nextCeremonyRound(world.round)}.</p>
        ${topScorersHtml(latest)}
        <h2>🎯 Top 20 des passeurs</h2>
        ${topScorersHtml(latest, "assists")}`
      : `<section class="card empty">Premier classement des buteurs à la journée ${ROUNDS_PER_MONTH},
         à la cérémonie du premier mois. Encore ${Math.max(0, ROUNDS_PER_MONTH - world.round)} match(s) à jouer.</section>`}
      <div class="match-actions"><a class="btn btn-ghost btn-small" href="#/ceremonie">🎉 Cérémonie du mois et lauréats</a></div>`;
    })()}
    <h2>🏆 Coupes & Europe simulées</h2>
    <div class="field"><label for="world-comp">Compétition</label>
      <select id="world-comp">
        <optgroup label="Europe">
          ${world.competitions.filter((c) => c.type === "europe").map((c) =>
            `<option value="${c.id}"${comp && c.id === comp.id ? " selected" : ""}>${esc(c.nom)}${c.winner ? ` — 🏆 ${esc(clubNameById(c.winner))}` : ""}</option>`).join("")}
        </optgroup>
        <optgroup label="Coupes nationales">
          ${world.competitions.filter((c) => c.type === "coupe").map((c) =>
            `<option value="${c.id}"${comp && c.id === comp.id ? " selected" : ""}>${esc(c.nom)}${c.winner ? ` — 🏆 ${esc(clubNameById(c.winner))}` : ""}</option>`).join("")}
        </optgroup>
      </select></div>
    ${competitionHtml(comp)}
    <h2 id="selections">🌍 Compétitions internationales & sélections</h2>
    <section class="card">
      <p class="lead" style="margin-top:0">Les équipes nationales sont là, mais inutilisables :
      Coupe du Monde, Euro, Copa América, CAN, Coupe d'Asie, Gold Cup et Ligue des Nations se jouent
      en simulé, aux dates de leur calendrier, comme les trêves FIFA de septembre, octobre, novembre, mars et juin.
      Pendant une trêve ou un tournoi, tes sélectionnés sont <strong>indisponibles</strong> pour tes amicaux
      ou autres matchs de club — surtout si ton petit club joue pendant que les sélections sont parties.
      Au retour, ils reviennent <strong>contents ou fâchés</strong> selon les résultats de leur équipe nationale :
      l'humeur pèse quelques journées sur le moral du vestiaire, les fans et la confiance.</p>
      <p class="club-meta">💭 Moral du vestiaire : <strong>${esc(morale.label)}</strong>${morale.players.length ? ` (${morale.value > 0 ? "+" : ""}${morale.value}) — ${morale.players.map((pl) => `${esc(pl.name)} ${esc(pl.moodLabel || "")}`).join(", ")}` : " — aucun sélectionné rentré avec une humeur marquée pour l'instant."}</p>
      <h3>📅 Calendrier international de la saison</h3>
      ${[...(world.internationalWindows || []), ...intlComps]
        .sort((a, b) => a.start.localeCompare(b.start))
        .map((e) => `<p style="margin:6px 0">${e.slug ? compLogoHtml(e.slug, e.nom, 30) : "🌍"}
          <strong>${esc(e.nom)}</strong> <small class="club-meta">${esc(e.start)} → ${esc(e.end)} ·
          ${e.winner ? `🏆 ${esc(e.winner)}` : e.status === "terminee" ? "terminé" : e.status === "convocations" ? "convocations envoyées" : "à venir"}</small></p>`).join("")}
      <p class="club-meta">${NATIONAL_TEAMS.length} équipes nationales créées, inutilisables en jeu.</p>
    </section>
    ${intlComps.length ? `<div class="field"><label for="world-intl">Compétition internationale</label>
      <select id="world-intl">
        ${intlComps.map((c) => `<option value="${c.id}"${intlComp && c.id === intlComp.id ? " selected" : ""}>${esc(c.nom)}${c.winner ? ` — 🏆 ${esc(c.winner)}` : ""}</option>`).join("")}
        ${(world.internationalHistory || []).map((c) => `<option value="hist:${c.id}"${worldFilter.intlId === `hist:${c.id}` ? " selected" : ""}>${esc(c.nom)} (saison passée) — 🏆 ${esc(c.winner || "")}</option>`).join("")}
      </select></div>
    ${worldFilter.intlId.startsWith("hist:")
      ? internationalCompetitionHtml((world.internationalHistory || [])
          .find((c) => `hist:${c.id}` === worldFilter.intlId))
      : internationalCompetitionHtml(intlComp)}` : ""}
    <section class="card">
      <h2 style="margin-top:0">📋 Tes sélectionnés</h2>
      ${world.selections.length ? world.selections.slice(0, 40).map(selectionRecordHtml).join("")
        : `<p class="club-meta">Aucun joueur de ton effectif sélectionné pour l'instant. Les premières convocations tombent à la trêve de septembre.</p>`}
    </section>
    <h2>📰 Nouvelles du monde</h2>
    <section class="card">
      ${world.news.length ? world.news.slice(0, 25).map((n) =>
        `<p style="margin:6px 0">${esc(n.icon)} ${esc(n.text)} <small class="club-meta">journée ${n.round}</small></p>`).join("")
        : `<p class="club-meta">Le monde attend ton premier résultat.</p>`}
    </section>
    ${world.history && world.history.length ? `<h2>🏛️ Palmarès des saisons passées</h2>
    <section class="card">${[...world.history].reverse().map((h) => `
      <p style="margin:6px 0"><strong>Saison ${esc(seasonLabel({ ...career, season: h.season }))}</strong>
      ${h.myRank ? ` · ton classement : ${h.myRank}e` : ""}${h.trophyAchieved ? " · 🏆 défi réussi" : ""}<br>
      <small class="club-meta">${h.europeWinners.map((w) => `${esc(w.nom)} : ${esc(clubNameById(w.winner))}`).join(" · ")}</small>
      ${(h.internationalWinners || []).length ? `<br><small class="club-meta">🌍 ${(h.internationalWinners || []).map((w) => `${esc(w.nom)} : ${esc(w.winner)}`).join(" · ")}</small>` : ""}</p>`).join("")}
    </section>` : ""}
    <p class="club-meta">Logos des compétitions${COMP_LOGO_COVERAGE ? ` (${COMP_LOGO_COVERAGE.found}/${COMP_LOGO_COVERAGE.total})` : ""} et des clubs : football-logos.cc / TheSportsDB · jeu fan gratuit et non commercial, non affilié à Konami, aux clubs ni aux fédérations. Les logos restent la propriété de leurs détenteurs.</p>`;
  document.getElementById("world-league").addEventListener("change", (e) => {
    worldFilter.leagueId = e.target.value; render();
  });
  document.getElementById("world-comp").addEventListener("change", (e) => {
    worldFilter.competitionId = e.target.value; render();
  });
  const intlSelect = document.getElementById("world-intl");
  if (intlSelect) intlSelect.addEventListener("change", (e) => {
    worldFilter.intlId = e.target.value; render();
  });
  if (showSelections) {
    document.getElementById("selections")?.scrollIntoView();
  }
}

let seasonReviewConfirmed = false;
let seasonValidateBusy = false;
async function viewSeasonReview() {
  if (!career) { viewNeedCareer("🏁 Bilan de saison", "Le bilan de fin de saison, les champions et les montées/descentes arrivent après 20 matchs joués dans ta carrière."); return; }
  ensureBudget();
  await ensureSquad();
  if (!location.hash.startsWith("#/bilan-saison")) return;
  ensureWorld();
  if (currentWindow().phase !== "fin" && !career.world.pendingReview) {
    app.innerHTML = `<h1>🏁 Bilan de saison</h1>
      <section class="card empty">Le bilan s'ouvrira en fin de saison, à 20 matchs joués
      (${playedThisSeason()}/20 pour l'instant). Le monde finira alors ses championnats,
      ses coupes et l'Europe, puis les montées/descentes seront proposées.</section>
      <a class="btn btn-primary" href="#/monde">🌍 Voir le monde vivant</a>`;
    return;
  }
  // Étape 9 : préparer le bilan termine le monde de façon irréversible.
  // On demande confirmation au lieu de le faire dès l'ouverture.
  if (!career.world.pendingReview && !seasonReviewConfirmed) {
    app.innerHTML = `<h1>🏁 Bilan de saison</h1>
      <section class="card">
        <p class="lead" style="margin-top:0">Prêt à terminer la saison ${esc(seasonLabel(career))} ?
        Le monde jouera ses dernières journées, ses coupes et l'Europe, puis les
        montées/descentes seront proposées. Après ça, les résultats et recrues
        supplémentaires ne compteront plus pour cette saison.</p>
        <button class="btn btn-primary" id="review-confirm" type="button">🏁 Terminer la saison et voir le bilan</button>
        <a class="btn btn-ghost" href="#/mercato">🔁 Pas encore, retour au mercato</a>
      </section>`;
    document.getElementById("review-confirm").addEventListener("click", () => {
      seasonReviewConfirmed = true; render();
    });
    return;
  }
  const review = prepareSeasonReview(career, LEAGUES);
  await persist();
  const myPair = review.pairs.find((x) =>
    x.d1 === review.myLeagueId || x.d2 === review.myLeagueId);
  const leagueName = (id) => findLeague(id)?.nom || id;
  app.innerHTML = `
    <h1>🏁 Bilan de la saison ${esc(seasonLabel(career))}</h1>
    <p class="lead">Le monde a fini de jouer : championnats, coupes et Europe sont terminés.
    ${review.myRank ? `Ton club termine <strong>${review.myRank}e</strong> de ${esc(leagueName(review.myLeagueId))}.` : ""}
    ${career.scenarioId === "defi" ? (review.trophyAchieved
      ? "🏆 <strong>Défi réussi : le trophée rêvé est là !</strong>"
      : "🏆 Le trophée rêvé n'est pas venu cette saison…") : ""}</p>
    <section class="card">
      <h2 style="margin-top:0">⭐ Europe</h2>
      ${review.europeWinners.map((w) => `<p class="trophy-row">${compLogoHtml(w.id, w.nom, 40)}<span>${esc(w.nom)} : <strong>${esc(clubNameById(w.winner))}</strong></span></p>`).join("")}
      <h2>🥇 Coupes nationales</h2>
      ${review.cupWinners.map((w) => `<p class="trophy-row">${compLogoHtml(w.id, w.nom, 40)}<span>${esc(w.nom)} : <strong>${esc(clubNameById(w.winner))}</strong></span></p>`).join("")}
      ${(review.internationalWinners || []).length ? `<h2>🌍 Compétitions internationales</h2>
      ${review.internationalWinners.map((w) => `<p class="trophy-row">${compLogoHtml(w.slug, w.nom, 44)}<span>${esc(w.nom)} : <strong>${esc(w.winner)}</strong></span></p>`).join("")}
      ${(review.selectionReturns || []).length ? `<h3>💭 Retours de sélection</h3>
      ${review.selectionReturns.map(selectionRecordHtml).join("")}` : ""}` : ""}
    </section>
    <section class="card">
      <h2 style="margin-top:0">🏆 Champions</h2>
      ${Object.entries(review.champions).map(([lid, cid]) =>
        `<p class="trophy-row">${compLogoHtml(lid, leagueName(lid), 40)}<span>${esc(leagueName(lid))} : <strong>${esc(clubNameById(cid))}</strong></span></p>`).join("")}
    </section>
    <h2>⬆️⬇️ Montées et descentes</h2>
    ${review.pairs.map((pair) => `<section class="card">
      <strong>${esc(leagueName(pair.d1))} ↔ ${esc(leagueName(pair.d2))}</strong>
      <p class="club-meta" style="margin:8px 0">⬆️ Promus proposés : ${pair.promoted.map((id) => esc(clubNameById(id))).join(", ")}<br>
      ⬇️ Relégués : ${pair.relegated.map((id) => esc(clubNameById(id))).join(", ")}</p>
      ${myPair && pair.d1 === myPair.d1 ? `
        <p><strong>✏️ Ton championnat : choisis les ${pair.count} équipes qui montent</strong>
        <br><small class="club-meta">Coche exactement ${pair.count} clubs parmi les candidats de ${esc(leagueName(pair.d2))}.</small></p>
        ${pair.candidates.map((id) => `<label class="check-row">
          <input type="checkbox" data-promoted="${esc(id)}" ${pair.promoted.includes(id) ? "checked" : ""}>
          ${dataCrestHtml(clubAnywhere(id).club, 32)}<span>${esc(clubNameById(id))}</span>
        </label>`).join("")}` : ""}
    </section>`).join("")}
    <button class="btn btn-primary" id="validate-season" type="button">✅ Valider et commencer la nouvelle saison</button>
    <a class="btn btn-ghost" href="#/mercato">🔁 Retour au mercato</a>
    <p class="club-meta">Validation : compositions D1/D2 mises à jour et sauvegardées, nouvelle enveloppe en euros,
    missions renouvelées, joueurs +1 an, qualifications européennes selon les classements finaux.</p>`;
  document.getElementById("validate-season").addEventListener("click", async (ev) => {
    // Étape 9 : anti double-tap (une saison sautée sinon).
    if (seasonValidateBusy) return;
    seasonValidateBusy = true;
    ev.currentTarget.disabled = true;
    let promotedOverride = null;
    if (myPair) {
      promotedOverride = [...app.querySelectorAll("[data-promoted]:checked")]
        .map((x) => x.dataset.promoted);
      if (promotedOverride.length !== myPair.count) {
        showToast(`Choisis exactement ${myPair.count} équipes promues`);
        seasonValidateBusy = false;
        document.getElementById("validate-season").disabled = false;
        return;
      }
    }
    const m = career.mercato;
    const confidence = evaluateMissions(career).confidence;
    const { club: myClub, league: myLeague } = myClubInfo();
    const envelope = seasonEnvelopeEUR(myClub, myLeague, confidence,
      findScenario(career.scenarioId).budgetFactor);
    const result = applySeasonReview(career, LEAGUES, promotedOverride);
    m.budgetEUR = (m.budgetEUR || 0) + envelope;
    m.seasonStartPlayed = playedTotal();
    career.squad.forEach((pl) => {
      if (pl.age) pl.age += 1;
      pl.transferListed = false;
      // Fatigue et humeur des tournois d'été survivent à la préparation :
      // elles s'estompent pendant les premières journées.
      pl.fatigue = Math.min(pl.fatigue || 0, 25);
      if (!(pl.unavailableSeason >= career.season)) pl.injuredUntilRound = null;
    });
    m.negotiations = {};
    m.offers = m.offers.filter((o) => o.status !== "pending");
    m.events = m.events.filter((e) => e.status !== "pending");
    m.unavailableKeys = [];
    m.protectedPlayerKey = null;
    m.ownerTargetPos = null;
    m.fanPromisePos = null;
    m.fans = Math.round(m.fans + (55 - m.fans) * 0.3);
    renewMissions(career);
    seasonReviewConfirmed = false;
    seasonValidateBusy = false;
    await persist();
    showToast(`🏁 Nouvelle saison ! Enveloppe reçue : ${formatEUR(envelope)}${result && result.newLeagueId ? ` · ${leagueName(result.newLeagueId)}` : ""}`);
    location.hash = "#/monde";
    render();
  });
}

/* ---------- Routage ---------- */
const routes = {
  accueil: viewHome,
  nouvelle: viewCreate,
  calendrier: viewCalendar,
  ligues: viewLeagues,
  joueurs: viewPlayers,
  mercato: viewMercato,
  monde: viewWorld,
  ceremonie: viewCeremony,
  "bilan-saison": viewSeasonReview,
  "mon-effectif": viewMySquad,
  effectif: viewSquad,
  entraineurs: viewCoaches,
  missions: viewMissions,
  stats: viewStats,
  reglages: viewSettings,
};

let lastRouteKey = null;
function render() {
  const [name, param] = (location.hash.replace("#/", "") || "accueil").split("?");
  if (!routes[name]) {
    // Étape 9 : route inconnue expliquée au lieu d'un accueil silencieux.
    showToast("Écran introuvable, retour à l'accueil");
    location.hash = "#/accueil";
    return;
  }
  const routeKey = `${name}?${param || ""}`;
  const sameScreen = routeKey === lastRouteKey;
  const scrollY = window.scrollY;
  // Étape 9 : un re-rendu du même écran (atlas qui arrive) ne doit pas
  // effacer un formulaire en cours de saisie. On capture les champs
  // et le focus, on les restaure après le rendu synchrone.
  let savedFields = null, savedFocus = null;
  if (sameScreen) {
    savedFields = [...app.querySelectorAll("input[id], select[id], textarea[id]")]
      .map((el) => [el.id, el.type === "checkbox" ? el.checked : el.value]);
    if (document.activeElement && app.contains(document.activeElement)) {
      savedFocus = document.activeElement.id || null;
    }
  }
  routes[name](param);
  if (savedFields) {
    for (const [id, value] of savedFields) {
      const el = document.getElementById(id);
      if (!el || !app.contains(el)) continue;
      if (el.type === "checkbox") el.checked = value;
      else if (el.value !== value && document.activeElement !== el) el.value = value;
      else if (savedFocus === id) el.value = value;
    }
    if (savedFocus) {
      const el = document.getElementById(savedFocus);
      if (el && app.contains(el)) el.focus({ preventScroll: true });
    }
  }
  const activeRoute = { effectif: "ligues", "bilan-saison": "mercato" }[name] || name;
  menu.querySelectorAll("a").forEach((a) =>
    a.classList.toggle("active", a.dataset.route === activeRoute));
  if (!sameScreen) {
    menu.hidden = true;
    menuButton.setAttribute("aria-expanded", "false");
    if (name === "monde" && param === "selections") {
      // Ancre Sélections : après le rendu, pas avant (étape 9).
      document.getElementById("selections")?.scrollIntoView();
    } else {
      window.scrollTo(0, 0);
    }
  } else if (scrollY > 0) {
    // Re-rendu du même écran (atlas prêt, recherche, action) : on ne
    // renvoie pas Dawells en haut de page ni ne ferme son menu.
    window.scrollTo(0, scrollY);
  }
  lastRouteKey = routeKey;
}

menuButton.addEventListener("click", () => {
  menu.hidden = !menu.hidden;
  menuButton.setAttribute("aria-expanded", String(!menu.hidden));
});
window.addEventListener("hashchange", render);

(async () => {
  career = await loadCareer();
  if (career) {
    // Migration : si des matchs sont déjà joués sans effectif initialisé,
    // on l'initialise avant de synchroniser le monde (sélections).
    if (!career.mercato.squadInitialized && playedThisSeason() > 0) {
      await ensureSquad();
    }
    const changed = ensureBudget() || ensureWorld();
    if (changed) await persist();
  }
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
