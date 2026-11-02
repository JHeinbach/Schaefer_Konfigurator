# Produktdaten aus PIM (ANTEROS) und SAP übernehmen – Konzept

Stand: 02.11.2026 · **Stufe 1, Schritt 2 umgesetzt** (Leser, Zuordnung, Kommandozeile, Tests – siehe [Abschnitt 11](#11-umgesetzt-leser-zuordnung-kommandozeile)) · gilt für den Ordner `schaefer-konfigurator-live/`

Wie Produktdaten aus dem PIM **ANTEROS** (INCONY AG) und Vorgaben aus **SAP** in den Konfigurator kommen – als normale Schnittstelle **ohne KI**. Zuerst über hochgeladene Exporte (Stufe 1), später über einen regelmäßigen, direkten Abgleich (Stufe 2). Arbeitsregeln: [`AGENTS.md`](../AGENTS.md). Datenmodell und SAP-Felder: [`DATABASE_AND_SAP_ARCHITECTURE.md`](DATABASE_AND_SAP_ARCHITECTURE.md). Vorbild für Ablauf und Prüfbericht: [`KI-IMPORT.md`](KI-IMPORT.md).

---

## Inhalt

1. [Ziel und Grundsätze](#1-ziel-und-grundsätze)
2. [Was es heute schon gibt](#2-was-es-heute-schon-gibt)
3. [Stufe 1: Export + Upload](#3-stufe-1-export--upload)
4. [Stufe 2: direkte Schnittstelle](#4-stufe-2-direkte-schnittstelle)
5. [Zuordnungstabelle](#5-zuordnungstabelle)
6. [Regeln aus SAP](#6-regeln-aus-sap)
7. [Datenbank-Ergänzungen (Vorschlag)](#7-datenbank-ergänzungen-vorschlag)
8. [Was von Jakob gebraucht wird](#8-was-von-jakob-gebraucht-wird)
9. [Offene Entscheidungen](#9-offene-entscheidungen)
10. [Umsetzung in Schritten](#10-umsetzung-in-schritten)
11. [Umgesetzt: Leser, Zuordnung, Kommandozeile](#11-umgesetzt-leser-zuordnung-kommandozeile)

---

## 1. Ziel und Grundsätze

**Ziel:** Texte, Bilder, Dokumente und Beziehungen (Zubehör, Ersatzteile) kommen aus ANTEROS; Materialnummern, Merkmale, gültige Werte, Preise und – wo möglich – Konfigurationsregeln aus SAP; 3D-Modelle (GLB) aus der Konstruktion. Der Konfigurator führt das zu einer Produktdefinition zusammen. Niemand muss Daten doppelt pflegen.

| Grundsatz | Bedeutung |
|---|---|
| **Ohne KI** | Feste Zuordnung von Feldern nach einer Tabelle (Abschnitt 5). Gleiche Eingabe ergibt immer dasselbe Ergebnis. Keine KI bekommt Zugriff auf ANTEROS oder SAP. |
| **Nur Entwürfe** | Jeder Import ändert nur den **Entwurf** eines Produkts. Veröffentlicht wird wie heute erst nach Prüfung im Produkt-Assistenten (`catalogService.publishProduct`). Freigegebene Versionen bleiben unverändert, gespeicherte Vorgänge behalten ihren Preis. |
| **Nur lesen** | Der Konfigurator liest aus ANTEROS und SAP, schreibt nie dorthin zurück. (Die Übergabe von Bestellungen an SAP ist ein eigener Weg: `v_sap_quote_export`.) |
| **Feldhoheit** | Jedes Feld hat genau eine führende Quelle (Abschnitt 5.4). Der Import überschreibt nur Felder seiner Quelle; was im Konfigurator gepflegt wird (3D-Darstellung, Gruppen, Vorlagen, Begründungstexte), bleibt erhalten. |
| **Nichts löschen** | Fehlt etwas im Export, meldet der Prüfbericht das. Entfernt wird nur nach ausdrücklicher Bestätigung im Entwurf (Guardrail 14). |
| **Stufe 2 nutzt Stufe 1** | Der spätere Abgleich liefert dieselben Daten auf anderem Weg. Einlesen, Zuordnen, Prüfen und Übernehmen sind derselbe Code. |
| **Guardrails** | SQL nur in `server/lib/data/`; Katalog-Projektion nie direkt schreiben (`catalog_sync_projection()` baut sie aus der Definition); Geld nie als Gleitkommazahl; keine Zugangsdaten im Repository. |

## 2. Was es heute schon gibt

| Baustein | Wo | Nutzen für den Import |
|---|---|---|
| Produktdefinition (JSON, versioniert) | `products.draft`, `product_versions` | Einzige Quelle für Katalog und Engine. Der Import erzeugt eine Definition, keine Tabellenzeilen. |
| Entwurf anlegen / ersetzen | `catalogService.importDraft`, `saveDraft` (mit `expectedRevision`) | Neues Produkt als Entwurf; vorhandenes Produkt: Entwurf mit Revisionsprüfung speichern. |
| Prüfung | `shared/product-check.js` (`checkProduct`), `shared/engine.js` | Dieselben Prüfungen wie im Produkt-Assistenten, vor dem Übernehmen und vor dem Veröffentlichen. |
| Prüfbericht mit Lösung | KI-Import (`shared/ai-import.js`, `analyzeImport`) | Vorbild: Stufen Einlesen → Vereinheitlichen → Struktur → Fachlich, Meldungen `fehler`/`warnung`/`hinweis` mit Bereich, Pfad und Lösungsvorschlag. |
| Medien | `server/lib/assets.js`, `assetService`, Vercel Blob (privat), Direkt-Upload über `/api/intern/medien/start` → `…/registrieren` | Bilder werden neu kodiert (Metadaten weg), GLB geprüft und mit `optimize-glb` in Varianten `web`/`ultra` gebracht. Doppelte Dateien erkennt die Prüfsumme (`findBySha`). |
| Tabellen lesen | `server/lib/tables.js` | CSV und XLSX einlesen (SAP-Exporte). |
| SAP-Felder | `positions[].rows[].sap` / `.shop`, `characteristics[].sapName`, Wert-`code`, `components.sap_material_nr` | Ziel für Materialnummern und Merkmale ist schon vorhanden. |
| Datenqualität | `v_catalog_data_issues` | Zeigt mehrfach vergebene SAP- und Shop-Nummern; Identität eines Materials ist das Paar (SAP, Shop). |

## 3. Stufe 1: Export + Upload

### 3.1 Was geliefert wird

**Aus ANTEROS** (über ein Exportprofil, das bei SCHÄFER bzw. INCONY eingerichtet wird):

| Datei | Inhalt | Bemerkung |
|---|---|---|
| Produktdaten als **BMEcat** (bevorzugt), XML oder CSV | Produkt-/Artikelnummer, Namen, Kurz- und Langtext, Merkmale (Name, Wert, Einheit), Klassifizierung (z. B. ETIM/eCl@ss), Beziehungen, Verweise auf Medien | BMEcat 2005 ist ein Standard: `PRODUCT` mit `SUPPLIER_PID`, `PRODUCT_DETAILS` (`DESCRIPTION_SHORT`, `DESCRIPTION_LONG`), `PRODUCT_FEATURES`, `MIME_INFO`, `PRODUCT_REFERENCE` (Typen u. a. `accessories`, `sparepart`, `similar`, `consists_of`). Ein eigenes XML/CSV geht auch, braucht aber eine feste Feldliste. |
| **ZIP** mit Medien | Produktbilder, Detailbilder, Datenblätter (PDF), ggf. Maßzeichnungen | Dateinamen bzw. Pfade müssen zu den Verweisen in `MIME_INFO` passen. |

**Aus SAP** (zunächst als CSV/XLSX aus Berichten oder Tabellenanzeigen, später gleich strukturiert aus einem Job):

| Datei | Inhalt | SAP-Herkunft (zur Abstimmung mit der IT) |
|---|---|---|
| Materialstamm | Materialnummer, Kurztext, Materialart (z. B. KMAT für konfigurierbare Materialien), Basismengeneinheit, Gewicht, Status (verkaufsfähig ja/nein) | MARA/MAKT/MVKE bzw. Produktstamm |
| Merkmale und Werte | Merkmalname, Bezeichnung, Werte mit Bezeichnung, Einheit, Zuordnung zur Klasse (Klassenart 300) | Merkmale (CT04), Klassen (CL02), Konfigurationsprofil (CU41) |
| Variantentabellen | Gültige Kombinationen von Merkmalwerten, ggf. mit Materialnummer | Variantentabellen (CU61/CU62) |
| Beziehungen | Vorbedingungen, Auswahlbedingungen, Constraints – mit Name und Originaltext | Beziehungswissen (CU01/CU02) |
| Preise | Listenpreis je Material bzw. Variantenkondition, Währung, Gültig-ab | Konditionen (z. B. PR00, Variantenkonditionen VA00) |

Welche Transaktionen und Tabellen genau gelten (ECC oder S/4HANA, klassische oder erweiterte Variantenkonfiguration), klärt die SAP-Basis. Der Import erwartet pro Dateiart **feste Spaltennamen** (Vorlage zum Herunterladen im Importdialog); Spalten lassen sich einmalig zuordnen, falls der Bericht anders heißt.

### 3.2 Ablauf im Mitarbeiterbereich

Neue Seite **Produkte → „Daten aus PIM/SAP übernehmen“** (`/intern/produkte/pim-import`, Recht `produkte`; Medien zusätzlich Recht `medien`). Gilt für beide Bereiche (Betriebseinrichtung und IT-Racks).

1. **Dateien hochladen**: ANTEROS-Export, ZIP mit Medien, SAP-Dateien – einzeln oder zusammen. Große Dateien gehen wie bei Medien direkt in den Blob-Speicher (`eingang/…`), damit die Grenze von Vercel für Anfragekörper nicht greift.
2. **Einlesen und Zuordnen** (Server): Format erkennen, Datensätze den Produkten zuordnen (Abschnitt 5.1), Medien entpacken und prüfen.
3. **Prüfbericht lesen**: je Produkt „neu“, „geändert“ oder „unverändert“; Liste der Änderungen (alt → neu) je Feld; Meldungen mit Lösung, z. B. „Materialnummer 842132101020 gehört zu zwei Shop-Artikeln – bitte Shop-Nummer im Export ergänzen“.
4. **Auswählen und übernehmen**: Produkte anhaken → **Als Entwurf übernehmen**. Neue Produkte werden als Entwurf angelegt (offline). Bei vorhandenen Produkten wird der aktuelle Entwurf (oder, wenn keiner da ist, die veröffentlichte Version) als Grundlage genommen und nur die Felder der jeweiligen Quelle werden ersetzt. Hat jemand den Entwurf zwischendurch geändert, kommt `409 veraltet` – erneut einlesen.
5. **Prüfen und veröffentlichen wie heute** im Produkt-Assistenten: 3D-Darstellung ergänzen, Begründungen für Regeln schreiben, testen, veröffentlichen.

Jeder Lauf wird mit Datei-Prüfsummen, Bericht und handelnder Person gespeichert (Abschnitt 7) und im Protokoll vermerkt (`audit`, Aktion `produkt-pim-import`). Dieselbe Datei zweimal hochladen ändert nichts.

### 3.3 Aufbau im Server

| Teil | Ort (Vorschlag) | Aufgabe |
|---|---|---|
| Leser | `server/lib/import/bmecat.js`, `anteros-csv.js`, `sap-tabellen.js` | Datei → neutrales Zwischenformat (`PimProdukt`, `SapMaterial`, `SapMerkmal`, `SapRegel`, `SapPreis`). Kein SQL, keine Datenbank. |
| Zuordnung | `server/lib/import/zuordnung.js` | Zwischenformat + bisherige Definition → neue Definition und Änderungsliste. Reine Funktion, gut testbar. |
| Prüfung | `shared/product-check.js`, `shared/engine.js` | Unverändert wiederverwenden. Zusätzlich Import-Prüfungen (Schlüssel eindeutig, Werte vollständig, Preise lesbar). |
| Dienst | `server/lib/data/importService.js` | Läufe und Zuordnungen speichern, Entwürfe über `catalogService` anlegen. **Einziger Ort mit SQL** für den Import. |
| Routen | `server/api/staff.js`, Abschnitt „PIM/SAP-Import“ | `POST /api/intern/pim-import/pruefen` (Dateien → Bericht, speichert nichts außer dem Lauf), `POST …/uebernehmen` (`{ lauf, produkte: [...], expectedRevisions }`), `GET …/laeufe`. |
| Kommandozeile | `npm run pim -- pruefen export.xml sap-material.csv` | Wie `npm run ki`: offline prüfen ohne Datenbank, Exit-Code 0/1/2. Nützlich, um neue Exportprofile zu testen. |

Sicherheit beim Einlesen:

- **XML** nur mit einem Parser ohne DTD- und Entitätsauflösung (kein XXE); Größen- und Tiefengrenzen.
- **ZIP** mit Obergrenzen (Anzahl Dateien, entpackte Gesamtgröße), Pfade ohne `..` und ohne absolute Pfade, nur erlaubte Endungen. Jede Datei läuft danach durch denselben Weg wie ein normaler Upload (`ingestAsset`).
- **Zahlen und Preise** werden als Text gelesen und ohne Gleitkomma in Cent bzw. `NUMERIC` umgerechnet („1.299,00“ → 1299,00). Dezimaltrennzeichen und Tausenderpunkt je Datei festlegen, nicht raten.
- Dauert ein Lauf länger, als eine Vercel-Funktion laufen darf (große ZIPs, viele GLB), wird er in Teilschritte zerlegt: erst Daten, dann Medien in Paketen.

### 3.4 Medien und 3D-Modelle

- **Bilder** aus dem ZIP → `ingestAsset` → Vercel Blob, Eintrag in `assets` (`assetService`). Die Definition verweist auf `/media/<id>/…`. Das im Export als Hauptbild markierte Bild wird Titelbild (`setCover`). Gleiche Prüfsumme → vorhandene Datei wiederverwenden.
- **Datenblätter (PDF)** nimmt der Medienspeicher bewusst nicht an (PDF kann Skripte enthalten). Für Stufe 1: nur Titel und Link speichern, falls ANTEROS öffentliche Adressen liefert. Ob PDFs selbst gespeichert werden sollen, ist eine offene Entscheidung (Abschnitt 9).
- **3D-Modelle (GLB)** kommen nicht aus ANTEROS, sondern aus der Konstruktion. Sie laufen über den bestehenden Upload mit `optimize-glb` (Varianten `web`/`ultra`, Prüfbericht mit Maßen). Liegen GLBs im ZIP und ist ihr Dateiname einem Produkt zugeordnet, werden sie hochgeladen und **in der Medienbibliothek bereitgestellt**, aber nicht automatisch in die 3D-Darstellung eingebaut – Zuordnung von Bauteilen, Materialien und Bewegungen bleibt Arbeit im Produkt-Assistenten (oder im KI-Abschnittsimport). Vorab prüfen: `npm run glb -- modell.glb`.

### 3.5 Was der Import nie tut

- Nicht veröffentlichen, nicht offline nehmen, keine Produkte löschen.
- Keine freigegebene Version und keinen gespeicherten Vorgang ändern.
- Nicht direkt in `components`, `product_characteristics`, `product_characteristic_values`, `compatibility_rules`, `bom_positions`, `variant_table_rows` schreiben.
- Keine Regel aktiv setzen (Abschnitt 6).
- Keine Felder überschreiben, die im Konfigurator geführt werden (3D-Darstellung, Gruppen, Darstellung der Auswahl, Vorlagen, Begründungstexte).

## 4. Stufe 2: direkte Schnittstelle

Stufe 2 ersetzt das Hochladen von Hand. Die Daten landen im **selben Ablauf: Einlesen → Zuordnen → Prüfbericht → Entwurf**. Mitarbeiter prüfen und veröffentlichen weiterhin selbst; die Übersicht „Was ist zu tun“ (`taskService`) zeigt „Importe zu prüfen“.

### 4.1 ANTEROS über REST

- ANTEROS bietet laut Hersteller eine REST-Schnittstelle. **Bei INCONY klären:** Ist das Modul bei SCHÄFER lizenziert? Welche Endpunkte (Produkte, Merkmale, Medien, Beziehungen)? Gibt es Abfragen „geändert seit“ (Delta)? Anmeldung (technischer Benutzer, API-Schlüssel, OAuth)? Grenzen für Anfragen?
- Ein **Server-Job** (Vercel Cron, z. B. nachts) ruft `/api/intern/jobs/pim-abgleich` auf. Die Route prüft `CRON_SECRET`, holt alle seit dem letzten Lauf geänderten Produkte, schreibt sie ins Zwischenformat und erzeugt Entwürfe wie in Stufe 1. Ohne Änderung (gleiche Prüfsumme) entsteht kein neuer Entwurf.
- Zugang nur über Umgebungsvariablen (Vercel, `.env.local`), nie im Repository, z. B. `ANTEROS_API_URL`, `ANTEROS_API_BENUTZER`, `ANTEROS_API_SCHLUESSEL`. Leserechte genügen.
- **Netz:** Läuft ANTEROS nur im SCHÄFER-Netz, erreicht Vercel es nicht. Dann umgekehrt: ANTEROS oder eine Middleware **schickt** die Daten an den Konfigurator (Abschnitt 4.3).

### 4.2 SAP

| Weg | Wie | Einschätzung |
|---|---|---|
| **Datei-Ablage (SFTP)** | Ein SAP-Job legt die Dateien aus 3.1 regelmäßig auf einem SFTP-Server ab; der Konfigurator-Job holt sie ab. | Einfachster Einstieg, gleiche Dateien wie Stufe 1. Braucht einen von außen erreichbaren SFTP-Server. |
| **OData** | Abfrage von Produktstamm und Klassifizierung über SAP Gateway bzw. S/4HANA-APIs (z. B. `API_PRODUCT_SRV`, Klassifizierung). Variantenkonfiguration je nach Release. | Gut für Materialstamm und Merkmale; Beziehungen und Variantentabellen sind je nach Release nicht oder nur teilweise verfügbar. Zugang über SAP BTP/Cloud Connector oder Reverse-Proxy. |
| **BAPI/RFC** | z. B. Materialdetails, Merkmale, Klassen über BAPIs. | Braucht einen RFC-fähigen Dienst im SCHÄFER-Netz. Nicht direkt aus Vercel. |
| **Middleware** (z. B. SAP Integration Suite oder vorhandene Integrationsplattform) | Middleware liest SAP (IDocs `MATMAS`, `CHRMAS`, `CLSMAS`, `CLFMAS`, Konditionen …), formt in das Importformat um und schickt es an den Konfigurator. | Saubere Trennung, Netzfragen gelöst, Überwachung in der Middleware. Aufwand liegt bei der SAP-IT. |

**Empfehlung:** Einen gemeinsamen Eingang für beide Systeme bauen (4.3) und als Inhalt die Dateiformate aus Stufe 1 verwenden. Dann ist der Lieferweg (SFTP, Middleware, ANTEROS-Job) austauschbar, und der Konfigurator braucht keinen Zugang ins SCHÄFER-Netz.

### 4.3 Gemeinsamer Eingang (Push)

- `POST /api/import/eingang` nimmt Dateien von ANTEROS, SAP oder Middleware an. Anmeldung mit technischem Schlüssel aus `IMPORT_EINGANG_SCHLUESSEL` (je Quelle eigener Schlüssel möglich), zusätzlich IP-Freigabe oder mTLS, wenn die IT das verlangt.
- Der Eingang legt einen Lauf an und antwortet sofort mit der Laufnummer; das Einlesen läuft danach (gleiche Schritte wie Stufe 1).
- Fehler beim Einlesen landen im Lauf und im Prüfbericht, nicht beim Absender als Abbruch. Der Absender kann den Stand abfragen (`GET /api/import/eingang/<lauf>`).
- Drossel wie bei der Anmeldung (`securityService`), Größengrenzen je Datei.

## 5. Zuordnungstabelle

### 5.1 Schlüssel: Welcher Datensatz gehört zu welchem Produkt?

| Ebene | Schlüssel | Bemerkung |
|---|---|---|
| Produkt (Konfigurator) | ANTEROS-Produkt- bzw. Familien-ID, alternativ SAP-KMAT | Wird beim ersten Import einmal mit `products.id` verknüpft und gespeichert (Abschnitt 7). Danach gilt die Verknüpfung, nicht der Name. |
| Artikel (Zeile in der Artikeltabelle) | Paar **(SAP-Materialnummer, Shop-Nummer)** | `sap_material_nr` ist heute nicht eindeutig (siehe `v_catalog_data_issues`); ohne Shop-Nummer ist die Zuordnung bei 26 Materialien mehrdeutig → Fehler im Bericht. |
| Merkmal | SAP-Merkmalname (`sapName`) | ANTEROS-Merkmale ohne SAP-Gegenstück sind nur Beschreibung (`facts`), keine Auswahl. |
| Merkmalwert | SAP-Wert (`code`) | Die Wert-`id` im Konfigurator bleibt stabil, auch wenn sich die Bezeichnung ändert. |
| Rack-Artikel | Bestellnummer | `rack.prices` ist nach Bestellnummer geschlüsselt (z. B. `7306400`, `B75612081222`). |

### 5.2 ANTEROS → Produktdefinition

| ANTEROS (BMEcat-Element bzw. Exportfeld) | Ziel in der Definition | Regel |
|---|---|---|
| Produktname (`DESCRIPTION_SHORT`) | `name` | Ersetzen. Bei Rack-Produkten ebenso. |
| Kurztext / Werbezeile | `tagline` | Ersetzen; höchstens ein Satz. |
| Langtext (`DESCRIPTION_LONG`) | `description` | Als Text übernehmen, HTML-Auszeichnung auf Absätze und Listen reduzieren (keine Skripte, keine Stile). |
| Ausgewählte Merkmale (`PRODUCT_FEATURES`) | `facts` (`label`, `value`) | Nur Merkmale aus einer festen Liste (z. B. Schutzart, Material, Lieferung). Ruhig halten: keine langen Kennwertlisten in der Kundensicht. |
| Artikeltext je Variante | `positions[].rows[].text` | Nur wenn der Artikel über (SAP, Shop) eindeutig gefunden wird. |
| Shop-Artikelnummer | `positions[].rows[].shop` | Ergänzen, wenn leer; Abweichung → Warnung, kein stilles Überschreiben. |
| Gewicht | `positions[].rows[].weight` | Nur wenn SAP keines liefert (SAP führt). |
| Bilder (`MIME_INFO`, Bild-Typen) | `images` (Medien-Verweise), Titelbild über `setCover` | Reihenfolge aus dem Export; im Konfigurator hinzugefügte Bilder bleiben. |
| Datenblätter, Zeichnungen (PDF) | vorerst `sources` (Titel, Link, Datum) | Siehe 3.4 und Abschnitt 9. |
| Zubehör, Ersatzteile (`PRODUCT_REFERENCE` `accessories`, `sparepart`, `consists_of`) | neues Feld `beziehungen` (`art`, `ziel` = Artikel- oder Produktnummer, `name`) | Neu einzuführen (Abschnitt 9): zunächst nur speichern und im Prüfbericht zeigen; später „passendes Zubehör“ in der Kundensicht oder als wählbare Option. |
| Klassifizierung (ETIM/eCl@ss) | `category` (über Zuordnungsliste), sonst nur gespeichert | Kategorien des Konfigurators bleiben führend. |
| Quelle und Exportdatum | `sources` (`title: "ANTEROS-Export"`, `date`) | Immer ergänzen, damit nachvollziehbar ist, woher der Stand kommt. |

### 5.3 SAP → Produktdefinition

| SAP | Ziel in der Definition | Regel |
|---|---|---|
| Materialnummer | `positions[].rows[].sap`; über die Projektion `components.sap_material_nr` | Ergänzen bzw. ersetzen; die Projektion baut `catalog_sync_projection()` selbst. |
| Konfigurierbares Material (KMAT) | Hauptposition (`role: "main"`), Grundlage für `product_numbers.base_material` | Muss zur vorhandenen Hauptposition passen, sonst Fehler. |
| Merkmalname | `characteristics[].sapName` | Ergänzen, wenn leer; Abweichung → Fehler (Merkmal falsch zugeordnet). |
| Merkmalwert / Wertbezeichnung | `characteristics[].values[].code` / `.name` | Neue Werte werden im Entwurf ergänzt (Warnung: Darstellung, Bild, 3D prüfen). Entfallene Werte werden **markiert**, nicht entfernt, wenn Vorlagen, Regeln oder Artikelzeilen sie nutzen. |
| Variantentabelle | `positions[].keys` + `rows[].v` (gültige Kombinationen), Regelvorschläge | Gültige Kombinationen ergeben Artikelzeilen; was SAP ausschließt, wird als Regelvorschlag angelegt (Abschnitt 6). |
| Listenpreis / Variantenkondition | `positions[].rows[].price`; bei Racks `rack.prices[<Bestellnummer>]`; `pricing.source` | Als Dezimaltext lesen, nie Gleitkomma. Fehlt ein Preis → `null` = „auf Anfrage“. `pricing.source` = „SAP, Stand <Datum>“. Gespeicherte Vorgänge behalten ihren eingefrorenen Preis. |
| Gewicht | `positions[].rows[].weight` | SAP führt. |
| Verkaufsstatus (gesperrt, ausgelaufen) | Artikelzeile im Entwurf als „nicht lieferbar“ markieren | Nicht löschen; Prüfbericht zeigt betroffene Vorlagen. |
| Beziehungen (Vorbedingung, Auswahlbedingung, Constraint) | `rules[]` als **inaktive Vorschläge** | Abschnitt 6. |

### 5.4 Feldhoheit: Wer führt welches Feld?

| Führend | Felder |
|---|---|
| **ANTEROS** | `name`, `tagline`, `description`, `facts`, `images` (aus dem PIM), Dokumente, `beziehungen`, Artikeltexte |
| **SAP** | `sap`, `sapName`, Wert-`code`, gültige Kombinationen, `price`, `weight`, Verkaufsstatus, Regelvorschläge |
| **Konfigurator** | `id`, `groups`, Darstellung der Auswahl (`display`, `help`, Bilder je Wert), `model` (3D), `presets`, Sichtbarkeit, Regel-Begründungen (`message`) und Aktivierung, `numbering`, `category`, Status und Veröffentlichung |

Liefern zwei Quellen dasselbe Feld unterschiedlich (z. B. Gewicht), gewinnt die führende; der Prüfbericht zeigt den Unterschied als Hinweis.

## 6. Regeln aus SAP

SAP-Beziehungswissen ist eigener Programmcode in SAP-Syntax und lässt sich nicht vollständig und sicher in die Regeln des Konfigurators übersetzen. Deshalb:

1. **Übersetzt werden nur einfache Formen**: „wenn Merkmal A einen dieser Werte hat, dann sind für Merkmal B nur diese Werte erlaubt“ bzw. „… ist dieser Wert nicht erlaubt“, und Ausschlüsse, die sich direkt aus einer Variantentabelle ergeben. Das entspricht dem vorhandenen Regelformat (`when` / `then`).
2. Jede übersetzte Regel kommt als **Vorschlag** in den Entwurf: `enabled: false`, Herkunft (Name der SAP-Beziehung, Originaltext) wird mitgespeichert, `message` bleibt leer.
3. **Nie automatisch veröffentlichen.** Ohne Begründung für Kunden lässt `checkProduct` eine aktive Regel nicht durch. Das Produktmanagement prüft jeden Vorschlag, schreibt die Begründung („Vier Abteile gibt es nur mit 300 mm …“), aktiviert ihn und testet im Konfigurator.
4. **Nicht übersetzbare Beziehungen** (Prozeduren, Berechnungen, Tabellenfunktionen) stehen im Prüfbericht mit Originaltext und dem Hinweis „von Hand als Regel anlegen oder bewusst weglassen“.
5. Ändert sich eine Beziehung in SAP, zeigt der nächste Import den Unterschied zur vorhandenen Regel; die aktive Regel wird nicht still geändert.
6. Gegenprobe: Der Prüfbericht rechnet mit der Engine Stichproben (wie die 80 Auswahlen beim KI-Import) und meldet Kombinationen, die laut Konfigurator möglich, laut SAP-Variantentabelle aber ungültig sind – und umgekehrt.

## 7. Datenbank-Ergänzungen (Vorschlag)

Später als neue Migration (`supabase/migrations/0012_…sql` oder folgende), nur ergänzend, RLS aktiv, Typen in `database.types.d.ts` nachziehen:

| Tabelle | Zweck | Wichtige Spalten |
|---|---|---|
| `import_runs` | Ein Lauf je Upload bzw. Abgleich | `id`, `source` (ANTEROS, SAP, MIXED), `channel` (UPLOAD, PUSH, JOB), `status` (READ, REVIEWED, APPLIED, FAILED), `files` (JSONB: Name, Größe, SHA-256, Blob-Schlüssel), `report` (JSONB), `created_by`, `created_at`, `applied_at` |
| `import_links` | Verknüpfung Fremdschlüssel → Produkt | `source`, `external_id` (ANTEROS-ID, KMAT), `product_id`, `created_by`, `created_at`; eindeutig je (`source`, `external_id`) |

Codes nach außen deutsch, Übersetzung in `server/lib/data/codes.js`. Die Originaldateien liegen privat im Blob-Speicher (`import/<lauf>/…`), damit jeder Entwurf auf seinen Export zurückgeführt werden kann. Alles Weitere steht in der Produktdefinition selbst; die Katalog-Projektion bleibt unverändert.

## 8. Was von Jakob gebraucht wird

Bevor Code entsteht:

- [ ] **Beispielexport einer Produktfamilie aus ANTEROS** (z. B. eine Spind- oder Schrankfamilie, die es im Konfigurator schon gibt): Produktdaten-Datei **und** ZIP mit Bildern/Dokumenten, so wie ein echtes Exportprofil sie liefert.
- [ ] **Feldliste bzw. das Exportprofil** aus ANTEROS: welche Felder, Merkmale und Beziehungstypen, Format (BMEcat-Version, XML-Schema oder CSV-Spalten), Zeichensatz, Dezimaltrennzeichen.
- [ ] **Klärung mit der IT / INCONY:**
  - Ist das REST-Modul von ANTEROS bei SCHÄFER lizenziert? Welche Endpunkte, welche Anmeldung, Delta-Abfragen möglich?
  - Wer pflegt das Exportprofil, und wer gibt Änderungen daran frei?
  - Ist ANTEROS von außen erreichbar oder nur im SCHÄFER-Netz?
- [ ] **SAP-Beispielexport für ein Rack** (z. B. Serverrack IS-1): Materialstamm, Merkmale/Klassen der Variantenkonfiguration, Variantentabelle, Beziehungen mit Originaltext, Preise – mit Angabe, aus welchen Transaktionen/Berichten sie stammen.
- [ ] **Klärung mit der SAP-IT:** ECC oder S/4HANA, klassische oder erweiterte Variantenkonfiguration, gibt es eine Middleware (z. B. SAP Integration Suite), ist eine SFTP-Ablage möglich?
- [ ] **Ansprechpartner** für Rückfragen zu Feldern (Produktmanagement) und zu SAP (Basis/Vertrieb).

Beispieldateien mit echten Preisen oder internen Daten kommen **nicht** ins Repository. Für Tests werden daraus gekürzte, verfälschte Beispiele unter `tests/fixtures/pim/` erstellt.

## 9. Offene Entscheidungen

| Frage | Vorschlag |
|---|---|
| Datenblätter (PDF) im Konfigurator speichern? | Erst nur verlinken. Wenn gespeichert werden soll: eigener Medientyp, nur zum Herunterladen ausgeliefert (`Content-Disposition: attachment`), nie eingebettet. |
| Wie zeigt der Konfigurator Zubehör? | Stufe 1 nur speichern (`beziehungen`). Danach entscheiden: Liste „passendes Zubehör“ unter dem Produkt oder wählbare Option mit eigener Artikelzeile. |
| Neue Produkte automatisch anlegen oder nur vorhandene aktualisieren? | Beides erlauben, neue aber immer offline und als Entwurf mit Hinweis „3D-Darstellung fehlt“. |
| Wer darf importieren? | Recht `produkte`; Medien zusätzlich `medien`. Kein eigenes Recht nötig. |
| Abgleichhäufigkeit in Stufe 2 | Nachts einmal; zusätzlich „Jetzt abgleichen“ im Mitarbeiterbereich. |
| Mehrdeutige SAP-Nummern (26 Fälle) | Fachlich klären; bis dahin Zuordnung nur über das Paar (SAP, Shop). Danach eindeutiger Index per neuer Migration. |

## 10. Umsetzung in Schritten

1. Beispielexporte und Feldlisten bekommen (Abschnitt 8); Zuordnungstabelle (Abschnitt 5) daran schärfen.
2. ✅ Leser und Zuordnung als reine Funktionen plus `npm run pim -- pruefen` und Tests mit verfälschten Beispieldateien – noch ohne Datenbank und Oberfläche (Abschnitt 11).
3. Migration (`import_runs`, `import_links`), `importService`, Routen, Seite im Mitarbeiterbereich: Stufe 1 vollständig.
4. Medien aus ZIP (Bilder; GLB nur in die Medienbibliothek).
5. Regelvorschläge aus SAP-Variantentabellen und einfachen Beziehungen.
6. Stufe 2: gemeinsamer Eingang (Push), danach – je nach Klärung – ANTEROS-REST-Job und SAP-Lieferweg.

Vor jeder Übergabe wie immer: `npm test`, `npm run typecheck`, `npm run check`, `npm run build`.

## 11. Umgesetzt: Leser, Zuordnung, Kommandozeile

Stand 02.11.2026. Damit lässt sich jedes ANTEROS-Exportprofil schon jetzt gegen die vorhandenen Produkte prüfen – ohne Datenbank, ohne Netz, ohne KI. Die Datenbankseite (Abschnitt 7) und die Seite im Mitarbeiterbereich folgen, sobald ein echter Beispielexport vorliegt (Abschnitt 8).

| Teil | Datei | Was es tut |
|---|---|---|
| Leser | `server/lib/import/pim-lesen.js` | BMEcat 2005 (auch BMEcat 1.2 `ARTICLE`) und CSV nach Vorlage → Zwischenformat `PimProdukt` (`externeId`, `name`, `kurztext`, `langtext`, `sap`, `shop`, `merkmale`, `medien`, `beziehungen`, `klassen`). XML ohne DTD und ohne eigene Entitäten (kein XXE), Grenzen für Größe (25 MB), Tiefe und Elementanzahl. SAP- und Shop-Nummer kommen aus den Merkmalen „SAP-Materialnummer“/„Shop-Nummer“, die Werbezeile aus „Kurztext“/„Werbetext“. |
| Zuordnung | `server/lib/import/pim-zuordnung.js` | `zuordnen({ definition, produkte, externeId, fakten })` → neue Definition, Änderungsliste (Feld, alt, neu), Meldungen. Hält die Feldhoheit aus Abschnitt 5.4 ein: ändert nur `name`, `tagline` (ein Satz), `description` (HTML → ruhiger Text, Skripte entfernt), `facts` (nur Merkmale aus der Liste `fakten`), Artikeltexte, fehlende Shop-Nummern, `beziehungen`, Quelle „ANTEROS-Export“. Nie: 3D, Gruppen, Merkmale, Regeln, Preise, SAP-Nummern, Vorlagen. Artikel werden über das Paar (SAP, Shop) gefunden; mehrdeutige Materialnummern und abweichende Shop-Nummern werden gemeldet, nicht überschrieben. Die Ausgangsdefinition bleibt unverändert; ein zweiter Lauf mit demselben Export ändert nichts. |
| Kommandozeile | `tools/catalog/pim-import.mjs` | `npm run pim -- lesen export.xml` zeigt, was im Export steht. `npm run pim -- pruefen export.xml --produkt data/seed/products/06-spind.json --id <ANTEROS-ID> [--fakten "Material,Schutzart"] [--ausgabe neu.json]` zeigt die Änderungen, Meldungen und neue Fehler der Produktprüfung (`shared/product-check.js`). Exit-Code 0/1/2 wie `npm run ki`. |
| Tests | `tests/pim-import.test.mjs`, `tests/fixtures/pim/` | Verfälschte Beispiele (BMEcat, CSV), Sicherheit des XML-Lesers, Feldhoheit, Mehrdeutigkeiten, Exit-Codes. |

**CSV-Vorlage** (eine Zeile je Produktfamilie bzw. Artikel, Semikolon, UTF-8 oder Windows-1252): `Produkt-ID; Name; Kurztext; Langtext; SAP-Materialnummer; Shop-Nummer; Merkmal: <Name> [Einheit] …; Bild 1 … Bild n; Datenblatt; Zubehör; Ersatzteile`.

**Nächster Schritt mit echten Daten:** Beispielexport einer Spind- oder Schrankfamilie mit `npm run pim -- lesen` ansehen, die Merkmalsnamen für SAP/Shop/Kurztext und die Fakten-Liste festlegen, dann Migration `import_runs`/`import_links`, `importService` und die Seite „Daten aus PIM/SAP übernehmen“ (Schritt 3).
