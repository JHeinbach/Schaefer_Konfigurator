/* =====================================================================
   Aktionen im Grundriss: eine Stelle für Tasten, Kontextmenü, Leiste an der Auswahl, Struktur und Befehlssuche
   ===================================================================== */
import { ausfuehren } from '../../kern/befehle.js';
import { buchstabe, platzName, raumVon } from '../../kern/modell.js';
import { SCHRANK_VORLAGEN } from '../../kern/vorlagen.js';
import { planbar } from '../../../werkzeug/bau/planbar.js';
import { tasteText } from '../ui.js';
import { zahl } from '../format.js';
import { ansichtSetzen, aktion, melden, menue, raumJetzt, setzen, tun, tunListe, waehlen, z } from '../zustand.js';
import { GANGBREITEN, kastenVon, raumKasten, reihenKasten, vereinen } from './geo.js';
import { hinstellen } from './einsetzen.js';
import { aendern, ansicht, einpassen, fangSchritt, kamera, teileGewaehlt, werkzeugSetzen } from './stand.js';

const raumNoetig = () => raumJetzt() || null;
export const reiheZu = platzId => raumJetzt()?.reihen.find(q => q.plaetze.some(t => t.id === platzId)) || null;
/** Gewählte Reihen (auch über einen Platz) */
export function reihenGewaehlt() {
  const l = z.auswahl.map(e => (e.art === 'reihe' ? raumJetzt()?.reihen.find(q => q.id === e.id) : e.art === 'platz' ? reiheZu(e.id) : null)).filter(Boolean);
  return [...new Set(l)];
}
/** Schranktyp der Auswahl, wenn es genau einer ist */
export function schrankGewaehlt() {
  const raum = raumJetzt();
  const typen = new Set();
  for (const e of z.auswahl) {
    if (e.art === 'platz') typen.add(reiheZu(e.id)?.plaetze.find(t => t.id === e.id)?.typ);
    if (e.art === 'objekt') typen.add(raum?.objekte.find(o => o.id === e.id)?.schrank);
  }
  const [id] = typen;
  return typen.size === 1 ? z.projekt.schraenke.find(s => s.id === id) || null : null;
}

export function loeschen() {
  const teile = teileGewaehlt();
  if (teile.length) tun('plan.loeschen', { teile });
}
export function verdoppeln() {
  const teile = teileGewaehlt();
  if (!teile.length) return;
  const neu = tun('plan.verdoppeln', { teile });
  if (!neu) return;
  const raum = raumJetzt();
  waehlen(neu.map(id => ({ id, art: raum.reihen.some(q => q.id === id) ? 'reihe' : raum.objekte.some(o => o.id === id) ? 'objekt' : 'platz' })));
}
export function drehen(viertel = 1) {
  const teile = teileGewaehlt();
  if (teile.length) tun('plan.drehen', { teile, viertel });
}
export function allesWaehlen() {
  const raum = raumNoetig();
  if (raum) waehlen([...raum.reihen.map(q => ({ art: 'reihe', id: q.id })), ...raum.objekte.map(o => ({ art: 'objekt', id: o.id }))]);
}
/** Pfeiltasten: Schränke rücken in ihrer Reihe weiter, alles andere verschiebt sich */
export function schiebenUm(rx, rz, weit) {
  const nurPlatz = z.auswahl.length > 0 && z.auswahl.every(e => e.art === 'platz');
  if (nurPlatz) {
    const reihen = reihenGewaehlt();
    if (reihen.length !== 1) return;
    const [q] = reihen;
    const richtung = [rx, -rz, -rx, rz][q.r];
    if (!richtung) return;
    const ids = q.plaetze.filter(t => z.auswahl.some(e => e.id === t.id)).map(t => t.id);
    const rest = q.plaetze.filter(t => !ids.includes(t.id));
    const vorher = q.plaetze.slice(0, q.plaetze.findIndex(t => t.id === ids[0])).filter(t => !ids.includes(t.id)).length;
    const stelle = Math.min(rest.length, Math.max(0, vorher + richtung));
    if (stelle !== vorher) tun('plan.umstellen', { plaetze: ids, reihe: q.id, stelle });
    return;
  }
  const teile = teileGewaehlt();
  if (teile.length) tun('plan.bewegen', { teile, dx: rx * weit, dz: rz * weit }, { zusammen: 'pfeil' });
}
export function bestuecken() {
  const s = schrankGewaehlt();
  if (s) setzen({ schrankId: s.id, modul: 'schrank' });
}
/** Escape: Platz → Reihe → nichts */
export function hinauf() {
  const [e] = z.auswahl;
  if (e?.art === 'platz') { waehlen(reihenGewaehlt().map(q => ({ art: 'reihe', id: q.id }))); return true; }
  if (e) { waehlen(null); return true; }
  return false;
}

/** Gegenreihe für einen Kaltgang; reicht der Raum nicht, wächst er mit */
export function gegenreihe(reihe, gang = 1200) {
  const raum = raumNoetig();
  if (!raum || !reihe) return;
  const kopieren = { name: 'reihe.kopieren', args: { reihe: reihe.id, spiegeln: true, gang } };
  let liste = [kopieren];
  try {
    const probe = ausfuehren(z.projekt, 'reihe.kopieren', kopieren.args);
    const neu = raumVon(probe.projekt, raum.id);
    const k = reihenKasten(probe.projekt, neu, neu.reihen.at(-1));
    const w = raumKasten(raum);
    const fehlt = [w.z0 - k.z0, k.x1 - w.x1, k.z1 - w.z1, w.x0 - k.x0];
    liste = [...fehlt.flatMap((mm, wand) => (mm > 0 ? [{ name: 'plan.wand', args: { raum: raum.id, wand, um: Math.ceil((mm + 900) / 100) * 100 } }] : [])), kopieren];
  } catch { /* der Befehl meldet den Grund selbst */ }
  const werte = tunListe(liste, { titel: 'Kaltgang gebildet' });
  if (!werte) return;
  waehlen({ art: 'reihe', id: werte.at(-1) });
  if (liste.length > 1) melden('Der Raum ist mitgewachsen, damit die Reihe hineinpasst.');
}

/* ---------- Ausrichten ---------- */
export function ausrichten(art) {
  const raum = raumNoetig();
  const teile = z.auswahl.filter(e => e.art !== 'platz' && !(e.art === 'objekt' && raum.objekte.find(o => o.id === e.id)?.art === 'tuer')).map(e => ({ e, k: kastenVon(z.projekt, raum, e) })).filter(t => t.k);
  if (teile.length < 2) return;
  const u = vereinen(teile.map(t => t.k));
  const achse = ['links', 'mitte', 'rechts', 'verteilenX'].includes(art) ? 'x' : 'z';
  const [a, b] = [`${achse}0`, `${achse}1`];
  const weg = new Map();
  if (art.startsWith('verteilen')) {
    const l = [...teile].sort((p, q) => p.k[a] - q.k[a]);
    const luft = (u[b] - u[a] - l.reduce((n, t) => n + t.k[b] - t.k[a], 0)) / (l.length - 1);
    let pos = u[a];
    for (const t of l) { weg.set(t, pos - t.k[a]); pos += t.k[b] - t.k[a] + luft; }
  } else for (const t of teile) weg.set(t, art === 'links' || art === 'oben' ? u[a] - t.k[a] : art === 'rechts' || art === 'unten' ? u[b] - t.k[b] : (u[a] + u[b]) / 2 - (t.k[a] + t.k[b]) / 2);
  const liste = [...weg].filter(([, d]) => Math.abs(d) >= 1).map(([t, d]) => ({ name: 'plan.bewegen', args: { teile: [t.e.id], dx: achse === 'x' ? d : 0, dz: achse === 'z' ? d : 0 } }));
  if (liste.length) tunListe(liste, { titel: 'Ausgerichtet' });
}
export const ausrichtenMenue = e => menue(e, [
  { titel: 'Links', tun: () => ausrichten('links') }, { titel: 'Mitte', tun: () => ausrichten('mitte') }, { titel: 'Rechts', tun: () => ausrichten('rechts') }, 'linie',
  { titel: 'Hinten', tun: () => ausrichten('oben') }, { titel: 'Auf einer Höhe', tun: () => ausrichten('hoehe') }, { titel: 'Vorn', tun: () => ausrichten('unten') },
  ...(z.auswahl.length > 2 ? ['linie', { titel: 'Nebeneinander verteilen', tun: () => ausrichten('verteilenX') }, { titel: 'Hintereinander verteilen', tun: () => ausrichten('verteilenZ') }] : []),
]);

/* ---------- Aus- und einblenden ---------- */
export function ausblenden(ids, aus = true) {
  const l = new Set(ansicht().versteckt);
  for (const id of ids) if (aus) l.add(id); else l.delete(id);
  ansichtSetzen('plan', { versteckt: [...l].slice(-400) });
  if (aus) waehlen(z.auswahl.filter(e => !ids.includes(e.id)));
}

/* ---------- Menüs ---------- */
/** Schranktypen, die in einer Reihe stehen können, dazu Vorlagen, SideCooler und Lücke. nimm(ding) */
export function typEintraege(nimm, { an } = {}) {
  const p = z.projekt;
  const eigene = p.schraenke.filter(s => planbar(s.produkt)?.reihe);
  const namen = new Set(eigene.map(s => s.name));
  return [
    ...(eigene.length ? [{ gruppe: 'Schränke im Projekt' }, ...eigene.map(s => ({ titel: s.name, farbe: s.farbe, an: an === s.id || undefined, tun: () => nimm({ art: 'typ', id: s.id }) }))] : []),
    { gruppe: 'Neu aus Vorlage' }, ...SCHRANK_VORLAGEN.filter(v => !namen.has(v.name)).map(v => ({ titel: v.name, farbe: v.farbe, tun: () => nimm({ art: 'vorlage', id: v.id }) })),
    'linie', { titel: 'SideCooler', symbol: 'kuehler', an: an === 'K' || undefined, tun: () => nimm({ art: 'K' }) }, { titel: 'Lücke, 600 mm', symbol: 'sperre', an: an === 'L' || undefined, tun: () => nimm({ art: 'L' }) },
  ];
}
export const einfuegeMenue = (e, reihe, stelle) => menue(e, typEintraege(ding => hinstellen(ding, { art: 'reihe', reihe, stelle })), { breite: 250 });
let tausch = 0;
/** Gewählte Plätze durch einen anderen Typ ersetzen */
export function ersetzen(ding) {
  const plaetze = z.auswahl.filter(e => e.art === 'platz').map(e => e.id);
  if (!plaetze.length) return;
  const zusammen = `#tausch${++tausch}`;
  let typ = ding.art === 'K' || ding.art === 'L' ? ding.art : ding.id;
  if (ding.art === 'vorlage') {
    const raum = raumJetzt();
    typ = tun('schrank.neu', { vorlage: ding.id, werte: { hoehe: raum.w.hoehe, tiefe: raum.w.tiefe, farbe: raum.w.farbe } }, { zusammen });
  }
  if (typ) tun('platz.ersetzen', { plaetze, typ }, { zusammen });
}
export const tauschMenue = e => {
  const raum = raumJetzt();
  const typen = new Set(z.auswahl.map(a => raum?.reihen.flatMap(q => q.plaetze).find(t => t.id === a.id)?.typ));
  menue(e, typEintraege(ersetzen, { an: typen.size === 1 ? [...typen][0] : null }), { breite: 250 });
};
export const gangMenue = (e, reihe) => menue(e, [{ gruppe: 'Kaltgang bilden' }, ...GANGBREITEN.map(g => ({ titel: `Gang ${zahl(g)} mm`, symbol: 'gang', tun: () => gegenreihe(reihe, g) }))]);

export function kontextMenue(e) {
  const raum = raumNoetig();
  if (!raum) return;
  const l = z.auswahl;
  if (!l.length) {
    menue(e, [
      { titel: 'Alles wählen', taste: tasteText('mod+a'), tun: allesWaehlen }, { titel: 'Einpassen', symbol: 'einpassen', taste: '0', tun: () => einpassen() },
      { titel: 'Raum bearbeiten', symbol: 'raum', tun: () => waehlen(null) }, 'linie',
      { titel: 'Ecke abziehen', symbol: 'ausrichten', tun: () => werkzeugSetzen('ecke') }, { titel: 'Messen', symbol: 'messen', taste: 'M', tun: () => werkzeugSetzen('messen') },
      ...(ansicht().versteckt.length ? ['linie', { titel: 'Alles einblenden', symbol: 'auge', tun: () => ansichtSetzen('plan', { versteckt: [] }) }] : []),
    ]);
    return;
  }
  const plaetze = l.every(x => x.art === 'platz');
  const reihen = l.every(x => x.art === 'reihe') ? reihenGewaehlt() : [];
  const einzeln = plaetze && l.length === 1 ? reiheZu(l[0].id) : null;
  const i = einzeln ? einzeln.plaetze.findIndex(t => t.id === l[0].id) : -1;
  menue(e, [
    schrankGewaehlt() && { titel: 'Bestücken', symbol: 'schrank', tun: bestuecken },
    plaetze && { titel: 'Tauschen gegen …', symbol: 'vergleich', tun: () => tauschMenue(e) },
    einzeln && { titel: 'Links einfügen …', symbol: 'plus', tun: () => einfuegeMenue(e, einzeln, i) },
    einzeln && { titel: 'Rechts einfügen …', symbol: 'plus', tun: () => einfuegeMenue(e, einzeln, i + 1) },
    einzeln && { titel: 'Ganze Reihe wählen', symbol: 'raum', taste: 'Esc', tun: hinauf },
    reihen.length === 1 && { titel: 'Kaltgang bilden, 1.200 mm', symbol: 'gang', taste: 'G', tun: () => gegenreihe(reihen[0]) },
    (plaetze || reihen.length > 0 || schrankGewaehlt()) && 'linie',
    { titel: 'Drehen', symbol: 'drehen', taste: 'R', aus: plaetze, tun: () => drehen(1) },
    { titel: 'Verdoppeln', symbol: 'kopieren', taste: tasteText('mod+d'), tun: verdoppeln },
    !plaetze && l.length > 1 && { titel: 'Ausrichten …', symbol: 'ausrichten', tun: () => ausrichtenMenue(e) },
    !plaetze && { titel: 'Ausblenden', symbol: 'augezu', tun: () => ausblenden(l.map(x => x.id)) },
    'linie', { titel: 'Löschen', symbol: 'papierkorb', taste: tasteText('delete'), gefahr: true, tun: loeschen },
  ]);
}

/* ---------- Maß eintippen ---------- */
export function massEingeben(m, ort = {}) {
  const raum = raumNoetig();
  if (!raum) return;
  const mitte = m.objekt ? { x: (m.objekt.x + m.objekt.x2) / 2, z: (m.objekt.z + m.objekt.z2) / 2 } : { x: (m.x0 + m.x1) / 2, z: (m.z0 + m.z1) / 2 };
  const k = kamera(raum);
  const versatz = m.aussen === 'oben' ? [0, -200 * k.s - 18] : m.aussen === 'links' ? [-200 * k.s - 18, 0] : [0, 0];
  const setze = v => {
    if (m.objekt) {
      const o = m.objekt;
      const f = v / (Math.hypot(o.x2 - o.x, o.z2 - o.z) || 1);
      tun('objekt.aendern', { objekt: o.id, x2: Math.round(o.x + (o.x2 - o.x) * f), z2: Math.round(o.z + (o.z2 - o.z) * f) });
    } else if (m.aktion.feld) tun('plan.wand', { raum: raum.id, wand: m.aktion.feld === 'breite' ? 1 : 2, um: v - raum[m.aktion.feld] });
    else tun('plan.abstand', { raum: raum.id, ...m.aktion, mm: v, mit: true });
  };
  aendern({ eingabe: { id: m.id, ...mitte, versatz, wert: Math.round(m.mm), titel: m.titel, schnell: m.gang ? GANGBREITEN : null, min: m.aktion?.feld ? 1500 : 0, tun: setze, ...ort } });
}

/* ---------- Tasten und Befehlssuche ---------- */
export const WERKZEUGE = [
  ['wahl', 'Auswählen', 'zeiger', 'v', 'Anklicken, ziehen, Rahmen aufziehen'],
  ['hand', 'Verschieben', 'hand', 'h', 'Ausschnitt verschieben, auch mit gedrückter Leertaste'],
  ['messen', 'Messen', 'messen', 'm', 'Zwei Punkte anklicken'],
  null,
  ['tuer', 'Raumtür', 'tuer', 'd', 'An eine Wand klicken'],
  ['saeule', 'Säule', 'saeule', 's', 'Klick setzt eine Säule'],
  ['block', 'Gesperrte Fläche', 'sperre', 'b', 'Rechteck aufziehen'],
  ['ecke', 'Ecke abziehen', 'ecke', 'e', 'Klick zieht die Ecke bis zum Zeiger ab, für L-förmige Räume'],
  ['text', 'Text', 'text', 't', 'Klick setzt einen Text'],
  ['mass', 'Maßlinie', 'mass', 'l', 'Zwei Punkte anklicken, das Maß bleibt im Plan'],
];
const nurPlan = () => z.modul === 'raum' && !!raumJetzt();
export function tasten({ blick }) {
  const weit = e => (e.altKey ? 10 : e.shiftKey ? 600 : Math.max(100, fangSchritt()));
  const pfeil = (rx, rz) => e => { if (!z.auswahl.length) return false; schiebenUm(rx, rz, weit(e)); return true; };
  const alle = {};
  for (const [name, rx, rz] of [['arrowleft', -1, 0], ['arrowright', 1, 0], ['arrowup', 0, -1], ['arrowdown', 0, 1]]) for (const vor of ['', 'shift+', 'alt+']) alle[vor + name] = pfeil(rx, rz);
  for (const w of WERKZEUGE) if (w) alle[w[3]] = () => { if (blick() === '3d') return false; werkzeugSetzen(w[0]); return true; };
  return {
    ...alle, delete: loeschen, 'mod+d': verdoppeln, r: () => drehen(1), 'shift+r': () => drehen(3), 'mod+a': allesWaehlen,
    g: () => { const [q] = reihenGewaehlt(); if (q) gegenreihe(q); }, enter: () => { if (!schrankGewaehlt()) return false; bestuecken(); return true; },
    0: () => einpassen(), f: () => { const k = vereinen(z.auswahl.map(e => kastenVon(z.projekt, raumJetzt(), e)).filter(Boolean)); if (k) einpassen(k); },
  };
}
export function aktionenAnmelden(blickSetzen) {
  const l = [
    ...WERKZEUGE.filter(Boolean).slice(2).map(([id, titel, symbol, taste, text]) => ({ id: `plan-${id}`, titel, text, symbol, taste: taste.toUpperCase(), wenn: nurPlan, tun: () => werkzeugSetzen(id) })),
    { id: 'plan-einpassen', titel: 'Plan einpassen', symbol: 'einpassen', taste: '0', wenn: nurPlan, tun: () => einpassen() },
    { id: 'plan-3d', titel: 'Plan, 3D oder geteilt', symbol: 'geteilt', taste: 'Tab', wenn: nurPlan, tun: () => blickSetzen() },
    { id: 'plan-gang', titel: 'Kaltgang aus der gewählten Reihe bilden', symbol: 'gang', taste: 'G', wenn: () => nurPlan() && reihenGewaehlt().length === 1, tun: () => gegenreihe(reihenGewaehlt()[0]) },
    { id: 'plan-boden', titel: 'Raumgröße an die Reihen anpassen', symbol: 'einpassen', wenn: () => nurPlan() && raumJetzt().reihen.length > 0, tun: () => { tun('raum.einpassen', { raum: raumJetzt().id }); einpassen(); } },
    { id: 'plan-ordnen', titel: 'Reihen neu durchzählen (A, B, C)', symbol: 'liste', wenn: () => nurPlan() && raumJetzt().reihen.length > 1, tun: () => tun('plan.reihenOrdnen', { raum: raumJetzt().id }) },
  ].map(a => aktion({ gruppe: 'Raum', ...a }));
  return () => l.forEach(ab => ab());
}
/** Name eines gewählten Teils für Überschriften und Meldungen */
export function teilName(p, raum, e) {
  if (e.art === 'platz') { const q = reiheZu(e.id); return q ? platzName(raumJetzt(), q, q.plaetze.find(t => t.id === e.id)) : ''; }
  if (e.art === 'reihe') return `Reihe ${buchstabe(raum.reihen.findIndex(q => q.id === e.id))}`;
  const o = raum.objekte.find(x => x.id === e.id);
  if (!o) return '';
  return o.name || (o.art === 'schrank' ? p.schraenke.find(s => s.id === o.schrank)?.name : o.art === 'produkt' ? planbar(o.produkt).name : { saeule: 'Säule', block: 'Gesperrte Fläche', tuer: 'Raumtür', text: o.text || 'Text', mass: 'Maßlinie' }[o.art]);
}
