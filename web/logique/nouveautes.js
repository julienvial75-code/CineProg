// « Quoi de neuf » : à la première visite qui suit le relevé complet du mardi, une fenêtre liste les nouveaux films de la
// semaine dans les salles suivies (demande de Julien, 15 décembre 2026 : seulement pour informer, la programmation se fait
// ensuite dans le site).
// Module pur, partagé par le relevé (releve/index.js) et le site (web/app.js), testé dans tests/nouveautes.test.js.
//
// Un film est nouveau dans une salle s'il y passe pendant la semaine de cinéma relevée (mercredi → mardi) et n'y passait pas
// pendant la semaine relevée avant elle. Les séances des jours passés étant effacées, le relevé garde lui-même le programme
// de chaque semaine, salle par salle (document privé systeme/nouveautes) :
//   systeme/nouveautes   { semaine, programme: { idCinema: "idFilm idFilm …" }, reference: { semaine, programme } | null }
// et publie pour le site, après chaque passage complet, seulement les nouveautés :
//   etat/nouveautes      { semaine, reference, films: [{ id, t, p?, c: { idCinema: "AAAA-MM-JJ" (premier jour) } }] }
// Coût : 1 lecture et 2 écritures par passage complet ; côté site, 1 lecture par appareil et par semaine (seulement quand
// le relevé complet est plus récent que la dernière fenêtre vue).
// Une salle absente du programme de référence (salle ajoutée, ou sans séance la semaine d'avant) n'a pas de nouveautés :
// tous ses films le seraient, ce qui n'apprend rien.

export const JOURS_SEMAINE = 7;
const plusJours = (iso, n) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
// jours d'une semaine de cinéma désignée par son mercredi
export const joursDeLaSemaine = (mercredi) => Array.from({ length: JOURS_SEMAINE }, (_, k) => plusJours(mercredi, k));

const aDesSeances = (f) => (f?.s || []).some(s => /^\d{1,2}:\d{2}$/.test(s?.h || ""));

// Documents de séances ({ cinema, jour, films }) → programme compact de la semaine : { idCinema: "idFilm idFilm …" } (ids triés)
export function programmeDeLaSemaine(docs = [], jours = []) {
  const garder = new Set(jours), prog = new Map();
  for (const d of docs) {
    if (!d?.cinema || !garder.has(d.jour)) continue;
    for (const f of d.films || []) {
      if (!aDesSeances(f)) continue;
      if (!prog.has(d.cinema)) prog.set(d.cinema, new Set());
      prog.get(d.cinema).add(String(f.id ?? f.t));
    }
  }
  return Object.fromEntries([...prog].sort(([a], [b]) => a.localeCompare(b)).map(([c, ids]) => [c, [...ids].sort().join(" ")]));
}

// Programme de référence pour la semaine relevée, d'après le document gardé (systeme/nouveautes) :
//   semaine plus ancienne → son programme ; même semaine (passage complet relancé) → la référence qu'elle avait déjà ;
//   rien de gardé → null (pas de nouveautés cette fois, le programme gardé servira la semaine suivante).
export function referencePour(garde, semaine) {
  if (!garde?.semaine || !garde.programme) return null;
  if (garde.semaine === semaine) return garde.reference?.programme ? garde.reference : null;
  if (garde.semaine < semaine) return { semaine: garde.semaine, programme: garde.programme };
  return null;
}

// Nouveautés de la semaine : [{ id, t, p?, c: { idCinema: premierJour } }], par titre.
export function calculerNouveautes(docs = [], jours = [], reference = {}) {
  const garder = new Set(jours), avant = new Map(Object.entries(reference || {}).map(([c, ids]) => [c, new Set(String(ids).split(" ").filter(Boolean))]));
  const films = new Map();
  for (const d of [...docs].sort((a, b) => String(a.jour).localeCompare(String(b.jour)))) {
    if (!d?.cinema || !garder.has(d.jour) || !avant.has(d.cinema)) continue;
    for (const f of d.films || []) {
      const id = String(f.id ?? f.t);
      if (!aDesSeances(f) || avant.get(d.cinema).has(id)) continue;
      if (!films.has(id)) films.set(id, { id, t: f.t || "", ...(f.p ? { p: f.p } : {}), c: {} });
      const c = films.get(id).c;
      if (!c[d.cinema]) c[d.cinema] = d.jour;
    }
  }
  return [...films.values()].sort((a, b) => a.t.localeCompare(b.t, "fr") || a.id.localeCompare(b.id));
}

// Fenêtre à montrer ? Le relevé complet est fini, ses nouveautés sont publiées, et cette semaine n'a pas déjà été vue ici.
export const aMontrer = (releve, vue) => !!(releve?.complet?.termine && releve.complet.semaine && releve.complet.semaine !== vue);

// Nouveautés de mes salles, groupées par cinéma : [{ cinema, films: [{ id, t, p?, jour }] }], dans l'ordre des salles données
// (le site les trie par nom). Les salles sans nouveauté sont omises.
export function nouveautesDeMesSalles(doc, salles = []) {
  if (!doc || !Array.isArray(doc.films)) return [];
  return salles.map(cinema => ({
    cinema,
    films: doc.films.filter(f => f?.c?.[cinema]).map(({ id, t, p, c }) => ({ id, t, ...(p ? { p } : {}), jour: c[cinema] }))
      .sort((a, b) => a.t.localeCompare(b.t, "fr")),
  })).filter(x => x.films.length);
}
