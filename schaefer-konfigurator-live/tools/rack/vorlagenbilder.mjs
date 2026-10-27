/* =====================================================================
   SCHÄFER Konfigurator Live – Rack-Vorlagenbilder neu erzeugen („node tools/rack/vorlagenbilder.mjs“)
   ---------------------------------------------------------------------
   Inhalt
     1. Headless-Chrome starten und über das DevTools-Protokoll steuern (keine zusätzliche Abhängigkeit)
     2. Je Vorlage: alle festen Ansichten (2.160 × 900 + Vorschaubild 276 × 156) und das freigestellte
        Kartenbild (560 × 432) mit der echten Bühne des Rack-Konfigurators rendern
     3. Schreiben nach rack/assets/views/<Vorlage>/, rack/assets/thumbs/cut-preset-<Vorlage>.webp und
        rack/assets/views/manifest.json (Version = SHOT_VERSION aus rack/src/73-ui-shell.js)

   Voraussetzung: lokaler Server mit offenem Rack-Bereich, z. B.
     RACK_OEFFENTLICH=1 PORT=5202 node server/local.js
   Aufruf:
     node tools/rack/vorlagenbilder.mjs [--url http://localhost:5202/rack] [--nur srvRow,coloRow] [--chrome <Pfad>]
   Nach Änderungen an Modell, Licht oder Kamera: SHOT_VERSION erhöhen und dieses Werkzeug laufen lassen.
   ===================================================================== */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ASSETS = path.join(ROOT, 'rack', 'assets');
const arg = (/** @type {string} */ k, /** @type {string} */ d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const URL_RACK = arg('--url', 'http://localhost:5202/rack');
const NUR = arg('--nur', '');
const CHROME = arg('--chrome', process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'google-chrome');
const PORT = 9300 + Math.floor(Math.random() * 400);
const wait = (/** @type {number} */ ms) => new Promise(r => setTimeout(r, ms));

/* 1. Chrome und DevTools-Verbindung */
const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'rk-vorlagen-'));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profil}`, '--use-angle=metal', '--enable-gpu',
  '--ignore-gpu-blocklist', '--window-size=1600,1000', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
let beendet = false;
const beenden = () => { if (beendet) return; beendet = true; try { chrome.kill(); } catch { /* bereits beendet */ } };
const aufraeumen = () => { try { fs.rmSync(profil, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* Chrome hält noch Dateien – temporärer Ordner bleibt */ } };
process.on('exit', beenden);

/** @type {any} */
let ws = null; let seq = 0; const offen = new Map();
async function verbinden() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find((/** @type {any} */ t) => t.type === 'page');
      if (page) { ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; }); break; }
    } catch { /* Chrome startet noch */ }
    await wait(250);
  }
  if (!ws) throw new Error('Chrome-DevTools nicht erreichbar');
  ws.onmessage = (/** @type {any} */ e) => { const m = JSON.parse(e.data); if (m.id && offen.has(m.id)) { const p = offen.get(m.id); offen.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); } };
}
const cdp = (/** @type {string} */ method, params = {}) => new Promise((res, rej) => { const id = ++seq; offen.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
async function js(/** @type {string} */ expr) {
  const r = /** @type {any} */ (await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }));
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
}

/* 2. Rendern in der Seite */
const SEITE = `
window.__rkGen = {
  wait: ms => new Promise(r => setTimeout(r, ms)),
  url: (cv, q) => cv.toDataURL('image/webp', q),
  thumb(cv, tw, th) { const c = document.createElement('canvas'); c.width = tw; c.height = th; const sc = Math.max(tw / cv.width, th / cv.height), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(cv, (tw - cv.width * sc) / 2, (th - cv.height * sc) / 2, cv.width * sc, cv.height * sc); return c; },
  async setState(k) {
    const RK = window.RK; RK.App.project = null; window.__noBackground = true;
    const before = RK.Stage.root.children[0];
    const st = { ...structuredClone(RK.DEFAULT_STATE), ...structuredClone(RK.PRESETS[k].state), preset: k };
    RK.set(() => RK.normalize(st), { fit: true, quiet: true });
    for (let i = 0; i < 300 && (RK.Stage.root.children[0] === before || RK.App.building); i++) await this.wait(60);
    await this.wait(600); RK.Stage.setDoors && RK.Stage.setDoors('closed', true); await this.wait(300);
  },
  async view(id) { const cv = await window.RK.Stage.renderShot(id, 2160, 900, { samples: 32, chunk: 4, allowPaused: true }); if (!cv) throw new Error('Ansicht ' + id + ' nicht gerendert (Pose: ' + !!window.RK.Stage.shotPose(id, 2.4) + ', Kontext verloren: ' + window.RK.Stage.renderer.getContext().isContextLost() + ')'); return { full: this.url(cv, 0.92), thumb: this.url(this.thumb(cv, 276, 156), 0.86) }; },
  async cut() {
    const RK = window.RK; RK.Stage.applyShot('hero', { dur: 0 }); await this.wait(400);
    const b = await RK.Stage.renderBlob(1120, 864, { transparent: true, samples: 32 });
    return await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });
  },
};
true`;
const schreiben = (/** @type {string} */ datei, /** @type {string} */ dataUrl) => { fs.mkdirSync(path.dirname(datei), { recursive: true }); fs.writeFileSync(datei, Buffer.from(dataUrl.split(',')[1], 'base64')); };

/* 3. Ablauf */
await verbinden();
await cdp('Page.enable'); await cdp('Runtime.enable');
await cdp('Page.navigate', { url: URL_RACK });
for (let i = 0; i < 120 && !(await js('!!(window.RK && window.RK.Stage && window.RK.App && window.RK.App.state)').catch(() => false)); i++) await wait(500);
if (!(await js('!!window.RK'))) throw new Error(`Rack-Konfigurator unter ${URL_RACK} nicht geladen (RACK_OEFFENTLICH=1 gesetzt?)`);
await js(SEITE);
const version = await js('window.RK.Shell.views.version');
const ansichten = /** @type {string[]} */ (await js('window.RK.Shell.views.list.map(v => v.id)'));
const alle = /** @type {string[]} */ (await js('Object.keys(window.RK.PRESETS)'));
const vorlagen = NUR ? alle.filter(k => NUR.split(',').includes(k)) : alle;
const manPfad = path.join(ASSETS, 'views', 'manifest.json');
const alt = fs.existsSync(manPfad) ? JSON.parse(fs.readFileSync(manPfad, 'utf8')) : null;
const manifest = { version, ext: 'webp', w: 2160, h: 900, hq: false, entries: alt && alt.version === version ? alt.entries : {} };
console.log(`Version ${version}: ${vorlagen.length} Vorlagen × ${ansichten.length} Ansichten`);
for (const k of vorlagen) {
  const t0 = Date.now();
  await js(`window.__rkGen.setState(${JSON.stringify(k)})`);
  for (const v of ansichten) {
    const r = await js(`window.__rkGen.view(${JSON.stringify(v)})`);
    schreiben(path.join(ASSETS, 'views', k, `${v}.webp`), r.full);
    schreiben(path.join(ASSETS, 'views', k, `${v}-t.webp`), r.thumb);
  }
  const png = Buffer.from((await js('window.__rkGen.cut()')).split(',')[1], 'base64');
  await sharp(png).resize(560, 432, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 88, alphaQuality: 95 }).toFile(path.join(ASSETS, 'thumbs', `cut-preset-${k}.webp`));
  for (const [key, e] of Object.entries(manifest.entries)) if (/** @type {any} */ (e).dir === k) delete manifest.entries[key];
  manifest.entries[await js('window.RK.Shell.views.keyFor(1.5)')] = { dir: k, name: await js(`window.RK.PRESETS[${JSON.stringify(k)}].name`) };
  fs.writeFileSync(manPfad, JSON.stringify(manifest, null, 1) + '\n');
  console.log(`  ${k}: ${Math.round((Date.now() - t0) / 1000)} s`);
}
console.log('fertig');
beenden();
await new Promise(r => { chrome.once('exit', r); setTimeout(r, 3000); });
aufraeumen();
process.exit(0);
