// Choisit le passage d'un relevé planifié (MODE=auto dans .github/workflows/releve.yml) d'après l'heure réelle et etat/releve :
// le planificateur de GitHub lance les passages avec des heures de retard, parfois le lendemain. Écrit mode=… dans
// $GITHUB_OUTPUT (« rien » si tout est à jour). Une seule lecture de la base.
import { appendFileSync } from "node:fs";
import { choisirPassage } from "./plan.js";

const { initializeApp, cert } = await import("firebase-admin/app");
const { getFirestore } = await import("firebase-admin/firestore");
initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
const etat = (await getFirestore().collection("etat").doc("releve").get()).data() || {};
const { mode, raison } = choisirPassage(new Date(), etat);
const ligne = mode ? `Passage choisi : ${mode} (${raison}).` : `Rien à faire : ${raison}.`;
console.log(ligne);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `mode=${mode || "rien"}\n`);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `- ${ligne}\n`);
