/* =====================================================================
   Vorlagen: fertige Schränke und Räume als Startpunkt
   ---------------------------------------------------------------------
   SCHRANK_VORLAGEN · schrankAusVorlage(id, { werte, name, lastKw }) → Schrank · RAUM_VORLAGEN · raumAusVorlage(p, id, w) → { schraenke, raum }
   usvBestueckung(he, kw) baut ein USV-Rack nach der Last (unten Batterien, darüber Leistungsmodule zu 25 kW mit einem Modul Reserve, oben das Schaltfeld).
   RAUM_VORLAGEN: die ersten kommen aus werkzeug/bau/raumplan.js (auch im Konfigurator), die besonderen Räume stehen hier in BESONDERE. Jede Vorlage besteht Prüfung und
   Klimaschätzung ohne Fehler und Warnung (tests/planer-autoplan.test.mjs). Neue Vorlage: Eintrag in BESONDERE, dann npm run vorlagenbilder -- <id>.
   ===================================================================== */
import { VORLAGEN, heFelder, lesen, vorlage } from '../../werkzeug/bau/belegung.js';
import { RAUMVORLAGEN, bodenFuerWasser, lesenObjekte, lesenRaum, raumVorlage } from '../../werkzeug/bau/raumplan.js';
import { FARBEN, RACK_IM_RAUM, RAUM_W, neueReihe, neuerEinbau, neuerPlatz, neuerRaum, neuerSchrank, neuesObjekt } from './modell.js';

export const SCHRANK_VORLAGEN = [
  { id: 'server', name: 'Serverrack', text: 'Server mit 1 und 2 HE, zwei Switches', farbe: '#33475B' },
  { id: 'netz', name: 'Netzwerkrack', text: 'Switches, Patchfelder, Firewall, kleine USV', farbe: '#0F6E8C' },
  { id: 'speicher', name: 'Speicherrack', text: 'Speicher mit 2 und 4 HE', farbe: '#5A4E77' },
  { id: 'ki', name: 'KI-Rack', text: 'GPU-Server, luftgekühlt', farbe: '#7A5C1E' },
  { id: 'core', name: 'Core-Rack', text: 'Core-Switches, LWL-Patchfelder', farbe: '#0A5168' },
  { id: 'misch', name: 'Gemischtes Rack', text: 'Alles in einem Schrank', farbe: '#4C5A4A' },
  { id: 'usv', name: 'USV-Rack', text: 'Batterien und Leistungsmodule nach Last', farbe: '#8A5A1C' },
  { id: 'leer', name: 'Leeres Rack', text: 'Platz für später', farbe: '#8D949B' },
];
export const alsEinbauten = plan => lesen(plan).map(x => neuerEinbau(x.id, x.he));

/** Höheneinheiten von unten: Batteriemodule (3 HE), Leistungsmodule (3 HE), Schaltfeld (8 HE) */
export function usvBestueckung(he, kw) {
  const module = Math.min(5, Math.max(2, Math.ceil(kw / 25) + 1)), platz = Math.floor((he - 8 - 3 * module) / 3), batterien = Math.min(platz, Math.max(4, Math.ceil(kw / 8))), l = [];
  let u = 1;
  for (let i = 0; i < batterien; i++, u += 3) l.push(neuerEinbau('ub', u));
  for (let i = 0; i < module; i++, u += 3) l.push(neuerEinbau('uv', u));
  l.push(neuerEinbau('ug', u));
  return l;
}

/** Schrank aus einer Vorlage; werte überschreibt die Merkmale (z. B. Höhe und Tiefe des Raums) */
export function schrankAusVorlage(id, { werte = {}, name, lastKw = 20 } = {}) {
  const v = SCHRANK_VORLAGEN.find(x => x.id === id) || SCHRANK_VORLAGEN.at(-1), w = { ...RACK_IM_RAUM, ...werte };
  if (Number(w.breite) < 800) Object.assign(w, { hinten: 'loch', kabel: 'ohne' });
  if (id === 'leer') w.pdus = '0';
  const bestueckung = VORLAGEN.some(([x]) => x === id) ? alsEinbauten(vorlage(id, w).bestueckung) : id === 'usv' ? usvBestueckung(heFelder(w)[0], lastKw) : [];
  return neuerSchrank({ name: name || v.name, farbe: v.farbe, werte: w, bestueckung });
}

/* ---------- Besondere Räume ---------- */
const einbauten = liste => liste.map(([geraet, he]) => neuerEinbau(geraet, he));
/** KI-Rack mit zwei flüssiggekühlten Servern, Switches und Patchfeld oben (2.200 mm hoch, 47 HE) */
const kiFluessig = werte => neuerSchrank({ name: 'KI-Rack, flüssig', farbe: '#7A5C1E', werte: { ...RACK_IM_RAUM, ...werte }, bestueckung: einbauten([['k4', 1], ['k4', 5], ['na', 45], ['n6', 46], ['pl', 47]]) });
/** USV-Rack mit Lithium-Batterien: 3 Batterien, 5 Leistungsmodule, Schaltfeld */
const usvLithium = werte => ({ ...schrankAusVorlage('usv', { werte }), bestueckung: einbauten([['ul', 1], ['ul', 4], ['ul', 7], ['uv', 10], ['uv', 13], ['uv', 16], ['uv', 19], ['uv', 22], ['ug', 25]]) });
/** Micro DC 10 kW: USV und Powerbox sitzen unten, Monitoring und Löschung oben (werkzeug/bau/edge.js) */
const microDc = werte => neuerSchrank({
  name: 'Micro DC 10 kW', farbe: '#0F6E8C', produkt: 'micro-dc', werte: { leistung: '10', farbe: werte.farbe },
  bestueckung: einbauten([['sb', 15], ['sb', 17], ['sb', 19], ['sb', 21], ['sb', 23], ['sb', 25], ['sb', 27], ['da', 29], ['na', 42], ['na', 43], ['pb', 44]]),
});

/** gassen: zwei Reihen um einen Kaltgang von 1.200 mm, z = Mitte des Gangs, beide Zeilen von links nach rechts. reihen: einzelne Reihe. K = SideCooler, Buchstaben wie in ZEICHEN.
    eigene: Schränke, die es nicht als Schrankvorlage gibt. usvKw: Last, nach der das USV-Rack bestückt wird */
const BESONDERE = [
  {
    id: 'saeulen', name: 'Raum mit Säulen', text: '16 Racks zwischen vier Säulen',
    breite: 10800, tiefe: 9000, hoehe: 3000, w: { hoehe: '2000', tiefe: '1200', kuehlerart: 'enterprise', einhausung: 'kalt', stromtrasse: 'ja' }, eigene: { u: usvLithium },
    gassen: [{ z: 0, hinten: 'sKsnsKsssKd', vorn: 'dKscsKsssKu' }],
    objekte: [...[-3000, 3000].flatMap(x => [-3100, 3100].map(z => ['saeule', { x, z }])), ['tuer', { wand: 1, pos: 3400 }]],
  },
  {
    id: 'altbau', name: 'Technikraum im Altbau', text: '6 Racks, niedrig, ohne Kaltwasser',
    breite: 7800, tiefe: 4200, hoehe: 2400, doppelboden: 300, w: { hoehe: '2000', tiefe: '1000', kuehlerart: 'dx', einhausung: 'ohne', stromtrasse: 'ja' }, usvKw: 30,
    reihen: [{ z: -600, plaetze: 'nKssKsdKu' }],
    objekte: [['block', { x: -3450, z: 1650, breite: 900, tiefe: 900, hoehe: 2400 }], ['tuer', { wand: 2, pos: 2400, breite: 900 }]],
  },
  {
    id: 'edge', name: 'Edge-Standort', text: 'Micro DC, alles eingebaut',
    breite: 3600, tiefe: 3600, hoehe: 2700, doppelboden: 0, w: { einhausung: 'ohne' }, eigene: { e: microDc },
    objekte: [['schrank', { typ: 'e', x: -300, z: -300 }], ['tuer', { wand: 1, pos: 1100 }]],
  },
  {
    id: 'fluessig', name: 'KI-Raum, flüssig gekühlt', text: '8 KI-Racks, Wasser bis zum Prozessor',
    breite: 9000, tiefe: 6600, hoehe: 3200, doppelboden: 600, w: { hoehe: '2200', tiefe: '1200', kuehlerart: 'hpc', einhausung: 'kalt', stromtrasse: 'ja' }, eigene: { k: kiFluessig, u: usvLithium },
    gassen: [{ z: 0, hinten: 'kKkkKkKdu', vorn: 'kKkkKkKcu' }], objekte: [['tuer', { wand: 1, pos: 1800 }]],
  },
  {
    id: 'rz500', name: 'Rechenzentrum 500 kW', text: '84 Racks, drei Kaltgänge',
    breite: 15600, tiefe: 15600, hoehe: 3200, doppelboden: 600, w: { hoehe: '2000', tiefe: '1200', kuehlerart: 'enterprise', einhausung: 'kalt', stromtrasse: 'ja' }, eigene: { u: usvLithium },
    gassen: [
      { z: -4800, hinten: 'sKsssKsnsKsdsKsssKu', vorn: 'dKsssKscsKsssKsdsKu' },
      { z: 0, hinten: 'sKsssKsnsKsdsKslsKu', vorn: 'dKsssKscsKsssKslsKu' },
      { z: 4800, hinten: 'sKsssKsnsKsdsKslsKu', vorn: 'dKsssKsnsKsdsKslsKu' },
    ],
    objekte: [['tuer', { wand: 1, pos: 7000 }], ['tuer', { wand: 3, pos: -7000 }]],
  },
];

export const RAUM_VORLAGEN = [['leer', 'Leerer Raum', 'selbst einrichten'], ...RAUMVORLAGEN, ...BESONDERE.map(v => [v.id, v.name, v.text])];
const ZEICHEN = { s: 'server', n: 'netz', c: 'core', d: 'speicher', k: 'ki', m: 'misch', u: 'usv', l: 'leer' };

const inhalt = s => s.bestueckung.map(e => `${e.geraet}@${e.he}`).join();
const MERKMALE = ['hoehe', 'tiefe', 'farbe', 'breite'];

function besondererRaum(p, v, name, mehr) {
  const w = { ...RAUM_W, ...mehr, ...v.w };   // Maße und Kühlung gehören zur Vorlage, sonst stimmt die Auslegung nicht mehr
  const werte = { hoehe: w.hoehe, tiefe: w.tiefe, farbe: w.farbe };
  const neu = [];
  const je = {};
  const schrank = c => {
    if (je[c]) return je[c];
    const s = v.eigene?.[c]?.(werte) || schrankAusVorlage(ZEICHEN[c], { werte, lastKw: v.usvKw });
    const gleich = x => x.produkt === s.produkt && inhalt(x) === inhalt(s) && MERKMALE.every(k => String(x.werte[k]) === String(s.werte[k]));
    const alt = p.schraenke.find(gleich);
    if (alt) return (je[c] = alt.id);
    const stamm = s.name;
    for (let i = 2; p.schraenke.some(x => x.name === s.name); i++) s.name = `${stamm} ${i}`;
    neu.push(s);
    return (je[c] = s.id);
  };
  const plaetze = zeile => [...zeile].map(c => neuerPlatz(c === 'K' ? 'K' : schrank(c)));
  const ab = (1200 + Number(w.tiefe)) / 2;
  const reihen = [
    ...(v.gassen || []).flatMap(g => [neueReihe({ z: g.z - ab, r: 0, plaetze: plaetze(g.hinten) }), neueReihe({ z: g.z + ab, r: 2, plaetze: plaetze(g.vorn).reverse() })]),
    ...(v.reihen || []).map(q => neueReihe({ z: q.z, r: 0, plaetze: plaetze(q.plaetze) })),
  ];
  const objekte = v.objekte.map(([art, { typ, ...o }]) => neuesObjekt(art, typ ? { ...o, schrank: schrank(typ) } : o));
  const raum = neuerRaum({ name: name || v.name, breite: v.breite, tiefe: v.tiefe, hoehe: v.hoehe, doppelboden: v.doppelboden ?? 500, w, reihen, objekte });
  if (w.einhausung === 'ohne' && reihen.length) raum.klima.luefter = 100;
  return { schraenke: neu, raum };
}

/** Raum aus einer Vorlage. Passende Schränke aus p werden weiterverwendet, fehlende kommen in schraenke zurück */
export function raumAusVorlage(p, id, { name, w: mehr = {} } = {}) {
  const w = { ...RAUM_W, ...mehr };
  if (id === 'leer') return { schraenke: [], raum: neuerRaum({ name: name || 'Raum', w: { ...w, einhausung: 'ohne' }, objekte: [neuesObjekt('tuer', { wand: 1, pos: 1500 })] }) };
  const besonders = BESONDERE.find(x => x.id === id);
  if (besonders) return besondererRaum(p, besonders, name, mehr);
  const v = raumVorlage(id, { ...w, breite: '800', doppelboden: '400', kuehlerart: w.kuehlerart }), ziel = { ...w, tiefe: String(v.tiefe), einhausung: v.einhausung };
  const zeilen = lesenRaum(v.plan), racks = zeilen.flatMap(r => r.plaetze).filter(c => ZEICHEN[c] && c !== 'u'), neu = [], je = {};
  const schrank = c => {
    if (je[c]) return je[c];
    const last = c === 'u' ? racks.length * 6 : 0, s = schrankAusVorlage(ZEICHEN[c], { werte: { hoehe: ziel.hoehe, tiefe: ziel.tiefe, farbe: ziel.farbe }, lastKw: last });
    // Die USV ist nach der Last des Raums bestückt: nur eine gleich bestückte weiterverwenden, sonst eine eigene anlegen
    const passt = c === 'u' ? x => x.name.replace(/ \d+$/, '') === s.name && inhalt(x) === inhalt(s) : x => x.name === s.name;
    const alt = p.schraenke.find(x => passt(x) && x.produkt === s.produkt && MERKMALE.every(k => String(x.werte[k]) === String(s.werte[k])));
    if (alt) return (je[c] = alt.id);
    if (c === 'u') for (let i = 2; p.schraenke.some(x => x.name === s.name); i++) s.name = `${s.name.replace(/ \d+$/, '')} ${i}`;
    s.farbe ||= FARBEN[neu.length % FARBEN.length]; neu.push(s); return (je[c] = s.id);
  };
  const raum = neuerRaum({
    name: name || RAUMVORLAGEN.find(([x]) => x === id)?.[1] || 'Raum', breite: v.raumbreite, tiefe: v.raumtiefe, doppelboden: Math.max(400, bodenFuerWasser(zeilen, { ...ziel, breite: '800', doppelboden: '400' })), w: ziel,
    reihen: zeilen.map(r => neueReihe({ x: r.x * 100, z: r.z * 100, r: r.r, plaetze: r.plaetze.map(c => neuerPlatz(c === 'K' || c === 'L' ? c : schrank(c))) })),
    objekte: lesenObjekte(v.objekte).map(o => neuesObjekt('tuer', { wand: o.a, pos: o.b * 100 })),
  });
  // Ohne Einhausung geht im Mittel die Hälfte der Kaltluft an den Geräten vorbei (docs/recherche/NORMEN-UND-RECHENWERTE.md [43]): die Kühler sind hier mit voller Drehzahl geplant
  if (ziel.einhausung === 'ohne' && raum.reihen.some(q => q.plaetze.some(t => t.typ === 'K'))) raum.klima.luefter = 100;
  // Zehn Schränke je Reihe mit zwei Zuleitungen füllen die Stromrinne im Doppelboden zu stark. Die breitere Trasse über den Schränken hat Reserve
  if (id === 'gross') raum.w.stromtrasse = 'ja';
  return { schraenke: neu, raum };
}
