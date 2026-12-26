// Films déjà vus (clé « cineprog.vus ») et films qui ne m'intéressent pas (clé « cineprog.ecartes »), même format et mêmes
// fonctions. Masqués des séances, des idées de programmes et des suggestions d'enchaînement.
// Gardés dans le navigateur et copiés dans le compte Google facultatif (logique/synchro.js).
// Format : [{ film: "identifiant AlloCiné (ou titre)", titre, le }], le plus récent d'abord ; le : jour du marquage (AAAA-MM-JJ).
// Un « Déjà vu » ou un « Pas pour moi » ne vaut que tant que le film est au programme (règle de Julien, 8 déc. 2026) : dès
// qu'il n'a plus aucune séance nulle part (absent de l'index etat/films), il est effacé de la liste. S'il ressort un jour,
// il revient tout seul dans les propositions. Les listes restent ainsi courtes.
// Module pur : tests/vus.test.js.
export const MAX_VUS = 500;
// Un film marqué depuis moins de GRACE jours n'est jamais effacé : protège d'un index en retard (relevé manqué).
export const GRACE = 7;
const estJour = (x) => typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x);
const ecart = (a, b) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 86400000);

// Lit la liste rangée dans le navigateur : sans doublon, identifiants en texte (texte illisible → []).
// Une entrée sans date (listes d'avant le 8 déc. 2026) est datée du jour donné.
export function lireVus(texte, aujourdhui = null) {
  let l;
  try { l = JSON.parse(texte || "[]"); } catch { return []; }
  if (!Array.isArray(l)) return [];
  const deja = new Set(), res = [];
  for (const x of l) {
    const film = x && (typeof x.film === "string" || typeof x.film === "number") && String(x.film).trim() ? String(x.film) : null;
    if (!film || deja.has(film)) continue;
    deja.add(film);
    const le = estJour(x.le) ? x.le : aujourdhui;
    res.push({ film, titre: String(x.titre ?? "").slice(0, 200), ...(le ? { le } : {}) });
    if (res.length >= MAX_VUS) break;
  }
  return res;
}

export const idsVus = (vus) => new Set(vus.map(v => v.film));
export const estVu = (vus, film) => vus.some(v => v.film === String(film));

// Ajoute un film en tête de liste (déjà présent : remonté en tête).
export const marquerVu = (vus, { film, titre = "" }, aujourdhui = null) =>
  [{ film: String(film), titre: String(titre ?? "").slice(0, 200), ...(aujourdhui ? { le: aujourdhui } : {}) },
    ...vus.filter(v => v.film !== String(film))].slice(0, MAX_VUS);

export const retirerVu = (vus, film) => vus.filter(v => v.film !== String(film));

// Les séances des films pas encore vus.
export function sansFilmsVus(seances, vus) {
  const ids = idsVus(vus);
  return ids.size ? seances.filter(s => !ids.has(String(s.film))) : seances;
}

// Efface les films qui ne sont plus au programme nulle part. auProgramme : Set des identifiants présents dans l'index.
// Renvoie la même liste (même objet) quand rien n'est effacé : rien à écrire.
// grace : MatchCut France ne connaît que le programme de la ville affichée, le film peut passer ailleurs (GRACE_VILLES).
export const GRACE_VILLES = 90;
export function oublierHorsProgramme(liste, auProgramme, aujourdhui, grace = GRACE) {
  const res = liste.filter(v => auProgramme.has(v.film) || (estJour(v.le) && ecart(v.le, aujourdhui) < grace));
  return res.length === liste.length ? liste : res;
}
