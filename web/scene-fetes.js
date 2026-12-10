// Scènes animées des décors d'un jour (demande de Julien, 10 décembre 2026), un objet de chaque côté de la page et parfois
// un fond sur toute la page, comme les autres décors (scene.js les pose dans la page, decors-fetes.css les anime) :
// Galette des rois : la couronne en papier doré qui se balance, l'étoile du berger ; la galette entamée d'où saute la fève ;
//   des paillettes d'or qui tombent ;
// Jour de la marmotte (Un jour sans fin) : le radio-réveil qui passe de 5:59 à 6:00, encore et encore ; la marmotte qui sort
//   de son terrier dans la neige, voit son ombre et y retourne ; la neige ;
// Chandeleur : la poêle qui fait sauter la crêpe ; la pile de crêpes nappée de chocolat qui fume ;
// Saint-Valentin : un cœur percé d'une flèche qui bat ; une rose rouge qui perd un pétale ; des cœurs qui montent ;
// May the 4th : une lame d'énergie verte (poignée dessinée ici) ; deux soleils couchants sur les dunes ; des étoiles et le
//   passage en vitesse lumière ;
// Retour vers le futur : l'horloge de la tour arrêtée à 10 h 04 et l'éclair ; le tableau des dates (destination
//   OCT 21 2015, la date du jour, départ précédent OCT 26 1985) ; deux traînées de feu qui filent au bas de la page ;
// Halloween : la citrouille dont la bougie vacille ; l'araignée qui descend de sa toile ; des chauves-souris et la brume.
// Tout est dessiné ici : ni logo, ni personnage, ni typographie des films.
// Pur ornement : derrière le contenu, jamais cliquable, ignoré des lecteurs d'écran.
import { maintenant } from "./logique/saison.js";

// ---------- Galette des rois ----------
export const COURONNE = `
<svg viewBox="0 0 120 460" aria-hidden="true">
  <defs>
    <linearGradient id="sd-or-couronne" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe28a"/><stop offset=".5" stop-color="#e2ac35"/><stop offset="1" stop-color="#a8741a"/></linearGradient>
    <radialGradient id="sd-astre"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#ffe9a8"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></radialGradient>
  </defs>
  <g class="sd-astre-berger">
    <circle cx="60" cy="58" r="26" fill="url(#sd-astre)" opacity=".7"/>
    <path d="M60 28L64 54 90 58 64 62 60 88 56 62 30 58 56 54Z" fill="#fff6d6"/>
    <path d="M60 58L96 20M60 58L28 24" stroke="#ffe9a8" stroke-width="1.2" opacity=".5"/>
  </g>
  <g class="sd-couronne">
    <path d="M12 206L12 150L31 178L46 134L60 168L74 134L89 178L108 150L108 206Z" fill="url(#sd-or-couronne)" stroke="#9a6814" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M12 206L12 150L31 178L46 134L60 168L74 134L89 178L108 150L108 160L89 188L74 146L60 178L46 146L31 188L12 160Z" fill="#fff" opacity=".18"/>
    <rect x="12" y="200" width="96" height="30" rx="2" fill="url(#sd-or-couronne)" stroke="#9a6814" stroke-width="1.5"/>
    <path d="M14 206H106M14 224H106" stroke="#fff3c4" stroke-width="1" opacity=".55"/>
    <circle cx="12" cy="150" r="4" fill="#fff3c4"/><circle cx="46" cy="134" r="4" fill="#fff3c4"/><circle cx="74" cy="134" r="4" fill="#fff3c4"/><circle cx="108" cy="150" r="4" fill="#fff3c4"/>
    <ellipse cx="34" cy="215" rx="6" ry="7" fill="#c0283a" stroke="#7a1420"/><ellipse cx="60" cy="215" rx="7" ry="8" fill="#2a4fb8" stroke="#16296a"/><ellipse cx="86" cy="215" rx="6" ry="7" fill="#1f8a54" stroke="#0e4a2c"/>
    <circle cx="32" cy="212" r="1.6" fill="#fff" opacity=".8"/><circle cx="58" cy="212" r="1.8" fill="#fff" opacity=".8"/><circle cx="84" cy="212" r="1.6" fill="#fff" opacity=".8"/>
    <path class="sd-scintille" d="M46 120l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#fff"/>
    <path class="sd-scintille" style="animation-delay:-1.1s" d="M100 192l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#fff"/>
  </g>
</svg>`;

export const GALETTE = `
<svg viewBox="0 0 120 460" aria-hidden="true">
  <defs>
    <radialGradient id="sd-pate" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="#f6c76a"/><stop offset=".7" stop-color="#d9932f"/><stop offset="1" stop-color="#a9651b"/></radialGradient>
    <linearGradient id="sd-bord-galette" x1="0" x2="1"><stop offset="0" stop-color="#9c5c18"/><stop offset=".5" stop-color="#e6b05a"/><stop offset="1" stop-color="#9c5c18"/></linearGradient>
  </defs>
  <ellipse cx="60" cy="372" rx="58" ry="17" fill="#fff" stroke="#d9c7a3" stroke-width="1.5"/>
  <ellipse cx="60" cy="372" rx="46" ry="12" fill="none" stroke="#e9dcc0" stroke-width="1"/>
  <path d="M8 344V356A52 19 0 0 0 112 356V344Z" fill="url(#sd-bord-galette)"/>
  <path d="M8 350C20 354 30 348 40 353S60 350 70 354 92 349 112 352" stroke="#f7dc9c" stroke-width="1.4" fill="none" opacity=".7"/>
  <ellipse cx="60" cy="344" rx="52" ry="19" fill="url(#sd-pate)"/>
  <g fill="none" stroke="#9a5a16" stroke-width="1.1" opacity=".7">
    <path d="M60 344C50 336 30 332 14 336"/><path d="M60 344C54 334 44 328 30 327"/><path d="M60 344C58 334 54 328 48 325"/>
    <path d="M60 344C64 334 70 328 76 325"/><path d="M60 344C68 334 80 328 92 328"/><path d="M60 344C72 336 92 334 106 338"/>
    <path d="M60 344C48 350 30 356 18 354"/><path d="M60 344C54 352 46 358 36 361"/>
  </g>
  <path d="M60 344L112 344V356A52 19 0 0 1 86 371L86 359A52 19 0 0 0 112 344Z" fill="#c8862a"/>
  <path d="M60 344L112 344A52 19 0 0 1 86 360Z" fill="#f3d48a"/>
  <path d="M60 344L86 360V372L60 356Z" fill="#e8c06c"/>
  <path d="M60 344L112 344V356L60 356Z" fill="#f0cc7a" opacity=".9"/>
  <g class="sd-feve">
    <ellipse cx="80" cy="348" rx="7" ry="5" fill="#fbf7ee" stroke="#9ab0d6" stroke-width="1"/>
    <path d="M80 345l1 2 2 .3-1.5 1.4.4 2-1.9-1-1.9 1 .4-2-1.5-1.4 2-.3z" fill="#e2ac35"/>
  </g>
  <g class="sd-part">
    <path d="M30 262L82 262A52 19 0 0 1 56 278Z" fill="url(#sd-pate)"/>
    <path d="M30 262L56 278V290L30 274Z" fill="#e8c06c"/><path d="M56 278A52 19 0 0 0 82 262V274A52 19 0 0 1 56 290Z" fill="url(#sd-bord-galette)"/>
    <path d="M28 276H88L84 282H26Z" fill="#c7ccd4"/><path d="M84 279H112" stroke="#8a6a3a" stroke-width="4" stroke-linecap="round"/>
  </g>
</svg>`;

const ORS = ["#ffd86b", "#e2ac35", "#fff3c4"];
export const PAILLETTES = `<div class="sd-paillettes">${Array.from({ length: 22 }, (_, i) => {
  const x = (i * 43.1) % 100, taille = [3, 5, 4, 6, 3, 4][i % 6], duree = 11 + (i * 5) % 8, retard = -((i * 3.1) % 18);
  return `<i style="--x:${x.toFixed(1)}%;--t:${taille}px;--c:${ORS[i % 3]};--duree:${duree}s;--retard:${retard.toFixed(1)}s;--vent:${((i % 5) - 2) * 12}px"></i>`;
}).join("")}</div>`;

// ---------- Jour de la marmotte ----------
export const REVEIL = `
<svg viewBox="0 0 120 460" aria-hidden="true">
  <defs>
    <linearGradient id="sd-noyer" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a5a34"/><stop offset="1" stop-color="#5a3519"/></linearGradient>
  </defs>
  <g class="sd-reveil">
    <path d="M86 168L104 120" stroke="#6b737d" stroke-width="2" stroke-linecap="round"/><circle cx="104" cy="120" r="2.5" fill="#6b737d"/>
    <rect x="6" y="168" width="108" height="70" rx="10" fill="url(#sd-noyer)" stroke="#3b220e" stroke-width="1.5"/>
    <rect x="10" y="172" width="100" height="4" rx="2" fill="#fff" opacity=".12"/>
    <g fill="#2d1a0b">${[0, 1, 2, 3, 4].map(r => [0, 1, 2, 3].map(c => `<circle cx="${18 + c * 7}" cy="${186 + r * 9}" r="2.3"/>`).join("")).join("")}</g>
    <rect x="46" y="180" width="62" height="34" rx="4" fill="#120c08" stroke="#3b220e"/>
    <g font-family="'Share Tech Mono',monospace" font-size="22" text-anchor="middle" fill="#ff3b1f">
      <text class="sd-heure-avant" x="77" y="205">5:59</text>
      <text class="sd-heure-apres" x="77" y="205">6:00</text>
    </g>
    <text x="102" y="212" font-family="'Share Tech Mono',monospace" font-size="5" fill="#ff3b1f" opacity=".8" text-anchor="end">AM</text>
    <rect x="46" y="220" width="62" height="10" rx="2" fill="#d9c49a"/>
    <path d="M52 225H102" stroke="#3b220e" stroke-width=".8"/><rect class="sd-curseur" x="70" y="221" width="3" height="8" fill="#c4452c"/>
    <rect x="16" y="238" width="12" height="5" rx="2" fill="#2d1a0b"/><rect x="92" y="238" width="12" height="5" rx="2" fill="#2d1a0b"/>
  </g>
  <g class="sd-sonnerie" stroke="#c4452c" stroke-width="2.4" stroke-linecap="round" fill="none">
    <path d="M2 156L-6 146"/><path d="M14 150L10 138"/><path d="M106 150L110 138"/><path d="M118 156L126 146"/>
  </g>
</svg>`;

export const MARMOTTE = `
<svg viewBox="0 0 120 460" aria-hidden="true">
  <defs>
    <clipPath id="sd-clip-terrier"><rect x="0" y="0" width="120" height="398"/></clipPath>
    <linearGradient id="sd-congere" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#d6e2ee"/></linearGradient>
    <linearGradient id="sd-fondu-cotes" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".22" stop-color="#fff"/><stop offset=".78" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <mask id="sd-masque-congere" maskUnits="userSpaceOnUse" x="-20" y="300" width="160" height="200"><rect x="-20" y="300" width="160" height="200" fill="url(#sd-fondu-cotes)"/></mask>
    <radialGradient id="sd-soleil-pale"><stop offset="0" stop-color="#fff6d8"/><stop offset=".5" stop-color="#ffe6a8" stop-opacity=".7"/><stop offset="1" stop-color="#ffe6a8" stop-opacity="0"/></radialGradient>
  </defs>
  <circle class="sd-soleil-pale" cx="88" cy="70" r="34" fill="url(#sd-soleil-pale)"/>
  <path mask="url(#sd-masque-congere)" d="M-20 404C10 382 34 376 60 378C88 380 108 384 140 400V470H-20Z" fill="url(#sd-congere)"/>
  <ellipse cx="60" cy="396" rx="24" ry="8" fill="#2b2118"/>
  <ellipse class="sd-ombre-marmotte" cx="98" cy="404" rx="20" ry="4" fill="#5a7590" opacity=".0"/>
  <g clip-path="url(#sd-clip-terrier)">
    <g class="sd-marmotte">
      <ellipse cx="60" cy="372" rx="22" ry="30" fill="#8a5a33"/>
      <ellipse cx="60" cy="378" rx="13" ry="20" fill="#c79a6b"/>
      <g class="sd-tete-marmotte">
        <circle cx="47" cy="320" r="5.5" fill="#6e4424"/><circle cx="73" cy="320" r="5.5" fill="#6e4424"/>
        <circle cx="47" cy="320" r="2.6" fill="#c79a6b"/><circle cx="73" cy="320" r="2.6" fill="#c79a6b"/>
        <ellipse cx="60" cy="334" rx="17" ry="16" fill="#8a5a33"/>
        <ellipse cx="60" cy="342" rx="9" ry="7" fill="#d8b38a"/>
        <circle cx="53" cy="331" r="2.6" fill="#1a120b"/><circle cx="67" cy="331" r="2.6" fill="#1a120b"/>
        <circle cx="53.8" cy="330.2" r=".8" fill="#fff"/><circle cx="67.8" cy="330.2" r=".8" fill="#fff"/>
        <ellipse cx="60" cy="338.5" rx="3.2" ry="2.2" fill="#3a2414"/>
        <rect x="58" y="344" width="4" height="4" rx=".6" fill="#fffaf0" stroke="#c7b28e" stroke-width=".4"/>
      </g>
      <ellipse cx="51" cy="358" rx="4" ry="5" fill="#6e4424"/><ellipse cx="69" cy="358" rx="4" ry="5" fill="#6e4424"/>
    </g>
  </g>
  <path mask="url(#sd-masque-congere)" d="M30 398C40 404 80 404 90 398C96 402 110 406 140 404V470H-20V404C6 406 22 402 30 398Z" fill="url(#sd-congere)"/>
  <path d="M34 399C46 403 74 403 86 399" stroke="#fff" stroke-width="2" fill="none"/>
</svg>`;

export const NEIGE_CLAIRE = `<div class="sd-neige sd-neige-claire">${Array.from({ length: 20 }, (_, i) => {
  const x = (i * 37.3) % 100, taille = [3, 5, 4, 6, 3, 5, 4, 7][i % 8], duree = 10 + (i * 7) % 9, retard = -((i * 2.9) % 17);
  return `<i style="--x:${x.toFixed(1)}%;--t:${taille}px;--duree:${duree}s;--retard:${retard.toFixed(1)}s;--vent:${((i % 5) - 2) * 14}px"></i>`;
}).join("")}</div>`;

// ---------- Chandeleur ----------
const crepe = (id) => `<ellipse cx="0" cy="0" rx="34" ry="9" fill="url(#${id})"/>
      <g fill="#b0661c" opacity=".55"><ellipse cx="-12" cy="-2" rx="4" ry="1.4"/><ellipse cx="8" cy="2" rx="5" ry="1.6"/><ellipse cx="18" cy="-3" rx="3" ry="1"/><ellipse cx="-22" cy="2" rx="3" ry="1"/></g>
      <ellipse cx="0" cy="0" rx="34" ry="9" fill="none" stroke="#c07a26" stroke-width="1.2"/>`;
export const POELE = `
<svg viewBox="0 0 120 460" aria-hidden="true">
  <defs>
    <radialGradient id="sd-crepe-doree"><stop offset="0" stop-color="#f7d58c"/><stop offset=".8" stop-color="#e9b25a"/><stop offset="1" stop-color="#c98a35"/></radialGradient>
  </defs>
  <g class="sd-vole-crepe"><g transform="translate(56 392)"><g class="sd-retourne-crepe">${crepe("sd-crepe-doree")}</g></g></g>
  <g class="sd-poele">
    <path d="M94 402L128 426" stroke="#2a1a10" stroke-width="9" stroke-linecap="round"/>
    <path d="M100 406L126 424" stroke="#6b4426" stroke-width="5" stroke-linecap="round"/>
    <ellipse cx="56" cy="404" rx="44" ry="14" fill="#1d1d22"/>
    <path d="M12 402C12 416 100 416 100 402V408C100 422 12 422 12 408Z" fill="#2b2b31"/>
    <ellipse cx="56" cy="402" rx="38" ry="10" fill="#34343b"/>
    <ellipse cx="56" cy="402" rx="38" ry="10" fill="none" stroke="#55555e" stroke-width="1"/>
  </g>
</svg>`;

export const PILE_CREPES = `
<svg viewBox="0 0 120 460" aria-hidden="true">
  <defs>
    <radialGradient id="sd-crepe-pile"><stop offset="0" stop-color="#f7d58c"/><stop offset=".85" stop-color="#e5aa52"/><stop offset="1" stop-color="#c98a35"/></radialGradient>
    <linearGradient id="sd-chocolat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6b3a1c"/><stop offset="1" stop-color="#3e1f0c"/></linearGradient>
  </defs>
  <g class="sd-vapeur" fill="none" stroke="#c9b28c" stroke-width="2.5" stroke-linecap="round" opacity=".55">
    <path d="M44 300C38 288 50 280 44 266C40 256 48 248 46 240"/>
    <path style="animation-delay:-1.2s" d="M62 296C68 284 56 276 62 262C66 252 58 244 60 236"/>
    <path style="animation-delay:-2.3s" d="M80 300C74 288 86 280 80 266C76 256 84 248 82 240"/>
  </g>
  <ellipse cx="60" cy="430" rx="56" ry="15" fill="#fff" stroke="#c7d0de" stroke-width="1.5"/>
  <ellipse cx="60" cy="430" rx="40" ry="10" fill="none" stroke="#1f4e9c" stroke-width="1.2" stroke-dasharray="4 3"/>
  ${Array.from({ length: 9 }, (_, i) => `<ellipse cx="${60 + ((i * 7) % 5) - 2}" cy="${418 - i * 9}" rx="${42 - (i % 3)}" ry="10" fill="url(#sd-crepe-pile)" stroke="#c07a26" stroke-width="1"/>`).join("")}
  <path d="M28 346C30 340 90 340 92 346C92 352 86 352 84 360C83 364 79 364 79 359C78 352 70 352 68 356C67 372 60 372 60 362C59 352 46 354 44 358C43 366 37 366 37 360C36 352 28 352 28 346Z" fill="url(#sd-chocolat)"/>
  <path class="sd-nappe" d="M84 356C84 366 84 374 82 378A2.4 2.4 0 0 0 86 378C86 372 86 364 86 356Z" fill="#4a2510"/>
  <path class="sd-nappe" style="animation-delay:-1.6s" d="M60 360C60 372 60 384 58 390A2.4 2.4 0 0 0 62 390C62 384 62 372 62 360Z" fill="#4a2510"/>
  <path d="M40 343C46 341 56 340 64 341" stroke="#a5683a" stroke-width="1.5" fill="none" opacity=".7"/>
  <rect x="50" y="334" width="16" height="8" rx="2" fill="#fff1a8" stroke="#e5c75a"/>
</svg>`;

// ---------- Saint-Valentin ----------
const COEUR = "M60 120C60 120 50 92 26 92C8 92 0 108 0 124C0 160 40 186 60 214C80 186 120 160 120 124C120 108 112 92 94 92C70 92 60 120 60 120Z";
export const COEUR_FLECHE = `
<svg viewBox="0 0 120 460" aria-hidden="true">
  <defs>
    <linearGradient id="sd-coeur" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff6f98"/><stop offset="1" stop-color="#c8174a"/></linearGradient>
  </defs>
  <g class="sd-fleche-coeur">
    <path d="M4 266L116 112" stroke="#e8c58a" stroke-width="3" stroke-linecap="round"/>
    <g class="sd-bat"><g transform="translate(0 70)">
      <path d="${COEUR}" fill="url(#sd-coeur)"/>
      <path d="M22 108C14 112 10 122 12 132" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".45"/>
    </g></g>
    <path d="M78 165L116 112" stroke="#e8c58a" stroke-width="3" stroke-linecap="round"/>
    <path d="M116 112L104 116L112 124Z M116 112L120 100 L108 108Z" fill="#f5c26b"/>
    <path d="M110 108L122 98L118 112Z" fill="#f5c26b"/>
    <g fill="#ffd1dc" stroke="#ff4f81" stroke-width=".8">
      <path d="M4 266L-6 262L2 256Z"/><path d="M4 266L8 276L14 268Z"/><path d="M10 258L0 254L8 248Z"/><path d="M10 258L14 268L20 260Z"/>
    </g>
  </g>
</svg>`;

export const ROSE = `
<svg viewBox="0 0 120 460" aria-hidden="true">
  <defs>
    <radialGradient id="sd-petale" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#ff5d7a"/><stop offset=".7" stop-color="#d1123f"/><stop offset="1" stop-color="#8e0a2a"/></radialGradient>
  </defs>
  <g class="sd-tige">
    <path d="M60 450C56 400 66 350 58 300C52 262 62 230 60 200" stroke="#2f7a3a" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M58 340C40 330 28 334 20 344C34 350 46 350 58 340Z" fill="#3a9447"/><path d="M58 340C44 338 32 340 22 344" stroke="#256b30" stroke-width="1" fill="none"/>
    <path d="M60 280C76 268 90 270 100 278C88 288 74 290 60 280Z" fill="#3a9447"/><path d="M60 280C74 278 88 278 98 278" stroke="#256b30" stroke-width="1" fill="none"/>
    <path d="M61 390L66 386M57 312L52 308M60 240L65 236" stroke="#2f7a3a" stroke-width="2" stroke-linecap="round"/>
    <path d="M60 206C50 206 44 198 46 190L60 196L74 190C76 198 70 206 60 206Z" fill="#3a9447"/>
    <g class="sd-fleur">
      <ellipse cx="60" cy="154" rx="23" ry="12" fill="#b80f39"/>
      <path d="M36 150C28 168 36 188 54 196C44 184 40 170 42 156Z" fill="#a50d33"/>
      <path d="M84 150C92 168 84 188 66 196C76 184 80 170 78 156Z" fill="#a50d33"/>
      <path d="M36 152C36 180 48 196 60 196C72 196 84 180 84 152C78 160 70 164 60 160C50 164 42 160 36 152Z" fill="url(#sd-petale)"/>
      <path d="M38 152C38 134 50 124 60 124C70 124 82 134 82 152C76 146 68 144 60 148C52 144 44 146 38 152Z" fill="#d1123f"/>
      <path d="M44 150C46 138 54 132 62 133C72 134 78 142 76 150C70 144 62 142 56 146C52 144 48 146 44 150Z" fill="#ff5d7a"/>
      <path d="M60 148C52 146 50 138 58 136C66 134 70 142 64 146C60 148 56 144 60 141" fill="none" stroke="#7a0a24" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M44 168C50 176 56 180 60 180M76 168C70 176 64 180 60 180" fill="none" stroke="#8e0a2a" stroke-width="1.2" opacity=".7"/>
    </g>
    <path class="sd-petale-tombe" d="M72 186C66 180 72 172 80 176C84 180 80 190 72 186Z" fill="#d1123f"/>
  </g>
</svg>`;

const ROSES = ["#ff4f81", "#ff8fb0", "#f5c26b", "#ffd1dc", "#c8174a"];
export const COEURS = `<div class="sd-coeurs">${Array.from({ length: 16 }, (_, i) => {
  const x = (i * 47.3) % 100, taille = [10, 14, 8, 18, 12, 9][i % 6], duree = 12 + (i * 5) % 9, retard = -((i * 3.7) % 20);
  return `<i style="--x:${x.toFixed(1)}%;--t:${taille}px;--c:${ROSES[i % 5]};--duree:${duree}s;--retard:${retard.toFixed(1)}s;--vent:${((i % 5) - 2) * 18}px"></i>`;
}).join("")}</div>`;

// ---------- May the 4th ----------
// la lame d'énergie : une poignée cylindrique à crans, un bouton rouge ; la lame verte qui vibre
export const SABRE = `
<svg viewBox="0 0 120 460" aria-hidden="true">
  <defs>
    <linearGradient id="sd-halo-sabre" x1="0" x2="1"><stop offset="0" stop-color="#4cff7a" stop-opacity="0"/><stop offset=".5" stop-color="#4cff7a" stop-opacity=".9"/><stop offset="1" stop-color="#4cff7a" stop-opacity="0"/></linearGradient>
    <linearGradient id="sd-metal-sabre" x1="0" x2="1"><stop offset="0" stop-color="#3a3f48"/><stop offset=".35" stop-color="#d6dbe2"/><stop offset=".6" stop-color="#9aa1ab"/><stop offset="1" stop-color="#2c3038"/></linearGradient>
  </defs>
  <g class="sd-sabre">
    <g class="sd-lame-verte">
      <rect x="38" y="28" width="44" height="320" rx="22" fill="url(#sd-halo-sabre)" opacity=".3"/>
      <rect x="48" y="36" width="24" height="312" rx="12" fill="url(#sd-halo-sabre)"/>
      <rect x="56" y="44" width="8" height="304" rx="4" fill="#f2fff5"/>
    </g>
    <rect x="47" y="344" width="26" height="16" rx="2" fill="url(#sd-metal-sabre)"/>
    <path d="M47 352H73" stroke="#20242b" stroke-width="1"/>
    <rect x="50" y="360" width="20" height="78" rx="2" fill="url(#sd-metal-sabre)"/>
    ${[0, 1, 2, 3, 4, 5].map(i => `<rect x="49" y="${392 + i * 7}" width="22" height="3.5" rx="1" fill="#15181d"/>`).join("")}
    <rect x="62" y="368" width="6" height="10" rx="1.5" fill="#c3202a"/><rect x="63" y="369" width="2" height="4" rx="1" fill="#ff8c8c"/>
    <rect x="52" y="366" width="4" height="18" rx="1" fill="#20242b"/>
    <rect x="48" y="436" width="24" height="8" rx="2" fill="#5b616b"/>
  </g>
</svg>`;

export const DEUX_SOLEILS = `
<svg viewBox="0 0 120 460" aria-hidden="true">
  <defs>
    <radialGradient id="sd-soleil-a"><stop offset="0" stop-color="#fff6d6"/><stop offset=".45" stop-color="#ffd25a"/><stop offset="1" stop-color="#ffb02e" stop-opacity="0"/></radialGradient>
    <radialGradient id="sd-soleil-b"><stop offset="0" stop-color="#ffe9c4"/><stop offset=".45" stop-color="#ff9a3c"/><stop offset="1" stop-color="#ff6a1a" stop-opacity="0"/></radialGradient>
    <radialGradient id="sd-crepuscule" cx=".5" cy=".85" r=".6"><stop offset="0" stop-color="#ff9a3c" stop-opacity=".3"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient>
    <linearGradient id="sd-fondu-dunes" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".25" stop-color="#fff"/><stop offset=".75" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <mask id="sd-masque-dunes" maskUnits="userSpaceOnUse" x="-20" y="360" width="160" height="110"><rect x="-20" y="360" width="160" height="110" fill="url(#sd-fondu-dunes)"/></mask>
  </defs>
  <ellipse cx="60" cy="392" rx="64" ry="54" fill="url(#sd-crepuscule)" opacity=".7"/>
  <g class="sd-soleils">
    <circle cx="44" cy="300" r="26" fill="url(#sd-soleil-a)"/><circle cx="44" cy="300" r="11" fill="#fff3c8"/>
    <circle cx="84" cy="328" r="20" fill="url(#sd-soleil-b)"/><circle cx="84" cy="328" r="8" fill="#ffdcae"/>
  </g>
  <g mask="url(#sd-masque-dunes)">
    <path d="M-20 392C10 376 34 380 58 388C82 396 104 384 140 378V470H-20Z" fill="#3a2614"/>
    <path d="M-20 414C14 402 46 408 72 416C96 424 116 412 140 408V470H-20Z" fill="#24170b"/>
  </g>
</svg>`;

export const ESPACE = `<div class="sd-espace">${Array.from({ length: 30 }, (_, i) => {
  const x = (i * 31.7) % 100, y = (i * 53.3) % 100, t = [1, 2, 1, 1.5, 2.5][i % 5], d = 2 + (i % 4);
  return `<b style="--x:${x.toFixed(1)}%;--y:${y.toFixed(1)}%;--t:${t}px;--d:${d}s;--retard:${(-(i * .7) % 4).toFixed(1)}s"></b>`;
}).join("")}${[[22, 0], [64, -3.3], [44, -6.1]].map(([y, retard]) => `<i style="--y:${y}%;--retard:${retard}s"></i>`).join("")}</div>`;

// ---------- Retour vers le futur ----------
// l'horloge de la tour, arrêtée à 10 h 04 (l'heure où la foudre la frappe) ; l'éclair qui tombe de temps en temps
const aiguille = (angle, long, large) => `<path d="M60 ${200 + 6}L${60 - large} 200L60 ${200 - long}L${60 + large} 200Z" transform="rotate(${angle} 60 200)" fill="#1b1730"/>`;
export const HORLOGE = `
<svg viewBox="0 0 120 460" aria-hidden="true">
  <defs>
    <radialGradient id="sd-cadran"><stop offset="0" stop-color="#fffdf2"/><stop offset="1" stop-color="#e7dfc4"/></radialGradient>
    <linearGradient id="sd-fondu-tour" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <mask id="sd-masque-tour" maskUnits="userSpaceOnUse" x="0" y="100" width="120" height="360"><rect x="0" y="100" width="120" height="360" fill="url(#sd-fondu-tour)"/></mask>
  </defs>
  <path class="sd-eclair" d="M78 -10L62 46L76 48L54 104L70 106L52 150" stroke="#e8fbff" stroke-width="3" fill="none" stroke-linejoin="bevel"/>
  <path class="sd-eclair sd-eclair-halo" d="M78 -10L62 46L76 48L54 104L70 106L52 150" stroke="#4fd8ff" stroke-width="9" fill="none" opacity=".45" stroke-linejoin="bevel"/>
  <path d="M14 150L60 120L106 150Z" fill="#3a3352" stroke="#6b6290" stroke-width="1.5"/>
  <rect x="10" y="150" width="100" height="100" fill="#2a2440" stroke="#6b6290" stroke-width="1.5"/>
  <g mask="url(#sd-masque-tour)"><rect x="10" y="250" width="100" height="210" fill="#221d36"/>
  <path d="M24 270V460M48 270V460M72 270V460M96 270V460" stroke="#3a3352" stroke-width="5"/></g>
  <circle cx="60" cy="200" r="40" fill="url(#sd-cadran)" stroke="#c9a54a" stroke-width="3"/>
  <g stroke="#1b1730">${Array.from({ length: 12 }, (_, i) => `<path d="M60 164V${i % 3 ? 169 : 172}" stroke-width="${i % 3 ? 1.2 : 2.4}" transform="rotate(${i * 30} 60 200)"/>`).join("")}</g>
  ${aiguille(302, 22, 2.6)}${aiguille(24, 32, 1.8)}
  <circle cx="60" cy="200" r="2.6" fill="#c9a54a"/>
  <rect class="sd-flash" x="-200" y="-40" width="520" height="560" fill="#e8fbff"/>
</svg>`;

// le tableau des dates : destination, aujourd'hui (la date de l'appareil), départ précédent
const MOIS_EN = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const dateEcran = (d) => `${MOIS_EN[d.getMonth()]} ${String(d.getDate()).padStart(2, "0")} ${d.getFullYear()}`;
const panneauDate = (y, libelle, texte, couleur, retard) => `
    <rect x="4" y="${y}" width="112" height="48" rx="4" fill="#15121f" stroke="#4a4560" stroke-width="1.5"/>
    <rect x="10" y="${y + 6}" width="100" height="24" rx="2" fill="#07060c"/>
    <text class="sd-chiffres-date" style="animation-delay:${retard}s" x="60" y="${y + 24}" text-anchor="middle" font-family="'Share Tech Mono',monospace" font-size="13.5" letter-spacing=".5" fill="${couleur}">${texte}</text>
    <text x="60" y="${y + 41}" text-anchor="middle" font-family="Bitter,serif" font-weight="700" font-size="6.2" letter-spacing="1" fill="#d8d3e6">${libelle}</text>`;
export const DATES = (aujourdhui = maintenant()) => `
<svg viewBox="0 0 120 460" aria-hidden="true">
  <g class="sd-tableau">
    ${panneauDate(120, "DESTINATION", "OCT 21 2015", "#ff4a3d", 0)}
    ${panneauDate(178, "AUJOURD'HUI", dateEcran(aujourdhui), "#5cff8a", -.7)}
    ${panneauDate(236, "DÉPART PRÉCÉDENT", "OCT 26 1985", "#ffb000", -1.4)}
  </g>
  <rect x="24" y="320" width="72" height="30" rx="4" fill="#15121f" stroke="#4a4560" stroke-width="1.5"/>
  <text class="sd-vitesse" x="60" y="342" text-anchor="middle" font-family="'Share Tech Mono',monospace" font-size="17" fill="#ffb000">88 MPH</text>
</svg>`;

export const TRAINEES = `<div class="sd-trainees"><i></i><i></i><b></b></div>`;

// ---------- Halloween ----------
export const CITROUILLE = `
<svg viewBox="0 0 120 460" aria-hidden="true">
  <defs>
    <radialGradient id="sd-courge" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="#ffa64a"/><stop offset=".75" stop-color="#ee6a10"/><stop offset="1" stop-color="#a8420a"/></radialGradient>
    <radialGradient id="sd-lueur"><stop offset="0" stop-color="#ffd36a" stop-opacity=".55"/><stop offset="1" stop-color="#ff7a1a" stop-opacity="0"/></radialGradient>
  </defs>
  <circle class="sd-lueur" cx="60" cy="400" r="70" fill="url(#sd-lueur)"/>
  <path d="M58 352C56 342 60 334 68 330L72 334C66 338 64 344 66 352Z" fill="#4f6b2a"/>
  <path d="M68 334C78 326 90 330 92 338" stroke="#4f6b2a" stroke-width="2.4" fill="none" stroke-linecap="round"/>
  <ellipse cx="34" cy="404" rx="26" ry="42" fill="url(#sd-courge)"/>
  <ellipse cx="86" cy="404" rx="26" ry="42" fill="url(#sd-courge)"/>
  <ellipse cx="60" cy="404" rx="30" ry="46" fill="url(#sd-courge)"/>
  <path d="M46 362C40 390 40 420 46 448M74 362C80 390 80 420 74 448" stroke="#b9500c" stroke-width="1.5" fill="none" opacity=".7"/>
  <g class="sd-bougie" fill="#ffd36a">
    <path d="M34 386L50 380L46 396Z"/><path d="M86 386L70 380L74 396Z"/>
    <path d="M56 402L60 394L64 402Z"/>
    <path d="M28 412C40 420 50 424 60 424C70 424 80 420 92 412C90 428 76 438 60 438C44 438 30 428 28 412Z M40 418L44 426L48 420Z M56 422L60 430L64 422Z M72 420L76 426L80 418Z"/>
  </g>
</svg>`;

export const ARAIGNEE = `
<svg viewBox="0 0 120 460" aria-hidden="true">
  <g fill="none" stroke="#d9cfe0" stroke-width=".9" opacity=".55">
    <path d="M120 0L20 0M120 0L36 60M120 0L80 96M120 0L120 110"/>
    <path d="M100 0Q98 14 105 16Q110 22 120 22"/><path d="M78 0Q76 26 88 30Q98 42 120 44"/>
    <path d="M56 0Q54 38 72 46Q86 64 120 66"/><path d="M34 0Q34 52 58 62Q74 86 120 88"/>
  </g>
  <g class="sd-araignee">
    <path d="M60 -460V300" stroke="#d9cfe0" stroke-width="1" opacity=".7"/>
    <g class="sd-pattes" stroke="#120a14" stroke-width="2.6" fill="none" stroke-linecap="round">
      <path d="M54 300L38 290L30 300"/><path d="M54 304L36 302L28 314"/><path d="M54 308L38 314L32 328"/><path d="M55 312L42 324L40 338"/>
      <path d="M66 300L82 290L90 300"/><path d="M66 304L84 302L92 314"/><path d="M66 308L82 314L88 328"/><path d="M65 312L78 324L80 338"/>
    </g>
    <ellipse cx="60" cy="298" rx="7" ry="6" fill="#1c1020"/>
    <ellipse cx="60" cy="314" rx="11" ry="13" fill="#1c1020"/>
    <path d="M57 309L63 309L60 314L63 319L57 319L60 314Z" fill="#ff7a1a"/>
    <circle cx="57.5" cy="296" r="1.4" fill="#ff7a1a"/><circle cx="62.5" cy="296" r="1.4" fill="#ff7a1a"/>
  </g>
</svg>`;

export const NUIT_HALLOWEEN = `<div class="sd-chauves-souris">${[[12, 0, 14], [26, -4.5, 17], [8, -9, 12], [34, -12.5, 19]].map(([y, retard, d]) =>
  `<i style="--y:${y}%;--retard:${retard}s;--duree:${d}s"></i>`).join("")}</div><div class="sd-brume"></div>`;
