// Films déjà vus (clé « cineprog.vus ») et films qui ne m'intéressent pas (clé « cineprog.ecartes »), même format et mêmes
// fonctions. Masqués des séances, des idées de programmes et des suggestions d'enchaînement.
// Gardés dans le navigateur et copiés dans le compte Google facultatif (logique/synchro.js).
// Format : [{ film: "identifiant AlloCiné (ou titre)", titre, le, aff, ressorti? }], le plus récent d'abord.
//   le       : jour où le film a été marqué (AAAA-MM-JJ) ;
//   aff      : dernier jour connu où le film passait quelque part (tiré de l'index etat/films, peut être dans le futur) ;
//   ressorti : jour où l'on a vu le film revenir à l'affiche après une longue absence (films vus seulement).
// Un « Déjà vu » ou un « Pas pour moi » ne vaut que pour la période où le film est à l'affiche (demande de Julien, 8 déc. 2026) :
// s'il ressort après au moins ABSENCE_RESSORTIE jours sans aucune séance (reprise), il est de nouveau proposé. Le film vu
// garde une trace (« Vu en mars 2025 »), le « Pas pour moi » est simplement oublié (« les goûts changent »). Un « Pas pour
// moi » d'un film qui ne passe plus nulle part depuis aussi longtemps est oublié lui aussi : la liste reste légère.
// Module pur : tests/vus.test.js.
export const MAX_VUS = 500;
export const ABSENCE_RESSORTIE = 180;      // jours sans séance nulle part : au-delà, un film qui revient est une reprise
const MAJ_AFF = 14;                        // « aff » n'avance que par pas de 2 semaines : peu d'écritures
const estJour = (x) => typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x);
const ecart = (a, b) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 86400000);

// Lit la liste rangée dans le navigateur : sans doublon, identifiants en texte (texte illisible → []).
// Une entrée sans date (listes d'avant le 8 déc. 2026) est datée du jour : elle vaut pour la période d'affiche en cours.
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
    const aff = estJour(x.aff) ? x.aff : le;
    res.push({ film, titre: String(x.titre ?? "").slice(0, 200), ...(le ? { le } : {}), ...(aff ? { aff } : {}), ...(estJour(x.ressorti) ? { ressorti: x.ressorti } : {}) });
    if (res.length >= MAX_VUS) break;
  }
  return res;
}

// Les films masqués : ceux marqués pendant leur période d'affiche en cours (un film ressorti ne l'est plus).
export const idsVus = (vus) => new Set(vus.filter(v => !v.ressorti).map(v => v.film));
export const estVu = (vus, film) => vus.some(v => v.film === String(film) && !v.ressorti);
// Le film vu lors d'une sortie précédente et revenu à l'affiche depuis : son entrée, sinon null.
export const vuAvantRessortie = (vus, film) => vus.find(v => v.film === String(film) && v.ressorti) || null;

// Ajoute un film en tête de liste (déjà présent : remonté en tête, daté du jour).
export const marquerVu = (vus, { film, titre = "" }, aujourdhui = null) =>
  [{ film: String(film), titre: String(titre ?? "").slice(0, 200), ...(aujourdhui ? { le: aujourdhui, aff: aujourdhui } : {}) },
    ...vus.filter(v => v.film !== String(film))].slice(0, MAX_VUS);

export const retirerVu = (vus, film) => vus.filter(v => v.film !== String(film));

// Les séances des films pas encore vus.
export function sansFilmsVus(seances, vus) {
  const ids = idsVus(vus);
  return ids.size ? seances.filter(s => !ids.has(String(s.film))) : seances;
}

// Index etat/films (web/logique/index-films.js) → Map film → { premier, dernier } : premier et dernier jour où il passe.
export function joursAffiche(index) {
  const res = new Map();
  for (const f of index?.films || []) {
    const jours = Object.keys(f?.j || {}).filter(estJour).sort();
    if (jours.length) res.set(String(f.id), { premier: jours[0], dernier: jours[jours.length - 1] });
  }
  return res;
}

// Met une liste à jour avec ce qui est à l'affiche (joursAffiche) : { liste, change }.
//   - film à l'affiche, absent des écrans depuis au moins ABSENCE_RESSORTIE jours avant sa première séance : c'est une
//     reprise → un film vu est marqué « ressorti » (de nouveau proposé), un « Pas pour moi » est oublié (oublierRessortis) ;
//   - film à l'affiche sans interruption : « aff » avance jusqu'à sa dernière séance connue (par pas de MAJ_AFF jours) ;
//   - film qui ne passe plus nulle part depuis ABSENCE_RESSORTIE jours : oublié si oublierAbsents (les « Pas pour moi »).
export function suivreAffiche(liste, affiche, aujourdhui, { oublierRessortis = false, oublierAbsents = false } = {}) {
  let change = false;
  const res = [];
  for (const v of liste) {
    if (v.ressorti || !estJour(v.aff)) { res.push(v); continue; }
    const a = affiche.get(v.film);
    if (a && ecart(v.aff, a.premier) >= ABSENCE_RESSORTIE) {
      change = true;
      if (!oublierRessortis) res.push({ ...v, ressorti: aujourdhui });
      continue;
    }
    if (a && ecart(v.aff, a.dernier) >= MAJ_AFF) { change = true; res.push({ ...v, aff: a.dernier }); continue; }
    if (!a && oublierAbsents && ecart(v.aff, aujourdhui) >= ABSENCE_RESSORTIE) { change = true; continue; }
    res.push(v);
  }
  return { liste: change ? res : liste, change };
}

// « mars 2025 » : le mois où un film a été marqué.
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
export const moisDe = (jour) => estJour(jour) ? `${MOIS[Number(jour.slice(5, 7)) - 1]} ${jour.slice(0, 4)}` : "";
