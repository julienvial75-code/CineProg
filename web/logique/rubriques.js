// Rubriques de la page Séances (3 décembre 2026, demandé par Julien) : les films du jour sont rangés comme dans l'onglet
// Cinéma de Séquence-Plan (web/vues/cinema.js et job/seances.js, classerHorsListe), sans ses rubriques propres à la liste
// de films (« Dans tes salles cette semaine », « Sorties de la semaine », « Bientôt en salles ») ni celles du streaming
// (« Exclus des plateformes », « Bientôt en streaming »), qui n'ont pas de sens ici.
// Module pur : testé dans tests/rubriques.test.js.
//
// Règles reprises de Séquence-Plan, pour le jour affiché :
//   Reprises : film d'au moins 5 ans (année de production AlloCiné), même s'il ressort cette semaine ; sans année connue,
//     film qu'AlloCiné annonce en ressortie ;
//   Avant-premières et festivals : film pas encore sorti en salles à cette date (aucune date de sortie passée), ou dont
//     toutes les séances sont marquées avant-première par AlloCiné ;
//   Nouveautés de la semaine : film récent (2 ans au plus) sorti depuis le mercredi de la semaine de cinéma (mercredi → mardi) ;
//   En salles en ce moment : tous les autres films à l'affiche.
import { plusJours } from "./jours.js";

export const RUBRIQUES = [
  { id: "nouveautes", titre: "Nouveautés de la semaine", court: "Nouveautés",
    aide: "Films sortis depuis mercredi." },
  { id: "avant-premieres", titre: "Avant-premières et festivals", court: "Avant-premières",
    aide: "Séances d'avant la sortie en salles : avant-premières, festivals, projections spéciales." },
  { id: "reprises", titre: "Reprises", court: "Reprises",
    aide: "Films d'au moins 5 ans, de retour sur grand écran." },
  { id: "en-salles", titre: "En salles en ce moment", court: "En salles",
    aide: "Les autres films à l'affiche." },
];
const AGE_MIN_REPRISE = 5;
const AGE_MAX_NOUVEAUTE = 2;

// Mercredi qui ouvre la semaine de cinéma du jour donné (« AAAA-MM-JJ »)
export function debutSemaineCinema(jour) {
  const j = new Date(jour + "T12:00:00").getDay();       // 0 dimanche … 3 mercredi
  return plusJours(jour, -((j - 3 + 7) % 7));
}

// Rubrique d'un film ({ annee, sorties, ressortie, seances? }) le jour donné : identifiant d'une des RUBRIQUES.
export function rubriqueFilm(film, jour) {
  const annee = Number(jour.slice(0, 4));
  const a = Number(film?.annee) || null;
  if (a ? a <= annee - AGE_MIN_REPRISE : film?.ressortie) return "reprises";
  const sorties = (film?.sorties || []).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
  const passees = sorties.filter(d => d <= jour);
  if (sorties.length && !passees.length) return "avant-premieres";
  const seances = film?.seances || (film?.cinemas || []).flatMap(c => c.seances || []);
  if (!passees.length && seances.length && seances.every(s => s.ap)) return "avant-premieres";
  const derniere = passees[passees.length - 1];
  if (derniere && derniere >= debutSemaineCinema(jour) && (!a || a >= annee - AGE_MAX_NOUVEAUTE)) return "nouveautes";
  return "en-salles";
}

// Films (de parFilm) rangés par rubrique, dans l'ordre des RUBRIQUES ; les rubriques vides sont omises.
// → [{ ...rubrique, films }], l'ordre des films est gardé dans chaque rubrique.
export function parRubrique(films, jour) {
  const groupes = new Map(RUBRIQUES.map(r => [r.id, []]));
  for (const f of films) groupes.get(rubriqueFilm(f, jour)).push(f);
  return RUBRIQUES.map(r => ({ ...r, films: groupes.get(r.id) })).filter(r => r.films.length);
}
