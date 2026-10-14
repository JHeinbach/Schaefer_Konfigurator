/* =====================================================================
   SCHÄFER Konfigurator Live – Anfrageverarbeitung (gemeinsam für lokal und Vercel)
   ---------------------------------------------------------------------
   Inhalt
     1. Router aufbauen (alle Schnittstellen registrieren)
     2. handleApi(req, res): eine Anfrage an /api/… oder /media/… beantworten
        2a Startprüfung (fehlende Einstellungen → verständliche 503-Meldung)
        2b Entwickler-Zugangsschutz (Gate) – zweite Verteidigungslinie hinter der Middleware
        2c Schutz vor fremden Seiten (CSRF): eigene Kopfzeile X-SKP + gleiche Herkunft
        2d Anmeldung lesen, Route ausführen, Fehler einheitlich beantworten
     3. gateOk(req): prüft das Zugangs-Cookie (auch vom lokalen Server genutzt)

   Ablauf auf Vercel: Middleware (middleware.js) schützt alle Seiten →
   statische Dateien kommen vom CDN → /api/* und /media/* landen über
   vercel.json in api/index.js → handleApi().
   ===================================================================== */
import { createRouter, sendJson, sendError, securityHeaders, HttpError } from './lib/http.js';
import { config, configProblems } from './lib/config.js';
import { openDb } from './lib/db.js';
import { ensureSeed } from './lib/data/catalogService.js';
import { currentUser } from './lib/auth.js';
import { serveAsset } from './lib/assets.js';
import { registerAuth } from './api/auth.js';
import { registerPublic } from './api/public.js';
import { registerStaff } from './api/staff.js';
import { verifyGateToken, gateTokenFromCookieHeader } from '../shared/gate-token.js';

/* ---------------------------------------------------------------------
   1. Router
   --------------------------------------------------------------------- */
const router = createRouter();
registerAuth(router);
registerPublic(router);
registerStaff(router);
router.get('/api/status', async (req, res) => sendJson(res, 200, { ok: true, zeit: new Date().toISOString(), umgebung: config.stage }));

// Ohne Zugangs-Cookie erreichbar (sonst könnte man sich nicht anmelden)
const GATE_OPEN = new Set(['/api/zugang', '/api/status']);
// Vercel Blob meldet abgeschlossene Uploads ohne Browser-Kopfzeilen; die Route prüft die Signatur selbst
const CSRF_EXEMPT = new Set(['/api/intern/medien/blob-token']);

/* ---------------------------------------------------------------------
   3. Zugangs-Cookie prüfen
   --------------------------------------------------------------------- */
export async function gateOk(req) {
  if (!config.gate.active) return true;
  return verifyGateToken(config.gate.secret, gateTokenFromCookieHeader(req.headers.cookie));
}

/* ---------------------------------------------------------------------
   2. Anfrage beantworten
   --------------------------------------------------------------------- */
export async function handleApi(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const pathname = url.pathname;
  securityHeaders(res, { secure: config.secure, noindex: config.gate.active });
  try {
    // 2a Startprüfung
    const problems = configProblems();
    if (problems.length) throw new HttpError(503, 'Die Umgebung ist noch nicht vollständig eingerichtet.', { hinweis: problems.join(' '), code: 'einrichtung' });
    await openDb();
    await ensureSeed();

    // 2b Zugangsschutz
    if (!GATE_OPEN.has(pathname) && !(await gateOk(req))) throw new HttpError(401, 'Diese Umgebung ist durch ein Entwicklerpasswort geschützt.', { hinweis: 'Bitte die Seite neu laden und das Entwicklerpasswort eingeben.', code: 'zugang' });

    // 2c CSRF: Ändernde Aufrufe nur mit eigener Kopfzeile (fremde Formulare können sie nicht setzen) und aus derselben Herkunft
    if (!['GET', 'HEAD'].includes(req.method) && !CSRF_EXEMPT.has(pathname)) {
      const origin = req.headers.origin;
      let sameOrigin = true;
      try { if (origin) sameOrigin = new URL(origin).host === req.headers.host; } catch { sameOrigin = false; }
      if (req.headers['x-skp'] !== '1' || !sameOrigin) throw new HttpError(403, 'Die Anfrage wurde aus Sicherheitsgründen abgelehnt.', { hinweis: 'Bitte die Seite neu laden. Anfragen von fremden Seiten werden nicht angenommen.', code: 'herkunft' });
    }

    // 2d Ausführen
    const user = await currentUser(req);
    const media = /^\/media\/([a-z0-9]+)\/([a-z]+)$/.exec(pathname);
    if (media) {
      if (!['GET', 'HEAD'].includes(req.method)) throw new HttpError(405, 'Methode nicht erlaubt.', { code: 'methode' });
      await serveAsset(req, res, user, media[1], media[2]);
      return;
    }
    const m = router.match(req.method, pathname);
    if (!m) throw new HttpError(404, 'Diese Schnittstelle gibt es nicht.', { code: 'unbekannt' });
    if (m.wrongMethod) throw new HttpError(405, 'Diese Aktion ist hier nicht erlaubt.', { code: 'methode' });
    await m.route.handler(req, res, { user, params: m.params, query: url.searchParams });
  } catch (err) {
    if (!(err instanceof HttpError) || err.status >= 500) console.error(new Date().toISOString(), req.method, pathname, err);
    sendError(res, err);
  }
}
