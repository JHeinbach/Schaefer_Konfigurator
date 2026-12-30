/* =====================================================================
   Prüfregeln der Klimasimulation (Anmeldung über ../regeln.js)
   ---------------------------------------------------------------------
   Eintritt zu warm    wärmster Eintritt nach der Schnellrechnung über dem empfohlenen oder erlaubten Bereich
   Ausfall             Zeit bis 32 °C, wenn ein Kühler oder der Strom der Kühlung ausfällt
   Gerechnet wird immer mit der Schnellrechnung: gleiche Planung, gleicher Hinweis. Genauer ist die Simulation im Modul Klima.
   ===================================================================== */
import { kuehlerErgaenzen } from '../../../werkzeug/bau/raumpruefung.js';
import { raumWerte } from '../bruecke.js';
import { REGELN } from '../pruefung.js';
import { EMPFOHLEN, KLASSEN } from './annahmen.js';
import { ausfaelle, schnell } from './index.js';

const grad = v => `${v.toLocaleString('de-DE', { maximumFractionDigits: 0 })} °C`;
export const dauerText = s => (s < 60 ? (Math.round(s) <= 1 ? '1 Sekunde' : `${Math.round(s)} Sekunden`) : s < 120 ? 'gut 1 Minute' : `${Math.floor(s / 60)} Minuten`);

export function klimaRegeln(p, raum) {
  const s = schnell(p, raum);
  if (s.fehler) return [{ id: 'klima-eintritt', bereich: 'luft', art: 'fehler', titel: 'Lufteintritt', wert: '', text: s.fehler, quelle: '' }];
  if (!s.racks.length || !(s.raum.waerme > 0.05)) return [];
  const aus = [];
  const erlaubt = KLASSEN[raum.klima?.klasse] || KLASSEN.A1;
  const quelle = 'Schnellrechnung, ASHRAE TC 9.9. Genauer im Modul Klima';
  const ohne = raum.w.einhausung !== 'kalt' && raum.reihen.length > 1;
  const w = raumWerte(p, raum);
  const ergaenzen = raum.reihen.length && kuehlerErgaenzen(w.plan, w) ? { titel: 'Kühler ergänzen', befehl: 'kuehler.ergaenzen', args: { raum: raum.id } } : null;   // nur, wenn der Befehl etwas tut
  const vorschlag = ohne ? { titel: 'Kaltgang einhausen', befehl: 'raum.aendern', args: { raum: raum.id, w: { einhausung: 'kalt' } } } : ergaenzen;
  if (!s.dauer) aus.push({ id: 'klima-eintritt', bereich: 'luft', art: 'fehler', titel: 'Lufteintritt', wert: '', text: `Die Kühlung führt die Wärme nicht ab. Der Raum erwärmt sich um etwa ${s.anstieg.toLocaleString('de-DE', { maximumFractionDigits: 1 })} °C je Minute.`, vorschlag, quelle });
  else if (s.raum.max > EMPFOHLEN[1] + 0.5) {
    const zuWarm = s.racks.filter(r => r.max > EMPFOHLEN[1] + 0.5);
    const schlimm = s.raum.max > erlaubt[1] + 0.5;
    const rack = s.racks.find(r => r.id === s.raum.maxRack);
    aus.push({
      id: 'klima-eintritt', bereich: 'luft', art: schlimm ? 'fehler' : 'warnung', titel: 'Lufteintritt', wert: grad(s.raum.max), text: `${zuWarm.length === 1 ? `${rack?.name || 'Ein Schrank'} saugt` : `${zuWarm.length} Schränke saugen`} oben zu warme Luft an, geschätzt bis ${grad(s.raum.max)}. ${schlimm ? `Erlaubt sind ${grad(erlaubt[1])}.` : `Empfohlen sind höchstens ${grad(EMPFOHLEN[1])}.`}`,
      ziel: rack ? { art: 'platz', id: rack.id } : null, vorschlag, quelle,
    });
  } else aus.push({ id: 'klima-eintritt', bereich: 'luft', art: 'ok', titel: 'Lufteintritt', wert: grad(s.raum.max), text: `Alle Schränke saugen Luft unter ${grad(Math.max(EMPFOHLEN[1], Math.ceil(s.raum.max)))} an.`, quelle });
  if (!s.dauer) return aus;
  const l = ausfaelle(p, raum);
  const kuehler = l.filter(x => x.art === 'kuehler');
  const kritisch = kuehler.filter(x => x.sekunden !== null).sort((a, b) => a.sekunden - b.sekunden)[0];
  if (kritisch && kritisch.sekunden > 0) aus.push({ id: 'klima-ausfall', bereich: 'kuehlung', art: 'warnung', titel: 'Ausfall eines Kühlers', wert: dauerText(kritisch.sekunden), text: `Fällt ${kritisch.name} aus, erreicht der erste Schrank frühestens nach ${dauerText(kritisch.sekunden)} 32 °C. Das ist vorsichtig überschlagen, den genauen Verlauf rechnet der Bereich Klima.`, bereichOeffnen: 'klima', vorschlag: ergaenzen, quelle });
  else if (kuehler.length > 1 && !kritisch) aus.push({ id: 'klima-ausfall', bereich: 'kuehlung', art: 'ok', titel: 'Ausfall eines Kühlers', wert: 'abgedeckt', text: 'Fällt ein Kühler aus, bleiben alle Schränke unter 32 °C.', quelle });
  const strom = l.find(x => x.art === 'strom');
  if (strom && strom.sekunden !== null && strom.sekunden > 0) aus.push({ id: 'klima-strom', bereich: 'kuehlung', art: 'info', titel: 'Stromausfall der Kühlung', wert: dauerText(strom.sekunden), text: `Laufen die Server auf der USV weiter und die Kühler stehen, sind 32 °C nach etwa ${dauerText(strom.sekunden)} erreicht. Lüfter und Pumpen gehören deshalb an die USV.`, quelle });
  return aus;
}
REGELN.push(klimaRegeln);
