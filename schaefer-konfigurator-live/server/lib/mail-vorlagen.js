/* =====================================================================
   SCHÄFER Konfigurator Live – E-Mail-Vorlagen
   ---------------------------------------------------------------------
   Inhalt
     1. Grundgerüst: ein Rahmen für alle E-Mails (Logo, Markenstreifen oder Bild, Titel, Abschnitte, Fuß) für alle gängigen
        Mailprogramme – Tabellen, Inline-Stile, Schrift ausgeschrieben, feste 640 px in Outlook, randlos auf dem Handy;
        Bausteine (Eckdaten, Werte, Codes, Schritte, Anhänge, Kästen) + reiner Text als Alternative
     2. Konto anlegen: Code zur Bestätigung (Kunde, Mitarbeiter), „Es gibt schon ein Konto“
     3. Passwort: vergessen (Code), kein Konto zu dieser Adresse, Passwort wurde geändert
     4. Vom Team ausgelöst: Einladung (Kunde), Code zum Passwort-Neusetzen
     5. Mitarbeiterkonten: neue Registrierung wartet (an die Verwaltung), Konto freigeschaltet
     6. Anfragen aus dem Konfigurator: Eingangsbestätigung an den Kunden, neue Anfrage an den Vertrieb – eine Ausführung
        oder mehrere aus dem Warenkorb (je Ausführung eine Karte; Angebotsunterlagen im Anhang, siehe server/lib/anfrage-mails.js)
     7. Raumanfragen aus dem Raumplaner: Eingangsbestätigung und Anfrage an den Vertrieb (server/lib/raum-anfrage.js)

   Keine Links: Firmen-Mailsysteme (z. B. Microsoft 365 „Sichere Links“) schreiben Links um, rufen sie vorab auf
   oder stufen E-Mails mit Links als verdächtig ein. Jede E-Mail nennt deshalb nur die Seite als Text
   (z. B. „konfig.hnbdev.de/portal“) und – wo nötig – einen 6-stelligen Code, den man dort eingibt.

   Jede Vorlage liefert { subject, html, text, art }. Alle Angaben von Personen (Namen, Firma) werden
   maskiert – eine Firma „<script>…“ erscheint als Text, nie als HTML.
   Farben aus public/assets/css/base.css. Das offizielle SCHÄFER-Logo steckt eingebettet in der E-Mail (mail-logo.js).
   ===================================================================== */
import { MAIL_LOGO_CID } from './mail-logo.js';

/* ---------------------------------------------------------------------
   1. Grundgerüst
   --------------------------------------------------------------------- */
const C = { brand: '#009FE3', brandInk: '#0079AD', brandSoft: '#EAF6FD', brandLine: '#BFE4F6', ink: '#1D1D1B', ink2: '#4A4D52', ink3: '#6B6F75',
  line: '#E6E7EA', bg: '#EEF0F2', fill: '#F6F7F8', foot: '#F8F9FA', bild: '#F4F5F6', warnSoft: '#FBF1DE', warnLine: '#F1DDB5', warn: '#8A5A10' };
// Hausschrift Open Sans, wo installiert; E-Mail-Programme laden keine Webschriften – dann die Systemschrift
const FONT = "'Open Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const MONO = "'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace";
/** HTML maskieren @param {unknown} s */
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
/** Schrift ausgeschrieben statt Kurzform „font:“ – die versteht Outlook für Windows nicht zuverlässig
    @param {number} size @param {number} lh Zeilenhöhe in px @param {number} [weight] @param {string} [color] @param {string} [family] */
const f = (size, lh, weight = 400, color = C.ink2, family = FONT) => `font-family:${family};font-size:${size}px;line-height:${lh}px;font-weight:${weight};color:${color};mso-line-height-rule:exactly`;
const p = (/** @type {string} */ html) => `<p style="margin:0 0 16px;${f(15, 24)}">${html}</p>`;
/** Hervorhebung im Fließtext (Inhalt schon maskiert) @param {string} html */
const B = html => `<b style="color:${C.ink};font-weight:600">${html}</b>`;
const hello = name => (name ? `Guten Tag ${esc(name)},` : 'Guten Tag,');
const helloText = name => (name ? `Guten Tag ${name},` : 'Guten Tag,');
// Gültigkeit in Worten: bis 1 Tag in Stunden („24 Stunden“ statt „1 Tag“), darüber in Tagen
const dauer = min => (min > 1440 && min % 1440 === 0 ? `${min / 1440} Tage` : min % 60 === 0 ? `${min / 60} ${min === 60 ? 'Stunde' : 'Stunden'}` : `${min} Minuten`);
/** Zeitpunkt in Worten, deutsche Zeit: „1. Dezember 2026, 13:05 Uhr“ @param {Date} d */
const zeitpunkt = d => `${d.toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Berlin' })}, ${d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' })} Uhr`;

/* Bausteine: nur Tabellen und Inline-Stile (Gmail, Outlook, Apple Mail, Handy) */
const PAD = 40;
/** Zeile der Karte mit Innenabstand; auf dem Handy schmaler (Klasse rand)
    @param {string} inhalt @param {{ oben?: number, unten?: number, bg?: string }} [o] */
const zeile = (inhalt, { oben = 0, unten = 0, bg = '#ffffff' } = {}) => `<tr><td class="rand" bgcolor="${bg}" style="background-color:${bg};padding:${oben}px ${PAD}px ${unten}px ${PAD}px">${inhalt}</td></tr>`;
const tab = (/** @type {string} */ inhalt, stil = '') => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:separate;mso-table-lspace:0pt;mso-table-rspace:0pt;${stil}">${inhalt}</table>`;
/** Kleine Überschrift in Großbuchstaben @param {string} t */
const kl = (t, farbe = C.ink3) => `<div style="${f(11, 16, 700, farbe)};letter-spacing:.08em;text-transform:uppercase;margin:0 0 6px">${esc(t)}</div>`;
const h2 = (/** @type {string} */ t) => `<h2 style="margin:0 0 14px;${f(19, 26, 600, C.ink)}">${esc(t)}</h2>`;
/** Hinterlegter Kasten @param {string} inhalt @param {{ bg?: string, linie?: string }} [o] */
const kasten = (inhalt, { bg = C.fill, linie = '' } = {}) => tab(`<tr><td bgcolor="${bg}" style="background-color:${bg};border-radius:10px;padding:16px 20px;${linie ? `border:1px solid ${linie};` : ''}">${inhalt}</td></tr>`);
/** Merkmal links, Wert rechts, feine Linien @param {Array<[string, string]>} rows */
const werte = rows => tab(rows.filter(([, v]) => v).map(([k, v], i) => {
  const linie = `${i ? '' : `border-top:1px solid ${C.line};`}border-bottom:1px solid ${C.line}`;
  return `<tr><td class="ab" valign="top" style="padding:11px 16px 11px 0;${linie};${f(14, 21, 400, C.ink3)}">${esc(k)}</td><td align="right" valign="top" style="padding:11px 0;${linie};${f(14, 21, 600, C.ink)}">${esc(v)}</td></tr>`;
}).join(''));
/** Codes gut lesbar und per Doppelklick markierbar @param {Array<[string, string, string?]>} codes */
const codeBox = codes => {
  const da = codes.filter(([, v]) => v);
  return da.length ? tab(da.map(([k, v, hinweis], i) => `<tr><td bgcolor="${C.fill}" style="background-color:${C.fill};padding:16px 20px;${i ? `border-top:2px solid #ffffff;` : ''}border-radius:${da.length === 1 ? '10px' : i === 0 ? '10px 10px 0 0' : i === da.length - 1 ? '0 0 10px 10px' : '0'}">${kl(k)}<div style="${f(17, 24, 700, C.ink, MONO)};letter-spacing:.02em;word-break:break-word">${esc(v)}</div>${hinweis ? `<div style="${f(13, 20, 400, C.ink3)};margin-top:4px">${esc(hinweis)}</div>` : ''}</td></tr>`).join('')) : '';
};
/** Nummerierte Schritte; Titel optional @param {Array<[string, string]>} steps Titel, fertiges HTML */
const ablauf = steps => tab(steps.map(([t, s], i) => {
  const unten = i < steps.length - 1 ? 16 : 0;
  return `<tr><td width="44" valign="top" style="width:44px;padding:0 0 ${unten}px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="28" height="28" align="center" valign="middle" bgcolor="${C.brand}" style="width:28px;height:28px;border-radius:14px;background-color:${C.brand};${f(13, 28, 700, '#ffffff')}">${i + 1}</td></tr></table></td><td valign="top" style="padding:${t ? 3 : 2}px 0 ${unten}px">${t ? `<div style="${f(15, 22, 600, C.ink)}">${esc(t)}</div>` : ''}<div style="${f(14, 22)}">${s}</div></td></tr>`;
}).join(''));
/** Dateien im Anhang @param {Array<[string, string]>} anhang Dateiart, Beschreibung */
const anhaenge = anhang => tab(anhang.map(([art, text], i) => `<tr><td width="62" valign="middle" style="width:62px;padding:${i ? 10 : 0}px 0 0"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="${C.brandSoft}" style="background-color:${C.brandSoft};border-radius:6px;padding:7px 9px;${f(11, 12, 700, C.brandInk)};letter-spacing:.04em">${esc(art)}</td></tr></table></td><td valign="middle" style="padding:${i ? 10 : 0}px 0 0;${f(14, 21)}">${esc(text)}</td></tr>`).join(''));
/** Text maskiert; Vorgangsnummern (K26-00012) brechen nie am Bindestrich um @param {string} t */
const escNr = t => esc(t).replace(/\b([A-Z]{1,4}\d{2}-\d{3,6})\b/g, '<span style="white-space:nowrap">$1</span>');
/** Eckdaten nebeneinander (auf dem Handy untereinander) @param {Array<[string, string]>} fakten */
const eckdaten = fakten => kasten(tab(`<tr>${fakten.filter(([, v]) => v).map(([k, v], i, a) => `<td class="fakt" valign="top" width="${Math.floor(100 / a.length)}%" style="padding:0 ${i < a.length - 1 ? 16 : 0}px 0 0">${kl(k)}<div style="${f(15, 22, 600, C.ink)}">${escNr(v)}</div></td>`).join('')}</tr>`), { bg: C.fill });
/** Großer Code (Bestätigen, Passwort) @param {string} code */
const codeGross = code => `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0"><tr><td bgcolor="${C.brandSoft}" style="background-color:${C.brandSoft};border:1px solid ${C.brandLine};border-radius:12px;padding:16px 28px">${kl('Ihr Code', C.brandInk)}<div style="${f(34, 42, 700, C.ink, MONO)};letter-spacing:.22em">${esc(code)}</div></td></tr></table>`;

/**
 * Rahmen aller E-Mails: Logo, Markenstreifen oder großes Bild, Titel, Abschnitte (fertige Zeilen aus zeile()), Fuß.
 * Feste 640 px in Outlook (bedingte Tabelle), sonst fließend; auf dem Handy randlos.
 * @param {{ preheader: string, title: string, oberzeile?: string, einleitung: string[], bild?: string, bildText?: string, abschnitte: string[],
 *   reason: string, antwort?: string, telefon?: string }} o einleitung/abschnitte: fertiges HTML (Werte schon maskiert)
 */
function rahmen(o) {
  const fuell = '&#847;&zwnj;&nbsp;'.repeat(60);   // hält die Vorschauzeile frei von nachrutschendem Text
  return `<!doctype html>
<html lang="de" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="x-apple-disable-message-reformatting"><meta name="format-detection" content="telephone=no,date=no,address=no,email=no,url=no">
<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${esc(o.title)}</title>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript>
<style>table,td,div,p,h1,h2,span,b{font-family:'Segoe UI',Arial,sans-serif!important}</style><![endif]-->
<style>
:root{color-scheme:light;supported-color-schemes:light}
body{margin:0!important;padding:0!important;width:100%!important}
img{-ms-interpolation-mode:bicubic}
a[x-apple-data-detectors],u+#body a{color:inherit!important;text-decoration:none!important;font-size:inherit!important;font-weight:inherit!important;line-height:inherit!important}
@media only screen and (max-width:620px){
.aussen{padding:0!important}
.karte{border-radius:0!important;border-left:0!important;border-right:0!important}
.rand{padding-left:22px!important;padding-right:22px!important}
.titel{font-size:25px!important;line-height:32px!important}
.spalte{display:block!important;width:100%!important;max-width:100%!important;box-sizing:border-box!important}
.spalte-bild{padding:16px 16px 0 16px!important}
.fakt{display:block!important;width:100%!important;padding:0 0 14px 0!important;box-sizing:border-box!important}
.ab{padding-right:10px!important}
}
</style></head>
<body id="body" style="margin:0;padding:0;background-color:${C.bg};-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%">
<div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all">${esc(o.preheader)}${fuell}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.bg}" style="width:100%;background-color:${C.bg}"><tr><td class="aussen" align="center" style="padding:32px 16px">
<!--[if mso]><table role="presentation" width="640" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
  <table class="karte" role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="width:100%;max-width:640px;background-color:#ffffff;border:1px solid ${C.line};border-radius:14px;border-collapse:separate;overflow:hidden">
    ${zeile(tab(`<tr><td valign="middle"><img src="cid:${MAIL_LOGO_CID}" width="190" height="38" alt="SCHÄFER Betriebseinrichtungen" style="display:block;border:0;outline:none;text-decoration:none;width:190px;height:38px;${f(20, 24, 800, C.brand)}"></td><td align="right" valign="middle" style="${f(11, 16, 700, C.ink3)};letter-spacing:.08em;text-transform:uppercase">Konfigurator</td></tr>`), { oben: 24, unten: 22 })}
    ${o.bild
      ? `<tr><td bgcolor="${C.bild}" align="center" style="background-color:${C.bild};border-top:4px solid ${C.brand};padding:20px 16px"><img src="cid:${esc(o.bild)}" width="520" alt="${esc(o.bildText || 'Ihre Konfiguration')}" style="display:block;width:100%;max-width:520px;height:auto;margin:0 auto;border:0;outline:none;text-decoration:none"></td></tr>`
      : `<tr><td height="4" bgcolor="${C.brand}" style="height:4px;line-height:4px;font-size:0;background-color:${C.brand}">&nbsp;</td></tr>`}
    ${zeile(`${o.oberzeile ? kl(o.oberzeile, C.brandInk) : ''}<h1 class="titel" style="margin:0 0 18px;${f(28, 36, 300, C.ink)}">${esc(o.title)}</h1>${o.einleitung.map(x => `<p style="margin:0 0 14px;${f(15, 24)}">${x}</p>`).join('')}`, { oben: 34, unten: 4 })}
    ${o.abschnitte.filter(Boolean).join('\n    ')}
    ${zeile('', { unten: 36 })}
    <tr><td class="rand" bgcolor="${C.foot}" style="background-color:${C.foot};border-top:1px solid ${C.line};padding:22px ${PAD}px 24px;${f(12, 19, 400, C.ink3)}">
      <b style="color:${C.ink2};font-weight:700">SCHÄFER Betriebseinrichtungen</b>${o.telefon ? ` &middot; Beratung <span style="white-space:nowrap">${esc(o.telefon)}</span>` : ''}<br>${esc(o.reason)} ${o.antwort ? esc(o.antwort) : 'Diese E-Mail wurde automatisch versendet. Bitte antworten Sie nicht darauf.'}
    </td></tr>
  </table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</body></html>`;
}

/**
 * Konto-E-Mails (Code, Passwort, Freischaltung) im gemeinsamen Rahmen
 * @param {{ preheader: string, title: string, body: string[], code?: string, steps?: string[], note?: string,
 *   warn?: string, after?: string[], reason: string, antwort?: string }} o body/after/steps/note/warn: fertiges HTML (Werte schon maskiert)
 */
function layout(o) {
  return rahmen({ preheader: o.preheader, title: o.title, reason: o.reason, antwort: o.antwort, einleitung: o.body,
    abschnitte: [
      o.code ? zeile(codeGross(o.code), { oben: 10 }) : '',
      o.steps && o.steps.length ? zeile(ablauf(o.steps.map(s => /** @type {[string, string]} */ (['', s]))), { oben: 24 }) : '',
      o.note ? zeile(kasten(`<div style="${f(14, 22)}">${o.note}</div>`), { oben: 24 }) : '',
      o.warn ? zeile(kasten(`<div style="${f(14, 22, 400, C.warn)}">${o.warn}</div>`, { bg: C.warnSoft, linie: C.warnLine }), { oben: 20 }) : '',
      o.after && o.after.length ? zeile(o.after.map(p).join(''), { oben: 24, unten: 0 }) : '',
    ] });
}
/** Reiner Text: gleiche Aussagen, Code und Seite ausgeschrieben @param {Array<string | null>} lines */
const plain = lines => lines.filter(l => l !== null).join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n\n-- \nSCHÄFER Betriebseinrichtungen · Konfigurator\nDiese E-Mail wurde automatisch versendet.\n';
/** Trennlinie für den reinen Text @param {string} titel */
const abschnittText = titel => ['', titel.toUpperCase(), '─'.repeat(Math.min(48, Math.max(12, titel.length)))];

const AREA = { kunde: 'Kundenkonto', staff: 'Mitarbeiterkonto' };

/** Seite als Text, fett (kein Link) @param {string} page */
const pageB = page => `<b style="color:${C.ink}">${esc(page)}</b>`;
const CODE_ONCE = 'Er gilt nur zusammen mit Ihrer E-Mail-Adresse und nur einmal. Geben Sie ihn nicht weiter – niemand von SCHÄFER fragt danach.';

/* ---------------------------------------------------------------------
   2. Konto anlegen
   --------------------------------------------------------------------- */
/** @param {{ name: string, code: string, page: string, minutes: number }} o */
export function confirmCustomer({ name, code, page, minutes }) {
  return { art: 'registrierung-kunde', subject: 'Ihr Bestätigungscode für das Kundenkonto bei SCHÄFER', text: plain([
    helloText(name), '', 'vielen Dank für Ihre Registrierung im SCHÄFER Konfigurator. Bitte bestätigen Sie Ihre E-Mail-Adresse mit diesem Code – erst dann wird Ihr Kundenkonto angelegt:', '',
    `    ${code}`, '', 'Geben Sie den Code auf der Seite ein, auf der Sie sich registriert haben.', `Seite schon geschlossen? Öffnen Sie ${page}, wählen Sie „Code aus E-Mail eingeben“ und geben Sie Ihre E-Mail-Adresse und den Code ein.`, '',
    `Der Code gilt ${dauer(minutes)}. ${CODE_ONCE}`, '', 'Sie haben sich nicht registriert? Dann ignorieren Sie diese E-Mail einfach – ohne Bestätigung wird kein Konto angelegt.']),
  html: layout({ preheader: `Ihr Code: ${code}`, title: 'Bitte bestätigen Sie Ihre E-Mail-Adresse', code,
    reason: 'Sie erhalten diese E-Mail, weil mit Ihrer Adresse ein Kundenkonto im SCHÄFER Konfigurator beantragt wurde.',
    body: [hello(name), 'vielen Dank für Ihre Registrierung im SCHÄFER Konfigurator. Geben Sie diesen Code auf der Seite ein, auf der Sie sich registriert haben – dann ist Ihr Kundenkonto angelegt und Sie sind angemeldet.'],
    note: `Der Code gilt <b>${dauer(minutes)}</b>. ${CODE_ONCE}`,
    after: [`Seite schon geschlossen? Öffnen Sie ${pageB(page)}, wählen Sie <b>„Code aus E-Mail eingeben“</b> und geben Sie Ihre E-Mail-Adresse und den Code ein.`,
      'Sie haben sich nicht registriert? Dann ignorieren Sie diese E-Mail einfach – ohne Bestätigung wird kein Konto angelegt.'] }) };
}
/** @param {{ name: string, code: string, page: string, minutes: number, firstAdmin: boolean }} o */
export function confirmStaff({ name, code, page, minutes, firstAdmin }) {
  const next = firstAdmin ? 'Danach ist Ihr Verwaltungskonto sofort aktiv.' : 'Danach schaltet die Verwaltung Ihr Konto frei; Sie erhalten dann eine weitere E-Mail.';
  return { art: 'registrierung-mitarbeiter', subject: 'Ihr Bestätigungscode für den Mitarbeiterbereich', text: plain([
    helloText(name), '', `bitte bestätigen Sie Ihre E-Mail-Adresse für den Mitarbeiterbereich mit diesem Code. ${next}`, '',
    `    ${code}`, '', `Geben Sie den Code auf der Seite ein, auf der Sie das Konto beantragt haben – oder öffnen Sie ${page} und wählen Sie „Code aus E-Mail eingeben“.`, '',
    `Der Code gilt ${dauer(minutes)}. ${CODE_ONCE}`, '', 'Sie haben das nicht beantragt? Dann ignorieren Sie diese E-Mail – ohne Bestätigung wird kein Konto angelegt.']),
  html: layout({ preheader: `Ihr Code: ${code}`, title: 'Bitte bestätigen Sie Ihre E-Mail-Adresse', code,
    reason: 'Sie erhalten diese E-Mail, weil mit Ihrer Adresse ein Mitarbeiterkonto im SCHÄFER Konfigurator beantragt wurde.',
    body: [hello(name), `bitte bestätigen Sie Ihre E-Mail-Adresse für den Mitarbeiterbereich mit diesem Code. ${next}`],
    note: `Der Code gilt <b>${dauer(minutes)}</b>. ${CODE_ONCE}`,
    after: [`Geben Sie den Code auf der Seite ein, auf der Sie das Konto beantragt haben – oder öffnen Sie ${pageB(page)} und wählen Sie <b>„Code aus E-Mail eingeben“</b>.`,
      'Sie haben das nicht beantragt? Dann ignorieren Sie diese E-Mail – ohne Bestätigung wird kein Konto angelegt.'] }) };
}
/** Registrierung mit einer Adresse, zu der es schon ein Konto gibt (die Seite verrät das bewusst nicht)
    @param {{ name: string, kind: 'kunde' | 'staff', page: string }} o */
export function accountExists({ name, kind, page }) {
  const area = AREA[kind];
  return { art: 'registrierung-vorhanden', subject: `Sie haben bereits ein ${area} bei SCHÄFER`, text: plain([
    helloText(name), '', `gerade wurde mit Ihrer E-Mail-Adresse ein neues ${area} beantragt. Sie haben aber bereits eines – ein zweites ist nicht nötig.`, '',
    `Anmelden: ${page}`, 'Passwort vergessen? Auf der Anmeldeseite „Passwort vergessen?“ wählen – Sie erhalten dann einen Code per E-Mail.', '',
    'Das waren nicht Sie? Dann ignorieren Sie diese E-Mail. Ihr Konto und Ihr Passwort bleiben unverändert.']),
  html: layout({ preheader: `Zu Ihrer Adresse gibt es schon ein ${area}.`, title: `Sie haben bereits ein ${area}`,
    reason: `Sie erhalten diese E-Mail, weil mit Ihrer Adresse ein neues ${area} beantragt wurde.`,
    body: [hello(name), `gerade wurde mit Ihrer E-Mail-Adresse ein neues ${area} beantragt. Sie haben aber bereits eines – ein zweites ist nicht nötig. Melden Sie sich einfach unter ${pageB(page)} an.`,
      'Passwort vergessen? Auf der Anmeldeseite <b>„Passwort vergessen?“</b> wählen – Sie erhalten dann einen Code per E-Mail.'],
    after: ['Das waren nicht Sie? Dann ignorieren Sie diese E-Mail. Ihr Konto und Ihr Passwort bleiben unverändert.'] }) };
}

/* ---------------------------------------------------------------------
   3. Passwort
   --------------------------------------------------------------------- */
/** @param {{ name: string, kind: 'kunde' | 'staff', code: string, page: string, minutes: number }} o */
export function passwordForgot({ name, kind, code, page, minutes }) {
  return { art: 'passwort-vergessen', subject: 'Ihr Code für ein neues Passwort bei SCHÄFER', text: plain([
    helloText(name), '', `Sie haben ein neues Passwort für Ihr ${AREA[kind]} angefordert. Ihr Code:`, '', `    ${code}`, '',
    `Geben Sie ihn im Fenster „Passwort vergessen?“ ein und wählen Sie dort Ihr neues Passwort. Fenster geschlossen? Öffnen Sie ${page} und wählen Sie „Code aus E-Mail eingeben“.`, '',
    `Der Code gilt ${dauer(minutes)}. ${CODE_ONCE} Mit dem neuen Passwort werden alle Geräte abgemeldet.`, '',
    'Sie haben nichts angefordert? Dann ignorieren Sie diese E-Mail – Ihr bisheriges Passwort bleibt gültig.']),
  html: layout({ preheader: `Ihr Code: ${code}`, title: 'Neues Passwort festlegen', code,
    reason: `Sie erhalten diese E-Mail, weil für Ihr ${AREA[kind]} „Passwort vergessen“ gewählt wurde.`,
    body: [hello(name), `Sie haben ein neues Passwort für Ihr ${AREA[kind]} angefordert. Geben Sie diesen Code im Fenster <b>„Passwort vergessen?“</b> ein und wählen Sie dort Ihr neues Passwort.`],
    note: `Der Code gilt <b>${dauer(minutes)}</b>. ${CODE_ONCE} Mit dem neuen Passwort werden alle Geräte abgemeldet.`,
    after: [`Fenster geschlossen? Öffnen Sie ${pageB(page)} und wählen Sie <b>„Code aus E-Mail eingeben“</b>.`,
      'Sie haben nichts angefordert? Dann ignorieren Sie diese E-Mail – Ihr bisheriges Passwort bleibt gültig.'] }) };
}
/** „Passwort vergessen“ für eine Adresse ohne Konto @param {{ kind: 'kunde' | 'staff', page: string }} o */
export function noAccount({ kind, page }) {
  const area = AREA[kind];
  return { art: 'passwort-kein-konto', subject: `Kein ${area} zu Ihrer E-Mail-Adresse`, text: plain([
    helloText(''), '', `für Ihre E-Mail-Adresse wurde ein neues Passwort angefordert. Zu dieser Adresse gibt es bei uns aber kein ${area}.`, '',
    'Vielleicht haben Sie sich mit einer anderen Adresse registriert? Dann fordern Sie den Code bitte für diese Adresse an.', `Neues Konto anlegen: ${page} („${kind === 'kunde' ? 'Konto anlegen' : 'Konto beantragen'}“)`, '',
    'Sie haben nichts angefordert? Dann ignorieren Sie diese E-Mail.']),
  html: layout({ preheader: `Zu dieser Adresse gibt es kein ${area}.`, title: `Kein ${area} gefunden`,
    reason: 'Sie erhalten diese E-Mail, weil für Ihre Adresse „Passwort vergessen“ gewählt wurde.',
    body: [hello(''), `für Ihre E-Mail-Adresse wurde ein neues Passwort angefordert. Zu dieser Adresse gibt es bei uns aber kein ${area}.`,
      'Vielleicht haben Sie sich mit einer anderen Adresse registriert? Dann fordern Sie den Code bitte für diese Adresse an.',
      `Ein neues Konto legen Sie unter ${pageB(page)} an (<b>„${kind === 'kunde' ? 'Konto anlegen' : 'Konto beantragen'}“</b>).`],
    after: ['Sie haben nichts angefordert? Dann ignorieren Sie diese E-Mail.'] }) };
}
/** Sicherheitshinweis nach jeder Passwortänderung @param {{ name: string, kind: 'kunde' | 'staff', when: Date, page: string }} o */
export function passwordChanged({ name, kind, when, page }) {
  const t = when.toLocaleString('de-DE', { timeZone: 'Europe/Berlin', dateStyle: 'long', timeStyle: 'short' }) + ' Uhr';
  return { art: 'passwort-geaendert', subject: 'Ihr Passwort wurde geändert', text: plain([
    helloText(name), '', `das Passwort für Ihr ${AREA[kind]} wurde am ${t} geändert. Alle anderen Geräte wurden abgemeldet.`, '',
    'Das waren Sie? Dann ist alles in Ordnung.', `Das waren nicht Sie? Legen Sie sofort ein neues Passwort fest: ${page} → „Passwort vergessen?“`, 'und informieren Sie Ihre Ansprechperson bei SCHÄFER.']),
  html: layout({ preheader: 'Sicherheitshinweis zu Ihrem Konto.', title: 'Ihr Passwort wurde geändert',
    reason: `Sie erhalten diese E-Mail aus Sicherheitsgründen nach jeder Passwortänderung an Ihrem ${AREA[kind]}.`,
    body: [hello(name), `das Passwort für Ihr ${AREA[kind]} wurde am <b>${esc(t)}</b> geändert. Alle anderen Geräte wurden abgemeldet.`, 'Das waren Sie? Dann ist alles in Ordnung – Sie müssen nichts tun.'],
    warn: `<b>Das waren nicht Sie?</b> Legen Sie sofort ein neues Passwort fest: ${esc(page)} → „Passwort vergessen?“. Informieren Sie bitte auch Ihre Ansprechperson bei SCHÄFER.` }) };
}

/* ---------------------------------------------------------------------
   4. Vom Team ausgelöst
   --------------------------------------------------------------------- */
/** So geht es weiter (Einladung, Passwort vom Team): Seite öffnen, „Code aus E-Mail eingeben“, Passwort wählen
    @param {string} page @param {string} email @param {boolean} html */
const codeSteps = (page, email, html) => html
  ? [`Öffnen Sie ${pageB(page)}.`, 'Wählen Sie <b>„Code aus E-Mail eingeben“</b>.', `Geben Sie Ihre E-Mail-Adresse <b>${esc(email)}</b> und den Code ein und wählen Sie Ihr Passwort.`]
  : [`1. Öffnen Sie ${page}.`, '2. Wählen Sie „Code aus E-Mail eingeben“.', `3. Geben Sie Ihre E-Mail-Adresse ${email} und den Code ein und wählen Sie Ihr Passwort.`];
/** @param {{ name: string, firma: string, code: string, page: string, email: string, days: number, from: string, konfiguration?: string | null }} o */
export function inviteCustomer({ name, firma, code, page, email, days, from, konfiguration = null }) {
  const extra = konfiguration ? ` und Ihnen die Konfiguration ${konfiguration} freigegeben` : '';
  return { art: 'einladung-kunde', subject: konfiguration ? `${from} hat Ihnen eine Konfiguration freigegeben` : 'Ihr Kundenkonto im SCHÄFER Konfigurator', text: plain([
    helloText(name), '', `${from} hat für ${firma} ein Kundenkonto im SCHÄFER Konfigurator eingerichtet${extra}. Ihr Code zum Festlegen des Passworts:`, '', `    ${code}`, '',
    ...codeSteps(page, email, false), '', `Der Code gilt ${dauer(days * 1440)}. ${CODE_ONCE}`]),
  html: layout({ preheader: `Ihr Code: ${code}`, title: 'Willkommen im SCHÄFER Konfigurator', code,
    reason: `Sie erhalten diese E-Mail, weil ${from} Sie in den SCHÄFER Konfigurator eingeladen hat.`,
    body: [hello(name), `${esc(from)} hat für <b>${esc(firma)}</b> ein Kundenkonto im SCHÄFER Konfigurator eingerichtet${konfiguration ? ` und Ihnen die Konfiguration <b>${esc(konfiguration)}</b> freigegeben` : ''}.`,
      'Legen Sie mit diesem Code Ihr Passwort fest. Danach speichern Sie Konfigurationen, bearbeiten sie gemeinsam mit Ihrer Ansprechperson und sehen jederzeit den Stand.'],
    steps: codeSteps(page, email, true), note: `Der Code gilt <b>${dauer(days * 1440)}</b>. ${CODE_ONCE}` }) };
}
/** Vom Team erstellter Code zum Passwort-Neusetzen @param {{ name: string, kind: 'kunde' | 'staff', code: string, page: string, email: string, days: number, from: string }} o */
export function passwordLinkByTeam({ name, kind, code, page, email, days, from }) {
  return { art: 'passwort-link-team', subject: 'Ihr Code für ein neues Passwort bei SCHÄFER', text: plain([
    helloText(name), '', `${from} hat Ihnen einen Code zum Neusetzen Ihres Passworts (${AREA[kind]}) erstellt:`, '', `    ${code}`, '',
    ...codeSteps(page, email, false), '', `Der Code gilt ${dauer(days * 1440)}. ${CODE_ONCE} Ihr bisheriges Passwort gilt, bis Sie ein neues festlegen.`]),
  html: layout({ preheader: `Ihr Code: ${code}`, title: 'Neues Passwort festlegen', code,
    reason: `Sie erhalten diese E-Mail, weil ${from} für Ihr ${AREA[kind]} einen Code zum Passwort-Neusetzen erstellt hat.`,
    body: [hello(name), `${esc(from)} hat Ihnen einen Code zum Neusetzen Ihres Passworts erstellt.`],
    steps: codeSteps(page, email, true),
    note: `Der Code gilt <b>${dauer(days * 1440)}</b>. ${CODE_ONCE} Ihr bisheriges Passwort gilt, bis Sie ein neues festlegen.` }) };
}

/* ---------------------------------------------------------------------
   5. Mitarbeiterkonten
   --------------------------------------------------------------------- */
/** An die Verwaltung @param {{ name: string, email: string, phone: string, page: string }} o */
export function staffWaiting({ name, email, phone, page }) {
  return { art: 'mitarbeiter-wartet', subject: `Neue Registrierung wartet auf Freischaltung: ${name}`, text: plain([
    'Guten Tag,', '', `${name} (${email}${phone ? ', ' + phone : ''}) hat die E-Mail-Adresse bestätigt und wartet auf die Freischaltung für den Mitarbeiterbereich.`, '',
    `Rolle wählen und freischalten: ${page} → „Team & Freischaltung“`, '', 'Unbekannte Person? Dann die Registrierung ablehnen (sperren).']),
  html: layout({ preheader: `${name} wartet auf die Freischaltung.`, title: 'Neue Registrierung im Mitarbeiterbereich',
    reason: 'Sie erhalten diese E-Mail, weil Sie zur Verwaltung des SCHÄFER Konfigurators gehören.',
    body: ['Guten Tag,', `<b>${esc(name)}</b> hat die E-Mail-Adresse bestätigt und wartet auf die Freischaltung für den Mitarbeiterbereich.`],
    note: `E-Mail: ${esc(email)}${phone ? `<br>Telefon: ${esc(phone)}` : ''}`,
    after: [`Rolle wählen und freischalten: ${pageB(page)} → <b>„Team &amp; Freischaltung“</b>.`, 'Unbekannte Person? Dann die Registrierung ablehnen (sperren).'] }) };
}
/** @param {{ name: string, roleName: string, page: string }} o */
export function staffApproved({ name, roleName, page }) {
  return { art: 'mitarbeiter-freigeschaltet', subject: 'Ihr Mitarbeiterkonto ist freigeschaltet', text: plain([
    helloText(name), '', `die Verwaltung hat Ihr Konto für den Mitarbeiterbereich freigeschaltet (Rolle: ${roleName}). Sie können sich jetzt anmelden:`, '', page]),
  html: layout({ preheader: 'Sie können sich jetzt anmelden.', title: 'Ihr Konto ist freigeschaltet',
    reason: 'Sie erhalten diese E-Mail, weil Ihr Mitarbeiterkonto im SCHÄFER Konfigurator freigeschaltet wurde.',
    body: [hello(name), `die Verwaltung hat Ihr Konto für den Mitarbeiterbereich freigeschaltet. Ihre Rolle: <b>${esc(roleName)}</b>.`, `Anmelden: ${pageB(page)}`] }) };
}

/* ---------------------------------------------------------------------
   6. Anfragen aus dem Konfigurator – eine Ausführung oder mehrere aus dem Warenkorb
   --------------------------------------------------------------------- */
/** Tabelle Merkmal → Wert in hinterlegten Kästen (Raumanfragen) @param {Array<[string, string]>} rows */
const factTable = rows => tab(rows.filter(([, v]) => v).map(([k, v], i) => `
        <tr><td valign="top" style="padding:8px 12px 8px 0;${i ? `border-top:1px solid ${C.line};` : ''}${f(13, 20, 400, C.ink3)};width:42%">${esc(k)}</td><td valign="top" style="padding:8px 0;${i ? `border-top:1px solid ${C.line};` : ''}${f(13, 20, 600, C.ink)}">${esc(v)}</td></tr>`).join(''));

/**
 * Eine angefragte Ausführung (ein Vorgang)
 * @typedef {{ nummer: string, produkt: string, titel: string, menge: number, auswahl: Array<[string, string]>, preis: string,
 *   code: [string, string] | null, typ: string, bild: string, hinweis: string }} AnfragePosition
 *   code: Konfigurationscode bzw. Artikelnummer (mit Bezeichnung); typ: Typenschlüssel (intern); bild: Content-ID des eingebetteten Bildes;
 *   hinweis: Angaben nur zu dieser Ausführung (z. B. Sonderausführung)
 */
/** Vorgangsnummern kurz: „K26-00012“ oder „K26-00012 bis K26-00014“ @param {AnfragePosition[]} pos */
const nummernText = pos => (pos.length === 1 ? pos[0].nummer : `${pos[0].nummer} bis ${pos[pos.length - 1].nummer}`);
/** Zubehör-Zeilen aus dem Hinweis einer Position („Zubehör (…):“, dann „3 × Name (Schäfer Shop …)“) @param {string} t
    @returns {Array<[number, string]>} */
const zubehoerAus = t => {
  const zeilen = String(t || '').split('\n'), i = zeilen.findIndex(z => /^Zubehör \(/.test(z.trim())); if (i < 0) return [];
  const out = /** @type {Array<[number, string]>} */ ([]);
  for (const z of zeilen.slice(i + 1)) { const m = /^(\d+) × (.+)$/.exec(z.trim()); if (!m) break; out.push([Number(m[1]), m[2]]); }
  return out;
};
/** Innenausstattung oder Sonderausführung angepasst? (Kopfzeile des Klartexts aus spind-innen.js) */
const angepasst = (/** @type {string} */ t) => /^Innenausstattung und Sonderausführung|^Sonderausführung \(/m.test(String(t || ''));
/** Mehrere Ausführungen: kurze Übersicht oben (Nr., Stückzahl, Titel, Vorgang) – der Überblick vor den Einzelheiten @param {AnfragePosition[]} pos */
const uebersicht = pos => tab(pos.map((x, i) => {
  const linie = i ? `border-top:1px solid ${C.line};` : '';
  return `<tr><td width="34" valign="middle" style="width:34px;padding:10px 0;${linie}"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="${C.brandSoft}" style="background-color:${C.brandSoft};border-radius:12px;width:24px;height:24px;${f(12, 24, 700, C.brandInk)}">${i + 1}</td></tr></table></td>
    <td valign="middle" style="padding:10px 12px 10px 0;${linie}${f(14, 20, 600, C.ink)}">${esc(String(x.menge))} × ${esc(x.titel)}</td>
    <td align="right" valign="middle" style="padding:10px 0;${linie}${f(13, 20, 400, C.ink3)};white-space:nowrap">${esc(x.nummer)}</td></tr>`;
}).join(''), `border:1px solid ${C.line};border-radius:12px;padding:4px 16px`);
/** Zubehör aller Ausführungen zusammen (je Spind × Stückzahl) – für Angebot und Bestellung @param {AnfragePosition[]} pos */
function zubehoerGesamt(pos) {
  const summe = new Map();
  for (const x of pos) for (const [m, name] of zubehoerAus(x.hinweis)) summe.set(name, (summe.get(name) || 0) + m * (Number(x.menge) || 1));
  return [...summe].map(([name, m]) => /** @type {[string, string]} */ ([name, `${m} Stück`]));
}
/** Ausführung als Karte: Bild links, Angaben rechts (Handy: untereinander), Codes und Hinweis darunter
    @param {AnfragePosition} x @param {number} i @param {number} n @param {boolean} intern */
function positionKarte(x, i, n, intern) {
  // Kunde: dazu in einer Zeile, was angepasst ist und welches Zubehör dabei ist (der Vertrieb sieht den vollen Text unten)
  const zub = zubehoerAus(x.hinweis).map(([m, n]) => `${m} × ${n.replace(/ \(Schäfer Shop \d+\)$/, '')}`).join(', ');
  const extra = intern ? [] : [['Anpassungen', angepasst(x.hinweis) ? 'Sonderwunsch (Machbarkeit wird geprüft)' : ''], ['Zubehör', zub]];
  const zeilen = /** @type {Array<[string, string]>} */ ([['Stückzahl', String(x.menge)], ...x.auswahl.slice(0, intern ? 20 : 12), ...extra, ['Preis', x.preis]]).filter(([, v]) => v);
  const liste = tab(zeilen.map(([k, v]) => `<tr><td valign="top" style="padding:3px 12px 3px 0;${f(13, 19, 400, C.ink3)};width:44%">${esc(k)}</td><td valign="top" style="padding:3px 0;${f(13, 19, 600, C.ink)}">${esc(v)}</td></tr>`).join(''));
  const angaben = `${kl(`Position ${i + 1} von ${n} · ${x.nummer}`, C.brandInk)}<div style="margin:0 0 12px;${f(16, 23, 600, C.ink)}">${esc(x.titel)}</div>${liste}`;
  const codes = /** @type {Array<[string, string]>} */ ([...(x.code ? [[x.code[0], x.code[1]]] : []), ...(x.typ ? [[intern ? 'Typenschlüssel (intern)' : 'Typenschlüssel', x.typ]] : [])]);
  const codeZeile = codes.length ? `<tr><td colspan="2" bgcolor="${C.fill}" style="background-color:${C.fill};border-top:1px solid ${C.line};padding:12px 18px">${tab(`<tr>${codes.map(([k, v], j) => `<td class="fakt" valign="top" style="padding:0 ${j < codes.length - 1 ? 16 : 0}px 0 0">${kl(k)}<div style="${f(13, 19, 700, C.ink, MONO)};word-break:break-word">${esc(v)}</div></td>`).join('')}</tr>`)}</td></tr>` : '';
  const hinweis = intern && x.hinweis ? `<tr><td colspan="2" bgcolor="${C.warnSoft}" style="background-color:${C.warnSoft};border-top:1px solid ${C.warnLine};padding:12px 18px">${kl('Zu dieser Ausführung', C.warn)}<div style="${f(13, 20, 400, C.ink)}">${esc(x.hinweis).replace(/\n/g, '<br>')}</div></td></tr>` : '';
  const kopf = x.bild
    ? `<tr><td class="spalte spalte-bild" width="216" valign="top" style="width:216px;padding:16px 0 16px 16px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${C.bild}" align="center" style="background-color:${C.bild};border-radius:8px;padding:8px"><img src="cid:${esc(x.bild)}" width="184" alt="${esc(x.titel)}" style="display:block;width:100%;max-width:184px;height:auto;margin:0 auto;border:0;outline:none;text-decoration:none"></td></tr></table></td><td class="spalte" valign="top" style="padding:16px 18px">${angaben}</td></tr>`
    : `<tr><td colspan="2" valign="top" style="padding:16px 18px">${angaben}</td></tr>`;
  return tab(`${kopf}${codeZeile}${hinweis}`, `border:1px solid ${C.line};border-radius:12px;overflow:hidden;margin:0 0 ${i < n - 1 ? 14 : 0}px`);
}
/** Ausführungen als Text @param {AnfragePosition[]} pos @param {boolean} intern */
const positionenText = (pos, intern) => pos.flatMap((x, i) => [
  ...(pos.length > 1 ? abschnittText(`Position ${i + 1} von ${pos.length}: ${x.titel}`) : abschnittText(`Ihre Ausführung: ${x.titel}`)),
  `Vorgang: ${x.nummer}`, `Produkt: ${x.produkt}`, `Stückzahl: ${x.menge}`, ...x.auswahl.map(([k, v]) => `${k}: ${v}`), `Preis: ${x.preis}`,
  ...(x.code ? [`${x.code[0]}: ${x.code[1]}`] : []), ...(x.typ ? [`Typenschlüssel: ${x.typ}`] : []),
  ...(intern && x.hinweis ? ['', `Zu dieser Ausführung: ${x.hinweis}`] : [])]);

/**
 * Eingangsbestätigung an den Kunden: was angekommen ist, was als Nächstes passiert, Unterlagen im Anhang
 * @param {{ name: string, positionen: AnfragePosition[], kontakt: string, telefon: string, eingang?: Date }} o
 */
export function requestReceived({ name, positionen: pos, kontakt, telefon, eingang = new Date() }) {
  const n = pos.length, eins = pos[0], summe = pos.reduce((a, x) => a + (Number(x.menge) || 1), 0);
  const nummern = nummernText(pos);
  const was = n === 1 ? `Ihre Konfiguration ${B(esc(eins.titel))}` : `Ihre ${B(`${n} Ausführungen`)}`;
  const steps = /** @type {Array<[string, string]>} */ ([['Prüfung', `Wir prüfen ${n === 1 ? 'Ihre Konfiguration' : 'alle Ausführungen'} technisch und klären offene Punkte.`],
    ['Persönlicher Kontakt', `${esc(kontakt)} meldet sich ${B('innerhalb von zwei Werktagen')} bei Ihnen.`],
    ['Verbindliches Angebot', `Sie erhalten Ihr Angebot mit Lieferzeit${n > 1 ? ' für alle Ausführungen' : ''} – auf Wunsch inklusive Montage.`]]);
  return { art: 'anfrage-bestaetigung', subject: n === 1 ? `Ihre Anfrage ${eins.nummer} bei SCHÄFER – ${eins.produkt}` : `Ihre Anfrage bei SCHÄFER – ${n} Ausführungen (${nummern})`,
    text: plain([
      helloText(name), '', `vielen Dank für Ihre Anfrage. ${n === 1 ? `Ihre Konfiguration „${eins.titel}“ ist` : `Ihre ${n} Ausführungen sind`} bei uns eingegangen und ${n === 1 ? 'liegt' : 'liegen'} unserem Vertrieb vor.`, '',
      `${n === 1 ? 'Vorgang' : 'Vorgänge'}: ${nummern}`, `Eingegangen: ${zeitpunkt(eingang)}`, ...(n > 1 ? [`Stückzahl gesamt: ${summe}`] : []),
      ...(n > 1 ? [...abschnittText('Auf einen Blick'), ...pos.map((x, i) => `${i + 1}. ${x.menge} × ${x.titel} (${x.nummer})`)] : []),
      ...positionenText(pos, false),
      ...abschnittText('So geht es weiter'), ...steps.map(([t, s], i) => `${i + 1}. ${t}: ${s.replace(/<[^>]+>/g, '')}`),
      '', `Im Anhang finden Sie ${n === 1 ? 'Ihre Angebotsunterlagen (PDF)' : `die Angebotsunterlagen je Ausführung (${n} PDF-Dateien)`} mit allen Details.`, `Fragen vorab? Beratung: ${telefon}`]),
    html: rahmen({ preheader: `${n === 1 ? `Vorgang ${eins.nummer}` : `${n} Ausführungen`}: Ihre Anfrage liegt unserem Vertrieb vor.`, oberzeile: n === 1 ? `Anfrage ${eins.nummer}` : `Anfrage · ${n} Ausführungen`,
      title: 'Vielen Dank für Ihre Anfrage', telefon,
      reason: 'Sie erhalten diese E-Mail, weil Sie im SCHÄFER Konfigurator eine Anfrage gesendet haben.',
      bild: n === 1 ? eins.bild : '', bildText: eins.titel,
      einleitung: [hello(name), `${was} ${n === 1 ? 'ist' : 'sind'} bei uns eingegangen und ${n === 1 ? 'liegt' : 'liegen'} unserem Vertrieb vor. Alle Einzelheiten finden Sie in den Angebotsunterlagen im Anhang.`],
      abschnitte: [
        zeile(eckdaten([[n === 1 ? 'Vorgang' : 'Vorgänge', nummern], ['Eingegangen', zeitpunkt(eingang)], ['Stückzahl', n === 1 ? String(summe) : `${summe} gesamt`]]), { oben: 14 }),
        n === 1
          ? zeile(h2('Ihre Ausführung') + werte([['Produkt', eins.produkt], ['Stückzahl', String(eins.menge)], ...eins.auswahl.slice(0, 12),
            ['Anpassungen', angepasst(eins.hinweis) ? 'Sonderwunsch (Machbarkeit wird geprüft)' : ''],
            ['Zubehör', zubehoerAus(eins.hinweis).map(([m, n2]) => `${m} × ${n2.replace(/ \(Schäfer Shop \d+\)$/, '')}`).join(', ')], ['Preis', eins.preis]]), { oben: 30 })
            + (eins.code || eins.typ ? zeile(codeBox([...(eins.code ? [/** @type {[string, string, string]} */ ([eins.code[0], eins.code[1], eins.code[0] === 'Konfigurationscode' ? 'Damit öffnen Sie diese Ausführung jederzeit wieder im Konfigurator („Code eingeben“).' : ''])] : []), ['Typenschlüssel', eins.typ]]), { oben: 20 }) : '')
          : zeile(h2(`Ihre ${n} Ausführungen auf einen Blick`) + uebersicht(pos), { oben: 30 })
            + zeile(h2('Einzelheiten') + pos.map((x, i) => positionKarte(x, i, n, false)).join(''), { oben: 30 })
            + zeile(`<p style="margin:0;${f(13, 20, 400, C.ink3)}">Mit dem Konfigurationscode öffnen Sie jede Ausführung jederzeit wieder im Konfigurator („Code eingeben“).</p>`, { oben: 12 }),
        zeile(h2('So geht es weiter') + ablauf(steps), { oben: 34 }),
        zeile(h2('Im Anhang') + anhaenge(n === 1 ? [['PDF', 'Angebotsunterlagen mit Bildern und allen Einzelheiten Ihrer Ausführung']] : pos.map(x => /** @type {[string, string]} */ (['PDF', `Angebotsunterlagen ${x.nummer} – ${x.titel}`]))), { oben: 34 }),
        zeile(kasten(`<div style="${f(15, 23)}">Fragen vorab? Unsere Beratung erreichen Sie unter ${B(`<span style="white-space:nowrap">${esc(telefon)}</span>`)}.</div>`, { bg: C.brandSoft, linie: C.brandLine }), { oben: 30 }),
      ] }) };
}
/**
 * Neue Anfrage an den Vertrieb: Kontakt, Ausführungen mit Typenschlüssel, Unterlagen (PDF + Excel je Ausführung) im Anhang
 * @param {{ positionen: AnfragePosition[], kontakt: Array<[string, string]>, kommentar?: string, page: string, eingang?: Date }} o
 *   kommentar: gemeinsame Nachricht zum Warenkorb; bei einer Ausführung steht die Nachricht als hinweis an der Position
 */
export function requestToSales({ positionen: pos, kontakt, kommentar = '', page, eingang = new Date() }) {
  const n = pos.length, eins = pos[0], summe = pos.reduce((a, x) => a + (Number(x.menge) || 1), 0);
  const firma = (kontakt.find(([k]) => k === 'Firma') || [])[1] || (kontakt.find(([k]) => k === 'Name') || [])[1] || 'Neuer Kontakt';
  const nummern = nummernText(pos);
  const nachricht = n === 1 ? eins.hinweis : kommentar;
  const gesamt = n > 1 ? zubehoerGesamt(pos) : [];
  return { art: 'anfrage-vertrieb', subject: n === 1 ? `Neue Anfrage ${eins.nummer}: ${eins.produkt} – ${firma}` : `Neue Anfrage ${nummern}: ${n} Ausführungen – ${firma}`,
    text: plain([
      'Guten Tag,', '', `über den Konfigurator ist eine neue Anfrage eingegangen (${n === 1 ? `Vorgang ${nummern}` : `${n} Ausführungen, Vorgänge ${nummern}`}). Bitte innerhalb von zwei Werktagen Kontakt aufnehmen.`, '',
      `Eingegangen: ${zeitpunkt(eingang)}`, `Stückzahl gesamt: ${summe}`,
      ...abschnittText('Kontakt'), ...kontakt.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`),
      ...(nachricht ? [...abschnittText('Nachricht des Kunden'), nachricht] : []),
      ...(n > 1 ? [...abschnittText('Auf einen Blick'), ...pos.map((x, i) => `${i + 1}. ${x.menge} × ${x.titel} (${x.nummer})`)] : []),
      ...(gesamt.length ? [...abschnittText('Zubehör gesamt (je Spind × Stückzahl)'), ...gesamt.map(([k, v]) => `${v}: ${k}`)] : []),
      ...positionenText(n === 1 ? [{ ...eins, hinweis: '' }] : pos, true), '',
      `Bearbeiten: ${page} → „Konfigurationen“ (${n === 1 ? 'Vorgang' : 'Vorgänge'} ${nummern}). Unterlagen (PDF, Excel${n > 1 ? ' je Ausführung' : ''}) im Anhang.`]),
    html: rahmen({ preheader: n === 1 ? `${firma} – ${eins.menge} × ${eins.titel}${eins.typ ? ` (${eins.typ})` : ''}` : `${firma} – ${n} Ausführungen, ${summe} Stück`,
      oberzeile: n === 1 ? `Neue Anfrage ${eins.nummer}` : `Neue Anfrage · ${n} Ausführungen`, title: firma,
      reason: 'Sie erhalten diese E-Mail, weil dieses Postfach im Mitarbeiterbereich für neue Anfragen eingetragen ist.',
      antwort: 'Mit „Antworten“ schreiben Sie direkt an den anfragenden Kunden.',
      bild: n === 1 ? eins.bild : '', bildText: eins.titel,
      einleitung: [`${B(n === 1 ? `${esc(String(eins.menge))} × ${esc(eins.titel)}` : `${n} Ausführungen, ${summe} Stück`)} – bitte ${B('innerhalb von zwei Werktagen')} Kontakt aufnehmen; diese Zusage steht in der Eingangsbestätigung an den Kunden.`],
      abschnitte: [
        zeile(eckdaten([[n === 1 ? 'Vorgang' : 'Vorgänge', nummern], ['Eingegangen', zeitpunkt(eingang)], ['Stückzahl', String(summe)]]), { oben: 14 }),
        nachricht ? zeile(kasten(`${kl('Nachricht des Kunden', C.warn)}<div style="${f(15, 23, 400, C.ink)}">${esc(nachricht).replace(/\n/g, '<br>')}</div>`, { bg: C.warnSoft, linie: C.warnLine }), { oben: 20 }) : '',
        zeile(h2('Kontakt') + werte(kontakt), { oben: 30 }),
        n === 1
          ? (eins.typ || eins.code ? zeile(codeBox([['Typenschlüssel (intern)', eins.typ, 'Produkt und Ausführung in einer Zeile'], ...(eins.code ? [/** @type {[string, string, string]} */ ([`${eins.code[0]} (Kunde)`, eins.code[1], ''])] : [])]), { oben: 30 }) : '')
            + zeile(h2('Ausführung') + werte([['Produkt', eins.produkt], ['Stückzahl', String(eins.menge)], ...eins.auswahl, ['Preis', eins.preis]]), { oben: 30 })
          : zeile(h2(`${n} Ausführungen auf einen Blick`) + uebersicht(pos), { oben: 30 })
            + (gesamt.length ? zeile(h2('Zubehör gesamt') + werte(gesamt) + `<p style="margin:8px 0 0;${f(12, 18, 400, C.ink3)}">Summe über alle Ausführungen (je Spind × Stückzahl), bitte mit anbieten.</p>`, { oben: 30 }) : '')
            + zeile(h2('Einzelheiten') + pos.map((x, i) => positionKarte(x, i, n, true)).join(''), { oben: 30 }),
        zeile(h2('Im Anhang') + anhaenge(n === 1 ? [['PDF', 'Angebotsunterlagen'], ['XLSX', 'Stückliste mit Merkmalen']] : [['PDF', `Angebotsunterlagen je Ausführung (${n} Dateien)`], ['XLSX', `Stückliste mit Merkmalen je Ausführung (${n} Dateien)`]]), { oben: 34 }),
        zeile(kasten(`<div style="${f(14, 22)}">Bearbeiten: ${pageB(page)} → ${B('„Konfigurationen“')}, ${n === 1 ? 'Vorgang' : 'Vorgänge'} ${B(esc(nummern))}.</div>`), { oben: 26 }),
      ] }) };
}

/* ---------------------------------------------------------------------
   7. Raumanfragen aus dem Raumplaner (/raum): ein Raum, je Spindart ein Vorgang (server/lib/raum-anfrage.js)
   --------------------------------------------------------------------- */
/**
 * Eingangsbestätigung an den Kunden
 * @param {{ name: string, projekt: string, variante: string, vorgaenge: string[], zeilen: Array<[string, string]>, summe: Array<[string, string]>, kontakt: string, telefon: string, page: string }} o
 */
export function roomRequestReceived({ name, projekt, variante, vorgaenge, zeilen, summe, kontakt, telefon, page }) {
  const rows = [['Raumplanung', projekt], ['Variante', variante], ['Vorgänge', vorgaenge.join(', ')], ...zeilen, ...summe];
  return { art: 'raum-anfrage-bestaetigung', subject: `Ihre Raumanfrage bei SCHÄFER – ${projekt}`, text: plain([
    helloText(name), '', `vielen Dank für Ihre Anfrage. Ihre Raumplanung „${projekt}“ (${variante}) ist bei uns eingegangen und liegt unserem Vertrieb vor.`, '',
    ...rows.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`), '',
    'So geht es weiter:', '1. Wir prüfen die Aufstellung und die Maße.', `2. ${kontakt} meldet sich innerhalb von zwei Werktagen bei Ihnen.`, '3. Sie erhalten ein verbindliches Angebot für alle Spinde – auf Wunsch inklusive Aufmaß vor Ort und Montage.', '',
    page ? `Ihre Raumplanung finden Sie jederzeit unter ${page} → „Projekte“.` : null, 'Im Anhang finden Sie die Angebotsunterlagen je Spindart (PDF).', `Fragen vorab? Beratung: ${telefon}`]),
  html: layout({ preheader: `${vorgaenge.length} Vorgänge zu Ihrer Raumplanung liegen unserem Vertrieb vor.`, title: 'Vielen Dank – Ihre Raumanfrage ist eingegangen',
    reason: 'Sie erhalten diese E-Mail, weil Sie im SCHÄFER Raumplaner eine Anfrage gesendet haben.',
    body: [hello(name), `Ihre Raumplanung <b>„${esc(projekt)}“</b> (${esc(variante)}) ist bei uns eingegangen und liegt unserem Vertrieb vor. Die Angebotsunterlagen je Spindart finden Sie als PDF im Anhang.`, `<b style="color:${C.ink}">So geht es weiter</b>`],
    steps: ['Wir prüfen die Aufstellung und die Maße.', `${esc(kontakt)} meldet sich <b>innerhalb von zwei Werktagen</b> bei Ihnen.`, 'Sie erhalten ein verbindliches Angebot für alle Spinde – auf Wunsch inklusive Aufmaß vor Ort und Montage.'],
    note: factTable(rows),
    after: [...(page ? [`Ihre Raumplanung finden Sie jederzeit unter ${pageB(page)} → <b>„Projekte“</b>.`] : []), `Fragen vorab? Unsere Beratung erreichen Sie unter <b style="color:${C.ink};white-space:nowrap">${esc(telefon)}</b>.`] }) };
}
/**
 * Neue Raumanfrage an den Vertrieb
 * @param {{ projekt: string, variante: string, vorgaenge: string[], kontakt: Array<[string, string]>, zeilen: Array<[string, string]>, summe: Array<[string, string]>, kommentar: string, page: string, hinweise: string[] }} o
 */
export function roomRequestToSales({ projekt, variante, vorgaenge, kontakt, zeilen, summe, kommentar, page, hinweise }) {
  const firma = (kontakt.find(([k]) => k === 'Firma') || [])[1] || (kontakt.find(([k]) => k === 'Name') || [])[1] || 'Neuer Kontakt';
  const prueft = hinweise.length ? `Die Prüfung im Raumplaner meldet ${hinweise.length} offene Punkt${hinweise.length > 1 ? 'e' : ''}: ${hinweise.slice(0, 5).join(' · ')}` : '';
  return { art: 'raum-anfrage-vertrieb', subject: `Neue Raumanfrage: ${projekt} – ${firma}`, text: plain([
    'Guten Tag,', '', `über den Raumplaner ist eine neue Raumanfrage eingegangen (Vorgänge ${vorgaenge.join(', ')}).`, '', ...kontakt.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`), '',
    `Raumplanung: ${projekt}`, `Variante: ${variante}`, ...zeilen.map(([k, v]) => `${k}: ${v}`), ...summe.map(([k, v]) => `${k}: ${v}`), '',
    prueft || null, kommentar ? `Nachricht des Kunden: ${kommentar}` : null, '',
    `Raumplan ansehen: ${page} → „Projekte“ → „${projekt}“. Vorgänge bearbeiten: Mitarbeiterbereich → „Konfigurationen“. Unterlagen je Spindart (PDF) im Anhang.`]),
  html: layout({ preheader: `${firma} – ${projekt}`, title: 'Neue Raumanfrage',
    reason: 'Sie erhalten diese E-Mail, weil dieses Postfach im Mitarbeiterbereich für neue Anfragen eingetragen ist.',
    antwort: 'Mit „Antworten“ schreiben Sie direkt an den anfragenden Kunden.',
    body: ['Guten Tag,', `über den Raumplaner ist eine neue Raumanfrage eingegangen. Je Spindart wurde ein Vorgang angelegt. Bitte innerhalb von zwei Werktagen Kontakt aufnehmen – der Kunde hat diese Zusage erhalten.`],
    note: factTable([...kontakt, ['Raumplanung', projekt], ['Variante', variante], ['Vorgänge', vorgaenge.join(', ')], ...zeilen, ...summe]),
    warn: [prueft ? esc(prueft) : '', kommentar ? `<b>Nachricht des Kunden:</b><br>${esc(kommentar)}` : ''].filter(Boolean).join('<br><br>'),
    after: [`Raumplan ansehen: ${pageB(page)} → <b>„Projekte“</b> → <b>„${esc(projekt)}“</b>. Vorgänge bearbeiten im Mitarbeiterbereich unter <b>„Konfigurationen“</b>. Unterlagen je Spindart (PDF) hängen an.`] }) };
}
