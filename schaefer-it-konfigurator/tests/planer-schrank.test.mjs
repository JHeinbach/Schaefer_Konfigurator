/* Modul Schränke: ablegen, verdrängen, tauschen, ordnen, Auslastung und Hinweise, Geräteliste aus Excel oder CSV */
import test from 'node:test';
import assert from 'node:assert/strict';
import { modell, planer } from './planer-hilfen.mjs';
const { ablage, belegt, freieStelle, heDes, heText, schrankmasse } = await import('../planer/kern/schrankplan.js');
const { auslastung, schrankHinweise } = await import('../planer/kern/schrankwerte.js');
const { schrankDaten } = await import('../planer/kern/bruecke.js');
const { artVon, listeDeuten, spaltenErkennen, tabelleLesen, zahlAus } = await import('../planer/kern/einfuhr.js');
const { SCHRANKARTEN } = await import('../werkzeug/bau/planbar.js');

function rack(plan = {}) {
  const s = planer();
  const id = s.tun('schrank.neu', { vorlage: 'leer', name: 'Test' });
  const e = Object.fromEntries(Object.entries(plan).map(([he, geraet]) => [he, s.tun('einbau.setzen', { schrank: id, geraet, he: Number(he) })]));
  return { s, id, e, schrank: () => modell.schrankVon(s.projekt, id), text: (x = id) => modell.schrankVon(s.projekt, x).bestueckung.map(q => q.he + q.geraet).join(' ') };
}
/** Nichts überlappt, alles liegt in einem Feld */
function heil(p, s) {
  const b = belegt(p, s, s.bestueckung.map(e => e.id)), voll = [...b.voll];
  for (const e of s.bestueckung) for (let i = e.he; i < e.he + heDes(p, e.geraet, b.v); i++) { assert.ok(i >= 1 && i <= b.n && !voll[i], `${s.name}: HE ${i} doppelt oder außerhalb`); voll[i] = e; }
}

test('Ablegen: frei, Nachbarn rücken, gleich hohe tauschen, zu eng wird begründet', () => {
  const r = rack({ 1: 'sb', 3: 'sb', 10: 'sa', 12: 'sa' });
  r.s.tun('einbau.ablegen', { schrank: r.id, he: 20, teile: [{ geraet: 'sa', dhe: 0, name: 'neu' }] });
  assert.equal(r.text(), '1sb 3sb 10sa 12sa 20sa');
  // 1 HE zwischen zwei Server mit 2 HE: der obere rückt um eine auf
  r.s.tun('einbau.ablegen', { schrank: r.id, he: 3, teile: [{ geraet: 'sa', dhe: 0, einbau: r.e[10] }] });
  assert.equal(r.text(), '1sb 3sa 4sb 12sa 20sa');
  r.s.tun('einbau.ablegen', { schrank: r.id, he: 12, teile: [{ geraet: 'sa', dhe: 0, einbau: r.e[10] }] });
  assert.equal(modell.einbauVon(r.s.projekt, r.e[10]).einbau.he, 12); assert.equal(modell.einbauVon(r.s.projekt, r.e[12]).einbau.he, 3);
  assert.throws(() => r.s.tun('einbau.ablegen', { schrank: r.id, he: 1, teile: [{ geraet: 'sa', dhe: 0 }], nurFrei: true }), /belegt/);
  assert.throws(() => r.s.tun('einbau.ablegen', { schrank: r.id, he: 43, teile: [{ geraet: 'sb', dhe: 0 }] }), /nach oben ist zu wenig Platz/);
  heil(r.s.projekt, r.schrank());
});
test('Ablegen: mehrere zusammen und in einen anderen Schrank, auch als Tausch', () => {
  const r = rack({ 5: 'sa', 6: 'sa', 7: 'na' }), b = r.s.tun('schrank.neu', { vorlage: 'leer', name: 'B' });
  const teile = [5, 6, 7].map((he, i) => ({ geraet: he === 7 ? 'na' : 'sa', dhe: i, einbau: r.e[he] }));
  r.s.tun('einbau.ablegen', { schrank: b, he: 30, teile });
  assert.equal(r.text(), ''); assert.equal(r.text(b), '30sa 31sa 32na');
  const c = r.s.tun('einbau.setzen', { schrank: r.id, geraet: 'sa', he: 9 });
  r.s.tun('einbau.ablegen', { schrank: b, he: 31, teile: [{ geraet: 'sa', dhe: 0, einbau: c }] });
  assert.equal(r.text(), '9sa'); assert.equal(r.text(b), '30sa 31sa 32na'); assert.equal(modell.einbauVon(r.s.projekt, c).schrank.id, b);
});
test('Ablegen: Vorschau und Befehl sind sich immer einig, nichts geht verloren', () => {
  let saat = 11; const zufall = n => { saat = (saat * 1103515245 + 12345) % 2147483648; return saat % n; };
  const r = rack({ 1: 'sb', 4: 'sa', 5: 'da', 9: 'sa', 12: 'sb', 14: 'na', 30: 'sa', 40: 'nb' });
  for (let i = 0; i < 150; i++) {
    const s = r.schrank(), e = s.bestueckung[zufall(s.bestueckung.length)], he = 1 + zufall(43), teile = [{ geraet: e.geraet, dhe: 0, einbau: e.id }], erg = ablage(r.s.projekt, s, teile, he), vorher = s.bestueckung.map(x => x.id).sort();
    if (erg.art === 'nein') { assert.ok(erg.grund); assert.throws(() => r.s.tun('einbau.ablegen', { schrank: r.id, he, teile })); continue; }
    r.s.tun('einbau.ablegen', { schrank: r.id, he, teile });
    assert.equal(modell.einbauVon(r.s.projekt, e.id).einbau.he, he);
    for (const [id, neu] of erg.lage) assert.equal(modell.einbauVon(r.s.projekt, id).einbau.he, neu);
    assert.deepEqual(r.schrank().bestueckung.map(x => x.id).sort(), vorher); heil(r.s.projekt, r.schrank());
  }
});
test('Fest belegte Höheneinheiten im Micro DC und Abteile im Mini DC bleiben unberührt', () => {
  for (const produkt of ['micro-dc', 'mini-dc']) {
    const s = planer(), id = s.tun('schrank.neu', { produkt }), schrank = () => modell.schrankVon(s.projekt, id), fest = belegt(s.projekt, schrank()).voll.findIndex(x => x?.fest);
    assert.ok(fest > 0); assert.throws(() => s.tun('einbau.ablegen', { schrank: id, he: fest, teile: [{ geraet: 'sa', dhe: 0 }] }), /fest belegt/);
    for (let i = 0; i < 30; i++) { const he = freieStelle(s.projekt, schrank(), 'sb', { ab: 1 + i * 4 }); if (he) s.tun('einbau.ablegen', { schrank: id, he, teile: [{ geraet: 'sb', dhe: 0 }] }); }
    heil(s.projekt, schrank()); assert.equal(schrankDaten(s.projekt, schrank()).b.plaetze.filter(q => q.id === 'sb').length, schrank().bestueckung.length);
  }
});
test('Ordnen: Schweres nach unten, Lücken schließen', () => {
  const r = rack({ 30: 'db', 5: 'sa', 20: 'sb', 41: 'na' });
  r.s.tun('einbau.ordnen', { schrank: r.id, wie: 'gewicht' });
  assert.equal(modell.einbauVon(r.s.projekt, r.e[30]).einbau.he, 1, 'das schwerste ganz unten'); assert.equal(modell.einbauVon(r.s.projekt, r.e[41]).einbau.he, 41, 'der Switch bleibt'); heil(r.s.projekt, r.schrank());
  const l = rack({ 5: 'sa', 9: 'sb', 20: 'na' }); l.s.tun('einbau.ordnen', { schrank: l.id, wie: 'unten' }); assert.equal(l.text(), '1sa 2sb 4na'); l.s.tun('einbau.ordnen', { schrank: l.id, wie: 'oben' }); assert.equal(l.text(), '40sa 41sb 43na');
  l.s.tun('einbau.ordnen', { schrank: l.id, wie: 'oben' }); assert.match(l.s.text, /keine Lücken/);
});
test('Maße: Einbaufelder aller Schränke liegen im Gehäuse und überlappen nicht', () => {
  for (const e of SCHRANKARTEN) {
    const s = planer(), id = s.tun('schrank.neu', { produkt: e.id }), d = schrankDaten(s.projekt, modell.schrankVon(s.projekt, id)), m = schrankmasse(d.eintrag, d.v);
    for (const f of m.felder) {
      const b = f.weite === 21 ? 537 : 482.6, oben = f.y + f.n * f.einheit;
      assert.ok(f.y >= 0 && oben <= m.hoehe + 1, `${e.id}: ${f.y} bis ${oben} von ${m.hoehe}`); assert.ok(m.breite / 2 + f.x - b / 2 >= -1 && m.breite / 2 + f.x + b / 2 <= m.breite + 1, `${e.id}: x ${f.x}`);
      for (const g of m.felder) if (g !== f) assert.ok(Math.abs(f.x - g.x) >= b || oben <= g.y + 1 || g.y + g.n * g.einheit <= f.y + 1, `${e.id}: Felder überlappen`);
    }
  }
  const r = rack(), d = schrankDaten(r.s.projekt, r.schrank()); assert.equal(heText(d.eintrag, schrankmasse(d.eintrag, d.v).felder, 7, 3), 'HE 7 bis 9');
});
test('Auslastung und Hinweise: Leistung, Dosen, Gewicht, Kopflast', () => {
  const s = planer(), id = s.tun('schrank.neu', { vorlage: 'server' }), schrank = () => modell.schrankVon(s.projekt, id), a = auslastung(s.projekt, schrank());
  assert.equal(a.he.voll + a.he.frei, 43); assert.ok(a.strom.passt && a.strom.max > 0); assert.deepEqual(schrankHinweise(s.projekt, schrank()).filter(x => x.art === 'fehler'), []);
  for (const e of schrank().bestueckung.filter(x => x.geraet === 'sb')) s.tun('einbau.aendern', { einbau: e.id, watt: 6000, kg: 300 });
  const l = schrankHinweise(s.projekt, schrank()); assert.ok(l.some(x => x.bereich === 'strom' && x.art === 'fehler')); assert.ok(l.some(x => x.id.startsWith('last-')));
  const o = rack({ 38: 'db', 34: 'db', 30: 'db' }); assert.ok(schrankHinweise(o.s.projekt, o.schrank()).some(x => x.id.startsWith('schwerpunkt-')));
});

/* ---------- Geräteliste ---------- */
test('Tabelle lesen: Tab, Strichpunkt und Komma, Anführungszeichen, Zeilenumbruch in der Zelle', () => {
  assert.deepEqual(tabelleLesen('a\tb\r\n1\t2\r\n'), [['a', 'b'], ['1', '2']]); assert.deepEqual(tabelleLesen('\ufeffName;Text\n"A;B";"er sagt ""ja"""\n;;\n'), [['Name', 'Text'], ['A;B', 'er sagt "ja"']]);
  assert.deepEqual(tabelleLesen('a,b\n"x\ny",2'), [['a', 'b'], ['x\ny', '2']]);
  for (const [t, n] of [['1.200 W', 1200], ['12,5', 12.5], ['0.5', 0.5], ['HE 14', 14], ['1,250.5', 1250.5], ['', null], ['k. A.', null]]) assert.equal(zahlAus(t), n, t);
});
test('Spalten erkennen, deutsch und englisch', () => {
  const s = spaltenErkennen(['Rack', 'U Position', 'Height', 'Hostname', 'Model', 'Power (W)', 'Weight']); assert.deepEqual([s.schrank, s.he, s.hoehe, s.name, s.modell, s.watt, s.kg, s.tiefe], [0, 1, 2, 3, 4, 5, 6, -1]);
  const d = spaltenErkennen(['Schrank', 'HE', 'Höhe', 'Bezeichnung', 'Typ', 'Leistung']); assert.deepEqual([d.schrank, d.he, d.hoehe, d.name, d.modell, d.watt], [0, 1, 2, 3, 4, 5]);
  for (const [t, art] of [['Cisco Nexus', 'netz'], ['Patchpanel 24', 'patch'], ['PowerEdge R760', 'server'], ['USV 5 kVA', 'strom'], ['NetApp Shelf', 'speicher'], ['irgendwas', 'server']]) assert.equal(artVon(t), art, t);
});
test('Liste einlesen: Schränke, Höhen, eigene Geräte, Hinweise auf Doppeltes', () => {
  const liste = 'Schrank;HE;Höhe;Hostname;Modell;Leistung (W)\nR01;42;1;SW-1;Switch;180\n;20-21;;ESX-01;Rackserver;1.200\n;21;1;Doppelt;Server;100\nR02;;6;Band;Tape Library;200\nR02;10;9;Sonder;Server Sonderbau;900\n', d = listeDeuten(tabelleLesen(liste));
  assert.deepEqual(d.schraenke.map(x => [x.name, x.einbauten.length]), [['R01', 3], ['R02', 2]]); assert.deepEqual([d.schraenke[0].einbauten[1].he, d.schraenke[0].einbauten[1].hoehe, d.schraenke[0].einbauten[1].watt], [20, 2, 1200]); assert.match(d.hinweise.join(' '), /Ein Gerät hat keine Höheneinheit/);
  const s = planer(), ids = s.tun('schrank.einlesen', { schraenke: d.schraenke }); assert.equal(ids.length, 2); assert.match(s.text, /Doppelt/);
  const [a, b] = ids.map(id => modell.schrankVon(s.projekt, id)); assert.deepEqual(a.bestueckung.map(e => [e.he, e.name, e.watt]), [[20, 'ESX-01, Rackserver', 1200], [42, 'SW-1, Switch', 180]]); assert.equal(b.bestueckung.length, 2);
  assert.deepEqual(s.projekt.geraete.map(g => [g.name, g.he]), [['Sonder, Server Sonderbau', 9]]); for (const x of [a, b]) { heil(s.projekt, x); assert.ok(auslastung(s.projekt, x).strom.max > 0, 'mit PDU'); }
  assert.deepEqual(modell.laden(JSON.parse(JSON.stringify(s.projekt))).schraenke.map(x => x.bestueckung.length), [2, 2]);
  assert.match(listeDeuten([['x', 'y'], ['1', '2']]).hinweise[0], /Keine Spalte/);
});
