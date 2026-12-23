// iFutiball — validation des frontières de carrière (lot C, v40).
//
// Module pur, sans import : il contrôle une carrière brute (stockage
// local, import, ancienne sauvegarde) AVANT normalizeCareer, répare
// doucement ce qui peut l'être et LISTE chaque réparation. Aucune
// perte silencieuse : tout champ retiré, borné ou converti apparaît
// dans `repairs`. Une carrière saine ressort inchangée (zéro
// réparation, égalité profonde) : le branchement dans store.js ne
// change donc rien au comportement normal.
//
// Ce n'est pas un second normalizeCareer : il ne reconstruit pas la
// carrière, ne connaît pas les valeurs par défaut métier et conserve
// les champs inconnus (futures versions). Il ne rejette que ce qui
// n'est pas une carrière du tout (non-objet, club sans nom).

const isObj = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);
const HEX = /^#[0-9a-f]{6}$/i;
const MAX_NAME = 120;
const MAX_SCORE = 30;

export function validateCareer(raw) {
  const repairs = [];
  const errors = [];
  const fix = (path, action, detail) => repairs.push({ path, action, detail });

  if (!isObj(raw)) {
    return { ok: false, career: null, repairs,
      errors: ["carrière absente ou non-objet"] };
  }
  if (!isObj(raw.club) || typeof raw.club.name !== "string" ||
      !raw.club.name.trim()) {
    return { ok: false, career: null, repairs,
      errors: ["club absent ou sans nom : pas une carrière"] };
  }

  // Clone profond : l'original (copie de stockage) n'est jamais muté.
  let career;
  try {
    career = JSON.parse(JSON.stringify(raw));
  } catch (_) {
    return { ok: false, career: null, repairs,
      errors: ["carrière non sérialisable (références circulaires ?)"] };
  }

  const str = (obj, key, path, { max = MAX_NAME, required = false } = {}) => {
    const v = obj[key];
    if (v === undefined || v === null) {
      if (required) { obj[key] = ""; fix(path, "defaut", "texte requis absent, mis à vide"); }
      return;
    }
    if (typeof v !== "string") {
      obj[key] = String(v);
      fix(path, "conversion", `type ${typeof v} converti en texte`);
    }
    if (obj[key].length > max) {
      obj[key] = obj[key].slice(0, max);
      fix(path, "borne", `texte tronqué à ${max} caractères`);
    }
  };
  const int = (obj, key, path, { min = null, max = null, fallback = null } = {}) => {
    const v = obj[key];
    if (v === undefined || v === null) return;
    if (!Number.isFinite(v)) {
      obj[key] = fallback;
      fix(path, "defaut", `valeur non numérique (${String(v)}) remplacée par ${fallback}`);
      return;
    }
    let out = Math.round(v);
    if (out !== v) fix(path, "conversion", `${v} arrondi à ${out}`);
    if (min !== null && out < min) { fix(path, "borne", `${out} borné à ${min}`); out = min; }
    if (max !== null && out > max) { fix(path, "borne", `${out} borné à ${max}`); out = max; }
    obj[key] = out;
  };
  const num = (obj, key, path, { min = null, max = null, fallback = null } = {}) => {
    const v = obj[key];
    if (v === undefined || v === null) return;
    if (!Number.isFinite(v)) {
      obj[key] = fallback;
      fix(path, "defaut", `valeur non numérique (${String(v)}) remplacée par ${fallback}`);
      return;
    }
    let out = v;
    if (min !== null && out < min) { fix(path, "borne", `${out} borné à ${min}`); out = min; }
    if (max !== null && out > max) { fix(path, "borne", `${out} borné à ${max}`); out = max; }
    obj[key] = out;
  };
  const arr = (obj, key, path) => {
    if (obj[key] === undefined) return null;
    if (!Array.isArray(obj[key])) {
      fix(path, "defaut", `type ${typeof obj[key]} remplacé par un tableau vide`);
      obj[key] = [];
    }
    return obj[key];
  };

  /* Identité */
  str(career, "manager", "manager");
  str(career.club, "name", "club.name");
  str(career.club, "initials", "club.initials", { max: 8 });
  if (career.club.color !== undefined && career.club.color !== null &&
      !HEX.test(String(career.club.color))) {
    fix("club.color", "defaut",
      `couleur invalide (${String(career.club.color)}) remplacée`);
    career.club.color = "#0066ff";
  }
  for (const k of ["leagueId", "clubId"]) {
    if (career.club[k] !== undefined && career.club[k] !== null &&
        typeof career.club[k] !== "string") {
      fix(`club.${k}`, "defaut", "identifiant non textuel mis à null");
      career.club[k] = null;
    }
  }
  int(career, "schemaVersion", "schemaVersion", { min: 1, fallback: 1 });
  int(career, "season", "season", { min: 1, max: 60, fallback: 1 });
  int(career, "seasonStartYear", "seasonStartYear",
    { min: 2000, max: 2100, fallback: 2026 });
  for (const k of ["id", "createdAt", "updatedAt", "difficulty", "pathId",
                   "coachId", "formation", "playstyle", "scenarioId",
                   "trophyTarget"]) {
    if (career[k] !== undefined && career[k] !== null &&
        typeof career[k] !== "string") {
      fix(k, "defaut", `type ${typeof career[k]} mis à null`);
      career[k] = null;
    }
  }
  if (career.fired !== undefined && typeof career.fired !== "boolean") {
    career.fired = Boolean(career.fired);
    fix("fired", "conversion", "converti en booléen");
  }

  /* Matchs : adversaire textuel requis, scores bornés, ids uniques */
  const matches = arr(career, "matches", "matches");
  if (matches) {
    const seenIds = new Set();
    career.matches = matches.filter((m, i) => {
      if (!isObj(m) || typeof m.opponent !== "string" || !m.opponent) {
        fix(`matches[${i}]`, "retrait", "match sans adversaire textuel retiré");
        return false;
      }
      return true;
    });
    career.matches.forEach((m, i) => {
      int(m, "scoreFor", `matches[${i}].scoreFor`,
        { min: 0, max: MAX_SCORE, fallback: null });
      int(m, "scoreAgainst", `matches[${i}].scoreAgainst`,
        { min: 0, max: MAX_SCORE, fallback: null });
      for (const k of ["scorers", "opponentScorers", "assists",
                       "opponentAssists"]) {
        str(m, k, `matches[${i}].${k}`, { max: 600 });
      }
      str(m, "opponent", `matches[${i}].opponent`);
      if (typeof m.id === "string" && m.id) {
        if (seenIds.has(m.id)) {
          const before = m.id;
          m.id = `${m.id}-bis-${i}`;
          fix(`matches[${i}].id`, "renommage",
            `id en double « ${before} » renommé « ${m.id} »`);
        }
        seenIds.add(m.id);
      }
    });
  }

  /* Effectif : nom + poste requis, bornes, clés uniques */
  const squad = arr(career, "squad", "squad");
  if (squad) {
    const seenKeys = new Set();
    career.squad = squad.filter((p, i) => {
      if (!isObj(p) || typeof p.name !== "string" || !p.name ||
          !Number.isInteger(p.pos)) {
        fix(`squad[${i}]`, "retrait",
          "joueur sans nom ou sans poste entier retiré");
        return false;
      }
      if (typeof p.key === "string" && p.key) {
        if (seenKeys.has(p.key)) {
          fix(`squad[${i}]`, "retrait",
            `joueur en double (clé ${p.key}) retiré, premier conservé`);
          return false;
        }
        seenKeys.add(p.key);
      }
      return true;
    });
    career.squad.forEach((p, i) => {
      str(p, "name", `squad[${i}].name`);
      int(p, "pos", `squad[${i}].pos`, { min: 0, max: 12 });
      int(p, "age", `squad[${i}].age`, { min: 14, max: 50, fallback: null });
      int(p, "shirt", `squad[${i}].shirt`, { min: 1, max: 99, fallback: null });
      num(p, "fatigue", `squad[${i}].fatigue`, { min: 0, max: 100, fallback: 0 });
      num(p, "morale", `squad[${i}].morale`, { min: 0, max: 100, fallback: 55 });
      num(p, "moodValue", `squad[${i}].moodValue`, { min: -3, max: 3, fallback: 0 });
      if (p.alt !== undefined) {
        if (!Array.isArray(p.alt)) {
          fix(`squad[${i}].alt`, "defaut", "sous-postes non tableau mis à vide");
          p.alt = [];
        } else {
          const before = p.alt.length;
          p.alt = p.alt.filter((x) => Number.isInteger(x) && x >= 0 && x <= 12);
          if (p.alt.length !== before) {
            fix(`squad[${i}].alt`, "retrait",
              `${before - p.alt.length} sous-poste(s) invalide(s) retiré(s)`);
          }
        }
      }
    });
  }

  /* Mercato : budget jamais négatif, jauges bornées, tableaux typés */
  if (career.mercato !== undefined && career.mercato !== null) {
    if (!isObj(career.mercato)) {
      fix("mercato", "defaut", "état mercato non-objet retiré (défaut ensuite)");
      career.mercato = null;
    } else {
      const m = career.mercato;
      num(m, "budgetEUR", "mercato.budgetEUR", { min: 0, fallback: null });
      num(m, "gpBalance", "mercato.gpBalance", { min: 0, fallback: 0 });
      num(m, "gateTotalEUR", "mercato.gateTotalEUR", { min: 0, fallback: 0 });
      num(m, "fans", "mercato.fans", { min: 0, max: 100, fallback: 55 });
      num(m, "confidenceDelta", "mercato.confidenceDelta",
        { min: -100, max: 100, fallback: 0 });
      for (const k of ["targets", "transfers", "offers", "events",
                       "generatedWindows", "unavailableKeys"]) {
        arr(m, k, `mercato.${k}`);
      }
      if (m.negotiations !== undefined && !isObj(m.negotiations)) {
        fix("mercato.negotiations", "defaut", "négociations non-objet mises à vide");
        m.negotiations = {};
      }
    }
  }

  /* Monde : forme minimale lue par les écrans, journée bornée */
  if (career.world !== undefined && career.world !== null) {
    if (!isObj(career.world)) {
      fix("world", "defaut", "monde non-objet retiré (réinitialisé ensuite)");
      career.world = null;
    } else {
      const w = career.world;
      int(w, "round", "world.round", { min: 0, max: 200, fallback: 0 });
      int(w, "season", "world.season", { min: 1, max: 60, fallback: 1 });
      for (const k of ["competitions", "selections", "news", "history",
                       "internationalWindows", "internationalCompetitions",
                       "internationalHistory", "monthlyAwards"]) {
        arr(w, k, `world.${k}`);
      }
      for (const k of ["compositions", "tables", "resultsByRound",
                       "lastResults", "nationalForm"]) {
        if (w[k] !== undefined && !isObj(w[k])) {
          fix(`world.${k}`, "defaut", "non-objet mis à vide");
          w[k] = {};
        }
      }
      // Scores de journée : entiers bornés ou null (« à saisir »).
      if (isObj(w.resultsByRound)) {
        for (const [round, byLeague] of Object.entries(w.resultsByRound)) {
          if (!isObj(byLeague)) continue;
          for (const [leagueId, fixtures] of Object.entries(byLeague)) {
            if (!Array.isArray(fixtures)) continue;
            fixtures.forEach((f, i) => {
              if (!isObj(f)) return;
              int(f, "hg", `world.resultsByRound.${round}.${leagueId}[${i}].hg`,
                { min: 0, max: MAX_SCORE, fallback: null });
              int(f, "ag", `world.resultsByRound.${round}.${leagueId}[${i}].ag`,
                { min: 0, max: MAX_SCORE, fallback: null });
            });
          }
        }
      }
    }
  }

  /* Blocs objet connus : un type faux est retiré et signalé, le
     défaut métier est ensuite fourni par normalizeCareer. */
  for (const k of ["managerProfile", "coachStyle", "contract", "vestiaire",
                   "owners", "mort", "camps", "preseason", "mercatoReel",
                   "teamConstruction"]) {
    if (career[k] !== undefined && career[k] !== null && !isObj(career[k])) {
      fix(k, "defaut", `type ${typeof career[k]} retiré (défaut ensuite)`);
      career[k] = null;
    }
  }
  for (const k of ["missions", "missionsHistory", "clubHistory",
                   "annualAwards"]) {
    arr(career, k, k);
  }

  return { ok: true, career, repairs, errors };
}
