/* =====================================================================
   PX Rack, NT Box, NT Mini Rack und NT Slimline als ganze Produkte: gewählte Werte → Baugruppe
   ---------------------------------------------------------------------
   pxBauen(w, o) · ntBoxBauen(w, o) · ntMiniBauen(w, o) · slimBauen(w, o)
     w  Merkmale des Produkts, dazu bestueckung („12sa.14sb“, siehe belegung.js)
     o  { grob, tueren }: grob = Fernansicht, tueren = 0 zu bis 1 auf, null = ohne Türen (wie in planbar.js)
   platzTiefe je Produkt: PLATZ · erlaubte Last der Einbauten: LAST. Beides nutzt auch planbar/schraenke.js
   Geräte, die nicht passen, bleiben draußen und stehen in b.hinweise
   ===================================================================== */
import { Bau } from './kern.js';
import { mass, N } from './masse.js';
import { TECHNIK } from './technik.js';
import { belegung, hindernis, nameVon } from './belegung.js';
import { einsetzen } from './rack.js';
import { bodenmodul, bodenTiefe, TEILE } from './einbau.js';
import { schrankPx, PX_HE } from './px.js';
import { ntBox, slimline } from './nt.js';

/** Abstand der beiden 19-Zoll-Ebenen im PX Rack je Tiefe (Rack-Katalog S. 55 bis 59) */
const ABSTAND = { 600: 347, 800: 547, 1000: 747, 1200: 747 };
/** Ausnahme laut S. 55: Netzwerkrack mit zweiflügliger Rücktür und Tiefe 1.000 hat 547 */
const abstandVon = w => (w.ebenen === '1' ? 0 : w.art === 'netzwerk' && w.rueck === '2' ? 547 : ABSTAND[w.tiefe]);
/** Platz für Stecker und Kabel hinter einem Gerät, wie beim IS-1 Rack */
export const STECKER = 60;
const P = n => mass('px', n), T = n => mass('nt', n);

/** Größte Gerätetiefe ab der vorderen 19-Zoll-Ebene */
export const PLATZ = {
  // Tiefe − 115 bis zur vorderen Ebene − 22 für die innenliegende Rücktür oder Rückwand − 60 für Stecker
  px: w => Number(w.tiefe) - P('vorn') - P('stufe') - STECKER,
  // nutzbare Tiefe laut Datenblatt (Tiefe − 55, bei der 3-teiligen Box 445) − 60 für Stecker
  box: w => (w.bauart === 'dreiteilig' ? T('dreiTief') : Number(w.tiefe) - T('nutzT')) - STECKER,
  mini: () => 600 - T('nutzT') - STECKER,
  slim: () => 600 - T('slimEbene') - STECKER,
};
/** Zulässige Last der Einbauten in kg: PX 7.500 N statisch (Datenblatt), NT 30 N je HE (Datenblatt), Slimline 5 kg je HE (Rack-Katalog S. 72) */
export const LAST = { px: () => 750, box: w => 3 * Number(w.he), mini: () => 3 * 18, slim: w => 5 * Number(w.he) };

const beginnen = (name, { grob = false, tueren = 0 }) => {
  const b = new Bau(name);
  b.fern = grob;
  b.tuerStand = tueren || 0;
  return b;
};
/** Tiefe der Dokumentenschublade mit 1 und 2 HE (Rack-Katalog S. 85). Die mit 1 HE braucht zwei 19-Zoll-Ebenen, der mit 2 HE reicht eine */
export const SCHUBLADE = { 1: 485, 2: 395 };
/** SCHÄFER-Einbauten, die in diesem Schrank nicht gehen, herausnehmen und melden. abstand 0 = nur eine 19-Zoll-Ebene */
function einbautenPruefen(b, w, { abstand, innen, frontboden, rangier, lade = true }) {
  const v = { ...w }, weg = (k, leer, grund) => { b.hinweise.push(grund); v[k] = leer; };
  if (!rangier && +v.rangier) weg('rangier', 0, 'Rangierpanel: vor der 19-Zoll-Ebene ist bis zur Tür zu wenig Platz.');
  if (v.schublade && v.schublade !== 'ohne') {
    if (!lade) weg('schublade', 'ohne', 'Dokumentenschublade: Die 19-Zoll-Ebene steht hier senkrecht.');
    else if (!abstand && v.schublade === '1') weg('schublade', 'ohne', 'Dokumentenschublade 1 HE: braucht zwei 19-Zoll-Ebenen.');
    else if (SCHUBLADE[v.schublade] > innen) weg('schublade', 'ohne', `Dokumentenschublade: ${SCHUBLADE[v.schublade]} mm tief, Platz sind ${innen} mm.`);
  }
  if (+v.auszugboeden && !bodenTiefe(abstand, true)) weg('auszugboeden', 0, 'Fachboden Vollauszug: passt nicht zum Abstand der 19-Zoll-Ebenen.');
  if (+v.fachboeden && !frontboden && !bodenTiefe(abstand, false)) weg('fachboeden', 0, 'Fachboden: passt nicht zum Abstand der 19-Zoll-Ebenen.');
  return v;
}
/** Technik und SCHÄFER-Einbauten in die 19-Zoll-Ebene setzen, auf Wunsch verkabeln. rangier: vor der Ebene ist Platz für Rangierbügel */
function einrichten(b, s, w, { platz, felder, last, grob, frontboden = false, rangier = true, lade = true }) {
  const abstand = s.ebenen[0].zv - s.ebenen[0].zh;
  const v = { ...einbautenPruefen(b, w, { abstand, innen: platz + STECKER, frontboden, rangier, lade }), platzTiefe: platz }, plan = belegung(v, felder);
  b.plan = plan;
  for (const id of new Set(plan.kein)) if (TECHNIK[id]) b.hinweise.push(`${nameVon(id)}: ${hindernis(id, v) || 'kein Platz mehr'}`);
  // Fachböden mit Frontbefestigung (NT, nur eine Ebene) setzt einsetzen() nicht: dort hängen Fachböden an zwei Ebenen
  const eigene = frontboden ? plan.plaetze.filter(p => p.id === 'xf') : [], e = s.ebenen[0];
  for (const p of eigene) TEILE.fachbodenFront(b, b.gruppe('Einbau', [e.x, e.y + p.unten * N.he, e.zv], { in: e.gruppe }), { stoff: s.stoff });
  einsetzen(b, s.g, s, v, { ...plan, plaetze: plan.plaetze.filter(p => !eigene.includes(p)) }, { grob });
  const kg = plan.plaetze.reduce((a, p) => a + (TECHNIK[p.id]?.kg || 0), 0);
  if (kg > last) b.hinweise.push(`Die Geräte wiegen ${Math.round(kg)} kg, zulässig sind ${last} kg.`);
}

/* ---------- PX Rack ---------- */
export function pxBauen(w, o = {}) {
  const B = +w.breite, H = +w.hoehe, Ti = +w.tiefe, b = beginnen('PX Rack', o), sockel = w.sockel === 'ja', offen = o.tueren === null, abstand = abstandVon(w);
  const vorn = w.art === 'server' ? 'loch' : 'glas', hinten = w.rueck === 'wand' ? 'wand' : w.art === 'server' ? 'loch' : 'zu';
  const s = schrankPx(b, { B, H, T: Ti, vorn: offen ? 'ohne' : vorn, hinten: offen && hinten !== 'wand' ? 'ohne' : hinten, geteilt: w.rueck === '2', seiten: w.seiten !== 'nein', abstand, luefter: (+w.luefter || 0) * 2, sockel, streben: +w.streben || 0, cschienen: +w.cschienen || 0, erdung: w.erdung === 'ja' });
  if (w.boden === 'ja') bodenmodul(b, s.g, { D: 500, G: Ti - 2 * P('stufe') - 6, oben: s.yBoden - 1, mit: true });
  // F und D für die Kabelwege: bis vor die Anschlagflächen der hinteren Pfosten
  einrichten(b, { ...s, F: Ti - 86 }, w, { platz: PLATZ.px(w), felder: [PX_HE[H]], last: LAST.px(w), grob: !!o.grob });
  b.masse = { breite: B, hoehe: H + P('fuss') + (sockel ? 100 : 0), tiefe: Ti };
  b.ansichten = [
    { id: 'hinten', name: 'Rückseite', richtung: [-0.62, 0.22, -1.4] },
    { id: 'offen', name: 'Innenraum', richtung: [-0.52, 0.2, 1.3], offen: true },
    { id: 'griff', name: 'Griff', richtung: [-0.35, 0.12, 1], ziel: [-B / 2 + P('rahmen') + P('griffX'), s.y0 + H / 2, Ti / 2], groesse: 260 },
    { id: 'ebene', name: '19-Zoll-Ebene', richtung: [-0.35, 0.2, 1], ziel: [B / 2 - 130, s.y0 + 150, Ti / 2 - 90], groesse: 330, offen: true },
    { id: 'dach', name: 'Dach', richtung: [-0.5, 1.3, 1], ziel: [0, s.y0 + H, 0], groesse: B * 1.1 },
  ];
  return b;
}

/* ---------- NT ---------- */
const ntAnsichten = ({ breite, hoehe, tiefe }, schlossX = -breite / 2 + T('schloss')) => [
  { id: 'hinten', name: 'Rückseite', richtung: [-0.7, 0.25, -1.3] },
  { id: 'offen', name: 'Innenraum', richtung: [-0.45, 0.2, 1.3], offen: true },
  { id: 'schloss', name: 'Verschluss', richtung: [-0.4, 0.15, 1], ziel: [schlossX, hoehe / 2, tiefe / 2], groesse: 180 },
  { id: 'oben', name: 'Kabeleinführung', richtung: [-0.4, 1.2, -0.8], ziel: [0, hoehe, -tiefe / 4], groesse: 460 },
];
/** Merkmale, die NT Box und NT Mini Rack gemeinsam haben */
const ntGemeinsam = w => ({ schloss: w.schloss, luft: w.luft || 'keine', ebene2: w.ebene2 === 'ja', seitluefter: +w.seitluefter || 0 });

export function ntBoxBauen(w, o = {}) {
  const b = beginnen('NT Box', o), he = +w.he, drei = w.bauart === 'dreiteilig';
  // Eine Kabelabfangschiene liegt der vormontierten Box bei
  const s = ntBox(b, { ...ntGemeinsam(w), he, T: drei ? 500 : +w.tiefe, art: w.bauart, stand: w.stand, tuer: o.tueren === null ? 'ohne' : 'glas', abfang: (w.bauart === 'montiert' ? 1 : 0) + (+w.abfang || 0) });
  einrichten(b, s, { ...w, verkabelung: 'nein' }, { platz: PLATZ.box(w), felder: [he], last: LAST.box(w), grob: !!o.grob, frontboden: true, rangier: false });
  b.ansichten = ntAnsichten(b.masse);
  return b;
}
export function ntMiniBauen(w, o = {}) {
  const b = beginnen('NT Mini Rack', o), loch = w.tuer === 'loch', schild = 'schwarz';
  const s = ntBox(b, { ...ntGemeinsam(w), he: 18, hoehe: T('miniHoehe')[1], T: 600, tuer: o.tueren === null ? 'ohne' : w.tuer, stand: 'stell', schild, abfang: +w.abfang || 0 });
  einrichten(b, s, { ...w, verkabelung: 'nein' }, { platz: PLATZ.mini(), felder: [18], last: LAST.mini(), grob: !!o.grob, frontboden: true, rangier: false });
  b.ansichten = ntAnsichten(b.masse, loch ? T('breite') / 2 - T('schloss') : undefined);
  return b;
}
export function slimBauen(w, o = {}) {
  const b = beginnen('NT Box Slimline', o), he = +w.he, s = slimline(b, { he, luefter: w.luefter === 'ja', tuer: o.tueren === null ? 'ohne' : 'glas' });
  einrichten(b, s, { ...w, verkabelung: 'nein' }, { platz: PLATZ.slim(), felder: [he], last: LAST.slim(w), grob: !!o.grob, frontboden: true, lade: false });
  b.ansichten = [...ntAnsichten(b.masse).filter(a => a.id !== 'hinten'), { id: 'hinten', name: 'Rückseite und Winkeltür', richtung: [-0.9, 0.25, -1.2] }];
  return b;
}
