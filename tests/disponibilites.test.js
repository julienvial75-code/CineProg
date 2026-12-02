// Tests des disponibilités habituelles (web/logique/disponibilites.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { horsDisponibilite, plageLibre, erreurDisponibilites } from "../web/logique/disponibilites.js";
import { joursFeries } from "../web/logique/jours.js";

const m = (hhmm) => { const [h, mi] = hhmm.split(":").map(Number); return h * 60 + mi; };
const seance = (heure, duree = 120) => ({ debut: m(heure), fin: m(heure) + 15 + duree });
const DISPOS = { mercredi: { debut: "19:00", fin: "23:30" }, vendredi: { debut: "20:00", fin: "01:00" } };

test("une séance doit tenir entièrement dans la plage du jour, générique compris", () => {
  assert.equal(horsDisponibilite(DISPOS, "2026-12-02", seance("19:30")), false);   // 19:30 → 21:45
  assert.equal(horsDisponibilite(DISPOS, "2026-12-02", seance("18:30")), true);    // commence trop tôt
  assert.equal(horsDisponibilite(DISPOS, "2026-12-02", seance("21:30")), true);    // finit à 23:45
});

test("un jour absent de la grille est libre toute la journée", () => {
  assert.equal(plageLibre(DISPOS, "2026-12-03"), null);
  assert.equal(horsDisponibilite(DISPOS, "2026-12-03", seance("10:00")), false);
  assert.equal(horsDisponibilite(null, "2026-12-02", seance("10:00")), false);
});

test("une plage qui passe minuit accepte les séances de fin de soirée", () => {
  assert.equal(horsDisponibilite(DISPOS, "2026-12-04", seance("22:30", 100)), false);  // 22:30 → 00:25
  assert.equal(horsDisponibilite(DISPOS, "2026-12-04", seance("00:15", 30)), false);   // 00:15 → 01:00
  assert.equal(horsDisponibilite(DISPOS, "2026-12-04", seance("23:30")), true);        // finit à 01:45
});

test("les jours fériés sont libres", () => {
  assert.ok(joursFeries(2026).has("2026-12-25"));
  assert.ok(joursFeries(2027).has("2027-03-29"));                                       // lundi de Pâques 2027
  assert.equal(horsDisponibilite({ vendredi: { debut: "20:00", fin: "23:00" } }, "2026-12-25", seance("14:00")), false);
});

test("contrôle de la grille", () => {
  assert.equal(erreurDisponibilites(DISPOS), null);
  assert.match(erreurDisponibilites({ lundi: { debut: "19:00" } }), /lundi/);
  assert.match(erreurDisponibilites({ funday: { debut: "19:00", fin: "20:00" } }), /inconnu/);
});
