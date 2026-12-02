// Point d'entrée du site. Pour l'instant, une page d'accueil ; il vérifie seulement que la logique se charge dans le navigateur.
import { REGLAGES_DEFAUT } from "./logique/enchainements.js";
import { JOURS } from "./logique/jours.js";

const etat = document.getElementById("etat");
if (etat && REGLAGES_DEFAUT && JOURS.length === 7) etat.textContent = "Moteur des enchaînements prêt.";
