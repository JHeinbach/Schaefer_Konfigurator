# SAP als Grundlage des Konfigurators – Plan, IS-1-Benennung, Produktblatt

Stand: 13.11.2026 · Code: `shared/sap-stammdaten.js`, `server/lib/produktblatt.js` · Status: **Vorschlag, in SAP noch nichts angelegt**

Kurz:

- Heute führt der Konfigurator: Er kennt Auswahl, Regeln, Stückliste und Preise und schickt SAP fertige Belege. Ziel ist, dass **SAP das Produktwissen führt** (Variantenkonfiguration) und der Konfigurator es nur noch schön darstellt.
- Damit der Wechsel später ohne Umbenennen klappt, liegen die **SAP-Namen für den IS-1-Schrank schon fest** (Klasse `SIT_IS1_SERVER`, 16 Merkmale `SIT_…`, konfigurierbares Material `B50000000000`). Sie stecken in `shared/sap-stammdaten.js`, im Startprodukt (`definition.sap`), in der SAP-Vorschau und im Produktblatt.
- Das **Produktblatt für die Produktion** erzeugt unser Programm ab sofort selbst (PDF mit Maßzeichnung, Merkmalen, Materialnummern, Freigabefeldern). Später kommen die Fertigungspapiere aus SAP; unser Blatt bleibt Vertriebs- und Prüfblatt mit **denselben Merkmalsschlüsseln**.
- Alles, was eine Annahme ist, steht als **Annahme** da. Die Fragen an SAP-Basis, Vertrieb und Produktion stehen in Abschnitt 8.

---

## Inhalt

1. [SAP-Variantenkonfiguration in einfachen Worten](#1-sap-variantenkonfiguration-in-einfachen-worten)
2. [Was im SAP-Modell wohin gehört – Zuordnung zu unseren Strukturen](#2-zuordnung-zu-unseren-strukturen)
3. [Stufenplan: heute → Übergang → Ziel](#3-stufenplan)
4. [Benennungsvorschlag IS-1 Serverrack](#4-benennungsvorschlag-is-1-serverrack)
5. [Kategorien und Produkthierarchie](#5-kategorien-und-produkthierarchie)
6. [Materialnummern der ANTEROS-Artikel](#6-materialnummern-der-anteros-artikel)
7. [Produktblatt / Fertigungsblatt automatisieren](#7-produktblatt--fertigungsblatt-automatisieren)
8. [Was von SAP-Basis, Vertrieb und Produktion gebraucht wird](#8-was-gebraucht-wird)
9. [Risiken](#9-risiken)
10. [Was im Code vorbereitet ist](#10-was-im-code-vorbereitet-ist)
11. [Annahmen](#11-annahmen)

---

## 1. SAP-Variantenkonfiguration in einfachen Worten

Ein Schrank, den es in vielen Ausführungen gibt, wird in SAP **einmal** als „konfigurierbares Material“ angelegt. Dazu kommt eine Liste der Merkmale (Breite, Höhe, Farbe …) mit den erlaubten Werten und Regeln, welche Kombinationen gehen. Im Kundenauftrag wählt man die Werte aus („bewertet“), und SAP leitet daraus Preis, Stückliste und Arbeitsschritte ab.

Es gibt zwei Ausprägungen:

| | **LO-VC** (klassisch) | **AVC** (Advanced Variant Configuration) |
|---|---|---|
| System | SAP ECC 6.0, auch noch S/4HANA | nur S/4HANA (on-premise ab 1709, Cloud) |
| Pflege | SAP-GUI-Transaktionen (CU01, CU61 …) | Fiori-Apps bzw. dieselben Transaktionen, neuer Abhängigkeitseditor |
| Laufzeit | alte Konfigurationsoberfläche | neue Engine, schneller, bessere Fehlermeldungen |
| Bausteine | alles, auch alte Sonderformen (z. B. Aktionen) | einige alte Sonderformen nicht oder anders – **mit der SAP-Basis prüfen** |

**Unser Vorschlag nutzt nur Bausteine, die beide können:** Merkmale mit Einzelwerten, Variantentabellen, Vorbedingungen, Auswahlbedingungen, Prozeduren und Constraints. Damit ist es egal, ob SCHÄFER heute noch ECC fährt oder schon S/4HANA.

### Die Bausteine

| SAP-Baustein | Transaktion (ECC/LO-VC) | Was es ist | Beispiel IS-1 |
|---|---|---|---|
| **Konfigurierbares Material (KMAT)** | MM01, Materialart KMAT, Positionstypengruppe 0002 | Der „Bauplan“-Artikel, den man im Auftrag erfasst | `B50000000000` IS-1 Serverrack konfigurierbar |
| **Klasse (Klassenart 300)** | CL01/CL02 | Behälter für die Merkmale eines Produkts | `SIT_IS1_SERVER` |
| **Merkmal** | CT04 | Eine Auswahl mit Datentyp (CHAR/NUM), Länge, Einheit | `SIT_BREITE_MM` |
| **Merkmalswert** | CT04 (Werte) | Ein erlaubter Wert mit Text | `800` = „800 mm“ |
| **Konfigurationsprofil** | CU41 | Verbindet KMAT und Klasse, legt Oberfläche/Prüfungen fest | `SIT_IS1_SERVER` |
| **Vorbedingung** | CU01 (Abhängigkeit) | Wann ein Wert überhaupt angeboten wird | zweiflügelig nur bei 800 mm |
| **Auswahlbedingung** | CU01 | Wann eine Stücklisten- oder Arbeitsplanposition gilt | Sockel-Position nur bei Aufstellung Sockel |
| **Prozedur** | CU01 | Setzt Werte automatisch | Höhe in mm aus HE |
| **Constraint / Constraint-Netz** | CU21/CU22 | Regeln über mehrere Merkmale, oft mit Tabelle | nur Maßkombinationen aus der Tabelle |
| **Variantentabelle** | CU61 (Struktur), CU60 (Inhalt) | Tabelle gültiger Kombinationen | 12 Maßkombinationen, 48 Bestellnummern |
| **Super-Stückliste** | CS01 | Stückliste mit **allen** möglichen Teilen; Auswahlbedingungen filtern | Grundgestell, Türen, Sockel, Rollen, Lüfter |
| **Super-Arbeitsplan** | CA01 | Arbeitsplan mit allen möglichen Arbeitsschritten | „Rollen montieren“ nur bei Rollen |
| **Variantenkondition** | Konditionsart VA00, Merkmal mit Bezug SDCOM-VKOND, VK11 | Auf- und Abschläge je Ausstattung | Zuschlag Sockel H 100 |
| **Materialvariante** | MM01 (z. B. FERT), Zuordnung zur KMAT | Fertig bewertete Ausführung mit eigener Nummer (lagerfähig) | die 48 Artikel `B5…` aus ANTEROS |
| **Strategiegruppe** | Materialstamm (Disposition) | Wie produziert wird | 25 = Kundeneinzelfertigung mit Variantenkonfiguration (Annahme) |

---

## 2. Zuordnung zu unseren Strukturen

Der Konfigurator wurde schon mit SAP-Begriffen gebaut (`docs/DATABASE_AND_SAP_ARCHITECTURE.md` Abschnitt 6 und 9). So passt das Modell zusammen:

| SAP | Konfigurator heute | IT-Racks (Rack-Engine) | Neu vorbereitet |
|---|---|---|---|
| KMAT | Produkt (`products.id`), Hauptposition (`item_role = 'MAIN'`), `product_numbers.base_material` | Produkt `rack-is1-anteros`, Grundmodell `is1server` | `definition.sap.kmat` = `B50000000000` |
| Klasse (300) | – | – | `definition.sap.klasse` = `SIT_IS1_SERVER` |
| Merkmal | `characteristics[].sapName` → `product_characteristics` | Merkmalsbewertung `rackSummary()` mit `RK_BREITE` … | `SIT_…`-Namen in `shared/sap-stammdaten.js` (Zuordnung Feld ↔ Merkmal) |
| Merkmalswert | `characteristics[].values[].code` → `product_characteristic_values` | Felder der Rack-Auswahl (`width`, `color` …) | Wertcodes (`800`, `9005`, `SO1L` …) je Merkmal |
| Vorbedingung | Regel mit `only`/`not`, `showIf` → `compatibility_rules` (EXCLUDES, CONDITIONAL_SPEC) | Katalogregeln `rack/src/12-rules.js`, `normalize()` | als Text in `IS1_SERVER.beziehungen` |
| Prozedur | Regel mit `set` (REQUIRES), Engine-Ableitungen | `rackHeightMm()`, `articleNumber()` | `SIT_IS1_P_HOEHE_MM`, `SIT_IS1_P_MATNR` |
| Constraint | Regeln über mehrere Merkmale | `rack.allowed.combos`, `snapToPortfolio()` | `SIT_IS1_C_MASSE` mit Tabelle `SIT_IS1_MASSE` |
| Variantentabelle | Artikeltabelle `positions[].rows` → `variant_table_rows` | `rack.allowed.combos` (12), `rack.articles` (48) | `SIT_IS1_MASSE`, `SIT_IS1_MATNR` |
| Super-Stückliste | `positions[]` → `bom_positions` | `bom()` in `rack/src/20-engine.js` | Auswahlbedingungen `SIT_IS1_S_*` |
| Super-Arbeitsplan | **gibt es nicht** | **gibt es nicht** | bleibt in SAP (Produktion) |
| Variantenkondition | Preis je Artikelzeile (Cent) | `rack.prices` je Bestellnummer (heute leer → „auf Anfrage“) | `SIT_VK_ZUSCHLAG` (VA00), Abschnitt 4.5 |
| Materialvariante | Artikelzeile mit `sap` | jede der 48 Bestellnummern | `SIT_MATERIALVARIANTE` (abgeleitet) |
| Merkmalsbewertung im Beleg (E1CUVAL) | `quote_characteristic_values` (`sap_characteristic`, `value_code`) + `quotes.ui_config_state` | gespeichert als `RK_…` | `sapBewertung()` / `sapBewertungAusMerkmalen()` liefern `SIT_…` |
| Kundenauftrag | `quotes`, `quote_items` | gleich | SAP-Vorschau zeigt zusätzlich `variantenkonfiguration` |

Wichtig: Die gespeicherten Vorgänge bleiben unverändert (`RK_…` in `quote_characteristic_values`). Die SAP-Namen werden **beim Senden bzw. Drucken** aus der gespeicherten Auswahl abgeleitet. Ändert SAP später einen Namen, ändert sich nur `shared/sap-stammdaten.js` – keine Migration, keine alten Vorgänge.

---

## 3. Stufenplan

```mermaid
flowchart LR
  A["Stufe 1 – heute<br/>Konfigurator führt<br/>SAP empfängt Auftrag"] --> B["Stufe 2 – Übergang<br/>beide kennen das Modell<br/>Abgleich + Prüfbericht"] --> C["Stufe 3 – Ziel<br/>SAP führt das Produktwissen<br/>Konfigurator liest (OData/RFC/IDoc)"]
```

| | Stufe 1: wir führen, SAP empfängt | Stufe 2: Übergang mit Abgleich | Stufe 3: SAP führt, wir lesen |
|---|---|---|---|
| **Wer pflegt Merkmale, Werte, Regeln** | Konfigurator (Produkt-Assistent, Rack-Katalog) | SAP legt an; Konfigurator gleicht ab | SAP |
| **Wer pflegt Darstellung, Bilder, 3D, Texte** | Konfigurator / ANTEROS | Konfigurator / ANTEROS | Konfigurator / ANTEROS (bleibt so) |
| **Was im Auftrag steht** | Materialvariante (`B50822123320`), Merkmale als Positionstext | KMAT `B50000000000` + Merkmalsbewertung `SIT_…` (oder weiter Materialvariante) | KMAT + Bewertung, von SAP geprüft |
| **Preise** | SAP-Konditionen (empfohlen) oder Konfigurator-Preis als `ZPR0` | PR00 je Variante + VA00-Zuschläge | nur SAP |
| **Stückliste/Arbeitsplan** | in SAP je Materialvariante | Super-Stückliste/-Arbeitsplan in SAP | Super-Stückliste/-Arbeitsplan in SAP |
| **Produktblatt** | unser Programm (fertig) | unser Programm, gleiche Schlüssel wie SAP | Fertigungspapiere aus SAP; unser Blatt für Vertrieb/Prüfung |
| **Technik** | REST/OData `API_SALES_ORDER_SRV` (fertig, Standard aus) bzw. IDoc ORDERS05 | + Konfiguration per IDoc (E1CUCFG/E1CUVAL), BAPI `BAPI_SALESORDER_CREATEFROMDAT2` (Tabellen `ORDER_CFGS_*`) oder Konfigurations-API des Releases | + Modell lesen: IDocs `CHRMAS`, `CLSMAS`, `CLFMAS`, `KNOMAS`, `VTAMAS`/`VTMMAS` oder OData (`API_CLFN_CHARACTERISTIC_SRV`, `API_CLFN_CLASS_SRV`, Produktstamm `API_PRODUCT_SRV`) |

### Stufe 1 – heute (läuft)

1. Der Konfigurator rechnet und speichert wie bisher.
2. Beim Senden an SAP (`server/lib/sap-rest.js`) geht die **Materialvariante** als Material in die Position. Das funktioniert, sobald die 48 Bestellnummern in SAP als Material angelegt sind (Annahme: sie kommen ohnehin aus dem SAP-Materialstamm über ANTEROS).
3. Die Merkmale gehen als Positionstext mit – beim IS-1 schon mit den künftigen SAP-Namen (`SIT_BREITE_MM = 800 (800 mm)` …). Die Vorschau (`GET /api/intern/konfigurationen/:nr/sap`) zeigt zusätzlich das Feld `variantenkonfiguration` (Klasse, KMAT, Bewertung) – es geht **nicht** in die OData-Nutzlast, sonst lehnt SAP den Beleg ab.
4. Produktblatt aus unserem Programm (Abschnitt 7).

### Stufe 2 – Übergang (Abgleich)

1. SAP legt nach Abschnitt 4 an: Merkmale, Klasse, KMAT mit Konfigurationsprofil, Variantentabellen, Beziehungen, Materialvarianten-Zuordnung.
2. **Abgleich:** Die SAP-Klasse wird regelmäßig exportiert (Liste Merkmal/Wert – die Importverwaltung kann „SAP-Konfigurationsmöglichkeiten“ schon einlesen, `docs/ANTEROS-IMPORT.md`) und mit `shared/sap-stammdaten.js` verglichen. Abweichungen (fehlender Wert, anderer Name) stehen im Prüfbericht – nichts wird still geändert.
3. **Gegenprobe:** Für Stichproben (z. B. alle 48 Ausführungen) wird in SAP konfiguriert (CU50 bzw. AVC-Simulation) und geprüft, dass SAP dieselbe Materialvariante findet wie der Konfigurator.
4. Umschalten der Auftragsübergabe von „Materialvariante“ auf „KMAT + Bewertung“, sobald die Gegenprobe stimmt. Bis dahin bleibt Stufe 1 aktiv.

### Stufe 3 – Ziel (SAP führt)

- **Empfehlung: Modell nachts übernehmen, nicht bei jedem Klick fragen.** Der Konfigurator liest Merkmale, Werte und Variantentabellen aus SAP und baut daraus den Produktentwurf (erlaubte Werte, `rack.allowed.combos`, Artikelzeilen). Regeln aus SAP kommen als **inaktive Vorschläge** (`docs/PIM-SAP-IMPORT.md` Abschnitt 6) – Begründungen für Kunden schreibt weiter das Produktmanagement.
- **Abschlussprüfung in SAP:** Vor dem Bestellen prüft SAP die Bewertung (Konsistenz, Preis). Fällt sie durch, sieht der Mitarbeiter die SAP-Meldung.
- Grund für „nachts übernehmen“: Der Kundenkonfigurator muss auch funktionieren, wenn SAP gerade nicht erreichbar ist, und darf nicht bei jeder Drehung des 3D-Modells auf SAP warten.
- Optional prüfen: SAP-Dienst „Variant Configuration and Pricing“ (SAP BTP) für Laufzeitkonfiguration außerhalb von S/4 – nur, wenn SCHÄFER ohnehin BTP nutzt.

---

## 4. Benennungsvorschlag IS-1 Serverrack

Namensregeln (auch im Code geprüft, `pruefeSapName()`):

| Objekt | Regel | Länge (SAP) | Beispiel |
|---|---|---|---|
| Merkmal | `SIT_` + Fachbegriff ohne Umlaute + Einheit bei Maßen | 30 | `SIT_BREITE_MM` |
| Klasse | `SIT_` + Serie + Typ | 18 | `SIT_IS1_SERVER` |
| Variantentabelle | `SIT_` + Serie + Inhalt | 30 | `SIT_IS1_MATNR` |
| Beziehung | `SIT_` + Serie + Art (V/S/P/C) + Zweck | 30 | `SIT_IS1_P_HOEHE_MM` |
| Wert | Kürzel wie im Konfigurationscode des Rack-Konfigurators, Maße als Zahl | 30 | `SO1L`, `800` |
| Material | ANTEROS-Bestellnummer unverändert | 18 (ECC) / 40 (S/4) | `B50822123320` |

`SIT` = SCHÄFER IT-Systems. Das Präfix verhindert Überschneidungen mit Merkmalen der Betriebseinrichtung im selben SAP-Mandanten. Die Merkmale sind **serienneutral** benannt (`SIT_BREITE_MM`, nicht `SIT_IS1_BREITE`), damit PX, NT Box und Netzwerkrack sie später in eigenen Klassen wiederverwenden.

### 4.1 Material, Klasse, Profil

| Objekt | Vorschlag | Bemerkung |
|---|---|---|
| Konfigurierbares Material | **`B50000000000`** „IS-1 Serverrack konfigurierbar“ | Materialart KMAT, Positionstypengruppe 0002, Basismengeneinheit ST. **Annahme:** gleiches Schema wie die Varianten (B5 = IS-1, 0 = Serverrack, Rest 0). Alternative: `IS1-SERVERRACK-KMAT`, falls alphanumerische Nummern ohne Ziffernschema üblich sind |
| Klasse | **`SIT_IS1_SERVER`**, Klassenart 300 | „IS-1 Serverrack (Variantenklasse)“ |
| Konfigurationsprofil | `SIT_IS1_SERVER` | Bewertung im Auftrag, Prüfung „vollständig/konsistent“ |
| Disposition | Strategiegruppe 25, Beschaffung E | **Annahme**, mit Produktion klären (bei lagerhaltigen Varianten eher Vorplanung) |
| Materialvarianten | die 48 Bestellnummern `B5…` | in der KMAT als Varianten zuordnen, damit SAP sie bei passender Bewertung selbst findet |

### 4.2 Merkmale

| Merkmal | Bezeichnung | Format | Werte (Code = Text) | Feld im Konfigurator | Herkunft |
|---|---|---|---|---|---|
| `SIT_BAUREIHE` | Baureihe | CHAR 4 | `IS1` = IS-1 | `series` | fest |
| `SIT_SCHRANKTYP` | Schranktyp | CHAR 8 | `SERVER` = Serverrack | `model` (`is1server`) | fest |
| `SIT_BREITE_MM` | Breite | NUM 4, mm | `700`, `800` | `width` | Auswahl |
| `SIT_HOEHE_HE` | Höhe in HE | NUM 2 (ohne Einheit) | `25`, `43`, `47` | `he` | Auswahl |
| `SIT_HOEHE_MM` | Höhe | NUM 4, mm | `1200`, `2000`, `2200` | aus `he` | Prozedur |
| `SIT_TIEFE_MM` | Tiefe | NUM 4, mm | `900`, `1000`, `1200` | `depth` | Auswahl |
| `SIT_FARBE_RAL` | Farbe | CHAR 4 | `7035` = RAL 7035 Lichtgrau, `9005` = RAL 9005 Tiefschwarz | `color` | Auswahl |
| `SIT_TUER_VORNE` | Fronttür | CHAR 4 | `P` = passiv belüftet (später: `G` Sichttür, `S` geschlossen) | `doorFront` | beim Serverrack fest |
| `SIT_TUER_HINTEN` | Rücktür | CHAR 4 | `P` = passiv belüftet | `doorRear` | beim Serverrack fest |
| `SIT_TUER_TEILUNG` | Türteilung | CHAR 6 | `EINFL` = einflügelig, `ZWEIFL` = zweiflügelig (nur 800 mm; im ANTEROS-Bestand derzeit kein Artikel) | `doorStyle` | Auswahl |
| `SIT_SEITENWAND` | Seitenwände | CHAR 4 | `SW2` = beidseitig, `OS` = ohne, `AR` = angereiht | `sides` | Auswahl |
| `SIT_AUFSTELLUNG` | Aufstellung | CHAR 4 | `FUSS` = Nivellierfüße (Serie), `SO1`/`SO1L` = Sockel H 100 geschlossen/belüftet, `SO2`/`SO2L` = Sockel H 200, `LR` = Lenkrollen | `base` | Auswahl |
| `SIT_DACH` | Dach | CHAR 4 | `DK` = mit Kabeleinführung (Serie), `DG` = geschlossen, `DGE` = geschlossen erhöht | `roof` | Auswahl |
| `SIT_KUEHLUNG` | Kühlung | CHAR 4 | `OHNE`, `DL2`/`DL4`/`DL6` = Aktivlüfter im Dach | `cooling` | Auswahl |
| `SIT_SCHLOSS` | Schließsystem | CHAR 4 | `STD` (Serie), `ZY` = eigene Schließanlage, `ELB`/`ELS`/`ELW`/`ELF` = iQdata e-lock | `lock` | Auswahl |
| `SIT_MATERIALVARIANTE` | Materialvariante | CHAR 18 | z. B. `B50822123320` | aus Maßen, Türen, Seitenwänden, Farbe | Prozedur/Tabelle |

Hinweise:

- Wert-Kürzel = Kürzel des „Konfigurationscodes“ im Rack-Konfigurator (`rack/src/11-products.js`, `SAP_BASE`, `SAP_COOL` …). Mitarbeiter kennen sie schon.
- Beim echten IS-1 (nur ANTEROS-Daten) bietet der Konfigurator derzeit nur an, was als ANTEROS-Artikel existiert: Sockel H 100/200, Lenkrollen, Aktivlüfter, Anreihung. Dach geschlossen, Schließsysteme, PDU, Monitoring entfallen dort (`docs/ANTEROS-IMPORT.md`). Die Merkmale sind trotzdem angelegt, damit das Modell nicht wächst, wenn Artikel dazukommen.
- **Kein Merkmal** werden lose Zubehörteile (Kabelführungsbügel, Fachböden, PDUs): Sie sind eigene Auftragspositionen mit eigener Materialnummer. Merkmal wird nur, was **am Schrank verbaut** wird und die Fertigung ändert (Sockel, Rollen, Lüfter, Türen, Seitenwände).
- SideCooler, BackCooler, Einhausung sind eigene Produkte (IT-Cooling), kein Merkmal des Schranks.

### 4.3 Variantentabellen

| Tabelle | Spalten | Zeilen | Quelle im Konfigurator |
|---|---|---|---|
| `SIT_IS1_MASSE` | `SIT_BREITE_MM`, `SIT_HOEHE_HE`, `SIT_TIEFE_MM` | 12 gültige Maßkombinationen | `rack.allowed.combos` |
| `SIT_IS1_MATNR` | Breite, HE, Tiefe, Türen vorne/hinten, Seitenwand, Farbe → `SIT_MATERIALVARIANTE` | 48 | `rack.articles` |

Beide Tabellen lassen sich direkt aus dem Startprodukt erzeugen (je Bestellnummer `materialnummerZerlegen()`).

### 4.4 Beziehungswissen

| Name | Art | Inhalt (vereinfacht) | Im Konfigurator heute |
|---|---|---|---|
| `SIT_IS1_C_MASSE` | Constraint | nur Kombinationen aus `SIT_IS1_MASSE` | `rack.allowed.combos`, `snapToPortfolio()` |
| `SIT_IS1_P_HOEHE_MM` | Prozedur | 25 → 1.200, 43 → 2.000, 47 → 2.200 mm | `rackHeightMm()` |
| `SIT_IS1_P_MATNR` | Prozedur | `SIT_MATERIALVARIANTE` aus `SIT_IS1_MATNR` | `articleNumber()` |
| `SIT_IS1_V_ZWEIFL` | Vorbedingung | zweiflügelig nur 800 mm, 43/47 HE, 1.000/1.200 mm | Portfolio (`dbl`) |
| `SIT_IS1_V_ROLLEN` | Vorbedingung | Lenkrollen nicht bei Anreihung | Regelwerk `12-rules.js` |
| `SIT_IS1_S_SOCKEL` | Auswahlbedingung | Sockelposition bei `SO1`/`SO1L`/`SO2`/`SO2L`, Material nach Breite/Tiefe/Farbe | `bom()` Aufstellung |
| `SIT_IS1_S_ROLLEN` | Auswahlbedingung | Position 506790300 bei `LR` | `bom()` Aufstellung |
| `SIT_IS1_S_LUEFTER` | Auswahlbedingung | Lüftermodul 7719300, Menge 1/2/3 bei `DL2`/`DL4`/`DL6` | `COOLING` |
| `SIT_IS1_P_VKOND` | Prozedur | setzt Variantenschlüssel für Zuschläge | `rack.prices` |

### 4.5 Preise

- **Grundpreis:** Konditionsart PR00 je Materialvariante (48 Preise) – oder ein KMAT-Grundpreis plus Zuschläge für Höhe/Tiefe. Empfehlung: PR00 je Variante, weil die Varianten ohnehin existieren und ANTEROS/Shop je Bestellnummer denken.
- **Zuschläge:** Merkmal `SIT_VK_ZUSCHLAG` (mehrwertig, Bezug `SDCOM-VKOND`), Konditionsart VA00, Konditionssätze je Variantenschlüssel (z. B. `IS1_SO1`, `IS1_LR`, `IS1_DL2`).
- Der Konfigurator rechnet weiter in ganzen Cent (`rack.prices` je Bestellnummer). In Stufe 3 kommen diese Preise aus SAP (`pricing.source = "SAP, Stand …"`).

---

## 5. Kategorien und Produkthierarchie

| Stufe | SAP-Produkthierarchie (PRODH, 5 + 5 + 8) | Name | Im Konfigurator |
|---|---|---|---|
| 1 Sparte | `ITSYS` | SCHÄFER IT-Systems | Bereich IT-Racks (`products.area = 'rack'`) |
| 2 Produktgruppe | `ITSYSRACKS` | Racks | Kategorie „IT-Racks“ (`definition.category`) |
| 3 Serie/Typ | `ITSYSRACKSIS1SERVR` | IS-1 Serverrack | Produkt `rack-is1-anteros`, Grundmodell `is1server` |
| (Ausführung) | Materialvarianten | 48 Bestellnummern | `rack.articles` |

Weitere Vorschläge: Materialgruppe `RACK-IS1` „Racks IS-1“; Sparte (SPART, 2 Zeichen) **bei der SAP-Vertriebsabteilung erfragen** (`SAP_SPARTE`). Spätere Serien nach demselben Muster: `ITSYSRACKSIS1NETZ` (Netzwerkrack), `ITSYSRACKSPX` (PX), `ITSYSRACKSNTBOX` (NT Box). Alle Werte sind **Annahmen**, bis die SAP-Stammdatenpflege sie bestätigt.

---

## 6. Materialnummern der ANTEROS-Artikel

Abgeleitet aus den 48 Artikeln im Startprodukt (`data/seed/products/19-rack-is1-anteros.json`) und dem Katalog IT-Rack 05/2024 (S. 15, 19). Geprüft im Test `tests/produktblatt.test.mjs`: alle 48 lassen sich zerlegen und identisch wieder bilden.

Beispiel `B50822123320`:

| Stelle | Wert | Bedeutung | Werte |
|---|---|---|---|
| 1 | `B` | Präfix Bestellnummer (ANTEROS) | immer B |
| 2 | `5` | Baureihe IS-1 | 5 = IS-1 (7 = PX) |
| 3 | `0` | Schranktyp | 0 Serverrack, 1 Schutzschrank IP54, 2/3 Colocation 2/3 Abteile, 5 Netzwerkrack, 6 Netzwerkrack mit Lüftern |
| 4 | `8` | Breite ÷ 100 | 6, 7, 8 |
| 5–6 | `22` | Außenhöhe ÷ 100 | 12 (25 HE), 20 (43 HE), 22 (47 HE); **21** = 2.000 mm bei Tiefe 900 (Katalogregel) |
| 7–8 | `12` | Tiefe ÷ 100 | 09, 10, 12 |
| 9 | `3` | Fronttür | 1 Sichttür, 2 geschlossen, 3 passiv belüftet; 4/5/6 = dasselbe zweiflügelig |
| 10 | `3` | Rücktür | wie Stelle 9, 0 ohne, 7 Rückwand |
| 11 | `2` | Seitenwände | 2 mit, 0 ohne |
| 12 | `0` | Farbe | 0 RAL 7035, 5 RAL 9005 |

**Annahmen und offene Punkte:**

- Annahme: Die ANTEROS-Bestellnummer ist identisch mit der SAP-Materialnummer (mit führendem `B`). Zubehör heißt in ANTEROS mit `B` (z. B. `B7968400`), im Katalog ohne (`7968400`). Welche Schreibweise SAP führt, ist **zu klären**.
- Annahme aus den Sockel-Paaren im Katalog: Zubehör-Nummern mit Endung `00` sind RAL 7035, mit `50` RAL 9005 (z. B. `506522500` / `506522550`).
- 4 Artikel mit Verwendung „intern“ (Dummys, `B50822120606001`) sind bewusst nicht übernommen.

---

## 7. Produktblatt / Fertigungsblatt automatisieren

### 7.1 Was das Blatt enthält (umgesetzt)

`GET /api/intern/konfigurationen/:nr/produktblatt` → PDF (A4, meist 2 Seiten):

- Kopf: SCHÄFER IT-Systems, Vorgangsnummer und Version, Datum, Kunde mit SAP-Kundennummer, Bearbeiter (Vertrieb), erstellt von, Stückzahl, Status
- Produkt, Serie, Materialnummer des Grundschranks
- Maße: Nennmaß B × H × T, Höheneinheiten, Außenmaß mit Anbauteilen, Gesamthöhe mit Aufstellung, Farbe (mit Farbfeld), Türen, Seitenwände, Dach, Kühlung, Schloss, Schutzart/Traglast, Rahmenabstand
- **Maßzeichnung** Vorder- und Seitenansicht, vektoriell, gleicher Maßstab, mit Bemaßungslinien (Breite, Tiefe, Höhe mit HE, Gesamthöhe, Sockel-/Rollenhöhe), 19″-Ebene, Tür(en), Griff, Sockel/Rollen/Füße
- Merkmale mit **SAP-Merkmalsname, Wertcode und Bedeutung**, dazu Klasse, KMAT, Materialvariante, Produkthierarchie
- Materialnummern: Grundschrank + Zubehör mit Menge je Schrank und gesamt (ohne Preise)
- Serienausstattung laut Katalog, Hinweisfeld (mit Kommentar aus dem Vorgang), Prüf- und Freigabefelder (Erstellt, Technisch geprüft, Freigabe Fertigung – Name, Datum, Unterschrift)
- Fußzeile mit Stand und „Seite x von y“

Mit `?format=json` liefert dieselbe Adresse die Inhalte als Daten (Vorschau in der Oberfläche), mit `?ansehen=1` öffnet der Browser das PDF direkt.

### 7.2 Zwei Wege

**Variante A – SAP erzeugt die Blätter.** Ablauf: Kundenauftrag mit KMAT und Bewertung → Bedarf → Planauftrag → **Fertigungsauftrag** (CO01/automatisch) → SAP löst Super-Stückliste und Super-Arbeitsplan anhand der Bewertung auf → Arbeitspapiere drucken (CO04N bzw. Druck beim Freigeben) über Formulare (**SmartForms** oder **Adobe Forms**, in S/4HANA über das Output Management).

**Variante B – unser Programm erzeugt die Blätter.** Ablauf: Konfiguration gespeichert → Produktblatt per Knopf (oder später automatisch beim Status „bestellt“) → PDF an Produktion/Prüfung.

| Kriterium | A: SAP | B: unser Programm |
|---|---|---|
| Wann verfügbar | erst ab Fertigungsauftrag (nach Bestellung und SAP-Anlage) | **sofort**, schon im Angebot und zur technischen Freigabe |
| Voraussetzungen | komplettes SAP-Modell (Abschnitt 4), Super-Stückliste, Super-Arbeitsplan, Formularentwicklung (ABAP/Forms) | **erfüllt** (gebaut) |
| Maßzeichnung | schwierig: SAP-Formulare zeichnen keine variablen Bemaßungen; üblich ist eine Zeichnung aus DMS je Variante | **ja**, aus den Maßen erzeugt |
| Verbindlichkeit für die Fertigung | **hoch**: Stückliste, Arbeitsplan, Rückmeldung, Termine aus einem System | mittel: Prüf-/Freigabeblatt, kein Ersatz für Fertigungsauftrag |
| Änderungen nach der Bestellung | in SAP nachvollziehbar (Auftragsänderung) | neues Blatt je Vorgangsversion (Version steht im Blatt) |
| Aufwand | hoch (SAP-Beratung, Formulare, Tests) | gering (läuft) |
| Abhängigkeit | SAP-Modell muss stimmen | Konfigurator-Daten müssen stimmen |

### 7.3 Empfehlung

1. **Jetzt: Variante B.** Unser Produktblatt für Angebot, technische Prüfung und Freigabe nutzen. Es trägt schon die künftigen SAP-Merkmalsnamen und die Materialnummern – die Produktion gewöhnt sich an dieselben Schlüssel.
2. **Später (ab Stufe 2/3): Fertigungspapiere aus SAP** (Variante A) für Stückliste, Arbeitsplan und Rückmeldung. Unser Blatt bleibt **Vertriebs- und Prüfblatt** mit identischen Merkmalsschlüsseln, damit beide Blätter direkt vergleichbar sind.
3. **Brücke:** Unser PDF (mit Maßzeichnung) als **Anlage am SAP-Kundenauftrag** ablegen (Anlagen-API des Releases, z. B. `API_CV_ATTACHMENT_SRV`, oder DMS) – dann hat SAP die Zeichnung, die es selbst nicht erzeugen kann.

### 7.4 Was jeweils noch nötig ist

| Für | Schritt | Wer |
|---|---|---|
| B (erledigt) | Knopf „Produktblatt“ in der Detailansicht jedes Rack-Vorgangs (Mitarbeiterbereich IT-Racks → Konfigurationen) | Oberfläche |
| B (jetzt) | Inhalt mit Produktion abstimmen: fehlen Felder (z. B. Lieferdatum, Montagehinweise, Prüfmerkmale)? Ist die Zeichnung so brauchbar? | Produktion, Jakob |
| B (später) | automatisch beim Status „bestellt“ erzeugen, ablegen (Blob) und an ein Postfach der Produktion senden | Entwicklung |
| A | SAP-Modell nach Abschnitt 4 anlegen, Super-Stückliste und Super-Arbeitsplan pflegen | SAP-Produktmanagement/-Beratung |
| A | Formular für Fertigungsauftrag (SmartForms/Adobe Forms) mit denselben Merkmalen; Zeichnung aus DMS oder Anlage | SAP-Entwicklung |
| A + B | Anlage des Produktblatts am SAP-Auftrag (Brücke) | Entwicklung + SAP-Basis |

---

## 8. Was gebraucht wird

**SAP-Basis / IT**

- [ ] SAP-Version und Release (ECC 6.0 / S/4HANA on-premise / Cloud); LO-VC oder AVC im Einsatz?
- [ ] Gibt es schon konfigurierbare Materialien (KMAT) bei SCHÄFER? Namensregeln für Merkmale/Klassen vorhanden (Präfix)?
- [ ] Welcher Weg für Aufträge mit Konfiguration: IDoc ORDERS05 (E1CUCFG/E1CUVAL), BAPI, Konfigurations-API? Middleware vorhanden?
- [ ] Lesen des Modells (Stufe 3): IDocs `CHRMAS`/`CLSMAS`/`KNOMAS`/`VTMMAS` oder OData-Dienste aktivierbar?
- [ ] Anlagen am Kundenauftrag per API möglich (Brücke für das Produktblatt)?

**SAP-Vertrieb / Stammdaten**

- [ ] Sind die 48 IS-1-Bestellnummern als Material angelegt? Schreibweise mit oder ohne `B`?
- [ ] Sparte, Produkthierarchie, Materialgruppe für IT-Systems bestätigen oder ersetzen (Abschnitt 5)
- [ ] KMAT-Nummer festlegen (Vorschlag `B50000000000`)
- [ ] Preisfindung: PR00 je Variante und VA00-Zuschläge – oder anders?

**Produktion**

- [ ] Inhalt und Aufbau des Produktblatts prüfen (Muster: Route mit `?ansehen=1`)
- [ ] Gibt es heute Fertigungszeichnungen je Variante (DMS)? Dann gehört deren Nummer ins Blatt.
- [ ] Wer prüft und gibt frei (Namen der Felder auf dem Blatt)?

**Jakob / Produktmanagement**

- [ ] Benennung in Abschnitt 4 freigeben oder ändern (Änderung nur in `shared/sap-stammdaten.js`)
- [ ] Reihenfolge der nächsten Serien (Netzwerkrack, PX, NT Box)

---

## 9. Risiken

| Risiko | Folge | Gegenmaßnahme |
|---|---|---|
| SAP legt andere Namen an als vorgeschlagen | Abgleich schlägt fehl | Namen nur an einer Stelle (`shared/sap-stammdaten.js`); gespeicherte Vorgänge enthalten weiter `RK_…` und werden beim Senden übersetzt |
| Zwei Wahrheiten in Stufe 2 (Konfigurator und SAP) | Konfigurator bietet an, was SAP ablehnt (oder umgekehrt) | Prüfbericht + Gegenprobe aller 48 Varianten; Umschalten erst, wenn sie stimmt |
| Beziehungswissen in SAP ist Code | nicht vollständig übersetzbar | nur einfache Formen als Regelvorschlag; Rest bleibt in SAP (Abschlussprüfung) |
| AVC kann einzelne alte Bausteine nicht | Modell muss umgebaut werden | nur gemeinsame Bausteine verwenden (Abschnitt 1) |
| SAP nicht erreichbar | Kundenkonfigurator steht | Modell nachts übernehmen, Laufzeit lokal |
| Materialnummer ≠ ANTEROS-Code | falsches Material im Auftrag | Schreibweise klären (Abschnitt 6); SAP-Vorschau zeigt jede Position vor dem Senden |
| Produktblatt wird als verbindliche Fertigungsunterlage missverstanden | Fertigung nach ungeprüften Daten | Freigabefelder, Hinweis „Nur gültig mit Freigabe“, Vorgangsversion im Blatt |
| Maße auf dem Blatt aus Katalogzuschlägen | kleine Abweichungen zur Fertigungszeichnung | Nennmaße als Bezug, Hinweis „verbindlich ist die Fertigungszeichnung“; Zuschläge mit Produktion prüfen |
| Startprodukt bekommt `definition.sap` | beim nächsten ANTEROS-Abgleich einmalig eine neue Produktversion | gewollt; danach wieder „unverändert“ |

---

## 10. Was im Code vorbereitet ist

| Teil | Wo | Inhalt |
|---|---|---|
| Benennung und Bewertung | `shared/sap-stammdaten.js` | `SAP_NAMENSKONVENTION`, `pruefeSapName()`, `PRODUKTHIERARCHIE`, `IS1_SERVER` (KMAT, Klasse, Merkmale, Tabellen, Beziehungen, Preise), `materialnummerZerlegen()`, `materialnummerBilden()`, `sapBewertung(werte)`, `sapBewertungAusMerkmalen(merkmale)`, `sapProduktangaben(modell)` |
| Produktdefinition | `data/seed/products/19-rack-is1-anteros.json` → `definition.sap` | KMAT, Klasse, Produkthierarchie, Materialgruppe, Merkmalsnamen; erzeugt von `server/lib/import/anteros-rack.js` (Startdatei und ANTEROS-Abgleich ergeben dasselbe Produkt) |
| SAP-Vorschau/-Versand | `server/lib/sap-rest.js` | Ergebnisfeld `variantenkonfiguration`; Positionstext beim IS-1 mit `SIT_…`-Merkmalen; OData-Nutzlast unverändert |
| Maße | `server/lib/rack-engine.js` → `rackMasse(values)` | Nenn-/Außenmaße, Aufstellung, Ausstattung aus dem gespeicherten Rack-Stand |
| Produktblatt | `server/lib/produktblatt.js` → `produktblattDaten()`, `produktblattPdf()` | PDF-Bausteine aus `server/lib/pdf-angebot.js` (`createDoc` u. a.) |
| Route | `server/api/staff.js` | `GET /api/intern/konfigurationen/:nr/produktblatt` (Recht „konfigurationen“, nur IT-Racks) |
| Tests | `tests/produktblatt.test.mjs` | Namen, 48 Bestellnummern, Bewertung, Nutzlast, PDF-Inhalt, Route |

**Namen ändern:** nur `shared/sap-stammdaten.js` anpassen → Startprodukt neu erzeugen (`npm run anteros:rack -- data/seed/anteros/produkte-is1.xlsx data/seed/anteros/reihe-is1.xlsx`, Quelldatum beibehalten) → `npm run db:seed-sql` → `npm test`.

**Nächste Serie anlegen:** in `shared/sap-stammdaten.js` ein Objekt wie `IS1_SERVER` ergänzen und in `SAP_KLASSEN` unter dem Grundmodell eintragen (z. B. `is1network`). Bewertung, Produktblatt und SAP-Vorschau ziehen automatisch nach.

---

## 11. Annahmen

1. KMAT-Nummer `B50000000000` (Schema der Varianten, Rest 0) – Alternative alphanumerisch.
2. Produkthierarchie `ITSYS` / `ITSYSRACKS` / `ITSYSRACKSIS1SERVR`, Materialgruppe `RACK-IS1`, Präfix `SIT`.
3. Strategiegruppe 25 (Kundeneinzelfertigung mit Variantenkonfiguration), Beschaffungsart E.
4. ANTEROS-Bestellnummer = SAP-Materialnummer (mit `B`).
5. Zubehör-Endung `00` = RAL 7035, `50` = RAL 9005.
6. Bedeutung der Materialnummer-Stellen wie in Abschnitt 6 (aus Katalog und Konfigurator-Code abgeleitet, an allen 48 Artikeln bestätigt; die Stellen 2–3 für andere Serien sind aus dem Katalog übernommen, aber nicht an ANTEROS-Daten geprüft).
7. Außenmaße aus den Katalogzuschlägen (Tür +6, Seitenwand +4,5, Dach +10,5 mm; Nivellierfüße mind. 16 mm, verstellbar).
8. Wertkürzel der Merkmale folgen dem Konfigurationscode des Rack-Konfigurators; SAP kann eigene Codes wählen, dann ändert sich nur die Wertliste.
