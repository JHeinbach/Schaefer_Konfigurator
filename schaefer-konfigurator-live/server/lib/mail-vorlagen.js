/* =====================================================================
   SCHÄFER Konfigurator Live – E-Mail-Vorlagen
   ---------------------------------------------------------------------
   Inhalt
     1. Grundgerüst: HTML für alle gängigen Mailprogramme (Tabellen, Inline-Stile, heller Hintergrund,
        Knopf als Tabelle, Link zum Kopieren darunter) + reiner Text als Alternative
     2. Konto anlegen: E-Mail bestätigen (Kunde, Mitarbeiter), „Es gibt schon ein Konto“
     3. Passwort: vergessen (Link), kein Konto zu dieser Adresse, Passwort wurde geändert
     4. Vom Team ausgelöst: Einladung (Kunde), Link zum Passwort-Neusetzen
     5. Mitarbeiterkonten: neue Registrierung wartet (an die Verwaltung), Konto freigeschaltet

   Jede Vorlage liefert { subject, html, text, art }. Alle Angaben von Personen (Namen, Firma) werden
   maskiert – eine Firma „<script>…“ erscheint als Text, nie als HTML.
   Farben aus public/assets/css/base.css (Knopf in --brand-ink, damit weiße Schrift gut lesbar ist).
   ===================================================================== */

/* ---------------------------------------------------------------------
   1. Grundgerüst
   --------------------------------------------------------------------- */
const C = { brand: '#009FE3', brandInk: '#0079AD', ink: '#1D1D1B', ink2: '#4A4D52', ink3: '#6B6F75', line: '#E6E7EA', bg: '#F6F7F8', fill: '#F6F7F8', warnSoft: '#FBF1DE', warn: '#9A6412' };
const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
/** HTML maskieren @param {unknown} s */
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
const p = html => `<p style="margin:0 0 16px;font:15px/1.6 ${FONT};color:${C.ink2}">${html}</p>`;
const hello = name => (name ? `Guten Tag ${esc(name)},` : 'Guten Tag,');
const helloText = name => (name ? `Guten Tag ${name},` : 'Guten Tag,');
// Gültigkeit in Worten: bis 1 Tag in Stunden („24 Stunden“ statt „1 Tag“), darüber in Tagen
const dauer = min => (min > 1440 && min % 1440 === 0 ? `${min / 1440} Tage` : min % 60 === 0 ? `${min / 60} ${min === 60 ? 'Stunde' : 'Stunden'}` : `${min} Minuten`);

/**
 * @param {{ preheader: string, title: string, body: string[], button?: { label: string, url: string }, note?: string,
 *   warn?: string, after?: string[], reason: string }} o body/after: fertige HTML-Absätze (Werte schon maskiert)
 */
function layout(o) {
  const btn = o.button ? `
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 24px"><tr>
        <td bgcolor="${C.brandInk}" style="border-radius:10px;background:${C.brandInk}">
          <a href="${esc(o.button.url)}" target="_blank" style="display:inline-block;padding:14px 28px;font:600 15px/1.2 ${FONT};color:#ffffff;text-decoration:none;border-radius:10px">${esc(o.button.label)}</a>
        </td></tr></table>
      <p style="margin:0 0 6px;font:13px/1.5 ${FONT};color:${C.ink3}">Falls der Knopf nicht funktioniert, kopieren Sie diese Adresse in Ihren Browser:</p>
      <p style="margin:0 0 20px;font:13px/1.5 ${FONT};word-break:break-all"><a href="${esc(o.button.url)}" target="_blank" style="color:${C.brandInk}">${esc(o.button.url)}</a></p>` : '';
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
      <span style="font:800 22px/1 ${FONT};letter-spacing:.06em;color:${C.brand}">SCHÄFER</span>
      <span style="font:500 13px/1 ${FONT};letter-spacing:.04em;color:${C.ink3};padding-left:8px">Konfigurator</span>
    </td></tr>
    <tr><td bgcolor="#ffffff" style="background:#ffffff;border:1px solid ${C.line};border-radius:14px;border-top:4px solid ${C.brand};padding:32px 32px 12px">
      <h1 style="margin:0 0 18px;font:700 22px/1.3 ${FONT};color:${C.ink}">${esc(o.title)}</h1>
      ${o.body.map(p).join('\n      ')}
      ${btn}${note}${warn}
      ${(o.after || []).map(p).join('\n      ')}
    </td></tr>
    <tr><td style="padding:20px 8px 0;font:12px/1.6 ${FONT};color:${C.ink3}">
      ${esc(o.reason)}<br>Diese E-Mail wurde automatisch versendet. Bitte antworten Sie nicht darauf.<br>
      <span style="color:${C.ink2}">SCHÄFER Konfigurator</span>
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;
}
/** Reiner Text: gleiche Aussagen, Link ausgeschrieben @param {string[]} lines */
const plain = lines => lines.filter(l => l !== null).join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n\n-- \nSCHÄFER Konfigurator · automatisch versendet, bitte nicht antworten\n';

const AREA = { kunde: 'Kundenkonto', staff: 'Mitarbeiterkonto' };

/* ---------------------------------------------------------------------
   2. Konto anlegen
   --------------------------------------------------------------------- */
/** @param {{ name: string, url: string, minutes: number }} o */
export function confirmCustomer({ name, url, minutes }) {
  const title = 'Bitte bestätigen Sie Ihre E-Mail-Adresse';
  return { art: 'registrierung-kunde', subject: 'Bitte bestätigen: Ihr Kundenkonto bei SCHÄFER', text: plain([
    helloText(name), '', 'vielen Dank für Ihre Registrierung im SCHÄFER Konfigurator. Bitte bestätigen Sie Ihre E-Mail-Adresse – erst dann wird Ihr Kundenkonto angelegt:', '', url, '',
    `Der Link gilt ${dauer(minutes)} und kann nur einmal verwendet werden.`, '', 'Sie haben sich nicht registriert? Dann ignorieren Sie diese E-Mail einfach – ohne Bestätigung wird kein Konto angelegt.']),
  html: layout({ preheader: 'Ein Klick noch, dann ist Ihr Kundenkonto bereit.', title, reason: 'Sie erhalten diese E-Mail, weil mit Ihrer Adresse ein Kundenkonto im SCHÄFER Konfigurator beantragt wurde.',
    body: [hello(name), 'vielen Dank für Ihre Registrierung im SCHÄFER Konfigurator. Bitte bestätigen Sie Ihre E-Mail-Adresse – erst dann wird Ihr Kundenkonto angelegt und Sie sind angemeldet.'],
    button: { label: 'E-Mail-Adresse bestätigen', url }, note: `Der Link gilt <b>${dauer(minutes)}</b> und kann nur einmal verwendet werden.`,
    after: ['Sie haben sich nicht registriert? Dann ignorieren Sie diese E-Mail einfach – ohne Bestätigung wird kein Konto angelegt.'] }) };
}
/** @param {{ name: string, url: string, minutes: number, firstAdmin: boolean }} o */
export function confirmStaff({ name, url, minutes, firstAdmin }) {
  const next = firstAdmin ? 'Danach ist Ihr Verwaltungskonto sofort aktiv.' : 'Danach schaltet die Verwaltung Ihr Konto frei; Sie erhalten dann eine weitere E-Mail.';
  return { art: 'registrierung-mitarbeiter', subject: 'Bitte bestätigen: Ihr Mitarbeiterkonto im SCHÄFER Konfigurator', text: plain([
    helloText(name), '', `bitte bestätigen Sie Ihre E-Mail-Adresse für den Mitarbeiterbereich. ${next}`, '', url, '',
    `Der Link gilt ${dauer(minutes)} und kann nur einmal verwendet werden.`, '', 'Sie haben das nicht beantragt? Dann ignorieren Sie diese E-Mail – ohne Bestätigung wird kein Konto angelegt.']),
  html: layout({ preheader: 'Bestätigen Sie Ihre Adresse für den Mitarbeiterbereich.', title: 'Bitte bestätigen Sie Ihre E-Mail-Adresse',
    reason: 'Sie erhalten diese E-Mail, weil mit Ihrer Adresse ein Mitarbeiterkonto im SCHÄFER Konfigurator beantragt wurde.',
    body: [hello(name), `bitte bestätigen Sie Ihre E-Mail-Adresse für den Mitarbeiterbereich. ${next}`],
    button: { label: 'E-Mail-Adresse bestätigen', url }, note: `Der Link gilt <b>${dauer(minutes)}</b> und kann nur einmal verwendet werden.`,
    after: ['Sie haben das nicht beantragt? Dann ignorieren Sie diese E-Mail – ohne Bestätigung wird kein Konto angelegt.'] }) };
}
/** Registrierung mit einer Adresse, zu der es schon ein Konto gibt (die Seite verrät das bewusst nicht)
    @param {{ name: string, kind: 'kunde' | 'staff', loginUrl: string, forgotUrl: string }} o */
export function accountExists({ name, kind, loginUrl, forgotUrl }) {
  const area = AREA[kind];
  return { art: 'registrierung-vorhanden', subject: `Sie haben bereits ein ${area} bei SCHÄFER`, text: plain([
    helloText(name), '', `gerade wurde mit Ihrer E-Mail-Adresse ein neues ${area} beantragt. Sie haben aber bereits eines – ein zweites ist nicht nötig.`, '',
    `Anmelden: ${loginUrl}`, `Passwort vergessen? Neues Passwort festlegen: ${forgotUrl}`, '', 'Das waren nicht Sie? Dann ignorieren Sie diese E-Mail. Ihr Konto und Ihr Passwort bleiben unverändert.']),
  html: layout({ preheader: `Zu Ihrer Adresse gibt es schon ein ${area}.`, title: `Sie haben bereits ein ${area}`,
    reason: `Sie erhalten diese E-Mail, weil mit Ihrer Adresse ein neues ${area} beantragt wurde.`,
    body: [hello(name), `gerade wurde mit Ihrer E-Mail-Adresse ein neues ${area} beantragt. Sie haben aber bereits eines – ein zweites ist nicht nötig. Melden Sie sich einfach an.`],
    button: { label: 'Zur Anmeldung', url: loginUrl },
    after: [`Passwort vergessen? <a href="${esc(forgotUrl)}" style="color:${C.brandInk}">Hier legen Sie ein neues fest.</a>`, 'Das waren nicht Sie? Dann ignorieren Sie diese E-Mail. Ihr Konto und Ihr Passwort bleiben unverändert.'] }) };
}

/* ---------------------------------------------------------------------
   3. Passwort
   --------------------------------------------------------------------- */
/** @param {{ name: string, kind: 'kunde' | 'staff', url: string, minutes: number }} o */
export function passwordForgot({ name, kind, url, minutes }) {
  return { art: 'passwort-vergessen', subject: 'Neues Passwort für Ihr Konto bei SCHÄFER', text: plain([
    helloText(name), '', `Sie haben ein neues Passwort für Ihr ${AREA[kind]} angefordert. Über diesen Link legen Sie es fest:`, '', url, '',
    `Der Link gilt ${dauer(minutes)} und kann nur einmal verwendet werden. Danach werden alle Geräte abgemeldet.`, '',
    'Sie haben nichts angefordert? Dann ignorieren Sie diese E-Mail – Ihr bisheriges Passwort bleibt gültig.']),
  html: layout({ preheader: 'Legen Sie jetzt ein neues Passwort fest.', title: 'Neues Passwort festlegen',
    reason: `Sie erhalten diese E-Mail, weil für Ihr ${AREA[kind]} „Passwort vergessen“ gewählt wurde.`,
    body: [hello(name), `Sie haben ein neues Passwort für Ihr ${AREA[kind]} angefordert. Über den Knopf legen Sie es fest.`],
    button: { label: 'Neues Passwort festlegen', url },
    note: `Der Link gilt <b>${dauer(minutes)}</b> und kann nur einmal verwendet werden. Mit dem neuen Passwort werden alle Geräte abgemeldet.`,
    after: ['Sie haben nichts angefordert? Dann ignorieren Sie diese E-Mail – Ihr bisheriges Passwort bleibt gültig.'] }) };
}
/** „Passwort vergessen“ für eine Adresse ohne Konto @param {{ kind: 'kunde' | 'staff', registerUrl: string }} o */
export function noAccount({ kind, registerUrl }) {
  const area = AREA[kind];
  return { art: 'passwort-kein-konto', subject: `Kein ${area} zu Ihrer E-Mail-Adresse`, text: plain([
    helloText(''), '', `für Ihre E-Mail-Adresse wurde ein neues Passwort angefordert. Zu dieser Adresse gibt es bei uns aber kein ${area}.`, '',
    'Vielleicht haben Sie sich mit einer anderen Adresse registriert? Dann fordern Sie den Link bitte für diese Adresse an.', `Neues Konto anlegen: ${registerUrl}`, '',
    'Sie haben nichts angefordert? Dann ignorieren Sie diese E-Mail.']),
  html: layout({ preheader: `Zu dieser Adresse gibt es kein ${area}.`, title: `Kein ${area} gefunden`,
    reason: 'Sie erhalten diese E-Mail, weil für Ihre Adresse „Passwort vergessen“ gewählt wurde.',
    body: [hello(''), `für Ihre E-Mail-Adresse wurde ein neues Passwort angefordert. Zu dieser Adresse gibt es bei uns aber kein ${area}.`,
      'Vielleicht haben Sie sich mit einer anderen Adresse registriert? Dann fordern Sie den Link bitte für diese Adresse an.'],
    button: { label: kind === 'kunde' ? 'Kundenkonto anlegen' : 'Mitarbeiterkonto beantragen', url: registerUrl },
    after: ['Sie haben nichts angefordert? Dann ignorieren Sie diese E-Mail.'] }) };
}
/** Sicherheitshinweis nach jeder Passwortänderung @param {{ name: string, kind: 'kunde' | 'staff', when: Date, forgotUrl: string }} o */
export function passwordChanged({ name, kind, when, forgotUrl }) {
  const t = when.toLocaleString('de-DE', { timeZone: 'Europe/Berlin', dateStyle: 'long', timeStyle: 'short' }) + ' Uhr';
  return { art: 'passwort-geaendert', subject: 'Ihr Passwort wurde geändert', text: plain([
    helloText(name), '', `das Passwort für Ihr ${AREA[kind]} wurde am ${t} geändert. Alle anderen Geräte wurden abgemeldet.`, '',
    'Das waren Sie? Dann ist alles in Ordnung.', `Das waren nicht Sie? Legen Sie sofort ein neues Passwort fest: ${forgotUrl}`, 'und informieren Sie Ihre Ansprechperson bei SCHÄFER.']),
  html: layout({ preheader: 'Sicherheitshinweis zu Ihrem Konto.', title: 'Ihr Passwort wurde geändert',
    reason: `Sie erhalten diese E-Mail aus Sicherheitsgründen nach jeder Passwortänderung an Ihrem ${AREA[kind]}.`,
    body: [hello(name), `das Passwort für Ihr ${AREA[kind]} wurde am <b>${esc(t)}</b> geändert. Alle anderen Geräte wurden abgemeldet.`, 'Das waren Sie? Dann ist alles in Ordnung – Sie müssen nichts tun.'],
    warn: `<b>Das waren nicht Sie?</b> Legen Sie sofort ein neues Passwort fest: <a href="${esc(forgotUrl)}" style="color:${C.warn}">Passwort zurücksetzen</a>. Informieren Sie bitte auch Ihre Ansprechperson bei SCHÄFER.` }) };
}

/* ---------------------------------------------------------------------
   4. Vom Team ausgelöst
   --------------------------------------------------------------------- */
/** @param {{ name: string, firma: string, url: string, days: number, from: string, konfiguration?: string | null }} o */
export function inviteCustomer({ name, firma, url, days, from, konfiguration = null }) {
  const extra = konfiguration ? ` und Ihnen die Konfiguration ${konfiguration} freigegeben` : '';
  return { art: 'einladung-kunde', subject: konfiguration ? `${from} hat Ihnen eine Konfiguration freigegeben` : 'Ihr Kundenkonto im SCHÄFER Konfigurator', text: plain([
    helloText(name), '', `${from} hat für ${firma} ein Kundenkonto im SCHÄFER Konfigurator eingerichtet${extra}. Legen Sie über diesen Link Ihr Passwort fest:`, '', url, '',
    `Der Link gilt ${dauer(days * 1440)} und kann nur einmal verwendet werden.`]),
  html: layout({ preheader: 'Legen Sie Ihr Passwort fest und sehen Sie Ihre Konfigurationen.', title: 'Willkommen im SCHÄFER Konfigurator',
    reason: `Sie erhalten diese E-Mail, weil ${from} Sie in den SCHÄFER Konfigurator eingeladen hat.`,
    body: [hello(name), `${esc(from)} hat für <b>${esc(firma)}</b> ein Kundenkonto im SCHÄFER Konfigurator eingerichtet${konfiguration ? ` und Ihnen die Konfiguration <b>${esc(konfiguration)}</b> freigegeben` : ''}.`,
      'Legen Sie jetzt Ihr Passwort fest. Danach speichern Sie Konfigurationen, bearbeiten sie gemeinsam mit Ihrer Ansprechperson und sehen jederzeit den Stand.'],
    button: { label: 'Passwort festlegen', url }, note: `Der Link gilt <b>${dauer(days * 1440)}</b> und kann nur einmal verwendet werden.` }) };
}
/** Vom Team erstellter Link zum Passwort-Neusetzen @param {{ name: string, kind: 'kunde' | 'staff', url: string, days: number, from: string }} o */
export function passwordLinkByTeam({ name, kind, url, days, from }) {
  return { art: 'passwort-link-team', subject: 'Neues Passwort für Ihr Konto bei SCHÄFER', text: plain([
    helloText(name), '', `${from} hat Ihnen einen Link zum Neusetzen Ihres Passworts (${AREA[kind]}) erstellt:`, '', url, '',
    `Der Link gilt ${dauer(days * 1440)} und kann nur einmal verwendet werden. Ihr bisheriges Passwort gilt, bis Sie ein neues festlegen.`]),
  html: layout({ preheader: 'Legen Sie ein neues Passwort fest.', title: 'Neues Passwort festlegen',
    reason: `Sie erhalten diese E-Mail, weil ${from} für Ihr ${AREA[kind]} einen Link zum Passwort-Neusetzen erstellt hat.`,
    body: [hello(name), `${esc(from)} hat Ihnen einen Link zum Neusetzen Ihres Passworts erstellt.`],
    button: { label: 'Neues Passwort festlegen', url },
    note: `Der Link gilt <b>${dauer(days * 1440)}</b> und kann nur einmal verwendet werden. Ihr bisheriges Passwort gilt, bis Sie ein neues festlegen.` }) };
}

/* ---------------------------------------------------------------------
   5. Mitarbeiterkonten
   --------------------------------------------------------------------- */
/** An die Verwaltung @param {{ name: string, email: string, phone: string, url: string }} o */
export function staffWaiting({ name, email, phone, url }) {
  return { art: 'mitarbeiter-wartet', subject: `Neue Registrierung wartet auf Freischaltung: ${name}`, text: plain([
    'Guten Tag,', '', `${name} (${email}${phone ? ', ' + phone : ''}) hat die E-Mail-Adresse bestätigt und wartet auf die Freischaltung für den Mitarbeiterbereich.`, '',
    `Rolle wählen und freischalten: ${url}`, '', 'Unbekannte Person? Dann die Registrierung ablehnen (sperren).']),
  html: layout({ preheader: `${name} wartet auf die Freischaltung.`, title: 'Neue Registrierung im Mitarbeiterbereich',
    reason: 'Sie erhalten diese E-Mail, weil Sie zur Verwaltung des SCHÄFER Konfigurators gehören.',
    body: ['Guten Tag,', `<b>${esc(name)}</b> hat die E-Mail-Adresse bestätigt und wartet auf die Freischaltung für den Mitarbeiterbereich.`],
    note: `E-Mail: ${esc(email)}${phone ? `<br>Telefon: ${esc(phone)}` : ''}`,
    button: { label: 'Rolle wählen und freischalten', url }, after: ['Unbekannte Person? Dann die Registrierung ablehnen (sperren).'] }) };
}
/** @param {{ name: string, roleName: string, url: string }} o */
export function staffApproved({ name, roleName, url }) {
  return { art: 'mitarbeiter-freigeschaltet', subject: 'Ihr Mitarbeiterkonto ist freigeschaltet', text: plain([
    helloText(name), '', `die Verwaltung hat Ihr Konto für den Mitarbeiterbereich freigeschaltet (Rolle: ${roleName}). Sie können sich jetzt anmelden:`, '', url]),
  html: layout({ preheader: 'Sie können sich jetzt anmelden.', title: 'Ihr Konto ist freigeschaltet',
    reason: 'Sie erhalten diese E-Mail, weil Ihr Mitarbeiterkonto im SCHÄFER Konfigurator freigeschaltet wurde.',
    body: [hello(name), `die Verwaltung hat Ihr Konto für den Mitarbeiterbereich freigeschaltet. Ihre Rolle: <b>${esc(roleName)}</b>.`],
    button: { label: 'Jetzt anmelden', url } }) };
}
