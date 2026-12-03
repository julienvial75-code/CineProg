// Point d'entrée du site : choisir ses salles (#salles), dire quand on est libre (#dispos, étape 4), voir les séances (#seances)
// et les enchaîner (#enchainer, étape 6).
// Les salles choisies, les disponibilités et les préférences d'affichage restent dans le navigateur (aucun compte).
import { chargerCinemas, chargerSeances, dernierReleve, chargerTrajets } from "./donnees.js";
import { decoderTable, trajetsEntre, creerTableTrajets } from "./logique/trajets.js";
import { isoJour, JOURS } from "./logique/jours.js";
import { lireDispos, erreurDisponibilites } from "./logique/disponibilites.js";
import { lireEmpechements, erreurEmpechement, empechementsAVenir, quandEmpechement } from "./logique/empechements.js";
import { finSeance, plageSeance, enchainementsPossibles, programmesDuJour, seancesCompatibles, lireReglages, completerReglages, bornesAttente, memeSeance } from "./logique/enchainements.js";
import { lienReservation } from "./logique/reservation.js";
import {
  rechercherCinemas, parArrondissement, joursProposes, libelleJour, seancesAPlat, filtrerSeances, parFilm, parCinema,
  lireSalles, libelleArrondissement, raisonHorsCreneau,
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
  dispos: lireDispos(memoire.lire("dispos")),
  empechements: lireEmpechements(memoire.lire("empechements"), isoJour(new Date())),
  horsCreneaux: false,      // montrer aussi, barrées, les séances où l'on n'est pas libre
  jour: null,
  texteFilm: "",
  texteSalle: "",
  inactifs: false,
  cinemas: [],
  parId: new Map(),
  trajets: null,            // table des temps de trajet (decoderTable), chargée à la première ouverture de « Mes salles »
  reglages: lireReglages(memoire.lire("reglages")),      // attente minimale et maximale entre deux séances (étape 6)
  nbFilms: [2, 3].includes(Number(memoire.lire("nbFilms"))) ? Number(memoire.lire("nbFilms")) : 0,   // idées : le plus possible, 2 ou 3 films
  soirees: lireSoirees(memoire.lire("soirees")),         // séances enchaînées, par jour : { "AAAA-MM-JJ": [{ cinema, film, heure }] }
};
const enregistrerSalles = () => { memoire.ecrire("salles", JSON.stringify(etat.salles)); majCompteur(); };
// enchaînements composés sur la page « Enchaîner », gardés par jour (les jours passés sont oubliés)
function lireSoirees(texte) {
  try {
    const o = JSON.parse(texte || "{}"), auj = isoJour(new Date()), res = {};
    for (const [j, l] of Object.entries(o && typeof o === "object" ? o : {})) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(j) || j < auj || !Array.isArray(l)) continue;
      const ok = l.filter(x => x && typeof x.cinema === "string" && x.film != null && /^\d{2}:\d{2}$/.test(x.heure)).slice(0, 8)
        .map(x => ({ cinema: x.cinema, film: x.film, heure: x.heure }));
      if (ok.length) res[j] = ok;
    }
    return res;
  } catch { return {}; }
}
const majCompteur = () => { $("nb-salles").textContent = etat.salles.length ? String(etat.salles.length) : ""; };
const nomCinema = (id) => etat.parId.get(id)?.nom || id;
// les salles choisies, dans l'ordre alphabétique (ordre d'affichage des séances)
const sallesTriees = () => [...etat.salles].sort((a, b) => nomCinema(a).localeCompare(nomCinema(b), "fr"));

// ============================== navigation ==============================
function afficherOnglet() {
  let onglet = location.hash.slice(1);
  if (!["salles", "seances", "dispos", "enchainer"].includes(onglet)) onglet = etat.salles.length ? "seances" : "salles";
  for (const o of ["seances", "salles", "dispos", "enchainer"]) $(`vue-${o}`).hidden = onglet !== o;
  document.querySelectorAll("[data-onglet]").forEach(a => a.setAttribute("aria-current", a.dataset.onglet === onglet ? "page" : "false"));
  if (onglet === "salles") afficherSalles(); else if (onglet === "dispos") afficherDispos();
  else if (onglet === "enchainer") afficherEnchainer(); else afficherSeances();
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
  afficherTrajets();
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
  afficherTrajets();
});

// table des temps de trajet, lue une fois ; null si elle n'est pas encore calculée
async function tableTrajets() {
  if (!etat.trajets) {
    const doc = await chargerTrajets();
    if (doc?.cinemas?.length) etat.trajets = decoderTable(doc);
  }
  return etat.trajets;
}
// --- temps de trajet entre les salles choisies (étape 5) : les 5 plus proches de chacune ---
const VOISINS_MONTRES = 5;
async function afficherTrajets() {
  const bloc = $("trajets");
  if (etat.salles.length < 2) { bloc.hidden = true; return; }
  if (!(await tableTrajets())) { bloc.hidden = true; return; }
  const lignes = trajetsEntre(sallesTriees(), etat.trajets).filter(l => l.voisins.length);
  bloc.hidden = !lignes.length;
  $("liste-trajets").innerHTML = lignes.map(l => `
    <li><b>${echapper(nomCinema(l.id))}</b>
      <span>${l.voisins.slice(0, VOISINS_MONTRES).map(v => `${echapper(nomCinema(v.id))} <strong>${v.min} min</strong>`).join(" · ")}${l.voisins.length > VOISINS_MONTRES ? " · …" : ""}</span></li>`).join("");
}
$("cherche-salle").addEventListener("input", (ev) => { etat.texteSalle = ev.target.value; afficherSalles(); });
$("inactifs").addEventListener("change", (ev) => { etat.inactifs = ev.target.checked; afficherSalles(); });
$("effacer-salles").addEventListener("click", () => { etat.salles = []; enregistrerSalles(); afficherSalles(); });

// ============================== disponibilités ==============================
const aRegle = () => Object.keys(etat.dispos).length > 0 || etat.empechements.length > 0;
const messageForm = (id, texte, classe = "") => { const e = $(id); e.textContent = texte; e.className = `etat-form ${classe}`; };

function afficherDispos() {
  $("grille-dispos").innerHTML = JOURS.map(j => {
    const t = etat.dispos[j];
    return `<div class="ligne-dispo" data-jour="${j}">
      <label class="jour"><input type="checkbox" data-limite ${t ? "checked" : ""}> ${j}</label>
      <span class="plage" ${t ? "" : "hidden"}>de <input type="time" data-debut value="${t?.debut || "19:00"}" aria-label="${j} : début">
        à <input type="time" data-fin value="${t?.fin || "23:30"}" aria-label="${j} : fin"></span>
      <span class="libre" ${t ? "hidden" : ""}>libre toute la journée</span>
    </div>`;
  }).join("");
  messageForm("etat-dispos", "");
  if (!$("emp-date").value) $("emp-date").value = aujourdhui();
  $("emp-date").min = aujourdhui();
  dessinerEmpechements();
}
$("grille-dispos").addEventListener("change", (ev) => {
  const c = ev.target.closest("[data-limite]");
  if (c) {
    const l = c.closest(".ligne-dispo");
    l.querySelector(".plage").hidden = !c.checked;
    l.querySelector(".libre").hidden = c.checked;
  }
  messageForm("etat-dispos", "Pense à enregistrer.");
});
$("enregistrer-dispos").addEventListener("click", () => {
  const grille = {};
  for (const l of document.querySelectorAll(".ligne-dispo")) {
    if (!l.querySelector("[data-limite]").checked) continue;
    grille[l.dataset.jour] = { debut: l.querySelector("[data-debut]").value, fin: l.querySelector("[data-fin]").value };
  }
  const erreur = erreurDisponibilites(grille);
  if (erreur) return messageForm("etat-dispos", erreur, "erreur");
  etat.dispos = grille;
  memoire.ecrire("dispos", JSON.stringify(grille));
  messageForm("etat-dispos", Object.keys(grille).length ? "Enregistré : la page Séances ne garde que ces créneaux." : "Enregistré : libre tous les jours.", "ok");
});
$("effacer-dispos").addEventListener("click", () => {
  etat.dispos = {};
  memoire.ecrire("dispos", "{}");
  afficherDispos();
  messageForm("etat-dispos", "Enregistré : libre tous les jours.", "ok");
});

// indisponibilités : une fois (date) ou chaque semaine (jour)
$("emp-jour").innerHTML = JOURS.map(j => `<option value="${j}">${j}</option>`).join("");
let frequence = "une";
function dessinerEmpechements() {
  etat.empechements = empechementsAVenir(etat.empechements, aujourdhui());
  $("liste-empechements").innerHTML = etat.empechements.length ? etat.empechements.map(e => `
    <div class="empechement">
      <span><b>${echapper(e.nom)}</b><small>${echapper(quandEmpechement(e))}, de ${echapper(e.debut)} à ${echapper(e.fin)}</small></span>
      <button type="button" class="secondaire" data-supprimer="${echapper(e.id)}">Supprimer</button>
    </div>`).join("") : "";
}
const enregistrerEmpechements = () => memoire.ecrire("empechements", JSON.stringify(etat.empechements));
$("emp-frequence").addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-frequence]");
  if (!b) return;
  frequence = b.dataset.frequence;
  document.querySelectorAll("[data-frequence]").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
  $("emp-champ-date").hidden = frequence !== "une";
  $("emp-champ-jour").hidden = frequence === "une";
});
$("ajouter-empechement").addEventListener("click", () => {
  const saisie = { nom: $("emp-nom").value.replace(/\s+/g, " ").trim(), debut: $("emp-debut").value, fin: $("emp-fin").value,
    ...(frequence === "une" ? { date: $("emp-date").value } : { jour: $("emp-jour").value }) };
  const erreur = erreurEmpechement(saisie, aujourdhui());
  if (erreur) return messageForm("etat-empechement", erreur, "erreur");
  etat.empechements = empechementsAVenir([...etat.empechements, { id: `emp${Date.now().toString(36)}`, ...saisie }], aujourdhui());
  enregistrerEmpechements();
  dessinerEmpechements();
  $("emp-nom").value = "";
  messageForm("etat-empechement", `Ajouté : les séances pendant « ${saisie.nom} » sont retirées.`, "ok");
});
$("liste-empechements").addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-supprimer]");
  if (!b) return;
  etat.empechements = etat.empechements.filter(e => e.id !== b.dataset.supprimer);
  enregistrerEmpechements();
  dessinerEmpechements();
  messageForm("etat-empechement", "Supprimé.", "ok");
});

// ============================== séances ==============================
const maintenantMinutes = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const aujourdhui = () => isoJour(new Date());

function afficherJours(conteneur = "jours") {
  const auj = aujourdhui();
  const jours = joursProposes(auj);
  if (!etat.jour || etat.jour < auj) etat.jour = auj;
  $(conteneur).innerHTML = jours.map(j => `<button type="button" role="tab" data-jour="${j.iso}" aria-selected="${j.iso === etat.jour}" title="${echapper(j.long)}">${echapper(j.court)}</button>`).join("");
}
$("jours").addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-jour]");
  if (!b) return;
  etat.jour = b.dataset.jour;
  afficherSeances();
});
$("cherche-film").addEventListener("input", (ev) => { etat.texteFilm = ev.target.value; afficherSeances({ sansCharger: true }); });
$("hors-creneaux").addEventListener("change", (ev) => { etat.horsCreneaux = ev.target.checked; afficherSeances({ sansCharger: true }); });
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
// un horaire : lien vers la billetterie, version, format, avant-première ; fin du film au survol.
// Une séance hors de tes créneaux (montrée seulement à la demande) est barrée, avec la raison.
function horaire(s) {
  const fin = finSeance({ heure: s.heure, duree: s.duree });
  const lien = lienReservation(s);
  const etiquettes = [s.v, s.f, s.ap ? "Avant-première" : null].filter(Boolean);
  const raison = s.raison ? (s.raison.type === "empechement" ? `pendant « ${s.raison.texte} »` : s.raison.texte) : null;
  const titre = [raison ? `Pas dans tes créneaux : ${raison}` : null, s.n ? "Séance de nuit, après minuit" : null, fin ? `fin vers ${fin}` : "durée inconnue", lien ? "réserver sur le site de la salle" : null].filter(Boolean).join(" · ");
  const contenu = `<b>${echapper(s.heure)}</b>${etiquettes.map(e => `<i class="${e === "Avant-première" ? "ap" : ""}">${echapper(e)}</i>`).join("")}${s.raison ? `<i class="raison">${echapper(s.raison.type === "empechement" ? s.raison.texte : "pas libre")}</i>` : ""}`;
  const classes = `horaire ${s.n ? "nuit" : ""} ${s.raison ? "hors" : ""}`;
  return lien
    ? `<a class="${classes}" href="${echapper(lien)}" target="_blank" rel="noopener" title="${echapper(titre)}">${contenu}</a>`
    : `<span class="${classes}" title="${echapper(titre)}">${contenu}</span>`;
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
  const filtrees = filtrerSeances(toutes, { vo: etat.vo, texte: etat.texteFilm, maintenant: etat.jour === auj ? maintenantMinutes() : null });
  const passees = etat.jour === auj ? filtrerSeances(toutes, { vo: etat.vo, texte: etat.texteFilm }).length - filtrees.length : 0;
  // disponibilités : les séances hors créneaux sont retirées, ou montrées barrées si on le demande
  const creneaux = { dispos: etat.dispos, empechements: etat.empechements };
  const notees = filtrees.map(s => ({ ...s, raison: raisonHorsCreneau(s, creneaux) }));
  const nbHors = notees.filter(s => s.raison).length;
  const gardees = etat.horsCreneaux ? notees : notees.filter(s => !s.raison);
  $("bascule-creneaux").hidden = !aRegle();
  $("hors-creneaux").checked = etat.horsCreneaux;
  $("filtre-creneaux").hidden = !aRegle();
  $("filtre-creneaux").innerHTML = aRegle() ? `${nbHors
    ? `${nbHors} séance${nbHors > 1 ? "s" : ""} hors de tes créneaux ${etat.horsCreneaux ? `${nbHors > 1 ? "sont barrées" : "est barrée"}` : `${nbHors > 1 ? "sont masquées" : "est masquée"}`}.`
    : "Toutes les séances de ce jour tiennent dans tes créneaux."} <a href="#dispos">Mes dispos</a>` : "";
  const libelle = libelleJour(etat.jour, auj).long;
  const nbFilms = new Set(gardees.map(s => s.film)).size;
  $("resume").textContent = gardees.length
    ? `${libelle} : ${nbFilms} film${nbFilms > 1 ? "s" : ""}, ${gardees.length} séance${gardees.length > 1 ? "s" : ""} dans tes ${salles.length > 1 ? `${salles.length} salles` : "salle"}${passees ? ` (${passees} déjà commencée${passees > 1 ? "s" : ""}, masquée${passees > 1 ? "s" : ""})` : ""}.`
    : "";
  if (!gardees.length) {
    const pourquoi = etat.texteFilm ? `Aucun film ne correspond à « ${echapper(etat.texteFilm)} » ce jour-là.`
      : nbHors ? "Aucune séance ne tient dans tes créneaux ce jour-là. Coche « Quand je ne suis pas libre » pour les voir quand même."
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

// ============================== enchaînements (étape 6) ==============================
// Deux façons d'enchaîner les films d'un jour dans ses salles, en tenant compte des trajets, de l'attente acceptée
// (Mes règles) et des disponibilités :
//   - « Idées de programmes » : les meilleurs doubles, triples… programmes calculés d'office ;
//   - « Ma journée » : on part d'une séance, puis le site propose ce qui peut venir juste avant ou juste après.
// La journée composée reste dans le navigateur (clé cineprog.soirees) ; le calendrier viendra à l'étape 7.
const cleSeance = (s) => `${s.cinema}|${s.film}|${s.heure}`;
const enregistrerSoirees = () => memoire.ecrire("soirees", JSON.stringify(etat.soirees));
const texteAttente = (a) => a < 0 ? `arrivée pendant les pubs, ${-a} min après l'heure` : a === 0 ? "arrivée pile à l'heure" : `${a} min d'attente`;
const texteLien = (l) => `${l.trajet ? `${l.trajet} min de trajet · ` : "sur place · "}${texteAttente(l.attente)}`;
const debutFin = (s) => { const f = finSeance(s, etat.reglages); return `${echapper(s.heure)}${f ? `–${f}` : ""}`; };
const optionsEnch = () => ({ trajets: etat.trajets || creerTableTrajets(), reglages: etat.reglages, dispos: etat.dispos, empechements: etat.empechements });

function resumeReglages() {
  const b = bornesAttente(etat.reglages);
  return b.min > 0 ? `de ${b.min} à ${b.max} min d'attente entre deux films`
    : `jusqu'à ${b.max} min d'attente entre deux films${b.min < 0 ? ", arrivée pendant les pubs acceptée" : ""}`;
}
function afficherReglages() {
  const r = etat.reglages;
  $("attente-min").value = r.attenteMin; $("val-min").textContent = `${r.attenteMin} min`;
  $("attente-max").value = r.attenteMax; $("val-max").textContent = `${r.attenteMax} min`;
  $("pendant-pubs").checked = r.pendantPubs; $("pendant-pubs").disabled = r.attenteMin > 0;
  $("pendant-pubs").closest("label").classList.toggle("inactive", r.attenteMin > 0);
  $("resume-reglages").textContent = resumeReglages();
}
function changerReglages() {
  etat.reglages = completerReglages({ ...etat.reglages, attenteMin: Number($("attente-min").value),
    attenteMax: Number($("attente-max").value), pendantPubs: $("pendant-pubs").checked });
  memoire.ecrire("reglages", JSON.stringify({ attenteMin: etat.reglages.attenteMin, attenteMax: etat.reglages.attenteMax, pendantPubs: etat.reglages.pendantPubs }));
  afficherReglages();
  afficherEnchainer({ sansCharger: true });
}
for (const id of ["attente-min", "attente-max"]) $(id).addEventListener("input", changerReglages);
$("pendant-pubs").addEventListener("change", changerReglages);
$("nb-films").addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-nb]");
  if (!b) return;
  etat.nbFilms = Number(b.dataset.nb);
  memoire.ecrire("nbFilms", String(etat.nbFilms));
  afficherEnchainer({ sansCharger: true });
});
$("vo-ench").addEventListener("change", (ev) => { etat.vo = ev.target.checked; memoire.ecrire("vo", etat.vo ? "1" : "0"); afficherEnchainer({ sansCharger: true }); });
$("jours-ench").addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-jour]");
  if (!b) return;
  etat.jour = b.dataset.jour;
  afficherEnchainer();
});

let seancesEnch = [];        // séances du jour affiché, filtrées (VO, déjà commencées)
let toutesEnch = [];         // toutes les séances du jour affiché
let demandeEnch = 0;
// les séances de la journée composée, retrouvées dans le programme du jour (une séance disparue du programme est oubliée)
function chaineDuJour() {
  const l = (etat.soirees[etat.jour] || []).map(x => toutesEnch.find(s => cleSeance(s) === cleSeance(x))).filter(Boolean);
  return l.sort((a, b) => plageSeance(a).debut - plageSeance(b).debut);
}
function enregistrerChaine(chaine) {
  if (chaine.length) etat.soirees[etat.jour] = chaine.map(s => ({ cinema: s.cinema, film: s.film, heure: s.heure }));
  else delete etat.soirees[etat.jour];
  enregistrerSoirees();
}

async function afficherEnchainer({ sansCharger = false } = {}) {
  afficherJours("jours-ench");
  afficherReglages();
  $("vo-ench").checked = etat.vo;
  document.querySelectorAll("[data-nb]").forEach(b => b.setAttribute("aria-pressed", String(Number(b.dataset.nb) === etat.nbFilms)));
  const salles = sallesTriees();
  if (!salles.length) {
    $("resume-ench").textContent = ""; $("idees").innerHTML = ""; $("creneaux-ench").hidden = true;
    $("soiree").innerHTML = `<div class="carte invitation"><h2>Choisis d'abord tes salles</h2><p>Le site cherchera comment enchaîner leurs films, trajets compris.</p><a class="bouton" href="#salles">Choisir mes salles</a></div>`;
    return;
  }
  if (!sansCharger) {
    const n = ++demandeEnch;
    $("resume-ench").textContent = "Chargement des séances…";
    try {
      const [docs] = await Promise.all([chargerSeances(salles, etat.jour), tableTrajets()]);
      if (n !== demandeEnch) return;
      toutesEnch = seancesAPlat(docs);
    } catch {
      if (n !== demandeEnch) return;
      $("resume-ench").textContent = ""; $("idees").innerHTML = "";
      $("soiree").innerHTML = `<p class="vide">Impossible de lire les séances pour le moment. Vérifie ta connexion et recharge la page.</p>`;
      return;
    }
  }
  const auj = aujourdhui();
  seancesEnch = filtrerSeances(toutesEnch, { vo: etat.vo, maintenant: etat.jour === auj ? maintenantMinutes() : null });
  const compatibles = seancesCompatibles(seancesEnch, { dispos: etat.dispos, empechements: etat.empechements, reglages: etat.reglages });
  const nbHors = seancesEnch.length - compatibles.length;
  $("creneaux-ench").hidden = !nbHors;
  $("creneaux-ench").innerHTML = nbHors ? `${nbHors} séance${nbHors > 1 ? "s" : ""} hors de tes créneaux ${nbHors > 1 ? "sont écartées" : "est écartée"}. <a href="#dispos">Mes dispos</a>` : "";
  const sansTrajets = !etat.trajets && salles.length > 1;
  $("resume-ench").textContent = `${libelleJour(etat.jour, auj).long} : ${compatibles.length} séance${compatibles.length > 1 ? "s" : ""} possible${compatibles.length > 1 ? "s" : ""} dans tes ${salles.length > 1 ? `${salles.length} salles` : "salle"}.${sansTrajets ? " Temps de trajet indisponibles : seuls les enchaînements dans une même salle sont proposés." : ""}`;
  if (!compatibles.length) {
    $("idees").innerHTML = "";
    $("soiree").innerHTML = `<p class="vide">${seancesEnch.length ? "Aucune séance ne tient dans tes créneaux ce jour-là."
      : etat.vo && toutesEnch.length ? "Aucune séance en VO ce jour-là dans tes salles."
      : etat.jour === auj && toutesEnch.length ? "Les séances d'aujourd'hui sont terminées. Regarde demain !"
      : "Pas encore d'horaires pour ce jour-là dans tes salles. Les programmes de la semaine sortent le mardi."}</p>`;
    return;
  }
  const chaine = chaineDuJour();
  $("nb-films").hidden = chaine.length > 0;
  if (chaine.length) { $("idees").innerHTML = ""; dessinerChaine(chaine); }
  else { dessinerIdees(); dessinerDepart(compatibles); }
}

// --- idées de programmes ---
function dessinerIdees() {
  const idees = programmesDuJour(seancesEnch, { ...optionsEnch(), ...(etat.nbFilms ? { longueur: etat.nbFilms } : {}) });
  $("nb-films").hidden = false;
  $("idees").innerHTML = idees.length ? `
    <h2 class="titre-ench">Idées de programmes</h2>
    <p class="aide petit">${etat.nbFilms ? `${etat.nbFilms} films` : "Le plus de films possible"}, avec le moins d'attente et de trajet, en respectant tes règles et tes créneaux.</p>
    ${idees.map((p, i) => `
      <article class="carte programme">
        <header><b>${p.seances.length} films</b> <span>${echapper(p.seances[0].heure)} → ${finSeance(p.seances.at(-1), etat.reglages) || "?"}</span></header>
        <ol class="etapes">${p.seances.map((s, k) => `
          ${k ? `<li class="lien">${echapper(texteLien(p.liens[k - 1]))}</li>` : ""}
          <li class="etape"><span><b>${debutFin(s)}</b> ${echapper(s.titre)}${s.v ? ` <i>${echapper(s.v)}</i>` : ""}<small>${echapper(nomCinema(s.cinema))}</small></span></li>`).join("")}
        </ol>
        <button type="button" class="secondaire" data-programme="${i}">Choisir ce programme</button>
      </article>`).join("")}` : `<p class="vide petit">Aucun enchaînement${etat.nbFilms ? ` de ${etat.nbFilms} films` : ""} possible ce jour-là avec tes règles (${echapper(resumeReglages())}).</p>`;
  $("idees").dataset.programmes = JSON.stringify(idees.map(p => p.seances.map(cleSeance)));
}
$("idees").addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-programme]");
  if (!b) return;
  const cles = JSON.parse($("idees").dataset.programmes || "[]")[Number(b.dataset.programme)] || [];
  enregistrerChaine(cles.map(c => toutesEnch.find(s => cleSeance(s) === c)).filter(Boolean));
  afficherEnchainer({ sansCharger: true });
  $("soiree").scrollIntoView({ behavior: "smooth", block: "start" });
});

// --- composer sa journée : choix du premier film ---
function dessinerDepart(compatibles) {
  $("soiree").innerHTML = `
    <h2 class="titre-ench">Ou compose ta journée</h2>
    <p class="aide petit">Choisis une séance : le site te proposera les films à voir juste avant ou juste après, trajet compris.</p>
    ${parFilm(compatibles, sallesTriees()).map(f => `
      <article class="film compact">
        <div class="corps">
          <h3>${echapper(f.titre)}</h3>
          <p class="meta">${metaFilm(f)}</p>
          ${f.cinemas.map(c => `<div class="ligne"><span class="lieu">${echapper(nomCinema(c.cinema))}</span><div class="horaires">${c.seances.map(s =>
            `<button type="button" class="horaire choix" data-ajouter="${echapper(cleSeance(s))}" title="${echapper(finSeance(s) ? `fin vers ${finSeance(s)}` : "durée inconnue")}"><b>${echapper(s.heure)}</b>${s.v ? `<i>${echapper(s.v)}</i>` : ""}</button>`).join("")}</div></div>`).join("")}
        </div>
      </article>`).join("")}`;
}

// --- la journée composée et ce qui peut s'y ajouter ---
function candidats(liste, ou) {
  if (!liste.length) return "";
  let cinema = null;
  return liste.map(o => {
    const titre = o.cinema !== cinema ? `<h4 class="salle-ench">${o.trajet === 0 ? "Sur place" : `${echapper(nomCinema(o.cinema))} · ${o.trajet} min de trajet`}</h4>` : "";
    cinema = o.cinema;
    const fin = finSeance(o, etat.reglages);
    return `${titre}<button type="button" class="candidat" data-ajouter="${echapper(cleSeance(o))}" data-ou="${ou}">
      <b>${echapper(o.heure)}</b> <span class="t">${echapper(o.titre)}${o.v ? ` <i>${echapper(o.v)}</i>` : ""}</span>
      <small>${ou === "apres" ? texteAttente(o.attente) : `${o.attente < 0 ? `tu arrives ${-o.attente} min après l'heure` : `${o.attente} min d'attente ensuite`}`} · ${fin ? `fin vers ${fin}` : "durée inconnue, comptée 2 h"}</small>
    </button>`;
  }).join("");
}
function dessinerChaine(chaine) {
  const opts = { ...optionsEnch(), choisies: chaine };
  const premier = chaine[0], dernier = chaine.at(-1);
  const apres = enchainementsPossibles(dernier, seancesEnch, { ...opts, sens: "apres" });
  const avant = enchainementsPossibles(premier, seancesEnch, { ...opts, sens: "avant" });
  const etapes = chaine.map((s, k) => {
    let lien = "";
    if (k) {
      const p = chaine[k - 1], trajet = (etat.trajets || creerTableTrajets()).tempsTrajet(p.cinema, s.cinema);
      const attente = plageSeance(s).debut - plageSeance(p, etat.reglages).fin - (trajet ?? 0);
      lien = `<li class="lien">${trajet == null ? "trajet inconnu" : echapper(texteLien({ trajet, attente }))}</li>`;
    }
    const resa = lienReservation(s);
    return `${lien}<li class="etape"><span><b>${debutFin(s)}</b> ${echapper(s.titre)}${s.v ? ` <i>${echapper(s.v)}</i>` : ""}<small>${echapper(nomCinema(s.cinema))}</small></span>
      <span class="actions-etape">${resa ? `<a class="secondaire petit" href="${echapper(resa)}" target="_blank" rel="noopener">Réserver ↗</a>` : ""}
      ${k === 0 || k === chaine.length - 1 ? `<button type="button" class="secondaire petit" data-retirer="${echapper(cleSeance(s))}" aria-label="Retirer ${echapper(s.titre)}">Retirer</button>` : ""}</span></li>`;
  }).join("");
  const finDernier = finSeance(dernier, etat.reglages);
  $("soiree").innerHTML = `
    <div class="carte journee">
      <h2>Ma journée · ${chaine.length} film${chaine.length > 1 ? "s" : ""}</h2>
      <ol class="etapes">${etapes}</ol>
      ${chaine.length > 1 ? `<p class="aide petit">Réserve dans l'ordre de la journée, en commençant par la séance qui risque d'être complète. Vérifie toujours les horaires sur le site de la salle.</p>` : ""}
      <div class="actions"><button type="button" class="secondaire" id="effacer-journee">Tout effacer</button></div>
    </div>
    <h3 class="titre-ench">Après <i>${echapper(dernier.titre)}</i>${finDernier ? ` (fin vers ${finDernier})` : ""}</h3>
    ${apres.length ? `<div class="candidats">${candidats(apres, "apres")}</div>`
      : `<p class="vide petit">Rien à enchaîner après ce film avec tes règles. Tu peux allonger l'attente maximale dans « Mes règles ».</p>`}
    ${avant.length ? `<details class="avant-ench"><summary>Voir aussi ce qui finit à temps avant <i>${echapper(premier.titre)}</i> (${avant.length})</summary>
      <div class="candidats">${candidats(avant, "avant")}</div></details>` : ""}`;
}
$("soiree").addEventListener("click", (ev) => {
  const ajout = ev.target.closest("[data-ajouter]");
  const retrait = ev.target.closest("[data-retirer]");
  if (ev.target.closest("#effacer-journee")) enregistrerChaine([]);
  else if (ajout) {
    const s = seancesEnch.find(x => cleSeance(x) === ajout.dataset.ajouter);
    if (!s) return;
    const chaine = chaineDuJour();
    if (!chaine.some(x => memeSeance(x, s))) enregistrerChaine([...chaine, s]);
  } else if (retrait) enregistrerChaine(chaineDuJour().filter(x => cleSeance(x) !== retrait.dataset.retirer));
  else return;
  afficherEnchainer({ sansCharger: true });
});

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
