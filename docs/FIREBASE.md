# Créer le projet Firebase de Ciné Prog

À faire une fois, avec ton compte Google (15 minutes). Tout reste dans l'offre gratuite **Spark** : aucune carte bancaire.

1. Va sur [console.firebase.google.com](https://console.firebase.google.com) et clique **Créer un projet**.
   Nom : `cine-prog` (si l'identifiant est pris, Firebase en propose un proche, par exemple `cine-prog-1a2b3`).
   C'est cet identifiant qui donnera l'adresse du site : `https://<identifiant>.web.app`. Google Analytics : inutile.
2. **Ajouter une application Web** (icône `</>`). Un surnom suffit, ne coche pas Firebase Hosting à cette étape.
   Firebase affiche un bloc `firebaseConfig = { apiKey: …, projectId: …, … }` : **copie-le**, il ira dans `web/config.js`
   (rien de secret dedans).
3. **Firestore Database › Créer une base de données** : emplacement en Europe (`eur3`), mode **production**.
4. **Hosting › Commencer** : clique Suivant jusqu'au bout, sans rien installer.
5. **Paramètres du projet** (roue dentée) **› Comptes de service › Générer une nouvelle clé privée** : un fichier `.json`
   se télécharge. C'est une clé secrète : ne l'envoie à personne, pas même dans une conversation.
6. Sur GitHub, dans le dépôt `CineProg` : **Settings › Secrets and variables › Actions › New repository secret**.
   Nom : `FIREBASE_SERVICE_ACCOUNT`. Valeur : tout le contenu du fichier `.json` (ouvre-le avec un éditeur de texte).
7. Mets le bloc de l'étape 2 dans `web/config.js` (ou envoie-le à Claude, qui s'en charge), puis :
   **Actions › Mise en ligne du site › Run workflow**. Le site est en ligne une minute plus tard.
8. Règles de la base : **Firestore Database › Règles**, colle le contenu de `firestore.rules`, puis **Publier**.
