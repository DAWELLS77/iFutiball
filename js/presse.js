// iFutiball — presse sportive européenne (demandée par Dawells le
// 2026-12-22, Portugal inclus). Vrais médias des 6 championnats
// suivis, chacun avec sa ligne éditoriale, son ton et sa logique de
// vote pour le joueur du mois. Les scénarios de presse viendront
// plus tard, comme Dawells l'a dit.
//
// Logos : vrais logos des médias (usage fan, non commercial, assumé
// par Dawells, comme les clubs et compétitions). Atlas WebP séparé
// (data-presse-logos.js), chargé seulement à l'ouverture de l'écran
// Presse ou de la cérémonie — jamais au démarrage.
//
// Profil de vote (poids) : buts, passes, star (dossard bas / nom qui
// fait vendre), jeune (21 ans et moins), biais (bonus si le joueur
// est dans un club favori du média). C'est ce qui rend chaque média
// différent : Marca pousse le Real, Mundo Deportivo le Barça, Bild
// le sensationnel, The Athletic l'analyse, etc.

export const PRESSE_CHAMPIONNATS = [
  { leagueId: "english", pays: "Angleterre", championnat: "Premier League (English League)" },
  { leagueId: "spanish", pays: "Espagne", championnat: "Liga (Spanish League)" },
  { leagueId: "italian", pays: "Italie", championnat: "Serie A (Italian League)" },
  { leagueId: "german", pays: "Allemagne", championnat: "Bundesliga" },
  { leagueId: "ligue1", pays: "France", championnat: "Ligue 1" },
  { leagueId: "portugal", pays: "Portugal", championnat: "Liga Portugal" },
];

export const PRESSE = [
  // Angleterre
  { id: "bbc-sport", nom: "BBC Sport", leagueId: "english", type: "Service public",
    ligne: "La référence neutre : faits, chiffres, aucun club favori.",
    ton: "sobre et factuel",
    profil: { buts: 3, passes: 2, star: 0, jeune: 0.5, biais: 0 }, biaisClubs: [] },
  { id: "sky-sports", nom: "Sky Sports", leagueId: "english", type: "Télévision",
    ligne: "Le spectacle télé : les stars et les gros matchs d'abord.",
    ton: "show et superlatifs",
    profil: { buts: 3.5, passes: 1.5, star: 2, jeune: 0, biais: 0 }, biaisClubs: [] },
  { id: "the-athletic", nom: "The Athletic", leagueId: "english", type: "Analyse",
    ligne: "L'analyse longue : impact réel, passes, jeunes qui montent.",
    ton: "analytique et nuancé",
    profil: { buts: 2.5, passes: 3, star: 0, jeune: 1.5, biais: 0 }, biaisClubs: [] },
  { id: "talksport", nom: "talkSPORT", leagueId: "english", type: "Radio / débat",
    ligne: "Le débat qui chauffe : polémiques, opinions tranchées, le buteur du moment.",
    ton: "débat et provocation",
    profil: { buts: 4, passes: 1, star: 1.5, jeune: 0, biais: 0 }, biaisClubs: [] },
  // Espagne
  { id: "marca", nom: "Marca", leagueId: "spanish", type: "Quotidien",
    ligne: "Le quotidien madrilène, pro-Real Madrid assumé.",
    ton: "enthousiaste pour le Real",
    profil: { buts: 3.5, passes: 1.5, star: 1.5, jeune: 0, biais: 4 }, biaisClubs: ["spanish-2"] },
  { id: "as", nom: "AS", leagueId: "spanish", type: "Quotidien",
    ligne: "Madrilène aussi, Real et Atlético, un peu moins partisan que Marca.",
    ton: "madrilène mesuré",
    profil: { buts: 3, passes: 2, star: 1, jeune: 0.5, biais: 2.5 }, biaisClubs: ["spanish-2", "spanish-3"] },
  { id: "mundo-deportivo", nom: "Mundo Deportivo", leagueId: "spanish", type: "Quotidien",
    ligne: "Le quotidien catalan, pro-FC Barcelone.",
    ton: "enthousiaste pour le Barça",
    profil: { buts: 3, passes: 2.5, star: 1, jeune: 1, biais: 4 }, biaisClubs: ["spanish-1"] },
  { id: "sport", nom: "Sport", leagueId: "spanish", type: "Quotidien",
    ligne: "Catalan et très pro-Barça, le plus partisan des quatre.",
    ton: "pro-Barça décomplexé",
    profil: { buts: 3.5, passes: 2, star: 1.5, jeune: 0.5, biais: 5 }, biaisClubs: ["spanish-1"] },
  // Italie
  { id: "gazzetta", nom: "La Gazzetta dello Sport", leagueId: "italian", type: "Quotidien (rose)",
    ligne: "Le journal rose, référence nationale, notes des joueurs à la loupe.",
    ton: "référence et pagelle (notes)",
    profil: { buts: 3, passes: 2.5, star: 0.5, jeune: 0.5, biais: 0 }, biaisClubs: [] },
  { id: "corriere-sport", nom: "Corriere dello Sport", leagueId: "italian", type: "Quotidien",
    ligne: "Le quotidien romain : Lazio et Roma ont ses faveurs.",
    ton: "romain",
    profil: { buts: 3.5, passes: 1.5, star: 1, jeune: 0, biais: 3 }, biaisClubs: ["italian-6", "italian-7"] },
  { id: "tuttosport", nom: "Tuttosport", leagueId: "italian", type: "Quotidien",
    ligne: "Le quotidien turinois, proche de la Juventus, créateur du Golden Boy.",
    ton: "turinois, œil sur les jeunes",
    profil: { buts: 3, passes: 2, star: 1, jeune: 2, biais: 3 }, biaisClubs: ["italian-3"] },
  // Allemagne
  { id: "bild", nom: "Bild", leagueId: "german", type: "Tabloïd",
    ligne: "Le tabloïd géant : gros titres, sensationnel, la star qui fait vendre.",
    ton: "sensationnel",
    profil: { buts: 4, passes: 1, star: 2.5, jeune: 0, biais: 1.5 }, biaisClubs: ["german-1"] },
  { id: "kicker", nom: "Kicker", leagueId: "german", type: "Magazine de référence",
    ligne: "La référence allemande : classement des joueurs, rigueur, neutralité.",
    ton: "rigoureux et neutre",
    profil: { buts: 3, passes: 2.5, star: 0, jeune: 1, biais: 0 }, biaisClubs: [] },
  { id: "sky-sport-de", nom: "Sky Sport Deutschland", leagueId: "german", type: "Télévision",
    ligne: "La télé du championnat : spectacle et stars de Bundesliga.",
    ton: "show télé",
    profil: { buts: 3.5, passes: 1.5, star: 2, jeune: 0.5, biais: 0 }, biaisClubs: [] },
  // France
  { id: "lequipe", nom: "L'Équipe", leagueId: "ligue1", type: "Quotidien de référence",
    ligne: "La référence française, notes des joueurs et exigence éditoriale.",
    ton: "référence, notes à la loupe",
    profil: { buts: 3, passes: 2.5, star: 0.5, jeune: 0.5, biais: 0 }, biaisClubs: [] },
  { id: "rmc-sport", nom: "RMC Sport", leagueId: "ligue1", type: "Radio / TV / débat",
    ligne: "Le débat en direct : opinions fortes, le joueur dont tout le monde parle.",
    ton: "débat et opinions",
    profil: { buts: 3.5, passes: 1.5, star: 1.5, jeune: 0, biais: 1.5 }, biaisClubs: ["ligue1-1", "ligue1-2"] },
  { id: "foot-mercato", nom: "Foot Mercato", leagueId: "ligue1", type: "Site mercato",
    ligne: "Le site du mercato : rumeurs, jeunes pépites et valeur qui monte.",
    ton: "mercato et pépites",
    profil: { buts: 3, passes: 2, star: 1, jeune: 2.5, biais: 0 }, biaisClubs: [] },
  // Portugal
  { id: "a-bola", nom: "A Bola", leagueId: "portugal", type: "Quotidien",
    ligne: "Le quotidien lisboète, plutôt Benfica.",
    ton: "lisboète, penchant Benfica",
    profil: { buts: 3.5, passes: 1.5, star: 1, jeune: 0.5, biais: 3.5 }, biaisClubs: ["portugal-1"] },
  { id: "record", nom: "Record", leagueId: "portugal", type: "Quotidien",
    ligne: "Le généraliste portugais : les trois grands, ton équilibré.",
    ton: "généraliste équilibré",
    profil: { buts: 3, passes: 2, star: 1, jeune: 0.5, biais: 1 }, biaisClubs: ["portugal-1", "portugal-2", "portugal-3"] },
  { id: "o-jogo", nom: "O Jogo", leagueId: "portugal", type: "Quotidien",
    ligne: "Le quotidien de Porto, plutôt FC Porto.",
    ton: "portuense, penchant Porto",
    profil: { buts: 3.5, passes: 1.5, star: 1, jeune: 0.5, biais: 3.5 }, biaisClubs: ["portugal-2"] },
  { id: "maisfutebol", nom: "Maisfutebol", leagueId: "portugal", type: "Site d'info",
    ligne: "Le site d'info en continu : réactif, stats et jeunes talents.",
    ton: "info en continu",
    profil: { buts: 3, passes: 2.5, star: 0.5, jeune: 1.5, biais: 0 }, biaisClubs: [] },
];

export function presseForLeague(leagueId) {
  return PRESSE.filter((m) => m.leagueId === leagueId);
}

// Championnat de carrière -> championnat presse. Les deuxièmes
// divisions du jeu (english2, spanish2...) héritent de la presse du
// pays. Hors des 6 championnats suivis : pas de média dédié.
export function presseLeagueId(leagueId) {
  if (!leagueId) return null;
  if (PRESSE_CHAMPIONNATS.some((c) => c.leagueId === leagueId)) return leagueId;
  const base = String(leagueId).replace(/\d+$/, "");
  return PRESSE_CHAMPIONNATS.some((c) => c.leagueId === base) ? base : null;
}

// Le média qui porte la voix presse ce mois-ci : rotation
// déterministe parmi les médias du championnat, mois après mois, pour
// que Dawells croise toutes les rédactions au fil de la saison.
export function presseVoiceMedia(leagueId, season, round) {
  const base = presseLeagueId(leagueId);
  if (!base) return null;
  const medias = presseForLeague(base);
  if (!medias.length) return null;
  const monthIndex = Math.max(0, Math.floor(((round || 5) - 1) / 5));
  const index = ((season || 1) - 1) * 4 + monthIndex;
  return medias[((index % medias.length) + medias.length) % medias.length];
}

// Poids de vote d'un média pour un candidat du mois. Sans média
// (championnat hors des 6 suivis) : les stats pures, comme avant.
export function presseVoteWeight(media, row) {
  const goals = row.goals || 0;
  const assists = row.assists || 0;
  if (!media) return goals * 3 + assists * 2;
  const p = media.profil;
  let w = goals * p.buts + assists * p.passes;
  if (p.star && row.shirt && row.shirt <= 11) w += p.star;
  if (p.jeune && row.age && row.age <= 21) w += p.jeune;
  if (p.biais && media.biaisClubs.includes(row.clubId)) w += p.biais;
  return w;
}

export function presseVoteReason(media, row) {
  const stats = `${row.goals || 0} but(s), ${row.assists || 0} passe(s) ce mois-ci pour ${row.name}`;
  if (!media) return `La presse suit les chiffres : ${stats}.`;
  const favori = media.biaisClubs.includes(row.clubId)
    ? " Et c'est un joueur de son club de cœur, ça compte dans sa rédaction."
    : "";
  // Formulation variée selon le média et le joueur (déterministe) :
  // plus la même phrase à chaque cérémonie. Le vote, lui, ne change pas.
  const seed = `${media.id}|${row.name}|${row.goals || 0}|${row.assists || 0}`;
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  const variants = [
    `${media.nom} (${media.ton}) vote selon sa ligne : ${stats}.${favori}`,
    `${media.nom} a tranché, fidèle à son ton ${media.ton} : ${stats}.${favori}`,
    `Dans la rédaction de ${media.nom}, on assume ce choix : ${stats}.${favori}`,
    `${media.nom} (${media.ton}) met en avant les chiffres qui comptent pour elle : ${stats}.${favori}`,
  ];
  return variants[hash % variants.length];
}
