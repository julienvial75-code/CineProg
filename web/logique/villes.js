// MatchCut France : réglages propres à chaque ville. Module pur, testé dans tests/ville.test.js.
// Les salles, le calendrier, les films cochés, les trajets corrigés et les conditions de programmation dépendent de la ville :
// leur clé porte son nom (« salles@lyon »). Le reste (dispos, empêchements, films vus, décor…) vaut pour toutes les villes.
export const PAR_VILLE = ["salles", "salles-masquees", "soirees", "envies", "trajetsPerso", "programmation", "quoi-de-neuf"];

export const lireVille = (t) => (typeof t === "string" && /^[a-z0-9-]{1,60}$/.test(t) ? t : null);
export const clePhysique = (cle, ville) => (ville && PAR_VILLE.includes(cle) ? `${cle}@${ville}` : cle);
export const cleDeBase = (cle) => String(cle).split("@")[0];
