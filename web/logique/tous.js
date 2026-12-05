// Case « Tous les cinémas » de la page Séances : les séances de toutes les salles relevées, pas seulement celles choisies.
// Module pur, partagé par le relevé (releve/index.js, qui écrit les documents) et le site (web/donnees.js, qui les lit),
// testé dans tests/tous.test.js.
//
// Lire les ~110 documents seances/{id}_{jour} d'un jour coûterait ~110 lectures par visite et par jour affiché (quota gratuit
// de Firebase : 50 000 lectures par jour pour tout le site, épuisé le 3 décembre 2026). Le relevé écrit donc, après chaque
// passage, un document par jour qui réunit toutes les salles : jours/{AAAA-MM-JJ}. Le site le lit en UNE lecture.
//
//   jours/{AAAA-MM-JJ}   { jour, majLe, films: [{ id, t, to?, a?, d?, p?, g?, so?, rs? }], salles: [{ c, f: [{ i, s }] }] }
//     films : la fiche de chaque film, une seule fois (un film joue dans 20 salles : ses titre, affiche, genres… ne sont pas
//             répétés) ; salles : pour chaque cinéma, ses films (i = rang dans films) et leurs séances (même forme que seances/…).
// Taille mesurée le 5 déc. 2026 sur le samedi 6 (87 salles, 217 films, 2 294 séances) : environ 225 Ko, pour 1 Mo permis.

export const TAILLE_MAX = 900000;     // marge sous la limite de 1 Mo d'un document Firestore

// Documents de séances d'un jour ({ cinema, jour, films }) → document agrégé (sans jour ni majLe).
export function agregerJour(docs = []) {
  const films = [], rang = new Map(), salles = [];
  for (const d of [...docs].filter(d => d?.cinema && d.films?.length).sort((a, b) => a.cinema.localeCompare(b.cinema))) {
    const f = [];
    for (const film of d.films) {
      const { s, ...fiche } = film;
      const cle = String(fiche.id ?? fiche.t);
      if (!rang.has(cle)) { rang.set(cle, films.length); films.push(fiche); }
      f.push({ i: rang.get(cle), s: s || [] });
    }
    salles.push({ c: d.cinema, f });
  }
  return { films, salles };
}

// Document agrégé → documents de séances d'un jour, tels que web/donnees.js les rend pour les salles choisies.
export function deplierJour(agrege, jour) {
  const films = agrege?.films || [];
  return (agrege?.salles || []).map(x => ({
    cinema: x.c, jour,
    films: (x.f || []).filter(y => films[y.i]).map(y => ({ ...films[y.i], s: y.s || [] })),
  }));
}

// Le document dépasserait la limite (un jour de festival ?) : les liens de réservation, la plus grosse part, sont retirés.
// Renvoie { agrege, allege } ; taille mesurée sur le JSON (proche de la taille Firestore).
export function tenirDansLaLimite(agrege, taille = TAILLE_MAX) {
  if (JSON.stringify(agrege).length <= taille) return { agrege, allege: false };
  const sansLiens = { ...agrege, salles: agrege.salles.map(x => ({ ...x, f: x.f.map(y => ({ ...y, s: y.s.map(({ r, ...s }) => s) })) })) };
  return { agrege: sansLiens, allege: true };
}

// Documents de séances de plusieurs jours → Map jour → document agrégé, pour chaque jour de la liste (vide s'il n'a rien :
// le site sait alors qu'il n'y a aucune séance, sans relire).
export function agregerParJour(docs, jours) {
  const parJour = new Map(jours.map(j => [j, []]));
  for (const d of docs) if (parJour.has(d?.jour)) parJour.get(d.jour).push(d);
  return new Map([...parJour].map(([j, l]) => [j, agregerJour(l)]));
}
