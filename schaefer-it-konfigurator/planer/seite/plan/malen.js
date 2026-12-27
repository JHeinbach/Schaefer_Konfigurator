/* =====================================================================
   Grundriss auf die Zeichenfläche (Canvas) bringen. Formen: siehe zeichnung.js
   ---------------------------------------------------------------------
   malen(ctx, gruppen, { s (Bildpunkte je mm), ox, oz (Lage des Nullpunkts), dpr, palette, sicht: Kasten, neu })
   Linien und Marken haben feste Breite in Bildpunkten, Schrift wächst mit dem Maßstab bis zu einer Höchstgröße und fällt weg, wenn sie unlesbar würde.
   ===================================================================== */
const SCHRIFT = "'Open Sans', system-ui, sans-serif";
const RAD = Math.PI / 180;
const breiten = new Map();
/** Nach dem Laden der Schrift neu messen */
export const schriftNeu = () => breiten.clear();
/** Text auf eine Breite in Bildpunkten kürzen; gemerkt, denn Messen ist teuer */
function kuerzen(ctx, text, font, breit) {
  const key = `${font}|${text}|${Math.round(breit)}`;
  let t = breiten.get(key);
  if (t !== undefined) return t;
  if (breiten.size > 4000) breiten.clear();
  t = text;
  if (ctx.measureText(t).width > breit) {
    while (t.length > 1 && ctx.measureText(`${t}…`).width > breit) t = t.slice(0, -1);
    t = t.length > 1 ? `${t.trimEnd()}…` : '';
  }
  breiten.set(key, t);
  return t;
}
/* ---------- Vorlage ---------- */
const bilder = new Map();
function bildVon(adresse, neu) {
  let b = bilder.get(adresse);
  if (!b) {
    if (bilder.size > 6) bilder.clear();
    b = new Image();
    b.src = adresse;
    b.decode().then(neu, () => {});
    bilder.set(adresse, b);
  }
  return b.complete && b.naturalWidth ? b : null;
}
const pfade = new Map();
function pfadVon(d) {
  if (!pfade.has(d)) {
    if (pfade.size > 200) pfade.clear();
    pfade.set(d, new Path2D(d));
  }
  return pfade.get(d);
}
export function vorlageMalen(ctx, v, s, palette, neu, deckkraft = v.deckkraft) {
  ctx.save();
  ctx.globalAlpha = deckkraft;
  ctx.translate(v.x, v.z);
  ctx.rotate(-v.dreh * RAD);
  ctx.scale(v.mm, v.mm);
  ctx.translate(-v.breite / 2, -v.hoehe / 2);
  if (v.art === 'bild') {
    const b = bildVon(v.bild, neu);
    if (b) ctx.drawImage(b, 0, 0, v.breite, v.hoehe);
  } else {
    ctx.strokeStyle = palette.vorlage;
    ctx.lineWidth = 1 / (s * v.mm);
    for (const e of v.ebenen) if (e.an) ctx.stroke(pfadVon(e.d));
  }
  ctx.restore();
}

/* ---------- Formen ---------- */
function form(ctx, f, s, palette, dreh) {
  if (f.ab && s < f.ab) return;
  const farbe = n => palette[n] || n;
  if (f.t === 't' || f.t === 'c') {
    ctx.save();
    ctx.translate(f.x, f.z);
    ctx.rotate(dreh * RAD); // Schrift steht aufrecht
    if (f.laengs === 'z') ctx.rotate(-Math.PI / 2);
    if (f.mit) {
      const w = ((-dreh % 360) + 540) % 360 - 180;
      ctx.rotate((w > 90 || w <= -90 ? w + 180 : w) * RAD);
    }
    ctx.scale(1 / s, 1 / s);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (f.t === 'c') {
      const w = -dreh * RAD;
      const [cx, cy] = [Math.cos(w) * f.weg * 30, Math.sin(w) * f.weg * 30];
      ctx.fillStyle = farbe('chip');
      ctx.beginPath();
      ctx.arc(cx, cy, 10.5, 0, 7);
      ctx.fill();
      ctx.fillStyle = farbe('chiptext');
      ctx.font = `600 11px ${SCHRIFT}`;
      ctx.fillText(f.text, cx, cy + 0.5);
    } else {
      const h = Math.min(f.max || 99, f.h * s);
      if (h >= (f.min || 6) - (f.max && f.h * s > f.max ? 99 : 0)) {
        ctx.font = `${f.fett ? 600 : 400} ${h.toFixed(1)}px ${SCHRIFT}`;
        const t = f.breit ? kuerzen(ctx, f.text, ctx.font, f.breit * s) : f.text;
        ctx.fillStyle = farbe(f.f || 'text');
        if (t) ctx.fillText(t, 0, (f.um || 0) * h * 1.12);
      }
    }
    ctx.restore();
    return;
  }
  ctx.beginPath();
  if (f.t === 'b') ctx.arc(f.x, f.z, f.r, f.von * RAD, f.bis * RAD);
  else {
    if (f.um) { ctx.save(); ctx.translate(f.um[0], f.um[1]); ctx.rotate(-f.um[2] * RAD); }
    for (const p of f.t === 'v' ? f.p : [f.p]) {
      ctx.moveTo(p[0], p[1]);
      for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
      if (f.zu || f.t === 'v') ctx.closePath();
    }
  }
  if (f.f) {
    ctx.globalAlpha = f.a ?? 1;
    ctx.fillStyle = farbe(f.f);
    ctx.fill('evenodd');
    ctx.globalAlpha = 1;
  }
  if (f.s) {
    ctx.globalAlpha = f.sa ?? 1;
    ctx.strokeStyle = farbe(f.s);
    ctx.lineWidth = (f.b || 1) / s;
    ctx.setLineDash(f.strich ? f.strich.map(x => x / s) : []);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (f.um) ctx.restore();
}

export function malen(ctx, gruppen, { s, ox, oz, dpr, palette, sicht, neu }) {
  for (const g of gruppen) {
    if (g.r && sicht && (g.x + g.r < sicht.x0 || g.x - g.r > sicht.x1 || g.z + g.r < sicht.z0 || g.z - g.r > sicht.z1)) continue;
    const w = -g.dreh * RAD;
    const c = Math.cos(w) * s * dpr;
    const q = Math.sin(w) * s * dpr;
    ctx.setTransform(c, q, -q, c, (ox + g.x * s) * dpr, (oz + g.z * s) * dpr);
    if (g.vorlage) vorlageMalen(ctx, g.vorlage, s, palette, neu);
    for (const f of g.l) form(ctx, f, s, palette, g.dreh);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.setLineDash([]);
}
