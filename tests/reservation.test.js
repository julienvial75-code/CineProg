// Tests des liens de réservation (web/logique/reservation.js), repris de Séquence-Plan.
import { test } from "node:test";
import assert from "node:assert/strict";
import { urlReservation, lienReservation } from "../web/logique/reservation.js";

test("le code court redonne l'adresse de la billetterie", () => {
  assert.equal(urlReservation("u:330091509171"), "https://www.ugc.fr/reservationSeances.html?id=330091509171");
  assert.equal(urlReservation("m:0004:144809"), "https://www.mk2.com/panier/seance/tickets?cinemaId=0004&sessionId=144809");
  assert.equal(urlReservation("x:15286"), "https://achat.maxlinder.com/r/15286");
  assert.equal(urlReservation("https://www.pathe.fr/reservation/123"), "https://www.pathe.fr/reservation/123");
  assert.equal(urlReservation("javascript:alert(1)"), null);
  assert.equal(urlReservation(null), null);
});

test("sans lien direct, la page AlloCiné du cinéma", () => {
  assert.equal(lienReservation({ cinema: "C0159", r: "u:1" }), "https://www.ugc.fr/reservationSeances.html?id=1");
  assert.equal(lienReservation({ cinema: "C0159" }), "https://www.allocine.fr/seance/salle_gen_csalle=C0159.html");
  assert.equal(lienReservation({}), null);
});
