/* =====================================================================
   SCHÄFER Konfigurator Live – Schnittstellen: Zusammenarbeit in Echtzeit
   ---------------------------------------------------------------------
   Inhalt
     1. Änderungsstand für Listen            GET  /api/live/stand
        (Mitarbeiterbereich, Kundenportal, „Meine Konfigurationen“ laden nur neu, wenn sich etwas geändert hat)
     2. Eine Konfiguration gemeinsam offen   GET  /api/live/vorgang/:id?rev=…&sitzung=…&ort=…
        Herzschlag + wer ist gerade dabei + aktueller Stand (Werte nur, wenn sich die Revision geändert hat)
     3. Änderung senden                      POST /api/live/vorgang/:id   { set, unset, menge, titel, thumb, sitzung }
        Nur geänderte Merkmale; der Server legt sie auf den aktuellen Stand, rechnet Preise/Regeln neu
        und speichert atomar (save_quote_atomic). Antwort: neuer Stand für alle.
     4. Tab geschlossen                      POST /api/live/vorgang/:id/verlassen { sitzung }

   Warum Nachfragen statt Dauerverbindung? Die Live-Umgebung läuft auf Vercel-Funktionen ohne
   WebSocket; kurze Abfragen funktionieren überall (Firmennetz, Mobilfunk, Proxy) und überstehen
   Verbindungsabbrüche ohne Sonderfälle. Der Browser fragt im Sekundentakt, solange jemand
   gemeinsam arbeitet, sonst seltener, und pausiert in Hintergrund-Tabs.
   Rechte: wie beim Öffnen (quoteService.loadForUser) – Kunden nur eigene, freigegebene; Mitarbeiter
   nur sichtbare. Datenzugriff ausschließlich über server/lib/data/ – hier steht kein SQL.
   ===================================================================== */
import { readJson, sendJson, fail } from '../lib/http.js';
import * as quotes from '../lib/data/quoteService.js';
import * as live from '../lib/data/liveService.js';
import { can } from '../lib/permissions.js';

/** Angemeldet als Kunde oder als Mitarbeiter mit Zugriff auf Konfigurationen */
function requireParticipant(user) {
  if (!user || (user.kind !== 'kunde' && user.kind !== 'staff')) fail(401, 'Bitte zuerst anmelden.', { hinweis: 'Gemeinsames Bearbeiten funktioniert mit einem Kundenkonto oder im Mitarbeiterbereich.', code: 'nicht_angemeldet' });
  if (user.kind === 'staff' && !can(user, 'konfigurationen')) fail(403, 'Ihre Rolle darf keine Konfigurationen bearbeiten.', { hinweis: 'Bitte die Verwaltung, Ihre Rolle anzupassen.', code: 'keine_berechtigung' });
}
const place = v => (['konfigurator', 'intern', 'portal'].includes(v) ? v : 'konfigurator');

export function registerLive(r) {
  /* 1. Änderungsstand für Listen */
  r.get('/api/live/stand', async (req, res, { user }) => {
    if (!user || (user.kind !== 'kunde' && user.kind !== 'staff')) { sendJson(res, 200, { marke: '' }); return; }
    sendJson(res, 200, { marke: await live.marker(user) });
  });

  /* 2. Gemeinsam offen: Herzschlag + Stand */
  r.get('/api/live/vorgang/:id', async (req, res, { user, params, query }) => {
    requireParticipant(user);
    const c = await quotes.loadForUser(user, params.id);
    const anwesend = await live.heartbeat(c, user, String(query.get('sitzung') || ''), place(query.get('ort')));
    const known = Number(query.get('rev'));
    sendJson(res, 200, { ...quotes.liveState(c, user, { withValues: known !== c.version }), anwesend });
  });

  /* 3. Änderung senden */
  r.post('/api/live/vorgang/:id', async (req, res, { user, params }) => {
    requireParticipant(user);
    const c = await quotes.loadForUser(user, params.id);
    const b = await readJson(req, 600 * 1024);
    const saved = await quotes.applyLivePatch(c, b, user);
    const anwesend = await live.heartbeat(saved, user, String(b.sitzung || ''), place(b.ort));
    sendJson(res, 200, { ...quotes.liveState(saved, user), anwesend });
  });

  /* 4. Tab geschlossen */
  r.post('/api/live/vorgang/:id/verlassen', async (req, res, { user, params }) => {
    requireParticipant(user);
    const c = await quotes.loadForUser(user, params.id);
    const b = await readJson(req, 1024);
    await live.leave(c, String(b.sitzung || ''));
    sendJson(res, 200, { ok: true });
  });
}
