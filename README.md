# Ciné Prog

Site gratuit qui aide un cinéphile à remplir ses journées de cinéma à Paris : on choisit ses salles, on dit quand on est libre,
et le site propose des enchaînements de séances réalistes, puis les épingle sur un calendrier.

Plan détaillé : document « Ciné Prog — plan détaillé ». Ce dépôt reprend des briques de Séquence-Plan
(dépôt `file-visionnage`), copiées et détachées : les deux applications évoluent séparément.

## Organisation

- `web/` : le site (pages fixes, Firebase Hosting). Tout le calcul se fait dans le navigateur.
  - `web/logique/` : la logique pure, sans base de données, testée :
    - `jours.js` : jours de la semaine, heures, jours fériés ;
    - `empechements.js` : indisponibilités (« Match du PSG »), repris tel quel de Séquence-Plan ;
    - `disponibilites.js` : grille des disponibilités habituelles ;
    - `enchainements.js` : plages des séances, conflits, enchaînements avant ou après une séance épinglée ;
    - `trajets.js` : tableau des temps de trajet entre cinémas ;
    - `reservation.js` : liens vers la billetterie des salles.
- `tests/` : tests automatisés (`cd tests && npm test`), lancés par GitHub à chaque envoi.
- `firestore.rules` : la base est publique en lecture, fermée en écriture (seul le relevé des horaires écrit).
- `docs/FIREBASE.md` : création du projet Firebase et première mise en ligne.

## Feuille de route

1. **Socle** (ce dépôt) : page d'accueil, mise en ligne, logique reprise de Séquence-Plan.
2. Horaires : cinémas de Paris, relevé AlloCiné complet le mardi et vérification légère chaque jour, un document par cinéma et par jour.
3. Choisir ses salles et voir les séances. 4. Disponibilités. 5. Trajets. 6. Enchaînements. 7. Calendrier. 8. Ouverture.
