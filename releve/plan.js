// Ce que chaque passage du relevé doit lire, et ce qu'il faut relire ensuite. Module pur : testé dans tests/releve.test.js.
//
// Deux passages (choix de Julien, 2 décembre 2026) :
//  - « complet », le mardi : tous les cinémas, du mardi au mardi suivant (8 jours), car les programmes de la semaine
//    (mercredi → mardi) sortent le mardi. Environ 1 000 pages, une toutes les 10 secondes : 2 à 3 heures.
//  - « quotidien », chaque matin : tous les cinémas pour aujourd'hui et demain (séances ajoutées ou annulées), plus les
//    jours restés « à relire » par le passage complet (programme publié en retard, page qui n'a pas répondu).
//  - « lointain », le mercredi et le samedi (demande de Julien, 4 décembre 2026 : voir 4 semaines à l'avance pour réserver à
//    temps les reprises et avant-premières) : tous les cinémas, des jours qui suivent la semaine du passage complet jusqu'à
//    4 semaines. Sonde du 4 décembre : au-delà de la semaine publiée le mardi, AlloCiné a déjà des séances éparses
//    (avant-premières, ciné-clubs, reprises, grosses sorties, la Cinémathèque presque complète sur 5 semaines).

export const isoParis = (d) => d.toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" });
export const plusJours = (iso, n) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const jourSemaine = (iso) => new Date(iso + "T12:00:00Z").getUTCDay();       // 0 dimanche … 2 mardi, 3 mercredi
export const JOURS_COMPLET = 8;

export const joursComplet = (aujourdhui) => Array.from({ length: JOURS_COMPLET }, (_, k) => plusJours(aujourdhui, k));
export const joursQuotidien = (aujourdhui) => [aujourdhui, plusJours(aujourdhui, 1)];

// Jusqu'où le site montre les séances : aujourd'hui et les 28 jours suivants (4 semaines).
export const HORIZON = 28;
// Jours du passage lointain : du lendemain de la semaine couverte par le dernier passage complet (mardi → mardi suivant),
// et au plus tôt après-demain (aujourd'hui et demain : passage quotidien), jusqu'à aujourd'hui + HORIZON.
export function joursLointain(aujourdhui) {
  const mardi = plusJours(aujourdhui, -((jourSemaine(aujourdhui) - 2 + 7) % 7));
  const a = [plusJours(mardi, JOURS_COMPLET), plusJours(aujourdhui, 2)].sort()[1];
  const fin = plusJours(aujourdhui, HORIZON), res = [];
  for (let j = a; j <= fin; j = plusJours(j, 1)) res.push(j);
  return res;
}

// Semaine de cinéma visée par le passage complet, désignée par son mercredi : le mardi, celle qui commence demain ;
// les autres jours (rattrapage d'un passage du mardi manqué), celle qui a commencé le mercredi précédent.
export function semaineVisee(aujourdhui) {
  const j = jourSemaine(aujourdhui);
  return plusJours(aujourdhui, j === 2 ? 1 : -((j + 4) % 7));
}

// Nombre de passages quotidiens pendant lesquels un jour est relu avant d'être abandonné.
export const ESSAIS_ECHEC = 3, ESSAIS_PAS_PUBLIE = 3, ESSAIS_SALLE_MUETTE = 1;

// Jour « maigre » : bien moins de séances que les autres jours du même cinéma. Le mardi 8 décembre 2026 au matin, AlloCiné
// n'avait presque rien pour le vendredi, le samedi et le dimanche (1 séance au lieu de 25 au MK2 Quai de Loire, pareil dans
// une cinquantaine de salles), alors que le mercredi, le jeudi et le lundi étaient complets : ces jours étaient enregistrés
// presque vides et plus jamais relus avant la veille. Un jour maigre est enregistré tel quel, puis relu chaque matin jusqu'à
// ce qu'il se remplisse (ou qu'il arrive : il est alors relu comme « demain »).
export const ESSAIS_MAIGRE = 6;
export const PART_MAIGRE = 0.4;         // moins de 40 % de la référence du cinéma
export const REFERENCE_MIN = 5;         // cinéma à moins de 5 séances par jour d'habitude : pas de jour maigre
// Référence d'un cinéma : nombre médian de séances de ses jours qui en ont.
export function referenceSeances(nombres) {
  const l = nombres.filter(n => n > 0).sort((a, b) => a - b);
  return l.length >= 3 ? l[Math.floor(l.length / 2)] : 0;
}
export const estMaigre = (seances, ref) => ref >= REFERENCE_MIN && (seances || 0) < ref * PART_MAIGRE;

/**
 * Bilan d'un passage complet.
 * @param resultats Map « cinema|jour » → { films: n, seances?: n } (lu) ou { echec: true } (pas de réponse correcte)
 * @param cinemas   identifiants relevés ; jours : jours relevés (dans l'ordre)
 * @returns {
 *   aEcrire: Set « cinema|jour » des jours à enregistrer (y compris vides : jour sans séance avant le dernier jour publié),
 *   aRelire: [{ c, j, n }] à relire par les passages quotidiens (n : nombre de passages restants),
 *   actifs: Set des cinémas qui ont au moins une séance,
 * }
 * Règles :
 *  - un jour lu avec des séances est enregistré ;
 *  - un jour vide AVANT le dernier jour où le cinéma a des séances est un vrai jour sans séance : enregistré vide ;
 *  - un jour vide APRÈS ce dernier jour veut dire « pas encore publié » : rien n'est enregistré, il est relu chaque matin ;
 *  - un cinéma sans aucune séance de la semaine est relu une fois le lendemain (programme publié en retard) ;
 *  - un jour sans réponse correcte n'efface rien et est relu chaque matin ;
 *  - un jour « maigre » (estMaigre) avant le dernier jour publié est enregistré tel quel et relu chaque matin
 *    ({ c, j, n, ref } : ref, la référence du cinéma, dit quand il sera assez rempli).
 */
export function bilanComplet(resultats, cinemas, jours) {
  const aEcrire = new Set(), aRelire = [], actifs = new Set();
  const demain = jours[1];
  for (const c of cinemas) {
    const lus = jours.map(j => ({ j, r: resultats.get(`${c}|${j}`) }));
    const avecSeances = lus.filter(x => x.r?.films > 0).map(x => x.j);
    const dernier = avecSeances[avecSeances.length - 1] || null;
    if (dernier) actifs.add(c);
    const ref = referenceSeances(lus.map(x => x.r?.seances || 0));
    for (const { j, r } of lus) {
      if (!r || r.echec) { aRelire.push({ c, j, n: ESSAIS_ECHEC }); continue; }
      if (r.films > 0 || (dernier && j < dernier)) {
        aEcrire.add(`${c}|${j}`);
        if (j >= demain && j <= dernier && estMaigre(r.seances, ref)) aRelire.push({ c, j, n: ESSAIS_MAIGRE, ref });
        continue;
      }
      // vide après le dernier jour publié, ou cinéma muet toute la semaine
      if (dernier) aRelire.push({ c, j, n: ESSAIS_PAS_PUBLIE });
      else if (j >= demain) aRelire.push({ c, j, n: ESSAIS_SALLE_MUETTE });
      // jour vide d'un cinéma muet : enregistré vide aujourd'hui seulement (rien ce jour-là, c'est sûr)
      if (!dernier && j < demain) aEcrire.add(`${c}|${j}`);
    }
  }
  return { aEcrire, aRelire, actifs };
}

/**
 * Ce que lit un passage quotidien : aujourd'hui et demain pour tous les cinémas, plus les jours « à relire » encore à venir.
 * @returns [{ c, j, relire? }] sans doublon
 */
export function aLireQuotidien(cinemas, aujourdhui, aRelire = []) {
  const vus = new Set(), liste = [];
  for (const c of cinemas) for (const j of joursQuotidien(aujourdhui)) { vus.add(`${c}|${j}`); liste.push({ c, j }); }
  const connus = new Set(cinemas);
  for (const x of aRelire) {
    if (!connus.has(x.c) || x.j < aujourdhui || vus.has(`${x.c}|${x.j}`)) continue;
    vus.add(`${x.c}|${x.j}`);
    liste.push({ c: x.c, j: x.j, relire: true });
  }
  return liste;
}

/**
 * Bilan d'un passage quotidien.
 * @param resultats Map « cinema|jour » → { films: n } ou { echec: true }
 * @returns { aEcrire: Set, aRelire: [{ c, j, n }] }
 * Aujourd'hui et demain : enregistrés même vides (« rien de publié » d'AlloCiné est fiable ; une séance annulée doit disparaître).
 * Jours à relire : enregistrés seulement s'ils ont des séances ; sinon relus encore (n - 1 fois), puis abandonnés.
 * Jour maigre (ref) : enregistré seulement s'il a plus de séances qu'avant ; relu encore tant qu'il reste maigre.
 */
export function bilanQuotidien(resultats, cinemas, aujourdhui, aRelireAvant = []) {
  const aEcrire = new Set(), aRelire = [];
  const proches = new Set(joursQuotidien(aujourdhui));
  for (const c of cinemas) for (const j of proches) {
    const r = resultats.get(`${c}|${j}`);
    if (r && !r.echec) aEcrire.add(`${c}|${j}`);
  }
  const connus = new Set(cinemas);
  for (const x of aRelireAvant) {
    if (!connus.has(x.c) || x.j < aujourdhui) continue;
    const cle = `${x.c}|${x.j}`;
    const r = resultats.get(cle);
    if (proches.has(x.j)) {
      // déjà lu comme jour proche : ne reste à relire que s'il n'a pas répondu et que demain existe encore
      if ((!r || r.echec) && x.j > aujourdhui && x.n > 1) aRelire.push({ ...x, n: x.n - 1 });
      continue;
    }
    if (x.ref) {
      if (r && !r.echec && r.films > 0) aEcrire.add(cle);
      if ((!r || r.echec || estMaigre(r.seances, x.ref)) && x.n > 1) aRelire.push({ ...x, n: x.n - 1 });
      continue;
    }
    if (r && !r.echec && r.films > 0) { aEcrire.add(cle); continue; }
    if (x.n > 1) aRelire.push({ ...x, n: x.n - 1 });
  }
  return { aEcrire, aRelire };
}

/**
 * Refus « no.showtime.error » à ne pas retenter (premier relevé complet, 3 décembre 2026 : une vingtaine de lieux culturels sans
 * programme répondaient ce refus pour tous leurs jours, et leurs 170 jours relus deux fois ont rallongé le passage d'une heure et demie).
 * Comme dans Séquence-Plan, un refus après le dernier jour où le cinéma a des séances, ou pour un cinéma sans aucune séance,
 * veut dire « rien de publié » ; seuls les refus AVANT ce dernier jour sont de vrais ratés, à retenter.
 * @param resultats Map « cinema|jour » → { films: n } ou { echec: true, refus?: true }
 * @returns Set des clés « cinema|jour » à traiter comme « rien de publié »
 */
export function refusRienDePublie(resultats) {
  const dernier = new Map();
  for (const [k, r] of resultats) {
    const [c, j] = k.split("|");
    if (r?.films > 0 && !(dernier.get(c) >= j)) dernier.set(c, j);
  }
  const rien = new Set();
  for (const [k, r] of resultats) {
    if (!r?.echec || !r.refus) continue;
    const [c, j] = k.split("|");
    if (!dernier.has(c) || j > dernier.get(c)) rien.add(k);
  }
  return rien;
}

/**
 * Cinémas de cinemas.js absents de la liste lue par le site (etat/cinemas) : ajoutés depuis le dernier passage complet.
 * @param ids identifiants de cinemas.js ; liste : la liste enregistrée [{ id }], ou null si elle n'existe pas encore
 */
export function nouveauxCinemas(ids, liste) {
  if (!Array.isArray(liste)) return [];
  const connus = new Set(liste.map(c => c.id));
  return ids.filter(id => !connus.has(id));
}

/**
 * Bilan d'un passage lointain.
 * @param resultats Map « cinema|jour » → { films: n } (lu), { saute: true } (sauté : « rien de publié » d'AlloCiné jusqu'à
 *                  son prochain jour annoncé), { echec: true, refus?: true }
 * @param existants Set « cinema|jour » des documents déjà en base sur ces jours
 * @returns { aEcrire: Set des jours avec séances, aEffacer: Set des documents en base dont le jour est désormais sans séance }
 * Un jour sans réponse, ou refusé AVANT le dernier jour où le cinéma a des séances (refus douteux), ne change rien en base.
 */
export function bilanLointain(resultats, existants = new Set()) {
  const aEcrire = new Set(), aEffacer = new Set();
  const refusSurs = refusRienDePublie(resultats);
  for (const [k, r] of resultats) {
    if (r?.films > 0) aEcrire.add(k);
    else if ((r && !r.echec) || refusSurs.has(k)) { if (existants.has(k)) aEffacer.add(k); }
  }
  return { aEcrire, aEffacer };
}

/**
 * Contrôle avec L'Officiel des spectacles (releve/offi.js) : jours où notre base a bien moins de séances qu'offi.fr.
 * Le 9 décembre 2026, le Christine Cinéma Club était vide en base toute la semaine (lu à vide par le passage complet, jamais
 * relu) alors qu'offi.fr et AlloCiné annonçaient une dizaine de séances par jour.
 * @param offi  Map « cinema|jour » → nombre de séances sur offi.fr
 * @param base  Map « cinema|jour » → nombre de séances en base (absent : 0)
 * @param jours jours contrôlés (aujourd'hui exclu : AlloCiné ne donne plus les séances déjà commencées)
 * @returns [{ c, j, offi, base }] : offi.fr a au moins ECART_MIN séances et la base moins de PART_ECART d'entre elles
 */
export const ECART_MIN = 4;
export const PART_ECART = 0.6;
export function ecartsOffi(offi, base, jours) {
  const garde = new Set(jours), ecarts = [];
  for (const [k, n] of offi) {
    const [c, j] = k.split("|");
    if (!garde.has(j) || n < ECART_MIN) continue;
    const b = base.get(k) || 0;
    if (b < n * PART_ECART) ecarts.push({ c, j, offi: n, base: b });
  }
  return ecarts.sort((a, b) => (a.c < b.c ? -1 : a.c > b.c ? 1 : a.j < b.j ? -1 : 1));
}

// Heure de Paris (0 à 23) d'un instant.
export const heureParis = (d) => Number(d.toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", hourCycle: "h23" }).slice(0, 2));
// Le programme de la semaine sort le mardi matin sur AlloCiné : pas de passage complet avant cette heure-là.
export const HEURE_COMPLET = 9;
// Une vérification quotidienne ne compte pour la journée que si elle a commencé après cette heure (avant, les cinémas n'ont
// pas encore mis à jour la journée ; le 8 décembre 2026, un passage de la veille parti à 1 h 48 bloquait tous ceux du jour).
export const HEURE_QUOTIDIEN = 5;
// Le mardi, une seconde vérification l'après-midi, après le passage complet : relit demain (le mercredi) et les jours encore
// « pas publiés » des salles qui sortent leur programme en retard.
export const HEURE_RELECTURE_MARDI = 15;
export const HEURE_LOINTAIN = 9;

/**
 * Passage à faire maintenant, d'après l'heure réelle et l'état des derniers passages (etat/releve). Utilisé par les passages
 * planifiés (MODE=auto) : le planificateur de GitHub les lance souvent des heures en retard (le 7 décembre 2026, celui de
 * 12 h 47 est parti à 1 h 48 le lendemain), donc l'heure prévue ne dit rien du travail à faire.
 * Ordre : passage complet de la semaine, puis vérification du jour, puis jours lointains.
 * @param maintenant Date ; etat : contenu de etat/releve ({ complet, quotidien, lointain })
 * @returns { mode: "complet" | "quotidien" | "lointain" | null, raison }
 */
export function choisirPassage(maintenant, etat = {}) {
  const jour = isoParis(maintenant), heure = heureParis(maintenant), js = jourSemaine(jour);
  const debutParis = (iso) => iso ? { jour: isoParis(new Date(iso)), heure: heureParis(new Date(iso)) } : null;

  const semaine = semaineVisee(jour);
  const completFait = etat.complet?.semaine === semaine && etat.complet?.termine;
  if (!completFait && !(js === 2 && heure < HEURE_COMPLET)) return { mode: "complet", raison: `semaine du ${semaine} pas encore relevée` };

  const seuil = js === 2 && heure >= HEURE_RELECTURE_MARDI ? HEURE_RELECTURE_MARDI : HEURE_QUOTIDIEN;
  const q = etat.quotidien, d = debutParis(q?.debut || q?.fin);   // (fin seule : passages d'avant le 8 décembre 2026)
  const quotidienFait = q?.jour === jour && q?.termine && d?.jour === jour && d.heure >= seuil;
  // le passage complet relit aussi aujourd'hui et demain : il vaut vérification s'il a commencé après le seuil
  const c = debutParis(etat.complet?.debut);
  const completVaut = completFait && c?.jour === jour && c.heure >= seuil;
  if (!quotidienFait && !completVaut && heure >= HEURE_QUOTIDIEN) return { mode: "quotidien", raison: seuil === HEURE_RELECTURE_MARDI ? "relecture du mardi après-midi" : `vérification du ${jour}` };

  // jours lointains : le mercredi et le samedi (ou plus tard si ces passages ont été manqués)
  let dernier = jour;
  while (![3, 6].includes(jourSemaine(dernier)) || (dernier === jour && heure < HEURE_LOINTAIN)) dernier = plusJours(dernier, -1);
  const lointainFait = etat.lointain?.termine && etat.lointain?.jour >= dernier;
  if (!lointainFait) return { mode: "lointain", raison: `jours lointains du ${dernier} pas encore relevés` };

  return { mode: null, raison: "tout est à jour" };
}
