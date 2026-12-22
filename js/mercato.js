// iFutiball — mercato (étape 7, demande de Dawells : « un vrais système
// de transfert », fenêtres mi-saison et fin de saison, acheter avec des
// euros, comme un vrai directeur sportif, staff qui dit quel poste renforcer,
// acheter doit être dur selon le joueur, budget pour chaque club,
// scénarios propriétaire et attentes des fans).
//
// Logique pure, aucun DOM, testable en Node. Les données (ligues,
// joueurs) sont passées en paramètres par app.js : ce module ne dépend
// d'aucun fichier de données.
//
// Échelle en euros (estimation maison, cohérente partout) : un géant 5★
// a ~250 M€ de budget, Mbappé est demandé ~195 M€, un joueur moyen de
// D1 vaut quelques dizaines de M€, un joueur de D2 quelques M€.

export const SEASON_MATCHES = 20;      // cycle d'une saison (aligné missions)
export const MID_WINDOW_START = 10;    // mi-saison : fenêtre dès 10 matchs joués
export const MID_WINDOW_END = 15;      // …et elle se referme au 15e match joué
export const MAX_NEGOTIATION_ROUNDS = 3;

const PATH_BUDGET_FACTOR = { legende: 1.1, pro: 1, staff: 0.85, genie: 1.2 };
const DIFFICULTY_BUDGET_FACTOR = { Amateur: 1.15, Pro: 1, "Légende": 0.85 };

function roundEUR(n, step = 100000) {
  return Math.max(step, Math.round(n / step) * step);
}

export function formatEUR(n) {
  const v = Number(n) || 0;
  const sign = v < 0 ? "-" : "";
  const abs = Math.abs(v);
  if (abs >= 1000000) {
    const m = abs / 1000000;
    // Montant exact à 0,1 M€ près, même au-delà de 100 M€ : une
    // contre-proposition de 166,6 M€ ne doit jamais s'afficher
    // « 167 M€ » (test mercato du 2026-12-22).
    const text = m.toFixed(1).replace(".", ",").replace(/,0$/, "");
    return `${sign}${text} M€`;
  }
  if (abs >= 1000) return `${sign}${Math.round(abs / 1000)} k€`;
  return `${sign}${Math.round(abs)} €`;
}

// Budget mercato de référence d'un club : dérivé de sa force estimée
// (1 à 5 étoiles, estimation maison de data-leagues.js) et de sa
// division. Un géant 5★ de D1 : 250 M€. Chaque demi-étoile en
// moins multiplie par ~0,62. Une D2 vaut 45 % de la D1 à force égale.
export function clubBudgetEUR(club, league) {
  const force = club && Number.isFinite(club.force) ? club.force : 2.5;
  const division = league && league.division === 2 ? 2 : 1;
  let budget = 250000000 * Math.pow(0.62, (5 - force) * 2);
  if (division === 2) budget *= 0.45;
  return roundEUR(budget, 500000);
}

// Budget de départ de la carrière : budget du club modulé par le
// parcours de l'entraîneur (un génie attire les sponsors, un ancien du
// staff doit faire avec peu) et la difficulté.
export function startingBudgetEUR(club, league, pathId, difficulty, scenarioFactor = 1) {
  const base = clubBudgetEUR(club, league);
  const factor = (PATH_BUDGET_FACTOR[pathId] || 1) *
    (DIFFICULTY_BUDGET_FACTOR[difficulty] || 1) * (scenarioFactor || 1);
  return roundEUR(base * factor, 500000);
}

// Enveloppe de nouvelle saison : 60 % du budget de référence du club,
// bonifiée si la direction est contente (confiance > 50).
export function seasonEnvelopeEUR(club, league, confidence, scenarioFactor = 1) {
  const base = clubBudgetEUR(club, league) * 0.6 * (scenarioFactor || 1);
  const bonus = 1 + Math.max(0, (confidence || 50) - 50) / 200; // +25 % max
  return roundEUR(base * bonus, 500000);
}

// Rareté / attrait du poste (index dans POSITIONS de data-players.js) :
// GB DG DC DD MDF MC MO MG MD AG AD SA BU. Les buteurs et ailiers
// coûtent cher, les gardiens beaucoup moins.
const POSITION_FACTOR = [0.7, 0.95, 0.9, 0.95, 1.0, 1.05, 1.25, 1.1, 1.1, 1.3, 1.3, 1.35, 1.5];

function ageFactor(age) {
  if (!age) return 0.85;
  // Courbe continue, année par année : deux stars de 24 et 25 ans ne
  // valent plus exactement pareil (test du 2026-12-22 : Doku,
  // Rodrygo et Kvaratskhelia tous à 141 M€).
  if (age <= 18) return 0.92 + age * 0.004;          // ~0,99 à 18 ans
  if (age <= 23) return 1.0 + (age - 18) * 0.035;    // 1,18 à 23 ans
  if (age <= 29) return 1.18 + (age - 23) * 0.012;   // prime, pic ~1,25
  if (age <= 32) return 1.25 - (age - 29) * 0.15;    // 0,80 à 32 ans
  if (age <= 35) return 0.8 - (age - 32) * 0.1;      // vétéran abordable
  return Math.max(0.22, 0.5 - (age - 35) * 0.05);
}

// Prestige du numéro parmi les titulaires : un n°10 ou un n°9 de
// grand club n'a pas le même poids qu'un n°11.
const SHIRT_PRESTIGE = { 1: 1.02, 7: 1.05, 8: 1.03, 9: 1.06, 10: 1.08, 11: 1.0 };

function shirtFactor(shirt) {
  // Sans notes de jeu (choix de Dawells), le dossard sert de signal :
  // un n°1-11 dans un grand club est un titulaire, souvent une star.
  // À l'inverse, un joueur sans numéro ou au-delà du n°29 est un
  // joueur de rotation : sa valeur chute franchement (avant, un
  // réserviste de Manchester United valait 41 M€ et recevait des
  // offres à 44,9 M€).
  if (!shirt) return 0.5;
  if (shirt <= 11) return 1.45 * (SHIRT_PRESTIGE[shirt] || 1);
  if (shirt <= 19) return 1.0;
  if (shirt <= 29) return 0.75;
  return 0.45;
}

// Valeur estimée d'un joueur en euros : âge, poste, force du club
// d'origine, division, dossard, polyvalence (sous-postes).
export function playerValueEUR(player, club, league) {
  const force = club && Number.isFinite(club.force) ? club.force : 2.5;
  const division = league && league.division === 2 ? 2 : 1;
  let value = 5450000;
  value *= Math.pow(force / 2.5, 3.2);            // club d'origine
  if (division === 2) value *= 0.55;
  value *= ageFactor(player.age);
  value *= POSITION_FACTOR[player.pos] || 1;
  value *= shirtFactor(player.shirt);
  // Polyvalence : chaque sous-poste compte, mais un sous-poste de
  // buteur ou de meneur vaut plus qu'un dépannage latéral.
  const altBonus = (player.alt || []).slice(0, 3).reduce((sum, pos) =>
    sum + (pos === 12 ? 0.07 : pos === 6 || pos === 11 ? 0.06
      : pos >= 9 ? 0.05 : 0.035), 0);
  value *= 1 + altBonus;
  return roundEUR(value, 100000);
}

// Signature d'un joueur de la collection de Dawells : il possède déjà
// la carte, il ne paie que 20 % de la valeur. Une seule fonction pour
// l'affichage, le débit, l'historique et le budget : avant, la ligne
// affichait les 20 % comme « valeur », puis l'effectif réaffichait la
// valeur pleine, cinq fois plus (test du 2026-12-22).
export function collectionFeeEUR(player, club, league) {
  return roundEUR(playerValueEUR(player, club, league) * 0.2, 100000);
}

// Un joueur est-il une « star » pour son club ? Titulaire (dossard
// 1-11) dans un club fort, encore dans sa prime. Les stars sont très
// dures à acheter, et les fans protestent si on vend la sienne.
export function isStar(player, club) {
  const force = club && Number.isFinite(club.force) ? club.force : 2.5;
  return Boolean(player.shirt && player.shirt <= 11 && force >= 4 &&
    (!player.age || player.age <= 31));
}

// Prix demandé par le club vendeur : la valeur, plus une prime selon
// l'importance du joueur (star, jeune pépite, titulaire). C'est là
// que « acheter doit être dur selon le joueur » commence.
export function askingPriceEUR(player, club, league) {
  const value = playerValueEUR(player, club, league);
  let markup = 1.12;
  if (isStar(player, club)) markup = 1.3;
  else if (player.age && player.age <= 23) markup = 1.25;     // pépite
  else if (player.shirt && player.shirt <= 11) markup = 1.2;  // titulaire
  else if (player.age && player.age >= 33) markup = 1.0;      // vétéran : le club laisse partir
  return roundEUR(value * markup, 100000);
}

// RNG déterministe (graine texte) : les scénarios et offres d'une
// fenêtre sont stables, et les tests sont reproductibles.
export function seededRng(seedText) {
  let h = 2166136261;
  for (const ch of String(seedText || "")) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 16777619);
  }
  let a = h >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// État des fenêtres selon les matchs joués cette saison (calendrier
// personnel de Dawells : pas de dates imposées, on compte en matchs).
// Règle : saison de 20 matchs ; fenêtre de mi-saison ouverte des
// matchs 10 à 14 joués ; fenêtre de fin de saison ouverte dès 20
// matchs joués, jusqu'à la clôture de saison par le joueur.
export function windowState(playedThisSeason) {
  const played = Math.max(0, playedThisSeason | 0);
  if (played >= SEASON_MATCHES) {
    return { phase: "fin", open: true, label: "Fenêtre de fin de saison ouverte",
      detail: "Le mercato de fin de saison est ouvert. Il se fermera quand tu clôtureras la saison." };
  }
  if (played >= MID_WINDOW_START && played < MID_WINDOW_END) {
    const left = MID_WINDOW_END - played;
    return { phase: "mi", open: true, label: "Fenêtre de mi-saison ouverte",
      detail: `Le mercato de mi-saison est ouvert. Il se refermera dans ${left} match${left > 1 ? "s" : ""} joué${left > 1 ? "s" : ""}.` };
  }
  if (played < MID_WINDOW_START) {
    const left = MID_WINDOW_START - played;
    return { phase: "ferme", open: false, label: "Mercato fermé",
      detail: `La fenêtre de mi-saison s'ouvrira dans ${left} match${left > 1 ? "s" : ""} joué${left > 1 ? "s" : ""} (à ${MID_WINDOW_START} matchs). En attendant, prépare tes cibles.` };
  }
  const left = SEASON_MATCHES - played;
  return { phase: "ferme", open: false, label: "Mercato fermé",
    detail: `La fenêtre de fin de saison s'ouvrira dans ${left} match${left > 1 ? "s" : ""} joué${left > 1 ? "s" : ""} (à ${SEASON_MATCHES} matchs). En attendant, prépare tes cibles.` };
}

export function windowId(season, phase) {
  return `s${season}-${phase}`;
}

// Négociation d'achat. Retourne un verdict :
// { outcome: "accepte"|"contre"|"refuse"|"rupture"|"joueur-refuse",
//   counterEUR?, message }
// - Le joueur lui-même peut refuser de venir dans un club beaucoup
//   plus petit que le sien s'il est une star (« ça dépend du joueur »).
// - Offre insultante (< 40 % du prix demandé) : rupture, le club ne
//   négocie plus pour cette fenêtre.
// - Offre proche : acceptée (seuil caché entre 92 % et 100 % du prix
//   demandé, plus dur pour les stars et en fin de fenêtre de mi-saison).
// - Entre les deux : contre-proposition CONVERGENTE. La première est
//   à mi-chemin, les suivantes descendent toujours par rapport à la
//   contre-proposition précédente (jamais l'inverse : avant, monter
//   son offre faisait monter la contre-proposition, négociation
//   ingagnable — test Mbappé du 2026-12-22). Une offre qui atteint
//   ou dépasse la dernière contre-proposition est acceptée.
export function evaluateOffer({ offerEUR, player, sellerClub, sellerLeague,
  buyerClub, buyerLeague, attempts = 0, phase = "mi", rng = Math.random,
  styleBonus = 0, previousCounterEUR = null }) {
  const asking = askingPriceEUR(player, sellerClub, sellerLeague);
  const sellerForce = sellerClub && Number.isFinite(sellerClub.force) ? sellerClub.force : 2.5;
  const buyerForce = buyerClub && Number.isFinite(buyerClub.force) ? buyerClub.force : 2.5;
  const star = isStar(player, sellerClub);

  if (star && sellerForce - buyerForce >= 1.5) {
    return { outcome: "joueur-refuse", askingEUR: asking,
      message: `${player.name} ne veut pas quitter ${sellerClub.nom} pour un projet plus petit. Son agent est catégorique.` };
  }
  if (attempts >= MAX_NEGOTIATION_ROUNDS) {
    return { outcome: "rupture", askingEUR: asking,
      message: `${sellerClub.nom} en a assez des allers-retours : négociations rompues pour cette fenêtre.` };
  }
  const ratio = offerEUR / asking;
  // Le vendeur a déjà contre-proposé ce montant : l'atteindre, c'est
  // conclure. Il ne peut pas déplacer les poteaux ensuite.
  if (previousCounterEUR && offerEUR >= previousCounterEUR - 200000) {
    return { outcome: "accepte", askingEUR: asking,
      message: `${sellerClub.nom} tient sa contre-proposition : ton offre de ${formatEUR(offerEUR)} pour ${player.name} est acceptée !` };
  }
  if (ratio < 0.4) {
    return { outcome: "rupture", askingEUR: asking,
      message: `Offre jugée insultante par ${sellerClub.nom}. Ils claquent la porte pour cette fenêtre.` };
  }
  // Seuil d'acceptation : plus dur pour une star, un peu plus souple
  // en fin de saison (le vendeur veut reconstruire) qu'à mi-saison.
  let threshold = 0.92 + rng() * 0.08;
  if (star) threshold += 0.04;
  if (phase === "fin") threshold -= 0.03;
  if (buyerForce > sellerForce) threshold -= 0.03; // le joueur pousse pour partir
  // Étape 10 : un joueur du profil préféré de l'entraîneur pousse aussi.
  threshold -= Math.max(0, Math.min(0.05, styleBonus || 0));
  if (ratio >= threshold) {
    return { outcome: "accepte", askingEUR: asking,
      message: `${sellerClub.nom} accepte ton offre de ${formatEUR(offerEUR)} pour ${player.name} !` };
  }
  if (ratio >= 0.62 || previousCounterEUR) {
    let counter;
    if (previousCounterEUR) {
      // Concession du vendeur : il descend d'au moins 0,5 M€ et d'un
      // quart de l'écart restant, sans jamais passer sous ton offre.
      const concession = Math.max(500000, (previousCounterEUR - offerEUR) * 0.25);
      counter = Math.max(offerEUR + 100000, previousCounterEUR - concession);
    } else {
      counter = Math.max(offerEUR * 1.08, (offerEUR + asking) / 2);
    }
    counter = Math.min(roundEUR(counter, 100000), asking);
    if (previousCounterEUR) counter = Math.min(counter, previousCounterEUR - 100000);
    return { outcome: "contre", askingEUR: asking, counterEUR: counter,
      message: `${sellerClub.nom} refuse ${formatEUR(offerEUR)} mais contre-propose : ${formatEUR(counter)}. Accepte leur contre-proposition ou fais une dernière offre.` };
  }
  return { outcome: "refuse", askingEUR: asking,
    message: `${sellerClub.nom} refuse ton offre. Ils demandent ${formatEUR(asking)} pour ${player.name}.` };
}

// Analyse du staff technique : où sont les trous de l'effectif ?
// Couverture par poste (principal = 1, sous-poste = 0,5), âge moyen
// par ligne, doublures manquantes. Retourne les besoins prioritaires.
export function analyzeSquad(squad, positions) {
  const needs = [];
  if (!squad || !squad.length) {
    return [{ pos: 12, urgency: 3, reason: "Effectif vide : le staff te demande de construire une équipe, en commençant par un buteur." },
      { pos: 0, urgency: 3, reason: "Aucun gardien dans l'effectif." },
      { pos: 2, urgency: 2, reason: "Aucun défenseur central dans l'effectif." }];
  }
  const coverage = positions.map(() => 0);
  const mainCount = positions.map(() => 0);
  for (const p of squad) {
    if (coverage[p.pos] !== undefined) { coverage[p.pos] += 1; mainCount[p.pos] += 1; }
    for (const alt of p.alt || []) if (coverage[alt] !== undefined) coverage[alt] += 0.5;
  }
  positions.forEach((pos, i) => {
    if (mainCount[i] === 0) {
      needs.push({ pos: i, urgency: 3,
        reason: `Aucun ${pos.label.toLowerCase()} de métier dans l'effectif.` });
    } else if (coverage[i] < 1.5) {
      needs.push({ pos: i, urgency: 2,
        reason: `Pas de doublure crédible au poste ${pos.code} (${pos.label.toLowerCase()}).` });
    }
  });
  // Âge moyen par ligne : une ligne vieillissante doit être rajeunie.
  const lines = {};
  for (const p of squad) {
    const line = positions[p.pos] ? positions[p.pos].line : "?";
    if (!lines[line]) lines[line] = { ages: [], pos: p.pos };
    if (p.age) lines[line].ages.push(p.age);
  }
  for (const [line, data] of Object.entries(lines)) {
    if (data.ages.length >= 3) {
      const avg = data.ages.reduce((a, b) => a + b, 0) / data.ages.length;
      if (avg >= 30) {
        needs.push({ pos: data.pos, urgency: 1,
          reason: `La ligne « ${line} » vieillit (âge moyen ${avg.toFixed(0)} ans) : le staff conseille de la rajeunir.` });
      }
    }
  }
  if (squad.length < 18) {
    needs.push({ pos: 5, urgency: 1,
      reason: `Effectif court (${squad.length} joueurs) : le staff veut de la profondeur pour tenir la saison.` });
  }
  return needs.sort((a, b) => b.urgency - a.urgency).slice(0, 4);
}

// Priorité de la direction, liée aux missions en cours : si la mission
// buts est loin, la direction veut un attaquant ; cage inviolée, un
// défenseur ou un gardien. Retourne un index de poste ou null.
export function directionPriority(missionsEvaluation) {
  if (!missionsEvaluation || !missionsEvaluation.missions) return null;
  const byType = {};
  for (const m of missionsEvaluation.missions) byType[m.type] = m;
  const ratio = (m) => (m && m.target ? m.progress / m.target : 1);
  if (byType.goals && ratio(byType.goals) < 0.4) return 12;        // BU
  if (byType.cleanSheets && ratio(byType.cleanSheets) < 0.4) return 2; // DC
  if (byType.wins && ratio(byType.wins) < 0.4) return 6;           // MO
  return null;
}

// Cibles suggérées par le staff : « abordables avec ton budget »
// veut dire prix DEMANDÉ dans le budget, pas seulement la valeur
// (avant, des cibles demandées à 183 et 211 M€ étaient suggérées
// pour un budget de 155 M€). Liste dédupliquée et stable : tri par
// prix demandé décroissant, puis nom, donc identique à chaque rendu.
export function affordableStaffTargets(entries, { budgetEUR, myClubId,
  inSquadKeys = new Set(), unavailableKeys = [], limit = 3 } = {}) {
  const seen = new Set();
  return (entries || [])
    .filter((e) => e.club.id !== myClubId && !inSquadKeys.has(e.player.key) &&
      !unavailableKeys.includes(e.player.key) && !seen.has(e.player.key) &&
      seen.add(e.player.key))
    .map((e) => ({ e, asking: askingPriceEUR(e.player, e.club, e.league) }))
    .filter((x) => x.asking <= budgetEUR)
    .sort((a, b) => b.asking - a.asking ||
      String(a.e.player.name).localeCompare(String(b.e.player.name)))
    .slice(0, limit)
    .map((x) => x.e);
}

// Offres reçues de clubs IA pour tes joueurs, pendant une fenêtre.
// 1 à 3 offres, clubs acheteurs avec un budget suffisant, prix autour
// de la valeur du joueur. Les joueurs mis sur la liste des transferts
// sont prioritaires. Déterministe par fenêtre (graine).
export function generateIncomingOffers({ squad, myClub, myLeague, allClubs,
  positions, seed, maxOffers = 3 }) {
  if (!squad || !squad.length) return [];
  const rng = seededRng(seed);
  const listed = squad.filter((p) => p.transferListed);
  const pool = [...listed, ...squad.filter((p) => !p.transferListed)];
  // Mélange déterministe, joueurs listés d'abord.
  for (let i = pool.length - 1; i > listed.length; i--) {
    const j = listed.length + Math.floor(rng() * (i - listed.length + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const offers = [];
  for (const player of pool) {
    if (offers.length >= maxOffers) break;
    const value = playerValueEUR(player, myClub, myLeague);
    // Recalibré le 2026-12-22 : un réserviste sans numéro ou au-delà
    // du n°29 ne part pas au prix d'un titulaire. Les offres IA
    // tournent sous la valeur, sauf joueur mis en vente (le marché
    // sait qu'on veut vendre, mais la concurrence joue un peu).
    const fringe = !player.shirt || player.shirt > 29;
    const factor = player.transferListed
      ? 0.8 + rng() * 0.3
      : fringe ? 0.55 + rng() * 0.3
      : 0.75 + rng() * 0.35;
    const fee = roundEUR(value * factor, 100000);
    // L'acheteur doit pouvoir payer sans y laisser tout son budget :
    // une offre ne dépasse pas le tiers du budget de l'acheteur
    // (avant, Kawasaki proposait 44,9 M€ pour un réserviste).
    const buyers = allClubs.filter(({ club, league }) =>
      club.id !== (myClub && myClub.id) && clubBudgetEUR(club, league) >= fee * 3);
    if (!buyers.length) continue;
    const buyer = buyers[Math.floor(rng() * buyers.length)];
    offers.push({
      id: `offre-${seed}-${player.key}`,
      playerKey: player.key,
      playerName: player.name,
      buyerClubId: buyer.club.id,
      buyerLeagueId: buyer.league.id,
      buyerClubName: buyer.club.nom,
      feeEUR: fee,
      status: "pending",
    });
  }
  return offers;
}

// Scénarios propriétaire / fans / rumeurs / agent. Générés par fenêtre
// (2 pendant une fenêtre, 1 parfois hors fenêtre), déterministes.
// Chaque choix a des conséquences : euros, humeur des fans, confiance de
// la direction, poste cible imposé par le propriétaire…
export function generateEvents({ seed, phase, squad, myClub, positions,
  staffNeeds = [], count = 2, budgetEUR = 20000000, scenarioId = "normal" }) {
  const rng = seededRng(seed);
  const star = (squad || []).find((p) => p.shirt && p.shirt <= 11) || (squad || [])[0];
  const needPos = staffNeeds.length ? staffNeeds[0].pos : 12;
  const needLabel = positions[needPos] ? positions[needPos].label.toLowerCase() : "attaquant";
  const templates = [
    {
      type: "proprietaire-cible",
      title: "👔 Le propriétaire a une exigence",
      text: `Le propriétaire veut un ${needLabel} de renom pour vendre des maillots. Il débloque une rallonge, mais il veut une recrue à ce poste avant la fin de la fenêtre.`,
      choices: [
        { id: "accepter", label: "Accepter la rallonge et la mission", effects: { eur: Math.round(budgetEUR * 0.12 / 100000) * 100000, confidence: 4, fans: 3, ownerTargetPos: needPos } },
        { id: "refuser", label: "Refuser : je recrute selon mon plan", effects: { confidence: -6, fans: 2 } },
      ],
    },
    {
      type: "proprietaire-vente-interdite",
      title: "👔 Le propriétaire protège son chouchou",
      text: star
        ? `« ${star.name} ne part pas. C'est le visage du club. » Le propriétaire t'interdit de le vendre cette fenêtre.`
        : "Le propriétaire t'interdit de vendre les cadres du vestiaire cette fenêtre.",
      choices: [
        { id: "accepter", label: "Compris, il reste", effects: { confidence: 5, fans: 5, protectPlayerKey: star ? star.key : null } },
        { id: "refuser", label: "Personne n'est intransférable", effects: { confidence: -8, fans: -4 } },
      ],
    },
    {
      type: "fans-recrue",
      title: "📣 Les fans réclament une recrue",
      text: `Les supporters chantent pour un ${needLabel} depuis des semaines. Une recrue à ce poste les rendrait fous de joie.`,
      choices: [
        { id: "promettre", label: "Promettre une recrue à ce poste", effects: { fans: 4, fanPromisePos: needPos } },
        { id: "calmer", label: "Calmer le jeu, le groupe suffit", effects: { fans: -5, confidence: 2 } },
      ],
    },
    {
      type: "rumeur-star",
      title: "📰 Rumeur de départ",
      text: star
        ? `La presse annonce qu'un grand club prépare une offre énorme pour ${star.name}. Les fans s'inquiètent, le vestiaire aussi.`
        : "La presse annonce qu'un grand club suit tes meilleurs joueurs.",
      choices: [
        { id: "dementir", label: "Démentir fermement en conférence", effects: { fans: 6, confidence: 3 } },
        { id: "silence", label: "Ne rien dire et écouter les offres", effects: { fans: -4, confidence: -2 } },
      ],
    },
    {
      type: "agent-augmentation",
      title: "🤝 L'agent frappe à la porte",
      text: star
        ? `L'agent de ${star.name} demande une prime de fidélité en euros, sinon son joueur écoutera les offres.`
        : "Un agent demande une prime de fidélité pour son joueur.",
      choices: [
        { id: "payer", label: `Payer la prime (${formatEUR(Math.round(budgetEUR * 0.04 / 100000) * 100000)})`, effects: { eur: -Math.round(budgetEUR * 0.04 / 100000) * 100000, fans: 3, confidence: 2 } },
        { id: "refuser", label: "Refuser, le contrat est le contrat", effects: { fans: -3, confidence: -3 } },
      ],
    },
    {
      type: "budget-surprise",
      title: "💰 Bonne surprise du propriétaire",
      text: "Les ventes de maillots explosent. Le propriétaire débloque une rallonge mercato immédiate.",
      choices: [
        { id: "merci", label: "Merci patron !", effects: { eur: Math.round(budgetEUR * 0.08 / 100000) * 100000, confidence: 3 } },
        { id: "epargner", label: "Garder la rallonge pour la prochaine fenêtre", effects: { eur: Math.round(budgetEUR * 0.08 / 100000) * 100000, confidence: 5, fans: -2 } },
      ],
    },
  ];
  if (scenarioId === "mort" || scenarioId === "perilleux") {
    templates.unshift({
      type: scenarioId === "mort" ? "creanciers-vente-forcee" : "crise-tresorerie",
      title: scenarioId === "mort" ? "🏦 Les créanciers frappent à la porte" : "⚠️ Crise de trésorerie",
      text: scenarioId === "mort"
        ? `Le club va déposer le bilan si rien ne rentre. La direction exige la mise en vente immédiate d'un cadre${star ? `, ${star.name} en premier` : ""}, ou un plan de sauvetage crédible.`
        : "Le club est dans la merde : les salaires pèsent, la direction veut alléger la masse salariale et vendre un cadre si une offre arrive.",
      choices: [
        { id: "vendre", label: star ? `Mettre ${star.name} sur la liste des transferts` : "Mettre un cadre en vente",
          effects: { confidence: 6, fans: -8, forceSalePlayerKey: star ? star.key : null } },
        { id: "resister", label: "Résister : je sauve le club sportivement",
          effects: { confidence: scenarioId === "mort" ? -12 : -6, fans: 6 } },
      ],
    });
  }
  if (scenarioId === "argent") {
    templates.unshift({
      type: "proprietaires-absurde",
      title: "💰 Les propriétaires ont un rêve fou",
      text: "Les nouveaux propriétaires veulent une star mondiale et des trophées tout de suite. Ils débloquent une rallonge énorme, mais leur patience est courte : quelques mauvais résultats et ton poste saute.",
      choices: [
        { id: "assumer", label: "Assumer le rêve et prendre la rallonge",
          effects: { eur: Math.round(budgetEUR * 0.15 / 100000) * 100000, confidence: 3, fans: 5 } },
        { id: "realiste", label: "Leur expliquer le football réel",
          effects: { confidence: -8, fans: 3 } },
      ],
    });
  }
  if (scenarioId === "defi") {
    templates.unshift({
      type: "defi-trophee",
      title: "🏆 Le club rêve d'un trophée",
      text: "Le propriétaire le répète partout : cette saison doit ramener un trophée. Il débloque une rallonge, mais la pression sera totale si le rêve s'éteint.",
      choices: [
        { id: "assumer", label: "Assumer le défi et prendre la rallonge",
          effects: { eur: Math.round(budgetEUR * 0.1 / 100000) * 100000, confidence: 4, fans: 6 } },
        { id: "calmer", label: "Calmer les attentes publiquement",
          effects: { confidence: -5, fans: -4 } },
      ],
    });
  }
  const picked = [];
  const used = new Set();
  // L'événement du scénario de départ tombe toujours en premier :
  // créanciers (mort/périlleux) ou pression du trophée (défi).
  const scenarioTpl = templates.find((t) =>
    ["creanciers-vente-forcee", "crise-tresorerie", "defi-trophee", "proprietaires-absurde"].includes(t.type));
  while (picked.length < Math.min(count, templates.length)) {
    const tpl = picked.length === 0 && scenarioTpl
      ? scenarioTpl
      : templates[Math.floor(rng() * templates.length)];
    if (used.has(tpl.type)) continue;
    used.add(tpl.type);
    picked.push({
      id: `event-${seed}-${tpl.type}`,
      type: tpl.type,
      title: tpl.title,
      text: tpl.text,
      choices: tpl.choices,
      phase,
      status: "pending",
    });
  }
  return picked;
}

// Applique les effets d'un choix d'événement sur l'état mercato.
// Retourne un résumé texte des conséquences.
export function applyEventChoice(mercato, event, choiceId, career = null) {
  const choice = (event.choices || []).find((c) => c.id === choiceId);
  if (!choice) return "";
  const fx = choice.effects || {};
  const parts = [];
  if (fx.eur) {
    mercato.budgetEUR = Math.max(0, (mercato.budgetEUR || 0) + fx.eur);
    parts.push(`${fx.eur > 0 ? "+" : ""}${formatEUR(fx.eur)}`);
  }
  if (fx.fans) {
    mercato.fans = Math.max(0, Math.min(100, (mercato.fans ?? 55) + fx.fans));
    parts.push(`fans ${fx.fans > 0 ? "+" : ""}${fx.fans}`);
  }
  if (fx.confidence) {
    mercato.confidenceDelta = (mercato.confidenceDelta || 0) + fx.confidence;
    parts.push(`confiance ${fx.confidence > 0 ? "+" : ""}${fx.confidence}`);
  }
  if (fx.ownerTargetPos !== undefined && fx.ownerTargetPos !== null) {
    mercato.ownerTargetPos = fx.ownerTargetPos;
    parts.push("mission propriétaire acceptée");
  }
  if (fx.fanPromisePos !== undefined && fx.fanPromisePos !== null) {
    mercato.fanPromisePos = fx.fanPromisePos;
    parts.push("promesse aux fans");
  }
  if (fx.forceSalePlayerKey && career && Array.isArray(career.squad)) {
    const p = career.squad.find((x) => x.key === fx.forceSalePlayerKey);
    if (p) { p.transferListed = true; parts.push(`${p.name} mis en vente`); }
  }
  if (fx.protectPlayerKey) {
    mercato.protectedPlayerKey = fx.protectPlayerKey;
    parts.push("joueur protégé par le propriétaire");
  }
  event.status = "resolved";
  event.choiceId = choiceId;
  return parts.join(" · ");
}

// État mercato par défaut d'une carrière (migration douce : les
// carrières d'avant l'étape 7 reçoivent cet état, budget attribué par
// app.js selon le club).
export function defaultMercato() {
  return {
    budgetEUR: null,        // null = pas encore attribué (selon le club)
    fans: 55,               // humeur des fans, 0-100
    confidenceDelta: 0,     // bonus/malus de confiance (événements)
    seasonStartPlayed: 0,   // matchs joués au début de la saison mercato
    squadInitialized: false,
    targets: [],            // cibles préparées (snapshots joueurs)
    transfers: [],          // historique des transferts
    offers: [],             // offres reçues de clubs IA
    events: [],             // scénarios propriétaire/fans
    negotiations: {},       // playerKey -> { attempts, blockedWindow }
    generatedWindows: [],   // fenêtres pour lesquelles offres/événements générés
    unavailableKeys: [],    // joueurs vendus cette saison (pas de rachat immédiat)
    ownerTargetPos: null,
    fanPromisePos: null,
    protectedPlayerKey: null,
    // Étape 10 : GP de collection (joueurs de base du parcours de la
    // mort) et billetterie cumulée. Les GP restent la monnaie de la
    // collection eFootball ; les transferts du club sont en euros.
    gpBalance: 150000,
    gateTotalEUR: 0,
  };
}
