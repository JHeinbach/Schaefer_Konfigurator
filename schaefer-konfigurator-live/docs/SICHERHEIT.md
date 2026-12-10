# IT-Sicherheit – SCHÄFER Konfigurator Live

Stand: 19.10.2026 · gilt für den Ordner `schaefer-konfigurator-live`

Konfigurator Betriebseinrichtung (`/kl26`) und Produktauswahl (`/`): eigene Prüfung mit Lasttest, Vorfilter, strenger CSP und Restrisiken in [`SICHERHEIT-BETRIEBSEINRICHTUNG.md`](SICHERHEIT-BETRIEBSEINRICHTUNG.md) (26.11.2026).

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
16. [Verfügbarkeit und Angriffsfestigkeit (seit 19.10.2026)](#16-verfügbarkeit-und-angriffsfestigkeit-seit-19102026)
17. [Bereich IT-Racks: /rack und /rack/intern (seit 26.10.2026)](#17-bereich-it-racks-rack-und-rackintern-seit-26102026)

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
| Anmeldung | scrypt-Passworthashes, Drossel: 6 Versuche je 15 Min. (Konto **und** Adresse), **atomar vor der Prüfung gezählt** (auch tausende parallele Anfragen kommen nicht durch), keine Auskunft über existierende Konten | `server/lib/auth.js`, `server/lib/data/securityService.js`, `server/api/auth.js` |
| Zwei-Faktor | TOTP (RFC 6238) für Mitarbeiter: Geheimnis AES-256-GCM-verschlüsselt (Schlüssel `TOTP_SCHLUESSEL`), jeder Code genau einmal, Wiederherstellungscodes nur als HMAC, gleiche atomare Drossel, Pflicht je Rolle per `ZWEI_FAKTOR_PFLICHT` | `server/lib/totp.js`, `server/lib/two-factor.js`, `server/lib/data/mfaService.js`, `supabase/migrations/0005_staff_totp.sql` |
| Sitzungen | Zufallstoken (256 Bit), HttpOnly, Secure, SameSite=Lax, `__Host-`-Präfix; in der DB nur SHA-256 | `server/lib/auth.js` |
| Mitarbeiterkonten | Selbstregistrierung nur als „wartet“, Freischaltung durch Verwaltung; optional nur Firmen-Domains | `server/api/auth.js`, `server/api/staff.js` |
| Rechte | Rollen Verwaltung / Produktmanagement / Vertrieb; Datensatz-Sichtbarkeit pro Betreuer | `server/lib/auth.js`, `server/lib/permissions.js`, `server/lib/data/quoteService.js` (`staffScope`, `loadForUser`), `server/lib/data/customerService.js` (`loadVisible`) |
| CSRF | Ändernde Aufrufe nur mit Kopfzeile `X-SKP: 1` und gleicher Herkunft (Origin; ohne Origin zusätzlich `Sec-Fetch-Site`) | `server/app.js` |
| XSS | Ausgaben werden konsequent maskiert (`esc`), Content-Security-Policy ohne fremde Quellen | `public/assets/js/*`, `server/lib/http.js`, `vercel.json` |
| SQL-Injection | Ausschließlich parametrisierte Abfragen | `server/lib/db.js` und alle Aufrufer |
| Konflikte | Revisionen bei Produkten und Konfigurationen – veraltete Stände werden abgelehnt statt überschrieben | `server/lib/data/catalogService.js`, `server/lib/data/quoteService.js`, `save_quote_atomic` (SK409) |
| Preise | Server rechnet Stückliste/Preise neu; gespeicherte Angebote ändern sich nicht nachträglich | `server/lib/data/ruleEngineService.js`, `server/lib/data/quoteService.js`, Trigger auf `quote_items` |
| Uploads | Typ-Whitelist, Größenlimits, Khronos-Validierung, Bilder neu kodiert, privater Speicher | `server/lib/assets.js`, `server/lib/glb-*.js`, `server/lib/storage.js` |
| Exporte | Schutz vor Formel-Einschleusung in CSV (Excel) | `server/lib/tables.js` |
| Transport | HTTPS mit HSTS, TLS zur Datenbank (Zertifikat wird geprüft) | `vercel.json`, `server/lib/db.js` |
| Lieferkette | Feste Versionen + Lockfile, `npm audit` in jeder Prüfung, GitHub-Actions auf Commit gepinnt | `package.json`, `.github/workflows/konfig-live.yml` |
| Suchmaschinen | `noindex` solange die Seite nicht öffentlich ist | `server/lib/http.js`, `middleware.js` |
| Verfügbarkeit | Zugang wird vor jedem Datenbankzugriff geprüft; `/api/status` ohne Datenbank; Pool-Fehler fangen statt abstürzen; Verbindungsaufbau wird wiederholt; Ausfall → 503 mit `Retry-After` | `server/app.js`, `server/lib/db.js` |
| Kein Datenverlust | Papierkorb: vor jedem Löschen von Kunde, Teammitglied, Konfiguration, Zugangscode, Produkt, Version oder Datei legt die Datenbank eine vollständige Kopie ab (wiederherstellbar durch die Verwaltung); Papierkorb und Protokoll unveränderlich; Leeren ganzer Tabellen gesperrt; lokaler Server ohne automatischen Reset | `supabase/migrations/0006_papierkorb.sql`, `server/lib/data/trashService.js`, `server/local.js`, `tools/daten-holen.mjs` |
| Nebenzugänge | Lese-Rolle `lokal_kopie` ohne Sitzungen, Links, Drossel, Zugangscodes; max. 3 Verbindungen | `supabase/migrations/0004_least_privilege.sql`, `server/lib/data/kopieService.js` |

## 3. Zugangsschutz für die Entwicklungsphase

Solange die Umgebung nicht für Kunden freigegeben ist, ist **die ganze Seite** hinter einem Entwicklerpasswort:

- Ohne gültiges Cookie zeigt jede Seite nur die Zugangsseite; Dateien und Schnittstellen antworten mit 401.
- Das Cookie enthält **nicht** das Passwort, sondern eine HMAC-SHA-256-Signatur über das Ablaufdatum. **Ein Browser bleibt 3 Tage drin** (`ZUGANG_TAGE`, erlaubt 1–7), danach muss das Entwicklerpasswort erneut eingegeben werden; Zugänge laufen nicht von selbst weiter. Ältere Cookies, die noch länger gelten würden (z. B. mit 7 Tagen ausgegeben), lehnen Middleware und Server sofort ab.
- **Wer ist reingekommen?** Jede Eingabe (Zugang erteilt, falsches Passwort, Sperre) wird mit Zeit, Netzadresse und Gerät protokolliert; die Verwaltung sieht die letzten 30 Tage unter „Zugangscodes“ → „Zugänge mit Entwicklerpasswort“. Ohne `ZUGANG_SCHLUESSEL` lässt es sich nicht fälschen; nur die eindeutige Schreibweise der Signatur wird angenommen.
- Das Passwort wird in konstanter Zeit verglichen; Versuche werden gedrosselt (6 je 15 Minuten und Adresse, atomar gezählt) und protokolliert.
- **Globale Obergrenze** gegen verteiltes Durchprobieren aus vielen Netzen: Nach 60 falschen Passwörtern in 15 Minuten (über alle Adressen) nimmt die Seite 15 Minuten lang **keine Passworteingabe** an. Bereits ausgegebene Zugänge und Einmal-Codes funktionieren weiter. Protokolleintrag `zugang-gesperrt`.
- `ZUGANG_AKTIV` wird in Middleware und Server gleich ausgelegt: Nur ein ausdrückliches `0`, `nein`, `false` oder `aus` schaltet den Schutz ab; Tippfehler lassen ihn an.
- Fehlen `ZUGANG_PASSWORT` oder `ZUGANG_SCHLUESSEL` auf Vercel, bleibt die Seite gesperrt (503 mit Erklärung) – sie wird nie „aus Versehen“ öffentlich.
- **Alle ausgegebenen Zugänge sofort ungültig machen:** `ZUGANG_SCHLUESSEL` in Vercel ändern und neu veröffentlichen.
- Öffentlicher Start: `ZUGANG_AKTIV=0` setzen (bewusste Entscheidung, siehe Checkliste).

**Einmal-Zugangscodes (seit 14.10.2026):** Die Verwaltung legt im Mitarbeiterbereich unter „Zugangscodes“ Codes für Personen an, die die Vorschau ansehen sollen, ohne das Entwicklerpasswort zu kennen.

- Code: 12 Zeichen ohne verwechselbare Zeichen (≈ 2^59 Möglichkeiten), zusätzlich gedrosselt wie das Passwort. In der Datenbank steht nur der SHA-256-Hash; der Klartext wird genau einmal beim Anlegen angezeigt.
- Einlösen ist **einmalig** (ein atomares Datenbank-Update – bei zwei gleichzeitigen Versuchen gewinnt genau einer) und nur innerhalb des Einlösezeitraums (1–30 Tage). Danach gilt der Zugang auf diesem Gerät für die gewählte Dauer (Standard **1 Stunde**, wählbar 15 Min. bis 8 Std.).
- Das Cookie (`v2`) ist wie beim Passwort signiert und enthält zusätzlich die Code-Nummer; Ablaufzeit und Cookie-Lebensdauer entsprechen der Zugangsdauer.
- **Widerrufen** beendet einen laufenden Zugang: Die Schnittstellen prüfen bei jedem Aufruf in der Datenbank, ob der Code noch gilt, und löschen ein ungültiges Cookie. Die Vercel-Middleware prüft ohne Datenbank nur Signatur und Ablauf – bereits geladene statische Seiten bleiben also höchstens bis zum Ablauf sichtbar, funktionieren aber ohne Schnittstellen nicht.
- Konten, die während eines Code-Zugangs angelegt werden (Kundenregistrierung, Antrag auf Mitarbeiterkonto), merken sich den Code. Die Verwaltung sieht sie gesammelt und kann sie öffnen, sperren, mit einem Code zum Passwort-Neusetzen versorgen oder löschen. Mitarbeiterkonten brauchen weiterhin die Freischaltung.
- Ein Konto ersetzt den Zugangsschutz nicht: Nach Ablauf des Codes braucht die Person für einen erneuten Besuch einen neuen Code (oder das Passwort).

Warum nicht Vercels eigener Passwortschutz? Der ist an den kostenpflichtigen Pro-Plan mit Zusatzoption gebunden und schützt nur die Seiten, nicht zusätzlich die Schnittstellen. Die eigene Lösung ist kostenlos, testbar und schützt beides.

## 4. Konten, Passwörter, Sitzungen

- **Passwortregel**: mind. 10 Zeichen, nicht nur Ziffern, keine trivialen Folgen, nicht der Name aus der E-Mail.
- **Speicherung**: scrypt (N = 32768, r = 8, p = 1, 16 Byte Salz). Kein Klartext, keine umkehrbare Verschlüsselung.
- **Anmeldung**: gleiche Fehlermeldung, ob Konto existiert oder nicht; gleiche Rechenzeit (Vergleich mit Platzhalter-Hash). Der Kontostatus („wartet auf Freischaltung“) wird erst nach korrektem Passwort genannt.
- **Drossel**: in der Datenbank (wirkt über alle Server-Instanzen): höchstens 6 Versuche je 15 Minuten → 15 Minuten Sperre, getrennt nach Konto und Netzwerkadresse. Jeder Versuch wird **vor** der Passwortprüfung in einer einzigen Datenbankanweisung gezählt; gleichzeitige Anfragen erhalten verschiedene Zählerstände, ein Massenangriff mit parallelen Anfragen bekommt also ebenfalls nur 6 Versuche. Erfolgreiche Anmeldungen geben ihren Versuch zurück (viele Kolleginnen hinter einer Firmenadresse lösen keine Sperre aus). Fehlgeschlagene Anmeldungen von Mitarbeitern **und** Kunden werden protokolliert. Die Adresse wird nur auf Vercel aus Kopfzeilen gelesen (dort nicht fälschbar).
- **Sitzungen**: 12 Stunden (Mitarbeiter) bzw. 14 Tage (Kunden). Passwortwechsel, Sperre oder Rollenwechsel beenden alle anderen Sitzungen sofort.
- **Zwei-Faktor-Anmeldung (Mitarbeiter, seit 19.10.2026)**: TOTP nach RFC 6238 mit jeder üblichen Authenticator-App (SHA-1, 6 Ziffern, 30 Sekunden, ±1 Zeitschritt Toleranz).
  - *Ablauf*: Passwort richtig → noch **keine** Sitzung, sondern ein zweiter Schritt (HttpOnly-Cookie `__Host-skl_2fa`, 10 Minuten, in der DB nur SHA-256) → Code aus der App oder Wiederherstellungscode → erst dann Sitzung. Ein gesperrtes Konto kommt auch mit gültigem Code nicht hinein.
  - *Einrichten*: im Mitarbeiterbereich unter „Zwei-Faktor“. QR-Code und otpauth-Adresse erzeugt der Server selbst (Bibliothek `qrcode-generator`, kein externer Dienst); bestätigt wird mit dem ersten Code. Danach werden andere Sitzungen beendet.
  - *Speicherung*: Geheimnis (160 Bit) nur AES-256-GCM-verschlüsselt, Schlüssel per HKDF aus `TOTP_SCHLUESSEL` (Umgebungsvariable, nie in der DB), an die Konto-ID gebunden (in ein anderes Konto kopiert unbrauchbar). Tabellen `staff_mfa`, `staff_recovery_codes`, `staff_mfa_challenges` (Migration 0005, RLS an, keine Rechte für Daten-API und `lokal_kopie`, nicht in der lokalen Kopie).
  - *Wiederverwendung*: Die DB merkt sich den zuletzt angenommenen Zeitschritt und nimmt nur größere an (eine Anweisung, auch gleichzeitig nie doppelt). Ein abgefangener Code ist damit wertlos.
  - *Wiederherstellungscodes*: 10 Stück à 50 Bit, nur einmal angezeigt, gespeichert als HMAC-SHA-256 (ohne `TOTP_SCHLUESSEL` nicht durchprobierbar), jeder genau einmal. Neue Codes nur mit aktuellem App-Code; die alten werden dabei ungültig.
  - *Drossel*: dieselbe atomare Drossel wie beim Passwort (`takeAttempt`): Schlüssel `2fa:<Konto>` und `ip:<Adresse>`, höchstens 6 Codes je 15 Minuten. Ein neuer Passwortschritt setzt den Zähler nicht zurück. Fehlversuche werden protokolliert.
  - *Pflicht*: `ZWEI_FAKTOR_PFLICHT=admin` (oder weitere Rollen bzw. `alle`). Ohne Einrichtung muss die Person sie direkt nach dem Passwort erledigen, bevor eine Sitzung entsteht; selbst abschalten ist dann gesperrt. Hinweis: Wer zu diesem Zeitpunkt das Passwort kennt, könnte die Einrichtung selbst vornehmen – Pflicht deshalb setzen, solange die Konten in eigener Hand sind, und in der Teamliste prüfen, wer „2FA an“ hat.
  - *Zurücksetzen*: Verwaltung unter *Team* („2FA zurücksetzen“, nicht für sich selbst, beendet alle Sitzungen, Protokolleintrag `zwei-faktor-zurueckgesetzt`). Notfall ohne zweite Verwaltung: `npm run admin -- --email … --zwei-faktor-aus` (neues Startpasswort, ebenfalls protokolliert).
  - *Ohne Schlüssel*: Fehlt `TOTP_SCHLUESSEL` (oder < 32 Zeichen), wird nichts eingerichtet und Konten mit Zwei-Faktor werden **nicht** ohne zweiten Faktor angemeldet (503 mit Hinweis) – lieber gesperrt als ungeschützt. Den Schlüssel nicht wechseln, solange Konten Zwei-Faktor nutzen (sonst müssen alle zurückgesetzt werden).
- **Passwort zweimal**: Bei Registrierung, Neusetzen über Code und Passwortänderung wird das Passwort zweimal eingegeben. Die Oberfläche zeigt live, ob beide übereinstimmen; der Server prüft es zusätzlich (Felder `passwortWiederholung` bzw. `wiederholung`, Fehler `passwort_ungleich`). Ein neues Passwort darf nicht dem bisherigen entsprechen.
- **Codes statt Links in E-Mails (seit 20.10.2026, Migration 0008)**: E-Mails enthalten keine Links mehr (Microsoft 365 „Sichere Links“ und ähnliche Filter schreiben Links um, rufen sie vorab auf oder stufen die E-Mail ab), sondern einen 6-stelligen Code und die Seite als Text. Eingabe über `POST /api/auth/code` mit E-Mail-Adresse und Code; der Server sucht die neueste offene Anforderung dieser Adresse (Registrierung oder Einladung/Passwort). Schutz gegen Raten: In der Datenbank steht nur SHA-256(Zeilenschlüssel:Code); jeder Versuch wird **vor** dem Vergleich atomar gezählt (`code_attempts`), nach 5 falschen Eingaben ist der Code verbraucht (5 von 1 000 000 Möglichkeiten), zusätzlich höchstens 20 Code-Eingaben je Netzadresse in 15 Minuten; Vergleich in konstanter Zeit; ein Code gilt nur mit der eigenen Adresse und nur der zuletzt gesendete. Falscher Code und Adresse ohne offenen Code ergeben dieselbe Antwort. Bei Einladung/Passwort prüft ein Aufruf ohne Passwort nur den Code (`passwortNoetig`) und setzt den Zähler danach zurück, damit Tippfehler beim Passwort den Code nicht verbrauchen. Früher versendete Links (`/api/link/…`, `/api/auth/bestaetigen/…`) funktionieren bis zu ihrem Ablauf weiter.
- **E-Mail-Bestätigung (seit 20.10.2026)**: Ein Konto entsteht erst, wenn die Person den Code aus der Bestätigungs-E-Mail eingibt. Bis dahin liegt die Registrierung in `pending_signups` (Migration 0007/0008; nur Hashes von Schlüssel und Code und der scrypt-Hash des Passworts; RLS an, keine Rechte für Daten-API und `lokal_kopie`, nicht in der lokalen Kopie). Der Code gilt 24 Stunden, wird atomar genau einmal eingelöst und durch eine neue Registrierung derselben Adresse ersetzt. Unbestätigte Anfragen erscheinen weder im Kunden-Eingang noch in der Freischaltungsliste.
- **Keine Verräter**: Registrierung und „Passwort vergessen“ antworten immer gleich – ob es ein Konto gibt, erfährt nur die Adresse selbst per E-Mail („Sie haben bereits ein Konto“ bzw. „kein Konto zu dieser Adresse“). Das Passwort wird auch bei vorhandenem Konto gehasht (gleiche Antwortzeit). Gesperrte Konten erhalten keine E-Mail.
- **Passwort vergessen (Selbstbedienung)**: Kunden im Portal und im Konfigurator, Mitarbeiter unter `/intern`. Code per E-Mail, gilt 60 Minuten, nur der neueste gilt. Neusetzen beendet alle Sitzungen, macht alle offenen Codes und Links der Person ungültig und schickt eine Hinweis-E-Mail („Ihr Passwort wurde geändert – waren Sie das nicht?“); ebenso jede Passwortänderung im Konto. Zwei-Faktor bleibt unberührt: Mitarbeiter mit Zwei-Faktor brauchen danach weiterhin ihren Code. Ein älterer Code entsperrt kein gesperrtes Konto.
- **Drossel für E-Mails**: zusätzlich zu 6 Versuchen je 15 Minuten und Netzadresse höchstens 3 Registrierungen bzw. „Passwort vergessen“ je E-Mail-Adresse in 15 Minuten (kein Zuschütten fremder Postfächer).
- **E-Mail-Versand**: über SMTP (`SMTP_HOST` …, siehe `.env.example`), nur verschlüsselt (Port 465 mit TLS oder STARTTLS erzwungen). Die in E-Mails als Text genannte Seite kommt immer aus `OEFFENTLICHE_URL` bzw. der Vercel-Adresse, nie aus der Host-Kopfzeile der Anfrage (Schutz vor „Password-Reset-Poisoning“). Absender `MAIL_ABSENDER` muss zum SMTP-Konto passen (SPF/DKIM/DMARC der Absenderdomain). Namen und Firmen werden in E-Mails maskiert, Zeilenumbrüche aus Betreffs entfernt. Fehlt SMTP online, melden Registrierung und „Passwort vergessen“ das verständlich (503); Anmelden bleibt möglich. Lokal ohne SMTP landen E-Mails im Postausgang `/api/dev/postausgang` (gibt es online nicht).
- **Mitarbeiter-Registrierung**: Jeder kann ein Konto *beantragen* und bestätigt zuerst seine E-Mail-Adresse; danach bleibt es „wartet“, bis die Verwaltung es freischaltet und die Rolle wählt (die Verwaltung erhält dazu eine E-Mail, die Person nach der Freischaltung ebenfalls). Optional `MITARBEITER_DOMAINS` (nur Firmenadressen). Das erste Verwaltungskonto entsteht über `ERSTER_ADMIN_EMAIL` (nur solange es noch keine Verwaltung gibt) oder `npm run admin`.
- **Kunden**: Einladung durch den Vertrieb (6-stelliger Code, 14 Tage, per E-Mail) oder Selbstregistrierung mit E-Mail-Bestätigung (abschaltbar mit `KUNDEN_REGISTRIERUNG=0`). Hat der Vertrieb den Kunden schon angelegt, aktiviert die Bestätigung dessen Kundenkonto (kein Doppel, die Daten des Vertriebs bleiben). Honigtopf-Feld und Drossel gegen automatisierte Registrierungen.
- **Einladung, Passwort neu setzen** (`auth_tokens`): Zeilenschlüssel mit 192 Bit Zufall und Code nur als Hash, nur einmal nutzbar (atomar eingelöst), ältere derselben Art werden ungültig. Vom Team erstellte Codes schickt der Server per E-Mail an die Person; der Mitarbeiterbereich zeigt den Code zusätzlich an (zum Weitergeben, falls die E-Mail nicht ankommt).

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

**Bereiche (seit 27.10.2026, Migration 0011):** Zusätzlich zur Rolle legt die Verwaltung unter „Team & Freischaltung“ fest, für welchen Konfigurator eine Person arbeitet: **Betriebseinrichtungen** (`/intern`), **IT Systems** (`/rack/intern`) oder **beide**. Die Verwaltung sieht immer beide. Wer nur einen Bereich hat, sieht nur dessen Produkte und Konfigurationen (Listen, Kennzahlen, Suche, Aufgaben, SAP-Export, Abruf per Nummer); der andere Mitarbeiterbereich leitet um, Schnittstellen antworten mit 403 `bereich`, Datensätze des anderen Bereichs wie „nicht gefunden“. Ohne IT Systems zeigt `/rack` einen Hinweis statt des Konfigurators. Kunden und Team bleiben gemeinsam. Bestehende Konten haben zunächst „beide“. Prüfung: `server/lib/permissions.js` (`areasOf`, `canArea`), `server/lib/auth.js` (`requireArea`), `quoteService.staffScope`.

Fremde Datensätze werden wie „nicht gefunden“ behandelt – es lässt sich nicht einmal erkennen, dass es sie gibt. Interne Notizen und Kontaktdaten aus Gast-Anfragen sieht der Kunde nie.

## 6. Schutz der Anwendung (Web-Sicherheit)

- **CSRF**: Jeder ändernde Aufruf braucht `X-SKP: 1` und dieselbe Herkunft; fremde Seiten können das nicht setzen. Cookies zusätzlich `SameSite=Lax`.
- **XSS**: Alle Inhalte aus Datenbank/Eingaben werden vor der Ausgabe maskiert. Die Content-Security-Policy erlaubt Skripte nur von der eigenen Seite (Inline nötig, weil der Konfigurator eine Seite ist); `object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'self'`. Hochgeladene Dateien werden mit `Content-Security-Policy: sandbox` und `nosniff` ausgeliefert.
- **Weitere Kopfzeilen**: HSTS (1 Jahr), `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: same-origin`, `Cross-Origin-Opener-Policy`, `Permissions-Policy` (Kamera, Mikrofon, Standort, Zahlung aus).
- **Eingaben**: Größenlimits je Schnittstelle (413 mit Erklärung), Längenbegrenzung aller Textfelder, Prüfung von E-Mail, Kundennummer, Rabatt (0–60 %), Mengen (1–9999).
- **Fehlerbehandlung**: Unerwartete Fehler → allgemeine Meldung mit Lösungsweg; Details nur im Server-Log (Vercel Logs).

## 7. Daten: Datenbank, Dateien, Geheimnisse

- **Datenbank**: PostgreSQL bei Supabase (Projekt `ptjyuuzmysfyryaprtop`, Region West EU/Irland). Verbindung nur per TLS mit Zertifikatsprüfung (eingebautes Supabase-Stammzertifikat, überschreibbar mit `DATABASE_CA_CERT`). Lokal und in Tests PGlite (gleiche SQL-Sprache).
- **Row Level Security** auf allen Tabellen ohne Freigabe-Policy; `anon`/`authenticated` ohne Rechte → die Supabase-Daten-API liefert nichts. Zugriff ausschließlich über den Server (Tabellenbesitzer); fachliche Rechte prüft der Service-Layer. Geprüft am 19.10.2026 direkt in der Datenbank: keine Tabellen-, Funktions- oder Sequenzrechte für `anon`/`authenticated`; Supabase-Sicherheitsprüfung nur mit dem erwarteten Hinweis „RLS ohne Policy“ (Absicht).
- **Lese-Rolle `lokal_kopie`** (für `npm run daten:holen`): seit Migration 0004 ohne Zugriff auf `sessions`, `auth_tokens`, `auth_throttle`, `access_codes`, seit 0005 auch ohne die Zwei-Faktor-Tabellen, und mit höchstens 3 Verbindungen. Die lokale Kopie überträgt diese Tabellen nicht. `tools/db/lese-zugang.mjs` entzieht die Rechte beim erneuten Ausführen wieder (vorher hätte das pauschale `GRANT SELECT ON ALL TABLES` sie zurückgegeben).
- **Kein Datenverlust (seit 19.10.2026, Migration 0006)**: Bevor eine Fachzeile gelöscht wird (Kunde, Teammitglied, Konfiguration samt Positionen/Merkmalen/Verlauf, Zugangscode, Produkt, Produktversion, Datei), legt ein Trigger eine vollständige Kopie in `deleted_records` ab – mit Zeitpunkt und handelnder Person. Die Verwaltung stellt im Mitarbeiterbereich unter *Papierkorb* wieder her (inkl. früherer Verknüpfungen; Sitzungen, Einladungslinks und Zwei-Faktor-Daten bewusst nicht). `deleted_records` und `audit_log` sind unveränderlich; `TRUNCATE` ist auf allen Fachtabellen gesperrt. Ausnahme nur mit der Sitzungsvariablen `skl.wartung = 'an'` (Schutz gegen Versehen und Programmfehler, nicht gegen jemanden mit vollem Datenbankzugang – dafür Supabase-Sicherung/PITR). Der lokale Server ersetzt seine Datenbank beim Start nicht mehr; `npm run daten:holen` legt den bisherigen lokalen Stand als datierte Sicherung unter `data/pglite-sicherungen/` ab.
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

Protokolliert werden u. a.: Anmeldungen und Fehlversuche (mit Adresse), Zugangsschutz-Fehlversuche, Registrierungen, Freischaltungen, Rollenwechsel, Sperren, Einladungen, Passwort-Codes, falsche Code-Eingaben (`code-fehlversuch`), Kunden anlegen/ändern, Konfiguration teilen, Statuswechsel, Produktfreigaben, Uploads. Ansicht für die Verwaltung unter **Protokoll**. Einträge können über die Oberfläche nicht geändert oder gelöscht werden.

## 11. Datenschutz (DSGVO)

- Gespeicherte personenbezogene Daten: Name, E-Mail, Telefon, Firma/Adresse der Kunden; Name/E-Mail der Mitarbeiter; Netzwerkadresse und Browserkennung bei Sitzungen und im Protokoll.
- Einwilligung bei Gast-Anfragen und Kundenregistrierung (Pflichtfeld mit Link zur Datenschutzerklärung).
- Datensparsamkeit: Vertrieb sieht nur eigene Kunden; Produktmanagement keine Kundendaten; Bilder ohne Metadaten.
- **Vor dem Produktivbetrieb mit echten Kundendaten zu klären** (Datenschutz-/IT-Verantwortliche von SCHÄFER): Auftragsverarbeitungsverträge (AVV/DPA) mit Vercel und Supabase, Regionen (Funktionen `fra1`, Datenbank `eu-central-1`, Blob-Speicher in der EU), Löschfristen für Protokoll und inaktive Konten, Eintrag im Verzeichnis der Verarbeitungstätigkeiten.

## 12. Bekannte Restrisiken und offene Punkte

| Punkt | Bewertung | Empfehlung |
|---|---|---|
| E-Mail-Versand hängt vom SMTP-Anbieter ab | Ohne SMTP sind Registrierung und „Passwort vergessen“ online abgeschaltet (Anmelden geht weiter) | SMTP-Zugang mit eigener Absenderadresse einrichten; SPF/DKIM/DMARC der Domain prüfen, damit E-Mails nicht im Spam landen |
| Zwei-Faktor für Mitarbeiter (TOTP) vorhanden, aber standardmäßig freiwillig | Ohne `ZWEI_FAKTOR_PFLICHT` und `TOTP_SCHLUESSEL` in Vercel bleibt es beim Passwort | Vor öffentlichem Start `TOTP_SCHLUESSEL` setzen und mindestens `ZWEI_FAKTOR_PFLICHT=admin`, besser `alle`; langfristig optional SSO über Microsoft Entra ID |
| Zwei-Faktor-Einrichtung bei Pflicht nur mit Passwort | Wer das Passwort eines Kontos ohne Zwei-Faktor kennt, könnte den zweiten Faktor als Erster einrichten | Pflicht früh setzen; Teamliste („2FA“) prüfen; bei Zweifel zurücksetzen und Code zum Passwort-Neusetzen neu ausgeben |
| Kunden ohne Zwei-Faktor | Kundenkonten sehen nur eigene Konfigurationen | akzeptiert; bei Bedarf später gleiches Verfahren für Kunden |
| `'unsafe-inline'` in der CSP | Nötig für den Konfigurator als Einzelseite; durch konsequentes Maskieren abgefedert | Später Skript-Hashes/Nonces einführen |
| Vercel Hobby-Plan | Laut Vercel-Bedingungen nur für nicht-kommerzielle Nutzung | Für den Betrieb für SCHÄFER auf **Vercel Pro** wechseln |
| Streaming großer Modelle über die Funktion | Web-Varianten sind meist < 5 MB; sehr große Ultra-Varianten noch nicht unter Last getestet | Nach erster Veröffentlichung mit großem Modell prüfen |
| Datenbank-Rolle mit vollen Rechten | Die Anwendung verbindet sich als Besitzer `postgres` (nötig für Migrationen beim Start) | Für Produktion Migrationen getrennt ausführen (`npm run migrate`) und der Anwendung eine eigene Besitzer-Rolle ohne Superuser-Rechte geben |

## 13. Checkliste vor dem öffentlichen Start

- [ ] Vercel **Pro**, AVV mit Vercel und Supabase abgeschlossen, Regionen EU geprüft
- [ ] `MITARBEITER_DOMAINS` auf SCHÄFER-Domains gesetzt
- [ ] Alle Teammitglieder freigeschaltet, Testkonten gesperrt
- [ ] Zwei-Faktor für Mitarbeiter: `TOTP_SCHLUESSEL` (≥ 32 Zeichen, `openssl rand -base64 48`) in Vercel gesetzt, `ZWEI_FAKTOR_PFLICHT=admin` (besser `alle`), alle Verwaltungskonten zeigen in *Team* „2FA an“; Wiederherstellungscodes sicher abgelegt
- [ ] E-Mail-Versand: `SMTP_HOST`, `SMTP_BENUTZER`, `SMTP_PASSWORT`, `MAIL_ABSENDER` und `OEFFENTLICHE_URL` in Vercel gesetzt; Registrierung, „Passwort vergessen“ und Einladung einmal mit echter Adresse durchgespielt (auch den Spam-Ordner prüfen)
- [ ] Impressum/Datenschutz-Links geprüft
- [ ] Sicherung (PITR) aktiv, Wiederherstellung einmal geübt
- [ ] `ZUGANG_AKTIV=0` setzen, neu veröffentlichen, danach `X-Robots-Tag` prüfen

## 14. Was tun bei einem Sicherheitsvorfall?

1. **Eindämmen**: betroffenes Konto unter *Team* bzw. *Kunden* sperren (beendet Sitzungen sofort). Bei Verdacht auf ganze Umgebung: `ZUGANG_SCHLUESSEL` ändern und neu veröffentlichen (alle Entwicklerzugänge ungültig) oder Vercel-Projekt pausieren.
2. **Geheimnisse wechseln**: Datenbank-Passwort (Supabase), `BLOB_READ_WRITE_TOKEN`, `ZUGANG_PASSWORT`, Vercel-Token in GitHub. Bei Verdacht auf ein kompromittiertes Handy: Zwei-Faktor des Kontos unter *Team* zurücksetzen. `TOTP_SCHLUESSEL` nur wechseln, wenn er selbst betroffen ist – danach müssen alle Konten zurückgesetzt und neu eingerichtet werden.
3. **Spuren sichern**: Protokoll (Mitarbeiterbereich) und Vercel-Logs exportieren, Zeitpunkt notieren.
4. **Informieren**: IT-Sicherheit/Datenschutz bei SCHÄFER. Bei personenbezogenen Daten gilt die 72-Stunden-Meldepflicht (Art. 33 DSGVO) – die Entscheidung trifft der Datenschutz.
5. **Beheben und nachweisen**: Ursache beheben, Test ergänzen, über GitHub veröffentlichen.

## 15. Nachweise (Tests)

`npm test` prüft u. a. (Stand 14.10.2026: 50 Tests, alle bestanden):

- Zugangsschutz sperrt Schnittstellen, falsches Passwort wird abgelehnt, Token sind fälschungssicher und laufen ab
- Einmal-Codes: nur die Verwaltung legt sie an, Klartext nie in Listen, Einlösen genau einmal, Zugang läuft nach der gewählten Zeit ab, Widerruf beendet laufende Zugänge, gefälschte Code-Nummern im Cookie wirkungslos; Konten aus Code-Zugängen werden zugeordnet und sind verwaltbar
- Rollen: Vertrieb darf weder Team verwalten noch Produkte veröffentlichen; Verwaltung kann sich nicht selbst aussperren
- Kunden sind nur für die betreuende Person sichtbar; fremde Datensätze = „nicht gefunden“
- Einladungscodes funktionieren genau einmal, höchstens 5 Fehlversuche je Code; interne Felder bleiben für Kunden verborgen
- Konfliktschutz: veraltete Stände werden nicht überschrieben
- Manipulierte Preise aus dem Browser sind wirkungslos
- CSRF: ohne Kopfzeile oder von fremder Herkunft abgelehnt
- Drossel nach 6 Fehlversuchen
- Uploads: unerlaubte Typen und kaputte Dateien abgelehnt; Entwurfs-Modelle für Kunden unsichtbar; Bilder ohne Metadaten neu kodiert

Seit 19.10.2026 zusätzlich (`tests/sicherheit.test.mjs`, insgesamt 115 Tests): 20 gleichzeitige falsche Anmeldungen bzw. Entwicklerpasswörter → höchstens 6 geprüft; Limits je Schlüssel und Rückgabe erfolgreicher Versuche; gefälschtes Zugangs-Cookie wird abgewiesen und gelöscht; CSRF ohne Origin über `Sec-Fetch-Site`; Schutz-Kopfzeilen; Erkennung von Datenbankausfällen (503 statt 500); lokale Kopie ohne Anmeldegeheimnisse.

Seit 19.10.2026 abends zusätzlich (`tests/zwei-faktor.test.mjs`, insgesamt 126 Tests): RFC-6238-Testvektoren; Verschlüsselung an Konto und Schlüssel gebunden; Einrichten mit QR-Code (SVG, ohne externen Dienst) und erstem Code, Geheimnis und Codes nie im Klartext in der DB; nach dem Passwort keine Sitzung, mit Code Sitzung; 6 falsche Codes → Sperre, auch der richtige Code hilft dann nicht; 20 gleichzeitige falsche Codes → höchstens 6 geprüft; verwendeter (auch älterer) Code abgelehnt, gleichzeitiger Verbrauch nur einmal; Wiederherstellungscode genau einmal, neue Codes nur mit App-Code; Zurücksetzen durch die Verwaltung beendet Sitzungen und wird protokolliert, Vertrieb darf es nicht, Verwaltung nicht für sich selbst; Pflicht je Rolle (Einrichtung vor der Sitzung, Abschalten gesperrt); ohne Schlüssel 503 statt Anmeldung ohne zweiten Faktor.

Zusätzlich `tests/datenschutz.test.mjs` (insgesamt 135 Tests): gelöschter Kunde, Teammitglied (samt Kundenzuordnung) und Kunden-Entwurf (samt Positionen, Merkmalen, Verlauf) kommen vollständig zurück; „gelöscht von“ stimmt; Konflikt beim Wiederherstellen verständlich; nur Verwaltung; kein TRUNCATE, Papierkorb und Protokoll unveränderlich; Migrationen ab 0006 ohne zerstörende Anweisungen; kein Reset beim lokalen Start; Aufgaben und Schnellsuche je Rolle.

Was die Tests **nicht** abdecken: Last-/Penetrationstests, Verhalten unter echtem Vercel-Betrieb (wird nach der ersten Veröffentlichung geprüft), Browser-Sicherheitslücken auf Kundenseite.

## 16. Verfügbarkeit und Angriffsfestigkeit (seit 19.10.2026)

**Im Code umgesetzt**

- Ohne gültiges Zugangs-Cookie wird eine Anfrage abgewiesen, **bevor** die Datenbank angesprochen wird (Signatur/Ablauf genügen). Eine Flut unberechtigter Anfragen belastet so weder Datenbank noch Verbindungspool. Nur Zugangscodes (`v2`) werden zusätzlich in der Datenbank auf Widerruf geprüft.
- `/api/status` antwortet ohne Datenbankzugriff – geeignet für eine externe Erreichbarkeitsüberwachung (z. B. alle 5 Minuten).
- Datenbankpool: Fehler ruhender Verbindungen werden abgefangen (vorher hätte ein solcher Fehler die ganze Server-Instanz beendet). Scheitert der **Verbindungsaufbau** (Wartung, Verbindungslimit), wird bis zu zweimal mit kurzer Pause wiederholt – sicher, weil die Anweisung die Datenbank nie erreicht hat. Abbrüche mitten in einer Anweisung werden nie wiederholt.
- Ist die Datenbank nicht erreichbar, antwortet der Server mit **503** und `Retry-After: 30` („in einer Minute erneut versuchen“) statt mit einem unerwarteten Fehler.
- Zusätzliche Kopfzeilen: `Cross-Origin-Resource-Policy: same-origin`, `X-Permitted-Cross-Domain-Policies: none`, erweiterte `Permissions-Policy`.

**In Vercel/Supabase einzustellen (außerhalb des Codes, Entscheidung Jakob)**

| Wo | Einstellung | Wirkung |
|---|---|---|
| Vercel → Firewall | Regel „Rate Limit“: `/api/zugang` 20 Anfragen/Minute je IP, `/api/auth/*` 30/Minute je IP, Aktion „Deny“ (bzw. „Challenge“) | blockt Massenanfragen schon am Rand, bevor eine Funktion startet |
| Vercel → Firewall | Bei laufendem Angriff „Attack Challenge Mode“ einschalten | nur echte Browser kommen durch |
| Vercel → Firewall | Bot-Schutz/„Bot Filter“ aktivieren | blockiert bekannte Scanner |
| Vercel → Settings → Functions | Spend Management / Ausgabenlimit | begrenzt Kosten bei Lastangriffen |
| Supabase → Database → Settings | „Enforce SSL on incoming connections“ | keine unverschlüsselten Verbindungen möglich |
| Supabase → API | Data API ausschalten (wird nicht genutzt) | keine öffentliche REST-Schnittstelle mehr |
| Supabase → Database → Backups | PITR (Pro) und eine Wiederherstellung üben | Wiederherstellung nach Fehlern oder Angriffen |
| Supabase → Database → Settings | Datenbank-Passwort lang und zufällig, nach Personalwechsel ändern | Schutz des Besitzerzugangs |
| Überwachung | externer Dienst ruft `https://konfig.hnbdev.de/api/status` auf, Alarm per E-Mail | Ausfälle früh bemerken |

**Restrisiken**

- Die globale Obergrenze der Passworteingabe kann ein Angreifer bewusst auslösen, um neue Passwort-Anmeldungen für 15 Minuten zu verhindern (bestehende Zugänge und Codes laufen weiter). Abwägung zugunsten der Vertraulichkeit; bei Bedarf über die Firewall-Regel oben abfangen.
- Zwei-Faktor-Anmeldung für Mitarbeiter fehlt weiterhin (siehe Abschnitt 12) – wichtigster nächster Schritt vor dem öffentlichen Start.

## 17. Bereich IT-Racks: /rack und /rack/intern (seit 26.10.2026)

- **Zwei Schranken für den Konfigurator:** Entwicklerpasswort (Middleware bzw. `server/app.js`) und ein Konto – Mitarbeiter **oder** Kunde (`server/lib/rack.js`). Ohne Konto erscheint nur eine Anmeldeseite ohne Konfigurator-Code; Bilder und der Rack-Katalog (`/api/katalog?bereich=rack`) antworten 401. Gastanfragen zu Rack-Produkten lehnt `/api/anfrage` ab. Nur `RACK_OEFFENTLICH=1` öffnet den Konfigurator für Gäste.
- **Mitarbeiterbereich `/rack/intern`:** dieselbe Anwendung wie `/intern` (Anmeldung mit Zwei-Faktor, Rechte je Rolle). Die Kopfzeile `X-Bereich` filtert nur Listen; jede Schnittstelle prüft Anmeldung und Rechte unverändert. Produkte werden nur im eigenen Bereich angelegt.
- **Nichts im CDN:** Seite und Bilder liegen unter `rack/`, nicht unter `public/`; Bilder `Cache-Control: private`, Seite `no-store`, alles `noindex`. Nur Dateien innerhalb `rack/assets` mit bekanntem Typ; `..`-Ausbrüche liefern 404.
- **Preise kommen nie aus dem Browser:** `server/lib/rack-engine.js` rechnet beim Speichern mit dem Katalogcode in einem abgeschotteten `node:vm`-Kontext (ohne Netz-, Datei- und Prozesszugriff, Zeitlimit beim Laden) neu und übernimmt nur bekannte Merkmale.
- **Nachweis:** `tests/rack.test.mjs`, `tests/rack-db.test.mjs`.
