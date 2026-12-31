/* =====================================================================
   IT-Planer – Modul Zeigen
   Inhalt: 1. Kundenansicht: Sicherheit des Links, bereinigte Kopie, Kennwort, Ablauf, Kommentare  2. Szenen und Kennzahlen  3. Rundgang
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { adminAnlegen, browser, ROOT, server } from './hilfen.mjs';
import { modell, planer } from './planer-hilfen.mjs';

const { projektKopf } = await import('../planer/kern/projekt/skizze.js');
const { inhaltVon, zeigtLaden, ZEIGT } = await import('../planer/kern/zeigen/freigabe.js');
const { raumKennzahlen } = await import('../planer/kern/kennzahlen.js');
const { schnell } = await import('../planer/kern/luft/index.js');
const { stueckliste } = await import('../planer/kern/stueckliste.js');
// Je Test eine eigene Adresse des Kunden: sonst greift schon der Vorfilter (server/vorfilter.js) für alle Tests zusammen
process.env.HINTER_PROXY = '1';
const s = await server();
test.after(() => s.ende());
const { ersterZugang } = await import('../server/konten.js');
const { q } = await import('../server/db.js');
const chef = browser(s.basis);
await adminAnlegen(chef, (await ersterZugang()).split('einladung=')[1]);
async function konto(name, rolle) {
  const b = browser(s.basis);
  const email = `${name.toLowerCase()}@example.com`;
  const { link } = (await chef.post('/api/admin/team', { name, email, rolle })).j;
  await adminAnlegen(b, link.split('einladung=')[1], { name, email });
  return b;
}
const anna = await konto('Anna', 'planung');
const ben = await konto('Ben', 'planung');
const kunde = browser(s.basis);
let adresse = 1;
const drosselnLeeren = () => {
  adresse++;
  return q.tun("DELETE FROM drossel WHERE schluessel LIKE 'ansicht%' OR schluessel LIKE 'planer-%'");
};
const vomKunden = (pfad, daten) => kunde.post(pfad, daten, { 'X-Forwarded-For': `203.0.113.${adresse}` });

const ALLES = Object.fromEntries(ZEIGT.map(([id]) => [id, true]));
const OHNE_NAMEN = { ...ALLES, namen: false };

/** Projekt, in dem in jedem Freitext und jedem Geldbetrag ein wiedererkennbarer Wert steht */
function kanarien() {
  const s0 = planer(modell.neuesProjekt({ name: 'KANARIE-projekt', kunde: 'KANARIE-kunde', ort: 'KANARIE-ort', notiz: 'KANARIE-notiz' }));
  s0.tun('raum.neu', { vorlage: 'kaltgang' });
  s0.tun('raum.neu', { vorlage: 'klein' });
  const p = JSON.parse(JSON.stringify(s0.projekt));
  p.annahmen = { strompreis: 0.77123, co2: 777, zuluft: 23 };
  p.geraete = [{ id: 'z0', name: 'KANARIE-geraet', he: 1, tiefe: 600, kg: 11, watt: 321, netzteile: 2, stecker: 'c14', gruppe: 'KANARIE-gruppe', luft: 'vh', farbe: '#112233', front: 'server' }];
  p.positionen = [{ id: 'v1', name: 'KANARIE-position', sap: 'KANARIE-sap', menge: 1, einheit: 'Stück', gruppe: 'KANARIE-posgruppe', preis: 98765.43, optional: false }];
  p.schraenke.forEach((x, i) => {
    x.name = `KANARIE-schrank${i}`;
    x.notiz = 'KANARIE-schranknotiz';
    x.werte.gravur = 'KANARIE-gravur';
    x.bestueckung.forEach((e, k) => {
      e.name = `KANARIE-einbau${k}`;
      e.notiz = 'KANARIE-einbaunotiz';
    });
  });
  p.schraenke[0].bestueckung[0].geraet = 'z0';
  p.schraenke.push({ ...modell.neuerSchrank({ name: 'KANARIE-unbenutzt' }) });
  p.raeume.forEach((r, i) => {
    r.name = `KANARIE-raum${i}`;
    r.notiz = 'KANARIE-raumnotiz';
    r.reihen.forEach(reihe => reihe.plaetze.forEach((t, k) => { t.name = `KANARIE-platz${k}`; }));
    r.objekte.push({ id: `ot${i}`, art: 'text', x: 0, z: 0, dreh: 0, name: 'KANARIE-textname', text: 'KANARIE-text' });
    r.objekte.push({ id: `ob${i}`, art: 'saeule', x: r.breite / 2 - 300, z: r.tiefe / 2 - 300, dreh: 0, name: 'KANARIE-saeule', breite: 200, tiefe: 200 });
    r.klima.geraete = [{ id: 'gg1', name: 'KANARIE-umluft', x: 0, z: 0, dreh: 0, kw: 30, m3h: 8000 }];
    r.klima.faelle = [{ id: 'gf1', name: 'KANARIE-fall', fall: {}, werte: null }];
    r.strom.energie.waermepreis = 0.33123;
    r.strom.energie.mehrkosten = { wasser: 54321.5 };
    r.zeigen = { takt: 12, szenen: [
      { id: 'u1x', art: 'start', titel: null, text: null, notiz: 'KANARIE-vortrag' },
      { id: 'u2x', art: 'ueberblick', aus: true, titel: 'KANARIE-aus', text: 'KANARIE-austext', notiz: '' },
      { id: 'u3x', art: 'schrank', titel: null, text: null, platz: r.reihen[0].plaetze[1].id, notiz: 'KANARIE-vortrag' },
      { id: 'u4x', art: 'zahlen', titel: 'Für den Kunden', text: null, notiz: '' },
    ] };
  });
  return modell.laden(p);
}
const P = kanarien();
const senden = (projekt, mehr = {}) => ({ projekt, kopf: projektKopf(projekt), ...mehr });
assert.equal((await anna.post('/api/planer/projekte', senden(P))).status, 200);
const PFAD = `/api/planer/projekte/${P.id}/freigaben`;
const angaben = (mehr = {}) => ({ titel: 'Ihr neues Rechenzentrum', zeigt: OHNE_NAMEN, raeume: [P.raeume[0].id], ...mehr });
async function neu(mehr) {
  const r = await anna.post(PFAD, angaben(mehr));
  assert.equal(r.status, 200, r.j?.fehler);
  return { ...r.j.freigabe, k: r.j.linkSchluessel };
}
const oeffnen = (schluessel, mehr = {}) => vomKunden('/api/planer/ansicht', { schluessel, ...mehr });

/* ---------- 1. Kundenansicht ---------- */
test('Alle Schnittstellen zum Verwalten verlangen Anmeldung und das Recht; die Datei enthält nur zwei öffentliche', async () => {
  const quelle = fs.readFileSync(path.join(ROOT, 'planer', 'server', 'freigabe.js'), 'utf8');
  const routen = [...quelle.matchAll(/^ {2}planung\('(\w+)', '([^']+)'/gm)].map(m => [m[1], `/api/planer${m[2].replace(/:\w+/g, 'x')}`]);
  assert.equal(routen.length, 9);
  assert.deepEqual([...quelle.matchAll(/^ {2}r\.(\w+)\('([^']+)'/gm)].map(m => `${m[1]} ${m[2]}`), ['post /api/planer/ansicht', 'post /api/planer/ansicht/kommentar']);
  for (const [m, p] of routen) assert.equal((await kunde[m](p, ...(m === 'get' || m === 'del' ? [] : [{}]))).status, 401, `${m} ${p}`);
});

test('Schlüssel: 192 Bit Zufall, in der Datenbank nur als Hash, in keiner Liste und keinem Protokoll', async () => {
  const a = await neu();
  const b = await neu();
  assert.match(a.k, /^[\w-]{32}$/);
  assert.equal(Buffer.from(a.k, 'base64url').length, 24);
  assert.notEqual(a.k, b.k);
  const alles = JSON.stringify([await q.alle('SELECT * FROM planer_freigaben'), await q.alle('SELECT * FROM protokoll'), await q.alle('SELECT * FROM drossel')]);
  assert.ok(!alles.includes(a.k) && !alles.includes(b.k));
  const zeile = await q.eine('SELECT hash FROM planer_freigaben WHERE id = $1', a.id);
  assert.match(zeile.hash, /^[0-9a-f]{64}$/);
  assert.notEqual(zeile.hash, crypto.createHash('sha256').update(a.k).digest('hex'), 'Hash mit eigenem Zweck');
  const l = JSON.stringify((await anna.get(PFAD)).j);
  assert.ok(!l.includes(a.k) && !l.includes(zeile.hash));
});

test('Kunde bekommt eine bereinigte Kopie: kein Freitext, kein Name, kein Preis, keine fremden Räume', async () => {
  const f = await neu();
  const r = await oeffnen(f.k);
  assert.equal(r.status, 200);
  assert.equal(r.kopf.get('cache-control'), 'no-store');
  assert.match(r.kopf.get('x-robots-tag'), /noindex/);
  const text = r.buf.toString('utf8');
  assert.ok(!/KANARIE/i.test(text), text.match(/.{60}KANARIE.{30}/i)?.[0]);
  for (const x of ['98765', '0.77123', '0.33123', '54321', '"co2"', 'strompreis', '@example', '"Anna', 'preis', 'rabatt', 'gravur', 'besitzer', P.id, P.raeume[0].id, P.raeume[0].reihen[0].id, P.schraenke[0].id]) assert.ok(!text.includes(x), `„${x}“ darf nicht nach außen`);
  const { inhalt } = r.j;
  assert.equal(inhalt.projekt.raeume.length, 1);
  assert.deepEqual([inhalt.titel, inhalt.projekt.id], ['Ihr neues Rechenzentrum', 'ansicht']);
  // Neue Felder im Datenmodell dürfen hier nicht von selbst auftauchen
  assert.deepEqual(Object.keys(inhalt.projekt).sort(), ['annahmen', 'format', 'geraete', 'id', 'name', 'raeume', 'schraenke']);
  assert.deepEqual(Object.keys(inhalt.projekt.raeume[0]).sort(), ['breite', 'doppelboden', 'hoehe', 'id', 'klima', 'name', 'objekte', 'reihen', 'tiefe', 'w', 'zeigen']);
  assert.ok(inhalt.projekt.schraenke.every((x, i) => x.name === `Rack ${i + 1}`));
  assert.ok(inhalt.raeume[0].szenen.length >= 2 && !inhalt.raeume[0].szenen.some(x => x.art === 'ueberblick'), 'ausgeblendete Szene bleibt drinnen');
  assert.equal(inhalt.raeume[0].szenen.at(-1).titel, 'Für den Kunden');
});

test('Kundenlink mit allen Freigaben: keine Preise, keine eigenen Kosten, keine Angaben aus dem Angebot, keine internen Notizen', async () => {
  const p = JSON.parse(JSON.stringify(P));
  const artikel = Object.fromEntries(stueckliste(P).posten.map((x, i) => [x.schluessel || x.id || `x${i}`, { preis: 65432.1, rabatt: 17.31, kosten: 43217.89, status: 'optional' }]));
  p.angebot = { ...p.angebot, nummer: 'INTERN-nummer', ansprechpartner: 'INTERN-person', telefon: 'INTERN-telefon', email: 'INTERN-mail', rabatt: 17.31, aufschlag: 23.47, aufschlagName: 'INTERN-aufschlag', artikel, texte: { einleitung: 'INTERN-text' } };
  const laut = modell.laden(p);
  assert.ok(Object.values(laut.angebot.artikel).some(x => x.kosten === 43217.89), 'Prüfwerte stehen im Projekt');
  const inhalt = JSON.parse(JSON.stringify(inhaltVon(laut, { titel: 'Alles', zeigt: ALLES })));
  const text = JSON.stringify(inhalt);
  assert.ok(inhalt.liste.flatMap(g => g.zeilen).length > 5 && inhalt.raeume.every(r => r.zahlen.length), 'Es ist wirklich alles freigegeben');
  for (const x of ['INTERN', '65432', '43217', '17.31', '23.47', '98765', '54321', 'KANARIE-notiz', 'KANARIE-raumnotiz', 'KANARIE-schranknotiz', 'KANARIE-einbaunotiz', 'KANARIE-vortrag', 'KANARIE-kunde', 'KANARIE-ort', 'KANARIE-projekt', 'KANARIE-position', 'KANARIE-aus']) assert.ok(!text.includes(x), `„${x}“ darf nicht nach außen`);
  const pruefen = (o, weg = '') => {
    for (const [k, v] of Object.entries(o || {})) {
      assert.doesNotMatch(k, /preis|kosten|rabatt|aufschlag|marge|angebot|position|kunde$|email|telefon/i, `Feld ${weg}.${k}`);
      if (/notiz/i.test(k)) assert.equal(v, '', `Feld ${weg}.${k}`);
      if (v && typeof v === 'object') pruefen(v, `${weg}.${k}`);
    }
  };
  pruefen(inhalt);
});

test('Die Kopie rechnet wie das Original: gleiche Racks, Leistung, Kühlung, Luft und Stückliste', () => {
  const p = planer(modell.neuesProjekt());
  for (const vorlage of ['kaltgang', 'klein']) p.tun('raum.neu', { vorlage });
  const i = JSON.parse(JSON.stringify(inhaltVon(p.projekt, { titel: 'x', zeigt: OHNE_NAMEN })));
  const k = modell.laden(i.projekt);
  const wahl = ({ schraenke, zaehlung, ...mehr }) => mehr;
  p.projekt.raeume.forEach((r, n) => {
    assert.deepEqual(wahl(raumKennzahlen(k, k.raeume[n])), wahl(raumKennzahlen(p.projekt, r)));
    assert.deepEqual(schnell(k, k.raeume[n]).raum.max, schnell(p.projekt, r).raum.max);
  });
  const zeilen = stueckliste(p.projekt).posten.filter(x => x.key).length;
  assert.ok(i.liste.flatMap(g => g.zeilen).length > 10 && zeilen > 10);
  const menge = l => l.reduce((a, x) => a + x.menge, 0);
  assert.equal(menge(i.liste.flatMap(g => g.zeilen)), menge(stueckliste(p.projekt).posten));
});

test('Nicht Gewähltes fehlt ganz: Leistung, Bestückung, Zahlen, Stückliste, Plan', () => {
  const nur = (...l) => Object.fromEntries(l.map(id => [id, true]));
  const i = z => inhaltVon(P, { titel: 'x', zeigt: z, raeume: [P.raeume[0].id] });
  const plan = i(nur('grundriss'));
  assert.ok(plan.projekt.schraenke.every(x => x.bestueckung.length === 0) && plan.projekt.geraete.length === 0);
  assert.deepEqual([plan.liste, plan.raeume[0].zahlen, plan.raeume[0].szenen], [null, [], []]);
  const drei = i(nur('raum3d'));
  assert.ok(drei.projekt.schraenke.every(x => x.bestueckung.every(e => !('watt' in e) && !('kg' in e))));
  assert.ok(drei.projekt.geraete.every(g => g.watt === 0 && g.kg === 0 && !('wattMax' in g)));
  assert.deepEqual(drei.projekt.annahmen, {});
  assert.ok(drei.raeume[0].szenen.every(x => x.art !== 'zahlen' && x.art !== 'luft' && x.zahlen.length === 0));
  const zahlen = i(nur('kennzahlen', 'stueckliste'));
  assert.equal(zahlen.projekt, null);
  assert.ok(zahlen.raeume[0].zahlen.length > 5 && zahlen.liste.length);
  assert.equal(zeigtLaden({ luft: true }).luft, false, 'Luft nur mit 3D');
  assert.deepEqual(zeigtLaden({ raum3d: 'ja', preise: true, namen: 1 }), zeigtLaden({}), 'nur echte Ja-Werte und bekannte Felder');
  const mit = JSON.stringify(i({ ...ALLES }));
  assert.ok(mit.includes('KANARIE-raum0') && mit.includes('KANARIE-schrank0'), 'Namen nur auf Wunsch');
  for (const x of ['kunde', 'ort', 'notiz', 'schranknotiz', 'einbaunotiz', 'raumnotiz', 'position', 'sap', 'gravur', 'gruppe', 'vortrag', 'unbenutzt', 'fall', 'raum1', 'aus']) assert.ok(!mit.includes(`KANARIE-${x}"`), `auch mit Namen nie: ${x}`);
});

test('Falsch, abgelaufen, zurückgezogen, Papierkorb: immer dieselbe Antwort', async () => {
  await drosselnLeeren();
  const falsch = await oeffnen(crypto.randomBytes(24).toString('base64url'));
  assert.equal(falsch.status, 404);
  const gleich = (r, was) => {
    assert.equal(r.status, 404, was);
    assert.deepEqual(r.j, falsch.j, was);
    assert.equal(r.kopf.get('cache-control'), 'no-store');
  };
  for (const x of ['', 'kurz', '../../etc', null, 7, { a: 1 }, 'x'.repeat(5000)]) if (String(x).length < 4000) gleich(await oeffnen(x), `missgestaltet ${JSON.stringify(x)}`);
  assert.equal((await oeffnen('x'.repeat(5000))).status, 413, 'große Körper gar nicht erst lesen');

  const ab = await neu({ kennwort: 'gutes-kennwort' });
  await q.tun("UPDATE planer_freigaben SET bis = now() - interval '1 minute' WHERE id = $1", ab.id);
  gleich(await oeffnen(ab.k), 'abgelaufen, auch mit Kennwort');
  assert.equal((await anna.get(PFAD)).j.freigaben.find(x => x.id === ab.id).zustand, 'abgelaufen');

  const zu = await neu();
  assert.equal((await oeffnen(zu.k)).status, 200);
  assert.equal((await anna.del(`/api/planer/freigaben/${zu.id}`)).j.freigabe.zustand, 'zurueckgezogen');
  gleich(await oeffnen(zu.k), 'zurückgezogen');
  assert.equal((await q.eine('SELECT inhalt FROM planer_freigaben WHERE id = $1', zu.id)).inhalt, '', 'Kopie ist weg');
  assert.equal((await anna.put(`/api/planer/freigaben/${zu.id}`, { tage: 10 })).status, 409, 'lebt nicht wieder auf');
  assert.equal((await anna.post(`/api/planer/freigaben/${zu.id}/schluessel`)).status, 409);

  const korb = await neu();
  await q.tun('UPDATE planer_projekte SET geloescht = now() WHERE id = $1', P.id);
  gleich(await oeffnen(korb.k), 'Projekt im Papierkorb');
  await q.tun('UPDATE planer_projekte SET geloescht = NULL WHERE id = $1', P.id);
  assert.equal((await oeffnen(korb.k)).status, 200);
});

test('Neuer Link macht den alten ungültig; Aktualisieren behält den Link und zeigt den neuen Stand', async () => {
  await drosselnLeeren();
  const f = await neu();
  const r = (await anna.post(`/api/planer/freigaben/${f.id}/schluessel`)).j;
  assert.equal((await oeffnen(f.k)).status, 404);
  assert.equal((await oeffnen(r.linkSchluessel)).status, 200);

  const p = structuredClone(P);
  p.raeume[0].breite += 1000;
  const { version } = (await anna.get(PFAD)).j;
  assert.equal((await anna.put(`/api/planer/projekte/${P.id}`, senden(p, { basis: version }))).status, 200);
  assert.equal((await anna.get(PFAD)).j.freigaben.find(x => x.id === f.id).veraltet, true);
  assert.equal((await oeffnen(r.linkSchluessel)).j.inhalt.projekt.raeume[0].breite, P.raeume[0].breite, 'Kopie bleibt, bis jemand aktualisiert');
  assert.equal((await anna.put(`/api/planer/freigaben/${f.id}`, { tage: 5 })).j.freigabe.veraltet, true, 'längere Laufzeit ändert den Inhalt nicht');
  assert.equal((await anna.put(`/api/planer/freigaben/${f.id}`, { aktualisieren: true })).j.freigabe.veraltet, false);
  assert.equal((await oeffnen(r.linkSchluessel)).j.inhalt.projekt.raeume[0].breite, P.raeume[0].breite + 1000);
});

test('Nur wer das Projekt sieht, kann es zeigen', async () => {
  await drosselnLeeren();
  const f = await neu();
  assert.equal((await ben.get(PFAD)).status, 404);
  assert.equal((await ben.post(PFAD, angaben())).status, 404);
  for (const [m, pfad, d] of [['put', '', { tage: 9 }], ['del', ''], ['post', '/schluessel', {}], ['get', '/kommentare']]) assert.equal((await ben[m](`/api/planer/freigaben/${f.id}${pfad}`, d)).status, 404, `${m} ${pfad}`);
  assert.equal((await oeffnen(f.k)).status, 200, 'unverändert offen');
});

test('Eingaben beim Anlegen werden geprüft', async () => {
  await drosselnLeeren();
  const code = async mehr => (await anna.post(PFAD, angaben(mehr))).j.code;
  assert.equal(await code({ titel: '  \u200b ' }), 'titel_fehlt');
  assert.equal(await code({ zeigt: { namen: true, kommentare: true } }), 'nichts_gewaehlt');
  assert.equal(await code({ raeume: ['gibtesnicht'] }), 'raum_fehlt');
  assert.equal(await code({ tage: 0 }), 'tage_ungueltig');
  assert.equal(await code({ tage: 366 }), 'tage_ungueltig');
  assert.equal(await code({ kennwort: 'kurz' }), 'kennwort_kurz');
});

test('Kennwort: scrypt in der Datenbank, Ausweis statt Kennwort, gedrosselt', async () => {
  await drosselnLeeren();
  const f = await neu({ kennwort: 'Blaue-Türen-42' });
  const zeile = await q.eine('SELECT kennwort FROM planer_freigaben WHERE id = $1', f.id);
  assert.match(zeile.kennwort, /^[\w-]{22}\.[\w-]{86}$/);
  const ohne = await oeffnen(f.k);
  assert.deepEqual([ohne.status, ohne.j.code], [401, 'kennwort_noetig']);
  assert.ok(!('inhalt' in ohne.j));
  assert.equal((await oeffnen(f.k, { kennwort: 'falsch-falsch' })).j.code, 'kennwort_falsch');
  const mit = await oeffnen(f.k, { kennwort: 'Blaue-Türen-42' });
  assert.equal(mit.status, 200);
  assert.ok(mit.j.ausweis);
  assert.equal((await oeffnen(f.k, { ausweis: mit.j.ausweis })).status, 200);
  const [ablauf, siegel] = mit.j.ausweis.split('.');
  for (const x of [`${Number(ablauf) + 1}.${siegel}`, `${ablauf}.${siegel.slice(0, -2)}AA`, `${ablauf}.`, '.', 'x', { a: 1 }]) assert.equal((await oeffnen(f.k, { ausweis: x })).j.code, 'kennwort_noetig', JSON.stringify(x));

  const g = await neu({ kennwort: 'Blaue-Türen-42' });
  assert.equal((await oeffnen(g.k, { ausweis: mit.j.ausweis })).status, 401, 'Ausweis gilt nur für seinen Link');
  assert.equal((await anna.put(`/api/planer/freigaben/${f.id}`, { kennwort: 'Neues-Kennwort-7' })).status, 200);
  assert.equal((await oeffnen(f.k, { ausweis: mit.j.ausweis })).status, 401, 'neues Kennwort, alter Ausweis ungültig');
  let letzter;
  for (let i = 0; i < 11; i++) letzter = await oeffnen(g.k, { kennwort: `falsch-${i}-falsch` });
  assert.equal(letzter.status, 429);
  assert.equal((await oeffnen(g.k, { kennwort: 'Blaue-Türen-42' })).status, 429, 'dann auch das richtige erst später');
  await drosselnLeeren();
  assert.equal((await anna.put(`/api/planer/freigaben/${f.id}`, { kennwort: '' })).j.freigabe.kennwort, false);
  assert.equal((await oeffnen(f.k)).status, 200);
});

test('Raten von Schlüsseln wird gesperrt', async () => {
  await drosselnLeeren();
  const f = await neu();
  let r;
  for (let i = 0; i < 31; i++) r = await oeffnen(crypto.randomBytes(24).toString('base64url'));
  assert.equal(r.status, 429);
  assert.equal((await oeffnen(f.k)).status, 429, 'gilt für das ganze Netz');
  await drosselnLeeren();
});

test('Kommentare: geprüft, ohne unsichtbare Zeichen, mit Antwort, gedrosselt, abschaltbar', async () => {
  await drosselnLeeren();
  const f = await neu();
  const sagen = (d, k = f.k) => vomKunden('/api/planer/ansicht/kommentar', { schluessel: k, name: 'Frau Muster', text: 'Geht das auch in Weiß?', ...d });
  assert.equal((await sagen({ name: '\u202e\u200b' })).j.code, 'name_fehlt');
  assert.equal((await sagen({ text: '' })).j.code, 'text_fehlt');
  const r = await sagen({ text: '<img src=x onerror=alert(1)>\u202e\u0000\n\n\n\nZeile 2', wo: '3D-Ansicht' });
  assert.equal(r.status, 200);
  assert.deepEqual(r.j.kommentare.map(k => [k.name, k.text, k.wo]), [['Frau Muster', '<img src=x onerror=alert(1)>\n\nZeile 2', '3D-Ansicht']], 'bleibt Text, die Seite setzt ihn nie als HTML ein');
  assert.ok(!('nr' in r.j.kommentare[0]) && !('gelesen' in r.j.kommentare[0]));
  assert.equal((await sagen({ text: 'x'.repeat(9000) })).j.kommentare.at(-1).text.length, 1500);
  const vorher = (await q.eine('SELECT count(*)::int AS n FROM planer_kommentare')).n;
  assert.equal((await sagen({ website: 'https://spam.example' })).status, 200);
  assert.equal((await q.eine('SELECT count(*)::int AS n FROM planer_kommentare')).n, vorher, 'Falle: nichts gespeichert');

  const l = (await anna.get(`/api/planer/freigaben/${f.id}/kommentare`)).j.kommentare;
  assert.equal((await anna.get(PFAD)).j.freigaben.find(x => x.id === f.id).neu, 2);
  assert.equal((await anna.put(`/api/planer/freigaben/${f.id}/kommentare/${l[0].nr}`, { antwort: 'Ja, gern.' })).j.kommentare[0].antwort, 'Ja, gern.');
  const kd = (await oeffnen(f.k)).j.kommentare;
  assert.equal(kd[0].antwort, 'Ja, gern.');
  assert.ok(!JSON.stringify(kd).includes('Anna'));
  const g = await neu();
  assert.equal((await anna.put(`/api/planer/freigaben/${g.id}/kommentare/${l[0].nr}`, { antwort: 'x' })).status, 404, 'Nummer einer anderen Freigabe');
  assert.equal((await anna.del(`/api/planer/freigaben/${f.id}/kommentare/${l[1].nr}`)).j.kommentare.length, 1);

  let letzter;
  for (let i = 0; i < 11; i++) letzter = await sagen({ text: `Nachricht ${i}` });
  assert.equal(letzter.status, 429);
  await drosselnLeeren();
  const still = await neu({ zeigt: { ...OHNE_NAMEN, kommentare: false } });
  assert.equal((await sagen({}, still.k)).status, 403);
  const geheim = await neu({ kennwort: 'gutes-kennwort' });
  assert.equal((await sagen({}, geheim.k)).status, 401, 'mit Kennwort nur nach dem Öffnen');
  assert.equal((await sagen({}, 'A'.repeat(32))).status, 404);
});

test('Ohne Kopfzeile X-SKP und von fremden Seiten geht nichts', async () => {
  await drosselnLeeren();
  const f = await neu();
  const koerper = JSON.stringify({ schluessel: f.k });
  const ruf = kopf => fetch(`${s.basis}/api/planer/ansicht`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...kopf }, body: koerper });
  assert.equal((await ruf({})).status, 403);
  assert.equal((await ruf({ 'X-SKP': '1', Origin: 'https://boese.example' })).status, 403);
});

test('Seite der Kundenansicht nur für Adressen mit Schlüssel, nie in Suchmaschinen', async () => {
  const r = await kunde.get(`/planer/ansicht/${'A'.repeat(32)}`);
  assert.equal(r.status, 200);
  assert.match(r.buf.toString('utf8'), /<meta name="robots" content="noindex/);
  assert.equal((await kunde.get('/planer/ansicht/x')).status, 404);
  assert.equal((await kunde.get('/planer/server/freigabe.js')).status, 404, 'Servercode bleibt unsichtbar');
});

test('Löschen: Kommentare und Freigaben verschwinden mit dem Projekt', async () => {
  await drosselnLeeren();
  const f = await neu();
  assert.equal((await anna.del(`/api/planer/freigaben/${f.id}?endgueltig=1`)).status, 409, 'offene zuerst zurückziehen');
  await anna.del(`/api/planer/freigaben/${f.id}`);
  assert.deepEqual((await anna.del(`/api/planer/freigaben/${f.id}?endgueltig=1`)).j, { geloescht: true });
  await anna.del(`/api/planer/projekte/${P.id}`);
  await anna.del(`/api/planer/projekte/${P.id}?endgueltig=1`);
  assert.deepEqual([(await q.eine('SELECT count(*)::int AS n FROM planer_freigaben')).n, (await q.eine('SELECT count(*)::int AS n FROM planer_kommentare')).n], [0, 0]);
});

/* ---------- 2. Szenen und Kennzahlen ---------- */
const { szenenVon, vorschlag } = await import('../planer/kern/zeigen/szenen.js');
const { zahlenVon } = await import('../planer/kern/zeigen/zahlen.js');
const { energie } = await import('../planer/kern/strom/energie.js');
const raumMit = (vorlage = 'kaltgang') => {
  const p = planer(modell.neuesProjekt());
  p.tun('raum.neu', { vorlage });
  return p;
};

test('Kennzahlen sind dieselben wie in Fußzeile, Klima und Strom', () => {
  const { projekt } = raumMit();
  const raum = projekt.raeume[0];
  const k = raumKennzahlen(projekt, raum);
  const z = Object.fromEntries(zahlenVon(projekt, raum).map(x => [x.id, x.wert]));
  const rund = (x, n) => Number(x.toFixed(n));
  assert.deepEqual([z.racks, z.last, z.kuehlung, z.reserve, z.pue, z.eintritt], [k.racks, rund(k.kw, 1), rund(k.kuehlung, 1), rund(k.kaeltereserve, 1), rund(energie(projekt, raum).pue, 2), rund(schnell(projekt, raum).raum.max, 1)]);
});

test('Vorschlag passt zum Raum; leerer Raum zeigt nichts Erfundenes', () => {
  const p = raumMit();
  assert.deepEqual(vorschlag(p.projekt, p.projekt.raeume[0]).map(s => s.art), ['start', 'aufbau', 'ueberblick', 'gang', 'schrank', 'luft', 'strom', 'rundgang', 'zahlen']);
  const leer = planer(modell.neuesProjekt());
  leer.tun('raum.neu', {});
  const arten = szenenVon(leer.projekt, leer.projekt.raeume[0]).map(s => s.art);
  for (const x of ['gang', 'schrank', 'luft', 'strom', 'rundgang', 'zahlen']) assert.ok(leer.projekt.raeume[0].reihen.length || !arten.includes(x), x);
  for (const vorlage of ['kaltgang', 'gross', 'klein']) {
    const q0 = raumMit(vorlage);
    for (const x of szenenVon(q0.projekt, q0.projekt.raeume[0], { zahlen: false })) {
      assert.ok(x.titel, `${vorlage} ${x.art}`);
      assert.ok(!/[–—]/.test(x.titel + x.text), 'keine Gedankenstriche');
      assert.ok(x.art === 'grundriss' || !/\d/.test(x.text), `ohne Kennzahlen keine Werte im Text: ${x.text}`);
    }
  }
});

test('Szenen ändern, schieben, löschen, zurücksetzen; Daten bleiben beim Laden erhalten', () => {
  const p = raumMit();
  const raum = p.projekt.raeume[0].id;
  const szenen = () => p.projekt.raeume[0].zeigen.szenen;
  assert.equal(szenen(), null);
  p.tun('zeigen.szene.aendern', { raum, szene: 'auto-gang', titel: 'Kühl', notiz: 'Tür zeigen' });
  assert.deepEqual([szenen().length, szenen()[3].titel, szenen()[3].notiz, szenen()[3].text], [9, 'Kühl', 'Tür zeigen', null]);
  p.tun('zeigen.szene.aendern', { raum, szene: 'auto-gang', titel: null });
  assert.equal(szenenVon(p.projekt, p.projekt.raeume[0])[3].titel, 'Im Kaltgang');
  const id = p.tun('zeigen.szene.neu', { raum, art: 'frei', nach: 'auto-start', titel: 'Blick', kamera: { von: [1, 2, 3], nach: [0, 1, 0] } });
  assert.deepEqual([szenen()[1].id, szenen()[1].kamera], [id, { von: [1, 2, 3], nach: [0, 1, 0], fov: 38 }]);
  p.tun('zeigen.szene.schieben', { raum, szene: id, stelle: 5 });
  assert.equal(szenen()[5].id, id);
  assert.deepEqual(modell.laden(JSON.parse(JSON.stringify(p.projekt))).raeume[0].zeigen, p.projekt.raeume[0].zeigen);
  p.tun('zeigen.szene.loeschen', { raum, szene: id });
  assert.equal(szenen().length, 9);
  p.tun('zeigen.szene.aendern', { raum, szene: 'auto-luft', aus: true });
  assert.equal(szenenVon(p.projekt, p.projekt.raeume[0]).length, 8);
  assert.equal(szenenVon(p.projekt, p.projekt.raeume[0], { alle: true }).length, 9);
  p.tun('zeigen.vorschlag', { raum });
  assert.equal(szenen(), null);
  assert.throws(() => p.tun('zeigen.szene.aendern', { raum, szene: 'gibtesnicht', titel: 'x' }));
});

/* ---------- 3. Rundgang ---------- */
const { abstand, hindernisse, KOERPER, rundgang, schieben } = await import('../planer/kern/zeigen/weg.js');

test('Rundgang: führt durch den Kaltgang, stößt nirgends an, ohne Sprünge und enge Kehren', () => {
  for (const vorlage of ['kaltgang', 'gross', 'klein']) {
    const { projekt } = raumMit(vorlage);
    const raum = projekt.raeume[0];
    const h = hindernisse(projekt, raum);
    const w = rundgang(projekt, raum);
    assert.ok(w && w.laenge > 6, `${vorlage}: ${w?.laenge}`);
    let eng = Infinity;
    w.punkte.forEach(([x, z], i) => {
      eng = Math.min(eng, abstand(h, x, z));
      if (i) assert.ok(Math.hypot(x - w.punkte[i - 1][0], z - w.punkte[i - 1][1]) < 0.12);
    });
    assert.ok(eng >= KOERPER - 0.02, `${vorlage}: ${eng.toFixed(2)} m Abstand`);
  }
  const { projekt } = raumMit();
  const w = rundgang(projekt, projekt.raeume[0]);
  assert.ok(w.punkte.some(([x, z]) => Math.abs(x) < 0.2 && Math.abs(z) < 0.15), 'einmal durch die Mitte des Kaltgangs');
});

test('Freies Gehen gleitet an Racks entlang und endet an Wänden', () => {
  const { projekt } = raumMit();
  const h = hindernisse(projekt, projekt.raeume[0]);
  let ort = [0, 0];
  for (let i = 0; i < 400; i++) ort = schieben(h, ort, [ort[0] + 0.02, ort[1] + 0.02]);
  assert.ok(abstand(h, ...ort) >= KOERPER - 1e-6);
  assert.ok(ort[0] > 2, 'kommt trotz Rack an der Seite voran');
});

test('Frei stehendes Rack: Szene „Rack im Detail“ gibt es auch ohne Reihe, beim Kunden mit neuer Kennung', () => {
  const p = planer(modell.neuesProjekt());
  p.tun('raum.neu', { vorlage: 'edge' });
  const raum = p.projekt.raeume[0];
  const o = raum.objekte.find(x => x.art === 'schrank');
  assert.equal(raum.reihen.length, 0);
  const s = szenenVon(p.projekt, raum).find(x => x.art === 'schrank');
  assert.deepEqual([s.platz, s.schrank, s.titel], [o.id, o.schrank, p.projekt.schraenke.find(x => x.id === o.schrank).name]);
  p.tun('zeigen.szene.aendern', { raum: raum.id, szene: s.id, platz: o.id });
  const i = JSON.parse(JSON.stringify(inhaltVon(p.projekt, { titel: 'x', zeigt: OHNE_NAMEN })));
  const beimKunden = modell.laden(i.projekt).raeume[0].objekte.find(x => x.art === 'schrank');
  assert.equal(i.raeume[0].szenen.find(x => x.art === 'schrank').platz, beimKunden.id);
  assert.ok(!JSON.stringify(i).includes(o.id));
});
