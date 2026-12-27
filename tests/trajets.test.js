// Tests du calcul des temps de trajet (releve/trajets-calcul.js) sur un petit réseau fabriqué, et de leur lecture par le site.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  distance, minutesMarche, lireLigneCsv, secondes, servicesDuJour, jourDeReference, arriveesAuPlusTot, mediane,
  matriceTemps, symetriser, encoderTable, grille,
} from "../releve/trajets-calcul.js";
import { decoderTable } from "../web/logique/trajets.js";

test("distances et marche", () => {
  // Châtelet → Opéra, environ 1,5 km à vol d'oiseau
  const d = distance([48.8584, 2.3470], [48.8708, 2.3322]);
  assert.ok(d > 1600 && d < 1900, String(d));
  assert.ok(Math.abs(minutesMarche([48.8584, 2.3470], [48.8708, 2.3322]) - d * 1.3 / 75) < 1e-9);
  const proches = grille([[48.85, 2.35], [48.851, 2.35], [48.9, 2.35]]);
  assert.deepEqual(proches([48.85, 2.35], 500).map(x => x.i).sort(), [0, 1]);
});

test("lecture du GTFS : CSV, heures, services du jour", () => {
  assert.deepEqual(lireLigneCsv('a,"b, c",d'), ["a", "b, c", "d"]);
  assert.deepEqual(lireLigneCsv('"x ""y""",2'), ['x "y"', "2"]);
  assert.equal(secondes("25:10:30"), 25 * 3600 + 630);
  assert.equal(secondes(""), null);
  const cal = [{ service_id: "S", thursday: "1", start_date: "20261201", end_date: "20261231" }, { service_id: "W", saturday: "1", start_date: "20261201", end_date: "20261231" }];
  const exc = [{ service_id: "W", date: "20261210", exception_type: "1" }, { service_id: "S", date: "20261217", exception_type: "2" }];
  assert.deepEqual([...servicesDuJour("20261210", cal, exc)].sort(), ["S", "W"]);
  assert.deepEqual([...servicesDuJour("20261217", cal, exc)], []);
  assert.equal(jourDeReference("2026-12-03"), "2026-12-10");    // jeudi : on prend le suivant (au moins 2 jours plus tard)
  assert.equal(jourDeReference("2026-12-01"), "2026-12-03");
  assert.equal(jourDeReference("2026-12-27"), "2027-01-07");    // ni le 24 ni le 31 décembre
  assert.equal(jourDeReference("2026-05-10"), "2026-05-21");    // Ascension le 14 mai 2026
  assert.equal(jourDeReference("2027-05-01"), "2027-05-13");    // Ascension le 6 mai 2027
});

// Réseau fabriqué : une ligne A(0) → B(1) → C(2), un métro toutes les 10 min de 18 h 00 à 23 h, 3 min entre deux arrêts ;
// l'arrêt D(3), à côté de C, n'est desservi par rien mais relié à C à pied (2 min).
function reseauLigne() {
  const t = [];
  let k = 0;
  for (let h = 18 * 3600; h <= 23 * 3600; h += 600, k++) { t.push([h, h + 180, 0, 1, k]); t.push([h + 180, h + 360, 1, 2, k]); }
  t.sort((a, b) => a[0] - b[0]);
  return {
    nbArrets: 4, nbCourses: k,
    hDep: Int32Array.from(t, x => x[0]), hArr: Int32Array.from(t, x => x[1]), dep: Int32Array.from(t, x => x[2]),
    arr: Int32Array.from(t, x => x[3]), course: Int32Array.from(t, x => x[4]),
    pietons: [[], [], [[3, 120]], [[2, 120]]],
  };
}

test("itinéraire au plus tôt : attente, trajet, correspondance à pied", () => {
  const r = reseauLigne();
  // départ de A à 18 h 02 avec 1 min de marche : métro de 18 h 10, arrivée en C à 18 h 16, en D à 18 h 18
  const [versC, versD, versB] = arriveesAuPlusTot(r, 18 * 3600 + 120, [[0, 60]], [[[2, 0]], [[3, 0]], [[1, 30]]]);
  assert.equal(versC, 18 * 3600 + 960);
  assert.equal(versD, 18 * 3600 + 1080);
  assert.equal(versB, 18 * 3600 + 780 + 30);
  // dans l'autre sens, rien ne circule
  assert.deepEqual(arriveesAuPlusTot(r, 18 * 3600, [[2, 0]], [[[0, 0]]]), [Infinity]);
  assert.equal(mediane([3, 1, Infinity, 2]), 2);
  assert.equal(mediane([4, 1, 2, 3]), 2.5);
  assert.equal(mediane([]), null);
});

test("matrice porte à porte : le plus rapide entre marche et métro, puis un temps par paire", () => {
  const r = reseauLigne();
  // arrêts posés sur une ligne nord-sud, ~2,2 km entre A et B, B et C ; cinémas X à côté de A, Y à côté de C, Z à 300 m de X
  const arrets = [[48.80, 2.35], [48.82, 2.35], [48.84, 2.35], [48.8401, 2.35]];
  const cinemas = [[48.8001, 2.35], [48.8399, 2.35], [48.8027, 2.35]];
  const departs = [18 * 3600, 18 * 3600 + 300];
  const m = matriceTemps(cinemas, r, arrets, departs);
  // X → Y : 2 min d'accès + attente (0 ou 5 min) + 6 min de métro + 2 min de sortie ≈ 10 à 15 min, médiane ≈ 12,7
  assert.ok(m[0][1] > 10 && m[0][1] < 16, String(m[0][1]));
  // X → Z : 300 m à pied, plus court que le métro
  assert.ok(Math.abs(m[0][2] - minutesMarche(cinemas[0], cinemas[2])) < 1e-9);
  // Y → X : pas de métro dans ce sens, la marche (≈ 77 min) l'emporte
  assert.ok(m[1][0] > 60);
  const s = symetriser(m);
  assert.equal(s[0][1], s[1][0]);
  assert.equal(s[0][1], Math.ceil((m[0][1] + m[1][0]) / 2));
  // format de la base, relu par le site
  const ids = ["X", "Y", "Z"];
  const lignes = encoderTable(ids, s);
  assert.equal(lignes.length, 3);
  assert.equal(lignes[2], "");
  const table = decoderTable({ cinemas: ids, temps: lignes });
  assert.equal(table.tempsTrajet("Y", "X"), s[0][1]);
  assert.equal(table.tempsTrajet("X", "Z"), s[0][2]);
  assert.equal(table.tempsTrajet("X", "X"), 0);
  assert.equal(table.tempsTrajet("X", "W"), null);
});

import { creerTableTrajets, ajusterTable, lireTrajetsPerso, corrigerTrajet, MARGE_TRAJET } from "../web/logique/trajets.js";
test("marge sur chaque trajet et temps corrigés à la main (Beaubourg → Les Halles, 9 déc. 2026)", () => {
  const base = creerTableTrajets([["C0050", "C0159", 8], ["C0050", "C0026", 20]]);
  let t = ajusterTable(base);
  assert.equal(t.tempsTrajet("C0050", "C0159"), 8 + MARGE_TRAJET);
  assert.equal(t.tempsTrajet("C0159", "C0159"), 0);                    // même cinéma : pas de marge
  assert.equal(t.tempsTrajet("C0050", "X"), null);                     // paire inconnue : toujours inconnue
  assert.equal(t.tempsMax, 20 + MARGE_TRAJET);
  let perso = corrigerTrajet({}, "C0159", "C0050", 14);
  t = ajusterTable(base, { perso });
  assert.equal(t.tempsTrajet("C0050", "C0159"), 14);                   // dans les deux sens, marge comprise
  assert.equal(t.tempsTrajet("C0159", "C0050"), 14);
  assert.ok(t.corrige("C0050", "C0159"));
  assert.equal(t.calcule("C0050", "C0159"), 8);
  assert.deepEqual(lireTrajetsPerso(JSON.stringify(perso)), perso);
  assert.deepEqual(lireTrajetsPerso('{"a↔a":3,"b↔c":"x","d↔e":500,"z↔y":5}'), { "y↔z": 5 });
  assert.deepEqual(lireTrajetsPerso("pas du json"), {});
  perso = corrigerTrajet(perso, "C0050", "C0159", null);
  assert.deepEqual(perso, {});
});
