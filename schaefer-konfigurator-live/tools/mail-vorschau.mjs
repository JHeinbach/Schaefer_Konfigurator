/* =====================================================================
   SCHÄFER Konfigurator Live – E-Mails ansehen und Versand prüfen
   ---------------------------------------------------------------------
   Inhalt
     1. Vorschau:  npm run mail:vorschau
        schreibt alle E-Mail-Vorlagen mit Beispieldaten als HTML nach data/mail-vorschau/ (Logo und Bilder eingebettet)
        und eine Übersicht index.html – zum Prüfen im Browser, auch in schmalem Fenster (Handy-Ansicht)
     2. Versand prüfen:  npm run mail:vorschau -- --senden an@adresse.de
        sendet die Eingangsbestätigung (Warenkorb mit drei Ausführungen) wirklich – mit den Einstellungen aus .env.local
        bzw. der Umgebung (SMTP_HOST, SMTP_BENUTZER, MAIL_ABSENDER; Microsoft 365: SMTP_M365_*). Ohne SMTP_HOST landet
        sie nur im Postausgang.
   Beispieldaten sind erfunden (Domains *.example); echte Kundendaten kommen hier nie vor.
   ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, config, mailProblems } from '../server/lib/config.js';
import * as v from '../server/lib/mail-vorlagen.js';
import { mailLogoInline } from '../server/lib/mail-logo.js';

const ZIEL = path.join(ROOT, 'data', 'mail-vorschau');
const FOTOS = path.join(ROOT, 'public', 'assets', 'img', 'fotos');
const foto = name => `data:image/webp;base64,${fs.readFileSync(path.join(FOTOS, name)).toString('base64')}`;
const BILDER = { 'konfiguration': 'spind-sitzbank.webp', 'konfiguration-1': 'spind-sitzbank.webp', 'konfiguration-2': 'spind-sockel-4.webp', 'konfiguration-3': 'spind-2-abteile.webp' };
const eingang = new Date('2026-12-01T13:05:00+01:00');

/** @type {import('../server/lib/mail-vorlagen.js').AnfragePosition[]} */
const POS = [
  { nummer: 'K26-00012', produkt: 'Kleiderspind KL26', titel: 'Kleiderspind KL26 · 3 Abteile à 400 mm', menge: 4, preis: 'auf Anfrage', bild: 'konfiguration-1', hinweis: '',
    auswahl: [['Produktgruppe', 'Kleiderspind'], ['Abteile', '3'], ['Höhen', '1 – eine Tür je Abteil'], ['Breite je Abteil', '400 mm'], ['Türausführung', 'Kiemenprägung'], ['Schloss', 'Drehverschluss'], ['Bodenausführung', 'Sitzbank'], ['Gehäusefarbe', 'Lichtgrau (RAL 7035)'], ['Türfarbe', 'Enzianblau (RAL 5010)']],
    code: ['Konfigurationscode', 'KL26-96QSXZQW-6'], typ: 'KL26 3/1 400 K DV SBU G7035 T5010' },
  { nummer: 'K26-00013', produkt: 'Kleiderspind KL26', titel: 'Kleiderspind KL26-SW · 4 Abteile à 300 mm', menge: 2, preis: 'auf Anfrage', bild: 'konfiguration-2', hinweis: 'Sonderausführung: Abteil 2 mit zwei zusätzlichen Fachböden.',
    auswahl: [['Produktgruppe', 'Schwarz-Weiß-Trennung'], ['Abteile', '4'], ['Höhen', '1 – eine Tür je Abteil'], ['Breite je Abteil', '300 mm'], ['Türausführung', 'Kiemenprägung'], ['Schloss', 'Zylinderschloss'], ['Bodenausführung', 'Sockel'], ['Gehäusefarbe', 'Lichtgrau (RAL 7035)'], ['Türfarbe', 'Lichtgrau (RAL 7035)']],
    code: ['Konfigurationscode', 'KL26-RKKMDYS3-Y'], typ: 'KL26-SW 4/1 300 K ZS S G7035 T7035' },
  { nummer: 'K26-00014', produkt: 'Kleiderspind KL26', titel: 'Kleiderspind KL26-G · 2 Abteile à 400 mm', menge: 1, preis: 'auf Anfrage', bild: 'konfiguration-3', hinweis: '',
    auswahl: [['Produktgruppe', 'Zwei Türen übereinander'], ['Abteile', '2'], ['Höhen', '2 – zwei Türen je Abteil'], ['Breite je Abteil', '400 mm'], ['Türausführung', 'Lochung durchgehend'], ['Schloss', 'Drehverschluss'], ['Bodenausführung', 'Füße'], ['Gehäusefarbe', 'Anthrazitgrau (RAL 7016)'], ['Türfarbe', 'Verkehrsrot (RAL 3020)']],
    code: ['Konfigurationscode', 'KL26-YNYQQQJV-J'], typ: 'KL26-G 2/2 400 L DV F G7016 T3020' },
];
const KONTAKT = /** @type {Array<[string, string]>} */ ([['Firma', 'Muster Logistik GmbH'], ['Name', 'Klara Kunde'], ['E-Mail', 'klara@muster.example'], ['Telefon', '+49 271 000000'], ['Ort', '57072 Siegen'], ['Kundennummer', '']]);
const kunde = { name: 'Klara Kunde', kontakt: 'Max Vertrieb', telefon: '+49 2741 283-770', eingang };
const einzeln = [{ ...POS[0], bild: 'konfiguration', hinweis: 'Montage bitte mit anbieten.\nLieferung bis KW 6 an Halle 3.' }];

const MAILS = {
  'anfrage-kunde-1': v.requestReceived({ ...kunde, positionen: einzeln }),
  'anfrage-kunde-3': v.requestReceived({ ...kunde, positionen: POS }),
  'anfrage-vertrieb-1': v.requestToSales({ positionen: einzeln, kontakt: KONTAKT, page: 'konfig.hnbdev.de/intern', eingang }),
  'anfrage-vertrieb-3': v.requestToSales({ positionen: POS, kontakt: KONTAKT, page: 'konfig.hnbdev.de/intern', eingang, kommentar: 'Montage bitte mit anbieten.\nLieferung bis KW 6 an Halle 3.' }),
  'konto-bestaetigen': v.confirmCustomer({ name: 'Klara Kunde', code: '482913', page: 'konfig.hnbdev.de/portal', minutes: 30 }),
  'passwort-vergessen': v.passwordForgot({ name: 'Klara Kunde', kind: 'kunde', code: '730155', page: 'konfig.hnbdev.de/portal', minutes: 30 }),
  'einladung': v.inviteCustomer({ name: 'Klara Kunde', firma: 'Muster Logistik GmbH', code: '615204', page: 'konfig.hnbdev.de/portal', email: 'klara@muster.example', days: 7, from: 'Max Vertrieb' }),
  'mitarbeiter-wartet': v.staffWaiting({ name: 'Mia Mitarbeiterin', email: 'mia@schaefer.example', phone: '', page: 'konfig.hnbdev.de/intern' }),
  'raum-kunde': v.roomRequestReceived({ name: 'Klara Kunde', projekt: 'Umkleide Halle 3', variante: 'Variante A', vorgaenge: ['K26-00020', 'K26-00021'], zeilen: [['Produkt A (K26-00020)', '6 × Kleiderspind KL26'], ['Produkt B (K26-00021)', '2 × Kleiderspind KL26']], summe: [['Produkte gesamt', '8'], ['Abteile gesamt', '24']], kontakt: 'Max Vertrieb', telefon: '+49 2741 283-770', page: '' }),
};

/** cid:-Bilder für den Browser einbetten @param {string} html */
const einbetten = html => mailLogoInline(html).replace(/cid:(konfiguration(?:-\d+)?)/g, (_, id) => (BILDER[id] ? foto(BILDER[id]) : ''));

const senden = process.argv.indexOf('--senden');
if (senden >= 0) {
  const an = process.argv[senden + 1] || '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(an)) { console.error('Bitte eine Empfängeradresse angeben: npm run mail:vorschau -- --senden an@adresse.de'); process.exit(1); }
  for (const p of mailProblems()) console.warn('Hinweis:', p);
  const { sendMail, mailMode } = await import('../server/lib/mail.js');
  const m = MAILS['anfrage-kunde-3'];
  const bilder = POS.map(x => ({ filename: `${x.bild}.webp`, content: fs.readFileSync(path.join(FOTOS, BILDER[x.bild])), contentType: 'image/webp', cid: x.bild }));
  console.log(`Versand: ${mailMode()}${config.mail.m365.tenant ? ' (Microsoft 365 per OAuth)' : ''} · Absender: ${config.mail.from || '–'}`);
  try { await sendMail({ to: an, ...m, subject: `[Test] ${m.subject}`, attachments: bilder }); console.log(mailMode() === 'smtp' ? `Gesendet an ${an}.` : 'Nicht wirklich gesendet: SMTP_HOST fehlt, die E-Mail liegt nur im Postausgang.'); }
  catch (e) { console.error('Nicht gesendet:', e.message, e.hinweis || ''); process.exitCode = 1; }
  process.exit();
}

fs.mkdirSync(ZIEL, { recursive: true });
const liste = [];
for (const [name, m] of Object.entries(MAILS)) {
  fs.writeFileSync(path.join(ZIEL, `${name}.html`), einbetten(m.html) + '\n');
  fs.writeFileSync(path.join(ZIEL, `${name}.txt`), m.text);
  liste.push(`<li><a href="${name}.html">${v.esc(m.subject)}</a> · <a href="${name}.txt">Text</a></li>`);
}
fs.writeFileSync(path.join(ZIEL, 'index.html'), `<!doctype html><meta charset="utf-8"><title>E-Mail-Vorschau</title><body style="font:15px/1.6 system-ui;margin:32px"><h1>E-Mail-Vorschau</h1><ul>${liste.join('')}</ul></body>\n`);
console.log(`${liste.length} E-Mails geschrieben: ${path.relative(process.cwd(), ZIEL)}/index.html`);
