// iFutiball — entraîneurs disponibles dans eFootball (étape 3).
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

export function searchCoaches(query, limit = 30) {
  const q = normalize(query).trim();
  if (!q) return COACHES.slice(0, limit);
  return COACHES.filter((c) =>
    normalize(`${c.nom} ${c.nationalite} ${c.statut}`).includes(q)
  ).slice(0, limit);
}

export function playstyleLabel(styleId) {
  return PLAYSTYLES[styleId] || styleId;
}
