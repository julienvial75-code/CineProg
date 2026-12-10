// Écran d'ouverture : à l'arrivée sur le site, le logo s'affiche au milieu de l'écran pendant environ 3 secondes
// et l'arme du décor choisi le coupe le long du trait pointillé (l'axe de coupe de la pellicule) :
// Thriller : le couteau ensanglanté tranche, le sang perle ; Science-fiction : la lame d'énergie, bords incandescents ;
// Western : le revolver tire le long du trait ; Fantasy : l'épée viking, étincelles dorées ;
// Noël : les ciseaux à papier cadeau (anneaux en sucre d'orge) découpent le pointillé, coup après coup, sous la neige ;
// Nouvel an : une fusée monte le long du pointillé en le coupant, éclate en feu d'artifice au-dessus du logo, les confettis tombent ;
// Lumière 1895 (du 28 au 31 décembre, anniversaire du cinéma) : un film sépia qui tremble ; le train arrive en gare du fond de l'image,
// fonce sur nous le long des rails et passe en coupant le logo ; puis un carton de film muet : « Le cinéma a … ans ».
// Les décors d'un jour (galette des rois, marmotte, Chandeleur, Saint-Valentin, May the 4th, Retour vers le futur, Halloween) :
// voir ouverture-fetes.js.
//
// À l'arrivée dans un onglet (sessionStorage « cineprog.ouverture ») et à chaque rechargement : le petit script en tête d'index.html décide et pose
// la classe « ouverture » sur <html>, ce qui couvre la page dès le premier affichage (decors.css). Ce module joue
// l'animation puis retire le tout. Ajouter « ?ouverture » à l'adresse la rejoue à chaque chargement.
// Un clic, une touche ou un toucher la passe. Moins d'animations demandé : le logo seul, immobile, un peu plus d'une seconde.
// Pur ornement : aucune lecture de la base, ignoré des lecteurs d'écran. Les armes sont celles des décors (scene.js).
//
// Le son (web/sons/ouverture-<décor>.mp3, fabriqués par outils/sons/fabriquer_sons.py) : violons grinçants, lame
// d'énergie, coup de revolver et ricochet, épée qui chante, coups de ciseaux et grelots, fusée qui siffle et feu d'artifice,
// projecteur à manivelle, train qui siffle et piano « Joyeux anniversaire ». Les navigateurs (Safari sur iPhone toujours, Chrome et
// Firefox le plus souvent) refusent de faire du bruit avant le premier geste de la personne sur le site. Le son est
// toujours voulu : l'ouverture essaie de le jouer ; si c'est refusé, le logo attend, immobile, « Touchez l'écran pour
// entrer », et ce toucher lance l'ouverture avec le son. Pendant qu'elle sonne, « Couper le son » l'arrête (cette fois-ci).
import { THRILLER_COUTEAU, lameEnergie, REVOLVER, EPEE_VIKING } from "./scene.js";
import { ageDuCinema } from "./logique/saison.js";
import { plansFetes } from "./ouverture-fetes.js";

const NS = "http://www.w3.org/2000/svg";
// Axe de coupe du logo : de (36,6) à (28,58), centré en (32,32), penché de 8,75° sur la verticale
const ANGLE = (Math.atan2(8, 52) * 180) / Math.PI;
const DUREE = 3000, FONDU = 400;
const L = 20;   // demi-longueur de l'entaille, à peine plus que la hauteur de la pellicule (36)

// les dessins de scene.js, sans leur balise <svg> et avec des identifiants à eux (pas de collision avec la scène du décor)
const interieur = (svg) => svg.replace(/^\s*<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "").replace(/(id="|url\(#)sd-/g, "$1ov-");
const sansClasses = (svg) => svg.replace(/ class="sd-[^"]*"/g, "");
// Chaque arme est placée pointe à l'origine, le corps vers le haut (y négatif) : elle descend pointe en avant le long de l'axe.
const COUTEAU = `<g transform="scale(.29) translate(-51 -318)">${sansClasses(interieur(THRILLER_COUTEAU)
  .replace(/<ellipse class="sd-(flaque|eclat)"[^>]*\/>/g, "").replace(/<path class="sd-goutte[^"]*"[^>]*\/>/g, ""))}</g>`;
const LAME = `<g transform="rotate(180) scale(.27) translate(-60 -16)">${interieur(lameEnergie("ov-cyan", "#3fe0ff")).replace(/ class="sd-(balance|voyant)"/g, "")}</g>`;
const EPEE = `<g transform="scale(.215) translate(-60 -446)">${sansClasses(interieur(EPEE_VIKING)).replace("<g fill=\"none\" stroke=\"#f3d27a\"", "<g class=\"ov-runes\" fill=\"none\" stroke=\"#f3d27a\"")}</g>`;
// le revolver au-dessus du logo, canon pointé vers le bas le long de l'axe, bouche du canon en (0, -34)
const BOUCHE = -34;
const PISTOLET = `<g transform="translate(0 ${BOUCHE}) scale(.33) rotate(90) translate(-192 -36.5)">${REVOLVER.replace(/ class="sd-[^"]*"/g, "")}</g>`;

// les ciseaux de Noël : pointes en bas à l'origine, pivot en (0, -16) ; chaque branche est dessinée autour du pivot
// (origine locale) pour s'ouvrir et se fermer par une simple rotation. Lames d'acier, anneaux rayés comme un sucre d'orge.
const PIVOT = -16, OUVERT = 17;
const branche = (acier, sens) => `<g transform="scale(${sens} 1)">
  <path d="M-2.3 -1C-2.3 6-1.2 12 .2 16C1 12 2.3 6 2.4 -1Z" fill="url(#${acier})" stroke="#2b2f36" stroke-width=".35"/>
  <path d="M-.4 1V13.5" stroke="#fff" stroke-width=".5" stroke-linecap="round" opacity=".6"/>
  <path d="M-1.8 -1.5L1.6 .6L-3.6 -11L-6.8 -9.4Z" fill="#c7262e"/>
  <circle cx="-6.6" cy="-15" r="4.7" fill="none" stroke="#d42a32" stroke-width="2.7"/>
  <circle cx="-6.6" cy="-15" r="4.7" fill="none" stroke="#fff8ef" stroke-width="2.7" stroke-dasharray="1.8 2.4"/>
</g>`;
const CISEAUX = `<defs>
    <linearGradient id="ov-acier-a" x1="0" x2="1"><stop offset="0" stop-color="#8d949c"/><stop offset=".5" stop-color="#f2f4f6"/><stop offset="1" stop-color="#9aa1a9"/></linearGradient>
    <linearGradient id="ov-acier-b" x1="0" x2="1"><stop offset="0" stop-color="#6c727a"/><stop offset=".5" stop-color="#c9ced4"/><stop offset="1" stop-color="#737a83"/></linearGradient>
  </defs>
  <g transform="translate(0 ${PIVOT})">
    <g class="ov-branche ov-branche-b">${branche("ov-acier-b", -1)}</g>
    <g class="ov-branche ov-branche-a">${branche("ov-acier-a", 1)}</g>
    <circle r="1.5" fill="#f2c94c" stroke="#8a6416" stroke-width=".4"/>
  </g>`;

// la fusée du Nouvel an : nez en haut, à l'origine le bas de la fusée ; corps rayé or et rose, ailerons, mèche qui crache des étincelles
const FUSEE = `<g class="ov-fusee">
    <path class="ov-flamme" d="M-2.6 1C-2 6 0 11 0 11C0 11 2 6 2.6 1Z" fill="#ffcf4a"/>
    <path class="ov-flamme" d="M-1.4 1C-1 4 0 7 0 7C0 7 1 4 1.4 1Z" fill="#fff"/>
    <path d="M-3 -3L-6 2L-3 1Z M3 -3L6 2L3 1Z" fill="#ff4fa3"/>
    <rect x="-3" y="-15" width="6" height="16" rx="1" fill="#f4f1ff"/>
    <path d="M-3 -12h6v3h-6z M-3 -6h6v3h-6z" fill="#ff4fa3"/>
    <path d="M-3 -15L0 -21L3 -15Z" fill="#ffcf4a"/>
    <path d="M-1.6 -14V0" stroke="#fff" stroke-width=".8" opacity=".7"/>
  </g>`;

// la locomotive de L'Arrivée d'un train, vue de face : le bas (chasse-pierres) à l'origine, cheminée en haut, lanterne allumée
const LOCOMOTIVE = `<g class="ov-locomotive">
    <defs><radialGradient id="ov-lanterne"><stop offset="0" stop-color="#fff6d8" stop-opacity=".95"/><stop offset=".35" stop-color="#ffe3a6" stop-opacity=".5"/><stop offset="1" stop-color="#ffe3a6" stop-opacity="0"/></radialGradient></defs>
    <rect x="-15" y="-40" width="30" height="31" rx="2" fill="#1d150d"/>
    <rect x="-12.5" y="-37" width="6" height="7" fill="#c9ad7a" opacity=".55"/><rect x="6.5" y="-37" width="6" height="7" fill="#c9ad7a" opacity=".55"/>
    <rect x="-16" y="-13" width="7" height="9" rx="1" fill="#120c07"/><rect x="9" y="-13" width="7" height="9" rx="1" fill="#120c07"/>
    <circle cy="-21" r="11.5" fill="#2b2015"/>
    <circle cy="-21" r="8.4" fill="#3b2d1d" stroke="#5a4730" stroke-width=".8"/>
    <path d="M-3 -21H3" stroke="#9c8358" stroke-width="1.4" stroke-linecap="round"/>
    <rect x="-3.6" y="-47" width="7.2" height="13" fill="#20170e"/><rect x="-5.4" y="-50" width="10.8" height="3.4" rx="1" fill="#20170e"/>
    <rect x="-17" y="-10.5" width="34" height="3.6" fill="#5b2a1c"/>
    <circle cx="-12.5" cy="-8.7" r="2.3" fill="#8f7a55"/><circle cx="12.5" cy="-8.7" r="2.3" fill="#8f7a55"/>
    <path d="M-14 -7H14L9 0H-9Z" fill="#17100a"/><path d="M-6 -6.5V-.5M-2 -6.5V-.5M2 -6.5V-.5M6 -6.5V-.5" stroke="#4a3a26" stroke-width=".8"/>
    <circle class="ov-halo-lanterne" cy="-34.5" r="12" fill="url(#ov-lanterne)"/>
    <circle cy="-34.5" r="3.2" fill="#fff4d0" stroke="#20170e" stroke-width="1"/>
  </g>`;

const LOGO = `
  <g class="ov-moitie ov-gauche"><path fill="currentColor" fill-rule="evenodd" d="M6 14h22l-6 36H6z M10 18h3v3h-3z M10 26h3v3h-3z M10 34h3v3h-3z M10 42h3v3h-3z"/><circle class="plein" cx="20" cy="32" r="5"/></g>
  <g class="ov-moitie ov-droite"><path fill="currentColor" fill-rule="evenodd" d="M42 14h16v36H36z M51 18h3v3h-3z M51 26h3v3h-3z M51 34h3v3h-3z M51 42h3v3h-3z"/><circle class="coupe" cx="44" cy="32" r="5" fill="none" stroke-width="2.5"/></g>
  <path class="coupe ov-pointilles" d="M36 6 28 58" stroke-width="2" stroke-linecap="round" stroke-dasharray="3 3"/>`;

// les effets (gouttes, étincelles, fumée…) restent invisibles avant leur tour et après leur passage
const el = (nom, attrs = {}) => { const e = document.createElementNS(NS, nom); e.setAttribute("opacity", 0); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
const hasard = (a, b) => a + Math.random() * (b - a);

const HP = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 9h4l5-4v14l-5-4H3z"/>`;
const ICONE_SON = `${HP}<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>`;
const ICONE_MUET = `${HP}<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M16 9l6 6M22 9l-6 6"/></svg>`;

// geste : appelée depuis le toucher « pour entrer », le navigateur laisse alors jouer le son
export function jouerOuverture(geste = false) {
  const racine = document.documentElement;
  if (!racine.classList.contains("ouverture")) return;
  const genre = document.body.dataset.genre || "thriller";
  const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const ecran = document.createElement("div");
  ecran.className = "ouverture-ecran";
  ecran.setAttribute("aria-hidden", "true");
  ecran.innerHTML = `
    <div class="ov-centre">
      <svg class="ov-svg" viewBox="-8 -8 80 80" overflow="visible">
        <g class="ov-derriere" transform="translate(32 32) rotate(${ANGLE.toFixed(3)})"></g>
        <g class="ov-logo">${LOGO}</g>
        <g transform="translate(32 32) rotate(${ANGLE.toFixed(3)})">
          <g class="ov-effets"></g>
          <line class="ov-halo" x1="0" y1="-${L}" x2="0" y2="${L}" pathLength="60"/>
          <line class="ov-entaille" x1="0" y1="-${L}" x2="0" y2="${L}" pathLength="60"/>
          <g class="ov-arme"></g>
        </g>
      </svg>
      <p class="ov-nom"><span>Match</span><span class="cut">Cut</span></p>
    </div>
    <button type="button" class="ov-son" tabindex="-1" hidden></button>`;
  document.body.appendChild(ecran);

  const $ = (s) => ecran.querySelector(s);
  const anime = (cible, images, options) => cible.animate(images, { fill: "both", ...options });
  const effet = (cible, images, options) => cible.animate(images, { fill: "forwards", ...options });
  let fini = false, minuteur, audio = null, enAttente = false;
  const ecoute = new AbortController();
  const fermer = (fondu = FONDU) => {
    if (fini) return;
    fini = true;
    clearTimeout(minuteur);
    ecoute.abort();
    const fin = () => { ecran.remove(); racine.classList.remove("ouverture"); audio?.pause(); };
    anime(ecran, [{ opacity: 1 }, { opacity: 0 }], { duration: fondu, easing: "ease-in" }).finished.then(fin, fin);
  };
  // un geste passe l'ouverture… sauf quand le logo attend le toucher qui la lance avec le son
  ["pointerdown", "keydown", "wheel"].forEach(t => addEventListener(t, () => { if (!enAttente) fermer(200); }, { passive: true, signal: ecoute.signal }));

  // le logo apparaît, entier (les deux moitiés de pellicule jointes) ; le nom apparaît une fois la coupe faite
  const nom = $(".ov-nom"), pointilles = $(".ov-pointilles");
  if (calme) {
    minuteur = setTimeout(() => fermer(), 1300);
    return;
  }

  // ---------- le son ----------
  const centre = $(".ov-centre");
  centre.style.visibility = "hidden";               // rien ne bouge avant le départ (au plus 0,35 s d'attente du son)
  const bouton = $(".ov-son");
  const montrerBouton = (etat) => {             // "sonne" | "muet" | "entrer"
    bouton.hidden = false;
    bouton.innerHTML = { sonne: `${ICONE_MUET}<span>Couper le son</span>`, muet: `${ICONE_SON}<span>Avec le son</span>`,
      entrer: `${ICONE_SON}<span>Touchez l'écran pour entrer</span>` }[etat];
    bouton.dataset.sonne = etat === "sonne" ? "oui" : "non";
  };
  const rejouerAvecSon = () => {                    // depuis un toucher : on rejoue l'ouverture depuis le début, sonore
    fini = true; clearTimeout(minuteur); ecoute.abort(); audio?.pause();
    ecran.remove();
    jouerOuverture(true);
  };
  bouton.addEventListener("pointerdown", (e) => e.stopPropagation());   // toucher le bouton ne ferme pas l'ouverture
  bouton.addEventListener("click", (e) => {
    e.stopPropagation();
    if (bouton.dataset.sonne === "oui") {          // couper : le silence, et l'ouverture continue
      audio?.pause(); audio = null;
      montrerBouton("muet");
      return;
    }
    rejouerAvecSon();
  });
  // son refusé avant toute animation : le logo, entier et immobile, attend le toucher qui lance l'ouverture sonore
  const attendre = () => {
    enAttente = true;
    centre.style.visibility = "";
    montrerBouton("entrer");
    ecran.classList.add("ov-attente");
    ["click", "keydown"].forEach(t => addEventListener(t, (e) => {
      if (t === "keydown" && ["Shift", "Control", "Alt", "Meta", "Tab"].includes(e.key)) return;
      rejouerAvecSon();
    }, { signal: ecoute.signal }));
  };

  let debut = 0, lance = false;
  const partir = () => { if (!lance) { lance = true; debut = performance.now(); lancer(); } };
  {
    const son = new Audio(`sons/ouverture-${genre}.mp3`);
    son.volume = .75;
    audio = son;
    son.play().then(() => {
      if (fini || audio !== son) { son.pause(); return; }
      if (lance) son.currentTime = (performance.now() - debut) / 1000;   // le son arrive en retard : on le recale
      montrerBouton("sonne");
      partir();
    }, (err) => {
      if (audio === son) audio = null;
      if (fini) return;
      // refusé faute de geste : on attend le toucher ; fichier introuvable, ou animation déjà partie : muet
      if (!geste && !lance && err?.name === "NotAllowedError") attendre();
      else { montrerBouton("muet"); partir(); }
    });
    setTimeout(() => { if (!enAttente) partir(); }, geste ? 700 : 350);   // on n'attend pas le son indéfiniment
  }

  function lancer() {
    centre.style.visibility = "";
    anime($(".ov-logo"), [{ opacity: 0, transform: "scale(.82)" }, { opacity: 1, transform: "scale(1)" }], { duration: 450, easing: "cubic-bezier(.2,.8,.3,1)" });
    pointilles.style.opacity = 0;
    nom.style.opacity = 0;
    const jointes = (cote) => `translate(${cote * 7}px, 0)`;
    const gauche = $(".ov-gauche"), droite = $(".ov-droite");
    gauche.style.transform = jointes(1);
    droite.style.transform = jointes(-1);

    // les décors d'un jour (galette des rois, marmotte, Chandeleur, Saint-Valentin, May the 4th, Retour vers le futur, Halloween) : ouverture-fetes.js
    const FETES = plansFetes({ $, anime, effet, el, hasard, etincelles, ecran, L });
    const PLAN = { thriller: trancher, sf: trancher, fantasy: trancher, western: tirer, noel: decouper, nouvelan: lancerFusee, lumiere: arriveeTrain, ...FETES }[genre] || trancher;
    const coupe = PLAN(genre, ecran);                       // instant (ms) où la coupe est faite

    // les deux moitiés s'écartent d'un coup, avec un petit rebond ; le trait pointillé et le nom apparaissent
    const ecart = (cote) => [
      { transform: jointes(cote) },
      { transform: `translate(${-cote * 2.5}px, ${cote * 1.5}px) rotate(${-cote * 4}deg)`, offset: .4 },
      { transform: "translate(0, 0) rotate(0deg)" }];
    anime(gauche, ecart(1), { duration: 520, delay: coupe, easing: "cubic-bezier(.2,.9,.3,1)" });
    anime(droite, ecart(-1), { duration: 520, delay: coupe, easing: "cubic-bezier(.2,.9,.3,1)" });
    anime(pointilles, [{ opacity: 0 }, { opacity: 1 }], { duration: 350, delay: coupe + 350 });
    anime(nom, [{ opacity: 0, transform: "translateY(10px)", letterSpacing: ".3em" }, { opacity: 1, transform: "translateY(0)", letterSpacing: "" }],
      { duration: 600, delay: coupe + 300, easing: "cubic-bezier(.2,.8,.3,1)" });
    // l'anniversaire du cinéma : un carton de film muet sous le nom, « Le cinéma a … ans »
    if (genre === "lumiere") {
      const carton = document.createElement("p");
      carton.className = "ov-age";
      carton.innerHTML = `Le cinéma a <span class="chiffres">${ageDuCinema()}</span> ans`;
      centre.appendChild(carton);
      anime(carton, [{ opacity: 0, transform: "scale(.94)" }, { opacity: 1, transform: "scale(1)" }], { duration: 450, delay: coupe + 450, easing: "steps(6, end)" });
    }
    minuteur = setTimeout(() => fermer(), DUREE - FONDU);
  }

  // ---------- Thriller, Science-fiction, Fantasy : la lame descend, pointe en avant, le long de l'axe ----------
  function trancher(g) {
    const arme = $(".ov-arme"), entaille = $(".ov-entaille"), halo = $(".ov-halo");
    arme.innerHTML = { thriller: COUTEAU, sf: LAME, fantasy: EPEE }[g];
    const depart = 420, duree = 1350, haut = -175, bas = 265;   // assez lent pour bien voir passer la lame
    const part = (y) => (y - haut) / (bas - haut);           // fraction du trajet où la pointe passe à la hauteur y
    anime(arme, [{ transform: `translateY(${haut}px)` }, { transform: `translateY(${bas}px)` }], { duration: duree, delay: depart, easing: "linear" });
    // l'entaille suit la pointe, puis s'éteint (la lame d'énergie laisse des bords incandescents plus longtemps)
    const trace = [{ strokeDashoffset: 60, offset: 0 }, { strokeDashoffset: 60, offset: part(-L) }, { strokeDashoffset: 0, offset: part(L) }, { strokeDashoffset: 0, offset: 1 }];
    anime(entaille, trace, { duration: duree, delay: depart });
    anime(halo, trace, { duration: duree, delay: depart });
    const coupe = depart + duree * part(L);
    const tenue = g === "sf" ? 900 : 380;
    [entaille, halo].forEach(e => anime(e, [{ opacity: 1 }, { opacity: 1, offset: .4 }, { opacity: 0 }], { duration: tenue, delay: coupe + 60, composite: "replace" }));
    if (g === "thriller") sang(coupe);
    if (g === "sf") etincelles(coupe, depart + duree * part(-L), { couleurs: ["#e9fdff", "#3fe0ff", "#ffb347"], n: 16, forme: "trait" });
    if (g === "fantasy") {
      etincelles(coupe, depart + duree * part(-L), { couleurs: ["#fff3c2", "#f0d07a", "#e7c766"], n: 12, forme: "etoile" });
      const runes = arme.querySelector(".ov-runes");
      if (runes) anime(runes, [{ opacity: .4 }, { opacity: 1 }, { opacity: .4 }], { duration: 400, delay: depart + 150 });
    }
    return coupe;
  }

  // ---------- Western : le revolver, au-dessus du logo, tire le long de l'axe ----------
  function tirer() {
    const arme = $(".ov-arme"), entaille = $(".ov-entaille"), halo = $(".ov-halo");
    arme.innerHTML = `<g class="ov-revolver">${PISTOLET}</g>`;
    const revolver = arme.firstElementChild;
    const visee = 820;
    anime(revolver, [{ transform: "translateY(-190px)", opacity: 0 }, { transform: "translateY(0)", opacity: 1 }], { duration: 520, delay: 200, easing: "cubic-bezier(.2,.8,.3,1)" });
    anime(arme, [{ transform: "translateY(0)" }, { transform: "translateY(-9px) rotate(6deg)", offset: .25 }, { transform: "translateY(0) rotate(0)" }],
      { duration: 380, delay: visee, easing: "ease-out" });
    // éclair à la bouche du canon
    const effets = $(".ov-effets");
    const eclair = el("path", { class: "ov-eclair", d: "M0 -14 L3 -5 L11 -8 L5 -1 L9 6 L1 3 L-3 10 L-3 2 L-11 4 L-5 -2 L-10 -9 L-2 -5Z", transform: `translate(0 ${BOUCHE + 3})` });
    effets.appendChild(eclair);
    effet(eclair, [{ opacity: 0, transform: `translate(0px, ${BOUCHE + 3}px) scale(.2)` }, { opacity: 1, transform: `translate(0px, ${BOUCHE + 5}px) scale(1.25)`, offset: .3 },
      { opacity: 0, transform: `translate(0px, ${BOUCHE + 6}px) scale(.6)` }], { duration: 170, delay: visee, easing: "ease-out" });
    // la balle file le long de l'axe et trace l'entaille
    const balle = el("line", { class: "ov-balle", x1: 0, y1: 0, x2: 0, y2: 16 });
    effets.appendChild(balle);
    const vol = 150, debut = BOUCHE + 2, fin = 320, part = (y) => (y - debut) / (fin - debut);
    effet(balle, [{ transform: `translateY(${debut}px)`, opacity: 1 }, { transform: `translateY(${fin}px)`, opacity: 0 }], { duration: vol, delay: visee, easing: "linear" });
    const trace = [{ strokeDashoffset: 60, offset: 0 }, { strokeDashoffset: 60, offset: part(-L) }, { strokeDashoffset: 0, offset: part(L) }, { strokeDashoffset: 0, offset: 1 }];
    anime(entaille, trace, { duration: vol, delay: visee });
    anime(halo, trace, { duration: vol, delay: visee });
    const coupe = visee + vol * part(L);
    [entaille, halo].forEach(e => anime(e, [{ opacity: 1 }, { opacity: 1, offset: .3 }, { opacity: 0 }], { duration: 650, delay: coupe + 40, composite: "replace" }));
    etincelles(coupe, visee + vol * part(-L), { couleurs: ["#ffe08a", "#ff9a3c", "#fff"], n: 10, forme: "trait" });
    // fumée qui monte du canon
    const fumee = el("g", { fill: "url(#ov-fumee)" });
    fumee.innerHTML = `<defs><radialGradient id="ov-fumee"><stop offset="0" stop-color="#d8c7ad" stop-opacity=".7"/><stop offset=".6" stop-color="#bba98e" stop-opacity=".3"/><stop offset="1" stop-color="#bba98e" stop-opacity="0"/></radialGradient></defs>`;
    fumee.setAttribute("opacity", 1);
    effets.appendChild(fumee);
    for (let i = 0; i < 7; i++) {
      const bouffee = el("circle", { r: hasard(3, 5), cx: 0, cy: 0 });
      fumee.appendChild(bouffee);
      const x = hasard(-7, 7);
      effet(bouffee, [{ transform: `translate(0px, ${BOUCHE - 2}px) scale(.4)`, opacity: 0 }, { opacity: 1, offset: .15 },
        { transform: `translate(${x}px, ${BOUCHE - 40 - i * 4}px) scale(${hasard(2.4, 3.4)})`, opacity: 0 }],
        { duration: hasard(1200, 1600), delay: visee + 60 + i * 110, easing: "ease-out" });
    }
    return coupe;
  }

  // ---------- Noël : les ciseaux descendent le long du pointillé et le découpent en quatre coups ----------
  function decouper() {
    const arme = $(".ov-arme"), entaille = $(".ov-entaille"), halo = $(".ov-halo");
    arme.innerHTML = `<g class="ov-ciseaux" transform="scale(1.45)">${CISEAUX}</g>`;
    // la neige tombe sur l'écran d'ouverture
    const neige = document.createElement("div");
    neige.className = "ov-neige";
    neige.innerHTML = Array.from({ length: 22 }, (_, i) =>
      `<i style="--x:${((i * 41.7) % 100).toFixed(1)}%;--t:${[3, 5, 4, 7, 3, 6][i % 6]}px;--duree:${5 + (i * 3) % 5}s;--retard:${(-((i * 1.3) % 6)).toFixed(1)}s;--vent:${((i % 5) - 2) * 12}px"></i>`).join("");
    ecran.prepend(neige);
    // arrivée (ouverts), puis descente régulière pendant quatre coups de ciseaux, puis départ vers le bas
    const arrivee = 250, depart = 650, coups = 4, coup = 220, descente = coups * coup, fin = 1900;
    const haut = -24, bas = 26;                                       // hauteur de la pointe au début et à la fin de la découpe
    const t = (ms) => (ms - arrivee) / (fin - arrivee);
    anime(arme, [
      { transform: "translateY(-150px)", opacity: 0, offset: 0, easing: "cubic-bezier(.2,.8,.3,1)" },
      { transform: `translateY(${haut}px)`, opacity: 1, offset: t(depart), easing: "linear" },
      { transform: `translateY(${bas}px)`, opacity: 1, offset: t(depart + descente), easing: "ease-in" },
      { transform: "translateY(95px)", opacity: 0, offset: 1 }], { duration: fin - arrivee, delay: arrivee });
    // les branches se ferment puis se rouvrent à chaque coup (fermées à mi-coup : c'est là que le son « clac »)
    const a = $(".ov-branche-a"), b = $(".ov-branche-b");
    const claquer = (cote) => [{ transform: `rotate(${cote * OUVERT}deg)` }, { transform: "rotate(0deg)", offset: .5, easing: "ease-out" }, { transform: `rotate(${cote * OUVERT}deg)` }];
    anime(a, claquer(-1), { duration: coup, iterations: coups, delay: depart, easing: "ease-in" });
    anime(b, claquer(1), { duration: coup, iterations: coups, delay: depart, easing: "ease-in" });
    // l'entaille suit la pointe des ciseaux
    const part = (y) => (y - haut) / (bas - haut);
    const trace = [{ strokeDashoffset: 60, offset: 0 }, { strokeDashoffset: 60, offset: part(-L) }, { strokeDashoffset: 0, offset: part(L) }, { strokeDashoffset: 0, offset: 1 }];
    anime(entaille, trace, { duration: descente, delay: depart });
    anime(halo, trace, { duration: descente, delay: depart });
    const coupe = depart + descente * part(L);
    [entaille, halo].forEach(e => anime(e, [{ opacity: 1 }, { opacity: 1, offset: .35 }, { opacity: 0 }], { duration: 700, delay: coupe + 60, composite: "replace" }));
    // à la coupe : étoiles dorées et une bouffée de flocons
    etincelles(coupe, depart + descente * part(-L), { couleurs: ["#fff4cf", "#f2c94c", "#ff6a70"], n: 14, forme: "etoile" });
    flocons(coupe);
    return coupe;
  }

  function flocons(coupe) {
    const effets = $(".ov-effets");
    for (let i = 0; i < 12; i++) {
      const y = hasard(-L, L), cote = i % 2 ? 1 : -1;
      const flocon = el("circle", { class: "ov-flocon", r: hasard(.6, 1.4), cx: 0, cy: 0 });
      effets.appendChild(flocon);
      const dx = cote * hasard(10, 30), dy = hasard(-14, 4);
      effet(flocon, [{ transform: `translate(0px, ${y}px)`, opacity: 1 }, { transform: `translate(${dx}px, ${y + dy}px)`, opacity: 1, offset: .3 },
        { transform: `translate(${dx * 1.3 + hasard(-4, 4)}px, ${y + dy + 34}px)`, opacity: 0 }], { duration: hasard(1100, 1500), delay: coupe + hasard(0, 140), easing: "cubic-bezier(.2,.7,.5,1)" });
    }
  }

  // ---------- Nouvel an : la fusée monte le long du pointillé, le coupe de bas en haut et éclate au-dessus du logo ----------
  function lancerFusee() {
    const arme = $(".ov-arme"), entaille = $(".ov-entaille"), halo = $(".ov-halo");
    arme.innerHTML = `<g transform="scale(1.25)">${FUSEE}</g>`;
    const NEZ = 26;                                                   // le nez est 26 au-dessus du bas de la fusée
    const depart = 380, duree = 760, bas = 170, haut = -30;          // la fusée part du bas de l'écran ; elle éclate le nez à 56 au-dessus du centre
    const part = (y) => (bas - y) / (bas - haut);                     // fraction du trajet où le bas de la fusée est à la hauteur y
    anime(arme, [{ transform: `translateY(${bas}px)`, opacity: 1 }, { transform: `translateY(${haut}px)`, opacity: 1, offset: .97 }, { transform: `translateY(${haut - 2}px)`, opacity: 0 }],
      { duration: duree, delay: depart, easing: "linear" });
    arme.querySelectorAll(".ov-flamme").forEach((f, i) =>
      anime(f, [{ transform: "scaleY(1)" }, { transform: "scaleY(1.5)" }, { transform: "scaleY(.8)" }], { duration: 90, iterations: Infinity, delay: i * 40 }));
    // l'entaille se trace de bas en haut, derrière le nez de la fusée
    const debutCoupe = part(L + NEZ), finCoupe = part(-L + NEZ);       // le nez passe le bas puis le haut de l'entaille
    const trace = [{ strokeDashoffset: -60, offset: 0 }, { strokeDashoffset: -60, offset: debutCoupe }, { strokeDashoffset: 0, offset: finCoupe }, { strokeDashoffset: 0, offset: 1 }];
    anime(entaille, trace, { duration: duree, delay: depart });
    anime(halo, trace, { duration: duree, delay: depart });
    const coupe = depart + duree * finCoupe;
    [entaille, halo].forEach(e => anime(e, [{ opacity: 1 }, { opacity: 1, offset: .35 }, { opacity: 0 }], { duration: 650, delay: coupe + 60, composite: "replace" }));
    // une traînée d'étincelles derrière la fusée
    etincelles(depart + duree * debutCoupe, depart + duree * finCoupe, { couleurs: ["#fff6d6", "#ffcf4a", "#ff9a3c"], n: 12, forme: "trait" });
    // l'éclatement : deux couronnes de rayons, puis une pluie d'or qui retombe ; enfin les confettis sur tout l'écran
    const eclat = depart + duree * .97;
    bouquet(haut - NEZ, eclat, 18, 38, ["#ffcf4a", "#ff4fa3", "#46d9ff", "#b69bff"]);
    bouquet(haut - NEZ, eclat + 120, 12, 22, ["#fff", "#ffcf4a"]);
    const confettis = document.createElement("div");
    confettis.className = "ov-confettis";
    const couleurs = ["#ffcf4a", "#ff4fa3", "#46d9ff", "#b69bff", "#f4f1ff"];
    confettis.innerHTML = Array.from({ length: 34 }, (_, i) =>
      `<i style="--x:${((i * 29.7) % 100).toFixed(1)}%;--c:${couleurs[i % 5]};--duree:${(2.4 + (i % 5) * .35).toFixed(2)}s;--retard:${((eclat + 80 + (i % 7) * 60) / 1000).toFixed(2)}s;--vent:${((i % 5) - 2) * 14}px;--tours:${2 + i % 3}"></i>`).join("");
    ecran.prepend(confettis);
    return coupe;
  }

  // ---------- Lumière 1895 : le train arrive du fond de l'image le long des rails, grossit, fonce sur nous et coupe le logo en passant ----------
  function arriveeTrain() {
    const arme = $(".ov-arme"), entaille = $(".ov-entaille"), halo = $(".ov-halo"), effets = $(".ov-effets");
    // les rails, en perspective, filent vers le point de fuite au-dessus du logo, le long du pointillé
    const FUITE = -95, FIN = 200, K = 144;                           // échelle de la locomotive = (y - FUITE) / K
    const rails = el("g", { class: "ov-rails" });
    effets.innerHTML = `<defs><radialGradient id="ov-fumee-douce"><stop offset="0" stop-color="#f3e7cc" stop-opacity=".9"/><stop offset=".55" stop-color="#e6d6b4" stop-opacity=".45"/><stop offset="1" stop-color="#e6d6b4" stop-opacity="0"/></radialGradient></defs>`;
    const x = (y) => (y - FUITE) * .13;
    rails.innerHTML = `<path d="M0 ${FUITE}L${-x(260)} 260M0 ${FUITE}L${x(260)} 260" stroke-width="1.1"/>` +
      [ -60, -30, 0, 34, 75, 125, 190].map(y => `<path d="M${-x(y) * 1.35} ${y}H${x(y) * 1.35}" stroke-width="${(.4 + (y - FUITE) / 160).toFixed(2)}" opacity=".7"/>`).join("");
    $(".ov-derriere").appendChild(rails);                              // derrière le logo : la pellicule cache les rails
    effet(rails, [{ opacity: 0 }, { opacity: .8 }], { duration: 400, delay: 150 });
    effet(rails, [{ opacity: .8 }, { opacity: 0 }], { duration: 500, delay: 1500, composite: "replace" });
    // la locomotive : sa position suit une course qui accélère (y = FUITE + (FIN - FUITE) · u^2,2), son échelle suit la perspective
    arme.innerHTML = LOCOMOTIVE;
    const depart = 300, duree = 1500, P = 2.2;
    const yA = (u) => FUITE + 3 + (FIN - FUITE - 3) * u ** P;
    const uA = (y) => ((y - FUITE - 3) / (FIN - FUITE - 3)) ** (1 / P);
    const images = Array.from({ length: 16 }, (_, i) => {
      const u = i / 15, y = yA(u);
      return { transform: `translate(0px, ${y.toFixed(2)}px) scale(${((y - FUITE) / K).toFixed(3)})`, opacity: u < .03 ? 0 : y < 70 ? 1 : Math.max(0, 1 - (y - 70) / 110), offset: u };
    });
    anime(arme, images, { duration: duree, delay: depart, easing: "linear" });
    // l'entaille se trace de haut en bas pendant que la locomotive traverse le logo
    const debutCoupe = uA(-L), finCoupe = uA(L);
    const trace = [{ strokeDashoffset: 60, offset: 0 }, { strokeDashoffset: 60, offset: debutCoupe }, { strokeDashoffset: 0, offset: finCoupe }, { strokeDashoffset: 0, offset: 1 }];
    anime(entaille, trace, { duration: duree, delay: depart });
    anime(halo, trace, { duration: duree, delay: depart });
    const coupe = depart + duree * finCoupe;
    [entaille, halo].forEach(e => anime(e, [{ opacity: 1 }, { opacity: 1, offset: .3 }, { opacity: 0 }], { duration: 650, delay: coupe + 40, composite: "replace" }));
    // la fumée sort de la cheminée par bouffées, monte et s'étale
    for (let i = 0; i < 11; i++) {
      const u = .1 + i * .055, y = yA(u), s = (y - FUITE) / K, quand = depart + duree * u;
      const bouffee = el("circle", { class: "ov-fumee-train", r: 4, cx: 0, cy: 0, fill: "url(#ov-fumee-douce)" });
      effets.appendChild(bouffee);
      const haut = y - 50 * s, dx = hasard(-9, 9) * s + (i % 2 ? 4 : -4);
      effet(bouffee, [{ transform: `translate(0px, ${haut}px) scale(${s * .8})`, opacity: 1 }, { transform: `translate(${dx}px, ${haut - 16 * s - 8}px) scale(${s * 3.2 + .8})`, opacity: 0 }],
        { duration: hasard(600, 850), delay: quand, easing: "ease-out" });
    }
    // à la coupe, l'écran tremble un instant, comme les spectateurs de 1895
    anime($(".ov-centre"), [{ transform: "translate(0, 0)" }, { transform: "translate(-3px, 2px)" }, { transform: "translate(3px, -2px)" }, { transform: "translate(-2px, -1px)" }, { transform: "translate(0, 0)" }],
      { duration: 260, delay: coupe - 40, easing: "steps(4, end)", fill: "none" });
    return coupe;
  }

  // un bouquet de feu d'artifice centré en (0, y) : des rayons qui filent et s'éteignent, et des points qui retombent
  function bouquet(y, quand, n, rayon, couleurs) {
    const effets = $(".ov-effets");
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + hasard(-.08, .08), r = rayon * hasard(.8, 1.1), c = couleurs[i % couleurs.length];
      const x2 = Math.cos(a) * r, y2 = Math.sin(a) * r;
      const rayonTrait = el("line", { x1: 0, y1: 0, x2: Math.cos(a) * 5, y2: Math.sin(a) * 5, stroke: c, "stroke-width": 1.1, "stroke-linecap": "round" });
      effets.appendChild(rayonTrait);
      effet(rayonTrait, [{ transform: `translate(0px, ${y}px)`, opacity: 1 }, { transform: `translate(${x2 * .8}px, ${y + y2 * .8}px)`, opacity: 1, offset: .55 },
        { transform: `translate(${x2}px, ${y + y2 + 6}px)`, opacity: 0 }], { duration: hasard(800, 1100), delay: quand, easing: "cubic-bezier(.1,.8,.3,1)" });
      const point = el("circle", { r: .9, cx: 0, cy: 0, fill: c });
      effets.appendChild(point);
      effet(point, [{ transform: `translate(${x2}px, ${y + y2}px)`, opacity: 1 }, { transform: `translate(${x2 * 1.1}px, ${y + y2 + 30}px)`, opacity: 0 }],
        { duration: hasard(900, 1300), delay: quand + 500, easing: "ease-in" });
    }
  }

  // ---------- Effets : sang, étincelles ----------
  function sang(coupe) {
    const effets = $(".ov-effets");
    // gouttes projetées de part et d'autre de l'entaille
    for (let i = 0; i < 9; i++) {
      const y = hasard(-L + 2, L - 2), cote = i % 2 ? 1 : -1;
      const goutte = el("circle", { class: "ov-sang", r: hasard(.7, 1.6), cx: 0, cy: 0 });
      effets.appendChild(goutte);
      const dx = cote * hasard(5, 16), dy = y + hasard(-6, 2);
      effet(goutte, [{ transform: `translate(0px, ${y}px)`, opacity: 1 }, { transform: `translate(${dx}px, ${dy}px)`, opacity: 1, offset: .35 },
        { transform: `translate(${dx * 1.2}px, ${dy + 40}px)`, opacity: 0 }], { duration: hasard(800, 1200), delay: coupe - 60 + (y + L) * 1.5, easing: "cubic-bezier(.3,0,.8,.6)" });
    }
    // le sang perle au bas de l'entaille puis tombe, goutte à goutte
    [0, 380, 700].forEach((retard, i) => {
      const goutte = el("path", { class: "ov-sang", d: "M0 -4C-2 0 -3 2 -3 3.5A3 3 0 0 0 3 3.5C3 2 2 0 0 -4Z" });
      effets.appendChild(goutte);
      const x = [-.5, 1.5, -1.5][i];
      effet(goutte, [{ transform: `translate(${x}px, ${L - 2}px) scale(0)`, opacity: 1 }, { transform: `translate(${x}px, ${L + 1}px) scale(.9, 1.1)`, offset: .45 },
        { transform: `translate(${x}px, ${L + 3}px) scale(.85, 1.25)`, offset: .55 }, { transform: `translate(${x}px, 120px) scale(.8, 1.3)`, opacity: 1, offset: .99 },
        { transform: `translate(${x}px, 120px) scale(.8, 1.3)`, opacity: 0 }], { duration: 1100, delay: coupe + 150 + retard, easing: "cubic-bezier(.6,0,.9,.5)" });
    });
  }

  function etincelles(enBas, enHaut, { couleurs, n, forme }) {
    const effets = $(".ov-effets");
    for (let i = 0; i < n; i++) {
      const y = hasard(-L, L), cote = i % 2 ? 1 : -1, couleur = couleurs[i % couleurs.length];
      const quand = enHaut + (enBas - enHaut) * (y + L) / (2 * L);   // naît quand la trace passe à sa hauteur (instants en haut et en bas de l'entaille)
      const dx = cote * hasard(8, 22), dy = hasard(-10, 10);
      let point;
      if (forme === "etoile") point = el("path", { d: "M0 -3L.8 -.8 3 0 .8 .8 0 3-.8 .8-3 0-.8-.8Z", fill: couleur });
      else point = el("line", { x1: 0, y1: 0, x2: cote * 3, y2: dy / 4, stroke: couleur, "stroke-width": .9, "stroke-linecap": "round" });
      effets.appendChild(point);
      effet(point, [{ transform: `translate(0px, ${y}px) scale(1) rotate(0deg)`, opacity: 1 },
        { transform: `translate(${dx}px, ${y + dy + (forme === "etoile" ? 0 : 6)}px) scale(${forme === "etoile" ? 1.4 : .4}) rotate(${forme === "etoile" ? 90 : 0}deg)`, opacity: 0 }],
        { duration: hasard(450, 800), delay: quand, easing: "cubic-bezier(.1,.7,.3,1)" });
    }
  }
}

jouerOuverture();
