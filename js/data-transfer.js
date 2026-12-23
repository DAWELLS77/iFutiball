// iFutiball — export / import partageable des données du joueur.
//
// Terrain préparé pour les futures mises à jour (Dawells, 2026-12-22) :
// - format versionné : `exportSchemaVersion` (entier). L'ancien format
//   sans numéro est le schéma 0 et reste importable pour toujours.
// - migrations douces : MIGRATIONS[n] transforme un payload de schéma
//   n en schéma n+1. Pour ajouter un champ demain : bumper
//   EXPORT_SCHEMA_VERSION, ajouter la migration, ne jamais retirer
//   les anciennes. Un export ancien reste donc importable.
// - compatibilité ascendante : un fichier de schéma PLUS RÉCENT que
//   l'app est refusé avec un message clair (mettre l'app à jour),
//   jamais importé à moitié.
// - intégrité basique : somme FNV-1a du bloc `data` sérialisé de
//   façon canonique. Détecte un fichier tronqué/modifié, ce n'est
//   pas une signature de sécurité.
// - aucune perte silencieuse : tout est validé et résumé AVANT
//   application ; en cas d'erreur, rien n'est touché.

import { normalizeCareer } from "./model.js";
import { sanitizeCustomManagers } from "./data-coaches.js";
import { APP_VERSION } from "./version.js";

export const EXPORT_KIND = "ifutiball-player-data";
export const EXPORT_SCHEMA_VERSION = 1;
export const MAX_IMPORT_BYTES = 25 * 1024 * 1024;

export class ImportDataError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "ImportDataError";
    this.code = code;
  }
}

// Portrait accepté : uniquement une image raster encodée base64.
// Avant, tout ce qui commençait par « data:image/ » passait, y compris
// `data:image/" onerror="…` : un fichier importé pouvait injecter du
// HTML/JS via l'attribut src des avatars. Le SVG est refusé aussi
// (scriptable), l'app ne produit que du WebP/JPEG.
const PORTRAIT_DATA_URL = /^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/;
export function isSafePortraitDataUrl(value) {
  return typeof value === "string" && value.length <= 600000 &&
    PORTRAIT_DATA_URL.test(value);
}
export function sanitizePortraits(portraits) {
  const out = {};
  if (!portraits || typeof portraits !== "object" || Array.isArray(portraits)) return out;
  for (const [k, v] of Object.entries(portraits)) {
    if (Object.keys(out).length >= 1000) break;
    if (typeof k === "string" && k.length <= 200 && isSafePortraitDataUrl(v)) {
      out[k] = v;
    }
  }
  return out;
}

function sanitizeSettings(settings) {
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) return {};
  const out = {};
  // Marché des entraîneurs (refus/état local) : seule préférence
  // locale hors carrière aujourd'hui. Les futures préférences
  // s'ajouteront ici, explicitement, jamais en vrac.
  const market = settings.coachMarket;
  if (market && typeof market === "object" && !Array.isArray(market)) {
    // Forme exacte du marché des entraîneurs, rien d'autre : avant,
    // l'objet entier était recopié tel quel (un fichier importé
    // pouvait y glisser des Mo de données ou des types qui cassent
    // les calculs, ex. simulatedSeasons en chaîne).
    const refused = (Array.isArray(market.refused) ? market.refused : [])
      .filter((k) => typeof k === "string" && k.length <= 120)
      .slice(0, 500);
    const seasons = Number.isFinite(market.simulatedSeasons)
      ? Math.max(0, Math.min(100, Math.trunc(market.simulatedSeasons))) : 0;
    const yearOffset = Number.isFinite(market.yearOffset)
      ? Math.max(0, Math.min(100, Math.trunc(market.yearOffset))) : 0;
    out.coachMarket = { refused, simulatedSeasons: seasons, yearOffset };
  }
  return out;
}

// Joueurs de la collection du joueur, extraits de la carrière
// (effectif + cibles mercato) pour l'aperçu et les futures versions.
// La carrière reste la source de vérité à l'import.
export function collectionOfCareer(career) {
  if (!career || typeof career !== "object") return [];
  const seen = new Map();
  const add = (p) => {
    if (p && p.source === "collection" && typeof p.name === "string") {
      seen.set(p.key || `collection|${p.name.toLowerCase()}`, p);
    }
  };
  (Array.isArray(career.squad) ? career.squad : []).forEach(add);
  const targets = career.mercato && Array.isArray(career.mercato.targets)
    ? career.mercato.targets : [];
  targets.forEach(add);
  return [...seen.values()];
}

function stableStringify(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  const keys = Object.keys(value).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(",")}}`;
}

export function dataChecksum(data) {
  const text = stableStringify(data);
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

export function buildExportPayload({ career = null, customPortraits = {},
  customManagers = [], settings = {} } = {}) {
  // Normalisation JSON avant checksum : le fichier ne contient que du
  // JSON, donc le checksum doit porter sur exactement ce qui sera
  // relu. Avant, un champ `undefined` dans la carrière (perdu à
  // l'écriture du fichier) faisait échouer le contrôle d'intégrité
  // à l'import de son propre export.
  const data = JSON.parse(JSON.stringify({
    career: career || null,
    customPortraits: sanitizePortraits(customPortraits),
    customManagers: sanitizeCustomManagers(customManagers),
    collection: collectionOfCareer(career),
    settings: sanitizeSettings(settings),
  }));
  return {
    app: "iFutiball",
    kind: EXPORT_KIND,
    exportSchemaVersion: EXPORT_SCHEMA_VERSION,
    appVersion: APP_VERSION,
    exportedAt: new Date().toISOString(),
    data,
    integrity: { algorithm: "fnv1a-32", checksum: dataChecksum(data) },
  };
}

export function exportPlayerDataJson(input) {
  return JSON.stringify(buildExportPayload(input), null, 2);
}

// Migrations de schéma d'export. Clé = version de départ.
const MIGRATIONS = {
  // Schéma 0 : ancien export { app, exportedAt, career,
  // customPortraits?, customManagers? } ou carrière brute.
  0: (raw) => ({
    app: "iFutiball",
    kind: EXPORT_KIND,
    exportSchemaVersion: 1,
    appVersion: null,
    exportedAt: typeof raw.exportedAt === "string" ? raw.exportedAt : null,
    data: {
      career: raw.career && typeof raw.career === "object" ? raw.career
        : (raw.club ? raw : null),
      customPortraits: raw.customPortraits || {},
      customManagers: raw.customManagers || [],
      collection: [],
      settings: {},
    },
    integrity: null,
  }),
};

function schemaVersionOf(raw) {
  if (Number.isInteger(raw.exportSchemaVersion)) return raw.exportSchemaVersion;
  return 0; // ancien format sans numéro
}

// Valide et normalise un fichier importé. Ne touche à rien :
// renvoie { career, customPortraits, customManagers, collection,
// settings, summary, warnings } ou lève ImportDataError.
export function parseImportedBundle(text) {
  if (typeof text !== "string" || !text.trim()) {
    throw new ImportDataError("empty", "Fichier vide : rien à importer.");
  }
  if (text.length > MAX_IMPORT_BYTES) {
    throw new ImportDataError("too-large",
      "Fichier trop gros pour iFutiball (25 Mo maximum). Rien n'a été importé.");
  }
  let raw;
  try {
    raw = JSON.parse(text);
  } catch (_) {
    throw new ImportDataError("not-json",
      "Ce fichier n'est pas un export iFutiball lisible (JSON invalide ou fichier corrompu). Rien n'a été importé.");
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new ImportDataError("not-object",
      "Ce fichier ne contient pas de données iFutiball. Rien n'a été importé.");
  }
  if (raw.app !== undefined && raw.app !== "iFutiball") {
    throw new ImportDataError("wrong-app",
      `Ce fichier vient de « ${String(raw.app).slice(0, 40)} », pas d'iFutiball. Rien n'a été importé.`);
  }
  if (raw.kind !== undefined && raw.kind !== EXPORT_KIND) {
    throw new ImportDataError("wrong-kind",
      "Ce fichier iFutiball n'est pas un export de données du joueur. Rien n'a été importé.");
  }
  let version = schemaVersionOf(raw);
  if (version < 0) {
    throw new ImportDataError("bad-version",
      "Version de fichier invalide. Rien n'a été importé.");
  }
  if (version > EXPORT_SCHEMA_VERSION) {
    throw new ImportDataError("future-version",
      `Ce fichier vient d'une version plus récente d'iFutiball (schéma ${version}, cette app comprend jusqu'au schéma ${EXPORT_SCHEMA_VERSION}). Mets l'app à jour dans Réglages, puis réessaie. Rien n'a été importé.`);
  }
  const warnings = [];
  const legacy = version === 0;
  while (version < EXPORT_SCHEMA_VERSION) {
    const migrate = MIGRATIONS[version];
    if (!migrate) {
      throw new ImportDataError("no-migration",
        `Aucune migration depuis le schéma ${version}. Rien n'a été importé.`);
    }
    raw = migrate(raw);
    version = raw.exportSchemaVersion;
  }
  if (legacy) {
    warnings.push("Ancien format d'export : accepté et migré, sans contrôle d'intégrité.");
  }
  const data = raw.data && typeof raw.data === "object" ? raw.data : null;
  if (!data) {
    throw new ImportDataError("no-data",
      "Ce fichier ne contient aucune donnée de joueur. Rien n'a été importé.");
  }
  if (raw.integrity !== undefined && raw.integrity !== null) {
    // Un bloc d'intégrité présent mais malformé (checksum absent ou
    // algorithme inconnu) est un fichier modifié, pas un fichier
    // sans contrôle : on refuse au lieu d'accepter en silence.
    if (typeof raw.integrity !== "object" ||
        raw.integrity.algorithm !== "fnv1a-32" ||
        typeof raw.integrity.checksum !== "string" ||
        raw.integrity.checksum !== dataChecksum(data)) {
      throw new ImportDataError("checksum",
        "Contrôle d'intégrité échoué : le fichier semble corrompu ou modifié. Rien n'a été importé.");
    }
  } else if (!legacy) {
    warnings.push("Aucun contrôle d'intégrité dans ce fichier.");
  }
  let career = null;
  if (data.career) {
    career = normalizeCareer(data.career);
    if (!career) {
      throw new ImportDataError("bad-career",
        "La carrière contenue dans ce fichier est invalide. Rien n'a été importé.");
    }
  }
  const customPortraits = sanitizePortraits(data.customPortraits);
  const customManagers = sanitizeCustomManagers(data.customManagers);
  const settings = sanitizeSettings(data.settings);
  const collection = collectionOfCareer(career);
  if (!career && !customManagers.length &&
      !Object.keys(customPortraits).length && !Object.keys(settings).length) {
    throw new ImportDataError("empty-bundle",
      "Ce fichier ne contient ni carrière, ni manager créé, ni portrait. Rien n'a été importé.");
  }
  const summary = {
    schemaVersion: EXPORT_SCHEMA_VERSION,
    sourceSchemaVersion: legacy ? 0 : EXPORT_SCHEMA_VERSION,
    appVersion: typeof raw.appVersion === "string" ? raw.appVersion : null,
    exportedAt: typeof raw.exportedAt === "string" ? raw.exportedAt : null,
    hasCareer: Boolean(career),
    clubName: career ? career.club.name : null,
    managerName: career ? (career.manager || null) : null,
    season: career ? career.season : null,
    matches: career ? career.matches.length : 0,
    playedMatches: career ? career.matches.filter((m) => m.played).length : 0,
    squadPlayers: career ? career.squad.length : 0,
    collectionPlayers: collection.length,
    customManagers: customManagers.length,
    customManagerNames: customManagers.map((m) => m.nom).filter(Boolean),
    customPortraits: Object.keys(customPortraits).length,
    hasSettings: Object.keys(settings).length > 0,
  };
  return { career, customPortraits, customManagers, collection,
    settings, summary, warnings };
}
