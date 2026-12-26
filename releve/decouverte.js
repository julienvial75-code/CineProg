// Trouve les cinémas d'une ville sur AlloCiné (MatchCut France) : à partir du nom de la ville et des communes voisines, la
// recherche de lieu d'AlloCiné donne l'identifiant de chaque commune, puis sa page « Salles de cinéma à … » donne les salles.
// Les salles que cette page oublie (Cineum Cannes, par exemple) viennent de la même recherche de lieu ; leur adresse est lue sur
// leur propre page. Les fonctions de lecture sont pures et testées dans tests/ville.test.js ; decouvrir() reçoit son accès réseau.
import { simplifier } from "../web/logique/programme.js";

export const urlLieu = (nom) => `https://www.allocine.fr/_/localization_city/${encodeURIComponent(nom)}`;
export const urlSalles = (idVille) => `https://www.allocine.fr/salle/cinema/ville-${idVille}/`;
export const urlSalle = (id) => `https://www.allocine.fr/seance/salle_gen_csalle=${id}.html`;

const ENTITES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const texte = (html) => html.replace(/<[^>]+>/g, " ")
  .replace(/&(#x?[0-9a-f]+|\w+);/gi, (tout, e) => e[0] !== "#" ? ENTITES[e.toLowerCase()] ?? tout
    : String.fromCodePoint(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1))))
  .replace(/\s+/g, " ").trim();
// « 79, rue de la République 69002 Lyon 1er arrondissement » → sans la fin (AlloCiné s'y trompe parfois, le code postal suffit)
const adressePropre = (a) => a.replace(/\s+\d+(er|e|ème)\s+arrondissement$/i, "");

// Arrondissement d'après le code postal, à Lyon et Marseille (Paris : releve/cinemas.js) ; null ailleurs.
export function arrondissementDe(adresse) {
  const m = String(adresse || "").match(/\b(?:6900([1-9])|130(0[1-9]|1[0-6]))\b/);
  return m ? Number(m[1] || m[2]) : null;
}
export const cinema = (id, nom, adresse) => ({ id, nom, adresse, arrondissement: arrondissementDe(adresse) });

// Page « Salles de cinéma à … » → cinémas
export function lireSallesDeVille(html) {
  const vus = new Map();
  for (const bloc of String(html).split(/<div class="theater-card\b/).slice(1)) {
    const m = bloc.match(/salle_gen_csalle=(\w+)\.html"[^>]*>([\s\S]*?)<\/a>\s*<\/h2>/);
    const a = bloc.match(/<address[^>]*>([\s\S]*?)<\/address>/);
    if (m && !vus.has(m[1])) vus.set(m[1], cinema(m[1], texte(m[2]), a ? adressePropre(texte(a[1])) : ""));
  }
  return [...vus.values()];
}
// Page d'un cinéma → son adresse, ou null
export function lireAdresse(html) {
  for (const [, a] of String(html).matchAll(/<address[^>]*>([\s\S]*?)<\/address>/g)) if (/\b\d{5}\b/.test(texte(a))) return adressePropre(texte(a));
  return null;
}
// Recherche de lieu → { ville: identifiant ou null, nom, salles: [{ id, nom, cp, ville }] } : seulement la commune de ce nom exact
export function lireLieu(json, nom) {
  const cle = simplifier(nom);
  const noeuds = (l) => (l || []).map(x => x?.node).filter(Boolean);
  const v = noeuds(json?.values?.cities).find(x => simplifier(x.name) === cle);
  const salles = noeuds(json?.values?.theaters)
    .filter(x => { const c = simplifier(x.location?.city); return c === cle || (c.startsWith(`${cle} `) && c.endsWith(" arrondissement")); })
    .map(x => ({ id: x.internalId, nom: x.name, cp: x.location?.zip || "", ville: v?.name || nom }));
  return { ville: v?.id ?? null, nom: v?.name || nom, salles };
}

// communes : ["Lyon", "Villeurbanne"…]. lireTexte(url) → texte de la page (erreur si elle ne répond pas).
// Renvoie { cinemas, inconnues } (inconnues : communes qu'AlloCiné ne connaît pas).
export async function decouvrir(communes, lireTexte, { attendre = async () => {} } = {}) {
  const trouves = new Map(), inconnues = [];
  for (const commune of communes) {
    const lieu = lireLieu(JSON.parse(await lireTexte(urlLieu(commune))), commune);
    await attendre();
    if (lieu.ville === null && !lieu.salles.length) { inconnues.push(commune); continue; }
    if (lieu.ville !== null) {
      for (const c of lireSallesDeVille(await lireTexte(urlSalles(lieu.ville)))) if (!trouves.has(c.id)) trouves.set(c.id, c);
      await attendre();
    }
    for (const s of lieu.salles) {
      if (trouves.has(s.id)) continue;
      let adresse = null;
      try { adresse = lireAdresse(await lireTexte(urlSalle(s.id))); } catch {}
      trouves.set(s.id, cinema(s.id, s.nom, adresse || `${s.cp} ${s.ville}`.trim()));
      await attendre();
    }
  }
  return { cinemas: [...trouves.values()], inconnues };
}
