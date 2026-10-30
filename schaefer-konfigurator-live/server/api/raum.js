/* =====================================================================
   SCHÄFER Konfigurator Live – Schnittstellen Raumplaner (/raum)
   ---------------------------------------------------------------------
   Inhalt
     1. Ist die KI-Auswertung eingerichtet?     GET  /api/raum/ki
     2. Grundriss-Bild per KI auswerten          POST /api/raum/grundriss   { bild, breitePx, hoehePx }
        – gedrosselt je Netzadresse (12 Auswertungen in 15 Minuten), Bild bis 3 MB (der Browser verkleinert vorher)
     3. Raumprojekte im Konto (Kunde: eigene; Mitarbeiter Betriebseinrichtungen: wie bei Konfigurationen)
        GET /api/raum/projekte · GET/PUT/DELETE /api/raum/projekte/:id · POST /api/raum/projekte
        PUT mit { version }: hat inzwischen jemand anderes gespeichert, kommt 409 „veraltet“ – nichts wird überschrieben
     4. Raumanfrage                              POST /api/raum/anfrage
        Kunde/Gast: je Spindart ein übermittelter Vorgang + E-Mails; Mitarbeiter: Vorgänge als Entwurf
     5. Raumprojekt zu einem Vorgang (Mitarbeiterbereich)   GET /api/raum/zu-vorgang/:nr

   Datenzugriff (Raumprojekte, Drossel) ausschließlich über server/lib/data/ – hier steht kein SQL.
   ===================================================================== */
import { sendJson, readJson, HttpError, fail } from '../lib/http.js';
import { clientIp, requireStaff, requireArea } from '../lib/auth.js';
import { config } from '../lib/config.js';
import { takeAttempt } from '../lib/data/securityService.js';
import { withActor } from '../lib/data/trashService.js';
import { audit } from '../lib/data/system.js';
import * as rooms from '../lib/data/roomService.js';
import { grundrissAuswerten } from '../lib/raum-ki.js';
import { raumAnfrage } from '../lib/raum-anfrage.js';

const clip = (v, n) => String(v ?? '').trim().slice(0, n);
const validEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e || '').trim());
/** Angemeldet als Kunde oder als Mitarbeiter mit Bereich Betriebseinrichtungen */
function konto(user) {
  if (!user) fail(401, 'Zum Speichern im Konto bitte anmelden.', { hinweis: 'Ohne Anmeldung bleibt die Raumplanung in diesem Browser gespeichert.', code: 'nicht_angemeldet' });
  if (user.kind === 'staff') { requireStaff(user, 'konfigurationen'); requireArea(user, 'betrieb'); }
  return user;
}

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

  /* 3. Raumprojekte */
  r.get('/api/raum/projekte', async (req, res, { user }) => {
    sendJson(res, 200, { items: await rooms.liste(konto(user)) });
  });
  r.get('/api/raum/projekte/:id', async (req, res, { user, params }) => {
    sendJson(res, 200, { item: await rooms.laden(konto(user), params.id) });
  });
  r.post('/api/raum/projekte', async (req, res, { user }) => {
    const b = await readJson(req, 2.5 * 1024 * 1024);
    sendJson(res, 200, { item: await rooms.anlegen(konto(user), { name: b.name, daten: b.daten }) });
  });
  r.put('/api/raum/projekte/:id', async (req, res, { user, params }) => {
    const b = await readJson(req, 2.5 * 1024 * 1024);
    const p = await rooms.speichern(konto(user), params.id, { version: b.version, name: b.name, daten: b.daten });
    sendJson(res, 200, { item: { id: p.id, version: p.version, geaendert: p.geaendert } });
  });
  r.del('/api/raum/projekte/:id', async (req, res, { user, params }) => {
    const u = konto(user);
    const x = await withActor(u.kind === 'kunde' ? `Kunde ${u.email}` : u.email, () => rooms.loeschen(u, params.id));   // landet im Papierkorb
    if (u.kind === 'staff') await audit(u.email, 'raumprojekt-geloescht', x.name);
    sendJson(res, 200, { ok: true });
  });

  /* 4. Anfrage */
  r.post('/api/raum/anfrage', async (req, res, { user }) => {
    const b = await readJson(req, 3 * 1024 * 1024);
    if (b.website) fail(400, 'Anfrage abgelehnt.', { code: 'spam' });     // Honigtopf-Feld
    if (user) konto(user);
    let kontakt = null;
    if (!user) {
      const k = b.kontakt || {};
      if (!clip(k.name, 120) || !validEmail(k.email)) fail(400, 'Bitte Ihren Namen und eine gültige E-Mail-Adresse angeben.', { hinweis: 'Wir brauchen beides, um Ihnen antworten zu können.', code: 'kontakt_fehlt' });
      if (!b.einwilligung) fail(400, 'Bitte stimmen Sie der Verarbeitung Ihrer Angaben zu.', { code: 'einwilligung' });
      kontakt = { name: clip(k.name, 120), unternehmen: clip(k.unternehmen, 160), email: clip(k.email, 160).toLowerCase(), telefon: clip(k.telefon, 60), plz: clip(k.plz, 10), ort: clip(k.ort, 80) };
    }
    const gesperrt = await takeAttempt([{ key: `raum-anfrage:${clientIp(req)}`, max: 6 }]);
    if (gesperrt) fail(429, 'Es wurden in kurzer Zeit viele Anfragen gesendet.', { hinweis: 'Bitte in einer Viertelstunde erneut versuchen oder den Vertrieb anrufen.', code: 'gedrosselt' });
    const ergebnis = await raumAnfrage({ user, req, projektId: user ? clip(b.projektId, 40) || undefined : undefined, name: clip(b.name, 120), daten: b.daten,
      varianteId: clip(b.variante, 40), kommentar: clip(b.kommentar, 1500), kontakt, bild: typeof b.bild === 'string' ? b.bild : null });
    sendJson(res, 200, ergebnis);
  });

  /* 5. Raumprojekt zu einem Vorgang */
  r.get('/api/raum/zu-vorgang/:nr', async (req, res, { user, params }) => {
    requireStaff(user, 'konfigurationen');
    sendJson(res, 200, { item: await rooms.zuVorgang(user, params.nr) });
  });
}
