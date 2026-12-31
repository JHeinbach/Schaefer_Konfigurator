/* IT-Planer, Ausgabe: Ansichten, Mappe, PowerPoint, DXF, IFC. Maße und Zahlen gegen die Projektdaten gerechnet */
import test from 'node:test';
import assert from 'node:assert/strict';
import { modell, planer } from './planer-hilfen.mjs';
const { reihenAnsicht, schrankAnsicht, ansichtSvg, alsReihe, WEITE } = await import('../planer/kern/ausgabe/ansicht.js');
const { reihenMasse, platzMitte } = await import('../planer/kern/geometrie.js');
const { belegungHtml } = await import('../planer/seite/angebot/belegung.js');
const bild = await import('../planer/seite/schrank/bild.js');

const beispiel = vorlage => { const s = planer(modell.neuesProjekt({ name: 'Rechenzentrum Süd', kunde: 'Musterkunde GmbH', ort: 'Siegen' })); s.tun('raum.neu', { vorlage }); return s.projekt; };
const nah = (a, b, tol = 0.01, text = '') => assert.ok(Math.abs(a - b) <= tol, `${text} ${a} statt ${b}`);

test('Ansicht: Plätze liegen lückenlos an der Länge der Reihe, hinten gespiegelt', () => {
  for (const vorlage of ['kaltgang', 'gross', 'ki']) {
    const p = beispiel(vorlage);
    const raum = p.raeume[0];
    for (const q of raum.reihen) {
      const m = reihenMasse(p, raum, q);
      const [v, h] = ['vorn', 'hinten'].map(s => reihenAnsicht(p, raum, q, s));
      nah(v.laenge, m.laenge);
      let x = 0;
      for (const t of v.teile) { nah(t.x, x); x += t.breite; }
      nah(x, m.laenge);
      for (const t of v.teile) { const u = h.teile.find(y => y.platz === t.platz); nah(u.x, m.laenge - t.x - t.breite); }
    }
  }
});

test('Ansicht: Geräte liegen genau wie im Angebot und wie im Rack-Editor', () => {
  assert.deepEqual(WEITE, bild.WEITE);
  for (const vorlage of ['kaltgang', 'ki']) {
    const p = beispiel(vorlage);
    for (const s of p.schraenke) {
      const a = schrankAnsicht(p, s, 'vorn');
      if (a.senkrecht) continue;
      const massstab = 10;
      const { html } = belegungHtml(p, s, { massstab });
      const soll = [...html.matchAll(/left:([\d.-]+)mm;bottom:([\d.-]+)mm;width:([\d.]+)mm;height:([\d.]+)mm/g)].map(m => m.slice(1).map(Number).join());
      const ist = a.geraete.map(g => [g.x, g.y, g.breite, g.hoehe].map(v => Number((v / massstab).toFixed(2))).join());
      assert.deepEqual([...ist].sort(), [...soll].sort());
      for (const g of a.geraete) { const f = a.felder.find(q => g.he >= q.start && g.he < q.start + q.n); nah(g.hoehe, g.n * f.einheit, 0.01); }
      const { svg } = ansichtSvg(alsReihe(a), { massstab });
      assert.equal((svg.match(/stroke-opacity="\.5"/g) || []).length, a.geraete.length);
    }
  }
});

/* ---------- Mappe ---------- */
const { seiten, KAPITEL, HOEHE, BREITE } = await import('../planer/seite/ausgabe/seiten.js');
const { raumKennzahlen } = await import('../planer/kern/kennzahlen.js');
const { kwText, kgText, zahl } = await import('../planer/seite/format.js');
const { ohneInternes } = await import('../planer/kern/moduldaten/angebot.js');
const { versorgung } = await import('../planer/kern/strom/aufbau.js');
const { aufgabe } = await import('../planer/kern/luft/index.js');
const { schnellRechnen } = await import('../planer/kern/luft/schnell.js');
const klimaVon = p => new Map(p.raeume.map(r => { const a = aufgabe(p, r); const s = schnellRechnen(a); return [r.id, { aufgabe: a, auswertung: { racks: s.dauer?.racks || s.racks || [], raum: s.dauer?.raum || s.raum || { max: 25 } } }]; }));
const texteVon = l => l.flatMap(s => [s.titel, s.unter, ...s.elemente.flatMap(e => (e.art === 'text' ? e.absaetze.flatMap(a => (Array.isArray(a) ? a.map(x => x.t) : [a])) : e.art === 'tabelle' ? [...e.spalten.map(c => c.name), ...e.zeilen.flatMap(z => z.zellen.map(c => c?.t ?? c))] : []))]);

test('Mappe: Zahlen wie in Fußzeile und Strom, alles liegt auf dem Blatt', () => {
  for (const vorlage of ['kaltgang', 'klein', 'ki', 'gross']) {
    const p = beispiel(vorlage);
    const raum = p.raeume[0];
    const k = raumKennzahlen(p, raum);
    for (const format of ['a4', 'folie']) {
      const l = seiten(p, { format, klima: klimaVon(p) });
      const t = texteVon(l);
      for (const soll of [kwText(k.kw), kwText(k.kuehlung + k.eigenKw), `${zahl(k.flaeche, 1)} m²`, kgText(k.kg), kwText(versorgung(p, raum).leistung.gesamt), `${zahl(versorgung(p, raum).hv.nenn)} A`]) assert.ok(t.includes(soll), `${vorlage} ${format}: ${soll} fehlt`);
      for (const [id] of KAPITEL) assert.ok(l.some(s => s.kapitel === id), `${vorlage}: Kapitel ${id} fehlt`);
      for (const s of l) for (const e of s.elemente) {
        assert.ok(e.x >= 0 && e.x + e.b <= BREITE + 0.01, `${vorlage} ${format} ${s.titel}: ${e.art} ragt seitlich hinaus`);
        assert.ok(e.y >= 0 && e.y + (e.h || 0) <= HOEHE[format] - (s.deck ? 0 : 8), `${vorlage} ${format} ${s.titel}: ${e.art} ragt unten hinaus (${e.y + e.h})`);
      }
      assert.ok(!t.some(x => /undefined|NaN|null/.test(String(x))), t.find(x => /undefined|NaN|null/.test(String(x))));
    }
  }
});

test('Mappe: keine Preise, Kosten oder Notizen', () => {
  const s = planer(beispiel('kaltgang'));
  const p = structuredClone(s.projekt);
  p.notiz = 'GEHEIM1'; p.raeume[0].notiz = 'GEHEIM2'; p.schraenke[0].notiz = 'GEHEIM3'; p.schraenke[0].bestueckung[0].notiz = 'GEHEIM4';
  p.angebot.artikel = { x: { preis: 123456, kosten: 98765 } };
  const t = texteVon(seiten(ohneInternes(p), { klima: klimaVon(p) })).join('\n');
  assert.doesNotMatch(t, /GEHEIM|€|Preis|98765|123456/);
});

/* ---------- PowerPoint ---------- */
const { pptx, FOLIE } = await import('../planer/kern/ausgabe/pptx.js');
const { alsFolien } = await import('../planer/seite/ausgabe/folien.js');
const { unzipSync, strFromU8 } = await import('../app/vendor/three/examples/jsm/libs/fflate.module.js');
const PUNKT = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'));

test('PowerPoint: Aufbau vollständig, Text und Tabellen echt, alles auf der Folie', () => {
  const p = beispiel('kaltgang');
  p.name = 'Süd & <Nord> "1"';
  const l = seiten(p, { format: 'folie', klima: klimaVon(p) });
  const folien = alsFolien(l, e => ({ b: e.b, h: e.h, bild: 'x' }));
  for (const f of folien) for (const q of f.formen) {
    assert.ok(q.x >= 0 && q.x + q.b <= FOLIE.breite + 0.01 && q.y >= 0 && q.y + q.h <= FOLIE.hoehe, `${f.titel}: ${q.art} ragt hinaus`);
    if (q.art === 'tabelle') nah(q.spalten.reduce((a, s) => a + s.b, 0), q.b, 0.01, 'Spalten');
  }
  const z = unzipSync(pptx({ titel: p.name, fuss: p.name, logo: { daten: PUNKT, breite: 983, hoehe: 195 }, folien, bilder: new Map([['x', { daten: PUNKT, typ: 'png' }]]) }));
  const typen = strFromU8(z['[Content_Types].xml']);
  for (const [n, d] of Object.entries(z)) {
    if (n.endsWith('.xml') && !n.startsWith('[')) assert.ok(typen.includes(`PartName="/${n}"`), `${n} ohne Inhaltstyp`);
    if (!n.endsWith('.rels')) continue;
    // Jede Beziehung zeigt auf einen Teil, den es gibt, und jede benutzte Kennung ist erklärt
    const ordner = n.replace(/_rels\/[^/]+$/, '');
    const text = strFromU8(d);
    for (const [, ziel] of text.matchAll(/Target="([^"]+)"/g)) assert.ok(z[new URL(ziel, `http://x/${ordner}`).pathname.slice(1)], `${n}: ${ziel} fehlt`);
    const teil = z[`${ordner}${n.match(/([^/]*)\.rels$/)[1]}`];
    if (teil) for (const [, id] of strFromU8(teil).matchAll(/r:(?:id|embed)="([^"]+)"/g)) assert.ok(text.includes(`Id="${id}"`), `${n}: ${id} fehlt`);
  }
  folien.forEach((f, i) => {
    const x = strFromU8(z[`ppt/slides/slide${i + 1}.xml`]);
    assert.equal((x.match(/<a:tbl>/g) || []).length, f.formen.filter(q => q.art === 'tabelle').length);
    const ids = [...x.matchAll(/<p:cNvPr id="(\d+)"/g)].map(m => m[1]);
    assert.equal(new Set(ids).size, ids.length, 'Kennungen doppelt');
    // Zellen je Zeile so viele wie Spalten, sonst verlangt PowerPoint eine Reparatur
    for (const [t] of x.matchAll(/<a:tbl>.*?<\/a:tbl>/gs)) { const n = (t.match(/<a:gridCol /g) || []).length; for (const [r] of t.matchAll(/<a:tr .*?<\/a:tr>/gs)) assert.equal((r.match(/<a:tc>/g) || []).length, n); }
  });
  const text = Object.entries(z).filter(([n]) => n.startsWith('ppt/slides/slide')).map(([, d]) => strFromU8(d)).join('');
  assert.match(text, /Süd &amp; &lt;Nord&gt; &quot;1&quot;/);
  const k = raumKennzahlen(p, p.raeume[0]);
  assert.ok(text.includes(kwText(k.kw).replace(' ', '\u00a0')), 'IT-Last fehlt');
  assert.doesNotMatch(text, /€|Preis|undefined|NaN/);
});

/* ---------- DXF ---------- */
const { grundrissDxf, ansichtenDxf } = await import('../planer/kern/ausgabe/dxfplan.js');
const { dinge } = await import('../planer/kern/ausgabe/dinge.js');
const { dxfLesen } = await import('../planer/seite/plan/dxf.js');
const { massListe } = await import('../planer/seite/plan/geo.js');
const { freieObjekte } = await import('../planer/kern/bruecke.js');
const { UMLUFT } = await import('../planer/kern/luft/annahmen.js');
/** Projekt mit allem, was die Vorlagen nicht haben: gedrehte Reihen, schräg stehender Schrank, Säule, Ecke, Umluftgerät, Türen in jeder Wand */
function buntesProjekt() {
  const p = structuredClone(beispiel('kaltgang'));
  const raum = p.raeume[0];
  Object.assign(raum, { breite: 12600, tiefe: 11400 });
  const [a, b] = raum.reihen;
  Object.assign(a, { x: -3000, z: 500, r: 1 });
  Object.assign(b, { x: -600, z: 500, r: 3 });
  const tuer = raum.objekte.find(o => o.art === 'tuer');
  raum.objekte = [0, 1, 2, 3].map(wand => ({ ...structuredClone(tuer), id: `tuer${wand}`, wand, pos: 1500 }));
  raum.objekte.push(
    { id: 'frei1', art: 'schrank', schrank: p.schraenke[0].id, x: 3200, z: 1200, dreh: 30 }, { id: 'saeule1', art: 'saeule', x: 4800, z: -900, dreh: 45, breite: 400, tiefe: 300, hoehe: 3000 },
    { id: 'ecke1', art: 'block', x: 5300, z: 4700, dreh: 0, breite: 2000, tiefe: 2000, hoehe: 3000 }, { id: 'sperre1', art: 'block', x: 2500, z: -3000, dreh: 0, breite: 900, tiefe: 700, hoehe: 1200, name: 'Prüf\'n & \\Weg' }, { id: 'text1', art: 'text', x: 3000, z: 3500, dreh: 90, text: 'Fluchtweg →' });
  raum.klima = { ...raum.klima, geraete: [{ id: 'umluft1', x: 3000, z: -4800, dreh: 180, kw: 20, name: 'Umluft 1' }] };
  return p;
}
const alleProjekte = () => [...['kaltgang', 'klein', 'ki', 'gross', 'saeulen', 'altbau', 'edge', 'fluessig'].map(beispiel), buntesProjekt()];
/** Eigener kleiner Leser: Einträge mit allen Werten, Blöcke getrennt */
function dxfTeile(daten) {
  const z = new TextDecoder('windows-1252').decode(daten).split('\r\n');
  const e = [];
  const [entities, bloecke] = [[], new Map()];
  for (let i = 0; i + 1 < z.length; i += 2) if (Number(z[i]) === 0) e.push({ typ: z[i + 1], w: {} }); else if (e.length) e.at(-1).w[Number(z[i])] ??= z[i + 1];
  let abschnitt = '';
  let block = null;
  for (const x of e) {
    if (x.typ === 'SECTION') abschnitt = x.w[2];
    else if (abschnitt === 'BLOCKS' && x.typ === 'BLOCK') bloecke.set(x.w[2], block = []);
    else if (abschnitt === 'BLOCKS' && block && x.typ !== 'ENDBLK') block.push(x);
    else if (abschnitt === 'ENTITIES') entities.push(x);
  }
  return { entities, bloecke, alle: e };
}
const N = (x, code) => Number(x.w[code]);

test('Dinge: Lage und Maße wie im Plan', () => {
  for (const p of alleProjekte()) {
    const raum = p.raeume[0];
    const l = dinge(p, raum);
    const plaetze = raum.reihen.flatMap(q => q.plaetze.map((t, i) => ({ q, t, i }))).filter(x => x.t.typ !== 'L');
    assert.equal(l.filter(d => d.reihe).length, plaetze.length);
    for (const { q, t, i } of plaetze) {
      const d = l.find(x => x.id === t.id);
      const [x, z] = platzMitte(p, raum, q, i);
      // Gleiche Mitte, flachere Schränke rücken nur in der Tiefe
      const vor = (Number(raum.w.tiefe) - d.tiefe) / 2;
      const w = d.dreh * Math.PI / 180;
      nah(d.x, x + Math.sin(w) * vor);
      nah(d.z, z + Math.cos(w) * vor);
      nah(d.breite, reihenMasse(p, raum, q).breiten[i]);
    }
    assert.equal(l.filter(d => !d.reihe && ['schrank', 'produkt'].includes(d.art)).length, freieObjekte(p, raum).length);
    for (const d of l.filter(x => x.art === 'umluft')) assert.deepEqual([d.breite, d.tiefe, d.hoehe], [UMLUFT.breite, UMLUFT.tiefe, UMLUFT.hoehe]);
  }
});

test('DXF Grundriss: Blöcke, Raum und Maße stimmen mit dem Projekt überein', () => {
  for (const p of alleProjekte()) {
    const raum = p.raeume[0];
    const daten = grundrissDxf(p, raum);
    const { entities, bloecke } = dxfTeile(daten);
    const l = dinge(p, raum);
    const einsatz = entities.filter(e => e.typ === 'INSERT');
    assert.equal(einsatz.length, l.length);
    l.forEach((d, i) => {
      const e = einsatz[i];
      nah(N(e, 10), d.x + raum.breite / 2, 0.01, d.nr);
      nah(N(e, 20), raum.tiefe / 2 - d.z, 0.01, d.nr);
      nah(N(e, 50), d.dreh);
      const umriss = bloecke.get(e.w[2]).filter(q => q.typ === 'VERTEX').slice(0, 4);
      nah(Math.max(...umriss.map(q => N(q, 10))) - Math.min(...umriss.map(q => N(q, 10))), d.breite, 0.01, d.name);
      nah(Math.max(...umriss.map(q => N(q, 20))) - Math.min(...umriss.map(q => N(q, 20))), d.tiefe, 0.01, d.name);
    });
    // Jedes Maß misst, was sein Text sagt; Raum und Abstände stimmen mit den Maßen im Planer überein
    const masse = entities.filter(e => e.typ === 'DIMENSION').map(e => {
      const wert = Math.abs(N(e, 50) ? N(e, 24) - N(e, 23) : N(e, 14) - N(e, 13));
      nah(Number(bloecke.get(e.w[2]).find(q => q.typ === 'TEXT').w[1]), wert, 0.5, 'Maßtext');
      return Math.round(wert);
    });
    for (const m of massListe(p, raum)) assert.ok(masse.includes(Math.round(m.mm)), `${raum.name}: ${m.titel} ${m.mm} fehlt`);
    for (const q of raum.reihen) if (q.plaetze.length) assert.ok(masse.includes(Math.round(reihenMasse(p, raum, q).laenge)));
    // Auch der eigene Leser für Vorlagen kommt damit zurecht
    const v = dxfLesen(new TextDecoder().decode(daten));
    assert.ok(v.ebenen.some(e => e.name === 'SCHRANK') && v.ebenen.some(e => e.name === 'RAUM'));
  }
});

test('DXF Ansichten: jedes Gerät an seiner Höheneinheit, jede Ebene erklärt', () => {
  for (const vorlage of ['kaltgang', 'ki']) {
    const p = beispiel(vorlage);
    const raum = p.raeume[0];
    for (const daten of [ansichtenDxf(p, raum), grundrissDxf(p, raum)]) {
      const { entities, bloecke, alle } = dxfTeile(daten);
      const ebenen = new Set(alle.filter(e => e.typ === 'LAYER').map(e => e.w[2]));
      for (const e of [...entities, ...[...bloecke.values()].flat()]) if (e.w[8]) assert.ok(ebenen.has(e.w[8]), `Ebene ${e.w[8]} fehlt`);
      for (const e of entities) if (e.typ === 'INSERT' || e.typ === 'DIMENSION') assert.ok(bloecke.has(e.w[2]));
      assert.ok(!/NaN|undefined|Infinity/.test(new TextDecoder('windows-1252').decode(daten)));
    }
    const { entities } = dxfTeile(ansichtenDxf(p, raum));
    const zahl = raum.reihen.flatMap(q => q.plaetze).filter(t => t.typ !== 'K' && t.typ !== 'L').reduce((a, t) => a + schrankAnsicht(p, p.schraenke.find(s => s.id === t.typ), 'vorn').geraete.filter(g => !g.auto).length, 0);
    assert.equal(entities.filter(e => e.typ === 'POLYLINE' && e.w[8] === 'GERAET').length, zahl * 2);
  }
});

/* ---------- IFC ---------- */
const { raumIfc, ifcKennung } = await import('../planer/kern/ausgabe/ifc.js');
function ifcTeile(text) {
  const t = new Map([...text.matchAll(/^#(\d+)=([A-Z0-9]+)\((.*)\);$/gm)].map(m => {
    const w = [];
    let [tief, wort, stueck] = [0, false, ''];
    for (const c of m[3]) {
      if (c === "'") wort = !wort;
      if (!wort && c === '(') tief++;
      if (!wort && c === ')') tief--;
      if (!wort && !tief && c === ',') { w.push(stueck); stueck = ''; } else stueck += c;
    }
    return [`#${m[1]}`, { id: `#${m[1]}`, typ: m[2], w: [...w, stueck] }];
  }));
  const zahlen = s => s.replace(/[()]/g, '').split(',').map(Number);
  const nach = s => s.replace(/[()]/g, '').split(',').map(x => t.get(x));
  /** Lage im Raum: Eltern sind bei uns nie gedreht */
  const lage = o => {
    const [eltern, achse] = [t.get(o.w[0]), t.get(o.w[1])];
    const [x, y, z] = zahlen(t.get(achse.w[0]).w[0]);
    const [c, s] = zahlen(t.get(achse.w[2]).w[0]);
    const q = eltern ? lage(eltern) : { x: 0, y: 0, z: 0 };
    return { x: q.x + x, y: q.y + y, z: q.z + z, dreh: Math.atan2(s, c) * 180 / Math.PI };
  };
  return { t, alle: [...t.values()], nach, lage, zahlen };
}
const winkelGleich = (a, b) => nah(Math.sin((a - b) * Math.PI / 360), 0, 1e-6, `${a} und ${b}`);

test('IFC: jedes Bauteil steht richtig, Hüllmaße, Leistung und Fläche stimmen', () => {
  for (const p of alleProjekte()) {
    const raum = p.raeume[0];
    const text = raumIfc(p, raum);
    const { t, alle, nach, lage, zahlen } = ifcTeile(text);
    const l = dinge(p, raum);
    const teile = alle.filter(e => ['IFCFURNITURE', 'IFCUNITARYEQUIPMENT', 'IFCCOLUMN', 'IFCBUILDINGELEMENTPROXY'].includes(e.typ));
    assert.equal(teile.length, l.length);
    l.forEach((d, i) => {
      const q = lage(t.get(teile[i].w[5]));
      nah(q.x, d.x + raum.breite / 2);
      nah(q.y, raum.tiefe / 2 - d.z);
      nah(q.z, d.y);
      winkelGleich(q.dreh, d.dreh);
      // Körper: alle Quader des Typs zusammen ergeben genau die Hülle
      const karte = t.get(nach(t.get(nach(t.get(teile[i].w[6]).w[2])[0].id).w[3])[0].w[0]);
      const k = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
      for (const f of nach(t.get(karte.w[1]).w[3])) {
        const profil = t.get(f.w[0]);
        const [x, y] = zahlen(t.get(t.get(profil.w[2]).w[0]).w[0]);
        const [b, h] = [Number(profil.w[3]), Number(profil.w[4])];
        Object.assign(k, { x0: Math.min(k.x0, x - b / 2), x1: Math.max(k.x1, x + b / 2), y0: Math.min(k.y0, y - h / 2), y1: Math.max(k.y1, y + h / 2) });
        nah(Number(f.w[3]), d.hoehe);
      }
      nah(k.x0, -d.breite / 2); nah(k.x1, d.breite / 2); nah(k.y0, -d.tiefe / 2); nah(k.y1, d.tiefe / 2);
    });
    const werte = name => alle.filter(e => e.typ === 'IFCPROPERTYSINGLEVALUE' && e.w[0] === `'${name}'`).map(e => Number(e.w[2].match(/\((.*)\)/)[1]));
    const summe = a => a.reduce((x, y) => x + y, 0);
    const k = raumKennzahlen(p, raum);
    nah(summe(werte('IT-Last')) / 1000, k.kw, 0.001, 'IT-Last');
    nah(summe(werte('W\\X2\\00E4\\X0\\rme samt USV')), k.watt, 0.01, 'Wärme');
    nah(Number(alle.find(e => e.typ === 'IFCQUANTITYAREA').w[3]), k.flaeche, 1e-4, 'Fläche');
    // Kennungen: eindeutig, 22 Zeichen, bei der nächsten Ausgabe dieselben
    const ids = alle.filter(e => /^'[0-3][0-9A-Za-z_$]{21}'$/.test(e.w[0])).map(e => e.w[0]);
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(ids.length > teile.length * 3);
    assert.deepEqual(ids, ifcTeile(raumIfc(p, raum)).alle.map(e => e.w[0]).filter(x => ids.includes(x)));
    for (const e of alle) for (const s of e.w) for (const [n] of s.replace(/'[^']*'/g, '').matchAll(/#\d+/g)) assert.ok(t.has(n), `${e.id} zeigt auf ${n}`);
    assert.ok(!/NaN|undefined|Infinity/.test(text));
  }
  assert.match(ifcKennung('x'), /^[0-3][0-9A-Za-z_$]{21}$/);
});

test('CAD: keine Preise, Kosten oder Notizen in DXF und IFC', () => {
  const p = structuredClone(beispiel('kaltgang'));
  p.notiz = 'GEHEIM1'; p.raeume[0].notiz = 'GEHEIM2'; p.schraenke[0].notiz = 'GEHEIM3'; p.schraenke[0].bestueckung[0].notiz = 'GEHEIM4';
  p.angebot.artikel = { B50820123605: { preis: 123456, kosten: 98765 } };
  const q = ohneInternes(p);
  for (const t of [raumIfc(q, q.raeume[0]), new TextDecoder().decode(grundrissDxf(q, q.raeume[0])), new TextDecoder().decode(ansichtenDxf(q, q.raeume[0]))]) assert.doesNotMatch(t, /GEHEIM|98765|123456|Preis/);
});

/* ---------- STEP, GLB, USDZ ---------- */
/** STEP-Text → Kästen je Baugruppe: Eckpunkte aller Körper in ihrer Lage, dazu fn(name, [x, y, z]) */
function stepPunkte(text, fn) {
  const zeilen = new Map();
  for (const [, nr, inhalt] of text.matchAll(/^#(\d+)=(.*);$/gm)) zeilen.set(nr, inhalt);
  const refs = t => [...t.matchAll(/#(\d+)/g)].map(m => m[1]);
  const zahlen = nr => zeilen.get(nr).match(/\(([-\d.,E+]+)\)/)[1].split(',').map(Number);
  const kreuz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const achse = nr => {
    const [o, z, x] = refs(zeilen.get(nr)).map(zahlen);
    const y = kreuz(z, x);
    return q => [0, 1, 2].map(i => o[i] + x[i] * q[0] + y[i] * q[1] + z[i] * q[2]);
  };
  const ecken = new Map();
  const eckenVon = rep => {
    if (ecken.has(rep)) return ecken.get(rep);
    const [aus, da, offen] = [[], new Set(), [rep]];
    while (offen.length) {
      const nr = offen.pop();
      if (da.has(nr)) continue;
      da.add(nr);
      const t = zeilen.get(nr);
      if (t.startsWith('VERTEX_POINT')) aus.push(zahlen(refs(t)[0]));
      else offen.push(...refs(t));
    }
    ecken.set(rep, aus);
    return aus;
  };
  // Produktdefinition → Name und Form
  const name = new Map();
  const form = new Map();
  const defVonForm = new Map();
  for (const [nr, t] of zeilen) {
    if (t.startsWith('PRODUCT_DEFINITION(')) name.set(nr, zeilen.get(refs(zeilen.get(refs(t)[0])).at(-1)).match(/^PRODUCT\('(.*?)','/)[1]);
    if (t.startsWith('PRODUCT_DEFINITION_SHAPE(')) defVonForm.set(nr, refs(t)[0]);
  }
  for (const t of zeilen.values()) if (t.startsWith('SHAPE_DEFINITION_REPRESENTATION(')) form.set(defVonForm.get(refs(t)[0]), refs(t)[1]);
  const vorkommen = [];
  for (const [nr, t] of zeilen) if (t.startsWith('NEXT_ASSEMBLY')) vorkommen.push([nr, ...refs(t)]);
  const umrechnung = new Map();
  for (const t of zeilen.values()) if (t.startsWith('CONTEXT_DEPENDENT')) {
    const [beziehung, f] = refs(t);
    umrechnung.set(defVonForm.get(f), refs(zeilen.get(refs(zeilen.get(beziehung))[2]))[1]);
  }
  const kinder = new Set(vorkommen.map(v => v[2]));
  const oben = [...new Set(vorkommen.map(v => v[1]))].filter(d => !kinder.has(d));
  assert.equal(oben.length, 1, 'eine oberste Baugruppe');
  for (const [nr, eltern, kind] of vorkommen) {
    if (eltern === oben[0]) continue;
    const lage = achse(umrechnung.get(nr));
    for (const q of eckenVon(form.get(kind))) fn(name.get(eltern), lage(q));
  }
  return { gruppen: vorkommen.filter(v => v[1] === oben[0]).map(v => name.get(v[2])), teile: vorkommen.filter(v => v[1] !== oben[0]).length };
}

test('STEP: jeder Schrank eine Baugruppe, Lage, Drehung und Maße wie im Projekt', async () => {
  const { stepVorbereiten, stepSchreiben } = await import('../planer/kern/ausgabe/step.js');
  const { stepLaden } = await import('../werkzeug/bau/koerper.js');
  const { ausOrdner } = await import('../werkzeug/koerper-datei.mjs');
  const { dinge, dingName } = await import('../planer/kern/ausgabe/dinge.js');
  for (const p of [beispiel('kaltgang'), buntesProjekt()]) {
    const raum = p.raeume[0];
    const v = stepVorbereiten(p, raum);
    await stepLaden(v.koerper, ausOrdner(new URL('../werkzeug/bau', import.meta.url).pathname));
    const text = stepSchreiben(raum, v);
    const l = dinge(p, raum).filter(d => ['schrank', 'kuehler'].includes(d.art));
    const kasten = new Map();
    const { gruppen, teile } = stepPunkte(text, (name, [X, Y, Z]) => {
      const d = l.find(q => dingName(q) === name);
      if (!d) return;
      // zurück in die Koordinaten des Schranks: u nach rechts, v nach vorn
      const w = d.dreh * Math.PI / 180;
      const [dx, dz] = [X - raum.breite / 2 - d.x, raum.tiefe / 2 - Y - d.z];
      const q = [dx * Math.cos(w) - dz * Math.sin(w), dx * Math.sin(w) + dz * Math.cos(w), Z - d.y];
      const k = kasten.get(name) || [Infinity, -Infinity, Infinity, -Infinity, -Infinity];
      kasten.set(name, [Math.min(k[0], q[0]), Math.max(k[1], q[0]), Math.min(k[2], q[1]), Math.max(k[3], q[1]), Math.max(k[4], q[2])]);
    });
    assert.equal(teile, v.gruppen.length, 'kein Teil geht verloren');
    assert.equal(new Set(gruppen).size, gruppen.length);
    for (const d of l) {
      const k = kasten.get(dingName(d));
      assert.ok(k, `${dingName(d)} fehlt`);
      nah(k[0], -d.breite / 2, 4, `${dingName(d)} links`);
      nah(k[1], d.breite / 2, 4, `${dingName(d)} rechts`);
      // Griffe und Scharniere stehen vorn und hinten bis 20 mm vor
      assert.ok(k[2] <= -d.tiefe / 2 + 4 && k[2] >= -d.tiefe / 2 - 20, `${dingName(d)} hinten ${k[2]}`);
      assert.ok(k[3] >= d.tiefe / 2 - 4 && k[3] <= d.tiefe / 2 + 20, `${dingName(d)} vorn ${k[3]}`);
      assert.ok(k[4] >= d.hoehe - 4, `${dingName(d)} oben ${k[4]}`);
    }
  }
});

test('STEP: passt der Aufbau nicht, bleibt die Datei unverändert', async () => {
  const { ordnen } = await import('../planer/kern/ausgabe/step.js');
  const text = "ISO-10303-21;\nHEADER;\nENDSEC;\nDATA;\n#1=NEXT_ASSEMBLY_USAGE_OCCURRENCE('1','x','',#2,#3,$);\nENDSEC;\nEND-ISO-10303-21;\n";
  assert.equal(ordnen(text, ['A']), text);
  assert.equal(ordnen(text, []), text);
});

test('Netz: gleiche Punkte fallen zusammen, Kleinteile entfallen, Maße bleiben', async () => {
  const { netzSparen, lochkachel } = await import('../planer/kern/ausgabe/netz.js');
  // Zwei getrennte Quadrate (1 m und 1 cm) aus je zwei Dreiecken ohne gemeinsame Punkte
  const quadrat = (x, s) => [[x, 0, 0], [x + s, 0, 0], [x + s, s, 0], [x, 0, 0], [x + s, s, 0], [x, s, 0]].flat();
  const position = Float32Array.from([...quadrat(0, 1), ...quadrat(2, 0.01)]);
  const normal = Float32Array.from({ length: 36 }, (_, i) => (i % 3 === 2 ? 1 : 0));
  const alles = netzSparen({ position, normal });
  assert.equal(alles.position.length / 3, 8);
  assert.equal(alles.index.length, 12);
  const gross = netzSparen({ position, normal }, { klein: 0.05 });
  assert.equal(gross.position.length / 3, 4);
  assert.deepEqual([Math.max(...gross.position), gross.index.length], [1, 6]);
  assert.equal(netzSparen({ position: position.slice(18), normal: normal.slice(18) }, { klein: 0.05 }), null);
  // Lochbild: Abstand aller Nachbarn in der Kachel = Teilung
  const k = lochkachel({ loch: 6, teilung: 7 });
  for (const [x, y] of k.loecher.slice(1)) nah(Math.hypot(x, y), 7, 1e-9);
});

test('USDZ: jede Datei beginnt an einer durch 64 teilbaren Stelle, falsche Typen sind berichtigt', async () => {
  const { usdzPacken, usdzRichten } = await import('../planer/kern/ausgabe/usdz.js');
  const { strFromU8, strToU8, unzipSync } = await import('../app/vendor/three/examples/jsm/libs/fflate.module.js');
  const roh = usdzPacken({ 'model.usda': strToU8('token inputs:varname = "st"\ntoken inputs:in.connect = <x>'), ...Object.fromEntries(Array.from({ length: 70 }, (_, i) => [`t/${'n'.repeat(i)}.usda`, new Uint8Array(i * 3 + 1)])) });
  const b = usdzRichten(roh);
  const sicht = new DataView(b.buffer, b.byteOffset);
  let [ort, zahl] = [0, 0];
  while (sicht.getUint32(ort, true) === 0x04034b50) {
    const daten = ort + 30 + sicht.getUint16(ort + 26, true) + sicht.getUint16(ort + 28, true);
    assert.equal(daten % 64, 0);
    assert.equal(sicht.getUint16(ort + 8, true), 0, 'ohne Kompression');
    ort = daten + sicht.getUint32(ort + 18, true);
    zahl++;
  }
  assert.equal(zahl, 71);
  assert.equal(strFromU8(unzipSync(b)['model.usda']), 'string inputs:varname = "st"\nfloat2 inputs:in.connect = <x>');
});

test('Film: Rundflug zeigt immer den ganzen Raum, der Rundgang stößt nirgends an', async () => {
  const { rundflug, gehfilm } = await import('../planer/kern/ausgabe/film.js');
  const { hindernisse, abstand } = await import('../planer/kern/zeigen/weg.js');
  for (const p of alleProjekte()) {
    const raum = p.raeume[0];
    for (const seiten of [16 / 9, 1, 9 / 16]) {
      const f = rundflug(raum, { seiten });
      for (let t = 0; t <= f.dauer; t += f.dauer / 60) {
        const { von, nach, fov } = f.stand(t);
        const vor = nach.map((v, i) => v - von[i]);
        const l = Math.hypot(...vor);
        const z = vor.map(v => v / l);
        const r = [-z[2], 0, z[0]].map(v => v / Math.hypot(z[0], z[2]));
        const o = [r[1] * z[2] - r[2] * z[1], r[2] * z[0] - r[0] * z[2], r[0] * z[1] - r[1] * z[0]];
        const mal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
        const th = Math.tan(fov * Math.PI / 360);
        for (const x of [-1, 1]) for (const y of [0, 1]) for (const q of [-1, 1]) {
          const e = [x * raum.breite / 2000 - von[0], y * raum.hoehe / 1000 - von[1], q * raum.tiefe / 2000 - von[2]];
          const tief = mal(e, z);
          assert.ok(tief > 0 && Math.abs(mal(e, r)) <= tief * th * seiten && Math.abs(mal(e, o)) <= tief * th * 1.02, `${raum.name}: Ecke fehlt bei ${t.toFixed(1)} s`);
        }
      }
      const [a, b] = [f.stand(0), f.stand(f.dauer)];
      a.von.forEach((v, i) => nah(v, b.von[i], 1e-6));
    }
    const g = gehfilm(p, raum);
    if (!g) continue;
    assert.ok(g.dauer > 5 && g.dauer < 200, `${raum.name}: ${g.dauer} s`);
    const h = hindernisse(p, raum);
    let alt = g.stand(0);
    for (let t = 0; t <= g.dauer; t += 0.05) {
      const s = g.stand(t);
      assert.ok(abstand(h, s.von[0], s.von[2]) >= 0.2, `${raum.name}: zu nah bei ${t.toFixed(1)} s`);
      assert.ok(Math.hypot(s.von[0] - alt.von[0], s.von[2] - alt.von[2]) < 0.12, 'kein Sprung');
      assert.ok(Math.hypot(s.nach[0] - s.von[0] - alt.nach[0] + alt.von[0], s.nach[2] - s.von[2] - alt.nach[2] + alt.von[2]) < 0.16, 'kein Reißen beim Drehen');
      alt = s;
    }
  }
});

test('Dateien: alles aus der Karte ohne Preise, Kosten und Notizen, gültige Namen', async () => {
  const { GRUPPEN } = await import('../planer/seite/ausgabe/dateien.js');
  const roh = structuredClone(beispiel('kaltgang'));
  roh.notiz = 'GEHEIM1'; roh.raeume[0].notiz = 'GEHEIM2'; roh.schraenke[0].notiz = 'GEHEIM3'; roh.schraenke[0].bestueckung[0].notiz = 'GEHEIM4';
  // Jeder Artikel der Stückliste bekommt Preis und Kosten, sonst prüft der Test nichts
  const { raumPosten } = await import('../planer/kern/stueckliste.js');
  const nummern = raumPosten(roh, roh.raeume[0]).filter(x => x.sap).map(x => x.key);
  assert.ok(nummern.length > 5);
  roh.angebot.artikel = Object.fromEntries(nummern.map(a => [a, { preis: 123456, kosten: 98765 }]));
  const p = ohneInternes(roh);
  const ctx = { signal: new AbortController().signal, weiter: async () => {} };
  // Diese brauchen Browser oder 3D-Szene und sind einzeln geprüft
  const nurBrowser = ['step', 'glb', 'usdz', 'ansichten'];
  let zahl = 0;
  for (const d of GRUPPEN.flatMap(g => g.dateien)) {
    assert.ok(d.name && d.text && d.format && (d.oeffnen || d.machen), d.id);
    assert.doesNotMatch(d.name + d.text, /–|—/);
    if (!d.machen || nurBrowser.includes(d.id)) continue;
    assert.ok(!d.wenn || d.wenn(p, p.raeume[0]), d.id);
    const { inhalt, name, typ } = await d.machen(p, p.raeume[0], ctx);
    assert.match(name, /^[\w-]+\.[a-z]+$/);
    assert.ok(typ);
    const teile = d.id === 'stueckliste' ? Object.entries(unzipSync(new Uint8Array(await new Blob([inhalt]).arrayBuffer()))).filter(([n]) => !n.endsWith('styles.xml')).map(([, q]) => strFromU8(q)) : [typeof inhalt === 'string' ? inhalt : new TextDecoder().decode(inhalt)];
    // styles.xml der Tabelle enthält das Zahlenformat für Euro, aber keine Werte
    for (const t of teile) {
      assert.ok(t.length > 50, d.id);
      assert.doesNotMatch(t, /GEHEIM|98765|123456|123\.456|€|Preis|Marge|Kosten/, d.id);
    }
    zahl++;
  }
  assert.equal(zahl, 8);
});
