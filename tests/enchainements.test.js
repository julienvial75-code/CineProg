// Tests des enchaînements (web/logique/enchainements.js), règle reprise de Séquence-Plan.
import { test } from "node:test";
import assert from "node:assert/strict";
import { enchainementsPossibles, verifierSeance, plageSeance, finSeance, completerReglages, seancesCompatibles } from "../web/logique/enchainements.js";
import { creerTableTrajets } from "../web/logique/trajets.js";

const HALLES = "C0159", BEAUBOURG = "C0050", BERCY = "C0026", AILLEURS = "C9999";
const trajets = creerTableTrajets([[HALLES, BEAUBOURG, 15], [HALLES, BERCY, 20], [BEAUBOURG, BERCY, 20]]);
const JOUR = "2026-12-02";
const s = (film, cinema, heure, duree = 100, jour = JOUR) => ({ film, titre: film, duree, cinema, jour, heure });

test("une séance occupe de son heure à la fin du film, 15 min de pubs comprises", () => {
  assert.deepEqual(plageSeance(s("a", HALLES, "18:00", 100)), { debut: 1080, fin: 1195, dureeConnue: true });
  assert.equal(finSeance(s("a", HALLES, "18:00", 100)), "19:55");
  assert.equal(finSeance(s("a", HALLES, "18:00", null)), null);
});

test("après un film fini à 19 h 55 aux Halles : attente de −10 à 45 min, trajet compris", () => {
  const premier = s("a", HALLES, "18:00", 100);              // fin 19:55
  const seances = [
    s("b", HALLES, "19:50"),        // attente −5 : on arrive pendant les pubs → gardé
    s("c", HALLES, "19:40"),        // attente −15 → trop tôt
    s("d", BEAUBOURG, "20:30"),     // 19:55 + 15 = 20:10, attente 20 → gardé
    s("e", BEAUBOURG, "21:00"),     // attente 50 → trop d'attente
    s("f", AILLEURS, "20:30"),      // trajet inconnu → pas proposé
    s("a", HALLES, "21:00"),        // même film → pas proposé
    s("g", HALLES, "20:30", 100, "2026-12-03"),   // autre jour
  ];
  const r = enchainementsPossibles(premier, seances, { trajets });
  assert.deepEqual(r.map(x => [x.film, x.attente]), [["b", -5], ["d", 20]]);
  // attente maximale réglée à 60 min : la séance de 21 h à Beaubourg revient
  const r60 = enchainementsPossibles(premier, seances, { trajets, reglages: completerReglages({ attenteMax: 60 }) });
  assert.deepEqual(r60.map(x => x.film), ["b", "d", "e"]);
});

test("avant une séance épinglée : ce qui finit à temps pour y aller", () => {
  const epinglee = s("a", BERCY, "21:00");
  const seances = [s("b", HALLES, "18:20", 100), s("c", HALLES, "17:00", 100), s("d", BERCY, "18:50", 110)];
  // b finit à 20:15, + 20 min de trajet = 20:35, attente 25 → gardé ; c finit à 18:55 → 1 h 45 d'attente ; d finit à 20:55 → gardé
  assert.deepEqual(enchainementsPossibles(epinglee, seances, { sens: "avant", trajets }).map(x => x.film), ["d", "b"]);
});

test("les disponibilités, les indisponibilités, les films exclus et les séances déjà choisies sont respectés", () => {
  const premier = s("a", HALLES, "18:00", 100);
  const seances = [s("b", HALLES, "20:00", 100), s("c", BEAUBOURG, "20:30", 90)];
  assert.equal(enchainementsPossibles(premier, seances, { trajets, dispos: { mercredi: { debut: "17:00", fin: "21:30" } } }).length, 0);
  const psg = [{ id: "p", nom: "Match du PSG", date: JOUR, debut: "21:00", fin: "23:00" }];
  assert.deepEqual(enchainementsPossibles(premier, seances, { trajets, empechements: psg }).map(x => x.film), []);
  assert.deepEqual(enchainementsPossibles(premier, seances, { trajets, exclure: new Set(["b"]) }).map(x => x.film), ["c"]);
  assert.deepEqual(enchainementsPossibles(premier, seances, { trajets, choisies: [s("b", BERCY, "14:00")] }).map(x => x.film), ["c"]);
  assert.deepEqual(enchainementsPossibles(premier, seances, { trajets, choisies: [s("z", BERCY, "21:00")] }).map(x => x.film), []);
});

test("vérification d'une séance face aux séances déjà choisies", () => {
  const choisie = s("a", HALLES, "18:00", 100);              // 18:00 → 19:55
  assert.equal(verifierSeance(s("b", HALLES, "19:00"), [choisie]).etat, "conflit");
  assert.equal(verifierSeance(s("b", HALLES, "20:00"), [choisie], { trajets }).etat, "libre");
  assert.equal(verifierSeance(s("b", HALLES, "19:50"), [choisie], { trajets }).etat, "serre");      // pendant les pubs
  const v = verifierSeance(s("b", BERCY, "20:05"), [choisie], { trajets });
  assert.equal(v.etat, "serre"); assert.equal(v.trajet, 20); assert.equal(v.ecart, -10);
  assert.equal(verifierSeance(s("b", HALLES, "19:00", 100, "2026-12-03"), [choisie]).etat, "libre");
});

test("réglages : attente maximale bornée de 20 à 90 min", () => {
  assert.equal(completerReglages({ attenteMax: 5 }).attenteMax, 20);
  assert.equal(completerReglages({ attenteMax: 200 }).attenteMax, 90);
  assert.equal(completerReglages({}).attenteMax, 45);
});

test("séances compatibles avec l'emploi du temps", () => {
  const seances = [s("a", HALLES, "14:00"), s("b", HALLES, "20:00")];
  assert.deepEqual(seancesCompatibles(seances, { dispos: { mercredi: { debut: "19:00", fin: "23:00" } } }).map(x => x.film), ["b"]);
});
