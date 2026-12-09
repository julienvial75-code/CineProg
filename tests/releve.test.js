// Tests du relevé des horaires (releve/) : connecteur AlloCiné (sur des réponses fabriquées) et plan des passages.
import { test } from "node:test";
import assert from "node:assert/strict";
import { codeReservation, version, dureeMinutes, formatSeance, convertirFilm, lireJour } from "../releve/allocine.js";
import { semaineVisee, joursComplet, bilanComplet, referenceSeances, estMaigre, aLireQuotidien, bilanQuotidien, refusRienDePublie, nouveauxCinemas, joursLointain, bilanLointain } from "../releve/plan.js";
import { CINEMAS } from "../releve/cinemas.js";
import { SALLES_OFFI, dateOnglet, compterSeancesOffi } from "../releve/offi.js";
import { ecartsOffi } from "../releve/plan.js";
import { urlReservation } from "../web/logique/reservation.js";

const seance = (startsAt, diffusionVersion = "ORIGINAL", urls = []) => ({ startsAt, diffusionVersion, data: { ticketing: urls.length ? [{ provider: "default", urls }] : [] } });
const film = (title, showtimes, extra = {}) => ({ movie: { internalId: 1234, title, originalTitle: title, productionYear: 2026, runtime: "1h 52min", poster: { url: "https://img/a.jpg" }, genres: [{ translate: "Drame" }], ...extra }, showtimes });

test("liste des cinémas : identifiants uniques et arrondissements lus", () => {
  assert.ok(CINEMAS.length >= 100);
  assert.equal(new Set(CINEMAS.map(c => c.id)).size, CINEMAS.length);
  for (const c of CINEMAS) assert.match(c.id, /^[A-Z][A-Z0-9]{4}$/);
  assert.equal(CINEMAS.find(c => c.id === "C0089").arrondissement, 9);
  assert.equal(CINEMAS.find(c => c.id === "W7616").arrondissement, 16);     // code postal 75116
  // Paris : un arrondissement ; hors de Paris (Ivry, Montreuil, Boulogne…) : un code postal de la petite couronne
  for (const c of CINEMAS) {
    if (/\b75\d{3}\b/.test(c.adresse)) assert.ok(c.arrondissement >= 1 && c.arrondissement <= 20, c.nom);
    else { assert.equal(c.arrondissement, null, c.nom); assert.match(c.adresse, /\b9[234]\d{3} [A-Z]/, c.nom); }
  }
  for (const id of ["B0258", "B0116", "G0GJC"]) assert.ok(CINEMAS.some(c => c.id === id), id);
});

test("cinémas ajoutés depuis le dernier passage complet", () => {
  assert.deepEqual(nouveauxCinemas(["A", "B", "C"], [{ id: "A" }, { id: "C" }]), ["B"]);
  assert.deepEqual(nouveauxCinemas(["A"], [{ id: "A" }]), []);
  assert.deepEqual(nouveauxCinemas(["A"], null), []);       // liste pas encore créée : rien de « nouveau »
});

test("code de réservation : UGC, MK2, Max Linder, autre site, relais", () => {
  assert.equal(codeReservation(seance("x", "ORIGINAL", ["https://www.ugc.fr/reservationSeances.html?id=330091509171&utm_source=a"])), "u:330091509171");
  assert.equal(codeReservation(seance("x", "ORIGINAL", ["https://www.mk2.com/panier/seance/tickets?cinemaId=0004&sessionId=144809"])), "m:0004:144809");
  assert.equal(codeReservation(seance("x", "ORIGINAL", ["https://achat.maxlinder.com/r/15286"])), "x:15286");
  assert.equal(codeReservation(seance("x", "ORIGINAL", ["https://www.pathe.fr/r/1?utm_medium=b&a=2"])), "https://www.pathe.fr/r/1?a=2");
  assert.equal(codeReservation({ data: { ticketing: [{ provider: "relay", urls: ["https://www.allocine.fr/relay/9"] }] } }), "https://www.allocine.fr/relay/9");
  assert.equal(codeReservation({}), null);
  // le site sait refaire l'adresse de chaque code
  assert.equal(urlReservation("u:330091509171"), "https://www.ugc.fr/reservationSeances.html?id=330091509171");
});

test("versions, durées et formats", () => {
  assert.equal(version("ORIGINAL"), "VO");
  assert.equal(version("dubbed"), "VF");
  assert.equal(version("LOCAL"), "FR");
  assert.equal(version(""), null);
  assert.equal(dureeMinutes("1h 52min"), 112);
  assert.equal(dureeMinutes("2h"), 120);
  assert.equal(dureeMinutes("PT1H30M"), 90);
  assert.equal(dureeMinutes(6720), 112);
  assert.equal(dureeMinutes(95), 95);
  assert.equal(dureeMinutes("95 min"), 95);
  assert.equal(dureeMinutes(null), null);
  assert.equal(formatSeance({ projection: ["DIGITAL"] }), null);
  assert.equal(formatSeance({ projection: ["IMAX", "3D"] }), "IMAX 3D");
  assert.equal(formatSeance({ experience: [{ name: "Dolby Cinema" }] }), "Dolby");
});

test("un film AlloCiné devient un film MatchCut, séances du jour et de la nuit suivante", () => {
  const f = convertirFilm(film("Fatherland", {
    original: [seance("2026-12-09T21:30:00"), seance("2026-12-09T14:00:00", "ORIGINAL", ["https://www.ugc.fr/reservationSeances.html?id=42"]), seance("2026-12-10T00:15:00")],
    dubbed: [seance("2026-12-09T16:00:00", "DUBBED"), seance("2026-12-10T14:00:00", "DUBBED")],
    multiple: null,
  }), "2026-12-09");
  assert.deepEqual(f, {
    id: "1234", t: "Fatherland", a: 2026, d: 112, p: "https://img/a.jpg", g: ["Drame"],
    s: [{ h: "14:00", v: "VO", r: "u:42" }, { h: "16:00", v: "VF" }, { h: "21:30", v: "VO" }, { h: "00:15", n: 1, v: "VO" }],
  });
  assert.deepEqual(convertirFilm(film("AP", { original: [{ ...seance("2026-12-09T20:00:00"), isPreview: true, tags: ["Format.Projection.Imax"] }] }), "2026-12-09").s, [{ h: "20:00", v: "VO", f: "IMAX", ap: 1 }]);
  // même heure et même version dans deux salles de formats différents (IMAX et normale) : deux séances ; vrai doublon : une
  assert.deepEqual(convertirFilm(film("Deux salles", { original: [seance("2026-12-09T20:00:00"), { ...seance("2026-12-09T20:00:00"), tags: ["Format.Projection.Imax"] }, seance("2026-12-09T20:00:00")] }), "2026-12-09").s,
    [{ h: "20:00", v: "VO" }, { h: "20:00", v: "VO", f: "IMAX" }]);
  assert.equal(convertirFilm(film("Sans séance", { original: [] }), "2026-12-09"), null);
  assert.equal(convertirFilm(film("Titre", { local: [seance("2026-12-09T20:00:00", "LOCAL")] }, { originalTitle: "Original" }), "2026-12-09").to, "Original");
});

test("lireJour : toutes les pages, rien de publié, erreur", async () => {
  const pages = {
    1: { results: [film("B", { original: [seance("2026-12-09T20:00:00")] })], pagination: { totalPages: 2 } },
    2: { results: [film("A", { original: [seance("2026-12-09T18:00:00")] }, { internalId: 99 })], pagination: { totalPages: 2 } },
  };
  const lus = [];
  const r = await lireJour("C0089", "2026-12-09", async (url) => { lus.push(url); return pages[url.match(/p-(\d)/)[1]]; });
  assert.equal(r.pages, 2);
  assert.deepEqual(r.films.map(f => f.t), ["A", "B"]);
  assert.equal(lus[0], "https://www.allocine.fr/_/showtimes/theater-C0089/d-2026-12-09/p-1/");
  const vide = await lireJour("C0089", "2026-12-20", async () => ({ error: true, message: "next.showtime.on" }));
  assert.deepEqual(vide, { films: [], pages: 1, vide: true, suivant: null });
  const saut = await lireJour("C0089", "2026-12-20", async () => ({ error: true, message: "next.showtime.on", nextDate: "2026-12-26" }));
  assert.equal(saut.suivant, "2026-12-26");
  await assert.rejects(lireJour("C0089", "2026-12-20", async () => ({ error: true, message: "no.showtime.error" })), e => e.refusSansSeance === true);
  await assert.rejects(lireJour("C0089", "2026-12-20", async () => null));
});

test("semaine visée et jours du passage complet", () => {
  assert.equal(semaineVisee("2026-12-08"), "2026-12-09");   // mardi → la semaine qui commence demain
  assert.equal(semaineVisee("2026-12-09"), "2026-12-09");   // mercredi (rattrapage)
  assert.equal(semaineVisee("2026-12-13"), "2026-12-09");   // dimanche
  assert.deepEqual(joursComplet("2026-12-08"), ["2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15"]);
});

test("bilan du passage complet : jours vides, pas encore publiés, cinéma muet, échecs", () => {
  const jours = joursComplet("2026-12-08");
  const res = new Map();
  // A : séances jusqu'au lundi, rien mardi suivant (pas encore publié), jeudi vide (fermé), samedi sans réponse
  jours.forEach(j => res.set(`A|${j}`, { films: 3 }));
  res.set("A|2026-12-10", { films: 0 });
  res.set("A|2026-12-12", { echec: true });
  res.set("A|2026-12-15", { films: 0 });
  // M : rien de toute la semaine
  jours.forEach(j => res.set(`M|${j}`, { films: 0 }));
  const { aEcrire, aRelire, actifs } = bilanComplet(res, ["A", "M"], jours);
  assert.deepEqual([...actifs], ["A"]);
  assert.ok(aEcrire.has("A|2026-12-10"), "jour fermé avant le dernier jour publié : enregistré vide");
  assert.ok(!aEcrire.has("A|2026-12-12"), "sans réponse : rien n'est effacé");
  assert.ok(!aEcrire.has("A|2026-12-15"), "pas encore publié : rien n'est écrit");
  assert.ok(aEcrire.has("M|2026-12-08") && !aEcrire.has("M|2026-12-09"));
  assert.deepEqual(aRelire.filter(x => x.c === "A"), [{ c: "A", j: "2026-12-12", n: 3 }, { c: "A", j: "2026-12-15", n: 3 }]);
  assert.equal(aRelire.filter(x => x.c === "M").length, 7);
  assert.ok(aRelire.filter(x => x.c === "M").every(x => x.n === 1));
});

test("jours maigres : enregistrés puis relus chaque matin jusqu'à ce qu'ils se remplissent (MK2 Quai de Loire, 8 décembre 2026)", () => {
  const jours = joursComplet("2026-12-08");
  const res = new Map();
  // vrais chiffres du relevé du mardi 8 décembre : vendredi, samedi, dimanche presque vides
  [28, 30, 24, 0, 1, 1, 25, 24].forEach((n, i) => res.set(`Q|${jours[i]}`, { films: n ? Math.ceil(n / 4) : 0, seances: n }));
  // petite salle : 2 séances un jour, 4 les autres (référence trop basse pour parler de jour maigre)
  [4, 4, 2, 4, 4, 4, 4, 4].forEach((n, i) => res.set(`P|${jours[i]}`, { films: 1, seances: n }));
  assert.equal(referenceSeances([28, 30, 24, 0, 1, 1, 25, 24]), 24);
  assert.ok(estMaigre(1, 24) && !estMaigre(12, 24) && !estMaigre(1, 4));
  const { aEcrire, aRelire } = bilanComplet(res, ["Q", "P"], jours);
  assert.ok(["2026-12-11", "2026-12-12", "2026-12-13"].every(j => aEcrire.has(`Q|${j}`)), "enregistrés tels quels");
  assert.deepEqual(aRelire, ["2026-12-11", "2026-12-12", "2026-12-13"].map(j => ({ c: "Q", j, n: 6, ref: 24 })));

  // le lendemain : le samedi s'est rempli, le dimanche reste maigre, le vendredi est devenu « demain »
  const liste = aLireQuotidien(["Q", "P"], "2026-12-09", aRelire);
  assert.deepEqual(liste.filter(x => x.relire).map(x => x.j), ["2026-12-11", "2026-12-12", "2026-12-13"]);
  const lus = new Map([["Q|2026-12-11", { films: 1, seances: 1 }], ["Q|2026-12-12", { films: 7, seances: 26 }], ["Q|2026-12-13", { films: 1, seances: 1 }]]);
  const { aEcrire: ecrits, aRelire: ensuite } = bilanQuotidien(lus, ["Q", "P"], "2026-12-09", aRelire);
  assert.ok(ecrits.has("Q|2026-12-12"));
  assert.deepEqual(ensuite, [{ c: "Q", j: "2026-12-11", n: 5, ref: 24 }, { c: "Q", j: "2026-12-13", n: 5, ref: 24 }]);
  // relu, mais sans plus aucune séance : on garde ce qui est en base
  const vide = bilanQuotidien(new Map([["Q|2026-12-13", { films: 0, seances: 0 }]]), ["Q"], "2026-12-09", [{ c: "Q", j: "2026-12-13", n: 1, ref: 24 }]);
  assert.equal(vide.aEcrire.has("Q|2026-12-13"), false);
  assert.deepEqual(vide.aRelire, []);
});

test("passage quotidien : aujourd'hui, demain et jours à relire", () => {
  const aRelire = [{ c: "A", j: "2026-12-12", n: 3 }, { c: "A", j: "2026-12-09", n: 2 }, { c: "M", j: "2026-12-15", n: 1 }, { c: "A", j: "2026-12-01", n: 3 }, { c: "Z", j: "2026-12-12", n: 3 }];
  const liste = aLireQuotidien(["A", "M"], "2026-12-09", aRelire);
  assert.deepEqual(liste, [
    { c: "A", j: "2026-12-09" }, { c: "A", j: "2026-12-10" }, { c: "M", j: "2026-12-09" }, { c: "M", j: "2026-12-10" },
    { c: "A", j: "2026-12-12", relire: true }, { c: "M", j: "2026-12-15", relire: true },
  ]);
  const res = new Map([
    ["A|2026-12-09", { films: 2 }], ["A|2026-12-10", { films: 0 }], ["M|2026-12-09", { films: 0 }], ["M|2026-12-10", { echec: true }],
    ["A|2026-12-12", { films: 0 }], ["M|2026-12-15", { films: 4 }],
  ]);
  const { aEcrire, aRelire: ensuite } = bilanQuotidien(res, ["A", "M"], "2026-12-09", aRelire);
  assert.deepEqual([...aEcrire].sort(), ["A|2026-12-09", "A|2026-12-10", "M|2026-12-09", "M|2026-12-15"]);
  assert.deepEqual(ensuite, [{ c: "A", j: "2026-12-12", n: 2 }]);
});

test("refus « no.showtime.error » : rien de publié après le dernier jour avec séances, ou cinéma sans séance", () => {
  const res = new Map([
    ["A|2026-12-03", { films: 4 }], ["A|2026-12-04", { echec: true, refus: true }], ["A|2026-12-05", { films: 2 }],
    ["A|2026-12-06", { echec: true, refus: true }], ["A|2026-12-07", { echec: true }],
    ["M|2026-12-03", { echec: true, refus: true }], ["M|2026-12-04", { echec: true, refus: true }],
  ]);
  assert.deepEqual([...refusRienDePublie(res)].sort(), ["A|2026-12-06", "M|2026-12-03", "M|2026-12-04"]);
});

test("passage lointain : de la fin de la semaine publiée jusqu'à 4 semaines", () => {
  const mardi = joursLointain("2026-12-08");          // le jour du passage complet (mardi → mardi 15)
  assert.equal(mardi[0], "2026-12-16");
  assert.equal(mardi[mardi.length - 1], "2027-01-05");
  assert.equal(joursLointain("2026-12-12")[0], "2026-12-16");   // samedi
  assert.equal(joursLointain("2026-12-12").pop(), "2027-01-09");
  assert.equal(joursLointain("2026-12-07")[0], "2026-12-09");   // lundi : le passage complet du 1er couvrait jusqu'au 8
});

test("bilan du passage lointain : écrire, effacer, ne pas toucher", () => {
  const res = new Map([
    ["A|2026-12-20", { films: 2 }], ["A|2026-12-21", { saute: true }], ["A|2026-12-22", { echec: true, refus: true }],
    ["A|2026-12-23", { films: 1 }], ["A|2026-12-24", { echec: true, refus: true }], ["A|2026-12-25", { echec: true }],
    ["A|2026-12-26", { films: 0 }],
  ]);
  const existants = new Set(["A|2026-12-21", "A|2026-12-22", "A|2026-12-24", "A|2026-12-25", "A|2026-12-26"]);
  const { aEcrire, aEffacer } = bilanLointain(res, existants);
  assert.deepEqual([...aEcrire].sort(), ["A|2026-12-20", "A|2026-12-23"]);
  // sauté, vide, refus après le dernier jour avec séances : effacés ; refus douteux (avant le 23) et panne : gardés
  assert.deepEqual([...aEffacer].sort(), ["A|2026-12-21", "A|2026-12-24", "A|2026-12-26"]);
});

test("choix du passage planifié d'après l'heure réelle (passages GitHub en retard)", async () => {
  const { choisirPassage } = await import("../releve/plan.js");
  const fini = (jour, debut) => ({ jour, debut, fin: debut, termine: true });
  const avant = { complet: { semaine: "2026-12-02", debut: "2026-12-03T08:00:00Z", termine: true }, lointain: fini("2026-12-06", "2026-12-06T20:51:00Z") };
  // mardi 8 décembre, 1 h 48 de Paris : passage de la veille en retard → pas de complet si tôt, ni de vérification avant 5 h
  assert.equal(choisirPassage(new Date("2026-12-08T00:48:00Z"), avant).mode, null);
  // une vérification partie à 1 h 48 ne compte pas : celle de 7 h (Paris) a lieu
  const nuit = { ...avant, quotidien: fini("2026-12-08", "2026-12-08T00:48:00Z") };
  assert.equal(choisirPassage(new Date("2026-12-08T06:00:00Z"), nuit).mode, "quotidien");
  // mardi 10 h de Paris : le passage complet de la semaine du 9
  const matin = { ...avant, quotidien: fini("2026-12-08", "2026-12-08T05:00:00Z") };
  assert.equal(choisirPassage(new Date("2026-12-08T09:00:00Z"), matin).mode, "complet");
  // le complet fait à 10 h vaut vérification jusqu'à 15 h, puis relecture de l'après-midi, une seule fois
  const apres = { ...matin, complet: { semaine: "2026-12-09", debut: "2026-12-08T09:00:00Z", termine: true } };
  assert.equal(choisirPassage(new Date("2026-12-08T12:00:00Z"), apres).mode, null);
  assert.equal(choisirPassage(new Date("2026-12-08T14:30:00Z"), apres).mode, "quotidien");
  assert.equal(choisirPassage(new Date("2026-12-08T18:00:00Z"), { ...apres, quotidien: fini("2026-12-08", "2026-12-08T14:30:00Z") }).mode, null);
  // complet du mardi manqué en entier : rattrapé le mercredi dès la nuit
  assert.equal(choisirPassage(new Date("2026-12-09T01:00:00Z"), matin).mode, "complet");
  // mercredi : vérification d'abord, puis jours lointains à partir de 9 h, une fois
  const mer = { ...apres, quotidien: fini("2026-12-09", "2026-12-09T05:00:00Z") };
  assert.equal(choisirPassage(new Date("2026-12-09T07:00:00Z"), mer).mode, null);
  assert.equal(choisirPassage(new Date("2026-12-09T09:30:00Z"), mer).mode, "lointain");
  assert.equal(choisirPassage(new Date("2026-12-10T09:30:00Z"), { ...mer, quotidien: fini("2026-12-10", "2026-12-10T05:00:00Z"), lointain: fini("2026-12-09", "2026-12-09T09:30:00Z") }).mode, null);
  // lointain du mercredi manqué : rattrapé le jeudi
  assert.equal(choisirPassage(new Date("2026-12-10T09:30:00Z"), { ...mer, quotidien: fini("2026-12-10", "2026-12-10T05:00:00Z") }).mode, "lointain");
});

// --- contrôle avec L'Officiel des spectacles (releve/offi.js) ---
const ongletOffi = (t, jour, nom, mois) => `<div class="nav-item">\n\t<a class="nav-link text-center text-uppercase " href="#${t}" role="tab" data-toggle="tab">\n\t\t${nom}<br>\n\t\t<b>${jour}</b><br>\n\t\t ${mois}\n\t</a>\n</div>`;
const heuresOffi = (...h) => `<div class="event-times-container d-flex row m-0">${h.map(x => `\n<span class="badge badge-pill badge-secondary event-times">${x}</span>`).join("")}<br /></div>`;
const panneauOffi = (t, ...films) => `<div role="tabpanel" class="tab-pane row fade  m-0" id="${t}"><div class="mini-fiche-container">${films.map((h, i) => `<div id="minifiche_${i}">${heuresOffi(...h)}</div>`).join("")}</div></div>`;

test("offi.fr : chaque cinéma contrôlé existe dans la liste, adresses uniques", () => {
  const ids = new Set(CINEMAS.map(c => c.id));
  for (const c of Object.keys(SALLES_OFFI)) assert.ok(ids.has(c), c);
  assert.equal(new Set(Object.values(SALLES_OFFI)).size, Object.keys(SALLES_OFFI).length);
  for (const s of Object.values(SALLES_OFFI)) assert.match(s, /^[a-z0-9-]+-\d+$/);
  assert.ok(Object.keys(SALLES_OFFI).length >= 75);
});

test("offi.fr : date d'un onglet de jour", () => {
  assert.equal(dateOnglet(" 9", "Décembre", "2026-12-09"), "2026-12-09");
  assert.equal(dateOnglet("15", "DÉCEMBRE", "2026-12-09"), "2026-12-15");
  assert.equal(dateOnglet("2", "Janvier", "2026-12-30"), "2027-01-02");      // semaine à cheval sur deux années
  assert.equal(dateOnglet("30", "Décembre", "2027-01-01"), "2026-12-30");
  assert.equal(dateOnglet("9", "Brumaire", "2026-12-09"), null);
  assert.equal(dateOnglet("20", "Mars", "2026-12-09"), null);               // trop loin
});

test("offi.fr : nombre de séances par jour d'une page de cinéma", () => {
  const html = `<div id="tab_seances"><div class="nav nav-tabs day-tabs" role="tablist">
    ${ongletOffi("t_0", " 9", "Mercredi", "Décembre")}${ongletOffi("t_1", "10", "Jeudi", "Décembre")}${ongletOffi("t_2", "12", "Samedi", "Décembre")}
  </div><div class="tab-content">
    ${panneauOffi("t_0", ["10:30", "13:45"], ["14:20"])}${panneauOffi("t_1", ["10:00"])}${panneauOffi("t_2", ["10:00", "13:10", "16:00"], ["12:40", "15:20"])}
  </div></div><div class="tab-pane" id="onglet-acces">Plan</div>`;
  const n = compterSeancesOffi(html, "2026-12-09");
  assert.deepEqual([...n], [["2026-12-09", 3], ["2026-12-10", 1], ["2026-12-12", 5]]);     // pas d'onglet le vendredi : rien d'annoncé
  assert.equal(compterSeancesOffi("<html>Erreur 404</html>", "2026-12-09").size, 0);
});

test("offi.fr : jours où la base a bien moins de séances", () => {
  const offi = new Map([["C0015|2026-12-12", 10], ["C0015|2026-12-13", 8], ["C1621|2026-12-12", 31], ["C0060|2026-12-13", 20], ["C0089|2026-12-12", 1], ["C1621|2026-12-09", 30]]);
  const base = new Map([["C1621|2026-12-12", 31], ["C0060|2026-12-13", 3], ["C1621|2026-12-09", 17], ["C0089|2026-12-12", 0]]);
  const jours = ["2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15"];
  assert.deepEqual(ecartsOffi(offi, base, jours), [
    { c: "C0015", j: "2026-12-12", offi: 10, base: 0 },
    { c: "C0015", j: "2026-12-13", offi: 8, base: 0 },
    { c: "C0060", j: "2026-12-13", offi: 20, base: 3 },
  ]);
  // à quelques séances près, ce n'est pas un écart ; aujourd'hui (hors des jours contrôlés) non plus
  assert.deepEqual(ecartsOffi(new Map([["A|2026-12-12", 20]]), new Map([["A|2026-12-12", 13]]), jours), []);
});
