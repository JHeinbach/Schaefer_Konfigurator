# Ordnerstruktur – was ist was?

Stand 27.10.2026. Kurz: **Live ist `schaefer-configurator/`** (seit 10.12.2026), vorher `schaefer-konfigurator-live/`. Alles andere ist Archiv, Werkzeug oder liegt nur lokal auf einem Rechner.

## Im Repository (GitHub `JHeinbach/Schaefer_Konfigurator`)

| Ordner | Was | Live? |
|---|---|---|
| `schaefer-konfigurator-live/` | Die App: Konfigurator für Spinde und Betriebseinrichtung (`/`), IT-Racks (`/rack`), Kundenportal, Mitarbeiterbereich (`/intern`, `/rack/intern`). Server, Datenbank-Migrationen, Tests, Doku. | Abgelöst am 10.12.2026; läuft weiter unter seiner Vercel-Adresse (`konfigurator-betriebseinrichtungen-eta.vercel.app`) |
| `schaefer-configurator/` | Eigenständiger Konfigurator für die Agentur: Produktauswahl, Konfigurator, Admin-Bereich, KL26 als Produktordner. Läuft auf einem eigenen Server, ohne Build (`schaefer-configurator/README.md`). | **Ja**, seit 10.12.2026 unter `konfig.hnbdev.de` (Vercel-Projekt `schaefer-configurator`) |
| `schaefer-it-konfigurator/` | Eigenständiger Konfigurator nur für IT-Systems: 31 Produkte mit neu konstruierten 3D-Modellen, STEP- und DXF-Ausgabe, Maßregister mit Quellen. Gleicher Aufbau wie `schaefer-configurator/`. | Nein, noch nicht veröffentlicht |
| `archiv/SCHAEFER Konfigurator-Plattform/` | Alte lokale Plattform mit SQLite und CMS (Stand 09.10.2026). Wird nur noch von `npm run catalog:import` als Quelle gelesen. | Nein |
| `archiv/SCHAEFER Rack-Konfigurator/` | Alter eigenständiger Rack-Konfigurator (Stand 08.10.2026). Seit 26.10. läuft der Rack-Konfigurator in `schaefer-konfigurator-live/rack/` und wird nur dort weiterentwickelt. | Nein |
| `tools/geraete-sync/` | Richtet auf jedem Gerät den automatischen Git-Abgleich für Claude ein. | Nein |
| `.github/workflows/konfig-live.yml` | Prüft jeden Push (Tests, Typen, Format, Build); veröffentlicht nur bei manuellem Start. | Prüfung |
| `CLAUDE.md`, `STATUS.md`, `ORDNER.md` | Arbeitsregeln, Verlauf, diese Übersicht | – |

## Wie etwas live geht

Laut `docs/VEROEFFENTLICHEN.md` ist Vercel mit diesem Repository verbunden und nimmt `schaefer-konfigurator-live/` als Root. **Ein Merge nach `main` wird damit automatisch veröffentlicht.** Zusätzlich gibt es den manuellen Workflow „konfig-live“ (Ziel Vorschau oder Produktion).

## Nur lokal (nicht im Repository, per `.gitignore` ausgeblendet)

Am 27.10.2026 aufgeräumt (Freigabe Jakob):

| Was | Wohin |
|---|---|
| `SCHAEFER Konfigurator-Live/` (Reste der Umbenennung, alte lokale Datenbank) | macOS-Papierkorb, wiederherstellbar bis zum Leeren |
| `.claude-shots/` (Bildschirmfotos) | macOS-Papierkorb |
| `Umwandlung 3D modell/` (KI-Import-Testpaket) | `~/Documents/Documents/3D Modelle/Umwandlung 3D modell/` |
| `Gemini-Projektuebersicht-2026-10-14/` | `~/Documents/Documents/Backups/Schaefer-Archiv/` |
| Gemergte Worktrees (`Schaefer_Konfigurator_main`, `_security`, `_supabase`, `.claude/worktrees/rack-bereich`, `pruefung-codex`, Codex `live-vercel`) | entfernt; offene Änderungen vorher gesichert: Branches `backup/worktree-konfigurator-neu-2026-10-27` und `backup/worktree-live-supabase-2026-10-27`, dazu Archive mit lokalen Datenbanken in `~/Documents/Documents/Backups/Schaefer-Archiv/` |

Weiter lokal: `.claude/worktrees/` (laufende Arbeitskopien einzelner Sitzungen, nach dem Merge ihres Branches entfernen) und `.mcp.json` (lokale MCP-Einstellung).

Hinweis: Im Hauptordner liegen `SCHAEFER Konfigurator-Plattform/` und `SCHAEFER Rack-Konfigurator/` noch an der alten Stelle, bis der dortige Branch den Stand von `main` mit `archiv/` übernimmt.
