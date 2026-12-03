// Indisponibilités exceptionnelles ou régulières (« Match du PSG »). Repris tel quel de Séquence-Plan (web/empechements.js).
// Un empêchement = un créneau où l'on ne peut pas aller au cinéma, gardé dans les réglages du navigateur :
//   { id, nom, debut: "21:00", fin: "23:00", date: "AAAA-MM-JJ" }            une seule fois ;
//   { id, nom, debut, fin, jour: "mardi" }                                 chaque semaine ce jour-là.
// Une fin avant le début veut dire après minuit (22:00 à 01:00).
// Une séance qui chevauche un empêchement (de l'heure de la séance à la fin du film, pubs comprises) est signalée,
// et n'est pas proposée d'office dans les enchaînements.
// Module pur (aucune lecture de base) : testé dans tests/empechements.test.js.
import { JOURS, jourSemaine, plusJours, enMinutes } from "./jours.js";

export const PLACE_SEANCE_MIN = 135;           // place à garder pour une séance : 15 min de pubs + un film de 2 h
const JOURNEE = 24 * 60;

const sAppliqueLe = (e, iso) => e.date ? e.date === iso : !!e.jour && e.jour === jourSemaine(iso);
// plage d'un empêchement en minutes depuis minuit du jour où il commence (fin > 24 h s'il déborde après minuit)
export function plageEmpechement(e) {
  const debut = enMinutes(e.debut);
  let fin = enMinutes(e.fin);
  if (fin <= debut) fin += JOURNEE;
  return { debut, fin };
}
// Empêchements qui touchent un jour, en minutes depuis minuit de ce jour : ceux du jour, et la fin de nuit d'un empêchement
// de la veille qui déborde après minuit (fêtes jusqu'à 2 h). [{ e, debut, fin }]
export function empechementsDu(liste, iso) {
  const out = [];
  for (const e of liste || []) {
    if (!e?.debut || !e?.fin) continue;
    const p = plageEmpechement(e);
    if (sAppliqueLe(e, iso)) out.push({ e, ...p });
    if (p.fin > JOURNEE && sAppliqueLe(e, plusJours(iso, -1))) out.push({ e, debut: 0, fin: p.fin - JOURNEE });
  }
  return out.sort((a, b) => a.debut - b.debut);
}
// L'empêchement qu'une séance chevauche ce jour-là, ou null. plage = { debut, fin } en minutes depuis minuit
// (de l'heure de la séance à la fin du film). Une séance après minuit (00:15) compte comme une fin de soirée.
export function empechementDeSeance(liste, iso, plage) {
  let { debut, fin } = plage;
  const du = empechementsDu(liste, iso);
  for (const x of du) if (debut < x.fin && x.debut < fin) return x.e;
  // séance de 00:15 rangée sur ce jour : c'est la fin de soirée, comparée aux empêchements du soir qui débordent après minuit
  if (debut < 5 * 60) { debut += JOURNEE; fin += JOURNEE;
    for (const x of du) if (debut < x.fin && x.debut < fin) return x.e; }
  return null;
}
// « Match du PSG (21:00–23:00) »
export const texteEmpechement = (e) => `${e.nom || "Indisponible"} (${e.debut}–${e.fin})`;
export const quandEmpechement = (e) => e.date
  ? new Date(e.date + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })
  : `chaque ${e.jour}`;

// Reste-t-il, ce jour-là, la place d'une séance dans tes disponibilités une fois les empêchements retirés ?
// dispo = { debut, fin } de tes disponibilités pour ce jour (Réglages), ou rien : libre toute la journée (10 h à minuit).
export function placePourSeance(liste, iso, dispo = null, besoin = PLACE_SEANCE_MIN) {
  const du = empechementsDu(liste, iso);
  if (!du.length) return true;
  let debut = 10 * 60, fin = JOURNEE;
  if (dispo?.debut && dispo?.fin) { debut = enMinutes(dispo.debut); fin = enMinutes(dispo.fin); if (fin <= debut) fin += JOURNEE; }
  let curseur = debut;
  for (const x of du) {
    if (Math.min(x.debut, fin) - curseur >= besoin) return true;      // un trou assez long avant cet empêchement
    curseur = Math.max(curseur, x.fin);
    if (curseur >= fin) return false;
  }
  return fin - curseur >= besoin;
}

// Contrôle du formulaire de Réglages : texte de l'erreur, ou null.
export function erreurEmpechement({ nom, date, jour, debut, fin } = {}, aujourdhui = null) {
  if (!String(nom || "").trim()) return "Donne un nom (par exemple « Match du PSG »).";
  if (!jour && !/^\d{4}-\d{2}-\d{2}$/.test(String(date || ""))) return "Indique la date.";
  if (jour && !JOURS.includes(jour)) return "Choisis le jour de la semaine.";
  if (!/^\d{2}:\d{2}$/.test(String(debut || "")) || !/^\d{2}:\d{2}$/.test(String(fin || ""))) return "Indique l'heure de début et l'heure de fin.";
  if (debut === fin) return "Le début et la fin sont identiques.";
  if (!jour && aujourdhui && date < aujourdhui) return "Cette date est déjà passée.";
  return null;
}
// Empêchements encore utiles (récurrents, ou datés d'aujourd'hui ou plus tard), du plus proche au plus lointain.
export const empechementsAVenir = (liste, aujourdhui) => (liste || [])
  .filter(e => e.jour || (e.date && e.date >= aujourdhui))
  .sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999") || JOURS.indexOf(a.jour) - JOURS.indexOf(b.jour) || a.debut.localeCompare(b.debut));

// Liste lue depuis le stockage du navigateur : les empêchements bien formés, passés retirés (texte illisible → []).
export function lireEmpechements(texte, aujourdhui = null) {
  try {
    const l = JSON.parse(texte || "[]");
    if (!Array.isArray(l)) return [];
    const propres = l.filter(e => e && typeof e === "object" && typeof e.id === "string" && !erreurEmpechement(e))
      .map(({ id, nom, debut, fin, date, jour }) => ({ id, nom: String(nom).slice(0, 40), debut, fin, ...(jour ? { jour } : { date }) }));
    return aujourdhui ? empechementsAVenir(propres, aujourdhui) : propres;
  } catch { return []; }
}
