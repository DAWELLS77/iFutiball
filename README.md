# iFutiball — Master League

Ta Master League sur mobile, construite étape par étape.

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
264 clubs, saison 2026/27) — poste principal, sous-postes possibles, âge,
dossard et petit portrait pour chaque joueur. Écran « Joueurs » (recherche
et filtres par poste/ligue/club), effectif consultable depuis chaque club
européen, fiche joueur, et option pour mettre son propre portrait sur un
joueur (stocké sur l'appareil, inclus dans l'export de carrière). Données
et atlas de portraits chargés paresseusement, ligue par ligue, pour garder
l'ouverture de l'app légère. Les autres continents viendront plus tard.

Logos des clubs : **football-logos.cc**. Portraits des entraîneurs :
cartes manager eFootball via la base communautaire **PesLig** (51
entraîneurs) et photos **TheSportsDB** (13 entraîneurs dont la carte du
jeu n'a pas d'image publique). Base joueurs : effectifs, postes, âges et
nationalités du dataset **EA FC 27** issu de l'API publique des notes EA
(snapshot septembre 2026, dépôt GitHub LakshmiKanth11/EA_FC_ANALYSIS) ;
dossards via les pages d'effectif **PesLig** (clubs allemands : **Wikipédia**,
CC BY-SA) ; portraits des joueurs via le CDN **FUTBIN**. iFutiball est un jeu fan gratuit
et non commercial, non affilié à Konami ni aux clubs ; les logos et
portraits restent la propriété de leurs détenteurs respectifs et seront
retirés sur demande d'un ayant droit.

À venir, étape par étape : joueurs des autres continents, effectif puisé
dans ta collection, moteur de match, connexion Google.

PWA installable, HTML/CSS/JS vanilla, aucune dépendance externe.
Site : https://dawells77.github.io/iFutiball/
