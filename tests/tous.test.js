// Case « Tous les cinémas » : documents par jour qui réunissent toutes les salles (web/logique/tous.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { agregerJour, deplierJour, tenirDansLaLimite, agregerParJour } from "../web/logique/tous.js";

const film1 = { id: "1", t: "La Nuit du chasseur", a: 1955, d: 93, p: "https://x/a.jpg", g: ["Thriller"] };
const film2 = { id: "2", t: "Station Orbitale", a: 2026, d: 128 };
const docs = [
  { cinema: "C2", jour: "2026-12-06", films: [{ ...film1, s: [{ h: "20:00", v: "VO", r: "https://resa/1" }] }] },
  { cinema: "C1", jour: "2026-12-06", films: [{ ...film2, s: [{ h: "14:00", v: "VF" }] }, { ...film1, s: [{ h: "18:00", v: "VO" }] }] },
  { cinema: "C3", jour: "2026-12-06", films: [] },
];

test("chaque film n'est écrit qu'une fois, les salles sans séance sont omises", () => {
  const a = agregerJour(docs);
  assert.equal(a.films.length, 2);
  assert.deepEqual(a.salles.map(x => x.c), ["C1", "C2"]);
  assert.deepEqual(a.films[a.salles[1].f[0].i], film1);
});

test("aller-retour : les mêmes documents que pour les salles choisies", () => {
  const retour = deplierJour(agregerJour(docs), "2026-12-06");
  assert.deepEqual(retour, [docs[1], docs[0]].map(d => ({ ...d, films: d.films.map(({ s, ...f }) => ({ ...f, s })) })));
});

test("document trop gros : les liens de réservation sont retirés", () => {
  const a = agregerJour(docs);
  assert.equal(tenirDansLaLimite(a).allege, false);
  const { agrege, allege } = tenirDansLaLimite(a, 100);
  assert.equal(allege, true);
  assert.equal(JSON.stringify(agrege).includes("resa"), false);
  assert.equal(agrege.salles[1].f[0].s[0].h, "20:00");
});

test("un document pour chaque jour demandé, même vide", () => {
  const m = agregerParJour([...docs, { cinema: "C1", jour: "2026-12-07", films: [{ ...film2, s: [{ h: "11:00" }] }] }], ["2026-12-06", "2026-12-07", "2026-12-08"]);
  assert.deepEqual([...m.keys()], ["2026-12-06", "2026-12-07", "2026-12-08"]);
  assert.deepEqual(m.get("2026-12-08"), { films: [], salles: [] });
  assert.equal(m.get("2026-12-07").salles.length, 1);
});

test("documents vides ou absents", () => {
  assert.deepEqual(deplierJour(null, "2026-12-06"), []);
  assert.deepEqual(agregerJour(), { films: [], salles: [] });
});
