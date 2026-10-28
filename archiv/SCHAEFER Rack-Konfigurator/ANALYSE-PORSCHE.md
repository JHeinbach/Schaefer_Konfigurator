# Analyse: Porsche Car Configurator → SCHÄFER Rack-Konfigurator

Grundlage ist configurator.porsche.com (de-DE, 911 Carrera), am 30.09.2026 live geprüft. Untersucht wurden:
- Seitenaufbau
- Netzwerkanfragen
- Option-Detailseiten (`/option/<code>`)
- Machbarkeitsprüfung (`/feasibility-notification`)
- Zusammenfassung

## Technik: warum der eigene Rechner kaum Last hat
- **Kein WebGL im Browser.** Die Seite enthält keinen einzigen `<canvas>`.
- **Galeriebilder** sind fertige Bilder vom Porsche-Renderdienst `prs.porsche.com/iod/image/DE/<Modell>/…`. „iod“ steht für „image on demand“; die Konfiguration steckt komprimiert im URL.
- **360°-Ansicht** ist ein Videostream aus der Cloud. Das `<video>` hat ein `MediaStream`-`srcObject` mit einer „remote video“-Spur (WebRTC, Pixel-Streaming). Der Browser dekodiert nur Video.

**Übertragung auf den Rack-Konfigurator:**
- Kein Pathtracing im Browser.
- Vorlagen liefern ihre fotorealistischen Bilder fertig mit (`assets/views`, per Pathtracing mit `tools/generate-assets.js` erzeugt).
- Eigene Konfigurationen erhalten je Ansicht einmalig ein geglättetes Echtzeitbild: nur im Leerlauf, eine Ansicht nach der anderen.
- Die Live-3D-Bühne rechnet nur im 3D-Modus, begrenzt auf 60 Bilder/s und Pixeldichte 1,5, und steht still, sobald das Bild ruht. Im Galerie-Modus und in verdeckten Tabs rechnet sie überhaupt nicht.
- Das Porsche-Äquivalent (Server-Rendering bzw. Pixel-Streaming) ist als Ausbaustufe vorgesehen. Die Bild-URLs sind bereits über den Konfigurationsschlüssel adressierbar.

## Seitenaufbau

| # | Porsche | Umsetzung für Serverschränke |
|---|---|---|
| 1 | Globale Kopfzeile (Menü · Logo mittig · Symbole), scrollt weg | Menü (Modell, Empfehlungen, Prüfbericht, Stückliste, Projekte, Produktwelt, Beratung) · SCHÄFER-Logo mittig · Produktwelt, Projekte |
| 2 | Haftende Konfigurationsleiste: ← · Speichern · Porsche Code erstellen · Rate · Gesamtpreis · Zusammenfassung · Unverbindlich anfragen · Suche (erscheint beim Scrollen) | ← Modell wechseln · Speichern (Status) · Konfigurationscode erstellen · Rückgängig/Wiederholen · Richtpreis · Zusammenfassung · Unverbindlich anfragen (SCHÄFER-Blau) · Such-Knopf, sobald das Suchfeld aus dem Blick ist |
| 3 | Bühne links (ca. ⅔ Breite) haftet, abgerundet; Pille „Szene anpassen · Vergleichen · 360°-Ansicht · Download · Vollbild“; Bildleiste mit Pfeil | Gleich: Galerie mit 11 Ansichten, Pille „Szene anpassen · Vergleichen · 3D-Ansicht · Export · Vollbild“, Bildleiste mit Pfeilen |
| 4 | Die Bühne wechselt beim Scrollen zur passenden Ansicht (Räder → Radansicht, Innenraum → Cockpit) | Scroll-Spy: Maße → Perspektive, Türen → Front, Aufstellung → Sockel, Klima → Dach, Strom → Rückseite offen, Sicherheit → Griff, Bestückung → Innenraum |
| 5 | 360° öffnet unscharf mit „Klicken und ziehen Sie zum Ändern der Ansicht“ | 3D-Ansicht öffnet über dem unscharfen Standbild mit demselben Hinweis |
| 6 | Rechte Spalte: Modellname + graues Etikett (Modelljahr), Link „Technische Daten und Serienausstattung“, Empfehlungskarte, Schalter „Preise als mtl. Raten“, Ausstattungssuche | Name + Etikett (Standard/Express/Individuell), gleicher Link, Prüfstatus und Lieferzeit, Empfehlungskarte, Schalter „Preise inkl. MwSt. anzeigen“, Ausstattungssuche |
| 7 | Kategorien als weiße Karten mit Schatten, alle geöffnet, einzeln einklappbar; darin Untergruppen mit Titel, gewähltem Wert und Anzahl-Badge | Modell · Maße & Farbe · Türen & Dach · Aufstellung · Klimatisierung · Stromverteilung · Sicherheit & Monitoring · Bestückung · Zubehör – gleich aufgebaut |
| 8 | Optionskarten zweispaltig: Bild, (i) oben links auf dem Bild, Name, Preis, Auswahlfeld unten links; ausgewählt = dunkler Rahmen | Gleich, mit fotorealistischen Optionsbildern; nicht passende Optionen leicht ausgegraut, aber anklickbar |
| 9 | Farben als quadratische Felder, vier je Zeile | RAL-Farbfelder quadratisch mit Glanzverlauf |
| 10 | Listenzeilen: Kästchen · Name · (i) · Preis | Gleich (PDU, Monitoring, Brandschutz, Seitenwände …) |
| 11 | (i) öffnet ein Blatt von unten: große Bildergalerie links, Preis, Titel, Beschreibung, „Zur Auswahl hinzufügen“ rechts | Gleich: Optionsbild und passende Galerieansichten, Beschreibung, technische Daten, Machbarkeit, „Zur Auswahl hinzufügen“ |
| 12 | Machbarkeit: Flyout rechts „Ihre Konfiguration wird angepasst.“ mit Ihre Auswahl · Erforderliche Auswahl (Alternativen) · Neu hinzugefügt · Entfernt, jeweils mit Preis; Fuß mit „Änderungen übernehmen“, „Auswahl verwerfen“, Preisänderung | Gleich. Die Alternativen werden über das Regelwerk berechnet (z. B. Kaltgang → 2, 3 oder 4 Schränke je Reihe mit Preis) |
| 13 | Zusammenfassung über die volle Breite: links Bild mit großem Modellschriftzug („Ihr Traum wird Realität“) und „Ihre gewählten Ausstattungen“ (Gruppe, Anzahl, Bild, Name, (i), Code, Preis, Ändern); rechts haftend Preise und Aktionen | Gleich: freigestellter Schrank vor großem „IS-1“/„PX“/„NT“, Ausstattung mit Artikelnummer und „Ändern“, rechts Gesamtpreis, Schrank/Ausstattung, Anfrage, Speichern, Code, PDF, Stückliste, Projekte |
