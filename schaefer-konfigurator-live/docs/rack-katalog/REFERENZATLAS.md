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

Quellen: IT-Cooling (0112/03.24) S. 33–61 und die Bildauswertung in `archiv/SCHAEFER Rack-Konfigurator/research/B-kuehlung-edge.md` (Herstellerbilder `IT-Cooling-Enterprise`, `Back-Cooler`, `slot-in_cooler`).

| Gerät | Daten | Wie es aussieht | Umsetzung |
|---|---|---|---|
| SideCooler Enterprise/HPC/DX | B 300 mm, T 1.000/1.200, 1–6 EC-Ventilatoren, V-Wärmeübertrager, Touchpanel SCHÄFER Logic Interface | Rahmentür mit großem schmalem Sichtfenster, innen senkrechter Stapel quadratischer silbergrauer EC-Radialmodule, dahinter hellblauer Lamellen-Wärmeübertrager in V-Form (DX dunkel mit Kupferbögen), ausziehbare Steuerungsbox oben, Touch-Display außen oben | `sideCoolerUnit()` mit `GFX.ecModule()` (Trägerplatte, Einlaufdüse, Laufrad, Motor), Lamellen als Textur, Kupfer-Rohrbögen, Steuerungsbox; Wärmeübertrager bleiben im 300-mm-Gehäuse (vorher ragten sie seitlich heraus) |
| BackCooler 19/23/30 kW | Bautiefe 120 mm, ersetzt Rücktür, 180°, Gleichrichter mit Filter G3, wasserführende Drehgelenke, 2 Anschlüsse senkrecht übereinander (Achsabstand 50,5 mm, Ø 60 mm), Flexschläuche 1¼" | Schwarzer Rahmen, zwei sandfarbene Filtermatten oben/unten mit Mittelriegel | `backCooler()`: Faservlies-Textur, Drehgelenke Vorlauf/Rücklauf mit Farbring an der Scharnierseite oben, Flexschläuche, Scharniere, Bürstenleisten der Lufttrennung |
| Inside Ventilation-Unit | 403/503/603 × 1.702/1.902 × 153 mm, RAL 9005, 4 EC-Axialventilatoren, Luftstromsensor | Schwarze Platte, 4 runde Lüfter, mittig rot-gelber Hauptschalter und Display | Display ergänzt |
| Slot-InCooler 10 kW | 105 × 934–1.134 × 1.710 mm, 2 Module (Ventilatormodul + Elektrobox / Wärmeübertragermodul + Regelventil), 4 Ventilatoren im kalten Bereich, Kaltwasser 1", Kondensat ½" | Schlanke anthrazitfarbene Einheit zwischen 19"-Ebene und Seitenwand, oben Elektrobox mit Display, darunter 4 runde Ventilatoren, unten Kupferrohre | `slotInCooler()`: zwei Module mit Fuge, Lüfter im vorderen Modul, Elektrobox mit Display und LEDs, Mikrokanal-Lamellen, Kupferrohre mit Kugelhahn, Kondensat, Regelventil |

## Bilder neu erzeugen

Nach Änderungen an Modell, Licht oder Kamera: `SHOT_VERSION` in `rack/src/73-ui-shell.js` erhöhen, lokalen Server mit `RACK_OEFFENTLICH=1` starten und `node tools/rack/vorlagenbilder.mjs --url http://localhost:<Port>/rack` ausführen. Das Werkzeug rendert mit der echten Bühne in einem Headless-Chrome alle Vorlagen (Ansichten, Kartenbilder, Manifest) und die Optionsbilder je Baureihe und Farbe (`--teil vorlagen|optionen|alle`).

## Offen

- Zwei Optionsbilder bleiben im alten Stand: IS-1 „Fronttür Stahl“ und „Rücktür Glas“. Keine Komplettschrank-Bestellnummer hat diese Türen (es gibt sie nur als Einzeltür, S. 25), deshalb setzt die Machbarkeitsprüfung die Serientür und das Werkzeug überspringt sie.
- Die Kühlgeräte sind nach den Bildbeschreibungen der Recherche modelliert, nicht neben hochaufgelösten Herstellerfotos abgeglichen (der Katalog IT-Rack zeigt sie nur als Symbolbilder, S. 4). WallCooler unverändert.
- Langlochmaße der Sockelblenden (64 × 7 mm, Teilung 76 mm) sind aus den Katalogfotos abgeschätzt, nicht vermaßt.
