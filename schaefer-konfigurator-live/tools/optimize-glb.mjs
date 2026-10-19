/* =====================================================================
   SCHÄFER Konfigurator Live – GLB-Optimierung auf der Kommandozeile
   ---------------------------------------------------------------------
   Inhalt
     1. Aufruf: npm run glb -- modell.glb [zielordner]
     2. Erzeugt <name>.web.glb und <name>.ultra.glb sowie <name>.bericht.json
        mit denselben Einstellungen wie der Upload im Produkt-Assistenten
   Nützlich, um große Modelle vorab zu prüfen, bevor sie hochgeladen werden.
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { optimizeGlb } from '../server/lib/glb-optimize.js';

const [src, outDir = path.dirname(src || '.')] = process.argv.slice(2);
if (!src || !fs.existsSync(src)) { console.error('Aufruf: npm run glb -- modell.glb [zielordner]'); process.exit(1); }
const base = path.join(outDir, path.basename(src, path.extname(src)));
try {
  const r = await optimizeGlb(fs.readFileSync(src), { name: path.basename(src) });
  fs.mkdirSync(outDir, { recursive: true });
  for (const [k, v] of Object.entries(r.variants)) fs.writeFileSync(`${base}.${k}.glb`, v.bytes);
  fs.writeFileSync(`${base}.bericht.json`, JSON.stringify(r.report, null, 2) + '\n');
  const mb = n => (n / 1048576).toFixed(2) + ' MB';
  console.log(`${r.report.datei}: ${mb(r.report.original.bytes)} → web ${mb(r.variants.web.size)}, ultra ${mb(r.variants.ultra.size)} (${r.report.dauerMs} ms)`);
  if (r.report.masse) console.log(`Maße: ${r.report.masse.breiteMm} × ${r.report.masse.hoeheMm} × ${r.report.masse.tiefeMm} mm`);
  for (const h of r.report.hinweise) console.log('Hinweis: ' + h);
} catch (e) { console.error('Fehler: ' + e.message); process.exit(1); }
