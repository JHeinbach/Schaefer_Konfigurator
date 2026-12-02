/* =====================================================================
   SCHÄFER Konfigurator Live – Formatprüfung („npm run check“, vor jedem Build)
   ---------------------------------------------------------------------
   Inhalt
     1. Dateien sammeln (eigener Code, ohne vendor/ und node_modules/)
     2. Prüfungen je Datei
        • UTF-8 ohne Zeichensalat (doppelt kodierte Umlaute/Striche, Ersatzzeichen U+FFFD)
        • keine Tabulatoren zur Einrückung, keine Leerzeichen am Zeilenende, keine CR (Windows-Zeilenenden)
        • Datei endet mit genau einem Zeilenumbruch
        • JSON-Dateien sind gültig, JavaScript-Dateien sind syntaktisch korrekt (node --check)
        • Konfigurator-Bausteine enthalten kein wörtliches </script>
        • jede Quelldatei beginnt mit einem Kopfkommentar samt Inhaltsverzeichnis („Inhalt“),
          auch die Bausteine des Rack-Konfigurators (rack/src/)
     3. Ausgabe: Liste der Befunde mit Datei:Zeile – leer = alles in Ordnung
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKIP = new Set(['node_modules', 'vendor', '.vercel', 'shared-build']);
// Laufzeitdaten (lokale Datenbank, Uploads) liegen nur im Ordner data/ des Projektstamms; data/seed wird geprüft
const SKIP_ROOT = new Set(['data/pglite', 'data/uploads']);
const GENERATED = new Set(['public/konfigurator.html', 'public/version.json']);
const EXT = new Set(['.js', '.mjs', '.ts', '.html', '.css', '.json', '.md', '.yml', '.sql']);
// Dateien, die einen Kopfkommentar mit Inhaltsverzeichnis haben müssen
const NEEDS_TOC = f => /^(server|shared|tools|api|tests|public\/assets\/js|konfigurator|rack\/src|betriebseinrichtung)\/.*\.(m?js)$/.test(f) || f === 'middleware.js';

/* 1. Dateien sammeln */
function files(dir = ROOT, rel = '') {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name) || SKIP_ROOT.has(rel ? `${rel}/${e.name}` : e.name) || e.name.startsWith('.') && e.name !== '.github') continue;
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) { if (r !== 'public/shared' && r !== 'public/betriebseinrichtung') out.push(...files(path.join(dir, e.name), r)); }
    else if (EXT.has(path.extname(e.name)) && !GENERATED.has(r) && e.name !== 'package-lock.json') out.push(r);
  }
  return out;
}

/* 2. Prüfungen */
const MOJIBAKE = /\u00C3[\u0080-\u00FF]|\u00E2\u20AC|\u00C2[\u00A0-\u00BF]|\uFFFD/;
export function checkFormat() {
  const problems = [];
  for (const f of files()) {
    const abs = path.join(ROOT, f), text = fs.readFileSync(abs, 'utf8');
    const lines = text.split('\n');
    lines.forEach((l, i) => {
      if (l.includes('\r')) problems.push(`${f}:${i + 1}: Windows-Zeilenende (CR)`);
      if (/[ \t]+$/.test(l) && !f.endsWith('.md')) problems.push(`${f}:${i + 1}: Leerzeichen am Zeilenende`);
      if (/^\t/.test(l)) problems.push(`${f}:${i + 1}: Tabulator zur Einrückung (bitte Leerzeichen)`);
      if (MOJIBAKE.test(l)) problems.push(`${f}:${i + 1}: Zeichensalat (falsche Kodierung) – „${l.trim().slice(0, 60)}“`);
    });
    if (!text.endsWith('\n') || text.endsWith('\n\n')) problems.push(`${f}: Datei muss mit genau einem Zeilenumbruch enden`);
    if (f.endsWith('.json')) { try { JSON.parse(text); } catch (e) { problems.push(`${f}: ungültiges JSON (${e.message})`); } }
    if (/\.m?js$/.test(f)) {
      try { execFileSync(process.execPath, ['--check', abs], { stdio: 'pipe' }); }
      catch (e) { if (!/konfigurator\//.test(f)) problems.push(`${f}: Syntaxfehler – ${String(e.stderr).split('\n').find(x => /Error/.test(x)) || 'siehe node --check'}`); }
    }
    if (f.startsWith('konfigurator/') && f.endsWith('.js') && text.includes('</script')) problems.push(`${f}: wörtliches </script> beendet das eingebettete Skript – bitte <\\/script> schreiben`);
    if (NEEDS_TOC(f) && !/^\/\*[\s\S]{0,1600}?Inhalt/.test(text.replace(/^\/\/ @ts-check\n/, '').replace(/^(import[^\n]*\n)+/, ''))) problems.push(`${f}: Kopfkommentar mit „Inhalt“ (Inhaltsverzeichnis) fehlt`);
  }
  // Konfigurator-Bausteine ergeben zusammen EIN Modul – zusammengesetzt prüfen
  const parts = fs.readdirSync(path.join(ROOT, 'konfigurator')).filter(x => /^\d\d-.*\.js$/.test(x)).sort();
  const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'skl-')), 'konfigurator.mjs');
  fs.writeFileSync(tmp, parts.map(x => fs.readFileSync(path.join(ROOT, 'konfigurator', x), 'utf8')).join('\n'));
  try { execFileSync(process.execPath, ['--check', tmp], { stdio: 'pipe' }); }
  catch (e) { problems.push(`konfigurator/*.js (zusammengesetzt): Syntaxfehler – ${String(e.stderr).split('\n').slice(0, 4).join(' ')}`); }
  finally { fs.rmSync(path.dirname(tmp), { recursive: true, force: true }); }
  return problems;
}

/* 3. Aufruf als Programm */
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const p = checkFormat();
  if (p.length) { console.error(`${p.length} Befund(e):\n` + p.join('\n')); process.exit(1); }
  console.log('Formatprüfung: keine Befunde.');
}
