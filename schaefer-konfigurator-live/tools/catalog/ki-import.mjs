/* =====================================================================
   SCHÄFER Konfigurator Live – KI-Import auf der Kommandozeile (für Menschen und KI-Agenten)
   ---------------------------------------------------------------------
   Inhalt
     1. npm run ki -- prompt [--name "Produkt"] [--hinweise "…"] [--datei prompt.md]
        → fertiger Prompt (wie im Mitarbeiterbereich), auf die Konsole oder in eine Datei
     2. npm run ki -- pruefen produkt.json|antwort.json|antwort.md [--korrektur] [--ausgabe produkt.json]
        → Prüfbericht; --korrektur gibt den Korrektur-Prompt für die KI aus;
          --ausgabe schreibt die normalisierte Produktdefinition (z. B. für data/seed/products/)
        Exit-Code 0 = keine Fehler, 1 = Fehler gefunden, 2 = Datei/JSON unlesbar
   Gleiche Prüfung wie Browser und Server (shared/ai-import.js). Keine Datenbank nötig.
   Übernehmen in die Datenbank: Mitarbeiterbereich → Produkte → „Mit KI importieren“
   (oder POST /api/intern/ki-import/uebernehmen, siehe docs/KI-IMPORT.md).
   ===================================================================== */
import { isProductPackage, packageCaseIssues, appendImportIssues } from '../../shared/product-package.js';
import { inspectPackageFiles } from '../../server/lib/product-package-files.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPrompt, extractJson, normalizeImport, analyzeImport, correctionPrompt, ImportError } from '../../shared/ai-import.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const [cmd, ...rest] = process.argv.slice(2);
const opt = name => { const i = rest.indexOf(`--${name}`); return i >= 0 ? (rest[i + 1] && !rest[i + 1].startsWith('--') ? rest[i + 1] : true) : undefined; };
const positional = rest.filter((a, i) => !a.startsWith('--') && !(i > 0 && rest[i - 1].startsWith('--') && !['--korrektur'].includes(rest[i - 1])));

if (cmd === 'prompt') {
  const beispiel = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'ki-import', 'beispiel-produkt.json'), 'utf8'));
  const text = buildPrompt({ produktname: typeof opt('name') === 'string' ? opt('name') : '', hinweise: typeof opt('hinweise') === 'string' ? opt('hinweise') : '', beispiel });
  if (typeof opt('datei') === 'string') { fs.writeFileSync(opt('datei'), text); console.error(`Prompt geschrieben: ${opt('datei')} (${text.length} Zeichen)`); }
  else process.stdout.write(text);
} else if (cmd === 'pruefen') {
  const file = positional[0];
  if (!file) { console.error('Bitte Datei angeben: npm run ki -- pruefen antwort.json'); process.exit(2); }
  let n, parsed; const repairs = [];
  try { parsed = extractJson(fs.readFileSync(file, 'utf8'), repairs); n = normalizeImport(parsed); n.notes.unshift(...repairs); }
  catch (e) { console.error(e instanceof ImportError ? `${e.message}\n${e.hint}` : e.message); process.exit(2); }
  const r = analyzeImport(n.definition);
  if (isProductPackage(parsed)) appendImportIssues(r, [...await inspectPackageFiles(parsed, file), ...packageCaseIssues(parsed, n.definition)]);
  if (opt('korrektur')) { process.stdout.write(correctionPrompt(r) + '\n'); process.exit(r.ok ? 0 : 1); }
  const s = r.stats;
  console.log(`${n.definition.name || '(ohne Namen)'} [${n.definition.id}] – ${r.ok ? 'KEINE FEHLER' : `${r.counts.fehler} FEHLER`}, ${r.counts.warnungen} Warnungen, ${r.counts.hinweise} Hinweise`);
  console.log(`Merkmale ${s.merkmale}, Werte ${s.werte}, Regeln ${s.regeln}, Positionen ${s.positionen}, Tabellenzeilen ${s.tabellenzeilen}, Kombinationen ${s.kombinationen}, Stichprobe ohne Artikel ${s.ohneArtikel}/200`);
  for (const q of n.openQuestions) console.log(`  ? ${q}`);
  for (const x of n.notes) console.log(`  ~ ${x}`);
  for (const i of r.issues) console.log(`  ${i.level === 'fehler' ? '✗' : i.level === 'warnung' ? '!' : '·'} [${i.area}] ${i.message}${i.path ? ` (${i.path})` : ''}${i.hint ? `\n      → ${i.hint}` : ''}`);
  if (typeof opt('ausgabe') === 'string') { fs.writeFileSync(opt('ausgabe'), JSON.stringify(n.definition, null, 2) + '\n'); console.log(`Normalisierte Definition: ${opt('ausgabe')}`); }
  process.exit(r.ok ? 0 : 1);
} else {
  console.error('Aufruf: npm run ki -- prompt [--name …] [--hinweise …] [--datei prompt.md]\n        npm run ki -- pruefen antwort.json [--korrektur] [--ausgabe produkt.json]');
  process.exit(2);
}
