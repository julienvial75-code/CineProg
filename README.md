# MatchCut

Site gratuit qui aide un cinéphile à remplir ses journées de cinéma à Paris : on choisit ses salles, on dit quand on est libre,
et le site propose des enchaînements de séances réalistes, puis les épingle sur un calendrier.

Plan détaillé : document « Ciné Prog — plan détaillé » (ancien nom du site). Ce dépôt reprend des briques de Séquence-Plan
(dépôt `file-visionnage`), copiées et détachées : les deux applications évoluent séparément.

## Organisation

- `web/` : le site (pages fixes, Firebase Hosting). Tout le calcul se fait dans le navigateur.
  - `app.js` : les écrans « Mes salles » (#salles), « Mes dispos » (#dispos), « Séances » (#seances : séances du jour, journée composée et idées de programmes, films déjà vus masqués ; l'ancienne adresse #enchainer y mène) et « Calendrier » (#calendrier). Les salles choisies,
    les disponibilités et les indisponibilités restent dans le navigateur (aucun compte, clés `cineprog.salles`, `cineprog.dispos`,
    `cineprog.empechements`, `cineprog.reglages` pour l'attente acceptée, `cineprog.soirees` pour les séances épinglées sur le calendrier, par jour). La page Séances masque les séances hors des créneaux (case « Quand je ne suis pas libre » pour les voir barrées) ;
  - `compte.js` : connexion Google facultative (#compte, page « Mes appareils »), chargée seulement à la demande ; copie des réglages
    dans `utilisateurs/{uid}`, export et suppression du compte ;
  - `mentions-legales.html`, `confidentialite.html` : pages légales (RGPD) ;
  - `donnees.js` : lecture de la base par l'adresse web publique de Firestore (pas de bibliothèque Firebase, lecture seule). Ce qui est lu reste dans le navigateur jusqu'au relevé suivant (`logique/cache.js`, clé `cineprog.cache-base`) : une visite coûte quelques lectures au lieu de plus de 110, et la dernière copie sert si la base ne répond pas ;
  - `web/logique/` : la logique pure, sans base de données, testée :
    - `jours.js` : jours de la semaine, heures, jours fériés ;
    - `empechements.js` : indisponibilités (« Match du PSG »), repris tel quel de Séquence-Plan ;
    - `disponibilites.js` : grille des disponibilités habituelles ;
    - `enchainements.js` : plages des séances, conflits, enchaînements avant ou après une séance épinglée (attente minimale et
      maximale réglables, arrivée pendant les pubs), idées de programmes du jour (le plus de films, le moins d'attente et de trajet) ;
    - `calendrier.js` : séances épinglées (journées composées sur la page Séances), semaines du calendrier, chevauchements,
      export vers un agenda (fichier .ics) ;
    - `vus.js` : films déjà vus, masqués des séances et des idées ;
    - `trajets.js` : tableau des temps de trajet entre cinémas ;
    - `synchro.js` : fusion des réglages de l'appareil et du compte (première connexion : les listes s'additionnent ; ensuite la modification la plus récente gagne), export des données ;
    - `reservation.js` : liens vers la billetterie des salles ;
    - `programme.js` : recherche des salles, jours proposés, séances par film ou par salle, filtres (VO, titre, séances passées, créneaux).
- `releve/` : le relevé des horaires des cinémas de Paris (AlloCiné), lancé par GitHub Actions (`.github/workflows/releve.yml`) :
  - `cinemas.js` : les 107 lieux de Paris intra-muros connus d'AlloCiné (ajouter une ligne pour un nouveau cinéma) ;
  - `allocine.js` : le connecteur AlloCiné (seul fichier à changer pour passer aux sources officielles des exploitants) ;
  - `plan.js` : ce que lit chaque passage et ce qu'il faut relire ;
  - `index.js` : le relevé lui-même, qui écrit dans Firestore ;
  - `choisir.js` : choisit le passage des relevés planifiés d'après l'heure réelle (GitHub les lance souvent des heures en retard).
  Passage complet le mardi dès 9 h (8 jours, environ 1 000 pages espacées de 10 s, 2 à 3 h), vérification chaque matin
  (aujourd'hui et demain, plus les programmes publiés en retard) et une seconde le mardi après 15 h.
- `reveil/` : petit service Cloudflare qui lance le relevé à l'heure exacte, à 6 h, 9 h, 12 h, 15 h et 18 h (GitHub tarde) ; mis en ligne par
  `.github/workflows/reveil.yml` avec les secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` et `GH_JETON_RELEVE`. Lancement à la main : onglet Actions › Relevé des horaires › Run workflow.
- `tests/` : tests automatisés (`cd tests && npm test`), lancés par GitHub à chaque envoi.
  `tests/outils/base-factice.mjs` imite la base pour regarder le site avec Playwright : **toute capture d'écran ou vérification automatisée
  doit l'utiliser**, jamais la vraie base (le 3 décembre 2026, des captures répétées ont épuisé le quota gratuit de 50 000 lectures par jour).
- `firestore.rules` : la base est publique en lecture, fermée en écriture (seul le relevé des horaires écrit), sauf `utilisateurs/{uid}` :
  chaque compte lit, écrit et supprime son seul document.
  Collections : `cinemas/{id}` (et la même liste en un seul document `etat/cinemas`, lue par le site), `seances/{id}_{AAAA-MM-JJ}` (films et séances d'un cinéma pour un jour), `etat/releve` (date des derniers relevés).
- `docs/FIREBASE.md` : création du projet Firebase et première mise en ligne.

## Feuille de route

1. **Socle** (ce dépôt) : page d'accueil, mise en ligne, logique reprise de Séquence-Plan.
2. **Horaires** : cinémas de Paris, relevé AlloCiné complet le mardi et vérification légère chaque jour, un document par cinéma et par jour.
3. **Choisir ses salles et voir les séances** : par film ou par salle, sur 8 jours, filtre VO, lien de réservation sur chaque horaire.
4. **Disponibilités** : plage horaire par jour de la semaine et indisponibilités (une fois ou chaque semaine) ; seules les séances qui y tiennent sont montrées.
5. **Trajets** : temps porte à porte entre cinémas, recalculés chaque mois.
6. **Enchaînements** : page « Enchaîner » : idées de programmes du jour et composition de sa journée séance par séance, trajets,
   attente acceptée (min/max) et disponibilités compris.
7. **Calendrier** : épingle à côté de chaque horaire (Séances), journée composée et programmes épinglés (Enchaîner), page « Calendrier »
   semaine par semaine (chevauchements signalés, réservation, retrait) et export vers son agenda (.ics).
8. **Ouverture** : mentions légales, page confidentialité, connexion Google facultative pour retrouver ses réglages sur ses autres appareils
   (page « Mes appareils » : export et suppression du compte). Activer une fois le fournisseur Google dans Firebase › Authentication › Méthode de connexion.
9. **Séances et Enchaîner réunis** : une seule page « Séances ». Toucher un horaire l'ajoute à « Ma journée » (et au calendrier) au lieu
   d'ouvrir la billetterie ; la journée propose ce qui peut venir avant ou après, et les boutons Réserver, facultatifs. Idées de programmes
   tant que la journée est vide, cinémas en rouge, bouton « Déjà vu » pour masquer un film (gardé avec les réglages, copié dans le compte).

## MatchCut France

Le même code sert un second site pour d'autres villes (Lyon et Cannes au départ), sur son propre projet Firebase : si le quota
gratuit d'un site est épuisé, l'autre continue.

- `web/config.js` : les deux sites, reconnus à leur adresse. `web/ville.js` : la ville affichée. En local : `http://france.localhost:<port>`.
- `releve/france.js` (workflow « Relevé France ») : pour chaque ville de la base, cherche ses cinémas sur AlloCiné
  (`releve/decouverte.js`), puis lance le même relevé qu'à Paris (`VILLE=<ville>`, `releve/base.js`). Documents sous `villes/{ville}/`.
- Trajets : à pied, ou avec les transports quand la ville a des horaires libres (`RESEAUX` dans `releve/villes.js` : Cannes, et Lyon avec
  les secrets `GRANDLYON_COMPTE` et `GRANDLYON_MOT_DE_PASSE`, compte data.grandlyon.com).
- `firestore.france.rules` : règles de sa base. Secret GitHub : `FIREBASE_SERVICE_ACCOUNT_FRANCE`.
- Page « Villes » du site (`#villes`) : ajouter ou retirer une ville. Réservée au compte qui porte le droit « admin », donné par le
  workflow « Relevé France » en mode `admin` : il ne le donne que si un seul compte s'est connecté au site. Les demandes
  (`demandes/{ville}`) sont exécutées au passage suivant du relevé.
