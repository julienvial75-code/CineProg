// Tests des films déjà vus (web/logique/vus.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { lireVus, marquerVu, retirerVu, sansFilmsVus, estVu, MAX_VUS } from "../web/logique/vus.js";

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
