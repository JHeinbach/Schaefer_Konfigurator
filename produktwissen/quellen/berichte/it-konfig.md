# Bericht it-konfig (ZWISCHENSTAND, Phase 1)

Stand: 02.12.2026, in Arbeit.

- Edge-Konfigurator: Angular-App unter https://www.schaefer-it-systems.de/edge-configurator/ vollständig geladen (alle 5 Chunks, de.json, 9 Variantenbilder, 12 Tooltip-Bilder). Datenmodell `p_configuration` in Chunk 652 gefunden und als JSON lesbar (8 Varianten: Micro DC 2/6/10/50, Mini DC 10/15/20/30). Auswertung läuft.
- PDU-Konfigurator: Smartsheet-Formular (app.smartsheet.eu), Formulardefinition steht Base64-kodiert in `window.formDefinition` der geladenen Seite; 36 Komponenten inkl. Sichtbarkeitsregeln dekodiert. Auswertung läuft.
- Schrankkonfigurator: keine Web-Anwendung, sondern herunterladbare Software hinter einem Lead-Formular (Anrede, Name, E-Mail). Formular wird nicht abgesendet; öffentliche Alternativquelle wird gesucht.
