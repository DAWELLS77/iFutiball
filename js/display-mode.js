// iFutiball — plein écran exact / verrouillage de l'agrandissement
// (Dawells, 2026-12-23 : « l'appli prend en compte l'appareil du
// joueur et elle soit en plein écran exact, elle ne dépasse pas,
// ni trop gros ni trop petit », désactivable dans les paramètres).
//
// Activé (défaut) : viewport verrouillé (ni pincement ni double-tap
// qui décalent l'app), classe .ifutiball-exact sur <html> pour la
// mise en page qui épouse l'écran (css/app.css). Désactivé :
// viewport libre, zoom navigateur normal pour l'accessibilité.
// Le choix est persisté sur l'appareil et s'applique immédiatement,
// sans rechargement ni toucher à la carrière.

export const DISPLAY_KEY = "ifutiball-affichage-v1";
export const VIEWPORT_LOCKED =
  "width=device-width, initial-scale=1, maximum-scale=1, " +
  "user-scalable=no, viewport-fit=cover";
export const VIEWPORT_FREE =
  "width=device-width, initial-scale=1, viewport-fit=cover";

// État prudent : tout ce qui n'est pas un booléen explicite retombe
// sur le défaut (verrouillé), jamais de plantage sur donnée corrompue.
export function normalizeDisplayState(raw) {
  if (raw && typeof raw === "object" &&
      typeof raw.exact === "boolean") {
    return { exact: raw.exact };
  }
  return { exact: true };
}

function defaultStorage() {
  try { return globalThis.localStorage || null; } catch (_) { return null; }
}

export function loadDisplayState(storage = defaultStorage()) {
  if (!storage) return normalizeDisplayState(null);
  try {
    const raw = storage.getItem(DISPLAY_KEY);
    return normalizeDisplayState(raw ? JSON.parse(raw) : null);
  } catch (_) {
    return normalizeDisplayState(null);
  }
}

export function saveDisplayState(state, storage = defaultStorage()) {
  const clean = normalizeDisplayState(state);
  if (storage) {
    try { storage.setItem(DISPLAY_KEY, JSON.stringify(clean)); }
    catch (_) { /* stockage plein : le réglage vaut pour la session */ }
  }
  return clean;
}

let currentExact = true;
let gestureGuardInstalled = false;

// Filet pincement pour les navigateurs qui ignorent maximum-scale /
// user-scalable (Safari iOS récent) : les gestes de zoom sont
// refusés seulement quand le verrou est actif. Le défilement à un
// doigt n'est jamais touché.
function installGestureGuard(doc) {
  if (gestureGuardInstalled || !doc ||
      typeof doc.addEventListener !== "function") return;
  gestureGuardInstalled = true;
  const refuseZoom = (event) => {
    if (currentExact && event && typeof event.preventDefault === "function") {
      event.preventDefault();
    }
  };
  for (const type of ["gesturestart", "gesturechange", "gestureend"]) {
    doc.addEventListener(type, refuseZoom, { passive: false });
  }
}

// Applique l'état au document : meta viewport + classe racine.
// Retourne l'état appliqué. Sans document (tests), ne fait rien.
export function applyDisplayMode(state, doc = globalThis.document) {
  const clean = normalizeDisplayState(state);
  currentExact = clean.exact;
  if (!doc || !doc.documentElement) return clean;
  const root = doc.documentElement;
  if (root.classList) {
    root.classList.toggle("ifutiball-exact", clean.exact);
    root.classList.toggle("ifutiball-zoom-libre", !clean.exact);
  }
  if (typeof doc.querySelector === "function") {
    const meta = doc.querySelector('meta[name="viewport"]');
    if (meta) {
      meta.setAttribute("content",
        clean.exact ? VIEWPORT_LOCKED : VIEWPORT_FREE);
    }
  }
  installGestureGuard(doc);
  // Le guide et les feuilles se repositionnent sur resize : on le
  // signale après le changement d'échelle, surlignage aligné.
  const win = doc.defaultView;
  if (win && typeof win.dispatchEvent === "function" &&
      typeof win.Event === "function") {
    const notify = () => {
      try { win.dispatchEvent(new win.Event("resize")); } catch (_) {}
    };
    if (typeof win.requestAnimationFrame === "function") {
      win.requestAnimationFrame(notify);
    } else notify();
  }
  return clean;
}

// Point d'entrée démarrage : lit le choix persisté et l'applique.
export function initDisplayMode(storage, doc) {
  return applyDisplayMode(loadDisplayState(storage), doc);
}

// Bascule depuis les Réglages : persiste + applique immédiatement.
export function setExactDisplay(exact, storage, doc) {
  return applyDisplayMode(
    saveDisplayState({ exact: Boolean(exact) }, storage), doc);
}

export function exactDisplayEnabled(storage) {
  return loadDisplayState(storage).exact;
}
