// Page « Ma semaine » (Programmation automatique, demandée par Julien le 9 décembre 2026) : la liste des films de la semaine
// de cinéma à cocher, rangée par rubrique, et les films cochés (« envies »).
// Module pur : testé dans tests/semaine.test.js.
//
// Règles décidées avec Julien :
//   - la période est la semaine de cinéma, du mercredi au mardi : on ne connaît pas les horaires au-delà. En milieu de semaine,
//     seuls les jours qui restent (d'aujourd'hui au mardi) comptent ;
//   - le mardi, une fois le programme de la semaine suivante relevé, on peut aussi choisir « Semaine suivante » ;
//   - les films de mes salles d'abord ; ceux qui ne passent que dans d'autres cinémas sont proposés à part (« Ailleurs ») ;
//   - quatre rubriques : Nouveautés, Avant-premières, Reprises, En salles en ce moment (web/logique/rubriques.js) ;
//   - un film déjà vu ou « Pas pour moi » n'est pas proposé.
import { plusJours, JOURS } from "./jours.js";
import { RUBRIQUES, rubriqueFilm, debutSemaineCinema } from "./rubriques.js";
import { seancesParJour } from "./index-films.js";

// Un film qui a au plus RARE séances dans la période est signalé : c'est lui qu'il faut caser en premier.
export const RARE = 3;

const joursEntre = (debut, fin) => { const l = []; for (let j = debut; j <= fin; j = plusJours(j, 1)) l.push(j); return l; };

// Semaines qu'on peut programmer : [{ id (son mercredi), jours, suivante }]. La semaine en cours, à partir d'aujourd'hui ; et,
// quand le programme complet de la semaine suivante est déjà relevé (le mardi, après le passage complet), la suivante.
// semaineComplete : le mercredi de la semaine couverte par le dernier passage complet (etat/releve), ou null.
export function semainesProposees(aujourdhui, semaineComplete = null) {
  const mercredi = debutSemaineCinema(aujourdhui);
  const res = [{ id: mercredi, jours: joursEntre(aujourdhui, plusJours(mercredi, 6)), suivante: false }];
  const suivant = plusJours(mercredi, 7);
  if (/^\d{4}-\d{2}-\d{2}$/.test(semaineComplete || "") && semaineComplete >= suivant)
    res.push({ id: suivant, jours: joursEntre(suivant, plusJours(suivant, 6)), suivante: true });
  return res;
}
// Semaine montrée à l'ouverture : la suivante dès qu'elle est proposée (le mardi après le relevé complet, il ne reste que la
// journée du mardi dans la semaine en cours), sinon celle en cours. Bug du 15 déc. 2026 : la page restait sur « Cette semaine ».
export const semaineParDefaut = (semaines) => (semaines.find(x => x.suivante) || semaines[0]).id;

// Films de la période, tirés de l'index compact (etat/films). options :
//   salles : mes salles (identifiants) ; masques : Set des films à ne pas proposer (vus, écartés) ;
//   doubles : Set des films proposés aussi en VO, avec vo : seulement la VO (même règle que la page Séances, versions.js).
// Rend { mes: [{ ...rubrique, films }], ailleurs: [{ ...rubrique, films }], masques: n } ; chaque film :
//   { id, titre, titreOriginal, duree, annee, affiche, rubrique, seances (dans mes salles, ou partout s'il n'y passe pas),
//     nbSeances, nbJours, cinemas (identifiants), rare, ailleurs (pas dans mes salles), nbAilleurs (séances hors de mes salles),
//     autresCinemas (nombre de cinémas hors de mes salles qui le passent) }.
export function filmsDeLaSemaine(index, jours, { salles = [], masques = new Set(), vo = false, doubles = new Set() } = {}) {
  const parJour = seancesParJour(index), garder = new Set(jours), mesSalles = new Set(salles);
  const infos = new Map((index?.films || []).map(f => [String(f.id), f]));
  const parFilm = new Map();
  for (const j of jours) {
    for (const s of parJour.get(j) || []) {
      if (!garder.has(s.jour)) continue;
      if (vo && s.v === "VF" && doubles.has(String(s.film))) continue;
      if (!parFilm.has(s.film)) parFilm.set(s.film, []);
      parFilm.get(s.film).push(s);
    }
  }
  const groupes = { mes: new Map(RUBRIQUES.map(r => [r.id, []])), ailleurs: new Map(RUBRIQUES.map(r => [r.id, []])) };
  let nbMasques = 0;
  for (const [id, toutes] of parFilm) {
    if (masques.has(String(id))) { nbMasques++; continue; }
    const f = infos.get(String(id)) || {};
    const chezMoi = toutes.filter(s => mesSalles.has(s.cinema));
    const ailleurs = !chezMoi.length;
    const seances = (ailleurs ? toutes : chezMoi).sort((a, b) => a.jour.localeCompare(b.jour) || a.heure.localeCompare(b.heure));
    const premierJour = seances[0].jour;
    const rubrique = rubriqueFilm({ annee: f.a, sorties: f.so, ressortie: f.rs, seances: toutes.filter(s => s.jour === premierJour) }, premierJour);
    const film = {
      id: String(id), titre: f.t || seances[0].titre || "", titreOriginal: f.to || null, duree: f.d || null, annee: f.a || null,
      affiche: f.p || null, rubrique, seances, nbSeances: seances.length, nbJours: new Set(seances.map(s => s.jour)).size,
      cinemas: [...new Set(seances.map(s => s.cinema))], rare: seances.length <= RARE, ailleurs,
      nbAilleurs: toutes.length - chezMoi.length, autresCinemas: new Set(toutes.filter(s => !mesSalles.has(s.cinema)).map(s => s.cinema)).size,
    };
    groupes[ailleurs ? "ailleurs" : "mes"].get(rubrique).push(film);
  }
  const ranger = (g) => RUBRIQUES.map(r => ({ ...r, films: g.get(r.id).sort((a, b) => a.titre.localeCompare(b.titre, "fr")) }))
    .filter(r => r.films.length);
  return { mes: ranger(groupes.mes), ailleurs: ranger(groupes.ailleurs), masques: nbMasques };
}

// ---------------------------------------------------------------------------------------------------------------------
// Films cochés (« envies »), clé « cineprog.envies », copiés dans le compte : { "AAAA-MM-JJ" (mercredi de la semaine): [id…] }.
// Une semaine terminée (son mardi passé) est oubliée à la lecture.
export const MAX_ENVIES = 200;
const estJour = (x) => /^\d{4}-\d{2}-\d{2}$/.test(String(x || ""));
export function lireEnvies(texte, aujourdhui) {
  let o;
  try { o = JSON.parse(texte || "{}"); } catch { return {}; }
  if (!o || typeof o !== "object" || Array.isArray(o)) return {};
  const res = {};
  for (const [semaine, l] of Object.entries(o)) {
    if (!estJour(semaine) || !Array.isArray(l) || (aujourdhui && plusJours(semaine, 6) < aujourdhui)) continue;
    const ids = [...new Set(l.filter(x => typeof x === "string" || typeof x === "number").map(String))].slice(0, MAX_ENVIES);
    if (ids.length) res[semaine] = ids;
  }
  return res;
}
// Coche ou décoche un film pour une semaine : nouvelles envies (l'objet donné n'est pas modifié).
export function basculerEnvie(envies, semaine, film, coche = null) {
  const l = envies[semaine] || [], id = String(film), deja = l.includes(id);
  const voulu = coche == null ? !deja : !!coche;
  if (voulu === deja) return envies;
  const res = { ...envies, [semaine]: voulu ? [...l, id] : l.filter(x => x !== id) };
  if (!res[semaine].length) delete res[semaine];
  return res;
}
// Films cochés à programmer : sans ceux marqués « Déjà vu » ou « Pas pour moi » après avoir été cochés. Ils ne sont plus dans la
// liste, donc plus décochables, mais entraient encore dans les scénarios (bug signalé par Julien le 26 déc. 2026). La coche
// reste enregistrée : « Remettre » le film le remet aussi dans la programmation.
export const enviesActives = (envies, semaine, masques = new Set()) => (envies[semaine] || []).filter(id => !masques.has(id));
// Réunit les envies de deux appareils (première connexion) : les films cochés de chaque semaine s'additionnent.
export function reunirEnvies(a, b) {
  const res = { ...b };
  for (const [semaine, l] of Object.entries(a || {})) res[semaine] = [...new Set([...(res[semaine] || []), ...l])];
  return res;
}

// ---------------------------------------------------------------------------------------------------------------------
// Rythme : le nombre maximum de films par jour de la semaine (demande de Julien, 9 décembre 2026). Un réglage de base,
// enregistré, et pour une semaine donnée une grille qui part du réglage de base et qu'on modifie librement.
// Clé « cineprog.rythme », copiée dans le compte : { base: { lundi: 0, … }, semaines: { "AAAA-MM-JJ" (mercredi): { lundi: 0, … } } }.
export const RYTHME_DEFAUT = { lundi: 0, mardi: 0, mercredi: 1, jeudi: 1, vendredi: 2, samedi: 3, dimanche: 4 };
export const RYTHME_MAX = 6;
const grille = (g, defaut) => Object.fromEntries(JOURS.map(j => {
  const n = Number(g?.[j]);
  return [j, Number.isInteger(n) && n >= 0 ? Math.min(n, RYTHME_MAX) : defaut[j]];
}));
const memeGrille = (a, b) => JOURS.every(j => a[j] === b[j]);
export function lireRythme(texte, aujourdhui = null) {
  let o;
  try { o = JSON.parse(texte || "{}"); } catch { o = {}; }
  if (!o || typeof o !== "object" || Array.isArray(o)) o = {};
  const base = grille(o.base, RYTHME_DEFAUT), semaines = {};
  for (const [s, g] of Object.entries(o.semaines && typeof o.semaines === "object" ? o.semaines : {})) {
    if (!estJour(s) || (aujourdhui && plusJours(s, 6) < aujourdhui) || !g || typeof g !== "object") continue;
    const x = grille(g, base);
    if (!memeGrille(x, base)) semaines[s] = x;
  }
  return { base, semaines };
}
// La grille d'une semaine : la sienne si elle a été modifiée, sinon le réglage de base.
export const rythmeDeLaSemaine = (rythme, semaine) => ({ ...(rythme.semaines[semaine] || rythme.base) });
export const semaineModifiee = (rythme, semaine) => !!rythme.semaines[semaine];
// Change le nombre de films d'un jour : pour une semaine (semaine = son mercredi), ou dans le réglage de base (semaine = null).
// Une semaine qui revient au réglage de base n'est plus gardée à part.
export function changerRythme(rythme, semaine, jour, n) {
  if (!JOURS.includes(jour)) return rythme;
  const v = Math.max(0, Math.min(RYTHME_MAX, Math.round(Number(n) || 0)));
  if (!semaine) {
    const base = { ...rythme.base, [jour]: v };
    // les semaines déjà modifiées gardent leur grille ; celles qui retombent sur la nouvelle base ne sont plus gardées à part
    const semaines = Object.fromEntries(Object.entries(rythme.semaines).filter(([, g]) => !memeGrille(g, base)));
    return { base, semaines };
  }
  const g = { ...rythmeDeLaSemaine(rythme, semaine), [jour]: v };
  const semaines = { ...rythme.semaines };
  if (memeGrille(g, rythme.base)) delete semaines[semaine]; else semaines[semaine] = g;
  return { ...rythme, semaines };
}
// Revenir au réglage de base pour une semaine ; ou garder la grille de la semaine comme nouveau réglage de base.
export function revenirALaBase(rythme, semaine) { const { [semaine]: _, ...semaines } = rythme.semaines; return { ...rythme, semaines }; }
export function garderCommeBase(rythme, semaine) { return { base: rythmeDeLaSemaine(rythme, semaine), semaines: revenirALaBase(rythme, semaine).semaines }; }
