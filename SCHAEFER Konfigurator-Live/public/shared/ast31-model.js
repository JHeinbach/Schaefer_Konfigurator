/* =====================================================================
   AST31 – Vertrag für das Detailmodell (Geometrie in Metern, Oberfläche in Millimetern)
   ---------------------------------------------------------------------
   Inhalt
     1. Breiten und Modellrevision
     2. ast31HeightRange: Höhenbereich je Gestell und Plattenart
     3. ast31AssetUrl: Pfad der Modelldatei
   ===================================================================== */
export const AST31_WIDTHS = [750, 1500, 2000];
export const AST31_ASSET_REVISION = '20261010d';
export function ast31HeightRange(frame, top) {
  return frame === 'elektrisch' ? (top === 'multiplex' ? [730, 1155] : [725, 1150]) : [800, 1030];
}
export function ast31AssetUrl(width) {
  const w = Number(width);
  if (!AST31_WIDTHS.includes(w)) throw new Error(`Kein AST31-Detailmodell für ${width} mm vorhanden.`);
  return `/assets/models/ast31/AST31_${w}_Multiplex.glb?v=${AST31_ASSET_REVISION}`;
}
