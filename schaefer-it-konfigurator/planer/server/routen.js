/* =====================================================================
   IT-Planer – Server: Seite, Dateien und Schnittstellen unter /api/planer/…
   ---------------------------------------------------------------------
   planerDatei(req, res, pfad, opt)   /planer/… und /werkzeug/bau/… als Dateien (server/start.js)
   planerRouten(r, hilfe)             Schnittstellen beim Router von server/api.js anmelden
     öffentlich:  GET /api/planer/produkte   alle Produktdefinitionen ohne Preise
     angemeldet:  je Sachgebiet in eigenen Dateien (projekte.js, preise.js, ki.js, freigabe.js); angemeldet(recht) prüft Sitzung, Zwei-Faktor und Rolle
   ===================================================================== */
import path from 'node:path';
import { serveStatic, sendJson, fail } from '../../server/http.js';
import { einstellungen as E, ROOT } from '../../server/einstellungen.js';
import { katalog, produktFuer } from '../../server/produkte.js';
import * as konten from '../../server/konten.js';
import { projekteRouten } from './projekte.js';
import { preiseRouten } from './preise.js';
import { freigabeRouten } from './freigabe.js';
import { kiRouten } from './ki.js';

const ORDNER = [['/planer/', path.join(ROOT, 'planer')], ['/werkzeug/bau/', path.join(ROOT, 'werkzeug', 'bau')]];
/** Nur Dateien der Oberfläche: Servermodule, HTML und alles außerhalb bleiben unsichtbar. Rückgabe: true, wenn beantwortet */
export function planerDatei(req, res, pfad) {
  if (pfad.startsWith('/planer/server/') || !/\.(js|css|json|svg|png|webp|jpg|woff2|txt)$/.test(pfad)) return false;
  const o = ORDNER.find(([vor]) => pfad.startsWith(vor));
  return !!o && serveStatic(req, res, o[1], pfad.slice(o[0].length - 1), { secure: E.sicher });
}

export function planerRouten(r, hilfe) {
  /** Route nur für Angemeldete: Cookie, Schlüssel des Fensters (X-Admin) und Zwei-Faktor, wie im Admin-Bereich. recht null = jedes Konto */
  const angemeldet = recht => (methode, pfad, tun) => r[methode]('/api/planer' + pfad, async (req, res, o) => {
    const ich = await konten.wer(req, { tab: true });
    if (!ich) fail(401, 'Bitte anmelden.', { code: 'anmelden' });
    if (!ich.totp) fail(403, 'Bitte zuerst im Admin-Bereich die Zwei-Faktor-Anmeldung einrichten.', { code: 'zweifaktor_noetig' });
    if (recht && !konten.darf(ich, recht)) fail(403, 'Dafür fehlt Ihrem Konto die Berechtigung.', { code: 'recht' });
    const a = await tun({ req, res, ich, wer: ich.email, ...o });
    if (!res.headersSent) sendJson(res, 200, a ?? {});
  });
  r.get('/api/planer/produkte', async (req, res) => {
    const l = await katalog(), produkte = await Promise.all(l.map(p => produktFuer(p.adresse || p.id)));
    sendJson(res, 200, { produkte: produkte.filter(p => p.bereich === 'it') });
  });
  angemeldet(null)('get', '/ich', ({ ich }) => ({ konto: konten.oeffentlich(ich) }));
  const h = { ...hilfe, angemeldet };
  projekteRouten(r, h); preiseRouten(r, h); freigabeRouten(r, h); kiRouten(r, h);
}
