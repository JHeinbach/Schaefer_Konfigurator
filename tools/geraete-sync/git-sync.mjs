// SessionStart-Hook: gleicht das Git-Repo des Arbeitsordners mit GitHub ab,
// bevor Claude weiterarbeitet. Zieht nur per Fast-Forward und nur bei sauberem
// Arbeitsstand; alles andere wird gemeldet, nicht angefasst.
import { execFileSync } from "node:child_process";

let input = {};
try {
  const raw = await new Promise((resolve) => {
    let data = "";
    process.stdin.on("data", (c) => (data += c));
    process.stdin.on("end", () => resolve(data));
    setTimeout(() => resolve(data), 2000);
  });
  const clean = raw.replace(/^﻿/, "").trim();
  if (clean) input = JSON.parse(clean);
} catch {}

const cwd = input.cwd || process.cwd();
const git = (...args) =>
  execFileSync("git", args, { cwd, encoding: "utf8", timeout: 30000, stdio: ["ignore", "pipe", "pipe"] }).trim();
const tryGit = (...args) => {
  try { return git(...args); } catch { return null; }
};

function report(userMsg, contextMsg = userMsg) {
  process.stdout.write(JSON.stringify({
    systemMessage: `GitHub-Abgleich: ${userMsg}`,
    hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: `GitHub-Abgleich beim Sitzungsstart: ${contextMsg}` },
  }));
  process.exit(0);
}

if (tryGit("rev-parse", "--is-inside-work-tree") !== "true") process.exit(0);
if (!tryGit("remote")) process.exit(0);

if (tryGit("fetch", "--prune", "--quiet") === null) {
  report("git fetch fehlgeschlagen (offline oder Anmeldung?). Stand NICHT abgeglichen.",
    "git fetch ist fehlgeschlagen. Vor Änderungen den Nutzer informieren und den Abgleich erneut versuchen.");
}

const branch = tryGit("rev-parse", "--abbrev-ref", "HEAD");
const upstream = tryGit("rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{u}");
if (!branch || branch === "HEAD") report("kein Branch ausgecheckt (detached HEAD), nichts gezogen.");
if (!upstream) report(`Branch ${branch} hat keinen Upstream auf GitHub. Vor Arbeitsende pushen (git push -u origin ${branch}).`);

const [ahead, behind] = (tryGit("rev-list", "--left-right", "--count", `HEAD...${upstream}`) || "0 0").split(/\s+/).map(Number);
const dirty = (tryGit("status", "--porcelain", "--untracked-files=no") || "").length > 0;

if (behind === 0 && ahead === 0) report(`${branch} ist aktuell mit ${upstream}.`);
if (behind === 0) report(`${branch} ist ${ahead} Commit(s) vor ${upstream}, noch nicht gepusht.`);
if (ahead > 0) report(`${branch} und ${upstream} sind auseinandergelaufen (${ahead} lokal / ${behind} auf GitHub). Nichts gezogen, bitte klären.`);
if (dirty) report(`${branch} ist ${behind} Commit(s) hinter ${upstream}, aber es gibt lokale Änderungen. Nichts gezogen.`);

if (tryGit("merge", "--ff-only", "--quiet", upstream) === null) {
  report(`Fast-Forward von ${branch} auf ${upstream} fehlgeschlagen. Nichts verändert.`);
}
report(`${behind} neue(n) Commit(s) von ${upstream} in ${branch} übernommen.`);
