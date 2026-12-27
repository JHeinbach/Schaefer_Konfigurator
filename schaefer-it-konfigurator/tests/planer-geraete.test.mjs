/* =====================================================================
   Gerätebibliothek des IT-Planers: Daten, 3D-Modell, 2D-Fronten, eigene Geräte und ihre Kabel im Rack
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { ROOT } from './hilfen.mjs';
import { ausOrdner } from '../werkzeug/koerper-datei.mjs';
import { evaluate } from '../gemeinsam/engine.js';

registerHooks({ resolve: (s, c, n) => (s === './anzeige.js' ? { url: 'data:text/javascript,export const anzeigen=(k,b)=>b;', shortCircuit: true } : n(s, c)) });
await (await import('../werkzeug/bau/koerper.js')).koerperLaden(ausOrdner(path.join(ROOT, 'werkzeug', 'bau')));
const { Bau, jedesTeil, umfang } = await import('../werkzeug/bau/kern.js');
const { TECHNIK, GRUPPEN, frontSvg, geraet, geraeteSetzen, geraeteStand, luftmenge, waermeInLuft } = await import('../werkzeug/bau/technik.js');
const { EINBAU, belegung, heVon, platzTiefe } = await import('../werkzeug/bau/belegung.js');
const { rackBauen } = await import('../werkzeug/bau/rack.js');
const { pruefen } = await import('../werkzeug/durchdringung.mjs');
const def = (await import('../werkzeug/pakete/is1-rack/def.mjs')).default;
const werte = w => evaluate(def, { ...def.start, ...w }).values;

const HE = 44.45;
const BIBLIOTHEK = Object.keys(TECHNIK);
const FRONTEN = ['server', 'speicher', 'switch', 'patch', 'usv', 'blende', 'leer'];

/** Umhüllende eines Geräts und Zahl der Teile */
function bauen(id, fern = false) {
  const b = new Bau('Probe');
  b.fern = fern;
  const g = geraet(b, b.wurzel, id, [0, 0, 0]), h = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  let schilder = 0, felder = 0, prismen = 0;
  jedesTeil(b, (t, m) => {
    const dazu = p => [0, 1, 2].forEach(j => {
      const v = m.o[j] + m.x[j] * p[0] + m.y[j] * p[1] + m.z[j] * p[2];
      assert.ok(Number.isFinite(v), `${id}: ${t.name}`);
      h[j] = Math.min(h[j], v);
      h[j + 3] = Math.max(h[j + 3], v);
    });
    for (const p of t.prismen) {
      prismen++;
      if (p.feld) felder++;
      const u = umfang(p.kontur), n = [p.u[1] * p.v[2] - p.u[2] * p.v[1], p.u[2] * p.v[0] - p.u[0] * p.v[2], p.u[0] * p.v[1] - p.u[1] * p.v[0]];
      assert.ok(p.t > 0 && u.x1 > u.x0 && u.y1 > u.y0, `${id}: ${t.name} ohne Ausdehnung`);
      for (const x of [u.x0, u.x1]) for (const y of [u.y0, u.y1]) for (const z of [0, p.t]) dazu([0, 1, 2].map(j => p.o[j] + p.u[j] * x + p.v[j] * y + n[j] * z));
    }
    if (t.rohr) for (const p of t.rohr.punkte) dazu(p);
    if (t.schild) {
      schilder++;
      const s = t.schild;
      for (const x of [0, s.b]) for (const y of [0, s.h]) dazu([0, 1, 2].map(j => s.o[j] + s.u[j] * x + s.v[j] * y));
    }
  });
  return { g, h, schilder, felder, prismen };
}

test('Bibliothek: rund 60 Geräte, Angaben vollständig und stimmig', () => {
  assert.ok(BIBLIOTHEK.length >= 60, `${BIBLIOTHEK.length} Geräte`);
  assert.deepEqual([...new Set(BIBLIOTHEK.map(id => TECHNIK[id].gruppe))].sort(), Object.keys(GRUPPEN).sort());
  for (const id of BIBLIOTHEK) {
    const t = TECHNIK[id];
    assert.match(id, /^[a-w][a-z0-9]$/, `${id}: x und z sind reserviert`);
    assert.ok(t.name && t.kurz && t.kurz.length <= 20, `${id}: Name`);
    assert.ok(Number.isInteger(t.he) && t.he >= 1 && t.he <= 13 && t.tiefe >= 50 && t.tiefe <= platzTiefe(werte({ tiefe: '1200' })), `${id}: ${t.he} HE, ${t.tiefe} mm`);
    assert.ok(t.kg > 0 && t.watt >= 0 && t.wattMax >= t.watt, `${id}: Gewicht und Leistung`);
    assert.ok(['vh', 'hv', 'seite', 'ohne'].includes(t.luft.richtung) && (t.luft.richtung === 'ohne') === (t.luft.m3h === 0), `${id}: Luft`);
    assert.ok(!t.netzteile || ['c14', 'c20'].includes(t.stecker), `${id}: Stecker`);
    // Bleibt ein Netzteil übrig, darf die Dose nicht überlastet sein: C13 10 A, C19 16 A bei 230 V, cos φ 0,95
    if (t.netzteile) assert.ok(t.watt / Math.max(1, Math.floor(t.netzteile / 2)) <= (t.stecker === 'c20' ? 16 : 10) * 230 * 0.95, `${id}: Last je Netzteil`);
    assert.ok(Array.isArray(t.suchworte) && t.suchworte.length, `${id}: Suchworte`);
  }
});
test('Luftmenge: P / (ρ · cp · ΔT), ohne den Anteil im Wasserkreis', () => {
  assert.equal(luftmenge(1000, 10), 300);
  assert.equal(TECHNIK.sa.luft.m3h, luftmenge(350, 12));
  assert.equal(TECHNIK.k4.luft.m3h, luftmenge(6800 * 0.15, 15));
  assert.equal(waermeInLuft(TECHNIK.n4), 115);
});
test('Jedes Gerät baut, bleibt in seinen Höheneinheiten und seiner Tiefe', () => {
  for (const id of BIBLIOTHEK) for (const fern of [false, true]) {
    const t = TECHNIK[id], { g, h, schilder, felder, prismen } = bauen(id, fern), name = `${id}${fern ? ' fern' : ''}`;
    const hinten = g.ein.length ? 66 : g.bat.length ? 17 : 21;
    assert.ok(h[0] >= -241.4 && h[3] <= 241.4, `${name}: Breite ${h[0]} bis ${h[3]}`);
    assert.ok(h[1] >= 0 && h[4] <= t.he * HE, `${name}: Höhe ${h[1]} bis ${h[4]}`);
    assert.ok(h[2] >= -t.tiefe - hinten && h[5] <= 50, `${name}: Tiefe ${h[2]} bis ${h[5]}`);
    assert.equal(g.strom.length, t.netzteile, `${name}: Gerätestecker`);
    assert.ok(g.vorn.length + g.uplink.length <= t.ports, `${name}: ${g.vorn.length + g.uplink.length} Buchsen, Angabe ${t.ports}`);
    for (const p of [...g.vorn, ...g.uplink]) assert.ok(p[2] > 0 && p[2] < 10 && Math.abs(p[0]) < 215 && p[1] > 0 && p[1] < t.he * HE, `${name}: Buchse ${p}`);
    if (fern) assert.ok(!schilder && !felder && prismen < 100, `${name}: ${schilder} Bilder, ${felder} Lochfelder, ${prismen} Teile`);
    else assert.ok(schilder + felder <= 45, `${name}: ${schilder + felder} Bilder und Lochfelder`);
  }
});
test('Anschlüsse sind nah und fern gleich', () => {
  for (const id of BIBLIOTHEK) assert.deepEqual(bauen(id, true).g, bauen(id, false).g, id);
});

/** Einfache Prüfung einer Zeichnung: Aufbau, Größe, nichts Fremdes */
function svgPruefen(svg, he, name, kb = 34) {
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 482\.6 [\d.]+"/, name);
  assert.equal(Number(/viewBox="0 0 482\.6 ([\d.]+)"/.exec(svg)[1]), Math.round(he * HE * 100) / 100, name);
  assert.ok(svg.endsWith('</svg>') && !/NaN|undefined|Infinity/.test(svg), `${name}: ungültige Zahlen`);
  assert.ok(!/href|url\(|<image|<script|<style|\sid=|on\w+=/i.test(svg), `${name}: Verweise oder Skripte`);
  assert.equal((svg.match(/<text|<svg/g) || []).length, (svg.match(/<\/text>|<\/svg>/g) || []).length, `${name}: offene Elemente`);
  assert.ok(svg.length > 200 && svg.length < kb * 1024, `${name}: ${(svg.length / 1024).toFixed(1)} KB`);
}
test('frontSvg: gültige, schlanke Zeichnung für jedes Gerät und jeden Einbau, vorn und hinten', () => {
  for (const seite of ['vorn', 'hinten']) {
    for (const id of BIBLIOTHEK) svgPruefen(frontSvg(id, { breite: 300, seite }), TECHNIK[id].he, `${id} ${seite}`);
    for (const id of Object.keys(EINBAU)) for (const w of [{}, { rangierart: 'stahl2', schublade: '2', brand: '2', farbe: '9005' }, { rangierart: 'chrom75' }]) svgPruefen(frontSvg(id, { seite, werte: w }), heVon(id, w), `${id} ${seite}`);
  }
  assert.match(frontSvg('sa', { breite: 300 }), / width="300" /);
  assert.equal(frontSvg('gibtsnicht'), '');
});

const eigen = (id, rest = {}) => ({ id, name: 'Eigenes Gerät', he: 2, tiefe: 500, kg: 12, watt: 300, wattMax: 600, netzteile: 2, stecker: 'c14', gruppe: 'Eigene Geräte', luft: 'vh', farbe: '#24272B', front: 'server', ...rest });
test('Eigene Geräte: anmelden, ändern, entfernen', () => {
  try {
    geraeteSetzen([eigen('z0'), eigen('z1', { he: 3, netzteile: 1 }), eigen('sa', { name: 'fremd' }), eigen('zzz'), null]);
    assert.ok(TECHNIK.z0 && TECHNIK.z1 && !TECHNIK.zzz && TECHNIK.sa.name === 'Server 1 HE');
    assert.deepEqual([TECHNIK.z0.luft.richtung, TECHNIK.z0.luft.m3h, TECHNIK.z0.wattMax], ['vh', luftmenge(300, 12), 600]);
    assert.deepEqual(belegung(werte({ bestueckung: '1z0.3z1' })).plaetze.map(p => `${p.he}${p.id}${p.hoehe}`), ['3z13', '1z02']);
    // Gleiche Kennung, neuer Inhalt: neu gebaut, neu gezeichnet, neuer Stand
    const stand = geraeteStand(['z0']), bild = frontSvg('z0'), b = new Bau('Probe');
    geraet(b, b.wurzel, 'z0', [0, 0, 0]);
    geraeteSetzen([eigen('z0', { he: 4, front: 'speicher' })]);
    const q = geraet(b, b.wurzel, 'z0', [0, 500, 0]);
    let hoch = 0;
    jedesTeil(b, (t, m) => { for (const p of t.prismen) hoch = Math.max(hoch, m.o[1] + p.o[1] + umfang(p.kontur).y1 * (p.v[1] || 0)); });
    assert.ok(hoch > 500 + 3 * HE, `Höhe nach der Änderung ${hoch}`);
    assert.equal(q.he, 4);
    assert.notEqual(geraeteStand(['z0']), stand);
    assert.notEqual(frontSvg('z0'), bild);
    assert.ok(!TECHNIK.z1, 'nicht mehr genanntes Gerät ist weg');
  } finally { geraeteSetzen([]); }
  assert.deepEqual(Object.keys(TECHNIK), BIBLIOTHEK);
  assert.equal(geraeteStand(), '');
  assert.equal(frontSvg('z0'), '');
});
test('Eigene Geräte: jede Front in jeder Höhe von 1 bis 20 HE', () => {
  try {
    for (let he = 1; he <= 20; he++) {
      geraeteSetzen(FRONTEN.map((front, i) => eigen(`z${i}`, { front, he, netzteile: (he + i) % 9, stecker: he % 2 ? 'c14' : 'c20', farbe: i % 2 ? '#D9DCDE' : '#1F4E79', name: 'Name <mit> "Zeichen" & | mehr' })));
      FRONTEN.forEach((front, i) => {
        const id = `z${i}`, name = `${front} ${he} HE`;
        for (const fern of [false, true]) {
          const { g, h } = bauen(id, fern);
          assert.ok(h[0] >= -241.4 && h[3] <= 241.4 && h[1] >= 0 && h[4] <= he * HE, `${name}: ${h.map(Math.round)}`);
          assert.ok(h[2] >= -500 - 21 && h[5] <= 50, `${name}: Tiefe ${h[2]} bis ${h[5]}`);
          if (!['patch'].includes(front)) assert.equal(g.strom.length, (he + i) % 9, `${name}: Gerätestecker`);
        }
        for (const seite of ['vorn', 'hinten']) svgPruefen(frontSvg(id, { seite }), he, `${name} ${seite}`, 90);
      });
    }
  } finally { geraeteSetzen([]); }
});
test('Kabel: jedes Gerät lässt sich im Rack verkabeln, nichts steckt ineinander', () => {
  const gruppen = [['s4', 's2', 's1', 'sk', 'sl', 'st'], ['k2', 'd1', 'd3', 'd6', 'dn', 'dl'], ['d9', 'k4', 'dt'], ['ot', 'or', 'oi', 'oa', 'of', 'om'], ['nr', 'ng', 'nl', 'nw', 'nk', 'ok', 'ut', 'ur'], ['ub', 'ua', 'ul', 'us', 'u1', 'u2'], ['sn', 'n8', 'n6', 'n5'], ['so', 'k6']];
  const kopf = '43pl.42nb.41nb.40xr.39pb.38na.37na', plan = l => l.reduce(([t, he], id) => [`${t}.${he}${id}`, he + TECHNIK[id].he + 1], [kopf, 1])[0];
  // Geräte über 890 mm Tiefe oder mit sechs Netzteilen brauchen 800 mm Schrankbreite: bei 600 mm liegen PDU und Zuleitung hinter dem Gerät.
  // Kupferfelder stehen im Kopf des Racks bei den Switches; dort prüft sie auch planung.test.mjs mit allen Vorlagen
  const faelle = [...BIBLIOTHEK.filter(id => !['pa', 'pb'].includes(id)).map(id => [TECHNIK[id].he > 8 || id === 'ug' ? [id] : [id, id], '800', 'manager']), ...gruppen.flatMap(l => [[l, '800', 'manager'], ...(l.some(id => TECHNIK[id].tiefe > 890 || TECHNIK[id].netzteile > 4) ? [] : [[l, '600', 'ohne']])])];
  for (const [l, breite, kabel] of faelle) {
    const w = werte({ breite, tiefe: '1200', kabel, pdus: '2', rangier: 1, bestueckung: plan(l), verkabelung: 'ja' }), a = pruefen(rackBauen(w)), name = `${l.join(' ')} ${breite} ${kabel}`;
    assert.deepEqual([...new Set(a.teile.map(e => `${e.kabel} → ${e.an}`))], [], name);
    assert.deepEqual([...new Set(a.kabel.map(e => `${e.a} ↔ ${e.b}`))], [], name);
    assert.deepEqual(a.lose.filter(e => e.p[1] >= 6), [], `${name}: loses Ende`);
  }
});
test('Steckdosenleisten im Planer: Einspeisung, Leistung und Dosen wie im Katalog', async () => {
  const { planbar } = await import('../werkzeug/bau/planbar.js'), { PDU_ARTEN } = await import('../werkzeug/bau/pdu-arten.js'), { einspeisung } = await import('../werkzeug/bau/auslegung.js');
  const vonProdukt = async (id, w = {}) => { const d = (await import(`../werkzeug/pakete/${id}/def.mjs`)).default; return evaluate(d, { ...d.start, ...w }).values; };
  for (const a of Object.values(PDU_ARTEN)) {
    const s = planbar('iflex-pdu').strom({ art: a.art, rcm: a.rcm ? 'ja' : 'nein', eingang: a.eingang, dosen: `${a.c13}-${a.c19}-${a.schuko}` }), e = einspeisung(a.nr);
    assert.deepEqual([s.phasen, s.ampere, s.dosen], [e.phasen, e.ampere, { c13: a.c13, c19: a.c19, schuko: a.schuko }], a.nr);
    assert.ok(Math.abs(s.kw - e.kw) < 1e-9, a.nr);
  }
  const x = planbar('xflex-pdu').strom(await vonProdukt('xflex-pdu', { eingang: 'cee3gross', c13: 24, c19: 6 }));
  assert.deepEqual([x.phasen, x.ampere, Math.round(x.kw * 10) / 10, x.dosen.c13, x.dosen.c19], [3, 32, 21, 24, 6]);
  for (const id of ['iflex-pdu', 'xflex-pdu', 'easynet-pdu', 'titanus', 'monitoring-rms']) {
    const v = await vonProdukt(id), e = planbar(id), s = e.strom(v), m = e.masse(v);
    assert.ok(s.kw > 0 && s.watt >= 0 && s.ampere > 0, id);
    assert.ok(m.breite > 0 && m.hoehe > 0 && m.tiefe > 0, id);
  }
  assert.equal(planbar('zubehoer-19-zoll').strom({ teil: 'blende1' }), null);
  assert.equal(planbar('zubehoer-19-zoll').strom({ teil: 'leuchte' }).watt, 7.2);
});
