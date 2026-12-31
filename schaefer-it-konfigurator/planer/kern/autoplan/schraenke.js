/* =====================================================================
   Schränke für die automatische Planung
   ---------------------------------------------------------------------
   serverrack(kw, w)              Schrank mit Servern, die zusammen möglichst genau kw brauchen (nie weniger)
   schrankliste(bedarf, w)        → { typen: { server, netz, speicher, core, ki, leer, usv }, folge: [Schlüssel je Platz], kw (IT-Last) }
   usvAuslegung(kw, redundanz, w) → { racks, module, batterien, art } je USV-Rack nach strom/aufbau.js
   edgeSchrank(kw, racks)         Micro DC oder Mini DC mit passender Leistungsstufe und Servern, null = zu viel Last
   Alle Leistungen und Gewichte kommen aus der Gerätedatenbank (technik.js), hier wird nur ausgewählt.
   ===================================================================== */
import { edgePlan, STUFEN } from '../../../werkzeug/bau/edge.js';
import { heFelder, heVon } from '../../../werkzeug/bau/belegung.js';
import { TECHNIK } from '../../../werkzeug/bau/technik.js';
import { schrankDaten } from '../bruecke.js';
import { ANNAHMEN, RACK_IM_RAUM, neuerEinbau, neuerSchrank } from '../modell.js';
import { ALTERUNG, BATTERIEN, USV_MODUL_KW } from '../strom/werte.js';
import { schrankAusVorlage } from '../vorlagen.js';
import { DICHTEN, VERFUEGBARKEIT } from './angaben.js';

const FARBE = { server: '#33475B', ki: '#7A5C1E' };
const watt = id => TECHNIK[id]?.watt || 0;   // Rangierpanels brauchen keinen Strom
const he = id => heVon(id);

/** Geräte von oben nach unten: [[Gerät, …]] ab der obersten Höheneinheit */
function vonOben(geraete, n) {
  let u = n + 1;
  return geraete.map(id => neuerEinbau(id, (u -= he(id))));
}
/** Geräte von unten nach oben */
function vonUnten(geraete, ab = 1) {
  let u = ab;
  return geraete.map(id => {
    const e = neuerEinbau(id, u);
    u += he(id);
    return e;
  });
}

/** Aus zwei Bauarten die Mischung, die das Ziel erreicht, wenig darüber liegt und wenig Platz braucht */
function mischen(ziel, platz, [gross, klein]) {
  let best = null;
  for (let a = 0; a * he(gross) <= platz; a++) {
    const rest = ziel - a * watt(gross);
    const b = Math.max(0, Math.ceil(rest / watt(klein) - 1e-9));
    if (a * he(gross) + b * he(klein) > platz) continue;
    const zuviel = a * watt(gross) + b * watt(klein) - ziel;
    const wert = zuviel + 4 * b;
    if (!best || wert < best.wert) best = { a, b, wert };
  }
  return best && [...Array(best.a).fill(gross), ...Array(best.b).fill(klein)];
}

/** Welche Server zur Leistung passen: leicht 2 HE und 1 HE, ab etwa 11 kW Mehrknotenserver */
export function serverrack(kw, w, name = 'Serverrack') {
  const werte = { ...RACK_IM_RAUM, ...w };
  if (Number(werte.breite) < 800) Object.assign(werte, { hinten: 'loch', kabel: 'ohne' });
  const n = heFelder(werte)[0];
  const oben = ['p1', 'xr', 'na', 'na', 'xr'];
  const ziel = Math.max(0, kw * 1000 - oben.reduce((a, id) => a + watt(id), 0));
  const platz = n - oben.length - 2;   // zwei Höheneinheiten bleiben immer frei
  const server = mischen(ziel, platz, ['sb', 'sa']) || mischen(ziel, platz, ['sm', 'sb']) || Array(Math.floor(platz / 2)).fill('sm');
  return neuerSchrank({ name, farbe: FARBE.server, werte, bestueckung: [...vonUnten(server), ...vonOben(oben, n)] });
}

/** KI-Rack: luftgekühlt wie die Vorlage, flüssiggekühlt mit zwei KI-Servern */
function kiRack(dichte, w) {
  if (dichte === 'ki') return schrankAusVorlage('ki', { werte: w, name: 'KI-Rack' });
  const werte = { ...RACK_IM_RAUM, ...w };
  const n = heFelder(werte)[0];
  return neuerSchrank({ name: 'KI-Rack, flüssig', farbe: FARBE.ki, werte, bestueckung: [...vonUnten(['k4', 'k4']), ...vonOben(['pl', 'n6', 'na'], n)] });
}

const lasten = new WeakMap();
/** Wärme eines Schranks in kW */
export function kwVon(schrank) {
  if (!lasten.has(schrank)) lasten.set(schrank, schrankDaten({ schraenke: [schrank], geraete: [] }, schrank).s.watt / 1000);
  return lasten.get(schrank);
}

/** Zahl der Schränke je Art: Netzwerk je angefangene 16 Schränke, Speicher je 8, Core ab 24 */
function aufteilen(n, dichte) {
  const ki = dichte === 'ki' || dichte === 'fluessig';
  const core = !ki && n >= 24 ? (n >= 60 ? 2 : 1) : 0;
  const netz = n >= 3 ? Math.max(1, Math.ceil(n / (ki ? 20 : 16)) - core) : 0;
  const speicher = n >= 6 ? Math.max(1, Math.round(n / (ki ? 16 : 8))) : 0;
  return { netz, core, speicher, rest: n - netz - core - speicher };
}

/** Zahl der Schränke für eine Leistung */
export function racksFuer(kw, dichte) {
  const je = DICHTEN[dichte].kw;
  let n = Math.max(1, Math.ceil(kw / je));
  for (; n < 900; n++) {
    const t = aufteilen(n, dichte);
    if (t.rest * je + (t.netz * 1.3) + (t.core * 5.6) + (t.speicher * 5) >= kw - 0.01) break;
  }
  return n;
}

/** Gleiche Angaben, gleiche Schrankobjekte: dann greifen alle gemerkten Rechenwerte (merken.js) */
const listen = new Map();
export function gemerkt(schluessel, bauen) {
  const k = JSON.stringify(schluessel);
  if (!listen.has(k)) {
    if (listen.size > 400) listen.clear();
    listen.set(k, bauen());
  }
  return listen.get(k);
}

/** racks = Schränke mit IT, kw = Summe oder null (dann der Richtwert der Dichte) */
export function schrankliste(bedarf, w) {
  const l = gemerkt(['liste', bedarf.racks, bedarf.kw, bedarf.dichte, w], () => listeBauen(bedarf, w));
  return { ...l, typen: { ...l.typen } };
}
function listeBauen({ racks, kw, dichte }, w) {
  const d = DICHTEN[dichte];
  const t = aufteilen(racks, dichte);
  const typen = {};
  const nimm = (k, s) => { typen[k] = s; return kwVon(s); };
  let fest = 0;
  if (t.netz) fest += t.netz * nimm('netz', schrankAusVorlage('netz', { werte: w }));
  if (t.core) fest += t.core * nimm('core', schrankAusVorlage('core', { werte: w }));
  if (t.speicher) fest += t.speicher * nimm('speicher', schrankAusVorlage('speicher', { werte: w }));
  const art = dichte === 'ki' || dichte === 'fluessig' ? 'ki' : 'server';
  let summe = fest;
  if (t.rest) {
    const je = kw === null ? d.kw : Math.min(d.voll, Math.max(0.4, (kw - fest) / t.rest));
    summe += t.rest * nimm(art, art === 'ki' ? kiRack(dichte, w) : serverrack(je, w));
  }
  const folge = [...Array(t.netz).fill('netz'), ...Array(t.core).fill('core'), ...Array(t.speicher).fill('speicher'), ...Array(t.rest).fill(art)];
  return { typen, folge, kw: summe };
}

/** Module und Batterien für die Last. Reserve 20 % und ein Modul wie in strom/aufbau.js, bei zwei USV alles doppelt */
export function usvAuslegung(kw, redundanz, w, minuten = 5) {
  if (!(kw > 0)) return null;
  const wege = VERFUEGBARKEIT[redundanz].art === 'usv2' ? 2 : 1;
  const eta = ANNAHMEN.usvGrad.wert;
  const jeWeg = Math.max(1, Math.ceil(kw * 1.2 / USV_MODUL_KW)) + 1;
  const module = wege * jeWeg;
  const n = heFelder({ ...RACK_IM_RAUM, ...w })[0];
  const batterien = art => wege * Math.ceil(kw * minuten / 60 / (BATTERIEN[art].kwh * BATTERIEN[art].nutzbar * eta / ALTERUNG));
  // Blei, solange es in die Schränke passt, die schon für die Module nötig sind. Sonst Lithium: weniger Schränke und weniger Gewicht
  const racksFuer = art => {
    for (let r = Math.max(wege, Math.ceil(module / 5)); r < 99; r++) {
      const m = Math.ceil(module / r);
      const b = Math.ceil(batterien(art) / r);
      if (m <= 5 && b * 3 + m * 3 + 8 <= n) return { racks: r, module: m, batterien: b, art };
    }
    return null;
  };
  const [blei, lithium] = [racksFuer('ub'), racksFuer('ul')];
  return blei && blei.racks <= lithium.racks ? blei : lithium;
}
export const usvRack = (a, w) => gemerkt(['usv', a.module, a.batterien, a.art, w], () => {
  const teile = [...Array(a.batterien).fill(a.art), ...Array(a.module).fill('uv'), 'ug'];
  return { ...schrankAusVorlage('usv', { werte: w }), bestueckung: vonUnten(teile) };
});
export const leerRack = w => gemerkt(['leer', w], () => schrankAusVorlage('leer', { werte: w, name: 'Platz für später' }));

const EDGE = [['micro', '6'], ['micro', '10'], ['mini', '10'], ['mini', '15'], ['mini', '20'], ['mini', '30']];
/** Kleinste Leistungsstufe eines Micro DC oder Mini DC, die Last und Schränke trägt, genug Höheneinheiten hat und nicht kopflastig wird */
export function edgeSchrank({ kw, racks }, farbe = '9005') {
  for (const [art, leistung] of EDGE) {
    if (Number(leistung) < kw || [...STUFEN[art][leistung].teile].filter(t => t === 'r').length < racks) continue;
    for (const server of ['sb', 'sa']) {
      const e = edgeFuellen(art, leistung, kw, server, farbe);
      if (e.kw >= kw - 0.001 && e.schwerpunkt < 0.53) return e;
    }
  }
  return null;
}
function edgeFuellen(art, leistung, kw, server, farbe) {
  const werte = { leistung, farbe, hoehe: '2200', tiefe: '1200', usv: 'ja', monitoring: 'ja', brand: '2', sockel: '0' };
  if (['15', '20', '30'].includes(leistung)) werte.pdu = '7860208';   // ab 15 kVA dreiphasig (werkzeug/pakete/loesungen.mjs)
  const plan = edgePlan(werte, art);
  // Freie Höheneinheiten je Schrank, über alle Schränke durchgezählt
  const belegt = new Set(plan.liste.flatMap(q => Array.from({ length: q.hoehe }, (_, i) => q.feld * plan.n + q.unten + i + 1)));
  const geraete = [];
  let last = 0;
  const setze = (id, feld, vonOben = false) => {
    const [von, bis] = [feld * plan.n + 1, (feld + 1) * plan.n - he(id) + 1];
    for (let i = 0; i <= bis - von; i++) {
      const u = vonOben ? bis - i : von + i;
      const platz = Array.from({ length: he(id) }, (_, j) => u + j);
      if (platz.some(q => belegt.has(q))) continue;
      platz.forEach(q => belegt.add(q));
      geraete.push(neuerEinbau(id, u));
      last += watt(id);
      return true;
    }
    return false;
  };
  for (const id of ['pb', 'na', ...(kw > 3 ? ['na'] : [])]) setze(id, 0, true);
  if (plan.racks > 1) setze('da', plan.racks - 1);
  const felder = Array.from({ length: plan.racks }, (_, i) => i);
  for (let i = 0; last < kw * 1000 - 0.5; i++) {
    const rest = kw * 1000 - last;
    const id = server === 'sb' && rest > watt('sa') ? 'sb' : 'sa';
    if (last + watt(id) > Number(leistung) * 1000) break;
    if (!setze(id, i % plan.racks) && !felder.some(f => setze(id, f))) break;
  }
  // Lage des Schwerpunkts als Anteil der Schrankhöhe: schwere Geräte gehören nach unten (regeln/last.js: höchstens 55 %)
  const kg = geraete.map(e => [TECHNIK[e.geraet]?.kg || 0, ((e.he - 1) % plan.n) + he(e.geraet) / 2]);
  const schwerpunkt = kg.reduce((a, [m, h]) => a + m * h, 0) / Math.max(1, kg.reduce((a, [m]) => a + m, 0)) / plan.n;
  const name = `${art === 'micro' ? 'Micro DC' : 'Mini DC'} ${leistung} kW`;
  return {
    schrank: neuerSchrank({ name, produkt: `${art}-dc`, farbe: '#0F6E8C', werte, bestueckung: geraete.sort((a, b) => a.he - b.he) }),
    masse: plan.masse, kw: last / 1000, stufe: Number(leistung), racks: plan.racks, art, schwerpunkt,
  };
}
