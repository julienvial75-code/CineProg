# Consignes pour Claude

- Quota gratuit de Firebase (offre Spark) : 50 000 lectures et 20 000 écritures par jour pour tout le site, remis à zéro
  vers 9 h (heure de Paris). Le 3 décembre 2026, des séries de captures d'écran faites sur la vraie base l'ont épuisé et
  le site est resté vide jusqu'au lendemain.
- Pour regarder le site avec Playwright (captures, vérifications), brancher **toujours** `tests/outils/base-factice.mjs`
  avant d'ouvrir la page : jamais de lecture de la vraie base depuis un navigateur automatisé.
- Toute nouvelle lecture de la base par le site passe par la copie locale de `web/donnees.js` (voir `web/logique/cache.js`).
