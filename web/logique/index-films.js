// Recherche d'un film : la barre des jours ne garde que les jours où ce film a une séance (demande de Julien, 5 déc. 2026).
// Module pur, partagé par le relevé (releve/index.js, qui écrit l'index) et le site (web/donnees.js, web/app.js), testé dans
// tests/index-films.test.js.
//
// Savoir quels jours joue un film en lisant les séances coûterait 29 lectures (« Tous les cinémas ») ou 29 × N salles à
// chaque recherche (quota gratuit de Firebase : 50 000 lectures par jour pour tout le site). Le relevé, qui a déjà toutes les
// séances en main quand il écrit etat/versions et jours/…, écrit donc aussi un petit index film → jours → salles :
//
//   etat/films   { majLe, films: [{ id, t, to?, j: { "AAAA-MM-JJ": "C0159 B0258~ …" } }] }
//     j : pour chaque jour où le film a au moins une séance, les salles qui le donnent, séparées par une espace ;
//         « ~ » après une salle : ce jour-là, elle ne le donne qu'en VF (pour le filtre « VO seulement »).
//
// Le site le lit en UNE lecture, à la première recherche, et le garde jusqu'au relevé suivant (web/logique/cache.js).
// Taille estimée : une centaine de Ko pour 29 jours (limite d'un document : 1 Mo).
import { simplifier } from "./programme.js";
import { passeFiltreVO } from "./versions.js";

export const TAILLE_MAX_INDEX = 900000;

// Documents de séances ({ cinema, jour, films: [{ id, t, to?, s: [{ v? }] }] }) des jours voulus → { films } (sans majLe).
export function indexerFilms(docs = [], jours = null) {
  const garder = jours ? new Set(jours) : null, films = new Map();
  for (const d of docs) {
    if (!d?.cinema || !d.jour || (garder && !garder.has(d.jour))) continue;
    for (const f of d.films || []) {
      if (!f?.s?.length) continue;
      const id = String(f.id ?? f.t);
      if (!films.has(id)) films.set(id, { id, t: f.t || "", ...(f.to ? { to: f.to } : {}), j: new Map() });
      const parJour = films.get(id).j;
      if (!parJour.has(d.jour)) parJour.set(d.jour, new Map());
      const vfSeule = f.s.every(s => s.v === "VF");
      const avant = parJour.get(d.jour).get(d.cinema);
      parJour.get(d.jour).set(d.cinema, avant === undefined ? vfSeule : avant && vfSeule);
    }
  }
  return {
    films: [...films.values()].sort((a, b) => a.id.localeCompare(b.id)).map(f => ({
      ...f,
      j: Object.fromEntries([...f.j].sort(([a], [b]) => a.localeCompare(b)).map(([jour, salles]) =>
        [jour, [...salles].sort(([a], [b]) => a.localeCompare(b)).map(([c, vf]) => c + (vf ? "~" : "")).join(" ")])),
    })),
  };
}

// Index trop gros (cela ne devrait jamais arriver) : les titres originaux partent d'abord, puis les jours les plus lointains.
export function tenirIndexDansLaLimite(index, taille = TAILLE_MAX_INDEX) {
  const poids = (x) => JSON.stringify(x).length;
  if (poids(index) <= taille) return { index, allege: false };
  let res = { films: index.films.map(({ to, ...f }) => f) };
  const jours = [...new Set(res.films.flatMap(f => Object.keys(f.j)))].sort();
  while (poids(res) > taille && jours.length > 1) {
    const dernier = jours.pop();
    res = { films: res.films.map(f => { const { [dernier]: _, ...j } = f.j; return { ...f, j }; }).filter(f => Object.keys(f.j).length) };
  }
  return { index: res, allege: true };
}

// Jours où un film qui correspond à la recherche a au moins une séance visible : Set de « AAAA-MM-JJ ».
//   texte : la recherche (même règle que la liste : titre ou titre original qui contient ces mots) ;
//   salles : identifiants des salles choisies, ou null pour « Tous les cinémas » ;
//   vo + doubles : « VO seulement » écarte une salle qui ne donne qu'en VF un film doublé (web/logique/versions.js) ;
//   masques : films masqués partout (déjà vus) ; epingles : film → Set des jours où il est dans le calendrier (masqué les
//   autres jours, comme dans la liste). Les deux vides quand « Revoir les films vus » est coché.
// null si la recherche est vide ou l'index absent : la barre garde alors tous les jours.
export function joursDuFilm(index, { texte = "", salles = null, vo = false, doubles = new Set(), masques = new Set(), epingles = new Map() } = {}) {
  const q = simplifier(texte);
  if (!q || !index?.films) return null;
  const choisies = salles ? new Set(salles) : null;
  const res = new Set();
  for (const f of index.films) {
    if (masques.has(f.id) || !simplifier(`${f.t} ${f.to || ""}`).includes(q)) continue;
    const seulement = epingles.get(f.id);
    for (const [jour, liste] of Object.entries(f.j || {})) {
      if (res.has(jour) || (seulement && !seulement.has(jour))) continue;
      const visible = liste.split(" ").some(x => {
        const vf = x.endsWith("~"), c = vf ? x.slice(0, -1) : x;
        return (!choisies || choisies.has(c)) && (!vo || passeFiltreVO({ film: f.id, v: vf ? "VF" : null }, doubles));
      });
      if (visible) res.add(jour);
    }
  }
  return res;
}
