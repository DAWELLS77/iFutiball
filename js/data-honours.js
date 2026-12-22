// iFutiball — Vrai palmarès des grands clubs européens (données de référence)
// Vérifié le 21 décembre 2026, état à la fin de la saison 2025-26
// (la saison 2026-27 en cours n'est pas comptée).
//
// Définitions (identiques pour tous les clubs) :
//   league     : titres de champion national de première division, historique complet.
//   cup        : coupe nationale principale (FA Cup, Copa del Rey, Coppa Italia,
//                DFB-Pokal, Coupe de France, Taça de Portugal, KNVB Beker,
//                Scottish Cup, Coupe de Belgique, Coupe de Turquie).
//   ldc        : Coupe d'Europe des clubs champions + Ligue des Champions.
//   europa     : Coupe UEFA + Europa League.
//   conference : Conférence League.
// Exclus partout : Supercoupe, Coupe des Coupes, coupe de la ligue, Coupe des
// Villes de Foires, Intertoto, titres mondiaux, divisions inférieures.
// Une catégorie à 0 est simplement omise (n'afficher que les valeurs > 0).
//
// Conventions retenues pour les cas contestés (décompte officiel/standard) :
//   - Angleterre : First Division (avant 1992) + Premier League.
//   - Espagne : La Liga depuis 1929 ; Copa del Rey toutes dénominations,
//     Athletic Club = 24 (décompte standard, finale 1902 incluse).
//   - Italie : championnats d'avant la Serie A à poule unique (1929) inclus
//     (Genoa 9, Torino 7) ; Juventus = 36 scudetti officiels (titres 2004-05
//     et 2005-06 retirés après Calciopoli, non comptés).
//   - Allemagne : champion d'Allemagne d'avant la Bundesliga inclus
//     (Bayern 34 Bundesliga + 1932 = 35 ; Dortmund 5 + 3 = 8 ; Hambourg 3 + 3 = 6 ;
//     Stuttgart 3 + 2 = 5 ; Francfort 1 en 1959).
//   - France : championnat professionnel depuis 1932-33 ; Marseille = 9
//     (titre 1992-93 retiré, non compté) ; Lille = 4 (LOSC, sans le titre 1933
//     de l'Olympique lillois, club prédécesseur).
//   - Portugal : Primeira Liga depuis 1934-35 uniquement, sans l'ancien
//     Campeonato de Portugal (épreuve à élimination directe, pas un championnat).
//   - Pays-Bas : titres de champion national toutes ères, avant Eredivisie inclus
//     (Ajax 36, PSV 27, Feyenoord 16).
//   - Écosse : première division toutes ères ; le titre partagé 1890-91 est
//     compté pour Celtic et Rangers, selon la convention standard.
//   - Turquie : convention TFF, Süper Lig depuis 1959 (championnats d'avant 1959
//     exclus) ; Beşiktaş = 16, dont les Coupes de la Fédération 1956-57 et
//     1957-58 reconnues comme titres par la TFF en 2002.
//   - Belgique : première division toutes ères.
//
// Titres 2025-26 inclus (dernière saison terminée) : Arsenal (championnat),
// Manchester City (FA Cup), FC Barcelone (Liga), Inter (Serie A + Coppa Italia),
// Bayern (Bundesliga + DFB-Pokal), PSG (Ligue 1 + Ligue des Champions),
// Aston Villa (Europa League), FC Porto (Primeira Liga), PSV (Eredivisie),
// AZ (KNVB Beker), Celtic (championnat + Scottish Cup), Club Bruges
// (championnat), Galatasaray (Süper Lig), Trabzonspor (Coupe de Turquie).
// Coupes 2025-26 gagnées par des clubs hors liste : Real Sociedad, RC Lens,
// Torreense, Union Saint-Gilloise, Crystal Palace (Conférence League).
//
// Sources publiques consultées (21/12/2026) : listes Wikipédia de palmarès par
// pays (« List of football clubs in Spain/Italy/Germany/Scotland/Portugal by
// major honours won », « List of FA and league honours won by men's clubs »,
// « Football records and statistics in the Netherlands », pages des compétitions
// Coupe de Belgique / KNVB Cup / Coupe de Turquie 2025-26, Sporting CP),
// comparaison officielle des titres LaLiga (Real Madrid / FC Barcelone),
// palmarès UEFA 2025-26 (UEFA.com, ESPN), récapitulatif de saison 2025-26
// FBref, liste FFF des clubs les plus titrés en Coupe de France.
// Limite : les décomptes historiques restent des conventions (voir ci-dessus) ;
// certains sites de fans donnent des totaux différents (ex. Juventus 38,
// Fenerbahçe titres d'avant 1959), non retenus ici.

export const CLUB_HONOURS = {
  // Angleterre
  "english-1": { name: "Arsenal", league: 14, cup: 14 },
  "english-3": { name: "Manchester City", league: 10, cup: 8, ldc: 1 },
  "english-4": { name: "Liverpool", league: 20, cup: 8, ldc: 6, europa: 3 },
  "english-2": { name: "Manchester United", league: 20, cup: 13, ldc: 3, europa: 1 },
  "english-5": { name: "Chelsea", league: 6, cup: 8, ldc: 2, europa: 2, conference: 1 },
  "english-6": { name: "Tottenham Hotspur", league: 2, cup: 8, europa: 3 },
  "english-7": { name: "Newcastle United", league: 4, cup: 6 },
  "english-8": { name: "Aston Villa", league: 7, cup: 7, ldc: 1, europa: 1 },
  "english-10": { name: "Everton", league: 9, cup: 5 },
  "english-16": { name: "Leeds United", league: 3, cup: 1 },

  // Espagne
  "spanish-1": { name: "FC Barcelone", league: 29, cup: 32, ldc: 5 },
  "spanish-2": { name: "Real Madrid", league: 36, cup: 20, ldc: 15, europa: 2 },
  "spanish-3": { name: "Atlético Madrid", league: 11, cup: 10, europa: 3 },
  "spanish-5": { name: "Athletic Club", league: 8, cup: 24 },
  "spanish-7": { name: "Sevilla FC", league: 1, cup: 5, europa: 7 },
  "spanish-9": { name: "Valencia CF", league: 6, cup: 8, europa: 1 },

  // Italie
  "italian-1": { name: "Inter Milan", league: 21, cup: 10, ldc: 3, europa: 3 },
  "italian-2": { name: "AC Milan", league: 19, cup: 5, ldc: 7 },
  "italian-3": { name: "Juventus", league: 36, cup: 15, ldc: 2, europa: 3 },
  "italian-4": { name: "SSC Napoli", league: 4, cup: 6, europa: 1 },
  "italian-6": { name: "Lazio Rome", league: 2, cup: 7 },
  "italian-7": { name: "AS Roma", league: 3, cup: 9, conference: 1 },
  "italian-9": { name: "Fiorentina", league: 2, cup: 6 },
  "italian-11": { name: "Torino", league: 7, cup: 5 },
  "italian-14": { name: "Genoa", league: 9, cup: 1 },

  // Allemagne
  "german-1": { name: "Bayern Munich", league: 35, cup: 21, ldc: 6, europa: 1 },
  "german-2": { name: "Borussia Dortmund", league: 8, cup: 5, ldc: 1 },
  "german-3": { name: "Bayer Leverkusen", league: 1, cup: 2, europa: 1 },
  "german-5": { name: "Eintracht Francfort", league: 1, cup: 5, europa: 2 },
  "german-6": { name: "VfB Stuttgart", league: 5, cup: 4 },
  "german-10": { name: "Borussia Mönchengladbach", league: 5, cup: 3, europa: 2 },
  "german-13": { name: "Hambourg SV", league: 6, cup: 3, ldc: 1 },

  // France
  "ligue1-1": { name: "Paris Saint-Germain", league: 14, cup: 16, ldc: 2 },
  "ligue1-2": { name: "Olympique de Marseille", league: 9, cup: 10, ldc: 1 },
  "ligue1-3": { name: "AS Monaco", league: 8, cup: 5 },
  "ligue1-4": { name: "LOSC Lille", league: 4, cup: 6 },
  "ligue1-5": { name: "Olympique Lyonnais", league: 7, cup: 5 },
  "french2-8": { name: "AS Saint-Étienne", league: 10, cup: 6 },
  "french2-3": { name: "FC Nantes", league: 8, cup: 4 },

  // Portugal
  "portugal-1": { name: "Benfica", league: 38, cup: 26, ldc: 2 },
  "portugal-2": { name: "FC Porto", league: 31, cup: 20, ldc: 2, europa: 2 },
  "portugal-3": { name: "Sporting CP", league: 21, cup: 18 },
  "portugal-4": { name: "SC Braga", cup: 3 },

  // Pays-Bas
  "eredivisie-1": { name: "Ajax", league: 36, cup: 20, ldc: 4, europa: 1 },
  "eredivisie-2": { name: "PSV", league: 27, cup: 11, ldc: 1, europa: 1 },
  "eredivisie-3": { name: "Feyenoord", league: 16, cup: 14, ldc: 1, europa: 2 },
  "eredivisie-4": { name: "AZ Alkmaar", league: 2, cup: 5 },

  // Écosse
  "scotland-1": { name: "Celtic", league: 56, cup: 43, ldc: 1 },
  "scotland-2": { name: "Rangers", league: 55, cup: 34 },
  "scotland-4": { name: "Aberdeen", league: 4, cup: 8 },
  "scotland-5": { name: "Hibernian", league: 4, cup: 3 },

  // Belgique
  "belgium-1": { name: "Club Bruges", league: 20, cup: 12 },
  "belgium-2": { name: "Anderlecht", league: 34, cup: 9, europa: 1 },
  "belgium-3": { name: "KRC Genk", league: 4, cup: 5 },
  "belgium-7": { name: "Standard Liège", league: 10, cup: 8 },

  // Turquie
  "turkey-1": { name: "Galatasaray", league: 26, cup: 19, europa: 1 },
  "turkey-2": { name: "Fenerbahçe", league: 19, cup: 7 },
  "turkey-3": { name: "Beşiktaş", league: 16, cup: 11 },
  "turkey-4": { name: "Trabzonspor", league: 7, cup: 10 },
};
