/* =====================================================================
   SCHÄFER Konfigurator Live – Anfrageverarbeitung (gemeinsam für lokal und Vercel)
   ---------------------------------------------------------------------
   Inhalt
     1. Router aufbauen (alle Schnittstellen registrieren)
     2. handleApi(req, res): eine Anfrage an /api/… oder /media/… beantworten
        2a Startprüfung (fehlende Einstellungen → verständliche 503-Meldung);
           Vorfilter gegen Anfragefluten je Netzadresse, im Speicher und VOR jeder Datenbank (server/lib/vorfilter.js)
        2b Entwickler-Zugangsschutz (Gate) – zweite Verteidigungslinie hinter der Middleware.
           Signatur und Ablauf werden VOR jedem Datenbankzugriff geprüft: Anfragen ohne gültigen
           Zugang kosten die Datenbank nichts (Schutz der Verfügbarkeit bei Angriffen).
        2c Schutz vor fremden Seiten (CSRF): eigene Kopfzeile X-SKP + gleiche Herkunft (Origin bzw. Sec-Fetch-Site)
        2d Anmeldung lesen, Route ausführen, Fehler einheitlich beantworten
           (Rack-Bereich /rack: server/lib/rack.js, nur für angemeldete Mitarbeiter)
     3. gateOk(req): prüft das Zugangs-Cookie (auch vom lokalen Server genutzt);
        Zugänge über Einmal-Codes zusätzlich gegen die Datenbank (widerrufen?)

   Ablauf auf Vercel: Middleware (middleware.js) schützt alle Seiten →
   statische Dateien kommen vom CDN → /api/* und /media/* landen über
   vercel.json in api/index.js → handleApi().
   ===================================================================== */
import { createRouter, sendJson, sendError, securityHeaders, HttpError } from './lib/http.js';
import { config, configProblems } from './lib/config.js';
import { openDb, dbUnavailable } from './lib/db.js';
import { ensureSeed } from './lib/data/catalogService.js';
import { currentUser, clientIp } from './lib/auth.js';
import { vorfilter } from './lib/vorfilter.js';
import { leeren as kurzspeicherLeeren } from './lib/kurzspeicher.js';
import { serveAsset } from './lib/assets.js';
import { isRackPath, serveRack } from './lib/rack.js';
import { registerAuth } from './api/auth.js';
import { registerPublic } from './api/public.js';
import { registerStaff } from './api/staff.js';
import { registerHelfer } from './api/helfer.js';
import { registerEntwuerfe } from './api/entwuerfe.js';
import { registerRaum } from './api/raum.js';
import { registerSpind } from '../betriebseinrichtung/server/api.js';
import { registerVertrieb } from '../betriebseinrichtung/server/vertrieb.js';
import { registerPim } from './api/pim.js';
import { engineAktualisieren, ensureStartdaten } from './lib/data/pimService.js';
import { readGateToken, gateTokenFromCookieHeader, GATE_COOKIE_SECURE, GATE_COOKIE_LOCAL } from '../shared/gate-token.js';
import { codeStillValid } from './lib/access-codes.js';

/* ---------------------------------------------------------------------
   1. Router
   --------------------------------------------------------------------- */
const router = createRouter();
registerAuth(router);
registerPublic(router);
registerStaff(router);
registerHelfer(router);
registerRaum(router);
registerSpind(router);
registerVertrieb(router);
registerPim(router);
registerEntwuerfe(router);
// Erreichbarkeit ohne Datenbankzugriff (für Überwachung; Anfragen ohne Zugang belasten so nie die Datenbank)
const statusRoute = (req, res) => sendJson(res, 200, { ok: true, zeit: new Date().toISOString(), umgebung: config.stage });

// Ohne Zugangs-Cookie erreichbar (sonst könnte man sich nicht anmelden)
const GATE_OPEN = new Set(['/api/zugang', '/api/zugang/status', '/api/status']);
// Vercel Blob meldet abgeschlossene Uploads ohne Browser-Kopfzeilen; die Route prüft die Signatur selbst
const CSRF_EXEMPT = new Set(['/api/intern/medien/blob-token']);

/* ---------------------------------------------------------------------
   3. Zugangs-Cookie prüfen
   --------------------------------------------------------------------- */
export async function gateOk(req) { return (await gateCheck(req)).ok; }
/** { ok, grund: 'fehlt' | 'ungueltig' | 'abgelaufen' | 'widerrufen' } */
async function gateCheck(req) {
  const t = await gateToken(req);
  if (!t.ok || !t.codeId) return t;
  await openDb();
  return (await codeStillValid(t.codeId)) ? t : { ok: false, grund: 'widerrufen' };
}
/** Nur Signatur und Ablauf (ohne Datenbank); codeId gesetzt, wenn der Zugang aus einem Einmal-Code stammt */
async function gateToken(req) {
  if (!config.gate.active) return { ok: true, codeId: null };
  const raw = gateTokenFromCookieHeader(req.headers.cookie);
  if (!raw) return { ok: false, grund: 'fehlt' };
  const t = await readGateToken(config.gate.secret, raw, config.gate.days);
  if (!t) return { ok: false, grund: 'ungueltig' };
  if (t.abgelaufen) return { ok: false, grund: 'abgelaufen' };
  return { ok: true, codeId: t.codeId };
}
/** Unbrauchbares Zugangs-Cookie löschen. Wichtig bei widerrufenen Einmal-Codes: Die Middleware prüft nur
    die Signatur und ließe die Seite weiter durch – ohne Cookie zeigt sie beim Neuladen die Zugangsseite
    (sonst Endlosschleife „Schnittstelle 401 → neu laden“). Kurzlebiger Hinweis-Cookie für die Zugangsseite. */
function clearGateCookie(res, grund) {
  const attrs = `Path=/; SameSite=Lax${config.secure ? '; Secure' : ''}`;
  const out = [`${config.secure ? GATE_COOKIE_SECURE : GATE_COOKIE_LOCAL}=; ${attrs}; HttpOnly; Max-Age=0`];
  if (grund === 'widerrufen') out.push(`skl_zugang_info=beendet; ${attrs}; Max-Age=600`);
  res.setHeader('Set-Cookie', out);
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
    if (pathname === '/api/status' && ['GET', 'HEAD'].includes(req.method)) { statusRoute(req, res); return; }
    // Vorfilter: Fluten aus einer Adresse kosten die Datenbank nichts (abschaltbar nur für automatische Tests)
    if (process.env.VORFILTER_AUS !== '1') {
      const warten = vorfilter(clientIp(req), !['GET', 'HEAD'].includes(req.method));
      if (warten) { res.setHeader('Retry-After', String(warten)); throw new HttpError(429, 'Gerade kommen sehr viele Anfragen von Ihrem Anschluss.', { hinweis: `Bitte in ${warten} Sekunden erneut versuchen.`, code: 'zu_viele' }); }
    }

    // 2b Zugangsschutz: zuerst ohne Datenbank (Signatur/Ablauf), erst danach Datenbank öffnen
    const open = GATE_OPEN.has(pathname);
    const pre = open ? { ok: true, codeId: null } : await gateToken(req);
    if (!pre.ok) gateDenied(res, pre.grund);
    await openDb();
    await ensureSeed();
    await ensureStartdaten();
    await engineAktualisieren();
    const gate = pre.codeId ? await gateCheck(req) : pre;
    if (!gate.ok) gateDenied(res, gate.grund);

    // 2c CSRF: Ändernde Aufrufe nur mit eigener Kopfzeile (fremde Formulare können sie nicht setzen) und aus derselben Herkunft
    if (!['GET', 'HEAD'].includes(req.method) && !CSRF_EXEMPT.has(pathname)) {
      const origin = req.headers.origin;
      let sameOrigin = true;
      try { if (origin) sameOrigin = new URL(origin).host === req.headers.host; } catch { sameOrigin = false; }
      // Ohne Origin-Kopfzeile: moderne Browser melden über Sec-Fetch-Site, ob die Anfrage von einer fremden Seite kommt
      if (!origin && req.headers['sec-fetch-site'] === 'cross-site') sameOrigin = false;
      if (req.headers['x-skp'] !== '1' || !sameOrigin) throw new HttpError(403, 'Die Anfrage wurde aus Sicherheitsgründen abgelehnt.', { hinweis: 'Bitte die Seite neu laden. Anfragen von fremden Seiten werden nicht angenommen.', code: 'herkunft' });
    }

    // 2d Ausführen
    const user = await currentUser(req);
    if (isRackPath(pathname)) { await serveRack(req, res, user, pathname, { secure: config.secure }); return; }
    const media =/^\/media\/([a-z0-9]+)\/([a-z]+)$/.exec(pathname);
    if (media) {
      if (!['GET', 'HEAD'].includes(req.method)) throw new HttpError(405, 'Methode nicht erlaubt.', { code: 'methode' });
      await serveAsset(req, res, user, media[1], media[2]);
      return;
    }
    const m = router.match(req.method, pathname);
    if (!m) throw new HttpError(404, 'Diese Schnittstelle gibt es nicht.', { code: 'unbekannt' });
    if (m.wrongMethod) throw new HttpError(405, 'Diese Aktion ist hier nicht erlaubt.', { code: 'methode' });
    // Ändert ein Mitarbeiter etwas (Produkt veröffentlichen, Status, Kundensicht …), sehen Gäste es sofort: Kurzspeicher leeren
    if (user?.kind === 'staff' && !['GET', 'HEAD'].includes(req.method)) kurzspeicherLeeren();
    await m.route.handler(req, res, { user, params: m.params, query: url.searchParams });
    if (user?.kind === 'staff' && !['GET', 'HEAD'].includes(req.method)) kurzspeicherLeeren();
  } catch (err) {
    const e = dbUnavailable(err) ? new HttpError(503, 'Der Dienst ist gerade stark ausgelastet oder kurz nicht erreichbar.', { hinweis: 'Bitte in einer Minute erneut versuchen. Ihre bisherigen Eingaben bleiben im Browser erhalten.', code: 'nicht_verfuegbar' }) : err;
    if (!(err instanceof HttpError) || err.status >= 500) console.error(new Date().toISOString(), req.method, pathname, err);
    if (e !== err && !res.headersSent) res.setHeader('Retry-After', '30');
    sendError(res, e);
  }
}
/** Zugang verweigern (und ein unbrauchbares Cookie löschen) */
function gateDenied(res, grund) {
  if (grund !== 'fehlt') clearGateCookie(res, grund);
  throw new HttpError(401, 'Diese Umgebung ist durch ein Entwicklerpasswort geschützt.', { hinweis: 'Bitte die Seite neu laden und das Entwicklerpasswort eingeben.', code: 'zugang' });
}
