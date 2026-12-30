# Maßregister

Erzeugt mit `npm run register` aus `werkzeug/bau/masse.js`. Nicht von Hand ändern.

Jedes Hauptmaß der 3D-Modelle steht hier genau einmal, mit Herkunft. 3D-Ansicht, STEP und DXF benutzen dieselben Werte. Wird ein Maß im Register geändert, ändern sich alle Modelle mit (`npm run produkte`).

| Klasse | Bedeutung | Anzahl | Für die Fertigung |
|---|---|---|---|
| K | Katalog oder Datenblatt | 117 | belegt |
| N | Norm | 44 | belegt |
| Z | aus Katalogzeichnung gemessen | 23 | mit der Fertigungszeichnung abgleichen |
| F | aus Produktfoto, ± 5 mm (IS-1 eingemessen, ± 1,5 mm) | 113 | **von der Konstruktion bestätigen lassen** |
| A | Annahme | 16 | **von der Konstruktion festlegen lassen** |
| O | nicht veröffentlicht | 0 | **Maß fehlt** |

Wichtig: Kataloge enthalten keine Fertigungszeichnungen. Biegeradien, Innenteile, Schweiß- und Schraubpunkte sind deshalb nicht belegt, solange sie hier nicht mit K oder N stehen. Eine Fertigung direkt aus diesen Daten ist erst nach Freigabe der 129 offenen Einträge sinnvoll. Außerdem stehen Maße einzelner Bauteile (z. B. Bohrungen an Zukaufteilen, Lage von Schrauben, Beschriftungen) direkt im Code der Bauteile unter `werkzeug/bau/`; auch sie sind nach Foto oder Annahme gesetzt und nicht fertigungsreif.

## Offene Einträge (129)

| Kennung | gebaut mit (mm) | Bemerkung |
|---|---|---|
| **nicht veröffentlicht** | | |
| **Annahme** | | |
| `is1.radius` | 1 | Innenradius des Rahmenprofils |
| `is1.glasRand` | 12 | Überdeckung der Scheibe hinter dem Türblech; höchstens 16, sonst stößt sie bei Breite 600 an den Türinnenrahmen |
| `px.stufe` | 22 | Rücksprung des Rahmens hinter den innenliegenden Türen und Wänden: Umkantung 18 und Dichtung |
| `px.halterSeite` | 30 | Tiefe der Befestigungswinkel längs der Lochwinkel |
| `px.cprofil` | 30 × 15 × 1,5 | Querschnitt der C-Profilschiene: im Katalog nicht genannt |
| `nt.flanschLuefter` | 92 × 25 × 100 | Lüfter der Flanschplatte: Größe und Tiefe nach dem Volumenstrom von 50 bis 60 m³/h angenommen, passt in die Öffnung 90 × 400; dazu Abstand von der Mitte |
| `nt.strebe` | 24 × 20 | Vertikalstrebe hinter der Seitenwand: Breite und Tiefe |
| `kuehl.backT` | 66 | BackCooler 3R: drei Rohrreihen zu 22 mm |
| `trasse.wand` | 2,5 | Wanddicke der Kunststoffkanäle |
| `trasse.bogen` | 60 | Biegeradiusbegrenzung in Bögen, T-Stücken und Kreuzungen |
| `trasse.auslass` | 55 | Biegeradius der Seitenauslässe |
| `ocp.blech` | 2 × 1,5 | Blechdicke von Rahmen und Kabelfeld |
| `ocp.gewicht` | 150 | Leergewicht: Datenblatt eines baugleichen ORV3-Racks 600 × 2.286 × 1.068 mm, 150 kg |
| `edge.powerboxT` | 300 | Einbautiefe der Powerbox ist nicht veröffentlicht |
| `edge.austrittRueck` | 250 × 250 | Micro DC 2: Austrittsgitter oben in der Rücktür, Größe und Abstand der Mitte von der Oberkante; Lage nicht veröffentlicht |
| `edge.usvStand` | 500 × 1.500 × 850 | Micro DC 50: USV als Standgerät neben dem Schrank, Außenmaß nicht veröffentlicht |
| **aus Produktfoto, ± 5 mm (IS-1 eingemessen, ± 1,5 mm)** | | |
| `is1.rasterloch` | 13 × 11 | Foto eingemessen: Rechteckloch längs × quer, dazwischen Rundloch |
| `is1.rasterLinie` | 28 | Foto eingemessen: Mitte der Rasterlöcher ab Vorderkante des Rahmens |
| `is1.winkel` | lippe: 12; front: 25; seite: 42; versatz: 8; hinten: 14,5 | Lochwinkel: Front 26 (± 1,5) und Tiefe 56,5 im Foto eingemessen, Front höchstens 25, weil der Slot-InCooler mit 105 mm zwischen Winkel und Rahmen passt ((710 − 2 × 105) / 2 − 225); Aufteilung nach Katalogfoto S. 29 (± 2) |
| `is1.winkelSchlitz` | 29 × 6,3 × 5,5 | Katalogfoto S. 29: Langloch 29 × 6,3 im 25-mm-Raster, dazwischen Rundloch 5,5 (± 1) |
| `is1.winkelTiefe` | 50 | Seitenschenkel einfacher Lochwinkel (Zubehöransicht) |
| `is1.winkelBreite` | 26 | Foto eingemessen: Vorderschenkel 225 bis 251 ab Mitte |
| `is1.traverse` | 23 × 42 | Foto eingemessen: Querträger 23 hoch, Oberkante bündig mit der Rahmeninnenkante; Tiefe nach Katalogfoto S. 29 (± 4) |
| `is1.traverseEnde` | 13 × 55 | Foto eingemessen: Träger endet 13 vor dem Rahmen (Krallen), Bohrungen in der Mitte und 55 vor dem Rahmen |
| `is1.traverseVor` | 7,5 | Foto eingemessen: Querträger steht 7,5 vor der 19-Zoll-Ebene |
| `is1.einbauwinkel` | 60 × 40 | Foto eingemessen: Einbauwinkel 60 hoch; Tiefe nach Katalogfoto S. 29 |
| `is1.tuerLuft` | 2,25 | Foto eingemessen an vier Schränken: Türbreite = C − 4,5 |
| `is1.tuerRand` | 11,5 | Foto eingemessen an vier Schränken: Tür 11,5 über Unterkante und unter Oberkante des Rahmens |
| `is1.tuerKante` | 22 | Foto eingemessen: Bautiefe der Tür, 21,7 und 22,5 an zwei offenen Türen |
| `is1.lochRandS` | 81 | Foto eingemessen: Lochfeld bis Türkante seitlich (81 bei B 800, 84 bei Colocation) |
| `is1.lochRandH` | 74,5 | Foto eingemessen: Lochfeld bis Türkante oben und unten |
| `is1.scheibe` | 419 | Foto eingemessen: sichtbare Scheibenbreite |
| `is1.scheibeRand` | 78 | Foto eingemessen: Scheibe bis Türkante oben und unten |
| `is1.fluegelFenster` | 126 × 210 × 108 × 86 | Katalogfoto S. 25 (± 8): Ausschnitt geteilter Türen ab Bandseite, Breite, Rand oben/unten bei Glas und bei Lochblech |
| `is1.innenrahmen` | 52,25 × 42 × 18,5 × 16,5 | Foto eingemessen: Türinnenrahmen umlaufend 54 ab Rahmenaußenkante, also 52,25 seitlich und 42 oben/unten ab Türkante; Breite, Höhe |
| `is1.dichtung` | 37,5 × 31 × 24 × 12 | Foto eingemessen (± 3): Türdichtung ab Türkante auf Schlossseite (neben dem Lochbild 25 × 150), Bandseite, oben/unten; reicht bis zum Innenrahmen; Dicke |
| `is1.griffX` | 23,5 | Foto eingemessen an vier Schränken: Griffmitte bis Türkante |
| `is1.griffY` | 0 | Foto eingemessen: Lochbild sitzt mittig auf dem Rasterpunkt (Mulde nach Zeichnung 2,2 tiefer) |
| `is1.stangeLage` | 18,6 × 33,7 × 13,3 × 7,5 | Foto eingemessen: Mitte der Stange ab Türkante; am Stangenschloss oben und unten (Achse ± 10,2 laut EMKA 1121), neben dem Schließbaustein |
| `is1.fuehrung` | 37,5 × 29,6 | Foto eingemessen: Stangenführung (EMKA 1121-U71) 37,5 außerhalb des Schließpunkts; Schraubenachse ab Türkante |
| `is1.nocken` | 24 × 5 | Foto eingemessen: Kröpfung der Stange am Schließpunkt, Länge 23 bis 25; Versatz ± 1,5 |
| `is1.scharnierH` | 60 | Foto eingemessen: Höhe des Türlappens |
| `is1.scharnierAchse` | -1,3 × 7,25 × 14,5 | Foto eingemessen an sechs Scharnieren, Profile gemittelt: Achse 1,3 innerhalb der Türkante (± 0,7) und 7,25 vor der Türfläche, Rolle Ø 14,5 (± 0,5) |
| `is1.scharnierB` | 29 | Foto eingemessen an sechs Scharnieren: Lappen ab Türkante (± 0,3) |
| `is1.schliessblech` | 40 × 28 | Foto eingemessen: Schließblech am Pfosten |
| `is1.wandRand` | 23,5 | Foto eingemessen: Seitenwand endet vorn und hinten 23,5 hinter dem Rahmen |
| `is1.wandSchraube` | 12 × 15,5 | Foto eingemessen: Schrauben ab Wandkante und ab Fuge; in der Höhe ± 875 und ± 250 ab Rahmenmitte |
| `is1.strebe` | 88 × 31 | Foto eingemessen: Mittelstrebe hinter der Fuge geteilter Seitenwände |
| `is1.dachBuerste` | 56 × 98 × 34,5 × 155 × 22 | Katalogfotos S. 16 und 24 über die Lüfterteilung entzerrt (± 3): Trennfuge ab Hinterkante, Rand seitlich, Bürstenleiste von/bis ab Hinterkante, Halterbreite |
| `is1.dachLuefter` | 280,5 × 276 × 199,5 | Katalogfotos S. 16 und 24 entzerrt (± 1): Lüfterausbrüche in zwei Spalten, erste Reihe ab Hinterkante, Reihenabstand |
| `is1.dachAchteck` | 118 | Katalogfoto S. 24 entzerrt (± 2): achteckiger Lüfterausbruch |
| `is1.dachSeite` | 66 × 161 × 212 × 609 | Katalogfotos S. 16 und 24 entzerrt (± 3): seitlicher Kabelausbruch von/bis ab Seitenkante, von/bis ab Hinterkante (Breite 800) |
| `is1.dachRand` | 9 | Foto eingemessen: Dachkante reicht 9 unter die Oberkante des Rahmens |
| `is1.fuss` | 22 | Foto eingemessen; laut Katalog S. 15 mindestens 16, verstellbar |
| `is1.sockelHoch` | 3 | Foto eingemessen: Sockel reicht 3 über die Unterkante des Rahmens |
| `is1.sockelSchlitz` | 58,4 × 6,4 × 66 × 13 | Foto eingemessen: Rechteckschlitze Länge, Höhe, Teilung quer, Teilung hoch; 7 Reihen, um die halbe Teilung versetzt |
| `is1.sockelSchlitz200` | 58,4 × 11 × 66 × 21,7 | Katalogfoto S. 27 (± 2): wie vor bei H 200, 8 Reihen |
| `is1.sockelRand` | 50,5 × 68 | Foto eingemessen: Schraube und Schlitzfeld ab Blendenkante |
| `is1.colo3` | 600: 702 × 1.385,6; 800: 748 × 1.451 | Foto eingemessen: Teilung dreifach bei H 2200 ab Rahmenunterkante; übrige Größen aus den Höheneinheiten je Abteil im Katalog berechnet |
| `is1.coloSchicht` | 600: 61,3; 800: 36 | Foto eingemessen: Höhe von Träger und Trennboden zwischen zwei Abteilen; ergibt mit dem Katalog genau die HE je Abteil |
| `is1.kopfblende` | 105 | Foto eingemessen: obere Blende bei Colocation B 600 H 2200 |
| `is1.coloSpalt` | 600: 7; 800: 4,7 | Foto eingemessen: Spalt zwischen den Türen |
| `px.rahmen` | 38 | Produktfoto PX Rack entzerrt, dazu Zeichnung im Rack-Katalog S. 53: sichtbare Breite der Eckpfosten (± 1,5) |
| `px.randTief` | 18 | Produktfoto PX Rack, offene Tür: Umkantung von Türen und Wänden (± 2) |
| `px.band` | 45 × 21 | Produktfoto PX Rack, offene Tür: Höhe des Scharniers und Abstand zur Türecke (± 4) |
| `px.wandSchraube` | 9,5 × 125 | Produktfoto PX Rack entzerrt: Schrauben der Seitenwand, Abstand zur Wandkante und zur Ober- und Unterkante des Körpers (± 2) |
| `px.halter` | 80 × 20 × 8 | Produktfoto PX Rack: verzinkte Befestigungswinkel der Lochwinkel, Höhe, Breite am Fuß und am Ende (± 3) |
| `px.buersteLage` | 66 × 160 | Bild Dach Rack-Katalog S. 54 entzerrt: offenes Bürstenfeld ab Hinterkante (± 4) |
| `px.dachSchraube` | 18 × 20 | Bild Dach Rack-Katalog S. 54: Durchmesser der vier Verschlussschrauben und Abstand zu den Kanten (± 3) |
| `px.bodenFeld` | 450 | Bild Boden Rack-Katalog S. 54: Öffnung unter der 19-Zoll-Ebene, reicht von Blende zu Blende (± 10) |
| `nt.dachkante` | 25,5 | Produktfoto NT Boxen entzerrt: Höhe von Dach und Boden (± 1) |
| `nt.flansch` | 14,4 | Produktfoto NT Boxen entzerrt: sichtbare Vorderkante der Seitenwand (± 1) |
| `nt.rueckKante` | 25 | Produktfoto NT Boxen entzerrt: seitliche Umkantung der Rückwand (± 1) |
| `nt.schlitz` | 4 × 25,5 × 12,5 | Produktfoto NT Boxen entzerrt: Lüftungsschlitze Breite, Höhe, Teilung (± 0,5); Anzahl = (Tiefe − 100) / 12,5 |
| `nt.schlitzLage` | 62 × 70 | Produktfoto NT Boxen entzerrt: erster Schlitz ab Hinterkante, Oberkante der Schlitze bis Oberkante der Box (± 2) |
| `nt.luefterfeld` | 122 × 177 × 105 | Rack-Katalog S. 62 und 70, Bilder entzerrt: Schlitzfeld für einen Lüfter, Mitte ab Hinterkante und ab Ober- oder Unterkante, Bohrungen (± 3) |
| `nt.tuerRand` | 17 × 2,5 | Produktfoto NT Boxen entzerrt: Glastür bis Außenkante der Box und Spalt zu Dach und Boden (± 1,5) |
| `nt.schloss` | 58,5 | Produktfoto NT Boxen entzerrt: Schlossmitte bis Außenkante der Box, auf halber Höhe (± 2,5) |
| `nt.schild` | 28 × 50 × 33 | Rack-Katalog S. 62: Schild am Schloss, Breite, Höhe, Oberkante über Schlossmitte (± 2) |
| `nt.band` | 42 × 14 | Produktfoto NT Boxen entzerrt: Klemmscharnier Breite und Höhe (± 2) |
| `nt.bandKappe` | 2,8 | Produktfoto NT Boxen: Endkappe des Klemmscharniers (± 1) |
| `nt.bandStift` | 9 | Produktfoto NT Boxen: Drehstift ab Türkante (± 2) |
| `nt.puffer` | 26 × 118 | Produktfoto NT Boxen: Türpuffer ab Außenkante und ab Ober- und Unterkante (± 5) |
| `nt.winkel` | 20 × 26 | Produktfoto NT Boxen: Lochwinkel Breite vorn und Tiefe (± 3) |
| `nt.miniTuer` | 14,5 × 27 | Rack-Katalog S. 70 entzerrt: perforierte Tür bis Außenkante seitlich und oben (± 1,5) |
| `nt.miniLoch` | 6 × 8 × 52 × 93 | Rack-Katalog S. 70 entzerrt und gezählt: Quadratlochung 6 im Raster 8, 52 × 93 Löcher (56 % frei) |
| `nt.miniFeld` | 72 × 64 | Rack-Katalog S. 70 entzerrt: Lochfeld ab der Außenkante auf der Bandseite und ab Unterkante des Körpers (± 2) |
| `nt.stellfuss` | 40 | Rack-Katalog S. 70: Höhe der Stellfüße am Mini Rack (910 − 870) |
| `nt.slimTuer` | 0,35 | Rack-Katalog S. 72: Anteil des festen vorderen Stücks an der Tiefe der linken Seite (± 0,02) |
| `nt.slimSchlitz` | 25 × 3,5 × 7,3 × 57 | Rack-Katalog S. 72 entzerrt und gezählt: Schlitze in der Rückseite, Länge, Breite, Teilung, Anzahl (± 1,5) |
| `nt.slimLoch` | 360 × 425 | Rack-Katalog S. 72 entzerrt: Schlüssellöcher der Montageseite, Abstand in Tiefe und Höhe (± 10) |
| `pdu.teilung13` | 27,5 | Teilung C13 längs; folgt aus den Längen der Artikeltabelle (Power-Katalog S. 24–27) |
| `pdu.teilung19` | 33 | Teilung C19 längs; folgt aus der Artikeltabelle |
| `pdu.teilungS` | 45 | Teilung Schutzkontakt längs; Einsatz 45 × 45 |
| `ein.schlitzB` | 8 × 35 × 52 × 49,4 | Produktfoto Fachboden entzerrt (± 1): schräge Schlitze Breite, Länge, Teilung quer, Teilung tief |
| `ein.boden` | 51 × 182 × 107 × 17 | Produktfoto Bodenmodul entzerrt (± 4): Auflageleiste Breite, hinteres Bodenblech, Bürstenfeld, Abschlussleiste |
| `kuehl.elektro` | 215 | Höhe der Elektronikeinheit SideCooler |
| `kuehl.fenster` | 92 × 235 | seitliche Ausblasfenster: Breite, Höhe |
| `kuehl.schlitz` | 70 | seitliche Ansaugöffnung hinten: Breite |
| `kuehl.backRand` | 62 | BackCooler: Rand um den Wärmeübertrager |
| `kuehl.slotLuft` | 190 | Ventilatordurchmesser Slot-InCooler |
| `kuehl.manifoldP` | 44,45 | Produktfoto Manifold entzerrt: Teilung 44,2 (± 0,5), also 1 HE; passt zu 31 bzw. 38 Anschlüssen auf der Rohrlänge |
| `kuehl.manifoldRohr` | 1500: 1.500; 1800: 1.800 | Rohr ohne Halter: Bezeichnung 1500 und 1800, am Produktfoto bestätigt (± 8); die Halter oben und unten füllen auf 1.601 und 1.906 auf |
| `kuehl.manifoldUnten` | 115 | Produktfoto: unterste Kupplung 115 über der Unterkante des Rohrs (± 5) |
| `kuehl.manifoldTri` | 50 | Produktfoto: Mitte Tri-Clamp 50 über der Unterkante des Rohrs (± 5) |
| `kuehl.dlcFront` | haube: 112; fase: 72; rand: 12; anzeige: 142 × 112; schirm: 98 × 58; links: 37 × 32 | Bedienungsanleitung InRack DLC S. 13 und 26 entzerrt (± 4): Tiefe der Fronthaube, Schräge der Frontplatte, Rand, Bedienteil, Bildschirm, Lage beim Extreme |
| `kuehl.dlcGitter` | 41 × 40 × 68,2 × 6 | Bedienungsanleitung InRack DLC S. 26 (± 3): Lüftungsfelder Extreme, Breite, Höhe, Teilung, Anzahl |
| `trasse.traeger` | 100 × 1,5 × 45 × 48 × 30 | Rack-Katalog S. 32: Höhe 100 und Blech 1,5 mm; Fußlänge, Schräge und Auflagebreite nach dem Katalogfoto (± 5) |
| `trasse.traegerLoch` | 170 × 45 | Katalogfoto S. 32: Kabelöffnungen im Systemträger (± 10) |
| `ocp.fuss` | 47 | Produktbild: Bodenfreiheit unter dem Bodenrahmen (± 3) |
| `ocp.schlitzA` | 2.150 × 1.932 × 1.733 × 1.446 × 1.011 × 820 × 728 × 597 × 484 × 256 | Produktbild: Gruppen aus vier senkrechten Schlitzen, 42 hoch, Oberkante über der Unterkante des Bodenrahmens (± 5) |
| `ocp.schlitzB` | 2.061 × 1.848 × 1.633 × 1.332 × 1.178 × 938 × 359 | Produktbild: Gruppen im Quadrat, 62 hoch, Oberkante über der Unterkante des Bodenrahmens (± 5) |
| `ocp.farbe` | 9.005 | Produktbild: schwarz |
| `edge.schienenGestell` | 464 × 440 × 165 | Mini DC 30, Produktfoto: Traggestell der Stromschiene, Breite, Tiefe, Höhe; Maßstab Rackbreite 800 und Schrankhöhe 2.200, ± 20 mm |
| `edge.schiene` | 56 × 95 | Mini DC 30, Produktfoto: Stromschiene Tiefe und Höhe, ± 15 mm |
| `edge.abgang` | 255 × 160 × 110 | Mini DC 30, Produktfoto: Einspeise- und Abgangskasten Breite, Höhe, Tiefe, ± 15 mm |
| `edge.abgangSchalter` | 75 × 60 | Mini DC 30, Produktfoto: rote Schalterplatte und Drehknopf, ± 6 mm |
| `edge.powerbox` | 5 | Mini DC 30, Produktfoto: Powerbox 148 px bei 88,5 px für 3 HE; bestätigt durch die freien Höheneinheiten der Produktseiten |
| `edge.haube` | 325 × 335 × 100 | Micro DC 2, Produktfoto: Lüfterhaube in der Fronttür Breite, Höhe, Tiefe, ± 15 mm |
| `edge.haubeKlein` | 300 × 300 × 90 | Filialschrank auf Palette und Flyer 03.21: Lüfterhaube in der Fronttür, ± 15 mm |
| `edge.haubeLage` | 0,6 × 50 | Micro DC 2 und Filialschrank: Mitte der Haube bei 60 % der Türbreite, Unterkante 50 mm über der Türkante |
| `edge.fensterKurz` | 0,426 | Micro DC 2, Produktfoto: Unterkante des Fensters bei 42,6 % der Türhöhe |
| `edge.filialAustritt` | 250 × 170 | Filialschrank, Flyer 03.21: Austrittsfilter je Seitenwandhälfte, Größe und Abstand der Mitte von der Oberkante |
| `edge.palette` | 135 × 50 × 110 | Filialschrank auf Palette, Produktfoto: Höhe, Überstand je Seite, Überstand vorn, ± 15 mm |
| `edge.rammschutz` | 70 × 140 × 20 | Filialschrank auf Palette, Produktfoto: Tiefe und Höhe des Rammschutzes, Überstand je Seite über die Palette, ± 10 mm |
| `edge.gestellPfosten` | 62 × 2 | Flyer Sockelgestell 0244/06.26: gekantete Eckpfosten 60–65 mm breit; Blechdicke 2 ist angenommen |
| `edge.gestellRahmen` | 42 × 40 | Flyer Sockelgestell 0244/06.26: umlaufender Rahmen oben, Breite und Höhe, ± 5 mm |
| `edge.gestellKnoten` | 110 | Flyer Sockelgestell 0244/06.26: Schenkel der Knotenbleche in den Ecken, ± 10 mm |
| `edge.gestellSchraube` | 50 | Flyer Sockelgestell 0244/06.26: zwei Schrauben je Blende auf halber Höhe, Abstand vom Rand |

## Fehlende Angaben

- Artikelnummern sind nicht veröffentlicht für: SideCooler Enterprise, HPC und DX (Grundgeräte), InRack DLC, ProtectaCool Rack, OCP Rack, IS-1 Sockelgestell, Filialschrank, Micro DC, Mini DC, xFlex PDU (Nummer je nach Bestückung). Diese Zeilen stehen ohne Nummer in der Anfrage.
- Mini DC mit 15 und 20 kW: Die Breiten 1.900 und 2.700 mm sind aus dem Aufbau abgeleitet, die übrigen Breiten stehen in der Bedienungsanleitung. Filialschrank mit Rammschutzpalette: Außenmaße nicht veröffentlicht, gebaut auf dem IS-1 Rahmen.
- Micro und Mini DC: Die freien Höheneinheiten stimmen mit der Produktseite überein. Angenommen sind die Löscheinheit mit 2 + 1 HE bei 20 und 30 kW, das Austrittsgitter in der Rücktür mit 2 kW, die Tiefe der Verteilung und die Maße des USV-Standgeräts. Gewicht ist nur für den Mini DC mit 30 kW belegt.
- Wärmeübertragerstation (Heat Exchanger, bis 300 kW): Die Website nennt keine Abmessungen und keine Bauform, deshalb gibt es dafür kein Modell.
- Freikühler: Die Produktseite gibt es nicht mehr, deshalb nicht aufgenommen.
- AirTube und AirDuct sind Sonderteile je Switch „auf Anfrage“ ohne Maße, deshalb nicht aufgenommen.
- IS-1 Rack: Zeichnungen und CAD-Daten der Konstruktion liegen nicht vor. Nicht im Foto zu sehen und deshalb angenommen: Teilung der Colocation-Türen außer bei H 2.200 dreifach, Lage der Scharniere bei H 1.200 und 1.800, Kabelkanäle und Luftschottung im Colocationrack, innere Biegeradien.
- IS-1 Rack auf Anfrage, nicht im Konfigurator: Breiten 300, 1.000 und 1.200 mm, Tiefe 1.400 mm, 34, 52 und 56 HE, Sonderfarben.
- IS-1 Rack, Höhe 1.800 mm: in der Nummernsystematik und bei den Seitenwänden geführt, eigene Türnummern stehen nicht im Katalog.
- ProtectaCool Rack: Katalog und Flyer nennen nur „IS-1 Rack“ ohne Maße. Gebaut mit 800 × 2.000 × 1.000 mm.
- SideCooler Enterprise ohne Ventilatormodule (Typenschlüssel Stelle 7, Ziffer 0) ist nicht im Konfigurator.
- Einhausung mit Sockel H 300: Türverlängerungen gibt es, einen passenden IS-1 Sockel führt der Katalog nicht. Deshalb nicht wählbar.
- BackCooler und Slot-InCooler: Die Zulufttemperatur ist nicht genannt. Gerechnet wird wie beim SideCooler mit 5 K über dem Vorlauf.
- xFlex PDU: Die Gehäuselänge je Bestückung ist nicht genannt, sie ist aus den Teilungen der iFlex gerechnet. Einspeisung 3 × 63 A gibt es laut Datenblatt, sie ist nicht im Konfigurator.
- Dämmdicke der Kaltwasserrohre: angenommen 19 bis 32 mm je nach Nennweite, die Anleitungen nennen kein Maß.
- OCP Rack: SCHÄFER nennt keine Maße. Gebaut nach Open Rack V3 (600 × 2.286 × 1.068 mm, Raster 48 mm). Maße, Lochbild und Traglast muss die Konstruktion freigeben.

## Widersprüche in den Unterlagen

- Dokumentenschublade 1 HE: „Maximale Einschubtiefe 640 mm“ (Rack-Katalog S. 85), die Racks ab 900 mm Tiefe haben 647 und 747 mm Ebenenabstand. Dort nimmt der Konfigurator die Schublade mit 2 HE. Ob diese eine oder zwei 19-Zoll-Ebenen braucht, sagt der Katalog auf Seite 85 anders als auf Seite 74.
- Micro und Mini DC, freie Höheneinheiten: Der Edge-Konfigurator nennt 38, 87, 128 und 187 HE, die Produktseite 30, 71, 115 und 156 HE. Übernommen ist die Produktseite, sie passt zur Belegung in der Anleitung.
- USV im Micro und Mini DC: 15 Minuten im Datenblatt und bis 22 Minuten an anderer Stelle. Das hängt am Leistungsfaktor (1 oder 0,7 bis 0,8). Genannt ist immer die Leistung, zu der die Minuten gehören.
- iQdata Control Unit: Tiefe 123 mm und an anderer Stelle 229 mm.
- IS-1 mit Höhe 2.200 mm und Tiefe 1.200 mm: An einer Stelle stehen 43 HE, sonst 47 HE. Gebaut mit 47 HE.
- IS-1 mit Tiefe 600 mm: Ebenenabstand 347 mm und an anderer Stelle 547 mm. Gebaut mit 347 mm, weil nur das in den Rahmen passt.
- IS-1 Serverrack 2.000 × 900 mm: Die acht Katalognummern tragen an der Stelle der Höhe 21 statt 20. Übernommen wie gedruckt.
- IS-1 Sockelhöhe: Netzwerk- und Schutzschränke stehen im Katalog mit 100 mm Sockel in der Höhe (2.100 = 2.000 + 100). Im Konfigurator zählt die Rahmenhöhe, der Sockel ist ein eigenes Merkmal.
- Colocationrack: Seitenwand 1,5 mm und an anderer Stelle 0,75 mm.
- IS-1 Schutzschrank: Auf Seite 22 des Gesamtkatalogs stehen für dieselben Artikel IP20 und IP54.
- PX Rack, letzter Tabellenblock auf Seite 57 (600 × 2.000 mm, eine Ebene): Die Nummern gehören laut Aufbau zu Breite 800. Diese Zeilen stehen ohne Nummer.
- PX Rack, Seiten 55 und 59: Die Ebenenabstände passen nicht zu den genannten Schranktiefen.
- EasyNet PDU: Profilbreite 44 und 44,4 mm, Profiltiefe 44 und 47 mm.
- Slot-InCooler: Die Tiefe ist nur als Bereich 934 bis 1.134 mm genannt, zugeordnet zu Racktiefe 1.000 und 1.200 mm.
- SideCooler Enterprise mit Tiefe 1.000 mm: Der Katalog nennt dieselbe Leistung wie bei 1.200 mm (30 und 40 kW), die Anleitung von 2022 nur 25 und 26 kW. Die Raumplanung rechnet mit den kleineren Werten.
- SideCooler Enterprise, Druckverlust: Katalog 72 kPa bei 4,5 m³/h und 92 kPa bei 5,8 m³/h. Aus der Tabelle der Anleitung folgen bei denselben Mengen etwa 100 und 170 kPa. Gerechnet wird mit dem Katalog, wichtig für die Auslegung der Pumpe.
- SideCooler Enterprise, Vorlauf: Die Anleitung nennt an einer Stelle 4 bis 30 °C, an einer anderen 4 bis 20 °C.
- SideCooler HPC: Betriebsdruck 6 bar im Katalog und 10 bar in der Anleitung, Gewicht 210 und 195 kg bei Tiefe 1.200 mm, Wasser 8,5 und 8,8 m³/h. Übernommen ist der Katalog.
- SideCooler DX 25: Luftmenge 7.200 m³/h bei Nennleistung, aber höchstens 6.300 (H 2.000) und 7.000 m³/h (H 2.200) bei voller Bestückung. Gerechnet wird mit den kleineren Werten. Außengerät 20 und 25: 129 und 135 kg im Katalog, 196 und 198 kg in der Anleitung.
- BackCooler: Der Katalog nennt 19, 23 und 30 kW bei Wasser 18/24 °C, die Anleitung (07/2024) dieselben Leistungen bei 15/21 °C. Gerechnet wird mit dem Katalog.
- InRack DLC Standard: 50 kW bei 4,5 m³/h und 39/44 °C passen nicht zusammen, bei 5 K Erwärmung sind es 26 kW.
- InRack DLC, Rack: Katalog 1.400 mm Tiefe für beide Ausführungen, die Anleitung zeichnet Standard mit 1.198 mm.
- Kaltwassersatz mit Freikühlung: Außenluft ab -20 °C und an anderer Stelle Kühlbetrieb bis -15 °C.
- ProtectaCool: 100 kW je Rack im Katalog (09/2026), bis zu 150 kW im Flyer (05/2026). Übernommen ist der Katalog.
- RMS 442: Breite 179 mm ohne und 206 mm mit LTE; der Katalog zeigt nur eine Zeichnung.
- Bei einzelnen Artikeln steht dieselbe Nummer an zwei Ausführungen. Übernommen ist die Nummer aus der Produkttabelle.

## Produkte (29, 873 verschiedene Artikelnummern)

| Produkt | Adresse | Merkmale | Regeln | Artikelnummern |
|---|---|---|---|---|
| BackCooler | `/backcooler` | 9 | 0 | 59 |
| e-lock Zutrittskontrolle | `/e-lock` | 7 | 0 | 15 |
| EasyNet Rack PDU | `/easynet-pdu` | 3 | 20 | 25 |
| Einhausung | `/einhausung` | 12 | 7 | 81 |
| Filialschrank | `/filialschrank` | 24 | 6 | 38 |
| Filterlüfter | `/filterluefter` | 2 | 0 | 4 |
| iFlex Rack PDU | `/iflex-pdu` | 8 | 16 | 56 |
| InRack DLC | `/inrack-dlc` | 5 | 1 | 8 |
| IS-1 Rack | `/is1` | 34 | 42 | 402 |
| IS-1 Sockelgestell | `/is1-sockelgestell` | 6 | 0 | keine veröffentlicht |
| Kaltwassersatz | `/kaltwassersatz` | 8 | 0 | 17 |
| Manifold | `/manifold` | 5 | 0 | 16 |
| Micro DC | `/micro-dc` | 25 | 9 | 43 |
| Mini DC | `/mini-dc` | 25 | 3 | 48 |
| Monitoring RMS | `/monitoring-rms` | 15 | 4 | 20 |
| NT Box | `/nt-box` | 15 | 11 | 48 |
| NT Mini Rack 18 HE | `/nt-mini-rack` | 12 | 1 | 14 |
| NT Box Slimline | `/nt-slimline` | 3 | 0 | 3 |
| OCP Rack | `/ocp-rack` | 14 | 3 | keine veröffentlicht |
| ProtectaCool Rack | `/protectacool` | 3 | 0 | keine veröffentlicht |
| PX Rack | `/px-rack` | 25 | 39 | 80 |
| Serverraum | `/serverraum` | 68 | 4 | 123 |
| SideCooler DX | `/sidecooler-dx` | 11 | 4 | keine veröffentlicht |
| SideCooler Enterprise | `/sidecooler-enterprise` | 17 | 1 | 2 |
| SideCooler HPC | `/sidecooler-hpc` | 9 | 0 | 2 |
| Slot-InCooler | `/slot-incooler` | 6 | 0 | 17 |
| TITANUS RACK·SENS | `/titanus` | 2 | 0 | 2 |
| xFlex Rack PDU | `/xflex-pdu` | 9 | 41 | keine veröffentlicht |
| 19-Zoll-Zubehör | `/zubehoer-19-zoll` | 4 | 0 | 65 |

## Alle Maße

### 19-Zoll-Einbau

| Kennung | Klasse | Maß (mm) | Beleg |
|---|---|---|---|
| `norm.he` | N | 44,45 | EIA-310-E / IEC 60297: 1 HE |
| `norm.loch1` | N | 6,35 | EIA-310: erste Lochmitte ab HE-Grenze |
| `norm.loch2` | N | 15,875 | EIA-310: Abstand Loch 1–2 und 2–3 |
| `norm.lochbreite` | N | 465,1 | EIA-310: waagerechter Lochabstand |
| `norm.oeffnung` | N | 450 | EIA-310: lichte Weite mindestens 450 |
| `norm.front` | N | 482,6 | EIA-310: Frontplattenbreite |
| `norm.vierkant` | N | 9,5 | EIA-310: Vierkantloch für Käfigmuttern 9,5 × 9,5 |
| `norm.sechs` | K | 6 | Rack-Katalog S. 15: Sechskantlochung SW 6 |
| `norm.teilung` | K | 6,7 | Rack-Katalog S. 15: SW 6 – 6,7 (freier Querschnitt laut Katalog 81 %, gerechnet 80,2 %) |

### IS-1 Schranksystem

| Kennung | Klasse | Maß (mm) | Beleg |
|---|---|---|---|
| `is1.abzugB` | K | 3 | Rack-Katalog S. 14: Rahmenbreite C = Nennbreite − 3 (797 bei 800) |
| `is1.abzugH` | K | 1 | Rack-Katalog S. 14: Rahmenhöhe A = Nennhöhe − 1 (1999 bei 2000) |
| `is1.abzugT` | K | 3 | Rack-Katalog S. 14: Rahmentiefe F = Nenntiefe − 3 |
| `is1.profil` | K | 43,5 | Rack-Katalog S. 14: (C − D) / 2 = (797 − 710) / 2; Innenfläche des Profils |
| `is1.stufe` | Z | 20 | Rack-Katalog S. 14: Außenfläche des Profils 20,2 hinter dem Außenmaß; Foto eingemessen 20 |
| `is1.lippe` | Z | 3 | Rack-Katalog S. 14: Dichtkante 40,5 bis 43,5, doppelt gelegtes Blech |
| `is1.lochlinie` | K | 31,25 | Rack-Katalog S. 14: (C − E) / 2 = (797 − 734,5) / 2 |
| `is1.blech` | K | 1,5 | Gesamtkatalog S. 14: Grundgestell 1,50 |
| `is1.radius` | A | 1 | Innenradius des Rahmenprofils |
| `is1.raster` | K | 25 | Gesamtkatalog S. 14: umlaufende 25-mm-Rasterlochung |
| `is1.rasterloch` | F | 13 × 11 | Foto eingemessen: Rechteckloch längs × quer, dazwischen Rundloch |
| `is1.rasterLinie` | F | 28 | Foto eingemessen: Mitte der Rasterlöcher ab Vorderkante des Rahmens |
| `is1.dreierTeilung` | Z | 125 | Rack-Katalog S. 14: 124,8 gemessen; Lage ab Rahmenmitte an drei Produktfotos bestätigt (Scharniere, Schließbleche, Griffe, Seitenwandschrauben) |
| `is1.dreierSchritt` | Z | 12,5 | Rack-Katalog S. 14: Abstand in der Dreiergruppe |
| `is1.dreierAussen` | Z | 5 | Rack-Katalog S. 14: äußere Löcher Ø 4,5–5,4 |
| `is1.dreierMitte` | Z | 4 | Rack-Katalog S. 14: mittleres Loch Ø 3,6–4,9 |
| `is1.eckloch` | Z | 17,3 × 29,4 × 42,4 | Rack-Katalog S. 14: Löcher der waagerechten Holme ab Innenecke |
| `is1.vorn` | K | 112 | Rack-Katalog S. 16–21: Rahmenabstand vorne 112 (Colo B 600 T 1200: 162) |
| `is1.ebene` | K | 600: 347; 800: 547; 900: 647; 1000: 747; 1200: 747 | Gesamtkatalog S. 15–19: Ebenenabstand je Tiefe |
| `is1.traverseT` | K | 2 | Gesamtkatalog S. 14: 19-Zoll-Traversen 2,00 |
| `is1.profil19` | K | 2 | Gesamtkatalog S. 14: 19-Zoll-Lochwinkel 2,00 |
| `is1.winkel` | F | lippe: 12; front: 25; seite: 42; versatz: 8; hinten: 14,5 | Lochwinkel: Front 26 (± 1,5) und Tiefe 56,5 im Foto eingemessen, Front höchstens 25, weil der Slot-InCooler mit 105 mm zwischen Winkel und Rahmen passt ((710 − 2 × 105) / 2 − 225); Aufteilung nach Katalogfoto S. 29 (± 2) |
| `is1.winkelSchlitz` | F | 29 × 6,3 × 5,5 | Katalogfoto S. 29: Langloch 29 × 6,3 im 25-mm-Raster, dazwischen Rundloch 5,5 (± 1) |
| `is1.winkelTiefe` | F | 50 | Seitenschenkel einfacher Lochwinkel (Zubehöransicht) |
| `is1.winkelBreite` | F | 26 | Foto eingemessen: Vorderschenkel 225 bis 251 ab Mitte |
| `is1.traverse` | F | 23 × 42 | Foto eingemessen: Querträger 23 hoch, Oberkante bündig mit der Rahmeninnenkante; Tiefe nach Katalogfoto S. 29 (± 4) |
| `is1.traverseEnde` | F | 13 × 55 | Foto eingemessen: Träger endet 13 vor dem Rahmen (Krallen), Bohrungen in der Mitte und 55 vor dem Rahmen |
| `is1.traverseVor` | F | 7,5 | Foto eingemessen: Querträger steht 7,5 vor der 19-Zoll-Ebene |
| `is1.einbauwinkel` | F | 60 × 40 | Foto eingemessen: Einbauwinkel 60 hoch; Tiefe nach Katalogfoto S. 29 |
| `is1.tuerVor` | K | 6 | Rack-Katalog S. 15: Tür je 6 vor dem Rahmen |
| `is1.tuerBlech` | K | 1,5 | Gesamtkatalog S. 14: Türen 1,50 |
| `is1.tuerLuft` | F | 2,25 | Foto eingemessen an vier Schränken: Türbreite = C − 4,5 |
| `is1.tuerRand` | F | 11,5 | Foto eingemessen an vier Schränken: Tür 11,5 über Unterkante und unter Oberkante des Rahmens |
| `is1.tuerKante` | F | 22 | Foto eingemessen: Bautiefe der Tür, 21,7 und 22,5 an zwei offenen Türen |
| `is1.lochRandS` | F | 81 | Foto eingemessen: Lochfeld bis Türkante seitlich (81 bei B 800, 84 bei Colocation) |
| `is1.lochRandH` | F | 74,5 | Foto eingemessen: Lochfeld bis Türkante oben und unten |
| `is1.scheibe` | F | 419 | Foto eingemessen: sichtbare Scheibenbreite |
| `is1.scheibeRand` | F | 78 | Foto eingemessen: Scheibe bis Türkante oben und unten |
| `is1.glas` | K | 3 | Gesamtkatalog S. 14: Einscheibensicherheitsglas 3,00 |
| `is1.glasRand` | A | 12 | Überdeckung der Scheibe hinter dem Türblech; höchstens 16, sonst stößt sie bei Breite 600 an den Türinnenrahmen |
| `is1.fluegelFenster` | F | 126 × 210 × 108 × 86 | Katalogfoto S. 25 (± 8): Ausschnitt geteilter Türen ab Bandseite, Breite, Rand oben/unten bei Glas und bei Lochblech |
| `is1.innenrahmen` | F | 52,25 × 42 × 18,5 × 16,5 | Foto eingemessen: Türinnenrahmen umlaufend 54 ab Rahmenaußenkante, also 52,25 seitlich und 42 oben/unten ab Türkante; Breite, Höhe |
| `is1.dichtung` | F | 37,5 × 31 × 24 × 12 | Foto eingemessen (± 3): Türdichtung ab Türkante auf Schlossseite (neben dem Lochbild 25 × 150), Bandseite, oben/unten; reicht bis zum Innenrahmen; Dicke |
| `is1.griff` | K | 35 × 179 | EMKA 1325-U2-01, Zeichnung: Griffmulde 35 × 179 |
| `is1.griffHoehe` | K | 23 × 5 | EMKA 1325-U2-01, Zeichnung: 23 vor der Tür, Zylinderabdeckung 5 darüber |
| `is1.griffLoch` | K | 25 × 150 | Datenblatt iQdata e-lock und EMKA 1325: Lochbild 25 × 150, Mitte = Mitte Tür |
| `is1.griffAchse` | K | 50 | Datenblatt iQdata e-lock: Drehachse 50 über Mitte Tür |
| `is1.griffX` | F | 23,5 | Foto eingemessen an vier Schränken: Griffmitte bis Türkante |
| `is1.griffY` | F | 0 | Foto eingemessen: Lochbild sitzt mittig auf dem Rasterpunkt (Mulde nach Zeichnung 2,2 tiefer) |
| `is1.stange` | K | 14 × 3 | EMKA 1121: Flachstange 14 × 3 |
| `is1.stangeLage` | F | 18,6 × 33,7 × 13,3 × 7,5 | Foto eingemessen: Mitte der Stange ab Türkante; am Stangenschloss oben und unten (Achse ± 10,2 laut EMKA 1121), neben dem Schließbaustein |
| `is1.stangeTiefe` | K | 5,5 | EMKA 1121-U1-C: Stange 3,8 bis 18 über dem Türblech |
| `is1.fuehrung` | F | 37,5 × 29,6 | Foto eingemessen: Stangenführung (EMKA 1121-U71) 37,5 außerhalb des Schließpunkts; Schraubenachse ab Türkante |
| `is1.nocken` | F | 24 × 5 | Foto eingemessen: Kröpfung der Stange am Schließpunkt, Länge 23 bis 25; Versatz ± 1,5 |
| `is1.scharnierH` | F | 60 | Foto eingemessen: Höhe des Türlappens |
| `is1.scharnierAchse` | F | -1,3 × 7,25 × 14,5 | Foto eingemessen an sechs Scharnieren, Profile gemittelt: Achse 1,3 innerhalb der Türkante (± 0,7) und 7,25 vor der Türfläche, Rolle Ø 14,5 (± 0,5) |
| `is1.scharnierB` | F | 29 | Foto eingemessen an sechs Scharnieren: Lappen ab Türkante (± 0,3) |
| `is1.schliessblech` | F | 40 × 28 | Foto eingemessen: Schließblech am Pfosten |
| `is1.wandVor` | K | 4,5 | Rack-Katalog S. 15: Seitenwand je 4,5 |
| `is1.wandBlech` | K | 0,75 | Gesamtkatalog S. 14: Seitenteile 0,75 |
| `is1.wandBlech54` | K | 1,5 | Gesamtkatalog S. 18/20: Seitenteile 1,50 bei IP54 und Colocation |
| `is1.wandTeilung` | K | 1.000 | Gesamtkatalog S. 18: Seitenwand ab Tiefe 1000 zweiteilig |
| `is1.wandRand` | F | 23,5 | Foto eingemessen: Seitenwand endet vorn und hinten 23,5 hinter dem Rahmen |
| `is1.wandSchraube` | F | 12 × 15,5 | Foto eingemessen: Schrauben ab Wandkante und ab Fuge; in der Höhe ± 875 und ± 250 ab Rahmenmitte |
| `is1.strebe` | F | 88 × 31 | Foto eingemessen: Mittelstrebe hinter der Fuge geteilter Seitenwände |
| `is1.dach` | K | 4,5 | Rack-Katalog S. 15: Dach 4,5, mit Schrauben 10,5 |
| `is1.dachBlech` | K | 1,5 | Rack-Katalog S. 16 und 18: Dach 1,50 |
| `is1.dachBuerste` | F | 56 × 98 × 34,5 × 155 × 22 | Katalogfotos S. 16 und 24 über die Lüfterteilung entzerrt (± 3): Trennfuge ab Hinterkante, Rand seitlich, Bürstenleiste von/bis ab Hinterkante, Halterbreite |
| `is1.dachLuefter` | F | 280,5 × 276 × 199,5 | Katalogfotos S. 16 und 24 entzerrt (± 1): Lüfterausbrüche in zwei Spalten, erste Reihe ab Hinterkante, Reihenabstand |
| `is1.dachAchteck` | F | 118 | Katalogfoto S. 24 entzerrt (± 2): achteckiger Lüfterausbruch |
| `is1.dachSeite` | F | 66 × 161 × 212 × 609 | Katalogfotos S. 16 und 24 entzerrt (± 3): seitlicher Kabelausbruch von/bis ab Seitenkante, von/bis ab Hinterkante (Breite 800) |
| `is1.dachRand` | F | 9 | Foto eingemessen: Dachkante reicht 9 unter die Oberkante des Rahmens |
| `is1.fuss` | F | 22 | Foto eingemessen; laut Katalog S. 15 mindestens 16, verstellbar |
| `is1.fussD` | K | 60 | Rack-Katalog S. 28: Nivellierfuß Ø 60, M12 |
| `is1.sockel` | K | 100 | Rack-Katalog S. 27: Sockel H 100 |
| `is1.sockelHoch` | F | 3 | Foto eingemessen: Sockel reicht 3 über die Unterkante des Rahmens |
| `is1.sockelBlech` | K | 1,5 | Rack-Katalog S. 27: Sockelblenden 1,50 |
| `is1.sockelSchlitz` | F | 58,4 × 6,4 × 66 × 13 | Foto eingemessen: Rechteckschlitze Länge, Höhe, Teilung quer, Teilung hoch; 7 Reihen, um die halbe Teilung versetzt |
| `is1.sockelSchlitz200` | F | 58,4 × 11 × 66 × 21,7 | Katalogfoto S. 27 (± 2): wie vor bei H 200, 8 Reihen |
| `is1.sockelRand` | F | 50,5 × 68 | Foto eingemessen: Schraube und Schlitzfeld ab Blendenkante |
| `is1.colo3` | F | 600: 702 × 1.385,6; 800: 748 × 1.451 | Foto eingemessen: Teilung dreifach bei H 2200 ab Rahmenunterkante; übrige Größen aus den Höheneinheiten je Abteil im Katalog berechnet |
| `is1.coloSchicht` | F | 600: 61,3; 800: 36 | Foto eingemessen: Höhe von Träger und Trennboden zwischen zwei Abteilen; ergibt mit dem Katalog genau die HE je Abteil |
| `is1.kopfblende` | F | 105 | Foto eingemessen: obere Blende bei Colocation B 600 H 2200 |
| `is1.coloSpalt` | F | 600: 7; 800: 4,7 | Foto eingemessen: Spalt zwischen den Türen |

### PX Schranksystem

| Kennung | Klasse | Maß (mm) | Beleg |
|---|---|---|---|
| `px.profil` | K | 54,5 | Rack-Katalog S. 53: (Breite − NB) / 2 = (600 − 491) / 2 |
| `px.hoehe` | K | 25: 1.210; 34: 1.610; 43: 2.010 | Rack-Katalog S. 53 |
| `px.nutz` | K | 25: 1.112,5; 34: 1.512,5; 43: 1.912,5 | Rack-Katalog S. 53: Nutzhöhe NH |
| `px.fussAbzug` | K | 37,5 | Rack-Katalog S. 53: Fußabstand BF = Breite − 37,5 |
| `px.fuss` | K | 10 | Rack-Katalog S. 53: Höhe 2010 = 2000 + 10 Fuß |
| `px.blech` | K | 1,5 | Rack-Katalog S. 54: Grundgestell 1,50 |
| `px.wand` | K | 0,75 | Rack-Katalog S. 54: Seitenteile und Türen 0,75 |
| `px.kopf` | K | 43,75 | Rack-Katalog S. 53: Höhe der Dach- und Bodenblende = (2000 − 1912,5) / 2; im Produktfoto 40 bis 41,5 |
| `px.rahmen` | F | 38 | Produktfoto PX Rack entzerrt, dazu Zeichnung im Rack-Katalog S. 53: sichtbare Breite der Eckpfosten (± 1,5) |
| `px.stufe` | A | 22 | Rücksprung des Rahmens hinter den innenliegenden Türen und Wänden: Umkantung 18 und Dichtung |
| `px.spalt` | Z | 2,5 × 3 | Datenblatt PX Netzwerkschrank S. 3 und Rack-Katalog S. 53: Spalt um Türen und Wände seitlich und oben (± 1) |
| `px.randTief` | F | 18 | Produktfoto PX Rack, offene Tür: Umkantung von Türen und Wänden (± 2) |
| `px.scheibe` | K | 404 | Rack-Katalog S. 53: Scheibenbreite 404 |
| `px.glasRand` | Z | 75 | Datenblatt PX Netzwerkschrank S. 3: Scheibe bis Türkante oben und unten (± 2) |
| `px.loch` | K | 3,8 × 4,5 | Rack-Katalog S. 59: Rundlochung Rv 3,8 – 4,5 (64,7 %) |
| `px.lochFrei` | K | 0,647 | Rack-Katalog S. 59: freier Querschnitt der Lochung 64,7 % |
| `px.griffX` | Z | 31 | Datenblatt PX Netzwerkschrank S. 3: Mitte des Griffs bis Türkante, Griff auf halber Höhe (± 1,5) |
| `px.band` | F | 45 × 21 | Produktfoto PX Rack, offene Tür: Höhe des Scharniers und Abstand zur Türecke (± 4) |
| `px.wandSchraube` | F | 9,5 × 125 | Produktfoto PX Rack entzerrt: Schrauben der Seitenwand, Abstand zur Wandkante und zur Ober- und Unterkante des Körpers (± 2) |
| `px.vorn` | K | 115 | Rack-Katalog S. 52: Rahmenabstand vorne |
| `px.halter` | F | 80 × 20 × 8 | Produktfoto PX Rack: verzinkte Befestigungswinkel der Lochwinkel, Höhe, Breite am Fuß und am Ende (± 3) |
| `px.halterSeite` | A | 30 | Tiefe der Befestigungswinkel längs der Lochwinkel |
| `px.buerste` | K | 400 | Rack-Katalog S. 53: Bürstenfeld hinten 400 |
| `px.buersteLage` | F | 66 × 160 | Bild Dach Rack-Katalog S. 54 entzerrt: offenes Bürstenfeld ab Hinterkante (± 4) |
| `px.dachLuefter` | Z | 280 × 274 × 200 × 117,5 | Rack-Katalog S. 53 und Bild S. 54: vorgelaserte Lüfterfelder, Abstand der zwei Spalten, erste Reihe ab Hinterkante, Teilung, Schlüsselweite des Achtecks (± 3) |
| `px.dachSeite` | Z | 75 × 675 × 26,5 × 114 | Rack-Katalog S. 53: vorgelaserte Felder an den Seiten ab Breite 800, Anfang und Ende ab Hinterkante, Abstand innen und außen ab Seitenkante (± 2) |
| `px.dachSchraube` | F | 18 × 20 | Bild Dach Rack-Katalog S. 54: Durchmesser der vier Verschlussschrauben und Abstand zu den Kanten (± 3) |
| `px.bodenFeld` | F | 450 | Bild Boden Rack-Katalog S. 54: Öffnung unter der 19-Zoll-Ebene, reicht von Blende zu Blende (± 10) |
| `px.zubehoerTiefe` | K | 109 | Rack-Katalog S. 60: Systemstreben und C-Profilschienen, Länge = Tiefe − 109 (zwei Profile zu 54,5) |
| `px.strebe` | K | 75 | Rack-Katalog S. 60: Systemstrebe 75 mm hoch |
| `px.cprofil` | A | 30 × 15 × 1,5 | Querschnitt der C-Profilschiene: im Katalog nicht genannt |

### NT Wandgehäuse

| Kennung | Klasse | Maß (mm) | Beleg |
|---|---|---|---|
| `nt.breite` | K | 570 | Rack-Katalog S. 66 |
| `nt.hoehe` | K | 6: 350; 9: 475; 12: 625; 15: 750; 18: 875; 21: 1.025 | Rack-Katalog S. 66 und Montageanleitung |
| `nt.miniHoehe` | K | 910 × 870 | Rack-Katalog S. 70: Höhe 910, davon 40 Stellfüße; Körper im Bild gemessen 870 (± 4) |
| `nt.korpus` | K | 1,25 | Datenblatt NT Box: Korpus 1,25 |
| `nt.glas` | K | 4 | Datenblatt NT Box: Glastür 4 |
| `nt.wand` | K | 0,75 | Datenblatt NT Box: Seitenwand 0,75 |
| `nt.profil` | K | 1,5 | Datenblatt NT Box: 19-Zoll-Winkel 1,5 |
| `nt.bohrB` | K | 460 × 410 | Montageanleitung NT Box Bild 1: Bohrbild Breite |
| `nt.bohrH` | K | 6: 230; 9: 355; 12: 495; 15: 630; 18: 755; 21: 895 | Montageanleitung NT Box Bild 1: Bohrbild Höhe |
| `nt.nutzT` | K | 55 | Datenblatt NT Box: nutzbare Tiefe = Tiefe − 55; die 19-Zoll-Ebene liegt 55 hinter der Vorderkante |
| `nt.dreiTief` | K | 445 | Rack-Katalog S. 68: Einbautiefe der 3-teiligen Box |
| `nt.buerste` | K | 400 × 35 | Rack-Katalog S. 65: Kabeleinführung |
| `nt.buersteTeil` | K | 45 × 90 | Montageanleitung NT Box: Kabeleinführung 45 tief, an der Trennlinie auf 90 erweiterbar |
| `nt.flanschLuefter` | A | 92 × 25 × 100 | Lüfter der Flanschplatte: Größe und Tiefe nach dem Volumenstrom von 50 bis 60 m³/h angenommen, passt in die Öffnung 90 × 400; dazu Abstand von der Mitte |
| `nt.dachkante` | F | 25,5 | Produktfoto NT Boxen entzerrt: Höhe von Dach und Boden (± 1) |
| `nt.flansch` | F | 14,4 | Produktfoto NT Boxen entzerrt: sichtbare Vorderkante der Seitenwand (± 1) |
| `nt.rueckKante` | F | 25 | Produktfoto NT Boxen entzerrt: seitliche Umkantung der Rückwand (± 1) |
| `nt.schlitz` | F | 4 × 25,5 × 12,5 | Produktfoto NT Boxen entzerrt: Lüftungsschlitze Breite, Höhe, Teilung (± 0,5); Anzahl = (Tiefe − 100) / 12,5 |
| `nt.schlitzLage` | F | 62 × 70 | Produktfoto NT Boxen entzerrt: erster Schlitz ab Hinterkante, Oberkante der Schlitze bis Oberkante der Box (± 2) |
| `nt.luefterfeld` | F | 122 × 177 × 105 | Rack-Katalog S. 62 und 70, Bilder entzerrt: Schlitzfeld für einen Lüfter, Mitte ab Hinterkante und ab Ober- oder Unterkante, Bohrungen (± 3) |
| `nt.tuerRand` | F | 17 × 2,5 | Produktfoto NT Boxen entzerrt: Glastür bis Außenkante der Box und Spalt zu Dach und Boden (± 1,5) |
| `nt.schloss` | F | 58,5 | Produktfoto NT Boxen entzerrt: Schlossmitte bis Außenkante der Box, auf halber Höhe (± 2,5) |
| `nt.schild` | F | 28 × 50 × 33 | Rack-Katalog S. 62: Schild am Schloss, Breite, Höhe, Oberkante über Schlossmitte (± 2) |
| `nt.band` | F | 42 × 14 | Produktfoto NT Boxen entzerrt: Klemmscharnier Breite und Höhe (± 2) |
| `nt.bandKappe` | F | 2,8 | Produktfoto NT Boxen: Endkappe des Klemmscharniers (± 1) |
| `nt.bandStift` | F | 9 | Produktfoto NT Boxen: Drehstift ab Türkante (± 2) |
| `nt.puffer` | F | 26 × 118 | Produktfoto NT Boxen: Türpuffer ab Außenkante und ab Ober- und Unterkante (± 5) |
| `nt.strebe` | A | 24 × 20 | Vertikalstrebe hinter der Seitenwand: Breite und Tiefe |
| `nt.winkel` | F | 20 × 26 | Produktfoto NT Boxen: Lochwinkel Breite vorn und Tiefe (± 3) |
| `nt.miniTuer` | F | 14,5 × 27 | Rack-Katalog S. 70 entzerrt: perforierte Tür bis Außenkante seitlich und oben (± 1,5) |
| `nt.miniLoch` | F | 6 × 8 × 52 × 93 | Rack-Katalog S. 70 entzerrt und gezählt: Quadratlochung 6 im Raster 8, 52 × 93 Löcher (56 % frei) |
| `nt.miniFeld` | F | 72 × 64 | Rack-Katalog S. 70 entzerrt: Lochfeld ab der Außenkante auf der Bandseite und ab Unterkante des Körpers (± 2) |
| `nt.stellfuss` | F | 40 | Rack-Katalog S. 70: Höhe der Stellfüße am Mini Rack (910 − 870) |
| `nt.slim` | K | 4: 245; 6: 350 | Rack-Katalog S. 72: Breite der Slimline mit 4 und 6 HE; Höhe und Tiefe 600 |
| `nt.slimEbene` | K | 120 | Rack-Katalog S. 72: Tiefe 600 − nutzbare Tiefe 480 |
| `nt.slimBuerste` | K | 90 × 45 | Rack-Katalog S. 72: Kabeleinführung 90 × 45, erweiterbar auf 90 × 90 |
| `nt.slimTuer` | F | 0,35 | Rack-Katalog S. 72: Anteil des festen vorderen Stücks an der Tiefe der linken Seite (± 0,02) |
| `nt.slimSchlitz` | F | 25 × 3,5 × 7,3 × 57 | Rack-Katalog S. 72 entzerrt und gezählt: Schlitze in der Rückseite, Länge, Breite, Teilung, Anzahl (± 1,5) |
| `nt.slimLoch` | F | 360 × 425 | Rack-Katalog S. 72 entzerrt: Schlüssellöcher der Montageseite, Abstand in Tiefe und Höhe (± 10) |

### Steckdosenleisten

| Kennung | Klasse | Maß (mm) | Beleg |
|---|---|---|---|
| `pdu.iflex` | K | 65 × 52,6 | Power-Katalog S. 22 und 26: Profil 65 × 52,6 |
| `pdu.wand` | K | 1,5 | Power-Katalog S. 22 und 26: Aluminium 1,5 |
| `pdu.xflex` | K | 65 × 52,5 | Datenblatt xFlex 0220/04.25 S. 1: Breite 65, Tiefe 52,5 oder 105, Länge 209 bis 2.400 |
| `pdu.easy` | K | 44,4 × 44 | Power-Katalog S. 32: 44,4 × 44 |
| `pdu.c13` | N | 25 × 17,5 | IEC 60320 Bauform F: Öffnung; Ausschnitt nach Hersteller |
| `pdu.c19` | N | 31 × 23 | IEC 60320 Bauform J |
| `pdu.schuko` | N | 45 | DIN 49440 / CEE 7/3: Einsatz 45 × 45 |
| `pdu.teilung13` | F | 27,5 | Teilung C13 längs; folgt aus den Längen der Artikeltabelle (Power-Katalog S. 24–27) |
| `pdu.teilung19` | F | 33 | Teilung C19 längs; folgt aus der Artikeltabelle |
| `pdu.teilungS` | F | 45 | Teilung Schutzkontakt längs; Einsatz 45 × 45 |
| `pdu.teilungE` | K | 47,2 | Power-Katalog S. 35: (671,4 − 482,6) / 4 = 47,2 (12 statt 8 Dosen) |

### 19-Zoll-Zubehör

| Kennung | Klasse | Maß (mm) | Beleg |
|---|---|---|---|
| `ein.schubladeEbene` | K | 640 | Rack-Katalog S. 85: Dokumentenschublade 1 HE, größter Abstand der 19-Zoll-Ebenen 640; mit 2 HE reicht eine Ebene |
| `ein.spiel` | N | 0,8 | EIA-310: Frontplattenhöhe = HE × 44,45 − 0,8 |
| `ein.schlitzB` | F | 8 × 35 × 52 × 49,4 | Produktfoto Fachboden entzerrt (± 1): schräge Schlitze Breite, Länge, Teilung quer, Teilung tief |
| `ein.boden` | F | 51 × 182 × 107 × 17 | Produktfoto Bodenmodul entzerrt (± 4): Auflageleiste Breite, hinteres Bodenblech, Bürstenfeld, Abschlussleiste |

### Kühlung

| Kennung | Klasse | Maß (mm) | Beleg |
|---|---|---|---|
| `kuehl.side` | K | 300 | Cooling-Katalog S. 41: SideCooler Breite 300 |
| `kuehl.modul` | Z | 280 | Produktfoto SideCooler: 5 bzw. 6 Ventilatormodule übereinander, Teilung gegen Höhe 2.000 gemessen (± 8) |
| `kuehl.venti` | Z | 246 | Bedienungsanleitung SideCooler CW S. 19, Schnittbild: Breite des Ventilatormoduls (± 4) |
| `kuehl.ventiLage` | Z | 102 × 224 | Bedienungsanleitung SideCooler CW S. 19, Schnittbild: Ventilatormodul beginnt 102 und endet 224 hinter der Vorderkante des Rahmens (± 4) |
| `kuehl.elektro` | F | 215 | Höhe der Elektronikeinheit SideCooler |
| `kuehl.tauscher` | Z | 610 × 28 | Bedienungsanleitung SideCooler CW S. 19, Schnittbild: Wärmeübertrager 810 lang bei Tiefe 1.200, also 610 bei 1.000; Lamellenpaket 28 dick (± 5) |
| `kuehl.tauscherVorn` | Z | 273 | Bedienungsanleitung SideCooler CW S. 19, Schnittbild: Wärmeübertrager beginnen 273 hinter der Vorderkante des Rahmens (± 5) |
| `kuehl.rohrInRohr` | Z | 54 × 35 | Bedienungsanleitung SideCooler CW S. 20: Außenrohr der Rohrbaugruppe 54 (± 2, aus der Zeichnung), Innenrohr und Abgang Ø 35 (Maß eingetragen) |
| `kuehl.tauscherRand` | Z | 90 | Bedienungsanleitung SideCooler CW S. 19, Schnittbild: Lamellen beginnen und enden 90 vor den Enden, dort liegen Bögen und Sammler (± 8) |
| `kuehl.spritzschutz` | Z | 20 | Bedienungsanleitung SideCooler CW S. 19, Schnittbild: Spritzschutz außen auf dem Wärmeübertrager (± 4) |
| `kuehl.spreiz` | Z | 4,8 | Bedienungsanleitung SideCooler CW S. 19, Schnittbild: halber Öffnungswinkel der V-förmigen Wärmeübertrager in Grad (± 0,3) |
| `kuehl.rohrAchse` | K | 650,1 | Bedienungsanleitung SideCooler CW S. 20: Achse der Rohrbaugruppe 656,1 ab Türvorderkante, also 650,1 ab Rahmen |
| `kuehl.rohrStutzen` | K | 105 × 150 | Bedienungsanleitung SideCooler CW S. 20: Anschlüsse enden 761 ab Vorderkante (105 hinter der Achse), Vorlauf und Rücklauf 150 übereinander |
| `kuehl.dachRohr` | K | 566 × 220 × 110 | Bedienungsanleitung SideCooler CW S. 20: Ausschnitt im Dach ab Vorderkante, Länge, Breite |
| `kuehl.kondensatAn` | K | 237,5 × 16,5 | Bedienungsanleitung SideCooler CW S. 20: Kondensatanschluss ab Vorderkante, Außendurchmesser |
| `kuehl.hpcAchse` | K | 658 | Bedienungsanleitung SideCooler CW 60 kW (11/2023) S. 24: Achse der Rohrbaugruppe 664 ab Türvorderkante, also 658 ab Rahmen |
| `kuehl.hpcStutzen` | K | 75 × 150 | Bedienungsanleitung SideCooler CW 60 kW (11/2023) S. 23: Anschlüsse enden 739 ab Vorderkante (75 hinter der Achse), Vorlauf und Rücklauf oben 150 übereinander |
| `kuehl.hpcDachRohr` | K | 581 × 220 × 110 | Bedienungsanleitung SideCooler CW 60 kW (11/2023) S. 24: Ausschnitt im Dach ab Vorderkante, Länge, Breite |
| `kuehl.hpcKondensat` | K | 266 × 16,5 | Bedienungsanleitung SideCooler CW 60 kW (11/2023) S. 24: Kondensatanschluss ab Vorderkante, Außendurchmesser |
| `kuehl.hpcRohr` | Z | 66 × 42 | Bedienungsanleitung SideCooler CW 60 kW (11/2023) S. 23 und 24: Innenrohr und Abgang Ø 42 (Maß eingetragen), Außenrohr 66 aus der Zeichnung (± 2) |
| `kuehl.hpcHoehe` | K | 70 | Bedienungsanleitung SideCooler CW 60 kW (11/2023) S. 23: unterer Anschluss etwa 70 über dem Dach |
| `kuehl.fenster` | F | 92 × 235 | seitliche Ausblasfenster: Breite, Höhe |
| `kuehl.schlitz` | F | 70 | seitliche Ansaugöffnung hinten: Breite |
| `kuehl.wasser` | N | 42,4 | 1 1/4 Zoll: Rohr nach EN 10255 |
| `kuehl.wasser1` | N | 33,7 | 1 Zoll: Rohr nach EN 10255 |
| `kuehl.kondensat` | N | 21,3 | 1/2 Zoll: Rohr nach EN 10255 |
| `kuehl.back` | K | 120 | Cooling-Katalog S. 54 und Bedienungsanleitung BackCooler: Bautiefe 120 |
| `kuehl.backAn` | K | 28,5 × 32,5 × 50,5 | Bedienungsanleitung BackCooler S. 17: Achsen der Anschlüsse 26 bis 31 neben der Seitenkante (Mittel), 32,5 von der Außenseite, 50,5 Abstand |
| `kuehl.backRand` | F | 62 | BackCooler: Rand um den Wärmeübertrager |
| `kuehl.backT` | A | 66 | BackCooler 3R: drei Rohrreihen zu 22 mm |
| `kuehl.slot` | K | 105 × 1.710 | Cooling-Katalog S. 35: Slot-InCooler Breite und Höhe |
| `kuehl.slotT` | K | 1000: 934; 1200: 1.134 | Cooling-Katalog S. 35: Tiefe 934 bis 1.134, zugeordnet zu T 1.000 und 1.200 |
| `kuehl.slotLuft` | F | 190 | Ventilatordurchmesser Slot-InCooler |
| `kuehl.ivuB` | K | 600: 403; 700: 503; 800: 603 | Cooling-Katalog S. 57: Breite IVU |
| `kuehl.ivuH` | K | 2000: 1.702; 2200: 1.902 | Cooling-Katalog S. 57: Höhe IVU |
| `kuehl.ivuT` | K | 153 | Cooling-Katalog S. 57: Tiefe IVU 153 |
| `kuehl.manifold` | K | 50 × 50 | Cooling-Katalog S. 63: Manifold 50 × 50 |
| `kuehl.manifoldH` | K | 1500: 1.601; 1800: 1.906 | Cooling-Katalog S. 63: Länge |
| `kuehl.manifoldN` | K | 1500: 31; 1800: 38 | Cooling-Katalog S. 63: Anzahl Anschlüsse |
| `kuehl.manifoldP` | F | 44,45 | Produktfoto Manifold entzerrt: Teilung 44,2 (± 0,5), also 1 HE; passt zu 31 bzw. 38 Anschlüssen auf der Rohrlänge |
| `kuehl.manifoldRohr` | F | 1500: 1.500; 1800: 1.800 | Rohr ohne Halter: Bezeichnung 1500 und 1800, am Produktfoto bestätigt (± 8); die Halter oben und unten füllen auf 1.601 und 1.906 auf |
| `kuehl.manifoldUnten` | F | 115 | Produktfoto: unterste Kupplung 115 über der Unterkante des Rohrs (± 5) |
| `kuehl.manifoldTri` | F | 50 | Produktfoto: Mitte Tri-Clamp 50 über der Unterkante des Rohrs (± 5) |
| `kuehl.clamp` | K | 42,2 × 50,5 | Cooling-Katalog S. 63: Tri Clamp 42,2/50,5 |
| `kuehl.dlc` | K | 442 × 268 × 1.002 | Bedienungsanleitung InRack DLC S. 15: B 442, H 268, T 1.002 |
| `kuehl.dlcStandard` | K | (66 × 44) × (-66 × 44) × (53 × 109) × (-53 × 109) | Bedienungsanleitung InRack DLC S. 16: Anschlüsse Standard (132 und 106 Abstand, Höhen 44 und 109) |
| `kuehl.dlcExtreme` | K | (163 × 55,58) × (-163 × 55,58) × (-170 × 153) × (-170 × 226) | Bedienungsanleitung InRack DLC S. 16: Anschlüsse Extreme (192 und 185 ab Rahmen, Höhen 55,58 / 153 / 226) |
| `kuehl.dlcVorn` | K | 162,5 | Bedienungsanleitung InRack DLC S. 16: 19-Zoll-Ebene 162,5 hinter der Vorderkante |
| `kuehl.filter` | K | klein: 148 × 148 × 64,5; gross: 250 × 250 × 126 | Produktdatenblatt Filterlüfter (2019) |
| `kuehl.uqd` | N | 02: 21 × 50; 04: 26 × 60; 06: 30 × 65; 08: 37 × 75 | OCP Universal Quick Disconnect v2.0.0, Tabelle 1: Buchse, größter Durchmesser und größte Länge |
| `kuehl.dlcFront` | F | haube: 112; fase: 72; rand: 12; anzeige: 142 × 112; schirm: 98 × 58; links: 37 × 32 | Bedienungsanleitung InRack DLC S. 13 und 26 entzerrt (± 4): Tiefe der Fronthaube, Schräge der Frontplatte, Rand, Bedienteil, Bildschirm, Lage beim Extreme |
| `kuehl.dlcGitter` | F | 41 × 40 × 68,2 × 6 | Bedienungsanleitung InRack DLC S. 26 (± 3): Lüftungsfelder Extreme, Breite, Höhe, Teilung, Anzahl |
| `kuehl.dlcStufe` | Z | 62 × 100 × 134 × 104 | Bedienungsanleitung InRack DLC S. 16: untere Rückwand 62 (Standard) und 100 (Extreme) zurückgesetzt, Kante um Höhe 122 (± 5). Schräge so gelegt, dass alle Anschlüsse ganz im Blech sitzen: Beginn 134 (Standard) und 104 (Extreme), Annahme |
| `kuehl.kws` | K | 11: 1.700 × 1.025 × 2.121; 15: 1.700 × 1.025 × 2.121; 27: 2.330 × 1.025 × 2.121; 47: 2.330 × 1.025 × 2.221 | Cooling-Katalog S. 69: Länge, Breite, Höhe |
| `kuehl.inv` | K | 5: 1.126 × 486 × 873; 8: 1.126 × 486 × 873; 13: 1.276 × 522 × 973; 18: 1.126 × 509 × 1.378; 22: 1.276 × 540 × 1.580; 26: 1.276 × 540 × 1.580 | Cooling-Katalog S. 71: Länge, Breite, Höhe; Zuordnung der vier Baugrößen auf sechs Leistungen nach Tabellenlage |
| `kuehl.dxAussen` | K | 8: 950 × 330 × 943; 10: 1.050 × 370 × 1.338; 15: 1.050 × 370 × 1.338; 20: 1.050 × 370 × 1.338; 25: 1.050 × 370 × 1.338; 4.5: 809 × 300 × 630 | Cooling-Katalog S. 49: Außengerät Breite, Tiefe, Höhe |
| `kuehl.tuerblatt` | K | 32 | Cooling-Katalog S. 22: Schale 1 mm mit 30 mm Füllung |
| `kuehl.tuerLicht` | K | 150 | Cooling-Katalog S. 22: lichte Breite = Gangbreite − 150 |
| `kuehl.tprofil` | K | 50 × 50 × 2 | Cooling-Katalog S. 24: Aluminium-T-Profil 50 × 50 × 2 |
| `kuehl.dachplatte` | K | 6 | Cooling-Katalog S. 24: Dachelement Polycarbonat 6 mm |
| `kuehl.fluegel` | K | 40 × 4 | Cooling-Katalog S. 24: Rahmen 40 × 40, Scheibe Polycarbonat 4 mm |
| `kuehl.led` | K | 1.197 × 297 × 50 | Cooling-Katalog S. 25: LED-Panel |

### Kabeltrassen über den Racks

| Kennung | Klasse | Maß (mm) | Beleg |
|---|---|---|---|
| `trasse.traeger` | F | 100 × 1,5 × 45 × 48 × 30 | Rack-Katalog S. 32: Höhe 100 und Blech 1,5 mm; Fußlänge, Schräge und Auflagebreite nach dem Katalogfoto (± 5) |
| `trasse.traegerLoch` | F | 170 × 45 | Katalogfoto S. 32: Kabelöffnungen im Systemträger (± 10) |
| `trasse.element` | K | 2.000 × 34 × 6 × 3 | Rack-Katalog S. 40: Trassenelemente 2 m lang mit vorgestanzten Schlitzen; Schlitz 34 × 6 und Stoßfuge 3 nach Foto |
| `trasse.breite` | K | 100 × 220 × 300 | Rack-Katalog S. 38 und 40: 30 × 30 bis 600 × 100, genannt sind 100, 220 und 300 |
| `trasse.wand` | A | 2,5 | Wanddicke der Kunststoffkanäle |
| `trasse.bogen` | A | 60 | Biegeradiusbegrenzung in Bögen, T-Stücken und Kreuzungen |
| `trasse.auslass` | A | 55 | Biegeradius der Seitenauslässe |

### Zutritt, Brandschutz und Monitoring

| Kennung | Klasse | Maß (mm) | Beleg |
|---|---|---|---|
| `sicher.elock` | K | 40 × 240 × 26 | Security-Katalog S. 12–14: 240 × 40 × 26 |
| `sicher.elock1150` | K | 36 × 170 × 18 | Security-Katalog S. 14: 170 × 36 × 18 |
| `sicher.einheiten` | K | hid: 135 × 33 × 107; funk2: 135 × 33 × 126; control: 140 × 33 × 123; locking: 135 × 33 × 235 | Security-Katalog S. 16/17: H 33, B 135/140, T 107/126/123/235 |
| `sicher.tastatur` | K | 64 × 113 × 12 | Security-Katalog S. 18: 113 × 64 × 12 |
| `sicher.titanus` | K | 482,6 × 43,6 × 300 | Security-Katalog S. 23: 482,6 × 43,6 × 300; nur 1 HE |
| `sicher.titanus2` | K | 482,6 × 88,1 × 670 | Security-Katalog S. 24: 2 HE mit Löschmittelbehälter, 482,6 × 88,1 × 670 |
| `sicher.rms` | K | 222: 139 × 33,1 × 79,4; 442: 179 × 33,1 × 79,4; 842: 440 × 44,45 × 79,4; 442lte: 206 × 33,1 × 79,4; 842lte: 440 × 44,45 × 79,4; ext: 110 × 40 × 68; di: 215 × 40 × 40 | Gesamtkatalog S. 126–128, Datenblätter 7808011 und 7808021 |
| `sicher.sensor` | K | 18 × 18 × 60 | Gesamtkatalog S. 128–132: 18 × 18 × 60 |
| `sicher.rauch` | K | 100 × 45 | Gesamtkatalog S. 132: Durchmesser 100, Höhe 45 |
| `sicher.ir` | K | 57 × 105 × 40 | Gesamtkatalog S. 133: 105 × 57 × 40 |

### OCP Rack (Open Rack V3)

| Kennung | Klasse | Maß (mm) | Beleg |
|---|---|---|---|
| `ocp.mass` | N | 600 × 2.286 × 1.068 | Open Rack Meta V3 Rev 1.3, 6.1.2 bis 6.1.4: Breite 600, Höhe 2.286 mit Rollen, Tiefe 1.068. Das Produktbild zeigt genau diesen Rahmen (nachgemessen 600 ± 10, Tiefe 1.077 ± 16) |
| `ocp.ou` | N | 48 | Open Rack V3 Base Specification Rev 1.0: 1 OpenU = 48 mm |
| `ocp.anzahl` | N | 44 | Open Rack Meta V3 Rev 1.3, 6.3: 44 OU oder 47 RU |
| `ocp.basis` | N | 97 | Open Rack Meta V3 Rev 1.3: Rackbasis 2.189 unter der Oberkante; davon 47 Füße und 50 Bodenrahmen (Aufteilung nach Produktbild ± 3) |
| `ocp.fuss` | F | 47 | Produktbild: Bodenfreiheit unter dem Bodenrahmen (± 3) |
| `ocp.ou1` | N | 3,91 | Open Rack Meta V3 Rev 1.3: Grenze OU 1/2 liegt 51,91 über der Rackbasis |
| `ocp.datum` | N | 208,94 | Open Rack Meta V3 Rev 1.3: Datum A (Rastkante der Einschübe) 208,94 hinter der Vorderfläche |
| `ocp.anschlag` | N | 789 | Open Rack Meta V3 Rev 1.3: hinterer Anschlag der Einschübe ab Datum A |
| `ocp.schieneP` | N | 802,6 | Open Rack Meta V3 Rev 1.3: Vorderkante der Stromschiene (Datum P) ab Datum A |
| `ocp.verteilerZ` | N | 800,5 | Open Rack Meta V3 Rev 1.3: Bezugsfläche der Manifolds ab Datum A |
| `ocp.verteilerX` | N | 238 | Open Rack Meta V3 Rev 1.3: Mitte der Manifolds neben der Rackmitte |
| `ocp.innen` | N | 543,4 | Open Rack Meta V3 Rev 1.3: lichte Weite zwischen den Innenprofilen (Rastflächen 540,4, Auflageschienen 539,4) |
| `ocp.auflage` | N | 539,4 × 20 × 2 × 2,41 | Open Rack V3 Base Specification Rev 1.0, 6.1.2: Auflageschiene lichte Weite, Breite, Dicke; Auflagefläche 25,12 − 22,71 = 2,41 über der OU-Grenze |
| `ocp.geraet` | N | b: 537; bis4: 3,3; bis7: 3,4; bis10: 3,5; tiefe: 787,5 | ORV3 IT Gear Design Guide Rev 02: Breite 537, Höhe n × 48 minus 3,3 / 3,4 / 3,5, Tiefe ab Datum A bis zum Anschlag |
| `ocp.pfosten` | N | 49,7 × 87,7 × 20 | Open Rack Meta V3 Rev 1.3, Querschnitt: Vorderpfosten 49,7 tief, Lasche bis 87,7, Außenlippe 20 |
| `ocp.feld` | N | 55 × 191,6 | Open Rack Meta V3 Rev 1.3, Querschnitt: seitliches Kabelfeld von 55 bis 191,6 |
| `ocp.blechV` | N | 191,6 × 430,3 | Open Rack Meta V3 Rev 1.3, Querschnitt: vorderes Seitenblech |
| `ocp.blechH` | N | 829 × 1.068 | Open Rack Meta V3 Rev 1.3, Querschnitt: hinteres Seitenblech |
| `ocp.hut` | N | 286 × 380 × 878 × 973 | Open Rack Meta V3 Rev 1.3, Querschnitt: Innenprofile mit OU-Lochung vorn und hinten (von, bis) |
| `ocp.lochOu` | N | 13,76 × 15,76 × 9 × 33 × 4,5 × 50 | Open Rack V3 Base Specification Rev 1.0, 6.1.2: Rechtecklöcher Breite, Höhe, Mitten 9 und 33 über der OU-Grenze, Rundloch 4,5; Spaltenabstand 50 nach der Zeichnung (± 2) |
| `ocp.lochVorn` | N | 57,91 × 107,91 × 158,96 × 236,91 × 437,91 × 536,91 × 762,91 × 1.077,91 × 1.107,91 × 1.422,91 × 1.747,91 × 2.077,91 × 2.127,91 | Open Rack Meta V3 Rev 1.3: M8-Gewinde an der Vorderseite |
| `ocp.lochHinten` | N | 57,91 × 107,91 × 158,95 × 242,91 × 542,91 × 842,91 × 1.035,91 × 1.083,91 × 1.131,91 × 1.342,91 × 1.642,91 × 1.995,9 × 2.077,91 × 2.127,91 | Open Rack Meta V3 Rev 1.3: M8-Gewinde an der Rückseite |
| `ocp.lochSeite` | N | m8: (310,02 × 948,92) × (38,38 × 88,38 × 2.097,43 × 2.147,43); klein: (278 × 388 × 873 × 983) × (93 × 593 × 1.093 × 1.593 × 2.093) | Open Rack Meta V3 Rev 1.3, Bild 7.5.3: Lochpaare der Seitenbleche (Tiefen, Höhen); kleine Löcher am Produktbild nachgemessen (± 3) |
| `ocp.schlitzA` | F | 2.150 × 1.932 × 1.733 × 1.446 × 1.011 × 820 × 728 × 597 × 484 × 256 | Produktbild: Gruppen aus vier senkrechten Schlitzen, 42 hoch, Oberkante über der Unterkante des Bodenrahmens (± 5) |
| `ocp.schlitzB` | F | 2.061 × 1.848 × 1.633 × 1.332 × 1.178 × 938 × 359 | Produktbild: Gruppen im Quadrat, 62 hoch, Oberkante über der Unterkante des Bodenrahmens (± 5) |
| `ocp.strebe` | N | 23 | Open Rack Meta V3 Rev 1.3, 6.2: Querstrebe in OU 18 bis 27, übliche Lage OU 23; ab 800 kg nötig |
| `ocp.dach` | N | rund: 64 × 78 × 210; eckig: 79,76 × 116,88 | Open Rack Meta V3 Rev 1.3, Bild 7.7.5.1: vorn zwei runde Öffnungen (Durchmesser, Tiefe, halber Abstand ± 4), hinten zwei Kabelausschnitte 79,76 × 116,88 |
| `ocp.kopf` | N | 70 | Open Rack Meta V3 Rev 1.3: Unterkante des vorderen Kopfträgers 2.119 über der Rackbasis |
| `ocp.blech` | A | 2 × 1,5 | Blechdicke von Rahmen und Kabelfeld |
| `ocp.schiene` | N | breite: 35; tiefe: 61,76; spalt: 20; steg: 6; isolator: 10,3; erde: 8,8 × 24 | Open Rack V3 Base Specification Rev 1.0, 6.3.1: Querschnitt der 48-V-Stromschiene |
| `ocp.shelf` | N | 537 × 46 × 788,7 × 728,2 | ORV3 Power Shelf Rev 1.0.1, 5.1: Breite, Höhe, Tiefe gesamt, Tiefe Gehäuse |
| `ocp.netzteil` | N | 73,5 × 40 × 525 | ORV3 Power Shelf Rev 1.0.1 und Netzteil-Datenblätter: Breite, Höhe, Tiefe des 3-kW-Netzteils |
| `ocp.traglast` | N | 1.400 | Open Rack Meta V3 Rev 1.3, 6.2: 1.400 kg ohne das Rack, mit Querstrebe. Freigabe für das OCP Rack von SCHÄFER ist nicht veröffentlicht |
| `ocp.gewicht` | A | 150 | Leergewicht: Datenblatt eines baugleichen ORV3-Racks 600 × 2.286 × 1.068 mm, 150 kg |
| `ocp.farbe` | F | 9.005 | Produktbild: schwarz |

### Edge, Sockelgestell und Filialschrank

| Kennung | Klasse | Maß (mm) | Beleg |
|---|---|---|---|
| `edge.mdcMass` | K | 800 × 2.200 × 1.200 | Bedienungsanleitung Edge Rack/Row (21.12.2023) S. 13–23: Rack 800 breit, 1.200 tief, 2.000 oder 2.200 hoch, SideCooler 300 breit; Typ 1–4 = 800, 1.600, 2.400, 3.500 |
| `edge.schienenGestell` | F | 464 × 440 × 165 | Mini DC 30, Produktfoto: Traggestell der Stromschiene, Breite, Tiefe, Höhe; Maßstab Rackbreite 800 und Schrankhöhe 2.200, ± 20 mm |
| `edge.schiene` | F | 56 × 95 | Mini DC 30, Produktfoto: Stromschiene Tiefe und Höhe, ± 15 mm |
| `edge.abgang` | F | 255 × 160 × 110 | Mini DC 30, Produktfoto: Einspeise- und Abgangskasten Breite, Höhe, Tiefe, ± 15 mm |
| `edge.abgangSchalter` | F | 75 × 60 | Mini DC 30, Produktfoto: rote Schalterplatte und Drehknopf, ± 6 mm |
| `edge.powerbox` | F | 5 | Mini DC 30, Produktfoto: Powerbox 148 px bei 88,5 px für 3 HE; bestätigt durch die freien Höheneinheiten der Produktseiten |
| `edge.powerboxT` | A | 300 | Einbautiefe der Powerbox ist nicht veröffentlicht |
| `edge.haube` | F | 325 × 335 × 100 | Micro DC 2, Produktfoto: Lüfterhaube in der Fronttür Breite, Höhe, Tiefe, ± 15 mm |
| `edge.haubeKlein` | F | 300 × 300 × 90 | Filialschrank auf Palette und Flyer 03.21: Lüfterhaube in der Fronttür, ± 15 mm |
| `edge.haubeLage` | F | 0,6 × 50 | Micro DC 2 und Filialschrank: Mitte der Haube bei 60 % der Türbreite, Unterkante 50 mm über der Türkante |
| `edge.fensterKurz` | F | 0,426 | Micro DC 2, Produktfoto: Unterkante des Fensters bei 42,6 % der Türhöhe |
| `edge.austrittRueck` | A | 250 × 250 | Micro DC 2: Austrittsgitter oben in der Rücktür, Größe und Abstand der Mitte von der Oberkante; Lage nicht veröffentlicht |
| `edge.usvStand` | A | 500 × 1.500 × 850 | Micro DC 50: USV als Standgerät neben dem Schrank, Außenmaß nicht veröffentlicht |
| `edge.filialAustritt` | F | 250 × 170 | Filialschrank, Flyer 03.21: Austrittsfilter je Seitenwandhälfte, Größe und Abstand der Mitte von der Oberkante |
| `edge.palette` | F | 135 × 50 × 110 | Filialschrank auf Palette, Produktfoto: Höhe, Überstand je Seite, Überstand vorn, ± 15 mm |
| `edge.rammschutz` | F | 70 × 140 × 20 | Filialschrank auf Palette, Produktfoto: Tiefe und Höhe des Rammschutzes, Überstand je Seite über die Palette, ± 10 mm |
| `edge.gestell` | K | 200 × 300 | Factsheet IS-1 Sockelgestell: Aufbauhöhen 200 und 300, bis 600 |
| `edge.gestellPfosten` | F | 62 × 2 | Flyer Sockelgestell 0244/06.26: gekantete Eckpfosten 60–65 mm breit; Blechdicke 2 ist angenommen |
| `edge.gestellRahmen` | F | 42 × 40 | Flyer Sockelgestell 0244/06.26: umlaufender Rahmen oben, Breite und Höhe, ± 5 mm |
| `edge.gestellKnoten` | F | 110 | Flyer Sockelgestell 0244/06.26: Schenkel der Knotenbleche in den Ecken, ± 10 mm |
| `edge.gestellSchraube` | F | 50 | Flyer Sockelgestell 0244/06.26: zwei Schrauben je Blende auf halber Höhe, Abstand vom Rand |
