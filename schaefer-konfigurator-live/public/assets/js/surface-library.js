/* =====================================================================
   Oberflächen im Browser laden
   Inhalt
     1. Zentralen Bestand vor Produktauswahl und 3D-Aufbau übernehmen
     2. Fehler weitergeben; nach Verwaltungsänderungen ausdrücklich neu laden
   ===================================================================== */
import { requestJson } from './request.js';
import { applySurfaceLibrary } from '/shared/surface-library.js';
let pending, loaded = false;
export async function loadSurfaceLibrary(force = false) {
  if (loaded && !force) return;
  pending ||= requestJson('/api/oberflaechen').then(data => { applySurfaceLibrary(data); loaded = true; }).finally(() => { pending = null; });
  await pending;
}
