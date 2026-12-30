/* Befehle zum Projekt: Kopfdaten, Annahmen, eigene Aufgaben, Reihenfolge der Räume, freie Angebotspositionen */
import { ANNAHMEN, STATUS, neueId, raumVon } from '../modell.js';
import { SCHRITTE_MAX } from '../moduldaten/projekt.js';
import { raumVerschieben } from '../projekt/gruppen.js';
import { NAME, O, T, N, B, W, muss, setzen } from './schema.js';

const schrittVon = (p, id) => muss(p.schritte.find(s => s.id === id), 'Die Aufgabe');

export const PROJEKT_BEFEHLE = {
  'projekt.aendern': {
    titel: 'Projektdaten geändert', beschreibung: 'Name, Kunde, Ort, Status oder Notiz des Projekts ändern',
    parameter: O({ name: NAME('Projektname', 120), kunde: NAME('Kunde', 120), ort: NAME('Ort', 120), status: W('Status', STATUS.map(([s]) => s)), notiz: T('Notiz') }),
    tun: (p, a) => { setzen(p, a, ['name', 'kunde', 'ort', 'status', 'notiz']); p.name = p.name.slice(0, 120); },
  },
  'projekt.annahme': {
    titel: 'Annahme geändert', beschreibung: `Rechenannahme setzen: ${Object.entries(ANNAHMEN).map(([k, x]) => `${k} (${x.name}${x.einheit ? `, ${x.einheit}` : ''})`).join(', ')}. Ohne Wert gilt wieder die Vorgabe`,
    parameter: O({ name: W('Annahme', Object.keys(ANNAHMEN)), wert: N('Neuer Wert') }, ['name']),
    tun: (p, { name, wert }) => { if (wert == null) delete p.annahmen[name]; else p.annahmen[name] = Math.min(ANNAHMEN[name].max, Math.max(ANNAHMEN[name].min, wert)); },
  },
  'schritt.neu': {
    titel: 'Aufgabe ergänzt',
    beschreibung: 'Eigene Aufgabe in die Liste der nächsten Schritte schreiben',
    parameter: O({ titel: T('Was zu tun ist') }, ['titel']),
    tun(p, a) {
      if (p.schritte.length >= SCHRITTE_MAX) throw new Error('Mehr Aufgaben sind nicht möglich.');
      const s = { id: neueId('n'), titel: a.titel.trim().slice(0, 200), fertig: false };
      if (!s.titel) throw new Error('Bitte die Aufgabe beschreiben.');
      p.schritte.push(s);
      return s.id;
    },
  },
  'schritt.aendern': {
    titel: 'Aufgabe geändert',
    beschreibung: 'Eigene Aufgabe abhaken oder umbenennen',
    parameter: O({ schritt: T('Kennung der Aufgabe'), titel: T('Was zu tun ist'), fertig: B('Erledigt') }, ['schritt']),
    tun(p, a) {
      const s = schrittVon(p, a.schritt);
      setzen(s, a, ['fertig']);
      if (a.titel?.trim()) s.titel = a.titel.trim().slice(0, 200);
    },
  },
  'schritt.loeschen': {
    titel: 'Aufgabe gelöscht',
    beschreibung: 'Eigene Aufgabe löschen',
    parameter: O({ schritt: T('Kennung der Aufgabe') }, ['schritt']),
    tun(p, a) {
      const s = schrittVon(p, a.schritt);
      p.schritte = p.schritte.filter(x => x !== s);
    },
  },
  'raum.verschieben': {
    titel: 'Räume sortiert',
    beschreibung: 'Raum in der Liste nach oben oder unten schieben. Varianten wandern mit ihrem Raum',
    parameter: O({ raum: T('Kennung des Raums'), richtung: W('Richtung', ['hoch', 'runter']) }, ['raum', 'richtung']),
    tun(p, a) {
      const r = muss(raumVon(p, a.raum), 'Den Raum');
      p.raeume = raumVerschieben(p, r.id, a.richtung === 'hoch' ? -1 : 1);
    },
  },
  'position.neu': {
    titel: 'Position ergänzt', beschreibung: 'Freie Position für das Angebot ergänzen, z. B. Montage oder Lieferung',
    parameter: O({ name: T('Bezeichnung'), sap: T('Artikelnummer'), menge: N('Menge', { minimum: 0 }), einheit: T('Einheit, z. B. Stück, Std., pauschal'), gruppe: T('Abschnitt im Angebot'), preis: N('Einzelpreis netto in Euro'), optional: B('Als Option anbieten') }, ['name']),
    tun: (p, a) => { const x = { id: neueId('v'), name: a.name, sap: a.sap || '', menge: a.menge ?? 1, einheit: a.einheit || 'Stück', gruppe: a.gruppe || '', preis: a.preis ?? null, optional: !!a.optional }; p.positionen.push(x); return x.id; },
  },
  'position.aendern': {
    titel: 'Position geändert', beschreibung: 'Freie Angebotsposition ändern',
    parameter: O({ position: T('Kennung der Position'), name: T('Bezeichnung'), sap: T('Artikelnummer'), menge: N('Menge', { minimum: 0 }), einheit: T('Einheit'), gruppe: T('Abschnitt'), preis: N('Einzelpreis netto in Euro'), optional: B('Als Option anbieten') }, ['position']),
    tun: (p, a) => { setzen(muss(p.positionen.find(x => x.id === a.position), 'Die Position'), a, ['name', 'sap', 'menge', 'einheit', 'gruppe', 'preis', 'optional']); },
  },
  'position.loeschen': {
    titel: 'Position gelöscht', beschreibung: 'Freie Angebotsposition löschen', parameter: O({ position: T('Kennung der Position') }, ['position']),
    tun: (p, a) => { muss(p.positionen.find(x => x.id === a.position), 'Die Position'); p.positionen = p.positionen.filter(x => x.id !== a.position); },
  },
};
