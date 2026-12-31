/* =====================================================================
   USDZ nachbessern: Der Exporter von three.js schreibt zwei Angaben mit falschem Typ, usdchecker lehnt die Datei deshalb ab
   ---------------------------------------------------------------------
   usdzRichten(bytes)      → Uint8Array mit richtigen Typen
   usdzPacken({ name: Uint8Array })   ZIP ohne Kompression, der Inhalt jeder Datei beginnt an einer durch 64 teilbaren Stelle (Vorgabe von USDZ). Die erste Datei ist die Szene
   ===================================================================== */
import { strFromU8, strToU8, unzipSync, zipSync } from '../../../app/vendor/three/examples/jsm/libs/fflate.module.js';

export function usdzPacken(dateien) {
  const teile = {};
  let ort = 0;
  for (const [name, inhalt] of Object.entries(dateien)) {
    // Kopf 30 Byte, Name, dann das Zusatzfeld mit 4 Byte eigenem Kopf zum Auffüllen
    const kopf = ort + 30 + strToU8(name).length;
    const fuellen = kopf % 64 ? (64 - (kopf + 4) % 64) % 64 : -1;
    teile[name] = [inhalt, fuellen < 0 ? {} : { extra: { 12345: new Uint8Array(fuellen) } }];
    ort = kopf + (fuellen < 0 ? 0 : 4 + fuellen) + inhalt.length;
  }
  return zipSync(teile, { level: 0 });
}
export function usdzRichten(bytes) {
  const dateien = unzipSync(bytes);
  const szene = Object.keys(dateien)[0];
  dateien[szene] = strToU8(strFromU8(dateien[szene]).replaceAll('token inputs:varname', 'string inputs:varname').replaceAll('token inputs:in.connect', 'float2 inputs:in.connect'));
  return usdzPacken(dateien);
}
