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
// Méthode : voir chercher() plus bas : plans de chaque jour, puis assemblage jour après jour (programmation dynamique).
// Le score d'un scénario = 100 000 points par film casé, plus les points des préférences.
import { jourSemaine } from "./jours.js";
import { REGLAGES_DEFAUT, plageSeance, bornesAttente, completerReglages } from "./enchainements.js";
import { horsDisponibilite } from "./disponibilites.js";
import { empechementDeSeance } from "./empechements.js";

const POINTS_FILM = 100000;
const PENALITE_AILLEURS = 400;      // une séance hors de mes salles
const PENALITE_DEJA_PROPOSE = 150;
const PENALITE_VF = 60;             // une séance en VF d'un film proposé aussi en VO  // un choix (film, jour) déjà dans un scénario retenu
export const NB_SCENARIOS = 5;
const CANDIDATS_PAR_JOUR = 40;      // séances gardées par film et par jour (une grosse sortie en a des dizaines)

// Préférences possibles (elles classent les scénarios ; on en coche autant qu'on veut, la première compte le plus).
export const PREFERENCES = [
  { id: "debut", titre: "Premier film de la journée le plus tôt possible" },
  { id: "jour", titre: "Priorité à un jour", avecJour: true },
  { id: "repartition", titre: "Répartition des films", avecMode: true },          // { id, mode: "etaler" | "regrouper" }
  { id: "perdu", titre: "Le moins de temps perdu (attente + trajets)" },
];
// Réglages de Julien (10 déc. 2026) : « le moins de trajets » et « le moins d'attente » réunis en « temps perdu » ; « étaler » et
// « regrouper » deviennent un seul choix à deux positions. Les anciens identifiants sont convertis à la lecture.
export const MODES_REPARTITION = [
  { id: "etaler", titre: "étalés sur la semaine" },
  { id: "regrouper", titre: "regroupés sur peu de jours" },
];
const ANCIENNES = { attente: { id: "perdu" }, trajets: { id: "perdu" }, etaler: { id: "repartition", mode: "etaler" }, regrouper: { id: "repartition", mode: "regrouper" } };
// Conditions obligatoires possibles.
export const CONDITIONS = [
  { id: "auMoins", titre: "Au moins N films tel jour",            // { id, jour: "samedi", n }
    aide: "Utile les semaines où tu as coché moins de films que ton rythme n'en permet : sinon tous les jours sont déjà remplis." },
  { id: "filmJour", titre: "Tel film tel jour",                   // { id, film, jour }
    aide: "Toujours respectée : le film n'est placé que ce jour-là (ou pas du tout)." },
  { id: "pasFilmJour", titre: "Pas tel film tel jour",            // { id, film, jour }
    aide: "Toujours respectée : le film n'est jamais placé ce jour-là." },
  { id: "finAvant", titre: "Fini avant telle heure",              // { id, jour: "lundi" | null (tous), heure: "23:00" }
    aide: "Très efficace : aucune séance qui finit plus tard, pubs comprises." },
  { id: "unCinema", titre: "Un seul cinéma par jour",             // { id }
    aide: "Moins de choix : utile si tu ne veux jamais changer de salle dans la journée." },
  { id: "enchainer", titre: "Plusieurs films le même jour : suivre la règle d'enchaînement",   // { id }
    aide: "Garde-fou : « le moins de temps perdu » enchaîne déjà les films ; ceci interdit les grands trous dans une journée." },
];
// Poids d'une préférence selon son rang (la première compte le plus).
const poidsRang = (i) => [3, 2, 1.5, 1.2, 1, 1, 1][i] ?? 1;

// « Le plus tôt dans la journée », pour un humain, commence vers 8 h (demande de Julien, 22 déc. 2026 : une séance à 0 h 30
// passait pour la plus matinale) : une séance avant 8 h compte comme la fin de la nuit précédente, après les séances du soir.
export const DEBUT_JOURNEE = 8 * 60;
export const heureHumaine = (debut) => (debut < DEBUT_JOURNEE ? debut + 1440 : debut);
export const FIN_NUIT = 6 * 60;
export const nuitDAvant = (s) => !s.n && enMinutesHeure(s.heure) < FIN_NUIT;
const enMinutesHeure = (h) => { const [a, b] = String(h || "").split(":").map(Number); return a * 60 + b; };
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
  preferences = [], conditions = [], nbScenarios = NB_SCENARIOS, sansRelache = false } = {}) {
  preferences = lireReglagesProgrammation(JSON.stringify({ preferences })).preferences;   // anciens identifiants convertis
  const ctx = preparer({ seances, jours, films, fixes, rythme, salles, trajets, reglages: completerReglages(reglages), dispos, empechements, maintenant, vo, doubles, preferences, conditions });
  // 1er passage : mes salles seulement (les films qui n'y passent pas du tout : partout)
  let { retenus: res, bloque } = chercher(ctx, nbScenarios, false);
  // un film qui n'a pas trouvé de place dans mes salles mais passe ailleurs : 2e passage avec les autres cinémas pour lui
  const best = res[0];
  const aRelancer = ctx.films.filter(f => !best || !best.choix.has(f.id)).filter(f => f.ailleursPossibles.length);
  if (aRelancer.length) {
    const r2 = chercher(ctx, nbScenarios, true);
    if (r2.retenus.length && (!res.length || r2.retenus[0].nb > res[0].nb)) { res = r2.retenus; bloque = null; }
  }
  const scenarios = res.map(r => ({ ...decrire(ctx, r), unDeMoins: !!r.unDeMoins }));
  // demande de Julien (22 déc. 2026) : quand une condition obligatoire coûte des films (ou bloque tout), proposer aussi le
  // meilleur scénario sans elle, une condition à la fois, s'il case plus de films
  if (!sansRelache && ctx.conditions.length && ctx.conditions.length <= CONDITIONS_A_ESSAYER) {
    const nbAvec = scenarios.find(x => !x.unDeMoins)?.nb ?? 0;
    const essais = [];
    ctx.conditions.forEach((c, i) => {
      const sans = programmerSemaine({ seances, jours, films, fixes, rythme, salles, trajets, reglages, dispos, empechements, maintenant, vo,
        doubles, preferences, conditions: ctx.conditions.filter((_, k) => k !== i), nbScenarios: 1, sansRelache: true }).scenarios.find(x => !x.unDeMoins);
      if (sans && sans.nb > nbAvec) essais.push({ ...sans, sansCondition: c });
    });
    essais.sort((a, b) => b.nb - a.nb || b.score - a.score);
    scenarios.push(...essais.slice(0, NB_SANS_CONDITION));
  }
  // aucun scénario alors que des films pouvaient être placés : ce sont les conditions obligatoires qui bloquent ; jourBloquant :
  // le jour dont les conditions ne peuvent pas être tenues (« au moins N films », enchaîner, un seul cinéma)
  return { scenarios, impossible: ctx.impossible, conditionsImpossibles: !res.length && ctx.conditions.length > 0,
    jourBloquant: !res.length && bloque ? ctx.nomJour.get(bloque) : null };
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
    // une séance « 0 h 30 » rangée au matin d'un jour est celle de la nuit d'avant, déjà rangée la veille avec le repère « nuit »
    // (bug du 22 déc. 2026 : Jumanji proposé « vendredi à 0 h 30 », casé dans la journée du vendredi)
    const toutes = o.seances.filter(s => String(s.film) === id && garder.has(s.jour) && !nuitDAvant(s));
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
  for (const f of films) for (const c of [...f.chezMoi, ...f.ailleursPossibles]) premiereSeance.set(c.jour, Math.min(premiereSeance.get(c.jour) ?? Infinity, heureHumaine(c.p.debut)));
  for (const [j, l] of fixesParJour) for (const x of l) premiereSeance.set(j, Math.min(premiereSeance.get(j) ?? Infinity, heureHumaine(x.p.debut)));
  return { ...o, bornes, rangJour, nomJour, fixesParJour, trajet, compatibles, films, impossible, conditions, premiereSeance };
}

// « aucune de ses 7 séances ne va : 4 quand tu n'es pas libre, 3 un jour où ton rythme est à 0 »
function texteRaisons(raisons, n) {
  const l = [...raisons].sort((a, b) => b[1] - a[1]);
  if (l.length === 1) return n === 1 ? `sa seule séance : ${l[0][0]}` : `ses ${n} séances : ${l[0][0]}`;
  return `aucune de ses ${n} séances ne va : ${l.map(([r, k]) => `${k} ${r}`).join(", ")}`;
}
// Points d'une séance prise seule (préférence « jour », séance ailleurs, choix déjà proposé).
// « Finir la semaine le plus tôt / tard possible » retirées à la demande de Julien (9 déc. 2026).
function pointsSeance(ctx, c) {
  let pts = c.ailleurs ? -PENALITE_AILLEURS : 0;
  if (c.v === "VF" && ctx.doubles?.has(c.film)) pts -= PENALITE_VF;      // la VO d'abord, quand le film existe aussi en VO
  ctx.preferences.forEach((pr, i) => {
    const w = poidsRang(i);
    if (pr.id === "jour" && pr.jour === ctx.nomJour.get(c.jour)) pts += w * 400;
  });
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
    // tout le temps entre deux films compte, même un grand trou (bug du 9 déc. 2026 : au-delà de 2 h l'attente ne comptait
    // plus, et « le moins d'attente » préférait 10 h 30 puis 19 h 40 à deux films enchaînés)
    attente += Math.max(0, a);
  }
  const n = l.length;
  const iDebut = ctx.preferences.findIndex(p => p.id === "debut");
  // « premier film de la journée le plus tôt possible » : chaque journée commence au plus près de la première séance possible
  // ce jour-là (une journée de plus ne coûte rien si elle commence à la première heure)
  if (iDebut >= 0) {
    const premier = Math.min(...l.map(x => heureHumaine(x.p.debut)));
    pts -= poidsRang(iDebut) * Math.max(0, premier - (ctx.premiereSeance.get(l[0].jour) ?? premier)) / 2;
  }
  // sans préférence, un peu moins de trajet et d'attente départage les scénarios
  pts -= (trajets + attente) / 10;
  ctx.preferences.forEach((pr, i) => {
    const w = poidsRang(i);
    if (pr.id === "perdu") pts -= w * (attente + trajets) * 2;
    if (pr.id === "repartition") pts += (pr.mode === "regrouper" ? 1 : -1) * w * (n * n) * 60;
  });
  return pts;
}

// La recherche : le score d'un scénario se calcule jour par jour (points des séances + points de la journée), et chaque
// condition porte sur un seul jour. On fait donc :
//   1. pour chaque jour, tous les « plans » possibles : quels films ce jour-là, à quelles séances (jusqu'au rythme du jour),
//      avec les séances déjà au calendrier, en ne gardant que les meilleurs pour chaque groupe de films ;
//   2. jour après jour, on assemble les plans sans reprendre deux fois le même film, en gardant les meilleurs assemblages
//      (programmation dynamique ; au-delà de ASSEMBLAGES_MAX, les moins bons sont abandonnés).
// Avec une dizaine de films, c'est le meilleur scénario à coup sûr (bug du 9 déc. 2026 : l'ancienne recherche en profondeur,
// bornée, passait à côté du scénario que Julien voulait). Puis on retient jusqu'à nbScenarios scénarios assez différents.
const PLANS_PAR_GROUPE = 3;         // meilleurs plans gardés pour un même groupe de films, un même jour
const ASSEMBLAGES_MAX = 2500;       // meilleurs assemblages gardés après chaque jour
const ASSEMBLAGES_PREFS = 500;      // en plus : les meilleurs pour les préférences seules, quel que soit le nombre de films
export const NB_UN_DE_MOINS = 2;    // scénarios proposés en plus avec un film de moins
export const NB_SANS_CONDITION = 2; // scénarios proposés en plus sans une des conditions, s'ils casent plus de films
const CONDITIONS_A_ESSAYER = 8;     // au-delà, on n'essaie pas de retirer les conditions une à une (temps de calcul)
const FILMS_MAX = 30;               // au-delà, les films les plus programmés sont laissés de côté (masques sur 31 bits)

function chercher(ctx, nbScenarios, avecAilleurs) {
  const films = ctx.films.map(f => ({ ...f, toutes: [...f.chezMoi, ...(avecAilleurs ? f.ailleursPossibles : [])] }))
    .sort((a, b) => a.toutes.length - b.toutes.length).slice(0, FILMS_MAX);
  const bit = new Map(films.map((f, i) => [f.id, 1 << i]));
  const unCinema = ctx.conditions.some(c => c.id === "unCinema");
  const enchainer = ctx.conditions.some(c => c.id === "enchainer");
  const auMoins = new Map();
  for (const c of ctx.conditions.filter(c => c.id === "auMoins")) auMoins.set(c.jour, Math.max(auMoins.get(c.jour) || 0, Number(c.n) || 1));
  const minimum = (j) => auMoins.get(ctx.nomJour.get(j)) || 0;
  // les jours qui exigent des films d'abord : leurs films sont choisis avant que les autres jours ne les prennent (bug du
  // 22 déc. 2026 : les assemblages gardés pouvaient avoir déjà placé ailleurs tous les films possibles d'un tel jour)
  const ordre = [...ctx.jours].sort((a, b) => (minimum(b) > 0) - (minimum(a) > 0));
  const nbFilms = (m) => { let n = 0; for (; m; m &= m - 1) n++; return n; };
  let etats = [{ masque: 0, score: 0, parent: null, plan: null }];
  for (const j of ordre) {
    const plans = plansDuJour(ctx, j, films, bit, { unCinema, enchainer, auMoins: minimum(j) });
    if (!plans.length) return { retenus: [], bloque: j };     // une condition de ce jour ne peut pas être tenue
    const suivants = [];
    for (const e of etats) for (const p of plans) if (!(p.masque & e.masque)) suivants.push({ masque: e.masque | p.masque, score: e.score + p.score, parent: e, plan: p });
    if (!suivants.length) return { retenus: [], bloque: j };
    suivants.sort((a, b) => b.score - a.score);
    // pas plus de PLANS_PAR_GROUPE assemblages pour un même groupe de films, puis les ASSEMBLAGES_MAX meilleurs, plus les
    // meilleurs pour les préférences seules (avec moins de films) : de quoi proposer aussi des scénarios à un film de moins
    const parMasque = new Map();
    const tries = suivants.filter(e => { const n = parMasque.get(e.masque) || 0; parMasque.set(e.masque, n + 1); return n < PLANS_PAR_GROUPE; });
    const gardes = tries.slice(0, ASSEMBLAGES_MAX);
    const prefs = (e) => e.score - nbFilms(e.masque) * POINTS_FILM;
    etats = [...gardes, ...tries.slice(ASSEMBLAGES_MAX).sort((a, b) => prefs(b) - prefs(a)).slice(0, ASSEMBLAGES_PREFS)];
  }
  const versChoix = (e) => { const choix = new Map(); for (let x = e; x?.plan; x = x.parent) for (const c of x.plan.seances) choix.set(c.film, c); return choix; };
  const finaux = etats.map(e => { const choix = versChoix(e); return { score: e.score, nb: choix.size, choix }; }).sort((a, b) => b.score - a.score);
  if (!finaux.length) return { retenus: [], bloque: null };
  const nbMax = Math.max(...finaux.map(f => f.nb));
  // des scénarios assez différents : au moins deux films à une autre séance que dans chacun de ceux déjà retenus
  const cle = (c) => `${c.jour}|${c.heure}|${c.cinema}`;
  const ecart = (a, b) => [...a.choix].filter(([id, c]) => !b.choix.has(id) || cle(b.choix.get(id)) !== cle(c)).length;
  // deja : scénarios déjà retenus (complets) dont il suffit de différer d'un film, pour ne pas proposer un simple sous-ensemble
  const choisir = (liste, combien, deja = []) => {
    const res = [];
    for (const f of liste) {
      if (res.length >= combien) break;
      if (res.every(r => ecart(f, r) >= Math.min(2, f.nb)) && deja.every(r => ecart(f, r) >= 1)) res.push(f);
    }
    return res;
  };
  const retenus = choisir(finaux.filter(f => f.nb === nbMax), nbScenarios);
  // demande de Julien (22 déc. 2026) : quelques scénarios avec un film de moins, pour choisir le meilleur
  if (nbMax >= 2) retenus.push(...choisir(finaux.filter(f => f.nb === nbMax - 1), NB_UN_DE_MOINS, retenus).map(f => ({ ...f, unDeMoins: true })));
  return { retenus, bloque: null };
}

// Plans possibles d'un jour : [{ masque, score, seances }], le plan vide compris quand il est permis.
function plansDuJour(ctx, j, films, bit, { unCinema, enchainer, auMoins }) {
  const fixes = [...ctx.fixesParJour.get(j)].sort((a, b) => a.p.debut - b.p.debut);
  const place = Math.max(0, (ctx.rythme[ctx.nomJour.get(j)] || 0) - fixes.length);
  // séances du jour de chaque film, les mieux notées d'abord, au plus CANDIDATS_PAR_JOUR (une grosse sortie en a des dizaines)
  const parFilm = place ? films.map(f => ({ b: bit.get(f.id), l: f.toutes.filter(c => c.jour === j).map(c => ({ c, pts: POINTS_FILM + pointsSeance(ctx, c) }))
    .sort((a, b) => b.pts - a.pts).slice(0, CANDIDATS_PAR_JOUR) })).filter(x => x.l.length) : [];
  const meilleurs = new Map();       // masque → plans triés
  const garder = (masque, liste, pts) => {
    if (liste.length < auMoins) return;
    const l = [...liste].sort((a, b) => a.p.debut - b.p.debut);
    if (enchainer) for (let k = 1; k < l.length; k++) {
      if (l[k - 1].fixe && l[k].fixe) continue;
      if (l[k].p.debut - l[k - 1].p.fin - ctx.trajet(l[k - 1].cinema, l[k].cinema) > ctx.bornes.max) return;
    }
    const plan = { masque, score: pts + pointsJour(ctx, l), seances: liste.filter(c => !c.fixe) };
    const deja = meilleurs.get(masque) || [];
    if (deja.length < PLANS_PAR_GROUPE || plan.score > deja.at(-1).score) {
      deja.push(plan); deja.sort((a, b) => b.score - a.score); if (deja.length > PLANS_PAR_GROUPE) deja.pop();
      meilleurs.set(masque, deja);
    }
  };
  const etendre = (k, masque, liste, pts, n) => {
    garder(masque, liste, pts);
    if (n >= place) return;
    for (let q = k; q < parFilm.length; q++) {
      for (const { c, pts: p } of parFilm[q].l) {
        if (!liste.every(x => ctx.compatibles(c, x))) continue;
        if (unCinema && liste.some(x => x.cinema !== c.cinema)) continue;
        liste.push(c);
        etendre(q + 1, masque | parFilm[q].b, liste, pts + p, n + 1);
        liste.pop();
      }
    }
  };
  etendre(0, 0, fixes, 0, 0);
  return [...meilleurs.values()].flat();
}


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
    raisons: raisonsClassement(ctx, parJour, liens),
  };
}
// Pourquoi ce scénario est classé là, préférence par préférence (dans leur ordre) : de quoi voir l'effet de ses réglages.
function raisonsClassement(ctx, parJour, liens) {
  const perdu = Math.round(liens.reduce((t, s) => t + Math.max(0, s.attente || 0) + (s.trajet || 0), 0));
  const textePerdu = perdu ? `${perdu} min perdues entre deux films (attente + trajets)` : "aucune minute perdue entre deux films";
  const prefs = ctx.preferences.length ? ctx.preferences : [{ id: "perdu" }];
  return prefs.map(p => {
    if (p.id === "perdu") return textePerdu;
    if (p.id === "debut") {
      const tot = parJour.filter(j => Math.min(...j.seances.map(x => heureHumaine(x.debut))) <= (ctx.premiereSeance.get(j.jour) ?? Infinity)).length;
      return `${tot} journée${tot > 1 ? "s" : ""} sur ${parJour.length} commence${tot > 1 ? "nt" : ""} à la première séance possible`;
    }
    if (p.id === "jour") {
      const n = parJour.find(j => ctx.nomJour.get(j.jour) === p.jour)?.seances.length || 0;
      return `${n} film${n > 1 ? "s" : ""} le ${p.jour}`;
    }
    if (p.id === "repartition") return `films sur ${parJour.length} jour${parJour.length > 1 ? "s" : ""}`;
    return null;
  }).filter(Boolean);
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
  for (const brute of Array.isArray(o.preferences) ? o.preferences : []) {
    const p = ANCIENNES[brute?.id] || brute;
    if (!ids.has(p?.id) || vus.has(p.id)) continue;
    vus.add(p.id);
    preferences.push(normaliserPreference(p));
  }
  const conditions = [];
  for (const c of Array.isArray(o.conditions) ? o.conditions : []) {
    const v = conditionValide(c);
    if (v && !conditions.some(x => JSON.stringify(x) === JSON.stringify(v))) conditions.push(v);
  }
  return { preferences, conditions: conditions.slice(0, 20) };
}
function normaliserPreference(p) {
  if (p.id === "jour") return { id: "jour", jour: NOMS_JOURS.includes(p.jour) ? p.jour : "samedi" };
  if (p.id === "repartition") return { id: "repartition", mode: p.mode === "regrouper" ? "regrouper" : "etaler" };
  return { id: p.id };
}
// Coche ou décoche une préférence (cochée : en dernier). option : le jour (« jour ») ou le mode (« repartition »).
export function basculerPreference(r, id, option = null) {
  if (r.preferences.some(p => p.id === id)) return { ...r, preferences: r.preferences.filter(p => p.id !== id) };
  return { ...r, preferences: [...r.preferences, normaliserPreference({ id, jour: option, mode: option })] };
}
// Change le jour ou le mode d'une préférence déjà cochée.
export const reglerPreference = (r, id, option) => ({ ...r, preferences: r.preferences.map(p => p.id === id ? normaliserPreference({ id, jour: option, mode: option }) : p) });
// Fait passer une préférence avant la précédente.
export function monterPreference(r, id) {
  const l = [...r.preferences], i = l.findIndex(p => p.id === id);
  if (i > 0) [l[i - 1], l[i]] = [l[i], l[i - 1]];
  return { ...r, preferences: l };
}
// Les conditions qui portent sur un film qui n'est plus coché ne servent plus.
export const conditionsUtiles = (conditions, films) => conditions.filter(c => !c.film || films.includes(String(c.film)));
