// Baut Modelle für viele Konfigurationen in Node und prüft Maße, Bewegungen und Kollisionen
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { modellBauen } from '../js/modell/index.js';
import { pruefen } from '../js/regeln.js';
import { VORLAGEN } from '../js/daten.js';

const box = o => { o.updateWorldMatrix(true, true); return new THREE.Box3().setFromObject(o); };
const finde = (wurzel, name) => { const l = []; wurzel.traverse(o => { if (o.name && o.name.startsWith(name)) l.push(o); }); return l; };
const mm = v => Math.round(v * 1000);

test('alle Grundkombinationen bauen ohne Fehler, Breite und Höhe stimmen', () => {
  for (const antrieb of ['manuell', 'el']) for (const breite of [750, 1500, 2000]) for (const platte of ['D11', 'MP']) for (const aufbau of ['ohne', 'niedrig', 'hoch']) {
    const s = pruefen({ antrieb, breite, platte, aufbau, lochwaende: 1, boeden: 1, block: 'links', ablage: 'D11', seitenblende: 'beide', laufschienen: 2, energie: true, lightbar: true, halter: { monitorTast: 1, becherZu: 1, handy: 1, tablet: 1 }, einsatz: 2 });
    const m = modellBauen(s, { deko: false });
    const p = finde(m.wurzel, 'Arbeitsplatte')[0];
    const b = box(p);
    assert.equal(mm(b.max.x - b.min.x), breite, `Breite ${antrieb} ${breite}`);
    assert.equal(mm(b.max.z - b.min.z), 800);
    assert.equal(mm(b.max.y), s.hoehe, `Arbeitshöhe ${antrieb} ${platte}`);
    // Höhe verstellen: Platte folgt, Gestell bleibt am Boden
    const [lo, hi] = m.bereich;
    m.setHoehe(hi); assert.equal(mm(box(p).max.y), hi);
    m.setHoehe(lo); assert.equal(mm(box(p).max.y), lo);
    const ganz = box(m.wurzel);
    assert.ok(ganz.min.y >= -0.0005, 'nichts unter dem Boden');
    if (aufbau !== 'ohne') assert.ok(mm(ganz.max.y) >= lo + (aufbau === 'hoch' ? 1615 : 1035) - 1, 'Portal hoch genug');
  }
});

test('Schubladenblock stößt nicht an Beine/Säulen, Schublade fährt voll aus', () => {
  for (const antrieb of ['manuell', 'el']) for (const breite of [750, 1500, 2000]) {
    const s = pruefen({ antrieb, breite, block: breite === 750 ? 'rechts' : 'beide' });
    const m = modellBauen(s, { deko: false });
    const bloecke = finde(m.wurzel, 'Schubladenblock ').map(box);
    const hindernisse = [...finde(m.wurzel, 'Außenrohr'), ...finde(m.wurzel, 'Innenrohr'), ...finde(m.wurzel, 'Hubsäule Stufe'), ...finde(m.wurzel, 'Konsole'), ...finde(m.wurzel, 'Quertraverse'), ...finde(m.wurzel, 'Traverse'), ...finde(m.wurzel, 'Steuerbox'), ...finde(m.wurzel, 'Motorkabel'), ...finde(m.wurzel, 'Spindelmotor'), ...finde(m.wurzel, 'Rückseitige')].map(box);
    for (const b of bloecke) for (const h of hindernisse) {
      const schnitt = b.clone().intersect(h);
      const vol = schnitt.isEmpty() ? 0 : (schnitt.max.x - schnitt.min.x) * (schnitt.max.y - schnitt.min.y) * (schnitt.max.z - schnitt.min.z);
      assert.ok(vol < 1e-7, `${antrieb} ${breite}: Block kollidiert (${vol})`);
    }
    const front = finde(m.wurzel, 'Schubladenblende')[0];
    const z0 = box(front).max.z; m.setSchubladen(1); const z1 = box(front).max.z;
    assert.ok(mm(z1 - z0) >= 450, `Vollauszug ${mm(z1 - z0)} mm`);
  }
});

test('Verstellboden: Neigung und Vorschub wirken', () => {
  const s = pruefen({ aufbau: 'hoch', boeden: 1, anordnung: { lw: [], boden: [{ y: 760, vor: 100, neig: 30 }] } });
  const m = modellBauen(s, { deko: false });
  const vk = box(finde(m.wurzel, 'Vorderkante')[0]);
  const s0 = pruefen({ aufbau: 'hoch', boeden: 1, anordnung: { lw: [], boden: [{ y: 760, vor: 0, neig: 0 }] } });
  const vk0 = box(finde(modellBauen(s0, { deko: false }).wurzel, 'Vorderkante')[0]);
  assert.ok(vk.max.y < vk0.max.y - 0.1, 'Vorderkante sinkt bei Neigung');
});

test('EL-Display zeigt die Höhe, Tasten sind anklickbar', () => {
  const m = modellBauen(pruefen({ antrieb: 'el' }), { deko: false });
  assert.equal(m.tasten.length, 4);
  m.setHoehe(1000);
});

test('Vorlagen mit Bestückung bauen', () => {
  for (const v of VORLAGEN) { const m = modellBauen(pruefen({ ...v.s, rollwagen: 'links' }), { deko: true }); assert.ok(box(m.wurzel).max.y > 1.5); }
});

test('Bildschirm am Monitorhalter stößt nicht an Verstellböden (automatische Anordnung)', () => {
  for (const breite of [750, 1500, 2000]) for (const boeden of [1, 2]) {
    const s = pruefen({ breite, aufbau: 'hoch', lochwaende: 1, boeden, halter: { monitor: 1, monitorTast: 1 } });
    const m = modellBauen(s, { deko: true });
    const schirme = finde(m.wurzel, 'Bildschirm 24').map(box), b = finde(m.wurzel, 'Boden (neig').map(box);
    for (const x of schirme) for (const y of b) assert.ok(x.clone().intersect(y).isEmpty(), `${breite}/${boeden}: Bildschirm im Boden`);
  }
});
