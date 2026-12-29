/* Rendert die Bilder der Raumvorlagen für die Startseite des IT-Planers (planer/bilder/vorlage-<id>.webp) aus denselben 3D-Modellen.
   Aufruf: npm run vorlagenbilder. Voraussetzung wie bei startbilder.mjs: laufender Server (ADRESSE, sonst http://localhost:5200), Playwright (PLAYWRIGHT: Datei neben node_modules), GRAFIKKARTE=1 rechnet auf dem Mac mit der Grafikkarte */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import sharp from 'sharp';

const ZIEL = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'planer', 'bilder');
const adresse = process.env.ADRESSE || 'http://localhost:5200';
const { chromium } = createRequire(process.env.PLAYWRIGHT || import.meta.url)('playwright');
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--mute-audio', '--ignore-gpu-blocklist', ...(process.env.GRAFIKKARTE ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])] });
fs.mkdirSync(ZIEL, { recursive: true });
const seite = await browser.newPage({ viewport: { width: 1200, height: 750 } });
seite.on('pageerror', e => { console.log('FEHLER', e.message); process.exitCode = 1; });
await seite.goto(`${adresse}/planer`);
await seite.waitForSelector('.start-karte');
const nur = process.argv.slice(2);
const ids = (await seite.evaluate(async () => (await import('/planer/kern/vorlagen.js')).RAUM_VORLAGEN.map(v => v[0]))).filter(id => !nur.length || nur.includes(id));
for (const id of ids) {
  const daten = await seite.evaluate(async vorlage => {
    const [{ neuesProjekt }, { ausfuehren }, { holeMotor }] = await Promise.all([import('/planer/kern/modell.js'), import('/planer/kern/befehle.js'), import('/planer/seite/szene/motor.js')]);
    const { api, groesse } = holeMotor();
    if (!api.canvas.isConnected) { const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;z-index:999'; document.body.append(d); holeMotor().einhaengen(d); }
    groesse(1200, 750);
    const p = ausfuehren(neuesProjekt(), 'raum.neu', { vorlage }).projekt;
    api.raumZeigen(p, p.raeume[0], {});
    await api.einpassen(null, { richtung: [0.62, 0.62, 1], luft: 1.1, dauer: 0 });
    for (let i = 0; i < 60; i++) { const { anders, offen } = api.nah.pflegen(api.camera); if (!anders && !offen) break; }
    api.neuZeichnen(true);
    await new Promise(f => setTimeout(f, 600));
    const blob = await api.foto({ breite: 1600, hoehe: 1000, hintergrund: null });
    return new Promise(f => { const l = new FileReader(); l.onload = () => f(l.result); l.readAsDataURL(blob); });
  }, id);
  const datei = path.join(ZIEL, `vorlage-${id}.webp`);
  await sharp(Buffer.from(daten.split(',')[1], 'base64')).resize(800).webp({ quality: 84 }).toFile(datei);
  console.log('ok', id, `${Math.round(fs.statSync(datei).size / 1024)} KB`);
}
await browser.close();
