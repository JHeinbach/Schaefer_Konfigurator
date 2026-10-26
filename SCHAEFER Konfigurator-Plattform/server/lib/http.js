/* Kleiner HTTP-Baukasten ohne Fremdbibliotheken: Router, JSON, Cookies, statische Dateien, Sicherheitsheader */
import fs from 'node:fs';
import path from 'node:path';

export const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.avif': 'image/avif',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
  '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.usdz': 'model/vnd.usdz+zip', '.pdf': 'application/pdf',
  '.csv': 'text/csv; charset=utf-8', '.xml': 'application/xml; charset=utf-8',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', '.ico': 'image/x-icon',
};

export class HttpError extends Error {
  constructor(status, message, details) { super(message); this.status = status; this.details = details; }
}
export const fail = (status, message, details) => { throw new HttpError(status, message, details); };

export function parseCookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('='); if (i < 0) continue;
    const k = part.slice(0, i).trim(); const v = part.slice(i + 1).trim();
    try { out[k] = decodeURIComponent(v); } catch { out[k] = v; }
  }
  return out;
}

export function readBody(req, limit = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on('data', c => { size += c.length; if (size > limit) { reject(new HttpError(413, 'Die Datei oder Anfrage ist zu groß.')); req.destroy(); return; } chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
export async function readJson(req, limit) {
  const buf = await readBody(req, limit);
  if (!buf.length) return {};
  try { return JSON.parse(buf.toString('utf8')); } catch { throw new HttpError(400, 'Ungültige Daten (JSON).'); }
}

export function securityHeaders(res, { html = false } = {}) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (html) res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; frame-ancestors 'self'; base-uri 'self'; form-action 'self'");
}

export function sendJson(res, status, data, headers = {}) {
  const body = JSON.stringify(data);
  securityHeaders(res);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(body);
}
export function sendFile(res, buf, { type = 'application/octet-stream', name, inline = false, cache = 'no-store' } = {}) {
  securityHeaders(res);
  const h = { 'Content-Type': type, 'Cache-Control': cache, 'Content-Length': buf.length };
  if (name) h['Content-Disposition'] = `${inline ? 'inline' : 'attachment'}; filename="${name.replace(/[^\w.\-]+/g, '_')}"; filename*=UTF-8''${encodeURIComponent(name)}`;
  res.writeHead(200, h); res.end(buf);
}

/** Statische Dateien mit Schutz vor Pfad-Ausbrüchen; Verzeichnis → index.html */
export function serveStatic(req, res, root, urlPath, { transformHtml, cache } = {}) {
  let rel;
  try { rel = decodeURIComponent(urlPath.split('?')[0]); } catch { return false; }
  let file = path.normalize(path.join(root, rel));
  if (!file.startsWith(path.normalize(root))) return false;
  try {
    let st = fs.statSync(file);
    if (st.isDirectory()) { file = path.join(file, 'index.html'); st = fs.statSync(file); }
    const ext = path.extname(file).toLowerCase();
    const type = MIME[ext] || 'application/octet-stream';
    // Programmdateien immer neu prüfen (Aktualisierungen sofort wirksam), Bibliotheken/Bilder länger zwischenspeichern
    const revalidate = ['.html', '.js', '.mjs', '.css', '.json'].includes(ext) && !file.includes(`${path.sep}vendor${path.sep}`);
    const lastMod = st.mtime.toUTCString();
    securityHeaders(res, { html: ext === '.html' });
    if (!transformHtml && req.headers['if-modified-since'] === lastMod) { res.writeHead(304, { 'Last-Modified': lastMod, 'Cache-Control': revalidate ? 'no-cache' : (cache || 'public, max-age=86400') }); res.end(); return true; }
    let buf = fs.readFileSync(file);
    if (ext === '.html' && transformHtml) buf = Buffer.from(transformHtml(buf.toString('utf8'), file), 'utf8');
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': buf.length, 'Last-Modified': lastMod, 'Cache-Control': revalidate ? 'no-cache' : (cache || 'public, max-age=86400') });
    if (req.method === 'HEAD') res.end(); else res.end(buf);
    return true;
  } catch { return false; }
}

/** Router: route('GET', '/api/kunden/:id', handler) */
export function createRouter() {
  const routes = [];
  const add = (method, pattern, handler, opts = {}) => {
    const keys = [];
    const re = new RegExp('^' + pattern.replace(/\//g, '\\/').replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^\\/]+)'; }) + '\\/?$');
    routes.push({ method, re, keys, handler, opts });
  };
  const match = (method, pathname) => {
    for (const r of routes) {
      if (r.method !== method) continue;
      const m = r.re.exec(pathname); if (!m) continue;
      const params = {}; r.keys.forEach((k, i) => { try { params[k] = decodeURIComponent(m[i + 1]); } catch { params[k] = m[i + 1]; } });
      return { route: r, params };
    }
    return null;
  };
  return { get: (p, h, o) => add('GET', p, h, o), post: (p, h, o) => add('POST', p, h, o), put: (p, h, o) => add('PUT', p, h, o), del: (p, h, o) => add('DELETE', p, h, o), match, routes };
}
