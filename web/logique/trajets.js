// Temps de trajet entre cinémas, en minutes, porte à porte. Format repris de Séquence-Plan (web/trajets.js) :
// une liste de paires [cinemaA, cinemaB, minutes], un seul temps par paire, valable dans les deux sens.
// Les chiffres viennent du calcul mensuel des trajets (releve/trajets.js, étape 5) : pour chaque paire de cinémas, le plus
// rapide entre la marche et les transports en commun d'Île-de-France Mobilités, un soir de semaine, attente comprise.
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
    // le plus long trajet connu (0 si aucun) : borne la recherche des enchaînements (web/logique/enchainements.js)
    tempsMax: table.size ? Math.max(...table.values()) : 0,
  };
}

// Document de la base trajets/paris → table de trajets. { cinemas: [id…], temps: [texte…] } : la ligne i donne, séparés par
// des virgules, les temps du cinéma i vers les cinémas i+1, i+2… (vide si inconnu). champ : « temps » ou « marche ».
export function decoderTable(doc, champ = "temps") {
  const ids = doc?.cinemas || [], lignes = doc?.[champ] || [];
  const paires = [];
  ids.forEach((a, i) => String(lignes[i] ?? "").split(",").forEach((v, k) => {
    if (v !== "" && ids[i + 1 + k]) paires.push([a, ids[i + 1 + k], Number(v)]);
  }));
  return creerTableTrajets(paires);
}

// Pour chaque cinéma choisi, les autres cinémas choisis du plus proche au plus lointain :
// [{ id, voisins: [{ id, min }] }] (les paires inconnues sont omises).
export function trajetsEntre(ids, table) {
  return ids.map(a => ({
    id: a,
    voisins: ids.filter(b => b !== a).map(b => ({ id: b, min: table.tempsTrajet(a, b) }))
      .filter(v => v.min != null).sort((x, y) => x.min - y.min),
  }));
}
