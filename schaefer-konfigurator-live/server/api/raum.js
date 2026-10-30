/* =====================================================================
   SCHÄFER Konfigurator Live – Schnittstellen Raumplaner (/raum)
   ---------------------------------------------------------------------
   Inhalt
     1. Ist die KI-Auswertung eingerichtet?     GET  /api/raum/ki
     2. Grundriss-Bild per KI auswerten          POST /api/raum/grundriss   { bild, breitePx, hoehePx }
        – gedrosselt je Netzadresse (12 Auswertungen in 15 Minuten), Bild bis 3 MB (der Browser verkleinert vorher)

   Raumprojekte selbst liegen (noch) auf dem Gerät; hier wird nichts gespeichert.
   Datenzugriff (Drossel) ausschließlich über server/lib/data/ – hier steht kein SQL.
   ===================================================================== */
import { sendJson, readJson, HttpError } from '../lib/http.js';
import { clientIp } from '../lib/auth.js';
import { config } from '../lib/config.js';
import { takeAttempt } from '../lib/data/securityService.js';
import { grundrissAuswerten } from '../lib/raum-ki.js';

export function registerRaum(r) {
  /* 1. Einrichtung */
  r.get('/api/raum/ki', async (req, res) => sendJson(res, 200, { ki: !!config.raumKi.key }));

  /* 2. Auswerten */
  r.post('/api/raum/grundriss', async (req, res) => {
    const gesperrt = await takeAttempt([{ key: `raum-ki:${clientIp(req)}`, max: 12 }]);
    if (gesperrt) throw new HttpError(429, 'Es wurden in kurzer Zeit sehr viele Grundrisse ausgewertet.', { hinweis: `Bitte ab ${gesperrt.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr erneut versuchen oder den Raum selbst nachzeichnen.`, code: 'gedrosselt' });
    const body = await readJson(req, 4.5 * 1024 * 1024);
    sendJson(res, 200, await grundrissAuswerten(body));
  });
}
