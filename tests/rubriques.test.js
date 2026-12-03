// Tests des rubriques de la page Séances (web/logique/rubriques.js), reprises de l'onglet Cinéma de Séquence-Plan.
import { test } from "node:test";
import assert from "node:assert/strict";
import { debutSemaineCinema, rubriqueFilm, parRubrique, RUBRIQUES } from "../web/logique/rubriques.js";
import { parFilm, seancesAPlat } from "../web/logique/programme.js";
import { convertirFilm, sortiesSalles } from "../releve/allocine.js";

const JEUDI = "2026-12-03";   // semaine de cinéma du mercredi 2 au mardi 8 décembre 2026

test("la semaine de cinéma commence le mercredi", () => {
  assert.equal(debutSemaineCinema("2026-12-02"), "2026-12-02");
  assert.equal(debutSemaineCinema(JEUDI), "2026-12-02");
  assert.equal(debutSemaineCinema("2026-12-08"), "2026-12-02");   // mardi
  assert.equal(debutSemaineCinema("2026-12-09"), "2026-12-09");
  assert.equal(debutSemaineCinema("2026-12-06"), "2026-12-02");   // dimanche
});

test("rubrique d'un film, comme Séquence-Plan", () => {
  // reprise : 5 ans ou plus, même ressorti cette semaine
  assert.equal(rubriqueFilm({ annee: 1958, sorties: ["1958-12-12", "2026-12-02"] }, JEUDI), "reprises");
  assert.equal(rubriqueFilm({ annee: 2021 }, JEUDI), "reprises");
  // nouveauté : sorti depuis mercredi
  assert.equal(rubriqueFilm({ annee: 2026, sorties: ["2026-12-02"] }, JEUDI), "nouveautes");
  assert.equal(rubriqueFilm({ annee: 2025, sorties: ["2026-12-02"] }, "2026-12-08"), "nouveautes");
  // le mercredi suivant, ce n'est plus une nouveauté de la semaine
  assert.equal(rubriqueFilm({ annee: 2026, sorties: ["2026-12-02"] }, "2026-12-09"), "en-salles");
  // pas encore sorti : avant-première (ou festival)
  assert.equal(rubriqueFilm({ annee: 2026, sorties: ["2026-12-09"] }, JEUDI), "avant-premieres");
  assert.equal(rubriqueFilm({ annee: 2026, sorties: ["2026-12-09"] }, "2026-12-09"), "nouveautes");
  // sans date de sortie : séances toutes marquées avant-première par AlloCiné
  assert.equal(rubriqueFilm({ annee: 2026, seances: [{ ap: true }, { ap: true }] }, JEUDI), "avant-premieres");
  assert.equal(rubriqueFilm({ annee: 2026, seances: [{ ap: true }, { ap: false }] }, JEUDI), "en-salles");
  // déjà sorti avant la semaine, film de 3 ans ressorti cette semaine, ou sans aucune information : en salles
  assert.equal(rubriqueFilm({ annee: 2026, sorties: ["2026-11-12"] }, JEUDI), "en-salles");
  assert.equal(rubriqueFilm({ annee: 2023, sorties: ["2023-05-10", "2026-12-02"] }, JEUDI), "en-salles");
  assert.equal(rubriqueFilm({}, JEUDI), "en-salles");
});

test("films rangés par rubrique, dans l'ordre de la page, sans rubrique vide", () => {
  const docs = [{ cinema: "C0073", jour: JEUDI, films: [
    { id: "1", t: "Vertigo", a: 1958, s: [{ h: "21:40", v: "VO" }] },
    { id: "2", t: "Zootopie 2", a: 2025, so: ["2025-11-26"], s: [{ h: "14:00", v: "VF" }] },
    { id: "3", t: "Avatar : De feu et de cendres", a: 2025, so: ["2026-12-17"], s: [{ h: "20:00", v: "VO", ap: 1 }] },
    { id: "4", t: "Anaconda", a: 2026, so: ["2026-12-02"], s: [{ h: "18:00", v: "VO" }] },
    { id: "5", t: "Arco", a: 2025, so: ["2025-10-22"], s: [{ h: "16:00", v: "FR" }] },
  ] }];
  const r = parRubrique(parFilm(seancesAPlat(docs), ["C0073"]), JEUDI);
  assert.deepEqual(r.map(x => x.id), ["nouveautes", "avant-premieres", "reprises", "en-salles"]);
  assert.deepEqual(r.map(x => x.films.map(f => f.titre)), [["Anaconda"], ["Avatar : De feu et de cendres"], ["Vertigo"], ["Arco", "Zootopie 2"]]);
  assert.deepEqual(parRubrique([], JEUDI), []);
  assert.equal(RUBRIQUES.length, 4);
  assert.ok(!RUBRIQUES.some(x => /streaming|plateforme/i.test(x.titre)));
});

test("relevé : année de production et sorties en salles AlloCiné (forme vue le 3 décembre 2026)", () => {
  const sortie = (date, name, tagTypes = ["THEATER"]) => ({ releaseDate: date ? { date, precision: "day" } : null, name, releaseTags: { tagTypes } });
  // Le Labyrinthe de Pan au Champo : ressortie, plus une sortie en VOD le même jour
  const pan = { title: "Le Labyrinthe de Pan", productionYear: null, data: { productionYear: 2006 },
    releases: [sortie("2026-12-02", "Vodest", ["ONLINE", "ONLINE_VODEST"]), sortie("2026-12-02", "ReRelease"), sortie("2006-11-01", "Released")] };
  assert.deepEqual(sortiesSalles(pan), { so: ["2006-11-01"], rs: true });
  const seance = { original: [{ startsAt: "2026-12-03T18:00:00", diffusionVersion: "ORIGINAL" }] };
  const f = convertirFilm({ movie: { ...pan, internalId: 123 }, showtimes: seance }, JEUDI);
  assert.equal(f.a, 2006);
  assert.deepEqual(f.so, ["2006-11-01"]);
  assert.equal(f.rs, 1);
  // sans année de production : celle de la sortie d'origine, jamais celle d'une ressortie
  const sansAnnee = convertirFilm({ movie: { title: "1984", releases: [sortie("2026-12-02", "ReRelease"), sortie("1984-10-10", "Released")] }, showtimes: seance }, JEUDI);
  assert.equal(sansAnnee.a, 1984);
  const claude = convertirFilm({ movie: { title: "Claude", data: { productionYear: 2026 }, releases: [sortie("2026-12-02", "Released"), sortie(null, "Released")] }, showtimes: seance }, JEUDI);
  assert.deepEqual([claude.a, claude.so, claude.rs], [2026, ["2026-12-02"], undefined]);
  assert.deepEqual(sortiesSalles({}), { so: [], rs: false });
  // ressortie sans année connue : reprise
  assert.equal(rubriqueFilm({ ressortie: true }, JEUDI), "reprises");
  assert.equal(rubriqueFilm({ annee: 2026, ressortie: true, sorties: ["2026-12-02"] }, JEUDI), "nouveautes");
});
