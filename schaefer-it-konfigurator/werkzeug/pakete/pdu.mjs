/* Definition der Steckdosenleisten. Quellen: Power-Katalog S. 14–39, Datenblätter iFlex und xFlex */
import { wahl, mm, regelnAus, position, einzel, kopf } from './hilfen.mjs';
import { PDU_ARTEN } from '../bau/pdu-arten.js';
import { XFLEX, xflexLaenge } from '../bau/pdu-produkt.js';
export const FARBEN = [['schwarz', 'Schwarz (RAL 9005)', 'Standard'], ['blau', 'Blau', 'Speisung kennzeichnen'], ['rot', 'Rot'], ['gelb', 'Gelb'], ['gruen', 'Grün'], ['orange', 'Orange']];
const EIN = [['c20', 'IEC 60320 C20', '230 V, 16 A'], ['cee1', 'IEC 60309 1ph/N/PE 6h', '230 V, 16 A'], ['cee1gross', 'IEC 60309 1ph/N/PE 6h', '230 V, 32 A'], ['cee3', 'IEC 60309 3ph/N/PE 6h', '230/400 V, 3 × 16 A'], ['cee3gross', 'IEC 60309 3ph/N/PE 6h', '230/400 V, 3 × 32 A']];
const dosen = a => `${a.c13}-${a.c19}-${a.schuko}`, dName = d => { const [c, e, s] = d.split('-'); return [c > 0 && `${c} × C13`, e > 0 && `${e} × C19`, s > 0 && `${s} × Schutzkontakt`].filter(Boolean).join(', '); };
const gruppen = [{ id: 'typ', name: 'Ausführung' }, { id: 'strom', name: 'Anschluss und Steckdosen' }, { id: 'optik', name: 'Farbe und Zubehör' }];
export function iflex() {
  const arten = Object.values(PDU_ARTEN), ds = [...new Set(arten.map(dosen))].sort((a, b) => b.split('-')[0] - a.split('-')[0]);
  const chars = [wahl('art', 'Funktion', 'typ', 'eingang', [['basic', 'Basic', 'ohne Messung'], ['eingang', 'Messung am Eingang', 'Smart, Web-Oberfläche'], ['ausgang', 'Messung am Ein- und Ausgang', 'Smart, je Steckdose'], ['schalten', 'Eingangsmessung, schaltbar', 'Smart, Steckdosen schaltbar'], ['alles', 'Alles: messen und schalten', 'Smart, je Steckdose']]), wahl('rcm', 'Differenzstrommessung', 'typ', 'nein', [['nein', 'ohne'], ['ja', 'mit RCM Typ B']]),
    wahl('eingang', 'Einspeisung', 'strom', 'cee3', EIN), wahl('dosen', 'Steckdosen', 'strom', '36-6-0', ds.map(d => [d, dName(d)])), wahl('farbe', 'Gehäusefarbe', 'optik', 'schwarz', FARBEN), wahl('ueberspannung', 'Überspannungsschutz Typ 3', 'optik', 'nein', [['nein', 'ohne'], ['ja', 'mit Schutzmodul', 'im Betrieb tauschbar']]), wahl('winkel', 'Montage', 'optik', 'ohne', [['ohne', 'ohne Winkel'], ['einfach', 'Winkel für 1 PDU'], ['doppelt', 'Winkel für 2 PDUs']]), wahl('sensor', 'Temperatur- und Feuchtesensor', 'optik', 'nein', [['nein', 'ohne'], ['ja', 'mit Sensor']])];
  const rows = arten.map(a => ({ v: { art: a.art, rcm: a.rcm ? 'ja' : 'nein', eingang: a.eingang, dosen: dosen(a) }, sap: a.nr, text: `iFlex Rack PDU, ${dName(dosen(a))}, Länge ${mm(a.L)}`, price: null }));
  return kopf({ name: 'iFlex Rack PDU', category: 'Stromverteilung', tagline: '53 Ausführungen von Basic bis Smart, bis 3 × 32 A', start: {}, groups: gruppen, characteristics: chars,
    rules: [...regelnAus(chars, rows.map(r => r.v), ['art', 'rcm', 'eingang', 'dosen']), { when: [{ c: 'art', in: ['basic'] }], then: { c: 'sensor', only: ['nein'] }, message: 'Der Sensor braucht den RJ12-Anschluss einer Smart PDU.' }, { when: [{ c: 'dosen', in: ['12-0-0'] }], then: { c: 'winkel', only: ['ohne'] }, message: 'Diese PDU sitzt waagerecht in der 19-Zoll-Ebene, die Winkel sind schon dabei.' }, { when: [{ c: 'dosen', in: ['12-0-0'] }], then: { c: 'ueberspannung', only: ['nein'] }, message: 'Mit Schutzmodul gibt es für die waagerechte PDU keine veröffentlichte Länge. Bitte anfragen.' }],
    numbering: { prefix: 'IFLEX' }, positions: [{ id: 'grund', role: 'main', name: 'iFlex Rack PDU', group: 'Grundartikel', qty: 1, keys: ['art', 'rcm', 'eingang', 'dosen'], rows }, position('winkel', 'IS-1 Montageset {winkel.name}', ['winkel'], [{ v: { winkel: 'einfach' }, sap: '7782740' }, { v: { winkel: 'doppelt' }, sap: '7782840' }], { group: 'Zubehör', when: [{ c: 'winkel', notIn: ['ohne'] }] }),
      // Die Artikelnummern gelten für schwarze Gehäuse (Typ „_BK“) ohne Schutzmodul (Power-Katalog S. 22 bis 27)
      einzel('sonderfarbe', 'Sonderausführung auf Anfrage: Gehäuse {farbe.name}', '', [{ c: 'farbe', notIn: ['schwarz'] }], { group: 'Sonderausführung', missing: 'ignore' }),
      einzel('sonderschutz', 'Sonderausführung auf Anfrage: Überspannungsschutz Typ 3 eingebaut, Gehäuse wird länger', '', [{ c: 'ueberspannung', in: ['ja'] }], { group: 'Sonderausführung', missing: 'ignore' }),
      einzel('sensor', 'Temperatur- und Feuchtesensor für Smart PDU', '7869999', [{ c: 'sensor', in: ['ja'] }], { group: 'Zubehör' })] });
}
/** Regeln für die Grenzen der xFlex: Zahl der Steckdosen je Funktion und Länge des Gehäuses. Je Einspeisung, Funktion und Schutzmodul die höchste erlaubte Zahl der Schutzkontaktdosen, danach der C19 */
function xflexGrenzen(chars) {
  const char = id => chars.find(c => c.id === id);
  const stufen = id => { const c = char(id); return Array.from({ length: (c.max - c.min) / c.step + 1 }, (_, i) => c.min + i * c.step); };
  const passt = w => w.c13 + w.c19 + w.schuko <= XFLEX.dosen[w.art] && xflexLaenge(w) <= XFLEX.max;
  const regeln = new Map();
  for (const { id: art } of char('art').values) for (const { id: eingang } of char('eingang').values) for (const { id: ueberspannung } of char('ueberspannung').values) {
    const w = { art, eingang, ueberspannung };
    const dazu = (when, c, max) => {
      const k = JSON.stringify([when, c, max]);
      if (!regeln.has(k)) regeln.set(k, { when, c, max, arten: [] });
      regeln.get(k).arten.push(w);
    };
    for (const c13 of stufen('c13')) {
      const c19Max = Math.max(...stufen('c19').filter(c19 => passt({ ...w, c13, c19, schuko: 0 })));
      if (c19Max < char('c19').max) dazu({ c13 }, 'c19', c19Max);
      for (const c19 of stufen('c19').filter(x => x <= c19Max)) {
        const m = Math.max(...stufen('schuko').filter(schuko => passt({ ...w, c13, c19, schuko })));
        if (m < char('schuko').max) dazu({ c13, c19 }, 'schuko', m);
      }
    }
  }
  // Ausführungen mit derselben Grenze in eine Regel fassen: gleiche Funktionen und Schutzmodule je Einspeisung
  return [...regeln.values()].flatMap(({ when, c, max, arten }) => {
    const nachEingang = new Map();
    for (const a of arten) { const k = `${a.eingang}|${a.ueberspannung}`; nachEingang.set(k, [...(nachEingang.get(k) || []), a.art]); }
    const nachArt = new Map();
    for (const [k, l] of nachEingang) { const q = `${l.join()}|${k.split('|')[1]}`; nachArt.set(q, [...(nachArt.get(q) || []), k.split('|')[0]]); }
    return [...nachArt].map(([q, eingaenge]) => {
      const [l, ueberspannung] = q.split('|');
      const genau = Object.entries(when).map(([m, z]) => ({ c: m, min: z, max: z }));
      return { when: [{ c: 'art', in: l.split(',') }, { c: 'eingang', in: eingaenge }, { c: 'ueberspannung', in: [ueberspannung] }, ...genau], then: { c, max }, message: 'So viele Steckdosen passen nicht: Das Gehäuse ist höchstens 2.400 mm lang, mit Messung oder Schaltung je Ausgang sind es höchstens 60 Steckdosen.' };
    });
  });
}
export function xflex() {
  const dosenWahl = (id, name, max, step, start) => ({ id, name, group: 'strom', type: 'quantity', min: 0, max, step, default: start, unit: 'Stück' });
  const chars = [
    wahl('art', 'Funktion', 'typ', 'eingang', [['basic', 'Basic', 'ohne Überwachung'], ['eingang', 'Input Metered', 'Messung je Phase'], ['ausgang', 'Output Metered', 'Messung je Phase und Ausgang'], ['schalten', 'Switched', 'Schalten je Ausgang'], ['alles', 'Managed', 'messen und schalten je Ausgang']]),
    wahl('tiefe', 'Gehäusetiefe', 'typ', '52', [['52', '52,5 mm'], ['105', '105 mm']]),
    wahl('eingang', 'Einspeisung', 'strom', 'cee3', EIN),
    dosenWahl('c13', 'Steckdosen C13', 48, 6, 24),
    dosenWahl('c19', 'Steckdosen C19', 12, 3, 6),
    dosenWahl('schuko', 'Steckdosen CEE 7/3', 12, 3, 0),
    wahl('farbe', 'Gehäusefarbe', 'optik', 'blau', [...FARBEN.map(([a, n]) => [a, n.replace(' (RAL 9005)', '')]), ['silber', 'Silber']]),
    wahl('rcm', 'Differenzstrommessung', 'optik', 'nein', [['nein', 'ohne'], ['ja', 'mit RCM Typ B']]),
    wahl('ueberspannung', 'Überspannungsschutz Typ 3', 'optik', 'nein', [['nein', 'ohne'], ['ja', 'mit Schutzmodul', 'im Betrieb tauschbar']]),
  ];
  const text = 'xFlex Rack PDU {art.name}, {eingang.zusatz}, {c13} × C13, {c19} × C19, {schuko} × CEE 7/3, Tiefe {tiefe.name}, {farbe.name}';
  const dazu = (id, name, c) => einzel(id, name, '', [{ c, in: ['ja'] }], { group: 'Ausstattung', missing: 'ignore' });
  return kopf({
    name: 'xFlex Rack PDU', category: 'Stromverteilung', tagline: 'Frei bestückbar, mit Kommunikationsmodul und LED-Ring', start: {}, groups: gruppen, characteristics: chars,
    rules: [
      { when: [{ c: 'c13', max: 0 }, { c: 'c19', max: 0 }], then: { c: 'schuko', min: 3 }, message: 'Mindestens drei Steckdosen werden gebraucht.' },
      { when: [{ c: 'art', in: ['basic'] }], then: { c: 'rcm', only: ['nein'] }, message: 'Die Differenzstrommessung braucht ein Kommunikationsmodul.' },
      ...xflexGrenzen(chars),
    ],
    numbering: { prefix: 'XFLEX' },
    positions: [
      { id: 'grund', role: 'main', name: text, text, group: 'Grundartikel', qty: 1, keys: [], rows: [] },
      dazu('rcm', 'Differenzstrommessung RCM Typ B, eingebaut', 'rcm'),
      dazu('schutz', 'Überspannungsschutz Typ 3, eingebaut', 'ueberspannung'),
    ],
  });
}
