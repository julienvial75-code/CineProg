// Connexion Google facultative (étape 8) : retrouver ses réglages sur ses autres appareils.
// Les réglages restent d'abord dans le navigateur (clés « cineprog.* ») ; avec un compte, une copie va dans la base,
// document utilisateurs/{uid} : { donnees: { cle: { v: "texte tel que rangé dans le navigateur", t: date de modification en ms } } }.
// Module pur (aucune lecture de base) : testé dans tests/synchro.test.js.

// Réglages copiés dans le compte. Doit rester identique à la liste de firestore.rules (utilisateurs/{uid}).
export const CLES = ["salles", "dispos", "empechements", "soirees", "reglages", "vo", "vue", "nbFilms", "vus", "ecartes", "decor"];
const TAILLE_MAX = 200000;        // une valeur plus longue n'est pas copiée (le document de la base est limité à 1 Mo)

const lireJson = (t, defaut) => { try { const o = JSON.parse(t); return o ?? defaut; } catch { return defaut; } };
const valide = (x) => x && typeof x.v === "string" && x.v.length <= TAILLE_MAX;
const date = (x) => (Number.isFinite(x?.t) ? x.t : 0);

// Réunit deux valeurs d'un même réglage, à la première connexion d'un appareil : rien de ce qui a été préparé
// sur l'un ou l'autre appareil ne doit se perdre. Les listes (salles, empêchements, épingles, films vus ou écartés) s'additionnent, le reste suit le compte.
export function reunir(cle, local, distant) {
  if (cle === "salles") {
    const a = lireJson(local, []), b = lireJson(distant, []);
    if (!Array.isArray(a) || !Array.isArray(b)) return distant;
    return JSON.stringify([...new Set([...b, ...a])]);
  }
  if (cle === "empechements") {
    const a = lireJson(local, []), b = lireJson(distant, []);
    if (!Array.isArray(a) || !Array.isArray(b)) return distant;
    const ids = new Set(b.map(e => e?.id));
    return JSON.stringify([...b, ...a.filter(e => e && !ids.has(e.id))]);
  }
  if (cle === "vus" || cle === "ecartes") {
    const a = lireJson(local, []), b = lireJson(distant, []);
    if (!Array.isArray(a) || !Array.isArray(b)) return distant;
    // même film des deux côtés : le marquage le plus récent, avec le dernier jour d'affiche le plus tardif
    const parId = new Map(a.filter(v => v && v.film != null).map(v => [String(v.film), v]));
    const ids = new Set(b.map(v => String(v?.film)));
    const fusion = (v) => {
      const l = v && parId.get(String(v.film));
      if (!l) return v;
      const plusRecent = String(l.le || "") > String(v.le || "") ? l : v;
      const aff = [l.aff, v.aff].filter(Boolean).sort().pop();
      return aff ? { ...plusRecent, aff } : plusRecent;
    };
    return JSON.stringify([...b.map(fusion), ...a.filter(v => v && !ids.has(String(v.film)))]);
  }
  if (cle === "soirees") {
    const a = lireJson(local, {}), b = lireJson(distant, {});
    if (typeof a !== "object" || typeof b !== "object" || Array.isArray(a) || Array.isArray(b)) return distant;
    const res = { ...b };
    for (const [jour, l] of Object.entries(a)) {
      if (!Array.isArray(l)) continue;
      const deja = Array.isArray(res[jour]) ? res[jour] : [];
      const vus = new Set(deja.map(x => `${x?.cinema}|${x?.film}|${x?.heure}`));
      res[jour] = [...deja, ...l.filter(x => !vus.has(`${x?.cinema}|${x?.film}|${x?.heure}`))];
    }
    return JSON.stringify(res);       // doublons et 8 séances par jour au plus : remis en ordre à la lecture (lireEpingles)
  }
  return distant;
}

// Fusionne les réglages de cet appareil et ceux du compte. local, distant = { cle: { v, t } } (clé absente : jamais réglée).
// premiere = vrai à la première connexion de ce compte sur cet appareil : les deux côtés sont réunis (reunir) ;
// ensuite, pour chaque réglage, la modification la plus récente gagne.
// Rend { donnees, versLocal, versDistant } : les réglages fusionnés, les clés à réécrire dans le navigateur,
// et s'il faut renvoyer une copie au compte.
export function fusionner(local = {}, distant = {}, { premiere = false, maintenant = Date.now() } = {}) {
  const donnees = {}, versLocal = [];
  let versDistant = false;
  for (const cle of CLES) {
    const l = valide(local[cle]) ? local[cle] : null, d = valide(distant[cle]) ? distant[cle] : null;
    let choix;
    if (!l && !d) continue;
    if (!d) choix = l;
    else if (!l) choix = d;
    else if (l.v === d.v) choix = date(l) >= date(d) ? l : d;
    else if (premiere) {
      const v = reunir(cle, l.v, d.v);
      choix = v === d.v ? d : { v, t: maintenant };
    } else choix = date(l) > date(d) ? l : d;
    donnees[cle] = { v: choix.v, t: date(choix) };
    if (!l || l.v !== choix.v) versLocal.push(cle);
    if (!d || d.v !== choix.v || date(d) !== date(choix)) versDistant = true;
  }
  return { donnees, versLocal, versDistant };
}

// Fichier « mes données » (export RGPD) : tout ce que le site garde pour ce compte, lisible.
export function exportDonnees({ email, uid, donnees, maintenant = new Date() }) {
  const reglages = {};
  for (const cle of CLES) if (donnees?.[cle]) reglages[cle] = { valeur: lireJson(donnees[cle].v, donnees[cle].v), modifie: new Date(date(donnees[cle])).toISOString() };
  return JSON.stringify({ site: "MatchCut — https://cine-prog.web.app", exporte: maintenant.toISOString(), compte: { email, uid }, reglages }, null, 2);
}
