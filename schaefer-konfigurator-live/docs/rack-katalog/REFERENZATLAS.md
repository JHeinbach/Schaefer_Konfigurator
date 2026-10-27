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

## Bilder neu erzeugen

Nach Änderungen an Modell, Licht oder Kamera: `SHOT_VERSION` in `rack/src/73-ui-shell.js` erhöhen, lokalen Server mit `RACK_OEFFENTLICH=1` starten und `node tools/rack/vorlagenbilder.mjs --url http://localhost:<Port>/rack` ausführen. Das Werkzeug rendert alle Vorlagen mit der echten Bühne in einem Headless-Chrome und schreibt Ansichten, Kartenbilder und Manifest.

## Offen

- Optionsbilder (`rack/assets/options/`) zeigen noch den alten Stand. Sie entstanden mit dem Pathtracer-Werkzeug des Archivs und werden von `vorlagenbilder.mjs` nicht erzeugt.
- SideCooler, BackCooler, Slot-InCooler und WallCooler sind gegen die Recherchenotizen modelliert, aber nicht gegen Herstellerfotos in hoher Auflösung geprüft (der Katalog IT-Rack enthält sie nur als Symbolbilder, S. 4).
- Langlochmaße der Sockelblenden (64 × 7 mm, Teilung 76 mm) sind aus den Katalogfotos abgeschätzt, nicht vermaßt.
