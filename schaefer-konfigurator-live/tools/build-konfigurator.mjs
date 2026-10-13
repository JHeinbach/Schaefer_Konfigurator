/* =====================================================================
   SCHÄFER Konfigurator Live – Konfigurator-Seite zusammensetzen
   ---------------------------------------------------------------------
   Inhalt
     1. needsBuild(): ist eine Quelle neuer als public/konfigurator.html?
     2. buildKonfigurator(): 00-head.html + Bausteine 05–79 → eine Seite mit EINEM Modul
        (Schutz: ein wörtliches </script> in einem Baustein bricht den Build mit Erklärung ab)
     3. Aufruf als Programm: node tools/build-konfigurator.mjs
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'konfigurator');
const OUT = path.join(ROOT, 'public', 'konfigurator.html');

const sources = () => fs.readdirSync(SRC).filter(f => /^\d\d-.*\.js$/.test(f)).sort();

export function needsBuild() {
  if (!fs.existsSync(OUT)) return true;
  const t = fs.statSync(OUT).mtimeMs;
  return ['00-head.html', ...sources()].some(f => fs.statSync(path.join(SRC, f)).mtimeMs > t);
}

export function buildKonfigurator({ quiet = false } = {}) {
  const files = sources();
  // Schutz: ein wörtliches </script> in den Quelltexten würde das eingebettete App-Skript vorzeitig beenden
  for (const f of files) {
    const lines = fs.readFileSync(path.join(SRC, f), 'utf8').split('\n');
    const i = lines.findIndex(l => l.includes('</script'));
    if (i >= 0) throw new Error(`</script> in konfigurator/${f}:${i + 1} – bitte als <\\/script> schreiben`);
  }
  const head = fs.readFileSync(path.join(SRC, '00-head.html'), 'utf8').replace(/\s*$/, '\n');
  // onerror: scheitert das Laden einer Bibliothek, zeigt die Startprüfung sofort ihren Hinweis
  const body = files.map(f => `/* ---- ${f} ---- */\n` + fs.readFileSync(path.join(SRC, f), 'utf8').replace(/\s*$/, '\n')).join('\n');
  const html = `${head}<script type="module" onerror="window.__rkFailLoad && window.__rkFailLoad()">\n${body}</script>\n</body>\n</html>\n`;
  fs.writeFileSync(OUT, html);
  if (!quiet) console.log(`public/konfigurator.html gebaut (${files.length} Bausteine, ${Math.round(html.length / 1024)} KB)`);
  return OUT;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) buildKonfigurator();
