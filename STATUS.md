<!-- claude:spind-schlank-20261218:start -->
## Abgespeckte Spind-Version ohne Admin-Bereich – 18.12.2026, Claude Code

- **Auftrag (Jakob):** Ganz abgespeckte Version nur mit dem Spind, Produktauswahl davor ja, Admin-Bereich komplett raus; Änderungen nur direkt im Code.
- **Umsetzung:** Neuer eigenständiger Ordner `schaefer-spind/` (README, CLAUDE.md). Spind liegt in `produkt/` und wird direkt ausgeliefert (Adresse mit Prüfsumme des Ordners). Server ohne Datenbank: Katalog, Produkt, SCHÄFER-Codes (gemerkt in `daten/codes.json`), Anfrage per E-Mail an `VERTRIEB_MAIL` mit PDF und Kopie als JSON. Entfernt: Admin, Konten, Zwei-Faktor, Upload/Teileverwaltung, Blob, Entwicklerpasswort, Geschäftsbereiche, Warenkorb mit Schlüssel. Tests `npm test` (Ordnerprüfung, ganzer Ablauf, KL26), Workflow `spind.yml`. Im Chrome geprüft: Auswahl, Konfigurator, Warenkorb, Anfrage.
- **Nachtrag 21.12.2026:** E-Mail-Versand samt Mail- und PDF-Vorlagen entfernt (macht die Agentur); Anfragen liegen als JSON in `daten/anfragen/` und gehen an `weitergeben()` in `server/anfragen.js`. Teil-Logos und Logo-Statue aus den Raum-GLBs entfernt, stattdessen überall das komplette SCHÄFER-Werke-Logo hochauflösend an der Wand (Tabelle `LOGO` in `szenen.js`). Kontakt heißt „SCHÄFER Werke“.
- **Stand:** Branch `feat/spind-schlank`, Pull Request offen. `schaefer-configurator/` unverändert. Noch kein eigenes Deployment.
<!-- claude:spind-schlank-20261218:end -->

<!-- claude:kl26-typen-20261207:start -->
## Kleiderspind KL26: Produktgruppen, Typenschlüssel, Doppel-Abteile in 3D – 07.12.2026, Claude Code

- **Auftrag (Jakob):** Typenübersicht „KL-Typen_Übersicht.xlsx“ und die Tabelle von Detlef Schilling umsetzen: Produktgruppen als Einstieg statt Bestseller, Auswahl von links nach rechts, Nummernsystem zur eindeutigen Kennzeichnung jedes Spinds, 3D maßstabsgetreu auf Basis des bestehenden Spinds, Name KL statt BA26.
- **Umsetzung:** `docs/KL26-TYPEN.md`; Produkt `data/seed/products/11-kleiderspind-ba26.json` (Merkmale Produktgruppe und Schloss, Codes je Stelle, Vorlage `numbering.typeKey`, Regeln), 3D `betriebseinrichtung/seite/js/bausatz.js` (Doppel-Abteile mit gegenläufigen Türen, 4 Fachböden in den CAD-Schlitzen, Zylinderschloss geschätzt), `gemeinsam/spind-innen.js` (Einteilung je Produktgruppe), `seite/js/app.js` (Schritt Produktgruppe, Typ in Zusammenfassung/Warenkorb/Anfrage, ältere Links übernehmen), Werkzeug `npm run kl26` (Cloud-Datenbank umstellen), Test `tests/kl26-typen.test.mjs` (alle 16 Excel-Typen wörtlich, 17.280 Kombinationen eindeutig). Sichtprüfung im echten Chrome auf dem Heim-PC.
- **Stand:** PR #93, am 07.12.2026 nach `main` gemergt (Produktions-Deployment erfolgreich, Prüfung grün). Die Cloud-Datenbank stellt sich seit PR #95 beim ersten Aufruf nach dem Deployment selbst um (`seedUmstellen()`, einmalig, Kennung `kl26`). Offen mit Detlef Schilling: 1 Abteil und 600 mm aus seiner Tabelle, Türen/Schlösser der Doppel-Abteile, CAD des Zylinderschlosses, SAP-Materialnummern je Typ.
<!-- claude:kl26-typen-20261207:end -->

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

<!-- claude:gesamt-ueberarbeitung-20261113:start -->
## Eine Gestaltung, Mitarbeiterbereich neu geordnet, SAP-Plan und Produktblatt, Bearbeiten-Modus Betriebseinrichtung – 13.11.2026, Claude Code

- **Auftrag (Jakob):** Mitarbeiterbereich einheitlich (Abstände, Piktogramme, offizielle SCHÄFER-Schrift überall), eigene Auswahlmenüs statt macOS/Windows, keine Tastenkürzel, echtes IS-1-Foto, Fade/Überschriften-Fehler beheben, Namen „Werkstattlicht“ weg; Plan für SAP als Konfiguratorgrundlage mit IS-1-Benennung und automatischen Produktblättern; Betriebseinrichtung auf Rack-Stand.
- **Umsetzung:** `public/assets/js/auswahl.js`, `intern.css` neu (Abstandsskala), Open Sans überall, Rack-Ansicht „Schritt für Schritt“ (früher „SCHÄFER Linie“) als Standard, „Alles untereinander“ per Footer (17.11.2026), `shared/produktfotos.js`; `docs/SAP-KONFIGURATOR-GRUNDLAGE.md`, `shared/sap-stammdaten.js`, `server/lib/produktblatt.js` (Knopf „Produktblatt“ in Rack-Vorgängen); `konfigurator/76-bearbeiten.js` (Bearbeiten-Modus Betriebseinrichtung). Regeln dazu in `AGENTS.md` („Oberfläche gestalten“).
- **Stand:** Branch `feat/gesamt-ueberarbeitung` (baut auf PR #75 auf), Pull Request offen, noch nicht live. Offen: SAP-Annahmen (KMAT-Nummer, Präfix, Materialnummer = ANTEROS-Nummer) mit der SAP-Seite klären; Produktblatt-Inhalt mit der Produktion abstimmen.
<!-- claude:gesamt-ueberarbeitung-20261113:end -->

