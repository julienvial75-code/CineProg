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
//   - deux séances s'enchaînent si l'attente (heure de la seconde − fin de la première − trajet) va de l'attente minimale
//     à l'attente maximale choisies. Étape 6 : les deux bornes se règlent sur la page « Enchaîner » :
//       attente minimale de 0 à 30 min (0 par défaut) ; à 0, « arriver pendant les pubs » (coché par défaut) descend la
//       borne à −10 min, comme dans Séquence-Plan ; attente maximale de 20 à 90 min (45 par défaut) ;
//   - vers un cinéma dont le trajet est inconnu, pas d'enchaînement proposé.
// Module pur : testé dans tests/enchainements.test.js.
import { enMinutes, versHeure } from "./jours.js";
import { horsDisponibilite } from "./disponibilites.js";
import { empechementDeSeance } from "./empechements.js";

export const REGLAGES_DEFAUT = {
  avantFilm: 15,        // minutes entre l'heure de la séance et le début du film
  retardTolere: 10,     // arrivée possible jusqu'à 10 min après l'heure (il reste 5 min de pubs)
  attenteMin: 0,        // attente minimale entre l'arrivée et l'heure de la séance suivante
  pendantPubs: true,    // attente minimale à 0 : on accepte d'arriver pendant les pubs (jusqu'à retardTolere après l'heure)
  attenteMax: 45,       // attente maximale entre deux séances
  dureeInconnue: 120,   // durée retenue quand on ne connaît pas celle du film
  trajetInconnu: 30,    // trajet compté pour vérifier deux séances choisies dans des cinémas hors du tableau
};
export const ATTENTE_MIN = 20, ATTENTE_MAX = 90;          // bornes de l'attente maximale
export const MARGE_MIN = 0, MARGE_MAX = 30;               // bornes de l'attente minimale
const borner = (v, a, b) => Math.max(a, Math.min(b, Math.round(v)));
// Réglages de l'utilisateur complétés par les valeurs par défaut ; attente minimale de 0 à 30 min, maximale de 20 à 90 min,
// et la minimale ne dépasse jamais la maximale.
export function completerReglages(r = {}) {
  const x = { ...REGLAGES_DEFAUT, ...Object.fromEntries(Object.entries(r || {}).filter(([k, v]) =>
    k === "pendantPubs" ? typeof v === "boolean" : Number.isFinite(v))) };
  x.attenteMax = borner(x.attenteMax, ATTENTE_MIN, ATTENTE_MAX);
  x.attenteMin = Math.min(borner(x.attenteMin, MARGE_MIN, MARGE_MAX), x.attenteMax);
  return x;
}
// Réglages lus depuis le stockage du navigateur (texte illisible → valeurs par défaut).
export function lireReglages(texte) {
  try { const r = JSON.parse(texte || "{}"); return completerReglages(r && typeof r === "object" && !Array.isArray(r) ? r : {}); }
  catch { return completerReglages({}); }
}
// Attente acceptée entre deux séances, en minutes : { min, max } (min négatif : arrivée pendant les pubs).
export const bornesAttente = (r = REGLAGES_DEFAUT) => ({
  min: r.attenteMin > 0 ? r.attenteMin : (r.pendantPubs === false ? 0 : -r.retardTolere), max: r.attenteMax,
});

// { debut, fin, dureeConnue } en minutes depuis minuit (une séance de nuit, n = 1, compte après 24 h)
export function plageSeance(s, reglages = REGLAGES_DEFAUT) {
  const debut = enMinutes(s.heure) + (s.n ? 1440 : 0);
  return { debut, fin: debut + reglages.avantFilm + (s.duree || reglages.dureeInconnue), dureeConnue: !!s.duree };
}
// heure de fin d'une séance, pubs comprises : « 22:10 », ou null si la durée du film est inconnue
export const finSeance = (s, reglages = REGLAGES_DEFAUT) => { const p = plageSeance(s, reglages); return p.dureeConnue ? versHeure(p.fin) : null; };

export const memeSeance = (a, b) => a.film === b.film && a.heure === b.heure && a.cinema === b.cinema && a.jour === b.jour;
// Cette séance tient-elle avec les séances déjà choisies ce jour-là ? { etat: "libre" | "serre" | "conflit", avec, ecart, trajet }
//   conflit : les films se chevauchent, même en arrivant pendant les pubs (cause « chevauche »), ou le trajet entre les deux
//     cinémas fait arriver après la fin des pubs tolérée (cause « trajet », seulement quand le trajet est connu) ;
//     apres : true si la séance vérifiée vient après l'autre ;
//   serre : on arrive pendant les pubs, ou le trajet ne laisse pas le temps d'arriver à l'heure ;
//   ecart : minutes d'avance à l'arrivée, trajet déduit (négatif : en retard sur l'heure de la séance).
export function verifierSeance(s, choisies, { trajets, reglages = REGLAGES_DEFAUT } = {}) {
  const plage = plageSeance(s, reglages);
  let pire = { etat: "libre", avec: null };
  for (const o of choisies || []) {
    if (o.jour !== s.jour || memeSeance(o, s)) continue;
    const po = plageSeance(o, reglages);
    const sAvant = plage.debut <= po.debut;
    const [avant, apres, cAvant, cApres] = sAvant ? [plage, po, s.cinema, o.cinema] : [po, plage, o.cinema, s.cinema];
    if (apres.debut + reglages.retardTolere < avant.fin) return { etat: "conflit", cause: "chevauche", avec: o, apres: !sAvant };
    const connu = trajets?.tempsTrajet(cAvant, cApres) ?? (cAvant === cApres ? 0 : null);
    // trajet connu : arriver plus de retardTolere minutes après l'heure de la séance suivante, c'est rater le début du film
    if (connu != null && avant.fin + connu > apres.debut + reglages.retardTolere)
      return { etat: "conflit", cause: "trajet", avec: o, apres: !sAvant, trajet: connu, ecart: apres.debut - avant.fin - connu };
    const trajet = connu ?? reglages.trajetInconnu;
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
  const bornes = bornesAttente(reglages);
  const dejaChoisis = new Set(choisies.map(c => c.film));
  const out = [];
  for (const x of seances) {
    if (x.jour !== epinglee.jour || x.film === epinglee.film || exclure.has(x.film) || dejaChoisis.has(x.film)) continue;
    const p = plageSeance(x, reglages);
    const trajet = sens === "apres" ? trajets?.tempsTrajet(epinglee.cinema, x.cinema) : trajets?.tempsTrajet(x.cinema, epinglee.cinema);
    if (trajet == null) continue;
    const attente = sens === "apres" ? p.debut - pEp.fin - trajet : pEp.debut - p.fin - trajet;
    if (attente < bornes.min || attente > bornes.max) continue;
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

// --- Idées de programmes (étape 6) : les meilleures façons d'enchaîner plusieurs films dans la journée. ---
// seances : les séances d'un jour (déjà filtrées : VO, séances commencées…). options : { trajets, reglages, dispos, empechements,
// exclure, longueurMax (4 films), longueur (nombre exact de films, facultatif), limite (8 programmes) }.
// Renvoie [{ seances: [séance…], liens: [{ trajet, attente }], debut, fin, attenteTotale, trajetTotal }] :
//   le plus de films d'abord, puis le moins de temps perdu entre les films (attente + trajet ; une arrivée pendant les
//   pubs compte comme de l'attente : ce n'est pas plus confortable), puis le moins de trajet, puis le plus tôt fini ;
//   un même groupe de films n'apparaît qu'une fois (son meilleur horaire), et un programme est omis quand il reprend une
//   séance d'un programme mieux classé, ou tous ses films sauf un (des idées variées plutôt que dix fois les mêmes films).
// Pour rester rapide, chaque séance ne garde que ses 8 suites les plus courtes (une par film), et l'exploration s'arrête
// à 40 000 programmes.
const SUITES_GARDEES = 8, EXPLORATION_MAX = 40000;
export function programmesDuJour(seances, { trajets, reglages = REGLAGES_DEFAUT, dispos = null, empechements = [], exclure = new Set(),
  longueurMax = 4, longueur = null, limite = 8 } = {}) {
  if (longueur) longueurMax = longueur;
  const bornes = bornesAttente(reglages);
  const liste = seancesCompatibles(seances, { dispos, empechements, reglages }).filter(x => !exclure.has(x.film))
    .map(x => ({ x, p: plageSeance(x, reglages) })).sort((a, b) => a.p.debut - b.p.debut);
  // suites possibles de chaque séance : [{ j, trajet, attente }]. Les séances sont triées par début : on ne regarde que celles
  // qui commencent entre fin + attente minimale et fin + attente maximale + le plus long trajet (« Tous les cinémas » : plus
  // de 2 000 séances par jour, comparées deux à deux sinon).
  const trajetMax = Number.isFinite(trajets?.tempsMax) ? trajets.tempsMax : Infinity;
  const suites = liste.map(({ x, p }) => {
    const parFilm = new Map();
    let bas = 0, haut = liste.length;
    while (bas < haut) { const m = (bas + haut) >> 1; if (liste[m].p.debut < p.fin + bornes.min) bas = m + 1; else haut = m; }
    for (let j = bas; j < liste.length; j++) {
      const y = liste[j];
      if (y.p.debut > p.fin + bornes.max + trajetMax) break;
      if (y.x.film === x.film || y.x.jour !== x.jour) continue;
      const trajet = trajets?.tempsTrajet(x.cinema, y.x.cinema) ?? (x.cinema === y.x.cinema ? 0 : null);
      if (trajet == null) continue;
      const attente = y.p.debut - p.fin - trajet;
      if (attente < bornes.min || attente > bornes.max) continue;
      const cout = Math.max(0, attente) + trajet, avant = parFilm.get(y.x.film);
      if (!avant || cout < avant.cout) parFilm.set(y.x.film, { j, trajet, attente, cout });
    }
    return [...parFilm.values()].sort((a, b) => a.cout - b.cout).slice(0, SUITES_GARDEES);
  });
  const meilleurs = new Map();      // groupe de films → meilleur programme
  let explores = 0;
  const noter = (chaine, liens) => {
    const prog = {
      seances: chaine.map(i => liste[i].x), liens: liens.map(({ trajet, attente }) => ({ trajet, attente })),
      debut: liste[chaine[0]].p.debut, fin: liste[chaine.at(-1)].p.fin,
      attenteTotale: liens.reduce((t, l) => t + Math.abs(l.attente), 0), trajetTotal: liens.reduce((t, l) => t + l.trajet, 0),
    };
    const cle = prog.seances.map(s => s.film).sort().join("|");
    const avant = meilleurs.get(cle);
    if (!avant || comparerProgrammes(prog, avant) < 0) meilleurs.set(cle, prog);
  };
  const explorer = (chaine, liens, films) => {
    if (++explores > EXPLORATION_MAX) return;
    if (chaine.length >= 2 && (!longueur || chaine.length === longueur)) noter(chaine, liens);
    if (chaine.length >= longueurMax) return;
    for (const l of suites[chaine.at(-1)]) {
      const film = liste[l.j].x.film;
      if (films.has(film)) continue;
      films.add(film);
      explorer([...chaine, l.j], [...liens, l], films);
      films.delete(film);
    }
  };
  for (let i = 0; i < liste.length && explores <= EXPLORATION_MAX; i++) explorer([i], [], new Set([liste[i].x.film]));
  const tries = [...meilleurs.values()].sort(comparerProgrammes);
  const gardes = [];
  for (const p of tries) {
    if (gardes.length >= limite) break;
    const films = p.seances.map(s => s.film);
    if (gardes.some(g => p.seances.some(s => g.seances.some(t => memeSeance(s, t)))
      || films.filter(f => g.seances.some(s => s.film === f)).length >= Math.max(films.length - 1, 2))) continue;
    gardes.push(p);
  }
  return gardes;
}
const comparerProgrammes = (a, b) => b.seances.length - a.seances.length
  || (a.attenteTotale + a.trajetTotal) - (b.attenteTotale + b.trajetTotal) || a.trajetTotal - b.trajetTotal || a.fin - b.fin;
