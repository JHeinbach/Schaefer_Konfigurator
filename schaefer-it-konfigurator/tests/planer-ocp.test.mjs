/* OCP Rack im Planer: 21-Zoll-Geräte einbauen, gemischtes Rack, Summen und Aufbau */
import test from 'node:test';
import assert from 'node:assert/strict';
import { modell, planer } from './planer-hilfen.mjs';
const { schrankDaten } = await import('../planer/kern/bruecke.js'), { PLANBAR } = await import('../werkzeug/bau/planbar.js');

const start = (werte = {}) => { const s = planer(); return { s, id: s.tun('schrank.neu', { produkt: 'ocp-rack', werte }) }; };
const daten = (s, id) => schrankDaten(s.projekt, modell.schrankVon(s.projekt, id));

test('21-Zoll-Geräte passen nur ins OCP Rack und zählen in den Summen', () => {
  const { s, id } = start({ powershelf: 0, kuehlung: 'ohne' });
  const erstes = s.tun('einbau.setzen', { schrank: id, geraet: 'o4', anzahl: 2 });
  s.tun('einbau.setzen', { schrank: id, geraet: 'op', he: 22 });
  const d = daten(s, id);
  assert.equal(d.s.geraete, 3);
  assert.equal(d.b.kein.length, 0);
  assert.ok(d.s.watt > 20400 && d.s.watt < 21500, String(d.s.watt));
  assert.throws(() => s.tun('einbau.setzen', { schrank: id, geraet: 'sa' }), /passt nicht in diesen Schrank/);
  assert.throws(() => s.tun('einbau.vorlage', { schrank: id, vorlage: 'server' }), /19 Zoll/);
  const is1 = s.tun('schrank.neu', { vorlage: 'leer' });
  assert.throws(() => s.tun('einbau.setzen', { schrank: is1, geraet: 'o1' }), /nur im OCP Rack/);
  s.tun('einbau.aendern', { einbau: erstes, watt: 14000 });
  assert.equal(daten(s, id).s.watt, d.s.watt - 10200 + 14000);
});

test('Gemischtes Rack: 19 Zoll unten, 21 Zoll oben, beides im 3D-Modell', () => {
  const { s, id } = start({ art: 'misch', kuehlung: 'ohne', powershelf: 0 });
  s.tun('einbau.setzen', { schrank: id, geraet: 'sa', anzahl: 3 });
  s.tun('einbau.setzen', { schrank: id, geraet: 'o2' });
  const d = daten(s, id), [oben, ...unten] = d.b.plaetze;
  assert.equal(oben.id, 'o2');
  assert.ok(oben.he > 16);
  assert.ok(unten.length === 3 && unten.every(q => q.he <= 16));
  assert.throws(() => s.tun('einbau.setzen', { schrank: id, geraet: 'o1', he: 10 }), /nicht frei/);
  const namen = [], sammeln = g => { namen.push(g.name); g.kinder.forEach(sammeln); };
  sammeln(PLANBAR['ocp-rack'].bauen(d.v, { grob: true, tueren: 0 }).wurzel);
  assert.equal(namen.filter(n => /^Server/.test(n)).length, 4, namen.join(', '));
});

test('Powershelves: Merkmal und Bestückung bleiben gleich', () => {
  const { s, id } = start(), zahl = () => modell.schrankVon(s.projekt, id).bestueckung.filter(e => e.geraet === 'op').length;
  assert.equal(zahl(), daten(s, id).v.powershelf);
  s.tun('schrank.aendern', { schrank: id, werte: { powershelf: 2 } });
  assert.equal(zahl(), 2);
  s.tun('einbau.setzen', { schrank: id, geraet: 'op' });
  assert.equal(daten(s, id).v.powershelf, 3);
  assert.equal(daten(s, id).b.plaetze.filter(q => q.id === 'op').length, 3);
  assert.deepEqual(modell.laden(JSON.stringify(s.projekt)), s.projekt);
});
