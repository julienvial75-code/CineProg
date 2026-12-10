// Écran d'ouverture des décors d'un jour (demande de Julien, 10 décembre 2026) : comme pour les autres décors, un objet
// du décor coupe le logo le long du pointillé (ouverture.js joue l'ensemble, ce module ne fait que la coupe et ses effets) :
// Galette des rois : le couteau à galette tranche, des miettes dorées volent, la fève saute et la couronne tombe sur le logo ;
// Jour de la marmotte : la marmotte jaillit de la neige sous le logo, le coupe en passant, regarde, puis rentre ;
//   le radio-réveil passe de 5:59 à 6:00 ;
// Chandeleur : la poêle lance la crêpe qui tournoie, coupe le logo en montant et retombe dans la poêle ;
// Saint-Valentin : une flèche file le long du pointillé, les cœurs jaillissent ;
// May the 4th : passage en vitesse lumière, puis une lame verte s'allume et s'allonge le long du pointillé ;
// Retour vers le futur : l'éclair frappe le pointillé, l'écran blanchit, deux traînées de feu restent ; « OCT 21 2015 » ;
// Halloween : la faux descend et tranche, des chauves-souris s'échappent de l'entaille.
// Tout est dessiné ici, sans rien reprendre des films (ni logo, ni personnage, ni typographie, ni musique).
//
// Repère : celui de l'axe de coupe (vertical, centré sur le logo) ; l'entaille va de -L (en haut) à +L (en bas).

const COUTEAU_GALETTE = `<g class="ov-couteau-galette">
    <path d="M0 0C-1.2 -10 -3.4 -26 -4 -44L3.6 -44C3.4 -30 2.2 -12 0 0Z" fill="url(#ov-lame-galette)" stroke="#5c636d" stroke-width=".4"/>
    <path d="M1.6 -6C2.4 -18 2.8 -30 2.8 -42" stroke="#fff" stroke-width=".7" opacity=".7"/>
    <rect x="-5" y="-48" width="10" height="4.5" rx="1" fill="#e2ac35" stroke="#9a6814" stroke-width=".4"/>
    <rect x="-3.6" y="-72" width="7.2" height="24" rx="2.4" fill="#3a2414"/>
    <circle cy="-66" r="1" fill="#e2ac35"/><circle cy="-56" r="1" fill="#e2ac35"/>
    <defs><linearGradient id="ov-lame-galette" x1="0" x2="1"><stop offset="0" stop-color="#8e959e"/><stop offset=".5" stop-color="#f1f3f6"/><stop offset="1" stop-color="#a3aab3"/></linearGradient></defs>
  </g>`;

const COURONNE_OV = `<g class="ov-couronne">
    <path d="M-15 8V-6L-8 2L-3 -10L0 -2L3 -10L8 2L15 -6V8Z" fill="#e8b33f" stroke="#9a6814" stroke-width=".6" stroke-linejoin="round"/>
    <rect x="-15" y="6" width="30" height="7" rx=".8" fill="#e8b33f" stroke="#9a6814" stroke-width=".6"/>
    <circle cx="-8" cy="9.5" r="1.5" fill="#c0283a"/><circle cx="0" cy="9.5" r="1.7" fill="#2a4fb8"/><circle cx="8" cy="9.5" r="1.5" fill="#1f8a54"/>
    <circle cx="-15" cy="-6" r="1.2" fill="#fff3c4"/><circle cx="-3" cy="-10" r="1.2" fill="#fff3c4"/><circle cx="3" cy="-10" r="1.2" fill="#fff3c4"/><circle cx="15" cy="-6" r="1.2" fill="#fff3c4"/>
  </g>`;

// la marmotte, tête en haut : le sommet de la tête à l'origine, le corps vers le bas
const MARMOTTE_OV = `<g class="ov-marmotte">
    <ellipse cx="0" cy="26" rx="11" ry="16" fill="#8a5a33"/>
    <ellipse cx="0" cy="29" rx="6.5" ry="11" fill="#c79a6b"/>
    <g class="ov-tete-marmotte">
      <circle cx="-6.5" cy="2" r="2.8" fill="#6e4424"/><circle cx="6.5" cy="2" r="2.8" fill="#6e4424"/>
      <ellipse cx="0" cy="8" rx="8.6" ry="8" fill="#8a5a33"/>
      <ellipse cx="0" cy="12" rx="4.6" ry="3.6" fill="#d8b38a"/>
      <circle cx="-3.4" cy="6.5" r="1.4" fill="#1a120b"/><circle cx="3.4" cy="6.5" r="1.4" fill="#1a120b"/>
      <circle cx="-3" cy="6.1" r=".45" fill="#fff"/><circle cx="3.8" cy="6.1" r=".45" fill="#fff"/>
      <ellipse cx="0" cy="10" rx="1.6" ry="1.1" fill="#3a2414"/>
      <rect x="-1" y="13" width="2" height="2" rx=".3" fill="#fffaf0"/>
    </g>
    <ellipse cx="-4.5" cy="19" rx="2" ry="2.6" fill="#6e4424"/><ellipse cx="4.5" cy="19" rx="2" ry="2.6" fill="#6e4424"/>
  </g>`;

const CREPE_OV = `<g class="ov-crepe"><g class="ov-crepe-tourne">
    <ellipse rx="15" ry="4.2" fill="#e9b25a" stroke="#c07a26" stroke-width=".6"/>
    <ellipse cx="-4" cy="-.6" rx="2" ry=".7" fill="#b0661c" opacity=".55"/><ellipse cx="5" cy=".8" rx="2.4" ry=".8" fill="#b0661c" opacity=".55"/>
  </g></g>`;
const POELE_OV = `<g class="ov-poele">
    <path d="M17 1L34 12" stroke="#2a1a10" stroke-width="3.4" stroke-linecap="round"/>
    <ellipse rx="19" ry="5.6" fill="#1d1d22"/><ellipse cy="-.6" rx="16" ry="4" fill="#3a3a42"/>
  </g>`;

// la flèche, pointe en bas à l'origine, empennage en haut
const FLECHE_OV = `<g class="ov-fleche">
    <path d="M0 -4V-58" stroke="#e8c58a" stroke-width="1.3"/>
    <path d="M0 0L-2.6 -6H2.6Z" fill="#f5c26b" stroke="#a8741a" stroke-width=".3"/>
    <path d="M0 -50L-3.4 -54V-60L0 -56Z M0 -50L3.4 -54V-60L0 -56Z" fill="#ff4f81"/>
    <path d="M0 -44L-3.4 -48V-54L0 -50Z M0 -44L3.4 -48V-54L0 -50Z" fill="#ffd1dc"/>
  </g>`;
const COEUR_D = "M0 2.6C-1.6 1.2-3 0-3-1.4A1.5 1.5 0 0 1 0-2 1.5 1.5 0 0 1 3-1.4C3 0 1.6 1.2 0 2.6Z";

// la poignée de la lame d'énergie, au-dessus du logo : l'émetteur en bas, à l'origine
const POIGNEE_OV = `<g class="ov-poignee">
    <rect x="-3.4" y="-6" width="6.8" height="6" rx=".6" fill="url(#ov-metal-sabre)"/>
    <rect x="-2.6" y="-30" width="5.2" height="24" rx=".6" fill="url(#ov-metal-sabre)"/>
    ${[0, 1, 2, 3].map(i => `<rect x="-2.9" y="${-24 + i * 4}" width="5.8" height="1.6" rx=".4" fill="#15181d"/>`).join("")}
    <rect x=".6" y="-9" width="1.6" height="3" rx=".4" fill="#c3202a"/>
    <defs><linearGradient id="ov-metal-sabre" x1="0" x2="1"><stop offset="0" stop-color="#3a3f48"/><stop offset=".35" stop-color="#d6dbe2"/><stop offset="1" stop-color="#2c3038"/></linearGradient></defs>
  </g>`;

// la faux : la pointe de la lame à l'origine, la lame qui remonte en courbe vers le manche
const FAUX_OV = `<g class="ov-faux">
    <path d="M-20 -32L10 -120" stroke="#5a3a20" stroke-width="3" stroke-linecap="round"/>
    <path d="M-4 -78L4 -74" stroke="#5a3a20" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M0 0C-3 -12 -10 -24 -22 -34C-24 -30 -22 -28 -18 -26C-10 -20 -4 -10 0 0Z" fill="url(#ov-acier-faux)" stroke="#2b2f36" stroke-width=".4"/>
    <path d="M-1.4 -5C-4 -13 -9 -21 -17 -28" stroke="#f2f4f6" stroke-width=".7" fill="none" opacity=".8"/>
    <defs><linearGradient id="ov-acier-faux" x1="0" x2="1"><stop offset="0" stop-color="#6c727a"/><stop offset=".5" stop-color="#e3e7ec"/><stop offset="1" stop-color="#7a818a"/></linearGradient></defs>
  </g>`;
const CHAUVE_SOURIS_D = "M0 -1C-.6 -2-1.2-1.6-1.2-1C-2.4-2-4-2.6-6.6-1.6C-5-1-4.4.4-4.8 1.6C-3.8.6-2.6.6-2 1.6C-1.6.6-.6.2 0 1C.6.2 1.6.6 2 1.6C2.6.6 3.8.6 4.8 1.6C4.4.4 5-1 6.6-1.6C4-2.6 2.4-2 1.2-1C1.2-1.6.6-2 0-1Z";

export function plansFetes({ $, anime, effet, el, hasard, etincelles, ecran, L }) {
  const entaille = () => $(".ov-entaille"), halo = () => $(".ov-halo");
  // l'entaille suit l'objet : de haut en bas (sens 1) ou de bas en haut (sens -1), entre les fractions debut et fin de l'animation
  const tracer = (debut, fin, { duree, delai, sens = 1, tenue = 650 }) => {
    const depart = sens > 0 ? 60 : -60;
    const trace = [{ strokeDashoffset: depart, offset: 0 }, { strokeDashoffset: depart, offset: debut }, { strokeDashoffset: 0, offset: fin }, { strokeDashoffset: 0, offset: 1 }];
    anime(entaille(), trace, { duration: duree, delay: delai });
    anime(halo(), trace, { duration: duree, delay: delai });
    const coupe = delai + duree * fin;
    [entaille(), halo()].forEach(e => anime(e, [{ opacity: 1 }, { opacity: 1, offset: .35 }, { opacity: 0 }], { duration: tenue, delay: coupe + 60, composite: "replace" }));
    return coupe;
  };
  // une lame qui descend, pointe en avant, comme dans trancher() (ouverture.js)
  const descendre = (arme, depart = 420, duree = 1350, haut = -175, bas = 265) => {
    anime(arme, [{ transform: `translateY(${haut}px)` }, { transform: `translateY(${bas}px)` }], { duration: duree, delay: depart, easing: "linear" });
    const part = (y) => (y - haut) / (bas - haut);
    return { coupe: tracer(part(-L), part(L), { duree, delai: depart, tenue: 400 }), enHaut: depart + duree * part(-L) };
  };
  // un petit carton sous le nom (comme l'âge du cinéma de Lumière 1895)
  const carton = (classe, html, quand) => {
    const p = document.createElement("p");
    p.className = `ov-carton ${classe}`;
    p.innerHTML = html;
    $(".ov-centre").appendChild(p);
    anime(p, [{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "translateY(0)" }], { duration: 450, delay: quand, easing: "cubic-bezier(.2,.8,.3,1)" });
    return p;
  };
  const dansSvg = (html) => { const g = document.createElementNS("http://www.w3.org/2000/svg", "g"); g.innerHTML = html; $(".ov-svg").appendChild(g); return g.firstElementChild; };

  return {
    // ---------- Galette des rois ----------
    rois() {
      const arme = $(".ov-arme");
      arme.innerHTML = `<g transform="scale(1.05)">${COUTEAU_GALETTE}</g>`;
      const { coupe, enHaut } = descendre(arme);
      etincelles(coupe, enHaut, { couleurs: ["#f6c76a", "#e2ac35", "#fff3c4", "#c98a35"], n: 16, forme: "etoile" });
      // la fève saute de l'entaille et retombe
      const effets = $(".ov-effets");
      const feve = el("g");
      feve.innerHTML = `<ellipse rx="3.2" ry="2.3" fill="#fbf7ee" stroke="#9ab0d6" stroke-width=".5"/><path d="M0 -1.4l.5.9 1 .15-.7.7.2 1-.9-.5-.9.5.2-1-.7-.7 1-.15z" fill="#e2ac35"/>`;
      effets.appendChild(feve);
      effet(feve, [{ transform: "translate(0px, 6px) rotate(0deg)", opacity: 1 }, { transform: "translate(14px, -26px) rotate(-260deg)", opacity: 1, offset: .45 },
        { transform: "translate(22px, 18px) rotate(-540deg)", opacity: 1, offset: .9 }, { transform: "translate(22px, 18px) rotate(-540deg)", opacity: 0 }],
        { duration: 1100, delay: coupe + 80, easing: "cubic-bezier(.3,.6,.5,1)" });
      // la couronne en papier tombe sur le haut du logo et rebondit
      const couronne = dansSvg(`<g transform="translate(32 -1)">${COURONNE_OV}</g>`).firstElementChild;
      anime(couronne, [{ transform: "translateY(-90px) rotate(-14deg)", opacity: 0 }, { transform: "translateY(-60px) rotate(-10deg)", opacity: 1, offset: .2 },
        { transform: "translateY(0) rotate(6deg)", offset: .7, easing: "ease-out" }, { transform: "translateY(-4px) rotate(-3deg)", offset: .85 }, { transform: "translateY(0) rotate(-6deg)", opacity: 1 }],
        { duration: 700, delay: coupe + 380, easing: "ease-in" });
      return coupe;
    },

    // ---------- Jour de la marmotte ----------
    marmotte() {
      const arme = $(".ov-arme"), effets = $(".ov-effets");
      arme.innerHTML = MARMOTTE_OV;
      // la congère d'où elle sort, sous le logo
      const neige = el("g");
      const SOL = 78;                                                 // sous le nom, pour ne pas le cacher
      neige.innerHTML = `<path d="M-30 ${SOL + 8}C-18 ${SOL - 4} -6 ${SOL - 6} 0 ${SOL - 6}C8 ${SOL - 6} 18 ${SOL - 4} 30 ${SOL + 8}Z" fill="#fff"/><ellipse cx="0" cy="${SOL}" rx="9" ry="2.6" fill="#2b2118"/>`;
      $(".ov-derriere").appendChild(neige);
      effet(neige, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 120 });
      effet(neige, [{ opacity: 1 }, { opacity: 0 }], { duration: 300, delay: 1100, composite: "replace" });
      // elle jaillit de son trou (sous le nom, qui n'apparaît qu'après la coupe), traverse le logo, s'arrête au-dessus,
      // regarde à gauche et à droite, puis plonge derrière le logo
      const depart = 420, monte = 600, bas = SOL + 2, haut = -50;
      const T = 2100 - depart, f = (ms) => ms / T;
      anime(arme, [
        { transform: `translateY(${bas}px)`, opacity: 0, offset: 0 },
        { transform: `translateY(${bas - 6}px)`, opacity: 1, offset: f(80), easing: "cubic-bezier(.333,.667,.667,1)" },   // la courbe de yHaut
        { transform: `translateY(${haut}px)`, opacity: 1, offset: f(monte) },
        { transform: `translateY(${haut + 3}px)`, opacity: 1, offset: f(monte + 120) },
        { transform: `translateY(${haut + 3}px)`, opacity: 1, offset: f(1300) },
        { transform: `translateY(${haut - 4}px)`, opacity: 1, offset: f(1400) },
        { transform: `translateY(${haut + 34}px)`, opacity: 0, offset: 1 }], { duration: T, delay: depart, easing: "linear" });
      anime(arme.querySelector(".ov-tete-marmotte"), [{ transform: "rotate(0)" }, { transform: "rotate(-16deg)", offset: .3 }, { transform: "rotate(-16deg)", offset: .45 },
        { transform: "rotate(16deg)", offset: .7 }, { transform: "rotate(16deg)", offset: .85 }, { transform: "rotate(0)" }], { duration: 700, delay: depart + monte + 120 });
      // l'entaille suit le sommet de la tête, de bas en haut : la montée suit y = bas - 6 + (haut - bas + 6)·(1 - (1 - u)²),
      // la courbe d'une balle qu'on lance (c'est l'accélération cubic-bezier(.333,.667,.667,1) ci-dessus)
      const uDe = (y) => 1 - Math.sqrt(1 - (y - bas + 6) / (haut - bas + 6));
      const debut = depart + 80, duree = monte - 80;
      const coupe = tracer(uDe(L), uDe(-L), { duree, delai: debut, sens: -1, tenue: 700 });
      // des paquets de neige éclatent au départ
      for (let i = 0; i < 10; i++) {
        const flocon = el("circle", { r: hasard(.8, 1.8), fill: "#fff" });
        effets.appendChild(flocon);
        const dx = (i % 2 ? 1 : -1) * hasard(6, 22);
        effet(flocon, [{ transform: `translate(0px, ${SOL - 4}px)`, opacity: 1 }, { transform: `translate(${dx}px, ${SOL - hasard(12, 26)}px)`, opacity: 1, offset: .4 },
          { transform: `translate(${dx * 1.3}px, ${SOL + 14}px)`, opacity: 0 }], { duration: hasard(700, 1000), delay: depart + hasard(40, 140), easing: "cubic-bezier(.2,.7,.5,1)" });
      }
      // le radio-réveil sous le nom : 5:59… 6:00
      const reveil = carton("ov-reveil", `<span class="avant">5:59</span><span class="apres">6:00</span>`, coupe + 350);
      // « forwards » et non « both » : avant son tour, « 6:00 » reste caché (sinon il se superpose à « 5:59 »)
      effet(reveil.querySelector(".avant"), [{ opacity: 0 }, { opacity: 0 }], { duration: 1, delay: coupe + 950 });
      effet(reveil.querySelector(".apres"), [{ opacity: 1 }, { opacity: .3 }, { opacity: 1 }, { opacity: .3 }, { opacity: 1 }], { duration: 900, delay: coupe + 950, easing: "steps(5, end)" });
      return coupe;
    },

    // ---------- Chandeleur ----------
    chandeleur() {
      const arme = $(".ov-arme");
      const POELE_Y = 84;                                             // sous le nom, pour ne pas le cacher
      const poele = el("g", { transform: `translate(0 ${POELE_Y})` });
      poele.innerHTML = POELE_OV;
      $(".ov-derriere").appendChild(poele);
      effet(poele, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 100 });
      effet(poele, [{ opacity: 1 }, { opacity: 0 }], { duration: 300, delay: 2050, composite: "replace" });
      arme.innerHTML = CREPE_OV;
      // la poêle donne le coup, la crêpe monte en tournoyant jusqu'au-dessus du logo puis retombe dans la poêle
      const depart = 480, monte = 640, haut = -56, bas = POELE_Y - 3;
      const yA = (u) => bas + (haut - bas) * (1 - (1 - u) ** 2);
      const uDe = (y) => 1 - Math.sqrt(1 - (y - bas) / (haut - bas));
      anime(arme, [{ transform: `translateY(${bas}px)`, opacity: 0, offset: 0 }, { transform: `translateY(${bas}px)`, opacity: 1, offset: .02 },
        ...[.2, .4, .6, .8, 1].map(u => ({ transform: `translateY(${yA(u).toFixed(2)}px)`, opacity: 1, offset: u * monte / (monte * 2.1) }))].concat(
        [{ transform: `translateY(${haut + 8}px)`, opacity: 1, offset: (monte + 120) / (monte * 2.1), easing: "cubic-bezier(.6,0,.9,.4)" }, { transform: `translateY(${bas}px)`, opacity: 1, offset: 1 }]),
        { duration: monte * 2.1, delay: depart, easing: "linear" });
      anime(arme.querySelector(".ov-crepe-tourne"), [{ transform: "scaleY(1)" }, { transform: "scaleY(-1)" }], { duration: 160, iterations: 6, delay: depart, direction: "alternate", easing: "ease-in-out" });
      anime(poele, [{ transform: `translate(0px, ${POELE_Y}px) rotate(0)` }, { transform: `translate(0px, ${POELE_Y - 3}px) rotate(-8deg)`, offset: .4 }, { transform: `translate(0px, ${POELE_Y}px) rotate(0)` }],
        { duration: 260, delay: depart - 60, fill: "none" });
      anime(poele, [{ transform: `translate(0px, ${POELE_Y}px)` }, { transform: `translate(0px, ${POELE_Y + 2}px)`, offset: .4 }, { transform: `translate(0px, ${POELE_Y}px)` }],
        { duration: 200, delay: depart + monte * 2.1, fill: "none" });
      // l'entaille suit le bord de la crêpe, de bas en haut
      const f = (y) => uDe(y) * monte / (monte * 2.1);
      const coupe = tracer(f(L + 4), f(-L + 4), { duree: monte * 2.1, delai: depart, sens: -1, tenue: 700 });
      etincelles(depart + monte * 2.1 * f(L), coupe, { couleurs: ["#fff", "#f7d58c", "#ffffffaa"], n: 14, forme: "etoile" });
      return coupe;
    },

    // ---------- Saint-Valentin ----------
    valentin() {
      const arme = $(".ov-arme"), effets = $(".ov-effets");
      arme.innerHTML = `<g transform="scale(1.1)">${FLECHE_OV}</g>`;
      const depart = 700, vol = 300, haut = -200, bas = 300;
      anime(arme, [{ transform: `translateY(${haut}px)`, opacity: 1 }, { transform: `translateY(${bas}px)`, opacity: 1 }], { duration: vol, delay: depart, easing: "linear" });
      const part = (y) => (y - haut) / (bas - haut);
      const coupe = tracer(part(-L), part(L), { duree: vol, delai: depart, tenue: 700 });
      // un cœur qui bat derrière le logo, puis une gerbe de cœurs
      const grand = el("path", { d: COEUR_D, fill: "#ff4f81" });
      $(".ov-derriere").appendChild(grand);
      effet(grand, [{ transform: "scale(0)", opacity: 0 }, { transform: "scale(13)", opacity: .35, offset: .3 }, { transform: "scale(11)", opacity: .3, offset: .5 },
        { transform: "scale(12.5)", opacity: .32, offset: .7 }, { transform: "scale(16)", opacity: 0 }], { duration: 1300, delay: coupe + 40, easing: "ease-out" });
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2, r = hasard(22, 40), c = ["#ff4f81", "#ffd1dc", "#f5c26b", "#ff8fb0"][i % 4];
        const coeur = el("path", { d: COEUR_D, fill: c });
        effets.appendChild(coeur);
        const x = Math.cos(a) * r, y = Math.sin(a) * r * .8, s = hasard(.7, 1.3);
        effet(coeur, [{ transform: `translate(0px, ${hasard(-L, L)}px) scale(.2)`, opacity: 1 }, { transform: `translate(${x}px, ${y}px) scale(${s})`, opacity: 1, offset: .55 },
          { transform: `translate(${x * 1.1}px, ${y + 18}px) scale(${s * .8})`, opacity: 0 }], { duration: hasard(1000, 1400), delay: coupe + hasard(0, 120), easing: "cubic-bezier(.1,.8,.3,1)" });
      }
      return coupe;
    },

    // ---------- May the 4th ----------
    etoiles() {
      const arme = $(".ov-arme");
      // passage en vitesse lumière : les étoiles s'étirent depuis le centre de l'écran
      const hyper = document.createElement("div");
      hyper.className = "ov-hyper";
      hyper.innerHTML = Array.from({ length: 48 }, (_, i) => `<i style="--a:${(i * 7.5 + (i % 3) * 2).toFixed(1)}deg;--d:${(18 + (i * 37) % 30)}vmax;--retard:${((i % 6) * 30)}ms"></i>`).join("");
      ecran.prepend(hyper);
      // la poignée apparaît au-dessus du logo, émetteur à y = -34 ; la lame en sort et s'allonge jusqu'à y = 34
      const EMET = -34, LONG = 68, allume = 820, duree = 240;
      arme.innerHTML = `<g transform="translate(0 ${EMET})">
          <g class="ov-lame-verte">
            <rect x="-4.2" y="0" width="8.4" height="${LONG}" rx="4.2" fill="#4cff7a" opacity=".35"/>
            <rect x="-2.6" y="0" width="5.2" height="${LONG}" rx="2.6" fill="#4cff7a" opacity=".85"/>
            <rect x="-1.1" y="0" width="2.2" height="${LONG - 1}" rx="1.1" fill="#f2fff5"/>
          </g>${POIGNEE_OV}</g>`;
      const poignee = arme.querySelector(".ov-poignee"), lame = arme.querySelector(".ov-lame-verte");
      anime(poignee, [{ transform: "translateY(-50px)", opacity: 0 }, { transform: "translateY(0)", opacity: 1 }], { duration: 380, delay: 380, easing: "cubic-bezier(.2,.8,.3,1)" });
      anime(lame, [{ transform: "scaleY(0)" }, { transform: "scaleY(1)", easing: "linear", offset: duree / 1500 }, { transform: "scaleY(1)", offset: (2050 - allume) / 1500 },
        { transform: "scaleY(0)", offset: (2250 - allume) / 1500 }, { transform: "scaleY(0)" }], { duration: 1500, delay: allume });
      anime(lame, [{ opacity: 1 }, { opacity: .85 }], { duration: 70, iterations: 30, delay: allume, direction: "alternate", composite: "add" });
      anime(poignee, [{ opacity: 1 }, { opacity: 0 }], { duration: 300, delay: 2250, composite: "replace" });
      const part = (y) => (y - EMET) / LONG;
      const coupe = tracer(part(-L), part(L), { duree, delai: allume, tenue: 1000 });
      etincelles(coupe, allume + duree * part(-L), { couleurs: ["#eaffef", "#4cff7a", "#b9ffc9"], n: 16, forme: "trait" });
      return coupe;
    },

    // ---------- Retour vers le futur ----------
    futur() {
      const effets = $(".ov-effets");
      // l'éclair tombe du haut de l'écran le long du pointillé, en zigzag
      const frappe = 1000, HAUT = -170;
      const pts = [[0, HAUT], [-6, -120], [5, -96], [-4, -58], [4, -34], [-3, -L], [3, 0], [-2, L], [0, 34]];
      const d = "M" + pts.map(([x, y]) => `${x} ${y}`).join("L");
      const eclair = el("path", { class: "ov-eclair-futur", d, pathLength: 100 });
      const lueur = el("path", { class: "ov-eclair-futur ov-eclair-lueur", d, pathLength: 100 });
      effets.append(lueur, eclair);
      const descente = 140;
      [eclair, lueur].forEach(e => {
        effet(e, [{ strokeDashoffset: 100, opacity: 1 }, { strokeDashoffset: 0, opacity: 1 }], { duration: descente, delay: frappe, easing: "cubic-bezier(.5,0,1,.5)" });
        effet(e, [{ opacity: 1 }, { opacity: .2 }, { opacity: 1 }, { opacity: 0 }], { duration: 380, delay: frappe + descente, easing: "steps(4, end)", composite: "replace" });
      });
      // l'entaille suit la pointe de l'éclair ; en proportion de la longueur, le haut de l'entaille est vers 74 %
      const coupe = tracer(.74, .93, { duree: descente, delai: frappe, tenue: 900 });
      // l'éclat blanc sur tout l'écran
      const flash = document.createElement("div");
      flash.className = "ov-flash";
      ecran.appendChild(flash);
      anime(flash, [{ opacity: 0 }, { opacity: .85 }, { opacity: .2 }, { opacity: .6 }, { opacity: 0 }], { duration: 420, delay: frappe + descente - 30, easing: "linear" });
      // deux traînées de feu de part et d'autre de l'entaille, qui brûlent puis s'éteignent
      [-6.5, 6.5].forEach((x, i) => {
        const feu = el("line", { class: "ov-trainee-feu", x1: x, y1: -30, x2: x, y2: 30 });
        effets.prepend(feu);
        effet(feu, [{ transform: "scaleY(0)", opacity: 1 }, { transform: "scaleY(1)", opacity: 1, offset: .2 }, { transform: "scaleY(1)", opacity: .9, offset: .6 }, { transform: "scaleY(1)", opacity: 0 }],
          { duration: 1300, delay: coupe + 60 + i * 40, easing: "ease-out" });
      });
      etincelles(coupe, frappe + descente * .74, { couleurs: ["#e8fbff", "#4fd8ff", "#ffd36a"], n: 18, forme: "trait" });
      // l'écran tremble sous le choc ; puis la date d'arrivée de Marty dans le futur
      anime($(".ov-centre"), [{ transform: "translate(0, 0)" }, { transform: "translate(-3px, 2px)" }, { transform: "translate(3px, -2px)" }, { transform: "translate(0, 0)" }],
        { duration: 220, delay: coupe - 20, easing: "steps(3, end)", fill: "none" });
      carton("ov-date-futur", "OCT 21 2015", coupe + 450);
      return coupe;
    },

    // ---------- Halloween ----------
    halloween() {
      const arme = $(".ov-arme"), effets = $(".ov-effets");
      arme.innerHTML = `<g transform="scale(.95)">${FAUX_OV}</g>`;
      const { coupe, enHaut } = descendre(arme, 420, 1250, -150, 260);
      etincelles(coupe, enHaut, { couleurs: ["#b48cff", "#8be36b", "#ff7a1a"], n: 14, forme: "etoile" });
      // des chauves-souris s'échappent de l'entaille en battant des ailes
      for (let i = 0; i < 9; i++) {
        const y = hasard(-L, L), cote = i % 2 ? 1 : -1;
        const cs = el("g");
        cs.innerHTML = `<path d="${CHAUVE_SOURIS_D}" fill="#05030a" stroke="#b48cff" stroke-width=".25"/>`;
        effets.appendChild(cs);
        const dx = cote * hasard(30, 70), dy = hasard(-60, -20), s = hasard(.9, 1.6);
        effet(cs, [{ transform: `translate(0px, ${y}px) scale(.3)`, opacity: 1 }, { transform: `translate(${dx * .5}px, ${y + dy * .4}px) scale(${s})`, opacity: 1, offset: .4 },
          { transform: `translate(${dx}px, ${y + dy}px) scale(${s * .8})`, opacity: 0 }], { duration: hasard(1100, 1500), delay: coupe + hasard(0, 200), easing: "cubic-bezier(.2,.6,.4,1)" });
        anime(cs.firstElementChild, [{ transform: "scaleY(1)" }, { transform: "scaleY(-.6)" }], { duration: 110, iterations: 14, direction: "alternate", delay: coupe });
      }
      return coupe;
    },
  };
}
