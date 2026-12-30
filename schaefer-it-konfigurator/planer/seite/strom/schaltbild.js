/* =====================================================================
   Schaltbild: einpolige Übersicht der Stromversorgung als SVG
   ---------------------------------------------------------------------
   schaltbildSvg(projekt, raum, o) → SVG-Text, läuft im Browser und in Node ohne DOM
     o.aus       ausgefallene Teile (Liste oder Set von Kennungen, siehe ../../kern/strom/aufbau.js)
     o.farbe     'last' (Vorgabe): Farbe nach Auslastung · 'weg': Farbe nach Weg A und B
     o.schirm    true: Farben als CSS-Variablen, bewegter Lastfluss, Flächen zum Anklicken (data-teil, data-schrank)
     o.gewaehlt  Kennung eines Schranks, der hervorgehoben wird
     o.titel     Überschrift für Ausdruck und Export
   schaltbildMasse(projekt, raum, o) → { breite, hoehe }
   Linienbreite = Leistung. Oben Weg A, unten Weg B, dazwischen die Schränke je Reihe, rechts Kühlung und Nebenverbraucher.
   ===================================================================== */
import { betrieb, versorgung, zeitText } from '../../kern/strom/aufbau.js';
import { merken } from '../../kern/merken.js';

const DRUCK = { text: '#1A1A1A', text2: '#4D4D4D', text3: '#666A6E', linie: '#CDD0D3', flaeche: '#FFFFFF', flaeche2: '#F5F5F5', grund: '#FFFFFF', gut: '#2E9E6B', knapp: '#E39A00', schlecht: '#B42318', schlechtZart: '#FDECEA', aus: '#9DA1A5', a: '#2563C9', b: '#C93A2B', k: '#4D7C8A', marke: '#009FE3' };
const SCHIRM = { text: 'var(--text)', text2: 'var(--text-2)', text3: 'var(--text-3)', linie: 'var(--linie-2)', flaeche: 'var(--flaeche)', flaeche2: 'var(--flaeche-2)', grund: 'none', gut: 'var(--strom-gut)', knapp: 'var(--warn-stark)', schlecht: 'var(--fehler)', schlechtZart: 'var(--fehler-zart)', aus: 'var(--text-4)', a: 'var(--strom-a)', b: 'var(--strom-b)', k: 'var(--strom-k)', marke: 'var(--marke)' };
const xml = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const n = v => String(Math.round(v * 10) / 10);
const de = (v, s = 0) => v.toLocaleString('de-DE', { maximumFractionDigits: s });
const kw = v => `${de(v, v < 10 ? 1 : v < 100 ? 1 : 0)} kW`;
const kuerzen = (t, zeichen) => (t.length <= zeichen ? t : `${t.slice(0, zeichen - 1).trimEnd()}…`);

const ZELLE = 68;
const JE_ZEILE = 14;
const M = { xA: 122, xS: 176, hv: 128, usv: 168, usvH: 96, uv: 300, uvH: 44, zeilen: 392, tap: 46, rack: 98 };

/** Anordnung: Zeilen je Reihe mit höchstens 14 Plätzen */
const anordnung = merken(v => {
  const reihen = new Map();
  for (const a of v.anschluesse) {
    if (a.seite || a.uv === 'uvK') continue;
    const i = v.raum.reihen.findIndex(q => q.plaetze.some(t => t.id === a.v.id));
    const key = i < 0 ? 'frei' : i;
    if (!reihen.has(key)) reihen.set(key, []);
    reihen.get(key).push(a);
  }
  const zeilen = [];
  for (const [key, l] of [...reihen].sort((x, y) => (x[0] === 'frei') - (y[0] === 'frei') || x[0] - y[0])) {
    const name = key === 'frei' ? 'Frei im Raum' : `Reihe ${String.fromCharCode(65 + key)}`;
    for (let i = 0; i < l.length; i += JE_ZEILE) zeilen.push({ name: i ? '' : name, l: l.slice(i, i + JE_ZEILE) });
  }
  const viele = Math.max(4, ...zeilen.map(z => z.l.length));
  const hoehe = v.zweiWege ? 2 * M.tap + M.rack + 66 : M.tap + M.rack + 60;
  const xB = M.xS + viele * ZELLE + 30;
  const kalt = v.anschluesse.filter(a => a.uv === 'uvK');
  const xK = xB + (v.usvWege.includes('B') ? 142 : 122);
  const breiteK = kalt.length ? Math.max(180, Math.min(4, kalt.length) * ZELLE + 20) : 0;
  const zeilenK = Math.ceil(kalt.length / 4);
  return { zeilen, viele, hoehe, xB, kalt, xK, breite: xK + breiteK + 26 - (kalt.length ? 0 : 60), gesamtH: Math.max(M.zeilen + Math.max(1, zeilen.length) * hoehe, kalt.length ? M.zeilen + zeilenK * (M.tap + M.rack + 40) : 0) + 16 };
});
export function schaltbildMasse(projekt, raum, o = {}) {
  const l = anordnung(versorgung(projekt, raum));
  return { breite: l.breite, hoehe: l.gesamtH + (o.titel ? 46 : 0) + (o.schirm ? 0 : 34) };
}

export function schaltbildSvg(projekt, raum, o = {}) {
  const v = versorgung(projekt, raum);
  const F = o.schirm ? SCHIRM : DRUCK;
  const aus = new Set(o.aus || []);
  const b = betrieb(v, aus);
  const l = anordnung(v);
  const oben = o.titel ? 46 : 0;
  const { breite, hoehe } = schaltbildMasse(projekt, raum, o);
  const kwMax = Math.max(1, v.normal.kw.hv);
  const out = [];
  const fuell = f => (o.schirm ? `style="fill:${f}"` : `fill="${f}"`);
  const text = (x, y, t, { h = 11, f = F.text, fett = false, anker = 'start' } = {}) => out.push(`<text x="${n(x)}" y="${n(y)}" font-size="${h}" ${fuell(f)}${fett ? ' font-weight="600"' : ''}${anker === 'start' ? '' : ` text-anchor="${anker}"`}>${xml(t)}</text>`);
  const kasten = (x, y, w, h, { f = F.flaeche, s = F.linie, b: sb = 1.2, r = 8, strich = '' } = {}) => out.push(`<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${r}" ${o.schirm ? `style="fill:${f};stroke:${s}"` : `fill="${f}" stroke="${s}"`} stroke-width="${sb}"${strich ? ` stroke-dasharray="${strich}"` : ''}/>`);
  const dick = leistung => 1.6 + 9 * Math.sqrt(Math.max(0, leistung) / kwMax);
  const stufe = last => (last > 1.0001 ? F.schlecht : last > 0.8 ? F.knapp : F.gut);
  const farbe = (weg, last, an) => (!an ? F.aus : last > 1.0001 ? F.schlecht : o.farbe === 'weg' ? F[weg] : stufe(last));
  /** Leitung mit Fluss: punkte, Leistung in kW, Farbe */
  const leitung = (punkte, leistung, f, an) => {
    const d = punkte.map(([x, y], i) => `${i ? 'L' : 'M'}${n(x)} ${n(y)}`).join('');
    const w = an ? dick(leistung) : 1.6;
    out.push(`<path d="${d}" fill="none" ${o.schirm ? `style="stroke:${f}"` : `stroke="${f}"`} stroke-width="${n(w)}" stroke-linejoin="round" stroke-linecap="butt"${an ? '' : ' stroke-dasharray="4 5"'}/>`);
    if (o.schirm && an && leistung > 0.02) out.push(`<path class="sb-fluss" d="${d}" fill="none" stroke-width="${n(Math.max(1, w * 0.34))}" stroke-dasharray="${n(Math.max(5, w))} ${n(Math.max(12, w * 2.2))}"/>`);
  };
  /** Klickfläche für Ausfall */
  const griff = (id, x, y, w, h, name, r = 8) => {
    if (!o.schirm) return;
    const weg = aus.has(id);
    out.push(`<rect class="sb-griff" data-teil="${xml(id)}" role="button" tabindex="0" aria-pressed="${weg}" aria-label="${xml(`${name}: ${weg ? 'wieder einschalten' : 'Ausfall simulieren'}`)}" x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${r}"><title>${xml(`${name}: ${weg ? 'wieder einschalten' : 'Ausfall simulieren'}`)}</title></rect>`);
  };
  const kreuz = (x, y, r = 8) => out.push(`<g stroke-width="2.4" stroke-linecap="round" ${o.schirm ? `style="stroke:${F.schlecht}"` : `stroke="${F.schlecht}"`}><path d="M${n(x - r)} ${n(y - r)}L${n(x + r)} ${n(y + r)}M${n(x + r)} ${n(y - r)}L${n(x - r)} ${n(y + r)}" fill="none"/></g>`);
  /** Schalter in der Leitung */
  const schalter = (x, y, f, an) => out.push(`<rect x="${n(x - 4)}" y="${n(y - 4)}" width="8" height="8" rx="1.5" ${o.schirm ? `style="fill:${an ? F.flaeche : F.schlechtZart};stroke:${f}"` : `fill="${an ? F.flaeche : F.schlechtZart}" stroke="${f}"`} stroke-width="1.6"/>`);

  if (o.titel) { text(24, 26, o.titel, { h: 19 }); text(24, 41, `${raum.name} · ${v.zweiWege ? 'zwei Wege' : 'ein Weg'} · ${v.einst.last === 'hoechst' ? 'höchste Last' : 'typische Last'}${aus.size ? ' · mit simuliertem Ausfall' : ''}`, { h: 10.5, f: F.text3 }); }
  out.push(`<g transform="translate(0 ${oben})">`);

  // Einspeisung und Hauptverteilung
  const xN = M.xA;
  const rechts = l.kalt.length ? l.xK + 40 : l.xB;
  const netzAn = b.an.netz;
  leitung([[xN, 52], [xN, M.hv]], b.kw.hv, farbe('k', b.last.netz, netzAn), netzAn && b.kw.hv > 0);
  out.push(`<g fill="none" stroke-width="2" ${o.schirm ? `style="stroke:${netzAn ? F.text2 : F.aus}"` : `stroke="${netzAn ? F.text2 : F.aus}"`}><circle cx="${xN}" cy="27" r="15"/><circle cx="${xN}" cy="41" r="15"/></g>`);
  if (!netzAn) kreuz(xN, 34, 12);
  text(xN + 26, 30, 'Einspeisung', { h: 13, fett: true });
  text(xN + 26, 46, netzAn ? `${kw(b.kw.hv)} · 3 × ${de(Math.max(...b.strom.hv))} A` : 'kein Netz', { f: netzAn ? F.text2 : F.schlecht });
  griff('netz', xN - 24, 6, 210, 54, 'Netz', 10);
  // Sammelschiene
  const hvAn = b.an.hv;
  out.push(`<path d="M${xN - 40} ${M.hv}H${n(Math.max(rechts, l.xB) + 30)}" ${o.schirm ? `style="stroke:${hvAn ? (b.last.hv > 1.0001 ? F.schlecht : F.text) : F.aus}"` : `stroke="${hvAn ? F.text : F.aus}"`} stroke-width="5" stroke-linecap="round"/>`);
  text(xN + 26, M.hv - 12, 'Hauptverteilung', { h: 13, fett: true });
  text(xN + 146, M.hv - 12, `${v.hv.nenn} A${hvAn ? ` · ${de(100 * b.last.hv)} % ausgelastet` : ' · aus'}`, { f: b.last.hv > 1.0001 ? F.schlecht : F.text2 });
  if (aus.has('hv')) kreuz(xN + 14, M.hv, 8);
  griff('hv', xN + 20, M.hv - 28, 280, 34, 'Hauptverteilung');

  // Wege A und B
  const wege = [['A', M.xA], ...(v.zweiWege ? [['B', l.xB]] : [])];
  for (const [weg, x] of wege) {
    const uvId = `uv${weg}`;
    const f = weg.toLowerCase();
    const uvAn = b.an[uvId];
    const last = b.last[uvId];
    const leistung = b.kw[uvId];
    if (v.usvWege.includes(weg)) {
      const u = v.usv[weg];
      const id = `usv${weg}`;
      const an = b.an[id];
      const akku = b.batterie[weg];
      leitung([[x, M.hv], [x, M.usv]], leistung / v.eta, farbe(f, b.last[id], hvAn && an), hvAn && an);
      leitung([[x, M.usv + M.usvH], [x, M.uv]], leistung, farbe(f, b.last[id], an), an);
      const xb = weg === 'A' ? 24 : x - 98;
      kasten(xb, M.usv, 196, M.usvH, { s: aus.has(id) ? F.schlecht : b.last[id] > 1.0001 ? F.schlecht : F.linie, f: aus.has(id) ? F.schlechtZart : F.flaeche });
      text(xb + 14, M.usv + 21, u.name, { h: 13, fett: true });
      text(xb + 182, M.usv + 21, an ? `${de(100 * b.last[id])} %` : 'aus', { h: 13, fett: true, anker: 'end', f: an ? stufe(b.last[id]) : F.schlecht });
      text(xb + 14, M.usv + 37, `${u.module} × 25 kW${u.redundanz ? `, ${u.redundanz} ${u.redundanz === 1 ? 'darf' : 'dürfen'} ausfallen` : ', ohne Reserve'}`, { f: F.text2 });
      // Module als Felder, gefüllt nach Last
      const m = Math.min(16, u.module);
      const mw = Math.min(18, (168 - (m - 1) * 3) / m);
      const voll = b.kw[id] / 25;
      for (let i = 0; i < m; i++) { const teil = Math.min(1, Math.max(0, voll - i)); kasten(xb + 14 + i * (mw + 3), M.usv + 45, mw, 13, { r: 2, b: 0, f: F.flaeche2, s: 'none' }); if (teil > 0 && an) kasten(xb + 14 + i * (mw + 3), M.usv + 45, mw * teil, 13, { r: 2, b: 0, f: stufe(b.last[id]), s: 'none' }); }
      // Batterie
      const min = akku ? b.minuten[weg] : u.minuten;
      kasten(xb + 14, M.usv + 68, 28, 14, { r: 3, s: akku ? F.knapp : F.text3, f: akku ? F.knapp : 'none', b: 1.4 });
      kasten(xb + 43, M.usv + 72, 3, 6, { r: 1, s: 'none', f: akku ? F.knapp : F.text3, b: 0 });
      text(xb + 54, M.usv + 79, akku ? `auf Batterie, ${zeitText(min ?? 0)}` : min === null ? `${u.batterien} Module` : `${zeitText(min)} Batterie`, { f: akku ? F.knapp : F.text2, fett: akku });
      if (aus.has(id)) kreuz(xb + 168, M.usv + 76, 8);
      griff(id, xb, M.usv, 196, M.usvH, u.name);
    } else {
      leitung([[x, M.hv], [x, M.uv]], leistung, farbe(f, last, hvAn && uvAn), hvAn && uvAn);
      if (weg === 'B') text(x + 14, M.usv + 50, 'direkt vom Netz', { f: F.text3 });
    }
    // Unterverteilung
    const xb = weg === 'A' ? 24 : x - 98;
    kasten(xb, M.uv, 196, M.uvH, { s: last > 1.0001 || aus.has(uvId) ? F.schlecht : F.linie, f: aus.has(uvId) ? F.schlechtZart : F.flaeche });
    text(xb + 14, M.uv + 18, v.uv[uvId].name, { h: 12, fett: true });
    text(xb + 14, M.uv + 34, uvAn ? `${kw(leistung)} · ${v.uv[uvId].nenn} A` : 'ohne Strom', { f: uvAn ? F.text2 : F.schlecht });
    if (uvAn) text(xb + 182, M.uv + 34, `${de(100 * last)} %`, { fett: true, anker: 'end', f: stufe(last) });
    if (aus.has(uvId)) kreuz(xb + 176, M.uv + 28, 7);
    griff(uvId, xb, M.uv, 196, M.uvH, v.uv[uvId].name);
  }

  // Zeilen mit Schränken
  const yZeile = i => M.zeilen + i * l.hoehe;
  /** Steigleitung an den Seiten: Leistung nimmt nach unten ab */
  for (const [weg, x] of wege) {
    const an = b.an[`uv${weg}`];
    let rest = b.kw[`uv${weg}`];
    let y = M.uv + M.uvH;
    l.zeilen.forEach((z, i) => {
      const yb = weg === 'A' ? yZeile(i) : yZeile(i) + 2 * M.tap + M.rack;
      leitung([[x, y], [x, yb]], rest, farbe(weg.toLowerCase(), b.last[`uv${weg}`], an), an);
      const teil = z.l.reduce((s, a) => s + summeKw(b.je.get(weg === 'A' ? a.id : a.id.replace(/0$/, '1'))) + (weg === 'A' && a.zwei && !v.zweiWege ? summeKw(b.je.get(a.id.replace(/0$/, '1'))) : 0), 0);
      const xe = weg === 'A' ? M.xS + z.l.length * ZELLE - 14 : M.xS + 18;
      leitung([[x, yb], [xe, yb]], teil, farbe(weg.toLowerCase(), b.last[`uv${weg}`], an), an);
      y = yb;
      rest -= teil;
    });
  }
  l.zeilen.forEach((z, i) => {
    const y = yZeile(i);
    if (z.name) text(M.xS + 4, y - 14, z.name, { h: 12, fett: true, f: F.text2 });
    z.l.forEach((a, j) => einheit(a, M.xS + j * ZELLE + ZELLE / 2, y));
  });

  function summeKw(q) { return q ? (q.strom[0] + q.strom[1] + q.strom[2]) * 230 * 0.95 / 1000 : 0; }
  /** Ein Schrank oder Kühler mit seinen Anschlüssen */
  function einheit(a, x, y, kaelte = false) {
    const zweiter = a.zwei ? v.anschluesse[v.anschluesse.indexOf(a) + 1] : null;
    const [qa, qb] = [b.je.get(a.id), zweiter && b.je.get(zweiter.id)];
    const klein = a.v.art !== 'rack' && a.v.art !== 'kaelte' && a.v.art !== 'neben';
    const w = klein ? 34 : 54;
    const yr = y + M.tap;
    const weg = kaelte ? 'k' : 'a';
    const dunkel = b.dunkel.includes(a.v);
    const teilweise = b.teilweise.includes(a.v);
    const f1 = farbe(weg, qa.last, qa.an);
    const xa = zweiter && !v.zweiWege ? x - 11 : x;
    leitung([[xa, y], [xa, yr]], summeKw(qa), f1, qa.an && !(a.v.reserve));
    schalter(xa, y + 20, f1, !aus.has(a.id));
    if (!klein && !(zweiter && !v.zweiWege)) text(xa + 8, y + 24, `${a.nenn} A`, { h: 8.5, f: F.text3 });
    if (aus.has(a.id)) kreuz(xa, y + 20, 5);
    if (zweiter) {
      const f2 = farbe(v.zweiWege ? 'b' : 'a', qb.last, qb.an);
      const [y1, y2] = v.zweiWege ? [y + 2 * M.tap + M.rack, yr + M.rack] : [y, yr];
      const xb = v.zweiWege ? x : x + 11;
      leitung([[xb, y1], [xb, y2]], summeKw(qb), f2, qb.an && summeKw(qb) > 0);
      const ys = v.zweiWege ? y1 - 20 : y + 20;
      schalter(xb, ys, f2, !aus.has(zweiter.id));
      if (aus.has(zweiter.id)) kreuz(xb, ys, 5);
      griff(zweiter.id, v.zweiWege ? x - 16 : x, Math.min(y1, y2) + 2, v.zweiWege ? 32 : 24, M.tap - 6, `${a.v.name}, Anschluss B`, 5);
    }
    griff(a.id, zweiter && !v.zweiWege ? x - 24 : x - 16, y + 4, zweiter && !v.zweiWege ? 24 : 32, M.tap - 6, `${a.v.name}${zweiter ? ', Anschluss A' : ''}`, 5);
    const gewaehlt = o.gewaehlt === a.v.id;
    const last = Math.max(qa.last, qb?.last || 0);
    kasten(x - w / 2, yr, w, M.rack, { f: dunkel ? F.schlechtZart : F.flaeche, s: gewaehlt ? F.marke : dunkel || last > 1.0001 ? F.schlecht : teilweise ? F.knapp : F.linie, b: gewaehlt ? 2.4 : 1.2, r: 7, strich: a.v.reserve ? '4 3' : '' });
    if (klein) {
      out.push(`<g transform="translate(${n(x)} ${n(yr + 28)})"><circle r="11" fill="none" stroke-width="1.5" ${o.schirm ? `style="stroke:${dunkel ? F.schlecht : F.text3}"` : `stroke="${dunkel ? F.schlecht : F.text3}"`}/><g${o.schirm && !dunkel ? ' class="sb-luefter"' : ''}><path d="M0 0C-2-5 1-8 5-8 5-4 3-1 0 0C5-2 8 1 8 5 4 5 1 3 0 0C2 5-1 8-5 8-5 4-3 1 0 0C-5 2-8-1-8-5-4-5-1-3 0 0Z" ${fuell(dunkel ? F.schlecht : F.text3)}/></g></g>`);
      text(x, yr + 58, a.v.name.replace(/^Kühler /, ''), { h: 9.5, anker: 'middle', f: F.text2 });
      text(x, yr + 72, dunkel ? 'aus' : `${de(a.v.watt)} W`, { h: 8.5, anker: 'middle', f: dunkel ? F.schlecht : F.text3 });
      if (o.schirm) out.push(`<rect class="sb-wahl" data-schrank="${xml(a.v.id)}" x="${n(x - w / 2)}" y="${n(yr)}" width="${w}" height="${M.rack}" rx="7"><title>${xml(a.v.name)}</title></rect>`);
      return;
    }
    text(x, yr + 17, kuerzen(kaelte ? a.v.name.replace('Kaltwassersatz', 'KWS').replace('Licht und Steckdosen', 'Licht') : a.v.name, 9), { h: 11.5, fett: true, anker: 'middle' });
    if (a.v.reserve) { text(x, yr + 48, 'Reserve', { h: 10, anker: 'middle', f: F.text3 }); } else {
      text(x, yr + 31, dunkel ? 'aus' : kw(summeKw(qa) + summeKw(qb)), { h: 10, anker: 'middle', f: dunkel ? F.schlecht : F.text2, fett: dunkel });
      // Drei Balken: Strom je Phase am stärker belasteten Anschluss, 100 % = Nennstrom
      const haupt = qb && Math.max(...qb.strom) > Math.max(...qa.strom) ? qb : qa;
      const nenn = a.nenn || 16;
      [0, 1, 2].forEach(i => {
        const bx = x - 17 + i * 13;
        kasten(bx, yr + 40, 8, 40, { r: 2, b: 0, s: 'none', f: F.flaeche2 });
        const q = Math.min(1, haupt.strom[i] / nenn);
        if (q > 0.005) kasten(bx, yr + 80 - 40 * q, 8, 40 * q, { r: Math.min(2, 20 * q), b: 0, s: 'none', f: stufe(haupt.strom[i] / nenn) });
        text(bx + 4, yr + 91, `L${i + 1}`, { h: 7.5, anker: 'middle', f: F.text3 });
      });
    }
    if (o.schirm) out.push(`<rect class="sb-wahl" data-schrank="${xml(a.v.id)}" x="${n(x - w / 2)}" y="${n(yr)}" width="${w}" height="${M.rack}" rx="7"><title>${xml(`${a.v.name}, ${a.v.typ}`)}</title></rect>`);
  }

  // Kühlung und Nebenverbraucher
  if (l.kalt.length) {
    const x = l.xK + 40;
    const an = b.an.uvK;
    const last = b.last.uvK;
    leitung([[x, M.hv], [x, M.uv]], b.kw.uvK, farbe('k', last, an), an);
    kasten(l.xK, M.uv, 172, M.uvH, { s: aus.has('uvK') || last > 1.0001 ? F.schlecht : F.linie, f: aus.has('uvK') ? F.schlechtZart : F.flaeche });
    text(l.xK + 14, M.uv + 18, 'Kühlung und Licht', { h: 12, fett: true });
    text(l.xK + 14, M.uv + 34, an ? `${kw(b.kw.uvK)} · ${v.uv.uvK.nenn} A` : 'ohne Strom', { f: an ? F.text2 : F.schlecht });
    if (an) text(l.xK + 158, M.uv + 34, `${de(100 * last)} %`, { fett: true, anker: 'end', f: stufe(last) });
    if (aus.has('uvK')) kreuz(l.xK + 152, M.uv + 24, 7);
    griff('uvK', l.xK, M.uv, 172, M.uvH, 'Kühlung und Licht');
    for (let i = 0; i < l.kalt.length; i += 4) {
      const teil = l.kalt.slice(i, i + 4);
      const y = M.zeilen + (i / 4) * (M.tap + M.rack + 40);
      const vorher = i ? M.zeilen + (i / 4 - 1) * (M.tap + M.rack + 40) : M.uv + M.uvH;
      const xs = l.xK + 4;
      const rest = l.kalt.slice(i).reduce((s, a) => s + summeKw(b.je.get(a.id)), 0);
      leitung(i ? [[xs, vorher], [xs, y]] : [[x, vorher], [x, y]], rest, farbe('k', last, an), an);
      leitung([[xs, y], [l.xK + 16 + (teil.length - 0.5) * ZELLE, y]], rest, farbe('k', last, an), an);
      teil.forEach((a, j) => einheit(a, l.xK + 16 + (j + 0.5) * ZELLE, y, true));
    }
  }
  out.push('</g>');
  if (!o.schirm) {
    const y = hoehe - 14;
    const teile = o.farbe === 'weg' ? [['Weg A', F.a], ['Weg B', F.b], ['Kühlung', F.k]] : [['bis 80 %', F.gut], ['80 bis 100 %', F.knapp], ['überlastet', F.schlecht]];
    teile.push(['ohne Strom', F.aus]);
    teile.forEach(([t, f], i) => { out.push(`<rect x="${24 + i * 104}" y="${y - 9}" width="16" height="5" rx="2" fill="${f}"/>`); text(46 + i * 104, y - 3, t, { h: 10, f: F.text2 }); });
    text(24 + teile.length * 104, y - 3, 'Linienbreite = Leistung. Planungshilfe, ersetzt keine Elektroplanung.', { h: 10, f: F.text3 });
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(breite)} ${n(hoehe)}"${o.schirm ? ' class="schaltbild"' : ` width="${n(breite)}" height="${n(hoehe)}"`} font-family="'Open Sans', Arial, sans-serif" role="${o.schirm ? 'group' : 'img'}" aria-label="Schaltbild der Stromversorgung">${o.schirm ? '' : `<rect width="100%" height="100%" fill="${F.grund}"/>`}${out.join('')}</svg>`;
}
