/* =====================================================================
   SCHÄFER Konfigurator Live – Konfigurations-Studio: Schnittstellen und Entwurfsverlauf (Migration 0012)
   ---------------------------------------------------------------------
   Inhalt
     1. Anlegen aus Vorlage und als Klon eines Produkts (Baukasten wird nachgebaut, Original bleibt erhalten)
     2. Speichern mit Revision; Stände im Verlauf; Zwischensicherung höchstens alle 15 Minuten
     3. Älteren Stand wiederherstellen (neuer Stand, Arbeitsstand vorher gesichert); Verlauf unveränderlich
     4. Prüfen aller Konfigurationen mit der echten Regel-Engine
     5. In Produkt übernehmen: neues Produkt oder nur 3D-Modell in bestehendes Produkt – immer als Entwurf
     6. Rechte und Bereiche: Lesen ja, Ändern nur mit „produkte“; Rack-Bereich ohne Studio; Gäste ohne Zugriff
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer, unlocked, strongPw, TEST_ADMIN, registerStaff } from './helpers.mjs';

const srv = await startServer();
const B = srv.base;
test.after(() => srv.close());

const staff = await unlocked(B);
const pw = strongPw();
assert.equal((await registerStaff(staff, { name: 'Studio Verwaltung', email: TEST_ADMIN, passwort: pw })).status, 200);
assert.equal((await staff.post('/api/auth/mitarbeiter', { email: TEST_ADMIN, passwort: pw })).status, 200);

let projekt, rev;
/* 1. */
test('Anlegen aus Vorlage; Übersicht zeigt Vorlagen, Produkte und Projekt', async () => {
  const r = await staff.post('/api/intern/studio', { name: 'Kleiderschrank Test', vorlage: 'kleiderschrank' });
  assert.equal(r.status, 200, r.text);
  projekt = r.j.id; assert.equal(projekt, 'kleiderschrank-test');
  const list = (await staff.get('/api/intern/studio')).j;
  assert.ok(list.vorlagen.some(v => v.id === 'spind') && list.produkte.some(p => p.id === 'spind'));
  const item = list.items.find(i => i.id === projekt);
  assert.equal(item.versionen, 1); assert.equal(item.letzterStand.kind, 'angelegt'); assert.equal(item.modell.type, 'studio');
  const g = (await staff.get(`/api/intern/studio/${projekt}`)).j;
  assert.equal(g.definition.model.type, 'studio'); assert.deepEqual(g.befunde, []); assert.equal(g.versionen.length, 1);
  rev = g.revision;
  assert.equal((await staff.post('/api/intern/studio', { name: '', vorlage: 'regal' })).j.code, 'name_fehlt');
  assert.equal((await staff.post('/api/intern/studio', { name: 'X', vorlage: 'gibtsnicht' })).j.code, 'vorlage_fehlt');
});
test('Klon eines Baukasten-Produkts: als Studio-Bauteile nachgebaut, Original bleibt erhalten, Produkt unverändert', async () => {
  const before = (await staff.get('/api/intern/produkte/spind')).j;
  const r = await staff.post('/api/intern/studio', { kopieVon: 'spind' });
  assert.equal(r.status, 200, r.text);
  const g = (await staff.get(`/api/intern/studio/${r.j.id}`)).j;
  assert.equal(g.projekt.quelle, 'spind'); assert.match(g.projekt.name, /Studio-Kopie/);
  assert.equal(g.definition.model.type, 'studio');
  assert.equal(g.definition.modelAlternatives.builder.builder, 'locker');
  assert.deepEqual(g.definition.characteristics.map(c => c.id), before.definition.characteristics.map(c => c.id));
  assert.equal(g.versionen[0].art, 'geklont');
  const after = (await staff.get('/api/intern/produkte/spind')).j;
  assert.equal(after.revision, before.revision, 'Original-Produkt bleibt unberührt');
  assert.equal((await staff.post('/api/intern/studio', { kopieVon: 'gibt-es-nicht' })).status, 404);
});

/* 2. */
test('Speichern: Revisionsschutz, Stände im Verlauf, Zwischensicherung nur bei Änderung', async () => {
  const g = (await staff.get(`/api/intern/studio/${projekt}`)).j, def = g.definition;
  def.model.params.find(p => p.id === 'tiefe').value = 600;
  let s = await staff.put(`/api/intern/studio/${projekt}`, { definition: def, expectedRevision: rev });
  assert.equal(s.status, 200, s.text); assert.equal(s.j.stand, null, 'Arbeitsstand ohne neuen Stand'); rev = s.j.revision;
  // veraltete Revision wird abgelehnt
  const stale = await staff.put(`/api/intern/studio/${projekt}`, { definition: def, expectedRevision: rev - 1 });
  assert.equal(stale.status, 409); assert.equal(stale.j.code, 'veraltet');
  // Zwischensicherung direkt nach dem Anlegen: der letzte Stand ist jünger als 15 Minuten → kein neuer Stand
  s = await staff.put(`/api/intern/studio/${projekt}`, { definition: def, expectedRevision: rev, stand: 'automatisch' });
  assert.equal(s.j.stand, null); rev = s.j.revision;
  // Ausdrücklich gesichert: immer neuer Stand mit Notiz und geänderten Bauteilen
  def.model.parts.find(p => p.id === 'kleiderstange').y.max = 'hutboden.min - 80';
  s = await staff.put(`/api/intern/studio/${projekt}`, { definition: def, expectedRevision: rev, stand: 'manuell', notiz: 'Stange tiefer' });
  assert.equal(s.status, 200, s.text); assert.equal(s.j.stand, 2); rev = s.j.revision;
  const v = s.j.versionen[0];
  assert.equal(v.art, 'manuell'); assert.equal(v.notiz, 'Stange tiefer'); assert.deepEqual(v.kurz.changed, ['Kleiderstange']); assert.equal(v.kurz.dims.d, 652);
  assert.equal((await staff.put(`/api/intern/studio/${projekt}`, { definition: def, expectedRevision: rev, stand: 'irgendwas' })).j.code, 'stand_art');
  // fehlerhaftes Modell wird gespeichert (Arbeitsstand), aber mit Befunden gemeldet
  const broken = structuredClone(def); broken.model.parts[0].x = { min: 'gibtsnicht.max', size: '1' };
  s = await staff.put(`/api/intern/studio/${projekt}`, { definition: broken, expectedRevision: rev });
  assert.equal(s.status, 200); assert.ok(s.j.befunde.some(b => /gibtsnicht/.test(b.message))); rev = s.j.revision;
});

/* 3. */
test('Wiederherstellen: älterer Stand wird neuer Stand, Arbeitsstand vorher gesichert, nichts geht verloren', async () => {
  const r = await staff.post(`/api/intern/studio/${projekt}/wiederherstellen`, { version: 1, expectedRevision: rev });
  assert.equal(r.status, 200, r.text);
  assert.equal(r.j.definition.model.params.find(p => p.id === 'tiefe').value, 500);
  const arts = r.j.versionen.map(v => `${v.version}:${v.art}`);
  assert.deepEqual(arts, ['4:wiederhergestellt', '3:automatisch', '2:manuell', '1:angelegt']);
  assert.equal(r.j.versionen[1].notiz, 'Sicherung vor dem Wiederherstellen');
  const broken = (await staff.get(`/api/intern/studio/${projekt}/stand/3`)).j.definition;
  assert.equal(broken.model.parts[0].x.min, 'gibtsnicht.max', 'fehlerhafter Arbeitsstand ist im Verlauf erhalten');
  rev = r.j.revision;
  assert.equal((await staff.post(`/api/intern/studio/${projekt}/wiederherstellen`, { version: 99, expectedRevision: rev })).status, 404);
  assert.equal((await staff.get(`/api/intern/studio/${projekt}/stand/99`)).j.code, 'stand_fehlt');
});

/* 4. */
test('Prüfen: alle Konfigurationen werden mit der Regel-Engine durchgerechnet', async () => {
  const r = await staff.post(`/api/intern/studio/${projekt}/pruefen`, {});
  assert.equal(r.status, 200, r.text);
  assert.deepEqual(r.j.befunde, []);
  assert.equal(r.j.kombinationen.checked, 12); assert.equal(r.j.kombinationen.ok, true);
});

/* 5. */
test('Übernehmen: als neues Produkt oder nur das 3D-Modell in ein bestehendes Produkt – immer als Entwurf', async () => {
  const neu = await staff.post(`/api/intern/studio/${projekt}/uebernehmen`, { ziel: 'neu', name: 'Kleiderschrank Studio' });
  assert.equal(neu.status, 200, neu.text); assert.equal(neu.j.neu, true);
  const p = (await staff.get(`/api/intern/produkte/${neu.j.produkt}`)).j;
  assert.equal(p.definition.model.type, 'studio'); assert.equal(p.product.live, false, 'nicht veröffentlicht');
  assert.ok(!p.issues.some(i => i.area === 'Darstellung' && i.level === 'fehler'), JSON.stringify(p.issues));
  // Nur Modell in den Spind: Merkmale/Artikel bleiben, altes Modell bleibt umschaltbar
  const klon = (await staff.get('/api/intern/studio')).j.items.find(i => i.quelle === 'spind');
  const before = (await staff.get('/api/intern/produkte/spind')).j;
  const r = await staff.post(`/api/intern/studio/${klon.id}/uebernehmen`, { ziel: 'spind', umfang: 'modell', produktRevision: before.revision });
  assert.equal(r.status, 200, r.text); assert.deepEqual(r.j.befunde, []);
  const after = (await staff.get('/api/intern/produkte/spind')).j;
  assert.equal(after.definition.model.type, 'studio'); assert.equal(after.definition.modelAlternatives.builder.builder, 'locker');
  assert.deepEqual(after.definition.positions, before.definition.positions, 'Artikel und Preise unverändert');
  assert.equal(after.product.publishedVersion, before.product.publishedVersion, 'veröffentlichter Stand bleibt');
  const vs = (await staff.get(`/api/intern/studio/${klon.id}`)).j;
  assert.equal(vs.projekt.ziel, 'spind'); assert.equal(vs.versionen[0].art, 'uebernommen');
  // Konfliktschutz des Produkts
  assert.equal((await staff.post(`/api/intern/studio/${klon.id}/uebernehmen`, { ziel: 'spind', produktRevision: before.revision })).status, 409);
  assert.equal((await staff.post(`/api/intern/studio/${klon.id}/uebernehmen`, {})).j.code, 'ziel_fehlt');
});

/* 6. */
test('Archivieren, Rechte und Bereiche', async () => {
  assert.equal((await staff.post(`/api/intern/studio/${projekt}/status`, { status: 'archiviert' })).status, 200);
  const g = (await staff.get(`/api/intern/studio/${projekt}`)).j;
  assert.equal(g.projekt.status, 'archiviert');
  assert.equal((await staff.put(`/api/intern/studio/${projekt}`, { definition: g.definition, expectedRevision: g.revision })).j.code, 'archiviert');
  assert.equal((await staff.post(`/api/intern/studio/${projekt}/status`, { status: 'aktiv' })).status, 200);
  assert.equal((await staff.get('/api/intern/studio', { headers: { 'X-Bereich': 'rack' } })).j.code, 'studio_bereich');
  assert.equal((await staff.get(`/api/intern/studio/${projekt}`, { headers: { 'X-Bereich': 'rack' } })).status, 404);
  const gast = await unlocked(B);
  assert.equal((await gast.get('/api/intern/studio')).status, 401);
  assert.equal((await gast.post('/api/intern/studio', { name: 'x', vorlage: 'regal' })).status, 401);
  assert.equal((await staff.get('/api/intern/studio/gibt-es-nicht')).j.code, 'studio_fehlt');
});
