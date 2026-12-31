/* =====================================================================
   Prüfregeln: Gewicht, Boden, Kippen
   ---------------------------------------------------------------------
   traglast       Geräte im Schrank gegen die Traglast, auf Lenkrollen 300 kg
   punktlast      Last je Fuß gegen die Klasse des Doppelbodens: F = m · 9,81 / 4 · u, Nennlast = Bruchlast der Klasse / Sicherheit (DIN EN 12825)
   flaechenlast   Last je m² auf der Rohdecke, der Schrank verteilt sich auf seine Fläche und die halben Gänge davor und dahinter
   kippen         schwerstes Gerät ganz herausgezogen: haltendes gegen kippendes Moment um die vorderen Füße
   schwerpunkt    Schweres sitzt oben (Rechnung in ../schrankwerte.js)
   ===================================================================== */
import { PLATZ } from '../../../werkzeug/bau/raumplan.js';
import { ausfuehren } from '../befehle.js';
import { ANNAHME } from '../luft/annahmen.js';
import { REGELN } from '../pruefung.js';
import { schrankVon } from '../modell.js';
import { KOPFLAST, auslastung, schrankHinweise } from '../schrankwerte.js';
import { techVon } from '../technik.js';
import { BRUCHLAST, grenzenVon } from './grenzen.js';
import { aufzaehlen, de, hinweis, kg, mm } from './hinweis.js';
import { lageVon } from './lage.js';

const G = 9.81;
/** Abstand der Füße von der Schrankfront in mm (Annahme) */
const FUSS = 60;

/** Gewicht eines Schranks mit Geräten in kg, Zahl seiner Füße und Herkunft des Leergewichts */
export function gewichtVon(t, g) {
  const { daten } = t;
  const teile = Math.max(1, Math.round(daten.masse.breite / 900));
  const leer = daten.leergewicht ?? g.leergewicht * teile;
  return { leer, geraete: daten.s.kg, summe: leer + daten.s.kg, fuesse: 4 * teile, geschaetzt: daten.leergewicht == null };
}
const gewichtZeilen = (t, m) => [['Schrank', t.name], ['Geräte', kg(m.geraete)], [m.geschaetzt ? 'Leergewicht (Annahme)' : 'Leergewicht', kg(m.leer)]];

function traglast(l) {
  const mit = l.typen.filter(t => t.daten.traglast);
  if (!mit.length) return [];
  const zeilen = t => [['Geräte im Schrank', kg(t.daten.s.kg)], ['Traglast', `${kg(t.daten.traglast)}${t.daten.v.stand === 'rollen' ? ' auf Lenkrollen' : ''}`], ['Auslastung', `${de(t.daten.s.kg / t.daten.traglast * 100)} %`]];
  const zuviel = mit.filter(t => t.daten.s.kg > t.daten.traglast);
  if (zuviel.length) {
    return zuviel.map(t => hinweis('traglast', 'fehler', `${t.name} ist zu schwer`, {
      id: `traglast-${t.schrank.id}`, wert: `${de(t.daten.s.kg)} von ${kg(t.daten.traglast)}`, ziel: { art: 'schrank', id: t.schrank.id }, rechnung: zeilen(t),
      text: `Die Geräte wiegen ${kg(t.daten.s.kg)}, der Schrank trägt ${t.daten.v.stand === 'rollen' ? 'auf Lenkrollen nur ' : ''}${kg(t.daten.traglast)}.`,
      vorschlag: t.daten.v.stand === 'rollen' && t.daten.s.kg <= 1800 ? { titel: 'Füße statt Rollen', befehl: 'schrank.aendern', args: { schrank: t.schrank.id, werte: { stand: 'fuesse' } } } : null,
    }));
  }
  const schwer = [...mit].sort((a, b) => b.daten.s.kg / b.daten.traglast - a.daten.s.kg / a.daten.traglast)[0];
  return [hinweis('traglast', 'ok', 'Traglast der Schränke', { wert: `${de(schwer.daten.s.kg)} von ${kg(schwer.daten.traglast)}`, text: `Am stärksten belastet ist ${schwer.name}.`, ziel: { art: 'schrank', id: schwer.schrank.id }, rechnung: zeilen(schwer) })];
}

function boden(raum, l, g) {
  const stehend = l.typen.filter(t => t.daten.eintrag.aufstellung === 'boden');
  if (!stehend.length) return [];
  const aus = [];
  const je = stehend.map(t => ({ t, m: gewichtVon(t, g) }));
  if (raum.doppelboden > 0) {
    const nenn = BRUCHLAST[g.bodenklasse] / g.sicherheit;
    const last = q => q.m.summe * G / q.m.fuesse * g.ungleich / 1000;
    const q = [...je].sort((a, b) => last(b) - last(a))[0];
    const F = last(q);
    const zuviel = je.filter(x => last(x) > nenn + 1e-9);
    const klasse = Object.keys(BRUCHLAST).map(Number).find(k => BRUCHLAST[k] / g.sicherheit >= F);
    aus.push(hinweis('punktlast', zuviel.length ? 'warnung' : 'ok', 'Last auf dem Doppelboden', {
      wert: `${de(F, 1)} von ${de(nenn, 1)} kN je Fuß`, ziel: { art: 'schrank', id: q.t.schrank.id },
      text: zuviel.length ? `${aufzaehlen(zuviel.map(x => x.t.name))}: Ein Fuß drückt mit bis zu ${de(F, 1)} kN auf den Boden, Klasse ${g.bodenklasse} trägt ${de(nenn, 1)} kN. ${klasse ? '' : 'Hier braucht es eine Unterkonstruktion oder Platten, die die Last verteilen.'}`.trim() : `Doppelboden der Klasse ${g.bodenklasse} trägt den schwersten Schrank, ${q.t.name}.`,
      vorschlag: zuviel.length && klasse ? { titel: `Doppelboden Klasse ${klasse} planen`, befehl: 'pruefung.grenze', args: { raum: raum.id, name: 'bodenklasse', wert: klasse }, nurEinzeln: true } : null,
      rechnung: [...gewichtZeilen(q.t, q.m), ['Last je Fuß', `${de(q.m.summe)} · 9,81 / ${q.m.fuesse} · ${de(g.ungleich, 2)} = ${de(F, 2)} kN`], [`Klasse ${g.bodenklasse}, Nennlast`, `${BRUCHLAST[g.bodenklasse]} / ${g.sicherheit} = ${de(nenn, 2)} kN`]],
    }));
  }
  const flaeche = q => q.t.daten.masse.breite * (q.t.daten.masse.tiefe + (PLATZ.vorn + PLATZ.hinten) / 2) / 1e6;
  const druck = q => q.m.summe * G / 1000 / flaeche(q);
  const q = [...je].sort((a, b) => druck(b) - druck(a))[0];
  const kn = druck(q);
  const bekannt = g.deckenlast > 0;
  aus.push(hinweis('flaechenlast', !bekannt ? 'info' : kn > g.deckenlast ? 'warnung' : 'ok', 'Last auf der Rohdecke', {
    wert: `${de(kn, 1)} kN/m²`, ziel: { art: 'schrank', id: q.t.schrank.id }, bereichOeffnen: null,
    text: bekannt ? `${q.t.name} belastet die Decke mit ${de(kn, 1)} kN/m², zulässig sind ${de(g.deckenlast, 1)}.` : 'Bitte vom Statiker bestätigen lassen, dass die Decke diese Last trägt.',
    rechnung: [...gewichtZeilen(q.t, q.m), ['Verteilfläche mit halben Gängen', `${de(q.t.daten.masse.breite)} × ${mm(q.t.daten.masse.tiefe + (PLATZ.vorn + PLATZ.hinten) / 2)}`], ['Last je m²', `${de(q.m.summe)} · 9,81 / ${de(flaeche(q), 2)} m² = ${de(kn, 1)} kN/m²`], ['Zulässig', bekannt ? `${de(g.deckenlast, 1)} kN/m²` : 'noch nicht bekannt']],
  }));
  return aus;
}

/** Sicherheit gegen Kippen, wenn das ungünstigste Gerät ganz herausgezogen ist. null = nichts Schweres da */
export function kippen(t, g) {
  const d = t.daten;
  const vorn = ANNAHME.frontraum * 1000;
  const m = gewichtVon(t, g);
  const geraete = d.b.plaetze.map(q => {
    const tech = techVon(q.id);
    const masse = q.einbau?.kg ?? tech?.kg ?? 0;
    return { name: q.einbau?.name || tech?.name || '', masse, tiefe: tech?.tiefe || 0, einbau: q.einbau };
  }).filter(q => q.masse >= 5 && q.tiefe > 200);
  const haelt = m.leer * (d.masse.tiefe / 2 - FUSS) + geraete.reduce((a, q) => a + q.masse * (vorn + q.tiefe / 2 - FUSS), 0);
  let schlimm = null;
  for (const q of geraete) {
    const arm = q.tiefe / 2 - vorn + FUSS;
    if (arm <= 0) continue;
    const halten = haelt - q.masse * (vorn + q.tiefe / 2 - FUSS);
    const s = halten / (q.masse * arm);
    if (!schlimm || s < schlimm.sicherheit) schlimm = { ...q, arm, halten, kippen: q.masse * arm, sicherheit: s, leer: m };
  }
  return schlimm;
}

function kippgefahr(raum, l, g) {
  const angereiht = new Set(raum.reihen.filter(q => q.plaetze.filter(x => x.typ !== 'L').length > 1).flatMap(q => q.plaetze.map(x => x.id)));
  const einzeln = l.typen.filter(t => t.daten.eintrag.aufstellung === 'boden' && t.daten.felder.length && t.orte.some(o => !angereiht.has(o.id)));
  if (!einzeln.length) return l.typen.length ? [hinweis('kippen', 'ok', 'Kippgefahr', { wert: 'angereiht', text: 'Alle Schränke stehen in Reihen und halten sich gegenseitig.' })] : [];
  const aus = [];
  for (const t of einzeln) {
    const k = kippen(t, g);
    if (!k || k.sicherheit >= g.kippen) continue;
    aus.push(hinweis('kippen', 'warnung', `${t.name} kann kippen`, {
      id: `kippen-${t.schrank.id}`, wert: `Sicherheit ${de(k.sicherheit, 1)}`, ziel: { art: 'schrank', id: t.schrank.id },
      text: `Wird ${k.name || 'das schwerste Gerät'} mit ${kg(k.masse)} ganz herausgezogen, steht der Schrank nicht sicher. Bitte am Boden oder an der Wand befestigen.`,
      rechnung: [...gewichtZeilen(t, k.leer), ['Herausgezogen', `${k.name || 'Gerät'}, ${kg(k.masse)}`], ['Haltendes Moment', `${de(k.halten * G / 1e3)} Nm`], ['Kippendes Moment', `${de(k.kippen * G / 1e3)} Nm`], ['Sicherheit', `${de(k.sicherheit, 2)}, nötig ${de(g.kippen, 1)}`]],
    }));
  }
  return aus.length ? aus : [hinweis('kippen', 'ok', 'Kippgefahr', { wert: 'sicher', text: 'Auch mit dem schwersten Gerät ganz herausgezogen kippt kein einzelner Schrank.' })];
}

/** „Geräte ordnen“ nur anbieten, wenn der Schwerpunkt danach stimmt */
function ordnen(p, id) {
  try {
    const args = { schrank: id, wie: 'gewicht' };
    const neu = ausfuehren(p, 'einbau.ordnen', args).projekt;
    const s = auslastung(neu, schrankVon(neu, id)).schwerpunkt;
    return s && s.anteil <= KOPFLAST ? { titel: 'Schweres nach unten', befehl: 'einbau.ordnen', args } : null;
  } catch {
    return null;
  }
}
function schwerpunkt(p, l) {
  const aus = [];
  for (const t of l.typen) {
    const h = schrankHinweise(p, t.schrank).find(x => x.id.startsWith('schwerpunkt'));
    if (!h) continue;
    const s = auslastung(p, t.schrank).schwerpunkt;
    aus.push(hinweis('schwerpunkt', 'warnung', `${t.name}: Schweres sitzt oben`, {
      id: `schwerpunkt-${t.schrank.id}`, text: h.text, wert: `${de(s.mm / 1000, 2)} m`, ziel: { art: 'schrank', id: t.schrank.id }, vorschlag: ordnen(p, t.schrank.id),
      rechnung: [['Schwerpunkt der Geräte', mm(s.mm)], ['Höhe des Schranks', mm(t.daten.masse.hoehe)], ['Anteil', `${de(s.anteil * 100)} %, höchstens ${de(KOPFLAST * 100)} %`]],
    }));
  }
  return aus.length || !l.typen.some(t => t.daten.s.kg) ? aus : [hinweis('schwerpunkt', 'ok', 'Schwerpunkt', { wert: 'unten', text: 'In allen Schränken sitzt das Schwere unten oder in der Mitte.' })];
}

export function lastRegeln(p, raum) {
  const l = lageVon(p, raum);
  const g = grenzenVon(raum);
  return [...traglast(l), ...boden(raum, l, g), ...kippgefahr(raum, l, g), ...schwerpunkt(p, l)];
}
REGELN.push(lastRegeln);
