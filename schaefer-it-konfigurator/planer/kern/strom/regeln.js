/* =====================================================================
   Prüfregeln für Strom und Verkabelung (Anmeldung über ../regeln.js)
   ---------------------------------------------------------------------
   Die Prüfung der einzelnen PDU und der USV-Leistung steht schon in werkzeug/bau/raumpruefung.js. Hier kommt dazu, was den ganzen Raum betrifft:
   strom-verteilung   Verteilung, Zuleitung oder USV überlastet, auch wenn ein Weg ausfällt
   strom-weg-b        Schränke mit nur einem Stromweg, Technik mit nur einem Netzteil
   strom-schieflast   ungleiche Phasen
   strom-autonomie    Batterie reicht nicht für die gewünschte Zeit
   strom-leitung      Zuleitung zu lang oder zu dünn
   kabel-trasse       Rinne über 70 % voll · kabel-ports Anschlüsse ohne Switch · strom-gesetz Energieeffizienzgesetz
   ===================================================================== */
import { schrankDaten } from '../bruecke.js';
import { REGELN } from '../pruefung.js';
import { schrankVon } from '../modell.js';
import { techVon } from '../technik.js';
import { kabelplan } from '../verkabelung.js';
import { betrieb, stromVon, teilName, versorgung, zeitText } from './aufbau.js';
import { energie, gesetz } from './energie.js';
import { phasenAusgleichen } from './phasen.js';
import { SCHIEFLAST_MAX } from './werte.js';

const de = (v, s = 0) => v.toLocaleString('de-DE', { maximumFractionDigits: s });
const mehr = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;
const namen = l => `${l.slice(0, 3).join(', ')}${l.length > 3 ? ` und ${l.length === 4 ? 'eine' : l.length - 3} weitere` : ''}`;
/** Technik, deren Ausfall auffällt: ohne Konsolen und Kleingeräte */
const WICHTIG = ['server', 'ki', 'speicher', 'netz'];

export function stromRegeln(p, raum) {
  const v = versorgung(p, raum);
  if (v.leer) return [];
  const aus = [];
  const s = stromVon(raum);

  // Überlast im Betrieb und bei Ausfall eines Weges. Einzelne PDUs prüft schon „Strom je Rack“
  const haupt = id => !id.includes('|');
  const faelle = [['', betrieb(v, new Set())], ...(v.zweiWege ? [['Fällt Weg A aus: ', betrieb(v, new Set(['uvA']))], ['Fällt Weg B aus: ', betrieb(v, new Set(['uvB']))]] : [])];
  const schlecht = faelle.find(([, b]) => b.ueber.some(haupt));
  if (schlecht) {
    const [wann, b] = schlecht;
    const l = b.ueber.filter(haupt);
    aus.push({ id: 'strom-verteilung', bereich: 'strom', art: 'fehler', titel: 'Stromverteilung', wert: `${de(100 * b.last[l[0]])} %`, text: `${wann}${namen(l.map(id => teilName(v, id)))} überlastet.`, vorschlag: s.aufbau.nenn[l[0]] ? { titel: 'Vorschlag nehmen', befehl: 'strom.nennstrom', args: { raum: raum.id, verteilung: l[0] } } : s.aufbau.module && /^usv/.test(l[0]) ? { titel: 'Module anpassen', befehl: 'strom.aufbau', args: { raum: raum.id, module: null } } : null, quelle: 'DIN VDE 0100-430: Ib ≤ In ≤ Iz' });
  }

  // Ein Weg oder ein Netzteil
  if (v.zweiWege) {
    const ein = v.verbraucher.filter(x => x.art === 'rack' && x.wege === 1 && String(schrankVon(p, x.schrank)?.werte.pdus ?? '1') !== '0');   // ganz ohne PDU meldet schon die Regel „Steckdosenleisten“
    const typen = [...new Set(ein.map(x => x.schrank))].map(id => schrankVon(p, id));
    if (ein.length) aus.push({ id: 'strom-weg-b', bereich: 'strom', art: 'warnung', titel: 'Zweiter Stromweg fehlt', wert: mehr(ein.length, 'Schrank', 'Schränke'), text: `${namen(ein.map(x => x.name))}: nur eine Zuleitung. Fällt Weg A aus, steht die Technik.`, ziel: { art: ein[0].schrank && raum.objekte.some(o => o.id === ein[0].id) ? 'objekt' : 'platz', id: ein[0].id }, vorschlag: typen.length === 1 && String(typen[0].werte.pdus) === '1' ? { titel: 'Zweite PDU einbauen', befehl: 'schrank.aendern', args: { schrank: typen[0].id, werte: { pdus: '2' } } } : null });
    const knapp = v.verbraucher.filter(x => x.kwEinWeg !== null && x.kwEinWeg !== undefined && x.wege === 2 && x.watt > x.kwEinWeg * 1000 * 1.001);
    if (knapp.length) aus.push({ id: 'strom-ein-weg', bereich: 'strom', art: 'warnung', titel: 'Netzteile bei Ausfall', wert: `${de(knapp[0].kwEinWeg)} kW`, text: `${namen(knapp.map(x => x.name))}: Fällt ein Stromweg aus, liefern die übrigen Powershelves ${de(knapp[0].kwEinWeg)} kW, gebraucht werden ${de(knapp[0].watt / 1000, 1)} kW.` });
    const einzeln = [];
    for (const id of new Set(v.verbraucher.filter(x => x.art === 'rack' && x.wege === 2).map(x => x.schrank))) {
      const schrank = schrankVon(p, id);
      const n = schrankDaten(p, schrank).b.plaetze.filter(q => { const t = techVon(q.id); return t && WICHTIG.includes(t.gruppe) && t.netzteile === 1; }).length;
      if (n) einzeln.push(`${schrank.name}: ${mehr(n, 'Gerät', 'Geräte')}`);
    }
    if (einzeln.length) aus.push({ id: 'strom-ein-netzteil', bereich: 'strom', art: 'info', titel: 'Nur ein Netzteil', wert: '', text: `${namen(einzeln)}. Diese Geräte fallen mit Weg A aus. Ein Netzumschalter im Schrank hilft.` });
  }

  const alles = v.schieflast.alles;
  const mittel = v.normal.kw.uvA + (v.normal.kw.uvB || 0);
  if (alles > SCHIEFLAST_MAX && mittel > 5) {
    const e = phasenAusgleichen(v.verbraucher, s.phasen);
    aus.push({ id: 'strom-schieflast', bereich: 'strom', art: 'info', titel: 'Phasen ungleich belastet', wert: `${de(alles)} %`, text: `Eine Phase trägt ${de(alles)} % mehr als der Durchschnitt.${e.besser ? ` Möglich sind ${de(e.nachher)} %.` : ''}`, vorschlag: e.besser ? { titel: 'Phasen ausgleichen', befehl: 'strom.phasen.ausgleichen', args: { raum: raum.id } } : null, quelle: 'Hinweis ab 20 %, Annahme' });
  }

  for (const u of Object.values(v.usv)) {
    if (u.geplantBatterien && u.minuten !== null && u.minuten < s.aufbau.minuten * 0.95) aus.push({ id: `strom-autonomie-${u.weg}`, bereich: 'strom', art: 'info', titel: 'Batteriezeit', wert: `etwa ${zeitText(u.minuten)}`, text: `Gewünscht sind ${de(s.aufbau.minuten)} Minuten. Dafür braucht es etwa ${u.batterienNoetig} statt ${u.batterien} Batteriemodule. Verbindlich ist die Tabelle des Herstellers.`, quelle: 'Näherung, Kapazität je Modul ist eine Annahme' });
  }

  const lang = v.anschluesse.filter(a => !a.leitung.passt && a.v.watt > 0);
  if (lang.length) aus.push({ id: 'strom-leitung', bereich: 'strom', art: 'warnung', titel: 'Zuleitung', wert: mehr(lang.length, 'Kabel', 'Kabel'), text: `${namen(lang.map(a => a.v.name))}: Strom oder Spannungsfall passt mit keinem üblichen Querschnitt.`, quelle: 'DIN VDE 0298-4' });

  const g = gesetz(p, raum, energie(p, raum));
  if (g.betroffen) { const l = g.punkte.filter(x => x.art === 'warnung'); aus.push({ id: 'strom-gesetz', bereich: 'strom', art: 'info', titel: 'Energieeffizienzgesetz', wert: `${de(g.leistung)} kW`, text: `${p.raeume.length > 1 ? 'Alle Räume im Angebot zählen zusammen. ' : ''}Ab ${g.schwelle} kW gilt das Gesetz.${l.length ? ` Noch offen: ${l.map(x => x.name).join(', ')}.` : ''}`, quelle: g.name }); }
  return aus;
}

export function kabelRegeln(p, raum) {
  if (!raum.reihen.length && !raum.objekte.length) return [];
  const k = kabelplan(p, raum);
  if (!k.kabel.length) return [];
  const aus = [];
  const voll = k.trassen.filter(t => t.anteil > 1);
  if (voll.length) {
    const { w } = raum;
    const strom = voll[0].art === 'strom';
    const vorschlag = strom && w.stromtrasse !== 'ja' && Number(raum.hoehe) >= Number(w.hoehe) + 400 ? { titel: 'Strom über die Schränke', befehl: 'raum.aendern', args: { raum: raum.id, w: { stromtrasse: 'ja' } } }
      : !strom && w.trasse !== 'ohne' && w.trassenbreite !== '300' ? { titel: 'Trasse 300 mm', befehl: 'raum.aendern', args: { raum: raum.id, w: { trassenbreite: '300' } } } : null;
    aus.push({ id: 'kabel-trasse', bereich: 'kabel', art: 'warnung', titel: 'Kabelweg zu voll', wert: `${de(100 * voll[0].anteil)} %`, text: `${namen(voll.map(t => t.name))}. Mit 30 % Reserve passen nicht alle Kabel hinein.`, vorschlag, quelle: 'Platzbedarf d² je Kabel, 30 % Reserve (Leitfaden für Kabeltragsysteme)' });
  }
  const offen = k.offen.filter(t => /ohne/.test(t));
  if (offen.length) aus.push({ id: 'kabel-ports', bereich: 'kabel', art: 'info', titel: 'Datenanschlüsse', wert: '', text: offen.join(' ') });
  return aus;
}
REGELN.push(stromRegeln, kabelRegeln);
