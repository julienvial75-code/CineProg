// Décors de saison (demande de Julien, 5 décembre 2026) :
// - du 1er au 25 décembre, tout le monde voit le décor Noël, les autres décors sont grisés dans le menu ;
// - du 1er au 7 janvier, tout le monde voit le décor Nouvel an (feux d'artifice, cotillons), qui n'existe qu'à ces dates.
// En dehors, chacun retrouve le décor qu'il avait choisi : le choix enregistré n'est jamais effacé par la saison.
// Dates de l'appareil (le site est fait pour Paris). La même règle est recopiée dans le petit script en tête des pages HTML,
// qui pose le décor dès le premier affichage : changer les deux ensemble.

export const SAISONS = [
  { decor: "noel", mois: 12, du: 1, au: 25, annonce: "Noël pour tout le monde jusqu'au 25 décembre" },
  { decor: "nouvelan", mois: 1, du: 1, au: 7, annonce: "Bonne année ! Décor du Nouvel an jusqu'au 7 janvier" },
];
// décors qui n'existent que pendant leur saison
export const DECORS_DE_SAISON = ["nouvelan"];

// la saison en cours (décor imposé à tous), ou null
export function saisonDu(date = new Date()) {
  const m = date.getMonth() + 1, j = date.getDate();
  return SAISONS.find(s => s.mois === m && j >= s.du && j <= s.au) || null;
}

// le décor affiché : celui de la saison s'il y en a une, sinon le choix de la personne (un décor de saison hors saison ne compte pas)
export function decorAffiche(choix, { valides, defaut, date = new Date() }) {
  const saison = saisonDu(date);
  if (saison) return saison.decor;
  return valides.includes(choix) && !DECORS_DE_SAISON.includes(choix) ? choix : defaut;
}
