/* =====================================================================
   SCHÄFER Konfigurator Live – Lokaler Server („npm start“)
   ---------------------------------------------------------------------
   Inhalt
     1. Start: Einstellungen prüfen, Datenbank öffnen (lokal PGlite), Build bei Bedarf
     2. Seitenadressen wie auf Vercel (/, /konfigurator, /portal, /intern/…, /zugang)
     3. Zugangsschutz für Seiten (wie die Vercel-Middleware), Schnittstellen über server/app.js

   Lokal ist der Zugangsschutz nur aktiv, wenn ZUGANG_PASSWORT gesetzt ist
   (z. B. in .env.local) – so lässt er sich vor dem Veröffentlichen testen.
   ===================================================================== */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { config, ROOT, configProblems } from './lib/config.js';
import { openDb } from './lib/db.js';
import { ensureSeed } from './lib/data/catalogService.js';
import { serveStatic, securityHeaders } from './lib/http.js';
import { handleApi, gateOk } from './app.js';
import { buildKonfigurator, needsBuild } from '../tools/build-konfigurator.mjs';

const PUBLIC = path.join(ROOT, 'public');
const SHARED = path.join(ROOT, 'shared');

/* ---------------------------------------------------------------------
   1. Start
   --------------------------------------------------------------------- */
for (const p of configProblems()) console.warn('Hinweis Einrichtung:', p);
await openDb();
await ensureSeed();
if (needsBuild()) buildKonfigurator();
if (!fs.existsSync(path.join(PUBLIC, 'vendor', 'blob-client.js'))) console.warn('Hinweis: „npm run build“ einmal ausführen (Upload-Baustein und Versionsinfo fehlen).');

/* ---------------------------------------------------------------------
   2. Seitenadressen (entspricht vercel.json)
   --------------------------------------------------------------------- */
function pageFor(pathname) {
  if (pathname === '/' || pathname === '/konfigurator') return '/konfigurator.html';
  if (pathname === '/portal') return '/portal.html';
  if (pathname === '/zugang') return '/zugang.html';
  if (pathname === '/intern' || (pathname.startsWith('/intern/') && !path.extname(pathname))) return '/intern/index.html';
  return null;
}

/* ---------------------------------------------------------------------
   3. Server
   --------------------------------------------------------------------- */
const server = http.createServer(async (req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  if (pathname.startsWith('/api/') || pathname.startsWith('/media/')) { await handleApi(req, res); return; }
  const opts = { secure: config.secure, noindex: config.gate.active };
  try {
    if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405); res.end(); return; }
    // Zugangsschutz: ohne gültiges Cookie nur die Zugangsseite
    if (pathname !== '/zugang' && !(await gateOk(req))) {
      if (pathname.endsWith('.html') || !path.extname(pathname)) { serveStatic(req, res, PUBLIC, '/zugang.html', opts); return; }
      securityHeaders(res, opts); res.writeHead(401, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Zugang erforderlich.'); return;
    }
    if (pageFor(pathname) === '/konfigurator.html' && needsBuild()) buildKonfigurator({ quiet: true });
    if (pathname.startsWith('/shared/') && serveStatic(req, res, SHARED, pathname.slice(7), opts)) return;
    if (serveStatic(req, res, PUBLIC, pageFor(pathname) || pathname, opts)) return;
    securityHeaders(res, { ...opts, html: true }); res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end('<!doctype html><meta charset="utf-8"><title>Nicht gefunden</title><body style="font:16px system-ui;padding:48px"><h1>Seite nicht gefunden</h1><p>Diese Adresse gibt es nicht. <a href="/">Zum Konfigurator</a></p>');
  } catch (err) {
    console.error(err); if (!res.headersSent) { res.writeHead(500); } res.end();
  }
});
server.listen(config.port, () => console.log(`SCHÄFER Konfigurator Live: http://localhost:${server.address().port}  (Mitarbeiterbereich /intern, Kundenportal /portal)`));
