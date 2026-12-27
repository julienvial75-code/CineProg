// Calcul des temps de trajet entre cinémas (étape 5) : la partie pure, sans réseau ni fichier, testée dans tests/trajets.test.js.
// Le programme qui télécharge les données et écrit dans la base est releve/trajets.js.
//
// Méthode : pour chaque cinéma de départ et chaque heure de départ du soir (toutes les 10 min de 18 h à 22 h 50), on cherche
// l'heure d'arrivée la plus tôt dans chaque autre cinéma, à pied ou en transports en commun (métro, RER, tram, bus), d'après
// les horaires publiés par Île-de-France Mobilités (GTFS), avec l'algorithme « Connection Scan » : on parcourt une seule
// fois, dans l'ordre des heures, tous les trajets entre deux arrêts consécutifs. Le temps retenu pour une paire est la
// médiane sur toutes les heures de départ (attente du métro comprise), puis la moyenne des deux sens.

// --- marche ---
export const VITESSE_MARCHE = 75;      // mètres par minute (4,5 km/h)
export const DETOUR = 1.3;             // les rues ne vont pas en ligne droite
export const ACCES_STATION = 2;        // minutes pour entrer dans une station (escaliers, couloirs) ou en sortir
export const RAYON_ACCES = 1000;       // un cinéma est relié aux arrêts à moins de 1 km
export const RAYON_CORRESPONDANCE = 400;
export const TRAJET_MIN = 3;          // minutes au moins entre deux cinémas distincts (même adresse : sortir, entrer)
export const CHANGEMENT = 60;          // secondes pour changer de quai quand IDFM ne donne pas le temps de correspondance

// distance en mètres entre deux points [lat, lon]
export function distance([lat1, lon1], [lat2, lon2]) {
  const r = Math.PI / 180, R = 6371000;
  const dLat = (lat2 - lat1) * r, dLon = (lon2 - lon1) * r;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
// minutes à pied entre deux points
export const minutesMarche = (a, b) => distance(a, b) * DETOUR / VITESSE_MARCHE;

// Grille pour trouver vite les points proches : proches(p, rayon) → [{ i, d }] (indices dans la liste, distance en mètres)
export function grille(points, pas = 0.005) {
  const cases = new Map();
  const cle = (x, y) => `${x}|${y}`;
  points.forEach((p, i) => {
    const k = cle(Math.floor(p[0] / pas), Math.floor(p[1] / pas));
    if (!cases.has(k)) cases.set(k, []);
    cases.get(k).push(i);
  });
  return function proches(p, rayon) {
    const n = Math.ceil(rayon / 111000 / pas) + 1, nLon = Math.ceil(n / Math.cos(p[0] * Math.PI / 180));
    const x0 = Math.floor(p[0] / pas), y0 = Math.floor(p[1] / pas), res = [];
    for (let x = x0 - n; x <= x0 + n; x++) for (let y = y0 - nLon; y <= y0 + nLon; y++) {
      for (const i of cases.get(cle(x, y)) || []) { const d = distance(p, points[i]); if (d <= rayon) res.push({ i, d }); }
    }
    return res;
  };
}

// --- GTFS ---
// Une ligne CSV (champs entre guillemets possibles) → tableau de textes
export function lireLigneCsv(ligne) {
  if (!ligne.includes('"')) return ligne.split(",");
  const res = []; let champ = "", guillemets = false;
  for (let i = 0; i < ligne.length; i++) {
    const c = ligne[i];
    if (guillemets) {
      if (c === '"' && ligne[i + 1] === '"') { champ += '"'; i++; }
      else if (c === '"') guillemets = false;
      else champ += c;
    } else if (c === '"') guillemets = true;
    else if (c === ",") { res.push(champ); champ = ""; }
    else champ += c;
  }
  res.push(champ);
  return res;
}
// « 25:10:00 » → secondes depuis minuit du jour de service (les horaires après minuit dépassent 24 h)
export function secondes(h) {
  const m = /^\s*(\d+):(\d\d):(\d\d)/.exec(h || "");
  return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : null;
}
const JOURS_GTFS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
// Services qui roulent le jour donné (« AAAAMMJJ ») d'après calendar.txt et calendar_dates.txt (lignes déjà lues en objets)
export function servicesDuJour(date, calendrier = [], exceptions = []) {
  const jour = JOURS_GTFS[new Date(`${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}T12:00:00Z`).getUTCDay()];
  const actifs = new Set();
  for (const c of calendrier) if (c[jour] === "1" && c.start_date <= date && date <= c.end_date) actifs.add(c.service_id);
  for (const e of exceptions) {
    if (e.date !== date) continue;
    if (e.exception_type === "1") actifs.add(e.service_id); else if (e.exception_type === "2") actifs.delete(e.service_id);
  }
  return actifs;
}
// Soirs où les transports ne roulent pas comme d'habitude : jours fériés, et du 20 décembre au 4 janvier (« MM-JJ »)
const FERIES = ["05-01", "05-08", "07-14", "08-15", "11-01", "11-11"];
function ascension(annee) {                              // 39 jours après Pâques (toujours un jeudi)
  const a = annee % 19, b = Math.floor(annee / 100), c = annee % 100;
  const h = (19 * a + b - (b >> 2) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * (c >> 2) - h - (c % 4)) % 7;
  const n = h + l - 7 * Math.floor((a + 11 * h + 22 * l) / 451) + 114;
  return new Date(Date.UTC(annee, Math.floor(n / 31) - 1, (n % 31) + 1 + 39)).toISOString().slice(5, 10);
}
const soirParticulier = (d) => {
  const mj = d.toISOString().slice(5, 10);
  return FERIES.includes(mj) || mj >= "12-20" || mj <= "01-04" || mj === ascension(d.getUTCFullYear());
};
// Jour de référence : le prochain jeudi ordinaire au moins 2 jours après aujourd'hui (« AAAA-MM-JJ »).
export function jourDeReference(aujourdhui) {
  const d = new Date(`${aujourdhui}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 2);
  while (d.getUTCDay() !== 4 || soirParticulier(d)) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

// --- recherche d'itinéraires ---
// reseau : {
//   nbArrets, nbCourses,
//   dep, arr : Int32Array (arrêt de départ et d'arrivée de chaque tronçon), hDep, hArr : Int32Array (secondes), course : Int32Array
//   (tronçons triés par heure de départ),
//   pietons : Array(nbArrets) de [[arrêt voisin, secondes à pied], …] (correspondances à pied entre arrêts)
// }
// acces : [[arrêt, secondes à pied depuis le départ]] ; sorties : pour chaque destination, [[arrêt, secondes à pied jusqu'à elle]]
// Renvoie pour chaque destination l'heure d'arrivée la plus tôt (secondes, Infinity si rien avant t0 + horizon).
export function arriveesAuPlusTot(reseau, t0, acces, sorties, horizon = 3 * 3600, tampons = null) {
  const { nbArrets, nbCourses, dep, arr, hDep, hArr, course, pietons } = reseau;
  const tot = tampons?.tot || new Float64Array(nbArrets);
  const montee = tampons?.montee || new Uint8Array(nbCourses);
  tot.fill(Infinity); montee.fill(0);
  const ameliorer = (s, h) => {
    if (h >= tot[s]) return;
    tot[s] = h;
    for (const [v, w] of pietons[s] || []) if (h + w < tot[v]) tot[v] = h + w;
  };
  for (const [s, w] of acces) ameliorer(s, t0 + w);
  // premier tronçon qui part à t0 ou après (recherche dichotomique)
  let lo = 0, hi = hDep.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (hDep[m] < t0) lo = m + 1; else hi = m; }
  const fin = t0 + horizon;
  for (let c = lo; c < hDep.length && hDep[c] <= fin; c++) {
    const k = course[c];
    if (!montee[k]) {
      if (tot[dep[c]] > hDep[c]) continue;     // arrêt atteint trop tard (ou pas du tout) pour monter dans ce véhicule
      montee[k] = 1;
    }
    if (hArr[c] < tot[arr[c]]) ameliorer(arr[c], hArr[c]);
  }
  return sorties.map(liste => {
    let best = Infinity;
    for (const [s, w] of liste) if (tot[s] + w < best) best = tot[s] + w;
    return best;
  });
}

export const mediane = (l) => {
  const v = l.filter(Number.isFinite).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
};

// Temps porte à porte (minutes) de chaque cinéma vers chaque autre : matrice n × n, en prenant pour chaque heure de départ
// le plus rapide entre la marche directe et les transports, puis la médiane sur les heures de départ.
// points : [[lat, lon]] des cinémas ; reseau, arrets ([[lat, lon]] des arrêts) : voir arriveesAuPlusTot.
export function matriceTemps(points, reseau, arrets, departs, { journal = () => {} } = {}) {
  const proches = grille(arrets);
  const accesDe = points.map(p => proches(p, RAYON_ACCES).map(({ i, d }) => [i, Math.round((d * DETOUR / VITESSE_MARCHE + ACCES_STATION) * 60)]));
  const n = points.length;
  const tampons = { tot: new Float64Array(reseau.nbArrets), montee: new Uint8Array(reseau.nbCourses) };
  const res = points.map(() => new Array(n).fill(null));
  for (let a = 0; a < n; a++) {
    const parDepart = points.map(() => []);
    for (const t0 of departs) {
      const arrivees = arriveesAuPlusTot(reseau, t0, accesDe[a], accesDe, 3 * 3600, tampons);
      for (let b = 0; b < n; b++) {
        if (a === b) continue;
        const pied = minutesMarche(points[a], points[b]);
        const tc = (arrivees[b] - t0) / 60;
        parDepart[b].push(Math.min(pied, tc));
      }
    }
    for (let b = 0; b < n; b++) if (a !== b) res[a][b] = mediane(parDepart[b]);
    if ((a + 1) % 10 === 0) journal(`… ${a + 1}/${n} cinémas de départ calculés`);
  }
  return res;
}

// Matrice orientée → un temps par paire (moyenne des deux sens, arrondie à la minute supérieure, au moins TRAJET_MIN)
export function symetriser(m) {
  const n = m.length;
  const s = m.map(() => new Array(n).fill(0));
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
    const v = [m[a][b], m[b][a]].filter(Number.isFinite);
    s[a][b] = s[b][a] = v.length ? Math.max(TRAJET_MIN, Math.ceil(v.reduce((x, y) => x + y, 0) / v.length)) : null;
  }
  return s;
}

// --- format rangé dans la base (document trajets/paris) ---
// Firestore n'accepte pas les tableaux de tableaux : une ligne de texte par cinéma, avec les temps vers les cinémas suivants
// de la liste, séparés par des virgules (vide si inconnu). Lu par le site avec decoderTable (web/logique/trajets.js).
export function encoderTable(ids, sym) {
  return ids.map((_, a) => sym[a].slice(a + 1).map(v => (Number.isFinite(v) ? String(v) : "")).join(","));
}
