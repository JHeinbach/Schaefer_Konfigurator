/* Befehle zum Projekt: Kopfdaten, Annahmen, freie Angebotspositionen */
import { ANNAHMEN, STATUS, neueId } from '../modell.js';
import { O, T, N, B, W, muss, setzen } from './schema.js';

export const PROJEKT_BEFEHLE = {
  'projekt.aendern': {
    titel: 'Projektdaten geändert', beschreibung: 'Name, Kunde, Ort, Status oder Notiz des Projekts ändern',
    parameter: O({ name: T('Projektname'), kunde: T('Kunde'), ort: T('Ort'), status: W('Status', STATUS.map(([s]) => s)), notiz: T('Notiz') }),
    tun: (p, a) => { setzen(p, a, ['name', 'kunde', 'ort', 'status', 'notiz']); p.name = p.name.slice(0, 120); },
  },
  'projekt.annahme': {
    titel: 'Annahme geändert', beschreibung: `Rechenannahme setzen: ${Object.entries(ANNAHMEN).map(([k, x]) => `${k} (${x.name}${x.einheit ? `, ${x.einheit}` : ''})`).join(', ')}. Ohne Wert gilt wieder die Vorgabe`,
    parameter: O({ name: W('Annahme', Object.keys(ANNAHMEN)), wert: N('Neuer Wert') }, ['name']),
    tun: (p, { name, wert }) => { if (wert == null) delete p.annahmen[name]; else p.annahmen[name] = Math.min(ANNAHMEN[name].max, Math.max(ANNAHMEN[name].min, wert)); },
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
