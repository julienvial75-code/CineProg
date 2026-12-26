// Accès à la base pour les programmes du relevé, et ville traitée.
//   Site de Paris (VILLE vide) : les documents sont à la racine de la base (etat/…, seances/…, jours/…), cinémas de cinemas.js.
//   MatchCut France (VILLE=lyon) : la même arborescence, rangée sous villes/lyon/ ; cinémas lus dans villes/lyon (releve/france.js).
export const VILLE = process.env.VILLE || "";
if (VILLE && !/^[a-z0-9-]{1,60}$/.test(VILLE)) throw new Error(`Ville illisible : ${VILLE}`);

let ouverte;
// { db, racine, Timestamp } : racine.collection(…) mène aux documents de la ville traitée
export async function ouvrirBase() {
  if (ouverte) return ouverte;
  const { initializeApp, cert } = await import("firebase-admin/app");
  const { getFirestore, Timestamp } = await import("firebase-admin/firestore");
  initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
  const db = getFirestore();
  return (ouverte = { db, racine: VILLE ? db.collection("villes").doc(VILLE) : db, Timestamp });
}

// Les cinémas à traiter : [{ id, nom, adresse, arrondissement }]. CINEMAS_FICHIER : liste d'un fichier JSON (essais sans base).
export async function cinemasATraiter() {
  if (!VILLE) return (await import("./cinemas.js")).CINEMAS;
  if (process.env.CINEMAS_FICHIER) return JSON.parse((await import("node:fs")).readFileSync(process.env.CINEMAS_FICHIER, "utf8"));
  const { racine } = await ouvrirBase();
  const liste = (await racine.get()).data()?.cinemas || [];
  if (!liste.length) throw new Error(`Aucun cinéma connu pour « ${VILLE} » (villes/${VILLE}).`);
  return liste;
}
