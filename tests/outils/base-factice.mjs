// Base factice pour regarder le site dans un navigateur automatisé (Playwright) SANS lire la vraie base.
// Le 3 décembre 2026, des séries de captures d'écran faites sur la vraie base ont épuisé le quota gratuit de Firebase
// (50 000 lectures par jour pour tout le site) : toute capture ou vérification automatisée doit passer par ce module.
//
//   import { brancherBaseFactice } from "./tests/outils/base-factice.mjs";
//   const base = await brancherBaseFactice(context);          // avant d'ouvrir la page
//   … base.lectures : nombre de documents demandés à la base factice (pour vérifier la sobriété du site)
//
// Les cinémas sont les vrais (releve/cinemas.js) ; les films et les séances sont inventés : programme complet jusqu'au mardi
// qui suit, puis quelques séances annoncées (avant-premières, reprises) jusqu'à 4 semaines, comme le relevé « lointain ».
// Toute adresse de la vraie base qui n'est pas imitée ici est refusée (erreur 418), jamais transmise.
import { CINEMAS as CINEMAS_PARIS } from "../../releve/cinemas.js";
import { agregerParJour } from "../../web/logique/tous.js";
import { indexerFilms } from "../../web/logique/index-films.js";
import { joursDeLaSemaine, programmeDeLaSemaine, calculerNouveautes } from "../../web/logique/nouveautes.js";

const enFirestore = (v) => {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === "string") return { stringValue: v };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(enFirestore) } };
  return { mapValue: { fields: champsFirestore(v) } };
};
const champsFirestore = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, enFirestore(v)]));

const FILMS = [
  { id: "f1", t: "La Nuit du chasseur", a: 1955, d: 93, g: ["Thriller"], so: ["1956-05-16", "2026-11-26"], rs: true },
  { id: "f2", t: "Les Rayons du matin", a: 2026, d: 112, g: ["Drame"], so: ["2026-12-02"] },
  { id: "f3", t: "Station Orbitale", a: 2026, d: 128, g: ["Science-fiction"], so: ["2026-11-18"] },
  { id: "f4", t: "Le Dernier Convoi", a: 2025, d: 104, g: ["Western"], so: ["2026-10-29"] },
  { id: "f5", t: "Avant l'aube", a: 2026, d: 97, g: ["Comédie"], so: ["2026-12-16"] },
  { id: "f6", t: "Le Château des brumes", a: 2026, d: 119, g: ["Fantastique"], so: ["2026-11-25"] },
];
// séances annoncées loin à l'avance
const ANNONCES = [
  { id: "f7", t: "Les Heures claires", a: 2027, d: 108, g: ["Drame"], so: ["2027-02-03"], s: [{ h: "20:00", v: "VO", ap: 1 }] },
  { id: "f8", t: "Le Voyage fantastique", a: 1966, d: 100, g: ["Science-fiction"], so: ["1966-08-24"], s: [{ h: "18:30", v: "VO" }] },
  { id: "f9", t: "Rio Bravo", a: 1959, d: 141, g: ["Western"], so: ["1959-04-15"], s: [{ h: "21:00", v: "VO" }] },
];
const HEURES = ["11:00", "13:30", "14:15", "16:00", "17:45", "19:30", "20:10", "21:45"];

const jourParis = (decalage = 0) => {
  const d = new Date(Date.now() + decalage * 86400000);
  return d.toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
};

// Séances inventées d'un cinéma pour un jour (stables : mêmes entrées, même résultat)
function seancesFactices(c, j, rang) {
  if (rang % 4 === 3) return null;                                  // un cinéma sur quatre : rien de publié
  const graine = (rang * 7 + Number(j.slice(-2))) % FILMS.length;
  const films = [0, 1, 2].map(k => FILMS[(graine + k) % FILMS.length]).map((f, k) => ({
    ...f, s: HEURES.filter((_, h) => (h + k + rang) % 3 === 0).map((h, n) => ({ h, v: n % 2 ? "VF" : "VO" })),
  }));
  return { cinema: c, jour: j, films };
}

// Séances annoncées d'un cinéma pour un jour lointain : un cinéma sur trois, un jour sur trois environ
function annoncesFactices(c, j, rang) {
  const n = Number(j.slice(-2));
  if (rang % 3 !== 0 || (n + rang) % 3) return null;
  return { cinema: c, jour: j, films: [ANNONCES[(n + rang) % ANNONCES.length]] };
}

export async function brancherBaseFactice(context, { avecListeCinemas = true, cinemas: CINEMAS = CINEMAS_PARIS, ville = null, villes = [] } = {}) {
  // fin du programme complet : le mardi qui suit (ou aujourd'hui si c'est mardi), comme après le passage complet du mardi
  const auj = jourParis(0), jsem = new Date(auj + "T12:00:00Z").getUTCDay();
  const nbComplet = jsem === 2 ? 8 : ((2 - jsem + 7) % 7) + 1;
  const jours = Array.from({ length: nbComplet }, (_, i) => jourParis(i));
  const lointains = Array.from({ length: 29 - nbComplet }, (_, i) => jourParis(nbComplet + i));
  const mercredi = jourParis(nbComplet - 7);
  const actifs = CINEMAS.map((c, i) => ({ ...c, actif: i % 4 !== 3 }));
  const rang = new Map(CINEMAS.map((c, i) => [c.id, i]));
  const maintenant = new Date().toISOString();
  const docs = new Map([
    ["etat/releve", { complet: { debut: maintenant, fin: maintenant, termine: true, semaine: mercredi }, quotidien: { fin: maintenant, termine: true }, lointain: { fin: maintenant, termine: true } }],
    ["etat/versions", { doubles: ["f2", "f3"] }],
  ]);
  if (avecListeCinemas) docs.set("etat/cinemas", { liste: actifs.map(({ id, nom, adresse, arrondissement, actif }) => ({ id, nom, adresse, arrondissement, actif })) });
  for (const c of actifs) docs.set(`cinemas/${c.id}`, { nom: c.nom, adresse: c.adresse, arrondissement: c.arrondissement, actif: c.actif });
  for (const c of CINEMAS) for (const j of jours) { const s = seancesFactices(c.id, j, rang.get(c.id)); if (s) docs.set(`seances/${c.id}_${j}`, s); }
  for (const c of CINEMAS) for (const j of lointains) { const s = annoncesFactices(c.id, j, rang.get(c.id)); if (s) docs.set(`seances/${c.id}_${j}`, s); }
  // « Tous les cinémas » : un document par jour qui réunit toutes les salles, comme l'écrit le relevé
  const tousJours = [...jours, ...lointains];
  const docsSeances = [...docs].filter(([k]) => k.startsWith("seances/")).map(([, d]) => d);
  for (const [j, agrege] of agregerParJour(docsSeances, tousJours)) docs.set(`jours/${j}`, { jour: j, ...agrege });
  // recherche d'un film : l'index film → jours → salles, comme l'écrit le relevé
  docs.set("etat/films", indexerFilms(docsSeances, tousJours));
  // « Quoi de neuf » : comme si, la semaine d'avant, chaque salle avait déjà passé une partie de ses films (une autre partie selon la salle)
  const programme = programmeDeLaSemaine(docsSeances, joursDeLaSemaine(mercredi));
  const reference = Object.fromEntries(Object.entries(programme).map(([c, ids]) =>
    [c, ids.split(" ").filter((id, k) => (rang.get(c) + k) % 3).join(" ")]));
  docs.set("etat/nouveautes", { semaine: mercredi, reference: jourParis(nbComplet - 14), films: calculerNouveautes(docsSeances, joursDeLaSemaine(mercredi), reference) });
  // temps de trajet inventés entre les 12 premiers cinémas (format de trajets/paris : ligne i = temps vers i+1, i+2…)
  const ids = CINEMAS.slice(0, 12).map(c => c.id);
  docs.set("trajets/paris", { cinemas: ids, temps: ids.map((_, i) => ids.slice(i + 1).map((_, k) => 6 + ((i * 7 + k * 5) % 25)).join(",")) });

  // MatchCut France (ville : « lyon », villes : [{ id, nom }]) : les mêmes documents sous villes/{ville}/, et le menu etat/villes
  if (ville) {
    docs.set("trajets/ville", docs.get("trajets/paris")); docs.delete("trajets/paris");
    for (const [k, d] of [...docs]) { docs.delete(k); docs.set(`villes/${ville}/${k}`, d); }
    docs.set("etat/villes", { liste: villes });
  }

  const etat = { lectures: 0, demandes: 0 };
  const json = (route, status, corps) => route.fulfill({ status, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" }, body: JSON.stringify(corps) });
  await context.route(/^https:\/\/firestore\.googleapis\.com\//, async (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "GET, POST" } });
    etat.demandes++;
    const url = new URL(req.url());
    const m = url.pathname.match(/\/documents(?::batchGet|\/(.+))?$/);
    if (!m) return json(route, 418, { error: { message: "base factice : adresse non imitée" } });
    if (url.pathname.endsWith(":batchGet")) {
      const noms = JSON.parse(req.postData() || "{}").documents || [];
      etat.lectures += noms.length;
      return json(route, 200, noms.map(nom => {
        const d = docs.get(nom.split("/documents/")[1]);
        return d ? { found: { name: nom, fields: champsFirestore(d) } } : { missing: nom };
      }));
    }
    const chemin = decodeURIComponent(m[1]);
    if (chemin === "cinemas") {
      const liste = [...docs].filter(([k]) => k.startsWith("cinemas/"));
      etat.lectures += liste.length;
      return json(route, 200, { documents: liste.map(([k, d]) => ({ name: `projects/x/databases/(default)/documents/${k}`, fields: champsFirestore(d) })) });
    }
    if (chemin.startsWith("utilisateurs/")) return json(route, 418, { error: { message: "base factice : comptes non imités" } });
    etat.lectures++;
    const d = docs.get(chemin);
    return d ? json(route, 200, { name: chemin, fields: champsFirestore(d) }) : json(route, 404, { error: { code: 404, status: "NOT_FOUND" } });
  });
  return etat;
}
