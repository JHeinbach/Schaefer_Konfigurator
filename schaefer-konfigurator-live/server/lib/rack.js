/* =====================================================================
   SCHÄFER Konfigurator Live – Rack-Bereich (/rack)
   ---------------------------------------------------------------------
   Inhalt
     1. Adressen erkennen: isRackPath(pathname)
     2. Seite zusammensetzen: rackHtml() – rack/src/00-head.html + alle Bausteine NN-*.js
        als EIN Modul (wie tools/build-konfigurator.mjs für den Kundenkonfigurator)
     3. Ausliefern: serveRack(req, res, user, pathname)
        • nur mit Mitarbeiteranmeldung – Seitenaufrufe ohne Anmeldung → /intern?weiter=/rack,
          Dateien ohne Anmeldung → 401
        • Bilder aus rack/assets mit „private“-Cache (nie im CDN, nie für Unangemeldete)

   Der Rack-Konfigurator ist ein eigener, versteckter Bereich: kein Link im
   Kundenkonfigurator, Einstieg über das Konto-Menü im Mitarbeiterbereich oder die
   direkte Adresse. Davor liegt immer auch der Entwickler-Zugangsschutz (Middleware
   bzw. server/app.js). Die Dateien liegen bewusst außerhalb von public/, damit
   Vercel sie nie ohne diese Prüfung ausliefert (vercel.json: Umleitung auf die
   Funktion, includeFiles rack/**).
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, ON_VERCEL } from './config.js';
import { MIME, securityHeaders, HttpError } from './http.js';

const RACK = path.join(ROOT, 'rack');
const SRC = path.join(RACK, 'src');
const ASSETS = path.join(RACK, 'assets');

/* 1. Adressen */
export const isRackPath = pathname => pathname === '/rack' || pathname.startsWith('/rack/');

/* 2. Seite zusammensetzen – auf Vercel einmal je Funktionsinstanz, lokal bei jedem Aufruf (Änderungen sofort sichtbar) */
let cached = '';
export function rackHtml() {
  if (cached && ON_VERCEL) return cached;
  const head = fs.readFileSync(path.join(SRC, '00-head.html'), 'utf8');
  const parts = fs.readdirSync(SRC).filter(f => /^\d\d-.*\.js$/.test(f)).sort();
  const code = parts.map(f => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n');
  if (/<\/script/i.test(code)) throw new Error('rack/src: wörtliches </script> in einem Baustein');
  cached = `${head}<script type="module" onerror="window.__rkFailLoad && window.__rkFailLoad()">\n${code}\n</script></body></html>\n`;
  return cached;
}

/* 3. Ausliefern */
export async function serveRack(req, res, user, pathname, opts = {}) {
  if (!['GET', 'HEAD'].includes(req.method)) throw new HttpError(405, 'Methode nicht erlaubt.', { code: 'methode' });
  const page = pathname === '/rack' || pathname === '/rack/';
  if (!user || user.kind !== 'staff') {
    if (page) {
      securityHeaders(res, { ...opts, noindex: true });
      res.writeHead(302, { Location: '/intern?weiter=%2Frack', 'Cache-Control': 'no-store' });
      res.end();
      return;
    }
    throw new HttpError(401, 'Der Rack-Konfigurator ist nur für angemeldete Mitarbeiter.', { hinweis: 'Bitte unter /intern anmelden und den Rack-Konfigurator danach erneut öffnen.', code: 'nicht_angemeldet' });
  }
  if (page) {
    const html = rackHtml();
    securityHeaders(res, { ...opts, html: true, noindex: true });
    res.writeHead(200, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-store' });
    res.end(req.method === 'HEAD' ? undefined : html);
    return;
  }
  const m = /^\/rack\/assets\/(.+)$/.exec(pathname);
  let rel = '';
  try { rel = m ? decodeURIComponent(m[1]) : ''; } catch { rel = ''; }
  const file = rel && !rel.includes('\0') ? path.resolve(ASSETS, '.' + path.posix.normalize('/' + rel)) : '';
  const ext = path.extname(file).toLowerCase();
  if (!file.startsWith(ASSETS + path.sep) || !MIME[ext] || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    throw new HttpError(404, 'Diese Datei gibt es im Rack-Konfigurator nicht.', { code: 'unbekannt' });
  }
  const buf = fs.readFileSync(file);
  securityHeaders(res, { ...opts, noindex: true });
  // private: Browser darf zwischenspeichern, Vercel-CDN und andere Zwischenspeicher nicht
  res.writeHead(200, { 'Content-Type': MIME[ext], 'Content-Length': buf.length, 'Cache-Control': ext === '.json' ? 'private, no-cache' : 'private, max-age=86400' });
  res.end(req.method === 'HEAD' ? undefined : buf);
}
