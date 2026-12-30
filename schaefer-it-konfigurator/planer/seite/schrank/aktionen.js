/* =====================================================================
   Aktionen des Moduls Schränke: einsetzen, schieben, verdoppeln, kopieren, tauschen, ordnen, Menüs und Tastenkürzel
   ===================================================================== */
import { SCHRANK_VORLAGEN } from '../../kern/vorlagen.js';
import { einbauVon, geraetVon, orteVon, schrankVon } from '../../kern/modell.js';
import { ablage, belegt, freieStelle, heDes } from '../../kern/schrankplan.js';
import { TECHNIK, techVon, weiteVon } from '../../kern/technik.js';
import { fertig, produkt } from '../../kern/produkte.js';
import { VORLAGEN } from '../../../werkzeug/bau/belegung.js';
import { SCHRANKARTEN, planbar } from '../../../werkzeug/bau/planbar.js';
import { eingeben, fragen, tasteText } from '../ui.js';
import { aktion, dialog, melden, menue, setzen, tun, waehlen, z } from '../zustand.js';
import { ansicht, ansichtAendern, flach, flachSetzen, offenerSchrank } from './stand.js';
import { EinleseDialog } from './einlesen.js';

/* ---------- Auswahl ---------- */
/** Gewählte Einbauten eines Schranks: der erste gewählte bestimmt, welcher Schrank gemeint ist */
export function gewaehlte(st = z) {
  const l = st.auswahl.filter(e => e.art === 'einbau').map(e => einbauVon(st.projekt, e.id)).filter(Boolean);
  const s = l[0]?.schrank;
  return { schrank: s || null, einbauten: l.filter(x => x.schrank === s).map(x => x.einbau).sort((a, b) => a.he - b.he) };
}
/** Teile für ablage(): Abstände zur untersten Höheneinheit; neu = als Kopien */
export function teileVon(einbauten, { neu = false } = {}) {
  const ab = Math.min(...einbauten.map(e => e.he));
  return einbauten.map(e => ({ geraet: e.geraet, dhe: e.he - ab, ...(neu ? { name: e.name, ...(e.watt != null ? { watt: e.watt } : {}), ...(e.kg != null ? { kg: e.kg } : {}), ...(e.notiz ? { notiz: e.notiz } : {}) } : { einbau: e.id }) }));
}
const alsAuswahl = ids => ids.map(id => ({ art: 'einbau', id }));

/* ---------- Bestücken ---------- */
/** Gerät aus der Bibliothek: auf den gewählten Einbauplatz, sonst Netzwerk von oben und alles andere von unten */
export function einsetzen(id) {
  const s = offenerSchrank();
  if (!s) { melden('Legen Sie zuerst einen Schrank an.'); return; }
  const p = z.projekt;
  const b = belegt(p, s);
  const warum = b.grund(id);
  if (warum) { melden(warum, { art: 'fehler' }); return; }
  const h = heDes(p, id, b.v);
  const wunsch = flach.ziel?.schrank === s.id ? flach.ziel.he : null;
  const vonOben = ['netz', 'patch'].includes(techVon(id)?.gruppe) || !techVon(id);
  const he = wunsch && b.passt(wunsch, h, id) ? wunsch : freieStelle(p, s, id, wunsch ? { ab: wunsch } : { vonOben });
  if (!he) { melden(`Für ${geraetVon(p, id)?.name || 'das Gerät'} ist kein Platz mehr frei.`, { art: 'fehler' }); return; }
  const ids = tun('einbau.ablegen', { schrank: s.id, he, teile: [{ geraet: id, dhe: 0 }], nurFrei: true });
  if (!ids) return;
  waehlen(alsAuswahl(ids));
  if (wunsch) {
    const danach = belegt(z.projekt, schrankVon(z.projekt, s.id));
    flachSetzen({ ziel: danach.feldBei(he + h) && !danach.voll[he + h] ? { schrank: s.id, he: he + h } : null });
  }
}
/** Auswahl um einen Platz nach oben (1) oder unten (-1): Belegtes wird übersprungen */
export function schieben(r) {
  const { schrank: s, einbauten } = gewaehlte();
  if (!s) return false;
  const teile = teileVon(einbauten);
  const { n } = belegt(z.projekt, s);
  for (let he = einbauten[0].he + r; he >= 1 && he <= n; he += r) {
    if (ablage(z.projekt, s, teile, he, { tauschen: false, platzMachen: false }).art !== 'frei') continue;
    tun('einbau.ablegen', { schrank: s.id, he, teile, nurFrei: true }, { zusammen: 'schieben' });
    return true;
  }
  return true;
}
function legen(s, teile, ab) {
  const { n } = belegt(z.projekt, s);
  const stellen = Array.from({ length: n }, (_, i) => i + 1).sort((a, b) => Math.abs(a - ab) - Math.abs(b - ab) || b - a);
  const he = stellen.find(x => ablage(z.projekt, s, teile, x, { tauschen: false, platzMachen: false }).art === 'frei');
  if (!he) { melden('Dafür ist im Schrank kein zusammenhängender Platz frei.', { art: 'fehler' }); return; }
  const ids = tun('einbau.ablegen', { schrank: s.id, he, teile, nurFrei: true });
  if (ids) waehlen(alsAuswahl(ids));
}
export function verdoppeln() {
  const { schrank: s, einbauten } = gewaehlte();
  if (!s) return false;
  const oben = einbauten.at(-1);
  legen(s, teileVon(einbauten, { neu: true }), oben.he + heDes(z.projekt, oben.geraet, belegt(z.projekt, s).v));
  return true;
}
let zwischenablage = null;
export function kopieren() {
  const { einbauten } = gewaehlte();
  if (!einbauten.length) return false;
  zwischenablage = teileVon(einbauten, { neu: true });
  melden(einbauten.length > 1 ? `${einbauten.length} Geräte kopiert.` : 'Gerät kopiert.');
  return true;
}
export function einfuegen() {
  const s = offenerSchrank();
  if (!zwischenablage || !s) return false;
  legen(s, zwischenablage, flach.ziel?.schrank === s.id ? flach.ziel.he : 1);
  return true;
}
export function entfernen() {
  const { einbauten } = gewaehlte();
  if (!einbauten.length) return false;
  tun('einbau.entfernen', { einbauten: einbauten.map(e => e.id) });
  return true;
}
function allesWaehlen() {
  const s = offenerSchrank();
  if (!s?.bestueckung.length) return false;
  waehlen(alsAuswahl(s.bestueckung.map(e => e.id)));
  return true;
}
/** Nächstes Gerät darüber oder darunter wählen */
function nachbar(r) {
  const { schrank: s, einbauten } = gewaehlte();
  const l = [...((s || offenerSchrank())?.bestueckung || [])].sort((a, b) => a.he - b.he);
  if (!l.length) return false;
  const i = einbauten.length ? l.indexOf(r > 0 ? einbauten.at(-1) : einbauten[0]) + r : r > 0 ? 0 : l.length - 1;
  if (l[i]) waehlen({ art: 'einbau', id: l[i].id });
  return true;
}
export const nameTippen = () => {
  const f = document.querySelector('.schrank-rechts input[data-feld="name"]');
  f?.focus();
  return Boolean(f);
};

/* ---------- Menüs ---------- */
/** Gleich breite Geräte, die an dieser Stelle Platz haben, zuerst die der gleichen Art */
export function tauschMenue(e, einbau) {
  const { schrank: s } = einbauVon(z.projekt, einbau.id);
  const b = belegt(z.projekt, s, [einbau.id]);
  const art = techVon(einbau.geraet)?.gruppe;
  const passt = Object.entries(weiteVon(einbau.geraet) === 21 ? {} : TECHNIK).filter(([id, t]) => id !== einbau.geraet && b.passt(einbau.he, t.he, id) && !b.grund(id));
  const gleich = passt.filter(([, t]) => t.gruppe === art);
  const l = (gleich.length ? gleich : passt).sort((x, y) => x[1].he - y[1].he).slice(0, 24);
  if (!l.length) { melden('Hierfür gibt es kein anderes Gerät, das passt.'); return; }
  menue(e, [{ gruppe: 'Tauschen gegen' }, ...l.map(([id, t]) => ({ titel: t.name, text: `${t.he} HE, ${t.watt} W`, tun: () => tun('einbau.tauschen', { einbau: einbau.id, geraet: id }) }))], { breite: 300 });
}
export function geraetMenue(e, einbau) {
  if (!z.auswahl.some(x => x.id === einbau.id)) waehlen({ art: 'einbau', id: einbau.id });
  const viele = gewaehlte().einbauten.length > 1;
  menue(e, [
    !viele && { titel: 'Benennen', symbol: 'bearbeiten', taste: 'Enter', tun: () => setTimeout(nameTippen) },
    !viele && techVon(einbau.geraet) && { titel: 'Tauschen gegen …', symbol: 'vergleich', tun: () => setTimeout(() => tauschMenue(e, einbau)) },
    { titel: 'Verdoppeln', symbol: 'kopieren', taste: tasteText('mod+d'), tun: verdoppeln },
    { titel: 'Kopieren', taste: tasteText('mod+c'), tun: kopieren },
    'linie',
    { titel: 'Entfernen', symbol: 'papierkorb', taste: tasteText('delete'), gefahr: true, tun: entfernen },
  ]);
}
const ordnen = (s, wie) => { if (tun('einbau.ordnen', { schrank: s.id, wie })) melden('Geordnet.', { art: 'ok' }); };
export function schrankInhaltMenue(e, s) {
  const e19 = planbar(s.produkt).weite === 19;
  const vorlage = async (id, name) => {
    if (s.bestueckung.length && !await fragen({ titel: name ? `Vorlage „${name}“ einsetzen?` : 'Schrank leeren?', text: `Die ${s.bestueckung.length} Geräte im Schrank werden ${name ? 'ersetzt' : 'entfernt'}. Rückgängig machen ist möglich.`, ja: name ? 'Ersetzen' : 'Leeren' })) return;
    tun('einbau.vorlage', { schrank: s.id, vorlage: id });
  };
  menue(e, [
    { gruppe: 'Ordnen' },
    { titel: 'Schweres nach unten', text: 'Netzwerk und Patchfelder bleiben', symbol: 'gewicht', aus: s.bestueckung.length < 2, tun: () => ordnen(s, 'gewicht') },
    { titel: 'Lücken nach unten schließen', symbol: 'ausrichten', aus: !s.bestueckung.length, tun: () => ordnen(s, 'unten') },
    { titel: 'Lücken nach oben schließen', aus: !s.bestueckung.length, tun: () => ordnen(s, 'oben') },
    ...(e19 ? [{ gruppe: 'Vorlage einsetzen' }, ...VORLAGEN.map(([id, name]) => ({ titel: name, tun: () => vorlage(id, name) }))] : []),
    'linie',
    { titel: 'Schrank leeren', symbol: 'papierkorb', gefahr: true, aus: !s.bestueckung.length, tun: () => vorlage('leer', '') },
  ], { breite: 290 });
}
export function neuerSchrankMenue(e) {
  const neu = args => {
    const id = tun('schrank.neu', args);
    if (id) setzen({ schrankId: id, auswahl: [] });
  };
  menue(e, [
    { gruppe: 'IS-1 Rack' }, ...SCHRANK_VORLAGEN.map(v => ({ titel: v.name, text: v.text, farbe: v.farbe, tun: () => neu({ vorlage: v.id }) })),
    { gruppe: 'Andere Schränke' }, ...SCHRANKARTEN.filter(a => a.id !== 'is1-rack' && a.felder(fertig(a.id, produktStart(a.id))).length).map(a => ({ titel: a.name, symbol: 'schrank', tun: () => neu({ produkt: a.id }) })),
    'linie', { titel: 'Geräteliste einlesen', text: 'Aus Excel oder CSV', symbol: 'hochladen', tun: () => dialog(EinleseDialog) },
  ], { breite: 310 });
}
const produktStart = id => produkt(id)?.start || {};
export async function schrankLoeschen(s) {
  const n = orteVon(z.projekt, s.id).length, imGang = z.projekt.raeume.some(r => r.w.einhausung === 'kalt' && r.reihen.length > 1 && r.reihen.some(q => q.plaetze.some(t => t.typ === s.id)));
  if (n && !await fragen({ titel: `${s.name} löschen?`, text: `Der Schrank steht ${n} Mal in den Räumen und wird auch dort entfernt.${!imGang ? '' : s.bestueckung.length && s.produkt === 'is1-rack' ? ' Im Kaltgang bleibt dafür ein leeres Rack stehen, damit die Einhausung passt.' : ' An seiner Stelle bleibt eine Lücke, die Einhausung des Gangs passt dann nicht mehr.'}`, ja: 'Löschen', gefahr: true })) return;
  tun('schrank.loeschen', { schrank: s.id, mitExemplaren: true });
}
export const schrankKopieren = s => {
  const id = tun('schrank.kopieren', { schrank: s.id });
  if (id) setzen({ schrankId: id, auswahl: [] });
};
export function schrankMenue(e, s) {
  menue(e, [
    { titel: 'Umbenennen', symbol: 'bearbeiten', tun: async () => { const name = await eingeben({ titel: 'Schrank umbenennen', wert: s.name }); if (name) tun('schrank.aendern', { schrank: s.id, name }); } },
    { titel: 'Kopieren', symbol: 'kopieren', tun: () => schrankKopieren(s) },
    'linie', { titel: 'Löschen', symbol: 'papierkorb', gefahr: true, tun: () => schrankLoeschen(s) },
  ]);
}
/** Schrank öffnen; die Auswahl der Geräte gehört zum vorigen */
export const oeffnen = id => setzen({ schrankId: id, auswahl: z.auswahl.filter(e => e.art !== 'einbau') });
export function schrankWechseln(r) {
  const l = z.projekt.schraenke;
  const i = l.indexOf(offenerSchrank());
  if (l.length > 1) oeffnen(l[(i + r + l.length) % l.length].id);
}

/* ---------- Tasten ---------- */
const blickWeiter = () => ansichtAendern({ blick: { schrank: '3d', '3d': 'alle', alle: 'schrank' }[ansicht().blick] });
export const tasten = () => ({
  delete: entfernen, 'mod+d': verdoppeln, 'mod+c': kopieren, 'mod+v': einfuegen, 'mod+a': allesWaehlen,
  arrowup: () => nachbar(1), arrowdown: () => nachbar(-1), 'alt+arrowup': () => schieben(1), 'alt+arrowdown': () => schieben(-1),
  arrowleft: () => schrankWechseln(-1), arrowright: () => schrankWechseln(1),
  enter: e => (e.target.closest?.('button') && !e.target.closest('.schrank-geraet') ? false : nameTippen()),
  tab: () => { const a = document.activeElement; if (a && a !== document.body && !a.closest('.schrank-mitte')) return false; blickWeiter(); return true; },
  escape: () => { if (flach.ziel) { flachSetzen({ ziel: null }); return true; } if (!gewaehlte().einbauten.length) return false; waehlen(null); return true; },
});
export function aktionenAnmelden() {
  const mit = fn => e => { const s = offenerSchrank(); if (s) fn(s, e); };
  const l = [
    { id: 'schrank-neu', titel: 'Geräteliste einlesen', text: 'Schränke aus Excel oder CSV anlegen', symbol: 'hochladen', worte: 'import liste csv excel', tun: () => dialog(EinleseDialog) },
    { id: 'schrank-hoch', titel: 'Gerät nach oben schieben', taste: 'alt+arrowup', tun: () => schieben(1) }, { id: 'schrank-runter', titel: 'Gerät nach unten schieben', taste: 'alt+arrowdown', tun: () => schieben(-1) },
    { id: 'schrank-doppelt', titel: 'Gerät verdoppeln', symbol: 'kopieren', taste: 'mod+d', tun: verdoppeln }, { id: 'schrank-weg', titel: 'Gerät entfernen', symbol: 'papierkorb', taste: 'delete', tun: entfernen },
    { id: 'schrank-name', titel: 'Gerät benennen', symbol: 'bearbeiten', taste: 'enter', tun: nameTippen }, { id: 'schrank-kopieren', titel: 'Geräte kopieren', taste: 'mod+c', tun: kopieren }, { id: 'schrank-einfuegen', titel: 'Geräte einfügen', taste: 'mod+v', tun: einfuegen },
    { id: 'schrank-gewicht', titel: 'Schwere Geräte nach unten', symbol: 'gewicht', tun: mit(s => ordnen(s, 'gewicht')) }, { id: 'schrank-blick', titel: 'Zwischen Schrank, 3D und allen Schränken wechseln', symbol: 'wuerfel', taste: 'tab', tun: blickWeiter },
  ].map(a => aktion({ gruppe: 'Schränke', ...a }));
  return () => l.forEach(f => f());
}
