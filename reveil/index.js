// Réveil du relevé des horaires de MatchCut (même principe que le service Cloudflare d'Oner, 25 novembre 2026).
// Le planificateur de GitHub lance les passages planifiés avec des heures de retard, voire les saute (le 7 décembre 2026,
// celui de 12 h 47 est parti à 1 h 48 le lendemain ; le passage complet du mardi n'était pas parti à 10 h 30). Cloudflare,
// lui, réveille ce service à l'heure exacte : à 6 h 01, 9 h 01, 12 h 01, 15 h 01 et 18 h 01 (heure de Paris, choix de Julien
// le 8 décembre 2026), il demande à GitHub de lancer « Relevé des horaires » en mode auto. Le relevé choisit alors lui-même quoi faire d'après l'heure réelle et l'état de la base (releve/choisir.js) :
// passage complet dès le mardi 9 h, vérification du matin, relecture du mardi après-midi, jours lointains, ou rien du tout
// (une lecture de la base, quelques secondes). Les passages planifiés de GitHub restent en secours.
// Secret GITHUB_JETON (jeton limité au dépôt, droit « Actions : lecture et écriture ») et variable DEPOT, posés au
// déploiement par .github/workflows/reveil.yml.

// deux relevés indépendants : Paris, et MatchCut France (projet Firebase distinct)
const RELEVES = ["releve.yml", "releve-france.yml"];
const lancer = (env, releve) => fetch(`https://api.github.com/repos/${env.DEPOT}/actions/workflows/${releve}/dispatches`, {
  method: "POST",
  headers: { Authorization: `Bearer ${env.GITHUB_JETON}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "matchcut-reveil", "Content-Type": "application/json" },
  body: JSON.stringify({ ref: "main", inputs: { mode: "auto" } }),
});

// heures de Paris où le relevé est lancé : vérification du matin, complet du mardi (dès 9 h), jours lointains, relecture du
// mardi après-midi (dès 15 h), dernier rattrapage
const HEURES = [6, 9, 12, 15, 18];
const heureParis = (d) => Number(d.toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", hourCycle: "h23" }).slice(0, 2));

async function reveil(env) {
  if (!HEURES.includes(heureParis(new Date()))) return;
  if (!env.GITHUB_JETON || !env.DEPOT || env.DEPOT.startsWith("__")) { console.log("Jeton ou dépôt manquant : rien lancé."); return; }
  for (const releve of RELEVES) {
    try {
      const r = await lancer(env, releve);
      // 204 = accepté ; sinon on réessaie au créneau suivant
      if (r.status !== 204) console.log(`Lancement de ${releve} refusé par GitHub (${r.status}) : ${(await r.text()).slice(0, 200)}`);
    } catch (e) { console.log(`Lancement de ${releve} impossible : ${e.message}`); }
  }
}

export default {
  fetch: () => new Response("Réveil du relevé MatchCut : lance le relevé des horaires à 6 h, 9 h, 12 h, 15 h et 18 h (heure de Paris).\n", { headers: { "Content-Type": "text/plain; charset=utf-8" } }),
  scheduled: (evt, env, ctx) => ctx.waitUntil(reveil(env)),
};
