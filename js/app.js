// iFutiball — interface : accueil, création de carrière, ligues eFootball,
// mon calendrier, saisie des résultats, statistiques, réglages.
// Filet joueur (lot A) : PREMIER import, évalué avant tous les
// autres modules — il installe le journal d'erreurs global dès le
// démarrage (voir js/error-journal.js pour la politique d'écran).
import { installErrorJournal, recordError, setErrorPhase, getErrorPhase,
  showFatalErrorScreen } from "./error-journal.js";
// Plein écran exact (v43, Dawells) : verrou d'agrandissement
// désactivable dans Réglages, appliqué avant le premier rendu
// (le script inline d'index.html a déjà posé la classe).
import { initDisplayMode } from "./display-mode.js";
initDisplayMode();
import {
  CLUB_COLORS, CLUB_SUGGESTIONS, DIFFICULTIES,
  createCareer, createMatch, computeStats, matchOutcome,
  nextMatch, seasonLabel, sortMatches, initialsFromName,
  evaluateMissions, missionLabel, renewMissions, SCENARIOS, TROPHY_TARGETS, findScenario,
} from "./model.js";
import { PATHS, COACHES, PLAYSTYLES, MANAGER_FORMATIONS, MANAGER_PHILOSOPHIES, findPath, findCoach as findBaseCoach, playstyleLabel, coachProfile, coachCurrentClub, coachReputation, reputationLabel, coachPhilosophy, coachBaseStyles, filterCoaches as filterBaseCoaches, searchCoaches as searchBaseCoaches, createCustomManager, sanitizeCustomManagers, coachFromProfile } from "./data-coaches.js";
import { generateDeletionCode, deletionCodeMatches } from "./deletion-code.js";
import { loadCareer, saveCareer, deleteCareer, exportCareerJson, parseImportedCareer,
  parseImportedBundle,
  loadCustomPortraits, saveCustomPortrait, deleteCustomPortrait,
  replaceCustomPortraits, parseImportedPortraits,
  loadCustomManagers, saveCustomManagers, parseImportedCustomManagers } from "./store.js";
import { LEAGUES, findLeague, findClub, searchClubs, starsLabel, totalClubs, leaguesByDivision } from "./data-leagues.js";
// Refonte FM (Dawells, 2026-12-22) : rubriques horizontales +
// « Bientôt disponible » automatique, module pur sans DOM.
import { NAV_SECTIONS, navItemIsSoon, navSectionForRoute, navItemHref, navSectionEntryItem } from "./navigation.js";
// Déjà dans la fermeture statique via store.js : aucun octet de
// démarrage en plus, sert aux sauvegardes automatiques (lot A).
import { buildExportPayload } from "./data-transfer.js";

// Filet joueur : callbacks du journal global. Erreur bénigne ou
// d'arrière-plan = toast doux (une fois par 30 s max), jamais
// d'écran bloquant ; écran d'erreur seulement si l'app est cassée
// (démarrage/rendu), décidé dans error-journal.js.
let lastSoftErrorToastAt = 0;
installErrorJournal({
  onHome: () => { location.hash = "#/accueil"; render(); },
  onSoftError: () => {
    const now = Date.now();
    if (now - lastSoftErrorToastAt < 30000) return;
    lastSoftErrorToastAt = now;
    try {
      showToast("⚠️ Petit souci noté dans Réglages → Sécurité & journal. Ta carrière est intacte.");
    } catch (_) { /* toast pas encore prêt */ }
  },
});
// v17 découpage (demande Dawells : « créer un fichier pour alléger les
// charges de chaque fichier ») : les gros modules de logique et les
// écrans sont chargés à la demande. L'accueil ne charge que le socle
// (modèle, ligues, entraîneurs, sauvegarde) ; mercato/monde/vestiaire/
// cérémonie arrivent quand on ouvre l'écran, ou au repos après
// l'accueil pour les résumés. Bindings mutables assignés par
// ensureLogic(), exportés pour les modules d'écran.
export let formatEUR, clubBudgetEUR, startingBudgetEUR, seasonEnvelopeEUR, playerValueEUR, askingPriceEUR, isStar, windowState, windowId, evaluateOffer, analyzeSquad, directionPriority, generateIncomingOffers, generateEvents, applyEventChoice, MAX_NEGOTIATION_ROUNDS, collectionFeeEUR, affordableStaffTargets, createWorld, advanceWorldDay, adjustWorldUserResult, prepareSeasonReview, applySeasonReview, standings, clubLeagueId, userLeaguePosition, ensureRealLeagueData, realLeagueStatus, setRealLeagueScore, restoreRealLeagueFixtures, standingsAdjustmentWindow, applyStandingsAdjustment, cancelStandingsAdjustment, saveRealScorers, NATIONAL_TEAMS, LEAGUE_PAIRS, ensureInternationalWorld, teamMorale, nextInternationalEvent, internationalClashForMatch, monthOfRound, nextCeremonyRound, ROUNDS_PER_MONTH, ensureMonthlyAwardsData, computeScorers, parseScorersText, COACH_STYLES_TERRAIN, COACH_STYLES_HORS, SUB_TACTICS, SUB_PHILOSOPHIES, findStyleTerrain, findStyleHors, findSubTactic, findSubPhilosophy, coachStyleModifiers, playerMatchesStyle, playerMatchesCoachProfile, styleRecruitmentBonus, suggestedShirt, shirtCoherence, validateDossards, OWNER_TYPES, findOwnerType, defaultOwners, ownerObjectives, updateOwnerPatience, contractDemandsDefault, evaluateContract, applyCoachVote, applyRoleChoices, jealousyAfterMatch, mortPool, gateReceiptsEUR, gpCostForCollection, directionShirtChangeDecision, pickBalanced23;
// Étape 11 : les camps vivants (presse, direction, fans), module
// chargé à la demande comme les autres logiques, rien au démarrage.
export let ensureCamps, campsAfterMatch, campsBeforeMatch, buildConference, applyConferenceAnswers, applyCampDecision, blockProgress, mediaCredibility, journalistForMedia, FAN_ARCHETYPES, JOURNALIST_STYLES;
// Étape 12 : calendrier facile, pré-saison simulée, cérémonies de
// tirages. Module chargé à la demande, rien au démarrage.
export let buildLeagueFixtures, cleanUpcomingOrder, moveUpcomingMatch, searchSameLeague, ensurePreseasonData, competitionCeremony, computeAnnualAwards, SEASON_TARGET_MATCHES;
export let coachOfClub;
export let logicReady = false;
export let logicPromise = null;
export function ensureLogic() {
  if (logicReady) return Promise.resolve();
  if (!logicPromise) {
    logicPromise = Promise.all([
      import("./mercato.js"), import("./world.js"),
      import("./monthly.js"), import("./vestiaire.js"),
      import("./camps.js"), import("./calendrier.js"),
    ]).then(([mercato, world, monthly, vestiaire, camps, calendrier]) => {
      ({ formatEUR, clubBudgetEUR, startingBudgetEUR, seasonEnvelopeEUR,
        playerValueEUR, askingPriceEUR, isStar, windowState, windowId,
        evaluateOffer, analyzeSquad, directionPriority, generateIncomingOffers,
        generateEvents, applyEventChoice, MAX_NEGOTIATION_ROUNDS,
        collectionFeeEUR, affordableStaffTargets } = mercato);
      ({ createWorld, advanceWorldDay, adjustWorldUserResult,
        prepareSeasonReview, applySeasonReview, standings, clubLeagueId,
        userLeaguePosition, ensureRealLeagueData, realLeagueStatus,
        setRealLeagueScore, restoreRealLeagueFixtures,
        standingsAdjustmentWindow, applyStandingsAdjustment,
        cancelStandingsAdjustment, saveRealScorers,
        NATIONAL_TEAMS, LEAGUE_PAIRS,
        ensureInternationalWorld, teamMorale, nextInternationalEvent,
        internationalClashForMatch, monthOfRound, nextCeremonyRound,
        ROUNDS_PER_MONTH } = world);
      ({ ensureMonthlyAwardsData, computeScorers, parseScorersText,
        coachOfClub } = monthly);
      ({ COACH_STYLES_TERRAIN, COACH_STYLES_HORS, SUB_TACTICS, SUB_PHILOSOPHIES,
        findStyleTerrain, findStyleHors, findSubTactic, findSubPhilosophy,
        coachStyleModifiers, playerMatchesStyle, playerMatchesCoachProfile,
        styleRecruitmentBonus, suggestedShirt,
        shirtCoherence, validateDossards, OWNER_TYPES, findOwnerType, defaultOwners,
        ownerObjectives, updateOwnerPatience, contractDemandsDefault,
        evaluateContract, applyCoachVote, applyRoleChoices, jealousyAfterMatch,
        mortPool, gateReceiptsEUR, gpCostForCollection,
        directionShirtChangeDecision, pickBalanced23 } = vestiaire);
      ({ ensureCamps, campsAfterMatch, campsBeforeMatch, buildConference,
        applyConferenceAnswers, applyCampDecision, blockProgress,
        mediaCredibility, journalistForMedia, FAN_ARCHETYPES,
        JOURNALIST_STYLES } = camps);
      ({ buildLeagueFixtures, cleanUpcomingOrder, moveUpcomingMatch,
        searchSameLeague, ensurePreseason: ensurePreseasonData,
        competitionCeremony, computeAnnualAwards,
        SEASON_TARGET_MATCHES } = calendrier);
      logicReady = true;
    }).catch((err) => {
      // Un échec de chargement (réseau coupé au mauvais moment) ne
      // doit pas condamner la session : sans ce reset, la promesse
      // rejetée était resservie à chaque écran jusqu'au rechargement.
      logicPromise = null;
      throw err;
    });
  }
  return logicPromise;
}

// Atlas logos (2,67 Mo) et portraits coachs (312 Ko) : chargés
// PARESSEUSEMENT après le premier rendu (étape 7, retour Dawells :
// « ultra lent » sur Galaxy A15). Avant : importés statiquement et
// décodés base64 au démarrage, ~3 Mo bloquaient l'ouverture à chaque
// mise à jour. Maintenant l'accueil s'affiche d'abord (écussons
// générés en repli), puis les atlas arrivent en arrière-plan et
// l'écran se re-rend. Décodage base64 natif via fetch(data:) au lieu
// d'une boucle JS octet par octet sur le fil principal.
// v37 (Dawells, 2026-12-23 : « les données existent, type logo et
// visage, ça prend du temps ») : diagnostic — l'atlas logos unique
// faisait 2,67 Mo et arrivait EN DERNIER d'une file au repos
// (palmarès, compétitions, coachs, puis logos, chacun derrière un
// requestIdleCallback) ; chaque atlas prêt déclenchait en plus un
// re-rendu différé, annulé sur les écrans lourds. Résultat : écussons
// générés longtemps, puis apparition d'un coup.
// Correctif : atlas logos découpé par championnat
// (js/data-logos-<ligue>.js, ~90-215 Ko), chargement uniquement de
// ce qui approche de l'écran (IntersectionObserver), patch EN PLACE
// du placeholder aux mêmes dimensions (zéro saut, zéro re-rendu).
// Même traitement pour logos compétitions, portraits coachs, logos
// presse et portraits joueurs : rien ne charge hors écran.
export let LOGO_INDEX = {}, LOGO_COLS = 0, LOGO_ROWS = 0;
export let logoAtlasUrl = null;
export let logosReady = false;
export const logoAtlases = new Map(); // leagueId -> {url,cols,rows,index,ready}
export let COMP_LOGO_INDEX = {}, COMP_LOGO_COLS = 0, COMP_LOGO_ROWS = 0;
export let compLogoAtlasUrl = null;
export let compLogosReady = false;
export let COMP_LOGO_COVERAGE = null;
export let PRESSE_LOGO_INDEX = {}, PRESSE_LOGO_COLS = 0, PRESSE_LOGO_ROWS = 0;
export let presseLogoAtlasUrl = null;
export let presseLogosReady = false;
export let PRESSE_LOGO_COVERAGE = null;
let presseLogosPromise = null;
let compLogosPromise = null;
let coachPortraitsPromise = null;
export let CLUB_HONOURS = {};
export let PORTRAIT_INDEX = {}, PORTRAIT_COLS = 0, PORTRAIT_ROWS = 0;
export let portraitAtlasUrl = null;
export let portraitsReady = false;

export async function base64BlobUrl(base64) {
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
export function loadAtlasImage(url, onReady) {
  const img = new Image();
  img.onload = onReady;
  img.onerror = () => {};
  img.src = url;
}
// Conservé pour compatibilité (palmarès) : un re-rendu fusionné.
export let atlasRenderTimer = null;
export function scheduleAtlasRender(fn) {
  clearTimeout(atlasRenderTimer);
  atlasRenderTimer = setTimeout(() => {
    atlasRenderTimer = null;
    if (typeof document === "undefined") return;
    if (sheet && !sheet.hidden) return;
    const active = document.activeElement;
    if (active && /^(INPUT|SELECT|TEXTAREA)$/.test(active.tagName)) return;
    try { (fn || render)(); } catch { /* boot pas fini */ }
  }, 500);
}
// Pose un atlas sur un placeholder, mêmes dimensions : aucun saut.
function paintAtlas(el, url, cols, rows, index, px, py) {
  const col = index % cols;
  const row = Math.floor(index / cols);
  el.textContent = "";
  el.style.background = "";
  el.style.backgroundImage = `url(${url})`;
  el.style.backgroundSize = `${cols * px}px ${rows * (py || px)}px`;
  el.style.backgroundPosition = `${-col * px}px ${-row * (py || px)}px`;
  el.style.backgroundRepeat = "no-repeat";
}
export function patchCrestsInPlace(leagueId) {
  const atlas = logoAtlases.get(leagueId);
  if (!atlas || !atlas.ready || typeof document === "undefined") return 0;
  let patched = 0;
  document.querySelectorAll(`[data-crest-league="${leagueId}"]`).forEach((el) => {
    const index = atlas.index[el.dataset.crestId];
    const px = Number(el.dataset.crestSize) || 64;
    if (index === undefined) return;
    el.className = "crest crest-logo";
    paintAtlas(el, atlas.url, atlas.cols, atlas.rows, index, px);
    delete el.dataset.crestLeague; delete el.dataset.crestId; delete el.dataset.crestSize;
    patched++;
  });
  return patched;
}
export function ensureLogoAtlas(leagueId) {
  if (!leagueId || !/^[a-z0-9]+$/.test(leagueId)) return Promise.resolve(null);
  const existing = logoAtlases.get(leagueId);
  if (existing) {
    if (existing.ready) patchCrestsInPlace(leagueId);
    return existing.promise;
  }
  const entry = { url: null, cols: 0, rows: 0, index: {}, ready: false, promise: null };
  logoAtlases.set(leagueId, entry);
  entry.promise = (async () => {
    try {
      const mod = await import(`./data-logos-${leagueId}.js`);
      entry.index = mod.LOGO_INDEX || {}; entry.cols = mod.LOGO_COLS; entry.rows = mod.LOGO_ROWS;
      entry.url = await base64BlobUrl(mod.LOGO_ATLAS);
      await new Promise((resolve) => loadAtlasImage(entry.url, resolve));
      entry.ready = true; logosReady = true;
      patchCrestsInPlace(leagueId);
    } catch { logoAtlases.delete(leagueId); }
    return entry;
  })();
  return entry.promise;
}
export async function initLogos(leagueId) {
  // Ancien point d'entrée : ne charge plus l'atlas géant, seulement
  // le championnat demandé (ou celui de la carrière).
  const target = leagueId || (career && career.club && career.club.leagueId);
  if (target) return ensureLogoAtlas(target);
  return null;
}
export function patchCoachPortraitsInPlace() {
  if (!portraitsReady || !portraitAtlasUrl || typeof document === "undefined") return 0;
  let patched = 0;
  document.querySelectorAll("[data-coach-portrait]").forEach((el) => {
    const index = PORTRAIT_INDEX[el.dataset.coachPortrait];
    const px = Number(el.dataset.coachSize) || 64;
    if (index === undefined) return;
    el.className = "crest coach-avatar coach-portrait";
    paintAtlas(el, portraitAtlasUrl, PORTRAIT_COLS, PORTRAIT_ROWS, index, px);
    el.removeAttribute("aria-hidden"); el.setAttribute("role", "img");
    if (el.dataset.coachName) el.setAttribute("aria-label", `Portrait de ${el.dataset.coachName}`);
    delete el.dataset.coachPortrait; delete el.dataset.coachSize; delete el.dataset.coachName;
    patched++;
  });
  return patched;
}
export function initCoachPortraits() {
  if (!coachPortraitsPromise) {
    coachPortraitsPromise = (async () => {
      try {
        const mod = await import("./data-coach-portraits.js");
        PORTRAIT_INDEX = mod.PORTRAIT_INDEX; PORTRAIT_COLS = mod.PORTRAIT_COLS; PORTRAIT_ROWS = mod.PORTRAIT_ROWS;
        portraitAtlasUrl = await base64BlobUrl(mod.PORTRAIT_ATLAS);
        await new Promise((resolve) => loadAtlasImage(portraitAtlasUrl, resolve));
        portraitsReady = true;
        patchCoachPortraitsInPlace();
      } catch { portraitsReady = false; coachPortraitsPromise = null; }
    })();
  }
  return coachPortraitsPromise;
}
export function patchCompLogosInPlace() {
  if (!compLogosReady || !compLogoAtlasUrl || typeof document === "undefined") return 0;
  let patched = 0;
  document.querySelectorAll("[data-comp-logo]").forEach((el) => {
    const index = COMP_LOGO_INDEX[el.dataset.compLogo];
    const px = Number(el.dataset.compSize) || 48;
    if (index === undefined) return;
    el.className = "crest crest-logo comp-logo";
    paintAtlas(el, compLogoAtlasUrl, COMP_LOGO_COLS, COMP_LOGO_ROWS, index, px);
    el.removeAttribute("aria-hidden"); el.setAttribute("role", "img");
    if (el.dataset.compName) el.setAttribute("aria-label", `Logo ${el.dataset.compName}`);
    delete el.dataset.compLogo; delete el.dataset.compSize; delete el.dataset.compName;
    patched++;
  });
  return patched;
}
export function initCompetitionLogos() {
  if (!compLogosPromise) {
    compLogosPromise = (async () => {
      try {
        const mod = await import("./data-competition-logos-v2.js");
        COMP_LOGO_INDEX = mod.COMP_LOGO_INDEX || {};
        COMP_LOGO_COLS = mod.COMP_LOGO_COLS || 0;
        COMP_LOGO_ROWS = mod.COMP_LOGO_ROWS || 0;
        COMP_LOGO_COVERAGE = mod.COMP_LOGO_COVERAGE || null;
        compLogoAtlasUrl = await base64BlobUrl(mod.COMP_LOGO_ATLAS);
        await new Promise((resolve) => loadAtlasImage(compLogoAtlasUrl, resolve));
        compLogosReady = true;
        patchCompLogosInPlace();
      } catch { compLogosReady = false; compLogosPromise = null; }
    })();
  }
  return compLogosPromise;
}
export function patchPresseLogosInPlace() {
  if (!presseLogosReady || !presseLogoAtlasUrl || typeof document === "undefined") return 0;
  let patched = 0;
  document.querySelectorAll("[data-presse-logo]").forEach((el) => {
    const index = PRESSE_LOGO_INDEX[el.dataset.presseLogo];
    const w = Number(el.dataset.presseSize) || 112;
    if (index === undefined) return;
    el.className = "presse-logo";
    paintAtlas(el, presseLogoAtlasUrl, PRESSE_LOGO_COLS, PRESSE_LOGO_ROWS, index, w, Math.round(w / 2));
    el.removeAttribute("aria-hidden"); el.setAttribute("role", "img");
    if (el.dataset.presseName) el.setAttribute("aria-label", `Logo ${el.dataset.presseName}`);
    delete el.dataset.presseLogo; delete el.dataset.presseSize; delete el.dataset.presseName;
    patched++;
  });
  return patched;
}
// Presse : atlas chargé uniquement quand un logo presse approche de
// l'écran, jamais au démarrage.
export function initPresseLogos() {
  if (!presseLogosPromise) {
    presseLogosPromise = (async () => {
      try {
        const mod = await import("./data-presse-logos.js");
        PRESSE_LOGO_INDEX = mod.PRESSE_LOGO_INDEX || {};
        PRESSE_LOGO_COLS = mod.PRESSE_LOGO_COLS || 0;
        PRESSE_LOGO_ROWS = mod.PRESSE_LOGO_ROWS || 0;
        PRESSE_LOGO_COVERAGE = mod.PRESSE_LOGO_COVERAGE || null;
        presseLogoAtlasUrl = await base64BlobUrl(mod.PRESSE_LOGO_ATLAS);
        await new Promise((resolve) => loadAtlasImage(presseLogoAtlasUrl, resolve));
        presseLogosReady = true;
        patchPresseLogosInPlace();
      } catch { presseLogosReady = false; presseLogosPromise = null; }
    })();
  }
  return presseLogosPromise;
}
export async function initHonours() {
  try {
    const mod = await import("./data-honours.js");
    CLUB_HONOURS = mod.CLUB_HONOURS || {};
    scheduleAtlasRender();
  } catch { CLUB_HONOURS = {}; }
}
export function initAtlasesWhenIdle() {
  // v37 : plus aucune file d'atlas au repos. Seul le palmarès
  // (8 Ko, chiffres) charge au repos ; logos et visages arrivent
  // quand ils approchent de l'écran (scanLazyAssets).
  const step = () => { initHonours().catch(() => {}); };
  if (typeof window !== "undefined" && "requestIdleCallback" in window) {
    requestIdleCallback(step, { timeout: 3000 });
  } else setTimeout(step, 600);
}
// Observateur d'atlas : un placeholder ne déclenche son atlas que
// lorsqu'il approche du viewport (marge 400px). Le hors-écran ne
// coûte ni réseau ni décodage. Sans IntersectionObserver, repli :
// chargement immédiat (ancien comportement, jamais cassé).
let lazyAssetObserver = null;
export function triggerLazyAsset(el) {
  if (!el || !el.dataset) return;
  if (el.dataset.crestLeague) ensureLogoAtlas(el.dataset.crestLeague);
  else if (el.dataset.compLogo) initCompetitionLogos();
  else if (el.dataset.coachPortrait) initCoachPortraits();
  else if (el.dataset.presseLogo) initPresseLogos();
  else if (el.dataset.portraitLeague) ensurePortraitAtlas(el.dataset.portraitLeague);
}
export function scanLazyAssets(root) {
  if (typeof document === "undefined") return 0;
  const scope = root && root.querySelectorAll ? root : document;
  const els = scope.querySelectorAll(
    "[data-crest-league],[data-comp-logo],[data-coach-portrait],[data-presse-logo],[data-portrait-league]");
  if (!("IntersectionObserver" in window)) {
    els.forEach(triggerLazyAsset);
    return els.length;
  }
  if (!lazyAssetObserver) {
    lazyAssetObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          lazyAssetObserver.unobserve(entry.target);
          triggerLazyAsset(entry.target);
        }
      }
    }, { rootMargin: "400px 0px" });
  }
  els.forEach((el) => lazyAssetObserver.observe(el));
  return els.length;
}

export const app = document.getElementById("app");
export const fmNav = document.getElementById("fm-nav");
export const fmNavBar = document.getElementById("fm-nav-bar");
export const fmNavPanel = document.getElementById("fm-nav-panel");
export const fmSubnav = document.getElementById("fm-subnav");
export const fmNavBackdrop = document.getElementById("fm-nav-backdrop");
export const saveIndicator = document.getElementById("save-indicator");
export const sheet = document.getElementById("sheet");
export const sheetBackdrop = document.getElementById("sheet-backdrop");
export const sheetTitle = document.getElementById("sheet-title");
export const sheetBody = document.getElementById("sheet-body");
export const toast = document.getElementById("toast");

export let career = null;
export let toastTimer = null;
export let pendingClub = null; // club choisi depuis l'écran Ligues avant création
export let selectedLeagueId = null;
export let leaguesQuery = "";

// Étape 6 : base joueurs (Europe d'abord). Le fichier de données et les
// atlas de portraits sont chargés paresseusement, seulement quand un
// écran joueurs/effectif s'ouvre : l'ouverture de l'app reste légère.
export const PLAYER_LEAGUE_IDS = ["english", "spanish", "italian", "german", "ligue1",
  "portugal", "eredivisie", "scotland", "belgium", "turkey",
  "english2", "spanish2", "italian2", "french2"];
export let playersModule = null;
export let playersLoadError = false;
export const portraitAtlases = new Map(); // leagueId -> { url, cols, rows, ready }
export const portraitQueue = []; // v17 : un atlas portraits à la fois
export let portraitLoading = false;
export let customPortraits = {}; // clé joueur -> data URL (portrait mis par l'utilisateur)
export let customManagers = []; // managers créés par le joueur, verrouillés

// Les managers créés rejoignent la base au même niveau que les 64.
export function allCoaches() { return [...customManagers, ...COACHES]; }
export function findCoach(coachId) {
  return customManagers.find((c) => c.id === coachId) || findBaseCoach(coachId) ||
    (career && career.coachId === coachId ? coachFromProfile(career.managerProfile) : null);
}
export function coachesByPath(pathId) {
  return allCoaches().filter((c) => c.parcours.includes(pathId));
}
export function searchCoaches(query, limit = 30) {
  return searchBaseCoaches(query, limit, allCoaches());
}
export function filterCoaches(filters, leagues) {
  return filterBaseCoaches(filters, leagues, allCoaches());
}
export async function addCustomManager(input) {
  const manager = createCustomManager(input);
  const next = sanitizeCustomManagers([manager, ...customManagers]);
  const saved = await saveCustomManagers(next);
  if (!saved) throw new Error("Stockage indisponible");
  customManagers = saved;
  return customManagers.find((c) => c.id === manager.id) || manager;
}
export async function deleteCustomManager(coachId) {
  const next = customManagers.filter((c) => c.id !== coachId);
  const saved = await saveCustomManagers(next);
  if (!saved) return false;
  customManagers = saved;
  return true;
}
export function setCustomManagers(v) { customManagers = sanitizeCustomManagers(v); }
export const playersFilter = { q: "", pos: "", leagueId: "", clubId: "" };

export async function ensurePlayers() {
  if (playersModule) return playersModule;
  try {
    playersModule = await import("./data-players-v2.js");
    // Mercato réel : overlay des transferts confirmés déjà appliqués
    // à cette carrière, par-dessus la base statique.
    if (career && career.mercatoReel && playersModule.setRealTransferOverlay) {
      playersModule.setRealTransferOverlay(career.mercatoReel.moves || []);
    }
    playersLoadError = false;
    // v17 : construire l'index de recherche au repos, pas à la
    // première frappe au clavier dans le mercato.
    const warm = () => { try { playersModule.searchPlayers({ limit: 0 }); } catch { /* sans gravité */ } };
    if ("requestIdleCallback" in window) requestIdleCallback(warm, { timeout: 2000 });
    else setTimeout(warm, 300);
  } catch (_) {
    playersLoadError = true;
  }
  return playersModule;
}

// Correctif clignotement (Dawells, 2026-12-22) : quand un atlas de
// portraits arrive, on remplace les avatars « initiales » déjà à
// l'écran EN PLACE (même élément, même taille réservée), sans
// re-rendre l'écran. Avant, chaque atlas prêt déclenchait un render()
// complet du mercato/effectif/joueurs : fondu d'entrée rejoué +
// listes reconstruites, plusieurs fois de suite = clignotement.
// Les avatars en attente portent data-portrait-* (playerAvatarHtml).
export function patchPortraitsInPlace(leagueId) {
  const atlas = portraitAtlases.get(leagueId);
  if (!atlas || !atlas.ready || !atlas.url || typeof document === "undefined") return 0;
  let patched = 0;
  document.querySelectorAll(`[data-portrait-league="${leagueId}"]`).forEach((el) => {
    const index = Number(el.dataset.portraitIndex);
    const px = Number(el.dataset.portraitSize) || 52;
    if (!Number.isFinite(index) || !atlas.cols) return;
    const col = index % atlas.cols;
    const row = Math.floor(index / atlas.cols);
    el.textContent = "";
    el.classList.add("player-portrait");
    el.style.background = "";
    el.style.backgroundImage = `url(${atlas.url})`;
    el.style.backgroundSize = `${atlas.cols * px}px ${atlas.rows * px}px`;
    el.style.backgroundPosition = `${-col * px}px ${-row * px}px`;
    el.removeAttribute("aria-hidden");
    el.setAttribute("role", "img");
    if (el.dataset.portraitName) {
      el.setAttribute("aria-label", `Portrait de ${el.dataset.portraitName}`);
    }
    delete el.dataset.portraitLeague;
    delete el.dataset.portraitIndex;
    delete el.dataset.portraitSize;
    delete el.dataset.portraitName;
    patched++;
  });
  return patched;
}

export function ensurePortraitAtlas(leagueId, onReady) {
  if (!PLAYER_LEAGUE_IDS.includes(leagueId)) return;
  const existing = portraitAtlases.get(leagueId);
  if (existing) {
    if (existing.ready) { patchPortraitsInPlace(leagueId); if (onReady) onReady(); }
    else if (onReady) existing.waiters.push(onReady);
    return;
  }
  const entry = { url: null, cols: 0, rows: 0, ready: false, waiters: onReady ? [onReady] : [] };
  portraitAtlases.set(leagueId, entry);
  portraitQueue.push({ leagueId, entry });
  pumpPortraitQueue();
}
export function pumpPortraitQueue() {
  if (portraitLoading) return;
  const job = portraitQueue.shift();
  if (!job) return;
  portraitLoading = true;
  const done = () => { portraitLoading = false; pumpPortraitQueue(); };
  import(`./data-portraits-${job.leagueId}.js`).then(async (mod) => {
    job.entry.url = await base64BlobUrl(mod.ATLAS);
    job.entry.cols = mod.COLS;
    job.entry.rows = mod.ROWS;
    const img = new Image();
    img.onload = () => {
      job.entry.ready = true;
      patchPortraitsInPlace(job.leagueId);
      job.entry.waiters.splice(0).forEach((fn) => { try { fn(); } catch { /* écran parti */ } });
      done();
    };
    img.onerror = () => {
      // Échec : on oublie l'entrée pour qu'un prochain écran retente,
      // et on réveille les écrans en attente au lieu de les laisser
      // pendus (avant, l'atlas raté était caché pour la session).
      portraitAtlases.delete(job.leagueId);
      job.entry.waiters.splice(0).forEach((fn) => { try { fn(); } catch { /* écran parti */ } });
      done();
    };
    img.src = job.entry.url;
  }).catch(() => {
    portraitAtlases.delete(job.leagueId);
    job.entry.waiters.splice(0).forEach((fn) => { try { fn(); } catch { /* écran parti */ } });
    done();
  });
}

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// Couleur injectée dans un style inline : uniquement du #rrggbb.
// Une couleur de club/manager venue d'un import ou d'une ancienne
// sauvegarde ne doit pas pouvoir sortir de l'attribut style.
export const safeColor = (c, fallback = "#0066ff") =>
  /^#[0-9a-f]{6}$/i.test(String(c || "")) ? String(c) : fallback;

export function showToast(message) {
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 2600);
}

export let persistInFlight = null;
export let persistAgain = false;
export async function persist() {
  if (!career) return false;
  // v17 : fusionner les sauvegardes rapprochées (chaque action en
  // déclenchait une, JSON + IndexedDB + localStorage synchrones).
  if (persistInFlight) { persistAgain = true; return persistInFlight; }
  persistInFlight = (async () => {
    let ok = true;
    do {
      persistAgain = false;
      ok = await saveCareer(career);
    } while (persistAgain);
    const time = new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
    saveIndicator.textContent = ok ? `Sauvegardé ✓ ${time}` : "Sauvegarde impossible";
    return ok;
  })().finally(() => { persistInFlight = null; });
  return persistInFlight;
}

// Sauvegarde automatique rotative (lot A, 3 emplacements, voir
// js/backups-auto.js chargé à la demande : zéro octet au démarrage).
// Ne lève JAMAIS : renvoie { ok, ... }. Politique d'échec, par
// action (documentée aussi dans le rapport du lot) :
// - mercato réel + quotidienne : on continue, échec journalisé ;
// - import destructif, effacement carrière/manager, restauration
//   qui écrase : l'appelant ANNULE l'action si ok est faux, pour ne
//   jamais détruire sans filet (export manuel toujours possible).
export async function takeAutoBackup(reason) {
  try {
    if (!career && !customManagers.length &&
        !Object.keys(customPortraits).length) {
      return { ok: true, skipped: true };
    }
    const payload = buildExportPayload({
      career, customPortraits, customManagers,
      settings: exportableSettings(),
    });
    const mod = await import("./backups-auto.js");
    return await mod.takeAutoBackup(payload, reason);
  } catch (err) {
    recordError({ kind: "error", name: "SauvegardeAuto",
      message: `Sauvegarde automatique (${reason}) impossible : ` +
        `${(err && err.message) || err}`,
      route: location.hash });
    return { ok: false, reason: "stockage" };
  }
}

// Écussons générés maison (aucun logo officiel) : forme et motif déterministes
// selon le club, aux couleurs du club, pour se rapprocher de vrais logos.
export const CREST_SHAPES = ["shield", "round", "sash", "stripes", "band", "split"];
export function crestSeed(text) {
  let h = 0;
  for (const ch of String(text || "")) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return h;
}
export function crestBackground(color, shape) {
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
export function crestHtml(club, size) {
  const px = size || 64;
  // v37 : atlas par championnat, chargé quand l'écusson approche de
  // l'écran. Placeholder généré aux mêmes dimensions en attendant,
  // patché en place à l'arrivée (patchCrestsInPlace).
  const leagueId = club.logoId ? String(club.logoId).replace(/-\d+$/, "") : null;
  const atlas = leagueId ? logoAtlases.get(leagueId) : null;
  const logoIndex = atlas && atlas.ready ? atlas.index[club.logoId] : undefined;
  if (logoIndex !== undefined && atlas.url) {
    const col = logoIndex % atlas.cols;
    const row = Math.floor(logoIndex / atlas.cols);
    const style = `width:${px}px;height:${px}px;background-image:url(${atlas.url});background-size:${atlas.cols * px}px ${atlas.rows * px}px;background-position:${-col * px}px ${-row * px}px`;
    return `<div class="crest crest-logo" style="${style}" aria-hidden="true"></div>`;
  }
  const shape = club.plain ? "plain" : CREST_SHAPES[crestSeed(club.seed || club.initials) % CREST_SHAPES.length];
  const style = `background:${crestBackground(safeColor(club.color), shape)};width:${px}px;height:${px}px`;
  const waiting = leagueId && club.logoId
    ? ` data-crest-league="${esc(leagueId)}" data-crest-id="${esc(club.logoId)}" data-crest-size="${px}"` : "";
  return `<div class="crest crest-${shape}" style="${style}" aria-hidden="true"${waiting}><span>${esc(club.initials)}</span></div>`;
}

export function dataCrestHtml(club, size) {
  return crestHtml({ initials: initialsFromName(club.nom), color: club.couleur, seed: club.id, logoId: club.id }, size);
}

// Vrai logo de compétition (ligues, coupes, Europe, internationales),
// atlas chargé paresseusement. Repli : badge généré avec les initiales
// si le logo manque ou si l'atlas n'est pas encore prêt.
export function compLogoHtml(logoId, name, size) {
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
  const waiting = logoId ? ` data-comp-logo="${esc(logoId)}" data-comp-size="${px}" data-comp-name="${esc(name || "")}"` : "";
  return `<div class="crest comp-logo comp-logo-fallback" style="width:${px}px;height:${px}px" aria-hidden="true"${waiting}><span>${esc(initials)}</span></div>`;
}
export function compTitleHtml(logoId, name, size) {
  return `<span class="comp-title">${compLogoHtml(logoId, name, size || 44)}<strong>${esc(name)}</strong></span>`;
}

// Vrai logo de média presse (cellules 2:1, fond blanc : les
// wordmarks de journaux sont pensés pour le papier). Repli : badge
// généré avec les initiales si l'atlas n'est pas encore prêt.
export function presseLogoHtml(mediaId, name, width) {
  const w = width || 112;
  const h = Math.round(w / 2);
  const index = mediaId ? PRESSE_LOGO_INDEX[mediaId] : undefined;
  if (index !== undefined && presseLogosReady && presseLogoAtlasUrl) {
    const col = index % PRESSE_LOGO_COLS;
    const row = Math.floor(index / PRESSE_LOGO_COLS);
    const style = `width:${w}px;height:${h}px;background-image:url(${presseLogoAtlasUrl});background-size:${PRESSE_LOGO_COLS * w}px ${PRESSE_LOGO_ROWS * h}px;background-position:${-col * w}px ${-row * h}px`;
    return `<div class="presse-logo" style="${style}" role="img" aria-label="Logo ${esc(name)}"></div>`;
  }
  const initials = String(name || "?").split(/\s+/)
    .filter((word) => /^[A-Za-zÀ-ÿ]/.test(word)).slice(0, 2)
    .map((word) => word[0].toUpperCase()).join("") || "?";
  const waiting = mediaId ? ` data-presse-logo="${esc(mediaId)}" data-presse-size="${w}" data-presse-name="${esc(name || "")}"` : "";
  return `<div class="presse-logo presse-logo-fallback" style="width:${w}px;height:${h}px" aria-hidden="true"${waiting}><span>${esc(initials)}</span></div>`;
}

// Vrai palmarès des grands clubs européens (data-honours.js, chiffres
// vérifiés) + trophées gagnés pendant la carrière simulée, qui
// s'ajoutent au fil des saisons. Affiché avec les logos des
// compétitions : ex. Real Madrid [logo LDC] ×15 [logo Liga] ×36.
export function careerHonoursForClub(clubId) {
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
    // v42 : standings est paresseux, l'accueil peut appeler ceci
    // avant ensureLogic() ; le titre de la saison finie s'ajoute au
    // re-rendu après chargement au repos.
    if (!world.pendingReview && logicReady) {
      for (const league of LEAGUES) {
        const top = standings(world, LEAGUES, league.id)[0];
        if (top) champions[league.id] = top.clubId;
      }
    }
  }
  addSeason(champions, cups, europe);
  return counts;
}
export function honoursHtml(league, club, size) {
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

export function clubSubLabel(league, club) {
  const parts = [];
  if (club.nomReel && club.nomReel !== club.nom) parts.push(club.nomReel);
  if (club.ville) parts.push(club.ville);
  if (league) parts.push(league.nom);
  if (!club.verifie) parts.push("nom à vérifier");
  return parts.join(" · ");
}

export function careerLeagueLabel() {
  if (!career || !career.club.leagueId) return "";
  const league = currentLeagueOfClub(career.club.clubId) || findLeague(career.club.leagueId);
  return league ? `${league.nom} · ${league.pays}` : "";
}

export function coachAvatarHtml(coach, size) {
  const px = size || 64;
  if (coach.custom && coach.portrait) {
    return `<img class="crest coach-avatar coach-custom-portrait" src="${esc(coach.portrait)}" width="${px}" height="${px}" alt="Portrait de ${esc(coach.nom)}">`;
  }
  const portraitIndex = PORTRAIT_INDEX[coach.id];
  if (portraitIndex !== undefined && portraitsReady && portraitAtlasUrl) {
    const col = portraitIndex % PORTRAIT_COLS;
    const row = Math.floor(portraitIndex / PORTRAIT_COLS);
    const style = `width:${px}px;height:${px}px;background-image:url(${portraitAtlasUrl});background-size:${PORTRAIT_COLS * px}px ${PORTRAIT_ROWS * px}px;background-position:${-col * px}px ${-row * px}px`;
    return `<div class="crest coach-avatar coach-portrait" style="${style}" role="img" aria-label="Portrait de ${esc(coach.nom)}"></div>`;
  }
  // Repli : avatar généré initiales + couleur (atlas pas encore prêt).
  const style = `background:linear-gradient(150deg, ${safeColor(coach.couleur)}, #05070d 170%)${size ? `;width:${size}px;height:${size}px` : ""}`;
  const waiting = coach.id ? ` data-coach-portrait="${esc(coach.id)}" data-coach-size="${px}" data-coach-name="${esc(coach.nom)}"` : "";
  return `<div class="crest coach-avatar" style="${style}" aria-hidden="true"${waiting}>${esc(initialsFromName(coach.nom))}</div>`;
}
export function coachInfoHtml(coach, text) {
  if (!coach) return "";
  return `<span class="coach-info-row">${coachAvatarHtml(coach, 52)}<span>${esc(text)}</span></span>`;
}
export function managerIdentityHtml() {
  if (!career || !career.coachId) return "";
  const coach = findCoach(career.coachId);
  if (!coach) return "";
  const profile = career.managerProfile || coachProfile(coach, LEAGUES);
  const path = career.pathId ? findPath(career.pathId) : null;
  const subT = logicReady ? findSubTactic(career.coachStyle && career.coachStyle.subTactic) : null;
  const subP = logicReady ? findSubPhilosophy(career.coachStyle && career.coachStyle.subPhilosophy) : null;
  const personal = [subT, subP].filter((x) => x && x.id !== "aucune");
  return `<div class="club-meta manager-identity">
    🧠 <strong>${esc(coach.nom)}</strong>${coach.custom ? " · ⭐ manager créé par toi · 🔒 verrouillé" : ""} · réputation ${profile.reputation}/100 (${esc(profile.reputationLabel)})${path ? ` · parcours choisi : ${path.icon} ${esc(path.nom)}` : ""}<br>
    🔒 ${esc(coach.formation)} · ${coach.styles.map((st) => esc(playstyleLabel(st))).join(" · ")}<br>
    Philosophie : ${esc(profile.philosophy)}${personal.length ? `<br>Ta touche : ${personal.map((x) => `${x.icon} ${esc(x.nom)}`).join(" · ")}` : ""}
  </div>`;
}
export function coachCardHtml(coach) {
  const path = career && career.pathId ? findPath(career.pathId) : findPath(coach.parcours[0]);
  const profile = career && career.coachId === coach.id && career.managerProfile
    ? career.managerProfile : coachProfile(coach, LEAGUES);
  const current = coachCurrentClub(coach, LEAGUES);
  return `<div class="club-head">
    ${coachAvatarHtml(coach)}
    <div>
      <strong>${esc(coach.nom)}</strong>${coach.custom ? ` <span class="manager-custom-badge">⭐ créé par toi · verrouillé</span>` : ""}
      <div class="club-meta">${path ? `${path.icon} ${esc(path.nom)} · ` : ""}${esc(coach.nationalite)} · réputation ${profile.reputation}/100 (${esc(profile.reputationLabel)})<br>
      🔒 Formation ${esc(coach.formation)} · ${coach.styles.map((st) => esc(playstyleLabel(st))).join(" · ")}<br>
      ${current ? `Club actuel${coach.custom ? "" : " dans la base"} : ${esc(current.club.nom)}${current.club.nomReel !== current.club.nom ? ` (${esc(current.club.nomReel)})` : ""} · ${esc(current.league.nom)}` : esc(coach.statut)}<br>
      Philosophie : ${esc(profile.philosophy)}</div>
    </div>
  </div>`;
}
export function missionsSummaryHtml() {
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

export function outcomeBadge(match) {
  const o = matchOutcome(match);
  return o ? `<span class="badge badge-${o}" aria-label="${o === "V" ? "Victoire" : o === "N" ? "Nul" : "Défaite"}">${o}</span>` : "";
}

export function matchTitle(match) {
  return match.venue === "domicile"
    ? `${esc(career.club.name)} – ${esc(match.opponent)}`
    : `${esc(match.opponent)} – ${esc(career.club.name)}`;
}

export function matchMeta(match) {
  const parts = [match.venue === "domicile" ? "🏠 Domicile" : "✈️ Extérieur"];
  if (match.matchday) parts.push(`Journée ${esc(match.matchday)}`);
  if (match.date) parts.push(new Date(match.date + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" }));
  if (match.competition) parts.push(esc(match.competition));
  return parts.join(" · ");
}

export function statsRow(stats) {
  return `<div class="stat-row">
    <div class="stat-box"><b>${stats.played}</b><span>Joués</span></div>
    <div class="stat-box"><b>${stats.wins}</b><span>Victoires</span></div>
    <div class="stat-box"><b>${stats.draws}</b><span>Nuls</span></div>
    <div class="stat-box"><b>${stats.losses}</b><span>Défaites</span></div>
  </div>`;
}

/* ---------- Feuille du bas ---------- */
let sheetReturnFocus = null;
export function openSheet(title, bodyHtml) {
  if (sheet.hidden) sheetReturnFocus = document.activeElement;
  sheetTitle.textContent = title;
  sheetBody.innerHTML = bodyHtml;
  sheet.hidden = false;
  sheetBackdrop.hidden = false;
  // Feuille modale : le focus entre dedans (bouton fermer), sinon le
  // clavier/lecteur d'écran reste sur l'écran derrière. Les feuilles
  // avec champ (code d'effacement) reposent le focus ensuite.
  const closeBtn = document.getElementById("sheet-close");
  if (closeBtn) closeBtn.focus({ preventScroll: true });
}
export function closeSheet() {
  const wasOpen = !sheet.hidden;
  sheet.hidden = true;
  sheetBackdrop.hidden = true;
  sheetBody.innerHTML = "";
  if (wasOpen && sheetReturnFocus && document.contains(sheetReturnFocus)) {
    sheetReturnFocus.focus({ preventScroll: true });
  }
  sheetReturnFocus = null;
}
sheetBackdrop.addEventListener("click", closeSheet);
export const sheetClose = document.getElementById("sheet-close");
if (sheetClose) sheetClose.addEventListener("click", closeSheet);
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (!sheet.hidden) closeSheet();
  else if (fmNavPanel && !fmNavPanel.hidden) closeNavPanel();
});


/* ---------- Mercato (étape 7) ---------- */
// Euros, comme un vrai directeur sportif, budgets par club, fenêtres mi-saison et
// fin de saison, négociation dure, staff, propriétaire et fans.
export function moneyHtml(n) {
  return `<span class="money">💶 ${esc(logicReady ? formatEUR(n) : "")}</span>`;
}
export const CLUB_BY_ID = new Map(LEAGUES.flatMap((l) =>
  l.clubs.map((c) => [c.id, { club: c, league: l }])));
export function clubAnywhere(clubId) {
  return clubId ? CLUB_BY_ID.get(clubId) || null : null;
}
// Ligue effective dans le monde vivant : après montées/descentes, un club
// peut jouer dans l'autre division que celle de la base statique.
export function effectiveLeague(league) {
  if (!career || !career.world || !league) return league;
  const ids = career.world.compositions[league.id] || league.clubs.map((c) => c.id);
  return { ...league, clubs: ids.map((id) => clubAnywhere(id)?.club).filter(Boolean) };
}
export function currentLeagueOfClub(clubId) {
  // Correctif v42 (plantage accueil Dawells, « clubLeagueId is not
  // a function ») : l'accueil se rend AVANT ensureLogic(), donc le
  // binding paresseux clubLeagueId (world.js) est encore undefined.
  // La ligue effective se lit directement dans les compositions du
  // monde, sans module différé : même résultat que
  // world.clubLeagueId, disponible dès le premier rendu.
  if (career && career.world && clubId) {
    for (const [leagueId, ids] of
      Object.entries(career.world.compositions || {})) {
      if (Array.isArray(ids) && ids.includes(clubId)) {
        const league = findLeague(leagueId);
        if (league) return league;
      }
    }
  }
  return clubAnywhere(clubId)?.league || null;
}
export function myClubInfo() {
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
export function playedTotal() {
  return career ? career.matches.filter((m) => m.played).length : 0;
}
export function playedThisSeason() {
  if (!career) return 0;
  return Math.max(0, playedTotal() - (career.mercato.seasonStartPlayed || 0));
}
export function currentWindow() {
  return windowState(playedThisSeason());
}
export function currentWindowId() {
  return windowId(career.season, currentWindow().phase);
}
export function seasonMatchesChronological() {
  const played = career.matches.filter((m) => m.played)
    .sort((a, b) => String(a.date || "9999").localeCompare(String(b.date || "9999")));
  return played.slice(career.mercato.seasonStartPlayed || 0);
}
export function userResultOf(match) {
  if (!match) return null;
  // Championnat ou coupe/libre ? Un match de coupe joué dans
  // eFootball compte pour la coupe avec son score saisi, jamais
  // dans le classement de la ligue (règle Dawells 2026-12-23).
  const comp = String(match.competition || "").toLowerCase();
  const cupLike = /coupe|cup|champions|europa|conférence|conference|trophée|trophee/.test(comp);
  const isLeagueMatch = match.kind === "championnat" && !cupLike;
  return {
    opponentClubId: match.opponentClubId, venue: match.venue,
    scoreFor: match.scoreFor, scoreAgainst: match.scoreAgainst,
    isLeagueMatch,
  };
}
// Monde vivant : initialisé si absent (migration), puis synchronisé sur
// les matchs joués cette saison. Chaque résultat saisi = une journée
// pour tous les championnats, coupes et Europe.
export function ensureWorld() {
  if (!career || !logicReady) return false;
  let changed = false;
  if (!career.world || career.world.season !== career.season) {
    career.world = createWorld(LEAGUES, career);
    changed = true;
  }
  if (ensureInternationalWorld(career)) changed = true;
  ensureRealLeagueData(career);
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
        monthlyAwards: old.monthlyAwards || [],
        realLeague: old.realLeague || null,
      });
      career._oldRealResults = old.resultsByRound || {};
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
  if (career._oldRealResults) {
    // Scores réels / anciens simulés de sa ligue restaurés dans le
    // monde rejoué, sans double comptage (2026-12-23).
    restoreRealLeagueFixtures(career, LEAGUES, career._oldRealResults);
    delete career._oldRealResults;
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
// Étape 12 : amicaux de pré-saison simulés, une fois par saison,
// avant la journée 1. Prestige selon les résultats de la saison
// précédente. Retourne true si l'état a changé (à sauvegarder).
export function ensurePreseason() {
  if (!career || !logicReady || !ensurePreseasonData) return false;
  const before = career.preseason;
  ensureWorld();
  const { club, league } = myClubInfo();
  const preseason = ensurePreseasonData(career, LEAGUES, {
    clubForce: club.force, leagueId: league.id,
    playedThisSeason: playedThisSeason(),
  });
  return preseason !== before;
}
export function preseasonSummaryHtml() {
  if (!career || !logicReady) return "";
  ensureBudget();
  const changed = ensurePreseason();
  if (changed) persist();
  const p = career.preseason;
  if (!p || p.skipped || !p.matches.length) return "";
  return `<section class="card">
    <h2 style="margin-top:0">🌴 ${esc(p.label)} — amicaux de pré-saison</h2>
    <p class="club-meta" style="margin-top:0">${esc(p.basedOn)}.
    Simulés avant la journée 1, ils ne comptent ni dans les 20 matchs ni dans les blocs de 5.</p>
    ${p.matches.map((m) => `<p style="margin:6px 0">${m.venue === "domicile" ? "🏠" : "✈️"}
      <strong>${esc(career.club.name)} ${m.scoreFor}–${m.scoreAgainst} ${esc(m.opponent)}</strong>
      <small class="club-meta">${esc(m.date)}${m.gateEUR ? ` · billetterie +${formatEUR(m.gateEUR)}` : ""}</small></p>`).join("")}
    <p style="margin:8px 0 0">${esc(p.summary)}${p.fansDelta ? ` Fans ${p.fansDelta > 0 ? "+" : ""}${p.fansDelta}.` : ""}</p>
    <p class="club-meta">${esc(p.pressLine || "")}</p>
  </section>`;
}
// Étape 12 : grande cérémonie annuelle (Ballon d'Or, récompenses,
// équipe de l'année). Lauréats calculés sur les stats et résultats
// simulés de la saison, NEUTRALITÉ totale (Dawells) : ni le coach ni
// ses joueurs ne sont favorisés ni garantis dans les listes ; tout
// dépend des résultats, comme pour les autres clubs. Saison pas
// terminée : aperçu provisoire non sauvegardé. Saison terminée :
// cérémonie figée dans l'historique career.annualAwards.
export async function ensureAnnualAwards() {
  if (!career || !logicReady || !computeAnnualAwards) return null;
  ensureWorld();
  // Empreinte des résultats : éditer/annuler un score après la
  // cérémonie figée invalide les lauréats (recalcul), au lieu de
  // garder un palmarès devenu faux.
  const fingerprint = (career.matches || [])
    .filter((m) => m.played)
    .map((m) => `${m.id}:${m.scoreFor}-${m.scoreAgainst}:${m.scorers || ""}`)
    .join("|") + "||" +
    JSON.stringify(career.world?.realLeague || {}) + "||" +
    JSON.stringify(career.world?.resultsByRound || {});
  const stored = (career.annualAwards || [])
    .find((a) => a.season === career.season);
  if (stored && stored.fingerprint === fingerprint) {
    return { awards: stored, stored: true };
  }
  const mod = await ensurePlayers();
  const world = career.world;
  const leagueId = career.club.clubId
    ? clubLeagueId(world, career.club.clubId) : null;
  if (!leagueId) return null;
  const rows = standings(world, LEAGUES, leagueId);
  const rowByClub = new Map(rows.map((r) => [r.clubId, r]));
  const trophiesByClub = new Map();
  for (const comp of world.competitions || []) {
    if (comp.winner) {
      trophiesByClub.set(comp.winner,
        (trophiesByClub.get(comp.winner) || 0) + 1);
    }
  }
  const tally = mod
    ? computeScorers(career, mod, 1, Math.min(SEASON_TARGET_MATCHES, Math.max(1, world.round)))
    : { scorers: [], assisters: [] };
  const statsByKey = new Map();
  for (const entry of [...(tally.scorers || []), ...(tally.assisters || [])]) {
    statsByKey.set(entry.key, entry);
  }
  const candidates = [];
  const seen = new Set();
  const addCandidate = (player, clubId) => {
    if (!player || seen.has(player.key)) return;
    seen.add(player.key);
    const stats = statsByKey.get(player.key) || {};
    const row = rowByClub.get(clubId) || {};
    candidates.push({
      key: player.key, name: player.name, clubId, leagueId,
      pos: player.pos ?? stats.pos ?? null,
      age: player.age || stats.age || null,
      nat: player.nat || stats.nat || "",
      shirt: player.shirt || stats.shirt || null,
      portrait: player.portrait ?? stats.portrait ?? null,
      goals: stats.goals || 0, assists: stats.assists || 0,
      clubPoints: row.points || 0, clubGa: row.ga ?? 34,
      clubRank: row.rank || null,
      trophies: trophiesByClub.get(clubId) || 0,
      mine: clubId === career.club.clubId,
    });
  };
  // Tous les clubs du championnat à égalité, le sien compris sans
  // aucun bonus : la neutralité commence par le pool de candidats.
  if (mod) {
    // Pool cohérent avec le mercato : mon club = mon effectif actuel
    // (recrues comprises), et mes joueurs sont exclus des autres
    // clubs (un acheté ne reste pas candidat chez son ancien club,
    // un vendu ne reste pas candidat chez moi).
    const myKeys = new Set((career.squad || []).map((pl) => pl.key));
    for (const row of rows) {
      const pool = row.clubId === career.club.clubId
        ? (career.squad || [])
        : (mod.squadOf(row.clubId) || []).filter((pl) => !myKeys.has(pl.key));
      for (const player of pool) addCandidate(player, row.clubId);
    }
  }
  // Buteurs saisis / collection hors base : éligibles par leurs stats.
  for (const entry of statsByKey.values()) {
    addCandidate(entry, entry.clubId);
  }
  const coaches = rows.map((row) => {
    const isMe = row.clubId === career.club.clubId;
    const coach = isMe ? null : coachOfClub(row.club);
    return {
      key: isMe ? "coach-moi" : `coach-${row.clubId}`,
      name: isMe ? career.manager
        : (coach ? coach.nom : `Le staff de ${row.club.nom}`),
      coachId: isMe ? career.coachId : (coach ? coach.id : null),
      clubId: row.clubId, clubForce: row.club.force || 2.5,
      points: row.points, rank: row.rank,
      trophies: trophiesByClub.get(row.clubId) || 0,
      mine: isMe,
    };
  });
  const seasonDone = world.completed || world.pendingReview ||
    world.round >= SEASON_TARGET_MATCHES;
  const awards = computeAnnualAwards({
    season: career.season, round: world.round,
    candidates, coaches, provisional: !seasonDone,
  });
  if (seasonDone) {
    awards.fingerprint = fingerprint;
    career.annualAwards = [...(career.annualAwards || [])
      .filter((a) => a.season !== career.season), awards].slice(-20);
    await persist();
    return { awards, stored: true };
  }
  return { awards, stored: false };
}
export function worldSummaryHtml() {
  if (!career || !logicReady) return "";
  ensureWorld();
  const pos = userLeaguePosition(career, LEAGUES);
  const league = pos ? findLeague(pos.leagueId) : null;
  const scenario = findScenario(career.scenarioId);
  const latest = career.world.news[0];
  const nextIntl = nextInternationalEvent(career);
  const morale = teamMorale(career);
  const unavailable = (career.squad || []).filter((pl) => pl.unavailableReason);
  const round = career.world.round;
  const month = monthOfRound(Math.max(1, round));
  const inCeremony = nextCeremonyRound(round) - round;
  const details = [
    nextIntl ? `<p class="club-meta">🌍 Prochain rendez-vous : <strong>${esc(nextIntl.nom)}</strong> (${esc(nextIntl.start)} → ${esc(nextIntl.end)}) — sélectionnés indisponibles pendant la fenêtre.</p>` : "",
    unavailable.length ? `<p class="club-meta">🚫 Indisponibles (sélection) : ${unavailable.slice(0, 6).map((pl) => `${esc(pl.name)} (${esc(pl.nat)})`).join(", ")}${unavailable.length > 6 ? ` · +${unavailable.length - 6}` : ""}.</p>` : "",
    morale.players.length ? `<p class="club-meta">💭 Moral : <strong>${esc(morale.label)}</strong> — ${morale.players.slice(0, 6).map((pl) => `${esc(pl.name)} ${esc(pl.moodLabel || "")}`).join(", ")}${morale.players.length > 6 ? ` · +${morale.players.length - 6}` : ""}.</p>` : "",
    latest ? `<p class="club-meta">${esc(latest.icon)} ${esc(latest.text)}</p>` : "",
  ].filter(Boolean).join("");
  return `<section class="card">
    <h2 style="margin-top:0">🌍 Monde vivant</h2>
    <div class="stat-grid stat-grid--3">
      <div class="stat-tile"><b>${round}</b><span>Journée</span></div>
      <div class="stat-tile"><b>${esc(month.nom)}</b><span>Mois ${month.numero}</span></div>
      <div class="stat-tile"><b>${pos ? `${pos.rank}e` : "—"}</b><span>${league ? esc(league.nom) : "Classement"}</span></div>
    </div>
    <div class="badge-row">
      <span class="chip">${scenario.icon} ${esc(scenario.nom)}</span>
      <span class="chip chip--gold">🎉 Cérémonie dans ${inCeremony} match${inCeremony > 1 ? "s" : ""}</span>
      ${pos ? `<span class="chip chip--blue">${pos.points} pts · ${pos.wins}V ${pos.draws}N ${pos.losses}D</span>` : ""}
      ${(() => { const st = realLeagueStatus(career);
        return st && st.pending
          ? `<span class="chip chip--gold">📋 ${st.pending} score(s) réel(s) de ta ligue à saisir</span>` : ""; })()}
    </div>
    ${details ? dashFoldHtml("Détails du monde", details) : ""}
    <div class="match-actions">
      <a class="btn btn-ghost btn-small" href="#/monde?classement">📊 Classements</a>
      <a class="btn btn-ghost btn-small" href="#/monde?selections">🌍 Sélections</a>
      <a class="btn btn-ghost btn-small" href="#/ceremonie">🎉 Cérémonie</a>
    </div>
  </section>`;
}
export function internationalClashHtml(match) {
  // Même motif v42 : appelé par l'accueil synchrone avant
  // ensureLogic() ; internationalClashForMatch est paresseux.
  // L'accueil se re-rend après le chargement au repos, l'alerte
  // apparaît alors si elle existe.
  if (!career || !match || match.played || !logicReady) return "";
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
export function ensureBudget() {
  if (!career || !logicReady || career.mercato.budgetEUR !== null) return false;
  const { club, league } = myClubInfo();
  // Étape 10 : parcours de la mort = budget 0, point. Sinon budget du
  // scénario, au moins le budget garanti par le contrat négocié.
  let budget = career.scenarioId === "mort" ? 0
    : startingBudgetEUR(club, league, career.pathId, career.difficulty, findScenario(career.scenarioId).budgetFactor);
  if (career.contract && career.scenarioId !== "mort") {
    budget = Math.max(budget, career.contract.budgetGarantiEUR || 0);
  }
  career.mercato.budgetEUR = budget;
  // Étape 12 : billetterie de pré-saison en attente si les amicaux
  // ont été simulés avant l'attribution du budget.
  if (career.preseason && career.preseason.gatePendingEUR) {
    career.mercato.budgetEUR += career.preseason.gatePendingEUR;
    career.mercato.gateTotalEUR =
      (career.mercato.gateTotalEUR || 0) + career.preseason.gatePendingEUR;
    career.preseason.gatePendingEUR = 0;
  }
  return true;
}
// Effectif initial : celui du club dans la base joueurs si club
// européen, sinon vide (à construire au mercato / collection).
export async function ensureSquad() {
  if (!career || career.mercato.squadInitialized) return;
  const { club, league } = myClubInfo();
  // Joueurs volontaires (Dawells, 2026-12-22) : l'équipe construite
  // à la création est l'effectif de départ. L'équipe authentique
  // n'est lue que pour garder les anciens du parcours de la mort
  // (prêts de 10 matchs), jamais pour écraser les volontaires.
  const volunteerMode = career.teamConstruction &&
    career.teamConstruction.mode === "volontaires";
  const chosenVolunteers = volunteerMode
    ? career.squad.filter((pl) => pl.source === "volontaire") : [];
  let authenticSquad = [];
  if (club.id && PLAYER_LEAGUE_IDS.includes(league.id)) {
    const mod = await ensurePlayers();
    if (mod) {
      authenticSquad = mod.squadOf(club.id).map((pl) => ({
        ...pl, leagueId: league.id, clubId: club.id, source: "base", transferListed: false,
      }));
    }
  }
  career.squad = volunteerMode ? chosenVolunteers : authenticSquad;
  // Étape 10, parcours de la mort dur : tous les joueurs quittent le
  // club. On garde la liste des anciens (prêts de 10 matchs possibles),
  // budget 0, GP de collection pour les joueurs de base. Depuis les
  // joueurs volontaires, l'effectif repart avec les volontaires
  // choisis à la création (volontaires seulement, pas d'authentique).
  if (career.scenarioId === "mort") {
    if (!career.mort) career.mort = { active: true, departed: [], loansUsed: 0, gateTotalEUR: 0, promises: [] };
    if (!career.mort.departed.length) {
      career.mort.departed = authenticSquad.map((pl) => ({ ...pl }));
    }
    if (!volunteerMode) career.squad = [];
    career.mercato.budgetEUR = 0;
    if (!Number.isFinite(career.mercato.gpBalance) || career.mercato.gpBalance <= 0) {
      career.mercato.gpBalance = 300000;
    }
  }
  // Scénario périlleux, équipe authentique : vestiaire en crise,
  // cadres en vente. Équipe avec joueurs volontaires : pas de cadres
  // authentiques en vente, les volontaires viennent de signer.
  if (career.scenarioId === "perilleux" && !volunteerMode) {
    [...career.squad].sort((a, b) => (a.shirt || 99) - (b.shirt || 99))
      .slice(0, 5).forEach((pl) => { pl.transferListed = true; });
  }
  // Étape 10, « L'argent va gagner » : objectifs des propriétaires.
  if (career.owners && !(career.owners.objectives || []).length) {
    career.owners.objectives = ownerObjectives(club, league, career.owners.type);
  }
  // Dossard préféré initial : celui du joueur s'il est cohérent.
  // Unicité dès le départ : si la base donne le même numéro à deux
  // joueurs, le second le perd (sa préférence est gardée, le
  // Vestiaire lui en attribuera un libre).
  const takenShirts = new Set();
  for (const pl of career.squad) {
    if (!pl.shirtPreferred && pl.shirt) pl.shirtPreferred = pl.shirt;
    if (pl.shirt && takenShirts.has(pl.shirt)) pl.shirt = null;
    else if (pl.shirt) takenShirts.add(pl.shirt);
    if (!Number.isFinite(pl.morale)) pl.morale = 55;
  }
  career.mercato.squadInitialized = true;
  await persist();
}
export function snapshotOf(entry) {
  const { player, club, league } = entry;
  return { ...player, alt: [...player.alt], leagueId: league.id, clubId: club.id,
           source: "base", transferListed: false };
}
export function inMySquad(key) {
  return career.squad.some((p) => p.key === key);
}
export function isTarget(key) {
  return career.mercato.targets.some((t) => t.key === key);
}
export async function addTarget(entry) {
  if (inMySquad(entry.player.key)) { showToast("Il est déjà dans ton effectif"); return; }
  if (isTarget(entry.player.key)) { showToast("Déjà dans tes cibles 🎯"); return; }
  career.mercato.targets.push(snapshotOf(entry));
  await persist();
  showToast(`🎯 ${entry.player.name} ajouté à tes cibles`);
  render();
}
// Signature d'une recrue : euros débités, effectif, historique, fans,
// missions propriétaire/fans honorées si le poste correspond.
export async function signPlayer(record, feeEUR, fromClubName, promisedShirt = null) {
  if (inMySquad(record.key)) { showToast("Il est déjà dans ton effectif"); return; }
  const m = career.mercato;
  m.budgetEUR -= feeEUR;
  const signed = { ...record,
    source: record.source === "collection" ? "collection"
      : (record.source && record.source !== "base" ? record.source : "recrue"),
    transferListed: false,
    shirtPreferred: record.shirtPreferred || record.shirt || promisedShirt || null,
    morale: 55 };
  // Étape 10 : dossard promis dans la négociation.
  if (promisedShirt) {
    signed.promisedShirt = promisedShirt;
    if (!career.squad.some((pl) => pl.shirt === promisedShirt)) {
      signed.shirt = promisedShirt;
      signed.morale = 68;
    } else {
      signed.morale = 42;
      showToast(`👕 Le ${promisedShirt} promis à ${record.name} est déjà pris : règle ça dans le Vestiaire, son moral en prend un coup.`);
    }
  }
  // Unicité des dossards dans tout l'effectif : une recrue dont le
  // numéro d'origine est déjà porté en reçoit un libre cohérent
  // (sa préférence reste affichée dans le Vestiaire).
  if (signed.shirt && career.squad.some((pl) => pl.shirt === signed.shirt)) {
    signed.shirt = suggestedShirt(signed,
      new Set(career.squad.map((pl) => pl.shirt).filter(Boolean)));
  }
  if (playerMatchesCoachProfile(career, signed)) {
    signed.morale = Math.min(90, (signed.morale || 55) + 8);
    career.vestiaire.relations[signed.key] =
      (career.vestiaire.relations[signed.key] || 0) + 10;
  }
  career.squad.push(signed);
  m.targets = m.targets.filter((t) => t.key !== record.key);
  m.transfers.unshift({
    id: `tr-${Date.now()}`, season: career.season, window: currentWindow().phase,
    type: record.source === "collection" ? "collection" : "achat",
    playerName: record.name, fromClub: fromClubName, toClub: career.club.name,
    feeEUR, date: new Date().toISOString(),
  });
  const seller = record.clubId ? clubAnywhere(record.clubId) : null;
  if (seller && isStar(record, seller.club)) {
    m.fans = Math.min(100, m.fans + 6);
    // Les propriétaires richissimes adorent les stars : patience +.
    if (career.owners && !career.owners.fired) {
      updateOwnerPatience(career, "V", { starSigning: true, onlyBonus: true });
    }
  }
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
export async function expirePromises() {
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
export async function ensureWindowContent() {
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
    // Ni le joueur protégé par le propriétaire, ni un joueur ayant
    // déjà une offre en attente (doublons d'une fenêtre à l'autre).
    const excluded = new Set([
      ...(m.protectedPlayerKey ? [m.protectedPlayerKey] : []),
      ...(m.offers || []).map((o) => o.playerKey),
    ]);
    m.offers.push(...generateIncomingOffers({
      squad: career.squad.filter((pl) => !excluded.has(pl.key)),
      myClub: club, myLeague: league, allClubs,
      positions: mod ? mod.POSITIONS : [], seed: `${career.id}-${wid}`,
    }));
  }
  m.generatedWindows.push(wid);
  await persist();
}
export function mercatoSummaryHtml() {
  if (!career || !logicReady) return "";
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
      <a class="btn btn-ghost btn-small" href="#/mon-effectif">👥 Effectif complet (${career.squad.length}) · vrai 23 : ${(career.vestiaire && career.vestiaire.vrai23 ? career.vestiaire.vrai23.length : 0)}/23</a>
    </div>
  </section>`;
}


/* ---------- Étape 10 : vestiaire, votes, dossards, contrat, propriétaires ---------- */
// Marché des entraîneurs avant signature : un club qui refuse les
// exigences ne renégocie pas. L'état vit hors carrière (pas encore de
// contrat = pas encore de carrière), dans le stockage local.
export const MARKET_KEY = "ifutiball-marche-entraineur";
export function loadMarket() {
  try {
    const raw = JSON.parse(localStorage.getItem(MARKET_KEY) || "null");
    if (raw && Array.isArray(raw.refused)) {
      // Types forcés : un marché importé/abîmé avec des chaînes
      // cassait les compteurs (simulatedSeasons += 1 concaténait).
      return {
        refused: raw.refused.filter((k) => typeof k === "string").slice(0, 500),
        simulatedSeasons: Number.isFinite(raw.simulatedSeasons)
          ? Math.max(0, Math.trunc(raw.simulatedSeasons)) : 0,
        yearOffset: Number.isFinite(raw.yearOffset)
          ? Math.max(0, Math.trunc(raw.yearOffset)) : 0,
      };
    }
  } catch { /* stockage indisponible */ }
  return { refused: [], simulatedSeasons: 0, yearOffset: 0 };
}
export function saveMarket(market) {
  try { localStorage.setItem(MARKET_KEY, JSON.stringify(market)); } catch { /* idem */ }
}
export function marketKeyOf(clubId, scenarioId) { return `${clubId || "libre"}|${scenarioId}`; }
// Préférences locales exportables (partage de données créées).
export function exportableSettings() { return { coachMarket: loadMarket() }; }
export function applyImportedSettings(settings) {
  if (settings && settings.coachMarket) saveMarket(settings.coachMarket);
}

export function dossardsReady() {
  if (!career) return false;
  return career.vestiaire &&
    career.vestiaire.dossardsValidatedSeason === career.season;
}
export function jealousyLabel(v) {
  if (v >= 70) return "🔥 vestiaire en ébullition";
  if (v >= 45) return "😤 jalousies fortes";
  if (v >= 25) return "👀 quelques jalousies";
  if (v >= 10) return "🙂 légère tension";
  return "😌 vestiaire serein";
}
export function roleBadgesHtml(player) {
  if (!career || !career.vestiaire) return "";
  const v = career.vestiaire;
  const badges = [];
  if (v.captainKey === player.key) badges.push("©️ capitaine");
  if (v.favoriteKey === player.key) badges.push("⭐ préféré du coach");
  if (v.fkKey === player.key) badges.push("🎯 coups francs");
  if (v.cornerKey === player.key) badges.push("🚩 corners");
  if (v.penaltyKey === player.key) badges.push("🥅 penaltys");
  if (v.fansFavoriteKey === player.key) badges.push("📣 chouchou des fans");
  return badges.length ? `<br>${badges.join(" · ")}` : "";
}
export function vestiaireSummaryHtml() {
  if (!career || !logicReady) return "";
  const v = career.vestiaire || {};
  const rawT = career.coachStyle && career.coachStyle.terrain;
  const rawH = career.coachStyle && career.coachStyle.horsTerrain;
  const styleT = COACH_STYLES_TERRAIN.some((x) => x.id === rawT)
    ? findStyleTerrain(rawT) : null;
  const styleH = COACH_STYLES_HORS.some((x) => x.id === rawH)
    ? findStyleHors(rawH) : null;
  const subT = findSubTactic(career.coachStyle && career.coachStyle.subTactic);
  const subP = findSubPhilosophy(career.coachStyle && career.coachStyle.subPhilosophy);
  const personal = [subT, subP].filter((x) => x.id !== "aucune");
  const nameOf = (key) => {
    const pl = (career.squad || []).find((x) => x.key === key);
    return pl ? pl.name : null;
  };
  const owners = career.owners;
  return `<section class="card">
    <h2 style="margin-top:0">🗳️ Vestiaire & identité</h2>
    ${managerIdentityHtml()}
    ${styleT && styleH ? `<p style="margin:8px 0 0">Base du manager : ${styleT.icon} <strong>${esc(styleT.nom)}</strong> · ${styleH.icon} <strong>${esc(styleH.nom)}</strong><br>
    <span class="club-meta">${esc(styleT.effet || styleT.desc || "")} ${esc(styleH.effet || styleH.desc || "")}</span>` : `<p style="margin:8px 0 0">Base du manager : <strong>style non renseigné</strong> (ancienne sauvegarde ou import).` }
    ${personal.length ? `<br>Ta couche personnelle : ${personal.map((x) => `${x.icon} <strong>${esc(x.nom)}</strong>`).join(" · ")}<br>
    <span class="club-meta">${personal.map((x) => esc(x.effet)).join(" ")}</span>` : ""}</p>
    <p class="club-meta" style="margin:8px 0 0">Jalousie : <strong>${Math.round(v.jealousy || 0)} %</strong> — ${jealousyLabel(v.jealousy || 0)}
    ${nameOf(v.captainKey) ? ` · ©️ ${esc(nameOf(v.captainKey))}` : ""}
    ${nameOf(v.favoriteKey) ? ` · ⭐ ${esc(nameOf(v.favoriteKey))}` : ""}
    ${nameOf(v.fansFavoriteKey) ? ` · 📣 chouchou des fans : ${esc(nameOf(v.fansFavoriteKey))}` : ""}</p>
    <div class="confidence"><div class="confidence-bar jealousy-bar" style="width:${Math.min(100, v.jealousy || 0)}%"></div></div>
    ${dossardsReady() ? `<p class="club-meta" style="margin:8px 0 0">👕 Vrai 23 validé, dossards attribués pour la saison.</p>`
      : `<p style="margin:8px 0 0">👕 <strong>Donne ton vrai 23 et ses dossards avant de jouer tes matchs.</strong></p>`}
    ${career.contract ? `<p class="club-meta" style="margin:8px 0 0">📝 Contrat : ${esc(formatEUR(career.contract.salaireEUR))}/an · ${career.contract.annees} an${career.contract.annees > 1 ? "s" : ""} · budget garanti minimum ${esc(formatEUR(career.contract.budgetGarantiEUR))} (budget mercato actuel : ${esc(formatEUR(career.mercato.budgetEUR || 0))}) · pouvoir transferts : ${esc(career.contract.pouvoirTransferts)} · clause de départ ${esc(formatEUR(career.contract.clauseDepartEUR))}</p>` : ""}
    ${owners ? `<p style="margin:10px 0 0">💰 <strong>${esc(owners.nom || findOwnerType(owners.type).nom)}</strong> — patience des propriétaires : <strong>${Math.round(owners.patience)} %</strong></p>
    <div class="confidence"><div class="confidence-bar patience-bar" style="width:${Math.max(0, Math.min(100, owners.patience))}%"></div></div>
    ${(owners.objectives || []).length ? `<p class="club-meta" style="margin:8px 0 0">Objectifs des propriétaires : ${owners.objectives.map((o) => `${esc(o.icon || "🎯")} ${esc(o.label)}`).join(" · ")}</p>` : ""}
    ${owners.fired ? `<p style="margin:8px 0 0">🚪 <strong>Tu as été licencié.</strong> Cherche un nouveau club dans le Vestiaire, négocie ton contrat, ou simule une saison sur le marché.</p>` : ""}` : ""}
    ${career.scenarioId === "mort" ? `<p class="club-meta" style="margin:8px 0 0">💀 Reconstruction : budget ${esc(formatEUR(career.mercato.budgetEUR || 0))} · ${Number(career.mercato.gpBalance || 0).toLocaleString("fr-FR")} GP de collection · billetterie cumulée ${esc(formatEUR(career.mercato.gateTotalEUR || 0))} · effectif ${career.squad.length} joueurs. Volontaires, vétérans, jeunes du centre et anciens prêtés t'attendent au mercato.</p>` : ""}
    <div class="match-actions">
      <a class="btn btn-ghost btn-small" href="#/vestiaire">🗳️ Vestiaire, dossards & votes</a>
      <a class="btn btn-ghost btn-small" href="#/ceremonie">🎉 Vote du joueur du mois</a>
    </div>
  </section>`;
}
// Chouchou des fans : après quelques matchs, celui qui les a fait
// vibrer (buts saisis par Dawells d'abord, sinon meilleur buteur de
// l'équipe dans le classement vivant).
export async function updateFansFavorite() {
  if (!career || playedThisSeason() < 3) return false;
  const goals = new Map();
  for (const m of seasonMatchesChronological()) {
    for (const sc of parseScorersText(m.scorers)) {
      const pl = (career.squad || []).find((x) =>
        x.name.toLowerCase().includes(sc.name.toLowerCase()) ||
        sc.name.toLowerCase().includes(x.name.toLowerCase()));
      if (pl) goals.set(pl.key, (goals.get(pl.key) || 0) + sc.goals);
    }
  }
  let best = null;
  for (const [key, g] of goals) if (!best || g > best.g) best = { key, g };
  if (!best && playersModule && career.world && career.world.round > 0) {
    const { scorers } = computeScorers(career, playersModule, 1, career.world.round);
    const mine = scorers.find((x) => x.clubId === career.club.clubId);
    if (mine && (career.squad || []).some((x) => x.key === mine.key)) {
      best = { key: mine.key, g: mine.goals };
    }
  }
  if (best && career.vestiaire.fansFavoriteKey !== best.key) {
    career.vestiaire.fansFavoriteKey = best.key;
    career.vestiaire.fansFavoriteSinceRound = career.world ? career.world.round : playedThisSeason();
    return true;
  }
  return false;
}
// Effets d'un match joué : billetterie (les fans aident, surtout dans
// le parcours de la mort), patience des propriétaires, jalousie qui
// s'apaise ou s'aggrave, prêts d'anciens qui décomptent, chouchou.
export async function applyMatchEffects(match) {
  const messages = [];
  const outcome = matchOutcome(match);
  if (!outcome) return messages;
  const { league } = myClubInfo();
  if (match.venue !== "exterieur") {
    const gate = gateReceiptsEUR(career, league, outcome);
    if (gate > 0) {
      career.mercato.budgetEUR = (career.mercato.budgetEUR || 0) + gate;
      career.mercato.gateTotalEUR = (career.mercato.gateTotalEUR || 0) + gate;
      if (career.mort) career.mort.gateTotalEUR = (career.mort.gateTotalEUR || 0) + gate;
      messages.push(`🎟️ Billetterie : +${formatEUR(gate)}${career.scenarioId === "mort" ? " — les fans aident à payer la reconstruction" : ""}`);
    }
  }
  const jealousyDelta = jealousyAfterMatch(career, outcome);
  if (jealousyDelta) {
    messages.push(jealousyDelta < 0
      ? "😌 La victoire apaise les jalousies du vestiaire."
      : "😤 La défaite aggrave les jalousies du vestiaire.");
  }
  if (career.owners && !career.owners.fired) {
    const res = updateOwnerPatience(career, outcome, {});
    messages.push(res.message);
    if (res.fired) {
      career.fired = true;
      messages.push("🚪 Les propriétaires te licencient. Direction le marché des entraîneurs, dans le Vestiaire.");
    }
  }
  // Prêts d'anciens (mort) : 10 matchs, puis ils repartent.
  const leaving = [];
  for (const pl of career.squad) {
    if (pl.loanMatchesLeft !== null && pl.loanMatchesLeft !== undefined) {
      pl.loanMatchesLeft -= 1;
      if (pl.loanMatchesLeft <= 0) leaving.push(pl);
    }
  }
  if (leaving.length) {
    career.squad = career.squad.filter((pl) => !leaving.includes(pl));
    messages.push(`↩️ Fin de prêt : ${leaving.map((pl) => pl.name).join(", ")} repart${leaving.length > 1 ? "ent" : ""} après 10 matchs.`);
  }
  if (await updateFansFavorite()) {
    const fav = career.squad.find((x) => x.key === career.vestiaire.fansFavoriteKey);
    if (fav) messages.push(`📣 Les fans ont leur chouchou : ${fav.name}, celui qui les a fait vibrer.`);
  }
  // Étape 11 : les camps vivent après chaque match — révélations de
  // rumeurs, commentaire presse, posts fans, rumeur éventuelle,
  // jugement de la direction tous les 5 matchs. Ne bloque jamais.
  try {
    const round = career.world ? career.world.round : playedThisSeason();
    const seasonMatches = seasonMatchesChronological();
    const blockStart = Math.floor(Math.max(0, round - 1) / 5) * 5;
    const res = campsAfterMatch(career, match, outcome, round, {
      clubForce: myClubInfo().club.force,
      blockMatches: seasonMatches.slice(blockStart, blockStart + 5),
    });
    messages.push(...res.messages);
    if (res.decision) {
      messages.push("⚖️ Les camps s'agitent : une décision t'attend dans l'écran Presse.");
    }
  } catch { /* les camps ne doivent jamais casser la saisie */ }
  return messages;
}


/* ---------- Écrans ---------- */
// Étape 9 : plus de redirection silencieuse. Les écrans qui exigent une
// carrière expliquent pourquoi et mènent directement à la création.
export function viewNeedCareer(title, desc) {
  app.innerHTML = `
    <h1>${esc(title)}</h1>
    <section class="card hero">
      <img class="hero-logo" src="icons/logo-or.svg" alt="iFutiball — Football Manager" width="240" height="264">
      <h2 style="margin-top:0">Crée d'abord une carrière</h2>
      <p class="lead">${esc(desc)}</p>
      <a class="btn btn-primary" href="#/nouvelle">⚽ Nouvelle carrière</a>
      <a class="btn btn-ghost" href="#/ligues">🏆 Voir les ligues eFootball</a>
      <button class="btn btn-ghost" id="need-import" type="button">Importer une carrière</button>
    </section>`;
  document.getElementById("need-import").addEventListener("click", () => importCareerFlow());
}


/* ---------- Tableau de bord FM (refonte Dawells 2026-12-22) ----------
   Centre de contrôle : essentiel d'abord (prochain match, dernier
   résultat, classement, forme, alertes), le reste en cartes
   compactes. Réutilise les résumés existants, aucune donnée nouvelle. */
/* Refonte visuelle Accueil (chantier B) : visuel d'abord, texte
   court, détail replié en .fold. Les résumés complets existants
   (monde, mercato, missions, vestiaire, pré-saison) restent
   accessibles tels quels dans les replis : aucune fonctionnalité
   supprimée, mêmes liens et mêmes ids d'action. Les helpers
   partagés avec les autres écrans ne sont pas modifiés. */
export function dashFoldHtml(label, innerHtml) {
  if (!innerHtml) return "";
  return `<details class="fold"><summary>${esc(label)} — Voir plus</summary><div class="fold-body">${innerHtml}</div></details>`;
}
export function dashGaugeHtml(pct) {
  const value = Math.max(0, Math.min(100, Math.round(pct || 0)));
  return `<div class="gauge" role="img" aria-label="${value} %"><div class="gauge-fill" style="width:${value}%"></div></div>`;
}
export function dashChipsHtml(chips) {
  const items = chips.filter(Boolean);
  if (!items.length) return "";
  return `<div class="badge-row">${items.map((c) =>
    `<span class="chip${c.cls ? ` chip--${c.cls}` : ""}">${esc(c.text)}</span>`).join("")}</div>`;
}
export function dashAlertsHtml() {
  if (!career) return "";
  const alerts = [];
  if (logicReady && !dossardsReady()) {
    alerts.push({ icon: "👕", text: "Vrai 23 et dossards à valider", href: "#/vestiaire" });
  }
  if (career.camps && career.camps.pendingDecision) {
    alerts.push({ icon: "⚖️", text: "Une décision des camps t'attend", href: "#/presse" });
  }
  if (logicReady) {
    const win = currentWindow();
    if (win.open) alerts.push({ icon: "🔁", text: `${win.label} · ${formatEUR(career.mercato.budgetEUR || 0)}`, href: "#/mercato" });
    const offers = (career.mercato.offers || []).filter((o) => o.status === "pending");
    if (offers.length) alerts.push({ icon: "📨", text: `${offers.length} offre${offers.length > 1 ? "s" : ""} reçue${offers.length > 1 ? "s" : ""}`, href: "#/mercato" });
  }
  if (career.owners && career.owners.fired) {
    alerts.push({ icon: "🚪", text: "Licencié : marché des entraîneurs", href: "#/vestiaire" });
  }
  if (!alerts.length) return "";
  return `<section class="card card--compact dash-alerts" aria-label="Alertes">
    <h2 style="margin-top:0">🔔 À traiter</h2>
    ${alerts.map((a) => `<a class="list-row dash-alert" href="${a.href}"><span aria-hidden="true">${a.icon}</span> ${esc(a.text)} <span class="dash-alert-arrow" aria-hidden="true">›</span></a>`).join("")}
  </section>`;
}
export function dashStatsHtml(stats) {
  const tiles = [
    { value: stats.played, label: "Joués" },
    { value: stats.wins, label: "Victoires" },
    { value: stats.draws, label: "Nuls" },
    { value: stats.losses, label: "Défaites" },
  ];
  return `<section class="card card--compact" aria-label="Bilan">
    <h2 style="margin-top:0">📊 Bilan</h2>
    <div class="stat-grid">${tiles.map((t) =>
      `<div class="stat-tile"><b>${t.value}</b><span>${t.label}</span></div>`).join("")}</div>
    ${dashChipsHtml([
      { text: `${stats.points} pts`, cls: "gold" },
      { text: `Buts ${stats.goalsFor}–${stats.goalsAgainst}` },
      { text: `Diff. ${stats.goalDiff > 0 ? "+" : ""}${stats.goalDiff}`, cls: "muted" },
      stats.streak && stats.streak.count > 1
        ? { text: `Série : ${stats.streak.count}× ${stats.streak.type}`, cls: "blue" } : null,
    ])}
    ${stats.form.length ? `<p class="club-meta" style="margin:8px 0 0">Forme
      <span class="form-badges" style="display:inline-flex;vertical-align:middle">${stats.form.map((o) => `<span class="badge badge-${o}">${o}</span>`).join("")}</span></p>` : ""}
  </section>`;
}
export function dashRankHtml() {
  if (!career || !logicReady) return "";
  ensureWorld();
  const pos = userLeaguePosition(career, LEAGUES);
  if (!pos) return "";
  const league = findLeague(pos.leagueId);
  return `<section class="card card--compact" aria-label="Classement">
    <h2 style="margin-top:0">🏆 Classement</h2>
    <div class="list-row"><span class="hero-num">${pos.rank}<small>e</small></span>
      <span class="list-row-main"><strong>${league ? esc(league.nom) : "Championnat"}</strong></span></div>
    ${dashChipsHtml([
      { text: `${pos.points} pts`, cls: "gold" },
      { text: `${pos.wins}V · ${pos.draws}N · ${pos.losses}D` },
    ])}
    <div class="match-actions"><a class="btn btn-ghost btn-small" href="#/monde">Classements, coupes & Europe</a></div>
  </section>`;
}
export function dashLastAndUpcomingHtml(stats) {
  const { upcoming, played } = sortMatches(career.matches);
  const last = played[0] || null;
  const next3 = upcoming.slice(0, 3);
  return `<section class="card card--compact">
    <h2 style="margin-top:0">⚽ Résultats</h2>
    ${last ? `<div class="list-row">${outcomeBadge(last)}
        <span class="list-row-main"><strong>${esc(matchTitle(last))}</strong>
        <small>${esc(matchMeta(last))}</small></span>
        <span class="list-row-value dash-score">${last.scoreFor}–${last.scoreAgainst}</span></div>`
    : `<div class="empty-state">Aucun résultat saisi.</div>`}
    ${next3.length ? dashFoldHtml("Prochains matchs", next3.map((m) =>
      `<div class="list-row"><span class="list-row-main"><strong>${esc(matchTitle(m))}</strong>
       <small>${esc(matchMeta(m))}</small></span></div>`).join("")) : ""}
    <div class="match-actions"><a class="btn btn-ghost btn-small" href="#/calendrier">📅 Mon calendrier</a>
    <a class="btn btn-ghost btn-small" href="#/stats">📊 Statistiques</a></div>
  </section>`;
}
export function dashMissionsHtml() {
  if (!career || !career.missions) return "";
  const ev = evaluateMissions(career);
  const done = ev.missions.filter((m) => m.status === "accomplie").length;
  return `<section class="card card--compact">
    <h2 style="margin-top:0">🎯 Missions</h2>
    ${dashGaugeHtml(ev.confidence)}
    ${dashChipsHtml([
      { text: `Confiance ${ev.confidence} %`, cls: "gold" },
      { text: `${done}/${ev.missions.length} accomplie${done > 1 ? "s" : ""}` },
    ])}
    <div class="match-actions"><a class="btn btn-ghost btn-small" href="#/missions">Voir mes missions</a></div>
    ${dashFoldHtml("Détail des missions", missionsSummaryHtml())}
  </section>`;
}
export function dashMercatoHtml() {
  if (!career || !logicReady) return "";
  ensureBudget();
  const win = currentWindow();
  return `<section class="card card--compact">
    <h2 style="margin-top:0">🔁 Mercato</h2>
    <div class="list-row"><span class="list-row-main"><strong>Budget</strong></span><span class="list-row-value">${moneyHtml(career.mercato.budgetEUR)}</span></div>
    ${dashGaugeHtml(career.mercato.fans)}
    ${dashChipsHtml([
      { text: `Fans ${career.mercato.fans} %`, cls: "blue" },
      { text: `${win.open ? "🟢" : "🔒"} ${win.label}`, cls: win.open ? "gold" : "muted" },
      { text: `Effectif ${career.squad.length}` },
    ])}
    <div class="match-actions">
      <a class="btn btn-ghost btn-small" href="#/mercato">Ouvrir le mercato</a>
      <a class="btn btn-ghost btn-small" href="#/mon-effectif">👥 Effectif · vrai 23 : ${(career.vestiaire && career.vestiaire.vrai23 ? career.vestiaire.vrai23.length : 0)}/23</a>
    </div>
    ${dashFoldHtml("Détail du mercato", mercatoSummaryHtml())}
  </section>`;
}
export function dashVestiaireHtml() {
  if (!career || !logicReady) return "";
  const v = career.vestiaire || {};
  const nameOf = (key) => {
    const pl = (career.squad || []).find((x) => x.key === key);
    return pl ? pl.name : null;
  };
  const owners = career.owners;
  return `<section class="card card--compact">
    <h2 style="margin-top:0">🗳️ Vestiaire</h2>
    ${dashGaugeHtml(v.jealousy || 0)}
    ${dashChipsHtml([
      { text: `Jalousie ${Math.round(v.jealousy || 0)} %` },
      nameOf(v.captainKey) ? { text: `©️ ${nameOf(v.captainKey)}`, cls: "gold" } : null,
      nameOf(v.fansFavoriteKey) ? { text: `📣 ${nameOf(v.fansFavoriteKey)}`, cls: "blue" } : null,
      owners && !owners.fired ? { text: `Propriétaires ${Math.round(owners.patience)} %`, cls: "muted" } : null,
      owners && owners.fired ? { text: "🚪 Licencié", cls: "gold" } : null,
      { text: dossardsReady() ? "👕 Vrai 23 validé" : "👕 Vrai 23 à valider", cls: dossardsReady() ? "muted" : "gold" },
    ])}
    <div class="match-actions">
      <a class="btn btn-ghost btn-small" href="#/vestiaire">🗳️ Vestiaire, dossards & votes</a>
      <a class="btn btn-ghost btn-small" href="#/ceremonie">🎉 Vote du joueur du mois</a>
    </div>
    ${dashFoldHtml("Détail du vestiaire", vestiaireSummaryHtml())}
  </section>`;
}
export function dashMondeHtml() {
  if (!career || !logicReady) return "";
  ensureWorld();
  const scenario = findScenario(career.scenarioId);
  const latest = career.world.news[0];
  const ceremonyIn = nextCeremonyRound(career.world.round) - career.world.round;
  return `<section class="card card--compact">
    <h2 style="margin-top:0">🌍 Monde & actualités</h2>
    ${dashChipsHtml([
      { text: `${scenario.icon} ${scenario.nom}`, cls: "gold" },
      { text: `Journée ${career.world.round}`, cls: "blue" },
      { text: `🎉 Cérémonie dans ${ceremonyIn} match${ceremonyIn > 1 ? "s" : ""}`, cls: "muted" },
    ])}
    ${latest ? `<div class="list-row"><span aria-hidden="true">${esc(latest.icon)}</span><span class="list-row-main">${esc(latest.text)}</span></div>`
      : `<div class="empty-state">Pas d'actualité pour l'instant.</div>`}
    <div class="match-actions">
      <a class="btn btn-ghost btn-small" href="#/presse">📰 Actualités</a>
      <a class="btn btn-ghost btn-small" href="#/monde">🌍 Monde</a>
      <a class="btn btn-ghost btn-small" href="#/monde?selections">Sélections</a>
      <a class="btn btn-ghost btn-small" href="#/ceremonie">🎉 Cérémonie du mois</a>
    </div>
    ${dashFoldHtml("Détail du monde", worldSummaryHtml())}
  </section>`;
}

export function viewHome() {
  if (!career) {
    app.innerHTML = `
      <section class="card hero hero-card">
        <img class="hero-logo" src="icons/logo-or.svg" alt="iFutiball — Football Manager" width="240" height="264">
        <h1>Ta Master League commence ici</h1>
        <p class="lead">Crée ta carrière, saisis tes résultats. Tout est sauvegardé sur ton téléphone.</p>
        <a class="btn btn-primary" href="#/nouvelle">⚽ Nouvelle carrière</a>
        <a class="btn btn-ghost" href="#/ligues">🏆 Ligues eFootball</a>
        <a class="btn btn-ghost" href="#/entraineurs">🧠 Entraîneurs</a>
        <a class="btn btn-ghost" href="#/joueurs">👟 Joueurs (Europe)</a>
        <button class="btn btn-ghost" id="home-import" type="button">Importer une carrière</button>
        <button class="btn btn-ghost" id="home-guide" type="button">🧭 Découvrir iFutiball avec le guide</button>
      </section>`;
    document.getElementById("home-import").addEventListener("click", () => importCareerFlow());
    document.getElementById("home-guide").addEventListener("click", () => {
      import("./guide.js").then((g) => g.startGuide({ hasCareer: false }))
        .catch(() => showToast("Guide impossible à charger, réessaie avec une connexion"));
    });
    return;
  }
  const stats = computeStats(career);
  const next = nextMatch(career);
  const coach = career.coachId ? findCoach(career.coachId) : null;
  const found = career.club.clubId ? clubAnywhere(career.club.clubId) : null;
  const honours = found ? honoursHtml(found.league, found.club, 36) : "";
  const nextChips = next ? dashChipsHtml([
    { text: next.venue === "domicile" ? "🏠 Domicile" : "✈️ Extérieur", cls: "blue" },
    next.matchday ? { text: `Journée ${next.matchday}`, cls: "gold" } : null,
    next.date ? { text: new Date(next.date + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" }) } : null,
    next.competition ? { text: next.competition, cls: "muted" } : null,
  ]) : "";
  app.innerHTML = `
    <header class="dash-head screen-head">
      <div class="club-head">
        ${crestHtml({ ...career.club, seed: career.club.clubId || career.club.name, logoId: career.club.clubId })}
        <div>
          <h1>${esc(career.club.name)}</h1>
          <div class="list-row">${coach ? coachAvatarHtml(coach, 36) : ""}
            <span>🧠 Manager incarné : <strong>${esc(career.manager)}</strong></span></div>
          ${dashChipsHtml([
            { text: `Saison ${seasonLabel(career)}`, cls: "gold" },
            { text: `Difficulté ${career.difficulty}` },
            careerLeagueLabel() ? { text: `🏆 ${careerLeagueLabel()}`, cls: "blue" } : null,
            career.managerProfile ? { text: `Réputation ${career.managerProfile.reputation}/100`, cls: "muted" } : null,
          ])}
        </div>
      </div>
      ${dashFoldHtml(coach ? "Manager & palmarès" : "Palmarès",
        `${coach ? `<div class="coach-home">${coachCardHtml(coach)}</div>` : ""}${honours}`)}
    </header>
    <section class="card hero-card dash-next">
      <span class="hero-label">▶️ Prochain match</span>
      ${next ? `
        <div class="match-teams">${matchTitle(next)}</div>
        ${nextChips}
        ${internationalClashHtml(next)}
        <div class="match-actions">
          <button class="btn btn-primary" id="home-result" type="button">✍️ Saisir le résultat</button>
          <a class="btn btn-ghost" href="#/calendrier">📅 Calendrier</a>
        </div>`
      : `<div class="empty-state">Aucun match à venir.</div>
         <div class="match-actions"><a class="btn btn-primary" href="#/calendrier">📅 Ajouter un match</a></div>`}
    </section>
    ${dashAlertsHtml()}
    <div class="dash-grid">
      ${dashStatsHtml(stats)}
      ${dashRankHtml()}
      ${dashLastAndUpcomingHtml(stats)}
    </div>
    <h2 class="section-title">Ton club</h2>
    <div class="dash-grid">
      ${dashMissionsHtml()}
      ${dashMercatoHtml()}
      ${dashVestiaireHtml()}
      ${dashMondeHtml()}
    </div>
    ${dashFoldHtml("🌴 Pré-saison", preseasonSummaryHtml())}
    <nav class="dash-quick" aria-label="Accès rapide">
      <a class="btn btn-primary" href="#/calendrier">▶️ Continuer</a>
      <a class="btn btn-ghost btn-small" href="#/mon-effectif">👥 Équipe</a>
      <a class="btn btn-ghost btn-small" href="#/mercato">🔁 Mercato</a>
      <a class="btn btn-ghost btn-small" href="#/monde">🌍 Monde</a>
      <a class="btn btn-ghost btn-small" href="#/presse">📰 Actualités</a>
      <a class="btn btn-ghost btn-small" href="#/ceremonie">🎉 Récompenses</a>
      <a class="btn btn-ghost btn-small" href="#/palmares">🏛️ Palmarès</a>
    </nav>`;
  const btn = document.getElementById("home-result");
  if (btn) btn.addEventListener("click", async () => {
      await ensureLogic();
      const mod = await import("./screen-calendar.js");
      mod.resultSheet(next);
    });
}


// Confirmation d'effacement (Dawells, 2026-12-22) : TOUT effacement
// ou remplacement destructif passe par ici. Code aléatoire de
// 4 chiffres, nouveau à chaque demande, affiché en bas sans indice,
// à recopier. Anti-erreur et anti-enfant : aucun bouton ne suffit.
export function confirmSheet(title, text, onConfirm, confirmLabel) {
  const code = generateDeletionCode();
  openSheet(title, `
    <p class="lead">${esc(text)}</p>
    <p class="lead">Voulez-vous vraiment effacer ? Recopie le code affiché en bas pour confirmer.</p>
    <div class="field deletion-code-field">
      <label for="c-code">Code de confirmation</label>
      <input id="c-code" type="text" inputmode="numeric" pattern="[0-9]{4}"
        maxlength="4" autocomplete="off" autocapitalize="off" spellcheck="false"
        aria-describedby="c-code-error" placeholder="••••">
      <div class="hint deletion-code-error" id="c-code-error" aria-live="polite"></div>
    </div>
    <button class="btn btn-danger" id="c-yes" type="button" disabled>${esc(confirmLabel || "Oui, supprimer")}</button>
    <button class="btn btn-ghost" id="c-no" type="button">Annuler</button>
    <p class="deletion-code-display" aria-label="Code à recopier : ${code.split("").join(" ")}">${code}</p>`);
  const input = document.getElementById("c-code");
  const yes = document.getElementById("c-yes");
  const error = document.getElementById("c-code-error");
  input.addEventListener("input", () => {
    input.value = input.value.replace(/\D/g, "").slice(0, 4);
    const ok = deletionCodeMatches(code, input.value);
    yes.disabled = !ok;
    error.textContent = input.value.length === 4 && !ok ? "Code incorrect." : "";
  });
  document.getElementById("c-no").addEventListener("click", closeSheet);
  let confirmed = false;
  const confirm = () => {
    // Un double tap ne doit pas appliquer deux fois l'effacement /
    // l'import destructif.
    if (confirmed || !deletionCodeMatches(code, input.value)) return;
    confirmed = true;
    yes.disabled = true;
    onConfirm();
  };
  yes.addEventListener("click", confirm);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); confirm(); }
  });
  setTimeout(() => input.focus({ preventScroll: true }), 60);
}



// Import partageable (v31) : validation complète, aperçu de ce que
// contient le fichier AVANT tout écrasement, code 4 chiffres si des
// données actuelles sont remplacées. En cas d'erreur : rien ne bouge.
export function importCareerFlow() {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "application/json,.json";
  input.addEventListener("change", async () => {
    const file = input.files[0];
    if (!file) return;
    let bundle;
    try {
      // Taille vérifiée AVANT lecture : charger un fichier énorme en
      // mémoire sur A15 pour le refuser ensuite ne sert à rien.
      if (file.size > 25 * 1024 * 1024) {
        throw new Error("Fichier trop gros pour iFutiball (25 Mo maximum). Rien n'a été importé.");
      }
      bundle = parseImportedBundle(await file.text());
    } catch (err) {
      openSheet("Import impossible", `
        <p class="lead">${esc(err && err.message ? err.message :
          "Fichier invalide : ce n'est pas un export iFutiball.")}</p>
        <button class="btn btn-primary" id="imp-close" type="button">Compris</button>`);
      document.getElementById("imp-close").addEventListener("click", closeSheet);
      return;
    }
    const { summary, warnings } = bundle;
    const imported = bundle.career;
    const importedPortraits = bundle.customPortraits;
    const importedManagers = bundle.customManagers;
    let applying = false;
    const apply = async () => {
      if (applying) return;
      applying = true;
      const problems = [];
      // Filet joueur : sauvegarde automatique AVANT import. Si
      // l'import écrase des données actuelles et que la sauvegarde
      // échoue, on annule tout (rien n'a encore été touché) plutôt
      // que détruire sans filet ; export manuel reste possible.
      const backup = await takeAutoBackup("avant-import");
      if (!backup.ok && destructive) {
        applying = false;
        openSheet("Import annulé pour protéger tes données", `
          <p class="lead">La sauvegarde automatique de tes données
          actuelles a échoué (stockage plein ou indisponible), donc
          l'import qui les remplacerait est annulé. Rien n'a été
          modifié. Exporte d'abord tes données depuis Réglages, ou
          libère de l'espace, puis réessaie.</p>
          <button class="btn btn-primary" id="imp-backup-close" type="button">Compris</button>`);
        document.getElementById("imp-backup-close")
          .addEventListener("click", closeSheet);
        return;
      }
      try {
        if (imported) {
          career = imported;
          ensureBudget(); ensureWorld();
        }
        if (Object.keys(importedPortraits).length) {
          customPortraits = await replaceCustomPortraits(importedPortraits);
        }
        if (importedManagers.length) {
          const merged = sanitizeCustomManagers([...importedManagers, ...customManagers]);
          const saved = await saveCustomManagers(merged);
          if (saved) customManagers = saved;
          else problems.push("managers créés non enregistrés (stockage plein ?)");
        } else if (imported && imported.managerProfile && imported.managerProfile.custom) {
          const recovered = coachFromProfile(imported.managerProfile);
          if (recovered && !customManagers.some((c) => c.id === recovered.id)) {
            const saved = await saveCustomManagers([recovered, ...customManagers]);
            if (saved) customManagers = saved;
            else problems.push("manager de la carrière non enregistré");
          }
        }
        applyImportedSettings(bundle.settings);
        if (career && !(await persist())) {
          problems.push("carrière importée mais sauvegarde impossible sur cet appareil");
        }
      } catch (_) {
        problems.push("une partie de l'import a échoué");
      }
      closeSheet();
      location.hash = "#/accueil"; render();
      // Jamais de faux succès : si un morceau n'a pas pu être
      // enregistré, on le dit au lieu d'afficher ✓.
      showToast(problems.length
        ? `Import partiel : ${problems.join(" ; ")}`
        : imported ? `Carrière importée : ${career.club.name} ✓`
        : "Données importées ✓");
    };
    const currentMarket = loadMarket();
    const mergedManagerIds = new Set(
      [...importedManagers, ...customManagers].map((m) => m.id));
    // La bibliothèque est plafonnée à 100 managers : au-delà, la
    // fusion en laisserait tomber en silence, c'est destructif.
    const managersOverflow = mergedManagerIds.size > 100;
    const destructive = Boolean(imported && career) ||
      (Object.keys(importedPortraits).length && Object.keys(customPortraits).length) ||
      importedManagers.some((m) => customManagers.some((c) => c.id === m.id &&
        JSON.stringify(c) !== JSON.stringify(m))) ||
      managersOverflow ||
      Boolean(bundle.settings.coachMarket &&
        JSON.stringify(bundle.settings.coachMarket) !==
          JSON.stringify(currentMarket) &&
        (currentMarket.refused.length ||
         currentMarket.simulatedSeasons || currentMarket.yearOffset));
    const lines = [
      summary.hasCareer
        ? `🏟️ Carrière : <strong>${esc(summary.clubName)}</strong>` +
          (summary.managerName ? ` · manager ${esc(summary.managerName)}` : "") +
          ` · saison ${summary.season} · ${summary.playedMatches}/${summary.matches} matchs joués · effectif ${summary.squadPlayers}`
        : "🏟️ Aucune carrière dans ce fichier (ta carrière actuelle ne sera pas touchée)",
      `🃏 Joueurs de collection : ${summary.collectionPlayers}`,
      `⭐ Managers créés : ${summary.customManagers}` +
        (summary.customManagerNames.length
          ? ` (${esc(summary.customManagerNames.slice(0, 6).join(", "))})` : "") +
        " — fusionnés avec les tiens",
      `🖼️ Portraits personnalisés : ${summary.customPortraits}` +
        (summary.customPortraits ? " — remplacent les tiens" : ""),
      summary.hasSettings ? "⚙️ Préférences locales incluses" : "",
      managersOverflow
        ? `⚠️ Bibliothèque de managers plafonnée à 100 : ${mergedManagerIds.size - 100} manager(s) ne pourront pas être gardés après fusion.`
        : "",
      `📦 Format schéma ${summary.sourceSchemaVersion}` +
        (summary.appVersion ? ` · exporté depuis iFutiball ${esc(summary.appVersion)}` : "") +
        (summary.exportedAt ? ` · ${esc(summary.exportedAt.slice(0, 10))}` : ""),
      ...warnings.map((w) => `⚠️ ${esc(w)}`),
      destructive
        ? "⚠️ Des données actuelles seront remplacées : le code de confirmation te sera demandé. Pense à exporter l'actuel d'abord si tu veux le garder."
        : "✅ Aucune donnée actuelle ne sera écrasée.",
    ].filter(Boolean);
    openSheet("Aperçu de l'import", `
      ${lines.map((l) => `<p class="lead">${l}</p>`).join("")}
      <button class="btn btn-primary" id="imp-apply" type="button">Importer ces données</button>
      <button class="btn btn-ghost" id="imp-cancel" type="button">Annuler</button>`);
    document.getElementById("imp-cancel").addEventListener("click", closeSheet);
    document.getElementById("imp-apply").addEventListener("click", () => {
      if (destructive) {
        confirmSheet("Remplacer les données actuelles ?",
          `L'import${imported ? ` de « ${imported.club.name} »` : ""} remplacera ${career && imported ? `ta carrière en cours (${career.club.name})` : "des données actuelles"}.`,
          apply, "Oui, remplacer");
      } else apply();
    });
  });
  input.click();
}



export function monthProgressHtml() {
  const round = career.world.round;
  const month = monthOfRound(Math.max(1, round));
  const next = nextCeremonyRound(round);
  return `📅 <strong>${esc(month.nom)}</strong> · mois ${month.numero} de la saison
    (journées ${month.fromRound}–${month.toRound}) · journée <strong>${round}</strong> ·
    🎉 prochaine cérémonie dans <strong>${next - round} match${next - round > 1 ? "s" : ""}</strong>
    (journée ${next})`;
}

// Setters d'état partagé pour les modules d'écran.
export function setCareer(v) {
  career = v;
  if (playersModule && playersModule.setRealTransferOverlay) {
    playersModule.setRealTransferOverlay(
      career && career.mercatoReel ? career.mercatoReel.moves || [] : []);
  }
}
export function setPendingClub(v) { pendingClub = v; }
export function setSelectedLeagueId(v) { selectedLeagueId = v; }
export function setLeaguesQuery(v) { leaguesQuery = v; }
export function setPlayersModule(v) { playersModule = v; }
export function setPlayersLoadError(v) { playersLoadError = v; }
export function setCustomPortraits(v) { customPortraits = v; }
/* ---------- Routage ---------- */
export const routes = {
  accueil: { view: viewHome },
  nouvelle: { load: () => import("./screen-create.js"), fn: "viewCreate" },
  "manager-personnalise": { load: () => import("./screen-create.js"), fn: "viewCustomManager" },
  calendrier: { load: () => import("./screen-calendar.js"), fn: "viewCalendar" },
  ligues: { load: () => import("./screen-calendar.js"), fn: "viewLeagues" },
  joueurs: { load: () => import("./screen-players.js"), fn: "viewPlayers" },
  mercato: { load: () => import("./screen-mercato.js"), fn: "viewMercato" },
  monde: { load: () => import("./screen-monde.js"), fn: "viewWorld" },
  ceremonie: { load: () => import("./screen-monde.js"), fn: "viewCeremony" },
  tirage: { load: () => import("./screen-tirages.js"), fn: "viewTirage" },
  "ballon-or": { load: () => import("./screen-tirages.js"), fn: "viewAnnualAwards" },
  presse: { load: () => import("./screen-presse.js"), fn: "viewPresse" },
  vestiaire: { load: () => import("./screen-vestiaire.js"), fn: "viewVestiaire" },
  "bilan-saison": { load: () => import("./screen-monde.js"), fn: "viewSeasonReview" },
  "mon-effectif": { load: () => import("./screen-mercato.js"), fn: "viewMySquad" },
  effectif: { load: () => import("./screen-players.js"), fn: "viewSquad" },
  entraineurs: { load: () => import("./screen-divers.js"), fn: "viewCoaches" },
  missions: { load: () => import("./screen-divers.js"), fn: "viewMissions" },
  stats: { load: () => import("./screen-divers.js"), fn: "viewStats" },
  palmares: { load: () => import("./screen-palmares.js"), fn: "viewPalmares" },
  reglages: { load: () => import("./screen-divers.js"), fn: "viewSettings" },
  soutenir: { load: () => import("./screen-divers.js"), fn: "viewSoutenir" },
};

/* ---------- Navigation horizontale FM + Bientôt disponible ----------
   Refonte Dawells 2026-12-22 : barre de rubriques horizontale
   (Accueil, Équipe, Compétitions, Mercato, Monde, Récompenses,
   Actualités, Plus) remplaçant le menu vertical plein écran.
   Tap sur une rubrique = panneau de sous-catégories sous la barre
   (mobile compact, desktop déroulant). Les items sans route réelle
   sont détectés automatiquement (navItemIsSoon) et affichent le
   badge « Bientôt disponible » ; jamais de badge sur du fonctionnel,
   jamais de bouton sans action. */
let openNavSectionId = null;
export function functionalRouteSet() { return new Set(Object.keys(routes)); }
export function closeNavPanel() {
  openNavSectionId = null;
  if (fmNavPanel) { fmNavPanel.hidden = true; fmNavPanel.innerHTML = ""; }
  if (fmNavBackdrop) fmNavBackdrop.hidden = true;
  if (fmNavBar) fmNavBar.querySelectorAll(".fm-nav-btn").forEach((b) =>
    b.setAttribute("aria-expanded", "false"));
}
export function openComingSoon(section, item) {
  closeNavPanel();
  openSheet(`${item.icon || "✨"} ${item.label}`, `
    <div class="soon-card">
      <img class="soon-logo" src="icons/logo-or-small.svg" alt="" width="84" height="93">
      <span class="soon-badge">Bientôt disponible</span>
      <p class="lead" style="margin:12px 0 6px">Cette fonctionnalité arrive prochainement dans iFutiball.</p>
      <p class="club-meta" style="margin:0">${esc(item.desc || "")}${section ? `<br>Rubrique ${esc(section.label)} — elle reste visible ici en attendant son arrivée.` : ""}</p>
      <button class="btn btn-primary" id="soon-ok" type="button" style="margin-top:16px">Compris, je continue ma carrière</button>
    </div>`);
  document.getElementById("soon-ok").addEventListener("click", closeSheet);
}
function navItemActive(item, routeName, routeParam) {
  return item.route === routeName && (item.param || "") === (routeParam || "");
}
function navPanelHtml(section) {
  const functional = functionalRouteSet();
  const [routeName, routeParam] = (location.hash.replace("#/", "") || "accueil").split("?");
  const items = section.items.map((item, i) => {
    if (navItemIsSoon(item, functional)) {
      return `<button class="fm-nav-item is-soon" type="button" data-soon="${i}" aria-label="${esc(item.label)}, bientôt disponible">
        <span class="fm-nav-item-icon" aria-hidden="true">${esc(item.icon || "•")}</span>
        <span class="fm-nav-item-text"><strong>${esc(item.label)}</strong><small>${esc(item.desc || "")}</small></span>
        <span class="soon-badge">Bientôt</span>
      </button>`;
    }
    const active = navItemActive(item, routeName, routeParam);
    return `<a class="fm-nav-item${active ? " active" : ""}" href="${esc(navItemHref(item))}" data-route="${esc(item.route)}">
      <span class="fm-nav-item-icon" aria-hidden="true">${esc(item.icon || "•")}</span>
      <span class="fm-nav-item-text"><strong>${esc(item.label)}</strong><small>${esc(item.desc || "")}</small></span>
      <span class="fm-nav-chevron" aria-hidden="true">›</span>
    </a>`;
  }).join("");
  return `<div class="fm-nav-panel-head"><span>${esc(section.icon)} ${esc(section.label)}</span>
      <button class="fm-nav-close" type="button" id="fm-nav-close" aria-label="Fermer le menu">✕</button></div>
    <div class="fm-nav-items">${items}</div>`;
}
// v37 (Dawells : « les menus ne sont pas vraiment séparés ») :
// 1) menu principal = 8 rubriques, toujours en haut ;
// 2) sous-menu persistant juste dessous, fond distinct, items de la
//    rubrique active en chips défilantes, item actif en or ;
// 3) contenu séparé par une ombre sous le bloc menu.
// Tap sur une autre rubrique = on y va directement (première
// sous-vue) ; tap sur la rubrique active = panneau overlay avec
// fond assombri et bouton ✕, jamais collé au contenu.
export function toggleNavSection(sectionId) {
  const section = NAV_SECTIONS.find((x) => x.id === sectionId);
  if (!section || !fmNavPanel) return;
  const [name, param] = (location.hash.replace("#/", "") || "accueil").split("?");
  const activeSection = navSectionForRoute(name, param);
  if (sectionId !== activeSection) {
    closeNavPanel();
    const first = navSectionEntryItem(section, functionalRouteSet());
    if (first) { location.hash = navItemHref(first); return; }
  }
  if (openNavSectionId === sectionId) { closeNavPanel(); return; }
  openNavSectionId = sectionId;
  fmNavPanel.innerHTML = navPanelHtml(section);
  fmNavPanel.hidden = false;
  if (fmNavBackdrop) fmNavBackdrop.hidden = false;
  fmNavBar.querySelectorAll(".fm-nav-btn").forEach((b) =>
    b.setAttribute("aria-expanded", String(b.dataset.section === sectionId)));
  const closeBtn = document.getElementById("fm-nav-close");
  if (closeBtn) closeBtn.addEventListener("click", closeNavPanel);
  fmNavPanel.querySelectorAll("[data-soon]").forEach((btn) => {
    btn.addEventListener("click", () =>
      openComingSoon(section, section.items[Number(btn.dataset.soon)]));
  });
  fmNavPanel.querySelectorAll("a.fm-nav-item").forEach((a) =>
    a.addEventListener("click", closeNavPanel));
}
export function renderSubnav(activeSection) {
  if (!fmSubnav) return;
  const section = NAV_SECTIONS.find((x) => x.id === activeSection) || NAV_SECTIONS[0];
  const functional = functionalRouteSet();
  const [routeName, routeParam] = (location.hash.replace("#/", "") || "accueil").split("?");
  fmSubnav.innerHTML = `<span class="fm-subnav-label">${esc(section.icon)} ${esc(section.label)} ›</span>` +
    section.items.map((item, i) => {
      if (navItemIsSoon(item, functional)) {
        return `<button class="fm-subnav-chip is-soon" type="button" data-sub-soon="${i}">${esc(item.icon || "")} ${esc(item.label)} <span class="soon-dot">Bientôt</span></button>`;
      }
      const active = navItemActive(item, routeName, routeParam);
      return `<a class="fm-subnav-chip${active ? " active" : ""}" href="${esc(navItemHref(item))}"${active ? ` aria-current="page"` : ""}>${esc(item.icon || "")} ${esc(item.label)}</a>`;
    }).join("");
  fmSubnav.querySelectorAll("[data-sub-soon]").forEach((btn) =>
    btn.addEventListener("click", () =>
      openComingSoon(section, section.items[Number(btn.dataset.subSoon)])));
  const activeChip = fmSubnav.querySelector(".fm-subnav-chip.active");
  if (activeChip && fmSubnav.scrollWidth > fmSubnav.clientWidth) {
    activeChip.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
}
export function buildNav() {
  if (!fmNavBar) return;
  fmNavBar.innerHTML = NAV_SECTIONS.map((section) =>
    `<button class="fm-nav-btn" type="button" role="menuitem" data-section="${esc(section.id)}"
       aria-haspopup="true" aria-expanded="false">
       <span aria-hidden="true">${esc(section.icon)}</span> ${esc(section.label)}
     </button>`).join("");
  fmNavBar.querySelectorAll(".fm-nav-btn").forEach((btn) =>
    btn.addEventListener("click", () => toggleNavSection(btn.dataset.section)));
  if (fmNavBackdrop) fmNavBackdrop.addEventListener("click", closeNavPanel);
  updateNavActive();
}
let lastNavSection = null;
export function updateNavActive() {
  if (!fmNavBar) return;
  const [name, param] = (location.hash.replace("#/", "") || "accueil").split("?");
  const activeSection = navSectionForRoute(name, param);
  fmNavBar.querySelectorAll(".fm-nav-btn").forEach((btn) => {
    const on = btn.dataset.section === activeSection;
    btn.classList.toggle("active", on);
    if (on) btn.setAttribute("aria-current", "page");
    else btn.removeAttribute("aria-current");
  });
  renderSubnav(activeSection);
  if (activeSection !== lastNavSection) {
    lastNavSection = activeSection;
    const btn = fmNavBar.querySelector(`[data-section="${activeSection}"]`);
    if (btn && fmNavBar.scrollWidth > fmNavBar.clientWidth) {
      btn.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }
}
document.addEventListener("click", (e) => {
  if (fmNav && openNavSectionId && !fmNav.contains(e.target)) closeNavPanel();
});

const loadedScreens = new Map();

let lastRouteKey = null;
let placeholderRouteKey = null;
let screenEnterTimer = null;
export function render() {
  const [name, param] = (location.hash.replace("#/", "") || "accueil").split("?");
  if (!routes[name]) {
    // Étape 9 : route inconnue expliquée au lieu d'un accueil silencieux.
    showToast("Écran introuvable, retour à l'accueil");
    location.hash = "#/accueil";
    return;
  }
  const routeKey = `${name}?${param || ""}`;
  // Sous-catégorie ancrée du même écran (Capitaine, Numéros,
  // Sélections) : l'écran est déjà rendu, on défile jusqu'à la
  // section sans tout reconstruire (fluidité + pas de clignotement).
  // Monde et Presse : le paramètre est un onglet, il re-rend l'écran.
  if (param && name !== "monde" && name !== "presse" &&
      lastRouteKey && lastRouteKey.split("?")[0] === name &&
      placeholderRouteKey !== routeKey) {
    const anchor = document.getElementById(param);
    if (anchor && app.contains(anchor)) {
      lastRouteKey = routeKey;
      closeNavPanel();
      updateNavActive();
      anchor.scrollIntoView();
      return;
    }
  }
  const sameScreen = routeKey === lastRouteKey;
  // Correctif clignotement (2026-12-22) : l'animation d'entrée
  // (screen-in) ne joue qu'à l'arrivée sur un écran, une seule fois.
  // Un re-rendu du même écran (atlas, action, recherche) ne la rejoue
  // jamais. Le placeholder de chargement d'un module ne consomme pas
  // l'entrée : le vrai écran qui suit garde son animation, une fois.
  const entering = !sameScreen || placeholderRouteKey === routeKey;
  clearTimeout(screenEnterTimer);
  app.classList.toggle("screen-enter", entering);
  if (entering) {
    screenEnterTimer = setTimeout(() => app.classList.remove("screen-enter"), 700);
  }
  const scrollY = window.scrollY;
  // Étape 9 : un re-rendu du même écran (atlas qui arrive) ne doit pas
  // effacer un formulaire en cours de saisie. On capture les champs
  // et le focus, on les restaure après le rendu synchrone.
  let savedFields = null, savedFocus = null;
  if (sameScreen) {
    savedFields = [...app.querySelectorAll("input[id], select[id], textarea[id]")]
      .filter((el) => el.type !== "file")
      .map((el) => [el.id, el.type === "checkbox" || el.type === "radio"
        ? el.checked : el.value]);
    if (document.activeElement && app.contains(document.activeElement)) {
      savedFocus = document.activeElement.id || null;
    }
  }
  const route = routes[name];
  if (route.view || loadedScreens.has(name)) {
    placeholderRouteKey = null;
    // Filet joueur : un écran qui plante au rendu donne l'écran
    // d'erreur propre (Recharger / Retour accueil), jamais une
    // page blanche ou figée. La carrière n'est pas touchée.
    const prevPhase = getErrorPhase();
    setErrorPhase("render");
    let renderOk = true;
    try {
      if (route.view) route.view(param);
      else loadedScreens.get(name)(param);
    } catch (err) {
      renderOk = false;
      const { entry } = recordError({ kind: "error",
        name: err && err.name, message: err && err.message,
        stack: err && err.stack, route: name, phase: "render" });
      showFatalErrorScreen(entry);
    } finally {
      setErrorPhase(prevPhase);
    }
    if (!renderOk) { lastRouteKey = routeKey; return; }
    if (prevPhase === "boot") setErrorPhase("ready");
  } else {
    placeholderRouteKey = routeKey;
    // Écran pas encore chargé : placeholder léger, puis rendu dès
    // l'arrivée du module (si Dawells est toujours sur cet écran).
    app.innerHTML = `<section class="card empty">⏳ Chargement de l'écran…</section>`;
    Promise.all([ensureLogic(), route.load()]).then(([, mod]) => {
      loadedScreens.set(name, mod[route.fn]);
      const [current] = (location.hash.replace("#/", "") || "accueil").split("?");
      if (current === name) render();
    }).catch((err) => {
      recordError({ kind: "rejection", name: err && err.name,
        message: `Écran ${name} impossible à charger : ` +
          `${(err && err.message) || err}`,
        stack: err && err.stack, route: name });
      // Ne pas écraser l'écran actuel si Dawells a navigué ailleurs
      // pendant le chargement raté.
      const [current] = (location.hash.replace("#/", "") || "accueil").split("?");
      if (current !== name) return;
      placeholderRouteKey = null;
      app.innerHTML = `<section class="card empty">Écran impossible à charger. Vérifie ta connexion puis réessaie.<br>
        <button class="btn btn-primary btn-small" type="button" onclick="location.reload()">🔄 Réessayer</button></section>`;
    });
    lastRouteKey = routeKey;
    return;
  }
  if (savedFields) {
    for (const [id, value] of savedFields) {
      const el = document.getElementById(id);
      if (!el || !app.contains(el)) continue;
      if (el.type === "checkbox" || el.type === "radio") el.checked = value;
      else if (el.value !== value && document.activeElement !== el) el.value = value;
      else if (savedFocus === id) el.value = value;
    }
    if (savedFocus) {
      const el = document.getElementById(savedFocus);
      if (el && app.contains(el)) el.focus({ preventScroll: true });
    }
  }
  updateNavActive();
  if (!sameScreen) {
    closeNavPanel();
    // Ancre de sous-catégorie (sélections, capitaine, dossards…) :
    // après le rendu, pas avant (étape 9). scroll-margin-top en CSS
    // compense les barres collantes.
    // v42 : monde/presse, le paramètre est un onglet, pas une ancre ;
    // défiler vers id="selections" laissait un premier écran quasi noir.
    const anchor = param && name !== "monde" && name !== "presse"
      ? document.getElementById(param) : null;
    if (anchor && app.contains(anchor)) anchor.scrollIntoView();
    else window.scrollTo(0, 0);
  } else if (scrollY > 0) {
    // Re-rendu du même écran (atlas prêt, recherche, action) : on ne
    // renvoie pas Dawells en haut de page ni ne ferme son menu.
    window.scrollTo(0, scrollY);
  }
  lastRouteKey = routeKey;
}

buildNav();
window.addEventListener("hashchange", render);
// v37 : tout placeholder d'atlas qui entre dans le DOM (écran, feuille,
// liste filtrée) est observé ; il ne charge que près du viewport.
if (typeof MutationObserver !== "undefined") {
  let scanTimer = null;
  const mo = new MutationObserver(() => {
    clearTimeout(scanTimer);
    scanTimer = setTimeout(() => scanLazyAssets(document), 30);
  });
  mo.observe(document.body, { childList: true, subtree: true });
}

(async () => {
  // Les trois lectures de démarrage en parallèle : avant, managers
  // puis carrière s'attendaient l'un l'autre avant le premier rendu.
  const [loadedManagers, loadedCareer, loadedPortraits] = await Promise.all([
    loadCustomManagers().catch(() => []),
    loadCareer().catch(() => null),
    loadCustomPortraits().catch(() => ({})),
  ]);
  customManagers = loadedManagers;
  career = loadedCareer;
  customPortraits = loadedPortraits;
  if (career && career.managerProfile && career.managerProfile.custom &&
      !customManagers.some((c) => c.id === career.coachId)) {
    const recovered = coachFromProfile(career.managerProfile);
    if (recovered) {
      const saved = await saveCustomManagers([recovered, ...customManagers]);
      if (saved) customManagers = saved;
    }
  }
  if (career && career.coachId && findCoach(career.coachId)) {
    // Migration douce des carrières de test : identité du manager
    // réel alignée (nom, profil, club actuel indiqué dans la base),
    // parcours choisi et sous-couche personnelle conservés.
    const coach = findCoach(career.coachId);
    const fresh = coachProfile(coach, LEAGUES);
    const oldProfile = career.managerProfile || {};
    career.manager = coach.nom;
    career.managerProfile = { ...fresh,
      ...Object.fromEntries(Object.entries(oldProfile).filter(([, v]) => v !== null && v !== undefined)),
      coachId: coach.id, nom: coach.nom,
      currentClubLeagueId: fresh.currentClubLeagueId,
      currentClubId: fresh.currentClubId,
      currentClubName: fresh.currentClubName,
      currentClubRealName: fresh.currentClubRealName };
  }
  if (career) {
    // Migration : si des matchs sont déjà joués sans effectif initialisé,
    // on l'initialise avant de synchroniser le monde (sélections).
    // Migration effectif/monde différée après chargement de la
    // logique au repos (voir loadLogicIdle), pour ne pas retarder
    // le premier rendu.
  }
  if (career) {
    const savedAt = new Date(career.updatedAt);
    if (!Number.isNaN(savedAt.getTime())) {
      const time = savedAt.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
      saveIndicator.textContent = `Sauvegardé ✓ ${time}`;
    }
  }
  render();
  initAtlasesWhenIdle();
  // Mercato réel : vérification automatique seulement pendant les
  // fenêtres de mercato réel, une fois par jour, jamais bloquante.
  // Hors fenêtre, aucun appel réseau pour ça (Dawells, 2026-12-23).
  const autoMercatoReel = () => {
    if (!career) return;
    import("./mercato-reel.js").then(async (mr) => {
      const state = mr.ensureMercatoReel(career);
      if (!mr.shouldAutoCheckMercatoReel(state)) return;
      try {
        const update = await mr.fetchMercatoReelUpdate();
        state.lastCheckAt = new Date().toISOString();
        const isNew = update.version > state.appliedVersion &&
          update.version > state.availableVersion;
        state.availableVersion = Math.max(state.availableVersion, update.version);
        await persist();
        if (isNew) {
          showToast(`🌍 Nouvelle mise à jour mercato réel v${update.version} disponible dans Mercato`);
          render();
        }
      } catch (_) { /* hors ligne : silencieux, réessai demain en fenêtre */ }
    }).catch(() => {});
  };
  if ("requestIdleCallback" in window) {
    requestIdleCallback(autoMercatoReel, { timeout: 5000 });
  } else setTimeout(autoMercatoReel, 1500);
  // Filet joueur : sauvegarde automatique du jour, au repos après
  // le premier rendu, seulement si une carrière existe et que la
  // dernière sauvegarde date de plus de 24 h. Jamais bloquante,
  // échec journalisé en silence.
  const autoDailyBackup = () => {
    if (!career) return;
    import("./backups-auto.js").then(async (mod) => {
      if (await mod.dailyBackupDue()) await takeAutoBackup("quotidienne");
    }).catch(() => {});
  };
  if ("requestIdleCallback" in window) {
    requestIdleCallback(autoDailyBackup, { timeout: 6000 });
  } else setTimeout(autoDailyBackup, 2000);
  // Guide nouveaux joueurs : chargé à la demande au repos, jamais
  // au démarrage. Carrière existante = désactivé par défaut sans
  // popup ; nouveau joueur sans carrière = proposition douce.
  const bootGuide = () => {
    import("./guide.js").then((g) => g.guideBoot({ hasCareer: Boolean(career) }))
      .catch(() => {});
  };
  if ("requestIdleCallback" in window) {
    requestIdleCallback(bootGuide, { timeout: 6000 });
  } else setTimeout(bootGuide, 2500);
  // Logique lourde au repos : les résumés de l'accueil apparaissent
  // ensuite sans retarder le premier affichage.
  const loadLogicIdle = () => ensureLogic().then(async () => {
    if (career) {
      if (!career.mercato.squadInitialized && playedThisSeason() > 0) {
        await ensureSquad();
      }
      if (ensureBudget() || ensureWorld() || ensurePreseason()) persist();
    }
    if ((location.hash.replace("#/", "") || "accueil").startsWith("accueil")) render();
  }).catch(() => {});
  if ("requestIdleCallback" in window) requestIdleCallback(loadLogicIdle, { timeout: 3000 });
  else setTimeout(loadLogicIdle, 800);
})();

// Enregistrement + mise à jour du service worker : script inline dans
// index.html (v7), pour débloquer aussi les clients prisonniers d'un
// ancien SW qui sert encore un vieux js/app.js depuis son cache.

// Ré-exports pour les modules d'écran (socle partagé).
export { CLUB_COLORS, CLUB_SUGGESTIONS, DIFFICULTIES, createCareer, createMatch, computeStats, matchOutcome, nextMatch, seasonLabel, sortMatches, initialsFromName, evaluateMissions, missionLabel, renewMissions, archiveAccomplishedMissions, SCENARIOS, TROPHY_TARGETS, findScenario } from "./model.js";
export { PATHS, COACHES, PLAYSTYLES, MANAGER_FORMATIONS, MANAGER_PHILOSOPHIES, findPath, playstyleLabel, coachProfile, coachCurrentClub, coachReputation, reputationLabel, coachPhilosophy, coachBaseStyles } from "./data-coaches.js";
export { loadCareer, saveCareer, deleteCareer, exportCareerJson, parseImportedCareer, parseImportedBundle, loadCustomPortraits, saveCustomPortrait, deleteCustomPortrait, replaceCustomPortraits, parseImportedPortraits, loadCustomManagers, saveCustomManagers, parseImportedCustomManagers } from "./store.js";
export { LEAGUES, findLeague, findClub, searchClubs, starsLabel, totalClubs, leaguesByDivision } from "./data-leagues.js";
