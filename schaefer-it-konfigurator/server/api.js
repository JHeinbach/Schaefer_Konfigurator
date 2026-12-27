/* =====================================================================
   Schnittstellen /api/…
   ---------------------------------------------------------------------
   Inhalt
     1. Öffentlich: Katalog, Produkt, Codes, Warenkorb, Anfrage (gedrosselt)
     2. Admin: Anmeldung, Produkte und Pakete, Anfragen, Team – alles außer der Anmeldung nur mit Sitzung und passendem Recht der Rolle
     3. apiBeantworten(): Vorfilter, Schutz vor fremden Seiten (CSRF), Fehler einheitlich
   ===================================================================== */
/* Aufgerufen von: server/start.js (apiBeantworten für alle Pfade unter /api/).
   Grenzen auf einen Blick (überschritten → 413 bei Größe, 429 bei Drossel):
     Größe des Inhalts je Aufruf (readJson/readBody, in Byte): Zugang 4 KB, Nummer 64 KB, Warenkorb 2,5 MB, Anfrage 4 MB (mit Bildern),
       Admin meist 8–64 KB, Dateiliste 256 KB, Datei im Browser ändern 5 MB, Upload-Teil 4 MB (TEIL).
     Drosseln je Netz (IPv4-Adresse bzw. IPv6-/64) und Zeitfenster 15 min, falls nicht anders angegeben:
       nummer 200 · nummercode 60 · korb-anlegen 20 · korb-oeffnen/-speichern 120 · korb-fehl 30 (falsche Schlüssel)
       anfrage 6 · anfrage-tag 30 je 24 h · anfrage je E-Mail-Adresse 8 · einladung 30 · mail (je Admin) 30
     Weitere Drosseln: server/konten.js (Anmeldung, Codes), zugang.js; Vorfilter je Sekunde: server/vorfilter.js.
   Höhere Werte lassen echten Nutzern mehr Luft, aber auch Angreifern. Keiner davon ist über .env einstellbar. */
import { createRouter, readJson, readBody, sendJson, sendError, sendFile, MIME, fail, HttpError, securityHeaders } from './http.js';
import { einstellungen as E } from './einstellungen.js';
import { vorfilter, netzSchluessel } from './vorfilter.js';
import * as teile from './teile.js';
import * as produkte from './produkte.js';
import * as ablage from './ablage.js';
import * as anfragen from './anfragen.js';
import * as warenkorb from './warenkorb.js';
import * as konten from './konten.js';
import { zugangPruefen, zugangAendern } from './zugang.js';
import { bereiche, bereicheSetzen } from './bereiche.js';
import { mailStand, mailSpeichern, testmail } from './mail.js';
import { q } from './db.js';
import { evaluate } from '../gemeinsam/engine.js';
import { MAX } from '../gemeinsam/paket.js';
import { kiAnleitung } from './ki-anleitung.js';
import { planerRouten } from '../planer/server/routen.js';

// Router aus http.js: r.get/post/put/del(pfad, handler); :name im Pfad wird zu p.name
const r = createRouter();
// Anschluss des Besuchers. Hinter einem Proxy (HINTER_PROXY=1, Vercel) zählt der letzte Eintrag in X-Forwarded-For: den hat der
// eigene Proxy angehängt; frühere Einträge kann der Besucher selbst fälschen. Ohne Proxy gilt die Adresse der Verbindung.
const ipVon = req => (E.proxy && String(req.headers['x-forwarded-for'] || '').split(',').at(-1).trim()) || req.socket.remoteAddress || '';
// Für Drosseln: IPv6 als ganzes /64-Netz (wie der Vorfilter) – sonst könnte ein Anschluss mit jeder seiner vielen Adressen neu zählen
const netz = req => netzSchluessel(ipVon(req));

/* ---------- 1. Öffentlich ---------- */
// Lebenszeichen für Überwachung und Vercel: fragt die Datenbank, damit ein Ausfall auffällt
r.get('/api/status', async (req, res) => { await q.eine('SELECT 1'); sendJson(res, 200, { ok: true }); });
r.post('/api/zugang', async (req, res) => { await zugangPruefen((await readJson(req, 4096)).passwort, netz(req), res); sendJson(res, 200, {}); });
// Startseite: sichtbare Produkte und Telefonnummer(n) der Bereiche
r.get('/api/katalog', async (req, res) => sendJson(res, 200, { produkte: await produkte.katalog(), telefon: await produkte.telefonAller() }));
// Produktdefinition für den Konfigurator; ?entwurf=1 nur angemeldet und mit Zwei-Faktor (neueste, unveröffentlichte Version)
r.get('/api/produkt/:adresse', async (req, res, { p, suche }) => {
  const entwurf = suche.get('entwurf') === '1'; if (entwurf && !(await konten.entwurfErlaubt(req))) fail(401, 'Entwürfe sieht nur, wer im Admin-Bereich angemeldet ist.', { code: 'anmelden' });
  sendJson(res, 200, { produkt: await produkte.produktFuer(p.adresse.toLowerCase().slice(0, 60), entwurf) });
});
// SCHÄFER-Code zur aktuellen Auswahl. Die Werte rechnet der Server selbst nach (evaluate), der Browser liefert nur die Auswahl.
r.post('/api/nummer', async (req, res) => {
  await konten.drossel('nummer:' + netz(req), 200);
  const b = await readJson(req, 64 * 1024), def = await produkte.datenFuerAnfrage(b.produkt); if (!def) fail(404, 'Dieses Produkt ist nicht verfügbar.', { code: 'produkt_fehlt' });
  const ev = evaluate(def, Object.fromEntries(def.characteristics.map(c => [c.id, b.werte?.[c.id]]).filter(([, v]) => ['string', 'number'].includes(typeof v))));
  sendJson(res, 200, { nummer: await produkte.nummerFuer(def, ev) });
});
// Auswahl zu einem eingegebenen Code (Code-Suche im Konfigurator)
r.get('/api/nummer/:nr', async (req, res, { p }) => {
  await konten.drossel('nummercode:' + netz(req), 60);
  sendJson(res, 200, (await produkte.nummerSuchen(p.nr)) || fail(404, 'Dieser Code ist nicht bekannt.', { code: 'code_unbekannt', hinweis: 'Bitte die Schreibweise prüfen.' }));
});
// Warenkorb: Wer Schlüssel durchprobiert, erzeugt Fehlversuche – die sind je Netz eigens und knapp begrenzt (30 je 15 Minuten)
for (const [pfad, tun] of /** @type {const} */ ([['anlegen', b => warenkorb.anlegen(b)], ['oeffnen', b => warenkorb.oeffnen(b.schluessel)], ['speichern', b => warenkorb.speichern(b.schluessel, b.positionen)]]))
  r.post('/api/warenkorb/' + pfad, async (req, res) => {
    const n = netz(req); await konten.drossel(`korb-${pfad}:${n}`, pfad === 'anlegen' ? 20 : 120); await konten.gesperrt('korb-fehl:' + n, 30);
    try { sendJson(res, 200, await tun(await readJson(req, 2.5 * 1024 * 1024))); }
    catch (e) { if (e instanceof HttpError && e.code === 'warenkorb_fehlt') await konten.drossel('korb-fehl:' + n, 30); throw e; }
  });
// Anfrage absenden: speichert, verschickt Mails (anfragen.js). Drei Drosseln: je Netz kurz und je Tag, je E-Mail-Adresse.
r.post('/api/anfrage', async (req, res) => {
  const b = await readJson(req, 4 * 1024 * 1024), n = netz(req);
  await konten.drossel('anfrage:' + n, 6); await konten.drossel('anfrage-tag:' + n, 30, 24 * 60); await konten.drossel('anfrage:' + String(b.kontakt?.email || '').trim().toLowerCase().slice(0, 160), 8);
  sendJson(res, 200, await anfragen.anlegen(b));
});

/* ---------- 2. Admin ---------- */
// Einladung, Anmeldung und Abmeldung laufen ohne Sitzung und ohne X-Admin; alles andere unter /api/admin über admin().
r.get('/api/admin/einladung/:token', async (req, res, { p }) => { await konten.drossel('einladung:' + netz(req), 30); sendJson(res, 200, await konten.einladungLesen(p.token)); });
r.post('/api/admin/einladung', async (req, res) => { await konten.drossel('einladung:' + netz(req), 30); sendJson(res, 200, await konten.einladungEinloesen(await readJson(req, 8192), res)); });
r.post('/api/admin/anmelden', async (req, res) => sendJson(res, 200, await konten.anmelden(await readJson(req, 8192), netz(req), res, req)));
r.post('/api/admin/abmelden', async (req, res) => { await konten.abmelden(req, res); sendJson(res, 200, {}); });
/** Route nur für Angemeldete mit passendem Recht der Rolle (konten.ROLLEN; recht null = jedes Konto): Sitzungs-Cookie und Admin-Schlüssel des Tabs (X-Admin, siehe konten.js). Ohne eingerichtete Zwei-Faktor-
    Anmeldung nur das Nötigste, um sie einzurichten – sie ist für jedes Konto Pflicht. ohneTab: nur Cookie, für reine Produktdaten, die der
    Browser auch über Weiterleitungen zur Dateiablage lädt (dorthin darf keine eigene Kopfzeile mit). */
// Admin-Routen, die auch ohne eingerichtete Zwei-Faktor-Anmeldung erlaubt sind („methode pfad“)
const OHNE_ZWEIFAKTOR = new Set(['get /ich', 'post /zweifaktor', 'put /zweifaktor']);
// Rückgabe von tun wird als JSON gesendet, außer tun hat selbst geantwortet (Datei, Weiterleitung). wer = E-Mail für das Protokoll.
const route = recht => (methode, pfad, tun, { ohneTab = false } = {}) => r[methode]('/api/admin' + pfad, async (req, res, o) => {
  const ich = await konten.wer(req, { tab: !ohneTab }); if (!ich) fail(401, 'Bitte anmelden.', { code: 'anmelden' });
  if (!ich.totp && !OHNE_ZWEIFAKTOR.has(`${methode} ${pfad}`)) fail(403, 'Bitte zuerst die Zwei-Faktor-Anmeldung einrichten.', { code: 'zweifaktor_noetig', hinweis: 'Sie ist für jedes Konto Pflicht.' });
  if (recht && !konten.darf(ich, recht)) fail(403, 'Dafür fehlt Ihrem Konto die Berechtigung.', { code: 'recht', hinweis: 'Bitte jemanden mit vollem Zugriff fragen.' });
  const a = await tun({ req, res, ich, wer: ich.email, ...o }); if (!res.headersSent) sendJson(res, 200, a ?? {});
});
const admin = route(null), produkt = route('produkte'), anfrage = route('anfragen'), team = route('team');
admin('get', '/ich', ({ ich }) => ({ konto: konten.oeffentlich(ich) }));
produkt('get', '/produkte', async () => ({ produkte: await produkte.liste() }));
// Hochladen: 1. was fehlt?  2. fehlende Dateien (in Teilen bis 4 MB)  3. Liste prüfen  4. übernehmen
// Größe eines Upload-Teils: 4 MB in Byte. Muss zu TEIL in app/admin/paket.js passen und unter der Grenze für den
// Inhalt einer Vercel-Funktion (4,5 MB) bleiben. Größer = weniger Aufrufe, aber auf Vercel abgelehnt.
const TEIL = 4 * 1024 * 1024;
// Höchstzahl Dateien je Paket: MAX.dateien aus gemeinsam/paket.js
produkt('post', '/dateien/fehlen', async ({ req }) => ({ fehlen: await ablage.fehlende(((await readJson(req, 256 * 1024)).dateien || []).slice(0, MAX.dateien)) }));
produkt('put', '/dateien/:sha', async ({ req, p, suche }) => { const b = await readBody(req, TEIL), e = suche.get('endung') || ''; if (suche.has('teil')) await ablage.teil(p.sha, e, Number(suche.get('teil')), b); else await ablage.ablegen(b, e, p.sha); });
produkt('post', '/dateien/:sha/zusammensetzen', async ({ req, p }) => { const b = await readJson(req, 8192); await ablage.zusammensetzen(p.sha, String(b.endung || ''), b.teile); });
produkt('post', '/pakete/pruefen', async ({ req }) => { const b = await readJson(req, 256 * 1024), { intern, ...r } = await produkte.pruefen(b.dateien, b.ergaenzen !== false); return r; });
produkt('post', '/pakete/uebernehmen', async ({ req, wer }) => { const b = await readJson(req, 256 * 1024); return produkte.uebernehmen(b.dateien, { wer, notiz: b.notiz, live: b.live === true, ergaenzen: b.ergaenzen !== false }); });
produkt('post', '/reihenfolge', async ({ req, wer }) => produkte.reihenfolge(((await readJson(req, 65536)).ids || []).slice(0, 500), wer));
produkt('post', '/produkte/:id/veroeffentlichen', async ({ req, p, wer }) => produkte.veroeffentlichen(p.id, (await readJson(req, 8192)).version, wer));
produkt('post', '/produkte/:id/sichtbar', async ({ req, p, wer }) => produkte.sichtbarkeit(p.id, (await readJson(req, 8192)).an === true, wer));
produkt('del', '/produkte/:id', ({ p, wer }) => produkte.loeschen(p.id, wer));
produkt('get', '/produkte/:id/dateien', ({ p, suche }) => produkte.dateienVon(p.id, suche.get('version')));
produkt('get', '/produkte/:id/teile', ({ p }) => teile.verzeichnis(p.id));
produkt('get', '/produkte/:id/teil', async ({ p, suche, res }) => {
  const e = await teile.einzeldatei(p.id, suche.get('version'), suche.get('pfad'), suche.has('nr') ? Number(suche.get('nr')) : null, suche.get('sha'));
  if (e.url) { res.writeHead(302, { Location: e.url, 'Cache-Control': 'private, no-store' }); res.end(); return; }
  sendFile(res, e.bytes || await ablage.inhalt(e), { type: MIME[e.endung] });
}, { ohneTab: true });
produkt('put', '/produkte/:id/teil', async ({ req, p, wer }) => teile.speichern(p.id, await readJson(req, 65536), wer));
produkt('put', '/produkte/:id/datei', async ({ req, p, wer }) => { const b = await readJson(req, 5 * 1024 * 1024); return produkte.dateiAendern(p.id, String(b.pfad || ''), String(b.text ?? ''), { wer, ...(b.version === undefined ? {} : { basisVersion: b.version, basisStand: b.stand }), notiz: `${b.pfad} im Browser geändert`, live: false }); });
anfrage('get', '/anfragen', async () => ({ anfragen: await anfragen.liste() }));
produkt('get', '/ki-anleitung', ({ res }) => sendFile(res, Buffer.from(kiAnleitung(), 'utf8'), { type: 'text/markdown; charset=utf-8', name: 'SCHAEFER-Produktordner-Anleitung.md' }));
anfrage('get', '/anfragen/tabelle', async ({ res }) => sendFile(res, Buffer.from(await anfragen.tabelle(), 'utf8'), { type: 'text/csv; charset=utf-8', name: 'Anfragen.csv' }));
anfrage('get', '/anfragen/:nr', async ({ p }) => ({ anfrage: await anfragen.ansicht(p.nr) }));
anfrage('put', '/anfragen/:nr', async ({ req, p, wer }) => anfragen.aendern(p.nr, await readJson(req, 16384), wer));
anfrage('get', '/anfragen/:nr/pdf/:i', async ({ res, p }) => { const a = await anfragen.eine(p.nr), i = Number(p.i); if (!a.positionen[i]) fail(404, 'Diese Position gibt es nicht.'); sendFile(res, await anfragen.pdfFuer(a, i), { type: 'application/pdf', name: `SCHAEFER_Angebotsunterlagen_${a.nr}${a.positionen.length > 1 ? '-' + (i + 1) : ''}.pdf` }); });
// Team-Seite: Konten, Bereiche, Mailstand, ob Vorschauschutz aktiv ist, letzte 60 Protokolleinträge. Ohne Teamrecht nur das eigene Konto.
admin('get', '/team', async ({ ich }) => (konten.darf(ich, 'team') ? { team: await konten.team(), bereiche: await bereiche(), mail: await mailStand(), vorschau: !!E.zugang, protokoll: await q.alle('SELECT am, wer, was, objekt FROM protokoll ORDER BY id DESC LIMIT 60') } : { team: [{ ...konten.oeffentlich(ich), aktiv: true, zuletzt: ich.zuletzt }] }));
team('post', '/team', async ({ req, wer }) => konten.einladen(await readJson(req, 8192), wer));
team('put', '/team/:id', async ({ req, p, ich }) => konten.rolleSetzen(p.id, (await readJson(req, 4096)).rolle, ich));
team('del', '/team/:id', ({ p, ich }) => konten.entfernen(p.id, ich));
team('put', '/bereiche', async ({ req, wer }) => bereicheSetzen((await readJson(req, 16384)).bereiche, wer));
team('put', '/mail', async ({ req, wer }) => { await konten.drossel('mail:' + wer, 30); await mailSpeichern(await readJson(req, 8192), wer); });
team('post', '/mail/test', async ({ ich, wer }) => { await konten.drossel('mail:' + wer, 30); await testmail(ich.email); return { an: ich.email }; });
team('put', '/vorschaupasswort', async ({ req, res, wer }) => zugangAendern((await readJson(req, 4096)).passwort, wer, res));
admin('post', '/zweifaktor', ({ ich }) => konten.zweiFaktorNeu(ich));
admin('put', '/zweifaktor', async ({ req, ich }) => konten.zweiFaktorBestaetigen(ich, (await readJson(req, 8192)).code));

// IT-Planer (planer/): eigene Schnittstellen unter /api/planer/…
planerRouten(r, { netz });

/* ---------- 3. Beantworten ---------- */
/**
 * Beantwortet /api/…: Vorfilter (außer Uploads, die viele Teile in kurzer Zeit schicken), Herkunftsprüfung, Route.
 * Fehler gehen einheitlich als JSON { fehler, hinweis, code } zurück (sendError in http.js).
 */
export async function apiBeantworten(req, res, url) {
  securityHeaders(res, { secure: E.sicher, noindex: true });
  try {
    const lesen = ['GET', 'HEAD'].includes(req.method), ip = ipVon(req);
    if (!url.pathname.startsWith('/api/admin/dateien/') || lesen) { const s = vorfilter(ip, !lesen); if (s) { res.setHeader('Retry-After', String(s)); throw new HttpError(429, 'Gerade kommen sehr viele Anfragen von Ihrem Anschluss.', { code: 'zu_viele', hinweis: `Bitte in ${s} Sekunden erneut versuchen.` }); } }
    // Ändernde Aufrufe nur von der eigenen Seite: eigene Kopfzeile (kann ein fremdes Formular nicht setzen) und gleiche Herkunft
    if (!lesen) {
      // X-SKP: 1 setzen alle eigenen Seiten bei ändernden Aufrufen (app/admin/hilfen.js, app/zugang/zugang.js, app/konfigurator/app.js); ein fremdes Formular kann das nicht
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
