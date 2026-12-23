// iFutiball — filet joueur (lot A) : journal d'erreurs local +
// écran d'erreur propre. PREMIER import de js/app.js : évalué avant
// les autres modules, il installe les écouteurs globaux dès le
// démarrage (jamais de page blanche/figée sans explication).
// Politique : bénin connu (AbortError, ResizeObserver, extension)
// ignoré ; plantage démarrage/rendu ou app visiblement cassée =
// écran français Recharger/Retour accueil ; sinon journal seul +
// toast doux, app utilisable. Journal local plafonné à 50 : route
// (nom d'écran seul), version, message/pile tronqués, horodatage.
// Aucune donnée de carrière.
import { APP_VERSION } from "./version.js";

export const JOURNAL_KEY = "ifutiball-journal-erreurs-v1";
export const JOURNAL_MAX_ENTRIES = 50;
export const JOURNAL_MESSAGE_MAX = 300;
export const JOURNAL_STACK_MAX = 800;

export function truncateText(value, max) {
  const text = String(value ?? "");
  return text.length <= max ? text : `${text.slice(0, Math.max(0, max - 1))}…`;
}

// Route = nom d'écran seul, jamais le paramètre (ids/noms).
export function sanitizeRoute(hash) {
  const name = String(hash || "").replace(/^#\/?/, "").split(/[?/]/)[0];
  return /^[a-z0-9-]{1,40}$/.test(name) ? name : "accueil";
}

const BENIGN_MESSAGE = /ResizeObserver loop|user aborted|request was aborted|The operation was aborted|AbortError/i;
const EXTENSION_SOURCE = /(?:chrome|moz|safari-web|safari)-extension:\/\//i;

export function isBenignError(info = {}) {
  const name = String(info.name || "");
  const message = String(info.message || "");
  if (name === "AbortError") return true;
  if (BENIGN_MESSAGE.test(message)) return true;
  if (EXTENSION_SOURCE.test(String(info.filename || ""))) return true;
  if (EXTENSION_SOURCE.test(String(info.stack || "")) &&
      !/ifutiball|\/js\//.test(String(info.stack || ""))) return true;
  return false;
}

// Décision pure, testable : "ignore" | "journal" | "screen".
export function decideErrorAction(info = {}) {
  if (isBenignError(info)) return "ignore";
  if (info.phase === "boot" || info.phase === "render") return "screen";
  if (info.appBroken) return "screen";
  return "journal";
}

function cleanStack(stack) {
  // Pile tronquée, URLs réduites au nom de fichier.
  return truncateText(String(stack || "")
    .replace(/https?:\/\/[^\s)]*?\/([^\s/)]+\.js)/g, "$1")
    .replace(/\?[^\s)]*/g, ""), JOURNAL_STACK_MAX);
}

export function makeJournalEntry(info = {}, now = new Date()) {
  return {
    at: now.toISOString(),
    route: sanitizeRoute(info.route),
    version: String(info.version || APP_VERSION).slice(0, 20),
    kind: info.kind === "rejection" ? "rejection" : "error",
    name: truncateText(info.name || "Error", 60),
    message: truncateText(info.message || "Erreur inconnue",
      JOURNAL_MESSAGE_MAX),
    stack: cleanStack(info.stack),
    count: 1,
  };
}

// Ajout pur : plafond strict, doublon consécutif fusionné (compteur).
export function appendJournalEntry(entries, entry,
  max = JOURNAL_MAX_ENTRIES) {
  const list = Array.isArray(entries) ? [...entries] : [];
  const last = list[list.length - 1];
  if (last && last.route === entry.route && last.name === entry.name &&
      last.message === entry.message &&
      Math.abs(Date.parse(entry.at) - Date.parse(last.at)) < 60000) {
    list[list.length - 1] = { ...last, at: entry.at,
      count: Math.min(999, (last.count || 1) + 1) };
    return list;
  }
  list.push(entry);
  return list.slice(-Math.max(1, max));
}

function defaultStorage() {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch (_) { return null; }
}

export function loadJournal(storage = defaultStorage()) {
  try {
    const raw = storage && storage.getItem(JOURNAL_KEY);
    const list = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(list)) return [];
    return list.filter((e) => e && typeof e === "object" &&
      typeof e.at === "string" && typeof e.message === "string")
      .slice(-JOURNAL_MAX_ENTRIES)
      .map((e) => makeJournalEntry({ ...e, route: e.route },
        new Date(e.at)));
  } catch (_) { return []; }
}

export function saveJournal(entries, storage = defaultStorage()) {
  try {
    if (!storage) return false;
    storage.setItem(JOURNAL_KEY,
      JSON.stringify((entries || []).slice(-JOURNAL_MAX_ENTRIES)));
    return true;
  } catch (_) { return false; }
}

export function clearJournal(storage = defaultStorage()) {
  try {
    if (storage) storage.removeItem(JOURNAL_KEY);
    return true;
  } catch (_) { return false; }
}

// Enregistre selon la décision. Ne lève jamais.
export function recordError(info = {}, opts = {}) {
  try {
    const action = decideErrorAction(info);
    if (action === "ignore") return { action, entry: null };
    const entry = makeJournalEntry(info, opts.now || new Date());
    const storage = opts.storage === undefined
      ? defaultStorage() : opts.storage;
    saveJournal(appendJournalEntry(loadJournal(storage), entry), storage);
    return { action, entry };
  } catch (_) {
    return { action: "journal", entry: null };
  }
}

// Export lisible/partageable, sans donnée de carrière.
export function formatJournalExport(entries, now = new Date()) {
  const list = Array.isArray(entries) ? entries : [];
  const lines = [
    `Journal d'erreurs iFutiball ${APP_VERSION}`,
    `Exporté le ${now.toISOString()} · ${list.length} entrée(s)`,
    "Aucune donnée de carrière dans ce fichier.",
    "",
  ];
  for (const e of list) {
    lines.push(`[${e.at}] écran=${e.route} version=${e.version} ` +
      `type=${e.kind}${e.count > 1 ? ` ×${e.count}` : ""}`);
    lines.push(`${e.name} : ${e.message}`);
    if (e.stack) lines.push(e.stack);
    lines.push("");
  }
  if (!list.length) lines.push("Aucune erreur enregistrée. 🎉");
  return lines.join("\n");
}

/* Phase : boot -> render (rendu synchrone) -> ready. Pilotée par app.js. */
let phase = "boot";
export function setErrorPhase(next) {
  if (next === "boot" || next === "render" || next === "ready") phase = next;
}
export function getErrorPhase() { return phase; }

let handlers = {};
let installed = false;
let fatalShown = false;

function appLooksBroken() {
  try {
    if (typeof handlers.isAppBroken === "function") {
      return Boolean(handlers.isAppBroken());
    }
    const root = document.getElementById("app");
    return !root || !root.childElementCount ||
      Boolean(root.querySelector(".loading-card"));
  } catch (_) { return false; }
}

function currentRoute() {
  try { return sanitizeRoute(window.location.hash); }
  catch (_) { return "accueil"; }
}

function handleGlobalError(info) {
  // Anti-boucle : écran déjà affiché = journal seul.
  try {
    const { action, entry } = recordError({
      ...info, route: currentRoute(), phase,
      appBroken: phase === "ready" ? appLooksBroken() : false,
    });
    if (action === "screen" && !fatalShown) {
      showFatalErrorScreen(entry || makeJournalEntry(info));
    } else if (action === "journal" &&
        typeof handlers.onSoftError === "function") {
      try { handlers.onSoftError(entry); } catch (_) { /* toast */ }
    }
  } catch (_) { /* le filet ne plante pas */ }
}

// Idempotent : défauts à l'évaluation, callbacks ensuite via app.js.
export function installErrorJournal(opts = {}) {
  handlers = { ...handlers, ...opts };
  if (installed || typeof window === "undefined" ||
      typeof window.addEventListener !== "function") return false;
  installed = true;
  window.addEventListener("error", (event) => {
    try {
      // Ressource (image/atlas) en échec : pas un plantage, ignoré.
      if (event && event.target && event.target !== window &&
          event.target.tagName) return;
      const err = event && event.error;
      handleGlobalError({
        kind: "error",
        name: err && err.name,
        message: (err && err.message) || (event && event.message) ||
          "Erreur inconnue",
        stack: err && err.stack,
        filename: event && event.filename,
      });
    } catch (_) { /* idem */ }
  });
  window.addEventListener("unhandledrejection", (event) => {
    try {
      const reason = event && event.reason;
      handleGlobalError({
        kind: "rejection",
        name: reason && reason.name,
        message: (reason && reason.message) ||
          (typeof reason === "string" ? reason : "Promesse rejetée"),
        stack: reason && reason.stack,
      });
    } catch (_) { /* idem */ }
  });
  return true;
}

export function hasFatalErrorScreen() { return fatalShown; }
export function hideFatalErrorScreen() {
  fatalShown = false;
  try {
    const el = document.getElementById("ifutiball-fatal");
    if (el) el.remove();
  } catch (_) { /* rien à cacher */ }
}

// Écran d'erreur FR, styles inline, DOM en textContent. Ne lève jamais.
export function showFatalErrorScreen(entry) {
  try {
    if (typeof document === "undefined" || !document.body) return false;
    hideFatalErrorScreen();
    fatalShown = true;
    const overlay = document.createElement("div");
    overlay.id = "ifutiball-fatal";
    overlay.setAttribute("role", "alertdialog");
    overlay.setAttribute("aria-label", "Écran d'erreur iFutiball");
    overlay.style.cssText = "position:fixed;inset:0;z-index:9999;" +
      "background:#071426;color:#f5f7ff;display:flex;align-items:center;" +
      "justify-content:center;padding:20px;box-sizing:border-box;" +
      "font-family:system-ui,sans-serif";
    const card = document.createElement("div");
    card.style.cssText = "max-width:420px;width:100%;background:#0c1d38;" +
      "border:1px solid rgba(255,214,0,.45);border-radius:16px;" +
      "padding:22px;box-sizing:border-box";
    const title = document.createElement("h1");
    title.textContent = "⚠️ Oups, un écran a planté";
    title.style.cssText = "font-size:22px;margin:0 0 10px";
    const text = document.createElement("p");
    text.textContent = "Pas de panique : ta carrière est sauvegardée " +
      "sur ton téléphone et n'a pas été touchée. Recharge l'app, ou " +
      "reviens à l'accueil pour continuer. Le souci a été noté dans " +
      "Réglages → Sécurité & journal.";
    text.style.cssText = "margin:0 0 14px;line-height:1.5;color:#c9d4ee";
    const detail = document.createElement("p");
    detail.textContent = entry
      ? truncateText(`${entry.name} : ${entry.message}`, 180) : "";
    detail.style.cssText = "margin:0 0 16px;font-size:13px;color:#8fa3c8;" +
      "word-break:break-word";
    const mkBtn = (label, primary, onClick) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = label;
      btn.style.cssText = "display:block;width:100%;padding:13px;" +
        "margin:0 0 10px;border-radius:12px;font-size:16px;cursor:pointer;" +
        (primary
          ? "background:#FFD600;color:#071426;border:0;font-weight:700"
          : "background:transparent;color:#f5f7ff;" +
            "border:1px solid rgba(245,247,255,.4)");
      btn.addEventListener("click", () => {
        try { onClick(); } catch (_) {
          try { window.location.reload(); } catch (_) { /* figé */ }
        }
      });
      return btn;
    };
    card.append(title, text, detail,
      mkBtn("🔄 Recharger l'app", true, () => window.location.reload()),
      mkBtn("🏠 Retour à l'accueil", false, () => {
        hideFatalErrorScreen();
        if (phase === "boot") {
          // Démarrage cassé : repartir proprement sur l'accueil.
          window.location.hash = "#/accueil";
          window.location.reload();
          return;
        }
        window.location.hash = "#/accueil";
        if (typeof handlers.onHome === "function") handlers.onHome();
      }));
    overlay.append(card);
    document.body.append(overlay);
    return true;
  } catch (_) {
    fatalShown = false;
    return false;
  }
}

// Installation immédiate, avant la première ligne de app.js.
installErrorJournal();
