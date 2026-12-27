// Calcul des temps de trajet entre tous les cinémas de Paris (étape 5 de MatchCut), lancé par GitHub Actions une fois par
// mois (.github/workflows/trajets.yml). Gratuit et sans clé :
//   - position de chaque cinéma : Géoplateforme de l'IGN (géocodage de la Base Adresse Nationale) ;
//   - horaires des transports : données ouvertes d'Île-de-France Mobilités (GTFS, tous les métros, RER, trams et bus) ;
//   - la méthode est décrite dans trajets-calcul.js.
//
// Variables : FIREBASE_SERVICE_ACCOUNT (secret GitHub), DRY_RUN=1 (calculer sans rien écrire), GTFS_URL (autre adresse du GTFS).
//
// MatchCut France (VILLE=cannes, voir base.js) : horaires du réseau de la ville s'ils sont libres (RESEAUX dans villes.js), sinon
// temps à pied seulement.
//
// Base Firestore (lisible par le site, voir firestore.rules) :
//   trajets/paris  { majLe, jour, cinemas: [id…], temps: [texte…], marche: [texte…], positions: { id: { lat, lon } }, bilan }
//     temps  : porte à porte, le plus rapide entre la marche et les transports (minutes), une ligne par cinéma (encoderTable)
//     marche : à pied seulement (minutes), même format
import { appendFileSync, createReadStream, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { execFileSync } from "node:child_process";
import { VILLE, ouvrirBase, cinemasATraiter } from "./base.js";
import {
  lireLigneCsv, secondes, servicesDuJour, jourDeReference, grille, matriceTemps, symetriser, encoderTable,
  minutesMarche, DETOUR, VITESSE_MARCHE, RAYON_CORRESPONDANCE, CHANGEMENT,
} from "./trajets-calcul.js";
import { reseauDe } from "./villes.js";

const CINEMAS = await cinemasATraiter();
const DRY_RUN = process.env.DRY_RUN === "1";
const DOSSIER = process.env.DOSSIER_GTFS || "/tmp/gtfs";
const RESEAU = VILLE ? reseauDe(VILLE) : { nom: "IDFM" };
const SOURCES_GTFS = VILLE ? [process.env.GTFS_URL, RESEAU?.url].filter(Boolean) : [
  process.env.GTFS_URL,
  "https://eu.ftp.opendatasoft.com/stif/GTFS/IDFM-gtfs.zip",
  "https://data.iledefrance-mobilites.fr/explore/dataset/offre-horaires-tc-gtfs-idfm/files/a925e164271e4bca93433756d6a340d1/download/",
  "https://transport.data.gouv.fr/resources/80921/download",
].filter(Boolean);
// Paris et un peu autour (les correspondances par la proche banlieue restent possibles)
let ZONE = { latMin: 48.78, latMax: 48.95, lonMin: 2.18, lonMax: 2.52 };
const dansZone = (lat, lon) => lat >= ZONE.latMin && lat <= ZONE.latMax && lon >= ZONE.lonMin && lon <= ZONE.lonMax;
// Positions corrigées à la main quand le géocodage se trompe : { idCinema: [lat, lon] }
const POSITIONS_FIXES = {};

const resume = [];
const noter = (l) => { console.log(l); resume.push(l); };
const finir = (code = 0) => {
  if (process.env.GITHUB_STEP_SUMMARY) { try { appendFileSync(process.env.GITHUB_STEP_SUMMARY, resume.map(l => `- ${l}`).join("\n") + "\n"); } catch {} }
  process.exit(code);
};
const debut = Date.now();
const duree = () => `${Math.round((Date.now() - debut) / 1000)} s`;
const pause = (ms) => new Promise(r => setTimeout(r, ms));
const UA = { "User-Agent": "CineProg/1.0 (calcul des trajets entre cinémas, https://cine-prog.web.app)" };

// ============================== 1. position des cinémas ==============================
function adresseNettoyee(adresse) {
  return adresse
    .replace(/\s+et\s+\d+.*?(?=\b\d{5}\b)/i, " ")     // « 140, bd de Clichy et 8, av de Clichy 75018 » → première adresse
    .replace(/\bbd\b\.?/gi, "boulevard").replace(/\bav\b\.?/gi, "avenue").replace(/\bfg\b\.?/gi, "faubourg")
    .replace(/,/g, " ").replace(/\s+/g, " ").trim();
}
async function geocoder(c) {
  if (POSITIONS_FIXES[c.id]) return { pos: POSITIONS_FIXES[c.id], score: 1, label: "position corrigée à la main" };
  const q = adresseNettoyee(c.adresse);
  const cp = (c.adresse.match(/\b\d{5}\b(?=\D*$)/) || [])[0];   // code postal, en fin d'adresse
  const urls = [
    `https://data.geopf.fr/geocodage/search?q=${encodeURIComponent(q)}&limit=1${cp ? `&postcode=${cp}` : ""}`,
    `https://api-adresse.data.gouv.fr/search/?q=${encodeURIComponent(q)}&limit=1${cp ? `&postcode=${cp}` : ""}`,
  ];
  for (const url of urls) {
    for (let essai = 0; essai < 3; essai++) {
      try {
        const rep = await fetch(url, { headers: UA, signal: AbortSignal.timeout(20000) });
        if (rep.status === 429 || rep.status >= 500) { await pause(2000 * (essai + 1)); continue; }
        if (!rep.ok) break;
        const f = (await rep.json()).features?.[0];
        if (!f) break;
        const [lon, lat] = f.geometry.coordinates;
        return { pos: [lat, lon], score: f.properties.score, label: f.properties.label };
      } catch { await pause(2000 * (essai + 1)); }
    }
  }
  return null;
}
const positions = [];
const douteuses = [];
for (const c of CINEMAS) {
  const g = await geocoder(c);
  if (!g || (!VILLE && !dansZone(...g.pos))) { noter(`❌ ${c.nom} (${c.adresse}) : adresse introuvable, cinéma laissé de côté.`); continue; }
  if (g.score < 0.6) douteuses.push(`${c.nom} : « ${c.adresse} » → ${g.label} (score ${g.score.toFixed(2)})`);
  positions.push({ ...c, pos: g.pos.map(x => Math.round(x * 1e5) / 1e5), label: g.label });
  await pause(150);
}
noter(`Positions trouvées pour ${positions.length} cinémas sur ${CINEMAS.length} (${duree()}).`);
for (const d of douteuses) noter(`⚠️ À vérifier : ${d}`);
if (positions.length < 2) finir(VILLE ? 0 : 1);          // (une ville d'un seul cinéma n'a pas de trajets)
const ids = positions.map(c => c.id);
const points = positions.map(c => c.pos);
const marche = symetriser(points.map((a, i) => points.map((b, j) => (i === j ? 0 : minutesMarche(a, b)))));

// document trajets/paris (trajets/ville pour une ville de MatchCut France)
async function enregistrer(temps, jour, bilan, code = 0) {
  const doc = {
    jour, cinemas: ids, temps: encoderTable(ids, temps), marche: encoderTable(ids, marche),
    positions: Object.fromEntries(positions.map(c => [c.id, { lat: c.pos[0], lon: c.pos[1] }])),
    bilan: { ...bilan, cinemas: ids.length, sansPosition: CINEMAS.length - ids.length },
  };
  mkdirSync(DOSSIER, { recursive: true });
  writeFileSync(`${DOSSIER}/trajets.json`, JSON.stringify(doc));
  if (DRY_RUN) { noter("Essai à blanc : rien n'a été écrit dans la base."); finir(code); }
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) { noter("Secret FIREBASE_SERVICE_ACCOUNT absent : impossible d'écrire dans la base."); finir(1); }
  const { racine, Timestamp } = await ouvrirBase();
  await racine.collection("trajets").doc(VILLE ? "ville" : "paris").set({ ...doc, majLe: Timestamp.fromDate(new Date()) });
  noter(`✅ Tableau des trajets enregistré dans la base (${duree()}).`);
  finir(code);
}
const aPiedSeulement = (code) => {
  noter(`Temps à pied calculés pour ${ids.length} cinémas.`);
  return enregistrer(marche, new Date().toISOString().slice(0, 10), { mode: "marche" }, code);
};
if (VILLE && !SOURCES_GTFS.length) await aPiedSeulement(0);
if (VILLE) {                                             // les cinémas de la ville et environ 3 km autour
  const lats = points.map(p => p[0]), lons = points.map(p => p[1]);
  ZONE = { latMin: Math.min(...lats) - 0.03, latMax: Math.max(...lats) + 0.03, lonMin: Math.min(...lons) - 0.04, lonMax: Math.max(...lons) + 0.04 };
}

// identifiants envoyés seulement à l'adresse du réseau qui les demande
const entetes = (url) => RESEAU.compte && url === RESEAU.url
  ? { ...UA, Authorization: `Basic ${Buffer.from(`${process.env.GRANDLYON_COMPTE}:${process.env.GRANDLYON_MOT_DE_PASSE}`).toString("base64")}` } : UA;

// ============================== 2. horaires des transports (GTFS) ==============================
mkdirSync(DOSSIER, { recursive: true });
const zip = `${DOSSIER}/gtfs.zip`;
let telecharge = false;
// trois essais par adresse : le portail de Lyon ne répond pas toujours du premier coup
for (const [n, url] of SOURCES_GTFS.flatMap(u => [[0, u], [1, u], [2, u]])) {
  if (n) await new Promise(r => setTimeout(r, n * 15000));
  try {
    console.log(`Téléchargement du GTFS : ${url}`);
    const rep = await fetch(url, { headers: entetes(url), redirect: "follow", signal: AbortSignal.timeout(600000) });
    if (!rep.ok) { console.log(`  HTTP ${rep.status}`); continue; }
    const octets = Buffer.from(await rep.arrayBuffer());
    if (octets.length < 1e6 || octets[0] !== 0x50) { console.log(`  pas un fichier zip (${octets.length} octets)`); continue; }
    writeFileSync(zip, octets);
    noter(`Horaires ${RESEAU.nom} téléchargés (${Math.round(octets.length / 1e6)} Mo, ${duree()}).`);
    telecharge = true;
    break;
  } catch (e) { console.log(`  échec : ${e.message}${e.cause ? ` (${e.cause.code || e.cause.message})` : ""}`); }
}
if (!telecharge && VILLE) {                             // temps à pied en attendant ; l'erreur fait recommencer au passage suivant
  noter(`❌ Impossible de télécharger les horaires ${RESEAU.nom}.`);
  await aPiedSeulement(1);
}
if (!telecharge) { noter("❌ Impossible de télécharger les horaires d'Île-de-France Mobilités. Rien n'a été modifié."); finir(1); }
const fichiers = ["stops.txt", "trips.txt", "calendar.txt", "calendar_dates.txt", "stop_times.txt", "transfers.txt"];
for (const f of fichiers) rmSync(`${DOSSIER}/${f}`, { force: true });      // pas de reste d'une autre ville
try { execFileSync("unzip", ["-o", "-q", zip, ...fichiers, "-d", DOSSIER], { stdio: "inherit" }); }
catch (e) { if (e.status !== 11) throw e; }              // 11 : un fichier facultatif manque (calendar.txt, transfers.txt…)

// lit un fichier GTFS ligne à ligne : surLigne(valeurs, colonnes) ; colonnes : nom → position
async function parcourir(nom, surLigne) {
  const chemin = `${DOSSIER}/${nom}`;
  if (!existsSync(chemin)) return false;
  let colonnes = null;
  for await (const ligne of createInterface({ input: createReadStream(chemin), crlfDelay: Infinity })) {
    if (!ligne) continue;
    if (!colonnes) { colonnes = Object.fromEntries(lireLigneCsv(ligne.replace(/^﻿/, "")).map((n, i) => [n.trim(), i])); continue; }
    surLigne(lireLigneCsv(ligne), colonnes);
  }
  return true;
}
const objets = async (nom) => { const l = []; await parcourir(nom, (v, c) => l.push(Object.fromEntries(Object.entries(c).map(([k, i]) => [k, v[i]])))); return l; };

// arrêts (quais) dans la zone
const indexArret = new Map(), arrets = [];
await parcourir("stops.txt", (v, c) => {
  const type = v[c.location_type] || "0";
  if (type !== "0") return;
  const lat = Number(v[c.stop_lat]), lon = Number(v[c.stop_lon]);
  if (!dansZone(lat, lon)) return;
  indexArret.set(v[c.stop_id], arrets.length);
  arrets.push([lat, lon]);
});
// jour de référence et services qui roulent ce jour-là
const aujourdhui = new Date().toISOString().slice(0, 10);
const jour = jourDeReference(aujourdhui);
const services = servicesDuJour(jour.replace(/-/g, ""), await objets("calendar.txt"), await objets("calendar_dates.txt"));
const indexCourse = new Map();
await parcourir("trips.txt", (v, c) => { if (services.has(v[c.service_id])) indexCourse.set(v[c.trip_id], indexCourse.size); });
noter(`Jour de référence : jeudi ${jour}, ${indexCourse.size} courses de transports, ${arrets.length} arrêts dans ${VILLE ? "la zone" : "Paris et autour"}.`);
if (VILLE && !indexCourse.size) { noter(`❌ Aucune course ${RESEAU.nom} ce jour-là.`); await aPiedSeulement(1); }

// passages des courses retenues, de 17 h à 2 h du matin
const H_MIN = 17 * 3600, H_MAX = 26 * 3600;
const passages = new Map();     // course → [[ordre, arrêt, arrivée, départ]]
let lignes = 0;
await parcourir("stop_times.txt", (v, c) => {
  lignes++;
  const k = indexCourse.get(v[c.trip_id]);
  if (k === undefined) return;
  const s = indexArret.get(v[c.stop_id]);
  const a = secondes(v[c.arrival_time]), d = secondes(v[c.departure_time]) ?? a;
  if (a === null && d === null) return;
  if ((d ?? a) < H_MIN - 3 * 3600 || (a ?? d) > H_MAX) return;
  if (!passages.has(k)) passages.set(k, []);
  passages.get(k).push([Number(v[c.stop_sequence]), s ?? -1, a ?? d, d ?? a]);
});
const troncons = [];
for (const [k, l] of passages) {
  l.sort((x, y) => x[0] - y[0]);
  for (let i = 0; i + 1 < l.length; i++) {
    const [, s1, , d1] = l[i], [, s2, a2] = l[i + 1];
    if (s1 < 0 || s2 < 0 || d1 < H_MIN || d1 > H_MAX || a2 < d1) continue;
    troncons.push([d1, a2, s1, s2, k]);
  }
}
passages.clear();
troncons.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
const reseau = {
  nbArrets: arrets.length, nbCourses: indexCourse.size,
  hDep: Int32Array.from(troncons, t => t[0]), hArr: Int32Array.from(troncons, t => t[1]),
  dep: Int32Array.from(troncons, t => t[2]), arr: Int32Array.from(troncons, t => t[3]), course: Int32Array.from(troncons, t => t[4]),
  pietons: arrets.map(() => []),
};
noter(`${troncons.length} trajets entre deux arrêts le soir (sur ${lignes} lignes d'horaires lues, ${duree()}).`);
troncons.length = 0;

// correspondances à pied : temps d'IDFM (transfers.txt) s'il existe, sinon à pied jusqu'à 400 m
const correspondances = new Map();
await parcourir("transfers.txt", (v, c) => {
  const a = indexArret.get(v[c.from_stop_id]), b = indexArret.get(v[c.to_stop_id]), t = Number(v[c.min_transfer_time]);
  if (a === undefined || b === undefined || a === b || !Number.isFinite(t) || v[c.transfer_type] === "3") return;
  correspondances.set(`${a}|${b}`, t);
});
const proches = grille(arrets);
let nbPietons = 0;
arrets.forEach((p, a) => {
  for (const { i: b, d } of proches(p, RAYON_CORRESPONDANCE)) {
    if (a === b) continue;
    const t = correspondances.get(`${a}|${b}`) ?? Math.round(d * DETOUR / VITESSE_MARCHE * 60 + CHANGEMENT);
    reseau.pietons[a].push([b, t]); nbPietons++;
    correspondances.delete(`${a}|${b}`);
  }
});
for (const [k, t] of correspondances) { const [a, b] = k.split("|").map(Number); reseau.pietons[a].push([b, t]); nbPietons++; }
console.log(`${nbPietons} correspondances à pied entre arrêts.`);

// ============================== 3. calcul ==============================
const departs = [];
for (let t = 18 * 3600; t <= 22 * 3600 + 50 * 60; t += 600) departs.push(t);
const orientee = matriceTemps(points, reseau, arrets, departs, { journal: console.log });
const temps = symetriser(orientee);
noter(`Temps calculés pour ${ids.length * (ids.length - 1) / 2} paires de cinémas (${duree()}).`);

// comparaison avec les temps relevés par Julien sur Google Maps pour Séquence-Plan (porte à porte, en soirée)
const REPERES = [["C0159", "C0050", 15], ["C0159", "C0089", 20], ["C0159", "C0026", 20], ["C0159", "C2954", 20], ["C0159", "C0144", 15],
  ["C0050", "C0089", 25], ["C0050", "C0026", 20], ["C0050", "C2954", 25], ["C0050", "C0144", 20], ["C0089", "C0026", 25],
  ["C0089", "C2954", 30], ["C0089", "C0144", 20], ["C0026", "C2954", 15], ["C0026", "C0144", 25], ["C2954", "C0144", 25]];
const nom = (id) => CINEMAS.find(c => c.id === id)?.nom || id;
const ecarts = [];
for (const [a, b, g] of REPERES) {
  const i = ids.indexOf(a), j = ids.indexOf(b);
  if (i < 0 || j < 0) continue;
  ecarts.push(temps[i][j] - g);
  noter(`Repère ${nom(a)} ↔ ${nom(b)} : ${temps[i][j]} min calculées, ${g} min sur Google Maps (à pied : ${marche[i][j]} min).`);
}
if (ecarts.length) noter(`Écart moyen avec Google Maps : ${(ecarts.reduce((s, x) => s + x, 0) / ecarts.length).toFixed(1)} min.`);
const plats = temps.flatMap((l, i) => l.slice(i + 1)).filter(Number.isFinite).sort((a, b) => a - b);
noter(`Trajets : ${plats[0]} à ${plats[plats.length - 1]} min, médiane ${plats[plats.length >> 1]} min.`);
const inconnus = temps.flatMap((l, i) => l.slice(i + 1)).filter(v => !Number.isFinite(v)).length;
if (inconnus) noter(`⚠️ ${inconnus} paires sans temps.`);
if (VILLE) noter(`Depuis ${nom(ids[0])} : ${ids.slice(1).map((id, i) => `${nom(id)} ${temps[0][i + 1]} (à pied ${marche[0][i + 1]})`).join(", ")}.`);

// ============================== 4. écriture ==============================
await enregistrer(temps, jour, { departs: "18:00 à 22:50, toutes les 10 min" });
