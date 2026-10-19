/* =====================================================================
   Regression der 3D-Serverlaufzeit
   Inhalt
     1. Fehlender Draco-Decoder wird als Serverfehler erkannt, nicht als Dateifehler
     2. Nach Wiederherstellung kann dieselbe gültige Datei erfolgreich verarbeitet werden
     3. Buildprüfung garantiert einen gültigen, ausdrücklich gepackten WASM-Decoder
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { syncBuiltinESMExports } from 'node:module';
import { makeTestGlb } from './fixtures.mjs';
import { optimizeGlb } from '../server/lib/glb-optimize.js';
import { checkRuntime } from '../tools/check-runtime.mjs';

test('Fehlendes Server-WASM erzeugt 503 mit Lösung und kann danach erneut geladen werden', async t => {
  const glb = await makeTestGlb(), original = fs.readFile;
  const errorLog = t.mock.method(console, 'error', () => {});
  const read = t.mock.method(fs, 'readFile', async (file, ...args) => {
    if (String(file).endsWith('draco_decoder_gltf.wasm')) throw Object.assign(new Error('ENOENT /var/task/node_modules/draco3dgltf/draco_decoder_gltf.wasm'), { code: 'ENOENT' });
    return original(file, ...args);
  });
  syncBuiltinESMExports();
  try { await assert.rejects(optimizeGlb(glb), error => error.status === 503 && error.code === 'modell_werkzeuge' && /Server/.test(error.message) && !error.message.includes('/var/task') && !error.hinweis.includes('neu exportieren')); }
  finally { read.mock.restore(); errorLog.mock.restore(); syncBuiltinESMExports(); }
  const result = await optimizeGlb(glb); assert.equal(result.report.varianten.web.validation.errors, 0);
});
test('Server-Build enthält einen gültigen und explizit eingeschlossenen Draco-Decoder', async () => { await checkRuntime(); });
