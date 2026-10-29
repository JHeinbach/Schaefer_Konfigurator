/* =====================================================================
   SCHÄFER Konfigurator Live – Rack-Bereich (/rack, /rack/intern)
   ---------------------------------------------------------------------
   Inhalt
     1. Adressen erkennen: isRackPath(pathname)
     2. Seite zusammensetzen: rackHtml() – rack/src/00-head.html (+ Gestaltungsebenen NN-*.css) + alle Bausteine NN-*.js
        als EIN Modul (wie tools/build-konfigurator.mjs für den Kundenkonfigurator)
     3. Ausliefern: serveRack(req, res, user, pathname)
        • /rack, /rack/assets/…: mit Mitarbeiter- ODER Kundenkonto (eine Infrastruktur, Konten gelten
          für beide Bereiche); ohne Anmeldung die Anmeldeseite (RACK_OEFFENTLICH=1 öffnet für Gäste);
          Mitarbeiter nur mit Bereich IT Systems oder beiden (sonst Hinweisseite „kein Zugriff“)
        • /rack/intern/…: Mitarbeiterbereich für IT-Racks – dieselbe Anwendung wie /intern, mit
          Bereichskennung data-bereich="rack" (Listen zeigen nur Rack-Produkte und -Konfigurationen)
        • Bilder aus rack/assets mit „private“-Cache (nie im CDN)

   Der Rack-Bereich ist versteckt: kein Link im Kundenkonfigurator, Einstieg über das Konto-Menü im
   Mitarbeiterbereich oder die direkte Adresse. Davor liegt immer auch der Entwickler-Zugangsschutz
   (Middleware bzw. server/app.js). Die Dateien liegen außerhalb von public/, damit Vercel sie nie
   ohne diese Prüfung ausliefert (vercel.json: Umleitung auf die Funktion, includeFiles rack/**).
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, ON_VERCEL, config } from './config.js';
import { MIME, securityHeaders, HttpError } from './http.js';
import { canArea } from './permissions.js';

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
    .replace('<html lang="de" data-theme="dark">', '<html lang="de" data-theme="dark" data-bereich="rack">')
    .replace(/<title>[^<]*<\/title>/, '<title>Mitarbeiterbereich IT-Racks – SCHÄFER IT-Systems</title>');
}
/** Anmeldeseite für Besucher ohne Konto (kein Inhalt des Konfigurators; nur das öffentliche SCHÄFER-Logo) */
/** Rahmen der kleinen Rack-Seiten (Anmeldung, kein Zugriff): nur öffentliches Logo, kein Inhalt des Konfigurators @param {string} title */
const pageStart = title => `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow">
<title>${title}</title><link rel="icon" type="image/png" sizes="32x32" href="/assets/img/schaefer-zeichen-32.png"><link rel="apple-touch-icon" href="/assets/img/schaefer-zeichen-180.png"><link rel="stylesheet" href="/vendor/fonts/inter.css"><style>
:root{--brand:#009FE3;--ink:#15191E;--ink3:#69727C;--bg:#F5F7F9;--line:#E6E9EC;--err:#C23A30}
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px 16px;background:radial-gradient(1200px 520px at 78% -120px,#fff 0%,rgba(255,255,255,0) 70%),var(--bg);color:var(--ink);font:400 14px/1.5 Inter,system-ui,sans-serif}
.card{width:min(440px,100%);background:#fff;border-radius:20px;padding:32px;box-shadow:0 2px 6px rgba(15,23,32,.06),0 22px 52px -14px rgba(15,23,32,.24)}
.word{display:inline-grid;line-height:1;color:var(--brand)}.word img{display:block;height:46px;width:auto}
h1{font-size:24px;margin:22px 0 6px;letter-spacing:-.02em}p{color:var(--ink3);margin:0 0 18px}label{display:block;font-weight:500;margin:12px 0 6px}
input{width:100%;height:44px;padding:0 12px;border:1px solid var(--line);border-radius:10px;font:inherit}input:focus{outline:2px solid var(--brand);outline-offset:1px}
button,a.btn{display:flex;align-items:center;justify-content:center;width:100%;height:46px;margin-top:16px;border:0;border-radius:10px;background:#0072A8;color:#fff;font:600 14px Inter,system-ui,sans-serif;text-decoration:none;cursor:pointer}
a.btn.ghost{background:#F0F2F5;color:var(--ink)}.err{color:var(--err);margin-top:10px}.small{font-size:12px;margin-top:16px}.or{display:flex;align-items:center;gap:10px;color:var(--ink3);margin:22px 0 4px;font-size:12px}.or::before,.or::after{content:'';flex:1;height:1px;background:var(--line)}
</style></head><body><main class="card"><span class="word"><img src="/assets/img/schaefer-it-systems-logo.png" alt="SCHÄFER IT-Systems" width="983" height="195"></span>
`;
function loginHtml() {
  return `${pageStart('Rack-Konfigurator – Anmeldung')}<h1>Rack-Konfigurator</h1><p>Bitte melden Sie sich mit Ihrem Kundenkonto oder als Mitarbeiter an. Es gelten dieselben Konten wie im SCHÄFER Konfigurator.</p>
<form id="f" novalidate><label for="m">E-Mail-Adresse (Kundenkonto)</label><input id="m" type="email" autocomplete="username" required><label for="p">Passwort</label><input id="p" type="password" autocomplete="current-password" required>
<div class="err" id="e" role="alert" hidden></div><button>Anmelden</button></form>
<div class="or">oder</div><a class="btn ghost" href="/rack/intern?weiter=%2Frack">Als Mitarbeiter anmelden</a>
<p class="small">Noch kein Kundenkonto? <a href="/portal?registrieren=1">Kostenlos anlegen</a> – danach diese Seite neu laden.</p></main>
<script>
document.getElementById('f').addEventListener('submit', async function (ev) {
  ev.preventDefault(); var e = document.getElementById('e'); e.hidden = true;
  try {
    var r = await fetch('/api/auth/kunde', { method: 'POST', credentials: 'same-origin', headers: { 'X-SKP': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ email: document.getElementById('m').value.trim(), passwort: document.getElementById('p').value }) });
    var d = {}; try { d = await r.json(); } catch (x) {}
    if (!r.ok) throw new Error((d.fehler || 'Anmeldung fehlgeschlagen.') + (d.hinweis ? ' ' + d.hinweis : ''));
    location.reload();
  } catch (x) { e.hidden = false; e.textContent = x.message; }
});
</script></body></html>`;
}

/** Angemeldete Mitarbeiter ohne Bereich IT Systems: freundlicher Hinweis statt Konfigurator */
function noAreaHtml() {
  return `${pageStart('Rack-Konfigurator – kein Zugriff')}
<h1>Kein Zugriff auf IT Systems</h1><p>Ihr Mitarbeiterkonto ist für den Konfigurator Betriebseinrichtungen freigeschaltet, aber nicht für IT Systems. Wenn Sie auch hier arbeiten sollen, bitten Sie die Verwaltung, Ihren Bereich unter „Team &amp; Freischaltung“ anzupassen.</p>
<a class="btn" href="/intern">Zum Mitarbeiterbereich Betriebseinrichtungen</a></main></body></html>`;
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
  // Mitarbeiter brauchen den Bereich IT Systems (Verwaltung hat immer beide); Kunden mit Konto dürfen immer
  const staffOhneBereich = user && user.kind === 'staff' && !canArea(user, 'rack');
  if (staffOhneBereich && !config.rackPublic) {
    if (page) { html(noAreaHtml()); return; }
    throw new HttpError(403, 'Ihr Konto ist nicht für den Bereich „IT Systems“ freigeschaltet.', { hinweis: 'Bitte die Verwaltung, Ihren Bereich anzupassen.', code: 'bereich' });
  }
  const allowed = config.rackPublic || (user && (user.kind === 'staff' || user.kind === 'kunde'));
  if (!allowed) {
    if (page) { html(loginHtml()); return; }
    throw new HttpError(401, 'Der Rack-Konfigurator ist nur mit Anmeldung erreichbar.', { hinweis: 'Bitte unter /rack mit dem Kundenkonto oder als Mitarbeiter anmelden.', code: 'nicht_angemeldet' });
  }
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
