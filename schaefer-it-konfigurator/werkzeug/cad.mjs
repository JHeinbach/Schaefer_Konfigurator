/* Baut die Zukaufteile als CAD-Körper (werkzeug/cad/*.py) mit FreeCAD/OpenCascade: Netze und STEP-Körper nach bau/koerper/, einzelne STEP-Dateien nach cad/step/.
   Aufruf: npm run cad [-- elock griff …]. FREECAD: Pfad zum Python von FreeCAD, sonst der übliche Ort auf dem Mac. Danach npm run produkte. */
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const O = path.join(path.dirname(fileURLToPath(import.meta.url)), 'cad'), PY = process.env.FREECAD || '/Applications/FreeCAD.app/Contents/Resources/bin/python', nur = process.argv.slice(2);
if (!fs.existsSync(PY)) { console.log('FreeCAD nicht gefunden. Bitte FREECAD auf das Python von FreeCAD setzen.'); process.exit(1); }
const l = fs.readdirSync(O).filter(f => f.endsWith('.py') && f !== 'basis.py' && (!nur.length || nur.includes(f.slice(0, -3))));
await Promise.all(l.map(f => new Promise(ok => { const p = spawn(PY, [f, '-v'], { cwd: O }); let t = ''; for (const s of [p.stdout, p.stderr]) s.on('data', d => { t += d; }); p.on('close', c => { console.log(`${c ? 'FEHLER' : 'ok'} ${f}\n${t.trimEnd()}`); if (c) process.exitCode = 1; ok(); }); })));
