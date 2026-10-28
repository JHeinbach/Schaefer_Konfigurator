/* =====================================================================
   Bauteilarten eines Grundprodukts erkennen (ohne KI)
   Inhalt
     1. ROLES: Bauteilarten mit deutscher Bezeichnung und Gruppe
     2. recognizeRole: zuerst am CAD-Namen, sonst an Form und Lage (dünne Achse, Rand des Modells)
     3. recognizeRoles: alle Teile eines Modells; gesetzte Rollen (model.roles) haben Vorrang
   Maße in mm im Produktrahmen: x = Breite nach rechts, y = Höhe nach oben, z = Tiefe nach vorne.
   ===================================================================== */
export const ROLES = {
  seitenwand: { name: 'Seitenwand', group: 'Korpus' },
  boden: { name: 'Boden', group: 'Korpus' },
  deckel: { name: 'Deckel / Dach', group: 'Korpus' },
  rueckwand: { name: 'Rückwand', group: 'Korpus' },
  trennwand: { name: 'Trennwand', group: 'Korpus' },
  sockel: { name: 'Sockel', group: 'Korpus' },
  fuss: { name: 'Fuß / Rolle', group: 'Korpus' },
  rahmen: { name: 'Rahmen / Profil', group: 'Korpus' },
  fachboden: { name: 'Fachboden (fest)', group: 'Innen' },
  kleiderstange: { name: 'Kleiderstange', group: 'Innen' },
  schublade: { name: 'Schublade', group: 'Front' },
  tuer: { name: 'Tür', group: 'Front' },
  klappe: { name: 'Klappe', group: 'Front' },
  blende: { name: 'Blende', group: 'Front' },
  griff: { name: 'Griff', group: 'Front' },
  platte: { name: 'Platte', group: 'Sonstiges' },
  sonstiges: { name: 'Sonstiges', group: 'Sonstiges' }
};
/** @type {Array<[RegExp, string]>} Reihenfolge wichtig: „Fachboden“ vor „Boden“, „Seitenwand“ vor „Wand“ */
const NAME_HINTS = [[/seite|wange|side/i, 'seitenwand'], [/fachboden|einlegeboden|tablar|shelf/i, 'fachboden'], [/boden|bottom|floor/i, 'boden'], [/deckel|dach|abdeck|top/i, 'deckel'],
  [/r(ü|ue)ck|back/i, 'rueckwand'], [/trenn|mittelwand|divider/i, 'trennwand'], [/t(ü|ue)r|fl(ü|ue)gel|door/i, 'tuer'], [/klappe|flap/i, 'klappe'], [/schub|auszug|drawer/i, 'schublade'],
  [/blende|front/i, 'blende'], [/kleiderstange|stange|rohr/i, 'kleiderstange'], [/sockel|plinth|base/i, 'sockel'], [/fu(ß|ss)|gleiter|rolle|foot|caster/i, 'fuss'], [/griff|knauf|muschel|handle/i, 'griff'],
  [/rahmen|steg|profil|frame/i, 'rahmen'], [/platte|plate/i, 'platte']];

/**
 * Bauteilart erkennen.
 * @param {string} name CAD-Name des Bauteils
 * @param {{ min: number[], max: number[] }} box Bauteilmaße in mm
 * @param {{ min: number[], max: number[] }} bounds Maße des ganzen Modells in mm
 * @returns {{ role: string, sure: boolean }}
 */
export function recognizeRole(name, box, bounds) {
  for (const [re, role] of NAME_HINTS) if (re.test(String(name || ''))) return { role, sure: true };
  const s = [0, 1, 2].map(k => box.max[k] - box.min[k]), sorted = [...s].sort((a, b) => a - b);
  const B = bounds || box, size = k => B.max[k] - B.min[k], tol = k => Math.max(2, size(k) * 0.03);
  const atMin = k => box.min[k] - B.min[k] < tol(k), atMax = k => B.max[k] - box.max[k] < tol(k);
  // Stange: zwei kleine, eine lange Achse
  if (sorted[0] > 0 && sorted[1] < 60 && sorted[2] > 6 * sorted[1]) return { role: s[1] === sorted[2] ? 'fuss' : 'kleiderstange', sure: false };
  // Keine dünne Platte: Sockel (unten, niedrig) oder Sonstiges
  if (sorted[0] > 60 || sorted[0] * 4 > sorted[1]) return { role: atMin(1) && s[1] < Math.max(160, size(1) * 0.12) ? 'sockel' : 'sonstiges', sure: false };
  const thin = s.indexOf(sorted[0]);
  if (thin === 0) return { role: atMin(0) || atMax(0) ? 'seitenwand' : 'trennwand', sure: false };
  if (thin === 1) {
    if (box.min[1] - B.min[1] < Math.min(Math.max(tol(1), 200), size(1) * 0.15)) return { role: 'boden', sure: false };
    return { role: atMax(1) ? 'deckel' : 'fachboden', sure: false };
  }
  // Dünn in der Tiefe: hinten Rückwand, vorne Tür (schmale Teile vorne: Blende)
  if (atMin(2)) return { role: 'rueckwand', sure: false };
  if (atMax(2)) return { role: s[1] < size(1) * 0.12 ? 'blende' : 'tuer', sure: false };
  return { role: 'platte', sure: false };
}

/**
 * Rollen aller Teile; ausdrücklich gesetzte Rollen (model.roles) gewinnen.
 * @param {Array<{ ref: string, name?: string, min: number[], max: number[] }>} parts
 * @param {Array<{ ref: string, role: string }>} [set]
 */
export function recognizeRoles(parts, set = []) {
  const bounds = boundsOf(parts), fixed = new Map((set || []).filter(r => r && ROLES[r.role]).map(r => [r.ref, r.role]));
  return parts.map(p => fixed.has(p.ref) ? { ref: p.ref, role: /** @type {string} */ (fixed.get(p.ref)), sure: true, set: true } : { ref: p.ref, ...recognizeRole(p.name || '', p, bounds), set: false });
}
/** @param {Array<{ min: number[], max: number[] }>} boxes */
export function boundsOf(boxes) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const b of boxes) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], b.min[k]); max[k] = Math.max(max[k], b.max[k]); }
  return { min, max };
}
