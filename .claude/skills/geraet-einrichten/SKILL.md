---
name: geraet-einrichten
description: Ein Gerät (MacBook oder Windows-Laptop) einmalig für den SCHÄFER-Konfigurator einrichten – automatischer GitHub-Abgleich beim Sitzungsstart. Verwenden, wenn der Git-Abgleich-Hook fehlt oder ein Gerät neu aufgesetzt wird.
---

# Gerät einrichten (einmalig pro Gerät)

Automatischer GitHub-Abgleich bei jedem Start einer Claude-Sitzung und persönliche Sync-Regeln in `~/.claude/`:

```bash
node tools/geraete-sync/einrichten.mjs
```

Das Skript kopiert `tools/geraete-sync/git-sync.mjs` nach `~/.claude/hooks/`, trägt den SessionStart-Hook in `~/.claude/settings.json` ein (bestehende Einstellungen bleiben, Sicherung als `.vor-geraete-sync.bak`) und ergänzt `~/.claude/CLAUDE.md`. Mehrfaches Ausführen ist unbedenklich. Der Hook zieht nur per Fast-Forward bei sauberem Arbeitsstand; bei lokalen Änderungen oder auseinandergelaufenen Ständen meldet er nur.
