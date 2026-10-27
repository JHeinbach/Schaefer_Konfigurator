# SCHÄFER IT-Systems – Rack-Konfigurator 3D (Version 2)

Webbasierter 3D-Konfigurator für das Sortiment von SCHÄFER IT-Systems: sechs Grundmodelle – Serverrack IS-1, Netzwerkrack IS-1, Colocation-Rack IS-1, Schutzschrank IS-1 IP54, PX Rack, NT Box (vormontiert, Flat-Pack, 3-teilig, Mini Rack, Slimline) – sowie Kühlung, Einhausung, Stromverteilung, Monitoring, Zutritt und Zubehör.

**Faktenbasis:** Wählbar sind ausschließlich Komplettschränke aus den Bestelltabellen des Katalogs IT-Rack (Dr.-Nr. 0109/05.24) und Artikel, die auf schaefer-it-systems.de oder im SCHÄFER Shop geführt werden; jede Konfiguration entspricht genau einer Katalog-Bestellnummer. Preise erscheinen nur, wenn sie öffentlich im SCHÄFER Shop stehen (Stand 01.10.2026) – sonst „auf Anfrage“, ohne Schätzung. Quellen: `research/`, `RECHERCHE.md`, `research/quellen-2026-10/schaefer-shop.json`.

**Starten:** `python3 tools/devserver.py 5178` im Projektordner und dann `http://localhost:5178/index.html` öffnen (der Port kann auch über die Umgebungsvariable `PORT` vorgegeben werden). Die App läuft ohne Build-Werkzeuge und ohne Internet: Three.js r169 und die Schrift Inter liegen lokal in `vendor/` (keine CDNs, kein Google Fonts).

**Veröffentlichen:** `./build2.sh dist` erzeugt das Auslieferungspaket `dist/` für jeden Webserver bzw. Unterpfad; Einbindung in schaefer-it-systems.de (eigene Unterseite oder iFrame mit `?embed=1`), Einstellungen, Anfrage-Schnittstelle, Datenschutz und Checkliste: **`VEROEFFENTLICHUNG.md`**.

## Funktionsumfang

| Bereich | Inhalt |
|---|---|
| Produktwelt | Übersicht der sechs Grundmodelle mit Kennwerten (HE, Breiten, Tiefen, Belastbarkeit, Schutzart, Farben, Lieferung), Katalogquelle und Link zur Produktseite; je Grundmodell 3–5 geprüfte Vorlagen für typische Einsatzzwecke (24 insgesamt, alle ohne Fehler und Hinweise im Prüfbericht). Keine Liste aller Maßvarianten – Maße und Ausstattung stellt man im Konfigurator ein |
| Konfigurator | 10 Schritte: Modell, Maße, Türen, Aufstellung, Klima, Energie, Sicherheit, Bestückung, Zubehör, Übersicht. Nur Katalogkombinationen; nicht passende Optionen sind ausgegraut und begründet. Der Zubehör-Schritt zeigt nur Ergänzungsartikel (Kühlsysteme, PDUs, Monitoring und Schließsysteme haben eigene Schritte) |
| 3D | Bauteile nach Katalogmaßen: Rahmenprofile mit 25-mm-Raster, 19"-Profile nach EIA-310 mit HE-Nummern, Wabenlochung als echte Geometrie im Nahbereich, SCHÄFER-Griffe und e-lock, Scharniere, Treibstangen, Seitenwände (ab 1.800 × 1.000 mm geteilt), Dächer, Sockel, Rollen, iFlex/EasyNet-PDUs mit Abgängen, SideCooler, BackCooler + IVU, Slot-InCooler, WallCooler, Einhausung, Sensorik, Verkabelung, Schrauben |
| Physik | Türen mit Feder-Dämpfer-Kinematik; Öffnungswinkel werden gegen Nachbarschränke, Wand, Einhausung und andere Flügel geprüft (IS-1 240°/180° angereiht, PX 180°, NT 110°). Gangtüren schiebend oder schwenkend |
| Prüfbericht | Gegliedert nach Statik, Einbau, Strom, Klima, Zutritt; jede Meldung mit Messwert, Grenzwert und Ein-Klick-Maßnahme |
| Optimieren | Belegung ordnen, Blindplatten, PDU/A-B/Tiefe/Kühlung – mit Vorher/Nachher-Vergleich, einzeln abwählbar |
| Projekte | Automatische Speicherung (IndexedDB); neues Projekt lässt alle anderen bestehen; optional verknüpftes Projektverzeichnis (Chrome/Edge) mit je einer Datei `Name (ID).rack.json` |
| Export | GLB (Blender, 3ds Max, Unreal; benannte Baugruppen, Türanimation „Tueren_oeffnen“, Metadaten), USDZ (AR), DXF-Aufstellplan (mm, Türschwenkbereiche), SVG-Zeichnung (zweiflügelige Türen, SideCooler/WallCooler maßstäblich), CSV-Stückliste mit Bestellnummer und Preisquelle, PDF-Angebotsunterlage, PNG 4K / freigestellt, JSON |
| Import | Projektdatei, Preisliste (CSV `Artikelnummer;Preis`), CAD-Modell (GLB) halbtransparent zum Abgleich |

Tastatur: `1`–`9` Ansichten · Pfeile drehen, `+`/`−` zoomen · `T` Türen · `S` Innenansicht · `M` Maße · `↑`/`↓` Gerät verschieben · `Entf` Gerät entfernen · `⌘Z` / `⇧⌘Z`.

## Oberfläche (Version 5 – 1:1 nach dem Porsche Car Configurator)

Vollständige Analyse und Zuordnung: `ANALYSE-PORSCHE.md`.

- **Seitenaufbau wie Porsche:** globale Kopfzeile (Menü, Logo mittig) → haftende Konfigurationsleiste (←, Speichern, Code, Preis, Zusammenfassung, Anfrage, Suche) → links haftende Bühne mit Bildleiste, rechts Ausstattungskarten → Zusammenfassung über die volle Breite.
- **Keine Grafiklast beim Nutzer (wie Porsche):** kein Pathtracing im Browser. Vorlagen zeigen mitgelieferte fotorealistische Bilder (`assets/views`); eigene Konfigurationen erhalten je Ansicht einmalig ein geglättetes Echtzeitbild (nur im Leerlauf, nacheinander). Die Live-3D-Bühne rechnet ausschließlich im 3D-Modus (höchstens 60 Bilder/s, Pixeldichte ≤ 1,5, Stillstand nach dem Auskonvergieren), nie im Galerie-Modus oder in verdeckten Tabs.
- **Galerie:** elf Ansichten der wichtigen Stellen. Sie wechselt beim Scrollen automatisch zur Ansicht der sichtbaren Kategorie (Türen → Front, Klima → Dach …). Blättern per Pfeil, Wischen, ←/→ und Bildleiste.
- **3D-Ansicht und feste Positionen – klar getrennt:** Die Schaltfläche „3D-Ansicht“ in der Pille schaltet immer in die freie Live-3D-Ansicht (Standard beim Laden, deutlich hervorgehoben; ein erneuter Klick blendet nur den Bedienhinweis ein, schaltet aber nie aus). Dort ist die Bühne dauerhaft frei steuerbar wie in Blender: linke (oder mittlere) Maustaste ziehen dreht stufenlos rundherum – auch über und unter das Objekt; rechte Maustaste bzw. Shift + Ziehen verschiebt; Mausrad/Pinch zoomt (Stopp 12 cm vor der Oberfläche); Touch: ein Finger dreht, zwei Finger zoomen und verschieben. In 3D bewegt sich die Kamera nie von allein (kein Einrasten, keine Fahrt beim Scrollen oder Kategoriewechsel; nach einem Umbau wird nur neu eingepasst, die Blickrichtung bleibt). Die **festen Positionen** liegen unten in der Bildleiste (auch Tasten 1–9, Pfeile): ein Klick verlässt 3D, die Kamera fliegt zur Position und das fertige Standbild blendet ein. **Auch von fester zu fester Position fliegt die Live-Kamera** auf einer Kreisbahn um den Schrank (Dauer nach Schwenkwinkel und Abstand, 0,6–1,25 s; Türen öffnen/schließen dabei), am Ziel blendet das Standbild ein und die GPU ruht wieder. Ein weiterer Klick während des Flugs setzt die Fahrt von der aktuellen Position fort; „3D-Ansicht“ oder Ziehen während des Flugs hält die Kamera genau dort an. „Bewegung reduzieren“ des Systems schaltet die Flüge ab. Nur bei festen Positionen folgt die Ansicht beim Scrollen der Kategorie. Ziehen auf einem Standbild wechselt nahtlos in die freie 3D-Ansicht. **Kein automatisches Heranzoomen:** Beim Wechsel in 3D bleibt die Kamera exakt stehen; nach Änderungen (Modell, Maße, Vorlage) bleiben der eingestellte Zoom und die Verschiebung im Verhältnis zum neuen Inhalt erhalten. Die festen Ansichten zeigen den Schrank mit Luft zum Rand. „Szene anpassen“ klappt die Pille nach oben auf (wie Porsche): Hintergrund, Türen, Seitenwände, Maße. Darstellungsqualität im Hauptmenü.
- **Oberfläche:** Schrift Inter (400–700), Beschreibungen und Nebenzahlen stehen im (i) statt auf den Karten. Auswahl aktualisiert nur geänderte Stellen (`patchHTML`) – Bilder bleiben stehen, nichts flackert.
- **Bewegung (Apple-Prinzip, `78-motion.js` + Motion-Block in `00-head.html`):** gestaffelter Auftakt beim Laden, Ausstattungskarten erscheinen beim Scrollen, Modellname und Maße blenden weich um, Auswahl mit taktilem Nachgeben und federndem Häkchen, Preis schwingt nach, Zusammenfassung mit scrollgebundener Inszenierung (wo unterstützt). Nur transform/opacity (GPU); „Bewegung reduzieren“ des Systems wird respektiert.
- **Ausstattung:** Kategorien als Karten (alle offen, einzeln einklappbar), Untergruppen mit gewähltem Wert. Optionskarten mit Bild, (i) oben links, Preis und Auswahlfeld; Farbfelder quadratisch; Listenzeilen mit Auswahlfeld, (i) und Preis. Schalter „Preise inkl. MwSt. anzeigen“.
- **Machbarkeit (`74-ui-options.js`):** jede Option ist wählbar, nicht passende sind leicht ausgegraut. Ein Klick öffnet das Flyout „Ihre Konfiguration wird angepasst.“ mit Ihre Auswahl, erforderlicher Auswahl (Alternativen mit Preis), Angepasst, Neu hinzugefügt, Entfernt und Preisänderung.
- **Info (i):** Blatt von unten mit Bildergalerie, Beschreibung, Daten, Machbarkeit und „Zur Auswahl hinzufügen“.
- **Zusammenfassung:** freigestellter Schrank vor großem Baureihen-Schriftzug, „Ihre gewählten Ausstattungen“ mit Artikelnummer und „Ändern“; rechts haftend Gesamtpreis, Schrank/Ausstattung, Anfrage, Speichern, Code, PDF, Stückliste.
- **Vorlagenbilder:** Für alle 24 Vorlagen liegen die Standbilder aller festen Ansichten vorab in `assets/views/<Vorlage>/` (geglättete Echtzeit-Renderings 2160 × 900, 128 Durchläufe, Manifest `assets/views/manifest.json`); beim Laden einer Vorlage stehen sofort alle Ansichten bereit. Freigestellte Kartenbilder: `assets/thumbs/cut-model-*.webp`, `cut-preset-*.webp`. Nach Änderungen an Modell, Licht, Kamera oder Vorlagen `SHOT_VERSION` in `73-ui-shell.js` erhöhen und die Bilder neu erzeugen.
- **Assets neu erzeugen (nur Entwicklung):** `index.html?gen=1` öffnen (Tab im Vordergrund lassen – Hintergrund-Tabs werden eingefroren), dann in der Konsole `const G = await import('/tools/generate-assets.js'); G.start({ presets: true, options: true })` oder gezielt `G.start({ presets: ['dc'], views: ['perf'] })`. Warteschlange in localStorage; nach einem GPU-Fehler lädt die Seite neu und setzt automatisch fort. GPU-schonend (kleine Kacheln, Synchronisation und Pause nach jeder Kachel). Vorher `SHOT_VERSION` in `73-ui-shell.js` erhöhen.

## Regelwerk, Detailtreue, Grafikleistung

- **Regelwerk (`12-rules.js`):** jede Einschränkung mit Begründung und Katalogquelle – u. a. Slot-InCooler nur B 800, BackCooler nur IS-1 H 2.000/2.200, WallCooler nur am IS-1 Serverrack (H 2.000/2.200, T 1.000/1.200; für den Schutzschrank IP54 nicht belegt), Filterlüfter nicht mit perforierten Türen, e-lock nur IS-1, Einhausung ab 2 × 2 Racks und T 1.000, Bodenmodule nicht mit Schwerlastrollen, Kabelmanager vertikal nur B 700/800 und nicht mit C-Schienen, NT-Fachboden-Matrix, Slimline ohne Flanschplatten. Ausgegraute Optionen nennen die Regel; automatische Anpassungen erscheinen als Hinweis mit „Rückgängig“.
- **Rangierraum:** 19"-Ebene vorne tiefenvariabel im 25-mm-Raster (IS-1 112–262 mm, PX 115–215 mm), Ebenenabstand nach Katalog und bei Bedarf verringerbar; Kabelmanager/Sprossen erzwingen mind. 162 mm.
- **Befestigungselemente als Geometrie:** ISO 7380 M6 TX30 mit Kunststoffrosette und Käfigmutter (Befestigungsset 7963000), Linsenkopf an Dach und Seitenwänden, TX20 an Scharnieren, Kreuzschlitz PH2 an Lüftern, DIN 912 mit Innensechskant, Erdungsbolzen M8 mit Scheiben, Kabelschuh und Mutter. Je Schraube zwei Detailstufen; Kamera zoomt bis 3 cm heran.
- **Grafik:** Zwei getrennte Pfade. *Live* (Bewegung): MSAA, ohne Umgebungsverdeckung, adaptive Auflösung (sinkt unter ~45 Bilder/s stufenweise, steigt bei flüssigem Lauf wieder), wird auf die Leinwand skaliert – die Leinwand ändert ihre Größe nie. *Standbild* (140 ms Ruhe): Umgebungsverdeckung in nativer Pixeldichte (bis 2×), 12 (Ultra 32) Subpixel-Durchläufe, aus dem letzten Live-Bild überblendet statt umgeschaltet; danach ruht die GPU. Live-Bilder entstehen nur bei Bewegung oder Änderung (höchstens ~60/s, auf 120/144-Hz-Bildschirmen jedes zweite Bild), Kameradämpfung bildratenunabhängig. **Nahbereich:** Schattenkarte konzentriert sich beim Heranzoomen auf den Blickbereich (quantisiert, selten neu), Radius der Umgebungsverdeckung skaliert mit dem Abstand, Clipping-Ebenen wandern mit. Mausrad mit Rastung zoomt gleitend zum Mauszeiger, Pfeiltasten/± animiert. Shader werden im Hintergrund kompiliert und Geometrie vorab in den Grafikspeicher geladen; Statisches Batching je Material und Hardware-Instanzierung gleicher Schränke (Rechenzentrum 2 819 → ~530 Draw Calls).
- **Kein Bild-Drehteller:** Der frühere 360°-Showroom (72 vorberechnete Bilder) ist entfernt – seine unsichtbare Ebene lag über der 3D-Bühne, fing ab dem zweiten Zug alle Zeigerereignisse ab und ließ die Kamera auf feste Stufen springen. `assets/turntables/` wird nicht mehr verwendet. Ein verlorenes Loslassen (Fensterwechsel mitten im Ziehen u. Ä.) gibt die Steuerung automatisch wieder frei.
- **Auswahl per Trefferkörper:** Hover und Klick prüfen nur einfache Boxen je Gerät, Tür, Gangtür und Kühlgerät (0,1 ms statt bis zu 190 ms).
- **Exporte:** glTF/USDZ aus einem eigenen, unzusammengefassten Modell (volle benannte Struktur); PNG 4K/8K mit 64 Durchläufen, Freisteller über Deckungsmaske ohne Saum. Große Renderings entstehen **gekachelt und asynchron** (Kacheln ≤ 2048 px mit Überlappung nach dem Radius der Umgebungsverdeckung, Synchronisation nach wenigen Durchläufen, Fortschritt in der Meldung) – kein Einfrieren der Seite, kein Abbruch durch den GPU-Watchdog, Grafikspeicherbedarf unabhängig von der Zielgröße.
- **Ausfallsicherheit der 3D-Ansicht:** Entzieht der Browser den WebGL-Kontext (Treiber-Neustart, Speicherknappheit), ruht die Bühne mit Hinweis und baut nach der Wiederherstellung Umgebungslicht, Schatten und Puffer neu auf – ohne Neuladen. Bilder aus einem verlorenen Kontext werden nie gespeichert; bleibt der Kontext aus, wechselt die Bühne zur Bildergalerie und bietet „3D-Ansicht neu starten“ an. Ein fehlerhaftes Einzelbild setzt den Zustand zurück und wird erneut versucht; Modellaufbau, Shader-Kompilierung (mit Zeitlimit) und alle Klick-Aktionen sind abgesichert. Nicht mehr angezeigte Modelle geben ihre Grafikpuffer frei (geteilte, zwischengespeicherte Geometrie bleibt erhalten); der Produktbild-Renderer gibt seinen eigenen Kontext nach 12 s Ruhe frei.
- **Gespiegelte Bauteile im Batching:** Beim Zusammenfassen wird der Umlaufsinn gespiegelter Teile (negative Skalierung, z. B. Eckpfosten, Scharniere) korrigiert – sonst würden deren Außenflächen weggeschnitten.

## Quelltexte (`src2/`)

`./build2.sh app` erzeugt `index.html`, `./build2.sh test` erzeugt die Render-Testseite `test3d.html`.

| Datei | Inhalt |
|---|---|
| `00-head.html` | Seitengerüst und Designsystem (CI-Farben als Tokens, Hell/Dunkel, responsiv, Druckvorlage) |
| `12-rules.js` | Regelwerk mit Begründungen, Rangierraum, Zubehör- und Geräteregeln |
| `42-batch.js` | Batching und Instanzierung für die Darstellung |
| `10-catalog.js` | Grundmodelle und Katalog-Portfolio, Maße, Regeln (`normalize`), Kennzahlen, Vorlagen, öffentliche Shop-Preise (`PUBLIC_PRICES`), `PRICE_OVERRIDES` |
| `11-products.js` | Artikelnummern-Logik (Katalog-Bestellnummern), Produktdatenbank `P` (nur belegte Artikel) |
| `20-engine.js` | Prüfbericht, Optimierer, technische Zeichnung, Stückliste |
| `30-gfx.js`, `31-devices.js`, `32-rack.js` | Materialien und Grundteile, 19"-Geräte, Schrank-Baugruppen |
| `40-stage.js`, `45-previews.js` | Bühne, Szenen, Ansichten/Hotspot-Anker, Kamera, Türphysik, Bemaßung; Produktbild-Renderer |
| `50-export.js`, `60-projects.js` | Exporte; Projektspeicher |
| `70`–`72`, `79` | Oberfläche: Zustand, Akkordeons, Schritte, Produktwelt (Grundmodelle + Vorlagen), Projekte, Start |
| `46-photo.js` | Fotostudio: GPU-Pathtracing der Galerie- und Optionsbilder |
| `73-ui-shell.js` | Galerie/feste Positionen, freie 3D-Ansicht, Hotspots, Ausstattungssuche, Empfehlungen, Vergleich, Code, Szene, Übersicht |
| `74-ui-options.js` | Machbarkeitsprüfung und -dialog, Optionskacheln/-zeilen, Info-Panel |

Recherchegrundlagen mit Quellen: `research/` und `RECHERCHE.md`.

## Offene Punkte vor dem Livegang

- **Offizielle CAD-Daten:** Die Modelle sind nach Katalogmaßen rekonstruiert. Für millimetergenaue Freigaben die SCHÄFER-CAD-Daten (STEP/GLB) über „CAD-Modell einblenden“ abgleichen bzw. in `models/` hinterlegen.
- **Preise:** Öffentlich sind nur die Shop-Preise für PX Rack, NT Box und einzelnes Zubehör; alle anderen Positionen stehen „auf Anfrage“. Für interne Angebote die Preisliste als CSV importieren (Menü Export › Preisliste einlesen) oder `PRICE_OVERRIDES` befüllen – die Gesamtsumme erscheint erst, wenn jede Position einen Preis hat.
- **Anfrageweg:** Ohne Einstellung öffnet die Anfrage das E-Mail-Programm; mit `RK_CONFIG.requestEndpoint` geht sie als JSON an die Website (siehe `VEROEFFENTLICHUNG.md`).
- **Recht:** Impressum, Datenschutz und Kontakt sind verlinkt (Fußzeile, Hauptmenü); die Datenschutzerklärung der Website um den Konfigurator ergänzen.
