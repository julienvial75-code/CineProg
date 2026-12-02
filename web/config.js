// Configuration de Ciné Prog. Rien ici n'est secret : le site est public, et la base n'accepte en écriture
// que le relevé des horaires (firestore.rules). La clé du compte de service reste dans les secrets GitHub du dépôt.
export const CONFIG = {
  // configuration Firebase de l'application web (Firebase › Paramètres du projet › Vos applications).
  firebase: {
    apiKey: "AIzaSyAPv3VZ9W4DDb9SEp515Nin5D9COzgspa8",
    authDomain: "cine-prog.firebaseapp.com",
    projectId: "cine-prog",
    storageBucket: "cine-prog.firebasestorage.app",
    messagingSenderId: "473394908974",
    appId: "1:473394908974:web:4e3224de5d9f671f06f4bf",
  },
  // ville AlloCiné (115755 : Paris)
  villeAllocine: 115755,
};
