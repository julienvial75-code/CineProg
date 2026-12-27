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

// Site lancé depuis l'écran d'accueil (iPhone : « Sur l'écran d'accueil » dans Safari) : la fenêtre surgissante de Google
// s'y ouvre à part et ne peut jamais rendre la main au site, le bouton semblait alors ne rien faire. Dans ce cas on passe
// par une redirection (la page part chez Google puis revient), servie par le site lui-même (/__/auth/handler, fourni par
// Firebase Hosting sur toutes ses adresses) pour que Safari ne bloque pas le retour : cf.
// https://firebase.google.com/docs/auth/web/redirect-best-practices (option 1). Il faut pour cela que
// https://cine-prog.web.app/__/auth/handler (et la même adresse sur le site France, dans son propre projet) figure dans les « URI de redirection autorisés » du client OAuth Web
// (console Google Cloud › API et services › Identifiants). Ailleurs (ordinateur, Safari normal) rien ne change.
const ADRESSES_DU_SITE = [`${projectId}.web.app`, `${projectId}.firebaseapp.com`];
export const parRedirection = () =>
  (navigator.standalone === true || matchMedia("(display-mode: standalone)").matches) && ADRESSES_DU_SITE.includes(location.hostname);
const REDIRECTION = "cineprog._redirection";   // une connexion par redirection est partie de cet appareil

let sdk = null, auth = null;
async function charger() {
  if (auth) return auth;
  const [app, a] = await Promise.all([import(`${SDK}/firebase-app.js`), import(`${SDK}/firebase-auth.js`)]);
  sdk = a;
  const config = parRedirection() ? { ...CONFIG.firebase, authDomain: location.hostname } : CONFIG.firebase;
  auth = a.getAuth(app.initializeApp(config));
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
  if (parRedirection()) {
    try { localStorage.setItem(REDIRECTION, String(Date.now())); } catch {}
    await sdk.signInWithRedirect(a, fournisseur);    // la page part chez Google ; la suite se joue au retour
    return;
  }
  await sdk.signInWithPopup(a, fournisseur);
}

// Vrai si une connexion par redirection vient d'être lancée depuis cet appareil (moins de 15 minutes).
export function redirectionEnCours() {
  try { const t = Number(localStorage.getItem(REDIRECTION)); return t > 0 && Date.now() - t < 15 * 60000; } catch { return false; }
}
// Au retour de Google : termine la connexion. Rend vrai si elle a abouti, faux si la personne est revenue sans se connecter ;
// lance l'erreur de Firebase si Google ou Firebase l'a refusée.
export async function finirRedirection() {
  const a = await charger();
  try { return !!(await sdk.getRedirectResult(a)); }
  finally { try { localStorage.removeItem(REDIRECTION); } catch {} }
}
export async function deconnecter() { if (auth) await sdk.signOut(auth); }

async function requete(methode, corps, adresse) {
  const u = auth?.currentUser;
  if (!u) throw new Error("Pas connecté.");
  const rep = await fetch(`${adresse || DOC(u.uid)}?key=${apiKey}`, {
    method: methode,
    headers: { Authorization: `Bearer ${await u.getIdToken()}`, ...(corps ? { "Content-Type": "application/json" } : {}) },
    body: corps ? JSON.stringify(corps) : undefined,
  });
  if (methode === "GET" && rep.status === 404) return null;
  if (!rep.ok) throw new Error(`La base refuse (erreur ${rep.status}).`);
  return methode === "DELETE" ? null : rep.json();
}

// --- MatchCut France : ajouter ou retirer une ville (réservé au compte qui porte le droit « admin », firestore.france.rules) ---
// Une demande est rangée dans demandes/{ville} ; le passage suivant du relevé (releve/france.js) l'exécute puis l'efface.
export async function estAdmin() {
  const u = auth?.currentUser;
  return !!u && (await u.getIdTokenResult()).claims.admin === true;
}
const DEMANDES = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/demandes`;
export async function lireDemandes() {
  const r = await requete("GET", null, DEMANDES);
  return (r?.documents || []).map(d => ({ id: d.name.split("/").pop(), ...champs(d.fields) }));
}
export const demanderVille = (id, { nom, communes = [], retirer = false }) => requete("PATCH", { fields: {
  nom: { stringValue: nom }, communes: { arrayValue: { values: communes.map(c => ({ stringValue: c })) } }, retirer: { booleanValue: retirer },
} }, `${DEMANDES}/${id}`);
export const annulerDemande = (id) => requete("DELETE", null, `${DEMANDES}/${id}`);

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
