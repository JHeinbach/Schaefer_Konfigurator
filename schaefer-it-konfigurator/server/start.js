/* =====================================================================
   SCHÄFER Konfigurator – Server
   ---------------------------------------------------------------------
   Inhalt
     1. Seiten: / und /produkte (Auswahl), /planer (IT-Planer), /admin, /<adresse> (Konfigurator), sonst 404
     2. Dateien: /app/… (Oberfläche), /gemeinsam/… (Engine), /pakete/<produkt>/<stand>/… (Produktpakete);
        beantworten(): Vorschauschutz, dann Schnittstellen (api.js), Dateien oder Seiten
     3. vorbereiten(): Datenbank und mitgelieferte Produkte (auch Vercel, api/index.js)
        starten(): eigener HTTP-Server; direkt aufgerufen (npm start) zusätzlich Link für das erste Admin-Konto
   Kein Build: Was im Ordner liegt, wird ausgeliefert.
   ===================================================================== */
/* Aufgerufen von: npm start / npm run dev (direkt), api/index.js (Vercel, nur beantworten + vorbereiten),
   tests/hilfen.mjs (starten mit Port 0). */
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
import { planerDatei } from '../planer/server/routen.js';

// Ordner, aus denen /app/… und /gemeinsam/… ausgeliefert werden (nur lesend, keine Liste der Dateien)
const APP = path.join(ROOT, 'app'), GEMEINSAM = path.join(ROOT, 'gemeinsam'), PLANER = path.join(ROOT, 'planer');

/* ---------- 1. Seiten ---------- */
/**
 * Liefert eine HTML-Seite aus app/ mit Sicherheitsköpfen.
 * Die Importmap im <script type="importmap"> wird gehasht und in der Content-Security-Policy erlaubt;
 * ändert sich die Importmap, passt sich der Hash beim nächsten Aufruf von selbst an.
 * @param {string} name Dateiname in app/ (z. B. 'start.html')
 * @param {string} [ordner] anderer Ordner als app/ (planer/)
 * @param {number} [status] HTTP-Status (401 Zugangsseite, 404 nicht gefunden); alles außer 200 wird nicht indexiert
 */
function seite(req, res, name, status = 200, ordner = APP) {
  const html = fs.readFileSync(path.join(ordner, name), 'utf8'), map = /<script type="importmap">([\s\S]*?)<\/script>/.exec(html);
  securityHeaders(res, { html: true, hash: map ? `'sha256-${crypto.createHash('sha256').update(map[1]).digest('base64')}'` : '', dateien: E.blob ? 'https://*.public.blob.vercel-storage.com' : '', secure: E.sicher, noindex: !!E.zugang || name === 'admin.html' || status !== 200, admin: name === 'admin.html' });
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' }); res.end(req.method === 'HEAD' ? undefined : html);
}
/* ---------- 2. Dateien ---------- */
/**
 * Liefert eine Datei aus einem Produktpaket: /pakete/<produkt>/<stand>/<pfad>.
 * @param {string[]} teile [produkt, stand, ...pfad]
 * @returns {Promise<boolean>} false = nicht vorhanden oder Entwurf ohne Anmeldung (Aufrufer antwortet dann 404)
 * Nebenwirkung: liest aus Datenbank und Ablage (Ordner oder Vercel Blob).
 */
async function paket(req, res, teile) {
  const pfad = teile.slice(2).join('/'), e = await paketDatei(teile[0], teile[1], pfad); if (!e) return false;
  // Entwürfe (noch nicht veröffentlichte Versionen) nur für Angemeldete – wie /api/produkt/…?entwurf=1; sonst wie nicht vorhanden
  if (!e.oeffentlich && !(await entwurfErlaubt(req))) return false;
  securityHeaders(res, { secure: E.sicher, noindex: !e.oeffentlich });
  // Adresse enthält die Prüfsumme des Inhalts: dürfen Browser und CDN für immer behalten. Entwürfe nie in einem gemeinsamen Zwischenspeicher
  // max-age=31536000 = 1 Jahr in Sekunden (Höchstwert nach HTTP-Standard). Kürzer nur nötig, wenn sich Dateien unter gleicher Adresse ändern könnten.
  const kopf = !e.oeffentlich ? { 'Cache-Control': 'private, no-store' } : { 'Cache-Control': 'public, max-age=31536000, immutable', ...(E.vercel && !E.zugang ? { 'Vercel-CDN-Cache-Control': 'max-age=31536000' } : {}) };
  // Vercel Blob: Modelle und Bilder direkt von dort; Code und Daten immer von der eigenen Adresse (Content-Security-Policy)
  if (e.url && ARTEN[e.endung] !== 'text') { res.writeHead(302, { ...kopf, Location: e.url }); res.end(); return true; }
  res.writeHead(200, { ...kopf, 'Content-Type': MIME[e.endung] || 'application/octet-stream', 'Content-Length': Number(e.groesse) });
  if (req.method === 'HEAD') res.end(); else if (e.url) res.end(await inhalt(e)); else fs.createReadStream(pfadVon(e)).on('error', () => res.destroy()).pipe(res);
  return true;
}
/**
 * Beantwortet jede Anfrage (eigener Server und Vercel). Reihenfolge: Vorschauschutz, /api/, Pakete, Oberfläche, Seiten.
 * Fehler wirft sie weiter; starten() und api/index.js machen daraus 500.
 */
export async function beantworten(req, res) {
  let url, pfad; try { url = new URL(req.url, 'http://x'); pfad = decodeURIComponent(url.pathname); } catch { res.writeHead(400); res.end(); return; }
  // Vorschauschutz: ohne Passwort nur die Zugangsseite (unter der aufgerufenen Adresse) und die Oberfläche selbst, keine Produkte und Daten
  if (!['/api/status', '/api/zugang', '/favicon.ico'].includes(pfad) && !pfad.startsWith('/app/') && !(await zugangOffen(req))) {
    if (['GET', 'HEAD'].includes(req.method) && !/^\/(api|pakete|gemeinsam|werkzeug)\/|^\/planer\/.+\.\w+$/.test(pfad)) { seite(req, res, 'zugang.html', 401); return; }
    securityHeaders(res, { secure: E.sicher, noindex: true }); sendJson(res, 401, { fehler: 'Der Zugang ist abgelaufen.', hinweis: 'Bitte die Seite neu laden.', code: 'zugang' }); return;
  }
  if (pfad.startsWith('/api/')) { await apiBeantworten(req, res, url); return; }
  if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405); res.end(); return; }
  const opt = { secure: E.sicher };
  if (pfad.startsWith('/pakete/') && await paket(req, res, pfad.slice(8).split('/'))) return;
  if (pfad.startsWith('/app/') && !pfad.endsWith('.html') && serveStatic(req, res, APP, pfad.slice(4), opt)) return;
  if (pfad.startsWith('/gemeinsam/') && serveStatic(req, res, GEMEINSAM, pfad.slice(10), opt)) return;
  if ((pfad.startsWith('/planer/') || pfad.startsWith('/werkzeug/')) && planerDatei(req, res, pfad)) return;
  if (pfad === '/planer' || pfad === '/planer/' || /^\/planer\/ansicht\/[\w-]{16,80}$/.test(pfad)) { seite(req, res, 'index.html', 200, PLANER); return; }
  if (pfad === '/favicon.ico') { serveStatic(req, res, APP, '/bilder/schaefer-zeichen-32.png', opt); return; }
  if (pfad === '/' || pfad === '/produkte') { seite(req, res, 'start.html'); return; }
  if (pfad === '/admin' || pfad === '/admin/') { seite(req, res, 'admin.html'); return; }
  // Produktadresse: 2–41 Zeichen, Buchstaben, Ziffern, Bindestrich; wird kleingeschrieben. Gegenstück: Prüfung von „adresse“ in gemeinsam/paket.js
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
// produkte=false: mitgelieferte Produkte aus produkte/ nicht eintragen (Tests mit leerer Datenbank).
// Nebenwirkung: öffnet die Datenbank (legt Tabellen an) und trägt fehlende mitgelieferte Produkte ein.
export async function vorbereiten(produkte = true) {
  // Auf Vercel ginge ohne diese Werte alles Hochgeladene verloren und die Seite stünde ungeschützt im Netz: dann gar nicht erst öffnen
  const fehlt = E.vercel ? ['DATABASE_URL', 'BLOB_READ_WRITE_TOKEN', 'GEHEIMNIS'].filter(n => !process.env[n]) : [];
  if (fehlt.length) throw new Error(`Einstellungen fehlen: ${fehlt.join(', ')} (README, Betrieb auf Vercel)`);
  await dbOeffnen(); if (produkte) await erstbefuellen();
}
/**
 * Startet den eigenen HTTP-Server.
 * @param {{port?: number, produkte?: boolean}} [opt] port 0 = freier Port (Tests); Standard PORT aus .env bzw. 5200
 * @returns {Promise<{server: import('node:http').Server, port: number, ende: () => Promise<void>}>} ende() schließt Server und Datenbank
 */
export async function starten({ port = E.port, produkte = true } = {}) {
  await vorbereiten(produkte);
  const server = http.createServer((req, res) => beantworten(req, res).catch(e => { console.error(e); if (!res.headersSent) res.writeHead(500); res.end(); }));
  // requestTimeout 10 min: längste Dauer einer ganzen Anfrage, vor allem Uploads im Admin. Senken bricht langsame Uploads ab; sinnvoll 2–30 min.
  // headersTimeout 30 s: Schutz gegen Verbindungen, die nur Kopfzeilen tröpfeln (Slowloris). Sinnvoll 10–60 s.
  // Gilt nur für den eigenen Server; auf Vercel begrenzt maxDuration in vercel.json (300 s) jede Anfrage.
  server.requestTimeout = 10 * 60 * 1000;   // große 3D-Modelle über langsame Leitungen
  server.headersTimeout = 30 * 1000;        // wer die Kopfzeilen nicht zügig schickt, hält keine Verbindung offen
  await new Promise(ok => server.listen(port, () => ok(0)));
  return { server, port: /** @type {any} */ (server.address()).port, async ende() { server.closeAllConnections(); await new Promise(ok => server.close(ok)); await dbSchliessen(); } };
}
// Nur bei direktem Aufruf (npm start), nicht beim Import durch Tests oder api/index.js
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  // ersterZugang(): Einladungslink, solange es kein Admin-Konto gibt (server/konten.js)
  const s = await starten(), link = await ersterZugang();
  if (!E.sicher && process.env.NODE_ENV === 'production') console.warn('\nWARNUNG: ADRESSE beginnt nicht mit https://. Ohne https sind Anmeldung und Cookies nicht geschützt (docs/SICHERHEIT.md).');
  console.log(`\nSCHÄFER Konfigurator läuft: http://localhost:${s.port}   Admin-Bereich: http://localhost:${s.port}/admin`);
  if (link) console.log(`\nNoch kein Admin-Konto. Erstes Konto hier einrichten (Link gilt bis zum nächsten Start):\n  ${link}\n`);
  for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => s.ende().then(() => process.exit(0)));
}
