// Contrôle du relevé avec L'Officiel des spectacles (offi.fr) : demande de Julien, 9 décembre 2026.
// L'Officiel publie, pour chaque cinéma, une page avec toute la semaine (mercredi → mardi). On n'en garde que le NOMBRE de
// séances par jour, pour repérer les jours où notre base (lue sur AlloCiné) en a beaucoup moins : ces jours-là sont relus sur
// AlloCiné. Rien de L'Officiel n'est enregistré ni montré sur le site (ses conditions d'utilisation interdisent de republier son
// contenu sans accord écrit). robots.txt d'offi.fr : les pages de cinéma sont permises.
// Module pur (aucun accès réseau ni base) : testé dans tests/releve.test.js.
import { plusJours } from "./plan.js";

export const urlOffi = (slug) => `https://www.offi.fr/cinema/${slug}.html`;
export const UA_OFFI = {
  "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15",
  Accept: "text/html",
};

// Identifiant AlloCiné → adresse de la page du cinéma sur offi.fr (/cinema/<adresse>.html). Relevée le 9 décembre 2026 dans
// les pages /cinema/paris-1er.html … paris-20e.html (77 salles) ; les 3 salles hors de Paris trouvées par les pages de films.
// Les lieux absents d'offi.fr (Cinémathèque, Lucernaire, musées, instituts…) ne sont pas contrôlés.
export const SALLES_OFFI = {
  C0119: "forum-des-images-4290",
  C0159: "ugc-cine-cite-les-halles-3322",
  C0060: "gaumont-opera-cote-premier-5580",
  C0065: "le-rex-3071",
  C0050: "mk2-beaubourg-2806",
  C0013: "nouveau-latina-2584",
  C0170: "la-clef-2495",
  C0083: "studio-des-ursulines-3210",
  C0016: "studio-galande-3211",
  C0076: "cinema-du-pantheon-1829",
  W7504: "lepee-de-bois-2179",
  C0071: "ecoles-cinema-club-1362",
  C0020: "filmotheque-quartier-latin-2323",
  C0073: "champo-1755",
  C0117: "espace-saint-michel-2285",
  C0072: "grand-action-2403",
  C0074: "reflet-medicis-3059",
  C0096: "saint-germain-des-pres-3111",
  C0041: "nouvel-odeon-3051",
  C0015: "christine-cinema-club-1361",
  C0105: "ugc-rotonde-3337",
  C0095: "3-luxembourg-3308",
  C0099: "mk2-parnasse-2813",
  C0054: "arlequin-1438",
  C0100: "saint-andre-des-arts-3105",
  C0092: "mk2-hautefeuille-2810",
  C0102: "ugc-danton-3325",
  C0097: "mk2-odeon-2812",
  C0104: "ugc-odeon-3334",
  C0103: "ugc-montparnasse-3332",
  C6336: "publicis-cinemas-3038",
  C0108: "lincoln-2605",
  C0009: "balzac-1515",
  C0089: "max-linder-panorama-2754",
  C0126: "ugc-opera-3335",
  C0012: "5-caumartin-1843",
  G02BG: "pathe-palace-5579",
  C0134: "larchipel-1429",
  W7510: "le-louxor-5697",
  C0023: "le-brady-1580",
  C0139: "majestic-bastille-2710",
  C0040: "bastille-1524",
  C0140: "mk2-bastille-2805",
  C0146: "ugc-lyon-bastille-3330",
  C0144: "mk2-nation-2811",
  C0026: "ugc-cine-cite-bercy-3320",
  W7513: "fondation-jerome-seydoux-pathe-6069",
  C0147: "escurial-panorama-2187",
  C0024: "gaumont-gobelins-2380",
  C0150: "ugc-gobelins-3327",
  C2954: "mk2-bibliotheque-2808",
  C0153: "le-denfert-1989",
  C0005: "lentrepot-2176",
  C0052: "gaumont-parnasse-cote-montparnos-5583",
  C0025: "sept-parnassiens-3178",
  C0037: "gaumont-alesia-2373",
  C0158: "gaumont-parnasse-2382",
  W7515: "le-chaplin-3113",
  C0161: "gaumont-convention-2377",
  C0116: "gaumont-aquaboulevard-2374",
  W7502: "pathe-beaugrenelle-5832",
  C0120: "majestic-passy-2711",
  W7517: "club-de-letoile-4671",
  C0172: "mac-mahon-2631",
  C0004: "cinema-des-cineastes-1825",
  P7517: "les-7-batignolles-6756",
  C0175: "ugc-maillot-3331",
  C0061: "studio-28-3203",
  G0G46: "leciney-7742",
  C0179: "pathe-wepler-2964",
  C0189: "geode-2386",
  C1621: "mk2-quai-de-loire-5586",
  C0003: "mk2-quai-de-seine-5585",
  W7509: "ugc-cine-cite-paris-19-5823",
  W7520: "pathe-la-villette-6477",
  W7519: "etoile-lilas-5535",
  C0192: "mk2-gambetta-2809",
  B0258: "pathe-quai-divry-2963",
  B0116: "georges-melies-2388",
  G0GJC: "pathe-ile-seguin-7788",
};

const MOIS = { janvier: 1, fevrier: 2, mars: 3, avril: 4, mai: 5, juin: 6, juillet: 7, aout: 8, septembre: 9, octobre: 10, novembre: 11, decembre: 12 };
const sansAccents = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// « 9 » et « Décembre » → la date AAAA-MM-JJ la plus proche d'aujourd'hui (de 3 jours avant à 14 jours après), ou null.
export function dateOnglet(jour, mois, aujourdhui) {
  const m = MOIS[sansAccents(mois).trim()];
  const j = Number(jour);
  if (!m || !j) return null;
  for (let k = -3; k <= 14; k++) {
    const d = plusJours(aujourdhui, k);
    if (Number(d.slice(5, 7)) === m && Number(d.slice(8, 10)) === j) return d;
  }
  return null;
}

/**
 * Page d'un cinéma sur offi.fr → nombre de séances par jour.
 * Onglets des jours : <a … href="#t_0" …>Mercredi<br><b> 9</b><br> Décembre</a> ; contenu de chaque jour dans
 * <div role="tabpanel" … id="t_0">, une heure par <span class="… event-times">10:00</span>.
 * @returns Map « AAAA-MM-JJ » → nombre de séances (un jour sans onglet n'y est pas : L'Officiel n'annonce rien ce jour-là).
 *          Map vide si la page n'a pas la forme attendue.
 */
export function compterSeancesOffi(html, aujourdhui) {
  const dates = new Map();
  for (const m of html.matchAll(/href="#(t_\d+)"[^>]*>([\s\S]{0,200}?)<\/a>/g)) {
    const t = m[2].match(/<b>\s*(\d{1,2})\s*<\/b>\s*<br\s*\/?>\s*([^\s<]+)/);
    const d = t && dateOnglet(t[1], t[2], aujourdhui);
    if (d) dates.set(m[1], d);
  }
  const panneaux = [...html.matchAll(/<div[^>]*\bid="(t_\d+)"[^>]*>/g)].map(m => ({ id: m[1], debut: m.index }));
  const res = new Map();
  panneaux.forEach((p, i) => {
    const d = dates.get(p.id);
    if (!d) return;
    const morceau = html.slice(p.debut, panneaux[i + 1]?.debut ?? html.length);
    res.set(d, (morceau.match(/class="[^"]*\bevent-times\b[^"]*"[^>]*>\s*\d{1,2}[:h]\d{2}\s*</g) || []).length);
  });
  return res;
}
