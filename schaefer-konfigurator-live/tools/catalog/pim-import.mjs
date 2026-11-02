/* =====================================================================
   SCHÄFER Konfigurator Live – PIM-Export (ANTEROS) offline prüfen
   ---------------------------------------------------------------------
   Inhalt
     1. npm run pim -- lesen export.xml|export.csv
        → was im Export steht (Datensätze, Nummern, Merkmale, Medien, Beziehungen)
     2. npm run pim -- pruefen export.xml --produkt data/seed/products/06-spind.json --id <ANTEROS-ID>
          [--fakten "Material,Schutzart"] [--ausgabe neu.json]
        → Zuordnung wie beim späteren Import: Änderungen alt → neu, Meldungen, Produktprüfung
          des Ergebnisses (shared/product-check.js); --ausgabe schreibt die neue Definition
     Exit-Code 0 = keine Fehler, 1 = Fehler gefunden, 2 = Datei unlesbar bzw. Aufruf falsch
   Ohne Datenbank, ohne Netz, ohne KI. Nützlich, um ein neues Exportprofil zu testen (docs/PIM-SAP-IMPORT.md).
   ===================================================================== */
import fs from 'node:fs';
import { lesePimDatei, PimLeseFehler } from '../../server/lib/import/pim-lesen.js';
import { zuordnen } from '../../server/lib/import/pim-zuordnung.js';
import { checkProduct } from '../../shared/product-check.js';

const [cmd, ...rest] = process.argv.slice(2);
const opt = (/** @type {string} */ name) => { const i = rest.indexOf(`--${name}`); return i >= 0 && rest[i + 1] && !rest[i + 1].startsWith('--') ? rest[i + 1] : undefined; };
const datei = rest.find((a, i) => !a.startsWith('--') && !(i > 0 && rest[i - 1].startsWith('--')));
const kurz = (/** @type {unknown} */ v) => { const s = typeof v === 'string' ? v : JSON.stringify(v); return s === undefined ? '–' : s.length > 90 ? s.slice(0, 87) + '…' : s; };

if (!['lesen', 'pruefen'].includes(cmd) || !datei) {
  console.error('Aufruf: npm run pim -- lesen export.xml\n        npm run pim -- pruefen export.xml --produkt data/seed/products/06-spind.json --id <ANTEROS-ID> [--fakten "Material,Schutzart"] [--ausgabe neu.json]');
  process.exit(2);
}
let gelesen;
try { gelesen = lesePimDatei(fs.readFileSync(datei), datei); }
catch (e) { console.error(e instanceof PimLeseFehler ? `${e.message}${e.hint ? `\n→ ${e.hint}` : ''}` : `Datei unlesbar: ${/** @type {Error} */ (e).message}`); process.exit(2); }

const { format, produkte } = gelesen;
console.log(`${datei}: ${format === 'bmecat' ? 'BMEcat' : 'CSV'}, ${produkte.length} Datensätze`);
if (cmd === 'lesen') {
  for (const p of produkte) {
    console.log(`  ${p.externeId}  ${p.name || '(ohne Namen)'}${p.sap || p.shop ? `  [SAP ${p.sap || '–'} · Shop ${p.shop || '–'}]` : ''}`);
    if (p.merkmale.length) console.log(`      Merkmale: ${p.merkmale.map(m => `${m.name}=${m.wert}${m.einheit ? ' ' + m.einheit : ''}`).join('; ')}`);
    if (p.medien.length) console.log(`      Medien: ${p.medien.map(m => `${m.datei} (${m.zweck})`).join(', ')}`);
    if (p.beziehungen.length) console.log(`      Beziehungen: ${p.beziehungen.map(b => `${b.art} → ${b.ziel}`).join(', ')}`);
  }
  process.exit(0);
}

const produktDatei = opt('produkt'), externeId = opt('id');
if (!produktDatei || !externeId) { console.error('Bitte --produkt <definition.json> und --id <ANTEROS-ID> angeben.'); process.exit(2); }
let definition;
try { definition = JSON.parse(fs.readFileSync(produktDatei, 'utf8')); } catch (e) { console.error(`Produktdefinition unlesbar: ${/** @type {Error} */ (e).message}`); process.exit(2); }
const fakten = (opt('fakten') || '').split(',').map(s => s.trim()).filter(Boolean);
const r = zuordnen({ definition, produkte, externeId, fakten });
const pruefung = checkProduct(r.definition).filter(i => i.level === 'fehler');
const vorher = new Set(checkProduct(definition).filter(i => i.level === 'fehler').map(i => i.message));
const neueFehler = pruefung.filter(i => !vorher.has(i.message));
const fehler = r.meldungen.filter(m => m.stufe === 'fehler').length + neueFehler.length;

console.log(`${definition.name || definition.id} ← ${externeId}: ${r.status === 'geaendert' ? `${r.aenderungen.length} Änderungen` : 'unverändert'}, ${r.zugeordnet} Artikel zugeordnet – ${fehler ? `${fehler} FEHLER` : 'KEINE FEHLER'}`);
for (const a of r.aenderungen) console.log(`  ~ ${a.feld}: ${kurz(a.alt)} → ${kurz(a.neu)}`);
for (const m of r.meldungen) console.log(`  ${m.stufe === 'fehler' ? '✗' : m.stufe === 'warnung' ? '!' : '·'} ${m.text}${m.hinweis ? `\n      → ${m.hinweis}` : ''}`);
for (const i of neueFehler) console.log(`  ✗ [Produktprüfung] ${i.message}${i.hint ? `\n      → ${i.hint}` : ''}`);
const ausgabe = opt('ausgabe');
if (ausgabe) { fs.writeFileSync(ausgabe, JSON.stringify(r.definition, null, 2) + '\n'); console.log(`Neue Definition: ${ausgabe}`); }
process.exit(fehler ? 1 : 0);
