# SCHÄFER Konfigurator-Plattform

3D-Produktkonfigurator für die SCHÄFER Betriebseinrichtungen – mit Kundenportal (Anmeldung per Kundennummer), Mitarbeiterbereich und **No-Code-Produktpflege**.

- **Produktwelt & 3D-Konfigurator** (Design und Bedienung 1:1 wie der Rack-Konfigurator – Bildleiste mit festen Positionen, freie 3D-Ansicht, Ausstattungskarten mit 3D-Vorschaubildern, „Ihre Konfiguration wird angepasst“, Zusammenfassung): Arbeitstische AST31, Werkstatt-, Material-, Magazin-, Umwelt-/Gefahrstoff- und Büroschränke, Spinde, Registraturen. Die IT-Racks sind angebunden. Nur lieferbare Kombinationen, Stückliste mit SAP-Nummern, Preise, eindeutige Endproduktnummer.
- **Kundenportal:** Konfigurationen speichern, übermitteln, Status und Rückfragen verfolgen, exportieren.
- **Mitarbeiterbereich:** Anfragen bearbeiten (Status, Zuweisung, Rückfrage, Export nach SAP), Kunden mit Zugangscode anlegen, Benutzer & Rechte, Protokoll.
- **Produktpflege ohne Programmierung:** Editor in 8 Schritten mit Entwurf, Vorschau, Prüfbericht, Freigabe und Versionen; SAP-Import (Materialliste, Preisliste, Merkmalsliste); Bilder, 3D-Baukästen oder eigene GLB-Modelle.

## Schnellstart

```bash
npm start
```

Voraussetzung: Node.js ≥ 22.13 (keine weiteren Pakete nötig). Dann im Browser:

| Adresse | Für |
|---|---|
| http://localhost:5180/ | Produktwelt und Konfigurator |
| http://localhost:5180/portal | Kundenportal |
| http://localhost:5180/intern | Mitarbeiterbereich |

Beim ersten Start wird die Datenbank mit allen Produkten und **Demo-Zugängen** befüllt (`data/seed/demo-zugaenge.json`, nur zum Ausprobieren – vor dem Produktivbetrieb leeren, siehe `docs/TECHNIK.md` 10.2).

## Weitere Befehle

```bash
npm run build     # Konfigurator-Seite aus konfigurator/ erzeugen (der Server macht das auch selbst)
npm test          # Regel-Engine und alle Produkte prüfen
npm run smoke     # Gesamttest gegen den laufenden Server
npm run backup    # Datensicherung (Datenbank + Uploads)
npm run reset     # Demo-Datenbank zurücksetzen
npm run seed      # Produktdefinitionen aus den Quellen neu erzeugen
```

## Dokumentation

| Dokument | Inhalt |
|---|---|
| [docs/PLAN.md](docs/PLAN.md) | Gesamtplan: Ziel, Funktionsumfang, Abläufe, neue Produkte ohne Code, SAP-Integration in 3 Stufen, Betrieb, Einführung, Schulung, Risiken, offene Entscheidungen |
| [docs/ANALYSE-PRODUKTE.md](docs/ANALYSE-PRODUKTE.md) | Produkt- und Kombinationsanalyse aller Produktfamilien, Nummernsysteme, Datenbefunde |
| [docs/HANDBUCH-MITARBEITER.md](docs/HANDBUCH-MITARBEITER.md) | Bedienung Schritt für Schritt für Vertrieb und Produktmanagement |
| [docs/HANDBUCH-KUNDEN.md](docs/HANDBUCH-KUNDEN.md) | Kurzanleitung für Kundinnen und Kunden |
| [docs/TECHNIK.md](docs/TECHNIK.md) | Aufbau, Datenmodell, Produktdefinition, Regel-Engine, Nummern, Schnittstellen, Import/Export, Sicherheit, Betrieb |
