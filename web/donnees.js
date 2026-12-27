// Lecture de la base (Firestore), directement par son adresse web publique : pas de bibliothèque Firebase à charger,
// et seulement de la lecture (la base refuse toute écriture depuis le site, voir firestore.rules).
// Tout ce qui est lu est gardé dans le navigateur jusqu'au relevé suivant (web/logique/cache.js) : le quota gratuit est de
// 50 000 lectures par jour pour tout le site.
//   etat/cinemas               la liste des cinémas, en un seul document (sinon la collection cinemas/{id})
//   seances/{id}_{AAAA-MM-JJ}  les séances d'un cinéma pour un jour (lues pour les salles choisies et le jour affiché)
//   etat/releve                la date du dernier relevé des horaires
//   etat/versions              les films proposés aussi en VO dans Paris (filtre VO)
//   jours/{AAAA-MM-JJ}         toutes les salles d'un jour en un document (case « Tous les cinémas », web/logique/tous.js)
//   etat/films                 toutes les séances en un document compact (barre des jours, web/logique/index-films.js)
//   etat/nouveautes            les nouveaux films de la semaine, salle par salle (fenêtre « Quoi de neuf », web/logique/nouveautes.js)
import { CONFIG } from "./config.js";
import { VILLE } from "./ville.js";
import { deplierJour } from "./logique/tous.js";
import { indexValide } from "./logique/index-films.js";
import { CLE_CACHE, tamponReleve, choisirCache, lireCache, enregistrerCache } from "./logique/cache.js";

const { projectId, apiKey } = CONFIG.firebase;
const BASE = `projects/${projectId}/databases/(default)/documents`;
// MatchCut France : les mêmes documents, rangés sous villes/{ville}/
const RACINE = VILLE ? `${BASE}/villes/${VILLE}` : BASE;
const SERVEUR = "https://firestore.googleapis.com/v1";
const API = `${SERVEUR}/${RACINE}`;
const CLE = VILLE ? `${CLE_CACHE}@${VILLE}` : CLE_CACHE;

// Valeur Firestore (format REST : { stringValue: "…" }, { mapValue: { fields } }…) → valeur JavaScript
export function depuisFirestore(v) {
  if (!v || typeof v !== "object") return null;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("booleanValue" in v) return v.booleanValue;
  if ("timestampValue" in v) return v.timestampValue;
  if ("nullValue" in v) return null;
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(depuisFirestore);
  if ("mapValue" in v) return champs(v.mapValue.fields);
  return null;
}
export const champs = (fields) => Object.fromEntries(Object.entries(fields || {}).map(([k, x]) => [k, depuisFirestore(x)]));
const idDe = (name) => name.split("/").pop();

async function lireJson(url, options) {
  const rep = await fetch(url, options);
  if (!rep.ok) { const e = new Error(`La base ne répond pas (erreur ${rep.status}).`); e.status = rep.status; throw e; }
  return rep.json();
}
const lireDoc = async (chemin) => champs((await lireJson(`${API}/${chemin}?key=${apiKey}`)).fields);

// ------------------------- copie locale (web/logique/cache.js) -------------------------
// etat/releve n'est lu qu'une fois par visite : il sert de tampon pour la copie locale et donne la date de mise à jour.
let releve;
const lireReleve = () => (releve ??= lireDoc("etat/releve").catch(() => null));
const stockage = () => { try { return window.localStorage; } catch { return null; } };
let memo;
async function copie() {
  if (memo) return memo;
  const e = await lireReleve();
  let garde = null;
  try { garde = lireCache(stockage()?.getItem(CLE)); } catch {}
  memo = choisirCache(garde, tamponReleve(e));
  return memo;
}
const garder = () => enregistrerCache(stockage(), memo, CLE);

// MatchCut France : villes prêtes, pour le menu ([{ id, nom }]), relues à chaque visite (une lecture) ; la copie locale sert si la base ne répond pas. Site de Paris : liste vide, rien de lu.
export async function chargerVilles() {
  if (!VILLE) return [];
  const c = await copie();
  try {
    c.villes = (champs((await lireJson(`${SERVEUR}/${BASE}/etat/villes?key=${apiKey}`)).fields).liste || []).map(({ id, nom }) => ({ id, nom }));
    garder();
  } catch (e) { if (!c.villes) throw e; }
  return c.villes;
}

// Tous les cinémas : [{ id, nom, adresse, arrondissement, actif }]. Une seule lecture (etat/cinemas, écrit par le relevé) ;
// tant que ce document n'existe pas, la collection cinemas (une lecture par cinéma).
export async function chargerCinemas() {
  const c = await copie();
  if (c.cinemas?.length) return c.cinemas;
  let res;
  try {
    res = (await lireDoc("etat/cinemas")).liste;
  } catch (e) { if (e.status !== 404) throw e; }
  if (!Array.isArray(res) || !res.length) {
    res = [];
    let page = "";
    do {
      const j = await lireJson(`${API}/cinemas?pageSize=300&key=${apiKey}${page ? `&pageToken=${encodeURIComponent(page)}` : ""}`);
      for (const d of j.documents || []) res.push({ id: idDe(d.name), ...champs(d.fields) });
      page = j.nextPageToken || "";
    } while (page);
  }
  c.cinemas = res.map(({ id, nom, adresse, arrondissement, actif }) => ({ id, nom, adresse, arrondissement, actif }));
  garder();
  return c.cinemas;
}

// Séances des cinémas donnés pour un jour, en une seule demande : [{ cinema, jour, films }] (les jours sans document sont omis).
// Gardées dans la copie locale jusqu'au prochain relevé.
export async function chargerSeances(ids, jour) {
  const c = await copie();
  const cache = c.seances;
  // jour déjà lu avec « Tous les cinémas » : les salles choisies y sont, rien à relire
  const tous = c.jours?.[jour];
  if (tous) {
    const parCinema = new Map(deplierJour(tous, jour).map(d => [d.cinema, d]));
    return ids.map(id => (`${id}_${jour}` in cache ? cache[`${id}_${jour}`] : parCinema.get(id)) || null).filter(Boolean);
  }
  const manquants = ids.filter(id => !(`${id}_${jour}` in cache));
  for (let i = 0; i < manquants.length; i += 100) {
    const lot = manquants.slice(i, i + 100);
    const j = await lireJson(`${SERVEUR}/${BASE}:batchGet?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ documents: lot.map(id => `${RACINE}/seances/${id}_${jour}`) }),
    });
    for (const x of j) {
      if (x.found) { const { majLe, ...doc } = champs(x.found.fields); cache[idDe(x.found.name)] = doc; }
      else if (x.missing) cache[idDe(x.missing)] = null;
    }
  }
  if (manquants.length) {
    // les jours passés n'ont plus d'intérêt
    const auj = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
    for (const k of Object.keys(cache)) if (k.slice(-10) < auj) delete cache[k];
    garder();
  }
  return ids.map(id => cache[`${id}_${jour}`]).filter(Boolean);
}

// « Tous les cinémas » : les séances de toutes les salles relevées pour un jour, en UNE lecture (jours/{jour}, écrit par le
// relevé) : [{ cinema, jour, films }]. Gardées dans la copie locale jusqu'au prochain relevé, au plus JOURS_GARDES jours
// (un jour pèse environ 200 Ko, le stockage du navigateur en permet environ 5 Mo).
// Document absent (relevé pas encore passé depuis la mise en ligne) : null, la page le dit ; jamais 110 lectures.
const JOURS_GARDES = 6;
export async function chargerTous(jour) {
  const c = await copie();
  c.jours ||= {};
  if (!c.jours[jour]) {
    let doc;
    try { doc = await lireDoc(`jours/${jour}`); } catch (e) { if (e.status === 404) return null; throw e; }
    const { films = [], salles = [] } = doc;
    c.jours[jour] = { films, salles };
    const auj = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
    const gardes = Object.keys(c.jours).filter(j => j >= auj).sort();
    for (const j of Object.keys(c.jours)) if (j < auj) delete c.jours[j];
    // les plus éloignés du jour demandé partent d'abord
    const loin = gardes.filter(j => j !== jour).sort((a, b) => Math.abs(Date.parse(b) - Date.parse(jour)) - Math.abs(Date.parse(a) - Date.parse(jour)));
    while (Object.keys(c.jours).length > JOURS_GARDES && loin.length) delete c.jours[loin.shift()];
    garder();
  }
  return deplierJour(c.jours[jour], jour);
}

// Date du dernier relevé des horaires (texte ISO), ou null
export async function dernierReleve() {
  const e = await lireReleve();
  if (!e) return null;
  const dates = [e.complet?.termine && e.complet.fin, e.quotidien?.termine && e.quotidien.fin].filter(Boolean).sort();
  return dates.pop() || null;
}

// Semaine du dernier passage complet (son mercredi, « AAAA-MM-JJ »), ou null : sert à savoir où s'arrête le programme complet.
export async function semaineComplete() {
  const e = await lireReleve();
  return e?.complet?.termine ? e.complet.semaine || null : null;
}

// Tableau des temps de trajet entre cinémas (calcul mensuel, releve/trajets.js) : { cinemas, temps, marche, jour, majLe }, ou
// null s'il n'est pas encore calculé ou si la base ne répond pas.
export async function chargerTrajets() {
  const c = await copie();
  if (c.trajets) return c.trajets;
  try { c.trajets = await lireDoc(VILLE ? "trajets/ville" : "trajets/paris"); garder(); } catch { return null; }
  return c.trajets;
}

// Films proposés aussi en VO quelque part dans Paris (relevé, etat/versions) : le filtre VO n'écarte que leur VF.
// Ensemble vide s'il n'est pas encore calculé ou si la base ne répond pas (le site juge alors sur les salles choisies).
export async function chargerDoubles() {
  const c = await copie();
  if (!c.doubles) {
    try { c.doubles = ((await lireDoc("etat/versions")).doubles || []).map(String); garder(); } catch { return new Set(); }
  }
  return new Set(c.doubles);
}

// Barre des jours : l'index compact de toutes les séances (etat/films, écrit par le relevé), en UNE lecture par visite, gardé
// jusqu'au prochain relevé. null s'il n'est pas encore écrit ou si la base ne répond pas (la barre garde alors tous les jours).
// Un index d'une version précédente, gardé dans la copie locale, est relu.
let indexEnCours;
export async function chargerIndexFilms() {
  const c = await copie();
  if (indexValide(c.index)) return c.index;
  indexEnCours ??= lireDoc("etat/films").then(({ v, films = [] }) => { c.index = { v, films }; garder(); return c.index; }).catch(() => null);
  return indexEnCours;
}

// Dernier relevé (etat/releve, déjà lu une fois par visite) : sert à savoir s'il y a une fenêtre « Quoi de neuf » à montrer.
export const etatReleve = () => lireReleve();

// « Quoi de neuf » : les nouveautés de la semaine relevée (etat/nouveautes, écrit par le passage complet du mardi), lues
// seulement quand la fenêtre est à montrer (une fois par appareil et par semaine) ou rouverte, et gardées dans la copie locale.
// null si le document manque ou ne correspond pas à la semaine demandée ; erreur si la base ne répond pas.
export async function chargerNouveautes(semaine) {
  const c = await copie();
  if (c.nouveautes?.semaine !== semaine) {
    let doc;
    try { doc = await lireDoc("etat/nouveautes"); } catch (e) { if (e.status === 404) return null; throw e; }
    const { semaine: s, reference, films = [] } = doc;
    c.nouveautes = { semaine: s, reference, films };
    garder();
  }
  return c.nouveautes?.semaine === semaine ? c.nouveautes : null;
}
