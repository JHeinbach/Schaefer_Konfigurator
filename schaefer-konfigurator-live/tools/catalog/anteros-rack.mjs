/* =====================================================================
   SCHÄFER Konfigurator Live – Startprodukt „IS-1 Serverrack“ aus ANTEROS-Exporten erzeugen (ohne Datenbank)
   ---------------------------------------------------------------------
   Inhalt
     npm run anteros:rack -- <Produktexport.xlsx> [Reihenexport.xlsx] [--pruefen]
     Schreibt data/seed/products/19-rack-is1-anteros.json (Herkunft „echt“, live). Mit --pruefen nur vergleichen
     (Exit 1, wenn die Datei nicht dem Export entspricht). Danach: npm run db:seed-sql.
   Dieselbe Logik nutzt die Importverwaltung („Rack-Produkt übernehmen“): server/lib/import/anteros-rack.js.
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { leseAnterosDatei } from '../../server/lib/import/anteros-lesen.js';
import { rackProduktAusPim } from '../../server/lib/import/anteros-rack.js';
import { rackDefinitions } from '../../server/lib/rack-engine.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const ZIEL = path.join(ROOT, 'data/seed/products/19-rack-is1-anteros.json');
const args = process.argv.slice(2), pruefen = args.includes('--pruefen'), dateien = args.filter(a => !a.startsWith('--'));
if (!dateien.length) { console.error('Aufruf: npm run anteros:rack -- <Produktexport.xlsx> [Reihenexport.xlsx] [--pruefen]'); process.exit(2); }
const produkte = leseAnterosDatei(fs.readFileSync(dateien[0]), dateien[0]);
const reihe = dateien[1] ? leseAnterosDatei(fs.readFileSync(dateien[1]), dateien[1]).reihen[0] || null : null;
const basis = rackDefinitions().find(d => /** @type {any} */ (d).rack.model === 'is1server');
const datum = pruefen && fs.existsSync(ZIEL) ? JSON.parse(fs.readFileSync(ZIEL, 'utf8')).sources?.[0]?.date : undefined;
const out = rackProduktAusPim({ basis, reihe, artikel: produkte.produkte, ...(datum ? { datum } : {}) });
const text = JSON.stringify({ ...out.definition, _herkunft: 'echt', _seedStatus: 'live', _sort: 590 }, null, 1) + '\n';
console.log(`${out.artikel.length} Artikel übernommen, ${out.uebersprungen.length} übersprungen${out.uebersprungen.length ? ': ' + out.uebersprungen.map(u => `${u.code} (${u.grund})`).join(', ') : ''}.`);
if (pruefen) { const ok = fs.existsSync(ZIEL) && fs.readFileSync(ZIEL, 'utf8') === text; console.log(ok ? 'Startdatei ist aktuell.' : 'Startdatei weicht vom Export ab.'); process.exit(ok ? 0 : 1); }
fs.writeFileSync(ZIEL, text);
console.log(`Geschrieben: ${path.relative(ROOT, ZIEL)}`);
