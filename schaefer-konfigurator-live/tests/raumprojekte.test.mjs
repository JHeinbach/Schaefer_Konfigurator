/* =====================================================================
   Tests Raumprojekte im Konto und Raumanfrage (/api/raum/…, Migration 0013)
   Inhalt
     1. Kunde: anlegen, Liste, speichern mit Versionsprüfung (409 statt Überschreiben), Bereinigung, fremde Projekte unsichtbar
     2. Raumanfrage Kunde: je Spindart ein übermittelter Vorgang mit richtiger Stückzahl, E-Mails, Projekt „angefragt“
     3. Raumanfrage Gast: Kontakt und Einwilligung nötig; landet im Eingang des Vertriebs, Vorgang ↔ Raumprojekt
     4. Vertrieb: Vorgänge als Entwurf; Löschen landet im Papierkorb und kommt zurück
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer, unlocked, strongPw, TEST_ADMIN, registerStaff, registerCustomer, lastMail } from './helpers.mjs';
import { raumAusVorlage, wandFuellen, doppelreihe, STANDARD_WERTE } from '../shared/raumplan.js';

const srv = await startServer();
const B = srv.base;
test.after(() => srv.close());

/** Raum 8 × 6 m: Wand oben mit Art A gefüllt, Doppelreihe Art B mit Sitzbank */
function daten() {
  const raum = raumAusVorlage('rechteck', { B: 8000, T: 6000 });
  const typen = [{ id: 'ta', werte: { ...STANDARD_WERTE } }, { id: 'tb', werte: { ...STANDARD_WERTE, abteile: '2', abteilbreite: '400', unterbau: 'sitzbank', tuer: '7016' } }];
  const elemente = [...wandFuellen(raum, 0, 'ta', typen), ...doppelreihe({ x: 4000, y: 3400 }, 0, 'tb', typen, 3)];
  return { raum, varianten: [{ id: 'va', name: 'Variante A', typen, elemente, gang: 1200 }], aktiv: 'va' };
}
const adminPw = strongPw(), veraPw = strongPw();
let admin, vera, kunde, kunde2, gast, projekt;

test('Vorbereitung: Verwaltung, Vertrieb, zwei Kundenkonten, Gast', async () => {
  admin = await unlocked(B);
  await registerStaff(admin, { name: 'Admin Test', email: TEST_ADMIN, passwort: adminPw });
  assert.equal((await admin.post('/api/auth/mitarbeiter', { email: TEST_ADMIN, passwort: adminPw })).status, 200);
  await registerStaff(await unlocked(B), { name: 'Vera Vertrieb', email: 'vera@raum.schaefer.example', passwort: veraPw });
  const id = (await admin.get('/api/intern/team')).j.items.find(u => u.email === 'vera@raum.schaefer.example').id;
  assert.equal((await admin.put(`/api/intern/team/${id}`, { status: 'aktiv', role: 'vertrieb' })).status, 200);
  vera = await unlocked(B); assert.equal((await vera.post('/api/auth/mitarbeiter', { email: 'vera@raum.schaefer.example', passwort: veraPw })).status, 200);
  kunde = await unlocked(B);
  assert.equal((await registerCustomer(kunde, { firma: 'Umkleide GmbH', name: 'Uta Umkleide', email: 'uta@umkleide.example', passwort: strongPw(), einwilligung: true })).status, 200);
  kunde2 = await unlocked(B);
  assert.equal((await registerCustomer(kunde2, { firma: 'Andere AG', name: 'Anton Andere', email: 'anton@andere.example', passwort: strongPw(), einwilligung: true })).status, 200);
  gast = await unlocked(B);
});

/* 1. Kunde */
test('Kunde: anlegen, speichern mit Versionsprüfung, Bereinigung, fremde Projekte unsichtbar', async () => {
  assert.equal((await gast.get('/api/raum/projekte')).status, 401);
  const d = daten();
  const a = await kunde.post('/api/raum/projekte', { name: 'Umkleide Halle 3', daten: { ...d, fremd: 'weg', raum: { ...d.raum, boese: '<script>' } } });
  assert.equal(a.status, 200, a.text);
  projekt = a.j.item;
  assert.equal(projekt.version, 1); assert.equal(projekt.status, 'entwurf');
  assert.equal(projekt.daten.fremd, undefined); assert.equal(projekt.daten.raum.boese, undefined);
  assert.equal(projekt.daten.varianten[0].elemente.length, d.varianten[0].elemente.length);
  assert.equal((await kunde.get('/api/raum/projekte')).j.items.length, 1);
  // Speichern: Version steigt; veralteter Stand wird abgelehnt statt überschrieben
  const s1 = await kunde.put(`/api/raum/projekte/${projekt.id}`, { version: 1, name: 'Umkleide Halle 3', daten: d });
  assert.equal(s1.status, 200); assert.equal(s1.j.item.version, 2);
  const alt = await kunde.put(`/api/raum/projekte/${projekt.id}`, { version: 1, name: 'Überschreiben?', daten: d });
  assert.equal(alt.status, 409); assert.equal(alt.j.code, 'veraltet');
  assert.equal((await kunde.get(`/api/raum/projekte/${projekt.id}`)).j.item.name, 'Umkleide Halle 3');
  // ungültiger Raum
  assert.equal((await kunde.post('/api/raum/projekte', { name: 'kaputt', daten: { raum: { punkte: [{ x: 0, y: 0 }] }, varianten: [] } })).status, 400);
  // anderes Konto sieht nichts
  assert.equal((await kunde2.get(`/api/raum/projekte/${projekt.id}`)).status, 404);
  assert.equal((await kunde2.put(`/api/raum/projekte/${projekt.id}`, { version: 2, daten: d })).status, 404);
  assert.equal((await kunde2.get('/api/raum/projekte')).j.items.length, 0);
});

/* 2. Anfrage Kunde */
test('Raumanfrage Kunde: je Spindart ein übermittelter Vorgang, E-Mails, Projekt angefragt', async () => {
  const d = daten();
  const r = await kunde.post('/api/raum/anfrage', { projektId: projekt.id, name: 'Umkleide Halle 3', daten: d, variante: 'va', kommentar: 'Bitte mit Montage' });
  assert.equal(r.status, 200, r.text);
  assert.equal(r.j.vorgaenge.length, 2); assert.equal(r.j.projekt, projekt.id);
  const meine = (await kunde.get('/api/meine/konfigurationen')).j.items;
  const anzahlA = d.varianten[0].elemente.filter(e => e.typ === 'ta').length, anzahlB = d.varianten[0].elemente.filter(e => e.typ === 'tb').length;
  for (const [nr, n] of [[r.j.vorgaenge[0], anzahlA], [r.j.vorgaenge[1], anzahlB]]) {
    const c = meine.find(x => (x.quote_number || x.id) === nr);
    assert.ok(c, `Vorgang ${nr} im Portal`); assert.equal(c.status, 'uebermittelt'); assert.equal(Number(c.menge ?? c.quantity), n);
  }
  const p = (await kunde.get(`/api/raum/projekte/${projekt.id}`)).j.item;
  assert.equal(p.status, 'angefragt'); assert.deepEqual(p.vorgaenge, r.j.vorgaenge);
  const mail = await lastMail('uta@umkleide.example', 'raum-anfrage-bestaetigung');
  assert.ok(mail, 'Eingangsbestätigung'); assert.match(mail.text, /Umkleide Halle 3/); assert.match(mail.text, new RegExp(r.j.vorgaenge[0]));
  // leere Variante lässt sich nicht anfragen
  const leer = daten(); leer.varianten[0].elemente = [];
  assert.equal((await kunde.post('/api/raum/anfrage', { name: 'leer', daten: leer, variante: 'va' })).status, 400);
});

/* 3. Anfrage Gast */
test('Raumanfrage Gast: Kontakt nötig, landet im Eingang, Vorgang ↔ Raumprojekt', async () => {
  const d = daten();
  assert.equal((await gast.post('/api/raum/anfrage', { name: 'Gast-Umkleide', daten: d, variante: 'va' })).status, 400);
  assert.equal((await gast.post('/api/raum/anfrage', { name: 'Gast-Umkleide', daten: d, variante: 'va', kontakt: { name: 'Gerd Gast', email: 'gerd@gast.example' } })).status, 400, 'ohne Einwilligung');
  const r = await gast.post('/api/raum/anfrage', { name: 'Gast-Umkleide', daten: d, variante: 'va', kontakt: { name: 'Gerd Gast', unternehmen: 'Gast KG', email: 'gerd@gast.example' }, einwilligung: true });
  assert.equal(r.status, 200, r.text); assert.equal(r.j.vorgaenge.length, 2);
  assert.ok(await lastMail('gerd@gast.example', 'raum-anfrage-bestaetigung'));
  const liste = (await vera.get('/api/raum/projekte')).j.items;
  const g = liste.find(x => x.id === r.j.projekt);
  assert.ok(g, 'Vertrieb sieht die Gast-Anfrage'); assert.equal(g.status, 'angefragt'); assert.equal(g.kunde, 'Gast KG');
  const zu = await vera.get(`/api/raum/zu-vorgang/${r.j.vorgaenge[1]}`);
  assert.equal(zu.status, 200); assert.equal(zu.j.item.id, r.j.projekt);
  // Kunde sieht fremde Gast-Projekte nicht
  assert.equal((await kunde.get(`/api/raum/projekte/${r.j.projekt}`)).status, 404);
});

/* 4. Vertrieb, Papierkorb */
test('Vertrieb: Vorgänge als Entwurf; Löschen landet im Papierkorb und kommt zurück', async () => {
  const a = await vera.post('/api/raum/projekte', { name: 'Vertriebsplanung', daten: daten() });
  assert.equal(a.status, 200);
  const r = await vera.post('/api/raum/anfrage', { projektId: a.j.item.id, name: 'Vertriebsplanung', daten: daten(), variante: 'va' });
  assert.equal(r.status, 200, r.text); assert.equal(r.j.entwurf, true);
  const c = await vera.get(`/api/intern/konfigurationen/${r.j.vorgaenge[0]}`);
  assert.equal(c.status, 200); assert.equal(c.j.item.status, 'entwurf');
  // Kunde löscht sein Projekt → Papierkorb (gelöscht von Kunde …) → Verwaltung stellt wieder her
  assert.equal((await kunde.del(`/api/raum/projekte/${projekt.id}`)).status, 200);
  assert.equal((await kunde.get(`/api/raum/projekte/${projekt.id}`)).status, 404);
  const e = (await admin.get('/api/intern/papierkorb?suche=Halle')).j.items.find(x => x.art === 'room_projects');
  assert.ok(e, 'im Papierkorb'); assert.equal(e.typ, 'Raumprojekt'); assert.equal(e.bezeichnung, 'Umkleide Halle 3'); assert.match(e.geloeschtVon, /uta@umkleide\.example/);
  assert.equal((await admin.post(`/api/intern/papierkorb/${e.id}/wiederherstellen`)).status, 200);
  assert.equal((await kunde.get(`/api/raum/projekte/${projekt.id}`)).status, 200);
});
