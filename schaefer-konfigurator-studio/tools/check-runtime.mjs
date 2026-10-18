/* =====================================================================
   Prüfung der Server-Artefakte vor jedem Build
   Inhalt
     1. Draco-WASM muss installiert, gültig und im Vercel-Paket eingeschlossen sein
   ===================================================================== */
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
export async function checkRuntime() {
  const bytes = await readFile(require.resolve('draco3dgltf/draco_decoder_gltf.wasm'));
  if (!WebAssembly.validate(bytes)) throw new Error('Der Draco-Decoder ist beschädigt. Bitte npm ci ausführen und den Build erneut starten.');
  const config = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
  if (!config.functions?.['api/index.js']?.includeFiles?.includes('node_modules/draco3dgltf/*.wasm')) throw new Error('Der Draco-Decoder fehlt im Vercel-Funktionspaket. includeFiles in vercel.json um node_modules/draco3dgltf/*.wasm ergänzen.');
}
