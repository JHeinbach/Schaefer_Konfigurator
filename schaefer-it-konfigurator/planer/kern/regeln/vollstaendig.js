/* =====================================================================
   Prüfregeln: Ist alles dabei, was zusammengehört?
   ---------------------------------------------------------------------
   leer · pdumontage · leckage je Raum, aufgestellt · varianten · angebotsluecken für das ganze Projekt (projektRegeln)
   ===================================================================== */
import { bewertung } from '../produkte.js';
import { orteVon } from '../modell.js';
import { luecken } from '../stueckliste.js';
import { PROJEKT_REGELN, REGELN } from '../pruefung.js';
import { aufzaehlen, de, hinweis } from './hinweis.js';
import { lageVon } from './lage.js';

const PDU = /\bPDU\b/;
const MONTAGESET = /Montageset.*PDU/;
/** Stückliste enthält senkrechte PDUs, aber kein Montageset */
function ohneMontageset(schrank) {
  const texte = (bewertung(schrank.produkt, schrank.werte).bom?.lines || []).filter(z => z.qty > 0).map(z => z.text || '');
  return texte.some(t => PDU.test(t) && !MONTAGESET.test(t)) && !texte.some(t => MONTAGESET.test(t));
}

export function vollstaendigRegeln(p, raum) {
  const l = lageVon(p, raum);
  if (!l.typen.length && !l.kuehler && !l.dinge.some(d => d.eintrag)) return [hinweis('leer', 'info', 'Der Raum ist noch leer', { text: 'Bitte im Bereich Raum Schränke aufstellen.' })];
  const aus = [];
  const ohne = l.typen.filter(t => ohneMontageset(t.schrank));
  if (ohne.length) aus.push(hinweis('pdumontage', 'warnung', 'Montageset für PDUs fehlt', { text: `In der Stückliste fehlt es bei ${aufzaehlen(ohne.map(t => t.name))}. Bitte im Angebot ergänzen.`, ziel: { art: 'schrank', id: ohne[0].schrank.id } }));
  else if (l.typen.some(t => t.daten.v.pdus && t.daten.v.pdus !== '0')) aus.push(hinweis('pdumontage', 'ok', 'Montage der PDUs', { wert: 'dabei', text: 'Zu jeder PDU ist das Montageset in der Stückliste.' }));

  const frei = l.dinge.filter(d => d.eintrag?.gruppe === 'kuehlung' && d.eintrag.kuehlung(d.werte)?.art === 'wasser');
  const wasser = (l.w.kuehlerart !== 'dx' ? l.kuehler : 0) + frei.length;
  if (wasser) {
    const meldet = raum.w.monitoring === 'ja';
    aus.push(hinweis('leckage', meldet ? 'ok' : 'warnung', meldet ? 'Leckagemeldung' : 'Keine Leckagemeldung', {
      wert: meldet ? 'geplant' : '', text: meldet ? 'Das Monitoring meldet, wenn Wasser austritt.' : `${de(wasser)} ${wasser === 1 ? 'Kühler arbeitet' : 'Kühler arbeiten'} mit Wasser, aber niemand wird gewarnt, wenn etwas undicht ist.`,
      vorschlag: meldet || !raum.reihen.length ? null : { titel: 'Monitoring mit Leckagesensor planen', befehl: 'raum.aendern', args: { raum: raum.id, w: { monitoring: 'ja' } } },
      rechnung: [['Kühler mit Wasser', de(wasser)], ['Monitoring', meldet ? 'geplant' : 'nicht geplant']],
    }));
  }
  return aus;
}
REGELN.push(vollstaendigRegeln);

/** Hinweise, die nicht zu einem Raum gehören */
export function projektRegeln(p) {
  const aus = [];
  const uebrig = p.schraenke.filter(s => !orteVon(p, s.id).length);
  if (uebrig.length && p.raeume.length) aus.push(hinweis('aufgestellt', 'info', uebrig.length === 1 ? 'Ein Schrank steht in keinem Raum' : `${de(uebrig.length)} Schränke stehen in keinem Raum`, { text: `${aufzaehlen(uebrig.map(s => s.name))} ${uebrig.length === 1 ? 'fehlt' : 'fehlen'} deshalb im Angebot.`, ziel: { art: 'schrank', id: uebrig[0].id } }));
  const gruppen = new Map();
  for (const r of p.raeume) if (r.imAngebot) gruppen.set(r.varianteVon || r.id, [...(gruppen.get(r.varianteVon || r.id) || []), r]);
  for (const [id, l] of gruppen) {
    if (l.length < 2) continue;
    aus.push(hinweis('varianten', 'warnung', 'Zwei Varianten im Angebot', { id: `varianten-${id}`, text: `${aufzaehlen(l.map(r => r.name))} sind Alternativen und stehen gleichzeitig im Angebot.`, ziel: { art: 'raum', id: l[0].id }, vorschlag: { titel: `Nur ${l[0].name}`, befehl: 'raum.varianteWaehlen', args: { raum: l[0].id }, nurEinzeln: true } }));
  }
  const offen = p.raeume.some(r => r.imAngebot) ? luecken(p) : [];
  if (offen.length) {
    aus.push(hinweis('angebotsluecken', 'info', offen.length === 1 ? 'Eine Lücke im Angebot' : `${de(offen.length)} Lücken im Angebot`, {
      text: `${offen.slice(0, 3).map(x => x.titel).join(', ')}${offen.length > 3 ? ` und ${offen.length === 4 ? 'eine weitere' : `${de(offen.length - 3)} weitere`}` : ''}.`, bereichOeffnen: 'angebot', rechnung: offen.slice(0, 12).map((x, i) => [de(i + 1), x.titel]),
    }));
  }
  return aus;
}
PROJEKT_REGELN.push(projektRegeln);
