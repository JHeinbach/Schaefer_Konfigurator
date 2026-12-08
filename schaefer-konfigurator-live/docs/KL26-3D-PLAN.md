# Kleiderspind KL26 – Bauplan 3D (Produktionsreife)

Stand 08.12.2026. Je Bauteil: Maß, Quelle und Belegklasse. Grundsatz aus `AGENTS.md`: 3D nur nach echten Vorlagen (CAD, SCHÄFER-Fotos, Katalog); Schätzungen stehen als **geschätzt** im Code.

Belegklassen: **CAD** = aus dem SCHÄFER-CAD vermessen (`data/cad/ba26/KL 3-300 S-Loch Sitzbank BA26.glb`) · **Foto** = an Fotos von SCHÄFER bzw. Schäfer Shop „Select“ (Hersteller Schäfer Ausstattungssysteme, gleiche Gruppe) gemessen · **übereinstimmend** = mehrere Hersteller bauen es gleich (C+P Classic PLUS, HOLEX, Wolf) · **geschätzt** = keine Vorlage.

Inhalt: 1. Korpus · 2. Türen · 3. Schloss · 4. Innenleben · 5. Doppel-Abteile · 6. Öffnen ohne Überschneidung · 7. Offene Punkte

## 1. Korpus

| Bauteil | Maß (mm) | Quelle | Klasse |
|---|---|---|---|
| Korpus 3 × 300 | 900 × 500 × 1750 | CAD | CAD |
| Seitenwand, Front | 19 breit | CAD | CAD |
| Mittelwand, Front | 38 breit, U-Profil 26 tief, Blech 0,5, Steg mittig | CAD | CAD |
| Bodenblech oben | 69,8 über Korpusunterkante | CAD | CAD |
| Einhängeschlitze | 13 Schlitze, Mitten 197 … 1424 über Innenboden (`RASTER`) | CAD „KL Mittelwand BA26“ | CAD |

## 2. Türen

| Bauteil | Maß (mm) | Quelle | Klasse |
|---|---|---|---|
| Tür 300 | 256 × 1649 × 19, Unterkante 59 über Korpusunterkante, bündig im Rahmen | CAD | CAD |
| Fuge zu Seiten- und Mittelwand | 3 | CAD | CAD |
| S-Lochung | Felder z 160–279 und 1505–1622 (Tür), Löcher 3–7 mm | CAD | CAD |
| Halbe Türen (KL26-G) | je 816,5 hoch, Fuge 16 (`SPALT_HALB`) | Vorbilder 4–8, Select ≈ 31 Riegel samt Fugen | **geschätzt**, bleibt bis zur Klärung |
| Kiemen | je Feld 3, Teilung 45, Länge 43 % des Blatts (110 / 153), Haube 16 hoch, Vorstand 5, Öffnung nach unten; Mitte der obersten Kieme 95 unter der Oberkante, der untersten 107 über der Unterkante; je Halbtür dieselben Maße | Select-Fotos 26760C (frontal), 137222D; SCHÄFER-Foto „2 Abteile“ (gleiches Muster) | Foto |
| Etikettenrahmen | entfällt | Jakob, 01.12.2026 | Entscheidung |
| Öffnungswinkel | 100°, an gemeinsamer Mittelwand gegenläufiger Türen 90° (§ 6) | Hersteller 100–110°, C+P Begrenzer 90° | übereinstimmend |
| Türpuffer | Ø 11 × 4, zwei je Tür | – | **geschätzt** |

## 3. Schloss

| Bauteil | Maß (mm) | Quelle | Klasse |
|---|---|---|---|
| Drehverschluss (DV, SPS) | halbe Türhöhe, 36 von der Schließkante, Vorreiber greift hinter die Rahmenfront | CAD | CAD |
| Schlossloch der CAD-Tür | x 550–571, z 852–924 (CAD-mm; Tür x 522–778, Unterkante 64) | CAD | CAD |
| Zylinderschloss (ZS) | Rosette Ø 23, Kern Ø 17, im selben Türloch | – | **geschätzt** |
| KL26-G | jede Halbtür ein eigenes Schloss auf ihrer halben Höhe | C+P, Select 137146A | Foto |

## 4. Innenleben

| Bauteil | Maß (mm) | Quelle | Klasse |
|---|---|---|---|
| Hutboden | 298 × 460 × 25, Oberkante 1451 über Korpusunterkante (Mitte 1369 über Innenboden) | CAD | CAD |
| Hutboden, Fachböden, Kleiderhaken: Werkstoff | pulverbeschichtet in Gehäusefarbe, nicht verzinkt; Kleiderstange schwarz (RAL 9005) | Jakob, 08.12.2026 | Entscheidung |
| Kleiderstange | 296 lang, Mitte ≈ 1376 über Korpusunterkante, 3 Haken | CAD | CAD |
| 4 Fachböden (W4FB, W8FB) | Schlitze 308 / 643 / 978 / **1369**: der oberste fluchtet mit dem Hutboden → Fächer 296 / 310 / 310 / 366 / 246 lichte Höhe | Select 137015B (oberster Fachboden auf Hutbodenhöhe), Excel-Skizze der Typenübersicht | Foto |
| KL26-G Trennboden | Mitte 813 über Innenboden, auf Höhe der Türfuge, je Fach eine Kleiderstange, kein Hutboden | Select 137146B, C+P | Foto |

## 5. Doppel-Abteile (KL26-SW, -W4FB, -W8FB)

Zwei 300er-Abteile, die Türen schlagen zueinander und **treffen sich mit 3 mm Fuge ohne Steg dazwischen** – so baut es die SCHÄFER-Gruppe selbst (Schäfer Shop Select „Kleiderspind, 4 Türen, mit Drehriegelverschluss“: je Türpaar eine Fuge, ein Drehriegel auf der rechten Tür an der Fuge, zwischen den Paaren der Mittelwand-Steg) und ebenso C+P Classic PLUS 080600-20, HOLEX 949704 und Wolf 7620 (andere Hersteller). Klasse: Foto.

- **Rechte Tür**: CAD-Tür, Band rechts, das eine Schloss an der Mittelfuge auf halber Höhe.
- **Linke Tür**: gespiegelt, Band links, **ohne Schloss und ohne Schlossloch** (Türvariante `tuer-<muster>-300[-halb]-ohne` aus `tools/ba26-tuermuster.py`, eigene Datei `ba26-tuer-<muster>-ohne.glb`, lädt nur für Doppel-Abteile).
- **Türbreite**: beide Türen um 20,5 mm verbreitert (halbe Stegbreite 19 mm + 3 mm Luft − 1,5 mm halbe Fuge). Gedehnt wird in einem ebenen Streifen zwischen Schlossbereich und Lüftung, den `bausatz.js` je Türvariante aus den Ecken sucht – Löcher, Kiemen und Schlossabstand (36 mm zur Fuge; Vorbilder 30–40 mm) bleiben exakt. **Geschätzt** (kein CAD der Paartür).
- **Mittelwand im Paar**: 32 mm zurückgesetzt hinter die Türen (Türanschlag, C+P: „zurückgesetzter Mittelpfosten“), 14 mm Luft für Lasche und Riegel. **Geschätzt**.
- **Fachböden im Paar** (auch Hut- und Zwischenboden): vorn um 4 mm gekürzt, bündig mit der zurückgesetzten Mittelwand (Jakob, 08.12.2026).
- **Öffnen**: beide Türen eines Paares nur gemeinsam (eine Bewegung je Paar, „Türen 1 und 2“); die rechte (Gangtür, mit Riegel) dreht zuerst den Riegel und schwenkt einen Tick früher auf, die linke (Standflügel) folgt – beim Schließen umgekehrt (Jakob, 08.12.2026).
- **Anschlaglasche** (Jakob, 08.12.2026): Blechstreifen innen an der Schließkante der linken Tür, 1,5 mm, 20 mm auf der eigenen Tür und 15 mm über die Fuge hinter die rechte, oben und unten 45 mm kürzer als das Blatt. Solange die rechte Tür zu ist, hält sie die linke zurück; der Riegel der rechten Tür greift hinter die Lasche. Von außen unsichtbar, sichtbar beim Öffnen. Maße **geschätzt**.

## 6. Öffnen ohne Überschneidung

Türen, deren Bandseite an derselben Mittelwand liegt wie die gegenläufige Nachbartür (bei 4/1 die Türen 2 und 3), öffnen höchstens 90°, alle übrigen 100°. Bei 90° stehen beide Blätter senkrecht neben der 38 mm breiten Mittelwand (je 3 mm Fuge, 19 mm Blatt) und berühren sich nicht; bei 100° schwenkten die freien Kanten um je ≈ 44 mm aufeinander zu. Geprüft mit `kollision.mjs` für alle 16 Typen der Typenübersicht.

## 6a. Beispielbestückung hinter geschlossener Tür

Jacken, Helme und Schuhe eines Abteils erscheinen erst, wenn eine seiner Türen aufgeht. Grund: Die Bühne beleuchtet den Innenraum mit Umgebungslicht, das die Türen nicht abschatten – hinter einer 3-mm-Fuge ist es in Wirklichkeit dunkel, im Bild leuchteten die Jacken orange durch die Fugen (Frontansicht KL26-G).

## 7. Offene Punkte (Zeichnung oder Foto von SCHÄFER)

1. Fuge der halben Türen (16 mm geschätzt) und ob ein Mittelriegel davor sitzt.
2. Maße der Anschlaglasche im Doppel-Abteil (Breite, Länge, ob durchgehend oder zwei kurze Laschen).
3. Zylinderschloss: CAD-Teil oder Datenblatt.
4. KL26-SW: Mittelwand je Paar (so gebaut) oder durchgehender Hutboden mit ABS-Trennwand wie bei Select.
