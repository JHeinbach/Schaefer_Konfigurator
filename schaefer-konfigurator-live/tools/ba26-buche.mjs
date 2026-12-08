/* =====================================================================
   SCHÄFER Konfigurator Live – Buchenholz der Sitzbank (Kleiderspind KL26)
   ---------------------------------------------------------------------
   Leitet aus der Poly-Haven-Textur „white_maple_veneer“ (CC0; feine, ruhige Maserung, Faser waagerecht) eine lackierte Buche ab:
   Helligkeitsverlauf der Maserung bleibt, Farbton Buche natur lackiert (hell rötlich-beige wie die Buchenleisten der Sitzbank auf
   den Schäfer-Shop-Fotos). Ergebnis (1 m × 1 m je Kachel, WebP): public/assets/texturen/buche-{farbe,normal,rau}.webp
   Inhalt
     1. Aufruf  2. Farbe  3. Normalen und Rauheit
   Aufruf: node tools/ba26-polyhaven.mjs <ordner>; node tools/ba26-buche.mjs <ordner>
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

/* ---------- 1. Aufruf ---------- */
const ordner = process.argv[2];
if (!ordner) { console.error('Aufruf: node tools/ba26-buche.mjs <arbeitsordner mit polyhaven/>'); process.exit(1); }
const q = path.join(ordner, 'polyhaven', 'texturen', 'white_maple_veneer');
const ziel = 'public/assets/texturen';
fs.mkdirSync(ziel, { recursive: true });
const ZIEL_FARBE = [214, 171, 128];   // Buche natur, lackiert (Mittelwert der Textur)

/* ---------- 2. Farbe ---------- */
const { data, info } = await sharp(path.join(q, 'diff.jpg')).removeAlpha().raw().toBuffer({ resolveWithObject: true });
let summe = 0; for (let i = 0; i < data.length; i += 3) summe += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
const mittel = summe / (data.length / 3), aus = Buffer.alloc(data.length);
for (let i = 0; i < data.length; i += 3) {
  const L = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
  const rel = Math.pow(L / mittel, 2.2);   // Maserung etwas kräftiger als beim hellen Ahorn
  for (let c = 0; c < 3; c++) aus[i + c] = Math.max(0, Math.min(255, Math.round(ZIEL_FARBE[c] * rel)));
}
await sharp(aus, { raw: { width: info.width, height: info.height, channels: 3 } }).webp({ quality: 86 }).toFile(path.join(ziel, 'buche-farbe.webp'));

/* ---------- 3. Normalen und Rauheit ---------- */
await sharp(path.join(q, 'nor.jpg')).webp({ quality: 88 }).toFile(path.join(ziel, 'buche-normal.webp'));
await sharp(path.join(q, 'rough.jpg')).linear(0.7, 20).webp({ quality: 84 }).toFile(path.join(ziel, 'buche-rau.webp'));   // Lack: glatter
for (const f of ['buche-farbe', 'buche-normal', 'buche-rau']) console.log(`${ziel}/${f}.webp`, (fs.statSync(path.join(ziel, f + '.webp')).size / 1024).toFixed(0), 'KB');
