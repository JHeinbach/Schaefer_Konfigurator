/* Rendert die Bilder der Produktauswahl aus den 3D-Modellen (freigestellt, WebP) nach produkte/<id>/bilder/.
   Aufruf: npm run startbilder [-- id …]. Voraussetzung: laufender Server (ADRESSE, sonst http://localhost:5200), Playwright und ein Chrome-Browser (CHROME). Danach npm run produkte. */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module'; import sharp from 'sharp';
import { STARTBILDER } from './pakete/startbilder.mjs';
const P = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'produkte'), ids = process.argv.slice(2), adresse = process.env.ADRESSE || 'http://localhost:5200';
const { chromium } = createRequire(process.env.PLAYWRIGHT || import.meta.url)('playwright'), browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
for (const [id, l] of Object.entries(STARTBILDER)) { if (ids.length && !ids.includes(id)) continue;
  for (const [name, , werte, { richtung = [0.62, 0.2, 1], offen = false } = {}] of l) {
    const seite = await browser.newPage({ viewport: { width: 500, height: 400 } }); await seite.addInitScript(() => { const o = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => (window.__halt ? 0 : o(f)); });
    try {
      await seite.goto(`${adresse}/${id}?${new URLSearchParams(Object.keys(werte).length ? werte : { start: 1 })}`); await seite.waitForFunction(() => window.__ks && window.__ks.S.gruppe && !window.__ks.bau(), null, { timeout: 90000, polling: 200 });
      const daten = await seite.evaluate(async ([ri, auf]) => { window.__halt = true; const B = window.__ks.Stage, V = B.camera.position.constructor; B.setDoors(auf ? 'open' : 'closed', true, true); const box = window.__ks.S.gruppe, min = new V(1e9, 1e9, 1e9), max = new V(-1e9, -1e9, -1e9), p = new V(); box.updateMatrixWorld(true);
        box.traverse(o => { if (!o.isMesh || !o.visible) return; o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox, n = o.isInstancedMesh ? o.count : 1, m = o.matrixWorld.clone(); for (let i = 0; i < n; i++) { if (o.isInstancedMesh) { o.getMatrixAt(i, m); m.premultiply(o.matrixWorld); } for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) { p.set(x, y, z).applyMatrix4(m); min.min(p); max.max(p); } } });
        // Kleinster Abstand, bei dem alle Ecken des Hüllquaders ins Bild passen
        const ziel = min.clone().add(max).multiplyScalar(0.5), d = new V(...ri).normalize(), r = new V(0, 1, 0).cross(d).normalize(), h = d.clone().cross(r), fov = Math.tan(B.camera.fov * Math.PI / 360), w = max.x - min.x + max.z - min.z, hoch = max.y - min.y > w * 0.8, [bw, bh] = hoch ? [1000, 1500] : [1500, 1000], fx = fov * bw / bh; let a = 0;
        for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) { const e = new V(x, y, z).sub(ziel); a = Math.max(a, Math.abs(e.dot(r)) / fx + e.dot(d), Math.abs(e.dot(h)) / fov + e.dot(d)); } a *= 1.04;
        const blob = await B.renderBlob(bw, bh, { pose: { position: ziel.clone().add(d.multiplyScalar(a)), target: ziel }, samples: 8, transparent: true }); return await new Promise(f => { const l2 = new FileReader(); l2.onload = () => f(l2.result); l2.readAsDataURL(blob); }); }, [richtung, offen]);
      const ordner = path.join(P, id, 'bilder'); fs.mkdirSync(ordner, { recursive: true }); await sharp(Buffer.from(daten.split(',')[1], 'base64')).trim().resize({ width: 1000, height: 900, fit: 'inside', withoutEnlargement: true }).webp({ quality: 86 }).toFile(path.join(ordner, `start-${name}.webp`)); console.log(id, name);
    } catch (e) { console.log('FEHLER', id, name, e.message.slice(0, 200)); process.exitCode = 1; } await seite.close(); } }
await browser.close();
