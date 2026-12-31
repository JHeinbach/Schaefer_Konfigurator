/* =====================================================================
   IT-Planer – Kundenansicht über einen Link: /planer/ansicht/<schlüssel>
   ---------------------------------------------------------------------
   Der Kunde öffnet den Link ohne Anmeldung und sieht eine bereinigte Kopie (kern/zeigen/freigabe.js), nie das Projekt selbst.
   Schlüssel: 192 Bit Zufall, gespeichert wird nur der Hash. Der Link ist deshalb nur einmal zu sehen; „Neuer Link“ macht den alten ungültig.
   Kennwort: scrypt wie bei den Konten. Danach genügt für 12 Stunden ein Ausweis, damit das Kennwort nicht im Browser liegen muss.
   Falscher, abgelaufener, zurückgezogener Link und gelöschtes Projekt bekommen dieselbe Antwort.

     Angemeldet, Recht „planung“, Zugriff wie auf das Projekt (projekte.js):
     GET    /projekte/:id/freigaben              Liste ohne Schlüssel
     POST   /projekte/:id/freigaben              { titel, zeigt, raeume, tage, kennwort } → { freigabe, linkSchluessel }
     PUT    /freigaben/:id                       { titel?, zeigt?, raeume?, tage?, kennwort? (leer = keines), aktualisieren? }
     POST   /freigaben/:id/schluessel            neuer Link → { freigabe, linkSchluessel }
     DELETE /freigaben/:id                       zurückziehen; ?endgueltig=1 löscht eine zurückgezogene samt Kommentaren
     GET    /freigaben/:id/kommentare
     POST   /freigaben/:id/kommentare/gelesen
     PUT    /freigaben/:id/kommentare/:nr        { antwort }
     DELETE /freigaben/:id/kommentare/:nr

     Öffentlich (immer POST, damit der Schlüssel nicht in Adressen von Schnittstellen steht):
     POST   /ansicht                             { schluessel, kennwort?, ausweis? } → { inhalt, kommentare, bis, ausweis }
     POST   /ansicht/kommentar                   { schluessel, ausweis?, name, text, wo } → { kommentare }
   ===================================================================== */
import crypto from 'node:crypto';
import { fail, readJson, sendJson } from '../../server/http.js';
import { protokoll, q, tx } from '../../server/db.js';
import { darf, drossel, gesperrt, zaehlen } from '../../server/konten.js';
import { geheimnis } from '../../server/einstellungen.js';
import { katalog, produktFuer } from '../../server/produkte.js';
import { laden } from '../kern/modell.js';
import { alleProdukte, produkteSetzen } from '../kern/produkte.js';
import { inhaltVon, zeigtLaden } from '../kern/zeigen/freigabe.js';

export const GRENZEN = {
  jeProjekt: 30,
  inhalt: 4 * 1024 * 1024,
  tage: 30,
  tageMax: 365,
  kennwortMin: 8,
  kennwortMax: 200,
  ausweisStunden: 12,
  /** Leerer Inhalt so viele Tage nach dem Ablauf */
  leerenNachTagen: 30,
  kommentar: 1500,
  kommentareJeFreigabe: 300,
  kommentareJeTag: 60,
  kommentareJeNetz: 10,
  oeffnenJeNetz: 150,
  fehlversucheJeNetz: 30,
  kennwortJeNetz: 10,
  kennwortJeFreigabe: 60,
};

/* ---------- Texte ---------- */
/** Einfacher Text: ohne Steuerzeichen, unsichtbare Zeichen und Zeichen, die die Schreibrichtung umdrehen. Zeilenumbrüche nur auf Wunsch */
// eslint-disable-next-line no-control-regex
const UNSICHTBAR = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u00ad\u061c\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff\ufff9-\ufffb]/g;
export function klartext(v, laenge, { zeilen = false } = {}) {
  let t = String(typeof v === 'string' ? v : '').slice(0, laenge * 4).replace(/\r\n?/g, '\n').normalize('NFC').replace(UNSICHTBAR, '');
  t = zeilen ? t.replace(/\n{3,}/g, '\n\n') : t.replace(/\s+/g, ' ');
  // Nach Zeichen kürzen, nicht mitten in einem Ersatzpaar
  return Array.from(t.trim()).slice(0, laenge).join('');
}

/* ---------- Schlüssel, Kennwort, Ausweis ---------- */
const SCHLUESSEL = /^[\w-]{32}$/;
const neuerSchluessel = () => crypto.randomBytes(24).toString('base64url');
const hashVon = schluessel => crypto.createHash('sha256').update(`planer-ansicht|${schluessel}`).digest('hex');
/** Dieselben Werte wie bei den Konten (server/konten.js) */
const scrypt = (kennwort, salz) => new Promise((ja, nein) => crypto.scrypt(kennwort.normalize('NFKC'), salz, 64, { N: 32768, r: 8, p: 1, maxmem: 1 << 27 }, (e, k) => (e ? nein(e) : ja(k))));
async function kennwortHashen(kennwort) {
  const salz = crypto.randomBytes(16);
  return `${salz.toString('base64url')}.${(await scrypt(kennwort, salz)).toString('base64url')}`;
}
async function kennwortStimmt(kennwort, gespeichert) {
  const [salz, wert] = gespeichert.split('.').map(x => Buffer.from(x, 'base64url'));
  const k = await scrypt(kennwort, salz);
  return k.length === wert.length && crypto.timingSafeEqual(k, wert);
}
const siegel = (z, ablauf) => crypto.createHmac('sha256', geheimnis()).update(`planer-ausweis|${z.id}|${ablauf}|${z.hash}|${z.kennwort}`).digest('base64url');
/** Gilt nur für diesen Link und dieses Kennwort: ein neuer Link oder ein neues Kennwort macht ihn ungültig */
function ausweisNeu(z) {
  const ablauf = Date.now() + GRENZEN.ausweisStunden * 3600 * 1000;
  return `${ablauf}.${siegel(z, ablauf)}`;
}
function ausweisGilt(z, ausweis) {
  const [ablauf, wert] = String(typeof ausweis === 'string' ? ausweis : '').split('.');
  if (!/^\d{13}$/.test(ablauf) || Number(ablauf) < Date.now() || !wert) return false;
  const soll = Buffer.from(siegel(z, ablauf));
  const ist = Buffer.from(wert);
  return soll.length === ist.length && crypto.timingSafeEqual(soll, ist);
}

/* ---------- Projekt und Kopie ---------- */
const projektFehlt = () => fail(404, 'Dieses Projekt gibt es nicht, oder es ist nicht für Sie freigegeben.', { code: 'projekt_fehlt', hinweis: 'Bitte den Besitzer fragen, ob er es mit dem Team teilt.' });
/** Wer das Projekt bearbeiten darf, darf es auch zeigen (Regel wie in projekte.js) */
const sichtbar = (z, ich) => z.besitzer === ich.id || z.zugriff === 'team' || (!z.besitzer && darf(ich, 'team'));
async function projektHolen(id, ich) {
  const z = await q.eine('SELECT id, besitzer, zugriff, version, name, daten, geloescht FROM planer_projekte WHERE id = $1', String(id).slice(0, 60));
  if (!z || z.geloescht || !sichtbar(z, ich)) projektFehlt();
  return z;
}

/** Produktdefinitionen aus der Datenbank: ohne sie ließe sich weder Stückliste noch Kennzahl rechnen */
let geladen = '';
async function produkteBereit() {
  const l = await katalog();
  const kennung = JSON.stringify(l.map(p => [p.id, p.version, p.bilder.map(b => b.bild)]));
  if (kennung !== geladen) {
    const alle = (await Promise.all(l.map(p => produktFuer(p.adresse || p.id)))).filter(p => p.bereich === 'it');
    if (alle.length) produkteSetzen(alle);
    geladen = kennung;
  }
  if (!alleProdukte().length) fail(503, 'Die Produkte des IT-Planers fehlen auf dem Server.', { code: 'produkte_fehlen' });
}

async function kopieVon(z, { titel, zeigt, raeume }) {
  await produkteBereit();
  let text;
  try {
    text = JSON.stringify(inhaltVon(laden(z.daten), { titel, zeigt, raeume }));
  } catch (e) {
    console.error('Kundenansicht:', e);
    fail(422, 'Aus diesem Projekt lässt sich gerade keine Kundenansicht bauen.', { code: 'ansicht_fehler', hinweis: 'Bitte die Meldungen unter Prüfung ansehen und es dann erneut versuchen.' });
  }
  if (Buffer.byteLength(text) > GRENZEN.inhalt) fail(413, 'Die Kundenansicht ist zu groß.', { code: 'ansicht_gross', hinweis: 'Bitte weniger Räume freigeben.' });
  return text;
}

/* ---------- Angaben aus der Oberfläche ---------- */
function titelVon(v) {
  const t = klartext(v, 90);
  if (!t) fail(400, 'Bitte eine Überschrift für den Kunden eingeben.', { code: 'titel_fehlt' });
  return t;
}
function zeigtVon(v) {
  const z = zeigtLaden(v);
  if (!z.raum3d && !z.grundriss && !z.kennzahlen && !z.stueckliste) fail(400, 'Bitte mindestens einen Inhalt auswählen.', { code: 'nichts_gewaehlt' });
  return z;
}
function raeumeVon(v, z) {
  const da = new Set(laden(z.daten).raeume.map(r => r.id));
  const l = [...new Set(Array.isArray(v) ? v : [])].filter(id => typeof id === 'string' && da.has(id));
  if (!l.length) fail(400, 'Bitte mindestens einen Raum auswählen.', { code: 'raum_fehlt' });
  return l;
}
function tageVon(v) {
  const n = Math.round(Number(v ?? GRENZEN.tage));
  if (!Number.isFinite(n) || n < 1 || n > GRENZEN.tageMax) fail(400, `Der Link kann 1 bis ${GRENZEN.tageMax} Tage gelten.`, { code: 'tage_ungueltig' });
  return n;
}
async function kennwortVon(v) {
  if (v === undefined || v === null || v === '') return null;
  if (typeof v !== 'string' || v.length < GRENZEN.kennwortMin || v.length > GRENZEN.kennwortMax) fail(400, `Das Kennwort braucht mindestens ${GRENZEN.kennwortMin} Zeichen.`, { code: 'kennwort_kurz' });
  return kennwortHashen(v);
}

/* ---------- Verwalten (angemeldet) ---------- */
const FREIGABE = `f.id, f.projekt, f.titel, f.zeigt, f.raeume, f.bis, f.bis < now() AS abgelaufen, f.zurueckgezogen, f.kennwort, f.hash, f.stand, f.aufrufe, f.zuletzt, f.von_name, f.angelegt, f.geaendert, f.inhalt = '' AS leer,
  (SELECT count(*)::int FROM planer_kommentare k WHERE k.freigabe = f.id) AS kommentare,
  (SELECT count(*)::int FROM planer_kommentare k WHERE k.freigabe = f.id AND NOT k.gelesen) AS neu,
  (SELECT p.version FROM planer_projekte p WHERE p.id = f.projekt) AS version`;
const eintrag = z => ({
  id: z.id,
  titel: z.titel,
  zeigt: zeigtLaden(z.zeigt),
  raeume: z.raeume,
  bis: z.bis,
  zustand: z.zurueckgezogen ? 'zurueckgezogen' : z.abgelaufen ? 'abgelaufen' : 'offen',
  kennwort: Boolean(z.kennwort),
  /** Seit der Kopie wurde das Projekt geändert */
  veraltet: z.stand < z.version,
  aufrufe: z.aufrufe,
  zuletzt: z.zuletzt,
  kommentare: z.kommentare,
  neu: z.neu,
  von: z.von_name,
  angelegt: z.angelegt,
  geaendert: z.geaendert,
});
const uuid = v => (/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v || '') ? v : null);
const freigabeFehlt = () => fail(404, 'Diese Freigabe gibt es nicht (mehr).', { code: 'freigabe_fehlt' });
async function freigabeHolen(id, ich) {
  const z = uuid(id) && await q.eine(`SELECT ${FREIGABE} FROM planer_freigaben f WHERE f.id = $1`, id);
  if (!z) freigabeFehlt();
  return { z, projekt: await projektHolen(z.projekt, ich) };
}
const nachlesen = async id => eintrag(await q.eine(`SELECT ${FREIGABE} FROM planer_freigaben f WHERE f.id = $1`, id));

async function liste({ p, ich }) {
  const z = await projektHolen(p.id, ich);
  // Was niemand mehr öffnen kann, bleibt nicht liegen
  await q.tun(`UPDATE planer_freigaben SET inhalt = '' WHERE projekt = $1 AND inhalt <> '' AND (zurueckgezogen IS NOT NULL OR bis < now() - make_interval(days => $2))`, z.id, GRENZEN.leerenNachTagen);
  return { version: z.version, freigaben: (await q.alle(`SELECT ${FREIGABE} FROM planer_freigaben f WHERE f.projekt = $1 ORDER BY f.angelegt DESC`, z.id)).map(eintrag) };
}

async function anlegen({ req, p, ich, wer }) {
  await drossel(`planer-freigabe:${ich.id}`, 60);
  const z = await projektHolen(p.id, ich);
  const b = await readJson(req, 16 * 1024);
  const angaben = { titel: titelVon(b.titel), zeigt: zeigtVon(b.zeigt), raeume: raeumeVon(b.raeume, z) };
  const tage = tageVon(b.tage);
  const kennwort = await kennwortVon(b.kennwort);
  const inhalt = await kopieVon(z, angaben);
  const schluessel = neuerSchluessel();
  const id = crypto.randomUUID();
  await tx(async () => {
    const { n } = await q.eine('SELECT count(*)::int AS n FROM planer_freigaben WHERE projekt = $1', z.id);
    if (n >= GRENZEN.jeProjekt) fail(409, 'Mehr Links sind je Projekt nicht möglich.', { code: 'zu_viele_freigaben', hinweis: 'Bitte zurückgezogene Links löschen.' });
    await q.tun(
      `INSERT INTO planer_freigaben(id, projekt, hash, titel, zeigt, raeume, kennwort, bis, inhalt, stand, von, von_name)
       VALUES($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7, now() + make_interval(days => $8), $9, $10, $11, $12)`,
      id, z.id, hashVon(schluessel), angaben.titel, JSON.stringify(angaben.zeigt), JSON.stringify(angaben.raeume), kennwort, tage, inhalt, z.version, ich.id, ich.name);
    await protokoll(wer, 'Kundenansicht freigegeben', z.id);
  });
  return { freigabe: await nachlesen(id), linkSchluessel: schluessel };
}

const offenNoetig = z => {
  if (z.zurueckgezogen) fail(409, 'Dieser Link ist zurückgezogen.', { code: 'zurueckgezogen', hinweis: 'Bitte einen neuen Link anlegen.' });
};
async function aendern({ req, p, ich, wer }) {
  await drossel(`planer-freigabe:${ich.id}`, 60);
  const { z, projekt } = await freigabeHolen(p.id, ich);
  offenNoetig(z);
  const b = await readJson(req, 16 * 1024);
  const angaben = {
    titel: b.titel === undefined ? z.titel : titelVon(b.titel),
    zeigt: b.zeigt === undefined ? zeigtLaden(z.zeigt) : zeigtVon(b.zeigt),
    raeume: raeumeVon(b.raeume === undefined ? z.raeume : b.raeume, projekt),
  };
  const kennwort = b.kennwort === undefined ? z.kennwort : await kennwortVon(b.kennwort);
  const tage = b.tage === undefined ? null : tageVon(b.tage);
  // Nur neu bauen, wenn sich etwas am Inhalt ändert: sonst sähe der Kunde ungefragt einen neueren Stand
  const neu = b.aktualisieren === true || z.leer || ['titel', 'zeigt', 'raeume'].some(k => b[k] !== undefined);
  const inhalt = neu ? await kopieVon(projekt, angaben) : null;
  await q.tun(
    `UPDATE planer_freigaben SET titel = $2, zeigt = $3::jsonb, raeume = $4::jsonb, kennwort = $5, bis = CASE WHEN $6::int IS NULL THEN bis ELSE now() + make_interval(days => $6::int) END,
       inhalt = COALESCE($7, inhalt), stand = CASE WHEN $7::text IS NULL THEN stand ELSE $8 END, geaendert = now() WHERE id = $1 AND zurueckgezogen IS NULL`,
    z.id, angaben.titel, JSON.stringify(angaben.zeigt), JSON.stringify(angaben.raeume), kennwort, tage, inhalt, projekt.version);
  await protokoll(wer, 'Kundenansicht geändert', z.projekt);
  return { freigabe: await nachlesen(z.id) };
}
async function neuerLink({ p, ich, wer }) {
  await drossel(`planer-freigabe:${ich.id}`, 60);
  const { z } = await freigabeHolen(p.id, ich);
  offenNoetig(z);
  const schluessel = neuerSchluessel();
  await q.tun('UPDATE planer_freigaben SET hash = $2, geaendert = now() WHERE id = $1 AND zurueckgezogen IS NULL', z.id, hashVon(schluessel));
  await protokoll(wer, 'Kundenansicht: neuer Link', z.projekt);
  return { freigabe: await nachlesen(z.id), linkSchluessel: schluessel };
}
async function zurueckziehen({ p, ich, wer, suche }) {
  const { z } = await freigabeHolen(p.id, ich);
  if (suche.get('endgueltig') === '1') {
    if (!z.zurueckgezogen && !z.abgelaufen) fail(409, 'Dieser Link ist noch offen.', { code: 'noch_offen', hinweis: 'Bitte zuerst zurückziehen.' });
    await q.tun('DELETE FROM planer_freigaben WHERE id = $1', z.id);
    await protokoll(wer, 'Kundenansicht gelöscht', z.projekt);
    return { geloescht: true };
  }
  await q.tun(`UPDATE planer_freigaben SET zurueckgezogen = COALESCE(zurueckgezogen, now()), inhalt = '', geaendert = now() WHERE id = $1`, z.id);
  await protokoll(wer, 'Kundenansicht zurückgezogen', z.projekt);
  return { freigabe: await nachlesen(z.id) };
}

/* ---------- Kommentare verwalten ---------- */
const kommentare = id => q.alle('SELECT id, name, text, wo, am, antwort, antwort_am, gelesen FROM planer_kommentare WHERE freigabe = $1 ORDER BY id', id);
const fuerPlaner = k => ({ nr: Number(k.id), name: k.name, text: k.text, wo: k.wo, am: k.am, antwort: k.antwort, antwortAm: k.antwort_am, gelesen: k.gelesen });
/** Für den Kunden: ohne Nummern und Namen von Mitarbeitern */
const fuerKunden = k => ({ name: k.name, text: k.text, wo: k.wo, am: k.am, antwort: k.antwort, antwortAm: k.antwort_am });
const alleKommentare = async id => ({ kommentare: (await kommentare(id)).map(fuerPlaner) });
const nummer = v => (/^\d{1,15}$/.test(v || '') ? v : freigabeFehlt());

async function kommentarBeantworten({ req, p, ich }) {
  const { z } = await freigabeHolen(p.id, ich);
  const b = await readJson(req, 16 * 1024);
  const antwort = klartext(b.antwort, GRENZEN.kommentar, { zeilen: true });
  const n = await q.tun(`UPDATE planer_kommentare SET antwort = $3, antwort_am = CASE WHEN $3 = '' THEN NULL ELSE now() END, gelesen = true WHERE freigabe = $1 AND id = $2::bigint`, z.id, nummer(p.nr), antwort);
  if (!n) freigabeFehlt();
  return alleKommentare(z.id);
}
async function kommentarLoeschen({ p, ich, wer }) {
  const { z } = await freigabeHolen(p.id, ich);
  if (!(await q.tun('DELETE FROM planer_kommentare WHERE freigabe = $1 AND id = $2::bigint', z.id, nummer(p.nr)))) freigabeFehlt();
  await protokoll(wer, 'Kundenkommentar gelöscht', z.projekt);
  return alleKommentare(z.id);
}

/* ---------- Kunde (öffentlich) ---------- */
const linkUngueltig = () => fail(404, 'Dieser Link ist nicht gültig.', { code: 'ansicht_fehlt', hinweis: 'Vielleicht ist er abgelaufen. Bitte fragen Sie Ihre Ansprechperson bei SCHÄFER nach einem neuen Link.' });
/** Offene Freigabe zu einem Schlüssel. Jeder Grund für ein Nein führt zur selben Antwort und zählt als Fehlversuch */
async function offene(b, netz) {
  await gesperrt(`ansicht-fehl:${netz}`, GRENZEN.fehlversucheJeNetz);
  const schluessel = typeof b.schluessel === 'string' ? b.schluessel : '';
  const z = SCHLUESSEL.test(schluessel) && await q.eine(
    `SELECT f.id, f.hash, f.kennwort, f.bis, f.zeigt, f.inhalt FROM planer_freigaben f JOIN planer_projekte p ON p.id = f.projekt
      WHERE f.hash = $1 AND f.zurueckgezogen IS NULL AND f.bis > now() AND f.inhalt <> '' AND p.geloescht IS NULL`, hashVon(schluessel));
  if (!z) {
    await zaehlen(`ansicht-fehl:${netz}`, GRENZEN.fehlversucheJeNetz);
    linkUngueltig();
  }
  return z;
}
async function kennwortPruefen(z, b, netz) {
  if (!z.kennwort || ausweisGilt(z, b.ausweis)) return;
  if (typeof b.kennwort !== 'string' || !b.kennwort) fail(401, 'Diese Ansicht ist mit einem Kennwort geschützt.', { code: 'kennwort_noetig', hinweis: 'Sie haben es zusammen mit dem Link oder am Telefon bekommen.' });
  // Zuerst zählen, dann rechnen: scrypt kostet Zeit und darf nicht beliebig oft laufen
  await drossel(`ansicht-kennwort:${z.id}:${netz}`, GRENZEN.kennwortJeNetz);
  await drossel(`ansicht-kennwort:${z.id}`, GRENZEN.kennwortJeFreigabe);
  if (!(await kennwortStimmt(b.kennwort.slice(0, GRENZEN.kennwortMax), z.kennwort))) fail(401, 'Das Kennwort stimmt nicht.', { code: 'kennwort_falsch', hinweis: 'Bitte Groß- und Kleinschreibung prüfen.' });
}
const oeffentlicheKommentare = async z => (z.zeigt.kommentare ? (await kommentare(z.id)).map(fuerKunden) : []);

async function ansicht(req, netz) {
  await drossel(`ansicht:${netz}`, GRENZEN.oeffnenJeNetz);
  const b = await readJson(req, 4 * 1024);
  const z = await offene(b, netz);
  await kennwortPruefen(z, b, netz);
  await q.tun('UPDATE planer_freigaben SET aufrufe = aufrufe + 1, zuletzt = now() WHERE id = $1', z.id);
  return { inhalt: JSON.parse(z.inhalt), kommentare: await oeffentlicheKommentare(z), bis: z.bis, ausweis: z.kennwort ? ausweisNeu(z) : '' };
}

async function kommentieren(req, netz) {
  await drossel(`ansicht:${netz}`, GRENZEN.oeffnenJeNetz);
  const b = await readJson(req, 16 * 1024);
  const z = await offene(b, netz);
  if (z.kennwort && !ausweisGilt(z, b.ausweis)) fail(401, 'Bitte das Kennwort erneut eingeben.', { code: 'kennwort_noetig' });
  if (!z.zeigt.kommentare) fail(403, 'Kommentare sind für diese Ansicht nicht vorgesehen.', { code: 'kommentare_aus' });
  // Feld, das Menschen nicht sehen: füllt es jemand aus, war es ein Programm. Antwort wie bei Erfolg
  if (b.website) return { kommentare: await oeffentlicheKommentare(z) };
  const name = klartext(b.name, 60);
  const text = klartext(b.text, GRENZEN.kommentar, { zeilen: true });
  if (!name) fail(400, 'Bitte einen Namen eingeben.', { code: 'name_fehlt' });
  if (text.length < 2) fail(400, 'Bitte einen Kommentar eingeben.', { code: 'text_fehlt' });
  await drossel(`ansicht-kommentar:${netz}`, GRENZEN.kommentareJeNetz);
  await drossel(`ansicht-kommentar:${z.id}`, GRENZEN.kommentareJeTag, 24 * 60);
  const { n } = await q.eine('SELECT count(*)::int AS n FROM planer_kommentare WHERE freigabe = $1', z.id);
  if (n >= GRENZEN.kommentareJeFreigabe) fail(409, 'Hier sind keine weiteren Kommentare möglich.', { code: 'kommentare_voll', hinweis: 'Bitte wenden Sie sich direkt an Ihre Ansprechperson.' });
  await q.tun('INSERT INTO planer_kommentare(freigabe, name, text, wo) VALUES($1, $2, $3, $4)', z.id, name, text, klartext(b.wo, 80));
  return { kommentare: await oeffentlicheKommentare(z) };
}

/* ---------- Anmelden der Routen ---------- */
export function freigabeRouten(r, { angemeldet, netz }) {
  const planung = angemeldet('planung');
  planung('get', '/projekte/:id/freigaben', liste);
  planung('post', '/projekte/:id/freigaben', anlegen);
  planung('put', '/freigaben/:id', aendern);
  planung('post', '/freigaben/:id/schluessel', neuerLink);
  planung('del', '/freigaben/:id', zurueckziehen);
  planung('get', '/freigaben/:id/kommentare', async ({ p, ich }) => alleKommentare((await freigabeHolen(p.id, ich)).z.id));
  planung('post', '/freigaben/:id/kommentare/gelesen', async ({ p, ich }) => {
    const { z } = await freigabeHolen(p.id, ich);
    await q.tun('UPDATE planer_kommentare SET gelesen = true WHERE freigabe = $1 AND NOT gelesen', z.id);
    return {};
  });
  planung('put', '/freigaben/:id/kommentare/:nr', kommentarBeantworten);
  planung('del', '/freigaben/:id/kommentare/:nr', kommentarLoeschen);

  // sendJson setzt no-store; apiBeantworten (server/api.js) setzt noindex und verlangt X-SKP und die eigene Herkunft
  r.post('/api/planer/ansicht', async (req, res) => sendJson(res, 200, await ansicht(req, netz(req))));
  r.post('/api/planer/ansicht/kommentar', async (req, res) => sendJson(res, 200, await kommentieren(req, netz(req))));
}
