// Tests des décors de saison (5 décembre 2026) : Noël imposé du 1er au 25 décembre, Nouvel an du 1er au 7 janvier.
import { test } from "node:test";
import assert from "node:assert/strict";
import { saisonDu, decorAffiche, ageDuCinema, annonceDe } from "../web/logique/saison.js";

const jour = (a, m, j, h = 12) => new Date(a, m - 1, j, h);
const opts = (date) => ({ valides: ["thriller", "sf", "western", "fantasy", "noel", "nouvelan", "lumiere"], defaut: "thriller", date });

test("Noël pour tout le monde du 1er au 25 décembre", () => {
  assert.equal(saisonDu(jour(2026, 11, 30)), null);
  assert.equal(saisonDu(jour(2026, 12, 1, 0)).decor, "noel");
  assert.equal(saisonDu(jour(2026, 12, 5)).decor, "noel");
  assert.equal(saisonDu(jour(2026, 12, 25, 23)).decor, "noel");
  assert.equal(saisonDu(jour(2026, 12, 26)), null);
  assert.equal(decorAffiche("western", opts(jour(2026, 12, 5))), "noel");
});

test("Nouvel an pour tout le monde du 1er au 7 janvier, puis chacun retrouve son choix", () => {
    assert.equal(decorAffiche("sf", opts(jour(2027, 1, 1, 0))), "nouvelan");
  assert.equal(decorAffiche("sf", opts(jour(2027, 1, 7, 23))), "nouvelan");
  assert.equal(decorAffiche("sf", opts(jour(2027, 1, 8))), "sf");
  assert.equal(decorAffiche("noel", opts(jour(2026, 12, 27))), "noel", "Noël reste au choix après le 25");
});

test("le décor Nouvel an n'existe pas hors de sa semaine", () => {
  assert.equal(decorAffiche("nouvelan", opts(jour(2027, 1, 8))), "thriller");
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
