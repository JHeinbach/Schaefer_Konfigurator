/* =====================================================================
   PNG um die Auflösung ergänzen (Block pHYs), damit Zeichnungen beim Einfügen und Drucken ihre echte Größe haben
   ---------------------------------------------------------------------
   mitAufloesung(daten: Uint8Array, dpi) → Uint8Array
   ===================================================================== */
const TABELLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const pruefsumme = l => {
  let c = 0xFFFFFFFF;
  for (const x of l) c = TABELLE[(c ^ x) & 255] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
};
const KOPF_ENDE = 33; // Kennung (8) und Block IHDR (25)

export function mitAufloesung(daten, dpi) {
  const jeMeter = Math.round(dpi / 0.0254);
  const block = new Uint8Array(21);
  const s = new DataView(block.buffer);
  s.setUint32(0, 9);
  block.set([0x70, 0x48, 0x59, 0x73], 4);
  s.setUint32(8, jeMeter);
  s.setUint32(12, jeMeter);
  block[16] = 1;
  s.setUint32(17, pruefsumme(block.subarray(4, 17)));
  const aus = new Uint8Array(daten.length + block.length);
  aus.set(daten.subarray(0, KOPF_ENDE));
  aus.set(block, KOPF_ENDE);
  aus.set(daten.subarray(KOPF_ENDE), KOPF_ENDE + block.length);
  return aus;
}
