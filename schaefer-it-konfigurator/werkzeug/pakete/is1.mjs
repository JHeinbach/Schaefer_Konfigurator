/* Gemeinsame Definition der vier IS-1 Schränke. Quellen: Gesamtkatalog S. 14–21, Rack-Katalog S. 24–36 und S. 78–86, Power-Katalog S. 24–27, Security-Katalog (Griffe) */
import fs from 'node:fs';
import { wahl, menge, mm, FARBE, regelnAus, position, einzel, kopf } from './hilfen.mjs';
import { PDU_ARTEN } from '../bau/pdu-arten.js';
const ZEILEN = fs.readFileSync(new URL('./tabellen/is1.txt', import.meta.url), 'utf8').trim().split('\n').slice(1).map(z => z.split('|'));
// Sockel: Breite × Tiefe → H 100 belüftet, H 100 geschlossen, H 200 belüftet, H 200 geschlossen (jeweils 7035 / 9005)
const SOCKEL = `600|600|506721000 506721050|506723000 506723050|506966200 506966250|506966300 506966350
600|800|506722000 506722050|506724000 506724050|506968200 506968250|506968300 506968350
600|900|506726000 506726050|506725000 506725050|506969200 506969250|506969300 506969350
600|1000|506722500 506722550|506723500 506723550|506961200 506961250|506961300 506961350
600|1200|506728500 506728550|506727500 506727550|506962200 506962250|506962300 506962350
700|1000|506522500 506522550|506523500 506523550|506971200 506971250|506971300 506971350
700|1200|506521500 506521550|506524500 506524550|506972200 506972250|506972300 506972350
800|800|506922000 506922050|506924000 506924050|506922200 506922250|506924200 506924250
800|900|506926000 506926050|506925000 506925050|506926200 506926250|506925200 506925250
800|1000|506922500 506922550|506923500 506923550|506928200 506928260|506923200 506923250
800|1200|506921500 506921550|506924500 506924550|506921200 506921250|506927200 506927260`.split('\n').map(z => z.split('|'));
const BODEN = `600|600|507006060|509606000
600|800|507006080|509608000
600|900|507006090|509609000
600|1000|507006100|509601000
600|1200|507006120|509601200
700|1000|507007100|507601000
700|1200|507007120|507601200
800|800|507008080|508808000
800|900|507008090|508809000
800|1000|507008100|508801000
800|1200|507008120|508801200`.split('\n').map(z => z.split('|'));
const SCHOTT = [['600', '2000', '506602000'], ['600', '2200', '506602200'], ['700', '2000', '507702000'], ['700', '2200', '507702200'], ['800', '2000', '506802000'], ['800', '2200', '506802200']];
const plus50 = nr => String(Number(nr) + 50);
const beide = (v, nr, nr2 = plus50(nr)) => [{ v: { ...v, farbe: '7035' }, sap: nr }, { v: { ...v, farbe: '9005' }, sap: nr2 }];
const PDUS = ['7860100', '7860112', '7860124', '7860202', '7860206', '7860208', '7860226', '7860228', '7860306'];
const NAME = { basic: 'Basic', eingang: 'Smart, Messung am Eingang', schalten: 'Smart, schaltbar', alles: 'Smart, Messung und schaltbar', ausgang: 'Smart, Messung je Ausgang' };
export const pduName = a => `${NAME[a.art]}${a.rcm ? ' mit RCM' : ''}`;
export const pduZusatz = a => [a.c13 && `${a.c13} × C13`, a.c19 && `${a.c19} × C19`, a.schuko && `${a.schuko} × Schutzkontakt`, { c20: '16 A', cee1: '16 A', cee1gross: '32 A', cee3: '3 × 16 A', cee3gross: '3 × 32 A' }[a.eingang], mm(a.L)].filter(Boolean).join(', ');

/** p: { produkte: ['server'], id, name, tagline, start, sockelDabei (0 | 100), sockelArt ('' | 'zu'), rest } */
export function is1Def(p) {
  const zl = ZEILEN.filter(z => p.produkte.includes(z[0])), colo = p.produkte[0] === 'colo', luft = p.produkte.includes('netzluft'), S0 = p.sockelDabei || 0;
  const da = i => [...new Set(zl.map(z => z[i]))].sort((a, b) => a - b), HE = h => ({ 1200: 25, 2000: 43, 2200: 47 })[h - S0];
  const chars = [
    wahl('breite', 'Breite', 'masse', p.start.breite, da(2).map(v => [v, mm(v)])),
    wahl('hoehe', 'Höhe', 'masse', p.start.hoehe, da(3).map(v => [v, S0 ? `${mm(v - S0)} + Sockel` : mm(v), colo ? '' : `${HE(v)} HE`])),
    wahl('tiefe', 'Tiefe', 'masse', p.start.tiefe, da(4).map(v => [v, mm(v)])),
    FARBE(p.start.farbe),
    colo ? wahl('abteile', 'Abteile', 'verkleidung', '2', [['2', '2 Abteile', '20 bis 23 HE je Abteil'], ['3', '3 Abteile', '13 bis 15 HE je Abteil']]) : da(1).length > 1 ? wahl('tueren', 'Türen', 'verkleidung', '1', [['1', 'einflüglig'], ['2', 'geteilt, zweiflüglig']]) : null,
    luft ? wahl('belueftung', 'Belüftung', 'verkleidung', 'ohne', [['ohne', 'ohne Lüfter'], ['aktiv', '2 Aktivlüfter im Dach']]) : null,
    da(7).length > 1 ? wahl('seiten', 'Seitenwände', 'verkleidung', 'ja', [['ja', 'mit Seitenwänden'], ['nein', 'ohne, zum Anreihen']]) : null,
    wahl('schloss', 'Griff', 'verkleidung', 'griff', [['griff', 'Schwenkhebelgriff', 'Profilhalbzylinder 30/10, EK333'], ['funk', 'e-lock Griff, Funk', 'RFID im Griff'], ['kabel', 'e-lock Griff, verkabelt', 'RFID im Griff'], ['allein', 'e-lock Griff, stand-alone', 'RFID im Griff']]),
    p.sockelArt === 'zu' ? wahl('sockel', 'Sockel', 'unterbau', '100-zu', [['100-zu', 'H 100 geschlossen', 'im Lieferumfang']]) : wahl('sockel', 'Sockel', 'unterbau', S0 ? '100-luft' : '0', S0 ? [['100-luft', 'H 100 belüftet', 'im Lieferumfang'], ['200-luft', 'H 200 belüftet'], ['200-zu', 'H 200 geschlossen']] : [['0', 'ohne Sockel'], ['100-luft', 'H 100 belüftet'], ['100-zu', 'H 100 geschlossen'], ['200-luft', 'H 200 belüftet'], ['200-zu', 'H 200 geschlossen']]),
    S0 ? null : wahl('stand', 'Aufstellung', 'unterbau', 'fuesse', [['fuesse', 'Nivellierfüße', 'im Lieferumfang'], ['rollen', 'Lenkrollen', '300 kg je Rack']]),
    p.boden === false ? null : wahl('boden', 'Bodenmodul', 'unterbau', 'ohne', [['ohne', 'offener Bodenrahmen'], ['kabel', 'mit Kabeleinführung', 'Bürstenleiste'], ['zu', 'geschlossen']]),
    p.luefter === false ? null : wahl('luefter', 'Aktivlüfter im Dach', 'unterbau', '0', [['0', luft ? 'keine weiteren' : 'keine'], ['1', '1 Modul, 2 Lüfter'], ['2', '2 Module, 4 Lüfter'], ...(luft ? [] : [['3', '3 Module, 6 Lüfter']])]),
    colo || p.schott === false ? null : wahl('schottung', 'Schottset', 'kabel', 'nein', [['nein', 'ohne'], ['ja', 'mit Schottblenden', 'trennt Warm- und Kaltbereich']]),
    colo ? null : wahl('kabel', 'Kabelführung', 'kabel', 'ohne', [['ohne', 'ohne'], ['manager', 'Kabelmanager vertikal', '90 × 112 mm, L-Finger je HE'], ['rinne', 'Kabelrinne hinten', 'Breite 100 mm']]),
    colo ? null : wahl('pdus', 'iFlex Rack PDU', 'kabel', '0', [['0', 'ohne'], ['1', '1 PDU'], ['2', '2 PDUs, Feed A und B']]),
    colo ? null : wahl('pduart', 'PDU-Typ', 'kabel', '7860206', PDUS.map(nr => { const a = PDU_ARTEN[nr]; return [nr, pduName(a), pduZusatz(a)]; }), { showIf: [{ c: 'pdus', notIn: ['0'] }] }),
    menge('rangier', 'Rangierpanel 1 HE', 'innen', 6), wahl('rangierart', 'Rangierbügel', 'innen', 'kunststoff', [['kunststoff', 'Kunststoff, 56 mm'], ['stahl1', 'gekantet, 70 mm'], ['chrom75', 'Stahl verchromt, 75 mm'], ['chrom110', 'Stahl doppelt, 110 mm']], { showIf: [{ c: 'rangier', min: 1 }] }),
    menge('buerstenblenden', 'Kabeleinführblende 1 HE', 'innen', 6, 0, { step: 2 }), menge('fachboeden', 'Fachboden fest 1 HE', 'innen', 4), menge('auszugboeden', 'Fachboden Vollauszug', 'innen', 3),
    wahl('schublade', 'Dokumentenschublade', 'innen', 'ohne', [['ohne', 'ohne'], ['1', '1 HE'], ['2', '2 HE']]), menge('blenden', 'Blindblende 1 HE', 'innen', 20, 0, { step: 10 }), wahl('leuchte', 'LED-Innenleuchte', 'innen', 'nein', [['nein', 'ohne'], ['ja', 'mit Leuchte', '7,2 W, 945 lm']]),
  ].filter(Boolean), hat = id => chars.some(c => c.id === id);
  const rows = zl.flatMap(z => [['7035', z[8]], ['9005', z[9]]].map(([farbe, sap]) => ({ sap, v: { breite: z[2], hoehe: z[3], tiefe: z[4], ...(hat('tueren') ? { tueren: z[1] } : {}), ...(colo ? { abteile: z[1] } : {}), ...(luft ? { belueftung: z[0] === 'netzluft' ? 'aktiv' : 'ohne' } : {}), ...(hat('seiten') ? { seiten: z[7] } : {}), farbe } }))), keys = Object.keys(rows[0].v);
  const kombi = f => rows.some(r => f(r.v)), rules = regelnAus(chars, rows.map(r => r.v), ['breite', 'hoehe', 'tiefe', 'tueren', 'abteile', 'belueftung', 'seiten'].filter(hat)), hKlein = String(1200 + S0), r = (when, then, message) => rules.push({ when, then, message });
  if (hat('stand')) r([{ c: 'sockel', notIn: ['0'] }], { c: 'stand', not: ['rollen'] }, 'Lenkrollen sind nicht zusammen mit einem Sockel möglich.');
  if (hat('luefter')) { if (kombi(v => v.tiefe === '600')) r([{ c: 'tiefe', in: ['600'] }], { c: 'luefter', only: ['0', '1'] }, 'Bei 600 mm Tiefe ist im Dach nur Platz für ein weiteres Lüftermodul.'); if (luft) r([{ c: 'belueftung', in: ['aktiv'] }], { c: 'luefter', not: ['2'] }, 'Das Dach nimmt höchstens 6 Lüfter auf, bei Tiefe 600 höchstens 4. Zwei sind schon eingebaut.'); }
  if (hat('schottung') && kombi(v => v.hoehe === hKlein)) r([{ c: 'hoehe', in: [hKlein] }], { c: 'schottung', only: ['nein'] }, 'Schottsets gibt es für die Höhen 2.000 und 2.200 mm.');
  if (hat('kabel')) { if (kombi(v => v.breite === '600')) r([{ c: 'breite', in: ['600'] }], { c: 'kabel', not: ['manager'] }, 'Der vertikale Kabelmanager passt nur in 700 und 800 mm breite Racks.'); if (kombi(v => v.hoehe === hKlein)) r([{ c: 'hoehe', in: [hKlein] }], { c: 'kabel', only: ['ohne'] }, 'Kabelmanager und Kabelrinne gibt es für die Höhen 2.000 und 2.200 mm.'); if (hat('schottung')) r([{ c: 'schottung', in: ['ja'] }], { c: 'kabel', not: ['manager'] }, 'Mit vertikalem Kabelmanager ist ein eigenes Schottset nötig; bitte in der Anfrage angeben.');
    if (kombi(v => ['600', '700'].includes(v.breite))) r([{ c: 'breite', in: ['600', '700'].filter(x => kombi(v => v.breite === x)) }, { c: 'pdus', notIn: ['0'] }], { c: 'kabel', not: ['rinne'] }, 'Bis 700 mm Breite sitzen die PDUs dort, wo die Kabelrinne wäre.'); }
  if (hat('pduart')) { if (kombi(v => v.hoehe === hKlein)) r([{ c: 'hoehe', in: [hKlein] }], { c: 'pduart', only: PDUS.filter(n => PDU_ARTEN[n].L <= 1050) }, 'Diese PDU ist länger als das Rack hoch ist.'); if (kombi(v => ['600', '800'].includes(v.tiefe) && v.breite === '600')) r([{ c: 'breite', in: ['600'] }, { c: 'tiefe', in: ['600', '800'].filter(x => kombi(v => v.tiefe === x)) }], { c: 'pdus', only: ['0'] }, 'Bei 600 mm Breite und geringer Tiefe ist hinter der 19-Zoll-Ebene kein Platz für eine senkrechte PDU.'); }
  if (kombi(v => v.hoehe === hKlein)) for (const [c, max] of [['rangier', 4], ['buerstenblenden', 2], ['fachboeden', 2], ['auszugboeden', 2], ['blenden', 10]]) r([{ c: 'hoehe', in: [hKlein] }], { c, max }, 'Mehr passt nicht in 25 Höheneinheiten.');
  if (colo) for (const [c, max] of [['blenden', 10], ['fachboeden', 3]]) r([], { c, max }, 'Mehr passt nicht in die Abteile.');
  if (!colo && kombi(v => v.tiefe === '600')) for (const c of ['fachboeden', 'auszugboeden']) r([{ c: 'tiefe', in: ['600'] }], { c, max: 0 }, 'Der Ebenenabstand von 347 mm ist für diesen Fachboden zu klein.'); if (kombi(v => v.tiefe === '600')) r([{ c: 'tiefe', in: ['600'] }], { c: 'schublade', only: ['ohne', '2'] }, 'Die Schublade mit 1 HE braucht mehr Tiefe.');
  const g = 'Zubehör', V = n => zl.some(z => z[2] === n), tiefen = da(4), pos = [
    { id: 'grund', role: 'main', name: `${p.name} ${colo ? '{abteile.name}, ' : ''}{breite} × {hoehe} × {tiefe} mm`, group: 'Grundartikel', qty: 1, keys, rows: rows.map(x => ({ ...x, price: null })) },
    ...(p.sockelArt === 'zu' ? [] : [position('sockel', 'Sockel {sockel.name}', ['breite', 'tiefe', 'farbe', 'sockel'], SOCKEL.filter(z => V(z[0]) && tiefen.includes(z[1])).flatMap(z => ['100-luft', '100-zu', '200-luft', '200-zu'].flatMap((a, i) => (S0 && i < 2 ? [] : beide({ breite: z[0], tiefe: z[1], sockel: a }, ...z[2 + i].split(' '))))), { group: g, when: [{ c: 'sockel', notIn: S0 ? ['100-luft'] : ['0'] }] })]),
    hat('stand') && einzel('rollen', 'Lenkrollen, 4 Stück', '506790300', [{ c: 'stand', in: ['rollen'] }], { group: g }),
    hat('boden') && position('boden', 'Bodenmodul {boden.name}', ['breite', 'tiefe', 'boden'], BODEN.filter(z => V(z[0]) && tiefen.includes(z[1])).flatMap(z => [{ v: { breite: z[0], tiefe: z[1], boden: 'kabel' }, sap: z[2] }, { v: { breite: z[0], tiefe: z[1], boden: 'zu' }, sap: z[3] }]), { group: g, when: [{ c: 'boden', notIn: ['ohne'] }] }),
    hat('luefter') && einzel('luefter', 'Lüftermodul 2-fach', '7719300', [{ c: 'luefter', notIn: ['0'] }], { group: g, qty: '{luefter}' }),
    position('griffe', 'e-lock Griff, {schloss.name}', ['schloss'], [['funk', '7809010'], ['kabel', '7809000'], ['allein', '7809020']].map(([s, sap]) => ({ v: { schloss: s }, sap })), { group: g, qty: colo ? '{abteile} * 2' : 2, when: [{ c: 'schloss', notIn: ['griff'] }] }),
    hat('schottung') && position('schott', 'Schottset', ['breite', 'hoehe', 'farbe'], SCHOTT.filter(z => V(z[0])).flatMap(z => beide({ breite: z[0], hoehe: String(+z[1] + S0) }, z[2])).filter(x => kombi(v => v.hoehe === x.v.hoehe)), { group: g, when: [{ c: 'schottung', in: ['ja'] }] }),
    hat('kabel') && position('kabelrinne', 'Kabelrinne B 100', ['hoehe', 'farbe'], [['2000', '506102000'], ['2200', '506102200']].flatMap(([h, n]) => beide({ hoehe: String(+h + S0) }, n)).filter(x => kombi(v => v.hoehe === x.v.hoehe)), { group: g, qty: 2, when: [{ c: 'kabel', in: ['rinne'] }] }),
    hat('kabel') && zl.some(z => z[2] !== '600') && position('kabelmanager', 'Kabelmanager vertikal', ['breite', 'hoehe', 'farbe'], [['2000', '506001000'], ['2200', '506002000']].flatMap(([h, n]) => ['700', '800'].filter(V).flatMap(breite => beide({ breite, hoehe: String(+h + S0) }, n))).filter(x => kombi(v => v.hoehe === x.v.hoehe)), { group: g, qty: '{breite} / 100 - 6', when: [{ c: 'kabel', in: ['manager'] }] }),
    hat('pdus') && position('pdu', 'iFlex Rack PDU {pduart.name}', ['pduart'], PDUS.map(n => ({ v: { pduart: n }, sap: n })), { group: 'Stromverteilung', qty: '{pdus}', when: [{ c: 'pdus', notIn: ['0'] }] }), hat('pdus') && einzel('pduwinkel', 'IS-1 Montageset Smart PDU 1', '7782740', [{ c: 'pdus', notIn: ['0'] }], { group: 'Stromverteilung', qty: '{pdus}' }),
    position('rangier', 'Rangierpanel {rangierart.name}', ['rangierart', 'farbe'], [['kunststoff', '7970000', '7970050'], ['stahl1', '7979100', '7979250'], ['chrom75', '7979000', '7979050'], ['chrom110', '7979600', '7979650']].flatMap(([a, x, y]) => beide({ rangierart: a }, x, y)), { group: g, qty: '{rangier}' }),
    position('buerste', 'Kabeleinführblende SnapIn (VE 2)', ['farbe'], beide({}, '507977600'), { group: g, qty: '{buerstenblenden} / 2' }), position('blende', 'Blindblende SnapIn 1 HE (VE 10)', ['farbe'], beide({}, '507976000'), { group: g, qty: '{blenden} / 10' }),
    ...boeden(tiefen, colo, g), position('schublade', 'Dokumentenschublade {schublade.name}', ['schublade', 'farbe'], [...beide({ schublade: '1' }, '7963500'), ...beide({ schublade: '2' }, '7540500', '7800015')], { group: g, when: [{ c: 'schublade', notIn: ['ohne'] }] }), einzel('leuchte', 'Innenleuchte LED', '7764200', [{ c: 'leuchte', in: ['ja'] }], { group: g }),
  ].filter(Boolean);
  const besetzt = new Set(chars.map(c => c.group));
  return kopf({ name: p.name, category: 'Racks', tagline: p.tagline, start: p.start, startseite: p.startseite || [], groups: [{ id: 'masse', name: 'Größe und Farbe' }, { id: 'verkleidung', name: 'Türen und Wände' }, { id: 'unterbau', name: 'Boden und Dach' }, { id: 'kabel', name: 'Kabel und Strom', ansicht: 'open' }, { id: 'innen', name: '19-Zoll-Einbau', ansicht: 'open' }].filter(x => besetzt.has(x.id)), characteristics: chars, rules, numbering: { prefix: p.kurz, typeKey: `${p.kurz} {breite.code}/{hoehe.code}/{tiefe.code} {farbe.code}` }, positions: pos });
}
// Fachböden: Tiefe richtet sich nach dem Ebenenabstand (bodenTiefe in bau/einbau.js)
function boeden(tiefen, colo, g) { const E = { 800: 547, 900: 647, 1000: 747, 1200: 747 }, t = tiefen.filter(x => E[x]), fest = e => (e >= 622 ? '6550600' : e >= 522 ? '6550500' : '6550400'); void colo;
  return [position('boeden', 'Fachboden fest 1 HE', ['tiefe', 'farbe'], t.flatMap(x => beide({ tiefe: x }, fest(E[x]))), { group: g, qty: '{fachboeden}' }), position('auszug', 'Fachboden Vollauszug', ['tiefe', 'farbe'], t.flatMap(x => beide({ tiefe: x }, '6760500')), { group: g, qty: '{auszugboeden}' })]; }
