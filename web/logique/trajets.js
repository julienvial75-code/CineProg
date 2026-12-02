// Temps de trajet entre cinémas, en minutes, porte à porte. Format repris de Séquence-Plan (web/trajets.js) :
// une liste de paires [cinemaA, cinemaB, minutes], un seul temps par paire, valable dans les deux sens.
// Dans Séquence-Plan, 15 trajets étaient saisis à la main ; ici les chiffres viendront du calcul IDFM et OpenStreetMap (étape 5).
// Les cinémas sont désignés par leur identifiant (code AlloCiné pour l'instant, par exemple « C0159 »).
const cle = (a, b) => [a, b].sort().join("↔");

// Table de trajets : tempsTrajet(a, b) vaut 0 dans le même cinéma, null si la paire n'est pas connue.
export function creerTableTrajets(paires = []) {
  const table = new Map();
  for (const [a, b, min] of paires) if (a && b && Number.isFinite(min)) table.set(cle(a, b), min);
  return {
    tempsTrajet(a, b) {
      if (!a || !b) return null;
      if (a === b) return 0;
      return table.get(cle(a, b)) ?? null;
    },
    paires: () => [...table].map(([k, min]) => [...k.split("↔"), min]),
  };
}
