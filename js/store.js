// iFutiball — sauvegarde automatique locale.
// IndexedDB en principal, repli localStorage si IndexedDB est indisponible.
// Une seule carrière à l'étape 1 ; la clé est versionnée pour la suite.

import { normalizeCareer } from "./model.js";

const DB_NAME = "ifutiball";
const DB_STORE = "carriere";
const KEY = "carriere-v1";
const LS_KEY = "ifutiball-carriere-v1";

function idbOpen() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("no-idb"));
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(DB_STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function idbOp(mode, run) {
  return idbOpen().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(DB_STORE, mode);
        const req = run(tx.objectStore(DB_STORE));
        tx.oncomplete = () => { db.close(); resolve(req ? req.result : undefined); };
        tx.onerror = () => { db.close(); reject(tx.error); };
      })
  );
}

export async function loadCareer() {
  try {
    const raw = await idbOp("readonly", (s) => s.get(KEY));
    const career = normalizeCareer(raw);
    if (career) return career;
  } catch (_) { /* repli ci-dessous */ }
  try {
    const text = localStorage.getItem(LS_KEY);
    if (text) return normalizeCareer(JSON.parse(text));
  } catch (_) { /* stockage indisponible */ }
  return null;
}

export async function saveCareer(career) {
  career.updatedAt = new Date().toISOString();
  const snapshot = JSON.parse(JSON.stringify(career));
  let saved = false;
  try {
    await idbOp("readwrite", (s) => s.put(snapshot, KEY));
    saved = true;
  } catch (_) { /* repli ci-dessous */ }
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(snapshot));
    saved = true;
  } catch (_) { /* quota / mode privé */ }
  return saved;
}

export async function deleteCareer() {
  try { await idbOp("readwrite", (s) => s.delete(KEY)); } catch (_) {}
  try { localStorage.removeItem(LS_KEY); } catch (_) {}
}

export function exportCareerJson(career) {
  return JSON.stringify(
    { app: "iFutiball", exportedAt: new Date().toISOString(), career },
    null,
    2
  );
}

export function parseImportedCareer(text) {
  const data = JSON.parse(text);
  const career = normalizeCareer(data && data.career ? data.career : data);
  if (!career) throw new Error("Fichier de carrière invalide");
  return career;
}
