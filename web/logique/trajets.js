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

// --- marge et temps corrigés à la main (demande de Julien, 9 déc. 2026) ---
// Le calcul ne voit ni le temps pour sortir d'une salle et trouver la suivante, ni les cinémas enfouis (Forum des Halles,
// niveau −3) : Beaubourg → Les Halles donnait 8 min, Google Maps en compte 12 en métro, 14 à pied. D'où une marge sur chaque
// trajet entre deux cinémas, et des temps que chacun peut corriger lui-même (ils remplacent le calcul, marge comprise).
export const MARGE_TRAJET = 4;
export const TRAJET_PERSO_MAX = 120;
export const clePaire = cle;

// Temps corrigés gardés dans le navigateur : { "A↔B": minutes } (texte illisible ou valeurs abîmées écartés).
export function lireTrajetsPerso(texte) {
  let o;
  try { o = JSON.parse(texte || "{}"); } catch { o = {}; }
  if (!o || typeof o !== "object" || Array.isArray(o)) return {};
  const res = {};
  for (const [k, v] of Object.entries(o)) {
    const [a, b] = k.split("↔");
    if (a && b && a !== b && Number.isInteger(v) && v >= 0 && v <= TRAJET_PERSO_MAX) res[cle(a, b)] = v;
  }
  return res;
}
// Corrige (minutes) ou rend au calcul (null) le trajet entre a et b.
export function corrigerTrajet(perso, a, b, minutes) {
  const res = { ...perso }, k = cle(a, b);
  if (minutes == null || minutes === "") delete res[k];
  else res[k] = Math.max(0, Math.min(TRAJET_PERSO_MAX, Math.round(Number(minutes))));
  return res;
}
// Table utilisée partout (Séances, Ma journée, Ma semaine, Calendrier) : calcul + marge, sauf temps corrigé à la main.
// calcule(a, b) rend le temps sans retouche ; corrige(a, b) dit si le temps vient d'une correction.
export function ajusterTable(base, { marge = MARGE_TRAJET, perso = {} } = {}) {
  base = base || creerTableTrajets();
  const persoOk = lireTrajetsPerso(JSON.stringify(perso || {}));
  const tempsTrajet = (a, b) => {
    if (!a || !b) return null;
    if (a === b) return 0;
    const p = persoOk[cle(a, b)];
    if (p != null) return p;
    const t = base.tempsTrajet(a, b);
    return t == null ? null : t + marge;
  };
  const brutes = base.paires();
  const paires = () => {
    const vues = new Set(brutes.map(([a, b]) => cle(a, b)));
    return [...brutes.map(([a, b]) => [a, b, tempsTrajet(a, b)]),
      ...Object.entries(persoOk).filter(([k]) => !vues.has(k)).map(([k, v]) => [...k.split("↔"), v])];
  };
  return {
    tempsTrajet, paires,
    tempsMax: Math.max(0, base.tempsMax ? base.tempsMax + marge : 0, ...Object.values(persoOk)),
    calcule: (a, b) => base.tempsTrajet(a, b),
    corrige: (a, b) => a !== b && persoOk[cle(a, b)] != null,
  };
}
