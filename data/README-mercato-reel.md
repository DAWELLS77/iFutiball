# Mise à jour mercato réel — mode d'emploi pour Spark

Fichier consommé par l'app : `data/mercato-reel.json`.
Aucune clé API dans le client, aucun scraping Transfermarkt.
Spark met ce fichier à jour manuellement après vérification de sources
publiques (annonces de clubs d'abord, presse fiable ensuite), puis
publie l'app. L'app vérifie automatiquement le fichier au maximum
une fois par jour, uniquement pendant les fenêtres ci-dessous ; le
bouton manuel reste disponible toute l'année.

## Fenêtres de vérification automatique

Dates larges couvrant les grandes ligues européennes, marge incluse :

- Été : du 1er juin au 7 septembre.
- Hiver : du 28 décembre au 3 février.

Hors fenêtre : aucun appel réseau automatique.

## Format

```json
{
  "schemaVersion": 1,
  "version": 2,
  "publishedAt": "2027-01-15",
  "source": "Spark — annonces de clubs et presse fiable vérifiées",
  "note": "Résumé honnête du lot.",
  "transfers": [
    {
      "id": "2027-01-15-nom-joueur-club-arrivee",
      "player": "Nom Exact Dans La Base",
      "fromClubId": "english-1",
      "toClubId": "spanish-1",
      "type": "transfert",
      "date": "2027-01-15",
      "feeEUR": 25000000,
      "sourceUrl": "https://…",
      "note": "Contexte court."
    }
  ]
}
```

Règles :

- `version` : entier strictement croissant à chaque publication.
  Réappliquer la même version ne double rien ; une version plus
  ancienne est refusée.
- `id` : unique et stable pour toujours, jamais réutilisé.
- `player` : nom exact de la base joueurs (accents tolérés par
  l'app, mais écrire le nom exact reste la règle).
- `fromClubId` / `toClubId` : ids de `js/data-leagues.js`.
  `null` côté départ = joueur libre arrivant (ajouter alors
  `playerDetails` : `pos`, `alt`, `age`, `shirt`, `nat`).
  `null` côté arrivée = départ libre / fin de contrat.
- `type` : `transfert`, `pret`, `retour-pret` ou `libre`.
- `date` : date d'effet réelle, jamais une date future annoncée.
  Un accord pour janvier se publie en janvier.
- `feeEUR` : montant en euros si connu et sourcé, sinon `null`.
  Ne jamais inventer un montant.
- `sourceUrl` : source publique vérifiable du mouvement.
- Ne publier que des mouvements confirmés, jamais des rumeurs.
- Avant publication : valider le JSON, vérifier que chaque joueur
  existe bien dans le club de départ de la base, bumper `version`
  et `publishedAt`, lancer les tests, publier le code puis le
  service worker en dernier comme d'habitude.

Protection côté app : le club du joueur et ses joueurs de carrière
ne sont jamais déplacés par une mise à jour ; ces mouvements sont
signalés en conflit dans l'aperçu et ne sont pas appliqués.
