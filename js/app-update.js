// iFutiball — bouton « Mettre à jour » des Réglages (Dawells,
// 2026-12-22 : « Quand une version veux pas apparaître »).
//
// Force registration.update(), dit clairement où on en est, et
// applique la nouvelle version proprement : la carrière et les
// données du site ne sont JAMAIS effacées (IndexedDB/localStorage
// ne sont pas touchés par un changement de service worker).

import { APP_CACHE_VERSION } from "./version.js";

export const UPDATE_STATES = {
  unsupported: "Mise à jour automatique non disponible dans ce navigateur.",
  offline: "Hors-ligne : connecte-toi à Internet puis réessaie.",
  checking: "Vérification de la dernière version…",
  available: "Une nouvelle version est prête : application en cours…",
  applying: "Nouvelle version trouvée : installation puis rechargement…",
  upToDate: "Tu es déjà sur la dernière version.",
  error: "La vérification a échoué. Réessaie dans un moment.",
};

// Classement pur, testable en Node.
export function classifyUpdate({ supported, online, waiting, installing }) {
  if (!supported) return "unsupported";
  if (!online) return "offline";
  if (waiting) return "available";
  if (installing) return "applying";
  return "upToDate";
}

export async function currentCacheVersion(cachesApi) {
  try {
    const keys = await cachesApi.keys();
    // Tri numérique : en tri alphabétique, « ifutiball-v9 » et
    // « ifutiball-v99 » passent après « ifutiball-v34 »/« v100 ».
    const versions = keys.filter((k) => /^ifutiball-v\d+$/.test(k))
      .sort((a, b) => Number(a.slice(11)) - Number(b.slice(11)));
    return versions[versions.length - 1] || APP_CACHE_VERSION;
  } catch (_) {
    return APP_CACHE_VERSION;
  }
}

function waitForInstalled(worker, timeoutMs) {
  return new Promise((resolve) => {
    if (!worker) return resolve(false);
    if (worker.state === "installed" || worker.state === "activated") {
      return resolve(true);
    }
    const timer = setTimeout(() => resolve(false), timeoutMs);
    worker.addEventListener("statechange", () => {
      if (worker.state === "installed" || worker.state === "activated") {
        clearTimeout(timer);
        resolve(true);
      } else if (worker.state === "redundant") {
        clearTimeout(timer);
        resolve(false);
      }
    });
  });
}

// onState(state) reçoit chaque étape. Renvoie l'état final.
// Si une nouvelle version prend le contrôle, la page recharge
// (écouteur controllerchange de index.html + filet ci-dessous).
export async function checkForAppUpdate({ onState = () => {},
  nav = typeof navigator !== "undefined" ? navigator : null,
  reload = () => location.reload(),
  timeoutMs = 10000 } = {}) {
  const supported = Boolean(nav && "serviceWorker" in nav);
  const online = !nav || nav.onLine !== false;
  const initial = classifyUpdate({ supported, online });
  if (initial === "unsupported" || initial === "offline") {
    onState(initial);
    return initial;
  }
  onState("checking");
  try {
    const reg = await nav.serviceWorker.getRegistration() ||
      await nav.serviceWorker.register("service-worker.js",
        { updateViaCache: "none" });
    let found = null;
    const onUpdateFound = () => { found = reg.installing; };
    reg.addEventListener("updatefound", onUpdateFound);
    await reg.update();
    const worker = reg.waiting || reg.installing || found;
    if (!worker) {
      reg.removeEventListener("updatefound", onUpdateFound);
      onState("upToDate");
      return "upToDate";
    }
    onState(reg.waiting ? "available" : "applying");
    const installed = await waitForInstalled(worker, timeoutMs);
    reg.removeEventListener("updatefound", onUpdateFound);
    if (!installed && worker.state !== "activated") {
      if (worker.state === "redundant") {
        onState("error");
        return "error";
      }
      // Installation toujours en cours après le délai (précache sur
      // réseau lent, cas typique A15) : ce n'est pas un échec. On
      // laisse le SW finir ; le script de index.html recharge quand
      // il prend le contrôle. Dire « échec » ici poussait à réessayer
      // ou à effacer les données du site, ce qu'on ne demande jamais.
      onState("applying");
      return "applying";
    }
    // Demander l'activation immédiate si le SW attend (notre SW fait
    // déjà skipWaiting à l'installation ; ceci couvre les anciens).
    const waiting = reg.waiting || worker;
    if (waiting && waiting.postMessage) {
      waiting.postMessage({ type: "SKIP_WAITING" });
    }
    let reloaded = false;
    const doReload = () => { if (!reloaded) { reloaded = true; reload(); } };
    nav.serviceWorker.addEventListener("controllerchange", doReload,
      { once: true });
    // Filet : si controllerchange ne vient pas (SW déjà actif),
    // recharger quand même pour tourner sur la nouvelle version.
    setTimeout(doReload, 1500);
    return "available";
  } catch (_) {
    onState("error");
    return "error";
  }
}
