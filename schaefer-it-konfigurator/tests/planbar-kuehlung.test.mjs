/* Kühlprodukte: Rechendaten (werkzeug/bau/kuehldaten.js), Einträge im Planer (planbar/kuehlung.js) und alle Varianten der Modelle */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as K from '../werkzeug/bau/kuehldaten.js';
import { KUEHLER, KWS } from '../werkzeug/bau/auslegung.js';

const nahe = (ist, soll, anteil, was) => assert.ok(Math.abs(ist - soll) <= Math.abs(soll) * anteil, `${was}: ${ist} statt ${soll}`);
const steigend = (werte, was) => werte.forEach((w, i) => i && assert.ok(w >= werte[i - 1] - 1e-9, `${was} fällt bei Schritt ${i}: ${werte[i - 1]} → ${w}`));
const reihe = (von, bis, schritt) => Array.from({ length: Math.round((bis - von) / schritt) + 1 }, (_, i) => von + i * schritt);
const WASSER = [
  ['sidecooler-enterprise', { hoehe: '2000', tiefe: '1000' }, 30, 4.5, 850],
  ['sidecooler-enterprise', { hoehe: '2200', tiefe: '1200', module: '6' }, 40, 5.8, 1020],
  ['sidecooler-hpc', {}, 60, 8.5, 2650],
  ['backcooler', { breite: '600' }, 19, 3, 0],
  ['backcooler', { breite: '700' }, 23, 3.6, 0],
  ['backcooler', { breite: '800' }, 30, 4.7, 0],
  ['slot-incooler', {}, 7, 1.1, 650],
];
const DX = { 4.5: 4.5, 8: 8, 10: 11, 15: 14, 20: 22, 25: 28 };

test('Jede Zahl hat Klasse und Beleg', () => {
  const pruefen = (e, pfad) => {
    if (Array.isArray(e) && typeof e[1] === 'string' && e.length === 3) return assert.ok('KNFA'.includes(e[1]) && e[2].length > 8, pfad);
    assert.ok(e && typeof e === 'object' && !Array.isArray(e), `${pfad} ohne Beleg`);
    for (const [n, w] of Object.entries(e)) pruefen(w, `${pfad}.${n}`);
  };
  pruefen(K.REGISTER_KUEHLER, 'kuehler');
  pruefen(K.REGISTER_KWS, 'kws');
  pruefen(K.RECHNUNG, 'rechnung');
});
test('Nennpunkt trifft den Katalog auf 1 %', () => {
  for (const [id, v, kw, m3h, watt] of WASSER) {
    const k = K.kuehler(id, v);
    const p = K.kuehlleistung(k, { wasserEin: 18, m3h, luftEin: k.luftEin });
    nahe(p.kw, kw, 0.01, `${id} kW`);
    // Der Katalog nennt etwas mehr Wasser, als reines Wasser bei 6 K braucht (vermutlich mit Glykol), daher 3 %
    nahe(K.kuehlleistung(k, { wasserEin: 18, wasserAus: 24, luftEin: k.luftEin }).kw, kw, 0.03, `${id} kW bei 18/24 °C`);
    assert.equal(p.watt, watt);
    assert.ok(Math.abs(p.luftAus - 23) < 0.05, `${id}: Zuluft 5 K über dem Vorlauf`);
    // Energiebilanz Luft und Wasser
    nahe(p.kw, p.m3hLuft * 1.2 * 1.006 / 3600 * (k.luftEin - p.luftAus), 0.001, `${id} Luft`);
    nahe(p.kw, p.m3h * 998 * 4.184 / 3600 * (p.wasserAus - 18), 0.001, `${id} Wasser`);
  }
  for (const [kw, soll] of Object.entries(DX)) {
    const p = K.kuehlleistung(K.kuehler('sidecooler-dx', { kw }), { luftEin: 35, aussen: 35 });
    nahe(p.kw, soll, 0.01, `DX ${kw}`);
  }
  for (const [id, kw, el] of [['11', 11.3, 3.62], ['15', 14.9, 4.26], ['27', 26.9, 8.64], ['47', 47, 14.8]]) {
    const p = K.kwsLeistung(id, { aussen: 35, vorlauf: 18 });
    nahe(p.kw, kw, 0.01, `Kaltwassersatz ${id}`);
    nahe(p.watt / 1000, el, 0.01, `Strom ${id}`);
  }
});
test('Gleiche Nennwerte wie in der Auslegung (auslegung.js)', () => {
  for (const [art, id] of [['enterprise', 'sidecooler-enterprise'], ['hpc', 'sidecooler-hpc']]) for (const [hoehe, d] of Object.entries(KUEHLER[art])) {
    const k = K.kuehler(id, { hoehe, module: d.module });
    nahe(k.kw, d.kw, 0.001, id);
    assert.equal(k.m3h, d.m3h);
    assert.equal(k.watt, d.watt);
  }
  for (const k of KWS) assert.ok(['11', '15', '27', '47'].some(id => K.kaltwassersatz(id).kw === k.kw), k.name);
});
test('Kennlinien der Kühler sind plausibel', () => {
  for (const [id, v] of WASSER) {
    const k = K.kuehler(id, v);
    const kw = b => K.kuehlleistung(k, { wasserEin: 18, luftEin: 36, m3h: k.m3h, ...b }).kw;
    steigend(reihe(18, 50, 2).map(luftEin => kw({ luftEin })), `${id} Rückluft`);
    steigend(reihe(0, 1, 0.1).map(drehzahl => kw({ drehzahl })), `${id} Drehzahl`);
    steigend(reihe(0.2, 1.4, 0.2).map(a => kw({ m3h: k.m3h * a })), `${id} Wassermenge`);
    steigend(reihe(6, 30, 2).map(wasserEin => -kw({ wasserEin })), `${id} Vorlauf`);
    const aus = K.kuehlleistung(k, { wasserEin: 18, luftEin: 36, drehzahl: 0 });
    assert.equal(aus.kw, 0);
    assert.equal(K.kuehlleistung(k, { wasserEin: 30, luftEin: 25 }).kw, 0, 'warmes Wasser kühlt nicht');
    const p = K.kuehlleistung(k, { wasserEin: 18, wasserAus: 23, luftEin: 38 });
    assert.ok(p.luftAus > 18 && p.luftAus < 38 && p.wasserAus < 38);
    assert.ok(p.m3h <= k.m3hMax + 1e-9);
  }
  const k = K.kuehler('sidecooler-dx', { kw: '15' });
  steigend(reihe(22, 40, 2).map(luftEin => K.kuehlleistung(k, { luftEin }).kw), 'DX Rückluft');
  steigend(reihe(-15, 43, 4).map(aussen => -K.kuehlleistung(k, { aussen }).kw), 'DX Außenluft');
  steigend(reihe(2, 14, 1).map(kw => K.kuehlleistung(k, { kw }).wattAussen), 'DX Strom außen');
});
test('Teillast: Strom nach der Tabelle der DX-Anleitung S. 44 auf 3 %', () => {
  for (const [m3h, watt] of [[900, 240], [1600, 250], [2300, 270], [3100, 320], [4500, 490], [5600, 735]]) nahe(238 + 2.83 * (m3h / 1000) ** 3, watt, 0.03, `${m3h} m³/h`);
  const k = K.kuehler('sidecooler-enterprise', { hoehe: '2000' });
  assert.ok(K.stromVentilatoren(k, 0.5) < k.watt * 0.45);
  assert.equal(K.schall(K.kuehler('sidecooler-enterprise', { bauform: 'C' }), 0.5), 54);
  assert.equal(Math.round(K.schall(K.kuehler('sidecooler-enterprise', { bauform: 'O' }), 1)), 83);
  const d = K.drehzahlFuer(k, { kw: 15, wasserEin: 18, wasserAus: 24, luftEin: 38 });
  assert.ok(d.passt && d.drehzahl < 0.6);
  nahe(d.kw, 15, 0.001, 'Drehzahl zur Last');
  assert.equal(K.drehzahlFuer(k, { kw: 80, wasserEin: 18, luftEin: 38 }).passt, false);
});
test('Gegenprobe Anleitung SideCooler CW S. 37: 15/21 °C ergibt rund 20 °C Zuluft und 15 K über den Servern', () => {
  for (const [kw, hoehe, m3h, m3hLuft] of [[25, 2000, 3.6, 5000], [28, 2000, 4.1, 5600], [26, 2200, 3.7, 5300], [38, 2200, 5.4, 7100]]) {
    const k = K.kuehler('sidecooler-enterprise', { hoehe });
    let unten = 15;
    let oben = 80;
    for (let i = 0; i < 50; i++) {
      const mitte = (unten + oben) / 2;
      if (K.kuehlleistung(k, { wasserEin: 15, m3h, luftEin: mitte, m3hLuft }).kw < kw) unten = mitte;
      else oben = mitte;
    }
    const p = K.kuehlleistung(k, { wasserEin: 15, m3h, luftEin: oben, m3hLuft });
    assert.ok(Math.abs(p.luftAus - 20) < 1, `Zuluft ${p.luftAus}`);
    assert.ok(Math.abs(oben - p.luftAus - 15) < 1.5, `Temperaturhub ${oben - p.luftAus}`);
    assert.ok(Math.abs(p.wasserAus - 21) < 0.3, `Rücklauf ${p.wasserAus}`);
  }
});
test('Kaltwassersätze: Freikühlung nach Katalog, SEER auf 10 %, Kennlinien plausibel', () => {
  for (const [id, kw] of [['11', 11], ['15', 14], ['27', 22], ['47', 40]]) {
    nahe(K.freieKuehlung(id, { aussen: 4, ruecklauf: 24 }), kw, 0.01, `Freikühlung ${id}`);
    assert.equal(K.kwsLeistung(id, { aussen: 3.9, vorlauf: 18, kw }).modus, 'frei');
    assert.equal(K.kwsLeistung(id, { aussen: 15, vorlauf: 18, kw }).modus, 'misch');
    assert.equal(K.kwsLeistung(id, { aussen: 30, vorlauf: 18, kw }).modus, 'verdichter');
    assert.ok(Math.abs(K.freiAb(id, { kw, vorlauf: 18 }) - 4) < 0.01);
    steigend(reihe(-20, 45, 1).map(aussen => K.kwsLeistung(id, { aussen, vorlauf: 18, kw: kw * 0.7 }).watt), `Strom ${id}`);
  }
  for (const id of ['5', '8', '13', '18', '22', '26']) {
    nahe(K.seer(id), K.kaltwassersatz(id).seer, 0.1, `SEER ${id}`);
    assert.equal(K.freiAb(id), null);
  }
});
test('Jahresrechnung: 8.760 Stunden, wärmeres Wasser und kühlere Orte sparen Strom', () => {
  for (const [ort, o] of Object.entries(K.ORTE)) {
    nahe(o.stunden.reduce((a, b) => a + b, 0), 8760, 1e-6, ort);
    nahe(o.stunden.reduce((a, b, i) => a + b * (o.ab + i), 0) / 8760, o.mittel, 0.01, `${ort} Jahresmittel`);
  }
  const j = K.jahresenergie({ kw: 40, kws: '47', vorlauf: 18, ort: 'frankfurt' });
  nahe(j.waerme, 40 * 8760, 1e-6, 'Kälte im Jahr');
  nahe(j.stundenFrei + j.stundenMisch + j.stundenVerdichter, 8760, 1e-6, 'Stunden');
  assert.equal(j.fehltStunden, 0);
  assert.ok(j.eer > 5 && j.eer < 16, `EER ${j.eer}`);
  steigend([12, 15, 18, 21, 24].map(vorlauf => -K.jahresenergie({ kw: 40, kws: '47', vorlauf, ort: 'frankfurt', anzahl: 2 }).kwh), 'Vorlauf');
  assert.ok(K.jahresenergie({ kw: 40, kws: '47', ort: 'hamburg' }).kwh < j.kwh);
  assert.ok(K.jahresenergie({ kw: 40, kws: '27', ort: 'frankfurt', anzahl: 1 }).fehltStunden > 0, 'ein zu kleines Gerät meldet Fehlstunden');
  assert.throws(() => K.jahresenergie({ kw: 1, kws: '47', ort: 'atlantis' }));
});
test('Betriebsgrenzen und Taupunkt', () => {
  const k = K.kuehler('sidecooler-enterprise', {});
  assert.deepEqual(K.grenzenPruefen(k, { wasserEin: 18, luftAus: 23, raum: 25, feuchte: 8 }), []);
  assert.equal(K.grenzenPruefen(k, { wasserEin: 3 }).length, 1);
  assert.equal(K.grenzenPruefen(k, { wasserEin: 8, feuchte: 8 }).length, 1);
  assert.ok(Math.abs(K.taupunkt(8) - 10.7) < 0.2);
});

/* ---------- Modelle und Planbar-Einträge ---------- */
const { registerHooks } = await import('node:module');
registerHooks({ resolve: (s, c, n) => (s === './anzeige.js' ? { url: 'data:text/javascript,export const anzeigen=(k,b)=>b;', shortCircuit: true } : n(s, c)) });
const { ROOT } = await import('./hilfen.mjs');
const { ausOrdner } = await import('../werkzeug/koerper-datei.mjs');
const pfad = await import('node:path');
await (await import('../werkzeug/bau/koerper.js')).koerperLaden(ausOrdner(pfad.join(ROOT, 'werkzeug', 'bau')));
const { jedesTeil, lochFehler, umfang, anwenden } = await import('../werkzeug/bau/kern.js');
const { planbar } = await import('../werkzeug/bau/planbar.js');
const { anschlussLage } = await import('../werkzeug/bau/kuehler.js');
const { filterBauen } = await import('../werkzeug/bau/fluessig-produkt.js');

/** Alle Kombinationen der Merkmale: { a: [1, 2], b: [3] } → [{ a: 1, b: 3 }, { a: 2, b: 3 }] */
const kombinationen = merkmale => Object.entries(merkmale).reduce((liste, [name, werte]) => liste.flatMap(v => werte.map(w => ({ ...v, [name]: w }))), [{}]);
const SIDE = { hoehe: ['2000', '2200'], tiefe: ['1000', '1200'], farbe: ['9005'], bauform: ['O', 'C', 'H', 'Y'], sockel: ['0', '200'], module: ['3', '5'], anschluss: ['U', 'O'], pumpe: ['ja'], zaehler: ['ja'], ansicht: ['zu', 'technik'] };
const VARIANTEN = {
  'sidecooler-enterprise': kombinationen(SIDE),
  'sidecooler-hpc': kombinationen({ ...SIDE, hoehe: ['2200'], tiefe: ['1200'] }),
  'sidecooler-dx': kombinationen({ ...SIDE, kw: ['4.5', '25'], bauform: ['O', 'C'], aussen: ['ja'] }),
  backcooler: kombinationen({ breite: ['600', '700', '800'], hoehe: ['2000', '2200'], farbe: ['9005'], anschlag: ['links', 'rechts'], anschluss: ['oben', 'unten'], ivu: ['nein', 'ja'], ansicht: ['einzeln', 'rack'] }),
  'slot-incooler': kombinationen({ hoehe: ['2000', '2200'], tiefe: ['1000', '1200'], seite: ['links', 'rechts'], anschluss: ['oben', 'unten'], ansicht: ['einzeln', 'rack'] }),
  kaltwassersatz: [...kombinationen({ art: ['frei'], kw: ['11', '15', '27', '47'], version: ['master'], ansicht: ['zu', 'technik'] }), ...kombinationen({ art: ['inverter'], kwi: ['5', '8', '13', '18', '22', '26'] })],
  einhausung: kombinationen({ gang: ['1000', '1800'], hoehe: ['2000'], tiefe: ['1200'], breite: ['800'], racks: ['2', '3'], farbe: ['7035'], tuer: ['mech', 'elek', 'ein', 'fluegel'], enden: ['beide', 'eins'], erhoehung: ['0', '100'], led: ['ja'], reihen: ['1', '2'], sockel: ['0'] }),
};
const spanne = k => {
  const u = umfang(k);
  return [u.x1 - u.x0, u.y1 - u.y0];
};
/** Dreiecke ungefähr wie in anzeige.js; in der Fernansicht entfallen dort Teile unter 26 mm und Löcher unter 34 mm */
function dreiecke(bau, fern) {
  let zahl = 0;
  const ecken = k => k.reduce((s, p) => s + (p.b ? 12 : 1), 0);
  jedesTeil(bau, t => {
    for (const p of t.prismen) {
      if (fern && Math.max(p.t, ...spanne(p.kontur)) < 26) continue;
      zahl += 4 * [p.kontur, ...p.loecher.filter(l => !fern || Math.min(...spanne(l)) >= 34)].reduce((s, k) => s + ecken(k), 0);
    }
    if (t.rohr) zahl += t.rohr.punkte.length * (fern ? 30 : 60);
  });
  return zahl;
}

/** Die acht Ecken des Hüllquaders eines Prismas */
function prismaEcken(p) {
  const f = umfang(p.kontur);
  const w = [p.u[1] * p.v[2] - p.u[2] * p.v[1], p.u[2] * p.v[0] - p.u[0] * p.v[2], p.u[0] * p.v[1] - p.u[1] * p.v[0]];
  const ecken = [];
  for (const x of [f.x0, f.x1]) for (const y of [f.y0, f.y1]) for (const z of [0, p.t]) {
    ecken.push([0, 1, 2].map((i) => p.o[i] + p.u[i] * x + p.v[i] * y + w[i] * z));
  }
  return ecken;
}

for (const [id, varianten] of Object.entries(VARIANTEN)) {
  test(`${id}: alle Ausführungen bauen, Maße stimmen, keine Löcher neben dem Blech`, () => {
    const eintrag = planbar(id);
    for (const v of varianten) {
      const name = JSON.stringify(v);
      const bau = eintrag.bauen(v, { grob: false, tueren: 0 });
      assert.deepEqual(eintrag.masse(v), bau.masse, name);
      assert.deepEqual(lochFehler(bau), [], name);
      let unten = 0;
      jedesTeil(bau, (t, m) => {
        for (const p of t.prismen) {
          for (const ecke of prismaEcken(p)) {
            const punkt = anwenden(m, ecke);
            assert.ok(punkt.every(Number.isFinite), `${t.name} ${name}`);
            unten = Math.min(unten, punkt[1]);
          }
        }
      });
      assert.ok(unten > -0.6, `unter dem Boden: ${unten} ${name}`);
    }
  });
  test(`${id}: Fernansicht hat deutlich weniger Dreiecke`, () => {
    const eintrag = planbar(id);
    const v = varianten[0];
    const nah = dreiecke(eintrag.bauen(v, { grob: false, tueren: 0 }), false);
    const fern = dreiecke(eintrag.bauen(v, { grob: true, tueren: 0 }), true);
    // Wärmeübertrager behalten auch von fern ihre echte Form (Endbleche, Rohrbögen), deshalb nicht weniger
    assert.ok(fern < nah * 0.6, `nah ${nah}, fern ${fern}`);
    assert.ok(eintrag.bauen(v, { grob: true, tueren: null }).wurzel.kinder.length > 0);
  });
}
test('Planbar: Kühlung mit Ausblasrichtung, Luftmenge, Strom und Beleg', () => {
  const e = planbar('sidecooler-enterprise');
  const offen = e.kuehlung({ hoehe: '2200', tiefe: '1200', bauform: 'O' });
  assert.deepEqual([offen.richtung, offen.ansaug, offen.wo], [['vorn'], ['hinten'], 'raum']);
  const zu = e.kuehlung({ hoehe: '2200', tiefe: '1200', bauform: 'C', blasen: 'links' });
  assert.deepEqual([zu.richtung, zu.ansaug, zu.wo], [['links'], ['links'], 'rack']);
  assert.deepEqual(e.kuehlung({ hoehe: '2200', bauform: 'Y' }).richtung, ['links', 'rechts']);
  for (const [id, varianten] of Object.entries(VARIANTEN)) {
    const eintrag = planbar(id);
    if (eintrag.gruppe !== 'kuehlung') continue;
    for (const v of varianten) {
      const k = eintrag.kuehlung(v);
      assert.ok(k.kw > 0 && k.m3hLuft > 0 && k.watt >= 0 && k.beleg?.startsWith('K: ') && k.oeffnungen.length >= 2, id);
      const l = eintrag.luft(v);
      for (const f of ['vorn', 'hinten', 'seiten', 'oben', 'unten']) assert.ok(l[f] >= 0 && l[f] <= 1, `${id} ${f}`);
    }
  }
  assert.equal(e.strom({ hoehe: '2200', netz: 'ja' }).wege, 2);
  assert.equal(planbar('backcooler').strom({ breite: '800', hoehe: '2000', ivu: 'nein' }), null);
  assert.ok(e.leergewicht({ hoehe: '2200', tiefe: '1200' }) > 100);
  const kws = planbar('kaltwassersatz');
  assert.equal(kws.kaeltemaschine({ art: 'frei', kw: '27' }).kw, 26.9);
  assert.equal(kws.wartung({}), null);
});
test('Anschlüsse: Rohrbaugruppe nach Anleitung, im Serverraum dort, wo die Rohre ansetzen', () => {
  const [vor, rueck] = anschlussLage({ H: 2200, T: 1200, anschluss: 'O' });
  assert.equal(vor.pos[1] - rueck.pos[1], 150);
  assert.ok(Math.abs(1200 / 2 - 1.5 - 755.1 - vor.pos[2]) < 1, `Abgang bei ${vor.pos[2]}`);
  assert.deepEqual(anschlussLage({ H: 2000, T: 1200, anschluss: 'S', raum: true }).map(r => r.pos[0]), [-48, 48]);
});
test('Filterlüfter: alle Ausführungen bauen', () => {
  for (const v of kombinationen({ art: ['luefter', 'austritt'], groesse: ['klein', 'gross'] })) assert.deepEqual(lochFehler(filterBauen(v)), []);
});
