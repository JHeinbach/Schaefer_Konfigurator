/* =====================================================================
   Rechenweg zu Hinweisen, die nicht aus kern/regeln stammen
   ---------------------------------------------------------------------
   rechenweg(p, raum, x) → { rechnung: [[Name, Wert]], ziel?, vorschlag? }
   Für die Prüfungen aus werkzeug/bau/raumpruefung.js (strom, pdu, usv, kuehlung, wasser, hoehe), die Hinweise am Schrank (schrankwerte.js) und die Klimaregeln.
   Jede Zahl kommt aus derselben Funktion wie der Hinweis selbst.
   ===================================================================== */
import { RUECKLUFT, engpass } from '../../../werkzeug/bau/auslegung.js';
import { bodenFuerWasser, rohrnetzDaten, zaehlen } from '../../../werkzeug/bau/raumplan.js';
import { hoeheTechnik, zonen } from '../../../werkzeug/bau/raumpruefung.js';
import { EMPFOHLEN, KRITISCH } from '../luft/annahmen.js';
import { ausfaelle, schnell } from '../luft/index.js';
import { schrankVon } from '../modell.js';
import { auslastung } from '../schrankwerte.js';
import { de, kw, mm, prozent } from './hinweis.js';
import { lageVon } from './lage.js';

const grad = v => `${de(v, 1)} °C`;
const schrankZiel = t => (t ? { art: 'schrank', id: t.schrank.id } : null);

/** Stromversorgung eines Schranks */
function stromZeilen(name, s) {
  return [
    ['Schrank', name], ['Übliche Last', kw(s.watt / 1000)],
    ...(s.max ? [[s.name, `${kw(s.max)}${s.art === 'pdu' && s.wege === 2 ? ' je PDU' : ''}`], [s.wege === 2 ? 'Auslastung, wenn ein Weg ausfällt' : 'Auslastung', prozent(s.anteil)]] : []),
    ...(s.wo && s.anteil ? [['Engste Stelle', engpass(s.wo)]] : []),
    ...(s.hoechst && !s.hoechst.passt && s.hoechst.wo ? [['Bei Höchstlast', engpass(s.hoechst.wo)]] : []),
  ];
}

const WEGE = {
  strom(p, raum, x, l) {
    const t = [...l.typen].filter(q => q.inReihe && q.daten.v.pdus !== '0' && q.daten.pdu.nr).sort((a, b) => b.daten.pdu.last - a.daten.pdu.last)[0];
    return t ? { ziel: schrankZiel(t), rechnung: stromZeilen(t.name, auslastung(p, t.schrank).strom) } : {};
  },
  pdu(p, raum, x, l) {
    const ohne = l.typen.filter(t => t.daten.v.pdus === '0' && !t.daten.strom?.kw && t.daten.bedarf.watt > 0);
    const [t] = ohne;
    return t ? { ziel: schrankZiel(t), rechnung: ohne.slice(0, 4).map(q => [q.name, `${kw(q.daten.bedarf.watt / 1000)} ohne Steckdosenleiste`]), vorschlag: { titel: `Zwei PDUs in ${t.name}`, befehl: 'schrank.aendern', args: { schrank: t.schrank.id, werte: { pdus: '2' } } } } : {};
  },
  usv(p, raum, x, l) {
    const z = zaehlen(l.plan, l.w);
    const module = l.typen.reduce((a, t) => a + t.zahl * t.daten.b.plaetze.filter(q => q.id === 'uv').length, 0);
    return { rechnung: [['Last der Technik', kw(z.it / 1000)], ['Leistungsmodule', module ? `${de(module)} Mal 25 kW = ${kw(module * 25)}` : 'keine']] };
  },
  kuehlung(p, raum, x, l) {
    const zo = zonen(l.plan, l.w).filter(q => q.watt > 500 || q.kuehler);
    return {
      rechnung: zo.flatMap(q => [
        [`${q.name}: Wärme`, kw(q.watt / 1000)],
        [`${q.name}: Kühlung`, q.kuehler ? `${de(q.kuehler)} Kühler, zusammen ${kw(q.kw)}` : 'keine'],
        ...(q.kuehler > 1 ? [[`${q.name}: ein Kühler fällt aus`, kw(q.kw - q.groesster)]] : []),
      ]).concat([['Rückluft', `${RUECKLUFT} °C`]]),
    };
  },
  wasser(p, raum, x, l) {
    const n = bodenFuerWasser(l.plan, l.w);
    if (l.w.kuehlerart === 'dx') return { rechnung: [['Doppelboden', raum.doppelboden ? mm(raum.doppelboden) : 'keiner'], ['Nötig für die Leitungen', mm(n)]] };
    const r = rohrnetzDaten(l.plan, l.w);
    return { rechnung: [['Wassermenge', `${de(zaehlen(l.plan, l.w).wasser, 1)} m³/h`], ['Hauptleitung', `DN ${r.haupt.dn}, mit Dämmung ${mm(r.haupt.aussen)}`], ['Doppelboden', raum.doppelboden ? mm(raum.doppelboden) : 'keiner'], ['Nötig für die Rohre', mm(n)]] };
  },
  hoehe(p, raum, x, l) {
    const oben = hoeheTechnik(l.w);
    const wege = !raum.doppelboden && (l.w.trasse === 'ohne' || l.w.stromtrasse !== 'ja');
    return {
      rechnung: [['Höhe der Schränke', mm(Number(l.w.hoehe))], ['Oberkante mit Trassen und Dach', mm(oben)], ['Raumhöhe', mm(raum.hoehe)]],
      vorschlag: x.art !== 'ok' && wege ? { titel: 'Trassen über die Schränke', befehl: 'raum.aendern', args: { raum: raum.id, w: { trasse: l.w.trasse === 'ohne' ? 'gelb' : l.w.trasse, stromtrasse: 'ja' } } } : null,
    };
  },
};

function klima(p, raum) {
  const s = schnell(p, raum);
  if (s.fehler || !s.racks?.length) return {};
  return {
    rechnung: [
      ['Wärme im Raum', kw(s.raum.waerme)], ...(s.raum.kuehlungMax ? [['Kühlleistung bei der erwarteten Rückluft', kw(s.raum.kuehlungMax)]] : []), ['Zuluft', grad(s.raum.zuluft)],
      ...(s.raum.luftbilanz ? [['Luft der Geräte zu Luft der Kühler', prozent(s.raum.luftbilanz)]] : []),
      ...(s.dauer && s.raum.max !== null ? [['Wärmster Eintritt', grad(s.raum.max)]] : []), ['Empfohlen', `${EMPFOHLEN[0]} bis ${EMPFOHLEN[1]} °C`],
    ],
  };
}

/** Was passiert, wenn ein Kühler oder der Strom der Kühlung ausfällt */
function ausfall(p, raum, x) {
  const l = ausfaelle(p, raum).filter(q => (x.id === 'klima-strom' ? q.art === 'strom' : q.art === 'kuehler'));
  const zeit = q => (q.sekunden === null ? `bleibt unter ${KRITISCH} °C` : `${KRITISCH} °C nach ${q.sekunden < 10 ? 'weniger als 10' : de(q.sekunden)} s`);
  const wie = q => (q.dauer ? `, danach höchstens ${grad(q.max)}` : ', danach immer wärmer');
  return { rechnung: [['Heute am wärmsten Eintritt', grad(schnell(p, raum).raum.max)], ...[...l].sort((a, b) => (a.sekunden ?? 1e9) - (b.sekunden ?? 1e9)).slice(0, 5).map(q => [`${q.name} fällt aus`, `${zeit(q)}${wie(q)}`])] };
}

export function rechenweg(p, raum, x) {
  if (x.id === 'klima-ausfall' || x.id === 'klima-strom') return ausfall(p, raum, x);
  if (WEGE[x.id]) return WEGE[x.id](p, raum, x, lageVon(p, raum));
  if (x.id.startsWith('klima-')) return klima(p, raum);
  if (x.ziel?.art === 'schrank' && /^(strom|dosen)/.test(x.id)) {
    const schrank = schrankVon(p, x.ziel.id);
    if (!schrank) return {};
    const a = auslastung(p, schrank);
    if (x.id.startsWith('strom-ohne')) return { rechnung: [['Schrank', schrank.name], ['Technik', kw(a.d.bedarf.watt / 1000)]], vorschlag: { titel: 'Zwei PDUs einbauen', befehl: 'schrank.aendern', args: { schrank: schrank.id, werte: { pdus: '2' } } } };
    return { rechnung: stromZeilen(schrank.name, a.strom) };
  }
  if (x.ziel?.art === 'schrank' && x.id.startsWith('kuehlung')) {
    const schrank = schrankVon(p, x.ziel.id);
    const a = schrank && auslastung(p, schrank).kuehlung;
    return a ? { rechnung: [['Schrank', schrank.name], ['Wärme der Geräte', kw(a.kw)], ['Kühlung im Schrank', kw(a.max || 0)]] } : {};
  }
  return {};
}
