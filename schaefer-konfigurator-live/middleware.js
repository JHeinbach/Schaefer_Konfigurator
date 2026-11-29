/* =====================================================================
   SCHÄFER Konfigurator Live – Vercel Routing Middleware: Entwickler-Zugangsschutz
   ---------------------------------------------------------------------
   Inhalt
     1. Welche Adressen geschützt sind (matcher)
     2. Ablauf je Anfrage
        • Schutz abgeschaltet (ZUGANG_AKTIV=0)          → normal weiter
        • Schutz nicht eingerichtet (Variablen fehlen)  → 503 mit Erklärung („fail closed“)
        • gültiges Zugangs-Cookie                       → weiter (+ noindex)
          (Passwort-Zugang höchstens ZUGANG_TAGE, Standard 3 Tage – danach Passwort erneut eingeben)
        • sonst Seitenaufruf                            → Zugangsseite anzeigen (Adresse bleibt)
        • sonst Datei/Schnittstelle                     → 401

   Die Middleware läuft VOR dem CDN-Cache auf jedem Aufruf. Zusätzlich prüft
   server/app.js das Cookie bei jeder Schnittstelle (zweite Verteidigungslinie).
   ===================================================================== */
import { next, rewrite } from '@vercel/functions';
import { verifyGateToken, gateTokenFromCookieHeader, gateDays, GATE_MIN_KEY } from './shared/gate-token.js';

/* 1. Alles außer Zugangsseite, Anmelde-Schnittstelle, Status und der signierten Upload-Bestätigung von Vercel Blob */
export const config = { matcher: ['/((?!zugang|api/zugang|api/status|api/intern/medien/blob-token|favicon\\.ico).*)'] };

const NOINDEX = { 'X-Robots-Tag': 'noindex, nofollow' };

/* 2. Ablauf */
export default async function middleware(request) {
  const env = process.env;
  // Gleiche Auslegung wie server/lib/config.js: nur ausdrückliches „0/nein/false/aus“ schaltet ab
  if (/^(0|nein|false|aus)$/i.test(String(env.ZUGANG_AKTIV || '').trim())) return next();
  const secret = env.ZUGANG_SCHLUESSEL || '';
  if (!env.ZUGANG_PASSWORT || secret.length < GATE_MIN_KEY) {
    return new Response(`Zugangsschutz nicht eingerichtet: Bitte in Vercel ZUGANG_PASSWORT und ZUGANG_SCHLUESSEL (mind. ${GATE_MIN_KEY} Zeichen) setzen und neu veröffentlichen.`, { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8', ...NOINDEX } });
  }
  if (await verifyGateToken(secret, gateTokenFromCookieHeader(request.headers.get('cookie')), gateDays(env.ZUGANG_TAGE))) return next({ headers: NOINDEX });
  const url = new URL(request.url);
  // Seitenaufruf = HTML erwartet, keine Schnittstelle/Datei. Ziel „/zugang“ (mit cleanUrls liefert Vercel zugang.html unter dieser Adresse)
  const isPage = (request.headers.get('accept') || '').includes('text/html') && !/^\/(api|media)\//.test(url.pathname) && !/\.[a-z0-9]+$/i.test(url.pathname.replace(/\.html$/, ''));
  if (isPage && request.method === 'GET') return rewrite(new URL('/zugang', request.url), { headers: NOINDEX });
  return new Response(JSON.stringify({ fehler: 'Diese Umgebung ist durch ein Entwicklerpasswort geschützt.', hinweis: 'Bitte die Seite neu laden und das Entwicklerpasswort eingeben.', code: 'zugang' }), { status: 401, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...NOINDEX } });
}
