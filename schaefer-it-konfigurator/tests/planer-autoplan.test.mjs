/* Automatische Planung und Raumvorlagen: Jeder Vorschlag und jede Vorlage muss ohne Fehler und Warnung durch die Prüfung und die Klimaschätzung kommen.
   Ablauf: feste Fälle, Zufallsräume (Säulen, schmal, niedrig, sehr groß, 5 kW bis 2 MW), Einsetzen in ein Projekt, Verbessern. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { planer } from './planer-hilfen.mjs';

const { DICHTEN, VERFUEGBARKEIT, gesamt, planen, uebernehmen, verbessern, vorschlaege } = await import('../planer/kern/autoplan.js');
const { angabenLesen } = await import('../planer/kern/autoplan/angaben.js');
const { usvAuslegung } = await import('../planer/kern/autoplan/schraenke.js');
const { ausfuehren } = await import('../planer/kern/befehle.js');
const { raumKennzahlen } = await import('../planer/kern/kennzahlen.js');
const { ausfaelle, schnell } = await import('../planer/kern/luft/index.js');
const { laden, neuesProjekt } = await import('../planer/kern/modell.js');
const { ampel, projektPruefen, raumPruefen } = await import('../planer/kern/pruefung.js');
const { RAUM_VORLAGEN } = await import('../planer/kern/vorlagen.js');
await import('../planer/kern/regeln.js');

const LEER = neuesProjekt();
const offen = (p, raum) => raumPruefen(p, raum).filter(x => x.art === 'fehler' || x.art === 'warnung').map(x => `${x.art} ${x.regel}: ${x.titel} ${x.wert} ${x.text}`);
const raumVon = (p, id) => p.raeume.find(r => r.id === id);

function pruefeVorschlag(v, wo) {
  assert.deepEqual(offen(v.projekt, v.raum), [], `${wo}, ${v.name}`);
  const k = raumKennzahlen(v.projekt, v.raum);
  assert.equal(v.zahlen.kw, k.kw);
  assert.ok(v.vorteile.length && v.aufbau && v.kuehlung, `${wo}: Begründung fehlt`);
  const s = schnell(v.projekt, v.raum);
  if (!s.racks.length || !(s.raum.waerme > 0.05)) return;
  assert.ok(s.dauer && s.raum.max <= 27.1, `${wo}: wärmster Eintritt ${s.raum.max}`);
  assert.ok(!ausfaelle(v.projekt, v.raum).some(x => x.art === 'kuehler' && x.sekunden !== null && x.sekunden > 0), `${wo}: der Ausfall eines Kühlers fällt auf`);
}

test('Alle Raumvorlagen bestehen Prüfung und Klimaschätzung ohne Fehler und Warnung', () => {
  for (const [id, name, text] of RAUM_VORLAGEN) {
    const s = planer();
    const raum = raumVon(s.projekt, s.tun('raum.neu', { vorlage: id })) || s.projekt.raeume[0];
    assert.ok(name && text.length < 45, id);
    assert.deepEqual(offen(s.projekt, raum), [], id);
    assert.deepEqual(projektPruefen(s.projekt).filter(x => x.art === 'warnung' || x.art === 'fehler'), [], id);
    // Speichern und Laden ändert nichts
    const p = laden(JSON.stringify(s.projekt));
    assert.deepEqual(ampel(raumPruefen(p, p.raeume[0])), ampel(raumPruefen(s.projekt, raum)), id);
    if (id === 'leer') continue;
    const e = schnell(s.projekt, raum);
    if (e.racks.length && e.raum.waerme > 0.05) assert.ok(e.dauer, id);
  }
});

test('Besondere Vorlagen halten, was der Name sagt', () => {
  const bau = id => {
    const s = planer();
    s.tun('raum.neu', { vorlage: id });
    const raum = s.projekt.raeume[0];
    return { p: s.projekt, raum, k: raumKennzahlen(s.projekt, raum) };
  };
  assert.equal(bau('saeulen').raum.objekte.filter(o => o.art === 'saeule').length, 4);
  assert.ok(bau('altbau').raum.hoehe <= 2400);
  assert.equal(bau('altbau').raum.w.kuehlerart, 'dx');
  assert.equal(bau('edge').p.schraenke[0].produkt, 'micro-dc');
  assert.ok(bau('fluessig').p.schraenke.some(s => s.bestueckung.some(e => e.geraet === 'k4')));
  const rz = bau('rz500');
  assert.ok(rz.k.kw >= 495 && rz.k.kw <= 520, `${rz.k.kw} kW`);
  assert.ok(rz.k.usvKw >= rz.k.kw * 1.2);
  assert.equal(rz.k.gaenge, 3);
});

test('Zweimal dieselbe Vorlage legt keine doppelten Schränke an', () => {
  const s = planer();
  for (const id of ['saeulen', 'saeulen', 'fluessig', 'altbau', 'altbau']) s.tun('raum.neu', { vorlage: id });
  const namen = s.projekt.schraenke.map(x => x.name);
  assert.equal(new Set(namen).size, namen.length, namen.join(', '));
  for (const raum of s.projekt.raeume) assert.deepEqual(offen(s.projekt, raum), []);
});

test('Typische Aufgaben: alles passt, der erste Vorschlag trägt die ganze Last', () => {
  for (const angaben of [
    { kw: 5 }, { kw: 15 }, { racks: 4 }, { racks: 12 }, { racks: 12, redundanz: '2n' }, { kw: 100 }, { kw: 100, wachstum: 10 }, { racks: 20, dichte: 'ki' }, { racks: 8, dichte: 'fluessig' }, { kw: 500, redundanz: '2n' },
    { kw: 40, breite: 4500, tiefe: 16000, doppelboden: 0 }, { kw: 60, breite: 6000, tiefe: 6000 }, { kw: 50, breite: 10000, tiefe: 8000, hoehe: 2300 }, { kw: 80, kaltwasser: 'nein' },
    { kw: 100, breite: 14000, tiefe: 9000, saeulen: [{ x: 0, z: 0 }, { x: -4000, z: 0 }] },
  ]) {
    const wo = JSON.stringify(angaben);
    const v = vorschlaege(LEER, angaben);
    assert.ok(v.passt && v.liste.length, wo);
    v.liste.forEach(x => pruefeVorschlag(x, wo));
    const z = v.liste[0].zahlen;
    if (angaben.kw) assert.ok(z.kw >= angaben.kw * 0.995 && z.kw < angaben.kw * 1.12 + 1, `${wo}: ${z.kw} kW`);
    if (angaben.racks) assert.equal(z.itRacks, angaben.racks, wo);
    if (angaben.kaltwasser === 'nein') assert.ok(v.liste.every(x => x.raum.w.kuehlerart === 'dx'), wo);
    if (angaben.breite) assert.ok(v.liste.every(x => x.raum.breite === angaben.breite && x.raum.tiefe === angaben.tiefe), wo);
    assert.equal(new Set(v.liste.map(x => x.name)).size, v.liste.length);
  }
});

test('2 MW kommen in mehrere Räume, jeder für sich ohne Hinweis', () => {
  const v = vorschlaege(LEER, { kw: 2000 });
  const beste = v.liste[0];
  assert.ok(v.raeume >= 3 && beste.raeume === v.raeume);
  assert.ok(beste.zahlen.kw * v.raeume >= 1990);
  pruefeVorschlag(beste, '2 MW');
  const { projekt } = uebernehmen(LEER, beste, 'Halle');
  assert.equal(projekt.raeume.length, v.raeume);
  assert.equal(projekt.raeume[1].name, 'Halle 2');
  // Die Summen im Assistenten sind genau die des angelegten Projekts
  const g = gesamt(beste);
  const summe = feld => projekt.raeume.reduce((s, r) => s + raumKennzahlen(projekt, r)[feld], 0);
  for (const feld of ['kw', 'racks', 'kuehler', 'flaeche', 'heFrei']) assert.ok(Math.abs(g[feld] - summe(feld)) < 0.001, feld);
});
test('Mit Kaltwasser, mit Kältemittel und mit großen Kühlern: im Projekt ist alles sauber', () => {
  const arten = new Set();
  for (const kaltwasser of ['ja', 'nein', null]) for (const dichte of ['normal', 'ki']) for (const kw of [45, 110, 260]) {
    for (const v of vorschlaege(LEER, { kw, dichte, kaltwasser, hoehe: 3200 }).liste) {
      const { projekt, raum } = uebernehmen(neuesProjekt({ annahmen: v.projekt.annahmen }), v);
      const r = raumVon(projekt, raum);
      arten.add(r.w.kuehlerart);
      if (kaltwasser === 'nein') assert.equal(r.w.kuehlerart, 'dx');
      assert.deepEqual(offen(projekt, r), [], `${kw} kW ${dichte}, Kaltwasser ${kaltwasser}, ${v.name}`);
    }
  }
  assert.deepEqual([...arten].sort(), ['dx', 'enterprise', 'hpc']);
});

test('Zufallsräume: nie ein Fehler, nie eine Warnung', () => {
  let saat = Number(process.env.SAAT) || 20261231;
  const z = () => (saat = (saat * 1103515245 + 12345) % 2147483648) / 2147483648;
  const aus = l => l[Math.floor(z() * l.length)];
  const zahl = Number(process.env.ZAHL) || 70;
  let geplant = 0;
  for (let i = 0; i < zahl; i++) {
    const kw = Math.round(5 * 400 ** z());
    const fest = z() < 0.75;
    const spanne = kw > 150 ? 27000 : 12000;
    const mass = () => Math.round((3000 + z() * z() * spanne) / 100) * 100;
    const [breite, tiefe] = fest ? [mass(), mass()] : [null, null];
    const saeulen = fest && z() < 0.5 ? Array.from({ length: 1 + Math.floor(z() * 4) }, () => ({ x: Math.round((z() - 0.5) * breite / 100) * 100, z: Math.round((z() - 0.5) * tiefe / 100) * 100, breite: aus([300, 400, 600]), tiefe: aus([300, 400, 600]) })) : [];
    const tueren = fest && z() < 0.4 ? [{ wand: aus([0, 1, 2, 3]), pos: 0, breite: aus([900, 1010, 1260]) }] : [];
    const angaben = {
      kw, breite, tiefe, saeulen, tueren, dichte: aus(Object.keys(DICHTEN)), redundanz: aus(Object.keys(VERFUEGBARKEIT)), wachstum: aus([0, 0, 5, 10, 20]), hoehe: aus([2300, 2500, 2700, 3000, 3500]),
      doppelboden: aus([null, null, 0, 300, 600]), kaltwasser: aus([null, null, 'ja', 'nein']),
    };
    const v = vorschlaege(LEER, angaben, { zahl: 2 });
    const wo = `Fall ${i} ${JSON.stringify(angaben)}`;
    if (!v.liste.length) {
      assert.ok(fest && v.hinweis, wo);   // Ist der Raum frei, gibt es immer einen Vorschlag
      continue;
    }
    geplant++;
    v.liste.forEach(x => pruefeVorschlag(x, wo));
  }
  assert.ok(geplant > zahl * 0.75, `${geplant} von ${zahl}`);
});

test('Ein unmöglicher Raum bekommt eine Erklärung statt eines Plans', () => {
  const v = vorschlaege(LEER, { kw: 20, breite: 2000, tiefe: 2000 });
  assert.equal(v.liste.length, 0);
  assert.match(v.hinweis, /1\.000 mm/);
  assert.throws(() => planen(LEER, { kw: 20, breite: 2000, tiefe: 2000 }), /passt keine Planung/);
});

test('Angaben: Unsinn wird begrenzt, nichts bricht', () => {
  const a = angabenLesen({ kw: 'viel', racks: -3, breite: 'x', hoehe: 99999, doppelboden: 330, dichte: 'gibtsnicht', redundanz: 7, tueren: [{ wand: 9 }] });
  assert.deepEqual([a.kw, a.racks, a.breite, a.fest, a.hoehe, a.doppelboden, a.dichte, a.redundanz, a.tueren[0].wand], [null, 12, null, false, 8000, 300, 'normal', 'n+1', 1]);
});

test('USV: Reserve, zwei Wege und Batteriezeit', () => {
  for (const kw of [8, 40, 100, 250, 500]) {
    const eins = usvAuslegung(kw, 'n', { hoehe: '2000' });
    const zwei = usvAuslegung(kw, '2n', { hoehe: '2000' });
    assert.ok((eins.racks * eins.module - 1) * 25 >= kw * 1.2 - 1e-6, `${kw} kW mit Reserve`);
    assert.ok(zwei.racks * zwei.module >= 2 * (Math.ceil(kw * 1.2 / 25) + 1), `${kw} kW doppelt`);
    assert.ok(eins.module <= 5 && zwei.module <= 5);
  }
});

test('planen setzt den Raum in ein vorhandenes Projekt und verwendet gleiche Schränke wieder', () => {
  const s = planer();
  s.tun('raum.neu', { vorlage: 'klein' });
  const eins = planen(s.projekt, { racks: 12, name: 'Haupt' });
  assert.equal(eins.projekt.raeume.length, 2);
  assert.equal(raumVon(eins.projekt, eins.raum).name, 'Haupt');
  const zwei = planen(eins.projekt, { racks: 12, name: 'Zweiter' });
  assert.equal(zwei.projekt.schraenke.length, eins.projekt.schraenke.length, 'gleiche Schränke nur einmal');
  assert.equal(new Set(zwei.projekt.raeume.flatMap(r => r.reihen.flatMap(q => q.plaetze.map(t => t.id)))).size, zwei.projekt.raeume.flatMap(r => r.reihen.flatMap(q => q.plaetze)).length);
  assert.deepEqual(offen(zwei.projekt, raumVon(zwei.projekt, zwei.raum)), []);
  assert.ok(zwei.schritte.length >= 2);
  assert.deepEqual(ausfuehren(zwei.projekt, 'raum.aendern', { raum: zwei.raum, name: 'Neu' }).projekt.raeume.length, 3);
});

test('verbessern: nur, was wirklich hilft, und die Befehle führen genau dorthin', () => {
  const s = planer();
  s.tun('raum.neu', { vorlage: 'kaltgang' });
  const raum = s.projekt.raeume[0];
  s.tun('raum.aendern', { raum: raum.id, w: { einhausung: 'ohne', schottung: 'nein', brand: 'ohne' } });
  const vorher = ampel(raumPruefen(s.projekt, s.projekt.raeume[0]));
  const l = verbessern(s.projekt, s.projekt.raeume[0]);
  assert.ok(l.some(x => x.id === 'beheben') && l.some(x => x.id === 'einhausen'), l.map(x => x.id).join());
  for (const x of l) {
    let p = s.projekt;
    for (const b of x.befehle) p = ausfuehren(p, b.name, b.args).projekt;
    const nachher = ampel(raumPruefen(p, raumVon(p, raum.id)));
    assert.ok(nachher.fehler <= vorher.fehler && nachher.warnungen <= vorher.warnungen, x.titel);
    assert.ok(x.titel && x.text && x.gewinn.length, x.id);
  }
  // Fällt in der Vorlage „klein“ ein Kühler aus, wird es zu warm: ein dritter hilft
  const k = planer();
  k.tun('raum.neu', { vorlage: 'klein' });
  const reserve = verbessern(k.projekt, k.projekt.raeume[0]).find(x => x.id === 'reserve');
  assert.ok(reserve);
  assert.ok(!ausfaelle(reserve.projekt, reserve.projekt.raeume[0]).some(x => x.art === 'kuehler' && x.sekunden !== null && x.sekunden > 0));
  assert.deepEqual(verbessern(planer().projekt, 'gibtsnicht'), []);
});
