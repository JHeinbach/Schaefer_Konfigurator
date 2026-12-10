# CLAUDE.md – SCHÄFER Konfigurator (eigenständig)

Dieser Ordner wird als Ganzes an die Agentur gegeben. Er darf auf nichts außerhalb verweisen.

- **Neues Produkt oder Produktänderung:** Skill `neues-produkt` (`.claude/skills/neues-produkt/SKILL.md`). Ergebnis ist ein Produktordner, nie eine Programmänderung.
- **Programm ändern** nur, wenn es für alle Produkte gilt. Nichts Produktspezifisches in `app/`, `server/`, `gemeinsam/`.
- Kein Build-Schritt. Vertrag zwischen Oberfläche und Paket: `app/konfigurator/produkt.js`. Er darf wachsen, aber nie brechen, denn hochgeladene Pakete bleiben unverändert.
- Datenbank: `server/schema.sql` ist wiederholbar und wird nur ergänzt.
- Deutsch, einfache Sprache, wenig Text in der Oberfläche. Vor der Übergabe `npm test`.
