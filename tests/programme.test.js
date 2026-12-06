// Tests du choix des salles et de l'affichage des séances (web/logique/programme.js) et de la lecture de la base (web/donnees.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  simplifier, libelleArrondissement, rechercherCinemas, parArrondissement, joursProposes, finProgrammeComplet, seancesAPlat, filtrerSeances,
  parFilm, parCinema, lireSalles, minutesSeance, lieuCinema, communeDe, cinemasCherches, nomCourt,
} from "../web/logique/programme.js";
import { filmsDoubles } from "../web/logique/versions.js";
import { depuisFirestore, champs } from "../web/donnees.js";

const CINEMAS = [
  { id: "C0159", nom: "UGC Ciné Cité Les Halles", adresse: "7 Place de la Rotonde 75001 Paris", arrondissement: 1, actif: true },
  { id: "C0073", nom: "Le Champo", adresse: "51, rue des Écoles 75005 Paris", arrondissement: 5, actif: true },
  { id: "C0020", nom: "Écoles Cinéma Club", adresse: "23, rue des Écoles 75005 Paris", arrondissement: 5, actif: true },
  { id: "C9999", nom: "Lieu sans arrondissement", adresse: "Paris", arrondissement: null, actif: false },
  { id: "B0116", nom: "Le Méliès", adresse: "12 place Jean-Jaurès 93100 Montreuil", arrondissement: null, actif: true },
  { id: "B0258", nom: "Pathé Quai d'Ivry - IMAX", adresse: "2 quai Marcel-Boyer 94200 Ivry-sur-Seine", arrondissement: null, actif: true },
];

test("recherche sans accents ni majuscules, et par arrondissement", () => {
  assert.equal(simplifier("Écoles Ciné-Club"), "ecoles cine club");
  assert.deepEqual(rechercherCinemas(CINEMAS, "ecoles").map(c => c.id), ["C0073", "C0020"]);
  assert.deepEqual(rechercherCinemas(CINEMAS, "5e").map(c => c.id), ["C0073", "C0020"]);
  assert.deepEqual(rechercherCinemas(CINEMAS, "champo 5").map(c => c.id), ["C0073"]);
  assert.deepEqual(rechercherCinemas(CINEMAS, "1er").map(c => c.id), ["C0159"]);
  assert.equal(rechercherCinemas(CINEMAS, "").length, 6);
  assert.deepEqual(rechercherCinemas(CINEMAS, "montreuil").map(c => c.id), ["B0116"]);
});

test("salles rangées par arrondissement, puis par nom", () => {
  const g = parArrondissement(CINEMAS);
  assert.deepEqual(g.map(x => x.libelle), ["1er", "5e", "Ivry-sur-Seine", "Montreuil", "Autres"]);
  assert.equal(g[2].commune, "Ivry-sur-Seine");
  assert.equal(lieuCinema(CINEMAS[4]), "Montreuil");
  assert.equal(lieuCinema(CINEMAS[1]), "5e");
  assert.equal(communeDe(CINEMAS[3]), null);
  assert.deepEqual(g[1].cinemas.map(c => c.nom), ["Écoles Cinéma Club", "Le Champo"]);
  assert.equal(libelleArrondissement(20), "20e");
});

test("les jours proposés : aujourd'hui et 4 semaines", () => {
  const j = joursProposes("2026-12-03");
  assert.equal(j.length, 29);
  assert.equal(j[28].iso, "2026-12-31");
  assert.deepEqual(j.slice(0, 3).map(x => x.court), ["Aujourd'hui", "Demain", "sam. 5"]);
  assert.equal(j[0].long, "jeudi 3 décembre");
  assert.equal(j[7].iso, "2026-12-10");
  assert.equal(joursProposes("2026-12-31")[1].long, "vendredi 1er janvier");
});

test("fin du programme complet : le mardi de la semaine relevée", () => {
  assert.equal(finProgrammeComplet("2026-12-04", "2026-12-02"), "2026-12-08");
  assert.equal(finProgrammeComplet("2026-12-04"), "2026-12-08");       // sans relevé connu : le mardi qui suit
  assert.equal(finProgrammeComplet("2026-12-08"), "2026-12-15");       // le mardi même (après le passage complet)
  assert.equal(finProgrammeComplet("2026-12-09"), "2026-12-15");
});

const DOCS = [
  { cinema: "C0073", jour: "2026-12-03", films: [
    { id: "1", t: "Vertigo", to: "Vertigo", a: 1958, d: 128, s: [{ h: "21:40", v: "VO" }, { h: "14:00", v: "VO", r: "u:1" }] },
    { id: "2", t: "Amélie", d: 122, s: [{ h: "00:15", n: 1, v: "FR" }] },
  ] },
  { cinema: "C0159", jour: "2026-12-03", films: [
    { id: "1", t: "Vertigo", d: 128, s: [{ h: "18:00", v: "VF", f: "IMAX", ap: 1 }] },
    { id: "3", t: "Zodiac", s: [{ h: "10:00", v: "VO" }] },
  ] },
];

test("séances à plat, filtres VO, titre et heure", () => {
  const s = seancesAPlat(DOCS);
  assert.equal(s.length, 5);
  assert.deepEqual(s.find(x => x.cinema === "C0159" && x.film === "1"), {
    film: "1", titre: "Vertigo", titreOriginal: null, annee: null, duree: 128, affiche: null, genres: [], sorties: [], ressortie: false,
    cinema: "C0159", jour: "2026-12-03", heure: "18:00", n: 0, v: "VF", r: null, f: "IMAX", ap: true,
  });
  assert.equal(minutesSeance({ heure: "00:15", n: 1 }), 1455);
  // VO : la VO et les films français
  assert.deepEqual(filtrerSeances(s, { vo: true }).map(x => x.heure).sort(), ["00:15", "10:00", "14:00", "21:40"]);
  assert.deepEqual(filtrerSeances(s, { texte: "amelie" }).map(x => x.film), ["2"]);
  // à 14 h 05, la séance de 14 h reste (on peut arriver pendant les pubs), celle de 10 h est passée ; la séance de nuit reste
  assert.deepEqual(filtrerSeances(s, { maintenant: 14 * 60 + 5 }).map(x => x.heure).sort(), ["00:15", "14:00", "18:00", "21:40"]);
  assert.deepEqual(filtrerSeances(s, { maintenant: 14 * 60 + 11 }).map(x => x.heure).sort(), ["00:15", "18:00", "21:40"]);
});

test("vue par film : films par titre, salles dans l'ordre choisi, séances par heure", () => {
  const f = parFilm(seancesAPlat(DOCS), ["C0159", "C0073"]);
  assert.deepEqual(f.map(x => x.titre), ["Amélie", "Vertigo", "Zodiac"]);
  const v = f[1];
  assert.equal(v.nbSeances, 3);
  assert.deepEqual(v.cinemas.map(c => c.cinema), ["C0159", "C0073"]);
  assert.deepEqual(v.cinemas[1].seances.map(x => x.heure), ["14:00", "21:40"]);
});

test("vue par salle : toutes les salles choisies, même sans séance", () => {
  const c = parCinema(seancesAPlat(DOCS), ["C0073", "C0159", "C0020"]);
  assert.deepEqual(c.map(x => x.cinema), ["C0073", "C0159", "C0020"]);
  assert.deepEqual(c[0].films.map(x => x.titre), ["Amélie", "Vertigo"]);
  assert.deepEqual(c[2].films, []);
});

test("vue par salle, recherche d'un film : seuls les cinémas qui le passent", () => {
  const amelie = seancesAPlat(DOCS).filter(s => s.titre === "Amélie");
  const c = parCinema(amelie, ["C0073", "C0159", "C0020"], { sansVides: true });
  assert.ok(c.length && c.length < 3);
  assert.ok(c.every(x => x.films.length === 1 && x.films[0].titre === "Amélie"));
  assert.deepEqual(parCinema([], ["C0073"], { sansVides: true }), []);
});

test("salles gardées dans le navigateur : lecture prudente", () => {
  assert.deepEqual(lireSalles('["C0159","C0073","C0159"]'), ["C0159", "C0073"]);
  assert.deepEqual(lireSalles("pas du json"), []);
  assert.deepEqual(lireSalles(null), []);
  assert.deepEqual(lireSalles('{"a":1}'), []);
  assert.deepEqual(lireSalles('["C0159", 3, "<script>"]'), ["C0159"]);
});

test("valeurs de la base (format REST de Firestore)", () => {
  const doc = champs({
    cinema: { stringValue: "C0073" },
    films: { arrayValue: { values: [{ mapValue: { fields: { t: { stringValue: "Vertigo" }, d: { integerValue: "128" }, s: { arrayValue: {} } } } }] } },
    actif: { booleanValue: true }, rien: { nullValue: null },
  });
  assert.deepEqual(doc, { cinema: "C0073", films: [{ t: "Vertigo", d: 128, s: [] }], actif: true, rien: null });
  assert.equal(depuisFirestore(undefined), null);
});

test("filtre VO : un film seulement en VF est français, il reste ; la VF d'un film aussi en VO est écartée", () => {
  const s = [
    { film: "10", heure: "14:00", v: "VF" },                       // VF seule : film français (« Rex Studios »)
    { film: "11", heure: "15:00", v: "VF" }, { film: "11", heure: "16:00", v: "FR" },   // français marqué VF dans une salle
    { film: "12", heure: "17:00", v: "VF" }, { film: "12", heure: "18:00", v: "VO" },   // doublé : la VF part
    { film: "13", heure: "19:00", v: "VF" },                       // doublé, mais en VO seulement hors des salles choisies
    { film: "14", heure: "20:00", v: "VO" }, { film: "14", heure: "21:00", v: "FR" }, { film: "14", heure: "22:00", v: "VF" },
  ];
  assert.deepEqual([...filmsDoubles(s)], ["12"]);
  assert.deepEqual(filtrerSeances(s, { vo: true }).map(x => x.heure), ["14:00", "15:00", "16:00", "18:00", "19:00", "20:00", "21:00", "22:00"]);
  assert.deepEqual(filtrerSeances(s, { vo: true, doublesConnus: ["13"] }).map(x => x.heure), ["14:00", "15:00", "16:00", "18:00", "20:00", "21:00", "22:00"]);
  assert.equal(filtrerSeances(s, { vo: false }).length, s.length);
  // aussi à partir des documents de séances (relevé)
  assert.deepEqual([...filmsDoubles(DOCS)], ["1", "3"]);
});

test("recherche d'un cinéma par son nom dans le champ de la page Séances", () => {
  const C = [
    { id: "A", nom: "Le Champo - Espace Jacques Tati" }, { id: "B", nom: "Max Linder Panorama" },
    { id: "C", nom: "Le Grand Rex" }, { id: "D", nom: "Les 7 Parnassiens" }, { id: "E", nom: "Cinéma du Panthéon" },
  ];
  assert.deepEqual(cinemasCherches(C, "champo"), ["A"]);
  assert.deepEqual(cinemasCherches(C, "Le Champo"), ["A"]);
  assert.deepEqual(cinemasCherches(C, "max lind"), ["B"]);
  assert.deepEqual(cinemasCherches(C, "pan"), ["B", "E"]);          // début de mot : Panorama, Panthéon
  assert.deepEqual(cinemasCherches(C, "pantheon"), ["E"]);
  // trop court, ou seulement des petits mots : aucun cinéma
  assert.deepEqual(cinemasCherches(C, "le"), []);
  assert.deepEqual(cinemasCherches(C, "les"), []);
  assert.deepEqual(cinemasCherches(C, "ma"), []);
  // un titre de film ne doit pas attirer de salle
  assert.deepEqual(cinemasCherches(C, "Vertigo"), []);
  assert.deepEqual(cinemasCherches(C, "rex"), ["C"]);
});

test("filtre de recherche : titre du film ou cinéma nommé", () => {
  const s = seancesAPlat(DOCS);
  assert.deepEqual(filtrerSeances(s, { texte: "zodiac" }).map(x => x.film), ["3"]);
  // « Zodiac » ou toutes les séances de C0073
  const l = filtrerSeances(s, { texte: "zodiac", cinemas: new Set(["C0073"]) });
  assert.deepEqual([...new Set(l.map(x => x.cinema))].sort(), ["C0073", "C0159"]);
  assert.equal(l.length, 4);
  // sans texte, la liste des cinémas n'écarte rien
  assert.equal(filtrerSeances(s, { cinemas: new Set(["C0073"]) }).length, 5);
});

test("nom court d'un cinéma (pastilles de la vue par salle)", () => {
  assert.equal(nomCourt("Le Champo - Espace Jacques Tati"), "Champo");
  assert.equal(nomCourt("Cinéma du Panthéon"), "Panthéon");
  assert.equal(nomCourt("MK2 Bastille (côté Beaumarchais)"), "MK2 Bastille (côté Beaumarchais)");
  assert.equal(nomCourt("L'Arlequin"), "Arlequin");
  assert.equal(nomCourt("Le Grand Rex"), "Grand Rex");
  assert.equal(nomCourt("Les 7 Parnassiens"), "7 Parnassiens");
  assert.equal(nomCourt("Pathé Quai d'Ivry - IMAX"), "Pathé Quai d'Ivry");
});
