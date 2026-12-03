// Filtre VO : quels films écarter en VF. Module pur, partagé par le site (web/logique/programme.js) et le relevé
// (releve/index.js, qui en tire etat/versions), testé dans tests/programme.test.js.
//
// Règle de Julien : un film proposé seulement en VF est un film français, donc déjà en version originale.
// Le filtre n'écarte que les séances VF des films « doublés » : proposés aussi en VO quelque part, et jamais marqués
// « FR » (film en langue française, dont la VF est la VO ; AlloCiné marque parfois un film français « VF » dans une salle
// et « FR » dans une autre).

// Films doublés parmi des séances à plat ({ film, v }) ou des documents de séances ({ films: [{ id, t, s: [{ v }] }] }).
export function filmsDoubles(seances = []) {
  const vo = new Set(), fr = new Set();
  const noter = (film, v) => { if (v === "VO") vo.add(String(film)); else if (v === "FR") fr.add(String(film)); };
  for (const x of seances) {
    if (x && Array.isArray(x.films)) { for (const f of x.films) for (const s of f.s || []) noter(f.id || f.t, s.v); }
    else if (x) noter(x.film, x.v);
  }
  return new Set([...vo].filter(f => !fr.has(f)));
}

// La séance passe-t-elle le filtre VO ? Seule la VF d'un film doublé est écartée.
export const passeFiltreVO = (s, doubles) => !(s.v === "VF" && doubles.has(String(s.film)));
