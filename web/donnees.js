// Lecture de la base (Firestore), directement par son adresse web publique : pas de bibliothèque Firebase à charger,
// et seulement de la lecture (la base refuse toute écriture depuis le site, voir firestore.rules).
//   cinemas/{id}               la liste des cinémas (une seule lecture, gardée pour la visite)
//   seances/{id}_{AAAA-MM-JJ}  les séances d'un cinéma pour un jour (lues pour les salles choisies et le jour affiché)
//   etat/releve                la date du dernier relevé des horaires
//   etat/versions              les films proposés aussi en VO dans Paris (filtre VO)
import { CONFIG } from "./config.js";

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
  if (!rep.ok) throw new Error(`La base ne répond pas (erreur ${rep.status}).`);
  return rep.json();
}

// Tous les cinémas : [{ id, nom, adresse, arrondissement, actif }]
let cinemas = null;
export async function chargerCinemas() {
  if (cinemas) return cinemas;
  const res = [];
  let page = "";
  do {
    const j = await lireJson(`${API}/cinemas?pageSize=300&key=${apiKey}${page ? `&pageToken=${encodeURIComponent(page)}` : ""}`);
    for (const d of j.documents || []) res.push({ id: idDe(d.name), ...champs(d.fields) });
    page = j.nextPageToken || "";
  } while (page);
  cinemas = res;
  return res;
}

// Séances des cinémas donnés pour un jour, en une seule demande : [{ cinema, jour, films }] (les jours sans document sont omis).
// Gardées en mémoire pendant la visite.
const cache = new Map();
export async function chargerSeances(ids, jour) {
  const manquants = ids.filter(c => !cache.has(`${c}_${jour}`));
  for (let i = 0; i < manquants.length; i += 100) {
    const lot = manquants.slice(i, i + 100);
    const j = await lireJson(`${API.replace(/\/documents$/, "/documents:batchGet")}?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ documents: lot.map(c => `${RACINE}/seances/${c}_${jour}`) }),
    });
    for (const x of j) {
      if (x.found) cache.set(idDe(x.found.name), champs(x.found.fields));
      else if (x.missing) cache.set(idDe(x.missing), null);
    }
  }
  return ids.map(c => cache.get(`${c}_${jour}`)).filter(Boolean);
}

// Date du dernier relevé des horaires (texte ISO), ou null
export async function dernierReleve() {
  try {
    const e = champs((await lireJson(`${API}/etat/releve?key=${apiKey}`)).fields);
    const dates = [e.complet?.termine && e.complet.fin, e.quotidien?.termine && e.quotidien.fin].filter(Boolean).sort();
    return dates.pop() || null;
  } catch { return null; }
}

// Tableau des temps de trajet entre cinémas (calcul mensuel, releve/trajets.js) : { cinemas, temps, marche, jour, majLe }, ou
// null s'il n'est pas encore calculé ou si la base ne répond pas. Lu une fois par visite.
let trajets;
export async function chargerTrajets() {
  if (trajets !== undefined) return trajets;
  try { trajets = champs((await lireJson(`${API}/trajets/paris?key=${apiKey}`)).fields); } catch { trajets = null; }
  return trajets;
}

// Films proposés aussi en VO quelque part dans Paris (relevé, etat/versions) : le filtre VO n'écarte que leur VF.
// Ensemble vide s'il n'est pas encore calculé ou si la base ne répond pas (le site juge alors sur les salles choisies). Lu une fois par visite.
let doubles;
export async function chargerDoubles() {
  if (doubles) return doubles;
  try { doubles = new Set((champs((await lireJson(`${API}/etat/versions?key=${apiKey}`)).fields).doubles || []).map(String)); }
  catch { doubles = new Set(); }
  return doubles;
}
