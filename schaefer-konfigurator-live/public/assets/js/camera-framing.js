/* =====================================================================
   KAMERAFÜHRUNG – Detailzoom und verlässlicher Produktmittelpunkt
   Inhalt: Rückführung beim Herauszoomen, blickrichtungsneutrale Verschiebung,
   zeitbasierte Kamerafahrten ohne Verlangsamung nach einem langen Frame.
   ===================================================================== */
export function zoomReturnWeight(before, after, overview) {
  if (!(after > before) || !(overview > 0)) return 0;
  const span = overview - before;
  return span <= 1e-6 ? 1 : Math.min(1, Math.max(0, (after - before) / span));
}
export function recenteredPose(position, target, anchor, weight) {
  const w = Math.max(0, Math.min(1, weight));
  const shift = anchor.map((v, i) => (v - target[i]) * w);
  return { position: position.map((v, i) => v + shift[i]), target: target.map((v, i) => v + shift[i]) };
}
export function elapsedProgress(start, now, durationMs) {
  return durationMs <= 0 ? 1 : Math.min(1, Math.max(0, (now - start) / durationMs));
}
