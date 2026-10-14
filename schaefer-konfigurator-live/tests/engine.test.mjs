/* =====================================================================
   SCHÄFER Konfigurator Live – Test: Regel-Engine, Produktprüfung, Zugangs-Token
   ---------------------------------------------------------------------
   Inhalt
     1. Startprodukt Spind ist fehlerfrei und jede Kombination ergibt einen Artikel
     2. Erklärpflicht: In JEDER Auswahl hat jeder gesperrte Wert eine Begründung,
        und jede automatische Anpassung nennt ihren Grund
     3. Begründung aus dem Lieferprogramm nennt die blockierende Auswahl
     4. Produktprüfung: fehlende Begründung, unvollständige Regel, leere Artikeltabelle
     5. Zugangs-Token: gültig, manipuliert, abgelaufen, falscher Schlüssel
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { evaluate, charById } from '../shared/engine.js';
import { checkProduct, blocking } from '../shared/product-check.js';
import { createGateToken, verifyGateToken } from '../shared/gate-token.js';

const spind = JSON.parse(fs.readFileSync(new URL('../data/seed/products/06-spind.json', import.meta.url), 'utf8'));
const choice = spind.characteristics.filter(c => (c.type || 'choice') === 'choice');
const allInputs = () => choice.reduce((acc, c) => acc.flatMap(a => c.values.map(v => ({ ...a, [c.id]: v.id }))), [{}]);

/* 1. */
test('Startprodukt Spind: keine Fehler, jede Auswahl führt zu einem Grundartikel', () => {
  assert.deepEqual(blocking(checkProduct(spind)).map(i => i.message), []);
  for (const inp of allInputs()) assert.equal(evaluate(spind, inp).bom.mainMissing, false, JSON.stringify(inp));
});

/* 2. */
test('Erklärpflicht: jeder gesperrte Wert und jede Anpassung hat eine Begründung', () => {
  let checked = 0;
  for (const inp of allInputs()) {
    const ev = evaluate(spind, inp);
    for (const c of choice) {
      const st = ev.state[c.id];
      for (const v of c.values) if (!st.allowed.includes(String(v.id))) { assert.ok(String(st.reasons[v.id] || '').length > 10, `${c.id}=${v.id} ohne Begründung bei ${JSON.stringify(ev.values)}`); checked++; }
    }
    for (const c of choice) {
      const pinned = evaluate(spind, inp, { pinned: [c.id] });
      for (const a of pinned.adjustments) assert.ok(String(a.reason || '').length > 10, `Anpassung ${a.c} ohne Grund`);
    }
  }
  assert.ok(checked > 100, 'es müssen gesperrte Werte geprüft worden sein');
});

/* 3. */
test('Begründung aus dem Lieferprogramm nennt die blockierende Auswahl', () => {
  const reasons = allInputs().map(inp => evaluate(spind, inp).state.abteilbreite.reasons['400']).filter(r => r && /Lieferprogramm/.test(r));
  assert.ok(reasons.length, 'mindestens eine Auswahl, in der 400 mm laut Tabelle fehlt');
  for (const r of reasons) assert.match(r, /^„400 mm“ gibt es laut Lieferprogramm nicht zusammen mit .+ „.+“\.$/);
});

/* 4. */
test('Produktprüfung erklärt fehlende Begründung, unvollständige Regel und leere Artikeltabelle', () => {
  const d = structuredClone(spind);
  d.rules.push({ when: [{ c: 'abteile', in: ['2'] }], then: { c: 'unterbau', only: ['sockel'] } });
  d.rules.push({ when: [{ c: 'abteile', in: [] }], then: { c: 'unterbau', only: ['sockel'] }, message: 'Begründung vorhanden, aber Regel leer.' });
  d.positions[0].rows = [];
  const iss = blocking(checkProduct(d));
  const has = re => iss.find(i => re.test(i.message));
  assert.ok(has(/hat keine Begründung/)?.hint.length > 20);
  assert.ok(has(/ist unvollständig/)?.hint.includes('Wert'));
  const art = has(/keine Artikelnummer/); assert.ok(art); assert.equal(art.step, 'artikel'); assert.match(art.hint, /Zeilen für alle Kombinationen/);
  for (const i of checkProduct(d)) assert.ok(i.step, 'jeder Befund gehört zu einem Schritt');
});

/* 5. */
test('Zugangs-Token: nur mit richtigem Schlüssel, unverändert und nicht abgelaufen gültig', async () => {
  const key = 'k'.repeat(40);
  const t = await createGateToken(key, 1);
  assert.equal(await verifyGateToken(key, t), true);
  assert.equal(await verifyGateToken('x'.repeat(40), t), false);
  const [v, exp, sig] = t.split('.');
  assert.equal(await verifyGateToken(key, `${v}.${Number(exp) + 999999}.${sig}`), false, 'Ablaufdatum verlängert');
  assert.equal(await verifyGateToken(key, `${v}.${exp}.${sig.startsWith('A') ? 'B' : 'A'}${sig.slice(1)}`), false, 'Signatur verändert');
  assert.equal(await verifyGateToken(key, `${v}.${exp}.${sig.slice(0, -1)}${sig.endsWith('A') ? 'B' : 'A'}`), false, 'abweichende Schreibweise der Signatur');
  const old = await createGateToken(key, -1 / 86400 * 10);
  assert.equal(await verifyGateToken(key, old), false, 'abgelaufen');
  assert.equal(await verifyGateToken('', t), false);
});
export { charById };
