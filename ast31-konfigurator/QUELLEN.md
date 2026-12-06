# AST31-Konfigurator – Quellen, Belege und Annahmen

Inhalt: woher jede Angabe stammt, wie sicher sie ist (Belegklasse), wo Quellen sich widersprechen und was SCHÄFER liefern
müsste, damit die Modelle maßgenau werden. Stand 06.12.2026, Claude Code.

Belegklassen wie im Produktwissen (`produktwissen/ARBEITSWEISE.md`): **A** Herstellerangabe · **B** Foto/Bildbeschreibung ·
**C** abgeleitet · **D** Annahme (plausibel, nicht belegt).

## 1. Quellen

| ID | Quelle | Fundort |
|---|---|---|
| Q1 | Typenkatalog AST31 (Produktdatenblätter 07./08.07.2025) | `produktwissen/quellen/text/be-typen-ast31/` (Branch `feat/produktwissen`) |
| Q2 | Produktinformation AST31 (08.07.2025) | `produktwissen/quellen/text/be-info-ast31/` |
| Q3 | Beispielkonfigurationen AST31 (08.07.2025) | `produktwissen/quellen/text/be-bsp-ast31/` |
| Q4 | SCHÄFER-Web-Konfigurator `/konfigurator/ast` (config.xml, article-list.xml, logic.js), Auswertung 06.10.2026 | `archiv/SCHAEFER Rack-Konfigurator/research/betriebseinrichtungen-2026-10/NOTIZEN-ROHDATEN.md` |
| Q5 | Bildbeschreibungen der Website-Fotos | `produktwissen/quellen/register/be-web.jsonl` |
| Q6 | SCHÄFER Shop (Produkttitel und -texte über Websuche, 06.12.2026 – die Seiten selbst blockt das Netz der Arbeitsumgebung) | Links unten |
| Q7 | Wissensblatt AST31 (Zusammenfassung Q1–Q5) | `produktwissen/betriebseinrichtung/ast31/wissen.md` |

Shop-Seiten (Q6), jeweils Produkttitel mit den genannten Daten:
- Arbeitstisch AST31 manuell, 4-Fuß, bis 500 kg, B 750/1500/2000 × T 800 × H 800–1030 mm, MP 805–1035 mm – schaefer-shop.de
- Arbeitstisch AST31 elektrisch, T-Fuß, bis 400 kg, H 725–1155 mm (Melamin) / 730–1155 mm (Multiplex), montiert geliefert – schaefer-shop.be/.at
- Tischaufbau AST31: 2 × Aufbausäule, 1 × Lochwand, B 750 × H 1035 bzw. 1615 mm, anthrazitgrau/lichtgrau oder anthrazitgrau/weißaluminium, 139 € bzw. 205 € (AT)
- Lochwand für AST31 Tischaufbau, bis 150 kg, B 750 × H 380 mm, Stahl, 403810
- Verstellboden für AST31 Tischaufbau, bis 30 kg, B 750 × T 400 × H 120 mm, neig- und tiefenverstellbar, mit Halter für die Säule, 402975
- Seitenblende für manuell höhenverstellbare AST31, Lochraster 38 × 10 mm, bis 50 kg, 403818/403820/403822/403824
- Ablegeboden AST31 (nur manuell): Spanplatte 25 mm lichtgrau bis 30 kg, B 740/1490/1990 × T 365 mm; Multiplex 30 mm bis 200 kg
- Laufschiene für AST31 Tischaufbau H 1615, bis 25 kg, B 750 × T 30 × H 30 mm, anthrazitgrau; Zubehörset 5-teilig, Stahl
- Energieleiste für AST31 Tischaufbau H 1615, anschlussfertig, T 60 × H 100 mm: 2 Steckdosen/B 630, 4/B 1430, 4/B 1880, je 1 Schalter
- Schubladenblock 411 für AST31, links/rechts montierbar, 2 Schübe, abschließbar, bis 50 kg, Stahl, 404791…404799
- Monitorhalter für AST31 Tischaufbau mit Tastaturablage, 360° drehbar, neigbar, schwenkbar, VESA, Doppel-Tragarm (10184221)
- Tablethalter für AST31 Tischaufbau, Tablets bis 7,8″, Klemmbereich verstellbar, 360° drehbar, neigbar
- Universalhalter (Becherhalter) offen/geschlossen bis 5 kg, an Gestell oder Lochwand; Spreizmutterset 16-teilig, je bis 5 kg
- Rollwagen AST31: 3 Etagen, 2 Lochplatten, bis 240 kg, Schiebegriff, Stahl und Aluminium, weißaluminium/anthrazitgrau

## 2. Produktdaten im Konfigurator (`js/daten.js`)

| Angabe | Wert | Klasse | Quelle |
|---|---|---|---|
| Breiten, Tiefe | 750/1500/2000 × 800 mm | A | Q1, Q6 |
| Arbeitshöhe manuell | D11 800–1030, MP 805–1035 mm | A | Q2, Q6 |
| Arbeitshöhe EL | D11 725–1150 (Q2) bzw. 725–1155 (Q6), MP 730–1155 mm | A (Konflikt) | Q2, Q6 |
| Last | manuell 500 kg, EL 400 kg | A | Q2, Q6 |
| Gestellfarben | manuell 7035/9006, EL nur 9006 | A | Q1, Q4 |
| Platten | D11 Melamin 25 mm + 2 mm ABS; MP Buche 30 mm, gerundete Kanten | A | Q2 |
| Artikelnummern Tische, Portale, Zubehör | siehe `daten.js` | A | Q1, Q4 |
| Preise | Listenpreise Web-Konfigurator | A (Stand 10/2026) | Q4 |
| Portalhöhen | 1035 / 1615 mm über der Platte | A (Höhe), C (Bezug auf Plattenoberkante) | Q2, Q6 |
| Lochwand | 380 mm hoch | A | Q1, Q6 |
| Verstellboden | T 400 × H 120 mm, bis 30 kg | A | Q6 |
| Energieleiste | Breiten, Steckdosen, T 60 × H 100 | A | Q6 |
| Laufschiene | 30 × 30 mm, bis 25 kg | A | Q6 |
| Schubladenblock | 2 Schübe H100, Vollauszug, abschließbar, 50 kg | A | Q1, Q2, Q6 |

## 3. Regeln (`js/regeln.js`)

| Regel | Klasse | Quelle |
|---|---|---|
| EL: nur 9006, keine Seitenblenden, kein Ablageboden | A | Q4 logic.js; Shop: Seitenblende/Ablageboden „für manuell“ |
| Aufbau ohne: keine Lochwände, Böden, Laufschienen | A | Q4 |
| Aufbau niedrig: max. 2 Lochwände; 0/1 → max. 2 Böden, 2 → keine | A | Q4 |
| Aufbau hoch: 0/1 Lochwand → 4 Böden, 2 → 2, 3 → keine; Laufschienen max. 2 | A (Obergrenze 3 Lochwände C) | Q4 |
| Schubladenblock bei 750 nur links oder rechts | A | Q4 |
| Energieleiste und Laufschiene nur Aufbau hoch | A | Q6 („für AST31 Tischaufbau mit H 1615 mm“) |
| LED-Leuchte nur Aufbau hoch | C | Q3 (alle Beispiele mit Portal hoch) |
| Monitor-, Tablet-, Handyhalter nur mit Aufbau | C | Q6 („für AST31 Tischaufbau“) |
| Becherhalter an Gestell oder Aufbau | A | Q6 (Universalhalter) |
| **Das Typenkatalog-Portal enthält eine Lochwand** | C | Shop „2 × Aufbausäulen, 1 × Lochwand“ für 139 € = Web-Portal 89 € + Lochwand 49,99 €; alle vier Beispielkonfigurationen (Q3) gehen damit auf |
| Stückliste: mit ≥ 1 Lochwand das Typenkatalog-Portal F<Farbe> (inkl. 1 Lochwand) + weitere Lochwände; ohne Lochwand das Web-Portal 403808/403809 | C | wie oben |
| Raster der Anordnung 38 mm | C | Lochraster 38 mm (Seitenblende), Lochwand 380 = 10 × 38 |
| Abstand der Verstellböden in der Automatik höchstens 380 mm | D | Gestaltung |

## 4. Konstruktion im 3D-Modell (`js/modell/`, Maße in `MASS`)

Belegt (A) sind nur Hüllmaße. Alles andere ist aus Fotobeschreibungen (B), Shop-Texten und Maßketten abgeleitet (C) oder angenommen (D):

| Teil | Im Modell | Klasse |
|---|---|---|
| Gestell manuell | 4 Beine Rohr-in-Rohr: außen 60 × 60 (fest, bis 700 mm), innen 50 × 50 (an der Zarge); Zarge 60 × 30; Sterngriff-Klemmung; Fußtraversen bei 180 mm; Bodenausgleichfuß M10 mit Gummiteller | Rohr-in-Rohr A; Profile/Lage D |
| Gestell EL | T-Fuß 720 × 80 mm, Hubsäule 3-stufig (90×60 / 80×50 / 70×40), Mittelstufe fährt den halben Hub, Konsole 700 × 60, Spindelmotor je Säule, Synchronsteuerung, Traverse und Steuerbox hinten | T-Fuß, Spindel, Synchron A; Stufen, Maße D |
| Bedienteil EL | vorn links unter der Platte, Display in cm mit einer Nachkommastelle, Tasten ▲ ▼ und 3 Speicher | Lage B; Anzeige und Tasten **D** |
| Rückseitige Multifunktionsblende | gelocht, 300 mm hoch, Gestellfarbe | Bauteil A, gelocht B, Höhe D |
| Lochung | Quadrat 10 × 10 mm im Raster 38 mm | C (Seitenblende „38 × 10 mm“, Spreizmutter 10 mm) |
| Aufbausäule | 50 × 30 mm RAL 7016, hinter der Platte mit Winkeln an Gestell/Platte, vorn Lochreihe | Farbe A, „direkt mit dem Gestell verbunden“ A, Profil D |
| Verstellboden | Bodenblech, Rückwand 120 mm, Vorderkante 38 mm, Seitenwangen; Neigung 0–30° um die Hinterkante, Vorschub 0–120 mm | Maße A; Bereiche D |
| Laufschiene | C-Profil 30 × 30 mit 10-mm-Schlitz an zwei Auslegern, Laufwagen mit Rollen und Karabiner | Profil A; Ausleger, Lage D |
| LightBar Matrix | Alu-Leuchte unter dem Riegel, um 24° geneigt, an zwei Abhängern | D |
| Schubladenblock | 411 × 560 × 250 mm, Blenden 18 mm mit Alu-Griffleiste und Schildhalter, Zylinderschloss, 3-teilige Vollauszüge | Breite C (Typ „411“); Tiefe/Höhe D |
| Sortimentskästen | 12 Kästen ABS rot H 75 je Schublade | Höhe A; Teilung D |
| Rollwagen | 750 × 500 × 1000 mm, Pfosten 9006, Etagen und Lochplatten 7016, Lenkrollen Ø 100, zwei mit Feststeller | Ausstattung A; Maße D |
| Halter | Formen nach Shop-Beschreibung (Doppelarm, VESA, Klemmrahmen, Universalhalter) | B/D |

## 5. Konflikte

| Thema | Angabe A | Angabe B | im Konfigurator |
|---|---|---|---|
| EL-Höhe D11 oben | 1150 mm (Q2) | 1155 mm (Q6) | 1150 (Typenkatalog) |
| Portal mit oder ohne Lochwand | Web: Portal ohne Lochwand | Shop/Katalog: inkl. 1 Lochwand | Lochwände zählen alle; Stückliste nimmt das Katalogportal |
| Energieleiste Farbe | weiß (Q1, Farbcode 050) | lichtgrau (Q6) | hellgrau |
| Portal hoch | H1600 (Typ) | 1615 mm (Q2, Q6) | 1615 mm |
| Seitenblende bei EL | ohne Einschränkung (Q1) | gesperrt (Q4), „für manuell“ (Q6) | gesperrt |
| Bsp. 4: Lochwandfarben | Portal F7035 + Lochwand 9006 (Q3) | – | eine Farbe für alle Lochwände |

## 6. Was für maßgenaue Modelle fehlt (Anfrage an SCHÄFER)

1. Seite 2 der Produktdatenblätter (Maßzeichnungen) für Tisch manuell/EL, Portal, Lochwand, Verstellboden, Schubladenblock, Rollwagen.
2. Profile: Rohrquerschnitte manuell, Hubsäulen EL, Aufbausäulen; Lochbild (Form, Teilung, Randabstände).
3. Bedienteil AST31-EL: Hersteller des Antriebs, Anzeige (cm/mm), Tasten, Speicherplätze, Hubgeschwindigkeit.
4. Verstellboden: Neigungs- und Verstellbereich, Klemmung. Laufschiene: Lage am Portal, Inhalt des Zubehörsets.
5. Fotos aller Teile (die Arbeitsumgebung konnte keine Bilder laden) – damit lassen sich die Formen der Klasse D prüfen.
