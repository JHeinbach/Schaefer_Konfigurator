# SCHÄFER IT-Systems – Kühlung und Edge (Produktwissen Phase 2)

Stand: 2026-12-02. Daten maschinenlesbar in `daten.json`, Bilder in `bilder.json`. Belegklassen: **A** Herstellerangabe, **B** Foto/Bildvermessung, **C** abgeleitet, **D** Annahme. Quellen-IDs (Q1 ...) siehe Abschnitt Belege.

## 1. Überblick

SCHÄFER IT-Systems bietet Kühlung für IT-Racks (Serverschränke) im IS-1-System und fertige Edge-Rechenzentren. Die Produkte teilen sich so auf:

- **Luftkühlung im Raum**: Einhausung (Kalt-/Warmgang = abgetrennter Gang, damit kalte und warme Luft sich nicht mischen), Filterlüfter, Aktivlüfter, Lüftereinschübe.
- **Wasser- oder Kältemittelkühlung am Rack**:
  - SideCooler CW (Kaltwasser, steht als 300 mm breiter Schrank zwischen den Racks; Enterprise 30/40 kW, HPC 60 kW)
  - SideCooler DX (Direktverdampfer mit Außengerät, 4,5–28 kW)
  - Slot-InCooler (schmales Gerät im Rack neben der 19"-Ebene, 7 kW)
  - BackCooler (Kühltür als Rücktür, 19/23/30 kW) mit optionaler IVU (Lüftereinheit)
- **Flüssigkeitskühlung direkt am Chip (DLC = Direct Liquid Cooling)**: InRack DLC Standard (50 kW) und Extreme (150 kW) als 6-HE-Einschub, dazu Manifold-Verteiler.
- **Kälteerzeugung und Wasser**: Kaltwassersätze R290 mit und ohne Freikühlung, ProtectaCool Rack (Wasseraufbereitung).
- **Edge**: Edge Rack / Edge Row Typ 0–4 (5–30 kW), heute als Micro DC 2/6/10/50 und Mini DC 10/15/20/30 vermarktet; dazu Edge Holz und Edge-Filiallösung.

**Abgrenzung:** iFlex und xFlex sind Rack-PDUs (Stromverteilung), keine Kühlung. Sie stehen hier nur als Ausstattung der Edge-Lösungen (Q28).

Leistungsübersicht laut Katalog (Q1 S. 10/11, A): Lüfter 2 kW, Einhausung 10 kW, DX 4,8–28 kW, BackCooler bis 40 kW, Slot-In bis 7 kW, IVU bis 40 kW, Enterprise bis 40 kW, HPC 60 kW, InRack DLC 50/150 kW.

Nicht mehr im aktuellen Katalog (nur Ausgabe 04/2024, Q2): WallCooler 4 kW, SideCooler Economy 10/30 kW, In-RackCooler, Kaltwassersätze R410A, Freikühler. Sie sind enthalten, weil Edge Typ 0 den WallCooler nutzt und Bestandsanlagen vorkommen.

## 2. Baukasten

| Baustein | Wo sitzt er | Wählbar | Beleg |
|---|---|---|---|
| SideCooler CW/DX | eigener 300-mm-Schrank in der Rackreihe | Bauform O/C/H/Y, Höhe 2000/2200/2400, Tiefe 1000/1200/1400, Farbe, Sockel, Lüfter 0–6, Anschluss U/O/S, Optionen | Q1 S. 43, A |
| Slot-InCooler | im Rack zwischen 19"-Ebene und Seitenwand | Rack 2000/2200 × 1000/1200, links/rechts, Anschluss oben/unten | Q1 S. 35, A |
| BackCooler | ersetzt die Rücktür | Breite 600/700/800, Höhe 2000/2200, Anschluss oben/unten, Anschlag links/rechts, Farbe | Q1 S. 54, A |
| IVU | innen am BackCooler | Breite passend, Höhe 2000/2200 | Q1 S. 57, A |
| InRack DLC + Manifold | Einschub ganz unten im Rack 800 × 2200 × 1400, Manifolds senkrecht | Standard/Extreme; Manifold 1500/1800, UQD02–08 | Q1 S. 59–63, A |
| Kaltwassersatz | außen | R290 mit Freikühlung (Master/Slave) oder ohne | Q1 S. 69/71, A |
| Einhausung | über dem Gang zwischen zwei Rackreihen | Türart, Gangbreite 1000/1200/1800, Höhe, Dach, Abschlüsse, Sensoren | Q1 S. 19–30, A |
| Edge Rack/Row | fertige Reihe aus IS-1 Racks T 1200 | Typ 0–4, Höhe, Sockel, Türen, Schloss, PDU | Q18, Q19, Q27, A |

## 3. Varianten, Maße, Farben, Artikelnummern

Farben: RAL 7035 Lichtgrau (#c5c7c4) und RAL 9005 Tiefschwarz (#0e0e10); Hex-Werte aus dem Edge-Konfigurator (Q27, B). R410A-Kaltwassersätze und Rauchschalter RAL 9010.

### 3.1 SideCooler CW (Kaltwasser)

| Produkt | B × T × H mm | kW (18/24 °C) | Wasser m³/h | Δp kPa | Luft m³/h | Lüfter | W | kg | Anschluss | Beleg |
|---|---|---|---|---|---|---|---|---|---|---|
| SideCooler CW Enterprise 30 kW | 300 × 1000/1200 × 2000 | 30 | 4.5 | 72 | 5000 | 5 | 850 | 158/168 | 1 1/4 Zoll AG | Q1 S. 41, A |
| SideCooler CW Enterprise 40 kW | 300 × 1000/1200 × 2200 | 40 | 5.8 | 92 | 6000 | 6 | 1020 | 175/182 | 1 1/4 Zoll AG | Q1 S. 41, A |
| SideCooler CW HPC 60 kW | 300 × 1200 × 2200 | 60 | 8.5 | 96 | 8000 | 5 | 2650 | 210 | 1 1/2 Zoll AG | Q1 S. 45, A |

Keine festen Bestellnummern: Bestellung über den Typenschlüssel (Abschnitt 4). Enterprise: 10 bar, IP54, 16 A / 3 × 2,5 mm². HPC: 6 bar.

Handbuchstand 2022 (Q3 S. 37, A), Tabelle der Gerätevarianten:

| kW | Lüfter | H | T | Δp Wasser kPa | Δp Luft Pa | Wasser m³/h | Luft m³/h | W |
|---|---|---|---|---|---|---|---|---|
| 20 | 0 | 2000 | 1000 | 42 | 10 | 2.9 | 4000 | 450 |
| 25 | 5 | 2000 | 1000 | 65 | 20 | 3.6 | 5000 | 770 |
| 22 | 0 | 2000 | 1200 | 51 | 8 | 3.15 | 4400 | 550 |
| 28 | 5 | 2000 | 1200 | 82 | 15 | 4.1 | 5600 | 860 |
| 24 | 0 | 2200 | 1000 | 60 | 18 | 3.4 | 4800 | 690 |
| 26 | 6 | 2200 | 1000 | 71 | 16 | 3.7 | 5300 | 820 |
| 28 | 0 | 2200 | 1200 | 82 | 8 | 4.1 | 5600 | 860 |
| 38 | 6 | 2200 | 1200 | 150 | 20 | 5.4 | 7100 | 930 |

Gewichte (Q3 S. 19, A), ohne/mit Lüfter: H2000 T1000 145/158, T1200 155/168; H2200 T1000 160/175, T1200 167/182 kg. Je Lüfter 170 W / 1,4 A; max. 5 Lüfter bei H2000, 6 bei H2200.

### 3.2 SideCooler DX (Kältemittel R32, Q1 S. 47–49, A)

| Produkt | Nenn-kW | Lüfter | Luft m³/h | W | kg T1000/T1200 | dB(A) | Leitung flüssig/gas mm | Außengerät | B × H × T mm | kg | Einspeisung |
|---|---|---|---|---|---|---|---|---|---|---|---|
| SideCooler DX 4,5 kW | 4,5 | 2 | 1400 | 300 | 150/160 | 79 | 10/16 | Mitsubishi PUZ-ZM50VKA | 809 × 630 × 300 | 46 | 230 V / 1~ |
| SideCooler DX 8 kW | 8 | 2 | 2500 | 300 | 150/160 | 79 | 10/16 | Mitsubishi PUZ-ZM71VHA | 950 × 943 × 330 | 71 | 230 V / 1~ |
| SideCooler DX 10 kW | 10 | 3 | 3500 | 470 | 154/168 | 85 | 10/16 | Mitsubishi PUZ-ZM100YDA | 1050 × 1338 × 370 | 121 | 230 V / 1~ |
| SideCooler DX 15 kW | 15 | 4 | 4600 | 650 | 160/170 | 85 | 10/16 | Mitsubishi PUZ-ZM140YDA | 1050 × 1338 × 370 | 129 | 400 V / 3~ |
| SideCooler DX 20 kW | 20 | 5 | 6200 | 820 | 160/170 | 87 | 10/22 | Mitsubishi PUZ-ZM200YKA | 1050 × 1338 × 370 | 129 | 400 V / 3~ |
| SideCooler DX 25 kW | 28 (Spalte 'DX 25') | 5/6 | 7200 | 1050 | 165/175 | 90 | 12/28 | Mitsubishi PUZ-ZM250YKA | 1050 × 1338 × 370 | 135 | 400 V / 3~ |

Innengerät 300 × 2000/2200 × 1000/1200. Mindestlast 40 %. Leitung max. 50 m, Höhenunterschied max. 30 m, Vorfüllung reicht für 30 m. Außentemperatur −15 bis +43 °C. Regelung mit 2 Regelkreisen und 9 Leistungsstufen, kombinierbar mit Enterprise.

### 3.3 Slot-InCooler (Q1 S. 33/35, A)

Gerät 105 × 934–1134 × 1710 mm, ca. 85 kg, 4 Lüfter, 650 W, IP20, 7 kW bei 18/24 °C, 1,1 m³/h, 40 kPa, 1500 m³/h, Anschluss 1" DN25, Kondensat ½".

| Anschluss | Einbauseite | Rack 2000 × 1000 | 2000 × 1200 | 2200 × 1000 | 2200 × 1200 |
|---|---|---|---|---|---|
| oben | links | B503201011 | B503201211 | B503221011 | B503221211 |
| oben | rechts | B503201021 | B503201221 | B503221021 | B503221221 |
| unten | links | B503201010 | B503201210 | B503221010 | B503221210 |
| unten | rechts | B503201020 | B503201220 | B503221020 | B503221220 |

Anschluss-Set B526000449 (Strangregulierventil, 2 Flexschläuche 1¼", Kugelhahn 1¼").

### 3.4 BackCooler (Q1 S. 53–55, A)

| Breite | kW (18/24) | Wasser m³/h | Δp kPa | Luft m³/h | kg | Tiefe | Höhe |
|---|---|---|---|---|---|---|---|
| 600 | 19 | 3.0 | 19 | 4000 | 53 | 120 | 2000/2200 |
| 700 | 23 | 3.6 | 18 | 5000 | 54 | 120 | 2000/2200 |
| 800 | 30 | 4.7 | 29 | 6000 | 55 | 120 | 2000/2200 |

Bestellnummern (RAL 7035 / RAL 9005), Schema `B512` + Breite (6/7/8) + Höhe (20/22) + Ausführung + Farbe (00 = 7035, 50 = 9005):

| Ausführung | Code | 600 × 2000 | 600 × 2200 | 700 × 2000 | 700 × 2200 | 800 × 2000 | 800 × 2200 |
|---|---|---|---|---|---|---|---|
| Anschluss oben, Anschlag links | 1 | B512620100 / …50 | B512622100 / …50 | B512720100 / …50 | B512722100 / …50 | B512820100 / …50 | B512822100 / …50 |
| Anschluss oben, Anschlag rechts | 3 | B512620300 / …50 | B512622300 / …50 | B512720300 / …50 | B512722300 / …50 | B512820300 / …50 | B512822300 / …50 |
| Anschluss unten, Anschlag links | 2 | B512620200 / …50 | B512622200 / …50 | B512720200 / …50 | B512722200 / …50 | B512820200 / …50 | B512822200 / …50 |
| Anschluss unten, Anschlag rechts | 4 | B512620400 / …50 | B512622400 / …50 | B512720400 / …50 | B512722400 / …50 | B512820400 / …50 | B512822400 / …50 |

Typtext im Katalog für alle Breiten „IS-1 BackCooler 23 3R“ (siehe Konflikte). Zubehör: Schottblende B506783950/B506783960; Regelventile B506789100, B506789110, B506789120.

### 3.5 IVU (Q1 S. 56/57, Q10, A)

| für BackCooler | Rackhöhe 2000 | Rackhöhe 2200 | B × T × H mm |
|---|---|---|---|
| 600 | B506020600 | B506022600 | 403 × 153 × 1702/1902 |
| 700 | B506020700 | B506022700 | 503 × 153 × 1702/1902 |
| 800 | B506020800 | B506022800 | 603 × 153 × 1702/1902 |

RAL 9005, 4 EC-Axiallüfter je 1125 m³/h bei 100 Pa (max. 4500 m³/h), 570 W, 10 A, 24 V Steuerung, IP20, 20 kg, 76 dB(A). Sensor ±2,5 m/s an einer 1-HE-Schottblende, Sollwert 1,5 m/s. Optionale A/B-Box 160 × 145 × 77 mm, 450 g, Umschaltzeit 0,5 s, 16 A / 3600 VA.

### 3.6 InRack DLC und Manifold (Q1 S. 59–63, Q13, A)

| | Standard | Extreme |
|---|---|---|
| Kühlleistung | 50 kW | 150 kW |
| Volumenstrom | 4,5 m³/h | 15 m³/h |
| Primär VL/RL | 39/44 °C | 40/50 °C |
| Sekundär VL/RL | 50/55 °C | 43/55 °C |
| Δp IT-Seite | 50 kPa | 170 kPa |
| Δp primär | 22 kPa | 80 kPa |
| Einschub | 268 × 442 × 1002 mm, 6 HE, RAL 9005 | gleich |
| Rack | IS-1 800 × 2200 × 1400 | gleich |

Anschluss Manifoldseite DN32 (1¼" Überwurfmutter flachdichtend), IT-Seite DN8 ¼" AG; max. 2 kW Eigenverbrauch; 4 potenzialfreie Ausgänge. Primär max. 55 °C, sekundär max. 65 °C, je 3 bar (Q13).

| Manifold | Maße mm | kg | Anschlüsse | UQD02 | UQD04 | UQD06 | UQD08 |
|---|---|---|---|---|---|---|---|
| 1500 | 50 × 50 × 1601 | 12.81 | 31 | B508061305 (montiert) / B508061300 (verpackt) | B508061315 (montiert) / B508061310 (verpackt) | B508061325 (montiert) / B508061320 (verpackt) | B508061335 (montiert) / B508061330 (verpackt) |
| 1800 | 50 × 50 × 1906 | 15.37 | 38 | B508061345 (montiert) / B508061340 (verpackt) | B508061355 (montiert) / B508061350 (verpackt) | B508061365 (montiert) / B508061360 (verpackt) | B508061375 (montiert) / B508061370 (verpackt) |

Alle Manifolds: Tri Clamp 42,2/50,5, Entlüftung oben G½, Entleerung unten ¾", Edelstahl 304, 15 bar, −20 bis +100 °C.

### 3.7 Kaltwassersätze und ProtectaCool

Mit Freikühlung, Kältemittel R290 (Propan), Q1 S. 69, A:

| kW (24/18) | Slave | Master | L × B × H mm | kg | Freikühlung kW | Puffer l | Schall dB / 10 m |
|---|---|---|---|---|---|---|---|
| 11.3 | B7802700 | B7802740 | 1700 × 1025 × 2121 | 600 | 11 | 30 | 74 / 42 |
| 14.9 | B7802710 | B7802750 | 1700 × 1025 × 2121 | 650 | 14 | 60 | 78 / 46 |
| 26.9 | B7802720 | B7802760 | 2330 × 1025 × 2121 | 850 | 22 | 60 | 80 / 48 |
| 47.0 | B7802730 | B7802770 | 2330 × 1025 × 2221 | 950 | 40 | 160 | 83 / 51 |

Ohne Freikühlung, R290, Q1 S. 71 (Maße Klasse C, siehe Konflikte/offen):

| kW | Artikel | L × B × H mm (C) | Lüfter | Anschluss | Transport/Betrieb kg |
|---|---|---|---|---|---|
| 5 | B7802600 | 1126 × 486 × 873 | 1 | 1" | 112/148 |
| 8 | B7802610 | 1126 × 486 × 873 | 1 | 1" | 114/150 |
| 13 | B7802620 | 1276 × 522 × 973 | 1 | 1" | 152/190 |
| 18 | B7802630 | 1126 × 509 × 1378 | 2 | 1" | 168/208 |
| 22 | B7802640 | 1276 × 540 × 1580 | 2 | 1 1/4" | 240/281 |
| 26 | B7802650 | 1276 × 540 × 1580 | 2 | 1 1/4" | 250/291 |

Zubehör: Schwingungsdämpfer SD2 B7802660, Netztrennschalter RVS B7802670, Kabel-Fernbedienung B7802680.

ProtectaCool Rack (Q1 S. 65, Q16): Wasseraufbereitung im IS-1 Rack mit Vakuumentgaser, Schlamm-/Magnetitabscheider, Druckhaltung, Entsalzung, Verrohrung, Strom und Licht, GLT-Anbindung. Bis 100 kW (Katalog) bzw. 150 kW (Flyer) je Rack, parallel bis 1000 kW. Keine Maße.

### 3.8 Filterlüfter (Q17, A)

| Teil | Artikel | Maße mm | W | m³/h | dB |
|---|---|---|---|---|---|
| Filterlüfter klein | 7680000 | 148 × 148 × 64,5 | 19/18 | 63 | 42 |
| Filterlüfter groß | 7680500 | 250 × 250 × 126 | 45/39 | 250 | 52 |
| Austrittsfilter klein | 7681000 | 148 × 148 | – | – | – |
| Austrittsfilter groß | 7681500 | 250 × 250 | – | – | – |

RAL 7035, UL94 V0, C13-Adapter.

### 3.9 Einhausung (Q1 S. 19–30, A)

Gangbreite 1000/1200/1800, Schrankhöhe 2000–2600. Sandwichplatten: 1 mm Stahlschale mit 20–30 mm Styrodur. Dach Polycarbonat (UL94 HB). Regelung über AREA Controller (2 potenzialfreie Kontakte, 4 analoge und 4 digitale Eingänge).

| Tür | Höhe | Gangbreite | RAL 7035 | RAL 9005 |
|---|---|---|---|---|
| Schiebetür 2-flg. mechanisch | 2000 | 1000/1200 | B506340000 | B506340050 |
| Schiebetür 2-flg. mechanisch | 2000 | 1800 | B506340700 | B506340750 |
| Schiebetür 2-flg. mechanisch | 2200 | 1000 | B506340600 | B506340650 |
| Schiebetür 2-flg. mechanisch | 2200 | 1200 | B506340300 | B506340350 |
| Schiebetür 2-flg. mechanisch | 2200 | 1800 | B506340900 | B506340950 |
| Schiebetür 2-flg. elektrisch | 2000 | 1000/1200 | B509122000 | B509122050 |
| Schiebetür 2-flg. elektrisch | 2000 | 1800 | B509182000 | B509182050 |
| Schiebetür 2-flg. elektrisch | 2200 | 1000 | B509102200 | B509102250 |
| Schiebetür 2-flg. elektrisch | 2200 | 1200 | B509122200 | B509122250 |
| Schiebetür 2-flg. elektrisch | 2200 | 1800 | B509182200 | B509182250 |
| Schiebetür 1-flg. | 2000 | 1000 | B506344650 | B506344670 |
| Schiebetür 1-flg. | 2000 | 1200 | B506344660 | B506344680 |
| Schiebetür 1-flg. | 2200 | 1000 | B506344690 | B506344720 |
| Schiebetür 1-flg. | 2200 | 1200 | B506344710 | B506344730 |
| Flügeltür 2-flg. | 2000 | 1000 | B6349000 | B6349050 |
| Flügeltür 2-flg. | 2000 | 1200 | B6349100 | B6349150 |
| Flügeltür 2-flg. | 2000 | 1800 | B6349300 | B6349350 |
| Flügeltür 2-flg. | 2200 | 1000 | B6349400 | B6349450 |
| Flügeltür 2-flg. | 2200 | 1200 | B6349500 | B6349550 |
| Flügeltür 2-flg. | 2200 | 1800 | B6349700 | B6349750 |

Schiebetür 2-flg.: lichte Breite ca. Gangbreite − 150, lichte Höhe ca. 2000; Türblatt 1 mm Schale + 30 mm Styrodur, ESG 3 mm; Muschelgriffe; schließt selbsttätig, SmartStop. Elektrisch: Push-to-open, schließt nach 0–30 s, 0,4 m/s auf, 0,2 m/s zu, 30 N, 230 V. Einflügelig: Soft-Close. Flügeltür: Festhaltewinkel ca. 120°, Alu-Profil 40 × 40, lichte Maße 1000 × 2000.

Gangdach-Elemente (Polycarbonat 6 mm, Alu-T 50 × 50 × 2, Q1 S. 24):

| Gangbreite | Länge 300 | 600 | 700 | 800 |
|---|---|---|---|---|
| 1000 | B506341300 | B506341600 | B506341000 | B506341920 |
| 1200 | B506341700 | B506341100 | B506341900 | B506341400 |
| 1800 | B506341800 | B506341200 | B506341910 | B506341500 |

### 3.10 Edge (Q18, Q19 S. 13/14, A)

| Typ | kW | Racks | B × T mm | Nutzhöhe Datenblatt H2000/2200 | Nutzhöhe Anleitung | Kühlung | USV Datenblatt / Anleitung | Vorsicherung | e-lock | kg | dB(A) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 0 | 5 | 1 | 1100 × 1200 | 27/31 HE + 4 HE vertikal | 30/34 HE | WallCooler, max. 1850 m3/h | 6 kVA, 12 min, 1-phasig / 6 kVA / 6 kW, 12 min | MCB C40A | stand-alone | 388 | <= 82 |
| 1 | 10 | 1 | 800 × 1200 | 26/30 HE + 4 HE vertikal | 26/30 HE | Slot-InCooler, max. 4000 m3/h | 10 kVA, 15 min, 3/1-phasig / 10 kVA / 10 kW, 21 min | MCB C63A | stand-alone | 498 | <= 82 |
| 2 | 15 | 2 | 1600 × 1200 | 63/71 HE + 8 HE vertikal | 63/71 HE | 2 x Slot-InCooler, je max. 4000 m3/h | 20 kVA, 15 min / 20 kVA / 20 kW, 28 min | MCB C63A | stand-alone | 878 | <= 82 |
| 3 | 20 | 3 | 2400 × 1200 | 104/116 HE + 16 HE vertikal | 104/116 HE | 2 x Slot-InCooler, je max. 4000 m3/h | 20 kVA, 15 min / 20 kVA / 20 kW, 22 min | MCB C63A | wireless | 1053 | <= 82 |
| 4 | 30 | 4 | 3500 × 1200 | 139/155 HE + 32 HE vertikal | 139/155 HE | SideCooler, max. 6000 m3/h | 30 kVA, 15 min / 30 kVA / 30 kW, 22 min | MCB C80A | wireless | 1374 | <= 70 |

Alle Typen: Höhe 2000/2200 plus optionaler Sockel 100/200, IP54, Löschung NOVEC 1230 (Wagner Titanus RackSens 2 HE), Powerbox mit RCM Typ B und manuellem Bypass, Online-USV VFI-SS. Monitoring 8 (Typ 0/1), 16, 24, 32 Analogsensoren, 76 Digitalsensoren, 2 Relais.

Micro/Mini DC (heutige Webnamen, Q20 und Q27, nicht offline nachprüfbar):

| Modell | kW | Racks | HE Produktseite | HE Konfigurator | Kühlung | USV |
|---|---|---|---|---|---|---|
| Micro DC 2 | 2 | 1 | bis 45 | bis 41 | Luft/Luft: 2 aktive Luefter in Fronttuer, thermostatgesteuert | 3 kVA / 3 kW, 6 min |
| Micro DC 6 | 6 | 1 | max. 34 | bis 34 | Luft/Wasser: Slot-InCooler | 6 kVA / 6 kW, 12 min |
| Micro DC 10 | 10 | 1 | max. 30 | bis 38 | Luft/Wasser: SideCooler | 10 kVA / 10 kW, 15 min |
| Micro DC 50 | 50 | 1 | max. 38 | bis 38 | Wasser/Wasser: InRack DLC + SideCooler fuer Restwaerme | extern 50 kVA / 50 kW, 8 min |
| Mini DC 10 | 10 | 2 | max. 77 | bis 77 | 2 x Slot-InCooler | 10 kVA / 10 kW, 15 min |
| Mini DC 15 | 15 | 2 | max. 71 | bis 87 | SideCooler | 15 kVA / 15 kW, 19 min |
| Mini DC 20 | 20 | 3 | max. 115 | bis 128 | SideCooler | 20 kVA / 20 kW, 22 min |
| Mini DC 30 | 30 | 4 | max. 156 | bis 187 | SideCooler | 30 kVA / 30 kW, Zeit nicht angegeben |

Edge-Konfigurator (Q27): Rackhöhe 43 HE (2000) oder 47 HE (2200) ohne Sockel; Sockel 0/100/200/Sockelrahmengestell 300–600; Fronttür Sichttür oder geschlossen, Anschlag rechts/links; Schloss RFID-Schwenkhebel oder Profilhalbzylinder 40 mm; PDU Basic/Metered/Switched.

Edge Holz (Q22): Spanpressplatte P2 (DIN EN 312), E1, GWP −188; Dekore Lichtgrau, Weiß, Graphit, Ahorn, Buche, Eiche, Kirsch; Stand- (Rollen optional) oder Wandschrank; 19" oder ETSI 21"; Flat-Pack; Kaltwasserkühlung auf Anfrage. Edge-Filiale (Q21): vorkonfektioniert, passiv mit Lüftern und Filtern oder aktiv wassergekühlt, Transport- und Rammschutzpalette.

### 3.11 Auslaufprodukte (Q2)

| Produkt | Maße mm | Daten | Artikel |
|---|---|---|---|
| WallCooler 4 kW | 300 × 800 × 1500 (B × T × H) | 15/21 °C, 0,57 m³/h, 30 kPa, 1850 m³/h, ¾" DN20, 85 kg, 2 Lüfter, 340 W | links B57315082710003 (7035) / …15003 (9005); rechts …10004 / …15004 |
| SideCooler Economy 10 kW | 300 × 1000/1200 × 2000/2200 | 1,3 m³/h, 85 kPa, 3000 m³/h, 3 Lüfter, 510 W, 1" | siehe Tabelle Q2 S. 37 |
| SideCooler Economy 30 kW | wie 10 kW | 3,0 m³/h, 82 kPa, 4000 m³/h, 4 Lüfter, 680 W | Suffix 030 |
| In-RackCooler | 268 × 442 × 1002 | 26/30/50 kW bei 5/6/10 K | – |
| Kaltwassersätze R410A | 1008/953/996/1175/1174 × 463/445/395/400/400 × 790/910/1320/1592/1600 | 4,7/7,6/13,5/16,9/22,5 kW, RAL 9010 | 7802840, 7802800, 7802810, 7802820, 7802830 |
| Freikühler | 1130/1578/1130/1130/1130 × 1839/1823/3993/3993/3993 × 1333 | 15/25/30/40/49 kW | 7802900, 7802910, 7802980, 7802920, 7802960 |

## 4. Typenschlüssel SideCooler

Es gibt drei Fassungen. Die Bibliothek (`sidecooler_codes.json`) stimmt mit allen drei überein. **Achtung:** Die Ziffer für den Sockel bedeutet je Fassung etwas anderes.

Aktuell (Q1 S. 43, 17 Stellen):

| Stelle | Bedeutung | Werte |
|---|---|---|
| 1 | Bauform / Lueftungsarchitektur | O = offen, C = geschlossen, H = hybrid (hinten geschlossen), Y = hybrid (vorne geschlossen) |
| 2 | Medium | W = Wasser |
| 3 | Hoehe | N = 2000, H = 2200, M = 2400 |
| 4 | Tiefe | 1 = 1000, 2 = 1200, 3 = 1400 |
| 5 | Farbe | 1 = RAL 7035, 2 = RAL 9005 |
| 6 | Rahmen/Sockel | 0 = ohne, 1 = Sockel 200, 2 = Sockel 100, 3 = Sockelrahmengestell > 300 |
| 7 | Lueftermodule | 0-6 = Anzahl; 6 nur bei Hoehe 2200/2400 |
| 8 | Kuehlanschluss | U = unten, O = oben, S = durch Sockelrahmengestell oder Doppelboden |
| 9 | Anschluss-Set | U = laut Katalog |
| 10 | Kondensatpumpe | 0 = nein, 1 = ja |
| 11 | Waermemengenzaehler | 0 = nein, 1 = ja |
| 12 | Raucherkennung | 0 = nein, 1 = ja |
| 13 | Schnittstelle | S = Standard (Modbus/SNMP), B = BACnet |
| 14 | Temperatursensoren | 0-4 = Anzahl ueberwachter Schraenke |
| 15 | Tuerueberwachung | 0-4 = Anzahl Schraenke |
| 16 | Ein-/Ausgaenge | 0 = nein, 1 = ja |
| 17 | Netz | 0 = einfach, 1 = A/B-Einspeisung |

Handbuch CW 2022 (Q3 S. 13, 19 Stellen):

| Stelle | Bedeutung | Werte |
|---|---|---|
| 1 | Bauform | O = offen, C = geschlossen, H = hybrid |
| 2 | Medium | W = Wasser, D = DX |
| 3 | Hoehe | N = 2000, H = 2200 |
| 4 | Tiefe | 1 = 1000, 2 = 1200, 3 = Sondertiefe |
| 5 | Farbe | 1 = RAL 7035, 2 = RAL 9005 |
| 6 | Rahmen | 0 = ohne, 2 = Sockel 100, 3 = Sockel 200 (auf Anfrage) |
| 7 | Spritzschutz/Filter | 0 = ohne, 1 = G3 einseitig, 2 = G4 einseitig, 3 = G3 beidseitig, 4 = G4 beidseitig (nur SC-C und SC-H) |
| 8 | Lueftermodule | 0-6 = Anzahl (gedruckt bei allen Werten '1 Stck. Modul' = Druckfehler); 6 nur H 2200 |
| 9 | Kuehlanschluss | U = unten, O = oben, S = Sockel |
| 10 | Waermeuebertragung | S = Standard, V = vergroessert |
| 11 | Kondensatpumpe | 0 = nein, 1 = ja |
| 12 | Waermemengenzaehler | 0 = nein, 1 = ja |
| 13 | Tuernotoeffnung | 0-4 = Anzahl |
| 14 | Raucherkennung | 0 = nein, 1 = ja |
| 15 | Schnittstelle | S = Standard, B = BACnet |
| 16 | Schranktemperatur | 0-4 = Anzahl |
| 17 | Tuerueberwachung | 0-4 = Anzahl |
| 18 | Ein-/Ausgaenge | 0 = nein, 1 = ja |
| 19 | Netz | 0 = einfach, 1 = A/B |

Datenblatt 2017 (Q7): wie 2022, aber Rahmen 1 = Sockel 100 (ohne Verrohrung), 2 = Sockel 200; Filter nur 0; Anschluss S = im Sockel 200 mit Schnellkupplung; Waermeuebertrager S = 2-reihig hydrophil, V = groesserer Lamellenabstand; Medium D = R410A; Tuernotoeffnung ueber Magnete.

| Sockel-Ziffer | 2017 | 2022 | 2026 |
|---|---|---|---|
| 1 | 100 | – | 200 |
| 2 | 200 | 100 | 100 |
| 3 | – | 200 (auf Anfrage) | Sockelrahmengestell > 300 |

## 5. Zubehör

| ID | Name | Artikel | passt zu | Maße | Beleg |
|---|---|---|---|---|---|
| anschluss-set-enterprise | Anschluss-Set SideCooler Enterprise (1 1/2 Zoll) | B526000448 | sidecooler-cw-enterprise-30, sidecooler-cw-enterprise-40 | – | Q1 S. 41, A |
| waermemengenzaehler-enterprise | Waermemengenzaehler SideCooler Enterprise | B526000455 | sidecooler-cw-enterprise-30, sidecooler-cw-enterprise-40 | – | Q1 S. 41, A |
| waermemengenzaehler-hpc | Waermemengenzaehler SideCooler HPC | B526000475 | sidecooler-cw-hpc-60 | – | Q1 S. 45, A |
| anschluss-set-slot-in | Anschluss-Set Slot-InCooler (Strangregulierventil, 2 Flexschlaeuche 1 1/4 Zoll, Kugelhahn 1 1/4 Zoll) | B526000449 | slot-incooler | – | Q1 S. 35, A |
| backcooler-schottblende | BackCooler Schottblende | B506783950, B506783960 | backcooler-600, backcooler-700, backcooler-800 | – | Q1 S. 54, A |
| backcooler-regelventil-energy | Regelventil Belimo Energy Valve mit Klemmkasten und Tauchhuelse | B506789100 | backcooler-600, backcooler-700, backcooler-800 | – | Q1 S. 55, A |
| backcooler-regelventil-energy-flex | Regelventil Belimo Energy Valve + 2 Flexschlaeuche 1 1/4 Zoll | B506789110 | backcooler-600, backcooler-700, backcooler-800 | – | Q1 S. 55, A |
| backcooler-strangregulierventil | Strangregulierventil + 2 Flexschlaeuche + Kugelhahn 1 1/4 Zoll | B506789120 | backcooler-600, backcooler-700, backcooler-800 | – | Q1 S. 55, A |
| ivu-ab-box | IVU A/B-Umschaltbox (optional) | B506347600 (laut Q1 S. 57 - Dublette, siehe konflikte) | ivu-600, ivu-700, ivu-800 | b 160, t 77, h 145 | Q1 S. 57, A (Masse 160 x 145 x 77, Zuordnung zu b/t/h C) |
| dx-aussengeraet-4-5 | Aussengeraet Mitsubishi PUZ-ZM50VKA fuer SideCooler DX 4,5 | keine Nummer | sidecooler-dx-4-5 | b 809, t 300, h 630 | Q1 S. 49, A |
| dx-aussengeraet-8 | Aussengeraet Mitsubishi PUZ-ZM71VHA fuer SideCooler DX 8 | keine Nummer | sidecooler-dx-8 | b 950, t 330, h 943 | Q1 S. 49, A |
| dx-aussengeraet-10 | Aussengeraet Mitsubishi PUZ-ZM100YDA fuer SideCooler DX 10 | keine Nummer | sidecooler-dx-10 | b 1050, t 370, h 1338 | Q1 S. 49, A |
| dx-aussengeraet-15 | Aussengeraet Mitsubishi PUZ-ZM140YDA fuer SideCooler DX 15 | keine Nummer | sidecooler-dx-15 | b 1050, t 370, h 1338 | Q1 S. 49, A |
| dx-aussengeraet-20 | Aussengeraet Mitsubishi PUZ-ZM200YKA fuer SideCooler DX 20 | keine Nummer | sidecooler-dx-20 | b 1050, t 370, h 1338 | Q1 S. 49, A |
| dx-aussengeraet-25 | Aussengeraet Mitsubishi PUZ-ZM250YKA fuer SideCooler DX 25 | keine Nummer | sidecooler-dx-25 | b 1050, t 370, h 1338 | Q1 S. 49, A |
| kws-schwingungsdaempfer | Schwingungsdaempfer SD2 | B7802660 | 6 Produkte | – | Q1 S. 71, A |
| kws-netztrennschalter | Netztrennschalter RVS | B7802670 | 6 Produkte | – | Q1 S. 71, A |
| kws-kabelfernbedienung | Kabel-Fernbedienung | B7802680 | 6 Produkte | – | Q1 S. 71, A |
| wallcooler-seitenwand | Seitenwand fuer WallCooler (Paare 7035/9005) | 526201010, 526201015, 526201020, 526201025, 526201210, 526201215, 526201220, 526201225, 526221010, 526221015, 526221020, 526221025, 526221210, 526221215, 526221220, 526221225 | wallcooler-alt | – | Q2 S. 31, A |
| gitterrostplatte | Gitterrostplatte (Doppelboden) | 6351400, 6351450 | einhausung-gang | b 597, t 597, h 40 | Q2 S. 24, A |
| tuerverlaengerung-2fl | Tuerverlaengerung zweifluegelig | B506345000, B506345050, B506346000, B506346050, B506346300, B506346350 | schiebetuer-2fl-mechanisch, schiebetuer-2fl-elektrisch | h 100/200/300 | Q1 S. 23, A |
| schiebetuerabdeckung-oben | Schiebetuerabdeckung oben (fuer Dacherhoehung 200, Stahl 1,5 mm) | B506344000, B506344050, B506344100, B506344150, B506344200, B506344250 | schiebetuer-2fl-mechanisch | b 1000/1200/1800 | Q1 S. 23, A |
| tuerverlaengerung-1fl | Tuerverlaengerung einfluegelig | B506347000, B506348000, B506347010, B506348010, B506347050, B506348050, B506347060, B506348060, B506347350, B506348350, B506347360, B506348360 | schiebetuer-1fl | h 100/200/300, b 1000/1200 | Q1 S. 24, A |
| led-dachelement | LED-Leuchte als Dachelement | B506342100, B506342180 | gangdach-element | b 1197, t 297, h 50 | Q1 S. 25, A |
| dacherhoehung | Dacherhoehung (Sandwich, L 2400, Alu-F/L-Profil) | B506345100, B506345150, B506345200, B506345250 | einhausung-gang | h 100/200, b 2400 | Q1 S. 25, A |
| wandauflagewinkel | Wandauflagewinkel (Alu-L 50 x 50 x 2, L 2400) | B506356250 | einhausung-gang | b 2400 | Q1 S. 25, A |
| gangabschluss | Gangabschlusselement (3 Sandwichelemente H 800, L 1200/1800, Ganghoehe bis 2400) | B506349000, B506349050, B506350100, B506350150 | einhausung-gang | b 1200/1800, h 800 | Q1 S. 26, A |
| ausgleichselement | Ausgleichselement bis 800 (2 Sandwich B 800 x H 1200) | B506344300, B506344350 | einhausung-gang | b 800, h 1200 | Q1 S. 26, A |
| installationsadapter | Installationsadapter (Membran DG36/DG53) | B506349100, B506349150, B506349200, B506349250 | einhausung-gang | h 100/200 | Q1 S. 26, A |
| dachinstallationsleiste | Dachinstallationsleiste B 200 | B506349300, B506349350, B506349400, B506349450, B506349600, B506349650 | einhausung-gang | b 200, t 1000/1200/1800 | Q1 S. 27, A |
| stroemungssensor | Stroemungssensor (D 9 x L 110, 5 m Kabel, +/-5 m/s -> 0-10 V) | B506347100 | einhausung-gang | b 9, t 110 | Q1 S. 27, A |
| pt1000 | Temperaturfuehler PT1000 (Huelse D 5 x L 50), Kabel 2/3/5 m | B506347200, B506347300, B506347500 | einhausung-gang | b 5, t 50 | Q1 S. 27, A |
| rauchschalter | Rauchschalter (RAL 9010, IP42) | B506347600 | einhausung-gang | – | Q1 S. 28, A |
| leckagesensor | Leckagesensor (auf Anfrage) | keine Nummer | einhausung-gang | b 44, t 16, h 29 | Q1 S. 28, A |
| blindblende-kunststoff-1he | Blindblende Kunststoff 1 HE (VE 10) | B7978400, B7978450 | einhausung-gang | h 44.45 | Q1 S. 28, A (Hoehe 1 HE = 44,45 C) |
| snapin-blende | SnapIn-Blende Stahl 1,25 mm, 1/2/3/5 HE | B507976000, B507976050, B507976500, B507976550, B507977000, B507977050, B507976800, B507976850 | einhausung-gang | – | Q1 S. 28, A |
| kabeleinfuehrblende-buerste | Kabeleinfuehrblende SnapIn mit Buerste 1 HE (Stahl 1,5) | B507977600, B507977650 | einhausung-gang | – | Q1 S. 29, A |
| aktivluefter-modul | Aktivluefter-Modul 2-fach (Gehaeuse 0,75 verzinkt, Gitter ABS, 22/21 W, 162/195 m3/h) | B7719300 | IS-1 Dach/Rack | – | Q1 S. 29, A |
| thermostat | Thermostat 0-60 C, IP30 | B6763000 | aktivluefter-modul | – | Q1 S. 29, A |
| drehzahlregler-19 | 19-Zoll-Drehzahlregler 1 HE (LC-Display gruen -> rot, blinkt bei Alarm, Front RAL 9005) | B6670500 | IS-1 Rack 19-Zoll | b 482.6, t 210, h 44.45 | Q1 S. 30, A (Front 482,6, Gehaeuse 437, Einbautiefe 210; Hoehe 1 HE C) |
| luefter-einschub-1he | Luefter-Einschub 1 HE mit 6 Lueftern (900 m3/h, 124 W) | B6670520 | IS-1 Rack 19-Zoll | t 375, h 44.45 | Q1 S. 30, A |

Weitere Einhausungs-Details: Strömungssensor ±5 m/s → 0–10 V; PT1000-Hülse D5 × L50; Rauchschalter IP42; LED 50 W, 4450 lm, IP20; Drehzahlregler mit LC-Display (grün, bei Alarm rot und blinkend); Lüftereinschub 1 HE mit 6 Lüftern, 900 m³/h, 124 W, Einbautiefe 375.

## 6. Regeln für den Konfigurator

| Wenn | Dann | Beleg |
|---|---|---|
| SideCooler Enterprise, Lueftermodule = 6 | nur Hoehe 2200 oder 2400 (H/M) | Q1 S. 43, A |
| SideCooler Hoehe 2000 (CW 2022) | max. 5 Lueftermodule; bei 2200 max. 6 | Q3 S. 15, A |
| SideCooler HPC 60 kW | Hoehe 2200, 5 Ventilatoren, Tiefe 1200 (Q2: 1200/1400), Anschluss 1 1/2 Zoll, Betriebsdruck 6 bar | Q1 S. 43/45, A |
| Typenschluessel Anschluss = S | nur mit Sockelrahmengestell oder Doppelboden | Q1 S. 43, A |
| Typenschluessel Hoehe = M (2400) | nur Fassung 2026; in CW 2022/2017 nicht vorhanden | Q1 S. 43, Q3 S. 13, A |
| Spritzschutz/Filter (CW 2022, Stelle 7) > 0 | nur Bauform C oder H | Q3 S. 13, A |
| SideCooler wird zwischen Racks gestellt | Gesamtbreite = Summe Rahmenbreiten (Nenn - 3) + 4,5 je Seitenwand + 3 je Trennwand | Q3 S. 21, A |
| Lueftungsarchitektur O (offen) | Kaltluft in den Raum/Kaltgang; C = geschlossener Kreislauf Rack-Kuehler; H = hybrid hinten geschlossen; Y = hybrid vorne geschlossen | Q1 S. 43, Q3 S. 17, A |
| SideCooler DX | Mindestlast 40 % von Beginn an; Leitung max. 50 m, Hoehenunterschied max. 30 m; Vorfuellung reicht fuer 30 m | Q1 S. 49, A |
| SideCooler DX Leistung | Aussengeraet fest zugeordnet: 4,5 -> PUZ-ZM50VKA, 8 -> ZM71VHA, 10 -> ZM100YDA, 15 -> ZM140YDA, 20 -> ZM200YKA, 25 -> ZM250YKA | Q1 S. 47, A |
| Slot-InCooler | nur IS-1 Rack Hoehe 2000/2200, Tiefe 1000/1200; Einbauseite links oder rechts; Anschluss oben oder unten | Q1 S. 35, A |
| Slot-InCooler in 800 breitem Rack | 19-Zoll-Ebene symmetrisch angeordnet | Q1 S. 33, A |
| BackCooler | ersetzt die Ruecktuer; Rackbreite 600/700/800, Hoehe 2000/2200; Anschluss oben/unten und Tueranschlag links/rechts waehlen | Q1 S. 53/54, A |
| IVU | nur zusammen mit BackCooler gleicher Breite und Hoehe (Montage am Filterrahmen); Sensor an 1-HE-Schottblende | Q10, Q1 S. 57, A; Breitenzuordnung 600->403, 700->503, 800->603 C |
| InRack DLC | Rack IS-1 800 x 2200 x 1400; Einschub 6 HE ganz unten; dazu Manifold 1500/1800 passend zur Rackhoehe | Q1 S. 59-63, Q27 (Q13 S. 16), A; Manifold-Rackhoehen-Zuordnung offen |
| Manifold Kupplungsgroesse | UQD02/04/06/08 je nach Server; montiert oder verpackt | Q1 S. 63, A |
| Schiebetuer Einhausung | fuer IS-1 ab Racktiefe 1000; Gangbreite 1000/1200/1800; Hoehe 2000/2200 (+ Tuerverlaengerung 100/200/300) | Q1 S. 22/23, A |
| Dacherhoehung 200 mit zweifluegeliger Schiebetuer | Schiebetuerabdeckung oben passend zur Gangbreite | Q1 S. 23, A |
| LED-Dachelement | ersetzt ein Dachelement B 300; nur Gangbreite 1200 (B506342100) oder 1800 (B506342180) | Q1 S. 25, A |
| Gangdach-Element | Elementlaenge = Rackbreite 300/600/700/800, Artikel nach Gangbreite | Q1 S. 24, A (Zuordnung Laenge = Rackbreite C) |
| Gangabschluss | bis Gangbreite 1200: B506349000/050; bis 1800: B506350100/150; Ganghoehe bis 2400 | Q1 S. 26, A |
| Edge Rack Typ | Typ 0 = 1 Rack 1100 breit (WallCooler); Typ 1 = 1 Rack 800 (Slot-In); Typ 2 = 2 Racks 1600 (2 Slot-In); Typ 3 = 3 Racks 2400 (2 Slot-In); Typ 4 = 4 Racks 3500 (SideCooler) | Q18, Q19 S. 13/14, A |
| Edge Rack Typ 3 oder 4 | e-lock wireless; Typ 0-2 e-lock stand-alone | Q19 S. 13/14, A |
| Edge-Konfigurator Rackhoehe | 43 HE = 2000, 47 HE = 2200 (ohne Sockel); Sockel 0/100/200/Sockelrahmengestell 300-600 | Q27 (Edge-Konfigurator), A |
| Micro DC 2 oder Micro DC 50 | PDU nur Metered oder Switched; Micro DC 2 ohne Kaltwassersatz, Freikuehlung und Wasseraufbereitung | Q27, Q20, A |
| Kaltwassersatz R290 | als Master oder Slave bestellen | Q1 S. 69, A |

## 7. Konstruktion – wie es gebaut ist und wie es funktioniert

**SideCooler CW.** Ein selbsttragender, verzinkter Blechschrank (300 mm Nennbreite, Rahmen 297, Dachdeckel 298) steht zwischen zwei Racks. Innen sitzen zwei Wärmeübertrager in V-Form (von oben gesehen). Die warme Abluft der Server kommt von hinten, geht durch die Wärmeübertrager, und bis zu 6 Lüftermodule an der Front blasen die gekühlte Luft wieder zu den Racks. Die Bauform legt fest, wohin die Luft geht: O = offen in den Raum, C = geschlossener Kreislauf mit den Racks, H/Y = Mischformen. Die Rohrbaugruppe mit Regelventil liegt zwischen den Wärmeübertragern. Für den Transport ist sie innen; vor Ort wird sie nach unten (Anschluss im Boden) oder nach oben (durch den Deckel) geschoben. Das Kondensat läuft unten ab, optional mit Pumpe nach oben (7 m Förderhöhe). Die Steuerung sitzt oben als ausziehbarer Einschub. Strom kommt an X1 (Netz A) und X2 (Netz B) über eine hintere Abdeckung, Daten durch das Dach. Front- und Rücktür sind perforiert und lassen sich einzeln oder gemeinsam öffnen. Optional gibt es eine Türnotöffnung: Magnete halten die Tür, bei Übertemperatur, Rauch oder Stromausfall drückt ein Gasdruckdämpfer sie auf (Q3, Q4, A).

**Display (Logic Interface).** Ein Touchpanel zeigt im Hauptmenü das SCHÄFER-Logo, eine Alarmtaste und 6 Tasten (Automatik, Login, Lüfter, Einstellungen, Benutzer, Info) sowie DE/EN-Flaggen. Die Übersicht zeigt einen Luftpfeil von rot (warm) nach blau (kalt) mit Abluft- und Zulufttemperatur, Lüfterdrehzahl in %, Feuchte, Vor- und Rücklauftemperatur und Ventilöffnung in %. Bis zu 64 Geräte arbeiten im Master-Slave-Verbund; ein Menü regelt das Zu- und Abschalten (z. B. Zuschaltschwelle 90 %, Abschaltschwelle 25 %, Wechselzeit 1 h) (Q1 S. 39, Q3 S. 45–60, A).

**Slot-InCooler.** Zwei Module, die ineinander geschoben werden: vorn Lüfter und Elektrobox, hinten Wärmeübertrager, Regelventil und Anschlüsse. Das 105 mm schmale Gerät steht im Rack zwischen 19"-Ebene und Seitenwand. In einem 800 mm breiten Rack wird die 19"-Ebene mittig gesetzt (Q1 S. 33/35, A).

**BackCooler.** Eine 120 mm tiefe Kühltür ersetzt die Rücktür. Sie hat keine eigenen Lüfter: Die Server blasen ihre warme Luft durch den Wärmeübertrager. Die Tür öffnet bis 180° über Scharniere, durch die das Wasser fließt. Zwei Gleichrichtermatten (Filter G3) stecken in Gleitnuten. Eine verschiebbare Lufttrennung mit Bürstenleisten und 1-HE-Schottblenden verhindert Rückströmung. Entlüftung oben (Schrader-Ventil), Entleerung unten (Q1 S. 53, Q8, A). Wird mehr Luft gebraucht, kommt die IVU innen an den BackCooler: 4 Axiallüfter, die auf eine Luftgeschwindigkeit von 1,5 m/s regeln (Q10, A).

**InRack DLC.** Ein 6-HE-Einschub ganz unten im Rack trennt zwei Wasserkreise: den Primärkreis (vom Kaltwassersatz) und den Sekundärkreis zu den Servern. Pumpen und Ventile regeln den Durchfluss. Die Server hängen über UQD-Schnellkupplungen an zwei senkrechten Manifolds (Vor- und Rücklauf). Die Anschlüsse 1–4 (Primär-VL/RL, Sekundär-VL/RL) sitzen hinten (Q13, Q1 S. 59–63, A).

**Einhausung.** Rackreihen stehen sich gegenüber; der Gang dazwischen wird mit Türen an den Enden und einem Dach aus Polycarbonat geschlossen. So bleibt kalte Luft im Kaltgang (oder warme im Warmgang). Dachelemente sind so lang wie die Racks breit sind (300–800). Ein Gangabschluss schließt den Gang ohne Wand, Ausgleichselemente füllen Lücken (Q1 S. 19–27, A).

**Edge Rack / Row.** Ein Technikrack enthält USV, Powerbox, Monitoring, Löschanlage und e-lock. Daneben stehen 0–3 Nutzracks. Gekühlt wird je nach Typ mit WallCooler (seitlich), Slot-InCooler (im Rack) oder SideCooler (in der Reihe). Strom läuft über Dach-Stromschienen mit Abgangskästen (Q19, Q25, A).

| Bauteil | Maße mm | Klasse | Quelle | Für 3D |
|---|---|---|---|---|
| SideCooler Korpus | {"b": [297, 298, 300], "h": [2000, 2200], "t": [1000, 1200, 1400]} | A | Q3 S. 20/21/31/36 | Rahmen = Nenn - 3; Deckel 298; Tuer-/Wandstaerken aus Q26 parameters.json (Seitenwand 0,75, Rahmen/Tuer 1,5) als C |
| SideCooler Stellfuesse | {"quer": 234.5, "ts": {"1000": 934.5, "1200": 1134.5, "1400": 1334.5}} | A | Q3 S. 20/21, Q6 S. 4 | Fussmitten aus Rahmenkante: Randmass 35,8 quer und 31,8 tief (Q3 S. 21) |
| SideCooler Waermeuebertrager | {} | A | Q3 S. 16/19 | Gitter in Fotos blau (B, Q3 S. 18); Winkel der V-Form offen |
| SideCooler Lueftermodule | {} | A/B | Q1 S. 39, Q3 S. 15/18, Q5, Titelbild Q3 | Modulmasse fehlen (offen); Raster aus Hoehe/Anzahl ableitbar nur als D |
| SideCooler Tueren | {} | A/B | Q3 S. 16, Q4, Q27 (Webbild) | Lochbild der Perforation offen; Display-Lage Hoehe offen |
| SideCooler Touch-Display (Logic Interface) | {"bild_px": [480, 272]} | A | Q1 S. 39, Q3 S. 45-60 (Screenshots) | Screenshots 480 x 272 px als Textur nutzbar (bilder.json); 13 Sensoren, Master-Slave bis 64 Geraete |
| SideCooler Steuerung | {} | A | Q3 S. 28-30, Q5 | Box-Masse offen |
| SideCooler Rohrbaugruppe | {"oben_achse_von_vorn": 761, "abstand_abgaenge": 150} | A | Q3 S. 16/20/34 | siehe anschluesse |
| SideCooler Sensorik innen | {} | A | Q3 S. 31/32/35 | nur fuer Explosions-/Innenansicht |
| Slot-InCooler | {"b": 105, "t": [934, 1134], "h": 1710} | A | Q1 S. 33/35 | Hoehenlage im Rack und Display-Position offen |
| BackCooler Tuer | {"b": [600, 700, 800], "t": 120, "h": [2000, 2200]} | A/B | Q1 S. 53/54, Q8, Q27 (Bild) | Anschlussblock: Hoehe 38,5, seitlicher Versatz 26/28,5/31, Drehgelenk Ø60 (Q27 aus Q8 S. 19, nicht auf VM geprueft) |
| IVU | {"b": [403, 503, 603], "t": 153, "h": [1702, 1902]} | A/B | Q1 S. 57, Q10, Q27 (Bild) | Lueftergroesse und Abstaende offen |
| InRack DLC Einschub | {"b": 442, "t": 1002, "h": 268} | A | Q13, Q1 S. 61, Q27 | Standard: Front 183 hinter Rack-Vorderkante; Anschluesse hinten 2 x 2 (106/132 horizontal, 109 vertikal, 44 ueber Bodenrahmen); Extreme: Front 307/407 zurueck, Anschluesse rechts senkrecht (153/226) und links unten (55/58) - alles aus Q27 (Q13 S. 16), nicht auf VM geprueft |
| Manifold | {"b": 50, "t": 50, "h": [1601, 1906]} | A | Q1 S. 63 | Abgangsteilung offen; Renderings blau (B) |
| Kaltwassersatz R290 | {"l": [1700, 2330], "b": 1025, "h": [2121, 2221]} | A | Q1 S. 69, Q15 | Ventilatorlage nur aus Bild (B) |
| DX-Aussengeraet | {"b": [809, 950, 1050], "h": [630, 943, 1338], "t": [300, 330, 370]} | A | Q1 S. 49/50 | Ventilatorzahl je Groesse nur B |
| Einhausung Schiebetuer | {"lichte_h": 2000} | A/B | Q1 S. 22/31 | Fensterbreite und -lage aus Foto (B), keine Masse |
| Einhausung Dach | {"profil": [50, 50, 2], "pc": 6} | A | Q1 S. 24/25 | Dachelement = Gangbreite x Rackbreite |
| Edge Rack / Row | {"b": [1100, 800, 1600, 2400, 3500], "t": 1200, "h": [2000, 2200]} | A/B | Q18, Q19 S. 13-23, Q27 | Typ 0: 1100 = 800 Rack + 300 WallCooler (C); Typ 4: 3500 = 4 x 800 + 300 SideCooler (C) |
| Filterluefter | {"klein": [148, 148, 64.5], "gross": [250, 250, 126]} | A/B | Q17, Q27 | Einbauausschnitt offen |

### Anschlüsse

| Produkt | Medium | Größe | Lage | Beleg |
|---|---|---|---|---|
| sidecooler-cw (alle) | Kaltwasser Vor-/Ruecklauf | 1 1/4 Zoll AG konisch (HPC: 1 1/2 Zoll AG) | Standard unten (Durchfuehrung im Boden), optional oben durch Dachdeckel (Platte 110 x 220, Bohrung Ø35); Achse 656,1 mm von der in der Zeichnung oberen Kante | Q3 S. 20, Q6 S. 4, Q1 S. 41/45, A |
| sidecooler-cw (alle) | Rohrbaugruppe oben (T 1200) | 2 Abgaenge senkrecht 150 mm auseinander | 761 mm von der Vorderkante zur Anschlussachse; unterer Abgang ca. 30-170 mm ueber Dach (verschiebbar) | Q3 S. 20 / Q26 parameters.json, A (Mindest-/Hoechstwert als ca. gelesen, B) |
| sidecooler-cw (alle) | Kondensat | Ø16,5 aussen; 1/2 Zoll Schlauchtuelle; Ablauf 5/8 Zoll | Unterseite, 237,5 mm von der oberen Zeichnungskante | Q3 S. 20/32, Q5, Q6 S. 4, A |
| sidecooler-cw (alle) | Strom | C16A bzw. 2 x gL 16 A, 3 x 2,5 mm2; Netz A an X1, Netz B an X2 | Steuerung oben, Zuleitung ueber hintere Abdeckung mit Kabelverschraubungen | Q3 S. 27/36, Q5, A |
| sidecooler-cw (alle) | Daten | Modbus RTU DSUB9, Ethernet-Switch (RJ45) | durch das Dach, Kabelkanal zur Steuerung | Q3 S. 28, Q5, A |
| sidecooler-dx | Kaeltemittel R32 | Fluessig/Gas 10/16 (4,5-15 kW), 10/22 (20 kW), 12/28 mm (25 kW) | Leitungen aus dem Geraet nachziehen nach Abbau der unteren Luefter (Q4) | Q1 S. 49, Q4, A |
| slot-incooler | Kaltwasser | 1 Zoll DN25; Kondensat 1/2 Zoll | Anschlussbaugruppe oben oder unten (Bestellvariante) | Q1 S. 35, A |
| backcooler | Kaltwasser | 1 1/4 Zoll AG; Flexschlaeuche flachdichtend 1 1/4 Zoll IG (DN32) | Anschlussbaugruppe oben oder unten an der Scharnierseite; 2 Anschluesse senkrecht uebereinander, Achsabstand 50,5 mm, 32,5 mm vom Rand, Drehgelenk Ø60 | Q1 S. 54, Q8, A; Zeichnungsmasse ueber Q27 (Q8 S. 19, Zeichnung nicht auf VM) |
| backcooler | Entlueftung/Entleerung | Schrader-Ventil | Entlueftung oberhalb der Tuer, Entleerung unterhalb | Q8, A |
| ivu | Strom | C14 mit Auszugsicherung (Netzkabel C13 bauseits), Kontaktblock 3-polig, Rundstecker Sensor | am Geraet (genaue Lage offen) | Q1 S. 57, Q10, A |
| inrack-dlc | Primaer-VL, Primaer-RL, Sekundaer-VL, Sekundaer-RL | je 1 1/4 Zoll AG (Manifoldseite DN32 Ueberwurf flachdichtend); IT-Seite DN8 1/4 Zoll AG | hinten, Nr. 1-4; Entlueftung und Erdungspunkt hinten | Q13, Q1 S. 61, A |
| manifold | Vor-/Ruecklauf zu Servern | UQD02/04/06/08, Haupt Tri Clamp 42,2/50,5, Entlueftung G1/2 oben, Entleerung 3/4 unten | 31 (1500) bzw. 38 (1800) Abgaenge je Rohr? (Zaehlweise offen) | Q1 S. 63, A |
| kaltwassersatz-ohne-fk | Kaltwasser | 1 Zoll (5-18 kW), 1 1/4 Zoll (22/26 kW) | offen | Q1 S. 71, A |

Reihenmaße SideCooler/IS-1 (Q3 S. 21, A): Rahmenbreite = Nenn − 3 (300 → 297, 600 → 597, 700 → 697, 800 → 797); Fußmitten quer = Nenn − 65,5 (234,5/534,5/634,5/734,5), tief 934,5/1134,5/1334,5. Gesamtbreite einer Reihe = Summe der Rahmenbreiten + 4,5 je Seitenwand + 3 je Trennwand.

## 8. Beispielkonfigurationen (Referenzen)

- **Krankenhaus (Referenz)**: Edge Row Typ 4: IS-1 800 x 1200 x 2000; SideCooler Enterprise Kaltwasser 300 x 1200 x 2000, 30 kW, 5 Lueftermodule; USV 30 kW / 15 min; iFlex 3 x 16 A; Dach-Stromschienen; Powerbox; Monitoring 842+ mit 12 DI; RackSens NOVEC; e-lock RFID (Q23, A)
- **Logistik (Referenz)**: IS-1 800 x 1200 x 2000, IP54; Slot-InCooler 10 kW; iQdata Kaltwassersatz mit Schwingungsdaempfern; 1,5 kVA USV; redundante iFlex Input-metered PDUs; Monitoring 842+ mit 12 DI; RackSens NOVEC 1230; Rammschutzpalette (Q24, A)
- **Unternehmen (Referenz)**: IS-1 Vierschrank-System 800 x 1200 x 2000 fuer Edge Row Typ 4+; redundante SideCooler Enterprise Kaltwasser 300 x 1200 x 2000 mit 8 Lueftermodulen je 0,20 kW; Online-USV 30 kW / 15 min; 12 redundante iFlex-PDUs 3 x 16 A; Stromschienen mit Abgangskaesten auf dem Dach; RMS 442; RackSens NOVEC 1230 (Q25, A)
- **Micro DC 44-Server (DLC)**: DLC-Server (Thomas-Krenn), InRack DLC Standard, Manifold, SideCooler, redundante 3-phasige PDU, bis 50 kW (Q14, A)

## 9. Belege

| ID | Titel | Pfad | URL |
|---|---|---|---|
| Q1 | IT Cooling Katalog DE, aktuelle Ausgabe (76 S., PDF-Stand 24.09.2026) | `produktwissen/quellen/text/it-cooling/` | https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/IT_Cooling_DE.pdf |
| Q2 | IT Cooling Katalog DE, aeltere Ausgabe (80 S., PDF vom 17.04.2024, Webarchiv-Stand 18.04.2026) | `produktwissen/quellen/text/it-cooling-2026-04/` | https://web.archive.org/web/20260418170618id_/https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/IT_Cooling_DE.pdf |
| Q3 | Bedienungsanleitung SideCooler CW (09.09.2022) | `produktwissen/quellen/text/it-manual-sidecooler-cw-2022/` | https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Cooling/Sidecooler/manual-sidecooler_cw-20220909.pdf |
| Q4 | Bedienungsanleitung SideCooler DX (2022) | `produktwissen/quellen/text/it-manual-sidecooler-dx-2022/` | https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Cooling/Sidecooler/Manual_Sidecooler_DX_2022_DE.pdf |
| Q5 | Quickstartguide SideCooler CW (03.05.2023) | `produktwissen/quellen/text/it-quickstart-sidecooler-2023/` | https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Cooling/Sidecooler/Quickstartguide_Sidecooler_cw_20230503.pdf |
| Q6 | Schnellstartanleitung SideCooler CW (04.07.2017) | `produktwissen/quellen/text/it-quickstart-sidecooler-2017/` | https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Cooling/Sidecooler/quickstartguide-sidecooler-cw_20170704de.pdf |
| Q7 | Datenblatt SideCooler CW mit vergroesserter Waermeuebertragerflaeche (Stand 02.02.2017, Datei 2019) | `produktwissen/quellen/text/it-sidecooler-wue-2019/` | https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Cooling/Sidecooler/sidecooler-cw-vergroesserter-wue_pdb201906.pdf |
| Q8 | Bedienungsanleitung BackCooler passiv | `produktwissen/quellen/text/it-backcooler-manual/` | https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Cooling/Backcooler/Bedienungsanleitung_BackCooler_Passiv_DE.pdf |
| Q9 | Factsheet IVU (Inside Ventilation Unit) | `produktwissen/quellen/text/it-ivu/` | https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Cooling/IVU/Factsheet_IVU_D.pdf |
| Q10 | Bedienungsanleitung IVU (Stand 08.07.2024) | `produktwissen/quellen/text/it-ivu-manual/` | https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Cooling/IVU/Manual_IVU_DE.pdf |
| Q11 | Datenblatt InRack DLC Systeme | `produktwissen/quellen/text/it-dlc-datenblatt/` | https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Cooling/InRackcooler/IT_Datenblatt-DLC-System-D.pdf |
| Q12 | Flyer InRack DLC Systeme (28.02.2025) | `produktwissen/quellen/text/it-dlc-flyer/` | https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Cooling/InRackcooler/IT_Flyer_DLC-Systeme_D_FINAL_28.02.2025.pdf |
| Q13 | Bedienungsanleitung InRack DLC (Stand 27.01.2026) | `produktwissen/quellen/text/it-dlc-manual/` | https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Cooling/InRackcooler/SCHAEFER_IT_Systems_Manual_In-Rack-DLC.pdf |
| Q14 | Factsheet Direct Liquid Cooling (Micro DC 44-Server mit Thomas-Krenn) | `produktwissen/quellen/text/it-dlc/` | https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Cooling/Direct_Liquid_Cooling/SCHAEFER_IT-Systems_factsheet_direct_liquid_cooling_DE.pdf |
| Q15 | Datenblatt Kaltwassersaetze (R290) | `produktwissen/quellen/text/it-kaltwasser/` | https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Cooling/Kaltwassersaetze/IT_Datenblatt-Kaltwasser-D.pdf |
| Q16 | Flyer ProtectaCool Rack (Dr.-Nr. 0238/05.26) | `produktwissen/quellen/text/it-protectacool/` | https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Cooling/ProtectaCool_Rack/SCHAEFER_IT-Systems_Flyer_PROTECTA_COOL_RACK_DE.pdf |
| Q17 | Datenblatt Filterluefter und Austrittsfilter (2019) | `produktwissen/quellen/text/it-filterluefter/` | https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Cooling/Filterluefter/filterluefter-und-austrittsluefter_pdb201905.pdf |
| Q18 | Datenblatt Edge Computing (Dr.-Nr. 0090/03.24) | `produktwissen/quellen/text/it-edge-datenblatt/` | https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Edge_Computing/Datenblatt_Edge_Computing_DE.pdf |
| Q19 | Bedienungsanleitung Edge Rack / Row (38 S., Stand 21.12.2023) | `produktwissen/quellen/text/it-edge-row-anleitung/` | https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Edge_Computing/Bedienungsanleitung_Edge_Rack_Row_D.pdf |
| Q20 | Edge Uebersichtsbroschuere (Dr.-Nr. 0093/04.26) | `produktwissen/quellen/text/it-edge-uebersicht/` | https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/SCHAEFER_IT-Systems_Edge_UEbersichtsbroschuere-DE.pdf |
| Q21 | Edge-Filialloesungen (Dr.-Nr. 0141/03.24) | `produktwissen/quellen/text/it-edge-filiale/` | https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Edge_Computing/Edge-Filialloesungen-D.pdf |
| Q22 | Flyer Edge-Loesungen Holz (Dr.-Nr. 0142/10.23) | `produktwissen/quellen/text/it-edge-holz/` | https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Edge_Computing/Flyer_Edge-Loesungen_Holz_DE.pdf |
| Q23 | Flyer Edge Computing Gesundheitswesen, Referenz Krankenhaus (Dr.-Nr. 0129/06.24) | `produktwissen/quellen/text/it-edge-krankenhaus/` | https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/FLYER_Edge_Computing_im_Gesundheitswesen_Krankenhaus_Erkelenz_DE.pdf |
| Q24 | Flyer Edge Computing Logistik (Dr.-Nr. 0082/09.24) | `produktwissen/quellen/text/it-edge-logistik/` | https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/FLYER_Edge_Computing_Logistik_DE.pdf |
| Q25 | Flyer Edge Computing Unternehmen (Dr.-Nr. 0084/09.24) | `produktwissen/quellen/text/it-edge-unternehmen/` | https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/FLYER_Edge_Computing_Unternehmen_DE.pdf |
| Q26 | RACK_COOLING_DIGITAL_LIBRARY (data/*.json, sources/drawings, sources/images, OFFENE_MASSE.md, EXAKTHEIT_PRUEFUNG.md) - rekonstruiert, keine CAD-Freigabe | `RACK_COOLING_DIGITAL_LIBRARY/` |  |
| Q27 | Rechercheberichte B Kuehlung/Edge (Web, Edge-Konfigurator, Gesamtkatalog 12/2021, Zeichnungen aus Handbuechern) | `archiv/SCHAEFER Rack-Konfigurator/research/B-kuehlung-edge.md` | https://www.schaefer-it-systems.de/de/edge-computing/edge-konfigurator/ |
| Q28 | iFlex Rack PDU Datenblatt / xFlex Rack PDU Datenblatt (nur Abgrenzung) | `produktwissen/quellen/text/it-iflex/ ; produktwissen/quellen/text/it-xflex-datenblatt/` | https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Power/IT_Datenblatt_iFlex-PDU_D.pdf (Pfad laut Register it-pdf-power, nicht geprueft) |

Prüfung der Bibliothek (Q26): Slot-In (16), BackCooler (48), IVU (6), Manifold (16), Kaltwassersatz R290 (8) und die Typenschlüssel stimmen mit dem Katalog. Fehler: Kaltwassersatz B7802610 mit den Maßen des DX-Außengeräts. Alle 517 Bibliotheks-Module sind rekonstruiert, keine CAD-Freigabe.

## 10. Konflikte

- **Bibliothek: Masse Kaltwassersatz B7802610 (8 kW ohne Freikuehlung)**: 950 x 943 x 330 (w950_h943_d330) (Q26 data/cooling_configurations.json) ↔ 1126 x 486 x 873 (Zuordnung C) (Q1 S. 71) – Bibliothek hat die Masse des DX-Aussengeraets 8 kW (Q1 S. 49) uebernommen - Fehler.
- **Slot-InCooler Leistung**: 7 kW bei 18/24 C, 1,1 m3/h, 40 kPa, 1500 m3/h (Q1 S. 35) ↔ 10 kW bei 15/21 C, 1,8 m3/h, 85 kPa, 4000 m3/h (Q2) ↔ Edge Typ 1: 10 kW, max. 4000 m3/h (Q18, Q19 S. 13)
- **SideCooler Enterprise Bezugswerte**: 18/24 C: 4,5/5,8 m3/h, 72/92 kPa (Q1 S. 41) ↔ 15/21 C: 4,3/4,5 m3/h, 68/64 kPa (Q2 S. 45)
- **SideCooler HPC**: 96 kPa, T 1200, 210 kg (Q1 S. 45) ↔ 102 kPa bei 15/21 C, T 1200/1400, 195-210 kg (Q2 S. 49)
- **BackCooler 600 Druckverlust / Bezugstemperatur**: 19 kPa bei 18/24 C (Q1 S. 54) ↔ 25 kPa bei 15/21 C (700: 18, 800: 20 kPa) (Q8)
- **BackCooler Typtext**: 'IS-1 BackCooler 23 3R' fuer alle Breiten 600/700/800 (Q1 S. 54) ↔ Leistung je Breite 19/23/30 kW (Q1 S. 54) – Typtext vermutlich Stammdaten-Altlast (Q26 conflicts.json C54-rating).
- **IVU A/B-Box Artikelnummer**: B506347600 (A/B-Box) (Q1 S. 57) ↔ B506347600 (Rauchschalter) (Q1 S. 28)
- **SideCooler Economy Artikelnummer**: 10 kW 2000 x 1200 ohne Seitenwaende = B57322122240/245 (Q2 S. 37) ↔ 10 kW 2200 x 1200 Seitenwand rechts = B57322122240/245 (Q2 S. 37) – Doppelte Nummer, erste vermutlich Druckfehler (Muster waere B57320122200/205).
- **ProtectaCool Leistung**: bis 100 kW pro Rack (Q1 S. 65) ↔ 150 kW (Q16)
- **SideCooler DX Kaeltemittel und Aussengeraete**: R32, Mitsubishi PUZ-ZM...YDA (Q1 S. 47/49) ↔ R410A, PUHZ-ZRP... (Q4, Q2) ↔ R32-Aussengeraete ...YKA statt YDA (Q2)
- **DX-Aussengeraet 4,5 kW Gewicht**: 46 kg (Q1 S. 49) ↔ 43 kg (Q2)
- **SideCooler DX Mindestlast**: 40 % (Q1 S. 49) ↔ 30 % (englische Fassung) (Q27)
- **SideCooler DX Spalte 'DX 25'**: Spaltenkopf DX 25 (Q1 S. 49) ↔ Nennleistung 28 kW, Kuehlleistung 35/35 C 28 kW (Q1 S. 49)
- **SideCooler DX Leistung ohne Luefter**: bis 10 kW ohne Luefter (Q4) ↔ CW ohne Luefter bis 28 kW (Q3 S. 15) – kein echter Widerspruch (verschiedene Medien), nur Hinweis
- **Betriebsdruck SideCooler CW**: 6 bar (Q7 (2017)) ↔ 10 bar (optional 16) (Q3 S. 15, Q1 S. 41)
- **Sockelcodes im Typenschluessel**: 2017: 1 = 100, 2 = 200 (Q7) ↔ 2022: 2 = 100, 3 = 200 (Q3 S. 13) ↔ 2026: 1 = 200, 2 = 100, 3 = Sockelrahmengestell (Q1 S. 43)
- **Lueftermodule im Typenschluessel 2022**: alle Werte 0-6 mit Text '1 Stck. Modul' (Q3 S. 13) ↔ Anzahl 0-6 (Q1 S. 43) – Druckfehler im Handbuch
- **Leckagesensor**: auf Anfrage, 44 x 16 x 29, 3 m Kabel (Q1 S. 28) ↔ 506347650, 64 x 15,6 x 12,7 (Q2 S. 24)
- **LED-Dachelement Laenge**: 1197 mm (Q1 S. 25) ↔ auch fuer Gangbreite 1800 (B506342180) (Q1 S. 25) – Laenge 1197 passt zu GB 1200, bei 1800 unklar (Q26 conflicts.json C25-LED)
- **Fluegeltuer Artikelnummern**: B6349000 ... (8-stellig gedruckt) (Q1 S. 24) ↔ B506349000 = Gangabschlusselement (Q1 S. 26) – Kurzform nicht einfach auf B50... erweiterbar
- **WallCooler Tiefe**: 800 (Q2 S. 29/31) ↔ 1000 (Q27 (Webseite))
- **Edge Rack Typ 0 Nutzhoehe**: 27/31 HE + 4 HE vertikal (Q18) ↔ 30/34 HE (Q19 S. 13)
- **Edge Rack USV-Ueberbrueckungszeiten**: 12/15/15/15/15 min (Typ 0-4) (Q18) ↔ 12/21/28/22/22 min bei 100 % Last, cos phi 0,7 (Q19 S. 13/14)
- **Edge Typ 2 PDUs**: 4 x 16 A 3-phasig, je 30 x C13 + 6 x C19 (Q18) ↔ 2 PDUs je 36 x C13 + 6 x C19 (Q19 S. 13)
- **Micro/Mini DC nutzbare HE**: Produktseite: z. B. Mini DC 15 max. 71 HE (Q27) ↔ Konfigurator: Mini DC 15 bis 87 HE (Q27)
- **SideCooler Breite**: Nenn 300 (Q1 S. 41) ↔ Rahmen 297 (Q3 S. 21) ↔ Dachdeckel 298 (Q3 S. 20) – kein Fehler: verschiedene Bezugsmasse (Q26 conflicts.json SC-width)

## 11. Offene Punkte

- **Massgenaue Front- und Rueckansicht SideCooler Enterprise/HPC (Tuerlochung, Sichtfenster, Display-Lage, Griffhoehe)** – fuer 3D-Modell der Tuer; nur Fotos vorhanden (B). Quelle: CAD/STEP beim Hersteller anfragen; Webbild https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/Bilder/Angebot/Cooling/IT-Cooling-Enterprise_743x565px.jpg
- **Masse und Raster der Lueftermodule (Hoehe je Modul, Abstand, Lochbild)** – Frontansicht und Konfigurator (0-6 Module) brauchen Position je Modul. Quelle: Q3 Bedienungsanleitung CW, Ersatzteilliste; Anfrage Hersteller
- **Bezugskante der 656,1/237,5-mm-Masse (vorn oder hinten)** – Zeichnung Q3 S. 20 / Q6 S. 4 beschriftet Vorder-/Rueckseite nicht. Quelle: manual-sidecooler_cw-20220909.pdf S. 20 im Original-PDF (Vektor) pruefen: https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Cooling/Sidecooler/manual-sidecooler_cw-20220909.pdf
- **SideCooler DX Masszeichnungen (Q4 S. 16/25/28/29)** – Lage der Kaeltemittelanschluesse; Zeichnungen auf der VM nicht als Bild vorhanden. Quelle: https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Cooling/Sidecooler/Manual_Sidecooler_DX_2022_DE.pdf
- **Bestellnummern SideCooler Enterprise/HPC/DX** – Katalog nennt nur Typenschluessel. Quelle: SAS-Stammdaten / Vertrieb
- **Slot-InCooler: Hoehenlage im Rack, Display-Position, Zuordnung Tiefe 934/1134 zu Racktiefe** – Einbau im 3D-Rack. Quelle: Montageanleitung Slot-InCooler (nicht im Register); Webbild https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/Bilder/Angebot/Cooling/slot-in_cooler_743x565.jpg
- **BackCooler Anschlussbild (Q8 S. 19) selbst pruefen** – Werte 50,5/32,5/Ø60/38,5 stammen nur aus Bericht Q27. Quelle: https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Cooling/Backcooler/Bedienungsanleitung_BackCooler_Passiv_DE.pdf
- **InRack DLC Masszeichnung (Q13 S. 16) selbst pruefen** – Positionen 183/307/407 und Anschlussraster stammen nur aus Q27. Quelle: https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Cooling/InRackcooler/SCHAEFER_IT_Systems_Manual_In-Rack-DLC.pdf
- **IVU: Lueftergroesse, Lage Bedienfeld und Stecker** – Frontansicht 3D. Quelle: https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Cooling/IVU/Manual_IVU_DE.pdf; Bild Inside_Ventilation_Unit.png
- **Manifold: Teilung der Abgaenge, Zaehlweise 31/38 (je Rohr oder gesamt), Zuordnung 1500/1800 zu Rackhoehe** – 3D und Konfiguratorregel. Quelle: Hersteller-Datenblatt Manifold; Q1 S. 63
- **ProtectaCool Rack: Masse, Gewicht, Anschluesse** – kein Mass in Q1/Q16. Quelle: Anfrage Hersteller; https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Cooling/ProtectaCool_Rack/SCHAEFER_IT-Systems_Flyer_PROTECTA_COOL_RACK_DE.pdf
- **Kaltwassersatz ohne Freikuehlung: eindeutige Zuordnung der 4 Masssaetze zu 6 Geraeten** – Zuordnung nur C. Quelle: Original-PDF IT_Cooling_DE.pdf S. 71 in voller Aufloesung; https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/IT_Cooling_DE.pdf
- **Fluegeltuer zweifluegelig: vollstaendige Artikelnummern** – Katalog druckt 8-stellig (B6349000). Quelle: SAS-Stammdaten
- **Micro/Mini DC: Breite, Tiefe, Gewicht je Variante** – Web/Broschuere/Konfigurator nennen keine Masse. Quelle: https://www.schaefer-it-systems.de/de/edge-computing/micro-data-center/ ; https://www.schaefer-it-systems.de/de/edge-computing/mini-data-center/
- **Edge Holz und Edge Filiale: Masse und Varianten** – Flyer ohne Masse. Quelle: Q21/Q22, Anfrage Hersteller
- **Filterluefter/Austrittsfilter: Einbauausschnitt und Tiefe Austrittsfilter** – Ausschnitt in Tuer/Wand im 3D. Quelle: https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Cooling/Filterluefter/filterluefter-und-austrittsluefter_pdb201905.pdf
- **Aktivluefter-Modul und Thermostat: Abmessungen, Dachausschnitt** – keine Masse im Katalog. Quelle: Q1 S. 29; Gesamtkatalog https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/IT_Gesamtkatalog_D.pdf
- **Hex-Farbwert RAL 9010 und Farbe Kaltwassersaetze R290** – Farbe fuer 3D. Quelle: Hersteller-Datenblatt Q15
- **Gesamtkatalog 12/2021 (Wand-/Dachkuehlgeraete, NT-Box-Luefter, IS-1-Dach mit Lueftervorbereitung) nicht selbst gelesen** – aeltere Kuehlprodukte nur aus Q27 bekannt. Quelle: produktwissen/quellen/text/it-gesamtkatalog/ ; https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/IT_Gesamtkatalog_D.pdf
