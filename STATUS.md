<!-- claude:produktwelt-20261127:start -->
## SCHÄFER Produktwelt `/welt` (neues Projekt) – 27.11.2026, Claude Code mit Antigravity und Codex

- **Auftrag (Jakob):** Eigene 3D-Welt wie die Weidmüller-Landschaft, aber besser: alle Produkte der SCHÄFER-Gruppe (Betriebseinrichtungen, IT-Systems, KEG, IBC, Lochbleche, EMW Stahl; kurz SSI SCHÄFER und SCHÄFER SHOP), passende Animationen, gestochen scharfe (vorgerenderte) Bilder, Hotspots mit Weg in die Konfiguratoren, gebrandete Lkw; Konfiguratoren bleiben unverändert, alle Seiten verlinken die Welt; SCHÄFER-Gestaltung.
- **Umsetzung:** Ordner `schaefer-konfigurator-live/welt/` (README dort): Blender-Skripte (Landkarte, Szene, Rendern, Hotspots), 3D-Bausteine von Antigravity (Lkw, Werk, Rechenzentrum, Brauerei/Chemie, Kundenbetrieb mit Spinden, Stadt/Natur), Medien-Pipeline und Verlinkung aller Seiten von Codex (#38, #39), Seite mit Fahrten, 4K-Standbildern, Infotafeln, Produktfinder. Lokal `/welt` über `server/local.js`, Build kopiert nach `public/welt/`.
- **Stand:** Branch `feat/produktwelt`, noch nicht live. Stadt verdichtet und belebt (Stadion, Konzert, Hafen, Flughafen, Klinik, Schule, Sporthalle mit Spinden, Schwimmbad, Lochblech-Wohnhaus, Designbauten, Marktplatz), See und Meer, Übersicht diagonal; alle Hotspots sichtbar. Bausteine von Codex werden auf dem Mac gebaut (Blender stürzt in der Codex-Sandbox ab). Offen: Endrender mit 24 fps, Medien einchecken, Pull Request.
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

