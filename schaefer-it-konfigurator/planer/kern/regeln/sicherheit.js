/* =====================================================================
   Prüfregeln: Potentialausgleich, Brandfrüherkennung, Löschung
   ===================================================================== */
import { REGELN } from '../pruefung.js';
import { aufzaehlen, de, hinweis } from './hinweis.js';
import { lageVon } from './lage.js';

/** Bis zu dieser Höhe genügt eine dünnere Erdleitung [47] */
const HE_KLEIN = 21;
const erkennt = t => t.daten.b.plaetze.some(q => q.id === 'xt') || (t.daten.v.brand != null && t.daten.v.brand !== 'ohne');

export function sicherheitRegeln(p, raum) {
  const l = lageVon(p, raum);
  if (!l.typen.length) return [];
  const aus = [];
  const alle = l.typen.map(t => ({ t, he: Math.max(0, ...t.daten.felder) }));
  const zahl = f => alle.filter(f).reduce((a, x) => a + x.t.zahl, 0);
  const klein = zahl(x => x.he <= HE_KLEIN);
  const gross = zahl(x => x.he > HE_KLEIN);
  const schraenke = n => `${de(n)} ${n === 1 ? 'Schrank' : 'Schränke'}`;
  aus.push(hinweis('potentialausgleich', 'info', 'Potentialausgleich', {
    wert: schraenke(klein + gross),
    text: `${[gross && `${schraenke(gross)} mit 16 mm²`, klein && `${schraenke(klein)} mit 4 mm²`].filter(Boolean).join(' und ')} an den Potentialausgleich anschließen.${l.typen.some(t => t.schrank.produkt === 'is1-rack') ? ' Im IS-1 Rack ist das Erdungsset schon montiert.' : ''} Den Anschluss macht eine Elektrofachkraft.`,
    rechnung: [...(gross ? [['Schränke über 21 HE', `${de(gross)} Mal 16 mm² Kupfer`]] : []), ...(klein ? [['Schränke bis 21 HE', `${de(klein)} Mal 4 mm² Kupfer`]] : []), ['Geräte und Metallteile', 'mindestens 4 mm²']],
  }));

  const inReihen = l.typen.filter(t => t.inReihe);
  const racks = raum.reihen.reduce((a, q) => a + q.plaetze.filter(t => t.typ !== 'K' && t.typ !== 'L').length, 0);
  const geplant = raum.w.brand !== 'ohne' && racks > 0;
  const reihenOffen = racks > 0 && !geplant && !inReihen.some(erkennt);
  const freiOffen = l.typen.filter(t => !t.inReihe && t.daten.s.watt > 0 && !erkennt(t));
  if (reihenOffen) {
    aus.push(hinweis('brand', 'warnung', 'Keine Brandfrüherkennung', {
      text: `${schraenke(racks)} in den Reihen ${racks === 1 ? 'ist' : 'sind'} nicht überwacht.`, vorschlag: { titel: 'Brandfrüherkennung planen', befehl: 'raum.aendern', args: { raum: raum.id, w: { brand: '1' } } },
      rechnung: [['Schränke in Reihen', de(racks)], ['Ein Gerät überwacht', 'bis zu 5 Schränke'], ['Nötig', `${de(Math.ceil(racks / 5))} TITANUS RACK·SENS`]],
    }));
  } else if (freiOffen.length) {
    aus.push(hinweis('brand', 'info', 'Brandfrüherkennung', { id: 'brand-frei', text: `Ohne Überwachung: ${aufzaehlen(freiOffen.map(t => t.name))}. In freie Schränke lässt sich TITANUS RACK·SENS einzeln einbauen.`, ziel: { art: 'schrank', id: freiOffen[0].schrank.id } }));
  } else if (geplant || l.typen.some(erkennt)) {
    aus.push(hinweis('brand', 'ok', 'Brandfrüherkennung', { wert: 'geplant', text: geplant ? `${de(Math.ceil(racks / 5))} TITANUS RACK·SENS für ${schraenke(racks)}.` : '', rechnung: geplant ? [['Schränke in Reihen', de(racks)], ['Ein Gerät überwacht', 'bis zu 5 Schränke'], ['Geplant', de(Math.ceil(racks / 5))]] : [] }));
  }
  const loescht = l.typen.filter(t => String(t.daten.v.brand) === '2');
  const ohne = l.typen.filter(t => !loescht.includes(t) && t.daten.s.watt > 0);
  if (ohne.length) aus.push(hinweis('loeschung', 'info', 'Löschung klären', { text: 'Die Früherkennung meldet einen Brand, löscht ihn aber nicht. Bitte mit dem Brandschutz des Gebäudes klären, ob eine Gaslöschung nötig ist.' }));
  else if (loescht.length) aus.push(hinweis('loeschung', 'ok', 'Löschung', { wert: 'eingebaut', text: `${aufzaehlen(loescht.map(t => t.name))}: Früherkennung und Löschung sind eingebaut.` }));
  return aus;
}
REGELN.push(sicherheitRegeln);
