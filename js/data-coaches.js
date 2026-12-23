
import { STYLE_TERRAIN_IDS, STYLE_HORS_IDS } from "./defaults.js";// iFutiball — entraîneurs disponibles dans eFootball (étape 3).
//
// RÈGLE DE DAWELLS : uniquement les entraîneurs réellement présents dans
// le jeu (cartes manager / entraîneurs sous licence), pas les faux noms
// indisponibles. Être une légende joueur ne donne pas automatiquement une
// carte entraîneur : Carlo Ancelotti (faux nom « Dino Millesi » dans le
// jeu), Diego Simeone, Zinédine Zidane et Alex Ferguson ne sont donc PAS
// dans cette base, faute de carte manager sous licence vérifiée.
//
// Le jeu compte 1 400+ entrées manager (doublons, faux noms, entraîneurs
// par défaut de clubs/sélections). Cette base garde les entraîneurs nommés
// et vérifiables dans les bases publiques (eFootBase, efdb, eFHUB,
// PesLig, PESMaster, tier lists communautaires, vérifiées le 2026-12-21).
//
// STYLES : terminologie eFootball exacte, styles au plus haut niveau de
// proficiency sur la carte spéciale du jeu.
// FORMATION : dans Dream Team, la carte manager n'impose pas de formation.
// La formation ci-dessous est la formation SIGNATURE de l'entraîneur,
// choisie par iFutiball et verrouillée quand on le choisit (demande de
// Dawells : ex. Guardiola 4-3-3 possession). Dawells, qui connaît le jeu,
// peut corriger chaque ligne : c'est un seul fichier, une ligne par coach.
//
// PARCOURS (vrai parcours de l'entraîneur, un coach peut en avoir 2) :
//   legende = ancienne légende joueur devenue entraîneur
//   pro     = ancien joueur pro devenu entraîneur
//   staff   = ancien du staff technique (pas de grande carrière joueur)
//   genie   = génie absolu : légende joueur ET légende entraîneur

export const PATHS = [
  { id: "legende", nom: "Ancienne légende", icon: "👑",
    desc: "Tu étais une légende sur le terrain. La direction attend que ton aura porte l'équipe." },
  { id: "pro", nom: "Ancien joueur pro", icon: "⚽",
    desc: "Tu connais le vestiaire de l'intérieur. La direction te juge sur tes résultats." },
  { id: "staff", nom: "Ancien du staff technique", icon: "📋",
    desc: "Tu viens du banc et de l'analyse, pas des projecteurs. La direction est patiente… au début." },
  { id: "genie", nom: "Génie absolu", icon: "🧠",
    desc: "Légende joueur, légende entraîneur. La direction exige l'excellence, tout de suite." },
];

export const PLAYSTYLES = {
  possession: "Possession",
  contreRapide: "Contre rapide",
  contreLong: "Contre long",
  ailes: "Jeu sur les ailes",
  longBallon: "Long ballon",
  surcharge: "Surcharge",
};

// [id, nom, nationalité, club/statut dans le jeu, parcours, formation signature,
//  styles eFootball, parcours réel résumé, couleur avatar]
const RAW = [
  // ---- Génies absolus (légende joueur + légende entraîneur) ----
  ["guardiola", "Pep Guardiola", "Espagne", "Manchester B / cartes Manager Pack", ["genie", "legende"], "4-3-3", ["possession", "ailes"], "Capitaine du Barça de Cruyff, puis entraîneur le plus titré de sa génération (Barça, Bayern, City).", "#6cabdd"],
  ["xabi-alonso", "Xabi Alonso", "Espagne", "Cartes Manager Pack", ["genie", "legende"], "3-4-2-1", ["contreRapide", "ailes"], "Milieu légendaire (Liverpool, Real, Bayern, Espagne championne du monde), entraîneur du Leverkusen invaincu champion.", "#e1062c"],
  ["cruyff", "Johan Cruyff", "Pays-Bas", "Cartes Manager Pack 91-92 / 93-94", ["genie", "legende"], "3-4-3", ["possession", "ailes"], "Le joueur qui a inventé le football moderne, puis l'entraîneur du Dream Team du Barça.", "#ff6a00"],
  ["beckenbauer", "Franz Beckenbauer", "Allemagne", "Cartes Manager Pack 1990", ["genie", "legende"], "3-5-2", ["contreLong", "longBallon"], "Le Kaiser : champion du monde joueur (1974) et entraîneur (1990).", "#111827"],
  ["deschamps", "Didier Deschamps", "France", "Sélection de France", ["genie", "legende"], "4-2-3-1", ["possession", "contreLong"], "Capitaine champion du monde 1998, sélectionneur champion du monde 2018.", "#0066ff"],
  ["rijkaard", "Frank Rijkaard", "Pays-Bas", "Cartes Manager Pack 05-06", ["genie", "legende"], "4-3-3", ["contreRapide", "ailes"], "Milieu immense de l'Ajax et de Milan, entraîneur du Barça champion d'Europe 2006.", "#ff6a00"],

  // ---- Anciennes légendes ----
  ["zico", "Zico", "Brésil", "Carte Manager Pack 2006", ["legende"], "4-2-3-1", ["possession"], "Le Pelé blanc, légende de Flamengo et du Brésil, devenu entraîneur voyageur.", "#ffb300"],
  ["xavi", "Xavi Hernández", "Espagne", "FC Barcelona (carte club)", ["legende"], "4-3-3", ["possession"], "Le métronome du Barça et de l'Espagne, entraîneur du Barça champion 2023.", "#a50044"],
  ["fabregas", "Cesc Fàbregas", "Espagne", "Carte campagne 25-26", ["legende", "pro"], "4-2-3-1", ["possession"], "Champion du monde et d'Europe, entraîneur de Côme qu'il a fait monter.", "#0066ff"],
  ["gerrard", "Steven Gerrard", "Angleterre", "Carte Manager Pack 20-21", ["legende"], "4-3-3", ["possession", "longBallon"], "Capitaine légendaire de Liverpool, entraîneur champion avec les Rangers.", "#c8102e"],
  ["lampard", "Frank Lampard", "Angleterre", "Coventry B / carte Manager Pack", ["legende"], "4-2-3-1", ["longBallon", "surcharge"], "Meilleur buteur de l'histoire de Chelsea, entraîneur de Chelsea et Coventry.", "#034694"],
  ["vieira", "Patrick Vieira", "France", "Carte Manager Pack 19-20", ["legende"], "4-3-3", ["ailes", "longBallon"], "Champion du monde 1998, capitaine des Invincibles d'Arsenal.", "#ef0107"],
  ["gattuso", "Gennaro Gattuso", "Italie", "Carte campagne 2025", ["legende"], "4-3-3", ["ailes"], "Le pitbull de Milan, champion du monde 2006, entraîneur de caractère.", "#fb090b"],
  ["kluivert", "Patrick Kluivert", "Pays-Bas", "Carte Manager Pack 2025", ["legende"], "4-3-3", ["possession"], "Buteur de la finale de Ligue des champions 1995 à 18 ans, légende des Pays-Bas.", "#ff6a00"],
  ["koeman", "Ronald Koeman", "Pays-Bas", "Sélection des Pays-Bas / cartes Manager Pack", ["legende", "pro"], "4-3-3", ["possession", "contreLong", "ailes"], "Défenseur buteur légendaire du Barça, sélectionneur des Pays-Bas.", "#ff6a00"],
  ["cannavaro", "Fabio Cannavaro", "Italie", "Carte manager recensée", ["legende"], "4-4-2", ["possession"], "Ballon d'Or 2006, capitaine de l'Italie championne du monde.", "#0066ff"],
  ["stojkovic", "Dragan Stojković", "Serbie", "Carte Manager Pack 2021", ["legende"], "4-2-3-1", ["contreRapide", "ailes"], "Génie de l'Étoile Rouge et de Marseille, sélectionneur de la Serbie.", "#e1062c"],
  ["kompany", "Vincent Kompany", "Belgique", "FC Bayern München (carte club)", ["legende", "pro"], "4-2-3-1", ["possession"], "Capitaine légendaire de Manchester City, entraîneur du Bayern.", "#dc052d"],
  ["chivu", "Cristian Chivu", "Roumanie", "Internazionale Milano", ["legende", "pro"], "3-5-2", ["ailes", "longBallon", "contreRapide"], "Capitaine du triplé de l'Inter 2010, devenu entraîneur de l'Inter.", "#0066ff"],
  ["mancini", "Roberto Mancini", "Italie", "Carte manager recensée", ["legende", "pro"], "4-3-3", ["possession"], "Légende de la Sampdoria, entraîneur champion d'Europe 2021 avec l'Italie.", "#0066ff"],
  ["carrick", "Michael Carrick", "Angleterre", "Carte manager recensée", ["legende", "pro"], "4-2-3-1", ["contreLong"], "Milieu élégant de Manchester United, entraîneur de Middlesbrough.", "#da291c"],

  // ---- Anciens joueurs pros ----
  ["klopp", "Jürgen Klopp", "Allemagne", "Liverpool R 18-19 / cartes Manager Pack", ["pro"], "4-3-3", ["contreRapide", "possession"], "Défenseur pro à Mayence, entraîneur légendaire de Dortmund et Liverpool.", "#c8102e"],
  ["wenger", "Arsène Wenger", "France", "Arsenal FC 02-03", ["pro", "staff"], "4-3-1-2", ["possession", "contreRapide"], "Petite carrière pro à Strasbourg, puis 22 ans à Arsenal et les Invincibles.", "#ef0107"],
  ["capello", "Fabio Capello", "Italie", "Carte Manager Pack 91-92", ["pro"], "4-4-2", ["contreLong", "longBallon"], "Milieu pro de la Juve et Milan, entraîneur du Milan invincible et du Real.", "#fb090b"],
  ["conte", "Antonio Conte", "Italie", "Chelsea B 16-17", ["pro"], "3-5-2", ["contreRapide", "ailes"], "Capitaine de la Juventus, entraîneur champion en Italie et en Angleterre.", "#034694"],
  ["arteta", "Mikel Arteta", "Espagne", "Arsenal FC", ["pro"], "4-3-3", ["contreLong", "surcharge", "possession"], "Milieu pro d'Everton et Arsenal, entraîneur d'Arsenal.", "#ef0107"],
  ["flick", "Hansi Flick", "Allemagne", "FC Barcelona", ["pro"], "4-3-3", ["possession", "contreRapide"], "Milieu pro du Bayern, entraîneur du sextuplé du Bayern puis du Barça.", "#a50044"],
  ["allegri", "Massimiliano Allegri", "Italie", "AC Milan (carte club)", ["pro"], "3-5-2", ["contreLong", "longBallon"], "Milieu pro de Serie A, entraîneur multi-champion avec la Juventus.", "#fb090b"],
  ["inzaghi", "Simone Inzaghi", "Italie", "Internazionale Milano (cartes club)", ["pro"], "3-5-2", ["contreLong", "contreRapide"], "Buteur pro de la Lazio, entraîneur de la Lazio et de l'Inter finaliste européenne.", "#0066ff"],
  ["spalletti", "Luciano Spalletti", "Italie", "Sélection d'Italie", ["pro"], "4-3-3", ["contreLong"], "Milieu pro modeste, entraîneur du Napoli champion 2023.", "#12a0d7"],
  ["gasperini", "Gian Piero Gasperini", "Italie", "Carte Manager Pack 24-25", ["pro"], "3-4-2-1", ["contreRapide", "contreLong"], "Milieu pro de la Juventus, architecte de l'Atalanta européenne.", "#1e71b8"],
  ["kovac", "Niko Kovač", "Croatie", "Borussia Dortmund", ["pro"], "3-4-2-1", ["possession", "ailes", "contreLong"], "Milieu pro du Bayern et de la Croatie, entraîneur de Dortmund.", "#fde100"],
  ["amorim", "Ruben Amorim", "Portugal", "Carte campagne / Manchester United", ["pro"], "3-4-2-1", ["ailes", "contreRapide"], "Milieu pro de Benfica, entraîneur du Sporting champion puis de Manchester United.", "#008057"],
  ["montella", "Vincenzo Montella", "Italie", "Sélection de Turquie", ["pro"], "4-2-3-1", ["contreRapide", "ailes"], "Buteur pro de la Roma, sélectionneur de la Turquie.", "#e30a17"],
  ["rudi-garcia", "Rudi Garcia", "France", "Sélection de Belgique", ["pro"], "4-3-3", ["contreRapide"], "Milieu pro de Lille, entraîneur champion de France avec Lille.", "#e1062c"],
  ["solbakken", "Ståle Solbakken", "Norvège", "Sélection de Norvège", ["pro"], "4-4-2", ["ailes"], "Milieu pro norvégien, entraîneur de Copenhague et de la Norvège.", "#ba0c2f"],
  ["okan-buruk", "Okan Buruk", "Turquie", "Carte Manager Pack 24-25", ["pro"], "4-2-3-1", ["ailes"], "Milieu pro de Galatasaray et de l'Inter, entraîneur champion avec Galatasaray.", "#fdb912"],
  ["de-la-fuente", "Luis de la Fuente", "Espagne", "Carte Manager Pack 2024", ["pro"], "4-3-3", ["possession", "ailes"], "Défenseur pro de Bilbao, sélectionneur de l'Espagne championne d'Europe 2024.", "#c60b1e"],
  ["scaloni", "Lionel Scaloni", "Argentine", "Sélection d'Argentine", ["pro"], "4-3-3", ["possession", "contreRapide"], "Défenseur pro du Deportivo, sélectionneur de l'Argentine championne du monde 2022.", "#75aadb"],
  ["southgate", "Gareth Southgate", "Angleterre", "Sélection d'Angleterre", ["pro"], "3-4-2-1", ["contreLong", "contreRapide"], "Défenseur pro d'Aston Villa, sélectionneur finaliste de l'Euro avec l'Angleterre.", "#ffffff"],
  ["ten-hag", "Erik ten Hag", "Pays-Bas", "Manchester United (carte club)", ["pro"], "4-2-3-1", ["contreLong"], "Défenseur pro néerlandais, entraîneur de l'Ajax demi-finaliste européenne.", "#da291c"],
  ["pioli", "Stefano Pioli", "Italie", "AC Milan (carte club)", ["pro"], "4-2-3-1", ["contreRapide"], "Défenseur pro de la Juventus, entraîneur du Milan champion 2022.", "#fb090b"],
  ["fonseca", "Paulo Fonseca", "Portugal", "AC Milan (carte club)", ["pro", "staff"], "4-2-3-1", ["contreRapide"], "Défenseur pro modeste au Portugal, entraîneur de Lille et Milan.", "#fb090b"],
  ["pochettino", "Mauricio Pochettino", "Argentine", "Carte manager recensée", ["pro"], "4-2-3-1", ["contreRapide"], "Défenseur pro de l'Espanyol et du PSG, entraîneur de Tottenham finaliste européenne.", "#132257"],
  ["postecoglou", "Ange Postecoglou", "Australie", "Carte manager recensée", ["pro"], "4-3-3", ["contreRapide"], "Défenseur pro australien, entraîneur du Celtic et de Tottenham.", "#132257"],
  ["italiano", "Vincenzo Italiano", "Italie", "Carte manager recensée", ["pro"], "4-2-3-1", ["contreLong"], "Milieu pro italien, entraîneur de la Fiorentina et de Bologne.", "#1a2f5a"],
  ["dalic", "Zlatko Dalić", "Croatie", "Carte manager recensée", ["pro"], "4-3-3", ["contreLong"], "Milieu pro croate, sélectionneur de la Croatie finaliste du Mondial 2018.", "#e1062c"],
  ["jorge-jesus", "Jorge Jesus", "Portugal", "Carte manager recensée", ["pro"], "4-4-2", ["possession"], "Milieu pro portugais, entraîneur de Benfica et Flamengo champion d'Amérique.", "#e30613"],
  ["conceicao", "Sérgio Conceição", "Portugal", "Carte manager recensée", ["pro"], "4-4-2", ["contreRapide"], "Ailier pro de Porto et de la Lazio, entraîneur champion avec Porto.", "#00428c"],
  ["regragui", "Walid Regragui", "Maroc", "Carte manager recensée", ["pro"], "4-3-3", ["ailes"], "Défenseur pro du Racing et d'Ajaccio, sélectionneur du Maroc demi-finaliste du Mondial 2022.", "#c1272d"],
  ["sahin", "Nuri Şahin", "Turquie", "Carte manager recensée", ["pro"], "4-2-3-1", ["longBallon"], "Milieu pro de Dortmund et du Real, devenu entraîneur de Dortmund.", "#fde100"],
  ["belmadi", "Djamel Belmadi", "Algérie", "Carte manager recensée", ["pro"], "4-3-3", ["possession"], "Milieu pro de Marseille et City, sélectionneur de l'Algérie championne d'Afrique 2019.", "#006233"],
  ["chelle", "Éric Chelle", "Mali", "Carte manager recensée", ["pro"], "4-3-3", ["possession"], "Défenseur pro de Valenciennes et Lens, sélectionneur du Mali puis du Nigeria.", "#14b53a"],
  ["milito", "Gabriel Milito", "Argentine", "Carte manager recensée", ["pro"], "4-3-3", ["possession"], "Défenseur pro du Barça et de l'Argentine, entraîneur en Amérique du Sud.", "#75aadb"],
  ["zanetti", "Paolo Zanetti", "Italie", "Udinese (entraîneur par défaut)", ["pro"], "3-3-2-2", ["ailes"], "Milieu pro italien, entraîneur de l'Udinese. Formation du jeu vérifiée.", "#111827"],
  ["vanoli", "Paolo Vanoli", "Italie", "Fiorentina (entraîneur par défaut)", ["pro"], "4-3-2-1", ["contreLong"], "Défenseur pro italien, entraîneur de la Fiorentina. Formation du jeu vérifiée.", "#582c83"],
  ["petit", "Petit", "Portugal", "CD Santa Clara", ["pro"], "4-3-3", ["contreLong"], "Milieu pro de Boavista et Benfica, entraîneur de Santa Clara.", "#e30613"],

  // ---- Anciens du staff technique ----
  ["mourinho", "José Mourinho", "Portugal", "Madrid Chamartin B 11-12 / cartes Manager", ["staff"], "4-2-3-1", ["contreLong", "contreRapide"], "Jamais joueur pro de haut niveau : traducteur et adjoint devenu le Special One, champion d'Europe avec Porto et l'Inter.", "#111827"],
  ["tuchel", "Thomas Tuchel", "Allemagne", "Sélection d'Angleterre / Bayern (carte club)", ["staff"], "3-4-2-1", ["possession", "contreRapide"], "Carrière joueur amateur stoppée par blessure, devenu entraîneur champion d'Europe avec Chelsea.", "#ffffff"],
  ["nagelsmann", "Julian Nagelsmann", "Allemagne", "Sélection d'Allemagne", ["staff"], "3-4-2-1", ["contreLong", "longBallon"], "Jamais pro : entraîneur à 28 ans en Bundesliga, sélectionneur de l'Allemagne.", "#111827"],
  ["sarri", "Maurizio Sarri", "Italie", "Carte manager recensée", ["staff"], "4-3-3", ["surcharge"], "Ancien banquier, entraîneur amateur devenu champion d'Italie avec la Juventus.", "#12a0d7"],
  ["rodgers", "Brendan Rodgers", "Irlande du Nord", "Carte manager recensée", ["staff"], "4-3-3", ["possession"], "Carrière joueur brisée par blessure, entraîneur de Liverpool et du Celtic.", "#169b62"],
  ["farioli", "Francesco Farioli", "Italie", "Carte manager recensée", ["staff"], "4-3-3", ["possession"], "Jamais joueur pro : passé par l'analyse et le staff de De Zerbi, entraîneur de l'Ajax.", "#d2122e"],
  ["marco-silva", "Marco Silva", "Portugal", "Carte manager recensée", ["staff", "pro"], "4-2-3-1", ["ailes"], "Défenseur pro modeste au Portugal, entraîneur de Fulham en Premier League.", "#111827"],
];

export const COACHES = RAW.map(([id, nom, nationalite, statut, parcours, formation, styles, resume, couleur]) => ({
  id, nom, nationalite, statut, parcours, formation, styles, resume, couleur,
}));

export function findPath(pathId) {
  return PATHS.find((p) => p.id === pathId) || null;
}

export function findCoach(coachId) {
  return COACHES.find((c) => c.id === coachId) || null;
}

export function coachesByPath(pathId) {
  return COACHES.filter((c) => c.parcours.includes(pathId));
}

const normalize = (s) =>
  String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export function searchCoaches(query, limit = 30, coaches = COACHES) {
  const q = normalize(query).trim();
  if (!q) return coaches.slice(0, limit);
  return coaches.filter((c) =>
    normalize(`${c.nom} ${c.nationalite} ${c.statut} ${c.resume || ""}`).includes(q)
  ).slice(0, limit);
}

export function playstyleLabel(styleId) {
  return PLAYSTYLES[styleId] || styleId;
}

// ---------------------------------------------------------------------
// Identité manager incarné (Dawells, 2026-12-22)
//
// À la création, on ne tape plus un nom : on choisit un manager réel
// de cette base, comme dans eFootball. Sa formation, ses styles du
// jeu, sa philosophie, son profil de joueur préféré et son style hors
// terrain sont remplis automatiquement. Le joueur ajoute ensuite sa
// sous-tactique / sous-philosophie personnelle (vestiaire.js), choisit
// son parcours librement et peut changer le club pré-rempli.
// ---------------------------------------------------------------------

// Club actuel indiqué par la base iFutiball, uniquement quand le
// statut/résumé du manager le désigne clairement ET que le club existe
// dans les ligues du jeu. Les sélectionneurs, légendes historiques et
// managers sans club jouable dans la base ne sont pas rattachés à un
// club inventé : l'écran de création laisse alors le club libre.
// Valeur : [leagueId, nom réel du club dans data-leagues.js].
export const COACH_CURRENT_CLUBS = {
  "guardiola": ["english", "Manchester City"],
  "fabregas": ["italian", "Como 1907"],
  "lampard": ["english", "Coventry City"],
  "kompany": ["german", "FC Bayern München"],
  "chivu": ["italian", "Inter Milan"],
  "carrick": ["english2", "Middlesbrough FC"],
  "arteta": ["english", "Arsenal"],
  "flick": ["spanish", "FC Barcelone"],
  "allegri": ["italian", "AC Milan"],
  "kovac": ["german", "Borussia Dortmund"],
  "amorim": ["english", "Manchester United"],
  "okan-buruk": ["turkey", "Galatasaray"],
  "italiano": ["italian", "Bologna FC"],
  "zanetti": ["italian", "Udinese"],
  "vanoli": ["italian", "Fiorentina"],
  "petit": ["portugal", "CD Santa Clara"],
  "marco-silva": ["english", "Fulham"],
};

export function coachCurrentClub(coach, leagues) {
  if (!coach || !Array.isArray(leagues)) return null;
  if (coach.custom && coach.currentClubLeagueId && coach.currentClubId) {
    const league = leagues.find((l) => l.id === coach.currentClubLeagueId);
    const club = league && league.clubs.find((c) => c.id === coach.currentClubId);
    return club ? { league, club } : null;
  }
  const wanted = COACH_CURRENT_CLUBS[coach.id];
  if (!wanted) return null;
  const league = leagues.find((l) => l.id === wanted[0]);
  if (!league) return null;
  const club = league.clubs.find((c) => c.nomReel === wanted[1] || c.nom === wanted[1]);
  return club ? { league, club } : null;
}

// Réputation du manager (0-100), utilisée pour l'affichage et la
// négociation de contrat. Elle ne donne aucun bonus sportif ni de
// récompense : neutralité du jeu conservée.
const COACH_REPUTATION = {
  guardiola: 98, cruyff: 97, beckenbauer: 96, klopp: 96, mourinho: 95,
  wenger: 94, "xabi-alonso": 93, capello: 92, deschamps: 92,
  conte: 91, tuchel: 91, flick: 91, rijkaard: 90, scaloni: 90,
  arteta: 89, allegri: 89, inzaghi: 88, nagelsmann: 88,
  gasperini: 87, xavi: 87, "de-la-fuente": 87, spalletti: 86,
  amorim: 86, kompany: 86, mancini: 85, koeman: 85, southgate: 84,
  "ten-hag": 84, pochettino: 84, "jorge-jesus": 84, sarri: 84,
  fabregas: 82, gerrard: 82, chivu: 82, regragui: 82,
  conceicao: 82, rodgers: 82, lampard: 80, vieira: 80,
  gattuso: 80, pioli: 80, fonseca: 80, "marco-silva": 80,
  postecoglou: 80, dalic: 80, farioli: 79, italiano: 79,
  "okan-buruk": 79, carrick: 78, kluivert: 78, stojkovic: 78,
  montella: 78, "rudi-garcia": 78, belmadi: 77, sahin: 76,
  solbakken: 76, chelle: 76, milito: 76, cannavaro: 75,
  zico: 75, zanetti: 74, vanoli: 74, petit: 73,
};

export function coachReputation(coach) {
  if (!coach) return 70;
  if (coach.custom && Number.isFinite(Number(coach.reputation))) {
    return Math.max(40, Math.min(100, Math.round(Number(coach.reputation))));
  }
  if (Number.isFinite(COACH_REPUTATION[coach.id])) return COACH_REPUTATION[coach.id];
  const base = coach.parcours.includes("genie") ? 92
    : coach.parcours.includes("legende") ? 84
    : coach.parcours.includes("staff") ? 80 : 78;
  return Math.min(96, base + Math.max(0, (coach.styles || []).length - 1));
}

export function reputationLabel(reputation) {
  const rep = Number(reputation) || 0;
  if (rep >= 94) return "Légende vivante";
  if (rep >= 89) return "Élite mondiale";
  if (rep >= 84) return "Très réputé";
  if (rep >= 78) return "Réputé";
  return "En construction";
}

const PHILOSOPHY_BY_STYLE = {
  possession: "Contrôler le ballon, le tempo et le territoire",
  contreRapide: "Récupérer et attaquer vite, en transitions verticales",
  contreLong: "Bloc compact, première passe longue et jeu direct",
  ailes: "Étirer le terrain et attaquer par les couloirs",
  longBallon: "Jeu long, duels et présence dans la surface",
  surcharge: "Surnombre dans les zones clés et rotations constantes",
};

export function coachPhilosophy(coach) {
  if (!coach) return "";
  if (coach.custom && typeof coach.philosophy === "string" && coach.philosophy.trim()) {
    return coach.philosophy.trim();
  }
  const parts = (coach.styles || [])
    .map((style) => PHILOSOPHY_BY_STYLE[style])
    .filter(Boolean);
  return parts.length ? [...new Set(parts)].join(" ; ") : "Identité de jeu propre au manager";
}

// Profil de joueur préféré + style hors terrain remplis
// automatiquement selon le manager. Les identifiants sont ceux des
// 26 styles terrain / 16 styles hors terrain de vestiaire.js.
const COACH_BASE_STYLES = {
  guardiola: ["meneur-recule", "stratege"],
  "xabi-alonso": ["defenseur-relanceur", "stratege"],
  cruyff: ["milieu-createur", "romantique-beau-jeu"],
  beckenbauer: ["defenseur-relanceur", "leader-silencieux"],
  deschamps: ["recuperateur", "pragmatique"],
  rijkaard: ["box-to-box", "leader-silencieux"],
  zico: ["milieu-offensif-libre", "romantique-beau-jeu"],
  xavi: ["meneur-recule", "travailleur"],
  fabregas: ["milieu-createur", "innovateur"],
  gerrard: ["box-to-box", "motivateur"],
  lampard: ["milieu-offensif-libre", "exigeant"],
  vieira: ["recuperateur", "disciplinaire"],
  gattuso: ["recuperateur", "motivateur"],
  kluivert: ["pivot", "protecteur-jeunes"],
  koeman: ["defenseur-relanceur", "franc"],
  cannavaro: ["stoppeur", "disciplinaire"],
  stojkovic: ["milieu-offensif-libre", "romantique-beau-jeu"],
  kompany: ["defenseur-relanceur", "leader-silencieux"],
  chivu: ["defenseur-relanceur", "travailleur"],
  mancini: ["ailier-rapide", "exigeant"],
  carrick: ["meneur-recule", "leader-silencieux"],
  klopp: ["box-to-box", "motivateur"],
  wenger: ["milieu-createur", "romantique-beau-jeu"],
  capello: ["stoppeur", "disciplinaire"],
  conte: ["lateral-offensif", "exigeant"],
  arteta: ["milieu-createur", "exigeant"],
  flick: ["ailier-rapide", "travailleur"],
  allegri: ["recuperateur", "pragmatique"],
  inzaghi: ["second-attaquant", "pragmatique"],
  spalletti: ["milieu-createur", "stratege"],
  gasperini: ["box-to-box", "travailleur"],
  kovac: ["defenseur-rugueux", "disciplinaire"],
  amorim: ["lateral-offensif", "stratege"],
  montella: ["ailier-rapide", "motivateur"],
  "rudi-garcia": ["ailier-rapide", "pere-famille"],
  solbakken: ["ailier-centreur", "pragmatique"],
  "okan-buruk": ["ailier-rapide", "motivateur"],
  "de-la-fuente": ["ailier-rapide", "protecteur-jeunes"],
  scaloni: ["milieu-createur", "pragmatique"],
  southgate: ["defenseur-rugueux", "leader-silencieux"],
  "ten-hag": ["milieu-createur", "disciplinaire"],
  pioli: ["ailier-rapide", "motivateur"],
  fonseca: ["milieu-createur", "travailleur"],
  pochettino: ["box-to-box", "protecteur-jeunes"],
  postecoglou: ["ailier-rapide", "franc"],
  italiano: ["milieu-createur", "innovateur"],
  dalic: ["milieu-createur", "leader-silencieux"],
  "jorge-jesus": ["pivot", "exigeant"],
  conceicao: ["ailier-rapide", "gagneur"],
  regragui: ["ailier-rapide", "motivateur"],
  sahin: ["meneur-recule", "innovateur"],
  belmadi: ["milieu-createur", "franc"],
  chelle: ["milieu-createur", "protecteur-jeunes"],
  milito: ["defenseur-relanceur", "stratege"],
  zanetti: ["ailier-rapide", "travailleur"],
  vanoli: ["recuperateur", "disciplinaire"],
  petit: ["recuperateur", "pragmatique"],
  mourinho: ["recuperateur", "gagneur"],
  tuchel: ["polyvalent", "stratege"],
  nagelsmann: ["polyvalent", "innovateur"],
  sarri: ["meneur-recule", "travailleur"],
  rodgers: ["milieu-createur", "protecteur-jeunes"],
  farioli: ["defenseur-relanceur", "innovateur"],
  "marco-silva": ["ailier-rapide", "travailleur"],
};

const BASE_STYLE_BY_PLAYSTYLE = {
  possession: ["milieu-createur", "stratege"],
  contreRapide: ["box-to-box", "motivateur"],
  contreLong: ["pivot", "pragmatique"],
  ailes: ["ailier-rapide", "romantique-beau-jeu"],
  longBallon: ["pivot", "pragmatique"],
  surcharge: ["milieu-offensif-libre", "innovateur"],
};

export function coachBaseStyles(coach) {
  if (!coach) return { terrain: "polyvalent", horsTerrain: "travailleur" };
  if (coach.custom && coach.baseTerrain && coach.baseHorsTerrain) {
    return { terrain: coach.baseTerrain, horsTerrain: coach.baseHorsTerrain };
  }
  const pair = COACH_BASE_STYLES[coach.id] ||
    BASE_STYLE_BY_PLAYSTYLE[(coach.styles || [])[0]] ||
    ["polyvalent", "travailleur"];
  return { terrain: pair[0], horsTerrain: pair[1] };
}

// Instantané d'identité stocké dans la carrière : l'affichage reste
// cohérent même si la base évolue plus tard.
export function coachProfile(coach, leagues) {
  if (!coach) return null;
  const current = coachCurrentClub(coach, leagues);
  const reputation = coachReputation(coach);
  const base = coachBaseStyles(coach);
  return {
    coachId: coach.id,
    nom: coach.nom,
    nationalite: coach.nationalite,
    statut: coach.statut,
    parcoursReel: [...(coach.parcours || [])],
    formation: coach.formation,
    playstyles: [...(coach.styles || [])],
    philosophy: coachPhilosophy(coach),
    reputation,
    reputationLabel: reputationLabel(reputation),
    baseTerrain: base.terrain,
    baseHorsTerrain: base.horsTerrain,
    currentClubLeagueId: current ? current.league.id : null,
    currentClubId: current ? current.club.id : null,
    currentClubName: current ? current.club.nom : null,
    currentClubRealName: current ? current.club.nomReel : null,
    custom: Boolean(coach.custom),
    locked: Boolean(coach.custom),
    portrait: coach.custom && typeof coach.portrait === "string" ? coach.portrait : null,
    couleur: coach.couleur || "#087bff",
    resume: coach.resume || "",
    createdAt: coach.createdAt || null,
  };
}

// Recherche + filtres de l'écran de création. `pathId` filtre le vrai
// parcours du manager (pas le parcours de carrière choisi après).
// `leagueId` filtre le championnat du club actuel indiqué dans la
// base ; "__sans-club" = sélection / historique / sans club jouable.
export function filterCoaches({ query = "", pathId = "", playstyle = "", leagueId = "" } = {}, leagues, coaches = COACHES) {
  const q = normalize(query).trim();
  return coaches.filter((coach) => {
    if (pathId && !coach.parcours.includes(pathId)) return false;
    if (playstyle && !coach.styles.includes(playstyle)) return false;
    const current = coachCurrentClub(coach, leagues);
    if (leagueId === "__sans-club" && current) return false;
    if (leagueId && leagueId !== "__sans-club" &&
        (!current || current.league.id !== leagueId)) return false;
    if (!q) return true;
    const haystack = normalize([
      coach.nom, coach.nationalite, coach.statut, coach.formation,
      coach.resume, coachPhilosophy(coach),
      ...(coach.styles || []).map(playstyleLabel),
      current ? `${current.club.nom} ${current.club.nomReel} ${current.league.nom} ${current.league.pays}` : "",
    ].join(" "));
    return q.split(/\s+/).every((word) => haystack.includes(word));
  }).sort((a, b) =>
    coachReputation(b) - coachReputation(a) || a.nom.localeCompare(b.nom));
}


// ---------------------------------------------------------------------
// Manager personnalisé créé par le joueur (Dawells, 2026-12-22)
// Même forme que les 64 managers de la base, mêmes options, mais
// verrouillé définitivement après le récapitulatif confirmé. Il peut
// seulement être effacé (avec code de confirmation), jamais modifié.
// ---------------------------------------------------------------------
export const MANAGER_FORMATIONS = [...new Set(COACHES.map((c) => c.formation))]
  .sort((a, b) => a.localeCompare(b));
export const MANAGER_PHILOSOPHIES = [
  ...Object.values(PHILOSOPHY_BY_STYLE),
  "Gagner d'abord, peu importe la manière",
  "Beau jeu assumé, même sous pression",
  "Groupe soudé, mérite et confiance",
  "Discipline nette et exigence quotidienne",
  "Jeunes lancés tôt, avenir construit dès maintenant",
  "Pragmatisme froid : chaque match a son plan",
];

const cleanText = (value, max) => String(value || "").trim().slice(0, max);
// Portrait strict : raster base64 seulement (jamais de SVG ni de
// data:image/" onerror=… injectable dans un src), comme l'import.
const cleanPortrait = (value) =>
  typeof value === "string" && value.length <= 600000 &&
  /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(value)
    ? value : null;

export function sanitizeCustomManager(raw) {
  if (!raw || typeof raw !== "object") return null;
  const nom = cleanText(raw.nom, 40);
  if (nom.length < 2) return null;
  const id = cleanText(raw.id, 80);
  if (!/^custom-[a-z0-9-]+$/i.test(id)) return null;
  const parcours = (Array.isArray(raw.parcours) ? raw.parcours : [raw.parcours])
    .filter((idPath) => PATHS.some((p) => p.id === idPath));
  const styles = [...new Set((Array.isArray(raw.styles) ? raw.styles : [])
    .filter((style) => PLAYSTYLES[style]))].slice(0, 3);
  return {
    id,
    nom,
    nationalite: cleanText(raw.nationalite, 40) || "Non renseignée",
    statut: cleanText(raw.statut, 80) || "Manager créé par le joueur",
    parcours: parcours.length ? [parcours[0]] : ["pro"],
    formation: MANAGER_FORMATIONS.includes(raw.formation) ? raw.formation : "4-3-3",
    styles: styles.length ? styles : ["possession"],
    resume: cleanText(raw.resume, 240) ||
      "Manager personnalisé créé par le joueur, verrouillé après confirmation.",
    couleur: /^#[0-9a-f]{6}$/i.test(raw.couleur || "") ? raw.couleur : "#087bff",
    custom: true,
    locked: true,
    philosophy: cleanText(raw.philosophy, 160) ||
      "Identité de jeu propre au manager",
    reputation: Math.max(40, Math.min(100, Math.round(Number(raw.reputation) || 70))),
    baseTerrain: STYLE_TERRAIN_IDS.includes(raw.baseTerrain) ? raw.baseTerrain : "polyvalent",
    baseHorsTerrain: STYLE_HORS_IDS.includes(raw.baseHorsTerrain) ? raw.baseHorsTerrain : "travailleur",
    currentClubLeagueId: cleanText(raw.currentClubLeagueId, 40) || null,
    currentClubId: cleanText(raw.currentClubId, 80) || null,
    portrait: cleanPortrait(raw.portrait),
    createdAt: cleanText(raw.createdAt, 40) || null,
  };
}

export function sanitizeCustomManagers(list) {
  const byId = new Map();
  for (const raw of Array.isArray(list) ? list : []) {
    const manager = sanitizeCustomManager(raw);
    if (manager) byId.set(manager.id, manager);
  }
  return [...byId.values()].slice(0, 100);
}

export function createCustomManager(input, now = new Date()) {
  const stamp = now instanceof Date ? now : new Date(now);
  const suffix = Math.random().toString(36).slice(2, 9);
  const manager = sanitizeCustomManager({
    ...input,
    id: `custom-${stamp.getTime().toString(36)}-${suffix}`,
    custom: true,
    locked: true,
    createdAt: stamp.toISOString(),
  });
  if (!manager) throw new Error("Manager personnalisé invalide");
  return Object.freeze(manager);
}

// Reconstruit un objet manager depuis l'instantané verrouillé d'une
// carrière (utile si le manager créé a été retiré de la bibliothèque :
// la carrière en cours garde son identité, sans le réinscrire).
export function coachFromProfile(profile) {
  if (!profile || !profile.coachId || !profile.nom) return null;
  if (profile.custom) {
    return sanitizeCustomManager({
      id: profile.coachId,
      nom: profile.nom,
      nationalite: profile.nationalite,
      statut: profile.statut,
      parcours: profile.parcoursReel,
      formation: profile.formation,
      styles: profile.playstyles,
      resume: profile.resume,
      couleur: profile.couleur,
      philosophy: profile.philosophy,
      reputation: profile.reputation,
      baseTerrain: profile.baseTerrain,
      baseHorsTerrain: profile.baseHorsTerrain,
      currentClubLeagueId: profile.currentClubLeagueId,
      currentClubId: profile.currentClubId,
      portrait: profile.portrait,
      createdAt: profile.createdAt,
    });
  }
  return findCoach(profile.coachId);
}
