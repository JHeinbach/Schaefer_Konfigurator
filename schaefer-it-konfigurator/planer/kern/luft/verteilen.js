/* =====================================================================
   Last verteilen: Schränke gleicher Bauart in den Reihen tauschen, damit die starken neben den Kühlern stehen
   ---------------------------------------------------------------------
   lastVerteilen(p, raum) → { plaetze: [{ id, typ }], tausch }   neue Belegung der Plätze, Zahl der geänderten Plätze. Ändert nichts selbst
   Getauscht wird nur innerhalb gleicher Breite, Höhe und Bauart. Starke Schränke werden dabei auch auf die Reihen verteilt.
   ===================================================================== */
import { schrankDaten } from '../bruecke.js';
import { platzMasse, platzMitte } from '../geometrie.js';
import { schrankVon } from '../modell.js';

export function lastVerteilen(p, raum) {
  const orte = raum.reihen.flatMap(reihe => reihe.plaetze.map((platz, i) => {
    const [x, z] = platzMitte(p, raum, reihe, i);
    return { platz, reihe, x, z };
  }));
  const kuehler = orte.filter(o => o.platz.typ === 'K');
  const racks = orte.filter(o => o.platz.typ !== 'K' && o.platz.typ !== 'L' && schrankVon(p, o.platz.typ)).map(o => {
    const s = schrankVon(p, o.platz.typ);
    const g = platzMasse(p, raum, o.platz.typ);
    const d = schrankDaten(p, s);
    const naehe = kuehler.length ? kuehler.map(k => 1 / Math.max(300, Math.hypot(k.x - o.x, k.z - o.z))).sort((a, b) => b - a).slice(0, 2).reduce((a, b) => a + b, 0) : 0;
    return { ...o, naehe, watt: d.s.watt, gruppe: `${s.produkt}|${g.breite}|${g.tiefe}|${g.hoehe}` };
  });
  const plaetze = [];
  for (const gruppe of new Set(racks.map(r => r.gruppe))) {
    const l = racks.filter(r => r.gruppe === gruppe);
    const typen = l.map(r => ({ typ: r.platz.typ, watt: r.watt })).sort((a, b) => b.watt - a.watt);
    const frei = [...l];
    const last = new Map();
    for (const t of typen) {
      // Bester Platz: nah am Kühler, aber nicht dort, wo die Reihe schon viel Last hat
      const wert = r => r.naehe * 1000 - (last.get(r.reihe.id) || 0) / 20000;
      const ziel = frei.reduce((b, r) => (wert(r) > wert(b) + 1e-9 ? r : b), frei[0]);
      frei.splice(frei.indexOf(ziel), 1);
      last.set(ziel.reihe.id, (last.get(ziel.reihe.id) || 0) + t.watt);
      plaetze.push({ id: ziel.platz.id, typ: t.typ, alt: ziel.platz.typ });
    }
  }
  return { plaetze, tausch: plaetze.filter(q => q.typ !== q.alt).length };
}
