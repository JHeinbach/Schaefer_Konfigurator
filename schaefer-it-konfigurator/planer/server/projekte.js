/* =====================================================================
   IT-Planer – Projekte im Team: speichern, teilen, ältere Stände, Papierkorb, Schrankvorlagen
   ---------------------------------------------------------------------
   Alle Schnittstellen unter /api/planer verlangen Anmeldung, Zwei-Faktor, den Schlüssel des Tabs und das Recht „planung“ (routen.js).
   Wer was darf: Besitzer und Konten mit vollem Zugriff (Recht „team“) verwalten; bei zugriff „team“ lesen und bearbeiten alle Planer.
   Projekte ohne Besitzer (Konto entfernt) sehen und übernehmen nur Konten mit vollem Zugriff.

     GET    /projekte?suche=&papierkorb=1        Liste ohne Inhalt
     POST   /projekte                            { projekt, zugriff, kopf }          neu im Team ablegen
     GET    /projekte/:id                        { projekt, eintrag }
     GET    /projekte/:id/stand                  { version, von, am, meins }          für „jemand anderes hat gespeichert“
     PUT    /projekte/:id                        { projekt, basis, kopf }            409 veraltet, wenn basis nicht die letzte Version ist
     PUT    /projekte/:id/zugriff                { zugriff?, besitzer? }             nur verwalten
     DELETE /projekte/:id                        in den Papierkorb; ?endgueltig=1 löscht aus dem Papierkorb
     POST   /projekte/:id/wiederherstellen
     GET    /projekte/:id/versionen              Liste der Stände
     GET    /projekte/:id/versionen/:nr          { projekt }
     PUT    /projekte/:id/versionen/:nr          { name }                            benannte Stände bleiben immer
     GET    /personen                            Namen der Planer (Besitzer übergeben)
     GET, POST /vorlagen · DELETE /vorlagen/:id  Schrankvorlagen
   ===================================================================== */
import crypto from 'node:crypto';
import { fail, readJson } from '../../server/http.js';
import { protokoll, q, tx } from '../../server/db.js';
import { darf, drossel, ROLLEN } from '../../server/konten.js';
import { laden, neueId } from '../kern/modell.js';
import { kopfLaden } from '../kern/projekt/skizze.js';

/** Grenzen. Der Inhalt eines Aufrufs muss unter 4,5 MB bleiben (Vercel) */
export const GRENZEN = {
  projekt: 4 * 1024 * 1024,
  vorlage: 256 * 1024,
  projekteJeKonto: 1000,
  vorlagen: 500,
  staende: 40,
  benannt: 60,
  abschnittMinuten: 10,
  papierkorbTage: 30,
};
const KOERPER = GRENZEN.projekt + 256 * 1024;

/* ---------- Hilfen ---------- */
const uuid = v => (/^[0-9a-f-]{36}$/i.test(v || '') ? v : null);
const kurz = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
const fehlt = () => fail(404, 'Dieses Projekt gibt es nicht, oder es ist nicht für Sie freigegeben.', { code: 'projekt_fehlt', hinweis: 'Bitte den Besitzer fragen, ob er es mit dem Team teilt.' });
/** Angemeldetes Konto darf alles verwalten */
const chef = ich => darf(ich, 'team');
const verwaltet = (z, ich) => z.besitzer === ich.id || chef(ich);
const sichtbar = (z, ich) => z.besitzer === ich.id || z.zugriff === 'team' || (!z.besitzer && chef(ich));

/** Projekt aus dem Browser prüfen. Rückgabe: { projekt, text, summe } */
function pruefen(json) {
  let projekt;
  try {
    projekt = laden(json);
  } catch (e) {
    fail(400, e.message || 'Das ist keine Projektdatei des IT-Planers.', { code: 'projekt_ungueltig' });
  }
  const text = JSON.stringify(projekt);
  if (Buffer.byteLength(text) > GRENZEN.projekt) {
    fail(413, 'Das Projekt ist zu groß für die Ablage im Team.', { code: 'projekt_gross', hinweis: 'Bitte unterlegte Grundrisse verkleinern oder entfernen.' });
  }
  return { projekt, text, summe: crypto.createHash('sha256').update(text).digest('hex') };
}

const SPALTEN = `p.id, p.name, p.kunde, p.ort, p.status, p.zugriff, p.version, p.kopf, p.besitzer, p.von, p.von_name, p.angelegt, p.geaendert, p.geloescht,
  (SELECT k.name FROM konten k WHERE k.id = p.besitzer) AS besitzer_name`;
/** Zeile der Datenbank → Eintrag für die Oberfläche (ohne E-Mail-Adressen) */
const eintrag = (z, ich) => ({
  id: z.id,
  name: z.name,
  kunde: z.kunde,
  ort: z.ort,
  status: z.status,
  zugriff: z.zugriff,
  version: z.version,
  ...kopfLaden(z.kopf),
  besitzer: z.besitzer ? { id: z.besitzer, name: z.besitzer_name || '' } : null,
  meins: z.besitzer === ich.id,
  verwalten: verwaltet(z, ich),
  von: z.von_name,
  vonMir: z.von === ich.id,
  angelegt: z.angelegt,
  geaendert: z.geaendert,
  geloescht: z.geloescht,
});

/** Zeile holen und Zugriff prüfen. Fehlt das Recht, antwortet der Server wie bei einem unbekannten Projekt */
async function holen(id, ich, { mitDaten = false, sperren = false, papierkorb = false } = {}) {
  const z = await q.eine(`SELECT ${SPALTEN}, p.pruefsumme${mitDaten ? ', p.daten' : ''} FROM planer_projekte p WHERE p.id = $1${sperren ? ' FOR UPDATE' : ''}`, String(id).slice(0, 60));
  if (!z || !sichtbar(z, ich) || (z.geloescht && !(papierkorb && verwaltet(z, ich)))) fehlt();
  return z;
}
async function verwalten(id, ich, o) {
  const z = await holen(id, ich, o);
  if (!verwaltet(z, ich)) fail(403, 'Das darf nur der Besitzer des Projekts.', { code: 'nur_besitzer', hinweis: 'Bitte den Besitzer oder jemanden mit vollem Zugriff fragen.' });
  return z;
}
const nachlesen = async (id, ich) => eintrag(await holen(id, ich, { papierkorb: true }), ich);

/* ---------- Stände ---------- */
const STAND_SPALTEN = 'nr, name, kopf, von, von_name, beginn, am';
const standEintrag = (z, ich) => ({ nr: z.nr, name: z.name, ...kopfLaden(z.kopf), von: z.von_name, vonMir: z.von === ich.id, am: z.am });

/** Stand ablegen. Speichert dieselbe Person kurz hintereinander, bleibt nur der letzte Stand dieses Abschnitts */
async function standAblegen(id, nr, text, kopf, ich) {
  const letzter = await q.eine('SELECT nr, name, von, beginn, beginn > now() - make_interval(mins => $2) AS frisch FROM planer_versionen WHERE projekt = $1 ORDER BY nr DESC LIMIT 1', id, GRENZEN.abschnittMinuten);
  // Der allererste Stand bleibt als Ausgangspunkt erhalten
  const zusammen = letzter && letzter.nr > 1 && !letzter.name && letzter.von === ich.id && letzter.frisch;
  if (zusammen) await q.tun('DELETE FROM planer_versionen WHERE projekt = $1 AND nr = $2', id, letzter.nr);
  await q.tun('INSERT INTO planer_versionen(projekt, nr, daten, kopf, von, von_name, beginn) VALUES($1, $2, $3, $4::jsonb, $5, $6, COALESCE($7::timestamptz, now()))', id, nr, text, JSON.stringify(kopf), ich.id, ich.name, zusammen ? letzter.beginn : null);
  await q.tun(`DELETE FROM planer_versionen WHERE projekt = $1 AND name = '' AND nr NOT IN (SELECT nr FROM planer_versionen WHERE projekt = $1 AND name = '' ORDER BY nr DESC LIMIT $2)`, id, GRENZEN.staende);
}

/* ---------- Projekte ---------- */
async function liste({ ich, suche }) {
  await q.tun('DELETE FROM planer_projekte WHERE geloescht < now() - make_interval(days => $1)', GRENZEN.papierkorbTage);
  const papierkorb = suche.get('papierkorb') === '1';
  const wort = kurz(suche.get('suche'), 80).replace(/[\\%_]/g, '\\$&');
  const zeilen = await q.alle(
    `SELECT ${SPALTEN} FROM planer_projekte p
      WHERE (p.geloescht IS NOT NULL) = $1
        AND (p.besitzer = $2 OR (p.zugriff = 'team' AND (NOT $1 OR $3)) OR (p.besitzer IS NULL AND $3))
        AND ($4 = '' OR p.name ILIKE '%' || $4 || '%' OR p.kunde ILIKE '%' || $4 || '%' OR p.ort ILIKE '%' || $4 || '%')
      ORDER BY p.geaendert DESC LIMIT 500`, papierkorb, ich.id, chef(ich), wort);
  return { projekte: zeilen.map(z => eintrag(z, ich)) };
}

async function anlegen({ req, ich }) {
  await drossel(`planer-anlegen:${ich.id}`, 60);
  const b = await readJson(req, KOERPER);
  const { projekt, text, summe } = pruefen(b.projekt);
  const kopf = kopfLaden(b.kopf);
  const zugriff = b.zugriff === 'team' ? 'team' : 'ich';
  await tx(async () => {
    const da = await q.eine('SELECT besitzer, pruefsumme, geloescht FROM planer_projekte WHERE id = $1', projekt.id);
    // Dieselbe Sendung noch einmal, weil die erste Antwort verloren ging: nichts tun
    if (da && da.besitzer === ich.id && da.pruefsumme === summe && !da.geloescht) return;
    if (da) fail(409, 'Dieses Projekt liegt schon im Team.', { code: 'kennung_vergeben', hinweis: 'Bitte das Projekt aus dem Team öffnen oder als Kopie speichern.' });
    const { n } = await q.eine('SELECT count(*)::int AS n FROM planer_projekte WHERE besitzer = $1', ich.id);
    if (n >= GRENZEN.projekteJeKonto) fail(409, 'Mehr Projekte sind je Konto nicht möglich.', { code: 'zu_viele_projekte', hinweis: 'Bitte alte Projekte löschen.' });
    const neu = await q.tun(
      `INSERT INTO planer_projekte(id, besitzer, zugriff, name, kunde, ort, status, daten, kopf, pruefsumme, von, von_name)
       VALUES($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $2, $11) ON CONFLICT (id) DO NOTHING`,
      projekt.id, ich.id, zugriff, projekt.name, projekt.kunde, projekt.ort, projekt.status, text, JSON.stringify(kopf), summe, ich.name);
    if (!neu) fail(409, 'Dieses Projekt liegt schon im Team.', { code: 'kennung_vergeben' });
    await standAblegen(projekt.id, 1, text, kopf, ich);
  });
  return { eintrag: await nachlesen(projekt.id, ich) };
}

async function oeffnen({ ich, p }) {
  const z = await holen(p.id, ich, { mitDaten: true });
  return { projekt: JSON.parse(z.daten), eintrag: eintrag(z, ich) };
}
async function stand({ ich, p }) {
  const z = await holen(p.id, ich);
  return { version: z.version, von: z.von_name, vonMir: z.von === ich.id, am: z.geaendert, zugriff: z.zugriff };
}

/** Speichern nur auf der Grundlage der letzten Version. Sonst 409 mit dem Stand, der dazwischenkam: überschrieben wird nie */
async function speichern({ req, ich, p }) {
  await drossel(`planer-speichern:${ich.id}`, 900);
  const b = await readJson(req, KOERPER);
  const { projekt, text, summe } = pruefen(b.projekt);
  if (projekt.id !== p.id) fail(400, 'Projekt und Adresse passen nicht zusammen.', { code: 'kennung' });
  const kopf = kopfLaden(b.kopf);
  await tx(async () => {
    const z = await holen(p.id, ich, { sperren: true });
    // Gleicher Inhalt (auch: erste Antwort ging verloren) ist kein Zusammenstoß
    if (z.pruefsumme === summe) return;
    if (z.version !== Number(b.basis)) {
      fail(409, `${z.von_name || 'Jemand'} hat dieses Projekt inzwischen gespeichert.`, {
        code: 'veraltet', hinweis: 'Ihr Stand ist nicht verloren.', details: { version: z.version, von: z.von_name, vonMir: z.von === ich.id, am: z.geaendert },
      });
    }
    await q.tun(
      `UPDATE planer_projekte SET version = version + 1, name = $2, kunde = $3, ort = $4, status = $5, daten = $6, kopf = $7::jsonb, pruefsumme = $8, von = $9, von_name = $10, geaendert = now() WHERE id = $1`,
      p.id, projekt.name, projekt.kunde, projekt.ort, projekt.status, text, JSON.stringify(kopf), summe, ich.id, ich.name);
    await standAblegen(p.id, z.version + 1, text, kopf, ich);
  });
  return { eintrag: await nachlesen(p.id, ich) };
}

async function zugriffSetzen({ req, ich, wer, p }) {
  const b = await readJson(req, 4096);
  await tx(async () => {
    const z = await verwalten(p.id, ich, { sperren: true });
    if (b.zugriff !== undefined) {
      if (!['ich', 'team'].includes(b.zugriff)) fail(400, 'Diese Freigabe gibt es nicht.', { code: 'zugriff' });
      await q.tun('UPDATE planer_projekte SET zugriff = $2 WHERE id = $1', p.id, b.zugriff);
      if (z.zugriff !== b.zugriff) await protokoll(wer, b.zugriff === 'team' ? 'Planer: Projekt geteilt' : 'Planer: Projekt nicht mehr geteilt', p.id);
    }
    if (b.besitzer !== undefined) {
      const k = await q.eine('SELECT id, rolle, totp IS NOT NULL AS bereit FROM konten WHERE id = $1', uuid(b.besitzer));
      if (!k || !k.bereit || !darf(k, 'planung')) fail(400, 'Diese Person kann keine Projekte besitzen.', { code: 'besitzer' });
      await q.tun('UPDATE planer_projekte SET besitzer = $2 WHERE id = $1', p.id, k.id);
      await protokoll(wer, 'Planer: Besitzer geändert', p.id);
    }
  });
  const z = await q.eine(`SELECT ${SPALTEN} FROM planer_projekte p WHERE p.id = $1`, p.id);
  return { eintrag: sichtbar(z, ich) ? eintrag(z, ich) : null };
}

async function loeschen({ ich, wer, p, suche }) {
  const z = await verwalten(p.id, ich, { papierkorb: true });
  if (suche.get('endgueltig') === '1') {
    if (!z.geloescht) fail(409, 'Das Projekt liegt nicht im Papierkorb.', { code: 'nicht_im_papierkorb' });
    await q.tun('DELETE FROM planer_projekte WHERE id = $1 AND geloescht IS NOT NULL', p.id);
    await protokoll(wer, 'Planer: Projekt endgültig gelöscht', p.id);
    return {};
  }
  await q.tun('UPDATE planer_projekte SET geloescht = now() WHERE id = $1 AND geloescht IS NULL', p.id);
  return {};
}
async function wiederherstellen({ ich, p }) {
  await verwalten(p.id, ich, { papierkorb: true });
  await q.tun('UPDATE planer_projekte SET geloescht = NULL WHERE id = $1', p.id);
  return { eintrag: await nachlesen(p.id, ich) };
}

async function staende({ ich, p }) {
  await holen(p.id, ich);
  const l = await q.alle(`SELECT ${STAND_SPALTEN} FROM planer_versionen WHERE projekt = $1 ORDER BY nr DESC`, p.id);
  return { staende: l.map(z => standEintrag(z, ich)) };
}
const nummer = v => (/^\d{1,9}$/.test(v) ? Number(v) : 0);
async function standOeffnen({ ich, p }) {
  await holen(p.id, ich);
  const z = await q.eine('SELECT daten FROM planer_versionen WHERE projekt = $1 AND nr = $2', p.id, nummer(p.nr));
  if (!z) fail(404, 'Diesen Stand gibt es nicht mehr.', { code: 'stand_fehlt' });
  return { projekt: JSON.parse(z.daten) };
}
async function standBenennen({ req, ich, p }) {
  const name = kurz((await readJson(req, 4096)).name, 80);
  await holen(p.id, ich);
  if (name) {
    const { n } = await q.eine(`SELECT count(*)::int AS n FROM planer_versionen WHERE projekt = $1 AND name <> '' AND nr <> $2`, p.id, nummer(p.nr));
    if (n >= GRENZEN.benannt) fail(409, 'Mehr benannte Stände sind nicht möglich.', { code: 'zu_viele_staende', hinweis: 'Bitte bei einem alten Stand den Namen entfernen.' });
  }
  const da = await q.tun('UPDATE planer_versionen SET name = $3 WHERE projekt = $1 AND nr = $2', p.id, nummer(p.nr), name);
  if (!da) fail(404, 'Diesen Stand gibt es nicht mehr.', { code: 'stand_fehlt' });
  return {};
}

const personen = async () => ({
  personen: await q.alle('SELECT id, name FROM konten WHERE totp IS NOT NULL AND rolle = ANY($1::text[]) ORDER BY name', Object.keys(ROLLEN).filter(r => ROLLEN[r].includes('planung'))),
});

/* ---------- Schrankvorlagen ---------- */
const vorlageEintrag = (z, ich) => ({ id: z.id, name: z.name, notiz: z.notiz, inhalt: JSON.parse(z.daten), von: z.besitzer_name, verwalten: verwaltet(z, ich), angelegt: z.angelegt });
const vorlagen = async ({ ich }) => ({ vorlagen: (await q.alle('SELECT * FROM planer_vorlagen ORDER BY name LIMIT $1', GRENZEN.vorlagen)).map(z => vorlageEintrag(z, ich)) });
async function vorlageAnlegen({ req, ich }) {
  await drossel(`planer-vorlage:${ich.id}`, 60);
  const b = await readJson(req, GRENZEN.vorlage);
  const { projekt } = pruefen({ ...b.inhalt, raeume: [] });
  if (projekt.schraenke.length !== 1) fail(400, 'Eine Vorlage enthält genau einen Schrank.', { code: 'vorlage_ungueltig' });
  const [schrank] = projekt.schraenke;
  const benutzt = new Set(schrank.bestueckung.map(e => e.geraet));
  // Nur der Schrank und seine eigenen Geräte: keine Kundendaten in der Vorlage
  const inhalt = { format: projekt.format, schraenke: [schrank], geraete: projekt.geraete.filter(g => benutzt.has(g.id)), raeume: [] };
  const { n } = await q.eine('SELECT count(*)::int AS n FROM planer_vorlagen');
  if (n >= GRENZEN.vorlagen) fail(409, 'Mehr Vorlagen sind nicht möglich.', { code: 'zu_viele_vorlagen', hinweis: 'Bitte alte Vorlagen löschen.' });
  const id = neueId('v');
  const name = kurz(b.name, 60) || schrank.name;
  await q.tun('INSERT INTO planer_vorlagen(id, name, notiz, daten, besitzer, besitzer_name) VALUES($1, $2, $3, $4, $5, $6)', id, name, kurz(b.notiz, 300), JSON.stringify(inhalt), ich.id, ich.name);
  return { vorlage: vorlageEintrag(await q.eine('SELECT * FROM planer_vorlagen WHERE id = $1', id), ich) };
}
async function vorlageLoeschen({ ich, p }) {
  const z = await q.eine('SELECT besitzer FROM planer_vorlagen WHERE id = $1', String(p.id).slice(0, 60));
  if (!z) fail(404, 'Diese Vorlage gibt es nicht.', { code: 'vorlage_fehlt' });
  if (!verwaltet(z, ich)) fail(403, 'Das darf nur, wer die Vorlage angelegt hat.', { code: 'nur_besitzer' });
  await q.tun('DELETE FROM planer_vorlagen WHERE id = $1', p.id);
  return {};
}

/* ---------- Anmelden beim Router ---------- */
export function projekteRouten(r, { angemeldet }) {
  void r;
  const planung = angemeldet('planung');
  planung('get', '/projekte', liste);
  planung('post', '/projekte', anlegen);
  planung('get', '/projekte/:id', oeffnen);
  planung('put', '/projekte/:id', speichern);
  planung('del', '/projekte/:id', loeschen);
  planung('get', '/projekte/:id/stand', stand);
  planung('put', '/projekte/:id/zugriff', zugriffSetzen);
  planung('post', '/projekte/:id/wiederherstellen', wiederherstellen);
  planung('get', '/projekte/:id/versionen', staende);
  planung('get', '/projekte/:id/versionen/:nr', standOeffnen);
  planung('put', '/projekte/:id/versionen/:nr', standBenennen);
  planung('get', '/personen', personen);
  planung('get', '/vorlagen', vorlagen);
  planung('post', '/vorlagen', vorlageAnlegen);
  planung('del', '/vorlagen/:id', vorlageLoeschen);
}
