/* Befehle des Moduls Angebot: Kopfdaten, Preise, Rabatte, Optionen, Textbausteine und mehrere Positionen auf einmal.
   Freie Positionen (Montage, Transport …) stehen in projekt.js: position.neu, position.aendern, position.loeschen */
import { GLIEDERUNG, PROJEKT, STATUS_ZEILE, TEXTE, artikelLaden } from '../moduldaten/angebot.js';
import { GRENZEN, neueId } from '../modell.js';
import { GRUPPEN } from '../stueckliste.js';
import { I, L, N, O, T, W, muss, setzen } from './schema.js';

const PROZENT = { minimum: 0, maximum: 100 };
const position = O({ name: T('Bezeichnung'), sap: T('Artikelnummer, leer wenn keine bekannt ist'), menge: N('Menge', { minimum: 0 }), einheit: T('Einheit, z. B. Stück, Std., pauschal'), gruppe: W('Produktgruppe', GRUPPEN.map(([id]) => id)), preis: N('Einzelpreis netto in Euro') }, ['name']);

export const ANGEBOT_BEFEHLE = {
  'angebot.aendern': {
    titel: 'Angebot geändert', beschreibung: 'Kopfdaten und Konditionen des Angebots ändern: Nummer, Datum, Gültigkeit, Ansprechpartner, Gliederung, Rabatt und Aufschlag auf alles, Mehrwertsteuer',
    parameter: O({
      nummer: T('Angebotsnummer', { maxLength: 40 }), datum: T('Datum als JJJJ-MM-TT, leer = heute'), gueltig: I('Gültig in Tagen', { minimum: 1, maximum: 365 }),
      ansprechpartner: T('Ansprechpartner', { maxLength: 80 }), telefon: T('Telefon', { maxLength: 40 }), email: T('E-Mail', { maxLength: 160 }), gliederung: W('Gliederung der Positionen', GLIEDERUNG),
      mwst: N('Mehrwertsteuer in %', { minimum: 0, maximum: 50 }), rabatt: N('Rabatt auf alles in %', PROZENT), aufschlag: N('Aufschlag auf alles in %', { minimum: 0, maximum: 200 }), aufschlagName: T('Bezeichnung des Aufschlags', { maxLength: 60 }),
    }),
    tun: (p, a) => {
      if (a.datum && !/^\d{4}-\d{2}-\d{2}$/.test(a.datum)) throw new Error('Das Datum hat die Form JJJJ-MM-TT.');
      setzen(p.angebot, a, Object.keys(p.angebot).filter(k => !['gruppen', 'artikel', 'texte'].includes(k)));
      p.angebot = PROJEKT.angebot.laden(p.angebot);
    },
  },
  'angebot.artikel': {
    titel: 'Zeile geändert', beschreibung: 'Preis, Rabatt, Kosten oder Status einer Zeile der Stückliste ändern. Leere Angabe (null) stellt die Vorgabe wieder her. Gilt für diesen Artikel im ganzen Projekt',
    parameter: O({
      artikel: T('Schlüssel der Zeile: Artikelnummer, ohne Nummer „–“ und Bezeichnung, bei freien Positionen „v:“ und Kennung'), preis: N('Einzelpreis netto in Euro', { minimum: 0 }), rabatt: N('Rabatt in %', PROZENT),
      kosten: N('Eigene Kosten je Stück in Euro, nur intern', { minimum: 0 }), status: W('Status: dabei, optional oder bauseits (stellt der Kunde)', ['dabei', ...STATUS_ZEILE]),
    }, ['artikel']),
    tun: (p, { artikel, ...a }) => {
      if (artikel === '__proto__' || artikel.length > 260) throw new Error('Diese Zeile gibt es nicht.');
      const frei = artikel.startsWith('v:') ? muss(p.positionen.find(x => x.id === artikel.slice(2)), 'Die Position') : null;
      const neu = { ...p.angebot.artikel[artikel], ...a };
      // Preis und Option einer freien Position stehen an der Position selbst
      if (frei) {
        if (a.preis !== undefined) frei.preis = a.preis;
        if (a.status !== undefined) frei.optional = a.status === 'optional';
        delete neu.preis;
        if (neu.status === 'optional') delete neu.status;
      }
      const geprueft = artikelLaden(neu);
      if (geprueft) p.angebot.artikel[artikel] = geprueft; else delete p.angebot.artikel[artikel];
    },
  },
  'angebot.gruppe': {
    titel: 'Rabatt der Gruppe geändert', beschreibung: 'Rabatt auf eine ganze Produktgruppe setzen. Ein Rabatt an der Zeile geht vor',
    parameter: O({ gruppe: W('Produktgruppe', GRUPPEN.map(([id]) => id)), rabatt: N('Rabatt in %', PROZENT) }, ['gruppe']),
    tun: (p, { gruppe, rabatt }) => { if (rabatt > 0) p.angebot.gruppen[gruppe] = rabatt; else delete p.angebot.gruppen[gruppe]; },
  },
  'angebot.text': {
    titel: 'Text geändert', beschreibung: `Textbaustein des Angebots ändern: ${Object.entries(TEXTE).map(([k, [name]]) => `${k} (${name})`).join(', ')}. Ohne Text gilt wieder die Vorgabe, ein leerer Text lässt den Abschnitt weg`,
    parameter: O({ baustein: W('Baustein', Object.keys(TEXTE)), text: T('Neuer Text', { maxLength: 4000 }) }, ['baustein']),
    tun: (p, { baustein, text }) => { if (text == null || text === TEXTE[baustein][1]) delete p.angebot.texte[baustein]; else p.angebot.texte[baustein] = text.slice(0, 4000); },
  },
  'angebot.ergaenzen': {
    titel: 'Positionen ergänzt', beschreibung: 'Mehrere freie Positionen in einem Schritt ergänzen, z. B. fehlende Sensoren oder Steuergeräte',
    parameter: O({ positionen: L('Positionen', position, { maxItems: 40 }) }, ['positionen']),
    tun: (p, { positionen }) => {
      if (p.positionen.length + positionen.length > GRENZEN.positionen) throw new Error(`Höchstens ${GRENZEN.positionen} freie Positionen je Projekt.`);
      const neu = positionen.map(a => ({ id: neueId('v'), name: a.name.slice(0, 200), sap: (a.sap || '').slice(0, 40), menge: a.menge ?? 1, einheit: a.einheit || 'Stück', gruppe: a.gruppe || '', preis: a.preis ?? null, optional: false }));
      p.positionen.push(...neu);
      return neu.map(x => x.id).join(', ');
    },
  },
};
