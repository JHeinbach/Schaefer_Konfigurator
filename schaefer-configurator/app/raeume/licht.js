/* Inhalt: indirektes Licht an den Raumflächen, weiche Bodenschatten und Fensterlicht.
   Zweiter UV-Satz für den gesamten Raum, unabhängig von den gekachelten Materialtexturen.
   Die Karten entstehen einmal beim Laden. Kein weiterer Licht- oder Schattenpass pro Bild. */
import * as THREE from 'three';

function karte(mesh, boden, zeichnen) {
  const geo = mesh.geometry;
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox, p = geo.attributes.position;
  const unten = boden ? min.z : min.y, h = (boden ? max.z : max.y) - unten, b = max.x - min.x;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = (p.getX(i) - min.x) / b;
    uv[i * 2 + 1] = ((boden ? p.getZ(i) : p.getY(i)) - unten) / h;
  }
  geo.setAttribute('uv1', new THREE.BufferAttribute(uv, 2));
  mesh.material = mesh.material.clone();
  for (const art of ['aoMap', 'lightMap']) {
    const c = document.createElement('canvas'), ao = art === 'aoMap';
    c.width = 512; c.height = boden ? 384 : 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = ao ? '#fff' : '#000';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.scale(c.width / b, -c.height / h);
    ctx.translate(-min.x, -unten - h);
    function fleck(x, y, rx, ry, farbe) {
      ctx.save();
      ctx.translate(x, y); ctx.scale(rx, ry);
      const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      gradient.addColorStop(0, farbe); gradient.addColorStop(1, 'transparent');
      ctx.fillStyle = gradient; ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }
    if (ao) {
      for (const x of [min.x, max.x]) fleck(x, h / 2, 0.66, h * 1.5, '#000a');
      fleck(0, unten, b, 0.45, '#000d');
      if (!boden) fleck(0, h, b, 0.6, '#0009');
    } else ctx.globalCompositeOperation = 'lighter';
    zeichnen(ao, fleck, ctx);
    const map = new THREE.CanvasTexture(c);
    map.channel = 1;
    mesh.material[art] = map;
  }
  mesh.material.lightMapIntensity = 3.8;
}

function fensterlicht(ctx, x, z, schraeg) {
  ctx.save();
  ctx.transform(1, 0, schraeg, 1, x, z);
  // Sprossenteilung; im Abstand zum Fenster werden die Kanten weicher.
  const licht = ctx.createLinearGradient(0, 0, 0, 3.8);
  licht.addColorStop(0, '#ffdda590'); licht.addColorStop(0.65, '#ffe2bb67'); licht.addColorStop(1, '#ffecd700');
  ctx.fillStyle = licht;
  for (let i = 0; i < 4; i++) {
    ctx.filter = 'blur(' + (1.4 + i * 0.95) + 'px)';
    for (let k = 0; k < 4; k++) ctx.fillRect(k * 0.56, i * 0.92, 0.49, 0.82);
  }
  ctx.restore();
}

export function raumlicht({ teil }, name, wandfarbe, bodenfarbe, schatten, leuchten) {
  const wand = teil('rueckwand'), boden = teil('boden');
  karte(wand, false, (ao, fleck) => {
    if (ao) fleck(0, 0.78, 1.14, 1.68, '#0008');
    else for (const licht of leuchten) fleck(...licht);
  });
  karte(boden, true, (ao, fleck, ctx) => {
    if (ao) {
      for (const [x, z, rx, rz] of schatten) fleck(x, z, rx, rz, '#000e');
    } else if (name === 'beton') fensterlicht(ctx, -3.1, 0.18, 0.82);
    else if (name === 'buero') {
      ctx.save(); ctx.transform(0, 1, 1, 0, 0, 0); fensterlicht(ctx, 1, -3.28, -0.37); ctx.restore();
    } else for (const [x] of leuchten) fleck(x, 0.32, 1.6, 1.54, '#ffe5ba24');
  });
  wand.material.color.set(wandfarbe);
  boden.material.color.set(bodenfarbe);
  for (const seite of ['wand-links', 'wand-rechts']) teil(seite).material.color.set(wandfarbe);
}
