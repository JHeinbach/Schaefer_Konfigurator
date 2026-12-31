/* =====================================================================
   Prüfregeln der Klimasimulation (Anmeldung über ../regeln.js)
   ---------------------------------------------------------------------
   Eintritt zu warm    wärmster Eintritt nach der Schnellrechnung über dem empfohlenen oder erlaubten Bereich
   Ausfall             Zeit bis 32 °C, wenn ein Kühler oder der Strom der Kühlung ausfällt
   Gerechnet wird immer mit der Schnellrechnung: gleiche Planung, gleicher Hinweis. Genauer ist die Simulation im Modul Klima.
   ===================================================================== */
import { gaenge } from '../../../werkzeug/bau/raumplan.js';
import { kuehlerErgaenzen } from '../../../werkzeug/bau/raumpruefung.js';
import { raumWerte } from '../bruecke.js';
import { REGELN } from '../pruefung.js';
import { ANNAHME, EMPFOHLEN, KLASSEN } from './annahmen.js';
import { ausfaelle, schnell } from './index.js';

const grad = v => `${v.toLocaleString('de-DE', { maximumFractionDigits: 1 })} °C`;
/** So weit über 27 °C ist es ein Grenzfall: halbe typische Abweichung der Schnellrechnung von der Simulation */
const GRENZFALL = ANNAHME.unsicherheit / 2;
const UEBER = 0.05;   // ab hier zählt eine Grenze als überschritten, wie im Modul Klima (seite/klima/rechts.js)
/** Erwärmung ohne ausreichende Kühlung; kleine Werte je Stunde, damit nie „0 °C je Minute“ dasteht */
export const anstiegText = v => (v >= 0.95 ? `etwa ${grad(v)} je Minute` : `etwa ${grad(Math.max(0.1, v * 60))} je Stunde`);
export const dauerText = s => (s < 60 ? (Math.round(s) <= 1 ? '1 Sekunde' : `${Math.round(s)} Sekunden`) : s < 120 ? 'gut 1 Minute' : `${Math.floor(s / 60)} Minuten`);
/** Im Satz: Unter 10 Sekunden täuscht eine genaue Zahl mehr vor, als die Schnellrechnung hergibt */
const knappText = s => (s < 10 ? 'wenigen Sekunden' : dauerText(s));

export function klimaRegeln(p, raum) {
  const s = schnell(p, raum);
  if (s.fehler) return [{ id: 'klima-eintritt', bereich: 'luft', art: 'fehler', titel: 'Lufteintritt', wert: '', text: s.fehler, quelle: '' }];
  if (!s.racks.length || !(s.raum.waerme > 0.05)) return [];
  const aus = [];
  const erlaubt = KLASSEN[raum.klima?.klasse] || KLASSEN.A1;
  const quelle = 'Schnellrechnung, ASHRAE TC 9.9. Genauer im Modul Klima';
  const w = raumWerte(p, raum);
  const ohne = raum.w.einhausung !== 'kalt' && gaenge(w.plan, w).some(g => g.passt);
  const ergaenzen = raum.reihen.length && kuehlerErgaenzen(w.plan, w) ? { titel: 'Kühler ergänzen', befehl: 'kuehler.ergaenzen', args: { raum: raum.id } } : null;   // nur, wenn der Befehl etwas tut
  // Volle Drehzahl nur anbieten, wenn sie spürbar hilft
  const drehzahl = () => {
    if ((raum.klima?.luefter ?? 0) >= 100 || !raum.reihen.some(q => q.plaetze.some(t => t.typ === 'K'))) return null;
    const e = schnell(p, raum, { luefter: 100 });
    return e.dauer && (!s.dauer || e.raum.max < s.raum.max - 0.8) ? { titel: 'Kühler mit voller Drehzahl', befehl: 'klima.uebernehmen', args: { raum: raum.id, luefter: 100 } } : null;
  };
  // Offene Schränke zuerst schließen: die warme Luft strömt sonst durch sie zurück nach vorn
  const schotten = raum.reihen.length && w.schottung === 'nein' ? { titel: 'Blenden und Schottsets planen', befehl: 'klima.uebernehmen', args: { raum: raum.id, schottung: 'ja' } } : null;
  const zuWarmImRaum = !s.dauer || s.raum.max > EMPFOHLEN[1] + UEBER;
  const vorschlag = !zuWarmImRaum ? null : ohne ? { titel: 'Kaltgang einhausen', befehl: 'raum.aendern', args: { raum: raum.id, w: { einhausung: 'kalt' } } } : schotten || ergaenzen || drehzahl();
  if (!s.dauer && !(s.raum.kuehlungMax > 0)) {
    // Gar keine Kühlung im Raum: vielleicht übernimmt sie das Gebäude, deshalb kein Fehler
    aus.push({ id: 'klima-eintritt', bereich: 'luft', art: 'warnung', titel: 'Keine Kühlung geplant', wert: '', text: `Ohne Kühlung erwärmt sich der Raum um ${anstiegText(s.anstieg)}. Kühlt das Gebäude den Raum, bitte im Bereich Klima ein Umluftgerät eintragen.`, bereichOeffnen: 'klima', vorschlag, quelle });
  } else if (!s.dauer) aus.push({ id: 'klima-eintritt', bereich: 'luft', art: 'fehler', titel: 'Lufteintritt', wert: '', text: `Die Kühlung führt die Wärme nicht ab. Der Raum erwärmt sich um ${anstiegText(s.anstieg)}.`, vorschlag, quelle });
  else if (zuWarmImRaum) {
    const zuWarm = s.racks.filter(r => r.max > EMPFOHLEN[1] + UEBER);
    const schlimm = s.raum.max > erlaubt[1] + UEBER;
    const knapp = !schlimm && s.raum.max <= EMPFOHLEN[1] + GRENZFALL;
    const rack = s.racks.find(r => r.id === s.raum.maxRack);
    const wer = zuWarm.length === 1 ? `${rack?.name || 'Ein Schrank'} saugt` : `${zuWarm.length} Schränke saugen`;
    const grenze = schlimm ? `Erlaubt sind ${grad(erlaubt[1])}.` : `Empfohlen sind höchstens ${grad(EMPFOHLEN[1])}.`;
    aus.push({
      id: 'klima-eintritt', bereich: 'luft', art: schlimm ? 'fehler' : knapp ? 'info' : 'warnung', titel: 'Lufteintritt', wert: grad(s.raum.max), bereichOeffnen: 'klima',
      text: `${wer} oben zu warme Luft an, geschätzt bis ${grad(s.raum.max)}. ${grenze}${knapp ? ' Das ist ein Grenzfall, die Simulation im Bereich Klima rechnet genauer.' : ''}`,
      ziel: rack ? { art: 'platz', id: rack.id } : null, vorschlag, quelle,
    });
  } else aus.push({ id: 'klima-eintritt', bereich: 'luft', art: 'ok', titel: 'Lufteintritt', wert: grad(s.raum.max), text: `Der wärmste Eintritt liegt bei ${grad(s.raum.max)}. Empfohlen sind höchstens ${grad(EMPFOHLEN[1])}.`, quelle });
  if (s.raum.zuluft < EMPFOHLEN[0] - UEBER) {
    const zuKalt = s.raum.zuluft < erlaubt[0] - UEBER;
    aus.push({
      id: 'klima-kalt', bereich: 'luft', art: zuKalt ? 'warnung' : 'info', titel: 'Zuluft kälter als nötig', wert: grad(s.raum.zuluft), text: `${zuKalt ? `Erlaubt sind mindestens ${grad(erlaubt[0])}.` : `Empfohlen sind ${grad(EMPFOHLEN[0])} bis ${grad(EMPFOHLEN[1])}.`} Kältere Luft kostet Strom und bringt den Geräten nichts.`,
      vorschlag: { titel: `Zuluft auf ${grad(EMPFOHLEN[0])}`, befehl: 'klima.uebernehmen', args: { raum: raum.id, zuluft: EMPFOHLEN[0] } }, quelle,
    });
  }
  if (!s.dauer) return aus;
  const l = ausfaelle(p, raum);
  const kuehler = l.filter(x => x.art === 'kuehler');
  // Warnung nur, wenn die übrigen Kühler die Wärme gar nicht mehr schaffen. Sonst ist Reserve eine Entscheidung, wie beim Hinweis „Kühlung“
  const kritisch = kuehler.filter(x => x.sekunden !== null).sort((a, b) => a.sekunden - b.sekunden)[0];
  if (kritisch && kritisch.sekunden > 0) aus.push({ id: 'klima-ausfall', bereich: 'kuehlung', art: kritisch.dauer ? 'info' : 'warnung', titel: 'Ausfall eines Kühlers', wert: kritisch.sekunden < 10 ? 'unter 10 Sekunden' : dauerText(kritisch.sekunden), text: `Fällt ${kritisch.name} aus, erreicht der erste Schrank frühestens nach ${knappText(kritisch.sekunden)} 32 °C. Das ist vorsichtig überschlagen, den genauen Verlauf rechnet der Bereich Klima.`, bereichOeffnen: 'klima', vorschlag: ergaenzen, quelle });
  else if (kuehler.length > 1 && !kritisch) aus.push({ id: 'klima-ausfall', bereich: 'kuehlung', art: 'ok', titel: 'Ausfall eines Kühlers', wert: 'abgedeckt', text: 'Fällt ein Kühler aus, bleiben alle Schränke unter 32 °C.', quelle });
  const strom = l.find(x => x.art === 'strom');
  if (strom && strom.sekunden !== null && strom.sekunden > 0) aus.push({ id: 'klima-strom', bereich: 'kuehlung', art: 'info', titel: 'Stromausfall der Kühlung', wert: strom.sekunden < 10 ? 'unter 10 Sekunden' : dauerText(strom.sekunden), text: `Laufen die Server auf der USV weiter und die Kühler stehen, sind 32 °C frühestens nach ${knappText(strom.sekunden)} erreicht. Lüfter und Pumpen gehören deshalb an die USV.`, quelle });
  return aus;
}
REGELN.push(klimaRegeln);
