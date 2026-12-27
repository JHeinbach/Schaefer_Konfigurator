/* =====================================================================
   DXF lesen (ASCII, R12 bis heute): Linien, Polylinien, Kreise, Bögen, Ellipsen, Splines, Flächen und Blöcke
   ---------------------------------------------------------------------
   dxfLesen(text) → { breite, hoehe, mm: 1, einheit, sicher, ebenen: [{ name, d, an }] }
     Maße in mm, Nullpunkt links oben, y nach unten; d ist ein SVG-Pfad aus Geraden (Bögen in Stücke von höchstens 10 Grad zerlegt).
     sicher = false, wenn die Einheit nicht in der Datei steht und aus der Größe geraten wurde (dann Maßstab über zwei Punkte setzen).
   Texte, Schraffuren und Bemaßungen bleiben weg: für die Vorlage zählen die Linien.
   ===================================================================== */
const EINHEIT = { 1: [25.4, 'Zoll'], 2: [304.8, 'Fuß'], 4: [1, 'mm'], 5: [10, 'cm'], 6: [1000, 'm'], 14: [100, 'dm'] };
const TIEFE = 8;

/** Datei in Paare [Code, Wert] zerlegen */
function paare(text) {
  const z = text.split(/\r\n|\r|\n/);
  const l = [];
  for (let i = 0; i + 1 < z.length; i += 2) {
    const code = Number(z[i]);
    if (!Number.isInteger(code)) throw new Error('Diese DXF-Datei lässt sich nicht lesen.');
    l.push([code, z[i + 1].trim()]);
  }
  return l;
}
/** Paare zu Einträgen { typ, w: { Code: erster Wert }, l: alle Paare } ab jedem Code 0 */
function eintraege(l) {
  const aus = [];
  for (const [code, wert] of l) {
    if (code === 0) aus.push({ typ: wert.toUpperCase(), w: {}, l: [] });
    else if (aus.length) {
      const e = aus.at(-1);
      e.l.push([code, wert]);
      e.w[code] ??= wert;
    }
  }
  return aus;
}
const zahl = (v, sonst = 0) => { const n = parseFloat(v); return Number.isFinite(n) ? n : sonst; };

/** Bogen als Punktfolge, Winkel im Bogenmaß gegen den Uhrzeigersinn */
function bogen(cx, cy, rx, ry, von, bis, dreh = 0) {
  const n = Math.max(2, Math.ceil(Math.abs(bis - von) / (Math.PI / 18)));
  const c = Math.cos(dreh);
  const s = Math.sin(dreh);
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = von + (bis - von) * i / n;
    const x = rx * Math.cos(a);
    const y = ry * Math.sin(a);
    return [cx + x * c - y * s, cy + x * s + y * c];
  });
}
/** Stück einer Polylinie mit Wölbung (bulge = Tangens eines Viertels des Winkels) */
function woelbung([x0, y0], [x1, y1], b) {
  if (Math.abs(b) < 1e-6) return [[x1, y1]];
  const winkel = 4 * Math.atan(b);
  const sehne = Math.hypot(x1 - x0, y1 - y0);
  if (!sehne) return [[x1, y1]];
  const r = sehne / (2 * Math.sin(winkel / 2));
  const m = r * Math.cos(winkel / 2);
  const cx = (x0 + x1) / 2 - m * (y1 - y0) / sehne;
  const cy = (y0 + y1) / 2 + m * (x1 - x0) / sehne;
  const a0 = Math.atan2(y0 - cy, x0 - cx);
  return bogen(cx, cy, Math.abs(r), Math.abs(r), a0, a0 + winkel).slice(1);
}
function polylinie(punkte, zu) {
  const aus = [punkte[0].p];
  for (let i = 0; i < punkte.length - (zu ? 0 : 1); i++) aus.push(...woelbung(punkte[i].p, punkte[(i + 1) % punkte.length].p, punkte[i].b));
  return aus;
}
/** B-Spline als Punktfolge (de Boor), ohne Gewichte */
function spline(e) {
  const werte = c => e.l.filter(q => q[0] === c).map(q => zahl(q[1]));
  const [px, py, knoten, fx, fy] = [10, 20, 40, 11, 21].map(werte);
  if (!px.length) return fx.map((x, i) => [x, fy[i]]);
  const g = Math.round(zahl(e.w[71], 3));
  const p = px.map((x, i) => [x, py[i]]);
  if (knoten.length < p.length + g + 1) return p;
  const [t0, t1] = [knoten[g], knoten[p.length]];
  const n = Math.min(200, p.length * 6);
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = Math.min(t1 - 1e-9 * (t1 - t0 || 1), t0 + (t1 - t0) * i / n);
    let k = g;
    while (k < p.length - 1 && knoten[k + 1] <= t) k++;
    const d = Array.from({ length: g + 1 }, (_x, j) => [...p[j + k - g]]);
    for (let r = 1; r <= g; r++) {
      for (let j = g; j >= r; j--) {
        const u0 = knoten[j + k - g];
        const u1 = knoten[j + 1 + k - r];
        const a = u1 > u0 ? (t - u0) / (u1 - u0) : 0;
        d[j] = [d[j - 1][0] * (1 - a) + d[j][0] * a, d[j - 1][1] * (1 - a) + d[j][1] * a];
      }
    }
    return d[g];
  });
}

/** Ein Eintrag → Punktfolgen */
function linien(e) {
  const w = e.w;
  const spiegel = zahl(w[230], 1) < 0 ? -1 : 1;
  const kipp = l => (spiegel < 0 ? l.map(([x, y]) => [-x, y]) : l);
  const rad = v => zahl(v) * Math.PI / 180;
  if (e.typ === 'LINE') return [[[zahl(w[10]), zahl(w[20])], [zahl(w[11]), zahl(w[21])]]];
  if (e.typ === 'CIRCLE') return [kipp(bogen(zahl(w[10]), zahl(w[20]), zahl(w[40]), zahl(w[40]), 0, 2 * Math.PI))];
  if (e.typ === 'ARC') {
    const a = rad(w[50]);
    let b = rad(w[51]);
    while (b <= a) b += 2 * Math.PI;
    return [kipp(bogen(zahl(w[10]), zahl(w[20]), zahl(w[40]), zahl(w[40]), a, b))];
  }
  if (e.typ === 'ELLIPSE') {
    const r = Math.hypot(zahl(w[11]), zahl(w[21]));
    const a = zahl(w[41]);
    let b = zahl(w[42], 2 * Math.PI);
    if (b <= a) b += 2 * Math.PI;
    return [bogen(zahl(w[10]), zahl(w[20]), r, r * zahl(w[40], 1) * spiegel, a, b, Math.atan2(zahl(w[21]), zahl(w[11])))];
  }
  if (e.typ === 'LWPOLYLINE') {
    const p = [];
    for (const [c, v] of e.l) {
      if (c === 10) p.push({ p: [zahl(v), 0], b: 0 });
      else if (c === 20 && p.length) p.at(-1).p[1] = zahl(v);
      else if (c === 42 && p.length) p.at(-1).b = zahl(v);
    }
    return p.length > 1 ? [kipp(polylinie(p, (Number(w[70]) || 0) & 1))] : [];
  }
  if (e.typ === 'POLYLINE') return e.punkte?.length > 1 ? [kipp(polylinie(e.punkte, (Number(w[70]) || 0) & 1))] : [];
  if (e.typ === 'SPLINE') return [spline(e)];
  if (e.typ === 'SOLID' || e.typ === '3DFACE' || e.typ === 'TRACE') {
    const p = [10, 11, 12, 13].filter(c => w[c] !== undefined).map(c => [zahl(w[c]), zahl(w[c + 10])]);
    const l = e.typ === '3DFACE' || p.length < 4 ? p : [p[0], p[1], p[3], p[2]];
    return p.length > 2 ? [[...l, l[0]]] : [];
  }
  return [];
}
/** Alte Polylinien: die folgenden VERTEX-Einträge gehören dazu */
function sammeln(l) {
  const aus = [];
  let offen = null;
  for (const e of l) {
    if (e.typ === 'VERTEX' && offen) { offen.punkte.push({ p: [zahl(e.w[10]), zahl(e.w[20])], b: zahl(e.w[42]) }); continue; }
    if (e.typ === 'SEQEND') { offen = null; continue; }
    if (e.typ === 'POLYLINE') { e.punkte = []; offen = e; }
    aus.push(e);
  }
  return aus;
}

export function dxfLesen(text) {
  if (/^AutoCAD Binary DXF/.test(text)) throw new Error('Diese DXF-Datei ist binär gespeichert. Bitte als ASCII-DXF ausgeben.');
  if (/^AC10\d\d/.test(text)) throw new Error('Das ist eine DWG-Datei. Bitte im CAD-Programm als DXF ausgeben.');
  const alle = eintraege(paare(text));
  if (!alle.some(e => e.typ === 'SECTION')) throw new Error('Diese DXF-Datei lässt sich nicht lesen.');

  /* ---------- Abschnitte ---------- */
  const bloecke = new Map();
  const ebenenAus = new Set();
  const teile = [];
  let abschnitt = '';
  let block = null;
  let einheit = 0;
  for (const e of alle) {
    if (e.typ === 'SECTION') {
      abschnitt = (e.w[2] || '').toUpperCase();
      if (abschnitt === 'HEADER') {
        const i = e.l.findIndex(q => q[0] === 9 && q[1] === '$INSUNITS');
        if (i >= 0) einheit = Number(e.l[i + 1]?.[1]) || 0;
      }
    } else if (e.typ === 'ENDSEC') abschnitt = '';
    else if (abschnitt === 'TABLES' && e.typ === 'LAYER') {
      if (zahl(e.w[62], 7) < 0 || (Number(e.w[70]) || 0) & 1) ebenenAus.add(e.w[2] || '0');
    } else if (abschnitt === 'BLOCKS') {
      if (e.typ === 'BLOCK') { block = { x: zahl(e.w[10]), y: zahl(e.w[20]), l: [] }; bloecke.set(e.w[2], block); }
      else if (e.typ === 'ENDBLK') block = null;
      else block?.l.push(e);
    } else if (abschnitt === 'ENTITIES') teile.push(e);
  }
  for (const b of bloecke.values()) b.l = sammeln(b.l);

  /* ---------- Zeichnen: Blöcke mit Verschiebung, Drehung und Maßstab einsetzen ---------- */
  const jeEbene = new Map();
  let zahlPunkte = 0;
  const ablegen = (ebene, l) => {
    if (!jeEbene.has(ebene)) jeEbene.set(ebene, []);
    jeEbene.get(ebene).push(l);
    zahlPunkte += l.length;
    if (zahlPunkte > 600000) throw new Error('Die Zeichnung ist sehr groß. Bitte nur den Grundriss ohne Einrichtung ausgeben.');
  };
  const zeichnen = (l, form, ebeneVonAussen, tiefe) => {
    for (const e of l) {
      if (e.w[67] === '1' && !tiefe) continue; // Papierbereich
      if (e.w[60] === '1') continue; // unsichtbar
      const ebene = (tiefe && (e.w[8] || '0') === '0' ? ebeneVonAussen : e.w[8]) || '0';
      if (e.typ !== 'INSERT') {
        for (const q of linien(e)) ablegen(ebene, q.map(form));
        continue;
      }
      const b = bloecke.get(e.w[2]);
      if (!b || tiefe >= TIEFE) continue;
      const w = zahl(e.w[50]) * Math.PI / 180;
      const [c, s, sx, sy] = [Math.cos(w), Math.sin(w), zahl(e.w[41], 1), zahl(e.w[42], 1)];
      const spiegel = zahl(e.w[230], 1) < 0 ? -1 : 1;
      const spalten = Math.min(200, Math.max(1, zahl(e.w[70], 1)));
      const zeilen = Math.min(200, Math.max(1, zahl(e.w[71], 1)));
      for (let i = 0; i < spalten; i++) {
        for (let j = 0; j < zeilen; j++) {
          const einsetzen = ([x, y]) => {
            const u = (x - b.x) * sx + i * zahl(e.w[44]);
            const v = (y - b.y) * sy + j * zahl(e.w[45]);
            return form([spiegel * (zahl(e.w[10]) + u * c - v * s), zahl(e.w[20]) + u * s + v * c]);
          };
          zeichnen(b.l, einsetzen, ebene, tiefe + 1);
        }
      }
    }
  };
  zeichnen(sammeln(teile), q => q, '0', 0);

  /* ---------- Größe und Einheit ---------- */
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const l of jeEbene.values()) for (const q of l) for (const [x, y] of q) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (!Number.isFinite(x0) || x1 - x0 + y1 - y0 === 0) throw new Error('In dieser DXF-Datei sind keine Linien.');
  const gross = Math.max(x1 - x0, y1 - y0);
  const [faktor, name] = EINHEIT[einheit] || (gross > 1500 ? EINHEIT[4] : gross > 150 ? EINHEIT[5] : EINHEIT[6]);
  const runden = v => Math.round(v * faktor);
  const ebenen = [...jeEbene].map(([n, l]) => {
    const d = l.map(q => {
      let t = '';
      let alt = null;
      for (const [x, y] of q) {
        const [a, b] = [runden(x - x0), runden(y1 - y)];
        if (alt && alt[0] === a && alt[1] === b) continue;
        t += `${alt ? 'L' : 'M'}${a} ${b}`;
        alt = [a, b];
      }
      return t.includes('L') ? t : '';
    }).join('');
    return { name: n, d, an: !ebenenAus.has(n) };
  }).filter(e => e.d);
  if (!ebenen.length) throw new Error('In dieser DXF-Datei sind keine Linien.');
  return { breite: Math.max(1, runden(x1 - x0)), hoehe: Math.max(1, runden(y1 - y0)), mm: 1, einheit: name, sicher: !!EINHEIT[einheit], ebenen };
}
