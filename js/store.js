// iFutiball — sauvegarde automatique locale.
// IndexedDB en principal, repli localStorage si IndexedDB est indisponible.
// Une seule carrière à l'étape 1 ; la clé est versionnée pour la suite.
// Étape 6 : portraits personnalisés des joueurs (images choisies par
// l'utilisateur sur son appareil), stockés localement, jamais envoyés
// sur un serveur. Base v2 : ajout du magasin « portraits » sans toucher
// à la carrière existante.
//
// Chasse aux bugs socle : chaque donnée vit en double (IndexedDB +
// localStorage). Avant, seule la carrière comparait les dates des
// deux copies ; managers et portraits préféraient toujours IndexedDB,
// donc une écriture IndexedDB ratée (puis réussie en localStorage)
// était perdue au rechargement, et un effacement raté côté IndexedDB
// ressuscitait la carrière. Maintenant chaque copie porte une petite
// métadonnée d'horodatage (clés *-meta, rétrocompatible : les
// anciennes sauvegardes sans meta sont lues comme avant), la copie la
// plus récente gagne, et l'effacement de la carrière laisse une
// « tombe » datée qui empêche toute résurrection.

import { normalizeCareer } from "./model.js";
import { validateCareer } from "./career-validation.js";
import { sanitizeCustomManagers } from "./data-coaches.js";
import { exportPlayerDataJson, parseImportedBundle, sanitizePortraits }
  from "./data-transfer.js";

const DB_NAME = "ifutiball";
const DB_STORE = "carriere";
const DB_PORTRAITS = "portraits";
const DB_MANAGERS = "managers-personnalises";
const KEY = "carriere-v1";
const LS_KEY = "ifutiball-carriere-v1";
const LS_PORTRAITS_KEY = "ifutiball-portraits-v1";
const LS_MANAGERS_KEY = "ifutiball-managers-personnalises-v1";
const LS_CAREER_META_KEY = "ifutiball-carriere-meta-v1";
const LS_PORTRAITS_META_KEY = "ifutiball-portraits-meta-v1";
const LS_MANAGERS_META_KEY = "ifutiball-managers-meta-v1";
const IDB_CAREER_META_KEY = "carriere-meta";
const IDB_PORTRAITS_META_KEY = "portraits-meta";
const IDB_MANAGERS_META_KEY = "managers-meta";

// v17 : connexion IndexedDB réutilisée. Avant, chaque opération
// rouvrait la base, et les portraits personnalisés faisaient une
// ouverture + une transaction PAR portrait au démarrage.
let dbPromise = null;
function idbOpen() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === "undefined") return reject(new Error("no-idb"));
      const req = indexedDB.open(DB_NAME, 3);
      // Une ouverture bloquée (autre onglet sur une vieille version,
      // navigateur qui coince) ne doit jamais figer le démarrage sur
      // l'écran de chargement : au bout de 5 s on bascule sur le
      // repli localStorage, qui contient les mêmes données.
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        dbPromise = null;
        reject(new Error("idb-timeout"));
      }, 5000);
      const fail = (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        dbPromise = null;
        reject(err || new Error("idb-error"));
      };
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE);
        if (!db.objectStoreNames.contains(DB_PORTRAITS)) db.createObjectStore(DB_PORTRAITS);
        if (!db.objectStoreNames.contains(DB_MANAGERS)) db.createObjectStore(DB_MANAGERS);
      };
      req.onsuccess = () => {
        const db = req.result;
        if (settled) { try { db.close(); } catch (_) {} return; }
        settled = true;
        clearTimeout(timer);
        db.onclose = () => { dbPromise = null; };
        resolve(db);
      };
      req.onerror = () => fail(req.error);
      req.onblocked = () => fail(new Error("idb-blocked"));
    });
  }
  return dbPromise;
}

function idbTx(storeNames, mode, run) {
  return idbOpen().then(
    (db) =>
      new Promise((resolve, reject) => {
        let req;
        const tx = db.transaction(storeNames, mode);
        try {
          req = run(tx);
        } catch (err) {
          try { tx.abort(); } catch (_) {}
          reject(err);
          return;
        }
        tx.oncomplete = () => resolve(req ? req.result : undefined);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error || new Error("idb-abort"));
      })
  );
}

function lsReadJson(key) {
  try {
    const text = localStorage.getItem(key);
    return text ? JSON.parse(text) : null;
  } catch (_) {
    return null;
  }
}
function lsWriteJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (_) {
    return false;
  }
}
const metaTime = (meta, field) =>
  meta && typeof meta[field] === "string" ? meta[field] : "";

// Lot C (v40) : validation des frontières au chargement. La copie
// brute passe par validateCareer (réparations douces listées, jamais
// de perte silencieuse) avant normalizeCareer. Carrière saine :
// zéro réparation, comportement inchangé. Le dernier rapport est
// exposé pour diagnostic (console + écrans éventuels).
export let lastCareerValidation = null;
function checkedCareer(raw) {
  if (!raw) return null;
  const report = validateCareer(raw);
  lastCareerValidation = report;
  if (report.repairs.length) {
    console.warn("[iFutiball] Carrière réparée au chargement :",
      report.repairs);
  }
  return report.ok ? normalizeCareer(report.career) : null;
}

export async function loadCareer() {
  // Étape 9 : comparer les deux copies par updatedAt — si IndexedDB a
  // échoué une fois, la copie localStorage plus récente ne doit pas
  // être ignorée (rollback silencieux de la carrière).
  let fromIdb = null, idbMeta = null;
  try {
    const db = await idbOpen();
    const read = await new Promise((resolve, reject) => {
      const tx = db.transaction(DB_STORE, "readonly");
      const store = tx.objectStore(DB_STORE);
      const careerReq = store.get(KEY);
      const metaReq = store.get(IDB_CAREER_META_KEY);
      tx.oncomplete = () => resolve({
        career: careerReq.result, meta: metaReq.result || null,
      });
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error("idb-abort"));
    });
    fromIdb = checkedCareer(read.career);
    idbMeta = read.meta;
  } catch (_) { /* repli ci-dessous */ }
  const lsMeta = lsReadJson(LS_CAREER_META_KEY);
  // Tombe d'effacement : si la carrière a été effacée après sa
  // dernière sauvegarde, aucune copie survivante ne doit revenir.
  const deletedAt = [metaTime(idbMeta, "deletedAt"), metaTime(lsMeta, "deletedAt")]
    .sort().pop() || "";
  let fromLs = null;
  // La copie localStorage n'est relue (JSON.parse d'une grosse
  // carrière) que si elle peut être la plus récente : meta absente
  // (ancienne sauvegarde), pas de copie IndexedDB, ou meta plus
  // récente que la copie IndexedDB.
  const lsMaybeNewer = !fromIdb || !lsMeta ||
    metaTime(lsMeta, "updatedAt") > String(fromIdb.updatedAt || "");
  if (lsMaybeNewer) {
    try {
      const text = localStorage.getItem(LS_KEY);
      if (text) fromLs = checkedCareer(JSON.parse(text));
    } catch (_) { /* stockage indisponible */ }
  }
  const newest = [fromIdb, fromLs].filter(Boolean)
    .sort((a, b) => String(a.updatedAt || "").localeCompare(String(b.updatedAt || "")))
    .pop() || null;
  if (deletedAt && (!newest || deletedAt >= String(newest.updatedAt || ""))) {
    return null;
  }
  return newest;
}

export async function saveCareer(career) {
  career.updatedAt = new Date().toISOString();
  // v17 : une seule sérialisation (avant : stringify + parse +
  // stringify, synchrone, à chaque action). Le texte sert au repli
  // localStorage, l'objet parsé à IndexedDB.
  const text = JSON.stringify(career);
  const meta = { updatedAt: career.updatedAt };
  let saved = false;
  try {
    await idbTx(DB_STORE, "readwrite", (tx) => {
      const store = tx.objectStore(DB_STORE);
      store.put(JSON.parse(text), KEY);
      store.put(meta, IDB_CAREER_META_KEY);
    });
    saved = true;
  } catch (_) { /* repli ci-dessous */ }
  // Meta localStorage écrite avant la carrière : si elle échoue
  // (quota), la grosse écriture échouerait aussi, et une meta plus
  // récente que la copie ne fait que déclencher une relecture.
  if (lsWriteJson(LS_CAREER_META_KEY, meta)) {
    try {
      localStorage.setItem(LS_KEY, text);
      saved = true;
    } catch (_) { /* quota / mode privé */ }
  }
  return saved;
}

export async function deleteCareer() {
  const meta = { deletedAt: new Date().toISOString() };
  let done = false;
  try {
    await idbTx(DB_STORE, "readwrite", (tx) => {
      const store = tx.objectStore(DB_STORE);
      store.delete(KEY);
      store.put(meta, IDB_CAREER_META_KEY);
    });
    done = true;
  } catch (_) { /* la tombe localStorage ci-dessous protège quand même */ }
  try { localStorage.removeItem(LS_KEY); } catch (_) {}
  if (lsWriteJson(LS_CAREER_META_KEY, meta)) done = true;
  return done;
}

/* ---------- Portraits personnalisés (étape 6) ---------- */
// Clé joueur : « clubId|nom normalisé ». Valeur : data URL image carrée
// redimensionnée côté client (voir app.js). Tout reste sur l'appareil.

async function idbPortraits() {
  const db = await idbOpen();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([DB_PORTRAITS, DB_STORE], "readonly");
    const store = tx.objectStore(DB_PORTRAITS);
    const keysReq = store.getAllKeys();
    const valsReq = store.getAll();
    const metaReq = tx.objectStore(DB_STORE).get(IDB_PORTRAITS_META_KEY);
    tx.oncomplete = () => {
      const out = {};
      (keysReq.result || []).forEach((k, i) => { out[k] = valsReq.result[i]; });
      resolve({ portraits: sanitizePortraits(out), meta: metaReq.result || null });
    };
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error("idb-abort"));
  });
}

export async function loadCustomPortraits() {
  let idb = null;
  try { idb = await idbPortraits(); } catch (_) { /* repli ci-dessous */ }
  const lsMeta = lsReadJson(LS_PORTRAITS_META_KEY);
  // IndexedDB strictement plus récent : inutile de parser la copie
  // localStorage (potentiellement des Mo de data URLs) au démarrage.
  if (idb && metaTime(idb.meta, "updatedAt") > metaTime(lsMeta, "updatedAt")) {
    return idb.portraits;
  }
  const lsRaw = lsReadJson(LS_PORTRAITS_KEY);
  const fromLs = lsRaw && typeof lsRaw === "object" && !Array.isArray(lsRaw)
    ? sanitizePortraits(lsRaw) : null;
  if (idb && fromLs) {
    // La copie la plus récente gagne, même si elle est vide (tous
    // les portraits retirés) : avant, un IndexedDB vide retombait
    // sur un localStorage périmé et les portraits ressuscitaient.
    if (metaTime(lsMeta, "updatedAt") > metaTime(idb.meta, "updatedAt")) return fromLs;
    if (metaTime(idb.meta, "updatedAt") > metaTime(lsMeta, "updatedAt")) return idb.portraits;
    return Object.keys(idb.portraits).length ? idb.portraits : fromLs;
  }
  if (idb && Object.keys(idb.portraits).length) return idb.portraits;
  return fromLs || (idb ? idb.portraits : {});
}

export async function saveCustomPortrait(key, dataUrl) {
  const meta = { updatedAt: new Date().toISOString() };
  try {
    await idbTx([DB_PORTRAITS, DB_STORE], "readwrite", (tx) => {
      tx.objectStore(DB_PORTRAITS).put(dataUrl, key);
      tx.objectStore(DB_STORE).put(meta, IDB_PORTRAITS_META_KEY);
    });
    return true;
  } catch (_) { /* repli ci-dessous */ }
  try {
    const all = sanitizePortraits(lsReadJson(LS_PORTRAITS_KEY) || {});
    all[key] = dataUrl;
    if (!lsWriteJson(LS_PORTRAITS_KEY, all)) return false;
    lsWriteJson(LS_PORTRAITS_META_KEY, meta);
    return true;
  } catch (_) {
    return false;
  }
}

export async function deleteCustomPortrait(key) {
  const meta = { updatedAt: new Date().toISOString() };
  let done = false;
  try {
    await idbTx([DB_PORTRAITS, DB_STORE], "readwrite", (tx) => {
      tx.objectStore(DB_PORTRAITS).delete(key);
      tx.objectStore(DB_STORE).put(meta, IDB_PORTRAITS_META_KEY);
    });
    done = true;
  } catch (_) { /* repli ci-dessous */ }
  try {
    const all = sanitizePortraits(lsReadJson(LS_PORTRAITS_KEY) || {});
    delete all[key];
    if (lsWriteJson(LS_PORTRAITS_KEY, all)) {
      lsWriteJson(LS_PORTRAITS_META_KEY, meta);
      done = true;
    }
  } catch (_) { /* quota */ }
  return done;
}

export async function replaceCustomPortraits(portraits) {
  const clean = sanitizePortraits(portraits);
  const meta = { updatedAt: new Date().toISOString() };
  try {
    // Une seule transaction : avant, clear puis un put par portrait,
    // chacun sa transaction — un arrêt au milieu laissait un
    // IndexedDB partiel préféré au localStorage complet.
    await idbTx([DB_PORTRAITS, DB_STORE], "readwrite", (tx) => {
      const store = tx.objectStore(DB_PORTRAITS);
      store.clear();
      for (const [k, v] of Object.entries(clean)) store.put(v, k);
      tx.objectStore(DB_STORE).put(meta, IDB_PORTRAITS_META_KEY);
    });
  } catch (_) { /* repli ci-dessous */ }
  if (lsWriteJson(LS_PORTRAITS_KEY, clean)) {
    lsWriteJson(LS_PORTRAITS_META_KEY, meta);
  }
  return clean;
}

// Export/import partageable versionné : voir data-transfer.js
// (schéma, migrations, intégrité, aperçu). Ces wrappers gardent les
// anciens noms utilisés par les écrans.
export function exportCareerJson(career, customPortraits, customManagers, settings) {
  return exportPlayerDataJson({ career, customPortraits, customManagers, settings });
}

export { parseImportedBundle };

export function parseImportedCareer(text) {
  const bundle = parseImportedBundle(text);
  if (!bundle.career) throw new Error("Fichier sans carrière");
  return bundle.career;
}

export function parseImportedPortraits(text) {
  try { return parseImportedBundle(text).customPortraits; } catch (_) { return {}; }
}

/* ---------- Managers personnalisés verrouillés ---------- */
// Bibliothèque séparée de la carrière : un manager créé reste
// choisissable pour les prochaines carrières, même après suppression
// d'une carrière. Il n'existe aucune fonction de modification : on
// crée (une fois, après récapitulatif) ou on efface (avec code).
export async function loadCustomManagers() {
  let fromIdb = null, idbMeta = null;
  try {
    const db = await idbOpen();
    const read = await new Promise((resolve, reject) => {
      const tx = db.transaction([DB_MANAGERS, DB_STORE], "readonly");
      const listReq = tx.objectStore(DB_MANAGERS).get(KEY);
      const metaReq = tx.objectStore(DB_STORE).get(IDB_MANAGERS_META_KEY);
      tx.oncomplete = () => resolve({
        list: Array.isArray(listReq.result)
          ? sanitizeCustomManagers(listReq.result) : null,
        meta: metaReq.result || null,
      });
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error("idb-abort"));
    });
    fromIdb = read.list;
    idbMeta = read.meta;
  } catch (_) { /* repli ci-dessous */ }
  const lsMeta = lsReadJson(LS_MANAGERS_META_KEY);
  const lsRaw = lsReadJson(LS_MANAGERS_KEY);
  const fromLs = Array.isArray(lsRaw) ? sanitizeCustomManagers(lsRaw) : null;
  if (fromIdb && fromLs) {
    // Même règle que les portraits : la copie la plus récente gagne,
    // même vide (dernier manager effacé), sinon l'effacement ou la
    // création réussie d'un seul côté était perdue au rechargement.
    if (metaTime(lsMeta, "updatedAt") > metaTime(idbMeta, "updatedAt")) return fromLs;
    if (metaTime(idbMeta, "updatedAt") > metaTime(lsMeta, "updatedAt")) return fromIdb;
    return fromIdb.length ? fromIdb : fromLs;
  }
  if (fromIdb && fromIdb.length) return fromIdb;
  return fromLs || fromIdb || [];
}

export async function saveCustomManagers(managers) {
  const clean = sanitizeCustomManagers(managers);
  const meta = { updatedAt: new Date().toISOString() };
  let saved = false;
  try {
    await idbTx([DB_MANAGERS, DB_STORE], "readwrite", (tx) => {
      tx.objectStore(DB_MANAGERS).put(clean, KEY);
      tx.objectStore(DB_STORE).put(meta, IDB_MANAGERS_META_KEY);
    });
    saved = true;
  } catch (_) { /* repli ci-dessous */ }
  if (lsWriteJson(LS_MANAGERS_META_KEY, meta) &&
      lsWriteJson(LS_MANAGERS_KEY, clean)) {
    saved = true;
  }
  return saved ? clean : null;
}

export function parseImportedCustomManagers(text) {
  try { return parseImportedBundle(text).customManagers; } catch (_) { return []; }
}
