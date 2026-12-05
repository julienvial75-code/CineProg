// Connecteur AlloCiné : lit les séances d'un cinéma pour un jour et les met au format de MatchCut.
// Source : les horaires publiés par AlloCiné, lus par l'accès NON OFFICIEL qu'utilisent leurs propres pages (repris du relevé
// de Séquence-Plan, job/seances.js). Il peut changer ou être coupé sans prévenir : le relevé garde alors les horaires déjà en
// base et le signale. Tout ce qui dépend d'AlloCiné est dans ce fichier, pour pouvoir passer plus tard aux sources officielles
// des exploitants sans toucher au reste.
// Module pur (aucun accès réseau ni base) : testé dans tests/releve.test.js.

export const UA_ALLOCINE = {
  "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15",
  Accept: "application/json",
};
export const urlJour = (idCinema, jour, page = 1) => `https://www.allocine.fr/_/showtimes/theater-${idCinema}/d-${jour}/p-${page}/`;

// Lien de réservation d'une séance, en code court (repris tel quel de Séquence-Plan ; le site refait l'adresse avec
// web/logique/reservation.js) :
//   https://www.ugc.fr/reservationSeances.html?id=330091509171…          → « u:330091509171 »
//   https://www.mk2.com/panier/seance/tickets?cinemaId=0004&sessionId=144809… → « m:0004:144809 »
//   https://achat.maxlinder.com/r/15286                                     → « x:15286 »
// Autre site : l'adresse entière sans les paramètres de suivi (utm_, mtm_). Sinon le lien « relais » d'AlloCiné. Aucun : null.
export function codeReservation(seance) {
  const billets = seance?.data?.ticketing || [];
  const direct = billets.filter(t => t?.provider !== "relay").flatMap(t => t?.urls || []);
  const relais = billets.filter(t => t?.provider === "relay").flatMap(t => t?.urls || []);
  for (const brut of direct) {
    let u;
    try { u = new URL(brut); } catch { continue; }
    if (u.protocol !== "https:") continue;
    const hote = u.hostname.replace(/^www\./, "");
    if (hote === "ugc.fr" && /^\d+$/.test(u.searchParams.get("id") || "")) return `u:${u.searchParams.get("id")}`;
    if (hote === "mk2.com" && /^\d+$/.test(u.searchParams.get("cinemaId") || "") && /^\d+$/.test(u.searchParams.get("sessionId") || "")) return `m:${u.searchParams.get("cinemaId")}:${u.searchParams.get("sessionId")}`;
    const ml = hote === "achat.maxlinder.com" && u.pathname.match(/^\/r\/(\d+)$/);
    if (ml) return `x:${ml[1]}`;
    for (const k of [...u.searchParams.keys()]) if (/^(utm|mtm)_/i.test(k)) u.searchParams.delete(k);
    return u.toString();
  }
  return relais.find(u => /^https:\/\//.test(u)) || null;
}

// Version d'une séance : « VO » (version originale, sous-titrée si besoin), « VF » (doublée en français),
// « FR » (film en langue française : sa VF est sa VO). Autre valeur AlloCiné : gardée en minuscules.
export function version(diffusionVersion) {
  const v = String(diffusionVersion || "").toUpperCase();
  if (v === "ORIGINAL") return "VO";
  if (v === "DUBBED") return "VF";
  if (v === "LOCAL") return "FR";
  return v ? v.toLowerCase() : null;
}

// Durée en minutes, quelle que soit la forme donnée par AlloCiné (« 1h 52min », « PT1H52M », secondes ou minutes). null si inconnue.
export function dureeMinutes(x) {
  if (x == null || x === "") return null;
  if (typeof x === "number") return x > 600 ? Math.round(x / 60) : x > 0 ? Math.round(x) : null;
  const s = String(x);
  const iso = s.match(/^PT(?:(\d+)H)?(?:(\d+)M)?/i);
  if (iso && (iso[1] || iso[2])) return Number(iso[1] || 0) * 60 + Number(iso[2] || 0);
  const hm = s.match(/(\d+)\s*h\s*(\d+)?/i);
  if (hm) return Number(hm[1]) * 60 + Number(hm[2] || 0);
  const m = s.match(/^(\d+)\s*(min)?$/i);
  return m ? dureeMinutes(Number(m[1])) : null;
}

// Format de projection notable (IMAX, 3D, 4DX, Dolby…), d'après les étiquettes de la séance. null si standard.
const FORMATS = [["IMAX", /imax/i], ["4DX", /4dx/i], ["ScreenX", /screen\s*x/i], ["Dolby", /dolby/i], ["3D", /(^|[^a-z0-9])3d/i], ["70mm", /70\s*mm/i], ["35mm", /35\s*mm/i]];
export function formatSeance(s) {
  const etiquettes = [s?.projection, s?.experience, s?.format?.name, s?.format, s?.tags]
    .flat(2).map(x => typeof x === "string" ? x : x?.name || x?.tag || x?.label || "").filter(Boolean).join(" ");
  const trouves = FORMATS.filter(([, re]) => re.test(etiquettes)).map(([nom]) => nom);
  return trouves.length ? trouves.join(" ") : null;
}

const lendemain = (iso) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); };
// ordre des séances : les séances de nuit (n) après celles du jour
const parHeure = (a, b) => (a.n || 0) - (b.n || 0) || a.h.localeCompare(b.h);

// Sorties en salles annoncées par AlloCiné (« movie.releases ») : { so: dates de la sortie d'origine (« Released »), triées,
// sans doublon ; rs: true si le film ressort en salles (« ReRelease ») }. Les sorties en vidéo, VOD, SVOD ou à la télévision
// sont ignorées. Servent à ranger le film dans sa rubrique sur la page Séances (web/logique/rubriques.js), comme Séquence-Plan.
export function sortiesSalles(m) {
  const date = (r) => String(r?.releaseDate?.date || "").slice(0, 10);
  const salle = (r) => (r?.releaseTags?.tagTypes || ["THEATER"]).includes("THEATER");
  const l = (m?.releases || []).filter(r => r?.name === "Released" && salle(r)).map(date).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d));
  return { so: [...new Set(l)].sort().slice(-6), rs: (m?.releases || []).some(r => r?.name === "ReRelease") };
}

// Un film d'une réponse AlloCiné → { id, t, to?, a?, d?, p?, g?, so?, rs?, s: [{ h, n?, v?, r?, f?, ap? }] }, ou null s'il n'a aucune séance ce jour-là.
// jour : seules les séances de ce jour-là sont gardées, plus celles de la nuit suivante (avant 5 h le lendemain), marquées « n: 1 »
// (séance de minuit d'un samedi soir, par exemple).
export function convertirFilm(x, jour) {
  const m = x?.movie || {};
  const brutes = Object.values(x?.showtimes || {}).flatMap(l => (Array.isArray(l) ? l : [])).filter(s => s?.startsAt);
  const seances = [];
  const vues = new Set();
  for (const s of brutes) {
    const debut = String(s.startsAt);
    const nuit = !!jour && debut.startsWith(lendemain(jour)) && debut.slice(11, 13) < "05";
    if (jour && !debut.startsWith(jour) && !nuit) continue;
    const h = debut.slice(11, 16);
    const v = version(s.diffusionVersion);
    const f = formatSeance(s);
    // même heure, même version, mais autre format (IMAX à côté d'une salle normale) : deux séances distinctes
    const cle = `${h}|${v}|${f}`;
    if (vues.has(cle)) continue;
    vues.add(cle);
    const r = codeReservation(s);
    // ap : avant-première ou séance spéciale (« isPreview » d'AlloCiné)
    seances.push({ h, ...(nuit ? { n: 1 } : {}), ...(v ? { v } : {}), ...(r ? { r } : {}), ...(f ? { f } : {}), ...(s.isPreview ? { ap: 1 } : {}) });
  }
  if (!m.title || !seances.length) return null;
  seances.sort(parHeure);
  // année de production : dans « movie.data » (vu le 3 décembre 2026 ; « movie.productionYear » est vide), sinon l'année de
  // la sortie d'origine en salles (jamais celle d'une ressortie : 1984 passait pour un film de 2026)
  const { so, rs } = sortiesSalles(m);
  const a = Number(m.data?.productionYear) || Number(m.productionYear) || Number(so[0]?.slice(0, 4)) || null;
  const d = dureeMinutes(m.runtime);
  const p = m.poster?.url || null;
  const g = (m.genres || []).map(x => x?.translate || x?.tag || (typeof x === "string" ? x : null)).filter(Boolean);
  const id = String(m.internalId || m.id || "").replace(/^\D+/, "") || null;
  return {
    id, t: m.title,
    ...(m.originalTitle && m.originalTitle !== m.title ? { to: m.originalTitle } : {}),
    ...(a ? { a } : {}), ...(d ? { d } : {}), ...(p ? { p } : {}), ...(g.length ? { g } : {}), ...(so.length ? { so } : {}), ...(rs ? { rs: 1 } : {}),
    s: seances,
  };
}

// Réponse « rien de publié ce jour-là » : next.showtime.on (programme pas encore sorti, ou jour sans séance).
export const rienDePublie = (r) => !!(r?.error && /next\.showtime/i.test(r.message || ""));
// Refus « no.showtime.error » : AlloCiné le renvoie parfois à tort pour un jour qui a des séances (vu par Séquence-Plan,
// 29 novembre 2026), et aussi pour les jours trop lointains. Traité comme un échec à retenter.
// Sonde du 4 décembre 2026 : « rien de publié » donne aussi le prochain jour avec séances (nextDate), fiable ; un refus
// donne toujours nextDate null, même quand des séances sont annoncées plus loin (UGC Les Halles : refus les 30 et
// 31 décembre, séances le 1er janvier). On peut donc sauter jusqu'au nextDate d'un « rien de publié », jamais s'arrêter sur un refus.
export const refusSansSeance = (r) => !!(r?.error && /no\.showtime/i.test(r.message || ""));

/**
 * Lit toutes les pages d'un cinéma pour un jour.
 * @param lire     (url) => JSON (réseau fourni par l'appelant, avec ses nouvelles tentatives)
 * @param attendre (ms) => Promise : pause entre deux pages
 * @returns { films: [...], pages } ; lève une erreur si AlloCiné ne répond pas correctement.
 */
export async function lireJour(idCinema, jour, lire, { attendre = () => Promise.resolve(), pauseEntrePages = 3000 } = {}) {
  const films = [];
  let pages = 0;
  for (let page = 1; page <= 8; page++) {
    const r = await lire(urlJour(idCinema, jour, page));
    pages++;
    // « suivant » : prochain jour où AlloCiné annonce des séances dans ce cinéma (« nextDate »), s'il le donne
    if (rienDePublie(r)) return { films, pages, vide: true, suivant: /^\d{4}-\d{2}-\d{2}/.test(r.nextDate || "") ? String(r.nextDate).slice(0, 10) : null };
    if (!r || r.error) {
      const e = new Error(r?.message || "réponse inattendue");
      e.refusSansSeance = refusSansSeance(r);
      throw e;
    }
    for (const x of r.results || []) {
      const f = convertirFilm(x, jour);
      if (!f) continue;
      const deja = films.find(y => y.id && y.id === f.id);
      if (deja) deja.s = [...deja.s, ...f.s].sort(parHeure);
      else films.push(f);
    }
    if (page >= (r.pagination?.totalPages || 1)) break;
    await attendre(pauseEntrePages);
  }
  films.sort((a, b) => a.t.localeCompare(b.t, "fr"));
  return { films, pages, vide: films.length === 0 };
}
