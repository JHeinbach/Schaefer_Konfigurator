# Maßregister

Erzeugt mit `npm run register` aus `werkzeug/bau/masse.js`. Nicht von Hand ändern.

Jedes Hauptmaß der 3D-Modelle steht hier genau einmal, mit Herkunft. 3D-Ansicht, STEP und DXF benutzen dieselben Werte. Wird ein Maß im Register geändert, ändern sich alle Modelle mit (`npm run produkte`).

| Klasse | Bedeutung | Anzahl | Für die Fertigung |
|---|---|---|---|
| K | Katalog oder Datenblatt | 94 | belegt |
| N | Norm | 17 | belegt |
| Z | aus Katalogzeichnung gemessen | 12 | mit der Fertigungszeichnung abgleichen |
| F | aus Produktfoto, ± 5 mm (IS-1 eingemessen, ± 1,5 mm) | 68 | **von der Konstruktion bestätigen lassen** |
| A | Annahme | 13 | **von der Konstruktion festlegen lassen** |
| O | nicht veröffentlicht | 2 | **Maß fehlt** |

Wichtig: Kataloge enthalten keine Fertigungszeichnungen. Biegeradien, Innenteile, Schweiß- und Schraubpunkte sind deshalb nicht belegt, solange sie hier nicht mit K oder N stehen. Eine Fertigung direkt aus diesen Daten ist erst nach Freigabe der 83 offenen Einträge sinnvoll. Außerdem stehen Maße einzelner Bauteile (z. B. Bohrungen an Zukaufteilen, Lage von Schrauben, Beschriftungen) direkt im Code der Bauteile unter `werkzeug/bau/`; auch sie sind nach Foto oder Annahme gesetzt und nicht fertigungsreif.

## Offene Einträge (83)

| Kennung | gebaut mit (mm) | Bemerkung |
|---|---|---|
| **nicht veröffentlicht** | | |
| `edge.ocpMass` | 800 × 2.200 × 1.200 | Außenmaß des OCP Racks ist nicht veröffentlicht; gebaut auf IS-1 Rahmen 800 × 2.200 × 1.200 |
| `edge.mdcMass` | 800 × 2.000 × 1.200 | Außenmaße der Micro und Mini DC sind nicht veröffentlicht; gebaut auf IS-1 800 × 2.000 × 1.200, Auswahl 2.200 möglich |
| **Annahme** | | |
| `is1.radius` | 1 | Innenradius des Rahmenprofils |
| `is1.glasRand` | 18 | Überdeckung der Scheibe hinter dem Türblech |
| `px.stufe` | 22 | Rücksprung des Rahmens für die innenliegenden Türen und Wände |
| `px.winkel` | 20 | Vorderschenkel des Lochwinkels; Grenze ist NB = 491 bei Breite 600 |
| `kuehl.spreiz` | 7 | halber Öffnungswinkel der V-förmigen Wärmeübertrager in Grad |
| `kuehl.backT` | 66 | BackCooler 3R: drei Rohrreihen zu 22 mm |
| `kuehl.manifoldP` | 44,45 | Abstand der Kupplungen: 1 HE |
| `kuehl.uqd` | 02: 18; 04: 22; 06: 27; 08: 33 | Außendurchmesser der UQD-Kupplungen |
| `trasse.wand` | 2,5 | Wanddicke der Kunststoffkanäle |
| `trasse.bogen` | 60 | Biegeradiusbegrenzung in Bögen, T-Stücken und Kreuzungen |
| `trasse.auslass` | 55 | Biegeradius der Seitenauslässe |
| `edge.busbar` | 62 × 26 | Querschnitt der 48-V-Stromschiene mit Abdeckung |
| `edge.gestellRohr` | 40 × 3 | Stützen und Riegel des Sockelgestells: Quadratrohr 40 × 3 |
| **aus Produktfoto, ± 5 mm (IS-1 eingemessen, ± 1,5 mm)** | | |
| `is1.rasterloch` | 13 × 11 | Foto eingemessen: Rechteckloch längs × quer, dazwischen Rundloch |
| `is1.rasterLinie` | 28 | Foto eingemessen: Mitte der Rasterlöcher ab Vorderkante des Rahmens |
| `is1.winkel` | lippe: 12; front: 26; seite: 42; versatz: 8; hinten: 14,5 | Lochwinkel: Front 26 und Tiefe 56,5 im Foto eingemessen; Aufteilung nach Katalogfoto S. 29 (± 2) |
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
| `is1.scharnierAchse` | 0,75 × 7 × 14 | Foto eingemessen: Achse 0,75 neben der Türkante und 7 vor der Türfläche, Rolle Ø 14 |
| `is1.scharnierB` | 30,5 | Foto eingemessen: Lappen ab Türkante |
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
| `nt.dachkante` | 28 | Höhe der Kante von Dach und Boden (± 2) |
| `nt.schlitz` | 4 × 30 × 9,5 × 18 | Lüftungsschlitze Seitenwand: Breite, Höhe, Teilung, Anzahl |
| `nt.rahmenS` | 22 | sichtbarer Rand des Korpus neben der Glastür |
| `nt.schlossX` | 22 | Schlossmitte bis Kante der Glastür |
| `nt.oval` | 80 × 190 | ovales Lochfeld hinten in der Seitenwand (Katalogfoto S. 62) |
| `nt.stellfuss` | 40 | Höhe der Stellfüße am Mini Rack |
| `pdu.teilung13` | 27,5 | Teilung C13 längs; folgt aus den Längen der Artikeltabelle (Power-Katalog S. 24–27) |
| `pdu.teilung19` | 33 | Teilung C19 längs; folgt aus der Artikeltabelle |
| `pdu.teilungS` | 45 | Teilung Schutzkontakt längs; Einsatz 45 × 45 |
| `ein.schlitzB` | 8 × 35 × 52 × 49,4 | Produktfoto Fachboden entzerrt (± 1): schräge Schlitze Breite, Länge, Teilung quer, Teilung tief |
| `ein.boden` | 51 × 182 × 107 × 17 | Produktfoto Bodenmodul entzerrt (± 4): Auflageleiste Breite, hinteres Bodenblech, Bürstenfeld, Abschlussleiste |
| `kuehl.venti` | 230 | Ventilatorplatte SideCooler: Kantenlänge |
| `kuehl.elektro` | 215 | Höhe der Elektronikeinheit SideCooler |
| `kuehl.tauscher` | 560 × 42 | Wärmeübertrager SideCooler: Tiefe bei Gehäusetiefe 1.000 und Dicke |
| `kuehl.fenster` | 92 × 235 | seitliche Ausblasfenster: Breite, Höhe |
| `kuehl.schlitz` | 70 | seitliche Ansaugöffnung hinten: Breite |
| `kuehl.backRand` | 62 | BackCooler: Rand um den Wärmeübertrager |
| `kuehl.slotLuft` | 190 | Ventilatordurchmesser Slot-InCooler |
| `trasse.traeger` | 100 × 1,5 × 45 × 48 × 30 | Rack-Katalog S. 32: Höhe 100 und Blech 1,5 mm; Fußlänge, Schräge und Auflagebreite nach dem Katalogfoto (± 5) |
| `trasse.traegerLoch` | 170 × 45 | Katalogfoto S. 32: Kabelöffnungen im Systemträger (± 10) |
| `edge.schiene` | 110 × 150 | Stromschienen und Abgangskästen auf dem Dach der Mini DC (Produktfoto) |
| `edge.palette` | 130 × 60 × 120 | Rammschutzpalette: Höhe, Breite und Höhe des Rammschutzes (Produktfoto) |

## Fehlende Angaben

- Artikelnummern sind nicht veröffentlicht für: SideCooler Enterprise, HPC und DX (Grundgeräte), InRack DLC, ProtectaCool Rack, OCP Rack, IS-1 Sockelgestell, Filialschrank, Micro DC, Mini DC, xFlex PDU (Nummer je nach Bestückung). Diese Zeilen stehen ohne Nummer in der Anfrage.
- Außenmaße sind nicht veröffentlicht für: OCP Rack, Micro DC, Mini DC, Filialschrank mit Rammschutzpalette. Sie sind auf den nachgewiesenen IS-1 Rahmen gebaut.
- Innere Belegung der Micro und Mini DC: Die freien Höheneinheiten stimmen mit der Produktseite überein, die Aufteilung auf USV, Verteiler und Batterien ist angenommen.
- Wärmeübertragerstation (Heat Exchanger, bis 300 kW): Die Website nennt keine Abmessungen und keine Bauform, deshalb gibt es dafür kein Modell.
- Freikühler: Die Produktseite gibt es nicht mehr, deshalb nicht aufgenommen.
- AirTube und AirDuct sind Sonderteile je Switch „auf Anfrage“ ohne Maße, deshalb nicht aufgenommen.
- IS-1 Rack: Zeichnungen und CAD-Daten der Konstruktion liegen nicht vor. Nicht im Foto zu sehen und deshalb angenommen: Teilung der Colocation-Türen außer bei H 2.200 dreifach, Lage der Scharniere bei H 1.200 und 1.800, Kabelkanäle und Luftschottung im Colocationrack, innere Biegeradien.
- IS-1 Rack auf Anfrage, nicht im Konfigurator: Breiten 300, 1.000 und 1.200 mm, Tiefe 1.400 mm, 34, 52 und 56 HE, Sonderfarben.
- IS-1 Rack, Höhe 1.800 mm: in der Nummernsystematik und bei den Seitenwänden geführt, eigene Türnummern stehen nicht im Katalog.
- OCP Rack: Lage und Lochung der 21-Zoll-Profile folgen dem Raster von Open Rack V3 (48 mm). Das genaue Lochbild von SCHÄFER ist nicht veröffentlicht.

## Widersprüche in den Unterlagen

- IS-1 mit Höhe 2.200 mm und Tiefe 1.200 mm: An einer Stelle stehen 43 HE, sonst 47 HE. Gebaut mit 47 HE.
- IS-1 mit Tiefe 600 mm: Ebenenabstand 347 mm und an anderer Stelle 547 mm. Gebaut mit 347 mm, weil nur das in den Rahmen passt.
- IS-1 Serverrack 2.000 × 900 mm: Die acht Katalognummern tragen an der Stelle der Höhe 21 statt 20. Übernommen wie gedruckt.
- IS-1 Sockelhöhe: Netzwerk- und Schutzschränke stehen im Katalog mit 100 mm Sockel in der Höhe (2.100 = 2.000 + 100). Im Konfigurator zählt die Rahmenhöhe, der Sockel ist ein eigenes Merkmal.
- Colocationrack: Seitenwand 1,5 mm und an anderer Stelle 0,75 mm.
- IS-1 Schutzschrank: Auf Seite 22 des Gesamtkatalogs stehen für dieselben Artikel IP20 und IP54.
- PX Rack, letzter Tabellenblock auf Seite 57 (600 × 2.000 mm, eine Ebene): Die Nummern gehören laut Aufbau zu Breite 800. Diese Zeilen stehen ohne Nummer.
- PX Rack, Seiten 55 und 59: Die Ebenenabstände passen nicht zu den genannten Schranktiefen.
- EasyNet PDU: Profilbreite 44 und 44,4 mm, Profiltiefe 44 und 47 mm.
- Kaltwassersätze Inverter: Die Tabelle nennt vier Baugrößen für sechs Leistungen. Die Zuordnung ist nach der Tabellenlage gewählt.
- Slot-InCooler: Die Tiefe ist nur als Bereich 934 bis 1.134 mm genannt, zugeordnet zu Racktiefe 1.000 und 1.200 mm.
- RMS 442: Breite 179 mm ohne und 206 mm mit LTE; der Katalog zeigt nur eine Zeichnung.
- Bei einzelnen Artikeln steht dieselbe Nummer an zwei Ausführungen. Übernommen ist die Nummer aus der Produkttabelle.

## Produkte (29, 863 verschiedene Artikelnummern)

| Produkt | Adresse | Merkmale | Regeln | Artikelnummern |
|---|---|---|---|---|
| BackCooler | `/backcooler` | 9 | 0 | 59 |
| e-lock Zutrittskontrolle | `/e-lock` | 7 | 0 | 15 |
| EasyNet Rack PDU | `/easynet-pdu` | 3 | 20 | 25 |
| Einhausung | `/einhausung` | 12 | 5 | 81 |
| Filialschrank | `/filialschrank` | 11 | 0 | 6 |
| Filterlüfter | `/filterluefter` | 2 | 0 | 4 |
| iFlex Rack PDU | `/iflex-pdu` | 8 | 16 | 56 |
| InRack DLC | `/inrack-dlc` | 4 | 1 | 8 |
| IS-1 Rack | `/is1` | 33 | 38 | 397 |
| IS-1 Sockelgestell | `/is1-sockelgestell` | 6 | 0 | keine veröffentlicht |
| Kaltwassersatz | `/kaltwassersatz` | 7 | 0 | 17 |
| Manifold | `/manifold` | 5 | 0 | 16 |
| Micro DC | `/micro-dc` | 7 | 0 | 10 |
| Mini DC | `/mini-dc` | 7 | 0 | 10 |
| Monitoring RMS | `/monitoring-rms` | 15 | 0 | 20 |
| NT Box | `/nt-box` | 7 | 6 | 40 |
| NT Mini Rack 18 HE | `/nt-mini-rack` | 4 | 0 | 6 |
| NT Box Slimline | `/nt-slimline` | 2 | 0 | 3 |
| OCP Rack | `/ocp-rack` | 14 | 3 | keine veröffentlicht |
| ProtectaCool Rack | `/protectacool` | 3 | 0 | keine veröffentlicht |
| PX Rack | `/px-rack` | 17 | 39 | 68 |
| Serverraum | `/serverraum` | 62 | 4 | 117 |
| SideCooler DX | `/sidecooler-dx` | 10 | 4 | keine veröffentlicht |
| SideCooler Enterprise | `/sidecooler-enterprise` | 16 | 1 | 2 |
| SideCooler HPC | `/sidecooler-hpc` | 7 | 0 | 2 |
| Slot-InCooler | `/slot-incooler` | 6 | 0 | 17 |
| TITANUS RACK·SENS | `/titanus` | 2 | 0 | 2 |
| xFlex Rack PDU | `/xflex-pdu` | 9 | 2 | keine veröffentlicht |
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
| `is1.winkel` | F | lippe: 12; front: 26; seite: 42; versatz: 8; hinten: 14,5 | Lochwinkel: Front 26 und Tiefe 56,5 im Foto eingemessen; Aufteilung nach Katalogfoto S. 29 (± 2) |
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
| `is1.glasRand` | A | 18 | Überdeckung der Scheibe hinter dem Türblech |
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
| `is1.scharnierAchse` | F | 0,75 × 7 × 14 | Foto eingemessen: Achse 0,75 neben der Türkante und 7 vor der Türfläche, Rolle Ø 14 |
| `is1.scharnierB` | F | 30,5 | Foto eingemessen: Lappen ab Türkante |
| `is1.schliessblech` | F | 40 × 28 | Foto eingemessen: Schließblech am Pfosten |
| `is1.wandVor` | K | 4,5 | Rack-Katalog S. 15: Seitenwand je 4,5 |
| `is1.wandBlech` | K | 0,75 | Gesamtkatalog S. 14: Seitenteile 0,75 |
| `is1.wandBlech54` | K | 1,5 | Gesamtkatalog S. 18/20: Seitenteile 1,50 bei IP54 und Colocation |
| `is1.wandTeilung` | K | 1.000 | Gesamtkatalog S. 18: Seitenwand ab Tiefe 1000 zweiteilig |
| `is1.wandRand` | F | 23,5 | Foto eingemessen: Seitenwand endet vorn und hinten 23,5 hinter dem Rahmen |
| `is1.wandSchraube` | F | 12 × 15,5 | Foto eingemessen: Schrauben ab Wandkante und ab Fuge; in der Höhe ± 875 und ± 250 ab Rahmenmitte |
| `is1.strebe` | F | 88 × 31 | Foto eingemessen: Mittelstrebe hinter der Fuge geteilter Seitenwände |
| `is1.dach` | K | 4,5 | Rack-Katalog S. 15: Dach 4,5, mit Schrauben 10,5 |
| `is1.dachBlech` | K | 1,5 | Rack-Katalog S. 14: Dach 1,50 |
| `is1.dachBuerste` | F | 56 × 98 × 34,5 × 155 × 22 | Katalogfotos S. 16 und 24 über die Lüfterteilung entzerrt (± 3): Trennfuge ab Hinterkante, Rand seitlich, Bürstenleiste von/bis ab Hinterkante, Halterbreite |
| `is1.dachLuefter` | F | 280,5 × 276 × 199,5 | Katalogfotos S. 16 und 24 entzerrt (± 1): Lüfterausbrüche in zwei Spalten, erste Reihe ab Hinterkante, Reihenabstand |
| `is1.dachAchteck` | F | 118 | Katalogfoto S. 24 entzerrt (± 2): achteckiger Lüfterausbruch |
| `is1.dachSeite` | F | 66 × 161 × 212 × 609 | Katalogfotos S. 16 und 24 entzerrt (± 3): seitlicher Kabelausbruch von/bis ab Seitenkante, von/bis ab Hinterkante (Breite 800) |
| `is1.dachRand` | F | 9 | Foto eingemessen: Dachkante reicht 9 unter die Oberkante des Rahmens |
| `is1.fuss` | F | 22 | Foto eingemessen; laut Katalog S. 15 mindestens 16, verstellbar |
| `is1.fussD` | K | 60 | Rack-Katalog S. 28: Nivellierfuß Ø 60, M12 |
| `is1.sockel` | K | 100 | Gesamtkatalog S. 14: Sockel H 100 |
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
| `px.scheibe` | K | 404 | Rack-Katalog S. 53: Scheibenbreite 404 |
| `px.blech` | K | 1,5 | Rack-Katalog S. 53 |
| `px.wand` | K | 0,75 | Rack-Katalog S. 52: Seitenwände und Türen innenliegend 0,75 |
| `px.loch` | K | 3,8 × 4,5 | Rack-Katalog S. 52: Rundlochung Rv 3,8 – 4,5 (64,7 %) |
| `px.vorn` | K | 115 | Rack-Katalog S. 52: Rahmenabstand vorne |
| `px.buerste` | K | 400 | Rack-Katalog S. 53: Bürstenfeld hinten 400 |
| `px.rahmen` | Z | 32 | Rack-Katalog S. 53: sichtbare Rahmenbreite vorne |
| `px.kopf` | Z | 32 | Rack-Katalog S. 53: Höhe der Kopf- und Bodenblende |
| `px.stufe` | A | 22 | Rücksprung des Rahmens für die innenliegenden Türen und Wände |
| `px.fuss` | K | 10 | Rack-Katalog S. 53: Höhe 2010 = 2000 + 10 Fuß |
| `px.glasRand` | Z | 66 | Datenblatt PX Netzwerkschrank S. 3: Scheibe bis Türkante (± 5) |
| `px.winkel` | A | 20 | Vorderschenkel des Lochwinkels; Grenze ist NB = 491 bei Breite 600 |
| `px.lueft` | Z | 110 × 10 | Rack-Katalog S. 53: quadratisches Lüfterfeld mit gerundeten Ecken |

### NT Wandgehäuse

| Kennung | Klasse | Maß (mm) | Beleg |
|---|---|---|---|
| `nt.breite` | K | 570 | Rack-Katalog S. 62 |
| `nt.hoehe` | K | 6: 350; 9: 475; 12: 625; 15: 750; 18: 875; 21: 1.025 | Rack-Katalog S. 62 und Montageanleitung |
| `nt.korpus` | K | 1,25 | Datenblatt NT Box: Korpus 1,25 |
| `nt.glas` | K | 4 | Datenblatt NT Box: Glastür 4 |
| `nt.wand` | K | 0,75 | Datenblatt NT Box: Seitenwand 0,75 |
| `nt.profil` | K | 1,5 | Datenblatt NT Box: 19-Zoll-Winkel 1,5 |
| `nt.bohrB` | K | 460 × 410 | Montageanleitung NT Box Bild 1: Bohrbild Breite |
| `nt.bohrH` | K | 6: 230; 9: 355; 12: 495; 15: 630; 18: 755; 21: 895 | Montageanleitung NT Box Bild 1: Bohrbild Höhe |
| `nt.nutzT` | K | 55 | Datenblatt NT Box: nutzbare Tiefe = Tiefe − 55 |
| `nt.buerste` | K | 400 × 35 | Rack-Katalog S. 63: Kabeleinführung |
| `nt.dachkante` | F | 28 | Höhe der Kante von Dach und Boden (± 2) |
| `nt.schlitz` | F | 4 × 30 × 9,5 × 18 | Lüftungsschlitze Seitenwand: Breite, Höhe, Teilung, Anzahl |
| `nt.rahmenS` | F | 22 | sichtbarer Rand des Korpus neben der Glastür |
| `nt.schlossX` | F | 22 | Schlossmitte bis Kante der Glastür |
| `nt.oval` | F | 80 × 190 | ovales Lochfeld hinten in der Seitenwand (Katalogfoto S. 62) |
| `nt.stellfuss` | F | 40 | Höhe der Stellfüße am Mini Rack |

### Steckdosenleisten

| Kennung | Klasse | Maß (mm) | Beleg |
|---|---|---|---|
| `pdu.iflex` | K | 65 × 52,6 | Power-Katalog S. 24: Profil 65 × 52,6 |
| `pdu.wand` | K | 1,5 | Power-Katalog S. 24: Aluminium 1,5 |
| `pdu.xflex` | K | 65 × 52,5 | Power-Katalog S. 14 |
| `pdu.easy` | K | 44,4 × 44 | Power-Katalog S. 28 |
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
| `ein.spiel` | N | 0,8 | EIA-310: Frontplattenhöhe = HE × 44,45 − 0,8 |
| `ein.schlitzB` | F | 8 × 35 × 52 × 49,4 | Produktfoto Fachboden entzerrt (± 1): schräge Schlitze Breite, Länge, Teilung quer, Teilung tief |
| `ein.boden` | F | 51 × 182 × 107 × 17 | Produktfoto Bodenmodul entzerrt (± 4): Auflageleiste Breite, hinteres Bodenblech, Bürstenfeld, Abschlussleiste |

### Kühlung

| Kennung | Klasse | Maß (mm) | Beleg |
|---|---|---|---|
| `kuehl.side` | K | 300 | Cooling-Katalog S. 41: SideCooler Breite 300 |
| `kuehl.modul` | Z | 280 | Produktfoto SideCooler: 5 bzw. 6 Ventilatormodule übereinander, Teilung gegen Höhe 2.000 gemessen (± 8) |
| `kuehl.venti` | F | 230 | Ventilatorplatte SideCooler: Kantenlänge |
| `kuehl.elektro` | F | 215 | Höhe der Elektronikeinheit SideCooler |
| `kuehl.tauscher` | F | 560 × 42 | Wärmeübertrager SideCooler: Tiefe bei Gehäusetiefe 1.000 und Dicke |
| `kuehl.spreiz` | A | 7 | halber Öffnungswinkel der V-förmigen Wärmeübertrager in Grad |
| `kuehl.fenster` | F | 92 × 235 | seitliche Ausblasfenster: Breite, Höhe |
| `kuehl.schlitz` | F | 70 | seitliche Ansaugöffnung hinten: Breite |
| `kuehl.wasser` | N | 42,4 | 1 1/4 Zoll: Rohr nach EN 10255 |
| `kuehl.wasser1` | N | 33,7 | 1 Zoll: Rohr nach EN 10255 |
| `kuehl.kondensat` | N | 21,3 | 1/2 Zoll: Rohr nach EN 10255 |
| `kuehl.back` | K | 120 | Cooling-Katalog S. 54 und Bedienungsanleitung BackCooler: Bautiefe 120 |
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
| `kuehl.manifoldP` | A | 44,45 | Abstand der Kupplungen: 1 HE |
| `kuehl.clamp` | K | 42,2 × 50,5 | Cooling-Katalog S. 63: Tri Clamp 42,2/50,5 |
| `kuehl.dlc` | K | 442 × 268 × 1.002 | Bedienungsanleitung InRack DLC S. 14: B 442, H 268, T 1.002 |
| `kuehl.dlcStandard` | K | (66 × 44) × (-66 × 44) × (53 × 109) × (-53 × 109) | Bedienungsanleitung InRack DLC S. 16: Anschlüsse Standard (132 und 106 Abstand, Höhen 44 und 109) |
| `kuehl.dlcExtreme` | K | (163 × 55,58) × (-163 × 55,58) × (-170 × 153) × (-170 × 226) | Bedienungsanleitung InRack DLC S. 16: Anschlüsse Extreme (192 und 185 ab Rahmen, Höhen 55,58 / 153 / 226) |
| `kuehl.dlcVorn` | K | 162,5 | Bedienungsanleitung InRack DLC S. 16: 19-Zoll-Ebene 162,5 hinter der Vorderkante |
| `kuehl.filter` | K | klein: 148 × 148 × 64,5; gross: 250 × 250 × 126 | Produktdatenblatt Filterlüfter (2019) |
| `kuehl.uqd` | A | 02: 18; 04: 22; 06: 27; 08: 33 | Außendurchmesser der UQD-Kupplungen |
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
| `sicher.titanus` | K | 482,6 × 43,6 × 300 | Security-Katalog S. 23: 482,6 × 43,6 × 300; zwei HE mit gleicher Tiefe angenommen |
| `sicher.rms` | K | 222: 139 × 33,1 × 79,4; 442: 179 × 33,1 × 79,4; 842: 440 × 44,45 × 79,4; 442lte: 206 × 33,1 × 79,4; 842lte: 440 × 44,45 × 79,4; ext: 110 × 40 × 68; di: 215 × 40 × 40 | Gesamtkatalog S. 126–128, Datenblätter 7808011 und 7808021 |
| `sicher.sensor` | K | 18 × 18 × 60 | Gesamtkatalog S. 128–132: 18 × 18 × 60 |
| `sicher.rauch` | K | 100 × 45 | Gesamtkatalog S. 132: Durchmesser 100, Höhe 45 |
| `sicher.ir` | K | 57 × 105 × 40 | Gesamtkatalog S. 133: 105 × 57 × 40 |

### Edge, OCP, Sockelgestell und Filialschrank

| Kennung | Klasse | Maß (mm) | Beleg |
|---|---|---|---|
| `edge.ou` | N | 48 | Open Rack V3: 1 OpenU = 48 mm |
| `edge.itB` | N | 537 | Open Rack V3: Gerätebreite 537 mm |
| `edge.oeffnung21` | N | 538 | Open Rack V3: lichte Breite 538 mm |
| `edge.ocpMass` | O | 800 × 2.200 × 1.200 | Außenmaß des OCP Racks ist nicht veröffentlicht; gebaut auf IS-1 Rahmen 800 × 2.200 × 1.200 |
| `edge.busbar` | A | 62 × 26 | Querschnitt der 48-V-Stromschiene mit Abdeckung |
| `edge.mdcMass` | O | 800 × 2.000 × 1.200 | Außenmaße der Micro und Mini DC sind nicht veröffentlicht; gebaut auf IS-1 800 × 2.000 × 1.200, Auswahl 2.200 möglich |
| `edge.schiene` | F | 110 × 150 | Stromschienen und Abgangskästen auf dem Dach der Mini DC (Produktfoto) |
| `edge.palette` | F | 130 × 60 × 120 | Rammschutzpalette: Höhe, Breite und Höhe des Rammschutzes (Produktfoto) |
| `edge.gestell` | K | 200 × 300 | Factsheet IS-1 Sockelgestell: Aufbauhöhen 200 und 300, bis 600 |
| `edge.gestellRohr` | A | 40 × 3 | Stützen und Riegel des Sockelgestells: Quadratrohr 40 × 3 |
