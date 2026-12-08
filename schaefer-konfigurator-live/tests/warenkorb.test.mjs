/* =====================================================================
   SCHÄFER Konfigurator Live – Test: geteilter Warenkorb (Schlüssel statt Konto)
   ---------------------------------------------------------------------
   Inhalt
     1. Erzeugter Schlüssel: anlegen, auf einem „anderen Gerät“ öffnen (auch klein und ohne Striche), speichern, Nummer bleibt
     2. Eigener Schlüssel: zu schwach → Anforderung; schon vergeben → stärkere Anforderung, ohne es zu verraten
     3. Falscher Schlüssel: keine Auskunft, nach 20 Fehlversuchen gedrosselt; Positionen werden geprüft und gekürzt
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer, unlocked } from './helpers.mjs';
import { normal, stufe, erzeugen } from '../server/lib/data/warenkorbService.js';

const srv = await startServer();
test.after(() => srv.close());
const a = await unlocked(srv.base), b = await unlocked(srv.base);
const pos = (n = 1) => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, zustand: { produktgruppe: 'kl26', 'anzahl-abteile': String(2 + i) }, titel: 'Kleiderspind KL26', kurz: '300 mm', code: 'KL26-X', menge: 2, bild: 'data:image/jpeg;base64,AAAA', zeit: 1 }));

/* 1. Erzeugter Schlüssel */
test('Erzeugter Schlüssel: anlegen, anderswo öffnen, speichern – Nummer bleibt', async () => {
  const r = await a.post('/api/warenkorb/anlegen', { positionen: pos(2) });
  assert.equal(r.status, 201, r.text);
  assert.match(r.j.schluessel, /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
  assert.ok(r.j.nummer >= 1001);
  // anderes Gerät, klein geschrieben und ohne Striche
  const o = await b.post('/api/warenkorb/oeffnen', { schluessel: r.j.schluessel.toLowerCase().replace(/-/g, ' ') });
  assert.equal(o.status, 200, o.text);
  assert.equal(o.j.nummer, r.j.nummer); assert.equal(o.j.positionen.length, 2); assert.equal(o.j.positionen[1].zustand['anzahl-abteile'], '3');
  const s = await b.post('/api/warenkorb/speichern', { schluessel: r.j.schluessel, positionen: pos(3) });
  assert.equal(s.status, 200, s.text); assert.equal(s.j.nummer, r.j.nummer); assert.ok(s.j.version > r.j.version);
  assert.equal((await a.post('/api/warenkorb/oeffnen', { schluessel: r.j.schluessel })).j.positionen.length, 3);
  assert.equal(normal(' k7qm 4tzp 9wxc '), 'K7QM-4TZP-9WXC'); assert.equal(stufe(erzeugen()), 9);
});

/* 2. Eigener Schlüssel */
test('Eigener Schlüssel: zu schwach → Anforderung, vergeben → stärker, ohne Hinweis auf den anderen Warenkorb', async () => {
  const schwach = await a.post('/api/warenkorb/anlegen', { schluessel: 'baustelle', positionen: [] });
  assert.equal(schwach.status, 400); assert.equal(schwach.j.code, 'schluessel_schwach'); assert.match(schwach.j.hinweis, /8 Zeichen/);
  const ok = await a.post('/api/warenkorb/anlegen', { schluessel: 'Halle7spinde', positionen: pos(1) });
  assert.equal(ok.status, 201, ok.text); assert.equal(ok.j.schluessel, 'Halle7spinde');
  // derselbe Schlüssel noch einmal: gleiche Meldung wie „zu schwach“, nur mit der nächsten Stufe
  const doppelt = await b.post('/api/warenkorb/anlegen', { schluessel: 'Halle7spinde', positionen: [] });
  assert.equal(doppelt.status, 400); assert.equal(doppelt.j.code, 'schluessel_schwach'); assert.equal(doppelt.j.fehler, schwach.j.fehler);
  assert.match(doppelt.j.hinweis, /Sonderzeichen/); assert.doesNotMatch(doppelt.j.fehler + doppelt.j.hinweis, /vergeben|existiert|bereits/i);
  // Groß-/Kleinschreibung zählt bei eigenen Schlüsseln
  assert.equal((await b.post('/api/warenkorb/oeffnen', { schluessel: 'halle7spinde' })).status, 404);
  assert.equal((await b.post('/api/warenkorb/oeffnen', { schluessel: 'Halle7spinde' })).j.nummer, ok.j.nummer);
});

/* 3. Falsche Schlüssel, Prüfung der Positionen */
test('Falscher Schlüssel: keine Auskunft, Drossel nach 20 Fehlversuchen; Positionen werden geprüft', async () => {
  const c = await unlocked(srv.base);
  const zuviel = await c.post('/api/warenkorb/anlegen', { positionen: pos(13) });
  assert.equal(zuviel.status, 400); assert.equal(zuviel.j.code, 'warenkorb_voll');
  const fremd = await c.post('/api/warenkorb/anlegen', { positionen: [{ ...pos(1)[0], bild: 'javascript:alert(1)', boese: 'x', zustand: { 'a b': 'x', gut: 'y' } }] });
  assert.equal(fremd.status, 201, fremd.text);
  assert.equal(fremd.j.positionen[0].bild, ''); assert.equal(fremd.j.positionen[0].boese, undefined); assert.deepEqual(fremd.j.positionen[0].zustand, { gut: 'y' });
  let gedrosselt = false;
  for (let i = 0; i < 22 && !gedrosselt; i++) {
    const r = await c.post('/api/warenkorb/oeffnen', { schluessel: 'ZZZZ-ZZZZ-ZZ' + String(i).padStart(2, '2').replace(/[01]/g, '2') });
    if (r.status === 429) gedrosselt = true; else assert.equal(r.status, 404);
  }
  assert.ok(gedrosselt, 'nach vielen falschen Schlüsseln gedrosselt');
});
