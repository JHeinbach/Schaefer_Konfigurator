# Bedienung – SCHÄFER Konfigurator Live

## Inhalt

1. [Für Kunden](#1-für-kunden)
2. [Für den Vertrieb](#2-für-den-vertrieb)
3. [Für das Produktmanagement: neues Produkt anlegen](#3-für-das-produktmanagement-neues-produkt-anlegen)
4. [Für die Verwaltung](#4-für-die-verwaltung)
5. [Gemeinsam an einer Konfiguration arbeiten](#5-gemeinsam-an-einer-konfiguration-arbeiten)
6. [Darstellungsqualität (Standard, Hoch, Ultra)](#6-darstellungsqualität-standard-hoch-ultra)

## 1. Für Kunden

- `konfig.hnbdev.de` öffnen – der Spind-Konfigurator startet sofort.
- **3D-Ansicht:** Ziehen dreht um die Mitte des gerade eingestellten Bildausschnitts; mit der rechten Maustaste verschieben Sie diesen Blickpunkt. Mausrad, Zwei-Finger-Zoom und +/− holen den Spind sanft zurück in die Bildmitte. Das Szenenmenü öffnet sich bei gleichbleibender Breite. Ansichtswechsel fahren ohne überlagerte alte Produktbilder; eine weitere Auswahl setzt die Fahrt weich fort.
- Jede Option zeigt vorher, ob sie passt. Passt sie nicht, erklärt ein Dialog **warum** (z. B. „„4 Abteile“ gibt es laut Lieferprogramm nicht zusammen mit Abteilbreite „400 mm““) und welche Anpassung nötig wäre.
- **Ohne Konto**: „Unverbindlich anfragen“ – Name und E-Mail genügen.
- **Mit Konto** (oben rechts „Anmelden“ → „Kundenkonto anlegen“ oder Einladung der Ansprechperson): speichern, später weiterbearbeiten, an SCHÄFER senden, Nachrichten im **Kundenportal** (`/portal`).
- Vom Vertrieb freigegebene Konfigurationen erscheinen im Portal mit „von … freigegeben“.

## 2. Für den Vertrieb

1. Konto beantragen: `/intern` → „Konto beantragen“ (dienstliche E-Mail). Nach Freischaltung anmelden.
2. **Kunden** → „Neuer Kunde“ (Firma, Ansprechperson, E-Mail).
3. **Konfiguration erstellen**: „Neue Konfiguration“ öffnet den Konfigurator; oben rechts „Speichern“ → Kunde wählen.
4. **An Kunden senden**: Konfiguration öffnen → „An Kunden senden“. Hat der Kunde noch kein Konto, entsteht ein Einladungslink (14 Tage, einmalig) – „E-Mail öffnen“ füllt eine Nachricht im eigenen E-Mail-Programm vor.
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

- **Team & Freischaltung**: Anfragen prüfen (ist die Person bei SCHÄFER? dienstliche E-Mail?), Rolle wählen, freischalten. Sperren beendet alle Sitzungen sofort. „Passwort-Link“ für vergessene Passwörter.
- **Zugangscodes**: „Code erstellen“ → für wen, Zugangsdauer (Standard 1 Stunde), einlösbar innerhalb von, Anzahl. Code oder Link sofort kopieren bzw. per E-Mail öffnen – er wird nur dieses eine Mal angezeigt. Die Person öffnet den Link und klickt „Vorschau starten“; unten links sieht sie die Restzeit. In der Liste sehen Sie, wann, von welcher Adresse und mit welchem Gerät eingelöst wurde. „Zugang beenden“/„Widerrufen“ sperrt sofort. „Neuer Code“ erstellt einen weiteren Code für dieselbe Person.
- **Konten aus Zugangscodes** (auf derselben Seite): Wer sich während der Vorschau als Kunde registriert oder ein Mitarbeiterkonto beantragt, erscheint hier – öffnen, sperren/entsperren, Passwort-Link erstellen oder endgültig löschen. In Kunden- und Teamlisten sind diese Konten mit „über Zugangscode“ markiert.
- **Kunden** → Betreuung neu zuordnen; Kunde endgültig löschen (Konfigurationen bleiben ohne Kundenbezug erhalten).
- **Team** → Konten auch endgültig löschen (betreute Kunden landen im Eingang); zum vorübergehenden Ausschließen besser sperren.
- **Protokoll**: Anmeldungen, Fehlversuche, Freigaben, Veröffentlichungen.

## 5. Gemeinsam an einer Konfiguration arbeiten

- Vertrieb und Kunde sehen **denselben Stand**. Wer speichert, erzeugt eine neue Revision; der Verlauf zeigt, wer was geändert hat („Abteilbreite: 300 mm → 400 mm“).
- Hat die andere Seite inzwischen gespeichert, erscheint „Inzwischen geändert“ mit zwei Wegen: **Neuen Stand laden** oder **Als Kopie speichern**. Es geht nie etwas verloren.
- Der Kunde kann ändern, solange der Status „In Arbeit“ oder „Rückfrage“ ist; der Vertrieb zusätzlich bei „Angefragt“ und „In Prüfung“.

## 6. Darstellungsqualität (Standard, Hoch, Ultra)

Im Menü des Konfigurators → „Darstellungsqualität“:

| Stufe | Pixeldichte | Schatten | Glättung | GLB-Modelle |
|---|---|---|---|---|
| Standard | 1-fach | 1024 px | 4 Durchläufe | Web-Variante (Texturen ≤ 2048 px) |
| Hoch | bis 1,5-fach live, 2-fach im Standbild | 2048 px | 12 | Web-Variante |
| Ultra | bis 2-fach live, **3-fach im Standbild** | 4096 px | 32 | **Ultra-Variante** (Texturen ≤ 4096 px, anisotrope Filterung maximal) |

Die Geometrie ist in allen Stufen identisch und exakt (keine Rundung, keine Vereinfachung).
