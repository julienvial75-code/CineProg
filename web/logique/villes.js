// MatchCut France : réglages propres à chaque ville. Module pur, testé dans tests/ville.test.js.
// Les salles, le calendrier, les films cochés, les trajets corrigés et les conditions de programmation dépendent de la ville :
// leur clé porte son nom (« salles@lyon »). Le reste (dispos, empêchements, films vus, décor…) vaut pour toutes les villes.
import { simplifier } from "./programme.js";

export const PAR_VILLE = ["salles", "salles-masquees", "soirees", "envies", "trajetsPerso", "programmation", "quoi-de-neuf"];

export const lireVille = (t) => (typeof t === "string" && /^[a-z0-9-]{1,60}$/.test(t) ? t : null);
export const clePhysique = (cle, ville) => (ville && PAR_VILLE.includes(cle) ? `${cle}@${ville}` : cle);
// Identifiant d'une ville d'après son nom : « Aix-en-Provence » → « aix-en-provence » (null si le nom est vide).
export const idVille = (nom) => lireVille(simplifier(nom).replace(/ /g, "-").slice(0, 60));
// « Nice, Saint-Laurent-du-Var » → communes à chercher : la ville d'abord, sans doublon, 30 au plus
export function lireCommunes(nom, texte) {
  const vues = new Set();
  return [nom, ...String(texte || "").split(/[,;\n]/)].map(x => String(x).replace(/\s+/g, " ").trim().slice(0, 60))
    .filter(x => { const k = simplifier(x); return k && !vues.has(k) && vues.add(k); }).slice(0, 30);
}
export const cleDeBase = (cle) => String(cle).split("@")[0];
