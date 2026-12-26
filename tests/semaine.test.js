// Page « Ma semaine » : films de la semaine à cocher (web/logique/semaine.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { indexerFilms } from "../web/logique/index-films.js";
import { semainesProposees, filmsDeLaSemaine, lireEnvies, basculerEnvie, reunirEnvies } from "../web/logique/semaine.js";
import { reunir } from "../web/logique/synchro.js";

test("la semaine de cinéma va d'aujourd'hui au mardi ; la suivante seulement quand son programme est relevé", () => {
  // jeudi 10 décembre 2026 : semaine du mercredi 9
  const [s] = semainesProposees("2026-12-10", "2026-12-09");
  assert.equal(s.id, "2026-12-09");
  assert.deepEqual(s.jours, ["2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15"]);
  assert.equal(semainesProposees("2026-12-10", "2026-12-09").length, 1);
  // mardi 15 avant le passage complet : rien de plus
  assert.equal(semainesProposees("2026-12-15", "2026-12-09").length, 1);
  assert.deepEqual(semainesProposees("2026-12-15", "2026-12-09")[0].jours, ["2026-12-15"]);
  // mardi 15 après le passage complet : la semaine du 16 au 22
  const l = semainesProposees("2026-12-15", "2026-12-16");
  assert.equal(l.length, 2);
  assert.equal(l[1].id, "2026-12-16");
  assert.equal(l[1].suivante, true);
  assert.deepEqual([l[1].jours[0], l[1].jours.at(-1), l[1].jours.length], ["2026-12-16", "2026-12-22", 7]);
  // mercredi : la nouvelle semaine entière
  assert.deepEqual(semainesProposees("2026-12-16", "2026-12-16")[0].jours.length, 7);
});

const docs = [
  // mes salles : C1, C2
  { cinema: "C1", jour: "2026-12-10", films: [
    { id: "1", t: "Nouveau film", d: 100, a: 2026, so: ["2026-12-09"], s: [{ h: "14:00" }, { h: "20:00", v: "VF" }] },
    { id: "2", t: "Vieux film", d: 90, a: 1955, rs: true, s: [{ h: "18:00" }] },
  ] },
  { cinema: "C2", jour: "2026-12-12", films: [
    { id: "1", t: "Nouveau film", d: 100, a: 2026, so: ["2026-12-09"], s: [{ h: "16:00" }, { h: "21:00" }] },
    { id: "3", t: "Avant la sortie", d: 110, a: 2027, so: ["2027-01-14"], s: [{ h: "20:00", ap: 1 }] },
    { id: "4", t: "À l'affiche", d: 120, a: 2026, so: ["2026-11-04"], s: [{ h: "11:00" }, { h: "13:00" }, { h: "15:00" }, { h: "17:00" }] },
  ] },
  // ailleurs
  { cinema: "C9", jour: "2026-12-13", films: [
    { id: "5", t: "Seulement ailleurs", d: 95, a: 1979, s: [{ h: "19:00" }] },
    { id: "1", t: "Nouveau film", d: 100, a: 2026, so: ["2026-12-09"], s: [{ h: "10:00" }] },
  ] },
  // après la semaine
  { cinema: "C1", jour: "2026-12-17", films: [{ id: "6", t: "Plus tard", d: 90, s: [{ h: "20:00" }] }] },
];
const JOURS = ["2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15"];
const index = indexerFilms(docs, [...JOURS, "2026-12-17"]);

test("l'index garde l'année, les sorties, la ressortie et les avant-premières", () => {
  const f = Object.fromEntries(index.films.map(x => [x.id, x]));
  assert.equal(f["1"].a, 2026);
  assert.deepEqual(f["1"].so, ["2026-12-09"]);
  assert.equal(f["2"].rs, true);
  assert.equal(f["3"].j["2026-12-12"], "C2:2000p");
});

test("les films de mes salles, rangés par rubrique ; ceux qui ne passent qu'ailleurs à part", () => {
  const r = filmsDeLaSemaine(index, JOURS, { salles: ["C1", "C2"] });
  const ids = (g) => Object.fromEntries(g.map(x => [x.id, x.films.map(f => f.id)]));
  assert.deepEqual(ids(r.mes), { nouveautes: ["1"], "avant-premieres": ["3"], reprises: ["2"], "en-salles": ["4"] });
  assert.deepEqual(ids(r.ailleurs), { reprises: ["5"] });
  const nouveau = r.mes[0].films[0];
  assert.equal(nouveau.nbSeances, 4);          // dans mes salles seulement
  assert.equal(nouveau.nbJours, 2);
  assert.deepEqual(nouveau.cinemas, ["C1", "C2"]);
  assert.equal(nouveau.nbAilleurs, 1);
  assert.equal(nouveau.rare, false);
  assert.equal(r.mes[1].films[0].rare, true);  // une seule séance
  const loin = r.ailleurs[0].films[0];
  assert.equal(loin.ailleurs, true);
  assert.deepEqual(loin.cinemas, ["C9"]);
  // « Plus tard » est hors de la semaine
  assert.ok(![...r.mes, ...r.ailleurs].some(g => g.films.some(f => f.id === "6")));
});

test("films vus ou écartés retirés ; « VO seulement » retire la VF des films proposés aussi en VO", () => {
  const r = filmsDeLaSemaine(index, JOURS, { salles: ["C1", "C2"], masques: new Set(["2", "5"]) });
  assert.equal(r.masques, 2);
  assert.ok(!r.mes.some(g => g.id === "reprises"));
  assert.equal(r.ailleurs.length, 0);
  const vo = filmsDeLaSemaine(index, JOURS, { salles: ["C1", "C2"], vo: true, doubles: new Set(["1"]) });
  assert.equal(vo.mes[0].films[0].nbSeances, 3);
});

test("sans salles choisies, tous les films sont « ailleurs »", () => {
  const r = filmsDeLaSemaine(index, JOURS, { salles: [] });
  assert.equal(r.mes.length, 0);
  assert.equal(r.ailleurs.reduce((t, g) => t + g.films.length, 0), 5);
});

test("un index d'avant le 9 décembre (sans année ni sorties) reste lisible", () => {
  const vieux = { v: 2, films: [{ id: "7", t: "Ancien index", d: 90, j: { "2026-12-10": "C1:2000" } }] };
  const r = filmsDeLaSemaine(vieux, JOURS, { salles: ["C1"] });
  assert.equal(r.mes[0].id, "en-salles");
});

test("films cochés : par semaine, une semaine finie est oubliée", () => {
  let e = basculerEnvie({}, "2026-12-09", "1");
  e = basculerEnvie(e, "2026-12-09", 2);
  assert.deepEqual(e, { "2026-12-09": ["1", "2"] });
  assert.deepEqual(basculerEnvie(e, "2026-12-09", "1"), { "2026-12-09": ["2"] });
  assert.equal(basculerEnvie(e, "2026-12-09", "1", true), e);
  assert.deepEqual(basculerEnvie({ "2026-12-09": ["1"] }, "2026-12-09", "1"), {});
  const texte = JSON.stringify({ "2026-12-02": ["9"], "2026-12-09": ["1", "1", 3], mauvais: ["x"], "2026-12-16": "x" });
  assert.deepEqual(lireEnvies(texte, "2026-12-10"), { "2026-12-09": ["1", "3"] });
  assert.deepEqual(lireEnvies("{", "2026-12-10"), {});
  // le mardi 15, la semaine du 9 vaut encore
  assert.deepEqual(Object.keys(lireEnvies(texte, "2026-12-15")), ["2026-12-09"]);
});

test("deux appareils : les films cochés s'additionnent", () => {
  assert.deepEqual(reunirEnvies({ a: ["1", "2"] }, { a: ["2", "3"], b: ["4"] }), { a: ["2", "3", "1"], b: ["4"] });
  assert.deepEqual(JSON.parse(reunir("envies", JSON.stringify({ a: ["1"] }), JSON.stringify({ a: ["2"] }))), { a: ["2", "1"] });
});

import { lireRythme, rythmeDeLaSemaine, changerRythme, revenirALaBase, garderCommeBase, semaineModifiee, RYTHME_DEFAUT } from "../web/logique/semaine.js";
test("rythme : réglage de base pré-réglé, changé pour une semaine seulement", () => {
  let r = lireRythme(null);
  assert.deepEqual(r.base, RYTHME_DEFAUT);
  assert.deepEqual(rythmeDeLaSemaine(r, "2026-12-09"), RYTHME_DEFAUT);
  r = changerRythme(r, "2026-12-09", "samedi", 4);
  assert.equal(rythmeDeLaSemaine(r, "2026-12-09").samedi, 4);
  assert.equal(rythmeDeLaSemaine(r, "2026-12-16").samedi, 3);     // la semaine suivante garde la base
  assert.ok(semaineModifiee(r, "2026-12-09"));
  // revenir à la valeur de base : la semaine n'est plus gardée à part
  assert.deepEqual(changerRythme(r, "2026-12-09", "samedi", 3).semaines, {});
  assert.deepEqual(revenirALaBase(r, "2026-12-09").semaines, {});
  const b = garderCommeBase(r, "2026-12-09");
  assert.equal(b.base.samedi, 4);
  assert.deepEqual(b.semaines, {});
  // bornes
  assert.equal(changerRythme(r, null, "lundi", -2).base.lundi, 0);
  assert.equal(changerRythme(r, null, "lundi", 99).base.lundi, 6);
  assert.equal(changerRythme(r, null, "jour inconnu", 2), r);
});
test("rythme lu : semaine finie oubliée, valeurs abîmées remplacées", () => {
  const texte = JSON.stringify({ base: { lundi: 2, mardi: "x", samedi: 9 }, semaines: { "2026-12-02": { lundi: 5 }, "2026-12-09": { lundi: 1 } } });
  const r = lireRythme(texte, "2026-12-10");
  assert.equal(r.base.lundi, 2);
  assert.equal(r.base.mardi, 0);
  assert.equal(r.base.samedi, 6);
  assert.deepEqual(Object.keys(r.semaines), ["2026-12-09"]);
  assert.equal(r.semaines["2026-12-09"].dimanche, 4);
  assert.deepEqual(lireRythme("{").base, RYTHME_DEFAUT);
});

import { semaineParDefaut } from "../web/logique/semaine.js";
test("le mardi après le relevé complet, la page s'ouvre sur la semaine suivante (bug du 15 déc. 2026)", () => {
  const mardi = semainesProposees("2026-12-15", "2026-12-16");
  assert.equal(mardi.length, 2);
  assert.equal(semaineParDefaut(mardi), "2026-12-16");
  assert.equal(semaineParDefaut(semainesProposees("2026-12-15", "2026-12-09")), "2026-12-09");   // relevé pas encore passé
  assert.equal(semaineParDefaut(semainesProposees("2026-12-16", "2026-12-16")), "2026-12-16");   // mercredi : la nouvelle semaine
});

import { enviesActives } from "../web/logique/semaine.js";
test("un film coché puis marqué « Déjà vu » n'est plus programmé, et revient si on le remet (bug du 26 déc. 2026)", () => {
  const envies = { "2026-12-23": ["274111", "324671", "5"], "2026-12-30": ["274111"] };
  assert.deepEqual(enviesActives(envies, "2026-12-23", new Set(["274111", "324671"])), ["5"]);
  assert.deepEqual(enviesActives(envies, "2026-12-30", new Set(["274111"])), []);
  assert.deepEqual(enviesActives(envies, "2026-12-23"), ["274111", "324671", "5"]);
  assert.deepEqual(enviesActives(envies, "2027-01-06", new Set(["5"])), []);
});
