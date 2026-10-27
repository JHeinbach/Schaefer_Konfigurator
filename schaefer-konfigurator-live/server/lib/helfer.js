/* =====================================================================
   SCHÄFER Konfigurator Live – Smarte Helfer: „Was ist zu tun“
   ---------------------------------------------------------------------
   Inhalt
     1. Aufgaben aus den Zahlen von server/lib/data/taskService.js ableiten – je Rolle nur,
        was die Person auch erledigen darf; jede Aufgabe mit Ziel (Link) und Ein-Klick-Aktion
     2. Reihenfolge: dringend (rot) → wichtig (gelb) → Hinweis (blau)

   Ausgabe je Aufgabe: { id, ton: 'fehler' | 'warnung' | 'hinweis', titel, text, anzahl, href, aktion }
   Die Oberfläche (public/assets/js/intern/uebersicht.js) zeigt sie als Liste mit Sprung-Knopf.
   ===================================================================== */
import { counts } from './data/taskService.js';
import { config } from './config.js';
import { keyReady, requiredFor } from './two-factor.js';

const ORDER = { fehler: 0, warnung: 1, hinweis: 2 };
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** @param {{ id: string, role: string, kind: string, perms: string[] }} user @param {'betrieb' | 'rack'} [area] Bereich des Mitarbeiterbereichs */
export async function tasks(user, area = 'betrieb') {
  const z = await counts(user, { mfaRoles: config.totp.required, mfaReady: keyReady(), area });
  const out = [];
  const scope = user.perms.includes('kunden_alle') ? 'alle' : 'meine';
  const cfg = st => `/intern/konfigurationen?filter=${scope}&status=${st}`;
  const add = (cond, t) => { if (cond) out.push(t); };
  add(z.eingang > 0, { id: 'eingang', ton: 'warnung', anzahl: z.eingang, titel: `${plural(z.eingang, 'neue Anfrage', 'neue Anfragen')} ohne Betreuung`, text: 'Im Eingang – mit „Übernehmen“ werden sie Ihre.', href: '/intern/konfigurationen?filter=eingang', aktion: 'Eingang öffnen' });
  add(z.angefragtAlt > 0, { id: 'angefragt-alt', ton: 'fehler', anzahl: z.angefragtAlt, titel: `${plural(z.angefragtAlt, 'Anfrage wartet', 'Anfragen warten')} seit über 2 Tagen`, text: 'Status „Angefragt“ – bitte prüfen und antworten.', href: cfg('uebermittelt'), aktion: 'Anfragen ansehen' });
  add(z.rueckfrageAlt > 0, { id: 'rueckfrage-alt', ton: 'warnung', anzahl: z.rueckfrageAlt, titel: `${plural(z.rueckfrageAlt, 'Rückfrage', 'Rückfragen')} seit über 5 Tagen offen`, text: 'Kunde hat nicht geantwortet – nachfassen oder Status ändern.', href: cfg('rueckfrage'), aktion: 'Rückfragen ansehen' });
  add(z.inPruefung > 0, { id: 'in-pruefung', ton: 'hinweis', anzahl: z.inPruefung, titel: `${plural(z.inPruefung, 'Konfiguration', 'Konfigurationen')} in Prüfung`, text: 'Prüfen und als geprüft markieren oder Angebot erstellen.', href: cfg('in_bearbeitung'), aktion: 'Öffnen' });
  add(z.bestelltOhneKundennummer > 0, { id: 'sap-kundennummer', ton: 'fehler', anzahl: z.bestelltOhneKundennummer, titel: `${plural(z.bestelltOhneKundennummer, 'Bestellung', 'Bestellungen')} ohne Kundennummer`, text: 'Für die Übergabe an SAP fehlt beim Kunden die SAP-Kundennummer (Debitor).', href: cfg('bestellt'), aktion: 'Nachtragen' });
  add(z.preiseOffen > 0, { id: 'preise-offen', ton: 'hinweis', anzahl: z.preiseOffen, titel: `${plural(z.preiseOffen, 'offene Konfiguration', 'offene Konfigurationen')} mit Preis „auf Anfrage“`, text: 'Mindestens eine Position hat noch keinen Preis – vor dem Angebot klären.', href: cfg('offen'), aktion: 'Ansehen' });
  add(z.kundenOhneBetreuung > 0, { id: 'kunden-eingang', ton: 'warnung', anzahl: z.kundenOhneBetreuung, titel: `${plural(z.kundenOhneBetreuung, 'Kunde', 'Kunden')} ohne Betreuung`, text: 'Selbst registriert oder ohne Zuordnung angelegt.', href: '/intern/kunden?filter=eingang', aktion: 'Zuordnen' });
  add(z.einladungOffen > 0, { id: 'einladung-offen', ton: 'hinweis', anzahl: z.einladungOffen, titel: `${plural(z.einladungOffen, 'Einladung', 'Einladungen')} seit über einer Woche nicht angenommen`, text: 'Kurz nachfragen oder einen neuen Link erstellen (Links gelten 14 Tage).', href: '/intern/kunden?filter=meine', aktion: 'Kunden öffnen' });
  add(z.freischaltungen > 0, { id: 'freischaltung', ton: 'warnung', anzahl: z.freischaltungen, titel: `${plural(z.freischaltungen, 'Konto wartet', 'Konten warten')} auf Freischaltung`, text: 'Prüfen, ob die Person bei SCHÄFER arbeitet, Rolle wählen und freischalten.', href: '/intern/team', aktion: 'Freischalten' });
  add(z.ohneZweiFaktorPflicht > 0, { id: 'team-2fa-pflicht', ton: 'warnung', anzahl: z.ohneZweiFaktorPflicht, titel: `${plural(z.ohneZweiFaktorPflicht, 'Konto', 'Konten')} ohne Zwei-Faktor trotz Pflicht`, text: 'Diese Personen müssen bei der nächsten Anmeldung einrichten.', href: '/intern/team', aktion: 'Team ansehen' });
  add(!config.totp.required.length && z.verwaltungOhneZweiFaktor > 0, { id: 'admin-2fa', ton: 'hinweis', anzahl: z.verwaltungOhneZweiFaktor, titel: `${plural(z.verwaltungOhneZweiFaktor, 'Verwaltungskonto', 'Verwaltungskonten')} ohne Zwei-Faktor`, text: 'Empfohlen vor dem öffentlichen Start: Zwei-Faktor für die Verwaltung.', href: '/intern/team', aktion: 'Team ansehen' });
  add(z.produktEntwuerfe > 0, { id: 'entwuerfe', ton: 'hinweis', anzahl: z.produktEntwuerfe, titel: `${plural(z.produktEntwuerfe, 'Produkt', 'Produkte')} mit unveröffentlichtem Entwurf`, text: 'Änderungen sind für Kunden erst nach „Veröffentlichen“ sichtbar.', href: '/intern/produkte', aktion: 'Produkte öffnen' });
  add(z.datenqualitaet > 0, { id: 'datenqualitaet', ton: 'warnung', anzahl: z.datenqualitaet, titel: `${plural(z.datenqualitaet, 'Auffälligkeit', 'Auffälligkeiten')} im Materialstamm`, text: 'z. B. doppelte SAP- oder Shop-Nummern – stört den SAP-Export.', href: '/intern/produkte#datenqualitaet', aktion: 'Prüfen' });
  add(z.fehlanmeldungen24h >= 10, { id: 'fehlanmeldungen', ton: 'fehler', anzahl: z.fehlanmeldungen24h, titel: `${z.fehlanmeldungen24h} fehlgeschlagene Anmeldungen in 24 Stunden`, text: 'Auffällig viele – im Protokoll Adressen prüfen, betroffene Konten ggf. sperren.', href: '/intern/protokoll', aktion: 'Protokoll öffnen' });
  add(z.papierkorb7Tage > 0, { id: 'papierkorb', ton: 'hinweis', anzahl: z.papierkorb7Tage, titel: `${plural(z.papierkorb7Tage, 'Eintrag', 'Einträge')} in den letzten 7 Tagen gelöscht`, text: 'Liegen im Papierkorb und lassen sich wiederherstellen.', href: '/intern/papierkorb', aktion: 'Papierkorb' });
  if (keyReady()) {
    const must = requiredFor(user.role);
    add(!z.eigeneZweiFaktor, { id: 'eigene-2fa', ton: must ? 'warnung' : 'hinweis', anzahl: 0, titel: 'Ihr Konto ist nur mit Passwort geschützt', text: 'Zwei-Faktor einrichten dauert etwa eine Minute (Authenticator-App).', href: '#zwei-faktor', aktion: 'Einrichten' });
    add(z.eigeneZweiFaktor && z.eigeneCodesUebrig <= 3, { id: 'eigene-codes', ton: 'warnung', anzahl: z.eigeneCodesUebrig, titel: `Nur noch ${z.eigeneCodesUebrig} Wiederherstellungscodes`, text: 'Neue Codes erzeugen, bevor sie ausgehen.', href: '#zwei-faktor', aktion: 'Neue Codes' });
  }
  return out.sort((a, b) => ORDER[a.ton] - ORDER[b.ton]);
}
