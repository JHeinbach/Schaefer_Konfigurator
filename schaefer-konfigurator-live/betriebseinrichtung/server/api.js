/* =====================================================================
   SCHÄFER Konfigurator Live – Schnittstellen Kleiderspind (Startseite)
   ---------------------------------------------------------------------
   Inhalt
     1. Ist die KI eingerichtet?                      GET  /api/spind/ki
     2. Spind aus Zeichnung, Foto oder Text per KI    POST /api/spind/ki   { text?, bild?, werte? }
        – gedrosselt je Netzadresse (12 Auswertungen in 15 Minuten), Bild bis 3 MB (der Browser verkleinert vorher)
   Produktdaten über den Katalogdienst (server/lib/data/) – hier steht kein SQL.
   ===================================================================== */
import { sendJson, readJson, HttpError, fail } from '../../server/lib/http.js';
import { clientIp } from '../../server/lib/auth.js';
import { takeAttempt } from '../../server/lib/data/securityService.js';
import * as catalog from '../../server/lib/data/catalogService.js';
import { kiEingerichtet } from '../../server/lib/gemini.js';
import { spindAuswerten } from './ki.js';

const PRODUKT = 'kleiderspind-ba26';

export function registerSpind(r) {
  /* 1. Einrichtung */
  r.get('/api/spind/ki', async (req, res) => sendJson(res, 200, { ki: kiEingerichtet() }));

  /* 2. Auswerten */
  r.post('/api/spind/ki', async (req, res) => {
    const gesperrt = await takeAttempt([{ key: `spind-ki:${clientIp(req)}`, max: 12 }]);
    if (gesperrt) throw new HttpError(429, 'In kurzer Zeit wurden sehr viele Spinde per KI erstellt.', { hinweis: `Bitte ab ${gesperrt.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr erneut versuchen oder den Spind selbst zusammenstellen.`, code: 'gedrosselt' });
    const body = await readJson(req, 4.5 * 1024 * 1024);
    const p = await catalog.productRow(PRODUKT);
    const def = p && catalog.isLive(p) ? await catalog.publishedDefinition(p.id) : null;
    if (!def) fail(404, 'Der Kleiderspind ist gerade nicht verfügbar.', { code: 'nicht_veroeffentlicht' });
    sendJson(res, 200, await spindAuswerten(body, def));
  });
}
