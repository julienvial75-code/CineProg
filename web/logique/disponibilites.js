// Disponibilités habituelles : une plage par jour de la semaine, par exemple { lundi: { debut: "19:00", fin: "23:00" } }.
// Repris de Séquence-Plan (horsDisponibilite dans web/donnees/seances.js), détaché de la base de Julien : les disponibilités
// sont passées en paramètre au lieu d'être lues dans ses réglages.
// Règles reprises : un jour absent de la grille (ou sans début ni fin) est libre toute la journée ; un jour férié aussi ;
// une plage qui finit avant son début va au-delà de minuit ; une séance de 00 h 15 compte comme une fin de soirée.
// Module pur : testé dans tests/disponibilites.test.js.
import { JOURS, jourSemaine, estFerie, enMinutes } from "./jours.js";

const JOURNEE = 24 * 60;

// Plage libre d'un jour en minutes depuis minuit ({ debut, fin }, fin > 24 h si elle passe minuit), ou null : libre toute la journée.
export function plageLibre(dispos, iso) {
  if (!dispos || estFerie(iso)) return null;
  const t = dispos[jourSemaine(iso)];
  if (!t?.debut || !t?.fin) return null;
  const debut = enMinutes(t.debut);
  let fin = enMinutes(t.fin);
  if (fin <= debut) fin += JOURNEE;
  return { debut, fin };
}

// La séance (plage { debut, fin } en minutes, de son heure à la fin du film) sort-elle des disponibilités ce jour-là ?
export function horsDisponibilite(dispos, iso, plage) {
  const libre = plageLibre(dispos, iso);
  if (!libre) return false;
  let { debut, fin } = plage;
  if (debut < 5 * 60 && libre.fin > JOURNEE) { debut += JOURNEE; fin += JOURNEE; }   // séance après minuit : fin de soirée
  return debut < libre.debut || fin > libre.fin;
}

// Contrôle d'une grille saisie : texte de l'erreur, ou null.
export function erreurDisponibilites(dispos) {
  for (const [jour, t] of Object.entries(dispos || {})) {
    if (!JOURS.includes(jour)) return `Jour inconnu : ${jour}.`;
    if (!t) continue;
    const ok = (h) => /^\d{2}:\d{2}$/.test(String(h || ""));
    if (!ok(t.debut) || !ok(t.fin)) return `Indique l'heure de début et de fin du ${jour}.`;
    if (t.debut === t.fin) return `Le début et la fin du ${jour} sont identiques.`;
  }
  return null;
}

// Grille lue depuis le stockage du navigateur : seuls les jours connus avec deux heures valides et différentes sont gardés
// (texte illisible → {}).
export function lireDispos(texte) {
  try {
    const g = JSON.parse(texte || "{}");
    if (!g || typeof g !== "object" || Array.isArray(g)) return {};
    const ok = (h) => /^\d{2}:\d{2}$/.test(String(h || ""));
    return Object.fromEntries(JOURS.filter(j => ok(g[j]?.debut) && ok(g[j]?.fin) && g[j].debut !== g[j].fin)
      .map(j => [j, { debut: g[j].debut, fin: g[j].fin }]));
  } catch { return {}; }
}
