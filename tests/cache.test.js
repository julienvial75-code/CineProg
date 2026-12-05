// Tests de la copie locale de la base (web/logique/cache.js), qui épargne le quota gratuit de Firebase.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CLE_CACHE, tamponReleve, cacheVide, choisirCache, lireCache, enregistrerCache } from "../web/logique/cache.js";

const RELEVE = { complet: { debut: "2026-12-03T13:52:00Z", fin: "2026-12-03T16:22:51Z", termine: true }, quotidien: { fin: "2026-12-03T05:40:00Z" } };

test("le tampon change avec chaque relevé", () => {
  const t = tamponReleve(RELEVE);
  assert.equal(t, tamponReleve(structuredClone(RELEVE)));
  assert.notEqual(t, tamponReleve({ ...RELEVE, quotidien: { fin: "2026-12-04T05:40:00Z" } }));
  assert.notEqual(t, tamponReleve({ ...RELEVE, complet: { ...RELEVE.complet, debut: "2026-12-08T08:07:00Z" } }));
  assert.equal(tamponReleve(null), null);
  assert.equal(typeof tamponReleve({}), "string");
});

test("la copie gardée sert tant que le relevé n'a pas changé", () => {
  const garde = { ...cacheVide("a"), cinemas: [{ id: "C1" }], seances: { "C1_2026-12-03": { films: [] } } };
  assert.equal(choisirCache(garde, "a"), garde);
  assert.deepEqual(choisirCache(garde, "b"), cacheVide("b"));
  assert.deepEqual(choisirCache(null, "b"), cacheVide("b"));
});

test("base injoignable : la dernière copie sert telle quelle", () => {
  const garde = { ...cacheVide("a"), cinemas: [{ id: "C1" }] };
  assert.equal(choisirCache(garde, null), garde);
  assert.deepEqual(choisirCache(null, null), cacheVide(null));
});

test("une copie abîmée ou d'une autre version est ignorée", () => {
  assert.equal(lireCache("{pas du json"), null);
  assert.equal(lireCache(null), null);
  assert.deepEqual(choisirCache({ v: 99, tampon: "a", seances: {} }, "a"), cacheVide("a"));
  assert.deepEqual(choisirCache({ v: 1, tampon: "a" }, "a"), cacheVide("a"));
});

test("trop grosse pour le navigateur : les séances sont laissées de côté", () => {
  const stock = new Map();
  const petit = { setItem(k, v) { if (v.length > 200) throw new Error("plein"); stock.set(k, v); }, removeItem(k) { stock.delete(k); } };
  const c = { ...cacheVide("a"), cinemas: [{ id: "C1" }], seances: { x: { films: "y".repeat(500) } } };
  assert.equal(enregistrerCache(petit, c), true);
  assert.deepEqual(JSON.parse(stock.get(CLE_CACHE)).seances, {});
  assert.deepEqual(lireCache(stock.get(CLE_CACHE)).cinemas, [{ id: "C1" }]);
  const plein = { setItem() { throw new Error("plein"); }, removeItem(k) { stock.delete(k); } };
  assert.equal(enregistrerCache(plein, c), false);
  assert.equal(enregistrerCache(null, c), false);
});

test("stockage presque plein : les jours « Tous les cinémas » partent avant les séances", () => {
  const stock = new Map();
  const c = { ...cacheVide("t"), cinemas: [{ id: "C1" }], seances: { "C1_2026-12-06": { films: [] } }, jours: { "2026-12-06": { films: [], salles: [], gros: "x".repeat(500) } } };
  const limite = { setItem(k, v) { if (v.length > 300) throw new Error("plein"); stock.set(k, v); }, removeItem(k) { stock.delete(k); } };
  assert.equal(enregistrerCache(limite, c), true);
  const garde = lireCache(stock.get(CLE_CACHE));
  assert.equal(garde.jours, undefined);
  assert.deepEqual(Object.keys(garde.seances), ["C1_2026-12-06"]);
});
