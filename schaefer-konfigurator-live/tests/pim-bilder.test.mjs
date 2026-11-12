/* =====================================================================
   SCHÄFER Konfigurator Live – Test: Bilder und Dokumente aus ANTEROS (BMEcat, ETIM/EDXF)
   ---------------------------------------------------------------------
   Inhalt
     1. Lesen: UDX.EDXF.MIME_INFO und MIME_ROOT ergeben vollständige Adressen; Hauptbild zuerst; Dokumente getrennt
     2. Adressprüfung: nur https und nur freigegebene Server
     3. Import: Bilder werden kopiert (eigene Adresse), Dokumente nur als Verweis, Fehler mit Grund, nie etwas deaktiviert
     4. Auslieferung: Zubehör mit foto, Bild ohne Anmeldung abrufbar, Schrankbilder im Produkt der Produktgruppe
     5. Wiederholung lädt nichts erneut; entfallene Bilder werden inaktiv; von Hand gepflegte Zeilen bleiben
     6. Galerie im Bearbeiten-Modus: Bild zuordnen (PUT …/artikel/:code/bild), zurück auf ANTEROS, Eingabeprüfung
     7. Eigene Kategorie (Bearbeiten-Modus): Merkmal mit Möglichkeiten und zugeordnetem Zubehörartikel speichern, Stückliste
   Netzwerk: fetch wird für den ANTEROS-Server durch Testbilder ersetzt – es geht keine Anfrage nach außen.
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { startServer, unlocked, strongPw, TEST_ADMIN, registerStaff } from './helpers.mjs';
import { leseAnterosDatei } from '../server/lib/import/anteros-lesen.js';
import { adressePruefen } from '../server/lib/pim-medien.js';

const fx = f => fs.readFileSync(fileURLToPath(new URL(`../data/seed/anteros/${f}`, import.meta.url)));
const PRODUKTE = fx('produkte-is1.xlsx'), ZUBEHOER = fx('zubehoer-B50720103325.xlsx'), REIHE = fx('reihe-is1.xlsx');
const HAUPT = 'B50720103325', ID = 'rack-is1-anteros';
const ROOT = 'https://schaefer-werke.incony.de/media/test/bigweb/';
const ZUB = leseAnterosDatei(ZUBEHOER, 'z.xlsx').relationen[0].ziel;

/** Kleine BMEcat-Datei im Aufbau des ANTEROS-Exports (ETIM Guideline, Medien in UDX.EDXF.MIME_INFO) */
const mime = (datei, code, zweck) => `<UDX.EDXF.MIME><UDX.EDXF.MIME_SOURCE>${datei}</UDX.EDXF.MIME_SOURCE><UDX.EDXF.MIME_CODE>${code}</UDX.EDXF.MIME_CODE><UDX.EDXF.MIME_DESIGNATION>${zweck}</UDX.EDXF.MIME_DESIGNATION></UDX.EDXF.MIME>`;
const produkt = (code, medien) => `<PRODUCT><SUPPLIER_PID>${code}</SUPPLIER_PID><PRODUCT_DETAILS><DESCRIPTION_SHORT>Artikel ${code}</DESCRIPTION_SHORT></PRODUCT_DETAILS>
  <USER_DEFINED_EXTENSIONS><UDX.EDXF.MIME_INFO>${medien.join('')}</UDX.EDXF.MIME_INFO></USER_DEFINED_EXTENSIONS></PRODUCT>`;
const bmecat = produkte => Buffer.from(`<?xml version='1.0' encoding='UTF-8'?><BMECAT version="2005"><HEADER><CATALOG><LANGUAGE>deu</LANGUAGE>
  <MIME_ROOT>${ROOT}</MIME_ROOT></CATALOG></HEADER><T_NEW_CATALOG>${produkte.join('')}</T_NEW_CATALOG></BMECAT>`);
const ERSTE = bmecat([
  produkt(ZUB, [mime('Anleitung.pdf', 'MD22', 'Produktdatenblatt'), mime('Zubehoer_jpg.webp', 'MD01', 'normal'), mime('fehlt.jpg', 'MD02', 'detail')]),
  produkt(HAUPT, [mime('Schrank.jpg', 'MD01', 'normal')]),
]);

// Testbilder statt ANTEROS-Server
const WEBP = await sharp({ create: { width: 40, height: 30, channels: 3, background: '#3a6ea5' } }).webp().toBuffer();
const JPG = await sharp({ create: { width: 30, height: 40, channels: 3, background: '#a53a3a' } }).jpeg().toBuffer();
const echtesFetch = globalThis.fetch;
let abrufe = 0;
globalThis.fetch = async (url, o) => {
  const u = String(url);
  if (!u.startsWith(ROOT)) return echtesFetch(url, o);
  abrufe++;
  assert.equal(o?.redirect, 'error', 'Weiterleitungen werden nicht verfolgt');
  if (u.endsWith('Zubehoer_jpg.webp')) return new Response(WEBP, { headers: { 'content-type': 'image/webp' } });
  if (u.endsWith('Schrank.jpg')) return new Response(JPG, { headers: { 'content-type': 'image/jpeg' } });
  return new Response('nicht da', { status: 404, headers: { 'content-type': 'text/html' } });
};

const srv = await startServer();
test.after(() => { globalThis.fetch = echtesFetch; return srv.close(); });
const B = srv.base;
const admin = await unlocked(B), pw = strongPw();
await registerStaff(admin, { name: 'PIM Verwaltung', email: TEST_ADMIN, passwort: pw });
assert.equal((await admin.post('/api/auth/mitarbeiter', { email: TEST_ADMIN, passwort: pw })).status, 200);
const RACK = { headers: { 'X-Bereich': 'rack' } };
const up = (weg, name, buf, extra = '') => admin.post(`/api/intern/pim/${weg}?name=${encodeURIComponent(name)}${extra}`, buf, RACK);
const catalog = await import('../server/lib/data/catalogService.js');
const zubehoer = async () => (await admin.get(`/api/konfigurator/schraenke/${HAUPT}/zubehoer`)).j.items.find(a => a.code === ZUB);

test('Lesen: Medien aus UDX.EDXF.MIME_INFO mit MIME_ROOT, Hauptbild zuerst, Dokumente getrennt', () => {
  const l = leseAnterosDatei(ERSTE, 'b.xml');
  assert.equal(l.format, 'xml');
  const m = l.produkte.find(p => p.code === ZUB).medien;
  assert.deepEqual(m.map(x => [x.datei, x.art, x.sort]), [['Zubehoer_jpg.webp', 'bild', 0], ['Anleitung.pdf', 'datenblatt', 1], ['fehlt.jpg', 'bild', 2]]);
  assert.equal(m[0].url, `${ROOT}Zubehoer_jpg.webp`);
  assert.equal(m[0].zweck, 'MD01 normal');
  // ohne MIME_ROOT: keine Adresse
  const ohne = leseAnterosDatei(Buffer.from(ERSTE.toString().replace(/<MIME_ROOT>.*<\/MIME_ROOT>/, '')), 'b.xml');
  assert.equal(ohne.produkte[0].medien[0].url, '');
});

test('Adressprüfung: nur https und nur freigegebene Server', () => {
  assert.equal(adressePruefen(`${ROOT}a.webp`).hostname, 'schaefer-werke.incony.de');
  assert.throws(() => adressePruefen('http://schaefer-werke.incony.de/a.webp'), /https/);
  assert.throws(() => adressePruefen('https://example.org/a.webp'), /nicht freigegeben/);
  assert.throws(() => adressePruefen('https://user:pw@schaefer-werke.incony.de/a.webp'), /Zugangsdaten/);
  assert.throws(() => adressePruefen('https://schaefer-werke.incony.de:8443/a.webp'), /Port/);
});

test('Import: Bilder kopiert, Dokument als Verweis, Fehler mit Grund, nichts deaktiviert; Schrankbild im Produkt', async () => {
  assert.equal((await up('importieren', 'r.xlsx', REIHE)).status, 200);
  assert.equal((await up('importieren', 'p.xlsx', PRODUKTE, '&reihe=is-1_serverracks&modus=voll&gruppe=1')).status, 200);
  assert.equal((await up('importieren', 'z.xlsx', ZUBEHOER, '&modus=voll')).status, 200);
  // von Hand gepflegtes Bild: bleibt vom Import unberührt
  assert.equal((await admin.put(`/api/intern/pim/artikel/${ZUB}/assets`, { art: 'bild', ref: 'https://intern.example/hand.webp' }, RACK)).status, 200);
  const v1 = (await catalog.productRow(ID)).published_version;

  const vorschau = await up('pruefen', 'b.xml', ERSTE, '&modus=voll');
  assert.equal(vorschau.status, 200, vorschau.text);
  assert.equal(vorschau.j.zaehler.bilder, 3); assert.equal(abrufe, 0, 'Prüfen lädt nichts');

  const r = await up('importieren', 'b.xml', ERSTE, '&modus=voll');
  assert.equal(r.status, 200, r.text);
  assert.equal(r.j.modus, 'delta', 'BMEcat ist immer eine Ergänzung');
  assert.equal(r.j.zaehler.deaktiviert, 0);
  assert.equal(r.j.zaehler.bilder, 3); assert.equal(r.j.zaehler.dokumente, 1);
  assert.equal(r.j.medien.kopiert, 2); assert.equal(r.j.medien.fehler, 1); assert.equal(r.j.medien.offen, 0);
  assert.match(r.j.medien.gruende[0].grund, /404/);
  assert.ok(r.j.meldungen.some(m => /ergänzen Bilder/.test(m.text)));

  const a = await zubehoer();
  assert.match(a.foto, /^\/media\/[a-z0-9]+\/bild$/);
  assert.equal(a.bilder.length, 2, 'kopiertes ANTEROS-Bild und von Hand gepflegtes');
  assert.equal(a.bilder[1], 'https://intern.example/hand.webp');
  assert.deepEqual(a.dokumente, [{ titel: 'Anleitung.pdf', zweck: 'MD22 Produktdatenblatt', url: `${ROOT}Anleitung.pdf` }]);

  // ohne Anmeldung abrufbar (Kunde im Konfigurator), neu kodiert als WebP
  const gast = await unlocked(B);
  const bild = await gast.get(a.foto, { raw: true });
  assert.equal(bild.status, 200); assert.equal(bild.headers.get('content-type'), 'image/webp');

  // Produktgruppe: Schrankbild steht im veröffentlichten Produkt
  const def = await catalog.publishedDefinition(ID);
  assert.equal(def.images.length, 1); assert.match(def.images[0], /^\/media\/[a-z0-9]+\/bild$/);
  assert.ok((await catalog.productRow(ID)).published_version > v1);
  assert.equal(def.rack.articles.length, 48, 'Ausführungen unverändert');

  const stand = (await admin.get('/api/intern/pim/medien', RACK)).j;
  assert.deepEqual(stand.bilder, { offen: 0, kopiert: 2, fehler: 1 }); assert.equal(stand.dokumente, 1);
});

test('Wiederholung lädt nichts erneut; entfallene Bilder werden inaktiv; Produkt behält Bilder ohne neue Version', async () => {
  const vorher = abrufe, v = (await catalog.productRow(ID)).published_version;
  const r = await up('importieren', 'b.xml', ERSTE, '&modus=voll');
  assert.equal(r.status, 200, r.text);
  assert.equal(abrufe - vorher, 1, 'nur das fehlerhafte Bild wird erneut versucht');
  assert.equal((await catalog.productRow(ID)).published_version, v);

  const ohne = bmecat([produkt(ZUB, [mime('Anleitung.pdf', 'MD22', 'Produktdatenblatt')])]);
  assert.equal((await up('importieren', 'b2.xml', ohne)).status, 200);
  const a = await zubehoer();
  assert.deepEqual(a.bilder, ['https://intern.example/hand.webp'], 'ANTEROS-Bild inaktiv, Handeintrag bleibt');
  assert.equal(a.foto, 'https://intern.example/hand.webp');
  // Schrank kam in b2.xml nicht vor: sein Bild bleibt
  assert.equal((await catalog.publishedDefinition(ID)).images.length, 1);
});

test('Galerie: Bild im Konfigurator zuordnen ersetzt das ANTEROS-Bild; leer = wieder ANTEROS; nur eigene Bilder', async () => {
  // Bild in die Medienbibliothek laden (wie die Galerie im Bearbeiten-Modus)
  const up2 = await admin.post('/api/intern/medien?name=galerie.png', await sharp({ create: { width: 20, height: 20, channels: 3, background: '#123456' } }).png().toBuffer(), RACK);
  assert.equal(up2.status, 200, up2.text);
  const url = up2.j.item.url;
  const setze = (code, u) => admin.put(`/api/intern/pim/artikel/${code}/bild`, { url: u }, RACK);
  // ANTEROS-Bild wieder aktiv machen (Test davor hat es entfernt)
  assert.equal((await up('importieren', 'b.xml', ERSTE)).status, 200);
  const anteros = (await zubehoer()).foto;
  assert.equal((await setze(ZUB, url)).status, 200);
  assert.equal((await zubehoer()).foto, url, 'zugeordnetes Bild steht vorn');
  assert.equal((await (await unlocked(B)).get(url, { raw: true })).status, 200, 'ohne Anmeldung abrufbar');
  assert.equal((await setze(ZUB, '')).status, 200);
  assert.equal((await zubehoer()).foto, anteros, 'leer = wieder das Bild aus ANTEROS');
  assert.equal((await setze(ZUB, 'https://example.org/x.png')).status, 400);
  assert.equal((await setze('B000000', url)).status, 404);
});

test('Eigene Kategorie im Bearbeiten-Modus: Möglichkeiten, Artikel aus dem Zubehör, Stückliste', async () => {
  const id = 'rack-is1-anteros';
  const r0 = (await admin.get(`/api/intern/produkte/${id}`, RACK)).j;
  const def = { ...r0.definition,
    groups: [...(r0.definition.groups || []), { id: 'k_dach', name: 'Dach' }],
    characteristics: [...(r0.definition.characteristics || []), { id: 'k_dach', name: 'Dach', group: 'k_dach', type: 'choice', display: 'cards', sapName: 'RK_K_DACH', default: 'ohne',
      values: [{ id: 'ohne', name: 'Ohne' }, { id: 'verbinder', name: 'Dachverbinder', description: 'Art.-Nr. 508080020' }] }],
    positions: [...(r0.definition.positions || []), { id: 'p_k_dach_verbinder', role: 'option', group: 'Dach', sap: 'B508080020', text: 'IS-1 Anreihsatz Dachverbinder', qty: 1, when: [{ c: 'k_dach', in: ['verbinder'] }] }] };
  const put = await admin.put(`/api/intern/produkte/${id}`, { definition: def, expectedRevision: r0.revision }, RACK);
  assert.equal(put.status, 200, put.text);
  const gespeichert = (await admin.get(`/api/intern/produkte/${id}`, RACK)).j.definition;
  assert.equal(gespeichert.characteristics.find(c => c.id === 'k_dach').values.length, 2);
  const { evaluateRack } = await import('../server/lib/rack-engine.js');
  const wahl = { width: 700, he: 43, depth: 1000, color: '9005' };
  const mit = evaluateRack(gespeichert, { ...wahl, k_dach: 'verbinder' }, 0).ev, ohne = evaluateRack(gespeichert, { ...wahl, k_dach: 'ohne' }, 0).ev;
  assert.ok(mit.bom.lines.some(l => l.sap === 'B508080020'), 'gewählte Möglichkeit bringt ihren Artikel in die Stückliste');
  assert.ok(!ohne.bom.lines.some(l => l.sap === 'B508080020'));
  assert.ok(mit.bom.lines.some(l => /^B5072/.test(l.sap)), 'Schrank bleibt in der Stückliste');
  // Veröffentlichen klappt (Prüfung der Produktdefinition ohne Fehler)
  const pub = await admin.post(`/api/intern/produkte/${id}/veroeffentlichen`, { notiz: 'Kategorie Dach', expectedRevision: (await admin.get(`/api/intern/produkte/${id}`, RACK)).j.revision }, RACK);
  assert.equal(pub.status, 200, pub.text);
  assert.ok((await catalog.publishedDefinition(id)).characteristics.some(c => c.id === 'k_dach'));
});
