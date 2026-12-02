// Liens de réservation. Repris tel quel de Séquence-Plan (web/reservation.js) : le relevé des horaires range pour chaque
// séance un code court (pour garder les documents de la base petits), et le site refait l'adresse de la billetterie.
//   « u:330091509171 »  → UGC          « m:0004:144809 » → MK2          « x:15286 » → Max Linder
//   une adresse https entière         → autre site (ou lien relais AlloCiné)
// Le site ne réserve rien : le paiement se fait sur le site de la salle.
// Module pur : testé dans tests/reservation.test.js.

// Code court → adresse de la page de réservation. null si le code est absent ou illisible.
export function urlReservation(code) {
  if (!code || typeof code !== "string") return null;
  let m;
  if ((m = code.match(/^u:(\d+)$/))) return `https://www.ugc.fr/reservationSeances.html?id=${m[1]}`;
  if ((m = code.match(/^m:(\d+):(\d+)$/))) return `https://www.mk2.com/panier/seance/tickets?cinemaId=${m[1]}&sessionId=${m[2]}`;
  if ((m = code.match(/^x:(\d+)$/))) return `https://achat.maxlinder.com/r/${m[1]}`;
  return /^https:\/\//.test(code) ? code : null;
}

// Sans lien direct : la page AlloCiné du cinéma, où chaque horaire a son bouton de réservation.
export const pageCinemaAllocine = (idCinema) => idCinema ? `https://www.allocine.fr/seance/salle_gen_csalle=${encodeURIComponent(idCinema)}.html` : null;

// Lien à proposer pour une séance { cinema, r } : la billetterie si on la connaît, sinon la page AlloCiné du cinéma.
export const lienReservation = (seance) => urlReservation(seance?.r) || pageCinemaAllocine(seance?.cinema);
