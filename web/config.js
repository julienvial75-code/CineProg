// Configuration de MatchCut. Rien ici n'est secret : les sites sont publics, et les bases n'acceptent en écriture
// que le relevé des horaires (firestore.rules, firestore.france.rules). Les clés des comptes de service restent dans les
// secrets GitHub du dépôt.
//
// Le même code sert deux sites, chacun avec son projet Firebase et donc son quota gratuit (choix de Julien, 26 décembre 2026) :
//   paris   https://cine-prog.web.app
//   france  https://matchcut-france.web.app, MatchCut France : plusieurs villes, rangées dans la base sous villes/{ville}/ (web/ville.js, releve/france.js)
// firebase : configuration de l'application web (Firebase › Paramètres du projet › Vos applications). Tant que projectId est
// vide, la mise en ligne de ce site est sautée (.github/workflows/deploy-web.yml).
export const SITES = {
  paris: {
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
  },
  france: {
    firebase: {
      apiKey: "AIzaSyCrRsEYrFMpznqb63HZR8s8jHJeePFLEpU",
      authDomain: "matchcut-france.firebaseapp.com",
      projectId: "matchcut-france",
      storageBucket: "matchcut-france.firebasestorage.app",
      messagingSenderId: "845853702006",
      appId: "1:845853702006:web:f604bcebdb75e825942c57",
    },
    villes: true,
    villeParDefaut: "lyon",
  },
};

// Le site est reconnu à son adresse ; france.localhost sert aux essais en local. Toute autre adresse : Paris.
export function siteDe(hote = "") {
  const { projectId } = SITES.france.firebase;
  const france = hote === "france.localhost" || (projectId && (hote.startsWith(`${projectId}.`) || hote.startsWith(`${projectId}--`)));
  return france ? "france" : "paris";
}
export const CONFIG = SITES[siteDe(globalThis.location?.hostname)];
