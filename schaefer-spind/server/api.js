/* =====================================================================
   Schnittstellen /api/… (alle öffentlich, es gibt keinen Admin-Bereich)
   ---------------------------------------------------------------------
   Inhalt
     1. Katalog, Produkt, SCHÄFER-Codes, Anfrage (gedrosselt)
     2. apiBeantworten(): Vorfilter, Schutz vor fremden Seiten (CSRF), Fehler einheitlich
   Grenzen: Inhalt je Aufruf Nummer 64 KB, Anfrage 4 MB (mit Bildern). Drosseln je Netz und 15 Minuten:
     nummer 200 · nummercode 60 · anfrage 6 · anfrage-tag 30 je 24 h · anfrage je E-Mail-Adresse 8
   ===================================================================== */
// Aufgerufen von: server/start.js (apiBeantworten für alle Pfade unter /api/).
import { createRouter, readJson, sendJson, sendError, fail, HttpError, securityHeaders } from './http.js';
import { einstellungen as E } from './einstellungen.js';
import { vorfilter, netzSchluessel } from './vorfilter.js';
import { drossel } from './drossel.js';
import * as produkt from './produkt.js';
import * as anfragen from './anfragen.js';
import { evaluate } from '../gemeinsam/engine.js';

const r = createRouter();
// Anschluss des Besuchers. Hinter einem Proxy (HINTER_PROXY=1) zählt der letzte Eintrag in X-Forwarded-For.
const ipVon = req => (E.proxy && String(req.headers['x-forwarded-for'] || '').split(',').at(-1).trim()) || req.socket.remoteAddress || '';
const netz = req => netzSchluessel(ipVon(req));

/* ---------- 1. Öffentlich ---------- */
r.get('/api/status', (req, res) => sendJson(res, 200, { ok: true }));
// Startseite: der Spind und die Beratungsnummer
r.get('/api/katalog', (req, res) => sendJson(res, 200, { produkte: produkt.katalog(), telefon: produkt.KONTAKT.telefon }));
// Produktdefinition für den Konfigurator
r.get('/api/produkt/:adresse', (req, res, { p }) => sendJson(res, 200, { produkt: produkt.produktFuer(p.adresse.toLowerCase().slice(0, 60)) }));
// SCHÄFER-Code zur aktuellen Auswahl. Die Werte rechnet der Server selbst nach (evaluate), der Browser liefert nur die Auswahl.
r.post('/api/nummer', async (req, res) => {
  drossel('nummer:' + netz(req), 200);
  const b = await readJson(req, 64 * 1024), def = produkt.daten(); if (b.produkt !== def.id) fail(404, 'Dieses Produkt ist nicht verfügbar.', { code: 'produkt_fehlt' });
  const ev = evaluate(def, Object.fromEntries(def.characteristics.map(c => [c.id, b.werte?.[c.id]]).filter(([, v]) => ['string', 'number'].includes(typeof v))));
  sendJson(res, 200, { nummer: produkt.nummerFuer(def, ev) });
});
// Auswahl zu einem eingegebenen Code (Code-Suche im Konfigurator)
r.get('/api/nummer/:nr', (req, res, { p }) => {
  drossel('nummercode:' + netz(req), 60);
  sendJson(res, 200, produkt.nummerSuchen(p.nr) || fail(404, 'Dieser Code ist nicht bekannt.', { code: 'code_unbekannt', hinweis: 'Bitte die Schreibweise prüfen.' }));
});
// Anfrage absenden: prüfen, ablegen, weitergeben (anfragen.js). Drei Drosseln: je Netz kurz und je Tag, je E-Mail-Adresse.
r.post('/api/anfrage', async (req, res) => {
  const b = await readJson(req, 4 * 1024 * 1024), n = netz(req);
  drossel('anfrage:' + n, 6); drossel('anfrage-tag:' + n, 30, 24 * 60); drossel('anfrage:' + String(b.kontakt?.email || '').trim().toLowerCase().slice(0, 160), 8);
  sendJson(res, 200, await anfragen.anlegen(b));
});

/* ---------- 2. Beantworten ---------- */
/** Beantwortet /api/…: Vorfilter, Herkunftsprüfung, Route. Fehler gehen einheitlich als JSON { fehler, hinweis, code } zurück. */
export async function apiBeantworten(req, res, url) {
  securityHeaders(res, { secure: E.sicher, noindex: true });
  try {
    const lesen = ['GET', 'HEAD'].includes(req.method);
    const s = vorfilter(ipVon(req), !lesen); if (s) { res.setHeader('Retry-After', String(s)); throw new HttpError(429, 'Gerade kommen sehr viele Anfragen von Ihrem Anschluss.', { code: 'zu_viele', hinweis: `Bitte in ${s} Sekunden erneut versuchen.` }); }
    // Ändernde Aufrufe nur von der eigenen Seite: eigene Kopfzeile X-SKP (setzt app/konfigurator/app.js; ein fremdes Formular kann das nicht) und gleiche Herkunft
    if (!lesen) {
      let eigen = req.headers['x-skp'] === '1' && req.headers['sec-fetch-site'] !== 'cross-site';
      try { if (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) eigen = false; } catch { eigen = false; }
      if (!eigen) throw new HttpError(403, 'Die Anfrage wurde aus Sicherheitsgründen abgelehnt.', { code: 'herkunft', hinweis: 'Bitte die Seite neu laden.' });
    }
    const m = r.match(req.method === 'HEAD' ? 'GET' : req.method, url.pathname);
    if (!m) throw new HttpError(404, 'Diese Schnittstelle gibt es nicht.', { code: 'unbekannt' });
    if (m.wrongMethod) throw new HttpError(405, 'Diese Aktion ist hier nicht erlaubt.', { code: 'methode' });
    await m.route.handler(req, res, { p: m.params, suche: url.searchParams });
  } catch (e) { sendError(res, e); }
}
