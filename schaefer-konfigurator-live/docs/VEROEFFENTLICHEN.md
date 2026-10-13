# Veröffentlichen auf Vercel (konfig.hnbdev.de)

Stand: 13.10.2026

## Inhalt

1. [Einmalige Einrichtung](#1-einmalige-einrichtung)
2. [Veröffentlichen über GitHub](#2-veröffentlichen-über-github)
3. [Erstes Verwaltungskonto](#3-erstes-verwaltungskonto)
4. [Zurück auf einen früheren Stand](#4-zurück-auf-einen-früheren-stand)
5. [Datenbank sichern und wiederherstellen](#5-datenbank-sichern-und-wiederherstellen)
6. [Fehlermeldungen beim Veröffentlichen](#6-fehlermeldungen-beim-veröffentlichen)

## 1. Einmalige Einrichtung

Reihenfolge einhalten – ohne Datenbank, Speicher und Zugangsschutz antwortet die Seite absichtlich mit „noch nicht eingerichtet“.

1. **Vercel-Projekt** im Team „jheinbach-7102's projects“ anlegen: Name `konfigurator-betriebseinrichtungen`, Framework „Other“. Die Einstellungen für Build und Ausgabe kommen aus `vercel.json`. GitHub-Repository `JHeinbach/Schaefer_Konfigurator` verbinden, Production-Branch `main`, Root Directory `schaefer-konfigurator-live` (ohne Leerzeichen), Node.js `24.x`. Bei der Git-Verbindung veröffentlicht Vercel neue Commits auf `main` automatisch; der manuelle GitHub-Workflow ist eine zusätzliche Möglichkeit.
2. **Datenbank**: Vercel → Storage → Marketplace → **Neon** → Region *Frankfurt (eu-central-1)* → mit dem Projekt verbinden. Dadurch entsteht `DATABASE_URL`. Das Schema legt die Anwendung beim ersten Aufruf selbst an.
3. **Dateispeicher**: Vercel → Storage → **Blob** → Zugriff **Private** → mit dem Projekt verbinden. Dadurch entsteht `BLOB_READ_WRITE_TOKEN`.
4. **Umgebungsvariablen** (Settings → Environment Variables, für Production *und* Preview):
   | Variable | Wert |
   |---|---|
   | `ZUGANG_PASSWORT` | Entwicklerpasswort, mind. 12 Zeichen. Nur an das Entwicklungsteam geben. |
   | `ZUGANG_SCHLUESSEL` | zufällig, mind. 32 Zeichen: `openssl rand -base64 48` |
   | `ERSTER_ADMIN_EMAIL` | E-Mail des ersten Verwaltungskontos (z. B. Jakob) |
   | `MITARBEITER_DOMAINS` | optional, z. B. `schaefer-werke.de` (kommagetrennt) |
   | `OEFFENTLICHE_URL` | `https://konfig.hnbdev.de` (für Einladungslinks) |
5. **Domain**: Projekt → Settings → Domains → `konfig.hnbdev.de` hinzufügen. Den von Vercel angezeigten DNS-Eintrag beim zuständigen DNS-Anbieter setzen; erst „Valid Configuration“ bestätigt die korrekte Zuordnung.
6. **GitHub-Secrets** im Repository `JHeinbach/Schaefer_Konfigurator` (Settings → Secrets and variables → Actions):
   - `VERCEL_TOKEN`: unter vercel.com → Account Settings → Tokens; Bereich nur „jheinbach-7102's projects“, mit Ablaufdatum.
   - `VERCEL_ORG_ID`: Team-ID (`team_…`).
   - `VERCEL_PROJECT_ID`: Projekt-ID (`prj_…`, Projekt → Settings → General).

   Per Kommandozeile (fragt den Wert verdeckt ab, er erscheint nicht im Verlauf):
   ```bash
   gh secret set VERCEL_TOKEN --repo JHeinbach/Schaefer_Konfigurator
   ```

## 2. Veröffentlichen über GitHub

1. Änderungen auf `main` pushen (oder per Pull-Request zusammenführen). Die Prüfung läuft automatisch.
2. GitHub → **Actions** → **Konfigurator Live** → **Run workflow** → Branch wählen → Ziel `vorschau` oder `produktion` → **Run workflow**.
3. Nach 2–4 Minuten steht die Adresse in der Zusammenfassung des Laufs.

Beide Entwickler mit Schreibrecht (Jakob, Philipp) können das auslösen. Schlägt die Prüfung fehl, wird nichts veröffentlicht – die Fehlermeldung steht im Lauf unter „Prüfen“.

## 3. Erstes Verwaltungskonto

Nach der ersten Veröffentlichung:

1. `https://konfig.hnbdev.de/intern` öffnen und das Entwicklerpasswort eingeben.
2. „Konto beantragen“ mit genau der E-Mail aus `ERSTER_ADMIN_EMAIL` → das Konto ist sofort Verwaltung.
3. Alle weiteren Personen beantragen ihr Konto dort ebenfalls und werden unter **Team & Freischaltung** freigegeben.

Das funktioniert nur, solange es noch keine Verwaltung gibt. Alternativ von einem Rechner mit Zugriff auf die Datenbank:
```bash
DATABASE_URL="…" npm run admin -- --email name@firma.de --name "Vor Nachname"
```

## 4. Zurück auf einen früheren Stand

- **Code**: Vercel → Deployments → älteren Stand → „Promote to Production“. Oder in GitHub den gewünschten Commit wählen und den Workflow mit diesem Branch/Commit erneut starten.
- **Produktdaten**: im Produkt-Assistenten → Schritt 6 → Versionen → „Als Entwurf zurückholen“ und erneut veröffentlichen.
- Das Datenbankschema wird nur additiv erweitert; ein älterer Code-Stand läuft mit einem neueren Schema weiter.

## 5. Datenbank sichern und wiederherstellen

- Neon hält automatisch eine Wiederherstellung auf beliebige Zeitpunkte vor (Dauer je nach Tarif): Neon-Konsole → Branches → Restore.
- Zusätzliche Sicherung vor größeren Umbauten (mit installiertem PostgreSQL-Client):
  ```bash
  pg_dump "$DATABASE_URL" --no-owner --format=custom --file=konfig-$(date +%F).dump
  ```
  Die Datei enthält Kundendaten: verschlüsselt ablegen, nicht ins Repository.

## 6. Fehlermeldungen beim Veröffentlichen

| Meldung | Ursache | Lösung |
|---|---|---|
| „A Serverless Function has an invalid name“ | Leerzeichen im Ordnerpfad der Funktion | Live-Ordner `schaefer-konfigurator-live` und identisches Root Directory in Vercel verwenden; neuesten Commit von `main` deployen |
| „Es fehlen Repository-Secrets …“ | GitHub-Secrets nicht gesetzt | Abschnitt 1, Schritt 6 |
| „Formatprüfung fehlgeschlagen“ | Zeichensalat, Leerzeichen, Syntaxfehler oder fehlendes Inhaltsverzeichnis in einer Datei | lokal `npm run check`, gemeldete Datei:Zeile korrigieren |
| Seite zeigt „Zugangsschutz nicht eingerichtet“ | `ZUGANG_PASSWORT`/`ZUGANG_SCHLUESSEL` fehlen | Abschnitt 1, Schritt 4, danach neu veröffentlichen |
| API meldet „Die Umgebung ist noch nicht vollständig eingerichtet“ | `DATABASE_URL` oder `BLOB_READ_WRITE_TOKEN` fehlen | Neon/Blob mit dem Projekt verbinden (Schritte 2–3) |
| Upload: „Der Upload wurde abgelehnt“ | Dateityp/Größe nicht erlaubt | JPG/PNG/WebP bis 25 MB, GLB bis 150 MB |
