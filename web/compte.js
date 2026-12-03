// Connexion Google facultative (étape 8). La bibliothèque Firebase Authentication n'est chargée que pour quelqu'un
// qui s'est déjà connecté sur cet appareil, ou qui clique « Se connecter » : les autres visiteurs ne chargent rien de plus.
// La copie des réglages (utilisateurs/{uid}) se lit et s'écrit par l'adresse web de la base, avec le jeton de connexion ;
// firestore.rules n'autorise chacun qu'à son propre document.
import { CONFIG } from "./config.js";
import { champs } from "./donnees.js";

const VERSION = "13.3.0";
const SDK = `https://www.gstatic.com/firebasejs/${VERSION}`;
const { projectId, apiKey } = CONFIG.firebase;
const DOC = (uid) => `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/utilisateurs/${uid}`;

let sdk = null, auth = null;
async function charger() {
  if (auth) return auth;
  const [app, a] = await Promise.all([import(`${SDK}/firebase-app.js`), import(`${SDK}/firebase-auth.js`)]);
  sdk = a;
  auth = a.getAuth(app.initializeApp(CONFIG.firebase));
  auth.languageCode = "fr";
  return auth;
}

// Prévient fn(utilisateur | null) à chaque connexion ou déconnexion. utilisateur = { uid, email, nom }.
export async function suivreConnexion(fn) {
  const a = await charger();
  sdk.onAuthStateChanged(a, (u) => fn(u ? { uid: u.uid, email: u.email, nom: u.displayName } : null));
}

export async function connecter() {
  const a = await charger();
  const fournisseur = new sdk.GoogleAuthProvider();
  fournisseur.setCustomParameters({ prompt: "select_account" });
  await sdk.signInWithPopup(a, fournisseur);
}
export async function deconnecter() { if (auth) await sdk.signOut(auth); }

async function requete(methode, corps) {
  const u = auth?.currentUser;
  if (!u) throw new Error("Pas connecté.");
  const rep = await fetch(`${DOC(u.uid)}?key=${apiKey}`, {
    method: methode,
    headers: { Authorization: `Bearer ${await u.getIdToken()}`, ...(corps ? { "Content-Type": "application/json" } : {}) },
    body: corps ? JSON.stringify(corps) : undefined,
  });
  if (methode === "GET" && rep.status === 404) return null;
  if (!rep.ok) throw new Error(`La base refuse (erreur ${rep.status}).`);
  return methode === "DELETE" ? null : rep.json();
}

// Réglages gardés dans le compte : { cle: { v, t } } ({} si le compte n'a encore rien).
export async function lireCompte() {
  const d = await requete("GET");
  return d ? (champs(d.fields).donnees || {}) : {};
}
export async function ecrireCompte(donnees) {
  const fields = {};
  for (const [cle, x] of Object.entries(donnees)) {
    fields[cle] = { mapValue: { fields: { v: { stringValue: x.v }, t: { integerValue: String(Math.round(x.t || 0)) } } } };
  }
  await requete("PATCH", { fields: { donnees: { mapValue: { fields } }, majLe: { timestampValue: new Date().toISOString() } } });
}

// Supprime la copie des réglages puis le compte lui-même. Google demande parfois de se reconnecter juste avant.
export async function supprimerCompte() {
  await requete("DELETE");
  const u = auth.currentUser;
  try { await sdk.deleteUser(u); }
  catch (e) {
    if (e?.code !== "auth/requires-recent-login") throw e;
    await sdk.reauthenticateWithPopup(u, new sdk.GoogleAuthProvider());
    await sdk.deleteUser(auth.currentUser);
  }
}
