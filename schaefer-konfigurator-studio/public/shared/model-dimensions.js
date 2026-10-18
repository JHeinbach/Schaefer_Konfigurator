/* =====================================================================
   Gemeinsame Außenmaße von parametrischen Modellen
   Inhalt
     1. Kleiderspind: gleiche Berechnung für Geometrie, Vorlagen und Unterlagen
     2. Übrige Baukästen: Schätzung, bis die konkrete Geometrie verfügbar ist
   ===================================================================== */
export const LOCKER_SIDE_FRAME = 15;
export function lockerLayout(p = {}) {
  const compartments = Math.max(1, Math.min(6, p.compartments | 0)), compartmentWidth = Number(p.compWidth) || 300;
  const depth = Number(p.depth) || 500, bodyHeight = Number(p.height) || 1700;
  const bench = p.base === 'sitzbank', benchDepth = 320, baseHeight = p.base === 'sockel' ? 100 : bench ? 420 : 150;
  return { compartments, compartmentWidth, depth, bodyHeight, bench, benchDepth, baseHeight,
    dims: { w: compartments * compartmentWidth + 2 * LOCKER_SIDE_FRAME, h: bodyHeight + baseHeight, d: depth + (bench ? benchDepth : 0), exact: true } };
}
export function modelDimensions(model, params = {}) {
  if (model?.type === 'builder' && model.builder === 'locker') return lockerLayout(params).dims;
  const out = { w: Number(params.width) || null, h: Number(params.height || params.workHeight) || null, d: Number(params.depth) || null, exact: false };
  return out.w || out.h || out.d ? out : null;
}
