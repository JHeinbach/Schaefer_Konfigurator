/* =====================================================================
   IT-Technik zum Planen: Server, KI-Server, Speicher, Netzwerk, Patchfelder, Strom … als neutrale Geräte (nicht von SCHÄFER, kein Lieferumfang)
   ---------------------------------------------------------------------
   TECHNIK[id]            { name, kurz, gruppe, he, tiefe (mm), kg, watt, wattMax, netzteile, stecker, usv, luft: { richtung, m3h }, waerme, ports, suchworte, bauen(b, g) }
                          Richtwerte zum Planen, keine Herstellerangaben. Felder: technik/liste.js, Herleitung und Quellen: docs/GERAETE.md
   geraet(b, ziel, id, [x, y, z])   setzt ein Gerät ein: Nullpunkt Mitte des Einbaufelds, Unterkante der HE, Vorderfläche der Lochwinkel (z nach vorn)
   frontSvg(id, { breite, seite })  2D-Zeichnung einer Front oder Rückseite als SVG-Text, auch für SCHÄFER-Einbauten und eigene Geräte
   geraeteSetzen(liste)   eigene Geräte „z0“ bis „zz“ anmelden, nicht mehr genannte entfernen
   geraeteStand(ids)      Kennwert vom Inhalt der eigenen Geräte. Wer ganze Schränke als Baustein merkt, nimmt ihn in den Schlüssel auf
   luftmenge(watt, dT)    Luftmenge in m³/h

   Rückgabe von bauen: Anschlüsse in Gerätelage { vorn: [[x, y, z] …], uplink, netz (hinten), mgmt, strom (hinten), hinten (Rückseite Patchfeld), ein und aus (USV, fest angeschlossen), bat (Batterien) }

   Luftmenge: V = P / (ρ · cp · ΔT) mit ρ = 1,2 kg/m³ und cp = 1005 J/(kg K), also V [m³/h] = 2,985 · P [W] / ΔT [K].
   Annahme für ΔT: Server 12 K, KI-Server 15 K, Speicher, Netzwerk und Strom 10 K. Grundlage ist die typische Last, ohne den Anteil im Wasserkreis.
   ===================================================================== */
import { GRUPPEN, LISTE } from './technik/liste.js';
import { Blatt2D, Blatt3D } from './technik/blatt.js';
import { gehaeuse, grund, ohren } from './technik/teile.js';
import { ansichtFuer } from './technik/allgemein.js';
import { ANSICHTEN } from './technik/ansichten.js';
import { EINBAU_ANSICHTEN } from './technik/einbauten.js';

export { GRUPPEN };

export const luftmenge = (watt, dT) => Math.round((3600 * watt) / (1.2 * 1005 * dT) / 5) * 5;
/** Wärme, die das Gerät an die Raumluft gibt, in W bei typischer Last */
export const waermeInLuft = t => (t.waerme ?? t.watt ?? 0) * (1 - (t.fluessig || 0));

const PUNKTE = ['vorn', 'uplink', 'netz', 'strom', 'hinten', 'mgmt', 'ein', 'aus', 'bat'];
/** Frontart, wenn ein Gerät keine eigene Ansicht hat */
const FRONT_ART = { server: 'server', ki: 'server', speicher: 'speicher', netz: 'switch', patch: 'patch', strom: 'usv', sonst: 'leer' };
/** Wie die Verkabelung ein Gerät behandelt: KI-Server wie Server, eigene Geräte nach ihrer Front */
const KABEL_ART = { ki: 'server', server: 'server', speicher: 'speicher', switch: 'netz', patch: 'patch', usv: 'strom' };

/** Bauplan aus einer Ansicht { ohr, rumpf, vorn(bl), hinten(bl), extra(b, g) } */
function bauplan(t, a) {
  return (b, g) => {
    if (a.rumpf !== false) gehaeuse(b, g, t.he, a.rumpfTiefe || t.tiefe, { stoff: a.stoff, front: a.rahmen !== false });
    const v = new Blatt3D(b, g);
    if (a.ohr) ohren(v, t.he, a.ohr);
    const aus = { ...(a.vorn?.(v) || {}) };
    if (a.hinten) {
      const r = b.gruppe('Rückseite', [0, 0, -t.tiefe], { dreh: [0, 180, 0], in: g }), p = a.hinten(new Blatt3D(b, r)) || {};
      for (const [k, l] of Object.entries(p)) aus[k] = [...(aus[k] || []), ...l.map(([x, y, z]) => [-x, y, -t.tiefe - z])];
    }
    a.extra?.(b, g);
    return aus;
  };
}
const ansichtVon = (id, t) => ANSICHTEN[id] || ansichtFuer({ ...t, front: t.front || FRONT_ART[t.gruppe], farbe: t.farbe || '#2C2F33' });

/** Vollständiger Eintrag aus den Angaben der Liste */
function eintrag(id, t) {
  const [richtung, dT] = t.luft, e = { ...t, wattMax: t.wattMax ?? t.watt, netzteile: t.netzteile || 0, ports: t.ports || 0 };
  // Kühleinschub: die Luft trägt die Kühlleistung, nicht den eigenen Verbrauch
  e.luft = { richtung, m3h: richtung === 'ohne' ? 0 : luftmenge(t.kuehlt ? t.kuehlt * 1000 : waermeInLuft(t), dT) };
  e.bauen = bauplan(e, ansichtVon(id, e));
  return e;
}
export const TECHNIK = Object.fromEntries(Object.entries(LISTE).map(([id, t]) => [id, eintrag(id, t)]));

/* ---------- Eigene Geräte ---------- */
const eigene = new Map();
const zahl = (v, min, max, sonst) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Math.min(max, Math.max(min, Number(v))) : sonst);
/** Eigene Geräte des Anwenders in TECHNIK eintragen: [{ id 'z0' bis 'zz', name, he, tiefe, kg, watt, wattMax, netzteile, stecker, gruppe, luft, farbe, front }]. luft: Richtung als Text oder { richtung, m3h } */
export function geraeteSetzen(liste) {
  const neu = new Set();
  for (const g of liste || []) {
    if (!/^z[0-9a-z]$/.test(g?.id)) continue;
    neu.add(g.id);
    const richtung = (typeof g.luft === 'string' ? g.luft : g.luft?.richtung) || 'vh', name = String(g.name || 'Eigenes Gerät');
    const t = {
      name, kurz: name.length > 22 ? `${name.slice(0, 21).trim()}…` : name, gruppe: g.gruppe || 'Eigene Geräte',
      he: Math.round(zahl(g.he, 1, 20, 1)), tiefe: Math.round(zahl(g.tiefe, 20, 1200, 600)), kg: zahl(g.kg, 0, 1000, 0), watt: zahl(g.watt, 0, 100000, 0),
      netzteile: Math.round(zahl(g.netzteile, 0, 8, 0)), stecker: g.stecker === 'c20' ? 'c20' : 'c14',
      farbe: /^#[0-9a-f]{6}$/i.test(g.farbe) ? g.farbe.toUpperCase() : '#24272B', front: g.front || 'server', luft: [richtung, 12], suchworte: [], eigen: true,
    };
    if (g.wattMax != null) t.wattMax = zahl(g.wattMax, 0, 100000, t.watt);
    const e = eintrag(g.id, t);
    if (typeof g.luft === 'object' && Number(g.luft?.m3h) >= 0) e.luft.m3h = Number(g.luft.m3h);
    eigene.set(g.id, JSON.stringify([t.he, t.tiefe, t.netzteile, t.stecker, t.farbe, t.front, ['blende', 'leer'].includes(t.front) ? t.name : '']));
    TECHNIK[g.id] = e;
  }
  for (const id of [...eigene.keys()]) if (!neu.has(id)) { eigene.delete(id); delete TECHNIK[id]; }
}
/** Kennwert vom Aussehen eigener Geräte; ohne eigene Geräte '' */
export const geraeteStand = (ids = [...eigene.keys()]) => ids.filter(id => eigene.has(id)).map(id => id + eigene.get(id)).join(';');

/* ---------- Einsetzen und Zeichnen ---------- */
/** Gerät als gemeinsamer Baustein einsetzen; Rückgabe: Anschlüsse in der Lage der Gruppe „ziel“ */
export function geraet(b, ziel, id, [x, y, z]) {
  const t = TECHNIK[id], fern = !!b.fern, key = `technik|${id}${eigene.has(id) ? eigene.get(id) : ''}${fern ? '|fern' : ''}`;
  const q = b.baustein(key, t.name, (g, b) => t.bauen(b, g) || {}, { pos: [x, y, z], in: ziel, grob: fern });
  const aus = { id, gruppe: KABEL_ART[t.eigen ? t.front : t.gruppe] || t.gruppe, x, y, z, he: t.he };
  for (const k of PUNKTE) aus[k] = (q[k] || []).map(p => [p[0] + x, p[1] + y, p[2] + z]);
  return aus;
}

const gezeichnet = new Map();
/** Front (seite 'vorn') oder Rückseite ('hinten') als SVG-Text, viewBox 482,6 × HE · 44,45. breite: Breite in Bildpunkten. he und werte: nur für SCHÄFER-Einbauten mit wählbarer Höhe oder Art */
export function frontSvg(id, { breite = 0, seite = 'vorn', he = 0, werte = {} } = {}) {
  const t = TECHNIK[id], einbau = t ? null : EINBAU_ANSICHTEN[id];
  if (!t && !einbau) return '';
  const e = einbau?.(werte, he), hoehe = t ? t.he : e.he, key = [id, eigene.get(id) || '', seite, breite, t ? '' : e.key].join('|');
  if (gezeichnet.has(key)) return gezeichnet.get(key);
  const bl = new Blatt2D(hoehe), a = t ? ansichtVon(id, t) : e, hinten = seite === 'hinten';
  if (!hinten) {
    if (t && a.rahmen !== false && a.rumpf !== false) grund(bl, hoehe);
    if (a.ohr) ohren(bl, hoehe, a.ohr);
    a.vorn?.(bl);
  } else a.hinten?.(bl);
  const svg = bl.svg({ breite, titel: `${t ? t.name : e.name}, ${hinten ? 'Rückseite' : 'Front'}` });
  if (gezeichnet.size > 600) gezeichnet.clear();
  gezeichnet.set(key, svg);
  return svg;
}
