// Configuration de Ciné Prog. Rien ici n'est secret : le site est public, et la base n'accepte en écriture
// que le relevé des horaires (firestore.rules). La clé du compte de service reste dans les secrets GitHub du dépôt.
export const CONFIG = {
  // configuration Firebase de l'application web (Firebase › Paramètres du projet › Vos applications).
  // Vide tant que le projet Firebase n'est pas créé : la mise en ligne est alors sautée.
  firebase: {
    apiKey: "",
    authDomain: "",
    projectId: "",
    storageBucket: "",
    messagingSenderId: "",
    appId: "",
  },
  // ville AlloCiné (115755 : Paris)
  villeAllocine: 115755,
};
