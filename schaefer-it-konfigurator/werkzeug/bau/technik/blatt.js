/* =====================================================================
   Zeichenblatt für Fronten und Rückseiten der IT-Geräte
   ---------------------------------------------------------------------
   Jede Ansicht wird genau einmal beschrieben, mit den Bausteinen dieses Blatts. Daraus entstehen
     Blatt3D   Teile im Modell (Bau aus kern.js), in der Fernansicht mit wenigen Dreiecken
     Blatt2D   eine schlanke SVG-Zeichnung für Schrankansicht, PDF und PowerPoint
   Lage: x nach rechts und y nach oben beim Blick auf die gezeichnete Seite, x = 0 Gerätemitte, y = 0 Unterkante der HE,
   z zum Betrachter, z = 0 Vorderfläche der Lochwinkel (vorn) oder Rückseite des Gehäuses (hinten). Einheit mm.

   Bausteine (in beiden Blättern gleich):
     platte(name, stoff, x0, x1, y0, y1, z0, z1, r)            Quader
     blech(name, stoff, x0, x1, y0, y1, z, t, { r, loecher })  Blech mit Ausschnitten [[Mitte x, Mitte y, Breite, Höhe, Radius?] …]
     gitter(name, stoff, x0, x1, y0, y1, z, t, { rand, loch, teilung, form, r, offen })  Lochblech, rand = Rahmen ringsum, offen = ohne dunklen Grund dahinter
     scheibe(name, stoff, x, y, z, [[Durchmesser, Dicke] …])   Drehteil zum Betrachter hin
     stab(name, stoff, d, [[x, y, z] …], ecke)                 Griff aus Rundstab
     luefter(x, y, d, z)                                       Lüftergitter
     leds(art, x, y, b, h, z)                                  Reihe von Statusleuchten (Bild „leds|art“)
     text(t, x, y, b, h, z, { farbe, grund })                  Beschriftung
     anzeige(art, x, y, b, h, z)                               Bildschirm (Bild „art“)
     nummern(n, art, x, y, b, h, z)                            Beschriftungsstreifen eines Patchfelds
     ebene(dz)                                                 gleiches Blatt, um dz nach vorn versetzt
   fern   true in der Fernansicht: kleine Teile weglassen, keine Bilder und Lochfelder (jedes davon kostet einen eigenen Zeichenaufruf)
   flach  true in der 2D-Zeichnung
   ===================================================================== */
import { rechteck, feldMitte } from '../kern.js';
import { N } from '../masse.js';

export const HE = N.he;
export const HALB = N.front / 2;
/** Gerätehöhe über he Höheneinheiten, oben 0,8 mm Luft */
export const H = he => he * HE - 0.8;
/** Werkstoffe der Geräte. Wenige gemeinsame Töne halten die Zahl der Zeichenaufrufe klein */
export const S = {
  dunkel: 'pulver:#2C2F33',
  graphit: 'pulver:#3A3E44',
  mittel: 'pulver:#4B4F55',
  hell: 'pulver:#B4B9BE',
  sand: 'pulver:#8C8371',
  tief: 'kunststoff:#101113',
  rahmen: 'kunststoff:#2A2C30',
  rahmenHell: 'kunststoff:#3A3D42',
  taste: 'kunststoff:#6C7177',
  tasteHell: 'kunststoff:#9AA0A6',
  hebel: 'kunststoff:#B4532A',
  tuerkis: 'kunststoff:#1FA3B4',
  blauDose: 'kunststoff:#2B4C8C',
  weiss: 'kunststoff:#E4E7E9',
  rot: 'kunststoff:#B3261E',
  blech: 'zink',
  port: 'edelstahl',
  gold: 'messing',
  gruen: 'led:#58E06C',
  blau: 'led:#3FA9F5',
};

/* ---------- 3D ---------- */
export class Blatt3D {
  constructor(b, g, dz = 0) {
    this.b = b;
    this.g = g;
    this.dz = dz;
    this.fern = !!b.fern;
    this.flach = false;
  }
  ebene(dz) {
    return new Blatt3D(this.b, this.g, this.dz + dz);
  }
  platte(name, stoff, x0, x1, y0, y1, z0, z1, r = 0) {
    if (this.fern && Math.max(x1 - x0, y1 - y0) < 26) return;
    this.b.kasten(name, stoff, x0, x1, y0, y1, z0 + this.dz, z1 + this.dz, { in: this.g, still: true, ...(r && !this.fern ? { r, achse: 'z' } : { achse: 'z' }) });
  }
  blech(name, stoff, x0, x1, y0, y1, z, t, { r = 0, loecher = [] } = {}) {
    const l = this.fern ? [] : loecher.map(([x, y, b, h, q = 0]) => feldMitte(x - x0, y - y0, b, h, q));
    this.b.prisma(name, stoff, { o: [x0, y0, z + this.dz], t, kontur: rechteck(0, 0, x1 - x0, y1 - y0, this.fern ? 0 : r), loecher: l, in: this.g, still: true });
  }
  gitter(name, stoff, x0, x1, y0, y1, z, t, { rand = 8, loch = 5.5, teilung = 6.6, form = 'sechseck', r = 0, offen = false } = {}) {
    const [w, h] = [x1 - x0, y1 - y0], [rx, ry] = Array.isArray(rand) ? rand : [rand, rand];
    if (this.fern) {
      this.platte(name, stoff, x0, x1, y0, y1, z, z + t);
      this.platte(name, S.tief, x0 + rx, x1 - rx, y0 + ry, y1 - ry, z + t, z + t + 0.4);
      return;
    }
    if (!offen) this.platte('Hinter dem Gitter', S.tief, x0 + rx, x1 - rx, y0 + ry, y1 - ry, z + 0.01, z + 0.05);
    this.b.prisma(name, stoff, { o: [x0, y0, z + this.dz], t, kontur: rechteck(0, 0, w, h, r), feld: { form, loch, teilung, x: w / 2, y: h / 2, b: w - 2 * rx, h: h - 2 * ry }, in: this.g, still: true });
  }
  scheibe(name, stoff, x, y, z, stufen) {
    if (this.fern && stufen[0][0] < 26) return;
    this.b.dreh(name, stoff, stufen, [x, y, z + this.dz], 'z', { in: this.g, still: true });
  }
  stab(name, stoff, d, punkte, ecke = d * 1.3) {
    this.b.rohr(name, stoff, d, punkte.map(([x, y, z]) => [x, y, z + this.dz]), { ecke, in: this.g, still: true, ...(d < 6 ? { seiten: 6 } : {}) });
  }
  luefter(x, y, d, z) {
    if (this.fern) {
      if (d >= 60) this.platte('Lüfter', S.tief, x - d * 0.42, x + d * 0.42, y - d * 0.42, y + d * 0.42, z, z + 0.3);
      return;
    }
    this.schild('Lüftergitter', 'luefter', x - d / 2, y - d / 2, d, d, z + 0.05);
  }
  leds(art, x, y, b, h, z) {
    if (this.fern) return;
    this.schild('Statusleuchten', `leds|${art}`, x, y, b, h, z + 0.05);
  }
  text(t, x, y, b, h, z, { farbe = '#C9CED3', grund = '' } = {}) {
    if (this.fern) return;
    this.schild('Beschriftung', `text|${t}|${farbe}${grund ? '|' + grund : ''}`, x, y, b, h, z + 0.05);
  }
  anzeige(art, x, y, b, h, z) {
    if (this.fern) {
      this.platte('Anzeige', 'kunststoff:#15304A', x, x + b, y, y + h, z, z + 0.4);
      return;
    }
    this.schild('Anzeige', art, x, y, b, h, z + 0.05);
  }
  nummern(n, art, x, y, b, h, z) {
    if (this.fern) {
      this.platte('Beschriftungsstreifen', S.weiss, x, x + b, y, y + h, z, z + 0.2);
      return;
    }
    this.schild('Beschriftungsstreifen', `nummern|${n}|${art}`, x, y, b, h, z + 0.05);
  }
  schild(name, bild, x, y, b, h, z) {
    this.b.schild(name, bild, { o: [x, y, z + this.dz], b, h, in: this.g });
  }
}

/* ---------- 2D ---------- */
const FEST = { zink: '#C3C6C5', edelstahl: '#AEB3B8', alu: '#C4C8CB', stahl: '#9EA3A8', chrom: '#D3D7DA', messing: '#C9A85C', schwarz: '#1B1C1E', matt: '#232427', gummi: '#1E1F21', grau: '#8B9095', weiss: '#ECEEEF', buerste: '#17181A', kupfer: '#B97F55', glas: '#C9D3D8' };
const LACK = { 7035: '#CBD0CC', 9005: '#1B1C1F' };
/** Farbe eines Werkstoffs in der Zeichnung */
export function farbeVon(stoff) {
  const [art, wert] = stoff.split(':');
  if (art === 'lack') return LACK[wert] || '#B9BEC0';
  if (wert?.startsWith('#')) return wert.toUpperCase();
  return FEST[art] || '#8B9095';
}
const z1 = v => String(Math.round(v * 10) / 10).replace(/^(-?)0\./, '$1.');
const LOCHFARBE = '#0E0F11';
const maskieren = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export class Blatt2D {
  constructor(he, teile = [], dz = 0) {
    this.he = he;
    this.h = he * HE;
    this.teile = teile;
    this.dz = dz;
    this.fern = false;
    this.flach = true;
  }
  ebene(dz) {
    return new Blatt2D(this.he, this.teile, this.dz + dz);
  }
  /** Form merken: z bestimmt, was vorn liegt. art 'flaeche' | 'linie' | 'roh' */
  dazu(z, art, farbe, d, breite = 0) {
    this.teile.push({ z: z + this.dz, art, farbe, d, breite });
  }
  rechteck(x0, x1, y0, y1, r = 0) {
    const w = x1 - x0, h = y1 - y0, X = x0 + HALB, Y = this.h - y1;
    if (r >= 1.5) {
      const q = Math.min(r, w / 2, h / 2), a = `a${z1(q)} ${z1(q)} 0 0 1 `;
      return `M${z1(X + q)} ${z1(Y)}h${z1(w - 2 * q)}${a}${z1(q)} ${z1(q)}v${z1(h - 2 * q)}${a}${z1(-q)} ${z1(q)}h${z1(2 * q - w)}${a}${z1(-q)} ${z1(-q)}v${z1(2 * q - h)}${a}${z1(q)} ${z1(-q)}z`;
    }
    return `M${z1(X)} ${z1(Y)}h${z1(w)}v${z1(h)}h${z1(-w)}z`;
  }
  platte(name, stoff, x0, x1, y0, y1, z0, z1_, r = 0) {
    this.dazu(z1_, 'flaeche', farbeVon(stoff), this.rechteck(x0, x1, y0, y1, r));
  }
  blech(name, stoff, x0, x1, y0, y1, z, t, { r = 0, loecher = [] } = {}) {
    this.dazu(z + t, 'flaeche', farbeVon(stoff), this.rechteck(x0, x1, y0, y1, r));
    for (const [x, y, b, h, q = 0] of loecher) this.dazu(z + t + 0.01, 'flaeche', LOCHFARBE, this.rechteck(x - b / 2, x + b / 2, y - h / 2, y + h / 2, q));
  }
  gitter(name, stoff, x0, x1, y0, y1, z, t, { rand = 8, loch = 5.5, teilung = 6.6, r = 0 } = {}) {
    const [rx, ry] = Array.isArray(rand) ? rand : [rand, rand], p = Math.max(teilung, 6.5), d = loch * p / teilung, sy = p * 0.866;
    this.dazu(z + t, 'flaeche', farbeVon(stoff), this.rechteck(x0, x1, y0, y1, r));
    const [a0, a1, b0, b1] = [x0 + rx + d / 2, x1 - rx - d / 2, y0 + ry + d / 2, y1 - ry - d / 2], nx = Math.floor((a1 - a0) / p), ny = Math.floor((b1 - b0) / sy);
    if (nx < 1 || ny < 0) return;
    const xs = (a0 + a1 - nx * p) / 2 + HALB, ys = (b0 + b1 - ny * sy) / 2;
    let l = '';
    for (let j = 0; j <= ny; j++) {
      const v = j % 2 ? p / 2 : 0;
      l += `M${z1(xs + v)} ${z1(this.h - ys - j * sy)}h${z1((nx - (j % 2)) * p + 0.1)}`;
    }
    this.dazu(z + t + 0.01, `punkte ${z1(p)}`, LOCHFARBE, l, d);
  }
  scheibe(name, stoff, x, y, z, stufen) {
    let h = z;
    for (const [d, dicke] of stufen) {
      h += dicke;
      this.kreis(x, y, d, h, farbeVon(stoff));
    }
  }
  kreis(x, y, d, z, farbe) {
    const r = z1(d / 2);
    this.dazu(z, 'flaeche', farbe, `M${z1(x + HALB - d / 2)} ${z1(this.h - y)}a${r} ${r} 0 1 0 ${z1(d)} 0a${r} ${r} 0 1 0 ${z1(-d)} 0z`);
  }
  stab(name, stoff, d, punkte) {
    const z = Math.max(...punkte.map(p => p[2])) + d / 2, l = punkte.map(([x, y]) => [z1(x + HALB), z1(this.h - y)].join(' ')).filter((p, i, a) => !i || p !== a[i - 1]);
    if (l.length > 1) this.dazu(z, 'linie', farbeVon(stoff), `M${l.join('L')}`, d);
  }
  luefter(x, y, d, z) {
    this.kreis(x, y, d * 0.97, z, '#141517');
    for (const f of [0.78, 0.52]) this.ring(x, y, d * f, z + 0.01, '#6E747A', Math.max(0.5, d / 70));
    this.kreis(x, y, d * 0.28, z + 0.02, '#4A4E53');
  }
  ring(x, y, d, z, farbe, breite) {
    const r = z1(d / 2);
    this.dazu(z, 'ring', farbe, `M${z1(x + HALB - d / 2)} ${z1(this.h - y)}a${r} ${r} 0 1 0 ${z1(d)} 0a${r} ${r} 0 1 0 ${z1(-d)} 0`, breite);
  }
  leds(art, x, y, b, h, z) {
    const [form, a, r = 1] = art.split('|'), n = Number(a), punkt = (px, py, f) => this.dazu(z, 'flaeche', f, this.rechteck(px - 0.8, px + 0.8, py - 0.8, py + 0.8)), dx = b / n;
    for (let i = 0; i < n; i++) {
      if (form === 'laufwerk') for (let j = 0; j < Number(r); j++) punkt(x + i * dx + 3, y + (j * h) / Number(r) + 4.4, '#58E06C');
      else if (form === 'ports') for (const q of [0.28, 0.72]) { if ((i * 7 + q * 10) % 5 > 1) punkt(x + (i + q) * dx, y + h / 2, (i + q * 10) % 11 > 9 ? '#FFB437' : '#58E06C'); }
      else punkt(x + (i + 0.5) * dx, y + h / 2, i === n - 1 ? '#FFB437' : '#58E06C');
    }
  }
  text(t, x, y, b, h, z, { farbe = '#C9CED3', grund = '' } = {}) {
    if (grund) this.dazu(z, 'flaeche', grund, this.rechteck(x, x + b, y, y + h));
    const px = Math.min(h * 0.68, (b / Math.max(1, String(t).length)) * 1.55);
    this.dazu(z + 0.02, 'roh', farbe, `<text x="${z1(x + b / 2 + HALB)}" y="${z1(this.h - y - h / 2 + px * 0.36)}" font-family="Open Sans,Arial,sans-serif" font-size="${z1(px)}" font-weight="700" text-anchor="middle" fill="${farbe}">${maskieren(t)}</text>`);
  }
  anzeige(art, x, y, b, h, z) {
    const [form, ...a] = art.split('|');
    if (form === 'text') return this.text(a[0], x, y, b, h, z, { farbe: a[1], grund: a[2] || '#0D2C44' });
    this.dazu(z, 'flaeche', '#0E2A47', this.rechteck(x, x + b, y, y + h, 1));
    if (form === 'tafel') {
      this.text(a[1], x + b * 0.08, y + h * 0.3, b * 0.84, h * 0.42, z + 0.01, { farbe: '#FFFFFF' });
      this.dazu(z + 0.01, 'flaeche', '#57D977', this.rechteck(x + b * 0.08, x + b * 0.92 * Math.min(1, (parseFloat(a[1]) || 60) / 100), y + h * 0.13, y + h * 0.19));
    } else {
      const w = b / 3.3;
      for (let i = 0; i < 6; i++) this.dazu(z + 0.01, 'flaeche', '#1F5E86', this.rechteck(x + b * 0.05 + (i % 3) * w, x + b * 0.05 + (i % 3) * w + w * 0.88, y + h * (i < 3 ? 0.08 : 0.46), y + h * (i < 3 ? 0.4 : 0.78)));
      this.dazu(z + 0.01, 'flaeche', '#CFE2F2', this.rechteck(x + b * 0.05, x + b * 0.5, y + h * 0.86, y + h * 0.92));
    }
  }
  nummern(n, art, x, y, b, h, z) {
    this.dazu(z, 'flaeche', '#E9ECEE', this.rechteck(x, x + b, y, y + h));
    if (h < 5) return;
    const p = b / n;
    this.dazu(z + 0.02, 'roh', '#23272B', `<text y="${z1(this.h - y - h * 0.24)}" font-family="Open Sans,Arial,sans-serif" font-size="${z1(h * 0.68)}" font-weight="700" text-anchor="middle" fill="#23272B">${Array.from({ length: n }, (_, i) => `<tspan x="${z1(x + (i + 0.5) * p + HALB)}">${i + 1}</tspan>`).join('')}</text>`);
  }
  schild(name, bild, x, y, b, h, z) {
    this.anzeige(bild, x, y, b, h, z);
  }
  /** Fertige Zeichnung: von hinten nach vorn, gleiche Farben hintereinander in einem Pfad */
  svg({ breite, titel = '' } = {}) {
    const rang = new Map(), l = this.teile.map((t, i) => ({ ...t, z: Math.round(t.z * 100) / 100, i }));
    for (const t of l) { const k = `${t.z}|${t.farbe}|${t.art}|${t.breite}`; if (!rang.has(k)) rang.set(k, t.i); t.rang = rang.get(k); }
    l.sort((a, b) => a.z - b.z || a.rang - b.rang || a.i - b.i);
    const aus = [];
    for (let i = 0; i < l.length; ) {
      const t = l[i];
      let d = '';
      if (t.art === 'roh') { aus.push(t.d); i++; continue; }
      while (i < l.length && l[i].art === t.art && l[i].farbe === t.farbe && l[i].breite === t.breite) d += l[i++].d;
      if (t.art === 'flaeche') aus.push(`<path fill="${t.farbe}" stroke="#000" stroke-opacity=".32" stroke-width=".4" d="${d}"/>`);
      else if (t.art === 'ring') aus.push(`<path fill="none" stroke="${t.farbe}" stroke-width="${z1(t.breite)}" d="${d}"/>`);
      else if (t.art === 'linie') aus.push(`<path fill="none" stroke="${t.farbe}" stroke-width="${z1(t.breite)}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`);
      else aus.push(`<path fill="none" stroke="${t.farbe}" stroke-width="${z1(t.breite)}" stroke-linecap="round" stroke-dasharray="0 ${t.art.slice(7)}" d="${d}"/>`);
    }
    const B = N.front, mass = breite > 0 ? ` width="${z1(breite)}" height="${z1((breite * this.h) / B)}"` : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${B} ${Math.round(this.h * 100) / 100}"${mass}${titel ? ` role="img" aria-label="${maskieren(titel)}"` : ''}>${aus.join('')}</svg>`;
  }
}
