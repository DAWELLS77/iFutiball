// iFutiball — Joueurs volontaires (Dawells, 2026-12-22).
// Construction d'équipe pour le parcours de la mort et la route
// périlleuse : pas un transfert, aucun prix payé au club d'origine.
// Le joueur demande à un joueur de 2nd classe s'il est volontaire,
// lui propose un contrat, et le joueur accepte ou refuse selon sa
// situation. Un refus est définitif en volontaire pour cette
// carrière : il ne restera accessible que sur le marché des transferts.
//
// Logique pure, aucun DOM, testable en Node. Les entrées sont celles
// de la base joueurs : { player, club, league }.

import { formatEUR, playerValueEUR, seededRng } from "./mercato.js";

export const VOLUNTEER_MAX = 23;
export const VOLUNTEER_VALUE_CAP_EUR = 40000000;
export const VOLUNTEER_MIN_TO_START = 11;

// Championnats « secondaires » de la base joueurs Europe : hors des
// cinq grands championnats. La base joueurs ne contient pas encore
// les championnats hors Europe (MLS, Brésil, Japon… présents dans
// data-leagues mais sans effectifs joueurs), donc le profil
// « a quitté l'Europe » de Dawells est représenté ici par ces
// championnats secondaires et les deuxièmes divisions.
export const VOLUNTEER_SECONDARY_LEAGUES = [
  "portugal", "eredivisie", "scotland", "belgium", "turkey",
];
const TOP_LEAGUES = ["english", "spanish", "italian", "german", "ligue1"];

export const VOLUNTEER_ROLES = [
  { id: "titulaire", label: "Titulaire promis",
    desc: "Tu lui promets une place de titulaire : très attirant, mais il faudra tenir la promesse dans le vrai 23." },
  { id: "rotation", label: "Rotation importante",
    desc: "Beaucoup de temps de jeu, sans place garantie à chaque match." },
  { id: "temps-jeu", label: "Temps de jeu régulier",
    desc: "Il jouera régulièrement pour se relancer ou continuer à jouer." },
  { id: "mentor", label: "Mentor / relance",
    desc: "Rôle de cadre, de mentor ou de relance, temps de jeu adapté à sa situation." },
];
export function volunteerRoleLabel(id) {
  const role = VOLUNTEER_ROLES.find((r) => r.id === id);
  return role ? role.label : "Temps de jeu régulier";
}

function forceOf(club) {
  return club && Number.isFinite(club.force) ? club.force : 2.5;
}
function roundEUR(n, step = 10000) {
  return Math.max(0, Math.round((Number(n) || 0) / step) * step);
}

// Profil 2nd classe d'un joueur de la base.
// Critères de Dawells combinés :
// - valeur estimée inférieure à 40 M€ comme repère principal, avec
//   un profil de situation (jeune, vétéran, championnat secondaire
//   ou D2, joueur de rotation, petit club) ;
// - jeune de grand club encore 2nd classe (exemple Baldé du Barça) :
//   23 ans ou moins, poste défensif / milieu défensif ou central,
//   valeur sous 90 M€, pas un dossard d'icône offensive. C'est ce
//   qui laisse Baldé éligible sans laisser entrer Yamal, Gavi ou
//   Bellingham ;
// - vétéran de 32 ans ou plus qui veut continuer, valeur sous 50 M€ ;
// - championnat secondaire / D2, valeur sous 45 M€.
// Garde-fou « grands grands » : un cadre établi d'un très grand club
// (force 4,5+, 24-34 ans, valeur 25 M€+) n'est jamais volontaire,
// même si son dossard absent ou élevé fait chuter sa valeur modèle
// (cas Pedri, Rodri, Rice, Foden dans la base). Idem pour une star
// vétéran d'un géant (Alisson, Courtois, De Bruyne).
export function volunteerProfile(entry) {
  const player = entry && entry.player;
  const club = entry && entry.club;
  const league = entry && entry.league;
  if (!player || !club || !league) {
    return { eligible: false, valueEUR: 0, reasons: [], blockers: ["Joueur introuvable dans la base."] };
  }
  const valueEUR = playerValueEUR(player, club, league);
  const age = Number.isInteger(player.age) ? player.age : null;
  const force = forceOf(club);
  const secondary = VOLUNTEER_SECONDARY_LEAGUES.includes(league.id);
  const division2 = league.division === 2;
  const rotation = !player.shirt || player.shirt >= 20;
  const young = age !== null && age <= 24;
  const veteran = age !== null && age >= 32;

  const blockers = [];
  if (force >= 4.5 && age !== null && age >= 24 && age <= 34 && valueEUR >= 25000000) {
    blockers.push("Cadre établi d'un très grand club : pas un joueur de 2nd classe.");
  }
  if (force >= 4.5 && age !== null && age >= 33 &&
      [1, 9, 10, 11].includes(player.shirt) && valueEUR >= 30000000) {
    blockers.push("Star vétéran d'un très grand club : pas un joueur de 2nd classe.");
  }
  if (blockers.length) {
    return { eligible: false, valueEUR, reasons: [], blockers,
      profile: "grand-grand", secondary, division2, rotation, young, veteran };
  }

  const reasons = [];
  const routes = [];
  const situationMarker = young || veteran || secondary || division2 ||
    rotation || force < 3.5;
  if (valueEUR < VOLUNTEER_VALUE_CAP_EUR && situationMarker) {
    routes.push("valeur");
    reasons.push(`Valeur estimée ${formatEUR(valueEUR)}, sous les 40 M€`);
  }
  if (age !== null && age <= 23 && player.pos <= 5 && valueEUR < 90000000 &&
      ![7, 9, 10, 11].includes(player.shirt)) {
    routes.push("jeune-grand-club");
    reasons.push(force >= 4
      ? "Jeune d'un grand club encore 2nd classe, temps de jeu à aller chercher ailleurs"
      : "Jeune en quête de temps de jeu");
  } else if (young && valueEUR < VOLUNTEER_VALUE_CAP_EUR) {
    reasons.push("Jeune qui peut trouver du temps de jeu ailleurs");
  }
  if (veteran && valueEUR < 50000000) {
    routes.push("veteran");
    reasons.push("Vétéran qui aimerait continuer à jouer");
  }
  if ((secondary || division2) && valueEUR < 45000000) {
    routes.push("secondaire");
    reasons.push(division2
      ? "Deuxième division : hors du haut niveau européen"
      : "Championnat secondaire, hors des cinq grands championnats");
  }
  if (rotation && valueEUR < VOLUNTEER_VALUE_CAP_EUR && force >= 3.5) {
    reasons.push("Joueur de rotation dans son club actuel");
  }
  if (!reasons.length) {
    blockers.push(valueEUR >= VOLUNTEER_VALUE_CAP_EUR
      ? `Valeur estimée ${formatEUR(valueEUR)} : au-dessus du repère 2nd classe de 40 M€.`
      : "Titulaire installé dans un grand championnat : pas un profil de volontaire.");
  }
  const profile = routes.includes("jeune-grand-club") ? "jeune"
    : routes.includes("veteran") ? "veteran"
    : routes.includes("secondaire") ? "secondaire" : "valeur";
  return { eligible: reasons.length > 0, valueEUR, reasons, blockers,
    profile, routes, secondary, division2, rotation, young, veteran };
}

export function eligibleVolunteers(entries) {
  return (entries || []).map((entry) => ({ entry, profile: volunteerProfile(entry) }))
    .filter((x) => x.profile.eligible);
}

// Salaire annuel « attendu » par le joueur selon sa valeur et son âge.
// Sert à juger si le contrat proposé est avantageux pour lui.
export function volunteerExpectedSalaryEUR(entry, profile = volunteerProfile(entry)) {
  const age = entry.player.age || 27;
  let salary = profile.valueEUR * 0.045;
  if (age <= 21) salary *= 0.55;
  else if (age <= 23) salary *= 0.75;
  else if (age >= 35) salary *= 0.45;
  else if (age >= 32) salary *= 0.65;
  return Math.max(60000, roundEUR(salary, 10000));
}

// Contrat par défaut proposé dans la feuille de demande. Esprit
// volontaires : première saison en promesse / salaire contenu, puis
// négociation après la première saison pour rester (Dawells).
export function defaultVolunteerContract(entry, scenarioId = "mort") {
  const profile = volunteerProfile(entry);
  const expected = volunteerExpectedSalaryEUR(entry, profile);
  const cap = scenarioId === "mort" ? 450000 : 1200000;
  const salaryEUR = Math.min(cap, Math.max(60000, roundEUR(expected * 0.55, 10000)));
  return {
    salaryEUR,
    years: 1,
    role: entry.player.age && entry.player.age >= 32 ? "mentor" : "rotation",
    renegotiationAfterSeason: 1,
  };
}

export function normalizeVolunteerContract(contract, entry, scenarioId = "mort") {
  const fallback = entry ? defaultVolunteerContract(entry, scenarioId)
    : { salaryEUR: 120000, years: 1, role: "rotation", renegotiationAfterSeason: 1 };
  const c = contract && typeof contract === "object" ? contract : {};
  return {
    salaryEUR: Math.max(0, Math.min(5000000,
      roundEUR(Number.isFinite(c.salaryEUR) ? c.salaryEUR : fallback.salaryEUR, 10000))),
    years: Math.max(1, Math.min(4, Number.isInteger(c.years) ? c.years : fallback.years)),
    role: VOLUNTEER_ROLES.some((r) => r.id === c.role) ? c.role : fallback.role,
    renegotiationAfterSeason: 1,
  };
}

// Avantage qualitatif du contrat, affiché AVANT l'envoi pour aider
// Dawells à ne pas gaspiller sa seule demande.
export function volunteerContractAdvantage(entry, contract, scenarioId = "mort") {
  const profile = volunteerProfile(entry);
  const c = normalizeVolunteerContract(contract, entry, scenarioId);
  const expected = volunteerExpectedSalaryEUR(entry, profile);
  const ratio = expected ? c.salaryEUR / expected : 1;
  let score = ratio * 55;
  score += c.role === "titulaire" ? 25 : c.role === "rotation" ? 17
    : c.role === "mentor" ? 12 : 10;
  score += (c.years - 1) * 6;
  const label = score >= 85 ? "Contrat très avantageux pour lui"
    : score >= 62 ? "Contrat avantageux pour lui"
    : score >= 42 ? "Contrat correct, sans plus"
    : "Contrat faible pour sa situation : risque de refus élevé";
  return { score: Math.round(score), label, expectedSalaryEUR: expected, ratio };
}

// Demande volontaire : une seule demande par joueur. Le verdict est
// déterministe (graine joueur + club cible + scénario + contrat) :
// recharger la page ne relance pas les dés, et changer le contrat
// avant l'envoi change réellement l'avantage proposé.
export function evaluateVolunteerRequest({
  entry, targetClub, targetLeague, scenarioId = "mort", contract,
  selectedCount = 0, positionCount = 0,
}) {
  const profile = volunteerProfile(entry);
  const c = normalizeVolunteerContract(contract, entry, scenarioId);
  if (!profile.eligible) {
    return { accepted: false, eligible: false, contract: c, profile,
      score: 0, reasons: profile.blockers.length ? profile.blockers
        : ["Pas un joueur de 2nd classe."] };
  }
  const player = entry.player;
  const age = player.age || 27;
  const fromForce = forceOf(entry.club);
  const toForce = forceOf(targetClub);
  const advantage = volunteerContractAdvantage(entry, c, scenarioId);
  const reasons = [];
  let score = 38;

  // Sa situation actuelle.
  if (profile.routes.includes("jeune-grand-club")) {
    score += 14;
    reasons.push("Jeune encore 2nd classe dans son club : du temps de jeu ailleurs peut le tenter.");
  } else if (profile.young) {
    score += 10;
    reasons.push("Jeune : aller chercher du temps de jeu ailleurs a du sens pour lui.");
  }
  if (profile.veteran) {
    score += 12;
    reasons.push("Vétéran : continuer à jouer compte plus que le prestige du club.");
  }
  if (profile.secondary || profile.division2) {
    score += 8;
    reasons.push("Championnat secondaire ou D2 : le projet peut le relancer.");
  }
  if (profile.rotation) {
    score += 9;
    reasons.push("Rotation dans son club actuel : il ne joue pas assez.");
  }
  if (player.shirt && player.shirt <= 11 && fromForce >= 4) {
    // Un jeune encore 2nd classe (profil Baldé) a un dossard de
    // titulaire sans être une icône du club : le sacrifice existe,
    // mais il est moindre que pour un cadre établi.
    score -= profile.routes.includes("jeune-grand-club") ? 10 : 22;
    reasons.push(`Titulaire dans un grand club (${entry.club.nom}) : partir volontairement est un vrai sacrifice.`);
  } else if (player.shirt && player.shirt <= 11 && fromForce >= 3.5) {
    score -= 12;
    reasons.push(`Titulaire chez ${entry.club.nom} : il ne partira pas pour rien.`);
  }
  if (age >= 25 && age <= 30 && profile.valueEUR >= 20000000) {
    score -= 10;
    reasons.push("Dans sa prime, avec une vraie valeur marchande : il peut viser mieux sur le marché.");
  }
  const forceGap = fromForce - toForce;
  // Un jeune en quête de temps de jeu accepte plus facilement de
  // descendre d'un cran : c'est exactement son profil.
  const gapFactor = profile.routes.includes("jeune-grand-club") ? 0.55 : 1;
  if (forceGap >= 2) {
    score -= Math.round(16 * gapFactor);
    reasons.push("Ton club est très loin du niveau de son club actuel.");
  } else if (forceGap >= 1) {
    score -= Math.round(8 * gapFactor);
    reasons.push("Ton club joue un cran en dessous de son club actuel.");
  } else if (forceGap <= -0.5) {
    score += 8;
    reasons.push("Ton club est un vrai pas en avant pour lui.");
  }
  if (scenarioId === "mort") {
    score -= 7;
    reasons.push("Parcours de la mort : club détruit, budget 0, il vient dans l'esprit volontaire, pas pour l'argent.");
  } else if (scenarioId === "perilleux") {
    score -= 3;
    reasons.push("Route périlleuse : club en crise, le projet est risqué.");
  }

  // Le contrat proposé.
  score += Math.max(-24, Math.min(34, (advantage.ratio - 0.55) * 55));
  if (advantage.ratio >= 1) {
    reasons.push(`Salaire proposé ${formatEUR(c.salaryEUR)}/an : au niveau ou au-dessus de ce qu'il peut attendre (${formatEUR(advantage.expectedSalaryEUR)}/an).`);
  } else if (advantage.ratio >= 0.65) {
    reasons.push(`Salaire proposé ${formatEUR(c.salaryEUR)}/an : correct face à son niveau (${formatEUR(advantage.expectedSalaryEUR)}/an attendus), dans l'esprit volontaire.`);
  } else {
    reasons.push(`Salaire proposé ${formatEUR(c.salaryEUR)}/an : faible face à son niveau (${formatEUR(advantage.expectedSalaryEUR)}/an attendus).`);
  }
  if (c.role === "titulaire") {
    score += 13;
    reasons.push("Place de titulaire promise : c'est exactement ce qu'un 2nd classe cherche.");
  } else if (c.role === "rotation") {
    score += 8;
    reasons.push("Rotation importante promise : du vrai temps de jeu.");
  } else if (c.role === "mentor") {
    score += age >= 32 ? 9 : 2;
    reasons.push(age >= 32
      ? "Rôle de mentor : finir en cadre qui transmet, ça lui parle."
      : "Rôle de mentor / relance : moins attirant à son âge.");
  } else {
    score += 5;
    reasons.push("Temps de jeu régulier promis.");
  }
  if (c.years >= 3) { score += 7; reasons.push(`${c.years} ans de contrat : de la stabilité.`); }
  else if (c.years === 2) { score += 4; reasons.push("2 ans de contrat : une vraie sécurité."); }
  else reasons.push("1 an puis négociation après la première saison pour rester : il garde sa liberté.");

  // Concurrence dans ta sélection : promettre titulaire à tout le
  // monde au même poste finit par se savoir.
  if (positionCount >= 4) {
    score -= 8;
    reasons.push("Tu as déjà beaucoup de volontaires à son poste : sa promesse de temps de jeu devient moins crédible.");
  } else if (positionCount >= 3) {
    score -= 4;
    reasons.push("Déjà plusieurs volontaires à son poste : concurrence réelle.");
  }
  if (selectedCount >= 20) {
    score -= 3;
    reasons.push("Ton groupe de volontaires est presque plein : moins de place pour lui.");
  }

  const rng = seededRng(
    `volontaire|${player.key}|${targetClub && targetClub.id || targetClub && targetClub.nom || ""}|${scenarioId}|${c.salaryEUR}|${c.years}|${c.role}`);
  score += (rng() - 0.5) * 14;
  score = Math.max(0, Math.min(100, Math.round(score)));
  const accepted = score >= 55;
  reasons.push(accepted
    ? "Verdict : il accepte de venir en volontaire, sans prix de transfert. Négociation après la première saison pour rester."
    : "Verdict : il décline. Refus définitif en volontaire pour cette carrière ; il ne restera accessible que sur le marché des transferts.");
  return { accepted, eligible: true, contract: c, profile, score,
    advantage, reasons };
}

// Composition de la sélection : 23 maximum, 1 ou 2 gardiens, base
// saine guidée. Les avertissements guident sans bloquer bêtement :
// on peut démarrer dès 11 joueurs dont 1 gardien, mais le vrai 23
// restera à compléter avant de jouer sereinement.
export function volunteerLineOf(pos) {
  if (pos === 0) return "Gardiens";
  if (pos >= 1 && pos <= 3) return "Défense";
  if (pos >= 4 && pos <= 8) return "Milieu";
  return "Attaque";
}
export function validateVolunteerSelection(selected) {
  const list = Array.isArray(selected) ? selected : [];
  const byLine = { Gardiens: 0, Défense: 0, Milieu: 0, Attaque: 0 };
  const byPosition = {};
  const warnings = [];
  const errors = [];
  const seenKeys = new Set();
  for (const item of list) {
    // Un même joueur compté deux fois ou un poste hors base (0-12)
    // ne doit jamais gonfler artificiellement le groupe : avant,
    // 10 copies du même milieu + 1 gardien « pouvaient démarrer ».
    const key = item && (item.key || (item.player && item.player.key));
    if (key) {
      if (seenKeys.has(key)) {
        errors.push(`Joueur en double dans les volontaires : ${(item && item.name) || key}.`);
      } else seenKeys.add(key);
    }
    const pos = item && Number.isInteger(item.pos) ? item.pos
      : item && item.player && Number.isInteger(item.player.pos) ? item.player.pos : null;
    if (pos === null || pos < 0 || pos > 12) {
      errors.push(`Poste invalide pour un volontaire : ${(item && item.name) || "joueur inconnu"}.`);
      continue;
    }
    byLine[volunteerLineOf(pos)]++;
    byPosition[pos] = (byPosition[pos] || 0) + 1;
  }
  if (list.length > VOLUNTEER_MAX) {
    errors.push(`23 volontaires maximum (${list.length} sélectionnés).`);
  }
  if (byLine.Gardiens > 2) {
    errors.push(`1 ou 2 gardiens maximum (${byLine.Gardiens} sélectionnés).`);
  }
  if (list.length < VOLUNTEER_MIN_TO_START) {
    errors.push(`Il faut au moins ${VOLUNTEER_MIN_TO_START} volontaires pour construire une équipe (${list.length}/${VOLUNTEER_MIN_TO_START}).`);
  }
  if (byLine.Gardiens === 0) {
    errors.push("Aucun gardien : il en faut 1 ou 2.");
  }
  if (list.length >= VOLUNTEER_MIN_TO_START && list.length < VOLUNTEER_MAX) {
    warnings.push(`Base incomplète : ${list.length}/23 volontaires. Tu pourras compléter dans le mercato, mais le vrai 23 demandera 23 joueurs.`);
  }
  if (byLine.Gardiens === 1) {
    warnings.push("Un seul gardien : base fragile en cas de blessure, un deuxième est conseillé.");
  }
  if (byLine.Défense < 4) warnings.push(`Défense légère : ${byLine.Défense} défenseur(s), vise au moins 4.`);
  if (byLine.Milieu < 4) warnings.push(`Milieu léger : ${byLine.Milieu} milieu(x), vise au moins 4.`);
  if (byLine.Attaque < 3) warnings.push(`Attaque légère : ${byLine.Attaque} attaquant(s), vise au moins 3.`);
  return { count: list.length, byLine, byPosition, warnings, errors,
    canStart: errors.length === 0,
    healthy: errors.length === 0 && list.length === VOLUNTEER_MAX && byLine.Gardiens >= 1 &&
      byLine.Gardiens <= 2 && byLine.Défense >= 6 && byLine.Milieu >= 6 &&
      byLine.Attaque >= 4 };
}

// Instantané effectif d'un volontaire accepté. Aucun prix de
// transfert, salaire de première saison en esprit volontaire, et
// négociation de prolongation après la première saison.
export function volunteerSquadRecord(entry, contract, scenarioId = "mort", joinedSeason = 1) {
  const profile = volunteerProfile(entry);
  const c = normalizeVolunteerContract(contract, entry, scenarioId);
  return {
    ...entry.player,
    alt: [...(entry.player.alt || [])],
    leagueId: entry.league.id,
    clubId: entry.club.id,
    source: "volontaire",
    transferListed: false,
    shirtPreferred: entry.player.shirt || null,
    morale: 66,
    salaryFree: true,
    volunteer: {
      fromClubId: entry.club.id,
      fromClubName: entry.club.nom,
      fromLeagueId: entry.league.id,
      fromLeagueName: entry.league.nom,
      valueEUR: profile.valueEUR,
      reasons: profile.reasons,
      contract: c,
      joinedSeason,
      renewalDueSeason: joinedSeason + 1,
      renewalStatus: "a-negocier",
      salaryEUR: c.salaryEUR,
      rolePromise: c.role,
    },
  };
}

export function volunteerRenewalDue(player, season) {
  return Boolean(player && player.source === "volontaire" && player.volunteer &&
    player.volunteer.renewalStatus === "a-negocier" &&
    season >= (player.volunteer.renewalDueSeason || 2));
}

// Négociation après la première saison pour rester. Le volontaire a
// donné sa première saison dans l'esprit du projet ; maintenant il
// négocie un vrai contrat. Acceptation, contre-proposition ou refus
// (départ libre, sans indemnité).
export function evaluateVolunteerRenewal({
  player, club, league, scenarioId = "mort", offer, budgetEUR = 0,
  confidence = 50, fans = 50,
}) {
  const entry = { player, club: club || { nom: "", force: 2.5 },
    league: league || { id: null, division: 1 } };
  const valueEUR = player.volunteer && Number.isFinite(player.volunteer.valueEUR)
    ? player.volunteer.valueEUR : playerValueEUR(player, entry.club, entry.league);
  const promised = player.volunteer && player.volunteer.contract
    ? player.volunteer.contract.salaryEUR || 0 : 0;
  const expected = Math.max(80000, roundEUR(Math.max(
    volunteerExpectedSalaryEUR(entry, { valueEUR }) * 1.15,
    promised * 0.85), 10000));
  const o = normalizeVolunteerContract(offer, entry, scenarioId);
  const ratio = expected ? o.salaryEUR / expected : 1;
  const reasons = [];
  let score = 42 + (ratio - 0.7) * 60;
  if (ratio >= 1) reasons.push(`Salaire proposé ${formatEUR(o.salaryEUR)}/an : au niveau de ce qu'il vaut maintenant (${formatEUR(expected)}/an).`);
  else if (ratio >= 0.75) reasons.push(`Salaire proposé ${formatEUR(o.salaryEUR)}/an : proche de son niveau (${formatEUR(expected)}/an), l'attachement au projet peut faire la différence.`);
  else reasons.push(`Salaire proposé ${formatEUR(o.salaryEUR)}/an : loin de son niveau (${formatEUR(expected)}/an). Il a donné sa saison volontaire, il ne signera pas au rabais.`);
  if (o.role === "titulaire") { score += 10; reasons.push("Place de titulaire : il reste pour jouer."); }
  else if (o.role === "rotation") { score += 6; reasons.push("Rotation importante : du temps de jeu réel."); }
  else if (o.role === "mentor") {
    score += (player.age || 0) >= 32 ? 8 : 0;
    reasons.push("Rôle de mentor / cadre du vestiaire.");
  }
  if (o.years >= 3) { score += 6; reasons.push(`${o.years} ans : il peut s'installer.`); }
  else if (o.years === 2) { score += 3; reasons.push("2 ans de stabilité."); }
  const morale = Number.isFinite(player.morale) ? player.morale : 55;
  if (morale >= 70) { score += 8; reasons.push("Moral au beau fixe dans ton vestiaire."); }
  else if (morale < 40) { score -= 12; reasons.push("Moral bas : il ne se sent pas bien chez toi."); }
  if (confidence >= 65) { score += 5; reasons.push("Direction contente, projet qui avance."); }
  else if (confidence < 35) { score -= 7; reasons.push("Projet sportif en difficulté : il doute."); }
  if (fans >= 65) { score += 4; reasons.push("Les fans l'ont adopté."); }
  if (scenarioId === "mort") {
    score += 4;
    reasons.push("Il a vécu la reconstruction de l'intérieur : l'histoire compte pour lui.");
  }
  if (o.salaryEUR > Math.max(0, budgetEUR)) {
    reasons.push(`Attention : ${formatEUR(o.salaryEUR)}/an dépasse ton budget actuel (${formatEUR(budgetEUR)}). La première année sera débitée du budget.`);
  }
  const rng = seededRng(
    `volontaire-renouvellement|${player.key}|${o.salaryEUR}|${o.years}|${o.role}`);
  score += (rng() - 0.5) * 10;
  score = Math.max(0, Math.min(100, Math.round(score)));
  if (score >= 58) {
    return { outcome: "accepte", score, expectedSalaryEUR: expected,
      contract: o, reasons: [...reasons,
        "Verdict : il prolonge. La première année de salaire est débitée de ton budget."] };
  }
  if (score >= 42) {
    const counterEUR = Math.max(o.salaryEUR + 20000,
      roundEUR(expected * 0.95, 10000));
    return { outcome: "contre", score, expectedSalaryEUR: expected,
      contract: o, counterEUR, reasons: [...reasons,
        `Verdict : contre-proposition à ${formatEUR(counterEUR)}/an. À prendre ou à laisser.`] };
  }
  return { outcome: "refuse", score, expectedSalaryEUR: expected,
    contract: o, reasons: [...reasons,
      "Verdict : il refuse et part libre, sans indemnité. Il redevient un joueur du marché des transferts."] };
}

export { TOP_LEAGUES };
