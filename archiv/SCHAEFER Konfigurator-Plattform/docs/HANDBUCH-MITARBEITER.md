# Handbuch für Mitarbeiterinnen und Mitarbeiter

**SCHÄFER Konfigurator – Mitarbeiterbereich**
So bearbeiten Sie Anfragen, legen Kunden an und pflegen Produkte. Alles ohne Programmierung.

> **Das Wichtigste vorweg**
> 1. Sie können nichts kaputt machen. Änderungen an Produkten landen zuerst in einem **Entwurf**. Kundinnen und Kunden sehen sie erst nach der **Freigabe**, und jede frühere Version lässt sich zurückholen.
> 2. Gespeichert wird **automatisch**. Links im Editor steht „Entwurf gespeichert“.
> 3. Ist die Schrift zu klein? Links unten **„Große Schrift“** anhaken.
> 4. Im Programm gibt es unter **„Hilfe & Anleitung“** alle Anleitungen zum Nachschlagen, mit Suchfeld.

---

## Inhalt

1. Anmelden und zurechtfinden
2. Anfragen und Vorgänge bearbeiten
3. Kunden anlegen und Zugänge verwalten
4. Für einen Kunden konfigurieren (z. B. am Telefon)
5. Produkte pflegen – das Prinzip
6. Der Produkt-Editor Schritt für Schritt
7. Häufige Aufgaben im Produktmanagement (Rezepte)
8. SAP-Listen importieren
9. Bilder und 3D-Modelle
10. Benutzer, Rechte, Protokoll, Einstellungen
11. Begriffe
12. Häufige Fragen

---

## 1. Anmelden und zurechtfinden

1. Im Browser die Adresse des Konfigurators öffnen und **/intern** anhängen (z. B. `https://konfigurator.…/intern`).
2. **Benutzername** und **Passwort** eingeben → „Anmelden“.
3. Bei der ersten Anmeldung legen Sie ein eigenes Passwort fest (mindestens 10 Zeichen).

**Aufbau des Bildschirms**
- **Links** steht das Menü: Übersicht · Anfragen & Vorgänge · Kunden · Produkte pflegen · SAP-Liste importieren · Bilder & 3D-Modelle · Benutzer & Rechte · Protokoll · Einstellungen · Hilfe & Anleitung. Sie sehen nur die Punkte, die Ihre Rolle nutzen darf.
- Die **blaue Zahl** bei „Anfragen & Vorgänge“ zeigt, wie viele Anfragen auf Bearbeitung oder eine Antwort warten.
- **Links unten:** „Große Schrift“, Passwort ändern, Abmelden, Link zur Produktwelt.

Die **Übersicht** zeigt, was heute zu tun ist: neue Anfragen, Vorgänge in Bearbeitung, offene Rückfragen, Ihre zugewiesenen Vorgänge und Schnellzugriffe.

---

## 2. Anfragen und Vorgänge bearbeiten

Ein **Vorgang** ist eine gespeicherte oder übermittelte Konfiguration mit Nummer (z. B. `K26-00012`), Status und Nachrichten.

### Status – was bedeutet was?

| Status | Bedeutung | Wer ist dran? |
|---|---|---|
| Entwurf | Kunde hat gespeichert, aber noch nicht übermittelt | Kunde |
| **übermittelt** | neue Anfrage | **Sie** |
| in Bearbeitung | jemand bei SCHÄFER kümmert sich | Sie |
| Rückfrage | Sie haben eine Frage gestellt | Kunde |
| Angebot erstellt | Angebot ist raus | Kunde |
| bestellt | Auftrag erteilt | – |
| abgelehnt / archiviert | erledigt | – |

### Eine neue Anfrage bearbeiten

1. **Anfragen & Vorgänge** → oben „übermittelt“ wählen (oder in der Übersicht auf „neue Anfragen“ klicken).
2. Vorgang anklicken. Sie sehen das Bild, die Endproduktnummer, die Auswahl, die **Stückliste mit SAP-Nummern** und den Preis.
3. **„Mir zuweisen“** – so wissen die Kollegen, dass Sie sich kümmern.
4. Status auf **„in Bearbeitung“** setzen.
5. **Exportieren** → passendes Format wählen:
   - **SAP-Upload (.csv)** – Positionen und Merkmalsbewertung zum Übertragen in SAP
   - **SAP IDoc ORDERS05 (.xml)** – für die automatische Übernahme in SAP (mit der IT abgestimmt)
   - **Excel-Stückliste (.xlsx)** – zum Weiterleiten oder Ausdrucken
   - **Vollständige Daten (.json)** – für Schnittstellen und Archiv
6. Nach dem Angebot: Status **„Angebot erstellt“** und als Nachricht die Angebotsnummer eintragen („Angebot 4711 versendet“).

> **Tipp:** Mit „Im Konfigurator öffnen“ sehen Sie die Zusammenstellung in 3D und können sie bei Bedarf ändern.

### Eine Rückfrage stellen

1. Vorgang öffnen → unten bei **Nachrichten** die Frage schreiben.
2. **„Als Rückfrage senden“**. Der Status wechselt auf „Rückfrage“.
3. Der Kunde sieht die Frage im Portal, antwortet oder ändert die Konfiguration und übermittelt erneut.

### Interne Notiz

Notizen, die der Kunde **nicht** sehen soll (z. B. „Sonderpreis mit Herrn X abgestimmt“): Text eingeben → **„Interne Notiz“**. Interne Notizen sind gelb hinterlegt, Nachrichten des Kunden blau.

### Anfragen von Gästen

Anfragen ohne Kundenkonto heißen „Gast“. Sie enthalten Name, Firma, E-Mail und Telefon.
- **„Kunden daraus anlegen“** – Kontaktdaten sind schon eingetragen; nur die Kundennummer aus SAP ergänzen.
- **„Bestehendem Kunden zuordnen“** – wenn der Kunde schon ein Konto hat.

### Vorgänge suchen und auflisten

Oben in der Liste: Suchfeld (Nummer, Firma, Produkt, Endproduktnummer), Filter nach Status, Produkt und „nur meine“. **„Liste als Excel“** lädt die aktuelle Liste herunter.

---

## 3. Kunden anlegen und Zugänge verwalten

### Neuen Kunden anlegen

1. **Kunden** → **„Neuen Kunden anlegen“**.
2. **Kundennummer aus SAP** und **Firma** eintragen (Pflicht). Optional: Ansprechpartner, E-Mail, Telefon, Anschrift, **Rabatt in %** (wird im Konfigurator automatisch abgezogen), Preisgruppe, interne Notiz.
3. **„Kunden anlegen“**. Es erscheint der **Zugangscode** (z. B. `TISCH-4821-BLAU`).
4. Code weitergeben: **„Text kopieren“** (für eine eigene E-Mail) oder **„E-Mail vorbereiten“** (öffnet Ihr E-Mail-Programm). **Der Code wird nur dieses eine Mal angezeigt.**
5. Der Kunde meldet sich unter **/portal** mit Kundennummer und Zugangscode an und legt ein eigenes Passwort fest.

### Kunde hat das Passwort vergessen

Kunden → Kunde öffnen → **„Neuen Zugangscode erzeugen“** → Code weitergeben. Das alte Passwort ist danach ungültig.

### Zugang sperren

Kunde öffnen → **„Zugang sperren“**. Die Konfigurationen bleiben erhalten. Mit „Zugang entsperren“ geht es wieder.

---

## 4. Für einen Kunden konfigurieren (z. B. am Telefon)

1. Links unten **„Produktwelt öffnen“** (Sie bleiben angemeldet).
2. Produkt wählen und gemeinsam zusammenstellen.
3. **„Als Vorgang anlegen“** → Kunde auswählen, Titel und Menge eingeben → Speichern.
4. Der Vorgang erscheint im Mitarbeiterbereich und beim Kunden im Portal.

---

## 5. Produkte pflegen – das Prinzip

```
  Ändern (Entwurf)  ──►  Vorschau ansehen  ──►  Prüfen  ──►  Freigeben  ──►  live
        ▲                                                       │
        └──────────────  jederzeit: Version zurückholen  ◄──────┘
```

- **Entwurf:** Ihre Arbeitskopie. Für Kunden unsichtbar.
- **Vorschau:** zeigt den Entwurf genau so, wie ihn Kunden sehen würden (oben ein gelber Hinweis „Vorschau des Entwurfs“).
- **Prüfen:** Das System prüft wie ein zweiter Kollege, ob etwas fehlt oder sich widerspricht.
- **Freigeben:** Der Entwurf wird zur neuen Live-Version. Wahlweise sofort oder zu einem Termin („live ab“).

**Produkte pflegen** zeigt alle Produkte als Kacheln:
- grün **„live“** – für Kunden sichtbar
- gelb **„nicht live“** – noch nie freigegeben oder offline
- gelb **„Entwurf in Arbeit“** – es gibt unveröffentlichte Änderungen

---

## 6. Der Produkt-Editor Schritt für Schritt

Produkt anklicken → links stehen die **8 Schritte**. Eine **rote Zahl** bedeutet Fehler (verhindern die Freigabe), eine **gelbe Zahl** Warnungen (Freigabe trotzdem möglich). Unten auf jeder Seite führt „Weiter“ zum nächsten Schritt.

### Schritt 1 – Grunddaten

Produktname, Bereich, Kategorie, Einzeiler, Beschreibung, Marke, Datenstand.
- **Technische Daten (Kennwerte):** z. B. „Belastung je Fachboden – 100 kg“. Sie erscheinen beim Kunden unter „Technische Daten“.
- **Präfix der Endproduktnummer:** 2–5 Buchstaben, z. B. „FS“. Daraus werden Nummern wie `FS-0R53YMAW-9`.
- **Quellen:** Woher stammen die Daten (Katalog, SAP-Liste mit Datum)? Das hilft bei späteren Rückfragen.

### Schritt 2 – Bilder & 3D

- **Produktbilder:** Bilder in das Feld ziehen. Das **erste Bild** ist das Titelbild in der Produktwelt. Mit dem Pfeil schieben Sie ein Bild nach vorne.
- **Darstellung im Konfigurator:** eine von vier Arten:
  - **3D-Baukasten** (empfohlen) – Schrank, Spind, Arbeitstisch, Container/Registratur, Lochblech
  - **Eigenes 3D-Modell (GLB)** – aus CAD oder Blender
  - **Nur Bilder** – ein Foto je Auswahl
  - **Ohne Darstellung**
- **Einstellungen des 3D-Modells** (beim Baukasten): Für jede Einstellung wählen Sie **„fest“** (z. B. Griff immer „Drehmuschel“) oder **„aus Auswahl“** (z. B. Breite kommt aus der Auswahlmöglichkeit „Breite“). Die **Vorschau** zeigt sofort das Ergebnis. Mit „Vorschau mit Vorlage“ prüfen Sie verschiedene Zusammenstellungen.
- **„Als Produktbild übernehmen“** macht aus der aktuellen 3D-Ansicht ein Titelbild. Ein Fotograf ist dafür nicht nötig.
- **Ansichten im Konfigurator:** Aus dem Baukasten entstehen automatisch die festen Positionen der Bildleiste – Perspektive, Front, Innenraum (wenn sich Türen oder Schubladen öffnen lassen), die Detailansichten des Baukastens (z. B. „Griff & Schloss“, „Arbeitsfläche“), Seite, von oben, Rückseite. Die Optionskacheln zeigen jeweils das Produkt mit genau dieser Option.

### Schritt 3 – Auswahlmöglichkeiten

Eine Auswahlmöglichkeit ist eine **Frage an den Kunden** (in SAP: Merkmal), z. B. „Breite“. Ihre **Werte** sind die Antworten (in SAP: Merkmalswerte), z. B. „1.055 mm“.

- **Kategorien** sind die Abschnitte im Konfigurator (z. B. „Maße“, „Farbe“, „Ausstattung“).
- Auswahlmöglichkeit **aufklappen** → Name, Kategorie, Art (Auswahl / Anzahl / Freitext), Darstellung (Knöpfe, Kacheln, Farbfelder, Liste, Schalter, Zähler), SAP-Merkmal, Hilfetext.
- **Werte-Tabelle:**
  - **Std.** = Voreinstellung
  - **Anzeigename** = sieht der Kunde
  - **Code** = erscheint im Typenschlüssel (kurz, z. B. „1055“)
  - **SAP-Wert** = Merkmalswert in SAP bzw. Farbschlüssel (z. B. „120“)
  - **Farbe** (bei Farbfeldern) = RAL-Farbe für das 3D-Modell
  - **Zusatz** = Zusatzwerte für 3D und Stückliste (siehe unten)
- **„Werte einfügen (Liste)“**: mehrere Werte auf einmal, z. B. aus Excel kopiert – eine Zeile je Wert: `Anzeigename; Code; SAP-Wert`.
- **„Nur sichtbar, wenn …“**: z. B. „Farbe Seitenblenden“ nur zeigen, wenn Seitenblenden gewählt sind.
- **„beeinflusst die Endproduktnummer“**: abhaken bei reinen Einstellungen (z. B. Arbeitshöhe am Tisch).
- **„nur für die Darstellung“**: z. B. „Beispiel-Inhalt“ (Werkzeug/Ordner im Schrank) – kommt nicht in Stückliste und Nummer.

**Zusatzwerte** (Knopf „Zusatz“ in der Wertezeile) sind für Sie unsichtbare Zusatzinformationen, zum Beispiel:
| Name | Wert | Wofür |
|---|---|---|
| `korpus` | `7035` | Farbe des Korpus im 3D-Modell |
| `front` | `7016` | Farbe der Türen im 3D-Modell |
| `fb` | `4` | Anzahl Fachböden im 3D-Modell bei dieser Höhe |
| `qty` | `2` | Menge in der Stückliste (z. B. 2 Seitenblenden bei „links + rechts“) |

### Schritt 4 – Regeln

Eine Regel lautet immer **„Wenn … dann …“**:

> **Wenn** Gestell ist „elektrisch“, **dann** Gestellfarbe nur erlauben „Weißaluminium“.

1. **„Neue Regel“**.
2. Bei **Wenn**: Auswahlmöglichkeit wählen → „ist“ oder „ist nicht“ → Werte anklicken (dunkel = gewählt). Mit „+ Bedingung“ kommen weitere Bedingungen dazu (alle müssen zutreffen).
3. Bei **dann**: Auswahlmöglichkeit wählen → Wirkung:
   - **nur erlauben** – nur die angeklickten Werte bleiben wählbar
   - **nicht erlauben** – die angeklickten Werte werden gesperrt
   - **festlegen auf** – Wert wird automatisch gesetzt
   - **ausblenden** – die Frage verschwindet
   - **höchstens / mindestens** – bei Anzahlen (z. B. höchstens 2 Böden)
4. **Begründung für Kunden** eintragen – sie erscheint, wenn jemand den gesperrten Wert anklickt.
5. Oben über der Regel steht sie noch einmal als **ganzer Satz** – lesen Sie ihn zur Kontrolle.

> Sie müssen **nicht** jede unmögliche Kombination als Regel anlegen: Was es laut Artikeltabelle nicht gibt (Schritt 5), sperrt das System automatisch. Regeln braucht es vor allem für Zubehör und technische Grenzen.

### Schritt 5 – Artikelnummern & Preise

- **Grundartikel:** die Tabelle, welche Kombination welche **SAP-Materialnummer**, Shop-Nummer, Bezeichnung und welchen **Preis** hat.
  - Über die **Filter** oben grenzen Sie die Tabelle ein (z. B. Breite 1.055 mm, Farbe 120).
  - Leeres Preisfeld = „Preis auf Anfrage“.
  - **„Preise ändern (%)“** ändert alle (gefilterten) Preise um einen Prozentsatz.
  - **„Fehlende Kombinationen“** zeigt, welche Kombinationen keinen Artikel haben, und legt auf Wunsch leere Zeilen an. Rot markierte Zeilen haben noch keine Nummer.
  - **„Spalten der Tabelle“**: Von welchen Auswahlmöglichkeiten hängt die Nummer ab? „(alle)“ in einer Zelle heißt „egal welcher Wert“.
- **Zusatzpositionen (Zubehör):** Bezeichnung, Gruppe, **Menge** (immer 1 / Anzahl aus einer Auswahlmöglichkeit / Menge aus Zusatzwert `qty`), **„In die Stückliste, wenn …“** und eine eigene kleine Tabelle (z. B. Fachboden je Breite und Tiefe).

### Schritt 6 – Vorlagen

Fertige Zusammenstellungen für typische Einsätze (z. B. „Montagearbeitsplatz“). Name, Kurzbeschreibung, dann je Auswahlmöglichkeit den Wert wählen; „(Voreinstellung)“ heißt: nicht verändern. Mit „Vorschau“ ansehen.

### Schritt 7 – Prüfen & Testen

- **Prüfbericht:** oben Fehler, dann Warnungen, dann Hinweise. „**Beheben**“ springt zum richtigen Schritt.
- **„Stichprobe (500 Konfigurationen)“**: Das System probiert 500 zufällige Zusammenstellungen und zählt, wie viele keinen Grundartikel oder keinen Preis haben.
- **„Vorschau öffnen“**: Spielen Sie zwei, drei typische Kundenwünsche durch.

### Schritt 8 – Freigeben & Versionen

- **Änderungen gegenüber der Live-Version** – zur Kontrolle (neue Werte, geänderte Preise, Regeln …).
- **„Was hat sich geändert?“** – kurze Notiz für das Protokoll.
- **„Live ab“** – leer = sofort; sonst Datum und Uhrzeit.
- **„Jetzt freigeben“** – bei Fehlern gesperrt.
- **„Entwurf verwerfen“** – alle Änderungen seit der letzten Freigabe zurücknehmen.
- **Sichtbarkeit:** „Offline nehmen“ / „Wieder live schalten“ / „Archivieren“; **Reihenfolge** in der Produktwelt.
- **Versionen:** bei jeder früheren Version **„Als Entwurf zurückholen“**.

---

## 7. Häufige Aufgaben im Produktmanagement (Rezepte)

### Einen Preis ändern
Produkt → Schritt 5 → Zeile über die Filter suchen → Preis ändern (Komma erlaubt, z. B. `349,90`) → Schritt 8 → Notiz → „Jetzt freigeben“.

### Die jährliche Preisrunde
SAP-Preisliste (Material; Preis) als Excel/CSV speichern → **SAP-Liste importieren** → „Preise aktualisieren (alle Produkte)“ → Datei hineinziehen → Spalten prüfen → „Jetzt übernehmen“. **Achtung:** Die zentrale Preisliste gilt sofort, ohne Freigabe. Für einen Stichtag: am Stichtag importieren, oder je Produkt „Preise eines Produkts“ importieren (landet im Entwurf) und mit „live ab“ freigeben.

### Eine neue Farbe ergänzen
Schritt 3 → Farbe aufklappen → „Wert hinzufügen“ → Name, Code, SAP-Wert; über „Zusatz“ `korpus`/`front` mit den RAL-Nummern eintragen → Schritt 5 → „Fehlende Kombinationen“ → Zeilen anlegen und Nummern eintragen (oder per SAP-Import „Bestehendes Produkt ergänzen“) → prüfen → freigeben.

### Eine neue Breite ergänzen
Wie oben, in der Auswahlmöglichkeit „Breite“. Im 3D-Modell wird die neue Breite automatisch richtig dargestellt, wenn die Breite „aus Auswahl“ kommt und der Wert die Zahl in mm ist.

### Ein Zubehör hinzufügen
Wenn der Kunde es wählen soll: Schritt 3 → neue Auswahlmöglichkeit (z. B. „Kleiderstange“, Werte „ohne“/„mit“). Dann Schritt 5 → „Zusatzposition anlegen“ → Bezeichnung → „In die Stückliste, wenn …“ Kleiderstange ist „mit“ → Artikelnummer und Preis in die Tabelle. Bei Bedarf Schritt 4: Regel, wann es nicht passt.

### Ein Produkt vorübergehend herausnehmen
Schritt 8 → „Offline nehmen“.

### Ein neues Produkt als Kopie
Produkte pflegen → „Neues Produkt“ → „Kopie eines Produkts“ → Name → Vorlage wählen → „Entwurf anlegen“ → Schritt für Schritt anpassen.

### Ein neues Produkt aus SAP
Siehe Kapitel 8.

### Etwas rückgängig machen
Noch nicht freigegeben → Schritt 8 → „Entwurf verwerfen“. Schon freigegeben → Schritt 8 → Version → „Als Entwurf zurückholen“ → freigeben.

---

## 8. SAP-Listen importieren

**SAP-Liste importieren** führt in 4 Schritten durch den Import: *Was möchten Sie tun? → Datei hochladen → Spalten zuordnen → Prüfen & übernehmen*.

| Aktion | Datei (Beispiel) | Wirkung |
|---|---|---|
| Neues Produkt aus Materialliste | je Zeile ein Material mit Merkmalsspalten (Breite, Höhe, Farbe …), Kurztext, Preis | neues Produkt als **Entwurf** |
| Preise aktualisieren (alle Produkte) | Material; Preis | **sofort** in allen Produkten |
| Bestehendes Produkt ergänzen | Materialliste | neue Werte und Zeilen im **Entwurf**, nichts wird gelöscht |
| Artikeltabelle komplett ersetzen | Materialliste | Tabelle im **Entwurf** ersetzt |
| Preise eines Produkts | Material; Preis | Preise im **Entwurf** |
| Merkmalsliste | Merkmal; Wert; Bezeichnung | neue Auswahlmöglichkeiten/Werte im **Entwurf** |

**So geht's:**
1. In SAP die Liste anzeigen und als **Tabellenkalkulation (XLSX)** oder **lokale Datei (CSV)** speichern.
2. Aktion wählen (bei Produkt-Aktionen das Produkt auswählen) → „Weiter“.
3. Datei in das Feld ziehen.
4. **Spalten prüfen:** Das System schlägt für jede Spalte eine Rolle vor – Artikelnummer, Bezeichnung, Preis, Auswahlmöglichkeit (Merkmal), Gewicht oder „nicht verwenden“. Bei Merkmalsspalten können Sie einen Namen für Kunden eintragen (z. B. „Breite“ statt „Breite [mm]“). Bei „Neues Produkt“: Name, Bereich und **3D-Darstellung** wählen. Der Baukasten wird automatisch mit Breite, Höhe, Tiefe und Farbe verbunden.
5. **„Weiter zur Prüfung“** → Zusammenfassung lesen → **„Jetzt übernehmen“**.
6. **„Produkt im Editor öffnen“** → Texte, Bilder, Regeln ergänzen → Vorschau → Freigeben.

**Zum Üben** gibt es Beispieldateien (Link auf der Import-Seite): `Beispiel_Materialliste_Werkzeugschrank.xlsx`, `Beispiel_Preisliste_2027.csv`, `Beispiel_Merkmalsliste.csv`.

**Gut zu wissen**
- Zahlen mit Komma oder Punkt werden erkannt („1.234,50“).
- Farbwerte mit „RAL 7035“ im Text werden automatisch als RAL-Farbe erkannt.
- Zeilen ohne Artikelnummer oder mit leeren Merkmalen werden übersprungen. Das Ergebnis nennt die Anzahl.
- Unter **„Letzte Importe“** steht, wer wann was importiert hat. **„Preisliste leeren“** nimmt eine zentrale Preisliste zurück.

---

## 9. Bilder und 3D-Modelle

**Bilder & 3D-Modelle** sammelt alle hochgeladenen Dateien.
- **Hochladen:** Dateien in das Feld ziehen (mehrere gleichzeitig). Erlaubt sind JPG, PNG, WebP, GLB (3D) und PDF.
- **Gute Produktbilder:** mindestens 1.200 Pixel breit, Produkt freigestellt auf hellem Hintergrund, gleiche Perspektive für alle Varianten. Noch einfacher: „Als Produktbild übernehmen“ im Editor (Schritt 2).
- **3D-Modell aus CAD (GLB):**
  1. Im CAD (z. B. SolidWorks, Inventor) oder in Blender als **glTF-Binary (.glb)** exportieren, Maßeinheit **Meter**, Boden auf Höhe 0, Vorderseite nach vorne (+Z).
  2. Bauteile, die je nach Auswahl erscheinen sollen, sprechend benennen (z. B. `Tuer_links`, `Schublade_1`). Materialien, die die Farbe wechseln sollen, ebenso (z. B. `Korpus`, `Front`).
  3. Editor → Schritt 2 → „Eigenes 3D-Modell (GLB)“ → Datei hochladen → **Maßstab** (1 = Meter, 0,001 = Millimeter) und **Drehung** einstellen.
  4. **Bauteile ein-/ausblenden:** Bauteilname wählen → „sichtbar, wenn …“.
  5. **Farben aus der Auswahl:** Materialname → z. B. „Farbe → korpus“.
- **Löschen:** Nur Dateien, die in keinem Produkt mehr verwendet werden. Das System prüft das.

---

## 10. Benutzer, Rechte, Protokoll, Einstellungen

**Benutzer & Rechte** (nur Verwaltung)
- **„Neuer Benutzer“** → Name (Benutzername wird vorgeschlagen), E-Mail, Rolle → das **Startpasswort** persönlich weitergeben.
- Rollen: **Verwaltung** (alles), **Produktmanagement** (Produkte, Import, Freigabe, Medien), **Vertrieb/Innendienst** (Vorgänge, Kunden), **Nur ansehen**. Die Tabelle unten zeigt genau, was welche Rolle darf.
- **Bearbeiten** → Rolle ändern, sperren, „Neues Startpasswort“.

**Protokoll:** Wer hat wann was geändert – Anmeldungen, Freigaben, Importe, neue Kunden, Statuswechsel.

**Einstellungen:** Ihre Anzeige (große Schrift, hell/dunkel); Firmenangaben; **Texte für Kunden** (Hinweis unter dem Preis, Bestätigung nach dem Übermitteln); **SAP-Angaben** für den IDoc-Export (Absender, Empfänger, Verkaufsorganisation, Vertriebsweg, Sparte, Auftragsart – mit der SAP-Basis abstimmen).

---

## 11. Begriffe

| Begriff | Erklärung |
|---|---|
| Auswahlmöglichkeit | eine Frage an den Kunden, z. B. „Breite“ (SAP: Merkmal) |
| Wert | eine Antwort, z. B. „1.055 mm“ (SAP: Merkmalswert) |
| Grundartikel | das Hauptprodukt mit SAP-Materialnummer, z. B. der Schrank |
| Zusatzposition | Zubehör in der Stückliste, z. B. zusätzliche Fachböden |
| Artikeltabelle | welche Kombination welche Nummer und welchen Preis hat |
| Regel | „Wenn … dann …“ – was passt nicht zusammen |
| Endproduktnummer | eindeutige Nummer für genau diese Zusammenstellung; bei Katalogartikeln die SAP-Nummer |
| Typenschlüssel | lesbare Kurzform der Auswahl, z. B. `FS 1055 520 1950 VB 120` |
| Entwurf | Ihre Arbeitskopie, für Kunden unsichtbar |
| Freigabe / Version | macht den Entwurf live; jede Freigabe ist eine Version |
| Vorgang | eine gespeicherte oder übermittelte Konfiguration mit Nummer und Status |
| 3D-Baukasten | erzeugt das 3D-Modell automatisch aus Maßen und Auswahl |
| IDoc | Datei-Format für den automatischen Datenaustausch mit SAP |

---

## 12. Häufige Fragen

**Ein Kunde sagt, er kann eine Farbe nicht wählen.**
Konfigurator öffnen und die Farbe anklicken: Das Fenster „Ihre Konfiguration wird angepasst“ nennt den Grund (Regel oder fehlender Artikel) und zeigt, was sich ändern würde. Fehlt ein Artikel, im Editor Schritt 5 → „Fehlende Kombinationen“.

**Ich habe aus Versehen etwas gelöscht.**
Solange nicht freigegeben: Schritt 8 → „Entwurf verwerfen“. Sonst: Version zurückholen.

**Die Freigabe-Schaltfläche ist grau.**
Es gibt noch Fehler. Schritt 7 → „Beheben“.

**Der Preis zeigt „auf Anfrage“.**
In der Artikeltabelle oder Zusatzposition fehlt der Preis, oder die Zeile hat noch keine Nummer.

**Die 3D-Ansicht ist langsam.**
Im Konfigurator **Menü → Darstellungsqualität → Standard** wählen (für ältere Grafikkarten). Die festen Positionen in der Bildleiste werden nur einmal im Leerlauf gerechnet und dann im Browser gespeichert; die Grafikkarte arbeitet nur in der freien 3D-Ansicht. Ohne 3D-Unterstützung zeigt der Konfigurator einen Hinweis bzw. das Produktbild. Konfigurieren und Anfragen funktionieren in jedem Fall.

**Wer hilft, wenn etwas nicht geht?**
Zuerst „Hilfe & Anleitung“. Dann die Kollegin/den Kollegen mit der Rolle „Verwaltung“. Technische Fehler meldet die Verwaltung an die IT, mit Uhrzeit und Vorgangsnummer. Das Protokoll hilft beim Nachvollziehen.
