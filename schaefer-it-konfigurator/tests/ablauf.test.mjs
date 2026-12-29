/* =====================================================================
   Gesamtablauf über den echten Server
   Inhalt: 1. Seiten  2. Konto und Rechte  3. Neues Produkt nur per Upload  4. Neue Version, Rückkehr, Bearbeiten
           5. Anfrage mit E-Mails  6. Codes und Warenkorb  7. Abwehr: kaputte Pakete, fremde Seiten, Pfadtricks  8. Teileverwaltung
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { server, browser, ordner, hochladen, totp, ROOT, DATEN } from './hilfen.mjs';

const s = await server(); test.after(() => s.ende());
const { ersterZugang } = await import('../server/konten.js');
const admin = browser(s.basis), gast = browser(s.basis), beispiel = () => ordner(path.join(ROOT, 'beispiele', 'materialschrank'));
const PW = 'nur-fuer-tests-' + Math.random().toString(36).slice(2);
let geheimnis = '';

test('Seiten: Auswahl, KL26 in jeder Schreibweise, 404, strenge CSP', async () => {
  for (const p of ['/', '/produkte', '/kl26', '/KL26', '/admin']) assert.equal((await gast.get(p)).status, 200, p);
  assert.equal((await gast.get('/gibt-es-nicht')).status, 404);
  const csp = (await gast.get('/kl26')).kopf.get('content-security-policy');
  assert.match(csp, /script-src 'self' 'sha256-/); assert.doesNotMatch(csp, /script-src[^;]*unsafe-inline/);
  const k = (await gast.get('/api/katalog')).j.produkte; assert.deepEqual(k.map(p => p.adresse), ['kl26']); assert.ok(k[0].bilder.length > 1);
  for (const b of k[0].bilder) assert.equal((await gast.get(b.bild)).status, 200, b.bild);
});

test('Konto: erster Zugang gilt einmal, ohne Anmeldung kein Admin', async () => {
  for (const [m, p] of [['get', '/api/admin/produkte'], ['post', '/api/admin/pakete/pruefen'], ['post', '/api/admin/dateien/fehlen'], ['get', '/api/admin/anfragen'], ['get', '/api/admin/team'], ['del', '/api/admin/produkte/kl26']]) assert.equal((await gast[m](p)).status, 401, p);
  const token = (await ersterZugang()).split('einladung=')[1], daten = { token, name: 'Test', email: 'admin@example.org', passwort: PW };
  assert.equal((await admin.post('/api/admin/einladung', { ...daten, passwort: 'kurz' })).status, 400);
  assert.equal((await admin.post('/api/admin/einladung', daten)).status, 200);
  assert.equal((await gast.post('/api/admin/einladung', { ...daten, email: 'boese@example.org' })).status, 404);
  assert.equal(await ersterZugang(), null);
  // Zwei-Faktor ist Pflicht: vorher nur die Einrichtung, sonst nichts
  assert.equal((await admin.get('/api/admin/produkte')).j.code, 'zweifaktor_noetig');
  geheimnis = (await admin.post('/api/admin/zweifaktor')).j.geheimnis;
  assert.equal((await admin.put('/api/admin/zweifaktor', { code: '000000' === totp(geheimnis) ? '111111' : '000000' })).status, 400);
  assert.equal((await admin.put('/api/admin/zweifaktor', { code: totp(geheimnis) })).status, 200);
  assert.equal((await admin.post('/api/admin/zweifaktor')).status, 409, 'eine eingerichtete App lässt sich nicht still austauschen');
  assert.equal((await admin.get('/api/admin/produkte')).status, 200);
  assert.equal((await gast.post('/api/admin/anmelden', { email: 'admin@example.org', passwort: 'falsch' })).status, 401);
  const b = browser(s.basis);
  assert.equal((await b.post('/api/admin/anmelden', { email: 'admin@example.org', passwort: PW })).j.zweiterSchritt, true);
  assert.equal((await b.post('/api/admin/anmelden', { email: 'admin@example.org', passwort: PW, code: totp(geheimnis) })).status, 401, 'derselbe Code gilt nur einmal');
  assert.equal((await b.post('/api/admin/anmelden', { email: 'admin@example.org', passwort: PW, code: totp(geheimnis, 1) })).j.konto.email, 'admin@example.org');
  assert.equal((await b.get('/api/admin/team')).status, 200);
  // Gemerktes Gerät: nach der Anmeldung mit Code reicht hier eine Woche lang das Passwort, auf einem anderen Gerät nicht
  assert.equal((await b.post('/api/admin/abmelden', {})).status, 200);
  const wieder = await b.post('/api/admin/anmelden', { email: 'admin@example.org', passwort: PW });
  assert.equal(wieder.j.konto?.email, 'admin@example.org', 'gemerktes Gerät braucht keinen Code'); assert.equal((await b.get('/api/admin/team')).status, 200);
  assert.equal((await b.post('/api/admin/anmelden', { email: 'admin@example.org', passwort: 'falsch' })).status, 401, 'das Passwort bleibt Pflicht');
  assert.equal((await browser(s.basis).post('/api/admin/anmelden', { email: 'admin@example.org', passwort: PW })).j.zweiterSchritt, true, 'neues Gerät braucht den Code');
  const { q } = await import('../server/db.js'); await q.tun("UPDATE geraete SET bis = now() - interval '1 minute'");
  assert.equal((await b.post('/api/admin/anmelden', { email: 'admin@example.org', passwort: PW })).j.zweiterSchritt, true, 'nach Ablauf wieder der Code');
});

test('Konto des früheren Konfigurators meldet sich mit seinem alten Passwort an', async () => {
  const { q } = await import('../server/db.js'), salz = crypto.randomBytes(16), wert = crypto.scryptSync('altes-passwort', salz, 32, { N: 32768, r: 8, p: 1, maxmem: 1 << 26 });
  await q.tun("INSERT INTO konten(email, name, passwort) VALUES('alt@example.org', 'Alt', $1)", `${salz.toString('base64')}.${wert.toString('base64')}`);
  const b = browser(s.basis);
  assert.equal((await b.post('/api/admin/anmelden', { email: 'alt@example.org', passwort: 'falsch' })).status, 401);
  assert.equal((await b.post('/api/admin/anmelden', { email: 'Alt@example.org', passwort: 'altes-passwort' })).j.konto.email, 'alt@example.org');
  assert.equal((await b.get('/api/admin/ich')).status, 200);
  assert.equal((await b.get('/api/admin/anfragen')).status, 403, 'ohne Zwei-Faktor keine Daten');
});

test('Neues Produkt nur per Upload: Entwurf, Veröffentlichen, Startseite – ohne Neustart', async () => {
  const { pruefung, uebernehmen } = await hochladen(admin, beispiel());
  assert.ok(pruefung.ok, JSON.stringify(pruefung.befunde)); assert.equal(pruefung.vorhanden, null); assert.deepEqual(pruefung.modelle[0].teile, ['Korpus', 'Fachboden', 'Tuer_links', 'Tuer_rechts']);
  assert.equal((await uebernehmen({})).j.version, 1);
  assert.equal((await gast.get('/materialschrank')).status, 404); assert.equal((await gast.get('/api/produkt/materialschrank?entwurf=1')).status, 401);
  const e = (await admin.get('/api/produkt/materialschrank?entwurf=1')).j.produkt; assert.equal((await admin.get(e.basis + 'aufbau.js')).status, 200);
  await admin.post('/api/admin/produkte/materialschrank/veroeffentlichen', { version: 1 });
  assert.equal((await gast.get('/materialschrank')).status, 200); assert.equal((await gast.get('/api/katalog')).j.produkte.length, 2);
  const js = await gast.get(e.basis + 'aufbau.js'); assert.match(js.kopf.get('content-type'), /javascript/); assert.match(js.kopf.get('cache-control'), /immutable/);
});

test('Neue Version: nur geänderte Datei schicken, Rest bleibt; alte Version zurückholen; im Browser bearbeiten', async () => {
  const d = JSON.parse(beispiel().get('produkt.json')); d.name = 'Materialschrank Neu';
  const { pruefung, uebernehmen } = await hochladen(admin, new Map([['produkt.json', Buffer.from(JSON.stringify(d))]]));
  assert.ok(pruefung.ok); assert.equal(pruefung.uebernommen.length, 6); assert.equal((await hochladen(admin, beispiel())).uebertragen, 0, 'Bekanntes wird nicht noch einmal übertragen');
  assert.equal((await hochladen(admin, new Map([['produkt.json', Buffer.from(JSON.stringify(d))]]), false)).pruefung.ok, false, 'ohne Übernahme fehlen Dateien');
  await uebernehmen({ live: true });
  const name = async () => (await gast.get('/api/produkt/materialschrank')).j.produkt.name;
  assert.equal(await name(), 'Materialschrank Neu');
  await admin.post('/api/admin/produkte/materialschrank/veroeffentlichen', { version: 1 }); assert.equal(await name(), 'Materialschrank (Beispiel)');
  const kaputt = await admin.put('/api/admin/produkte/materialschrank/datei', { pfad: 'aufbau.js', text: 'export default function (k) { return {' });
  assert.equal(kaputt.status, 422); assert.match(JSON.stringify(kaputt.j.details), /Schreibfehler/);
  assert.equal((await admin.put('/api/admin/produkte/materialschrank/datei', { pfad: 'produkt.json', text: JSON.stringify({ ...d, tagline: 'Neu' }) })).j.version, 3);
});

test('Große Dateien kommen in Teilen an und werden unverändert ausgeliefert', async () => {
  const m = beispiel(), gross = Buffer.concat([m.get('modelle/schrank.glb'), crypto.randomBytes(9 * 1024 * 1024)]); gross.writeUInt32LE(gross.length, 8);
  m.set('modelle/gross.glb', gross); const { pruefung, uebernehmen } = await hochladen(admin, m); assert.ok(pruefung.ok, JSON.stringify(pruefung.befunde));
  await uebernehmen({}); const { basis } = (await admin.get('/api/admin/produkte/materialschrank/dateien')).j;
  assert.ok((await admin.get(basis + 'modelle/gross.glb')).buf.equals(gross)); assert.equal((await gast.get(basis + 'modelle/gross.glb')).status, 404, 'Entwurf nur für Angemeldete'); assert.deepEqual(fs.readdirSync(path.join(DATEN, 'teile')), []);
});

test('Anfrage: zwei Produkte in einer Anfrage, Bestätigung und Vertriebsmail mit PDF, doppelt gesendet nur einmal', async () => {
  const bereiche = (await admin.get('/api/admin/team')).j.bereiche; assert.deepEqual(bereiche.map(b => b.id), ['betrieb', 'it']);
  assert.equal((await admin.put('/api/admin/bereiche', { bereiche: bereiche.map(b => ({ ...b, email: b.id === 'betrieb' ? 'vertrieb@example.org' : '' })) })).status, 200);
  const b = { anfrageId: 'abcdefgh-1', einwilligung: true, kommentar: 'Bitte <b>schnell</b>', kontakt: { name: 'Eva Muster', email: 'eva@example.org', unternehmen: '=1+1' }, positionen: [{ produkt: 'kl26', werte: { 'anzahl-abteile': '4', abteilbreite: '300' }, titel: 'Spind', menge: 3 }, { produkt: 'materialschrank', werte: { breite: '1200', preis: '1' }, titel: 'Schrank', menge: 1 }] };
  assert.equal((await gast.post('/api/anfrage', { ...b, einwilligung: false })).status, 400); assert.equal((await gast.post('/api/anfrage', { ...b, positionen: [{ produkt: 'x' }] })).status, 404);
  const r = await gast.post('/api/anfrage', b); assert.equal(r.status, 200, r.buf.toString()); assert.match(r.j.vorgang, /^A\d\d-\d{5}$/); assert.equal(r.j.vorgaenge.length, 2); assert.equal(r.j.bestaetigung, true);
  assert.equal((await gast.post('/api/anfrage', b)).j.vorgang, r.j.vorgang);
  const post = fs.readdirSync(path.join(DATEN, 'postausgang')).map(f => fs.readFileSync(path.join(DATEN, 'postausgang', f), 'utf8'));
  assert.equal(post.length, 2); assert.ok(post.some(m => /^To: eva@example\.org/m.test(m) && /^Reply-To: vertrieb@example\.org/m.test(m)), 'Kunde antwortet dem Vertrieb'); for (const m of post) { assert.match(m, /Angebotsunterlagen/); assert.doesNotMatch(m, /XLSX|Excel/); assert.doesNotMatch(m.slice(m.indexOf('Content-Type: text/html')), /<b>schnell/); }
  const a = (await admin.get('/api/admin/anfragen/' + r.j.vorgang)).j.anfrage; assert.equal(a.positionen[0].werte['anzahl-abteile'], '4'); assert.match(a.positionen[0].typ, /^KL26 4\//);
  assert.equal((await admin.get(`/api/admin/anfragen/${a.nr}/pdf/1`)).buf.subarray(0, 4).toString(), '%PDF');
  assert.match((await admin.get('/api/admin/anfragen/tabelle')).buf.toString(), /'=1\+1/);
  assert.equal((await admin.put('/api/admin/anfragen/' + a.nr, { status: 'erledigt' })).status, 200);
  // Einzelansicht: Sprung in den Konfigurator mit der gewählten Ausführung, Geschäftsbereich, Verlauf
  const v = (await admin.get('/api/admin/anfragen/' + a.nr)).j.anfrage, ziel = new URL(v.positionen[0].konfigurator, s.basis);
  assert.equal(ziel.pathname, '/kl26'); assert.equal(ziel.searchParams.get('anzahl-abteile'), '4'); assert.equal(ziel.searchParams.has('entwurf'), false);
  assert.equal(v.positionen[0].bereichName, 'SCHÄFER Betriebseinrichtungen'); assert.equal(v.kennung, undefined);
  assert.deepEqual(v.verlauf.map(x => [x.was, x.wer]), [['Status: Erledigt', 'Test']]);
  assert.equal((await admin.get('/api/admin/anfragen')).j.anfragen[0].positionen[0].bereich, 'SCHÄFER Betriebseinrichtungen');
});

test('Rollen: nur Anfragen, Produkte & Anfragen, Alles', async () => {
  const { link } = (await admin.post('/api/admin/team', { name: 'Vertrieb', email: 'vertrieb-konto@example.org', rolle: 'anfragen' })).j;
  const v = browser(s.basis), konto = (await v.post('/api/admin/einladung', { token: link.split('einladung=')[1], passwort: PW })).j.konto;
  assert.equal(konto.rolle, 'anfragen'); assert.deepEqual(konto.rechte, ['anfragen', 'planung']);
  // Zwei-Faktor ist Pflicht; ohne sie gäbe es überall „zweifaktor_noetig“ statt der Prüfung der Rolle
  const { geheimnis: g } = (await v.post('/api/admin/zweifaktor', {})).j; assert.equal((await v.put('/api/admin/zweifaktor', { code: totp(g) })).status, 200);
  assert.equal((await v.get('/api/admin/anfragen')).status, 200);
  for (const [m, p] of [['get', '/api/admin/produkte'], ['post', '/api/admin/pakete/pruefen'], ['post', '/api/admin/dateien/fehlen'], ['del', '/api/admin/produkte/kl26'], ['get', '/api/admin/ki-anleitung'], ['post', '/api/admin/team'], ['put', '/api/admin/bereiche'], ['put', '/api/admin/team/' + konto.id]]) assert.equal((await v[m](p, {})).status, 403, p);
  const eigen = (await v.get('/api/admin/team')).j; assert.deepEqual(eigen.team.map(k => k.email), ['vertrieb-konto@example.org']); assert.equal(eigen.bereiche, undefined);
  assert.equal((await admin.put('/api/admin/team/' + konto.id, { rolle: 'produkte' })).status, 200);
  assert.equal((await v.get('/api/admin/produkte')).status, 200); assert.equal((await v.post('/api/admin/team', { email: 'x@example.org' })).status, 403);
  assert.equal((await admin.put('/api/admin/team/' + konto.id, { rolle: 'chef' })).status, 400);
  const ich = (await admin.get('/api/admin/ich')).j.konto; assert.equal(ich.rolle, 'admin');
  assert.equal((await admin.put('/api/admin/team/' + ich.id, { rolle: 'anfragen' })).status, 400, 'eigene Rolle bleibt');
  // Neuer Link für ein bestehendes Konto lässt die Rolle, wie sie ist
  await admin.post('/api/admin/team', { name: 'Vertrieb', email: 'vertrieb-konto@example.org', rolle: 'admin' });
  assert.equal((await admin.get('/api/admin/team')).j.team.find(k => k.id === konto.id).rolle, 'produkte');
});

test('Codes und geteilter Warenkorb', async () => {
  const { nummer } = (await gast.post('/api/nummer', { produkt: 'kl26', werte: { 'anzahl-abteile': '2' } })).j, r = (await gast.get('/api/nummer/' + nummer.toLowerCase())).j;
  assert.equal(r.adresse, 'kl26'); assert.equal(r.werte['anzahl-abteile'], '2'); assert.equal((await gast.get('/api/nummer/XXXX-1234')).status, 404);
  const k = (await gast.post('/api/warenkorb/anlegen', { positionen: [{ id: '1', zustand: { _produkt: 'kl26', unterbau: 'sockel' }, adresse: 'kl26', titel: 'A', menge: 2 }] })).j;
  const o = (await browser(s.basis).post('/api/warenkorb/oeffnen', { schluessel: k.schluessel.toLowerCase() })).j; assert.equal(o.positionen[0].adresse, 'kl26'); assert.equal(o.nummer, k.nummer);
});

test('Abwehr: kaputte Pakete werden erklärt und nie übernommen', async () => {
  const mit = async (aendern, muster) => { const m = beispiel(); aendern(m); const { pruefung, uebernehmen } = await hochladen(admin, m, false); assert.equal(pruefung.ok, false); assert.match(pruefung.befunde.map(b => b.text).join('\n'), muster); assert.equal((await uebernehmen({ live: true })).status, 422); };
  const p = (m, f) => { const d = JSON.parse(m.get('produkt.json')); f(d); m.set('produkt.json', Buffer.from(JSON.stringify(d))); }, code = t => m => m.set('aufbau.js', Buffer.concat([m.get('aufbau.js'), Buffer.from(t)]));
  await mit(m => m.delete('aufbau.js'), /aufbau\.js fehlt/);
  await mit(m => p(m, d => { d.adresse = 'admin'; d.id = 'neu1'; }), /braucht der Konfigurator selbst/);
  await mit(m => p(m, d => { d.adresse = 'kl26'; d.id = 'neu2'; }), /gehört schon zu/);
  await mit(m => p(m, d => { d.start = { breite: '999' }; }), /Startausführung/);
  await mit(m => m.delete('bilder/fluegeltuerschrank.webp'), /fehlt im Paket/);
  await mit(m => m.set('modelle/schrank.glb', Buffer.from('ISO-10303-21; STEP-Datei')), /Keine GLB-Datei/);
  await mit(code("\nimport x from 'https://boese.example/x.js';"), /nicht möglich|Internet/);
  await mit(code('\nconst x = "http://www.w3.org.boese.example/x.js", svg = "http://www.w3.org/2000/svg";'), /Internet/);
  await mit(code("\nfetch('/api/admin/team');"), /Netzwerkzugriffe/);
  await mit(code("\nimport './fehlt.js';"), /fehlt im Paket/);
});
test('Abwehr: fremde Seiten, Pfadtricks, Dateiarten', async () => {
  assert.equal((await admin.post('/api/admin/pakete/pruefen', {}, { origin: 'https://boese.example' })).status, 403); assert.equal((await admin.post('/api/admin/pakete/pruefen', {}, { 'X-SKP': '0' })).status, 403);
  const x = Buffer.from('x'), xs = crypto.createHash('sha256').update(x).digest('hex');
  for (const pfad of ['../x.js', '/etc/x.js', 'a/../../x.js', 'x.html', 'x.svg', '.env', 'a b.js']) assert.equal((await admin.post('/api/admin/pakete/pruefen', { dateien: [{ pfad, sha: xs }] })).status, 400, pfad);
  assert.equal((await admin.put(`/api/admin/dateien/${xs}?endung=.html`, x)).status, 400); assert.equal((await admin.put('/api/admin/dateien/..%2f..%2fx?endung=.js', x)).status, 400);
  assert.equal((await admin.put(`/api/admin/dateien/${'0'.repeat(64)}?endung=.js`, x)).status, 400, 'falsche Prüfsumme'); assert.equal((await admin.put(`/api/admin/dateien/${xs}?endung=.js`, Buffer.alloc(5 * 1024 * 1024))).status, 413);
  for (const u of ['/pakete/kl26/..%2f..%2fgeheimnis.txt', '/app/..%2fserver%2fstart.js', '/gemeinsam/..%2f.env', '/app/admin.html']) assert.equal((await gast.get(u)).status, 404, u);
  assert.equal((await admin.del('/api/admin/produkte/materialschrank')).status, 200); assert.equal((await gast.get('/materialschrank')).status, 404); assert.equal((await admin.get('/api/admin/anfragen')).j.anfragen.length, 1);
});

test('Teileverwaltung: Adminrechte, Einzelabruf, Varianten-Upload und parallele Änderungen', async () => {
  const basis = '/api/admin/produkte/kl26/teil';
  for (const [m, u] of [['get', basis + 'e'], ['get', basis], ['put', basis]]) assert.equal((await gast[m](u)).status, 401);
  const seite = await gast.get('/admin');
  assert.match(seite.kopf.get('content-security-policy'), /script-src 'self' 'sha256-/);
  for (const f of ['admin.js', 'teile.js', 'teile.css', 'vorschau.js', 'symbole.js']) assert.equal((await gast.get('/app/admin/' + f)).status, 200);
  const v = (await admin.get(basis + 'e')).j, pfad = 'modelle/bausatz.glb';
  const nr = v.dateien.find(x => x.pfad === pfad).baum.find(t => t.name === 'fachboden').nr;
  const url = basis + '?' + new URLSearchParams({ pfad, nr, version: v.version });
  const a = await admin.get(url);
  assert.equal(a.status, 200); assert.equal(a.kopf.get('content-type'), 'model/gltf-binary');
  const { anpassen, modellLesen } = await import('../server/modell.js');
  const neu = [];
  for (const mm of [1, 2]) {
    const b = await anpassen(await modellLesen(a.buf), [100, 0, mm, 0]);
    const sha = crypto.createHash('sha256').update(b).digest('hex');
    assert.equal((await admin.put('/api/admin/dateien/' + sha + '?endung=.glb', b)).status, 200);
    neu.push({ name: 'Fachboden ' + mm + '.glb', sha });
  }
  const stand = { version: v.version, stand: v.stand, pfad, nr, neu };
  assert.equal((await admin.put(basis, stand, { 'X-SKP': '0' })).status, 403);
  const antworten = await Promise.all(neu.map(x => admin.put(basis, { ...stand, aktiv: x.sha })));
  assert.deepEqual(antworten.map(x => x.status).sort(), [200, 409]);
  const entwurf = (await admin.get(basis + 'e')).j;
  assert.equal(entwurf.version, v.version + 1);
  assert.equal(entwurf.varianten[0].liste.length, 3);
  assert.equal((await admin.get(url + '&sha=' + neu[0].sha)).status, 400, 'Keine Variante aus einem anderen Stand');
  const abruf = basis + '?' + new URLSearchParams({ pfad, nr, version: entwurf.version, sha: neu[1].sha });
  assert.equal(crypto.createHash('sha256').update((await admin.get(abruf)).buf).digest('hex'), neu[1].sha);
  assert.equal((await gast.get('/api/produkt/kl26')).j.produkt.version, v.version);
  assert.equal((await admin.get('/api/produkt/kl26?entwurf=1')).j.produkt.version, entwurf.version);
});

test('Konfiguration und Teileregeln gemeinsam als Entwurf speichern, ändern und veröffentlichen', async () => {
  const basis = '/api/admin/produkte/kl26', lesen = async () => (await admin.get(basis + '/teile')).j;
  const v = await lesen(), live = (await gast.get('/api/produkt/kl26')).j.produkt;
  const d = (await admin.get(v.basis + 'produkt.json')).j;
  const pfad = 'modelle/bausatz.glb', baum = v.dateien.find(f => f.pfad === pfad).baum;
  const { nr, name, materialien } = baum.find(t => t.name === 'fachboden');
  const ziele = ['stangenhalter-links', 'stangenhalter-rechts', 'haken'].map(name => ({ pfad, nr: baum.find(t => t.name === name).nr, name }));
  const speichern = stand => admin.put(basis + '/datei', { pfad: 'produkt.json', version: stand.version, stand: stand.stand, text: JSON.stringify(d) });
  d.rules[0].message = 'Zwei Türen je Abteil.';
  d.teilregeln = [{ pfad, nr, name, when: [{ c: 'abteilbreite', in: ['400'] }], skalierung: [100, 100, 90],
    versatz: [0, 10, 0], oberflaeche: { wert: '5010', material: materialien[0] } },
    { ziele, oberflaeche: { wert: '9005' } }];
  assert.equal((await speichern(v)).status, 200);
  const neu = await lesen();
  assert.equal(neu.version, v.version + 1);
  assert.deepEqual(neu.varianten, v.varianten);
  assert.deepEqual(neu.dateien.filter(f => f.pfad !== 'produkt.json'), v.dateien.filter(f => f.pfad !== 'produkt.json'));
  assert.deepEqual((await gast.get('/api/produkt/kl26')).j.produkt, live);
  assert.equal((await gast.get('/api/produkt/kl26?entwurf=1')).status, 401);
  assert.deepEqual((await admin.get('/api/produkt/kl26?entwurf=1')).j.produkt.teilregeln, d.teilregeln);
  d.teilregeln[0].skalierung[0] = 0;
  assert.equal((await speichern(neu)).status, 422);
  assert.equal((await lesen()).version, neu.version);
  d.teilregeln[0].skalierung[0] = 105;
  d.teilregeln[1].ziele.pop();
  d.teilregeln[0].oberflaeche = { bild: d.startseite[0].bild };
  assert.equal((await speichern(v)).status, 409);
  assert.equal((await speichern(neu)).status, 200);
  const stand = await lesen();
  assert.deepEqual((await admin.get(stand.basis + 'produkt.json')).j, d);
  assert.equal((await admin.post(basis + '/veroeffentlichen', { version: stand.version })).status, 200);
  const danach = (await gast.get('/api/produkt/kl26')).j.produkt;
  assert.deepEqual(danach.teilregeln, d.teilregeln);
  assert.deepEqual(danach.rules, d.rules);
  assert.equal((await admin.post(basis + '/veroeffentlichen', { version: live.version })).status, 200);
});
