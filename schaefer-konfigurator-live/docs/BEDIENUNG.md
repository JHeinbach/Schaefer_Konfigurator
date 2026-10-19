# Bedienung – SCHÄFER Konfigurator Live

## Inhalt

1. [Für Kunden](#1-für-kunden)
2. [Für den Vertrieb](#2-für-den-vertrieb)
3. [Für das Produktmanagement: neues Produkt anlegen](#3-für-das-produktmanagement-neues-produkt-anlegen)
4. [Für die Verwaltung](#4-für-die-verwaltung)
5. [Gemeinsam an einer Konfiguration arbeiten (live)](#5-gemeinsam-an-einer-konfiguration-arbeiten-live-19102026)
6. [Darstellungsqualität (Standard, Hoch, Ultra)](#6-darstellungsqualität-standard-hoch-ultra)
9. [Zwei-Faktor-Anmeldung für Mitarbeiter](#9-zwei-faktor-anmeldung-für-mitarbeiter)
10. [Schneller arbeiten im Mitarbeiterbereich](#10-schneller-arbeiten-im-mitarbeiterbereich)
11. [Papierkorb – nichts geht verloren](#11-papierkorb--nichts-geht-verloren)

## 1. Für Kunden

- `konfig.hnbdev.de` öffnen – der Spind-Konfigurator startet sofort.
- **3D-Ansicht:** Ziehen dreht zunächst um das Produkt. Mausrad oder Trackpad zoomen direkt zum Produktpunkt unter dem Zeiger; dieser Punkt bleibt an seiner Bildschirmposition und wird anschließend zum Drehpunkt. Rechte Maustaste oder Shift + Ziehen verschieben die Ansicht. Herauszoomen führt den Ausschnitt schrittweise und weich zum Produktzentrum zurück. Ein kleiner Zoomimpuls löst keine zusätzliche Kamerafahrt aus. Bewegungen werden einmal je Bildschirmbild verarbeitet und klingen kurz aus. Eigene Eingaben stoppen automatische Ansichtswechsel. Das Szenenmenü öffnet sich bei gleichbleibender Breite. Auf Touch-Geräten dreht waagrechtes Ziehen; senkrechtes Wischen lässt die Seite scrollen.
- Jede Option zeigt vorher, ob sie passt. Passt sie nicht, erklärt ein Dialog **warum** (z. B. „„4 Abteile“ gibt es laut Lieferprogramm nicht zusammen mit Abteilbreite „400 mm““) und welche Anpassung nötig wäre.
- **Ohne Konto**: „Unverbindlich anfragen“ – Name und E-Mail genügen.
- **Mit Konto** (oben rechts „Anmelden“ → „Kundenkonto anlegen“ oder Einladung der Ansprechperson): speichern, später weiterbearbeiten, an SCHÄFER senden, Nachrichten im **Kundenportal** (`/portal`).
- Vom Vertrieb freigegebene Konfigurationen erscheinen im Portal mit „von … freigegeben“. Portal und „Meine Konfigurationen“ aktualisieren sich von selbst, sobald SCHÄFER etwas ändert; gemeinsames Bearbeiten siehe [Abschnitt 5](#5-gemeinsam-an-einer-konfiguration-arbeiten-live-19102026).

## 2. Für den Vertrieb

1. Konto beantragen: `/intern` → „Konto beantragen“ (dienstliche E-Mail). Nach Freischaltung anmelden. Mit Zwei-Faktor folgt nach dem Passwort der Code aus der Authenticator-App (siehe [Abschnitt 9](#9-zwei-faktor-anmeldung-für-mitarbeiter)).
2. **Kunden** → „Neuer Kunde“ (Firma, Ansprechperson, E-Mail).
3. **Konfiguration erstellen**: „Neue Konfiguration“ öffnet den Konfigurator; oben rechts „Speichern“ → Kunde wählen.
4. **Mit Team oder Kunde teilen**: im Konfigurator „Gemeinsam“/„Live“ bzw. Hauptknopf „Mit Team oder Kunde teilen“; im Mitarbeiterbereich „Betreuung und Team“ (siehe [Abschnitt 5](#5-gemeinsam-an-einer-konfiguration-arbeiten-live-19102026)). **An Kunden senden**: Konfiguration öffnen → „An Kunden senden“. Hat der Kunde noch kein Konto, entsteht ein Einladungslink (14 Tage, einmalig) – „E-Mail öffnen“ füllt eine Nachricht im eigenen E-Mail-Programm vor.
5. **Eingang**: neue Anfragen ohne Konto und selbst registrierte Kunden. „Übernehmen“ macht Sie zur Ansprechperson.
6. **Status** setzen (In Prüfung, Rückfrage, Angebot erstellt …). Ab „Angebot erstellt“ ist die Konfiguration festgeschrieben; Änderungen über „Kopie“.
7. Nachrichten an den Kunden oder **interne Notizen** (sieht der Kunde nie).
8. Export: Excel-Stückliste, SAP-CSV, JSON.

## 3. Für das Produktmanagement: neues Produkt anlegen

**Produkte** → „Neues Produkt“ → Name eingeben → Startpunkt wählen (empfohlen: *Spind (Baukasten)* oder *Eigenes 3D-Modell (GLB)*) → „Assistent starten“.

Der Assistent hat sechs Schritte. Links steht an jedem Schritt, wie viele Punkte noch offen sind (rot = muss behoben werden). Alles wird automatisch gespeichert; bearbeitet jemand anderes gleichzeitig, wird nichts überschrieben, sondern ein Hinweis angezeigt.

| Schritt | Was tun | Typische Hinweise |
|---|---|---|
| 1 Grunddaten | Name, Kurzbeschreibung, Beschreibung, Kennwerte, Produktbilder | „Eine kurze Beschreibung hilft …“ |
| 2 3D-Darstellung | *Baukasten*: Einstellgrößen fest oder „aus Auswahl“ (Knopf „Aus Merkmalsnamen vorschlagen“). *GLB*: Datei hochladen → wird geprüft und optimiert (Bericht mit Größe, Maßen, Texturen) → Bauteile ein-/ausblenden, Farben auf Materialien, Türen/Schubladen als Bewegungen. Live-Vorschau rechts. | „Bauteil … fehlt im Modell“ nach Austausch der Datei |
| 3 Auswahlmöglichkeiten | Kategorien, Merkmale (z. B. Abteilbreite) mit Werten. Die Kurzbezeichnung entsteht automatisch und bleibt fest. Farbfelder: Name mit „RAL 7035“ → ID 7035. | „… hat nur einen Wert“ |
| 4 Regeln & Begründungen | „Wenn Abteile ist 4, dann Abteilbreite nur 300 mm“ + **Begründung für Kunden (Pflicht)**. | „Regel 1 hat keine Begründung“, „… ist unvollständig“ |
| 5 Artikel & Preise | Merkmale wählen, die die Artikelnummer bestimmen → **„Zeilen für alle Kombinationen erzeugen“** (mit Muster wie `KS-{abteile.code}{abteilbreite.code}` und Startpreis) → nicht lieferbare Zeilen löschen. Alternativ „Aus Excel einfügen“, „Preise gesammelt setzen“. Aufpreise für Zubehör. | „Es ist noch keine Artikelnummer hinterlegt“ |
| 6 Prüfen & Veröffentlichen | Befundliste mit „Beheben“, Stichprobe (500 zufällige Auswahlen), Vorlagen, Vorschau im Konfigurator, **Jetzt veröffentlichen**, Versionen, offline/archivieren | – |

**Schneller mit KI:** **Produkte → „Mit KI importieren“** → Prompt kopieren → in ChatGPT, Claude, Gemini o. ä. mit Katalog/Preisliste/Fotos einfügen → Antwort zurück einfügen → **Prüfen**. Der Prüfbericht nennt jeden Fehler mit Lösung; „Korrektur-Prompt kopieren“ gibt der KI alles, was sie verbessern muss. Danach **Als Entwurf anlegen** und im Assistenten wie oben fertigstellen. Die KI darf keine Nummern oder Preise erfinden – Fehlendes steht unter „Offene Fragen der KI“. Details: `docs/KI-IMPORT.md`.

Nicht lieferbare Kombinationen müssen nicht als Regel angelegt werden: Fehlt eine Zeile in der Artikeltabelle, erklärt der Konfigurator Kunden automatisch, welche Auswahl nicht zusammenpasst. Regeln braucht es, wenn der Grund genauer erklärt oder eine Auswahl automatisch gesetzt werden soll.

## 4. Für die Verwaltung

- **Team & Freischaltung**: Anfragen prüfen (ist die Person bei SCHÄFER? dienstliche E-Mail?), Rolle wählen, freischalten. Sperren beendet alle Sitzungen sofort. „Passwort-Link“ für vergessene Passwörter. Spalte **2FA** zeigt, wer die Zwei-Faktor-Anmeldung eingerichtet hat; **„2FA zurücksetzen“** hilft bei verlorenem Handy (vorher per Rückruf sicherstellen, dass die Anfrage echt ist – die Person wird abgemeldet, der Vorgang protokolliert).
- **Zugangscodes**: „Code erstellen“ → für wen, Zugangsdauer (Standard 1 Stunde), einlösbar innerhalb von, Anzahl. Code oder Link sofort kopieren bzw. per E-Mail öffnen – er wird nur dieses eine Mal angezeigt. Die Person öffnet den Link und klickt „Vorschau starten“; unten links sieht sie die Restzeit. In der Liste sehen Sie, wann, von welcher Adresse und mit welchem Gerät eingelöst wurde. „Zugang beenden“/„Widerrufen“ sperrt sofort. „Neuer Code“ erstellt einen weiteren Code für dieselbe Person.
- **Konten aus Zugangscodes** (auf derselben Seite): Wer sich während der Vorschau als Kunde registriert oder ein Mitarbeiterkonto beantragt, erscheint hier – öffnen, sperren/entsperren, Passwort-Link erstellen oder endgültig löschen. In Kunden- und Teamlisten sind diese Konten mit „über Zugangscode“ markiert.
- **Kunden** → Betreuung neu zuordnen; Kunde endgültig löschen (Konfigurationen bleiben ohne Kundenbezug erhalten).
- **Team** → Konten auch endgültig löschen (betreute Kunden landen im Eingang); zum vorübergehenden Ausschließen besser sperren.
- **Protokoll**: Anmeldungen, Fehlversuche, Freigaben, Veröffentlichungen, Wiederherstellungen.
- **Papierkorb**: alles, was gelöscht wurde – mit einem Klick wiederherstellen (siehe Abschnitt 11).

## 5. Gemeinsam an einer Konfiguration arbeiten (live, 19.10.2026)

- **Sobald eine Konfiguration gespeichert ist, ist sie „live“:** Jede Änderung speichert sich nach einem Augenblick automatisch (Anzeige oben „Live · K26-…“). Wer dieselbe Konfiguration auf einem anderen Gerät oder Konto offen hat, sieht die Änderung **innerhalb von etwa einer Sekunde** – mit Hinweis „Vera Vertrieb hat Farbe Türen geändert“.
- **Gleichzeitig arbeiten:** Ändern zwei Personen fast gleichzeitig verschiedene Merkmale, bleiben **beide** Änderungen erhalten (zusammengeführt statt abgelehnt). Widersprechen sich zwei Wünsche, gilt die zuletzt geänderte Auswahl; die Regeln passen das Übrige an und sagen, warum.
- **Wer ist dabei?** Der Knopf **„Live“** in der Leiste zeigt Kürzel der Personen, die die Konfiguration gerade offen haben (grün = Kunde). Im Mitarbeiterbereich steht in der Konfiguration unter **„Gerade dabei“**, wer wo ist (Konfigurator, Mitarbeiterbereich, Kundenportal).
- **Teilen unter Kolleginnen und Kollegen:** „Gemeinsam“ bzw. „Live“ → **Team** → Person wählen → „Teilen“ (ebenso im Mitarbeiterbereich unter „Betreuung und Team“). Die Person findet die Konfiguration sofort unter **„Meine“** und **„Mit mir geteilt“** und bearbeitet sie mit. Betreuung und Verwaltung können Freigaben beenden; jede Person kann sich selbst austragen.
- **Mit dem Kunden zusammen:** Kunde zuordnen → „Für den Kunden freigeben“. Danach haben beide denselben Stand offen und sehen die Änderungen des anderen sofort – auch im Kundenportal und im Mitarbeiterbereich, die sich von selbst aktualisieren.
- **Ohne Verbindung:** Anzeige „Offline – wird nachgeholt“. Die Änderung bleibt im Browser gesichert und wird automatisch gesendet, sobald die Verbindung zurück ist.
- **Status:** Der Kunde kann ändern, solange der Status „In Arbeit“ oder „Rückfrage“ ist; der Vertrieb zusätzlich bei „Angefragt“ und „In Prüfung“. Wechselt der Status (z. B. „Angebot erstellt“), sehen das alle sofort; die Konfiguration ist dann nur noch ansehbar („Ansicht · K26-…“). Wer gerade etwas geändert hatte, kann es mit einem Klick **als Kopie** speichern – überschrieben wird nie etwas.
- Der Verlauf fasst fortlaufende Änderungen einer Person zusammen („Abteilbreite: 300 mm → 400 mm · Farbe Türen: …“).

## 6. Darstellungsqualität (Standard, Hoch, Ultra)

Im Menü des Konfigurators → „Darstellungsqualität“:

| Stufe | Pixeldichte | Schatten | Glättung | GLB-Modelle |
|---|---|---|---|---|
| Standard | 1-fach | 1024 px | 4 Durchläufe | Web-Variante (Texturen ≤ 2048 px) |
| Hoch | bis 1,5-fach live, 2-fach im Standbild | 2048 px | 12 | Web-Variante |
| Ultra | bis 2-fach live, **3-fach im Standbild** | 4096 px | 32 | **Ultra-Variante** (Texturen ≤ 4096 px, anisotrope Filterung maximal) |

Die Geometrie ist in allen Stufen identisch und exakt (keine Rundung, keine Vereinfachung).


## 7. Vorlagen, Stückzahlen und lokale Entwürfe (17.10.2026)

- Vorlagen stehen als aufrechte Produktkarten nebeneinander. Auf schmalen Flächen seitlich wischen oder mit Tab zur nächsten Karte gehen. Bild, Ausstattung und Preis beziehen sich auf dieselbe vollständige Werksvorlage; die Übernahme ersetzt die Produktauswahl.
- Der Seitenauftakt blendet den geladenen Inhalt kurz gestaffelt ein; das fertige 3D-Bild erhält einen eigenen sanften Übergang. Bei reduzierter Bewegung bleibt die Darstellung unmittelbar.
- Die Kopfzeile zeigt den Preis je Stück. Änderungen zählen kurz vom sichtbaren zum neuen Betrag; schnelle Folgeänderungen übernehmen den aktuellen Zählerstand. Der Endpreis ist für assistive Technik sofort verfügbar, und Angebote verwenden immer den exakten berechneten Betrag. Die Abschlussübersicht zeigt eine bearbeitbare Stückzahl und den Gesamtpreis für diese Menge. Stückliste, Vollbild-Zusammenfassung, JSON und PDF verwenden dieselben Angebotsdaten.
- Im Mitarbeiter-Speicherdialog geänderte Bezeichnung und Menge werden in die laufende Konfiguration übernommen. „Änderungen speichern“ bedeutet, dass die angezeigte Auswahl vom gespeicherten Vorgang abweicht.
- Lokale Änderungen werden zusätzlich im Browser gesichert, auch unmittelbar vor dem Verlassen. Beim Neuladen desselben Vorgangs werden sie wiederhergestellt, sofern seine Serverrevision unverändert und der Vorgang bearbeitbar ist.
- Bei inzwischen geändertem oder gesperrtem Vorgang bleibt der Serverstand sichtbar. Ein dauerhafter Hinweis bietet den lokalen Entwurf als neue Konfiguration an; der bestehende Vorgang wird dabei nicht überschrieben. Das ist keine Sicherung außerhalb dieses Browsers. Ist Browser-Speicher gesperrt oder voll, die Auswahl über Teilen/JSON sichern; die Anwendung zeigt eine Warnung.

## 8. Upload und konkrete Fehlerbehebung (17.10.2026)

Genau eine Datei im passenden Bild-/Modellbereich auswählen oder ablegen. Ein Bild gehört in Grunddaten, ein GLB in 3D-Darstellung. Während Übertragung und Verarbeitung zeigt der Bereich den Fortschritt; „Abbrechen“ erhält die bisherige Darstellung. Ein Abbruch kann eine bereits auf dem Server fertig verarbeitete Datei nicht rückwirkend löschen, übernimmt sie aber nicht automatisch in das Produkt.

Der Produkteditor speichert Änderungen nacheinander. Vor einem Schrittwechsel wartet er auf die letzte Bestätigung. Ungültige Zahlen werden markiert und nicht stillschweigend durch den alten Wert ersetzt. Bei Fehlern bleibt „Nicht gespeichert“ mit Hinweis und „Erneut speichern“ sichtbar. Bei fremder Produktrevision den eigenen Entwurf zunächst als Datei sichern, dann den neuen Stand laden.

| Fehlercode | Bedeutung und nächster Schritt |
|---|---|
| `modell_defekt` | Dateiaufbau/GLB-Prüfung fehlgeschlagen. Den konkreten Befund korrigieren und als GLB mit eingebetteten Bildern neu exportieren. |
| `modell_dekodieren` | Geometrie oder Textur kann nicht gelesen werden. Im 3D-Programm prüfen; testweise ohne Draco/Meshopt exportieren. |
| `modell_werkzeuge` | Server-Werkzeuge/Decoder konnten nicht geladen werden. Später erneut versuchen; Entwicklungsteam prüft Serverinstallation und Vercel-Paket. Kein Nachweis einer defekten Datei. |
| `modell_verarbeitung` | Unerwarteter Serverfehler bei der Optimierung. Uhrzeit, Code und angezeigte Referenz an das Entwicklungsteam geben. |
| `datei_zuordnung`, `dateityp`, `leer`, `zu_gross` | Passenden Uploadbereich und erlaubten Typ wählen; Datei gegebenenfalls erneut exportieren/verkleinern. |
| `zeitueberschreitung`, `upload_zeit`, `verbindung`, `upload_verbindung` | Verbindung bzw. aktuellen Medien-/Vorgangsstand prüfen. Eine fehlende Antwort beweist nicht, dass der Server nichts gespeichert hat; vor Wiederholen den aktuellen Stand laden. |
| `antwort_unlesbar` | Keine lesbare Serverbestätigung. Vor Wiederholen prüfen, ob die Aktion bereits übernommen wurde. |
| `modell_aufbau` | Die Bühne zeigt noch die vorige Auswahl. Verbindung prüfen und „3D-Ansicht erneut laden“ wählen. |
| `grafik_kontext` | Browser hat die Grafikausgabe beendet. Automatische Wiederherstellung abwarten oder die 3D-Ansicht neu starten; bei Wiederholung Browser/Hardwarebeschleunigung prüfen. |

Dialoge behalten den Tastaturfokus. Escape schließt die aktive Überlagerung, Tab bleibt im Dialog und der Fokus kehrt anschließend zur auslösenden Schaltfläche zurück. In offenen Dialogen verändern 3D-Tastenkürzel keine Auswahl im Hintergrund.

## 9. Zwei-Faktor-Anmeldung für Mitarbeiter

Zusätzlich zum Passwort fragt die Anmeldung einen 6-stelligen Code aus einer Authenticator-App ab (Microsoft Authenticator, Google Authenticator, 1Password …). Wer nur das Passwort kennt, kommt nicht hinein.

- **Einrichten:** Im Mitarbeiterbereich unten links „Zwei-Faktor“ → „Jetzt einrichten“ → QR-Code mit der App scannen (geht das nicht: „QR-Code lässt sich nicht scannen?“ zeigt den Schlüssel zum Abtippen) → angezeigten Code eingeben. Ist Zwei-Faktor für Ihre Rolle Pflicht, erscheint dieser Schritt direkt nach dem Passwort.
- **Wiederherstellungscodes:** Nach der Einrichtung zeigt der Mitarbeiterbereich 10 Codes – **nur dieses eine Mal**. Kopieren oder als Datei sichern und an einem sicheren Ort ablegen (Passwortmanager). Jeder Code ersetzt einmal die App. Unter „Zwei-Faktor“ sehen Sie, wie viele noch übrig sind, und erzeugen mit einem aktuellen App-Code neue (die alten werden ungültig).
- **Anmelden:** E-Mail und Passwort → Code aus der App (wechselt alle 30 Sekunden, jeder gilt nur einmal). Kein Handy zur Hand: „Wiederherstellungscode verwenden“.
- **Neues oder verlorenes Handy:** Mit einem Wiederherstellungscode anmelden, dann „Zwei-Faktor“ → abschalten und neu einrichten. Ist Zwei-Faktor Pflicht oder sind keine Codes mehr da: die Verwaltung setzt die Zwei-Faktor-Anmeldung unter *Team* zurück; danach neu einrichten.
- **Zu viele falsche Codes:** Nach 6 Fehlversuchen ist die Anmeldung 15 Minuten gesperrt. Häufigste Ursache: falsche Uhrzeit am Handy – automatische Uhrzeit einschalten.

Für die Einrichtung auf dem Server (Vercel): `TOTP_SCHLUESSEL` (mindestens 32 Zeichen, z. B. `openssl rand -base64 48`) setzen; Pflicht für Rollen mit `ZWEI_FAKTOR_PFLICHT=admin` (kommagetrennt, oder `alle`). Details: `docs/SICHERHEIT.md` Abschnitt 4.

## 10. Schneller arbeiten im Mitarbeiterbereich

- **Was ist zu tun** (Startseite): Der Mitarbeiterbereich sucht selbst nach Offenem und zeigt es dringend zuerst – z. B. Anfragen, die seit über 2 Tagen warten, neue Anfragen ohne Betreuung, Rückfragen ohne Antwort seit 5 Tagen, Bestellungen ohne SAP-Kundennummer, Preise „auf Anfrage“, Kunden ohne Betreuung, Einladungen, die nicht angenommen wurden, wartende Freischaltungen, Produktentwürfe, Auffälligkeiten im Materialstamm, viele Fehlanmeldungen, Konten ohne Zwei-Faktor. Jede Zeile hat einen Knopf, der direkt zur passenden, schon gefilterten Liste führt. Jede Rolle sieht nur, was sie auch erledigen darf.
- **Befehlsleiste** (`⌘ K` am Mac, `Strg + K` unter Windows, oder `/`, oder „Suchen …“ links oben): Kunden, Konfigurationsnummern, Produkte und Teammitglieder finden, zu jeder Seite springen und Aktionen starten (Neuer Kunde, Neues Produkt, Zugangscode, SAP-Export, Zwei-Faktor, Passwort, Abmelden). Pfeiltasten + Enter, Esc schließt. Ohne Eingabe stehen dort die zuletzt geöffneten Seiten.
- **Tastenkürzel** (`?` zeigt alle): `g o` Übersicht, `g c` Konfigurationen, `g k` Kunden, `g p` Produkte, `g t` Team, `g z` Zugangscodes, `g l` Protokoll, `g a` Papierkorb, `n` neuer Kunde. Sie wirken nicht, während man in ein Feld schreibt.
- **Angefangene Nachricht** an einen Kunden bleibt erhalten, wenn man zwischendurch eine andere Seite öffnet.
- **Konto-Menü** (unten links auf den eigenen Namen klicken): Passwort, Zwei-Faktor, Tastenkürzel, Konfigurator, Abmelden und der laufende Stand.
- **Produkte → Datenqualität im Materialstamm**: doppelte SAP-/Shop-Nummern und uneinheitliche Preise, die vor der SAP-Anbindung geklärt werden sollten.
- Erklärungen sind zugeklappt (ⓘ-Zeilen) – ein Klick zeigt den vollen Text.

## 11. Papierkorb – nichts geht verloren

- Löschen funktioniert wie gewohnt (Kunde, Teammitglied, Zugangscode; Kunden löschen eigene Entwürfe im Portal). Die Datenbank legt dabei **vorher** eine vollständige Kopie ab.
- **Verwaltung → Papierkorb**: Liste mit Art, Bezeichnung, Zeitpunkt und wer gelöscht hat. „Wiederherstellen“ holt den Eintrag mit allen Angaben zurück – bei Kunden samt ihren Konfigurationen, bei Teammitgliedern samt betreuten Kunden, bei Konfigurationen samt Positionen und Verlauf. Danach führt „Öffnen“ direkt dorthin.
- Nicht zurück kommen aus Sicherheitsgründen: Sitzungen, alte Einladungs-/Passwortlinks und die Zwei-Faktor-Anmeldung (bei Bedarf neuen Link erstellen bzw. neu einrichten).
- Ist eine E-Mail-Adresse oder Kundennummer inzwischen anders vergeben, erklärt eine Meldung, was zu tun ist.
- Der Papierkorb wird nie geleert; Wiederherstellungen stehen im Protokoll.
- **Lokale Arbeit** (`npm start`): Die lokale Datenbank wird beim Start nicht mehr ersetzt. Den Online-Stand holt nur `npm run daten:holen` – der bisherige lokale Stand bleibt als Sicherung unter `data/pglite-sicherungen/` liegen.
