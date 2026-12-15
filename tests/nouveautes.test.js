// « Quoi de neuf » : nouveaux films de la semaine, salle par salle (web/logique/nouveautes.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { joursDeLaSemaine, programmeDeLaSemaine, referencePour, calculerNouveautes, aMontrer, nouveautesDeMesSalles } from "../web/logique/nouveautes.js";

const film = (id, t, s = [{ h: "20:00" }], extra = {}) => ({ id, t, s, ...extra });
const semaine1 = "2026-12-09", semaine2 = "2026-12-16";
const avant = [
  { cinema: "C1", jour: "2026-12-09", films: [film("1", "Sunshine"), film("2", "Station Orbitale")] },
  { cinema: "C1", jour: "2026-12-12", films: [film("3", "La Nuit du chasseur")] },
  { cinema: "C2", jour: "2026-12-10", films: [film("2", "Station Orbitale")] },
];
const apres = [
  { cinema: "C1", jour: "2026-12-15", films: [film("9", "Mardi d'avant")] },                       // hors semaine
  { cinema: "C1", jour: "2026-12-16", films: [film("1", "Sunshine"), film("4", "Avant l'aube", undefined, { p: "https://x/a.jpg" })] },
  { cinema: "C1", jour: "2026-12-19", films: [film("3", "La Nuit du chasseur"), film("5", "Rio Bravo")] },
  { cinema: "C2", jour: "2026-12-18", films: [film("4", "Avant l'aube"), film("2", "Station Orbitale")] },
  { cinema: "C2", jour: "2026-12-17", films: [film("6", "Sans séance", [])] },                      // sans horaire
  { cinema: "C3", jour: "2026-12-16", films: [film("7", "Salle nouvelle")] },                       // pas de référence
  { cinema: "C1", jour: "2026-12-23", films: [film("8", "Plus tard")] },                            // semaine suivante
];

test("les jours d'une semaine de cinéma vont du mercredi au mardi", () => {
  assert.deepEqual(joursDeLaSemaine(semaine2), ["2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20", "2026-12-21", "2026-12-22"]);
});

test("le programme de la semaine note les films de chaque salle, sans les jours hors semaine ni les films sans horaire", () => {
  assert.deepEqual(programmeDeLaSemaine(avant, joursDeLaSemaine(semaine1)), { C1: "1 2 3", C2: "2" });
  assert.deepEqual(programmeDeLaSemaine(apres, joursDeLaSemaine(semaine2)), { C1: "1 3 4 5", C2: "2 4", C3: "7" });
});

test("un film est nouveau dans une salle s'il n'y passait pas la semaine d'avant ; premier jour noté", () => {
  const ref = programmeDeLaSemaine(avant, joursDeLaSemaine(semaine1));
  const n = calculerNouveautes(apres, joursDeLaSemaine(semaine2), ref);
  assert.deepEqual(n, [
    { id: "4", t: "Avant l'aube", p: "https://x/a.jpg", c: { C1: "2026-12-16", C2: "2026-12-18" } },
    { id: "5", t: "Rio Bravo", c: { C1: "2026-12-19" } },
  ]);
});

test("la référence : semaine d'avant, ou celle déjà gardée si le passage complet est relancé", () => {
  const garde1 = { semaine: semaine1, programme: { C1: "1" }, reference: null };
  assert.deepEqual(referencePour(garde1, semaine2), { semaine: semaine1, programme: { C1: "1" } });
  assert.equal(referencePour(garde1, semaine1), null);
  const garde2 = { semaine: semaine2, programme: { C1: "1 4" }, reference: { semaine: semaine1, programme: { C1: "1" } } };
  assert.deepEqual(referencePour(garde2, semaine2), { semaine: semaine1, programme: { C1: "1" } });
  assert.equal(referencePour(null, semaine2), null);
  assert.equal(referencePour(garde2, semaine1), null);
});

test("la fenêtre se montre une fois par relevé complet fini", () => {
  const releve = { complet: { semaine: semaine2, termine: true } };
  assert.equal(aMontrer(releve, semaine1), true);
  assert.equal(aMontrer(releve, undefined), true);
  assert.equal(aMontrer(releve, semaine2), false);
  assert.equal(aMontrer({ complet: { semaine: semaine2, termine: false } }, semaine1), false);
  assert.equal(aMontrer(null, null), false);
});

test("mes salles : seulement leurs nouveautés, groupées par cinéma dans l'ordre donné", () => {
  const doc = { semaine: semaine2, films: calculerNouveautes(apres, joursDeLaSemaine(semaine2), programmeDeLaSemaine(avant, joursDeLaSemaine(semaine1))) };
  assert.deepEqual(nouveautesDeMesSalles(doc, ["C2", "C1", "C9"]), [
    { cinema: "C2", films: [{ id: "4", t: "Avant l'aube", p: "https://x/a.jpg", jour: "2026-12-18" }] },
    { cinema: "C1", films: [{ id: "4", t: "Avant l'aube", p: "https://x/a.jpg", jour: "2026-12-16" }, { id: "5", t: "Rio Bravo", jour: "2026-12-19" }] },
  ]);
  assert.deepEqual(nouveautesDeMesSalles(doc, ["C9"]), []);
  assert.deepEqual(nouveautesDeMesSalles(null, ["C1"]), []);
});
