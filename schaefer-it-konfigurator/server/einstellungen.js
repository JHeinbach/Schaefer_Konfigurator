/* =====================================================================
   Einstellungen aus der Umgebung (.env, Vorlage: .env.example)
   Inhalt: ROOT · einstellungen · geheimnis() (Schlüssel für Zwei-Faktor-Daten, wird beim ersten Start erzeugt)
   ===================================================================== */
/* Aufgerufen von: fast allen Serverdateien (import { einstellungen as E }). Wird einmal beim Import ausgewertet;
   Änderungen an .env wirken erst nach einem Neustart. Übersicht aller Stellschrauben: docs/EINSTELLUNGEN.md */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

// Wurzel des Konfigurator-Ordners (eine Ebene über server/)
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// OHNE_ENV=1 und DATEN_IM_SPEICHER=1 setzen nur die Tests (tests/hilfen.mjs): .env nicht lesen, Datenbank nur im Arbeitsspeicher.
// VERCEL setzt Vercel selbst; daran erkennt der Server, dass es keinen dauerhaften Ordner gibt.
if (process.env.OHNE_ENV !== '1' && fs.existsSync(path.join(ROOT, '.env'))) process.loadEnvFile(path.join(ROOT, '.env'));
const env = process.env;
const adresse = String(env.ADRESSE || '').replace(/\/+$/, '');
/* Werte (Umgebungsvariable → Standard):
   port         PORT → 5200. Nur eigener Server; Vercel vergibt selbst.
   adresse      ADRESSE → leer. Öffentliche Adresse ohne Schrägstrich am Ende, für Links in E-Mails (Einladung, Passwort).
   sicher       true bei https-ADRESSE oder auf Vercel: Cookies mit Secure/__Host-, HSTS-Kopfzeile.
   proxy        HINTER_PROXY=1 (oder Vercel): letzte Adresse aus X-Forwarded-For gilt als Absender (Drosseln je IP, server/api.js).
                Ohne Proxy auf 1 gesetzt, kann jeder seine IP fälschen und die Drosseln umgehen.
   daten        DATEN → ./daten (Datenbank, Pakete, Geheimnis, Postausgang); auf Vercel /tmp/daten (flüchtig).
   produkte     PRODUKTE_ORDNER → ./produkte (mitgelieferte Produkte; die Tests nehmen beispiele/kl26).
   imSpeicher   DATEN_IM_SPEICHER=1 → Datenbank nur im Arbeitsspeicher (nur Tests).
   datenbank    DATABASE_URL → leer = PGlite im Ordner DATEN; sonst PostgreSQL.
   zugang       ZUGANG_PASSWORT → leer = Seite öffentlich; gesetzt = Vorschauschutz (server/zugang.js).
   zugangTage   ZUGANG_TAGE → 3 Tage, begrenzt auf 1–90. So lange gilt das Zugangs-Cookie je Gerät.
   grenzen      Tagesgrenzen gegen Spam, für alle Absender zusammen. Gezählt in der Tabelle drossel (zaehlen() in server/konten.js),
                festes Fenster von 24 Stunden ab dem ersten Ereignis, danach beginnt die Zählung neu:
                anfragen          ANFRAGEN_PRO_TAG → 500 Anfragen. Darüber antwortet das Formular 429 (server/anfragen.js).
                mails             MAILS_PRO_TAG → 600 E-Mails, alle Arten zusammen (server/mail.js). Darüber werden Mails
                                  nur verworfen und geloggt. Sollte über „anfragen“ liegen, weil eine Anfrage mehrere Mails auslöst.
                mailsJeEmpfaenger fest 5 Eingangsbestätigungen je Kunden-Adresse und Tag (nicht über .env). Verhindert,
                                  dass das Formular als Mail-Kanone gegen fremde Adressen dient.
                Mindestwert jeweils 1; 0 oder Unsinn in .env ergibt den Standard.
   mail         SMTP_HOST (leer = Mails als Datei in DATEN/postausgang), SMTP_PORT → 587 (STARTTLS; 465 = TLS direkt),
                SMTP_USER/SMTP_BENUTZER, SMTP_PASSWORT, MAIL_VON/MAIL_ABSENDER. Werte im Admin-Bereich gehen vor (server/mail.js). */
export const einstellungen = {
  // sicher: Cookies nur über https (Secure, __Host-), HSTS. Vercel liefert immer über https aus, auch ohne ADRESSE
  port: Number(env.PORT || 5200), adresse, sicher: adresse.startsWith('https://') || !!env.VERCEL, proxy: env.HINTER_PROXY === '1' || !!env.VERCEL,   // nicht „PROXY“ nennen: das liest npm als Adresse und bricht den Build ab
  daten: env.VERCEL ? '/tmp/daten' : path.resolve(ROOT, env.DATEN || 'daten'), imSpeicher: env.DATEN_IM_SPEICHER === '1', produkte: path.resolve(ROOT, env.PRODUKTE_ORDNER || 'produkte'), datenbank: env.DATABASE_URL || '',
  /* Vercel: kein dauerhafter Ordner (/tmp ist nur Zwischenablage je Instanz) – Dateien in Vercel Blob, Datenbank über DATABASE_URL, Geheimnis aus der Umgebung.
     SMTP_BENUTZER und MAIL_ABSENDER sind gleichwertige andere Namen für SMTP_USER und MAIL_VON. */
  vercel: !!env.VERCEL, blob: env.BLOB_READ_WRITE_TOKEN || '',
  zugang: env.ZUGANG_PASSWORT || '', zugangTage: Math.max(1, Math.min(90, Number(env.ZUGANG_TAGE) || 3)),
  // Obergrenzen gegen Spam-Fluten über das Anfrageformular (je 24 Stunden, für alle Absender zusammen)
  grenzen: { anfragen: Math.max(1, Number(env.ANFRAGEN_PRO_TAG) || 500), mails: Math.max(1, Number(env.MAILS_PRO_TAG) || 600), mailsJeEmpfaenger: 5 },
  mail: { host: env.SMTP_HOST || '', port: Number(env.SMTP_PORT || 587), user: env.SMTP_USER || env.SMTP_BENUTZER || '', passwort: env.SMTP_PASSWORT || '', von: env.MAIL_VON || env.MAIL_ABSENDER || 'SCHÄFER Konfigurator <konfigurator@localhost>' },
};
let schluessel = '';
/** Schlüssel für Zwei-Faktor-Geheimnisse, SMTP-Passwort und Zugangs-Cookie. GEHEIMNIS aus der Umgebung geht vor; sonst einmal
    erzeugt in DATEN/geheimnis.txt. Ändert er sich, sind Zwei-Faktor und gespeichertes SMTP-Passwort neu einzurichten. */
export function geheimnis() {
  if (schluessel) return schluessel;
  if (env.GEHEIMNIS) return (schluessel = env.GEHEIMNIS);
  if (env.VERCEL) throw new Error('GEHEIMNIS fehlt (Umgebungsvariable, mindestens 32 zufällige Zeichen).');
  const datei = path.join(einstellungen.daten, 'geheimnis.txt');
  fs.mkdirSync(einstellungen.daten, { recursive: true });
  // 48 Zufallsbytes = 64 Zeichen base64url. Datei nur für den Eigentümer lesbar (0o600).
  if (!fs.existsSync(datei)) fs.writeFileSync(datei, crypto.randomBytes(48).toString('base64url'), { mode: 0o600 });
  return (schluessel = fs.readFileSync(datei, 'utf8').trim());
}
