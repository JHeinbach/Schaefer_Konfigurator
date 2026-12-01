/* =====================================================================
   SCHÄFER Konfigurator Live – Build („npm run build“, auch auf Vercel)
   ---------------------------------------------------------------------
   Inhalt
     1. Konfigurator-Seite aus konfigurator/*.js zusammensetzen → public/konfigurator.html
     2. Gemeinsame Module (shared/) für den Browser bereitstellen → public/shared/
        Konfigurator Betriebseinrichtung (betriebseinrichtung/seite + gemeinsam) → public/betriebseinrichtung/,
        die Seite selbst als public/kleiderspind.html (Adressen /, /kleiderspind, /betriebseinrichtung – bewährtes Muster auf Vercel)
        SCHÄFER Produktwelt (welt/seite, welt/daten, welt/medien) → public/welt/ (Adresse /welt)
     3. Upload-Baustein von Vercel Blob für den Browser bündeln → public/vendor/blob-client.js
     4. Versionsinfo schreiben → public/version.json (Commit, Zeit, Auslöser)
     5. Formatprüfung (tools/check-format.mjs) – Build bricht bei Fehlern ab

   Alles, was hier erzeugt wird, steht in .gitignore und wird bei jedem Build neu erstellt.
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildKonfigurator } from './build-konfigurator.mjs';
import { checkFormat } from './check-format.mjs';
import { checkRuntime } from './check-runtime.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/* 5. zuerst prüfen – ein fehlerhafter Stand wird gar nicht erst gebaut */
const problems = checkFormat();
if (problems.length) { console.error('Formatprüfung fehlgeschlagen:\n' + problems.join('\n')); process.exit(1); }

await checkRuntime();

/* 1. Konfigurator */
buildKonfigurator();

/* 2. shared/ → public/shared/ */
const out = path.join(ROOT, 'public', 'shared');
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(path.join(ROOT, 'shared')).filter(f => f.endsWith('.js'))) fs.copyFileSync(path.join(ROOT, 'shared', f), path.join(out, f));
// Eigener Ordner des produktreifen Konfigurators: Seite und Datenform statisch vom CDN (README im Ordner)
const be = path.join(ROOT, 'public', 'betriebseinrichtung');
fs.rmSync(be, { recursive: true, force: true });
fs.cpSync(path.join(ROOT, 'betriebseinrichtung', 'seite'), be, { recursive: true, filter: q => path.basename(q) !== 'index.html' });
fs.copyFileSync(path.join(ROOT, 'betriebseinrichtung', 'seite', 'index.html'), path.join(ROOT, 'public', 'kleiderspind.html'));
fs.cpSync(path.join(ROOT, 'betriebseinrichtung', 'gemeinsam'), path.join(be, 'gemeinsam'), { recursive: true });
// Produktwelt: eigenständige Seite, nur statisch (README in welt/)
const welt = path.join(ROOT, 'public', 'welt');
fs.rmSync(welt, { recursive: true, force: true });
fs.cpSync(path.join(ROOT, 'welt', 'seite'), welt, { recursive: true });
fs.mkdirSync(path.join(welt, 'daten'), { recursive: true });
for (const f of ['welt.json', 'anker.json']) if (fs.existsSync(path.join(ROOT, 'welt', 'daten', f))) fs.copyFileSync(path.join(ROOT, 'welt', 'daten', f), path.join(welt, 'daten', f));
if (fs.existsSync(path.join(ROOT, 'welt', 'medien'))) fs.cpSync(path.join(ROOT, 'welt', 'medien'), path.join(welt, 'medien'), { recursive: true });

/* 3. Blob-Upload für den Browser (nur der Client-Teil, ohne Geheimnisse) */
const { build } = await import('esbuild');
await build({
  stdin: { contents: "export { upload } from '@vercel/blob/client';", resolveDir: ROOT, loader: 'js' },
  bundle: true, format: 'esm', platform: 'browser', target: 'es2022', minify: true, legalComments: 'eof',
  outfile: path.join(ROOT, 'public', 'vendor', 'blob-client.js'), logLevel: 'warning',
});

/* 4. Versionsinfo – zeigt im Mitarbeiterbereich, welcher Stand läuft */
const git = cmd => { try { return execSync(cmd, { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; } };
const info = {
  commit: (process.env.GITHUB_SHA || process.env.VERCEL_GIT_COMMIT_SHA || git('git rev-parse HEAD')).slice(0, 12),
  branch: process.env.GITHUB_REF_NAME || process.env.VERCEL_GIT_COMMIT_REF || git('git rev-parse --abbrev-ref HEAD'),
  ausgeloestVon: process.env.GITHUB_ACTOR || process.env.USER || '',
  gebaut: new Date().toISOString(),
  lokalGeaendert: !process.env.VERCEL && !!git('git status --porcelain'),
  umgebung: process.env.VERCEL_ENV || 'lokal',
};
fs.writeFileSync(path.join(ROOT, 'public', 'version.json'), JSON.stringify(info, null, 2));
console.log(`Build fertig: ${info.commit || 'ohne Git'} (${info.branch}) – ${info.gebaut}`);
