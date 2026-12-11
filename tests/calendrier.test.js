// Tests du calendrier des séances épinglées (web/logique/calendrier.js, étape 7).
import { test } from "node:test";
import assert from "node:assert/strict";
import { lireEpingles, basculerEpingle, estEpinglee, nbAVenir, seancesDuJour, semainesCalendrier, fichierIcs, versEpingle, filmsProgrammesAilleurs, MAX_PAR_JOUR } from "../web/logique/calendrier.js";
import { creerTableTrajets } from "../web/logique/trajets.js";
import { completerReglages } from "../web/logique/enchainements.js";

const AUJ = "2026-12-03";      // un jeudi
const s = (film, heure, jour = AUJ, extra = {}) => ({ cinema: "C0159", film, titre: `Film ${film}`, duree: 100, heure, jour, v: "VO", r: "u:123", affiche: "x", genres: [], ...extra });

test("épingler puis retirer une séance", () => {
  let e = basculerEpingle({}, s("a", "20:00"));
  assert.ok(estEpinglee(e, s("a", "20:00")));
  assert.deepEqual(e[AUJ], [{ cinema: "C0159", film: "a", heure: "20:00", titre: "Film a", duree: 100, v: "VO", r: "u:123" }]);
  e = basculerEpingle(e, s("b", "14:00"));
  assert.deepEqual(e[AUJ].map(x => x.film), ["b", "a"], "triées par heure");
  e = basculerEpingle(basculerEpingle(e, s("a", "20:00")), s("b", "14:00"));
  assert.deepEqual(e, {}, "un jour vide disparaît");
});

test("pas plus de 8 séances le même jour", () => {
  let e = {};
  for (let i = 0; i < MAX_PAR_JOUR + 2; i++) e = basculerEpingle(e, s(`f${i}`, `${String(10 + i).padStart(2, "0")}:00`));
  assert.equal(e[AUJ].length, MAX_PAR_JOUR);
});

test("lecture du navigateur : entrées abîmées écartées, vieux jours oubliés, ancien format de l'étape 6 accepté", () => {
  const texte = JSON.stringify({
    "2026-12-03": [{ cinema: "C0159", film: "a", heure: "20:00" }, { cinema: "C0159", film: "a", heure: "20:00" }, { film: "b", heure: "x" }],
    "2026-11-20": [{ cinema: "C0159", film: "c", heure: "20:00" }],
    "2026-11-28": [{ cinema: "C0159", film: "d", heure: "18:00", titre: "D", duree: "?" }],
    "pas-une-date": [],
  });
  assert.deepEqual(lireEpingles(texte, AUJ), {
    "2026-12-03": [{ cinema: "C0159", film: "a", heure: "20:00" }],
    "2026-11-28": [{ cinema: "C0159", film: "d", heure: "18:00", titre: "D" }],
  });
  assert.deepEqual(lireEpingles("{abîmé", AUJ), {});
  assert.deepEqual(lireEpingles("[1]", AUJ), {});
});

test("séances à venir comptées à partir d'aujourd'hui", () => {
  const e = { "2026-12-01": [versEpingle(s("a", "20:00"))], "2026-12-03": [versEpingle(s("b", "20:00"))], "2026-12-05": [versEpingle(s("c", "1:00")), versEpingle(s("d", "20:00"))] };
  assert.equal(nbAVenir(e, AUJ), 3);
});

test("chevauchements et enchaînements serrés signalés dans la journée", () => {
  const trajets = creerTableTrajets([["C0159", "C0050", 15]]);
  let e = basculerEpingle({}, s("a", "18:00"));                       // fin 19:55
  e = basculerEpingle(e, s("b", "19:30"));                              // chevauche
  e = basculerEpingle(e, s("c", "20:00", AUJ, { cinema: "C0050" }));    // 15 min de trajet : arrivée 20:10, serré
  const j = seancesDuJour(e, AUJ, { trajets });
  assert.deepEqual(j.map(x => [x.film, x.etat]), [["a", "conflit"], ["b", "conflit"], ["c", "conflit"]]);
  assert.equal(j[0].avec.film, "b");
  // fin 19:55, 15 min de trajet : arrivée 20:10 à une séance de 20:00, accepté (pendant les pubs) ; à 20:05, trop tard
  const pubs = seancesDuJour(basculerEpingle(basculerEpingle({}, s("a", "18:00")), s("c", "20:00", AUJ, { cinema: "C0050" })), AUJ, { trajets });
  assert.deepEqual(pubs.map(x => x.etat), ["libre", "libre"]);
  const sansPubs = seancesDuJour(basculerEpingle(basculerEpingle({}, s("a", "18:00")), s("c", "20:00", AUJ, { cinema: "C0050" })), AUJ, { trajets, reglages: completerReglages({ pendantPubs: false }) });
  assert.deepEqual(sansPubs.map(x => x.etat), ["serre", "serre"]);
  const retard = seancesDuJour(basculerEpingle(basculerEpingle({}, s("a", "18:00")), s("c", "19:55", AUJ, { cinema: "C0050" })), AUJ, { trajets });
  // arrivée 20:10 à une séance de 19:55 : le film a commencé (plus de 10 min de retard), impossible
  assert.deepEqual(retard.map(x => [x.etat, x.conflit?.cause]), [["conflit", "trajet"], ["conflit", "trajet"]]);
  const ok = seancesDuJour(basculerEpingle(basculerEpingle({}, s("a", "18:00")), s("c", "20:30", AUJ, { cinema: "C0050" })), AUJ, { trajets });
  assert.deepEqual(ok.map(x => x.etat), ["libre", "libre"]);
});

test("semaines du calendrier : du mercredi au mardi, de la semaine en cours à la dernière séance épinglée", () => {
  const vide = semainesCalendrier({}, AUJ);
  assert.deepEqual(vide.map(w => w.debut), ["2026-12-02", "2026-12-09"]);
  assert.deepEqual(vide[0].jours.map(j => [j.iso, j.nom, j.passe, j.aujourdhui]).slice(0, 3),
    [["2026-12-02", "mercredi", true, false], ["2026-12-03", "jeudi", false, true], ["2026-12-04", "vendredi", false, false]]);
  assert.deepEqual([vide[0].jours.at(-1).iso, vide[0].jours.at(-1).nom], ["2026-12-08", "mardi"]);
  const loin = semainesCalendrier({ "2026-12-16": [versEpingle(s("a", "20:00"))] }, AUJ);
  assert.deepEqual(loin.map(w => w.debut), ["2026-12-02", "2026-12-09", "2026-12-16"]);
  // un mardi appartient encore à la semaine commencée le mercredi d'avant
  assert.deepEqual(semainesCalendrier({}, "2026-12-08").map(w => w.debut), ["2026-12-02", "2026-12-09"]);
});

test("export .ics : heure de Paris, séance de nuit le lendemain, texte échappé, lignes pliées", () => {
  const e = {
    "2026-12-03": [versEpingle(s("a", "20:30", AUJ, { titre: "Paris, je t'aime; bis" }))],
    "2026-12-05": [versEpingle(s("b", "00:15", "2026-12-05", { n: 1, duree: null, v: null, r: null }))],
    "2026-11-30": [versEpingle(s("c", "20:00", "2026-11-30"))],
  };
  const cinemas = new Map([["C0159", { nom: "UGC Ciné Cité Les Halles", adresse: "7 place de la Rotonde, 75001 Paris" }]]);
  const ics = fichierIcs(e, { cinemas, lien: (x) => x.r ? `https://www.ugc.fr/reservationSeances.html?id=${x.r.slice(2)}` : null, depuis: AUJ, maintenant: new Date("2026-12-03T10:00:00Z") });
  assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n"));
  assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
  assert.equal(ics.match(/BEGIN:VEVENT/g).length, 2, "les jours passés ne sont pas exportés");
  assert.match(ics, /DTSTART;TZID=Europe\/Paris:20261203T203000\r\nDTEND;TZID=Europe\/Paris:20261203T222500/);
  assert.match(ics, /DTSTART;TZID=Europe\/Paris:20261206T001500\r\nDTEND;TZID=Europe\/Paris:20261206T023000/, "séance de nuit : le lendemain, 2 h sans durée");
  assert.match(ics, /SUMMARY:Paris\\, je t'aime\\; bis \(VO\)/);
  assert.match(ics, /LOCATION:UGC Ciné Cité Les Halles\\, 7 place de la Rotonde\\, 75001 Paris/);
  for (const l of ics.split("\r\n")) assert.ok(new TextEncoder().encode(l).length <= 75, `ligne trop longue : ${l}`);
  assert.match(ics.replace(/\r\n /g, ""), /URL:https:\/\/www\.ugc\.fr\/reservationSeances\.html\?id=123/);
});

test("films programmés un autre jour : masqués ailleurs, visibles le jour choisi", () => {
  const ep = {
    "2026-12-05": [{ cinema: "C1", film: 10, heure: "20:00" }, { cinema: "C1", film: "30", heure: "22:30" }],
    "2026-12-04": [{ cinema: "C2", film: "10", heure: "14:00" }],
    "2026-12-06": [{ cinema: "C2", film: "20", heure: "18:00" }],
  };
  const m = filmsProgrammesAilleurs(ep, "2026-12-05");
  assert.deepEqual([...m], [["20", "2026-12-06"]]);   // 10 et 30 sont aussi programmés ce jour-là
  assert.deepEqual([...filmsProgrammesAilleurs(ep, "2026-12-07")], [["10", "2026-12-04"], ["30", "2026-12-05"], ["20", "2026-12-06"]]);
  assert.equal(filmsProgrammesAilleurs({}, "2026-12-05").size, 0);
});
