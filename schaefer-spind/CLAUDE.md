# CLAUDE.md – SCHÄFER Spind-Konfigurator (abgespeckt)

Nur der Kleiderspind KL26: Produktauswahl, 3D-Konfigurator, Warenkorb, Anfrage per E-Mail. Kein Admin-Bereich, keine Datenbank, kein Hochladen.

- **Änderungen am Spind** direkt in `produkt/` (Aufbau: `docs/PRODUKT.md`). Danach `npm test`: prüft `produkt.json`, Regeln, Code und 3D-Modelle.
- **Ansprechpartner und Telefon:** `KONTAKT` in `server/produkt.js`. Empfänger der Anfragen: `VERTRIEB_MAIL` in `.env`.
- Kein Build-Schritt. Vertrag zwischen Oberfläche und `produkt/aufbau.js`: `app/konfigurator/produkt.js`.
- Der Ordner verweist auf nichts außerhalb. Der große Konfigurator mit Admin-Bereich liegt unverändert in `../schaefer-configurator/`.
- Deutsch, einfache Sprache, wenig Text in der Oberfläche.
