/* =====================================================================
   SCHÄFER Konfigurator Live – Zusammenarbeit in Echtzeit
   ---------------------------------------------------------------------
   Inhalt
     1. Team-Freigabe: Vera teilt eine Konfiguration mit Rolf – vorher sieht er sie nicht, danach
        unter „Meine“ und „Mit mir geteilt“; nur Betreuung/Verwaltung beendet fremde Freigaben
     2. Gleichzeitig bearbeiten: zwei Personen ändern verschiedene Merkmale auf demselben Stand –
        beide Änderungen bleiben erhalten (zusammengeführt statt abgelehnt), Regeln rechnet der Server
     3. Anwesenheit: wer gerade dabei ist; verlassen meldet ab
     4. Mit dem Kunden: Kunde und Vertrieb sehen die Änderungen des anderen sofort (Revision + Werte);
        abgeschlossene Vorgänge lehnen Änderungen verständlich ab
     5. Änderungsstand für Listen ändert sich bei jeder sichtbaren Änderung; Verlauf fasst zusammen
     6. Papierkorb: gelöschtes Teammitglied kommt samt Team-Freigaben zurück
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer, unlocked, strongPw, TEST_ADMIN } from './helpers.mjs';

const srv = await startServer();
const B = srv.base;
test.after(() => srv.close());

let admin, vera, rolf, kunde, veraId, rolfId, nr;
const enc = encodeURIComponent;

test('Vorbereitung: Verwaltung, zwei Vertriebskonten, ein Kundenkonto', async () => {
  const adminPw = strongPw();
  admin = await unlocked(B);
  await admin.post('/api/auth/mitarbeiter/registrieren', { name: 'Admin Test', email: TEST_ADMIN, passwort: adminPw });
  assert.equal((await admin.post('/api/auth/mitarbeiter', { email: TEST_ADMIN, passwort: adminPw })).status, 200);
  const pws = {};
  for (const [email, name] of [['vera@team.schaefer.example', 'Vera Vertrieb'], ['rolf@team.schaefer.example', 'Rolf Vertrieb']]) {
    pws[email] = strongPw();
    await (await unlocked(B)).post('/api/auth/mitarbeiter/registrieren', { name, email, passwort: pws[email] });
    const id = (await admin.get('/api/intern/team')).j.items.find(u => u.email === email).id;
    assert.equal((await admin.put(`/api/intern/team/${id}`, { status: 'aktiv', role: 'vertrieb' })).status, 200);
  }
  const team = (await admin.get('/api/intern/team')).j.items;
  veraId = team.find(u => u.email === 'vera@team.schaefer.example').id; rolfId = team.find(u => u.email === 'rolf@team.schaefer.example').id;
  vera = await unlocked(B); assert.equal((await vera.post('/api/auth/mitarbeiter', { email: 'vera@team.schaefer.example', passwort: pws['vera@team.schaefer.example'] })).status, 200);
  rolf = await unlocked(B); assert.equal((await rolf.post('/api/auth/mitarbeiter', { email: 'rolf@team.schaefer.example', passwort: pws['rolf@team.schaefer.example'] })).status, 200);
  kunde = await unlocked(B);
  assert.equal((await kunde.post('/api/auth/kunde/registrieren', { firma: 'Live GmbH', name: 'Lena Live', email: 'lena@live.example', passwort: strongPw(), einwilligung: true })).status, 200);
});

/* 1. Team-Freigabe */
test('Team-Freigabe: erst nach dem Teilen sieht Rolf Veras Konfiguration – unter „Meine“ und „Mit mir geteilt“', async () => {
  const c = await vera.post('/api/intern/konfigurationen', { productId: 'spind', values: { abteile: '3', abteilbreite: '300' }, title: 'Umkleide Werk 3' });
  assert.equal(c.status, 200); nr = c.j.item.id;
  assert.equal((await rolf.get(`/api/intern/konfigurationen/${enc(nr)}`)).status, 404);
  assert.equal((await rolf.get(`/api/live/vorgang/${enc(nr)}`)).status, 404);
  assert.ok(!(await rolf.get('/api/intern/konfigurationen?filter=meine')).j.items.some(i => i.id === nr));

  const m0 = await vera.get(`/api/intern/konfigurationen/${enc(nr)}/mitglieder`);
  assert.equal(m0.status, 200); assert.deepEqual(m0.j.mitglieder, []);
  assert.ok(m0.j.team.some(t => t.id === rolfId), 'Rolf ist auswählbar'); assert.ok(!m0.j.team.some(t => t.id === veraId), 'nicht man selbst');

  const m1 = await vera.post(`/api/intern/konfigurationen/${enc(nr)}/mitglieder`, { profil: rolfId });
  assert.equal(m1.status, 200); assert.deepEqual(m1.j.mitglieder.map(m => m.id), [rolfId]); assert.ok(!m1.j.team.some(t => t.id === rolfId));
  // doppelt teilen schadet nicht
  assert.equal((await vera.post(`/api/intern/konfigurationen/${enc(nr)}/mitglieder`, { profil: rolfId })).j.mitglieder.length, 1);

  const d = await rolf.get(`/api/intern/konfigurationen/${enc(nr)}`);
  assert.equal(d.status, 200); assert.deepEqual(d.j.item.mitglieder.map(m => m.name), ['Rolf Vertrieb']);
  assert.ok(d.j.events.some(e => e.intern && /mit Rolf Vertrieb geteilt/.test(e.text)), 'Verlauf vermerkt die Freigabe');
  const meine = (await rolf.get('/api/intern/konfigurationen?filter=meine')).j.items.find(i => i.id === nr);
  assert.ok(meine, 'unter „Meine“'); assert.equal(meine.team, 1);
  assert.ok((await rolf.get('/api/intern/konfigurationen?filter=geteilt')).j.items.some(i => i.id === nr), 'unter „Mit mir geteilt“');
  assert.ok(!(await vera.get('/api/intern/konfigurationen?filter=geteilt')).j.items.some(i => i.id === nr), 'Vera betreut, ist nicht „geteilt“');

  // Rolf darf Vera nicht entfernen (nur Betreuung/Verwaltung beenden fremde Freigaben)
  const no = await rolf.del(`/api/intern/konfigurationen/${enc(nr)}/mitglieder/${veraId}`);
  assert.equal(no.status, 403); assert.ok(no.j.hinweis);
  // Unbekannte Person: verständlicher Fehler
  const bad = await vera.post(`/api/intern/konfigurationen/${enc(nr)}/mitglieder`, { profil: '00000000-0000-4000-8000-000000000000' });
  assert.equal(bad.status, 404); assert.equal(bad.j.code, 'mitglied_fehlt');
});

/* 2. Gleichzeitig bearbeiten */
test('Gleichzeitig bearbeiten: Änderungen zweier Personen auf demselben Stand werden zusammengeführt, nichts geht verloren', async () => {
  const a = await vera.get(`/api/live/vorgang/${enc(nr)}?sitzung=veratab01&ort=konfigurator`);
  const b = await rolf.get(`/api/live/vorgang/${enc(nr)}?sitzung=rolftab01&ort=konfigurator`);
  assert.equal(a.status, 200); assert.equal(a.j.revision, b.j.revision); assert.equal(a.j.editierbar, true);
  const base = a.j.revision;

  const r1 = await vera.post(`/api/live/vorgang/${enc(nr)}`, { set: { korpus: '9006' }, sitzung: 'veratab01' });
  assert.equal(r1.status, 200); assert.equal(r1.j.werte.korpus, '9006');
  // Rolf hat Veras Änderung noch nicht gesehen und ändert ein anderes Merkmal – kein Konflikt, beides bleibt
  const r2 = await rolf.post(`/api/live/vorgang/${enc(nr)}`, { set: { tuer: '1021' }, sitzung: 'rolftab01' });
  assert.equal(r2.status, 200);
  assert.equal(r2.j.werte.korpus, '9006'); assert.equal(r2.j.werte.tuer, '1021'); assert.ok(r2.j.revision > r1.j.revision);

  // Vera fragt mit ihrem alten Stand nach: bekommt die neuen Werte, wer geändert hat und dass Rolf dabei ist
  const v = await vera.get(`/api/live/vorgang/${enc(nr)}?rev=${r1.j.revision}&sitzung=veratab01&ort=konfigurator`);
  assert.equal(v.j.revision, r2.j.revision); assert.equal(v.j.werte.tuer, '1021'); assert.equal(v.j.geaendertVon, 'Rolf Vertrieb');
  assert.deepEqual(v.j.anwesend.map(p => [p.name, p.art, p.ort]), [['Rolf Vertrieb', 'mitarbeiter', 'konfigurator']]);
  // Ohne Änderung nur der kleine Stand (keine Werte)
  const same = await vera.get(`/api/live/vorgang/${enc(nr)}?rev=${r2.j.revision}&sitzung=veratab01`);
  assert.equal(same.j.werte, undefined); assert.equal(same.j.revision, r2.j.revision);

  // Der gespeicherte Vorgang (Stückliste, Preise) entspricht dem zusammengeführten Stand – über save_quote_atomic
  const d = await vera.get(`/api/intern/konfigurationen/${enc(nr)}`);
  assert.equal(d.j.item.values.korpus, '9006'); assert.equal(d.j.item.values.tuer, '1021'); assert.ok(d.j.item.positionen.length > 0);
  assert.ok(base < d.j.item.revision);
  // Widerspricht die neue Wahl dem Stand des anderen, gewinnt die zuletzt geänderte Auswahl; das Übrige passen die Regeln an
  const r3 = await rolf.post(`/api/live/vorgang/${enc(nr)}`, { set: { tuer: '3003' }, sitzung: 'rolftab01' });
  assert.equal(r3.j.werte.tuer, '3003'); assert.notEqual(r3.j.werte.korpus, '9006');
});

test('Gleichzeitig bearbeiten: Regeln und Preise rechnet der Server – unzulässige Kombination wird korrigiert', async () => {
  const r = await vera.post(`/api/live/vorgang/${enc(nr)}`, { set: { abteile: '4', abteilbreite: '400' }, sitzung: 'veratab01' });
  assert.equal(r.status, 200);
  assert.ok(!(r.j.werte.abteile === '4' && r.j.werte.abteilbreite === '400'), '4 × 400 mm ist nicht lieferbar');
  // Preise kommen nie aus dem Browser
  const p = await vera.post(`/api/live/vorgang/${enc(nr)}`, { set: { korpus: '7016' }, preis: 1, summen: { netto: 1 } });
  assert.equal(p.status, 200);
  const d = await vera.get(`/api/intern/konfigurationen/${enc(nr)}`);
  assert.ok(d.j.item.summen.netto > 1);
  // Ungültige Merkmalnamen und Werte werden ignoriert
  const x = await vera.post(`/api/live/vorgang/${enc(nr)}`, { set: { 'a b;DROP': '1', korpus: { boese: 1 } } });
  assert.equal(x.status, 200); assert.equal(x.j.werte.korpus, '7016');
});

test('Verlauf: fortlaufende Änderungen einer Person bilden einen Eintrag mit Anfang und Ende', async () => {
  await vera.post(`/api/live/vorgang/${enc(nr)}`, { set: { verschluss: 'drehriegel' } });
  await vera.post(`/api/live/vorgang/${enc(nr)}`, { set: { verschluss: 'sicherheitsdrehriegel' } });
  const ev = (await vera.get(`/api/intern/konfigurationen/${enc(nr)}`)).j.events;
  const last = ev.at(-1);
  assert.equal(last.type, 'geaendert'); assert.equal(last.actorName, 'Vera Vertrieb');
  assert.match(last.text, /Verschluss: .+ → .+/);
  assert.equal((last.text.match(/Verschluss/g) || []).length, 1, 'ein Eintrag je Merkmal');
});

/* 3. Anwesenheit */
test('Anwesenheit: Ort wird angezeigt, verlassen meldet ab, fremde Tabs nicht doppelt', async () => {
  await rolf.get(`/api/live/vorgang/${enc(nr)}?sitzung=rolftab02&ort=intern`);
  let v = await vera.get(`/api/live/vorgang/${enc(nr)}?sitzung=veratab01`);
  assert.equal(v.j.anwesend.filter(p => p.name === 'Rolf Vertrieb').length, 1, 'eine Person, auch mit zwei Tabs');
  assert.equal(v.j.anwesend.find(p => p.name === 'Rolf Vertrieb').ort, 'konfigurator', 'Konfigurator hat Vorrang');
  for (const s of ['rolftab01', 'rolftab02']) assert.equal((await rolf.post(`/api/live/vorgang/${enc(nr)}/verlassen`, { sitzung: s })).status, 200);
  v = await vera.get(`/api/live/vorgang/${enc(nr)}?sitzung=veratab01`);
  assert.deepEqual(v.j.anwesend, []);
});

/* 4. Mit dem Kunden */
test('Mit dem Kunden: beide sehen die Änderungen des anderen sofort; abgeschlossene Vorgänge lehnen Änderungen ab', async () => {
  const k = await kunde.post('/api/meine/konfigurationen', { productId: 'spind', values: { abteile: '2' }, title: 'Umkleide Büro' });
  assert.equal(k.status, 200);
  const knr = k.j.item.id;
  // Vera darf noch nicht: Kunde ist im Eingang (sichtbar) – sie übernimmt die Betreuung
  assert.equal((await vera.post(`/api/intern/konfigurationen/${enc(knr)}/uebernehmen`)).status, 200);
  const m0 = await kunde.get('/api/live/stand'); assert.ok(m0.j.marke);

  const s0 = await kunde.get(`/api/live/vorgang/${enc(knr)}?sitzung=kundetab1&ort=konfigurator`);
  assert.equal(s0.status, 200); assert.equal(s0.j.editierbar, true); assert.equal(s0.j.status, 'entwurf');
  // Statuswechsel sieht der Kunde ebenfalls sofort (Rückfrage: beide dürfen ändern)
  assert.equal((await vera.put(`/api/intern/konfigurationen/${enc(knr)}`, { status: 'rueckfrage' })).status, 200);
  const s1 = await kunde.get(`/api/live/vorgang/${enc(knr)}?rev=${s0.j.revision}&sitzung=kundetab1&ort=konfigurator`);
  assert.equal(s1.j.editierbar, true); assert.equal(s1.j.status, 'rueckfrage'); assert.ok(s1.j.revision > s0.j.revision);

  const v1 = await vera.post(`/api/live/vorgang/${enc(knr)}`, { set: { tuer: '1021' }, sitzung: 'veratab02' });
  assert.equal(v1.status, 200);
  assert.deepEqual(v1.j.anwesend.map(p => [p.art, p.name]), [['kunde', 'Lena Live (Live GmbH)']], 'Vera sieht, dass der Kunde dabei ist');
  const s2 = await kunde.get(`/api/live/vorgang/${enc(knr)}?rev=${s1.j.revision}&sitzung=kundetab1&ort=konfigurator`);
  assert.equal(s2.j.werte.tuer, '1021'); assert.equal(s2.j.geaendertVon, 'Vera Vertrieb');
  assert.deepEqual(s2.j.anwesend.map(p => [p.art, p.name]), [['mitarbeiter', 'Vera Vertrieb']]);
  assert.notEqual((await kunde.get('/api/live/stand')).j.marke, m0.j.marke, 'Kundenportal merkt die Änderung');

  const k1 = await kunde.post(`/api/live/vorgang/${enc(knr)}`, { set: { abteilbreite: '400' }, sitzung: 'kundetab1' });
  assert.equal(k1.status, 200); assert.equal(k1.j.werte.tuer, '1021'); assert.equal(k1.j.werte.abteilbreite, '400');
  const v2 = await vera.get(`/api/live/vorgang/${enc(knr)}?rev=${v1.j.revision}&sitzung=veratab02`);
  assert.equal(v2.j.werte.abteilbreite, '400'); assert.equal(v2.j.geaendertVon, 'Lena Live');

  // Angebot erstellt → inhaltlich gesperrt, für beide verständlich
  assert.equal((await vera.put(`/api/intern/konfigurationen/${enc(knr)}`, { status: 'angebot' })).status, 200);
  const lockedK = await kunde.post(`/api/live/vorgang/${enc(knr)}`, { set: { tuer: '3003' } });
  assert.equal(lockedK.status, 409); assert.equal(lockedK.j.code, 'gesperrt'); assert.ok(lockedK.j.hinweis);
  const lockedV = await vera.post(`/api/live/vorgang/${enc(knr)}`, { set: { tuer: '3003' } });
  assert.equal(lockedV.status, 409); assert.equal(lockedV.j.code, 'abgeschlossen');
  assert.equal((await kunde.get(`/api/live/vorgang/${enc(knr)}`)).j.editierbar, false);

  // Fremde sehen nichts: der Kunde nicht Veras interne Konfiguration, Rolf nicht den Kundenvorgang
  assert.equal((await kunde.get(`/api/live/vorgang/${enc(nr)}`)).status, 404);
  assert.equal((await rolf.post(`/api/live/vorgang/${enc(knr)}`, { set: { tuer: '3003' } })).status, 404);
});

/* 5. Änderungsstand */
test('Änderungsstand: ändert sich bei einer Änderung des Teams, sonst nicht', async () => {
  const a = (await vera.get('/api/live/stand')).j.marke;
  assert.equal((await vera.get('/api/live/stand')).j.marke, a, 'ohne Änderung gleich');
  await new Promise(r => setTimeout(r, 5));
  await rolf.post(`/api/live/vorgang/${enc(nr)}`, { set: { korpus: '7035' } });
  assert.notEqual((await vera.get('/api/live/stand')).j.marke, a);
  assert.equal((await (await unlocked(B)).get('/api/live/stand')).j.marke, '', 'ohne Anmeldung nichts');
  assert.equal((await (await unlocked(B)).get(`/api/live/vorgang/${enc(nr)}`)).status, 401);
});

/* 6. Papierkorb */
test('Papierkorb: gelöschtes Teammitglied kommt samt Team-Freigabe zurück', async () => {
  assert.equal((await vera.post(`/api/intern/konfigurationen/${enc(nr)}/mitglieder`, { profil: rolfId })).status, 200);
  assert.equal((await admin.del(`/api/intern/team/${rolfId}`)).status, 200);
  assert.deepEqual((await vera.get(`/api/intern/konfigurationen/${enc(nr)}/mitglieder`)).j.mitglieder, []);
  const e = (await admin.get('/api/intern/papierkorb?suche=Rolf')).j.items.find(x => x.art === 'profiles' && x.objekt === rolfId);
  assert.ok(e, 'im Papierkorb');
  assert.equal((await admin.post(`/api/intern/papierkorb/${e.id}/wiederherstellen`)).status, 200);
  assert.deepEqual((await vera.get(`/api/intern/konfigurationen/${enc(nr)}/mitglieder`)).j.mitglieder.map(m => m.id), [rolfId]);
  // Betreuung beendet die Freigabe
  const r = await vera.del(`/api/intern/konfigurationen/${enc(nr)}/mitglieder/${rolfId}`);
  assert.equal(r.status, 200); assert.deepEqual(r.j.mitglieder, []);
});
