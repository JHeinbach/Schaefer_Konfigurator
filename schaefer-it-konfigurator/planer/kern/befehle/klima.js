/* =====================================================================
   Befehle des Moduls Klima (Aufbau: ../befehle.js)
   ---------------------------------------------------------------------
   Lastfälle ändern die Planung nicht. Erst „klima.uebernehmen“ schreibt Zuluft, Drehzahl der Kühler, Einhausung und Schottung in die Planung.
   ===================================================================== */
import { fallLaden } from '../luft/fall.js';
import { lastVerteilen } from '../luft/verteilen.js';
import { neueId, raumVon, schrankVon } from '../modell.js';
import { FAELLE_MAX, GERAETE_MAX, geraetLaden, neuesKlima, werteLaden } from '../moduldaten/klima.js';
import { FREI, N, O, T, W, muss, setzen } from './schema.js';

const RAUM = T('Kennung des Raums');
const klimaVon = (p, id) => {
  const raum = muss(raumVon(p, id), 'Den Raum');
  raum.klima ??= neuesKlima();
  return raum.klima;
};
const FALL_TEXT = 'Lastfall: last (% der typischen Last), lastJe (Platz → %), zuluft (°C), wasser (Vorlauf °C), aussen (°C), regel (zuluft oder rueckluft), luefter (% Drehzahl, 0 = automatisch), einhausung (ohne, kalt, warm), schottung (ja, nein), platten (% Lochanteil), ausfall ({ art: kuehler, ids } oder { art: strom } oder { art: wasser })';

export const KLIMA_BEFEHLE = {
  'klima.klasse': {
    titel: 'Klimaklasse geändert', beschreibung: 'Klasse der IT-Geräte nach ASHRAE setzen (erlaubter Eintritt: A1 15 bis 32 °C, A2 10 bis 35, A3 5 bis 40, A4 5 bis 45)',
    parameter: O({ raum: RAUM, klasse: W('Klasse', ['A1', 'A2', 'A3', 'A4']) }, ['raum', 'klasse']),
    tun(p, a) {
      klimaVon(p, a.raum).klasse = a.klasse;
    },
  },
  'klima.fall.speichern': {
    titel: 'Lastfall gespeichert', beschreibung: `Lastfall unter einem Namen speichern. Gleicher Name überschreibt. ${FALL_TEXT}`,
    parameter: O({ raum: RAUM, name: T('Name des Lastfalls'), fall: FREI('Lastfall'), werte: FREI('Ergebnis der Simulation: max, mittel, auslastung') }, ['raum', 'name', 'fall']),
    tun(p, a) {
      const k = klimaVon(p, a.raum);
      const name = a.name.trim().slice(0, 60);
      if (!name) throw new Error('Bitte einen Namen angeben.');
      const alt = k.faelle.find(f => f.name === name);
      if (!alt && k.faelle.length >= FAELLE_MAX) throw new Error(`Mehr als ${FAELLE_MAX} Lastfälle je Raum sind nicht möglich.`);
      const eintrag = { id: alt?.id || neueId('l'), name, fall: fallLaden(a.fall), werte: werteLaden(a.werte) };
      if (alt) Object.assign(alt, eintrag);
      else k.faelle.push(eintrag);
      return eintrag.id;
    },
  },
  'klima.fall.loeschen': {
    titel: 'Lastfall gelöscht', beschreibung: 'Gespeicherten Lastfall löschen',
    parameter: O({ raum: RAUM, fall: T('Kennung des Lastfalls') }, ['raum', 'fall']),
    tun(p, a) {
      const k = klimaVon(p, a.raum);
      muss(k.faelle.find(f => f.id === a.fall), 'Den Lastfall');
      k.faelle = k.faelle.filter(f => f.id !== a.fall);
    },
  },
  'klima.uebernehmen': {
    titel: 'Lastfall in die Planung übernommen', beschreibung: 'Zuluft, Drehzahl der Kühler, Einhausung und Schottung in die Planung übernehmen',
    parameter: O({ raum: RAUM, zuluft: N('Zulufttemperatur in °C', { minimum: 10, maximum: 35 }), luefter: N('Drehzahl der Kühler in %, 0 = automatisch', { minimum: 0, maximum: 100 }), einhausung: W('Einhausung', ['ohne', 'kalt']), schottung: W('Blindblenden und Schottsets', ['ja', 'nein']) }, ['raum']),
    tun(p, a) {
      const raum = muss(raumVon(p, a.raum), 'Den Raum');
      if (a.zuluft !== undefined) p.annahmen.zuluft = a.zuluft;
      if (a.luefter !== undefined) klimaVon(p, a.raum).luefter = a.luefter;
      if (a.einhausung) raum.w.einhausung = a.einhausung;
      if (a.schottung) {
        raum.w.schottung = a.schottung;
        const typen = new Set([...raum.reihen.flatMap(q => q.plaetze.map(t => t.typ)), ...raum.objekte.map(o => o.schrank)]);
        for (const id of typen) {
          const s = schrankVon(p, id);
          if (s?.produkt !== 'is1-rack') continue;
          s.werte.schottung = a.schottung;
          s.auto.blenden = a.schottung === 'ja';
        }
      }
      return raum.id;
    },
  },
  'klima.geraet.neu': {
    titel: 'Umluftgerät ergänzt', beschreibung: 'Umluftgerät aufstellen, das kalte Luft durch Doppelboden und Lochplatten vor die Schränke bläst. Leistung und Luftmenge kommen vom Hersteller des Geräts',
    parameter: O({ raum: RAUM, name: T('Name'), x: N('Lage in mm ab Raummitte'), z: N('Lage in mm ab Raummitte'), dreh: N('Drehung in Grad'), kw: N('Kühlleistung in kW', { minimum: 1, maximum: 500 }), m3h: N('Luftmenge in m³/h', { minimum: 500, maximum: 100000 }) }, ['raum']),
    tun(p, a) {
      const raum = muss(raumVon(p, a.raum), 'Den Raum');
      const k = klimaVon(p, a.raum);
      if (!raum.doppelboden) throw new Error('Umluftgeräte brauchen einen Doppelboden. Der Raum hat keinen.');
      if (k.geraete.length >= GERAETE_MAX) throw new Error('Mehr Umluftgeräte sind nicht möglich.');
      const ecke = { x: raum.breite / 2 - 550, z: -raum.tiefe / 2 + 500 + k.geraete.length * 1100 };
      const g = geraetLaden({ ...ecke, kw: 30, m3h: 8000, ...a, id: neueId('u') });
      k.geraete.push(g);
      return g.id;
    },
  },
  'klima.geraet.aendern': {
    titel: 'Umluftgerät geändert', beschreibung: 'Lage, Leistung oder Luftmenge eines Umluftgeräts ändern',
    parameter: O({ raum: RAUM, geraet: T('Kennung des Umluftgeräts'), name: T('Name'), x: N('Lage in mm'), z: N('Lage in mm'), dreh: N('Drehung in Grad'), kw: N('Kühlleistung in kW'), m3h: N('Luftmenge in m³/h') }, ['raum', 'geraet']),
    tun(p, a) {
      const g = muss(klimaVon(p, a.raum).geraete.find(x => x.id === a.geraet), 'Das Umluftgerät');
      Object.assign(g, geraetLaden(setzen({ ...g }, a, ['name', 'x', 'z', 'dreh', 'kw', 'm3h'])));
      return g.id;
    },
  },
  'klima.geraet.loeschen': {
    titel: 'Umluftgerät gelöscht', beschreibung: 'Umluftgerät löschen',
    parameter: O({ raum: RAUM, geraet: T('Kennung des Umluftgeräts') }, ['raum', 'geraet']),
    tun(p, a) {
      const k = klimaVon(p, a.raum);
      k.geraete = k.geraete.filter(x => x.id !== a.geraet);
    },
  },
  'klima.last.verteilen': {
    titel: 'Last verteilt', beschreibung: 'Schränke gleicher Bauart tauschen die Plätze, damit die stärksten direkt neben den Kühlern stehen',
    parameter: O({ raum: RAUM }, ['raum']),
    tun(p, a) {
      const raum = muss(raumVon(p, a.raum), 'Den Raum');
      const { plaetze, tausch } = lastVerteilen(structuredClone(p), structuredClone(raum));
      if (!tausch) throw new Error('Die Last ist schon gut verteilt.');
      const je = new Map(plaetze.map(q => [q.id, q.typ]));
      for (const q of raum.reihen) for (const t of q.plaetze) if (je.has(t.id)) t.typ = je.get(t.id);
      return { wert: tausch, text: `${tausch} Plätze neu belegt.` };
    },
  },
};
