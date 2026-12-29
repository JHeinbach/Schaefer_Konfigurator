/* Grundriss: Befehle, Geometrie, Einrasten, Raumform, DXF-Leser, Vorlage, Planbild */
import test from 'node:test';
import assert from 'node:assert/strict';
import { planer } from './planer-hilfen.mjs';
import { laden } from '../planer/kern/modell.js';
import * as geo from '../planer/seite/plan/geo.js';
import { einrasten, punktEinrasten } from '../planer/seite/plan/einrasten.js';
import { dxfLesen } from '../planer/seite/plan/dxf.js';
import { zeichnung, EBENEN_VORGABE } from '../planer/seite/plan/zeichnung.js';
import { FAERBUNGEN, legende } from '../planer/seite/plan/farben.js';
import { vorlageLaden } from '../planer/kern/moduldaten/plan.js';

/** Raum 10 × 8 m mit zwei Reihen, die sich ansehen (Gang 1.200 mm) */
function raum() {
  const p = planer();
  const id = p.tun('raum.neu', { name: 'Test', breite: 10000, tiefe: 8000 });
  const s = p.tun('schrank.neu', { vorlage: 'server' });
  const a = p.tun('reihe.neu', { raum: id, x: 0, z: -1200, r: 0, plaetze: [s, s, s] });
  const b = p.tun('reihe.neu', { raum: id, x: 0, z: 1200, r: 2, plaetze: [s, s, s] });
  return { p, id, s, a, b, r: () => p.projekt.raeume.find(x => x.id === id) };
}

test('Kaltgang zwischen zwei Reihen wird erkannt', () => {
  const { p, r } = raum();
  const tiefe = Number(r().w.tiefe);
  const g = geo.gaenge(p.projekt, r());
  const kalt = g.find(x => x.art === 'kalt');
  assert.equal(kalt.gang, 2400 - tiefe);
  assert.equal(kalt.passt, geo.GANGBREITEN.includes(2400 - tiefe));
  assert.equal(g.filter(x => x.art === 'warm').length, 2);
});

test('Treffer, Rahmen und Einfügestelle', () => {
  const { p, r, a, b } = raum();
  const q = r().reihen[0];
  const t = geo.treffer(p.projekt, r(), 0, -1200);
  assert.deepEqual([t.art, t.id, t.reihe], ['platz', q.plaetze[1].id, a]);
  assert.equal(geo.treffer(p.projekt, r(), 4500, 3500), null);
  assert.deepEqual(geo.imRechteck(p.projekt, r(), { x0: -5000, x1: 5000, z0: -4000, z1: 4000 }).map(e => e.id).sort(), [a, b].sort());
  assert.equal(geo.einfuegestelle(p.projekt, r(), 5000, 3900), null);
  const { orte } = geo.reihenBild(p.projekt, r(), q);
  assert.equal(geo.einfuegestelle(p.projekt, r(), orte[1] + 10, -1200).stelle, 2);
});

test('Einrasten: Gangbreite vor Flucht, Raster sonst', () => {
  const { p, r, a, b } = raum();
  const k = geo.kastenVon(p.projekt, r(), { art: 'reihe', id: b });
  const andere = geo.hindernisse(p.projekt, r(), new Set([b]));
  const oben = geo.kastenVon(p.projekt, r(), { art: 'reihe', id: a });
  const um = oben.z1 + 1200 - k.z0 + 30;
  const e = einrasten({ kasten: { ...k, x0: k.x0 + 20, x1: k.x1 + 20, z0: k.z0 + um, z1: k.z1 + um }, r: 2, andere, raum: r(), tol: 60 });
  assert.equal(Math.round(k.z0 + um + e.dz - oben.z1), 1200);
  assert.equal(Math.round(e.dx), -20);
  assert.ok(e.linien.length);
  const frei = punktEinrasten({ x: 1234, z: 777, raum: r(), raster: 100, tol: 30 });
  assert.deepEqual(frei, { x: 1200, z: 800 });
});

test('Bewegen, drehen, verdoppeln, umstellen, löschen als je ein Schritt', () => {
  const { p, r, a, b, s } = raum();
  p.tun('plan.bewegen', { teile: [a, b], dx: 600, dz: 0 });
  assert.deepEqual(r().reihen.map(q => q.x), [600, 600]);
  p.tun('plan.drehen', { teile: [a, b], viertel: 1 });
  assert.deepEqual(r().reihen.map(q => q.r), [1, 3]);
  p.tun('plan.drehen', { teile: [a, b], viertel: 3 });
  assert.deepEqual(r().reihen.map(q => [q.x, q.z, q.r]), [[600, -1200, 0], [600, 1200, 2]]);
  const [neu] = p.tun('plan.verdoppeln', { teile: [r().reihen[0].plaetze[0].id] });
  assert.equal(r().reihen[0].plaetze[1].id, neu);
  p.tun('plan.umstellen', { plaetze: [neu], reihe: b, stelle: 0 });
  assert.equal(r().reihen[1].plaetze[0].id, neu);
  assert.equal(r().reihen[0].plaetze.length, 3);
  const q = p.tun('plan.umstellen', { plaetze: [neu], x: 3000, z: 3000, r: 1 });
  assert.equal(r().reihen.find(x => x.id === q).plaetze[0].typ, s);
  p.tun('plan.loeschen', { teile: [q, a] });
  assert.deepEqual(r().reihen.map(x => x.id), [b]);
});

test('Wand ziehen lässt den Inhalt stehen, Abstand setzen rückt mit', () => {
  const { p, r, id, a, b } = raum();
  const vorher = geo.kastenVon(p.projekt, r(), { art: 'reihe', id: a });
  const links = vorher.x0 - geo.raumKasten(r()).x0;
  p.tun('plan.wand', { raum: id, wand: 1, um: 1000 });
  assert.equal(r().breite, 11000);
  assert.equal(geo.kastenVon(p.projekt, r(), { art: 'reihe', id: a }).x0 - geo.raumKasten(r()).x0, links);
  p.tun('plan.abstand', { raum: id, von: a, nach: b, mm: 1800, mit: true });
  assert.equal(geo.kastenVon(p.projekt, r(), { art: 'reihe', id: b }).z0 - geo.kastenVon(p.projekt, r(), { art: 'reihe', id: a }).z1, 1800);
  p.tun('plan.abstand', { raum: id, von: 'wand3', nach: a, mm: 900 });
  assert.equal(geo.kastenVon(p.projekt, r(), { art: 'reihe', id: a }).x0 + r().breite / 2, 900);
});

test('Ecke abziehen ergibt einen L-förmigen Raum, der mit der Wand mitwächst', () => {
  const { p, r, id } = raum();
  p.tun('plan.ecke', { raum: id, ecke: 1, breite: 3000, tiefe: 2000 });
  const f = geo.formVon(r());
  assert.equal(f.schleifen.length, 1);
  assert.equal(f.schleifen[0].length, 6);
  assert.equal(f.flaeche, 80 - 6);
  p.tun('plan.wand', { raum: id, wand: 1, um: 1000 });
  const g = geo.formVon(r());
  assert.equal(g.schleifen[0].length, 6);
  assert.equal(g.flaeche, 88 - 8);
});

test('Freier Platz überschneidet nichts, Kollisionen werden gemeldet', () => {
  const { p, r, id, a } = raum();
  const platz = geo.freierPlatz(p.projekt, r(), { breite: 800, tiefe: 1200 }, { x: 0, z: -1200 });
  assert.equal(platz.frei, true);
  assert.equal(geo.kollisionenVon(p.projekt, r()).size, 0);
  const o = p.tun('objekt.neu', { raum: id, art: 'saeule', x: 0, z: -1200, breite: 400, tiefe: 400 });
  assert.deepEqual([...geo.kollisionenVon(p.projekt, r())].sort(), [a, o].sort());
});

const paar = (...l) => l.map(([c, w]) => `${c}\r\n${w}`).join('\r\n');
test('DXF: Linien, Polylinien mit Wölbung, Kreise, Blöcke, Ebenen und Einheiten', () => {
  const text = paar([0, 'SECTION'], [2, 'HEADER'], [9, '$INSUNITS'], [70, 6], [0, 'ENDSEC'],
    [0, 'SECTION'], [2, 'TABLES'], [0, 'LAYER'], [2, 'Bemassung'], [62, -3], [0, 'ENDSEC'],
    [0, 'SECTION'], [2, 'BLOCKS'], [0, 'BLOCK'], [2, 'TUER'], [10, 0], [20, 0], [0, 'LINE'], [8, '0'], [10, 0], [20, 0], [11, 1], [21, 0], [0, 'ENDBLK'], [0, 'ENDSEC'],
    [0, 'SECTION'], [2, 'ENTITIES'],
    [0, 'LWPOLYLINE'], [8, 'Wand'], [90, 4], [70, 1], [10, 0], [20, 0], [10, 10], [20, 0], [10, 10], [20, 5], [10, 0], [20, 5],
    [0, 'POLYLINE'], [8, 'Wand'], [66, 1], [70, 0], [0, 'VERTEX'], [8, 'Wand'], [10, 1], [20, 1], [42, 1], [0, 'VERTEX'], [8, 'Wand'], [10, 3], [20, 1], [0, 'SEQEND'],
    [0, 'CIRCLE'], [8, 'Saeulen'], [10, 5], [20, 2.5], [40, 0.2],
    [0, 'LINE'], [8, 'Bemassung'], [10, 0], [20, 0], [11, 10], [21, 0],
    [0, 'INSERT'], [8, 'Tueren'], [2, 'TUER'], [10, 4], [20, 0], [50, 90], [0, 'ENDSEC'], [0, 'EOF']);
  const d = dxfLesen(text);
  assert.deepEqual([d.breite, d.hoehe, d.mm, d.einheit, d.sicher], [10000, 5000, 1, 'm', true]);
  const e = Object.fromEntries(d.ebenen.map(x => [x.name, x]));
  assert.ok(e.Wand.d.startsWith('M0 5000L10000 5000L10000 0L0 0L0 5000'));
  assert.equal(e.Tueren.d, 'M4000 5000L4000 4000');
  assert.equal(e.Bemassung.an, false);
  assert.ok(e.Saeulen.d.split('L').length > 30);
  assert.ok(vorlageLaden({ art: 'dxf', name: 'Plan', ...d }));
  assert.throws(() => dxfLesen('AutoCAD Binary DXF'), /binär/);
  assert.throws(() => dxfLesen('Hallo\nWelt'), /nicht lesen/);
});

test('Vorlage übersteht Speichern und Laden, fremde Inhalte nicht', () => {
  const { p, r, id } = raum();
  p.tun('plan.vorlage', { raum: id, neu: { art: 'dxf', name: 'Plan', breite: 100, hoehe: 100, mm: 10, ebenen: [{ name: 'Wand', d: 'M0 0L100 0' }] } });
  p.tun('plan.vorlage', { raum: id, werte: { deckkraft: 0.3 }, ebene: 'Wand', an: false });
  const neu = laden(JSON.parse(JSON.stringify(p.projekt))).raeume.find(x => x.id === id).planvorlage;
  assert.deepEqual(neu, r().planvorlage);
  assert.equal(neu.deckkraft, 0.3);
  assert.equal(vorlageLaden({ art: 'bild', bild: 'https://beispiel.invalid/x.png' }), null);
  assert.equal(vorlageLaden({ art: 'dxf', ebenen: [{ name: 'x', d: 'M0 0"/><script>' }] }), null);
});

test('Zeichnung und Legende für alle Einfärbungen und Ebenen', () => {
  const { p, r, id, s } = raum();
  for (const [art, o] of [['saeule', {}], ['block', { x: 3000 }], ['tuer', { wand: 2 }], ['schrank', { schrank: s, x: -3000 }], ['produkt', { produkt: 'mini-dc', x: 3000, z: 3000 }], ['text', { text: 'Hallo' }]]) p.tun('objekt.neu', { raum: id, art, ...o });
  const alles = Object.fromEntries(Object.keys(EBENEN_VORGABE).map(k => [k, true]));
  for (const faerben of Object.keys(FAERBUNGEN)) {
    const l = zeichnung(p.projekt, r(), { ebenen: alles, faerben });
    assert.ok(l.length > 8);
    for (const g of l) for (const f of g.l) assert.ok((f.p || [f.x, f.z]).flat().every(Number.isFinite), `${g.ebene} ${f.t}`);
    assert.ok(legende(p.projekt, r(), faerben).length);
  }
  assert.equal(zeichnung(p.projekt, r(), { versteckt: new Set(r().reihen.map(q => q.id)) }).filter(g => g.ebene === 'reihen').length, 0);
});

test('Planbild: gültiges SVG im Normmaßstab, für jede Größe', async () => {
  const { planSvg, massstabFuer } = await import('../planer/seite/plan/planbild.js');
  const { p, r, id } = raum();
  p.tun('objekt.neu', { raum: id, art: 'text', x: 3000, z: 3000, text: '<b>&"' });
  const svg = planSvg(p.projekt, r(), { breite: 420, hoehe: 297 });
  assert.match(svg, /^<svg [^>]*viewBox="0 0 420 297"/);
  assert.ok(svg.includes(`1:${massstabFuer(r(), 420, 297)}`));
  assert.ok(!svg.includes('<b>') && !/NaN|undefined|Infinity/.test(svg));
  assert.equal((svg.match(/<g[ >]/g) || []).length, (svg.match(/<\/g>/g) || []).length);
  assert.ok(massstabFuer(r(), 420, 297) < massstabFuer(r(), 210, 148));
  assert.ok(planSvg(p.projekt, r(), { breite: 180, hoehe: 120, massstab: 100, schriftfeld: false, legende: false, faerben: 'leistung' }).length > 1000);
});
