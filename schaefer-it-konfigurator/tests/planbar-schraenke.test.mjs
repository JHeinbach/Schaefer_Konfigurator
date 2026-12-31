/* PX Rack, NT Box, NT Mini Rack und NT Slimline: alle Ausführungen bauen, die Bestückung sitzt im Schrank, zu tiefe Geräte bleiben draußen */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { ROOT } from './hilfen.mjs';
import { ausOrdner } from '../werkzeug/koerper-datei.mjs';
import { evaluate } from '../gemeinsam/engine.js';

registerHooks({ resolve: (s, c, n) => (s === './anzeige.js' ? { url: 'data:text/javascript,export const anzeigen=(k,b)=>b;', shortCircuit: true } : n(s, c)) });
await (await import('../werkzeug/bau/koerper.js')).koerperLaden(ausOrdner(path.join(ROOT, 'werkzeug', 'bau')));
const { planbar } = await import('../werkzeug/bau/planbar.js');
const { TECHNIK } = await import('../werkzeug/bau/technik.js');
const { umfang, jedesTeil, lochFehler } = await import('../werkzeug/bau/kern.js');
const { sammeln, pruefen } = await import('../werkzeug/durchdringung.mjs');

const IDS = ['px-rack', 'nt-box', 'nt-mini-rack', 'nt-slimline'];
const definition = id => JSON.parse(fs.readFileSync(path.join(ROOT, 'produkte', id, 'produkt.json'), 'utf8'));
const werte = (id, mehr = {}) => {
  const d = definition(id);
  return evaluate(d, { ...d.start, ...mehr }).values;
};
/** Alle Grundartikel eines Produkts als Merkmale */
const ausfuehrungen = id => definition(id).positions.find(p => p.role === 'main').rows.map(r => werte(id, r.v));

/** Umrechteck eines Teils in Raumlage: { lo, hi } */
function kasten(t) {
  let punkte = t.netz ? t.netz.P : t.rohr;
  if (t.prisma) {
    const u = umfang(t.prisma.kontur);
    punkte = [u.x0, u.x1].flatMap(a => [u.y0, u.y1].flatMap(b => [0, t.t].map(c => [0, 1, 2].map(i => t.o[i] + t.u[i] * a + t.v[i] * b + t.n[i] * c))));
  }
  return { lo: [0, 1, 2].map(i => Math.min(...punkte.map(p => p[i]))), hi: [0, 1, 2].map(i => Math.max(...punkte.map(p => p[i]))) };
}
const namen = new Set(Object.values(TECHNIK).map(t => t.name));
/** Teile der Einbauten: IT-Technik und die Gruppen „Einbau“ */
const einbauten = bau => sammeln(bau, { alle: true }).teile.filter(t => t.weg.split(' › ').some(n => n === 'Einbau' || namen.has(n)));
const zaehlen = bau => { let teile = 0, loecher = 0; jedesTeil(bau, t => { teile++; for (const p of t.prismen || []) loecher += p.loecher?.length || 0; }); return teile + loecher; };

/** Geräte, die in jeder Höhe passen sollen: von unten gestapelt, solange Platz ist */
function plan(id, v) {
  const e = planbar(id), n = e.felder(v)[0], tief = e.platzTiefe(v), liste = [];
  let he = 1;
  for (const [kennung, t] of Object.entries(TECHNIK)) {
    if (t.tiefe > tief || he + t.he - 1 > n) continue;
    liste.push(`${he}${kennung}`);
    he += t.he;
  }
  return liste.join('.');
}

for (const id of IDS) {
  const e = planbar(id);
  test(`${id}: alle Ausführungen aus dem Katalog bauen ohne Hinweis und bleiben im Umriss`, () => {
    for (const v of ausfuehrungen(id)) {
      const b = e.bauen(v), m = e.masse(v), text = JSON.stringify(v);
      assert.deepEqual(b.hinweise, [], text);
      assert.deepEqual(lochFehler(b), [], text);
      for (const k of ['breite', 'hoehe', 'tiefe']) assert.ok(Math.abs(b.masse[k] - m[k]) <= 1, `${k}: Eintrag ${m[k]}, Modell ${b.masse[k]}, ${text}`);
      // Griff, Verschluss, Scharniere und Schraubenköpfe stehen vor
      for (const t of sammeln(b, { alle: true }).teile) {
        const { lo, hi } = kasten(t);
        assert.ok(lo[0] >= -m.breite / 2 - 15 && hi[0] <= m.breite / 2 + 15, `${t.name} seitlich: ${lo[0]} bis ${hi[0]}, ${text}`);
        assert.ok(lo[1] >= -1 && hi[1] <= m.hoehe + 6, `${t.name} in der Höhe: ${lo[1]} bis ${hi[1]}, ${text}`);
        assert.ok(lo[2] >= -m.tiefe / 2 - 45 && hi[2] <= m.tiefe / 2 + 45, `${t.name} in der Tiefe: ${lo[2]} bis ${hi[2]}, ${text}`);
      }
    }
  });
  test(`${id}: die Bestückung sitzt im Schrank`, () => {
    for (const v of ausfuehrungen(id)) {
      const bestueckung = plan(id, v), b = e.bauen({ ...v, bestueckung }), m = e.masse(v), geraete = einbauten(b);
      assert.ok(bestueckung && geraete.length > 5, `nichts eingebaut: ${JSON.stringify(v)}`);
      assert.equal(b.plan.plaetze.filter(p => TECHNIK[p.id]).length, bestueckung.split('.').length);
      for (const t of geraete) {
        const { lo, hi } = kasten(t);
        assert.ok(lo[0] >= -m.breite / 2 && hi[0] <= m.breite / 2, `${t.weg} seitlich`);
        assert.ok(lo[1] >= 0 && hi[1] <= m.hoehe, `${t.weg} in der Höhe`);
        assert.ok(lo[2] >= -m.tiefe / 2 && hi[2] <= m.tiefe / 2, `${t.weg} in der Tiefe`);
      }
    }
  });
  test(`${id}: zu tiefe Geräte bleiben draußen und werden genannt`, () => {
    const v = werte(id), [kennung, t] = Object.entries(TECHNIK).filter(([, q]) => q.he <= 2).sort((a, c) => c[1].tiefe - a[1].tiefe)[0];
    const eng = id === 'px-rack' ? { ...v, tiefe: '600' } : v;
    assert.ok(t.tiefe > e.platzTiefe(eng));
    const b = e.bauen({ ...eng, bestueckung: `1${kennung}` });
    assert.equal(b.plan.plaetze.length, 0);
    assert.ok(b.hinweise.some(h => h.startsWith(t.name)), b.hinweise.join());
  });
  test(`${id}: Türen auf, ohne Türen und Fernansicht`, () => {
    const v = werte(id), nah = e.bauen(v), fern = e.bauen(v, { grob: true }), offen = e.bauen(v, { tueren: 1 }), ohne = e.bauen(v, { tueren: null });
    const tueren = b => { let n = 0; const g = x => { if (x.bewegung?.art === 'tuer') n++; x.kinder.forEach(g); }; g(b.wurzel); return n; };
    assert.equal(offen.tuerStand, 1);
    assert.ok(tueren(nah) > tueren(ohne));
    assert.ok(zaehlen(fern) < zaehlen(nah) / 2, `Fernansicht ${zaehlen(fern)}, Nahansicht ${zaehlen(nah)}`);
  });
}

test('Einbauten, die nicht gehen, bleiben draußen: Rangierpanel hinter der Glastür, Schublade 1 HE ohne zweite Ebene', () => {
  const b = planbar('nt-box').bauen({ ...werte('nt-box'), rangier: 1, schublade: '1' });
  assert.equal(b.plan.plaetze.length, 0);
  assert.equal(b.hinweise.length, 2);
  // der mit 2 HE reicht eine Ebene (Rack-Katalog S. 85)
  assert.equal(planbar('nt-box').bauen({ ...werte('nt-box'), schublade: '2' }).plan.plaetze.length, 1);
});
test('PX Rack: Beispielkabel gehen durch kein Bauteil', () => {
  for (const [breite, tiefe] of [['600', '800'], ['800', '1000']]) {
    const v = werte('px-rack', { breite, tiefe, rangier: 3 });
    const a = pruefen(planbar('px-rack').bauen({ ...v, verkabelung: 'ja', bestueckung: '43pb.41na.39pb.37na.20uk' }));
    assert.ok(a.zahl > 0);
    assert.deepEqual([a.teile.length, a.kabel.length, a.lose.length], [0, 0, 0]);
  }
});
test('Luft: Lochtüren sind offen, Glastüren zu, Werte bleiben unter 1', () => {
  const l = (id, mehr) => planbar(id).luft(werte(id, mehr));
  assert.equal(l('px-rack').vorn, 0);
  const server = l('px-rack', { art: 'server' });
  assert.ok(server.vorn > 0.2 && server.vorn < 0.647, `vorn ${server.vorn}`);
  assert.ok(l('nt-mini-rack', { tuer: 'loch' }).vorn > 0.3);
  assert.equal(l('nt-box', { luft: 'zu' }).oben, 0);
});
