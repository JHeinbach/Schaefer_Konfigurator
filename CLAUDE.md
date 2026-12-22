# CLAUDE.md – SCHÄFER Konfigurator (Repository-Wurzel)

Jakob arbeitet an zwei Geräten: MacBook und Windows-Laptop. Einzige gemeinsame Quelle ist GitHub (`JHeinbach/Schaefer_Konfigurator`). Damit nichts auseinanderläuft:

## Arbeitsweise auf beiden Geräten

- **Ein Checkout pro Gerät**, keine zusätzlichen Kopien oder Worktrees neben dem Hauptordner:
  - Windows: `C:\Users\JHeinbach\Documents\Schaefer_Konfigurator`
  - MacBook: siehe `STATUS.md` bzw. Obsidian-Projektnotiz
- **Vor Arbeitsbeginn:** `git fetch --prune` und `git pull --ff-only` auf dem aktuellen Branch; bei `main` muss der Stand mit `origin/main` übereinstimmen.
- **Nach jeder abgeschlossenen Änderung:** committen und **sofort pushen**. Nichts nur lokal liegen lassen, auch keine Zwischenstände. Unfertiges auf einem eigenen Branch pushen.
- Änderungen über Feature-Branch und Pull Request nach `main` (wie bisher, z. B. `feat/…`, `fix/…`, `docs/…`).
- Vor dem Wechsel zum anderen Gerät: `git status` muss sauber sein und der Branch darf nicht vor `origin` liegen.

## Gerät einrichten (einmalig pro Gerät)

Automatischer GitHub-Abgleich bei jedem Start einer Claude-Sitzung und persönliche Sync-Regeln in `~/.claude/`:

```bash
node tools/geraete-sync/einrichten.mjs
```

Das Skript kopiert `tools/geraete-sync/git-sync.mjs` nach `~/.claude/hooks/`, trägt den SessionStart-Hook in `~/.claude/settings.json` ein (bestehende Einstellungen bleiben, Sicherung als `.vor-geraete-sync.bak`) und ergänzt `~/.claude/CLAUDE.md`. Mehrfaches Ausführen ist unbedenklich. Der Hook zieht nur per Fast-Forward bei sauberem Arbeitsstand; bei lokalen Änderungen oder auseinandergelaufenen Ständen meldet er nur.

## Nicht ins Repository

Lokale Geheimnisse und Daten bleiben pro Gerät und werden **nicht** gepusht (per `.gitignore` ausgeschlossen):

- `schaefer-konfigurator-live/.env.local`, `.env.quelle`
- `schaefer-konfigurator-live/data/pglite*/`, `data/kopie-stand.json`
- `archiv/SCHAEFER Konfigurator-Plattform/data/*.sqlite*`, `node_modules/`

Fehlen sie auf einem Gerät: `.env.local` (ADMIN_DATABASE_URL, PORT, ERSTER_ADMIN_EMAIL) und `.env.quelle` (QUELLE_DATABASE_URL, BLOB_READ_WRITE_TOKEN) manuell und sicher übertragen (z. B. AirDrop oder Passwortmanager), nie über Git. Danach im Live-Ordner `npm install` und `npm run daten:holen`; das erzeugt die lokale Datenbankkopie neu.

## Projektteile

Übersicht aller Ordner, was davon live ist und was nur lokal liegt: [`ORDNER.md`](ORDNER.md).

- `schaefer-configurator/`: **das, was live ist** (`konfig.hnbdev.de`, eigenes Vercel-Projekt) und der eigenständige Ordner für die Agentur (Produktauswahl, Konfigurator, Admin; Produkte als hochladbare Ordner). Neues Produkt aus einem 3D-Modell: `schaefer-configurator/.claude/skills/neues-produkt/SKILL.md`. Darf auf nichts außerhalb verweisen
- `schaefer-it-konfigurator/`: neuer, eigenständiger Konfigurator für alle IT-Systems-Produkte (noch nicht live). Modelle werden aus einem Maßregister mit Quellen erzeugt, eigene Regeln in `schaefer-it-konfigurator/CLAUDE.md`. Darf auf nichts außerhalb verweisen
- `schaefer-konfigurator-live/`: der abgelöste Konfigurator, nur noch unter seiner Vercel-Adresse (Supabase). Spinde/Betriebseinrichtung unter `/`, IT-Racks unter `/rack`. Eigene Regeln in `schaefer-konfigurator-live/CLAUDE.md`
- `archiv/SCHAEFER Konfigurator-Plattform/`: alte lokale Plattform mit CMS (nur noch Quelle für `npm run catalog:import`)
- `archiv/SCHAEFER Rack-Konfigurator/`: alter eigenständiger Rack-Konfigurator (weiterentwickelt wird in `schaefer-konfigurator-live/rack/`)
- `tools/geraete-sync/`: Einrichtung des Git-Abgleichs je Gerät
- `.github/workflows/`: Prüfung bei jedem Push, Veröffentlichung
