// Ville affichée. Site de Paris : aucune (null), rien ne change. MatchCut France : celle de l'adresse (?ville=cannes), sinon la
// dernière choisie sur cet appareil, sinon celle par défaut. Changer de ville recharge la page avec la nouvelle adresse.
import { CONFIG } from "./config.js";
import { lireVille, clePhysique } from "./logique/villes.js";

const MEMOIRE = "cineprog.ville";
function trouver() {
  if (!CONFIG.villes) return null;
  let gardee = null;
  try { gardee = localStorage.getItem(MEMOIRE); } catch {}
  const v = lireVille(new URLSearchParams(location.search).get("ville")) || lireVille(gardee) || CONFIG.villeParDefaut;
  try { localStorage.setItem(MEMOIRE, v); } catch {}
  return v;
}
export const VILLE = trouver();
export const cleVille = (cle) => clePhysique(cle, VILLE);
export function allerAVille(id) {
  const u = new URL(location.href);
  u.searchParams.set("ville", id);
  location.assign(u);
}
