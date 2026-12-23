// iFutiball — mise à jour mercato réel (Dawells, 2026-12-23).
//
// Le mercato du jeu se connecte au monde réel sans clé API et sans
// scraping : Spark publie un petit fichier versionné
// (data/mercato-reel.json, voir data/README-mercato-reel.md), l'app
// le télécharge, montre un aperçu, et Dawells valide avant
// application — même dans une carrière déjà créée et en cours.
//
// Protection absolue : le club du joueur et ses joueurs de carrière
// (effectif, recrues, collection) ne sont jamais déplacés ni retirés
// par une mise à jour. Ces mouvements deviennent des conflits
// signalés dans l'aperçu, pas des écrasements.
//
// Vérification automatique seulement pendant les fenêtres de mercato
// réel (précision de Dawells : « vérifier seulement les périodes de
// mercato, pas obligé de te surmener alors que les mercato sont
// fini »), au maximum une fois par jour. Hors fenêtre : aucun appel
// réseau automatique. Le bouton manuel reste disponible toute l'année.

import { LEAGUES } from "./data-leagues.js";
import { sanitizeMercatoReel, sanitizeMercatoReelMove } from "./defaults.js";

export const MERCATO_REEL_URL = "data/mercato-reel.json";
export const MERCATO_REEL_SCHEMA = 1;

// Fenêtres larges couvrant les grandes ligues européennes, marge
// raisonnable incluse : été du 1er juin au 7 septembre (ouvertures
// étalées juin/juillet, fermetures autour du 1er septembre), hiver
// du 28 décembre au 3 février (Serie A dès le 28 décembre, autres
// ligues du 1er janvier au 1er/2 février).
export const MERCATO_WINDOWS = [
  { kind: "hiver", label: "Mercato d'hiver", from: [12, 28], to: [2, 3] },
  { kind: "ete", label: "Mercato d'été", from: [6, 1], to: [9, 7] },
];

const DAY_MS = 24 * 60 * 60 * 1000;
function dateOnly(date) {
  const d = date instanceof Date ? date : new Date(date);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
function windowRange(year, win) {
  const start = new Date(year, win.from[0] - 1, win.from[1]);
  const endYear = win.to[0] < win.from[0] ? year + 1 : year;
  const end = new Date(endYear, win.to[0] - 1, win.to[1]);
  return { ...win, start, end };
}

export function mercatoWindowStatus(now = new Date()) {
  const today = dateOnly(now);
  const ranges = [];
  for (const year of [today.getFullYear() - 1, today.getFullYear(),
                      today.getFullYear() + 1]) {
    for (const win of MERCATO_WINDOWS) ranges.push(windowRange(year, win));
  }
  ranges.sort((a, b) => a.start - b.start);
  const open = ranges.find((r) => today >= r.start && today <= r.end) || null;
  const next = ranges.find((r) => r.start > today) || null;
  return { open: Boolean(open), current: open, next, today };
}

export function shouldAutoCheckMercatoReel(state, now = new Date()) {
  if (!mercatoWindowStatus(now).open) return false;
  const last = state && state.lastCheckAt ? new Date(state.lastCheckAt) : null;
  if (!last || Number.isNaN(last.getTime())) return true;
  return dateOnly(last).getTime() !== dateOnly(now).getTime();
}

export class MercatoReelError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "MercatoReelError";
    this.code = code;
  }
}

const CLUB_IDS = new Set(LEAGUES.flatMap((l) => l.clubs.map((c) => c.id)));
export function clubLeagueIdOf(clubId) {
  for (const league of LEAGUES) {
    if (league.clubs.some((c) => c.id === clubId)) return league.id;
  }
  return null;
}

// Validation stricte du fichier téléchargé : corrompu ou incomplet =
// refusé sans rien modifier.
export function validateMercatoReelUpdate(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new MercatoReelError("corrompu",
      "Fichier mercato réel illisible. Rien n'a été modifié.");
  }
  if (raw.schemaVersion !== MERCATO_REEL_SCHEMA) {
    throw new MercatoReelError("schema",
      "Format de mise à jour mercato réel non reconnu. Rien n'a été modifié.");
  }
  if (!Number.isInteger(raw.version) || raw.version <= 0) {
    throw new MercatoReelError("version",
      "Version de mise à jour mercato réel invalide. Rien n'a été modifié.");
  }
  if (typeof raw.publishedAt !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(raw.publishedAt)) {
    throw new MercatoReelError("date",
      "Date de publication mercato réel invalide. Rien n'a été modifié.");
  }
  if (!Array.isArray(raw.transfers) || raw.transfers.length > 1000) {
    throw new MercatoReelError("transferts",
      "Liste de transferts mercato réel invalide. Rien n'a été modifié.");
  }
  const seen = new Set();
  const transfers = raw.transfers.map((t) => {
    const move = sanitizeMercatoReelMove(t);
    if (!move) {
      throw new MercatoReelError("transfert",
        "Un transfert du fichier mercato réel est incomplet. Rien n'a été modifié.");
    }
    if (seen.has(move.id)) {
      throw new MercatoReelError("doublon",
        "Transfert en double dans le fichier mercato réel. Rien n'a été modifié.");
    }
    seen.add(move.id);
    for (const clubId of [move.fromClubId, move.toClubId]) {
      if (clubId && !CLUB_IDS.has(clubId)) {
        throw new MercatoReelError("club",
          `Club inconnu dans le fichier mercato réel (${clubId}). Rien n'a été modifié.`);
      }
    }
    if (!move.fromClubId && !move.playerDetails) {
      throw new MercatoReelError("details",
        "Arrivée libre sans fiche joueur dans le fichier mercato réel. Rien n'a été modifié.");
    }
    return move;
  });
  return {
    schemaVersion: MERCATO_REEL_SCHEMA,
    version: raw.version,
    publishedAt: raw.publishedAt,
    source: typeof raw.source === "string" ? raw.source.slice(0, 300) : "",
    note: typeof raw.note === "string" ? raw.note.slice(0, 1000) : "",
    transfers,
  };
}

export async function fetchMercatoReelUpdate(fetchFn) {
  const doFetch = fetchFn || (typeof fetch !== "undefined" ? fetch : null);
  if (!doFetch) {
    throw new MercatoReelError("reseau",
      "Téléchargement impossible sur cet appareil. Rien n'a été modifié.");
  }
  let res;
  try {
    res = await doFetch(MERCATO_REEL_URL, { cache: "no-store" });
  } catch (_) {
    throw new MercatoReelError("reseau",
      "Pas de connexion pour télécharger la mise à jour mercato réel. Rien n'a été modifié.");
  }
  if (!res || !res.ok) {
    throw new MercatoReelError("reseau",
      "Mise à jour mercato réel introuvable sur le serveur. Rien n'a été modifié.");
  }
  let raw;
  try {
    raw = await res.json();
  } catch (_) {
    throw new MercatoReelError("corrompu",
      "Fichier mercato réel corrompu. Rien n'a été modifié.");
  }
  return validateMercatoReelUpdate(raw);
}

export function ensureMercatoReel(career) {
  if (!career) return null;
  career.mercatoReel = sanitizeMercatoReel(career.mercatoReel);
  return career.mercatoReel;
}

function normName(name) {
  return String(name || "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

// Noms protégés : effectif de carrière (recrues et collection
// comprises), cibles collection, joueurs déjà transférés dans la
// carrière. Un mouvement réel les touchant devient un conflit.
export function protectedPlayerNames(career) {
  const names = new Set();
  const add = (p) => { if (p && p.name) names.add(normName(p.name)); };
  (career.squad || []).forEach(add);
  const mercato = career.mercato || {};
  (mercato.targets || []).filter((t) => t.source === "collection").forEach(add);
  (mercato.transfers || []).forEach((t) => {
    if (t.playerName) names.add(normName(t.playerName));
    add(t);
  });
  return names;
}

// Aperçu avant application : classe chaque mouvement en à appliquer,
// conflit protégé, déjà appliqué, introuvable ou pas encore effectif.
// Ne modifie rien.
export function previewMercatoReel(career, update, playersModule, now = new Date()) {
  const state = ensureMercatoReel(career);
  const myClubId = career.club && career.club.clubId;
  const protectedNames = protectedPlayerNames(career);
  const appliedIds = new Set(state.moves.map((m) => m.id));
  const today = dateOnly(now);
  // Position simulée de chaque joueur au fil de l'aperçu, pour les
  // enchaînements (transfert puis prêt dans le même fichier).
  const position = new Map();
  if (playersModule && playersModule.SQUADS) {
    for (const [clubId, rows] of Object.entries(playersModule.SQUADS)) {
      for (const row of rows) position.set(normName(row[0]), clubId);
    }
  }
  const items = update.transfers.map((move) => {
    const base = { move, status: "apply", reason: "" };
    if (appliedIds.has(move.id)) {
      return { ...base, status: "already", reason: "Déjà appliqué" };
    }
    if (new Date(`${move.date}T00:00:00`) > today) {
      return { ...base, status: "future",
        reason: `Pas encore effectif (${move.date})` };
    }
    if (move.fromClubId === myClubId || move.toClubId === myClubId) {
      return { ...base, status: "conflict",
        reason: "Touche ton club : ta carrière est protégée" };
    }
    if (protectedNames.has(normName(move.player))) {
      return { ...base, status: "conflict",
        reason: "Joueur de ta carrière ou de ta collection : protégé" };
    }
    const current = position.get(normName(move.player)) || null;
    if (move.fromClubId && current !== move.fromClubId) {
      if (current && current === move.toClubId) {
        return { ...base, status: "already", reason: "Déjà dans le club d'arrivée" };
      }
      return { ...base, status: "unmatched",
        reason: "Joueur introuvable dans le club de départ de la base" };
    }
    if (!move.fromClubId && current) {
      return { ...base, status: "unmatched",
        reason: "Joueur déjà présent dans un club de la base" };
    }
    if (move.toClubId) position.set(normName(move.player), move.toClubId);
    else position.delete(normName(move.player));
    return base;
  });
  const byClub = new Map();
  const bucket = (clubId) => {
    if (!byClub.has(clubId)) {
      byClub.set(clubId, { clubId, arrivals: [], departures: [], loans: [] });
    }
    return byClub.get(clubId);
  };
  for (const item of items) {
    if (item.status !== "apply") continue;
    const { move } = item;
    if (move.type === "pret" || move.type === "retour-pret") {
      if (move.toClubId) bucket(move.toClubId).loans.push(item);
      if (move.fromClubId) bucket(move.fromClubId).departures.push(item);
    } else {
      if (move.toClubId) bucket(move.toClubId).arrivals.push(item);
      if (move.fromClubId) bucket(move.fromClubId).departures.push(item);
    }
  }
  return {
    update,
    items,
    byClub: [...byClub.values()],
    counts: {
      apply: items.filter((i) => i.status === "apply").length,
      conflict: items.filter((i) => i.status === "conflict").length,
      already: items.filter((i) => i.status === "already").length,
      unmatched: items.filter((i) => i.status === "unmatched").length,
      future: items.filter((i) => i.status === "future").length,
    },
  };
}

function playerKeyOf(clubId, name) {
  return `${clubId}|${normName(name)}`;
}

// Applique un aperçu validé par Dawells. Idempotent : même version
// déjà appliquée = aucun double. Version plus ancienne = refus propre.
export function applyMercatoReel(career, preview, playersModule, now = new Date()) {
  const state = ensureMercatoReel(career);
  const { update } = preview;
  if (update.version < state.appliedVersion) {
    throw new MercatoReelError("ancienne",
      `Mise à jour v${update.version} plus ancienne que la v${state.appliedVersion} déjà appliquée. Rien n'a été modifié.`);
  }
  if (update.version === state.appliedVersion &&
      state.history.some((h) => h.version === update.version)) {
    return { alreadyApplied: true, applied: 0, conflicts: [] };
  }
  const toApply = preview.items
    .filter((i) => i.status === "apply").map((i) => i.move);
  const conflicts = preview.items
    .filter((i) => i.status === "conflict" || i.status === "unmatched" ||
      i.status === "future")
    .map((i) => ({ id: i.move.id, player: i.move.player, reason: i.reason }));

  // Cibles et clés suivent le joueur déplacé, avec trace pour
  // l'annulation exacte. L'effectif et la collection ne bougent pas.
  const keyChanges = [];
  const mercato = career.mercato || (career.mercato = {});
  for (const move of toApply) {
    if (!move.fromClubId || !move.toClubId) continue;
    const oldKey = playerKeyOf(move.fromClubId, move.player);
    const newKey = playerKeyOf(move.toClubId, move.player);
    let touched = false;
    for (const target of mercato.targets || []) {
      if (target.key === oldKey && target.source !== "collection") {
        target.key = newKey;
        target.clubId = move.toClubId;
        target.leagueId = clubLeagueIdOf(move.toClubId);
        touched = true;
      }
    }
    if (mercato.negotiations && mercato.negotiations[oldKey]) {
      mercato.negotiations[newKey] = mercato.negotiations[oldKey];
      delete mercato.negotiations[oldKey];
      touched = true;
    }
    const construction = career.teamConstruction;
    if (construction) {
      for (const listName of ["askedKeys", "acceptedKeys"]) {
        const list = construction[listName];
        if (Array.isArray(list) && list.includes(oldKey) &&
            !(career.squad || []).some((p) => p.key === oldKey)) {
          construction[listName] = list.map((k) => k === oldKey ? newKey : k);
          touched = true;
        }
      }
      for (const refused of construction.refused || []) {
        if (refused.key === oldKey) { refused.key = newKey; touched = true; }
      }
    }
    if (touched) {
      keyChanges.push({ oldKey, newKey,
        oldClubId: move.fromClubId, newClubId: move.toClubId,
        oldLeagueId: clubLeagueIdOf(move.fromClubId),
        newLeagueId: clubLeagueIdOf(move.toClubId) });
    }
  }

  state.moves = [...state.moves, ...toApply];
  state.appliedVersion = update.version;
  state.availableVersion = Math.max(state.availableVersion, update.version);
  state.lastAppliedAt = now.toISOString();
  state.history = [...state.history, {
    version: update.version,
    publishedAt: update.publishedAt,
    appliedAt: state.lastAppliedAt,
    moveIds: toApply.map((m) => m.id),
    conflicts,
    keyChanges,
  }].slice(-50);
  if (playersModule && playersModule.setRealTransferOverlay) {
    playersModule.setRealTransferOverlay(state.moves);
  }
  return { alreadyApplied: false, applied: toApply.length, conflicts };
}

// Annulation de la dernière mise à jour appliquée, restauration exacte
// de l'overlay et des clés de cibles modifiées.
export function undoLastMercatoReel(career, playersModule) {
  const state = ensureMercatoReel(career);
  const last = state.history[state.history.length - 1];
  if (!last) return { undone: false, version: 0 };
  const removeIds = new Set(last.moveIds);
  state.moves = state.moves.filter((m) => !removeIds.has(m.id));
  const mercato = career.mercato || {};
  for (const change of [...(last.keyChanges || [])].reverse()) {
    for (const target of mercato.targets || []) {
      if (target.key === change.newKey && target.source !== "collection") {
        target.key = change.oldKey;
        target.clubId = change.oldClubId;
        target.leagueId = change.oldLeagueId;
      }
    }
    if (mercato.negotiations && mercato.negotiations[change.newKey] &&
        !mercato.negotiations[change.oldKey]) {
      mercato.negotiations[change.oldKey] = mercato.negotiations[change.newKey];
      delete mercato.negotiations[change.newKey];
    }
    const construction = career.teamConstruction;
    if (construction) {
      for (const listName of ["askedKeys", "acceptedKeys"]) {
        if (Array.isArray(construction[listName])) {
          construction[listName] = construction[listName]
            .map((k) => k === change.newKey ? change.oldKey : k);
        }
      }
      for (const refused of construction.refused || []) {
        if (refused.key === change.newKey) refused.key = change.oldKey;
      }
    }
  }
  state.history = state.history.slice(0, -1);
  state.appliedVersion = state.history.length
    ? state.history[state.history.length - 1].version : 0;
  state.lastAppliedAt = state.history.length
    ? state.history[state.history.length - 1].appliedAt : null;
  if (playersModule && playersModule.setRealTransferOverlay) {
    playersModule.setRealTransferOverlay(state.moves);
  }
  return { undone: true, version: last.version };
}

export function mercatoReelTypeLabel(type) {
  return { transfert: "Transfert", pret: "Prêt",
    "retour-pret": "Retour de prêt", libre: "Libre" }[type] || type;
}
