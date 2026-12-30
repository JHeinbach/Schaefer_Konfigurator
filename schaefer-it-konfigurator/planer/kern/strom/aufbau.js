/* =====================================================================
   Stromversorgung eines Raums: Einspeisung → Hauptverteilung → USV → Unterverteilungen → PDUs der Schränke
   ---------------------------------------------------------------------
   versorgung(p, raum)              Aufbau mit Auslegung (gemerkt): Vorschlag, wo nichts eingestellt ist
   betrieb(v, aus)                  Zustand, wenn die Teile in „aus“ (Set von Kennungen) ausgefallen sind
   ausfallTabelle(v)                je Hauptteil ein Ausfall mit Folge in einem Satz

   Kennungen: netz, hv, usvA, usvB, uvA, uvB, uvK (Kühlung und Nebenverbraucher), Anschlüsse „<Verbraucher>|0“ (A) und „|1“ (B)
   Regeln
     · Zwei Netzteile teilen sich die Last nach Zahl der Netzteile je Seite. Fällt ein Weg aus, trägt der andere alles. Geräte mit einem Netzteil hängen an A.
     · Ströme je Phase der Schränke kommen aus auslegung.js (pduPruefen). Ausgelegt wird jede Verteilung für den schlimmsten Einzelausfall plus Reserve.
     · Die USV wandelt doppelt um und belastet das Netz deshalb auf allen drei Phasen gleich.
     · „USV aus“ heißt: samt Umgehung. Das ist vorsichtig gerechnet, meist springt die Umgehung ein.
   ===================================================================== */
import { COSPHI, VOLT } from '../../../werkzeug/bau/auslegung.js';
import { schrankDaten } from '../bruecke.js';
import { merken } from '../merken.js';
import { annahmenVon } from '../modell.js';
import { neuerStrom } from '../moduldaten/strom.js';
import { leitung, nennstromFuer, schutzArt, spannungsfall } from './leitung.js';
import { gedreht, neutralleiter, schieflast } from './phasen.js';
import { verbraucherVon } from './verbraucher.js';
import { wegenetz } from './wege.js';
import { ALTERUNG, BATTERIEN, SELEKTIV, USV_MODUL_KW } from './werte.js';

const NULL3 = [0, 0, 0];
const plus = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mal = (a, f) => a.map(x => x * f);
const groesster = l => Math.max(...l);
const max3 = (a, b) => a.map((x, i) => Math.max(x, b[i]));
export const kwVon = l => (l[0] + l[1] + l[2]) * VOLT * COSPHI / 1000;
const gleich = kw => { const i = kw * 1000 / 3 / VOLT / COSPHI; return [i, i, i]; };
/** A: Zugabe je Zuleitung für den Anschluss in der Unterverteilung und am Schrank, m */
export const ANSCHLUSS_M = 2.5;
export const ARTNAMEN = { netz1: 'Ein Weg ohne USV', usv1: 'Ein Weg über die USV', usvnetz: 'A über USV, B vom Netz', usv2: 'Zwei Wege, zwei USV (2N)' };

export const stromVon = raum => raum.strom || (LEER ??= neuerStrom());
let LEER = null;

/** USV-Technik, die in der Planung steht */
function usvGeplant(p, raum) {
  const zahl = { module: 0, ub: 0, ul: 0, schraenke: [] };
  const typen = [...raum.reihen.flatMap(q => q.plaetze.map(t => [t.typ, t.id])), ...raum.objekte.filter(o => o.schrank).map(o => [o.schrank, o.id])];
  for (const [typ, id] of typen) {
    const s = p.schraenke.find(x => x.id === typ);
    if (!s) continue;
    const l = schrankDaten(p, s).b.plaetze;
    const n = l.filter(q => q.id === 'uv').length;
    if (!n && !l.some(q => q.id === 'ug')) continue;
    zahl.module += n;
    zahl.ub += l.filter(q => q.id === 'ub').length;
    zahl.ul += l.filter(q => q.id === 'ul').length;
    zahl.schraenke.push(id);
  }
  return zahl;
}

const gemerkt = merken((raum, schraenke, geraete, annahmen, p) => {
  const s = stromVon(raum);
  const e = s.aufbau;
  const eta = annahmenVon({ annahmen }).usvGrad;
  const verbraucher = verbraucherVon(p, raum);
  const geplant = usvGeplant(p, raum);
  const art = e.art || 'usvnetz';
  const zweiWege = art === 'usvnetz' || art === 'usv2';
  const hoechst = e.last === 'hoechst';
  const faktor = hoechst ? e.gleichzeitig / 100 : 1;

  // Anschlüsse
  const anschluesse = [];
  for (const v of verbraucher) {
    const it = v.art === 'rack' || (v.art === 'kuehler' && e.kuehlungUsv);
    const strom = gedreht(hoechst ? mal(v.stromMax, faktor) : v.strom, s.phasen[v.id] || 0);
    const ziele = !it ? ['uvK'] : v.wege === 2 ? ['uvA', zweiWege ? 'uvB' : 'uvA'] : ['uvA'];
    ziele.forEach((uv, seite) => anschluesse.push({ id: `${v.id}|${seite}`, v, seite, uv, strom, zwei: ziele.length === 2, drehung: s.phasen[v.id] || 0 }));
  }
  const v = {
    raum, art, vorschlagArt: !e.art, einst: e, eta, verbraucher, anschluesse, zweiWege, geplant, usv: {}, uv: {}, hv: null, leitungen: new Map(),
    usvWege: art === 'netz1' ? [] : art === 'usv2' ? ['A', 'B'] : ['A'],
    leer: !verbraucher.some(x => x.watt > 0),
  };

  // USV: Bedarf im schlimmsten Fall (der andere Weg ist ausgefallen)
  const roh = [betrieb(v, new Set(), true), ...(zweiWege ? [betrieb(v, new Set(['uvA']), true), betrieb(v, new Set(['uvB']), true)] : [])];
  const schlimm = id => roh.reduce((a, b) => max3(a, b.strom[id] || NULL3), NULL3);
  for (const weg of v.usvWege) {
    const kw = Math.max(...roh.map(b => b.kw[`uv${weg}`] || 0));
    const noetig = Math.max(1, Math.ceil(kw * (1 + e.zuschlag / 100) / USV_MODUL_KW - 1e-9));
    const vorhanden = art === 'usv2' ? (weg === 'A' ? Math.ceil(geplant.module / 2) : Math.floor(geplant.module / 2)) : geplant.module;
    const reserve = e.reserve ?? (vorhanden ? Math.max(0, vorhanden - Math.max(1, Math.ceil(kw / USV_MODUL_KW - 1e-9))) : noetig > 1 ? 1 : 0);
    const module = e.module ?? (vorhanden || noetig + reserve);
    const batterieArt = e.batterieArt || (geplant.ul > geplant.ub ? 'ul' : 'ub');
    const b = BATTERIEN[batterieArt];
    const kwh = e.batterieKwh ?? b.kwh;
    const jeModul = kwh * b.nutzbar * eta / ALTERUNG;
    const bedarfB = kw > 0 ? Math.ceil(kw * e.minuten / 60 / jeModul - 1e-9) : 0;
    const da = geplant[batterieArt];
    const daWeg = art === 'usv2' ? (weg === 'A' ? Math.ceil(da / 2) : Math.floor(da / 2)) : da;
    const batterien = e.batterien ?? (daWeg || bedarfB);
    v.usv[weg] = {
      id: `usv${weg}`, weg, name: art === 'usv2' ? `USV ${weg}` : 'USV', module, reserve, noetig, kw: module * USV_MODUL_KW, kwNutzbar: Math.max(0, module - reserve) * USV_MODUL_KW, last: kw,
      batterieArt, batterieName: b.name, batterien, batterienNoetig: bedarfB, kwh, energie: batterien * kwh, jeModul, minuten: kw > 0 ? 60 * batterien * jeModul / kw : null,
      redundanz: Math.max(0, module - Math.max(1, Math.ceil(kw / USV_MODUL_KW - 1e-9))), geplantModule: vorhanden, geplantBatterien: daWeg, passt: kw <= module * USV_MODUL_KW + 1e-6,
    };
  }

  // Verteilungen
  const uvIds = ['uvA', ...(zweiWege ? ['uvB'] : []), ...(anschluesse.some(a => a.uv === 'uvK') ? ['uvK'] : [])];
  const namen = { uvA: zweiWege ? 'Unterverteilung A' : 'Unterverteilung', uvB: 'Unterverteilung B', uvK: 'Unterverteilung Kühlung' };
  for (const id of uvIds) {
    const strom = schlimm(id);
    const ib = groesster(strom);
    const auslegung = ib * (1 + e.zuschlag / 100);
    const l = anschluesse.filter(a => a.uv === id);
    // Selektiv zur größten Sicherung darunter: Abstufung 1 : 1,6
    const unten = Math.max(0, ...l.map(a => (a.v.ampere ? nennstromFuer(a.v.ampere) : 0)));
    const vorschlag = Math.max(nennstromFuer(auslegung), unten ? nennstromFuer(unten * SELEKTIV) : 0);
    const nenn = e.nenn[id] || vorschlag;
    v.uv[id] = { id, name: namen[id], weg: id.slice(2), strom, ib, nenn, vorschlag, eigen: Boolean(e.nenn[id]), abgaenge: l, unten, selektiv: !unten || nenn / unten >= SELEKTIV - 1e-6, leitung: leitung({ ib: auslegung, in: nenn, laenge: e.hauptleitung, temperatur: e.temperatur, kabel: 2, fallMax: 1.5 }) };
    v.uv[id].nullleiter = neutralleiter(strom);
  }
  const hv = schlimm('hv');
  const ib = groesster(hv);
  const nennHv = e.nenn.hv || nennstromFuer(ib * (1 + e.zuschlag / 100));
  v.hv = { id: 'hv', name: 'Hauptverteilung', strom: hv, ib, nenn: nennHv, vorschlag: nennstromFuer(ib * (1 + e.zuschlag / 100)), eigen: Boolean(e.nenn.hv), schutz: schutzArt(nennHv), kw: kwVon(hv) };

  // Zuleitungen der Anschlüsse mit Länge aus der Lage im Raum
  const n = wegenetz(p, raum);
  const jeKanal = new Map();
  for (const a of anschluesse) {
    const weg = n.ort(a.v.id) ? n.strom(a.v.id, a.seite ? 1 : -1) : null;
    a.weg = weg;
    a.ib = groesster(a.strom);
    a.zahl = a.v.zahl?.[a.seite] || 1;
    a.sicherung = a.v.ampere ? nennstromFuer(a.v.ampere) : nennstromFuer(Math.max(a.ib * (1 + e.zuschlag / 100), 16));
    a.nenn = a.zahl * a.sicherung;
    a.nennText = a.zahl > 1 ? `${a.zahl} × ${a.sicherung} A` : `${a.sicherung} A`;
    const k = weg?.teile[0]?.kanal || a.uv;
    a.kanal = k;
    // Kabel mit höchstens 30 % Last zählen bei der Häufung nicht mit
    if (a.ib > 0.3 * a.nenn) jeKanal.set(k, (jeKanal.get(k) || 0) + a.zahl);
  }
  for (const a of anschluesse) {
    const laenge = (a.weg ? a.weg.laenge / 1000 : e.hauptleitung) + ANSCHLUSS_M;
    const vorne = v.uv[a.uv].leitung.fall;
    a.leitung = leitung({ ib: Math.max(a.ib / a.zahl, 0.1), in: a.sicherung, laenge, phasen: a.v.phasen, temperatur: e.temperatur, kabel: Math.max(1, jeKanal.get(a.kanal) || 1), fallMax: Math.max(0.5, 3 - vorne), mindestens: a.sicherung >= 32 ? 6 : 2.5 });
    a.fallGesamt = vorne + a.leitung.fall;
    a.haeufung = Math.max(1, jeKanal.get(a.kanal) || 1);
  }

  v.normal = betrieb(v, new Set());
  const nk = verbraucher.reduce((a, x) => { a[x.art] = (a[x.art] || 0) + (hoechst ? x.wattMax * faktor : x.watt) / 1000; return a; }, {});
  v.leistung = { it: nk.rack || 0, luefter: nk.kuehler || 0, kaelte: nk.kaelte || 0, neben: nk.neben || 0, verlust: v.normal.usvVerlust, gesamt: v.normal.kw.hv || 0 };
  v.anschlusskW = Math.sqrt(3) * 400 * v.hv.nenn * COSPHI / 1000;
  v.schieflast = { A: schieflast((v.normal.strom.uvA || NULL3)), alles: schieflast(anschluesse.filter(a => !a.seite && a.uv !== 'uvK').reduce((x, a) => plus(x, a.strom), NULL3)) };
  v.klasse = verfuegbarkeit(v);
  return v;
}, 3);
export const versorgung = (p, raum) => gemerkt(raum, p.schraenke, p.geraete, p.annahmen, p);

/** Zu welcher Verfügbarkeitsklasse der DIN EN 50600-2-2 der Aufbau der Stromwege passt */
function verfuegbarkeit(v) {
  const n1 = v.usvWege.length > 0 && v.usvWege.every(w => v.usv[w].redundanz >= 1);
  if (v.art === 'usv2') return { nr: 4, text: 'Zwei getrennte Wege, jeder mit eigener USV. Ein Ausfall bei Wartung bleibt ohne Folge.' };
  if (v.art === 'usvnetz') return { nr: 3, text: 'Zwei getrennte Wege. Ein Weg darf für Wartung aus sein.' };
  if (v.art === 'usv1' && n1) return { nr: 2, text: 'Ein Weg mit einem Reservemodul in der USV.' };
  return { nr: 1, text: 'Ein Weg ohne Reserve. Bei Wartung oder Ausfall steht die Technik still.' };
}

/** Zustand der Versorgung. nurStrom: nur Ströme, wird bei der Auslegung gebraucht */
export function betrieb(v, aus, nurStrom = false) {
  const strom = { uvA: NULL3, uvB: NULL3, uvK: NULL3 };
  const netz = !aus.has('netz');
  const hv = netz && !aus.has('hv');
  const batterie = {};
  const an = { netz, hv };
  for (const weg of ['A', 'B']) {
    if (weg === 'B' && !v.zweiWege) continue;
    let quelle = hv;
    if (v.usvWege.includes(weg)) {
      const heil = !aus.has(`usv${weg}`);
      batterie[weg] = heil && !hv && (v.usv[weg]?.batterien ?? 1) > 0;
      quelle = heil && (hv || batterie[weg]);
      an[`usv${weg}`] = quelle;
    }
    an[`uv${weg}`] = quelle && !aus.has(`uv${weg}`);
  }
  an.uvK = hv && !aus.has('uvK');

  const je = new Map();
  const dunkel = [];
  const teilweise = [];
  for (let i = 0; i < v.anschluesse.length; i++) {
    const a = v.anschluesse[i];
    if (a.seite) continue;
    const b = a.zwei ? v.anschluesse[i + 1] : null;
    const [x, y] = [an[a.uv] && !aus.has(a.id), b ? an[b.uv] && !aus.has(b.id) : false];
    let [fa, fb] = [0, 0];
    if (x && y) [fa, fb] = a.v.umschalter ? [1, 0] : a.v.anteil;
    else if (x) fa = 1;
    else if (y) fb = 1 - (a.v.watt > 0 ? a.v.nurA / a.v.watt : 0);
    if (!x && !y) { if (a.v.watt > 0) dunkel.push(a.v); } else if (!x && a.v.nurA > 0) teilweise.push(a.v);
    const [sa, sb] = [mal(a.strom, fa), mal(a.strom, fb)];
    je.set(a.id, { an: x, strom: sa });
    strom[a.uv] = plus(strom[a.uv], sa);
    if (b) { je.set(b.id, { an: y, strom: sb }); strom[b.uv] = plus(strom[b.uv], sb); }
  }
  const kw = Object.fromEntries(Object.entries(strom).map(([k, l]) => [k, kwVon(l)]));
  // Zur Hauptverteilung: über die USV gleich verteilt und mit Verlust, sonst direkt
  let summe = strom.uvK;
  let usvVerlust = 0;
  for (const weg of ['A', 'B']) {
    if (v.usvWege.includes(weg)) {
      const ein = kw[`uv${weg}`] / v.eta;
      usvVerlust += ein - kw[`uv${weg}`];
      if (!batterie[weg]) summe = plus(summe, gleich(ein));
      strom[`usv${weg}`] = strom[`uv${weg}`];
      kw[`usv${weg}`] = kw[`uv${weg}`];
    } else summe = plus(summe, strom[`uv${weg}`]);
  }
  strom.hv = summe;
  kw.hv = kwVon(summe);
  if (nurStrom) return { strom, kw };

  // Auslastung und Überlast
  const last = {};
  for (const [id, uv] of Object.entries(v.uv)) last[id] = groesster(strom[id]) / uv.nenn;
  for (const weg of v.usvWege) last[`usv${weg}`] = kw[`usv${weg}`] / v.usv[weg].kw;
  last.hv = groesster(strom.hv) / v.hv.nenn;
  last.netz = last.hv;
  const ueber = Object.entries(last).filter(([k, x]) => k !== 'netz' && x > 1.0001).map(([id]) => id);
  for (const a of v.anschluesse) {
    const q = je.get(a.id);
    q.last = a.nenn ? groesster(q.strom) / a.nenn : 0;
    // Powershelves liefern weniger, als die Zuleitung tragen könnte
    if (a.v.grenzeKw?.[a.seite]) q.last = Math.max(q.last, kwVon(q.strom) / a.v.grenzeKw[a.seite]);
    if (q.last > 1.0001) ueber.push(a.id);
  }
  const minuten = Object.fromEntries(Object.entries(batterie).filter(([, x]) => x).map(([weg]) => [weg, kw[`uv${weg}`] > 0 ? 60 * v.usv[weg].batterien * v.usv[weg].jeModul / kw[`uv${weg}`] : null]));
  return { an, aus, strom, kw, je, last, ueber, dunkel, teilweise, batterie, minuten, usvVerlust, kaelteAus: v.verbraucher.some(x => x.art === 'kaelte' && x.watt > 0) && !an.uvK };
}

/** Name eines Teils für Sätze */
export function teilName(v, id) {
  if (id === 'netz') return 'Netz';
  if (id === 'hv') return 'Hauptverteilung';
  if (/^usv/.test(id)) return v.usv[id.slice(3)]?.name || 'USV';
  if (v.uv[id]) return v.uv[id].name;
  const a = v.anschluesse.find(x => x.id === id);
  return a ? `${a.v.name}${a.zwei ? `, Anschluss ${a.seite ? 'B' : 'A'}` : ''}` : id;
}
const viele = (n, eins, mehr) => `${n} ${n === 1 ? eins : mehr}`;
/** Folge eines Zustands in einem Satz: { art, satz, text } */
export function folge(v, b) {
  const racks = b.dunkel.filter(x => x.art === 'rack').length;
  const zahl = v.verbraucher.filter(x => x.art === 'rack').length;
  const zeit = Object.values(b.minuten).filter(x => x !== null);
  const text = [];
  if (b.teilweise.length) text.push(`${viele(b.teilweise.length, 'Schrank verliert', 'Schränke verlieren')} Geräte mit nur einem Netzteil.`);
  if (b.ueber.length) text.push(`Überlastet: ${b.ueber.slice(0, 3).map(id => teilName(v, id)).join(', ')}${b.ueber.length > 3 ? ` und ${b.ueber.length - 3} weitere` : ''}. Die Sicherung kann auslösen.`);
  if (b.kaelteAus) text.push('Die Kälteerzeugung steht.');
  else if (b.dunkel.some(x => x.art === 'kuehler')) text.push('Lüfter der Kühler stehen.');
  if (racks) return { art: 'fehler', satz: racks === zahl ? 'Alle Schränke sind ohne Strom.' : `${viele(racks, 'Schrank ist', 'Schränke sind')} ohne Strom.`, text: text.join(' ') };
  if (zeit.length) return { art: 'warnung', satz: `Die Batterie hält ${zeitText(Math.min(...zeit))}.`, text: text.join(' ') };
  if (b.ueber.length) return { art: 'fehler', satz: 'Alles hat Strom, aber ein Teil ist überlastet.', text: text.join(' ') };
  if (b.teilweise.length || b.kaelteAus || b.dunkel.length) return { art: 'warnung', satz: b.teilweise.length ? 'Einzelne Geräte sind ohne Strom.' : 'Die Schränke laufen weiter.', text: text.join(' ') };
  return { art: 'ok', satz: b.aus.size ? 'Alle Schränke laufen weiter.' : 'Alles hat Strom.', text: '' };
}
export const zeitText = min => (min < 1.5 ? `${Math.max(0, Math.round(min * 60))} Sekunden` : min < 120 ? `${Math.round(min)} Minuten` : `${Math.round(min / 60)} Stunden`);

/** Was passiert, wenn ein Hauptteil ausfällt */
export function ausfallTabelle(v) {
  const teile = ['netz', ...v.usvWege.map(w => `usv${w}`), ...Object.keys(v.uv)];
  return teile.map(id => { const b = betrieb(v, new Set([id])); return { id, name: teilName(v, id), ...folge(v, b), betrieb: b }; });
}
export { spannungsfall };
