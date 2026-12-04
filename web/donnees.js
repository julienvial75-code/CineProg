// Lecture de la base (Firestore), directement par son adresse web publique : pas de bibliothèque Firebase à charger,
// et seulement de la lecture (la base refuse toute écriture depuis le site, voir firestore.rules).
// Tout ce qui est lu est gardé dans le navigateur jusqu'au relevé suivant (web/logique/cache.js) : le quota gratuit est de
// 50 000 lectures par jour pour tout le site.
//   etat/cinemas               la liste des cinémas, en un seul document (sinon la collection cinemas/{id})
//   seances/{id}_{AAAA-MM-JJ}  les séances d'un cinéma pour un jour (lues pour les salles choisies et le jour affiché)
//   etat/releve                la date du dernier relevé des horaires
//   etat/versions              les films proposés aussi en VO dans Paris (filtre VO)
import { CONFIG } from "./config.js";
import { CLE_CACHE, tamponReleve, choisirCache, lireCache, enregistrerCache } from "./logique/cache.js";

const { projectId, apiKey } = CONFIG.firebase;
const RACINE = `projects/${projectId}/databases/(default)/documents`;
const API = `https://firestore.googleapis.com/v1/${RACINE}`;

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
  try { garde = lireCache(stockage()?.getItem(CLE_CACHE)); } catch {}
  memo = choisirCache(garde, tamponReleve(e));
  return memo;
}
const garder = () => enregistrerCache(stockage(), memo);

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
  const manquants = ids.filter(id => !(`${id}_${jour}` in cache));
  for (let i = 0; i < manquants.length; i += 100) {
    const lot = manquants.slice(i, i + 100);
    const j = await lireJson(`${API.replace(/\/documents$/, "/documents:batchGet")}?key=${apiKey}`, {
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
  try { c.trajets = await lireDoc("trajets/paris"); garder(); } catch { return null; }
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
