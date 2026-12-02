# SCHÄFER IT-Systems – Racks und Rack-Zubehör (IS-1, PX, NT)

Stand 02.12.2026 · Bereich it-systems · Familie `racks` · maschinenlesbar in `daten.json`, Bilder in `bilder.json`.

Belegklassen: **A** Herstellerangabe/Norm mit Fundstelle, **B** im Herstellerfoto sichtbar, **C** abgeleitet, **D** Annahme. Quellen-Kürzel Q1–Q9, N1 siehe Abschnitt *Quellen*.

## 1. Überblick

SCHÄFER IT-Systems (Betzdorf) baut drei Rack-Familien:

- **IS-1** – modulares Standschranksystem für Server, Netzwerk, Colocation (Rechenzentrum mit 2/3 abschließbaren Abteilen) und IP54-Schutzschrank. Konzept „Standard in Standard“: Komplettschränke plus Baukasten-Zubehör. Bis 47 HE (Projekt 56 HE), Tiefen bis 1.400, Türöffnung 240° freistehend / 180° angereiht, statisch 1.800 kg, Farben RAL 7035 Lichtgrau oder RAL 9005 Tiefschwarz (Q1 S. 14). HE = Höheneinheit = 44,45 mm (N1).
- **PX Rack 2.0** – standardisierter Netzwerk-/Serverschrank, Verkleidung innenliegend, komplett zerlegbar, max. 43 HE, 750 kg, nur RAL 7035, Türen mit 1-Punkt-Verriegelung (Q1 S. 52, Q2 S. 8).
- **NT** – Wandgehäuse und Kleinschränke: NT Box vormontiert (6–21 HE, T400/500/600), Flat-Pack (T500), 3-teilig (500 + 150), Mini Rack 18 HE, Slimline 4/6 HE; alle B 570 (Slimline 245/350), RAL 7035, 3 kg/HE (Slimline 5 kg/HE) (Q1 S. 62–72).

Umfang dieser Auswertung: **176 Produkte** (IS-1 94, PX Rack 2.0 49, NT 33), **388 Zubehör-Einträge** (873 Bestellnummern gesamt), **40 Regeln**, 34 Konstruktionseinträge, 24 Konflikte, 19 offene Punkte.

Die RACK_COOLING_DIGITAL_LIBRARY (Q6) diente als Ausgangsbasis (237 Rack- und 33 NT-Konfigurationen). Sie wurde gegen die Katalogseiten geprüft; Korrekturen: Ebenenabstand Netzwerkrack 600 x 600 = 347 statt 547 (Q3 S. 15), PX-Nummern der 600er-2-Lochwinkel-Zeilen (Q2 S. 13), Höhentabelle aus Q3 S. 12, Lochwinkelanzahl PX (2/4) aus Q1 S. 57.

## 2. Baukasten (Produktaufbau)

**IS-1-Komplettschrank** = Grundrahmen (geschweißt + geschraubt, 1,5 mm, umlaufendes 25-mm-Lochraster) + 2 oder 4 19"-Lochwinkel (2,0 mm, verzinkt) + Tür vorn + Tür/Rückwand hinten + 0 oder 2 Seitenwände (0,75 mm, außen verschraubt) + Dach (2-teilig mit Kabeleinführung bzw. IP54 einteilig) + offener Bodenrahmen oder Bodenblech + ggf. Sockel H100 + 4 Nivellierfüße + Erdungsset (Q1 S. 16–23). Alles ist einzeln als Zubehör bestellbar (Abschnitt 5). Die Bestellnummer beschreibt den Schrank vollständig:

| Stelle | Bedeutung | Werte |
|---|---|---|
| 1–2 | Präfix + Serie | B5 = IS-1 |
| 3 | Schrankart | 0 Server, 1 Schutzschrank IP54, 2 Colo 2-fach, 3 Colo 3-fach, 5 Netzwerk, 6 Netzwerk mit Aktivlüfter |
| 4 | Breite | 6 = 600, 7 = 700, 8 = 800 |
| 5–6 | Höhe (Gestell) | 12, 18, 20, 22 (= 1.200 … 2.200) |
| 7–8 | Tiefe | 06, 08, 09, 10, 12 |
| 9 / 10 | Tür vorne / hinten | 0 ohne, 1 Sichttür, 2 geschlossen, 3 passiv belüftet, 4 Sichttür 2-teilig*, 5 geschlossen 2-teilig, 6 belüftet 2-teilig*, 7 Rückwand (* ab H 2.000) |
| 11 | Seitenwände | 0 ohne, 2 beidseitig |
| 12 | Farbe | 0 RAL 7035, 5 RAL 9005 |

Quelle Q1 S. 15, A. PX nutzt dasselbe Muster mit Präfix B7 (B70 = Server, B75 = Netzwerk); letzte Stelle 2 = 4 Lochwinkel, 1 = 2 Lochwinkel (aus Tabelle Q1 S. 57 abgeleitet, C). NT hat 7-stellige Nummern 73HHTTT (HH = HE, TTT = Tiefe bzw. 650 = 3-teilig), Flat-Pack 74HH500.

## 3. Varianten, Maße, Artikelnummern

### 3.1 IS-1 Maßketten (Q1 S. 15, Q3 S. 12, A)

| Nennmaß | Rahmen außen | Rahmen innen | Stellfußabstand |
|---|---|---|---|
| Breite 300/600/700/800/1000*/1200* | N − 3 | N − 90 | N − 65,5 |
| Tiefe 600/800/900/1000/1200/1400* | N − 3 | N − 90 | N − 65,5 |
| Höhe 1200/1800/2000/2200 (25/38/43/47 HE) | N − 1 (1199/1799/1999/2199) | N − 88 (1112/1712/1912/2112) | – |

Zuschläge: Dach +4,5 (ohne Schrauben) bzw. +10,5 (mit Linsenschrauben), je Seitenwand +4,5, je Tür +6, Stellfüße min. +16; ohne Seitenwand bzw. je Trennwand +3 (Q5 S. 21). * nur auf Anfrage. Beispiel 800 x 2000 x 1000 mit Seitenwänden und Türen: Breite 797 + 9 = 806, Tiefe 997 + 12 = 1.009, Höhe 1.999 + 4,5 = 2.003,5 + Füße ≥ 16 (C).

### 3.2 IS-1 Netzwerkracks (Q1 S. 16/17; Höhe inkl. Sockel H100; Typ 6 = 2 Aktivlüfter im Dach)

| B | H Katalog | T | HE | Ebenenabst. | Tür v/h | SW | RAL 7035 | RAL 9005 |
|---|---|---|---|---|---|---|---|---|
| 600 | 1300 | 600 | 25 | 347 | 1/2 | ja | B55612061220 | B55612061225 |
| 600 | 2100 | 600 | 43 | 347 | 1/2 | ja | B55620061220 | B55620061225 |
| 600 | 2100 | 800 | 43 | 547 | 1/2 | ja | B55620081220 | B55620081225 |
| 600 | 2300 | 800 | 47 | 547 | 1/2 | ja | B55622081220 | B55622081225 |
| 600 | 1300 | 600 | 25 | 347 | 1/2 | – | B55612061200 | B55612061205 |
| 600 | 2100 | 600 | 43 | 347 | 1/2 | – | B55620061200 | B55620061205 |
| 600 | 2100 | 800 | 43 | 547 | 1/2 | – | B55620081200 | B55620081205 |
| 600 | 2300 | 800 | 47 | 547 | 1/2 | – | B55622081200 | B55622081205 |
| 800 | 1300 | 800 | 25 | 547 | 1/2 | ja | B55812081220 | B55812081225 |
| 800 | 2100 | 800 | 43 | 547 | 1/2 | ja | B55820081220 | B55820081225 |
| 800 | 2300 | 800 | 47 | 547 | 1/2 | ja | B55822081220 | B55822081225 |
| 800 | 1300 | 800 | 25 | 547 | 1/2 | – | B55812081200 | B55812081205 |
| 800 | 2100 | 800 | 43 | 547 | 1/2 | – | B55820081200 | B55820081205 |
| 800 | 2300 | 800 | 47 | 547 | 1/2 | – | B55822081200 | B55822081205 |
| 800 | 2100 | 800 | 43 | 547 | 4/5 | ja | B55820084520 | B55820084525 |
| 800 | 2300 | 800 | 47 | 547 | 4/5 | ja | B55822084520 | B55822084525 |
| 800 | 2100 | 800 | 43 | 547 | 4/5 | – | B55820084500 | B55820084505 |
| 800 | 2300 | 800 | 47 | 547 | 4/5 | – | B55822084500 | B55822084505 |
| 600 | 1300 | 600 | 25 | 347 | 1/2 | ja | B56612061220 | B56612061225 |
| 800 | 2100 | 800 | 43 | 547 | 1/2 | ja | B56820081220 | B56820081225 |
| 800 | 2100 | 900 | 43 | 647 | 1/2 | ja | B56820091220 | B56820091225 |
| 800 | 2100 | 1000 | 43 | 747 | 1/2 | ja | B56820101220 | B56820101225 |
| 800 | 2100 | 1200 | 43 | 747 | 1/2 | ja | B56820121220 | B56820121225 |
| 800 | 2100 | 800 | 43 | 547 | 4/5 | ja | B56820084520 | B56820084525 |
| 800 | 2100 | 1000 | 43 | 747 | 4/5 | ja | B56820104520 | B56820104525 |
| 800 | 2100 | 1200 | 43 | 747 | 4/5 | ja | B56820124520 | B56820124525 |

### 3.3 IS-1 Serverracks (Q1 S. 18/19; Türen beidseitig Wabe 81 %, kein Sockel)

| B | H Katalog | T | HE | Ebenenabst. | Tür v/h | SW | RAL 7035 | RAL 9005 |
|---|---|---|---|---|---|---|---|---|
| 600 | 1200 | 900 | 25 | 647 | 3/3 | ja | B50612093320 | B50612093325 |
| 600 | 2000 | 900 | 43 | 647 | 3/3 | ja | B50621093320 | B50621093325 |
| 600 | 1200 | 1000 | 25 | 747 | 3/3 | ja | B50612103320 | B50612103325 |
| 600 | 2000 | 1000 | 43 | 747 | 3/3 | ja | B50620103320 | B50620103325 |
| 600 | 2200 | 1000 | 47 | 747 | 3/3 | ja | B50622103320 | B50622103325 |
| 600 | 2000 | 1200 | 43 | 747 | 3/3 | ja | B50620123320 | B50620123325 |
| 600 | 2200 | 1200 | 47 | 747 | 3/3 | ja | B50622123320 | B50622123325 |
| 600 | 1200 | 900 | 25 | 647 | 3/3 | – | B50612093300 | B50612093305 |
| 600 | 2000 | 900 | 43 | 647 | 3/3 | – | B50621093300 | B50621093305 |
| 600 | 1200 | 1000 | 25 | 747 | 3/3 | – | B50612103300 | B50612103305 |
| 600 | 2000 | 1000 | 43 | 747 | 3/3 | – | B50620103300 | B50620103305 |
| 600 | 2200 | 1000 | 47 | 747 | 3/3 | – | B50622103300 | B50622103305 |
| 600 | 2000 | 1200 | 43 | 747 | 3/3 | – | B50620123300 | B50620123305 |
| 600 | 2200 | 1200 | 47 | 747 | 3/3 | – | B50622123300 | B50622123305 |
| 700 | 2000 | 1000 | 43 | 747 | 3/3 | ja | B50720103320 | B50720103325 |
| 700 | 2000 | 1200 | 43 | 747 | 3/3 | ja | B50720123320 | B50720123325 |
| 700 | 2200 | 1000 | 47 | 747 | 3/3 | ja | B50722103320 | B50722103325 |
| 700 | 2200 | 1200 | 47 | 747 | 3/3 | ja | B50722123320 | B50722123325 |
| 700 | 2000 | 1000 | 43 | 747 | 3/3 | – | B50720103300 | B50720103305 |
| 700 | 2000 | 1200 | 43 | 747 | 3/3 | – | B50720123300 | B50720123305 |
| 700 | 2200 | 1000 | 47 | 747 | 3/3 | – | B50722103300 | B50722103305 |
| 700 | 2200 | 1200 | 47 | 747 | 3/3 | – | B50722123300 | B50722123305 |
| 800 | 1200 | 900 | 25 | 647 | 3/3 | ja | B50812093320 | B50812093325 |
| 800 | 2000 | 900 | 43 | 647 | 3/3 | ja | B50821093320 | B50821093325 |
| 800 | 2200 | 900 | 47 | 647 | 3/3 | ja | B50822093320 | B50822093325 |
| 800 | 1200 | 1000 | 25 | 747 | 3/3 | ja | B50812103320 | B50812103325 |
| 800 | 2000 | 1000 | 43 | 747 | 3/3 | ja | B50820103320 | B50820103325 |
| 800 | 2200 | 1000 | 47 | 747 | 3/3 | ja | B50822103320 | B50822103325 |
| 800 | 2000 | 1200 | 43 | 747 | 3/3 | ja | B50820123320 | B50820123325 |
| 800 | 2200 | 1200 | 47 | 747 | 3/3 | ja | B50822123320 | B50822123325 |
| 800 | 1200 | 900 | 25 | 647 | 3/3 | – | B50812093300 | B50812093305 |
| 800 | 2000 | 900 | 43 | 647 | 3/3 | – | B50821093300 | B50821093305 |
| 800 | 2200 | 900 | 47 | 647 | 3/3 | – | B50822093300 | B50822093305 |
| 800 | 1200 | 1000 | 25 | 747 | 3/3 | – | B50812103300 | B50812103305 |
| 800 | 2000 | 1000 | 43 | 747 | 3/3 | – | B50820103300 | B50820103305 |
| 800 | 2200 | 1000 | 47 | 747 | 3/3 | – | B50822103300 | B50822103305 |
| 800 | 2000 | 1200 | 43 | 747 | 3/3 | – | B50820123300 | B50820123305 |
| 800 | 2200 | 1200 | 47 | 747 | 3/3 | – | B50822123300 | B50822123305 |
| 800 | 2000 | 1000 | 43 | 747 | 6/6 | ja | B50820106620 | B50820106625 |
| 800 | 2200 | 1000 | 47 | 747 | 6/6 | ja | B50822106620 | B50822106625 |
| 800 | 2000 | 1200 | 43 | 747 | 6/6 | ja | B50820126620 | B50820126625 |
| 800 | 2200 | 1200 | 47 | 747 | 6/6 | ja | B50822126620 | B50822126625 |
| 800 | 2000 | 1000 | 43 | 747 | 6/6 | – | B50820106600 | B50820106605 |
| 800 | 2200 | 1000 | 47 | 747 | 6/6 | – | B50822106600 | B50822106605 |
| 800 | 2000 | 1200 | 43 | 747 | 6/6 | – | B50820126600 | B50820126605 |
| 800 | 2200 | 1200 | 47 | 747 | 6/6 | – | B50822126600 | B50822126605 |

### 3.4 IS-1 Colocationracks (Q1 S. 20/21; 25 kg/HE; je Abteil Tür vorn+hinten belüftet, 2-Punkt)

| B | H | T | Abteile | HE/Abteil | Rahmenabst. vorne | Ebenenabst. | RAL 7035 | RAL 9005 |
|---|---|---|---|---|---|---|---|---|
| 600 | 2000 | 1000 | 2 | 20 | 112 | 747 | B52620103320 | B52620103325 |
| 600 | 2200 | 1000 | 2 | 22 | 112 | 747 | B52622103320 | B52622103325 |
| 600 | 2000 | 1200 | 2 | 20 | 162 | 747 | B52620123320 | B52620123325 |
| 600 | 2200 | 1200 | 2 | 22 | 162 | 747 | B52622123320 | B52622123325 |
| 800 | 2000 | 1000 | 2 | 21 | 112 | 747 | B52820103320 | B52820103325 |
| 800 | 2200 | 1000 | 2 | 23 | 112 | 747 | B52822103320 | B52822103325 |
| 800 | 2000 | 1200 | 2 | 21 | 112 | 747 | B52820123320 | B52820123325 |
| 800 | 2200 | 1200 | 2 | 23 | 112 | 747 | B52822123320 | B52822123325 |
| 600 | 2000 | 1000 | 3 | 13 | 112 | 747 | B53620103320 | B53620103325 |
| 600 | 2200 | 1000 | 3 | 14 | 112 | 747 | B53622103320 | B53622103325 |
| 600 | 2000 | 1200 | 3 | 13 | 162 | 747 | B53620123320 | B53620123325 |
| 600 | 2200 | 1200 | 3 | 14 | 162 | 747 | B53622123320 | B53622123325 |
| 800 | 2000 | 1000 | 3 | 13 | 112 | 747 | B53820103320 | B53820103325 |
| 800 | 2200 | 1000 | 3 | 15 | 112 | 747 | B53822103320 | B53822103325 |
| 800 | 2000 | 1200 | 3 | 13 | 112 | 747 | B53820123320 | B53820123325 |
| 800 | 2200 | 1200 | 3 | 15 | 112 | 747 | B53822123320 | B53822123325 |

### 3.5 IS-1 Schutzschränke IP54 (Q1 S. 22/23; Höhe inkl. geschlossenem Sockel H100)

| B | H Katalog | T | HE | Ebenenabst. | Tür v/h | SW | RAL 7035 | RAL 9005 |
|---|---|---|---|---|---|---|---|---|
| 600 | 1300 | 1000 | 25 | 747 | 1/2 | ja | B51612101220 | B51612101225 |
| 600 | 2100 | 1000 | 43 | 747 | 1/2 | ja | B51620101220 | B51620101225 |
| 800 | 1300 | 800 | 25 | 547 | 1/2 | ja | B51812081220 | B51812081225 |
| 800 | 2100 | 800 | 43 | 547 | 1/2 | ja | B51820081220 | B51820081225 |
| 800 | 2100 | 900 | 43 | 647 | 1/2 | ja | B51820091220 | B51820091225 |
| 800 | 2100 | 1000 | 43 | 747 | 1/2 | ja | B51820101220 | B51820101225 |

Zu jedem IS-1-Produkt stehen in `daten.json` zusätzlich Rahmen außen/innen, Stellfußabstand, Sockelhöhe und abgeleitete Gesamtmaße.

### 3.6 PX Rack 2.0 (Q1 S. 54–59; Tür 1 = Glas, 3 = belüftet Rv 3,8-4,5; hinten 2 geschlossen, 4 geschlossen 2-flügelig, 6 belüftet 2-flügelig, 7 Rückwand)

| B | H (gesamt) | T | HE | Lochw. | Ebenenabst. | Tür v/h | SW | Lüfter max | Bestell-Nr. |
|---|---|---|---|---|---|---|---|---|---|
| 600 | 1200 (1210) | 600 | 25 | 4 | 347 | 1/2 | ja | 4 | B75612061222 |
| 600 | 1200 (1210) | 800 | 25 | 4 | 547 | 1/2 | ja | 6 | B75612081222 |
| 600 | 1200 (1210) | 1000 | 25 | 4 | 747 | 1/2 | ja | 6 | B75612101222 |
| 800 | 1200 (1210) | 600 | 25 | 4 | 347 | 1/2 | ja | 4 | B75812061222 |
| 800 | 1200 (1210) | 800 | 25 | 4 | 547 | 1/2 | ja | 6 | B75812081222 |
| 800 | 1200 (1210) | 1000 | 25 | 4 | 747 | 1/2 | ja | 6 | B75812101222 |
| 600 | 1600 (1610) | 800 | 34 | 4 | 547 | 1/2 | ja | 4 | B75616081222 |
| 800 | 1600 (1610) | 800 | 34 | 4 | 547 | 1/2 | ja | 6 | B75816081222 |
| 600 | 2000 (2010) | 600 | 43 | 4 | 347 | 1/2 | ja | 4 | B75620061222 |
| 600 | 2000 (2010) | 800 | 43 | 4 | 547 | 1/2 | ja | 6 | B75620081222 |
| 600 | 2000 (2010) | 1000 | 43 | 4 | 747 | 1/2 | ja | 6 | B75620101222 |
| 800 | 2000 (2010) | 600 | 43 | 4 | 347 | 1/2 | ja | 4 | B75820061222 |
| 800 | 2000 (2010) | 800 | 43 | 4 | 547 | 1/2 | ja | 6 | B75820081222 |
| 800 | 2000 (2010) | 800 | 43 | 4 | 547 | 1/2 | – | 6 | B75820081202 |
| 800 | 2000 (2010) | 1000 | 43 | 4 | 747 | 1/2 | ja | 6 | B75820101222 |
| 800 | 2000 (2010) | 1000 | 43 | 4 | 747 | 1/2 | – | 6 | B75820101202 |
| 800 | 2000 (2010) | 800 | 43 | 4 | 547 | 1/4 | ja | 6 | B75820081422 |
| 800 | 2000 (2010) | 800 | 43 | 4 | 547 | 1/4 | – | 6 | B75820081402 |
| 800 | 2000 (2010) | 1000 | 43 | 4 | 547 | 1/4 | ja | 6 | B75820101422 |
| 800 | 2000 (2010) | 1000 | 43 | 4 | 547 | 1/4 | – | 6 | B75820101402 |
| 600 | 1200 (1210) | 600 | 25 | 4 | 347 | 1/7 | ja | 4 | B75612061722 |
| 600 | 1200 (1210) | 800 | 25 | 4 | 547 | 1/7 | ja | 6 | B75612081722 |
| 800 | 1200 (1210) | 600 | 25 | 4 | 347 | 1/7 | ja | 4 | B75812061722 |
| 800 | 1200 (1210) | 800 | 25 | 4 | 547 | 1/7 | ja | 6 | B75812081722 |
| 600 | 2000 (2010) | 600 | 43 | 4 | 347 | 1/7 | ja | 4 | B75620061722 |
| 600 | 2000 (2010) | 800 | 43 | 4 | 547 | 1/7 | ja | 6 | B75620081722 |
| 800 | 2000 (2010) | 600 | 43 | 4 | 347 | 1/7 | ja | 4 | B75820061722 |
| 800 | 2000 (2010) | 800 | 43 | 4 | 547 | 1/7 | ja | 6 | B75820081722 |
| 600 | 1200 (1210) | 600 | 25 | 2 | – | 1/7 | ja | 4 | B75612061721 |
| 600 | 1200 (1210) | 800 | 25 | 2 | – | 1/7 | ja | 6 | B75612081721 |
| 800 | 1200 (1210) | 600 | 25 | 2 | – | 1/7 | ja | 4 | B75812061721 |
| 800 | 1200 (1210) | 800 | 25 | 2 | – | 1/7 | ja | 6 | B75812081721 |
| 600 | 2000 (2010) | 600 | 43 | 2 | – | 1/7 | ja | 4 | B75620061721 |
| 600 | 2000 (2010) | 800 | 43 | 2 | – | 1/7 | ja | 6 | B75620081721 |
| 800 | 2000 (2010) | 600 | 43 | 2 | – | 1/7 | ja | 4 | B75820061721 |
| 800 | 2000 (2010) | 800 | 43 | 2 | – | 1/7 | ja | 6 | B75820081721 |
| 600 | 1200 (1210) | 1000 | 25 | 4 | 747 | 3/3 | ja |  | B70612103322 |
| 600 | 2000 (2010) | 1000 | 43 | 4 | 747 | 3/3 | ja |  | B70620103322 |
| 600 | 2000 (2010) | 1000 | 43 | 4 | 747 | 3/3 | – |  | B70620103302 |
| 800 | 1200 (1210) | 1000 | 25 | 4 | 747 | 3/3 | ja |  | B70812103322 |
| 800 | 2000 (2010) | 800 | 43 | 4 | 747 | 3/3 | ja |  | B70820083322 |
| 800 | 2000 (2010) | 1000 | 43 | 4 | 747 | 3/3 | ja |  | B70820103322 |
| 800 | 2000 (2010) | 1000 | 43 | 4 | 747 | 3/3 | – |  | B70820103302 |
| 800 | 2000 (2010) | 1200 | 43 | 4 | 747 | 3/3 | ja |  | B70820123322 |
| 800 | 2000 (2010) | 1200 | 43 | 4 | 747 | 3/3 | – |  | B70820123302 |
| 800 | 2000 (2010) | 1000 | 43 | 4 | 747 | 3/6 | ja |  | B70820103622 |
| 800 | 2000 (2010) | 1000 | 43 | 4 | 747 | 3/6 | – |  | B70820103602 |
| 800 | 2000 (2010) | 1200 | 43 | 4 | 747 | 3/6 | ja |  | B70820123622 |
| 800 | 2000 (2010) | 1200 | 43 | 4 | 747 | 3/6 | – |  | B70820123602 |

PX-Maße aus der Maßzeichnung (Q1 S. 53, A): Gesamthöhe 1.210/1.610/2.010, nutzbare Einbaubreite 491 (B600) / 691 (B800), nutzbare Einbauhöhe 1.112,5/1.512,5/1.912,5, Stellfußabstand Breite − 37,5 und Tiefe − 37,5, seitliche Kabeleinführung LB 400 (T600) bzw. 600 (nur B800). Rahmenabstand vorne 115 mm.

### 3.7 NT Box, Mini Rack, Slimline (Q1 S. 66–72)

| Typ | HE | B | H | T | nutzb. Tiefe | Bestell-Nr. |
|---|---|---|---|---|---|---|
| NT Box vormontiert | 6 | 570 | 350 | 400 | 345 | 7306400 |
| NT Box vormontiert | 9 | 570 | 475 | 400 | 345 | 7309400 |
| NT Box vormontiert | 12 | 570 | 625 | 400 | 345 | 7312400 |
| NT Box vormontiert | 15 | 570 | 750 | 400 | 345 | 7315400 |
| NT Box vormontiert | 18 | 570 | 875 | 400 | 345 | 7318400 |
| NT Box vormontiert | 21 | 570 | 1025 | 400 | 345 | 7321400 |
| NT Box vormontiert | 6 | 570 | 350 | 500 | 445 | 7306500 |
| NT Box vormontiert | 9 | 570 | 475 | 500 | 445 | 7309500 |
| NT Box vormontiert | 12 | 570 | 625 | 500 | 445 | 7312500 |
| NT Box vormontiert | 15 | 570 | 750 | 500 | 445 | 7315500 |
| NT Box vormontiert | 18 | 570 | 875 | 500 | 445 | 7318500 |
| NT Box vormontiert | 21 | 570 | 1025 | 500 | 445 | 7321500 |
| NT Box vormontiert | 6 | 570 | 350 | 600 | 545 | 7306600 |
| NT Box vormontiert | 9 | 570 | 475 | 600 | 545 | 7309600 |
| NT Box vormontiert | 12 | 570 | 625 | 600 | 545 | 7312600 |
| NT Box vormontiert | 15 | 570 | 750 | 600 | 545 | 7315600 |
| NT Box vormontiert | 18 | 570 | 875 | 600 | 545 | 7318600 |
| NT Box vormontiert | 21 | 570 | 1025 | 600 | 545 | 7321600 |
| NT Box Flat-Pack (zerlegt verpackt) | 6 | 570 | 350 | 500 | 445 | 7406500 |
| NT Box Flat-Pack (zerlegt verpackt) | 9 | 570 | 475 | 500 | 445 | 7409500 |
| NT Box Flat-Pack (zerlegt verpackt) | 12 | 570 | 625 | 500 | 445 | 7412500 |
| NT Box Flat-Pack (zerlegt verpackt) | 15 | 570 | 750 | 500 | 445 | 7415500 |
| NT Box Flat-Pack (zerlegt verpackt) | 18 | 570 | 875 | 500 | 445 | 7418500 |
| NT Box Flat-Pack (zerlegt verpackt) | 21 | 570 | 1025 | 500 | 445 | 7421500 |
| NT Box 3-teilig (schwenkbares Mittelteil 500 + Wandteil 150) | 6 | 570 | 350 | 650 | 445 | 7306650 |
| NT Box 3-teilig (schwenkbares Mittelteil 500 + Wandteil 150) | 9 | 570 | 475 | 650 | 445 | 7309650 |
| NT Box 3-teilig (schwenkbares Mittelteil 500 + Wandteil 150) | 12 | 570 | 625 | 650 | 445 | 7312650 |
| NT Box 3-teilig (schwenkbares Mittelteil 500 + Wandteil 150) | 15 | 570 | 750 | 650 | 445 | 7315650 |
| NT Box 3-teilig (schwenkbares Mittelteil 500 + Wandteil 150) | 18 | 570 | 875 | 650 | 445 | 7318650 |
| NT Mini Rack 18 HE | 18 | 570 | 910 | 600 | 545 | 7318680 |
| NT Mini Rack 18 HE | 18 | 570 | 910 | 600 | 545 | 7318690 |
| NT Box Slimline | 4 | 245 | 600 | 600 | 480 | 7317000 |
| NT Box Slimline | 6 | 350 | 600 | 600 | 480 | 7318000 |

Slimline: Tabelle Q1 S. 72 nennt „Tiefe 600, Höhe 600, Breite 245/350“; Q2 S. 23 nennt „Nutzbare Höhe 4 HE (245) / 6 HE (350)“ und Außenmaß B x T 600 x 600 – die 245/350 sind also wohl der Wandaufbau (Konflikt, offen).

### 3.8 Farben

| Schlüssel | RAL | Bedeutung | Beleg |
|---|---|---|---|
| 0 | 7035 | IS-1 Lichtgrau RAL 7035 (letzte Stelle der Bestellnummer) | Q1 S. 15 Nomenklatur Pos. 12, A |
| 5 | 9005 | IS-1 Tiefschwarz RAL 9005 | Q1 S. 15 Nomenklatur Pos. 12, A |
| PX-7035 | 7035 | PX Rack nur RAL 7035 Lichtgrau (glatt) | Q2 S. 8, Q1 S. 60/61, A |
| NT-7035 | 7035 | NT Box/Mini Rack/Slimline nur RAL 7035; Lochwinkel verzinkt | Q1 S. 64/65/70/72, A |
| innen-verzinkt |  | Innenausbau (Lochwinkel, Einbausätze, Träger) galvanisch verzinkt, nicht lackiert | Q1 S. 16/18/29, A |

## 4. Ausstattung der Komplettschränke (Kurzfassung)

- **Netzwerk IS-1**: Glastür (ESG 3 mm) vorn, geschlossene Tür hinten (ein- oder zweiteilig), 2 Seitenwände optional, Dach 2-teilig, offener Bodenrahmen, Sockel H100 passiv belüftet (bei 47 HE lose), 4 Nivellierfüße lose, Erdungsset. Typ 6 zusätzlich 2 Aktivlüfter im Dach (Q1 S. 17).
- **Server IS-1**: Türen vorn und hinten passiv belüftet (Hexagonallochung SW 6-6.7, 81 % frei), Dach 2-teilig, offener Bodenrahmen, kein Sockel (Q1 S. 18/19).
- **Colocation IS-1**: je Abteil 4 Lochwinkel, Front- und Rücktür belüftet mit 2-Punkt-Verriegelung (vorbereitet für DIN-Profilhalbzylinder), Trennböden, Kabelkanäle mit Trennsteg, seitliche Luftschottung, Seitenwände zweiteilig; B600 Dach geschlossen und Kabel nur von unten (Q1 S. 20/21).
- **IP54 IS-1**: Glastür vorn, geschlossene Tür hinten, Dach einteilig geschlossen, Bodenblech, Sockel H100 geschlossen (Q1 S. 23).
- **PX**: Glastür bzw. belüftete Tür innenliegend, Rücktür/Rückwand, Seitenwände innenliegend verschraubt (optional), Dach mit Bürstenleiste hinten und Vorlaserung für 6 Lüfter, Boden mit Kabeleinführung, 4 Nivellierfüße, zentraler Erdungspunkt (Q1 S. 55–59).
- **NT Box**: Korpus mit 2 Bürstenleisten, Glastür mit Schloss, 2 Seitenwände belüftet, 2 Lochwinkel vorn, Erdungssatz; 3-teilig zusätzlich Wandteil mit Doppelbartschloss; Mini Rack mit Stellfüßen, Tür Glas oder perforiert; Slimline mit abnehmbarer Winkeltür hinten (Q1 S. 65–72).

## 5. Zubehör

Alle 388 Einträge mit Bestellnummern, Maßen und Belegen stehen in `daten.json → zubehoer`. Übersicht je Kategorie:

### Dach (28)

| Name | Bestell-Nr. | passt zu | Beleg |
|---|---|---|---|
| IS-1 Dach geschlossen IP54, einteilig, 1,5 mm | 506705010 / 506705060 | IS-1 B600 T600 | Q1 S. 24, A |
| IS-1 Dach geschlossen IP54, einteilig, 1,5 mm | 506706010 / 506706060 | IS-1 B600 T800 | Q1 S. 24, A |
| IS-1 Dach geschlossen IP54, einteilig, 1,5 mm | 506720010 / 506720060 | IS-1 B600 T900 | Q1 S. 24, A |
| IS-1 Dach geschlossen IP54, einteilig, 1,5 mm | 506730010 / 506730060 | IS-1 B600 T1000 | Q1 S. 24, A |
| IS-1 Dach geschlossen IP54, einteilig, 1,5 mm | 506740010 / 506740090 | IS-1 B600 T1200 | Q1 S. 24, A |
| IS-1 Dach geschlossen IP54, einteilig, 1,5 mm | 506520120 / 506520150 | IS-1 B700 T1000 | Q1 S. 24, A |
| IS-1 Dach geschlossen IP54, einteilig, 1,5 mm | 506521120 / 506521150 | IS-1 B700 T1200 | Q1 S. 24, A |
| IS-1 Dach geschlossen IP54, einteilig, 1,5 mm | 506905010 / 506905050 | IS-1 B800 T600 | Q1 S. 24, A |
| IS-1 Dach geschlossen IP54, einteilig, 1,5 mm | 506915010 / 506951050 | IS-1 B800 T800 | Q1 S. 24, A |
| IS-1 Dach geschlossen IP54, einteilig, 1,5 mm | 506920010 / 506920060 | IS-1 B800 T900 | Q1 S. 24, A |
| IS-1 Dach geschlossen IP54, einteilig, 1,5 mm | 506930010 / 506930050 | IS-1 B800 T1000 | Q1 S. 24, A |
| IS-1 Dach geschlossen IP54, einteilig, 1,5 mm | 506940010 / 506940050 | IS-1 B800 T1200 | Q1 S. 24, A |
| Distanzbolzen für Dach IP54 (passive Belüftung; reduziert auf IP10), VE 4 | 506715000 | IS-1 Dach IP54 | Q1 S. 24, A |
| IS-1 Dach 2-teilig IP20 mit Kabeleinführung hinten (Bürstenleisten) und Lüftervorbereitung (max. 6, bei T600 max. 4), seitliche Kabeleinführung ab B700 | 506705020 / 506705080 | IS-1 B600 T600 | Q1 S. 24, A |
| IS-1 Dach 2-teilig IP20 mit Kabeleinführung hinten (Bürstenleisten) und Lüftervorbereitung (max. 6, bei T600 max. 4), seitliche Kabeleinführung ab B700 | 506715020 / 506715060 | IS-1 B600 T800 | Q1 S. 24, A |
| IS-1 Dach 2-teilig IP20 mit Kabeleinführung hinten (Bürstenleisten) und Lüftervorbereitung (max. 6, bei T600 max. 4), seitliche Kabeleinführung ab B700 | 506720020 / 506720080 | IS-1 B600 T900 | Q1 S. 24, A |
| IS-1 Dach 2-teilig IP20 mit Kabeleinführung hinten (Bürstenleisten) und Lüftervorbereitung (max. 6, bei T600 max. 4), seitliche Kabeleinführung ab B700 | 506720120 / 506721120 | IS-1 B600 T1000 | Q1 S. 24, A |
| IS-1 Dach 2-teilig IP20 mit Kabeleinführung hinten (Bürstenleisten) und Lüftervorbereitung (max. 6, bei T600 max. 4), seitliche Kabeleinführung ab B700 | 506720250 / 506720260 | IS-1 B600 T1200 | Q1 S. 24, A |
| IS-1 Dach 2-teilig IP20 mit Kabeleinführung hinten (Bürstenleisten) und Lüftervorbereitung (max. 6, bei T600 max. 4), seitliche Kabeleinführung ab B700 | 506522120 / 506522150 | IS-1 B700 T1000 | Q1 S. 24, A |
| IS-1 Dach 2-teilig IP20 mit Kabeleinführung hinten (Bürstenleisten) und Lüftervorbereitung (max. 6, bei T600 max. 4), seitliche Kabeleinführung ab B700 | 506523120 / 506523150 | IS-1 B700 T1200 | Q1 S. 24, A |
| IS-1 Dach 2-teilig IP20 mit Kabeleinführung hinten (Bürstenleisten) und Lüftervorbereitung (max. 6, bei T600 max. 4), seitliche Kabeleinführung ab B700 | 506905030 / 506905060 | IS-1 B800 T600 | Q1 S. 24, A |
| IS-1 Dach 2-teilig IP20 mit Kabeleinführung hinten (Bürstenleisten) und Lüftervorbereitung (max. 6, bei T600 max. 4), seitliche Kabeleinführung ab B700 | 506915030 / 506915060 | IS-1 B800 T800 | Q1 S. 24, A |
| IS-1 Dach 2-teilig IP20 mit Kabeleinführung hinten (Bürstenleisten) und Lüftervorbereitung (max. 6, bei T600 max. 4), seitliche Kabeleinführung ab B700 | 506920030 / 506920080 | IS-1 B800 T900 | Q1 S. 24, A |
| IS-1 Dach 2-teilig IP20 mit Kabeleinführung hinten (Bürstenleisten) und Lüftervorbereitung (max. 6, bei T600 max. 4), seitliche Kabeleinführung ab B700 | 506920120 / 557006102 | IS-1 B800 T1000 | Q1 S. 24, A |
| IS-1 Dach 2-teilig IP20 mit Kabeleinführung hinten (Bürstenleisten) und Lüftervorbereitung (max. 6, bei T600 max. 4), seitliche Kabeleinführung ab B700 | 506920220 / 506920250 | IS-1 B800 T1200 | Q1 S. 24, A |
| Bürstenleisten für Dach, VE 2 – Schrankbreite 600 / Schranktiefe 800 (Tabellenzeile '600 800') | 507713100 | IS-1 Dach 2-teilig | Q1 S. 24, A (Zuordnung der Tabellenspalten unklar, s. offen) |
| Bürstenleisten für Dach, VE 2 – Zeile '700 –' | 507713300 | IS-1 Dach 2-teilig | Q1 S. 24, A (Zuordnung der Tabellenspalten unklar, s. offen) |
| Bürstenleisten für Dach, VE 2 – Zeile '800 900–1.200' | 507713200 | IS-1 Dach 2-teilig | Q1 S. 24, A (Zuordnung der Tabellenspalten unklar, s. offen) |

### Tür (47)

| Name | Bestell-Nr. | passt zu | Beleg |
|---|---|---|---|
| IS-1 Tür geschlossen, Stahlblech 1,5 mm, 1-teilig, Schwenkhebelgriff, PHZ 30/10 (DIN 18252/EN 1303), EK333, 4-Punkt-Verriegelung | 506985000 / 506985050 | IS-1 B600 H1200 (vorne oder hinten) | Q1 S. 25, A |
| IS-1 Tür geschlossen, Stahlblech 1,5 mm, 1-teilig, Schwenkhebelgriff, PHZ 30/10 (DIN 18252/EN 1303), EK333, 4-Punkt-Verriegelung | 506988000 / 506988050 | IS-1 B600 H2000 (vorne oder hinten) | Q1 S. 25, A |
| IS-1 Tür geschlossen, Stahlblech 1,5 mm, 1-teilig, Schwenkhebelgriff, PHZ 30/10 (DIN 18252/EN 1303), EK333, 4-Punkt-Verriegelung | 506936500 / 506936550 | IS-1 B600 H2200 (vorne oder hinten) | Q1 S. 25, A |
| IS-1 Tür geschlossen, Stahlblech 1,5 mm, 1-teilig, Schwenkhebelgriff, PHZ 30/10 (DIN 18252/EN 1303), EK333, 4-Punkt-Verriegelung | 506588000 / 506588050 | IS-1 B700 H2000 (vorne oder hinten) | Q1 S. 25, A |
| IS-1 Tür geschlossen, Stahlblech 1,5 mm, 1-teilig, Schwenkhebelgriff, PHZ 30/10 (DIN 18252/EN 1303), EK333, 4-Punkt-Verriegelung | 506537000 / 506537050 | IS-1 B700 H2200 (vorne oder hinten) | Q1 S. 25, A |
| IS-1 Tür geschlossen, Stahlblech 1,5 mm, 1-teilig, Schwenkhebelgriff, PHZ 30/10 (DIN 18252/EN 1303), EK333, 4-Punkt-Verriegelung | 506985500 / 506985550 | IS-1 B800 H1200 (vorne oder hinten) | Q1 S. 25, A |
| IS-1 Tür geschlossen, Stahlblech 1,5 mm, 1-teilig, Schwenkhebelgriff, PHZ 30/10 (DIN 18252/EN 1303), EK333, 4-Punkt-Verriegelung | 506988500 / 506988550 | IS-1 B800 H2000 (vorne oder hinten) | Q1 S. 25, A |
| IS-1 Tür geschlossen, Stahlblech 1,5 mm, 1-teilig, Schwenkhebelgriff, PHZ 30/10 (DIN 18252/EN 1303), EK333, 4-Punkt-Verriegelung | 506937000 / 506937050 | IS-1 B800 H2200 (vorne oder hinten) | Q1 S. 25, A |
| IS-1 Tür geschlossen, Stahlblech 1,5 mm, 2-teilig, Schwenkhebelgriff, PHZ 30/10 (DIN 18252/EN 1303), EK333, 4-Punkt-Verriegelung | 506955000 / 506955050 | IS-1 B800 H1200 (vorne oder hinten) | Q1 S. 25, A |
| IS-1 Tür geschlossen, Stahlblech 1,5 mm, 2-teilig, Schwenkhebelgriff, PHZ 30/10 (DIN 18252/EN 1303), EK333, 4-Punkt-Verriegelung | 506958000 / 506958050 | IS-1 B800 H2000 (vorne oder hinten) | Q1 S. 25, A |
| IS-1 Tür geschlossen, Stahlblech 1,5 mm, 2-teilig, Schwenkhebelgriff, PHZ 30/10 (DIN 18252/EN 1303), EK333, 4-Punkt-Verriegelung | 506959000 / 506959050 | IS-1 B800 H2200 (vorne oder hinten) | Q1 S. 25, A |
| IS-1 Sichttür, Rahmen 1,5 mm mit ESG 3 mm, 1-teilig, Schwenkhebelgriff, PHZ 30/10 (DIN 18252/EN 1303), EK333, 4-Punkt-Verriegelung | 506980500 / 506980550 | IS-1 B600 H1200 (vorne oder hinten) | Q1 S. 25, A |
| IS-1 Sichttür, Rahmen 1,5 mm mit ESG 3 mm, 1-teilig, Schwenkhebelgriff, PHZ 30/10 (DIN 18252/EN 1303), EK333, 4-Punkt-Verriegelung | 506983500 / 506983550 | IS-1 B600 H2000 (vorne oder hinten) | Q1 S. 25, A |
| IS-1 Sichttür, Rahmen 1,5 mm mit ESG 3 mm, 1-teilig, Schwenkhebelgriff, PHZ 30/10 (DIN 18252/EN 1303), EK333, 4-Punkt-Verriegelung | 506935500 / 506935550 | IS-1 B600 H2200 (vorne oder hinten) | Q1 S. 25, A |
| IS-1 Sichttür, Rahmen 1,5 mm mit ESG 3 mm, 1-teilig, Schwenkhebelgriff, PHZ 30/10 (DIN 18252/EN 1303), EK333, 4-Punkt-Verriegelung | 506583500 / 506583550 | IS-1 B700 H2000 (vorne oder hinten) | Q1 S. 25, A |
| IS-1 Sichttür, Rahmen 1,5 mm mit ESG 3 mm, 1-teilig, Schwenkhebelgriff, PHZ 30/10 (DIN 18252/EN 1303), EK333, 4-Punkt-Verriegelung | 506535500 / 506535550 | IS-1 B700 H2200 (vorne oder hinten) | Q1 S. 25, A |
| IS-1 Sichttür, Rahmen 1,5 mm mit ESG 3 mm, 1-teilig, Schwenkhebelgriff, PHZ 30/10 (DIN 18252/EN 1303), EK333, 4-Punkt-Verriegelung | 506981000 / 506981050 | IS-1 B800 H1200 (vorne oder hinten) | Q1 S. 25, A |
| IS-1 Sichttür, Rahmen 1,5 mm mit ESG 3 mm, 1-teilig, Schwenkhebelgriff, PHZ 30/10 (DIN 18252/EN 1303), EK333, 4-Punkt-Verriegelung | 506984000 / 506984050 | IS-1 B800 H2000 (vorne oder hinten) | Q1 S. 25, A |
| IS-1 Sichttür, Rahmen 1,5 mm mit ESG 3 mm, 1-teilig, Schwenkhebelgriff, PHZ 30/10 (DIN 18252/EN 1303), EK333, 4-Punkt-Verriegelung | 506936000 / 506936050 | IS-1 B800 H2200 (vorne oder hinten) | Q1 S. 25, A |
| IS-1 Sichttür, Rahmen 1,5 mm mit ESG 3 mm, 2-teilig, Schwenkhebelgriff, PHZ 30/10 (DIN 18252/EN 1303), EK333, 4-Punkt-Verriegelung | 506958500 / 506958550 | IS-1 B800 H2000 (vorne oder hinten) | Q1 S. 25, A |
| IS-1 Sichttür, Rahmen 1,5 mm mit ESG 3 mm, 2-teilig, Schwenkhebelgriff, PHZ 30/10 (DIN 18252/EN 1303), EK333, 4-Punkt-Verriegelung | 506956000 / 506956070 | IS-1 B800 H2200 (vorne oder hinten) | Q1 S. 25, A |
| IS-1 Tür passiv belüftet, Wabenlochung 81 % frei, 1-teilig, Schwenkhebelgriff, PHZ 30/10 (DIN 18252/EN 1303), EK333, 4-Punkt-Verriegelung | 506989000 / 506989050 | IS-1 B600 H1200 (vorne oder hinten) | Q1 S. 25, A |
| IS-1 Tür passiv belüftet, Wabenlochung 81 % frei, 1-teilig, Schwenkhebelgriff, PHZ 30/10 (DIN 18252/EN 1303), EK333, 4-Punkt-Verriegelung | 506989500 / 506989550 | IS-1 B600 H2000 (vorne oder hinten) | Q1 S. 25, A |
| IS-1 Tür passiv belüftet, Wabenlochung 81 % frei, 1-teilig, Schwenkhebelgriff, PHZ 30/10 (DIN 18252/EN 1303), EK333, 4-Punkt-Verriegelung | 506940000 / 506940500 | IS-1 B600 H2200 (vorne oder hinten) | Q1 S. 25, A |
| IS-1 Tür passiv belüftet, Wabenlochung 81 % frei, 1-teilig, Schwenkhebelgriff, PHZ 30/10 (DIN 18252/EN 1303), EK333, 4-Punkt-Verriegelung | 506594500 / 506594550 | IS-1 B700 H2000 (vorne oder hinten) | Q1 S. 25, A |
| IS-1 Tür passiv belüftet, Wabenlochung 81 % frei, 1-teilig, Schwenkhebelgriff, PHZ 30/10 (DIN 18252/EN 1303), EK333, 4-Punkt-Verriegelung | 506595500 / 506595550 | IS-1 B700 H2200 (vorne oder hinten) | Q1 S. 25, A |
| IS-1 Tür passiv belüftet, Wabenlochung 81 % frei, 1-teilig, Schwenkhebelgriff, PHZ 30/10 (DIN 18252/EN 1303), EK333, 4-Punkt-Verriegelung | 506993000 / 506993050 | IS-1 B800 H1200 (vorne oder hinten) | Q1 S. 25, A |
| IS-1 Tür passiv belüftet, Wabenlochung 81 % frei, 1-teilig, Schwenkhebelgriff, PHZ 30/10 (DIN 18252/EN 1303), EK333, 4-Punkt-Verriegelung | 506994500 / 506994550 | IS-1 B800 H2000 (vorne oder hinten) | Q1 S. 25, A |
| IS-1 Tür passiv belüftet, Wabenlochung 81 % frei, 1-teilig, Schwenkhebelgriff, PHZ 30/10 (DIN 18252/EN 1303), EK333, 4-Punkt-Verriegelung | 506938000 / 506938050 | IS-1 B800 H2200 (vorne oder hinten) | Q1 S. 25, A |
| IS-1 Tür passiv belüftet, Wabenlochung 81 % frei, 2-teilig, Schwenkhebelgriff, PHZ 30/10 (DIN 18252/EN 1303), EK333, 4-Punkt-Verriegelung | 506956500 / 506956550 | IS-1 B800 H2000 (vorne oder hinten) | Q1 S. 25, A |
| IS-1 Tür passiv belüftet, Wabenlochung 81 % frei, 2-teilig, Schwenkhebelgriff, PHZ 30/10 (DIN 18252/EN 1303), EK333, 4-Punkt-Verriegelung | 506958060 / 506958070 | IS-1 B800 H2200 (vorne oder hinten) | Q1 S. 25, A |
| Innenverriegelung für zweiteilige Türen | 506000120 | IS-1 2-teilige Türen, Schrankhöhe 1200 | Q1 S. 25, A |
| Innenverriegelung für zweiteilige Türen | 506000180 | IS-1 2-teilige Türen, Schrankhöhe 1800 | Q1 S. 25, A |
| Innenverriegelung für zweiteilige Türen | 506000200 | IS-1 2-teilige Türen, Schrankhöhe 2000 | Q1 S. 25, A |
| Innenverriegelung für zweiteilige Türen | 506000220 | IS-1 2-teilige Türen, Schrankhöhe 2200 | Q1 S. 25, A |
| PX Tür geschlossen 0,75 mm, einteilig, Schwenkhebelgriff, PHZ 30/10, EK333, 1-Punkt-Verriegelung mit Vorreiber; auch anstelle Seitenwand (nur T600/T800) | 701161200 | PX B600 H1200 | Q1 S. 60, A |
| PX Tür geschlossen 0,75 mm, einteilig, Schwenkhebelgriff, PHZ 30/10, EK333, 1-Punkt-Verriegelung mit Vorreiber; auch anstelle Seitenwand (nur T600/T800) | 701162000 | PX B600 H2000 | Q1 S. 60, A |
| PX Tür geschlossen 0,75 mm, einteilig, Schwenkhebelgriff, PHZ 30/10, EK333, 1-Punkt-Verriegelung mit Vorreiber; auch anstelle Seitenwand (nur T600/T800) | 701181200 | PX B800 H1200 | Q1 S. 60, A |
| PX Tür geschlossen 0,75 mm, einteilig, Schwenkhebelgriff, PHZ 30/10, EK333, 1-Punkt-Verriegelung mit Vorreiber; auch anstelle Seitenwand (nur T600/T800) | 701182000 | PX B800 H2000 | Q1 S. 60, A |
| PX Tür Sichttür ESG 3 mm, einteilig, Schwenkhebelgriff, PHZ 30/10, EK333, 1-Punkt-Verriegelung mit Vorreiber; auch anstelle Seitenwand (nur T600/T800) | 701061200 | PX B600 H1200 | Q1 S. 60, A |
| PX Tür Sichttür ESG 3 mm, einteilig, Schwenkhebelgriff, PHZ 30/10, EK333, 1-Punkt-Verriegelung mit Vorreiber; auch anstelle Seitenwand (nur T600/T800) | 701062000 | PX B600 H2000 | Q1 S. 60, A |
| PX Tür Sichttür ESG 3 mm, einteilig, Schwenkhebelgriff, PHZ 30/10, EK333, 1-Punkt-Verriegelung mit Vorreiber; auch anstelle Seitenwand (nur T600/T800) | 701081200 | PX B800 H1200 | Q1 S. 60, A |
| PX Tür Sichttür ESG 3 mm, einteilig, Schwenkhebelgriff, PHZ 30/10, EK333, 1-Punkt-Verriegelung mit Vorreiber; auch anstelle Seitenwand (nur T600/T800) | 701082000 | PX B800 H2000 | Q1 S. 60, A |
| PX Tür passiv belüftet 64,7 % frei, einteilig, Schwenkhebelgriff, PHZ 30/10, EK333, 1-Punkt-Verriegelung mit Vorreiber; auch anstelle Seitenwand (nur T600/T800) | 701261200 | PX B600 H1200 | Q1 S. 60, A |
| PX Tür passiv belüftet 64,7 % frei, einteilig, Schwenkhebelgriff, PHZ 30/10, EK333, 1-Punkt-Verriegelung mit Vorreiber; auch anstelle Seitenwand (nur T600/T800) | 701262000 | PX B600 H2000 | Q1 S. 60, A |
| PX Tür passiv belüftet 64,7 % frei, einteilig, Schwenkhebelgriff, PHZ 30/10, EK333, 1-Punkt-Verriegelung mit Vorreiber; auch anstelle Seitenwand (nur T600/T800) | 701281200 | PX B800 H1200 | Q1 S. 60, A |
| PX Tür passiv belüftet 64,7 % frei, einteilig, Schwenkhebelgriff, PHZ 30/10, EK333, 1-Punkt-Verriegelung mit Vorreiber; auch anstelle Seitenwand (nur T600/T800) | 701282000 | PX B800 H2000 | Q1 S. 60, A |

### Trennwand/Anreihen (13)

| Name | Bestell-Nr. | passt zu | Beleg |
|---|---|---|---|
| Trennwand zwischen angereihten IS-1, einschiebbar, 1,0 mm verzinkt, je oben/unten 6 Knock-outs D26 + 2 Knock-outs D7 (Erdung), inkl. Erdungsset | 506739500 | IS-1 H2000 T600 angereiht | Q1 S. 26, A |
| Trennwand zwischen angereihten IS-1, einschiebbar, 1,0 mm verzinkt, je oben/unten 6 Knock-outs D26 + 2 Knock-outs D7 (Erdung), inkl. Erdungsset | 506739090 | IS-1 H2000 T800 angereiht | Q1 S. 26, A |
| Trennwand zwischen angereihten IS-1, einschiebbar, 1,0 mm verzinkt, je oben/unten 6 Knock-outs D26 + 2 Knock-outs D7 (Erdung), inkl. Erdungsset | 506739110 | IS-1 H2000 T900 angereiht | Q1 S. 26, A |
| Trennwand zwischen angereihten IS-1, einschiebbar, 1,0 mm verzinkt, je oben/unten 6 Knock-outs D26 + 2 Knock-outs D7 (Erdung), inkl. Erdungsset | 506739100 | IS-1 H2000 T1000 angereiht | Q1 S. 26, A |
| Trennwand zwischen angereihten IS-1, einschiebbar, 1,0 mm verzinkt, je oben/unten 6 Knock-outs D26 + 2 Knock-outs D7 (Erdung), inkl. Erdungsset | 506739200 | IS-1 H2000 T1200 angereiht | Q1 S. 26, A |
| Trennwand zwischen angereihten IS-1, einschiebbar, 1,0 mm verzinkt, je oben/unten 6 Knock-outs D26 + 2 Knock-outs D7 (Erdung), inkl. Erdungsset | 506739600 | IS-1 H2200 T600 angereiht | Q1 S. 26, A |
| Trennwand zwischen angereihten IS-1, einschiebbar, 1,0 mm verzinkt, je oben/unten 6 Knock-outs D26 + 2 Knock-outs D7 (Erdung), inkl. Erdungsset | 557005540 | IS-1 H2200 T800 angereiht | Q1 S. 26, A |
| Trennwand zwischen angereihten IS-1, einschiebbar, 1,0 mm verzinkt, je oben/unten 6 Knock-outs D26 + 2 Knock-outs D7 (Erdung), inkl. Erdungsset | 506739120 | IS-1 H2200 T900 angereiht | Q1 S. 26, A |
| Trennwand zwischen angereihten IS-1, einschiebbar, 1,0 mm verzinkt, je oben/unten 6 Knock-outs D26 + 2 Knock-outs D7 (Erdung), inkl. Erdungsset | 506739300 | IS-1 H2200 T1000 angereiht | Q1 S. 26, A |
| Trennwand zwischen angereihten IS-1, einschiebbar, 1,0 mm verzinkt, je oben/unten 6 Knock-outs D26 + 2 Knock-outs D7 (Erdung), inkl. Erdungsset | 506739400 | IS-1 H2200 T1200 angereiht | Q1 S. 26, A |
| Anreihsatz IS-1 an IS-1 mit Abdichtmaterial (6 Distanzhülsen, 6 Gewindebuchsen, 6 Schrauben DIN 912, 6,6 m U-Profil EPDM) | 506790200 | IS-1 (alle Ausführungen) | Q1 S. 30, A |
| Anreihsatz IS-1 an IS-1 ohne Abdichtmaterial | 506790100 | IS-1 (alle Ausführungen) | Q1 S. 30, A |
| Abdichtmaterial für Anreihung, Länge 6,6 m | 506790150 | IS-1 (alle Ausführungen) | Q1 S. 30, A |

### Seitenwand (58)

| Name | Bestell-Nr. | passt zu | Beleg |
|---|---|---|---|
| IS-1 Seitenwände IP20, 0,75 mm, Paar (2 Stück), einteilig | 510120600 / 510120650 | IS-1 H1200 T600 | Q1 S. 26, A |
| IS-1 Seitenwände IP54, 0,75 mm, Paar (2 Stück), einteilig | 511120600 / 511120650 | IS-1 H1200 T600 | Q1 S. 26, A |
| IS-1 Seitenwände IP20, 0,75 mm, Paar (2 Stück), einteilig | 510120800 / 510120850 | IS-1 H1200 T800 | Q1 S. 26, A |
| IS-1 Seitenwände IP54, 0,75 mm, Paar (2 Stück), einteilig | 511120800 / 511120850 | IS-1 H1200 T800 | Q1 S. 26, A |
| IS-1 Seitenwände IP20, 0,75 mm, Paar (2 Stück), einteilig | 510120900 / 510120950 | IS-1 H1200 T900 | Q1 S. 26, A |
| IS-1 Seitenwände IP54, 0,75 mm, Paar (2 Stück), einteilig | 511120900 / 511120950 | IS-1 H1200 T900 | Q1 S. 26, A |
| IS-1 Seitenwände IP20, 0,75 mm, Paar (2 Stück), einteilig | 510121000 / 510121050 | IS-1 H1200 T1000 | Q1 S. 26, A |
| IS-1 Seitenwände IP54, 0,75 mm, Paar (2 Stück), einteilig | 511121000 / 511121050 | IS-1 H1200 T1000 | Q1 S. 26, A |
| IS-1 Seitenwände IP20, 0,75 mm, Paar (2 Stück), einteilig | 510160600 / 510160650 | IS-1 H1600 T600 | Q1 S. 26, A |
| IS-1 Seitenwände IP54, 0,75 mm, Paar (2 Stück), einteilig | 511160600 / 511160650 | IS-1 H1600 T600 | Q1 S. 26, A |
| IS-1 Seitenwände IP20, 0,75 mm, Paar (2 Stück), einteilig | 510160800 / 510160850 | IS-1 H1600 T800 | Q1 S. 26, A |
| IS-1 Seitenwände IP54, 0,75 mm, Paar (2 Stück), einteilig | 511160800 / 511160850 | IS-1 H1600 T800 | Q1 S. 26, A |
| IS-1 Seitenwände IP20, 0,75 mm, Paar (2 Stück), einteilig | 510180600 / 510180650 | IS-1 H1800 T600 | Q1 S. 26, A |
| IS-1 Seitenwände IP54, 0,75 mm, Paar (2 Stück), einteilig | 511180600 / 511180650 | IS-1 H1800 T600 | Q1 S. 26, A |
| IS-1 Seitenwände IP20, 0,75 mm, Paar (2 Stück), einteilig | 510180800 / 510180850 | IS-1 H1800 T800 | Q1 S. 26, A |
| IS-1 Seitenwände IP54, 0,75 mm, Paar (2 Stück), einteilig | 511180800 / 511180850 | IS-1 H1800 T800 | Q1 S. 26, A |
| IS-1 Seitenwände IP20, 0,75 mm, Paar (2 Stück), einteilig | 510180900 / 510180950 | IS-1 H1800 T900 | Q1 S. 26, A |
| IS-1 Seitenwände IP54, 0,75 mm, Paar (2 Stück), einteilig | 511180900 / 511180950 | IS-1 H1800 T900 | Q1 S. 26, A |
| IS-1 Seitenwände IP20, 0,75 mm, Paar (2 Stück), vertikal geteilt | 510181000 / 510181050 | IS-1 H1800 T1000 | Q1 S. 26, A |
| IS-1 Seitenwände IP54, 0,75 mm, Paar (2 Stück), vertikal geteilt | 511181000 / 511181050 | IS-1 H1800 T1000 | Q1 S. 26, A |
| IS-1 Seitenwände IP20, 0,75 mm, Paar (2 Stück), vertikal geteilt | 510181200 / 510181250 | IS-1 H1800 T1200 | Q1 S. 26, A |
| IS-1 Seitenwände IP54, 0,75 mm, Paar (2 Stück), vertikal geteilt | 511181200 / 511181250 | IS-1 H1800 T1200 | Q1 S. 26, A |
| IS-1 Seitenwände IP20, 0,75 mm, Paar (2 Stück), einteilig | 510200600 / 510200650 | IS-1 H2000 T600 | Q1 S. 26, A |
| IS-1 Seitenwände IP54, 0,75 mm, Paar (2 Stück), einteilig | 511200600 / 511200650 | IS-1 H2000 T600 | Q1 S. 26, A |
| IS-1 Seitenwände IP20, 0,75 mm, Paar (2 Stück), einteilig | 510200800 / 510200850 | IS-1 H2000 T800 | Q1 S. 26, A |
| IS-1 Seitenwände IP54, 0,75 mm, Paar (2 Stück), einteilig | 511200800 / 511200850 | IS-1 H2000 T800 | Q1 S. 26, A |
| IS-1 Seitenwände IP20, 0,75 mm, Paar (2 Stück), einteilig | 510200900 / 510200950 | IS-1 H2000 T900 | Q1 S. 26, A |
| IS-1 Seitenwände IP54, 0,75 mm, Paar (2 Stück), einteilig | 511200900 / 511200950 | IS-1 H2000 T900 | Q1 S. 26, A |
| IS-1 Seitenwände IP20, 0,75 mm, Paar (2 Stück), vertikal geteilt | 510201000 / 510201050 | IS-1 H2000 T1000 | Q1 S. 26, A |
| IS-1 Seitenwände IP54, 0,75 mm, Paar (2 Stück), vertikal geteilt | 511201000 / 511201050 | IS-1 H2000 T1000 | Q1 S. 26, A |
| IS-1 Seitenwände IP20, 0,75 mm, Paar (2 Stück), vertikal geteilt | 510201200 / 510201250 | IS-1 H2000 T1200 | Q1 S. 26, A |
| IS-1 Seitenwände IP54, 0,75 mm, Paar (2 Stück), vertikal geteilt | 511201200 / 511201250 | IS-1 H2000 T1200 | Q1 S. 26, A |
| IS-1 Seitenwände IP20, 0,75 mm, Paar (2 Stück), vertikal geteilt | 510201400 / 510201450 | IS-1 H2000 T1400 | Q1 S. 26, A |
| IS-1 Seitenwände IP54, 0,75 mm, Paar (2 Stück), vertikal geteilt | 511201400 / 511201450 | IS-1 H2000 T1400 | Q1 S. 26, A |
| IS-1 Seitenwände IP20, 0,75 mm, Paar (2 Stück), einteilig | 510220800 / 510220850 | IS-1 H2200 T800 | Q1 S. 26, A |
| IS-1 Seitenwände IP54, 0,75 mm, Paar (2 Stück), einteilig | 511220800 / 511220850 | IS-1 H2200 T800 | Q1 S. 26, A |
| IS-1 Seitenwände IP20, 0,75 mm, Paar (2 Stück), einteilig | 510220900 / 510220950 | IS-1 H2200 T900 | Q1 S. 26, A |
| IS-1 Seitenwände IP54, 0,75 mm, Paar (2 Stück), einteilig | 511220900 / 511220950 | IS-1 H2200 T900 | Q1 S. 26, A |
| IS-1 Seitenwände IP20, 0,75 mm, Paar (2 Stück), vertikal geteilt | 510221000 / 510221050 | IS-1 H2200 T1000 | Q1 S. 26, A |
| IS-1 Seitenwände IP54, 0,75 mm, Paar (2 Stück), vertikal geteilt | 511221000 / 511221050 | IS-1 H2200 T1000 | Q1 S. 26, A |
| IS-1 Seitenwände IP20, 0,75 mm, Paar (2 Stück), vertikal geteilt | 510221200 / 510221250 | IS-1 H2200 T1200 | Q1 S. 26, A |
| IS-1 Seitenwände IP54, 0,75 mm, Paar (2 Stück), vertikal geteilt | 511221200 / 511221250 | IS-1 H2200 T1200 | Q1 S. 26, A |
| IS-1 Seitenwände IP20, 0,75 mm, Paar (2 Stück), vertikal geteilt | 510221400 / 510221450 | IS-1 H2200 T1400 | Q3 S. 42 (nur Gesamtkatalog), A |
| IS-1 Seitenwände IP54, 0,75 mm, Paar (2 Stück), vertikal geteilt | 511221400 / 511221450 | IS-1 H2200 T1400 | Q3 S. 42 (nur Gesamtkatalog), A |
| IS-1 Seitenwände IP20, 0,75 mm, Paar (2 Stück), vertikal geteilt | 510241200 / 510241250 | IS-1 H2400 T1200 | Q3 S. 42 (nur Gesamtkatalog), A |
| IS-1 Seitenwände IP54, 0,75 mm, Paar (2 Stück), vertikal geteilt | 511241200 / 511241250 | IS-1 H2400 T1200 | Q3 S. 42 (nur Gesamtkatalog), A |
| IS-1 Seitenwände IP20, 0,75 mm, Paar (2 Stück), vertikal geteilt | 510241400 / 510241450 | IS-1 H2400 T1400 | Q3 S. 42 (nur Gesamtkatalog), A |
| IS-1 Seitenwände IP54, 0,75 mm, Paar (2 Stück), vertikal geteilt | 511241400 / 511241450 | IS-1 H2400 T1400 | Q3 S. 42 (nur Gesamtkatalog), A |
| Innenverriegelung für Seitenwand einteilig | 506790800 | IS-1 Seitenwand einteilig | Q1 S. 26, A |
| Innenverriegelung für Seitenwand vertikal geteilt | 506790900 | IS-1 Seitenwand geteilt | Q1 S. 26, A |
| Vorreibersatz für IP20-Seitenwand (Verriegelung von außen), Satz für 1 Seitenwand: 2 Zylindervorreiber, 2 Schlüssel | 506790600 | IS-1 Seitenwand IP20 | Q3 S. 43, A |
| PX Seiten-/Rückwand verschraubt, IP20, 0,75 mm (Breite 600 / Höhe 1200 / Tiefe 600) | 702120600 | PX H1200 | Q1 S. 61, A |
| PX Seiten-/Rückwand verschraubt, IP20, 0,75 mm (Breite 800 / Höhe 1200 / Tiefe 800) | 702120800 | PX H1200 | Q1 S. 61, A |
| PX Seiten-/Rückwand verschraubt, IP20, 0,75 mm (Breite – / Höhe 1200 / Tiefe 1000) | 701121000 | PX H1200 | Q1 S. 61, A; Q2 S. 32 nennt 702121000 (s. konflikte) |
| PX Seiten-/Rückwand verschraubt, IP20, 0,75 mm (Breite 600 / Höhe 2000 / Tiefe –) | 702200600 | PX H2000 | Q1 S. 61, A |
| PX Seiten-/Rückwand verschraubt, IP20, 0,75 mm (Breite 800 / Höhe 2000 / Tiefe –) | 702200800 | PX H2000 | Q1 S. 61, A |
| PX Seiten-/Rückwand verschraubt, IP20, 0,75 mm (Breite – / Höhe 2000 / Tiefe 1000) | 702201000 | PX H2000 | Q1 S. 61, A |
| PX Seiten-/Rückwand verschraubt, IP20, 0,75 mm (Breite – / Höhe 2000 / Tiefe 1200) | 702201200 | PX H2000 | Q1 S. 61, A |

### Sockel (52)

| Name | Bestell-Nr. | passt zu | Beleg |
|---|---|---|---|
| IS-1 Sockel H100, Blenden passiv belüftet, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506721000 / 506721050 | IS-1 B600 T600 | Q1 S. 27, A |
| IS-1 Sockel H100, Blenden geschlossen, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506723000 / 506723050 | IS-1 B600 T600 | Q1 S. 27, A |
| IS-1 Sockel H100, Blenden passiv belüftet, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506722000 / 506722050 | IS-1 B600 T800 | Q1 S. 27, A |
| IS-1 Sockel H100, Blenden geschlossen, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506724000 / 506724050 | IS-1 B600 T800 | Q1 S. 27, A |
| IS-1 Sockel H100, Blenden passiv belüftet, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506726000 / 506726050 | IS-1 B600 T900 | Q1 S. 27, A |
| IS-1 Sockel H100, Blenden geschlossen, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506725000 / 506725050 | IS-1 B600 T900 | Q1 S. 27, A |
| IS-1 Sockel H100, Blenden passiv belüftet, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506722500 / 506722550 | IS-1 B600 T1000 | Q1 S. 27, A |
| IS-1 Sockel H100, Blenden geschlossen, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506723500 / 506723550 | IS-1 B600 T1000 | Q1 S. 27, A |
| IS-1 Sockel H100, Blenden passiv belüftet, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506728500 / 506728550 | IS-1 B600 T1200 | Q1 S. 27, A |
| IS-1 Sockel H100, Blenden geschlossen, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506727500 / 506727550 | IS-1 B600 T1200 | Q1 S. 27, A |
| IS-1 Sockel H100, Blenden passiv belüftet, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506522500 / 506522550 | IS-1 B700 T1000 | Q1 S. 27, A |
| IS-1 Sockel H100, Blenden geschlossen, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506523500 / 506523550 | IS-1 B700 T1000 | Q1 S. 27, A |
| IS-1 Sockel H100, Blenden passiv belüftet, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506521500 / 506521550 | IS-1 B700 T1200 | Q1 S. 27, A |
| IS-1 Sockel H100, Blenden geschlossen, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506524500 / 506524550 | IS-1 B700 T1200 | Q1 S. 27, A |
| IS-1 Sockel H100, Blenden passiv belüftet, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506922000 / 506922050 | IS-1 B800 T800 | Q1 S. 27, A |
| IS-1 Sockel H100, Blenden geschlossen, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506924000 / 506924050 | IS-1 B800 T800 | Q1 S. 27, A |
| IS-1 Sockel H100, Blenden passiv belüftet, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506926000 / 506926050 | IS-1 B800 T900 | Q1 S. 27, A |
| IS-1 Sockel H100, Blenden geschlossen, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506925000 / 506925050 | IS-1 B800 T900 | Q1 S. 27, A |
| IS-1 Sockel H100, Blenden passiv belüftet, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506922500 / 506922550 | IS-1 B800 T1000 | Q1 S. 27, A |
| IS-1 Sockel H100, Blenden geschlossen, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506923500 / 506923550 | IS-1 B800 T1000 | Q1 S. 27, A |
| IS-1 Sockel H100, Blenden passiv belüftet, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506921500 / 506921550 | IS-1 B800 T1200 | Q1 S. 27, A |
| IS-1 Sockel H100, Blenden geschlossen, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506924500 / 506924550 | IS-1 B800 T1200 | Q1 S. 27, A |
| IS-1 Sockel H200, Blenden passiv belüftet, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506966200 / 506966250 | IS-1 B600 T600 | Q1 S. 27, A |
| IS-1 Sockel H200, Blenden geschlossen, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506966300 / 506966350 | IS-1 B600 T600 | Q1 S. 27, A |
| IS-1 Sockel H200, Blenden passiv belüftet, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506968200 / 506968250 | IS-1 B600 T800 | Q1 S. 27, A |
| IS-1 Sockel H200, Blenden geschlossen, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506968300 / 506968350 | IS-1 B600 T800 | Q1 S. 27, A |
| IS-1 Sockel H200, Blenden passiv belüftet, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506969200 / 506969250 | IS-1 B600 T900 | Q1 S. 27, A |
| IS-1 Sockel H200, Blenden geschlossen, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506969300 / 506969350 | IS-1 B600 T900 | Q1 S. 27, A |
| IS-1 Sockel H200, Blenden passiv belüftet, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506961200 / 506961250 | IS-1 B600 T1000 | Q1 S. 27, A |
| IS-1 Sockel H200, Blenden geschlossen, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506961300 / 506961350 | IS-1 B600 T1000 | Q1 S. 27, A |
| IS-1 Sockel H200, Blenden passiv belüftet, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506962200 / 506962250 | IS-1 B600 T1200 | Q1 S. 27, A |
| IS-1 Sockel H200, Blenden geschlossen, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506962300 / 506962350 | IS-1 B600 T1200 | Q1 S. 27, A |
| IS-1 Sockel H200, Blenden passiv belüftet, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506971200 / 506971250 | IS-1 B700 T1000 | Q1 S. 27, A |
| IS-1 Sockel H200, Blenden geschlossen, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506971300 / 506971350 | IS-1 B700 T1000 | Q1 S. 27, A |
| IS-1 Sockel H200, Blenden passiv belüftet, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506972200 / 506972250 | IS-1 B700 T1200 | Q1 S. 27, A |
| IS-1 Sockel H200, Blenden geschlossen, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506972300 / 506972350 | IS-1 B700 T1200 | Q1 S. 27, A |
| IS-1 Sockel H200, Blenden passiv belüftet, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506922200 / 506922250 | IS-1 B800 T800 | Q1 S. 27, A |
| IS-1 Sockel H200, Blenden geschlossen, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506924200 / 506924250 | IS-1 B800 T800 | Q1 S. 27, A |
| IS-1 Sockel H200, Blenden passiv belüftet, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506926200 / 506926250 | IS-1 B800 T900 | Q1 S. 27, A |
| IS-1 Sockel H200, Blenden geschlossen, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506925200 / 506925250 | IS-1 B800 T900 | Q1 S. 27, A |
| IS-1 Sockel H200, Blenden passiv belüftet, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506928200 / 506928260 | IS-1 B800 T1000 | Q1 S. 27, A |
| IS-1 Sockel H200, Blenden geschlossen, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506923200 / 506923250 | IS-1 B800 T1000 | Q1 S. 27, A |
| IS-1 Sockel H200, Blenden passiv belüftet, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506921200 / 506921250 | IS-1 B800 T1200 | Q1 S. 27, A |
| IS-1 Sockel H200, Blenden geschlossen, 1,5 mm, nivellierbar (inkl. 4 Stellfüße) | 506927200 / 506927260 | IS-1 B800 T1200 | Q1 S. 27, A |
| IS-1 Sockelgestell höhenvariabel (Höhen 200 und 300 mm, kombinierbar 200–600 mm in 100-mm-Schritten), Traglast bis 2000 kg (Testaufbau nach DGUV 208-061) | – | IS-1 (alle Ausführungen) | Q4 S. 1/2, A |
| PX Sockel stapelbar: 4 Sockelecken (2,0 mm verzinkt), 2 Blenden geschlossen + 2 perforiert (1,5 mm), 4 Stellfüße | 703060600 | PX B600 T600 | Q1 S. 61, A |
| PX Sockel stapelbar: 4 Sockelecken (2,0 mm verzinkt), 2 Blenden geschlossen + 2 perforiert (1,5 mm), 4 Stellfüße | 703060800 | PX B600 T800 | Q1 S. 61, A |
| PX Sockel stapelbar: 4 Sockelecken (2,0 mm verzinkt), 2 Blenden geschlossen + 2 perforiert (1,5 mm), 4 Stellfüße | 703061000 | PX B600 T1000 | Q1 S. 61, A |
| PX Sockel stapelbar: 4 Sockelecken (2,0 mm verzinkt), 2 Blenden geschlossen + 2 perforiert (1,5 mm), 4 Stellfüße | 703080600 | PX B800 T600 | Q1 S. 61, A |
| PX Sockel stapelbar: 4 Sockelecken (2,0 mm verzinkt), 2 Blenden geschlossen + 2 perforiert (1,5 mm), 4 Stellfüße | 703080800 | PX B800 T800 | Q1 S. 61, A |
| PX Sockel stapelbar: 4 Sockelecken (2,0 mm verzinkt), 2 Blenden geschlossen + 2 perforiert (1,5 mm), 4 Stellfüße | 703081000 | PX B800 T1000 | Q1 S. 61, A |
| PX Sockel stapelbar: 4 Sockelecken (2,0 mm verzinkt), 2 Blenden geschlossen + 2 perforiert (1,5 mm), 4 Stellfüße | 703081200 | PX B800 T1200 | Q1 S. 61, A |

### Boden (16)

| Name | Bestell-Nr. | passt zu | Beleg |
|---|---|---|---|
| IS-1 Bodenmodul mehrteilig (2 Auflageleisten 2,0 mm, 3–6 Bodenbleche 1,5 mm, verzinkt) | 507006060 / 509606000 | IS-1 B600 T600 | Q1 S. 27, A |
| IS-1 Bodenmodul mehrteilig (2 Auflageleisten 2,0 mm, 3–6 Bodenbleche 1,5 mm, verzinkt) | 507006080 / 509608000 | IS-1 B600 T800 | Q1 S. 27, A |
| IS-1 Bodenmodul mehrteilig (2 Auflageleisten 2,0 mm, 3–6 Bodenbleche 1,5 mm, verzinkt) | 507006090 / 509609000 | IS-1 B600 T900 | Q1 S. 27, A |
| IS-1 Bodenmodul mehrteilig (2 Auflageleisten 2,0 mm, 3–6 Bodenbleche 1,5 mm, verzinkt) | 507006100 / 509601000 | IS-1 B600 T1000 | Q1 S. 27, A |
| IS-1 Bodenmodul mehrteilig (2 Auflageleisten 2,0 mm, 3–6 Bodenbleche 1,5 mm, verzinkt) | 507006120 / 509601200 | IS-1 B600 T1200 | Q1 S. 27, A |
| IS-1 Bodenmodul mehrteilig (2 Auflageleisten 2,0 mm, 3–6 Bodenbleche 1,5 mm, verzinkt) | 507007100 / 507601000 | IS-1 B700 T1000 | Q1 S. 27, A |
| IS-1 Bodenmodul mehrteilig (2 Auflageleisten 2,0 mm, 3–6 Bodenbleche 1,5 mm, verzinkt) | 507007120 / 507601200 | IS-1 B700 T1200 | Q1 S. 27, A |
| IS-1 Bodenmodul mehrteilig (2 Auflageleisten 2,0 mm, 3–6 Bodenbleche 1,5 mm, verzinkt) | 507008060 / 508806000 | IS-1 B800 T600 | Q1 S. 27, A |
| IS-1 Bodenmodul mehrteilig (2 Auflageleisten 2,0 mm, 3–6 Bodenbleche 1,5 mm, verzinkt) | 507008080 / 508808000 | IS-1 B800 T800 | Q1 S. 27, A |
| IS-1 Bodenmodul mehrteilig (2 Auflageleisten 2,0 mm, 3–6 Bodenbleche 1,5 mm, verzinkt) | 507008090 / 508809000 | IS-1 B800 T900 | Q1 S. 27, A |
| IS-1 Bodenmodul mehrteilig (2 Auflageleisten 2,0 mm, 3–6 Bodenbleche 1,5 mm, verzinkt) | 507008100 / 508801000 | IS-1 B800 T1000 | Q1 S. 27, A |
| IS-1 Bodenmodul mehrteilig (2 Auflageleisten 2,0 mm, 3–6 Bodenbleche 1,5 mm, verzinkt) | 507008120 / 508801200 | IS-1 B800 T1200 | Q1 S. 27, A |
| PX Bodenmodul mit Bürstenleisten, 3 Bodenbleche | 704060600 | PX T600 | Q1 S. 61, A |
| PX Bodenmodul mit Bürstenleisten, 4 Bodenbleche | 704060800 | PX T800 | Q1 S. 61, A |
| PX Bodenmodul mit Bürstenleisten, 5 Bodenbleche | 704061000 | PX T1000 | Q1 S. 61, A |
| PX Bodenmodul mit Bürstenleisten, 9 Bodenbleche | 704061200 | PX T1200 | Q1 S. 61, A |

### Füße/Rollen (4)

| Name | Bestell-Nr. | passt zu | Beleg |
|---|---|---|---|
| Stellfüße D60, Gewinde M12 x 25, verzinkt, mit PA-Schutzkappen (4 Stück) | 504000150 | IS-1 (alle Ausführungen) | Q1 S. 28, A |
| Lenkrollen (2 mit Totalfeststeller), anstelle der Stellfüße am Bodenrahmen; nicht mit Sockel | 506790300 | IS-1 (alle Ausführungen) | Q1 S. 28, A |
| Schwerlastrollen, 4 Lenkrollen ohne Feststeller, mit Rollenaufnahmen; nicht mit Sockel oder Bodenmodul | 506790400 | IS-1 (alle Ausführungen) | Q3 S. 45, A |
| Standfüße: 4 Gummifüße Höhe 11 mm, 4 Bohrschrauben | 7110500 | NT Box, NT Mini Rack | Q1 S. 76, A |

### Klima (13)

| Name | Bestell-Nr. | passt zu | Beleg |
|---|---|---|---|
| Filterlüfter IP54 148x148x64,5 mm, 63 m3/h | 7680000 | IS-1 Tür/Seitenwand (Ausschnitt nicht angegeben) | Q1 S. 28/81, A |
| Filterlüfter IP54 250x250x126 mm, 250 m3/h | 7680500 | IS-1 Tür/Seitenwand (Ausschnitt nicht angegeben) | Q1 S. 28/81, A |
| Austrittsfilter 148x148 | 7681000 | IS-1 Tür/Seitenwand (Ausschnitt nicht angegeben) | Q1 S. 28/81, A |
| Austrittsfilter 250x250 | 7681500 | IS-1 Tür/Seitenwand (Ausschnitt nicht angegeben) | Q1 S. 28/81, A |
| Aktivlüfter-Modul 2-fach für vorbereitetes Dachblech (kaskadierbar), 162/195 m3/h je Lüfter | 7719300 | IS-1 Dach 2-teilig, PX Dach | Q1 S. 80, A |
| Ersatzlüfter für Lüftermodul | 7719100 | Lüftermodul 7719300 | Q1 S. 80, A |
| Netzanschlussleitung 2,0 m (Schuko-C13) für Lüfter/Thermostat | 6763200 | Lüftermodul, NT Flanschplatte mit Aktivlüfter | Q1 S. 77/80, A |
| Thermostat für Lüftersteuerung 0–60 °C, IP30, vorverdrahtet | 6763000 | Lüftermodul, NT Flanschplatte mit Aktivlüfter | Q1 S. 77/80, A |
| 19"-Drehzahl- und Temperaturregler 1 HE, Einbautiefe 210 | 6670500 | alle 19"-Racks | Q3 S. 47, A |
| 19"-Lüftereinschub 1 HE, 6 Lüfter, 900 m3/h, Einbautiefe 375 | 6670520 | alle 19"-Racks | Q3 S. 47, A |
| 19"-Temperaturanzeige 1 HE, 2 NTC-Fühler | 7976100 / 7976150 | alle 19"-Racks | Q3 S. 48, A |
| Flanschplatte mit 2 Aktivlüfter (50/60 m3/h je Lüfter, 14,5/14 W) – nicht Slimline | 7100700 | NT Box (nicht Slimline) | Q1 S. 77, A |
| Slimline Lüfter 120 x 20 x 120, 165 m3/h, 25 W, C13-Stecker | 7719400 | NT Box Slimline (Q2: nur Slimline; Q1: alle NT Boxen) | Q1 S. 77, Q2 S. 34, A |

### 19-Zoll-Ebene (32)

| Name | Bestell-Nr. | passt zu | Beleg |
|---|---|---|---|
| IS-1 19"-Lochwinkel 25 HE, 2,0 mm FVZS350GD+Z275MAC, 9,5-mm-Quadratlochung, Paar | 506783500 | IS-1 H1200 | Q1 S. 29, A |
| IS-1 19"-Lochwinkel 43 HE, 2,0 mm FVZS350GD+Z275MAC, 9,5-mm-Quadratlochung, Paar | 506785000 | IS-1 H2000 | Q1 S. 29, A |
| IS-1 19"-Lochwinkel 47 HE, 2,0 mm FVZS350GD+Z275MAC, 9,5-mm-Quadratlochung, Paar | 506780500 | IS-1 H2200 | Q1 S. 29, A |
| 19"-Einbausatz tiefenvariabel (je 19"-Ebene 1 VE); 4 Einbauwinkel direkt am Rahmenprofil | 506254300 | IS-1 B600 | Q1 S. 29, A |
| 19"-Einbausatz tiefenvariabel (je 19"-Ebene 1 VE); 2 Querträger + 4 Befestigungswinkel, symmetrisch/asymmetrisch | 507254300 | IS-1 B700 | Q1 S. 29, A |
| 19"-Einbausatz tiefenvariabel (je 19"-Ebene 1 VE); 2 Querträger + 4 Befestigungswinkel, symmetrisch/asymmetrisch | 508254300 | IS-1 B800 | Q1 S. 29, A |
| 19"-Blindblenden SnapIn Metall 1 HE, 1,25 mm, VE 10 (nur 9,5-mm-Quadratlochung) | 507976000 / 507976050 | 19"-Lochwinkel 9,5 mm | Q1 S. 82, A |
| 19"-Blindblenden SnapIn Metall 2 HE, 1,25 mm, VE 5 (nur 9,5-mm-Quadratlochung) | 507976500 / 507976550 | 19"-Lochwinkel 9,5 mm | Q1 S. 82, A |
| 19"-Blindblenden SnapIn Metall 3 HE, 1,25 mm, VE 5 (nur 9,5-mm-Quadratlochung) | 507977000 / 507977050 | 19"-Lochwinkel 9,5 mm | Q1 S. 82, A |
| 19"-Blindblenden SnapIn Metall 5 HE, 1,25 mm, VE 2 (nur 9,5-mm-Quadratlochung) | 507976800 / 507976850 | 19"-Lochwinkel 9,5 mm | Q1 S. 82, A |
| 19"-Blindblenden SnapIn Kunststoff 1 HE, VE 10 | 7978400 / 7978450 | 19"-Lochwinkel 9,5 mm | Q1 S. 82, A |
| 19"-Kabeleinführblende SnapIn 1 HE mit Bürstenleiste (2 Stück) | 507977600 / 507977650 | 19"-Lochwinkel 9,5 mm | Q1 S. 83, A |
| Befestigungsset 19"-Lochraster M6x16 TX30 (50 Käfigmuttern, 50 Linsenschrauben, 50 Kunststoffrosetten) | 7963000 | 19"-Lochwinkel 9,5 mm | Q1 S. 83, A |
| Befestigungsset 19"-Lochraster M6x12 TX25 (50 Käfigmuttern, 50 Linsenschrauben, 50 Kunststoffrosetten) | 7963300 | 19"-Lochwinkel 9,5 mm | Q1 S. 83, A |
| Befestigungsset 19"-Lochraster M5x16 TX25 (50 Käfigmuttern, 50 Linsenschrauben, 50 Kunststoffrosetten) | 507963200 | 19"-Lochwinkel 9,5 mm | Q1 S. 83, A |
| Schraubenset IS-1 (20 Linsenschrauben) Blechschraube 5,5 x 13 | 507963100 | IS-1 (alle Ausführungen) | Q1 S. 83, A |
| Schraubenset IS-1 (20 Linsenschrauben) Gefu M6x12 | 507963150 | IS-1 (alle Ausführungen) | Q1 S. 83, A |
| Schraubenset IS-1 (20 Linsenschrauben) Gefu M6x16 | 507963155 | IS-1 (alle Ausführungen) | Q1 S. 83, A |
| Gleitschienen verschraubt, ET 547–747, Auflage 28 mm je Seite, 100 kg | 7777200 | alle 19"-Racks mit 2 Ebenen | Q1 S. 86, A |
| Gleitschienen einhängbar (werkzeuglos), ET 547–747, 30 kg – nur IS-1 ab Juli 2016 | 7777210 | IS-1 ab 07/2016 | Q1 S. 86, A |
| Universal-Montagewinkel 1 HE (Paar) | 7782700 | IS-1, PX | Q1 S. 86, A |
| Universal-Montagewinkel 2 HE (Paar) | 7782800 | IS-1, PX | Q1 S. 86, A |
| IS-1 Montageset Smart PDU 1 (iFlex, neben 19"-Ebene) | 7782740 | IS-1 (alle Ausführungen) | Q1 S. 86, A |
| IS-1 Montageset Smart PDU 2 (zwei parallele PDUs) | 7782840 | IS-1 (alle Ausführungen) | Q1 S. 86, A |
| PX 19"-Lochwinkel 25 HE (Paar + 4 Befestigungswinkel), 2,0 mm FVZS350GD | 705122500 | PX H1200 | Q1 S. 61, A |
| PX 19"-Lochwinkel 43 HE (Paar + 4 Befestigungswinkel) | 705204300 | PX H2000 | Q1 S. 61, A |
| NT 19"-Lochwinkel 6 HE für zweite 19"-Ebene (Paar), 1,5 mm – nicht Slimline | 7100060 | NT Box 6 HE | Q1 S. 77, A |
| NT 19"-Lochwinkel 9 HE für zweite 19"-Ebene (Paar), 1,5 mm – nicht Slimline | 7100090 | NT Box 9 HE | Q1 S. 77, A |
| NT 19"-Lochwinkel 12 HE für zweite 19"-Ebene (Paar), 1,5 mm – nicht Slimline | 7100120 | NT Box 12 HE | Q1 S. 77, A |
| NT 19"-Lochwinkel 15 HE für zweite 19"-Ebene (Paar), 1,5 mm – nicht Slimline | 7100150 | NT Box 15 HE | Q1 S. 77, A |
| NT 19"-Lochwinkel 18 HE für zweite 19"-Ebene (Paar), 1,5 mm – nicht Slimline | 7100180 | NT Box 18 HE | Q1 S. 77, A |
| NT 19"-Lochwinkel 21 HE für zweite 19"-Ebene (Paar), 1,5 mm – nicht Slimline | 7100210 | NT Box 21 HE | Q1 S. 77, A |

### Erdung (7)

| Name | Bestell-Nr. | passt zu | Beleg |
|---|---|---|---|
| Erdungsset IS-1: 4 x H07V-K 6 mm2 300 mm (Flachsteckhülse 6,3 / Ringkabelschuh M6) + 4 x 150 mm (2 x Ringkabelschuh M6) | 507790000 | IS-1 (alle Ausführungen) | Q1 S. 29, A |
| Potentialausgleichsschiene Kupfer 10 x 5, Länge 440, am 25-mm-Raster | 507760200 | IS-1 (alle Ausführungen) | Q1 S. 82, A |
| Potentialausgleichsschiene Kupfer 10 x 5, Länge 597, am 25-mm-Raster | 507760100 | IS-1 (alle Ausführungen) | Q1 S. 82, A |
| Potentialausgleichsschiene Kupfer 10 x 5, Länge 1880, am 25-mm-Raster | 507760300 | IS-1 (alle Ausführungen) | Q1 S. 82, A |
| Leiteranschlussklemmen 1,5–16 mm2, VE 10 | 7765000 | PA-Schiene | Q1 S. 82, A |
| Zentraler Erdungsbolzen, Lasche 2,0 mm verzinkt, Gewindebolzen M8 x 25, am 25-mm-Raster | 6760100 | IS-1 (alle Ausführungen) | Q1 S. 82, A |
| PX Erdungsset 4 x H07V-K 6 mm2, 240 mm | 7290000 | PX Rack | Q1 S. 61, A |

### Schottung/Einhausung (14)

| Name | Bestell-Nr. | passt zu | Beleg |
|---|---|---|---|
| Universal-Schottset (vertikal+horizontal, Warm/Kalt-Trennung), Ausführung geschlossen, 1,5 mm | 506602000 / 506602050 | IS-1 B600 H2000 | Q1 S. 30, A |
| Universal-Schottset (vertikal+horizontal, Warm/Kalt-Trennung), Ausführung geschlossen, 1,5 mm | 506602200 / 506602250 | IS-1 B600 H2200 | Q1 S. 30, A |
| Universal-Schottset (vertikal+horizontal, Warm/Kalt-Trennung), Ausführung 2 x 2 HE asym., 1,5 mm | 507702000 / 507702050 | IS-1 B700 H2000 | Q1 S. 30, A |
| Universal-Schottset (vertikal+horizontal, Warm/Kalt-Trennung), Ausführung 2 x 2 HE asym., 1,5 mm | 507702200 / 507702250 | IS-1 B700 H2200 | Q1 S. 30, A |
| Universal-Schottset (vertikal+horizontal, Warm/Kalt-Trennung), Ausführung 4 x 2 HE, 1,5 mm | 506802000 / 506802050 | IS-1 B800 H2000 | Q1 S. 30, A |
| Universal-Schottset (vertikal+horizontal, Warm/Kalt-Trennung), Ausführung 4 x 2 HE, 1,5 mm | 506802200 / 506802250 | IS-1 B800 H2200 | Q1 S. 30, A |
| Universal-Schottset (vertikal+horizontal, Warm/Kalt-Trennung), Ausführung 2 x 4 HE asym., 1,5 mm | 507802000 / 507802050 | IS-1 B800 H2000 | Q1 S. 30, A |
| Universal-Schottset (vertikal+horizontal, Warm/Kalt-Trennung), Ausführung 2 x 4 HE asym., 1,5 mm | 507802200 / 507802250 | IS-1 B800 H2200 | Q1 S. 30, A |
| Schottset für Schränke mit vertikalen Kabelmanagern, beidseitig bestückt (Schottboden T 400) | 506009000 / 506009050 | IS-1 B800 H2000 mit Kabelmanager vertikal | Q1 S. 35, A |
| Schottset für Schränke mit vertikalen Kabelmanagern, beidseitig bestückt (Schottboden T 400) | 506010000 / 506010050 | IS-1 B800 H2200 mit Kabelmanager vertikal | Q1 S. 35, A |
| Schottset für Schränke mit vertikalen Kabelmanagern, einseitig bestückt (Schottboden T 400) | 506009200 / 506009250 | IS-1 B700 H2000 mit Kabelmanager vertikal | Q1 S. 35, A |
| Schottset für Schränke mit vertikalen Kabelmanagern, einseitig bestückt (Schottboden T 400) | 506010200 / 506010250 | IS-1 B700 H2200 mit Kabelmanager vertikal | Q1 S. 35, A |
| Schottset für Schränke mit vertikalen Kabelmanagern, einseitig bestückt (Schottboden T 400) | 506009100 / 506009150 | IS-1 B800 H2000 mit Kabelmanager vertikal | Q1 S. 35, A |
| Schottset für Schränke mit vertikalen Kabelmanagern, einseitig bestückt (Schottboden T 400) | 506010100 / 506010150 | IS-1 B800 H2200 mit Kabelmanager vertikal | Q1 S. 35, A |

### Kabelmanagement (71)

| Name | Bestell-Nr. | passt zu | Beleg |
|---|---|---|---|
| C-Profilschienen 1,5 mm verzinkt (Paar), Montage am 25-mm-Raster | 506106000 | IS-1 Breite/Tiefe 600 | Q1 S. 31, A |
| C-Profilschienen 1,5 mm verzinkt (Paar), Montage am 25-mm-Raster | 506107000 | IS-1 Breite/Tiefe 700 | Q1 S. 31, A |
| C-Profilschienen 1,5 mm verzinkt (Paar), Montage am 25-mm-Raster | 506108000 | IS-1 Breite/Tiefe 800 | Q1 S. 31, A |
| C-Profilschienen 1,5 mm verzinkt (Paar), Montage am 25-mm-Raster | 506109000 | IS-1 Breite/Tiefe 900 | Q1 S. 31, A |
| C-Profilschienen 1,5 mm verzinkt (Paar), Montage am 25-mm-Raster | 506110000 | IS-1 Breite/Tiefe 1000 | Q1 S. 31, A |
| C-Profilschienen 1,5 mm verzinkt (Paar), Montage am 25-mm-Raster | 506112000 | IS-1 Breite/Tiefe 1200 | Q1 S. 31, A |
| Systemstreben 75 mm, 1,5 mm verzinkt (Paar) | 504000010 | IS-1 Breite/Tiefe 600 | Q1 S. 31, A |
| Systemstreben 75 mm, 1,5 mm verzinkt (Paar) | 504000130 | IS-1 Breite/Tiefe 700 | Q1 S. 31, A |
| Systemstreben 75 mm, 1,5 mm verzinkt (Paar) | 504000020 | IS-1 Breite/Tiefe 800 | Q1 S. 31, A |
| Systemstreben 75 mm, 1,5 mm verzinkt (Paar) | 506742500 | IS-1 Breite/Tiefe 900 | Q1 S. 31, A |
| Systemstreben 75 mm, 1,5 mm verzinkt (Paar) | 504000030 | IS-1 Breite/Tiefe 1000 | Q1 S. 31, A |
| Systemstreben 75 mm, 1,5 mm verzinkt (Paar) | 504000040 | IS-1 Breite/Tiefe 1200 | Q1 S. 31, A |
| Systemprofil vertikal 2,0 mm verzinkt (Paar) | 504000180 | IS-1 H2000 | Q1 S. 31, A |
| Systemprofil vertikal 2,0 mm verzinkt (Paar) | 504000190 | IS-1 H2200 | Q1 S. 31, A |
| Kabelrinne vertikal 1,5 mm, Fingerabstand 9,5 mm, Rundloch 4,8/6,5, Quadratloch 9,5 und 12 | 506102000 / 506102050 | IS-1 H2000 | Q1 S. 32, A |
| Kabelrinne vertikal 1,5 mm, Fingerabstand 9,5 mm, Rundloch 4,8/6,5, Quadratloch 9,5 und 12 | 506152000 / 506152050 | IS-1 H2000 | Q1 S. 32, A |
| Kabelrinne vertikal 1,5 mm, Fingerabstand 9,5 mm, Rundloch 4,8/6,5, Quadratloch 9,5 und 12 | 506202000 / 506202050 | IS-1 H2000 | Q1 S. 32, A |
| Kabelrinne vertikal 1,5 mm, Fingerabstand 9,5 mm, Rundloch 4,8/6,5, Quadratloch 9,5 und 12 | 506102200 / 506102250 | IS-1 H2200 | Q1 S. 32, A |
| Kabelrinne vertikal 1,5 mm, Fingerabstand 9,5 mm, Rundloch 4,8/6,5, Quadratloch 9,5 und 12 | 506152200 / 506152250 | IS-1 H2200 | Q1 S. 32, A |
| Kabelrinne vertikal 1,5 mm, Fingerabstand 9,5 mm, Rundloch 4,8/6,5, Quadratloch 9,5 und 12 | 506202200 / 506202250 | IS-1 H2200 | Q1 S. 32, A |
| Kabelführungsbügel SnapIn für Kabelrinne, Chrom, VE 10 | 507075350 | IS-1 Kabelrinne | Q1 S. 32, A |
| Kabelführungsbügel SnapIn für Kabelrinne, Chrom, VE 10 | 507110350 | IS-1 Kabelrinne | Q1 S. 32, A |
| Kabelführungsbügel SnapIn für Kabelrinne, Kunststoff, VE 10 | 507056350 | IS-1 Kabelrinne | Q1 S. 32, A |
| Systemträger für Kabeltrassen über dem Rack (Höhe 100 mm), an Dachschrauben | 506780400 | IS-1 T1000 | Q1 S. 32, A |
| Systemträger für Kabeltrassen über dem Rack (Höhe 100 mm), an Dachschrauben | 506780450 | IS-1 T1200 | Q1 S. 32, A |
| Kabelmanager vertikal 41 HE, Kanal 90 x 112 mm, Kabelfinger 1 HE x 78 mm, 18 Finger 5-fach, 2 Deckel | 506001000 / 506001050 | IS-1 B700 (asym.) / B800, H2000 | Q1 S. 33, A |
| Kabelmanager vertikal 45 HE, Kanal 90 x 112 mm, Kabelfinger 1 HE x 78 mm, 18 Finger 5-fach, 2 Deckel | 506002000 / 506002050 | IS-1 B700 (asym.) / B800, H2200 | Q1 S. 33, A |
| Tiefentraverse, Innenmaß 60 x 67, Einschubtiefe 547–747 | 506003000 / 506003050 | IS-1 mit Kabelmanager vertikal / 19"-Lochwinkel | Q1 S. 33, A |
| Quertraverse, Innenmaß 60 x 67 | 506004000 / 506004050 | IS-1 mit Kabelmanager vertikal | Q1 S. 33, A |
| 19"-Kabelmanager horizontal 1 HE (4 Finger 5-fach, Deckel) | 506005000 / 506005050 | alle 19"-Racks | Q1 S. 34, A |
| 19"-Kabelmanager horizontal 2 HE | 506006000 / 506006050 | alle 19"-Racks | Q1 S. 34, A |
| 19"-Überlängenablage 1 HE, 400 x 30 x 100 | 506007000 / 506007050 | 19"-Kabelmanager | Q1 S. 34, A |
| 19"-Überlängenablage 2 HE, 400 x 73 x 100 | 506008000 / 506008050 | 19"-Kabelmanager | Q1 S. 34, A |
| Bürstenleisten für Traverse, VE 2 | 506011000 | Traverse | Q1 S. 35, A |
| Bürstenleisten für Kabelmanager, VE 10 | 506012000 | Kabelmanager vertikal | Q1 S. 35, A |
| Abdeckplatten für Kabeldurchführungen (5 Stück) | 506013000 / 506013050 | Kabelmanager vertikal, Überlängenablage 2 HE | Q1 S. 35, A |
| Überlängenriegel für rückseitigen Ablagekanal der vertikalen Kabelmanager, 0,75 mm | 506014050 | Kabelmanager vertikal | Q3 S. 35, A |
| Kabelführungssprossen 5 HE, VE 4, seitlich an 19"-Lochwinkel (IS-1 oder PX), min. Rangierraum 162 | 506015000 | IS-1, PX | Q1 S. 36, A |
| Kabelführungssprossen 41 HE, VE 1, seitlich an 19"-Lochwinkel (IS-1 oder PX), min. Rangierraum 162 | 506016000 | IS-1, PX | Q1 S. 36, A |
| Kabelführungssprossen 45 HE, VE 1, seitlich an 19"-Lochwinkel (IS-1 oder PX), min. Rangierraum 162 | 506017000 | IS-1, PX | Q1 S. 36, A |
| 19"-Rangierpanel 1 HE mit 5 Kunststoffbügeln, Bügeltiefe 56 | 7970000 / 7970050 | alle 19"-Racks | Q1 S. 78/79, A |
| 19"-Rangierpanel 1 HE, pulverbeschichtete Bügel 70 x 40 | 7979100 / 7979250 | alle 19"-Racks | Q1 S. 78/79, A |
| 19"-Rangierpanel 2 HE, Bügel 110 x 80 (min. Rangierraum 137) | 7979120 / 7979130 | alle 19"-Racks | Q1 S. 78/79, A |
| 19"-Rangierpanel 1 HE, Stahlbügel verchromt, Tiefe 75 (einfach) | 7979000 / 7979050 | alle 19"-Racks | Q1 S. 78/79, A |
| 19"-Rangierpanel 1 HE, Stahlbügel verchromt, Tiefe 110 (doppelt) | 7979600 / 7979650 | alle 19"-Racks | Q1 S. 78/79, A |
| 19"-Rangier-Durchführpanel 1 HE, 3 Bügel + 2 Bürstendurchführungen | 7979200 / 7979350 | alle 19"-Racks | Q1 S. 78/79, A |
| 19"-Rangierpanel 1 HE mit Überlängenablage, 10 Bügel in 25-mm-Schritten | 7979800 / 7979850 | alle 19"-Racks | Q3 S. 25, A |
| Kabelführungsbügel Stahl 5 mm verzinkt, T x B 330 x 90, VE 5 | 7968400 | IS-1, PX | Q1 S. 79, A |
| Kabelführungsbügel Stahl 5 mm verzinkt, T x B 220 x 82, VE 10 | 7968100 | IS-1, PX | Q1 S. 79, A |
| Kabelführungsbügel Stahl 5 mm verzinkt, T x B 170 x 82, VE 10 | 7968200 | IS-1, PX | Q1 S. 79, A |
| Kabelführungsbügel Stahl 5 mm verzinkt, T x B 112 x 82, VE 10 | 7968300 | IS-1, PX | Q1 S. 79, A |
| Kabelführungsbügel Kunststoff, Tiefe 120, Höhe 60, VE 10 | 7969050 | IS-1, PX | Q1 S. 79, A |
| Kabelführungsbügel Kunststoff, Tiefe 80, Höhe 60, VE 10 | 7969550 | IS-1, PX | Q1 S. 79, A |
| Bügelschellen für C-Profilschiene, Spannbereich 8-12 mm, VE 10 | 7908120 | C-Profilschienen IS-1/PX | Q1 S. 79, A |
| Bügelschellen für C-Profilschiene, Spannbereich 12-16 mm, VE 10 | 7912160 | C-Profilschienen IS-1/PX | Q1 S. 79, A |
| Bügelschellen für C-Profilschiene, Spannbereich 16-22 mm, VE 10 | 7916220 | C-Profilschienen IS-1/PX | Q1 S. 79, A |
| Bügelschellen für C-Profilschiene, Spannbereich 22-28 mm, VE 10 | 7922280 | C-Profilschienen IS-1/PX | Q1 S. 79, A |
| Bügelschellen für C-Profilschiene, Spannbereich 28-34 mm, VE 10 | 7928340 | C-Profilschienen IS-1/PX | Q1 S. 79, A |
| Bügelschellen für C-Profilschiene, Spannbereich 34-40 mm, VE 10 | 7934400 | C-Profilschienen IS-1/PX | Q1 S. 79, A |
| Bügelschellen für C-Profilschiene, Spannbereich 40-46 mm, VE 10 | 7940460 | C-Profilschienen IS-1/PX | Q1 S. 79, A |
| Kabelclips für C-Profilschiene, 4 Stück | 7760000 | C-Profilschienen | Q1 S. 79, A |
| Klettverschluss-Kabelbinder 13 x 250 mm, VE 10 | 7998000 | allgemein | Q1 S. 80, A |
| PX C-Profilschienen 1,5 mm verzinkt (Paar), Breite/Tiefe 600/600 | 705350600 | PX Rack | Q1 S. 60, A |
| PX C-Profilschienen 1,5 mm verzinkt (Paar), Breite/Tiefe 800/800 | 705350800 | PX Rack | Q1 S. 60, A |
| PX C-Profilschienen 1,5 mm verzinkt (Paar), Breite/Tiefe 1000 | 705351000 | PX Rack | Q1 S. 60, A |
| PX C-Profilschienen 1,5 mm verzinkt (Paar), Breite/Tiefe 1200 | 705351200 | PX Rack | Q1 S. 60, A |
| PX Systemstreben 75 mm (Tiefenstreben, Paar) | 705750600 | PX T600 | Q1 S. 60, A |
| PX Systemstreben 75 mm (Tiefenstreben, Paar) | 705750800 | PX T800 | Q1 S. 60, A |
| PX Systemstreben 75 mm (Tiefenstreben, Paar) | 705751000 | PX T1000 | Q1 S. 60, A |
| PX Systemstreben 75 mm (Tiefenstreben, Paar) | 705751200 | PX T1200 | Q1 S. 60, A |
| Kabelabfangschiene Gehäusebreite 570, 1,25 mm verzinkt – nicht Slimline | 7110150 | NT Box B570 | Q1 S. 77, A |

### Licht (8)

| Name | Bestell-Nr. | passt zu | Beleg |
|---|---|---|---|
| Innenleuchte 0,5 HE LED 7,2 W, 945 lm, 448 x 54,5 x 26 | 7764200 | alle Racks | Q1 S. 81, A |
| Türkontaktschalter für Innenleuchte 0,5 HE | 7763700 | Innenleuchte 7764200/7764100 | Q1 S. 81, A |
| Innenleuchte 0,5 HE Leuchtstoffröhre 8 W, 400 lm, 448 x 54,5 x 26 | 7764100 | alle Racks | Q3 S. 50, A |
| Innenleuchte 1 HE LED 15 W mit Servicesteckdose, 482 x 89 x 44 | 7764300 | alle 19"-Racks | Q3 S. 50, A |
| Innenleuchte 1 HE – Anschlusskabel 2 m | 7764310 | Innenleuchte 7764300 | Q3 S. 50, A |
| Innenleuchte 1 HE – Anschlusskabel 3,5 m | 7764320 | Innenleuchte 7764300 | Q3 S. 50, A |
| Innenleuchte 1 HE – Verbindungsleitung 2,2 m | 7764330 | Innenleuchte 7764300 | Q3 S. 50, A |
| Innenleuchte 1 HE – Türkontaktschalter | 7764340 | Innenleuchte 7764300 | Q3 S. 50, A |

### Fachboden/Schublade (12)

| Name | Bestell-Nr. | passt zu | Beleg |
|---|---|---|---|
| 19"-Fachboden fest mit Frontbefestigung 1 HE, Tableau 445 x 250, 15 kg | 7750250 / 7750260 | alle 19"-Racks, NT Box laut Kompatibilitätsmatrix (s. regeln/offen) | Q1 S. 83, A |
| 19"-Fachboden fest mit Frontbefestigung 2 HE, Tableau 445 x 400, 40 kg | 6750000 / 6750050 | alle 19"-Racks, NT Box laut Kompatibilitätsmatrix (s. regeln/offen) | Q1 S. 83, A |
| 19"-Fachboden Vollauszug mit Frontbefestigung 2 HE, Tableau 420 x 400, 40 kg | 6750500 / 6750550 | alle 19"-Racks, NT Box laut Kompatibilitätsmatrix (s. regeln/offen) | Q1 S. 84, A |
| 19"-Fachboden fest 1 HE (2 Ebenen), 448 x 400, ET 447–647, 120 kg | 6550400 / 6550450 | alle 19"-Racks, NT Box laut Kompatibilitätsmatrix (s. regeln/offen) | Q1 S. 84, A |
| 19"-Fachboden fest 1 HE (2 Ebenen), 448 x 500, ET 522–747, 120 kg | 6550500 / 6550550 | alle 19"-Racks, NT Box laut Kompatibilitätsmatrix (s. regeln/offen) | Q1 S. 84, A |
| 19"-Fachboden fest 1 HE (2 Ebenen), 448 x 600, ET 622–847, 120 kg | 6550600 / 6550650 | alle 19"-Racks, NT Box laut Kompatibilitätsmatrix (s. regeln/offen) | Q1 S. 84, A |
| 19"-Fachboden Vollauszug (2 Ebenen), 422 x 400, ET 422–672, 50 kg | 6757500 / 6757550 | alle 19"-Racks, NT Box laut Kompatibilitätsmatrix (s. regeln/offen) | Q1 S. 84, A |
| 19"-Fachboden Vollauszug (2 Ebenen), 422 x 500, ET 522–772, 50 kg | 6758500 / 6758550 | alle 19"-Racks, NT Box laut Kompatibilitätsmatrix (s. regeln/offen) | Q1 S. 84, A |
| 19"-Fachboden Vollauszug (2 Ebenen), 422 x 600, ET 522–772, 50 kg | 6760500 / 6760550 | alle 19"-Racks, NT Box laut Kompatibilitätsmatrix (s. regeln/offen) | Q1 S. 84, A |
| 19"-Schwerlastfachboden Vollauszug, 410 x 500, Einbauhöhe 59 mm (1 1/3 HE), ET 522–772, 100 kg | 6796000 / 6796050 | alle 19"-Racks, NT Box laut Kompatibilitätsmatrix (s. regeln/offen) | Q1 S. 85, A |
| 19"-Dokumentenschublade 1 HE, außen 482,6 x 485, innen 415 x 420 x 35, max. Einschubtiefe 640, 20 kg | 7963500 / 7963550 | alle 19"-Racks, NT Box laut Kompatibilitätsmatrix (s. regeln/offen) | Q1 S. 85, A |
| 19"-Dokumentenschublade 2 HE, außen 482,6 x 395, innen 408 x 387 x 78, 20 kg | 7540500 / 7800015 | alle 19"-Racks, NT Box laut Kompatibilitätsmatrix (s. regeln/offen) | Q1 S. 85, A |

### Sonstiges (1)

| Name | Bestell-Nr. | passt zu | Beleg |
|---|---|---|---|
| Schaltplantasche DIN A4, selbstklebend, 264 x 236 x 32,5 | 7964500 | alle Racks | Q1 S. 86, A |

### Schloss/Griff (10)

| Name | Bestell-Nr. | passt zu | Beleg |
|---|---|---|---|
| Schwenkgriff e-lock Wireless 13,56 MHz – Griffkorpus schwarz, Schwenkhebel weißaluminium | 7809010 | IS-1 Türen (Schwenkhebel-Ausschnitt) | Q1 S. 44–46, A |
| Schwenkgriff e-lock Wired 13,56 MHz – Griffkorpus schwarz, Schwenkhebel weißaluminium | 7809000 | IS-1 Türen (Schwenkhebel-Ausschnitt) | Q1 S. 44–46, A |
| Schwenkgriff e-lock Stand-Alone 13,56 MHz – Griffkorpus schwarz, Schwenkhebel weißaluminium | 7809020 | IS-1 Türen (Schwenkhebel-Ausschnitt) | Q1 S. 44–46, A |
| Schwenkgriff e-lock 1150 mit RJ45 – Griffkorpus schwarz, Schwenkhebel weißaluminium | 7809030 | IS-1 Türen (Schwenkhebel-Ausschnitt) | Q1 S. 44–46, A |
| Schwenkgriff e-lock 1150 12 V – Griffkorpus schwarz, Schwenkhebel weißaluminium | 7809040 | IS-1 Türen (Schwenkhebel-Ausschnitt) | Q1 S. 44–46, A |
| Schwenkgriff e-lock 1150 24 V – Griffkorpus schwarz, Schwenkhebel weißaluminium | 7809070 | IS-1 Türen (Schwenkhebel-Ausschnitt) | Q1 S. 44–46, A |
| Transponderkarte RFID 13,56 MHz | 7809300 | IS-1 Türen (Schwenkhebel-Ausschnitt) | Q1 S. 44–46, A |
| Anschlussoption Türkontakt e-lock inkl. 2 m Kabel | 507809320 | IS-1 Türen (Schwenkhebel-Ausschnitt) | Q1 S. 44–46, A |
| Türkontakt e-lock 1150 | 7809390 | IS-1 Türen (Schwenkhebel-Ausschnitt) | Q1 S. 44–46, A |
| Griff für Profilhalbzylinder (DIN 18252/EN 1303), Lochdurchmesser 22, RAL 9005; Schließdaumen 3–5 Uhr | 7100010 | alle NT Box Varianten | Q1 S. 76, A |

### Befestigung (1)

| Name | Bestell-Nr. | passt zu | Beleg |
|---|---|---|---|
| Montageset Wandbefestigung: 4 Schrauben DIN 571 5 x 60, 4 Scheiben, 4 Dübel 6 mm, 4 Wandabstandshalter 13 mm | 7100900 | NT Box, NT Mini Rack | Q1 S. 76, A |

### Kabeleinführung (1)

| Name | Bestell-Nr. | passt zu | Beleg |
|---|---|---|---|
| Flanschplatte geschlossen (statt Bürstenleiste), RAL 7035 – nicht Slimline | 7100800 | NT Box (nicht Slimline) | Q1 S. 76, A (Q2 S. 33: 1,50 mm) |

## 6. Konfigurationsregeln

| Wenn | Dann | Beleg |
|---|---|---|
| IS-1 Bestellnummer | B 5 T W HH TT F R S C: T Schrankart (0 Server, 1 IP54, 2 Colo 2-fach, 3 Colo 3-fach, 5 Netzwerk, 6 Netzwerk mit Aktivlüfter), W Breite (6/7/8 = 600/700/800), HH Höhe (12/18/20/22), TT Tiefe (06/08/09/10/12), F/R Tür vorne/hinten (0 ohne, 1 Sicht, 2 geschlossen, 3 belüftet, 4 Sicht 2-teilig, 5 geschlossen 2-teilig, 6 belüftet 2-teilig, 7 Rückwand), S Seitenwände (0/2), C Farbe (0 = RAL 7035, 5 = RAL 9005) | Q1 S. 15, A |
| IS-1 Türcode 4 oder 6 (Sicht/belüftet 2-teilig) | nur ab Rackhöhe 2000 mm | Q1 S. 15 (*), A |
| IS-1 Tür 2-teilig (Zubehör) | nur Breite 800 (Tabellen Q1 S. 25) | Q1 S. 25, A |
| IS-1 Komplettschrank Höhe 1200 | Türen mit 2-Punkt-Verriegelung, sonst 4-Punkt | Q1 S. 17/19/23, A |
| IS-1 Dach 2-teilig, Breite 600 | keine seitliche Kabeleinführung (erst ab B700) | Q1 S. 17/19/24, A |
| IS-1 Dach 2-teilig, Tiefe 600 | max. 4 Lüfter (sonst max. 6) | Q1 S. 24, A |
| IS-1 Dach IP54 mit Distanzbolzen 506715000 | Schutzart sinkt auf IP10 | Q1 S. 24, A |
| IS-1 Seitenwand, Höhe >= 1800 und Tiefe >= 1000 | Seitenwand vertikal geteilt (2 Felder je Seite) | Q1 S. 26, A |
| IS-1 Lenkrollen 506790300 | nicht mit Sockel | Q1 S. 28, A |
| IS-1 Schwerlastrollen 506790400 | nicht mit Sockel und nicht mit Bodenmodul | Q3 S. 44/45, Q1 S. 27, A |
| IS-1 Bodenmodul zusammen mit Universal-Schottset | Bodenmodul-Tiefe = Schranktiefe − 400 mm bestellen | Q1 S. 27/30, A |
| IS-1 19"-Lochwinkel bestellen | je 19"-Ebene 1 VE Einbausatz der Schrankbreite (B600 Winkel am Rahmenprofil; B700/800 Querträger, symmetrisch oder asymmetrisch); Ebenen im 25-mm-Raster verschiebbar | Q1 S. 29, A |
| IS-1 Komplettschrank Breite 700 | 19"-Lochwinkel asymmetrisch rechts | Q1 S. 18, A |
| Kabelmanager vertikal | nur B700 (asymmetrisch) und B800; nicht mit durchgehenden Systemstreben/C-Profilschienen; min. Rangierraum 162 mm (19"-Ebene bis Tür bzw. Schrankvorderkante) | Q1 S. 33, A |
| 19"-Kabelmanager horizontal | min. Rangierraum 162 mm, bei 2-teiligen Türen mit Innenverriegelung 187 mm | Q1 S. 34, A |
| Kabelführungssprossen | min. Rangierraum 162 mm | Q1 S. 36, A |
| Rangierpanel mit Bügeltiefe 110 | min. Rangierraum 137 mm | Q1 S. 78, A |
| Systemstreben/C-Profilschienen über ganze Tiefe | nicht mit Universal-Schottblenden | Q1 S. 31, A |
| Rangierraum hinten (C-Profil/Systemstrebe wählen) | Rangierraum bis 112 → Länge 800 (T1000) / 1000 (T1200); bis 212 → 700/900; bis 312 → 600/800 | Q1 S. 31, A |
| Anreihung IP54, mit Einhausung oder SideCooler | Anreihsatz mit Abdichtmaterial 506790200; einfache IP20-Anreihung: 506790100 | Q1 S. 30, A |
| Trennwand nachträglich einbauen | Anreihverbinder lösen | Q1 S. 26, A |
| IS-1 Netzwerkrack 47 HE | Sockel H100 lose beigelegt | Q1 S. 17, A |
| Colocationrack Breite 600 | Kabeleinführung nur von unten (oben auf Anfrage); Dach einteilig geschlossen. B800: unten und oben, Dach mit Kabeleinführung | Q1 S. 21, A |
| Colocationrack Tiefe 1200 und Breite 600 | Rahmenabstand vorne 162 statt 112 mm | Q1 S. 21 Tabelle, A |
| PX Tür als Seitenwand | nur bei Schranktiefe 600 oder 800 | Q1 S. 60, A |
| PX seitliche Kabeleinführung (Dach und Boden) | nur Breite 800; Länge LB 400 bei T600, sonst 600 | Q1 S. 53/55, A |
| PX Lüftervorbereitung | max. 4 Lüfter bei Tiefe 600, 6 bei 800/1000 | Q1 S. 55/57 Tabellen, A |
| PX Sockel | zwei Sockel stapelbar | Q1 S. 61, A |
| PX Rücktür zweiflügelig | nur 800 x 2000 (Tabellen Q1 S. 55/59) | Q1 S. 55/59, A |
| PX Nummer letzte Stelle | 2 = 4 Lochwinkel, 1 = 2 Lochwinkel (nur vorne, kein Ebenenabstand) | Q1 S. 57 Tabelle, C (aus Tabelle abgeleitet, kein Nomenklaturtext) |
| PX/NT Farbe | nur RAL 7035 | Q1 S. 60/61/64, Q2 S. 8, A |
| NT Fachboden/Dokumentenschublade mit * (Montage an 2 Ebenen) | zweite 19"-Ebene nötig (NT-Lochwinkel 71000HH) | Q1 S. 74/75, A |
| NT Box Slimline | keine Flanschplatten, keine Kabelabfangschiene, keine zweite 19"-Ebene | Q1 S. 76/77, A |
| NT Tür geschlossen | Seitenwände nicht abnehmbar; nach Öffnen + Entfernen des roten Sicherungsrings Tür abnehmbar, dann Seitenwände werkzeuglos nach vorn ziehbar | Q1 S. 67, A |
| NT Griff für Profilhalbzylinder 7100010 | Schließdaumen des Zylinders muss in 3–5-Uhr-Stellung schließen | Q1 S. 76, A |
| SnapIn-Blindblenden/Kabeleinführblende | nur für Lochwinkel mit 9,5-mm-Quadratlochung | Q1 S. 82/83, A |
| Gleitschienen einhängbar 7777210 | nur IS-1 ab Juli 2016 | Q1 S. 86, A |
| Fachboden fest 1 HE / Vollauszug (2 Ebenen) | passende Tiefe nach Ebenenabstand wählen (ET-Bereiche siehe zubehör) | Q1 S. 84/85, A |
| Sockelgestell IS-1 | Höhen 200 und 300 kombinierbar: 200–600 mm in 100-mm-Schritten | Q4 S. 1/2, A |
| NT Fachboden-Kompatibilität | Hakenmatrix nicht lesbar; Sekundärauswertung: 6750000/050 und 6750500/550 nur T500/T600 vormontiert, Flat-Pack, 3-teilig; 7750250/260 alle ausser Slimline; 6550400/450 und 6757500/550 nur vormontiert T600 (?); 7540500/7800015 T500/T600, Flat-Pack, 3-teilig; Slimline keine | Q7 (Archiv A §8.9 aus Q3 S. 190/191), C – Original in offen |

## 7. Konstruktion (für 3D)

Koordinaten-Hinweis der Bibliothek (Q6): Blender mm, Z nach oben, Front −Y; glTF Y nach oben, Front +Z.

**So funktioniert ein IS-1:** Der Grundrahmen trägt alles. Die 19"-Lochwinkel sitzen auf Einbauwinkeln (B600) oder Querträgern (B700/800) und lassen sich im 25-mm-Raster in der Tiefe verschieben. Rahmenabstand vorne 112 mm = Platz zwischen Rahmenvorderkante und vorderer 19"-Ebene (Rangierraum), Ebenenabstand 347–747 = Abstand vordere zu hinterer Ebene. Türen hängen außen am Rahmen (deshalb 240° Öffnung freistehend), werden über einen Schwenkhebelgriff mit Profilhalbzylinder 30/10 und Stangenverriegelung an 4 Punkten (H1200: 2) geschlossen. Seitenwände (0,75 mm) werden außen verschraubt, optional mit Vorreiber (Drehriegel mit Schlüssel) oder Innenverriegelung. Das Dach ist zweiteilig, damit es auch mit eingeführten Kabeln montiert werden kann; Ausbrüche sind vorgelasert (Spalt ca. 0,2 mm). Unten steht der Rahmen auf 4 Stellfüßen (M12) oder auf einem Sockel; Lenkrollen ersetzen die Füße. Angereihte Schränke werden mit 6 Verbindern innerhalb der Rahmen gekoppelt, optional mit EPDM-Dichtung (für IP54/Einhausung).

**PX:** Verkleidung (Türen, Seiten-/Rückwände 0,75 mm) liegt innerhalb des Rahmens, Lochwinkel auf Tiefenträgern, Türen 1-Punkt mit Vorreiber. **NT Box:** Tür (ESG 4 mm) mit Scharnierstiften, Anschlag umsteckbar, nach Abziehen eines roten Sicherungsrings abnehmbar; dann Seitenwände werkzeuglos nach vorn ziehen; Rückwand als Bohrschablone für die Wandmontage.

| Bauteil | Beschreibung | Klasse | Quelle | für 3D |
|---|---|---|---|---|
| IS-1 Höhenkette | Gestell-Nennhöhe N: Außenmaß A = N − 1, Innenmaß B = N − 88 (25 HE/1200: 1199/1112; 38/1800: 1799/1712; 43/2000: 1999/1912; 47/2200: 2199/2112) | A | Q3 S. 12 (Q1 S. 15 Höhentabelle verdruckt, s. konflikte) | Rahmenhöhe = A; lichtes Innenmaß B; 47 HE x 44,45 = 2089,15 < 2112 → Rest 22,85 für HE-Nullpunkt/Rahmen (Lage offen) |
| IS-1 Breitenkette | Nennbreite N: Rahmen außen C = N − 3, innen D = N − 90, Stellfußabstand E = N − 65,5 (300/600/700/800/1000*/1200*) | A | Q1 S. 15 Tabelle; Q5 S. 21 bestätigt 297/597/697/797 und 234,5/534,5/634,5/734,5 | Rahmenprofilbreite je Seite (C − D)/2 = 43,5 (C); Fußachse (C − E)/2 = 31,25 vom Rahmenaußenrand (C) |
| IS-1 Tiefenkette | Nenntiefe N: Rahmen außen F = N − 3, innen G = N − 90, Stellfußabstand H = N − 65,5 (600–1200, 1400*) | A | Q1 S. 15 Tabelle | Profiltiefe je Seite 43,5 (C) |
| IS-1 Zuschläge zum Rahmen | Dach ohne Schrauben +4,5, mit Linsenschrauben +10,5; je Seitenwand +4,5; je Tür +6; Stellfüße min. +16; je Trennwand bzw. ohne Seitenwand +3 (SideCooler-Manual) | A | Q1 S. 15; Q5 S. 21 | Gesamtmaß = Rahmen + Zuschläge (C); Türen/Seitenwände liegen außen auf dem Rahmen |
| IS-1 Grundrahmen | zerlegbar, geschweißt + geschraubt, Stahlblech 1,5 mm, umlaufende 25-mm-Rasterlochung, pulverbeschichtet | A | Q1 S. 14/16/18 | Profilquerschnitt, Kantradien und Lochform des 25-mm-Rasters unbelegt (D) – s. offen |
| 19"-Ebene (Norm) | 1 HE = 44,45; Lochmitten je HE bei 6,35 / 22,225 / 38,1 (Abstände 15,875/15,875/12,7); Lochmittenabstand horizontal 465,1; Frontplattenbreite 482,6 | A | N1 (EIA-310-D/IEC 60297), Q1 S. 17/29 | Lochraster der Lochwinkel; HE-Nullpunkt relativ zum Rahmen offen |
| IS-1 19"-Lochwinkel | Stahlblech 2,0 mm FVZS350GD+Z275MAC verzinkt, vorn 9,5-mm-Quadratlochung (Materialoffset für Käfigmuttern), seitlich Vierkantlochung, HE-Raster gestanzt, gedruckte gegenläufige HE-Zahlen (von unten beginnend) | A | Q1 S. 18/29 | Seitenlochung als waagrechte Langlöcher sichtbar (B, Bild 71fe480eb56b7e0a.png); Querschnitt (Schenkellängen) offen |
| IS-1 Rahmenabstand vorne / Ebenenabstand | Rahmenabstand vorne 112 (Colo T1200 B600: 162); Ebenenabstand (vordere zu hinterer 19"-Ebene) 347/547/647/747; Ebenen im 25-mm-Raster tiefenvariabel | A | Q1 S. 16/17/19/21/23 | Interpretation: Rahmenvorderkante → Lochfläche vordere Ebene = 112 (C). Prüfung T1000: 112 + 747 = 859 < 997 (C) |
| PX Maße | Gesamthöhe 1210/1610/2010 (25/34/43 HE); nutzbare Einbaubreite NB 491 (B600) / 691 (B800); nutzbare Einbauhöhe NH 1112,5/1512,5/1912,5; Stellfußabstand BF = Breite − 37,5, TF = Tiefe − 37,5; seitliche Kabeleinführung LB 400 (T600) / 600 | A | Q1 S. 53 Tabelle/Zeichnung | Breite/Tiefe = Außenmaß (Verkleidung innenliegend, Q1 S. 52); Fußachse 18,75 vom Rand (C) |
| PX Dach | Lüfterfeld mit 6 achteckigen Ausbrüchen (2 x 3), Bürstenfeld hinten, seitliches Bürstenfeld zum Ausbrechen (nur B800, Länge LB); Fensterbreite Sichttür 404 laut Zeichnung | B | Q1 S. 53 Zeichnung (drawings/IT_Rack_D_p053.png) | Lage/Größe der Felder nur schematisch – Vermessung offen |
| PX Rahmen/Verkleidung | komplett zerlegbar, Verkleidung innenliegend, Lochwinkel an Tiefenträgern (PX 2.0), Seitenwände verschraubt, Sockel nicht integriert (Zubehör), 25-mm-Raster seitlich | A | Q1 S. 52/55, Q2 S. 8 | Tiefenträger-Querschnitt offen |
| IS-1 Tür | Türblatt Stahlblech 1,5 mm (Colo 1,0–1,25), Schwenkhebelgriff mit Profilhalbzylinder 30/10 (DIN 18252/EN 1303), Schließung EK333, 4-Punkt-Stangenverriegelung (H1200: 2-Punkt); Öffnungswinkel 240° freistehend, 180° angereiht | A | Q1 S. 14/18/25 | Drehachse außen am Rahmen (240° ergibt sich nur bei außen liegendem Scharnier, C) |
| IS-1 Scharniere/Anschlag | Fotos: Tür rechts angeschlagen, 3 schwarze Scharnierblöcke (oben/Mitte/unten), Griff links etwa auf halber Höhe; Colo-Abteiltüren je 2 Scharniere rechts, Griff links | B | Q8 Fotos rack-server.webp, rack-colocation.webp; Q9 | Anschlagwechsel für IS-1 nicht belegt (offen); Scharnierlage z offen |
| Perforation IS-1 (Wabe) | Hexagonallochung SW 6-6.7: Sechskantloch Schlüsselweite 6 mm, Teilung 6,7 mm; freier Querschnitt 81 % (Rechnung (6/6,7)^2 = 80,2 %) | A | Q1 S. 18/25 (Rechnung C) | Feld mit glattem Rand (B, Foto); Orientierung im Katalogbild abeab1d3d49e0de2.jpg: Spitzen oben/unten, Reihen horizontal versetzt (B, Bildausrichtung zur Tür unbelegt) |
| Perforation PX (Rundloch) | Rv 3,8-4,5: Rundloch D 3,8 mm, versetzt (60°), Teilung 4,5 mm; frei 64,7 % (Rechnung 0,9069 x (3,8/4,5)^2 = 64,7 %) | A | Q1 S. 59 (Rechnung C) | Zubehörtext nennt 'Wabenlochung' (s. konflikte) |
| PX Tür | Stahlblech 0,75 mm, innenliegend, Schwenkhebel + EK333 (gegen PHZ 30/10 tauschbar), 1-Punkt-Verriegelung mit Vorreiber; Rücktür zweiflügelig 2-Punkt; Glas ESG 3 mm | A | Q1 S. 55/59/60 | Fotos: Glastür rechts angeschlagen, Griff links (B, rack-px.webp) |
| IS-1 Seitenwand | Stahlblech 0,75 mm, außen verschraubt, optional Vorreiber/Innenverriegelung; ab H1800 und T1000 vertikal geteilt; Anreihung mit montierten Seitenwänden möglich; IP20 und IP54 | A | Q1 S. 26/30, Q3 S. 43 | Schraubpunkte und Teilungsfuge (Mitte?) offen |
| IS-1 Dach 2-teilig | Stahlblech 1,5 mm, hinterer Ausbruch mit Bürstenleiste, seitliche vorgelaserte Ausbrüche ab B700, Ausbrüche für max. 6 Lüfter (T600: 4), Laserspalt ca. 0,2 mm | A | Q1 S. 24 | Lage und Größe aller Ausbrüche offen |
| IS-1 Dach IP54 | einteilig, geschlossen, 1,5 mm; mit Distanzbolzen anhebbar (IP10) | A | Q1 S. 24 | Bolzenlänge offen |
| IS-1 Boden | Komplettschrank: offener Bodenrahmen; Bodenmodul: 2 Auflageleisten 2,0 + 3–6 Bodenbleche 1,5, mit/ohne Bürstenleiste | A | Q1 S. 17/27 | Blechbreiten offen |
| IS-1 Sockel | H100: 4 Sockelecken + 4 Blenden; H200: 2 Tiefenprofile + 4 Blenden; Blenden 1,5 mm geschlossen oder passiv belüftet (Fotos: 2 Bänder Lüftungsschlitze), Stellfüße unter dem Sockel | A | Q1 S. 27; Schlitzbild B (Q8 rack-netzwerk.webp) | Schlitzmaß offen |
| IS-1 Stellfuß/Rollen | Stellfuß D60, M12 x 25, Höhe min. 16; Lenkrollen Bodenfreiheit 100, 300 kg; Schwerlastrollen ca. 55, 7500 N | A | Q1 S. 15/28, Q3 S. 45 | Fußachse 31,25 vom Rahmenrand (C) |
| Erdung | IS-1: Erdungsset 4 x 300 + 4 x 150 mm, 6 mm2, zentraler Erdungspunkt; Erdungsbolzen M8 x 25 auf 2-mm-Lasche; PX: 4 x 240 mm | A | Q1 S. 29/61/82 | Lage Erdungspunkt offen |
| Anreihung IS-1 | Verbinder innerhalb der Rahmen (beeinflussen 19"-Ebene nicht): 6 Distanzhülsen, 6 Gewindebuchsen, 6 Schrauben DIN 912; Dichtung U-Profil EPDM 6,6 m | A | Q1 S. 30 | Rahmen-zu-Rahmen-Abstand angereiht = 2 x 3 (Zuschlag 'ohne Seitenwand') laut Q5 (C) |
| Trennwand | 1,0 mm verzinkt, je oben/unten 6 Knock-outs D26 und 2 Knock-outs D7 | A | Q1 S. 26 | Lage der Knock-outs offen |
| NT Box Korpus | Korpus 1,25, Tür ESG 4 mm, Seitenwände 0,75 passiv belüftet, Lochwinkel 1,5 verzinkt; Türöffnung 110°; Anschlagwechsel über Scharnierstifte in Halterungen; roter Sicherungsring; Rückwand als Bohrschablone; Kabelabfangschiene in Rückwand | A | Q1 S. 64/65/67 | Foto: Seitenwand mit Schlitzreihen oben/unten + Rundlochfeld, Schlüsselloch-Wandbohrungen in Rückwand (B, Bild 4330e7597d2d26ad.png) |
| NT Kabeleinführung | Dach und Boden mit Bürstenleiste; 35 x 400 (Tiefe x Länge) | A | Q1 S. 65, Q2 S. 18 (dort auch 90 x 400, s. konflikte) | Lage mittig/hinten offen |
| NT Innenmaß | nutzbar = Boxtiefe − 55; 3-teilig Einbautiefe Mittelteil 445; Mini Rack 545; Slimline 480 | A | Q1 S. 65/68/70/72 |  |
| NT 3-teilig | Wandteil 150 mm fest, Mittelteil 500 mm schwenkbar; Wandteil Vorreiber + Doppelbartverschluss; Glastür Vorreiber + EK333 | A | Q1 S. 68 | Schwenkachse/Seite des Mittelteils offen |
| NT Slimline | Winkeltür hinten abnehmbar 1,25 mm mit Schloss, passiv belüftet; Kabeleinführung 90 x 45 (optional 90 x 90) | A | Q1 S. 72 | Geometrie der Winkeltür offen |
| NT Wandmontage | Wandabstandshalter 13 mm, Schrauben DIN 571 5 x 60, Dübel 6 mm | A | Q1 S. 76 | Bohrbild offen |
| Sockelgestell IS-1 | Höhenmodule 200 und 300 kombinierbar bis 600, abnehmbare Blenden, Traglast bis 2000 kg | A | Q4 | Konstruktion/Maße ausserhalb Höhe offen |
| Farbtöne für Darstellung | RAL 7035 ≈ #CDCFCC, RAL 9005 ≈ #0E0E10 (Bildschirmwerte der Bibliothek, keine Herstellerangabe) | C | Q6 parameters.json | Struktur: PX 'glatt' (Q2 S. 8); IS-1 Oberflächenstruktur unbelegt |
| IS-1 Griff/Schloss | Schwenkhebelgriff schwarz mit SCHAEFER-Logo (Fotos), PHZ 30/10, EK333; e-lock-Griffe 240 x 40 x 26 bzw. 170 x 36 x 18 nachrüstbar | B | Q8 Fotos; Q1 S. 44–46 (A für Maße) | Griffmaß Standardgriff offen |

**Lasten:** IS-1 1.800 kg statisch; Colocation 25 kg/HE; PX 750 kg (7.500 N); NT 3 kg/HE, Slimline 5 kg/HE; Lenkrollen 300 kg je Rack; Schwerlastrollen 7.500 N; Sockelgestell bis 2.000 kg; Fachböden 15/40/50/100/120 kg; Gleitschienen 100/30 kg; Dokumentenschubladen 20 kg (Q1, Q3, Q4, A).

**Kabeleinführungen:** IS-1 Dach hinten (Bürstenleiste) und seitlich ab B700, Boden offen bzw. Bodenmodul mit Bürsten; PX Dach hinten + seitlich (B800, LB 400/600), Boden zwischen den 19"-Ebenen offen; NT oben/unten Bürstenleiste 35 x 400 (Konflikt 90 x 400); Slimline 90 x 45 (optional 90 x 90). Lage und Größe der IS-1-Ausbrüche sind nicht belegt (offen).

## 8. Konflikte

- **IS-1 Höhentabelle 2024 verdruckt**: Q1 S. 15: Spalten Gestellhöhe A/B mit Werten wie '1.300 600 25' bzw. '2.100 800 43' (Tabellenkopf verschoben) (Q1 S. 15); 1200→1199/1112, 1800→1799/1712, 2000→1999/1912, 2200→2199/2112 (Q3 S. 12); Bibliothek R15 (Q6 conflicts.json)
- **Ebenenabstand Netzwerkrack 600 x 600**: 547 (Q1 S. 17 (2024)); 347 (Q3 S. 15); 547 übernommen (hintere Ebene ausserhalb des Rahmens) (Q6 rack_configurations.json)
- **Bestellnummern mit Höhencode '21'**: B50621093320/25, B50621093300/05, B50821093320/25, B50821093300/05 (Höhe 2000, sonst Code 20) (Q1 S. 19); Bibliothek R19 (Q6)
- **Höhe B56820104520/25**: 2.300 bei 43 HE/2000er Gestell (Q1 S. 17); alle anderen 43-HE-Netzwerkracks 2.100 (Q1 S. 17)
- **Schutzart IP54-Schutzschrank**: Schutzart: IP20 (Kopfzeile) (Q1 S. 22); Schutzart: IP54 (Q1 S. 23)
- **PX-Nummern 600er-Zeilen mit 2 Lochwinkeln**: B75820061721 / B75820081721 (doppelt mit 800er-Zeilen) (Q1 S. 57); B75620061721 / B75620081721 (Q2 S. 13, Q3 S. 177)
- **PX Seitenwand 1200 x 1000**: 701121000 (Q1 S. 61); 702121000 (Q2 S. 32)
- **PX Serverrack 800 x 2000 x 800 Ebenenabstand**: 747 (Q1 S. 59); bei Tiefe 800 sonst 547 (Q1 S. 55/57)
- **PX Netzwerkrack T1000 mit zweiflügeliger Rücktür**: Ebenenabstand 547 (Q1 S. 55 (B75820101422/402)); einflügelig 747 (Q1 S. 55)
- **PX Lochung**: Rv 3,8-4,5 (Rundloch), 64,7 % (Q1 S. 59); 'Wabenlochung ... 64,7 %' (Q1 S. 60)
- **PX Belastbarkeit**: 750 kg / 7500 N (PX 2.0) (Q1 S. 52, Q2 S. 8/11); vorher 400 kg (Q2 S. 8)
- **PX Bodenmodul Blechanzahl**: Lieferumfang '1 Bodenblech T30; 3–6 Bodenbleche T200' (Q1 S. 61); Tabelle T1200: 9 Bodenbleche (Q1 S. 61)
- **Colocation Blechstärke Türen/Seitenteile**: Türen 1,00–1,25 mm (Q1 S. 20); Türen 1,50 mm, Seitenteile 1,50 mm (Q3 S. 20); Seitenteile 0,75 mm (Q1 S. 20)
- **IP54-Schutzschrank Blechstärke Seitenteile**: 0,75 mm (Q1 S. 22); 1,50 mm (Q3 S. 18)
- **IS-1 Türverriegelung H1200**: Zubehörtüren: 'Alle Türen besitzen eine 4-Punkt-Verriegelung' (Q1 S. 25); Komplettschrank H1200: 2-Punkt (Q1 S. 17/19/23)
- **Erdungsset-Leitungslänge**: IS-1 507790000: 300 + 150 mm (Q1 S. 29); 240 + 150 mm (gleiche Nr. 507790000) (Q3 S. 51)
- **NT Kabeleinführung**: Tiefe 35, Länge 400 (Q1 S. 65, Q2 S. 18 Z. 23); 90 x 400 (T x B) (Q2 S. 18 Z. 37)
- **NT Flanschplatte geschlossen Blechstärke**: 1,25 mm (Q1 S. 76); 1,50 mm (Q2 S. 33)
- **Slimline Lüfter 7719400 Eignung**: Montage in alle NT Boxen möglich (Q1 S. 77); Nur für NT Box Slimline (Q2 S. 34)
- **NT Slimline Maße/Orientierung**: Tabelle: HE 4/6, Tiefe 600, Höhe 600, Breite 245/350 (Q1 S. 72); Nutzbare Höhe HE (mm) 4 (245) / 6 (350), Außenmaße B x T 600 x 600 (Q2 S. 23); Bibliothek modelliert B245/350 x H600 x T600 (Q6 nt_configurations.json)
- **IS-1 Fußachse zum Rahmenrand**: (C − E)/2 = 31,25 mm (Q1 S. 15 (gerechnet)); Maße 31,8 und 35,8 in Aufstellzeichnung (Bezug unklar) (Q5 S. 21 Zeichnung)
- **Sockel Serverrack**: Serverrack ohne Sockel, offener Bodenrahmen (Q1 S. 19); Website: Serverrack mit geschlossenem Sockel (Sekundär) (Q7)
- **Max. Ausbauhöhe IP54**: IS-1 bis 47 HE (Projekt 56) (Q1 S. 14); IP54-Tabelle max. 43 HE; Website 'max. 43 HE' (Q1 S. 23, Q7)
- **Dach 2-teilig 800 x 1000 RAL 9005**: 557006102 (abweichendes Nummernschema) (Q1 S. 24)

## 9. Offene Punkte

- **Profilquerschnitt IS-1-Rahmen (Schenkel, Kantradien, Lage der 25-mm-Rasterlöcher, Lochform)** – 3D-Rahmen braucht Querschnitt; nur Profilbreite 43,5 aus Außen-/Innenmaß ableitbar. Quelle: https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Rack/serverrack_pdb201905.pdf; CAD-Daten auf Anfrage
- **HE-Nullpunkt: Abstand Unterkante Rahmen-Innenmaß zur ersten HE** – Lage der 19"-Lochung in Z für Geräteplatzierung. Quelle: https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Rack/Checkliste_Standardmontage_Positionen.pdf
- **Querschnitt 19"-Lochwinkel (Schenkellängen) und Muster der seitlichen Vierkantlochung** – Modell der Lochwinkel. Quelle: Datenblatt Serverrack/Netzwerkrack (URLs s. Q7)
- **Scharnierlage IS-1 (z-Positionen, Drehachse x/y), Anschlagwechsel möglich?** – Türanimation, Konfigurator-Option Anschlag. Quelle: https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Rack/serverrack_pdb201905.pdf; Montageanleitung IS-1
- **Türblatt-Maße und Ränder (Perforationsfeld, Glasausschnitt, Griffposition, Stangenschloss-Punkte)** – Türmodell. Quelle: Datenblätter IS-1 / Fotos vermessen
- **Lage/Größe der Dach-Ausbrüche IS-1 (Lüfter, seitliche/hintere Kabeleinführung)** – Dachmodell und Kabeleinführung im Konfigurator. Quelle: Datenblatt IS-1, Dach-Zeichnung
- **Öffnungsmaße offener Bodenrahmen und Bodenmodul-Blechbreiten** – Kabeleinführung unten. Quelle: Datenblatt IS-1
- **Seitenwand-Befestigungspunkte und Teilungsfuge geteilter Seitenwände** – 3D-Seitenwand. Quelle: Datenblatt IS-1
- **PX Sockelhöhe und Profil/Tiefenträger-Querschnitt; PX Fuß M10 x 60 SW27 nur aus Sekundärquelle** – PX-Modell. Quelle: https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Netzwerktechnik/px-netzwerkschrank_pdb201905.pdf
- **Orientierung der Hexagonallochung auf der Tür (Spitzen oben oder seitlich) und Randbreite des Lochfelds** – Textur/Geometrie Tür. Quelle: Herstellerfoto in hoher Auflösung
- **NT Fachboden-Kompatibilitätsmatrix im Original (Haken in Textfassung verloren)** – Regeln im Konfigurator. Quelle: Q1 S. 74/75 als Bild (quellen/seiten auf dem Mac)
- **Express-Kennzeichnung PX/NT (Symbol in Textfassung verloren)** – Lieferzeitangabe. Quelle: Q1 S. 55/57/59/66 als Bild
- **Zuordnung der Dach-Bürstenleisten 507713100/300/200 (Spalten Breite/Tiefe)** – Zubehörregel. Quelle: Q1 S. 24 als Bild
- **Sockelgestell: Bestellnummern, Grundmaße, Blendenaufbau** – Konfigurator/3D. Quelle: https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Rack/Zubehoer/SCHAEFER_IT-SYSTEMS_Flyer_IS-1-Sockelgestell_DE.pdf; https://www.schaefer-it-systems.de/de/angebot/rack/is-1-sockelgestell/
- **NT Slimline: welche Seite ist 245/350 (Wandaufbau oder Breite)?** – Außenmaße für 3D. Quelle: https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Netzwerktechnik/nt-box-flat-pack_pdb201905.pdf; Produktseite NT Box
- **Colocation: Lage Trennböden, Kabelkanäle, Höhe je Abteil** – 3D-Colo. Quelle: https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Rack/colocation-rack_pdb201908.pdf
- **NT Box: Lage Scharniere, Schloss, Wandbohrbild, Seitenwand-Lochbild** – 3D-NT. Quelle: https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Netzwerktechnik/montageanleitung-nt-box-it-201201de.pdf
- **Größe/Lage der Ausschnitte für Filterlüfter** – Zubehörplatzierung. Quelle: Datenblatt Filterlüfter
- **Bestätigung Ebenenabstand 547 vs 347 (Netzwerk 600 x 600) und Höhencode 21** – Artikelnummern/3D. Quelle: https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Rack/netzwerkrack_pdb201905.pdf, serverrack_pdb201905.pdf

## 10. Quellen

| Id | Titel | Pfad | URL |
|---|---|---|---|
| Q1 | Katalog IT-Rack (IT_Rack_D), Stand Juli 2024, Dr.-Nr. 0109/05.24, 92 S. | produktwissen/quellen/text/it-rack/seite-NNN.txt (Bilder: RACK_COOLING_DIGITAL_LIBRARY/sources/pages/IT_Rack_D/, drawings/IT_Rack_D_pNNN.png) | https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/IT_Rack_D.pdf |
| Q2 | Katalog Netzwerktechnik (IT_Netzwerk_D, 06.12.2021), 48 S. (PX Rack 2.0, NT Box) | produktwissen/quellen/text/it-netzwerk/ | https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/IT_Netzwerk_D_06.12.2021.pdf |
| Q3 | IT-Gesamtkatalog (IT_Gesamtkatalog_D, 12/2021, PDF geaendert 22.11.2023), 216 S. | produktwissen/quellen/text/it-gesamtkatalog/ | https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/IT_Gesamtkatalog_D.pdf |
| Q4 | Flyer IS-1 Sockelgestell, Dr.-Nr. 0244/06.26, 2 S. | produktwissen/quellen/text/it-flyer-sockelgestell/ | https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Rack/Zubehoer/SCHAEFER_IT-SYSTEMS_Flyer_IS-1-Sockelgestell_DE.pdf |
| Q5 | Manual SideCooler CW (09.09.2022), S. 21 Aufstellmaße IS-1 (Rahmenbreite, Fußabstand) | produktwissen/quellen/text/it-manual-sidecooler-cw-2022/seite-021.txt | https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/Datenblaetter/Cooling/Sidecooler/manual-sidecooler_cw-20220909.pdf |
| Q6 | RACK_COOLING_DIGITAL_LIBRARY (rekonstruierte Daten: rack_configurations.json 237, nt_configurations.json 33, parameters.json, conflicts.json, OFFENE_MASSE.md) | RACK_COOLING_DIGITAL_LIBRARY/data/ |  |
| Q7 | Archiv-Recherche Racks/Zubehör (A-racks-zubehoer.md) und Katalog/CI (D-katalog-ci.md) – Website- und Datenblattnotizen, Sekundärquelle | archiv/SCHAEFER Rack-Konfigurator/research/A-racks-zubehoer.md, D-katalog-ci.md | https://www.schaefer-it-systems.de/de/angebot/rack/serverrack-is1/ |
| Q8 | Live-Konfigurator: Seed-Produkte 19…25-rack-*.json (Shoppreise Stand 01.10.2026) und Fotos rack-*.webp | schaefer-konfigurator-live/data/seed/products/, schaefer-konfigurator-live/public/assets/img/fotos/ |  |
| Q9 | Eingebettete Katalogbilder IT_Rack_D (visual-index.json) | RACK_COOLING_DIGITAL_LIBRARY/sources/images/ | https://www.schaefer-it-systems.de/fileadmin/Redakteur/IT/PDFs_Mediathek/IT_Rack_D.pdf |
| N1 | Norm EIA-310-D / IEC 60297 (19"-Teilung) – Normwerte, im Katalog als Bezugsnorm genannt (Q1 S. 17/19/23) | RACK_COOLING_DIGITAL_LIBRARY/data/parameters.json (eia_310) |  |

