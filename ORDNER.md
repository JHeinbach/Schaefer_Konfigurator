# Ordnerstruktur – was ist was?

Stand 27.10.2026. Kurz: **Live ist nur `schaefer-konfigurator-live/`.** Alles andere ist Archiv, Werkzeug oder liegt nur lokal auf einem Rechner.

## Im Repository (GitHub `JHeinbach/Schaefer_Konfigurator`)

| Ordner | Was | Live? |
|---|---|---|
| `schaefer-konfigurator-live/` | Die App: Konfigurator für Spinde und Betriebseinrichtung (`/`), IT-Racks (`/rack`), Kundenportal, Mitarbeiterbereich (`/intern`, `/rack/intern`). Server, Datenbank-Migrationen, Tests, Doku. | **Ja.** Vercel-Root-Verzeichnis (siehe `schaefer-konfigurator-live/docs/VEROEFFENTLICHEN.md`) |
| `archiv/SCHAEFER Konfigurator-Plattform/` | Alte lokale Plattform mit SQLite und CMS (Stand 09.10.2026). Wird nur noch von `npm run catalog:import` als Quelle gelesen. | Nein |
| `archiv/SCHAEFER Rack-Konfigurator/` | Alter eigenständiger Rack-Konfigurator (Stand 08.10.2026). Seit 26.10. läuft der Rack-Konfigurator in `schaefer-konfigurator-live/rack/` und wird nur dort weiterentwickelt. | Nein |
| `tools/geraete-sync/` | Richtet auf jedem Gerät den automatischen Git-Abgleich für Claude ein. | Nein |
| `.github/workflows/konfig-live.yml` | Prüft jeden Push (Tests, Typen, Format, Build); veröffentlicht nur bei manuellem Start. | Prüfung |
| `CLAUDE.md`, `STATUS.md`, `ORDNER.md` | Arbeitsregeln, Verlauf, diese Übersicht | – |

## Wie etwas live geht

Laut `docs/VEROEFFENTLICHEN.md` ist Vercel mit diesem Repository verbunden und nimmt `schaefer-konfigurator-live/` als Root. **Ein Merge nach `main` wird damit automatisch veröffentlicht.** Zusätzlich gibt es den manuellen Workflow „konfig-live“ (Ziel Vorschau oder Produktion).

## Nur lokal (nicht im Repository, per `.gitignore` ausgeblendet)

Diese Ordner können auf einem Rechner liegen, gehören aber nicht zum Projektstand:

| Ordner | Was | Empfehlung |
|---|---|---|
| `SCHAEFER Konfigurator-Live/` (groß geschrieben, mit Leerzeichen) | Reste nach der Umbenennung in `schaefer-konfigurator-live` (13.–20.10.): nur `node_modules`, eine alte lokale Datenbank (`data/pglite`), Build-Ausgaben, alte `.vercel`-Verknüpfung. Keine Quelldateien. | Löschen, sobald die alte lokale Datenbank nicht mehr gebraucht wird |
| `Umwandlung 3D modell/` | Testpaket vom 22.10. für den KI-Import (GLB + `produkt.json`) | Außerhalb des Repositorys ablegen (z. B. `~/Documents/Documents/3D Modelle`) |
| `Gemini-Projektuebersicht-2026-10-14/` | Einmaliges Upload-Paket für Gemini | Archivieren oder löschen |
| `.claude-shots/` | Bildschirmfotos aus einer Sitzung (18.10.) | Löschen |
| `.claude/worktrees/` | Arbeitskopien einzelner Claude-Sitzungen (je ein Branch) | Nach dem Merge der Branches entfernen |
| `.mcp.json` | Lokale MCP-Einstellung (Supabase) | Bleibt lokal |
