// Sonde (essai sur pull request, rien n'est écrit) : jusqu'où AlloCiné publie-t-il des séances à l'avance ?
// Lit la première page de chaque jour, d'aujourd'hui à SONDE_JOURS jours plus tard, pour quelques salles variées.
import { appendFileSync } from "node:fs";
import { UA_ALLOCINE, urlJour, convertirFilm, rienDePublie } from "./allocine.js";
import { isoParis, plusJours } from "./plan.js";
import { CINEMAS } from "./cinemas.js";

const N = Number(process.env.SONDE_JOURS) || 36;
const IDS = (process.env.SONDE_CINEMAS || "C0159,C2954,C0179,C0065,C0020,C0073,C0015,C0089,C1559,C0119,C0004,W7510").split(",");
const pause = (ms) => new Promise(r => setTimeout(r, ms));
const auj = isoParis(new Date());
const lignes = [];
const noter = (l) => { console.log(l); lignes.push(l); };
let montre = 0;
for (const c of IDS) {
  const nom = CINEMAS.find(x => x.id === c)?.nom || c;
  const parJour = [];
  for (let k = Number(process.env.SONDE_DEBUT) || 0; k < N; k++) {
    const j = plusJours(auj, k);
    let r;
    try { r = await (await fetch(urlJour(c, j), { headers: UA_ALLOCINE, signal: AbortSignal.timeout(30000) })).json(); }
    catch (e) { parJour.push(`${j.slice(5)}:err`); await pause(3000); continue; }
    if (montre < 3 && r?.error) { montre++; console.log("réponse vide", j, JSON.stringify(r).slice(0, 600)); }
    if (montre < 4 && !r?.error && k > 9) { montre = 4; console.log("clés", JSON.stringify(Object.keys(r || {})), JSON.stringify({ ...r, results: undefined }).slice(0, 1500)); }
    if (rienDePublie(r)) parJour.push(`${j.slice(5)}:–→${r.nextDate ?? "null"}`);
    else if (r?.error) parJour.push(`${j.slice(5)}:${(r.message || "?").slice(0, 12)}→${r.nextDate ?? "null"}`);
    else {
      const films = (r.results || []).map(x => convertirFilm(x, j)).filter(Boolean);
      const s = films.reduce((t, f) => t + f.s.length, 0), ap = films.reduce((t, f) => t + f.s.filter(x => x.ap).length, 0);
      const pages = r.pagination?.totalPages || 1;
      parJour.push(`${j.slice(5)}:${films.length}f/${s}s${ap ? `/${ap}ap` : ""}${pages > 1 ? `/p${pages}` : ""}${k > 13 && films.length ? ` [${films.map(f => f.t).slice(0, 4).join(" | ")}]` : ""}`);
    }
    await pause(1500);
  }
  noter(`**${nom}** : ${parJour.join(" · ")}`);
}
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, lignes.map(l => `- ${l}`).join("\n") + "\n");
