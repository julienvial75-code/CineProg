// Tests des enchaînements (web/logique/enchainements.js), règle reprise de Séquence-Plan.
import { test } from "node:test";
import assert from "node:assert/strict";
import { enchainementsPossibles, verifierSeance, plageSeance, finSeance, completerReglages, seancesCompatibles, bornesAttente, lireReglages, programmesDuJour } from "../web/logique/enchainements.js";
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
  // cas signalé par Julien : fin 19:55 aux Halles, séance à 19:45 à Beaubourg (15 min de trajet) : arrivée 20:10, 25 min après
  // l'heure, le film a commencé. Avant, seul le chevauchement sans trajet comptait (19:45 + 10 ≥ 19:55) : rien n'était barré.
  const loin = verifierSeance(s("b", BEAUBOURG, "19:45"), [choisie], { trajets });
  assert.deepEqual([loin.etat, loin.cause, loin.apres, loin.trajet, loin.ecart], ["conflit", "trajet", true, trajets.tempsTrajet(HALLES, BEAUBOURG), 19 * 60 + 45 - (19 * 60 + 55) - trajets.tempsTrajet(HALLES, BEAUBOURG)]);
  assert.equal(verifierSeance(choisie, [s("b", BEAUBOURG, "19:45")], { trajets }).apres, false);   // vu depuis l'autre séance
  assert.equal(verifierSeance(s("b", AILLEURS, "19:45"), [choisie], { trajets }).etat, "serre");   // trajet inconnu : pas barrée
  assert.equal(verifierSeance(s("b", HALLES, "19:00"), [choisie]).cause, "chevauche");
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

test("attente minimale réglable, et arrivée pendant les pubs", () => {
  const premier = s("a", HALLES, "18:00", 100);              // fin 19:55
  const seances = [s("b", HALLES, "19:50"), s("c", HALLES, "20:00"), s("d", HALLES, "20:10"), s("e", BEAUBOURG, "20:20")];
  // par défaut : de −10 à 45 min
  assert.deepEqual(bornesAttente(completerReglages({})), { min: -10, max: 45 });
  assert.deepEqual(enchainementsPossibles(premier, seances, { trajets }).map(x => x.film), ["b", "c", "d", "e"]);
  // sans arriver pendant les pubs : b (attente −5) disparaît
  const sansPubs = completerReglages({ pendantPubs: false });
  assert.deepEqual(bornesAttente(sansPubs), { min: 0, max: 45 });
  assert.deepEqual(enchainementsPossibles(premier, seances, { trajets, reglages: sansPubs }).map(x => x.film), ["c", "d", "e"]);
  // au moins 10 min : c (5 min) et e (19:55 + 15 = 20:10, 10 min) → c disparaît, e reste
  const dix = completerReglages({ attenteMin: 10 });
  assert.deepEqual(enchainementsPossibles(premier, seances, { trajets, reglages: dix }).map(x => [x.film, x.attente]), [["d", 15], ["e", 10]]);
});

test("réglages : attente minimale bornée de 0 à 30 min et jamais au-dessus de la maximale ; lecture du navigateur", () => {
  assert.equal(completerReglages({ attenteMin: -5 }).attenteMin, 0);
  assert.equal(completerReglages({ attenteMin: 50 }).attenteMin, 30);
  assert.equal(completerReglages({ attenteMin: 30, attenteMax: 20 }).attenteMin, 20);
  assert.equal(completerReglages({ pendantPubs: "non" }).pendantPubs, true);
  assert.deepEqual(lireReglages('{"attenteMin":5,"attenteMax":60,"pendantPubs":false}'), completerReglages({ attenteMin: 5, attenteMax: 60, pendantPubs: false }));
  assert.equal(lireReglages("pas du json").attenteMax, 45);
  assert.equal(lireReglages("[1]").attenteMax, 45);
});

test("séance de nuit : comptée après minuit", () => {
  assert.equal(plageSeance({ ...s("a", HALLES, "00:15"), n: 1 }).debut, 1455);
});

test("idées de programmes : le plus de films, puis le moins d'attente et de trajet", () => {
  const seances = [
    s("a", HALLES, "14:00", 100),     // 14:00 → 15:55
    s("b", HALLES, "16:00", 100),     // 16:00 → 17:55 (5 min après a)
    s("b", BEAUBOURG, "16:30", 100),  // 15 min de trajet depuis les Halles, 20 min d'attente : moins bien que b aux Halles
    s("c", BERCY, "18:30", 90),       // 17:55 + 20 = 18:15, 15 min d'attente
    s("d", HALLES, "18:00", 90),      // 5 min après b
    s("e", AILLEURS, "18:00", 90),    // trajet inconnu : jamais enchaîné
  ];
  const p = programmesDuJour(seances, { trajets });
  // premier : un programme de trois films (a, b, puis d sur place, sans attente) plutôt que c à Bercy
  assert.deepEqual(p[0].seances.map(x => `${x.film}@${x.cinema}`), [`a@${HALLES}`, `b@${HALLES}`, `d@${HALLES}`]);
  assert.deepEqual(p[0].liens, [{ trajet: 0, attente: 5 }, { trajet: 0, attente: 5 }]);
  assert.equal(p[0].attenteTotale, 10);
  // idées variées : « a + b + c » partage deux films sur trois avec la première, il n'est pas reproposé, ni « a + b » seul
  assert.ok(!p.some(x => x.seances.length === 3 && x.seances.some(y => y.film === "c") && x.seances.some(y => y.film === "a")));
  assert.ok(p.every(x => x.seances.length >= 2 && !x.seances.some(y => y.film === "e")));
  assert.ok(!p.some(x => x.seances.length === 2 && x.seances.every(y => ["a", "b"].includes(y.film))));
  // exactement 2 films : des doubles programmes, « a + b » sur place en tête (5 min d'attente)
  const doubles = programmesDuJour(seances, { trajets, longueur: 2 });
  assert.ok(doubles.length >= 1 && doubles.every(x => x.seances.length === 2));
  // idées variées : deux idées ne reprennent jamais la même séance
  const vues = doubles.flatMap(x => x.seances.map(y => `${y.film}@${y.cinema}@${y.heure}`));
  assert.equal(new Set(vues).size, vues.length);
  assert.equal(doubles[0].attenteTotale, 5);
  // une arrivée pendant les pubs compte comme de l'attente : 5 min de retard = 5 min d'attente
  const pubs = programmesDuJour([s("a", HALLES, "14:00", 100), s("b", HALLES, "15:50", 100)], { trajets });
  assert.deepEqual([pubs[0].liens[0].attente, pubs[0].attenteTotale], [-5, 5]);
  // longueur maximale à 2 : seulement des doubles programmes
  assert.ok(programmesDuJour(seances, { trajets, longueurMax: 2 }).every(x => x.seances.length === 2));
  // disponibilités : libre à partir de 16 h le mercredi → a disparaît
  assert.ok(programmesDuJour(seances, { trajets, dispos: { mercredi: { debut: "16:00", fin: "23:00" } } })
    .every(x => !x.seances.some(y => y.film === "a")));
  assert.deepEqual(programmesDuJour([s("a", HALLES, "14:00")], { trajets }), []);
});
