// Tests des citations de films (reprises d'Oner le 5 décembre 2026, accordées aux décors).
import { test } from "node:test";
import assert from "node:assert/strict";
import { CITATIONS, tirerCitation, PART_DU_DECOR } from "../web/citations.js";
import { DECORS } from "../web/decor.js";

const ids = DECORS.map(d => d.id);

test("chaque citation a un film, un texte et des décors connus", () => {
  for (const c of CITATIONS) {
    assert.ok(typeof c.film === "string" && c.film.trim(), "film vide");
    assert.ok(typeof c.texte === "string" && c.texte.trim(), `texte vide (${c.film})`);
    for (const d of c.decors || []) assert.ok(ids.includes(d), `décor inconnu « ${d} » (${c.film})`);
  }
});

test("chaque décor a ses propres citations, et il reste des classiques", () => {
  for (const d of ids) assert.ok(CITATIONS.filter(c => c.decors?.includes(d)).length >= 10, `trop peu de citations pour ${d}`);
  assert.ok(CITATIONS.filter(c => !c.decors).length >= 10);
});

test("le tirage suit le décor, sinon un classique", () => {
  const liste = [{ film: "A", texte: "a", decors: ["western"] }, { film: "B", texte: "b", decors: ["sf"] }, { film: "C", texte: "c" }, { film: "D", texte: "" }];
  const suite = (...v) => () => v.shift();
  assert.equal(tirerCitation("western", { liste, hasard: suite(0, 0) }).film, "A");
  assert.equal(tirerCitation("western", { liste, hasard: suite(PART_DU_DECOR, 0) }).film, "C", "un tirage sur quatre parmi les classiques");
  assert.equal(tirerCitation("noel", { liste, hasard: () => 0.99 }).film, "C", "décor sans citation : un classique");
  assert.equal(tirerCitation("western", { liste, hasard: () => 1 }).film, "C", "même un hasard égal à 1 reste dans la liste");
  assert.equal(tirerCitation("sf", { liste: [], hasard: () => 0 }), null);
});

test("changer de décor ne redonne pas la même citation", () => {
  const liste = [{ film: "A", texte: "a", decors: ["sf"] }, { film: "B", texte: "b", decors: ["sf"] }];
  assert.equal(tirerCitation("sf", { liste, hasard: () => 0, sauf: liste[0] }).film, "B");
});
