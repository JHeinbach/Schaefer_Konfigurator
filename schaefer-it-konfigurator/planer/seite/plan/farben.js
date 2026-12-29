/* =====================================================================
   Farben des Grundrisses: Bildschirm hell und dunkel, Papier, Einfärbung der Schränke nach Kennzahlen
   ---------------------------------------------------------------------
   PALETTEN.hell | dunkel | druck     Namen, die zeichnung.js benutzt
   FAERBUNGEN                          Einfärbungen mit Stufen: { name, einheit, wert(daten), grenzen, farben }
   schrankFarbe(p, schrank, modus)     { farbe, text, voll } · legende(p, raum, modus)
   ===================================================================== */
import { schrankDaten } from '../../kern/bruecke.js';
import { zahl } from '../format.js';

const FEST = { marke: '#009FE3', kalt: '#2E9BEA', warm: '#E8502E', fehler: '#D92D20', trasse: '#B07C00', rohr: '#1F6FB2', lineal: '#009FE3' };
export const PALETTEN = {
  hell: { ...FEST, grund: '#F1F2F3', boden: '#FFFFFF', raster: '#EDF0F2', raster2: '#DCE1E5', wand: '#3A4249', sperre: '#C6CCD1', sperrlinie: '#8D969E', text: '#16191C', text2: '#5B646B', linie: '#8D969E', mass: '#4A5157', kuehler: '#D9ECFA', kuehlerlinie: '#2B7FB8', objekt: '#EEF1F3', objektlinie: '#59636C', chip: '#16191C', chiptext: '#FFFFFF', vorlage: '#7C3AED' },
  dunkel: { ...FEST, fehler: '#FF8A7D', trasse: '#E0AA2B', rohr: '#5BA8E8', grund: '#202325', boden: '#2A2E31', raster: '#32373A', raster2: '#3C4246', wand: '#8E99A3', sperre: '#3C4750', sperrlinie: '#66717B', text: '#ECF0F3', text2: '#A7B1BA', linie: '#66717B', mass: '#B9C2CA', kuehler: '#143246', kuehlerlinie: '#4FA9E0', objekt: '#262E34', objektlinie: '#9AA6B0', chip: '#ECF0F3', chiptext: '#101417', vorlage: '#B794F6' },
  druck: { ...FEST, grund: '#FFFFFF', boden: '#FFFFFF', raster: '#EEF0F2', raster2: '#DFE3E6', wand: '#2B3238', sperre: '#C9CED3', sperrlinie: '#7D868E', text: '#16191C', text2: '#4A5157', linie: '#7D868E', mass: '#2B3238', kuehler: '#DDEEFA', kuehlerlinie: '#2B7FB8', objekt: '#F3F5F6', objektlinie: '#4A5157', chip: '#16191C', chiptext: '#FFFFFF', vorlage: '#9AA2A9' },
};

/** Stufen von wenig (hell) nach viel (dunkel), je Größe ein Farbton */
export const FAERBUNGEN = {
  farbe: { name: 'Planfarbe' },
  leistung: { name: 'Leistung', einheit: 'kW', stellen: 1, wert: d => d.s.watt / 1000, grenzen: [2, 5, 10, 20], farben: ['#FFF1DF', '#FFD19A', '#FBA04F', '#E8662A', '#A83A12'] },
  frei: { name: 'Freie HE', einheit: 'HE', stellen: 0, wert: d => d.frei, grenzen: [5, 10, 20, 30], farben: ['#E4F3EA', '#B5DFC5', '#79C296', '#3D9A66', '#1B6A41'] },
  gewicht: { name: 'Gewicht der Geräte', einheit: 'kg', stellen: 0, wert: d => d.s.kg, grenzen: [250, 500, 750, 1000], farben: ['#EDEAF8', '#CFC7EE', '#A89ADD', '#7C69C2', '#4F3D94'] },
};
const hell = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const schriftAuf = h => (hell(h) > 0.5 ? '#16191C' : '#FFFFFF');
const stufe = (f, wert) => { const i = f.grenzen.findIndex(g => wert < g); return i < 0 ? f.farben.length - 1 : i; };

export function schrankFarbe(p, schrank, modus) {
  const f = FAERBUNGEN[modus];
  if (!f?.wert) return { farbe: schrank.farbe, voll: false };
  const wert = f.wert(schrankDaten(p, schrank));
  const farbe = f.farben[stufe(f, wert)];
  return { farbe, voll: true, text: schriftAuf(farbe), wert: `${zahl(wert, f.stellen && wert < 10 ? 1 : 0)} ${f.einheit}` };
}
/** Schranktypen, die im Raum stehen, mit Anzahl */
export function typenImRaum(p, raum) {
  const n = new Map();
  for (const id of [...raum.reihen.flatMap(q => q.plaetze.map(t => t.typ)), ...raum.objekte.filter(o => o.art === 'schrank').map(o => o.schrank)]) n.set(id, (n.get(id) || 0) + 1);
  return p.schraenke.filter(s => n.has(s.id)).map(s => ({ schrank: s, anzahl: n.get(s.id) }));
}
/** [{ farbe, text, voll }] für die Legende */
export function legende(p, raum, modus) {
  const f = FAERBUNGEN[modus];
  if (!f?.wert) return typenImRaum(p, raum).map(({ schrank, anzahl }) => ({ farbe: schrank.farbe, text: schrank.name, zahl: anzahl, voll: false }));
  return f.farben.map((farbe, i) => ({ farbe, voll: true, text: i === 0 ? `unter ${zahl(f.grenzen[0])} ${f.einheit}` : i === f.grenzen.length ? `ab ${zahl(f.grenzen[i - 1])} ${f.einheit}` : `${zahl(f.grenzen[i - 1])} bis ${zahl(f.grenzen[i])} ${f.einheit}` }));
}
