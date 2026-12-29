/* Nahansicht im IT-Planer: Jeder Baustein eines Raums hat eine volle Fassung, die mit dem Modell aus dem Produktkonfigurator übereinstimmt */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import './planer-hilfen.mjs';
import { ausfuehren } from '../planer/kern/befehle.js';
import { neuesProjekt } from '../planer/kern/modell.js';
import { raumModell } from '../planer/kern/bau.js';

const projekt = () => ausfuehren(neuesProjekt(), 'raum.neu', { vorlage: 'kaltgang' }).projekt;
/** Namen der Teile und Schlüssel der Geräte eines Bausteins */
const zaehlen = g => { const n = { namen: new Set(), geraete: [] }; const geh = q => { if (q.muster?.startsWith('technik|')) n.geraete.push(q.muster); for (const t of q.teile) n.namen.add(t.name); q.kinder.forEach(geh); }; geh(g); return n; };

test('Bau.genau liefert die volle Fassung und lässt den Raum unverändert', () => {
  const p = projekt(), b = raumModell(p, p.raeume[0]), vorher = JSON.stringify([b.hinweise, b.plan, b.fern]);
  const schluessel = [...b.bausteine.keys()].filter(k => /^(rack|kuehler)\|/.test(k));
  assert.ok(schluessel.length >= 4);
  for (const k of schluessel) {
    const fern = b.bausteine.get(k).g, nah = b.genau(k);
    assert.equal(b.genau(k), nah, 'nur einmal gebaut');
    const [f, n] = [zaehlen(fern), zaehlen(nah)];
    assert.equal(n.geraete.length, f.geraete.length, 'gleiche Bestückung');
    assert.ok(f.geraete.every(q => q.endsWith('|fern')) && !n.geraete.some(q => q.endsWith('|fern')), 'Geräte nah in voller Fassung');
    assert.ok(n.namen.size > f.namen.size, `${k.slice(0, 40)}: ${n.namen.size} Arten von Teilen nah, ${f.namen.size} fern`);
    assert.deepEqual(nah.innen, fern.innen, 'gleicher Innenraum');
  }
  assert.equal(JSON.stringify([b.hinweise, b.plan, b.fern]), vorher);
});
test('Nahansicht zeigt dieselben Teile an Tür und Rahmen wie das einzelne IS-1 Rack', () => {
  const p = projekt(), b = raumModell(p, p.raeume[0]), k = [...b.bausteine.keys()].find(q => q.startsWith('rack|')), namen = zaehlen(b.genau(k)).namen;
  for (const n of ['Scharnier Türlappen', 'Scharnier Rahmenteil', 'Anlaufscheiben', 'Scharnierstift', 'Griffmulde', 'Schwenkhebel', 'Stangenführung', 'Schließblech', 'Eckverbinder', 'Kabelfinger 5-fach', 'Linsenschrauben']) assert.ok(namen.has(n), n);
});
test('Die Ansicht kennt keine Ersatzquader für Zukaufteile', () => {
  const s = fs.readFileSync(new URL('../werkzeug/bau/anzeige.js', import.meta.url), 'utf8');
  assert.doesNotMatch(s, /ALS_QUADER|quader\(/);
});
