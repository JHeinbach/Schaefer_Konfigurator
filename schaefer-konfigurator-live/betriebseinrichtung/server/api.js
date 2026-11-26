/* =====================================================================
   Konfigurator Betriebseinrichtung – Schnittstellen Kleiderspind (Startseite)
   ---------------------------------------------------------------------
   Inhalt
     1. Darf dieser Besucher die KI nutzen?          GET  /api/spind/ki   → { ki: true|false }
     2. Spind aus Zeichnung, Foto oder Text per KI    POST /api/spind/ki   { modus, text?, bild?, werte?, innen? }
   Die KI kostet bei jedem Aufruf Geld (Gemini). Deshalb nur für den Vertrieb – freigeschaltete Vertriebsansicht (Entwicklerpasswort,
   vertrieb.js) oder angemeldete Mitarbeiter –, dazu drei Grenzen
   je 15 Minuten, atomar in der Datenbank gezählt: je Person 30, je Netzadresse 12, insgesamt 200 (Kostendeckel
   auch bei gestohlenem Konto). Bild bis 3 MB (der Browser verkleinert vorher), Anfrage höchstens 4,5 MB.
   Produktdaten über den Katalogdienst (server/lib/data/) – hier steht kein SQL.
   ===================================================================== */
import { sendJson, readJson, HttpError, fail } from '../../server/lib/http.js';
import { clientIp } from '../../server/lib/auth.js';
import { vertriebAktiv } from './vertrieb.js';
import { takeAttempt } from '../../server/lib/data/securityService.js';
import * as catalog from '../../server/lib/data/catalogService.js';
import { kiEingerichtet } from '../../server/lib/gemini.js';
import { spindAuswerten } from './ki.js';

const PRODUKT = 'kleiderspind-ba26';
const GRENZEN = { person: 30, adresse: 12, alle: 200 };

export function registerSpind(r) {
  /* 1. Verfügbar? (Kunden und Gäste: nein – die Oberfläche blendet die KI dann aus) */
  const darf = (/** @type {any} */ req, /** @type {any} */ user) => user?.kind === 'staff' || vertriebAktiv(req);
  r.get('/api/spind/ki', async (req, res, { user }) => sendJson(res, 200, { ki: kiEingerichtet() && darf(req, user) }));

  /* 2. Auswerten */
  r.post('/api/spind/ki', async (req, res, { user }) => {
    if (!darf(req, user)) fail(401, 'Die KI gibt es nur in der Vertriebsansicht.', { hinweis: 'Bitte die Vertriebsansicht mit dem Passwort freischalten.', code: 'nur_vertrieb' });
    const gesperrt = await takeAttempt([...(user?.kind === 'staff' ? [{ key: `spind-ki:person:${user.id}`, max: GRENZEN.person }] : []), { key: `spind-ki:${clientIp(req)}`, max: GRENZEN.adresse }, { key: 'spind-ki:alle', max: GRENZEN.alle }]);
    if (gesperrt) throw new HttpError(429, 'In kurzer Zeit wurden sehr viele Spinde per KI erstellt.', { hinweis: `Bitte ab ${gesperrt.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' })} Uhr erneut versuchen oder den Spind selbst zusammenstellen.`, code: 'gedrosselt' });
    const body = await readJson(req, 4.5 * 1024 * 1024);
    const p = await catalog.productRow(PRODUKT);
    const def = p && catalog.isLive(p) ? await catalog.publishedDefinition(p.id) : null;
    if (!def) fail(404, 'Der Kleiderspind ist gerade nicht verfügbar.', { code: 'nicht_veroeffentlicht' });
    sendJson(res, 200, await spindAuswerten(body, def));
  });
}
