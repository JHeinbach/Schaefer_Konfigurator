# CLAUDE.md – SCHÄFER Konfigurator (Repository-Wurzel)

Live ist nur `schaefer-konfigurator-live/` (Vercel, Supabase): Spinde/Betriebseinrichtung unter `/`, IT-Racks unter `/rack`. Die Grundregeln dafür stehen in `schaefer-konfigurator-live/AGENTS.md`. Ordnerübersicht: [`ORDNER.md`](ORDNER.md).

## Git

Jakob arbeitet am MacBook und am Windows-Laptop; GitHub (`JHeinbach/Schaefer_Konfigurator`) ist die gemeinsame Quelle.

- Vor dem Start `git fetch --prune` und `git pull --ff-only`.
- Änderungen auf einem Branch (`feat/…`, `fix/…`, `docs/…`) mit Pull Request nach `main`; nach jeder abgeschlossenen Änderung committen und pushen.
- Am Ende einen kurzen Eintrag oben in [`STATUS.md`](STATUS.md) ergänzen (was, Prüfungen, Branch/PR).

## Nicht ins Repository

`schaefer-konfigurator-live/.env.local`, `.env.quelle`, `data/pglite*/`, `data/kopie-stand.json` und andere lokale Daten bleiben auf dem Gerät (`.gitignore`). Fehlen sie, überträgt Jakob sie selbst; danach im Live-Ordner `npm install` und `npm run daten:holen`.
