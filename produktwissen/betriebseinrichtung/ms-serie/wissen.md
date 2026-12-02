# MS-Serie – Stahlschränke für Betrieb und Büro

Inhalt: Überblick, Baukasten, alle Varianten mit Maßen, Farben und Artikelnummern, Zubehör, Konfigurationsregeln,
Konstruktion (Grundlage für das 3D-Pilotmodell MS-Flügeltürschrank), Belege, Konflikte, offene Punkte.
Stand 02.12.2026, Phase 2, offline aus lokalen Quellen erstellt. Maschinenlesbar: `daten.json`, Bilder: `bilder.json`.

**Belegklassen** (siehe `ARBEITSWEISE.md` §6): A = Herstellerangabe, B = im Herstellerfoto sichtbar/vermessen,
C = abgeleitet oder Händlerangabe, D = Annahme. Quellen-IDs (Q1 …) stehen unten unter „Belege“.

> **Wichtig zur Genauigkeit:** Die Typenkataloge (Q1 Betrieb, Q2 Büro) bestehen aus Bildseiten. Auf der VM gibt es davon nur
> die Ablesung vom 06.10.2026 (`NOTIZEN-ROHDATEN.md`). Diese ist Klasse A, enthält aber erkennbare Ablesefehler
> (doppelte oder unvollständige Nummern) – alle sind unter „Konflikte“ aufgeführt. Maßzeichnungen, CAD und Detailfotos
> fehlen; die Konstruktion ist deshalb zum großen Teil nur in ihrer **Funktion** belegt (A), nicht in ihren Maßen.

## 1. Überblick

Die MS-Serie von SCHÄFER Betriebseinrichtungen (SCHÄFER Ausstattungssysteme GmbH, Betzdorf) ist ein Sortiment aus
Stahl-Regalschränken und Flügeltürschränken in mehreren Höhen, Breiten und Tiefen für Werkstatt, Lager und Büro (Q3 S. 8).
Merkmale laut Produktinformation (Q3, A):

- robuste Stahlkonstruktion, „durchweg aus Stahl gefertigt“ (S. 2, S. 8)
- **Rasterleisten** – Fachböden und Auffangwannen im **Raster 25 mm** höhenverstellbar (S. 2)
- **Vollblech-Flügeltüren** mit **innenliegenden Scharnieren**, **Öffnungswinkel 110°** (S. 3)
- **Türbegrenzer** begrenzt auf max. 110° (S. 3)
- geräuschdämmende **Gummipuffer** (S. 3, S. 4)
- **Drehmuschelgriff mit Zylinderschloss** und zwei Schlüsseln (S. 3, S. 6); optional **QLEO.Code** (PIN) oder **QLEO.RFID** (S. 7)
- **Schrankverbindungen**: seitlich verschraubbar, Seitenwände vorbereitet (S. 4, S. 8)
- verzinkte Fachböden, 50 kg je Boden (Beispiel Regal B1200 x T400 x H1935 mit 4 Fachböden, S. 2)
- Sichtlagerkästen aus PP-Kunststoff (S. 5)

Die Serie erscheint im Shop auch als „Schäfer Shop Select“ (Q3 S. 2: „Regal AS 2412 der Marke Schäfer Shop Select“).

Kataloggliederung Betrieb (Q1 S. 2, A): Lagerhaltige Aktionsartikel (S. 3), Materialschränke (S. 4–7),
Schwerlast- und Großraumschränke (S. 8–11), Magazinschränke (S. 12), Umwelt- und Gefahrstoffschränke (S. 13–17), Zubehör (S. 18–19).
Büro (Q2 S. 2, A): Büroregale (S. 3–4), Büroschränke mit aufliegenden Türen (S. 5–9), Schiebetür- und Rollladenschränke (S. 10–11), Zubehör (S. 12).

## 2. Baukasten

| Merkmal | Werte | Beleg |
|---|---|---|
| Höhen Betrieb | 800 (Aufsatz), 1215, 1585, 1935 mm | Q1, A |
| Höhen Büro | 800 (Aufsatz), 1225, 1585, 1935 mm | Q2, A (1215 vs. 1225 siehe Konflikte) |
| Breiten | 800, 950, 1200 mm; Umwelt/Gefahrstoff zusätzlich 600 mm | Q1, Q2, A |
| Tiefen | 400 (Standard, Büro), 500 (Schwerlast, Großraum, Umwelt/Gefahrstoff), 600 (Schwerlast, Großraum) | Q1, A |
| Fronten | offen, Vollblech-Flügeltüren (innenliegend/einliegend), Büro: Türen aufliegend mit Bügelgriffen, Schiebetüren, Rollladen | Q1, Q2, A |
| Fachböden je Höhe | H800: 1, H1215/1225: 2, H1585: 3, H1935: 4 (Lagerschrank 6) | Q1, Q2, A |
| Ordnerhöhen (OH) | H1215 = 3 OH, H1585 = 4 OH, H1935 = 5 OH | Q6/Q7, C |
| Fachbodenlast | 50 kg Standard, 100 kg Schwerlast, 35 kg Aktionsartikel B950 (Ablesung) | Q1, Q3, A |
| Schloss | Drehmuschel mit Zylinder (Serie), QLEO.Code, QLEO.RFID | Q3, A |
| Farben | 6 Zweifarb-Kombinationen (Korpus/Front), je nach Typ eingeschränkt | Q1, Q2, Q5, A |

### Farben

| Schlüssel SAS | Korpus | Front/Türen | Shop-Ziffer | gilt für |
|---|---|---|---|---|
| 020 | RAL 7035 Lichtgrau | RAL 7035 | 1 | alle |
| 111 | RAL 7035 | RAL 5010 Enzianblau | 2 | Betrieb mit Türen |
| 120 | RAL 7035 | RAL 7016 Anthrazitgrau | 5 | Betrieb mit Türen |
| 023 | RAL 9006 Weißaluminium | RAL 9006 | 9 | alle |
| 211 | RAL 9006 | RAL 5010 | 7 | Betrieb mit Türen |
| 210 | RAL 9006 | RAL 7016 | 6 | Betrieb mit Türen |
| 117 | lichtgrau (Shop-Titel) | rot (Shop: RAL 3003) | – | T30-Gefahrstoffschränke (C, Bedeutung nicht erklärt) |

Umweltschränke im Shop (Q8, C): Korpus lichtgrau, Türfarben RAL 7035, 1004 Goldgelb, 3003 Rubinrot, 5010 Enzianblau, 6016 Türkisgrün.

### Nummernsystem

- **SAS-/SAP-Nummer:** 9-stellige Grundnummer + 3-stelliger Farbschlüssel, z. B. `842132001` + `111` (Q5, A).
  Erkennbares Muster (C): `842` Betrieb, `843` Büro; dann Front (1 = Türen, 2 = offen, 4 = Schiebe/Rollladen, 6 = Umwelt), Höhe (2 = 1215, 4 = 1585, 3 = 1935, 5 = Aufsatz 800), Breite (1 = 800, 2 = 950, 3 = 1200).
  Büro „Türen aufliegend“ endet auf `000` statt `001`. Das Muster ist abgeleitet und dient nur zum Erkennen von Ablesefehlern.
- **Shop-Nummer:** 5-stellig + Farbziffer (z. B. `44030` + `5` = Lichtgrau/Anthrazit) oder direkt 6-stellig je Farbe (Q5, A).

## 3. Varianten, Maße und Artikelnummern

Spalte „Farben“: SAS-Farbschlüssel. „Shop-Nr.“ ohne Klammer = 5-stellige Grundnummer + Farbziffer; mit Klammer = Nummer für genau diese Farbe.
Preise sind Shop-Nettopreise vom 06.10.2026 aus den Live-Seeds (C) und nur zur Orientierung.

### 3.1 Betrieb
#### Lagerhaltige Aktionsartikel (Q1 S. 3)

| B x T x H (mm) | Typ | SAS-Grundnummer | Shop-Nr. | Farben | Ausstattung | Preis netto € (C) |
|---|---|---|---|---|---|---|
| 800 x 400 x 1935 | Flügeltürschrank | 842131092 | 46543 | 020, 111 | 4 x Fachboden verzinkt 50 kg |  |
| 950 x 400 x 1935 | Flügeltürschrank | 842132092 | 46544 | 020, 111 | 4 x Fachboden verzinkt 35 kg |  |

#### Regalschränke offen und Aufsatzregale, T 400 (Q1 S. 4–7)

| B x T x H (mm) | Typ | SAS-Grundnummer | Shop-Nr. | Farben | Ausstattung | Preis netto € (C) |
|---|---|---|---|---|---|---|
| 800 x 400 x 1215 | Regalschrank (offen) | 842221001 | 40640 | 020, 023 | 2 x Fachboden verzinkt 50 kg | 239 |
| 950 x 400 x 1215 | Regalschrank (offen) | 842222001 | 40718 | 020, 023 | 2 x Fachboden verzinkt 50 kg | 259 |
| 1200 x 400 x 1215 | Regalschrank (offen) | 842223001 | 40719 | 020, 023 | 2 x Fachboden verzinkt 50 kg | 299 |
| 800 x 400 x 1585 | Regalschrank (offen) | 842241001 | 40720 | 020, 023 | 3 x Fachboden verzinkt 50 kg |  |
| 950 x 400 x 1585 | Regalschrank (offen) | 842242001 | 40721 | 020, 023 | 3 x Fachboden verzinkt 50 kg |  |
| 1200 x 400 x 1585 | Regalschrank (offen) | 842243001 | 40722 | 020, 023 | 3 x Fachboden verzinkt 50 kg |  |
| 800 x 400 x 1935 | Regalschrank (offen) | 842231001 | 40300 | 020, 023 | 4 x Fachboden verzinkt 50 kg |  |
| 950 x 400 x 1935 | Regalschrank (offen) | 842232001 | 40301 | 020, 023 | 4 x Fachboden verzinkt 50 kg |  |
| 1200 x 400 x 1935 | Regalschrank (offen) | 842233001 | 40302 | 020, 023 | 4 x Fachboden verzinkt 50 kg |  |
| 800 x 400 x 800 | Aufsatzregal | 842251001 | 40637 | 020, 023 | 1 x Fachboden verzinkt |  |
| 950 x 400 x 800 | Aufsatzregal | 842252001 | 40638 | 020, 023 | 1 x Fachboden verzinkt |  |
| 1200 x 400 x 800 | Aufsatzregal | 842253001 | 40639 | 020, 023 | 1 x Fachboden verzinkt |  |

#### Flügeltürschränke und Aufsatzschränke, T 400 (Q1 S. 4–7)

| B x T x H (mm) | Typ | SAS-Grundnummer | Shop-Nr. | Farben | Ausstattung | Preis netto € (C) |
|---|---|---|---|---|---|---|
| 800 x 400 x 1215 | Flügeltürschrank | 842121001 | 44030 | 020, 111, 120, 023, 211, 210 | 2 x Fachboden verzinkt 50 kg | 239 |
| 950 x 400 x 1215 | Flügeltürschrank | 842122001 | 44031 | 020, 111, 120, 023, 211, 210 | 2 x Fachboden verzinkt 50 kg | 259 |
| 1200 x 400 x 1215 | Flügeltürschrank | 842123001 | 44032 | 020, 111, 120, 023, 211, 210 | 2 x Fachboden verzinkt 50 kg | 299 |
| 800 x 400 x 1585 | Flügeltürschrank | 842141001 | 40309 | 020, 111, 120, 023, 211, 210 | 3 x Fachboden verzinkt 50 kg |  |
| 950 x 400 x 1585 | Flügeltürschrank | 842142001 | 40310 | 020, 111, 120, 023, 211, 210 | 3 x Fachboden verzinkt 50 kg |  |
| 1200 x 400 x 1585 | Flügeltürschrank | 842143001 | 40311 | 020, 111, 120, 023, 211, 210 | 3 x Fachboden verzinkt 50 kg |  |
| 800 x 400 x 1935 | Flügeltürschrank | 842131001 | 440141 (020), 194067 (023) | 020, 111, 120, 023, 211, 210 | 4 x Fachboden verzinkt 50 kg |  |
| 950 x 400 x 1935 | Flügeltürschrank | 842132001 | 194068 (020), 194069 (023) | 020, 111, 120, 023, 211, 210 | 4 x Fachboden verzinkt 50 kg |  |
| 1200 x 400 x 1935 | Flügeltürschrank | 842153001 | 194070 (020), 194071 (023) | 020, 111, 120, 023, 211, 210 | 4 x Fachboden verzinkt 50 kg |  |
| 800 x 400 x 800 | Aufsatzschrank | 842151001 | 40306 | 020, 111, 120, 023, 211, 210 | 1 x Fachboden verzinkt |  |
| 950 x 400 x 800 | Aufsatzschrank | 842152001 | 40307 | 020, 111, 120, 023, 211, 210 | 1 x Fachboden verzinkt |  |
| 1200 x 400 x 800 | Aufsatzschrank | 842153001 | 40308 | 020, 111, 120, 023, 211, 210 | 1 x Fachboden verzinkt |  |

#### Schwerlast-, Großraum- und Lagerschränke, H 1935 (Q1 S. 8–12)

| B x T x H (mm) | Typ | SAS-Grundnummer | Shop-Nr. | Farben | Ausstattung | Preis netto € (C) |
|---|---|---|---|---|---|---|
| 950 x 500 x 1935 | Schwerlastschrank | 842132102 | 44022 | 020, 111, 120, 023, 211, 210 | 4 x Fachboden Schwerlast 100 kg |  |
| 1200 x 500 x 1935 | Schwerlastschrank | 842133102 | 44024 | 020, 111, 120, 023, 211, 210 | 4 x Fachboden Schwerlast 100 kg |  |
| 950 x 600 x 1935 | Schwerlastschrank | 842132202 | 44023 | 020, 111, 120, 023, 211, 210 | 4 x Fachboden Schwerlast 50 kg |  |
| 950 x 500 x 1935 | Großraumschrank (offen) | 84223101 (8-stellig, unvollständig abgelesen) | 40723 | 020, 023 | 4 x Fachboden verzinkt 50 kg |  |
| 1200 x 500 x 1935 | Großraumschrank (offen) | 842233101 | 40254 | 020, 023 | 4 x Fachboden verzinkt 50 kg |  |
| 950 x 600 x 1935 | Großraumschrank (offen) | 842232201 | 40263 | 020, 023 | 4 x Fachboden verzinkt 50 kg |  |
| 950 x 500 x 1935 | Großraumschrank | 842132101 | 40313 | 020, 111, 120, 023, 211, 210 | 4 x Fachboden verzinkt 50 kg |  |
| 1200 x 500 x 1935 | Großraumschrank | 842133101 | 40314 | 020, 111, 120, 023, 211, 210 | 4 x Fachboden verzinkt 50 kg |  |
| 950 x 600 x 1935 | Großraumschrank | 842132101 (lt. Katalogablesung, doppelt) | 44023 (lt. Katalogablesung, doppelt) | 020, 111, 120, 023, 211, 210 | 4 x Fachboden verzinkt 50 kg |  |
| 950 x 400 x 1935 | Lagerschrank | 842152001 | 40315 | 020, 111, 120, 023, 211, 210 | 6 x Fachboden verzinkt 50 kg |  |

#### Umwelt- und Gefahrstoffschränke laut Katalog, T 500 (Q1 S. 13–17)

| B x T x H (mm) | Typ | SAS-Grundnummer | Shop-Nr. | Farben | Ausstattung | Preis netto € (C) |
|---|---|---|---|---|---|---|
| 600 x 500 x 1585 | Gefahrstoffschrank | 842640110900 | 132497 | Türfarbe 1004 | 3 x Auffangwanne |  |
| 950 x 500 x 1585 | Gefahrstoffschrank | 842132001 | 132498 | Türfarbe 1004 | 3 x Auffangwanne |  |
| 1200 x 500 x 1585 | Gefahrstoffschrank | 842153001 | 132499 | Türfarbe 1004 | 1 x Fachboden (Ablesung) |  |
| 600 x 500 x 1935 | Gefahrstoffschrank | 842640110900 | 132500 | Türfarbe 1004 | 3 x Auffangwanne |  |
| 950 x 500 x 1935 | Gefahrstoffschrank | 842642111901 | 132501 | Türfarbe 1004 | 3 x Auffangwanne |  |
| 1200 x 500 x 1935 | Gefahrstoffschrank | 842633110900 | 132502 | Türfarbe 1004 | 1 x Fachboden (Ablesung) |  |
| 950 x 500 x 1585 | Umweltschrank | 842642111901 | 131315 | 020, 023 | 3 x Auffangwanne verzinkt 20 l |  |
| 950 x 500 x 1935 | Umweltschrank | 842632110900 | 22079 | 020, 023 | 4 x Auffangwanne 20 l |  |
| 950 x 500 x 1935 | Umweltschrank | 842632110902 | 22066 | grün (Live-Seed: 6016) | 4 x Auffangwanne 20 l |  |
| 950 x 500 x 1935 | Umweltschrank | 842632116901 | 22067 | grün (Live-Seed: 6016) | 4 x Auffangwanne WHG 20 l |  |
| 950 x 500 x 1935 | Gefahrstoffschrank mit Typ-30-Fach | 842632112117 (vollständig inkl. Farbe 117) | 133370 | 117 | 2 x Fachboden verzinkt; 1 x Auffangwanne WHG 18 l; 1 x Sicherheitsfach Typ 30 (feuerresistent 30 min) |  |
| 950 x 500 x 1935 | Gefahrstoffschrank mit Typ-30-Fach | 842632113117 (vollständig inkl. Farbe 117) | 22080 | 117 | ? x Auffangwannen (Ablesung unklar: '2 AW + 3 AW 18 l + 1 WHG') 18 l; 1 x Sicherheitsfach Typ 30 |  |

#### Umwelt- und Gefahrstoffschränke laut SCHÄFER Shop (Q8, Klasse C) – Shop-Nr. je Türfarbe

| B x T x H (mm) | Typ | SAS-Grundnummer | Shop-Nr. | Farben | Ausstattung | Preis netto € (C) |
|---|---|---|---|---|---|---|
| 950 x 500 x 1585 | Gefahrstoffschrank mit Typ-30-Fach | – | 404832 (1004), 404833 (3003), 404834 (5010), 404835 (6016), 404831 (7035) | Türfarbe 1004, Türfarbe 3003, Türfarbe 5010, Türfarbe 6016, Türfarbe 7035 | 2 x Auffangwanne (inkl. 1 WHG-Wanne 11 l); 1 x Sicherheitsfach Typ 30 |  |
| 600 x 500 x 1585 | Umweltschrank | – | 440741 (1004), 440742 (3003), 440743 (5010), 440744 (6016), 440740 (7035) | Türfarbe 1004, Türfarbe 3003, Türfarbe 5010, Türfarbe 6016, Türfarbe 7035 | 3 x Auffangwanne WHG 7 l |  |
| 600 x 500 x 1935 | Umweltschrank | – | 404852 (1004), 404853 (3003), 440783 (5010), 440784 (6016), 440780 (7035) | Türfarbe 1004, Türfarbe 3003, Türfarbe 5010, Türfarbe 6016, Türfarbe 7035 | 3 x Auffangwanne (Standard) 11 l; 1 x Auffangwanne WHG 7 l |  |
| 600 x 500 x 1935 | Umweltschrank | – | 132500 (1004), 404850 (3003), 440778 (5010), 404851 (6016), 404849 (7035) | Türfarbe 1004, Türfarbe 3003, Türfarbe 5010, Türfarbe 6016, Türfarbe 7035 | 4 x Auffangwanne (Standard) 11 l |  |
| 600 x 500 x 1935 | Umweltschrank | – | 404855 (1004), 404856 (3003), 440788 (5010), 404857 (6016), 404854 (7035) | Türfarbe 1004, Türfarbe 3003, Türfarbe 5010, Türfarbe 6016, Türfarbe 7035 | 4 x Auffangwanne WHG 7 l |  |
| 950 x 500 x 1585 | Umweltschrank | – | 440756 (1004), 440757 (3003), 440758 (5010), 440759 (6016), 440755 (7035) | Türfarbe 1004, Türfarbe 3003, Türfarbe 5010, Türfarbe 6016, Türfarbe 7035 | 3 x Auffangwanne WHG 11 l |  |
| 950 x 500 x 1935 | Umweltschrank | – | 404802 (1004), 404803 (3003), 404804 (5010), 404805 (6016), 404801 (7035) | Türfarbe 1004, Türfarbe 3003, Türfarbe 5010, Türfarbe 6016, Türfarbe 7035 | 3 x Auffangwanne (Standard) 18 l; 1 x Auffangwanne WHG 11 l |  |
| 950 x 500 x 1935 | Umweltschrank | – | 132501 (1004), 404794 (3003), 404798 (5010), 404800 (6016), 440790 (7035) | Türfarbe 1004, Türfarbe 3003, Türfarbe 5010, Türfarbe 6016, Türfarbe 7035 | 4 x Auffangwanne (Standard) 18 l |  |
| 950 x 500 x 1935 | Umweltschrank | – | 404807 (1004), 404808 (3003), 404809 (5010), 404810 (6016), 404806 (7035) | Türfarbe 1004, Türfarbe 3003, Türfarbe 5010, Türfarbe 6016, Türfarbe 7035 | 4 x Auffangwanne WHG 11 l |  |
| 1200 x 500 x 1585 | Umweltschrank | – | 404847 (1004), 404848 (3003), 440773 (5010), 440774 (6016), 404846 (7035) | Türfarbe 1004, Türfarbe 3003, Türfarbe 5010, Türfarbe 6016, Türfarbe 7035 | 3 x Auffangwanne WHG 14 l |  |
| 1200 x 500 x 1935 | Umweltschrank | – | 404817 (1004), 404818 (3003), 404819 (5010), 404820 (6016), 404816 (7035) | Türfarbe 1004, Türfarbe 3003, Türfarbe 5010, Türfarbe 6016, Türfarbe 7035 | 3 x Auffangwanne (Standard) 23 l; 1 x Auffangwanne WHG 14 l |  |
| 1200 x 500 x 1935 | Umweltschrank | – | 132502 (1004), 404813 (3003), 404814 (5010), 404815 (6016), 404811 (7035) | Türfarbe 1004, Türfarbe 3003, Türfarbe 5010, Türfarbe 6016, Türfarbe 7035 | 4 x Auffangwanne (Standard) 23 l |  |
| 1200 x 500 x 1935 | Umweltschrank | – | 404822 (1004), 404823 (3003), 404824 (5010), 404825 (6016), 404821 (7035) | Türfarbe 1004, Türfarbe 3003, Türfarbe 5010, Türfarbe 6016, Türfarbe 7035 | 4 x Auffangwanne WHG 14 l |  |

### 3.2 Büro
#### Büro (Q2, nur Farben 020/023)

| B x T x H (mm) | Typ | SAS-Grundnummer | Shop-Nr. | Farben | Ausstattung | Preis netto € (C) |
|---|---|---|---|---|---|---|
| 800 x 400 x 1225 | Büroregal (offen) | 843221001 | 194006 (020), 194007 (023) | 020, 023 | 2 x Fachboden verzinkt 50 kg | 199 |
| 950 x 400 x 1225 | Büroregal (offen) | 843222001 | 194008 (020), 194009 (023) | 020, 023 | 2 x Fachboden verzinkt 50 kg | 209 |
| 1200 x 400 x 1225 | Büroregal (offen) | 843223001 | 194010 (020), 194011 (023) | 020, 023 | 2 x Fachboden verzinkt 50 kg | 229 |
| 800 x 400 x 1585 | Büroregal (offen) | 843241001 | 202762 (020), 402479 (023) | 020, 023 | 3 x Fachboden verzinkt 50 kg | 209/239 |
| 950 x 400 x 1585 | Büroregal (offen) | 843242001 | 202772 (020), 403339 (023) | 020, 023 | 3 x Fachboden verzinkt 50 kg | 249/279 |
| 1200 x 400 x 1585 | Büroregal (offen) | 843243001 | 202782 (020), 403789 (023) | 020, 023 | 3 x Fachboden verzinkt 50 kg | 299/329 |
| 800 x 400 x 1935 | Büroregal (offen) | 843231001 | 194012 (020), 194013 (023) | 020, 023 | 4 x Fachboden verzinkt 50 kg | 249 |
| 950 x 400 x 1935 | Büroregal (offen) | 843232001 | 194014 (020), 194015 (023) | 020, 023 | 4 x Fachboden verzinkt 50 kg | 259 |
| 1200 x 400 x 1935 | Büroregal (offen) | 843233001 | 194016 (020), 194017 (023) | 020, 023 | 4 x Fachboden verzinkt 50 kg | 299 |
| 800 x 400 x 800 | Aufsatzregal | 843251001 | 206361 (020), 400239 (023) | 020, 023 | 1 x Fachboden verzinkt | 169 |
| 950 x 400 x 800 | Aufsatzregal | 843252001 | 206362 (020), 400249 (023) | 020, 023 | 1 x Fachboden verzinkt | 189 |
| 1200 x 400 x 800 | Aufsatzregal | 843253001 | 202363 (020), 400259 (023) | 020, 023 | 1 x Fachboden verzinkt | 199 |
| 800 x 400 x 1225 | Büroschrank (Türen innenliegend) | 843121001 | 194024 (020), 194025 (023) | 020, 023 | 2 x Fachboden verzinkt 50 kg | 259 |
| 950 x 400 x 1225 | Büroschrank (Türen innenliegend) | 843122001 | 194026 (020), 194027 (023) | 020, 023 | 2 x Fachboden verzinkt 50 kg | 279 |
| 1200 x 400 x 1225 | Büroschrank (Türen innenliegend) | 843123001 | 194028 (020), 194029 (023) | 020, 023 | 2 x Fachboden verzinkt 50 kg | 319 |
| 800 x 400 x 1585 | Büroschrank (Türen innenliegend) | 843141001 | 193993 (020), 193994 (023) | 020, 023 | 3 x Fachboden verzinkt 50 kg |  |
| 950 x 400 x 1585 | Büroschrank (Türen innenliegend) | 843142001 | 193995 (020), 193996 (023) | 020, 023 | 3 x Fachboden verzinkt 50 kg |  |
| 1200 x 400 x 1585 | Büroschrank (Türen innenliegend) | 843143001 | 193997 (020), 193998 (023) | 020, 023 | 3 x Fachboden verzinkt 50 kg |  |
| 800 x 400 x 1935 | Büroschrank (Türen innenliegend) | 843131001 | 194030 (020), 194031 (023) | 020, 023 | 4 x Fachboden verzinkt 50 kg | 309 |
| 950 x 400 x 1935 | Büroschrank (Türen innenliegend) | 843132001 | 194032 (020), 194033 (023) | 020, 023 | 4 x Fachboden verzinkt 50 kg |  |
| 1200 x 400 x 1935 | Büroschrank (Türen innenliegend) | 843133001 | 194034 (020), 194035 (023) | 020, 023 | 4 x Fachboden verzinkt 50 kg |  |
| 800 x 400 x 800 | Aufsatzschrank | 843151001 | 193987 (020), 193988 (023) | 020, 023 | 1 x Fachboden verzinkt |  |
| 950 x 400 x 800 | Aufsatzschrank | 8431520010 (10-stellig abgelesen) | 193989 (020), 193990 (023) | 020, 023 | 1 x Fachboden verzinkt |  |
| 1200 x 400 x 800 | Aufsatzschrank | 843153001 | 193991 (020), 193992 (023) | 020, 023 | 1 x Fachboden verzinkt |  |
| 800 x 400 x 1225 | Büroschrank (Türen aufliegend) | 843121000 | 40248 | 020, 023 | 2 x Fachboden verzinkt |  |
| 950 x 400 x 1225 | Büroschrank (Türen aufliegend) | 843122000 | 40249 | 020, 023 | 2 x Fachboden verzinkt |  |
| 1200 x 400 x 1225 | Büroschrank (Türen aufliegend) | 843123000 | 40250 | 020, 023 | 2 x Fachboden verzinkt |  |
| 800 x 400 x 1935 | Büroschrank (Türen aufliegend) | 843131000 | 402511 (020) | 020, 023 | 4 x Fachboden verzinkt |  |
| 950 x 400 x 1935 | Büroschrank (Türen aufliegend) | 843132000 | 402521 (020) | 020, 023 | 4 x Fachboden verzinkt |  |
| 1200 x 400 x 1935 | Büroschrank (Türen aufliegend) | 843133000 | 402531 (020) | 020, 023 | 4 x Fachboden verzinkt |  |
| 1200 x 400 x 1225 | Schiebetürenschrank | 842423001 | 194048 (020), 194049 (023) | 020, 023 | 2 x Fachboden verzinkt | 629 |
| 1200 x 400 x 1585 | Schiebetürenschrank | – | 194050 (020), 194051 (023) | 020, 023 | 4 x Fachboden verzinkt |  |
| 1200 x 400 x 1225 | Rollladenschrank | 842423001 | 194054 (020), 194055 (023) | 020, 023 | 2 x Fachboden verzinkt | 629 |
| 1200 x 400 x 1585 | Rollladenschrank | 842433001 | 194056 (020), 194057 (023) | 020, 023 | 4 x Fachboden verzinkt |  |

## 4. Zubehör

| Zubehör | Artikel | Passt zu | Beleg | Hinweis |
|---|---|---|---|---|
| Zusatz-Fachboden MS verzinkt 50 kg, B 800, T 400 | Shop 20439 | 9 Produkte (siehe daten.json) | Q1 S. 18–19, A | Tatsächliche Fachbodenmaße (Breite/Tiefe/Kantung) offen; Nennmaße = Schrankmaße. |
| Zusatz-Fachboden MS verzinkt 50 kg, B 950, T 400 | Shop 22618 | 10 Produkte (siehe daten.json) | Q1 S. 18–19, A | Tatsächliche Fachbodenmaße (Breite/Tiefe/Kantung) offen; Nennmaße = Schrankmaße. |
| Zusatz-Fachboden MS verzinkt 50 kg, B 1200, T 400 | Shop 20491 | 8 Produkte (siehe daten.json) | Q1 S. 18–19, A | Tatsächliche Fachbodenmaße (Breite/Tiefe/Kantung) offen; Nennmaße = Schrankmaße. |
| Zusatz-Fachboden MS verzinkt 50 kg, B 950, T 500 | Shop 22619 | ms-grossraum-regal-t500-h1935-b950, ms-grossraum-t500-h1935-b950, ms-gefahrstoff-t30-t500-h1935-b950-2fb-1aw | Q1 S. 18–19, A | Tatsächliche Fachbodenmaße (Breite/Tiefe/Kantung) offen; Nennmaße = Schrankmaße. |
| Zusatz-Fachboden MS verzinkt 50 kg, B 1200, T 500 | Shop 20492 | 4 Produkte (siehe daten.json) | Q1 S. 18–19, A | Tatsächliche Fachbodenmaße (Breite/Tiefe/Kantung) offen; Nennmaße = Schrankmaße. |
| Zusatz-Fachboden MS verzinkt 50 kg, B 950, T 600 | Shop 22565 | ms-grossraum-regal-t600-h1935-b950, ms-grossraum-t600-h1935-b950 | Q1 S. 18–19, A | Tatsächliche Fachbodenmaße (Breite/Tiefe/Kantung) offen; Nennmaße = Schrankmaße. |
| Schwerlast-Fachboden MS 100 kg, B 950, T 500 | Shop 22566 | ms-schwerlast-t500-h1935-b950 | Q1 S. 18–19, A | Profilierte Ausführung nur laut Live-Seed (Q6, C). |
| Schwerlast-Fachboden MS 100 kg, B 1200, T 500 | Shop 22568 | ms-schwerlast-t500-h1935-b1200 | Q1 S. 18–19, A | Profilierte Ausführung nur laut Live-Seed (Q6, C). |
| Schwerlast-Fachboden MS 100 kg, B 950, T 600 | Shop 22567 | ms-schwerlast-t600-h1935-b950 | Q1 S. 18–19, A | Profilierte Ausführung nur laut Live-Seed (Q6, C). |
| Auffangwanne verzinkt, Traglast 50 kg, B 600 | SAS 842800090000 (000 = verzinkt (vollständige Nummer)), Shop 132616 | 6 Produkte (siehe daten.json) | Q1 S. 17–19, A | Volumen der Zubehörwanne nicht abgelesen; Shop-Titel der Schränke (Q8, C): B600 11 l, B950 18 l, B1200 23 l (Standard), WHG 7/11/14 l. |
| Auffangwanne verzinkt, Traglast 50 kg, B 950 | SAS 842800091000 (000 = verzinkt (vollständige Nummer)), Shop 131318 | 13 Produkte (siehe daten.json) | Q1 S. 17–19, A | Volumen der Zubehörwanne nicht abgelesen; Shop-Titel der Schränke (Q8, C): B600 11 l, B950 18 l, B1200 23 l (Standard), WHG 7/11/14 l. |
| Auffangwanne verzinkt, Traglast 50 kg, B 1200 | SAS 842800094000 (000 = verzinkt (vollständige Nummer)), Shop 132618 | 6 Produkte (siehe daten.json) | Q1 S. 17–19, A | Volumen der Zubehörwanne nicht abgelesen; Shop-Titel der Schränke (Q8, C): B600 11 l, B950 18 l, B1200 23 l (Standard), WHG 7/11/14 l. |
| Entlüftungsaufsatz für Gefahrstoffschränke | Shop 22093 | 24 Produkte (siehe daten.json) | Q1 S. 17–19, A | Form, Anschlussdurchmesser und Lage (Dach?) offen; Zuordnung 'passt_zu' nur nach Kapitelzugehörigkeit (C). |
| Ausstattung Lagerschrank mit 12 Sichtlagerkästen (Shop-Stücklistenartikel) | Shop 44078 | ms-lagerschrank-t400-h1935-b950 | Q1 S. 12, A | Kastengröße und -farbe offen; Kästen PP, stapelbar, mit Nuten für Zwischenwände (Q3 S. 5, A). |
| Ausstattung Lagerschrank mit 20 Sichtlagerkästen (Shop-Stücklistenartikel) | Shop 44079 | ms-lagerschrank-t400-h1935-b950 | Q1 S. 12, A | Kastengröße und -farbe offen; Kästen PP, stapelbar, mit Nuten für Zwischenwände (Q3 S. 5, A). |
| Ausstattung Lagerschrank mit 24 Sichtlagerkästen (Shop-Stücklistenartikel) | Shop 44080 | ms-lagerschrank-t400-h1935-b950 | Q1 S. 12, A | Kastengröße und -farbe offen; Kästen PP, stapelbar, mit Nuten für Zwischenwände (Q3 S. 5, A). |
| Fachboden Büro (Regal/Flügeltür) T 400, B 800 | Shop 20325 (020 (Shop 1)), Shop 194168 (023 (Shop 9)) | 10 Produkte (siehe daten.json) | Q2 S. 12, A | Last 50 kg und Farbe lichtgrau/weißalu (lackiert?) nur aus Q7 (C). |
| Fachboden Büro (Regal/Flügeltür) T 400, B 950 | Shop 20341 (020 (Shop 1)), Shop 194169 (023 (Shop 9)) | 10 Produkte (siehe daten.json) | Q2 S. 12, A | Last 50 kg und Farbe lichtgrau/weißalu (lackiert?) nur aus Q7 (C). |
| Fachboden Büro (Regal/Flügeltür) T 400, B 1200 | Shop 20490 (020 (Shop 1)), Shop 194170 (023 (Shop 9)) | 10 Produkte (siehe daten.json) | Q2 S. 12, A | Last 50 kg und Farbe lichtgrau/weißalu (lackiert?) nur aus Q7 (C). |
| Fachboden Schiebetürenschrank B 1200 | Shop 20683 (020 (Shop 1)), Shop 194171 (023 (Shop 9)) | ms-buero-schiebetuer-t400-h1225-b1200, ms-buero-schiebetuer-t400-h1585-b1200 | Q2 S. 12, A |  |
| Fachboden Rollladenschrank B 1200 | Shop 14782 (vermutlich 020 (C)), Shop 14783 (vermutlich 023 (C)) | ms-buero-rollladen-t400-h1225-b1200, ms-buero-rollladen-t400-h1585-b1200 | Q2 S. 12, A |  |
| Hängerahmen für Hängemappen, B 950 | Shop 20416 | 5 Produkte (siehe daten.json) | Q2 S. 12, A | 'passt_zu' (Büroschränke) abgeleitet (C); Bauform (Einhängen in Rasterleiste?) offen. |
| Hängerahmen für Hängemappen, B 1200 | Shop 20413 | 5 Produkte (siehe daten.json) | Q2 S. 12, A | 'passt_zu' (Büroschränke) abgeleitet (C); Bauform (Einhängen in Rasterleiste?) offen. |
| Türregalböden MS-M 2512 (10 Stück) | Shop 155557 |  | NOTIZEN-ROHDATEN.md (FS-Zubehörliste und AST31-Beispiel), A | Name 'MS-M' deutet auf MS-Serie; im MS-Katalog nicht abgelesen. Passende Schränke und Maße offen. |
| Elektronikschloss QLEO.Code (BURG Qleo.Code) – Option statt Drehmuschelschloss | – | alle MS-Schränke mit Flügeltüren | Q3 S. 7 (A), Q10 S. 3 (A) | SAS-/Shop-Bestellnummer für die Option nicht belegt. |
| Elektronikschloss QLEO.RFID (BURG Qleo.RFID) – Option statt Drehmuschelschloss | – | alle MS-Schränke mit Flügeltüren | Q3 S. 7 (A), Q11 S. 3 (A) | Bestellnummer nicht belegt. |
| Schraubverbindung zum seitlichen Verbinden von Schränken | – | alle MS-Schränke | Q3 S. 4 und S. 8, A | Artikelnummer, Schraubengröße, Anzahl und Lage der vorbereiteten Bohrungen offen. |

## 5. Konfigurationsregeln

| Wenn | Dann | Beleg |
|---|---|---|
| Betrieb: offenes Regal, Aufsatzregal oder Großraumschrank offen | Farben nur 020 (7035) oder 023 (9006) | Q1 (Regale 'nur 020/023'), A; Q3 S. 2 'Lichtgrau oder Weißaluminium'; für Aufsatzregal/Großraum offen nur Q6, C |
| Betrieb: Flügeltürschrank T400 (H1215/1585/1935) oder Aufsatzschrank | 6 Farben 020, 111, 120, 023, 211, 210 | Q1 ('6 Farben'), A; Aufsatzschrank Q6, C |
| Schwerlast- oder Großraumschrank mit Türen | 6 Farben (nur Live-Seed) | Q6, C – Katalogwert offen |
| Lagerhaltiger Aktionsartikel | nur 020 oder 111 | Q1 S. 3, A |
| Büro (alle Typen) | Farben nur 020 (7035) oder 023 (9006) | Q2 ('nur Farben 020/023'), A |
| Höhe 800 (Aufsatz) | 1 Fachboden | Q1/Q2, A |
| Höhe 1215 (Betrieb) bzw. 1225 (Büro) | 2 Fachböden (3 Ordnerhöhen laut Q6/Q7, C) | Q1/Q2, A |
| Höhe 1585 | 3 Fachböden (4 Ordnerhöhen, C); Ausnahme laut Ablesung Schiebetür-/Rollladenschrank H1585: 4 Fachböden | Q1/Q2, A |
| Höhe 1935 | 4 Fachböden (5 Ordnerhöhen, C); Lagerschrank 6 Fachböden | Q1/Q2, A |
| Aufsatzschrank/-regal H800 | wird auf einen Schrank gleicher Breite und gleicher Tiefe (T400) der Höhe 1215 (Betrieb) bzw. 1225 (Büro) gesetzt | Q2 (Katalogbild Aufsatz auf FT H1225), A; Betrieb Q6, C |
| Schiebetür- oder Rollladenschrank | nur Breite 1200 | Q2 S. 10–11, A |
| Büroschrank Türen aufliegend | nur H1225 oder H1935; Bügelgriffe; Sockelblende | Q2 S. 5–9, A |
| Hängerahmen | nur Breite 950 oder 1200 | Q2 S. 12 (nur diese zwei Nummern), A/C |
| Schwerlastschrank | nur T500 (B950/B1200, 100 kg) oder T600 (B950, 50 kg laut Ablesung); H1935; Zusatzboden = Schwerlast-Fachboden 100 kg | Q1 S. 8–11, A; Q6, C |
| Großraumschrank | nur H1935; T500 B950/B1200 oder T600 B950; offen oder Vollblech | Q1 S. 8–11, A |
| Zusatz-Fachboden wählen | Fachboden nach Schranktiefe und -breite (T400: 20439/22618/20491; T500: 22619/20492; T600: 22565) | Q1 S. 18–19, A |
| Fachboden/Auffangwanne einhängen | Höhe frei im Raster 25 mm der Rasterleisten | Q3 S. 2, A |
| Lagerschrank mit Sichtlagerkästen | Sets 12/20/24 Kästen nur als Shop-Stücklistenartikel (44078/44079/44080), keine SAS-Artikelanlage | Q1 S. 12, A |
| Schloss | Serie Drehmuschelschloss mit Zylinder und 2 Schlüsseln; optional QLEO.Code oder QLEO.RFID | Q3 S. 3, S. 7, A; NOTIZEN 'QLEO optional', A |
| QLEO-Schloss | Türblechstärke im Schlossbereich max. 22 mm; Ausschnitt 72 x 72 mm | Q10/Q11 S. 3, A |
| Mehrere Schränke in einer Reihe | seitlich verschraubbar über vorbereitete Seitenwände | Q3 S. 4, S. 8, A |
| Shop-Nummer bilden (5-stellige Grundnummer) | Grundnummer + Shop-Farbziffer (1=020, 2=111, 5=120, 9=023, 7=211, 6=210) | Q5, A; Ausnahme: 6-stellige Nummern je Farbe direkt im Katalog |
| SAS-Nummer bilden | 9-stellige Grundnummer + 3-stelliger Farbschlüssel | Q5, A |
| Umweltschrank (Shop) | Korpus lichtgrau, Türfarben 7035/1004/3003/5010/6016; B600/950/1200; H1585 nur mit 3 WHG-Wannen, H1935 mit 4 Standard-, 3+1 oder 4 WHG-Wannen | Q8, C |
| Entlüftungsaufsatz | Zubehör für Gefahrstoffschränke | Q1 S. 17–19, A |

## 6. Konstruktion (für das 3D-Modell)

Koordinaten nach Modellvertrag: Meter, Y oben, Vorderseite +Z. Was nicht belegt ist, steht als „offen“ – für das Pilotmodell
müssen diese Stellen als Annahme (D) markiert werden.

### 6.1 Korpus
- **Bauweise:** Ganzstahl-Korpus, pulverbeschichtet, Außenmaße = Typenmaße (Q3 S. 2/S. 8, A). Blechdicken, Kantungen,
  Rückwand-Bauart: **offen**.
- **Frontrahmen:** Die Türen sitzen **innerhalb** eines umlaufenden Rahmens in Korpusfarbe; im Foto sind Rahmen links, rechts und oben
  sichtbar (Q12 `materialschrank.webp`, B). Rahmenbreite im 215-px-Foto nicht sicher messbar; die Live-Entwicklung schätzt seitlich ca. 40 mm,
  oben ca. 22 mm (Q9, **D**).
- **Sockel:** geschlossene Sockelzone in Korpusfarbe unter den Türen, **ohne** sichtbare Lüftungslochung (anders als FS).
  Höhe aus Foto ca. **60 ± 15 mm** (13 ± 3 px bei 4,5 mm/px, Bezug Schrankhöhe 1935 mm ≙ 433 px, B). Live-Schätzung 55 mm (Q9, D).
  Stellfüße/Bodenausgleich sind für MS **nicht belegt** (die 25 mm Bodenausgleich gelten nur für FS, Q14).
- **Typenschild:** kleines dunkles Schild oben links am Rahmen (Q12/Q13, B).
- **Schrankverbindung:** Seitenwände sind für Schraubverbindungen vorbereitet, Schränke lassen sich zu einer durchgehenden Wand
  verbinden (Q3 S. 4, A). Bohrungsbild, Anzahl, Schraube: **offen** → im 3D als Anker `verbinder_links`/`verbinder_rechts` vorsehen.

### 6.2 Rasterleiste und Fachböden
- **Rasterleiste:** Fachböden und Auffangwannen werden eingehängt und sind im **Raster 25 mm** verstellbar (Q3 S. 2, A).
  Im offenen Foto sind senkrechte Lochreihen an den Seitenwänden innen erkennbar (Q12/Q13, B).
  **Offen:** Lochform, Lochmaß, Abstand von Vorder-/Hinterkante, Anzahl Reihen je Seite (vermutlich vorn und hinten, C), Höhe des ersten Lochs.
- **Achtung:** Die MS-Produktinformation enthält auf S. 5 einen FS-Text mit „Raster 26,5 mm“ – das gilt für die FS-Serie, nicht für MS.
- **Fachboden:** verzinktes Stahlblech, 50 kg (Standard), Schwerlast 100 kg (Q1, Q3, A). Fachbodenabstand im Foto H1935 mit 4 Böden
  ca. 78 px ≈ 340 mm (B, grob) – passt zu 5 Ordnerhöhen. Fachbodenmaße und Kantung: **offen**.

### 6.3 Flügeltüren, Scharniere, Türbegrenzer, Puffer
- **Türen:** Vollblech, 2 Flügel (B: Fotos B950 und Header; B800 nicht gesehen → offen). Im offenen Zustand ist eine abgekantete,
  dicke Türkante zu sehen (Kastenprofil/doppelwandig, B); Türdicke: **offen**.
- **Scharniere:** **innenliegend** (von außen unsichtbar), Öffnungswinkel **110°** (Q3 S. 3, A).
  Für 3D: Drehachse innen an der Bandseite jeder Tür (linke Tür links, rechte Tür rechts), Öffnung 0–110°.
  Anzahl Scharniere je Tür, Höhenlage, Bauart: **offen**.
- **Türbegrenzer:** begrenzt den Öffnungswinkel auf **max. 110°**, schützt Tür und Umgebung (Q3 S. 3, A). Bauform/Einbauort: **offen**.
  Für 3D: harter Endanschlag bei 110°.
- **Gummipuffer:** elastisch, geräuschdämmend, witterungs- und chemikalienbeständig, dämpfen das Schließen und schützen den Korpus
  vor Kratzern (Q3 S. 3–4, A). Anzahl/Lage/Form: **offen** (vermutlich an der Anschlagfläche zwischen Tür und Rahmen, C).

### 6.4 Drehmuschelschloss (Serie)
Funktion (Q3 S. 6, A):
1. **Rechteckige Griffschale** mit **schwarzem Drehgriff** und Zylinder; für einfache und Doppelflügeltüren.
2. **Griff drehen** → ein **Riegel** verriegelt die Türfront.
3. **Schlüssel** dreht den **Schließkern** → der Griff lässt sich **nicht mehr drehen** (Schloss gesichert).
4. **Aufschließen** → Griff wieder frei → **90°-Drehung** gibt die Türfront zum Öffnen frei.
5. Lieferung mit **zwei Schlüsseln** (Q3 S. 3).

Lage (B, Q12): an der **rechten Tür nahe der Mittelfuge**, Griffmitte bei ca. 46 % der Höhe von oben, also etwa
**1050 ± 50 mm über Boden** bei H1935 (Bezug 433 px ≙ 1935 mm; Unsicherheit wegen Perspektive). Gleiche Lage beim Umweltschrank
und beim Schrank im Header. Größe der Griffschale grob 60–90 mm (B, 13 x 17 px – sehr unsicher).
Hersteller/Typ der Griffschale ist nicht belegt; BURG (Zulieferer der QLEO-Schlösser) schreibt, QLEO lasse sich „einfach … zum Austausch
mechanischer Griffschalen“ nachrüsten (Q10 S. 3) – daher ist ein gleicher Türausschnitt 72 x 72 mm plausibel (**C**).

Zustände für das 3D-Modell: `offen` (Griff 0°, Riegel eingefahren) → `verriegelt` (Griff 90°, Riegel ausgefahren) → `gesperrt`
(Zylinder gedreht, Griffdrehung blockiert). Drehrichtung, Riegelform und Riegelziel: **offen**.

### 6.5 Doppeltür-Anschlag
- Schloss nur an der **rechten Tür** (B) → rechte Tür = **Gangflügel** (wird zuletzt geschlossen/zuerst geöffnet),
  linke Tür = **Standflügel** (C, Konstruktionslogik).
- Eine **Schlagleiste** (überlappende Leiste an der Mittelfuge) ist im Foto nicht erkennbar; ob vorhanden: **offen**.
- Wie der Standflügel gehalten wird (Kantenriegel, Schnäpper, Riegel greift hinter den Standflügel) und wohin der Riegel greift
  (oben/unten in den Korpus über Schubstangen?) ist **nicht belegt**. Für FS nennt SAS bei QLEO die „Möglichkeit zur Verwendung von
  Schubstangen und Riegeln mit 3-Punkt-Verriegelung“ (Q14 S. 5–6) – für MS nicht belegt.
- Für 3D: Schließreihenfolge links → rechts erzwingen; Riegelziel als Platzhalter (D).

### 6.6 Elektronikschlösser QLEO.Code / QLEO.RFID (Option)
Zulieferer BURG Lüling (Q10, Q11, A); SAS-Beschreibung Q3 S. 7.

| Merkmal | QLEO.Code | QLEO.RFID |
|---|---|---|
| Außenmaß Gehäuse (Griffschale) | 86 x 86 mm | 86 x 86 mm |
| Einbaumaß (Türausschnitt) | 72 x 72 mm | 72 x 72 mm |
| max. Türstärke | 22 mm | 22 mm |
| Befestigung | Clips | Clips |
| Riegel | Zwei-Punkt-Riegel Typ B, Schraube M6 x 12, in 90°-Stufen verstellbar | gleich |
| Schließrichtung | 90°: links bei Türanschlag DIN-rechts, rechts bei DIN-links | gleich |
| Bedienung | Tastenfeld 0–9 + Haken, LED; Codes 4- oder 6-stellig, max. 50 Codes (Privat), 1 Mastercode | MIFARE Classic 1K / DESFire EV; max. 3 Master-, 2 Manager-, 10 Benutzerkarten |
| Modi | Multiuser (Standard), Privat; automatische Verriegelung (Privat) | dazu Besetztkennung |
| Batterie | 2 x VARTA 1/2 AA (CR), 850 mAh | gleich |
| Schließzyklen | ca. 30.000 | ca. 25.000 (SAS sagt 30.000 → Konflikt) |
| Schutzart | IP30, Innenbereich, 0–55 °C | gleich |

Knauf: kehrt zum Schließen in die Ausgangsposition „Logo oben“ zurück und rastet ein (Q10 S. 7). Seitenansicht-Maße stehen im Text
(36 mm, Ø 50 mm, Ø 5 mm, 6,5 / 4 / 4 / 27,3 / 31,3 / 24,3 mm), lassen sich ohne Zeichnung aber nicht sicher zuordnen (**offen**).
Nachfolgename bei BURG: Flexo Q.Code / Flexo Q.RFID (Register be-extern).

### 6.7 Büro-Ausführungen
- **Türen innenliegend** (Büroschrank, Aufsatzschrank „einliegend“): wie Betrieb, Drehmuschel mit Zylinder (Q7, C).
- **Türen aufliegend:** Türen liegen auf dem Korpus, **Bügelgriffe**, **Sockelblende** (Q2, A). Griffmaße, Schloss, Sockelrücksprung: **offen**.
- **Schiebetürenschrank** (nur B1200): eigener Fachboden (Q2, A). Anzahl Türen, Laufschienen, Griffmulden, Schloss: **offen**.
- **Rollladenschrank** (nur B1200): laut Live-Seed **Querrollladen** (seitlich laufend, C). Lamellen, Führung, Griffleiste, Schloss: **offen**.
- **Hängerahmen** B950/B1200 für Hängemappen (Q2, A); Einhängung: **offen**.

### 6.8 Umwelt- und Gefahrstoffschränke
- **Auffangwannen:** verzinkte Stahlwannen, **Traglast 50 kg**, Breiten 600/950/1200 (Q1 Zubehör, A); in der Rasterleiste wie Fachböden
  verstellbar (Q3 S. 2, A). Im Foto flache Wannen mit hochgezogenem Rand über die ganze Innenbreite, mehrere Ebenen plus Bodenwanne (B).
  **WHG** = Wasserhaushaltsgesetz; WHG-Wannen sind für das Auffangen wassergefährdender Flüssigkeiten vorgesehen. Zulassungsdetails: **offen**.
- **Volumen** (widersprüchlich, siehe Konflikte):

| Breite | Katalog (Q1, A) | Shop-Titel Standard / WHG (Q8, C) |
|---|---|---|
| 600 | – | 11 l / 7 l |
| 950 | 20 l (Umwelt blau, grün, auch WHG); 18 l WHG (T30-Schrank) | 18 l / 11 l |
| 1200 | – | 23 l / 14 l |

- **Türlüftung:** rechteckiges Lochfeld unten in beiden Türen (gelber Umweltschrank, roter T30-Schrank; Q12, B); belüftete MSI-US- und grüne
  Schränke laut Shop oben und unten (Q8, C). Lochmaß/Teilung: **offen**.
- **Sicherheitsfach Typ 30:** feuerresistent 30 min (Q1, A); im Foto oben im Schrank, anthrazit, 2 kleine Türen mit eigenen Schlössern,
  Warnaufkleber (B). Innenmaße: **offen**.
- **Kennzeichnung:** runder Aufkleber „Umweltschrank“ mit GHS-Piktogramm oben links (B).
- **Normen (MSI-US):** Art. R5 162 / R5 170, NF X08.003, ISO 3864, Richtlinie 92/58/EWG (Q1, A – Zuordnung zu gelb vs. blau strittig).
- **Entlüftungsaufsatz** (Shop 22093): Form/Anschluss **offen**.

### 6.9 Zusammenfassung Bewegungen für das 3D-Modell

| Knoten | Bewegung | Bereich | Beleg |
|---|---|---|---|
| Tür links | Drehung um senkrechte Achse an der linken Außenkante | 0–110°, Endanschlag Türbegrenzer | A (Winkel), C (Achslage) |
| Tür rechts | Drehung um senkrechte Achse an der rechten Außenkante | 0–110° | A, C |
| Drehgriff | Drehung um Achse senkrecht zur Tür | 0° / 90° | A |
| Riegel | dreht mit dem Griff hinter dem Türblech | 0° / 90° | A (Funktion), D (Form) |
| Schließzylinder | Sperrt Griffdrehung | Zustand gesperrt/frei | A |
| Fachboden/Wanne | Höhenlage verstellbar | Schritte 25 mm | A |

## 7. Bilder

Siehe `bilder.json`. Auf der VM liegen nur kleine Freisteller (Live-Projekt). **Achtung:** `materialschrank*.webp` zeigt den MS-Schrank,
`fluegeltuerschrank*.webp` dagegen einen FS-Schrank (gelochter Sockel) – Namen vertauscht. Die wichtigsten Detailbilder
(Produktinformation MS mit Rasterleiste, Türbegrenzer, Puffer, Schloss) liegen nur als Seitenbilder auf dem Mac.

## 8. Belege

| ID | Quelle | Pfad | URL | Klasse |
|---|---|---|---|---|
| Q1 | Typenkatalog MS Betriebseinrichtungen, 19 S., Stand 01.02.2025 – Tabellen sind Bildseiten; Werte aus der Archivablesung (NOTIZEN-ROHDATEN.md, Abschnitte 'MS-Serie Betrieb' und 'MS Betrieb (Fortsetzung, S. 11–18)', abgelesen 06.10.2026) | `archiv/SCHAEFER Rack-Konfigurator/research/betriebseinrichtungen-2026-10/NOTIZEN-ROHDATEN.md` | https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Typen_Betrieb_MS-Serie_DE.pdf | A (Herstellerkatalog, Ablesung aus Bild – Lesefehler möglich, siehe konflikte) |
| Q2 | Typenkatalog MS Büroeinrichtungen, 13 S., Stand 01.02.2025 – Werte aus der Archivablesung (NOTIZEN-ROHDATEN.md, Abschnitt 'MS-Serie Büro') | `archiv/SCHAEFER Rack-Konfigurator/research/betriebseinrichtungen-2026-10/NOTIZEN-ROHDATEN.md` | https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Typen_Buero_MS-Serie_DE.pdf | A (wie Q1) |
| Q3 | Produktinformation MS-Serie, 8 S., Stand 09.07.2025 (Text je Seite) | `produktwissen/quellen/text/be-info-ms/` | https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Info_MS-Serie_DE.pdf | A |
| Q4 | Produktübersicht MS – FS – AST31, Stand 09.07.2025 | `produktwissen/quellen/text/be-produktuebersicht/` | https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Produktuebersicht_DE.pdf | A |
| Q5 | Nummernsysteme und Farbschlüssel SAS/Shop (NOTIZEN-ROHDATEN.md, Abschnitt 'Nummernsysteme'), dazu ARBEITSWEISE.md §1 | `archiv/SCHAEFER Rack-Konfigurator/research/betriebseinrichtungen-2026-10/NOTIZEN-ROHDATEN.md` | https://www.schaefer-betriebseinrichtungen.com/de/mediathek/ | A/C |
| Q6 | Live-Seed MS Betrieb (aus Q1 + SCHÄFER-Shop-Preisen 06.10.2026 abgeleitet, Shop-Nummern teils zusammengesetzt) | `schaefer-konfigurator-live/data/seed/products/04-ms-betrieb.json` | https://www.schaefer-shop.de | C |
| Q7 | Live-Seed MS Büro (aus Q2 + Shop-Preisen 06.10.2026) | `schaefer-konfigurator-live/data/seed/products/07-ms-buero.json` | https://www.schaefer-shop.de | C |
| Q8 | Live-Seed Umwelt-/Gefahrstoffschränke (dataStatus 'shop': SCHÄFER-Shop-Produkttitel, -nummern und Preise vom 06.10.2026; Rohseiten nicht im Register) | `schaefer-konfigurator-live/data/seed/products/05-umwelt.json` | https://www.schaefer-shop.de | C (Händlerangabe, indirekt) |
| Q9 | Live-Baukasten-Parameter 'cabinet' (Schätzwerte der Live-Entwicklung: MS-Sockel 55 mm, Rahmen seitlich ca. 40 mm, oben ca. 22 mm) | `schaefer-konfigurator-live/shared/builders-meta.js` |  | D |
| Q10 | BURG Bedienungsanleitung Qleo.Code 04-24 Rev. 01 (Zulieferer Elektronikschloss) | `produktwissen/quellen/text/be-ext-burg-qleo-code/` | https://bigboxx.de/media/pdf/48/cf/00/BURG_BAL_QleoCode_DE_04-24_Rev-01-komprimiert.pdf | A (Zulieferer) |
| Q11 | BURG Bedienungsanleitung Qleo.RFID 04-24 Rev. 01 | `produktwissen/quellen/text/be-ext-burg-qleo-rfid/` | https://bigboxx.de/media/pdf/db/42/f7/BURG_BAL_QleoRFID_DE_04-24_Rev-01-komprimiert.pdf | A (Zulieferer) |
| Q12 | Herstellerfotos Website (verkleinerte Freisteller im Live-Projekt): MS blau geschlossen/offen, Umweltschrank gelb, Umweltschrank T30 rot, Header Betrieb | `schaefer-konfigurator-live/public/assets/img/fotos/` | https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Bilder/Betrieb/ | B |
| Q13 | Register be-web: Bildbemerkungen zu den Originalfotos (678 x 480 px, nur auf dem Mac) | `produktwissen/quellen/register/be-web.jsonl` | https://www.schaefer-betriebseinrichtungen.com/de/betrieb/ | B |
| Q14 | Produktinformation FS-Serie (Vergleich: gleiche Tür-/Schlosstexte, Rasterleiste 26,5 mm, Bodenausgleich 25 mm) | `produktwissen/quellen/text/be-info-fs/` | https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Info_FS-Serie_DE.pdf | C für MS |

## 9. Konflikte

- **Fachboden-Raster MS:** 25 mm (Rasterleiste MS) (Q3 S. 2); 26,5 mm ('Fachboden FS … Raster von 26,5 mm', FS-Text auf MS-Info-Seite) (Q3 S. 5) – *26,5 mm gehört zur FS-Serie (Q14); für MS gilt 25 mm.*
- **SAS-Nummer Flügeltürschrank T400 H1935 B1200:** 842153001 (Q1 (Ablesung)); 842153001 = Aufsatzschrank B1200 (Q1 (Ablesung)); Muster 8421 3x 001 → 842133001 erwartet (C)
- **SAS-Nummer Lagerschrank 6 FB:** 842152001 (Q1 S. 12); 842152001 = Aufsatzschrank B950 (Q1 S. 4–7)
- **Großraumschrank offen T500 B950 SAS:** 84223101 (8 Stellen) (Q1); 842231010 (Q6); 842232101 (Muster) (C)
- **Großraumschrank Vollblech T600 B950:** SAS 842132101 / Shop 44023 'lt. Katalog' (Q1 S. 11); 842132101 = Großraum T500 B950; 44023 = Schwerlast T600 B950 (Q1)
- **Gefahrstoffschrank MSI-US (gelb) SAS-Nummern:** B600 H1585 und H1935 beide 842640110900 (Q1); B950 H1585 842132001 (= Flügeltürschrank B950 H1935) (Q1); B1200 H1585 842153001 (= Aufsatzschrank B1200) (Q1); B950 H1935 842642111901 (= Umweltschrank blau H1585) (Q1) – *Sehr wahrscheinlich Ablesefehler; Katalogseiten 13–17 neu ablesen.*
- **Ausstattung Gefahrstoffschrank gelb H1935:** 3 Auffangwannen (B600/B950), 1 Fachboden (B1200) (Q1); 4 Wannen à 11/18/23 l (Shop 132500/132501/132502) (Q8)
- **Farbe/Name der 'blauen' Umweltschränke 131315 und 22079:** Umweltschränke blau, nur 020/023 (Q1); Gefahrstoffschrank MSI-US belüftet, Korpus 5010, Normen R5 162/R5 170 … (Q8); Normen gehören zu den gelben MSI-US-Schränken (Q1)
- **Volumen Auffangwanne/WHG-Wanne B950:** 20 l (Standard und WHG, Umwelt blau/grün) (Q1); 18 l WHG (T30-Schrank) (Q1); 18 l Standard, 11 l WHG (Shop-Titel Umweltschrank B950) (Q8) – *Evtl. unterschiedliche Wannentypen; Katalogbild und Shop-Datenblatt prüfen.*
- **Schiebetür-/Rollladenschrank Höhe der größeren Ausführung:** H1585, 4 FB (Q1/Q2 Ablesung); H1935 (194050/194051, 194056/194057) (Q7); SAS 842433001: Höhenziffer 3 steht im Nummernmuster für H1935 (842131… = FT H1935) – spricht für H1935 (C)
- **SAS Schiebetür- und Rollladenschrank H1225:** beide 842423001 (Q2)
- **Höhe der kleinen Schränke:** 1215 (Betrieb) (Q1, Q3); 1225 (Büro) (Q2) – *Kann echte Abweichung (andere Sockel/Dach) oder Ablesefehler sein.*
- **Shop-Nummern Büroregal H1585 und Büro-Aufsatzregal (Lichtgrau):** 202762/202772/202782; 206361/206362/202363 (Q2); 402951/403331/403781; 402581/402851/402891 (Q7)
- **Schließzyklen QLEO.RFID:** bis zu 30.000 (Q3 S. 7); ca. 25.000 (Q11 S. 3)
- **Fachbodenlast Aktionsartikel B950:** 35 kg (Q1 S. 3); 50 kg (Standard-Flügeltürschrank) (Q6)
- **Fachbodenlast Schwerlastschrank T600:** 4 FB à 50 kg (Q1); Schwerlast-Fachboden 100 kg T600 B950 (22567) als Zubehör (Q1 S. 18–19)
- **Farbton rote Türen (T30):** RAL 3003 Rubinrot (Q8); 'rot (RAL 3000?)' (Sichtung) (Q13)
- **Farbton gelbe Türen:** RAL 1004 Goldgelb (Q8); 'RAL 1004/1023?' (Sichtung) (Q13)
- **Bilddateinamen im Live-Projekt:** materialschrank.webp / -offen.webp zeigen den MS-Schrank blau (Q12 (Sichtung)); fluegeltuerschrank.webp / -offen.webp zeigen den FS-Schrank 7016 mit gelochtem Sockel (Q12, Q13) – *Namen sind vertauscht gegenüber der Familienzuordnung – nur Hinweis, keine Änderung im Live-Projekt.*

## 10. Offene Punkte (für Klasse A nötig)

| Frage | Warum | Mögliche Quelle |
|---|---|---|
| Typenkatalog-Tabellen (Bildseiten) Seite für Seite neu ablesen: alle SAS-/Shop-Nummern, Fachbodenzahl und -last, Farben je Typ, Wannen | mehrere Nummern doppelt/unvollständig (siehe konflikte); Grundlage für Konfigurator | https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Typen_Betrieb_MS-Serie_DE.pdf ; https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Typen_Buero_MS-Serie_DE.pdf ; Seitenbilder quellen/seiten/be-typen-ms-*/ (nur Mac) |
| Rasterleiste: Lochform, Lochmaß, Abstand zur Vorder-/Hinterkante, Anzahl Lochreihen je Seite, Höhe des ersten Lochs über Boden | 3D-Pilotmodell braucht exaktes Lochbild; nur Teilung 25 mm belegt | Detailfoto/Fertigungszeichnung bei SAS anfragen; Foto https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Bilder/Betrieb/SCHAEFER_Betriebseinrichtungen_Betrieb_MS_Schrank_blau_offen.png in voller Größe (Mac) ansehen |
| Scharniere: Anzahl je Tür, Höhenlage, Bauart, Lage der Drehachse | Türbewegung im 3D-Modell | SAS (Zeichnung/CAD); Shop-Bildergalerie der MS-Flügeltürschränke (Produkt-Sitemap https://www.schaefer-shop.de/product/sitemap/products.xml, Bilder sitemap-image) |
| Türbegrenzer: Bauform und Einbauort | Endanschlag 110° konstruktiv darstellen | SAS; Detailfoto |
| Gummipuffer: Anzahl, Lage, Form | Detail im 3D-Modell | SAS; Detailfoto |
| Drehmuschelschloss: Hersteller/Typ (vermutlich BURG Griffschale, z. B. GSC), Außenmaße, Ausschnitt, Riegelform, Riegelziel, Drehrichtung | Schlossmodell mit Riegelbewegung; nur Funktion belegt | https://burg.shop/Griffschale-Set-GSC-verschiedenschliessend/W-GRS-01 ; https://www.burg.de/de/produkte/griffschalen ; BURG_catalog_standardprodukte-mechanik_12-23.pdf (Register be-extern, nur Mac) |
| Doppeltür: Schlagleiste ja/nein, Haltung des linken Standflügels (Kantenriegel/Schnäpper), Riegel greift wohin | Schließlogik und Kollisionsprüfung im 3D | Foto MS offen in voller Auflösung; SAS |
| Schrankverbindung: Lage/Anzahl/Durchmesser der vorbereiteten Bohrungen, Schraubentyp, Artikelnummer | Anker für Schrankreihen im Konfigurator | SAS; Montageanleitung MS (nicht im Register) |
| Sockel: genaue Höhe, Rücksprung, Stellfüße/Bodenausgleich vorhanden? | Unterbau im 3D-Modell | Maßzeichnung SAS; Shop-Datenblatt |
| Blechdicken (Korpus, Tür, Fachboden), Kantungen, Rückwandbauart, Türspaltmaße, Türdicke | Klasse-A-Geometrie | Fertigungszeichnungen/CAD SAS |
| Fachboden-Abmessungen (Breite, Tiefe, Kantungshöhe) und Auflagehaken | Fachboden-Modell und Raster-Einhängung | Shop-Datenblätter der Zusatzböden 20439/22618/20491 … |
| Auffangwannen: Innenmaße, Randhöhe, Volumen je Breite, WHG-Zulassung (Unterschied Standard/WHG) | Wannenmodell und Konfigurator-Volumenangabe; Werte widersprechen sich | https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Typen_Betrieb_MS-Serie_DE.pdf S. 13–19; Shop-Seiten Umweltschrank |
| Entlüftungsaufsatz 22093: Form, Anschluss, Lage | Zubehörmodell | https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Typen_Betrieb_MS-Serie_DE.pdf S. 17–19 |
| Schiebetür- und Rollladenmechanik (Türen, Schienen, Lamellen, Griffe, Schloss) | Bewegungsmodell Büroschränke | https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Typen_Buero_MS-Serie_DE.pdf S. 10–11; Shop-Produktbilder |
| Büroschrank aufliegend: Bügelgriff-Maße und -Abstand, Sockelblende, Schloss | Variante im 3D | https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Typen_Buero_MS-Serie_DE.pdf S. 5–9 |
| Fotos aller übrigen MS-Typen (Regal, Aufsatz, Schwerlast, Großraum, Lagerschrank mit Kästen, MSI-US gelb, blau, grün, Büro komplett) | Render-Abgleich Phase 4 | SCHÄFER-Shop Produkt-Sitemap und sitemap-image (https://www.schaefer-shop.de/product/sitemap/sitemap.xml); Typenkatalog-Abbildungen |
| QLEO: Zuordnung der Seitenansicht-Maße (36 mm, Ø 50, Ø 5, 6,5/4/4/27,3/31,3/24,3) und der Einbaulochung (72 mm, 84 mm, 135°) | Schlossmodell | Seitenbilder quellen/seiten/be-ext-burg-qleo-code/seite-003.png und -004.png (Mac); STEP-Dateien auf Anfrage bei BURG |
| Bestellnummern der Schlossoptionen QLEO.Code/RFID und der Schrankverbindung | Konfigurator-Stückliste | SAS / Shop |
| Farben Schwerlast/Großraum/Aufsatzschrank (6 Farben?) und Farbbedeutung 117 | Regeln im Konfigurator | https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Typen_Betrieb_MS-Serie_DE.pdf |
| Türregalböden MS-M 2512 (155557): für welche Schränke, Maße | Zubehörzuordnung | Shop / SAS |
| Anzahl Türen bei B800 (1 oder 2 Flügel) | 3D-Variante | https://www.schaefer-betriebseinrichtungen.com/fileadmin/Redakteur/LBE/Broschueren/SCHAEFER_Betriebseinrichtungen_Typen_Betrieb_MS-Serie_DE.pdf (Abbildungen) |
