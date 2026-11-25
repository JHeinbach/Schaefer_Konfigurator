<!-- claude:raumplaner-grundriss-20261125:start -->
## Raumplaner mit Zwischenwänden und Grundriss-Erkennung, Kleiderspind-Feinschliff – 25.11.2026, Claude Code

- **Auftrag (Jakob):** 3D-Fenster mit Schatten abheben, gute Funktionen des alten Konfigurators übernehmen, Direktlink zum Raumplaner; Raumplaner gründlich überarbeiten (Zwischenwände, genaue Türen, schöner), Grundriss hochladen und per Gemini zum 3D-Raum machen.
- **Umsetzung:** `docs/BEDIENUNG.md` Abschnitt 16; Gemini statt Claude (`GEMINI_API_KEY`, `server/lib/raum-ki.js`), Umrechnung `shared/grundriss-ki.js`, Editor `werkzeuge2d.js`/`panel-raum.js`, 3D `bau3d.js`, PDF per pdf.js. Kleiderspind: `spind/extras.js` (Merken, Rückgängig, Schnell starten, Im Raum aufstellen).
- **Stand:** Branch `feat/raumplaner-grundriss`, Pull Request offen, noch nicht live. Offen: `GEMINI_API_KEY` in Vercel und `.env.local` eintragen; Erkennung bisher nur gegen einen Nachbau der Schnittstelle geprüft, nicht mit echtem Gemini.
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

<!-- claude:anteros-echt-bilder-20261112:start -->
## IT-Racks: nur ANTEROS-Daten, Bilder aus BMEcat, Bildergalerie – 12.11.2026, Claude Code

- **Auftrag (Jakob):** Bilder aus ANTEROS übernehmen; im echten IS-1 nur zeigen, was importiert ist (Zubehör wie Sockel, Rollen als Auswahl); Bilder im Bearbeiten-Modus hochladen (auch ZIP/Ordner), in einer Galerie auswählen und Optionen, Zubehör und Produktbild zuordnen.
- **Umsetzung:** `docs/ANTEROS-IMPORT.md` (Bilder und Dokumente, Nur Importiertes), `docs/BEDIENUNG.md` Abschnitt 17 (Bilder). Migration 0018 `pim_product_assets` (Herkunft, Kopie im eigenen Speicher), `server/lib/pim-medien.js`, `public/assets/js/bearbeiten/galerie.js`, `anterosOption()` in `rack/src/13-produkte.js`.
- **Stand:** PRs #71–#73, am 12.11.2026 nach `main` gemergt (live). Offen: PDF-Pfad bei ANTEROS (404 unter `IM/bigweb`), Vollexport aller Schränke und Zubehörartikel als BMEcat, Bilder je Schrank-Ausführung.
<!-- claude:anteros-echt-bilder-20261112:end -->

<!-- claude:konfigurator-direkt-bearbeiten-20261112:start -->
## Konfigurator direkt in der Kundenansicht bearbeiten (IT-Racks) – 12.11.2026, Claude Code

- **Auftrag (Jakob):** Wie bei Shopify: Abschnitte und Auswahlmöglichkeiten direkt im Konfigurator anordnen und ändern statt in einer eigenen Pflegemaske; schönes Verschieben; eigener Bereich für 3D und Ähnliches.
- **Umsetzung:** siehe `schaefer-konfigurator-live/docs/BEDIENUNG.md` Abschnitt 17. Anordnung als Feld der Produktdefinition (`definition.anordnung`), Entwurf → Veröffentlichen wie bisher. Angeschlossen ist der Rack-Konfigurator; Betriebseinrichtung noch nicht.
- **Stand:** PR #69, am 12.11.2026 mit #67–#73 nach `main` gemergt (live).
<!-- claude:konfigurator-direkt-bearbeiten-20261112:end -->
