// iFutiball — sauvegarde automatique locale.
// IndexedDB en principal, repli localStorage si IndexedDB est indisponible.
// Une seule carrière à l'étape 1 ; la clé est versionnée pour la suite.
// Étape 6 : portraits personnalisés des joueurs (images choisies par
// l'utilisateur sur son appareil), stockés localement, jamais envoyés
// sur un serveur. Base v2 : ajout du magasin « portraits » sans toucher
// à la carrière existante.

import { normalizeCareer } from "./model.js";
import { sanitizeCustomManagers } from "./data-coaches.js";

const DB_NAME = "ifutiball";
const DB_STORE = "carriere";
const DB_PORTRAITS = "portraits";
const DB_MANAGERS = "managers-personnalises";
const KEY = "carriere-v1";
const LS_KEY = "ifutiball-carriere-v1";
const LS_PORTRAITS_KEY = "ifutiball-portraits-v1";
const LS_MANAGERS_KEY = "ifutiball-managers-personnalises-v1";

// v17 : connexion IndexedDB réutilisée. Avant, chaque opération
// rouvrait la base, et les portraits personnalisés faisaient une
// ouverture + une transaction PAR portrait au démarrage.
let dbPromise = null;
function idbOpen() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === "undefined") return reject(new Error("no-idb"));
      const req = indexedDB.open(DB_NAME, 3);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE);
        if (!db.objectStoreNames.contains(DB_PORTRAITS)) db.createObjectStore(DB_PORTRAITS);
        if (!db.objectStoreNames.contains(DB_MANAGERS)) db.createObjectStore(DB_MANAGERS);
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onclose = () => { dbPromise = null; };
        resolve(db);
      };
      req.onerror = () => { dbPromise = null; reject(req.error); };
    });
  }
  return dbPromise;
}

function idbOp(storeName, mode, run) {
  return idbOpen().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, mode);
        const req = run(tx.objectStore(storeName));
        tx.oncomplete = () => resolve(req ? req.result : undefined);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error || new Error("idb-abort"));
      })
  );
}

export async function loadCareer() {
  // Étape 9 : comparer les deux copies par updatedAt — si IndexedDB a
  // échoué une fois, la copie localStorage plus récente ne doit pas
  // être ignorée (rollback silencieux de la carrière).
  let fromIdb = null, fromLs = null;
  try {
    fromIdb = normalizeCareer(await idbOp(DB_STORE, "readonly", (s) => s.get(KEY)));
  } catch (_) { /* repli ci-dessous */ }
  try {
    const text = localStorage.getItem(LS_KEY);
    if (text) fromLs = normalizeCareer(JSON.parse(text));
  } catch (_) { /* stockage indisponible */ }
  if (fromIdb && fromLs) {
    return String(fromLs.updatedAt || "") > String(fromIdb.updatedAt || "")
      ? fromLs : fromIdb;
  }
  return fromIdb || fromLs;
}

export async function saveCareer(career) {
  career.updatedAt = new Date().toISOString();
  // v17 : une seule sérialisation (avant : stringify + parse +
  // stringify, synchrone, à chaque action). Le texte sert au repli
  // localStorage, l'objet parsé à IndexedDB.
  const text = JSON.stringify(career);
  let saved = false;
  try {
    await idbOp(DB_STORE, "readwrite", (s) => s.put(JSON.parse(text), KEY));
    saved = true;
  } catch (_) { /* repli ci-dessous */ }
  try {
    localStorage.setItem(LS_KEY, text);
    saved = true;
  } catch (_) { /* quota / mode privé */ }
  return saved;
}

export async function deleteCareer() {
  try { await idbOp(DB_STORE, "readwrite", (s) => s.delete(KEY)); } catch (_) {}
  try { localStorage.removeItem(LS_KEY); } catch (_) {}
}

/* ---------- Portraits personnalisés (étape 6) ---------- */
// Clé joueur : « clubId|nom normalisé ». Valeur : data URL image carrée
// redimensionnée côté client (voir app.js). Tout reste sur l'appareil.

export async function loadCustomPortraits() {
  try {
    // v17 : une seule transaction, clés et valeurs en parallèle.
    const db = await idbOpen();
    const entries = await new Promise((resolve, reject) => {
      const tx = db.transaction(DB_PORTRAITS, "readonly");
      const store = tx.objectStore(DB_PORTRAITS);
      const keysReq = store.getAllKeys();
      const valsReq = store.getAll();
      tx.oncomplete = () => {
        const out = {};
        (keysReq.result || []).forEach((k, i) => { out[k] = valsReq.result[i]; });
        resolve(out);
      };
      tx.onerror = () => reject(tx.error);
    });
    if (entries && Object.keys(entries).length) return entries;
  } catch (_) { /* repli ci-dessous */ }
  try {
    const text = localStorage.getItem(LS_PORTRAITS_KEY);
    if (text) return JSON.parse(text) || {};
  } catch (_) { /* stockage indisponible */ }
  return {};
}

export async function saveCustomPortrait(key, dataUrl) {
  let saved = false;
  try {
    await idbOp(DB_PORTRAITS, "readwrite", (s) => s.put(dataUrl, key));
    saved = true;
  } catch (_) { /* repli ci-dessous */ }
  if (!saved) {
    try {
      const all = JSON.parse(localStorage.getItem(LS_PORTRAITS_KEY) || "{}");
      all[key] = dataUrl;
      localStorage.setItem(LS_PORTRAITS_KEY, JSON.stringify(all));
      saved = true;
    } catch (_) { /* quota */ }
  }
  return saved;
}

export async function deleteCustomPortrait(key) {
  try { await idbOp(DB_PORTRAITS, "readwrite", (s) => s.delete(key)); } catch (_) {}
  try {
    const all = JSON.parse(localStorage.getItem(LS_PORTRAITS_KEY) || "{}");
    delete all[key];
    localStorage.setItem(LS_PORTRAITS_KEY, JSON.stringify(all));
  } catch (_) {}
}

export async function replaceCustomPortraits(portraits) {
  const clean = sanitizePortraits(portraits);
  try {
    await idbOp(DB_PORTRAITS, "readwrite", (s) => s.clear());
    for (const [k, v] of Object.entries(clean)) {
      await idbOp(DB_PORTRAITS, "readwrite", (s) => s.put(v, k));
    }
  } catch (_) { /* repli ci-dessous */ }
  try {
    localStorage.setItem(LS_PORTRAITS_KEY, JSON.stringify(clean));
  } catch (_) { /* quota */ }
  return clean;
}

function sanitizePortraits(portraits) {
  const out = {};
  if (!portraits || typeof portraits !== "object") return out;
  for (const [k, v] of Object.entries(portraits)) {
    if (typeof k === "string" && k.length <= 200 &&
        typeof v === "string" && v.startsWith("data:image/") && v.length <= 600000) {
      out[k] = v;
    }
  }
  return out;
}

export function exportCareerJson(career, customPortraits, customManagers) {
  const payload = { app: "iFutiball", exportedAt: new Date().toISOString(), career };
  const clean = sanitizePortraits(customPortraits);
  if (Object.keys(clean).length) payload.customPortraits = clean;
  const managers = sanitizeCustomManagers(customManagers);
  if (managers.length) payload.customManagers = managers;
  return JSON.stringify(payload, null, 2);
}

export function parseImportedCareer(text) {
  const data = JSON.parse(text);
  const career = normalizeCareer(data && data.career ? data.career : data);
  if (!career) throw new Error("Fichier de carrière invalide");
  return career;
}

export function parseImportedPortraits(text) {
  try {
    const data = JSON.parse(text);
    return sanitizePortraits(data && data.customPortraits);
  } catch (_) {
    return {};
  }
}


/* ---------- Managers personnalisés verrouillés ---------- */
// Bibliothèque séparée de la carrière : un manager créé reste
// choisissable pour les prochaines carrières, même après suppression
// d'une carrière. Il n'existe aucune fonction de modification : on
// crée (une fois, après récapitulatif) ou on efface (avec code).
export async function loadCustomManagers() {
  try {
    const value = await idbOp(DB_MANAGERS, "readonly", (s) => s.get(KEY));
    const clean = sanitizeCustomManagers(value);
    if (clean.length) return clean;
  } catch (_) { /* repli ci-dessous */ }
  try {
    const text = localStorage.getItem(LS_MANAGERS_KEY);
    if (text) return sanitizeCustomManagers(JSON.parse(text));
  } catch (_) { /* stockage indisponible */ }
  return [];
}

export async function saveCustomManagers(managers) {
  const clean = sanitizeCustomManagers(managers);
  let saved = false;
  try {
    await idbOp(DB_MANAGERS, "readwrite", (s) => s.put(clean, KEY));
    saved = true;
  } catch (_) { /* repli ci-dessous */ }
  try {
    localStorage.setItem(LS_MANAGERS_KEY, JSON.stringify(clean));
    saved = true;
  } catch (_) { /* quota / mode privé */ }
  return saved ? clean : null;
}

export function parseImportedCustomManagers(text) {
  try {
    const data = JSON.parse(text);
    return sanitizeCustomManagers(data && data.customManagers);
  } catch (_) {
    return [];
  }
}
