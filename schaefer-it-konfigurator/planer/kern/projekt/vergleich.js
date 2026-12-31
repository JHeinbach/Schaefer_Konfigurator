/* =====================================================================
   Varianten vergleichen
   ---------------------------------------------------------------------
   raumZahlen(p, raum)         Zahlen für Raumkarten und Vergleich (eine Quelle für beide)
   vergleich(p, raeume)  →  { zeilen: [{ id, name, art, werte: [je Raum], anders, bester }] , technik: [{ id, name, werte: [Text], anders }] }
     art     wie der Wert zu schreiben ist: zahl | kw | grad | kg | kwh | m2 | he | hinweise
     anders  die Räume unterscheiden sich in dieser Zeile
     bester  Stelle des günstigsten Werts, nur wo „weniger ist besser“ eindeutig gilt, sonst null
     technik nur Einstellungen, in denen sich die Räume unterscheiden
   ===================================================================== */
import { raumKennzahlen } from '../kennzahlen.js';
import { schnell } from '../luft/index.js';
import { ampel, raumPruefen } from '../pruefung.js';
import { energie } from '../strom/energie.js';

export function raumZahlen(p, raum) {
  const k = raumKennzahlen(p, raum);
  const a = ampel(raumPruefen(p, raum));
  let eintritt = null;
  if (k.racks && k.kw > 0.05) {
    const s = schnell(p, raum);
    // Ohne ausreichende Kühlung steigt die Temperatur immer weiter, dann gibt es keinen Endwert
    if (s.dauer && Number.isFinite(s.raum.max)) eintritt = s.raum.max;
  }
  return {
    racks: k.racks,
    kw: k.kw,
    kwJeRack: k.kwJeRack,
    kuehlung: k.kuehlung + k.eigenKw,
    reserve: k.kaeltereserve + k.eigenKw - k.eigenWatt / 1000,
    kuehler: k.kuehler,
    eintritt,
    heFrei: k.heFrei,
    ouFrei: k.ouFrei,
    kg: k.kg,
    flaeche: k.flaeche,
    ampel: a,
  };
}

/** wenigerBesser: ab diesem Abstand zum nächsten Wert ist der kleinste wirklich günstiger */
const ZEILEN = [
  { id: 'kw', name: 'IT-Last', art: 'kw' },
  { id: 'racks', name: 'Schränke', art: 'zahl' },
  { id: 'heFrei', name: 'Frei', art: 'he' },
  { id: 'kuehlung', name: 'Kühlung', art: 'kw' },
  { id: 'reserve', name: 'Reserve der Kühlung', art: 'kw' },
  { id: 'eintritt', name: 'Wärmster Eintritt', art: 'grad', wenigerBesser: 1 },
  { id: 'kuehlJahr', name: 'Kühlstrom im Jahr', art: 'kwh', wenigerBesser: 1000 },
  { id: 'kg', name: 'Gewicht der Geräte', art: 'kg' },
  { id: 'flaeche', name: 'Raumfläche', art: 'm2', wenigerBesser: 1 },
  { id: 'hinweise', name: 'Prüfung', art: 'hinweise' },
];

const JA = { ja: 'ja', nein: 'nein' };
const TECHNIK = {
  kuehlerart: ['SideCooler', { enterprise: 'Enterprise, Kaltwasser', dx: 'DX, Kältemittel', hpc: 'HPC, Kaltwasser' }],
  einhausung: ['Einhausung', { kalt: 'Kaltgang', ohne: 'keine' }],
  tuer: ['Türen am Gang', { mech: 'Schiebetür, mechanisch', elek: 'Schiebetür, elektrisch', fluegel: 'Flügeltür' }],
  kaltwasser: ['Kaltwasser', { kws: 'Kaltwassersatz', haus: 'vom Gebäude' }],
  hoehe: ['Rackhöhe', { 2000: '2.000 mm', 2200: '2.200 mm' }],
  tiefe: ['Racktiefe', { 1000: '1.000 mm', 1200: '1.200 mm' }],
  farbe: ['Farbe', { 7035: 'RAL 7035', 9005: 'RAL 9005' }],
  schottung: ['Schottung', JA],
  trasse: ['Datentrasse', { ohne: 'keine', gelb: 'gelb', orange: 'orange', schwarz: 'schwarz' }],
  stromtrasse: ['Strom über den Racks', JA],
  brand: ['Brandfrüherkennung', { ohne: 'keine', 1: 'ja' }],
  monitoring: ['Überwachung', JA],
};
const mm = n => `${new Intl.NumberFormat('de-DE').format(n)} mm`;

/** Einstellung nur zeigen, wenn sie in diesem Raum wirkt */
function technikText(p, raum, k) {
  const kuehler = raum.reihen.some(q => q.plaetze.some(t => t.typ === 'K'));
  if (['kuehlerart', 'kaltwasser'].includes(k) && !kuehler) return '–';
  if (k === 'kaltwasser' && raum.w.kuehlerart === 'dx') return '–';
  if (['einhausung', 'hoehe', 'tiefe', 'farbe', 'schottung', 'trasse', 'stromtrasse', 'brand', 'monitoring'].includes(k) && !raum.reihen.length) return '–';
  if (k === 'tuer' && (raum.w.einhausung !== 'kalt' || !raum.reihen.length)) return '–';
  return TECHNIK[k][1][raum.w[k]] ?? String(raum.w[k]);
}

const gleich = l => l.every(x => x === l[0]);
/** Gleich heißt hier: in der Anzeige gleich. Eine Stelle nach dem Komma reicht */
const gerundet = v => (typeof v === 'number' ? Math.round(v * 10) / 10 : v);

/** Lüfter und Kälteerzeugung übers Jahr (kWh): erst damit sind Kaltwasser und Kältemittel vergleichbar */
function kuehlJahr(p, raum, z) {
  if (!z.racks || z.kw <= 0.05) return null;
  const e = energie(p, raum); return e ? e.luefter + e.kaelte : null;
}
export function vergleich(p, raeume) {
  const zahlen = raeume.map(r => { const z = raumZahlen(p, r); return { ...z, kuehlJahr: kuehlJahr(p, r, z) }; });
  const zeilen = ZEILEN.map(z => {
    if (z.id === 'hinweise') {
      const werte = zahlen.map(x => x.ampel);
      return { ...z, werte, anders: !gleich(werte.map(a => `${a.fehler}/${a.warnungen}`)), bester: null };
    }
    const werte = z.id === 'heFrei' ? zahlen.map(x => ({ he: x.heFrei, ou: x.ouFrei })) : zahlen.map(x => x[z.id]);
    const roh = z.id === 'heFrei' ? werte.map(x => `${x.he}/${x.ou}`) : werte.map(gerundet);
    const anders = !gleich(roh);
    let bester = null;
    if (z.wenigerBesser && anders && werte.every(v => v != null)) {
      const [min, zweiter] = [...roh].sort((a, b) => a - b);
      if (zweiter - min >= z.wenigerBesser) bester = roh.indexOf(min);
    }
    return { ...z, werte, anders, bester };
  });
  const masse = [
    { id: 'masse', name: 'Raum', werte: raeume.map(r => `${mm(r.breite)} × ${mm(r.tiefe)}`) },
    { id: 'hoehe-raum', name: 'Raumhöhe', werte: raeume.map(r => mm(r.hoehe)) },
    { id: 'doppelboden', name: 'Doppelboden', werte: raeume.map(r => (r.doppelboden ? mm(r.doppelboden) : 'keiner')) },
  ];
  const technik = [...masse, ...Object.keys(TECHNIK).map(k => ({ id: k, name: TECHNIK[k][0], werte: raeume.map(r => technikText(p, r, k)) }))];
  return { zeilen, technik: technik.filter(x => !gleich(x.werte)) };
}
