// Décor du site choisi par l'utilisateur : Thriller (par défaut), Science-fiction, Western, Fantasy ou Noël.
// Décors de saison (logique/saison.js) : Noël imposé à tous du 1er au 25 décembre, Lumière 1895 du 28 au 31 décembre, Nouvel an du 1er au 5 janvier,
// et des décors d'un jour (galette des rois, marmotte, Chandeleur, Saint-Valentin, May the 4th, Retour vers le futur, Halloween) ;
// pendant ce temps les autres décors sont grisés dans le menu, et le choix enregistré reste intact pour après.
// Tout le site prend le décor choisi (attribut data-genre du body, styles dans decors.css).
// Le choix reste dans le navigateur (clé « cineprog.decor ») et suit le compte Google quand on est connecté (logique/synchro.js).
// Les petites animations propres à chaque décor viennent de scene.js.
// Le décor est posé dès le premier affichage par un petit script dans chaque page ; ce module ajoute le sélecteur de l'en-tête.
import { installerScene } from "./scene.js";
import { saisonDu, decorAffiche, annonceDe, ageDuCinema, DECORS_DE_SAISON } from "./logique/saison.js";

export const DECORS = [
  { id: "thriller", nom: "Thriller" },
  { id: "sf", nom: "Science-fiction" },
  { id: "western", nom: "Western" },
  { id: "fantasy", nom: "Fantasy" },
  { id: "noel", nom: "Noël" },
  { id: "nouvelan", nom: "Nouvel an" },   // seulement du 1er au 5 janvier
  { id: "lumiere", nom: "Lumière 1895" },  // seulement du 28 au 31 décembre (anniversaire du cinéma le 28) ; le menu affiche son âge
  // décors d'un jour (logique/saison.js), visibles dans le menu ce jour-là seulement
  { id: "rois", nom: "Galette des rois" },          // 6 janvier
  { id: "marmotte", nom: "Jour de la marmotte" },   // 2 février
  { id: "chandeleur", nom: "Chandeleur" },          // 3 février
  { id: "valentin", nom: "Saint-Valentin" },        // 14 février
  { id: "etoiles", nom: "May the 4th" },            // 4 mai
  { id: "futur", nom: "Retour vers le futur" },     // 21 octobre
  { id: "halloween", nom: "Halloween" },            // 30 octobre
];
export const DECOR_DEFAUT = "thriller";
export const decorValide = (v, date = new Date()) => decorAffiche(v, { valides: DECORS.map(d => d.id), defaut: DECOR_DEFAUT, date });

// pose le décor (celui de la saison s'il y en a une) et met le menu à jour : décors de saison cachés hors saison,
// autres décors grisés pendant une saison
export function appliquerDecor(v) {
  const id = decorValide(v), saison = saisonDu();
  document.body.dataset.genre = id;
  document.querySelectorAll(".menu-decor [data-decor]").forEach(b => {
    b.setAttribute("aria-checked", String(b.dataset.decor === id));
    b.hidden = DECORS_DE_SAISON.includes(b.dataset.decor) && saison?.decor !== b.dataset.decor;
    const grise = !!saison && b.dataset.decor !== saison.decor;
    b.setAttribute("aria-disabled", String(grise));
    b.title = grise ? (saison.du === saison.au ? "De retour demain" : "De retour après les fêtes") : "";
  });
  const note = document.querySelector(".menu-decor .saison-decor");
  if (note) { note.textContent = annonceDe(saison); note.hidden = !saison; }
  poserBandeau(saison);
  return id;
}

// le carton de la saison sous l'en-tête (anniversaire du cinéma), retiré les autres jours
function poserBandeau(saison) {
  const entete = document.querySelector(".entete");
  let bandeau = document.querySelector(".bandeau-saison");
  if (!saison?.bandeau || !entete) { bandeau?.remove(); return; }
  if (!bandeau) {
    bandeau = document.createElement("p");
    bandeau.className = "bandeau-saison";
    entete.after(bandeau);
  }
  // les chiffres à part : les chiffres « elzéviriens » de la police du décor rendent 131 difficile à lire (I3I)
  bandeau.innerHTML = saison.bandeau(new Date()).replace(/\d+/g, '<span class="chiffres">$&</span>');
}

// enregistrement par défaut (pages légales, sans app.js) : même rangement que la mémoire de app.js, date comprise pour la synchro
function ecrireParDefaut(v) {
  try {
    localStorage.setItem("cineprog.decor", v);
    const dates = JSON.parse(localStorage.getItem("cineprog._dates") || "{}") || {};
    dates.decor = Date.now();
    localStorage.setItem("cineprog._dates", JSON.stringify(dates));
  } catch {}
}
function lireParDefaut() { try { return localStorage.getItem("cineprog.decor"); } catch { return null; } }

// Ajoute le bouton « Décor » à l'en-tête de la page et son menu.
export function installerChoixDecor({ lire = lireParDefaut, ecrire = ecrireParDefaut } = {}) {
  installerScene();
  poserBandeau(saisonDu());
  const entete = document.querySelector(".entete");
  if (!entete || entete.querySelector(".choix-decor")) return;
  const boite = document.createElement("div");
  boite.className = "choix-decor";
  boite.innerHTML = `
    <button type="button" class="bouton-decor" aria-haspopup="true" aria-expanded="false" aria-controls="menu-decor" title="Changer le décor du site">
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><rect x="3" y="10" width="18" height="10.5" rx="1.5"/><path d="M3.4 9.6 2.6 6.4 19.2 2.2l.8 3.2z"/></g><path fill="currentColor" d="m6.2 5.5 3.1-.8 1.9 2.6-3.1.8zm6.2-1.6 3.1-.8 1.9 2.6-3.1.8z"/></svg>
      <span class="libelle-decor">Décor</span>
    </button>
    <div class="menu-decor" id="menu-decor" role="menu" aria-label="Décor du site" hidden>
      <p class="titre-menu-decor">Décor du site</p>
      <p class="saison-decor" hidden></p>
      ${DECORS.map(d => `<button type="button" role="menuitemradio" data-decor="${d.id}" aria-checked="false"><span class="vignette" aria-hidden="true"></span><span class="nom">${d.id === "lumiere" ? `<span class="chiffres">${ageDuCinema()}</span> ans du cinéma` : d.nom}</span></button>`).join("")}
    </div>`;
  entete.appendChild(boite);
  const bouton = boite.querySelector(".bouton-decor"), menu = boite.querySelector(".menu-decor");
  const ouvrir = (oui) => {
    menu.hidden = !oui;
    bouton.setAttribute("aria-expanded", String(oui));
    if (oui) (menu.querySelector("[aria-checked=true]") || menu.querySelector("[data-decor]")).focus();
  };
  bouton.addEventListener("click", () => ouvrir(menu.hidden));
  menu.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-decor]");
    if (!b) return;
    if (saisonDu()) { ouvrir(false); bouton.focus(); return; }   // pendant les fêtes, le décor est imposé : on ne change pas le choix enregistré
    ecrire(appliquerDecor(b.dataset.decor));
    ouvrir(false);
    bouton.focus();
  });
  menu.addEventListener("keydown", (ev) => {
    const items = [...menu.querySelectorAll("[data-decor]:not([hidden])")], i = items.indexOf(document.activeElement);
    if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
      ev.preventDefault();
      items[(i + (ev.key === "ArrowDown" ? 1 : items.length - 1)) % items.length].focus();
    }
  });
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && !menu.hidden) { ouvrir(false); bouton.focus(); } });
  document.addEventListener("click", (ev) => { if (!menu.hidden && !boite.contains(ev.target)) ouvrir(false); });
  appliquerDecor(lire());
}
