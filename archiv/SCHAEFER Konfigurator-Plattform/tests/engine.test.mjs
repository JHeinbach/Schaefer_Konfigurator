/* Tests der Konfigurations-Engine:  npm test */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluate, feasibility, validateDefinition, checkEndNumber, sha256Hex, renderTemplate } from '../shared/engine.js';
import { resolveModelParams } from '../shared/builders-meta.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const load = id => JSON.parse(fs.readFileSync(path.join(ROOT, 'data/seed/products', fs.readdirSync(path.join(ROOT, 'data/seed/products')).find(f => f.endsWith(`-${id}.json`))), 'utf8'));

test('SHA-256 stimmt mit Referenz überein', () => {
  assert.equal(sha256Hex(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.equal(sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(sha256Hex('Schäfer'), sha256Hex('Schäfer'));
});

test('AST31: elektrisches Gestell erzwingt Weißaluminium und entfernt Seitenblenden', () => {
  const def = load('ast31');
  const ev = evaluate(def, { gestell: 'ast31-el', farbe: '7035', seitenblende: 'beide' });
  assert.equal(ev.values.farbe, '9006');
  assert.equal(ev.values.seitenblende, 'ohne');
  assert.ok(ev.adjustments.some(a => a.c === 'farbe'));
  assert.equal(ev.bom.lines[0].sap, '403891');
});

test('AST31: Böden-Regeln wie im offiziellen Konfigurator', () => {
  const def = load('ast31');
  let ev = evaluate(def, { aufbau: '1000', lochwaende: '2', boeden: '2' });
  assert.equal(ev.values.boeden, '0');
  ev = evaluate(def, { aufbau: '1600', lochwaende: '1', boeden: '4' });
  assert.equal(ev.values.boeden, '4');
  ev = evaluate(def, { aufbau: '1600', lochwaende: '3', boeden: '2' });
  assert.equal(ev.values.boeden, '0');
  ev = evaluate(def, { aufbau: 'ohne', lochwaende: '2' });
  assert.equal(ev.state.lochwaende.hidden, true);
  assert.equal(ev.values.lochwaende, '0');
});

test('AST31: Stückliste mit Mengen und Preisen', () => {
  const def = load('ast31');
  const ev = evaluate(def, { breite: '1500', gestell: 'ast31', farbe: '9006', platte: 'mp', seitenblende: 'beide', seitenfarbe: '7016', aufbau: '1600', lochwaende: '1', boeden: '2', laufschienen: '1', container: 'rechts', containerfront: '7016' });
  const sb = ev.bom.lines.find(l => l.pos === 'seitenblende');
  assert.equal(sb.qty, 2);
  assert.equal(ev.bom.lines.find(l => l.pos === 'verstellboden').qty, 2);
  assert.equal(ev.bom.lines.find(l => l.pos === 'container').sap, 'B845220048210');
  assert.equal(ev.bom.lines.find(l => l.pos === 'grundtisch').sap, '403882');
  assert.ok(ev.bom.net > 1000);
  assert.ok(!ev.numbers.isCatalogItem);
  assert.ok(checkEndNumber(ev.numbers.endNumber), ev.numbers.endNumber);
});

test('Endproduktnummer ist eindeutig und stabil', () => {
  const def = load('ast31');
  const a = evaluate(def, { breite: '2000', aufbau: '1000', lochwaende: '1' });
  const b = evaluate(def, { aufbau: '1000', breite: '2000', lochwaende: '1', arbeitshoehe: 1000 });
  assert.equal(a.numbers.endNumber, b.numbers.endNumber, 'Reihenfolge und Arbeitshöhe ändern die Nummer nicht');
  const c = evaluate(def, { breite: '2000', aufbau: '1000', lochwaende: '2' });
  assert.notEqual(a.numbers.endNumber, c.numbers.endNumber);
  assert.equal(checkEndNumber(a.numbers.endNumber.replace(/.$/, ch => ch === 'A' ? 'B' : 'A')), false, 'Tippfehler im Prüfzeichen wird erkannt');
});

test('Prüfzeichen: erkennt jeden einzelnen Tippfehler und jeden Zahlendreher, nur Buchstaben/Ziffern', () => {
  const def = load('ast31');
  const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  let checked = 0;
  for (const lw of ['0', '1', '2', '3']) for (const b of ['1500', '2000']) {
    const num = evaluate(def, { breite: b, aufbau: '1600', lochwaende: lw, boeden: '1' }).numbers.endNumber;
    const [pre, body, chk] = num.split('-');
    assert.match(chk, /^[0-9A-Z]$/, 'Prüfzeichen ohne Sonderzeichen');
    assert.ok(checkEndNumber(num.toLowerCase()), 'Kleinschreibung wird akzeptiert');
    for (let i = 0; i < 8; i++) {
      for (const c of B32) if (c !== body[i]) { assert.equal(checkEndNumber(`${pre}-${body.slice(0, i)}${c}${body.slice(i + 1)}-${chk}`), false); checked++; }
      if (i < 7 && body[i] !== body[i + 1]) assert.equal(checkEndNumber(`${pre}-${body.slice(0, i)}${body[i + 1]}${body[i]}${body.slice(i + 2)}-${chk}`), false, 'Zahlendreher');
    }
  }
  assert.ok(checked > 1500);
});

test('Katalogartikel: ohne Zubehör ist die Endproduktnummer die Artikelnummer', () => {
  const def = load('fs-serie');
  const ev = evaluate(def, { modell: 'werkstatt', tiefe: '420', hoehe: '1950', breite: '545', front: 'vollblech', farbe: '120' });
  assert.equal(ev.numbers.endNumber, '845600720120');
  assert.ok(ev.numbers.isCatalogItem);
  assert.equal(ev.bom.lines[0].shop, '402705');
});

test('FS: Artikeltabelle lässt nur lieferbare Kombinationen zu (Schwerlast nur 1.055 mm)', () => {
  const def = load('fs-serie');
  const ev = evaluate(def, { modell: 'schwerlast', breite: '545', hoehe: '1105' }, { pinned: ['modell'] });
  assert.equal(ev.values.modell, 'schwerlast');
  assert.equal(ev.values.breite, '1055');
  assert.equal(ev.values.hoehe, '1950');
  assert.equal(ev.bom.mainMissing, false);
});

test('Machbarkeit: Wahl eines gesperrten Werts passt andere Merkmale an (Porsche-Prinzip)', () => {
  const def = load('ast31');
  const base = evaluate(def, { gestell: 'ast31-el' }).values;
  const f = feasibility(def, base, 'farbe', '7035');
  assert.equal(f.achieved, true);
  assert.equal(f.after.values.gestell, 'ast31');
  assert.ok(f.changes.some(c => c.c === 'gestell'));
});

test('Alle Seed-Produkte: live-Produkte ohne Fehler, Entwürfe mit erklärten Fehlern', () => {
  for (const f of fs.readdirSync(path.join(ROOT, 'data/seed/products'))) {
    const def = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/seed/products', f), 'utf8'));
    const errs = validateDefinition(def).filter(i => i.level === 'fehler');
    if (def._seedStatus === 'entwurf') assert.ok(errs.length > 0, `${def.id} sollte als Entwurf Fehler melden`);
    else assert.deepEqual(errs, [], `${def.id}: ${errs.map(e => e.message).join('; ')}`);
  }
});

test('Modellparameter: Platzhalter und Rechnung', () => {
  const def = load('fs-serie');
  const ev = evaluate(def, { hoehe: '1950', zusatzboeden: 2, schubladen: 'eco3', schubladenanzahl: 2, tiefe: '520', breite: '1055' });
  const p = resolveModelParams(def, ev.values, renderTemplate);
  assert.equal(p.shelves, 6);
  assert.equal(p.drawers, 6);
  assert.equal(p.width, 1055);
  assert.equal(p.bodyColor, '7035');
});

test('Spind: 4 Abteile nur mit 300 mm', () => {
  const def = load('spind');
  const ev = evaluate(def, { abteile: '4', abteilbreite: '400' });
  assert.equal(ev.values.abteilbreite, '300');
  assert.equal(ev.bom.mainMissing, false);
});
