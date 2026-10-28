/* =====================================================================
   Referenzobjekte (Fächer) eines Grundprodukts
   Inhalt
     1. zonesFor: Fächer aus erkannten Bauteilen berechnen – Spalten zwischen Seiten- und Trennwänden,
        Ebenen zwischen festen Fachböden; Boden, Deckel, Rückwand und Front begrenzen
     2. Fächer hängen nur an den Bauteilen: Wächst der Korpus (Breite, Höhe), wachsen die Fächer mit
   Einbauten (Fachböden, Schubladen …) werden später immer in ein Fach gesetzt, nie an feste Millimeter.
   Maße in mm im Produktrahmen: x = Breite nach rechts, y = Höhe nach oben, z = Tiefe nach vorne.
   ===================================================================== */
import { boundsOf } from './model-roles.js';

const MIN_GAP = 50;       // schmalere Zwischenräume sind kein Fach (z. B. Doppelwand)
const SPAN = 0.6;         // ein fester Fachboden teilt eine Spalte, wenn er mind. 60 % ihrer Breite überdeckt

/**
 * @typedef {{ ref: string, role: string, min: number[], max: number[] }} RolePart
 * @typedef {{ id: string, name: string, column: number, level: number, min: number[], max: number[] }} Zone
 */

/** @param {RolePart[]} parts @returns {Zone[]} */
export function zonesFor(parts) {
  if (!parts.length) return [];
  const B = boundsOf(parts);
  const byRole = (/** @type {string[]} */ ...roles) => parts.filter(p => roles.includes(p.role));
  const overlapsX = (/** @type {RolePart} */ p, /** @type {number} */ a, /** @type {number} */ b) => Math.min(p.max[0], b) - Math.max(p.min[0], a) > Math.min(MIN_GAP, (b - a) * 0.5);
  // Senkrechte Wände nach x sortieren; überlappende (mehrteilige Wand) zusammenfassen
  const walls = [];
  for (const w of byRole('seitenwand', 'trennwand').map(p => ({ min: p.min[0], max: p.max[0] })).sort((a, b) => a.min - b.min)) {
    const last = walls[walls.length - 1];
    if (last && w.min <= last.max + 1) last.max = Math.max(last.max, w.max); else walls.push({ ...w });
  }
  // Ohne Wand an einem Rand (offenes Regal, Werkbank) gilt die Modellkante
  if (!walls.length || walls[0].min - B.min[0] > MIN_GAP) walls.unshift({ min: B.min[0], max: B.min[0] });
  if (B.max[0] - walls[walls.length - 1].max > MIN_GAP) walls.push({ min: B.max[0], max: B.max[0] });
  /** @type {Zone[]} */
  const zones = [];
  let column = 0;
  for (let i = 0; i + 1 < walls.length; i++) {
    const x0 = walls[i].max, x1 = walls[i + 1].min;
    if (x1 - x0 < MIN_GAP) continue;
    column++;
    const inX = (/** @type {RolePart} */ p) => overlapsX(p, x0, x1);
    const floors = byRole('boden').filter(inX), plinths = byRole('sockel').filter(inX), tops = byRole('deckel').filter(inX);
    const y0 = floors.length ? Math.max(...floors.map(p => p.max[1])) : plinths.length ? Math.max(...plinths.map(p => p.max[1])) : B.min[1];
    const y1 = tops.length ? Math.min(...tops.map(p => p.min[1])) : B.max[1];
    const backs = byRole('rueckwand').filter(inX), fronts = byRole('tuer', 'klappe', 'blende', 'schublade').filter(inX).filter(p => p.min[2] > (B.min[2] + B.max[2]) / 2);
    const z0 = backs.length ? Math.max(...backs.map(p => p.max[2])) : B.min[2];
    const z1 = fronts.length ? Math.min(...fronts.map(p => p.min[2])) : B.max[2];
    // Feste Fachböden (z. B. Hutboden im Spind) teilen die Spalte in Ebenen
    const shelves = byRole('fachboden').filter(p => Math.min(p.max[0], x1) - Math.max(p.min[0], x0) >= (x1 - x0) * SPAN && p.min[1] > y0 && p.max[1] < y1).sort((a, b) => a.min[1] - b.min[1]);
    const cuts = [y0, ...shelves.flatMap(s => [s.min[1], s.max[1]]), y1];
    let level = 0;
    for (let k = 0; k < cuts.length; k += 2) {
      const a = cuts[k], b = cuts[k + 1];
      if (b - a < MIN_GAP) continue;
      level++;
      zones.push({ id: `fach:${column}.${level}`, name: '', column, level, min: [x0, a, z0], max: [x1, b, z1] });
    }
  }
  // Namen: „Fach 1“, bei mehreren Ebenen „Fach 1 · unten/oben“ bzw. „Ebene n“
  for (const z of zones) {
    const levels = zones.filter(o => o.column === z.column).length;
    z.name = `Fach ${z.column}` + (levels === 1 ? '' : levels === 2 ? (z.level === 1 ? ' · unten' : ' · oben') : ` · Ebene ${z.level}`);
  }
  return zones;
}
/** Fach anhand der Kennung finden; „fach:1“ ohne Ebene meint die unterste Ebene der Spalte */
export function zoneById(zones, id) {
  return zones.find(z => z.id === id) || zones.find(z => z.id.startsWith(String(id) + '.')) || null;
}
