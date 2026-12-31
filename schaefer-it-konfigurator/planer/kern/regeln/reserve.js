/* =====================================================================
   Prüfregeln: Reserve für Wachstum bei Höheneinheiten, Strom und Kühlung
   ---------------------------------------------------------------------
   Grenzwerte: reserve (Anteil, der frei bleiben soll) und jahre (Planungszeitraum). Das Wachstum der Last ist eine Annahme des Projekts.
   ===================================================================== */
import { raumKennzahlen } from '../kennzahlen.js';
import { annahmenVon } from '../modell.js';
import { REGELN } from '../pruefung.js';
import { auslastung } from '../schrankwerte.js';
import { grenzenVon } from './grenzen.js';
import { aufzaehlen, de, hinweis, kw, prozent } from './hinweis.js';
import { lageVon } from './lage.js';

/** Jahre, bis eine Last mit w % Wachstum im Jahr die Grenze erreicht */
export const jahreBis = (last, grenze, w) => (last >= grenze ? 0 : w > 0 && last > 0 ? Math.log(grenze / last) / Math.log(1 + w / 100) : Infinity);

export function reserveRegeln(p, raum) {
  const l = lageVon(p, raum);
  const g = grenzenVon(raum);
  const soll = g.reserve / 100;
  const w = annahmenVon(p).wachstum;
  const k = raumKennzahlen(p, raum);
  const aus = [];

  const mitPlatz = l.typen.filter(t => t.daten.felder.length);
  if (mitPlatz.length) {
    const summe = f => mitPlatz.reduce((a, t) => a + t.zahl * f(t.daten), 0);
    const he = summe(d => d.felder.reduce((a, b) => a + b, 0));
    const frei = summe(d => d.frei);
    const anteil = frei / he;
    aus.push(hinweis('reservehe', anteil < soll ? 'info' : 'ok', 'Freie Höheneinheiten', {
      wert: `${de(frei)} von ${de(he)}`, text: anteil < soll ? `Nur ${prozent(anteil)} sind frei, geplant sind ${prozent(soll)} Reserve.` : `${prozent(anteil)} sind frei.`,
      rechnung: [['Höheneinheiten in allen Schränken', de(he)], ['Davon frei', de(frei)], ['Reserve', `${prozent(anteil)}, gewünscht ${prozent(soll)}`]],
    }));
  }

  const mitStrom = l.typen.map(t => ({ t, s: auslastung(p, t.schrank).strom })).filter(x => x.s.max && x.s.watt > 0);
  if (mitStrom.length) {
    const knapp = mitStrom.filter(x => x.s.passt && 1 - x.s.anteil < soll - 1e-9).sort((a, b) => b.s.anteil - a.s.anteil);
    const voll = [...mitStrom].sort((a, b) => b.s.anteil - a.s.anteil)[0];
    aus.push(hinweis('reservestrom', knapp.length ? 'info' : 'ok', 'Reserve beim Strom', {
      wert: prozent(Math.max(0, 1 - voll.s.anteil)), ziel: { art: 'schrank', id: voll.t.schrank.id },
      text: knapp.length ? `Weniger als ${prozent(soll)} frei: ${aufzaehlen(knapp.map(x => x.t.name))}.` : `Am stärksten belastet ist ${voll.t.name}.`,
      rechnung: [['Schrank', voll.t.name], ['Versorgung', voll.s.name], ['Auslastung bei Ausfall eines Wegs', prozent(voll.s.anteil)], ['Gewünschte Reserve', prozent(soll)]],
    }));
  }

  const last = (k.watt - k.eigenWatt) / 1000;   // ganze Wärme samt USV, ohne Schränke mit eigener Kühlung
  if (k.kuehlung > 0 && last > 0) {
    const frei = 1 - last / k.kuehlung;
    const jahre = jahreBis(last, k.kuehlung, w);
    const zuFrueh = w > 0 && jahre < g.jahre;
    aus.push(hinweis('reservekuehlung', frei < 0 ? 'info' : zuFrueh ? 'warnung' : frei < soll ? 'info' : 'ok', 'Reserve bei der Kühlung', {
      wert: prozent(Math.max(0, frei)),
      text: frei < 0 ? 'Schon heute reicht die Kühlung nicht.' : zuFrueh ? `Wächst die Last um ${de(w, 1)} % im Jahr, reicht die Kühlung nur ${jahre < 1 ? 'noch wenige Monate' : `etwa ${de(Math.floor(jahre))} ${Math.floor(jahre) === 1 ? 'Jahr' : 'Jahre'}`}. Geplant sind ${de(g.jahre)} Jahre.` : `${kw(k.kuehlung - last)} mehr sind möglich, wenn alle Kühler laufen.`,
      rechnung: [['Kühlleistung', kw(k.kuehlung)], ['Wärme im Raum', kw(last)], ['Reserve', `${prozent(Math.max(0, frei))}, gewünscht ${prozent(soll)}`], ...(w > 0 ? [['Wachstum', `${de(w, 1)} % im Jahr`], ['Reicht für', jahre > 50 ? 'über 50 Jahre' : `${de(jahre, 1)} Jahre`]] : [])],
    }));
  }
  return aus;
}
REGELN.push(reserveRegeln);
