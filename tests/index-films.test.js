// Barre des jours : index compact de toutes les séances (web/logique/index-films.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { indexerFilms, seancesParJour, joursAvecSeances, jourAffiche, indexValide, tenirIndexDansLaLimite } from "../web/logique/index-films.js";
import { seancesAPlat, filtrerSeances, raisonHorsCreneau } from "../web/logique/programme.js";

const sunshine = { id: "1", t: "Sunshine", to: "Sunshine", d: 107 };
const station = { id: "2", t: "Station Orbitale", d: 128 };
const chasseur = { id: "3", t: "La Nuit du chasseur", to: "The Night of the Hunter" };
const docs = [
  { cinema: "C1", jour: "2026-12-06", films: [{ ...station, s: [{ h: "14:00", v: "VF" }] }, { ...chasseur, s: [{ h: "18:00", v: "VO" }] }] },
  { cinema: "C2", jour: "2026-12-06", films: [{ ...station, s: [{ h: "20:00", v: "VO" }, { h: "00:15", v: "VO", n: 1 }] }] },
  { cinema: "C1", jour: "2026-12-07", films: [{ ...station, s: [{ h: "11:00", v: "VF" }, { h: "16:00", v: "VF" }] }] },
  { cinema: "C3", jour: "2026-12-13", films: [{ ...sunshine, s: [{ h: "16:30", v: "VO" }] }] },
  { cinema: "C3", jour: "2026-11-30", films: [{ ...chasseur, s: [{ h: "20:30", v: "VO" }] }] },     // jour passé
  { cinema: "C4", jour: "2026-12-08", films: [{ ...chasseur, s: [] }] },                            // sans séance
];
const JOURS = ["2026-12-06", "2026-12-07", "2026-12-08", "2026-12-13"];
const index = indexerFilms(docs, JOURS);
const parJour = seancesParJour(index);
const restants = (garde) => [...joursAvecSeances(parJour, JOURS, garde)];

test("l'index note, pour chaque film et chaque jour, les salles et leurs horaires (VF, nuit)", () => {
  const f = Object.fromEntries(index.films.map(x => [x.id, x]));
  assert.equal(index.v, 2);
  assert.deepEqual(f["2"].j, { "2026-12-06": "C1:1400v C2:2000,0015n", "2026-12-07": "C1:1100v,1600v" });
  assert.equal(f["2"].d, 128);
  assert.equal(f["3"].to, "The Night of the Hunter");
  assert.deepEqual(Object.keys(f["3"].j), ["2026-12-06"]);
  assert.deepEqual(f["1"].j, { "2026-12-13": "C3:1630" });
});

test("aller-retour : les mêmes séances que la liste, pour ce qui sert aux filtres", () => {
  const champs = ({ film, titre, titreOriginal, duree, cinema, jour, heure, n, v }) => ({ film, titre, titreOriginal, duree, cinema, jour, heure, n, v: v === "VF" ? "VF" : null });
  for (const j of JOURS) {
    const attendu = seancesAPlat(docs.filter(d => d.jour === j)).map(champs).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
    const obtenu = (parJour.get(j) || []).map(champs).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
    assert.deepEqual(obtenu, attendu, j);
  }
});

test("recherche « Sunshine » : seul le dimanche 13 reste ; recherche effacée : tous les jours qui ont des séances", () => {
  assert.deepEqual(restants(l => filtrerSeances(l, { texte: "sunshine" })), ["2026-12-13"]);
  assert.deepEqual(restants(l => l), ["2026-12-06", "2026-12-07", "2026-12-13"]);
});

test("« VO seulement » : un jour où le film doublé n'est qu'en VF disparaît", () => {
  assert.deepEqual(restants(l => filtrerSeances(l, { vo: true, doublesConnus: new Set(["2"]), texte: "station" })), ["2026-12-06"]);
  // film proposé seulement en VF : film français, déjà en version originale
  assert.deepEqual(restants(l => filtrerSeances(l, { vo: true, doublesConnus: new Set(), texte: "station" })), ["2026-12-06", "2026-12-07"]);
});

test("salles choisies et créneaux : un jour vide disparaît, et revient quand le filtre change", () => {
  assert.deepEqual(restants(l => l.filter(s => s.cinema === "C2")), ["2026-12-06"]);
  // libre seulement le soir le dimanche et le lundi : le lundi 7 et le dimanche 13 n'ont plus rien, le dimanche 6 garde 20 h
  const creneaux = { dispos: { dimanche: { debut: "19:00", fin: "23:59" }, lundi: { debut: "19:00", fin: "23:59" } }, empechements: [] };
  assert.deepEqual(restants(l => l.filter(s => !raisonHorsCreneau(s, creneaux))), ["2026-12-06"]);
  // « Quand je ne suis pas libre » coché : les jours reviennent
  assert.deepEqual(restants(l => l), ["2026-12-06", "2026-12-07", "2026-12-13"]);
});

test("jour affiché : celui choisi s'il reste, sinon le suivant, sinon le dernier", () => {
  const r = new Set(["2026-12-06", "2026-12-13"]);
  assert.equal(jourAffiche("2026-12-13", r), "2026-12-13");
  assert.equal(jourAffiche("2026-12-07", r), "2026-12-13");
  assert.equal(jourAffiche("2026-12-20", r), "2026-12-13");
  assert.equal(jourAffiche("2026-12-07", new Set()), "2026-12-07");
});

test("jour imposé par « Compléter la journée » du Calendrier : gardé même sans séance avec ces filtres", () => {
  // jeudi 10 sans séance gardée (pas libre ce jour-là) : on ne saute pas au dimanche 13
  const r = new Set(["2026-12-13", "2026-12-14"]);
  assert.equal(jourAffiche("2026-12-10", r), "2026-12-13");
  assert.equal(jourAffiche("2026-12-10", r, { impose: true }), "2026-12-10");
  assert.equal(jourAffiche("2026-12-13", r, { impose: true }), "2026-12-13");
});

test("index d'une ancienne version ou absent : ignoré", () => {
  assert.equal(indexValide({ films: [] }), false);
  assert.equal(seancesParJour(null).size, 0);
});

test("index trop gros : titres originaux puis jours lointains retirés", () => {
  assert.equal(tenirIndexDansLaLimite(index).allege, false);
  const { index: petit, allege } = tenirIndexDansLaLimite(index, 200);
  assert.equal(allege, true);
  assert.ok(JSON.stringify(petit).length <= 200);
  assert.equal(JSON.stringify(petit).includes("Hunter"), false);
  assert.equal(petit.v, 2);
});
