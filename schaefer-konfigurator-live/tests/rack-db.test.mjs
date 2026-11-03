/* =====================================================================
   SCHÄFER Konfigurator Live – Rack-Bereich in der Datenbank
   ---------------------------------------------------------------------
   Inhalt
     1. Erstbefüllung: sechs Rack-Produkte (Bereich „rack“), Kataloge je Bereich getrennt
     2. Speichern: Mitarbeiter und Kunde speichern Rack-Konfigurationen; der Server rechnet mit der Rack-Engine
        (Browserpreise werden ignoriert), Positionen mit Bestellnummer, Endproduktnummer, Merkmalsbewertung
     3. Listen je Bereich: /intern sieht keine Rack-Vorgänge, /rack/intern keine der Betriebseinrichtung
     4. Produktpflege: anlegen nur im eigenen Bereich, Prüfung, Preis ändern, veröffentlichen, neuer Preis gilt
     5. Gäste: keine Rack-Anfragen ohne Konto; Rack-Produkte nicht im Konfigurator Betriebseinrichtung
     6. Kundenportal: lädt für angemeldete Kunden, Rack-Vorgänge öffnen im Rack-Konfigurator
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer, client, unlocked, strongPw, TEST_ADMIN, registerStaff, registerCustomer } from './helpers.mjs';

const srv = await startServer();
const B = srv.base;
test.after(() => srv.close());

const staff = await unlocked(B);
const pw = strongPw();
assert.equal((await registerStaff(staff, { name: 'Rack Verwaltung', email: TEST_ADMIN, passwort: pw })).status, 200);
assert.equal((await staff.post('/api/auth/mitarbeiter', { email: TEST_ADMIN, passwort: pw })).status, 200);
const RACK = { headers: { 'X-Bereich': 'rack' } };
const rackGet = (c, p) => c.get(p, RACK);
const rackPost = (c, p, b) => c.post(p, b, RACK);

/* 1. Erstbefüllung */
test('Sechs Rack-Produkte im Bereich rack; Katalog Betriebseinrichtung ohne Racks', async () => {
  // Echte Daten (Standard): nur das IS-1 Serverrack aus dem ANTEROS-Export
  const echt = await rackGet(staff, '/api/katalog');
  assert.deepEqual(echt.j.items.map(i => i.id), ['rack-is1-anteros']);
  assert.equal(echt.j.items[0].herkunft, 'echt'); assert.equal(echt.j.items[0].definition.rack.articles.length, 48);
  assert.equal((await staff.put('/api/intern/kundensicht', { datenquelle: 'generiert' })).status, 200);
  const rack = await rackGet(staff, '/api/katalog');
  assert.equal(rack.status, 200);
  assert.deepEqual(rack.j.items.map(i => i.id).sort(), ['rack-is1colo', 'rack-is1ip54', 'rack-is1network', 'rack-is1server', 'rack-nt', 'rack-px']);
  for (const i of rack.j.items) { assert.equal(i.area, 'rack'); assert.equal(i.definition.engine, 'rack'); assert.ok(i.definition.rack.presets.length >= 3, i.id); }
  const betrieb = await staff.get('/api/katalog');
  assert.ok(betrieb.j.items.length > 0);
  assert.ok(betrieb.j.items.filter(i => !i.external).every(i => i.area === 'betrieb'));
  // Einstieg für Kunden: Rack-Bereich nur als Verweis-Kachel (kein Rack-Produkt im Betriebskatalog), nur wenn freigegeben
  assert.deepEqual(betrieb.j.items.filter(i => i.external).map(i => [i.id, i.external]), [['it-racks', '/rack']]);
  const guest = await unlocked(B);
  assert.ok((await guest.get('/api/katalog')).j.items.some(i => i.external === '/rack'), 'Entwicklerzugang erreicht beide Kundenbereiche');
  const prod = await rackGet(staff, '/api/intern/produkte');
  assert.equal(prod.j.items.length, 7, 'Mitarbeiterliste zeigt echte und generierte Produkte'); assert.equal(prod.j.bereich, 'rack'); assert.equal(prod.j.grundmodelle.length, 6);
  assert.ok((await staff.get('/api/intern/produkte')).j.items.every(p => p.area === 'betrieb'));
});

/* 2. Speichern */
let staffQuote = '';
test('Mitarbeiter speichert Rack-Konfiguration: Server rechnet neu, Browserpreise wirken nicht', async () => {
  const values = { product: 'rack-nt', model: 'nt', ntVariant: 'std', he: 12, depth: 500, base: 'wall', pdu: { cls: 'none' }, rms: 'none', sensors: {}, unit: 1, price: 0.01 };
  const r = await rackPost(staff, '/api/intern/konfigurationen', { productId: 'rack-nt', values, title: 'NT Box Etagenverteiler', quantity: 2 });
  assert.equal(r.status, 200, r.text);
  staffQuote = r.j.item.id;
  const d = await rackGet(staff, `/api/intern/konfigurationen/${staffQuote}`);
  const it = d.j.item;
  assert.equal(it.bereich, 'rack');
  assert.match(it.nummer, /^RNT-[0-9A-Z]{8}-[0-9A-Z]$/);
  // NT Box 12 HE, T 500, vormontiert: öffentlicher Shop-Preis 379 €, Wandmontageset 26,99 €
  const main = it.positionen[0];
  assert.equal(main.sapMaterial, '7312500'); assert.equal(main.listenpreis, 379); assert.equal(main.menge, 2);
  const wall = it.positionen.find(p => p.sapMaterial === '7100900');
  assert.equal(wall.listenpreis, 26.99);
  assert.equal(it.summen.vollstaendig, true);
  assert.equal(it.summen.netto, (379 + 26.99) * 2);
  assert.ok(it.summary.rows.some(x => x.c === 'hoehe' && x.v.startsWith('12 HE')));
  assert.equal(it.values.price, undefined, 'unbekannte Felder aus dem Browser werden verworfen');
});
test('Kunde speichert und sendet eine Rack-Konfiguration; Portal kennt den Bereich', async () => {
  const k = await unlocked(B);
  assert.equal((await registerCustomer(k, { firma: 'Rechenzentrum GmbH', name: 'Rita Rack', email: 'rita@rz.example', passwort: strongPw(), einwilligung: true })).status, 200);
  const r = await rackPost(k, '/api/meine/konfigurationen', { productId: 'rack-px', values: { product: 'rack-px', model: 'px', width: 600, he: 43, depth: 800 }, title: 'PX Serverraum', quantity: 1, submit: true });
  assert.equal(r.status, 200, r.text);
  assert.equal(r.j.item.status, 'uebermittelt');
  const list = await k.get('/api/meine/konfigurationen');
  assert.ok(list.j.items.some(i => i.id === r.j.item.id && i.bereich === 'rack'));
});

/* 3. Listen je Bereich */
test('Listen und Kennzahlen je Bereich getrennt, Kunden gemeinsam', async () => {
  const rack = await rackGet(staff, '/api/intern/konfigurationen?filter=alle');
  const betrieb = await staff.get('/api/intern/konfigurationen?filter=alle');
  assert.ok(rack.j.items.length >= 2 && rack.j.items.every(i => i.bereich === 'rack'));
  assert.ok(betrieb.j.items.every(i => i.bereich === 'betrieb'));
  assert.ok(!betrieb.j.items.some(i => i.id === staffQuote));
  const ue = await rackGet(staff, '/api/intern/uebersicht');
  assert.equal(ue.j.bereich, 'rack'); assert.ok(ue.j.zuletzt.every(i => i.bereich === 'rack'));
  const kunden = await rackGet(staff, '/api/intern/kunden?filter=alle');
  assert.ok(kunden.j.items.some(x => x.firma === 'Rechenzentrum GmbH'));
});

/* 4. Produktpflege */
test('Rack-Produkt anlegen nur im Rack-Bereich; Preis ändern, prüfen, veröffentlichen', async () => {
  assert.equal((await staff.post('/api/intern/produkte', { name: 'Falsch', vorlage: 'rack:px' })).status, 400);
  assert.equal((await rackPost(staff, '/api/intern/produkte', { name: 'Falsch', vorlage: 'spind' })).status, 400);
  const c = await rackPost(staff, '/api/intern/produkte', { name: 'PX Rack Rechenzentrum', vorlage: 'rack:px' });
  assert.equal(c.status, 200, c.text);
  const id = c.j.id;
  let p = await rackGet(staff, `/api/intern/produkte/${id}`);
  const def = p.j.definition;
  assert.equal(def.engine, 'rack'); assert.equal(def.rack.model, 'px');
  assert.ok(def.rack.presets.every(x => x.id.startsWith('pxrackrechen')), 'Vorlagen-Kennungen je Produkt eindeutig');
  // ungültige Einschränkung wird gemeldet
  const bad = { ...def, rack: { ...def.rack, allowed: { ...def.rack.allowed, widths: [700] } } };
  const s1 = await staff.put(`/api/intern/produkte/${id}`, { definition: bad, expectedRevision: p.j.revision }, RACK);
  assert.ok(s1.j.issues.some(i => i.level === 'fehler' && i.area === 'Ausführungen'));
  // gültig: nur 600 mm Breite – ein Testvorgang mit dem Entwurf zeigt die Bestellnummer des Schranks
  const good = { ...def, rack: { ...def.rack, allowed: { ...def.rack.allowed, widths: [600] } } };
  const s2 = await staff.put(`/api/intern/produkte/${id}`, { definition: good, expectedRevision: s1.j.revision }, RACK);
  assert.equal(s2.j.issues.filter(i => i.level === 'fehler').length, 0, JSON.stringify(s2.j.issues));
  const values = { product: id, model: 'px', width: 800, he: 43, depth: 800, doorFront: 'glass', doorRear: 'steel' };
  const t = await rackPost(staff, '/api/intern/konfigurationen', { productId: id, values, entwurf: true });
  assert.equal(t.status, 200, t.text);
  const td = (await rackGet(staff, `/api/intern/konfigurationen/${t.j.item.id}`)).j.item;
  assert.equal(td.values.width, 600, 'Einschränkung des Produkts greift beim Speichern');
  const art = td.positionen[0].sapMaterial;
  assert.match(art, /^B756/);
  const priced = { ...good, rack: { ...good.rack, prices: { ...good.rack.prices, [art]: 777.5 } } };
  const s3 = await staff.put(`/api/intern/produkte/${id}`, { definition: priced, expectedRevision: s2.j.revision }, RACK);
  const pub = await rackPost(staff, `/api/intern/produkte/${id}/veroeffentlichen`, { notiz: 'Test', expectedRevision: s3.j.revision });
  assert.equal(pub.status, 200, pub.text); assert.equal(pub.j.version, 1);
  const q = await rackPost(staff, '/api/intern/konfigurationen', { productId: id, values });
  const d = await rackGet(staff, `/api/intern/konfigurationen/${q.j.item.id}`);
  assert.equal(d.j.item.productVersion, 1);
  assert.equal(d.j.item.positionen[0].listenpreis, 777.5);
});

/* 5. Gäste und andere Konfiguratoren */
test('Gäste: Rack-Anfrage nach Entwicklerzugang; Rack-Produkte nicht im Konfigurator Betriebseinrichtung', async () => {
  const g = await unlocked(B);
  const r = await g.post('/api/anfrage', { productId: 'rack-nt', values: {}, einwilligung: true, kontakt: { name: 'Gast', email: 'gast@gast.example' } });
  assert.equal(r.status, 200, r.text);
  assert.equal((await staff.get('/api/produkt/rack-px')).status, 404);
  assert.equal((await rackGet(staff, '/api/produkt/rack-px')).status, 200);
  assert.equal((await rackGet(staff, '/api/produkt/spind')).status, 404);
  assert.equal((await client(B).get('/api/katalog?bereich=rack')).status, 401);
});

/* 6. Kundenportal */
test('Kundenportal: Filter vor dem ersten await definiert (sonst leere Seite), Rack-Vorgänge öffnen /rack', async () => {
  const fs = await import('node:fs');
  const html = fs.readFileSync(new URL('../public/portal.html', import.meta.url), 'utf8');
  const firstAwait = html.search(/^await /m), groups = html.indexOf('const inGroup');
  assert.ok(groups > 0 && groups < firstAwait, 'inGroup muss vor dem ersten top-level await stehen');
  assert.match(html, /c\.bereich === 'rack' \? `\/rack\?vorgang=/);
});

/* 7. Darstellung im gemeinsamen Assistenten */
test('Bearbeitete Rack-Punkte werden im Entwurf gespeichert und als neue Produktversion veröffentlicht', async () => {
  const made = await rackPost(staff, '/api/intern/produkte', { name: 'Rack mit eigenen Türpunkten', vorlage: 'rack:is1server' });
  assert.equal(made.status, 200);
  const id = made.j.id, p = await rackGet(staff, `/api/intern/produkte/${id}`), def = p.j.definition;
  def.model.rackButtons = { front: { label: 'Servicetür', offset: [0, .1, .02] }, rear: { enabled: false } };
  const saved = await staff.put(`/api/intern/produkte/${id}`, { definition: def, expectedRevision: p.j.revision }, RACK);
  assert.equal(saved.status, 200); assert.equal(saved.j.issues.filter(i => i.level === 'fehler').length, 0);
  const pub = await rackPost(staff, `/api/intern/produkte/${id}/veroeffentlichen`, { expectedRevision: saved.j.revision });
  assert.equal(pub.status, 200);
  const publicDef = await rackGet(staff, `/api/produkt/${id}`);
  assert.deepEqual(publicDef.j.definition.model.rackButtons, def.model.rackButtons);
});
