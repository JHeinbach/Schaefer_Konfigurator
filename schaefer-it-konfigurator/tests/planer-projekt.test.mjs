/* =====================================================================
   IT-Planer – Modul Projekt
   Inhalt: 1. Server: Projekte im Team, Rechte, gleichzeitiges Speichern, Stände, Papierkorb, Vorlagen  2. Kern (Skizze, Übernehmen, Vergleich …)
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { adminAnlegen, browser, ROOT, server, totp } from './hilfen.mjs';
import { modell, planer } from './planer-hilfen.mjs';

const { projektKopf } = await import('../planer/kern/projekt/skizze.js');
const s = await server();
test.after(() => s.ende());
const { ersterZugang } = await import('../server/konten.js');
const { q } = await import('../server/db.js');
const chef = browser(s.basis);
await adminAnlegen(chef, (await ersterZugang()).split('einladung=')[1]);

/** Weiteres Konto über eine Einladung, mit Zwei-Faktor */
async function konto(name, rolle) {
  const b = browser(s.basis);
  const email = `${name.toLowerCase()}@example.com`;
  const { link } = (await chef.post('/api/admin/team', { name, email, rolle })).j;
  await adminAnlegen(b, link.split('einladung=')[1], { name, email });
  return b;
}
const anna = await konto('Anna', 'planung');
const ben = await konto('Ben', 'planung');

function beispiel(name = 'Testprojekt') {
  const p = planer(modell.neuesProjekt({ name, kunde: 'Muster GmbH' }));
  p.tun('raum.neu', { vorlage: 'klein' });
  return p.projekt;
}
const senden = (projekt, mehr = {}) => ({ projekt, kopf: projektKopf(projekt), ...mehr });

/* ---------- 1. Server ---------- */
test('Schema: zweimal anwenden geht, auch mit der neuen Rolle in der Tabelle', async () => {
  const sql = fs.readFileSync(path.join(ROOT, 'server', 'schema.sql'), 'utf8');
  const { PGlite } = await import('@electric-sql/pglite');
  const db = await PGlite.create('memory://');
  await db.exec(sql);
  await db.query("INSERT INTO konten(email, name, rolle) VALUES('a@example.com', 'A', 'planung')");
  await db.exec(sql);
  await assert.rejects(db.query("INSERT INTO konten(email, name, rolle) VALUES('b@example.com', 'B', 'gibtesnicht')"));
  await db.close();
});

test('Alle Schnittstellen des Planers verlangen Anmeldung, Schlüssel des Tabs und das Recht', async () => {
  const quelle = fs.readFileSync(path.join(ROOT, 'planer', 'server', 'projekte.js'), 'utf8');
  const routen = [...quelle.matchAll(/^ {2}planung\('(\w+)', '([^']+)'/gm)].map(m => [m[1], `/api/planer${m[2].replace(/:\w+/g, 'x')}`]);
  assert.equal(routen.length, 15);
  const gast = browser(s.basis);
  for (const [m, p] of routen) assert.equal((await gast[m](p, ...(m === 'get' || m === 'del' ? [] : [{}]))).status, 401, `${m} ${p}`);
});

test('Projekt ablegen, öffnen, speichern; private Projekte sieht nur der Besitzer', async () => {
  const p = beispiel();
  const a = await anna.post('/api/planer/projekte', senden(p));
  assert.equal(a.status, 200, a.j?.fehler);
  assert.deepEqual([a.j.eintrag.version, a.j.eintrag.zugriff, a.j.eintrag.meins, a.j.eintrag.racks], [1, 'ich', true, projektKopf(p).racks]);
  assert.ok(a.j.eintrag.skizze.teile.length > 3, 'Skizze liegt am Eintrag');
  assert.ok(!JSON.stringify(a.j).includes('@'), 'keine E-Mail-Adressen in der Antwort');

  assert.equal((await ben.get(`/api/planer/projekte/${p.id}`)).status, 404, 'privat');
  assert.equal((await chef.get(`/api/planer/projekte/${p.id}`)).status, 404, 'auch nicht für den vollen Zugriff');
  assert.equal((await ben.put(`/api/planer/projekte/${p.id}`, senden(p, { basis: 1 }))).status, 404);
  assert.equal((await ben.get('/api/planer/projekte')).j.projekte.length, 0);

  const offen = (await anna.get(`/api/planer/projekte/${p.id}`)).j;
  assert.deepEqual(offen.projekt, modell.laden(p));

  assert.equal((await ben.put(`/api/planer/projekte/${p.id}/zugriff`, { zugriff: 'team' })).status, 404);
  assert.equal((await anna.put(`/api/planer/projekte/${p.id}/zugriff`, { zugriff: 'team' })).j.eintrag.zugriff, 'team');
  const l = (await ben.get('/api/planer/projekte?suche=muster')).j.projekte;
  assert.deepEqual(l.map(x => [x.id, x.besitzer.name, x.meins, x.verwalten]), [[p.id, 'Anna', false, false]]);
  assert.equal((await ben.get('/api/planer/projekte?suche=100%25')).j.projekte.length, 0, 'Platzhalter der Suche sind Text');
  assert.equal((await ben.put(`/api/planer/projekte/${p.id}/zugriff`, { zugriff: 'ich' })).status, 403, 'teilen nur der Besitzer');
  assert.equal((await ben.del(`/api/planer/projekte/${p.id}`)).status, 403);
});

test('Gleichzeitig speichern: nichts wird überschrieben, dieselbe Sendung zählt nur einmal', async () => {
  const p = beispiel('Gemeinsam');
  await anna.post('/api/planer/projekte', senden(p, { zugriff: 'team' }));
  const a = { ...p, name: 'Von Anna' };
  const b = { ...p, name: 'Von Ben' };
  const r = await anna.put(`/api/planer/projekte/${p.id}`, senden(a, { basis: 1 }));
  assert.equal(r.j.eintrag.version, 2);
  const x = await ben.put(`/api/planer/projekte/${p.id}`, senden(b, { basis: 1 }));
  assert.deepEqual([x.status, x.j.code, x.j.details.version, x.j.details.von, x.j.details.vonMir], [409, 'veraltet', 2, 'Anna', false]);
  assert.equal((await ben.get(`/api/planer/projekte/${p.id}`)).j.projekt.name, 'Von Anna');
  const nochmal = await anna.put(`/api/planer/projekte/${p.id}`, senden(a, { basis: 1 }));
  assert.deepEqual([nochmal.status, nochmal.j.eintrag.version], [200, 2], 'gleiche Sendung noch einmal');
  assert.equal((await ben.put(`/api/planer/projekte/${p.id}`, senden(b, { basis: 2 }))).j.eintrag.version, 3);

  // Viele auf einmal: genau eine gewinnt
  const alle = await Promise.all(Array.from({ length: 6 }, (_, i) => (i % 2 ? anna : ben).put(`/api/planer/projekte/${p.id}`, senden({ ...p, name: `Lauf ${i}` }, { basis: 3 }))));
  assert.equal(alle.filter(z => z.status === 200).length, 1);
  assert.equal(alle.filter(z => z.status === 409).length, 5);
});

test('Stände: kurz hintereinander wird zusammengefasst, benannte bleiben, zurückholen geht', async () => {
  const p = beispiel('Stände');
  await anna.post('/api/planer/projekte', senden(p, { zugriff: 'team' }));
  const sichern = async (b, name, basis) => assert.equal((await b.put(`/api/planer/projekte/${p.id}`, senden({ ...p, name }, { basis }))).status, 200);
  await sichern(anna, 'A2', 1);
  await sichern(anna, 'A3', 2);
  await sichern(ben, 'B4', 3);
  await sichern(ben, 'B5', 4);
  const l = async () => (await anna.get(`/api/planer/projekte/${p.id}/versionen`)).j.staende;
  assert.deepEqual((await l()).map(x => [x.nr, x.von]), [[5, 'Ben'], [3, 'Anna'], [1, 'Anna']]);
  assert.equal((await anna.put(`/api/planer/projekte/${p.id}/versionen/5`, { name: 'Vor dem Termin' })).status, 200);
  await sichern(ben, 'B6', 5);
  assert.deepEqual((await l()).map(x => [x.nr, x.name]), [[6, ''], [5, 'Vor dem Termin'], [3, ''], [1, '']]);
  assert.equal((await ben.get(`/api/planer/projekte/${p.id}/versionen/3`)).j.projekt.name, 'A3');
  assert.equal((await ben.get(`/api/planer/projekte/${p.id}/versionen/2`)).status, 404);
  // Nur die letzten 40 ohne Namen
  await q.tun(`INSERT INTO planer_versionen(projekt, nr, daten, beginn) SELECT $1, n, '{}', now() - interval '1 day' FROM generate_series(100, 160) n`, p.id);
  await q.tun('UPDATE planer_projekte SET version = 160 WHERE id = $1', p.id);
  await sichern(anna, 'A161', 160);
  const danach = await l();
  assert.equal(danach.filter(x => !x.name).length, 40);
  assert.ok(danach.some(x => x.name === 'Vor dem Termin'));
});

test('Papierkorb: löschen, zurückholen, endgültig löschen, nach 30 Tagen von selbst', async () => {
  const p = beispiel('Weg damit');
  await anna.post('/api/planer/projekte', senden(p, { zugriff: 'team' }));
  const korb = async b => (await b.get('/api/planer/projekte?papierkorb=1')).j.projekte.map(x => x.id);
  assert.equal((await anna.del(`/api/planer/projekte/${p.id}?endgueltig=1`)).status, 409, 'erst in den Papierkorb');
  assert.equal((await anna.del(`/api/planer/projekte/${p.id}`)).status, 200);
  assert.equal((await ben.get(`/api/planer/projekte/${p.id}`)).status, 404);
  assert.equal((await anna.put(`/api/planer/projekte/${p.id}`, senden(p, { basis: 1 }))).status, 404);
  assert.deepEqual([await korb(anna), await korb(ben)], [[p.id], []]);
  assert.equal((await anna.post(`/api/planer/projekte/${p.id}/wiederherstellen`)).j.eintrag.geloescht, null);
  await anna.del(`/api/planer/projekte/${p.id}`);
  assert.equal((await anna.del(`/api/planer/projekte/${p.id}?endgueltig=1`)).status, 200);
  assert.deepEqual(await korb(anna), []);
  const alt = beispiel('Alt');
  await anna.post('/api/planer/projekte', senden(alt));
  await q.tun("UPDATE planer_projekte SET geloescht = now() - interval '31 days' WHERE id = $1", alt.id);
  assert.deepEqual(await korb(anna), []);
});

test('Prüfung auf dem Server: Unsinn, fremde Felder, Größe, fremde Kennung', async () => {
  for (const projekt of [null, 5, 'x', {}, { raeume: 'nein' }]) assert.equal((await anna.post('/api/planer/projekte', { projekt })).status, 400);
  const p = beispiel('Sauber');
  const r = await anna.post('/api/planer/projekte', { projekt: { ...p, boese: '<script>', name: 'Na\u0000me' }, kopf: { racks: 'viele', skizze: { b: 1e9, t: 5, teile: [['r', 0, 0, 1, 1, 1, 'javascript:x', 0], ['?'], 7] } } });
  assert.equal(r.status, 200);
  assert.deepEqual(r.j.eintrag.skizze, { b: 60000, t: 1000, h: 3000, teile: [['r', 0, 0, 1, 1, 1, '', 0]] });
  const da = (await anna.get(`/api/planer/projekte/${p.id}`)).j.projekt;
  assert.ok(!('boese' in da));
  assert.equal(da.name, 'Name');
  assert.equal((await ben.post('/api/planer/projekte', senden(p))).j.code, 'kennung_vergeben');
  assert.equal((await anna.put(`/api/planer/projekte/${p.id}`, senden(beispiel(), { basis: 1 }))).status, 400);
  const bild = `data:image/png;base64,${'A'.repeat(1.4 * 1024 * 1024)}`;
  const raum = p.raeume[0];
  const vorlage = { art: 'bild', name: 'x', bild, breite: 10, hoehe: 10, mm: 1, x: 0, z: 0, dreh: 0, deckkraft: 1, sichtbar: true };
  const gross = { ...p, id: modell.neueId('p'), raeume: [1, 2, 3].map(i => ({ ...raum, id: `r${i}abc`, planvorlage: vorlage })) };
  assert.equal((await anna.post('/api/planer/projekte', senden(gross))).status, 413);
});

test('Besitzer übergeben; nach dem Entfernen eines Kontos übernimmt jemand mit vollem Zugriff', async () => {
  const carl = await konto('Carl', 'anfragen');
  const personen = (await carl.get('/api/planer/personen')).j.personen;
  assert.deepEqual(personen.map(x => Object.keys(x).join()), personen.map(() => 'id,name'));
  const id = personen.find(x => x.name === 'Ben').id;
  const p = beispiel('Übergabe');
  await carl.post('/api/planer/projekte', senden(p));
  assert.equal((await carl.put(`/api/planer/projekte/${p.id}/zugriff`, { besitzer: 'unsinn' })).status, 400);
  assert.equal((await carl.put(`/api/planer/projekte/${p.id}/zugriff`, { besitzer: id })).j.eintrag, null, 'danach nicht mehr sichtbar');
  assert.equal((await ben.get(`/api/planer/projekte/${p.id}`)).j.eintrag.meins, true);
  const rest = beispiel('Waise');
  await carl.post('/api/planer/projekte', senden(rest));
  const konten = (await chef.get('/api/admin/team')).j.team;
  assert.equal((await chef.del(`/api/admin/team/${konten.find(k => k.name === 'Carl').id}`)).status, 200);
  assert.equal((await ben.get(`/api/planer/projekte/${rest.id}`)).status, 404);
  assert.equal((await chef.get(`/api/planer/projekte/${rest.id}`)).j.eintrag.besitzer, null);
});

test('Schrankvorlagen fürs Team: nur der Schrank und seine Geräte, löschen nur der Ersteller', async () => {
  const p = planer(beispiel('Geheimer Kunde'));
  const geraet = p.tun('geraet.neu', { name: 'Eigener Server', he: 2 });
  p.tun('geraet.neu', { name: 'Unbenutzt', he: 1 });
  const schrank = p.tun('schrank.neu', { vorlage: 'leer', name: 'Vorlage A' });
  p.tun('einbau.setzen', { schrank, geraet });
  const inhalt = { ...p.projekt, schraenke: p.projekt.schraenke.filter(x => x.id === schrank) };
  const r = await anna.post('/api/planer/vorlagen', { name: 'Unser Standard', inhalt });
  assert.equal(r.status, 200, r.j?.fehler);
  assert.ok(!JSON.stringify(r.j).includes('Geheimer Kunde') && !JSON.stringify(r.j).includes('Muster GmbH'));
  assert.deepEqual(r.j.vorlage.inhalt.geraete.map(g => g.name), ['Eigener Server']);
  assert.equal((await anna.post('/api/planer/vorlagen', { inhalt: p.projekt })).status, 400, 'genau ein Schrank');
  assert.equal((await ben.get('/api/planer/vorlagen')).j.vorlagen[0].name, 'Unser Standard');
  assert.equal((await ben.del(`/api/planer/vorlagen/${r.j.vorlage.id}`)).status, 403);
  assert.equal((await anna.del(`/api/planer/vorlagen/${r.j.vorlage.id}`)).status, 200);
});

/* ---------- 2. Kern ---------- */
const { BEISPIELE } = await import('../planer/kern/projekt/beispiele.js');
const { uebernehmen, schrankVorlage } = await import('../planer/kern/projekt/uebernehmen.js');
const { vergleich, raumZahlen } = await import('../planer/kern/projekt/vergleich.js');
const { naechsteSchritte } = await import('../planer/kern/projekt/schritte.js');
const { raumGruppen } = await import('../planer/kern/projekt/gruppen.js');
const { raumPruefen } = await import('../planer/kern/pruefung.js');
const { raumKennzahlen } = await import('../planer/kern/kennzahlen.js');
const { energie } = await import('../planer/kern/strom/energie.js');
await import('../planer/kern/regeln.js');
const beispiele = Object.fromEntries(BEISPIELE.map(b => [b.id, b.bauen()]));

test('Beispielprojekte: keine Fehler und Warnungen, je zwei Varianten, eine im Angebot', () => {
  for (const [id, p] of Object.entries(beispiele)) {
    assert.deepEqual(modell.laden(JSON.parse(JSON.stringify(p))), p, `${id} übersteht Sichern und Öffnen`);
    for (const r of p.raeume) {
      const schlecht = raumPruefen(p, r).filter(x => ['fehler', 'warnung'].includes(x.art));
      assert.deepEqual(schlecht.map(x => `${x.titel}: ${x.text}`), [], `${id}, ${r.name}`);
      assert.ok(raumKennzahlen(p, r).kw > 5, `${id}, ${r.name} hat Last`);
    }
    const [g] = raumGruppen(p);
    assert.equal(g.raeume.length, 2);
    assert.equal(p.raeume.filter(r => r.imAngebot).length, 1);
  }
});

test('Vergleich: Unterschiede und günstigster Wert', () => {
  const p = beispiele.rechenzentrum;
  const v = vergleich(p, p.raeume);
  const zeile = id => v.zeilen.find(z => z.id === id);
  assert.equal(zeile('kw').anders, false, 'gleiche IT-Last');
  assert.equal(zeile('kuehlung').anders, true);
  p.raeume.forEach((r, i) => { const e = energie(p, r); assert.equal(zeile('kuehlJahr').werte[i], e.luefter + e.kaelte, 'Kühlstrom wie im Bereich Strom'); });
  assert.ok(v.technik.some(z => z.id === 'kuehlerart' && z.werte[0] !== z.werte[1]));
  assert.ok(!v.technik.some(z => z.id === 'masse'), 'gleiche Maße stehen nicht im Vergleich');
  for (const z of v.zeilen) if (z.bester != null) assert.equal(Math.min(...z.werte), z.werte[z.bester]);
  const [a] = p.raeume;
  assert.equal(raumZahlen(p, a).kw, raumKennzahlen(p, a).kw);
  // Der Mini DC kühlt sich selbst: Leistung der Einheit zählt, Reserve ist positiv
  const t = beispiele.technikraum;
  const mini = raumZahlen(t, t.raeume[1]);
  assert.ok(mini.kuehlung > 0 && mini.reserve > 0);
});

test('Übernehmen: Raum mit Schränken, neue Kennungen, nichts doppelt', () => {
  const quelle = beispiele.ki;
  const ziel = planer();
  ziel.tun('raum.neu', { vorlage: 'kaltgang' });
  const vorher = ziel.projekt;
  const r = uebernehmen(vorher, quelle, { raeume: [quelle.raeume[0].id] });
  assert.equal(vorher.raeume.length, 1, 'das alte Projekt bleibt unverändert');
  assert.equal(r.projekt.raeume.length, 2);
  const neu = r.projekt.raeume.find(x => x.id === r.raeume[0]);
  assert.equal(raumKennzahlen(r.projekt, neu).kw, raumKennzahlen(quelle, quelle.raeume[0]).kw);
  const kennungen = x => JSON.stringify(x).match(/"id":"[^"]+"/g);
  const alt = new Set(kennungen(quelle.raeume));
  assert.ok(kennungen(neu).every(id => !alt.has(id)), 'alle Kennungen im Raum sind neu');
  const noch = uebernehmen(r.projekt, quelle, { raeume: [quelle.raeume[0].id] });
  assert.equal(noch.projekt.schraenke.length, r.projekt.schraenke.length, 'gleiche Schränke werden weiterverwendet');
  assert.equal(new Set(noch.projekt.raeume.map(x => x.name)).size, 3, 'jeder Raum hat einen eigenen Namen');
  assert.deepEqual(modell.laden(JSON.parse(JSON.stringify(noch.projekt))), noch.projekt);
  const variante = uebernehmen(vorher, quelle, { raeume: [quelle.raeume[1].id] });
  const allein = variante.projekt.raeume.at(-1);
  assert.equal(allein.varianteVon, null);
  assert.equal(allein.imAngebot, true);
  const beide = uebernehmen(vorher, quelle, { raeume: quelle.raeume.map(x => x.id) }).projekt.raeume;
  assert.equal(beide[2].varianteVon, beide[1].id, 'Varianten bleiben Varianten');
});

test('Übernehmen: eigene Geräte bekommen freie Kennungen, Vorlagen ohne Kundendaten', () => {
  const geraet = (id, name) => ({ id, name, he: 2, tiefe: 600, kg: 12, watt: 300, netzteile: 2, stecker: 'c14', gruppe: 'Eigene Geräte', luft: 'vh', farbe: '#24272B', front: 'server' });
  const mit = name => {
    const w = planer(modell.laden({ ...modell.neuesProjekt({ kunde: 'Geheim GmbH' }), geraete: [geraet('z0', name)] }));
    const s = w.tun('schrank.neu', { vorlage: 'leer', name: 'Labor' });
    w.tun('einbau.setzen', { schrank: s, geraet: 'z0', he: 5 });
    return { p: w.projekt, s };
  };
  const a = mit('Messrechner');
  const b = mit('Steuerung');
  const r = uebernehmen(a.p, b.p, { schraenke: [b.s] });
  assert.deepEqual(r.projekt.geraete.map(g => [g.id, g.name]), [['z0', 'Messrechner'], ['z1', 'Steuerung']]);
  const neu = r.projekt.schraenke.find(s => s.id === r.schraenke[0]);
  assert.equal(neu.bestueckung[0].geraet, 'z1');
  assert.equal(neu.name, 'Labor 2');
  const v = schrankVorlage(b.p, b.s);
  assert.ok(!JSON.stringify(v).includes('Geheim'));
  assert.equal(v.geraete.length, 1);
  assert.equal(uebernehmen(modell.neuesProjekt(), modell.laden(v), { schraenke: [v.schraenke[0].id] }).projekt.schraenke.length, 1);
});

test('Nächste Schritte folgen dem Projekt, eigene Aufgaben lassen sich abhaken', () => {
  const w = planer();
  const offen = p => naechsteSchritte(p).filter(x => !x.fertig).map(x => x.id);
  assert.deepEqual(offen(w.projekt), ['kunde', 'schraenke', 'geraete', 'kuehlung', 'pruefung']);
  assert.deepEqual(offen(beispiele.rechenzentrum), []);
  const id = w.tun('schritt.neu', { titel: ' Kunden anrufen ' });
  w.tun('schritt.aendern', { schritt: id, fertig: true });
  assert.deepEqual(w.projekt.schritte, [{ id, titel: 'Kunden anrufen', fertig: true }]);
  assert.deepEqual(modell.laden(JSON.parse(JSON.stringify(w.projekt))).schritte, w.projekt.schritte);
  w.tun('schritt.loeschen', { schritt: id });
  assert.equal(w.projekt.schritte.length, 0);
  assert.throws(() => w.tun('schritt.neu', { titel: '  ' }));
  assert.deepEqual(modell.laden({ raeume: [], schritte: 'Unsinn' }).schritte, []);
});

test('Räume sortieren: Varianten wandern mit', () => {
  const w = planer();
  const a = w.tun('raum.neu', { name: 'A', vorlage: 'leer' });
  const v = w.tun('raum.kopieren', { raum: a, name: 'A2', variante: true });
  const u = w.tun('raum.kopieren', { raum: a, name: 'A3', variante: true });
  const b = w.tun('raum.neu', { name: 'B', vorlage: 'leer' });
  const namen = () => w.projekt.raeume.map(r => r.name).join(' ');
  assert.equal(namen(), 'A A3 A2 B');
  w.tun('raum.verschieben', { raum: b, richtung: 'hoch' });
  assert.equal(namen(), 'B A A3 A2');
  w.tun('raum.verschieben', { raum: v, richtung: 'hoch' });
  assert.equal(namen(), 'B A A2 A3');
  w.tun('raum.verschieben', { raum: v, richtung: 'hoch' });
  assert.equal(namen(), 'B A A2 A3', 'der Stammraum bleibt vorn');
  w.tun('raum.verschieben', { raum: u, richtung: 'runter' });
  assert.equal(namen(), 'B A A2 A3');
});

test('Skizze für die Projektliste', () => {
  const k = projektKopf(beispiele.rechenzentrum);
  assert.equal(k.racks, 24);
  assert.equal(k.skizze.teile.filter(t => t[0] === 'g').length, 2, 'zwei eingehauste Kaltgänge');
  assert.equal(k.skizze.teile.filter(t => t[0] === 'k').length, 12);
  assert.equal(projektKopf(modell.neuesProjekt()).skizze, null);
});
