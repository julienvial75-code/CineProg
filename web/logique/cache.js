// Copie locale de la base (3 décembre 2026) : l'offre gratuite de Firebase permet 50 000 lectures par jour, et le site en
// faisait plus de 110 à chaque chargement de page (liste des 107 cinémas, puis séances). Le quota a été épuisé le
// 3 décembre. Désormais, ce que le site a déjà lu est gardé dans le navigateur, avec le « tampon » du dernier relevé des
// horaires (dates de fin des passages complet et quotidien, document etat/releve) : tant que le relevé n'a pas changé,
// une visite ne coûte qu'une lecture (etat/releve) plus les séances jamais lues sur cet appareil.
// Si la base ne répond pas (quota épuisé, coupure), la dernière copie sert telle quelle.
// Module pur : testé dans tests/cache.test.js.

export const CLE_CACHE = "cineprog.cache-base";
const VERSION = 1;

// Tampon du relevé (champs de etat/releve) : change quand un passage complet commence ou finit, à chaque vérification quotidienne
// et à chaque passage lointain (séances annoncées jusqu'à 4 semaines).
export function tamponReleve(e) {
  if (!e) return null;
  return [e.complet?.debut, e.complet?.fin, e.quotidien?.fin, e.lointain?.fin].map(x => x || "").join("|");
}

export const cacheVide = (tampon) => ({ v: VERSION, tampon, seances: {} });

// Copie gardée (ou null) et tampon lu dans la base (null si la base ne répond pas) → copie à utiliser pour la visite.
//   même tampon : la copie gardée ; base injoignable : la copie gardée telle quelle (ou une copie vide) ;
//   relevé changé : une copie vide.
export function choisirCache(garde, tampon) {
  const valide = garde && garde.v === VERSION && typeof garde.seances === "object" && garde.seances ? garde : null;
  if (tampon === null) return valide || cacheVide(null);
  if (valide && valide.tampon === tampon) return valide;
  return cacheVide(tampon);
}

// Texte gardé → copie, ou null s'il est absent ou abîmé
export function lireCache(texte) {
  if (!texte) return null;
  try { const c = JSON.parse(texte); return c && typeof c === "object" ? c : null; } catch { return null; }
}

// Enregistre la copie dans le stockage du navigateur ; si elle est trop grosse, laisse d'abord les jours « Tous les cinémas »
// (jours, gros), puis garde au moins le plus utile (cinémas, trajets, versions) sans les séances. Ne lève jamais d'erreur.
export function enregistrerCache(stockage, cache) {
  if (!stockage) return false;
  try { stockage.setItem(CLE_CACHE, JSON.stringify(cache)); return true; } catch {}
  if (cache.jours) try { const { jours, ...reste } = cache; stockage.setItem(CLE_CACHE, JSON.stringify(reste)); return true; } catch {}
  try { const { jours, index, ...reste } = cache; stockage.setItem(CLE_CACHE, JSON.stringify({ ...reste, seances: {} })); return true; } catch {}
  try { stockage.removeItem(CLE_CACHE); } catch {}
  return false;
}
