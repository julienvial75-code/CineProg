// Calendrier des séances épinglées (étape 7). Bien plus simple que le moteur de Séquence-Plan, qui place lui-même des films
// dans des cases : ici, le calendrier montre seulement les séances que l'utilisateur a choisies, depuis la page « Séances »
// (bouton épingle à côté de chaque horaire) ou la page « Enchaîner » (sa journée composée et les idées de programmes).
//
// Les séances épinglées restent dans le navigateur, par jour : { "AAAA-MM-JJ": [séance épinglée…] } (clé cineprog.soirees,
// celle des journées composées de l'étape 6, reprises telles quelles). Une séance épinglée garde une copie de ce qu'il faut
// pour l'afficher sans relire la base : { cinema, film, heure, titre, duree, v, f, n, r }.
// Les jours passés depuis plus de GARDER_JOURS jours sont oubliés.
//
// Module pur : testé dans tests/calendrier.test.js.
import { plusJours, jourSemaine } from "./jours.js";
import { debutSemaineCinema } from "./rubriques.js";
import { plageSeance, verifierSeance, bornesAttente, REGLAGES_DEFAUT } from "./enchainements.js";

export const GARDER_JOURS = 7;           // assez pour revoir toute la semaine en cours
export const MAX_PAR_JOUR = 8;
const ISO = /^\d{4}-\d{2}-\d{2}$/, HEURE = /^\d{2}:\d{2}$/;

// Ce qu'on garde d'une séance du programme quand on l'épingle.
export function versEpingle(s) {
  const e = { cinema: s.cinema, film: s.film, heure: s.heure };
  if (s.titre) e.titre = String(s.titre);
  if (Number.isFinite(s.duree) && s.duree > 0) e.duree = s.duree;
  for (const k of ["v", "f", "r"]) if (typeof s[k] === "string" && s[k]) e[k] = s[k];
  if (s.n) e.n = 1;
  return e;
}
export const cleEpingle = (s) => `${s.cinema}|${s.film}|${s.heure}`;

// Les films déjà programmés un autre jour que « jour » (masqués ce jour-là, sauf « Revoir ») : Map film → premier de ces jours.
// Un film aussi programmé ce jour-là n'y figure pas : il reste visible le jour où on l'a choisi.
export function filmsProgrammesAilleurs(epingles, jour) {
  const ici = new Set((epingles[jour] || []).map(e => String(e.film))), res = new Map();
  for (const j of Object.keys(epingles).sort()) {
    if (j === jour) continue;
    for (const e of epingles[j] || []) { const f = String(e.film); if (!ici.has(f) && !res.has(f)) res.set(f, j); }
  }
  return res;
}

// Lecture depuis le stockage du navigateur : texte illisible ou entrées abîmées écartées, jours trop anciens oubliés.
export function lireEpingles(texte, aujourdhui) {
  const limite = plusJours(aujourdhui, -GARDER_JOURS), res = {};
  let o;
  try { o = JSON.parse(texte || "{}"); } catch { return res; }
  if (!o || typeof o !== "object" || Array.isArray(o)) return res;
  for (const [j, l] of Object.entries(o)) {
    if (!ISO.test(j) || j < limite || !Array.isArray(l)) continue;
    const vus = new Set(), ok = [];
    for (const x of l) {
      if (!x || typeof x.cinema !== "string" || x.film == null || !HEURE.test(x.heure)) continue;
      const e = versEpingle(x);
      if (vus.has(cleEpingle(e))) continue;
      vus.add(cleEpingle(e));
      ok.push(e);
    }
    if (ok.length) res[j] = trier(ok).slice(0, MAX_PAR_JOUR);
  }
  return res;
}
const trier = (l) => [...l].sort((a, b) => plageSeance(a).debut - plageSeance(b).debut);

export const estEpinglee = (epingles, s) => (epingles[s.jour] || []).some(x => cleEpingle(x) === cleEpingle(s));
// Épingle ou retire une séance { jour, cinema, film, heure, … } ; renvoie un nouvel objet (l'ancien n'est pas modifié).
// Au-delà de MAX_PAR_JOUR séances le même jour, rien n'est ajouté.
export function basculerEpingle(epingles, s) {
  const jour = s.jour, liste = epingles[jour] || [], res = { ...epingles };
  if (liste.some(x => cleEpingle(x) === cleEpingle(s))) {
    const reste = liste.filter(x => cleEpingle(x) !== cleEpingle(s));
    if (reste.length) res[jour] = reste; else delete res[jour];
  } else if (liste.length < MAX_PAR_JOUR) res[jour] = trier([...liste, versEpingle(s)]);
  return res;
}
// Nombre de séances épinglées d'aujourd'hui en avant.
export const nbAVenir = (epingles, aujourdhui) => Object.entries(epingles).filter(([j]) => j >= aujourdhui).reduce((t, [, l]) => t + l.length, 0);

// Séances d'un jour, chacune avec son état par rapport aux autres du même jour :
// { ...séance, jour, etat: "libre" | "serre" | "conflit", avec } :
//   conflit : deux films se chevauchent, même en arrivant pendant les pubs, ou le trajet entre eux est trop long
//   (verifierSeance, détail dans conflit) ;
//   serre : l'attente avec la séance voisine, trajet compris, sort des règles choisies (arrivée en retard, ou pendant les
//   pubs alors qu'on ne l'accepte pas). Arriver pendant les pubs quand on l'a accepté n'est pas signalé.
export function seancesDuJour(epingles, jour, { trajets, reglages = REGLAGES_DEFAUT } = {}) {
  const l = trier(epingles[jour] || []).map(x => ({ ...x, jour })), min = bornesAttente(reglages).min;
  return l.map((s, i) => {
    const v = verifierSeance(s, l, { trajets, reglages });
    if (v.etat === "conflit") return { ...s, etat: "conflit", avec: v.avec, conflit: v };
    for (const o of [l[i - 1], l[i + 1]].filter(Boolean)) {
      const [a, b] = o === l[i - 1] ? [o, s] : [s, o];
      const trajet = trajets?.tempsTrajet(a.cinema, b.cinema) ?? (a.cinema === b.cinema ? 0 : reglages.trajetInconnu);
      if (plageSeance(b, reglages).debut - plageSeance(a, reglages).fin - trajet < min) return { ...s, etat: "serre", avec: o };
    }
    return { ...s, etat: "libre", avec: null };
  });
}

// Semaines à montrer, comme les semaines de cinéma (les films sortent le mercredi) : du mercredi de la semaine en cours au mardi
// suivant, jusqu'à la semaine de la dernière séance épinglée (au moins `min`) : [{ debut, jours: [{ iso, nom, passe, aujourdhui }] }].
export function semainesCalendrier(epingles, aujourdhui, { min = 2 } = {}) {
  const mercredi = debutSemaineCinema(aujourdhui);
  const dernier = Object.keys(epingles).sort().at(-1) || aujourdhui;
  const semaines = [];
  for (let d = mercredi; semaines.length < min || d <= dernier; d = plusJours(d, 7)) {
    semaines.push({ debut: d, jours: Array.from({ length: 7 }, (_, i) => { const iso = plusJours(d, i); return { iso, nom: jourSemaine(iso), passe: iso < aujourdhui, aujourdhui: iso === aujourdhui }; }) });
    if (semaines.length > 10) break;
  }
  return semaines;
}

// --- Export vers un agenda (Google Agenda, Apple Calendrier, Outlook) : fichier iCalendar (.ics, RFC 5545). ---
// cinemas : Map id → { nom, adresse } ; lien : séance → adresse de réservation (facultatif).
// Heures à l'heure de Paris (TZID Europe/Paris, fuseau décrit dans le fichier) ; une séance sans durée connue compte 2 h.
const echapperIcs = (t) => String(t ?? "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
// lignes de 75 octets au plus, les suivantes commencent par une espace
function plier(ligne) {
  const octets = new TextEncoder().encode(ligne);
  if (octets.length <= 75) return ligne;
  const morceaux = [];
  let courant = "", taille = 0;
  for (const c of ligne) {
    const t = new TextEncoder().encode(c).length;
    if (taille + t > (morceaux.length ? 74 : 75)) { morceaux.push(courant); courant = ""; taille = 0; }
    courant += c; taille += t;
  }
  morceaux.push(courant);
  return morceaux.join("\r\n ");
}
const dateIcs = (iso, minutes) => {
  const jour = plusJours(iso, Math.floor(minutes / 1440)), m = minutes % 1440;
  return `${jour.replace(/-/g, "")}T${String(Math.floor(m / 60)).padStart(2, "0")}${String(m % 60).padStart(2, "0")}00`;
};
const FUSEAU_PARIS = [
  "BEGIN:VTIMEZONE", "TZID:Europe/Paris",
  "BEGIN:DAYLIGHT", "TZOFFSETFROM:+0100", "TZOFFSETTO:+0200", "TZNAME:CEST", "DTSTART:19700329T020000", "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU", "END:DAYLIGHT",
  "BEGIN:STANDARD", "TZOFFSETFROM:+0200", "TZOFFSETTO:+0100", "TZNAME:CET", "DTSTART:19701025T030000", "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU", "END:STANDARD",
  "END:VTIMEZONE",
];
export function fichierIcs(epingles, { cinemas = new Map(), lien = () => null, depuis = null, maintenant = new Date(), reglages = REGLAGES_DEFAUT } = {}) {
  const horodatage = maintenant.toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const lignes = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Cine Prog//Calendrier//FR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "X-WR-CALNAME:MatchCut", ...FUSEAU_PARIS];
  for (const jour of Object.keys(epingles).sort()) {
    if (depuis && jour < depuis) continue;
    for (const s of trier(epingles[jour])) {
      const p = plageSeance(s, reglages), c = cinemas.get(s.cinema), url = lien({ ...s, jour });
      const titre = `${s.titre || "Séance de cinéma"}${s.v ? ` (${s.v})` : ""}`;
      const description = [c?.nom, p.dureeConnue ? null : "Durée du film inconnue : fin estimée.", url ? `Réserver : ${url}` : null,
        "Horaire relevé par MatchCut : vérifie sur le site de la salle."].filter(Boolean).join("\n");
      lignes.push("BEGIN:VEVENT",
        `UID:${cleEpingle(s).replace(/[^A-Za-z0-9]+/g, "-")}-${jour}@cine-prog.web.app`,
        `DTSTAMP:${horodatage}`,
        `DTSTART;TZID=Europe/Paris:${dateIcs(jour, p.debut)}`,
        `DTEND;TZID=Europe/Paris:${dateIcs(jour, p.fin)}`,
        `SUMMARY:${echapperIcs(titre)}`,
        ...(c ? [`LOCATION:${echapperIcs([c.nom, c.adresse].filter(Boolean).join(", "))}`] : []),
        `DESCRIPTION:${echapperIcs(description)}`,
        ...(url ? [`URL:${url}`] : []),
        "END:VEVENT");
    }
  }
  lignes.push("END:VCALENDAR");
  return lignes.map(plier).join("\r\n") + "\r\n";
}
