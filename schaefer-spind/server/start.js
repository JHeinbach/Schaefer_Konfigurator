/* =====================================================================
   SCHÄFER Spind-Konfigurator – Server
   ---------------------------------------------------------------------
   Inhalt
     1. Seiten: / und /produkte (Auswahl), /<adresse> des Spinds (Konfigurator), sonst 404
     2. Dateien: /app/… (Oberfläche), /gemeinsam/… (Engine), /pakete/<id>/<stand>/… (Ordner produkt/)
        beantworten(): Schnittstellen (api.js), Dateien oder Seiten
     3. starten(): eigener HTTP-Server
   Kein Build, keine Datenbank, kein Admin-Bereich: Was im Ordner liegt, wird ausgeliefert.
   ===================================================================== */
// Aufgerufen von: npm start / npm run dev (direkt), tests (starten mit Port 0).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { einstellungen as E, ROOT } from './einstellungen.js';
import { securityHeaders, serveStatic, MIME } from './http.js';
import { apiBeantworten } from './api.js';
import { laden, adresse, paketDatei } from './produkt.js';

const APP = path.join(ROOT, 'app'), GEMEINSAM = path.join(ROOT, 'gemeinsam');

/* ---------- 1. Seiten ---------- */
/** Liefert eine HTML-Seite aus app/ mit Sicherheitsköpfen. Die Importmap wird gehasht und in der Content-Security-Policy erlaubt. */
function seite(req, res, name, status = 200) {
  const html = fs.readFileSync(path.join(APP, name), 'utf8'), map = /<script type="importmap">([\s\S]*?)<\/script>/.exec(html);
  securityHeaders(res, { html: true, hash: map ? `'sha256-${crypto.createHash('sha256').update(map[1]).digest('base64')}'` : '', secure: E.sicher, noindex: status !== 200 });
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' }); res.end(req.method === 'HEAD' ? undefined : html);
}

/* ---------- 2. Dateien ---------- */
// Datei des Spinds: /pakete/<id>/<stand>/<pfad>. Die Adresse enthält die Prüfsumme des Ordners – Browser dürfen dauerhaft speichern (1 Jahr).
function paket(req, res, teile) {
  const f = paketDatei(teile[0], teile[1], teile.slice(2).join('/')); if (!f) return false;
  securityHeaders(res, { secure: E.sicher });
  const groesse = fs.statSync(f).size;
  res.writeHead(200, { 'Cache-Control': 'public, max-age=31536000, immutable', 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Content-Length': groesse });
  if (req.method === 'HEAD') res.end(); else fs.createReadStream(f).on('error', () => res.destroy()).pipe(res);
  return true;
}
/** Beantwortet jede Anfrage. Reihenfolge: /api/, Spind-Dateien, Oberfläche, Seiten. */
export async function beantworten(req, res) {
  let url, pfad; try { url = new URL(req.url, 'http://x'); pfad = decodeURIComponent(url.pathname); } catch { res.writeHead(400); res.end(); return; }
  if (pfad.startsWith('/api/')) { await apiBeantworten(req, res, url); return; }
  if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405); res.end(); return; }
  const opt = { secure: E.sicher };
  if (pfad.startsWith('/pakete/') && paket(req, res, pfad.slice(8).split('/'))) return;
  if (pfad.startsWith('/app/') && !pfad.endsWith('.html') && serveStatic(req, res, APP, pfad.slice(4), opt)) return;
  if (pfad.startsWith('/gemeinsam/') && serveStatic(req, res, GEMEINSAM, pfad.slice(10), opt)) return;
  if (pfad === '/favicon.ico') { serveStatic(req, res, APP, '/bilder/schaefer-zeichen-32.png', opt); return; }
  if (pfad === '/' || pfad === '/produkte') { seite(req, res, 'start.html'); return; }
  // Adresse des Spinds (Groß-/Kleinschreibung egal); alte Adressen des früheren Konfigurators führen ebenfalls hin
  const a = /^\/([A-Za-z0-9][A-Za-z0-9-]{1,40})\/?$/.exec(pfad)?.[1].toLowerCase();
  if (a === adresse()) { seite(req, res, 'konfigurator.html'); return; }
  if (a === 'kleiderspind' || a === 'betriebseinrichtung') { res.writeHead(302, { Location: `/${adresse()}${url.search}` }); res.end(); return; }
  seite(req, res, 'nicht-gefunden.html', 404);
}

/* ---------- 3. Start ---------- */
/** @param {{ port?: number }} [opt] port 0 = freier Port (Tests) */
export async function starten({ port = E.port } = {}) {
  laden();
  const server = http.createServer((req, res) => beantworten(req, res).catch(e => { console.error(e); if (!res.headersSent) res.writeHead(500); res.end(); }));
  server.requestTimeout = 2 * 60 * 1000;   // längste Dauer einer Anfrage
  server.headersTimeout = 30 * 1000;       // wer die Kopfzeilen nicht zügig schickt, hält keine Verbindung offen
  await new Promise(ok => server.listen(port, () => ok(0)));
  return { server, port: /** @type {any} */ (server.address()).port, async ende() { server.closeAllConnections(); await new Promise(ok => server.close(ok)); } };
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const s = await starten();
  console.log(`\nSCHÄFER Spind-Konfigurator läuft: http://localhost:${s.port}   Spind: http://localhost:${s.port}/${adresse()}`);
  if (!E.vertrieb) console.log('Hinweis: VERTRIEB_MAIL ist nicht gesetzt – Anfragen gehen nur als Kopie nach DATEN/anfragen.');
  for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => s.ende().then(() => process.exit(0)));
}
