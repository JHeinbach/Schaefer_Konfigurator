// Richtet auf diesem Gerät (macOS oder Windows) den GitHub-Abgleich für Claude Code ein:
//   1. kopiert git-sync.mjs nach ~/.claude/hooks/
//   2. trägt den SessionStart-Hook in ~/.claude/settings.json ein (bestehende Einstellungen bleiben)
//   3. ergänzt die persönlichen Sync-Regeln in ~/.claude/CLAUDE.md
// Mehrfach ausführen ist unbedenklich. Aufruf aus dem Repo: node tools/geraete-sync/einrichten.mjs
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const claudeDir = path.join(os.homedir(), ".claude");
const hookFile = path.join(claudeDir, "hooks", "git-sync.mjs");
const settingsFile = path.join(claudeDir, "settings.json");
const claudeMdFile = path.join(claudeDir, "CLAUDE.md");

// 1. Hook-Skript kopieren
fs.mkdirSync(path.dirname(hookFile), { recursive: true });
fs.copyFileSync(path.join(here, "git-sync.mjs"), hookFile);
console.log(`Hook-Skript: ${hookFile}`);

// 2. settings.json zusammenführen
// "node" nur verwenden, wenn es im PATH liegt; sonst den Node dieses Aufrufs fest eintragen.
let nodeCmd = "node";
try {
  execFileSync(process.platform === "win32" ? "where" : "which", ["node"], { stdio: "ignore" });
} catch {
  nodeCmd = process.execPath;
}
const hookPath = hookFile.split(path.sep).join("/");
const hookEntry = {
  type: "command",
  command: nodeCmd,
  args: [hookPath],
  timeout: 45,
  statusMessage: "Gleiche mit GitHub ab...",
};

let settings = {};
if (fs.existsSync(settingsFile)) {
  const raw = fs.readFileSync(settingsFile, "utf8").replace(/^﻿/, "");
  try {
    settings = raw.trim() ? JSON.parse(raw) : {};
  } catch (e) {
    console.error(`Abbruch: ${settingsFile} ist kein gültiges JSON (${e.message}). Bitte zuerst reparieren.`);
    process.exit(1);
  }
  fs.copyFileSync(settingsFile, `${settingsFile}.vor-geraete-sync.bak`);
}
settings.hooks ??= {};
settings.hooks.SessionStart ??= [];
// Frühere Einträge dieses Hooks entfernen, damit er nicht doppelt läuft
const isOurs = (h) => [h.command, ...(h.args ?? [])].some((s) => typeof s === "string" && s.includes("git-sync.mjs"));
settings.hooks.SessionStart = settings.hooks.SessionStart
  .map((group) => ({ ...group, hooks: (group.hooks ?? []).filter((h) => !isOurs(h)) }))
  .filter((group) => group.hooks.length > 0);
settings.hooks.SessionStart.push({ hooks: [hookEntry] });
fs.writeFileSync(settingsFile, JSON.stringify(settings, null, 2) + "\n");
console.log(`SessionStart-Hook eingetragen: ${settingsFile} (Befehl: ${nodeCmd})`);

// 3. Persönliche Regeln in ~/.claude/CLAUDE.md (Abschnitt zwischen Markern, wird bei erneutem Lauf ersetzt)
const START = "<!-- geraete-sync:start -->";
const END = "<!-- geraete-sync:end -->";
const block = `${START}
## GitHub-Abgleich zwischen MacBook und Windows-Laptop

Ich arbeite abwechselnd am MacBook und am Windows-Laptop. GitHub ist die einzige gemeinsame Quelle.

- **Vor jeder Weiterarbeit mit GitHub abgleichen:** \`git fetch --prune\`, dann \`git pull --ff-only\` auf dem aktuellen Branch. Ein SessionStart-Hook (\`~/.claude/hooks/git-sync.mjs\`) erledigt das beim Sitzungsstart automatisch und meldet das Ergebnis. Läuft eine Sitzung länger oder kommt das Ergebnis „nicht abgeglichen“, „auseinandergelaufen“ bzw. „lokale Änderungen“, vor dem ersten Bearbeiten selbst abgleichen oder mich fragen.
- **Nach jeder abgeschlossenen Änderung committen und sofort pushen**, auch Zwischenstände (auf eigenem Branch). Nichts nur lokal liegen lassen.
- Ein Checkout pro Projekt und Gerät; keine zusätzlichen Kopien oder Worktrees anlegen.
- Geheimnisse (\`.env*\`) und lokale Datenbankkopien nie committen.
${END}`;

let md = fs.existsSync(claudeMdFile) ? fs.readFileSync(claudeMdFile, "utf8") : "";
if (md.includes(START) && md.includes(END)) {
  md = md.slice(0, md.indexOf(START)) + block + md.slice(md.indexOf(END) + END.length);
} else {
  md = (md.trim() ? md.trimEnd() + "\n\n" : "# Persönliche Regeln (Jakob, gilt für alle Projekte)\n\n") + block + "\n";
}
fs.writeFileSync(claudeMdFile, md);
console.log(`Regeln ergänzt: ${claudeMdFile}`);

console.log("\nFertig. Wirkt ab der nächsten neuen Claude-Sitzung.");
