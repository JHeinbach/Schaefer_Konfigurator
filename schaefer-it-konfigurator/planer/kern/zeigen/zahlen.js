/* =====================================================================
   Kennzahlen zum Zeigen: dieselben Werte wie in Fußzeile, Klima und Strom, für den Kunden benannt
   ---------------------------------------------------------------------
   zahlenVon(p, raum) → [{ id, name, wert, einheit, stellen, hilfe }]   nur Werte, die es in diesem Raum gibt
   schrankZahlen(p, schrank) → ebenso für ein einzelnes Rack
   Nichts wird hier neu gerechnet: kennzahlen.js, strom/energie.js und luft/index.js liefern die Werte.
   ===================================================================== */
import { schrankDaten } from '../bruecke.js';
import { raumKennzahlen } from '../kennzahlen.js';
import { schnell } from '../luft/index.js';
import { merken } from '../merken.js';
import { energie } from '../strom/energie.js';

/** Eine Rechnung, die in einem leeren oder halb fertigen Raum nichts liefert, lässt nur ihre Zahl weg */
const versuch = f => {
  try {
    return f();
  } catch {
    return null;
  }
};

const gemerkt = merken((raum, schraenke, geraete, annahmen, p) => {
  const k = raumKennzahlen(p, raum);
  const e = k.kw > 0 ? versuch(() => energie(p, raum)) : null;
  const luft = k.kw > 0 && k.kuehlung > 0 ? versuch(() => schnell(p, raum)) : null;
  const l = [];
  const dazu = (id, name, wert, einheit, stellen, hilfe) => {
    if (Number.isFinite(wert)) l.push({ id, name, wert: Number(wert.toFixed(stellen)), einheit, stellen, hilfe });
  };
  if (k.racks) dazu('racks', k.racks === 1 ? 'Rack' : 'Racks', k.racks, '', 0, 'Schränke in diesem Raum');
  if (k.kw) dazu('last', 'IT-Last', k.kw, 'kW', 1, 'Übliche Leistung aller Geräte, ohne Verluste der USV');
  if (k.kuehlung) dazu('kuehlung', 'Kühlleistung', k.kuehlung, 'kW', 1, 'Alle Kühler zusammen bei 38 °C Rückluft');
  if (k.kuehlung && k.watt) dazu('reserve', 'Reserve der Kühlung', k.kaeltereserve, 'kW', 1, 'Kühlleistung minus Wärme aller Geräte');
  if (k.kwJeRack) dazu('dichte', 'Leistung je Rack', k.kwJeRack, 'kW', 1, 'IT-Last geteilt durch die Zahl der Racks');
  if (e && Number.isFinite(e.pue) && k.kuehlung) dazu('pue', 'PUE im Jahr', e.pue, '', 2, 'Gesamter Strom geteilt durch den Strom der IT. Berechnet mit den Annahmen des Projekts, je näher an 1, desto besser');
  if (luft?.dauer && Number.isFinite(luft.raum.max)) dazu('eintritt', 'Wärmste Zuluft am Gerät', luft.raum.max, '°C', 1, 'Höchste berechnete Temperatur der Luft, die ein Gerät ansaugt');
  if (k.he) dazu('he', 'Höheneinheiten', k.he, 'HE', 0, 'Einbauplatz in allen Racks, 1 HE ist 44,45 mm hoch');
  if (k.he && k.heFrei > 0) dazu('frei', 'Platz zum Wachsen', k.heFrei, 'HE', 0, 'Freie Höheneinheiten in allen Racks');
  if (k.geraete) dazu('geraete', 'Geräte', k.geraete, '', 0, 'Eingeplante Geräte in allen Racks');
  dazu('flaeche', 'Fläche', k.flaeche, 'm²', 1, 'Grundfläche des Raums');
  return l;
}, 3);
export const zahlenVon = (p, raum) => gemerkt(raum, p.schraenke, p.geraete, p.annahmen, p);

export function schrankZahlen(p, schrank) {
  const d = versuch(() => schrankDaten(p, schrank));
  if (!d) return [];
  const he = d.felder.reduce((a, b) => a + b, 0);
  const l = [];
  if (d.s.geraete) l.push({ id: 'geraete', name: d.s.geraete === 1 ? 'Gerät' : 'Geräte', wert: d.s.geraete, einheit: '', stellen: 0, hilfe: 'Eingeplante Geräte in diesem Rack' });
  if (he) l.push({ id: 'he', name: 'Einbauhöhe', wert: he, einheit: d.eintrag.weite === 21 ? 'OU' : 'HE', stellen: 0, hilfe: d.eintrag.weite === 21 ? '1 OU ist 48 mm hoch' : '1 HE ist 44,45 mm hoch' });
  if (d.s.watt) l.push({ id: 'last', name: 'Leistung', wert: Number((d.s.watt / 1000).toFixed(1)), einheit: 'kW', stellen: 1, hilfe: 'Übliche Leistung aller Geräte in diesem Rack' });
  return l;
}

/** Zahlwort mit Einheit für Texte: „69,3 kW“ */
export const zahlText = z => `${z.wert.toLocaleString('de-DE', { minimumFractionDigits: z.stellen, maximumFractionDigits: z.stellen })}${z.einheit ? ` ${z.einheit}` : ''}`;
