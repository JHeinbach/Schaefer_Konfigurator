/* =====================================================================
   Angaben zur automatischen Planung: Vorgaben, Stufen und Grenzen
   ---------------------------------------------------------------------
   DICHTEN, VERFUEGBARKEIT, WACHSTUM   Auswahl für die Oberfläche
   angabenLesen(a)                     vollständige, geprüfte Angaben (alle Felder dürfen fehlen)

   angaben = {
     racks          Schränke mit IT (ohne USV-Racks), null = aus der Leistung
     kw             IT-Leistung in kW, null = aus der Zahl der Schränke
     dichte         'leicht' | 'normal' | 'hoch' | 'ki' | 'fluessig'
     redundanz      'n' ein Stromweg mit USV | 'n+1' zweiter Weg vom Netz | '2n' zwei Wege, zwei USV. Die Kühlung hat immer einen Kühler Reserve
     wachstum       Wachstum der Last in % im Jahr
     breite, tiefe  Raum in mm, null = die Planung wählt die kleinste passende Größe
     hoehe          Raumhöhe über dem fertigen Boden in mm
     doppelboden    Höhe in mm, 0 = keiner, null = die Planung wählt
     tueren         [{ wand 0 hinten | 1 rechts | 2 vorn | 3 links, pos, breite }], leer = die Planung setzt sie
     saeulen        [{ x, z, breite, tiefe }] in mm ab Raummitte
     sperren        [{ x, z, breite, tiefe, dreh, hoehe }] Flächen, die frei bleiben
     kaltwasser     'ja' | 'nein' (nur Kühler mit Kältemittel) | null = beides möglich
     farbe          '9005' | '7035'
     name           Name des Raums
   }
   ===================================================================== */
import { GRENZEN } from '../modell.js';

/** kw = Richtwert je Schrank mit Servern, voll = so viel geht höchstens in einen Schrank dieser Art (Planungswerte, keine Katalogwerte) */
export const DICHTEN = {
  leicht: { name: 'Leicht', text: 'Büro, Dateien, Netzwerk', kw: 4, voll: 7 },
  normal: { name: 'Normal', text: 'Übliche Server und Speicher', kw: 7.5, voll: 11 },
  hoch: { name: 'Hoch', text: 'Dicht gepackte Server', kw: 12, voll: 16 },
  ki: { name: 'KI', text: 'GPU-Server, mit Luft gekühlt', kw: 19, voll: 19.5 },
  fluessig: { name: 'KI flüssig', text: 'KI-Server mit Flüssigkühlung', kw: 15, voll: 15.5 },
};
export const VERFUEGBARKEIT = {
  n: { name: 'Einfach', text: 'Eine USV', art: 'usv1' },
  'n+1': { name: 'Erhöht', text: 'Eine USV, zweiter Weg vom Netz', art: 'usvnetz' },
  '2n': { name: 'Hoch', text: 'Zwei USV, zwei getrennte Wege', art: 'usv2' },
};
export const WACHSTUM = [[0, 'Bleibt gleich'], [5, '5 % im Jahr'], [10, '10 % im Jahr'], [20, '20 % im Jahr']];
export const MAX_KW = 5000;
export const MAX_RACKS = 600;

const zahl = (v, min, max, sonst) => {
  if (v === null || v === undefined || v === '') return sonst;
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : sonst;
};
const ganz = (...a) => {
  const v = zahl(...a);
  return v === null ? null : Math.round(v);
};

const DOPPELBODEN = [0, 200, 300, 400, 500, 600];

export function angabenLesen(a = {}) {
  const dichte = DICHTEN[a.dichte] ? a.dichte : 'normal';
  let kw = zahl(a.kw, 0, MAX_KW, null);
  let racks = ganz(a.racks, 0, MAX_RACKS, null);
  if (!kw) kw = null;
  if (!racks) racks = null;
  if (kw === null && racks === null) racks = 12;
  const breite = ganz(a.breite, 1500, GRENZEN.breite, null);
  const tiefe = ganz(a.tiefe, 1500, GRENZEN.tiefe, null);
  const doppelboden = a.doppelboden === null || a.doppelboden === undefined || a.doppelboden === '' ? null
    : DOPPELBODEN.reduce((x, y) => (Math.abs(y - Number(a.doppelboden)) < Math.abs(x - Number(a.doppelboden)) ? y : x), 0);
  const fest = breite !== null && tiefe !== null;
  return {
    racks,
    kw,
    dichte,
    redundanz: VERFUEGBARKEIT[a.redundanz] ? a.redundanz : 'n+1',
    wachstum: zahl(a.wachstum, 0, 50, 0),
    breite: fest ? breite : null,
    tiefe: fest ? tiefe : null,
    fest,
    hoehe: ganz(a.hoehe, 2000, 8000, 3000),
    doppelboden,
    tueren: (a.tueren || []).map(t => ({ wand: ((Math.round(Number(t.wand) || 0) % 4) + 4) % 4, pos: ganz(t.pos, -30000, 30000, 0), breite: ganz(t.breite, 700, 3000, 1010) })),
    saeulen: (fest ? a.saeulen || [] : []).map(s => ({ x: ganz(s.x, -30000, 30000, 0), z: ganz(s.z, -30000, 30000, 0), breite: ganz(s.breite, 100, 3000, 400), tiefe: ganz(s.tiefe, 100, 3000, 400) })),
    sperren: (fest ? a.sperren || [] : []).map(s => ({ x: ganz(s.x, -30000, 30000, 0), z: ganz(s.z, -30000, 30000, 0), breite: ganz(s.breite, 100, 30000, 1200), tiefe: ganz(s.tiefe, 100, 30000, 1200), dreh: zahl(s.dreh, -360, 360, 0), hoehe: ganz(s.hoehe, 100, 8000, 3000) })),
    kaltwasser: a.kaltwasser === 'ja' || a.kaltwasser === 'nein' ? a.kaltwasser : null,
    farbe: a.farbe === '7035' ? '7035' : '9005',
    name: String(a.name || '').slice(0, 60),
  };
}
