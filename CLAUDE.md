# CLAUDE.md – SCHÄFER Konfigurator (Repository-Wurzel)

Jakob arbeitet an zwei Geräten: MacBook und Windows-Laptop. Einzige gemeinsame Quelle ist GitHub (`JHeinbach/Schaefer_Konfigurator`). Damit nichts auseinanderläuft:

## Arbeitsweise auf beiden Geräten

- **Ein Checkout pro Gerät**, keine zusätzlichen Kopien oder Worktrees neben dem Hauptordner:
  - Windows: `C:\Users\JHeinbach\Documents\Schaefer_Konfigurator`
  - MacBook: `~/Documents/Documents/Schäfer IT Systeme`
- **Vor Arbeitsbeginn:** `git fetch --prune` und `git pull --ff-only` auf dem aktuellen Branch; bei `main` muss der Stand mit `origin/main` übereinstimmen.
- **Nach jeder abgeschlossenen Änderung:** committen und **sofort pushen**. Nichts nur lokal liegen lassen, auch keine Zwischenstände. Unfertiges auf einem eigenen Branch pushen.
- Änderungen über Feature-Branch und Pull Request nach `main` (wie bisher, z. B. `feat/…`, `fix/…`, `docs/…`).
- Vor dem Wechsel zum anderen Gerät: `git status` muss sauber sein und der Branch darf nicht vor `origin` liegen.

## Nicht ins Repository

Lokale Geheimnisse und Daten bleiben pro Gerät und werden **nicht** gepusht (per `.gitignore` ausgeschlossen):

- `schaefer-konfigurator-live/.env.local`, `.env.quelle`
- `schaefer-konfigurator-live/data/pglite*/`, `data/kopie-stand.json`
- `archiv/SCHAEFER Konfigurator-Plattform/data/*.sqlite*`, `node_modules/`

Fehlen sie auf einem Gerät: `.env.local` (ADMIN_DATABASE_URL, PORT, ERSTER_ADMIN_EMAIL) und `.env.quelle` (QUELLE_DATABASE_URL, BLOB_READ_WRITE_TOKEN) manuell und sicher übertragen (z. B. AirDrop oder Passwortmanager), nie über Git. Danach im Live-Ordner `npm install` und `npm run daten:holen`; das erzeugt die lokale Datenbankkopie neu.

## Projektteile

Was live ist und was Archiv: [`ORDNER.md`](ORDNER.md). Gearbeitet wird in `schaefer-konfigurator-live/` (eigene Regeln dort), `archiv/` nur auf ausdrücklichen Auftrag. Neues Gerät einrichten: Skill `geraet-einrichten`.
