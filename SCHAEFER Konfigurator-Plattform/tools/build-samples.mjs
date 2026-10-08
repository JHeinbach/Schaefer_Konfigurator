/* Beispieldateien für den SAP-Import erzeugen (public/vorlagen/).
   Die Materialnummern „BSP…“ sind ausgedacht und dienen nur zum Üben.
   Die Preisliste verwendet echte SAS-Nummern der FS-Serie mit +3,5 % (Beispiel für eine Preisrunde).
   Aufruf: node tools/build-samples.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { toCsv, writeXlsx } from '../server/lib/tables.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public', 'vorlagen');
fs.mkdirSync(OUT, { recursive: true });
const write = (name, buf) => { fs.writeFileSync(path.join(OUT, name), buf); console.log('  ' + name); };

/* 1) Materialliste eines neuen Produkts (so sieht ein SAP-Auszug typischerweise aus, z. B. aus SE16N/MM60) */
const head = ['Material', 'Materialkurztext', 'Breite [mm]', 'Höhe [mm]', 'Tiefe [mm]', 'Farbe', 'Fachböden', 'Nettopreis', 'Währung', 'Bruttogewicht', 'Warengruppe'];
const rows = [head];
const farben = [['7035', 'Lichtgrau RAL 7035'], ['5010', 'Enzianblau RAL 5010'], ['7016', 'Anthrazitgrau RAL 7016']];
let n = 100;
for (const b of [800, 1000, 1200]) for (const h of [1000, 1950]) for (const t of [500, 600]) for (const [code, fname] of farben) {
  const boeden = h === 1000 ? 2 : 4;
  const price = Math.round((289 + (b - 800) * 0.32 + (h === 1950 ? 170 : 0) + (t === 600 ? 35 : 0) + (code === '7035' ? 0 : 18)) * 100) / 100;
  rows.push([`BSP10${String(n++).padStart(4, '0')}`, `Werkzeugschrank WSK ${b}x${t}x${h} ${fname.split(' RAL')[0]}`, b, h, t, fname, boeden, price, 'EUR', Math.round((b * h * t) / 9e6 * 10) / 10 + 28, 'B845']);
}
write('Beispiel_Materialliste_Werkzeugschrank.xlsx', writeXlsx([{ name: 'Materialliste', rows }]));
write('Beispiel_Materialliste_Werkzeugschrank.csv', toCsv(rows.map(r => r.map(v => typeof v === 'number' ? String(v).replace('.', ',') : v))));

/* 2) Preisliste (Material; Preis) – z. B. aus SAP-Konditionen (VK13) exportiert */
const fsDef = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/seed/products/02-fs-serie.json'), 'utf8'));
const main = fsDef.positions.find(p => p.role === 'main');
const pl = [['Material', 'Bezeichnung', 'Betrag', 'Währung', 'gültig ab']];
for (const r of main.rows.filter(x => x.sap && typeof x.price === 'number').slice(0, 60)) pl.push([r.sap, r.text, (Math.round(r.price * 1.035 * 100) / 100).toFixed(2).replace('.', ','), 'EUR', '01.01.2027']);
write('Beispiel_Preisliste_2027.csv', toCsv(pl));

/* 3) Merkmalsliste (Merkmal; Wert; Bezeichnung) – wie ein Auszug aus CT04 */
const ml = [['Merkmal', 'Merkmalswert', 'Bezeichnung'], ['FARBE', '7035', 'Lichtgrau RAL 7035'], ['FARBE', '5010', 'Enzianblau RAL 5010'], ['FARBE', '7016', 'Anthrazitgrau RAL 7016'], ['FARBE', '3020', 'Verkehrsrot RAL 3020'], ['SCHLOSS', 'ZYL', 'Zylinderschloss'], ['SCHLOSS', 'CODE', 'Zahlenschloss'], ['SCHLOSS', 'RFID', 'RFID-Schloss']];
write('Beispiel_Merkmalsliste.csv', toCsv(ml));
console.log(`Beispieldateien in ${path.relative(ROOT, OUT)}/ erzeugt.`);
