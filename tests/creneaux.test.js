// Tests de l'étape 4 : disponibilités et indisponibilités gardées dans le navigateur, séances compatibles.
import { test } from "node:test";
import assert from "node:assert/strict";
import { lireDispos } from "../web/logique/disponibilites.js";
import { lireEmpechements } from "../web/logique/empechements.js";
import { raisonHorsCreneau, plageSeancePlat } from "../web/logique/programme.js";

const DISPOS = { mercredi: { debut: "19:00", fin: "23:30" }, vendredi: { debut: "20:00", fin: "01:00" } };
const s = (jour, heure, duree = 100, n = 0) => ({ jour, heure, duree, n });

test("la grille relue du navigateur ne garde que des jours valides", () => {
  assert.deepEqual(lireDispos(JSON.stringify(DISPOS)), DISPOS);
  assert.deepEqual(lireDispos(JSON.stringify({ mercredi: { debut: "19:00", fin: "19:00" }, jeudi: { debut: "x" }, lundi: null, foo: { debut: "10:00", fin: "11:00" } })), {});
  assert.deepEqual(lireDispos("pas du json"), {});
  assert.deepEqual(lireDispos(null), {});
  assert.deepEqual(lireDispos("[1]"), {});
});

test("les indisponibilités relues du navigateur oublient les mal formées et les passées", () => {
  const l = [
    { id: "a", nom: "Match du PSG", date: "2026-12-05", debut: "21:00", fin: "23:00" },
    { id: "b", nom: "Vieux", date: "2026-11-01", debut: "21:00", fin: "23:00" },
    { id: "c", nom: "Chorale", jour: "mardi", debut: "19:00", fin: "21:00" },
    { id: "d", nom: "", date: "2026-12-05", debut: "21:00", fin: "23:00" },
    { nom: "Sans id", date: "2026-12-05", debut: "21:00", fin: "23:00" },
  ];
  assert.deepEqual(lireEmpechements(JSON.stringify(l), "2026-12-03").map(e => e.id), ["a", "c"]);
  assert.deepEqual(lireEmpechements("{", "2026-12-03"), []);
});

test("une séance de nuit compte après minuit dans sa plage", () => {
  assert.deepEqual(plageSeancePlat(s("2026-12-04", "00:15", 90, 1)), { debut: 1455, fin: 1560 });
  assert.deepEqual(plageSeancePlat({ jour: "2026-12-04", heure: "20:00", duree: null }), { debut: 1200, fin: 1335 });
});

test("raison pour laquelle une séance ne va pas", () => {
  const opts = { dispos: DISPOS, empechements: [{ id: "a", nom: "Match du PSG", date: "2026-12-02", debut: "21:00", fin: "23:00" }] };
  assert.equal(raisonHorsCreneau(s("2026-12-02", "19:00"), { dispos: DISPOS }), null);              // 19:00 → 20:55
  assert.deepEqual(raisonHorsCreneau(s("2026-12-02", "17:00"), opts), { type: "dispo", texte: "libre à partir de 19:00" });
  assert.deepEqual(raisonHorsCreneau(s("2026-12-02", "22:00"), { dispos: DISPOS }), { type: "dispo", texte: "libre jusqu'à 23:30" });
  assert.deepEqual(raisonHorsCreneau(s("2026-12-02", "20:00"), opts), { type: "empechement", texte: "Match du PSG" });
  assert.equal(raisonHorsCreneau(s("2026-12-03", "10:00"), opts), null);                            // jeudi : libre
  assert.equal(raisonHorsCreneau(s("2026-12-04", "23:00", 90), opts), null);                        // vendredi, fin 00:45 < 01:00
  assert.equal(raisonHorsCreneau(s("2026-12-04", "00:10", 30, 1), opts), null);                     // nuit de vendredi, fin 00:55
  assert.deepEqual(raisonHorsCreneau(s("2026-12-02", "00:10", 30, 1), opts), { type: "dispo", texte: "libre jusqu'à 23:30" });
  assert.equal(raisonHorsCreneau(s("2026-12-02", "08:00"), {}), null);                               // rien de réglé
});

test("une indisponibilité de la veille qui passe minuit touche les séances du matin", () => {
  const em = [{ id: "f", nom: "Fête", date: "2026-12-04", debut: "22:00", fin: "02:00" }];
  assert.deepEqual(raisonHorsCreneau(s("2026-12-05", "01:00", 60), { empechements: em }), { type: "empechement", texte: "Fête" });
  assert.deepEqual(raisonHorsCreneau(s("2026-12-04", "00:30", 60, 1), { empechements: em }), { type: "empechement", texte: "Fête" });
});
