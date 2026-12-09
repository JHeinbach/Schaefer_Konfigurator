# Veröffentlichen auf Vercel (konfig.hnbdev.de)

Stand: 03.11.2026

## Inhalt

1. [Einmalige Einrichtung](#1-einmalige-einrichtung)
2. [Veröffentlichen: Merge nach main geht sofort live](#2-veröffentlichen-merge-nach-main-geht-sofort-live)
3. [Erstes Verwaltungskonto](#3-erstes-verwaltungskonto)
4. [Zurück auf einen früheren Stand](#4-zurück-auf-einen-früheren-stand)
5. [Datenbank sichern und wiederherstellen](#5-datenbank-sichern-und-wiederherstellen)
6. [Fehlermeldungen beim Veröffentlichen](#6-fehlermeldungen-beim-veröffentlichen)
7. [GLB-Decoder vor einer Veröffentlichung prüfen](#7-glb-decoder-vor-einer-veröffentlichung-prüfen-17102026)
8. [E-Mail über Microsoft 365](#8-e-mail-über-microsoft-365-absender-schaefer-werkede-01122026)

## 1. Einmalige Einrichtung

Reihenfolge einhalten – ohne Datenbank, Speicher und Zugangsschutz antwortet die Seite absichtlich mit „noch nicht eingerichtet“.

1. **Vercel-Projekt** im Team „jheinbach-7102's projects“ anlegen: Name `konfigurator-betriebseinrichtungen`, Framework „Other“. Die Einstellungen für Build und Ausgabe kommen aus `vercel.json`. GitHub-Repository `JHeinbach/Schaefer_Konfigurator` verbinden, Production-Branch `main`, Root Directory `schaefer-konfigurator-live` (ohne Leerzeichen), Node.js `24.x`. Bei der Git-Verbindung veröffentlicht Vercel neue Commits auf `main` automatisch; der manuelle GitHub-Workflow ist eine zusätzliche Möglichkeit.
2. **Datenbank (Supabase)**: Projekt in einer EU-Region anlegen (bevorzugt *Frankfurt*; bestehendes Projekt: `ptjyuuzmysfyryaprtop`, West EU/Irland, Schema bereits eingespielt), Verbindungsadresse „Transaction pooler“ (Port 6543) als `DATABASE_URL` übernehmen (das SSL-Stammzertifikat ist im Projekt enthalten) – Schritt für Schritt in [DATABASE_AND_SAP_ARCHITECTURE.md, Abschnitt 11](DATABASE_AND_SAP_ARCHITECTURE.md#11-einrichtung-schritt-für-schritt-supabase). Schema und Katalog legt die Anwendung beim ersten Aufruf selbst an (`supabase/seed.sql` nur für Test-Projekte). Läuft noch eine ältere Neon-Datenbank, wird sie beim ersten Start der neuen Version verlustfrei überführt (Abschnitt 13 dort).
3. **Dateispeicher**: Vercel → Storage → **Blob** → Zugriff **Private** → mit dem Projekt verbinden. Dadurch entsteht `BLOB_READ_WRITE_TOKEN`.
4. **Umgebungsvariablen** (Settings → Environment Variables, für Production *und* Preview):
   | Variable | Wert |
   |---|---|
   | `DATABASE_URL` | Supabase-Verbindungsadresse (Transaction pooler) |
   | `DATABASE_CA_CERT` | optional – nur zum Überschreiben des eingebauten Supabase-Zertifikats (PEM oder Base64) |
   | `ZUGANG_PASSWORT` | Entwicklerpasswort, mind. 12 Zeichen. Nur an das Entwicklungsteam geben. |
   | `ZUGANG_SCHLUESSEL` | zufällig, mind. 32 Zeichen: `openssl rand -base64 48` |
   | `ZUGANG_TAGE` | optional: wie viele Tage ein Browser nach Eingabe des Entwicklerpassworts drin bleibt (1–7, Standard 3). |
   | `ERSTER_ADMIN_EMAIL` | E-Mail des ersten Verwaltungskontos (z. B. Jakob) |
   | `MITARBEITER_DOMAINS` | optional, z. B. `schaefer-werke.de` (kommagetrennt) |
   | `OEFFENTLICHE_URL` | `https://konfig.hnbdev.de` (Seitenangabe in E-Mails) |
   | `TOTP_SCHLUESSEL` | Zwei-Faktor-Anmeldung: zufällig, mind. 32 Zeichen (`openssl rand -base64 48`), danach **nicht mehr ändern** |
   | `ZWEI_FAKTOR_PFLICHT` | optional, Rollen mit Pflicht zur Zwei-Faktor-Anmeldung, z. B. `admin` oder `alle` |
   | `SMTP_HOST` | E-Mail-Versand (Bestätigung, Passwort vergessen, Einladungen): Server des SMTP-Anbieters, z. B. `smtp.office365.com` oder `smtp.resend.com`. **Ohne** sind Registrierung und „Passwort vergessen“ abgeschaltet |
   | `SMTP_PORT` | `587` (STARTTLS, Standard) oder `465` (TLS) |
   | `SMTP_BENUTZER` / `SMTP_PASSWORT` | Zugangsdaten des Postfachs bzw. API-Schlüssel des Anbieters |
   | `MAIL_ABSENDER` | z. B. `SCHÄFER Konfigurator <konfigurator@hnbdev.de>` – die Adresse muss beim Anbieter freigegeben sein (SPF/DKIM) |
   | `MAIL_ANTWORT_AN` | optional: Antwortadresse, z. B. ein Vertriebspostfach |
   | `SMTP_M365_TENANT` / `SMTP_M365_APP_ID` / `SMTP_M365_GEHEIMNIS` | nur Microsoft 365 (z. B. Absender `@schaefer-werke.de`): Anmeldung per OAuth statt Passwort – siehe Abschnitt 8. `SMTP_PASSWORT` bleibt dann leer |
5. **Domain**: Projekt → Settings → Domains → `konfig.hnbdev.de` hinzufügen. Den von Vercel angezeigten DNS-Eintrag beim zuständigen DNS-Anbieter setzen; erst „Valid Configuration“ bestätigt die korrekte Zuordnung.
6. **GitHub-Secrets** im Repository `JHeinbach/Schaefer_Konfigurator` (Settings → Secrets and variables → Actions):
   - `VERCEL_TOKEN`: unter vercel.com → Account Settings → Tokens; Bereich nur „jheinbach-7102's projects“, mit Ablaufdatum.
   - `VERCEL_ORG_ID`: Team-ID (`team_…`).
   - `VERCEL_PROJECT_ID`: Projekt-ID (`prj_…`, Projekt → Settings → General).

   Per Kommandozeile (fragt den Wert verdeckt ab, er erscheint nicht im Verlauf):
   ```bash
   gh secret set VERCEL_TOKEN --repo JHeinbach/Schaefer_Konfigurator
   ```

## 2. Veröffentlichen: Merge nach main geht sofort live

Das Vercel-Projekt `konfigurator-betriebseinrichtungen` ist mit GitHub verbunden (Git-Integration). Deshalb gilt:

| Was passiert | Wohin | Wann |
|---|---|---|
| Commit oder Merge auf **`main`** | **Produktion** `konfig.hnbdev.de` | automatisch, nach 2–4 Minuten |
| Push auf einen anderen Branch / Pull-Request | eigene Vorschau-Adresse (Check „Vercel“ im Pull-Request) | automatisch |
| GitHub → **Actions** → **Konfigurator Live** → **Run workflow** (Ziel `vorschau` oder `produktion`) | wie gewählt | nur auf Knopfdruck, zusätzlicher Weg |

**Wichtig:**

- Ein Merge nach `main` ist eine Veröffentlichung für Kunden. Vorher im Pull-Request die Vorschau-Adresse ansehen.
- Vercel wartet **nicht** auf die GitHub-Prüfung („Prüfen (Format, Tests, Abhängigkeiten)“). Erst mergen, wenn sie im Pull-Request grün ist. Der Workflow prüft auf `main` danach noch einmal; sein Schritt „Veröffentlichen“ wird dabei übersprungen, weil das Vercel schon erledigt.
- Neue Migrationen (`supabase/migrations/`) laufen beim ersten Aufruf der neuen Version gegen die Supabase-Datenbank, danach fehlende Startprodukte und Startdaten (z. B. `data/seed/anteros`). Migrationen ergänzen nur – zurück geht es über Abschnitt 4, Daten bleiben erhalten.
- Ob und welcher Stand läuft: im Pull-Request bzw. am Commit der Check „Vercel“ (Link zum Deployment), im Mitarbeiterbereich links unten (Commit, Build-Zeit, Umgebung).

Beide Entwickler mit Schreibrecht (Jakob, Philipp) können mergen und den Workflow auslösen. Beim Workflow gilt: Schlägt die Prüfung fehl, wird nichts veröffentlicht – die Fehlermeldung steht im Lauf unter „Prüfen“.

## 3. Erstes Verwaltungskonto

Nach der ersten Veröffentlichung:

1. `https://konfig.hnbdev.de/intern` öffnen und das Entwicklerpasswort eingeben.
2. „Konto beantragen“ mit genau der E-Mail aus `ERSTER_ADMIN_EMAIL` → Code aus der Bestätigungs-E-Mail auf der Seite eingeben → das Konto ist sofort Verwaltung (dafür muss der E-Mail-Versand eingerichtet sein; sonst `npm run admin`, siehe unten).
3. Alle weiteren Personen beantragen ihr Konto dort ebenfalls und werden unter **Team & Freischaltung** freigegeben.

Das funktioniert nur, solange es noch keine Verwaltung gibt. Alternativ von einem Rechner mit Zugriff auf die Datenbank:
```bash
DATABASE_URL="…" npm run admin -- --email name@firma.de --name "Vor Nachname"
```

## 4. Zurück auf einen früheren Stand

- **Code**: Vercel → Deployments → älteren Stand → „Promote to Production“. Oder den Merge auf `main` rückgängig machen (`git revert`, als Pull-Request) – der neue Commit auf `main` geht ebenfalls automatisch live.
- **Produktdaten**: im Produkt-Assistenten → Schritt 6 → Versionen → „Als Entwurf zurückholen“ und erneut veröffentlichen.
- Das Datenbankschema wird über nummerierte Migrationen (`supabase/migrations/`) erweitert. Achtung: Code-Stände vor Schema 0001 (Tabellen `staff`, `configurations`) laufen nicht mit dem neuen Schema; nach dem Upgrade nicht auf einen solchen Stand zurückrollen (die alten Tabellen liegen als Sicherung in `legacy_v1`).

## 5. Datenbank sichern und wiederherstellen

- Supabase sichert täglich (Pro-Tarif), optional mit Wiederherstellung auf beliebige Zeitpunkte (PITR): Supabase → Database → Backups.
- Zusätzliche Sicherung vor größeren Umbauten (mit installiertem PostgreSQL-Client):
  ```bash
  pg_dump "$DATABASE_URL" --schema=public --no-owner --format=custom --file=konfig-$(date +%F).dump
  ```
  Die Datei enthält Kundendaten: verschlüsselt ablegen, nicht ins Repository.

## 6. Fehlermeldungen beim Veröffentlichen

| Meldung | Ursache | Lösung |
|---|---|---|
| „A Serverless Function has an invalid name“ | Leerzeichen im Ordnerpfad der Funktion | Live-Ordner `schaefer-konfigurator-live` und identisches Root Directory in Vercel verwenden; neuesten Commit von `main` deployen |
| „Es fehlen Repository-Secrets …“ | GitHub-Secrets nicht gesetzt | Abschnitt 1, Schritt 6 |
| „Formatprüfung fehlgeschlagen“ | Zeichensalat, Leerzeichen, Syntaxfehler oder fehlendes Inhaltsverzeichnis in einer Datei | lokal `npm run check`, gemeldete Datei:Zeile korrigieren |
| Seite zeigt „Zugangsschutz nicht eingerichtet“ | `ZUGANG_PASSWORT`/`ZUGANG_SCHLUESSEL` fehlen | Abschnitt 1, Schritt 4, danach neu veröffentlichen |
| API meldet „Die Umgebung ist noch nicht vollständig eingerichtet“ | `DATABASE_URL` oder `BLOB_READ_WRITE_TOKEN` fehlen | Supabase/Blob einrichten (Schritte 2–4); der Hinweistext nennt die fehlende Variable |
| „self-signed certificate in certificate chain“ im Funktionsprotokoll | `server/certs/` nicht im Deployment oder falsches `DATABASE_CA_CERT` | `vercel.json → includeFiles` prüfen bzw. `DATABASE_CA_CERT` entfernen/korrigieren |
| Registrierung oder „Passwort vergessen“: „Der E-Mail-Versand ist … noch nicht eingerichtet“ | `SMTP_HOST` fehlt | SMTP-Variablen aus Abschnitt 1 setzen, neu veröffentlichen |
| „Die E-Mail konnte gerade nicht gesendet werden“ | SMTP-Anbieter nicht erreichbar oder Zugangsdaten falsch | Funktionsprotokoll (`E-Mail … nicht gesendet`) und Protokoll im Mitarbeiterbereich (Eintrag `mail-fehler`) prüfen |
| Upload: „Der Upload wurde abgelehnt“ | Dateityp/Größe nicht erlaubt | JPG/PNG/WebP bis 25 MB, GLB bis 150 MB |


## 7. GLB-Decoder vor einer Veröffentlichung prüfen (17.10.2026)

Der Draco-Decoder wird aus dem installierten Paket als WASM-Bytes geladen. `vercel.json` schließt `node_modules/draco3dgltf/*.wasm` ausdrücklich in die Funktion ein. `npm run build` prüft, dass der Decoder installiert, gültig und im Manifest enthalten ist. Damit darf ein fehlendes Decoder-Artefakt nicht erst bei einem Kundenupload auffallen.

Vor Veröffentlichung `npm ci`, `npm test`, `npm run typecheck`, `npm run check` und `npm run build` ausführen. In der tatsächlichen Vercel-Vorschau anschließend ein unkomprimiertes und ein Draco-komprimiertes GLB hochladen und beide Varianten abrufen. Ein lokaler Erfolg bestätigt noch nicht den Inhalt des veröffentlichten Funktionspakets. Fehler `modell_werkzeuge` mit Referenz im Funktionsprotokoll prüfen; kein erneuter Export einer gültigen Datei als pauschale Lösung.

Technischer Hintergrund: [Vercel: Dateien in Funktionen einschließen](https://vercel.com/kb/guide/how-can-i-use-files-in-serverless-functions).

## 8. E-Mail über Microsoft 365 (Absender @schaefer-werke.de, 01.12.2026)

schaefer-werke.de läuft über Microsoft 365 und ist streng abgesichert (SPF `-all`, DMARC `quarantine`). E-Mails mit Absender `…@schaefer-werke.de` kommen deshalb nur zuverlässig an, wenn sie **über Microsoft 365 selbst** verschickt werden – ein fremder Versanddienst (Resend, Brevo …) landet im Spam oder wird abgewiesen. Microsoft erlaubt SMTP nicht mehr mit einfachem Passwort; der Konfigurator meldet sich deshalb per OAuth an (App-Registrierung, Berechtigung `SMTP.SendAsApp`).

**Was die IT von SCHÄFER einmalig einrichtet** (Microsoft-365-Verwaltung, braucht Administratorrechte):
1. **Entra ID → App-Registrierungen → Neue Registrierung**, Name z. B. „SCHÄFER Konfigurator E-Mail“, nur dieses Verzeichnis. Notieren: **Anwendungs-ID (Client)** und **Verzeichnis-ID (Mandant)**.
2. **Zertifikate & Geheimnisse → Neuer geheimer Clientschlüssel** (Ablauf z. B. 24 Monate, Termin vormerken). Den **Wert** sofort notieren – er wird nur einmal angezeigt.
3. **API-Berechtigungen → Berechtigung hinzufügen → APIs, die meine Organisation verwendet → „Office 365 Exchange Online“ → Anwendungsberechtigungen → `SMTP.SendAsApp`**, danach **„Administratorzustimmung erteilen“**.
4. In Exchange Online PowerShell die App als Dienstprinzipal anlegen und ihr **nur dieses eine Postfach** freigeben (die Objekt-ID steht unter **Unternehmensanwendungen** bei der App, nicht unter App-Registrierungen):
   ```powershell
   Connect-ExchangeOnline
   New-ServicePrincipal -AppId <Anwendungs-ID> -ObjectId <Objekt-ID aus Unternehmensanwendungen> -DisplayName "SCHÄFER Konfigurator E-Mail"
   Add-MailboxPermission -Identity "jheinbach@schaefer-werke.de" -User <Objekt-ID> -AccessRights FullAccess
   Set-CASMailbox -Identity "jheinbach@schaefer-werke.de" -SmtpClientAuthenticationDisabled $false
   ```
   Die letzte Zeile schaltet das Senden per SMTP für genau dieses Postfach ein (ist es im ganzen Mandanten abgeschaltet, bleibt das so).

**Was in Vercel eingetragen wird** (Projekt → Settings → Environment Variables, Production und Preview), danach neu veröffentlichen:

| Variable | Wert |
|---|---|
| `SMTP_HOST` | `smtp.office365.com` |
| `SMTP_PORT` | `587` |
| `SMTP_BENUTZER` | `jheinbach@schaefer-werke.de` (das Postfach, das sendet) |
| `MAIL_ABSENDER` | `SCHÄFER Konfigurator <jheinbach@schaefer-werke.de>` |
| `SMTP_M365_TENANT` | Verzeichnis-ID (Mandant) oder `schaefer-werke.de` |
| `SMTP_M365_APP_ID` | Anwendungs-ID (Client) |
| `SMTP_M365_GEHEIMNIS` | Wert des geheimen Clientschlüssels (als „Sensitive“ markieren) |
| `MAIL_ANTWORT_AN` | optional, z. B. ein Vertriebspostfach – sonst gehen Antworten von Kunden an den Absender |

`SMTP_PASSWORT` bleibt leer. Die Werte nie ins Repository oder in Chats schreiben.

**Prüfen:** lokal dieselben Werte in `.env.local` eintragen und `npm run mail:vorschau -- --senden eigene@adresse.de` ausführen – das sendet die Eingangsbestätigung mit drei Beispiel-Spinden wirklich. Online zeigt ein Fehlschlag einen Eintrag `mail-fehler` im Protokoll des Mitarbeiterbereichs (mit der Meldung von Microsoft). Häufige Meldungen: `AADSTS7000215` (Geheimnis falsch oder abgelaufen), `535 5.7.3` / `5.7.139` (SMTP für das Postfach abgeschaltet oder Schritt 4 fehlt), `554 5.2.252 SendAsDenied` (Absender in `MAIL_ABSENDER` ist ein anderes Postfach als `SMTP_BENUTZER`).

**Empfehlung:** Statt des persönlichen Postfachs ein eigenes Postfach wie `konfigurator@schaefer-werke.de` (geteiltes Postfach, ohne Lizenz) verwenden – dann hängt der Versand nicht an einer Person. Es reicht, in Schritt 4 und in Vercel die Adresse zu tauschen.

**Übergangslösung Gmail (Stand 09.12.2026, bis Microsoft 365 eingerichtet ist):** In Vercel stehen `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_BENUTZER` und `MAIL_ABSENDER` mit derselben Gmail-Adresse. Google nimmt dort **kein normales Passwort** an, nur ein **App-Passwort** (Konto mit Bestätigung in zwei Schritten): myaccount.google.com/apppasswords → Name z. B. „SCHÄFER Konfigurator“ → das 16-stellige Passwort als `SMTP_PASSWORT` in Vercel eintragen (Production **und** Preview, „Sensitive“), danach neu veröffentlichen. Leerzeichen aus der Google-Anzeige dürfen mit eingefügt werden, der Server entfernt sie bei Gmail. Fehlerbild bei falschem oder widerrufenem Passwort im Protokoll: `mail-fehler … 535-5.7.8 Username and Password not accepted`. Die Anfrage selbst wird auch ohne E-Mail gespeichert (Mitarbeiterbereich, Vorgänge).

**Alle E-Mails ansehen:** `npm run mail:vorschau` schreibt jede Vorlage mit Beispieldaten nach `data/mail-vorschau/index.html` (auch in schmalem Fenster prüfen – so sieht es auf dem Handy aus).
