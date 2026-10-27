/* =====================================================================
   SCHÄFER Konfigurator Live – Schnittstellen: smarte Helfer und Papierkorb (Mitarbeiterbereich)
   ---------------------------------------------------------------------
   Inhalt
     1. „Was ist zu tun“                 GET  /api/intern/aufgaben
     2. Schnellsuche (Befehlsleiste)     GET  /api/intern/suche?q=…
     3. Papierkorb (Verwaltung)          GET  /api/intern/papierkorb?suche=…
                                         POST /api/intern/papierkorb/:id/wiederherstellen

   Rechte wie in den Listen; Papierkorb wie Protokoll nur für die Verwaltung.
   Datenzugriff ausschließlich über server/lib/data/ – hier steht kein SQL.
   ===================================================================== */
import { sendJson } from '../lib/http.js';
import { requireStaff, requireArea } from '../lib/auth.js';
import { audit } from '../lib/data/system.js';
import { tasks } from '../lib/helfer.js';
import { search } from '../lib/data/taskService.js';
import * as trash from '../lib/data/trashService.js';

/** Bereich der Seite, nur wenn die Person dafür freigeschaltet ist @param {any} req @param {any} user */
const bereich = (req, user) => { const a = req.headers['x-bereich'] === 'rack' ? 'rack' : 'betrieb'; requireArea(user, a); return a; };

export function registerHelfer(r) {
  /* 1. Aufgaben */
  r.get('/api/intern/aufgaben', async (req, res, { user }) => {
    requireStaff(user);
    sendJson(res, 200, { items: await tasks(user, bereich(req, user)) });
  });

  /* 2. Schnellsuche */
  r.get('/api/intern/suche', async (req, res, { user, query }) => {
    requireStaff(user);
    const text = String(query.get('q') || '').trim();
    sendJson(res, 200, text.length < 2 ? { kunden: [], konfigurationen: [], produkte: [], team: [] } : await search(user, text, 6, bereich(req, user)));
  });

  /* 3. Papierkorb */
  r.get('/api/intern/papierkorb', async (req, res, { user, query }) => {
    requireStaff(user, 'protokoll');
    sendJson(res, 200, { items: await trash.list({ suche: query.get('suche') || '' }) });
  });
  r.post('/api/intern/papierkorb/:id/wiederherstellen', async (req, res, { user, params }) => {
    requireStaff(user, 'protokoll');
    const r2 = await trash.restore(Number(params.id), user.email);
    await audit(user.email, 'wiederhergestellt', `${r2.art} ${r2.objekt}`);
    sendJson(res, 200, { ok: true, ...r2 });
  });
}
