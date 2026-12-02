// Tests des indisponibilités (web/logique/empechements.js), repris de Séquence-Plan.
import { test } from "node:test";
import assert from "node:assert/strict";
import { empechementsDu, empechementDeSeance, placePourSeance, erreurEmpechement, empechementsAVenir, texteEmpechement } from "../web/logique/empechements.js";

const PSG = { id: "a", nom: "Match du PSG", date: "2026-12-02", debut: "21:00", fin: "23:00" };   // mercredi
const SPORT = { id: "b", nom: "Sport", jour: "mardi", debut: "19:00", fin: "20:30" };
const FETE = { id: "c", nom: "Fête", date: "2026-12-05", debut: "22:00", fin: "02:00" };
const m = (hhmm) => { const [h, mi] = hhmm.split(":").map(Number); return h * 60 + mi; };
const seance = (heure, duree = 120) => ({ debut: m(heure), fin: m(heure) + 15 + duree });   // pubs comprises

test("un empêchement daté ne vaut que ce jour-là, un récurrent chaque semaine", () => {
  assert.equal(empechementsDu([PSG, SPORT], "2026-12-02").length, 1);
  assert.equal(empechementsDu([PSG, SPORT], "2026-12-03").length, 0);
  assert.deepEqual(empechementsDu([SPORT], "2026-12-08").map(x => x.e.nom), ["Sport"]);
  assert.deepEqual(empechementsDu([SPORT], "2026-12-15").map(x => x.e.nom), ["Sport"]);
});

test("une séance de 19 h qui finit pendant le match est signalée, pas une séance finie avant", () => {
  assert.equal(empechementDeSeance([PSG], "2026-12-02", seance("19:00"))?.nom, "Match du PSG");    // 19:00 → 21:15
  assert.equal(empechementDeSeance([PSG], "2026-12-02", seance("18:30")), null);                   // 18:30 → 20:45
  assert.equal(empechementDeSeance([PSG], "2026-12-02", seance("22:30"))?.nom, "Match du PSG");
  assert.equal(empechementDeSeance([PSG], "2026-12-02", seance("23:00")), null);
  assert.equal(empechementDeSeance([PSG], "2026-12-03", seance("21:00")), null);
});

test("un empêchement qui finit après minuit touche aussi le début de nuit du lendemain et les séances de 00 h 15", () => {
  assert.equal(empechementDeSeance([FETE], "2026-12-05", seance("20:30"))?.nom, "Fête");
  assert.equal(empechementDeSeance([FETE], "2026-12-05", seance("00:15", 90))?.nom, "Fête");
  assert.deepEqual(empechementsDu([FETE], "2026-12-06").map(x => [x.debut, x.fin]), [[0, 120]]);
});

test("place pour une séance : dans les disponibilités, une fois l'empêchement retiré", () => {
  // dispo 18:30-23:30, match 21:00-23:00 : il reste 18:30-21:00 (2 h 30), assez pour une séance
  assert.equal(placePourSeance([PSG], "2026-12-02", { debut: "18:30", fin: "23:30" }), true);
  // dispo 20:00-23:59 : 1 h avant le match, 59 min après : pas de place
  assert.equal(placePourSeance([PSG], "2026-12-02", { debut: "20:00", fin: "23:59" }), false);
  // sans disponibilités réglées (libre toute la journée) : toujours de la place
  assert.equal(placePourSeance([{ ...PSG, debut: "14:00", fin: "20:00" }], "2026-12-02"), true);
  assert.equal(placePourSeance([], "2026-12-02", { debut: "20:00", fin: "21:00" }), true);
});

test("formulaire : nom, date ou jour, heures obligatoires", () => {
  assert.match(erreurEmpechement({ date: "2026-12-02", debut: "21:00", fin: "23:00" }), /nom/);
  assert.match(erreurEmpechement({ nom: "PSG", debut: "21:00", fin: "23:00" }), /date/);
  assert.match(erreurEmpechement({ nom: "PSG", date: "2026-12-02", debut: "21:00", fin: "21:00" }), /identiques/);
  assert.match(erreurEmpechement({ nom: "PSG", date: "2026-11-20", debut: "21:00", fin: "23:00" }, "2026-11-28"), /passée/);
  assert.equal(erreurEmpechement({ nom: "PSG", date: "2026-12-02", debut: "21:00", fin: "23:00" }, "2026-11-28"), null);
  assert.equal(erreurEmpechement({ nom: "Sport", jour: "mardi", debut: "19:00", fin: "20:30" }, "2026-11-28"), null);
  assert.equal(texteEmpechement(PSG), "Match du PSG (21:00–23:00)");
});

test("les empêchements passés sont oubliés, les récurrents gardés", () => {
  assert.deepEqual(empechementsAVenir([{ ...PSG, date: "2026-11-01" }, SPORT, PSG], "2026-11-28").map(e => e.id), ["a", "b"]);
});
