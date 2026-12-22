/* Auswahl und Beispiele: Jedes mitgelieferte Produkt lässt sich ohne Sackgasse bedienen. Inhalt: Pakete in Ordnung · Zufallswege durch die Auswahl · Räume
   Weiteres Paket mitprüfen: PAKET=<ordner> npm test */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { evaluate } from '../gemeinsam/engine.js';
import { widerspruch } from '../gemeinsam/auswahl.js';
import { paketPruefen } from '../gemeinsam/paket.js';
import { ordner, ROOT } from './hilfen.mjs';

const pakete = [...['kl26'].map(p => `produkte/${p}`), ...fs.readdirSync(path.join(ROOT, 'beispiele')).filter(x => !x.startsWith('.')).map(p => `beispiele/${p}`), ...(process.env.PAKET ? [process.env.PAKET] : [])];
// Zufallszahlen mit Startwert s (Mulberry32): gleiche Folge bei jedem Lauf
const wuerfel = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

for (const ort of pakete) test(`${ort}: fehlerfrei, jeder Wert im ersten Schritt bleibt immer wählbar`, () => {
  const { befunde, produkt: d } = paketPruefen(ordner(path.join(ROOT, ort))); assert.deepEqual(befunde.filter(b => b.art === 'fehler'), []);
  const wahl = d.characteristics.filter(c => !c.type || c.type === 'choice'), erste = wahl.filter(c => c.group === d.groups[0].id), r = wuerfel(3); let ev = evaluate(d, d.start || {});
  for (let i = 0; i < 400; i++) {
    const c = wahl[Math.floor(r() * wahl.length)]; if (ev.state[c.id].hidden) continue;
    const v = c.values[Math.floor(r() * c.values.length)].id, vorher = ev.values; if (widerspruch(d, ev, c, v)) continue;
    ev = evaluate(d, { ...ev.values, [c.id]: v }, { pinned: [c.id] }); assert.equal(String(ev.values[c.id]), String(v)); assert.equal(ev.bom.mainMissing, false, JSON.stringify(ev.values));
    if (erste.length === 1) for (const w of erste[0].values) assert.equal(widerspruch(d, ev, erste[0], w.id), null, `${erste[0].id} = ${w.id} gesperrt nach ${JSON.stringify(vorher)}`);
  }
});
test('Räume: eigene brauchen ihr Modell, unbekannte fallen auf', () => {
  const p = ordner(path.join(ROOT, 'beispiele', 'serverschrank')), mit = aendern => { const q = new Map(p), d = JSON.parse(p.get('produkt.json').toString()); aendern(d); q.set('produkt.json', Buffer.from(JSON.stringify(d))); return paketPruefen(q).befunde.filter(b => b.art === 'fehler').map(b => b.text).join(' '); };
  assert.equal(mit(() => {}), ''); assert.match(mit(d => { d.raeume[0].datei = 'modelle/fehlt.glb'; }), /fehlt im Paket/); assert.match(mit(d => { d.umgebung = 'mond'; }), /gibt es nicht/); assert.match(mit(d => { d.raeume[0].id = 'studio'; }), /schon vergeben/);
});
