/* =====================================================================
   Befehle des Moduls Prüfung (Aufbau: ../befehle.js)
   ---------------------------------------------------------------------
   Grenzwerte je Raum und Hinweise, die jemand mit Begründung zur Kenntnis nimmt. Ohne raum gilt die Kenntnisnahme für das ganze Projekt.
   ===================================================================== */
import { raumVon } from '../modell.js';
import { GRUND_MAX, KENNTNIS_MAX } from '../moduldaten/pruefung.js';
import { GRENZEN, grenzwert } from '../regeln/grenzen.js';
import { N, O, T, W, muss } from './schema.js';

const RAUM = T('Kennung des Raums');
const ort = (p, id) => {
  const ziel = id ? muss(raumVon(p, id), 'Den Raum') : p;
  ziel.pruefung ??= { kenntnis: [] };
  ziel.pruefung.kenntnis ??= [];
  return ziel.pruefung;
};

export const PRUEFUNG_BEFEHLE = {
  'pruefung.grenze': {
    titel: 'Grenzwert geändert',
    beschreibung: `Grenzwert der Prüfung für einen Raum setzen: ${Object.entries(GRENZEN).map(([id, g]) => `${id} (${g.name}${g.einheit ? `, ${g.einheit}` : ''})`).join(', ')}. Ohne Wert gilt wieder die Vorgabe`,
    parameter: O({ raum: RAUM, name: W('Grenzwert', Object.keys(GRENZEN)), wert: N('Neuer Wert') }, ['raum', 'name']),
    tun(p, a) {
      const q = ort(p, a.raum);
      const wert = a.wert === undefined ? null : grenzwert(a.name, a.wert);
      q.grenzen ??= {};
      if (wert === null || wert === GRENZEN[a.name].wert) delete q.grenzen[a.name];
      else q.grenzen[a.name] = wert;
    },
  },
  'pruefung.grenze.vorgaben': {
    titel: 'Grenzwerte auf Vorgabe gesetzt',
    beschreibung: 'Alle eigenen Grenzwerte der Prüfung in einem Raum verwerfen, es gelten wieder die Vorgaben',
    parameter: O({ raum: RAUM }, ['raum']),
    tun(p, a) {
      ort(p, a.raum).grenzen = {};
    },
  },
  'pruefung.kenntnis': {
    titel: 'Hinweis zur Kenntnis genommen',
    beschreibung: 'Einen Hinweis der Prüfung mit Begründung zur Kenntnis nehmen. Er zählt dann nicht mehr als offen und steht mit der Begründung im Prüfbericht',
    parameter: O({ raum: T('Kennung des Raums, ohne Angabe für das ganze Projekt'), hinweis: T('Kennung des Hinweises'), art: W('Stufe des Hinweises', ['info', 'warnung', 'fehler']), grund: T('Begründung', { maxLength: GRUND_MAX }) }, ['hinweis', 'art', 'grund']),
    tun(p, a) {
      const q = ort(p, a.raum);
      const grund = a.grund.trim();
      if (!grund) throw new Error('Bitte eine Begründung angeben.');
      q.kenntnis = q.kenntnis.filter(k => k.id !== a.hinweis);
      if (q.kenntnis.length >= KENNTNIS_MAX) throw new Error('Mehr Begründungen sind nicht möglich.');
      q.kenntnis.push({ id: a.hinweis, art: a.art, grund, am: new Date().toISOString() });
    },
  },
  'pruefung.kenntnis.loeschen': {
    titel: 'Hinweis wieder offen',
    beschreibung: 'Kenntnisnahme zurücknehmen, der Hinweis zählt wieder als offen',
    parameter: O({ raum: T('Kennung des Raums, ohne Angabe für das ganze Projekt'), hinweis: T('Kennung des Hinweises') }, ['hinweis']),
    tun(p, a) {
      const q = ort(p, a.raum);
      q.kenntnis = q.kenntnis.filter(k => k.id !== a.hinweis);
    },
  },
};
