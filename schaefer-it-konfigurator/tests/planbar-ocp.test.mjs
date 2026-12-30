/* OCP Rack, InRack DLC, Manifold, ProtectaCool: alle Varianten bauen, Geräte sitzen im OU-Raster, Plan und Bilanz stimmen */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { ROOT } from './hilfen.mjs';
import { ausOrdner } from '../werkzeug/koerper-datei.mjs';
import { evaluate } from '../gemeinsam/engine.js';

const ohneAnzeige = { url: 'data:text/javascript,export const anzeigen=(k,b)=>b;', shortCircuit: true };
registerHooks({ resolve: (s, c, n) => (s === './anzeige.js' ? ohneAnzeige : n(s, c)) });
await (await import('../werkzeug/bau/koerper.js')).koerperLaden(ausOrdner(path.join(ROOT, 'werkzeug', 'bau')));
const { PLANBAR: OCP } = await import('../werkzeug/bau/planbar.js');
const { ocpBauen, ocpMasse, ouY } = await import('../werkzeug/bau/ocp.js');
const { OCP_TECHNIK, OCP_GERAETE, belegungOcp, bilanz, felderOcp, lesenOcp, schreibenOcp, hoehe21, DLC_OU } = await import('../werkzeug/bau/technik-ocp.js');
const { TECHNIK } = await import('../werkzeug/bau/technik.js');
const { mass } = await import('../werkzeug/bau/masse.js');
const { Bau, lochFehler } = await import('../werkzeug/bau/kern.js');

const def = id => JSON.parse(fs.readFileSync(path.join(ROOT, 'produkte', id, 'produkt.json'), 'utf8'));
const werte = (id, wahl = {}) => { const d = def(id); return evaluate(d, { ...d.start, ...wahl }).values; };
const OCP_GRUND = { art: 'rein', farbe: '9005', seiten: 'nein', tuer: 'ohne', schienen: 17, busbar: 'ja', powershelf: 4, bbu: 0, kuehlung: 'dlc', leistung: 'extreme', manifold: 'ja', uqd: '04', beispiel: 'ja', bestueckung: '' };
const sauber = (b, was) => {
  assert.deepEqual(b.hinweise || [], [], `${was}: Hinweise`);
  assert.deepEqual(lochFehler(b), [], `${was}: Löcher am Rand`);
};

/* ---------- OCP Rack ---------- */
const VARIANTEN = {
  'Grundausführung': {},
  'ohne alles': { schienen: 0, busbar: 'nein', powershelf: 0, kuehlung: 'ohne', manifold: 'nein', beispiel: 'nein' },
  'gemischt, Standard, Türen und Wände': { art: 'misch', leistung: 'standard', tuer: 'beide', seiten: 'ja', farbe: '7035', bbu: 2 },
  'BackCooler ohne DLC': { kuehlung: 'back', manifold: 'nein' },
  'DLC und BackCooler, UQD08': { kuehlung: 'beide', uqd: '08' },
  'Manifold ohne DLC, Tür hinten': { kuehlung: 'ohne', tuer: 'hinten', uqd: '02' },
  'voll mit Schienen': { schienen: 44, powershelf: 6, bbu: 6 },
};
for (const [name, wahl] of Object.entries(VARIANTEN)) test(`OCP Rack: ${name}`, () => {
  const w = { ...OCP_GRUND, ...wahl };
  for (const grob of [false, true]) for (const tueren of [0, 1, null]) {
    if (!grob && tueren === 1) continue;
    const b = ocpBauen(w, { grob, tueren });
    sauber(b, `${name}, grob ${grob}, Türen ${tueren}`);
    assert.equal(b.masse.breite, 600);
    assert.equal(b.masse.hoehe, 2286);
    assert.ok(b.masse.tiefe >= 1068 && b.masse.tiefe <= 1250);
    assert.ok(b.plan.plaetze.length >= 0);
  }
  assert.deepEqual(ocpMasse(w), ocpBauen(w).masse);
});

test('OCP Rack: Geräte sitzen im OU-Raster, an der Rastkante und zwischen den Schienen', () => {
  const plan = '7o4.11o8.19o1.24op.25ob.30o3.32o2.44on';
  const b = ocpBauen({ ...OCP_GRUND, powershelf: 0, bestueckung: plan });
  const soll = lesenOcp(plan);
  assert.equal(b.plan.plaetze.length, soll.length);
  assert.deepEqual(b.plan.kein, []);
  const [, , , auf] = mass('ocp', 'auflage');
  const zA = mass('ocp', 'mass')[2] / 2 - mass('ocp', 'datum');
  for (const { he, id } of soll) {
    const a = b.anschluesse.find(x => x.id === id);
    assert.ok(a, id);
    assert.ok(Math.abs(a.x) < 0.01, `${id}: mittig`);
    assert.ok(Math.abs(a.y - (ouY(he) + auf)) < 0.6, `${id}: Höhe ${a.y} statt ${ouY(he) + auf}`);
    assert.ok(Math.abs(a.z - zA) < 1, `${id}: Rastkante ${a.z} statt ${zA}`);
    // Das Gerät bleibt unter der Auflage des nächsten Platzes
    assert.ok(a.y + hoehe21(OCP_TECHNIK[id].he) < ouY(he + OCP_TECHNIK[id].he) + auf, `${id}: passt in ${OCP_TECHNIK[id].he} OU`);
  }
});

test('OCP Rack: Plan hält gesperrte Plätze frei', () => {
  const dlc = belegungOcp({ ...OCP_GRUND, powershelf: 0, beispiel: 'nein', bestueckung: '1o1.6o1.7o1.23o1.44o2' });
  assert.deepEqual(dlc.plaetze.map(p => p.he), [7], 'InRack DLC (1 bis 6), Querstrebe (23) und Oberkante sind gesperrt');
  assert.equal(dlc.kein.length, 4);
  assert.equal(dlc.n, 44);
  assert.equal(dlc.frei, 44 - DLC_OU - 1 - 1);
  const doppelt = belegungOcp({ ...OCP_GRUND, kuehlung: 'ohne', powershelf: 0, beispiel: 'nein', bestueckung: '1o4.4o1.5o1' });
  assert.deepEqual(doppelt.plaetze.map(p => p.he), [5, 1]);
  const misch = { ...OCP_GRUND, art: 'misch', powershelf: 0, beispiel: 'nein' };
  assert.deepEqual(felderOcp(misch).map(f => [f.n, f.weite]), [[16, 19], [29, 21]]);
  const [id19] = Object.entries(TECHNIK).find(([, t]) => t.he === 1);
  const p = belegungOcp({ ...misch, bestueckung: `8${id19}.8o1.17o1.17${id19}` }, TECHNIK).plaetze;
  assert.deepEqual(p.map(x => [x.he, x.id, x.feld]), [[17, 'o1', 1], [8, id19, 0]], '19-Zoll-Technik unten, OpenU oben');
});

test('OCP Rack: Powershelves und Batterien finden Platz, Beispielgeräte nur ohne Plan', () => {
  const w = { ...OCP_GRUND, bbu: 2 };
  const p = belegungOcp(w).plaetze;
  assert.equal(p.filter(x => x.id === 'op').length, 4);
  assert.equal(p.filter(x => x.id === 'ob').length, 2);
  assert.ok(p.some(x => x.beispiel));
  const mit = belegungOcp({ ...w, bestueckung: '7o4' }).plaetze;
  assert.equal(mit.filter(x => x.id === 'o4').length, 1);
  assert.ok(!mit.some(x => x.beispiel));
  assert.equal(schreibenOcp(lesenOcp('44on.7o4')), '7o4.44on');
});

test('OCP Technik: jedes Gerät ist vollständig und bleibt in seinem Platz', () => {
  const breit = mass('ocp', 'geraet').b / 2;
  for (const id of OCP_GERAETE) {
    const t = OCP_TECHNIK[id];
    for (const k of ['name', 'kurz', 'gruppe', 'he', 'tiefe', 'kg', 'watt', 'quelle', 'bauen']) assert.ok(t[k] !== undefined, `${id}.${k}`);
    assert.ok(t.fluessig >= 0 && t.fluessig <= 1 && t.luft.m3h >= 0, id);
    assert.ok(!TECHNIK[id], `${id} ist auch in technik.js vergeben`);
    const b = new Bau(id); t.bauen(b, b.wurzel);
    // Umriss aller Blech- und Kastenteile der Gerätegruppe selbst (Unterbaugruppen haben eine eigene Lage)
    let x = 0, y0 = 1e9, y1 = -1e9, n = 0;
    for (const p of b.wurzel.teile.flatMap(q => q.prismen)) for (const k of p.kontur) {
      const punkt = [0, 1, 2].map(i => p.o[i] + p.u[i] * k.x + p.v[i] * k.y);
      x = Math.max(x, Math.abs(punkt[0])); y0 = Math.min(y0, punkt[1]); y1 = Math.max(y1, punkt[1]); n++;
    }
    assert.ok(n > 0, `${id}: hat Körper`);
    assert.ok(x <= breit + 0.01, `${id}: Breite ${2 * x}`);
    assert.ok(y0 >= -0.01 && y1 < t.he * 48, `${id}: Höhe ${y0} bis ${y1}`);
  }
});

test('OCP Rack im Planer: Bilanz, Kühlung und Strom', () => {
  const e = OCP['ocp-rack'];
  const v = { ...OCP_GRUND, powershelf: 2, bestueckung: '7o4.11o4' };
  const s = e.bilanz(v);
  const { watt, fluessig, kg } = OCP_TECHNIK.o4;
  assert.equal(s.watt, 2 * watt);
  assert.ok(Math.abs(s.wasserKw - 2 * watt * fluessig / 1000) < 0.001);
  assert.equal(s.shelfKw, 30);
  assert.equal(s.kg, 2 * kg + 2 * OCP_TECHNIK.op.kg);
  assert.ok(s.kg + e.leergewicht(v) <= e.traglast(v));
  assert.equal(e.kuehlung(v).kw, 150);
  assert.equal(e.kuehlung({ ...v, leistung: 'standard' }).kw, 50);
  assert.equal(e.kuehlung({ ...v, kuehlung: 'ohne' }), null);
  assert.ok(e.kuehlung({ ...v, kuehlung: 'beide' }).kw > 150);
  const p = e.strom(v);
  assert.deepEqual([p.kw, p.phasen, p.ampere, p.wege], [30, 3, 32, 2]);
  // Je Einschub ein Eingang (Open Rack V3 Power Shelf Rev 1.0.1, 4.1.1): Fällt ein Netz aus, bleibt die Hälfte
  assert.deepEqual([p.einspeisungen, p.kwEinWeg], [2, 15]);
  const eins = e.strom({ ...v, powershelf: 1, bestueckung: '7o4' });
  assert.deepEqual([eins.kw, eins.wege, eins.kwEinWeg], [15, 1, 0]);
  assert.deepEqual(e.felder(v), [44]);
  assert.deepEqual(e.felder({ ...v, art: 'misch' }), [16, 29]);
  assert.equal(bilanz([]).watt, 0);
  // Der Planer zeigt keine Beispielgeräte
  assert.equal(e.belegung({ ...v, powershelf: 0, bestueckung: '' }).plaetze.length, 0);
});

/* ---------- InRack DLC, Manifold, ProtectaCool ---------- */
const alle = (id, felder) => felder.reduce((l, [k, w]) => l.flatMap(x => w.map(a => ({ ...x, [k]: a }))), [{}]).map(w => ({ ...werte(id), ...w }));
for (const [id, felder] of Object.entries({
  'inrack-dlc': [['art', ['standard', 'extreme']], ['ansicht', ['rack', 'einzeln']], ['gehaeuse', ['zu', 'klar']], ['manifold', ['ohne', '1500']], ['uqd', ['02', '08']]],
  manifold: [['laenge', ['1500', '1800']], ['uqd', ['02', '04', '06', '08']], ['anschluss', ['unten', 'oben']], ['anzahl', ['1', '2']]],
  protectacool: [['farbe', ['7035', '9005']], ['schaltung', ['reihe', 'parallel']], ['tueren', ['offen', 'mit']]],
})) test(`${id}: alle Varianten bauen`, () => {
  for (const v of alle(id, felder)) for (const grob of [false, true]) {
    const b = OCP[id].bauen(v, { grob, tueren: 0 }), m = OCP[id].masse(v), was = JSON.stringify(v);
    sauber(b, was);
    for (const k of ['breite', 'hoehe', 'tiefe']) assert.ok(Math.abs(b.masse[k] - m[k]) <= 12, `${was}: ${k} ${m[k]} / ${b.masse[k]}`);
  }
});
