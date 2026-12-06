// Choisir ses salles et voir leurs séances (étape 3). Module pur : aucune lecture de base ni du navigateur,
// testé dans tests/programme.test.js. Les données viennent de web/donnees.js, l'affichage de web/app.js.
//
// Un cinéma : { id, nom, adresse, arrondissement, actif }.
// Un document de séances (un cinéma, un jour) : { cinema, jour, films: [{ id, t, to?, a?, d?, p?, g?, so?, rs?, s: [{ h, n?, v?, r?, f?, ap? }] }] }
//   h : heure « 20:30 » ; n : 1 si séance de la nuit suivante (après minuit) ; v : « VO », « VF » ou « FR » (film français) ;
//   r : code de réservation ; f : format (IMAX, 3D…) ; ap : avant-première ou séance spéciale.
//   so : dates de sortie en salles du film (AlloCiné) ; rs : 1 s'il ressort en salles. Pour sa rubrique (web/logique/rubriques.js).
import { enMinutes, plusJours, versHeure } from "./jours.js";
import { horsDisponibilite, plageLibre } from "./disponibilites.js";
import { empechementDeSeance } from "./empechements.js";
import { REGLAGES_DEFAUT } from "./enchainements.js";
import { filmsDoubles, passeFiltreVO } from "./versions.js";

// texte sans accents ni majuscules, pour chercher « gaumont opera » comme « Gaumont Opéra »
export const simplifier = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

// 1 → « 1er », 11 → « 11e » ; inconnu → « Autres »
export const libelleArrondissement = (n) => !n ? "Autres" : n === 1 ? "1er" : `${n}e`;

// Cinémas qui répondent à la recherche : nom, adresse ou arrondissement (« 11 », « 11e », « 5eme »).
export function rechercherCinemas(cinemas, texte) {
  const q = simplifier(texte);
  if (!q) return cinemas;
  const mots = q.split(" ");
  return cinemas.filter(c => {
    const cible = `${simplifier(c.nom)} ${simplifier(c.adresse)}`;
    return mots.every(m => {
      const arr = m.match(/^(\d{1,2})(e|er|eme|ieme)?$/);
      if (arr && Number(arr[1]) >= 1 && Number(arr[1]) <= 20) return c.arrondissement === Number(arr[1]) || cible.split(" ").includes(m);
      return cible.includes(m);
    });
  });
}

// Cinémas nommés dans le champ de recherche de la page Séances (demande de Julien, 6 décembre 2026 : taper « Champo » mène à
// la programmation du Champo). Chaque mot utile doit commencer un mot du nom (« max lind » → Max Linder Panorama) ; les petits
// mots (« le », « les », « du »…) ne comptent pas, et il faut au moins 3 lettres en tout, pour qu'un titre en cours de frappe
// n'attire pas la moitié des salles. Renvoie les identifiants trouvés.
const MOTS_VIDES = new Set(["l", "le", "la", "les", "de", "du", "des", "d", "cinema", "cine"]);
export function cinemasCherches(cinemas, texte) {
  const mots = simplifier(texte).split(" ").filter(m => m && !MOTS_VIDES.has(m));
  if (mots.join("").length < 3) return [];
  return cinemas.filter(c => {
    const nom = simplifier(c.nom).split(" ");
    return mots.every(m => nom.some(n => n.startsWith(m)));
  }).map(c => c.id);
}

// Nom court d'un cinéma, pour les pastilles de la vue par salle : sans ce qui suit un tiret, ni « Cinéma », ni l'article
// (« Le Champo - Espace Jacques Tati » → « Champo », « Cinéma du Panthéon » → « Panthéon »).
export function nomCourt(nom) {
  let n = String(nom || "").split(/\s+[-–—]\s+/)[0].trim();
  n = n.replace(/^(le |la |les )?cin[ée]ma (du |de la |des |de l'|d')?/i, "").replace(/^(le |la |les |l')/i, "").trim();
  n = n || String(nom || "");
  return n.charAt(0).toUpperCase() + n.slice(1);
}

// Commune d'un cinéma hors de Paris, lue dans son adresse (« 12 place Jean-Jaurès 93100 Montreuil » → « Montreuil ») ;
// null pour une salle de Paris.
export function communeDe(c) {
  if (c?.arrondissement) return null;
  const m = String(c?.adresse || "").match(/\b(\d{5})\s+([^,\d][^,]*)$/);
  return m && !m[1].startsWith("75") ? m[2].trim() : null;
}
// Où est le cinéma, en bref : « 11e », « Montreuil », ou rien.
export const lieuCinema = (c) => c?.arrondissement ? libelleArrondissement(c.arrondissement) : communeDe(c) || "";

// Cinémas rangés par arrondissement (1er … 20e), puis par commune proche (Boulogne-Billancourt, Ivry-sur-Seine…), puis
// « Autres » ; par nom dans chaque groupe. Chaque groupe : { arrondissement, commune, libelle, cinemas }.
export function parArrondissement(cinemas) {
  const groupes = new Map();
  for (const c of cinemas) {
    const commune = communeDe(c);
    const k = c.arrondissement ? `a${String(c.arrondissement).padStart(2, "0")}` : commune ? `b${simplifier(commune)}` : "z";
    if (!groupes.has(k)) groupes.set(k, { arrondissement: c.arrondissement || null, commune, libelle: c.arrondissement ? libelleArrondissement(c.arrondissement) : commune || libelleArrondissement(null), cinemas: [] });
    groupes.get(k).cinemas.push(c);
  }
  return [...groupes.entries()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .map(([, g]) => ({ ...g, cinemas: g.cinemas.sort((a, b) => a.nom.localeCompare(b.nom, "fr")) }));
}

// Les jours proposés : aujourd'hui et les 7 suivants. court : « Aujourd'hui », « Demain », « sam. 5 » ; long : « samedi 5 décembre ».
const JOURS_COURTS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
const JOURS_LONGS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
export function libelleJour(iso, aujourdhui) {
  const d = new Date(iso + "T12:00:00");
  const long = `${JOURS_LONGS[d.getDay()]} ${d.getDate() === 1 ? "1er" : d.getDate()} ${MOIS[d.getMonth()]}`;
  const court = iso === aujourdhui ? "Aujourd'hui" : iso === plusJours(aujourdhui, 1) ? "Demain" : `${JOURS_COURTS[d.getDay()]} ${d.getDate()}`;
  return { iso, court, long };
}
// Jours proposés sur la page Séances : aujourd'hui et les 4 semaines suivantes (demande de Julien, 4 décembre 2026 : réserver
// à temps les reprises et avant-premières). Au-delà de la semaine publiée le mardi, seules les séances déjà annoncées
// apparaissent (relevé « lointain », releve/plan.js, même horizon).
export const HORIZON_JOURS = 28;
export const joursProposes = (aujourdhui, n = HORIZON_JOURS + 1) => Array.from({ length: n }, (_, i) => libelleJour(plusJours(aujourdhui, i), aujourdhui));

// Dernier jour du programme complet (le mardi qui clôt la semaine relevée par le passage complet) : d'après la semaine du
// dernier passage complet (son mercredi, etat/releve), sinon d'après la date (le mardi suivant le dernier mardi passé).
export function finProgrammeComplet(aujourdhui, semaineComplet = null) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(semaineComplet || "")) return plusJours(semaineComplet, 6);
  const j = new Date(aujourdhui + "T12:00:00").getDay();      // 2 : mardi
  return plusJours(aujourdhui, 7 - ((j - 2 + 7) % 7));
}

// minutes depuis minuit le jour de la séance (une séance de nuit, « n », compte après 24 h)
export const minutesSeance = (s) => enMinutes(s.heure) + (s.n ? 1440 : 0);
const parHeure = (a, b) => minutesSeance(a) - minutesSeance(b);

// Documents de séances → liste à plat, une entrée par séance :
// { film, titre, titreOriginal, annee, duree, affiche, genres, sorties, ressortie, cinema, jour, heure, n, v, r, f, ap }
export function seancesAPlat(docs) {
  const res = [];
  for (const d of docs || []) {
    for (const f of d?.films || []) {
      for (const s of f.s || []) {
        res.push({
          film: f.id || f.t, titre: f.t, titreOriginal: f.to || null, annee: f.a || null, duree: f.d || null, affiche: f.p || null, genres: f.g || [], sorties: f.so || [], ressortie: !!f.rs,
          cinema: d.cinema, jour: d.jour, heure: s.h, n: s.n ? 1 : 0, v: s.v || null, r: s.r || null, f: s.f || null, ap: !!s.ap,
        });
      }
    }
  }
  return res;
}

// Garde les séances voulues :
//   vo : seulement la version originale : écarte la VF des films aussi proposés en VO (voir versions.js) ;
//     doublesConnus : films doublés relevés dans tout Paris (etat/versions), ajoutés à ceux vus dans ces séances ;
//   texte : titre (ou titre original) qui contient ces mots ;
//   cinemas : cinémas nommés par ce même texte (cinemasCherches) : toutes leurs séances passent aussi ;
//   maintenant : minutes depuis minuit, pour le jour même : retire les séances commencées depuis plus de 10 min
//   (on peut encore arriver pendant les pubs).
export function filtrerSeances(seances, { vo = false, doublesConnus = null, texte = "", cinemas = null, maintenant = null, retardTolere = REGLAGES_DEFAUT.retardTolere } = {}) {
  const q = simplifier(texte);
  const doubles = vo ? new Set([...filmsDoubles(seances), ...(doublesConnus || [])].map(String)) : null;
  return seances.filter(s => {
    if (vo && !passeFiltreVO(s, doubles)) return false;
    if (q && !cinemas?.has(s.cinema) && !simplifier(`${s.titre} ${s.titreOriginal || ""}`).includes(q)) return false;
    if (maintenant != null && minutesSeance(s) + retardTolere < maintenant) return false;
    return true;
  });
}

const infosFilm = (s) => ({ film: s.film, titre: s.titre, titreOriginal: s.titreOriginal, annee: s.annee, duree: s.duree, affiche: s.affiche, genres: s.genres, sorties: s.sorties || [], ressortie: !!s.ressortie });

// Vue « par film » : [{ ...film, nbSeances, cinemas: [{ cinema, seances }] }], films par titre, cinémas dans l'ordre donné.
export function parFilm(seances, ordreCinemas = []) {
  const films = new Map();
  for (const s of seances) {
    if (!films.has(s.film)) films.set(s.film, { ...infosFilm(s), nbSeances: 0, parCinema: new Map() });
    const f = films.get(s.film);
    f.nbSeances++;
    if (!f.parCinema.has(s.cinema)) f.parCinema.set(s.cinema, []);
    f.parCinema.get(s.cinema).push(s);
  }
  const rang = (c) => { const i = ordreCinemas.indexOf(c); return i < 0 ? 1e6 : i; };
  return [...films.values()].sort((a, b) => a.titre.localeCompare(b.titre, "fr")).map(({ parCinema, ...f }) => ({
    ...f, cinemas: [...parCinema.entries()].sort((a, b) => rang(a[0]) - rang(b[0])).map(([cinema, l]) => ({ cinema, seances: l.sort(parHeure) })),
  }));
}

// Vue « par salle » : [{ cinema, films: [{ ...film, seances }] }] dans l'ordre donné, films par titre ; les salles sans séance restent (films vide),
// sauf avec sansVides (recherche d'un film : seuls les cinémas qui le passent sont montrés).
export function parCinema(seances, ordreCinemas = [], { sansVides = false } = {}) {
  const res = new Map(ordreCinemas.map(c => [c, new Map()]));
  for (const s of seances) {
    if (!res.has(s.cinema)) res.set(s.cinema, new Map());
    const films = res.get(s.cinema);
    if (!films.has(s.film)) films.set(s.film, { ...infosFilm(s), seances: [] });
    films.get(s.film).seances.push(s);
  }
  return [...res.entries()].filter(([, films]) => !sansVides || films.size).map(([cinema, films]) => ({
    cinema, films: [...films.values()].sort((a, b) => a.titre.localeCompare(b.titre, "fr")).map(f => ({ ...f, seances: f.seances.sort(parHeure) })),
  }));
}

// Salles choisies, lues depuis le stockage du navigateur : une liste d'identifiants « C0159 » sans doublon (texte illisible → []).
export function lireSalles(texte) {
  try {
    const l = JSON.parse(texte || "[]");
    return Array.isArray(l) ? [...new Set(l.filter(x => typeof x === "string" && /^[A-Za-z0-9]{1,12}$/.test(x)))] : [];
  } catch { return []; }
}

// Plage occupée par une séance de la liste à plat, en minutes depuis minuit du jour du programme :
// de l'heure de la séance à la fin du film (15 min de pubs, durée inconnue comptée 2 h). Une séance de nuit passe 24 h.
export function plageSeancePlat(s, reglages = REGLAGES_DEFAUT) {
  const debut = minutesSeance(s);
  return { debut, fin: debut + reglages.avantFilm + (s.duree || reglages.dureeInconnue) };
}
// Pourquoi une séance ne va pas avec ton emploi du temps, ou null si elle y va :
//   { type: "empechement", texte: "Match du PSG" } : elle chevauche une indisponibilité ;
//   { type: "dispo", texte: "libre à partir de 19:00" } : elle sort de tes disponibilités du jour.
export function raisonHorsCreneau(s, { dispos = null, empechements = [] } = {}) {
  const plage = plageSeancePlat(s);
  const em = empechementDeSeance(empechements, s.jour, plage);
  if (em) return { type: "empechement", texte: em.nom || "Indisponible" };
  if (horsDisponibilite(dispos, s.jour, plage)) {
    const l = plageLibre(dispos, s.jour);
    const debut = plage.debut < 5 * 60 && l.fin > 1440 ? plage.debut + 1440 : plage.debut;   // même règle que horsDisponibilite
    return { type: "dispo", texte: debut < l.debut ? `libre à partir de ${versHeure(l.debut)}` : `libre jusqu'à ${versHeure(l.fin)}` };
  }
  return null;
}
