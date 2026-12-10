// Tests des décors de saison (5 décembre 2026) : Noël imposé du 1er au 25 décembre, Nouvel an du 1er au 5 janvier (10 décembre 2026),
// et les décors d'un jour (10 décembre 2026).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { saisonDu, decorAffiche, ageDuCinema, annonceDe, SAISONS, DECORS_DE_SAISON, retourDe, dateApercu } from "../web/logique/saison.js";
import { DECORS } from "../web/decor.js";

const jour = (a, m, j, h = 12) => new Date(a, m - 1, j, h);
const opts = (date) => ({ valides: DECORS.map(d => d.id), defaut: "thriller", date });

test("Noël pour tout le monde du 1er au 25 décembre", () => {
  assert.equal(saisonDu(jour(2026, 11, 30)), null);
  assert.equal(saisonDu(jour(2026, 12, 1, 0)).decor, "noel");
  assert.equal(saisonDu(jour(2026, 12, 5)).decor, "noel");
  assert.equal(saisonDu(jour(2026, 12, 25, 23)).decor, "noel");
  assert.equal(saisonDu(jour(2026, 12, 26)), null);
  assert.equal(decorAffiche("western", opts(jour(2026, 12, 5))), "noel");
});

test("Nouvel an pour tout le monde du 1er au 5 janvier, puis chacun retrouve son choix", () => {
  assert.equal(decorAffiche("sf", opts(jour(2027, 1, 1, 0))), "nouvelan");
  assert.equal(decorAffiche("sf", opts(jour(2027, 1, 5, 23))), "nouvelan");
  assert.equal(decorAffiche("sf", opts(jour(2027, 1, 7))), "sf");
  assert.equal(decorAffiche("noel", opts(jour(2026, 12, 27))), "noel", "Noël reste au choix après le 25");
});

test("le décor Nouvel an n'existe pas hors de sa semaine", () => {
  assert.equal(decorAffiche("nouvelan", opts(jour(2027, 1, 7))), "thriller");
  assert.equal(decorAffiche("nouvelan", opts(jour(2027, 6, 1))), "thriller");
  assert.equal(decorAffiche("inconnu", opts(jour(2027, 6, 1))), "thriller");
});

test("anniversaire du cinéma : décor Lumière pour tout le monde du 28 au 31 décembre, avec son âge de l'année", () => {
  assert.equal(saisonDu(jour(2026, 12, 27, 23)), null);
  assert.equal(decorAffiche("western", opts(jour(2026, 12, 28, 0))), "lumiere");
  assert.equal(decorAffiche("western", opts(jour(2026, 12, 28, 23))), "lumiere");
  assert.equal(decorAffiche("western", opts(jour(2026, 12, 31, 23))), "lumiere");
  assert.equal(decorAffiche("western", opts(jour(2027, 1, 1, 0))), "nouvelan");
  assert.equal(decorAffiche("lumiere", opts(jour(2027, 1, 8))), "thriller", "le décor Lumière n'existe pas hors de ses jours");
  assert.doesNotMatch(annonceDe(saisonDu(jour(2026, 12, 30)), jour(2026, 12, 30)), /aujourd'hui/);
  assert.equal(ageDuCinema(jour(2026, 12, 28)), 131);
  assert.equal(ageDuCinema(jour(2027, 12, 28)), 132);
  assert.match(annonceDe(saisonDu(jour(2026, 12, 28)), jour(2026, 12, 28)), /131 ans/);
  assert.match(annonceDe(saisonDu(jour(2030, 12, 28)), jour(2030, 12, 28)), /135 ans/);
  assert.equal(annonceDe(saisonDu(jour(2026, 12, 5))), "Noël pour tout le monde jusqu'au 25 décembre");
});

test("décors d'un jour : imposés à tous ce jour-là seulement, invisibles la veille et le lendemain", () => {
  const jours = [["rois", 1, 6], ["chandeleur", 2, 1], ["valentin", 2, 14], ["etoiles", 5, 4], ["futur", 10, 21], ["halloween", 10, 31]];
  for (const [decor, m, j] of jours) {
    assert.equal(decorAffiche("western", opts(jour(2027, m, j, 0))), decor, `${decor} le ${j}/${m} à minuit`);
    assert.equal(decorAffiche("western", opts(jour(2027, m, j, 23))), decor);
    assert.equal(decorAffiche(decor, opts(jour(2027, m, j + 1, 12))) , saisonDu(jour(2027, m, j + 1))?.decor || "thriller", `${decor} disparaît le lendemain`);
    assert.ok(DECORS_DE_SAISON.includes(decor));
    assert.ok(annonceDe(saisonDu(jour(2027, m, j))).length > 10);
  }
  assert.equal(decorAffiche("sf", opts(jour(2027, 1, 31))), "sf", "la veille de la Chandeleur, chacun garde son choix");
  assert.ok(!DECORS_DE_SAISON.includes("noel"), "Noël reste au choix toute l'année");
});

test("chaque décor de saison existe dans le menu", () => {
  for (const s of SAISONS) assert.ok(DECORS.some(d => d.id === s.decor), s.decor);
});

// le petit script en tête des pages pose le décor avant tout affichage : il doit suivre exactement la même règle
test("les pages HTML recopient le calendrier des saisons", () => {
  const attendu = JSON.stringify(SAISONS.map(s => [s.mois, s.du, s.au, s.decor]));
  for (const page of ["index.html", "mentions-legales.html", "confidentialite.html"]) {
    const html = readFileSync(new URL(`../web/${page}`, import.meta.url), "utf8");
    const table = html.match(/const S = (\[\[.*?\]\]);/)?.[1];
    assert.ok(table, `table des saisons absente de ${page}`);
    assert.equal(JSON.stringify(JSON.parse(table)), attendu, page);
    const ids = JSON.parse(html.match(/const D = (\[[^\]]*\]);/)[1]);
    assert.deepEqual(ids, DECORS.map(d => d.id), `liste des décors de ${page}`);
  }
});

test("Jour de la marmotte : trois jours de suite, du 2 au 4 février, et une annonce qui recommence", () => {
  assert.equal(decorAffiche("western", opts(jour(2027, 2, 1))), "chandeleur");
  for (const j of [2, 3, 4]) assert.equal(decorAffiche("western", opts(jour(2027, 2, j, j === 2 ? 0 : 23))), "marmotte", `le ${j} février`);
  assert.equal(decorAffiche("western", opts(jour(2027, 2, 5))), "western", "le 5, chacun retrouve son choix");
  assert.equal(decorAffiche("marmotte", opts(jour(2027, 2, 5))), "thriller");
  const annonces = [2, 3, 4].map(j => annonceDe(saisonDu(jour(2027, 2, j)), jour(2027, 2, j)));
  assert.equal(new Set(annonces).size, 3);
  assert.match(annonces[1], /encore/);
  assert.equal(retourDe(saisonDu(jour(2027, 2, 3))), "De retour après le 4 février");
  assert.equal(retourDe(saisonDu(jour(2027, 2, 1))), "De retour demain");
});

test("aperçu d'un décor : ?date=AAAA-MM-JJ dans l'adresse, et rien d'autre", () => {
  const d = dateApercu("?date=2027-02-03&ouverture");
  assert.deepEqual([d.getFullYear(), d.getMonth() + 1, d.getDate()], [2027, 2, 3]);
  assert.equal(saisonDu(d).decor, "marmotte");
  assert.equal(dateApercu("?ouverture&date=2027-10-31").getDate(), 31);
  for (const faux of ["", "?date=2027-02-30", "?date=27-02-03", "?date=2027-2-3", "?madate=2027-02-03", "?date=2027-02-033"]) assert.equal(dateApercu(faux), null, faux);
});
