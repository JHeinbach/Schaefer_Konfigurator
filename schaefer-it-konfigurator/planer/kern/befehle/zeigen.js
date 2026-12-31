/* =====================================================================
   Befehle des Moduls Zeigen (Aufbau: ../befehle.js)
   ---------------------------------------------------------------------
   Ohne eigene Folge zeigt die Präsentation den Vorschlag aus ../zeigen/szenen.js. Die erste Änderung schreibt ihn fest,
   die Kennungen („auto-gang“) bleiben dabei gleich. Titel, Text, Zahlen und Kamera mit null = wieder automatisch.
   ===================================================================== */
import { neueId, raumVon } from '../modell.js';
import { ARTEN, SZENEN_MAX, TAKT, kameraLaden, neuesZeigen, szeneLaden } from '../moduldaten/zeigen.js';
import { vorschlag } from '../zeigen/szenen.js';
import { B, I, L, N, O, T, W, muss } from './schema.js';

const RAUM = T('Kennung des Raums');
const SZENE = T('Kennung der Szene');
const oderNull = s => ({ ...s, type: [s.type, 'null'] });
const PUNKT = beschreibung => L(beschreibung, N('Meter'), { minItems: 3, maxItems: 3 });
const FELDER = {
  titel: oderNull(T('Überschrift für den Kunden, null = automatisch', { maxLength: 90 })),
  text: oderNull(T('Kurzer Text für den Kunden, null = automatisch', { maxLength: 400 })),
  zahlen: oderNull(L('Kennzahlen: racks, last, kuehlung, reserve, dichte, pue, eintritt, he, frei, geraete, flaeche; null = automatisch', T('Kennung der Zahl'))),
  platz: T('Kennung des Platzes, dessen Rack gezeigt wird (Art „schrank“), leer = automatisch'),
  kamera: oderNull(O({ von: PUNKT('Standort x, y, z in Metern ab Raummitte'), nach: PUNKT('Blickziel x, y, z'), fov: N('Bildwinkel senkrecht in Grad, 20 bis 75, Vorgabe 38') }, ['von', 'nach'], 'Kamerastand, null = automatisch')),
  notiz: T('Stichworte für den Vortrag, sieht der Kunde nie', { maxLength: 1500 }),
  aus: B('Szene überspringen'),
};

function folge(p, raumId) {
  const raum = muss(raumVon(p, raumId), 'Den Raum');
  raum.zeigen ??= neuesZeigen();
  raum.zeigen.szenen ??= vorschlag(p, raum).map(szeneLaden);
  return raum.zeigen.szenen;
}
const szeneIn = (l, id) => muss(l.find(s => s.id === id), 'Die Szene');
function uebernehmen(szene, a) {
  for (const k of Object.keys(FELDER)) if (a[k] !== undefined) szene[k] = k === 'kamera' ? kameraLaden(a[k]) : a[k];
  Object.assign(szene, szeneLaden(szene));
}

export const ZEIGEN_BEFEHLE = {
  'zeigen.szene.neu': {
    titel: 'Szene hinzugefügt',
    beschreibung: 'Szene in die Präsentation des Raums aufnehmen: start, aufbau (Schritt für Schritt), ueberblick, gang, schrank (Rack im Detail), luft, strom (Strom und Kabel), grundriss, rundgang, zahlen, frei (eigener Kamerastand)',
    parameter: O({ raum: RAUM, art: W('Art der Szene', ARTEN), nach: T('Kennung der Szene, hinter der sie steht; fehlt = am Ende'), ...FELDER }, ['raum', 'art']),
    tun(p, a) {
      const l = folge(p, a.raum);
      if (l.length >= SZENEN_MAX) throw new Error(`Mehr als ${SZENEN_MAX} Szenen sind nicht möglich.`);
      const szene = szeneLaden({ id: neueId('u'), art: a.art });
      uebernehmen(szene, a);
      const i = a.nach ? l.findIndex(s => s.id === a.nach) : -1;
      l.splice(i < 0 ? l.length : i + 1, 0, szene);
      return szene.id;
    },
  },
  'zeigen.szene.aendern': {
    titel: 'Szene geändert',
    beschreibung: 'Überschrift, Text, Kennzahlen, Rack, Kamerastand oder Vortragsnotiz einer Szene ändern oder die Szene überspringen',
    parameter: O({ raum: RAUM, szene: SZENE, ...FELDER }, ['raum', 'szene']),
    tun(p, a) {
      uebernehmen(szeneIn(folge(p, a.raum), a.szene), a);
    },
  },
  'zeigen.szene.schieben': {
    titel: 'Reihenfolge der Szenen geändert',
    beschreibung: 'Szene an eine andere Stelle der Präsentation setzen',
    parameter: O({ raum: RAUM, szene: SZENE, stelle: I('Neue Stelle ab 0', { minimum: 0, maximum: SZENEN_MAX }) }, ['raum', 'szene', 'stelle']),
    tun(p, a) {
      const l = folge(p, a.raum);
      const szene = szeneIn(l, a.szene);
      l.splice(l.indexOf(szene), 1);
      l.splice(Math.min(a.stelle, l.length), 0, szene);
    },
  },
  'zeigen.szene.loeschen': {
    titel: 'Szene entfernt',
    beschreibung: 'Szene aus der Präsentation nehmen',
    parameter: O({ raum: RAUM, szene: SZENE }, ['raum', 'szene']),
    tun(p, a) {
      const l = folge(p, a.raum);
      l.splice(l.indexOf(szeneIn(l, a.szene)), 1);
    },
  },
  'zeigen.vorschlag': {
    titel: 'Präsentation neu vorgeschlagen',
    beschreibung: 'Eigene Szenenfolge verwerfen und wieder den automatischen Vorschlag zeigen',
    parameter: O({ raum: RAUM }, ['raum']),
    tun(p, a) {
      const raum = muss(raumVon(p, a.raum), 'Den Raum');
      raum.zeigen = { ...(raum.zeigen || neuesZeigen()), szenen: null };
    },
  },
  'zeigen.takt': {
    titel: 'Tempo der Präsentation geändert',
    beschreibung: 'Sekunden je Szene, wenn die Präsentation von selbst läuft',
    parameter: O({ raum: RAUM, sekunden: I('Sekunden', { minimum: TAKT.min, maximum: TAKT.max }) }, ['raum', 'sekunden']),
    tun(p, a) {
      const raum = muss(raumVon(p, a.raum), 'Den Raum');
      raum.zeigen = { ...(raum.zeigen || neuesZeigen()), takt: a.sekunden };
    },
  },
};
