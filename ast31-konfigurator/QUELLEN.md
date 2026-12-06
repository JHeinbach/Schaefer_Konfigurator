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
| Q8 | SCHÄFER-Shopfotos (Scene7, je Artikel A–P): Tisch manuell 403881/403871/403880 (u. a. C vorn, E Seite, F hinten, G Fuß, H Bein), EL 403892/403887/403893 (B schräg, E Seite, F hinten, G Gleiter, H Bedienteil, I Kabelwanne), Portal 403895 (niedrig, auch Rückansicht C), 403907/403908 (hoch, Seitenansicht E), Lochwand 403810/403816, Seitenblende 403818/403824, Verstellboden 402975/402977, Energieleiste 402962, Laufschiene 402965, Halter 402968–402973, Schubladenblock 404791/404796, Ablageboden 400049/403836 – abgerufen 06.12.2026 | lokal in `werkzeuge/referenz/` (nicht im Repository) |
| Q9 | Bilder aus Q1–Q3 in voller Auflösung (Beispielkonfigurationen 1951 × 2479 px u. a.) | `produktwissen/quellen/pdfbilder/` |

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
| Portalhöhen | 1035 / 1615 mm = ganze Säulenlänge ab Unterkante Rückblende (225 mm unter der Platte); Oberkante damit 785 / 1365 mm über der Platte (D11) | A (Höhe), C (Bezug: Seitenansicht 403908 E misst 1348 mm über der Platte, Rückansicht 403895 C 1013 mm Säulenlänge) | Q2, Q6, Q8 |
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

Nachbau vom 06.12.2026 nach den Fotos Q8/Q9. Gemessen wurde in Pixeln auf (nahezu) orthogonalen Shopansichten und über
bekannte Maße umgerechnet: Tischbreite 1500, Tiefe 800, Plattendicke 25/30, Lochraster 38 mm (Rückblende 403881 F:
30,4 px = 38 mm → 0,8 px/mm). Prüfen: `werkzeuge/vergleich.html` (Foto neben/über Modell). Klasse B = vom Foto
gemessen (Genauigkeit etwa ±3 mm bzw. ±5 %), C = abgeleitet, D = Annahme.

| Teil | Im Modell | Klasse | Foto |
|---|---|---|---|
| Bein manuell | Außenrohr 50 × 50 in Gestellfarbe **oben** (570 lang ab Plattenunterkante), Innenrohr 45 × 45 RAL 7016 fährt **unten** heraus; Verhältnis innen/außen 0,90 | B | 403881 C/E/F/H |
| Rastlöcher | rund Ø 7, Raster 23 mm, auf der zur Tischmitte zeigenden Seite des Innenrohrs (vordere Beine hinten, hintere vorn) | B (Raster aus 230 mm Hub / 10 Stufen C) | 403881 C/H |
| Fuß manuell | Kunststoffstopfen 7 mm, Gewinde M8, Stellteller Ø 50 × 11 (Metallkappe auf gerändeltem Gummi) | B | 403881 G |
| Zargen manuell | Seitenzarge 32 hoch, bündig außen; Querzarge vorn 36 hoch; 4 mm Luft unter der Platte mit Tellern an den Ecken; hinten keine Zarge (Rückblende) | B | 403881 C/E (Ausschnitt) |
| Längstraverse | je Seite 36 × 20, Mitte 491 mm unter der Platte, mittig zum Bein, Bohrbild; je Bein 2 Schrauben darüber/darunter | B | 403881 C/E |
| Rückblende | 200 hoch, 4 Reihen 10 × 10 bei 35/73/111/149 mm unter der Platte, Spalten symmetrisch ±19 + n·38, bis 85 mm vom Rand; Kabeldurchlass Ø 72 je 142 mm vom Plattenrand, 127 mm unter der Platte; unten Lippe nach vorn | B | 403881 F, Produktinfo S. 5 |
| Seitenblende | außen zwischen den Beinen, 560 hoch ab Platte, 16 × 12 Löcher, 6 Schrauben | B (Höhe aus Lochteilung des Typenkatalogbilds) | Typenkatalog S. 3, Bsp. 1 |
| Ablageboden | liegt auf den Längstraversen, mittig in der Tiefe | C | Produktinfo S. 9 |
| Hubsäule EL | zweistufig: obere Stufe außen 66 × 256 (fährt mit, 642 lang), untere 58 × 228; Mitte 103 mm vom Plattenrand, mittig in der Tiefe; Längsnuten | B | 403892 C/E |
| T-Fuß EL | 680 lang, 80 breit, Oberkante 44; gekantetes Deckblech mit nach unten gebogenen Enden über Vierkantrohr; Gleiter mit Gummikegel bei ±300 | B | 403892 E/G |
| Konsole EL | Längsschiene 40 × 35 mit schwarzer Endkappe vorn; außen Konsolblech 221 hoch, hinten senkrecht, vorn ab Säule 40° schräg bis an die Plattenkante; Lochreihen 15/14/13/12 bei 51/89/127/165 mm | B | 403892 E, Typenkatalog S. 4 |
| Kabelwanne EL | hinter den Säulen, 352–582 mm unter der Platte: Lochblech (6 Reihen) hinten, oben 47 mm nach vorn geneigt, Boden 90, niedrige Lippe vorn, Stirnbleche | B | 403892 B/E/I |
| Bedienteil EL | vorn links (Mitte 315 mm vom linken Rand), Gehäuse 130 breit, Glasfront nach vorn-unten geneigt; Tasten 1–4, Anzeige in ganzen cm („82“), ▲ ▼, SAVE, cyanfarbene Linie; keine Querzarge vorn | B | 403892 B/H |
| Aufbausäule | 60 × 35 RAL 7016, 4 mm hinter der Platte, unten bis 225 mm unter die Platte, zwei Schrauben in die hinteren Beine; vorn 2 Reihen Quadratlöcher 9 × 9 bei ±19 mm im 38er-Raster (ab Plattenoberkante + 19), dazwischen Langlöcher 7 × 167 je 5 Raster; Schlüssellöcher unten | B | 403895 C, 403908 E/F, Typenkatalog S. 5 |
| Portal hoch | 170 mm unter dem Ende 30° nach vorn gebogen, 300 mm waagerechter Ausleger (Spitze 161 mm vor der Plattenhinterkante); **kein Querriegel** | B | 403908 E, Typenkatalog S. 6 |
| Lochwand PL3 | zwischen den Säulen, Vorderfläche bündig, 10 Reihen, umlaufend 18 mm gekantet, Perforationslinien an den Enden und in Dritteln, Kabeldurchlass unten mittig | B | 403810, 403895 C, Typenkatalog S. 7 |
| Verstellboden | Blechboden, vorn 26 mm abgekantet, hinten 16 mm aufgekantet, Tragarme mit Langloch; Rundkonsole Ø 110 mit Bogenschlitz und Sterngriff an der Säuleninnenseite, Drehachse 36 mm vor der Säule | B (Formen), D (Bereiche 0–30°, 0–120 mm) | 402975/402977, Produktinfo S. 9 |
| Laufschiene, Leuchte | unter den Auslegern (Spitze und Anfang), LightBar dazwischen | B | Bsp. 1–4, 402965 |
| Energieleiste | weiß, 100 × 60, steht auf der Platte vor der unteren Lochwand; Doppelsteckdosen links/rechts, Schalter mittig | B | 402962, Bsp. 2/4 |
| Schubladenblock | 411 × 340 × 560: Deckel mit Schloss vorn rechts, Frontrahmen 14/26 mm, Fronten 3 mm zurück, Alu-Griffleiste (D-Profil) mit Endkappen; manuell unter der Querzarge bündig mit ihr, EL hinter dem Bedienteil | B (Seitenverhältnis 1,19), D (Tiefe) | 404796, Bsp. 2/4 |
| Rollwagen | 880 × 500 × 1000: Stirnwände Weißaluminium mit Lochfeldern oben/unten und Eckblechen, 3 Wannen RAL 7016, Schiebegriff, 4 Lenkrollen Ø 100 (2 mit Feststeller) | B (Aufbau), C/D (Maße) | Typenkatalog S. 14 |
| Farben | RAL 9006 in der Darstellung heller (#C6C8C9), damit es wie auf den Shopfotos wirkt; Buche nach Foto (220/184/152) | C | Q8 |
| Halter | Formen nach Shop-Beschreibung und Fotos 402968–402973 | B/D | Q6, Q8 |

## 5. Konflikte

| Thema | Angabe A | Angabe B | im Konfigurator |
|---|---|---|---|
| EL-Höhe D11 oben | 1150 mm (Q2) | 1155 mm (Q6) | 1150 (Typenkatalog) |
| Portal mit oder ohne Lochwand | Web: Portal ohne Lochwand | Shop/Katalog: inkl. 1 Lochwand | Lochwände zählen alle; Stückliste nimmt das Katalogportal |
| Energieleiste Farbe | weiß (Q1, Farbcode 050) | lichtgrau (Q6) | hellgrau |
| Portal hoch | H1600 (Typ) | 1615 mm (Q2, Q6) | 1615 mm |
| Seitenblende bei EL | ohne Einschränkung (Q1) | gesperrt (Q4), „für manuell“ (Q6) | gesperrt |
| Energieleiste am Portal niedrig | nur „für Tischaufbau H 1615“ (Q6) | Bsp. 2 „Werkstatt niedrig“ hat Portal H1000 **mit** Energieleiste (Q3) | Regel unverändert (nur hoch), Vorlage ohne Leiste |
| Bsp. 4: Lochwandfarben | Portal F7035 + Lochwand 9006 (Q3) | – | eine Farbe für alle Lochwände |

## 6. Was für maßgenaue Modelle fehlt (Anfrage an SCHÄFER)

1. Seite 2 der Produktdatenblätter (Maßzeichnungen) für Tisch manuell/EL, Portal, Lochwand, Verstellboden, Schubladenblock, Rollwagen –
   damit lassen sich die vom Foto gemessenen Werte (Klasse B in §4) auf den Millimeter bestätigen.
2. Profile: Rohrquerschnitte manuell, Hubsäulen EL, Aufbausäulen; Lochbild (Form, Teilung, Randabstände).
3. Bedienteil AST31-EL: Hersteller des Antriebs, Anzeige (cm/mm), Tasten, Speicherplätze, Hubgeschwindigkeit.
4. Verstellboden: Neigungs- und Verstellbereich, Klemmung. Laufschiene: Lage am Portal, Inhalt des Zubehörsets.
5. Erledigt: Fotos aller Teile liegen vor (Q8/Q9) und sind ausgewertet.
