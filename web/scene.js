// Petites animations du décor : un objet de chaque côté de la page, propre au décor choisi.
// Thriller : couteau qui goutte et sang qui coule du haut ; Science-fiction : deux lames d'énergie ;
// Western : deux revolvers (l'un fume, l'autre tourne) ; Fantasy : deux épées vikings ornées.
// Pur ornement : derrière le contenu, jamais cliquable, ignoré des lecteurs d'écran.
// Les quatre scènes sont dans la page ; decors.css n'affiche que celle du décor en cours (body[data-genre]).
// Animations coupées pour les personnes qui ont demandé moins d'animations (prefers-reduced-motion).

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

const SCENES = {
  thriller: [THRILLER_COUTEAU, THRILLER_COULURES],
  sf: [lameEnergie("sd-cyan", "#3fe0ff"), lameEnergie("sd-rouge", "#ff5468")],
  western: [WESTERN_FUMEE, WESTERN_TOURNE],
  fantasy: [EPEE_VIKING, EPEE_VIKING.replace(/sd-(acier|or|reflet-epee|clip-epee)/g, "sd-$1-2")],
};

export function installerScene() {
  if (document.querySelector(".scene-decor")) return;
  const scene = document.createElement("div");
  scene.className = "scene-decor";
  scene.setAttribute("aria-hidden", "true");
  scene.innerHTML = Object.entries(SCENES).map(([genre, [gauche, droite]]) =>
    `<div class="scene" data-scene="${genre}"><div class="cote gauche">${gauche}</div><div class="cote droite">${droite}</div></div>`).join("");
  document.body.prepend(scene);
}
