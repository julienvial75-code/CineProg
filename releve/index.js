// Relevé des horaires des cinémas de Paris (étape 2 de MatchCut). Lancé par GitHub Actions (.github/workflows/releve.yml).
//
//   MODE=complet    le mardi : tous les cinémas, 8 jours (≈ 1 000 pages, une toutes les 10 s)
//   MODE=quotidien  chaque matin : aujourd'hui et demain, plus les jours restés à relire
//   MODE=lointain   le mercredi et le samedi : tous les cinémas, de la fin de la semaine publiée jusqu'à 4 semaines (séances déjà
//                   annoncées : avant-premières, reprises, ciné-clubs…), en sautant les jours où AlloCiné dit « rien jusqu'au … »
//   MODE=agreger    rien n'est lu sur AlloCiné : réécrit seulement etat/versions, etat/films et les documents jours/… d'après la base
//   MODE=controle   rien n'est lu sur AlloCiné ni écrit : compare offi.fr (L'Officiel des spectacles) à la base et liste les écarts
//                   (le passage quotidien fait ce contrôle lui-même et relit sur AlloCiné les jours où il manque des séances)
//   MODE=essai      quelques cinémas, aujourd'hui et demain, rien n'est écrit (aucun secret nécessaire) : vérifie qu'AlloCiné répond
//
// Variables : FIREBASE_SERVICE_ACCOUNT (clé du compte de service, secret GitHub), DRY_RUN=1 (tout lire, ne rien écrire),
// PAUSE_MS (pause entre deux pages), SAUTER_SI_FAIT=1 (s'arrête si la semaine, ou la journée, est déjà relevée ; les passages planifiés choisissent plutôt leur mode avec choisir.js),
// ESSAI_CINEMAS (identifiants séparés par des virgules, mode essai), OFFI=0 (pas de contrôle avec offi.fr au passage quotidien),
// VILLE (MatchCut France : une ville de la base, voir base.js et france.js ; vide pour le site de Paris),
// OFFI_CINEMAS (identifiants séparés par des virgules : contrôle limité à ces cinémas).
//
// Base Firestore (lisible par le site, voir firestore.rules) :
//   cinemas/{id}                 { nom, adresse, arrondissement, actif, majLe }
//   seances/{id}_{AAAA-MM-JJ}    { cinema, jour, majLe, films: [{ id, t, to?, a?, d?, p?, g?, so?, rs?, s: [{ h, n?, v?, r?, f?, ap? }] }] }
//   etat/releve                  { complet: {…}, quotidien: {…}, lointain: {…} } : date et bilan des derniers passages (affichables par le site)
//   etat/versions                { doubles: [idFilm], majLe } : films proposés aussi en VO dans Paris, pour le filtre VO du site
//   jours/{AAAA-MM-JJ}           toutes les salles d'un jour en un document, pour la case « Tous les cinémas » (web/logique/tous.js)
//   etat/films                   index compact de toutes les séances, pour la barre des jours du site (web/logique/index-films.js)
//   etat/nouveautes              nouveaux films de la semaine, salle par salle, pour la fenêtre « Quoi de neuf » (web/logique/nouveautes.js)
//   systeme/nouveautes           programme de la semaine relevée et de la précédente, salle par salle (privé)
//   systeme/releve               { aRelire: [{ c, j, n }] } : jours à relire par les passages quotidiens (privé)
import { appendFileSync } from "node:fs";
import { VILLE, ouvrirBase, cinemasATraiter } from "./base.js";
import { UA_ALLOCINE, lireJour } from "./allocine.js";
import { filmsDoubles } from "../web/logique/versions.js";
import { agregerParJour, tenirDansLaLimite } from "../web/logique/tous.js";
import { indexerFilms, tenirIndexDansLaLimite } from "../web/logique/index-films.js";
import { joursDeLaSemaine, programmeDeLaSemaine, referencePour, calculerNouveautes } from "../web/logique/nouveautes.js";
import { HORIZON, plusJours, isoParis, joursComplet, semaineVisee, bilanComplet, aLireQuotidien, bilanQuotidien, refusRienDePublie, nouveauxCinemas, joursLointain, bilanLointain, ecartsOffi, PART_ECART } from "./plan.js";
import { SALLES_OFFI, UA_OFFI, urlOffi, compterSeancesOffi } from "./offi.js";

const CINEMAS = await cinemasATraiter();
const MODE = process.env.MODE || "quotidien";
const ESSAI = MODE === "essai";
const DRY_RUN = ESSAI || process.env.DRY_RUN === "1";
const PAUSE_MS = Number(process.env.PAUSE_MS) || { complet: 10000, quotidien: 5000, lointain: 4000, essai: 2000 }[MODE] || 5000;
const pause = (ms) => new Promise(r => setTimeout(r, ms));
const maintenant = new Date();
const aujourdhui = isoParis(maintenant);
const resume = [];
const noter = (ligne) => { console.log(ligne); resume.push(ligne); };
const finir = (code = 0) => {
  if (process.env.GITHUB_STEP_SUMMARY) { try { appendFileSync(process.env.GITHUB_STEP_SUMMARY, resume.map(l => `- ${l}`).join("\n") + "\n"); } catch {} }
  process.exit(code);
};

if (!["complet", "quotidien", "lointain", "agreger", "controle", "essai"].includes(MODE)) { noter(`Mode inconnu : ${MODE}`); finir(1); }

// --- réseau : une requête AlloCiné, avec nouvelles tentatives sur les pannes passagères ---
let premiereReponse = null;     // mode essai : pour afficher la forme des données reçues
const filmsVus = new Map();     // mode essai : année et dates de sortie de chaque film lu (rubriques de la page Séances)
async function lire(url) {
  for (let essai = 0; essai < 3; essai++) {
    try {
      const rep = await fetch(url, { headers: UA_ALLOCINE, signal: AbortSignal.timeout(30000) });
      if (rep.status === 429 || rep.status >= 500) { await pause(15000 * (essai + 1)); continue; }
      const texte = await rep.text();
      let json;
      try { json = JSON.parse(texte); } catch { throw new Error(`réponse illisible (HTTP ${rep.status}) ${texte.slice(0, 80)}`); }
      if (ESSAI && !premiereReponse && json?.results?.length) premiereReponse = json;
      if (ESSAI) for (const x of json?.results || []) if (x?.movie?.title && !filmsVus.has(x.movie.title)) filmsVus.set(x.movie.title, x.movie);
      return json;
    } catch (e) {
      if (essai === 2) throw e;
      await pause(10000 * (essai + 1));
    }
  }
  throw new Error("AlloCiné ne répond pas (trop de demandes ou panne)");
}

// --- L'Officiel des spectacles (releve/offi.js) : nombre de séances par cinéma et par jour, une page par cinéma ---
// Renvoie { offi: Map « c|j » → n, salles, echecs } ; une page qui ne répond pas est simplement sautée (le contrôle n'est qu'une aide).
async function lireOffi(cinemas) {
  const offi = new Map();
  let salles = 0, echecs = 0, premiereErreur = null;
  for (const c of cinemas) {
    for (let essai = 0; essai < 2; essai++) {
      try {
        const rep = await fetch(urlOffi(SALLES_OFFI[c]), { headers: UA_OFFI, signal: AbortSignal.timeout(30000) });
        if (!rep.ok) throw new Error(`HTTP ${rep.status}`);
        const n = compterSeancesOffi(await rep.text(), aujourdhui);
        if (!n.size) throw new Error("page sans jours lisibles");
        for (const [j, nb] of n) offi.set(`${c}|${j}`, nb);
        salles++;
        break;
      } catch (e) {
        if (essai === 1) { echecs++; premiereErreur ||= `${c} : ${e.message}`; }
        else await pause(5000);
      }
    }
    await pause(2000);
  }
  if (echecs) noter(`L'Officiel des spectacles : ${echecs} pages de cinéma illisibles (${premiereErreur}).`);
  return { offi, salles, echecs };
}
// Séances en base par cinéma et par jour, d'après les documents jours/{AAAA-MM-JJ} (une lecture par jour).
async function compterBase(jours) {
  const base = new Map();
  const snaps = await db.getAll(...jours.map(j => racine.collection("jours").doc(j)));
  for (const snap of snaps) {
    const d = snap.data();
    if (!d) continue;
    for (const s of d.salles || []) base.set(`${s.c}|${d.jour}`, (s.f || []).reduce((n, f) => n + (f.s?.length || 0), 0));
  }
  return base;
}
const cinemasOffi = () => (process.env.OFFI_CINEMAS ? process.env.OFFI_CINEMAS.split(",").map(x => x.trim()) : CINEMAS.map(c => c.id)).filter(c => SALLES_OFFI[c]);
// jours contrôlés : demain et les 5 suivants (aujourd'hui : AlloCiné ne donne plus les séances déjà commencées)
const joursControle = () => Array.from({ length: 6 }, (_, k) => plusJours(aujourdhui, k + 1));
const nomCinema = (c) => CINEMAS.find(x => x.id === c)?.nom || c;
const decrireEcart = (x, lu) => `${nomCinema(x.c)} ${x.j} (offi.fr ${x.offi}, base ${x.base}${lu?.echec ? `, AlloCiné : ${lu.refus ? "refus « no.showtime »" : lu.message}` : ""})`;
async function controleOffi() {
  const jours = joursControle();
  const { offi, salles, echecs } = await lireOffi(cinemasOffi());
  if (!salles) { noter("⚠️ L'Officiel des spectacles n'a pas répondu : pas de contrôle aujourd'hui."); return null; }
  const base = await compterBase(jours);
  const ecarts = ecartsOffi(offi, base, jours);
  noter(`Contrôle avec L'Officiel des spectacles : ${salles} cinémas lus, ${ecarts.length} jours où la base a bien moins de séances${ecarts.length ? ` : ${ecarts.slice(0, 12).map(x => decrireEcart(x)).join(", ")}${ecarts.length > 12 ? "…" : ""}` : ""}.`);
  return { ecarts, salles, echecs };
}

// --- base (sauf essai et essai à blanc) ---
let db = null, racine = null, Timestamp = null;      // racine : là où sont les documents (base.js)
if (!DRY_RUN) {
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) { noter("Secret FIREBASE_SERVICE_ACCOUNT absent : impossible d'écrire dans la base."); finir(1); }
  ({ db, racine, Timestamp } = await ouvrirBase());
}
const etatRef = racine?.collection("etat").doc("releve");
const systemeRef = racine?.collection("systeme").doc("releve");

// --- lecture d'une liste de (cinéma, jour), espacée ---
// lus : Map « c|j » → { films: [...] } ou { echec, message, refus? } (refus : « no.showtime.error » d'AlloCiné)
async function toutLire(liste, { surCinemaFini } = {}) {
  const lus = new Map();
  let pages = 0, reussis = 0, echecs = 0, premiereErreur = null;
  for (let i = 0; i < liste.length; i++) {
    const { c, j } = liste[i];
    try {
      const r = await lireJour(c, j, lire, { attendre: pause });
      pages += r.pages; reussis++;
      lus.set(`${c}|${j}`, { films: r.films });
    } catch (e) {
      echecs++; premiereErreur ||= e.message;
      lus.set(`${c}|${j}`, { echec: true, message: e.message, ...(e.refusSansSeance ? { refus: true } : {}) });
      // AlloCiné coupé dès le départ : inutile d'insister pendant des heures
      if (reussis === 0 && echecs >= 10) { noter(`⚠️ AlloCiné ne répond pas (${premiereErreur}). Rien n'a été modifié dans la base.`); return { lus, pages, reussis, echecs, premiereErreur, coupe: true }; }
    }
    if (surCinemaFini && liste[i + 1]?.c !== c) await surCinemaFini(c, lus);
    if (i + 1 < liste.length) await pause(PAUSE_MS);
    if ((i + 1) % 100 === 0) console.log(`… ${i + 1}/${liste.length} pages de jour lues (${echecs} échecs)`);
  }
  return { lus, pages, reussis, echecs, premiereErreur };
}

// Deux tours de rattrapage pour les jours qui n'ont pas répondu, après une pause (AlloCiné freine les relevés trop rapprochés).
async function rattraper(lus) {
  let rattrapes = 0;
  for (let tour = 0; tour < 2; tour++) {
    const manques = [...lus].filter(([, r]) => r.echec && !r.abandon).map(([k]) => k);
    if (!manques.length) break;
    console.log(`Rattrapage ${tour + 1} : ${manques.length} jours à relire dans 2 minutes.`);
    await pause(ESSAI ? 5000 : 120000);
    for (const k of manques) {
      const [c, j] = k.split("|");
      try { const r = await lireJour(c, j, lire, { attendre: pause }); lus.set(k, { films: r.films }); rattrapes++; } catch {}
      await pause(Math.round(PAUSE_MS * 1.5));
    }
  }
  return rattrapes;
}

// Refus qui veulent dire « rien de publié » (refusRienDePublie) : au passage complet, comptés comme des jours vides ; au passage
// quotidien, ni retentés ni enregistrés (on garde ce qui est en base, par prudence). Renvoie leur nombre.
// garder : jours où L'Officiel des spectacles annonce des séances, dont le refus est donc à tort : retentés au rattrapage.
function classerRefus(lus, garder = new Set()) {
  const rien = new Set([...refusRienDePublie(resultatsPourBilan(lus))].filter(k => !garder.has(k)));
  for (const k of rien) lus.set(k, MODE === "complet" ? { films: [], refus: true } : { ...lus.get(k), abandon: true });
  return rien.size;
}
const resultatsPourBilan = (lus) => new Map([...lus].map(([k, r]) => [k, r.echec ? { echec: true, ...(r.refus ? { refus: true } : {}) } : { films: r.films.length, seances: r.films.reduce((n, f) => n + f.s.length, 0) }]));
const docSeances = (k, films) => {
  const [c, j] = k.split("|");
  return [racine.collection("seances").doc(`${c}_${j}`), { cinema: c, jour: j, majLe: Timestamp.fromDate(new Date()), films }];
};
async function ecrire(cles, lus) {
  if (DRY_RUN) return 0;
  let n = 0, batch = db.batch(), dansLot = 0;
  for (const k of cles) {
    const r = lus.get(k);
    if (!r || r.echec) continue;
    const [ref, data] = docSeances(k, r.films);
    batch.set(ref, data); dansLot++; n++;
    if (dansLot >= 400) { await batch.commit(); batch = db.batch(); dansLot = 0; }
  }
  if (dansLot) await batch.commit();
  return n;
}
// séances des jours passés : effacées (le site ne montre qu'aujourd'hui et la suite)
async function effacerPasses() {
  if (DRY_RUN) return 0;
  let n = 0;
  for (;;) {
    const snap = await racine.collection("seances").where("jour", "<", aujourdhui).limit(400).get();
    if (snap.empty) break;
    const batch = db.batch();
    snap.docs.forEach(d => batch.delete(d.ref));
    await batch.commit();
    n += snap.size;
  }
  return n;
}
// films doublés (proposés en VO quelque part dans Paris d'ici une semaine, jamais en « FR ») : le filtre VO du site
// n'écarte que leur VF, même dans une salle qui ne les donne qu'en VF (web/logique/versions.js)
// Même lecture, sans coût de plus : un document par jour qui réunit toutes les salles (jours/{AAAA-MM-JJ}), pour la case
// « Tous les cinémas » du site (une lecture au lieu d'une par cinéma). Environ 30 écritures par passage.
let seancesLues = [];      // séances à venir lues par ecrireVersions (servent aussi aux nouveautés de ecrireNouveautes)
async function ecrireVersions() {
  if (DRY_RUN) return 0;
  const snap = await racine.collection("seances").where("jour", ">=", aujourdhui).select("cinema", "jour", "films").get();
  const docs = snap.docs.map(d => d.data());
  seancesLues = docs;
  const doubles = [...filmsDoubles(docs)].sort();
  await racine.collection("etat").doc("versions").set({ doubles, majLe: Timestamp.fromDate(new Date()) });
  await ecrireJours(docs);
  await ecrireIndexFilms(docs);
  return doubles.length;
}
// « Quoi de neuf » (web/logique/nouveautes.js) : le programme de la semaine relevée est gardé salle par salle, et comparé à
// celui de la semaine d'avant. amorcer (mode agreger) : ne fait que garder le programme, et seulement si rien n'est encore gardé.
async function ecrireNouveautes(docs, semaine, { amorcer = false } = {}) {
  if (DRY_RUN || !semaine) return;
  const ref = racine.collection("systeme").doc("nouveautes");
  const garde = (await ref.get()).data() || null;
  if (amorcer && garde) return;
  const jours = joursDeLaSemaine(semaine);
  const programme = programmeDeLaSemaine(docs, jours);
  const reference = amorcer ? null : referencePour(garde, semaine);
  const majLe = Timestamp.fromDate(new Date());
  await ref.set({ semaine, programme, reference, majLe });
  if (!reference) { noter(`Nouveautés : programme de la semaine du ${semaine} gardé (${Object.keys(programme).length} cinémas) ; pas de semaine précédente pour comparer.`); return; }
  const films = calculerNouveautes(docs, jours, reference.programme);
  await racine.collection("etat").doc("nouveautes").set({ semaine, reference: reference.semaine, films, majLe });
  const parSalle = films.reduce((n, f) => n + Object.keys(f.c).length, 0);
  noter(`Nouveautés de la semaine du ${semaine} (par rapport à celle du ${reference.semaine}) : ${films.length} films, ${parSalle} arrivées en salle, ${Math.round(JSON.stringify(films).length / 1000)} Ko.`);
}

// Barre des jours du site : toutes les séances en un document compact (etat/films, une écriture par passage, lue une fois par visite).
async function ecrireIndexFilms(docs) {
  const jours = Array.from({ length: HORIZON + 1 }, (_, k) => plusJours(aujourdhui, k));
  const { index, allege } = tenirIndexDansLaLimite(indexerFilms(docs, jours));
  await racine.collection("etat").doc("films").set({ ...index, majLe: Timestamp.fromDate(new Date()) });
  noter(`Index des séances : ${index.films.length} films, ${Math.round(JSON.stringify(index).length / 1000)} Ko.`);
  if (allege) noter("⚠️ Index des séances trop gros : titres originaux et jours les plus lointains retirés.");
}
async function ecrireJours(docs) {
  const jours = Array.from({ length: HORIZON + 1 }, (_, k) => plusJours(aujourdhui, k));
  const majLe = Timestamp.fromDate(new Date());
  const lot = db.batch(), alleges = [];
  for (const [jour, brut] of agregerParJour(docs, jours)) {
    const { agrege, allege } = tenirDansLaLimite(brut);
    if (allege) alleges.push(jour);
    lot.set(racine.collection("jours").doc(jour), { jour, majLe, ...agrege });
  }
  await lot.commit();
  const passes = await racine.collection("jours").where("jour", "<", aujourdhui).select().get();
  if (!passes.empty) { const l = db.batch(); passes.docs.forEach(d => l.delete(d.ref)); await l.commit(); }
  if (alleges.length) noter(`⚠️ Jours trop chargés pour « Tous les cinémas », enregistrés sans liens de réservation : ${alleges.join(", ")}.`);
}
// liste des cinémas en un seul document (etat/cinemas) : le site la lit en 1 lecture au lieu d'une par cinéma
// (quota gratuit de Firebase : 50 000 lectures par jour pour tout le site, épuisé le 3 décembre 2026)
const cinemasRef = racine?.collection("etat").doc("cinemas");
async function ecrireListeCinemas(liste) {
  if (DRY_RUN) return;
  await cinemasRef.set({ liste, majLe: Timestamp.fromDate(new Date()) });
}
// vérification quotidienne : crée etat/cinemas d'après la collection cinemas s'il n'existe pas encore
async function creerListeCinemasSiAbsente() {
  if (DRY_RUN || (await cinemasRef.get()).exists) return false;
  const snap = await racine.collection("cinemas").get();
  await ecrireListeCinemas(snap.docs.map(d => { const c = d.data(); return { id: d.id, nom: c.nom, adresse: c.adresse, arrondissement: c.arrondissement, actif: !!c.actif }; }));
  return true;
}
const compterSeances = (lus, cles) => [...cles].reduce((t, k) => t + (lus.get(k)?.films || []).reduce((s, f) => s + f.s.length, 0), 0);
const ids = CINEMAS.map(c => c.id);
const debut = Date.now();
const duree = () => `${Math.round((Date.now() - debut) / 60000)} min`;

// ============================== essai ==============================
if (ESSAI) {
  const choisis = (process.env.ESSAI_CINEMAS || "C0159,B0258,B0116,G0GJC").split(",").map(s => s.trim()).filter(Boolean);
  const liste = choisis.flatMap(c => joursComplet(aujourdhui).slice(0, 2).map(j => ({ c, j })));
  const r = await toutLire(liste);
  for (const [k, x] of r.lus) {
    const nom = CINEMAS.find(c => c.id === k.split("|")[0])?.nom || k;
    if (x.echec) { noter(`❌ ${nom} ${k.split("|")[1]} : ${x.message}`); continue; }
    const nb = x.films.reduce((s, f) => s + f.s.length, 0);
    noter(`✅ ${nom} ${k.split("|")[1]} : ${x.films.length} films, ${nb} séances${x.films[0] ? ` (ex. ${x.films[0].t} : ${x.films[0].s.map(s => s.h + (s.v ? " " + s.v : "")).join(", ")})` : ""}`);
  }
  if (premiereReponse) {
    const x = premiereReponse.results[0];
    const s = Object.values(x.showtimes || {}).flat().find(Boolean);
    console.log("Forme des données AlloCiné (pour vérifier le connecteur) :");
    console.log("  film :", JSON.stringify(Object.keys(x.movie || {})));
    console.log("  durée :", JSON.stringify(x.movie?.runtime), " affiche :", JSON.stringify(x.movie?.poster?.url || null), " genres :", JSON.stringify((x.movie?.genres || []).slice(0, 2)));
    console.log("  sorties :", JSON.stringify((x.movie?.releases || []).slice(0, 3)).slice(0, 500));
    console.log("  séance :", JSON.stringify(Object.keys(s || {})));
    console.log("  exemple de séance :", JSON.stringify({ ...s, data: s?.data ? Object.keys(s.data) : undefined }).slice(0, 700));
    console.log("Année et sorties de chaque film (pour les rubriques) :");
    for (const [t, m] of filmsVus) console.log(`  ${t} · productionYear ${JSON.stringify(m.productionYear ?? null)} · releases ${JSON.stringify(m.releases || null).slice(0, 400)}${m.data ? ` · data ${JSON.stringify(m.data).slice(0, 200)}` : ""}`);
    console.log("  premier film complet :", JSON.stringify(x.movie || {}).slice(0, 3000));
    console.log("  premier film converti :", JSON.stringify(r.lus.values().next().value?.films?.[0] || null).slice(0, 700));
  }
  finir(r.reussis ? 0 : 1);
}

// ============================== controle ==============================
// Compare offi.fr à la base sans rien lire sur AlloCiné ni rien écrire. Essai à blanc (sans base) : affiche ce qu'offi.fr annonce.
if (MODE === "controle") {
  if (DRY_RUN) {
    const { offi, salles } = await lireOffi(cinemasOffi());
    for (const c of cinemasOffi()) noter(`${nomCinema(c)} : ${[...offi].filter(([k]) => k.startsWith(c + "|")).map(([k, n]) => `${k.slice(-5)} ${n}`).join(", ") || "rien de lu"}`);
    noter(`L'Officiel des spectacles : ${salles} cinémas lus. Essai à blanc : pas de comparaison avec la base.`);
    finir(salles ? 0 : 1);
  }
  finir((await controleOffi()) ? 0 : 1);
}

// ============================== agreger ==============================
// Réécrit etat/versions et jours/… d'après les séances déjà en base (après une mise à jour du site, sans attendre un relevé).
if (MODE === "agreger") {
  if (DRY_RUN) { noter("Essai à blanc : rien à faire en mode agreger."); finir(0); }
  const n = await ecrireVersions();
  const etat = (await etatRef.get()).data() || {};
  if (etat.complet?.termine) await ecrireNouveautes(seancesLues, etat.complet.semaine, { amorcer: true });
  noter(`Documents « Tous les cinémas » réécrits pour ${HORIZON + 1} jours ; ${n} films proposés en VO et en VF.`);
  finir(0);
}

// ============================== complet ==============================
if (MODE === "complet") {
  const semaine = semaineVisee(aujourdhui);
  if (process.env.SAUTER_SI_FAIT === "1" && etatRef) {
    const etat = (await etatRef.get()).data() || {};
    if (etat.complet?.semaine === semaine && etat.complet?.termine) { noter(`Semaine du ${semaine} déjà relevée (${etat.complet.fin}). Rien à faire.`); finir(0); }
  }
  const jours = joursComplet(aujourdhui);
  const liste = ids.flatMap(c => jours.map(j => ({ c, j })));
  noter(`Passage complet : ${CINEMAS.length} cinémas × ${jours.length} jours (du ${jours[0]} au ${jours[jours.length - 1]}), une page toutes les ${PAUSE_MS / 1000} s.`);
  if (etatRef && !DRY_RUN) await etatRef.set({ complet: { semaine, debut: maintenant.toISOString(), termine: false } }, { merge: true });

  // chaque cinéma est enregistré dès qu'il est fini : un passage interrompu garde ce qu'il a lu
  const ecrits = new Set();
  const surCinemaFini = async (c, lus) => {
    const partiel = new Map([...lus].filter(([k]) => k.startsWith(c + "|")));
    const { aEcrire } = bilanComplet(resultatsPourBilan(partiel), [c], jours);
    await ecrire(aEcrire, lus);
    aEcrire.forEach(k => ecrits.add(k));
  };
  const r = await toutLire(liste, { surCinemaFini });
  if (r.coupe) {
    if (etatRef && !DRY_RUN) await etatRef.set({ complet: { semaine, fin: new Date().toISOString(), termine: false, erreur: r.premiereErreur } }, { merge: true });
    finir(1);
  }
  const refusRien = classerRefus(r.lus);
  const rattrapes = await rattraper(r.lus);
  const { aEcrire, aRelire, actifs } = bilanComplet(resultatsPourBilan(r.lus), ids, jours);
  await ecrire([...aEcrire].filter(k => !ecrits.has(k)), r.lus);
  const efface = await effacerPasses();
  const nbDoubles = await ecrireVersions();
  await ecrireNouveautes(seancesLues, semaine);
  const manques = [...r.lus].filter(([, x]) => x.echec).map(([k]) => k);   // (après classerRefus : les refus « rien de publié » n'y sont plus)
  if (!DRY_RUN) {
    const lot = db.batch();
    for (const c of CINEMAS) lot.set(racine.collection("cinemas").doc(c.id), { nom: c.nom, adresse: c.adresse, arrondissement: c.arrondissement, actif: actifs.has(c.id), majLe: Timestamp.fromDate(new Date()) }, { merge: true });
    await lot.commit();
    await ecrireListeCinemas(CINEMAS.map(c => ({ id: c.id, nom: c.nom, adresse: c.adresse, arrondissement: c.arrondissement, actif: actifs.has(c.id) })));
    await systemeRef.set({ aRelire, majLe: Timestamp.fromDate(new Date()) });
    await etatRef.set({ complet: { semaine, debut: maintenant.toISOString(), fin: new Date().toISOString(), termine: true, cinemas: CINEMAS.length, actifs: actifs.size,
      jours: aEcrire.size, seances: compterSeances(r.lus, aEcrire), manques: manques.length, aRelire: aRelire.length, erreur: null } }, { merge: true });
  }
  noter(`${actifs.size} cinémas sur ${CINEMAS.length} ont des séances ; ${compterSeances(r.lus, aEcrire)} séances enregistrées sur ${aEcrire.size} jours de cinéma.`);
  noter(`${r.pages + rattrapes} pages lues en ${duree()} ; ${manques.length} jours sans réponse après rattrapage (${rattrapes} rattrapés, ${refusRien} refus « rien de publié » non retentés) ; ${aRelire.length} jours à relire demain matin ; ${efface} jours passés effacés ; ${nbDoubles} films proposés en VO et en VF.`);
  if (manques.length) noter(`Jours sans réponse : ${manques.slice(0, 15).join(", ")}${manques.length > 15 ? "…" : ""} (première erreur : ${r.premiereErreur})`);
  if (DRY_RUN) noter("Essai à blanc : rien n'a été écrit dans la base.");
  finir(0);
}

// ============================== lointain ==============================
// Jours lointains : la plupart des cinémas n'y ont rien ou presque. Un jour « rien de publié » donne le prochain jour annoncé
// (nextDate) : les jours d'entre les deux sont sautés sans être lus. Les jours avec séances sont enregistrés ; un document
// déjà en base pour un jour désormais sans séance (séance annulée) est effacé.
if (MODE === "lointain") {
  if (process.env.SAUTER_SI_FAIT === "1" && etatRef) {
    const etat = (await etatRef.get()).data() || {};
    // rattrapage du jeudi ou du dimanche : rien à faire si le passage de la veille (ou du jour) a eu lieu
    const veille = new Date(aujourdhui + "T12:00:00Z"); veille.setUTCDate(veille.getUTCDate() - 1);
    if (etat.lointain?.jour >= veille.toISOString().slice(0, 10) && etat.lointain?.termine) { noter(`Jours lointains déjà relevés le ${etat.lointain.jour} (${etat.lointain.fin}). Rien à faire.`); finir(0); }
  }
  const jours = joursLointain(aujourdhui);
  // essai à blanc sur quelques cinémas (pull request) : LOINTAIN_CINEMAS=C0159,C2954…
  const ids = DRY_RUN && process.env.LOINTAIN_CINEMAS ? process.env.LOINTAIN_CINEMAS.split(",").map(x => x.trim()) : CINEMAS.map(c => c.id);
  const du = jours[0], au = jours[jours.length - 1];
  noter(`Passage lointain : ${ids.length} cinémas, du ${du} au ${au} (${jours.length} jours), une page toutes les ${PAUSE_MS / 1000} s au plus.`);
  if (etatRef && !DRY_RUN) await etatRef.set({ lointain: { jour: aujourdhui, debut: maintenant.toISOString(), termine: false } }, { merge: true });
  const lus = new Map();       // « c|j » → { films } | { saute } | { echec, message, refus? }
  let pages = 0, reussis = 0, echecs = 0, sautes = 0, premiereErreur = null;
  for (const c of ids) {
    for (let i = 0; i < jours.length; i++) {
      const j = jours[i];
      try {
        const r = await lireJour(c, j, lire, { attendre: pause });
        pages += r.pages; reussis++;
        lus.set(`${c}|${j}`, { films: r.films });
        if (r.vide && r.suivant && r.suivant > j) {
          while (i + 1 < jours.length && jours[i + 1] < r.suivant) { lus.set(`${c}|${jours[++i]}`, { saute: true }); sautes++; }
        } else if (r.vide && r.suivant === null && !r.films.length) {
          // « rien de publié » sans prochain jour : rien d'annoncé plus loin dans ce cinéma
          while (i + 1 < jours.length) { lus.set(`${c}|${jours[++i]}`, { saute: true }); sautes++; }
        }
      } catch (e) {
        echecs++; premiereErreur ||= e.message;
        lus.set(`${c}|${j}`, { echec: true, message: e.message, ...(e.refusSansSeance ? { refus: true } : {}) });
        if (reussis === 0 && echecs >= 10) {
          noter(`⚠️ AlloCiné ne répond pas (${premiereErreur}). Rien n'a été modifié dans la base.`);
          if (etatRef && !DRY_RUN) await etatRef.set({ lointain: { jour: aujourdhui, fin: new Date().toISOString(), termine: false, erreur: premiereErreur } }, { merge: true });
          finir(1);
        }
      }
      await pause(PAUSE_MS);
    }
    console.log(`… ${CINEMAS.find(x => x.id === c)?.nom} fini (${pages} pages, ${sautes} jours sautés, ${echecs} échecs)`);
  }
  // pannes passagères (pas les refus « no.showtime » : nombreux et presque toujours vrais sur les jours lointains) : un tour de rattrapage
  let rattrapes = 0;
  const pannes = [...lus].filter(([, r]) => r.echec && !r.refus).map(([k]) => k);
  if (pannes.length) {
    await pause(120000);
    for (const k of pannes) {
      const [c, j] = k.split("|");
      try { const r = await lireJour(c, j, lire, { attendre: pause }); lus.set(k, { films: r.films }); rattrapes++; } catch {}
      await pause(PAUSE_MS);
    }
  }
  const resultats = new Map([...lus].map(([k, r]) => [k, r.saute ? { saute: true } : r.echec ? { echec: true, ...(r.refus ? { refus: true } : {}) } : { films: r.films.length }]));
  let existants = new Set();
  if (!DRY_RUN) {
    const snap = await racine.collection("seances").where("jour", ">=", du).where("jour", "<=", au).select().get();
    existants = new Set(snap.docs.map(d => { const i = d.id.lastIndexOf("_"); return `${d.id.slice(0, i)}|${d.id.slice(i + 1)}`; }));
  }
  const { aEcrire, aEffacer } = bilanLointain(resultats, existants);
  const n = await ecrire(aEcrire, lus);
  if (!DRY_RUN && aEffacer.size) {
    const lot = db.batch();
    for (const k of aEffacer) { const [c, j] = k.split("|"); lot.delete(racine.collection("seances").doc(`${c}_${j}`)); }
    await lot.commit();
  }
  await ecrireVersions();
  const nbSeances = compterSeances(lus, aEcrire);
  const cinemasAvec = new Set([...aEcrire].map(k => k.split("|")[0])).size;
  const manques = [...lus].filter(([, r]) => r.echec && !r.refus).length;
  if (!DRY_RUN) await etatRef.set({ lointain: { jour: aujourdhui, debut: maintenant.toISOString(), fin: new Date().toISOString(), termine: true, du, au,
    jours: n, seances: nbSeances, cinemas: cinemasAvec, efface: aEffacer.size, manques, erreur: null } }, { merge: true });
  noter(`${nbSeances} séances annoncées enregistrées sur ${aEcrire.size} jours de cinéma (${cinemasAvec} cinémas) ; ${aEffacer.size} jours devenus vides effacés.`);
  noter(`${pages + rattrapes} pages lues en ${duree()} ; ${sautes} jours sautés grâce à la date suivante d'AlloCiné ; ${manques} jours sans réponse (${rattrapes} rattrapés) ; ${[...lus.values()].filter(r => r.refus).length} refus « no.showtime ».`);
  if (DRY_RUN) noter("Essai à blanc : rien n'a été écrit dans la base.");
  finir(0);
}

// ============================== quotidien ==============================
if (MODE === "quotidien") {
  if (process.env.SAUTER_SI_FAIT === "1" && etatRef) {
    const etat = (await etatRef.get()).data() || {};
    if (etat.quotidien?.jour === aujourdhui && etat.quotidien?.termine) { noter(`Vérification du ${aujourdhui} déjà faite (${etat.quotidien.fin}). Rien à faire.`); finir(0); }
  }
  const avant = systemeRef ? ((await systemeRef.get()).data()?.aRelire || []) : [];
  // contrôle avec L'Officiel des spectacles : les jours où la base a bien moins de séances sont relus sur AlloCiné ce matin
  // (une seule fois : s'ils restent vides, c'est qu'AlloCiné n'a pas encore ces séances, et c'est signalé)
  const controle = VILLE || DRY_RUN || process.env.OFFI === "0" ? null : await controleOffi();
  const avecOffi = [...avant];
  for (const x of controle?.ecarts || []) if (!avecOffi.some(y => y.c === x.c && y.j === x.j)) avecOffi.push({ c: x.c, j: x.j, n: 1 });
  const liste = aLireQuotidien(ids, aujourdhui, avecOffi);
  // cinémas ajoutés à cinemas.js depuis le dernier passage complet : lus sur toute la semaine dès ce matin et ajoutés à la
  // liste du site, sans attendre le mardi (une lecture de plus par passage)
  const listeAvant = cinemasRef ? ((await cinemasRef.get()).data()?.liste || null) : null;
  const nouveaux = nouveauxCinemas(ids, listeAvant);
  const joursNouveaux = joursComplet(aujourdhui);
  for (const c of nouveaux) for (const j of joursNouveaux) if (!liste.some(x => x.c === c && x.j === j)) liste.push({ c, j });
  noter(`Passage quotidien : ${liste.length} pages de jour (aujourd'hui et demain pour ${ids.length} cinémas, ${liste.filter(x => x.relire).length} jours à relire${nouveaux.length ? `, la semaine entière pour ${nouveaux.length} nouveaux cinémas` : ""}).`);
  const r = await toutLire(liste);
  if (r.coupe) {
    if (etatRef && !DRY_RUN) await etatRef.set({ quotidien: { jour: aujourdhui, fin: new Date().toISOString(), termine: false, erreur: r.premiereErreur } }, { merge: true });
    finir(1);
  }
  // (le 9 décembre 2026, AlloCiné refusait « no.showtime » au relevé pour toute la semaine du Christine Cinéma Club, qui
  // avait pourtant une dizaine de séances par jour sur AlloCiné comme sur offi.fr)
  const refusRien = classerRefus(r.lus, new Set((controle?.ecarts || []).map(x => `${x.c}|${x.j}`)));
  const rattrapes = await rattraper(r.lus);
  const resultats = resultatsPourBilan(r.lus);
  const { aEcrire, aRelire } = bilanQuotidien(resultats, ids, aujourdhui, avecOffi);
  // après relecture : écarts comblés par AlloCiné, et ceux qu'AlloCiné n'a pas encore (en retard sur offi.fr)
  const enRetard = (controle?.ecarts || []).filter(x => { const lu = r.lus.get(`${x.c}|${x.j}`); return !lu || lu.echec || lu.films.reduce((n, f) => n + f.s.length, 0) < x.offi * PART_ECART; });
  const neufs = bilanComplet(resultats, nouveaux, joursNouveaux);
  neufs.aEcrire.forEach(k => aEcrire.add(k));
  for (const x of neufs.aRelire) if (!aRelire.some(y => y.c === x.c && y.j === x.j)) aRelire.push(x);
  const n = await ecrire(aEcrire, r.lus);
  const efface = await effacerPasses();
  const nbDoubles = await ecrireVersions();
  const manques = [...r.lus].filter(([, x]) => x.echec && !x.abandon).length;
  if (!DRY_RUN) {
    await systemeRef.set({ aRelire, majLe: Timestamp.fromDate(new Date()) });
    if (await creerListeCinemasSiAbsente()) noter("Liste des cinémas enregistrée en un seul document (etat/cinemas).");
    else if (nouveaux.length) {
      const fiches = CINEMAS.filter(c => nouveaux.includes(c.id));
      const lot = db.batch();
      for (const c of fiches) lot.set(racine.collection("cinemas").doc(c.id), { nom: c.nom, adresse: c.adresse, arrondissement: c.arrondissement, actif: neufs.actifs.has(c.id), majLe: Timestamp.fromDate(new Date()) }, { merge: true });
      await lot.commit();
      await ecrireListeCinemas([...listeAvant, ...fiches.map(c => ({ id: c.id, nom: c.nom, adresse: c.adresse, arrondissement: c.arrondissement, actif: neufs.actifs.has(c.id) }))]);
      noter(`Nouveaux cinémas ajoutés à la liste du site : ${fiches.map(c => `${c.nom}${neufs.actifs.has(c.id) ? "" : " (aucune séance trouvée)"}`).join(", ")}.`);
    }
    await etatRef.set({ quotidien: { jour: aujourdhui, debut: maintenant.toISOString(), fin: new Date().toISOString(), termine: true, jours: n, seances: compterSeances(r.lus, aEcrire), manques, aRelire: aRelire.length, erreur: null,
      offi: controle ? { cinemas: controle.salles, ecarts: controle.ecarts.length, comble: controle.ecarts.length - enRetard.length, enRetard: enRetard.length } : null } }, { merge: true });
  }
  if (controle?.ecarts.length) noter(`L'Officiel des spectacles : ${controle.ecarts.length - enRetard.length} écarts comblés en relisant AlloCiné${enRetard.length ? ` ; AlloCiné n'a pas encore ces séances : ${enRetard.slice(0, 12).map(x => decrireEcart(x, r.lus.get(`${x.c}|${x.j}`))).join(", ")}${enRetard.length > 12 ? "…" : ""}` : ""}.`);
  noter(`${aEcrire.size} jours de cinéma enregistrés (${compterSeances(r.lus, aEcrire)} séances) ; ${r.pages + rattrapes} pages lues en ${duree()} ; ${manques} sans réponse (${refusRien} refus « rien de publié » ignorés) ; ${aRelire.length} jours encore à relire ; ${efface} jours passés effacés ; ${nbDoubles} films proposés en VO et en VF.`);
  if (DRY_RUN) noter("Essai à blanc : rien n'a été écrit dans la base.");
  finir(0);
}
