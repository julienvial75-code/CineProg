// Programmation automatique (demandée par Julien le 9 décembre 2026) : trouver, pour la semaine de cinéma, une séance pour
// chaque film coché, et proposer les meilleurs scénarios.
// Module pur : testé dans tests/programmation.test.js.
//
// Règles :
//   - chaque film coché une seule fois ; les séances déjà au calendrier restent telles quelles (« Compléter ma semaine ») et
//     comptent dans le rythme du jour ;
//   - pas plus de films un jour que le rythme ne le permet ;
//   - deux séances du même jour ne se chevauchent pas, trajet compris : la règle d'enchaînement du site (enchainements.js :
//     15 min de pubs, arrivée possible pendant les pubs si on l'accepte, attente minimale choisie) ; un grand écart entre deux
//     séances est permis (deux sorties dans la journée) ;
//   - séances dans les disponibilités et hors des empêchements ; séance du jour même : pas déjà commencée ;
//   - les films de mes salles d'abord : un film qui ne passe pas dans mes salles, ou qui n'y trouve pas de place, est cherché
//     dans les autres cinémas, et le scénario le signale ;
//   - conditions obligatoires (un scénario qui ne les respecte pas est écarté) et préférences (elles classent les scénarios) ;
//   - si tout ne rentre pas : les scénarios qui casent le plus de films, avec ceux qui manquent et pourquoi.
//
// Méthode : recherche en profondeur avec élagage (séparation et évaluation). Le score d'un scénario = 100 000 points par film
// casé, plus les points des préférences ; il se calcule séance par séance, ce qui permet d'abandonner une branche qui ne
// peut plus battre le meilleur scénario trouvé. Les films les plus rares sont placés en premier. Pour des scénarios variés,
// chaque nouveau tour pénalise les choix (film, jour) des scénarios déjà retenus.
import { jourSemaine } from "./jours.js";
import { REGLAGES_DEFAUT, plageSeance, bornesAttente } from "./enchainements.js";
import { horsDisponibilite } from "./disponibilites.js";
import { empechementDeSeance } from "./empechements.js";

const POINTS_FILM = 100000;
const PENALITE_AILLEURS = 400;      // une séance hors de mes salles
const PENALITE_DEJA_PROPOSE = 150;
const PENALITE_VF = 60;             // une séance en VF d'un film proposé aussi en VO  // un choix (film, jour) déjà dans un scénario retenu
export const NB_SCENARIOS = 5;
const CANDIDATS_PAR_JOUR = 16;      // séances gardées par film et par jour (les mieux notées) : chaque jour garde les siennes
const NOEUDS_MAX = 60000;           // exploration par tour
const MARGE_ELAGAGE = 300;          // une séance glissée entre deux autres peut réduire l'attente : marge pour ne pas trop élaguer

// Préférences possibles (elles classent les scénarios ; on en coche autant qu'on veut, la première compte le plus).
export const PREFERENCES = [
  { id: "debut", titre: "Premier film de la journée le plus tôt possible" },
  { id: "tot", titre: "Finir la semaine le plus tôt possible" },
  { id: "tard", titre: "Finir la semaine le plus tard possible" },
  { id: "jour", titre: "Priorité à un jour", avecJour: true },
  { id: "etaler", titre: "Étaler les films sur la semaine" },
  { id: "regrouper", titre: "Regrouper les films sur peu de jours" },
  { id: "trajets", titre: "Le moins de trajets" },
  { id: "attente", titre: "Le moins d'attente entre deux films" },
];
// Conditions obligatoires possibles.
export const CONDITIONS = [
  { id: "auMoins", titre: "Au moins N films tel jour" },          // { id, jour: "samedi", n }
  { id: "filmJour", titre: "Tel film tel jour" },                 // { id, film, jour }
  { id: "pasFilmJour", titre: "Pas tel film tel jour" },          // { id, film, jour }
  { id: "finAvant", titre: "Fini avant telle heure" },            // { id, jour: "lundi" | null (tous), heure: "23:00" }
  { id: "unCinema", titre: "Un seul cinéma par jour" },           // { id }
  { id: "enchainer", titre: "Plusieurs films le même jour : suivre la règle d'enchaînement" },   // { id }
];
// Poids d'une préférence selon son rang (la première compte le plus).
const poidsRang = (i) => [3, 2, 1.5, 1.2, 1, 1, 1][i] ?? 1;

const enMin = (h) => { const [a, b] = String(h || "").split(":").map(Number); return a * 60 + b; };

// Tout ce qui sert à décider : séances, films voulus, règles. Renvoie { scenarios, manquants, films } (voir plus bas).
//   seances : séances à plat de la période (index-films.js, seancesParJour) : { film, titre, duree, cinema, jour, heure, n, v }.
//   jours : jours de la période ; films : identifiants des films cochés (sans ceux déjà au calendrier) ;
//   fixes : séances déjà au calendrier pendant la période ({ film, cinema, jour, heure, duree, titre }) ;
//   rythme : { lundi: 2, … } ; salles : mes salles ; trajets : table (trajets.js) ; reglages, dispos, empechements ;
//   maintenant : { jour, minutes } (séances déjà commencées écartées) ; vo, doubles : « VO seulement » ;
//   preferences : [{ id, jour? }] dans l'ordre ; conditions : [{ id, … }].
export function programmerSemaine({ seances = [], jours = [], films = [], fixes = [], rythme = {}, salles = [], trajets = null,
  reglages = REGLAGES_DEFAUT, dispos = null, empechements = [], maintenant = null, vo = false, doubles = new Set(),
  preferences = [], conditions = [], nbScenarios = NB_SCENARIOS } = {}) {
  const ctx = preparer({ seances, jours, films, fixes, rythme, salles, trajets, reglages, dispos, empechements, maintenant, vo, doubles, preferences, conditions });
  // 1er passage : mes salles seulement (les films qui n'y passent pas du tout : partout)
  let res = chercher(ctx, nbScenarios, false);
  // un film qui n'a pas trouvé de place dans mes salles mais passe ailleurs : 2e passage avec les autres cinémas pour lui
  const best = res[0];
  const aRelancer = ctx.films.filter(f => !best || !best.choix.has(f.id)).filter(f => f.ailleursPossibles.length);
  if (aRelancer.length) {
    const res2 = chercher(ctx, nbScenarios, true);
    if (res2.length && (!res.length || res2[0].nb > res[0].nb)) res = res2;
  }
  const scenarios = res.map(r => decrire(ctx, r));
  // aucun scénario alors que des films pouvaient être placés : ce sont les conditions obligatoires qui bloquent
  return { scenarios, impossible: ctx.impossible, conditionsImpossibles: !scenarios.length && ctx.conditions.some(c => c.id === "auMoins") };
}

// ------------------------------------------------------------------------------------------------------------------
function preparer(o) {
  const { reglages } = o;
  const bornes = bornesAttente(reglages);
  const mesSalles = new Set(o.salles);
  const garder = new Set(o.jours);
  const rangJour = new Map(o.jours.map((j, i) => [j, i]));
  const nomJour = new Map(o.jours.map(j => [j, jourSemaine(j)]));
  const conditions = o.conditions || [];
  const finAvant = (s, p) => conditions.filter(c => c.id === "finAvant" && (!c.jour || c.jour === nomJour.get(s.jour)))
    .every(c => p.fin <= enMin(c.heure) + (enMin(c.heure) < 5 * 60 ? 1440 : 0));
  // séances déjà au calendrier
  const fixes = o.fixes.filter(s => garder.has(s.jour)).map(s => ({ ...s, film: String(s.film), p: plageSeance(s, reglages), fixe: true }));
  const fixesParJour = new Map(o.jours.map(j => [j, fixes.filter(s => s.jour === j)]));
  const voulus = [...new Set(o.films.map(String))].filter(id => !fixes.some(s => s.film === id));
  const trajet = (a, b) => o.trajets?.tempsTrajet(a, b) ?? (a === b ? 0 : reglages.trajetInconnu);
  const compatibles = (a, b) => {           // a avant b (ou l'inverse) le même jour, sans chevauchement, trajet compris
    const [x, y] = a.p.debut <= b.p.debut ? [a, b] : [b, a];
    return y.p.debut - x.p.fin - trajet(x.cinema, y.cinema) >= bornes.min;
  };
  const impossible = [];
  const films = [];
  for (const id of voulus) {
    const toutes = o.seances.filter(s => String(s.film) === id && garder.has(s.jour));
    const titre = toutes[0]?.titre || id;
    if (!toutes.length) { impossible.push({ id, titre, raison: "plus de séance cette semaine" }); continue; }
    const raisons = new Map();
    const noter = (r) => raisons.set(r, (raisons.get(r) || 0) + 1);
    const ok = [];
    for (const s of toutes) {
      if (o.vo && s.v === "VF" && o.doubles.has(id)) { noter("en VF"); continue; }
      const p = plageSeance(s, reglages);
      if (o.maintenant && s.jour === o.maintenant.jour && p.debut + reglages.retardTolere < o.maintenant.minutes) { noter("déjà passée"); continue; }
      if (!(o.rythme[nomJour.get(s.jour)] > 0)) { noter("un jour où ton rythme est à 0"); continue; }
      if (horsDisponibilite(o.dispos, s.jour, p) || empechementDeSeance(o.empechements, s.jour, p)) { noter("quand tu n'es pas libre"); continue; }
      if (!finAvant(s, p)) { noter("finit trop tard pour tes conditions"); continue; }
      if (conditions.some(c => c.id === "filmJour" && String(c.film) === id && c.jour !== nomJour.get(s.jour))) { noter("pas le jour imposé"); continue; }
      if (conditions.some(c => c.id === "pasFilmJour" && String(c.film) === id && c.jour === nomJour.get(s.jour))) { noter("le jour exclu"); continue; }
      const c = { ...s, film: id, p, ailleurs: !mesSalles.has(s.cinema) };
      if (!(fixesParJour.get(s.jour) || []).every(f => compatibles(c, f))) { noter("en même temps qu'une séance déjà au calendrier"); continue; }
      ok.push(c);
    }
    if (!ok.length) { impossible.push({ id, titre, raison: texteRaisons(raisons, toutes.length) }); continue; }
    const chezMoi = ok.filter(c => !c.ailleurs);
    films.push({ id, titre, chezMoi: chezMoi.length ? chezMoi : ok, ailleursPossibles: chezMoi.length ? ok.filter(c => c.ailleurs) : [] });
  }
  // première séance possible de chaque jour, parmi les films à placer (préférence « premier film de la journée le plus tôt »)
  const premiereSeance = new Map();
  for (const f of films) for (const c of [...f.chezMoi, ...f.ailleursPossibles]) premiereSeance.set(c.jour, Math.min(premiereSeance.get(c.jour) ?? Infinity, c.p.debut));
  for (const [j, l] of fixesParJour) for (const x of l) premiereSeance.set(j, Math.min(premiereSeance.get(j) ?? Infinity, x.p.debut));
  return { ...o, bornes, rangJour, nomJour, fixesParJour, trajet, compatibles, films, impossible, conditions, premiereSeance };
}

// « aucune de ses 7 séances ne va : 4 quand tu n'es pas libre, 3 un jour où ton rythme est à 0 »
function texteRaisons(raisons, n) {
  const l = [...raisons].sort((a, b) => b[1] - a[1]);
  if (l.length === 1) return n === 1 ? `sa seule séance : ${l[0][0]}` : `ses ${n} séances : ${l[0][0]}`;
  return `aucune de ses ${n} séances ne va : ${l.map(([r, k]) => `${k} ${r}`).join(", ")}`;
}
// Points d'une séance prise seule (préférences « jour », « tôt », « tard », séance ailleurs, choix déjà proposé).
function pointsSeance(ctx, c, deja) {
  let pts = c.ailleurs ? -PENALITE_AILLEURS : 0;
  if (c.v === "VF" && ctx.doubles?.has(c.film)) pts -= PENALITE_VF;      // la VO d'abord, quand le film existe aussi en VO
  const n = ctx.jours.length;
  ctx.preferences.forEach((pr, i) => {
    const w = poidsRang(i);
    const rang = ctx.rangJour.get(c.jour);
    // « tôt » / « tard » : chaque film vu le plus tôt (ou le plus tard) possible dans la semaine ; la fin de la semaine suit
    if (pr.id === "tot") pts += w * ((n - 1 - rang) * 120 - c.p.fin / 12);
    if (pr.id === "tard") pts += w * (rang * 120 + c.p.debut / 12);
    if (pr.id === "jour" && pr.jour === ctx.nomJour.get(c.jour)) pts += w * 400;
  });
  if (deja?.has(`${c.film}|${c.jour}`)) pts -= PENALITE_DEJA_PROPOSE;
  return pts;
}
// Points d'une journée (trajets, attente, étaler/regrouper), séances triées par heure.
function pointsJour(ctx, l) {
  if (!l.length) return 0;
  let pts = 0, trajets = 0, attente = 0;
  for (let i = 1; i < l.length; i++) {
    const t = ctx.trajet(l[i - 1].cinema, l[i].cinema);
    trajets += t;
    const a = l[i].p.debut - l[i - 1].p.fin - t;
    if (a <= 120) attente += Math.max(0, a);       // au-delà de 2 h : deux sorties, pas de l'attente
  }
  const n = l.length;
  const iDebut = ctx.preferences.findIndex(p => p.id === "debut");
  // « premier film de la journée le plus tôt possible » : chaque journée commence au plus près de la première séance possible
  // ce jour-là (une journée de plus ne coûte rien si elle commence à la première heure)
  if (iDebut >= 0) pts -= poidsRang(iDebut) * Math.max(0, l[0].p.debut - (ctx.premiereSeance.get(l[0].jour) ?? l[0].p.debut)) / 2;
  // sans préférence, un peu moins de trajet et d'attente départage les scénarios
  pts -= (trajets + attente) / 10;
  ctx.preferences.forEach((pr, i) => {
    const w = poidsRang(i);
    if (pr.id === "trajets") pts -= w * trajets * 4;
    if (pr.id === "attente") pts -= w * attente * 2;
    if (pr.id === "etaler") pts -= w * (n * n) * 60;
    if (pr.id === "regrouper") pts += w * (n * n) * 60;
  });
  return pts;
}

function chercher(ctx, nbScenarios, avecAilleurs) {
  const retenus = [];
  const deja = new Set();
  for (let tour = 0; tour < nbScenarios; tour++) {
    const r = unTour(ctx, avecAilleurs, deja, retenus);
    if (!r) break;
    if (retenus.length && r.nb < retenus[0].nb) break;           // moins de films que le meilleur : on s'arrête
    retenus.push(r);
    for (const c of r.choix.values()) deja.add(`${c.film}|${c.jour}`);
  }
  return retenus;
}

function unTour(ctx, avecAilleurs, deja, retenus) {
  // candidats de chaque film, les mieux notés d'abord ; les films les plus rares en premier
  const films = ctx.films.map(f => {
    const l = [...f.chezMoi, ...(avecAilleurs ? f.ailleursPossibles : [])].map(c => ({ c, pts: pointsSeance(ctx, c, deja) }))
      .sort((a, b) => b.pts - a.pts);
    // un film très programmé (une grosse sortie : des dizaines de séances par jour) garde des séances CHAQUE jour, pas
    // seulement les premiers jours de la semaine (bug du 9 déc. 2026 : Dune écarté, ses 80 séances gardées tombant toutes
    // les jours déjà pleins)
    const parJour = new Map();
    const gardes = l.filter(x => { const n = parJour.get(x.c.jour) || 0; parJour.set(x.c.jour, n + 1); return n < CANDIDATS_PAR_JOUR; });
    l.length = 0; l.push(...gardes);
    return { ...f, candidats: l, meilleur: l.length ? Math.max(0, l[0].pts) : 0 };
  }).sort((a, b) => a.candidats.length - b.candidats.length);
  // optimiste : ce qu'il reste à gagner à partir du film i
  const reste = new Array(films.length + 1).fill(0);
  for (let i = films.length - 1; i >= 0; i--) reste[i] = reste[i + 1] + POINTS_FILM + films[i].meilleur + bonusMaxJour(ctx) + MARGE_ELAGAGE;
  const parJour = new Map(ctx.jours.map(j => [j, [...ctx.fixesParJour.get(j)].sort((a, b) => a.p.debut - b.p.debut)]));
  const ptsJour = new Map(ctx.jours.map(j => [j, pointsJour(ctx, parJour.get(j))]));
  const signatures = new Set(retenus.map(r => signature(r.choix)));
  const choix = new Map();
  let meilleur = null, noeuds = 0, score = 0;
  // « au moins N films tel jour » : seulement si ce jour est dans la période
  const auMoins = ctx.conditions.filter(c => c.id === "auMoins").map(c => ({ jour: ctx.jours.find(j => ctx.nomJour.get(j) === c.jour), n: Number(c.n) || 1 }))
    .filter(c => c.jour);
  // « suivre la règle d'enchaînement » : deux films du même jour s'enchaînent (attente entre l'attente minimale et l'attente
  // maximale réglées dans « Ma journée », trajet compris) ; deux séances déjà au calendrier entre elles ne comptent pas.
  const enchainer = ctx.conditions.some(c => c.id === "enchainer");
  const joursEnchaines = () => ctx.jours.every(j => {
    const l = parJour.get(j);
    for (let k = 1; k < l.length; k++) {
      if (l[k - 1].fixe && l[k].fixe) continue;
      if (l[k].p.debut - l[k - 1].p.fin - ctx.trajet(l[k - 1].cinema, l[k].cinema) > ctx.bornes.max) return false;
    }
    return true;
  });
  const conditionsOk = () => auMoins.every(c => parJour.get(c.jour).length >= c.n) && (!enchainer || joursEnchaines());
  const unCinema = ctx.conditions.some(c => c.id === "unCinema");
  const explorer = (i) => {
    if (++noeuds > NOEUDS_MAX) return;
    if (meilleur && score + reste[i] <= meilleur.score) return;
    if (i === films.length) {
      if (!conditionsOk()) return;
      if (signatures.has(signature(choix))) return;
      meilleur = { score, nb: choix.size, choix: new Map(choix) };
      return;
    }
    const f = films[i];
    for (const { c, pts } of f.candidats) {
      const l = parJour.get(c.jour);
      if (l.length >= (ctx.rythme[ctx.nomJour.get(c.jour)] || 0)) continue;
      if (!l.every(x => ctx.compatibles(c, x))) continue;
      if (unCinema && l.length && l.some(x => x.cinema !== c.cinema)) continue;
      const nouvelle = [...l, c].sort((a, b) => a.p.debut - b.p.debut);
      const avant = ptsJour.get(c.jour), apres = pointsJour(ctx, nouvelle);
      const gain = POINTS_FILM + pts + apres - avant;
      parJour.set(c.jour, nouvelle); ptsJour.set(c.jour, apres); choix.set(f.id, c); score += gain;
      explorer(i + 1);
      score -= gain; choix.delete(f.id); parJour.set(c.jour, l); ptsJour.set(c.jour, avant);
      if (noeuds > NOEUDS_MAX) return;
    }
    // sans ce film (il ne rentre pas, ou la place est mieux employée autrement)
    explorer(i + 1);
  };
  explorer(0);
  return meilleur;
}
// borne du gain possible d'une journée par film ajouté (« regrouper ») : sans quoi l'élagage serait trop sévère
function bonusMaxJour(ctx) {
  let b = 0;
  const i = ctx.preferences.findIndex(p => p.id === "regrouper");
  if (i >= 0) b += poidsRang(i) * (2 * Math.max(1, ...Object.values(ctx.rythme).map(Number).filter(Number.isFinite)) - 1) * 60;
  // une séance plus matinale glissée en tête de journée fait regagner des points
  const d = ctx.preferences.findIndex(p => p.id === "debut");
  if (d >= 0) b += poidsRang(d) * 720;
  return b;
}
const signature = (choix) => [...choix.values()].map(c => `${c.film}@${c.jour}|${c.heure}|${c.cinema}`).sort().join(";");

// Un scénario lisible : { nb, seances (triées, fixes comprises), parJour: [{ jour, seances }], manquants, fin, trajetTotal,
// attenteTotale, ailleurs, nbJours }.
function decrire(ctx, r) {
  const nouvelles = [...r.choix.values()];
  const toutes = [...ctx.jours.flatMap(j => ctx.fixesParJour.get(j)), ...nouvelles]
    .sort((a, b) => a.jour.localeCompare(b.jour) || a.p.debut - b.p.debut);
  const parJour = ctx.jours.map(jour => {
    const l = toutes.filter(s => s.jour === jour);
    return { jour, seances: l.map((s, i) => {
      const prec = l[i - 1];
      const t = prec ? ctx.trajet(prec.cinema, s.cinema) : null;
      return { ...nettoyer(s), trajet: t, attente: prec ? s.p.debut - prec.p.fin - t : null };
    }) };
  }).filter(j => j.seances.length);
  const derniere = toutes.at(-1);
  const liens = parJour.flatMap(j => j.seances.slice(1));
  const manquants = [...ctx.films.filter(f => !r.choix.has(f.id)).map(f => ({ id: f.id, titre: f.titre, raison: pourquoiPasPlace(ctx, f, toutes) })),
    ...ctx.impossible];
  return {
    nb: r.nb, score: r.score, seances: toutes.map(nettoyer), nouvelles: nouvelles.map(nettoyer), parJour, manquants,
    fin: derniere ? { jour: derniere.jour, minutes: derniere.p.fin } : null, nbJours: parJour.length,
    trajetTotal: liens.reduce((t, s) => t + (s.trajet || 0), 0),
    attenteTotale: liens.reduce((t, s) => t + (s.attente > 0 && s.attente <= 120 ? s.attente : 0), 0),
    ailleurs: nouvelles.filter(s => s.ailleurs).length,
  };
}
// Pourquoi un film n'a pas trouvé de place dans ce scénario : jours pleins (rythme), films qui occupent ses horaires, conditions.
function pourquoiPasPlace(ctx, f, toutes) {
  let pleins = 0;
  const gene = new Map();
  for (const c of [...f.chezMoi, ...f.ailleursPossibles]) {
    const l = toutes.filter(x => x.jour === c.jour);
    if (l.length >= (ctx.rythme[ctx.nomJour.get(c.jour)] || 0)) { pleins++; continue; }
    const x = l.find(y => !ctx.compatibles(c, y));
    if (x) gene.set(x.titre || x.film, (gene.get(x.titre || x.film) || 0) + 1);
  }
  const bouts = [];
  if (pleins) bouts.push("ses autres séances tombent les jours déjà pleins");
  if (gene.size) bouts.push(`en même temps que ${[...gene].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t]) => t).join(", ")}`);
  if (!bouts.length) bouts.push(ctx.conditions.length ? "tes conditions obligatoires l'en empêchent" : "pas de place trouvée");
  return bouts.join(" ; ");
}
const nettoyer = ({ p, ...s }) => ({ ...s, debut: p.debut, fin: p.fin });

// ------------------------------------------------------------------------------------------------------------------
// Préférences et conditions choisies, clé « cineprog.programmation », copiée dans le compte :
// { preferences: [{ id, jour? }] (dans l'ordre : la première compte le plus), conditions: [{ id, … }] }.
const NOMS_JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
const OPPOSEES = { tot: "tard", tard: "tot", etaler: "regrouper", regrouper: "etaler" };
const HEURE = /^\d{2}:\d{2}$/;
export function conditionValide(c) {
  if (!c || typeof c !== "object") return null;
  if (c.id === "auMoins" && NOMS_JOURS.includes(c.jour)) return { id: c.id, jour: c.jour, n: Math.max(1, Math.min(6, Math.round(Number(c.n) || 1))) };
  if ((c.id === "filmJour" || c.id === "pasFilmJour") && NOMS_JOURS.includes(c.jour) && c.film != null && String(c.film))
    return { id: c.id, film: String(c.film), titre: String(c.titre ?? "").slice(0, 200), jour: c.jour };
  if (c.id === "finAvant" && HEURE.test(c.heure || "") && (!c.jour || NOMS_JOURS.includes(c.jour))) return { id: c.id, jour: c.jour || null, heure: c.heure };
  if (c.id === "unCinema" || c.id === "enchainer") return { id: c.id };
  return null;
}
export function lireReglagesProgrammation(texte) {
  let o;
  try { o = JSON.parse(texte || "{}"); } catch { o = {}; }
  if (!o || typeof o !== "object") o = {};
  const ids = new Set(PREFERENCES.map(p => p.id)), vus = new Set(), preferences = [];
  for (const p of Array.isArray(o.preferences) ? o.preferences : []) {
    if (!ids.has(p?.id) || vus.has(p.id) || vus.has(OPPOSEES[p.id])) continue;
    vus.add(p.id);
    preferences.push(p.id === "jour" ? { id: "jour", jour: NOMS_JOURS.includes(p.jour) ? p.jour : "samedi" } : { id: p.id });
  }
  const conditions = [];
  for (const c of Array.isArray(o.conditions) ? o.conditions : []) {
    const v = conditionValide(c);
    if (v && !conditions.some(x => JSON.stringify(x) === JSON.stringify(v))) conditions.push(v);
  }
  return { preferences, conditions: conditions.slice(0, 20) };
}
// Coche ou décoche une préférence (cochée : en dernier ; son contraire est décoché).
export function basculerPreference(r, id, jour = null) {
  if (r.preferences.some(p => p.id === id)) return { ...r, preferences: r.preferences.filter(p => p.id !== id) };
  const p = id === "jour" ? { id, jour: jour || "samedi" } : { id };
  return { ...r, preferences: [...r.preferences.filter(x => x.id !== OPPOSEES[id]), p] };
}
// Fait passer une préférence avant la précédente.
export function monterPreference(r, id) {
  const l = [...r.preferences], i = l.findIndex(p => p.id === id);
  if (i > 0) [l[i - 1], l[i]] = [l[i], l[i - 1]];
  return { ...r, preferences: l };
}
// Les conditions qui portent sur un film qui n'est plus coché ne servent plus.
export const conditionsUtiles = (conditions, films) => conditions.filter(c => !c.film || films.includes(String(c.film)));
