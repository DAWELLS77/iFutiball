// iFutiball — navigation en 8 rubriques (refonte visuelle 2026-12-23 :
// Dawells trouvait les écrans brouillon, trop chargés en texte et trop
// « copie Football Manager »). Module pur, sans DOM : il décrit les
// rubriques et leurs sous-catégories, app.js le rend, app.css le style
// (barre sobre, actif au trait or, sous-catégories en cartes).
// Libellés et descriptions volontairement courts : une carte, une idée.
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
      { label: "Statistiques", icon: "📊", route: "stats", desc: "Victoires, buts, série" },
      { label: "Classement", icon: "🏆", route: "monde", param: "classement", desc: "Ta ligue en scores réels" },
      { label: "Actualités", icon: "📰", route: "presse", param: "fil", desc: "Presse, direction, supporters" },
      { label: "Décisions", icon: "🔔", route: "presse", param: "decisions", desc: "Ce qui attend ta décision" },
    ],
  },
  {
    id: "equipe", label: "Équipe", icon: "👥",
    items: [
      { label: "Mon effectif", icon: "👥", route: "mon-effectif", desc: "Tes joueurs, ta collection" },
      { label: "Joueurs", icon: "👟", route: "joueurs", desc: "Effectifs Europe 2026/27" },
      { label: "Entraîneurs", icon: "🧠", route: "entraineurs", desc: "Les coachs du jeu" },
      { label: "Mon manager", icon: "⭐", route: "manager-personnalise", desc: "Ton manager verrouillé" },
      { label: "Vestiaire", icon: "🗳️", route: "vestiaire", desc: "Jalousie, votes, identité" },
      { label: "Capitaine & tireurs", icon: "©️", route: "vestiaire", param: "role-captain", desc: "Tes choix du vestiaire" },
      { label: "Numéros de maillot", icon: "👕", route: "vestiaire", param: "dossards-list", desc: "Dossards, vrai 23" },
      { label: "Tactiques & stratégies", icon: "♟️", soon: true, desc: "Ton plan de jeu" },
      { label: "Centre de formation", icon: "🌱", soon: true, desc: "Tes jeunes en formation" },
    ],
  },
  {
    id: "competitions", label: "Compétitions", icon: "🏆",
    items: [
      { label: "Mon calendrier", icon: "📅", route: "calendrier", desc: "Tes matchs, tes résultats" },
      { label: "Ligues eFootball", icon: "🏆", route: "ligues", desc: "Les clubs du jeu" },
      { label: "Classements & coupes", icon: "📊", route: "monde", param: "coupes", desc: "Coupes simulées, ta ligue réelle" },
      { label: "Tirages & Europe", icon: "🎲", route: "tirage", desc: "Tirages et résultats" },
      { label: "Résultats", icon: "⚽", route: "calendrier", desc: "Tes scores saisis" },
      { label: "Bilan de saison", icon: "🏁", route: "bilan-saison", desc: "Champions, montées, descentes" },
    ],
  },
  {
    id: "mercato", label: "Mercato", icon: "🔁",
    items: [
      { label: "Transferts", icon: "🔁", route: "mercato", desc: "Marché, cibles, négociations" },
      { label: "Offres & départs", icon: "📨", route: "mercato", param: "offres", desc: "Offres pour tes joueurs" },
      { label: "Fenêtres & historique", icon: "🧾", route: "mercato", param: "historique", desc: "Fenêtres et transactions" },
      { label: "Mon effectif", icon: "👥", route: "mon-effectif", desc: "L'effectif que tu construis" },
      { label: "Contrats entraîneurs", icon: "📝", route: "vestiaire", desc: "Ton contrat, tes prétendants" },
      { label: "Finances détaillées du club", icon: "💶", soon: true, desc: "Budget du club en détail" },
    ],
  },
  {
    id: "monde", label: "Monde", icon: "🌍",
    items: [
      { label: "Monde vivant", icon: "🌍", route: "monde", param: "classement", desc: "Ta ligue réelle, reste simulé" },
      { label: "Sélections", icon: "🏳️", route: "monde", param: "selections", desc: "Tes sélectionnés, les tournois" },
      { label: "Coupes internationales", icon: "🎲", route: "tirage", desc: "Tirages internationaux" },
      { label: "Europe", icon: "⭐", route: "tirage", desc: "Champions, Europa, Conférence" },
      { label: "Ligues eFootball", icon: "🏆", route: "ligues", desc: "Tous les championnats" },
    ],
  },
  {
    id: "recompenses", label: "Récompenses", icon: "🎖️",
    items: [
      { label: "Cérémonie du mois", icon: "🎉", route: "ceremonie", desc: "Lauréats du mois" },
      { label: "Joueur du mois", icon: "🏅", route: "monde", param: "buteurs", desc: "Top 20 réel modifiable" },
      { label: "Ballon d'Or", icon: "🏆", route: "ballon-or", desc: "La grande cérémonie" },
      { label: "Fin de saison", icon: "🎖️", route: "ballon-or", desc: "Équipe et joueurs de l'année" },
      { label: "Palmarès", icon: "🏛️", route: "palmares", desc: "Tes titres, saison après saison" },
      { label: "Bilan de saison", icon: "🏁", route: "bilan-saison", desc: "Le palmarès de la saison" },
    ],
  },
  {
    id: "actualites", label: "Actualités", icon: "📰",
    items: [
      { label: "Presse & rumeurs", icon: "📰", route: "presse", param: "fil", desc: "21 médias, ragots, crédibilité" },
      { label: "Conférences", icon: "🎙️", route: "presse", param: "conferences", desc: "Avant et après les matchs" },
      { label: "Direction & objectifs", icon: "🏛️", route: "presse", param: "direction", desc: "Objectifs par bloc de 5" },
      { label: "Supporters", icon: "📣", route: "presse", param: "fans", desc: "Les fans en direct" },
      { label: "Missions", icon: "🎯", route: "missions", desc: "Confiance, objectifs" },
    ],
  },
  {
    id: "plus", label: "Plus", icon: "➕",
    items: [
      { label: "Réglages", icon: "⚙️", route: "reglages", desc: "Guide, exporter, importer" },
      { label: "Nouvelle carrière", icon: "⚽", route: "nouvelle", desc: "Créer, recommencer" },
      { label: "Palmarès", icon: "🏛️", route: "palmares", desc: "Tes titres, saison après saison" },
      { label: "Soutenir iFutiball", icon: "⭐", route: "soutenir", desc: "Garder le jeu gratuit" },
      { label: "Missions", icon: "🎯", route: "missions", desc: "Objectifs de la direction" },
      { label: "Statistiques", icon: "📊", route: "stats", desc: "Ton bilan chiffré" },
      { label: "Ma carrière", icon: "📋", route: "accueil", desc: "Résumé de ta carrière" },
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

// Écran d'entrée quand on tape une autre rubrique : le premier
// item fonctionnel APPARTENANT à cette rubrique. Correctif v41
// (Dawells : « le menu Plus ne marche plus ») : avant, on prenait
// le premier item tout court ; pour Plus c'était Missions, dont la
// rubrique propriétaire est Actualités, donc Plus ne devenait
// jamais la rubrique active et son panneau ne s'ouvrait jamais.
export function navSectionEntryItem(section, functionalRoutes) {
  if (!section) return null;
  const functional = section.items.filter(
    (it) => !navItemIsSoon(it, functionalRoutes));
  return functional.find(
    (it) => navSectionForRoute(it.route, it.param) === section.id)
    || functional[0] || null;
}
