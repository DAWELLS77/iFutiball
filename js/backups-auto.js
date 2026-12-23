// iFutiball — sauvegardes automatiques rotatives (lot A, filet
// joueur). 3 emplacements datés maximum, rotation stricte, pris
// avant les actions destructives ou risquées (import, application
// mercato réel, effacement carrière/manager, restauration) et une
// fois par jour au démarrage si la dernière date de plus de 24 h.
//
// Format : exactement le payload d'export versionné de
// data-transfer.js (checksum inclus) — une sauvegarde automatique
// se restaure donc par le même chemin validé qu'un import, et
// resterait lisible comme fichier exporté. Taille bornée : au-delà
// de MAX_BACKUP_BYTES, les portraits personnalisés sont retirés de
// la copie (signalé « sans portraits », checksum recalculé) ; si
// c'est encore trop gros, la sauvegarde échoue proprement.
//
// Stockage : IndexedDB dans une base SÉPARÉE
// (« ifutiball-sauvegardes-auto ») pour ne jamais toucher au schéma
// de la base carrière de store.js (un bump de version là-bas
// casserait ses ouvertures). Repli localStorage si IndexedDB est
// indisponible. Les métadonnées (date, club, saison, raison) vivent
// dans un petit enregistrement séparé : lister les sauvegardes ou
// vérifier la quotidienne ne relit jamais les gros payloads.
//
// Ce module est chargé à la demande (import dynamique) : zéro octet
// dans la fermeture statique de démarrage. Aucune fonction ne lève
// vers l'appelant pour une prise de sauvegarde : échec = journal +
// { ok:false }, l'action principale décide (voir js/app.js).
import { dataChecksum, parseImportedBundle } from "./data-transfer.js";
import { recordError } from "./error-journal.js";

export const MAX_AUTO_BACKUPS = 3;
export const MAX_BACKUP_BYTES = 6 * 1024 * 1024;
export const DAILY_BACKUP_MS = 24 * 60 * 60 * 1000;

export const BACKUP_REASON_LABELS = {
  "quotidienne": "Sauvegarde du jour",
  "avant-import": "Avant import",
  "avant-mercato-reel": "Avant mercato réel",
  "avant-effacement-carriere": "Avant effacement de la carrière",
  "avant-effacement-manager": "Avant effacement d'un manager",
  "avant-restauration": "Avant restauration",
};

export function backupReasonLabel(reason) {
  return BACKUP_REASON_LABELS[reason] || "Sauvegarde automatique";
}

function byteLength(text) {
  try { return new TextEncoder().encode(text).length; }
  catch (_) { return text.length; }
}

// Prépare un payload d'export en enregistrement de sauvegarde.
// Pur et testable. Renvoie { ok:true, record, meta } ou
// { ok:false, reason, bytes }.
export function prepareBackup(payload, opts = {}) {
  const now = opts.now || new Date();
  const maxBytes = opts.maxBytes || MAX_BACKUP_BYTES;
  if (!payload || typeof payload !== "object" ||
      !payload.data || typeof payload.data !== "object") {
    return { ok: false, reason: "payload-invalide", bytes: 0 };
  }
  let data = payload.data;
  let sansPortraits = false;
  let text = JSON.stringify({ ...payload, data });
  let bytes = byteLength(text);
  const portraits = data.customPortraits &&
    Object.keys(data.customPortraits).length;
  if (bytes > maxBytes && portraits) {
    // Les portraits sont le seul poste qui peut faire exploser la
    // taille : on garde carrière + managers + réglages, on le dit.
    data = { ...data, customPortraits: {} };
    sansPortraits = true;
    text = JSON.stringify({
      ...payload, data,
      integrity: { algorithm: "fnv1a-32", checksum: dataChecksum(data) },
    });
    bytes = byteLength(text);
  }
  if (bytes > maxBytes) return { ok: false, reason: "trop-grosse", bytes };
  const career = data.career && typeof data.career === "object"
    ? data.career : null;
  const meta = {
    id: opts.id ?? null,
    at: now.toISOString(),
    reason: String(opts.reason || "quotidienne").slice(0, 40),
    clubName: career && career.club && typeof career.club.name === "string"
      ? career.club.name.slice(0, 80) : null,
    season: career && Number.isFinite(career.season) ? career.season : null,
    bytes,
    sansPortraits,
    checksum: dataChecksum(data),
  };
  return { ok: true, meta, record: { ...meta, text } };
}

// Rotation pure : la nouvelle sauvegarde entre en tête, on garde
// MAX_AUTO_BACKUPS, le reste est évincé (ids renvoyés à effacer).
export function rotateBackups(existingMetas, newMeta,
  max = MAX_AUTO_BACKUPS) {
  const sorted = [...(Array.isArray(existingMetas) ? existingMetas : [])]
    .filter((m) => m && m.id !== newMeta.id)
    .sort((a, b) => String(b.at).localeCompare(String(a.at)));
  const keep = [newMeta, ...sorted].slice(0, max);
  const evict = [newMeta, ...sorted].slice(max);
  return { keep, evict };
}

export function shouldTakeDailyBackup(meta, now = new Date()) {
  const slots = meta && Array.isArray(meta.slots) ? meta.slots : [];
  const newestAt = slots.length
    ? Math.max(...slots.map((s) => Date.parse(s.at) || 0)) : 0;
  const lastCheck = meta && meta.lastDailyCheckAt
    ? Date.parse(meta.lastDailyCheckAt) || 0 : 0;
  const t = now.getTime();
  return t - newestAt > DAILY_BACKUP_MS && t - lastCheck > DAILY_BACKUP_MS;
}

// Une restauration écrase-t-elle quelque chose ? Code 4 chiffres
// seulement dans ce cas (même règle que l'import destructif).
export function planRestore(bundle, current = {}) {
  const overwritesCareer = Boolean(bundle && bundle.career &&
    current.hasCareer);
  const overwritesPortraits = Boolean(bundle &&
    Object.keys(bundle.customPortraits || {}).length &&
    current.hasPortraits);
  const overwritesManagers = Boolean(bundle &&
    (bundle.customManagers || []).length && current.hasManagers);
  return {
    overwritesCareer, overwritesPortraits, overwritesManagers,
    needsCode: overwritesCareer || overwritesPortraits ||
      overwritesManagers,
  };
}

/* ---------- Magasins (adaptateurs injectables pour les tests) -- */
// Interface : readMeta(), readSlot(id), commit({ slotId, record,
// meta, evictIds }) — record null = mise à jour méta seule.
export function createMemoryBackupStore() {
  let meta = null;
  const slots = new Map();
  return {
    async readMeta() { return meta ? JSON.parse(JSON.stringify(meta)) : null; },
    async readSlot(id) {
      const rec = slots.get(id);
      return rec ? JSON.parse(JSON.stringify(rec)) : null;
    },
    async commit({ slotId, record, meta: nextMeta, evictIds = [] }) {
      if (record) slots.set(slotId, JSON.parse(JSON.stringify(record)));
      for (const id of evictIds) slots.delete(id);
      meta = JSON.parse(JSON.stringify(nextMeta));
    },
    _slots: slots,
  };
}

const LS_META_KEY = "ifutiball-sauvegardes-auto-meta-v1";
const lsSlotKey = (id) => `ifutiball-sauvegarde-auto-${id}-v1`;
function createLocalStorageBackupStore() {
  const ls = () => {
    if (typeof localStorage === "undefined") throw new Error("no-ls");
    return localStorage;
  };
  return {
    async readMeta() {
      try {
        const raw = ls().getItem(LS_META_KEY);
        return raw ? JSON.parse(raw) : null;
      } catch (_) { return null; }
    },
    async readSlot(id) {
      const raw = ls().getItem(lsSlotKey(id));
      return raw ? JSON.parse(raw) : null;
    },
    async commit({ slotId, record, meta, evictIds = [] }) {
      const store = ls();
      if (record) store.setItem(lsSlotKey(slotId), JSON.stringify(record));
      for (const id of evictIds) store.removeItem(lsSlotKey(id));
      store.setItem(LS_META_KEY, JSON.stringify(meta));
    },
  };
}

const IDB_NAME = "ifutiball-sauvegardes-auto";
const IDB_STORE = "slots";
function createIdbBackupStore() {
  let dbPromise = null;
  const open = () => {
    if (!dbPromise) {
      dbPromise = new Promise((resolve, reject) => {
        if (typeof indexedDB === "undefined") {
          return reject(new Error("no-idb"));
        }
        const req = indexedDB.open(IDB_NAME, 1);
        let settled = false;
        const timer = setTimeout(() => {
          if (!settled) { settled = true; dbPromise = null;
            reject(new Error("idb-timeout")); }
        }, 5000);
        req.onupgradeneeded = () => {
          if (!req.result.objectStoreNames.contains(IDB_STORE)) {
            req.result.createObjectStore(IDB_STORE);
          }
        };
        req.onsuccess = () => {
          if (settled) { try { req.result.close(); } catch (_) {} return; }
          settled = true; clearTimeout(timer);
          req.result.onclose = () => { dbPromise = null; };
          resolve(req.result);
        };
        req.onerror = () => {
          if (!settled) { settled = true; clearTimeout(timer);
            dbPromise = null; reject(req.error); }
        };
        req.onblocked = () => {
          if (!settled) { settled = true; clearTimeout(timer);
            dbPromise = null; reject(new Error("idb-blocked")); }
        };
      });
    }
    return dbPromise;
  };
  const tx = async (mode, run) => {
    const db = await open();
    return new Promise((resolve, reject) => {
      let req;
      const t = db.transaction(IDB_STORE, mode);
      try { req = run(t.objectStore(IDB_STORE)); }
      catch (err) { try { t.abort(); } catch (_) {} reject(err); return; }
      t.oncomplete = () => resolve(req ? req.result : undefined);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error || new Error("idb-abort"));
    });
  };
  return {
    async readMeta() {
      const meta = await tx("readonly", (s) => s.get("meta"));
      return meta || null;
    },
    async readSlot(id) {
      const rec = await tx("readonly", (s) => s.get(`slot-${id}`));
      return rec || null;
    },
    async commit({ slotId, record, meta, evictIds = [] }) {
      // Un seul commit : emplacement + rotation + méta, jamais
      // d'état à moitié écrit si l'app se ferme au milieu.
      await tx("readwrite", (s) => {
        if (record) s.put(record, `slot-${slotId}`);
        for (const id of evictIds) s.delete(`slot-${id}`);
        s.put(meta, "meta");
      });
    },
  };
}

let defaultStore = null;
let defaultStoreIsFallback = false;
function getDefaultStore() {
  if (!defaultStore) defaultStore = createIdbBackupStore();
  return defaultStore;
}
// IndexedDB d'abord ; si elle échoue, repli localStorage pour la
// session (les anciennes sauvegardes IDB restent là, on ne les
// écrase pas depuis le repli).
async function withStore(store, fn) {
  if (store) return fn(store);
  try {
    return await fn(getDefaultStore());
  } catch (err) {
    if (defaultStoreIsFallback) throw err;
    defaultStoreIsFallback = true;
    defaultStore = createLocalStorageBackupStore();
    return fn(defaultStore);
  }
}

function journalBackupFailure(reason, err) {
  recordError({
    kind: "error", name: "SauvegardeAuto",
    message: `Sauvegarde automatique (${reason}) impossible : ` +
      `${(err && err.message) || err || "stockage indisponible"}`,
    route: typeof location !== "undefined" ? location.hash : "",
  });
}

/* ---------- Opérations ---------- */
export async function takeAutoBackupWith(store, payload, opts = {}) {
  const reason = opts.reason || "quotidienne";
  const now = opts.now || new Date();
  try {
    return await withStore(store, async (s) => {
      const meta = (await s.readMeta()) || { slots: [] };
      const slots = Array.isArray(meta.slots) ? meta.slots : [];
      const prepared = prepareBackup(payload, { reason, now,
        maxBytes: opts.maxBytes });
      if (!prepared.ok) {
        if (opts.journal !== false) {
          journalBackupFailure(reason,
            new Error(`trop grosse ou invalide (${prepared.bytes} octets)`));
        }
        return { ok: false, reason: prepared.reason, bytes: prepared.bytes };
      }
      const newest = [...slots]
        .sort((a, b) => String(b.at).localeCompare(String(a.at)))[0];
      if (newest && newest.checksum === prepared.meta.checksum) {
        // État inchangé depuis la dernière sauvegarde : elle vaut
        // déjà pour cette action, pas de rotation inutile (un tap
        // annulé trois fois n'évince pas les vraies sauvegardes).
        if (reason === "quotidienne") {
          await s.commit({ slotId: newest.id, record: null,
            meta: { ...meta, slots,
              lastDailyCheckAt: now.toISOString() }, evictIds: [] });
        }
        return { ok: true, deduped: true, slot: newest };
      }
      const usedIds = new Set(slots.map((m) => m.id));
      const freeId = [0, 1, 2].find((id) => !usedIds.has(id));
      const oldest = [...slots]
        .sort((a, b) => String(a.at).localeCompare(String(b.at)))[0];
      const slotId = freeId !== undefined ? freeId : oldest.id;
      const newMeta = { ...prepared.meta, id: slotId };
      const { keep, evict } = rotateBackups(slots, newMeta);
      const nextMeta = { ...meta, slots: keep };
      if (reason === "quotidienne") {
        nextMeta.lastDailyCheckAt = now.toISOString();
      }
      await s.commit({
        slotId,
        record: { ...prepared.record, id: slotId },
        meta: nextMeta,
        evictIds: evict.map((m) => m.id).filter((id) => id !== slotId),
      });
      return { ok: true, deduped: false, slot: newMeta,
        evicted: evict.length };
    });
  } catch (err) {
    if (opts.journal !== false) journalBackupFailure(reason, err);
    return { ok: false, reason: "stockage",
      error: String((err && err.message) || err || "") };
  }
}

export async function listAutoBackupsWith(store) {
  try {
    return await withStore(store, async (s) => {
      const meta = await s.readMeta();
      const slots = meta && Array.isArray(meta.slots) ? meta.slots : [];
      return [...slots]
        .sort((a, b) => String(b.at).localeCompare(String(a.at)))
        .slice(0, MAX_AUTO_BACKUPS);
    });
  } catch (_) { return []; }
}

export async function dailyBackupDueWith(store, now = new Date()) {
  try {
    return await withStore(store, async (s) =>
      shouldTakeDailyBackup(await s.readMeta(), now));
  } catch (_) { return false; }
}

// Relit et VALIDE une sauvegarde (même parseur que l'import :
// checksum, migrations, normalisation). Lève une erreur claire si
// l'emplacement est absent ou corrompu — rien n'est appliqué ici.
export async function getAutoBackupBundleWith(store, id) {
  return withStore(store, async (s) => {
    const record = await s.readSlot(id);
    if (!record || typeof record.text !== "string") {
      throw new Error("Cette sauvegarde automatique est introuvable.");
    }
    try {
      return { bundle: parseImportedBundle(record.text), meta: record };
    } catch (_) {
      throw new Error("Cette sauvegarde automatique est corrompue : " +
        "restauration refusée, ta carrière actuelle est intacte.");
    }
  });
}

export const takeAutoBackup = (payload, reason) =>
  takeAutoBackupWith(null, payload, { reason });
export const listAutoBackups = () => listAutoBackupsWith(null);
export const dailyBackupDue = () => dailyBackupDueWith(null);
export const getAutoBackupBundle = (id) => getAutoBackupBundleWith(null, id);
