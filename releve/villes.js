// MatchCut France : villes de départ (choix de Julien, 26 décembre 2026). Elles sont créées dans la base au premier passage ;
// ensuite la base fait foi (collection villes). communes : la ville elle-même et ses voisines, noms d'AlloCiné.
export const VILLES_DEPART = [
  { id: "lyon", nom: "Lyon", communes: ["Lyon", "Villeurbanne", "Vaulx-en-Velin", "Caluire-et-Cuire", "Bron", "Vénissieux", "Écully", "Tassin-la-Demi-Lune", "Sainte-Foy-lès-Lyon", "Oullins", "Décines-Charpieu", "Saint-Priest"] },
  { id: "cannes", nom: "Cannes", communes: ["Cannes", "Cannes La Bocca"] },
];

// Horaires des transports (GTFS) des villes qui en ont : { nom, url, compte? }. compte : téléchargement réservé aux inscrits de
// data.grandlyon.com (secrets GRANDLYON_COMPTE et GRANDLYON_MOT_DE_PASSE). Ailleurs, ou sans ces secrets, trajets à pied.
export const RESEAUX = {
  // Palm Bus, Licence Ouverte 2.0 : https://transport.data.gouv.fr/datasets/horaires-theoriques-et-temps-reel-gtfs-gtfs-rt-du-reseau-palmbus-cannes-pays-de-lerins
  cannes: { nom: "Palm Bus", url: "https://www.data.gouv.fr/api/1/datasets/r/47bc8088-6c72-43ad-a959-a5bbdd1aa14f" },
  // TCL, Licence Mobilités : https://data.grandlyon.com/portail/fr/jeux-de-donnees/horaires-theoriques-reseau-transports-commun-lyonnais/info
  lyon: { nom: "TCL", url: "https://download.data.grandlyon.com/files/rdata/tcl_sytral.tcltheorique/GTFS_TCL.ZIP", compte: true },
};
// Réseau utilisable pour cette ville, ou null (trajets à pied)
export function reseauDe(ville, env = process.env) {
  const r = RESEAUX[ville];
  return r && (!r.compte || (env.GRANDLYON_COMPTE && env.GRANDLYON_MOT_DE_PASSE)) ? r : null;
}
