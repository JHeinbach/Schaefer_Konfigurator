/* =====================================================================
   Schrankwerte: Auslastung eines Schranks und Hinweise dazu
   ---------------------------------------------------------------------
   auslastung(p, s) → { he, strom, kuehlung, last, dosen, ports, luft, schwerpunkt, geraete }
     he          { voll, frei, n, einheit }                 strom   { watt, max (kW einer PDU oder null), anteil, name, passt, art: 'pdu' | 'shelf' | 'loesung' | 'ohne' }
     kuehlung    { kw, max | null, anteil, beleg }          last    { kg, leer, max | null, anteil }
     dosen       [{ name, a, b, max }]                      ports   { netz, patch }
     luft        { m3h, verkehrt: [Einbau …] }              schwerpunkt { mm, he, anteil } oder null, nur IT-Geräte
   schrankHinweise(p, s) → [{ id, art: 'fehler' | 'warnung' | 'info', bereich, titel, text, einbau? }]
   Herkunft: Strom nach Power-Katalog (werkzeug/bau/auslegung.js), Traglast nach Rack-Katalog, Werte der IT-Geräte sind Richtwerte (docs/GERAETE.md).
   ===================================================================== */
import { schrankDaten } from './bruecke.js';
import { merken } from './merken.js';
import { TECHNIK, techVon } from './technik.js';
import { heText, nameDes, schrankmasse } from './schrankplan.js';
import { PDU_ARTEN } from '../../werkzeug/bau/pdu-arten.js';
import { engpass, pduPruefen } from '../../werkzeug/bau/auslegung.js';

/** Annahme: Liegt der Schwerpunkt der Geräte höher, gilt der Schrank als kopflastig (Anteil der Schrankhöhe) */
export const KOPFLAST = 0.55;
/** Annahme: Erst ab diesem Gewicht der Geräte lohnt der Hinweis */
const KOPFLAST_AB = 150;

function stromVon(d) {
  const watt = d.s.watt;
  if (d.eintrag.bilanz) {
    const b = d.eintrag.bilanz(d.v, TECHNIK);
    return { watt, max: b.shelfKw || null, anteil: b.shelfKw ? watt / 1000 / b.shelfKw : 0, name: b.shelfKw ? 'Powershelves mit Reserve' : 'keine Powershelves', passt: watt / 1000 <= b.shelfKw, art: 'shelf' };
  }
  if (d.v.pdus && d.v.pdus !== '0' && d.pdu.nr) return { watt: d.pdu.watt, max: d.pdu.kw, anteil: d.pdu.last, name: `PDU ${d.pdu.name}`, passt: d.pdu.last <= 1 + 1e-9, art: 'pdu', dosen: d.pdu.dosen, wege: d.bedarf.wege, wo: d.pdu.watt ? d.pdu.wo : null, hoechst: d.pdu.hoechst };
  if (d.strom?.kw) {
    const pdu = PDU_ARTEN[d.strom.pdu] ? pduPruefen(d.strom.pdu, d.bedarf) : null;
    return { watt, max: d.strom.kw, anteil: watt / 1000 / d.strom.kw, name: d.strom.usvKva ? `USV ${d.strom.usvKva} kVA` : 'Einspeisung', passt: watt / 1000 <= d.strom.kw, art: 'loesung', wege: 2, pdu };
  }
  return { watt, max: null, anteil: 0, name: '', passt: true, art: 'ohne' };
}
function schwerpunktVon(d) {
  const m = schrankmasse(d.eintrag, d.v);
  let kg = 0, moment = 0;
  for (const q of d.b.plaetze) {
    const g = q.einbau?.kg ?? techVon(q.id)?.kg ?? 0, f = m.felder[q.feld];
    if (!g || !f) continue;
    kg += g; moment += g * (f.y + (q.he - f.start + q.hoehe / 2) * f.einheit);
  }
  return kg ? { mm: moment / kg, anteil: moment / kg / m.hoehe, kg } : null;
}
function dosenVon(d) {
  const nr = d.v.pdus && d.v.pdus !== '0' ? d.pdu.nr : d.strom?.pdu, art = PDU_ARTEN[nr], b = d.bedarf;
  return [['C13', b.c13, art?.c13], ['C19', b.c19, art?.c19]].filter(([, x]) => x[0] || x[1]).map(([name, [a, z], max]) => ({ name, a, b: z, max: max ?? null }));
}

const gemerkt = merken((d, s) => {
  const n = d.felder.reduce((a, x) => a + x, 0), fest = d.vorbelegt.reduce((a, x) => a + x.hoehe, 0), kg = d.s.kg, strom = stromVon(d);
  const ports = { netz: 0, patch: 0 }, luft = { m3h: 0, verkehrt: [] };
  for (const q of d.b.plaetze) {
    const t = techVon(q.id);
    if (!t) continue;
    if (t.ports && ports[t.gruppe] != null) ports[t.gruppe] += t.ports;
    luft.m3h += (t.luft?.m3h || 0) * (t.watt && q.einbau?.watt != null ? q.einbau.watt / t.watt : 1);   // Luft folgt der Wärme, wie im Klima
    if (t.luft?.richtung === 'hv') luft.verkehrt.push(q);
  }
  return {
    d, s, he: { voll: n - d.frei, frei: d.frei, n, fest, einheit: d.eintrag.weite === 21 ? 'OU' : 'HE' }, strom,
    kuehlung: { kw: d.s.watt / 1000, max: d.kuehlung?.kw || null, anteil: d.kuehlung?.kw ? d.s.watt / 1000 / d.kuehlung.kw : 0, beleg: d.kuehlung?.beleg || '' },
    last: { kg, leer: d.leergewicht, max: d.traglast, anteil: d.traglast ? kg / d.traglast : 0 },
    dosen: dosenVon(d), ports, luft, schwerpunkt: schwerpunktVon(d), geraete: d.s.geraete,
  };
});
export const auslastung = (p, s) => gemerkt(schrankDaten(p, s), s);

const komma = (n, stellen = 1) => n.toLocaleString('de-DE', { maximumFractionDigits: stellen });
export function schrankHinweise(p, s) {
  const a = auslastung(p, s), { d } = a, l = [], felder = schrankmasse(d.eintrag, d.v).felder;
  const dazu = (id, art, bereich, titel, text, einbau) => l.push({ id: `${id}-${s.id}`, art, bereich, titel, text, einbau });
  for (const e of s.bestueckung) if (!d.b.plaetze.some(q => q.einbau === e)) dazu(`draussen-${e.id}`, 'fehler', 'platz', e.name || nameDes(p, e.geraet), `Hat keinen Platz mehr auf ${heText(d.eintrag, felder, e.he)}.`, e.id);
  if (a.last.max && a.last.anteil > 1) dazu('last', 'fehler', 'last', 'Zu schwer', `Die Geräte wiegen ${komma(a.last.kg, 0)} kg, der Schrank trägt ${komma(a.last.max, 0)} kg.`);
  const mitWeg = a.strom.wege === 1 ? '' : ' Fällt ein Weg aus, muss der andere alles tragen.';
  if (a.strom.max && !a.strom.passt) dazu('strom', 'fehler', 'strom', 'Zu viel Leistung', a.strom.wo ? `${a.strom.name}: ${engpass(a.strom.wo)}.${mitWeg}` : `${komma(a.strom.watt / 1000)} kW an ${a.strom.name} mit ${komma(a.strom.max)} kW.${mitWeg}`);
  else if (a.strom.art === 'pdu' && a.strom.dosen && !a.strom.hoechst.passt) dazu('strom-hoechst', 'info', 'strom', 'Bei Höchstlast zu knapp', `Reicht für die übliche Last. Ziehen alle Geräte ihre Höchstleistung${a.strom.wege === 1 ? '' : ' und fällt ein Weg aus'}: ${engpass(a.strom.hoechst.wo)}.`);
  if (a.strom.pdu && a.strom.passt && a.strom.pdu.dosen && !a.strom.pdu.passt) dazu('strom-pdu', 'warnung', 'strom', 'PDU zu klein', `Eine PDU mit ${a.strom.pdu.name} trägt die Geräte nicht allein: ${engpass(a.strom.pdu.wo)}.`);
  if (a.strom.art === 'ohne' && d.bedarf.watt > 0) dazu('strom-ohne', 'warnung', 'strom', 'Keine Steckdosenleiste', `${komma(d.bedarf.watt / 1000)} kW Technik, aber keine PDU gewählt.`);
  if (a.strom.art === 'shelf' && !a.strom.max && a.strom.watt) dazu('strom', 'fehler', 'strom', 'Keine Stromversorgung', 'Im OCP Rack versorgen Powershelves die Geräte. Bitte einbauen.');
  for (const x of a.dosen) if (x.max != null && Math.max(x.a, x.b) > x.max) dazu(`dosen-${x.name}`, 'fehler', 'strom', `Zu wenig ${x.name}-Dosen`, `Gebraucht werden ${Math.max(x.a, x.b)} je PDU, vorhanden sind ${x.max}.`);
  if (a.kuehlung.max && a.kuehlung.anteil > 1) dazu('kuehlung', 'warnung', 'kuehlung', 'Mehr Wärme als Kühlung', `${komma(a.kuehlung.kw)} kW Wärme, die Kühlung im Schrank schafft ${komma(a.kuehlung.max)} kW.`);
  if (a.schwerpunkt && a.schwerpunkt.kg >= KOPFLAST_AB && a.schwerpunkt.anteil > KOPFLAST) dazu('schwerpunkt', 'warnung', 'last', 'Schweres sitzt oben', `Der Schwerpunkt der Geräte liegt auf ${komma(a.schwerpunkt.mm / 1000, 2)} m. Schwere Geräte gehören nach unten.`);
  if (a.luft.verkehrt.length && a.geraete > a.luft.verkehrt.length) dazu('luft', 'info', 'luft', 'Luft in beide Richtungen', `${a.luft.verkehrt.length === 1 ? 'Ein Gerät bläst' : `${a.luft.verkehrt.length} Geräte blasen`} von hinten nach vorn.`, a.luft.verkehrt[0].einbau?.id);
  return l;
}
/** Schlimmste Stufe: 'fehler' | 'warnung' | '' */
export const schrankAmpel = l => (l.some(x => x.art === 'fehler') ? 'fehler' : l.some(x => x.art === 'warnung') ? 'warnung' : '');
