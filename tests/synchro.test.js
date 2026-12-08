// Tests de la copie des réglages dans le compte Google facultatif (web/logique/synchro.js, étape 8).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CLES, fusionner, reunir, exportDonnees } from "../web/logique/synchro.js";

const x = (v, t) => ({ v: typeof v === "string" ? v : JSON.stringify(v), t });

test("compte vide : tout part de cet appareil", () => {
  const r = fusionner({ salles: x(["C1"], 10), vo: x("1", 5) }, {}, { premiere: true });
  assert.deepEqual(r.versLocal, []);
  assert.equal(r.versDistant, true);
  assert.deepEqual(r.donnees.salles, x(["C1"], 10));
});

test("appareil neuf : tout vient du compte", () => {
  const r = fusionner({}, { salles: x(["C1", "C2"], 10), dispos: x({ lundi: { debut: "19:00", fin: "23:00" } }, 8) }, { premiere: true });
  assert.deepEqual(r.versLocal.sort(), ["dispos", "salles"]);
  assert.equal(r.versDistant, false);
});

test("première connexion : les salles, empêchements et épingles des deux appareils s'additionnent, le reste suit le compte", () => {
  const local = {
    salles: x(["C1", "C3"], 50),
    empechements: x([{ id: "a", nom: "Match" }, { id: "b", nom: "Dîner" }], 50),
    soirees: x({ "2026-12-05": [{ cinema: "C1", film: 1, heure: "20:00" }], "2026-12-06": [{ cinema: "C3", film: 2, heure: "14:00" }] }, 50),
    vo: x("1", 50),
  };
  const distant = {
    salles: x(["C1", "C2"], 10),
    empechements: x([{ id: "a", nom: "Match" }], 10),
    soirees: x({ "2026-12-05": [{ cinema: "C1", film: 1, heure: "20:00" }, { cinema: "C2", film: 3, heure: "22:00" }] }, 10),
    vo: x("0", 10),
  };
  const r = fusionner(local, distant, { premiere: true, maintenant: 99 });
  assert.deepEqual(JSON.parse(r.donnees.salles.v), ["C1", "C2", "C3"]);
  assert.deepEqual(JSON.parse(r.donnees.empechements.v).map(e => e.id), ["a", "b"]);
  const s = JSON.parse(r.donnees.soirees.v);
  assert.deepEqual(s["2026-12-05"].map(e => e.film), [1, 3]);
  assert.deepEqual(s["2026-12-06"].map(e => e.film), [2]);
  assert.equal(r.donnees.vo.v, "0", "un réglage simple suit le compte");
  assert.equal(r.donnees.salles.t, 99);
  assert.deepEqual(r.versLocal.sort(), ["salles", "soirees", "vo"], "les empêchements de cet appareil contenaient déjà ceux du compte");
  assert.equal(r.versDistant, true);
});

test("ensuite, la modification la plus récente gagne (décocher une salle doit tenir)", () => {
  const r = fusionner({ salles: x(["C1"], 200), vo: x("0", 100) }, { salles: x(["C1", "C2"], 150), vo: x("1", 180) });
  assert.equal(r.donnees.salles.v, JSON.stringify(["C1"]));
  assert.equal(r.donnees.vo.v, "1");
  assert.deepEqual(r.versLocal, ["vo"]);
  assert.equal(r.versDistant, true);
});

test("rien à faire quand les deux côtés sont identiques", () => {
  const d = { salles: x(["C1"], 10) };
  const r = fusionner(d, structuredClone(d));
  assert.deepEqual(r.versLocal, []);
  assert.equal(r.versDistant, false);
});

test("valeurs abîmées ou clés inconnues ignorées", () => {
  const r = fusionner({ inconnue: x("1", 1), vo: { v: 3, t: 1 } }, { salles: { v: "x".repeat(300000), t: 1 } });
  assert.deepEqual(r.donnees, {});
  assert.equal(reunir("salles", "[pas du json", '["C1"]'), '["C1"]');
});

test("export : lisible, avec les dates", () => {
  const t = JSON.parse(exportDonnees({ email: "a@b.fr", uid: "u1", donnees: { salles: x(["C1"], Date.UTC(2026, 11, 3)) }, maintenant: new Date(Date.UTC(2026, 11, 4)) }));
  assert.deepEqual(t.reglages.salles, { valeur: ["C1"], modifie: "2026-12-03T00:00:00.000Z" });
  assert.equal(t.compte.email, "a@b.fr");
});

test("firestore.rules accepte exactement les clés copiées", () => {
  const regles = readFileSync(new URL("../firestore.rules", import.meta.url), "utf8");
  const m = regles.match(/donnees\.keys\(\)\.hasOnly\(\[([^\]]*)\]\)/);
  assert.ok(m, "règle utilisateurs/{uid} trouvée");
  assert.deepEqual(JSON.parse(`[${m[1]}]`).sort(), [...CLES].sort());
});

test("première connexion : les films déjà vus des deux appareils s'additionnent", () => {
  const r = fusionner({ vus: x([{ film: "1", titre: "A" }, { film: "3", titre: "C" }], 50) },
    { vus: x([{ film: "2", titre: "B" }, { film: "1", titre: "A" }], 10) }, { premiere: true, maintenant: 99 });
  assert.deepEqual(JSON.parse(r.donnees.vus.v).map(v => v.film), ["2", "1", "3"]);
});

test("première connexion : les films qui ne m'intéressent pas s'additionnent aussi", () => {
  const r = fusionner({ ecartes: x([{ film: "7", titre: "G" }], 50) },
    { ecartes: x([{ film: "8", titre: "H" }, { film: "7", titre: "G" }], 10) }, { premiere: true, maintenant: 99 });
  assert.deepEqual(JSON.parse(r.donnees.ecartes.v).map(v => v.film), ["8", "7"]);
});

test("films vus des deux côtés : le marquage le plus récent, le dernier jour d'affiche le plus tardif", () => {
  const r = fusionner({ vus: x([{ film: "1", titre: "A", le: "2026-12-05", aff: "2026-12-05" }], 50) },
    { vus: x([{ film: "1", titre: "A", le: "2025-01-01", aff: "2026-12-30", ressorti: "2026-12-01" }], 10) }, { premiere: true, maintenant: 99 });
  assert.deepEqual(JSON.parse(r.donnees.vus.v), [{ film: "1", titre: "A", le: "2026-12-05", aff: "2026-12-30" }]);
});
