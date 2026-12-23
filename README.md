# iFutiball — Master League

Ta Master League sur mobile, construite étape par étape.

**Joueurs volontaires (v34, 2026-12-22)** : parcours de la mort =
volontaires seulement ; route périlleuse = choix explicite entre
ÉQUIPE AUTHENTIQUE et ÉQUIPE AVEC JOUEURS VOLONTAIRES. Construction
d'équipe sans prix de transfert avec des joueurs de 2nd classe de la
base (6 711 éligibles sur 7 385 : valeur sous 40 M€ avec profil de
situation, jeune de grand club encore 2nd classe type Baldé,
vétéran, championnat secondaire/D2 ; jamais les grands grands type
Mbappé ou Bellingham). Écran de sélection avec recherche, filtres
poste/âge/club/valeur/profil, cartes avec portrait et raison
d'éligibilité, 23 maximum, 1 ou 2 gardiens, compteurs par ligne et
avertissements de base saine. Chaque joueur reçoit une seule demande
avec contrat (salaire promis, années, promesse de temps de jeu/rôle)
et accepte ou refuse selon sa situation ; un refus est définitif en
volontaire pour cette carrière, le joueur ne reste accessible que sur
le marché des transferts. Après la première saison, chaque volontaire
négocie pour rester : acceptation, contre-proposition ou départ libre.

**Mise à jour + données partageables (v31, 2026-12-22)** : bouton
« Vérifier et mettre à jour » dans les Réglages (version et cache
affichés, vérification forcée quand une version ne veut pas
apparaître, application propre sans jamais effacer les données).
Export d'un seul fichier partageable (partage natif Android ou
téléchargement) : carrière, collection, managers créés avec
portraits, portraits personnalisés, préférences locales. Format
versionné avec migrations douces, contrôle d'intégrité et aperçu
avant import ; les anciens exports restent importables, un fichier
d'une version future ou corrompu est refusé avec un message clair.

**Palmarès personnel du manager (v30, 2026-12-22)** : écran dédié
(Plus → Palmarès personnel de l'entraîneur, aussi dans Récompenses et
en accès rapide du tableau de bord), remplaçant l'ancien item
« Bientôt disponible » — le badge disparaît automatiquement. Ligues
gagnées avec le moteur eFootball clairement séparées des coupes et
de l'Europe gagnées en simulation iFutiball, finales perdues,
distinctions personnelles (entraîneur du mois/de l'année, missions
accomplies archivées, objectifs de bloc), joueurs distingués, joueurs
champions avec leur sélection, records personnels depuis les
résultats saisis, frise de carrière saison par saison et clubs
dirigés. Chaque bilan historise désormais instantané du club,
classement, points, stats eFootball et finalistes : attribution
exacte même après un changement de club.

**Manager incarné + manager personnalisé (v29, 2026-12-22)** : à la
création, on ne tape plus un nom. On choisit un des 64 managers réels
de la base ou on crée son manager personnalisé avec les mêmes options
(nom, nationalité, parcours, formation, styles eFootball, philosophie,
profil terrain, style hors terrain, réputation, club actuel, portrait
local). Le manager créé passe par un récapitulatif et une confirmation
claire, puis il est définitivement verrouillé : impossible à modifier,
seulement effaçable avec code. Il rejoint la liste des managers
choisissables au même niveau que les 64. Formation, styles,
philosophie et profils du manager choisi sont automatiques ; le joueur
ajoute sa sous-tactique et sa sous-philosophie, choisit son parcours
après le manager, et le club est pré-rempli sur le club actuel quand
il est connu. Tout effacement ou remplacement destructif demande un
code aléatoire de 4 chiffres affiché en bas, sans indice, à recopier.

**Nouveau logo + nom droit (v28, 2026-12-22)** : nouveau blason
bleu nuit/or de Dawells (couronne dorée, entraîneur, tableau
tactique, ballon doré) intégré partout (en-tête, accueil,
chargement, favicon, icônes PWA, feuille Bientôt disponible) ;
le nom iFutiball en haut de l'app est écrit droit, plus en
italique couché. Aucun système de jeu modifié.

**Refonte FM (v27, 2026-12-22)** : navigation horizontale façon
Football Manager (Accueil, Équipe, Compétitions, Mercato, Monde,
Récompenses, Actualités, Plus) remplaçant le menu vertical, tableau
de bord centre de contrôle (prochain match, dernier résultat,
classement, forme, alertes, objectifs, mercato), système
« Bientôt disponible » automatique pour les rubriques futures
(tactiques, centre de formation, finances détaillées, palmarès
personnel, paramètres avancés) — jamais de badge sur une
fonctionnalité existante. Aucun système de jeu modifié.

**Identité premium (v25, 2026-12-22)** : logo officiel de Dawells
(blason bleu nuit/jaune, couronne, entraîneur devant son tableau
tactique) intégré en icônes PWA, favicon, en-tête, accueil et écran
de chargement personnalisé. Palette officielle globale : bleu nuit
#071426 dominant, jaune signature #FFD600 en accent (boutons
principaux, section active, récompenses), bleu électrique #087BFF en
secondaire. Design system unique (cartes bleu profond, boutons,
navigation à indicateur jaune), animations légères
transform/opacity 120-600 ms, `prefers-reduced-motion` respecté.
Aucun système de jeu modifié.

**Étape 1** : interface mobile aux couleurs eFootball, création de carrière,
sauvegarde automatique (IndexedDB + export/import JSON), calendrier personnel
(ajoute tes matchs, rien que les tiens), saisie facile des résultats et
statistiques simples.

**Étape 2** : les ligues présentes dans eFootball par défaut (15 ligues,
292 clubs) avec les noms affichés dans le jeu — noms réels sous licence,
faux noms Konami sinon (Manchester City = « Manchester B », Real Madrid =
« Madrid Chamartin B », Inter Miami = « Miami BP »…). Écran « Ligues »,
choix du club à la création de carrière (le club libre reste possible),
adversaire choisi dans la liste des clubs lors de l'ajout d'un match.
Données dans `js/data-leagues.js`, faciles à corriger. La force en étoiles
est une estimation pour le futur moteur de match, pas une note officielle
Konami. Note : eFootball n'a pas de ligue allemande ; les clubs allemands
présents dans le jeu sont assemblés en une ligue, et 5 noms allemands
restent à vérifier dans le jeu.

**Étape 3** : iFutiball représente la direction — missions de saison et
jauge de confiance. 4 parcours de carrière (ancienne légende, ancien pro,
ancien du staff, génie absolu), 64 entraîneurs réels du jeu classés selon
leur vrai parcours, formation et style verrouillés.

**Étape 4** : les 6 deuxièmes divisions réellement présentes dans
eFootball (English 2nd Division, Spanish 2nd Division, Italian 2nd
Division, Ligue 2 BKT, Brazilian 2nd Division, J2 League — 124 clubs),
et les logos officiels des clubs (416 sur 416, atlas WebP hébergé dans le
dépôt, repli sur écusson généré si un logo ne charge pas).

**Étape 5** : les portraits des 64 entraîneurs, affichés dans l'écran
Entraîneurs, au choix de l'entraîneur (création de carrière et missions)
et sur la carte entraîneur de l'accueil. Atlas WebP hébergé dans le dépôt
(`js/data-coach-portraits.js`), repli sur l'avatar initiales+couleur si
l'atlas ne charge pas.

**Étape 6** : la base joueurs des clubs essentiels en Europe (14 ligues,
264 clubs, saison 2026/27) — poste principal, sous-postes possibles, âge
et dossard et petit portrait pour chaque joueur. Écran « Joueurs »
(recherche et filtres par poste/ligue/club), effectif consultable
depuis chaque club européen, fiche joueur, et option pour mettre son
propre portrait sur un joueur (stocké sur l'appareil, inclus dans
l'export de carrière). Données et atlas de portraits chargés
paresseusement, ligue par ligue, pour garder l'ouverture de l'app
légère. Les autres continents viendront plus tard.

**Étape 7** : le vrai mercato, absent de My League. Budget pour
chaque club selon sa force et sa
division, fenêtres de transfert à la mi-saison (matchs 10 à 14 joués)
et en fin de saison (dès 20 matchs, jusqu'à la clôture de saison),
négociation dure selon le joueur (prix demandé, contre-propositions,
ruptures, stars qui refusent les petits projets), staff technique qui
dit quel poste renforcer avec cibles suggérées, priorité de la
direction liée aux missions, scénarios propriétaire et attentes des
fans (jauge fans), offres reçues de clubs IA, vente de tes joueurs,
recrutement depuis ta propre collection eFootball (signature à 20 %
de la valeur), historique des transferts et clôture de saison
(enveloppe de la direction, missions renouvelées, joueurs +1 an).

**Étape 8** : le monde vivant, en euros. Toute la monnaie de transfert
passe en euros affichés façon football réel (150 M€, 12,5 M€) :
budgets et prix recalibrés (un géant tourne autour de 250 M€ de
budget, une star mondiale se négocie autour de 180-220 M€), anciennes
carrières converties sans perte. Les autres championnats jouent en
même temps que ta carrière : chaque résultat saisi fait avancer le
monde d'une journée, classements D1 + D2 consultables. Correction
Dawells 2026-12-23 : ton championnat n'est jamais simulé — après ton
match, tu saisis les vrais scores de toute la journée (Monde →
Classement), les scores manquants restent « score réel à saisir »,
les anciens scores simulés sont marqués et remplaçables, et le
classement de ta ligue n'est modifiable qu'à mi-saison (10 matchs)
et en fin de saison (20 matchs). Les 1res et 2es divisions sont liées
(Angleterre, Espagne, Italie, France, Brésil, Japon) : montées et
descentes en fin de saison, avec écran d'ajustement pour modifier les
équipes qui montent dans ton championnat avant de valider la nouvelle
saison ; les compositions évoluent et sont sauvegardées. Coupes
nationales européennes, Ligue des Champions, Europa League et
Conférence League créées et simulées selon la force et la forme des
équipes, y compris les coupes où ton club participe ; ton propre
match de coupe joué dans eFootball compte avec ton score saisi.
Qualifications européennes selon le classement de la saison
précédente (réel pour ta ligue, simulé pour les autres). Quatre scénarios de départ de carrière au choix :
normal (job normal, club qui cherchait un entraîneur), périlleux (le
club est dans la merde : budget réduit, crise, missions de survie),
de la mort (club détruit, bilan imminent : budget quasi nul, ventes
forcées possibles, sauvetage), défi (le club rêve d'un trophée précis :
objectif imposé, budget adapté, pression). Équipes nationales créées
mais inutilisables : trêves FIFA (septembre, octobre, novembre, mars,
juin) et compétitions internationales simulées aux dates de leur
calendrier (Coupe du Monde, Euro, Copa América, Coupe d'Afrique des
Nations, Coupe d'Asie, Gold Cup, Ligue des Nations). Tes sélectionnés
sont indisponibles pendant la fenêtre ou le tournoi — pénalisant
surtout si ton petit club joue un amical ou un autre match pendant que
les sélections sont parties — et reviennent contents ou fâchés selon
les résultats de leur équipe nationale : humeur visible, effet léger
et temporaire sur le moral du vestiaire, les fans et la confiance,
fatigue et petit risque de blessure. Vrais logos des compétitions
(21 ligues, coupes nationales, Europe, internationales) en atlas
chargé paresseusement, repli badge généré si un logo manque. Vrai
palmarès des grands clubs européens essentiels (59 clubs, chiffres
vérifiés fin de saison 2025-26 : championnat, coupe nationale, LDC,
Europa, Conférence) affiché avec les logos des compétitions — ex.
Real Madrid [logo LDC] ×15, [logo Liga] ×36 — et les trophées gagnés
pendant la carrière s'ajoutent au palmarès du club au fil des saisons
simulées.

**Étape 9** : correction des défauts et polish. Logos Europa League et
Conférence League (et autres wordmarks sombres) éclaircis pour le fond
noir, logos de palmarès agrandis. Plus de redirection silencieuse sans
carrière : Mercato, Monde vivant, Missions, Mon effectif, Calendrier et
Statistiques expliquent « Crée d'abord une carrière » avec bouton direct.
Re-rendus qui préservent le défilement et le menu, recherche des ligues
sans perdre le clavier, badges de forme et de mission à la bonne taille,
classements lisibles sur mobile, feuille fermable au bouton ✕ et à la
touche Échap, double signature de recrue impossible au mercato.

**Étape 10** : vestiaire vivant et politique du club. Buteurs adverses
saisis à la fin du match : le compteur du joueur qui marque contre nous
s'actualise tout de suite dans le classement vivant des buteurs (jeunes
à 2-3 buts inclus), avant la cérémonie mensuelle. Vote du joueur du
mois à **5 voix égales** — entraîneur, vestiaire, direction, fans (sur
les réseaux, avec leur chouchou), presse — en deux votes : joueur du
mois de son équipe et vote général du championnat (un adversaire
affronté peut recevoir ton vote). Favoriser toujours le même sans le
mériter crée de la **jalousie** ; les bons résultats l'apaisent, les
mauvais l'aggravent. Choix de l'entraîneur à chaque équipe : joueur
préféré, capitaine, tireurs de coups francs, corners et penaltys.
**Style d'entraîneur** choisi au début (profil terrain + hors terrain)
avec effets réels sur respect, votes et recrutement. **Dossards**
attribués par l'entraîneur, numéro préféré suggéré par chaque joueur
avec cohérence de poste, dossard promis dans les négociations mercato,
changement en cours de saison via demande à la direction, et **vrai 23**
obligatoire avant de jouer. **Parcours de la mort dur** : budget 0,
tous les joueurs partent, reconstruction volontaires / vétérans /
jeunes du centre / seconde zone / anciens prêtés 10 matchs / collection
en GP, salaire gratuit et promesses, billetterie des fans qui aide si
les résultats montent. Nouveau parcours **« L'argent va gagner »** :
rachat qatari, saoudien, chinois, américain ou multinationale, budget
énorme, refonte possible, mais direction dominante, objectifs absurdes
et jauge de patience des propriétaires — licenciement si elle tombe à
zéro. **Négociation de contrat** avant de choisir son club : salaire,
années, budget garanti, pouvoir sur les transferts, clause de départ ;
refus = pas de renégociation avec ce club, marché des entraîneurs et
saison simulable en attendant.

Logos des clubs et des compétitions : **football-logos.cc** et **TheSportsDB**. Portraits des entraîneurs :
cartes manager eFootball via la base communautaire **PesLig** (51
entraîneurs) et photos **TheSportsDB** (13 entraîneurs dont la carte du
jeu n'a pas d'image publique). Base joueurs : effectifs, postes, âges et
nationalités du dataset **EA FC 27** issu de l'API publique des notes EA
(snapshot septembre 2026, dépôt GitHub LakshmiKanth11/EA_FC_ANALYSIS) ;
dossards via les pages d'effectif **PesLig** (clubs allemands : **Wikipédia**,
CC BY-SA) ; portraits des joueurs via le CDN **FUTBIN**. iFutiball est un jeu fan gratuit
et non commercial, non affilié à Konami ni aux clubs ; les logos et
portraits restent la propriété de leurs détenteurs respectifs (clubs, ligues, fédérations) et seront
retirés sur demande d'un ayant droit.

À venir, étape par étape : joueurs des autres continents, écran
collection complet, moteur de match, connexion Google.

PWA installable, HTML/CSS/JS vanilla, aucune dépendance externe.
Site : https://dawells77.github.io/iFutiball/

**Rythme mensuel (étape 9, demande de Dawells)** : à la fin de son match
dans eFootball, Dawells saisit le score final (buteurs et passeurs
optionnels), puis les vrais scores de toute la journée de sa ligue
dans l'écran « Fin du match » ou Monde → Classement. Tous les 5 matchs
joués, un mois passe dans le monde : cérémonie du mois (joueur, jeune
joueur de 21 ans et moins, entraîneur du mois), historique conservé.
Buteurs et passeurs de sa ligue : seuls les noms saisis comptent, top
20 réel modifiable après chaque journée et aux fenêtres mi/fin de
saison (Monde → Buteurs) ; les anciens buteurs simulés sont marqués
« ancien simulé » et remplaçables.
Calendrier façon Schedule eFootball : uniquement son équipe, journée par
journée, logos et score au centre, saisie depuis le prochain match.

**Correctif mercato (2026-12-22, test réel Manchester United)** :
négociation convergente (la contre-proposition descend toujours, bouton
« Accepter leur contre-proposition » visible en haut du dialogue, offre
et dossard promis conservés entre les tours, montants exacts à 0,1 M€) ;
collection affichée à sa valeur pleine avec signature à 20 % débitée
exactement ; budget garanti minimum aligné sur le budget réel ;
effectif complet et vrai 23 distingués partout ; dossards uniques dans
tout l'effectif ; remplissage automatique du vrai 23 équilibré par
poste (3 gardiens, meilleurs profils) ; cibles du staff vraiment
abordables (prix demandé dans le budget) ; offres IA recalibrées pour
les réservistes ; recherche insensible aux accents et au collage, état
propre à l'ouverture ; valeurs différenciées (âge continu, prestige du
numéro, qualité des sous-postes) ; âge de Mbappé corrigé à 27 ans
(base joueurs renommée data-players-v2.js pour contourner le cache
données) ; textes des cartes qui se replient au lieu de se tronquer.

**Presse sportive européenne (2026-12-22, Portugal inclus)** : 21 vrais
médias des 6 championnats suivis — Angleterre (BBC Sport, Sky Sports,
The Athletic, talkSPORT), Espagne (Marca, AS, Mundo Deportivo, Sport),
Italie (La Gazzetta dello Sport, Corriere dello Sport, Tuttosport),
Allemagne (Bild, Kicker, Sky Sport Deutschland), France (L'Équipe,
RMC Sport, Foot Mercato), Portugal (A Bola, Record, O Jogo,
Maisfutebol) — avec leurs vrais logos (21/21, atlas WebP chargé
seulement à l'ouverture de l'écran Presse ou de la cérémonie, jamais
au démarrage), leur ligne éditoriale et leur logique de vote propre
(Marca pro-Real, Mundo Deportivo pro-Barça, A Bola plutôt Benfica,
O Jogo plutôt Porto, Bild sensationnel, The Athletic analytique…).
La voix presse du vote du joueur du mois est portée par un média du
championnat de Dawells, en rotation mois après mois. Écran Presse
dédié dans le menu. Logos et noms : marques de leurs propriétaires,
jeu de fan non commercial, sources sites officiels des médias et
Wikimedia, aucun asset Konami, retrait sur demande.

**Étape 11 — les camps vivants (2026-12-22)** : presse, direction et
fans comme des camps avec intérêts, mémoire et logique propre,
intégrés au rythme du jeu (saisie de match, mois tous les 5 matchs).
Presse : journalistes récurrents inventés avec style (sérieux,
provocateur, pro-club, rancunier), ragots, rumeurs à vérité secrète
(vraie / exagérée / fausse, révélée 2 à 4 matchs plus tard,
crédibilité qui évolue), pronos avant match, résultats commentés,
conférence de presse avant ET après chaque match (3 choix + réponse
libre, skippable sans punition). Direction : objectif de saison +
objectif par bloc de 5 matchs, jugement à chaque bloc
(félicitations, avertissement, budget modifié, confiance,
licenciement après 3 avertissements). Fans : posts sur les réseaux,
pseudos récurrents (ultra, optimiste, analyste, troll…), humeur des
réseaux. Les camps s'influencent (rumeur → fans agités → direction
inquiète) et les décisions du coach ont des conséquences parfois
différées. Module camps.js chargé à la demande, rien au démarrage.

**Étape 12 — calendrier facile, pré-saison, cérémonies (2026-12-22)** :
génération en un tap du calendrier contre les équipes de son
championnat (20 matchs, journée par journée, ordre chronologique,
aucun doublon, réordonnancement ↑ ↓, nettoyage de l'ordre), recherche
d'adversaire allégée limitée par défaut à son championnat. Amicaux de
pré-saison simulés avant la journée 1, prestige selon les résultats de
la saison précédente (tournée de gala après un titre, préparation
modeste après une saison difficile), billetterie et effets légers,
hors des 20 matchs et des blocs de 5. Cérémonies des compétitions
européennes et internationales : tirage en direct affiche par affiche
(chapeaux, suspense, auto ou pas à pas, skippable), résultats et
vainqueur, accessibles quand on veut depuis le Monde vivant. Grande
cérémonie annuelle : Ballon d'Or, Joueur, Défenseur, Milieu,
Attaquant et Entraîneur de l'année, Équipe de l'année, révélations une
à une avec animations dorées, historique des lauréats conservé.
Neutralité totale : ni le coach ni ses joueurs ne sont favorisés ni
garantis dans les listes, tout dépend des résultats ; aucun bonus
pour le club du joueur dans les coupes/Europe simulées. Modules
calendrier.js et screen-tirages.js chargés à la demande, rien au
démarrage.

**Styles d'entraîneur élargis (2026-12-22)** : 26 profils terrain
regroupés par famille (gardiens, défenseurs, milieux, ailiers,
attaquants, polyvalent) avec rôles précis façon eFootball et
26 choix lisibles sur mobile ; 16 profils hors terrain (gestion du
groupe, communication, méthode, ambition). Chaque style a un effet
réel et borné : recrutement ciblé, respect/relation des joueurs du
profil, votes, rôles, jalousie, réactions des fans, de la direction
et de la presse. Anciens styles et carrières conservés.
