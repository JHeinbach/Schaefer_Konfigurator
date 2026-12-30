/* =====================================================================
   Räume mit ihren Varianten: raumGruppen(p) → [{ stamm, raeume: [Raum, Variante, …], gewaehlt }]
   ---------------------------------------------------------------------
   Reihenfolge wie im Projekt. gewaehlt = die Fassung im Angebot (oder null). Varianten ohne Stammraum bilden eine eigene Gruppe.
   raumVerschieben(p, id, um) → neue Reihenfolge: ein Raum wandert mit allen Varianten, eine Variante nur innerhalb ihrer Gruppe
   ===================================================================== */
export function raumGruppen(p) {
  const gibtEs = new Set(p.raeume.map(r => r.id));
  const gruppen = new Map();
  for (const r of p.raeume) {
    const stamm = r.varianteVon && gibtEs.has(r.varianteVon) ? r.varianteVon : r.id;
    if (!gruppen.has(stamm)) gruppen.set(stamm, []);
    gruppen.get(stamm).push(r);
  }
  return [...gruppen].map(([stamm, l]) => {
    const raeume = [...l].sort((a, b) => (b.id === stamm) - (a.id === stamm));
    return { stamm, raeume, gewaehlt: raeume.find(r => r.imAngebot) || null };
  });
}

function tauschen(l, i, j) {
  if (i < 0 || j < 0 || i >= l.length || j >= l.length) return l;
  const neu = [...l];
  [neu[i], neu[j]] = [neu[j], neu[i]];
  return neu;
}

export function raumVerschieben(p, id, um) {
  const gruppen = raumGruppen(p);
  const g = gruppen.findIndex(x => x.raeume.some(r => r.id === id));
  if (g < 0) return p.raeume;
  const i = gruppen[g].raeume.findIndex(r => r.id === id);
  if (i > 0) {
    // Der Stammraum bleibt vorn
    if (i + um > 0) gruppen[g].raeume = tauschen(gruppen[g].raeume, i, i + um);
    return gruppen.flatMap(x => x.raeume);
  }
  return tauschen(gruppen, g, g + um).flatMap(x => x.raeume);
}
