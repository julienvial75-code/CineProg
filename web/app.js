// Point d'entrée du site : choisir ses salles (#salles), dire quand on est libre (#dispos, étape 4), voir les séances et
// composer sa journée en les enchaînant (#seances, étapes 3 et 6), la retrouver sur un calendrier (#calendrier, étape 7).
// Les salles choisies, les disponibilités et les préférences d'affichage restent dans le navigateur (aucun compte).
import { chargerVilles, chargerCinemas, chargerSeances, chargerTous, dernierReleve, chargerTrajets, chargerDoubles, semaineComplete, chargerIndexFilms, etatReleve, chargerNouveautes } from "./donnees.js";
import { aMontrer, nouveautesDeMesSalles } from "./logique/nouveautes.js";
import { indexValide, seancesParJour, joursAvecSeances, jourAffiche } from "./logique/index-films.js";
import { decoderTable, trajetsEntre, creerTableTrajets, ajusterTable, lireTrajetsPerso, corrigerTrajet, clePaire, MARGE_TRAJET } from "./logique/trajets.js";
import { isoJour, JOURS, plusJours, versHeure } from "./logique/jours.js";
import { lireDispos, erreurDisponibilites } from "./logique/disponibilites.js";
import { lireEmpechements, erreurEmpechement, empechementsAVenir, quandEmpechement } from "./logique/empechements.js";
import { finSeance, plageSeance, enchainementsPossibles, programmesDuJour, seancesCompatibles, lireReglages, completerReglages, bornesAttente, memeSeance, verifierSeance } from "./logique/enchainements.js";
import { lireVus, idsVus, marquerVu, retirerVu, oublierHorsProgramme, GRACE, GRACE_VILLES } from "./logique/vus.js";
import { lienReservation } from "./logique/reservation.js";
import { CLES, clesCopiees, fusionner, exportDonnees } from "./logique/synchro.js";
import { lireEpingles, versEpingle, cleEpingle, estEpinglee, basculerEpingle, filmsProgrammesAilleurs, nbAVenir, seancesDuJour, semainesCalendrier, fichierIcs, MAX_PAR_JOUR } from "./logique/calendrier.js";
import {
  rechercherCinemas, parArrondissement, joursProposes, libelleJour, finProgrammeComplet, HORIZON_JOURS, seancesAPlat, filtrerSeances, parFilm, parCinema,
  lireSalles, lieuCinema, raisonHorsCreneau, cinemasCherches, nomCourt, simplifier,
} from "./logique/programme.js";
import { parRubrique, rubriqueFilm } from "./logique/rubriques.js";
import { programmerSemaine, PREFERENCES, CONDITIONS, MODES_REPARTITION, lireReglagesProgrammation, basculerPreference, reglerPreference, monterPreference, conditionValide, conditionsUtiles } from "./logique/programmation.js";
import { semainesProposees, semaineParDefaut, filmsDeLaSemaine, lireEnvies, basculerEnvie, enviesActives, lireRythme, rythmeDeLaSemaine, semaineModifiee, changerRythme, revenirALaBase, garderCommeBase, RYTHME_MAX } from "./logique/semaine.js";
import { installerChoixDecor, appliquerDecor } from "./decor.js";
import { poserCitation } from "./citations.js";
import { VILLE, cleVille, allerAVille } from "./ville.js";
import { idVille, lireCommunes } from "./logique/villes.js";

const $ = (id) => document.getElementById(id);
const echapper = (t) => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// --- préférences gardées dans le navigateur (navigation privée : gardées le temps de la visite) ---
// Chaque écriture note sa date (cineprog._dates) : avec un compte, la modification la plus récente gagne (logique/synchro.js).
const memoire = {
  lire(cle) { try { return localStorage.getItem(`cineprog.${cleVille(cle)}`); } catch { return null; } },
  ecrire(cle, v, { date = Date.now(), copier = true } = {}) {
    try {
      localStorage.setItem(`cineprog.${cleVille(cle)}`, v);
      if (CLES.includes(cle)) {
        const dates = lireDates();
        dates[cleVille(cle)] = date;
        localStorage.setItem("cineprog._dates", JSON.stringify(dates));
      }
    } catch {}
    if (copier && CLES.includes(cle)) programmerCopie();
  },
};
const compte = {
  module: null,             // compte.js, chargé à la demande
  utilisateur: null,        // { uid, email, nom } une fois connecté
  etat: "",                 // dernier message (« Réglages à jour à 21:04 »…)
  minuteur: null,
  pret: false,              // fusion faite : les modifications peuvent partir vers le compte
  admin: false,             // MatchCut France : ce compte peut ajouter et retirer des villes
  confirmer: false,         // premier clic sur « Supprimer mon compte » fait
};
function lireDates() { try { return JSON.parse(localStorage.getItem("cineprog._dates") || "{}") || {}; } catch { return {}; } }
// Films vus ou écartés (logique/vus.js). Une liste d'avant le 8 déc. 2026 (entrées sans date) est datée du jour et
// réécrite une fois, sans changer la date de la clé : elle ne prend pas le pas sur celle du compte.
function lireListe(cle) {
  const texte = memoire.lire(cle), liste = lireVus(texte, isoJour(new Date()));
  if (texte && JSON.stringify(liste) !== texte) memoire.ecrire(cle, JSON.stringify(liste), { date: lireDates()[cleVille(cle)] || Date.now() });
  return liste;
}
const etat = {
  salles: lireSalles(memoire.lire("salles")),
  vue: memoire.lire("vue") === "salle" ? "salle" : "film",
  vo: memoire.lire("vo") === "1",
  // « Tous les cinémas » : les séances de toutes les salles relevées, pas seulement celles choisies. Gardée dans ce navigateur
  // (pas dans le compte : les règles de la base n'acceptent que les clés de CLES).
  tous: memoire.lire("tous") === "1",
  dispos: lireDispos(memoire.lire("dispos")),
  empechements: lireEmpechements(memoire.lire("empechements"), isoJour(new Date())),
  // « Seulement quand je suis libre » : décochée (par défaut), toutes les séances restent, barrées avec la raison quand on
  // n'est pas libre ; cochée, ces séances sont masquées. Gardée dans ce navigateur, comme « Tous les cinémas ».
  libre: memoire.lire("libre") === "1",
  // cinémas masqués depuis la barre des pastilles (vue Par salle) : leurs séances ne sont plus montrées dans cette vue.
  // Gardés dans ce navigateur, comme « Tous les cinémas » (demande de Julien, 11 décembre 2026).
  sallesMasquees: new Set(lireSalles(memoire.lire("salles-masquees"))),
  jour: null,
  texteFilm: "",
  texteSalle: "",
  inactifs: false,
  cinemas: [],
  parId: new Map(),
  trajets: null,            // table des temps de trajet utilisée partout : calcul + marge, sauf temps corrigés (ajusterTable)
  trajetsCalcul: null,      // table du calcul mensuel telle que lue dans la base (decoderTable), lue une fois
  trajetsPerso: {},         // temps corrigés à la main { "A↔B": minutes }
  reglages: lireReglages(memoire.lire("reglages")),      // attente minimale et maximale entre deux séances (étape 6)
  nbFilms: [2, 3].includes(Number(memoire.lire("nbFilms"))) ? Number(memoire.lire("nbFilms")) : 0,   // idées : le plus possible, 2 ou 3 films
  // séances épinglées sur le calendrier (étape 7), par jour : { "AAAA-MM-JJ": [{ cinema, film, heure, titre, duree, v, f, n, r }] }.
  // Clé « soirees » : celle des journées composées de l'étape 6, qui deviennent les séances épinglées de ces jours-là.
  soirees: lireEpingles(memoire.lire("soirees"), isoJour(new Date())),
  vus: lireListe("vus"),            // films déjà vus, masqués partout tant qu'ils sont au programme (logique/vus.js)
  ecartes: lireListe("ecartes"),    // films qui ne m'intéressent pas : même format et même règle que les vus
  // page « Ma semaine » : films cochés pour chaque semaine de cinéma (logique/semaine.js), et la semaine affichée (son mercredi)
  envies: lireEnvies(memoire.lire("envies"), isoJour(new Date())),
  rythme: lireRythme(memoire.lire("rythme"), isoJour(new Date())),   // nombre maximum de films par jour (réglage de base, semaines)
  programmation: lireReglagesProgrammation(memoire.lire("programmation")),   // préférences et conditions de la Programmation automatique
  semaine: null,
  semaineChoisie: false,    // vrai quand on a touché « Cette semaine » / « Semaine suivante »
  texteSemaine: "",
  revoir: false,            // « Revoir les films masqués » : ne plus masquer les films vus, écartés ni ceux programmés un autre jour
  plusIdees: false,         // montrer toutes les idées de programmes, pas seulement les 2 premières
};
// relit les réglages du navigateur (après les avoir récupérés du compte)
function rechargerEtat() {
  const auj = isoJour(new Date());
  etat.salles = lireSalles(memoire.lire("salles")).filter(id => !etat.parId.size || etat.parId.has(id));
  etat.vue = memoire.lire("vue") === "salle" ? "salle" : "film";
  etat.vo = memoire.lire("vo") === "1";
  etat.dispos = lireDispos(memoire.lire("dispos"));
  etat.empechements = lireEmpechements(memoire.lire("empechements"), auj);
  etat.reglages = lireReglages(memoire.lire("reglages"));
  etat.nbFilms = [2, 3].includes(Number(memoire.lire("nbFilms"))) ? Number(memoire.lire("nbFilms")) : 0;
  etat.soirees = lireEpingles(memoire.lire("soirees"), auj);
  etat.vus = lireListe("vus");
  etat.ecartes = lireListe("ecartes");
  etat.envies = lireEnvies(memoire.lire("envies"), auj);
  etat.rythme = lireRythme(memoire.lire("rythme"), auj);
  etat.programmation = lireReglagesProgrammation(memoire.lire("programmation"));
  etat.trajetsPerso = lireTrajetsPerso(memoire.lire("trajetsPerso"));
  etat.trajets = null;
  appliquerDecor(memoire.lire("decor"));
}
const enregistrerSalles = () => { memoire.ecrire("salles", JSON.stringify(etat.salles)); majCompteur(); };
const majCompteur = () => {
  $("nb-salles").textContent = etat.salles.length ? String(etat.salles.length) : "";
  const n = nbAVenir(etat.soirees, isoJour(new Date()));
  $("nb-epingles").textContent = n ? String(n) : "";
};
let nomVille = "Paris";     // MatchCut France : la ville affichée (installerVilles)
const nomCinema = (id) => etat.parId.get(id)?.nom || id;
// les salles choisies, dans l'ordre alphabétique (ordre d'affichage des séances)
const sallesTriees = () => [...etat.salles].sort((a, b) => nomCinema(a).localeCompare(nomCinema(b), "fr"));
// Cinémas nommés dans le champ de recherche de la page Séances (« Champo », « max linder ») : leurs séances s'affichent, même
// hors de tes salles (logique/programme.js, cinemasCherches). Mémorisé par texte : appelé pour chaque jour de la barre.
let cacheCherches = { texte: null, n: 0, ids: new Set() };
function cinemasDuTexte() {
  if (cacheCherches.texte !== etat.texteFilm || cacheCherches.n !== etat.cinemas.length) {
    const choisies = new Set(etat.salles);
    const ids = cinemasCherches(etat.cinemas.filter(c => c.actif || choisies.has(c.id)), etat.texteFilm);
    cacheCherches = { texte: etat.texteFilm, n: etat.cinemas.length, ids: new Set(ids) };
  }
  return cacheCherches.ids;
}
// cinémas nommés qui ne sont pas dans tes salles : leurs séances sont à lire en plus
const cinemasEnPlus = () => [...cinemasDuTexte()].filter(id => !etat.salles.includes(id));

// ============================== navigation ==============================
// Décor du site choisi par l'utilisateur (decor.js), le même sur toutes les pages ; il suit le compte comme les autres réglages.
installerChoixDecor({ lire: () => memoire.lire("decor"), ecrire: (v) => memoire.ecrire("decor", v) });
function afficherOnglet() {
  let onglet = location.hash.slice(1);
  if (onglet === "enchainer") { history.replaceState(null, "", "#seances"); onglet = "seances"; }   // ancienne page, réunie à Séances
  const onglets = ["seances", "semaine", "salles", "dispos", "calendrier", "compte", ...(VILLE && compte.admin ? ["villes"] : [])];
  if (!onglets.includes(onglet)) onglet = etat.salles.length ? "seances" : "salles";
  $("vue-villes").hidden = true;
  for (const o of onglets) $(`vue-${o}`).hidden = onglet !== o;
  if (onglet !== "seances") fermerPanneau();
  document.body.classList.toggle("large", onglet === "calendrier");
  document.querySelectorAll("[data-onglet]").forEach(a => a.setAttribute("aria-current", a.dataset.onglet === onglet ? "page" : "false"));
  poserCitation();   // citation de film sous le titre de la page, accordée au décor (citations.js, reprise d'Oner)
  if (onglet === "salles") afficherSalles(); else if (onglet === "dispos") afficherDispos();
  else if (onglet === "calendrier") afficherCalendrier();
  else if (onglet === "semaine") afficherSemaine();
  else if (onglet === "villes") afficherVilles();
  else if (onglet === "compte") afficherCompte(); else afficherSeances();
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
      <legend>${echapper(g.arrondissement ? `${nomVille} ${g.libelle}` : g.libelle)}</legend>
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
    if (!etat.trajetsCalcul) {
      const doc = await chargerTrajets();
      if (doc?.cinemas?.length) etat.trajetsCalcul = decoderTable(doc);
    }
    if (etat.trajetsCalcul) etat.trajets = ajusterTable(etat.trajetsCalcul, { perso: etat.trajetsPerso });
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
  const t = etat.trajets;
  $("liste-trajets").innerHTML = lignes.map(l => `
    <li><b>${echapper(nomCinema(l.id))}</b>
      <span>${l.voisins.slice(0, VOISINS_MONTRES).map(v => `${echapper(nomCinema(v.id))} <strong>${v.min} min${t.corrige(l.id, v.id) ? " ✎" : ""}</strong>`).join(" · ")}${l.voisins.length > VOISINS_MONTRES ? " · …" : ""}</span></li>`).join("");
  // corriger un trajet soi-même
  const options = sallesTriees().map(id => `<option value="${echapper(id)}">${echapper(nomCinema(id))}</option>`).join("");
  for (const id of ["trajet-de", "trajet-a"]) {
    const sel = $(id), avant = sel.value;
    sel.innerHTML = options;
    if (avant && etat.salles.includes(avant)) sel.value = avant;
  }
  if ($("trajet-de").value === $("trajet-a").value && etat.salles.length > 1) $("trajet-a").selectedIndex = $("trajet-de").selectedIndex ? 0 : 1;
  proposerTempsTrajet();
  const corriges = Object.entries(etat.trajetsPerso).map(([k, v]) => [...k.split("↔"), v]);
  $("trajets-corriges").innerHTML = corriges.map(([a, b, v]) => {
    const c = t.calcule(a, b);
    return `<li><span class="paire">${echapper(nomCinema(a))} ↔ ${echapper(nomCinema(b))} : <strong>${v} min</strong>${c != null ? ` <small>(calcul : ${c + MARGE_TRAJET} min)</small>` : ""}</span>
      <button type="button" class="fermer" data-oublier-trajet="${echapper(`${a}↔${b}`)}" aria-label="Revenir au temps calculé">✕</button></li>`;
  }).join("");
  $("trajets-corriges").hidden = !corriges.length;
}
// le champ « minutes » montre le temps retenu pour la paire choisie
function proposerTempsTrajet() {
  const a = $("trajet-de").value, b = $("trajet-a").value;
  const v = a && b && a !== b ? etat.trajets?.tempsTrajet(a, b) : null;
  $("trajet-min").value = v ?? "";
}
function changerTrajetsPerso(perso) {
  etat.trajetsPerso = perso;
  memoire.ecrire("trajetsPerso", JSON.stringify(perso));
  if (etat.trajetsCalcul) etat.trajets = ajusterTable(etat.trajetsCalcul, { perso });
  afficherTrajets();
}
$("trajet-de").addEventListener("change", proposerTempsTrajet);
$("trajet-a").addEventListener("change", proposerTempsTrajet);
$("corriger-trajet").addEventListener("submit", (ev) => {
  ev.preventDefault();
  const a = $("trajet-de").value, b = $("trajet-a").value, v = $("trajet-min").value;
  if (!a || !b || a === b || v === "" || !Number.isFinite(Number(v))) return;
  changerTrajetsPerso(corrigerTrajet(etat.trajetsPerso, a, b, Number(v)));
});
$("trajets-corriges").addEventListener("click", (ev) => {
  const x = ev.target.closest("[data-oublier-trajet]");
  if (!x) return;
  const [a, b] = x.dataset.oublierTrajet.split("↔");
  changerTrajetsPerso(corrigerTrajet(etat.trajetsPerso, a, b, null));
});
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

// ============================== séances et journée (Séances et Enchaîner réunis) ==============================
// Une seule page pour le jour choisi :
//   - en haut, « Ma journée » : les séances épinglées ce jour-là (elles vont sur le calendrier), dans l'ordre, avec le trajet
//     et l'attente entre deux films, un bouton Réserver facultatif, puis ce qui peut venir juste après (ou juste avant) ;
//     tant que la journée est vide, des idées de programmes calculées d'office ;
//   - en dessous, toutes les séances (par film ou par salle) : toucher un horaire l'ajoute à la journée ou l'en retire.
// Les films déjà vus, ceux qui ne m'intéressent pas (logique/vus.js) et ceux déjà programmés un autre jour
// (logique/calendrier.js) sont masqués partout, sauf quand « Revoir les films masqués » est coché.
const maintenantMinutes = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const aujourdhui = () => isoJour(new Date());
const cleSeance = (s) => `${s.cinema}|${s.film}|${s.heure}`;
const enregistrerSoirees = () => { memoire.ecrire("soirees", JSON.stringify(etat.soirees)); majCompteur(); };
// les scénarios déjà calculés (page Programmer) et le bandeau « Quoi de neuf » suivent : un film masqué ou remis les change
function filmsEcartesChanges() {
  if (scenarios) { scenarios = null; dessinerScenarios(); }
  majBandeauxNouveautes();
}
const enregistrerVus = () => { memoire.ecrire("vus", JSON.stringify(etat.vus)); filmsEcartesChanges(); };
const enregistrerEcartes = () => { memoire.ecrire("ecartes", JSON.stringify(etat.ecartes)); filmsEcartesChanges(); };
// Pourquoi une séance ne tient pas avec une autre de la journée (résultat « conflit » de verifierSeance) :
// { court } sur le bouton de l'horaire, { long } au survol et dans l'alerte du panneau.
function motifConflit(c) {
  const t = c.avec?.titre || "une séance de ta journée", h = c.avec?.heure ? ` (${c.avec.heure})` : "";
  if (c.cause === "trajet") return { court: `pas le temps ${c.apres ? "après" : "avant"} ${t}`,
    long: `pas le temps ${c.apres ? "après" : "avant"} ${t}${h} : ${c.trajet} min de trajet, arrivée ${-c.ecart} min après l'heure de la séance` };
  return { court: `pendant ${t}`, long: `chevauche ${t}${h}` };
}
const texteAttente = (a) => a < 0 ? `arrivée pendant les pubs, ${-a} min après l'heure` : a === 0 ? "arrivée pile à l'heure" : `${a} min d'attente`;
const texteLien = (l) => `${l.trajet ? `${l.trajet} min de trajet · ` : "sur place · "}${texteAttente(l.attente)}`;
const debutFin = (s) => { const f = finSeance(s, etat.reglages); return `${echapper(s.heure)}${f ? `–${f}` : ""}`; };
const programmesAilleurs = (jour = etat.jour) => filmsProgrammesAilleurs(etat.soirees, jour);
// les films à masquer ce jour-là (identifiants en texte) : déjà vus, qui ne m'intéressent pas, ou déjà programmés un autre
// jour ; aucun avec « Revoir »
function idsMasques(jour = etat.jour) {
  if (etat.revoir) return new Set();
  const ids = filmsEcartes();
  for (const f of programmesAilleurs(jour).keys()) ids.add(f);
  return ids;
}
const filmsMasquesDuJour = () => { const ids = idsMasques(); return new Set(toutes.filter(s => ids.has(String(s.film))).map(s => s.film)); };
// les créneaux qui limitent les propositions : seulement quand « Seulement quand je suis libre » est cochée, comme pour la
// liste ; décochée, tout est proposé et les séances où l'on n'est pas libre portent leur raison (raisonPasLibre)
const creneauxProposes = () => etat.libre ? { dispos: etat.dispos, empechements: etat.empechements } : { dispos: null, empechements: [] };
// « pas libre », ou le nom de l'empêchement, pour une séance proposée hors des créneaux (case décochée) ; rien sinon
function raisonPasLibre(s) {
  if (etat.libre || !aRegle()) return "";
  const r = raisonHorsCreneau(s, { dispos: etat.dispos, empechements: etat.empechements });
  return r ? `<i class="raison">${echapper(r.type === "empechement" ? r.texte : "pas libre")}</i>` : "";
}
const optionsEnch = () => ({ trajets: etat.trajets || creerTableTrajets(), reglages: etat.reglages, ...creneauxProposes(), exclure: filmsMasquesDuJour() });

// Les jours : aujourd'hui et les 4 semaines suivantes. Un repère « semaine du … » ouvre chaque semaine de cinéma (mercredi) ;
// les jours d'après le programme complet (publié le mardi) sont en pointillés : seules les séances déjà annoncées y figurent.
let semaineCompletePubliee = null;      // mercredi de la semaine du dernier passage complet (etat/releve), lu au démarrage
const finComplet = () => finProgrammeComplet(aujourdhui(), semaineCompletePubliee);
// mercredi qui ouvre la semaine de cinéma d'un jour
const mercrediDe = (iso) => plusJours(iso, -((new Date(iso + "T12:00:00").getDay() - 3 + 7) % 7));

// La barre ne garde que les jours où les filtres de la liste laissent au moins une séance (salles choisies ou « Tous les
// cinémas », recherche, « VO seulement », « Seulement quand je suis libre », films vus ou programmés un autre jour, séances déjà
// commencées) ; un jour revient dès qu'un changement de filtre y fait réapparaître une séance. Les séances de tous les jours
// viennent de l'index etat/films (web/logique/index-films.js) : une lecture par visite, jamais une par jour ni par salle.
// Sans index (pas encore écrit, base injoignable), la barre garde tous les jours.
let seancesIndex = null;           // Map jour → séances à plat, tirée de l'index
let jourVoulu = null;              // le dernier jour touché : on y revient dès qu'il a de nouveau des séances
let jourImpose = false;            // jourVoulu vient du Calendrier (« Compléter la journée ») : on le garde même vide
let indexDemande = false;
function lireIndexFilms() {
  if (indexDemande) return;
  indexDemande = true;
  chargerIndexFilms().then(i => {
    if (!indexValide(i)) return;
    seancesIndex = seancesParJour(i);
    oublierFilmsPartis(i);
    afficherSeances({ sansCharger: true });
  });
}
// Un « Déjà vu » ou un « Pas pour moi » ne vaut que tant que le film est au programme (logique/vus.js) : à chaque visite,
// les films qui n'ont plus aucune séance dans l'index sont effacés des deux listes. Rien n'est écrit si rien ne change.
// Un index presque vide (relevé en panne) n'efface rien.
function oublierFilmsPartis(index) {
  if ((index.films || []).length < 5) return;
  const auProgramme = new Set(index.films.map(f => String(f.id))), auj = aujourdhui(), grace = VILLE ? GRACE_VILLES : GRACE;
  const vus = oublierHorsProgramme(etat.vus, auProgramme, auj, grace);
  if (vus !== etat.vus) { etat.vus = vus; enregistrerVus(); }
  const ecartes = oublierHorsProgramme(etat.ecartes, auProgramme, auj, grace);
  if (ecartes !== etat.ecartes) { etat.ecartes = ecartes; enregistrerEcartes(); }
}
// Séances d'un jour qui passent les mêmes filtres que la liste (afficherSeances) : séances « gardées ».
function seancesGardees(seances, jour) {
  const masques = idsMasques(jour);
  const choisies = etat.tous ? null : new Set([...etat.salles, ...cinemasDuTexte()]);
  const l = seances.filter(s => (!choisies || choisies.has(s.cinema)) && !masques.has(String(s.film)));
  const filtrees = filtrerSeances(l, { vo: etat.vo, doublesConnus: doublesParis, texte: etat.texteFilm, cinemas: cinemasDuTexte(), maintenant: jour === aujourdhui() ? maintenantMinutes() : null });
  if (!etat.libre) return filtrees;
  const creneaux = { dispos: etat.dispos, empechements: etat.empechements };
  return filtrees.filter(s => !raisonHorsCreneau(s, creneaux));
}
const filtresActifs = () => [etat.texteFilm.trim() && "la recherche", etat.vo && "« VO seulement »", !etat.tous && "tes salles",
  !etat.revoir && etat.vus.length && "les films déjà vus", !etat.revoir && etat.ecartes.length && "les films qui ne t'intéressent pas", aRegle() && etat.libre && "tes créneaux"].filter(Boolean);

// Renvoie true si le jour affiché a changé (le jour choisi n'a plus de séance avec ces filtres, ou en a de nouveau).
function afficherJours() {
  const auj = aujourdhui();
  const avant = etat.jour;
  jourVoulu ||= etat.jour || auj;
  if (jourVoulu < auj || jourVoulu > plusJours(auj, HORIZON_JOURS)) { jourVoulu = auj; jourImpose = false; }
  const tous = joursProposes(auj);
  const restants = seancesIndex ? joursAvecSeances(seancesIndex, tous.map(j => j.iso), seancesGardees) : null;
  etat.jour = restants ? jourAffiche(jourVoulu, restants, { impose: jourImpose }) : jourVoulu;
  // le jour affiché est toujours dans la barre : aucun jour ne reste, ou jour imposé par le Calendrier sans séance avec ces filtres
  const proposes = restants ? tous.filter(j => restants.has(j.iso) || j.iso === etat.jour) : tous;
  const fin = finComplet(), bande = $("jours");
  const defile = bande.scrollLeft, premiere = !bande.childElementCount;
  bande.innerHTML = proposes.map((j, i) => {
    // un repère « 9 déc. » ouvre chaque semaine de cinéma (le mercredi), aussi quand des jours sont masqués
    const merc = mercrediDe(j.iso), d = new Date(merc + "T12:00:00");
    const repere = i > 0 && merc !== mercrediDe(proposes[i - 1].iso) ? `<span class="repere-semaine" aria-hidden="true">${d.getDate() === 1 ? "1er" : d.getDate()} ${MOIS_COURTS[d.getMonth()]}</span>` : "";
    const annonce = j.iso > fin;
    return `${repere}<button type="button" role="tab" data-jour="${j.iso}" aria-selected="${j.iso === etat.jour}"${annonce ? ` class="annonce"` : ""} title="${echapper(j.long)}${annonce ? " : séances déjà annoncées seulement" : ""}">${echapper(j.court)}</button>`;
  }).join("");
  bande.scrollLeft = defile;
  const choisi = bande.querySelector("[aria-selected=true]");
  if ((premiere || etat.jour !== avant) && choisi && (choisi.offsetLeft < bande.scrollLeft || choisi.offsetLeft + choisi.offsetWidth > bande.scrollLeft + bande.clientWidth)) bande.scrollLeft = choisi.offsetLeft - 40;
  const noteVide = $("note-recherche");
  noteVide.hidden = !restants || restants.size > 0 || (!etat.tous && !etat.salles.length);
  if (!noteVide.hidden) {
    const f = filtresActifs();
    noteVide.textContent = etat.texteFilm.trim()
      ? `Aucune séance de « ${etat.texteFilm.trim()} » d'ici 4 semaines avec ces réglages${f.length > 1 ? ` (${f.filter(x => x !== "la recherche").join(", ")})` : ""}.${etat.tous ? "" : " Coche « Tous les cinémas » pour chercher partout."}`
      : `Aucune séance d'ici 4 semaines avec ces réglages${f.length ? ` (${f.join(", ")})` : ""}.`;
  }
  const note = $("note-annonce");
  note.hidden = etat.jour <= fin;
  if (!note.hidden) {
    const mercredi = mercrediDe(etat.jour);
    note.textContent = `Le programme complet de ce jour sort le ${libelleJour(plusJours(mercredi, -1), auj).long}. D'ici là, tu vois seulement les séances déjà annoncées : avant-premières, reprises, ciné-clubs, grandes sorties.`;
  }
  return etat.jour !== avant;
}
const MOIS_COURTS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
$("jours").addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-jour]");
  if (!b) return;
  etat.jour = jourVoulu = b.dataset.jour;
  jourImpose = false;
  etat.plusIdees = false;
  const repere = repereDefilement();
  afficherSeances().then(() => retablirDefilement(repere));
});
// Un nom de cinéma hors de tes salles : ses séances sont lues (une fois par jour, gardées dans la copie locale), après une courte
// pause dans la frappe pour ne pas lire une salle par lettre tapée.
let minuteurCherche = null;
$("cherche-film").addEventListener("input", (ev) => {
  etat.texteFilm = ev.target.value;
  clearTimeout(minuteurCherche);
  if (etat.tous || cinemasEnPlus().join(",") === enPlusCharges) { afficherSeances({ sansCharger: true }); return; }
  minuteurCherche = setTimeout(() => afficherSeances(), 350);
});
$("seulement-libre").addEventListener("change", (ev) => { etat.libre = ev.target.checked; memoire.ecrire("libre", etat.libre ? "1" : "0"); afficherSeances({ sansCharger: true }); });
$("revoir").addEventListener("change", (ev) => { etat.revoir = ev.target.checked; afficherSeances({ sansCharger: true }); });
$("tous").addEventListener("change", (ev) => { etat.tous = ev.target.checked; memoire.ecrire("tous", etat.tous ? "1" : "0"); afficherSeances(); });
$("vo").addEventListener("change", (ev) => { etat.vo = ev.target.checked; memoire.ecrire("vo", etat.vo ? "1" : "0"); afficherSeances({ sansCharger: true }); });
$("segment-vue").addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-vue]");
  if (!b) return;
  etat.vue = b.dataset.vue;
  memoire.ecrire("vue", etat.vue);
  afficherSeances({ sansCharger: true });
});

// --- mes règles d'enchaînement (attente minimale et maximale) ---
function resumeReglages() {
  const b = bornesAttente(etat.reglages);
  return b.min > 0 ? `de ${b.min} à ${b.max} min d'attente entre deux films`
    : `jusqu'à ${b.max} min d'attente entre deux films${b.min < 0 ? ", arrivée pendant les pubs acceptée" : ""}`;
}
// Les mêmes règles apparaissent à trois endroits (Ma journée, Ma semaine, Mes dispos) : tous les blocs restent accordés.
const champsRegle = (cle) => document.querySelectorAll(`[data-regle="${cle}"]`);
function afficherReglages() {
  const r = etat.reglages;
  for (const c of champsRegle("min")) c.value = r.attenteMin;
  for (const c of champsRegle("max")) c.value = r.attenteMax;
  for (const c of champsRegle("pubs")) {
    c.checked = r.pendantPubs; c.disabled = r.attenteMin > 0;
    c.closest("label").classList.toggle("inactive", r.attenteMin > 0);
  }
  for (const o of document.querySelectorAll('[data-val="min"]')) o.textContent = `${r.attenteMin} min`;
  for (const o of document.querySelectorAll('[data-val="max"]')) o.textContent = `${r.attenteMax} min`;
  for (const o of document.querySelectorAll("[data-resume-reglages]")) o.textContent = resumeReglages();
}
function changerReglages(ev) {
  const bloc = ev.target.closest(".reglages-ench");
  const champ = (cle) => bloc.querySelector(`[data-regle="${cle}"]`);
  etat.reglages = completerReglages({ ...etat.reglages, attenteMin: Number(champ("min").value),
    attenteMax: Number(champ("max").value), pendantPubs: champ("pubs").checked });
  memoire.ecrire("reglages", JSON.stringify({ attenteMin: etat.reglages.attenteMin, attenteMax: etat.reglages.attenteMax, pendantPubs: etat.reglages.pendantPubs }));
  afficherReglages();
  if (!$("vue-seances").hidden) afficherSeances({ sansCharger: true });
  if (!$("vue-semaine").hidden) dessinerProgrammation();
}
for (const c of document.querySelectorAll('[data-regle="min"], [data-regle="max"]')) c.addEventListener("input", changerReglages);
for (const c of champsRegle("pubs")) c.addEventListener("change", changerReglages);

// --- présentation d'un film ---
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
// « Déjà vu » et « Pas pour moi » (ne m'intéresse pas) ; avec « Revoir » coché, un film vu affiche « Vu » et un film écarté
// « Pas pour moi » en surbrillance (les toucher le remet dans les propositions), et un film programmé un autre jour le signale.
const boutonVu = (f) => {
  const film = String(f.film);
  const ecarte = etat.revoir && idsVus(etat.ecartes).has(film);
  const pasPourMoi = ecarte
    ? `<button type="button" class="vu-bouton actif" data-remettre-ecarte="${echapper(film)}" aria-pressed="true" title="Tu as dit qu'il ne t'intéresse pas : touche pour le remettre dans les propositions">Pas pour moi</button>`
    : `<button type="button" class="vu-bouton" data-ecarter="${echapper(film)}" data-titre="${echapper(f.titre)}" title="Ne m'intéresse pas : ne plus le proposer">Pas pour moi</button>`;
  const prog = etat.revoir ? programmesAilleurs().get(film) : null;
  const marque = prog ? `<span class="deja-prog" title="Déjà dans ton calendrier ce jour-là">Programmé ${echapper(libelleJour(prog, aujourdhui()).court.toLowerCase())}</span>` : "";
  const bouton = etat.revoir && idsVus(etat.vus).has(film)
    ? `<button type="button" class="vu-bouton actif" data-remettre="${echapper(film)}" aria-pressed="true" title="Tu l'as déjà vu : touche pour le remettre dans les propositions">Vu</button>`
    : `<button type="button" class="vu-bouton" data-vu="${echapper(film)}" data-titre="${echapper(f.titre)}" title="Je l'ai déjà vu : ne plus le proposer">Déjà vu</button>`;
  return `<span class="marques">${marque}${pasPourMoi}${bouton}</span>`;
};

// un horaire : le toucher ajoute la séance à la journée (et au calendrier), ou l'en retire. Version, format, avant-première ;
// fin du film au survol. Hors de tes créneaux (masquée seulement par « Seulement quand je suis libre ») : barrée, avec la raison.
// Qui chevauche une séance déjà dans la journée : barrée aussi, avec « pendant <film> ».
function horaire(s, chaine) {
  const fin = finSeance(s, etat.reglages);
  const ep = estEpinglee(etat.soirees, s);
  const conflit = !ep && chaine.length ? verifierSeance(s, chaine, { trajets: etat.trajets, reglages: etat.reglages }) : null;
  const etiquettes = [s.v, s.f, s.ap ? "Avant-première" : null].filter(Boolean);
  const raison = s.raison ? (s.raison.type === "empechement" ? `pendant « ${s.raison.texte} »` : s.raison.texte) : null;
  const motif = conflit?.etat === "conflit" ? motifConflit(conflit) : null, pendant = motif?.court;
  const titre = [ep ? "Dans ta journée : touche pour la retirer" : "Touche pour l'ajouter à ta journée",
    raison ? `pas dans tes créneaux : ${raison}` : null, motif?.long,
    s.n ? "séance de nuit, après minuit" : null, fin ? `fin vers ${fin}` : "durée inconnue"].filter(Boolean).join(" · ");
  const classes = ["horaire", s.n && "nuit", s.raison && "hors", ep && "epinglee", pendant && "chevauche"].filter(Boolean).join(" ");
  return `<button type="button" class="${classes}" data-epingler="${echapper(cleEpingle(s))}" aria-pressed="${ep}" title="${echapper(titre)}"
    aria-label="${echapper(`${s.titre} à ${s.heure}`)}${ep ? ", dans ta journée" : ""}">${ep ? ICONE_COCHE : ""}<b>${echapper(s.heure)}</b>${etiquettes.map(e => `<i class="${e === "Avant-première" ? "ap" : ""}">${echapper(e)}</i>`).join("")}${pendant ? `<i class="raison">${echapper(pendant)}</i>` : s.raison ? `<i class="raison">${echapper(s.raison.type === "empechement" ? s.raison.texte : "pas libre")}</i>` : ""}</button>`;
}
const ICONE_COCHE = `<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/></svg>`;
const horaires = (l, chaine) => `<div class="horaires">${l.map(s => horaire(s, chaine)).join("")}</div>`;

let toutes = [];             // toutes les séances du jour affiché, dans les salles choisies (ou dans toutes, case « Tous les cinémas »)
let sallesVues = [];         // salles affichées : les salles choisies, ou celles qui ont des séances ce jour-là (« Tous les cinémas »)
let doublesParis = new Set(); // films proposés aussi en VO dans Paris (filtre VO : seule leur VF est écartée)
let seancesEnch = [];        // celles qu'on peut encore voir (VO, déjà commencées, films vus écartés) : base des enchaînements
let demande = 0;
let enPlusCharges = "";      // cinémas nommés dans la recherche, hors de tes salles, dont les séances sont lues (« C0073,C0020 »)

async function afficherSeances({ sansCharger = false } = {}) {
  lireIndexFilms();
  if (afficherJours()) sansCharger = false;     // la recherche a changé le jour affiché : ses séances sont à lire
  majCompteur();
  afficherReglages();
  $("vo").checked = etat.vo;
  $("tous").checked = etat.tous;
  document.querySelectorAll("[data-vue]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.vue === etat.vue)));
  const enPlus = etat.tous ? [] : cinemasEnPlus();
  if (enPlus.join(",") !== enPlusCharges) sansCharger = false;     // un cinéma nommé de plus (ou de moins) : ses séances sont à lire
  let salles = etat.tous ? sallesVues : [...sallesTriees(), ...enPlus].sort((a, b) => nomCinema(a).localeCompare(nomCinema(b), "fr"));
  if (!etat.tous && !salles.length) {
    $("resume").textContent = ""; $("soiree").innerHTML = ""; $("filtre-creneaux").hidden = true;
    $("aide-liste").hidden = $("vus").hidden = $("barre-journee").hidden = true;
    majRaccourcis(); $("programme").innerHTML = `<div class="carte invitation"><h2>Choisis d'abord tes salles</h2><p>Coche les cinémas où tu vas, à ${echapper(nomVille)} ou juste à côté : leurs séances s'afficheront ici, jour par jour, et tu pourras composer tes journées, trajets compris.</p><a class="bouton" href="#salles">Choisir mes salles</a><p class="petit">Ou coche « Tous les cinémas » pour voir tout de suite les séances de tout ${echapper(nomVille)} et des salles d'à côté.</p></div>`;
    return;
  }
  if (!sansCharger) {
    const n = ++demande;
    $("resume").textContent = "";
    $("programme").innerHTML = `<p class="vide">Chargement des séances…</p>`;
    try {
      // plus de 3 salles nommées en plus de tes salles (« UGC ») : le document du jour de « Tous les cinémas » (1 lecture)
      // coûte moins qu'une lecture par salle
      const lire = etat.tous ? chargerTous(etat.jour) : enPlus.length > 3
        ? chargerTous(etat.jour).then(l => { const voulues = new Set(salles); return l ? l.filter(d => voulues.has(d.cinema)) : chargerSeances(salles, etat.jour); })
        : chargerSeances(salles, etat.jour);
      const [docs, , doubles] = await Promise.all([lire, tableTrajets(), chargerDoubles()]);
      if (n !== demande) return;          // un autre jour a été choisi entre-temps
      enPlusCharges = enPlus.join(",");
      if (!docs) {                        // « Tous les cinémas » : document du jour pas encore écrit par le relevé
        toutes = []; sallesVues = [];
        $("resume").textContent = ""; $("soiree").innerHTML = "";
        majRaccourcis(); $("programme").innerHTML = `<p class="vide">Les séances de tous les cinémas ne sont pas encore prêtes pour ce jour-là : elles arrivent avec le prochain relevé des horaires. Décoche « Tous les cinémas » pour voir tes salles.</p>`;
        return;
      }
      toutes = seancesAPlat(docs);
      doublesParis = doubles;
      if (etat.tous) sallesVues = [...new Set(docs.map(d => d.cinema))].sort((a, b) => nomCinema(a).localeCompare(nomCinema(b), "fr"));
    } catch {
      if (n !== demande) return;
      $("resume").textContent = ""; $("soiree").innerHTML = "";
      toutes = []; sallesVues = [];
      majRaccourcis(); $("programme").innerHTML = `<p class="vide">Impossible de lire les séances pour le moment. Vérifie ta connexion et recharge la page.</p>`;
      return;
    }
  }
  if (etat.tous) salles = sallesVues;
  const ou = etat.tous ? `à ${nomVille} et autour` : "dans tes salles";
  const auj = aujourdhui();
  const maintenant = etat.jour === auj ? maintenantMinutes() : null;
  const masques = idsMasques();
  const nonVues = masques.size ? toutes.filter(s => !masques.has(String(s.film))) : toutes;
  seancesEnch = filtrerSeances(nonVues, { vo: etat.vo, doublesConnus: doublesParis, maintenant });
  const texteMasques = dessinerVus();

  // --- la liste : disponibilités (séances hors créneaux barrées, ou retirées à la demande), recherche ---
  const filtrees = filtrerSeances(nonVues, { vo: etat.vo, doublesConnus: doublesParis, texte: etat.texteFilm, cinemas: cinemasDuTexte(), maintenant });
  // séances en VF écartées par « VO seulement » : comptées dans le résumé, pour qu'on sache qu'elles existent
  const nbVF = etat.vo ? filtrerSeances(nonVues, { doublesConnus: doublesParis, texte: etat.texteFilm, cinemas: cinemasDuTexte(), maintenant }).length - filtrees.length : 0;
  const texteVF = nbVF ? ` ${nbVF} séance${nbVF > 1 ? "s" : ""} en VF ${nbVF > 1 ? "masquées" : "masquée"} par « VO seulement ».` : "";
  const passees = maintenant != null ? filtrerSeances(nonVues, { vo: etat.vo, doublesConnus: doublesParis, texte: etat.texteFilm, cinemas: cinemasDuTexte() }).length - filtrees.length : 0;
  const creneaux = { dispos: etat.dispos, empechements: etat.empechements };
  const notees = filtrees.map(s => ({ ...s, raison: raisonHorsCreneau(s, creneaux) }));
  const nbHors = notees.filter(s => s.raison).length;
  // séances qui chevauchent un film de « Ma journée » (barrées « pendant <film> ») : masquées aussi quand la case est cochée
  const chaine = chaineDuJour();
  const chevauche = (s) => chaine.length > 0 && !estEpinglee(etat.soirees, s) && verifierSeance(s, chaine, { trajets: etat.trajets, reglages: etat.reglages })?.etat === "conflit";
  const nbChevauche = etat.libre ? notees.filter(s => !s.raison && chevauche(s)).length : 0;
  const gardees = etat.libre ? notees.filter(s => !s.raison && !chevauche(s)) : notees;
  $("bascule-creneaux").hidden = !aRegle() && !chaine.length;
  $("seulement-libre").checked = etat.libre;
  $("filtre-creneaux").hidden = !aRegle();
  $("filtre-creneaux").innerHTML = aRegle() ? `${nbHors
    ? `${nbHors} séance${nbHors > 1 ? "s" : ""} hors de tes créneaux ${etat.libre ? `${nbHors > 1 ? "sont masquées" : "est masquée"}` : `${nbHors > 1 ? "sont barrées" : "est barrée"}`}.`
    : "Toutes les séances de ce jour tiennent dans tes créneaux."}${nbChevauche ? ` ${nbChevauche} séance${nbChevauche > 1 ? "s" : ""} qui chevauche${nbChevauche > 1 ? "nt" : ""} ta journée ${nbChevauche > 1 ? "sont masquées" : "est masquée"}.` : ""} <a href="#dispos">Mes dispos</a>` : "";
  const nbFilms = new Set(gardees.map(s => s.film)).size;
  // recherche d'un film : seuls les cinémas qui le passent ce jour-là (avec les autres filtres) sont comptés et montrés
  const cherche = !!etat.texteFilm.trim();
  const nbAvec = new Set(gardees.map(s => s.cinema)).size;
  const sansTrajets = !etat.trajets && salles.length > 1;
  // un ou deux cinémas nommés dans la recherche, seuls à rester : on dit lesquels (« au cinéma Le Champo, hors de tes salles »)
  const avec = [...new Set(gardees.map(s => s.cinema))];
  const nommes = cherche && avec.length <= 2 && avec.every(id => cinemasDuTexte().has(id)) ? avec : null;
  const horsSalles = nommes && !etat.tous && nommes.some(id => !etat.salles.includes(id));
  const ouNommes = nommes && `${nommes.length > 1 ? "aux cinémas" : "au cinéma"} ${nommes.map(nomCinema).join(" et ")}${horsSalles ? `, hors de tes salles` : ""}`;
  $("resume").textContent = gardees.length
    ? `${libelleJour(etat.jour, auj).long} : ${nbFilms} film${nbFilms > 1 ? "s" : ""}, ${gardees.length} séance${gardees.length > 1 ? "s" : ""} ${ouNommes ? ouNommes : cherche && !etat.tous && cinemasEnPlus().length ? `dans ${nbAvec} cinéma${nbAvec > 1 ? "s" : ""}` : etat.tous ? `dans ${cherche ? nbAvec : salles.length} cinéma${(cherche ? nbAvec : salles.length) > 1 ? "s" : ""} à ${nomVille} et autour` : cherche && nbAvec < salles.length ? `dans ${nbAvec} de tes ${salles.length} salles` : `dans tes ${salles.length > 1 ? `${salles.length} salles` : "salle"}`}${passees ? ` (${passees} déjà commencée${passees > 1 ? "s" : ""}, masquée${passees > 1 ? "s" : ""})` : ""}.${sansTrajets ? " Temps de trajet indisponibles : seuls les enchaînements dans une même salle sont proposés." : ""}${texteMasques}${texteVF}`
    : "";

  // vue Par salle : la phrase près des filtres compte aussi les cinémas masqués ce jour-là, avec de quoi tout réafficher
  const nbSallesMasquees = etat.vue === "salle" ? [...new Set(gardees.map(s => s.cinema))].filter(id => etat.sallesMasquees.has(id)).length : 0;
  $("note-filtres").innerHTML = nbSallesMasquees
    ? `Les filtres et ${nbSallesMasquees > 1 ? `les ${nbSallesMasquees} cinémas masqués` : "le cinéma masqué"} peuvent cacher des séances. <button type="button" class="lien-jour" data-afficher-tout>Tout réafficher</button>`
    : "Les filtres peuvent cacher des séances.";

  dessinerJournee(chaine);
  majBarreJournee(chaine);
  $("aide-liste").hidden = !gardees.length || chaine.length > 0;
  if (!gardees.length) {
    const pourquoi = etat.texteFilm && cinemasDuTexte().size ? `Pas de séance ce jour-là ${[...cinemasDuTexte()].length > 1 ? "dans les cinémas" : "au cinéma"} ${echapper([...cinemasDuTexte()].slice(0, 3).map(nomCinema).join(", "))}${cinemasDuTexte().size > 3 ? "…" : ""} avec ces réglages.`
      : etat.texteFilm ? `Aucun film ni cinéma ne correspond à « ${echapper(etat.texteFilm)} » ce jour-là.`
      : nbHors ? "Aucune séance ne tient dans tes créneaux ce jour-là. Décoche « Seulement quand je suis libre » pour les voir quand même."
      : etat.vo && toutes.length ? `Aucune séance en VO ce jour-là ${ou}.${nbVF ? ` Décoche « VO seulement » pour voir ${nbVF > 1 ? `les ${nbVF} séances` : "la séance"} en VF.` : ""}`
      : passees ? "Les séances d'aujourd'hui sont terminées. Regarde demain !"
      : toutes.length ? "Tous les films de ce jour-là sont masqués (déjà vus, programmés ou pas pour toi). Coche « Revoir les films masqués » pour les retrouver."
      : etat.jour > finComplet() ? `Aucune séance annoncée pour l'instant ce jour-là ${ou}. Reviens après le mardi qui précède : le programme complet sera là.`
      : `Pas encore d'horaires pour ce jour-là ${ou}. Les programmes de la semaine sortent le mardi.`;
    majRaccourcis(); $("programme").innerHTML = `<p class="vide">${pourquoi}</p>`;
    return;
  }
  if (etat.vue !== "film") majRaccourcis();
  $("programme").innerHTML = etat.vue === "film" ? vueParFilm(gardees, salles, chaine) : vueParSalle(gardees, salles, chaine);
}

// pastilles des rubriques, placées au-dessus des jours ; vides hors de la vue par film
function majRaccourcis(html = "") {
  $("raccourcis").innerHTML = html;
  $("raccourcis").hidden = !html;
}

// Vue par film, rangée en rubriques comme l'onglet Cinéma de Séquence-Plan (web/logique/rubriques.js) : Nouveautés de la
// semaine, Avant-premières et festivals, Reprises, En salles en ce moment. Des pastilles en tête mènent à chaque rubrique.
const carteFilm = (f, chaine) => `
    <article class="film">
      ${affiche(f)}
      <div class="corps">
        <div class="titre-film"><h3>${titreFilm(f)}</h3>${boutonVu(f)}</div>
        <p class="meta">${metaFilm(f)}</p>
        ${f.cinemas.map(c => `<div class="ligne"><span class="lieu">${echapper(nomCinema(c.cinema))}</span>${horaires(c.seances, chaine)}</div>`).join("")}
      </div>
    </article>`;
function vueParFilm(seances, salles, chaine) {
  const rubriques = parRubrique(parFilm(seances, salles), etat.jour);
  // les pastilles vont au-dessus de la barre des jours (#raccourcis), pour que les jours touchent la liste des films
  majRaccourcis(rubriques.length > 1 ? rubriques.map(r =>
    `<button type="button" data-aller="rubrique-${r.id}">${echapper(r.court)} <small>${r.films.length}</small></button>`).join("") : "");
  return rubriques.map(r => `
    <section class="cinema rubrique" id="rubrique-${r.id}">
      <h2>${echapper(r.titre)} <small>${r.films.length} film${r.films.length > 1 ? "s" : ""}</small></h2>
      ${r.films.map(f => carteFilm(f, chaine)).join("")}
    </section>`).join("");
}
// étiquette de la rubrique d'un film, dans la vue par salle (« En salles en ce moment » n'en a pas)
const ETIQUETTES = { nouveautes: "Nouveauté", "avant-premieres": "Avant-première", reprises: "Reprise" };
const etiquetteRubrique = (f) => { const e = ETIQUETTES[rubriqueFilm(f, etat.jour)]; return e ? `<span class="etiquette-rubrique">${e}</span> ` : ""; };
// Vue par salle : une barre de pastilles (noms courts), collée en haut de l'écran au défilement, mène d'un cinéma à l'autre
// (demande de Julien, 6 décembre 2026) ; elle défile de côté quand les salles ne tiennent pas sur une ligne et suit la salle
// visible. Les autres cinémas se trouvent par la recherche. Les salles sans séance pour ce jour et ces filtres ne sont pas
// montrées, ni en pastille (demande de Julien, 7 décembre 2026 : pas de défilement inutile) ; une phrase près des filtres
// prévient qu'ils peuvent cacher des séances.
function vueParSalle(seances, salles, chaine) {
  const liste = parCinema(seances, salles, { sansVides: true }).map((c, i) => ({ ...c, id: `salle-${i}`, masquee: etat.sallesMasquees.has(c.cinema) }));
  const visibles = liste.filter(c => !c.masquee);
  // Chaque pastille mène à son cinéma ; sa petite croix masque les séances de ce cinéma (demande de Julien, 11 décembre 2026).
  // La pastille d'un cinéma masqué reste à sa place, estompée : la toucher le réaffiche.
  const pastille = (c) => {
    const nom = nomCinema(c.cinema), court = echapper(nomCourt(nom));
    return c.masquee
      ? `<span class="pastille masquee"><button type="button" data-afficher-salle="${echapper(c.cinema)}" title="Réafficher ${echapper(nom)}" aria-label="Réafficher les séances de ${echapper(nom)}">${court}<span class="signe" aria-hidden="true">+</span></button></span>`
      : `<span class="pastille${c === visibles[0] ? " courante" : ""}"><button type="button" data-aller="${c.id}"${c === visibles[0] ? ` aria-current="true"` : ""} title="${echapper(nom)}">${court}</button><button type="button" class="masquer" data-masquer-salle="${echapper(c.cinema)}" title="Masquer ce cinéma" aria-label="Masquer les séances de ${echapper(nom)}"><span aria-hidden="true">×</span></button></span>`;
  };
  // la barre défile de côté ; des flèches (‹ ›) apparaissent du côté où il reste des salles (demande de Julien, 8 décembre 2026)
  const barre = liste.length > 1 || visibles.length < liste.length ? `<div class="barre-defile barre-cinemas" id="barre-cinemas">
    <button type="button" class="fleche gauche" data-defile="-1" aria-label="Cinémas précédents" tabindex="-1"><span>‹</span></button>
    <nav class="pastilles-salles" id="pastilles-salles" aria-label="Aller à un cinéma, ou le masquer">${liste.map(pastille).join("")}</nav>
    <button type="button" class="fleche droite" data-defile="1" aria-label="Cinémas suivants" tabindex="-1"><span>›</span></button>
  </div>` : "";
  if (!visibles.length) return barre + `<p class="vide">${liste.length > 1 ? "Tous les cinémas de ce jour sont masqués." : "Ce cinéma est masqué."} Touche une pastille estompée pour le réafficher, ou <button type="button" class="lien-jour" data-afficher-tout>réaffiche tout</button>.</p>`;
  return barre + visibles.map((c) => {
    const cine = etat.parId.get(c.cinema);
    return `
    <section class="cinema${barre ? " avec-pastilles" : ""}" id="${c.id}" data-cinema="${echapper(c.cinema)}">
      <h2>${echapper(nomCinema(c.cinema))} <small>${echapper(lieuCinema(cine))}</small></h2>
      ${c.films.map(f => `
        <article class="film compact">
          ${affiche(f)}
          <div class="corps">
            <div class="titre-film"><h3>${titreFilm(f)}</h3>${boutonVu(f)}</div>
            <p class="meta">${etiquetteRubrique(f)}${metaFilm(f)}</p>
            ${horaires(f.seances, chaine)}
          </div>
        </article>`).join("")}
    </section>`;
  }).join("");
}

// masquer ou réafficher un cinéma (vue Par salle) : la barre des pastilles garde sa position de défilement
function changerSallesMasquees(maj, { allerA = null } = {}) {
  maj(etat.sallesMasquees);
  memoire.ecrire("salles-masquees", JSON.stringify([...etat.sallesMasquees]));
  const avant = $("pastilles-salles")?.scrollLeft || 0;
  afficherSeances({ sansCharger: true });
  const piste = $("pastilles-salles");
  if (piste) { piste.style.scrollBehavior = "auto"; piste.scrollLeft = avant; piste.style.scrollBehavior = ""; }
  if (allerA) document.querySelector(`#programme section.cinema[data-cinema="${CSS.escape(allerA)}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" });
}
$("note-filtres").addEventListener("click", (ev) => { if (ev.target.closest("[data-afficher-tout]")) changerSallesMasquees(m => m.clear()); });

// petit message en bas de l'écran après un ajout ou un retrait
let minuteurToast = null;
function toast(html) {
  const t = $("toast");
  t.innerHTML = html;
  t.hidden = false;
  clearTimeout(minuteurToast);
  minuteurToast = setTimeout(() => { t.hidden = true; }, 5000);
}

// --- le panneau « Ma journée » (plein écran sur téléphone) et la barre qui permet de le rouvrir ---
const panneau = $("panneau");
function ouvrirPanneau() {
  if (!panneau.open) { panneau.showModal(); panneau.querySelector(".panneau-corps").scrollTop = 0; }
  montrerSuite();
}
// dans le panneau, après un ajout : montrer la journée en entier si les propositions restent visibles, sinon
// faire défiler jusqu'au dernier film de la journée, suivi des propositions (journée de 2 ou 3 films sur téléphone)
function montrerSuite() {
  const corps = panneau.querySelector(".panneau-corps"), suite = corps.querySelector(".bloc-suite");
  const dernier = [...corps.querySelectorAll(".bloc-journee .etape")].pop();
  const haut = (e) => e.getBoundingClientRect().top - corps.getBoundingClientRect().top + corps.scrollTop;
  const top = suite && dernier && haut(suite) > corps.clientHeight * 0.5 ? haut(dernier) - 16 : 0;
  corps.scrollTo({ top, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}
function fermerPanneau() { if (panneau.open) panneau.close(); }
$("fermer-panneau").addEventListener("click", fermerPanneau);
// Panneau ouvert par « Compléter la journée » du Calendrier : le fermer (croix, Échap, fond, « Programmation complète »)
// ramène au Calendrier ; seul « Voir toutes les séances » reste sur la page Séances.
let retourCalendrier = false;
$("voir-toutes").addEventListener("click", () => { retourCalendrier = false; fermerPanneau(); });
panneau.addEventListener("click", (ev) => { if (ev.target === panneau) fermerPanneau(); });   // clic sur le fond (ordinateur)
panneau.addEventListener("close", () => {
  const retour = retourCalendrier && !$("vue-seances").hidden;
  retourCalendrier = false;
  if (retour) { history.back(); return; }   // l'entrée « #seances » a été ajoutée par le Calendrier : on y revient
  if (!$("vue-seances").hidden) afficherSeances({ sansCharger: true });
});
$("journee-complete").addEventListener("click", () => {
  const versCalendrier = retourCalendrier;
  fermerPanneau();
  if (versCalendrier) return;
  toast(`Ta journée de ${echapper(libelleJour(etat.jour, aujourdhui()).long.toLowerCase())} est sur <a href="#calendrier">ton calendrier</a>.`);
});
$("rouvrir-journee").addEventListener("click", ouvrirPanneau);
$("ouvrir-idees").addEventListener("click", ouvrirPanneau);
function majBarreJournee(chaine) {
  $("barre-journee").hidden = !chaine.length;
  if (!chaine.length) return;
  const fin = finSeance(chaine.at(-1), etat.reglages);
  $("resume-barre").textContent = `· ${chaine.length} film${chaine.length > 1 ? "s" : ""} · ${chaine[0].heure} → ${fin || "?"}`;
}

// toucher un horaire : ajouter la séance à la journée, ou l'en retirer ; « Déjà vu » : masquer le film
$("raccourcis").addEventListener("click", (ev) => {
  const aller = ev.target.closest("[data-aller]");
  if (aller) $(aller.dataset.aller)?.scrollIntoView({ behavior: "smooth", block: "start" });
});
// la pastille de la salle visible (dont le titre est collé sous la barre) est mise en avant, et ramenée dans la barre
let suiviPastilles = 0;
function suivrePastilles() {
  const barre = $("pastilles-salles");
  if (!barre || $("vue-seances").hidden) return;
  const limite = barre.getBoundingClientRect().bottom + 60;
  const sections = [...document.querySelectorAll("#programme section.cinema")];
  let i = 0;
  sections.forEach((sec, k) => { if (sec.getBoundingClientRect().top <= limite) i = k; });
  // tout en bas de la page, la dernière salle
  if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) i = sections.length - 1;
  const id = sections[i]?.id;
  let b = null;
  barre.querySelectorAll("[data-aller]").forEach(x => {
    const oui = x.dataset.aller === id;
    x.toggleAttribute("aria-current", oui);
    x.parentElement.classList.toggle("courante", oui);
    if (oui) b = x.parentElement;
  });
  if (b && (b.offsetLeft < barre.scrollLeft + 40 || b.offsetLeft + b.offsetWidth > barre.scrollLeft + barre.clientWidth - 40)) barre.scrollLeft = b.offsetLeft - 48;
}
window.addEventListener("scroll", () => { if (!suiviPastilles) suiviPastilles = requestAnimationFrame(() => { suiviPastilles = 0; suivrePastilles(); majBarres(); }); }, { passive: true });

// --- barres collées en haut (jours, puis pastilles des cinémas) et barres qui défilent de côté ---
// Les hauteurs de l'en-tête et de la barre des jours sont mesurées (elles changent avec le décor et la largeur) et données
// au CSS, qui empile dessous la barre des cinémas et les titres des salles.
const racine = document.documentElement.style;
new ResizeObserver(() => {
  racine.setProperty("--h-entete", `${document.querySelector(".entete").offsetHeight}px`);
  racine.setProperty("--h-jours", `${$("barre-jours").offsetHeight}px`);
  majBarres();
}).observe(document.querySelector(".entete"));
new ResizeObserver(() => { racine.setProperty("--h-jours", `${$("barre-jours").offsetHeight}px`); majBarres(); }).observe($("barre-jours"));
new MutationObserver(() => majBarres()).observe($("programme"), { childList: true });
// une flèche n'apparaît que du côté où il reste quelque chose à voir ; la barre des jours prend une ombre une fois collée
function majFleches(barre) {
  const piste = barre?.querySelector(".jours, .pastilles-salles");
  if (!piste) return;
  const reste = piste.scrollWidth - piste.clientWidth - piste.scrollLeft;
  barre.classList.toggle("peut-gauche", piste.scrollLeft > 2);
  barre.classList.toggle("peut-droite", reste > 2);
}
function majBarres() {
  if ($("vue-seances").hidden) return;
  majFleches($("barre-jours"));
  majFleches($("barre-cinemas"));
  const bj = $("barre-jours");
  bj.classList.toggle("collee", window.scrollY > 0 && bj.getBoundingClientRect().top <= parseFloat(getComputedStyle(bj).top) + 0.5);
}
window.addEventListener("resize", majBarres);
// le défilement d'une barre (doigt, pavé tactile, flèches) ne remonte pas jusqu'à window : on l'écoute à la capture
document.addEventListener("scroll", (ev) => { if (ev.target instanceof Element && ev.target.closest(".barre-defile")) majFleches(ev.target.closest(".barre-defile")); }, { passive: true, capture: true });
// flèche : avance d'une largeur de barre (moins un peu, pour garder un repère)
document.addEventListener("click", (ev) => {
  const f = ev.target.closest(".barre-defile .fleche");
  if (!f) return;
  const piste = f.parentElement.querySelector(".jours, .pastilles-salles");
  piste.scrollBy({ left: Number(f.dataset.defile) * Math.max(120, piste.clientWidth - 90), behavior: "smooth" });
});
// à la souris, la molette fait défiler la barre de côté tant qu'il y reste à voir, puis rend la main à la page
document.addEventListener("wheel", (ev) => {
  const piste = ev.target instanceof Element && ev.target.closest(".barre-defile")?.querySelector(".jours, .pastilles-salles");
  if (!piste || ev.ctrlKey || Math.abs(ev.deltaX) >= Math.abs(ev.deltaY)) return;
  const max = piste.scrollWidth - piste.clientWidth;
  if (max <= 0 || (ev.deltaY < 0 && piste.scrollLeft <= 0) || (ev.deltaY > 0 && piste.scrollLeft >= max - 1)) return;
  ev.preventDefault();
  piste.scrollLeft += ev.deltaY;
}, { passive: false });
// Changer de jour une fois la barre collée : on reste au même endroit de la liste (même cinéma en vue Par salle,
// sinon le début de la liste, juste sous la barre), au lieu d'être renvoyé n'importe où par le changement de hauteur.
function repereDefilement() {
  if (!$("barre-jours").classList.contains("collee")) return null;
  const courant = $("pastilles-salles")?.querySelector("[aria-current]");
  return { cinema: courant ? $(courant.dataset.aller)?.dataset.cinema : null };
}
function retablirDefilement(repere) {
  if (!repere) return;
  const sec = repere.cinema && document.querySelector(`#programme section.cinema[data-cinema="${CSS.escape(repere.cinema)}"]`);
  if (sec) { sec.scrollIntoView({ block: "start" }); return; }
  // le premier élément montré après la barre (note du jour ou liste) vient se placer juste sous elle
  const bj = $("barre-jours");
  let suivant = bj.nextElementSibling;
  while (suivant && suivant.hidden) suivant = suivant.nextElementSibling;
  if (!suivant) return;
  const dessous = parseFloat(getComputedStyle(bj).top) + bj.offsetHeight + 4;
  window.scrollTo({ top: Math.max(0, window.scrollY + suivant.getBoundingClientRect().top - dessous) });
}
$("programme").addEventListener("click", (ev) => {
  const masquer = ev.target.closest("[data-masquer-salle]");
  if (masquer) {
    const id = masquer.dataset.masquerSalle;
    changerSallesMasquees(m => m.add(id));
    toast(`« ${echapper(nomCourt(nomCinema(id)))} » est masqué. <button type="button" class="lien-toast" data-annuler-masque="${echapper(id)}">Annuler</button>`);
    return;
  }
  const afficher = ev.target.closest("[data-afficher-salle]");
  if (afficher) { const id = afficher.dataset.afficherSalle; changerSallesMasquees(m => m.delete(id), { allerA: id }); return; }
  if (ev.target.closest("[data-afficher-tout]")) { changerSallesMasquees(m => m.clear()); return; }
  const aller = ev.target.closest("[data-aller]");
  if (aller) { $(aller.dataset.aller)?.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
  const remettre = ev.target.closest("[data-remettre]");
  if (remettre) { remettreVu(remettre.dataset.remettre); return; }
  const remettreE = ev.target.closest("[data-remettre-ecarte]");
  if (remettreE) { remettreEcarte(remettreE.dataset.remettreEcarte); return; }
  const ecarter = ev.target.closest("[data-ecarter]");
  if (ecarter) {
    etat.ecartes = marquerVu(etat.ecartes, { film: ecarter.dataset.ecarter, titre: ecarter.dataset.titre }, aujourdhui());
    enregistrerEcartes();
    afficherSeances({ sansCharger: true });
    toast(`« ${echapper(ecarter.dataset.titre)} » ${etat.revoir ? "est noté comme pas pour toi" : "ne te sera plus proposé"}. <button type="button" class="lien-toast" data-annuler-ecarte="${echapper(ecarter.dataset.ecarter)}">Annuler</button>`);
    return;
  }
  const vu = ev.target.closest("[data-vu]");
  if (vu) {
    etat.vus = marquerVu(etat.vus, { film: vu.dataset.vu, titre: vu.dataset.titre }, aujourdhui());
    enregistrerVus();
    afficherSeances({ sansCharger: true });
    toast(`« ${echapper(vu.dataset.titre)} » est ${etat.revoir ? "noté comme vu" : "masqué"}. <button type="button" class="lien-toast" data-annuler-vu="${echapper(vu.dataset.vu)}">Annuler</button>`);
    return;
  }
  const b = ev.target.closest("[data-epingler]");
  if (!b) return;
  const s = toutes.find(x => cleEpingle(x) === b.dataset.epingler);
  if (!s) return;
  const avant = estEpinglee(etat.soirees, s);
  if (!avant && (etat.soirees[s.jour] || []).length >= MAX_PAR_JOUR) { toast(`Déjà ${MAX_PAR_JOUR} séances dans ta journée.`); return; }
  etat.soirees = basculerEpingle(etat.soirees, s);
  enregistrerSoirees();
  const conflit = !avant && seancesDuJour(etat.soirees, s.jour, { trajets: etat.trajets, reglages: etat.reglages }).find(x => cleEpingle(x) === cleEpingle(s) && x.etat === "conflit");
  afficherSeances({ sansCharger: true });
  if (avant) toast(`Retirée de ta journée : ${echapper(s.titre)} à ${echapper(s.heure)}.`);
  else { etat.alerte = conflit ? `${s.titre} (${s.heure}) : ${motifConflit(conflit.conflit).long}.` : ""; ouvrirPanneau(); }
});
$("programme").addEventListener("error", (ev) => {
  const img = ev.target;
  if (img.tagName !== "IMG") return;
  if (img.dataset.originale && img.src !== img.dataset.originale) img.src = img.dataset.originale;
  else img.replaceWith(Object.assign(document.createElement("div"), { className: "affiche" }));
}, true);

// --- films déjà vus et films qui ne m'intéressent pas : les listes en bas de page, et « Remettre » ---
function dessinerVus() {
  const ids = idsVus(etat.vus), idsE = idsVus(etat.ecartes), prog = programmesAilleurs();
  const duJour = new Set(toutes.map(s => String(s.film)));
  const nbVus = [...duJour].filter(f => ids.has(f)).length;
  const nbEc = [...duJour].filter(f => idsE.has(f) && !ids.has(f)).length;
  const nbProg = [...duJour].filter(f => prog.has(f) && !ids.has(f) && !idsE.has(f)).length;
  // la bascule « Revoir » : dès qu'un film de ce jour-là est (ou serait) masqué, ou qu'elle est cochée
  $("bascule-revoir").hidden = !toutes.length || (!etat.revoir && !nbVus && !nbEc && !nbProg);
  $("revoir").checked = etat.revoir;
  $("vus").hidden = !etat.vus.length || !toutes.length;
  $("ecartes").hidden = !etat.ecartes.length || !toutes.length;
  const pl = (n, mot) => `${n} film${n > 1 ? "s" : ""} ${mot}${n > 1 ? "s" : ""}`;
  const quoi = [nbVus && pl(nbVus, "déjà vu"), nbEc && `${nbEc} film${nbEc > 1 ? "s" : ""} pas pour toi`, nbProg && pl(nbProg, "programmé") + " un autre jour"].filter(Boolean).join(", ").replace(/, ([^,]*)$/, " et $1");
  const ligne = (v, attr) => `<li><span>${echapper(v.titre || v.film)}</span>
    <button type="button" class="secondaire petit" ${attr}="${echapper(v.film)}">Remettre</button></li>`;
  $("resume-vus").textContent = `Mes films déjà vus (${etat.vus.length})`;
  $("liste-vus").innerHTML = etat.vus.map(v => ligne(v, "data-remettre")).join("");
  $("resume-ecartes").textContent = `Films qui ne m'intéressent pas (${etat.ecartes.length})`;
  $("liste-ecartes").innerHTML = etat.ecartes.map(v => ligne(v, "data-remettre-ecarte")).join("");
  return etat.revoir || !quoi ? "" : ` ${quoi}, masqué${nbVus + nbEc + nbProg > 1 ? "s" : ""}.`;
}
function remettreEcarte(film) {
  etat.ecartes = retirerVu(etat.ecartes, film);
  enregistrerEcartes();
  afficherSeances({ sansCharger: true });
}
$("liste-ecartes").addEventListener("click", (ev) => { const b = ev.target.closest("[data-remettre-ecarte]"); if (b) remettreEcarte(b.dataset.remettreEcarte); });
function remettreVu(film) {
  etat.vus = retirerVu(etat.vus, film);
  enregistrerVus();
  afficherSeances({ sansCharger: true });
}
$("liste-vus").addEventListener("click", (ev) => { const b = ev.target.closest("[data-remettre]"); if (b) remettreVu(b.dataset.remettre); });
$("toast").addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-annuler-vu]");
  if (b) { remettreVu(b.dataset.annulerVu); $("toast").hidden = true; return; }
  const e = ev.target.closest("[data-annuler-ecarte]");
  if (e) { remettreEcarte(e.dataset.annulerEcarte); $("toast").hidden = true; return; }
  const m = ev.target.closest("[data-annuler-masque]");
  if (m) { const id = m.dataset.annulerMasque; changerSallesMasquees(x => x.delete(id), { allerA: id }); $("toast").hidden = true; }
});

// --- la journée : les séances épinglées du jour, retrouvées dans le programme du jour (une séance disparue du programme,
// ou d'une salle qu'on ne suit plus, garde ce qui a été noté en l'épinglant) ---
function chaineDuJour() {
  const l = (etat.soirees[etat.jour] || []).map(x => toutes.find(s => cleSeance(s) === cleSeance(x)) || { ...x, jour: etat.jour, titre: x.titre || "Séance épinglée" });
  return l.sort((a, b) => plageSeance(a).debut - plageSeance(b).debut);
}
function enregistrerChaine(chaine) {
  if (chaine.length) etat.soirees[etat.jour] = chaine.slice(0, MAX_PAR_JOUR).map(versEpingle);
  else delete etat.soirees[etat.jour];
  enregistrerSoirees();
}
// une étape du programme : heure, film, cinéma (en rouge), puis les boutons
const etape = (s, actions = "") => `<li class="etape">
  <span class="h">${debutFin(s)}</span>
  <span class="quoi"><b>${echapper(s.titre)}</b>${s.v ? ` <i>${echapper(s.v)}</i>` : ""}<span class="cine">${echapper(nomCinema(s.cinema))}</span>${raisonPasLibre(s)}</span>
  ${actions ? `<span class="actions-etape">${actions}</span>` : ""}</li>`;

function dessinerJournee(chaine) {
  $("jour-panneau").textContent = libelleJour(etat.jour, aujourdhui()).long;
  $("titre-panneau").textContent = chaine.length ? `Ma journée · ${chaine.length} film${chaine.length > 1 ? "s" : ""}` : "Des idées pour ta journée";
  $("journee-complete").hidden = !chaine.length;
  if (chaine.length) return dessinerChaine(chaine);
  const possibles = seancesCompatibles(seancesEnch, { ...creneauxProposes(), reglages: etat.reglages });
  if (!possibles.length) {
    // jour ouvert depuis le Calendrier sans séance possible : le dire plutôt que laisser le panneau vide
    const f = filtresActifs();
    $("soiree").innerHTML = `<p class="vide petit">Aucune séance à proposer ce jour-là${f.length ? ` avec ${f.join(", ")}` : ""}.${etat.libre && aRegle() ? " Décoche « Seulement quand je suis libre » pour voir toutes les séances." : ""}</p>`;
    return;
  }
  dessinerIdees();
}

// --- journée vide : idées de programmes ---
const IDEES_MONTREES = 2;
// Les idées ne sont recalculées que si les séances ou les règles changent (pas à chaque lettre tapée dans la recherche) :
// avec « Tous les cinémas », plus de 2 000 séances par jour, le calcul prend un instant.
let ideesMemo = { cle: null, idees: [] };
function ideesDuJour() {
  const opts = { ...optionsEnch(), ...(etat.nbFilms ? { longueur: etat.nbFilms } : {}) };
  const cle = JSON.stringify([etat.jour, etat.nbFilms, !!etat.trajets, etat.reglages, opts.dispos, opts.empechements, [...opts.exclure], seancesEnch.map(cleSeance).join(",")]);
  if (ideesMemo.cle !== cle) ideesMemo = { cle, idees: programmesDuJour(seancesEnch, opts) };
  return ideesMemo.idees;
}
function dessinerIdees() {
  const idees = ideesDuJour();
  const montrees = etat.plusIdees ? idees : idees.slice(0, IDEES_MONTREES);
  $("soiree").innerHTML = `
    <section class="bloc-idees">
      <div class="entete-idees">
        <div class="segment" role="group" aria-label="Nombre de films">
          ${[[0, "Le plus possible"], [2, "2 films"], [3, "3 films"]].map(([n, t]) => `<button type="button" data-nb="${n}" aria-pressed="${etat.nbFilms === n}">${t}</button>`).join("")}
        </div>
      </div>
      ${idees.length ? `<div class="idees">${montrees.map((p, i) => `
        <article class="programme">
          <header><b>${p.seances.length} films</b> <span>${echapper(p.seances[0].heure)} → ${finSeance(p.seances.at(-1), etat.reglages) || "?"}</span></header>
          <ol class="etapes">${p.seances.map((s, k) => `${k ? `<li class="lien">${echapper(texteLien(p.liens[k - 1]))}</li>` : ""}${etape(s)}`).join("")}</ol>
          <button type="button" class="secondaire petit" data-programme="${i}">Choisir ce programme</button>
        </article>`).join("")}</div>
        ${idees.length > montrees.length ? `<button type="button" class="lien-jour" data-plus-idees>Voir ${idees.length - montrees.length} autre${idees.length - montrees.length > 1 ? "s" : ""} idée${idees.length - montrees.length > 1 ? "s" : ""}</button>` : ""}`
      : `<p class="vide petit">Aucun enchaînement${etat.nbFilms ? ` de ${etat.nbFilms} films` : ""} possible ce jour-là avec tes règles (${echapper(resumeReglages())}).</p>`}
    </section>`;
  $("soiree").dataset.programmes = JSON.stringify(idees.map(p => p.seances.map(cleSeance)));
}

// --- la journée composée et ce qui peut s'y ajouter ---
function candidats(liste, ou) {
  let cinema = null;
  return liste.map(o => {
    const titre = o.cinema !== cinema ? `<h4 class="salle-ench">${echapper(nomCinema(o.cinema))} <span>${o.trajet === 0 ? "sur place" : `${o.trajet} min de trajet`}</span></h4>` : "";
    cinema = o.cinema;
    const fin = finSeance(o, etat.reglages);
    return `${titre}<button type="button" class="candidat" data-ajouter="${echapper(cleSeance(o))}">
      <b>${echapper(o.heure)}</b> <span class="t">${echapper(o.titre)}${o.v ? ` <i>${echapper(o.v)}</i>` : ""}</span>${raisonPasLibre(o)}
      <small>${ou === "apres" ? texteAttente(o.attente) : `${o.attente < 0 ? `tu arrives ${-o.attente} min après l'heure` : `${o.attente} min d'attente ensuite`}`} · ${fin ? `fin vers ${fin}` : "durée inconnue, comptée 2 h"}</small>
    </button>`;
  }).join("");
}
function dessinerChaine(chaine) {
  const opts = { ...optionsEnch(), choisies: chaine };
  const premier = chaine[0], dernier = chaine.at(-1);
  const apres = enchainementsPossibles(dernier, seancesEnch, { ...opts, sens: "apres" });
  const avant = enchainementsPossibles(premier, seancesEnch, { ...opts, sens: "avant" });
  const passe = etat.jour < aujourdhui();
  const etapes = chaine.map((s, k) => {
    let lien = "";
    if (k) {
      const p = chaine[k - 1], trajet = (etat.trajets || creerTableTrajets()).tempsTrajet(p.cinema, s.cinema);
      const attente = plageSeance(s).debut - plageSeance(p, etat.reglages).fin - (trajet ?? 0);
      lien = `<li class="lien">${trajet == null ? "trajet inconnu" : attente < -etat.reglages.retardTolere ? `<b class="alerte">Les deux films se chevauchent</b>` : echapper(texteLien({ trajet, attente }))}</li>`;
    }
    const resa = !passe && lienReservation(s);
    return lien + etape(s, `${resa ? `<a class="secondaire petit" href="${echapper(resa)}" target="_blank" rel="noopener">Réserver ↗</a>` : ""}
      <button type="button" class="secondaire petit" data-retirer="${echapper(cleSeance(s))}" aria-label="Retirer ${echapper(s.titre)}" title="Retirer de ma journée">✕</button>`);
  }).join("");
  const finDernier = finSeance(dernier, etat.reglages);
  const alerte = etat.alerte ? `<p class="alerte-journee">${echapper(etat.alerte)}</p>` : "";
  etat.alerte = "";
  $("soiree").innerHTML = `
    <section class="bloc-journee" aria-label="Ma journée">
      ${alerte}
      <ol class="etapes">${etapes}</ol>
      <p class="aide petit"><span class="note-calendrier">Déjà sur <a href="#calendrier">ton calendrier</a>. Réserver est facultatif ; vérifie les horaires sur le site de la salle.</span>
        <button type="button" class="lien-discret" id="effacer-journee">Vider ma journée</button></p>
    </section>
    <section class="bloc-suite" aria-labelledby="titre-suite">
      <p class="sur-titre">Et ensuite ?</p>
      <h3 id="titre-suite">Enchaîner après <i>${echapper(dernier.titre)}</i></h3>
      ${finDernier ? `<p class="aide petit">Fin vers ${finDernier}.</p>` : ""}
      ${apres.length ? `<div class="candidats">${candidats(apres, "apres")}</div>`
        : `<div class="fin-options"><p><b>Plus rien à enchaîner après ce film</b> avec tes règles.</p>
            <p class="aide petit">Ta journée est complète. Tu peux allonger l'attente maximale dans « Mes règles » ci-dessous.</p></div>`}
      ${avant.length ? `<details class="avant-ench"><summary>Ou ajouter un film avant <i>${echapper(premier.titre)}</i> (${avant.length})</summary>
        <div class="candidats">${candidats(avant, "avant")}</div></details>` : ""}
    </section>`;
}
$("soiree").addEventListener("click", (ev) => {
  const nb = ev.target.closest("[data-nb]");
  const prog = ev.target.closest("[data-programme]");
  const ajout = ev.target.closest("[data-ajouter]");
  const retrait = ev.target.closest("[data-retirer]");
  if (nb) {
    etat.nbFilms = Number(nb.dataset.nb);
    memoire.ecrire("nbFilms", String(etat.nbFilms));
  } else if (ev.target.closest("[data-plus-idees]")) etat.plusIdees = true;
  else if (prog) {
    const cles = JSON.parse($("soiree").dataset.programmes || "[]")[Number(prog.dataset.programme)] || [];
    enregistrerChaine(cles.map(c => toutes.find(s => cleSeance(s) === c)).filter(Boolean));
  } else if (ev.target.closest("#effacer-journee")) enregistrerChaine([]);
  else if (ajout) {
    const s = seancesEnch.find(x => cleSeance(x) === ajout.dataset.ajouter);
    if (!s) return;
    const chaine = chaineDuJour();
    if (chaine.length >= MAX_PAR_JOUR) return;
    if (!chaine.some(x => memeSeance(x, s))) enregistrerChaine([...chaine, s]);
  } else if (retrait) enregistrerChaine(chaineDuJour().filter(x => cleSeance(x) !== retrait.dataset.retirer));
  else return;
  afficherSeances({ sansCharger: true });
  montrerSuite();
});

// ============================== ma semaine (Programmation automatique) ==============================
// Les films de la semaine de cinéma (mercredi → mardi, d'aujourd'hui au mardi en milieu de semaine), rangés par rubrique, à
// cocher : ceux qu'on veut voir. Tirés de l'index etat/films (une lecture par visite, déjà faite pour la barre des jours).
// Les films de mes salles d'abord ; ceux qui ne passent qu'ailleurs, sous un pli. Le mardi, une fois le programme suivant
// relevé, « Semaine suivante » s'ajoute. Les films déjà au calendrier cette semaine sont cochés d'office.
let indexSemaine = null;          // l'index etat/films, une fois lu
const enregistrerEnvies = () => memoire.ecrire("envies", JSON.stringify(etat.envies));
// films vus ou écartés, et films cochés qu'il reste à programmer (sans eux)
const filmsEcartes = () => new Set([...idsVus(etat.vus), ...idsVus(etat.ecartes)]);
const enviesDe = (semaine) => enviesActives(etat.envies, semaine, filmsEcartes());
const JOURS_COURTS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
const jourCourt = (iso) => `${JOURS_COURTS[new Date(iso + "T12:00:00").getDay()]} ${Number(iso.slice(8))}`;
const plurielS = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;
// séances épinglées pendant la semaine affichée, par film : Map id → [séance épinglée]
function epinglesDeLaSemaine(jours) {
  const res = new Map();
  for (const j of jours) for (const s of etat.soirees[j] || []) {
    const id = String(s.film);
    if (!res.has(id)) res.set(id, []);
    res.get(id).push({ ...s, jour: j });
  }
  return res;
}
async function afficherSemaine() {
  const auj = aujourdhui();
  const semaines = semainesProposees(auj, semaineCompletePubliee);
  // la semaine choisie à la main reste ; sinon la suivante dès qu'elle est relevée
  if (!etat.semaineChoisie || !semaines.some(x => x.id === etat.semaine)) etat.semaine = semaineParDefaut(semaines);
  const semaine = semaines.find(x => x.id === etat.semaine);
  const seg = $("segment-semaine");
  seg.hidden = semaines.length < 2;
  seg.innerHTML = semaines.map(x => `<button type="button" data-semaine="${x.id}" aria-pressed="${x.id === semaine.id}">${x.suivante ? "Semaine suivante" : "Cette semaine"}</button>`).join("");
  $("vo-semaine").checked = etat.vo;
  dessinerRythme(semaine);
  dessinerProgrammation();
  if (!indexSemaine) {
    $("films-semaine").innerHTML = `<p class="vide">Chargement des films de la semaine…</p>`;
    const [index, doubles] = await Promise.all([chargerIndexFilms(), chargerDoubles().catch(() => new Set())]);
    doublesParis = doubles;
    if (!indexValide(index)) {
      $("films-semaine").innerHTML = `<p class="vide">La liste des films n'est pas encore prête. Reviens un peu plus tard.</p>`;
      $("ailleurs-semaine").hidden = true;
      return;
    }
    indexSemaine = index;
    if (location.hash !== "#semaine") return;
  }
  dessinerSemaine(semaine);
}
function dessinerSemaine(semaine) {
  const epingles = epinglesDeLaSemaine(semaine.jours);
  const masques = new Set([...filmsEcartes()].filter(id => !epingles.has(id)));
  const { mes, ailleurs, masques: nbMasques } = filmsDeLaSemaine(indexSemaine, semaine.jours,
    { salles: etat.salles, masques, vo: etat.vo, doubles: doublesParis });
  const coches = new Set([...enviesDe(semaine.id), ...epingles.keys()]);
  const q = simplifier(etat.texteSemaine);
  const trouve = (f) => !q || simplifier(`${f.titre} ${f.titreOriginal || ""}`).includes(q);
  const filtrer = (groupes) => groupes.map(r => ({ ...r, films: r.films.filter(trouve) })).filter(r => r.films.length);
  const mesF = filtrer(mes), ailleursF = filtrer(ailleurs);
  const carte = (f) => {
    const ep = epingles.get(f.id);
    const lieux = f.cinemas.map(nomCinema);
    const ou = f.ailleurs ? `<small class="ou">À ${echapper(lieux.slice(0, 3).join(", "))}${lieux.length > 3 ? ` et ${lieux.length - 3} autre${lieux.length > 4 ? "s" : ""}` : ""}</small>` : "";
    const detail = [minutes(f.duree), f.annee, `${plurielS(f.nbSeances, "séance")} sur ${plurielS(f.nbJours, "jour")}`,
      !f.ailleurs ? plurielS(f.cinemas.length, "salle") : null].filter(Boolean).map(echapper).join(" · ");
    const plus = !f.ailleurs && f.nbAilleurs ? `<small class="ou">Aussi dans ${f.autresCinemas > 1 ? `${f.autresCinemas} autres cinémas` : "un autre cinéma"}</small>` : "";
    const cal = ep ? `<small class="au-cal">Au calendrier : ${ep.map(s => `${jourCourt(s.jour)} ${echapper(s.heure)}`).join(", ")}</small>` : "";
    return `<label class="salle envie${ep ? " fixe" : ""}">
        <input type="checkbox" value="${echapper(f.id)}" ${coches.has(f.id) ? "checked" : ""} ${ep ? "disabled" : ""}>
        ${affiche({ affiche: f.affiche }).replace('class="affiche"', 'class="affiche petite"')}
        <span><b>${echapper(f.titre)}</b>${f.rare ? ` <span class="etiquette-rare" title="Peu de séances cette semaine : à caser en priorité">Rare</span>` : ""}
          <small>${detail}</small>${ou}${plus}${cal}</span>
      </label>`;
  };
  const rubriques = (groupes, prefixe) => groupes.map(r => `
    <section class="rubrique-semaine" id="${prefixe}-${r.id}">
      <h2>${echapper(r.titre)} <small>${plurielS(r.films.length, "film")}</small></h2>
      ${r.films.map(carte).join("")}
    </section>`).join("");
  $("raccourcis-semaine").innerHTML = mesF.length > 1 ? mesF.map(r => `<button type="button" data-aller="semaine-${r.id}">${echapper(r.court)} <small>${r.films.length}</small></button>`).join("") : "";
  $("raccourcis-semaine").hidden = mesF.length < 2;
  const sansSalles = !etat.salles.length;
  $("films-semaine").innerHTML = mesF.length ? rubriques(mesF, "semaine")
    : sansSalles ? `<p class="vide">Choisis d'abord <a href="#salles">tes salles</a> : leurs films de la semaine s'afficheront ici.</p>`
    : `<p class="vide">${q ? `Aucun film de tes salles ne correspond à « ${echapper(etat.texteSemaine)} ».` : "Aucun film dans tes salles pour cette période."}</p>`;
  const nbAilleurs = ailleursF.reduce((t, r) => t + r.films.length, 0);
  $("ailleurs-semaine").hidden = !nbAilleurs;
  $("ailleurs-semaine").open ||= !!q && !mesF.length;
  $("resume-ailleurs").textContent = `Ailleurs : ${plurielS(nbAilleurs, "film")} qui ne passe${nbAilleurs > 1 ? "nt" : ""} pas dans tes salles`;
  $("films-ailleurs").innerHTML = rubriques(ailleursF, "ailleurs");
  $("masques-semaine").textContent = nbMasques ? `${plurielS(nbMasques, "film")} déjà vu${nbMasques > 1 ? "s" : ""} ou « Pas pour moi » ${nbMasques > 1 ? "ne sont" : "n'est"} pas proposé${nbMasques > 1 ? "s" : ""}.` : "";
  majBarreSemaine(semaine, coches);
  if (scenarios) dessinerScenarios();
}
function majBarreSemaine(semaine, coches) {
  const n = coches.size;
  const aPlacer = enviesDe(semaine.id).filter(id => !epinglesDeLaSemaine(semaine.jours).has(id)).length;
  $("barre-semaine").hidden = !n;
  $("choix-semaine").textContent = `${plurielS(n, "film")} coché${n > 1 ? "s" : ""}`;
  $("effacer-envies").hidden = !enviesDe(semaine.id).length;
  $("programmer").hidden = !aPlacer;
  $("programmer").textContent = epinglesDeLaSemaine(semaine.jours).size ? "Compléter ma semaine" : "Programmer ma semaine";
}

// --- Programmation automatique : les meilleurs scénarios pour voir les films cochés (logique/programmation.js) ---
// Les séances viennent de l'index (toutes les salles) ; les séances déjà au calendrier restent ; le rythme, les dispos, les
// empêchements, les trajets et la règle d'enchaînement sont respectés. Le scénario choisi part dans le calendrier.
let scenarios = null;          // { semaine, liste, impossible, conditionsImpossibles } : le dernier calcul
const semaineAffichee = () => semainesProposees(aujourdhui(), semaineCompletePubliee).find(x => x.id === etat.semaine);
async function programmer() {
  const semaine = semaineAffichee();
  if (!semaine || !indexSemaine) return;
  const zone = $("scenarios");
  zone.hidden = false;
  zone.innerHTML = `<p class="vide">Je cherche les meilleurs scénarios…</p>`;
  zone.scrollIntoView({ behavior: "smooth", block: "start" });
  const trajets = (await tableTrajets()) || creerTableTrajets();
  await new Promise(r => setTimeout(r, 30));       // laisse le message s'afficher avant le calcul
  const parJour = seancesParJour(indexSemaine);
  const epingles = epinglesDeLaSemaine(semaine.jours);
  const r = programmerSemaine({
    seances: semaine.jours.flatMap(j => parJour.get(j) || []), jours: semaine.jours,
    films: enviesDe(semaine.id).filter(id => !epingles.has(id)), fixes: [...epingles.values()].flat(),
    rythme: rythmeDeLaSemaine(etat.rythme, semaine.id), salles: etat.salles, trajets, reglages: etat.reglages,
    dispos: etat.dispos, empechements: etat.empechements, maintenant: { jour: aujourdhui(), minutes: maintenantMinutes() },
    vo: etat.vo, doubles: doublesParis, ...reglagesProgrammation(),
  });
  scenarios = { semaine: semaine.id, liste: r.scenarios, impossible: r.impossible, conditionsImpossibles: r.conditionsImpossibles, jourBloquant: r.jourBloquant };
  dessinerScenarios();
}
// préférences et conditions choisies ; les conditions sur un film qui n'est plus coché sont laissées de côté
const reglagesProgrammation = () => ({ preferences: etat.programmation.preferences,
  conditions: conditionsUtiles(etat.programmation.conditions, filmsDuChoix().map(f => f.id)) });
// films cochés de la semaine affichée (et ceux déjà au calendrier), avec leur titre : pour les conditions « tel film tel jour »
function filmsDuChoix() {
  const semaine = semaineAffichee();
  if (!semaine || !indexSemaine) return [];
  const titres = new Map(indexSemaine.films.map(f => [String(f.id), f.t]));
  return [...new Set([...enviesDe(semaine.id), ...epinglesDeLaSemaine(semaine.jours).keys()])]
    .map(id => ({ id, titre: titres.get(id) || id })).sort((a, b) => a.titre.localeCompare(b.titre, "fr"));
}
const enregistrerProgrammation = () => { memoire.ecrire("programmation", JSON.stringify(etat.programmation)); if (scenarios) { scenarios = null; dessinerScenarios(); } };
const JOURS_ORDRE_CINE = ["mercredi", "jeudi", "vendredi", "samedi", "dimanche", "lundi", "mardi"];
const choixJour = (id, voulu = "samedi", tous = false) => `<select id="${id}" aria-label="Jour">${tous ? `<option value="">chaque jour</option>` : ""}${JOURS_ORDRE_CINE.map(j => `<option value="${j}" ${j === voulu ? "selected" : ""}>${j}</option>`).join("")}</select>`;
const texteCondition = (c) => c.id === "auMoins" ? `Au moins ${plurielS(c.n, "film")} le ${c.jour}`
  : c.id === "filmJour" ? `Voir « ${c.titre || c.film} » le ${c.jour}` : c.id === "pasFilmJour" ? `Ne pas voir « ${c.titre || c.film} » le ${c.jour}`
  : c.id === "finAvant" ? `Fini avant ${c.heure.replace(":", " h ")}${c.jour ? ` le ${c.jour}` : " chaque jour"}` : c.id === "enchainer" ? `Plusieurs films le même jour : les enchaîner (au plus ${bornesAttente(etat.reglages).max} min d'attente, comme dans « Ma journée »)` : "Un seul cinéma par jour";
function dessinerProgrammation() {
  const { preferences, conditions } = etat.programmation;
  $("resume-programmation").textContent = "Mes préférences et conditions";   // sans le nombre de préférences et conditions (demande de Julien, 23 déc. 2026)
  $("liste-preferences").innerHTML = PREFERENCES.map(p => {
    const rang = preferences.findIndex(x => x.id === p.id), choisie = rang >= 0;
    return `<li class="${choisie ? "choisie" : ""}"><label class="bascule"><input type="checkbox" data-preference="${p.id}" ${choisie ? "checked" : ""}>
        ${choisie ? `<span class="rang">${rang + 1}</span>` : ""} ${echapper(p.titre)}</label>
        ${p.avecJour ? choixJour(`jour-preference`, preferences.find(x => x.id === "jour")?.jour || "samedi") : ""}
        ${p.avecMode ? `<select id="mode-preference" aria-label="Répartition des films">${MODES_REPARTITION.map(m => `<option value="${m.id}" ${(preferences.find(x => x.id === "repartition")?.mode || "etaler") === m.id ? "selected" : ""}>${echapper(m.titre)}</option>`).join("")}</select>` : ""}
        ${choisie && rang > 0 ? `<button type="button" class="lien-jour" data-monter="${p.id}">Monter</button>` : ""}</li>`;
  }).join("");
  $("liste-conditions").innerHTML = conditions.length ? conditions.map((c, i) => `<li><span>${echapper(texteCondition(c))}</span>
      <button type="button" class="fermer" data-retirer-condition="${i}" aria-label="Retirer cette condition">✕</button></li>`).join("")
    : `<li class="vide petit">Aucune condition.</li>`;
  dessinerChampsCondition();
}
function dessinerChampsCondition() {
  const type = $("type-condition").value;
  const films = filmsDuChoix();
  $("champs-condition").innerHTML = type === "auMoins" ? `<input type="number" id="n-condition" min="1" max="6" value="1" aria-label="Nombre de films"> ${choixJour("jour-condition")}`
    : type === "filmJour" || type === "pasFilmJour" ? (films.length ? `<select id="film-condition" aria-label="Film">${films.map(f => `<option value="${echapper(f.id)}">${echapper(f.titre)}</option>`).join("")}</select> ${choixJour("jour-condition")}` : `<small>Coche d'abord des films.</small>`)
    : type === "finAvant" ? `<input type="time" id="heure-condition" value="23:00" aria-label="Heure"> ${choixJour("jour-condition", "", true)}` : "";
}
$("choix-programmation").addEventListener("change", (ev) => {
  const c = ev.target;
  if (c.dataset.preference) {
    const p = c.dataset.preference;
    etat.programmation = basculerPreference(etat.programmation, p, p === "jour" ? $("jour-preference")?.value : p === "repartition" ? $("mode-preference")?.value : null);
  } else if (c.id === "jour-preference") {
    etat.programmation = reglerPreference(etat.programmation, "jour", c.value);
  } else if (c.id === "mode-preference") {
    etat.programmation = reglerPreference(etat.programmation, "repartition", c.value);
  } else if (c.id === "type-condition") { dessinerChampsCondition(); return; }
  else return;
  enregistrerProgrammation();
  dessinerProgrammation();
});
$("choix-programmation").addEventListener("click", (ev) => {
  const m = ev.target.closest("[data-monter]");
  const r = ev.target.closest("[data-retirer-condition]");
  if (m) etat.programmation = monterPreference(etat.programmation, m.dataset.monter);
  else if (r) etat.programmation = { ...etat.programmation, conditions: etat.programmation.conditions.filter((_, i) => i !== Number(r.dataset.retirerCondition)) };
  else return;
  enregistrerProgrammation();
  dessinerProgrammation();
});
$("ajout-condition").addEventListener("submit", (ev) => {
  ev.preventDefault();
  const id = $("type-condition").value;
  const film = $("film-condition")?.value;
  const c = conditionValide({ id, n: $("n-condition")?.value, jour: $("jour-condition")?.value || null, heure: $("heure-condition")?.value,
    film, titre: filmsDuChoix().find(f => f.id === film)?.titre });
  if (!c || etat.programmation.conditions.some(x => JSON.stringify(x) === JSON.stringify(c))) return;
  etat.programmation = { ...etat.programmation, conditions: [...etat.programmation.conditions, c] };
  enregistrerProgrammation();
  dessinerProgrammation();
});
const heureMin = (m) => versHeure(Math.round(m));
function dessinerScenarios() {
  const zone = $("scenarios");
  if (!scenarios || scenarios.semaine !== etat.semaine) { zone.hidden = true; return; }
  zone.hidden = false;
  const { liste, impossible, conditionsImpossibles, jourBloquant } = scenarios;
  const blocage = `Aucun scénario ne respecte toutes tes conditions obligatoires${jourBloquant ? ` (le ${jourBloquant}, elles ne peuvent pas être tenues ensemble)` : ""}.`;
  const fermer = `<button type="button" class="fermer" id="fermer-scenarios" aria-label="Fermer les scénarios">✕</button>`;
  if (!liste.length) {
    zone.innerHTML = `<header class="tete-scenarios"><h2>Programmation automatique</h2>${fermer}</header>
      <p class="vide petit">${conditionsImpossibles ? `${blocage} Essaie d'en retirer une.`
        : "Aucun des films cochés ne peut être casé cette semaine."}</p>${listeManquants(impossible)}`;
    return;
  }
  const nbVoulus = liste[0].nb + liste[0].manquants.length;
  zone.innerHTML = `<header class="tete-scenarios"><h2>${liste.length > 1 ? `${liste.length} scénarios` : "Un scénario"} <small>${liste[0].nb === nbVoulus ? "tous tes films casés" : `${liste[0].nb} film${liste[0].nb > 1 ? "s" : ""} sur ${nbVoulus}`}</small></h2>${fermer}</header>
    ${conditionsImpossibles ? `<p class="manque">${echapper(blocage)} Voici le meilleur en retirant une condition.</p>` : ""}
    ${liste.map((sc, i) => `
      <details class="scenario${sc.unDeMoins || sc.sansCondition ? " variante" : ""}" ${i === 0 ? "open" : ""}>
        <summary><b>Scénario ${i + 1}</b>${sc.unDeMoins ? ` <span class="etiquette-rubrique">1 film de moins</span>` : ""}${sc.auDela?.length ? ` <span class="etiquette-rubrique">au-delà de ton rythme</span>` : ""}${sc.sansCondition ? ` <span class="etiquette-rubrique">sans « ${echapper(texteCondition(sc.sansCondition))} »</span>` : ""}</summary>
        ${listeAuDela(sc.auDela)}${listeManquants(sc.manquants)}
        <ol class="jours-scenario">${sc.parJour.map(j => `
          <li><b class="jour-sc">${jourCourt(j.jour)}</b><ul>${j.seances.map(x => `
            ${x.trajet != null && x.attente <= 120 ? `<li class="lien-sc">${echapper(texteLien({ trajet: x.trajet, attente: x.attente }))}</li>` : ""}
            <li class="seance-sc${x.fixe ? " fixe" : ""}"><span class="h">${heureMin(x.debut)}–${heureMin(x.fin)}</span>
              <span><b>${echapper(x.titre || "")}</b> · ${echapper(nomCinema(x.cinema))}${x.ailleurs ? ` <span class="etiquette-rubrique">hors de tes salles</span>` : ""}${x.fixe ? ` <small>déjà au calendrier</small>` : ""}</span></li>`).join("")}
          </ul></li>`).join("")}
        </ol>
        <p class="actions-sc"><button type="button" class="bouton" data-adopter="${i}">Ajouter au calendrier</button></p>
      </details>`).join("")}`;
}
// « Plus que ton rythme : lun. 28 (1 film au lieu de 0) »
const listeAuDela = (l) => l?.length ? `<p class="manque">Plus que ton rythme : ${l.map(x => `<b>${jourCourt(x.jour)}</b> (${plurielS(x.nb, "film")} au lieu de ${x.rythme})`).join(", ")}.</p>` : "";
const listeManquants = (l) => l?.length ? `<p class="manque">Il manque : ${l.map(m => `<b>${echapper(m.titre)}</b> (${echapper(m.raison)})`).join(", ")}.</p>` : "";
function adopterScenario(i) {
  const sc = scenarios?.liste[i];
  if (!sc) return;
  let n = 0;
  for (const s of sc.nouvelles) {
    const l = etat.soirees[s.jour] || [];
    if (l.length >= MAX_PAR_JOUR || estEpinglee(etat.soirees, s)) continue;
    etat.soirees = { ...etat.soirees, [s.jour]: [...l, versEpingle(s)] };
    n++;
  }
  enregistrerSoirees();
  scenarios = null;
  afficherSemaine();
  const zone = $("scenarios");
  zone.hidden = false;
  zone.innerHTML = `<p class="ajoute">${n ? `${plurielS(n, "séance")} ajoutée${n > 1 ? "s" : ""} à ton calendrier.` : "Ces séances étaient déjà dans ton calendrier."}
    <a class="bouton" href="#calendrier">Voir mon calendrier</a></p>`;
  zone.scrollIntoView({ behavior: "smooth", block: "start" });
}
$("programmer").addEventListener("click", programmer);
$("scenarios").addEventListener("click", (ev) => {
  const a = ev.target.closest("[data-adopter]");
  if (a) { adopterScenario(Number(a.dataset.adopter)); return; }
  if (ev.target.closest("#fermer-scenarios")) { scenarios = null; dessinerScenarios(); }
});
// Rythme de la semaine : une ligne par jour, du mercredi au mardi ; les jours passés sont grisés.
const enregistrerRythme = () => memoire.ecrire("rythme", JSON.stringify(etat.rythme));
function dessinerRythme(semaine) {
  const g = rythmeDeLaSemaine(etat.rythme, semaine.id);
  const jours = Array.from({ length: 7 }, (_, i) => plusJours(semaine.id, i));
  const restants = new Set(semaine.jours);
  const total = semaine.jours.reduce((t, j) => t + g[JOURS[(new Date(j + "T12:00:00").getDay() + 6) % 7]], 0);
  const modifiee = semaineModifiee(etat.rythme, semaine.id);
  $("resume-rythme").innerHTML = `Mon rythme : <b>${plurielS(total, "film")} au plus</b> ${semaine.jours.length > 1 ? "d'ici mardi" : "aujourd'hui"}`;
  $("grille-rythme").innerHTML = jours.map(j => {
    const nom = JOURS[(new Date(j + "T12:00:00").getDay() + 6) % 7], n = g[nom], passe = !restants.has(j);
    return `<div class="jour-rythme${passe ? " passe" : ""}">
        <span>${jourCourt(j)}</span>
        <button type="button" class="pas" data-rythme="${nom}" data-pas="-1" aria-label="Un film de moins le ${nom}" ${passe || n <= 0 ? "disabled" : ""}>−</button>
        <output aria-label="${nom}">${n}</output>
        <button type="button" class="pas" data-rythme="${nom}" data-pas="1" aria-label="Un film de plus le ${nom}" ${passe || n >= RYTHME_MAX ? "disabled" : ""}>+</button>
      </div>`;
  }).join("");
  $("rythme-base").hidden = !modifiee;
  $("rythme-garder").hidden = !modifiee;
}
$("grille-rythme").addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-rythme]");
  if (!b) return;
  const g = rythmeDeLaSemaine(etat.rythme, etat.semaine);
  etat.rythme = changerRythme(etat.rythme, etat.semaine, b.dataset.rythme, g[b.dataset.rythme] + Number(b.dataset.pas));
  enregistrerRythme();
  afficherSemaine();
});
$("rythme-base").addEventListener("click", () => { etat.rythme = revenirALaBase(etat.rythme, etat.semaine); enregistrerRythme(); afficherSemaine(); });
$("rythme-garder").addEventListener("click", () => { etat.rythme = garderCommeBase(etat.rythme, etat.semaine); enregistrerRythme(); afficherSemaine(); });
$("vue-semaine").addEventListener("change", (ev) => {
  const c = ev.target;
  if (c.id === "vo-semaine") { etat.vo = c.checked; memoire.ecrire("vo", etat.vo ? "1" : "0"); $("vo").checked = etat.vo; afficherSemaine(); return; }
  if (c.type !== "checkbox" || !c.closest("#films-semaine, #films-ailleurs") || c.disabled) return;
  etat.envies = basculerEnvie(etat.envies, etat.semaine, c.value, c.checked);
  enregistrerEnvies();
  if (scenarios) { scenarios = null; dessinerScenarios(); }
  const semaine = semainesProposees(aujourdhui(), semaineCompletePubliee).find(x => x.id === etat.semaine);
  if (semaine) majBarreSemaine(semaine, new Set([...enviesDe(semaine.id), ...epinglesDeLaSemaine(semaine.jours).keys()]));
});
$("vue-semaine").addEventListener("click", (ev) => {
  const sem = ev.target.closest("[data-semaine]");
  if (sem) { etat.semaine = sem.dataset.semaine; etat.semaineChoisie = true; afficherSemaine(); return; }
  const aller = ev.target.closest("[data-aller]");
  if (aller) $(aller.dataset.aller)?.scrollIntoView({ behavior: "smooth", block: "start" });
});
$("effacer-envies").addEventListener("click", () => {
  const { [etat.semaine]: _, ...reste } = etat.envies;
  etat.envies = reste;
  enregistrerEnvies();
  afficherSemaine();
});
let minuteurSemaine = null;
$("cherche-semaine").addEventListener("input", (ev) => {
  clearTimeout(minuteurSemaine);
  minuteurSemaine = setTimeout(() => { etat.texteSemaine = ev.target.value; afficherSemaine(); }, 150);
});
$("vue-semaine").addEventListener("error", (ev) => {
  const img = ev.target;
  if (img.tagName !== "IMG") return;
  if (img.dataset.originale && img.src !== img.dataset.originale) img.src = img.dataset.originale;
  else img.replaceWith(Object.assign(document.createElement("div"), { className: "affiche petite" }));
}, true);

// ============================== calendrier (étape 7) ==============================
// Les séances des journées composées sur la page Séances, semaine par semaine (du mercredi au mardi, comme les semaines de cinéma), à partir de la semaine en cours.
// Sur un écran large, une grille de 7 jours ; sur téléphone, la liste des jours qui ont une séance.
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const dateCourte = (iso) => `${Number(iso.slice(8))}${iso.slice(8) === "01" ? "er" : ""} ${MOIS[Number(iso.slice(5, 7)) - 1]}`;
async function afficherCalendrier() {
  majCompteur();
  const auj = aujourdhui();
  const options = { trajets: etat.trajets, reglages: etat.reglages };
  const n = nbAVenir(etat.soirees, auj);
  $("resume-cal").textContent = n ? `${n} séance${n > 1 ? "s" : ""} à venir.` : "";
  $("exporter-cal").hidden = !n;
  if (!Object.keys(etat.soirees).length) {
    $("calendrier").innerHTML = `<div class="carte invitation"><h2>Rien d'épinglé pour l'instant</h2>
      <p>Sur la page Séances, touche un horaire ou choisis une idée de programme pour composer ta journée :
        tes séances s'afficheront ici.</p>
      <p><a class="bouton" href="#seances">Voir les séances</a></p></div>`;
    return;
  }
  $("calendrier").innerHTML = semainesCalendrier(etat.soirees, auj).map(sem => {
    const nb = sem.jours.reduce((t, j) => t + (etat.soirees[j.iso]?.length || 0), 0);
    return `<section class="semaine">
      <h2>Semaine du ${dateCourte(sem.debut)} au ${dateCourte(sem.jours[6].iso)} <small>${nb ? `${nb} séance${nb > 1 ? "s" : ""}` : "rien d'épinglé"}</small></h2>
      <div class="grille-cal">${sem.jours.map(j => celluleJour(j, seancesDuJour(etat.soirees, j.iso, options), auj)).join("")}</div>
    </section>`;
  }).join("");
  // les trajets servent à repérer les enchaînements trop serrés : on redessine quand la table arrive
  if (!etat.trajets && etat.salles.length) { if (await tableTrajets()) afficherCalendrier(); }
}
function celluleJour(j, seances, auj) {
  const enchainable = !j.passe && j.iso <= plusJours(auj, HORIZON_JOURS);
  return `<div class="jour-cal ${seances.length ? "" : "vide"} ${j.passe ? "passe" : ""} ${j.aujourdhui ? "auj" : ""}">
    <h3><span class="nom-jour">${j.nom.slice(0, 3)}<span class="long">${j.nom.slice(3)}</span></span> ${Number(j.iso.slice(8))}${j.aujourdhui ? ` <em>aujourd'hui</em>` : ""}</h3>
    ${seances.map(s => blocSeance(s, j)).join("")}
    ${enchainable ? `<button type="button" class="lien-jour" data-enchainer="${j.iso}">${seances.length ? "Compléter la journée" : "Composer ce jour"}</button>` : ""}
  </div>`;
}
function blocSeance(s, j) {
  const fin = finSeance(s, etat.reglages), resa = lienReservation(s);
  const alerte = s.etat === "conflit" ? `<b class="alerte">${s.conflit?.cause === "trajet" ? `Pas le temps ${s.conflit.apres ? "après" : "avant"} ${echapper(s.avec?.titre || "une autre séance")}`
      : `Chevauche ${echapper(s.avec?.titre || "une autre séance")}`}</b>`
    : s.etat === "serre" ? `<b class="alerte douce">Enchaînement serré</b>` : "";
  return `<article class="seance-cal ${s.etat}">
    <p class="heure">${echapper(s.heure)}${fin ? `–${fin}` : ""}${s.v ? ` <i>${echapper(s.v)}</i>` : ""}</p>
    <p class="titre">${echapper(s.titre || "Séance épinglée")}</p>
    <p class="lieu-cal">${echapper(nomCinema(s.cinema))}</p>
    ${alerte}
    <p class="actions-cal">${resa && !j.passe ? `<a href="${echapper(resa)}" target="_blank" rel="noopener">Réserver ↗</a>` : ""}
      <button type="button" data-desepingler="${echapper(`${j.iso}|${cleEpingle(s)}`)}" aria-label="Retirer ${echapper(s.titre || "la séance")} du calendrier">Retirer</button></p>
  </article>`;
}
$("calendrier").addEventListener("click", (ev) => {
  const r = ev.target.closest("[data-desepingler]"), e = ev.target.closest("[data-enchainer]");
  if (r) {
    const [jour, ...reste] = r.dataset.desepingler.split("|"), cle = reste.join("|");
    const s = (etat.soirees[jour] || []).find(x => cleEpingle(x) === cle);
    if (!s) return;
    etat.soirees = basculerEpingle(etat.soirees, { ...s, jour });
    enregistrerSoirees();
    afficherCalendrier();
  } else if (e) {
    etat.jour = jourVoulu = e.dataset.enchainer;
    jourImpose = true;
    etat.plusIdees = false;
    location.hash = "#seances";
    setTimeout(() => { ouvrirPanneau(); retourCalendrier = true; }, 300);
  }
});
// export vers l'agenda du téléphone ou de l'ordinateur (Google Agenda, Apple Calendrier, Outlook)
$("exporter-cal").addEventListener("click", () => {
  const texte = fichierIcs(etat.soirees, { cinemas: etat.parId, lien: lienReservation, depuis: aujourdhui(), reglages: etat.reglages });
  const url = URL.createObjectURL(new Blob([texte], { type: "text/calendar;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: `cine-prog-${aujourdhui()}.ics` });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  $("info-cal").textContent = "Fichier téléchargé : ouvre-le pour ajouter tes séances à ton agenda. Refais-le après chaque changement.";
});

// ============================== compte Google facultatif (étape 8) ==============================
// Sans compte, rien ne change. Connecté, les réglages de cet appareil et ceux du compte sont fusionnés,
// puis chaque modification est recopiée dans le compte quelques secondes plus tard.
const DEJA_CONNECTE = "cineprog._compte";       // uid du dernier compte connecté sur cet appareil
const lireLocal = () => {
  const dates = lireDates(), res = {}, presentes = {};
  try { for (const k of Object.keys(localStorage)) if (k.startsWith("cineprog.")) presentes[k.slice(9)] = localStorage.getItem(k); } catch {}
  for (const cle of clesCopiees(presentes)) { const v = presentes[cle]; if (v != null) res[cle] = { v, t: Number(dates[cle]) || 0 }; }
  return res;
};
const heureCourte = () => new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
function messageCompte(texte) { compte.etat = texte; if (location.hash === "#compte") afficherCompte(); }

// Bouton du compte dans l'en-tête, sur toutes les pages : « Se connecter » (avec le G de Google) tant qu'on n'est pas connecté,
// l'initiale du compte avec une pastille verte une fois connecté. Il ouvre la connexion Google, ou la page « Mes appareils ».
const LOGO_GOOGLE = `<svg class="g" viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.6 5.9c4.4-4.1 6.7-10.1 6.7-17.3z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-2.9-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.8-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.2 1.5-4.9 2.3-8.3 2.3-6.2 0-11.5-4.1-13.4-9.8l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>`;
const boutonCompte = document.createElement("button");
boutonCompte.type = "button";
boutonCompte.className = "bouton-compte";
document.querySelector(".entete").appendChild(boutonCompte);
function majBoutonCompte() {
  const u = compte.utilisateur;
  // déjà connecté sur cet appareil : en attendant que Google le confirme, on montre un rond vide plutôt que « Se connecter »
  let attente = false;
  if (!u && !compte.module && !compte.echec) { try { attente = !!localStorage.getItem(DEJA_CONNECTE); } catch {} }
  boutonCompte.classList.toggle("connecte", !!u || attente);
  if (attente) {
    boutonCompte.innerHTML = `<span class="avatar" aria-hidden="true"></span><span class="libelle-compte">Mon compte</span>`;
    boutonCompte.title = "Mes appareils";
    boutonCompte.setAttribute("aria-label", "Mon compte");
  } else if (u) {
    const initiale = (u.nom || u.email || "?").trim().charAt(0).toUpperCase();
    boutonCompte.innerHTML = `<span class="avatar" aria-hidden="true">${echapper(initiale)}</span><span class="libelle-compte">Connecté</span>`;
    boutonCompte.title = `Connecté avec ${u.email || "Google"} : tes réglages te suivent sur tous tes appareils`;
    boutonCompte.setAttribute("aria-label", `Mon compte, connecté avec ${u.email || "Google"}`);
  } else {
    boutonCompte.innerHTML = `${LOGO_GOOGLE}<span class="libelle-compte">Se connecter</span>`;
    boutonCompte.title = "Se connecter avec Google pour retrouver tes réglages sur tous tes appareils (facultatif)";
    boutonCompte.setAttribute("aria-label", "Se connecter avec Google (facultatif)");
  }
}
majBoutonCompte();
// Connexion Google, depuis l'en-tête ou depuis la page « Mes appareils ». Rend vrai si la connexion a abouti.
const explicationEchec = (e) =>
  e?.code === "auth/popup-closed-by-user" || e?.code === "auth/cancelled-popup-request" || e?.code === "auth/redirect-cancelled-by-user" ? ""
  : e?.code === "auth/popup-blocked" ? "Ton navigateur a bloqué la fenêtre de connexion : autorise-la puis réessaie."
  : e?.code === "auth/network-request-failed" ? "Impossible de joindre Google. Vérifie ta connexion et réessaie."
  : `La connexion n'a pas abouti${e?.code ? ` (${e.code.replace("auth/", "")})` : ""}. Réessaie dans un instant.`;
async function lancerConnexion() {
  const m = await moduleCompte();
  messageCompte(m.parRedirection() ? "Connexion… la page va s'ouvrir chez Google, puis revenir ici." : "Connexion…");
  try { await m.connecter(); return true; }
  catch (e) { messageCompte(explicationEchec(e)); return false; }
}
boutonCompte.addEventListener("click", async () => {
  if (boutonCompte.classList.contains("connecte")) { location.hash = "#compte"; return; }
  boutonCompte.disabled = true;
  try {
    if (!(await lancerConnexion()) && compte.etat) location.hash = "#compte";   // l'explication de l'échec est sur la page
  } catch {
    messageCompte("Impossible de joindre le service de connexion. Vérifie ta connexion et réessaie.");
    location.hash = "#compte";
  } finally { boutonCompte.disabled = false; }
});

async function finirConnexionRedirigee() {
  try {
    const m = await moduleCompte();
    if (!m.redirectionEnCours()) { await m.finirRedirection().catch(() => {}); return; }
    messageCompte("Connexion…");
    if (!(await m.finirRedirection())) messageCompte("");
  } catch (e) {
    messageCompte(explicationEchec(e));
    if (compte.etat) location.hash = "#compte";        // l'explication de l'échec est sur la page
  }
}
async function moduleCompte() {
  if (!compte.module) {
    compte.module = await import("./compte.js");
    await compte.module.suivreConnexion(quandConnexion);
  }
  return compte.module;
}
async function quandConnexion(u) {
  const avant = compte.utilisateur;
  compte.utilisateur = u;
  compte.pret = false;
  majBoutonCompte();
  await majAdmin();
  if (!u) {
    try { localStorage.removeItem(DEJA_CONNECTE); } catch {}
    if (avant && !compte.etat.startsWith("Ton compte")) messageCompte("Déconnecté. Tes réglages restent sur cet appareil.");
    return;
  }
  let premiere = true;
  try { premiere = localStorage.getItem(DEJA_CONNECTE) !== u.uid; } catch {}
  try {
    const { donnees, versLocal, versDistant } = fusionner(lireLocal(), await compte.module.lireCompte(), { premiere });
    const dates = lireDates();
    for (const cle of versLocal) { try { localStorage.setItem(`cineprog.${cle}`, donnees[cle].v); dates[cle] = donnees[cle].t; } catch {} }
    try { localStorage.setItem("cineprog._dates", JSON.stringify(dates)); } catch {}
    if (versDistant) await compte.module.ecrireCompte(donnees);
    try { localStorage.setItem(DEJA_CONNECTE, u.uid); } catch {}
    compte.pret = true;
    if (versLocal.length) { rechargerEtat(); majCompteur(); if (etat.cinemas.length) afficherOnglet(); }
    messageCompte(`Réglages à jour à ${heureCourte()}.`);
  } catch {
    messageCompte("Impossible de joindre ton compte pour le moment : tes réglages restent sur cet appareil. Recharge la page pour réessayer.");
  }
}
// recopie dans le compte, 2 secondes après la dernière modification
function programmerCopie() {
  if (!compte.pret) return;
  clearTimeout(compte.minuteur);
  compte.minuteur = setTimeout(async () => {
    try {
      const local = lireLocal();
      await compte.module.ecrireCompte(local);
      messageCompte(`Réglages à jour à ${heureCourte()}.`);
    } catch { messageCompte("La dernière modification n'a pas pu être copiée dans ton compte. Elle reste sur cet appareil."); }
  }, 2000);
}

function afficherCompte() {
  const u = compte.utilisateur;
  $("compte").innerHTML = u ? `
    <div class="carte bloc">
      <h2>Connecté</h2>
      <p>${echapper(u.nom || "")}${u.nom ? " · " : ""}<b>${echapper(u.email || "")}</b></p>
      <p class="aide petit" aria-live="polite">${echapper(compte.etat)}</p>
      <div class="actions">
        <button type="button" class="secondaire" data-compte="exporter">Télécharger mes données</button>
        <button type="button" class="secondaire" data-compte="deconnecter">Me déconnecter</button>
      </div>
    </div>
    <div class="carte bloc">
      <h2>Supprimer mon compte</h2>
      <div class="actions"><button type="button" class="secondaire danger" data-compte="supprimer">${compte.confirmer ? "Confirmer : tout supprimer" : "Supprimer mon compte et mes données"}</button></div>
    </div>` : `
    <div class="carte bloc">
      <h2>Retrouver mes réglages sur mes autres appareils</h2>
      <p class="aide petit" aria-live="polite">${echapper(compte.etat)}</p>
      <div class="actions"><button type="button" class="bouton" data-compte="connecter">Se connecter avec Google</button></div>
      <p class="aide petit">Détails dans la <a href="confidentialite.html">page confidentialité</a>.</p>
    </div>`;
}
$("compte").addEventListener("click", async (ev) => {
  const b = ev.target.closest("[data-compte]");
  if (!b) return;
  const action = b.dataset.compte;
  b.disabled = true;
  try {
    const m = await moduleCompte();
    if (action === "connecter") await lancerConnexion();
    else if (action === "deconnecter") {
      clearTimeout(compte.minuteur);
      await m.deconnecter();
    } else if (action === "exporter") {
      const texte = exportDonnees({ email: compte.utilisateur?.email, uid: compte.utilisateur?.uid, donnees: await m.lireCompte(), site: location.origin });
      const url = URL.createObjectURL(new Blob([texte], { type: "application/json" }));
      const a = Object.assign(document.createElement("a"), { href: url, download: `cine-prog-mes-donnees-${aujourdhui()}.json` });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } else if (action === "supprimer") {
      if (!compte.confirmer) { compte.confirmer = true; return; }       // deuxième clic pour confirmer
      compte.confirmer = false;
      clearTimeout(compte.minuteur);
      compte.pret = false;
      await m.supprimerCompte();
      messageCompte("Ton compte et la copie de tes réglages sont supprimés.");
    }
  } catch {
    messageCompte("Ça n'a pas marché. Vérifie ta connexion et réessaie.");
  } finally { b.disabled = false; afficherCompte(); }
});

// ============================== MatchCut France : ajouter ou retirer une ville ==============================
// Les demandes sont exécutées au passage suivant du relevé (releve/france.js).
async function majAdmin() {
  if (!VILLE) return;
  try { compte.admin = !!compte.utilisateur && await compte.module.estAdmin(); } catch { compte.admin = false; }
  $("lien-villes").hidden = !compte.admin;
  if (location.hash === "#villes" && etat.cinemas.length) afficherOnglet();
}
let retraitVille = null;        // premier clic sur « Retirer » fait pour cette ville
async function afficherVilles() {
  let villes, demandes;
  try { [villes, demandes] = await Promise.all([chargerVilles(), compte.module.lireDemandes()]); }
  catch { $("liste-villes").innerHTML = `<p class="vide">Impossible de lire les villes pour le moment.</p>`; return; }
  const enCours = new Map(demandes.map(d => [d.id, d]));
  const statut = (d) => d.erreur || (d.retirer ? "Retirée au prochain relevé" : "Prête après le prochain relevé");
  const lignes = [...villes.filter(v => !enCours.has(v.id)), ...demandes].sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
  $("liste-villes").innerHTML = lignes.map(v => { const d = enCours.get(v.id); return `
    <div class="empechement">
      <span><b>${echapper(v.nom)}</b>${d ? `<small>${echapper(statut(d))}</small>` : ""}</span>
      ${d ? `<button type="button" class="secondaire" data-annuler-ville="${echapper(v.id)}">Annuler</button>`
        : `<button type="button" class="secondaire ${retraitVille === v.id ? "danger" : ""}" data-retirer-ville="${echapper(v.id)}" data-nom="${echapper(v.nom)}">${retraitVille === v.id ? "Confirmer" : "Retirer"}</button>`}
    </div>`; }).join("");
}
$("form-ville").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const nom = $("ville-nom").value.replace(/\s+/g, " ").trim(), id = idVille(nom);
  if (!id) return messageForm("etat-ville", "Écris le nom de la ville.", "erreur");
  try {
    await compte.module.demanderVille(id, { nom, communes: lireCommunes(nom, $("ville-communes").value) });
    ev.target.reset();
    messageForm("etat-ville", `${nom} sera prête après le prochain relevé.`, "ok");
  } catch { messageForm("etat-ville", "Ça n'a pas marché. Réessaie dans un instant.", "erreur"); }
  afficherVilles();
});
$("liste-villes").addEventListener("click", async (ev) => {
  const r = ev.target.closest("[data-retirer-ville]"), a = ev.target.closest("[data-annuler-ville]");
  if (!r && !a) return;
  try {
    if (a) await compte.module.annulerDemande(a.dataset.annulerVille);
    else if (retraitVille !== r.dataset.retirerVille) retraitVille = r.dataset.retirerVille;      // deuxième clic pour confirmer
    else { retraitVille = null; await compte.module.demanderVille(r.dataset.retirerVille, { nom: r.dataset.nom, retirer: true }); }
  } catch { messageForm("etat-ville", "Ça n'a pas marché. Réessaie dans un instant.", "erreur"); }
  afficherVilles();
});

// ============================== « Quoi de neuf » ==============================
// À la première visite qui suit le relevé complet du mardi, une fenêtre liste les nouveaux films de la semaine dans mes salles
// (demande de Julien, 15 décembre 2026). On peut y cocher les films qu'on veut voir : ce sont les mêmes cases que la page
// Programmer (envies de la semaine), et « Programmer » y mène (demande de Julien, 22 décembre 2026). Le bandeau
// « Quoi de neuf » en haut des pages Séances et Programmer la rouvre pendant toute la semaine.
// cineprog.quoi-de-neuf (ce navigateur seulement) : { semaine, salles, groupes } de la dernière fenêtre préparée. Elle n'est
// préparée qu'une fois par semaine (une lecture de la base), ou de nouveau si les salles ont changé (copie locale, sinon une lecture).
const fenetreNouveautes = $("quoi-de-neuf");
function lireQuoiDeNeuf() { try { const x = JSON.parse(memoire.lire("quoi-de-neuf") || "null"); return x && typeof x === "object" ? x : null; } catch { return null; } }
// les nouveautés à montrer : sans les films vus ou écartés, qu'on cocherait pour rien
function groupesNouveaux(vu) {
  const masques = filmsEcartes();
  return (vu?.groupes || []).map(g => ({ ...g, films: g.films.filter(f => !masques.has(String(f.id))) })).filter(g => g.films.length);
}
let semaineNouveautes = null;       // semaine du dernier relevé complet (etat/releve), connue une fois quoiDeNeuf() passé
// l'écran d'ouverture (ouverture.js) passe avant : la fenêtre attend qu'il soit retiré
const apresOuverture = () => new Promise(fini => {
  const racine = document.documentElement;
  if (!racine.classList.contains("ouverture")) return fini();
  const obs = new MutationObserver(() => { if (!racine.classList.contains("ouverture")) { obs.disconnect(); fini(); } });
  obs.observe(racine, { attributes: true, attributeFilter: ["class"] });
});
const nbNouveaux = (groupes) => new Set(groupes.flatMap(g => g.films.map(f => f.id))).size;
const cochesNouveautes = (semaine) => new Set(enviesDe(semaine));
function dessinerNouveautes({ semaine, groupes }) {
  const n = nbNouveaux(groupes), coches = cochesNouveautes(semaine);
  $("semaine-nouveautes").textContent = `Semaine du ${libelleJour(semaine, aujourdhui()).long}`;
  $("corps-nouveautes").innerHTML = `<p class="intro">${n} nouveau${n > 1 ? "x" : ""} film${n > 1 ? "s" : ""} dans ${groupes.length > 1 ? `${groupes.length} de tes salles` : "une de tes salles"}, par rapport à la semaine dernière. Coche ceux que tu veux voir : tu les retrouveras cochés dans Programmer.</p>`
    + groupes.map(g => `<section class="salle-neuve"><h3>${echapper(nomCinema(g.cinema))}</h3>${g.films.map(f => `<label class="salle envie">
        <input type="checkbox" value="${echapper(f.id)}" ${coches.has(f.id) ? "checked" : ""}>
        ${affiche({ affiche: f.p }).replace('class="affiche"', 'class="affiche petite"')}
        <span><b>${echapper(f.t)}</b>${f.jour > semaine ? `<small>à partir du ${echapper(libelleJour(f.jour, aujourdhui()).long)}</small>` : ""}</span>
      </label>`).join("")}</section>`).join("");
  majPiedNouveautes(semaine);
}
function majPiedNouveautes(semaine) {
  const n = cochesNouveautes(semaine).size;
  $("programmer-nouveautes").textContent = n ? `Programmer mes ${n} film${n > 1 ? "s" : ""}` : "Programmer";
}
function ouvrirNouveautes(vu = lireQuoiDeNeuf()) {
  const groupes = groupesNouveaux(vu);
  if (!groupes.length) return;
  dessinerNouveautes({ ...vu, groupes });
  if (!fenetreNouveautes.open) { fenetreNouveautes.showModal(); $("corps-nouveautes").scrollTop = 0; }
}
const fermerNouveautes = () => { if (fenetreNouveautes.open) fenetreNouveautes.close(); };
$("fermer-nouveautes").addEventListener("click", fermerNouveautes);
$("ok-nouveautes").addEventListener("click", fermerNouveautes);
$("programmer-nouveautes").addEventListener("click", () => {
  const vu = lireQuoiDeNeuf();
  fermerNouveautes();
  if (vu?.semaine && semainesProposees(aujourdhui(), semaineCompletePubliee).some(x => x.id === vu.semaine)) { etat.semaine = vu.semaine; etat.semaineChoisie = true; }
  if (location.hash === "#semaine") afficherSemaine(); else location.hash = "#semaine";
});
fenetreNouveautes.addEventListener("click", (ev) => { if (ev.target === fenetreNouveautes) fermerNouveautes(); });   // clic sur le fond
// une case cochée ici coche le film pour la semaine (envies), dans toutes les salles de la fenêtre et sur la page Programmer
$("corps-nouveautes").addEventListener("change", (ev) => {
  const c = ev.target, vu = lireQuoiDeNeuf();
  if (c.type !== "checkbox" || !vu?.semaine) return;
  etat.envies = basculerEnvie(etat.envies, vu.semaine, c.value, c.checked);
  enregistrerEnvies();
  for (const x of $("corps-nouveautes").querySelectorAll("input[type=checkbox]")) if (x.value === c.value) x.checked = c.checked;
  majPiedNouveautes(vu.semaine);
  if (scenarios) { scenarios = null; dessinerScenarios(); }
  if (location.hash === "#semaine") afficherSemaine();
});
$("corps-nouveautes").addEventListener("error", (ev) => {
  const img = ev.target;
  if (img.tagName !== "IMG") return;
  if (img.dataset.originale && img.src !== img.dataset.originale) img.src = img.dataset.originale;
  else img.replaceWith(Object.assign(document.createElement("div"), { className: "affiche petite" }));
}, true);
document.addEventListener("click", (ev) => { if (ev.target.closest("[data-quoi-de-neuf]")) rouvrirNouveautes(); });
// Bandeaux « Quoi de neuf » (Séances, Programmer) : visibles toute la semaine du dernier relevé complet, s'il y a des nouveautés.
function majBandeauxNouveautes(vu = lireQuoiDeNeuf()) {
  const n = vu?.semaine && vu.semaine === semaineNouveautes ? nbNouveaux(groupesNouveaux(vu)) : 0;
  for (const b of document.querySelectorAll("[data-quoi-de-neuf]")) {
    b.hidden = !n;
    const t = b.querySelector("[data-texte]");
    if (t) t.textContent = `${n} nouveau${n > 1 ? "x" : ""} film${n > 1 ? "s" : ""} dans tes salles cette semaine`;
  }
}
const memesSalles = (a = [], b = []) => a.length === b.length && [...a].sort().join() === [...b].sort().join();
// Prépare la fenêtre de la semaine : { semaine, salles, groupes }, gardée dans ce navigateur.
async function preparerNouveautes(semaine) {
  const doc = await chargerNouveautes(semaine);         // base injoignable : erreur, rien n'est noté, on réessaiera
  const vu = { semaine, salles: [...etat.salles], groupes: doc ? nouveautesDeMesSalles(doc, sallesTriees()) : [] };
  memoire.ecrire("quoi-de-neuf", JSON.stringify(vu));
  majBandeauxNouveautes(vu);
  return vu;
}
// rouvrir : si les salles ont changé depuis, la liste est refaite d'après elles
async function rouvrirNouveautes() {
  let vu = lireQuoiDeNeuf();
  if (vu?.semaine && !memesSalles(vu.salles || etat.salles, etat.salles)) vu = await preparerNouveautes(vu.semaine).catch(() => vu);
  ouvrirNouveautes(vu);
}
async function quoiDeNeuf() {
  const releve = await etatReleve();
  semaineNouveautes = releve?.complet?.termine ? releve.complet.semaine || null : null;
  let vu = lireQuoiDeNeuf();
  // sans salle choisie, rien à dire (et rien de lu) : la fenêtre viendra une fois les salles choisies
  if (aMontrer(releve, vu?.semaine) && etat.salles.length) {
    vu = await preparerNouveautes(semaineNouveautes);
    if (vu.groupes.length) { await apresOuverture(); ouvrirNouveautes(vu); }
  }
  majBandeauxNouveautes(vu);
}

// ============================== démarrage ==============================
// MatchCut France : menu des villes, en haut de chaque page (absent du site de Paris)
async function installerVilles() {
  if (!VILLE) return;
  const villes = await chargerVilles(), sel = $("choix-ville");
  // ville retirée depuis la dernière visite : on passe à la première de la liste
  if (villes.length && !villes.some(v => v.id === VILLE)) allerAVille(villes[0].id);
  nomVille = villes.find(v => v.id === VILLE)?.nom || VILLE;
  sel.innerHTML = (villes.some(v => v.id === VILLE) ? villes : [{ id: VILLE, nom: nomVille }, ...villes])
    .map(v => `<option value="${echapper(v.id)}" ${v.id === VILLE ? "selected" : ""}>${echapper(v.nom)}</option>`).join("");
  $("ligne-ville").hidden = false;
  sel.addEventListener("change", () => allerAVille(sel.value));
}
async function demarrer() {
  majCompteur();
  try {
    await installerVilles();
    etat.cinemas = await chargerCinemas();
    etat.parId = new Map(etat.cinemas.map(c => [c.id, c]));
    if (!etat.cinemas.some(c => c.arrondissement)) $("cherche-salle").placeholder = "Nom, rue ou commune";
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
  // déjà connecté sur cet appareil : on recharge le compte pour récupérer les modifications faites ailleurs
  let connu = false;
  try { connu = !!localStorage.getItem(DEJA_CONNECTE); } catch {}
  // retour de Google après une connexion par redirection (site lancé depuis l'écran d'accueil d'un téléphone, compte.js)
  let redirige = false;
  try { redirige = !!localStorage.getItem("cineprog._redirection"); } catch {}
  if (redirige) finirConnexionRedirigee();
  else if (connu) moduleCompte().catch(() => { compte.echec = true; majBoutonCompte(); messageCompte("Impossible de joindre ton compte pour le moment."); });
  quoiDeNeuf().catch(() => {});
  // la page Programmer, si elle est déjà ouverte, apprend aussi qu'une semaine suivante est relevée (bug du 15 déc. 2026 : arrivé
  // directement sur #semaine, on ne voyait jamais « Semaine suivante »)
  semaineComplete().then(s => { semaineCompletePubliee = s; if (afficherJours()) afficherSeances(); if (!$("vue-semaine").hidden) afficherSemaine(); }).catch(() => {});
  const maj = await dernierReleve();
  if (maj) $("maj").textContent = `Horaires mis à jour le ${new Date(maj).toLocaleString("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" })}.`;
}
demarrer();
// Site gardé ouvert (raccourci de l'écran d'accueil d'un téléphone) : il ne se recharge jamais tout seul et ne voit pas le relevé
// du mardi. Au retour après plus de 6 h, on recharge la page : une lecture (etat/releve) si rien n'a changé.
const ouvertLe = Date.now(), RECHARGER_APRES = 6 * 3600 * 1000;
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && Date.now() - ouvertLe > RECHARGER_APRES) location.reload();
});
