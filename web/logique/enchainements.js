// Plages horaires des séances, conflits et enchaînements. Règle reprise de Séquence-Plan (web/donnees/seances.js),
// détachée de la base de Julien : les séances, les trajets et les réglages sont passés en paramètre.
//
// Une séance est un objet { film, titre, duree, cinema, jour, heure, v, r } :
//   film : identifiant du film ; duree : durée du film en minutes (null si inconnue) ; cinema : identifiant du cinéma ;
//   jour : « AAAA-MM-JJ » ; heure : « 20:30 » (heure affichée, pubs comprises) ; v : « VO », « VF » ou null ; r : code de réservation.
//
// Règle reprise telle quelle :
//   - une séance occupe de son heure jusqu'à la fin du film, avec 15 min de pubs et bandes-annonces avant le film ;
//   - on peut arriver pendant les pubs, jusqu'à 10 min après l'heure de la séance ;
//   - deux séances s'enchaînent si l'attente (heure de la seconde − fin de la première − trajet) va de −10 min à
//     l'attente maximale choisie (45 min par défaut, réglable de 20 à 90 min) ;
//   - vers un cinéma dont le trajet est inconnu, pas d'enchaînement proposé.
// Module pur : testé dans tests/enchainements.test.js.
import { enMinutes, versHeure } from "./jours.js";
import { horsDisponibilite } from "./disponibilites.js";
import { empechementDeSeance } from "./empechements.js";

export const REGLAGES_DEFAUT = {
  avantFilm: 15,        // minutes entre l'heure de la séance et le début du film
  retardTolere: 10,     // arrivée possible jusqu'à 10 min après l'heure (il reste 5 min de pubs)
  attenteMax: 45,       // attente maximale entre deux séances
  dureeInconnue: 120,   // durée retenue quand on ne connaît pas celle du film
  trajetInconnu: 30,    // trajet compté pour vérifier deux séances choisies dans des cinémas hors du tableau
};
export const ATTENTE_MIN = 20, ATTENTE_MAX = 90;
// Réglages de l'utilisateur complétés par les valeurs par défaut ; l'attente maximale est bornée de 20 à 90 min.
export function completerReglages(r = {}) {
  const x = { ...REGLAGES_DEFAUT, ...Object.fromEntries(Object.entries(r).filter(([, v]) => Number.isFinite(v))) };
  x.attenteMax = Math.max(ATTENTE_MIN, Math.min(ATTENTE_MAX, x.attenteMax));
  return x;
}

// { debut, fin, dureeConnue } en minutes depuis minuit
export function plageSeance(s, reglages = REGLAGES_DEFAUT) {
  const debut = enMinutes(s.heure);
  return { debut, fin: debut + reglages.avantFilm + (s.duree || reglages.dureeInconnue), dureeConnue: !!s.duree };
}
// heure de fin d'une séance, pubs comprises : « 22:10 », ou null si la durée du film est inconnue
export const finSeance = (s, reglages = REGLAGES_DEFAUT) => { const p = plageSeance(s, reglages); return p.dureeConnue ? versHeure(p.fin) : null; };

// Cette séance tient-elle avec les séances déjà choisies ce jour-là ? { etat: "libre" | "serre" | "conflit", avec, ecart, trajet }
//   conflit : les films se chevauchent, même en arrivant pendant les pubs ;
//   serre : on arrive pendant les pubs, ou le trajet ne laisse pas le temps d'arriver à l'heure ;
//   ecart : minutes d'avance à l'arrivée, trajet déduit (négatif : en retard sur l'heure de la séance).
export function verifierSeance(s, choisies, { trajets, reglages = REGLAGES_DEFAUT } = {}) {
  const plage = plageSeance(s, reglages);
  let pire = { etat: "libre", avec: null };
  for (const o of choisies || []) {
    if (o.jour !== s.jour || (o.film === s.film && o.heure === s.heure && o.cinema === s.cinema)) continue;
    const po = plageSeance(o, reglages);
    const [avant, apres, cAvant, cApres] = plage.debut <= po.debut ? [plage, po, s.cinema, o.cinema] : [po, plage, o.cinema, s.cinema];
    if (apres.debut + reglages.retardTolere < avant.fin) return { etat: "conflit", avec: o };
    const trajet = trajets?.tempsTrajet(cAvant, cApres) ?? (cAvant === cApres ? 0 : reglages.trajetInconnu);
    const ecart = apres.debut - avant.fin - trajet;
    if (ecart < 0 && pire.etat === "libre") pire = { etat: "serre", avec: o, ecart, trajet };
  }
  return pire;
}

// Séances qui peuvent venir juste après (sens « apres ») ou juste avant (sens « avant ») une séance épinglée, le même jour.
// options : { trajets, reglages, dispos, empechements, choisies, exclure (Set de films à écarter : déjà vus, pas intéressé) }.
// Renvoie [{ ...seance, trajet, attente }] : le même cinéma d'abord, puis du plus proche au plus lointain, chaque cinéma par horaire.
// attente : minutes entre l'arrivée et l'heure de la séance suivante (négative : on arrive pendant les pubs).
export function enchainementsPossibles(epinglee, seances, { sens = "apres", trajets, reglages = REGLAGES_DEFAUT, dispos = null,
  empechements = [], choisies = [], exclure = new Set() } = {}) {
  const pEp = plageSeance(epinglee, reglages);
  const dejaChoisis = new Set(choisies.map(c => c.film));
  const out = [];
  for (const x of seances) {
    if (x.jour !== epinglee.jour || x.film === epinglee.film || exclure.has(x.film) || dejaChoisis.has(x.film)) continue;
    const p = plageSeance(x, reglages);
    const trajet = sens === "apres" ? trajets?.tempsTrajet(epinglee.cinema, x.cinema) : trajets?.tempsTrajet(x.cinema, epinglee.cinema);
    if (trajet == null) continue;
    const attente = sens === "apres" ? p.debut - pEp.fin - trajet : pEp.debut - p.fin - trajet;
    if (attente < -reglages.retardTolere || attente > reglages.attenteMax) continue;
    if (horsDisponibilite(dispos, x.jour, p)) continue;                                  // hors des disponibilités
    if (empechementDeSeance(empechements, x.jour, p)) continue;                          // pendant une indisponibilité
    if (verifierSeance(x, choisies, { trajets, reglages }).etat === "conflit") continue;  // chevauche une autre séance choisie
    out.push({ ...x, trajet, attente });
  }
  return out.sort((a, b) => a.trajet - b.trajet || a.cinema.localeCompare(b.cinema) || a.heure.localeCompare(b.heure)
    || String(a.titre || "").localeCompare(String(b.titre || "")));
}

// Séances compatibles avec l'emploi du temps : dans les disponibilités et hors des indisponibilités.
export const seancesCompatibles = (seances, { dispos = null, empechements = [], reglages = REGLAGES_DEFAUT } = {}) =>
  seances.filter(x => { const p = plageSeance(x, reglages); return !horsDisponibilite(dispos, x.jour, p) && !empechementDeSeance(empechements, x.jour, p); });
