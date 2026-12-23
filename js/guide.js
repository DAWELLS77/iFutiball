// iFutiball — guide intégré pour nouveaux joueurs (Dawells,
// 2026-12-23 : « guider les nouveaux joueurs... pas des textes qui
// s'empilent, le guide doit faire partie intégrante du jeu, le
// joueur peut l'activer et le désactiver »).
//
// Périmètre prudent : aucun système de jeu modifié. Ce module est
// chargé à la demande (jamais dans la fermeture de démarrage), il
// surligne l'élément RÉEL du menu ou de l'écran concerné, une étape
// à la fois, avec une carte courte en bas. Si une ancre manque,
// l'étape s'affiche centrée sans surlignage : jamais de plantage,
// jamais de blocage du jeu. Fermer au milieu = on reprend plus
// tard depuis Réglages, rien n'est appliqué au jeu.
export const GUIDE_KEY = "ifutiball-guide-v1";

// Une idée par étape, français simple, vocabulaire expliqué quand
// il apparaît. `anchor` = sélecteur de l'élément réel à surligner.
// `route` = écran à ouvrir pour cette étape, seulement si une
// carrière existe (routeSansCarriere sinon, ou on reste en place).
export const GUIDE_STEPS = [
  { id: "bienvenue", icon: "🧭", anchor: ".brand", route: "accueil",
    title: "Bienvenue dans iFutiball",
    text: "C'est ta Master League : la carrière de manager qui manque à eFootball. Ce guide te montre le jeu, écran par écran, en quelques minutes." },
  { id: "direction", icon: "🏛️", anchor: '[data-section="accueil"]', route: "accueil",
    title: "Toi, tu es la direction",
    text: "Les matchs se jouent dans eFootball, le vrai jeu. Ici, tu es le manager : tu prépares, tu recrutes, puis tu saisis ton score après le match." },
  { id: "menu", icon: "🗂️", anchor: "#fm-nav-bar",
    title: "Le menu principal",
    text: "Huit rubriques en haut : Accueil, Équipe, Compétitions, Mercato, Monde, Récompenses, Actualités et Plus. Fais glisser la barre au doigt pour les voir toutes." },
  { id: "sous-menu", icon: "👉", anchor: "#fm-subnav",
    title: "Le sous-menu",
    text: "Juste en dessous, les écrans de la rubrique où tu es. Celui en or, c'est l'écran ouvert. Touche un autre nom pour y aller directement." },
  { id: "carriere", icon: "⚽", anchor: '[data-section="plus"]',
    title: "Créer ta carrière",
    text: "Dans Plus, « Nouvelle carrière » : tu incarnes un vrai manager du jeu, sa formation et son style sont automatiques. Tu choisis ensuite ton club et ton parcours." },
  { id: "calendrier", icon: "📅", anchor: '[data-section="competitions"]', route: "calendrier",
    title: "Ton calendrier, tes scores",
    text: "Compétitions, c'est ton calendrier. Tu joues ton match dans eFootball, puis tu reviens ici saisir le score final. Le jeu avance à ton rythme." },
  { id: "journee-reelle", icon: "📋", anchor: '[data-section="monde"]', route: "monde?classement",
    title: "Ta ligue en scores réels",
    text: "Après ton match, saisis aussi les vrais scores des autres matchs de ta journée, comme dans My League. Ton classement se calcule avec du vrai, jamais de l'aléatoire." },
  { id: "buteurs", icon: "👟", anchor: '[data-section="recompenses"]', route: "monde?buteurs",
    title: "Buteurs et passeurs réels",
    text: "Le top 20 des buteurs et passeurs de ta ligue vient de tes saisies, modifiable après chaque journée. Aucun nom inventé." },
  { id: "mercato", icon: "🔁", anchor: '[data-section="mercato"]', route: "mercato",
    title: "Le mercato, en euros",
    text: "Le mercato, ce sont les transferts : acheter et vendre des joueurs, en euros, comme un vrai club. Il ouvre par fenêtres : une fenêtre, c'est une période où les transferts sont autorisés." },
  { id: "vestiaire", icon: "🗳️", anchor: '[data-section="equipe"]', route: "vestiaire",
    title: "Le vestiaire et le vrai 23",
    text: "Dans Équipe, le vestiaire : capitaine, tireurs, numéros de maillot et ton vrai 23, les 23 joueurs que tu retiens pour les matchs. Tes choix peuvent créer de la jalousie, les victoires l'apaisent." },
  { id: "conferences", icon: "🎙️", anchor: '[data-section="actualites"]', route: "presse?conferences",
    title: "Les conférences de presse",
    text: "Avant et après chaque match, les journalistes te posent leurs questions, une par une. Tes réponses influencent les fans, la direction et le vestiaire. Tu peux passer sans punition." },
  { id: "monde", icon: "🌍", anchor: '[data-section="monde"]', route: "monde?classement",
    title: "Le monde vivant",
    text: "Les autres championnats, les coupes et l'Europe sont simulés par iFutiball pendant que tu joues ta ligue. Tu n'as aucun pouvoir sur leurs résultats, le jeu reste neutre." },
  { id: "recompenses", icon: "🎖️", anchor: '[data-section="recompenses"]', route: "palmares",
    title: "Récompenses et palmarès",
    text: "Joueur du mois, Ballon d'Or, cérémonies : tout se gagne sur tes résultats, rien n'est garanti. Ton palmarès garde tes titres saison après saison." },
  { id: "sauvegardes", icon: "💾", anchor: '[data-section="plus"]', route: "reglages",
    title: "Sauvegardes et mercato réel",
    text: "Dans Plus, les Réglages : ta carrière se sauvegarde toute seule, tu peux l'exporter, et télécharger la mise à jour des vrais transferts pendant les fenêtres de mercato réel. C'est aussi là que tu actives ou désactives ce guide." },
  { id: "fin", icon: "🏁", anchor: ".brand", route: "accueil",
    title: "À toi de jouer",
    text: "Crée ta carrière, joue ton premier match dans eFootball, saisis le score ici. Tu peux refaire ce guide quand tu veux dans Réglages. Bonne chance, manager !" },
];

const GUIDE_STATUSES = ["new", "en-cours", "done", "skipped", "off"];

// État persisté, normalisé prudemment : un état corrompu ou inconnu
// retombe sur « new » sans jamais planter ni déranger une carrière.
export function normalizeGuideState(raw) {
  const base = { enabled: null, status: "new", step: 0, updatedAt: null };
  if (!raw || typeof raw !== "object") return base;
  return {
    enabled: typeof raw.enabled === "boolean" ? raw.enabled : null,
    status: GUIDE_STATUSES.includes(raw.status) ? raw.status : "new",
    step: Number.isInteger(raw.step) && raw.step >= 0
      ? Math.min(raw.step, GUIDE_STEPS.length - 1) : 0,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : null,
  };
}

// Le guide ne se propose tout seul qu'à un tout nouveau joueur :
// pas de carrière, jamais proposé, pas désactivé. Une carrière
// existante (Dawells) n'est jamais dérangée par un popup.
export function guideShouldOffer(state, hasCareer) {
  const s = normalizeGuideState(state);
  return !hasCareer && s.status === "new" && s.enabled !== false;
}

export function guideDefaultEnabled(state, hasCareer) {
  const s = normalizeGuideState(state);
  if (typeof s.enabled === "boolean") return s.enabled;
  return !hasCareer;
}

function storage() {
  try { return globalThis.localStorage || null; } catch (_) { return null; }
}
export function loadGuideState(store = storage()) {
  if (!store) return normalizeGuideState(null);
  try {
    const raw = store.getItem(GUIDE_KEY);
    return normalizeGuideState(raw ? JSON.parse(raw) : null);
  } catch (_) { return normalizeGuideState(null); }
}
export function saveGuideState(state, store = storage()) {
  const clean = normalizeGuideState(state);
  clean.updatedAt = new Date().toISOString();
  if (store) {
    try { store.setItem(GUIDE_KEY, JSON.stringify(clean)); }
    catch (_) { /* stockage plein/indisponible : le guide reste utilisable */ }
  }
  return clean;
}
export function setGuideEnabled(enabled, store = storage()) {
  const s = loadGuideState(store);
  s.enabled = Boolean(enabled);
  if (!s.enabled && s.status === "new") s.status = "off";
  if (s.enabled && s.status === "off") s.status = "new";
  return saveGuideState(s, store);
}

/* ---------- Affichage (DOM, seulement quand le guide tourne) --- */
let active = null; // { index, hasCareer, root, ring, card, onResize }

function escText(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}
function reducedMotion() {
  try {
    return globalThis.matchMedia &&
      globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch (_) { return false; }
}
function findAnchor(step) {
  if (!step || !step.anchor || typeof document === "undefined") return null;
  try { return document.querySelector(step.anchor); } catch (_) { return null; }
}
// Repli propre : ancre absente ou invisible = pas de surlignage,
// l'étape reste lisible au centre bas de l'écran.
export function guideAnchorRect(el) {
  if (!el || typeof el.getBoundingClientRect !== "function") return null;
  const r = el.getBoundingClientRect();
  if (!r || r.width < 4 || r.height < 4) return null;
  return { left: r.left, top: r.top, width: r.width, height: r.height };
}

function positionRing() {
  if (!active) return;
  const step = GUIDE_STEPS[active.index];
  const rect = guideAnchorRect(findAnchor(step));
  if (!rect) { active.ring.hidden = true; return; }
  const pad = 6;
  active.ring.hidden = false;
  active.ring.style.left = `${Math.max(2, rect.left - pad)}px`;
  active.ring.style.top = `${Math.max(2, rect.top - pad)}px`;
  active.ring.style.width = `${rect.width + pad * 2}px`;
  active.ring.style.height = `${rect.height + pad * 2}px`;
}

function renderStep() {
  if (!active) return;
  const step = GUIDE_STEPS[active.index];
  const total = GUIDE_STEPS.length;
  const last = active.index === total - 1;
  active.card.innerHTML = `
    <div class="guide-head">
      <span class="guide-count">Étape ${active.index + 1}/${total}</span>
      <button class="guide-close" type="button" data-guide="skip"
        aria-label="Passer le guide">✕</button>
    </div>
    <div class="guide-bar" aria-hidden="true"><span
      style="width:${Math.round(((active.index + 1) / total) * 100)}%"></span></div>
    <h2 class="guide-title">${escText(step.icon)} ${escText(step.title)}</h2>
    <p class="guide-text">${escText(step.text)}</p>
    <div class="guide-actions">
      <button class="btn btn-ghost btn-small" type="button" data-guide="skip">Passer</button>
      ${active.index > 0
        ? `<button class="btn btn-ghost btn-small" type="button" data-guide="prev">← Retour</button>`
        : ""}
      <button class="btn btn-primary btn-small guide-next" type="button"
        data-guide="next">${last ? "🏁 Terminer" : "Suivant →"}</button>
    </div>`;
  active.card.querySelectorAll("[data-guide]").forEach((b) =>
    b.addEventListener("click", () => guideAction(b.dataset.guide)));
  const next = active.card.querySelector(".guide-next");
  if (next) next.focus({ preventScroll: true });
  // Laisser l'écran cible se rendre, puis surligner l'élément réel.
  const anchorEl = findAnchor(step);
  if (anchorEl && typeof anchorEl.scrollIntoView === "function") {
    try {
      anchorEl.scrollIntoView({ block: "nearest", inline: "nearest",
        behavior: reducedMotion() ? "auto" : "smooth" });
    } catch (_) { /* ancien navigateur : position directe */ }
  }
  positionRing();
  if (typeof requestAnimationFrame === "function") {
    requestAnimationFrame(positionRing);
    setTimeout(positionRing, 320);
  }
}

function goToStep(index) {
  if (!active) return;
  active.index = Math.max(0, Math.min(index, GUIDE_STEPS.length - 1));
  const step = GUIDE_STEPS[active.index];
  const s = loadGuideState();
  s.status = "en-cours"; s.step = active.index;
  if (s.enabled === null) s.enabled = true;
  saveGuideState(s);
  if (step.route && active.hasCareer) {
    const target = `#/${step.route}`;
    if (location.hash !== target) location.hash = target;
  } else if (step.route && !active.hasCareer && step.route === "reglages") {
    if (location.hash !== "#/reglages") location.hash = "#/reglages";
  } else if (step.route && !active.hasCareer && step.route === "accueil") {
    if (location.hash !== "#/accueil") location.hash = "#/accueil";
  }
  // Petit délai : l'écran cible (module chargé à la demande) doit
  // exister avant de chercher l'ancre ; sinon repli sans surlignage.
  setTimeout(renderStep, 60);
}

export function stopGuide(status) {
  if (!active) return;
  const { root, onResize } = active;
  active = null;
  if (typeof window !== "undefined") {
    window.removeEventListener("resize", onResize);
    window.removeEventListener("orientationchange", onResize);
    window.removeEventListener("scroll", onResize, true);
    if (window.visualViewport) {
      window.visualViewport.removeEventListener("resize", onResize);
    }
  }
  if (root && root.parentNode) root.parentNode.removeChild(root);
  if (status) {
    const s = loadGuideState();
    s.status = status;
    if (status === "done") s.step = 0;
    saveGuideState(s);
  }
}

function guideAction(action) {
  if (!active) return;
  if (action === "next") {
    if (active.index >= GUIDE_STEPS.length - 1) stopGuide("done");
    else goToStep(active.index + 1);
  } else if (action === "prev") goToStep(active.index - 1);
  else if (action === "skip") stopGuide("skipped");
}

export function startGuide({ hasCareer = false, fromStep = 0 } = {}) {
  if (typeof document === "undefined") return false;
  stopGuide(null);
  const root = document.createElement("div");
  root.className = "guide-root";
  root.innerHTML = `<div class="guide-ring" hidden aria-hidden="true"></div>
    <section class="guide-card" role="dialog" aria-modal="false"
      aria-label="Guide iFutiball"></section>`;
  document.body.appendChild(root);
  const onResize = () => positionRing();
  active = { index: 0, hasCareer: Boolean(hasCareer), root,
    ring: root.querySelector(".guide-ring"),
    card: root.querySelector(".guide-card"), onResize };
  window.addEventListener("resize", onResize);
  // Rotation et plein écran exact (v43) : le surlignage suit
  // l'élément réel après rotation ou bascule du réglage.
  window.addEventListener("orientationchange", onResize);
  window.addEventListener("scroll", onResize, true);
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", onResize);
  }
  goToStep(fromStep);
  return true;
}

// Proposition douce au premier lancement sans carrière : une carte,
// deux choix, jamais imposée. « Non merci » = plus jamais proposée.
export function offerGuide({ hasCareer = false } = {}) {
  if (typeof document === "undefined") return false;
  if (!guideShouldOffer(loadGuideState(), hasCareer)) return false;
  if (document.querySelector(".guide-offer")) return false;
  const root = document.createElement("div");
  root.className = "guide-root";
  root.innerHTML = `<section class="guide-card guide-offer" role="dialog"
      aria-label="Guide iFutiball">
    <h2 class="guide-title">🧭 Nouveau dans iFutiball ?</h2>
    <p class="guide-text">Je te montre le jeu écran par écran, en
      quelques minutes. Tu peux passer à tout moment, et le refaire
      plus tard dans Réglages.</p>
    <div class="guide-actions">
      <button class="btn btn-ghost btn-small" type="button"
        data-guide-offer="no">Non merci</button>
      <button class="btn btn-primary btn-small guide-next" type="button"
        data-guide-offer="yes">🧭 Commencer le guide</button>
    </div></section>`;
  document.body.appendChild(root);
  root.querySelectorAll("[data-guide-offer]").forEach((b) =>
    b.addEventListener("click", () => {
      root.remove();
      if (b.dataset.guideOffer === "yes") {
        const s = loadGuideState();
        s.enabled = true; saveGuideState(s);
        startGuide({ hasCareer });
      } else {
        const s = loadGuideState();
        s.enabled = false; s.status = "skipped"; saveGuideState(s);
      }
    }));
  return true;
}

// Appelé au repos après le premier rendu (app.js) : carrière
// existante sans état = guide désactivé par défaut, aucun popup ;
// nouveau joueur sans carrière = proposition douce une seule fois.
export function guideBoot({ hasCareer = false } = {}) {
  const s = loadGuideState();
  if (hasCareer && s.status === "new" && s.enabled === null) {
    saveGuideState({ enabled: false, status: "off", step: 0 });
    return "off-existing-career";
  }
  if (offerGuide({ hasCareer })) return "offered";
  return "quiet";
}
