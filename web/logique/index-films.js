// Barre des jours de la page Séances : un jour où les filtres ne laissent aucune séance disparaît, et revient dès qu'un
// changement de filtre y fait réapparaître une séance (demandes de Julien, 5 déc. 2026).
// Module pur, partagé par le relevé (releve/index.js, qui écrit l'index) et le site (web/donnees.js, web/app.js), testé dans
// tests/index-films.test.js.
//
// Savoir ce que chaque jour garde en lisant les séances coûterait 29 lectures (« Tous les cinémas ») ou 29 × N salles à
// chaque visite (quota gratuit de Firebase : 50 000 lectures par jour pour tout le site). Le relevé, qui a déjà toutes les
// séances en main quand il écrit etat/versions et jours/…, écrit donc aussi un index compact de toutes les séances :
//
//   etat/films   { v: 2, majLe, films: [{ id, t, to?, d?, a?, so?, rs?, p?, j: { "AAAA-MM-JJ": "C0159:1400,2030v B0258:0015n" } }] }
//     d : durée en minutes (pour « Seulement quand je suis libre ») ;
//     a, so, rs : année, sorties en salles, ressortie (pour ranger les films en rubriques sur la page « Ma semaine ») ;
//     p : affiche ;
//     j : pour chaque jour, les salles qui donnent le film et leurs horaires (HHMM), « v » : en VF, « n » : de nuit (après minuit),
//       « p » : avant-première ou séance spéciale.
// a, so, rs, p et le repère « p » ont été ajoutés le 9 décembre 2026 sans changer de version : un index plus ancien reste lisible
// (les films y sont tous « En salles en ce moment »).
//
// Le site le lit en UNE lecture par visite et le garde jusqu'au relevé suivant (web/logique/cache.js) ; il en tire, pour chaque
// jour, les séances à plat qui passent par les mêmes filtres que la liste. Taille mesurée : voir releve/index.js (journal).
export const VERSION_INDEX = 2;
export const TAILLE_MAX_INDEX = 900000;

// Documents de séances ({ cinema, jour, films: [{ id, t, to?, d?, s: [{ h, n?, v? }] }] }) des jours voulus → { v, films }.
export function indexerFilms(docs = [], jours = null) {
  const garder = jours ? new Set(jours) : null, films = new Map();
  for (const d of docs) {
    if (!d?.cinema || !d.jour || (garder && !garder.has(d.jour))) continue;
    for (const f of d.films || []) {
      const seances = (f?.s || []).filter(s => /^\d{1,2}:\d{2}$/.test(s?.h || ""));
      if (!seances.length) continue;
      const id = String(f.id ?? f.t);
      if (!films.has(id)) films.set(id, { id, t: f.t || "", ...(f.to ? { to: f.to } : {}), ...(f.d ? { d: f.d } : {}),
        ...(f.a ? { a: f.a } : {}), ...(f.so?.length ? { so: f.so } : {}), ...(f.rs ? { rs: true } : {}),
        ...(f.p ? { p: f.p } : {}), j: new Map() });
      const parJour = films.get(id).j;
      if (!parJour.has(d.jour)) parJour.set(d.jour, new Map());
      const salle = parJour.get(d.jour);
      const code = (s) => s.h.padStart(5, "0").replace(":", "") + (s.v === "VF" ? "v" : "") + (s.n ? "n" : "") + (s.ap ? "p" : "");
      salle.set(d.cinema, [...(salle.get(d.cinema) || []), ...seances.map(code)]);
    }
  }
  return {
    v: VERSION_INDEX,
    films: [...films.values()].sort((a, b) => a.id.localeCompare(b.id)).map(f => ({
      ...f,
      j: Object.fromEntries([...f.j].sort(([a], [b]) => a.localeCompare(b)).map(([jour, salles]) =>
        [jour, [...salles].sort(([a], [b]) => a.localeCompare(b)).map(([c, l]) => `${c}:${l.join(",")}`).join(" ")])),
    })),
  };
}

// Index trop gros (cela ne devrait jamais arriver) : les affiches et les titres originaux partent d'abord, puis les jours les plus lointains.
export function tenirIndexDansLaLimite(index, taille = TAILLE_MAX_INDEX) {
  const poids = (x) => JSON.stringify(x).length;
  if (poids(index) <= taille) return { index, allege: false };
  let res = { ...index, films: index.films.map(({ to, p, ...f }) => f) };
  const jours = [...new Set(res.films.flatMap(f => Object.keys(f.j)))].sort();
  while (poids(res) > taille && jours.length > 1) {
    const dernier = jours.pop();
    res = { ...res, films: res.films.map(f => { const { [dernier]: _, ...j } = f.j; return { ...f, j }; }).filter(f => Object.keys(f.j).length) };
  }
  return { index: res, allege: true };
}

// Index lisible par ce site ? (un index d'une version précédente est ignoré : la barre garde alors tous les jours)
export const indexValide = (index) => index?.v === VERSION_INDEX && Array.isArray(index.films);

// Index → Map jour → séances à plat de ce jour, de la même forme que seancesAPlat (web/logique/programme.js) pour ce qui sert
// aux filtres : { film, titre, titreOriginal, duree, cinema, jour, heure, n, v, ap }.
export function seancesParJour(index) {
  const res = new Map();
  if (!indexValide(index)) return res;
  for (const f of index.films) {
    for (const [jour, texte] of Object.entries(f.j || {})) {
      if (!res.has(jour)) res.set(jour, []);
      const l = res.get(jour);
      for (const bloc of String(texte).split(" ")) {
        const [cinema, horaires = ""] = bloc.split(":");
        for (const h of horaires.split(",")) {
          const m = h.match(/^(\d{2})(\d{2})([vnp]*)$/);
          if (!m) continue;
          l.push({ film: f.id, titre: f.t, titreOriginal: f.to || null, duree: f.d || null, cinema, jour,
            heure: `${m[1]}:${m[2]}`, n: m[3].includes("n") ? 1 : 0, v: m[3].includes("v") ? "VF" : null, ap: m[3].includes("p") });
        }
      }
    }
  }
  return res;
}

// Jours (dans l'ordre donné) qui gardent au moins une séance : garde(seances, jour) rend les séances qui passent les filtres.
export function joursAvecSeances(parJour, jours, garde) {
  return new Set(jours.filter(j => { const l = parJour.get(j); return l?.length && garde(l, j).length > 0; }));
}

// Jour à afficher : celui que l'utilisateur a choisi s'il reste, sinon le premier qui reste après lui, sinon le dernier.
// impose : le jour vient d'un lien qui le nomme (« Compléter la journée » du Calendrier) : il est gardé même sans séance
// avec ces filtres, pour ne jamais composer la journée d'un autre jour.
export function jourAffiche(voulu, restants, { impose = false } = {}) {
  const l = [...restants].sort();
  if (impose || !l.length || l.includes(voulu)) return voulu;
  return l.find(j => j > voulu) || l[l.length - 1];
}
