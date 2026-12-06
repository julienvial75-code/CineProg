// Décors de saison (demande de Julien, 5 décembre 2026) :
// - du 1er au 25 décembre, tout le monde voit le décor Noël, les autres décors sont grisés dans le menu ;
// - du 1er au 7 janvier, tout le monde voit le décor Nouvel an (feux d'artifice, cotillons), qui n'existe qu'à ces dates.
// Anniversaire du cinéma (demande de Julien, 6 décembre 2026) : le 28 décembre, jour de la première séance payante du
// Cinématographe Lumière (Salon indien du Grand Café, Paris, 28 décembre 1895), et jusqu'au 31 décembre compris (choix de
// Julien), tout le monde voit le décor « Lumière » (sépia, pellicule, l'arrivée du train), qui n'existe que ces jours-là ;
// l'âge du cinéma se calcule chaque année.
// En dehors, chacun retrouve le décor qu'il avait choisi : le choix enregistré n'est jamais effacé par la saison.
// Dates de l'appareil (le site est fait pour Paris). La même règle est recopiée dans le petit script en tête des pages HTML,
// qui pose le décor dès le premier affichage : changer les deux ensemble.

// première séance payante du Cinématographe Lumière : le 28 décembre 1895
export const NAISSANCE_CINEMA = 1895;
export const ageDuCinema = (date = new Date()) => date.getFullYear() - NAISSANCE_CINEMA;

export const SAISONS = [
  { decor: "noel", mois: 12, du: 1, au: 25, annonce: "Noël pour tout le monde jusqu'au 25 décembre" },
  { decor: "lumiere", mois: 12, du: 28, au: 31,
    annonce: (date) => `Le cinéma a ${ageDuCinema(date)} ans${date.getDate() === 28 ? " aujourd'hui" : ""} : première séance payante des frères Lumière, le 28 décembre 1895 à Paris. Décor anniversaire jusqu'au 31 décembre`,
    // un carton de film muet sous l'en-tête de chaque page, ces jours-là
    bandeau: (date) => `Joyeux anniversaire, le cinéma : ${ageDuCinema(date)} ans${date.getDate() === 28 ? " aujourd'hui" : ""} !` },
  { decor: "nouvelan", mois: 1, du: 1, au: 7, annonce: "Bonne année ! Décor du Nouvel an jusqu'au 7 janvier" },
];
// décors qui n'existent que pendant leur saison
export const DECORS_DE_SAISON = ["nouvelan", "lumiere"];

// le texte de la saison pour le menu des décors (certaines annonces dépendent de l'année)
export const annonceDe = (saison, date = new Date()) => (typeof saison?.annonce === "function" ? saison.annonce(date) : saison?.annonce || "");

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
