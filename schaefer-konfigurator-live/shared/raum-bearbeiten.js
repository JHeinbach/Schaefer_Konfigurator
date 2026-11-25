/* =====================================================================
   Raumplaner – Grundriss bearbeiten (reine Funktionen auf dem Raum, ohne Oberfläche)
   ---------------------------------------------------------------------
   Läuft in Browser und Tests. Alle Funktionen ändern den übergebenen Raum; Verlauf und Anzeige macht die Seite.
   Inhalt
     1. Punkt fangen beim Zeichnen von Wänden (Ecken, Wände, rechte Winkel, Fluchten, Raster)
     2. Kontur ändern: Zwischenwände und Öffnungen gehen mit; Ecke einfügen/entfernen, Wand verschieben, Länge setzen
     3. Zwischenwände: anlegen, verschieben (angeschlossene Wände folgen), Enden, Abstände, entfernen
     4. Öffnungen: nächste Wand, anlegen, Abstände links/rechts setzen  5. Einbauten und Pfeiler an Wände fangen
   ===================================================================== */
import { raumGeometrie, wandVon, neueId, abstandStrecke, rotFuerFront, TUERARTEN } from './raumplan.js';
import { einbau } from './raum-einbauten.js';

const len = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
const rund = (v, r) => Math.round(v / r) * r;
const proj = (p, w) => { const t = (p.x - w.a.x) * w.dir.x + (p.y - w.a.y) * w.dir.y; return { t, d: (p.x - w.a.x) * w.n.x + (p.y - w.a.y) * w.n.y }; };
const auf = (w, t) => ({ x: w.a.x + w.dir.x * t, y: w.a.y + w.dir.y * t });
const ganz = p => ({ x: Math.round(p.x), y: Math.round(p.y) });
/** Schnitt der Geraden durch p (Richtung d) mit der Wand w; null, wenn parallel */
function schnitt(p, d, w) {
  const den = d.x * w.dir.y - d.y * w.dir.x; if (Math.abs(den) < 1e-6) return null;
  const u = ((w.a.x - p.x) * w.dir.y - (w.a.y - p.y) * w.dir.x) / den, q = { x: p.x + d.x * u, y: p.y + d.y * u };
  return { p: q, t: (q.x - w.a.x) * w.dir.x + (q.y - w.a.y) * w.dir.y, u };
}
/** Linien, an denen Wandenden hängen können: Innenkante der Außenwände und Achsen der Zwischenwände */
const linien = (geo, ohne) => [...geo.segmente.filter(s => !s.bogen), ...geo.innen.filter(w => w.id !== ohne)];

/* 1. Fangen beim Zeichnen; fang = Reichweite in mm (aus der Bildschirmgröße) */
/** @returns {{ p: {x:number,y:number}, art: string, hilfen: {a:any,b:any}[] }} */
export function wandFang(raum, p, { start = null, fang = 200, raster = 50, ohne = null } = {}) {
  const geo = raumGeometrie(raum), punkte = [...raum.punkte, ...geo.innen.filter(w => w.id !== ohne).flatMap(w => [w.a, w.b])], hilfen = [];
  let best = null;
  for (const q of punkte) { const d = len(p, q); if (d < fang && (!best || d < best.d)) best = { d, p: q }; }
  if (best && !(start && len(best.p, start) < 60)) return { p: ganz(best.p), art: 'ecke', hilfen };
  if (start) {
    // rechter Winkel oder 45° zum Anfang
    const dx = p.x - start.x, dy = p.y - start.y, L = Math.hypot(dx, dy), w = Math.atan2(dy, dx), schritt = Math.PI / 4, soll = Math.round(w / schritt) * schritt, recht = Math.round(soll / (Math.PI / 2)) * (Math.PI / 2) === soll;
    if (L > 60 && Math.abs(w - soll) < (recht || Math.abs(Math.sin(2 * soll)) < 0.01 ? 0.16 : 0.07)) {
      const d = { x: Math.cos(soll), y: Math.sin(soll) };
      let treffer = null;
      for (const l of linien(geo, ohne)) { const s = schnitt(start, d, l); if (!s || s.u < 60 || s.t < -5 || s.t > l.laenge + 5) continue; const ab = len(s.p, p); if (ab < fang * 1.4 && (!treffer || ab < treffer.ab)) treffer = { ab, p: s.p }; }
      if (treffer) return { p: ganz(treffer.p), art: 'wand', hilfen: [{ a: start, b: treffer.p }] };
      // Flucht mit einem anderen Punkt, sonst runde Länge
      let laenge = rund(dx * d.x + dy * d.y, raster);
      for (const q of punkte) { const t = (q.x - start.x) * d.x + (q.y - start.y) * d.y; if (Math.abs(t - (dx * d.x + dy * d.y)) < fang * 0.6) { laenge = t; hilfen.push({ a: q, b: { x: start.x + d.x * t, y: start.y + d.y * t } }); break; } }
      return { p: ganz({ x: start.x + d.x * laenge, y: start.y + d.y * laenge }), art: 'winkel', hilfen };
    }
  }
  let w = null;
  for (const l of linien(geo, ohne)) { const { t, d } = proj(p, l); if (t < -fang || t > l.laenge + fang) continue; const ab = Math.abs(d); if (ab < fang && (!w || ab < w.ab)) w = { ab, p: auf(l, Math.max(0, Math.min(l.laenge, rund(t, raster)))) }; }
  if (w) return { p: ganz(w.p), art: 'wand', hilfen };
  let x = rund(p.x, raster), y = rund(p.y, raster);
  for (const q of punkte) { if (Math.abs(q.x - p.x) < fang * 0.6) { x = q.x; hilfen.push({ a: q, b: { x, y } }); break; } }
  for (const q of punkte) { if (Math.abs(q.y - p.y) < fang * 0.6) { y = q.y; hilfen.push({ a: q, b: { x, y } }); break; } }
  return { p: ganz({ x, y }), art: 'frei', hilfen };
}

/* 2. Kontur ändern; Zwischenwände bleiben an ihrer Außenwand, Öffnungen an ihrer Stelle */
export function konturAendern(raum, fn) {
  const geo = raumGeometrie(raum), hang = [];
  for (const w of geo.innen) for (const e of ['a', 'b']) {
    const s = geo.wande.filter(x => !x.bogen).map(x => ({ x, ab: abstandStrecke(w[e], x.a, x.b) })).sort((p, q) => p.ab - q.ab)[0];
    if (s && s.ab < 30) hang.push({ id: w.id, e, ka: s.x.a, kb: s.x.b, kante: s.x.i, dir: w.dir, t: proj(w[e], s.x).t / s.x.laenge });
  }
  const stellen = (raum.oeffnungen || []).filter(o => typeof o.wand === 'number').map(o => ({ o, kante: o.wand, von: raum.punkte[o.wand], bis: raum.punkte[(o.wand + 1) % raum.punkte.length], p: geo.wande[o.wand] && !geo.wande[o.wand].bogen ? auf(geo.wande[o.wand], o.pos) : null, dir: geo.wande[o.wand]?.dir }));
  fn(raum);
  delete raum.vorlage; delete raum.vorlageWerte;
  const neu = raumGeometrie(raum);
  // Eckpunkte behalten ihre Objekt-Identität – so ist jede Kante nach Einfügen/Entfernen wiederzufinden
  const kanteVon = (a, b) => { const i = raum.punkte.indexOf(a), j = raum.punkte.indexOf(b); return i >= 0 && (j === (i + 1) % raum.punkte.length) ? i : -1; };
  for (const h of hang) {
    const w = raum.innenwaende.find(x => x.id === h.id); if (!w) continue;
    const alt = w[h.e];
    let k = neu.wande[kanteVon(h.ka, h.kb)];
    if (!k) k = neu.wande.filter(x => !x.bogen).map(x => ({ x, ab: abstandStrecke(alt, x.a, x.b) })).sort((p, q) => p.ab - q.ab)[0]?.x;
    if (!k || k.bogen) continue;
    const s = schnitt(h.e === 'a' ? w.b : w.a, h.dir, k);
    w[h.e] = ganz(s && s.t > -1 && s.t < k.laenge + 1 ? s.p : auf(k, Math.max(0, Math.min(1, h.t)) * k.laenge));
  }
  for (const { o, von, bis, p, dir } of stellen) {
    const i = kanteVon(von, bis); if (i < 0) continue;
    o.wand = i;
    // Türen und Fenster bleiben an ihrem Ort, auch wenn die Wand am Anfang länger oder kürzer wird
    const w = neu.wande[i]; if (!p || w.bogen || dir.x * w.dir.x + dir.y * w.dir.y < 0.999) continue;
    const b = Math.min(o.breite, w.laenge); o.pos = Math.round(Math.max(b / 2, Math.min(w.laenge - b / 2, proj(p, w).t)));
  }
}
/** Öffnungen nach dem Einfügen/Entfernen einer Ecke über ihre Lage wiederfinden */
function oeffnungenHalten(raum, fn) {
  const geo = raumGeometrie(raum), m = (raum.oeffnungen || []).filter(o => typeof o.wand === 'number').map(o => { const w = geo.wande[o.wand]; return w ? { o, p: auf(w, o.pos), bogen: w.bogen, i: o.wand } : null; }).filter(x => x !== null);
  fn();
  const neu = raumGeometrie(raum);
  for (const { o, p } of m) {
    const w = neu.wande.map(x => ({ x, ab: x.bogen ? Math.min(...x.punkte.map(q => len(p, q))) : abstandStrecke(p, x.a, x.b) })).sort((a, b) => a.ab - b.ab)[0].x;
    o.wand = w.i; if (!w.bogen) o.pos = Math.round(Math.max(Math.min(o.breite, w.laenge) / 2, Math.min(w.laenge - Math.min(o.breite, w.laenge) / 2, proj(p, w).t)));
  }
}
export const eckeEinfuegen = (raum, i) => oeffnungenHalten(raum, () => { const a = raum.punkte[i], b = raum.punkte[(i + 1) % raum.punkte.length]; raum.punkte.splice(i + 1, 0, { x: rund((a.x + b.x) / 2, 10), y: rund((a.y + b.y) / 2, 10) }); delete raum.vorlage; });
export const eckeEntfernen = (raum, i) => { if (raum.punkte.length > 3) oeffnungenHalten(raum, () => { raum.punkte.splice(i, 1); delete raum.vorlage; }); };
/** Außenwand i um d (mm, nach innen positiv) parallel verschieben */
export function aussenwandVerschieben(raum, i, d) {
  konturAendern(raum, r => { const w = raumGeometrie(r).wande[i], n = r.punkte.length; for (const k of [i, (i + 1) % n]) { r.punkte[k].x = Math.round(r.punkte[k].x + w.n.x * d); r.punkte[k].y = Math.round(r.punkte[k].y + w.n.y * d); } });
}
/** Länge einer Außenwand genau setzen: die Ecken bis zur gegenüberliegenden Wand wandern mit */
export function wandLaengeSetzen(raum, i, L) {
  konturAendern(raum, r => {
    const g = raumGeometrie(r), w = g.wande[i], d = L - w.laenge, n = r.punkte.length;
    let j = -1; for (let k = 1; k < n; k++) { const x = g.wande[(i + k) % n]; if (!x.bogen && x.dir.x * w.dir.x + x.dir.y * w.dir.y < -0.99) { j = (i + k) % n; break; } }
    const bis = j < 0 ? 1 : (j - i + n) % n;
    for (let k = 1; k <= bis; k++) { const p = r.punkte[(i + k) % n]; p.x = Math.round(p.x + w.dir.x * d); p.y = Math.round(p.y + w.dir.y * d); }
  });
}

/* 3. Zwischenwände */
export function innenwandNeu(raum, a, b, { dicke = 115, art = 'wand' } = {}) {
  if (len(a, b) < 100) return null;
  const w = { id: neueId('iw'), a: ganz(a), b: ganz(b), dicke, art, ...(art === 'halbhoch' ? { hoehe: 1100 } : {}) };
  (raum.innenwaende ||= []).push(w); return w;
}
/** Enden anderer Zwischenwände, die an dieser Wand hängen */
export function angeschlossen(raum, id) {
  const w = raum.innenwaende.find(x => x.id === id); if (!w) return [];
  return raum.innenwaende.filter(x => x.id !== id).flatMap(x => ['a', 'b'].filter(e => abstandStrecke(x[e], w.a, w.b) < (w.dicke || 115) / 2 + 12).map(e => ({ id: x.id, e })));
}
/** Parallel verschieben; mit = vorher gemerkte angeschlossene Enden (angeschlossen()) */
export function innenwandVerschieben(raum, id, dx, dy, mit = angeschlossen(raum, id)) {
  const w = raum.innenwaende.find(x => x.id === id); if (!w) return;
  w.a = ganz({ x: w.a.x + dx, y: w.a.y + dy }); w.b = ganz({ x: w.b.x + dx, y: w.b.y + dy });
  for (const m of mit) { const x = raum.innenwaende.find(q => q.id === m.id); if (x) x[m.e] = ganz({ x: x[m.e].x + dx, y: x[m.e].y + dy }); }
}
/** Lichter Abstand einer Zwischenwand zur nächsten Wand auf jeder Seite (gemessen in der Wandmitte) */
export function wandAbstaende(raum, id) {
  const geo = raumGeometrie(raum), w = geo.innen.find(x => x.id === id); if (!w) return [];
  const m = auf(w, w.laenge / 2);
  return [1, -1].map(s => {
    const n = { x: w.n.x * s, y: w.n.y * s }; let best = null;
    for (const f of geo.wandflaechen) {
      if (f.innenwand === id || f.bogen || Math.abs(f.dir.x * w.dir.x + f.dir.y * w.dir.y) < 0.5) continue;
      const q = schnitt(m, n, f); if (!q || q.u < w.dicke / 2 - 1 || q.t < -5 || q.t > f.laenge + 5) continue;
      if (!best || q.u < best.u) best = q;
    }
    return best ? { seite: s, abstand: best.u - w.dicke / 2, von: { x: m.x + n.x * w.dicke / 2, y: m.y + n.y * w.dicke / 2 }, bis: best.p, n } : null;
  }).filter(x => x !== null);
}
export function wandAbstandSetzen(raum, id, seite, ziel) {
  const a = wandAbstaende(raum, id).find(x => x.seite === seite); if (!a) return;
  const d = a.abstand - ziel; innenwandVerschieben(raum, id, a.n.x * d, a.n.y * d);
}
export function innenwandLaenge(raum, id, L) {
  const w = raum.innenwaende.find(x => x.id === id), alt = len(w.a, w.b); if (!(L > 100) || !alt) return;
  // Das freie Ende wandert; hängen beide Enden an einer Wand, wandert das Ende b
  const geo = raumGeometrie(raum), haengt = p => linien(geo, id).some(l => abstandStrecke(p, l.a, l.b) < (l.dicke || 0) / 2 + 15), e = !haengt(w.b) || haengt(w.a) ? 'b' : 'a', o = e === 'b' ? 'a' : 'b';
  const f = L / alt; w[e] = ganz({ x: w[o].x + (w[e].x - w[o].x) * f, y: w[o].y + (w[e].y - w[o].y) * f });
}
export function innenwandEntfernen(raum, id) {
  raum.innenwaende = raum.innenwaende.filter(w => w.id !== id);
  raum.oeffnungen = raum.oeffnungen.filter(o => o.wand !== id);
}

/* 4. Öffnungen */
/** Nächste gerade Wand zu einem Punkt; ab = Abstand zum Wandkörper */
export function naechsteWand(raum, p, max = Infinity) {
  const geo = raumGeometrie(raum), t = raum.wandstaerke || 240; let best = null;
  for (const w of [...geo.wande.filter(x => !x.bogen), ...geo.innen]) {
    const q = proj(p, w), innen = typeof w.i !== 'number';
    const quer = innen ? Math.max(0, Math.abs(q.d) - w.dicke / 2) : q.d > 0 ? q.d : Math.max(0, -q.d - t), laengs = q.t < 0 ? -q.t : Math.max(0, q.t - w.laenge), ab = Math.hypot(quer, laengs);
    if (ab <= max && (!best || ab < best.ab - 0.5)) best = { ab, w, ref: innen ? w.id : w.i, t: Math.max(0, Math.min(w.laenge, q.t)) };
  }
  return best;
}
/** Vorschlag für eine Öffnung an einem Punkt (Vorschau und Anlegen nutzen dasselbe) */
export function oeffnungVorschlag(raum, p, { art, typ, breite, max = 600 } = {}) {
  const n = naechsteWand(raum, p, max); if (!n) return null;
  const std = art === 'tuer' ? TUERARTEN[typ || 'dreh'] : { breite: art === 'fenster' ? 1500 : 1200, hoehe: art === 'fenster' ? 1200 : 2100 };
  const b = Math.min(breite || std.breite, Math.floor(n.w.laenge)); if (b < 300) return null;
  let pos = rund(n.t, 50);
  // Mitte der Wand ist ein beliebtes Ziel
  if (Math.abs(n.t - n.w.laenge / 2) < 90) pos = n.w.laenge / 2;
  pos = Math.round(Math.max(b / 2, Math.min(n.w.laenge - b / 2, pos)));
  return { art, ...(art === 'tuer' ? { typ: typ || 'dreh' } : {}), wand: n.ref, pos, breite: b, hoehe: Math.min(std.hoehe, raum.hoehe || 3000), bruestung: art === 'fenster' ? 900 : 0, anschlag: 'links', richtung: proj(p, n.w).d >= 0 ? 'innen' : 'aussen' };
}
export function oeffnungNeu(raum, v) { const o = { id: neueId('o'), ...v }; raum.oeffnungen.push(o); return o; }
/** Freie Strecke links und rechts der Öffnung bis zum Wandende oder zur nächsten Öffnung */
export function oeffnungAbstaende(raum, o) {
  const w = wandVon(raumGeometrie(raum), o.wand); if (!w) return { links: 0, rechts: 0, laenge: 0 };
  return { links: Math.round(o.pos - o.breite / 2), rechts: Math.round(w.laenge - o.pos - o.breite / 2), laenge: w.laenge };
}
export function oeffnungSetzen(raum, o, feld, wert) {
  const w = wandVon(raumGeometrie(raum), o.wand); if (!w) return;
  const b = feld === 'breite' ? Math.max(300, Math.min(wert, w.laenge)) : o.breite;
  if (feld === 'breite') o.breite = Math.round(b);
  if (feld === 'links') o.pos = wert + b / 2;
  if (feld === 'rechts') o.pos = w.laenge - wert - b / 2;
  o.pos = Math.round(Math.max(b / 2, Math.min(w.laenge - b / 2, o.pos)));
}

/* 5. Einbauten */
export function einbauVorschlag(raum, p, art, { b = einbau(art).b, t = einbau(art).t, rot = 0, fang = 500 } = {}) {
  const geo = raumGeometrie(raum); let best = null;
  if (einbau(art).wand) for (const w of geo.wandflaechen) {
    if (w.bogen) continue;
    const q = proj(p, w); if (q.d < -50 || q.d > fang + t || q.t < 0 || q.t > w.laenge) continue;
    if (!best || q.d < best.d) best = { d: q.d, w, t: q.t };
  }
  if (best) { const s = Math.max(b / 2, Math.min(Math.max(b / 2, best.w.laenge - b / 2), rund(best.t, 50))); return { ...ganz(auf(best.w, s)), rot: rotFuerFront(best.w.n) }; }
  return { x: rund(p.x, 50), y: rund(p.y - t / 2, 50), rot };
}
export function einbauNeu(raum, v, art) { const e = einbau(art), o = { id: neueId('e'), art, x: v.x, y: v.y, rot: v.rot || 0, b: e.b, t: e.t, h: e.h }; (raum.objekte ||= []).push(o); return o; }
