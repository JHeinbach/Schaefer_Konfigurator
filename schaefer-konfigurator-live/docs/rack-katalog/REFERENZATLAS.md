# Referenzatlas Rack-Konfigurator: Katalog → 3D-Modell

Stand 27.10.2026. Grundlage ist der Katalog **IT-Rack** von SCHÄFER IT-Systems (`IT_Rack_D.pdf`, Dr.-Nr. 0109/05.24, 92 Seiten). Alle 140 Produktfotos wurden einzeln gesichtet. Für Kühlung, Einhausung und Strom ergänzen die Recherchenotizen in `archiv/SCHAEFER Rack-Konfigurator/research/` (Kataloge IT-Cooling 0112/03.24 und IT-Power 0106/04.24, Datenblätter iQdata Cold Section 02.12.2020).

Bestellnummern: Jede Komplettschrank-Nummer des Katalogs steht in `schrank-bestellnummern.json` und wird von `tests/rack-katalog.test.mjs` in beide Richtungen geprüft. Dabei gilt: Jede Konfiguration ergibt eine Katalognummer, und jede Katalognummer ist konfigurierbar.

## Befund aus dem Katalogabgleich

| Fund | Seite | Bewertung |
|---|---|---|
| PX Netzwerkschrank mit Rückwand 600 × 2.000 × 600/800 mm, 2 Lochwinkel: gedruckt **B75 82006 172 1** / **B75 82008 172 1** | 57 | Druckfehler. Die Zeilen wiederholen die Nummern der 800 mm breiten Schränke darunter. Nach der Nomenklatur (S. 15) gehören B75620061721 / B75620081721 dazu; der Konfigurator erzeugt diese. **Mit SCHÄFER klären.** |

## Bauteile

| Bauteil | Katalog (Seite, Bild) | Wie es aussieht | Umsetzung im Modell |
|---|---|---|---|
| Schwenkhebelgriff EK333 / Profilhalbzylinder | S. 13, 20, 25 | Langrund (vollständig gerundete Enden), matte schwarze Schale, glänzender Hebel, Emblem und Schriftzug hellgrau oben, Schließzylinder **unten** | `32-rack.js handleFor()` (Langrund-Extrusion, Zylinder unten) |
| iQdata e-lock Wireless/Wired/Stand-Alone | S. 44: 240 × 40 × 26 mm, Polyamid/Zinkdruckguss schwarz, Hebel Weißaluminium | | `handleFor()` (bestand, maßgleich) |
| Sockel H 100/H 200 passiv belüftet | S. 16, 27 | Sockelecken in **Schrankfarbe**, je Sichtseite verschraubt; Blenden mit versetzten Langlochreihen (H 100: 5 Reihen); Stellfüße unter den Ecken sichtbar | `baseParts()` Sockelzweig (neu) |
| Stellfuß 504000150 | S. 28: Teller Ø 60 mm, M12 × 25, verzinkt, PA-Schutzkappe | | `30-gfx.js levelFoot()` (Ø 60 statt 48) |
| Lenkrollen 506790300 | S. 28: Bodenfreiheit 100 mm, 300 kg je Rack | **Doppelrolle** schwarz mit grauer Nabe, Gehäuse und Feststellhebel verzinkt | `30-gfx.js castor()` (Doppelrolle, verzinkter Feststeller statt rotem Pedal) |
| Filterlüfter 7680000/7680500, Austrittsfilter | S. 28, 81: 148 × 148 bzw. 250 × 250 mm, RAL 7035 | Quadratischer Rahmen, **durchgehende** waagrechte Lamellen | `filterFans()` (Lamellen durchgehend, Rahmen umlaufend) |
| Fronttür passiv belüftet | S. 18–21: Wabenlochung SW 6–6,7, 81 % frei, Blech 1,5 mm | Aus der Entfernung graue/dunkle Gitterfläche, Inneres gedämpft sichtbar | `30-gfx.js perfPanel()` Fernansicht (Durchlass 0,3 statt 0,42) |
| Pulverbeschichtung RAL 9005 | S. 1, 19–22 | Feinstruktur, im Foto dunkelgrau aufgehellt mit sichtbaren Kanten | `30-gfx.js RAL` (#16171A, Rauheit 0,5) |
| Dach 2-teilig mit Bürstenleiste, Seitenwände geteilt ab 1.800 × 1.000 | S. 16, 24, 26 | | bestand |
| iFlex Rack PDU | IT-Power S. 20–21, Datenblatt | Schwarz eloxiertes Profil 65 × 52,6 mm, **Endkappen Alu natur**, helle Gravurrahmen je Sicherungsgruppe | `pduVertical()` (Endkappen, Gravurfarbe) |

## Gangeinhausung iQdata Cold Section

Quellen: IT-Cooling S. 14–27, Datenblätter Schiebetür 1-/2-teilig, Dacherhöhung (Stand 02.12.2020), Referenzbild Katalog IT-Rack S. 9.

| Element | Daten | Umsetzung (`containment()`) |
|---|---|---|
| Gangdach | PC-Platte 6 mm, B1, leicht bläulich-transparent; Teilung = Rackbreite | Platten je Schrankbreite, 2 Vorreiber je Element |
| Tragprofile | Alu-T 50 × 50 × 2 an jeder Fuge, Alu-L 50 × 50 × 2 als Auflage | T-Profile als Extrusion, L-Winkel entlang beider Reihen |
| LED-Beleuchtung | 1.197 × 297 × 50 mm, ersetzt ein Dachelement B 300, nur GB 1.200/1.800 | als 300-mm-Element in der mittleren Bucht (früher quer und zu breit) |
| Schiebetür 2-flügelig | Türblatt 1 mm Stahl + 30 mm Hartschaum, Fenster ESG 3 mm, Muschelgriffe beidseitig, lichte Breite ≈ GB − 150, lichte Höhe 2.000 mm | Rahmentür mit großem Sichtfenster (vorher verdeckte ein massives Türblatt das Glas), Muschelgriffe innen und außen, Bodenbürste, Laufrollen |
| Schienenträger / Blende | Stahl 3 mm, Blende über der Laufschiene | Blende über die volle Schiebebreite, Schattenfuge |
| Flügeltür | Alu-Rahmen 40 × 40, Fenster PC 4 mm, Bügelgriffe | Rahmentür mit PC-Fenster |
| Gangschild „KALTGANG“ | nicht im Referenzbild | entfernt |

## Kühlgeräte

Quellen: **Katalog IT-Cooling** (`IT_Cooling_DE.pdf`, 76 S.; SideCooler Enterprise S. 36–43, HPC S. 44–45, DX S. 46–51, BackCooler S. 52–55, IVU S. 56–57, Slot-InCooler S. 32–35, Einhausung S. 18–27), **Bedienungsanleitung Sidecooler cw** (Stand 09.09.2022, Übersicht und Abmessungen S. 18–21), Quickstart-Guide Sidecooler cw (04.07.2017), Datenblatt Sidecooler cw mit vergrößertem Wärmeübertrager (06/2019), Recherchenotizen `archiv/SCHAEFER Rack-Konfigurator/research/B-kuehlung-edge.md` und – maßgeblich für das Aussehen – die Herstellerfotos auf schaefer-it-systems.de (am 27.10.2026 gesichtet): `IT-Cooling-Enterprise_743x565px.jpg`, `slot-in_cooler_743x565.jpg`, `Back-Cooler.jpg`, `wallcooler_743x565.jpg` unter `/fileadmin/Redakteur/IT/Bilder/Angebot/Cooling/`. Wo Notiz und Foto sich widersprechen, gilt das Foto.

| Gerät | Daten | Laut Herstellerfoto | Umsetzung |
|---|---|---|---|
| SideCooler Enterprise/HPC/DX | B 300 mm, T 1.000/1.200, 1–6 EC-Ventilatoren, Touchpanel | Schwarzer Rahmen mit 25-mm-Raster, **geschlossene Stahltür** mit Innenblech (nicht Glas, wie die Notiz sagte). Innen hellgraues Chassis mit senkrecht gestapelten EC-Modulen: hellgraue Platte mit 4 nierenförmigen Durchbrüchen um den Radiallüfter, silberne Motornabe mit Kabel. Oben hellgraue Steuerbox mit Lüftungsschlitzen und Buchsen, zur Rackseite flacher hellblauer Gitter-Wärmetauscher im Rahmen, unten leerer Anschlussraum | `sideCoolerUnit()` neu, `GFX.ecModule()` mit Nieren-Durchbrüchen, `GFX.gridCoilTex()` |
| BackCooler 19/23/30 kW | Bautiefe 120 mm, 180°, Filter G3, Drehgelenke 50,5 mm | Schmaler schwarzer Rahmen, zwei sandfarbene, **fein gesprenkelte** Filtermatten, dünne **silberne** Mittelleiste | Rahmen 40/50 mm, Edelstahl-Mittelriegel, gesprenkelte Textur, Drehgelenke und Flexschläuche |
| Slot-InCooler 10 kW | 105 × 934–1.134 × 1.710 mm, 2 Module, 4 Ventilatoren, 1" / ½" | Lange Seite zur 19"-Ebene **verzinkt blank** (nicht anthrazit). Vorne schwarze Säule mit hellgrauer Elektrobox (rot-gelber Hauptschalter, Display) und Anschlusskasten, hinten schwarze Säule mit 4 vorstehenden runden Lüftern, unten Kupferrohre mit Messingverschraubungen | `slotInCooler()` neu |
| WallCooler 4 kW | B 300, Racktiefe | Schwarzer Schrank in Racktiefe auf **verzinktem Untergestell** aus Vierkantrohr, geschlossene Tür mit kleinem Anzeigefeld oben, Griff direkt neben dem Rackgriff, **keine Lüftungsgitter** vorne | `wallCooler()` neu (Gitter entfernt, Gestell verzinkt, Tiefe = Racktiefe bis 1.000) |
| Inside Ventilation-Unit | 403/503/603 × 1.702/1.902 × 153 mm | Schwarze Platte, 4 runde Lüfter, rot-gelber Hauptschalter, Display | Display ergänzt |

### Maße SideCooler laut Bedienungsanleitung (S. 18–21)

| Maß | Wert | Umsetzung |
|---|---|---|
| Rahmenbreite B / Gesamtbreite | 297 mm / + 4,5 je Seitenwand | Gehäuse 297 mm |
| Stellfußabstand Y × TS | 234,5 × 934,5 / 1.134,5 / 1.334,5 mm (T 1.000/1.200/1.400) | Fuß-Randabstand 31,25 mm |
| Wärmeübertrager | 2 Stück, V-förmig von den hinteren Ecken zum Lüfterschacht, mit Spritzschutz | zwei schräg gestellte Lamellenpakete mit Rahmen, Spritzschutz und Kupferbögen |
| Rohrbaugruppe | innenliegend zwischen den Wärmeübertragern, Regelventil | Kupferrohre 1¼" mit Farbringen, Ventil Messing, Stellantrieb orange |
| Kaltwasseranschluss | von unten (optional oben); Bodenöffnung Ø 35 bei 656,1 mm ab Front; oben 2 Anschlüsse im Abstand 150 mm, 761 mm ab Front (T 1.200) | Anschluss von unten an 656,1 mm |
| Kondensatanschluss | Ø 16,5 mm außen | Ablaufstutzen Ø 16,5 |
| Ventilatoren | bis 5 (Bauhöhe 2.000) bzw. 6 (2.200), nachrüstbar | Anzahl je Modell (Enterprise 30 kW: 5, 40 kW: 6) |
| Gewicht | 145–182 kg je nach Tiefe/Höhe/Lüftern | in der Stückliste nicht verwendet |

Der Katalog zeigt zwei Gehäusestände: früher Alu-Rahmen mit perforierter, blau hinterlegter Tür (S. 38, Manual S. 18), aktuell schwarzer Rahmen mit geschlossener Tür (S. 42, Website). Modelliert ist der aktuelle Stand.

### Inside Ventilation-Unit (Katalog S. 56–57)
Schmale schwarze Säule, **4 EC-Axialventilatoren in einer Reihe übereinander** in quadratischen Gitterrahmen, Bedienfeld mit rot-gelbem Hauptschalter zwischen Lüfter 2 und 3. Maße 403/503/603 × 1.702/1.902 × 153 mm. Vorher waren 2 × 2 kleine Lüfter modelliert.

## Systemzubehör als Geometrie

Alle Maße laut Katalog IT-Rack, sonst als „Foto“ gekennzeichnet (`accessories3D()` in `32-rack.js`).

| Teil | Seite | Maße / Aufbau |
|---|---|---|
| Universalschottset | 30 | Schottblenden vertikal 1,5 mm in Schrankfarbe, Schottung oben mit Bürstenleiste, bei B ≥ 700 je Seite 4 Ausbrüche 2 HE mit SnapIn-Blindblende |
| Kabelmanager vertikal | 33 | Kanal 90 × 112 mm, 1,25 mm, Kabelfinger 5-fach 1 HE × 78 mm (PC+ABS schwarz), seitliche Durchführungen, 2 Deckel; nur B 700 (links) / 800 (beidseitig) |
| Kabelführungssprossen | 36 | Montagewinkel 1,25 mm verzinkt, abgerundete L-Finger je HE |
| Tiefentraverse / Quertraverse | 33 | U-Kanal innen 60 × 67 mm, 1,0 mm, Einschubtiefe 547–747 mm |
| Potentialausgleichsschiene | 82 | Kupfer 10 × 5 mm, L 440/597/1.880, 2 bzw. 3 Schienenträger, 5 Klemmen |
| C-Profilschienen | 31 | 1,5 mm verzinkt; Profil 36 × 18 mm mit Endplatte und Langlöchern (Foto) |
| Systemstreben 75 mm | 31 | 75 mm breit, 1,5 mm verzinkt, Rund- und Quadratlochung im 25-mm-Raster |
| Systemprofil vertikal | 31 | 2,0 mm verzinkt, 25-mm-Lochraster |
| Kabelrinne vertikal | 32 | B 100/150/200, 1,5 mm, Quadratlochung 9,5 / 12 × 12, Rundlochung 6,5, Kabelfinger; Tiefe 60 mm (Foto) |
| Trennwand | 26 | 1,0 mm verzinkt, oben und unten je 6 Knock-outs Ø 26, 2 × Ø 7 |
| Erdungsset | 29 | Leitungen H07V-K 6 mm² grün-gelb, Seitenwände/Dach zum Gestell |
| Stellfüße | 15, 28 | Teller Ø 60, M12 × 25; **Abstand E/H laut Maßtabelle** (B 600: 534,5 mm; vorher 3 mm zu eng) |

## Bilder neu erzeugen

Nach Änderungen an Modell, Licht oder Kamera: `SHOT_VERSION` in `rack/src/73-ui-shell.js` erhöhen, lokalen Server mit `RACK_OEFFENTLICH=1` starten und `node tools/rack/vorlagenbilder.mjs --url http://localhost:<Port>/rack` ausführen. Das Werkzeug rendert mit der echten Bühne in einem Headless-Chrome alle Vorlagen (Ansichten, Kartenbilder, Manifest) und die Optionsbilder je Baureihe und Farbe (`--teil vorlagen|optionen|alle`).

## Offen

- Zwei Optionsbilder bleiben im alten Stand: IS-1 „Fronttür Stahl“ und „Rücktür Glas“. Keine Komplettschrank-Bestellnummer hat diese Türen (es gibt sie nur als Einzeltür, S. 25), deshalb setzt die Machbarkeitsprüfung die Serientür und das Werkzeug überspringt sie.
- Maßzeichnungen mit Bemaßung gibt es nur für den SideCooler cw (Manual). Slot-InCooler, BackCooler, IVU und WallCooler sind nach Hauptmaßen aus den Technischen Daten und nach Katalogfotos aufgebaut; Kleinteile (Buchsen, Tastenfeld) sind daraus abgeschätzt.
- Langlochmaße der Sockelblenden (64 × 7 mm, Teilung 76 mm) sind aus den Katalogfotos abgeschätzt, nicht vermaßt.
