// Point d'entrée du site (étape 3) : choisir ses salles (#salles) et voir leurs séances (#seances).
// Les salles choisies et les préférences d'affichage restent dans le navigateur (aucun compte).
import { chargerCinemas, chargerSeances, dernierReleve } from "./donnees.js";
import { isoJour } from "./logique/jours.js";
import { finSeance } from "./logique/enchainements.js";
import { lienReservation } from "./logique/reservation.js";
import {
  rechercherCinemas, parArrondissement, joursProposes, libelleJour, seancesAPlat, filtrerSeances, parFilm, parCinema,
  lireSalles, libelleArrondissement,
} from "./logique/programme.js";

const $ = (id) => document.getElementById(id);
const echapper = (t) => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// --- préférences gardées dans le navigateur (navigation privée : gardées le temps de la visite) ---
const memoire = {
  lire(cle) { try { return localStorage.getItem(`cineprog.${cle}`); } catch { return null; } },
  ecrire(cle, v) { try { localStorage.setItem(`cineprog.${cle}`, v); } catch {} },
};
const etat = {
  salles: lireSalles(memoire.lire("salles")),
  vue: memoire.lire("vue") === "salle" ? "salle" : "film",
  vo: memoire.lire("vo") === "1",
  jour: null,
  texteFilm: "",
  texteSalle: "",
  inactifs: false,
  cinemas: [],
  parId: new Map(),
};
const enregistrerSalles = () => { memoire.ecrire("salles", JSON.stringify(etat.salles)); majCompteur(); };
const majCompteur = () => { $("nb-salles").textContent = etat.salles.length ? String(etat.salles.length) : ""; };
const nomCinema = (id) => etat.parId.get(id)?.nom || id;
// les salles choisies, dans l'ordre alphabétique (ordre d'affichage des séances)
const sallesTriees = () => [...etat.salles].sort((a, b) => nomCinema(a).localeCompare(nomCinema(b), "fr"));

// ============================== navigation ==============================
function afficherOnglet() {
  let onglet = location.hash.slice(1);
  if (onglet !== "salles" && onglet !== "seances") onglet = etat.salles.length ? "seances" : "salles";
  $("vue-seances").hidden = onglet !== "seances";
  $("vue-salles").hidden = onglet !== "salles";
  document.querySelectorAll("[data-onglet]").forEach(a => a.setAttribute("aria-current", a.dataset.onglet === onglet ? "page" : "false"));
  if (onglet === "salles") afficherSalles(); else afficherSeances();
  window.scrollTo(0, 0);
}

// ============================== choix des salles ==============================
function afficherSalles() {
  const choisies = new Set(etat.salles);
  // les salles déjà choisies restent visibles même sans séance cette semaine
  const visibles = etat.cinemas.filter(c => c.actif || etat.inactifs || choisies.has(c.id));
  const trouves = rechercherCinemas(visibles, etat.texteSalle);
  const groupes = parArrondissement(trouves);
  $("liste-salles").innerHTML = groupes.length ? groupes.map(g => `
    <fieldset class="groupe">
      <legend>${echapper(g.arrondissement ? `Paris ${g.libelle}` : g.libelle)}</legend>
      ${g.cinemas.map(c => `
        <label class="salle ${c.actif ? "" : "inactive"}">
          <input type="checkbox" value="${echapper(c.id)}" ${choisies.has(c.id) ? "checked" : ""}>
          <span><b>${echapper(c.nom)}</b><small>${echapper(c.adresse || "")}${c.actif ? "" : " · pas de séance cette semaine"}</small></span>
        </label>`).join("")}
    </fieldset>`).join("") : `<p class="vide">Aucune salle ne correspond à « ${echapper(etat.texteSalle)} ».</p>`;
  majBarreSalles();
}
function majBarreSalles() {
  const n = etat.salles.length;
  $("barre-salles").hidden = n === 0;
  $("choix-salles").textContent = `${n} salle${n > 1 ? "s" : ""} choisie${n > 1 ? "s" : ""}`;
}
$("liste-salles").addEventListener("change", (ev) => {
  const c = ev.target;
  if (c.type !== "checkbox") return;
  etat.salles = c.checked ? [...new Set([...etat.salles, c.value])] : etat.salles.filter(x => x !== c.value);
  enregistrerSalles();
  majBarreSalles();
});
$("cherche-salle").addEventListener("input", (ev) => { etat.texteSalle = ev.target.value; afficherSalles(); });
$("inactifs").addEventListener("change", (ev) => { etat.inactifs = ev.target.checked; afficherSalles(); });
$("effacer-salles").addEventListener("click", () => { etat.salles = []; enregistrerSalles(); afficherSalles(); });

// ============================== séances ==============================
const maintenantMinutes = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const aujourdhui = () => isoJour(new Date());

function afficherJours() {
  const auj = aujourdhui();
  const jours = joursProposes(auj);
  if (!etat.jour || etat.jour < auj) etat.jour = auj;
  $("jours").innerHTML = jours.map(j => `<button type="button" role="tab" data-jour="${j.iso}" aria-selected="${j.iso === etat.jour}" title="${echapper(j.long)}">${echapper(j.court)}</button>`).join("");
}
$("jours").addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-jour]");
  if (!b) return;
  etat.jour = b.dataset.jour;
  afficherSeances();
});
$("cherche-film").addEventListener("input", (ev) => { etat.texteFilm = ev.target.value; afficherSeances({ sansCharger: true }); });
$("vo").addEventListener("change", (ev) => { etat.vo = ev.target.checked; memoire.ecrire("vo", etat.vo ? "1" : "0"); afficherSeances({ sansCharger: true }); });
document.querySelector(".segment").addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-vue]");
  if (!b) return;
  etat.vue = b.dataset.vue;
  memoire.ecrire("vue", etat.vue);
  afficherSeances({ sansCharger: true });
});

const minutes = (d) => d ? `${Math.floor(d / 60)} h ${String(d % 60).padStart(2, "0")}` : "";
const metaFilm = (f) => [minutes(f.duree), f.annee, f.genres?.slice(0, 2).join(", ")].filter(Boolean).map(echapper).join(" · ");
const lienFilm = (f) => /^\d+$/.test(String(f.film)) ? `https://www.allocine.fr/film/fichefilm_gen_cfilm=${f.film}.html` : null;
const affiche = (f) => f.affiche && /^https:\/\//.test(f.affiche)
  ? `<img class="affiche" src="${echapper(f.affiche.replace("/img/", "/c_120_160/img/"))}" alt="" loading="lazy" width="60" height="80" data-originale="${echapper(f.affiche)}">`
  : `<div class="affiche"></div>`;
const titreFilm = (f) => {
  const lien = lienFilm(f);
  const t = `${echapper(f.titre)}${f.titreOriginal ? ` <span class="original">(${echapper(f.titreOriginal)})</span>` : ""}`;
  return lien ? `<a href="${echapper(lien)}" target="_blank" rel="noopener">${t}</a>` : t;
};
// un horaire : lien vers la billetterie, version, format, avant-première ; fin du film au survol
function horaire(s) {
  const fin = finSeance({ heure: s.heure, duree: s.duree });
  const lien = lienReservation(s);
  const etiquettes = [s.v, s.f, s.ap ? "Avant-première" : null].filter(Boolean);
  const titre = [s.n ? "Séance de nuit, après minuit" : null, fin ? `fin vers ${fin}` : "durée inconnue", lien ? "réserver sur le site de la salle" : null].filter(Boolean).join(" · ");
  const contenu = `<b>${echapper(s.heure)}</b>${etiquettes.map(e => `<i class="${e === "Avant-première" ? "ap" : ""}">${echapper(e)}</i>`).join("")}`;
  return lien
    ? `<a class="horaire ${s.n ? "nuit" : ""}" href="${echapper(lien)}" target="_blank" rel="noopener" title="${echapper(titre)}">${contenu}</a>`
    : `<span class="horaire ${s.n ? "nuit" : ""}" title="${echapper(titre)}">${contenu}</span>`;
}
const horaires = (l) => `<div class="horaires">${l.map(horaire).join("")}</div>`;

let docsDuJour = [];
let demande = 0;
async function afficherSeances({ sansCharger = false } = {}) {
  afficherJours();
  $("vo").checked = etat.vo;
  document.querySelectorAll("[data-vue]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.vue === etat.vue)));
  const salles = sallesTriees();
  if (!salles.length) {
    $("resume").textContent = "";
    $("programme").innerHTML = `<div class="carte invitation"><h2>Choisis d'abord tes salles</h2><p>Coche les cinémas de Paris où tu vas, et leurs séances s'afficheront ici, jour par jour.</p><a class="bouton" href="#salles">Choisir mes salles</a></div>`;
    return;
  }
  if (!sansCharger) {
    const n = ++demande;
    $("resume").textContent = "Chargement des séances…";
    try {
      const docs = await chargerSeances(salles, etat.jour);
      if (n !== demande) return;          // un autre jour a été choisi entre-temps
      docsDuJour = docs;
    } catch (e) {
      if (n !== demande) return;
      $("resume").textContent = "";
      $("programme").innerHTML = `<p class="vide">Impossible de lire les séances pour le moment. Vérifie ta connexion et recharge la page.</p>`;
      return;
    }
  }
  const auj = aujourdhui();
  const toutes = seancesAPlat(docsDuJour);
  const gardees = filtrerSeances(toutes, { vo: etat.vo, texte: etat.texteFilm, maintenant: etat.jour === auj ? maintenantMinutes() : null });
  const passees = etat.jour === auj ? filtrerSeances(toutes, { vo: etat.vo, texte: etat.texteFilm }).length - gardees.length : 0;
  const libelle = libelleJour(etat.jour, auj).long;
  const nbFilms = new Set(gardees.map(s => s.film)).size;
  $("resume").textContent = gardees.length
    ? `${libelle} : ${nbFilms} film${nbFilms > 1 ? "s" : ""}, ${gardees.length} séance${gardees.length > 1 ? "s" : ""} dans tes ${salles.length > 1 ? `${salles.length} salles` : "salle"}${passees ? ` (${passees} déjà commencée${passees > 1 ? "s" : ""}, masquée${passees > 1 ? "s" : ""})` : ""}.`
    : "";
  if (!gardees.length) {
    const pourquoi = etat.texteFilm ? `Aucun film ne correspond à « ${echapper(etat.texteFilm)} » ce jour-là.`
      : etat.vo && toutes.length ? "Aucune séance en VO ce jour-là dans tes salles."
      : passees ? "Les séances d'aujourd'hui sont terminées. Regarde demain !"
      : "Pas encore d'horaires pour ce jour-là dans tes salles. Les programmes de la semaine sortent le mardi.";
    $("programme").innerHTML = `<p class="vide">${pourquoi}</p>`;
    return;
  }
  $("programme").innerHTML = etat.vue === "film" ? vueParFilm(gardees, salles) : vueParSalle(gardees, salles);
}

function vueParFilm(seances, salles) {
  return parFilm(seances, salles).map(f => `
    <article class="film">
      ${affiche(f)}
      <div class="corps">
        <h3>${titreFilm(f)}</h3>
        <p class="meta">${metaFilm(f)}</p>
        ${f.cinemas.map(c => `<div class="ligne"><span class="lieu">${echapper(nomCinema(c.cinema))}</span>${horaires(c.seances)}</div>`).join("")}
      </div>
    </article>`).join("");
}
function vueParSalle(seances, salles) {
  return parCinema(seances, salles).map(c => {
    const cine = etat.parId.get(c.cinema);
    return `
    <section class="cinema">
      <h2>${echapper(nomCinema(c.cinema))} <small>${echapper(cine?.arrondissement ? libelleArrondissement(cine.arrondissement) : "")}</small></h2>
      ${c.films.length ? c.films.map(f => `
        <article class="film compact">
          <div class="corps">
            <h3>${titreFilm(f)}</h3>
            <p class="meta">${metaFilm(f)}</p>
            ${horaires(f.seances)}
          </div>
        </article>`).join("") : `<p class="vide petit">Pas de séance ce jour-là${etat.vo || etat.texteFilm ? " avec ces filtres" : ""}.</p>`}
    </section>`;
  }).join("");
}

// affiche réduite introuvable : l'affiche d'origine, sinon un cadre vide
$("programme").addEventListener("error", (ev) => {
  const img = ev.target;
  if (img.tagName !== "IMG") return;
  if (img.dataset.originale && img.src !== img.dataset.originale) img.src = img.dataset.originale;
  else img.replaceWith(Object.assign(document.createElement("div"), { className: "affiche" }));
}, true);

// ============================== démarrage ==============================
async function demarrer() {
  majCompteur();
  try {
    etat.cinemas = await chargerCinemas();
    etat.parId = new Map(etat.cinemas.map(c => [c.id, c]));
    // une salle retirée de la liste depuis la dernière visite est oubliée
    const avant = etat.salles.length;
    etat.salles = etat.salles.filter(id => etat.parId.has(id));
    if (etat.salles.length !== avant) enregistrerSalles();
    $("etat").textContent = "";
  } catch {
    $("etat").textContent = "Impossible de joindre la base pour le moment. Vérifie ta connexion et recharge la page.";
    return;
  }
  window.addEventListener("hashchange", afficherOnglet);
  afficherOnglet();
  const maj = await dernierReleve();
  if (maj) $("maj").textContent = `Horaires mis à jour le ${new Date(maj).toLocaleString("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" })}.`;
}
demarrer();
