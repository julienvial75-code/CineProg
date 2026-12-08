// Tests des films déjà vus (web/logique/vus.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { lireVus, marquerVu, retirerVu, sansFilmsVus, estVu, MAX_VUS, vuAvantRessortie, moisDe, joursAffiche, suivreAffiche } from "../web/logique/vus.js";

test("lecture : texte illisible ou vide → liste vide", () => {
  assert.deepEqual(lireVus(null), []);
  assert.deepEqual(lireVus("{pas du json"), []);
  assert.deepEqual(lireVus('{"film":1}'), []);
});

test("lecture : identifiants en texte, sans doublon ni entrée invalide", () => {
  const l = lireVus(JSON.stringify([{ film: 123, titre: "A" }, { film: "123", titre: "A bis" }, { titre: "sans id" }, null, { film: "  " }, { film: "B" }]));
  assert.deepEqual(l, [{ film: "123", titre: "A" }, { film: "B", titre: "" }]);
});

test("marquer : en tête, remonte un film déjà vu, limite", () => {
  let l = marquerVu([], { film: 1, titre: "Un" });
  l = marquerVu(l, { film: 2, titre: "Deux" });
  l = marquerVu(l, { film: "1", titre: "Un" });
  assert.deepEqual(l.map(v => v.film), ["1", "2"]);
  assert.ok(estVu(l, 2));
  let grand = [];
  for (let i = 0; i < MAX_VUS + 5; i++) grand = marquerVu(grand, { film: i });
  assert.equal(grand.length, MAX_VUS);
  assert.equal(grand[0].film, String(MAX_VUS + 4));
});

test("retirer et filtrer les séances", () => {
  const vus = marquerVu(marquerVu([], { film: 10 }), { film: "Titre sans id" });
  const seances = [{ film: 10, heure: "14:00" }, { film: 11, heure: "15:00" }, { film: "Titre sans id", heure: "16:00" }];
  assert.deepEqual(sansFilmsVus(seances, vus).map(s => s.film), [11]);
  assert.deepEqual(sansFilmsVus(seances, retirerVu(vus, 10)).map(s => s.film), [10, 11]);
  assert.equal(sansFilmsVus(seances, []), seances);
});

test("dates : entrées anciennes datées du jour, dates gardées, marquage daté", () => {
  const l = lireVus(JSON.stringify([{ film: 1, titre: "A" }, { film: 2, le: "2025-03-02", aff: "2025-05-01", ressorti: "2026-12-08" }]), "2026-12-08");
  assert.deepEqual(l, [{ film: "1", titre: "A", le: "2026-12-08", aff: "2026-12-08" },
    { film: "2", titre: "", le: "2025-03-02", aff: "2025-05-01", ressorti: "2026-12-08" }]);
  assert.deepEqual(marquerVu([], { film: 3 }, "2026-12-08")[0], { film: "3", titre: "", le: "2026-12-08", aff: "2026-12-08" });
});

test("un film ressorti n'est plus masqué, mais garde sa trace", () => {
  const vus = [{ film: "2", titre: "", le: "2025-03-02", aff: "2025-05-01", ressorti: "2026-12-08" }];
  assert.equal(estVu(vus, 2), false);
  assert.deepEqual(sansFilmsVus([{ film: 2 }], vus).map(s => s.film), [2]);
  assert.equal(vuAvantRessortie(vus, 2).le, "2025-03-02");
  assert.equal(moisDe("2025-03-02"), "mars 2025");
  // le marquer de nouveau le masque pour cette sortie-ci
  assert.ok(estVu(marquerVu(vus, { film: 2 }, "2026-12-09"), 2));
});

test("suivre l'affiche : reprise, affiche continue, film disparu", () => {
  const index = { v: 2, films: [
    { id: "1", t: "Repris", j: { "2026-12-10": "C1:1400", "2026-12-20": "C1:1400" } },
    { id: "2", t: "En cours", j: { "2026-12-08": "C1:1400", "2027-01-02": "C1:1400" } },
  ] };
  const affiche = joursAffiche(index);
  assert.deepEqual(affiche.get("1"), { premier: "2026-12-10", dernier: "2026-12-20" });
  const liste = [
    { film: "1", titre: "Repris", le: "2024-11-01", aff: "2025-01-15" },     // absent près de 2 ans : reprise
    { film: "2", titre: "En cours", le: "2026-11-20", aff: "2026-12-01" },   // toujours à l'affiche : aff avance
    { film: "3", titre: "Parti", le: "2025-01-01", aff: "2025-02-01" },      // ne passe plus nulle part
    { film: "4", titre: "Parti récemment", le: "2026-11-01", aff: "2026-11-20" },
  ];
  const vus = suivreAffiche(liste, affiche, "2026-12-08");
  assert.ok(vus.change);
  assert.deepEqual(vus.liste.map(v => [v.film, v.aff, v.ressorti]), [["1", "2025-01-15", "2026-12-08"], ["2", "2027-01-02", undefined], ["3", "2025-02-01", undefined], ["4", "2026-11-20", undefined]]);
  const ec = suivreAffiche(liste, affiche, "2026-12-08", { oublierRessortis: true, oublierAbsents: true });
  assert.deepEqual(ec.liste.map(v => v.film), ["2", "4"]);
  // rien ne change : même liste, aucune écriture
  const stable = [{ film: "2", le: "2026-12-01", aff: "2026-12-25" }];
  const r = suivreAffiche(stable, affiche, "2026-12-08", { oublierAbsents: true });
  assert.equal(r.change, false);
  assert.equal(r.liste, stable);
});
