/* =====================================================================
   Konfigurations-Studio – Bauteilbibliothek, Vorlagen und smartes Einsetzen
   ---------------------------------------------------------------------
   Inhalt
     1. LIBRARY: Bauteile zum Hineinziehen (Seitenwand, Fachboden, Kleiderstange, Tür, Griff …)
        mit Standardmaßen, Oberfläche, Bewegung und Einrastverhalten je Achse
     2. placePart: Bauteil an der Ablagestelle einsetzen – rastet automatisch zwischen den
        Nachbarn ein (z. B. Kleiderstange von Seitenwand zu Seitenwand, Griff auf die Tür)
     3. TEMPLATES / templateDefinition: vollständige Startprojekte (Kleiderschrank, Regal,
        Spind mit Abteilen, leer) samt Merkmalen, Regeln und Grundartikel
     4. studioFromBuilder: bestehende Baukasten-Produkte (Schrank, Spind) als Studio-Bauteile
        nachbauen – die Merkmale bleiben verknüpft, das Original bleibt erhalten

   Einrastverhalten je Achse (fit): between = zwischen den Nachbarn aufspannen, own = eigene
   Größe an der Ablagestelle, surface = auf die getroffene Fläche setzen, middle = mittig
   zwischen den Nachbarn, hang = unter dem Bauteil darüber hängen, front = vor die Vorderkante,
   back = an die Rückseite.
   ===================================================================== */
import { solveStudio, refExpr, uniqueId, AXES, fmt } from './studio-model.js';

/* ---------------------------------------------------------------------
   1. Bibliothek
   --------------------------------------------------------------------- */
/** @returns {any} */
const lib = (id, group, name, hint, o) => ({ id, group, name, hint, role: o.role || id, shape: o.shape || 'box', size: o.size, fit: o.fit, material: o.material || { finish: 'pulver', color: '7035' }, ...(o.motion ? { motion: o.motion } : {}), ...(o.icon ? { icon: o.icon } : {}) });
export const LIBRARY_GROUPS = ['Korpus', 'Innen', 'Front', 'Unterbau', 'Zubehör', 'Grundformen'];
export const LIBRARY = [
  lib('seitenwand', 'Korpus', 'Seitenwand', 'Steht auf dem Boden, eigene Höhe und Tiefe', { size: [19, 1800, 500], fit: ['own', 'surface', 'own'] }),
  lib('boden', 'Korpus', 'Boden', 'Spannt zwischen den Seitenwänden', { size: [800, 19, 500], fit: ['between', 'own', 'between'] }),
  lib('deckel', 'Korpus', 'Deckel', 'Spannt zwischen den Seitenwänden', { size: [800, 19, 500], fit: ['between', 'own', 'between'] }),
  lib('rueckwand', 'Korpus', 'Rückwand', 'Füllt das Fach hinten aus', { size: [760, 1600, 8], fit: ['between', 'between', 'back'] }),
  lib('trennwand', 'Korpus', 'Trennwand', 'Senkrecht zwischen Boden und Deckel', { size: [19, 1600, 480], fit: ['own', 'between', 'between'] }),
  lib('fachboden', 'Innen', 'Fachboden', 'Rastet links, rechts und hinten ein', { size: [760, 25, 480], fit: ['between', 'own', 'between'], material: { finish: 'verzinkt' } }),
  lib('glasboden', 'Innen', 'Glasboden', 'Wie Fachboden, aus Glas', { role: 'fachboden', size: [760, 8, 460], fit: ['between', 'own', 'between'], material: { finish: 'glas' } }),
  lib('kleiderstange', 'Innen', 'Kleiderstange', 'Von Wand zu Wand – wird mit dem Schrank länger', { shape: 'rod', size: [760, 25, 25], fit: ['between', 'hang', 'middle'], material: { finish: 'chrom' } }),
  lib('haken', 'Innen', 'Haken', 'Auf die getroffene Fläche', { size: [16, 60, 50], fit: ['own', 'hang', 'surface'], material: { finish: 'chrom' } }),
  lib('lochblech', 'Innen', 'Lochrasterwand', 'Hinten im Fach, für Werkzeughalter', { role: 'rueckwand', size: [760, 600, 2], fit: ['between', 'own', 'back'], material: { finish: 'lochblech', color: '7035' } }),
  lib('tuer', 'Front', 'Tür (Band links)', 'Vor die Öffnung, dreht links auf', { size: [400, 1700, 20], fit: ['between', 'between', 'front'], motion: { type: 'door', hinge: 'left', angle: 105 }, material: { finish: 'pulver', color: '7035' } }),
  lib('tuer_rechts', 'Front', 'Tür (Band rechts)', 'Vor die Öffnung, dreht rechts auf', { role: 'tuer', size: [400, 1700, 20], fit: ['between', 'between', 'front'], motion: { type: 'door', hinge: 'right', angle: 105 } }),
  lib('schublade', 'Front', 'Schublade', 'Vor die Öffnung, fährt nach vorne aus', { size: [760, 150, 20], fit: ['between', 'own', 'front'], motion: { type: 'drawer', distance: 400 } }),
  lib('klappe', 'Front', 'Klappe', 'Vor die Öffnung, klappt nach unten', { size: [760, 300, 20], fit: ['between', 'own', 'front'], motion: { type: 'flap', hinge: 'bottom', angle: 90 } }),
  lib('griff', 'Front', 'Griff senkrecht', 'Auf Tür oder Schublade – bewegt sich mit', { shape: 'handle', size: [20, 160, 32], fit: ['own', 'own', 'surface'], material: { finish: 'edelstahl' } }),
  lib('griff_quer', 'Front', 'Griff waagerecht', 'Auf Tür oder Schublade – bewegt sich mit', { role: 'griff', shape: 'handle', size: [160, 20, 32], fit: ['own', 'own', 'surface'], material: { finish: 'edelstahl' } }),
  lib('sockel', 'Unterbau', 'Sockel', 'Unter den Korpus, zwischen den Seiten', { size: [800, 80, 460], fit: ['between', 'surface', 'own'], material: { finish: 'pulver', color: '9005' } }),
  lib('fuss', 'Unterbau', 'Fuß', 'Steht auf dem Boden', { shape: 'rod', size: [40, 100, 40], fit: ['own', 'surface', 'own'], material: { finish: 'kunststoff' } }),
  lib('platte', 'Grundformen', 'Platte', 'Liegt auf der getroffenen Fläche', { size: [800, 25, 600], fit: ['own', 'surface', 'own'], material: { finish: 'holz', color: 'buche' } }),
  lib('quader', 'Grundformen', 'Quader', 'Frei platzieren', { role: 'sonstiges', size: [300, 300, 300], fit: ['own', 'surface', 'own'] }),
  lib('rohr', 'Grundformen', 'Rohr / Zylinder', 'Senkrecht auf der Fläche', { role: 'sonstiges', shape: 'rod', size: [60, 400, 60], fit: ['own', 'surface', 'own'], material: { finish: 'verzinkt' } }),
];
export const libraryById = id => LIBRARY.find(e => e.id === id) || null;

/* ---------------------------------------------------------------------
   2. Smartes Einsetzen
   --------------------------------------------------------------------- */
const MOVING = p => !!(p.motion || p.follow);
/**
 * Nachbarn einer Stelle entlang einer Achse: nächste Fläche links/rechts (bzw. unten/oben, hinten/vorne),
 * die die Stelle in den beiden anderen Achsen überdeckt.
 */
export function neighbors(model, solved, point, k, { exclude = new Set(), includeMoving = false, tol = 1 } = {}) {
  let lo = null, hi = null;
  for (const p of model.parts) {
    if (exclude.has(p.id) || p.repeat || (!includeMoving && MOVING(p))) continue;
    const b = solved.boxes.get(p.id); if (!b) continue;
    if (![0, 1, 2].filter(j => j !== k).every(j => point[j] >= b.min[j] - tol && point[j] <= b.max[j] + tol)) continue;
    if (b.max[k] <= point[k] + tol && (!lo || b.max[k] > lo.v)) lo = { id: p.id, v: b.max[k], side: 'max' };
    if (b.min[k] >= point[k] - tol && (!hi || b.min[k] < hi.v)) hi = { id: p.id, v: b.min[k], side: 'min' };
  }
  return { lo, hi };
}
/**
 * Bauteil aus der Bibliothek an einer Stelle einsetzen.
 * @param {any} model Studio-Modell (wird nicht verändert)
 * @param {ReturnType<typeof solveStudio>} solved aktuelles Rechenergebnis
 * @param {any} entry Bibliothekseintrag
 * @param {{ point: number[], normal?: number[], partId?: string | null }} hit Ablagestelle in mm, Flächennormale, getroffenes Bauteil
 * @returns {any} neues Bauteil (Angaben je Achse mit Bezügen)
 */
export function placePart(model, solved, entry, hit) {
  const P = hit.point.map(Number), normal = hit.normal || [0, 1, 0], hitId = hit.partId || null;
  const hitPart = hitId ? model.parts.find(p => p.id === hitId) : null, hitBox = hitId ? solved.boxes.get(hitId) : null;
  const id = uniqueId(model, entry.id);
  const part = { id, name: entry.name.replace(/ \(.*\)$/, ''), role: entry.role, shape: entry.shape, material: structuredClone(entry.material) };
  if (entry.motion) part.motion = structuredClone(entry.motion);
  const thick = model.params?.some(p => p.id === 'staerke') ? 'staerke' : null;
  const sizeOf = k => (thick && entry.size[k] === 19 ? thick : fmt(entry.size[k]));
  const bounds = solved.bounds || { min: [0, 0, 0], max: [0, 0, 0] };
  // Fronten werden in der Ebene knapp hinter der Vorderkante gesucht, damit Seitenwände und Böden als Nachbarn zählen
  const Q = [...P];
  if (entry.fit[2] === 'front' && solved.bounds) Q[2] = Math.min(P[2], bounds.max[2] - 2);
  for (const [k, a] of AXES.entries()) {
    const fit = entry.fit[k], s = entry.size[k];
    const nb = () => neighbors(model, solved, Q, k, { includeMoving: false });
    if (fit === 'between') {
      const { lo, hi } = nb();
      if (lo && hi && hi.v - lo.v > 2) { part[a] = { min: refExpr(lo.id, 'max'), max: refExpr(hi.id, 'min') }; continue; }
      if (lo && k === 2) {
        // in der Tiefe ohne vorderen Nachbarn (Türen zählen nicht): bis kurz vor die Vorderkante der Seitenwand
        const side = neighbors(model, solved, Q, 0, {}).lo || neighbors(model, solved, Q, 0, {}).hi;
        if (side && (solved.boxes.get(side.id)?.max[2] ?? 0) - 20 - lo.v > 20) { part[a] = { min: refExpr(lo.id, 'max'), max: `${side.id}.max - 20` }; continue; }
      }
      if (lo) { part[a] = { min: refExpr(lo.id, 'max'), size: sizeOf(k) }; continue; }
      if (hi) { part[a] = { max: refExpr(hi.id, 'min'), size: sizeOf(k) }; continue; }
      part[a] = { center: String(Math.round(P[k])), size: sizeOf(k) }; continue;
    }
    if (fit === 'middle') {
      // mittig zwischen hinten und vorne; ohne vorderen Nachbarn bis zur Vorderkante der Seitenwand
      const { lo, hi } = nb(), side = neighbors(model, solved, Q, 0, {}).lo || neighbors(model, solved, Q, 0, {}).hi;
      const loRef = lo ? refExpr(lo.id, 'max') : null, hiRef = hi ? refExpr(hi.id, 'min') : side ? refExpr(side.id, 'max') : null;
      part[a] = loRef && hiRef ? { center: `(${loRef} + ${hiRef}) / 2`, size: sizeOf(k) } : { center: fmt(P[k]), size: sizeOf(k) };
      continue;
    }
    if (fit === 'hang') {
      // hängt unter dem nächsten Bauteil darüber (Hutboden, Deckel) und wandert mit, wenn sich die Höhe ändert
      const { hi } = nb(), top = P[k] + s / 2;
      const gap = Math.round(hi ? hi.v - top : 0);
      part[a] = hi && gap < 800 ? { max: `${refExpr(hi.id, 'min')}${gap > 0 ? ' - ' + gap : ''}`, size: sizeOf(k) } : { min: String(Math.round(P[k] - s / 2)), size: sizeOf(k) };
      continue;
    }
    if (fit === 'front') {
      // vor die Vorderkante des Korpus: an die vorderste Fläche der Nachbarn (Seitenwand) anlegen
      const { lo } = neighbors(model, solved, Q, 0, { includeMoving: false });
      const ref = lo || (hitBox ? { id: hitId } : null);
      part[a] = ref ? { min: refExpr(ref.id, 'max'), size: sizeOf(k) } : { min: fmt(bounds.max[2]), size: sizeOf(k) };
      continue;
    }
    if (fit === 'back') {
      const { lo } = nb();
      if (lo) { part[a] = { min: refExpr(lo.id, 'max'), size: sizeOf(k) }; continue; }
      const side = neighbors(model, solved, Q, 0, {}).lo;
      part[a] = side ? { min: refExpr(side.id, 'min'), size: sizeOf(k) } : { min: fmt(bounds.min[2]), size: sizeOf(k) };
      continue;
    }
    if (fit === 'surface' || fit === 'own') {
      // Liegt die Flächennormale auf dieser Achse: auf die getroffene Fläche setzen (bzw. auf den Boden)
      if (Math.abs(normal[k]) > 0.5) {
        if (hitId) part[a] = normal[k] > 0 ? { min: refExpr(hitId, 'max'), size: sizeOf(k) } : { max: refExpr(hitId, 'min'), size: sizeOf(k) };
        else part[a] = normal[k] > 0 ? { min: String(Math.round(P[k])), size: sizeOf(k) } : { max: String(Math.round(P[k])), size: sizeOf(k) };
        continue;
      }
      if (fit === 'surface' && k === 1 && !hitId) { part[a] = { min: '0', size: sizeOf(k) }; continue; }
      part[a] = { min: String(Math.round(P[k] - s / 2)), size: sizeOf(k) };
    }
  }
  // Griff auf einer Tür/Schublade: bewegt sich mit, bei Raster auch mitwiederholen
  if (entry.role === 'griff' && hitPart && (hitPart.motion || hitPart.follow)) {
    const target = hitPart.motion ? hitPart : model.parts.find(p => p.id === hitPart.follow) || hitPart;
    part.follow = target.id;
    if (target.repeat) part.repeatWith = target.id;
    // senkrechter Griff an die Schlossseite der Tür (gegenüber dem Band)
    if (target.motion?.type === 'door' && entry.size[1] > entry.size[0]) {
      const inset = 40;
      part.x = target.motion.hinge === 'left' ? { max: `${target.id}.max - ${inset}`, size: fmt(entry.size[0]) } : { min: `${target.id}.min + ${inset}`, size: fmt(entry.size[0]) };
      part.y = { center: `${target.id}.center`, size: fmt(entry.size[1]) };
    }
    if (target.motion?.type === 'drawer' || target.motion?.type === 'flap') { part.x = { center: `${target.id}.center`, size: fmt(entry.size[0]) }; part.y = { center: `${target.id}.center`, size: fmt(entry.size[1]) }; }
  }
  return part;
}

/* ---------------------------------------------------------------------
   3. Vorlagen (vollständige Startprojekte)
   --------------------------------------------------------------------- */
/** @returns {any} */
const choice = (id, name, group, values, def, display = 'buttons') => ({ id, name, group, type: 'choice', display, default: def, values });
const colors = (id, name, def) => choice(id, name, 'farbe', [['7035', 'Lichtgrau RAL 7035'], ['7016', 'Anthrazitgrau RAL 7016'], ['5010', 'Enzianblau RAL 5010'], ['9016', 'Verkehrsweiß RAL 9016'], ['3003', 'Rubinrot RAL 3003']].map(([v, n]) => ({ id: v, name: n, code: v })), def, 'swatches');
/** @returns {any} */
const P = (id, name, value, o = {}) => ({ id, name, value, unit: 'mm', ...o });
/** @returns {any} */
const box = (id, name, role, x, y, z, o = {}) => ({ id, name, role, shape: 'box', material: { finish: 'pulver', color: '{korpus}' }, x, y, z, ...o });
/** @returns {any[]} */
const CARCASS = () => [
  box('seite_l', 'Seitenwand links', 'seitenwand', { min: '0', size: 'staerke' }, { min: 'sockel', max: 'hoehe' }, { min: '0', max: 'tiefe' }),
  box('seite_r', 'Seitenwand rechts', 'seitenwand', { max: 'breite', size: 'staerke' }, { min: 'sockel', max: 'hoehe' }, { min: '0', max: 'tiefe' }),
  box('boden', 'Boden', 'boden', { min: 'seite_l.max', max: 'seite_r.min' }, { min: 'sockel', size: 'staerke' }, { min: 'rueckwand.max', max: 'seite_l.max' }),
  box('deckel', 'Deckel', 'deckel', { min: 'seite_l.max', max: 'seite_r.min' }, { max: 'hoehe', size: 'staerke' }, { min: 'rueckwand.max', max: 'seite_l.max' }),
  box('rueckwand', 'Rückwand', 'rueckwand', { min: 'seite_l.max', max: 'seite_r.min' }, { min: 'sockel', max: 'hoehe' }, { min: '0', size: '8' }),
  box('sockel_blende', 'Sockel', 'sockel', { min: 'seite_l.min', max: 'seite_r.max' }, { min: '0', max: 'sockel' }, { min: '20', max: 'tiefe - 30' }, { material: { finish: 'pulver', color: '9005' } }),
];
// Grundartikel „auf Anfrage“ für alle Ausführungen – Artikelnummern und Preise pflegt danach der Produkt-Assistent
const MAIN = name => ({ id: 'grundartikel', role: 'main', name, group: 'Grundartikel', qty: 1, keys: [], rows: [{ v: {}, sap: '', shop: '', text: name, price: null }], restrict: false });
export const TEMPLATES = [
  { id: 'kleiderschrank', name: 'Kleiderschrank mit Stange', text: 'Korpus, Hutboden, Kleiderstange, zwei Türen mit Griffen. Breite und Höhe als Merkmale – die Stange wächst mit.' },
  { id: 'regal', name: 'Regal mit Fachböden', text: 'Offenes Regal: Anzahl der Fachböden wird gleichmäßig verteilt.' },
  { id: 'spind', name: 'Spind mit Abteilen', text: 'Abteile × Abteilbreite ergibt die Breite. Trennwände, Hutböden, Stangen und Türen je Abteil.' },
  { id: 'leer', name: 'Leer beginnen', text: 'Nur die Grundgrößen Breite, Höhe, Tiefe – Bauteile aus der Bibliothek hineinziehen.' },
];
/** Vollständige Produktdefinition für ein neues Studio-Projekt @param {string} template @param {string} [name] @returns {any} */
export function templateDefinition(template, name = 'Neues Studio-Projekt') {
  /** @type {any} */ const def = { schema: 1, id: 'studio-neu', name, family: 'betrieb', category: '', brand: 'SCHÄFER Betriebseinrichtungen', tagline: '', description: '', images: [], facts: [], sources: [],
    groups: [{ id: 'masse', name: 'Maße' }, { id: 'ausstattung', name: 'Ausstattung' }, { id: 'farbe', name: 'Farben' }], characteristics: [], rules: [], positions: [MAIN(name)],
    pricing: { currency: 'EUR', vat: 0.19, source: '' }, numbering: { prefix: 'STU' }, presets: [], model: { type: 'studio', version: 1, params: [], parts: [] } };
  const m = def.model;
  if (template === 'leer') {
    def.characteristics = [choice('breite', 'Breite', 'masse', [['800', '800 mm'], ['1000', '1000 mm'], ['1200', '1200 mm']].map(([v, n]) => ({ id: v, name: n, code: v.slice(0, 2) })), '1000')];
    m.params = [P('breite', 'Breite', 1000, { merkmal: 'breite' }), P('hoehe', 'Höhe', 1800), P('tiefe', 'Tiefe', 500), P('staerke', 'Materialstärke', 19)];
    return def;
  }
  if (template === 'spind') {
    def.characteristics = [
      choice('abteile', 'Anzahl Abteile', 'masse', [2, 3, 4].map(n => ({ id: String(n), name: `${n} Abteile`, code: String(n) })), '3'),
      choice('abteilbreite', 'Abteilbreite', 'masse', [['300', '300 mm'], ['400', '400 mm']].map(([v, n]) => ({ id: v, name: n, code: v.slice(0, 2) })), '300'),
      colors('korpus', 'Farbe Korpus', '7035'), colors('tuer', 'Farbe Türen', '5010'),
    ];
    m.params = [P('abteile', 'Abteile', 3, { unit: '', merkmal: 'abteile' }), P('abteilbreite', 'Abteilbreite', 300, { merkmal: 'abteilbreite' }), P('staerke', 'Blechstärke (Darstellung)', 15),
      P('breite', 'Breite', 0, { formel: 'abteile * abteilbreite + (abteile + 1) * staerke' }), P('hoehe', 'Höhe', 1800), P('tiefe', 'Tiefe', 500), P('sockel', 'Sockelhöhe', 100)];
    m.parts = [...CARCASS(),
      box('trennwand', 'Trennwand', 'trennwand', { center: '0', size: 'staerke' }, { min: 'boden.max', max: 'deckel.min' }, { min: 'rueckwand.max', max: 'seite_l.max' }, { repeat: { axis: 'x', mode: 'verteilen', count: 'abteile - 1', from: 'seite_l.max', to: 'seite_r.min' } }),
      box('hutboden', 'Hutboden', 'fachboden', { min: '0', size: '100' }, { max: 'deckel.min - 280', size: '15' }, { min: 'rueckwand.max', max: 'seite_l.max - 30' }, { repeat: { axis: 'x', mode: 'felder', count: 'abteile', from: 'seite_l.max', to: 'seite_r.min', gap: 'staerke' }, material: { finish: 'pulver', color: '{korpus}' } }),
      { id: 'stange', name: 'Kleiderstange', role: 'kleiderstange', shape: 'rod', material: { finish: 'chrom' }, x: { min: '0', size: '100' }, y: { max: 'hutboden.min - 50', size: '22' }, z: { center: 'tiefe / 2', size: '22' }, repeat: { axis: 'x', mode: 'felder', count: 'abteile', from: 'seite_l.max', to: 'seite_r.min', gap: 'staerke' } },
      { id: 'tuer', name: 'Tür', role: 'tuer', shape: 'box', material: { finish: 'pulver', color: '{tuer}' }, x: { min: '0', size: '100' }, y: { min: 'boden.min + 3', max: 'deckel.max - 3' }, z: { min: 'seite_l.max', size: '20' }, motion: { type: 'door', hinge: 'right', angle: 105 }, repeat: { axis: 'x', mode: 'felder', count: 'abteile', from: 'seite_l.min', to: 'seite_r.max', gap: '4' } },
      { id: 'griff', name: 'Griff', role: 'griff', shape: 'handle', material: { finish: 'edelstahl' }, x: { min: 'tuer.min + 30', size: '20' }, y: { center: 'tuer.center', size: '140' }, z: { min: 'tuer.max', size: '30' }, follow: 'tuer', repeatWith: 'tuer' }];
    return def;
  }
  // Kleiderschrank und Regal teilen den Korpus
  def.characteristics = [
    choice('breite', 'Breite', 'masse', [['800', '800 mm'], ['1000', '1000 mm'], ['1200', '1200 mm']].map(([v, n]) => ({ id: v, name: n, code: v.slice(0, 2) })), '1000'),
    choice('hoehe', 'Höhe', 'masse', [['1800', '1800 mm'], ['1950', '1950 mm']].map(([v, n]) => ({ id: v, name: n, code: v.slice(0, 2) })), '1950'),
    colors('korpus', 'Farbe Korpus', '7035'),
  ];
  m.params = [P('breite', 'Breite', 1000, { merkmal: 'breite' }), P('hoehe', 'Höhe', 1950, { merkmal: 'hoehe' }), P('tiefe', 'Tiefe', 500), P('staerke', 'Materialstärke', 20), P('sockel', 'Sockelhöhe', 80)];
  m.parts = CARCASS();
  if (template === 'regal') {
    def.characteristics.push({ id: 'fachboeden', name: 'Fachböden', group: 'ausstattung', type: 'quantity', min: 1, max: 8, step: 1, default: 4, unit: 'Stück' });
    m.params.push(P('fachboeden', 'Fachböden', 4, { unit: '', merkmal: 'fachboeden' }));
    m.parts.push(box('fachboden', 'Fachboden', 'fachboden', { min: 'seite_l.max', max: 'seite_r.min' }, { center: '0', size: '25' }, { min: 'rueckwand.max', max: 'seite_l.max - 20' }, { material: { finish: 'verzinkt' }, repeat: { axis: 'y', mode: 'verteilen', count: 'fachboeden', from: 'boden.max', to: 'deckel.min' } }));
    return def;
  }
  def.characteristics.push(colors('tuer', 'Farbe Türen', '7035'), choice('stange', 'Kleiderstange', 'ausstattung', [{ id: 'ja', name: 'mit Kleiderstange', code: 'K' }, { id: 'nein', name: 'ohne', code: '0' }], 'ja'));
  m.parts.push(
    box('hutboden', 'Hutboden', 'fachboden', { min: 'seite_l.max', max: 'seite_r.min' }, { max: 'deckel.min - 320', size: '25' }, { min: 'rueckwand.max', max: 'seite_l.max - 20' }, { material: { finish: 'verzinkt' } }),
    { id: 'kleiderstange', name: 'Kleiderstange', role: 'kleiderstange', shape: 'rod', material: { finish: 'chrom' }, x: { min: 'seite_l.max', max: 'seite_r.min' }, y: { max: 'hutboden.min - 60', size: '25' }, z: { center: '(rueckwand.max + seite_l.max) / 2', size: '25' }, when: [{ c: 'stange', in: ['ja'] }] },
    { id: 'tuer_l', name: 'Tür links', role: 'tuer', shape: 'box', material: { finish: 'pulver', color: '{tuer}' }, x: { min: 'seite_l.min + 2', max: 'breite / 2 - 2' }, y: { min: 'sockel + 2', max: 'hoehe - 2' }, z: { min: 'seite_l.max', size: '20' }, motion: { type: 'door', hinge: 'left', angle: 110 } },
    { id: 'tuer_r', name: 'Tür rechts', role: 'tuer', shape: 'box', material: { finish: 'pulver', color: '{tuer}' }, x: { min: 'breite / 2 + 2', max: 'seite_r.max - 2' }, y: { min: 'sockel + 2', max: 'hoehe - 2' }, z: { min: 'seite_l.max', size: '20' }, motion: { type: 'door', hinge: 'right', angle: 110 } },
    { id: 'griff_l', name: 'Griff links', role: 'griff', shape: 'handle', material: { finish: 'edelstahl' }, x: { max: 'tuer_l.max - 40', size: '20' }, y: { center: 'tuer_l.center', size: '160' }, z: { min: 'tuer_l.max', size: '32' }, follow: 'tuer_l' },
    { id: 'griff_r', name: 'Griff rechts', role: 'griff', shape: 'handle', material: { finish: 'edelstahl' }, x: { min: 'tuer_r.min + 40', size: '20' }, y: { center: 'tuer_r.center', size: '160' }, z: { min: 'tuer_r.max', size: '32' }, follow: 'tuer_r' },
  );
  return def;
}

/* ---------------------------------------------------------------------
   4. Baukasten-Produkte nachbauen
   --------------------------------------------------------------------- */
/** Einstellgröße eines Baukastens als Studio-Größe: Zahl, {merkmal}, {merkmal.attr} oder Formel */
function paramFrom(id, name, raw, fallback, unit = 'mm') {
  if (raw === undefined || raw === null || raw === '') return P(id, name, fallback, { unit });
  if (typeof raw === 'number' || /^\s*-?\d+(\.\d+)?\s*$/.test(String(raw))) return P(id, name, Number(raw), { unit });
  const m = /^\s*\{([a-zA-Z0-9_-]+)(?:\.([a-zA-Z0-9_-]+))?\}\s*$/.exec(String(raw));
  if (m) return P(id, name, fallback, { unit, merkmal: m[1], ...(m[2] ? { attr: m[2] } : {}) });
  return P(id, name, fallback, { unit, formel: String(raw) });
}
const colorFrom = (raw, fallback) => (raw === undefined || raw === '' ? fallback : String(raw));
/**
 * Baukasten-Modell (Schrank, Spind) als Studio-Modell. Liefert null für andere Baukästen.
 * Das Ergebnis ist ein Nachbau aus einfachen Bauteilen: gleiche Maße und Merkmale, aber ohne Feinheiten
 * wie Lüftungslochung oder Schlösser.
 * @param {any} model @returns {any}
 */
export function studioFromBuilder(model) {
  if (model?.type !== 'builder') return null;
  const p = model.params || {};
  if (model.builder === 'cabinet') {
    const params = [paramFrom('breite', 'Breite', p.width, 1000), paramFrom('hoehe', 'Höhe', p.height, 1950), paramFrom('tiefe', 'Tiefe', p.depth, 500),
      paramFrom('fachboeden', 'Fachböden', p.shelves, 4, ''), P('staerke', 'Blechstärke (Darstellung)', 20), P('sockel', 'Sockelhöhe', ({ 'sockel-lueftung': 75, sockel: 95, sockelblende: 80, fuesse: 110, none: 18 })[String(p.base || 'sockel-lueftung')] ?? 75)];
    const parts = CARCASS().map(x => ({ ...x, material: { finish: 'pulver', color: colorFrom(p.bodyColor, '7035') } }));
    parts.find(x => x.id === 'sockel_blende').material.color = colorFrom(p.bodyColor, '7035');
    parts.push(box('fachboden', 'Fachboden', 'fachboden', { min: 'seite_l.max', max: 'seite_r.min' }, { center: '0', size: '25' }, { min: 'rueckwand.max', max: 'seite_l.max - 30' }, { material: { finish: 'verzinkt' }, repeat: { axis: 'y', mode: 'verteilen', count: 'fachboeden', from: 'boden.max', to: 'deckel.min' } }));
    const front = String(p.front || 'doors');
    if (front !== 'open') {
      const two = String(p.doorCount || 'auto') === '2' || String(p.doorCount || 'auto') === 'auto';
      const fc = colorFrom(p.frontColor, '7035'), glass = /glass|window/.test(front);
      const door = (id, name, x, hinge) => ({ id, name, role: 'tuer', shape: 'box', material: glass ? { finish: 'glas' } : { finish: 'pulver', color: fc }, x, y: { min: 'sockel + 2', max: 'hoehe - 14' }, z: { min: 'seite_l.max - 20', size: '20' }, motion: { type: 'door', hinge, angle: 110 } });
      if (two) parts.push(door('tuer_l', 'Tür links', { min: 'seite_l.max + 1.5', max: 'breite / 2 - 1.5' }, 'left'), door('tuer_r', 'Tür rechts', { min: 'breite / 2 + 1.5', max: 'seite_r.min - 1.5' }, 'right'),
        { id: 'griff', name: 'Drehgriff', role: 'griff', shape: 'handle', material: { finish: 'edelstahl' }, x: { max: 'tuer_r.min + 50', size: '24' }, y: { center: 'tuer_r.center', size: '110' }, z: { min: 'tuer_r.max', size: '24' }, follow: 'tuer_r' });
      else parts.push(door('tuer', 'Tür', { min: 'seite_l.max + 1.5', max: 'seite_r.min - 1.5' }, 'right'));
    }
    if (String(p.hangingRail) === 'true' || String(p.hangingRail).includes('{')) parts.push({ id: 'kleiderstange', name: 'Kleiderstange', role: 'kleiderstange', shape: 'rod', material: { finish: 'chrom' }, x: { min: 'seite_l.max', max: 'seite_r.min' }, y: { max: 'deckel.min - 70', size: '25' }, z: { center: 'tiefe / 2', size: '25' } });
    return { type: 'studio', version: 1, params, parts };
  }
  if (model.builder === 'locker') {
    const params = [paramFrom('abteile', 'Abteile', p.compartments, 3, ''), paramFrom('abteilbreite', 'Abteilbreite', p.compWidth, 300), P('staerke', 'Rahmen (Darstellung)', 15),
      P('breite', 'Breite', 0, { formel: 'abteile * abteilbreite + 2 * staerke' }), paramFrom('hoehe_korpus', 'Korpushöhe', p.height, 1700), paramFrom('tiefe', 'Tiefe', p.depth, 500),
      P('sockel', 'Unterbau', 100), P('hoehe', 'Gesamthöhe', 0, { formel: 'sockel + hoehe_korpus' })];
    const body = colorFrom(p.bodyColor, '7035'), door = colorFrom(p.doorColor, '7035');
    const parts = CARCASS().map(x => ({ ...x, material: { finish: 'pulver', color: body } }));
    parts.find(x => x.id === 'sockel_blende').material.color = colorFrom(p.baseColor, '9005');
    parts.push(
      box('trennwand', 'Trennwand', 'trennwand', { center: '0', size: '2' }, { min: 'boden.max', max: 'deckel.min' }, { min: 'rueckwand.max', max: 'seite_l.max - 20' }, { material: { finish: 'pulver', color: body }, repeat: { axis: 'x', mode: 'verteilen', count: 'abteile - 1', from: 'seite_l.max', to: 'seite_r.min' } }),
      box('hutboden', 'Hutboden', 'fachboden', { min: '0', size: '100' }, { max: 'deckel.min - 290', size: '15' }, { min: 'rueckwand.max', max: 'seite_l.max - 25' }, { material: { finish: 'pulver', color: body }, repeat: { axis: 'x', mode: 'felder', count: 'abteile', from: 'seite_l.max', to: 'seite_r.min', gap: '4' } }),
      { id: 'stange', name: 'Kleiderstange', role: 'kleiderstange', shape: 'rod', material: { finish: 'chrom' }, x: { min: '0', size: '100' }, y: { max: 'hutboden.min - 50', size: '20' }, z: { center: 'tiefe / 2', size: '20' }, repeat: { axis: 'x', mode: 'felder', count: 'abteile', from: 'seite_l.max', to: 'seite_r.min', gap: '4' } },
      { id: 'tuer', name: 'Tür', role: 'tuer', shape: 'box', material: { finish: 'pulver', color: door }, x: { min: '0', size: '100' }, y: { min: 'boden.min + 24', max: 'deckel.max - 24' }, z: { min: 'seite_l.max - 20', size: '20' }, motion: { type: 'door', hinge: 'right', angle: 108 }, repeat: { axis: 'x', mode: 'felder', count: 'abteile', from: 'seite_l.max', to: 'seite_r.min', gap: '5' } },
      { id: 'riegel', name: 'Verschluss', role: 'griff', shape: 'handle', material: { finish: 'edelstahl' }, x: { min: 'tuer.min + 22', size: '18' }, y: { center: 'tuer.center', size: '70' }, z: { min: 'tuer.max', size: '18' }, follow: 'tuer', repeatWith: 'tuer' },
    );
    return { type: 'studio', version: 1, params, parts };
  }
  return null;
}
/** Schnelltest für Vorlagen und Nachbauten: rechnet sich das Modell fehlerfrei? */
export const templateSolves = def => solveStudio(def.model, { definition: def, values: {} }).issues.length === 0;
