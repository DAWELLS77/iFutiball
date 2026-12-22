// iFutiball — vestiaire, votes, dossards, propriétaires et contrat
// (étape 10, demandes de Dawells).
//
// Logique pure, aucun DOM, testable en Node. Ce module regroupe :
// - le vote joueur du mois à 5 voix ÉGALES (entraîneur, vestiaire,
//   direction, fans, presse) : un vote pour le joueur du mois de
//   l'équipe de Dawells, un vote général du championnat où il peut
//   voter pour un adversaire affronté ;
// - la jalousie du vestiaire : favoriser toujours le même joueur,
//   surtout sans justification sportive, finit par se voir. Les bons
//   résultats apaisent, les mauvais aggravent ;
// - les choix de l'entraîneur (joueur préféré, capitaine, tireurs)
//   et leurs effets sur le groupe ;
// - le style d'entraîneur choisi en début de carrière (profil terrain
//   + hors terrain), avec des effets réels sur le recrutement et le
//   vestiaire ;
// - les dossards attribués par l'entraîneur : le joueur suggère son
//   numéro préféré cohérent avec son poste, l'ignorer touche le moral,
//   et un n°10 donné à un défenseur fait réagir la direction. Le vrai
//   23 doit chacun avoir un dossard avant de jouer ;
// - le parcours de la mort : budget 0, tout le monde part, on
//   reconstruit avec volontaires, vétérans, seconde zone, jeunes du
//   centre, anciens prêtés et joueurs de base de la collection en GP ;
// - le parcours « L'argent va gagner » : rachat par des propriétaires
//   richissimes, budget énorme, direction dominante, objectifs
//   absurdes mais réalistes, jauge de patience visible qui descend
//   vite — mais pas en un seul match — licenciement à zéro ;
// - la négociation de contrat avant de signer au club : salaire,
//   années, budget garanti, pouvoir sur les transferts, clause de
//   départ. Un club prestigieux négocie plus dur, et un refus est
//   définitif avec ce club (géré par l'appelant).
//
// Postes (index) : 0 GB, 1 DG, 2 DC, 3 DD, 4 MDF, 5 MC, 6 MO,
// 7 MG, 8 MD, 9 AG, 10 AD, 11 SA, 12 BU.

import { clubBudgetEUR, formatEUR, seededRng } from "./mercato.js";
import { presseVoiceMedia, presseVoteReason, presseVoteWeight } from "./presse.js";

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const roundTo = (v, step) => Math.round(v / step) * step;

// ---------------------------------------------------------------------
// Styles d'entraîneur (choisis au début de la carrière)
// ---------------------------------------------------------------------

// Profil terrain : les postes que l'entraîneur aime recruter et faire
// jouer. Effet réel : réduction du seuil de négociation au mercato
// quand le profil du joueur correspond (styleRecruitmentBonus).
export const COACH_STYLES_TERRAIN = [
  { id: "pivot", icon: "🎯", nom: "Attaquant de pivot",
    desc: "Tu construis autour d'un point d'appui dos au but qui fait jouer les autres.",
    effet: "Recruter un avant-centre ou un second attaquant coûte moins cher en négociation.",
    pos: [12, 11] },
  { id: "ailier-rapide", icon: "⚡", nom: "Ailier rapide",
    desc: "La vitesse sur les côtés, c'est ton arme : déborder, centrer, répéter.",
    effet: "Recruter un ailier ou un milieu latéral coûte moins cher en négociation.",
    pos: [9, 10, 7, 8] },
  { id: "milieu-createur", icon: "🎩", nom: "Milieu créateur",
    desc: "Un meneur qui voit avant les autres, et le ballon qui passe par lui.",
    effet: "Recruter un milieu offensif ou central créatif coûte moins cher en négociation.",
    pos: [6, 5] },
  { id: "box-to-box", icon: "🔋", nom: "Box-to-box",
    desc: "Des milieux qui courent partout, récupèrent et se projettent.",
    effet: "Recruter un milieu central ou défensif coûte moins cher en négociation.",
    pos: [5, 4] },
  { id: "defenseur-rugueux", icon: "🧱", nom: "Défenseur rugueux",
    desc: "D'abord ne pas encaisser : des défenseurs durs sur l'homme, sans fioritures.",
    effet: "Recruter un défenseur coûte moins cher en négociation.",
    pos: [2, 1, 3] },
  { id: "defenseur-relanceur", icon: "🧭", nom: "Défenseur relanceur",
    desc: "La première passe part de derrière : des défenseurs propres balle au pied.",
    effet: "Recruter un défenseur ou un milieu défensif coûte moins cher en négociation.",
    pos: [2, 1, 3, 4] },
  { id: "gardien-moderne", icon: "🧤", nom: "Gardien moderne",
    desc: "Un gardien-libéro, premier relanceur, qui joue loin de sa ligne.",
    effet: "Recruter un gardien coûte moins cher en négociation.",
    pos: [0] },
  { id: "polyvalent", icon: "🧩", nom: "Polyvalent",
    desc: "Tu aimes les joueurs couteaux suisses, capables de dépanner partout.",
    effet: "Recruter un joueur polyvalent (plusieurs sous-postes) coûte moins cher en négociation.",
    pos: [4, 5, 7, 8, 9, 10], polyvalent: true },
];

// Profil hors terrain : la façon de gérer les hommes. Effet réel sur
// la jalousie, les relations et les fans (applyCoachVote,
// applyRoleChoices, jealousyAfterMatch).
export const COACH_STYLES_HORS = [
  { id: "travailleur", icon: "🛠️", nom: "Travailleur",
    desc: "Tu vis au centre d'entraînement. Le groupe respecte l'exemple.",
    effet: "La jalousie monte moins vite et retombe plus vite après les victoires." },
  { id: "franc", icon: "🗣️", nom: "Franc",
    desc: "Tu dis les choses en face, même quand ça pique. Pas de non-dits.",
    effet: "Les frictions de vote et de rôles sont divisées par deux : tout est expliqué." },
  { id: "leader-silencieux", icon: "🤫", nom: "Leader silencieux",
    desc: "Peu de mots, beaucoup de présence. Le vestiaire te suit sans bruit.",
    effet: "La jalousie retombe doucement après chaque match, même sans victoire." },
  { id: "showman", icon: "🎤", nom: "Showman",
    desc: "Conférences de presse de légende, tu fais le spectacle et les fans adorent.",
    effet: "Les fans réagissent plus fort à tes votes : en bien comme en mal." },
  { id: "loyal", icon: "🤝", nom: "Loyal",
    desc: "Tu protèges tes cadres et tu ne les lâches jamais en public.",
    effet: "Voter pour ton capitaine ou ton préféré apaise ; les délaisser blesse plus." },
  { id: "exigeant", icon: "📏", nom: "Exigeant",
    desc: "Jamais satisfait, toujours un reproche prêt. La pression est permanente.",
    effet: "Les mauvais résultats aggravent la jalousie beaucoup plus vite." },
  { id: "protecteur-jeunes", icon: "🌱", nom: "Protecteur des jeunes",
    desc: "Tu lances les jeunes et tu les couves. Le centre de formation te vénère.",
    effet: "Voter pour un jeune apaise le groupe ; recruter un jeune est plus facile." },
  { id: "mercenaire", icon: "💼", nom: "Mercenaire",
    desc: "Tu es là pour le contrat, pas pour l'écusson. Tout le monde le sait.",
    effet: "La direction apprécie tes votes alignés, mais les fans te pardonnent moins." },
];

export function findStyleTerrain(id) {
  return COACH_STYLES_TERRAIN.find((s) => s.id === id) || COACH_STYLES_TERRAIN[0];
}
export function findStyleHors(id) {
  return COACH_STYLES_HORS.find((s) => s.id === id) || COACH_STYLES_HORS[0];
}

// Le joueur correspond-il au profil terrain de l'entraîneur ?
// Poste principal ou sous-poste dans la liste du style. Cas
// « polyvalent » : au moins deux sous-postes, ou un milieu/ailier
// (MC, MG, MD) capable de jouer ailleurs (au moins un sous-poste) —
// ce sont les profils qui dépannent vraiment dans un effectif.
export function playerMatchesStyle(player, terrainId) {
  if (!player || !Number.isInteger(player.pos)) return false;
  const style = findStyleTerrain(terrainId);
  const alt = Array.isArray(player.alt) ? player.alt : [];
  if (style.polyvalent) {
    return alt.length >= 2 || ([5, 7, 8].includes(player.pos) && alt.length >= 1);
  }
  return style.pos.includes(player.pos) || alt.some((p) => style.pos.includes(p));
}

// Réduction du seuil de négociation au mercato (0 à 0,05) quand le
// profil du joueur correspond au style de l'entraîneur : poste
// principal pile dans le profil = 0,05, sous-poste seulement = 0,03.
// Le protecteur des jeunes ajoute 0,02 pour un joueur de 21 ans et
// moins. Le total ne dépasse jamais 0,05.
export function styleRecruitmentBonus(career, player) {
  if (!career || !career.coachStyle || !player) return 0;
  const style = findStyleTerrain(career.coachStyle.terrain);
  const alt = Array.isArray(player.alt) ? player.alt : [];
  let bonus = 0;
  if (style.polyvalent) {
    if (playerMatchesStyle(player, style.id)) bonus = alt.length >= 2 ? 0.05 : 0.03;
  } else if (style.pos.includes(player.pos)) {
    bonus = 0.05;
  } else if (alt.some((p) => style.pos.includes(p))) {
    bonus = 0.03;
  }
  if (career.coachStyle.horsTerrain === "protecteur-jeunes" &&
      player.age && player.age <= 21) {
    bonus += 0.02;
  }
  return clamp(bonus, 0, 0.05);
}

// ---------------------------------------------------------------------
// Dossards : l'entraîneur attribue, le joueur suggère
// ---------------------------------------------------------------------

// Numéros préférés par poste, du plus classique au plus moderne.
const SHIRT_PREFS = {
  0: [1, 16, 30, 22, 12, 40],          // GB
  1: [3, 2, 6, 13, 22, 17],           // DG
  2: [4, 5, 2, 3, 15, 6, 24],         // DC
  3: [2, 3, 6, 13, 22, 17],           // DD
  4: [6, 4, 5, 8, 14, 16, 23],        // MDF
  5: [8, 6, 10, 5, 14, 16, 20, 21],   // MC
  6: [10, 8, 7, 14, 20, 21],          // MO
  7: [11, 7, 10, 14, 17, 20],         // MG
  8: [7, 11, 10, 14, 17, 20],         // MD
  9: [11, 7, 9, 10, 19, 17, 21],      // AG
  10: [7, 11, 9, 10, 19, 17, 21],     // AD
  11: [9, 10, 7, 11, 19, 21],         // SA
  12: [9, 19, 10, 7, 11, 21, 99],     // BU
};
const SHIRT_PERFECT = {
  0: [1, 16, 30], 1: [3, 2], 2: [4, 5], 3: [2, 3], 4: [6, 4, 5],
  5: [8, 6], 6: [10], 7: [11, 7], 8: [7, 11], 9: [11, 7],
  10: [7, 11], 11: [9, 10], 12: [9],
};

// Cohérence d'un dossard avec le poste. Le n°10 à un défenseur ou un
// gardien, c'est un scandale : la direction réagit. Le n°1 est
// réservé au gardien. Au-delà du n°11, les numéros modernes passent
// presque partout.
export function shirtCoherence(player, shirt) {
  const pos = player && Number.isInteger(player.pos) ? player.pos : 5;
  const nom = (player && player.name) || "Ce joueur";
  if (!Number.isInteger(shirt) || shirt < 1 || shirt > 99) {
    return { niveau: "scandale",
      message: `Un dossard doit être un entier entre 1 et 99 : ${shirt} est impossible.` };
  }
  if (shirt === 10 && pos <= 3) {
    return { niveau: "scandale",
      message: `Le n°10 à ${nom}, ${pos === 0 ? "gardien" : "défenseur"} ? La direction va réagir, les fans aussi.` };
  }
  if (shirt === 1 && pos >= 4) {
    return { niveau: "scandale",
      message: `Le n°1 est le numéro du gardien : le donner à ${nom} est un scandale.` };
  }
  if (shirt === 1 && pos >= 1) {
    return { niveau: "surprenant",
      message: `Le n°1 sur un défenseur, c'est très surprenant : c'est le numéro du gardien.` };
  }
  if (shirt === 9 && pos <= 5) {
    return { niveau: "scandale",
      message: `Le n°9, numéro du buteur, sur ${nom} : la direction ne va pas comprendre.` };
  }
  if ((shirt === 7 || shirt === 11) && pos === 0) {
    return { niveau: "scandale",
      message: `Un gardien avec le n°${shirt}, numéro d'ailier : scandale assuré.` };
  }
  if ((SHIRT_PERFECT[pos] || []).includes(shirt)) {
    return { niveau: "parfait",
      message: `Le n°${shirt} est parfait pour ${nom} à son poste.` };
  }
  if ((SHIRT_PREFS[pos] || []).includes(shirt)) {
    return { niveau: "coherent",
      message: `Le n°${shirt} est cohérent pour ${nom} à son poste.` };
  }
  if (shirt >= 12) {
    // Numéros modernes : acceptés presque partout, sauf un 99 de
    // défenseur qui fait lever un sourcil.
    if (shirt >= 90 && pos <= 3) {
      return { niveau: "surprenant",
        message: `Le n°${shirt} sur ${nom}, c'est un choix… très personnel.` };
    }
    return { niveau: "coherent",
      message: `Le n°${shirt} passe sans problème pour ${nom}.` };
  }
  // Petit numéro (2 à 11) qui ne correspond pas au poste.
  if (shirt === 10 && pos === 4) {
    return { niveau: "surprenant",
      message: `Le n°10 sur un milieu défensif, c'est surprenant : ce numéro promet du jeu.` };
  }
  if (shirt <= 6 && pos >= 9) {
    return { niveau: "surprenant",
      message: `Un attaquant avec le n°${shirt}, numéro de défenseur : surprenant.` };
  }
  return { niveau: "surprenant",
    message: `Le n°${shirt} ne correspond pas vraiment au poste de ${nom}.` };
}

// Le numéro que le joueur suggère (ou le premier numéro cohérent
// libre) : sa préférence d'abord si elle est cohérente et libre,
// sinon les classiques de son poste, sinon le premier libre.
export function suggestedShirt(player, taken) {
  const used = taken instanceof Set ? taken : new Set(taken || []);
  const pref = player && player.shirtPreferred;
  if (Number.isInteger(pref) && pref >= 1 && pref <= 99 && !used.has(pref) &&
      shirtCoherence(player, pref).niveau !== "scandale") {
    return pref;
  }
  const pos = player && Number.isInteger(player.pos) ? player.pos : 5;
  for (const n of SHIRT_PREFS[pos] || []) {
    if (!used.has(n)) return n;
  }
  for (let n = 12; n <= 99; n++) if (!used.has(n)) return n;
  for (let n = 1; n <= 99; n++) if (!used.has(n)) return n;
  return 99; // tout est pris : l'appelant doit libérer un numéro
}

// Le vrai 23 : exactement 23 joueurs de l'effectif, chacun avec un
// dossard entier 1-99 unique avant de jouer. Les scandales et les
// préférences ignorées sont des avertissements, pas des blocages —
// mais le moral et la direction s'en souviendront.
export function validateDossards(squad, vrai23Keys) {
  const errors = [];
  const warnings = [];
  const byKey = new Map((squad || []).map((p) => [p.key, p]));
  const keys = Array.isArray(vrai23Keys) ? vrai23Keys : [];
  if (keys.length !== 23) {
    errors.push(`Le vrai 23 doit compter exactement 23 joueurs (actuellement ${keys.length}).`);
  }
  const seenKeys = new Set();
  const shirtOwner = new Map();
  for (const key of keys) {
    if (seenKeys.has(key)) {
      errors.push(`Joueur en double dans le vrai 23 : ${key}.`);
      continue;
    }
    seenKeys.add(key);
    const player = byKey.get(key);
    if (!player) {
      errors.push(`Joueur inconnu dans le vrai 23 : ${key}.`);
      continue;
    }
    if (!Number.isInteger(player.shirt) || player.shirt < 1 || player.shirt > 99) {
      errors.push(`${player.name} n'a pas de dossard valide (entier de 1 à 99) : il ne peut pas jouer.`);
      continue;
    }
    if (shirtOwner.has(player.shirt)) {
      errors.push(`Dossard n°${player.shirt} en double : ${shirtOwner.get(player.shirt)} et ${player.name}.`);
    } else {
      shirtOwner.set(player.shirt, player.name);
    }
    const coherence = shirtCoherence(player, player.shirt);
    if (coherence.niveau === "scandale" || coherence.niveau === "surprenant") {
      warnings.push(coherence.message);
    }
    if (Number.isInteger(player.shirtPreferred) &&
        player.shirtPreferred !== player.shirt) {
      warnings.push(`${player.name} voulait le n°${player.shirtPreferred}, il aura le n°${player.shirt} : son moral en prend un petit coup.`);
    }
  }
  // Unicité dans TOUT l'effectif, pas seulement le vrai 23 : un
  // joueur hors des 23 ne peut pas porter le même numéro qu'un
  // titulaire (doublon n°11 vu au test du 2026-12-22).
  const squadShirtOwner = new Map();
  for (const player of squad || []) {
    if (!Number.isInteger(player.shirt)) continue;
    if (squadShirtOwner.has(player.shirt)) {
      const msg = `Dossard n°${player.shirt} en double dans l'effectif : ${squadShirtOwner.get(player.shirt)} et ${player.name}. Change l'un des deux (le remplissage automatique règle ça).`;
      if (!errors.includes(msg) &&
          !errors.some((e) => e.startsWith(`Dossard n°${player.shirt} en double`))) {
        errors.push(msg);
      }
    } else {
      squadShirtOwner.set(player.shirt, player.name);
    }
  }
  return { ok: errors.length === 0, errors, warnings };
}

// Remplissage automatique du vrai 23, équilibré par poste. Avant :
// les 23 premiers par ligne (4 gardiens, tous les défenseurs et
// milieux, aucun attaquant — Rashford, Šeško, Zirkzee et Mainoo
// dehors au test du 2026-12-22). Maintenant : minimums par poste
// (3 gardiens, couverture de chaque ligne), puis les meilleurs
// profils restants, jamais plus de 3 gardiens.
export function pickBalanced23(squad, positions, scoreFn = null) {
  const players = [...(squad || [])];
  const profileScore = (pl) => {
    let score = 0;
    if (scoreFn) score += Math.log10(Math.max(100000, scoreFn(pl) || 0));
    if (pl.age) {
      if (pl.age <= 21) score += 0.08;        // pépite à protéger
      else if (pl.age <= 29) score += 0.1;    // prime
      else if (pl.age >= 34) score -= 0.12;   // vétéran en fin de course
    }
    if (pl.shirt && pl.shirt <= 11) score += 0.14;       // titulaire
    else if (pl.shirt && pl.shirt <= 19) score += 0.05;
    else if (pl.shirt) score += 0.03;         // numéro attribué : dans les plans
    else score -= 0.06;                       // sans numéro : loin du groupe
    score += Math.min((pl.alt || []).length, 3) * 0.02;  // polyvalence
    return score;
  };
  const ranked = players
    .map((pl) => ({ pl, score: profileScore(pl) }))
    .sort((a, b) => b.score - a.score ||
      String(a.pl.name).localeCompare(String(b.pl.name)));
  const lineOf = (pl) => (positions && positions[pl.pos]
    ? positions[pl.pos].line : "?");
  const chosen = [];
  const chosenKeys = new Set();
  const take = (pl) => { chosen.push(pl); chosenKeys.add(pl.key); };
  // 1) Minimums par poste : la couverture d'abord.
  const minimums = { 0: 3, 1: 2, 2: 4, 3: 2, 4: 2, 5: 2, 6: 1, 7: 1, 8: 1, 9: 1, 12: 2 };
  for (const [pos, count] of Object.entries(minimums)) {
    let taken = 0;
    for (const { pl } of ranked) {
      if (taken >= count || chosen.length >= 23) break;
      if (pl.pos === Number(pos) && !chosenKeys.has(pl.key)) { take(pl); taken++; }
    }
  }
  // 2) Les meilleurs profils restants, plafonds par ligne.
  const lineCaps = { Gardiens: 3, Défense: 9, Milieu: 10, Attaque: 6 };
  const lineCount = {};
  for (const pl of chosen) lineCount[lineOf(pl)] = (lineCount[lineOf(pl)] || 0) + 1;
  for (const { pl } of ranked) {
    if (chosen.length >= 23) break;
    if (chosenKeys.has(pl.key)) continue;
    const line = lineOf(pl);
    if (lineCaps[line] && (lineCount[line] || 0) >= lineCaps[line]) continue;
    take(pl);
    lineCount[line] = (lineCount[line] || 0) + 1;
  }
  // 3) Effectif déséquilibré (que des gardiens…) : on complète quand même.
  for (const { pl } of ranked) {
    if (chosen.length >= 23) break;
    if (!chosenKeys.has(pl.key)) take(pl);
  }
  return chosen;
}

// La direction accepte-t-elle un changement de dossard ? Un scandale
// (n°10 à un défenseur…) est refusé sauf confiance très haute. Un
// numéro déjà porté par un coéquipier est toujours refusé. Donner au
// joueur son numéro préféré passe presque toujours.
export function directionShirtChangeDecision(career, player, newShirt) {
  if (!player || !Number.isInteger(newShirt) || newShirt < 1 || newShirt > 99) {
    return { approved: false,
      reason: "La direction refuse : un dossard doit être un entier entre 1 et 99." };
  }
  const holder = ((career && career.squad) || []).find((p) =>
    p.key !== player.key && p.shirt === newShirt);
  if (holder) {
    return { approved: false,
      reason: `La direction refuse : le n°${newShirt} est déjà porté par ${holder.name}.` };
  }
  const confidence = (career && career.mercato &&
    Number.isFinite(career.mercato.confidenceDelta))
    ? career.mercato.confidenceDelta : 0;
  const coherence = shirtCoherence(player, newShirt);
  const isPreferred = player.shirtPreferred === newShirt;
  if (coherence.niveau === "scandale") {
    if (confidence >= 25) {
      return { approved: true,
        reason: `La direction grince des dents (${coherence.message}) mais ta confiance est telle qu'elle laisse passer.` };
    }
    return { approved: false,
      reason: `La direction refuse net : ${coherence.message}` };
  }
  if (coherence.niveau === "surprenant" && confidence < -10 && !isPreferred) {
    return { approved: false,
      reason: `La direction refuse : ${coherence.message} Et ta confiance est trop basse pour imposer ce choix.` };
  }
  if (confidence < -30 && !isPreferred) {
    return { approved: false,
      reason: "La direction refuse tout changement de dossard : ta confiance est au plus bas." };
  }
  return { approved: true,
    reason: isPreferred
      ? `La direction approuve : ${player.name} récupère son numéro préféré, le n°${newShirt}.`
      : `La direction approuve le n°${newShirt} pour ${player.name}.` };
}

// ---------------------------------------------------------------------
// État vestiaire par défaut
// ---------------------------------------------------------------------

export function defaultVestiaire() {
  return {
    favoriteKey: null,        // joueur préféré de l'entraîneur
    captainKey: null,         // capitaine
    fkKey: null,              // tireur de coups francs
    cornerKey: null,          // tireur de corners
    penaltyKey: null,         // tireur de penalties
    jealousy: 0,              // jalousie du groupe, 0-100
    relations: {},            // key -> -10..10 (relation avec l'entraîneur)
    fansFavoriteKey: null,    // chouchou des fans
    fansFavoriteSinceRound: null,
    dossardsValidatedSeason: null,
    vrai23: [],
    coachVoteStreak: { key: null, count: 0 },
    setupClubId: null,
  };
}

function ensureVestiaire(career) {
  if (!career.vestiaire || typeof career.vestiaire !== "object") {
    career.vestiaire = defaultVestiaire();
  }
  const v = career.vestiaire;
  if (!v.relations || typeof v.relations !== "object") v.relations = {};
  if (!v.coachVoteStreak || typeof v.coachVoteStreak !== "object") {
    v.coachVoteStreak = { key: null, count: 0 };
  }
  if (!Number.isFinite(v.jealousy)) v.jealousy = 0;
  return v;
}

function ensureMercato(career) {
  if (!career.mercato || typeof career.mercato !== "object") {
    career.mercato = { fans: 55, confidenceDelta: 0, budgetEUR: null };
  }
  if (!Number.isFinite(career.mercato.fans)) career.mercato.fans = 55;
  if (!Number.isFinite(career.mercato.confidenceDelta)) {
    career.mercato.confidenceDelta = 0;
  }
  return career.mercato;
}

function bumpRelation(vestiaire, key, delta) {
  if (!key) return;
  const current = Number.isFinite(vestiaire.relations[key])
    ? vestiaire.relations[key] : 0;
  vestiaire.relations[key] = clamp(current + delta, -10, 10);
}

// Applique un delta de jalousie borné 0-100, retourne le delta réel.
function applyJealousy(vestiaire, delta) {
  const before = clamp(vestiaire.jealousy || 0, 0, 100);
  vestiaire.jealousy = clamp(before + delta, 0, 100);
  return Math.round((vestiaire.jealousy - before) * 10) / 10;
}

function horsStyle(career) {
  return career && career.coachStyle ? career.coachStyle.horsTerrain : null;
}

// ---------------------------------------------------------------------
// Parcours « L'argent va gagner » : les propriétaires
// ---------------------------------------------------------------------

export const OWNER_TYPES = [
  { id: "qatari", icon: "🇶🇦", nom: "Fonds souverain qatari",
    desc: "Un État derrière le club : budget illimité, image à soigner, Ligue des Champions ou rien.",
    patienceStart: 70, exigence: 9 },
  { id: "saoudien", icon: "🇸🇦", nom: "Fonds souverain saoudien",
    desc: "L'argent coule à flots et les stars doivent suivre. La patience, elle, est très courte.",
    patienceStart: 65, exigence: 10 },
  { id: "chinois", icon: "🇨🇳", nom: "Consortium chinois",
    desc: "Un groupe industriel qui veut des résultats et une vitrine en Asie.",
    patienceStart: 80, exigence: 7 },
  { id: "americain", icon: "🇺🇸", nom: "Fonds d'investissement américain",
    desc: "Des investisseurs qui veulent du spectacle, des chiffres et une marque mondiale.",
    patienceStart: 85, exigence: 6 },
  { id: "multinationale", icon: "🏢", nom: "Multinationale",
    desc: "Un géant mondial qui achète le club comme un panneau publicitaire géant.",
    patienceStart: 90, exigence: 5 },
];

export function findOwnerType(id) {
  return OWNER_TYPES.find((o) => o.id === id) || OWNER_TYPES[0];
}

// État propriétaires : uniquement pour le scénario « argent ».
// La jauge de patience est visible, descend vite, et à zéro c'est le
// licenciement.
export function defaultOwners(scenarioId, ownerTypeId) {
  if (scenarioId !== "argent") return null;
  const type = findOwnerType(ownerTypeId);
  return {
    type: type.id,
    nom: type.nom,
    patience: type.patienceStart,
    patienceMax: 100,
    objectives: [],
    fired: false,
    licenciementMessage: null,
  };
}

// Trois objectifs absurdes mais réalistes, selon la force du club et
// sa division : un géant doit tout gagner, un club de D2 racheté
// doit monter tout de suite et recruter une star quand même.
export function ownerObjectives(club, league, ownerTypeId) {
  const force = club && Number.isFinite(club.force) ? club.force : 2.5;
  const division = league && league.division === 2 ? 2 : 1;
  const nom = (club && club.nom) || "le club";
  const owner = findOwnerType(ownerTypeId);
  const flavor = {
    qatari: { id: "image-etat", icon: "🌍",
      label: "Faire de " + nom + " la vitrine mondiale des propriétaires" },
    saoudien: { id: "star-mondiale", icon: "⭐",
      label: "Recruter une star mondiale, peu importe le prix" },
    chinois: { id: "tournee-asie", icon: "✈️",
      label: "Devenir le club européen préféré des fans en Asie" },
    americain: { id: "spectacle", icon: "🎬",
      label: "Offrir du spectacle à chaque match : les chiffres d'audience doivent exploser" },
    multinationale: { id: "marque", icon: "📣",
      label: "Transformer " + nom + " en marque mondiale reconnaissable partout" },
  }[owner.id];
  let sporting;
  if (division === 2) {
    sporting = [
      { id: "montee-champion", icon: "⬆️",
        label: "Monter en première division dès cette saison, en champion" },
      { id: "coupe-exploit", icon: "🥇",
        label: "Éliminer un club de première division en coupe nationale" },
    ];
  } else if (force >= 4.5) {
    sporting = [
      { id: "championnat", icon: "🏆", label: "Gagner le championnat, sans discussion" },
      { id: "ldc", icon: "⭐", label: "Gagner la Ligue des Champions dans les deux ans" },
    ];
  } else if (force >= 3.5) {
    sporting = [
      { id: "top-2", icon: "🏆", label: "Finir dans les deux premiers du championnat" },
      { id: "demi-europe", icon: "⭐", label: "Atteindre au moins les demi-finales européennes" },
    ];
  } else if (force >= 2.5) {
    sporting = [
      { id: "europe", icon: "🇪🇺", label: "Se qualifier pour une coupe d'Europe dès cette saison" },
      { id: "invaincu-domicile", icon: "🏟️", label: "Rester invaincu à domicile toute la saison" },
    ];
  } else {
    sporting = [
      { id: "top-moitie", icon: "📈", label: "Finir dans la première moitié du championnat" },
      { id: "stade-plein", icon: "🏟️", label: "Remplir le stade à chaque match à domicile" },
    ];
  }
  return [...sporting, flavor];
}

// La jauge de patience après un match : victoire +, nul -, défaite
// --, selon l'exigence des propriétaires. Elle descend vite mais un
// seul match ne licencie jamais depuis une jauge pleine (défaite la
// plus dure : -13). Une recrue star et un vote aligné sur la
// direction redonnent un peu d'air.
export function updateOwnerPatience(career, outcome, context = {}) {
  const owners = career && career.owners;
  if (!owners) {
    return { delta: 0, patience: null, fired: false, message: "" };
  }
  if (owners.fired) {
    return { delta: 0, patience: 0, fired: true,
      message: owners.licenciementMessage || "Tu es licencié." };
  }
  const exigence = findOwnerType(owners.type).exigence;
  let delta = 0;
  if (outcome === "V") delta = 4;
  else if (outcome === "N") delta = -(2 + Math.round(exigence / 3)); // -4 à -5
  else if (outcome === "D") delta = -(6 + Math.round(exigence * 0.7)); // -10 à -13
  if (context.starSigning) delta += 6;
  if (context.voteAlignedDirection) delta += 2;
  const max = Number.isFinite(owners.patienceMax) ? owners.patienceMax : 100;
  const before = clamp(Number.isFinite(owners.patience) ? owners.patience : max, 0, max);
  owners.patience = clamp(before + delta, 0, max);
  const realDelta = owners.patience - before;
  let message;
  if (owners.patience <= 0) {
    owners.fired = true;
    owners.licenciementMessage =
      `Les propriétaires (${owners.nom}) ont perdu patience : tu es licencié. L'argent a gagné, pas toi.`;
    message = owners.licenciementMessage;
  } else if (outcome === "V") {
    message = `Les propriétaires respirent : patience à ${owners.patience}/${max}.`;
  } else if (owners.patience <= 25) {
    message = `⚠️ Patience des propriétaires à ${owners.patience}/${max} : le prochain faux pas peut être le dernier.`;
  } else if (outcome === "D") {
    message = `Les propriétaires grognent : patience à ${owners.patience}/${max}.`;
  } else {
    message = `Patience des propriétaires : ${owners.patience}/${max}.`;
  }
  return { delta: realDelta, patience: owners.patience,
    fired: Boolean(owners.fired), message };
}

// ---------------------------------------------------------------------
// Négociation de contrat avant de signer au club
// ---------------------------------------------------------------------

// Demandes raisonnables par défaut, selon le budget du club et le
// scénario. Parcours de la mort : salaire bas, aucun budget garanti
// (le club n'a rien). Parcours argent : salaire haut, mais le
// pouvoir sur les transferts reste à la direction.
export function contractDemandsDefault(club, league, scenarioId) {
  const budget = clubBudgetEUR(club, league);
  if (scenarioId === "mort") {
    const salaireEUR = Math.max(60000, roundTo(budget * 0.004, 10000));
    return { salaireEUR, annees: 2, budgetGarantiEUR: 0,
      pouvoirTransferts: "total", clauseDepartEUR: salaireEUR * 2 };
  }
  if (scenarioId === "argent") {
    const salaireEUR = Math.max(1000000, roundTo(budget * 0.03, 100000));
    // Aligné sur le facteur budget du scénario (×3,2) : le garanti
    // par défaut est le budget que le club donne vraiment.
    return { salaireEUR, annees: 4,
      budgetGarantiEUR: roundTo(budget * 3.2, 500000),
      pouvoirTransferts: "direction", clauseDepartEUR: salaireEUR * 3 };
  }
  const salaireEUR = Math.max(120000, roundTo(budget * 0.012, 50000));
  // Aligné sur les facteurs budget des scénarios (model.js) : avant,
  // un contrat « budget garanti 124 M€ » donnait un budget réel de
  // 155 M€ sans explication. Le garanti est un minimum honoré ; le
  // parcours et la difficulté peuvent donner plus, et c'est affiché.
  const budgetFactor = scenarioId === "perilleux" ? 0.45
    : scenarioId === "defi" ? 1.35 : 1;
  return { salaireEUR, annees: 3,
    budgetGarantiEUR: roundTo(budget * budgetFactor, 500000),
    pouvoirTransferts: "partage", clauseDepartEUR: salaireEUR * 2 };
}

// Prestige du club (0-100) : force et division. Plus le club est
// prestigieux, plus la négociation est dure — ils savent que tu veux
// le poste.
function clubPrestige(club, league, scenarioId) {
  const force = club && Number.isFinite(club.force) ? club.force : 2.5;
  const division = league && league.division === 2 ? 2 : 1;
  let prestige = ((force - 1) / 4) * 70 + (division === 1 ? 20 : 5);
  if (scenarioId === "argent") prestige += 10;
  return Math.round(clamp(prestige, 0, 100));
}

// Évalue des demandes de contrat. Déterministe (graine club +
// demandes) : mêmes demandes, même verdict. Le score mesure la
// pression des demandes, la tolérance ce que le club peut avaler.
// Demandes par défaut : acceptées dans la grande majorité des cas.
// Demandes délirantes (salaire > 25 % du budget, budget garanti
// > 3× le budget, clause minuscule + pouvoir total chez un géant) :
// refusées, et un refus est définitif avec ce club.
export function evaluateContract({ club, league, scenarioId, pathId, demands }) {
  const budget = clubBudgetEUR(club, league);
  const prestige = clubPrestige(club, league, scenarioId);
  const d = demands || {};
  const salaire = Math.max(0, Number(d.salaireEUR) || 0);
  const annees = Math.max(1, Number(d.annees) || 1);
  const budgetGaranti = Math.max(0, Number(d.budgetGarantiEUR) || 0);
  const pouvoir = ["total", "partage", "direction"].includes(d.pouvoirTransferts)
    ? d.pouvoirTransferts : "partage";
  const clause = Math.max(0, Number(d.clauseDepartEUR) || 0);
  const reasons = [];

  // En scénario « argent », ce n'est pas le budget habituel du club
  // qui paie : les propriétaires ont un budget énorme (×4 le budget
  // de référence). Un salaire de 1 M€ et 16 M€ garantis dans un
  // petit club de D2 racheté, c'est exactement ce qu'ils sont venus
  // dépenser — les demandes par défaut doivent passer.
  const budgetEffectif = scenarioId === "argent" ? budget * 4 : budget;
  if (scenarioId === "argent") {
    reasons.push("Les propriétaires ont un budget énorme : salaire et budget garanti se jugent à leur échelle, pas à celle du club d'avant le rachat.");
  }

  // --- Score de pression des demandes ---
  let score = 0;
  const salaireRatio = budgetEffectif ? salaire / budgetEffectif : 1;
  const salaireRatioClub = budget ? salaire / budget : 1;
  score += salaireRatio * 400; // 1,2 % du budget ≈ 5 pts ; 25 % = 100 pts
  // Garde-fou : même des propriétaires richissimes ne paient pas un
  // salaire délirant face au budget du club d'origine.
  if (salaireRatioClub > 0.12) {
    score += (salaireRatioClub - 0.12) * 150;
  }
  if (salaireRatio > 0.1) {
    reasons.push(`Un salaire de ${formatEUR(salaire)} par an, c'est énorme face au budget du club (${formatEUR(budget)}).`);
  } else if (salaireRatio > 0.04) {
    reasons.push(`Le salaire demandé (${formatEUR(salaire)}/an) est très élevé pour ce club.`);
  }
  const garantiRatio = budgetEffectif ? budgetGaranti / budgetEffectif : 0;
  const garantiRatioClub = budget ? budgetGaranti / budget : 0;
  score += Math.max(0, garantiRatio - 0.8) * 25; // 1,5× ≈ 18 pts ; 3× = 55 pts
  // Garde-fou : garantir plus de 3× le budget du club reste délirant,
  // même pour des propriétaires richissimes.
  if (garantiRatioClub > 3) {
    score += 10 + (garantiRatioClub - 3) * 40;
  }
  if (garantiRatio > 2) {
    reasons.push(`Garantir ${formatEUR(budgetGaranti)} de budget mercato, plus de ${garantiRatioClub.toFixed(1).replace(".", ",")}× le budget du club : impossible à promettre.`);
  } else if (garantiRatio > 1.2) {
    reasons.push(`Le budget garanti demandé (${formatEUR(budgetGaranti)}) dépasse largement le budget habituel du club.`);
  }
  if (scenarioId === "mort" && budgetGaranti > 0) {
    score += 15 + garantiRatio * 40;
    reasons.push("Le club est en train de mourir : il ne peut garantir aucun budget mercato.");
  }
  score += Math.max(0, annees - 3) * 4;
  if (annees >= 6) reasons.push(`${annees} ans de contrat, c'est un engagement énorme pour le club.`);
  // Pouvoir sur les transferts : le point le plus sensible.
  if (pouvoir === "total") {
    let pouvoirScore = scenarioId === "mort" ? 6 : 18;
    if (scenarioId === "argent") pouvoirScore = 43;
    score += pouvoirScore;
    reasons.push(scenarioId === "argent"
      ? "Les propriétaires veulent garder la main sur les transferts : le pouvoir total est très mal vu."
      : scenarioId === "mort"
        ? "Tu demandes les pleins pouvoirs pour reconstruire : le club comprend, il n'a plus rien à perdre."
        : "Le pouvoir total sur les transferts fait peur à la direction.");
  } else if (pouvoir === "partage") {
    score += scenarioId === "argent" ? 10 : 6;
  }
  // Clause de départ : minuscule = tu peux partir pour rien.
  const clauseRatio = salaire ? clause / salaire : 3;
  score += clamp((3 - clauseRatio) * 6, 0, 20);
  if (clauseRatio < 1) {
    reasons.push(`Une clause de départ de ${formatEUR(clause)}, inférieure à un an de salaire : le club refuse de te laisser partir pour rien.`);
  }

  // --- Tolérance du club ---
  let tolerance = 60 - prestige * 0.22; // géant ≈ 40, petit club ≈ 55
  if (pathId === "genie") tolerance += 10;
  else if (pathId === "legende") tolerance += 8;
  else if (pathId === "staff") tolerance -= 8;
  if (scenarioId === "argent") tolerance += 5;  // l'argent attire, ils veulent signer
  else if (scenarioId === "mort") tolerance += 8; // désespérés, ils acceptent presque tout
  else if (scenarioId === "perilleux") tolerance += 3;
  else if (scenarioId === "defi") tolerance -= 3;
  // Petite part d'humeur du président, mais déterministe.
  const rng = seededRng(`contrat|${(club && club.nom) || ""}|${salaire}|${annees}|${budgetGaranti}|${pouvoir}|${clause}|${scenarioId}|${pathId}`);
  tolerance += (rng() - 0.5) * 6;
  if (prestige >= 75) {
    reasons.push("Club prestigieux : la direction sait que tout le monde veut ce poste, elle négocie dur.");
  }
  if (pathId === "genie" || pathId === "legende") {
    reasons.push("Ton parcours impressionne : le club est prêt à faire des efforts pour te signer.");
  } else if (pathId === "staff") {
    reasons.push("Ancien du staff : le club te connaît, mais il ne te déroulera pas le tapis rouge.");
  }

  const accepted = score <= tolerance;
  reasons.unshift(accepted
    ? `✅ ${(club && club.nom) || "Le club"} accepte tes demandes : bienvenue, coach !`
    : `❌ ${(club && club.nom) || "Le club"} refuse tes demandes. Et c'est définitif : pas de renégociation avec ce club.`);
  return {
    accepted,
    prestige,
    score: Math.round(score * 10) / 10,
    tolerance: Math.round(tolerance * 10) / 10,
    reasons,
  };
}

// ---------------------------------------------------------------------
// Vote joueur du mois : 5 voix égales
// ---------------------------------------------------------------------

function periodScore(row) {
  return (row.goals || 0) * 3 + (row.assists || 0) * 2;
}

function sortByPeriod(rows) {
  return [...rows].sort((a, b) =>
    periodScore(b) - periodScore(a) ||
    (b.goals || 0) - (a.goals || 0) ||
    (b.assists || 0) - (a.assists || 0) ||
    String(a.name).localeCompare(String(b.name)));
}

function voiceOf(row, raison) {
  return row ? { key: row.key, name: row.name, raison } : null;
}

// Choix déterministe parmi les ex æquo en tête d'un classement
// pondéré : la graine dépend de la carrière, du mois et de la voix,
// donc le vote est stable si on rouvre l'écran.
function pickWeighted(candidates, weightFn, seedText) {
  if (!candidates.length) return null;
  const scored = candidates.map((row) => ({ row, w: weightFn(row) }));
  const best = Math.max(...scored.map((s) => s.w));
  const tied = scored.filter((s) => s.w >= best - 0.001).map((s) => s.row);
  if (tied.length === 1) return tied[0];
  const rng = seededRng(seedText);
  return tied[Math.floor(rng() * tied.length)];
}

// Construit les deux votes du mois (équipe + général) avec les 4 voix
// automatiques ; la voix de l'entraîneur reste à null jusqu'à
// applyCoachVote. Chaque voix vaut 1 point, égalité totale.
// Les fans ont un chouchou, choisi après quelques matchs : celui qui
// les a fait vibrer. S'il n'existe pas encore au premier mois, il est
// désigné ici (meilleur buteur de l'équipe sur la saison).
export function computeMonthlyVotes({ career, award, periodScorers, seasonScorers }) {
  const vestiaire = ensureVestiaire(career);
  const myClubId = career.club && career.club.clubId;
  const period = (periodScorers || []).map((r) => ({
    ...r, goals: r.goals || 0, assists: r.assists || 0,
  }));
  const season = (seasonScorers || []).map((r) => ({
    ...r, goals: r.goals || 0, assists: r.assists || 0,
  }));

  // Chouchou des fans : désigné après quelques matchs (premier mois
  // terminé), celui qui les a fait vibrer jusque-là.
  if (!vestiaire.fansFavoriteKey && award && (award.round || 0) >= 5) {
    const teamSeason = sortByPeriod(season.filter((r) => r.clubId === myClubId));
    const teamPeriod = sortByPeriod(period.filter((r) => r.clubId === myClubId));
    const chouchou = teamSeason[0] || teamPeriod[0] || null;
    if (chouchou) {
      vestiaire.fansFavoriteKey = chouchou.key;
      vestiaire.fansFavoriteSinceRound = award.round;
    }
  }

  // Candidats équipe : buteurs/passeurs du club sur le mois + membres
  // de l'effectif sans but (un défenseur ou un gardien peut mériter
  // la voix du vestiaire), triés par score de période, max 8.
  const teamRows = period.filter((r) => r.clubId === myClubId);
  const teamKeys = new Set(teamRows.map((r) => r.key));
  const roleRank = (key) =>
    key === vestiaire.captainKey ? 3
    : key === vestiaire.favoriteKey ? 2
    : key === vestiaire.fansFavoriteKey ? 2 : 0;
  const squadFill = (career.squad || [])
    .filter((p) => !teamKeys.has(p.key))
    .map((p) => ({
      key: p.key, name: p.name, clubId: myClubId, goals: 0, assists: 0,
      age: p.age ?? null, pos: p.pos, shirt: p.shirt ?? null,
      nat: p.nat || "", portrait: p.portrait ?? null,
    }))
    .sort((a, b) => roleRank(b.key) - roleRank(a.key) ||
      (a.shirt || 99) - (b.shirt || 99) || a.name.localeCompare(b.name));
  const teamCandidates = sortByPeriod(teamRows)
    .concat(squadFill)
    .slice(0, 8);
  // Candidats général : top 8 du championnat sur le mois, adversaires
  // compris — Dawells peut voter pour un adversaire affronté.
  const generalCandidates = sortByPeriod(period).slice(0, 8);

  const seedBase = `${career.id}|${award && award.season}|${award && award.round}`;
  const relation = (key) => Number.isFinite(vestiaire.relations[key])
    ? vestiaire.relations[key] : 0;

  function buildBlock(candidates, scope) {
    if (!candidates.length) {
      return { candidates: [],
        voix: { vestiaire: null, direction: null, fans: null, presse: null },
        entraineur: null, winner: null };
    }
    // Presse : la voix du média du championnat ce mois-ci (rotation
    // déterministe), avec sa ligne propre — Marca pousse le Real,
    // Bild le sensationnel, The Athletic les passeurs et les jeunes.
    // Hors des 6 championnats suivis : stats pures, comme avant.
    const presseMedia = presseVoiceMedia(
      career.club && career.club.leagueId,
      award && award.season, award && award.round);
    const pressePick = pickWeighted(candidates,
      (r) => presseVoteWeight(presseMedia, r),
      `${seedBase}|presse|${scope}`);
    // Fans : le chouchou d'abord, sinon celui qui les a fait vibrer.
    let fansPick = candidates.find((r) => r.key === vestiaire.fansFavoriteKey) || null;
    let fansRaison = fansPick
      ? `${fansPick.name} est le chouchou des fans : ils votent pour lui, point.`
      : null;
    if (!fansPick && scope === "team") {
      const seasonBest = sortByPeriod(season.filter((r) => r.clubId === myClubId))
        .find((r) => candidates.some((c) => c.key === r.key));
      fansPick = seasonBest
        ? candidates.find((c) => c.key === seasonBest.key)
        : pickWeighted(candidates, (r) => (r.goals || 0) * 3 + (r.assists || 0),
            `${seedBase}|fans|${scope}`);
      fansRaison = `${fansPick.name} les a fait vibrer ce mois-ci : les fans votent pour lui.`;
    } else if (!fansPick) {
      fansPick = pickWeighted(candidates,
        (r) => (r.goals || 0) * 3 + (r.assists || 0), `${seedBase}|fans|${scope}`);
      fansRaison = `Les fans votent pour ${fansPick.name}, le buteur qui les a fait vibrer.`;
    }
    // Vestiaire : le coéquipier méritant. Capitaine et préféré ont un
    // léger bonus, la relation avec l'entraîneur compte un peu. Au
    // vote général, un coéquipier seulement s'il est vraiment
    // méritant face au meilleur du championnat, sinon le meilleur.
    let vestiairePick;
    let vestiaireRaison;
    const vestiaireWeight = (r) => periodScore(r) +
      (r.key === vestiaire.captainKey ? 2 : 0) +
      (r.key === vestiaire.favoriteKey ? 1.5 : 0) +
      relation(r.key) * 0.3;
    if (scope === "team") {
      vestiairePick = pickWeighted(candidates, vestiaireWeight,
        `${seedBase}|vestiaire|${scope}`);
      vestiaireRaison = `Le vestiaire désigne ${vestiairePick.name} : les coéquipiers savent qui a porté l'équipe.`;
    } else {
      const best = Math.max(...candidates.map(periodScore));
      const teammates = candidates.filter((r) => r.clubId === myClubId);
      const bestMate = teammates.length
        ? pickWeighted(teammates, vestiaireWeight, `${seedBase}|vestiaire|${scope}`)
        : null;
      if (bestMate && periodScore(bestMate) >= best * 0.6 && periodScore(bestMate) > 0) {
        vestiairePick = bestMate;
        vestiaireRaison = `Le vestiaire vote pour son coéquipier ${bestMate.name}, méritant face au reste du championnat.`;
      } else {
        vestiairePick = pickWeighted(candidates, periodScore,
          `${seedBase}|vestiaire|${scope}`);
        vestiaireRaison = `Aucun coéquipier au niveau ce mois-ci : le vestiaire reconnaît ${vestiairePick.name}.`;
      }
    }
    // Direction : la star, le visage du club (dossard bas, nom qui
    // vend). Avec des propriétaires richissimes, c'est encore plus
    // l'objectif : un visage pour le projet.
    const argent = career.scenarioId === "argent" && career.owners;
    const directionWeight = (r) => periodScore(r) +
      (r.shirt && r.shirt <= 11 ? (argent ? 5 : 3)
        : r.shirt && r.shirt <= 19 ? 1 : 0) +
      Math.min(String(r.name).length, 20) * 0.05;
    const directionPick = pickWeighted(candidates, directionWeight,
      `${seedBase}|direction|${scope}`);
    return {
      candidates,
      voix: {
        vestiaire: voiceOf(vestiairePick, vestiaireRaison),
        direction: voiceOf(directionPick, argent
          ? `Les propriétaires veulent un visage pour le projet : ${directionPick.name}.`
          : `La direction vote pour la star, ${directionPick.name} : c'est lui qui vend des maillots.`),
        fans: voiceOf(fansPick, fansRaison),
        presse: pressePick ? {
          ...voiceOf(pressePick, presseVoteReason(presseMedia, pressePick)),
          mediaId: presseMedia ? presseMedia.id : null,
          mediaNom: presseMedia ? presseMedia.nom : null,
        } : null,
      },
      entraineur: null,
      winner: null,
    };
  }

  return {
    team: buildBlock(teamCandidates, "team"),
    general: buildBlock(generalCandidates, "general"),
  };
}

// Dépouillement : chaque voix vaut 1 point (les 4 automatiques + celle
// de l'entraîneur si coachKey est fourni). Égalité départagée par le
// score de période, puis par la voix de la presse.
export function tallyVotes(voteBlock, coachKey) {
  const candidates = (voteBlock && voteBlock.candidates) || [];
  const counts = {};
  for (const row of candidates) counts[row.key] = 0;
  const voix = (voteBlock && voteBlock.voix) || {};
  for (const name of ["vestiaire", "direction", "fans", "presse"]) {
    const v = voix[name];
    if (v && counts[v.key] !== undefined) counts[v.key] += 1;
  }
  if (coachKey && counts[coachKey] !== undefined) counts[coachKey] += 1;
  if (!candidates.length) return { winner: null, counts };
  const presseKey = voix.presse ? voix.presse.key : null;
  const winner = [...candidates].sort((a, b) =>
    counts[b.key] - counts[a.key] ||
    periodScore(b) - periodScore(a) ||
    (b.key === presseKey ? 1 : 0) - (a.key === presseKey ? 1 : 0) ||
    String(a.name).localeCompare(String(b.name)))[0];
  return { winner, counts };
}

// Le vote de l'entraîneur (Dawells) : il complète les 5 voix, désigne
// les gagnants, et fait bouger la jalousie, les relations, les fans
// et la confiance. Favoriser le même joueur mois après mois sans
// justification sportive crée de la jalousie ; les bons résultats
// (10 points et plus sur le mois) apaisent, les mauvais (4 et moins)
// aggravent. Idempotent : un vote déjà appliqué ne réapplique rien.
export function applyCoachVote(career, award, teamKey, generalKey, period) {
  const messages = [];
  if (!award || award.votesApplied) {
    return { messages: [], jealousyDelta: 0,
      teamWinner: award ? award.teamPlayer || null : null,
      generalWinner: award ? award.player || null : null };
  }
  const vestiaire = ensureVestiaire(career);
  const mercato = ensureMercato(career);
  const votes = award.votes || { team: null, general: null };
  const teamBlock = votes.team;
  const generalBlock = votes.general;
  const teamCandidate = teamBlock
    ? teamBlock.candidates.find((r) => r.key === teamKey) : null;
  const generalCandidate = generalBlock
    ? generalBlock.candidates.find((r) => r.key === generalKey) : null;

  if (teamBlock && teamCandidate) {
    teamBlock.entraineur = { key: teamCandidate.key, name: teamCandidate.name,
      raison: "Ton vote d'entraîneur" };
  }
  if (generalBlock && generalCandidate) {
    generalBlock.entraineur = { key: generalCandidate.key,
      name: generalCandidate.name, raison: "Ton vote d'entraîneur" };
  }
  const teamTally = teamBlock ? tallyVotes(teamBlock, teamKey) : { winner: null };
  const generalTally = generalBlock
    ? tallyVotes(generalBlock, generalKey) : { winner: null };
  const teamWinner = teamTally.winner;
  const generalWinner = generalTally.winner;
  if (teamBlock) teamBlock.winner = teamWinner;
  if (generalBlock) generalBlock.winner = generalWinner;
  award.teamPlayer = teamWinner;
  award.player = generalWinner;
  award.votesApplied = true;
  if (teamWinner) messages.push(`🏅 Joueur du mois de ton équipe : ${teamWinner.name}.`);
  if (generalWinner) messages.push(`🏆 Joueur du mois du championnat : ${generalWinner.name}.`);

  // --- Jalousie : vote répété et/ou injustifié ---
  const style = horsStyle(career);
  let friction = 0;
  if (teamCandidate && teamBlock) {
    const bestScore = Math.max(...teamBlock.candidates.map(periodScore), 0);
    const justified = periodScore(teamCandidate) > 0 &&
      periodScore(teamCandidate) >= bestScore * 0.75;
    if (vestiaire.coachVoteStreak.key === teamKey) {
      vestiaire.coachVoteStreak.count += 1;
    } else {
      vestiaire.coachVoteStreak = { key: teamKey, count: 1 };
    }
    const streak = vestiaire.coachVoteStreak.count;
    if (streak >= 2 && !justified) {
      friction += 6 + Math.min(6, (streak - 2) * 2);
      messages.push(`😒 Encore ${teamCandidate.name} ? Le vestiaire commence à parler de favoritisme : son mois ne justifie pas ce vote.`);
    } else if (streak >= 3 && justified) {
      friction += 1;
      messages.push(`${teamCandidate.name} enchaîne les votes, mais sportivement c'est mérité : le groupe l'accepte.`);
    } else if (!justified && bestScore > 0) {
      friction += 3;
      messages.push(`Ton vote pour ${teamCandidate.name} surprend le vestiaire : d'autres ont fait un meilleur mois.`);
    }
    // Voter pour un adversaire au général pendant qu'un coéquipier
    // méritait autant : ça pique un peu.
    if (generalCandidate && generalCandidate.clubId !== (career.club && career.club.clubId) &&
        bestScore >= periodScore(generalCandidate) && bestScore > 0) {
      friction += 2;
      messages.push("Voter pour un adversaire alors qu'un des tiens méritait autant : le vestiaire l'a remarqué.");
    }
    // Relations : le joueur voté se sent soutenu ; capitaine ou
    // préféré délaissé alors qu'il était méritant, ça blesse.
    bumpRelation(vestiaire, teamKey, 2);
    if (generalCandidate &&
        generalCandidate.clubId === (career.club && career.club.clubId) &&
        generalKey !== teamKey) {
      bumpRelation(vestiaire, generalKey, 1);
    }
    for (const roleKey of [vestiaire.captainKey, vestiaire.favoriteKey]) {
      if (!roleKey || roleKey === teamKey) continue;
      const roleRow = teamBlock.candidates.find((r) => r.key === roleKey);
      if (roleRow && periodScore(roleRow) >= periodScore(teamCandidate) &&
          periodScore(roleRow) > 0) {
        bumpRelation(vestiaire, roleKey, -2);
        friction += 1;
        messages.push(`${roleRow.name} se sent délaissé : il méritait ton vote autant que ${teamCandidate.name}.`);
      }
    }
    if (style === "loyal") {
      if (teamKey === vestiaire.captainKey || teamKey === vestiaire.favoriteKey) {
        friction -= 2;
      } else if (vestiaire.captainKey || vestiaire.favoriteKey) {
        friction += 1;
      }
    }
    if (style === "protecteur-jeunes" && teamCandidate.age &&
        teamCandidate.age <= 21) {
      friction -= 2;
      bumpRelation(vestiaire, teamKey, 1);
      messages.push(`Ton vote pour le jeune ${teamCandidate.name} fait plaisir à tout le centre de formation.`);
    }
  }

  // --- Résultats du mois : ils apaisent ou aggravent ---
  const points = period && Number.isFinite(period.points) ? period.points : null;
  let resultsDelta = 0;
  if (points !== null) {
    if (points >= 10) resultsDelta = -5;
    else if (points >= 7) resultsDelta = -2;
    else if (points <= 4) resultsDelta = 5;
    else resultsDelta = 1;
  }
  if (style === "exigeant" && resultsDelta > 0) resultsDelta = Math.round(resultsDelta * 1.5);
  if (style === "travailleur") resultsDelta -= 2;
  if (style === "franc" && friction > 0) friction = Math.ceil(friction / 2);
  if (style === "leader-silencieux" && friction > 0) friction -= 1;
  const jealousyDelta = applyJealousy(vestiaire, friction + resultsDelta);
  if (points !== null && points >= 10 && jealousyDelta < 0) {
    messages.push("Les bons résultats du mois apaisent le vestiaire : quand ça gagne, personne ne se plaint.");
  } else if (points !== null && points <= 4 && jealousyDelta > 0) {
    messages.push("Avec des résultats pareils, chaque favoritisme supposé devient une affaire d'État dans le vestiaire.");
  }

  // --- Fans : le chouchou ignoré ou célébré ---
  const showmanFactor = style === "showman" ? 2 : 1;
  if (vestiaire.fansFavoriteKey && teamCandidate) {
    if (teamKey === vestiaire.fansFavoriteKey) {
      mercato.fans = clamp(mercato.fans + 2 * showmanFactor, 0, 100);
      messages.push("Les fans adorent : tu as voté pour leur chouchou.");
    } else {
      const chouchouRow = teamBlock.candidates.find(
        (r) => r.key === vestiaire.fansFavoriteKey);
      if (chouchouRow) {
        mercato.fans = clamp(mercato.fans - 2 * showmanFactor, 0, 100);
        bumpRelation(vestiaire, vestiaire.fansFavoriteKey, -1);
        messages.push(`Les fans boudent : leur chouchou ${chouchouRow.name} n'a pas eu ton vote.`);
      }
    }
  }
  if (style === "mercenaire" && generalCandidate &&
      generalCandidate.clubId !== (career.club && career.club.clubId)) {
    mercato.fans = clamp(mercato.fans - 1, 0, 100);
  }

  // --- Direction : un vote aligné sur le sien rassure ---
  let aligned = 0;
  if (teamBlock && teamBlock.voix.direction &&
      teamBlock.voix.direction.key === teamKey) aligned += 1;
  if (generalBlock && generalBlock.voix.direction &&
      generalBlock.voix.direction.key === generalKey) aligned += 1;
  if (aligned > 0) {
    mercato.confidenceDelta += aligned === 2 ? 3 : 2;
    messages.push("La direction apprécie : ton vote rejoint le sien.");
  }

  return { messages, jealousyDelta, teamWinner, generalWinner };
}

// ---------------------------------------------------------------------
// Choix de rôles : préféré, capitaine, tireurs
// ---------------------------------------------------------------------

// Applique les choix de l'entraîneur et calcule la jalousie créée :
// tout cumuler sur le même joueur (préféré + capitaine + tireurs)
// énerve le groupe, un capitaine très jeune est questionné, un
// tireur de penalties non attaquant surprend, et changer de
// capitaine ou de préféré en cours de saison crée des frictions.
// Le premier réglage (tous les rôles encore vides) coûte peu.
export function applyRoleChoices(career, choices) {
  const vestiaire = ensureVestiaire(career);
  const messages = [];
  const squad = career.squad || [];
  const byKey = new Map(squad.map((p) => [p.key, p]));
  const nameOf = (key) => (byKey.get(key) || {}).name || key;
  const roleNames = ["favoriteKey", "captainKey", "fkKey", "cornerKey", "penaltyKey"];
  const old = {};
  for (const role of roleNames) old[role] = vestiaire[role] || null;
  const firstSetup = roleNames.every((role) => !old[role]);
  const next = { ...old };
  for (const role of roleNames) {
    if (choices && role in choices) next[role] = choices[role] || null;
  }

  let friction = 0;
  // Concentration des rôles sur un seul joueur.
  const counts = {};
  for (const role of roleNames) {
    if (next[role]) counts[next[role]] = (counts[next[role]] || 0) + 1;
  }
  for (const [key, count] of Object.entries(counts)) {
    if (count >= 4) {
      friction += 8;
      messages.push(`😒 ${nameOf(key)} cumule presque tous les rôles : le reste du vestiaire se sent invisible.`);
    } else if (count === 3) {
      friction += 5;
      messages.push(`${nameOf(key)} cumule trois rôles : certains commencent à trouver ça beaucoup.`);
    } else if (count === 2 &&
        next.favoriteKey === key && next.captainKey === key) {
      friction += 3;
      messages.push(`Ton préféré est aussi ton capitaine : le message envoyé au groupe est très clair… peut-être trop.`);
    } else if (count === 2) {
      friction += 2;
    }
  }
  // Capitaine très jeune : questionné par les anciens.
  const captain = next.captainKey ? byKey.get(next.captainKey) : null;
  if (captain && captain.age && captain.age < 23) {
    friction += 4;
    messages.push(`Capitaine à ${captain.age} ans : les anciens questionnent ton choix, ${captain.name} va devoir prouver.`);
  }
  // Tireur de penalties non attaquant : surprenant, surtout un
  // défenseur ou un gardien.
  const penalty = next.penaltyKey ? byKey.get(next.penaltyKey) : null;
  if (penalty && Number.isInteger(penalty.pos) && penalty.pos < 9) {
    friction += penalty.pos <= 3 ? 6 : 3;
    messages.push(`Les penalties pour ${penalty.name}, qui n'est pas attaquant : le vestiaire est surpris.`);
  }
  for (const role of ["fkKey", "cornerKey"]) {
    const taker = next[role] ? byKey.get(next[role]) : null;
    if (taker && Number.isInteger(taker.pos) && taker.pos <= 3) {
      friction += 2;
      messages.push(`${taker.name} aux ${role === "fkKey" ? "coups francs" : "corners"} : choix défensif assumé, mais discuté.`);
    }
  }
  // Changements en cours de route : frictions et relations.
  if (!firstSetup) {
    if (old.captainKey && next.captainKey !== old.captainKey) {
      friction += 5;
      bumpRelation(vestiaire, old.captainKey, -3);
      messages.push(`Retirer le brassard à ${nameOf(old.captainKey)} en cours de saison : ça laisse des traces.`);
    }
    if (old.favoriteKey && next.favoriteKey !== old.favoriteKey) {
      friction += 3;
      bumpRelation(vestiaire, old.favoriteKey, -2);
      messages.push(`${nameOf(old.favoriteKey)} n'est plus ton préféré : il l'a bien remarqué.`);
    }
    for (const role of ["fkKey", "cornerKey", "penaltyKey"]) {
      if (old[role] && next[role] !== old[role]) {
        friction += 1;
        bumpRelation(vestiaire, old[role], -1);
      }
    }
  }
  // Relations des choisis.
  if (next.favoriteKey) bumpRelation(vestiaire, next.favoriteKey, 2);
  if (next.captainKey) bumpRelation(vestiaire, next.captainKey, 2);
  for (const role of ["fkKey", "cornerKey", "penaltyKey"]) {
    if (next[role]) bumpRelation(vestiaire, next[role], 1);
  }

  const style = horsStyle(career);
  if (style === "franc" && friction > 0) friction = Math.ceil(friction / 2);
  if (style === "travailleur" && friction > 0) friction -= 1;
  if (firstSetup) friction = Math.min(friction, 2); // premier réglage : delta faible
  const jealousyDelta = applyJealousy(vestiaire, Math.max(0, friction));

  for (const role of roleNames) vestiaire[role] = next[role];
  if (firstSetup && !messages.length) {
    messages.push("Les rôles sont distribués : le vestiaire sait qui fait quoi.");
  }
  return { messages, jealousyDelta };
}

// La jalousie au fil des matchs : une victoire apaise, une défaite
// aggrave si le groupe est déjà tendu. Le style hors terrain module.
export function jealousyAfterMatch(career, outcome) {
  const vestiaire = ensureVestiaire(career);
  const style = horsStyle(career);
  let delta = 0;
  if (outcome === "V") delta = vestiaire.jealousy > 0 ? -2 : 0;
  else if (outcome === "N") delta = vestiaire.jealousy >= 50 ? 1 : 0;
  else if (outcome === "D") delta = vestiaire.jealousy > 0 ? 3 : 0;
  if (style === "travailleur" && outcome === "V") delta -= 1;
  if (style === "leader-silencieux") delta -= 1;
  if (style === "franc" && delta > 0) delta = Math.ceil(delta / 2);
  if (style === "exigeant" && outcome === "D" && vestiaire.jealousy > 0) delta += 2;
  return applyJealousy(vestiaire, delta);
}

// ---------------------------------------------------------------------
// Parcours de la mort : reconstruire à partir de rien
// ---------------------------------------------------------------------

const MORT_FIRST = ["Lucas", "Hugo", "Nathan", "Enzo", "Louis", "Jules",
  "Adam", "Noah", "Liam", "Ethan", "Mohamed", "Yanis", "Karim", "Sofiane",
  "Ibrahim", "Mamadou", "Cheikh", "Abdoulaye", "Jean", "Pierre", "Thomas",
  "Antoine", "Maxime", "Florian", "Romain", "Kevin", "Dylan", "Bryan",
  "Marco", "Luca", "Mateo", "Diego", "Ivan", "Luka", "Nikola", "Tomas",
  "Jonas", "Felix", "Omar", "Rayan", "Walid", "Nabil", "Sékou", "Boubacar",
  "Dawson", "Wilmer", "Jean-Pierre", "Frantz", "Steevenson", "Ricardo"];
const MORT_LAST = ["Martin", "Bernard", "Dubois", "Moreau", "Laurent",
  "Simon", "Michel", "Lefèvre", "Leroy", "Roux", "David", "Bertrand",
  "Morel", "Fournier", "Girard", "Bonnet", "Dupont", "Lambert", "Fontaine",
  "Rousseau", "Diallo", "Traoré", "Koné", "Coulibaly", "Ndiaye", "Sow",
  "Benali", "Haddad", "Mansouri", "Kane", "Barry", "Bah", "Jean-Baptiste",
  "Pierre-Louis", "Augustin", "Joseph", "Charles", "Silva", "Santos",
  "Costa", "Rossi", "Russo", "Kovac", "Novak", "Horvat", "Müller",
  "Schneider", "Fischer", "Weber", "Costa", "Pereira"];
const MORT_NATS = ["France", "France", "France", "Sénégal", "Mali",
  "Côte d'Ivoire", "Maroc", "Algérie", "Cameroun", "Haïti", "Portugal",
  "Espagne", "Italie", "Croatie", "Allemagne", "Guinée", "Congo"];
const ALT_BY_POS = {
  0: [], 1: [7, 2], 2: [4, 1, 3], 3: [8, 2], 4: [5, 2], 5: [4, 6],
  6: [5, 11, 9, 10], 7: [9, 1], 8: [10, 3], 9: [7, 11], 10: [8, 11],
  11: [12, 6], 12: [11, 9, 10],
};
const MORT_PROMESSES = {
  "volontaire": "Jouer gratuitement pour sauver le club, avec la promesse d'un vrai contrat si le club survit.",
  "veteran": "Finir en héros et transmettre aux jeunes, salaire gratuit contre une place de choix dans l'histoire du club.",
  "centre-formation": "Percer en équipe première dès cette saison, avec du temps de jeu garanti.",
  "seconde-zone": "Prouver sa valeur au plus haut niveau et décrocher un vrai contrat professionnel.",
};

// Le vivier de reconstruction du parcours de la mort : budget 0, tout
// le monde est parti. Volontaires, vétérans, jeunes du centre de
// formation (gratuits, salaire gratuit et promesses) et joueurs de
// seconde zone (petit coût en GP). Au moins 26 candidats couvrant
// tous les postes, dont au moins 3 gardiens. Déterministe par graine ;
// les noms des partants (departed) sont exclus.
export function mortPool(seedText, departed = []) {
  const rng = seededRng(`mort-pool|${seedText || ""}`);
  const excluded = new Set((departed || []).map((n) =>
    String(typeof n === "string" ? n : n && n.name || "").toLowerCase()));
  // Plan de couverture : [poste, source] — tous les postes, 3 GB.
  const plan = [
    [0, "veteran"], [0, "volontaire"], [0, "centre-formation"],
    [1, "volontaire"], [1, "centre-formation"],
    [2, "veteran"], [2, "volontaire"], [2, "seconde-zone"], [2, "centre-formation"],
    [3, "volontaire"], [3, "seconde-zone"],
    [4, "veteran"], [4, "volontaire"],
    [5, "volontaire"], [5, "seconde-zone"], [5, "centre-formation"],
    [6, "volontaire"], [6, "centre-formation"],
    [7, "seconde-zone"], [7, "volontaire"],
    [8, "volontaire"], [8, "centre-formation"],
    [9, "volontaire"], [9, "seconde-zone"],
    [10, "centre-formation"], [10, "volontaire"],
    [11, "seconde-zone"], [11, "volontaire"],
    [12, "veteran"], [12, "volontaire"], [12, "centre-formation"],
  ];
  const usedNames = new Set();
  const pickName = () => {
    for (let tries = 0; tries < 200; tries++) {
      const name = `${MORT_FIRST[Math.floor(rng() * MORT_FIRST.length)]} ${MORT_LAST[Math.floor(rng() * MORT_LAST.length)]}`;
      if (!usedNames.has(name) && !excluded.has(name.toLowerCase())) {
        usedNames.add(name);
        return name;
      }
    }
    const name = `Joueur ${usedNames.size + 1}`;
    usedNames.add(name);
    return name;
  };
  const ageFor = (source) => {
    if (source === "veteran") return 33 + Math.floor(rng() * 7);       // 33-39
    if (source === "centre-formation") return 16 + Math.floor(rng() * 5); // 16-20
    if (source === "seconde-zone") return 19 + Math.floor(rng() * 12);  // 19-30
    return 20 + Math.floor(rng() * 11);                                 // 20-30
  };
  return plan.map(([pos, source], i) => {
    const name = pickName();
    const altPool = ALT_BY_POS[pos] || [];
    const alt = [];
    const altCount = Math.min(altPool.length, Math.floor(rng() * 3)); // 0-2
    const shuffled = [...altPool].sort(() => rng() - 0.5);
    for (let k = 0; k < altCount; k++) alt.push(shuffled[k]);
    return {
      key: `mort|${seedText || "pool"}|${i}|${name.toLowerCase().replace(/\s+/g, "-")}`,
      name,
      pos,
      alt,
      age: ageFor(source),
      shirt: null,
      nat: MORT_NATS[Math.floor(rng() * MORT_NATS.length)],
      source,
      coutGP: source === "seconde-zone"
        ? 5000 + Math.floor(rng() * 26) * 1000  // 5 000 à 30 000 GP
        : 0,
      promesse: MORT_PROMESSES[source],
    };
  });
}

// Billetterie d'un match à domicile : les fans aident le club, surtout
// dans le parcours de la mort où chaque euro compte. Selon l'humeur
// des fans, la division et le résultat. Un grand club de D1 remplit
// entre 1 et 3 M€, un petit club de D2 entre 100 et 400 k€.
export function gateReceiptsEUR(career, league, outcome) {
  const fans = clamp(
    career && career.mercato && Number.isFinite(career.mercato.fans)
      ? career.mercato.fans : 55, 0, 100);
  const division = league && league.division === 2 ? 2 : 1;
  const fill = Math.pow(fans / 100, 1.5);
  let base = division === 1
    ? 300000 + fill * 2200000   // fans 55 ≈ 1,2 M€, fans 90 ≈ 2,2 M€
    : 60000 + fill * 450000;    // fans 55 ≈ 240 k€, fans 35 ≈ 150 k€
  if (outcome === "V") base *= 1.15;
  else if (outcome === "D") base *= 0.9;
  return Math.max(10000, roundTo(base, 10000));
}

// Coût en GP d'un joueur de base de la collection (parcours de la
// mort : on peut racheter ses cartes de base). Selon l'âge et le
// poste : 20 000 à 250 000 GP.
export function gpCostForCollection(player) {
  const posFactor = [0.55, 0.8, 0.8, 0.8, 0.9, 1, 1.15, 1.1, 1.1,
    1.25, 1.25, 1.3, 1.35][player && player.pos] || 1;
  const age = player && player.age;
  const ageFactor = !age ? 0.9
    : age <= 20 ? 1.1
    : age <= 23 ? 1.25
    : age <= 29 ? 1.4
    : age <= 32 ? 0.8
    : 0.45;
  const altBonus = 1 + 0.05 * Math.min((player && player.alt || []).length, 3);
  const cost = 90000 * posFactor * ageFactor * altBonus;
  return clamp(roundTo(cost, 1000), 20000, 250000);
}
