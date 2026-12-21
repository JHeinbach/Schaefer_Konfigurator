# CLAUDE.md – SCHÄFER Spind-Konfigurator (abgespeckt)

Nur der Kleiderspind KL26: Produktauswahl, 3D-Konfigurator, Warenkorb, Anfrageformular. Kein Admin-Bereich, keine Datenbank, kein Hochladen, kein E-Mail-Versand.

- **Änderungen am Spind** direkt in `produkt/` (Aufbau: `docs/PRODUKT.md`). Danach `npm test`: prüft `produkt.json`, Regeln, Code und 3D-Modelle.
- **Ansprechpartner und Telefon:** `KONTAKT` in `server/produkt.js`. 
- **Anfragen:** landen als JSON in `daten/anfragen/` und gehen an `weitergeben()` in `server/anfragen.js`. E-Mails und Vorlagen baut die Agentur dort selbst an; hier keinen Versand einbauen.
- **Logo in den Räumen:** nur das komplette SCHÄFER-Werke-Logo (`app/bilder/schaefer-werke-logo-gross.webp`), Platz je Raum in der Tabelle `LOGO` in `app/konfigurator/szenen.js`. Die Raum-GLBs enthalten kein Logo mehr.
- Kein Build-Schritt. Vertrag zwischen Oberfläche und `produkt/aufbau.js`: `app/konfigurator/produkt.js`.
- Der Ordner verweist auf nichts außerhalb. Der große Konfigurator mit Admin-Bereich liegt unverändert in `../schaefer-configurator/`.
- Deutsch, einfache Sprache, wenig Text in der Oberfläche.
