// iFutiball — navigation horizontale façon Football Manager
// (refonte demandée par Dawells, 2026-12-22). Module pur, sans DOM :
// il décrit les rubriques et leurs sous-catégories, et app.js le rend.
//
// Règle « Bientôt disponible » : un item sans `route`, ou dont la route
// n'existe pas dans le routeur d'app.js, est automatiquement affiché
// avec le badge « Bientôt disponible » et ouvre l'écran d'attente.
// Un item dont la route existe est fonctionnel, jamais badgé.
// Détection automatique : si un écran est ajouté au routeur plus tard
// et référencé ici, le badge disparaît tout seul.
export const NAV_SECTIONS = [
  {
    id: "accueil", label: "Accueil", icon: "🏠",
    items: [
      { label: "Tableau de bord", icon: "📋", route: "accueil", desc: "Ta carrière en un coup d'œil" },
      { label: "Statistiques", icon: "📊", route: "stats", desc: "Victoires, buts, série en cours" },
      { label: "Classement", icon: "🏆", route: "monde", desc: "Ta position et les autres championnats" },
      { label: "Actualités importantes", icon: "📰", route: "presse", desc: "Presse, direction et supporters" },
      { label: "Notifications & décisions", icon: "🔔", route: "presse", desc: "Rumeurs et décisions qui t'attendent" },
    ],
  },
  {
    id: "equipe", label: "Équipe", icon: "👥",
    items: [
      { label: "Mon effectif", icon: "👥", route: "mon-effectif", desc: "Tes joueurs, tes recrues, ta collection" },
      { label: "Joueurs", icon: "👟", route: "joueurs", desc: "Effectifs Europe 2026/27, postes et dossards" },
      { label: "Entraîneurs", icon: "🧠", route: "entraineurs", desc: "Les coachs du jeu, par parcours" },
      { label: "Mon manager personnalisé", icon: "⭐", route: "manager-personnalise", desc: "Créer un manager verrouillé, avec portrait local" },
      { label: "Vestiaire", icon: "🗳️", route: "vestiaire", desc: "Jalousie, votes, identité d'entraîneur" },
      { label: "Capitaine, préféré & tireurs", icon: "©️", route: "vestiaire", param: "role-captain", desc: "Tes choix dans le vestiaire" },
      { label: "Numéros de maillot", icon: "👕", route: "vestiaire", param: "dossards-list", desc: "Dossards et vrai 23" },
      { label: "Tactiques & stratégies", icon: "♟️", soon: true, desc: "Ton plan de jeu, formation par formation" },
      { label: "Centre de formation", icon: "🌱", soon: true, desc: "Tes jeunes, de la formation à l'équipe première" },
    ],
  },
  {
    id: "competitions", label: "Compétitions", icon: "🏆",
    items: [
      { label: "Mon calendrier", icon: "📅", route: "calendrier", desc: "Tes matchs, tes résultats" },
      { label: "Ligues eFootball", icon: "🏆", route: "ligues", desc: "Les clubs du jeu, faux noms compris" },
      { label: "Classements & coupes", icon: "📊", route: "monde", desc: "Championnats et coupes simulés" },
      { label: "Tirages & Europe", icon: "🎲", route: "tirage", desc: "Cérémonies de tirages et résultats" },
      { label: "Résultats", icon: "⚽", route: "calendrier", desc: "Scores saisis et scores révélés" },
      { label: "Bilan de saison", icon: "🏁", route: "bilan-saison", desc: "Champions, montées et descentes" },
    ],
  },
  {
    id: "mercato", label: "Mercato", icon: "🔁",
    items: [
      { label: "Transferts & recrutements", icon: "🔁", route: "mercato", desc: "Marché, cibles, collection, négociations" },
      { label: "Offres & départs", icon: "📨", route: "mercato", desc: "Offres reçues pour tes joueurs" },
      { label: "Fenêtres & historique", icon: "🧾", route: "mercato", desc: "Mi-saison, fin de saison, transactions" },
      { label: "Mon effectif", icon: "👥", route: "mon-effectif", desc: "L'effectif que tu construis" },
      { label: "Contrats & marché des entraîneurs", icon: "📝", route: "vestiaire", desc: "Ton contrat, les clubs qui te veulent" },
      { label: "Finances détaillées du club", icon: "💶", soon: true, desc: "Billetterie, salaires et budget en détail" },
    ],
  },
  {
    id: "monde", label: "Monde", icon: "🌍",
    items: [
      { label: "Monde vivant", icon: "🌍", route: "monde", desc: "Classements, coupes, Europe, nouvelles" },
      { label: "Sélections nationales", icon: "🏳️", route: "monde", param: "selections", desc: "Tes sélectionnés et les tournois" },
      { label: "Coupes internationales", icon: "🎲", route: "tirage", desc: "Tirages et résultats internationaux" },
      { label: "Europe", icon: "⭐", route: "tirage", desc: "Ligue des champions, Europa, Conférence" },
      { label: "Ligues eFootball", icon: "🏆", route: "ligues", desc: "Tous les championnats du jeu" },
    ],
  },
  {
    id: "recompenses", label: "Récompenses", icon: "🎖️",
    items: [
      { label: "Cérémonie du mois", icon: "🎉", route: "ceremonie", desc: "Vote à 5 voix, lauréats du mois" },
      { label: "Joueur, buteur, jeune & entraîneur du mois", icon: "🏅", route: "ceremonie", desc: "Top 20 buteurs et passeurs vivants" },
      { label: "Ballon d'Or", icon: "🏆", route: "ballon-or", desc: "Grande cérémonie de fin de saison" },
      { label: "Récompenses de fin de saison", icon: "🎖️", route: "ballon-or", desc: "Équipe, coach et joueurs de l'année" },
      { label: "Palmarès personnel", icon: "🏛️", route: "palmares", desc: "Tes ligues eFootball, coupes simulées et distinctions" },
      { label: "Bilan de saison", icon: "🏁", route: "bilan-saison", desc: "Le palmarès de la saison" },
    ],
  },
  {
    id: "actualites", label: "Actualités", icon: "📰",
    items: [
      { label: "Presse & rumeurs", icon: "📰", route: "presse", desc: "21 médias, ragots et crédibilité" },
      { label: "Conférences", icon: "🎙️", route: "presse", desc: "Avant et après chaque match" },
      { label: "Direction & objectifs", icon: "🏛️", route: "presse", desc: "Objectifs par bloc de 5 matchs" },
      { label: "Supporters & réseaux", icon: "📣", route: "presse", desc: "Les fans réagissent en direct" },
      { label: "Missions de la direction", icon: "🎯", route: "missions", desc: "Confiance et objectifs de saison" },
    ],
  },
  {
    id: "plus", label: "Plus", icon: "➕",
    items: [
      { label: "Missions", icon: "🎯", route: "missions", desc: "Les objectifs de la direction" },
      { label: "Nouvelle carrière", icon: "⚽", route: "nouvelle", desc: "Créer ou recommencer une carrière" },
      { label: "Statistiques", icon: "📊", route: "stats", desc: "Ton bilan chiffré" },
      { label: "Réglages", icon: "⚙️", route: "reglages", desc: "Exporter, importer, supprimer" },
      { label: "Informations sur la carrière", icon: "📋", route: "accueil", desc: "Résumé de ta carrière" },
      { label: "Palmarès personnel de l'entraîneur", icon: "🏛️", route: "palmares", desc: "Tes titres, saison après saison" },
      { label: "Soutenir iFutiball", icon: "⭐", route: "soutenir", desc: "Garder le jeu gratuit et le faire grandir" },
      { label: "Paramètres avancés", icon: "🛠️", soon: true, desc: "Réglages fins du jeu" },
    ],
  },
];

// Un item est « bientôt disponible » s'il est marqué soon OU si sa
// route n'existe pas dans le routeur (détection automatique).
export function navItemIsSoon(item, functionalRoutes) {
  if (!item) return true;
  if (item.soon) return true;
  if (!item.route) return true;
  if (functionalRoutes && !functionalRoutes.has(item.route)) return true;
  return false;
}

export function navComingSoonItems(functionalRoutes) {
  const out = [];
  for (const section of NAV_SECTIONS) {
    for (const item of section.items) {
      if (navItemIsSoon(item, functionalRoutes)) {
        out.push({ section: section.id, sectionLabel: section.label, ...item });
      }
    }
  }
  return out;
}

// Rubrique active pour une route donnée. Certaines routes vivent dans
// plusieurs rubriques (vestiaire, mercato…) : la première rubrique
// « propriétaire » ci-dessous tranche, pour un indicateur stable.
const ROUTE_SECTION = {
  accueil: "accueil", stats: "accueil", nouvelle: "plus",
  "mon-effectif": "equipe", joueurs: "equipe", entraineurs: "equipe",
  vestiaire: "equipe", effectif: "equipe", "manager-personnalise": "equipe",
  calendrier: "competitions", ligues: "competitions",
  "bilan-saison": "competitions", tirage: "competitions",
  mercato: "mercato", monde: "monde",
  ceremonie: "recompenses", "ballon-or": "recompenses",
  presse: "actualites", missions: "actualites", reglages: "plus",
  palmares: "plus", soutenir: "plus",
};
export function navSectionForRoute(route, param) {
  if (route === "monde" && param === "selections") return "monde";
  return ROUTE_SECTION[route] || "accueil";
}

export function navItemHref(item) {
  // Un item « bientôt disponible » n'a pas de route : ne jamais
  // produire « #/undefined » si un rendu l'utilise comme lien.
  if (!item || !item.route) return "#/accueil";
  return `#/${item.route}${item.param ? `?${item.param}` : ""}`;
}
