# IT-Systems Power, Monitoring und Security

Inhalt: Überblick, Quellen, Baukasten, alle Steckdosenleisten (PDUs) mit Steckdosenbelegung, USV/Powerbox, Monitoring,
Security, Netzwerk-Elektrozubehör, Konstruktion für 3D, Regeln, Konflikte und offene Punkte. Stand 02.12.2026, Phase 2
(offline, nur lokale Quellen). Maschinenlesbar: `daten.json` mit 109 Produkten, 48 Zubehörteilen und 27 Regeln. Bilder: `bilder.json`.

## 1. Überblick

SCHÄFER IT-Systems verkauft unter der Marke **iQdata** drei Bereiche: Power (Steckdosenleisten, auf Englisch PDU = Power
Distribution Unit), Monitoring (Überwachung von Temperatur, Feuchte, Tür, Leckage usw.) und Security (elektronische
Schrankgriffe, Zutrittskontrolle, Brandfrüherkennung).

| Bereich | Aktuelle Produkte | Vorgänger (Gesamtkatalog 12/21) |
|---|---|---|
| Power | **iFlex** Smart und Basic (Profil 65 x 52,6 mm), **xFlex** (Baukasten mit Steckmodul), **EasyNet** Basic (Profil 44 x 47 mm), **Quad-Outlet**, AdaptiveSensors | iQdata Power MI/MIS/MIO/MIOS (44 x 65 mm, OLED), MIL, MI Inline, NI Basic, ÜSS Inline |
| Monitoring | RMS 222, RMS 442 (+LTE), RMS 842+ (+LTE), Extension Unit, 64DI, Stabsensoren, CAN-Sensoren | gleich |
| Security | e-lock Wired, Wireless, Stand-Alone, e-lock 1150; Access Unit HID/Wireless, Control Unit, Locking Unit 1150, CAN-Tastatur | zusätzlich TITANUS RACK·SENS (Wagner) |
| USV | kein Katalogartikel; nur als Teil der Edge-Systeme (Online-USV, Powerbox) | – |

Die Steckdosenbelegung ist in allen Tabellen als **Anzahl je Typ** belegt (Klasse A). Die genaue **Reihenfolge, Ausrichtung
und Rastermaße** stehen in keiner lokalen Quelle. Produktfotos sind lokal nicht vorhanden. Diese Angaben sind deshalb
abgeleitet (C) oder Annahme (D) und stehen in Abschnitt 13 unter „offen“.

## 2. Quellen

| ID | Quelle | Fundort |
|---|---|---|
| Q1 | Broschüre Power Distribution Units IT_Power_D (Dr.-Nr. 0106/04.24) | `quellen/text/it-power/` |
| Q2 | Datenblatt iFlex Rack PDU (0087/05.25) | `quellen/text/it-iflex/` |
| Q3 | Bedienungsanleitung iFlex PDU (12.06.2024) | `quellen/text/it-iflex-manual/` |
| Q4 / Q5 / Q6 | xFlex Flyer (0171/11.24), Datenblatt (0220/04.25), Quickstart | `it-xflex/`, `it-xflex-datenblatt/`, `it-xflex-quickstart/` |
| Q7 | Flyer Quad-Outlet (0168/11.24) | `it-quad-outlet/` |
| Q8 / Q9 | AdaptiveSensors Flyer (0177/04.25) und Manual (20.05.2026) | `it-sensoren/`, `it-sensoren-manual/` |
| Q10 | Bedienungsanleitung EasyNet PDU Basic (28.06.2024) | `it-easynet-manual/` |
| Q11 | IT Gesamtkatalog (12/21) – Power S. 104–121, Monitoring, Security | `it-gesamtkatalog/` |
| Q12 | Broschüre iQdata Monitoring (12/2021) | `it-monitoring/` |
| Q13 | Bedienungsanleitung RMS | `it-rms-manual/` |
| Q14 / Q15 | Datenblätter RMS 442 LTE / RMS 842 LTE (28.11.2022) | `it-rms442-lte/`, `it-rms842-lte/` |
| Q16 | Broschüre iQdata Security (12/2021) | `it-security/` |
| Q17–Q22 | Produktdatenblätter e-lock 1150, Stand Alone, Access Unit HID, Access Wireless, Control Unit, CAN-Tastatur (05/2019) | `it-sec-*/` |
| Q23 | Katalog Rack IT_Rack_D (aktuell) – Security S. 42–50, Zubehör S. 81–86 | `it-rack/` |
| Q24 | Katalog Netzwerk (12/2021) – Systemzubehör S. 35–43 | `it-netzwerk/` |
| Q25 / Q26 | Edge Datenblatt / Edge Übersichtsbroschüre | `it-edge-datenblatt/`, `it-edge-uebersicht/` |
| Q27 | Konformitätserklärungen (iFlex, xFlex, AdaptiveSensors, RMS) | `it-konf-*/` |
| Q28 | Broschüre iQdata Übersicht (2016) | `it-iqdata/` |
| Q29 | Archivbericht C (Sekundärquelle mit Beobachtungen aus Website-Bildern, die lokal fehlen) | `archiv/SCHAEFER Rack-Konfigurator/research/C-power-monitoring-security.md` |
| Q30 | Katalogseiten als JPG (319 x 450 px) | `RACK_COOLING_DIGITAL_LIBRARY/sources/pages/IT_Rack_D/` |
| Q31 | Live-Konfigurator Seed-Daten (Rack) | `schaefer-konfigurator-live/data/seed/products/19–25-rack-*.json` |
| Q32 | Register Web/PDU-Konfigurator | `quellen/register/it-web.jsonl`, `it-konfig.jsonl` |

**Belegklassen:**
- **A:** Herstellerangabe.
- **B:** sichtbar im Herstellerfoto.
- **C:** abgeleitet. Darunter fallen Beobachtungen aus dem Archivbericht Q29, weil die Bilder dazu lokal fehlen.
- **D:** Annahme.

Ohne Zusatz gilt in Tabellen **A**. Seitenangaben „S. n“ entsprechen der Datei `seite-0nn.txt`.

## 3. Baukasten der PDUs

### 3.1 Profile im Vergleich (Q1 S. 6, S. 22, S. 34)

| | iFlex / xFlex | EasyNet | Vorgänger iQdata Smart | Vorgänger MIL / NI Basic |
|---|---|---|---|---|
| Profil (Front x Tiefe) | **65 x 52,6 mm** (Datenblatt: 52,5; 19"-Smart S/M/O: **doppelte Tiefe ≈ 105 mm**, C) | **44,0 x 47,0 mm** | 44 x 65 mm (Q11 S. 111) | 44 x 47 mm (Q11 S. 113, Q24 S. 35) |
| Höhe horizontal | 1,5 HE | 1 HE | – | 19"-NI: 1 HE (C) |
| Material | Aluminium 1,5 mm, eloxiert | Aluminium 1,5 mm eloxiert + Kunststoffabdeckung grau | Alu eloxiert | Alu eloxiert |
| Standardfarbe | RAL 9005 (Typ-Suffix `_BK`) | grau (Bild ≈ RAL 7035, C); 6 Farben möglich | – | – |
| Sonderfarben | Grün, Orange, Blau, Rot, Gelb (xFlex auch Silber) | 6 Farben (welche: offen) | – | – |
| Montage vertikal | 0 HE, werkzeuglos: Kunststoffknöpfe hinten → IS-1-Winkel 7782740/7782840 | Winkel an den Endkappen, in 90°-Schritten drehbar | Multibefestigungsset | – |
| Montage 19" | feste Winkel mit 4 Bohrungen | dieselben Winkel (2 im Lieferumfang) | – | – |
| Zuleitung | 3 m: H05VV-F3G 2,5 mm² (16 A 1ph), F5G 2,5 (16 A 3ph), F3G 6,0 (32 A 1ph), F5G 6,0 (32 A 3ph) | 1ph 19": 05VV-F3G 1,5 mm², 2 m; vertikal 2,5 mm² 3 m | H05VV-F 2,5 (4 mm² bei 32 A), 3 m | – |

### 3.2 Typenschlüssel iFlex (aus Q1 S. 24–27, Deutung C)

`I-S-PDU S3-16/24-6-0C_BK` wird so gelesen:

| Teil | Bedeutung |
|---|---|
| `I-S-PDU` / `I-B-PDU` | iFlex Smart / iFlex Basic |
| `S` | Klasse (siehe nächste Liste) |
| `3-16` | Phasen und Nennstrom |
| `24-6-0` | Anzahl C13 – C19 – Schuko (CEE 7/3) |
| `C` | Stecker IEC 60309 (CEE) |
| `2` | Stecker IEC 60320 C20 |
| `T_` | Gruppenabsicherung 16 A vorhanden |
| `RCM` | Differenzstrommessung (RCM = Residual Current Monitoring) |
| `_BK` | Profil schwarz |

Die Klassen:
- **I** = Input Metered: Messung am Eingang.
- **S** = Switched: Eingangsmessung, Ausgänge schaltbar.
- **M** = Managed: Eingang und Ausgänge gemessen, Ausgänge schaltbar.
- **O** = Output Metered: Eingang und Ausgänge gemessen.

### 3.3 Schutzorgane (Q1 S. 17–19, S. 22)

- **Thermischer Überlastschalter:** Er wird nach dem Auslösen zurückgesetzt, indem man den herausgesprungenen Knopf eindrückt. Bei 32 A ist er Standard: 16 A je Gruppe.
- **Schmelzsicherung:** Glas- oder D-Sicherung (DIAZED). Bei iFlex ist sie im laufenden Betrieb tauschbar (hot-swap).
- **Leistungsschutzschalter:** thermisch-magnetisch oder hydraulisch-magnetisch. Der hydraulisch-magnetische ist temperaturunabhängig. **Über 45 °C** wird ein Schalter ohne thermische Auslösung eingesetzt.
- **Überspannungsschutz Typ 3** (DIN EN 61643-11):
  - als Steckmodul, hot-swap;
  - UOC 6 kV (1ph) bzw. 16 kV gesamt (3ph);
  - UP L/N-PE < 1,5 kV;
  - UC 255 V AC;
  - Anzeige grün/rot;
  - Fernmeldekontakt am Controller.
- **Regel:** Über 16 A ist ein Überlastschutz je Gruppe Pflicht.

## 4. iFlex Smart Rack PDU (Q1 S. 24, mit RCM S. 25)

Alle Typen sind schwarz (`_BK`) und haben eine Eingangsmessung mit ±1 %. Zur Anzeige gehören ein LCD mit Hintergrundlicht und zwei Tasten.

Der Stecker hängt nur von Phasen und Nennstrom ab:

| Phasen / Strom | Stecker | Absicherung |
|---|---|---|
| 1ph 16 A | IEC 60320 C20 | keine |
| 1ph 32 A | IEC 60309 1ph/N/PE 6h | 2 x 16 A |
| 3ph 16 A | IEC 60309 3ph/N/PE 6h | keine |
| 3ph 32 A | IEC 60309 3ph/N/PE 6h | 6 x 16 A |

Die Länge ist in mm angegeben. 440 mm bedeutet eine 19"-Leiste mit 1,5 HE, alle anderen Längen sind vertikal mit 0 HE eingebaut. Die RCM-Ausführung ist um 50 mm länger. Ausnahme sind die 440-mm-Typen, die bei 440 mm bleiben.

| Typ | C13 | C19 | Länge | Bestell-Nr. | Länge RCM | Bestell-Nr. RCM |
|---|---|---|---|---|---|---|
| I1-16/12-0 | 12 | – | 440 (19") | 7860200 | 440 | 7860300 |
| I1-16/18-4 | 18 | 4 | 850 | 7860202 | 900 | 7860302 |
| I1-32/24-4 | 24 | 4 | 1.045 | 7860204 | 1.095 | 7860304 |
| I3-16/36-6 | 36 | 6 | 1.380 | 7860206 | 1.430 | 7860306 |
| I3-32/36-12 | 36 | 12 | 1.765 | 7860208 | 1.815 | 7860308 |
| S1-16/12-0 | 12 | – | 440 (19", doppelte Tiefe) | 7860210 | 440 | 7860310 |
| S1-16/16-2 | 16 | 2 | 1.035 | 7860212 | 1.085 | 7860312 |
| S1-32/20-4 | 20 | 4 | 1.335 | 7860214 | 1.385 | 7860314 |
| S3-16/24-6 | 24 | 6 | 1.565 | 7860216 | 1.615 | 7860316 |
| S3-32/24-6 | 24 | 6 | 1.745 | 7860218 | 1.795 | 7860318 |
| M1-16/12-0 | 12 | – | 440 (19", doppelte Tiefe) | 7860220 | 440 | 7860320 |
| M1-16/16-2 | 16 | 2 | 1.020 | 7860222 | 1.070 | 7860322 |
| M1-32/20-4 | 20 | 4 | 1.335 | 7860224 | 1.385 | 7860324 |
| M3-16/24-6 | 24 | 6 | 1.565 | 7860226 | 1.615 | 7860326 |
| M3-32/24-6 | 24 | 6 | 1.745 | 7860228 | 1.795 | 7860328 |
| O1-16/12-0 | 12 | – | 440 (19", doppelte Tiefe) | 7860230 | 440 | 7860330 |
| O1-16/16-2 | 16 | 2 | 870 | 7860232 | 920 | 7860332 |
| O1-32/20-4 | 20 | 4 | 1.135 | 7860234 | 1.185 | 7860334 |
| O3-16/24-6 | 24 | 6 | 1.315 | 7860236 | 1.365 | 7860336 |
| O3-32/24-6 | 24 | 6 | 1.495 | 7860238 | 1.545 | 7860338 |

Keine Smart-Standardtype hat Schuko-Steckdosen.

**Doppelte Tiefe:** In der Spalte „Doppelte Tiefe“ tragen nur die 440-mm-Typen S, M und O ein Zeichen, das im Textauszug als Häkchen gelesen wird (C). I1-16/12 hat dort „-“. Die Tiefe von 105 mm folgt aus dem xFlex-Datenblatt (C).

**Gruppen je Typ (C, abgeleitet):**

| Phasen / Strom | Gruppen | Beschriftung |
|---|---|---|
| 1ph 16 A | 1 | – |
| 1ph 32 A | 2 | B1, B2 |
| 3ph 16 A | 3 | Phasen L1–L3 |
| 3ph 32 A | 6 | B1–B6, je 2 pro Phase |

Die Steckdosen werden gleichmäßig verteilt. Beispiele:
- S3-16/24-6 hat je Phase 8 x C13 und 2 x C19.
- M3-32/24-6 hat je Gruppe 4 x C13 und 1 x C19.

Steckdosen je Gruppe in `daten.json → steckdosen.gruppen`.

Im Live-Konfigurator verwendet (Q31):

| Klasse | Bestell-Nr. | Typ |
|---|---|---|
| S | 7860216 | S3-16/24-6 |
| M | 7860228 | M3-32/24-6 |
| M | 7860226 | M3-16/24-6 |
| I | 7860202 | I1-16/18-4 |
| I | 7860206 | I3-16/36-6 |
| B (Basic) | 7805102 | EasyNet 19" mit 12 x C13 |

## 5. iFlex Basic Rack PDU (Q1 S. 27)

Alle Typen sind vertikal eingebaut (0 HE) und haben einen IEC-60309-Stecker (CEE, 6h). Die 32-A-Typen haben 2 x 16 A Absicherung (1ph) oder 6 x 16 A (3ph).

| Typ | C13 | C19 | Schuko | Länge mm | Bestell-Nr. |
|---|---|---|---|---|---|
| 1-16/24-3-0C | 24 | 3 | – | 805 | 7860100 |
| 1-16/12-0-4C | 12 | – | 4 | 600 | 7860102 |
| 3-16/18-3-0C | 18 | 3 | – | 700 | 7860106 |
| 3-16/18-0-3C | 18 | – | 3 | 745 | 7860108 |
| 3-16/0-0-15C | – | – | 15 | 900 | 7860110 |
| 3-16/36-6-0C | 36 | 6 | – | 1.250 | 7860112 |
| 3-16/36-6-6C | 36 | 6 | 6 | 1.550 | 7860114 |
| 1-32/24-4-0T_C | 24 | 4 | – | 910 | 7860116 |
| 3-32/0-6-0T_C | – | 6 | – | 535 | 7860118 |
| 3-32/18-0-6T_C | 18 | – | 6 | 1.100 | 7860120 |
| 3-32/0-0-24T_C | – | – | 24 | 1.530 | 7860122 |
| 3-32/36-6-0T_C | 36 | 6 | – | 1.425 | 7860124 |
| 3-32/18-6-6T_C | 18 | 6 | 6 | 1.305 | 7860126 |

**Geschätztes Rastermaß (C, nur zur Plausibilisierung).** Eine lineare Ausgleichsrechnung über die 13 Längen ergibt:
- C13 ≈ 24,5 mm je Buchse;
- C19 ≈ 39,4 mm;
- Schuko ≈ 52,7 mm;
- Grundlänge (Endkappen, Einspeisung) ≈ 119 mm;
- Zuschlag für den 32-A-Sicherungsblock ≈ 162 mm.

Die Restfehler betragen bis 118 mm (bei 1-32/24-4), meist unter 30 mm. Diese Werte sind **kein Herstellermaß**. In 3D gilt immer die Tabellenlänge.

## 6. Steckdosen-Anordnung iFlex/xFlex – was belegt ist

| Merkmal | Aussage | Klasse |
|---|---|---|
| Lage | Steckdosen in **einer Reihe** auf der 65-mm-Frontseite | C (Q29, Bild) |
| Farbe | Buchsen schwarz (Schuko, C19, C13) | C |
| Gruppenkennzeichnung | Jede Sicherungs- oder Phasengruppe hat einen lasergravierten Rahmen mit Label hochkant am Gruppenende, z. B. „B1 L1“. Über jeder Buchse steht die Outlet-Nummer, darunter „10A“ oder „16A“. | C |
| Folge innerhalb der Gruppe | Beispielgruppe in der Broschüre: Schuko – C19 – 2 x C13. Für alle Typen als „Schuko → C19 → C13“ angenommen. | **D** |
| Rückstelltaste | Rund und schwarz, zwischen den Gruppen. Daneben die Gravur „B1 / L1 / 16A“. | C |
| Controller-Feld (Smart) | Von links nach rechts: 2 Scroll-Tasten übereinander, LCD (blau, Schätzung 50 x 25 mm), 3 schwarze RJ-Buchsen übereinander (Sensor RJ12, Datenbus IN, OUT), silberne Ethernet-RJ45 mit oranger „lnk“-LED, darunter USB-A (nur G3) | Elemente A (Q3 S. 12–20), Lage C |
| Lage des Controller-Felds | Projektabhängig: Position der Ausgänge und des Kommunikationsboards ist frei wählbar (Q1 S. 20 Pkt. 1) | A; Standardlage offen |
| Kodierung C13/C19 | Ob die Schmalseite zur Kante oder zur Mitte zeigt, ist nicht belegt | offen |
| Display | LCD, Ausrichtung 0/90/180/270° einstellbar; blinkt bei Alarm; 9 Outlets je Zeile im Statusbild | A (Q2, Q3 S. 15–20) |
| Ausziehschutz | IEC LOCK® und P-LOCK, SecureLock-kompatibel | A (Q1 S. 16, Q2) |
| Kabeleinführung | Stirnseite, Rückseite oder auf der Seite der Ausgänge. Im Bild: schwarze Kabelverschraubung an der Stirnseite. | A / C |
| Endkappen | Silber bis hellgrau, rechteckig | C |
| QC-Aufkleber | Seitlich am Profil | A (Q3) |

## 7. EasyNet Rack PDU Basic

### 7.1 1-phasig, 19" und 10" (Q1 S. 35)

Für alle Typen gelten diese Daten (Q1 S. 34):
- 230 V;
- Profil 44,0 x 47,0 mm;
- Zuleitung 05VV-F3G 1,5 mm², 2 m;
- Lieferumfang: PDU, 2 Winkel, Anleitung.

| Typ | Stecker | C13 | C19 | Schuko | Länge mm | Extra | Bestell-Nr. |
|---|---|---|---|---|---|---|---|
| 1-16/0-0-8 CEE7/7 | Schuko | – | – | 8 | 482,6 (19") | – | 7805100 |
| 1-16/12-0-0 CEE7/7 | Schuko | 12 | – | – | 482,6 | – | 7805102 |
| 1-16/10-2-0 C20 | C20 | 10 | 2 | – | 482,6 | – | 7805104 |
| 1-10/0-0-8 F C14 | C14 | – | – | 8 | 482,6 | Schmelzsicherung 10 A | 7805106 |
| 1-16/0-0-8 C20 | C20 | – | – | 8 | 482,6 | – | 7805108 |
| 1-16/0-0-7 S CEE7/7 | Schuko | – | – | 7 | 482,6 | **Schalter** | 7805110 |
| 1-16/0-0-4 CEE7/7 | Schuko | – | – | 4 | 254 (10") | – | 7805112 |
| 1-10/9-0-0 C14 Inlet | C14-Einbaustecker | 9 | – | – | 482,6 | Einbaustecker | 7805114 |
| 1-16/7-2-0 C20 Inlet | C20-Einbaustecker | 7 | 2 | – | 482,6 | Einbaustecker | 7805116 |
| 1-10/12-0-0 C14 | C14 | 12 | – | – | 482,6 | – | 7805118 |
| 1-16/0-0-6 RCD | Schuko | – | – | 6 | 482,6 | RCD 30 mA Eingang | 7805120 |
| 1-16/0-0-7 ÜSS | Schuko | – | – | 7 | 482,6 | Überspannungsschutz | 7805122 |
| 1-16/0-0-7 ÜSS S | Schuko | – | – | 7 | 482,6 | ÜSS + Schalter | 7805124 |
| 1-16/0-0-6 ÜSSEF | Schuko | – | – | 6 | 482,6 | ÜSS + Netzfilter | 7805126 |
| 1-16/0-0-5 ÜSSEF S | Schuko | – | – | 5 | 482,6 | ÜSS + Filter + Schalter | 7805128 |
| 1-16/0-0-6 LS | Schuko | – | – | 6 | 482,6 | LS-Schalter B16 | 7805130 |
| 1-16/0-0-12 CEE7/7 | Schuko | – | – | 12 | 671,4 | – | 7805132 |
| 1-16/0-0-12 ÜSS S | Schuko | – | – | 12 | n. a. | ÜSS + Schalter | 7805134 |

Die Zusatzelemente brauchen Platz. Deshalb sinkt die Schuko-Zahl im 19"-Maß von 8 auf 7 (Schalter oder ÜSS), auf 6 (RCD, LS oder ÜSSEF) und auf 5 (ÜSSEF + Schalter). Daraus folgt (C): **Ein Schuko-Platz entspricht etwa einem Schalter- oder ÜSS-Modul. RCD und LS brauchen etwa 2 Plätze.**

Aussehen laut Q29 (C):
- graue Abdeckung (≈ RAL 7035);
- Schuko-Einsätze hellgrau/weiß, Schutzkontakte oben und unten, quadratisch aneinandergereiht;
- silberne Winkel mit 3 Langlöchern;
- **rot beleuchteter Wippschalter am rechten Ende**;
- SCHÄFER-Logo hochkant.

Rastermaß nicht belegt. Rechnerisch gilt bei 8 Schuko in 482,6 mm (über alles) höchstens ≈ 55 mm je Platz (D).

Technik der Zusatzelemente (Q1 S. 34, Q10):

| Element | Daten |
|---|---|
| ÜSS (Überspannungsschutz) | Typ 3, In 16 A, isn 3 kA; rote Glimmlampe zeigt einen Defekt an |
| Netzfilter | 250 V / 16 A; −53/−56 dB bei 1 kHz |
| RCD | Typ A, 30 mA, 1+N, Hutschienenbauform mit 68 mm Einbautiefe |
| LS-Schalter | B16, 2-polig |
| Betrieb | 10–40 °C |

### 7.2 Vertikal, 1- und 3-phasig (Q1 S. 36–37)

Für alle Typen gelten:
- Stecker IEC 60309 (CEE);
- Zuleitung 2,5 mm², 3 m;
- bei 3-phasig **Steckdosen farbig je Phase** (Farbcode offen).

| Typ | C13 | C19 | Schuko | Bestell-Nr. |
|---|---|---|---|---|
| 1-16/24-3-0 | 24 | 3 | – | 7805200 |
| 1-16/16-0-4 | 16 | – | 4 | 7805202 |
| 3-16/0-6-0 | – | 6 | – | 7805204 |
| 3-16/24-3-0 | 24 | 3 | – | 7805206 |
| 3-16/0-0-15 | – | – | 15 | 7805210 |
| 3-16/36-6-0 | 36 | 6 | – | 7805212 |
| 3-16/24-6-6 | 24 | 6 | 6 | 7805214 |

**Die Längen fehlen in der Tabelle → offen.**

## 8. xFlex und Quad-Outlet

### xFlex Rack PDU (Q4, Q5, Q6)

Die xFlex ist ein Baukasten in diesen Klassen: Basic, Input Metered, Output Metered, Switched, Managed und Inline Meter. Lokal gibt es keine Standard-Bestellnummern.

| Merkmal | Wert |
|---|---|
| Nennstrom | 10/16/32/63 A, entspricht 3,7 / 7,4 / 11,1 / 22,2 / 43,6 kVA |
| Länge | 209–2.400 mm |
| Breite | 65 mm |
| Tiefe | 52,5 oder 105 mm |
| Einbau | vertikal 0 HE, horizontal 1,5 HE |
| Farben | Schwarz, Rot, Blau, Grün, Gelb, Orange, Silber; Laserbeschriftung |
| Zuleitung | 0,5–25 m (Standard 3 m), 3G2,5 bis 5G10, halogenfrei; Einspeisung oben, unten, vorne oder hinten |
| Steckdosen | bis 108 (Basic/Metered) bzw. 60 (Switched/Managed) |
| Messgenauigkeit | ±0,5 % |
| Überspannungsschutz | Dehn Typ 3, hot-swap |
| Betriebsbedingungen | −5…60 °C, 5–95 % rF |

Mögliche Steckdosentypen:
- IEC-Lock C13 und C19;
- Kombi (Quad-Outlet);
- C13, C19;
- CEE 7/3, CEE 7/5;
- BS1363;
- GST18I3;
- T13, T23;
- IEC 60309 16 A.

**Kommunikationsmodul** (25 x 55 x 135 mm, A):
- ESD-sicher, werkzeuglos hot-swap.
- Drei Ausführungen:
  - **Gateway:** 1 GbE RJ45, 2 Datenbus-RJ45, 2 USB-A.
  - **Controller:** dieselben Anschlüsse.
  - **Daisy-Chain:** 2 RJ45 und 2 USB-A, kein Ethernet.
- Anzeige über NFC und App, dazu ein LED-Ring (im Bild grün, C).
- Bis 32 Sensoren.
- Ring aus 1 Master und bis zu 99 PDUs.
- Fallback-IP 169.254.1.10.

**Montage:** Kunststoffknöpfe hinten „im Abstand passend zu SCHÄFER-Racks“. Das Maß ist offen.

### Quad-Outlet (Q7)

- Eine Buchse nimmt Stecker C14, C16, C20 und C22 auf. Sie übernimmt damit die Funktion von C13, C15, C19 und C21.
- IEC-Lock ist Standard; zum Entriegeln gibt es eine Taste.
- **Maße und Raster: offen.**

## 9. Vorgänger iQdata Power (Gesamtkatalog 12/21)

Diese Produkte sind nur für Bestandsanlagen relevant. Alle Bestellnummern stehen in `daten.json`.

**MI, MIS, MIO, MIOS** (Q11 S. 107–117):
- Klassen:
  - MI: Messung je Phase.
  - MIS: Messung je Phase, schaltbar.
  - MIO: Messung je Phase und je Outlet.
  - MIOS: Messung je Phase und je Outlet, schaltbar.
- Bauart: Profil 44 mm breit (1 HE) und 65 mm tief; RGB-OLED-Display 128 x 128 Pixel; LED je Port; 2 Sensorports.
- Ausführungen: jeweils Master (M) und Slave (S), mit oder ohne RCM Typ B.
- Bestellnummern:
  - Master 78040x0–78041x6;
  - Slave 78045x0–78046x6.
- Längen: 1.532 / 1.762 / 1.817,5 / 1.945 / 2.037 / 2.170 mm.
- Typen mit `*` passen nur in Schränke mit 2.200 mm Höhe.
- Absicherung bei 32 A: je Phase zwei LS-Schalter C16 A.

**MIL** (Monitoring Inlet Light, Profil 44 x 47 mm, TFT-Display):

| Bestell-Nr. | Bestückung | Länge |
|---|---|---|
| 7804660 | 24 x C13 + 3 x C19 | 1.033 mm |
| 7804670 | 24 + 4 | 1.331 mm |
| 7804680 | 36 + 6 | 1.758 mm |
| 7804690 | 24 + 6 + 6 Schuko | 1.883 mm |

**MI Inline 19"** (Messgerät zwischen Einspeisung und PDU):
- 7804700–7804730;
- mit RCM 7804740–7804770.

**NI Basic** (Profil 47 mm tief, Q11 S. 118 und Q24 S. 35):
- 7805000–7805044 in 23 Typen.
- Beispiele:
  - 7805000: 4 Schuko, 254 mm (10");
  - 7805002: 9 Schuko, 482,6 mm (19");
  - 7805022: 48 x C13, 1.713 mm.
- FS ist eine Feinsicherung 5 x 20 mm mit 10 A.

**ÜSS Inline** (Citel SPD Typ 3):
- 7803240 und 7803250: 261 mm;
- 7803260 und 7803270: 303 mm.

## 10. USV und Powerbox (nur im Edge-System, Q25)

| Edge-Typ | 5 kW | 10 kW | 15 kW | 20 kW | 30 kW |
|---|---|---|---|---|---|
| USV (Online, VFI-SS nach IEC 62040-3) | 6 kVA / 6 kW, 12 min | 10 kVA, 15 min | 20 kVA, 15 min | 20 kVA, 15 min | 30 kVA, 15 min |
| Ein- / Ausgang | 1ph / 1ph | 3ph / 1ph | 3ph / 3ph | 3ph / 3ph | 3ph / 3ph |
| Powerbox Einspeisung | 230 V 1ph fest | 230/400 V 3ph fest | dto. | dto. | dto. |
| Empfohlene Vorsicherung | MCB 40 A | C63 A | C63 A | C63 A | C80 A |
| Rack-PDUs | 2 x 32 A 1ph, 24 x C13 + 4 x C19 | 2 x 32 A 1ph, 24 + 4 | 4 x 16 A 3ph, 30 x C13 + 6 x C19 | 6 x 16 A 3ph, 30 + 6 | 6 x 16 A 3ph, 30 + 6 |

**Powerbox:**
- Differenzstrommessung Typ B;
- manueller Bypass;
- selektive Einzelabsicherung der Infrastrukturgeräte.

**Rack-PDUs:** Je Nutzrack sind es 2 PDUs, eine am USV-Netz und eine am Normalnetz.

**Nicht bekannt:**
- USV-Hersteller, Modell, HE und Maße;
- Powerbox-Maße.

## 11. Monitoring

### 11.1 RMS-Grundgeräte (Q12 S. 8–9, Q13, Q14, Q15)

| Gerät | Bestell-Nr. | B x T x H mm | Gewicht | Einbau | Anschlüsse |
|---|---|---|---|---|---|
| RMS 222 | 7808000 | 139 x 79,4 x 33,1 | 0,5 kg | Desktop | 2 x RJ12 Sensor, LAN, USB, 2 Dry Contacts, 2 x 12 V Ausgang, 1-Wire, 12 V DC Netzteil |
| RMS 442 | 7808010 | 179 x 79,4 x 33,1 | 0,7 kg | Desktop / Winkel 7808600 | Pos. 1–18: CAN RJ12, LAN, USB, GSM optional, LEDs ACT/E1/E2/CAN, RESTART, A1–A4, Erdung M4, 1-Wire, DC 12 V, DIP, Thermosensor, SIM, 4 Dry Contacts, 2 x 12 V |
| RMS 442 LTE | 7808011 | 206 x 79,4 x 33,1 | – | dto. | + LTE |
| RMS 842+ | 7808020 | 440 x 79,4 x 44,45 | 1,2 kg | 19" 1 HE | Pos. 1–24: CAN, SD, GSM, 1-Wire, LEDs, LAN, USB, RESTART, A1–A8, 2 Relais, DC 12 V, Dry Contacts 1–12, **IEC C14 100–240 V**, Sicherung 2 A 5 x 20, Erdung M4, DIP, Thermosensor, SIM, 2 x 12 V |
| RMS 842+ LTE | 7808021 | wie 842+ | 1,2 kg | 19" 1 HE | + LTE |

Gehäuse aus Stahlblech 1 mm, **RAL 9005**. Die Grundgeräte lassen sich nicht koppeln. Erweitert wird über:
- Extension Unit 7808100 (110 x 68 x 40 mm);
- 64DI 7808110 (215 x 40 x 40 mm);
- CAN-Sensoren.

### 11.2 Sensoren

| Sensor | Bestell-Nr. | Maße mm | Hinweis |
|---|---|---|---|
| temp / humidity / door / leak / leak cable / vibration / dry output | 7808200 / 210 / 220 / 230 / 240 / 260 / 7808120 | 18 x 18 x 60 | Stab, PVC cremeweiß, RJ12 |
| Leckagekabel 50 / 25 / 10 m | 7808246 / 247 / 248 | Ø 3 | – |
| smoke probe | 7808250 | Ø 100 x 45 | weiß, 0,29 kg |
| IR probe | 7808270 | 105 x 57 x 40 | – |
| AC monitor, 4–20 mA, 0–75 V DC | 7808280 / 7808620 / 7808630 | offen | – |
| CAN smoke-hum-temp / pir-vibr-temp / hum-temp | 7808400 / 410 / 420 | Ø 100 x 45 / 57 x 40 x 105 / 47 x 68 x 26 | CAN-Bus |
| GSM-Modem / LTE-Modem | 7808640 / 7808650 | 60 x 50 x 15 / offen | – |
| Montagewinkel RMS | 7808600 | 44,45 x 440 | RAL 9005 |
| iFlex Temp./Feuchte | 7869999 | offen | RJ12, −40…125 °C ±0,3 °C, Kabel 2,5 m |
| AdaptiveSensors (xFlex): Temp, Temp/Feuchte, 2 Input, 4 In/2 Out | B7869996 / 94 / 92 / 90 | 75 x 35 x 24,5 | siehe unten |

**AdaptiveSensors im Detail:**
- 30 g;
- USB-C-Eingang und 2 x RJ45 zum Durchschleifen;
- max. 16 Sensoren je USB-Port, max. 32 je PDU;
- Kette max. 15 m;
- LED:
  - grün blinkend = OK;
  - grün/rot im Wechsel = Adressierung;
  - rot = Kommunikationsfehler.

**Vorgänger-PDU-Sensoren:**
- 7800403 Temperatur;
- 7800404 Temperatur/Feuchte;
- 7800402 GPIO-Controller.

### 11.3 Netzwerk-Elektrozubehör (nicht Rack-Mechanik, Q24 S. 36–39)

**19"-Temperaturanzeige 1 HE:**
- 7976100 in RAL 7035, 7976150 in RAL 9005;
- zweistellige LED-Anzeige, Ziffern 13 mm hoch;
- 2 NTC-Fühler mit 2 m Kabel.

**Innenleuchte 0,5 HE:**
- LED 7764200 oder LSR 7764100;
- 448 x 54,5 x 26 mm, Kunststoff;
- Türkontakt 507763710.

**Innenleuchte 1 HE LED 15 W:**
- 7764300;
- 482 x 89 x 44 mm, RAL 9006;
- Anschluss GST18;
- Kabel: 7764310 (2 m), 7764320 (3,5 m), Verbindungsleitung 7764330;
- Türkontakt 7764340.

**Erdung** (Überschneidung mit Rack-Zubehör):
- Potentialausgleichsschiene 507760200 / 100 / 300 (440 / 597 / 1.880 mm);
- Erdungsbolzen 6760100.

## 12. Security

### 12.1 Griffe

| Griff | Bestell-Nr. | H x B x T mm | Farbe / Material | Betrieb |
|---|---|---|---|---|
| e-lock Wired | 7809000 | 240 x 40 x 26 | Korpus schwarz, Hebel weißaluminium; Polyamid/Zinkdruckguss | über Access Unit HID |
| e-lock Wireless | 7809010 | 240 x 40 x 26 | dto. | Funk 868 MHz, Batterie |
| e-lock Stand-Alone | 7809020 | 240 x 40 x 26 | dto. | 2 x AAA, LEDs grün/rot, Ereignisspeicher 2.000 (Übersichtsseite Q16 S. 11: 500) |
| e-lock 1150 | 7809030 (RJ45), 7809040 (12 V, Aderendhülsen), 7809070 (24 V) | 170 x 36 x 18 | schwarz, Zinkdruckguss | Locking Unit 1150; 12 V DC 180 mA; Kabel 4 m; Reed-Kontakt; grüne LED |

Alle Griffe nutzen RFID mit 13,56 MHz; die Karte ist 7809300 (85,6 x 53,98 x 0,76 mm).

**Lieferumfang der Schwenkgriffe:**
- Griff;
- Stangenschlossschraube;
- 2 Befestigungsschrauben;
- 1 Befestigungsbrücke.

**Geometrie** (Q29 aus Maßzeichnung, C):
- Stadionform mit oben und unten R 20 mm;
- Front keilförmig;
- Sensor oben, Ø ≈ 16 mm, mit LED-Ring und Lichtstreifen;
- sichtbarer Hebel ≈ 25 x 125 mm;
- Sensormitte 85 mm über der Hebelreferenz;
- Türmitte 50 mm unter der Hebeloberkante.

**Türausschnitt:** 2 x 25 x 50 mm (Steg 50 mm) oder 25 x 150 mm. Bohrungen Ø 4,5 mm im Abstand 20 mm.

**e-lock 1150:** 22 mm Einbautiefe hinter der Tür, Türblatt 1–3 mm (C).

### 12.2 Steuergeräte

| Gerät | Bestell-Nr. | H x B x T mm | Farbe | Daten |
|---|---|---|---|---|
| Access Unit Wired/HID | 7809100 | 33 x 135 x 107 | lichtgrau | 12–24 V DC; 2 Griffe; 2 Relais; CAN vorne; max. 32 Units je Control Unit |
| Access Unit Wireless EU | 7809120 | 33 x 135 x 126 | lichtgrau | 868/922 MHz; bis 1.200 Griffe; Stabantenne |
| Control Unit | 7809130 | 33 x 140 x 123 | lichtgrau | RS232 vorne, Ethernet hinten, 2 CAN, 2 Relais, SNMP; IP 192.168.3.45 |
| Locking Unit 1150 | 7809140 | 33 x 135 x 235 | lichtgrau | 8 Griffe + 8 Kontakte; Impuls 40 V / 15 A / 30 ms |
| CAN-Tastatur | 7809340 | 113 x 64 x 12 | schwarz / Tasten weiß | 12 V 50 mA; DIP-Adresse; PIN + Karte |

**Weiteres Zubehör:**
- Netzteil 12 V 7809350;
- Software 7809200;
- Tastaturkabel 3 m 7809420 (Broschüre: 7809370);
- Türkontakt 507809320 (7 x 9,5 x 50 mm, weiß, Schließer);
- Türkontakt 1150: 7809390 (Rack-Katalog) bzw. 507809330 (Datenblatt).

### 12.3 Brandfrüherkennung TITANUS RACK·SENS (Wagner)

| Ausführung | Bestell-Nr. | Maße | Gewicht | Farbe |
|---|---|---|---|---|
| 1 HE | 7809400 | 482,6 x 43,6 x 300 mm | 6,4 kg | RAL 7021 |
| 2 HE mit NOVEC-1230-Löschung | 7809410 | 482,6 x 88,1 x 670 mm | 6,4 kg (unplausibel, siehe Konflikte) | RAL 7021 |

Beide haben 6 Statusanzeigen an der Front und arbeiten mit 15–30 V DC.

Im Live-Konfigurator werden diese Werte verwendet (Q31):
- `lock`: std, zylinder, code, rfid, eWired, eWireless, eStandalone, drehriegel, sicherheitsdrehriegel;
- `fire`: none, fire;
- `rms`: rms842, rms442, none.

## 13. Konstruktion für 3D (Zusammenfassung; Details in `daten.json → konstruktion`)

### Steckdosenleiste iFlex

Aufbau einer Leiste in Reihenfolge:

1. **Profil:** Quader 65 (Front) x 52,6 mm (A), Länge laut Tabelle (A). Kanten leicht gerundet; Radius etwa 2 mm (D).
2. **Endkappen:** silbern (C). An der Einspeiseseite eine schwarze Kabelverschraubung mit Ø 30–35 mm (C, Schätzung ohne Bezugsmaß).
3. **Steckdosenreihe:** mittig auf der Front, einreihig.
   - Gruppen: 1, 2, 3 oder 6 (Abschnitt 4).
   - Folge je Gruppe: Schuko → C19 → C13 (D).
   - Raster: C13 ≈ 24,5 mm, C19 ≈ 39,4 mm, Schuko ≈ 52,7 mm (C, ±10 mm).
4. **Rückstelltaste:** bei 32 A je Gruppe eine, rund und schwarz (C).
5. **Smart-Controller-Feld:** LCD, Tasten und Ports (Abschnitt 6). Lage an der PDU: offen.
6. **Montage:**
   - 19": Winkel mit 4 Bohrungen an beiden Enden (A).
   - Vertikal: 2 Kunststoffknöpfe hinten (A). Abstand offen.

### Steckdosenleiste EasyNet

- Profil 44 x 47 mm.
- Graue Front mit einzelnen Steckdoseneinsätzen.
- Endkappen mit drehbaren Winkeln.
- Bei S-Typen rechts ein roter Leuchtschalter.

### Monitoring und Security

- **RMS:** schwarze Stahlblechquader.
  - Beim 842+ liegen die Anschlüsse in der Reihenfolge Pos. 1–24 (Q13 S. 8).
  - Die Anschlusszeichnung fehlt als Bild.
- **e-lock:** siehe 12.1.
- **Security-Units:** lichtgraue Quader mit 33 mm Höhe und Laschen (C).

## 14. Regeln (Auszug; vollständig 27 in `daten.json`)

1. iFlex vertikal braucht immer **2 Montagewinkel**: 7782740 für eine PDU, 7782840 für zwei parallele PDUs. Die Winkel sind nicht im Lieferumfang.
2. iFlex 32 A hat Gruppenschutz 16 A: 2 Gruppen bei 1ph, 6 Gruppen bei 3ph. Die Zuleitung hat 6 mm².
3. Über 45 °C wird ein hydraulisch-magnetischer Schutzschalter eingesetzt.
4. iFlex Smart 19" der Klassen S, M und O hat doppelte Profiltiefe.
5. Die Steckerfarbe IEC 60309 folgt der Norm: blau für 230 V, rot für 400 V.
6. Vorgänger-PDUs mit `*` passen nur in 2.200-mm-Schränke.
7. Systemaufbau e-lock:
   - **Wired:** Access Unit HID und Control Unit.
   - **Wireless:** Access Unit Wireless.
   - **1150:** Locking Unit 1150.
   - **Stand-Alone:** keine Unit.
8. RMS 222 und 442 im Rack brauchen den Winkel 7808600. Am letzten CAN-Sensor steht der TR-Schalter auf ON.

## 15. Konflikte (Auszug; 26 in `daten.json`)

| Thema | Angabe 1 | Angabe 2 |
|---|---|---|
| iFlex-Tiefe | 52,6 mm (Q1) | 52,5 mm (Q2, Q5) |
| PDUs je IP-Adresse | 100 (Q1) | 50 (Q2) |
| EasyNet-Profil | 44 x 47 mm (Q1 S. 34) | 44,4 x 44 mm (Q1 S. 32) |
| RMS 442 Breite | 179 mm (Q12) | 206 mm LTE (Q14); 180 mm (Q13) |
| Control Unit | 33 x 140 x 123 mm | 135 x 229 x 33 mm (Q21) |
| Access Unit HID | 33 x 135 x 107 mm (Q16) | 33 x 135 x 126 mm (Q23); 240 x 40 x 26 mm (Q19) |
| Türkontakt 1150 | 7809390 | 507809330 |
| Tastaturkabel | 7809420 | 7809370 |
| Stand-Alone Ereignisspeicher | 2.000 (Q16 S. 14, Q18) | 500 (Q16 S. 11) |
| Stabsensoren Gewicht | 0,5–0,8 kg (Q12) | 50–75 g (Q13) |
| 7808110 | 64DI (Q12) | „dry output“ (Q13) |
| CAN-Bus-Länge | 225 m (Q12) | 305 m (Q13 S. 31) |
| TITANUS 2 HE | 6,4 kg | gleich wie 1 HE |
| MIL 7804690 | Typ „1-32“ | 400 V 3P+N+PE |
| Edge-USV | 6/10/20/20/30 kVA (Q25) | 3/6/10/15/20/30/50 kVA (Q29, Website) |

## 16. Offen (die wichtigsten 3D-Lücken)

- **Steckdosenreihenfolge, Raster und Kodierungslage** je PDU-Typ. Mögliche Quelle: Produktfotos iFlex-PDU.png und EasyNet-Rack-PDU.png, Broschürenseiten S. 20–21 und S. 39 als Bild.
- **Lage und Maße des Controller-Felds und LCDs** bei iFlex Smart.
- **Abstand der Rückseitenknöpfe** und Lochbild der Winkel bei iFlex und EasyNet.
- **Ob 440 mm bzw. 482,6 mm** Profillänge oder Außenmaß über die Winkel ist.
- **Längen** der vertikalen EasyNet-Typen 7805200–7805214.
- **EasyNet:** die 6 Gehäusefarben und der Phasen-Farbcode der Steckdosen.
- **Quad-Outlet:** Maße.
- **xFlex:** Standardtypen mit Bestellnummern.
- **USV und Powerbox:** Hersteller, HE, Maße.
- **Artikel 7808130 und 7808330:** Bedeutung unbekannt.
- **Fehlende Maße:** Sensor 7869999, AC-Monitor, LTE-Modem.
- **RFID-Standard** der Karte.
- **Ordner `schaefer-konfigurator-live/rack/data/`:** fehlt auf der VM.

Personenbezogene Kontaktdaten aus den Broschüren (z. B. Ansprechpartner in IT_Power_D S. 41) wurden bewusst nicht übernommen.
