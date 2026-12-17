/* =====================================================================
   SCHÄFER Konfigurator – Server
   ---------------------------------------------------------------------
   Inhalt
     1. Seiten: / und /produkte (Auswahl), /admin, /<adresse> (Konfigurator), sonst 404
     2. Dateien: /app/… (Oberfläche), /gemeinsam/… (Engine), /pakete/<produkt>/<stand>/… (Produktpakete);
        beantworten(): Vorschauschutz, dann Schnittstellen (api.js), Dateien oder Seiten
     3. vorbereiten(): Datenbank und mitgelieferte Produkte (auch Vercel, api/index.js)
        starten(): eigener HTTP-Server; direkt aufgerufen (npm start) zusätzlich Link für das erste Admin-Konto
   Kein Build: Was im Ordner liegt, wird ausgeliefert.
   ===================================================================== */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { einstellungen as E, ROOT } from './einstellungen.js';
import { dbOeffnen, dbSchliessen } from './db.js';
import { securityHeaders, serveStatic, sendJson, MIME } from './http.js';
import { zugangOffen } from './zugang.js';
import { apiBeantworten } from './api.js';
import { erstbefuellen, produktFuer, paketDatei } from './produkte.js';
import { ersterZugang, entwurfErlaubt } from './konten.js';
import { inhalt, pfadVon } from './ablage.js';
import { ARTEN } from '../gemeinsam/paket.js';

const APP = path.join(ROOT, 'app'), GEMEINSAM = path.join(ROOT, 'gemeinsam');

/* ---------- 1. Seiten ---------- */
function seite(req, res, name, status = 200) {
  const html = fs.readFileSync(path.join(APP, name), 'utf8'), map = /<script type="importmap">([\s\S]*?)<\/script>/.exec(html);
  securityHeaders(res, { html: true, hash: map ? `'sha256-${crypto.createHash('sha256').update(map[1]).digest('base64')}'` : '', dateien: E.blob ? 'https://*.public.blob.vercel-storage.com' : '', secure: E.sicher, noindex: !!E.zugang || name === 'admin.html' || status !== 200, admin: name === 'admin.html' });
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' }); res.end(req.method === 'HEAD' ? undefined : html);
}
/* ---------- 2. Dateien ---------- */
async function paket(req, res, teile) {
  const pfad = teile.slice(2).join('/'), e = await paketDatei(teile[0], teile[1], pfad); if (!e) return false;
  // Entwürfe (noch nicht veröffentlichte Versionen) nur für Angemeldete – wie /api/produkt/…?entwurf=1; sonst wie nicht vorhanden
  if (!e.oeffentlich && !(await entwurfErlaubt(req))) return false;
  securityHeaders(res, { secure: E.sicher, noindex: !e.oeffentlich });
  // Adresse enthält die Prüfsumme des Inhalts: dürfen Browser und CDN für immer behalten. Entwürfe nie in einem gemeinsamen Zwischenspeicher
  const kopf = !e.oeffentlich ? { 'Cache-Control': 'private, no-store' } : { 'Cache-Control': 'public, max-age=31536000, immutable', ...(E.vercel && !E.zugang ? { 'Vercel-CDN-Cache-Control': 'max-age=31536000' } : {}) };
  // Vercel Blob: Modelle und Bilder direkt von dort; Code und Daten immer von der eigenen Adresse (Content-Security-Policy)
  if (e.url && ARTEN[e.endung] !== 'text') { res.writeHead(302, { ...kopf, Location: e.url }); res.end(); return true; }
  res.writeHead(200, { ...kopf, 'Content-Type': MIME[e.endung] || 'application/octet-stream', 'Content-Length': Number(e.groesse) });
  if (req.method === 'HEAD') res.end(); else if (e.url) res.end(await inhalt(e)); else fs.createReadStream(pfadVon(e)).on('error', () => res.destroy()).pipe(res);
  return true;
}
export async function beantworten(req, res) {
  let url, pfad; try { url = new URL(req.url, 'http://x'); pfad = decodeURIComponent(url.pathname); } catch { res.writeHead(400); res.end(); return; }
  // Vorschauschutz: ohne Passwort nur die Zugangsseite (unter der aufgerufenen Adresse) und die Oberfläche selbst, keine Produkte und Daten
  if (!['/api/status', '/api/zugang', '/favicon.ico'].includes(pfad) && !pfad.startsWith('/app/') && !(await zugangOffen(req))) {
    if (['GET', 'HEAD'].includes(req.method) && !/^\/(api|pakete|gemeinsam)\//.test(pfad)) { seite(req, res, 'zugang.html', 401); return; }
    securityHeaders(res, { secure: E.sicher, noindex: true }); sendJson(res, 401, { fehler: 'Der Zugang ist abgelaufen.', hinweis: 'Bitte die Seite neu laden.', code: 'zugang' }); return;
  }
  if (pfad.startsWith('/api/')) { await apiBeantworten(req, res, url); return; }
  if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405); res.end(); return; }
  const opt = { secure: E.sicher };
  if (pfad.startsWith('/pakete/') && await paket(req, res, pfad.slice(8).split('/'))) return;
  if (pfad.startsWith('/app/') && !pfad.endsWith('.html') && serveStatic(req, res, APP, pfad.slice(4), opt)) return;
  if (pfad.startsWith('/gemeinsam/') && serveStatic(req, res, GEMEINSAM, pfad.slice(10), opt)) return;
  if (pfad === '/favicon.ico') { serveStatic(req, res, APP, '/bilder/schaefer-zeichen-32.png', opt); return; }
  if (pfad === '/' || pfad === '/produkte') { seite(req, res, 'start.html'); return; }
  if (pfad === '/admin' || pfad === '/admin/') { seite(req, res, 'admin.html'); return; }
  const adresse = /^\/([A-Za-z0-9][A-Za-z0-9-]{1,40})\/?$/.exec(pfad)?.[1].toLowerCase();
  if (adresse) {
    // Entwürfe haben noch keine öffentliche Adresse: die Seite lädt, die Daten gibt es nur mit Anmeldung
    const da = url.searchParams.get('entwurf') === '1' || await produktFuer(adresse).then(p => p.adresse === adresse, e => { if (e.status === 404) return false; throw e; });
    if (da) { seite(req, res, 'konfigurator.html'); return; }
  }
  seite(req, res, 'nicht-gefunden.html', 404);
}

/* ---------- 3. Start ---------- */
/** Datenbank und mitgelieferte Produkte – auf Vercel einmal je Instanz (api/index.js) */
export async function vorbereiten(produkte = true) {
  // Auf Vercel ginge ohne diese Werte alles Hochgeladene verloren und die Seite stünde ungeschützt im Netz: dann gar nicht erst öffnen
  const fehlt = E.vercel ? ['DATABASE_URL', 'BLOB_READ_WRITE_TOKEN', 'GEHEIMNIS'].filter(n => !process.env[n]) : [];
  if (fehlt.length) throw new Error(`Einstellungen fehlen: ${fehlt.join(', ')} (README, Betrieb auf Vercel)`);
  await dbOeffnen(); if (produkte) await erstbefuellen();
}
export async function starten({ port = E.port, produkte = true } = {}) {
  await vorbereiten(produkte);
  const server = http.createServer((req, res) => beantworten(req, res).catch(e => { console.error(e); if (!res.headersSent) res.writeHead(500); res.end(); }));
  server.requestTimeout = 10 * 60 * 1000;   // große 3D-Modelle über langsame Leitungen
  server.headersTimeout = 30 * 1000;        // wer die Kopfzeilen nicht zügig schickt, hält keine Verbindung offen
  await new Promise(ok => server.listen(port, () => ok(0)));
  return { server, port: /** @type {any} */ (server.address()).port, async ende() { server.closeAllConnections(); await new Promise(ok => server.close(ok)); await dbSchliessen(); } };
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const s = await starten(), link = await ersterZugang();
  if (!E.sicher && process.env.NODE_ENV === 'production') console.warn('\nWARNUNG: ADRESSE beginnt nicht mit https://. Ohne https sind Anmeldung und Cookies nicht geschützt (docs/SICHERHEIT.md).');
  console.log(`\nSCHÄFER Konfigurator läuft: http://localhost:${s.port}   Admin-Bereich: http://localhost:${s.port}/admin`);
  if (link) console.log(`\nNoch kein Admin-Konto. Erstes Konto hier einrichten (Link gilt bis zum nächsten Start):\n  ${link}\n`);
  for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => s.ende().then(() => process.exit(0)));
}
