/* Einbauen im Planer: gesperrt ist genau das, was der 3D-Aufbau eines Schranks auch ablehnt; feste Belegung und Tiefe zählen mit */
import test from 'node:test';
import assert from 'node:assert/strict';
import { modell, planer } from './planer-hilfen.mjs';
const { fertig, produkt } = await import('../planer/kern/produkte.js');
const { schrankDaten } = await import('../planer/kern/bruecke.js');
const { techVon } = await import('../planer/kern/technik.js');
const { PLANBAR } = await import('../werkzeug/bau/planbar.js');
const { schubladeHe } = await import('../werkzeug/bau/belegung.js');

const EINBAUTEN = { xl: { leuchte: 'ja' }, xr: { rangier: 1 }, xb: { buerstenblenden: 1 }, xs: { schublade: '1' }, xa: { auszugboeden: 1 }, xf: { fachboeden: 1 }, xt: { brand: '1' }, xm: { monitoring: 'ja' }, x0: { blenden: 1 } };
const FAELLE = { 'is1-rack': [{}], 'nt-box': [{}, { bauart: 'dreiteilig' }, { tiefe: '500' }, { ebene2: 'ja' }], 'nt-mini-rack': [{}, { ebene2: 'ja' }], 'nt-slimline': [{}], 'px-rack': [{}, { tiefe: '600' }, { tiefe: '800' }, { ebenen: '1' }, { tiefe: '1200' }], filialschrank: [{}], 'micro-dc': [{}], 'mini-dc': [{}] };

for (const [id, faelle] of Object.entries(FAELLE)) test(`${PLANBAR[id].name}: gesperrte Einbauten wie im 3D-Aufbau`, () => {
  for (const wahl of faelle) {
    const v = fertig(id, wahl), ohne = PLANBAR[id].ohne(v);
    for (const [kennung, merkmal] of Object.entries(EINBAUTEN)) {
      const b = PLANBAR[id].bauen({ ...v, ...merkmal, ...(kennung === 'xs' ? { schublade: String(schubladeHe(v)) } : {}), bestueckung: '' }, { grob: true, tueren: 0 });
      const abgelehnt = (b.hinweise || []).length > 0 || (!!b.plan && !b.plan.plaetze.some(q => q.id === kennung));
      assert.equal(Boolean(ohne[kennung]), abgelehnt, `${id} ${JSON.stringify(wahl)} ${kennung}: ${(b.hinweise || []).join(' ')}`);
    }
  }
});

test('Micro DC und Mini DC: so viele Höheneinheiten frei, wie das Produkt nennt; Überwachung und Brandfrüherkennung sind fest', () => {
  for (const id of ['micro-dc', 'mini-dc']) for (const { id: leistung, zusatz } of produkt(id).characteristics.find(c => c.id === 'leistung').values) {
    const [, hoch, niedrig] = zusatz.match(/(\d+) HE frei, bei 2\.000 mm Höhe (\d+)/);
    for (const [hoehe, frei] of [['2200', hoch], ['2000', niedrig]]) {
      const s = planer(), schrank = s.tun('schrank.neu', { produkt: id, werte: { leistung, hoehe } }), t = modell.schrankVon(s.projekt, schrank), d = schrankDaten(s.projekt, t), soll = fertig(id, t.werte);
      assert.equal(d.v.hoehe, hoehe); assert.equal(d.frei, Number(frei), `${id} ${leistung} kW, ${hoehe} mm`);
      assert.equal(d.v.monitoring, soll.monitoring); assert.equal(d.v.brand, soll.brand);
      assert.equal(d.b.plaetze.length, 0, 'keine Geräte doppelt');
    }
  }
});
test('Zu tiefe Geräte lehnt der Planer mit Begründung ab, passende sitzen auf freien Höheneinheiten', () => {
  const s = planer(), box = s.tun('schrank.neu', { produkt: 'nt-box', werte: { tiefe: '600' } });
  assert.throws(() => s.tun('einbau.setzen', { schrank: box, geraet: 'sg' }), /tief|braucht/);
  s.tun('einbau.setzen', { schrank: box, geraet: 'na' });
  const micro = s.tun('schrank.neu', { produkt: 'micro-dc' }), eintrag = PLANBAR['micro-dc'];
  s.tun('einbau.setzen', { schrank: micro, geraet: 'na', anzahl: 3 });
  const d = schrankDaten(s.projekt, modell.schrankVon(s.projekt, micro)), fest = eintrag.vorbelegt(d.v);
  assert.equal(d.b.plaetze.length, 3);
  for (const q of d.b.plaetze) assert.ok(!fest.some(f => q.he < f.he + f.hoehe && f.he < q.he + q.hoehe));
  assert.ok(techVon('na'));
});
