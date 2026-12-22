// iFutiball — base de données des ligues présentes dans eFootball (étape 2).
//
// COMMENT CORRIGER UN NOM : chaque club est une ligne
//   ["Nom dans eFootball", "Nom réel du club", "Ville", "#couleur", force]
// - Le 1er nom est celui affiché dans le jeu : nom réel si le club est sous
//   licence dans eFootball, faux nom Konami sinon (ex. Manchester City
//   s'appelle « Manchester B » dans le jeu actuel ; l'ancien nom PES
//   « Man Blue » est gardé en alias pour la recherche).
// - « force » = estimation maison de 1 à 5 étoiles pour préparer le moteur
//   de match. Ce n'est PAS une donnée officielle Konami.
// - 6e élément optionnel : alias de recherche (ancien nom, surnom…).
// - 7e élément optionnel : false = nom non vérifié dans le jeu actuel
//   (nom réel mis en attendant la correction de Dawells, qui connaît le jeu).
//
// Sources vérifiées le 2026-12-21/22 : listes publiques des équipes eFootball
// (PesLig, compositions 2026/27 ; FootyLogos, revu le 2026-10-17 ; avis
// Konami v6.0.0 pour les noms de ligues). Aucun logo ni photo officiel :
// les écussons sont générés (initiales + couleur).
//
// Difficulté connue : eFootball n'a pas de ligue allemande (Bundesliga
// absente du jeu) ; la ligue « German League » ci-dessous est assemblée à
// partir des clubs allemands présents individuellement dans le jeu.

function ligue(id, nom, pays, clubs) {
  return {
    id,
    nom, // nom de la ligue tel qu'affiché dans eFootball quand il est connu
    pays,
    clubs: clubs.map(([nomJeu, nomReel, ville, couleur, force, alias, verifie], i) => ({
      id: `${id}-${i + 1}`,
      nom: nomJeu,
      nomReel: nomReel || nomJeu,
      ville: ville || "",
      couleur,
      force,
      alias: alias || "",
      verifie: verifie !== false,
    })),
  };
}

export const LEAGUES = [
  ligue("english", "English League", "Angleterre", [
    ["Arsenal FC", "Arsenal", "Londres", "#ef0107", 5, "North London Red"],
    ["Manchester United", "Manchester United", "Manchester", "#da291c", 4.5, "Man Red"],
    ["Manchester B", "Manchester City", "Manchester", "#6cabdd", 5, "Man Blue"],
    ["Liverpool R", "Liverpool", "Liverpool", "#c8102e", 5, "Merseyside Red"],
    ["Chelsea B", "Chelsea", "Londres", "#034694", 4.5, "London FC"],
    ["Tottenham WB", "Tottenham Hotspur", "Londres", "#132257", 4, "North East London"],
    ["Newcastle WB", "Newcastle United", "Newcastle", "#241f20", 4],
    ["Aston RB", "Aston Villa", "Birmingham", "#670e36", 4],
    ["Brighton WB", "Brighton & Hove Albion", "Brighton", "#0057b8", 3.5],
    ["Everton B", "Everton", "Liverpool", "#003399", 3.5, "Merseyside Blue"],
    ["Fulham W", "Fulham", "Londres", "#111111", 3.5],
    ["Crystal Palace RB", "Crystal Palace", "Londres", "#1b458f", 3.5],
    ["Brentford RW", "Brentford", "Londres", "#e30613", 3.5],
    ["Bournemouth RB", "AFC Bournemouth", "Bournemouth", "#b50e12", 3.5],
    ["Nottingham RW", "Nottingham Forest", "Nottingham", "#dd0000", 3.5],
    ["Leeds W", "Leeds United", "Leeds", "#ffcd00", 3],
    ["Sunderland RWB", "Sunderland", "Sunderland", "#eb172b", 3],
    ["Ipswich BW", "Ipswich Town", "Ipswich", "#0044a9", 2.5],
    ["Hull OB", "Hull City", "Hull", "#f5a12d", 2.5],
    ["Coventry B", "Coventry City", "Coventry", "#059dd9", 2.5],
  ]),
  ligue("spanish", "Spanish League", "Espagne", [
    ["FC Barcelona", "FC Barcelone", "Barcelone", "#a50044", 5, "Barça"],
    ["Madrid Chamartin B", "Real Madrid", "Madrid", "#00529f", 5, "MD White"],
    ["Madrid Rosas RB", "Atlético Madrid", "Madrid", "#cb3524", 4.5],
    ["Vasco Gipuzkoa AB", "Real Sociedad", "Saint-Sébastien", "#0067b1", 4],
    ["Bilbao BR", "Athletic Club", "Bilbao", "#ee2523", 4],
    ["Villarreal A", "Villarreal CF", "Villarreal", "#ffe667", 4],
    ["Sevilla Nervión BR", "Sevilla FC", "Séville", "#f43333", 3.5],
    ["Sevilla Triana VB", "Real Betis", "Séville", "#00954c", 3.5],
    ["Valencia BN", "Valencia CF", "Valence", "#f5a300", 3.5],
    ["Vigo AB", "Celta Vigo", "Vigo", "#8ac3ee", 3.5],
    ["Llobregat AB", "RCD Espanyol", "Barcelone", "#007fc8", 3],
    ["Pamplona RA", "CA Osasuna", "Pampelune", "#d00027", 3],
    ["Vallecas BR", "Rayo Vallecano", "Madrid", "#e53027", 3],
    ["Getafe A", "Getafe CF", "Getafe", "#005999", 3],
    ["Málaga AB", "Málaga CF", "Malaga", "#0095d9", 3],
    ["Santander VB", "Racing Santander", "Santander", "#009444", 3],
    ["La Coruña AB", "Deportivo La Corogne", "La Corogne", "#005ca9", 2.5],
    ["Elche BV", "Elche CF", "Elche", "#007a33", 2.5],
    ["Levante RA", "Levante UD", "Valence", "#b51f2d", 2.5],
    ["Álava AB", "Deportivo Alavés", "Vitoria-Gasteiz", "#0761af", 2.5],
  ]),
  ligue("italian", "Italian League", "Italie", [
    ["Internazionale Milano", "Inter Milan", "Milan", "#0068a8", 5],
    ["AC Milan", "AC Milan", "Milan", "#fb090b", 4.5],
    ["Piemonte BN", "Juventus", "Turin", "#111111", 4.5],
    ["Napoli A", "SSC Napoli", "Naples", "#12a0d7", 4.5],
    ["Atalanta BC", "Atalanta Bergame", "Bergame", "#1e71b8", 4],
    ["S.S. Lazio", "Lazio Rome", "Rome", "#87d8f7", 4],
    ["Roma GR", "AS Roma", "Rome", "#8e1f2f", 4],
    ["Bologna RB", "Bologna FC", "Bologne", "#a21c26", 3.5],
    ["ACF Fiorentina", "Fiorentina", "Florence", "#582c83", 3.5],
    ["Como 1907", "Como 1907", "Côme", "#0057a8", 3.5],
    ["Torino FC", "Torino FC", "Turin", "#881f1d", 3],
    ["Udinese Calcio", "Udinese", "Udine", "#111111", 3],
    ["Parma Calcio 1913", "Parma Calcio", "Parme", "#ffd200", 3],
    ["Genova RB", "Genoa CFC", "Gênes", "#a6192e", 3],
    ["Cagliari RB", "Cagliari Calcio", "Cagliari", "#b51f2d", 2.5],
    ["Sassuolo NV", "US Sassuolo", "Sassuolo", "#00a651", 2.5],
    ["Lecce GR", "US Lecce", "Lecce", "#ffcc00", 2.5],
    ["Monza RB", "AC Monza", "Monza", "#e30613", 2.5],
    ["Venezia ANV", "Venezia FC", "Venise", "#f26522", 2.5],
    ["Frosinone GA", "Frosinone Calcio", "Frosinone", "#ffd200", 2.5],
  ]),
  // Pas de Bundesliga dans eFootball : clubs allemands présents un par un.
  ligue("german", "German League (assemblée)", "Allemagne", [
    ["München RW", "FC Bayern München", "Munich", "#dc052d", 5, "Bayern"],
    ["Borussia Dortmund", "Borussia Dortmund", "Dortmund", "#fde100", 4.5],
    ["Bayer 04 Leverkusen", "Bayer Leverkusen", "Leverkusen", "#e32221", 4.5],
    ["Leipzig RW", "RB Leipzig", "Leipzig", "#dd001f", 4],
    ["Eintracht Frankfurt", "Eintracht Francfort", "Francfort", "#e1000f", 4],
    ["Stuttgart WR", "VfB Stuttgart", "Stuttgart", "#e32219", 4],
    ["Freiburg WR", "SC Freiburg", "Fribourg", "#e2001a", 3.5],
    ["Berlin RW", "Union Berlin", "Berlin", "#eb1923", 3.5],
    ["Wolfsburg GW", "VfL Wolfsburg", "Wolfsburg", "#65b32e", 3.5],
    ["Mönchengladbach SWG", "Borussia Mönchengladbach", "Mönchengladbach", "#111111", 3.5],
    ["Bremen GW", "Werder Bremen", "Brême", "#1d9053", 3.5],
    ["Mainz RW", "Mainz 05", "Mayence", "#c3141e", 3.5],
    ["Hamburg BWS", "Hamburger SV", "Hambourg", "#005ca9", 3],
    // Noms non vérifiés dans le jeu actuel : nom réel en attendant.
    ["TSG Hoffenheim", "TSG Hoffenheim", "Sinsheim", "#1c63b7", 3.5, "", false],
    ["1. FC Köln", "1. FC Köln", "Cologne", "#ed1c24", 3, "", false],
    ["FC Augsburg", "FC Augsburg", "Augsbourg", "#ba3733", 3, "", false],
    ["1. FC Heidenheim", "1. FC Heidenheim", "Heidenheim", "#e2001a", 2.5, "", false],
    ["FC St. Pauli", "FC St. Pauli", "Hambourg", "#6b3a1f", 2.5, "", false],
  ]),
  ligue("ligue1", "Ligue 1 McDonald's", "France", [
    ["Paris Saint-Germain", "Paris Saint-Germain", "Paris", "#004170", 5, "PSG"],
    ["Olympique de Marseille", "Olympique de Marseille", "Marseille", "#2faee0", 4, "OM"],
    ["AS Monaco", "AS Monaco", "Monaco", "#e63312", 4],
    ["LOSC Lille", "LOSC Lille", "Lille", "#e01e13", 4],
    ["Olympique Lyonnais", "Olympique Lyonnais", "Lyon", "#da0012", 4, "OL"],
    ["RC Lens", "RC Lens", "Lens", "#ffd200", 3.5],
    ["OGC Nice", "OGC Nice", "Nice", "#e30613", 3.5],
    ["Stade Rennais FC", "Stade Rennais", "Rennes", "#e30613", 3.5],
    ["RC Strasbourg Alsace", "RC Strasbourg", "Strasbourg", "#009fe3", 3.5],
    ["Toulouse FC", "Toulouse FC", "Toulouse", "#5b2d86", 3],
    ["FC Lorient", "FC Lorient", "Lorient", "#f26522", 3],
    ["Stade Brestois 29", "Stade Brestois", "Brest", "#e30613", 3],
    ["AJ Auxerre", "AJ Auxerre", "Auxerre", "#004b9b", 2.5],
    ["Angers SCO", "Angers SCO", "Angers", "#111111", 2.5],
    ["Havre AC", "Le Havre AC", "Le Havre", "#6fb3e0", 2.5],
    ["Paris FC", "Paris FC", "Paris", "#003da5", 2.5],
    ["Le Mans FC", "Le Mans FC", "Le Mans", "#e30613", 2.5],
    ["ESTAC Troyes", "ESTAC Troyes", "Troyes", "#0057a8", 2.5],
  ]),
  ligue("portugal", "Liga Portugal Betclic", "Portugal", [
    ["SL Benfica", "SL Benfica", "Lisbonne", "#e30613", 4.5],
    ["FC Porto", "FC Porto", "Porto", "#00428c", 4.5],
    ["Sporting CP", "Sporting CP", "Lisbonne", "#008057", 4.5],
    ["Sporting Braga", "SC Braga", "Braga", "#d71920", 4],
    ["Vitória SC", "Vitória Guimarães", "Guimarães", "#111111", 3.5],
    ["FC Famalicão", "FC Famalicão", "Famalicão", "#004b9b", 3],
    ["Gil Vicente FC", "Gil Vicente", "Barcelos", "#e30613", 3],
    ["GD Estoril Praia", "Estoril Praia", "Estoril", "#ffd200", 3],
    ["Moreirense FC", "Moreirense FC", "Moreira de Cónegos", "#007a33", 3],
    ["Rio Ave FC", "Rio Ave FC", "Vila do Conde", "#007a33", 3],
    ["CD Santa Clara", "CD Santa Clara", "Ponta Delgada", "#e30613", 3],
    ["Casa Pia AC", "Casa Pia AC", "Lisbonne", "#111111", 2.5],
    ["FC Arouca", "FC Arouca", "Arouca", "#ffd200", 2.5],
    ["CD Nacional", "CD Nacional", "Funchal", "#111111", 2.5],
    ["CS Marítimo", "CS Marítimo", "Funchal", "#007a33", 2.5],
    ["Académico de Viseu FC", "Académico de Viseu", "Viseu", "#111111", 2.5],
    ["CF Estrela da Amadora", "Estrela da Amadora", "Amadora", "#e30613", 2.5],
    ["FC Alverca", "FC Alverca", "Alverca", "#004b9b", 2],
  ]),
  ligue("eredivisie", "VriendenLoterij Eredivisie", "Pays-Bas", [
    ["Ajax", "Ajax Amsterdam", "Amsterdam", "#d2122e", 4],
    ["PSV", "PSV Eindhoven", "Eindhoven", "#ed1c24", 4],
    ["Feyenoord", "Feyenoord Rotterdam", "Rotterdam", "#e30613", 4],
    ["AZ", "AZ Alkmaar", "Alkmaar", "#e30613", 3.5],
    ["FC Twente", "FC Twente", "Enschede", "#e30613", 3.5],
    ["FC Utrecht", "FC Utrecht", "Utrecht", "#e30613", 3.5],
    ["sc Heerenveen", "sc Heerenveen", "Heerenveen", "#0057a8", 3],
    ["FC Groningen", "FC Groningen", "Groningue", "#007a33", 3],
    ["Go Ahead Eagles", "Go Ahead Eagles", "Deventer", "#e30613", 3],
    ["Sparta Rotterdam", "Sparta Rotterdam", "Rotterdam", "#e30613", 3],
    ["N.E.C. Nijmegen", "NEC Nimègue", "Nimègue", "#e30613", 3],
    ["Fortuna Sittard", "Fortuna Sittard", "Sittard", "#ffd200", 2.5],
    ["PEC Zwolle", "PEC Zwolle", "Zwolle", "#0057a8", 2.5],
    ["Excelsior Rotterdam", "Excelsior Rotterdam", "Rotterdam", "#e30613", 2.5],
    ["ADO Den Haag", "ADO Den Haag", "La Haye", "#007a33", 2.5],
    ["Willem II Tilburg", "Willem II", "Tilburg", "#e30613", 2.5],
    ["SC Cambuur Leeuwarden", "SC Cambuur", "Leeuwarden", "#ffd200", 2],
    ["Telstar", "Telstar", "IJmuiden", "#ffffff", 2],
  ]),
  ligue("scotland", "Scottish Premiership", "Écosse", [
    ["Celtic FC", "Celtic FC", "Glasgow", "#018749", 4],
    ["Rangers FC", "Rangers FC", "Glasgow", "#1b458f", 4],
    ["Heart of Midlothian FC", "Heart of Midlothian", "Édimbourg", "#5e1224", 3],
    ["Aberdeen FC", "Aberdeen FC", "Aberdeen", "#e30613", 3],
    ["Hibernian FC", "Hibernian FC", "Édimbourg", "#007a33", 3],
    ["Dundee United FC", "Dundee United", "Dundee", "#f26522", 2.5],
    ["Motherwell FC", "Motherwell FC", "Motherwell", "#f5a300", 2.5],
    ["St. Mirren FC", "St. Mirren", "Paisley", "#111111", 2.5],
    ["Kilmarnock FC", "Kilmarnock FC", "Kilmarnock", "#0057a8", 2.5],
    ["St. Johnstone FC", "St. Johnstone", "Perth", "#0057a8", 2],
    ["Dundee FC", "Dundee FC", "Dundee", "#00205b", 2],
    ["Falkirk FC", "Falkirk FC", "Falkirk", "#003da5", 2],
  ]),
  ligue("belgium", "Belgian League", "Belgique", [
    ["Brugge BZ", "Club Brugge", "Bruges", "#0057a8", 4],
    ["Anderlecht PW", "RSC Anderlecht", "Bruxelles", "#5b2d86", 3.5],
    ["Genk BW", "KRC Genk", "Genk", "#0057a8", 3.5],
    ["Saint-Gilles BG", "Union Saint-Gilloise", "Bruxelles", "#ffd200", 3.5],
    ["Gent BW", "KAA Gent", "Gand", "#0057a8", 3.5],
    ["Antwerp RW", "Royal Antwerp", "Anvers", "#e30613", 3.5],
    ["Liège RW", "Standard Liège", "Liège", "#e30613", 3],
    ["Charleroi ZW", "Sporting Charleroi", "Charleroi", "#111111", 3],
    ["Mechelen GR", "KV Mechelen", "Malines", "#ffd200", 3],
    ["Brugge GZ", "Cercle Brugge", "Bruges", "#007a33", 3],
    ["Waregem GR", "Zulte Waregem", "Waregem", "#e30613", 2.5],
    ["Kortrijk RW", "KV Kortrijk", "Courtrai", "#e30613", 2.5],
    ["Leuven WZRG", "OH Leuven", "Louvain", "#e30613", 2.5],
    ["Sint-Truiden GB", "Sint-Truiden VV", "Saint-Trond", "#ffd200", 2.5],
    ["Westerlo GB", "KVC Westerlo", "Westerlo", "#ffd200", 2.5],
    ["Beveren GB", "SK Beveren", "Beveren", "#ffd200", 2],
    ["Lommel GW", "Lommel SK", "Lommel", "#007a33", 2],
    ["La Louvière GW", "RAAL La Louvière", "La Louvière", "#007a33", 2],
  ]),
  ligue("turkey", "Trendyol Süper Lig", "Turquie", [
    ["Galatasaray SK", "Galatasaray", "Istanbul", "#fdb912", 4],
    ["Fenerbahçe SK", "Fenerbahçe", "Istanbul", "#ffed00", 4],
    ["Beşiktaş JK", "Beşiktaş", "Istanbul", "#111111", 4],
    ["Trabzonspor", "Trabzonspor", "Trabzon", "#7a1e2b", 3.5],
    ["RAMS Başakşehir FK", "İstanbul Başakşehir", "Istanbul", "#f26522", 3.5],
    ["Samsunspor", "Samsunspor", "Samsun", "#e30613", 3],
    ["Göztepe SK", "Göztepe", "Izmir", "#ffd200", 3],
    ["Corendon Alanyaspor", "Alanyaspor", "Alanya", "#f26522", 3],
    ["TÜMOSAN Konyaspor", "Konyaspor", "Konya", "#007a33", 3],
    ["Kasımpaşa SK", "Kasımpaşa", "Istanbul", "#0057a8", 3],
    ["Çaykur Rizespor", "Rizespor", "Rize", "#007a33", 3],
    ["Gaziantep FK", "Gaziantep FK", "Gaziantep", "#e30613", 2.5],
    ["Gençlerbirliği SK", "Gençlerbirliği", "Ankara", "#e30613", 2.5],
    ["ikas Eyüpspor", "Eyüpspor", "Istanbul", "#5b2d86", 2.5],
    ["Kocaelispor", "Kocaelispor", "İzmit", "#007a33", 2.5],
    ["Erzurumspor FK", "Erzurumspor FK", "Erzurum", "#0057a8", 2],
    ["Arca Çorum FK", "Çorum FK", "Çorum", "#e30613", 2],
    ["Amed SFK", "Amedspor", "Diyarbakır", "#007a33", 2],
  ]),
  ligue("brazil", "Brasileirão", "Brésil", [
    ["CR Flamengo", "CR Flamengo", "Rio de Janeiro", "#e30613", 4.5],
    ["SE Palmeiras", "SE Palmeiras", "São Paulo", "#006437", 4.5],
    ["Botafogo FR", "Botafogo FR", "Rio de Janeiro", "#111111", 4],
    ["São Paulo F.C.", "São Paulo FC", "São Paulo", "#e30613", 4],
    ["SC Corinthians Paulista", "SC Corinthians", "São Paulo", "#111111", 4],
    ["Fluminense FC", "Fluminense FC", "Rio de Janeiro", "#7a1226", 4],
    ["Cruzeiro EC", "Cruzeiro EC", "Belo Horizonte", "#0057a8", 4],
    ["Minas Gerais PB", "Atlético Mineiro", "Belo Horizonte", "#111111", 4],
    ["Grêmio FBPA", "Grêmio FBPA", "Porto Alegre", "#0093dd", 3.5],
    ["SC Internacional", "SC Internacional", "Porto Alegre", "#e30613", 3.5],
    ["EC Bahia", "EC Bahia", "Salvador", "#0057a8", 3.5],
    ["CR Vasco da Gama", "CR Vasco da Gama", "Rio de Janeiro", "#111111", 3.5],
    ["Santos FC", "Santos FC", "Santos", "#111111", 3.5],
    ["Red Bull Bragantino", "Red Bull Bragantino", "Bragança Paulista", "#e30613", 3.5],
    ["Athletico Paranaense", "Athletico Paranaense", "Curitiba", "#e30613", 3.5],
    ["EC Vitória", "EC Vitória", "Salvador", "#e30613", 3],
    ["Coritiba FBC", "Coritiba FBC", "Curitiba", "#007a33", 3],
    ["Chapecoense AF", "Chapecoense", "Chapecó", "#007a33", 2.5],
    ["Mirassol FC", "Mirassol FC", "Mirassol", "#ffd200", 2.5],
    ["Clube do Remo", "Clube do Remo", "Belém", "#00205b", 2],
  ]),
  ligue("argentina", "Argentine League", "Argentine", [
    ["CA River Plate", "CA River Plate", "Buenos Aires", "#e30613", 4.5],
    ["CA Boca Juniors", "CA Boca Juniors", "Buenos Aires", "#003da5", 4.5],
    ["Avellaneda AB", "Racing Club", "Avellaneda", "#6cb4e4", 4],
    ["Avellaneda R", "CA Independiente", "Avellaneda", "#e30613", 3.5],
    ["La Plata AB", "Estudiantes La Plata", "La Plata", "#e30613", 3.5],
    ["Buenos Aires RB", "CA San Lorenzo", "Buenos Aires", "#003da5", 3.5],
    ["La Paternal RB", "Argentinos Juniors", "Buenos Aires", "#e30613", 3.5],
    ["Liniers AB", "CA Vélez Sarsfield", "Buenos Aires", "#0057a8", 3.5],
    ["Rosario RN", "Newell's Old Boys", "Rosario", "#e30613", 3],
    ["Rosario AA", "Rosario Central", "Rosario", "#0057a8", 3],
    ["Parque Patricios R", "CA Huracán", "Buenos Aires", "#e30613", 3],
    ["Lanús M", "CA Lanús", "Lanús", "#7a1226", 3],
    ["Victoria AR", "CA Tigre", "Victoria", "#003da5", 3],
    ["Banfield VB", "CA Banfield", "Banfield", "#007a33", 3],
    ["Almagro AR", "", "Buenos Aires", "#0057a8", 2.5],
    ["Alberdi A", "CA Belgrano", "Córdoba", "#6cb4e4", 2.5],
    ["Santa Fe RB", "CA Colón", "Santa Fe", "#e30613", 2.5],
    ["Tucumán AB", "Atlético Tucumán", "San Miguel de Tucumán", "#6cb4e4", 2.5],
    ["Florencio Varela AV", "Defensa y Justicia", "Florencio Varela", "#007a33", 2.5],
    ["Rivadavia A", "Independiente Rivadavia", "Mendoza", "#003da5", 2.5],
    ["Alta Córdoba RB", "Instituto ACC", "Córdoba", "#e30613", 2.5],
    ["Junín V", "CA Sarmiento", "Junín", "#007a33", 2],
    ["Santiago del Estero BN", "CA Central Córdoba", "Santiago del Estero", "#111111", 2.5],
    ["Mendoza NB", "Godoy Cruz", "Mendoza", "#003da5", 2.5],
    ["Córdoba AB", "Talleres Córdoba", "Córdoba", "#003da5", 3],
    ["Nueva Pompeya NB", "", "Buenos Aires", "#111111", 2],
    ["Vicente López M", "CA Platense", "Vicente López", "#6b3a1f", 2.5],
    ["Barracas RB", "Barracas Central", "Buenos Aires", "#e30613", 2],
    ["Río Cuarto AB", "Estudiantes Río Cuarto", "Río Cuarto", "#6cb4e4", 2],
    ["Mar del Plata VA", "Aldosivi", "Mar del Plata", "#007a33", 2],
  ]),
  ligue("american", "American League", "États-Unis / Canada (MLS)", [
    ["Miami BP", "Inter Miami CF", "Miami", "#f5b6cd", 4],
    ["Los Angeles BY", "Los Angeles FC", "Los Angeles", "#111111", 4],
    ["Los Angeles WBY", "LA Galaxy", "Los Angeles", "#00245d", 3.5],
    ["Seattle GB", "Seattle Sounders FC", "Seattle", "#5d9732", 3.5],
    ["Columbus BY", "Columbus Crew", "Columbus", "#fff200", 3.5],
    ["Cincinnati OB", "FC Cincinnati", "Cincinnati", "#f26522", 3.5],
    ["Philadelphia BY", "Philadelphia Union", "Philadelphie", "#00205b", 3.5],
    ["New York City B", "New York City FC", "New York", "#6cabdd", 3.5],
    ["Orlando PW", "Orlando City SC", "Orlando", "#5b2d86", 3.5],
    ["Atlanta RB", "Atlanta United FC", "Atlanta", "#a6192e", 3.5],
    ["Vancouver BW", "Vancouver Whitecaps FC", "Vancouver", "#00245d", 3.5],
    ["San Diego BW", "San Diego FC", "San Diego", "#003da5", 3.5],
    ["Portland GW", "Portland Timbers", "Portland", "#004812", 3],
    ["Minnesota GB", "Minnesota United FC", "Saint Paul", "#6cabdd", 3],
    ["Houston O", "Houston Dynamo FC", "Houston", "#f26522", 3],
    ["Salt Lake RB", "Real Salt Lake", "Sandy", "#a6192e", 3],
    ["Charlotte BBGW", "Charlotte FC", "Charlotte", "#1a85c8", 3],
    ["Nashville YB", "Nashville SC", "Nashville", "#ece83a", 3],
    ["New York WR", "New York Red Bulls", "New York", "#ed1e36", 3],
    ["Kansas City BW", "Sporting Kansas City", "Kansas City", "#93b1d7", 3],
    ["Austin GB", "Austin FC", "Austin", "#00b140", 3],
    ["St. Louis PB", "St. Louis City SC", "Saint-Louis", "#da291c", 3],
    ["Dallas RW", "FC Dallas", "Frisco", "#bf0d3e", 3],
    ["Chicago RW", "Chicago Fire FC", "Chicago", "#c8102e", 2.5],
    ["Colorado BB", "Colorado Rapids", "Commerce City", "#862633", 2.5],
    ["Toronto RW", "Toronto FC", "Toronto", "#e30613", 2.5],
    ["Montreal BWB", "CF Montréal", "Montréal", "#003da5", 2.5],
    ["New England BW", "New England Revolution", "Foxborough", "#00245d", 2.5],
    ["San Jose BB", "San Jose Earthquakes", "San José", "#0051ba", 2.5],
    ["Washington D.C. BR", "D.C. United", "Washington", "#e30613", 2.5],
  ]),
  ligue("japan", "2026/27 MEIJI YASUDA J1 LEAGUE", "Japon", [
    ["Vissel Kobe", "Vissel Kobe", "Kobe", "#a6192e", 4],
    ["Kashima Antlers", "Kashima Antlers", "Kashima", "#b51f2d", 4],
    ["Sanfrecce Hiroshima", "Sanfrecce Hiroshima", "Hiroshima", "#5b2d86", 4],
    ["Kawasaki Frontale", "Kawasaki Frontale", "Kawasaki", "#00a0e9", 4],
    ["Urawa Reds", "Urawa Red Diamonds", "Saitama", "#e60012", 3.5],
    ["Yokohama F. Marinos", "Yokohama F. Marinos", "Yokohama", "#003da5", 3.5],
    ["FC Machida Zelvia", "FC Machida Zelvia", "Machida", "#003da5", 3.5],
    ["Kashiwa Reysol", "Kashiwa Reysol", "Kashiwa", "#fff200", 3.5],
    ["Kyoto Sanga F.C.", "Kyoto Sanga FC", "Kyoto", "#5b2d86", 3.5],
    ["Gamba Osaka", "Gamba Osaka", "Suita", "#0057a8", 3.5],
    ["Cerezo Osaka", "Cerezo Osaka", "Osaka", "#e6007e", 3.5],
    ["FC TOKYO", "FC Tokyo", "Tokyo", "#003da5", 3.5],
    ["Nagoya Grampus", "Nagoya Grampus", "Nagoya", "#e60012", 3],
    ["Tokyo Verdy", "Tokyo Verdy", "Tokyo", "#007a33", 3],
    ["Avispa Fukuoka", "Avispa Fukuoka", "Fukuoka", "#003da5", 3],
    ["Shimizu S-Pulse", "Shimizu S-Pulse", "Shizuoka", "#f26522", 3],
    ["JEF United Chiba", "JEF United Chiba", "Chiba", "#fff200", 2.5],
    ["Fagiano Okayama", "Fagiano Okayama", "Okayama", "#a6192e", 2.5],
    ["Mito Hollyhock", "Mito HollyHock", "Mito", "#003da5", 2],
    ["V-Varen Nagasaki", "V-Varen Nagasaki", "Nagasaki", "#003da5", 2.5],
  ]),
  ligue("korea", "Korean League", "Corée du Sud", [
    ["Jeonju G", "Jeonbuk Hyundai Motors", "Jeonju", "#007a33", 4],
    ["Ulsan B", "Ulsan HD FC", "Ulsan", "#0057a8", 4],
    ["Pohang RB", "Pohang Steelers", "Pohang", "#e30613", 3.5],
    ["Seoul BR", "FC Seoul", "Séoul", "#b51f2d", 3.5],
    ["Gimcheon RW", "Gimcheon Sangmu", "Gimcheon", "#e30613", 3.5],
    ["Gangwon O", "Gangwon FC", "Gangneung", "#f26522", 3],
    ["Daejeon RGW", "Daejeon Hana Citizen", "Daejeon", "#007a33", 3],
    ["Gwangju Y", "Gwangju FC", "Gwangju", "#fff200", 3],
    ["Incheon BB", "Incheon United", "Incheon", "#003da5", 3],
    ["Jeju O", "Jeju United", "Jeju", "#f26522", 2.5],
    ["Anyang P", "FC Anyang", "Anyang", "#5b2d86", 2.5],
    ["Bucheon RW", "Bucheon FC 1995", "Bucheon", "#e30613", 2],
  ]),
];

const sansAccents = (s) =>
  String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export function findLeague(leagueId) {
  return LEAGUES.find((l) => l.id === leagueId) || null;
}

export function findClub(leagueId, clubId) {
  const league = findLeague(leagueId);
  if (!league) return null;
  const club = league.clubs.find((c) => c.id === clubId);
  return club ? { league, club } : null;
}

export function totalClubs() {
  return LEAGUES.reduce((n, l) => n + l.clubs.length, 0);
}

// Recherche par nom eFootball, nom réel, alias ou ville (accents ignorés).
export function searchClubs(query, limit = 8) {
  const q = sansAccents(query).trim();
  if (q.length < 2) return [];
  const results = [];
  for (const league of LEAGUES) {
    for (const club of league.clubs) {
      const hay = sansAccents(`${club.nom} ${club.nomReel} ${club.alias} ${club.ville} ${league.nom} ${league.pays}`);
      if (hay.includes(q)) results.push({ league, club });
      if (results.length >= limit) return results;
    }
  }
  return results;
}

export function starsLabel(force) {
  const full = Math.floor(force);
  const half = force - full >= 0.5;
  return "★".repeat(full) + (half ? "½" : "") + "☆".repeat(Math.max(0, 5 - full - (half ? 1 : 0)));
}
