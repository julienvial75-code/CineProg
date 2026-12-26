// Publie firestore.rules (ou le fichier nommé par REGLES) dans le projet Firebase (lancé par .github/workflows/regles.yml quand le fichier change sur main),
// pour ne plus avoir à les coller à la main dans la console Firebase.
import { readFileSync } from "node:fs";
import { initializeApp, cert } from "firebase-admin/app";
import { getSecurityRules } from "firebase-admin/security-rules";

if (!process.env.FIREBASE_SERVICE_ACCOUNT) { console.log("Secret FIREBASE_SERVICE_ACCOUNT absent : règles non publiées."); process.exit(1); }
initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
const source = readFileSync(new URL(`../${process.env.REGLES || "firestore.rules"}`, import.meta.url), "utf8");
const ruleset = await getSecurityRules().releaseFirestoreRulesetFromSource(source);
console.log(`Règles de la base publiées (${ruleset.name}).`);
