# IT-Sicherheit – SCHÄFER Konfigurator Live

Stand: 14.10.2026 · gilt für den Ordner `schaefer-konfigurator-live`

## Inhalt

1. [Schutzziele und Grundsätze](#1-schutzziele-und-grundsätze)
2. [Übersicht der Maßnahmen](#2-übersicht-der-maßnahmen)
3. [Zugangsschutz für die Entwicklungsphase](#3-zugangsschutz-für-die-entwicklungsphase)
4. [Konten, Passwörter, Sitzungen](#4-konten-passwörter-sitzungen)
5. [Rechte: Wer sieht was?](#5-rechte-wer-sieht-was)
6. [Schutz der Anwendung (Web-Sicherheit)](#6-schutz-der-anwendung-web-sicherheit)
7. [Daten: Datenbank, Dateien, Geheimnisse](#7-daten-datenbank-dateien-geheimnisse)
8. [Uploads (Bilder und 3D-Modelle)](#8-uploads-bilder-und-3d-modelle)
9. [Veröffentlichung und Lieferkette](#9-veröffentlichung-und-lieferkette)
10. [Protokoll und Nachvollziehbarkeit](#10-protokoll-und-nachvollziehbarkeit)
11. [Datenschutz (DSGVO)](#11-datenschutz-dsgvo)
12. [Bekannte Restrisiken und offene Punkte](#12-bekannte-restrisiken-und-offene-punkte)
13. [Checkliste vor dem öffentlichen Start](#13-checkliste-vor-dem-öffentlichen-start)
14. [Was tun bei einem Sicherheitsvorfall?](#14-was-tun-bei-einem-sicherheitsvorfall)
15. [Nachweise (Tests)](#15-nachweise-tests)

---

## 1. Schutzziele und Grundsätze

| Schutzziel | Bedeutet hier |
|---|---|
| **Vertraulichkeit** | Kundendaten, Preise, Rabatte und noch nicht veröffentlichte Produkte (z. B. ein neuer Spind vor der Markteinführung) sieht nur, wer sie sehen darf. |
| **Integrität** | Niemand kann Preise, Konfigurationen oder Produkte unbemerkt verfälschen; gleichzeitiges Bearbeiten überschreibt nichts. |
| **Verfügbarkeit** | Die Anwendung läuft auf Vercel (redundant), Daten liegen in einer verwalteten Datenbank mit Sicherung. |
| **Nachvollziehbarkeit** | Anmeldungen, Freischaltungen, Freigaben und Veröffentlichungen sind protokolliert. |

Grundsätze:

- **Geringste Rechte**: Jede Rolle sieht nur, was sie für ihre Arbeit braucht (Vertrieb nur eigene Kunden, Produktmanagement keine Kundendaten).
- **Dem Browser wird nichts geglaubt**: Preise, Stücklisten, Nummern und Rechte berechnet bzw. prüft ausschließlich der Server.
- **Fail closed**: Fehlt eine Sicherheitseinstellung, bleibt die Seite gesperrt, statt offen zu laufen.
- **Keine Geheimnisse im Code**: Passwörter und Schlüssel stehen nur in Umgebungsvariablen (Vercel bzw. `.env.local`, das nicht ins Repository gelangt).
- **Verständliche Fehler ohne Interna**: Nutzer sehen „was ist passiert / was tun“, aber nie Stacktraces, SQL oder Dateipfade.

## 2. Übersicht der Maßnahmen

| Bereich | Maßnahme | Wo im Code |
|---|---|---|
| Gesamte Seite | Entwickler-Zugangsschutz mit HMAC-signiertem Cookie, Middleware + zweite Prüfung im Server | `middleware.js`, `shared/gate-token.js`, `server/app.js` |
| Anmeldung | scrypt-Passworthashes, Drossel nach 6 Fehlversuchen (Konto **und** Adresse), keine Auskunft über existierende Konten | `server/lib/auth.js`, `server/api/auth.js` |
| Sitzungen | Zufallstoken (256 Bit), HttpOnly, Secure, SameSite=Lax, `__Host-`-Präfix; in der DB nur SHA-256 | `server/lib/auth.js` |
| Mitarbeiterkonten | Selbstregistrierung nur als „wartet“, Freischaltung durch Verwaltung; optional nur Firmen-Domains | `server/api/auth.js`, `server/api/staff.js` |
| Rechte | Rollen Verwaltung / Produktmanagement / Vertrieb; Datensatz-Sichtbarkeit pro Betreuer | `server/lib/auth.js`, `server/lib/permissions.js`, `server/lib/data/quoteService.js` (`staffScope`, `loadForUser`), `server/lib/data/customerService.js` (`loadVisible`) |
| CSRF | Ändernde Aufrufe nur mit Kopfzeile `X-SKP: 1` und gleicher Herkunft (Origin) | `server/app.js` |
| XSS | Ausgaben werden konsequent maskiert (`esc`), Content-Security-Policy ohne fremde Quellen | `public/assets/js/*`, `server/lib/http.js`, `vercel.json` |
| SQL-Injection | Ausschließlich parametrisierte Abfragen | `server/lib/db.js` und alle Aufrufer |
| Konflikte | Revisionen bei Produkten und Konfigurationen – veraltete Stände werden abgelehnt statt überschrieben | `server/lib/data/catalogService.js`, `server/lib/data/quoteService.js`, `save_quote_atomic` (SK409) |
| Preise | Server rechnet Stückliste/Preise neu; gespeicherte Angebote ändern sich nicht nachträglich | `server/lib/data/ruleEngineService.js`, `server/lib/data/quoteService.js`, Trigger auf `quote_items` |
| Uploads | Typ-Whitelist, Größenlimits, Khronos-Validierung, Bilder neu kodiert, privater Speicher | `server/lib/assets.js`, `server/lib/glb-*.js`, `server/lib/storage.js` |
| Exporte | Schutz vor Formel-Einschleusung in CSV (Excel) | `server/lib/tables.js` |
| Transport | HTTPS mit HSTS, TLS zur Datenbank (Zertifikat wird geprüft) | `vercel.json`, `server/lib/db.js` |
| Lieferkette | Feste Versionen + Lockfile, `npm audit` in jeder Prüfung, GitHub-Actions auf Commit gepinnt | `package.json`, `.github/workflows/konfig-live.yml` |
| Suchmaschinen | `noindex` solange die Seite nicht öffentlich ist | `server/lib/http.js`, `middleware.js` |

## 3. Zugangsschutz für die Entwicklungsphase

Solange die Umgebung nicht für Kunden freigegeben ist, ist **die ganze Seite** hinter einem Entwicklerpasswort:

- Ohne gültiges Cookie zeigt jede Seite nur die Zugangsseite; Dateien und Schnittstellen antworten mit 401.
- Das Cookie enthält **nicht** das Passwort, sondern eine HMAC-SHA-256-Signatur über das Ablaufdatum (Standard 7 Tage). Ohne `ZUGANG_SCHLUESSEL` lässt es sich nicht fälschen; nur die eindeutige Schreibweise der Signatur wird angenommen.
- Das Passwort wird in konstanter Zeit verglichen; Fehlversuche werden gedrosselt (6 je 15 Minuten und Adresse) und protokolliert.
- Fehlen `ZUGANG_PASSWORT` oder `ZUGANG_SCHLUESSEL` auf Vercel, bleibt die Seite gesperrt (503 mit Erklärung) – sie wird nie „aus Versehen“ öffentlich.
- **Alle ausgegebenen Zugänge sofort ungültig machen:** `ZUGANG_SCHLUESSEL` in Vercel ändern und neu veröffentlichen.
- Öffentlicher Start: `ZUGANG_AKTIV=0` setzen (bewusste Entscheidung, siehe Checkliste).

**Einmal-Zugangscodes (seit 14.10.2026):** Die Verwaltung legt im Mitarbeiterbereich unter „Zugangscodes“ Codes für Personen an, die die Vorschau ansehen sollen, ohne das Entwicklerpasswort zu kennen.

- Code: 12 Zeichen ohne verwechselbare Zeichen (≈ 2^59 Möglichkeiten), zusätzlich gedrosselt wie das Passwort. In der Datenbank steht nur der SHA-256-Hash; der Klartext wird genau einmal beim Anlegen angezeigt.
- Einlösen ist **einmalig** (ein atomares Datenbank-Update – bei zwei gleichzeitigen Versuchen gewinnt genau einer) und nur innerhalb des Einlösezeitraums (1–30 Tage). Danach gilt der Zugang auf diesem Gerät für die gewählte Dauer (Standard **1 Stunde**, wählbar 15 Min. bis 8 Std.).
- Das Cookie (`v2`) ist wie beim Passwort signiert und enthält zusätzlich die Code-Nummer; Ablaufzeit und Cookie-Lebensdauer entsprechen der Zugangsdauer.
- **Widerrufen** beendet einen laufenden Zugang: Die Schnittstellen prüfen bei jedem Aufruf in der Datenbank, ob der Code noch gilt, und löschen ein ungültiges Cookie. Die Vercel-Middleware prüft ohne Datenbank nur Signatur und Ablauf – bereits geladene statische Seiten bleiben also höchstens bis zum Ablauf sichtbar, funktionieren aber ohne Schnittstellen nicht.
- Konten, die während eines Code-Zugangs angelegt werden (Kundenregistrierung, Antrag auf Mitarbeiterkonto), merken sich den Code. Die Verwaltung sieht sie gesammelt und kann sie öffnen, sperren, mit Passwort-Link versorgen oder löschen. Mitarbeiterkonten brauchen weiterhin die Freischaltung.
- Ein Konto ersetzt den Zugangsschutz nicht: Nach Ablauf des Codes braucht die Person für einen erneuten Besuch einen neuen Code (oder das Passwort).

Warum nicht Vercels eigener Passwortschutz? Der ist an den kostenpflichtigen Pro-Plan mit Zusatzoption gebunden und schützt nur die Seiten, nicht zusätzlich die Schnittstellen. Die eigene Lösung ist kostenlos, testbar und schützt beides.

## 4. Konten, Passwörter, Sitzungen

- **Passwortregel**: mind. 10 Zeichen, nicht nur Ziffern, keine trivialen Folgen, nicht der Name aus der E-Mail.
- **Speicherung**: scrypt (N = 32768, r = 8, p = 1, 16 Byte Salz). Kein Klartext, keine umkehrbare Verschlüsselung.
- **Anmeldung**: gleiche Fehlermeldung, ob Konto existiert oder nicht; gleiche Rechenzeit (Vergleich mit Platzhalter-Hash). Der Kontostatus („wartet auf Freischaltung“) wird erst nach korrektem Passwort genannt.
- **Drossel**: in der Datenbank (wirkt über alle Server-Instanzen): 6 Fehlversuche je 15 Minuten → 15 Minuten Sperre, getrennt nach Konto und Netzwerkadresse. Die Adresse wird nur auf Vercel aus Kopfzeilen gelesen (dort nicht fälschbar).
- **Sitzungen**: 12 Stunden (Mitarbeiter) bzw. 14 Tage (Kunden). Passwortwechsel, Sperre oder Rollenwechsel beenden alle anderen Sitzungen sofort.
- **Mitarbeiter-Registrierung**: Jeder kann ein Konto *beantragen*; es bleibt „wartet“, bis die Verwaltung es freischaltet und die Rolle wählt. Optional `MITARBEITER_DOMAINS` (nur Firmenadressen). Das erste Verwaltungskonto entsteht über `ERSTER_ADMIN_EMAIL` (nur solange es noch keine Verwaltung gibt) oder `npm run admin`.
- **Kunden**: Einladung durch den Vertrieb (Einmal-Link, 14 Tage) oder Selbstregistrierung (abschaltbar mit `KUNDEN_REGISTRIERUNG=0`). Honigtopf-Feld und Drossel gegen automatisierte Registrierungen.
- **Einmal-Links** (Einladung, Passwort neu setzen): 192 Bit Zufall, in der DB nur als Hash, nur einmal nutzbar, ältere Links derselben Art werden ungültig. Der Server verschickt **keine E-Mails**; der Link wird der betreuenden Person angezeigt und von ihr weitergegeben.

## 5. Rechte: Wer sieht was?

| | Verwaltung | Produktmanagement | Vertrieb | Kunde |
|---|---|---|---|---|
| Team freischalten, Rollen | ✔ | – | – | – |
| Alle Kunden/Konfigurationen | ✔ | – | – | – |
| Eigene Kunden + Konfigurationen | ✔ | – | ✔ | – |
| Eingang (neue Anfragen ohne Betreuung) | ✔ | – | ✔ (übernehmen) | – |
| Produkte anlegen/ändern | ✔ | ✔ | – (nur ansehen) | – |
| Produkte veröffentlichen | ✔ | ✔ | – | – |
| Unveröffentlichte Modelle/Bilder | ✔ | ✔ | ✔ | – |
| Eigene und freigegebene Konfigurationen | – | – | – | ✔ |
| Protokoll | ✔ | – | – | – |

Fremde Datensätze werden wie „nicht gefunden“ behandelt – es lässt sich nicht einmal erkennen, dass es sie gibt. Interne Notizen und Kontaktdaten aus Gast-Anfragen sieht der Kunde nie.

## 6. Schutz der Anwendung (Web-Sicherheit)

- **CSRF**: Jeder ändernde Aufruf braucht `X-SKP: 1` und dieselbe Herkunft; fremde Seiten können das nicht setzen. Cookies zusätzlich `SameSite=Lax`.
- **XSS**: Alle Inhalte aus Datenbank/Eingaben werden vor der Ausgabe maskiert. Die Content-Security-Policy erlaubt Skripte nur von der eigenen Seite (Inline nötig, weil der Konfigurator eine Seite ist); `object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'self'`. Hochgeladene Dateien werden mit `Content-Security-Policy: sandbox` und `nosniff` ausgeliefert.
- **Weitere Kopfzeilen**: HSTS (1 Jahr), `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: same-origin`, `Cross-Origin-Opener-Policy`, `Permissions-Policy` (Kamera, Mikrofon, Standort, Zahlung aus).
- **Eingaben**: Größenlimits je Schnittstelle (413 mit Erklärung), Längenbegrenzung aller Textfelder, Prüfung von E-Mail, Kundennummer, Rabatt (0–60 %), Mengen (1–9999).
- **Fehlerbehandlung**: Unerwartete Fehler → allgemeine Meldung mit Lösungsweg; Details nur im Server-Log (Vercel Logs).

## 7. Daten: Datenbank, Dateien, Geheimnisse

- **Datenbank**: PostgreSQL bei Supabase (Projekt `ptjyuuzmysfyryaprtop`, Region West EU/Irland). Verbindung nur per TLS mit Zertifikatsprüfung (eingebautes Supabase-Stammzertifikat, überschreibbar mit `DATABASE_CA_CERT`). Lokal und in Tests PGlite (gleiche SQL-Sprache).
- **Row Level Security** auf allen Tabellen ohne Freigabe-Policy; `anon`/`authenticated` ohne Rechte → die Supabase-Daten-API liefert nichts. Zugriff ausschließlich über den Server (Tabellenbesitzer); fachliche Rechte prüft der Service-Layer.
- **Integrität in der Datenbank**: freigegebene Produktversionen, gespeicherte Angebotspositionen und abgeschlossene Vorgänge sind per Trigger unveränderlich; Geld als NUMERIC mit CHECK-geprüften Formeln; Katalog-Projektion schreibgeschützt.
- **Migrationen**: nummerierte Dateien `supabase/migrations/`; laufen in einer Transaktion unter einer Datenbanksperre, damit parallel startende Instanzen nichts doppelt ändern.
- **Dateien**: privater Vercel-Blob-Speicher – keine öffentlich erreichbaren Adressen. Auslieferung nur über `/media/…` nach Rechteprüfung; Entwürfe nur für Mitarbeiter.
- **Geheimnisse**: nur als Vercel Environment Variables (verschlüsselt gespeichert) bzw. lokal `.env.local` (per `.gitignore` ausgeschlossen). Die AgentHub-GitHub-Sicherung schließt Zugangsdaten-Dateien zusätzlich aus.
- **Sicherung**: Supabase-Backups (Pro: täglich, optional PITR). Vor größeren Änderungen zusätzlich `pg_dump` (siehe `docs/VEROEFFENTLICHEN.md`). Testdaten aus `supabase/seed.sql` nie in die Produktion.

## 8. Uploads (Bilder und 3D-Modelle)

- Erlaubt: JPG, PNG, WebP (≤ 25 MB) und GLB (≤ 150 MB). **Nicht** erlaubt: SVG, HTML, PDF, ZIP (können Skripte enthalten bzw. sind nicht nötig).
- Bilder werden vollständig neu kodiert (WebP, max. 2400 px). Dabei entfallen Metadaten wie GPS-Position oder Kamera; versteckte Inhalte werden verworfen.
- GLB: Khronos-Validator vor und nach der Optimierung (0 Fehler Pflicht), keine externen Verweise (würden Daten an fremde Server verraten), neu geschrieben mit glTF-Transform.
- Upload auf Vercel direkt in den privaten Blob-Speicher mit kurzlebigem Token, das nur Mitarbeiter mit Recht „Medien“ bekommen (Dateityp und Größe im Token festgelegt).

## 9. Veröffentlichung und Lieferkette

- Veröffentlichen nur über GitHub Actions nach bestandener Prüfung (Format, Typen, 50 Tests, `npm audit`). Jede Veröffentlichung ist mit Person, Zeit und Commit belegt.
- Actions auf feste Commit-Kennungen gepinnt, Repository-Token nur mit Leserecht, keine Secrets für Pull-Requests aus Forks.
- Abhängigkeiten mit festen Versionen und `package-lock.json`; nur Versionen, die mindestens zwei Wochen alt sind (Schutz vor frisch kompromittierten Paketen).
- Vercel-Token nur für das Team, mit Ablaufdatum anlegen; bei Verlust sofort widerrufen.

## 10. Protokoll und Nachvollziehbarkeit

Protokolliert werden u. a.: Anmeldungen und Fehlversuche (mit Adresse), Zugangsschutz-Fehlversuche, Registrierungen, Freischaltungen, Rollenwechsel, Sperren, Einladungen, Passwortlinks, Kunden anlegen/ändern, Konfiguration teilen, Statuswechsel, Produktfreigaben, Uploads. Ansicht für die Verwaltung unter **Protokoll**. Einträge können über die Oberfläche nicht geändert oder gelöscht werden.

## 11. Datenschutz (DSGVO)

- Gespeicherte personenbezogene Daten: Name, E-Mail, Telefon, Firma/Adresse der Kunden; Name/E-Mail der Mitarbeiter; Netzwerkadresse und Browserkennung bei Sitzungen und im Protokoll.
- Einwilligung bei Gast-Anfragen und Kundenregistrierung (Pflichtfeld mit Link zur Datenschutzerklärung).
- Datensparsamkeit: Vertrieb sieht nur eigene Kunden; Produktmanagement keine Kundendaten; Bilder ohne Metadaten.
- **Vor dem Produktivbetrieb mit echten Kundendaten zu klären** (Datenschutz-/IT-Verantwortliche von SCHÄFER): Auftragsverarbeitungsverträge (AVV/DPA) mit Vercel und Supabase, Regionen (Funktionen `fra1`, Datenbank `eu-central-1`, Blob-Speicher in der EU), Löschfristen für Protokoll und inaktive Konten, Eintrag im Verzeichnis der Verarbeitungstätigkeiten.

## 12. Bekannte Restrisiken und offene Punkte

| Punkt | Bewertung | Empfehlung |
|---|---|---|
| Keine E-Mail-Bestätigung bei Registrierung | Mitarbeiterkonten brauchen ohnehin die Freischaltung; Kundenkonten könnten mit fremder Adresse angelegt werden | E-Mail-Dienst anbinden (z. B. über SCHÄFER-SMTP) und Adresse bestätigen lassen |
| Keine Zwei-Faktor-Anmeldung | Für Vertrieb/Verwaltung mittleres Risiko | Vor öffentlichem Start: SSO über Microsoft Entra ID (SCHÄFER-Konten) oder TOTP ergänzen |
| `'unsafe-inline'` in der CSP | Nötig für den Konfigurator als Einzelseite; durch konsequentes Maskieren abgefedert | Später Skript-Hashes/Nonces einführen |
| Registrierung verrät, ob eine Kunden-E-Mail schon existiert | geringes Risiko, gedrosselt | akzeptiert (übliche Abwägung zugunsten verständlicher Meldungen) |
| Vercel Hobby-Plan | Laut Vercel-Bedingungen nur für nicht-kommerzielle Nutzung | Für den Betrieb für SCHÄFER auf **Vercel Pro** wechseln |
| Streaming großer Modelle über die Funktion | Web-Varianten sind meist < 5 MB; sehr große Ultra-Varianten noch nicht unter Last getestet | Nach erster Veröffentlichung mit großem Modell prüfen |
| Datenbank-Rolle mit vollen Rechten | Die Anwendung verbindet sich als Besitzer `postgres` (nötig für Migrationen beim Start) | Für Produktion Migrationen getrennt ausführen (`npm run migrate`) und der Anwendung eine eigene Besitzer-Rolle ohne Superuser-Rechte geben |

## 13. Checkliste vor dem öffentlichen Start

- [ ] Vercel **Pro**, AVV mit Vercel und Supabase abgeschlossen, Regionen EU geprüft
- [ ] `MITARBEITER_DOMAINS` auf SCHÄFER-Domains gesetzt
- [ ] Alle Teammitglieder freigeschaltet, Testkonten gesperrt
- [ ] Zwei-Faktor/SSO für Mitarbeiter
- [ ] E-Mail-Bestätigung für Kundenkonten
- [ ] Impressum/Datenschutz-Links geprüft
- [ ] Sicherung (PITR) aktiv, Wiederherstellung einmal geübt
- [ ] `ZUGANG_AKTIV=0` setzen, neu veröffentlichen, danach `X-Robots-Tag` prüfen

## 14. Was tun bei einem Sicherheitsvorfall?

1. **Eindämmen**: betroffenes Konto unter *Team* bzw. *Kunden* sperren (beendet Sitzungen sofort). Bei Verdacht auf ganze Umgebung: `ZUGANG_SCHLUESSEL` ändern und neu veröffentlichen (alle Entwicklerzugänge ungültig) oder Vercel-Projekt pausieren.
2. **Geheimnisse wechseln**: Datenbank-Passwort (Supabase), `BLOB_READ_WRITE_TOKEN`, `ZUGANG_PASSWORT`, Vercel-Token in GitHub.
3. **Spuren sichern**: Protokoll (Mitarbeiterbereich) und Vercel-Logs exportieren, Zeitpunkt notieren.
4. **Informieren**: IT-Sicherheit/Datenschutz bei SCHÄFER. Bei personenbezogenen Daten gilt die 72-Stunden-Meldepflicht (Art. 33 DSGVO) – die Entscheidung trifft der Datenschutz.
5. **Beheben und nachweisen**: Ursache beheben, Test ergänzen, über GitHub veröffentlichen.

## 15. Nachweise (Tests)

`npm test` prüft u. a. (Stand 14.10.2026: 50 Tests, alle bestanden):

- Zugangsschutz sperrt Schnittstellen, falsches Passwort wird abgelehnt, Token sind fälschungssicher und laufen ab
- Einmal-Codes: nur die Verwaltung legt sie an, Klartext nie in Listen, Einlösen genau einmal, Zugang läuft nach der gewählten Zeit ab, Widerruf beendet laufende Zugänge, gefälschte Code-Nummern im Cookie wirkungslos; Konten aus Code-Zugängen werden zugeordnet und sind verwaltbar
- Rollen: Vertrieb darf weder Team verwalten noch Produkte veröffentlichen; Verwaltung kann sich nicht selbst aussperren
- Kunden sind nur für die betreuende Person sichtbar; fremde Datensätze = „nicht gefunden“
- Einladungslinks funktionieren genau einmal; interne Felder bleiben für Kunden verborgen
- Konfliktschutz: veraltete Stände werden nicht überschrieben
- Manipulierte Preise aus dem Browser sind wirkungslos
- CSRF: ohne Kopfzeile oder von fremder Herkunft abgelehnt
- Drossel nach 6 Fehlversuchen
- Uploads: unerlaubte Typen und kaputte Dateien abgelehnt; Entwurfs-Modelle für Kunden unsichtbar; Bilder ohne Metadaten neu kodiert

Was die Tests **nicht** abdecken: Last-/Penetrationstests, Verhalten unter echtem Vercel-Betrieb (wird nach der ersten Veröffentlichung geprüft), Browser-Sicherheitslücken auf Kundenseite.
