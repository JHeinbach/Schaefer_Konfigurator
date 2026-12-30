/* =====================================================================
   Befehle des Moduls Strom (Aufbau: ../befehle.js)
   ---------------------------------------------------------------------
   Alles, was hier nicht gesetzt ist, schlägt der Planer selbst vor. „null“ stellt den Vorschlag wieder her.
   ===================================================================== */
import { ORTE } from '../../../werkzeug/bau/kuehldaten.js';
import { raumVon } from '../modell.js';
import { ARTEN, GRENZEN, VERTEILUNGEN, aufbauLaden, energieLaden, kabelLaden, neuerStrom, phasenLaden } from '../moduldaten/strom.js';
import { phasenAusgleichen } from '../strom/phasen.js';
import { verbraucherVon } from '../strom/verbraucher.js';
import { B, I, N, O, T, W, muss } from './schema.js';

const RAUM = T('Kennung des Raums');
const stromVon = (p, id) => {
  const raum = muss(raumVon(p, id), 'Den Raum');
  raum.strom ??= neuerStrom();
  return { raum, s: raum.strom };
};
const auto = (typ, text, teil, feld) => { const [min, max, sonst] = GRENZEN[teil][feld]; return { ...typ(`${text}${sonst === null ? '. null = automatisch' : ''}`, { minimum: min, maximum: max }), ...(sonst === null ? { type: [typ === I ? 'integer' : 'number', 'null'] } : {}) }; };
/** Felder eines Teils übernehmen und prüfen; unbekannte Felder fallen weg */
const uebernehmen = (s, teil, laden, a) => {
  const { raum, ...neu } = a;
  void raum;
  s[teil] = laden({ ...s[teil], ...neu });
};

export const STROM_BEFEHLE = {
  'strom.aufbau': {
    titel: 'Stromversorgung geändert', beschreibung: 'Stromversorgung eines Raums einstellen: Bauart, USV, Batterien, Reserven. Nur genannte Felder ändern sich',
    parameter: O({
      raum: RAUM,
      art: { type: ['string', 'null'], enum: [...ARTEN, null], description: 'netz1 = ein Weg ohne USV, usv1 = ein Weg über die USV, usvnetz = Weg A über USV und Weg B direkt vom Netz, usv2 = zwei Wege mit je eigener USV (2N), null = Vorschlag' },
      module: auto(I, 'Leistungsmodule zu 25 kW je USV', 'aufbau', 'module'), reserve: auto(I, 'davon redundante Module (N+1 = 1)', 'aufbau', 'reserve'),
      batterien: auto(I, 'Batteriemodule je USV', 'aufbau', 'batterien'), batterieArt: { type: ['string', 'null'], enum: ['ub', 'ul', null], description: 'ub = Blei, ul = Lithium, null = Vorschlag' },
      batterieKwh: auto(N, 'Energie je Batteriemodul in kWh', 'aufbau', 'batterieKwh'), minuten: auto(N, 'gewünschte Überbrückung in Minuten', 'aufbau', 'minuten'),
      kuehlungUsv: B('Lüfter der Kühler an der USV'), last: W('Rechnen mit typischer oder höchster Last', ['typisch', 'hoechst']),
      gleichzeitig: auto(N, 'Gleichzeitigkeit in %', 'aufbau', 'gleichzeitig'), zuschlag: auto(N, 'Reserve bei der Auslegung in %', 'aufbau', 'zuschlag'),
      temperatur: auto(N, 'Umgebung der Kabel in °C', 'aufbau', 'temperatur'), hauptleitung: auto(N, 'Länge der Leitung von der Hauptverteilung in m', 'aufbau', 'hauptleitung'),
    }, ['raum']),
    tun(p, a) {
      uebernehmen(stromVon(p, a.raum).s, 'aufbau', aufbauLaden, a);
    },
  },
  'strom.nennstrom': {
    titel: 'Nennstrom geändert', beschreibung: 'Nennstrom der Absicherung einer Verteilung festlegen (hv Hauptverteilung, uvA, uvB, uvK Kühlung). Ohne Wert gilt wieder der Vorschlag',
    parameter: O({ raum: RAUM, verteilung: W('Verteilung', VERTEILUNGEN), ampere: N('Nennstrom in A', { minimum: 6, maximum: 4000 }) }, ['raum', 'verteilung']),
    tun(p, a) {
      const { s } = stromVon(p, a.raum);
      s.aufbau = aufbauLaden({ ...s.aufbau, nenn: { ...s.aufbau.nenn, [a.verteilung]: a.ampere ?? null } });
    },
  },
  'strom.phase': {
    titel: 'Phasenfolge geändert', beschreibung: 'Phasenfolge am Anschluss eines Schranks oder Kühlers drehen (0 = L1 L2 L3, 1 = L2 L3 L1, 2 = L3 L1 L2). Die Drehrichtung bleibt gleich',
    parameter: O({ raum: RAUM, platz: T('Kennung des Platzes oder Objekts'), drehung: I('0, 1 oder 2', { minimum: 0, maximum: 2 }) }, ['raum', 'platz', 'drehung']),
    tun(p, a) {
      const { raum, s } = stromVon(p, a.raum);
      muss(verbraucherVon(p, raum).find(v => v.id === a.platz), 'Den Verbraucher');
      const neu = { ...s.phasen };
      delete neu[a.platz];
      if (a.drehung) neu[a.platz] = a.drehung;
      s.phasen = phasenLaden(neu);
    },
  },
  'strom.phasen.ausgleichen': {
    titel: 'Phasen ausgeglichen', beschreibung: 'Schränke und Kühler so auf L1, L2 und L3 verteilen, dass die drei Phasen möglichst gleich belastet sind',
    parameter: O({ raum: RAUM }, ['raum']),
    tun(p, a) {
      const { raum, s } = stromVon(p, a.raum);
      const e = phasenAusgleichen(verbraucherVon(p, raum), s.phasen);
      if (!e.besser) throw new Error('Die Phasen sind schon so gut wie möglich verteilt.');
      s.phasen = phasenLaden(e.phasen);
      return { wert: e.nachher, text: `Schieflast von ${Math.round(e.vorher)} % auf ${Math.round(e.nachher)} % gesenkt.` };
    },
  },
  'strom.phasen.zuruecksetzen': {
    titel: 'Phasenfolge zurückgesetzt', beschreibung: 'Alle Anschlüsse wieder in der Folge L1 L2 L3',
    parameter: O({ raum: RAUM }, ['raum']),
    tun(p, a) {
      stromVon(p, a.raum).s.phasen = {};
    },
  },
  'strom.energie': {
    titel: 'Energie-Annahmen geändert', beschreibung: 'Annahmen für Jahresverbrauch, Abwärme und Gesetz einstellen. Strompreis, CO₂, Auslastung und Wachstum stehen im Projekt (projekt.annahme)',
    parameter: O({
      raum: RAUM, ort: W('Wetterdaten', Object.keys(ORTE)), vorlauf: auto(N, 'Vorlauf des Kaltwassers in °C', 'energie', 'vorlauf'), hausEer: auto(N, 'Kälte je kWh Strom bei Kaltwasser aus dem Haus', 'energie', 'hausEer'),
      preisanstieg: auto(N, 'Anstieg des Strompreises in % je Jahr', 'energie', 'preisanstieg'), waermeanteil: auto(N, 'genutzter Anteil der Abwärme in %', 'energie', 'waermeanteil'), waermepreis: auto(N, 'Wert der Wärme in €/kWh', 'energie', 'waermepreis'),
      recht: W('Rechtsstand Energieeffizienzgesetz', ['geltend', 'novelle']), betrieb: auto(I, 'Jahr der Inbetriebnahme', 'energie', 'betrieb'), oekostrom: auto(N, 'Anteil Strom aus erneuerbaren Quellen in %', 'energie', 'oekostrom'),
    }, ['raum']),
    tun(p, a) {
      if (a.ort !== undefined && !ORTE[a.ort]) throw new Error('Für diesen Ort gibt es keine Wetterdaten.');
      const { s } = stromVon(p, a.raum);
      uebernehmen(s, 'energie', energieLaden, a);
    },
  },
  'strom.mehrkosten': {
    titel: 'Mehrkosten eingetragen', beschreibung: 'Mehrkosten einer Energie-Variante in Euro eintragen, damit die Amortisation gerechnet werden kann. Ohne Betrag wird der Eintrag gelöscht',
    parameter: O({ raum: RAUM, variante: T('Kennung der Variante'), euro: N('Mehrkosten in Euro', { minimum: 0 }) }, ['raum', 'variante']),
    tun(p, a) {
      const { s } = stromVon(p, a.raum);
      const neu = { ...s.energie.mehrkosten };
      delete neu[a.variante];
      if (a.euro !== undefined) neu[a.variante] = a.euro;
      s.energie = energieLaden({ ...s.energie, mehrkosten: neu });
    },
  },
  'strom.kabel': {
    titel: 'Verkabelung geändert', beschreibung: 'Verkabelung einstellen: tor = Switch in jedem Schrank, zentral = alle Kabel zum Netzwerkschrank',
    parameter: O({ raum: RAUM, art: { type: ['string', 'null'], enum: ['tor', 'zentral', null], description: 'null = Vorschlag' }, redundant: B('zwei Wege zu verschiedenen Switchen'), zugabe: auto(N, 'Zugabe je Kabel in m für Stecker und Schlaufe', 'kabel', 'zugabe'), glas: W('Glasfaser', ['om4', 'os2']) }, ['raum']),
    tun(p, a) {
      uebernehmen(stromVon(p, a.raum).s, 'kabel', kabelLaden, a);
    },
  },
};
