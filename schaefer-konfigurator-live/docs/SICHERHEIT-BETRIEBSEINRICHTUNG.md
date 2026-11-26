# Sicherheit – Konfigurator Betriebseinrichtung (Startseite `/`)

Stand: 26.11.2026 · gilt für den Ordner `betriebseinrichtung/` und die Schnittstellen, die er benutzt · allgemeiner Teil: `docs/SICHERHEIT.md`

## 1. Kurzfassung

Der Konfigurator ist mehrschichtig abgesichert. Jede Schicht fängt etwas anderes ab, keine verlässt sich allein auf eine andere:

1. **Plattform (Vercel):** Die Seite kommt statisch vom CDN, HTTPS ist erzwungen (HSTS), dazu die üblichen Sicherheits-Kopfzeilen.
2. **Seite:** Eine strenge Content-Security-Policy lässt nur eigene Skripte zu, und Daten gehen nur an den eigenen Server.
3. **Vorfilter:** Fluten aus einer Netzadresse werden im Speicher abgewiesen, bevor die Datenbank etwas merkt.
4. **Schnittstellen:**
   - Schutz vor fremden Seiten (CSRF)
   - Größenlimits für jede Anfrage
   - Drosseln je Vorgang, atomar in der Datenbank gezählt
   - Prüfung aller Eingaben
   - Fehlermeldungen ohne interne Details
5. **Kostenrisiken:** Die KI nutzen nur angemeldete Mitarbeiter, mit einem Gesamtdeckel. Anfrage-E-Mails sind je Empfängeradresse gedeckelt.

**Was das nicht leisten kann:** Gegen einen großen verteilten Angriff aus tausenden Adressen hilft nur der Schutz vor dem Server: heute Vercel, später der DDoS-Schutz bei rease plus Reverse-Proxy, siehe Abschnitte 5 und 7. Kein System ist „bombensicher“. Ziel und Stand sind: Kein bekannter Angriffsweg führt zu Datenabfluss, Absturz oder unkontrollierten Kosten.

## 2. Was eingebaut ist

| Schicht | Maßnahme | Wo |
|---|---|---|
| Abschottung | Eigener Ordner. Keine Links zu Raumplaner, IT-Racks, Portal, Mitarbeiterbereich oder allgemeinem Konfigurator; diese Bereiche sind nur per Direktlink erreichbar. Raumplaner und KI gibt es nur in der Vertriebsansicht. | `betriebseinrichtung/` |
| Seite | CSP nur für diese Seite. `script-src 'self'` plus Prüfsumme der Importmap, **keine** Inline-Skripte; `connect-src 'self'` (keine Daten an fremde Server); `object-src 'none'`; `frame-ancestors 'self'`; `base-uri`/`form-action 'self'`. Das Kopfskript liegt deshalb in einer eigenen Datei (`seite/js/vorab.js`). | `betriebseinrichtung/server/csp.js`, `vercel.json`, `server/local.js` |
| Seite | Alle Texte aus Adresse, KI und Eingaben werden maskiert (`esc`). Kaputte Sonderausführungen aus der Adresse werden abgewiesen, Werte fallen auf gültige zurück. | `seite/js/*.js`, `gemeinsam/spind-innen.js` |
| Plattform | HSTS, nosniff, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener/Resource-Policy` | `vercel.json`, `server/lib/http.js` |
| Vorfilter (neu) | Je Netzadresse und Minute 600 Lese- und 120 Schreibaufrufe, danach 429 mit `Retry-After`. Gezählt wird im Speicher, **vor** Zugangsschutz und Datenbank. IPv6 zählt als ganzes /64-Netz. Der Speicher ist auf 50.000 Adressen begrenzt. | `server/lib/vorfilter.js`, `server/app.js` |
| Zugangsschutz | Während der Entwicklung ein Passwort für alles (Middleware plus zweite Prüfung im Server). Die Signatur wird ohne Datenbank geprüft. | `middleware.js`, `server/app.js` |
| CSRF | Ändernde Aufrufe nur mit eigener Kopfzeile `X-SKP` und von der eigenen Herkunft | `server/app.js` |
| Größen | Anfrage 1 MB, Konfigurationscode 64 KB, KI 4,5 MB (Bild bis 3 MB). Was zu groß ist, bekommt 413, danach wird die Verbindung geschlossen (neu: kein harter Abbruch mehr) | `server/lib/http.js` |
| Vertriebsansicht (neu) | Umschalten nur mit Entwicklerpasswort; Server prüft in konstanter Zeit, gedrosselt (6 je Adresse, 60 insgesamt je 15 Minuten), setzt eigenes HMAC-signiertes Cookie (`HttpOnly`, `SameSite=Strict`, 12 h) mit eigenem Zweck – ein Zugangs-Cookie, auch aus Einmal-Codes für Kunden, gilt dafür nicht. Zurück zur Kundenansicht löscht es. | `betriebseinrichtung/server/vertrieb.js` |
| KI (neu) | **Nur freigeschalteter Vertrieb oder angemeldete Mitarbeiter.** Gäste und Kunden sehen sie nicht und bekommen 401. Grenzen je 15 Minuten: 30 je Person, 12 je Adresse, 200 insgesamt (Kostendeckel auch bei gestohlenem Konto). Die Antwort der KI wird vollständig geprüft, bevor sie wirkt. | `betriebseinrichtung/server/api.js`, `ki.js` |
| Anfrage (neu) | Je 15 Minuten: 6 je Adresse, **3 je E-Mail-Adresse** (niemand kann fremde Postfächer mit Bestätigungen fluten), 300 insgesamt. Honigtopf-Feld gegen einfache Bots. Wiederholte Sendung erzeugt keinen doppelten Vorgang. Die Meldung ist passend (vorher stand dort fälschlich „Passwort vergessen?“). | `server/api/public.js` |
| Konfigurationscode (neu) | Anlegen höchstens 120 je Adresse und 15 Minuten. Suche nur bei gültigem Format, Müll erreicht die Datenbank gar nicht. Codes der Sonderausführung: Kurzform wird geprüft und bereinigt, bevor sie gespeichert wird; gleiche Ausführung → dieselbe Zeile (kein Anwachsen durch Wiederholung). | `server/api/public.js`, Migration 0019 |
| E-Mail (neu) | E-Mail-Adressen nur mit üblichen Zeichen (keine `; , ( ) " < >`), damit niemand weitere Empfänger einschleusen kann. Nodemailer auf 10.6.1 aktualisiert (drei bekannte Schwachstellen behoben). Inhalte werden maskiert, der Betreff ohne Zeilenumbrüche. | `server/lib/auth.js`, `server/lib/mail*.js` |
| Entlastung (neu) | Produktdaten für Gäste 20 Sekunden aus dem Speicher statt bei jedem Aufruf aus der Datenbank. Gleichzeitige Aufrufe teilen sich eine Abfrage. Ändert ein Mitarbeiter etwas, wird der Speicher sofort geleert. | `server/lib/kurzspeicher.js` |
| Entlastung (neu) | Die Kundenansicht fragt die KI gar nicht mehr an (ein Serveraufruf weniger je Besucher) | `seite/js/app.js` |
| Daten | SQL nur im Service-Layer mit Parametern (keine SQL-Einschleusung), Eingaben gekürzt, Preise und Regeln immer vom Server neu gerechnet | `server/lib/data/` |
| Fehler | Nutzer sehen nur `fehler`/`hinweis`/`code`. Interne Details landen im Server-Log mit Referenz. | `server/lib/http.js` |
| Pakete | `npm audit`: 0 bekannte Schwachstellen (Stand 26.11.2026) | `package.json` |

## 3. Wie getestet wurde

**Automatisch, bei jedem Push:** `tests/sicherheit-betriebseinrichtung.test.mjs`, 10 Tests gegen einen echten Server mit Datenbank im Speicher. Geprüft wird:

- **CSP:** in `vercel.json` und Server gleich, die Prüfsumme passt zur Seite, keine Inline-Skripte und Inline-Ereignisse, keine Links zu anderen Bereichen
- **Vorfilter:** Grenzen, IPv6 als /64, begrenzter Speicher bei 60.000 Adressen, im laufenden Server 429 mit `Retry-After`
- **KI:** nur für Mitarbeiter
- **Fremde Seiten:** fremde Herkunft und fehlende Kopfzeile werden abgewiesen
- **Pfad- und SQL-Tricks** in Adressen
- **Bösartige Eingaben, nie ein Serverfehler:**
  - kaputtes JSON
  - 5.000-fach verschachtelte Listen
  - `__proto__`/`constructor` (Prototyp-Verschmutzung)
  - falsche Datentypen
  - 100.000 Zeichen lange Namen
  - 2.000 Merkmale
  - übergroße Bilder
  - Steuerzeichen
- **Drosseln:** je E-Mail-Adresse und für Konfigurationscodes, jeweils mit passender Meldung
- **E-Mails:** eingeschleustes HTML wird maskiert, keine Kopfzeilen-Einschleusung
- **Rechenfallen (ReDoS):** lange, präparierte Sonderausführungen sind in unter 50 ms beantwortet

Alle 392 Tests des Projekts laufen grün (`npm test`), dazu `npm run typecheck`, `npm run check` und `npm run build`.

**Lasttest** (lokal, zwei getrennte Server mit Datenbank im Speicher, deine lokale Datenbank blieb unberührt):

| Angriff | Ergebnis |
|---|---|
| 2.000 Seitenaufrufe, 100 parallel | alle 200, Median 8 ms |
| 2.000 Produktdaten, 100 parallel | ohne Vorfilter alle 200 (Kurzspeicher); mit Vorfilter ab 600 je Minute 429 |
| 400 Konfigurationscodes anlegen | 120 angenommen, Rest 429 |
| 300 Code-Suchen mit SQL-/Pfadtricks | 404 in 2 ms, keine Datenbankabfrage |
| 100 Anfragen an dieselbe E-Mail-Adresse | 3 angenommen, 97 abgewiesen |
| 100 KI-Aufrufe ohne Anmeldung | alle 401, keine Kosten |
| 20 Anfragen à 5 MB | 413 bzw. Verbindung geschlossen, Server unbeeindruckt |
| 200 Aufrufe mit kaputtem JSON / 200 von fremder Herkunft | 400/429 bzw. 403 |
| 200 halboffene Verbindungen (Slowloris), dabei normale Nutzer | normale Nutzer unbeeinträchtigt (Median 2 ms) |
| danach | Server erreichbar, Speicher 1.069 → 1.103 MB (kein Leck), kein Fehler im Log |

**Im Browser:**
- Alle Schritte, Vertriebsansicht, Sonderausführung und Türen bedient, dabei **keine** CSP-Verstöße.
- Präparierte Links probiert:
  - Skript im Wunschtext
  - `<svg onload>` als Abteilbreite
  - 99999 Abteile, `__proto__`, `javascript:`, `Infinity`
  - 3.000 Abteile in der Adresse
  - Skript im Konfigurationscode

  Nichts wurde ausgeführt, die Seite stürzte nie ab und fiel auf gültige Werte zurück.

## 4. Was beim Prüfen gefunden und behoben wurde

1. KI war für jeden aufrufbar, also ein Kostenrisiko. Jetzt nur noch für Mitarbeiter, mit Deckel.
2. Mit wechselnden Adressen ließ sich ein fremdes Postfach mit Bestätigungen fluten. Jetzt gilt eine Grenze je E-Mail-Adresse und insgesamt.
3. Konfigurationscodes ließen sich ungebremst anlegen, und Müll-Suchen gingen in die Datenbank. Jetzt gibt es eine Drossel und eine Formatprüfung.
4. Es gab keinen Schutz vor der Datenbank, jede Flut traf sie. Jetzt fängt der Vorfilter sie ab.
5. Inline-Skripte waren erlaubt. Jetzt gilt eine strenge CSP.
6. Nodemailer hatte drei bekannte Schwachstellen, und die E-Mail-Prüfung ließ Sonderzeichen zu. Beides ist behoben.
7. Zu große Anfragen brachen die Verbindung hart ab. Jetzt kommt eine saubere 413-Meldung.
8. Die Drosselmeldung bei Anfragen sprach von „Passwort vergessen?“. Jetzt passt sie.

## 5. Restrisiken – was noch offen ist und wer es erledigt

| Risiko | Warum | Was zu tun ist |
|---|---|---|
| **Großer verteilter Angriff (DDoS) aus vielen Adressen** | Der Vorfilter zählt je Adresse und je Server-Instanz. Tausende Adressen umgehen ihn. | Solange es auf Vercel läuft: Firewall-Regel für `/api/*` und Kostengrenze im Vercel-Dashboard. Auf dem eigenen Server bei rease: siehe Abschnitt 7. |
| KI-Kosten bei gestohlenem Mitarbeiterkonto | Der Deckel liegt bei 200 je 15 Minuten (rund 1 Cent je Aufruf). | **Jakob in Google Cloud:** Budget-Warnung und Tageskontingent für den Gemini-Schlüssel setzen. |
| Bots im Anfrageformular | Honigtopf und Drosseln stoppen Massen, aber nicht jeden einzelnen Bot. | Bei Bedarf Vercel BotID oder ein unsichtbares Captcha ergänzen (Entscheidung Datenschutz/Komfort). |
| Einbettung in die große Website | `frame-ancestors 'self'` verbietet das Einbetten per iframe auf einer anderen Domain. | Soll der Konfigurator per iframe auf `schaefer-betriebseinrichtungen.com` laufen, muss diese Domain in CSP und `X-Frame-Options` freigegeben werden. Bei einem Link oder einer Subdomain bleibt alles, wie es ist. |
| `style-src 'unsafe-inline'` | Die Oberfläche setzt Farben und Maße per `style`-Attribut. | Geringes Risiko (Stile können keine Skripte ausführen). Bleibt vorerst. |
| Andere Bereiche auf derselben Domain | `/intern`, `/rack`, `/raum`, `/portal` sind nur per Direktlink erreichbar, laufen aber in derselben Server-Funktion. | Nicht Teil dieser Prüfung. Der Vorfilter gilt dort mit. Eigene Prüfung bei Bedarf. |
| Kurzspeicher in mehreren Instanzen | Eine neue Produktversion sehen Gäste auf anderen Instanzen spätestens nach 20 Sekunden. | Gewollt (Entlastung). |
| Kopfzeilen auf Vercel | Dass Vercel die seitenspezifische CSP genau so ausliefert, ist lokal und im Test geprüft, aber erst nach Veröffentlichung live messbar. | Nach dem Deployment: `curl -sI https://<domain>/ | grep -i content-security` muss die strenge CSP zeigen. |
| Übergroße Uploads | Ab dem Limit schließt der Server die Verbindung; manche Clients sehen dann einen Verbindungsfehler statt 413. | Gewollt (spart Bandbreite). Auf Vercel weist die Plattform alles über 4,5 MB vorher ab. |

## 6. Checkliste vor dem öffentlichen Start

- [ ] Vercel-Firewall: Rate-Limit `/api/*`, Bot-Schutz, Kostengrenze (Abschnitt 5)
- [ ] Google Cloud: Budget und Kontingent für Gemini
- [ ] Zugangsschutz abschalten (`ZUGANG_AKTIV=0`), danach Kopfzeilen mit `curl -sI` prüfen
- [ ] Testanfrage über die Live-Seite, Eingang beim Vertrieb prüfen
- [ ] Bei Einbettung per iframe: Domain freigeben (Abschnitt 5)
- [ ] `npm audit` vor jedem Release

## 7. Später auf dem eigenen Server bei rease

Der Konfigurator soll später nicht auf Vercel laufen, sondern auf einem eigenen Server bei rease. **Alle Schutzmaßnahmen aus Abschnitt 2 stecken in der Anwendung selbst** und ziehen mit um: Vorfilter, Drosseln, KI nur für Mitarbeiter, Eingabeprüfung, E-Mail-Schutz und Kurzspeicher. Auch die strenge CSP setzt der Node-Server schon selbst (`server/local.js`), nicht nur `vercel.json`.

Was Vercel heute zusätzlich übernimmt, muss auf dem eigenen Server **davor** stehen:

| Heute (Vercel) | Eigener Server |
|---|---|
| CDN liefert die Seite aus, fängt Fluten auf statische Dateien ab | Reverse-Proxy (z. B. nginx oder Caddy) liefert `public/` direkt aus, mit Zwischenspeicher |
| Netz-DDoS-Schutz der Plattform | **DDoS-Schutz des Rechenzentrums von rease** (bei rease erfragen: Filterung auf Netzebene, Kapazität); bei Bedarf ein vorgeschalteter Dienst |
| Firewall-Regeln | Im Proxy: Rate-Limit je Adresse für `/api/*` (nginx `limit_req`), Verbindungslimit (`limit_conn`), kurze Zeitlimits für langsame Verbindungen (Slowloris), maximale Anfragegröße 5 MB |
| HTTPS und Zertifikate | Im Proxy (z. B. Let's Encrypt), HTTP auf HTTPS umleiten; in der App `SECURE_COOKIES=1` setzen (sonst fehlen HSTS und sichere Cookies) |
| Kostengrenze für Funktionen | entfällt (eigene Hardware); dafür Auslastung und Speicher überwachen, Prozess bei Absturz automatisch neu starten (z. B. systemd) |

**Wichtige Falle beim Umzug:** Hinter einem Reverse-Proxy sieht der Node-Server bei jeder Anfrage nur die Adresse des Proxys. Die App vertraut den Kopfzeilen `X-Forwarded-For`/`X-Real-IP` heute nur auf Vercel (`server/lib/auth.js` `clientIp`). Ohne Anpassung würden Vorfilter und Drosseln **alle Besucher als einen einzigen** zählen und nach wenigen Anfragen alle aussperren. Beim Umzug braucht es deshalb eine Einstellung „vertrauenswürdiger Proxy“: Nur dann wird die Adresse aus der Kopfzeile des eigenen Proxys gelesen, und der Proxy muss diese Kopfzeile selbst setzen und eingehende überschreiben.

Außerdem ist `server/local.js` heute ein Entwicklungsserver: Er zeigt die Hinweisleiste „Lokale Testdatenbank“ und nutzt ohne `DATABASE_URL` die lokale PGlite-Datenbank. Für den Betrieb braucht es einen Produktionsmodus ohne Hinweisleiste, mit der echten Datenbank.
