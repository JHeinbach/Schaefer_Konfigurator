/* =====================================================================
   SCHÄFER Produktwelt – Produktbilder für die Infotafeln weboptimieren
   ---------------------------------------------------------------------
   Inhalt
     1. Quelle welt/.render/produkte/<id>.png (aus welt/blender/produktbilder.py)
     2. Ziel welt/medien/produkte/<id>.webp, 1200 px breit, Qualität 84
   Aufruf: node welt/werkzeuge/produktbilder.mjs
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const WELT = path.resolve(import.meta.dirname, '..');
const QUELLE = path.join(WELT, '.render', 'produkte');
const ZIEL = path.join(WELT, 'medien', 'produkte');

if (!fs.existsSync(QUELLE)) {
  console.error(`Keine Produktbilder in ${QUELLE}. Bitte zuerst welt/blender/produktbilder.py in Blender ausführen.`);
  process.exit(1);
}
fs.mkdirSync(ZIEL, { recursive: true });
for (const datei of fs.readdirSync(QUELLE).filter(f => f.endsWith('.png'))) {
  const ziel = path.join(ZIEL, datei.replace(/\.png$/, '.webp'));
  await sharp(path.join(QUELLE, datei)).resize({ width: 1200 }).webp({ quality: 84, effort: 6 }).toFile(ziel);
  console.log(`${datei} → ${path.relative(WELT, ziel)} (${Math.round(fs.statSync(ziel).size / 1024)} KB)`);
}
