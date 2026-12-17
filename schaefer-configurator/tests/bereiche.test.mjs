/* Geschäftsbereiche: Kontakt je Produkt, Anfragen an das richtige Postfach. Inhalt: Kontakt und Paketprüfung · gemischter Warenkorb · Pflege im Admin-Bereich · Anleitung für KI-Werkzeuge */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { server, browser, ordner, hochladen, adminAnlegen, ROOT, DATEN } from './hilfen.mjs';

const s = await server(); test.after(() => s.ende());
const { ersterZugang } = await import('../server/konten.js'), admin = browser(s.basis), gast = browser(s.basis);
await adminAnlegen(admin, (await ersterZugang()).split('einladung=')[1]);
// Serverschrank-Beispiel als Paket, produkt.json über aendern(d) angepasst
const paket = aendern => { const p = ordner(path.join(ROOT, 'beispiele', 'serverschrank')), d = JSON.parse(p.get('produkt.json').toString()); aendern(d); return p.set('produkt.json', Buffer.from(JSON.stringify(d))); };
// Inhalte aller Mails im Postausgang (ohne SMTP landen sie als Datei in DATEN/postausgang)
const post = () => fs.readdirSync(path.join(DATEN, 'postausgang')).sort().map(f => fs.readFileSync(path.join(DATEN, 'postausgang', f), 'utf8')), kopf = (m, n) => new RegExp(`^${n}: (.+(?:\\r?\\n[ \\t].+)*)`, 'mi').exec(m)?.[1].replace(/\r?\n[ \t]+/g, ' ') || '';
// Geschäftsbereiche lesen (stand) und speichern (setzen)
const stand = async () => (await admin.get('/api/admin/team')).j.bereiche, setzen = bereiche => admin.put('/api/admin/bereiche', { bereiche });

test('Kontakt kommt vom Bereich des Produkts, ohne Angabe vom ersten; unbekannte Bereiche fallen beim Hochladen auf', async () => {
  const { pruefung, uebernehmen } = await hochladen(admin, paket(() => {})); assert.ok(pruefung.ok, JSON.stringify(pruefung.befunde)); await uebernehmen({}); await admin.post('/api/admin/produkte/serverschrank/veroeffentlichen', { version: 1 });
  assert.equal((await gast.get('/api/produkt/serverschrank')).j.produkt.kontakt.name, 'SCHÄFER IT-Systems'); assert.equal((await gast.get('/api/produkt/kl26')).j.produkt.kontakt.name, 'SCHÄFER Betriebseinrichtungen');
  const f = (await hochladen(admin, paket(d => { d.bereich = 'mond'; }))).pruefung; assert.equal(f.ok, false); assert.match(JSON.stringify(f.befunde), /gibt es noch nicht/);
});
test('Gemischter Warenkorb: jeder Bereich bekommt seine Positionen, der Kunde eine Bestätigung', async () => {
  assert.equal((await setzen((await stand()).map(b => ({ ...b, email: `${b.id}@example.org` })))).status, 200);
  assert.doesNotMatch((await gast.get('/api/produkt/serverschrank')).buf.toString() + (await gast.get('/api/katalog')).buf.toString(), /@example\.org/);   // Postfächer sind nicht öffentlich
  const r = await gast.post('/api/anfrage', { einwilligung: true, kommentar: 'Lieferung im Januar', kontakt: { name: 'Eva', email: 'eva@example.org' }, positionen: [{ produkt: 'kl26', werte: {}, menge: 2 }, { produkt: 'serverschrank', werte: {}, menge: 1 }] }); assert.equal(r.status, 200, r.buf.toString());
  const m = post(), an = x => m.filter(y => kopf(y, 'To') === x); assert.equal(m.length, 3);
  const [kunde] = an('eva@example.org'), [betrieb] = an('betrieb@example.org'), [it] = an('it@example.org'), pdf = x => [...x.matchAll(/filename="?SCHAEFER_Angebotsunterlagen_[\w-]+?-(\d)\.pdf/g)].map(y => y[1]);
  assert.match(kopf(kunde, 'Reply-To'), /betrieb@example\.org.*it@example\.org/); assert.deepEqual([...new Set(pdf(kunde))], ['1', '2']); assert.deepEqual([...new Set(pdf(betrieb))], ['1']); assert.deepEqual([...new Set(pdf(it))], ['2']);
  for (const x of [betrieb, it]) assert.equal(kopf(x, 'Reply-To'), 'eva@example.org');
});
test('Pflege: neuer Bereich ohne Programmänderung, benutzte bleiben, Eingaben werden geprüft', async () => {
  const l = await stand(); assert.equal((await setzen([...l, { id: 'stahl', name: 'SCHÄFER Stahl', telefon: '+49 2735 1234', email: '' }])).status, 200); assert.equal((await hochladen(admin, paket(d => { d.bereich = 'stahl'; }))).pruefung.ok, true);
  assert.equal((await setzen(l)).status, 200); assert.equal((await setzen(l.filter(b => b.id !== 'it'))).status, 409);
  for (const x of [{ name: '' }, { telefon: 'x' }, { email: 'x' }, { id: 'A B' }]) assert.equal((await setzen([{ ...l[0], ...x }, l[1]])).status, 400, JSON.stringify(x));
  assert.equal((await gast.put('/api/admin/bereiche', { bereiche: l })).status, 401);
});
test('Anleitung für KI-Werkzeuge: nur angemeldet, mit Auftrag, Format, Schnittstelle, Farben und allen Vorlagen', async () => {
  assert.equal((await gast.get('/api/admin/ki-anleitung')).status, 401);
  const r = await admin.get('/api/admin/ki-anleitung'), t = r.buf.toString('utf8');
  assert.equal(r.status, 200); assert.match(r.kopf.get('content-type'), /text\/markdown/); assert.match(r.kopf.get('content-disposition'), /SCHAEFER-Produktordner-Anleitung\.md/);
  for (const teil of ['## 2. Was abgegeben wird', '**Piktogramme**', '# Technische Beschreibung: Produktordner', 'vorbereiten(kit, werte)', '| 5010 |']) assert.ok(t.includes(teil), teil);
  for (const v of fs.readdirSync(path.join(ROOT, 'beispiele'))) assert.ok(t.includes(`### ${v}/produkt.json`), v);
});
