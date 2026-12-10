// Décors de saison (demande de Julien, 5 décembre 2026) :
// - du 1er au 25 décembre, tout le monde voit le décor Noël, les autres décors sont grisés dans le menu ;
// - du 1er au 5 janvier (Julien, 10 décembre 2026 ; c'était jusqu'au 7), tout le monde voit le décor Nouvel an (feux d'artifice,
//   cotillons), qui n'existe qu'à ces dates.
// Anniversaire du cinéma (demande de Julien, 6 décembre 2026) : le 28 décembre, jour de la première séance payante du
// Cinématographe Lumière (Salon indien du Grand Café, Paris, 28 décembre 1895), et jusqu'au 31 décembre compris (choix de
// Julien), tout le monde voit le décor « Lumière » (sépia, pellicule, l'arrivée du train), qui n'existe que ces jours-là ;
// l'âge du cinéma se calcule chaque année.
// Décors d'un jour (demande de Julien, 10 décembre 2026), chacun imposé à tous le jour dit seulement :
// 6 janvier, l'Épiphanie (galette des rois) ; 1er février, la Chandeleur (avancée par Julien) ; du 2 au 4 février, le Jour de la
// marmotte (Un jour sans fin), trois jours de suite pour revivre encore et toujours la même journée ;
// 14 février, la Saint-Valentin ; 4 mai, « May the 4th » (Star Wars) ; 21 octobre, le jour où Marty arrive dans le futur
// (21 octobre 2015, Retour vers le futur II) ; 31 octobre, Halloween.
// En dehors, chacun retrouve le décor qu'il avait choisi : le choix enregistré n'est jamais effacé par la saison.
// Dates de l'appareil (le site est fait pour Paris). La même règle est recopiée dans le petit script en tête des pages HTML,
// qui pose le décor dès le premier affichage : changer les deux ensemble.

// première séance payante du Cinématographe Lumière : le 28 décembre 1895
export const NAISSANCE_CINEMA = 1895;
// Aperçu d'un décor de saison : l'adresse peut porter ?date=AAAA-MM-JJ (par exemple cine-prog.web.app/?date=2027-02-02).
// Seul le décor suit cette date : rien n'est enregistré, et les séances restent celles d'aujourd'hui.
export function dateApercu(recherche = "") {
  const q = /[?&]date=(\d{4})-(\d{2})-(\d{2})(?:&|$)/.exec(recherche);
  if (!q) return null;
  const d = new Date(+q[1], q[2] - 1, +q[3], 12);
  return d.getMonth() === q[2] - 1 && d.getDate() === +q[3] ? d : null;
}
export const maintenant = () => (typeof location !== "undefined" && dateApercu(location.search)) || new Date();

export const ageDuCinema = (date = maintenant()) => date.getFullYear() - NAISSANCE_CINEMA;

export const SAISONS = [
  { decor: "noel", mois: 12, du: 1, au: 25, annonce: "Noël pour tout le monde jusqu'au 25 décembre" },
  { decor: "lumiere", mois: 12, du: 28, au: 31,
    annonce: (date) => `Le cinéma a ${ageDuCinema(date)} ans${date.getDate() === 28 ? " aujourd'hui" : ""} : première séance payante des frères Lumière, le 28 décembre 1895 à Paris. Décor anniversaire jusqu'au 31 décembre`,
    // un carton de film muet sous l'en-tête de chaque page, ces jours-là
    bandeau: (date) => `Joyeux anniversaire, le cinéma : ${ageDuCinema(date)} ans${date.getDate() === 28 ? " aujourd'hui" : ""} !` },
  { decor: "nouvelan", mois: 1, du: 1, au: 5, annonce: "Bonne année ! Décor du Nouvel an jusqu'au 5 janvier" },
  { decor: "rois", mois: 1, du: 6, au: 6, annonce: "C'est l'Épiphanie : qui aura la fève ? Décor de la galette des rois aujourd'hui" },
  { decor: "chandeleur", mois: 2, du: 1, au: 1, annonce: "C'est la Chandeleur : faites sauter les crêpes ! Décor du jour" },
  { decor: "marmotte", mois: 2, du: 2, au: 4,
    annonce: (date) => ["C'est le Jour de la marmotte. Décor « Un jour sans fin » jusqu'au 4 février",
      "C'est le Jour de la marmotte… encore ? Décor « Un jour sans fin » jusqu'au 4 février",
      "C'est le Jour de la marmotte… encore et toujours. Dernier jour sans fin (enfin ?)"][Math.min(2, Math.max(0, date.getDate() - 2))] },
  { decor: "valentin", mois: 2, du: 14, au: 14, annonce: "Bonne Saint-Valentin ! Une séance à deux ? Décor du jour" },
  { decor: "etoiles", mois: 5, du: 4, au: 4, annonce: "May the 4th be with you ! Décor « Star Wars » aujourd'hui" },
  { decor: "futur", mois: 10, du: 21, au: 21, annonce: "21 octobre : le jour où Marty arrive dans le futur (Retour vers le futur II). Décor du jour" },
  { decor: "halloween", mois: 10, du: 31, au: 31, annonce: "Joyeux Halloween ! Décor qui fait peur aujourd'hui" },
];
// décors qui n'existent que pendant leur saison (Noël reste au choix toute l'année)
export const DECORS_DE_SAISON = SAISONS.map(s => s.decor).filter(d => d !== "noel");

// le titre des autres décors, grisés pendant une saison
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
export const retourDe = (saison) => (saison.du === saison.au ? "De retour demain" : `De retour après le ${saison.au} ${MOIS[saison.mois - 1]}`);

// le texte de la saison pour le menu des décors (certaines annonces dépendent de l'année)
export const annonceDe = (saison, date = maintenant()) => (typeof saison?.annonce === "function" ? saison.annonce(date) : saison?.annonce || "");

// la saison en cours (décor imposé à tous), ou null
export function saisonDu(date = maintenant()) {
  const m = date.getMonth() + 1, j = date.getDate();
  return SAISONS.find(s => s.mois === m && j >= s.du && j <= s.au) || null;
}

// le décor affiché : celui de la saison s'il y en a une, sinon le choix de la personne (un décor de saison hors saison ne compte pas)
export function decorAffiche(choix, { valides, defaut, date = maintenant() }) {
  const saison = saisonDu(date);
  if (saison) return saison.decor;
  return valides.includes(choix) && !DECORS_DE_SAISON.includes(choix) ? choix : defaut;
}
