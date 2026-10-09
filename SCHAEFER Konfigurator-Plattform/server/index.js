/* =====================================================================
   SCHÄFER Konfigurator-Plattform – Server
   Start:  npm start   (oder: node --disable-warning=ExperimentalWarning server/index.js)
   Einstellungen über Umgebungsvariablen (siehe docs/TECHNIK.md):
     PORT=5180  DATA_DIR=./data  SECURE_COOKIES=1 (hinter HTTPS)  RACK_DIR=../SCHAEFER Rack-Konfigurator
   ===================================================================== */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb, q } from './lib/db.js';
import { createRouter, sendJson, serveStatic, HttpError, securityHeaders } from './lib/http.js';
import { currentUser } from './lib/auth.js';
import { registerPublic } from './api/public.js';
import { registerIntern } from './api/intern.js';
import { seedIfEmpty, syncSeedProducts } from './seed.js';
import { runDueReleases } from './lib/product-workflow.js';
import { BUILDERS } from '../shared/builders-meta.js';
import { buildKonfigurator, needsBuild } from '../tools/build-konfigurator.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT || process.argv[2] || 5180);
const DATA_DIR = path.resolve(ROOT, process.env.DATA_DIR || 'data');
const PUBLIC = path.join(ROOT, 'public');
const SHARED = path.join(ROOT, 'shared');
const RACK_DIR = path.resolve(ROOT, process.env.RACK_DIR || '../SCHAEFER Rack-Konfigurator');
const ctx = { secure: process.env.SECURE_COOKIES === '1', uploadDir: path.join(DATA_DIR, 'uploads'), builders: BUILDERS };

openDb(DATA_DIR);
await seedIfEmpty({ root: ROOT, dataDir: DATA_DIR });
syncSeedProducts({ root: ROOT });
// Konfigurator-Seite aus den Quelltexten (konfigurator/) erzeugen, wenn eine Quelle neuer ist
if (needsBuild()) buildKonfigurator();

runDueReleases();
const releaseTimer = setInterval(() => { try { runDueReleases(); } catch (err) { console.error('Veröffentlichungsplanung:', err); } }, 15000);
releaseTimer.unref();
const router = createRouter();
registerPublic(router, ctx);
registerIntern(router, ctx);
// Nur Entwicklung (SKP_DEV=1, z. B. über tools/dev-server.mjs): Aufnahmen der 3D-Bühne für den Bildabgleich mit Produktfotos ablegen
if (process.env.SKP_DEV === '1') {
  router.post('/api/dev/aufnahme', async (req, res) => {
    const { readJson } = await import('./lib/http.js');
    const b = await readJson(req, 12 * 1024 * 1024);
    const name = String(b.name || 'aufnahme').replace(/[^\w.-]+/g, '_').slice(0, 80);
    const m = /^data:image\/(png|jpeg|webp);base64,(.+)$/.exec(String(b.data || '')); if (!m) throw new HttpError(400, 'Bilddaten fehlen.');
    const dir = path.join(DATA_DIR, 'dev-aufnahmen'); fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${name}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`); fs.writeFileSync(file, Buffer.from(m[2], 'base64'));
    sendJson(res, 200, { ok: true, datei: file });
  });
}
router.get('/api/status', async (req, res) => sendJson(res, 200, { ok: true, zeit: new Date().toISOString(), version: JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version }));

/* Rack-Konfigurator (bestehende App) unter /it-racks/ einbinden – Anfragen landen über die Anfrage-Schnittstelle im Mitarbeiterbereich */
function rackHtml(html) {
  const inject = `<script>window.RK_CONFIG = Object.assign({ requestEndpoint: '/api/rack-anfrage', internal: false }, window.RK_CONFIG || {});</script>`;
  return html.replace('<head>', '<head>\n' + inject);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const pathname = url.pathname;
  try {
    // Schutz vor Cross-Site-Requests: verändernde API-Aufrufe nur mit eigenem Kopfzeilenfeld (Formulare fremder Seiten können es nicht setzen)
    if (pathname.startsWith('/api/') && !['GET', 'HEAD'].includes(req.method)) {
      const okHeader = req.headers['x-skp'] === '1' || pathname === '/api/rack-anfrage';
      const origin = req.headers.origin;
      if (!okHeader || (origin && new URL(origin).host !== req.headers.host)) throw new HttpError(403, 'Anfrage abgelehnt (Herkunft).');
    }
    if (pathname.startsWith('/api/')) {
      const m = router.match(req.method, pathname);
      if (!m) throw new HttpError(404, 'Diese Schnittstelle gibt es nicht.');
      const user = currentUser(req);
      await m.route.handler(req, res, { user, params: m.params, query: url.searchParams });
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'Methode nicht erlaubt.');
    if (pathname.startsWith('/media/')) {
      const id = pathname.slice(7).replace(/[^a-z0-9]/gi, '');
      const a = q.get('SELECT * FROM assets WHERE id = ?', id);
      if (a) {
        const file = path.join(ctx.uploadDir, a.file);
        if (fs.existsSync(file)) {
          const buf = fs.readFileSync(file); securityHeaders(res);
          res.writeHead(200, { 'Content-Type': a.mime, 'Content-Length': buf.length, 'Cache-Control': 'public, max-age=86400', ...(a.mime === 'image/svg+xml' ? { 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'" } : {}) });
          res.end(buf); return;
        }
      }
      throw new HttpError(404, 'Datei nicht gefunden.');
    }
    if (pathname.startsWith('/shared/')) { if (serveStatic(req, res, SHARED, pathname.slice(7))) return; throw new HttpError(404, 'Nicht gefunden.'); }
    if (pathname === '/it-racks') { res.writeHead(301, { Location: '/it-racks/' }); res.end(); return; }
    if (pathname.startsWith('/it-racks/')) {
      if (fs.existsSync(RACK_DIR) && serveStatic(req, res, RACK_DIR, pathname.slice(9) || '/', { transformHtml: rackHtml })) return;
      throw new HttpError(404, 'Der Rack-Konfigurator ist auf diesem Server nicht installiert (RACK_DIR).');
    }
    if (pathname === '/intern' || pathname === '/intern/') { if (serveStatic(req, res, PUBLIC, '/intern/index.html')) return; }
    if (pathname.startsWith('/intern/') && !path.extname(pathname)) { if (serveStatic(req, res, PUBLIC, '/intern/index.html')) return; }
    // Konfigurator: nach Änderungen an konfigurator/ beim nächsten Aufruf neu zusammensetzen (nur Dateizeiten werden geprüft)
    if ((pathname === '/' || pathname === '/konfigurator' || pathname === '/konfigurator.html') && needsBuild()) buildKonfigurator({ quiet: true });
    if (serveStatic(req, res, PUBLIC, pathname === '/' ? '/konfigurator.html' : pathname)) return;
    if (!path.extname(pathname) && serveStatic(req, res, PUBLIC, pathname + '.html')) return;
    throw new HttpError(404, 'Seite nicht gefunden.');
  } catch (err) {
    const status = err instanceof HttpError ? err.status : 500;
    if (status === 500) console.error(new Date().toISOString(), req.method, pathname, err);
    if (pathname.startsWith('/api/')) sendJson(res, status, { fehler: status === 500 ? 'Es ist ein interner Fehler aufgetreten. Bitte versuchen Sie es erneut.' : err.message, details: err.details });
    else { securityHeaders(res, { html: true }); res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(`<!doctype html><meta charset="utf-8"><title>${status}</title><body style="font:16px system-ui;padding:48px;color:#1D1D1B"><h1>${status === 404 ? 'Seite nicht gefunden' : 'Fehler'}</h1><p>${String(err.message).replace(/</g, '&lt;')}</p><p><a href="/">Zur Startseite</a></p>`); }
  }
});
server.listen(PORT, () => console.log(`SCHÄFER Konfigurator-Plattform läuft: http://localhost:${server.address().port}  (Mitarbeiterbereich: /intern)`));
