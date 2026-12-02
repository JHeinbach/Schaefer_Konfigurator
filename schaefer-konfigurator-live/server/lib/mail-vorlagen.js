/* =====================================================================
   SCHÄFER Konfigurator Live – E-Mail-Vorlagen
   ---------------------------------------------------------------------
   Inhalt
     1. Grundgerüst: HTML für alle gängigen Mailprogramme (Tabellen, Inline-Stile, heller Hintergrund,
        großer 6-stelliger Code, Seite als Text) + reiner Text als Alternative
     2. Konto anlegen: Code zur Bestätigung (Kunde, Mitarbeiter), „Es gibt schon ein Konto“
     3. Passwort: vergessen (Code), kein Konto zu dieser Adresse, Passwort wurde geändert
     4. Vom Team ausgelöst: Einladung (Kunde), Code zum Passwort-Neusetzen
     5. Mitarbeiterkonten: neue Registrierung wartet (an die Verwaltung), Konto freigeschaltet
     6. Anfragen aus dem Konfigurator: Eingangsbestätigung an den Kunden, neue Anfrage an den Vertrieb
        (Angebotsunterlagen als PDF im Anhang, siehe server/lib/anfrage-mails.js)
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
const C = { brand: '#009FE3', brandInk: '#0079AD', ink: '#1D1D1B', ink2: '#4A4D52', ink3: '#6B6F75', line: '#E6E7EA', bg: '#F6F7F8', fill: '#F6F7F8', warnSoft: '#FBF1DE', warn: '#9A6412' };
// Hausschrift Open Sans, wo installiert; E-Mail-Programme laden keine Webschriften – dann die Systemschrift
const FONT = "'Open Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
/** HTML maskieren @param {unknown} s */
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
const p = html => `<p style="margin:0 0 16px;font:15px/1.6 ${FONT};color:${C.ink2}">${html}</p>`;
const hello = name => (name ? `Guten Tag ${esc(name)},` : 'Guten Tag,');
const helloText = name => (name ? `Guten Tag ${name},` : 'Guten Tag,');
// Gültigkeit in Worten: bis 1 Tag in Stunden („24 Stunden“ statt „1 Tag“), darüber in Tagen
const dauer = min => (min > 1440 && min % 1440 === 0 ? `${min / 1440} Tage` : min % 60 === 0 ? `${min / 60} ${min === 60 ? 'Stunde' : 'Stunden'}` : `${min} Minuten`);

/**
 * @param {{ preheader: string, title: string, body: string[], code?: string, steps?: string[], note?: string,
 *   warn?: string, after?: string[], reason: string }} o body/after/steps: fertige HTML-Absätze (Werte schon maskiert)
 */
function layout(o) {
  // Code groß und gut lesbar; per Doppelklick markierbar (ein Wort, keine Leerzeichen)
  const code = o.code ? `
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 22px"><tr>
        <td style="border:2px solid ${C.brand};border-radius:12px;padding:14px 26px;background:#ffffff">
          <div style="font:600 12px/1.2 ${FONT};letter-spacing:.06em;text-transform:uppercase;color:${C.ink3};margin-bottom:6px">Ihr Code</div>
          <div style="font:700 34px/1.1 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace;letter-spacing:.22em;color:${C.ink}">${esc(o.code)}</div>
        </td></tr></table>` : '';
  const steps = o.steps && o.steps.length ? `
      <ol style="margin:0 0 20px;padding-left:22px;font:15px/1.6 ${FONT};color:${C.ink2}">${o.steps.map(x => `<li style="margin:0 0 4px">${x}</li>`).join('')}</ol>` : '';
  const note = o.note ? `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 20px"><tr>
        <td style="background:${C.fill};border-radius:10px;padding:14px 16px;font:14px/1.5 ${FONT};color:${C.ink2}">${o.note}</td></tr></table>` : '';
  const warn = o.warn ? `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 20px"><tr>
        <td style="background:${C.warnSoft};border-radius:10px;padding:14px 16px;font:14px/1.5 ${FONT};color:${C.warn}">${o.warn}</td></tr></table>` : '';
  return `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${esc(o.title)}</title></head>
<body style="margin:0;padding:0;background:${C.bg};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${C.bg}">${esc(o.preheader)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.bg}" style="background:${C.bg}"><tr><td align="center" style="padding:32px 16px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px">
    <tr><td style="padding:0 4px 18px">
      <img src="cid:${MAIL_LOGO_CID}" width="222" height="44" alt="SCHÄFER Betriebseinrichtungen" style="display:inline-block;vertical-align:middle;border:0;outline:none;text-decoration:none;height:44px;width:222px;font:800 22px/1 ${FONT};letter-spacing:.06em;color:${C.brand}">
      <span style="font:500 13px/1 ${FONT};letter-spacing:.04em;color:${C.ink3};margin-left:14px;padding-left:14px;border-left:1px solid ${C.line};vertical-align:middle">Konfigurator</span>
    </td></tr>
    <tr><td bgcolor="#ffffff" style="background:#ffffff;border:1px solid ${C.line};border-radius:14px;border-top:4px solid ${C.brand};padding:32px 32px 12px">
      <h1 style="margin:0 0 18px;font:700 22px/1.3 ${FONT};color:${C.ink}">${esc(o.title)}</h1>
      ${o.body.map(p).join('\n      ')}
      ${o.bild ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 20px"><tr><td bgcolor="#F5F5F5" style="background:#F5F5F5;border-radius:10px;padding:8px;text-align:center"><img src="cid:${esc(o.bild)}" width="480" alt="${esc(o.bildText || 'Ihre Konfiguration')}" style="display:block;width:100%;max-width:480px;height:auto;margin:0 auto;border:0;outline:none;text-decoration:none"></td></tr></table>` : ''}
      ${code}${steps}${note}${warn}
      ${(o.after || []).map(p).join('\n      ')}
    </td></tr>
    <tr><td style="padding:20px 8px 0;font:12px/1.6 ${FONT};color:${C.ink3}">
      ${esc(o.reason)}<br>${o.antwort ? esc(o.antwort) : 'Diese E-Mail wurde automatisch versendet. Bitte antworten Sie nicht darauf.'}<br>
      <span style="color:${C.ink2}">SCHÄFER Konfigurator</span>
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;
}
/** Reiner Text: gleiche Aussagen, Code und Seite ausgeschrieben @param {string[]} lines */
const plain = lines => lines.filter(l => l !== null).join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n\n-- \nSCHÄFER Konfigurator · automatisch versendet, bitte nicht antworten\n';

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
   6. Anfragen aus dem Konfigurator
   --------------------------------------------------------------------- */
/** Tabelle Merkmal → Wert für E-Mails (Werte maskiert) @param {Array<[string, string]>} rows */
const factTable = rows => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 20px;border-collapse:collapse">${rows.filter(([, v]) => v).map(([k, v]) => `
        <tr><td style="padding:8px 0;border-bottom:1px solid ${C.line};font:13px/1.5 ${FONT};color:${C.ink3};width:42%">${esc(k)}</td><td style="padding:8px 0;border-bottom:1px solid ${C.line};font:600 13px/1.5 ${FONT};color:${C.ink}">${esc(v)}</td></tr>`).join('')}</table>`;
/* Bausteine der Anfrage-E-Mails: Bild über die volle Breite, Eckdaten, Auswahl, Kontakt, Ablauf (nur Tabellen und Inline-Stile) */
const MONO = "'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace";
const PAD = 'padding-left:40px;padding-right:40px';
/** @param {string} inhalt @param {{ oben?: number, unten?: number, bg?: string }} [o] */
const zeile = (inhalt, { oben = 0, unten = 0, bg = '#ffffff' } = {}) => `<tr><td class="rand" bgcolor="${bg}" style="background:${bg};${PAD};padding-top:${oben}px;padding-bottom:${unten}px">${inhalt}</td></tr>`;
const tab = (/** @type {string} */ inhalt, stil = '') => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;${stil}">${inhalt}</table>`;
const kl = (/** @type {string} */ t, farbe = C.ink3) => `<div style="font:600 11px/1.3 ${FONT};letter-spacing:.07em;text-transform:uppercase;color:${farbe};margin:0 0 6px">${esc(t)}</div>`;
const h2 = (/** @type {string} */ t) => `<div style="font:400 20px/1.3 ${FONT};color:${C.ink};margin:0 0 12px">${esc(t)}</div>`;
/** Merkmal links, Wert rechts, feine Linien @param {Array<[string, string]>} rows */
const werte = rows => tab(rows.filter(([, v]) => v).map(([k, v], i) => `<tr><td valign="top" style="padding:11px 12px 11px 0;${i ? '' : `border-top:1px solid ${C.line};`}border-bottom:1px solid ${C.line};font:14px/1.45 ${FONT};color:${C.ink3}">${esc(k)}</td><td align="right" valign="top" style="padding:11px 0;${i ? '' : `border-top:1px solid ${C.line};`}border-bottom:1px solid ${C.line};font:600 14px/1.45 ${FONT};color:${C.ink}">${esc(v)}</td></tr>`).join(''));
/** Code gut lesbar und per Doppelklick markierbar @param {Array<[string, string, string?]>} codes */
const codeBox = codes => tab(codes.filter(([, v]) => v).map(([k, v, hinweis], i) => `<tr><td bgcolor="${C.fill}" style="background:${C.fill};padding:16px 20px;${i ? 'border-top:1px solid #ffffff;' : ''}border-radius:${codes.length === 1 ? '10px' : i ? '0 0 10px 10px' : '10px 10px 0 0'}">${kl(k)}<div style="font:700 17px/1.4 ${MONO};letter-spacing:.02em;color:${C.ink};word-break:break-word">${esc(v)}</div>${hinweis ? `<div style="font:13px/1.5 ${FONT};color:${C.ink3};margin-top:4px">${esc(hinweis)}</div>` : ''}</td></tr>`).join(''));
/** @param {Array<[string, string]>} steps Titel, fertiges HTML */
const ablauf = steps => tab(steps.map(([t, s], i) => `<tr><td width="44" valign="top" style="padding:0 0 ${i < steps.length - 1 ? 18 : 0}px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="30" height="30" align="center" valign="middle" bgcolor="${C.brand}" style="width:30px;height:30px;border-radius:15px;background:${C.brand};font:600 14px/30px ${FONT};color:#ffffff">${i + 1}</td></tr></table></td><td valign="top" style="padding:3px 0 ${i < steps.length - 1 ? 18 : 0}px"><div style="font:600 15px/1.45 ${FONT};color:${C.ink}">${esc(t)}</div><div style="font:14px/1.55 ${FONT};color:${C.ink2}">${s}</div></td></tr>`).join(''));
/** @param {Array<[string, string]>} anhang Dateiart, Beschreibung */
const anhaenge = anhang => tab(anhang.map(([art, text]) => `<tr><td width="58" valign="middle" style="padding:6px 0"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="#EAF6FD" style="background:#EAF6FD;border-radius:6px;padding:7px 9px;font:700 11px/1 ${FONT};letter-spacing:.04em;color:${C.brandInk}">${esc(art)}</td></tr></table></td><td valign="middle" style="padding:6px 0;font:14px/1.5 ${FONT};color:${C.ink2}">${esc(text)}</td></tr>`).join(''));

/**
 * Anfrage-E-Mail: Logo, Bild der Konfiguration über die volle Breite, darunter die Abschnitte (fertige Tabellenzeilen aus zeile())
 * @param {{ preheader: string, title: string, oberzeile: string, einleitung: string[], bild?: string, bildText?: string, abschnitte: string[], reason: string, antwort?: string, telefon?: string }} o
 */
function anfrageLayout(o) {
  return `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${esc(o.title)}</title>
<style>@media (max-width:600px){.rand{padding-left:22px!important;padding-right:22px!important}.titel{font-size:25px!important}.aussen{padding:0!important}.karte{border-radius:0!important}}</style></head>
<body style="margin:0;padding:0;background:#EEF0F2;-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#EEF0F2">${esc(o.preheader)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#EEF0F2" style="background:#EEF0F2"><tr><td class="aussen" align="center" style="padding:32px 16px">
  <table class="karte" role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="max-width:640px;background:#ffffff;border-radius:14px;overflow:hidden">
    ${zeile(tab(`<tr><td valign="middle"><img src="cid:${MAIL_LOGO_CID}" width="190" height="38" alt="SCHÄFER Betriebseinrichtungen" style="display:block;border:0;outline:none;text-decoration:none;width:190px;height:38px;font:800 20px/1 ${FONT};color:${C.brand}"></td><td align="right" valign="middle" style="font:600 11px/1.3 ${FONT};letter-spacing:.07em;text-transform:uppercase;color:${C.ink3}">Konfigurator</td></tr>`), { oben: 24, unten: 22 })}
    ${o.bild ? `<tr><td bgcolor="#F4F5F6" align="center" style="background:#F4F5F6;padding:16px 0"><img src="cid:${esc(o.bild)}" width="520" alt="${esc(o.bildText || 'Ihre Konfiguration')}" style="display:block;width:100%;max-width:520px;height:auto;margin:0 auto;border:0;outline:none;text-decoration:none"></td></tr>` : `<tr><td style="height:4px;line-height:4px;font-size:0;background:${C.brand}" bgcolor="${C.brand}">&nbsp;</td></tr>`}
    ${zeile(`${kl(o.oberzeile, C.brandInk)}<h1 class="titel" style="margin:0 0 16px;font:300 29px/1.25 ${FONT};color:${C.ink}">${esc(o.title)}</h1>${o.einleitung.map(x => `<p style="margin:0 0 12px;font:15px/1.65 ${FONT};color:${C.ink2}">${x}</p>`).join('')}`, { oben: 34, unten: 12 })}
    ${o.abschnitte.filter(Boolean).join('\n    ')}
    ${zeile('', { unten: 34 })}
    <tr><td class="rand" bgcolor="#F8F9FA" style="background:#F8F9FA;border-top:1px solid ${C.line};${PAD};padding-top:22px;padding-bottom:24px;font:12px/1.65 ${FONT};color:${C.ink3}">
      <b style="color:${C.ink2}">SCHÄFER Betriebseinrichtungen</b>${o.telefon ? ` · Beratung <span style="white-space:nowrap">${esc(o.telefon)}</span>` : ''}<br>${esc(o.reason)}${o.antwort ? ` ${esc(o.antwort)}` : ' Diese E-Mail wurde automatisch versendet. Bitte antworten Sie nicht darauf.'}
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;
}

/**
 * Eingangsbestätigung an den Kunden: was angekommen ist, was als Nächstes passiert, Unterlagen im Anhang
 * Optional: code (Konfigurationscode bzw. Artikelnummer, mit Bezeichnung), typ (Typenschlüssel) und bild (Content-ID des eingebetteten Bildes)
 * @param {{ name: string, nummer: string, produkt: string, titel: string, menge: number, auswahl: Array<[string, string]>, preis: string, kontakt: string, telefon: string, code?: [string, string] | null, typ?: string, bild?: string }} o
 */
export function requestReceived({ name, nummer, produkt, titel, menge, auswahl, preis, kontakt, telefon, code = null, typ = '', bild = '' }) {
  /** @type {Array<[string, string]>} */
  const rows = [['Vorgang', nummer], ['Produkt', produkt], ['Bezeichnung', titel !== produkt ? titel : ''], ...(code ? [code] : []), ['Stückzahl', String(menge || 1)], ...auswahl.slice(0, 12), ['Preis', preis], ['Typenschlüssel', typ]];
  return { art: 'anfrage-bestaetigung', subject: `Ihre Anfrage ${nummer} bei SCHÄFER – ${produkt}`, text: plain([
    helloText(name), '', `vielen Dank für Ihre Anfrage. Ihre Konfiguration „${titel}“ ist bei uns eingegangen und liegt unserem Vertrieb vor.`, '',
    ...rows.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`), '',
    'So geht es weiter:', '1. Wir prüfen Ihre Konfiguration technisch.', `2. ${kontakt} meldet sich innerhalb von zwei Werktagen bei Ihnen.`, '3. Sie erhalten ein verbindliches Angebot mit Lieferzeit – auf Wunsch inklusive Montage.', '',
    'Im Anhang finden Sie Ihre Angebotsunterlagen (PDF) mit allen Details.', `Fragen vorab? Beratung: ${telefon}`]),
  html: anfrageLayout({ preheader: `Vorgang ${nummer}: Ihre Konfiguration liegt unserem Vertrieb vor.`, oberzeile: `Anfrage ${nummer}`, title: 'Vielen Dank für Ihre Anfrage',
    reason: 'Sie erhalten diese E-Mail, weil Sie im SCHÄFER Konfigurator eine Anfrage gesendet haben.', telefon,
    bild, bildText: titel,
    einleitung: [hello(name), `Ihre Konfiguration <b style="color:${C.ink}">${esc(titel)}</b> ist bei uns eingegangen und liegt unserem Vertrieb vor. Alle Einzelheiten finden Sie in den Angebotsunterlagen im Anhang.`],
    abschnitte: [
      zeile(h2('Ihre Ausführung') + werte([['Produkt', produkt], ['Stückzahl', String(menge || 1)], ...auswahl.slice(0, 12), ['Preis', preis]]), { oben: 14 }),
      code ? zeile(codeBox([[code[0], code[1], code[0] === 'Konfigurationscode' ? 'Damit öffnen Sie diese Ausführung jederzeit wieder im Konfigurator („Code eingeben“).' : ''], ...(typ ? [/** @type {[string, string]} */ (['Typenschlüssel', typ])] : [])]), { oben: 24 }) : typ ? zeile(codeBox([['Typenschlüssel', typ]]), { oben: 24 }) : '',
      zeile(h2('So geht es weiter') + ablauf([['Prüfung', 'Wir prüfen Ihre Konfiguration technisch und klären offene Punkte.'], ['Persönlicher Kontakt', `${esc(kontakt)} meldet sich <b style="color:${C.ink}">innerhalb von zwei Werktagen</b> bei Ihnen.`], ['Verbindliches Angebot', 'Sie erhalten Ihr Angebot mit Lieferzeit – auf Wunsch inklusive Montage.']]), { oben: 34 }),
      zeile(h2('Im Anhang') + anhaenge([['PDF', 'Angebotsunterlagen mit Bildern und allen Einzelheiten Ihrer Ausführung']]), { oben: 34 }),
      zeile(tab(`<tr><td bgcolor="#EAF6FD" style="background:#EAF6FD;border-radius:10px;padding:18px 20px;font:15px/1.55 ${FONT};color:${C.ink2}">Fragen vorab? Unsere Beratung erreichen Sie unter <b style="color:${C.ink};white-space:nowrap">${esc(telefon)}</b>.</td></tr>`), { oben: 28 }),
    ] }) };
}
/**
 * Neue Anfrage an den Vertrieb: Kontakt, Typenschlüssel und Konfiguration, Unterlagen (PDF + Excel) im Anhang
 * @param {{ nummer: string, produkt: string, titel: string, menge: number, kontakt: Array<[string, string]>, auswahl: Array<[string, string]>, preis: string, kommentar: string, page: string, code?: [string, string] | null, typ?: string, bild?: string }} o
 */
export function requestToSales({ nummer, produkt, titel, menge, kontakt, auswahl, preis, kommentar, page, code = null, typ = '', bild = '' }) {
  const firma = (kontakt.find(([k]) => k === 'Firma') || [])[1] || (kontakt.find(([k]) => k === 'Name') || [])[1] || 'Neuer Kontakt';
  return { art: 'anfrage-vertrieb', subject: `Neue Anfrage ${nummer}: ${produkt} – ${firma}`, text: plain([
    'Guten Tag,', '', `über den Konfigurator ist eine neue Anfrage eingegangen (${nummer}).`, '', ...kontakt.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`), '',
    typ ? `Typenschlüssel: ${typ}` : null, ...(code ? [`${code[0]}: ${code[1]}`] : []), `Produkt: ${produkt}`, `Bezeichnung: ${titel}`, `Stückzahl: ${menge || 1}`, `Preis: ${preis}`, ...auswahl.map(([k, v]) => `${k}: ${v}`), '',
    kommentar ? `Nachricht des Kunden: ${kommentar}` : null, '', `Bearbeiten: ${page} → „Konfigurationen“ (Vorgang ${nummer}). Unterlagen (PDF, Excel) im Anhang.`]),
  html: anfrageLayout({ preheader: `${firma} – ${menge || 1} × ${titel}${typ ? ` (${typ})` : ''}`, oberzeile: `Neue Anfrage ${nummer}`, title: firma,
    reason: 'Sie erhalten diese E-Mail, weil dieses Postfach im Mitarbeiterbereich für neue Anfragen eingetragen ist.',
    antwort: 'Mit „Antworten“ schreiben Sie direkt an den anfragenden Kunden.',
    bild, bildText: titel,
    einleitung: [`<b style="color:${C.ink}">${esc(String(menge || 1))} × ${esc(titel)}</b> – bitte innerhalb von zwei Werktagen Kontakt aufnehmen; diese Zusage steht in der Eingangsbestätigung.`],
    abschnitte: [
      typ || code ? zeile(codeBox([...(typ ? [/** @type {[string, string, string]} */ (['Typenschlüssel (intern)', typ, 'Produkt und Ausführung in einer Zeile'])] : []), ...(code ? [/** @type {[string, string, string]} */ ([`${code[0]} (Kunde)`, code[1], ''])] : [])]), { oben: 8 }) : '',
      kommentar ? zeile(tab(`<tr><td bgcolor="${C.warnSoft}" style="background:${C.warnSoft};border-radius:10px;padding:16px 20px">${kl('Nachricht des Kunden', C.warn)}<div style="font:15px/1.6 ${FONT};color:${C.ink}">${esc(kommentar).replace(/\n/g, '<br>')}</div></td></tr>`), { oben: 22 }) : '',
      zeile(h2('Kontakt') + werte(kontakt), { oben: 30 }),
      zeile(h2('Ausführung') + werte([['Produkt', produkt], ['Stückzahl', String(menge || 1)], ...auswahl, ['Preis', preis]]), { oben: 30 }),
      zeile(h2('Im Anhang') + anhaenge([['PDF', 'Angebotsunterlagen'], ['XLSX', 'Stückliste mit Merkmalen']]), { oben: 30 }),
      zeile(`<p style="margin:0;font:14px/1.6 ${FONT};color:${C.ink2}">Bearbeiten: ${pageB(page)} → <b style="color:${C.ink}">„Konfigurationen“</b>, Vorgang <b style="color:${C.ink}">${esc(nummer)}</b>.</p>`, { oben: 22 }),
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
