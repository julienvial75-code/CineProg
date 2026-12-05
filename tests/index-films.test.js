// Recherche d'un film : index film → jours → salles (web/logique/index-films.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { indexerFilms, joursDuFilm, tenirIndexDansLaLimite } from "../web/logique/index-films.js";

const sunshine = { id: "1", t: "Sunshine", to: "Sunshine", a: 2007 };
const station = { id: "2", t: "Station Orbitale" };
const chasseur = { id: "3", t: "La Nuit du chasseur", to: "The Night of the Hunter" };
const docs = [
  { cinema: "C1", jour: "2026-12-06", films: [{ ...station, s: [{ h: "14:00", v: "VF" }] }, { ...chasseur, s: [{ h: "18:00", v: "VO" }] }] },
  { cinema: "C2", jour: "2026-12-06", films: [{ ...station, s: [{ h: "20:00", v: "VO" }] }] },
  { cinema: "C1", jour: "2026-12-07", films: [{ ...station, s: [{ h: "11:00", v: "VF" }, { h: "16:00", v: "VF" }] }] },
  { cinema: "C3", jour: "2026-12-13", films: [{ ...sunshine, s: [{ h: "20:30", v: "VO" }] }] },
  { cinema: "C3", jour: "2026-11-30", films: [{ ...chasseur, s: [{ h: "20:30", v: "VO" }] }] },     // jour passé
  { cinema: "C4", jour: "2026-12-08", films: [{ ...chasseur, s: [] }] },                            // sans séance
];
const JOURS = ["2026-12-06", "2026-12-07", "2026-12-08", "2026-12-13"];
const index = indexerFilms(docs, JOURS);
const jours = (opts) => [...joursDuFilm(index, opts)].sort();

test("l'index note les jours, les salles et celles qui ne donnent le film qu'en VF", () => {
  const f = Object.fromEntries(index.films.map(x => [x.id, x]));
  assert.deepEqual(f["2"].j, { "2026-12-06": "C1~ C2", "2026-12-07": "C1~" });
  assert.deepEqual(f["3"].j, { "2026-12-06": "C1" });
  assert.equal(f["3"].to, "The Night of the Hunter");
  assert.equal(f["2"].to, undefined);
  assert.deepEqual(f["1"].j, { "2026-12-13": "C3" });
});

test("Sunshine ne garde que le dimanche 13 décembre", () => {
  assert.deepEqual(jours({ texte: "sunshine" }), ["2026-12-13"]);
});

test("recherche comme la liste : sans accents ni majuscules, titre original compris", () => {
  assert.deepEqual(jours({ texte: "HUNTER" }), ["2026-12-06"]);
  assert.deepEqual(jours({ texte: "orbitale" }), ["2026-12-06", "2026-12-07"]);
  assert.deepEqual(jours({ texte: "s" }), ["2026-12-06", "2026-12-07", "2026-12-13"]);
});

test("salles choisies, ou toutes avec « Tous les cinémas »", () => {
  assert.deepEqual(jours({ texte: "sunshine", salles: ["C1", "C2"] }), []);
  assert.deepEqual(jours({ texte: "station", salles: ["C2"] }), ["2026-12-06"]);
  assert.deepEqual(jours({ texte: "station", salles: null }), ["2026-12-06", "2026-12-07"]);
});

test("« VO seulement » : une salle qui ne donne qu'en VF un film doublé ne compte pas", () => {
  const doubles = new Set(["2"]);
  assert.deepEqual(jours({ texte: "station", vo: true, doubles }), ["2026-12-06"]);
  assert.deepEqual(jours({ texte: "station", vo: true, doubles, salles: ["C1"] }), []);
  // film proposé seulement en VF : film français, déjà en version originale
  assert.deepEqual(jours({ texte: "station", vo: true, doubles: new Set() }), ["2026-12-06", "2026-12-07"]);
});

test("films vus masqués ; film au calendrier gardé seulement le jour où il est programmé", () => {
  assert.deepEqual(jours({ texte: "station", masques: new Set(["2"]) }), []);
  assert.deepEqual(jours({ texte: "station", epingles: new Map([["2", new Set(["2026-12-07"])]]) }), ["2026-12-07"]);
});

test("recherche vide ou index absent : tous les jours", () => {
  assert.equal(joursDuFilm(index, { texte: "  " }), null);
  assert.equal(joursDuFilm(null, { texte: "station" }), null);
});

test("index trop gros : titres originaux puis jours lointains retirés", () => {
  assert.equal(tenirIndexDansLaLimite(index).allege, false);
  const { index: petit, allege } = tenirIndexDansLaLimite(index, 150);
  assert.equal(allege, true);
  assert.ok(JSON.stringify(petit).length <= 150);
  assert.equal(JSON.stringify(petit).includes("Hunter"), false);
  assert.equal(petit.films.some(f => f.j["2026-12-13"]), false);
});
