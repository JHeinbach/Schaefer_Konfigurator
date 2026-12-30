/* =====================================================================
   Vorlagen: fertige Schränke und Räume als Startpunkt
   ---------------------------------------------------------------------
   SCHRANK_VORLAGEN · schrankAusVorlage(id, { werte, name, lastKw }) → Schrank · RAUM_VORLAGEN · raumAusVorlage(p, id, w) → { schraenke, raum }
   usvBestueckung(he, kw) baut ein USV-Rack nach der Last (unten Batterien, darüber Leistungsmodule zu 25 kW mit einem Modul Reserve, oben das Schaltfeld).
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

export const RAUM_VORLAGEN = [['leer', 'Leerer Raum', 'selbst einrichten'], ...RAUMVORLAGEN];
const ZEICHEN = { s: 'server', n: 'netz', c: 'core', d: 'speicher', k: 'ki', m: 'misch', u: 'usv', l: 'leer' };

/** Raum aus einer Vorlage. Passende Schränke aus p werden weiterverwendet, fehlende kommen in schraenke zurück */
export function raumAusVorlage(p, id, { name, w: mehr = {} } = {}) {
  const w = { ...RAUM_W, ...mehr };
  if (id === 'leer') return { schraenke: [], raum: neuerRaum({ name: name || 'Raum', w: { ...w, einhausung: 'ohne' }, objekte: [neuesObjekt('tuer', { wand: 1, pos: 1500 })] }) };
  const v = raumVorlage(id, { ...w, breite: '800', doppelboden: '400', kuehlerart: w.kuehlerart }), ziel = { ...w, tiefe: String(v.tiefe), einhausung: v.einhausung };
  const zeilen = lesenRaum(v.plan), racks = zeilen.flatMap(r => r.plaetze).filter(c => ZEICHEN[c] && c !== 'u'), neu = [], je = {};
  const schrank = c => {
    if (je[c]) return je[c];
    const last = c === 'u' ? racks.length * 6 : 0, s = schrankAusVorlage(ZEICHEN[c], { werte: { hoehe: ziel.hoehe, tiefe: ziel.tiefe, farbe: ziel.farbe }, lastKw: last });
    const alt = p.schraenke.find(x => x.name === s.name && x.produkt === s.produkt && ['hoehe', 'tiefe', 'farbe', 'breite'].every(k => String(x.werte[k]) === String(s.werte[k])));
    if (alt) return (je[c] = alt.id);
    s.farbe ||= FARBEN[neu.length % FARBEN.length]; neu.push(s); return (je[c] = s.id);
  };
  const raum = neuerRaum({
    name: name || RAUMVORLAGEN.find(([x]) => x === id)?.[1] || 'Raum', breite: v.raumbreite, tiefe: v.raumtiefe, doppelboden: Math.max(400, bodenFuerWasser(zeilen, { ...ziel, breite: '800', doppelboden: '400' })), w: ziel,
    reihen: zeilen.map(r => neueReihe({ x: r.x * 100, z: r.z * 100, r: r.r, plaetze: r.plaetze.map(c => neuerPlatz(c === 'K' || c === 'L' ? c : schrank(c))) })),
    objekte: lesenObjekte(v.objekte).map(o => neuesObjekt('tuer', { wand: o.a, pos: o.b * 100 })),
  });
  // Ohne Einhausung geht im Mittel die Hälfte der Kaltluft an den Geräten vorbei (docs/recherche/NORMEN-UND-RECHENWERTE.md [43]): die Kühler sind hier mit voller Drehzahl geplant
  if (ziel.einhausung === 'ohne' && raum.reihen.some(q => q.plaetze.some(t => t.typ === 'K'))) raum.klima.luefter = 100;
  return { schraenke: neu, raum };
}
