/* =====================================================================
   IT-Bauteile – Fertigungsdaten aus denselben Maßen wie das Bild
   ---------------------------------------------------------------------
   stepDatei(bau)     STEP AP214 (ISO 10303-21): Baugruppe mit einem Volumenkörper je Teil, echte Löcher und Biegeradien; Zukaufteile (t.cad)
                      kommen als fertige Körper aus koerper/<name>-step.js, vorher stepLaden()
   stueckliste(bau)   gleiche Teile zusammengefasst, mit Blechdicke und Zuschnitt
   dxfDatei(teil)     Abwicklung als DXF R12: Lagen KONTUR, LOECHER, LOCHFELD, BIEGELINIEN, TEXT
   Lochfelder der Türen stehen vollständig in der DXF-Datei; im STEP-Modell ist die Fläche geschlossen und benannt
   (über 20.000 Löcher je Tür machen STEP-Dateien unbrauchbar groß).
   ===================================================================== */
import { stepKoerper } from './koerper.js';
import { jedesTeil, anwenden, richtung, kreuz, lochMitten, sechseck, kreis, umfang, verschieben, rechteck } from './kern.js';

/* ---------- STEP ---------- */
const Q = 1e4, z = v => { const r = Math.abs(v) < 5e-8 ? 0 : v; const s = String(+r.toFixed(7)); return /[.e]/.test(s) ? s.replace('e', 'E') : s + '.'; };
export function stepDatei(bau, { titel = bau.name, klein = true } = {}) {
  const zeilen = []; let nr = 0; const e = t => { zeilen.push(`#${++nr}=${t};`); return nr; }, txt = s => String(s).replace(/'/g, "''").replace(/[^\x20-\x7e]/g, c => `\\X2\\${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}\\X0\\`);
  const kontext = e("APPLICATION_CONTEXT('automotive_design')"); e(`APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,#${kontext})`);
  const pk = e(`PRODUCT_CONTEXT('',#${kontext},'mechanical')`), dk = e(`PRODUCT_DEFINITION_CONTEXT('part definition',#${kontext},'design')`);
  const mm = e('(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.))'), rad = e('(NAMED_UNIT(*)PLANE_ANGLE_UNIT()SI_UNIT($,.RADIAN.))'), sr = e('(NAMED_UNIT(*)SI_UNIT($,.STERADIAN.)SOLID_ANGLE_UNIT())');
  const tol = e(`UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-4),#${mm},'distance_accuracy_value','')`);
  const geo = e(`(GEOMETRIC_REPRESENTATION_CONTEXT(3)GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((#${tol}))GLOBAL_UNIT_ASSIGNED_CONTEXT((#${mm},#${rad},#${sr}))REPRESENTATION_CONTEXT('',''))`);
  const punktR = p => e(`CARTESIAN_POINT('',(${p.map(z).join(',')}))`), rMemo = new Map(), dirR = d => { const k = d.map(v => v.toFixed(9)).join(); if (!rMemo.has(k)) rMemo.set(k, e(`DIRECTION('',(${d.map(z).join(',')}))`)); return rMemo.get(k); };
  const achse = (p, n, x) => e(`AXIS2_PLACEMENT_3D('',#${punktR(p)},#${dirR(n)},#${dirR(x)})`), ursprung = achse([0, 0, 0], [0, 0, 1], [1, 0, 0]);
  const farben = new Map(), farbe = hex => { if (!farben.has(hex)) { const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), f = e(`COLOUR_RGB('',${c.map(z).join(',')})`), a = e(`FILL_AREA_STYLE_COLOUR('',#${f})`), b = e(`FILL_AREA_STYLE('',(#${a}))`), s = e(`SURFACE_STYLE_FILL_AREA(#${b})`), t = e(`SURFACE_SIDE_STYLE('',(#${s}))`), u = e(`SURFACE_STYLE_USAGE(.BOTH.,#${t})`); farben.set(hex, e(`PRESENTATION_STYLE_ASSIGNMENT((#${u}))`)); } return farben.get(hex); };

  // Teil als Produkt mit Volumenkörper; Rückgabe Kennungen für die Baugruppe
  const produkt = (name, koerper, stil) => { const p = e(`PRODUCT('${txt(name)}','${txt(name)}','',(#${pk}))`); e(`PRODUCT_RELATED_PRODUCT_CATEGORY('part','',(#${p}))`); const f = e(`PRODUCT_DEFINITION_FORMATION('','',#${p})`), d = e(`PRODUCT_DEFINITION('design','',#${f},#${dk})`), s = e(`PRODUCT_DEFINITION_SHAPE('','',#${d})`);
    const r = koerper ? e(`ADVANCED_BREP_SHAPE_REPRESENTATION('',(#${ursprung},${koerper.map(k => '#' + k).join(',')}),#${geo})`) : null; if (r) { e(`SHAPE_DEFINITION_REPRESENTATION(#${s},#${r})`); for (const k of koerper) stile.push(e(`STYLED_ITEM('',(#${farbe(stil)}),#${k})`)); } return { d, s, r }; };
  const stile = [], teile = new Map(), lagen = [];
  // Fertiger Körper aus dem CAD-Kern: Zeilen mit eigenen Nummern übernehmen
  const fertig = ({ id, i }) => { const k = stepKoerper(id)?.[i]; if (!k) throw new Error(`Volumenkörper „${id}“ ist nicht geladen`); const ab = nr, l = k.t.split('\n'); for (const z0 of l) zeilen.push(z0.replace(/#(\d+)/g, (_, n) => '#' + (ab + +n)) + ';'); nr += l.length; return k.n.map(n => ab + n); };
  jedesTeil(bau, (t, m) => { if ((!t.prismen.length && !t.cad) || (t.still && !klein)) return; const key = teilSchluessel(t); if (!teile.has(key)) teile.set(key, { t, id: null }); lagen.push([key, t, m]); });
  for (const w of teile.values()) w.id = produkt(w.t.name, w.t.cad ? fertig(w.t.cad) : koerper(w.t, { e, punktR, dirR }), FARBE(w.t.stoff));
  const haupt = produkt(titel, null), bezug = [ursprung]; const paare = [];
  lagen.forEach(([key, t, m], i) => { const w = teile.get(key);
    if (t.cad) { const { o, u, v } = t.cad, ax = achse(anwenden(m, o), richtung(m, kreuz(u, v)), richtung(m, u)); bezug.push(ax); paare.push([w.id, ax, `${t.name} ${i + 1}`]); return; }
    const a = w.t.prismen[0], b = t.prismen[0];
    // Gleiche Teile stehen einmal in der Datei: Lage aus dem Unterschied der ersten Prismen (Achsen sind im Schlüssel enthalten)
    const d = [0, 1, 2].map(k => b.o[k] - a.o[k]), p = anwenden(m, d), ax = achse(p, m.z, m.x); bezug.push(ax); paare.push([w.id, ax, `${t.name} ${i + 1}`]); });
  const rh = e(`SHAPE_REPRESENTATION('',(${bezug.map(k => '#' + k).join(',')}),#${geo})`); e(`SHAPE_DEFINITION_REPRESENTATION(#${haupt.s},#${rh})`);
  paare.forEach(([w, ax, n], i) => { const u = e(`NEXT_ASSEMBLY_USAGE_OCCURRENCE('${i + 1}','${txt(n)}','',#${haupt.d},#${w.d},$)`), s = e(`PRODUCT_DEFINITION_SHAPE('','',#${u})`), tr = e(`ITEM_DEFINED_TRANSFORMATION('','',#${ursprung},#${ax})`), rr = e(`(REPRESENTATION_RELATIONSHIP('','',#${w.r},#${rh})REPRESENTATION_RELATIONSHIP_WITH_TRANSFORMATION(#${tr})SHAPE_REPRESENTATION_RELATIONSHIP())`); e(`CONTEXT_DEPENDENT_SHAPE_REPRESENTATION(#${rr},#${s})`); });
  if (stile.length) e(`MECHANICAL_DESIGN_GEOMETRIC_PRESENTATION_REPRESENTATION('',(${stile.map(k => '#' + k).join(',')}),#${geo})`);
  return `ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('${txt(titel)}'),'2;1');\nFILE_NAME('${txt(titel)}.stp','',(''),(''),'SCHAEFER IT-Konfigurator','','');\nFILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));\nENDSEC;\nDATA;\n${zeilen.join('\n')}\nENDSEC;\nEND-ISO-10303-21;\n`;
}
const rund = v => Math.round(v * 1000) / 1000, kon = k => k.map(p => `${rund(p.x)},${rund(p.y)},${rund(p.b)}`).join(' ');
/** Schlüssel gleicher Teile: Form und Ausrichtung, ohne die Lage */
export function teilSchluessel(t) { if (t.cad) return `cad|${t.cad.id}|${t.cad.i}|${t.stoff}`; if (t.rohr) return `${t.name}|${t.stoff}|${JSON.stringify([t.rohr.d, t.rohr.innen, t.rohr.ecke, t.rohr.punkte.map(p => p.map((v, i) => rund(v - t.rohr.punkte[0][i])))])}`; const o = t.prismen[0].o; return `${t.name}|${t.stoff}|` + t.prismen.map(p => [p.o.map((v, i) => rund(v - o[i])), p.u.map(rund), p.v.map(rund), rund(p.t), kon(p.kontur), p.loecher.map(kon).join('/'), p.feld ? JSON.stringify(p.feld) : ''].join(';')).join('|'); }

/* Volumenkörper eines Teils: alle Flächen aller Prismen; Flächen, die zwischen zwei Prismen doppelt liegen (Blech an Biegung),
   entfallen, Ecken und Kanten werden geteilt. So entsteht aus Schenkeln und Biegungen ein geschlossener Körper. */
function koerper(t, { e, punktR, dirR }) {
  const pk = p => p.map(v => Math.round(v * 1000)).join(), flaechen = [];
  for (const p of t.prismen) {
    const n = kreuz(p.u, p.v), at = (x, y, h) => [0, 1, 2].map(i => p.o[i] + p.u[i] * x + p.v[i] * y + n[i] * h), neg = n.map(v => -v), oben = [], unten = [];
    for (const [k, innen] of [[p.kontur, false], ...p.loecher.map(l => [l, true])]) { void innen; const lo = [], lu = [], c = k.length;
      for (let i = 0; i < c; i++) { const a = k[i], b = k[(i + 1) % c]; let bg = null;
        if (a.b) { const w = 4 * Math.atan(a.b), dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy), r = l / 2 / Math.sin(Math.abs(w) / 2), h = r * Math.cos(Math.abs(w) / 2), s = a.b > 0 ? 1 : -1; bg = { mx: (a.x + b.x) / 2 - dy / l * h * s, my: (a.y + b.y) / 2 + dx / l * h * s, r, s }; }
        const A0 = at(a.x, a.y, 0), B0 = at(b.x, b.y, 0), A1 = at(a.x, a.y, p.t), B1 = at(b.x, b.y, p.t), arc = h => bg && { m: at(bg.mx, bg.my, h), r: bg.r, n: bg.s > 0 ? n : neg };
        lo.push([A1, B1, arc(p.t)]); lu.unshift([B0, A0, bg && { m: at(bg.mx, bg.my, 0), r: bg.r, n: bg.s > 0 ? neg : n }]);
        const wand = [[A0, B0, arc(0)], [B0, B1, null], [B1, A1, bg && { m: at(bg.mx, bg.my, p.t), r: bg.r, n: bg.s > 0 ? neg : n }], [A1, A0, null]];
        flaechen.push({ art: bg ? 'zyl' : 'eben', schleifen: [wand], p: A0, n: bg ? n : kreuz([0, 1, 2].map(i => (B0[i] - A0[i]) / Math.hypot(b.x - a.x, b.y - a.y)), n), x: bg ? [0, 1, 2].map(i => (p.u[i] * (a.x - bg.mx) + p.v[i] * (a.y - bg.my)) / bg.r) : n, m: bg && at(bg.mx, bg.my, 0), r: bg?.r, aussen: !bg || bg.s > 0 });
      } oben.push(lo); unten.push(lu); }
    flaechen.push({ art: 'eben', schleifen: oben, p: at(0, 0, p.t), n, x: p.u }, { art: 'eben', schleifen: unten, p: p.o, n: neg, x: p.u });
  }
  const sig = f => f.schleifen.map(s => s.map(([a, b, g]) => pk(g ? bogenMitte(a, b, g) : [0, 1, 2].map(i => (a[i] + b[i]) / 2))).sort().join('_')).sort().join('#'), z2 = new Map(); for (const f of flaechen) { const s = sig(f); z2.set(s, (z2.get(s) || 0) + 1); }
  const bleibt = flaechen.filter(f => z2.get(sig(f)) === 1), P = new Map(), K = new Map();
  const punkt = p => { const k = pk(p); if (!P.has(k)) { const c = punktR(p); P.set(k, [c, e(`VERTEX_POINT('',#${c})`)]); } return P.get(k); };
  const kante = ([a, b, bg]) => { const mitte = bg ? pk(bg.m) + (dot(bg.n, [1, 2, 3]) > 0) : '', ka = pk(a), kb = pk(b), vor = `${ka}>${kb}|${bg ? pk(bg.m) + '|' + bg.n.map(v => Math.round(v * 1000)).join() : ''}`, rueck = `${kb}>${ka}|${bg ? pk(bg.m) + '|' + bg.n.map(v => -Math.round(v * 1000) || 0).join() : ''}`; void mitte;
    if (K.has(vor)) return [K.get(vor), true]; if (K.has(rueck)) return [K.get(rueck), false];
    const [pa, va] = punkt(a), [, vb] = punkt(b); let kurve;
    if (bg) kurve = e(`CIRCLE('',#${e(`AXIS2_PLACEMENT_3D('',#${punktR(bg.m)},#${dirR(bg.n)},#${dirR([0, 1, 2].map(i => (a[i] - bg.m[i]) / bg.r))})`)},${z(bg.r)})`);
    else { const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); kurve = e(`LINE('',#${pa},#${e(`VECTOR('',#${dirR([0, 1, 2].map(i => (b[i] - a[i]) / l))},1.)`)})`); }
    const id = e(`EDGE_CURVE('',#${va},#${vb},#${kurve},.T.)`); K.set(vor, id); return [id, true]; };
  const ids = bleibt.map(f => { const gr = f.schleifen.map((s, i) => { const l = s.map(k => { const [id, vor] = kante(k); return e(`ORIENTED_EDGE('',*,*,#${id},${vor ? '.T.' : '.F.'})`); }), el = e(`EDGE_LOOP('',(${l.map(k => '#' + k).join(',')}))`); return e(`${i ? 'FACE_BOUND' : 'FACE_OUTER_BOUND'}('',#${el},.T.)`); });
    const ax = e(`AXIS2_PLACEMENT_3D('',#${punktR(f.art === 'zyl' ? f.m : f.p)},#${dirR(f.n)},#${dirR(f.x)})`), fl = f.art === 'zyl' ? e(`CYLINDRICAL_SURFACE('',#${ax},${z(f.r)})`) : e(`PLANE('',#${ax})`);
    return e(`ADVANCED_FACE('',(${gr.map(k => '#' + k).join(',')}),#${fl},${f.aussen === false ? '.F.' : '.T.'})`); });
  // Getrennte Körper (z. B. Drehteile aus Scheiben) bleiben je Prisma ein Körper
  if (t.abw || t.prismen.length === 1) return [e(`MANIFOLD_SOLID_BREP('${''}',#${e(`CLOSED_SHELL('',(${ids.map(k => '#' + k).join(',')}))`)})`)];
  return t.prismen.map(p => koerper({ ...t, prismen: [p] }, { e, punktR, dirR })[0]);
}
// Punkt auf der Mitte eines Kreisbogens a → b (Drehsinn um g.n)
const bogenMitte = (a, b, g) => { const r = [0, 1, 2].map(i => a[i] - g.m[i]), q = [0, 1, 2].map(i => b[i] - g.m[i]), s = kreuz(g.n, r), w = (Math.atan2(dot(q, s), dot(q, r)) + 2 * Math.PI) % (2 * Math.PI) / 2; return [0, 1, 2].map(i => g.m[i] + r[i] * Math.cos(w) + s[i] * Math.sin(w)); };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const FARBE = s => { const [a, b] = String(s).split(':'); if (b?.startsWith('#')) return b; return { '7035': '#CDCFCC', '9005': '#1A1A1C', zink: '#C4CAD0', alu: '#C9CDD1', edelstahl: '#D3D7DB', kupfer: '#B87348', messing: '#C9A24A', guss: '#B4B8BC', glas: '#DCE8EA' }[b || a] || '#3A3C3E'; };
void richtung;

/* ---------- Stückliste und DXF ---------- */
/** Gleiche Bleche zusammengefasst: [{ nr, name, stoff, t, menge, b, h, teil }] */
export function stueckliste(bau, { nurBleche = false } = {}) {
  const m = new Map();
  jedesTeil(bau, t => { if (t.still || t.schild || (nurBleche && !t.abw)) return; const a = t.abw, key = `${t.name}|${t.stoff}|` + (a ? `${a.t}|${kon(a.kontur)}|${a.loecher.map(kon).join('/')}` : teilSchluessel(t)); const v = m.get(key); if (v) v.menge++; else { const u = a && umfang(a.kontur); m.set(key, { name: t.name, stoff: t.stoff, t: a ? a.t : null, menge: 1, b: u && u.x1 - u.x0, h: u && u.y1 - u.y0, sach: t.sach, teil: t }); } });
  return [...m.values()].map((v, i) => ({ nr: i + 1, ...v }));
}
export function dxfDatei(teil) {
  const a = teil.abw, z0 = []; if (!a) throw new Error('Nur Bleche haben eine Abwicklung'); const p = (...x) => { for (let i = 0; i < x.length; i += 2) z0.push(String(x[i]), typeof x[i + 1] === 'number' ? x[i + 1].toFixed(4) : x[i + 1]); };
  const poly = (k, lage) => { const c = k.length === 2 && Math.abs(Math.abs(k[0].b) - 1) < 1e-9; if (c) { p(0, 'CIRCLE', 8, lage, 10, (k[0].x + k[1].x) / 2, 20, (k[0].y + k[1].y) / 2, 40, Math.hypot(k[1].x - k[0].x, k[1].y - k[0].y) / 2); return; } p(0, 'POLYLINE', 8, lage, 66, '1', 70, '1'); for (const q of k) { p(0, 'VERTEX', 8, lage, 10, q.x, 20, q.y); if (q.b) p(42, q.b); } p(0, 'SEQEND', 8, lage); };
  const u = umfang(a.kontur); p(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 9, '$EXTMIN', 10, u.x0, 20, u.y0, 9, '$EXTMAX', 10, u.x1, 20, u.y1, 0, 'ENDSEC', 0, 'SECTION', 2, 'TABLES', 0, 'TABLE', 2, 'LTYPE', 70, '2', 0, 'LTYPE', 2, 'CONTINUOUS', 70, '0', 3, '', 72, '65', 73, '0', 40, 0, 0, 'LTYPE', 2, 'STRICH', 70, '0', 3, '', 72, '65', 73, '2', 40, 8, 49, 5, 49, -3, 0, 'ENDTAB', 0, 'TABLE', 2, 'LAYER', 70, '5');
  for (const [n, f, l] of [['KONTUR', 7, 'CONTINUOUS'], ['LOECHER', 1, 'CONTINUOUS'], ['LOCHFELD', 5, 'CONTINUOUS'], ['BIEGELINIEN', 3, 'STRICH'], ['TEXT', 8, 'CONTINUOUS']]) p(0, 'LAYER', 2, n, 70, '0', 62, String(f), 6, l);
  p(0, 'ENDTAB', 0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES'); poly(a.kontur, 'KONTUR'); for (const l of a.loecher) poly(l, 'LOECHER');
  const f = a.feld; if (f) for (const [x, y] of lochMitten(f)) poly(f.form === 'rund' ? kreis(f.x + x, f.y + y, f.loch) : sechseck(f.x + x, f.y + y, f.loch), 'LOCHFELD');
  for (const b of a.biege) p(0, 'LINE', 8, 'BIEGELINIEN', 10, b.x0, 20, b.y0 ?? b.y, 11, b.x1, 21, b.y1 ?? b.y);
  const zeile = (i, s) => p(0, 'TEXT', 8, 'TEXT', 10, u.x0, 20, u.y0 - 20 - i * 12, 40, 7, 1, s.normalize('NFKD').replace(/ß/g, 'ss').replace(/[^\x20-\x7e]/g, ''));
  zeile(0, `${teil.name} | t = ${a.t} mm | Innenradius ${a.r ?? a.t} mm | Zuschnitt ${(u.x1 - u.x0).toFixed(2)} x ${(u.y1 - u.y0).toFixed(2)} mm`);
  if (a.biege.length) zeile(1, `Biegungen: ${a.biege.map(b => `${b.winkel > 0 ? '+' : ''}${Math.round(b.winkel)} Grad`).join(', ')} | Verkuerzung nach DIN 6935`);
  p(0, 'ENDSEC', 0, 'EOF'); return z0.join('\r\n') + '\r\n';
}
void verschieben; void rechteck;
