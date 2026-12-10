// Petites animations du décor : un objet de chaque côté de la page, propre au décor choisi.
// Thriller : couteau qui goutte et sang qui coule du haut ; Science-fiction : deux lames d'énergie ;
// Western : deux revolvers (l'un fume, l'autre tourne) ; Fantasy : deux épées vikings ornées ;
// Noël : un sucre d'orge noué d'un ruban et une boule de sapin qui se balancent, la neige qui tombe sur toute la page ;
// Nouvel an (1er-7 janvier) : un cotillon d'où jaillissent des serpentins, une coupe de champagne qui pétille,
// des feux d'artifice qui éclatent et des confettis qui tombent sur toute la page ;
// Lumière 1895 (du 28 au 31 décembre, anniversaire du cinéma) : le Cinématographe Lumière sur son trépied, manivelle qui tourne et
// faisceau qui tremble ; une bobine qui déroule sa pellicule, dont les images montrent l'arrivée d'un train ; sur toute la
// page, le grain et les rayures d'un vieux film qui papillote.
// Les décors d'un jour (galette des rois, marmotte, Chandeleur, Saint-Valentin, May the 4th, Retour vers le futur,
// Halloween) ont leurs scènes dans scene-fetes.js.
// Pur ornement : derrière le contenu, jamais cliquable, ignoré des lecteurs d'écran.
// Les quatre scènes sont dans la page ; decors.css n'affiche que celle du décor en cours (body[data-genre]).
// Animations coupées pour les personnes qui ont demandé moins d'animations (prefers-reduced-motion).

import { COURONNE, GALETTE, PAILLETTES, REVEIL, MARMOTTE, NEIGE_CLAIRE, POELE, PILE_CREPES, COEUR_FLECHE, ROSE, COEURS,
  SABRE, DEUX_SOLEILS, ESPACE, HORLOGE, DATES, TRAINEES, CITROUILLE, ARAIGNEE, NUIT_HALLOWEEN } from "./scene-fetes.js";

export const THRILLER_COUTEAU = `
<svg viewBox="0 0 120 460" aria-hidden="true">
  <defs>
    <linearGradient id="sd-lame" x1="0" x2="1"><stop offset="0" stop-color="#5d636e"/><stop offset=".45" stop-color="#d9dde3"/><stop offset=".55" stop-color="#aeb4bd"/><stop offset="1" stop-color="#6d737d"/></linearGradient>
    <linearGradient id="sd-manche" x1="0" x2="1"><stop offset="0" stop-color="#121418"/><stop offset=".5" stop-color="#2c3038"/><stop offset="1" stop-color="#121418"/></linearGradient>
    <linearGradient id="sd-reflet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <clipPath id="sd-clip-lame"><path d="M48 150H78V222C78 262 66 292 51 318C49 310 48 302 48 296Z"/></clipPath>
  </defs>
  <g class="sd-oscille">
    <rect x="45" y="24" width="36" height="116" rx="9" fill="url(#sd-manche)"/>
    <circle cx="63" cy="50" r="3.2" fill="#b9bec6"/><circle cx="63" cy="82" r="3.2" fill="#b9bec6"/><circle cx="63" cy="114" r="3.2" fill="#b9bec6"/>
    <rect x="44" y="138" width="38" height="13" rx="3" fill="#8d939c"/>
    <path d="M48 150H78V222C78 262 66 292 51 318C49 310 48 302 48 296Z" fill="url(#sd-lame)"/>
    <g clip-path="url(#sd-clip-lame)"><rect class="sd-reflet" x="40" y="120" width="50" height="40" fill="url(#sd-reflet)"/></g>
    <path d="M78 236C77 268 66 294 51 318C49 310 48 302 48 298C55 290 58 282 60 270C64 276 66 268 68 258C71 262 74 252 78 236Z" fill="#a3060f"/>
    <path d="M62 262C63 270 66 274 68 268" fill="none" stroke="#e0202c" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>
  </g>
  <ellipse class="sd-flaque" cx="51" cy="446" rx="22" ry="5" fill="#8c0510"/>
  <ellipse class="sd-eclat" cx="51" cy="446" rx="14" ry="3" fill="none" stroke="#d4111d" stroke-width="1.5"/>
  <path class="sd-goutte" d="M51 316C47 324 45 328 45 331A6 6 0 0 0 57 331C57 328 55 324 51 316Z" fill="#c10a16"/>
  <path class="sd-goutte sd-goutte-2" d="M51 316C47 324 45 328 45 331A6 6 0 0 0 57 331C57 328 55 324 51 316Z" fill="#c10a16"/>
</svg>`;

const THRILLER_COULURES = `
<svg viewBox="0 0 120 460" aria-hidden="true">
  <path d="M0 0H120V10C112 14 106 10 100 14C94 18 88 12 80 14C72 16 66 12 58 15C50 18 44 12 36 14C28 16 22 11 14 14C8 16 4 13 0 14Z" fill="#9d0510"/>
  <path class="sd-coulure" style="--d:0s;--l:1.7" d="M18 12C15 12 15 16 15 40A3 3 0 0 0 21 40C21 16 21 12 18 12Z" fill="#9d0510"/>
  <path class="sd-coulure" style="--d:-2.1s;--l:2.4" d="M47 12C44 12 44 16 44 66A3.5 3.5 0 0 0 51 66C51 16 50 12 47 12Z" fill="#9d0510"/>
  <path class="sd-coulure" style="--d:-4.3s;--l:1.4" d="M76 12C73 12 73 16 73 30A3 3 0 0 0 79 30C79 16 79 12 76 12Z" fill="#9d0510"/>
  <path class="sd-coulure" style="--d:-1.2s;--l:2" d="M104 13C101 13 101 16 101 52A3.2 3.2 0 0 0 107.4 52C107.4 16 107 13 104 13Z" fill="#9d0510"/>
  <circle class="sd-goutte-chute" cx="47.5" cy="74" r="3.6" fill="#b5080f"/>
</svg>`;

export const lameEnergie = (cls, couleur) => `
<svg viewBox="0 0 120 460" aria-hidden="true" class="${cls}">
  <defs>
    <linearGradient id="sd-halo-${cls}" x1="0" x2="1"><stop offset="0" stop-color="${couleur}" stop-opacity="0"/><stop offset=".5" stop-color="${couleur}" stop-opacity=".9"/><stop offset="1" stop-color="${couleur}" stop-opacity="0"/></linearGradient>
    <linearGradient id="sd-poignee-${cls}" x1="0" x2="1"><stop offset="0" stop-color="#20242c"/><stop offset=".45" stop-color="#9aa3b2"/><stop offset="1" stop-color="#262b34"/></linearGradient>
  </defs>
  <g class="sd-balance">
    <g class="sd-lame-energie">
      <path class="sd-halo-large" d="M34 344V70L60 4L86 70V344Z" fill="url(#sd-halo-${cls})" opacity=".28"/>
      <path class="sd-halo" d="M46 344V64L60 16L74 64V344Z" fill="url(#sd-halo-${cls})"/>
      <path d="M55 344V60L60 30L65 60V344Z" fill="#fff"/>
    </g>
    <path d="M48 340H72L75 352H45Z" fill="#c9d0db"/>
    <rect x="49" y="352" width="22" height="92" rx="3" fill="url(#sd-poignee-${cls})"/>
    <path d="M71 364L80 370V392L71 398Z M49 364L43 368V384L49 388Z" fill="#3a404b"/>
    <g fill="#14171c"><rect x="49" y="404" width="22" height="3"/><rect x="49" y="412" width="22" height="3"/><rect x="49" y="420" width="22" height="3"/><rect x="49" y="428" width="22" height="3"/></g>
    <circle class="sd-voyant" cx="60" cy="378" r="3" fill="${couleur}"/>
    <path d="M47 444H73L69 452H51Z" fill="#596172"/>
  </g>
</svg>`;

export const REVOLVER = `
  <g class="sd-revolver">
    <rect x="96" y="31" width="96" height="11" rx="2" fill="#3c3d43"/>
    <rect x="186" y="25" width="4" height="7" fill="#3c3d43"/>
    <path d="M100 34H188" stroke="#7d7f88" stroke-width="1.5"/>
    <rect x="100" y="43" width="66" height="5" rx="2" fill="#56575e"/>
    <path d="M56 26H98V60H84C80 70 72 72 66 64L58 62Z" fill="#46474e"/>
    <rect x="70" y="25" width="28" height="36" rx="4" fill="#6a6c75"/><path d="M72 30H96" stroke="#9a9ca5" stroke-width="2" stroke-linecap="round"/>
    <g stroke="#3a3b41" stroke-width="1.6" stroke-linecap="round"><path d="M77 34V56"/><path d="M84 34V56"/><path d="M91 34V56"/></g>
    <path d="M60 28L50 12L58 10L66 26Z" fill="#3c3d43"/>
    <path d="M64 62C66 78 82 80 88 62" fill="none" stroke="#3c3d43" stroke-width="3.5"/>
    <path d="M72 62C73 68 75 71 78 72" fill="none" stroke="#2a2b30" stroke-width="3" stroke-linecap="round"/>
    <path d="M60 54C54 70 42 92 30 112C32 120 44 122 50 116C58 100 66 82 74 60Z" fill="#7a4521"/>
    <path d="M58 64C52 78 46 90 40 102" fill="none" stroke="#5a3014" stroke-width="1.5" opacity=".7"/>
    <circle cx="54" cy="80" r="2.2" fill="#c8a35a"/>
  </g>`;

const WESTERN_FUMEE = `
<svg viewBox="0 0 200 460" aria-hidden="true">
  <g transform="translate(40 330) rotate(-62)">${REVOLVER}</g>
  <defs><radialGradient id="sd-fumee"><stop offset="0" stop-color="#9b8b76" stop-opacity=".55"/><stop offset=".6" stop-color="#9b8b76" stop-opacity=".25"/><stop offset="1" stop-color="#9b8b76" stop-opacity="0"/></radialGradient></defs>
  <g transform="translate(162 172)"><g class="sd-fumee" fill="url(#sd-fumee)">
    ${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `<circle style="--d:${(-i * 0.6).toFixed(1)}s;--x:${[6, -4, 10, 0, 14, -2, 8, 4][i]}px" cx="0" cy="0" r="${[10, 12, 9, 13, 11, 10, 12, 9][i]}"/>`).join("")}
  </g></g>
</svg>`;

const WESTERN_TOURNE = `
<svg viewBox="0 0 200 460" aria-hidden="true">
  <g transform="translate(160 330) scale(-1 1) rotate(-62) translate(76 68)"><g class="sd-pirouette"><g transform="translate(-76 -68)">${REVOLVER}</g></g></g>
</svg>`;

export const EPEE_VIKING = `
<svg viewBox="0 0 120 460" aria-hidden="true">
  <defs>
    <linearGradient id="sd-acier" x1="0" x2="1"><stop offset="0" stop-color="#7b8189"/><stop offset=".5" stop-color="#e6e9ec"/><stop offset="1" stop-color="#8a9098"/></linearGradient>
    <linearGradient id="sd-or" x1="0" x2="1"><stop offset="0" stop-color="#7a5a14"/><stop offset=".5" stop-color="#f0d07a"/><stop offset="1" stop-color="#8a6618"/></linearGradient>
    <linearGradient id="sd-reflet-epee" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fffbe8" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <clipPath id="sd-clip-epee"><path d="M47 150H73L71 398C70 420 64 438 60 446C56 438 50 420 49 398Z"/></clipPath>
  </defs>
  <g class="sd-flotte">
    <path d="M36 52C36 40 44 36 48 40C48 26 54 18 60 18C66 18 72 26 72 40C76 36 84 40 84 52Z" fill="url(#sd-or)"/>
    <g fill="none" stroke="#5e430c" stroke-width="1.3"><path d="M48 40C50 48 56 50 60 44C64 50 70 48 72 40"/><circle cx="60" cy="30" r="4"/><path d="M42 48C46 44 50 46 50 50M78 48C74 44 70 46 70 50"/></g>
    <rect x="32" y="52" width="56" height="10" rx="4" fill="url(#sd-or)"/>
    <path d="M38 57H82" stroke="#5e430c" stroke-width="1" stroke-dasharray="3 2"/>
    <rect x="50" y="62" width="20" height="76" rx="4" fill="#3a2414"/>
    <g stroke="#1e1209" stroke-width="1.6"><path d="M50 70L70 78M50 82L70 90M50 94L70 102M50 106L70 114M50 118L70 126"/></g>
    <g fill="#c9ccd1"><rect x="49" y="64" width="22" height="3" rx="1.5"/><rect x="49" y="133" width="22" height="3" rx="1.5"/></g>
    <path d="M22 140C40 136 80 136 98 140L96 152C80 149 40 149 24 152Z" fill="url(#sd-or)"/>
    <g fill="#5e430c"><circle cx="34" cy="145" r="1.8"/><circle cx="47" cy="144" r="1.8"/><circle cx="73" cy="144" r="1.8"/><circle cx="86" cy="145" r="1.8"/></g>
    <path d="M56 140C58 146 62 146 64 140" fill="none" stroke="#5e430c" stroke-width="1.4"/>
    <path d="M47 150H73L71 398C70 420 64 438 60 446C56 438 50 420 49 398Z" fill="url(#sd-acier)"/>
    <rect x="56.5" y="158" width="7" height="236" rx="3.5" fill="#6d737b"/>
    <g class="sd-runes" fill="none" stroke="#f3d27a" stroke-width="1.5" stroke-linecap="round">
      <path d="M60 172V188M60 176L64 172"/><path d="M58 200L62 208L58 216"/><path d="M60 228V244M57 232L63 238"/>
      <path d="M58 256L62 262L58 268L62 274"/><path d="M60 286V302M60 290L57 287M60 290L63 287"/><path d="M58 314L62 322M62 314L58 322"/>
      <path d="M60 336V352M57 340H63"/><path d="M58 364L62 370L58 376"/>
    </g>
    <g clip-path="url(#sd-clip-epee)"><rect class="sd-reflet-epee" x="40" y="110" width="40" height="46" fill="url(#sd-reflet-epee)"/></g>
  </g>
</svg>`;

// ---------- Noël ----------
// le sucre d'orge : une crosse blanche à rayures rouges en biais (motif masqué par la forme), un nœud de ruban et du houx
const SUCRE_ORGE = `
<svg viewBox="0 0 120 460" aria-hidden="true">
  <defs>
    <pattern id="sd-rayures" width="26" height="26" patternUnits="userSpaceOnUse" patternTransform="rotate(38)">
      <rect width="26" height="26" fill="#fbf7f0"/><rect width="9" height="26" fill="#d42a32"/><rect x="11" width="2.5" height="26" fill="#2f8a52"/>
    </pattern>
    <mask id="sd-masque-canne"><path d="M76 448V128C76 78 30 70 28 112" fill="none" stroke="#fff" stroke-width="22" stroke-linecap="round"/></mask>
    <linearGradient id="sd-relief-canne" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".22"/><stop offset=".4" stop-color="#fff" stop-opacity=".35"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient>
  </defs>
  <g class="sd-balance-noel">
    <rect x="0" y="40" width="120" height="420" fill="url(#sd-rayures)" mask="url(#sd-masque-canne)"/>
    <rect x="65" y="128" width="22" height="320" fill="url(#sd-relief-canne)"/>
    <g transform="translate(76 168)">
      <path d="M0 0C-6 18-10 34-20 52L-12 54C-6 38-2 22 2 4Z M0 0C6 16 12 30 22 46L14 49C8 34 4 20-2 4Z" fill="#b8151f"/>
      <path d="M0 0C-14-14-34-16-34-4C-34 8-14 6 0 0Z M0 0C14-14 34-16 34-4C34 8 14 6 0 0Z" fill="#d42a32"/>
      <path d="M0 0C-12-8-26-10-28-4M0 0C12-8 26-10 28-4" fill="none" stroke="#ff8a8f" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>
      <ellipse cx="0" cy="0" rx="6" ry="5" fill="#a5121b"/>
      <g transform="translate(-10 -14) rotate(-30)"><path d="M0 0C4-6 10-6 12-12C14-6 20-4 24-8C22-2 26 4 22 6C18 4 14 8 12 12C10 6 4 6 0 0Z" fill="#2f8a52"/></g>
      <g transform="translate(12 -16) rotate(20)"><path d="M0 0C4-6 10-6 12-12C14-6 20-4 24-8C22-2 26 4 22 6C18 4 14 8 12 12C10 6 4 6 0 0Z" fill="#256f42"/></g>
      <g fill="#e0262f"><circle cx="-3" cy="-12" r="4"/><circle cx="4" cy="-15" r="4"/><circle cx="2" cy="-8" r="4"/></g>
      <g fill="#fff" opacity=".7"><circle cx="-4.5" cy="-13.5" r="1.1"/><circle cx="2.5" cy="-16.5" r="1.1"/></g>
    </g>
  </g>
</svg>`;

// la boule du sapin, pendue à son ruban : rouge, bande dorée, reflet ; une petite étoile y scintille
const BOULE_NOEL = `
<svg viewBox="0 0 120 460" aria-hidden="true">
  <defs>
    <radialGradient id="sd-boule" cx=".38" cy=".34" r=".75"><stop offset="0" stop-color="#ff7a7f"/><stop offset=".45" stop-color="#d42a32"/><stop offset="1" stop-color="#5e0a10"/></radialGradient>
    <linearGradient id="sd-or-noel" x1="0" x2="1"><stop offset="0" stop-color="#8a6416"/><stop offset=".5" stop-color="#f6d77c"/><stop offset="1" stop-color="#8a6416"/></linearGradient>
    <clipPath id="sd-clip-boule"><circle cx="60" cy="292" r="48"/></clipPath>
  </defs>
  <g class="sd-pendule">
    <path d="M60 0V232" stroke="#d42a32" stroke-width="3"/>
    <path d="M60 222C50 214 44 220 50 226C54 230 58 228 60 226C62 228 66 230 70 226C76 220 70 214 60 222Z" fill="#d42a32"/>
    <rect x="49" y="232" width="22" height="14" rx="2" fill="url(#sd-or-noel)"/>
    <path d="M52 236V244M57 236V244M63 236V244M68 236V244" stroke="#6d4e10" stroke-width="1"/>
    <circle cx="60" cy="292" r="48" fill="url(#sd-boule)"/>
    <g clip-path="url(#sd-clip-boule)">
      <path d="M8 280C40 292 80 292 112 280V300C80 312 40 312 8 300Z" fill="url(#sd-or-noel)"/>
      <path d="M8 290C40 302 80 302 112 290" fill="none" stroke="#6d4e10" stroke-width="1" stroke-dasharray="2 4"/>
      <g fill="#fff4cf"><path d="M30 262l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/><path d="M84 326l1.6 4 4 1.6-4 1.6-1.6 4-1.6-4-4-1.6 4-1.6z"/><path d="M74 258l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z"/></g>
    </g>
    <ellipse cx="44" cy="270" rx="12" ry="7" transform="rotate(-35 44 270)" fill="#fff" opacity=".45"/>
    <path class="sd-scintille" d="M88 266l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="#fff8de"/>
  </g>
</svg>`;

// la neige : des flocons qui tombent en se balançant, devant tout le fond mais derrière le contenu
const NEIGE = `<div class="sd-neige">${Array.from({ length: 26 }, (_, i) => {
  const x = (i * 37.3) % 100, taille = [3, 5, 4, 7, 3, 6, 4, 9][i % 8], duree = 9 + (i * 7) % 9, retard = -((i * 2.9) % 17);
  return `<i style="--x:${x.toFixed(1)}%;--t:${taille}px;--duree:${duree}s;--retard:${retard.toFixed(1)}s;--vent:${((i % 5) - 2) * 14}px"></i>`;
}).join("")}</div>`;

// ---------- Nouvel an ----------
const FETE = ["#ffcf4a", "#ff4fa3", "#46d9ff", "#b69bff", "#f4f1ff"];

// le cotillon : un cône rayé or et rose, ouverture en haut ; des serpentins frisés en jaillissent et ondulent, des confettis sautent
const serpentin = (d, couleur, retard) => `<path class="sd-serpentin" style="animation-delay:${retard}s" d="${d}" fill="none" stroke="${couleur}" stroke-width="5" stroke-linecap="round"/>`;
const COTILLON = `
<svg viewBox="0 0 120 460" aria-hidden="true">
  <defs>
    <pattern id="sd-rayures-fete" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(-30)">
      <rect width="18" height="18" fill="#ffcf4a"/><rect width="8" height="18" fill="#ff4fa3"/><rect x="11" width="2" height="18" fill="#fff"/>
    </pattern>
    <linearGradient id="sd-relief-cone" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".3"/><stop offset=".45" stop-color="#fff" stop-opacity=".3"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient>
  </defs>
  <g class="sd-cotillon">
    ${serpentin("M58 262C40 230 78 214 60 186C42 158 82 140 64 110C50 86 76 70 70 46", "#46d9ff", 0)}
    ${serpentin("M66 262C86 238 104 236 98 206C92 178 116 166 110 136", "#ff4fa3", -.6)}
    ${serpentin("M52 262C30 246 14 240 20 210C26 182 4 168 10 140", "#ffcf4a", -1.2)}
    <path d="M34 258L86 258L64 438Q60 446 56 438Z" fill="url(#sd-rayures-fete)"/>
    <path d="M34 258L86 258L64 438Q60 446 56 438Z" fill="url(#sd-relief-cone)"/>
    <ellipse cx="60" cy="258" rx="27" ry="7" fill="#2a1d55" stroke="#ffcf4a" stroke-width="2.5"/>
    <g class="sd-saute">${[[-14, "#ffcf4a"], [10, "#46d9ff"], [-4, "#ff4fa3"], [16, "#b69bff"], [-20, "#f4f1ff"], [2, "#ffcf4a"]].map(([dx, c], i) =>
      `<rect class="sd-bout" style="--dx:${dx}px;animation-delay:${(-i * .45).toFixed(2)}s" x="57" y="250" width="6" height="9" rx="1" fill="${c}"/>`).join("")}</g>
  </g>
</svg>`;

// la coupe de champagne : une flûte où montent des bulles, un reflet ; une petite étoile y brille de temps en temps
const COUPE = `
<svg viewBox="0 0 120 460" aria-hidden="true">
  <defs>
    <linearGradient id="sd-champagne" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9a3"/><stop offset="1" stop-color="#e2a92c"/></linearGradient>
    <clipPath id="sd-clip-flute"><path d="M36 150C36 230 44 290 60 300C76 290 84 230 84 150Z"/></clipPath>
  </defs>
  <g class="sd-trinque">
    <g clip-path="url(#sd-clip-flute)">
      <rect x="30" y="176" width="60" height="140" fill="url(#sd-champagne)"/>
      <path d="M30 176h60v7c-10 4-20-4-30 0s-20-4-30 0z" fill="#fff8e1"/>
      ${Array.from({ length: 9 }, (_, i) => `<circle class="sd-bulle" style="--d:${(2.2 + (i % 4) * .5).toFixed(1)}s;animation-delay:${(-i * .37).toFixed(2)}s" cx="${44 + (i * 7) % 32}" cy="296" r="${[1.6, 2.2, 1.2, 1.8][i % 4]}" fill="#fffbe8"/>`).join("")}
    </g>
    <path d="M36 150C36 230 44 290 60 300C76 290 84 230 84 150Z" fill="#ffffff14" stroke="#f4f1ff" stroke-width="2.5"/>
    <path d="M43 162C43 214 48 258 56 280" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".5"/>
    <path d="M60 300V420" stroke="#f4f1ff" stroke-width="4"/>
    <ellipse cx="60" cy="424" rx="26" ry="6" fill="#ffffff20" stroke="#f4f1ff" stroke-width="2.5"/>
    <path class="sd-scintille" d="M88 160l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="#fff8de"/>
  </g>
</svg>`;

// le fond : des feux d'artifice qui éclatent tour à tour dans les marges et tout en haut de la page, et des confettis qui tombent en tournoyant
const FEUX = `<div class="sd-feux">${[[10, 14, 0, 0], [88, 12, 1, -1.3], [50, 3, 2, -2.6], [92, 48, 3, -3.9], [6, 50, 4, -5.2]].map(([x, y, c, retard]) =>
  `<div class="sd-feu" style="--x:${x}%;--y:${y}%;--c:${FETE[c]};--retard:${retard}s">${Array.from({ length: 14 }, (_, i) => `<i style="--a:${(i * 360 / 14).toFixed(1)}deg"></i>`).join("")}</div>`).join("")}</div>
<div class="sd-confettis">${Array.from({ length: 24 }, (_, i) => {
  const x = (i * 41.3) % 100, duree = 8 + (i * 7) % 8, retard = -((i * 2.3) % 15);
  return `<i style="--x:${x.toFixed(1)}%;--c:${FETE[i % 5]};--duree:${duree}s;--retard:${retard.toFixed(1)}s;--vent:${((i % 5) - 2) * 16}px;--tours:${2 + i % 3}"></i>`;
}).join("")}</div>`;


// ---------- Lumière 1895 ----------
// le Cinématographe : caisse d'acajou, objectif de laiton, manivelle sur le côté, magasin de pellicule dessus, trépied de bois ;
// le faisceau sort de l'objectif vers la page et papillote comme une projection de 1895
const CINEMATOGRAPHE = `
<svg viewBox="0 0 120 460" aria-hidden="true">
  <defs>
    <linearGradient id="sd-acajou" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a5643a"/><stop offset=".5" stop-color="#7a4224"/><stop offset="1" stop-color="#55301a"/></linearGradient>
    <linearGradient id="sd-laiton" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4dc9a"/><stop offset=".5" stop-color="#c79a45"/><stop offset="1" stop-color="#7d5a1f"/></linearGradient>
    <linearGradient id="sd-faisceau" x1="0" x2="1"><stop offset="0" stop-color="#fff1cf" stop-opacity=".55"/><stop offset="1" stop-color="#fff1cf" stop-opacity="0"/></linearGradient>
    <linearGradient id="sd-bois-pied" x1="0" x2="1"><stop offset="0" stop-color="#5b371d"/><stop offset=".5" stop-color="#8d5a32"/><stop offset="1" stop-color="#4a2c16"/></linearGradient>
  </defs>
  <path class="sd-faisceau" d="M110 132L520 40V250L110 146Z" fill="url(#sd-faisceau)"/>
  <g stroke="url(#sd-bois-pied)" stroke-width="7" stroke-linecap="round">
    <path d="M56 176L18 452"/><path d="M58 176L98 452"/><path d="M57 176L62 446" stroke-width="6" opacity=".75"/>
  </g>
  <path d="M30 330L86 330" stroke="#3b2412" stroke-width="2.5" opacity=".6"/>
  <rect x="32" y="168" width="52" height="9" rx="2" fill="#3b2412"/>
  <rect x="40" y="88" width="38" height="22" rx="2" fill="url(#sd-acajou)" stroke="#3b2412" stroke-width="1.2"/>
  <rect x="44" y="92" width="30" height="3" fill="#c79a45" opacity=".7"/>
  <rect x="20" y="108" width="76" height="60" rx="3" fill="url(#sd-acajou)" stroke="#3b2412" stroke-width="1.5"/>
  <path d="M24 114H92M24 162H92" stroke="#c4875a" stroke-width=".8" opacity=".5"/>
  <g fill="url(#sd-laiton)"><rect x="18" y="106" width="8" height="8" rx="1"/><rect x="90" y="106" width="8" height="8" rx="1"/><rect x="18" y="162" width="8" height="8" rx="1"/><rect x="90" y="162" width="8" height="8" rx="1"/></g>
  <rect x="96" y="126" width="9" height="26" rx="1.5" fill="url(#sd-laiton)" stroke="#5f4416" stroke-width=".8"/>
  <rect x="104" y="130" width="7" height="18" rx="1.5" fill="url(#sd-laiton)" stroke="#5f4416" stroke-width=".8"/>
  <ellipse cx="111" cy="139" rx="2" ry="8" fill="#2a2216"/>
  <ellipse class="sd-lentille" cx="111" cy="139" rx="1.2" ry="5" fill="#fff4d2"/>
  <rect x="36" y="150" width="38" height="10" rx="1.5" fill="url(#sd-laiton)"/>
  <text x="55" y="157.6" text-anchor="middle" font-family="Georgia,serif" font-size="6.4" font-weight="700" letter-spacing=".6" fill="#4a2f10">LUMIÈRE</text>
  <circle cx="44" cy="132" r="6" fill="url(#sd-laiton)" stroke="#5f4416" stroke-width=".8"/>
  <g class="sd-manivelle">
    <path d="M44 132L44 114" stroke="#2c2418" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M44 114L36 114" stroke="#2c2418" stroke-width="3" stroke-linecap="round"/>
    <rect x="29" y="111.5" width="8" height="5" rx="2.5" fill="#6b3d1f" stroke="#2c2418" stroke-width=".8"/>
  </g>
  <circle cx="44" cy="132" r="2" fill="#2c2418"/>
</svg>`;

// une image de la pellicule : l'arrivée d'un train en gare, la locomotive de face, de plus en plus près d'une image à l'autre
const imageTrain = (k) => {
  const s = .32 + k * .1, y = 8 + k * 1.3;
  return `<g transform="translate(18 ${y}) scale(${s.toFixed(2)})">
      <path d="M-15 14H15L22 26H-22Z" fill="#6e5636"/>
      <rect x="-9" y="-12" width="18" height="24" rx="3" fill="#2f2417"/>
      <circle r="8" cy="-2" fill="#3e3020"/><circle r="3" cy="-2" fill="#f6e3b0"/>
      <rect x="-4" y="-22" width="8" height="10" fill="#2f2417"/><rect x="-6" y="-24" width="12" height="3" fill="#2f2417"/>
      <path d="M-12 12L0 20L12 12Z" fill="#2f2417"/>
      <path d="M0 -26C-6 -32 2 -36 -4 -42C4 -40 10 -34 4 -28Z" fill="#efe1c1" opacity=".75"/>
    </g>`;
};
const IMAGES = 8, PAS = 34;
const BOBINE = `
<svg viewBox="0 0 120 460" aria-hidden="true">
  <defs>
    ${Array.from({ length: IMAGES }, (_, k) => `<symbol id="sd-image-${k}" viewBox="0 0 36 30"><rect width="36" height="30" fill="#cdb387"/>
      <rect width="36" height="30" fill="url(#sd-vignette-image)"/><path d="M14 30L17.4 6M22 30L18.6 6" stroke="#5a4428" stroke-width=".9"/>
      <path d="M0 12H36" stroke="#a88d61" stroke-width=".6"/>${imageTrain(k)}</symbol>`).join("")}
    <radialGradient id="sd-vignette-image"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#3a2a14" stop-opacity=".6"/></radialGradient>
    <clipPath id="sd-clip-bande"><rect x="32" y="96" width="56" height="364"/></clipPath>
    <pattern id="sd-perfos" width="56" height="10" patternUnits="userSpaceOnUse" x="32" y="0"><rect width="56" height="10" fill="#120d08"/><rect x="2.5" y="3" width="4" height="5" rx="1" fill="#e9d9b4" opacity=".85"/><rect x="49.5" y="3" width="4" height="5" rx="1" fill="#e9d9b4" opacity=".85"/></pattern>
  </defs>
  <g clip-path="url(#sd-clip-bande)">
    <g class="sd-deroule">
      <rect x="32" y="${96 - IMAGES * PAS}" width="56" height="${364 + IMAGES * PAS * 2}" fill="url(#sd-perfos)"/>
      ${Array.from({ length: Math.ceil(364 / PAS) + IMAGES + 1 }, (_, i) => `<use href="#sd-image-${i % IMAGES}" x="42" y="${96 - IMAGES * PAS + i * PAS + 2}" width="36" height="30"/>`).join("")}
    </g>
  </g>
  <g class="sd-bobine">
    <circle cx="60" cy="56" r="50" fill="#2c241b" stroke="#c79a45" stroke-width="3"/>
    <circle cx="60" cy="56" r="40" fill="#1a140d"/>
    <circle cx="60" cy="56" r="31" fill="none" stroke="#3a2f22" stroke-width="10" stroke-dasharray="2 3"/>
    ${[0, 60, 120, 180, 240, 300].map(a => `<ellipse cx="60" cy="30" rx="7" ry="11" transform="rotate(${a} 60 56)" fill="#15100a" stroke="#c79a45" stroke-width="1.2"/>`).join("")}
    <circle cx="60" cy="56" r="8" fill="url(#sd-laiton-bobine)" stroke="#5f4416"/>
    <path d="M57 56H63M60 53V59" stroke="#5f4416" stroke-width="1.5"/>
    <defs><linearGradient id="sd-laiton-bobine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4dc9a"/><stop offset="1" stop-color="#7d5a1f"/></linearGradient></defs>
  </g>
</svg>`;

// le fond : grain, rayures et papillotement d'un vieux film, sur toute la page (derrière le contenu)
const VIEUX_FILM = `<div class="sd-vieux-film"><i class="sd-grain"></i>${[[18, 0], [63, -1.7], [82, -3.1]].map(([x, retard]) =>
  `<i class="sd-rayure" style="--x:${x}%;--retard:${retard}s"></i>`).join("")}<i class="sd-papillote"></i></div>`;

const SCENES = {
  thriller: [THRILLER_COUTEAU, THRILLER_COULURES],
  sf: [lameEnergie("sd-cyan", "#3fe0ff"), lameEnergie("sd-rouge", "#ff5468")],
  western: [WESTERN_FUMEE, WESTERN_TOURNE],
  fantasy: [EPEE_VIKING, EPEE_VIKING.replace(/sd-(acier|or|reflet-epee|clip-epee)/g, "sd-$1-2")],
  noel: [SUCRE_ORGE, BOULE_NOEL, NEIGE],
  nouvelan: [COTILLON, COUPE, FEUX],
  lumiere: [CINEMATOGRAPHE, BOBINE, VIEUX_FILM],
  rois: [COURONNE, GALETTE, PAILLETTES],
  marmotte: [REVEIL, MARMOTTE, NEIGE_CLAIRE],
  chandeleur: [POELE, PILE_CREPES],
  valentin: [COEUR_FLECHE, ROSE, COEURS],
  etoiles: [SABRE, DEUX_SOLEILS, ESPACE],
  futur: [HORLOGE, DATES(), TRAINEES],
  halloween: [CITROUILLE, ARAIGNEE, NUIT_HALLOWEEN],
};

export function installerScene() {
  if (document.querySelector(".scene-decor")) return;
  const scene = document.createElement("div");
  scene.className = "scene-decor";
  scene.setAttribute("aria-hidden", "true");
  scene.innerHTML = Object.entries(SCENES).map(([genre, [gauche, droite, fond = ""]]) =>
    `<div class="scene" data-scene="${genre}">${fond}<div class="cote gauche">${gauche}</div><div class="cote droite">${droite}</div></div>`).join("");
  document.body.prepend(scene);
}
