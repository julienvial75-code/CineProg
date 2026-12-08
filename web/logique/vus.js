// Films déjà vus (clé « cineprog.vus ») et films qui ne m'intéressent pas (clé « cineprog.ecartes »), même format et mêmes
// fonctions. Masqués des séances, des idées de programmes et des suggestions d'enchaînement.
// Gardés dans le navigateur et copiés dans le compte Google facultatif (logique/synchro.js).
// Format : [{ film: "identifiant AlloCiné (ou titre)", titre }], le plus récent d'abord. Module pur : tests/vus.test.js.
export const MAX_VUS = 500;

// Lit la liste rangée dans le navigateur : sans doublon, identifiants en texte (texte illisible → []).
export function lireVus(texte) {
  let l;
  try { l = JSON.parse(texte || "[]"); } catch { return []; }
  if (!Array.isArray(l)) return [];
  const deja = new Set(), res = [];
  for (const x of l) {
    const film = x && (typeof x.film === "string" || typeof x.film === "number") && String(x.film).trim() ? String(x.film) : null;
    if (!film || deja.has(film)) continue;
    deja.add(film);
    res.push({ film, titre: String(x.titre ?? "").slice(0, 200) });
    if (res.length >= MAX_VUS) break;
  }
  return res;
}

export const idsVus = (vus) => new Set(vus.map(v => v.film));
export const estVu = (vus, film) => vus.some(v => v.film === String(film));

// Ajoute un film en tête de liste (déjà présent : remonté en tête).
export const marquerVu = (vus, { film, titre = "" }) =>
  [{ film: String(film), titre: String(titre ?? "").slice(0, 200) }, ...vus.filter(v => v.film !== String(film))].slice(0, MAX_VUS);

export const retirerVu = (vus, film) => vus.filter(v => v.film !== String(film));

// Les séances des films pas encore vus.
export function sansFilmsVus(seances, vus) {
  const ids = idsVus(vus);
  return ids.size ? seances.filter(s => !ids.has(String(s.film))) : seances;
}
