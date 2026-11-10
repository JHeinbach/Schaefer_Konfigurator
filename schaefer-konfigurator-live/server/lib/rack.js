/* =====================================================================
   SCHÄFER Rack-Konfigurator
   Inhalt: Kundenansicht und Modellassets nach gemeinsamem Entwicklerzugang,
   Mitarbeiter-Shell unter /rack/intern. Jede Mitarbeiter-API prüft Konto,
   Rolle und Bereich. Laufzeit aus denselben lokalen Modellbausteinen.
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, ON_VERCEL } from './config.js';
import { MIME, securityHeaders, HttpError } from './http.js';

const RACK = path.join(ROOT, 'rack');
const SRC = path.join(RACK, 'src');
const ASSETS = path.join(RACK, 'assets');
const INTERN_HTML = path.join(ROOT, 'public', 'intern', 'index.html');

/* 1. Adressen */
export const isRackPath = pathname => pathname === '/rack' || pathname.startsWith('/rack/');
const isInternPath = pathname => pathname === '/rack/intern' || pathname.startsWith('/rack/intern/');

/* 2. Seite zusammensetzen – auf Vercel einmal je Funktionsinstanz, lokal bei jedem Aufruf (Änderungen sofort sichtbar) */
let cached = '';
export function rackHtml() {
  if (cached && ON_VERCEL) return cached;
  // Weitere Gestaltungsebenen (rack/src/NN-*.css, z. B. Designsprache „SCHÄFER Linie“) folgen dem Grund-Stil im Seitenkopf
  const css = fs.readdirSync(SRC).filter(f => /^\d\d-.*\.css$/.test(f)).sort().map(f => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n');
  const head = fs.readFileSync(path.join(SRC, '00-head.html'), 'utf8').replace('</head>', () => (css ? `<style>\n${css}\n</style>\n</head>` : '</head>'));
  const parts = fs.readdirSync(SRC).filter(f => /^\d\d-.*\.js$/.test(f)).sort();
  const code = parts.map(f => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n');
  if (/<\/script/i.test(code)) throw new Error('rack/src: wörtliches </script> in einem Baustein');
  cached = `${head}<script type="module" onerror="window.__rkFailLoad && window.__rkFailLoad()">\n${code}\n</script></body></html>\n`;
  return cached;
}
/** Derselbe Rack-Baukasten im gemeinsamen 3D-Editor: keine zweite Modellkopie. */
export function rackModelModule() {
  const imports = `import * as THREE from 'three';
import * as ProductEngine from '/shared/engine.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRackDoors } from '/assets/js/rack-doors.js';
import { rackPresentation } from '/assets/js/rack-presentation.js';
const Stage = { Doors: createRackDoors(THREE) };`;
  const parts = ['10-catalog.js', '11-products.js', '12-rules.js', '13-produkte.js', '20-engine.js', '30-gfx.js', '31-devices.js', '32-rack.js', '42-batch.js'];
  return imports + '\n' + parts.map(f => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n') + `
GFX.defineMaterials();
export function buildRackModel(def, values = {}) {
  installProducts([def]);
  const s = normalize({ ...values, product: def.id, model: def.rack.model });
  GFX.quality.level = 'standard';
  const g = RackModel.build(s, { detailLevel: 'low', batch: true });
  rackPresentation(THREE, g, Stage.Doors.list, def.model);
  g.traverse(o => { if (o.isMesh && !o.geometry.userData.shared) o.userData.ownGeometry = true; });
  g.userData.dims = { w: s.width, h: rackHeightMm(s), d: s.depth };
  return g;
}
export function checkRackProduct(def) {
  installProducts([def]);
  return checkReport(normalize({ product: def.id, model: def.rack.model }));
}`;
}
/** Mitarbeiterbereich mit Bereichskennung: gleiche Anwendung, eigener Titel, eigene Startadresse */
function internHtml() {
  return fs.readFileSync(INTERN_HTML, 'utf8')
    .replace('<html lang="de" data-theme="light">', '<html lang="de" data-theme="light" data-bereich="rack">')
    .replace(/<title>[^<]*<\/title>/, '<title>Mitarbeiterbereich IT-Racks – SCHÄFER IT-Systems</title>');
}
/* 3. Ausliefern */
export async function serveRack(req, res, user, pathname, opts = {}) {
  if (!['GET', 'HEAD'].includes(req.method)) throw new HttpError(405, 'Methode nicht erlaubt.', { code: 'methode' });
  const html = (body, cache = 'no-store') => {
    securityHeaders(res, { ...opts, html: true, noindex: true });
    res.writeHead(200, { 'Content-Type': MIME['.html'], 'Cache-Control': cache });
    res.end(req.method === 'HEAD' ? undefined : body);
  };
  // Mitarbeiterbereich IT-Racks: Anmeldung (mit Zwei-Faktor) erledigt die Anwendung selbst, jede Schnittstelle prüft die Rechte
  if (isInternPath(pathname)) {
    if (path.extname(pathname)) throw new HttpError(404, 'Diese Datei gibt es nicht.', { code: 'unbekannt' });
    html(internHtml());
    return;
  }
  const page = pathname === '/rack' || pathname === '/rack/';
  // Der gemeinsame Entwicklerzugang wurde bereits in app.js geprüft. Kundenansicht und
  // Modellbilder brauchen kein zweites Konto; Mitarbeiter-APIs prüfen weiterhin Konto und Bereich.
  if (page) { html(rackHtml()); return; }
  if (pathname === '/rack/model-runtime.js') {
    securityHeaders(res, { ...opts, noindex: true });
    res.writeHead(200, { 'Content-Type': MIME['.js'], 'Cache-Control': 'private, no-cache' });
    res.end(req.method === 'HEAD' ? undefined : rackModelModule()); return;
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
