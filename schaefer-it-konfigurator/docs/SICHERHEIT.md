# Sicherheit – SCHÄFER Konfigurator

Stand: Dezember 2026. Für die externe Prüfung und den Betrieb. Jede Maßnahme unten hat einen Test in `tests/` (vor allem `tests/sicherheit.test.mjs`); `npm test` muss grün sein.

**Aufbau in einem Satz:** Ein Node-Prozess ohne Framework (`server/`), PostgreSQL (oder eingebaut, PGlite), Dateien nach SHA-256 im Ordner `DATEN` oder in Vercel Blob, Oberfläche ohne Build (`app/`). Fremde Dienste im Browser gibt es nicht.

## 1. Admin-Bereich

| Angriff | Schutz | Wo |
|---|---|---|
| Ohne Konto hinein | Jede Route unter `/api/admin/…` außer Anmelden, Abmelden, Einladung prüft die Sitzung. Konten entstehen nur über einen Einladungslink (32 Zufallsbytes, nur als Hash gespeichert, 7 Tage, einmal gültig). Das erste Konto: Link nur in der Konsole beim ersten Start. | `api.js` `admin()`, `konten.js` |
| Passwort erraten | scrypt (N=32768), mindestens 12 Zeichen; 30 Versuche je Netz und 10 je Konto in 15 Minuten; gleiche Antwortzeit mit und ohne Konto. | `konten.js` |
| Zwei-Faktor | **Pflicht für jedes Konto.** Ohne eingerichtete App sind nur `/ich` und die Einrichtung erlaubt (403 `zweifaktor_noetig`), die Oberfläche zeigt nur die Einrichtung. TOTP nach RFC 6238, Geheimnis AES-256-GCM-verschlüsselt, jeder Code nur einmal. Codes: 5 Versuche je Konto in 15 Minuten, 30 je Tag. Eine eingerichtete App lässt sich nicht austauschen, nur über einen neuen Einladungslink (setzt Passwort und App zurück, beendet alle Sitzungen). | `konten.js`, `totp.js` |
| Sitzung stehlen | Cookie `__Host-admin` (über https): HttpOnly, Secure, SameSite=Strict, Path=/, **kein Domain=** – gilt nur für genau diese Adresse. Im Speicher nur der Hash. Ablauf nach 12 Stunden ohne Aktivität, spätestens 7 Tage nach der Anmeldung. | `konten.js` |
| Fremde Seite löst Aktion aus (CSRF) | Ändernde Aufrufe brauchen die Kopfzeile `X-SKP: 1` (fremde Formulare können sie nicht setzen, ohne CORS auch fremde Skripte nicht), passende `Origin`, `Sec-Fetch-Site` nicht `cross-site`; dazu SameSite=Strict. | `api.js` |
| Code aus Produktpaketen nutzt die Admin-Sitzung | Zusätzlich zum Cookie verlangt jede Admin-Schnittstelle den **Admin-Schlüssel des Tabs** (`X-Admin`, HMAC aus Sitzung und Geheimnis). Ihn bekommt nur die Seite, auf der man sich anmeldet; er liegt im sessionStorage dieses Tabs. Siehe Abschnitt 9. | `konten.js`, `app/admin/hilfen.js` |
| Admin-Seite einrahmen oder fernsteuern | `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `Cross-Origin-Opener-Policy: noopener-allow-popups`. | `http.js` |
| Einladungslinks erraten | 30 Versuche je Netz in 15 Minuten; 256-Bit-Zufall. | `api.js` |

Jedes Konto hat eine Rolle (`ROLLEN` in `konten.js`): `admin` darf alles, `produkte` pflegt Produkte und Anfragen, `anfragen` nur Anfragen, `planung` nur den IT-Planer (im Admin-Bereich sieht diese Rolle nur das eigene Konto). Jede Änderung steht im Protokoll (Team & Einstellungen).

## 2. Daten abgreifen

- **Anfragen, CSV, PDF, Team, E-Mail-Zugang, Produktversionen, ZIP-Inhalte, Teile-Varianten:** nur über `/api/admin/…`, also mit Sitzung, Zwei-Faktor und Admin-Schlüssel. Ein Test ruft jede Admin-Route ohne Anmeldung auf (401).
- **SMTP-Passwort:** verschlüsselt in der Datenbank, verlässt den Server nie (auch nicht an Admins), geht nie an einen anderen Server oder Login.
- **Entwürfe:** `/api/produkt/…?entwurf=1` und `/pakete/<produkt>/<stand>/…` einer nicht veröffentlichten Version nur mit Anmeldung und Zwei-Faktor; sonst 404. Öffentlich ist nur die veröffentlichte Version eines sichtbaren Produkts und ältere. Entwürfe tragen `Cache-Control: private, no-store` (kein CDN).
- **Preise** verlassen den Server nie über den öffentlichen Konfigurator. Nur der IT-Planer bekommt sie, und nur nach Anmeldung mit Zwei-Faktor und dem Recht `planung` (`/api/planer/preise`).
- **Vercel Blob** (nur beim Betrieb auf Vercel) ist öffentlich lesbar. Dort liegen nur Dateien von Produktpaketen (Modelle, Bilder, Texte) unter ihrer SHA-256-Prüfsumme – nicht zu erraten, aber kein Geheimnis. Kundendaten liegen nie dort. Auf dem eigenen Server gibt es das nicht: Dateien kommen nur über `/pakete/…` mit der Prüfung oben.

## 3. Produkte verändern

Hochladen, Prüfen, Übernehmen, Veröffentlichen, Ausblenden, Löschen, Datei- und Teileänderungen sind Admin-Routen (Abschnitt 1). Paketpfade prüft `pfadOk()` (nur `A–Z a–z 0–9 _ . / -`, keine `..`, keine leeren Teile, höchstens 160 Zeichen, nur `.json .js .css .md .txt .glb .webp .png .jpg .jpeg`; kein HTML, kein SVG). `/pakete/…` liest nur Einträge aus der Dateiliste einer Version (keine Dateisystempfade aus der Adresse); `/app` und `/gemeinsam` prüfen den Pfad gegen das Wurzelverzeichnis. Tests: `Abwehr: fremde Seiten, Pfadtricks, Dateiarten`.

## 4. Spam über Anfrage und Warenkorb

- **Drossel je Netz** (IPv4-Adresse oder IPv6-/64-Netz): Anfrage 6 je 15 Minuten und 30 je Tag; zusätzlich 8 je 15 Minuten je Absender-E-Mail.
- **Harte Tagesgrenzen für alle zusammen:** `ANFRAGEN_PRO_TAG` (Standard 500, darüber 429 mit Hinweis auf das Telefon) und `MAILS_PRO_TAG` (Standard 600; darüber wird nichts mehr versendet, die Anfragen stehen trotzdem im Admin-Bereich). Bestätigungen an dieselbe Adresse höchstens 5 je Tag – das Formular kann niemanden mit Mails eindecken.
- **Falle für Roboter:** unsichtbares Feld `website`; gefüllt wird nichts gespeichert und nichts versendet. Kein Captcha, keine fremden Skripte.
- **Feldlängen** serverseitig: Name 120, Firma 160, E-Mail 160 (geprüft), Telefon 60, Titel 200, Hinweis 3000, Kommentar 4000, Bilder nur `data:image/(jpeg|png|webp)` bis 400 KB, höchstens 12 Positionen, Körper höchstens 4 MB.
- **Kopfzeilen:** Name, Firma, Ort usw. werden einzeilig gemacht (Steuerzeichen entfernt); Betreff, Empfänger und Antwortadresse zusätzlich in `mail.js`; nodemailer kodiert ohnehin. Reply-To ist nur eine geprüfte E-Mail-Adresse.

## 5. Lahmlegen

- **Vorfilter im Speicher vor der Datenbank:** 600 lesende und 120 schreibende Aufrufe je Netz und Minute (`vorfilter.js`).
- **Körpergrößen:** je Route begrenzt (4 KB bis 4 MB); Uploads nur für Admins, in Teilen zu 4 MB, Datei höchstens 150 MB, Paket 400 MB.
- **Teure Vorgänge:** PDF und Bilder (sharp mit Pixelgrenze 24–64 MP) nur bei gedrosselten Anfragen oder für Admins; GLB-Verarbeitung nur für Admins. Regel-Engine linear in der Produktgröße.
- **Zeitlimits:** Kopfzeilen 30 s, ganze Anfrage 10 min (Uploads), SMTP 10–30 s. Auf Vercel `maxDuration` 300 s.
- Gegen verteilte Angriffe mit vielen Adressen hilft nur die Umgebung (Proxy-Drossel, Firewall, Vercel-Firewall) – siehe Betrieb.

## 6. Fremde Warenkörbe

Erzeugte Schlüssel: 12 Zeichen aus 32 (60 Bit, `crypto.randomBytes`). Selbst gewählte: mindestens 10 Zeichen mit Buchstabe und Zahl; ist ein Schlüssel vergeben, verlangt der Server einen stärkeren, ohne das zu verraten. Gespeichert nur als SHA-256. Keine Auflistung. Fehlversuche (Öffnen, Speichern) höchstens 30 je Netz in 15 Minuten, danach auch der richtige Schlüssel erst später.

## 7. Absprung auf die Hauptseite und Kopfzeilen

- **Cookies** ohne `Domain=`; über https mit `__Host-`-Präfix (Admin und Entwicklerzugang). Andere Adressen unter `schaefer-werke.de` können sie weder lesen noch überschreiben.
- **Keine offenen Weiterleitungen:** Ziele sind fest (`vercel.json`) oder die eigene Blob-Adresse aus der Datenbank. Kein Parameter bestimmt ein Ziel.
- **Kein CORS:** Es gibt keine `Access-Control-Allow-*`-Kopfzeilen; dazu `Cross-Origin-Resource-Policy: same-origin`.
- **CSP** auf jeder Seite: `default-src 'self'`, Skripte nur eigene (Importmap per Prüfsumme), keine Inline-Skripte, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'self'` (Admin: `'none'`).
- **Weiter:** HSTS (1 Jahr, über https), `nosniff`, `Referrer-Policy: same-origin`, COOP, `Permissions-Policy`, `X-Robots-Tag: noindex` für Admin und API.

## 8. Allgemein

- **XSS:** Alle Stellen, die Kundeneingaben in HTML setzen (Admin, E-Mails, Warenkorb), maskieren mit `esc()`; Bilder nur als geprüfte `data:image/…`. PDF: Texte als PDF-Zeichenketten mit Maskierung von `( ) \` und Steuerzeichen. CSV: Schutz vor Formeln (`= + - @` am Anfang).
- **SQL** nur mit Parametern (`$1 …`); die wenigen eingesetzten Werte sind Konstanten im Code.
- **Fehler** an den Browser ohne Interna: bei 500 nur Code und Referenz, Details nur im Server-Log.
- **Abhängigkeiten:** 12 direkte, `npm audit`: 0 Lücken (zod per `overrides` auf 4.6.7, kommt nur über Vercel-Pakete).
- **Geheimnisse im Git-Verlauf:** gesucht nach Blob-, Brevo-, GitHub-, AWS-Schlüsseln, privaten Schlüsseln, Datenbankadressen mit Passwort, `.env`-Dateien: nichts gefunden. `.env*` und `daten/` sind ausgeschlossen. (Außerhalb dieses Ordners enthält der Verlauf des Gesamtrepositorys eine Datenbankdatei der alten Plattform mit Demo-Konten `@example.invalid` – keine echten Daten.)

## 9. Produktpakete mit Code (`aufbau.js`) – ehrliche Bewertung

**Risiko:** Ein Paket enthält JavaScript, das im Browser unter derselben Adresse läuft wie Konfigurator und Admin-Bereich. Wer ein bösartiges Paket hochladen lässt (fremde Agentur, KI-Ausgabe, kompromittierter Rechner), könnte (a) bei Kunden Eingaben mitlesen und per Navigation oder über die eigenen Schnittstellen (Anfrage, Warenkorb) nach außen geben, (b) bei Admins, die den Entwurf ansehen, die Admin-Sitzung nutzen – etwa eine Einladung für sich selbst erzeugen.

**Umgesetzt:**
1. Admin-Schnittstellen verlangen den **Admin-Schlüssel des Tabs** zusätzlich zum Cookie. Seiten mit Produktcode haben ihn nicht (anderer Tab, eigener sessionStorage). Fall (b) ist damit geschlossen; Paketcode kommt höchstens an Entwürfe (reine Produktdaten).
2. Der Admin-Bereich öffnet Vorschauen ohne Rückverbindung (`noopener`; beim vorab geöffneten Fenster wird der Schlüssel beim Öffnen herausgenommen und `opener` gekappt). Die Admin-Seite verbietet Rahmen und trennt sich mit COOP `noopener-allow-popups` von öffnenden Fenstern.
3. Die Prüfung beim Hochladen **lehnt Code ab**, der `fetch`, `XMLHttpRequest`, `WebSocket`, `localStorage`, `sessionStorage`, `cookie`, `location`, `opener`, `postMessage`, `eval`, `Function`, `import()`, `innerHTML` u. ä. nennt. Das ist eine Hürde, keine Sandbox: verschleierter Code kann sie umgehen.
4. Hochladen nur für Admins mit Zwei-Faktor; jede Version ist im Protokoll, ältere lassen sich sofort wieder veröffentlichen.

**Verbleibend:** Fall (a) bleibt möglich, wenn ein Admin ein bösartiges, verschleiertes Paket veröffentlicht. Außerdem könnte Paketcode eine falsche Anmeldemaske zeigen (Phishing unter echter Adresse); in Browsern ohne `noopener-allow-popups` (Stand heute vor allem ältere Firefox/Safari) könnte er ein selbst geöffnetes Admin-Fenster mitlesen, wenn sich jemand darin anmeldet. **Betriebsregel: Pakete nur aus vertrauter Quelle hochladen und den Code vor dem Veröffentlichen ansehen.**

**Belastbare Abhilfe (offen, Aufwand ca. 2–3 Tage plus DNS/TLS bei Reaze):** Admin-Bereich auf eine eigene Adresse legen, z. B. `admin.configurator.schaefer-werke.de` (Seite `/admin` und `/api/admin/…` nur dort, Hauptadresse lehnt sie ab; Cookie nur dort). Entwurfsvorschauen laufen auf der Hauptadresse über einen kurzlebigen, signierten Vorschau-Link statt über das Admin-Cookie. Dann teilt Paketcode keine Herkunft mehr mit dem Admin-Bereich. Ein Laden der Pakete in einem `sandbox`-iframe würde auch Fall (a) abdecken, verlangt aber einen Umbau der 3D-Bühne (Szene und Paket im Rahmen, Oberfläche per `postMessage`) – deutlich mehr Aufwand.

## 10. Weitere Restrisiken

- `style-src 'unsafe-inline'` ist nötig für Inline-Stile der Oberfläche; Skripte bleiben streng begrenzt.
- Tagesgrenzen sind ein Kompromiss: Eine verteilte Flut kann das Anfrageformular bis zum nächsten Tag sperren (statt Postfächer und Datenbank zu füllen). Grenzen bei Bedarf über die Umgebung anpassen.
- Bestätigungsmails enthalten den vom Kunden eingegebenen Namen und Titel; Missbrauch für Spam ist auf 5 Mails je Empfänger und Tag begrenzt.
- Selbst gewählte Warenkorb-Schlüssel mit nur 10 Zeichen sind schwächer als erzeugte; der Warenkorb enthält aber nur Konfigurationen, keine Kontaktdaten.
- Bestehende Konten ohne Zwei-Faktor kommen nach dem Update nur noch zur Einrichtung. Wer ein Passwort eines solchen Kontos kennt, könnte die Einrichtung vorwegnehmen – deshalb nach dem Update alle Konten zeitnah einrichten lassen oder neu einladen.
- Ein Wechsel von `GEHEIMNIS` beendet alle Sitzungen und macht Zwei-Faktor und das gespeicherte SMTP-Passwort unbrauchbar (neu einrichten).

## 11. Betrieb (Hinweise für Reaze)

- **TLS:** nur https (http → https umleiten), TLS 1.2 oder neuer. `ADRESSE=https://configurator.schaefer-werke.de` **muss** gesetzt sein: Davon hängen Secure-Cookies, `__Host-`-Präfix und HSTS ab (der Server warnt beim Start im Produktivbetrieb).
- **Proxy:** Node nur intern erreichbar (z. B. an 127.0.0.1 oder im Container-Netz), nie direkt aus dem Internet. `HINTER_PROXY=1` nur dann, und der Proxy muss die echte Besucheradresse als **letzten** Eintrag in `X-Forwarded-For` anhängen (nginx: `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`). Steht davor noch ein CDN, die echte Adresse per `real_ip` herstellen – sonst zählen alle Besucher als eine Adresse und die Drosseln treffen alle. `Host` unverändert weitergeben (`proxy_set_header Host $host;`), sonst lehnt der CSRF-Schutz ab.
- **Größen und Zeiten:** `client_max_body_size 160m` nur für `/api/admin/dateien/`, sonst 5 MB; Lesezeit für Uploads ≥ 300 s; Schutz gegen langsame Verbindungen im Proxy. Zusätzliche Drossel im Proxy für `/api/` (z. B. `limit_req`) empfohlen.
- **DNS:** eigener Hostname, kein Wildcard-Eintrag, CAA-Eintrag für die genutzte Zertifizierungsstelle. Keine weitere Anwendung auf demselben Hostnamen. Für die Abhilfe in Abschnitt 9 später einen zweiten Hostnamen vorsehen.
- **Geheimnisse:** `.env` nur für den Dienst lesbar (600); `GEHEIMNIS` mindestens 32 Zufallszeichen; Ordner `DATEN` (Datenbank, Pakete, `geheimnis.txt`) verschlüsselt sichern. Externe PostgreSQL nur mit TLS (der Server prüft das Zertifikat, außer bei localhost).
- **E-Mail:** SPF, DKIM und DMARC für die Absenderdomain beim Maildienst einrichten.
- **Erstes Konto:** Der Einladungslink steht nur in der Konsole beim ersten Start; danach Zwei-Faktor einrichten (Pflicht).
- **Überwachen:** `/api/status`; im Log auf `Tagesgrenze erreicht` und viele 429 achten. Regelmäßig `npm audit` und Node-24-Updates.
- **Vercel (Übergang):** `DATABASE_URL`, `BLOB_READ_WRITE_TOKEN`, `GEHEIMNIS` sind Pflicht; https gilt dort immer. Blob ist öffentlich (Abschnitt 2).

## 12. IT-Planer: Kundenansicht über einen Link

`/planer/ansicht/<schlüssel>` zeigt einem Kunden eine Planung ohne Anmeldung (`planer/server/freigabe.js`, Tests in `tests/planer-zeigen.test.mjs`).

- **Bereinigte Kopie statt Projekt:** Beim Freigeben baut der Server aus einer festen Liste erlaubter Felder eine neue Kopie (`planer/kern/zeigen/freigabe.js`). Neue Felder im Datenmodell gehen nicht von selbst mit. Nie enthalten: Preise, Angebot, freie Positionen, Kunde, Ort, Notizen, Vortragsnotizen, Annahmen (außer der Zulufttemperatur, wenn die Luft gezeigt wird), Freitextmerkmale wie Gravuren, unbenutzte Schränke, nicht gewählte Räume. Eigene Namen, Leistung, Bestückung, Zahlen und Stückliste nur, wenn sie freigegeben sind. Kennungen werden ersetzt.
- **Schlüssel:** 192 Bit Zufall, gespeichert nur als SHA-256. Der Link ist deshalb nur beim Anlegen zu sehen; ein neuer Link macht den alten sofort ungültig.
- **Einheitliche Antwort:** Falscher, abgelaufener und zurückgezogener Link sowie Projekt im Papierkorb bekommen denselben Fehler. 30 Fehlversuche je Netz in 15 Minuten sperren weitere Versuche.
- **Kennwort (freiwillig):** scrypt wie bei den Konten, 10 Versuche je Netz und 60 je Link in 15 Minuten. Danach gilt 12 Stunden ein signierter Ausweis, gebunden an Link und Kennwort; das Kennwort selbst bleibt nicht im Browser.
- **Laufzeit:** immer befristet (Vorgabe 30, höchstens 365 Tage). Zurückziehen löscht die Kopie sofort, abgelaufene werden 30 Tage später beim nächsten Öffnen der Liste geleert.
- **Kommentare:** nur Text, ohne Steuer- und Richtungszeichen, höchstens 1.500 Zeichen, 10 je Netz in 15 Minuten, 60 je Link und Tag, 300 je Link. Die Oberfläche setzt sie nie als HTML ein. Der Kunde sieht Antworten ohne Namen des Mitarbeiters.
- **Antworten** mit `no-store` und `noindex`; der Schlüssel steht nur in der Adresse der Seite, nie in Adressen von Schnittstellen.
- **Restrisiken:** Wer den Link hat, sieht die Ansicht und die Kommentare; für vertrauliche Planungen ein Kennwort auf anderem Weg mitgeben. Der Schlüssel steht in der Adresse der Seite und damit im Browserverlauf des Kunden und in Zugriffsprotokollen des Proxys. Was ein Kunde einmal geladen hat, lässt sich nicht zurückholen. Eigene Überschriften und Texte der Szenen gehen im Wortlaut hinaus. Ist `ZUGANG_PASSWORT` gesetzt, braucht auch der Kunde dieses Passwort.
