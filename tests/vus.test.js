// Tests des films déjà vus (web/logique/vus.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { lireVus, marquerVu, retirerVu, sansFilmsVus, estVu, MAX_VUS, oublierHorsProgramme } from "../web/logique/vus.js";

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
  assert.deepEqual(lireVus(JSON.stringify([{ film: 1, titre: "A" }, { film: 2, le: "2025-03-02" }]), "2026-12-08"),
    [{ film: "1", titre: "A", le: "2026-12-08" }, { film: "2", titre: "", le: "2025-03-02" }]);
  assert.deepEqual(marquerVu([], { film: 3 }, "2026-12-08")[0], { film: "3", titre: "", le: "2026-12-08" });
});

test("un film qui n'est plus au programme est effacé (sauf marqué depuis moins d'une semaine)", () => {
  const liste = [
    { film: "1", titre: "Encore au programme", le: "2026-10-01" },
    { film: "2", titre: "Parti", le: "2026-11-01" },
    { film: "3", titre: "Marqué hier", le: "2026-12-07" },
    { film: "4", titre: "Sans date" },
  ];
  assert.deepEqual(oublierHorsProgramme(liste, new Set(["1"]), "2026-12-08").map(v => v.film), ["1", "3"]);
  const tous = new Set(["1", "2", "3", "4"]);
  assert.equal(oublierHorsProgramme(liste, tous, "2026-12-08"), liste);      // rien d'effacé : même liste, rien à écrire
});
