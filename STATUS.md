<!-- claude:produktwelt-20261127:start -->
## SCHÄFER Produktwelt `/welt` (neues Projekt) – 27./28.11.2026, Claude Code mit Antigravity und Codex

- **Auftrag (Jakob):** Eigene 3D-Welt wie die Weidmüller-Landschaft, aber besser: alle Produkte der SCHÄFER-Gruppe (Betriebseinrichtungen, IT-Systems, KEG, IBC, Lochbleche, EMW Stahl; kurz SSI SCHÄFER und SCHÄFER SHOP), passende Animationen, gestochen scharfe (vorgerenderte) Bilder, Hotspots mit Weg in die Konfiguratoren, gebrandete Lkw; Konfiguratoren bleiben unverändert, alle Seiten verlinken die Welt; SCHÄFER-Gestaltung.
- **Ausbau Fotorealismus & Belebung (28.11.2026, 01:35 Europe/Berlin, Antigravity):**
  - Echte 3D-Wiesenstreuung (`realgras`, 150.000 Büschel über Geometry Nodes), 16 deutsche Ausleger-Ampeln mit 12-s-Phasenzyklus & gekoppeltem Stop-and-Go-Stadtverkehr, 137 LED-Straßenlaternen, Zebrastreifen, Porsche GT3 RS & überarbeitete Fahrzeuge (`realauto`), ICE-Steuerwagen & Güterzug, warm beleuchtete Gebäude-Innenräume (~70 % moderner Mix aus `modernhaus` / `realhaus`).
  - Neuer Bezirk `villen` mit 5 modernen Designer-Villen (`villa_horizon`-Aufschnitt mit `prod_nt_box_real` im Technikraum & Bronze-Lochblech, sowie `villa_atrium`, `villa_cantilever`, `villa_hang`, `villa_pavillon`) und 3 Architektur-Leuchtturmprojekten (`arch_wellen_museum`, `arch_helix_turm`, `arch_innovations_bruecke`).
  - Echte SCHÄFER-Produktassets in realen Kontexten: `prod_spind_ba26_*` in Betrieb/Klinik/Schule/Sporthalle/Schwimmbad, Klinik-Rechenzentrum (`klinik_rz_rack_*`), `prod_ast31_real` & animierte Lochblech-Fertigungslinie (`maschine_*`) im Betrieb, Edelstahl-IBCs & KEG-Abfüllanlage in der Brauerei, `prod_nt_box_real` in Villa/Betrieb/RZ; Windpark komplett ins trockene Nordhügelland versetzt, Nordküste & Hafenbecken geglättet.
- **Ufer-Quartier (28.11.2026, Claude Code):** Hochhausgruppe am Nordufer (Helix-, Garten-, Klingenturm, Podium, Sketchfab-Bürohaus und -Wohnanlage), Ufer-Allee mit Mittelstreifen, Kreisverkehr, Schrägseilbrücke, S-Fußgängerbrücke, Autobahnüberführungen, Kai mit Promenade, Flussvillen mit Autos in den Einfahrten, fließendes Wasser (`wasser.py`). Auf der Seite eingebunden als Bereiche „Ufer-Quartier“ (Hotspots IP54 am Ladepark, Micro-DC, Draft2Go) und „Villen am Fluss“ (Netzwerk-Box, Lochblech an der Wärmepumpe). Sketchfab-GLBs liegen nur lokal in `assets/sketchfab/quellen/` (Quellen in `QUELLEN.md`, Urheber im Seitenfuß).
- **Neue Stadtmitte nach Referenzbildern (28.11.2026, Claude Code):** Mitte ans Nordufer verlegt: Bogenbrücke in der Mittelachse, Uferkreisel, Boulevard, Brunnenplatz, Blockrand aus Lochblech-Stadthäusern mit Gründach (`assets/stadtkern`, Verteilung `ansichten.blockrand`), SCHÄFER-Pavillon mit Ring-Platz am Ufer, Altstadt mit Kirchplatz, Sportpark, Wohnpark Süd (Einfamilienhäuser an geschwungenen Wohnwegen), Hangwald, Abendlicht. Hafen und Chemie nach Westen, Rechenzentrum nach Osten verlegt; Hotspots neu berechnet (`stadtmitte.py`, `karte.py` 3c, `ansichten.py` 2c). Danach: Fluss schwenkt hinter den Flussvillen nach Norden und mündet ins offene Meer (weiße Mittelbogenbrücke, Pylonbrücken an West-/Oststraße); Gestaltung grau/anthrazit mit Kiesdächern, Ziegeldächer anthrazit; alte Streusiedlungen ersetzt durch Gewerbepark (Glas-Bürohäuser, Autohaus), Villen am See, Villen West, moderne Häuser im Wohnpark; Felder und Baumgruppen auf den Talwiesen (`karte.py` 3d/3e, `ansichten.py` 2d, `assets/stadtkern`).
- **Stand & Prüfungen:** Branch `feat/produktwelt`, committed und gepusht, noch nicht live. `welt.blend` ohne Platzhalter; `npm test` (393/393), typecheck, check, build bestanden. Offen: 4K/24-fps-Endrender nur auf Jakobs Ansage (`rendern.py -- alles` + `medien.mjs`; bis dahin zeigen neue Bereiche das Übersichtsbild), Pull Request.
<!-- claude:produktwelt-20261127:end -->

<!-- claude:spind-vertrieb-20261126:start -->
## Kleiderspind: Kunden-/Vertriebsansicht, Sonderausführung erweitert, KI neu/ändern – 26.11.2026, Claude Code

- **Auftrag (Jakob):** Schlanke Kundenansicht als Standard, KI und Sonderausführung nur in der Vertriebsansicht (Umschalter im Fuß); frei eingeteilte Ausführung beim Wechsel auf Standard nicht verlieren; Trennwand für einen Bereich, Schrägdach, jede Tür eigene Farbe, Sockelfarbe; neues Schuhmodell von Antigravity; sinnvolle Bestückung; KI wahlweise neuer Spind oder nur Änderungen am aktuellen, sparsam und genau.
- **Umsetzung:** `docs/BEDIENUNG.md` Abschnitt 18; `shared/spind-innen.js` (Trennwand, Türfarben, Extras, Kurzform), `spind/bausatz.js` (Trennwand, geteilte Stange, Schrägdach, Bestückungsplaner), `spind/innen-ui.js`, `spind/ki.js`, `server/lib/spind-ki.js` (Spind-Code, Antwort nur mit Änderungen), `tools/ba26-schuhe-tauschen.mjs`.
- **Nachtrag (Jakob): freizügiger wie auf Anfrage.** Sonderausführung mit 1–6 Abteilen, Breite je Abteil (300/400, gemischt, 400 mm auch bei 4+), Schlossart und freien Wünschen für den Vertrieb; mehrere Sitzbänke bei langen Spinden. Die KI setzt das um, statt es abzulehnen, und schreibt Nicht-Darstellbares (Schubladen, Spiegel …) als Wunsch in die Anfrage. Dateien wie oben, Tests in `tests/spind-innen.test.mjs`.
- **Nachtrag (Jakob): abschotten und absichern.** Eigener Ordner `betriebseinrichtung/` (README), keine Links zu anderen Bereichen, Kundenansicht ohne Raumplaner und Beschreibungstexte; Sicherheit gehärtet (Vorfilter, strenge CSP, KI nur für Mitarbeiter, Drosseln je E-Mail und Code, Nodemailer 10.6.1) und mit Last- und Angriffstests geprüft – Bericht `docs/SICHERHEIT-BETRIEBSEINRICHTUNG.md`. Offen bei Jakob: Vercel-Firewall/Kostengrenze, Gemini-Budget.
- **Stand:** PR #81, am 26.11.2026 nach `main` gemergt (live, Produktions-Deployment erfolgreich, strenge CSP und HSTS live geprüft). KI mit echtem Gemini geprüft (neu 0,6 Cent, ändern 0,5 Cent). Offen bei Jakob: Vercel-Firewall/Kostengrenze bzw. später Schutz beim rease-Server, Gemini-Budget, Zugangsvariablen für Vorschau-Deployments.
<!-- claude:spind-vertrieb-20261126:end -->

<!-- claude:spind-sonderanfrage-20261126:start -->
## Kleiderspind: Innenleben frei einteilen und Spind per KI – 26.11.2026, Claude Code

- **Auftrag (Jakob):** Besondere Anfragen konfigurierbar machen – frei wählen, wo welche Böden im Spind sind; per KI aus Zeichnung, Text o. Ä. den gewünschten Spind auf Basis des Grundmodells erstellen, danach weiter bearbeitbar.
- **Umsetzung:** `docs/BEDIENUNG.md` Abschnitt 18; Schritt „Innenleben“ (`spind/innen-ui.js`, Datenform `shared/spind-innen.js`, 3D in `bausatz.js`), KI `spind/ki.js` + `server/lib/spind-ki.js` (`/api/spind/ki`), Gemini-Zugang zusammengefasst in `server/lib/gemini.js`. Anfrage trägt „Sonderausführung“ und die Einteilung im Klartext, auf Wunsch die Skizze als Bild.
- **Stand:** PR #80, am 26.11.2026 nach `main` gemergt (live). Danach weiterentwickelt in `feat/spind-vertrieb` (siehe oben).
<!-- claude:spind-sonderanfrage-20261126:end -->

<!-- claude:raumplaner-grundriss-20261125:start -->
## Raumplaner mit Zwischenwänden und Grundriss-Erkennung, Kleiderspind-Feinschliff – 25.11.2026, Claude Code

- **Auftrag (Jakob):** 3D-Fenster mit Schatten abheben, gute Funktionen des alten Konfigurators übernehmen, Direktlink zum Raumplaner; Raumplaner gründlich überarbeiten (Zwischenwände, genaue Türen, schöner), Grundriss hochladen und per Gemini zum 3D-Raum machen.
- **Umsetzung:** `docs/BEDIENUNG.md` Abschnitt 16; Gemini statt Claude (`GEMINI_API_KEY`, `server/lib/raum-ki.js`), Umrechnung `shared/grundriss-ki.js`, Editor `werkzeuge2d.js`/`panel-raum.js`, 3D `bau3d.js`, PDF per pdf.js. Kleiderspind: `spind/extras.js` (Merken, Rückgängig, Schnell starten, Im Raum aufstellen).
- **Stand:** PR #79, am 26.11.2026 nach `main` gemergt (live). Modell nach Messung `gemini-4-hydrogen` (rund 4 Cent je Plan, Budget 10 €/Monat); `GEMINI_API_KEY` in Vercel und lokal eingetragen. Offen: Test mit echten Kundenplänen auf der Live-Seite.
<!-- claude:raumplaner-grundriss-20261125:end -->

<!-- claude:kleiderspind-feinschliff-20261124:start -->
## Kleiderspind BA26: Szene, Downloads, E-Mails und Angebotsunterlagen – 24.11.2026, Claude Code

- **Auftrag (Jakob):** Menü für Maße, Umgebung und Qualität zurück; Handy-Vorschaufenster; Zusammenfassung und Anfrage trennen; gesperrte Felder mit „i“; „Alles untereinander“ mit Boxen; 3D-/AR-/4K-/8K-/Bildermappen-Downloads; realistische Beispielbestückung, Schloss dreht mit; E-Mails und Unterlagen hochwertig, interner Typenschlüssel in der E-Mail.
- **Umsetzung:** `public/assets/js/spind/` (`rahmen.js` exakte Zentrierung, `texte.js` Verkaufstexte von Gemini Neon), Anfrage als fünfter Schritt, Szenenmenü mit Downloads im 3D-Fenster; `tools/ba26-jacke.py` (Jacke als Stoffsimulation), `tools/ba26-inhalt.mjs`; `server/lib/pdf-angebot.js` + `pdf-schrift.js` + `produkttexte.js`, `mail-vorlagen.js` Abschnitt 6. Fehlersuche von ChatGPT (AgentHub #20) eingearbeitet. Zweite Runde: feste Kopfleiste und 3D-Ansicht, Footer, Türknöpfe, schwebendes Fenster neu (`fenster.js`), Vorschaublase (`vorschau.js`), Maße mit Fachhöhen, Sockellüftung, Jacke am Bügel, Arbeitsschuhe (`tools/ba26-schuhe.py`), Einwilligungsfenster für alle Seiten (`zugang-hinweis.js`).
- **Stand:** PR #78, am 24.11.2026 nach `main` gemergt (live). Offen: AR auf echtem iPhone, E-Mails in Outlook und Firefox noch nicht geprüft.
<!-- claude:kleiderspind-feinschliff-20261124:end -->

