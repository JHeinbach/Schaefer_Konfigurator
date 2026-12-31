/* =====================================================================
   DXF schreiben (AutoCAD R12, ASCII): das liest jedes CAD-Programm
   ---------------------------------------------------------------------
   dxfSchreiben({ ebenen: [Ebene], bloecke: [{ name, formen }], formen: [Form] }) → Uint8Array (Windows-1252, wie in R12 üblich)
     Ebene { name, farbe (AutoCAD-Farbnummer), strich: 'CONTINUOUS' | 'GESTRICHELT' | 'STRICHPUNKT' }   Namen nur aus A–Z, 0–9, _
   Formen in mm, x nach rechts, y nach oben (wie im CAD), jede mit „ebene“:
     { t: 'linie', x0, y0, x1, y1 }            { t: 'zug', p: [[x, y], …], zu }
     { t: 'kreis', x, y, r }                   { t: 'bogen', x, y, r, von, bis }   Grad gegen den Uhrzeigersinn
     { t: 'text', x, y, text, h, dreh, lage: 'l' | 'm' | 'r' }   y ist die Mitte der Schrift
     { t: 'block', name, x, y, dreh }
     { t: 'mass', x0, y0, x1, y1, ort, dreh: 0 | 90, h }   echtes Maß: misst waagerecht (0) oder senkrecht (90), Maßlinie auf y = ort bzw. x = ort
   R12 kennt keine Einheit: 1 Einheit = 1 mm steht als Text auf der Zeichnung (dxfplan.js).
   ===================================================================== */
const SCHRIFT = 'SCHRIFT';
const MASSSTIL = 'MASSE_MM';
const zahlText = v => (Math.round(v * 1e6) / 1e6).toFixed(6).replace(/\.?0+$/, m => (m.startsWith('.') ? '.0' : m));

/** Windows-1252: Umlaute und übliche Zeichen, alles andere als \U+XXXX */
const EXTRA = { '€': 0x80, '…': 0x85, '–': 0x96, '—': 0x97, '„': 0x84, '“': 0x93, '”': 0x94, '’': 0x92, '•': 0x95, '™': 0x99 };
export function alsWindows1252(text) {
  const l = [];
  for (const c of text) {
    const n = c.codePointAt(0);
    if (n < 0x80 || (n >= 0xA0 && n <= 0xFF)) l.push(n);
    else if (EXTRA[c]) l.push(EXTRA[c]);
    else for (const q of `\\U+${n.toString(16).toUpperCase().padStart(4, '0')}`) l.push(q.charCodeAt(0));
  }
  return Uint8Array.from(l);
}
const einzeilig = t => String(t).replace(/[\r\n\t]+/g, ' ').trim();

export function dxfSchreiben({ ebenen, bloecke = [], formen }) {
  const z = [];
  const p = (...l) => { for (let i = 0; i < l.length; i += 2) z.push(String(l[i]).padStart(3), typeof l[i + 1] === 'number' ? zahlText(l[i + 1]) : String(l[i + 1])); };
  const ganz = (code, n) => z.push(String(code).padStart(3), String(Math.round(n)).padStart(6));
  const kasten = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  const weite = (x, y) => Object.assign(kasten, { x0: Math.min(kasten.x0, x), y0: Math.min(kasten.y0, y), x1: Math.max(kasten.x1, x), y1: Math.max(kasten.y1, y) });
  const masse = [];
  const sammeln = f => {
    if (f.t === 'mass') masse.push({ ...f, name: `*D${masse.length + 1}` });
    for (const [x, y] of f.p || [[f.x0 ?? f.x, f.y0 ?? f.y], [f.x1 ?? f.x, f.y1 ?? f.y]]) weite(x, y);
  };
  formen.forEach(sammeln);

  /* ---------- Formen ---------- */
  function text(f) {
    const lage = f.lage || 'm';
    p(0, 'TEXT', 8, f.ebene, 10, f.x, 20, f.y, 30, 0, 40, f.h, 1, einzeilig(f.text));
    if (f.dreh) p(50, f.dreh);
    p(7, SCHRIFT);
    ganz(72, { l: 0, m: 1, r: 2 }[lage]);
    p(11, f.x, 21, f.y, 31, 0);
    ganz(73, 2);
  }
  function form(f) {
    if (f.t === 'linie') p(0, 'LINE', 8, f.ebene, 10, f.x0, 20, f.y0, 30, 0, 11, f.x1, 21, f.y1, 31, 0);
    else if (f.t === 'kreis') p(0, 'CIRCLE', 8, f.ebene, 10, f.x, 20, f.y, 30, 0, 40, f.r);
    else if (f.t === 'bogen') p(0, 'ARC', 8, f.ebene, 10, f.x, 20, f.y, 30, 0, 40, f.r, 50, ((f.von % 360) + 360) % 360, 51, ((f.bis % 360) + 360) % 360);
    else if (f.t === 'text') text(f);
    else if (f.t === 'block') p(0, 'INSERT', 8, f.ebene, 2, f.name, 10, f.x, 20, f.y, 30, 0, 50, f.dreh || 0);
    else if (f.t === 'zug') {
      p(0, 'POLYLINE', 8, f.ebene);
      ganz(66, 1);
      p(10, 0, 20, 0, 30, 0);
      ganz(70, f.zu ? 1 : 0);
      for (const [x, y] of f.p) p(0, 'VERTEX', 8, f.ebene, 10, x, 20, y, 30, 0);
      p(0, 'SEQEND', 8, f.ebene);
    }
  }
  /** Die gezeichnete Fassung eines Maßes: Programme ohne eigene Bemaßung zeigen diesen Block */
  function massBild(f) {
    const quer = !f.dreh;
    const s = f.h * 0.35;
    const a = quer ? [f.x0, f.ort] : [f.ort, f.y0];
    const b = quer ? [f.x1, f.ort] : [f.ort, f.y1];
    const hilfe = (x, y, q) => {
      const v = Math.sign(quer ? q[1] - y : q[0] - x) || 1;
      return quer ? { t: 'linie', ebene: f.ebene, x0: x, y0: y + v * s, x1: x, y1: q[1] + v * s } : { t: 'linie', ebene: f.ebene, x0: x + v * s, y0: y, x1: q[0] + v * s, y1: y };
    };
    const mitte = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const lang = quer ? Math.abs(b[0] - a[0]) : Math.abs(b[1] - a[1]);
    return {
      wert: lang, mitte: quer ? [mitte[0], mitte[1] + f.h] : [mitte[0] - f.h, mitte[1]],
      formen: [
        { t: 'linie', ebene: f.ebene, x0: a[0], y0: a[1], x1: b[0], y1: b[1] }, hilfe(f.x0, f.y0, a), hilfe(f.x1, f.y1, b),
        ...[a, b].map(q => ({ t: 'linie', ebene: f.ebene, x0: q[0] - s, y0: q[1] - s, x1: q[0] + s, y1: q[1] + s })),
        { t: 'text', ebene: f.ebene, x: quer ? mitte[0] : mitte[0] - f.h, y: quer ? mitte[1] + f.h : mitte[1], text: String(Math.round(lang)), h: f.h, dreh: f.dreh },
      ],
    };
  }
  function mass(f) {
    const { mitte } = massBild(f);
    const ende = f.dreh ? [f.ort, f.y1] : [f.x1, f.ort];
    p(0, 'DIMENSION', 8, f.ebene, 2, f.name, 10, ende[0], 20, ende[1], 30, 0, 11, mitte[0], 21, mitte[1], 31, 0);
    ganz(70, 0);
    p(3, MASSSTIL, 13, f.x0, 23, f.y0, 33, 0, 14, f.x1, 24, f.y1, 34, 0, 50, f.dreh || 0);
  }

  /* ---------- Datei ---------- */
  p(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 9, '$DWGCODEPAGE', 3, 'ANSI_1252', 9, '$INSBASE', 10, 0, 20, 0, 30, 0);
  if (kasten.x0 < Infinity) p(9, '$EXTMIN', 10, kasten.x0, 20, kasten.y0, 30, 0, 9, '$EXTMAX', 10, kasten.x1, 20, kasten.y1, 30, 0);
  p(9, '$LTSCALE', 40, 1, 9, '$DIMSTYLE', 2, MASSSTIL, 0, 'ENDSEC');

  p(0, 'SECTION', 2, 'TABLES');
  const striche = [['CONTINUOUS', 'Durchgezogen', []], ['GESTRICHELT', 'Gestrichelt', [80, -50]], ['STRICHPUNKT', 'Strichpunkt', [200, -50, 20, -50]]];
  p(0, 'TABLE', 2, 'LTYPE');
  ganz(70, striche.length);
  for (const [name, was, muster] of striche) {
    p(0, 'LTYPE', 2, name);
    ganz(70, 0);
    p(3, was);
    ganz(72, 65);
    ganz(73, muster.length);
    p(40, muster.reduce((a, v) => a + Math.abs(v), 0));
    for (const v of muster) p(49, v);
  }
  p(0, 'ENDTAB', 0, 'TABLE', 2, 'LAYER');
  ganz(70, ebenen.length + 1);
  for (const e of [{ name: '0', farbe: 7 }, ...ebenen]) {
    p(0, 'LAYER', 2, e.name);
    ganz(70, 0);
    ganz(62, e.farbe);
    p(6, e.strich || 'CONTINUOUS');
  }
  p(0, 'ENDTAB', 0, 'TABLE', 2, 'STYLE');
  ganz(70, 1);
  p(0, 'STYLE', 2, SCHRIFT);
  ganz(70, 0);
  p(40, 0, 41, 1, 50, 0);
  ganz(71, 0);
  p(42, 100, 3, 'arial.ttf', 4, '', 0, 'ENDTAB', 0, 'TABLE', 2, 'DIMSTYLE');
  ganz(70, 1);
  // Größen in mm am Modell, damit ein neu gerechnetes Maß genauso aussieht wie der mitgelieferte Block
  const h = masse[0]?.h || 100;
  p(0, 'DIMSTYLE', 2, MASSSTIL);
  ganz(70, 0);
  p(3, '', 4, '', 5, '', 6, '', 7, '', 40, 1, 41, h * 0.7, 42, h * 0.35, 43, h * 4, 44, h * 0.35, 45, 0, 46, 0, 47, 0, 48, 0, 140, h, 141, 0, 142, h * 0.35, 143, 1, 144, 1, 145, 0, 146, 1, 147, h * 0.5);
  for (const [code, wert] of [[71, 0], [72, 0], [73, 0], [74, 0], [75, 0], [76, 0], [77, 1], [78, 0], [170, 0], [171, 2], [172, 0], [173, 0], [174, 0], [175, 0], [176, 0], [177, 0], [178, 0]]) ganz(code, wert);
  p(0, 'ENDTAB', 0, 'ENDSEC');

  p(0, 'SECTION', 2, 'BLOCKS');
  for (const b of [...bloecke.map(q => ({ ...q, flagge: 0 })), ...masse.map(f => ({ name: f.name, formen: massBild(f).formen, flagge: 1 }))]) {
    p(0, 'BLOCK', 8, '0', 2, b.name);
    ganz(70, b.flagge);
    p(10, 0, 20, 0, 30, 0, 3, b.name);
    b.formen.forEach(form);
    p(0, 'ENDBLK', 8, '0');
  }
  p(0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES');
  for (const f of formen) if (f.t !== 'mass') form(f);
  masse.forEach(mass);
  p(0, 'ENDSEC', 0, 'EOF');
  return alsWindows1252(`${z.join('\r\n')}\r\n`);
}
