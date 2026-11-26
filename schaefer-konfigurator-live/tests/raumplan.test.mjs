/* =====================================================================
   Tests Raumplaner (shared/raumplan.js)
   Inhalt
     1. Vorlagen: jede Vorlage ergibt einen gültigen Raum mit Fläche
     2. Maße der Spindarten wie der 3D-Baukasten
     3. Fangen: Rücken an die Wand, Seite an Seite, Rücken an Rücken
     4. Reihen, Neu-Packen bei breiteren Abteilen, Wand füllen mit Tür
     5. Prüfungen: Überschneidung, Wand, Pfeiler, Tür, Gang
     6. Zusammenfassung und Nummerierung
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../shared/raumplan.js';

const T = [{ id: 'a', werte: { abteile: '3', abteilbreite: '300', unterbau: 'sockel' } }, { id: 'b', werte: { abteile: '2', abteilbreite: '400', unterbau: 'sitzbank' } }];

test('Vorlagen ergeben gültige Räume', () => {
  for (const v of R.VORLAGEN) {
    const r = R.raumAusVorlage(v.id), g = R.raumGeometrie(r);
    assert.ok(g.flaeche > 10e6, `${v.id}: Fläche ${g.flaeche}`);
    assert.equal(g.wande.length, r.punkte.length);
    for (const s of g.segmente) assert.ok(Math.abs(Math.hypot(s.n.x, s.n.y) - 1) < 1e-9);
    // Innennormale zeigt wirklich nach innen: Punkt 10 mm hinter der Wandmitte liegt im Raum
    for (const w of g.wande.filter(x => !x.bogen)) {
      const m = { x: (w.a.x + w.b.x) / 2 + w.n.x * 10, y: (w.a.y + w.b.y) / 2 + w.n.y * 10 };
      assert.ok(R.imPolygon(m, g.umriss), `${v.id}: Wand ${w.i} Normale`);
    }
  }
  const rund = R.raumGeometrie(R.raumAusVorlage('rundung'));
  assert.ok(rund.box.x1 > 9000 + 1500, 'Runde Wand wölbt sich nach außen');
});

test('Spindmaße wie der Baukasten', () => {
  assert.deepEqual([R.spindMasse(T[0].werte).breite, R.spindMasse(T[0].werte).tiefe, R.spindMasse(T[0].werte).hoehe], [930, 500, 1800]);
  assert.deepEqual([R.spindMasse(T[1].werte).breite, R.spindMasse(T[1].werte).tiefe, R.spindMasse(T[1].werte).hoehe], [830, 820, 2120]);
  assert.equal(R.spindName(T[1].werte), '2 Abteile à 400 mm mit Sitzbank');
});

test('Fangen an Wand und Nachbar', () => {
  const raum = R.raumAusVorlage('rechteck', { B: 8000, T: 6000 });
  // Nahe der oberen Wand (y = 0), quer gedreht: dreht sich mit dem Rücken zur Wand, Front nach unten
  // (Mitte der quer stehenden Stellfläche liegt bei x = 2750 – dort landet der Spind)
  const f = R.fangen({ raum, elemente: [], typen: T }, { x: 3000, y: 150, rot: 90, typ: 'a' });
  assert.equal(f.y, 0); assert.equal(f.rot, 0); assert.equal(f.x, 2750);
  // Quer stehend mit der Seite an die rechte Wand gezogen: dreht sich, Front nach links
  const q = R.fangen({ raum, elemente: [], typen: T }, { x: 7535, y: 3000, rot: 0, typ: 'a' });
  assert.equal(q.x, 8000); assert.equal(q.rot, 90);
  // Nahe der Ecke: bleibt im Raum
  const e = R.fangen({ raum, elemente: [], typen: T }, { x: 100, y: 80, rot: 0, typ: 'a' });
  assert.equal(e.x, 465);
  // Linke Wand: Front zeigt nach rechts
  const l = R.fangen({ raum, elemente: [], typen: T }, { x: 120, y: 3000, rot: 0, typ: 'a' });
  assert.equal(l.x, 0); assert.equal(l.rot, 270);
  // Seite an Seite
  const n = R.fangen({ raum, elemente: [{ id: 'x', typ: 'a', x: 3000, y: 0, rot: 0 }], typen: T }, { x: 3900, y: 30, rot: 0, typ: 'a' });
  assert.equal(n.x, 3930); assert.equal(n.y, 0);
  // Rücken an Rücken mitten im Raum
  const rr = R.fangen({ raum, elemente: [{ id: 'x', typ: 'a', x: 4000, y: 3000, rot: 0 }], typen: T }, { x: 4040, y: 3060, rot: 180, typ: 'a' }, { fang: 200 });
  assert.equal(rr.x, 4000); assert.equal(rr.y, 3000); assert.equal(rr.rot, 180);
});

test('Reihen, Neu-Packen und Wand füllen', () => {
  const raum = R.raumAusVorlage('rechteck', { B: 8000, T: 6000 });
  const els = R.wandFuellen(raum, 0, 'a', T);
  assert.equal(els.length, 8);                               // 8000 / 930 = 8,6
  const rs = R.reihen(els, T);
  assert.equal(rs.length, 1); assert.equal(rs[0].abteile, 24); assert.equal(rs[0].laenge, 7440);
  // Breitere Abteile: Reihe bleibt am Anfang und wird länger
  const neu = [{ id: 'a', werte: { abteile: '3', abteilbreite: '400', unterbau: 'sockel' } }, T[1]];
  const gepackt = R.reihenNeuPacken(els, T, neu);
  const r2 = R.reihen(gepackt, neu);
  assert.equal(r2.length, 1); assert.equal(r2[0].laenge, 8 * 1230);
  assert.ok(R.pruefen(raum, gepackt, neu).befunde.some(b => b.art === 'wand'), 'ragt über die Wand hinaus');
  // Tür in der unteren Wand: Reihe läuft um die Tür herum
  const unten = R.wandFuellen(raum, 2, 'a', T);
  assert.ok(unten.length >= 6 && unten.length <= 7, String(unten.length));
  assert.equal(R.pruefen(raum, unten, T).befunde.filter(b => b.art === 'tuer').length, 0);
  // Kapazität 300 vs. 400 mm
  assert.ok(R.kapazitaetWand(raum, 0, { abteile: '3', abteilbreite: '300' }).abteile > R.kapazitaetWand(raum, 0, { abteile: '3', abteilbreite: '400' }).abteile);
});

test('Prüfungen', () => {
  const raum = R.raumAusVorlage('pfeiler');
  const p = raum.pfeiler[0];
  const els = [
    { id: '1', typ: 'a', x: 2000, y: 0, rot: 0 }, { id: '2', typ: 'a', x: 2500, y: 0, rot: 0 },   // überschneiden sich
    { id: '3', typ: 'a', x: p.x, y: p.y - 300, rot: 0 },                                           // Pfeiler
    { id: '4', typ: 'a', x: -200, y: 3000, rot: 270 },                                             // in der Wand
  ];
  const { befunde } = R.pruefen(raum, els, T);
  const arten = new Set(befunde.map(b => b.art));
  for (const a of ['kollision', 'pfeiler', 'wand']) assert.ok(arten.has(a), a);
  // Gegenüberliegende Reihen mit 1,0 m Abstand: Hinweis Gang
  const r = R.raumAusVorlage('rechteck', { B: 8000, T: 2000 + 1000 });
  const g = R.pruefen(r, [{ id: 'x', typ: 'a', x: 2000, y: 0, rot: 0 }, { id: 'y', typ: 'a', x: 2000, y: 3000, rot: 180 }], T);
  assert.ok(g.befunde.some(b => b.art === 'gang' && Math.round(b.frei) === 2000) === false);
  assert.equal(Math.round(g.gaenge.get('x').frei), 2000);
  const eng = R.pruefen(R.raumAusVorlage('rechteck', { B: 8000, T: 1800 }), [{ id: 'x', typ: 'a', x: 2000, y: 0, rot: 0 }, { id: 'y', typ: 'a', x: 2000, y: 1800, rot: 180 }], T);
  assert.ok(eng.befunde.some(b => b.art === 'gang'));
});

test('Zusammenfassung und Nummerierung', () => {
  const raum = R.raumAusVorlage('rechteck', { B: 8000, T: 6000 });
  const els = [...R.wandFuellen(raum, 0, 'a', T, { anzahl: 3 }), ...R.doppelreihe({ x: 4000, y: 3000 }, 0, 'b', T, 2)];
  const z = R.zusammenfassung(els, T);
  assert.equal(z.spinde, 7); assert.equal(z.abteile, 3 * 3 + 4 * 2);
  assert.equal(R.reihen(els, T).length, 3);
  const nr = R.nummerierung(els, T);
  const alle = [...nr.values()].flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i)).sort((a, b) => a - b);
  assert.deepEqual(alle, Array.from({ length: 17 }, (_, i) => i + 1));
});

test('Grundriss bearbeiten: Zwischenwände und Öffnungen folgen der Kontur', async () => {
  const B = await import('../shared/raum-bearbeiten.js');
  const r = R.raumAusVorlage('rechteck', { B: 8000, T: 6000 });
  const w = B.innenwandNeu(r, { x: 5000, y: 0 }, { x: 5000, y: 6000 }), q = B.innenwandNeu(r, { x: 5000, y: 3000 }, { x: 8000, y: 3000 });
  B.oeffnungNeu(r, B.oeffnungVorschlag(r, { x: 6500, y: 3040 }, { art: 'tuer' }));
  const tuer = r.oeffnungen[0], mitteVorher = R.oeffnungenGeometrie(r)[0].mitte;
  B.aussenwandVerschieben(r, 1, -1000);                       // rechte Wand 1 m nach außen
  assert.equal(r.punkte[1].x, 9000); assert.equal(q.b.x, 9000); assert.equal(w.b.y, 6000);
  assert.deepEqual(R.oeffnungenGeometrie(r)[0].mitte, mitteVorher); assert.equal(tuer.wand, 2);
  B.innenwandVerschieben(r, w.id, -500, 0);                   // Querwand hängt an der verschobenen Wand
  assert.equal(q.a.x, 4500);
  B.eckeEinfuegen(r, 0); assert.equal(tuer.wand, 3, 'Öffnung zählt die neue Ecke mit');
  B.eckeEntfernen(r, 1); assert.equal(tuer.wand, 2);
  const a = B.wandAbstaende(r, q.id); assert.equal(Math.round(a[0].abstand + a[1].abstand + 115), 6000);
  B.wandAbstandSetzen(r, q.id, a[0].seite, 2000); assert.equal(Math.round(B.wandAbstaende(r, q.id)[0].abstand), 2000);
  B.innenwandEntfernen(r, q.id); assert.equal(r.oeffnungen.length, 1);
  // Produkt vor einer Zwischenwand: rastet auf ihrer Seite ein, hindurch wird gemeldet
  const f = R.fangen({ raum: r, elemente: [], typen: T }, { x: 4700, y: 2000, rot: 0, typ: 'a' });
  assert.ok(Math.abs(f.x - 4557.5) < 0.1 && f.rot === 270);
  assert.ok(R.pruefen(r, [{ id: 'x', typ: 'a', x: 4500, y: 2000, rot: 0 }], T).befunde.some(b => b.art === 'wand'));
});
