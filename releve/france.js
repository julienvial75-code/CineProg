// Relevé de MatchCut France, lancé par .github/workflows/releve-france.yml : pour chaque ville de la base, choisit le passage à
// faire (mêmes règles qu'à Paris, choisirPassage dans plan.js) et lance index.js puis, si les cinémas ont changé, trajets.js, avec
// VILLE=<ville>. Une ville en panne n'arrête pas les autres.
//
// Base (projet Firebase de MatchCut France, distinct de celui de Paris) :
//   villes/{ville}            { nom, communes: [nom…], cinemas: [{ id, nom, adresse, arrondissement }], cinemasLe, trajetsPour }
//   villes/{ville}/…          les mêmes documents que le site de Paris (etat/, seances/, jours/, trajets/, cinemas/, systeme/)
//   etat/villes               { liste: [{ id, nom }] } : villes prêtes, pour le menu du site
//
//   demandes/{ville}          { nom, communes, retirer, erreur? } : demandées depuis la page « Villes » du site, exécutées ici
//
// MODE=admin : donne au seul compte connecté au site le droit d'ajouter des villes (refusé s'il y en a plusieurs ou aucun).
//
// Variables : FIREBASE_SERVICE_ACCOUNT ; MODE=auto (par défaut) ou un mode de index.js, SEULEMENT=lyon (une seule ville) ;
// ESSAI=1 : sans base, cherche les cinémas des villes de départ et lit quelques séances (pull request).
import { appendFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { choisirPassage, isoParis, plusJours } from "./plan.js";
import { decouvrir } from "./decouverte.js";
import { UA_ALLOCINE } from "./allocine.js";
import { VILLES_DEPART, reseauDe } from "./villes.js";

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

if (MODE === "admin") {
  const { getAuth } = await import("firebase-admin/auth");
  const { users } = await getAuth().listUsers(10);
  const deja = users.filter(u => u.customClaims?.admin).length;
  if (deja) { noter("Le droit d'ajouter des villes est déjà donné."); process.exit(0); }
  if (users.length !== 1) { noter(`❌ ${users.length} comptes connectés : il en faut exactement un pour donner le droit.`); process.exit(1); }
  await getAuth().setCustomUserClaims(users[0].uid, { admin: true });
  noter("✅ Droit d'ajouter des villes donné au seul compte connecté.");
  process.exit(0);
}

let pannes = 0;
// efface une demande exécutée, sauf si elle a été changée entre-temps sur le site (elle sera alors lue au passage suivant)
const effacer = (d) => d.ref.delete({ lastUpdateTime: d.updateTime }).catch(() => {});
const ajouts = new Map();       // demandes d'ajout, gardées jusqu'à ce que la ville soit prête
// demandes faites depuis le site : une ville inconnue d'AlloCiné garde sa demande, avec l'erreur à afficher
for (const d of (await db.collection("demandes").get()).docs) {
  const { nom, communes = [], retirer, erreur } = d.data(), ref = db.collection("villes").doc(d.id);
  try {
    if (retirer) {
      await db.recursiveDelete(ref);
      await effacer(d);
      noter(`${nom} : ville retirée.`);
      continue;
    }
    if (erreur) continue;
    const r = await chercher(communes.length ? communes : [nom]);
    if (!r.cinemas.length) { await d.ref.set({ erreur: "Aucun cinéma trouvé" }, { merge: true }); noter(`⚠️ ${nom} : aucun cinéma trouvé.`); continue; }
    await ref.set({ nom, communes, cinemas: r.cinemas, cinemasLe: isoParis(new Date()) }, { merge: true });
    ajouts.set(d.id, d);
    noter(`${nom} : ville ajoutée, ${r.cinemas.length} cinémas${r.inconnues.length ? ` (communes inconnues d'AlloCiné : ${r.inconnues.join(", ")})` : ""}.`);
  } catch (e) { noter(`❌ Demande « ${nom} » : ${e.message}`); pannes++; }
}
await ecrireMenu();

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
    // trajets recalculés quand les cinémas ou le réseau de transports changent
    const pour = [...cinemas.map(c => c.id).sort(), reseauDe(d.id)?.nom].filter(Boolean).join(" ");
    if (v.trajetsPour !== pour) {
      if (lancer("./trajets.js", { VILLE: d.id })) await d.ref.set({ trajetsPour: pour }, { merge: true }); else pannes++;
    }
  } catch (e) { noter(`❌ ${v.nom} : ${e.message}`); pannes++; }
  await ecrireMenu();
  if (ajouts.has(d.id) && (await d.ref.collection("etat").doc("cinemas").get()).exists) await effacer(ajouts.get(d.id));
}
process.exit(pannes ? 1 : 0);
