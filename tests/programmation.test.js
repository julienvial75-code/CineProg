// Programmation automatique (web/logique/programmation.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { programmerSemaine } from "../web/logique/programmation.js";
import { creerTableTrajets } from "../web/logique/trajets.js";

// semaine du mercredi 9 au mardi 15 décembre 2026
const JOURS = ["2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15"];
const RYTHME = { lundi: 0, mardi: 0, mercredi: 1, jeudi: 1, vendredi: 2, samedi: 3, dimanche: 4 };
const s = (film, jour, heure, cinema = "C1", duree = 100) => ({ film, titre: `Film ${film}`, duree, cinema, jour, heure, n: 0, v: null });
const trajets = creerTableTrajets([["C1", "C2", 20], ["C1", "C9", 30], ["C2", "C9", 25]]);
const base = { jours: JOURS, rythme: RYTHME, salles: ["C1", "C2"], trajets };

test("chaque film coché trouve une séance, sans chevauchement et dans le rythme", () => {
  const seances = [
    s("a", "2026-12-12", "14:00"), s("a", "2026-12-12", "20:00"),
    s("b", "2026-12-12", "14:00", "C2"), s("b", "2026-12-12", "16:30", "C2"),
    s("c", "2026-12-12", "14:00"),
    s("d", "2026-12-14", "20:00"),                // lundi : rythme 0
    s("d", "2026-12-13", "11:00"),
  ];
  const r = programmerSemaine({ ...base, seances, films: ["a", "b", "c", "d"] });
  assert.ok(r.scenarios.length >= 1);
  const sc = r.scenarios[0];
  assert.equal(sc.nb, 4);
  assert.deepEqual(sc.manquants, []);
  const par = Object.fromEntries(sc.nouvelles.map(x => [x.film, `${x.jour} ${x.heure}`]));
  assert.equal(par.c, "2026-12-12 14:00");      // seule séance de c
  assert.equal(par.d, "2026-12-13 11:00");      // pas le lundi
  assert.equal(par.b, "2026-12-12 16:30");      // 14 h est pris par c ; 16 h 30 : c finit à 15 h 55, 20 min de trajet → 16 h 15
  assert.equal(par.a, "2026-12-12 20:00");
});

test("le rythme limite le nombre de films par jour ; si tout ne rentre pas, on dit lesquels manquent", () => {
  const seances = [s("a", "2026-12-09", "14:00"), s("b", "2026-12-09", "18:00"), s("c", "2026-12-09", "21:00")];
  const r = programmerSemaine({ ...base, seances, films: ["a", "b", "c", "z"] });
  const dansLeRythme = r.scenarios.filter(x => !x.auDela.length);
  const sc = dansLeRythme[0];
  assert.equal(sc.nb, 1);                        // mercredi : 1 film
  assert.equal(sc.manquants.length, 3);
  assert.ok(sc.manquants.some(m => m.id === "z" && /plus de séance/.test(m.raison)));
  // plusieurs scénarios : un film différent dans chacun
  assert.equal(dansLeRythme.length, 2);
  assert.equal(new Set(dansLeRythme.map(x => x.nouvelles[0].film)).size, 2);
  // et d'abord, au-delà du rythme, celui qui case les trois films
  assert.equal(r.scenarios[0].nb, 3);
  assert.deepEqual(r.scenarios[0].auDela, [{ jour: "2026-12-09", nb: 3, rythme: 1 }]);
});

test("les séances déjà au calendrier restent et comptent dans le rythme (« Compléter ma semaine »)", () => {
  const seances = [s("a", "2026-12-11", "14:00"), s("a", "2026-12-12", "14:00"), s("b", "2026-12-11", "20:00")];
  const fixes = [{ film: "x", titre: "Fixé", cinema: "C1", jour: "2026-12-11", heure: "16:00", duree: 120 }];
  const r = programmerSemaine({ ...base, seances, films: ["a", "b"], fixes });
  const sc = r.scenarios[0];
  assert.equal(sc.nb, 2);
  const par = Object.fromEntries(sc.nouvelles.map(x => [x.film, x.jour]));
  // vendredi : rythme 2, dont la séance fixée : a part samedi
  assert.equal(par.a, "2026-12-12");
  assert.equal(par.b, "2026-12-11");
  assert.ok(sc.seances.some(x => x.film === "x" && x.fixe));
});

test("un film qui ne passe qu'ailleurs, ou n'a pas de place dans mes salles, est cherché dans les autres cinémas", () => {
  const seances = [s("a", "2026-12-09", "20:00"), s("b", "2026-12-09", "20:00"), s("b", "2026-12-10", "20:00", "C9"), s("c", "2026-12-12", "15:00", "C9")];
  const r = programmerSemaine({ ...base, seances, films: ["a", "b", "c"] });
  const sc = r.scenarios[0];
  assert.equal(sc.nb, 3);
  const b = sc.nouvelles.find(x => x.film === "b");
  assert.equal(b.cinema, "C9");
  assert.equal(b.ailleurs, true);
  assert.equal(sc.ailleurs, 2);
});

test("disponibilités, empêchements et séances déjà commencées", () => {
  const seances = [s("a", "2026-12-09", "10:00"), s("a", "2026-12-09", "20:00"), s("b", "2026-12-12", "20:00"), s("c", "2026-12-13", "09:00")];
  const dispos = { mercredi: { debut: "19:00", fin: "23:59" } };
  const empechements = [{ id: "e", nom: "Dîner", date: "2026-12-12", debut: "19:00", fin: "23:00" }];
  const r = programmerSemaine({ ...base, seances, films: ["a", "b", "c"], dispos, empechements, maintenant: { jour: "2026-12-13", minutes: 10 * 60 } });
  const sc = r.scenarios[0];
  assert.equal(sc.nouvelles.find(x => x.film === "a").heure, "20:00");
  assert.ok(sc.manquants.some(m => m.id === "b" && /libre/.test(m.raison)));
  assert.ok(sc.manquants.some(m => m.id === "c" && /passé/.test(m.raison)));
});

test("préférence : priorité au samedi", () => {
  const seances = [s("a", "2026-12-10", "20:00"), s("a", "2026-12-12", "20:00"), s("a", "2026-12-13", "20:00")];
  const premier = (preferences) => programmerSemaine({ ...base, seances, films: ["a"], preferences }).scenarios[0].nouvelles[0].jour;
  assert.equal(premier([{ id: "jour", jour: "samedi" }]), "2026-12-12");
});

test("préférences : étaler ou regrouper", () => {
  const seances = [s("a", "2026-12-12", "14:00"), s("a", "2026-12-13", "14:00"), s("b", "2026-12-12", "17:00"), s("b", "2026-12-13", "17:00")];
  const jours = (preferences) => new Set(programmerSemaine({ ...base, seances, films: ["a", "b"], preferences }).scenarios[0].nouvelles.map(x => x.jour)).size;
  assert.equal(jours([{ id: "repartition", mode: "regrouper" }]), 1);
  assert.equal(jours([{ id: "repartition", mode: "etaler" }]), 2);
  assert.equal(jours([{ id: "regrouper" }]), 1);                     // ancien identifiant, converti
});

test("conditions obligatoires : au moins N films tel jour, tel film tel jour, fini avant telle heure, un seul cinéma", () => {
  const seances = [s("a", "2026-12-12", "14:00"), s("a", "2026-12-13", "14:00"), s("b", "2026-12-12", "17:00", "C2"), s("b", "2026-12-13", "21:30"),
    s("b", "2026-12-13", "17:00")];
  const lancer = (conditions, preferences = []) => programmerSemaine({ ...base, seances, films: ["a", "b"], conditions, preferences }).scenarios[0];
  let sc = lancer([{ id: "auMoins", jour: "samedi", n: 2 }]);
  assert.ok(sc.nouvelles.every(x => x.jour === "2026-12-12"));
  sc = lancer([{ id: "filmJour", film: "a", jour: "dimanche" }]);
  assert.equal(sc.nouvelles.find(x => x.film === "a").jour, "2026-12-13");
  sc = lancer([{ id: "finAvant", jour: null, heure: "21:00" }], [{ id: "jour", jour: "dimanche" }]);
  assert.ok(sc.nouvelles.every(x => x.heure !== "21:30"));
  // samedi : a à C1, b à C2 seulement → impossible avec les deux conditions ; on propose alors sans l'une d'elles
  const r = programmerSemaine({ ...base, seances, films: ["a", "b"], conditions: [{ id: "unCinema" }, { id: "auMoins", jour: "samedi", n: 2 }] });
  assert.equal(r.conditionsImpossibles, true);
  assert.equal(r.jourBloquant, "samedi");
  assert.ok(r.scenarios.length >= 1 && r.scenarios.every(x => x.sansCondition));
  assert.equal(r.scenarios[0].nb, 2);
});

test("rapide même avec beaucoup de séances", () => {
  const seances = [];
  const heures = ["10:00", "11:30", "13:15", "14:00", "15:45", "16:30", "18:00", "19:15", "20:00", "21:30", "22:15"];
  for (let f = 0; f < 12; f++) for (const j of JOURS) for (const [k, h] of heures.entries()) if ((f + k) % 3 === 0) seances.push(s(`f${f}`, j, h, ["C1", "C2"][(f + k) % 2], 90 + f * 5));
  const t = Date.now();
  const r = programmerSemaine({ ...base, seances, films: Array.from({ length: 12 }, (_, f) => `f${f}`), preferences: [{ id: "jour", jour: "samedi" }, { id: "perdu" }] });
  const duree = Date.now() - t;
  assert.ok(duree < 4000, `${duree} ms`);
  assert.equal(r.scenarios[0].nb, 12);           // les 12, au-delà du rythme
  assert.equal(r.scenarios.find(x => !x.auDela.length).nb, 11);   // 11 films au plus dans la semaine (1+1+2+3+4)
  assert.ok(r.scenarios.length >= 3);
});

import { lireReglagesProgrammation, basculerPreference, reglerPreference, monterPreference, conditionValide, conditionsUtiles } from "../web/logique/programmation.js";
test("préférences et conditions gardées : ordre, contraires exclus, valeurs abîmées écartées", () => {
  let r = lireReglagesProgrammation(null);
  assert.deepEqual(r, { preferences: [], conditions: [] });
  r = basculerPreference(r, "repartition", "regrouper");
  r = basculerPreference(r, "jour", "dimanche");
  assert.deepEqual(r.preferences, [{ id: "repartition", mode: "regrouper" }, { id: "jour", jour: "dimanche" }]);
  r = reglerPreference(r, "repartition", "etaler");
  r = monterPreference(r, "jour");
  assert.deepEqual(r.preferences, [{ id: "jour", jour: "dimanche" }, { id: "repartition", mode: "etaler" }]);
  assert.deepEqual(basculerPreference(r, "jour").preferences, [{ id: "repartition", mode: "etaler" }]);
  // « tôt » / « tard », retirées le 9 déc. 2026, disparaissent des réglages déjà gardés
  assert.deepEqual(lireReglagesProgrammation(JSON.stringify({ preferences: [{ id: "tard" }, { id: "attente" }] })).preferences, [{ id: "perdu" }]);
  // « attente » et « trajets » réunis en « temps perdu », « étaler » / « regrouper » en un seul choix (10 déc. 2026)
  assert.deepEqual(lireReglagesProgrammation(JSON.stringify({ preferences: [{ id: "trajets" }, { id: "regrouper" }, { id: "attente" }, { id: "etaler" }] })).preferences,
    [{ id: "perdu" }, { id: "repartition", mode: "regrouper" }]);
  assert.deepEqual(conditionValide({ id: "auMoins", jour: "samedi", n: "2" }), { id: "auMoins", jour: "samedi", n: 2 });
  assert.equal(conditionValide({ id: "auMoins", jour: "samdi" }), null);
  assert.deepEqual(conditionValide({ id: "finAvant", jour: "", heure: "23:00" }), { id: "finAvant", jour: null, heure: "23:00" });
  const lu = lireReglagesProgrammation(JSON.stringify({ preferences: [{ id: "x" }, { id: "repartition", mode: "n'importe" }], conditions: [{ id: "unCinema" }, { id: "unCinema" }, 3] }));
  assert.deepEqual(lu, { preferences: [{ id: "repartition", mode: "etaler" }], conditions: [{ id: "unCinema" }] });
  assert.deepEqual(conditionsUtiles([{ id: "filmJour", film: "1", jour: "lundi" }, { id: "unCinema" }], ["2"]), [{ id: "unCinema" }]);
});

test("préférence « premier film de la journée le plus tôt possible » et condition « suivre la règle d'enchaînement »", () => {
  // samedi : a à 11 h ou 20 h, b à 14 h ou 22 h (rythme 3) : avec la préférence, la journée commence à 11 h
  const matin = [s("a", "2026-12-12", "11:00"), s("a", "2026-12-12", "20:00"), s("b", "2026-12-12", "14:00"), s("b", "2026-12-12", "22:00")];
  const sc = programmerSemaine({ ...base, seances: matin, films: ["a", "b"], preferences: [{ id: "debut" }] }).scenarios[0];
  assert.equal(sc.parJour[0].seances[0].heure, "11:00");
  const seances = [s("b", "2026-12-13", "11:00"), s("b", "2026-12-13", "16:00"), s("c", "2026-12-13", "13:00")];
  // dimanche : b à 11 h ou 16 h, c à 13 h (fin 14 h 55). Enchaîner : b à 16 h (65 min d'attente) est trop loin de c ;
  // b à 11 h finit 12 h 55, c à 13 h : 5 min d'attente, ça s'enchaîne.
  const avec = programmerSemaine({ ...base, seances, films: ["b", "c"], conditions: [{ id: "enchainer" }] }).scenarios;
  assert.ok(avec.length >= 1);
  for (const x of avec.filter(x => !x.unDeMoins)) assert.equal(x.nouvelles.find(y => y.film === "b").heure, "11:00");
  // b seulement à 16 h : 65 min après c, la condition interdit les deux le même jour ; sans elle, les deux passent
  const loin = [s("b", "2026-12-13", "16:00"), s("c", "2026-12-13", "13:00")];
  assert.equal(programmerSemaine({ ...base, seances: loin, films: ["b", "c"], conditions: [{ id: "enchainer" }] }).scenarios[0].nb, 1);
  assert.equal(programmerSemaine({ ...base, seances: loin, films: ["b", "c"] }).scenarios[0].nb, 2);
});

test("un film très programmé garde des séances chaque jour (bug du 9 décembre : Dune écarté)", () => {
  // mercredi et jeudi : rythme 1, déjà pris par x et y ; « gros » a 60 séances par jour ces deux jours-là et une seule samedi
  const seances = [s("x", "2026-12-09", "20:00"), s("y", "2026-12-10", "20:00")];
  for (const j of ["2026-12-09", "2026-12-10"]) for (let m = 0; m < 60; m++) seances.push(s("gros", j, `${String(10 + Math.floor(m / 6)).padStart(2, "0")}:${String((m % 6) * 10).padStart(2, "0")}`, `C${m % 2 + 1}`));
  seances.push(s("gros", "2026-12-12", "14:00"));
  const sc = programmerSemaine({ ...base, seances, films: ["x", "y", "gros"] }).scenarios[0];
  assert.equal(sc.nb, 3);
  assert.equal(sc.nouvelles.find(v => v.film === "gros").jour, "2026-12-12");
});

test("raisons d'un film absent : toutes ses séances comptées, ou ce qui l'a gêné dans le scénario", () => {
  const seances = [s("a", "2026-12-14", "20:00"), s("a", "2026-12-15", "20:00"), s("a", "2026-12-12", "08:00")];
  const r = programmerSemaine({ ...base, seances, films: ["a"], dispos: { samedi: { debut: "10:00", fin: "23:00" } } });
  assert.match(r.impossible[0].raison, /aucune de ses 3 séances ne va : 2 un jour où ton rythme est à 0, 1 quand tu n'es pas libre/);
  const r2 = programmerSemaine({ ...base, seances: [s("b", "2026-12-09", "20:00"), s("c", "2026-12-09", "20:30")], films: ["b", "c"] });
  assert.match(r2.scenarios[0].manquants[0].raison, /jours déjà pleins/);
});

test("« le moins d'attente » compte aussi les grands trous : deux films enchaînés plutôt que 10 h 30 puis 19 h 40 (9 déc.)", () => {
  const seances = [s("a", "2026-12-12", "10:30"), s("b", "2026-12-12", "12:40"), s("b", "2026-12-12", "19:40")];
  const sc = programmerSemaine({ ...base, seances, films: ["a", "b"], preferences: [{ id: "attente" }] }).scenarios[0];
  assert.equal(sc.nouvelles.find(x => x.film === "b").heure, "12:40");
});

test("la recherche trouve le meilleur assemblage même quand il faut tout décaler (3 films, 3 jours)", () => {
  // chaque jour a 1 place ; a passe mer/jeu, b jeu/sam, c mer/sam ; préférence : premier film le plus tôt
  const R = { ...RYTHME, mercredi: 1, jeudi: 1, samedi: 1, vendredi: 0, dimanche: 0 };
  const seances = [s("a", "2026-12-09", "21:00"), s("a", "2026-12-10", "10:00"), s("b", "2026-12-10", "21:00"), s("b", "2026-12-12", "10:00"),
    s("c", "2026-12-09", "10:00"), s("c", "2026-12-12", "21:00")];
  const sc = programmerSemaine({ ...base, rythme: R, seances, films: ["a", "b", "c"], preferences: [{ id: "debut" }] }).scenarios[0];
  assert.equal(sc.nb, 3);
  assert.deepEqual(sc.nouvelles.map(x => x.heure), ["10:00", "10:00", "10:00"]);
});

test("raisons du classement affichées sur chaque scénario", () => {
  const seances = [s("a", "2026-12-12", "11:00"), s("a", "2026-12-12", "20:00"), s("b", "2026-12-12", "13:15"), s("b", "2026-12-12", "22:00")];
  const sc = programmerSemaine({ ...base, seances, films: ["a", "b"], preferences: [{ id: "debut" }, { id: "perdu" }, { id: "jour", jour: "samedi" }, { id: "repartition", mode: "regrouper" }] }).scenarios[0];
  assert.deepEqual(sc.raisons.slice(0, 1), ["1 journée sur 1 commence à la première séance possible"]);
  assert.match(sc.raisons[1], /min perdues|aucune minute/);
  assert.equal(sc.raisons[2], "2 films le samedi");
  assert.equal(sc.raisons[3], "films sur 1 jour");
  const sans = programmerSemaine({ ...base, seances, films: ["a", "b"] }).scenarios[0];
  assert.equal(sans.raisons.length, 1);                                // sans préférence : le temps perdu
});

test("scénarios en plus : un film de moins, ou tous les films sans une condition (demandes du 22 déc. 2026)", () => {
  // samedi (rythme 3) : a à 10 h ou 14 h, b à 12 h, c à 21 h ; un scénario à un film de moins n'est pas un simple morceau
  // d'un scénario complet (au moins un film à une autre séance)
  const seances = [s("a", "2026-12-12", "10:00"), s("a", "2026-12-12", "14:00"), s("b", "2026-12-12", "12:00"), s("c", "2026-12-12", "21:00")];
  const r = programmerSemaine({ ...base, seances, films: ["a", "b", "c"], preferences: [{ id: "perdu" }] });
  assert.equal(r.scenarios[0].nb, 3);
  const moins = r.scenarios.filter(x => x.unDeMoins);
  assert.ok(moins.length >= 1 && moins.every(x => x.nb === 2));
  for (const m of moins) assert.ok(r.scenarios.filter(x => !x.unDeMoins).every(x => m.nouvelles.some(y => !x.nouvelles.some(z => z.film === y.film && z.heure === y.heure))));
  // « fini avant 20 h » coûte le film c : on propose aussi le scénario sans cette condition
  const c = programmerSemaine({ ...base, seances, films: ["a", "b", "c"], conditions: [{ id: "finAvant", jour: null, heure: "20:00" }] });
  assert.equal(c.scenarios[0].nb, 2);
  const sans = c.scenarios.find(x => x.sansCondition);
  assert.equal(sans.nb, 3);
  assert.equal(sans.sansCondition.id, "finAvant");
  assert.equal(c.conditionsImpossibles, false);
});

test("« premier film de la journée le plus tôt » : la journée commence à 8 h, pas à minuit (22 déc. 2026)", () => {
  // samedi : a à 0 h 30 ou à 10 h ; avec la préférence, 10 h (une séance à 0 h 30 n'est pas « tôt dans la journée »)
  const seances = [s("a", "2026-12-12", "00:30"), s("a", "2026-12-12", "10:00")];
  const sc = programmerSemaine({ ...base, seances, films: ["a"], preferences: [{ id: "debut" }] }).scenarios[0];
  assert.equal(sc.nouvelles[0].heure, "10:00");
  assert.match(sc.raisons[0], /^1 journée sur 1/);
});

test("une séance à 0 h 30 rangée au matin d'un jour (doublon de la nuit d'avant) n'est jamais programmée (22 déc. 2026)", () => {
  const seances = [{ ...s("a", "2026-12-11", "00:30"), n: 1 }, s("a", "2026-12-12", "00:30"), s("a", "2026-12-12", "15:00")];
  const r = programmerSemaine({ ...base, seances, films: ["a"], dispos: null });
  for (const sc of r.scenarios) assert.ok(!sc.nouvelles.some(x => x.jour === "2026-12-12" && x.heure === "00:30"));
  const seul = programmerSemaine({ ...base, seances: [s("b", "2026-12-12", "00:30")], films: ["b"] });
  assert.ok(seul.scenarios.every(x => x.nb === 0) && seul.impossible.some(m => m.id === "b"));
});

test("4 films entre dimanche soir, lundi et mardi : le rythme à 0 ne les écarte plus (bug du 26 déc. 2026)", () => {
  const [dim, lun, mar] = ["2026-12-13", "2026-12-14", "2026-12-15"];
  const seances = [s("unique", lun, "16:00")];                       // un seul horaire
  for (const f of ["a", "b", "c"]) for (const j of [dim, lun, mar]) for (const h of ["14:00", "16:00", "18:00", "20:30"]) seances.push(s(f, j, h));
  const o = { ...base, jours: [dim, lun, mar], seances, films: ["a", "b", "c", "unique"], dispos: { dimanche: { debut: "17:00", fin: "23:59" } } };
  const r = programmerSemaine(o);
  const plus = r.scenarios.filter(x => x.auDela.length);
  assert.ok(plus.length >= 2);
  assert.equal(r.scenarios[0], plus[0]);
  for (const sc of plus) {
    assert.equal(sc.nb, 4);
    assert.ok(sc.nouvelles.some(x => x.film === "unique"));
    assert.ok(sc.nouvelles.every(x => x.jour !== dim || x.heure >= "17:00"));      // les disponibilités restent respectées
  }
  assert.equal(plus[0].seances.filter(x => x.jour === dim).length, 2);             // le rythme est dépassé le moins possible
  assert.ok(r.scenarios.filter(x => !x.auDela.length).every(x => x.nb === 2));
  // avec un rythme qui le permet : tous les films, plusieurs scénarios complets avant ceux à un film de moins
  const large = programmerSemaine({ ...o, rythme: { ...RYTHME, lundi: 2, mardi: 2 } });
  assert.ok(large.scenarios.filter(x => x.nb === 4).length >= 4);
  assert.ok(large.scenarios.every(x => !x.auDela.length));
});

test("si tout ne rentre pas, les films qui ont le moins de séances passent d'abord (26 déc. 2026)", () => {
  const seances = [s("a", "2026-12-09", "14:00"), s("a", "2026-12-09", "16:00"), s("a", "2026-12-09", "18:00"), s("rare", "2026-12-09", "17:00")];
  const sc = programmerSemaine({ ...base, jours: ["2026-12-09"], seances, films: ["a", "rare"], rythme: { ...RYTHME, mercredi: 1 } })
    .scenarios.find(x => !x.auDela.length);
  assert.deepEqual(sc.nouvelles.map(x => x.film), ["rare"]);
});
