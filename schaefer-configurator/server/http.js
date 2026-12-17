/* =====================================================================
   SCHÄFER Konfigurator – HTTP-Baukasten (ohne Fremdbibliotheken)
   ---------------------------------------------------------------------
   Inhalt
     1. Dateitypen (MIME)
     2. Fehler mit Erklärung: HttpError(status, meldung, { hinweis, code, details })
     3. Cookies und Anfragekörper (mit Größenbegrenzung)
     4. Sicherheits-Kopfzeilen (CSP, HSTS, nosniff, Frame-Schutz …)
     5. Antworten: JSON, Datei
     6. Statische Dateien (eigener Server; auf Vercel liefert das CDN /app und /gemeinsam selbst aus, siehe vercel.json)
     7. Router: route('GET', '/api/kunden/:id', handler)

   Fehlerprinzip: Jede Fehlermeldung an Nutzer besteht aus
     • fehler  – was ist passiert (ein Satz, ohne Fachjargon)
     • hinweis – was kann man tun (konkreter nächster Schritt)
     • code    – stabile Kennung für Support und Tests
   Interne Details (Stacktraces, SQL) gehen nie an den Browser, nur ins Server-Log.
   ===================================================================== */
// Aufgerufen von: server/start.js, api.js und den Fachdateien (fail, HttpError, readJson …).
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import path from 'node:path';

/* ---------------------------------------------------------------------
   1. Dateitypen
   --------------------------------------------------------------------- */
// Dateiendung → Content-Type. Was hier fehlt, geht als application/octet-stream raus. Erlaubte Endungen in Paketen: ARTEN in gemeinsam/paket.js.
export const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif',
  '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
  '.glb': 'model/gltf-binary', '.csv': 'text/csv; charset=utf-8', '.wasm': 'application/wasm',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', '.ico': 'image/x-icon',
};

/* ---------------------------------------------------------------------
   2. Fehler mit Erklärung
   --------------------------------------------------------------------- */
export class HttpError extends Error {
  /** @param {number} status @param {string} message @param {{ hinweis?: string, code?: string, details?: unknown }} [extra] */
  constructor(status, message, { hinweis = '', code = '', details = undefined } = {}) {
    super(message); this.status = status; this.hinweis = hinweis; this.code = code; this.details = details;
  }
}
/** Fehler auslösen: fail(404, 'Diese Anfrage gibt es nicht.', { hinweis: 'Bitte die Liste neu laden.' }) */
export const fail = (status, message, extra) => { throw new HttpError(status, message, extra); };

/* ---------------------------------------------------------------------
   3. Cookies und Anfragekörper
   --------------------------------------------------------------------- */
// Cookie-Kopfzeile → { name: wert } (Werte URL-dekodiert, wenn möglich)
export function parseCookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('='); if (i < 0) continue;
    const k = part.slice(0, i).trim(); const v = part.slice(i + 1).trim();
    try { out[k] = decodeURIComponent(v); } catch { out[k] = v; }
  }
  return out;
}
/** Anfragekörper lesen; größer als limit → 413 mit Erklärung */
// limit in Byte, Standard 1 MB. Rückgabe: Buffer. Die Aufrufer in api.js geben eigene, meist kleinere Grenzen an.
export function readBody(req, limit = 1024 * 1024) {
  // Hat die Laufzeitumgebung den Datenstrom bereits gelesen, liegt der Inhalt in req.body (Buffer/String/Objekt)
  if (req.readableEnded && req.body !== undefined && req.body !== null) {
    const b = Buffer.isBuffer(req.body) ? req.body : Buffer.from(typeof req.body === 'string' ? req.body : JSON.stringify(req.body));
    if (b.length > limit) return Promise.reject(tooLarge(limit));
    return Promise.resolve(b);
  }
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    // Zu groß: nichts mehr annehmen und anhalten; die Antwort 413 schließt danach die Verbindung (Connection: close in sendError)
    const daten = c => { size += c.length; if (size > limit) { req.off('data', daten); req.pause(); chunks.length = 0; reject(tooLarge(limit)); return; } chunks.push(c); };
    req.on('data', daten);
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
// Meldung nennt die Grenze in MB, auf eine Nachkommastelle
const tooLarge = limit => new HttpError(413, `Die Anfrage ist zu groß (höchstens ${Math.round(limit / 1024 / 1024 * 10) / 10} MB).`, { hinweis: 'Bitte eine kleinere Datei wählen oder die Daten aufteilen.', code: 'zu_gross' });
// JSON-Objekt aus dem Anfragekörper; leer → {}, Zahl/Text statt Objekt → {}, kaputt → 400
export async function readJson(req, limit) {
  const buf = await readBody(req, limit);
  if (!buf.length) return {};
  try { const v = JSON.parse(buf.toString('utf8')); return v && typeof v === 'object' ? v : {}; }
  catch { throw new HttpError(400, 'Die übermittelten Daten sind beschädigt.', { hinweis: 'Bitte die Seite neu laden und es erneut versuchen.', code: 'json_ungueltig' }); }
}

/* ---------------------------------------------------------------------
   4. Sicherheits-Kopfzeilen
   --------------------------------------------------------------------- */
/** Keine Inline-Skripte (außer der Importmap des Konfigurators, per Prüfsumme), Verbindungen nur zum eigenen Server und zur Dateiablage */
/* 'wasm-unsafe-eval': nötig für den Meshopt-Dekoder der 3D-Modelle (WebAssembly). 'unsafe-inline' bei Stilen: style="…" in
   HTML-Bausteinen (app/konfigurator/app.js) und <style> in app/einwilligung.js. dateien: Adresse der Vercel-Blob-Ablage, sonst leer. */
export const csp = (hash = '', dateien = '', rahmen = "'self'") => `default-src 'self'; script-src 'self' ${hash} 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: ${dateien}; font-src 'self'; connect-src 'self' data: blob: ${dateien}; worker-src 'self' blob:; media-src 'self' blob:; object-src 'none'; frame-ancestors ${rahmen}; base-uri 'self'; form-action 'self'`;
/** admin: Admin-Seite nie in einem Rahmen, auch nicht auf der eigenen Adresse, und ohne Verbindung zu einem öffnenden Fenster
    (noopener-allow-popups trennt auch gleiche Herkunft – Code aus Produktpaketen soll keinen Zugriff auf den Admin-Tab bekommen) */
export function securityHeaders(res, { html = false, hash = '', dateien = '', secure = false, noindex = false, admin = false } = {}) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('X-Frame-Options', admin ? 'DENY' : 'SAMEORIGIN');
  res.setHeader('Cross-Origin-Opener-Policy', admin ? 'noopener-allow-popups' : 'same-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=()');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');     // fremde Seiten können Antworten nicht einbetten/auslesen
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  // HSTS 31 536 000 s = 1 Jahr: Browser rufen die Adresse so lange nur noch über https auf. Nur bei https (E.sicher).
  if (secure) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  if (noindex) res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  if (html) res.setHeader('Content-Security-Policy', csp(hash, dateien, admin ? "'none'" : "'self'"));
}

/* ---------------------------------------------------------------------
   5. Antworten
   --------------------------------------------------------------------- */
// Antwort als JSON, nie zwischengespeichert (no-store)
export function sendJson(res, status, data, headers = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(body);
}
/** Fehlerantwort im einheitlichen Format { fehler, hinweis, code, details } */
export function sendError(res, err) {
  const status = err instanceof HttpError ? err.status : 500;
  // Hinweise, wenn der Fehler selbst keinen mitbringt (je HTTP-Status)
  const defaults = { 400: 'Bitte die markierten Angaben prüfen und korrigieren.', 401: 'Bitte erneut anmelden und die Aktion danach wiederholen.', 403: 'Bitte die Verwaltung kontaktieren, wenn Sie diese Berechtigung benötigen.', 404: 'Bitte die Übersicht neu laden und den Eintrag erneut öffnen.', 409: 'Bitte den aktuellen Stand laden. Ihre Änderungen zuerst als Kopie sichern.', 413: 'Bitte eine kleinere Datei auswählen.', 422: 'Bitte die genannten Angaben oder die ausgewählte Datei prüfen.', 429: 'Bitte eine Minute warten und danach erneut versuchen.' };
  // Bei 500: kurze Referenz (8 Zeichen) in Antwort und Server-Log, damit sich eine Meldung dem Log-Eintrag zuordnen lässt
  const reference = status >= 500 ? randomUUID().slice(0, 8) : '';
  const body = status === 500
    ? { fehler: 'Auf dem Server ist ein unerwarteter Fehler aufgetreten.', hinweis: 'Bitte in einer Minute erneut versuchen. Wenn es wieder passiert, Fehlercode und Referenz an das Entwicklungsteam melden.', code: 'intern' }
    : { fehler: err.message, hinweis: err.hinweis || defaults[status] || 'Bitte erneut versuchen. Bleibt der Fehler bestehen, den Fehlercode an das Entwicklungsteam melden.', code: err.code || `http_${status}`, details: err.details };
  if (reference) { body.referenz = reference; body.hinweis += ` Referenz: ${reference}.`; console.error(`Serverfehler ${reference} (${body.code})`, err); }
  if (!res.headersSent) sendJson(res, status, body, status === 413 ? { Connection: 'close' } : {}); else res.end();
}
/** @param {import('node:http').ServerResponse} res @param {Buffer} buf @param {{ type?: string, name?: string, inline?: boolean, cache?: string }} [opts] */
// name: Download-Name (Content-Disposition); inline: im Browser anzeigen statt herunterladen
export function sendFile(res, buf, { type = 'application/octet-stream', name = undefined, inline = false, cache = 'no-store' } = {}) {
  const h = { 'Content-Type': type, 'Cache-Control': cache, 'Content-Length': buf.length };
  if (name) h['Content-Disposition'] = `${inline ? 'inline' : 'attachment'}; filename="${name.replace(/[^\w.\-]+/g, '_')}"; filename*=UTF-8''${encodeURIComponent(name)}`;
  res.writeHead(200, h); res.end(buf);
}

/* ---------------------------------------------------------------------
   6. Statische Dateien (lokaler Server)
   --------------------------------------------------------------------- */
/** Datei aus root ausliefern; Schutz vor Pfad-Ausbrüchen („../“); Verzeichnis → index.html */
export function serveStatic(req, res, root, urlPath, opts = {}) {
  let rel;
  try { rel = decodeURIComponent(urlPath.split('?')[0]); } catch { return false; }
  if (rel.includes('\0')) return false;
  const base = path.resolve(root);
  let file = path.resolve(base, '.' + path.posix.normalize('/' + rel));
  if (file !== base && !file.startsWith(base + path.sep)) return false;
  try {
    let st = fs.statSync(file);
    if (st.isDirectory()) { file = path.join(file, 'index.html'); st = fs.statSync(file); }
    const ext = path.extname(file).toLowerCase();
    // Code und Seiten jedes Mal prüfen lassen (no-cache, kein Build mit Prüfsummen im Namen); Bilder, Modelle, vendor 1 Tag (86 400 s)
    const revalidate = ['.html', '.js', '.mjs', '.css', '.json'].includes(ext) && !file.includes(`${path.sep}vendor${path.sep}`);
    securityHeaders(res, { html: ext === '.html', ...opts });
    const buf = fs.readFileSync(file);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Content-Length': buf.length, 'Cache-Control': revalidate ? 'no-cache' : 'public, max-age=86400' });
    if (req.method === 'HEAD') res.end(); else res.end(buf);
    return true;
  } catch { return false; }
}

/* ---------------------------------------------------------------------
   7. Router
   --------------------------------------------------------------------- */
/** Kleiner Router: Muster wie '/api/produkt/:adresse' (ein Platzhalter = ein Pfadabschnitt, Schrägstrich am Ende erlaubt).
    match(methode, pfad) → { route, params } | { wrongMethod: true } (Pfad passt, Methode nicht → 405) | null (→ 404). */
export function createRouter() {
  const routes = [];
  const add = (method, pattern, handler) => {
    const keys = [];
    const re = new RegExp('^' + pattern.replace(/\//g, '\\/').replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^\\/]+)'; }) + '\\/?$');
    routes.push({ method, pattern, re, keys, handler });
  };
  const match = (method, pathname) => {
    let pathMatched = false;
    for (const r of routes) {
      const m = r.re.exec(pathname); if (!m) continue;
      pathMatched = true;
      if (r.method !== method) continue;
      const params = {};
      r.keys.forEach((k, i) => { try { params[k] = decodeURIComponent(m[i + 1]); } catch { params[k] = m[i + 1]; } });
      return { route: r, params };
    }
    return pathMatched ? { wrongMethod: true } : null;
  };
  return { get: (p, h) => add('GET', p, h), post: (p, h) => add('POST', p, h), put: (p, h) => add('PUT', p, h), del: (p, h) => add('DELETE', p, h), match };
}
