/* =====================================================================
   Daten des Moduls Angebot am Projekt (siehe ../moduldaten.js)
   ---------------------------------------------------------------------
   angebot = {
     nummer, datum (JJJJ-MM-TT oder leer = heute), gueltig (Tage), ansprechpartner, telefon, email
     gliederung   'raum' | 'reihe' | 'schrank' | 'gruppe' | 'artikel'
     mwst         in %
     rabatt       auf alles in %, nach den Rabatten der Zeilen und Gruppen
     aufschlag    auf alles in %, aufschlagName steht im Angebot daneben
     gruppen      { Produktgruppe: Rabatt in % }
     artikel      { Schlüssel der Zeile (stueckliste.js): { preis, rabatt, kosten, status } }
                  preis = eigener Einzelpreis netto in Euro, rabatt in %, kosten = eigene Kosten je Stück (nur intern), status 'optional' | 'bauseits'
     texte        { Baustein: eigener Text }   ohne Eintrag gilt die Vorgabe aus TEXTE
   }
   Listenpreise vom Server stehen nie im Projekt. ohneInternes(p) entfernt alles, was der Kunde nicht sehen darf.
   ===================================================================== */
export const STATUS_ZEILE = ['optional', 'bauseits'];
export const GLIEDERUNG = ['raum', 'reihe', 'schrank', 'gruppe', 'artikel'];
/** Bausteine des Angebots. Grundlage der Vorgaben: Verkaufs- und Lieferungsbedingungen, Ziffern 4 bis 6 */
export const TEXTE = {
  einleitung: ['Einleitung', 'Vielen Dank für Ihre Anfrage. Gern bieten wir Ihnen die folgende Lösung an.'],
  lieferung: ['Lieferung', 'Lieferung ab Werk, ausschließlich Verpackung und Fracht, soweit sie nicht als Position aufgeführt sind. Liefertermine sind verbindlich, wenn wir sie schriftlich bestätigen.'],
  zahlung: ['Zahlung', 'Zahlbar innerhalb von 30 Tagen nach Rechnungsdatum ohne Abzug.'],
  hinweise: ['Hinweise', 'Alle Preise sind Nettopreise zuzüglich der gesetzlichen Mehrwertsteuer. Positionen, die als „bauseits“ gekennzeichnet sind, stellt der Auftraggeber.'],
  schluss: ['Schluss', 'Es gelten unsere Verkaufs- und Lieferungsbedingungen. Wir freuen uns auf Ihren Auftrag.'],
};

const ARTIKEL_MAX = 600;
const zahl = (v, min, max, sonst) => (v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v)) ? Math.min(max, Math.max(min, Number(v))) : sonst);
// eslint-disable-next-line no-control-regex
const text = (v, laenge) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b-\u001f]/g, '').slice(0, laenge) : '');
const eintraege = v => Object.entries(v && typeof v === 'object' && !Array.isArray(v) ? v : {}).filter(([k]) => k !== '__proto__' && k.length <= 260);

/** Angaben zu einer Zeile prüfen; leere Angaben fallen weg. null = nichts übrig */
export function artikelLaden(x) {
  const o = {};
  const preis = zahl(x?.preis, 0, 1e8, null);
  const rabatt = zahl(x?.rabatt, 0, 100, null);
  const kosten = zahl(x?.kosten, 0, 1e8, null);
  if (preis !== null) o.preis = preis;
  if (rabatt !== null) o.rabatt = rabatt;
  if (kosten !== null) o.kosten = kosten;
  if (STATUS_ZEILE.includes(x?.status)) o.status = x.status;
  return Object.keys(o).length ? o : null;
}

export const neuesAngebot = () => ({
  nummer: '', datum: '', gueltig: 30, ansprechpartner: '', telefon: '', email: '', gliederung: 'raum', mwst: 19, rabatt: 0, aufschlag: 0, aufschlagName: 'Aufschlag', gruppen: {}, artikel: {}, texte: {},
});
export const PROJEKT = {
  angebot: {
    neu: neuesAngebot,
    laden: a => ({
      nummer: text(a?.nummer, 40),
      datum: /^\d{4}-\d{2}-\d{2}$/.test(a?.datum) ? a.datum : '',
      gueltig: Math.round(zahl(a?.gueltig, 1, 365, 30)),
      ansprechpartner: text(a?.ansprechpartner, 80),
      telefon: text(a?.telefon, 40),
      email: text(a?.email, 160),
      gliederung: GLIEDERUNG.includes(a?.gliederung) ? a.gliederung : 'raum',
      mwst: zahl(a?.mwst, 0, 50, 19),
      rabatt: zahl(a?.rabatt, 0, 100, 0),
      aufschlag: zahl(a?.aufschlag, 0, 200, 0),
      aufschlagName: text(a?.aufschlagName, 60) || 'Aufschlag',
      gruppen: Object.fromEntries(eintraege(a?.gruppen).map(([k, v]) => [k, zahl(v, 0, 100, 0)]).filter(([, v]) => v > 0).slice(0, 40)),
      artikel: Object.fromEntries(eintraege(a?.artikel).map(([k, v]) => [k, artikelLaden(v)]).filter(([, v]) => v).slice(0, ARTIKEL_MAX)),
      texte: Object.fromEntries(eintraege(a?.texte).filter(([k, v]) => TEXTE[k] && typeof v === 'string').map(([k, v]) => [k, text(v, 4000)])),
    }),
  },
};
export const RAUM = {};

export const textVon = (angebot, baustein) => angebot.texte[baustein] ?? TEXTE[baustein][1];
/** Kopie des Projekts ohne eigene Kosten: für alles, was an den Kunden geht */
export const ohneInternes = p => ({
  ...p,
  angebot: { ...p.angebot, artikel: Object.fromEntries(Object.entries(p.angebot.artikel).map(([k, { kosten, ...x }]) => { void kosten; return [k, x]; }).filter(([, x]) => Object.keys(x).length)) },
});
