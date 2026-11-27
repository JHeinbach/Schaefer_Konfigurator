/* =====================================================================
   SCHÄFER Konfigurator Live – Lokaler Server („npm start“)
   ---------------------------------------------------------------------
   Inhalt
     1. Start: Einstellungen prüfen, Datenbank öffnen (lokal PGlite), Build bei Bedarf.
        Die lokale Datenbank wird beim Start NICHT mehr ersetzt (kein Reset): Online-Daten holt nur
        ein ausdrückliches „npm run daten:holen“ – die bisherige lokale Datenbank bleibt dabei als
        datierte Sicherung erhalten (tools/daten-holen.mjs). Alter Ablauf auf Wunsch: KOPIE_BEIM_START=1.
     2. Seitenadressen wie auf Vercel (/ = Konfigurator Betriebseinrichtung/Kleiderspind BA26, /konfigurator, /portal, /intern/…, /zugang, /rack);
        /betriebseinrichtung/… kommt lokal direkt aus dem Ordner betriebseinrichtung/ (auf Vercel kopiert der Build es nach public/)
        /welt/… (SCHÄFER Produktwelt) kommt lokal direkt aus welt/seite, welt/daten und welt/medien – Videos mit Range-Anfragen
     3. Zugangsschutz für Seiten (wie die Vercel-Middleware), Schnittstellen über server/app.js;
        Hinweisleiste oben auf jeder Seite: welche Daten lokal zu sehen sind

   Lokal ist der Zugangsschutz nur aktiv, wenn ZUGANG_PASSWORT gesetzt ist
   (z. B. in .env.local) – so lässt er sich vor dem Veröffentlichen testen.
   Lokale Änderungen bleiben auf diesem Rechner und kommen nie online an.
   ===================================================================== */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { config, ROOT, configProblems, mailProblems } from './lib/config.js';
import { openDb } from './lib/db.js';
import { ensureSeed } from './lib/data/catalogService.js';
import { serveStatic, securityHeaders } from './lib/http.js';
import { handleApi, gateOk } from './app.js';
import { isRackPath } from './lib/rack.js';
import { buildKonfigurator, needsBuild } from '../tools/build-konfigurator.mjs';
import { holeDaten, readStand } from '../tools/daten-holen.mjs';
import { seitenCsp } from '../betriebseinrichtung/server/csp.js';

const PUBLIC = path.join(ROOT, 'public');
const SHARED = path.join(ROOT, 'shared');
const BE = path.join(ROOT, 'betriebseinrichtung');
const BE_URL = '/betriebseinrichtung/';
const WELT = path.join(ROOT, 'welt');

/* ---------------------------------------------------------------------
   1. Start
   --------------------------------------------------------------------- */
for (const p of configProblems()) console.warn('Hinweis Einrichtung:', p);
for (const p of mailProblems()) console.warn('Hinweis E-Mail-Versand:', p);
if (!config.mail.host) console.log(`E-Mails werden nicht verschickt, sondern im lokalen Postausgang gesammelt: http://localhost:${config.port}/api/dev/postausgang`);
if (config.databaseUrl) console.warn('ACHTUNG: DATABASE_URL ist gesetzt – der lokale Server arbeitet DIREKT in dieser Datenbank, nicht in der lokalen Kopie.');
else if (process.env.KOPIE_BEIM_START === '1') await holeDaten({ beimStart: true });
await openDb();
await ensureSeed();
if (needsBuild()) buildKonfigurator();
if (!fs.existsSync(path.join(PUBLIC, 'vendor', 'blob-client.js'))) console.warn('Hinweis: „npm run build“ einmal ausführen (Upload-Baustein und Versionsinfo fehlen).');

/* ---------------------------------------------------------------------
   2. Seitenadressen (entspricht vercel.json)
   --------------------------------------------------------------------- */
function pageFor(pathname) {
  if (pathname === '/' || pathname === '/kleiderspind' || pathname === '/betriebseinrichtung' || pathname === BE_URL || pathname === BE_URL + 'index.html') return BE_URL + 'index.html';
  if (pathname === '/konfigurator') return '/konfigurator.html';
  if (pathname === '/portal') return '/portal.html';
  if (pathname === '/raum') return '/raum.html';
  if (pathname === '/zugang') return '/zugang.html';
  if (pathname === '/intern' || (pathname.startsWith('/intern/') && !path.extname(pathname))) return '/intern/index.html';
  return null;
}

/* Hinweisleiste: lokal ist immer sichtbar, ob man die Kopie oder direkt eine Online-Datenbank sieht */
function hinweis() {
  const box = (bg, text) => `<div role="status" style="position:relative;background:${bg};color:#fff;font:600 13px/1.4 system-ui,sans-serif;padding:6px 16px;text-align:center">${text}</div>`;
  if (config.databaseUrl) return box('#b42318', 'ACHTUNG: Lokaler Server arbeitet direkt in einer Online-Datenbank (DATABASE_URL gesetzt) – Änderungen sind sofort echt.');
  const s = readStand();
  if (!s) return box('#475467', 'Lokale Testdatenbank – noch keine Kopie der Online-Daten geholt (npm run daten:holen). Änderungen bleiben auf diesem Rechner.');
  const zeit = new Date(s.zeit).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' });
  return box('#7a5af8', `Lokale Kopie der Online-Daten (Stand ${zeit}) – Änderungen bleiben auf diesem Rechner. Ein neuer Abgleich (npm run daten:holen) legt den bisherigen Stand vorher als Sicherung ab.`);
}
function serveHtmlWithHinweis(req, res, page, opts) {
  const file = page.startsWith(BE_URL) ? path.join(BE, 'seite', page.slice(BE_URL.length)) : page.startsWith('/welt/') ? path.join(WELT, 'seite', page.slice(6)) : path.join(PUBLIC, page);
  if (!fs.existsSync(file)) return false;
  // Eingebettete Vorschau im Mitarbeiterbereich ohne zweite Hinweisleiste (die Seite darum zeigt sie schon)
  const embedded = /[?&]editorVorschau=1/.test(req.url || '');
  const html = fs.readFileSync(file, 'utf8').replace(/<body[^>]*>/i, m => embedded ? m : m + hinweis());
  securityHeaders(res, { ...opts, html: true });
  if (page.startsWith(BE_URL)) res.setHeader('Content-Security-Policy', seitenCsp(html));   // wie vercel.json
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
  res.end(req.method === 'HEAD' ? undefined : html);
  return true;
}

/* Produktwelt: Seite, Daten, Medien; Videos in Teilstücken (Range), damit Springen und Schleifen wie auf dem CDN funktionieren */
function serveWelt(req, res, pathname, opts) {
  if (pathname === '/welt' || pathname === '/welt/') return serveHtmlWithHinweis(req, res, '/welt/index.html', opts);
  const rest = pathname.slice('/welt'.length);
  const [ordner, wurzel] = rest.startsWith('/daten/') ? ['/daten', path.join(WELT, 'daten')] : rest.startsWith('/medien/') ? ['/medien', path.join(WELT, 'medien')] : ['', path.join(WELT, 'seite')];
  const rel = rest.slice(ordner.length);
  if (path.extname(rel) !== '.mp4') return serveStatic(req, res, wurzel, rel, opts);
  const datei = path.resolve(wurzel, '.' + path.posix.normalize('/' + decodeURIComponent(rel)));
  if (!datei.startsWith(wurzel + path.sep) || !fs.existsSync(datei)) return false;
  const groesse = fs.statSync(datei).size;
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
  securityHeaders(res, opts);
  if (!m) {
    res.writeHead(200, { 'Content-Type': 'video/mp4', 'Content-Length': groesse, 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=3600' });
    if (req.method === 'HEAD') res.end(); else fs.createReadStream(datei).pipe(res);
    return true;
  }
  const von = m[1] ? Number(m[1]) : Math.max(0, groesse - Number(m[2]));
  const bis = m[1] && m[2] ? Math.min(Number(m[2]), groesse - 1) : groesse - 1;
  if (!(m[1] || m[2]) || von > bis || von >= groesse) {   // nicht erfüllbar → 416 statt widersprüchlicher Teilantwort
    res.writeHead(416, { 'Content-Range': `bytes */${groesse}` }); res.end(); return true;
  }
  res.writeHead(206, { 'Content-Type': 'video/mp4', 'Content-Length': bis - von + 1, 'Content-Range': `bytes ${von}-${bis}/${groesse}`, 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=3600' });
  if (req.method === 'HEAD') res.end(); else { const strom = fs.createReadStream(datei, { start: von, end: bis }); strom.on('error', () => res.destroy()); res.on('close', () => strom.destroy()); strom.pipe(res); }
  return true;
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
    // Rack-Bereich: eigene Anmeldeprüfung in server/app.js → server/lib/rack.js
    if (isRackPath(pathname)) { await handleApi(req, res); return; }
    if (pageFor(pathname) === '/konfigurator.html' && needsBuild()) buildKonfigurator({ quiet: true });
    if (pageFor(pathname) && serveHtmlWithHinweis(req, res, pageFor(pathname), opts)) return;
    if ((pathname === '/welt' || pathname.startsWith('/welt/')) && serveWelt(req, res, pathname, opts)) return;
    if (pathname.startsWith('/shared/') && serveStatic(req, res, SHARED, pathname.slice(7), opts)) return;
    if (pathname.startsWith(BE_URL + 'gemeinsam/') && serveStatic(req, res, path.join(BE, 'gemeinsam'), pathname.slice(BE_URL.length + 9), opts)) return;
    if (pathname.startsWith(BE_URL) && serveStatic(req, res, path.join(BE, 'seite'), pathname.slice(BE_URL.length - 1), opts)) return;
    if (serveStatic(req, res, PUBLIC, pageFor(pathname) || pathname, opts)) return;
    securityHeaders(res, { ...opts, html: true }); res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end('<!doctype html><meta charset="utf-8"><title>Nicht gefunden</title><body style="font:16px system-ui;padding:48px"><h1>Seite nicht gefunden</h1><p>Diese Adresse gibt es nicht. <a href="/">Zum Konfigurator</a></p>');
  } catch (err) {
    console.error(err); if (!res.headersSent) { res.writeHead(500); } res.end();
  }
});
server.listen(config.port, () => console.log(`SCHÄFER Konfigurator Live: http://localhost:${server.address().port}  (Mitarbeiterbereich /intern, Kundenportal /portal)`));
