// MatchCut France : cinémas trouvés sur AlloCiné, réglages propres à chaque ville, site reconnu à son adresse.
import test from "node:test";
import assert from "node:assert/strict";
import { lireSallesDeVille, lireLieu, lireAdresse, arrondissementDe, decouvrir, urlLieu, urlSalles, urlSalle } from "../releve/decouverte.js";
import { lireVille, clePhysique, cleDeBase, idVille, lireCommunes } from "../web/logique/villes.js";
import { CLES, clesCopiees, fusionner } from "../web/logique/synchro.js";
import { SITES, siteDe } from "../web/config.js";
import { oublierHorsProgramme, GRACE_VILLES } from "../web/logique/vus.js";

const carte = (id, nom, adresse) => `<div class="theater-card hred cf card-thumb-large"><div class="meta meta-theater">
  <h2 class="title"><a href="/seance/salle_gen_csalle=${id}.html"> ${nom} </a></h2>
  <address class="address address-without-acces">${adresse}</address></div></div>`;
const lieu = (villes, salles) => JSON.stringify({ values: { cities: villes.map(([id, name]) => ({ node: { id, name } })),
  theaters: salles.map(([internalId, name, zip, city]) => ({ node: { internalId, name, location: { zip, city } } })) } });

test("page des salles d'une ville : identifiant, nom, adresse, arrondissement", () => {
  const html = carte("P0012", "Path&eacute; Bellecour".replace("&eacute;", "&#233;"), "79, rue de la R&#xE9;publique 69002 Lyon 1er arrondissement") + carte("P0014", "Le Zola", "117, cours Emile-Zola 69100 Villeurbanne");
  assert.deepEqual(lireSallesDeVille(html), [
    { id: "P0012", nom: "Pathé Bellecour", adresse: "79, rue de la République 69002 Lyon", arrondissement: 2 },
    { id: "P0014", nom: "Le Zola", adresse: "117, cours Emile-Zola 69100 Villeurbanne", arrondissement: null },
  ]);
  assert.deepEqual(lireSallesDeVille("<p>rien</p>"), []);
});

test("arrondissements de Lyon et Marseille seulement", () => {
  assert.equal(arrondissementDe("1 rue X 69009 Lyon"), 9);
  assert.equal(arrondissementDe("1 rue X 13016 Marseille"), 16);
  assert.equal(arrondissementDe("5 rue de la Pompe 06400 Cannes"), null);
  assert.equal(arrondissementDe("1 rue X 69100 Villeurbanne"), null);
});

test("recherche de lieu : la commune du nom exact, sans accents ni majuscules", () => {
  const json = JSON.parse(lieu([[1, "Lyon"], [2, "Sainte-Foy-lès-Lyon"]], [["C0146", "UGC Lyon Bastille", "75012", "Paris 12e arrondissement"], ["P1", "Une salle", "69003", "Lyon 3e arrondissement"]]));
  assert.deepEqual(lireLieu(json, "lyon"), { ville: 1, nom: "Lyon", salles: [{ id: "P1", nom: "Une salle", cp: "69003", ville: "Lyon" }] });
  assert.equal(lireLieu(json, "SAINTE FOY LES LYON").ville, 2);
  assert.equal(lireLieu({}, "Nulle-Part").ville, null);
});

test("découverte : ajoute les salles oubliées par la page de la ville et signale les communes inconnues", async () => {
  const pages = {
    [urlLieu("Cannes")]: lieu([[5, "Cannes"]], [["P1", "Les Arcades", "06400", "Cannes"], ["S4383", "Cineum", "06150", "Cannes"], ["S9", "Sans page", "06400", "Cannes"]]),
    [urlSalles(5)]: carte("P1", "Les Arcades", "77 Cours Félix-Faure 06400 Cannes"),
    [urlSalle("S4383")]: "<address>Avenue des Arlucs 06150 Cannes</address>",
    [urlLieu("Zzz")]: lieu([], []),
  };
  const lire = async (u) => { if (!(u in pages)) throw new Error("404"); return pages[u]; };
  const { cinemas, inconnues } = await decouvrir(["Cannes", "Zzz"], lire);
  assert.deepEqual(cinemas.map(c => [c.id, c.adresse]), [["P1", "77 Cours Félix-Faure 06400 Cannes"], ["S4383", "Avenue des Arlucs 06150 Cannes"], ["S9", "06400 Cannes"]]);
  assert.deepEqual(inconnues, ["Zzz"]);
  assert.equal(lireAdresse("<address>sans code</address>"), null);
});

test("clés propres à une ville ; à Paris, rien ne change", () => {
  assert.equal(clePhysique("salles", null), "salles");
  assert.equal(clePhysique("salles", "lyon"), "salles@lyon");
  assert.equal(clePhysique("dispos", "lyon"), "dispos");
  assert.equal(cleDeBase("salles@lyon"), "salles");
  assert.equal(lireVille("aix-en-provence"), "aix-en-provence");
  assert.equal(lireVille("../x"), null);
});

test("compte : les réglages de chaque ville sont copiés et réunis séparément", () => {
  assert.deepEqual(clesCopiees({ salles: "x", _dates: "y", tous: "1", "tous@lyon": "1" }), CLES);
  const r = fusionner({ "salles@lyon": { v: '["A"]', t: 1 } }, { "salles@lyon": { v: '["B"]', t: 2 }, "salles@cannes": { v: '["C"]', t: 2 } }, { premiere: true, maintenant: 9 });
  assert.equal(r.donnees["salles@lyon"].v, '["B","A"]');
  assert.equal(r.donnees["salles@cannes"].v, '["C"]');
  assert.deepEqual(r.versLocal.sort(), ["salles@cannes", "salles@lyon"]);
});

test("le site est reconnu à son adresse ; Paris par défaut", () => {
  assert.equal(siteDe("cine-prog.web.app"), "paris");
  assert.equal(siteDe(undefined), "paris");
  assert.equal(siteDe("france.localhost"), "france");
  assert.equal(SITES.paris.firebase.projectId, "cine-prog");
});

test("films vus : absents de la ville affichée, gardés plus longtemps", () => {
  const l = [{ film: "1", titre: "", le: "2026-12-01" }];
  assert.equal(oublierHorsProgramme(l, new Set(), "2026-12-26").length, 0);
  assert.equal(oublierHorsProgramme(l, new Set(), "2026-12-26", GRACE_VILLES), l);
});

test("ajouter une ville : identifiant et communes d'après ce qui est écrit", () => {
  assert.equal(idVille("  Aix-en-Provence "), "aix-en-provence");
  assert.equal(idVille("Évian les Bains"), "evian-les-bains");
  assert.equal(idVille(" ! "), null);
  assert.deepEqual(lireCommunes("Nice", "Antibes, nice ; Saint-Laurent-du-Var,,"), ["Nice", "Antibes", "Saint-Laurent-du-Var"]);
  assert.deepEqual(lireCommunes("Nice", ""), ["Nice"]);
});

test("réseau de transports : Lyon seulement avec les identifiants du portail, à pied sinon", async () => {
  const { reseauDe } = await import("../releve/villes.js");
  assert.equal(reseauDe("cannes", {}).nom, "Palm Bus");
  assert.equal(reseauDe("lyon", {}), null);
  assert.equal(reseauDe("lyon", { GRANDLYON_COMPTE: "a", GRANDLYON_MOT_DE_PASSE: "b" }).nom, "TCL");
  assert.equal(reseauDe("nice", {}), null);
});
