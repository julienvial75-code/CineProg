// Jours de la semaine, dates et jours fériés. Repris de Séquence-Plan (web/semaine.js et web/calendrier.js).
// Module pur : aucune lecture de base, utilisable dans le navigateur, le relevé et les tests.
export const JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];

const deux = (n) => String(n).padStart(2, "0");
// Date → « AAAA-MM-JJ » à l'heure locale
export const isoJour = (d) => `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;
// « AAAA-MM-JJ » → « mercredi »
export const jourSemaine = (iso) => JOURS[(new Date(iso + "T12:00:00").getDay() + 6) % 7];
export const plusJours = (iso, n) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return isoJour(d); };

// « 20:30 » → 1230 minutes depuis minuit ; 1230 → « 20:30 » (au-delà de minuit, l'heure repart à 00)
export const enMinutes = (hhmm) => { const [h, m] = String(hhmm || "").split(":").map(Number); return h * 60 + m; };
export const versHeure = (min) => `${deux(Math.floor(min / 60) % 24)}:${deux(min % 60)}`;

// Jours fériés français d'une année (Set de « AAAA-MM-JJ »)
const feriesParAnnee = new Map();
export function joursFeries(annee) {
  if (feriesParAnnee.has(annee)) return feriesParAnnee.get(annee);
  // date de Pâques (algorithme de Meeus/Jones/Butcher)
  const a = annee % 19, b = Math.floor(annee / 100), c = annee % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mois = Math.floor((h + l - 7 * m + 114) / 31), jour = ((h + l - 7 * m + 114) % 31) + 1;
  const paques = new Date(annee, mois - 1, jour, 12);
  const decale = (n) => { const x = new Date(paques); x.setDate(x.getDate() + n); return isoJour(x); };
  const fixes = ["01-01", "05-01", "05-08", "07-14", "08-15", "11-01", "11-11", "12-25"].map(md => `${annee}-${md}`);
  const res = new Set([...fixes, decale(1), decale(39), decale(50)]);   // lundi de Pâques, Ascension, lundi de Pentecôte
  feriesParAnnee.set(annee, res);
  return res;
}
export const estFerie = (iso) => joursFeries(Number(iso.slice(0, 4))).has(iso);
