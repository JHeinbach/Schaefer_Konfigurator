# Arbeitstische AST31 und AST31-EL

Inhalt: Überblick, Baukasten, alle Tische und Zubehörteile mit Artikelnummern, Konfigurationsregeln, Konstruktion (so weit
belegt), Belege, Konflikte und offene Punkte. Stand 02.12.2026, Phase 2 (offline, nur lokale Quellen).
Maschinenlesbar: `daten.json`, Bilder: `bilder.json`.

## 1. Überblick

Der AST31 ist ein Arbeitstisch-Baukasten von SCHÄFER Betriebseinrichtungen (Hersteller SCHÄFER Ausstattungssysteme GmbH, SAS).
Es gibt zwei Grundtische:

| | AST31 (manuell) | AST31-EL (elektrisch) |
|---|---|---|
| Gestell | Stahlrohrgestell, Höhenverstellung **Rohr-in-Rohr** (ein Innenrohr gleitet im Außenrohr) | **T-Fuß-Gestell aus Aluminium** (Säule mit querliegendem Fuß) |
| Antrieb | von Hand | **Spindelhubantrieb mit Synchronsteuerung** (ein Motor dreht eine Gewindespindel; die Steuerung hält beide Säulen gleich hoch) |
| Arbeitshöhe | **800–1030 mm** (Q2 S. 7) | **725–1150 mm** per Knopfdruck (Q2 S. 7) |
| Last | **500 kg** (Q2 S. 2) | **400 kg** (Q2 S. 3) |
| Bodenausgleich | Bodenausgleichfüße (Q2 S. 2/6) | Kunststoffgleiter mit integriertem Bodenausgleich (Q2 S. 3) |
| Gestellfarben | G7035 lichtgrau, G9006 weißaluminium | nur G9006 |
| Breiten × Tiefe | 750 / 1500 / 2000 × 800 mm | 750 / 1500 / 2000 × 800 mm |
| Platten | D11 Melaminharz 25 mm, 2 mm ABS-Kante; MP Multiplex Buche 30 mm, gerundete Kanten | wie manuell |

Dazu kommen: Aufbauportal niedrig (H1000) oder hoch (H1600, laut Produktinformation 1615 mm), Lochwände, Verstellböden,
Ablageboden (nur manuell), Seitenblenden, Laufschienen, Energieleiste, LED-Leuchte, Halter, hängender Schubladenblock,
Rollwagen. Die rückseitige Multifunktionsblende gehört zum Grundtisch.

Typbezeichnung: `AST 31[-EL] <Breite dm>x<Tiefe dm> G<Gestell-RAL> <Platte>`, z. B. „AST 31 15x8 G9006 D11“ = 1500 × 800 mm,
Gestell RAL 9006, Melaminplatte.

## 2. Quellen

| ID | Quelle | Fundort |
|---|---|---|
| Q1 | Typenkatalog AST31 (Produktdatenblätter, 07./08.07.2025, 14 S.) | `quellen/text/be-typen-ast31/`; Mediathek-PDF (SHA identisch mit Archiv) |
| Q2 | Produktinformation AST31 (08.07.2025, 12 S.) | `quellen/text/be-info-ast31/` |
| Q3 | Beispielkonfigurationen AST31 (08.07.2025, 9 S.) | `quellen/text/be-bsp-ast31/` |
| Q4 | Archivauswertung inkl. Web-Konfigurator (config.xml, article-list.xml, logic.js), 06.10.2026 | `archiv/…/betriebseinrichtungen-2026-10/NOTIZEN-ROHDATEN.md` |
| Q5 | Bildbeschreibungen der drei Website-Fotos | `quellen/register/be-web.jsonl` (Bilder nur auf dem Mac) |
| Q6 | Live-Modellvertrag AST31 | `schaefer-konfigurator-live/shared/ast31-model.js` (projekteigen, Klasse C) |
| Q7 | Live-Baukasten „workbench“ | `schaefer-konfigurator-live/shared/builders-meta.js` (projekteigen, kein Beleg) |
| Q8 | Produktübersicht MS–FS–AST31 | `quellen/text/be-produktuebersicht/` |
| Q9 | Archivauswertung FS-Zubehör (Türregalböden 155557) | NOTIZEN-ROHDATEN.md, Abschnitt FS |

Belegklassen: A Herstellerangabe, B Foto, C abgeleitet, D Annahme (`ARBEITSWEISE.md` §6). Ohne Zusatz gilt in den Tabellen **A**.

Wichtig: Die Kataloge sind **Bildseiten**. Lokal ist nur der Text (Artikellisten, Werbetexte) vorhanden. Jedes Datenblatt im
Typenkatalog trägt „Seite 1 / 2“ – **die Seiten 2 (vermutlich technische Daten und Maßzeichnung) fehlen im PDF**. Deshalb sind
fast keine Konstruktionsmaße belegt.

## 3. Farben und Kürzel

| Kürzel | Bedeutung | wo |
|---|---|---|
| G7035 | Gestell RAL 7035 lichtgrau | Tisch manuell, Lochwand, Verstellboden |
| G9006 | Gestell RAL 9006 weißaluminium | Tisch manuell und EL, Lochwand, Verstellboden |
| G7016 | RAL 7016 anthrazitgrau | Portalsäulen (immer), Laufschienen, Seitenblende |
| G5010 | RAL 5010 enzianblau | Seitenblende |
| F7035 / F9006 | Farbe der Portal-Füllung („Lochfüllung“ – Deutung aus Q4, C) | Portal |
| D11 | Melaminharzplatte 25 mm; Dekor im Web-Konfigurator „weiß“ (siehe Konflikt) | Platte, Ablageboden (Farbcode 000) |
| MP | Multiplex Buche 30 mm (Farbcode 100) | Platte, Ablageboden |
| 024 / 050 / 000 | schwarz (Halter) / weiß (Energieleiste) / ohne Farbe | Zubehör |
| 020/023/111/120/210/211 | Schubladenblock Gestell/Blende 7035/7035, 9006/9006, 7035/5010, 7035/7016, 9006/7016, 9006/5010 | Schubladenblock |

Nummernsysteme: Tische und Portale haben 6-stellige Nummern (Typenkatalog). Zubehör hat SAS-Nummern `B845220…` + 3-stellige
Farbe; der Web-Konfigurator und die Beispielkonfigurationen nutzen für Zubehör zusätzlich 6-stellige Nummern (z. B. 402962).
Die Zuordnung Web-Nummer ↔ SAS-Nummer ist über Farbe/Breite abgeleitet (C).

## 4. Grundtische

### 4.1 AST31 manuell (Q1 S. 2)

| Breite × Tiefe | G7035 D11 | G7035 MP | G9006 D11 | G9006 MP | Webpreis D11 / MP (Q4) |
|---|---|---|---|---|---|
| 750 × 800 | 403871 | 403872 | 403873 | 403874 | 399,00 / 419,00 € |
| 1500 × 800 | 403879 | 403880 | 403881 | 403882 | 419,00 / 499,00 € |
| 2000 × 800 | 403883 | 403884 | 403885 | 403886 | 499,00 / 529,00 € |

Preise: Web-Konfigurator (article-list), laut Notiz für lichtgrau und weißaluminium gleich; Zuordnung buche/weiß bei 1500/2000
nach Reihenfolge der Notiz (C).

### 4.2 AST31-EL elektrisch (Q1 S. 4), nur G9006

| Breite × Tiefe | D11 | MP | Webpreis (Q4, Platte egal) |
|---|---|---|---|
| 750 × 800 | 403887 | 403888 | 2.799,00 € |
| 1500 × 800 | 403891 | 403892 | 2.899,00 € |
| 2000 × 800 | 403893 | 403894 | 2.949,00 € |

## 5. Zubehör

### 5.1 Seitenblenden „PST AST31 SV“ (seitliche Multifunktionsblende, Q1 S. 3, Q2 S. 5)

| Farbe | SAS | Web (Q4) | Preis |
|---|---|---|---|
| RAL 5010 blau | B845220014011 | 403822 | 49,99 € |
| RAL 7035 lichtgrau | B845220014020 | 403818 | 49,99 € |
| RAL 7016 anthrazit | B845220014021 | 403824 | 49,99 € |
| RAL 9006 weißaluminium | B845220014023 | 403820 | 49,99 € |

Je Tischseite eine Blende; Beispiele nutzen 2 × 403824. Auf den Fotos gelocht (B).

### 5.2 Aufbauportale (Q1 S. 5/6), Säulen immer G7016

| Breite | H1000 F7035 | H1000 F9006 | H1600 F7035 | H1600 F9006 |
|---|---|---|---|---|
| 750 | 403895 | 403896 | 403903 | 403904 |
| 1500 | 403899 | 403900 | 403907 | 403908 |
| 2000 | 403901 | 403902 | 403909 | 403910 |

Web-Konfigurator: nur „Aufbau niedrig 403808 – 89,00 €“ und „Aufbau hoch 403809 – 159,00 €“ (Konflikt, siehe §9).
Portal niedrig: für Sichtlagerkästen, Monitor-/Tablethalter und eine höhenverstellbare Werkzeuglochplatte. Portal hoch
(1615 mm): Platz für weitere Lochplatten, Schienensysteme und Leuchten (Q2 S. 8). Beide Portale sind **direkt mit dem
Gestell verbunden** (Q2 S. 6).

### 5.3 Lochwände „PST AST-PL3“, Höhe 380 mm (Q1 S. 7)

| Breite | G7035 SAS / Web | G9006 SAS / Web | Webpreis |
|---|---|---|---|
| 750 | B845220028020 / 403810 | B845220028023 / 403814 | 49,99 € |
| 1500 | B845220029020 / 403812 | B845220029023 / 403816 | 59,00 € |
| 2000 | B845220030020 / 403813 | B845220030023 / 403817 | 65,00 € |

### 5.4 Verstellböden (Q1 S. 8, Q2 S. 9) – Tiefe und Neigung stufenlos

| Breite | G7035 SAS / Web | G9006 SAS / Web | Webpreis |
|---|---|---|---|
| 750 | B845220045020 / 402975 | B845220045023 / 402976 | 99,00 € |
| 1500 | B845220046020 / 402977 | B845220046023 / 402978 | 109,00 € |
| 2000 | B845220047020 / 402979 | B845220047023 / 402980 | 119,00 € |

### 5.5 Ablageböden unten (Q1 S. 9) – nur manuelles Gestell

| Breite | MP (Buche) SAS / Web | D11 SAS / Web („weiß“) | Webpreis |
|---|---|---|---|
| 750 | B845220020100 / 403834 | B845220051000 / 400039 | 109,00 € |
| 1500 | B845220022100 / 403836 | B845220052000 / 400049 | 159,00 € |
| 2000 | B845220023100 / 403837 | B845220053000 / 400059 | 179,00 € |

Hinweis: Die MP-Böden heißen „PST AST-PL3 Ablageboden“, die D11-Böden „PST AST-31 Ablageboden“.

### 5.6 Laufschienen (Q1 S. 10) – nur Portal hoch, max. 2

| Teil | SAS | Web | Webpreis |
|---|---|---|---|
| Laufschienenset 750 G7016 | B845220034021 | 402964 | 99,00 € |
| Laufschienenset 1500 G7016 | B845220035021 | 402965 | 129,00 € |
| Laufschienenset 2000 G7016 | B845220036021 | 402966 | 129,00 € |
| Zubehörset Laufschiene | B845220037000 | – | – |

### 5.7 Energieleisten weiß (Q1 S. 12)

750: B845220031050 · 1500: B845220032050 (Web 402962, Q3) · 2000: B845220033050. Steckdosenzahl unbelegt.

### 5.8 Halter und Befestigung (Q1 S. 11), Farbe schwarz (024)

| Teil | SAS | Web (Q3) |
|---|---|---|
| Handyhalter | B845220038024 | 402968 |
| Tablethalter | B845220039024 | – |
| Monitorhalter | B845220040024 | 402970 |
| Monitorhalter m. Tastatur | B845220041024 | 402971 |
| Becherhalter offen (Katalog: „Bechherhalter“) | B845220042024 | 402972 |
| Becherhalter geschlossen | B845220043024 | 402973 |
| Spreizmutterset 16 St. | B845220054000 | – |

Becherhalter = Universalhalter aus Kunststoff, offen oder geschlossen (Q2 S. 11). Halter für Smartphone, Tablet, Monitor
„individuell einstellbar“ (Q2 S. 11).

### 5.9 Schubladenblock (Container) und Sortimentskästen (Q1 S. 13, Q2 S. 10)

„Schubladenblock 18x27E 2S-H100“ = hängt unter der Arbeitsplatte, **2 Schubladen Nennhöhe 100**, **kugelgelagerte
Vollauszüge** (Schublade lässt sich ganz herausziehen). „18x27E“ ist eine Rasterbezeichnung in Einheiten – Bedeutung unbelegt.

| Gestell / Blende | SAS | Web „Container“ (Q4) | Preis |
|---|---|---|---|
| 7035 / 7035 | B845220048020 | 404791 | 369,00 € |
| 9006 / 9006 | B845220048023 | 404799 | 369,00 € |
| 7035 / 5010 | B845220048111 | 404792 | 369,00 € |
| 7035 / 7016 | B845220048120 | 404795 | 369,00 € |
| 9006 / 7016 | B845220048210 | 404796 | 369,00 € |
| 9006 / 5010 | B845220048211 | 404797 | 369,00 € |
| Einrichtung Sortimentskästen 18x27E H75 (Einsatzkastenset ABS) | B845220050000 | – | – |

### 5.10 Rollwagen, Leuchte, Sonstiges

| Teil | Nummer | Beleg |
|---|---|---|
| AST31 Rollwagen RAL 9006/7016 | B845220049210 | Q1 S. 14 (nur Name und Farbe) |
| Lampe LED LightBar Matrix | 157090 | Q3 S. 3/7/9 |
| Befestigung LightBar | 157094 | Q3 S. 3/7/9 |
| Türregalböden (MS-M 2512, 10 St.) | 155557 | Q3 S. 5, Q9 |

### 5.11 Beispielkonfigurationen (Q3)

1. Manuell 15x8 G9006 D11 (403881), 2 Seitenblenden 403824, Portal H1600 F9006 (403908), 2 Verstellböden 402978,
   2 Laufschienensets 402965, Becherhalter geschlossen, LightBar + Befestigung.
2. Manuell 15x8 G7035 MP (403880), 2 Seitenblenden 403824, Portal H1000 F7035 (403899), Lochwand 403812,
   Schubladenblock 404795, Becherhalter offen, Energieleiste 402962, Türregalböden 155557.
3. EL 15x8 G9006 D11 (403891), Portal H1600 „F9006“ 403907, Verstellboden „403978“, 2 Laufschienensets, Becherhalter
   geschlossen, LightBar + Befestigung, Monitorhalter 402970.
4. EL 15x8 G9006 MP (403892), Portal 403907, Lochwand 403816, Verstellboden „403978“, 2 Laufschienensets,
   Schubladenblock 404795, Energieleiste 402962, LightBar + Befestigung, Monitorhalter m. Tastatur 402971, Handyhalter 402968.

## 6. Konfigurationsregeln

Aus dem Web-Konfigurator (logic.js, Q4) – Klasse A, sofern nicht anders vermerkt:

- **EL**: Gestellfarbe nur weißaluminium (G9006); **keine Seitenblenden**; **kein Ablageboden** (auch Q2 S. 9).
- **Aufbau „ohne“**: keine Böden, keine Lochwände, keine Laufschienen.
- **Aufbau niedrig**: max. 2 Lochwände. 0 oder 1 Lochwand → max. 2 Verstellböden; 2 Lochwände → keine Verstellböden.
- **Aufbau hoch**: 0 oder 1 Lochwand → max. 4 Verstellböden; 2 Lochwände → max. 2; 3 Lochwände → keine (Obergrenze 3 Lochwände abgeleitet, C).
- **Laufschienen**: nur bei Aufbau hoch, max. 2.
- **Schubladenblock**: Breite 750 nur links ODER rechts; 1500/2000 auch beidseitig.
- **Menge** 1–99. Konfigurationscode: Mischbasis-Zahl im Base64-Alphabet.
- Abgeleitet (C): Breite des Zubehörs = Tischbreite; Portal-Füllung und Lochwand/Verstellboden in den Beispielen in
  Gestellfarbe; LightBar immer mit Befestigung und in allen Beispielen mit Portal hoch.
- Schubladenblock-Farbe ist frei, auch abweichend vom Tisch (Bsp. 4: G9006-Tisch mit Block 7035/7016).

## 7. Konstruktion

Was belegt ist, und was für ein 3D-Modell noch fehlt. Für 3D gilt: ohne Datenblatt-Seite 2 sind fast alle Profilmaße **offen**.

**Arbeitsplatte.** D11: Spanplatte mit beidseitiger Melaminharz-Beschichtung, **25 mm**, **2 mm ABS-Kante** (Kunststoffkante),
kratz-, stoß- und abriebfest (Q2 S. 3/4). MP: **Multiplex Buche 30 mm**, querverleimt, wasserfest verleimt, **abgerundete
Kanten**, gut verschraubbar (Q2 S. 3/4). Plattenmaß B × 800 mm (A). Kantenradius, Plattenüberstand: offen.

**Gestell manuell.** Stahlrohrgestell, Rohr-in-Rohr, Arbeitshöhe 800–1030 mm → Verstellweg 230 mm (C). Ob stufenlos
(Klemmschraube) oder gerastert (Bolzen in Lochreihe), Rohrquerschnitt und Wandstärke: **nicht belegt**. Bildbeschreibung
nennt „Teleskopbein“ (B). Unten **Bodenausgleichfüße**: integrierter, feinjustierbarer, vibrationsdämpfender Höhenversteller
(Q2 S. 6). Anzahl der Beine nicht belegt (4 als Annahme D).

**Gestell AST31-EL.** T-Fuß-Gestell aus Aluminium, G9006 (A). **Spindelhubantrieb mit Synchronsteuerung** (A), laut Bild-
beschreibung **2 Hubsäulen** (B). Hub 725–1150 mm = 425 mm (C). Kunststoffgleiter mit integriertem Bodenausgleich (A).
Hubgeschwindigkeit, Säulenquerschnitt, Stufenzahl, Motoranzahl, Lage der Steuerbox: **nicht belegt**.

**Bedienteil / Display AST31-EL.** Belegt ist nur: Verstellung „per Knopfdruck“ (Q2 S. 7) und ein Bedienteil **vorne links
unter der Platte** (Bildbeschreibung Q5, B). **Keine lokale Quelle beschreibt Tasten, Display oder Memory-Positionen** –
weder ob die Höhe in cm oder mm angezeigt wird noch ob eine Nachkommastelle erscheint. Das steht typischerweise in der
Bedienungsanleitung des Herstellers von Hubsäulen und Steuerung; dieser Zulieferer ist in keiner lokalen Quelle genannt
(Typenschild an Steuerbox/Säule oder Montage-/Bedienungsanleitung AST31-EL bei SAS anfragen). Für den Betrachter darf eine
Höhenanzeige daher nur als **Annahme D** gekennzeichnet gezeigt werden.

**Rückseitige Multifunktionsblende.** Blende hinten unter der Platte: steift das Gestell aus, nimmt Werkzeughalter auf,
führt und ordnet Kabel, trägt Zubehör unter der Platte (Q2 S. 5). Gelocht laut EL-Foto („Kniebereichsblende gelocht“, B).
Gehört zum Grundtisch („serienmäßig“, Q4, C).

**Seitliche Multifunktionsblende.** Steift aus und dient als Sichtschutz (Q2 S. 5). Auf den Fotos gelocht, anthrazit (B).

**Aufbauportal.** Zwei Säulen RAL 7016 mit Füllung F7035/F9006, H1000 bzw. H1600 (1615 mm laut Q2 S. 8), Breite = Tisch-
breite. **Direkt mit dem Gestell verbunden** (Q2 S. 6) → beim EL fährt das Portal mit der Platte (C). Säulenprofil,
Lochbild, Querriegel, Bezugspunkt der Höhe: **nicht belegt**.

**Lochwand PL3.** Werkzeuglochplatte **380 mm hoch**, Breite 750/1500/2000 (Nennmaß), am Portal höhenverstellbar
(Q2 S. 8). Lochform, Teilung, Blechdicke: **nicht belegt**.

**Verstellboden.** Oberhalb der Platte am Portal, **Tiefe und Neigung stufenlos** einstellbar (Q2 S. 9) – im Modell zwei
Bewegungen (Schub in Tiefe, Drehung um die Querachse). Bereiche und Klemmung: nicht belegt.

**Ablageboden.** Ablagefläche im Fußbereich, nur manuelles Gestell (Q2 S. 9). Höhe und Auflage: nicht belegt.

**Laufschiene, Energieleiste, LED.** Laufschiene mit Zubehörset zur Führung und Aufhängung von Werkzeug; LED-Leuchte;
Energieleiste versorgt Geräte am Tisch (Q2 S. 10). Profile, Steckdosen, Leistung: nicht belegt.

**Schubladenblock.** Hängend unter der Platte, 2 Schubladen H100, kugelgelagerte Vollauszüge, Einsatzkastenset ABS (H75)
(Q2 S. 10, Q1 S. 13). Außenmaße, Aufhängung, Griff, Schloss: nicht belegt.

**Rollwagen.** Nur Name und Farbe 9006/7016 belegt.

## 8. Live-Konfigurator (Ist-Stand, nur zur Info)

`shared/ast31-model.js`: Breiten 750/1500/2000; Höhenbereich EL D11 725–1150, **EL MP 730–1155** (+5 mm Plattendicke),
manuell 800–1030; Modell `AST31_<B>_Multiplex.glb`, Revision 20261010d (GLB nicht im VM-Checkout).
`builders-meta.js`: Parameter „workbench“ (u. a. „Melaminharz lichtgrau“ und „weiß“) – projekteigen, kein Herstellerbeleg.

## 9. Konflikte

| Thema | Angabe A | Angabe B |
|---|---|---|
| EL-Gestell | T-Fuß Aluminium, nur G9006 (Q1 S. 4, Q2 S. 3) | „C-Fuß-Gestell 7035, 2 Hubsäulen“ (Q5 Foto) |
| Dekor D11 | „weiß“ (Web-Konfigurator) | „lichtgrau/weiß“ (Q4-Notiz); „Platte grau“ (Q5 Foto) |
| Portalsäulen | G7016 (Q1) | Foto AST31_2: „Säulen 7035 (Lochraster)“ (Q5) |
| Höhe Portal hoch | H1600 (Q1) | 1615 mm (Q2 S. 8) |
| Bsp. 3/4 Portal | 403907 als „F9006“ (Q3) | 403907 = F7035, 403908 = F9006 (Q1) |
| Bsp. 3/4 Verstellboden | 403978 (Q3) | 402978 (Q3 S. 3, Q4) – vermutlich Tippfehler |
| Portal-Nummern | 12 Nummern 403895–403910 (Q1) | Web: nur 403808 (niedrig) / 403809 (hoch) |
| EL-Höhe mit MP | 725–1150 für beide Platten (Q2) | 730–1155 bei MP (Q6, C) |
| Gestellfarbe manuell im Foto | G7035/G9006 (Q1) | „Gestell 7035/7016, Füße 7016“ (Q5) |
| Seitenblenden bei EL | ohne Einschränkung (Q1 S. 3) | bei EL gesperrt (Q4 logic.js) |

## 10. Offene Punkte (wichtigste für 3D)

1. **Datenblatt-Seite 2** aller 13 Produktdatenblätter (Maße, Rohrquerschnitte, Zeichnungen) – bei SAS anfordern.
2. **Datenblatt- und Info-Bilder ansehen** (nur auf dem Mac: `quellen/seiten/be-typen-ast31/`, `be-info-ast31/`, `be-bsp-ast31/`).
3. **Rohr-in-Rohr**: Querschnitt, stufenlos oder Raster, Klemmung.
4. **EL**: Hubsäulen (Querschnitt, Stufen, Motoren), Hubgeschwindigkeit, Steuerbox, **Handschalter mit Display** (Anzeige,
   Tasten, Memory) – Herstellerhandbuch des Antriebs/der Steuerung, Zulieferer unbekannt.
5. **Portal**: Säulenprofil, Lochbild, Bezugspunkt der Höhe; **Lochwand PL3**: Lochform und Teilung.
6. **Verstellboden**: Verstellweg und Neigungswinkel; **Schubladenblock**: Außenmaße, Auszugsweg, „18x27E“.
7. **Rollwagen, Energieleiste, LightBar, Halter**: keine Geometrie.
8. **Web-Konfigurator-Rohdaten** (config.xml, article-list.xml, logic.js) lokal sichern:
   https://www.schaefer-betriebseinrichtungen.com/konfigurator/ast
9. **Digital Twin / Live-GLB** auf dem Mac auswerten (`~/Documents/Documents/3D Modelle/AST31 Höhenverstellbar`).

Die vollständige Liste mit Begründung und Quelle steht in `daten.json` → `offen`.
