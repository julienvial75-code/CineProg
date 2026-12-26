// Relevé de MatchCut France, lancé par .github/workflows/releve-france.yml : pour chaque ville de la base, choisit le passage à
// faire (mêmes règles qu'à Paris, choisirPassage dans plan.js) et lance index.js puis, si les cinémas ont changé, trajets.js, avec
// VILLE=<ville>. Une ville en panne n'arrête pas les autres.
//
// Base (projet Firebase de MatchCut France, distinct de celui de Paris) :
//   villes/{ville}            { nom, communes: [nom…], cinemas: [{ id, nom, adresse, arrondissement }], cinemasLe, trajetsPour }
//   villes/{ville}/…          les mêmes documents que le site de Paris (etat/, seances/, jours/, trajets/, cinemas/, systeme/)
//   etat/villes               { liste: [{ id, nom }] } : villes prêtes, pour le menu du site
//
// Variables : FIREBASE_SERVICE_ACCOUNT ; MODE=auto (par défaut) ou un mode de index.js, SEULEMENT=lyon (une seule ville) ;
// ESSAI=1 : sans base, cherche les cinémas des villes de départ et lit quelques séances (pull request).
import { appendFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { choisirPassage, isoParis, plusJours } from "./plan.js";
import { decouvrir } from "./decouverte.js";
import { UA_ALLOCINE } from "./allocine.js";
import { VILLES_DEPART } from "./villes.js";

const ESSAI = process.env.ESSAI === "1";
const MODE = process.env.MODE || "auto";
const DUREE_MAX = 4.5 * 3600 * 1000;       // plus de nouvelle ville après 4 h 30 : le travail GitHub s'arrête à 5 h 30
const debut = Date.now();
const pause = (ms) => new Promise(r => setTimeout(r, ms));
const noter = (l) => { console.log(l); if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `- ${l}\n`); };
const lancer = (programme, env) => spawnSync(process.execPath, [new URL(programme, import.meta.url).pathname], { stdio: "inherit", env: { ...process.env, ...env } }).status === 0;

async function lireTexte(url) {
  for (let essai = 0; ; essai++) {
    try {
      const rep = await fetch(url, { headers: { ...UA_ALLOCINE, Accept: "text/html,application/json" }, signal: AbortSignal.timeout(30000) });
      if (!rep.ok) throw new Error(`HTTP ${rep.status} (${url})`);
      return await rep.text();
    } catch (e) { if (essai === 2) throw e; await pause(5000 * (essai + 1)); }
  }
}
const chercher = (communes) => decouvrir(communes, lireTexte, { attendre: () => pause(1500) });

if (ESSAI) {
  let ok = true;
  for (const v of VILLES_DEPART) {
    const { cinemas, inconnues } = await chercher(v.communes);
    noter(`${v.nom} : ${cinemas.length} cinémas${inconnues.length ? `, communes inconnues d'AlloCiné : ${inconnues.join(", ")}` : ""}.`);
    for (const c of cinemas) console.log(`  ${c.id} ${c.nom} (${c.adresse})`);
    if (!cinemas.length) { ok = false; continue; }
    const fichier = `/tmp/cinemas-${v.id}.json`;
    writeFileSync(fichier, JSON.stringify(cinemas));
    ok = lancer("./index.js", { VILLE: v.id, CINEMAS_FICHIER: fichier, MODE: "essai", ESSAI_CINEMAS: cinemas.slice(0, 2).map(c => c.id).join(",") }) && ok;
    ok = lancer("./trajets.js", { VILLE: v.id, CINEMAS_FICHIER: fichier, DRY_RUN: "1" }) && ok;
  }
  process.exit(ok ? 0 : 1);
}

if (!process.env.FIREBASE_SERVICE_ACCOUNT) { noter("Secret FIREBASE_SERVICE_ACCOUNT_FRANCE absent : MatchCut France n'est pas encore branché, rien à faire."); process.exit(0); }
const { ouvrirBase } = await import("./base.js");
const { db, Timestamp } = await ouvrirBase();
const maintenant = () => Timestamp.fromDate(new Date());
const menuRef = db.collection("etat").doc("villes");

// premier passage : villes de départ
if (!(await menuRef.get()).exists) {
  for (const { id, ...v } of VILLES_DEPART) await db.collection("villes").doc(id).set(v, { merge: true });
  await menuRef.set({ liste: [], majLe: maintenant() });
}

async function ecrireMenu() {
  const snap = await db.collection("villes").get();
  const liste = [];
  for (const d of snap.docs) if ((await d.ref.collection("etat").doc("cinemas").get()).exists) liste.push({ id: d.id, nom: d.data().nom });
  liste.sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
  await menuRef.set({ liste, majLe: maintenant() });
}

let pannes = 0;
const villes = (await db.collection("villes").get()).docs.filter(d => !process.env.SEULEMENT || d.id === process.env.SEULEMENT);
// une ville jamais relevée passe d'abord
const etats = new Map();
for (const d of villes) etats.set(d.id, (await d.ref.collection("etat").doc("releve").get()).data() || {});
villes.sort((a, b) => Number(!!etats.get(a.id).complet?.termine) - Number(!!etats.get(b.id).complet?.termine));

for (const d of villes) {
  if (Date.now() - debut > DUREE_MAX) { noter("Durée maximale atteinte : les villes suivantes passeront au prochain relevé."); break; }
  const v = d.data(), etat = etats.get(d.id);
  try {
    const { mode, raison } = MODE === "auto" ? choisirPassage(new Date(), etat) : { mode: MODE, raison: "demandé à la main" };
    // liste des cinémas : cherchée à la création de la ville, puis revue au passage complet de chaque semaine
    let cinemas = v.cinemas || [];
    if (!cinemas.length || (mode === "complet" && !(v.cinemasLe > plusJours(isoParis(new Date()), -5)))) {
      const r = await chercher(v.communes || [v.nom]);
      if (r.inconnues.length) noter(`⚠️ ${v.nom} : communes inconnues d'AlloCiné : ${r.inconnues.join(", ")}.`);
      if (r.cinemas.length) {
        cinemas = r.cinemas;
        await d.ref.set({ cinemas, cinemasLe: isoParis(new Date()) }, { merge: true });
        noter(`${v.nom} : ${cinemas.length} cinémas trouvés.`);
      }
    }
    if (!cinemas.length) { noter(`⚠️ ${v.nom} : aucun cinéma trouvé.`); pannes++; continue; }
    noter(mode ? `${v.nom} : passage ${mode} (${raison}).` : `${v.nom} : rien à faire, ${raison}.`);
    if (mode && !lancer("./index.js", { VILLE: d.id, MODE: mode, OFFI: "0" })) pannes++;
    const pour = cinemas.map(c => c.id).sort().join(" ");
    if (v.trajetsPour !== pour) {
      if (lancer("./trajets.js", { VILLE: d.id })) await d.ref.set({ trajetsPour: pour }, { merge: true }); else pannes++;
    }
  } catch (e) { noter(`❌ ${v.nom} : ${e.message}`); pannes++; }
  await ecrireMenu();
}
process.exit(pannes ? 1 : 0);
