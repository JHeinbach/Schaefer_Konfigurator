/* =====================================================================
   Raumplaner – Zeichenwerkzeuge im Grundriss
   ---------------------------------------------------------------------
   Jedes Werkzeug zeigt vor dem Klick, was entsteht. Mehrfach nutzbar; „Auswählen“ beendet es.
   Inhalt
     1. Zwischenwand (Klick–Klick oder Ziehen, Kette bis Doppelklick)  2. Tür, Fenster, Durchgang an der nächsten Wand
     3. Pfeiler und Einbauten  4. Messen  5. Vorschau zeichnen
   ===================================================================== */
import { raumGeometrie, oeffnungenGeometrie, neueId } from '/shared/raumplan.js';
import * as B from '/shared/raum-bearbeiten.js';
import { einbau } from '/shared/raum-einbauten.js';
import { oeffnungZeichnung, einbauZeichnung, fmtM } from './plan2d.js';

const len = (a, b) => Math.hypot(b.x - a.x, b.y - a.y), r1 = v => Math.round(v * 10) / 10;
export function createWerkzeuge({ ebene, app, stand, k }) {
  let start = null, maus = null, gezogen = false, mass = null, letztes = '';
  const werkzeug = () => { const s = stand(); return s?.modus === 'raum' ? s.werkzeug || 'waehlen' : 'waehlen'; };
  const aktiv = () => werkzeug() !== 'waehlen';
  const opt = () => stand()?.werkzeugOpt || {};
  const fang = () => Math.max(60, 14 * k());
  const art = () => { const w = werkzeug(); return w.startsWith('tuer') ? { art: 'tuer', typ: w.split(':')[1] || 'dreh' } : w === 'fenster' ? { art: 'fenster' } : w === 'durchgang' ? { art: 'durchgang' } : null; };
  const vorschlag = p => B.oeffnungVorschlag(stand().raum, p, { ...art(), max: Math.max(500, 50 * k()) });
  const wandPunkt = p => B.wandFang(stand().raum, p, { start, fang: fang() });

  function bewegen(p, zieht = false) { if (werkzeug() !== letztes) abbrechen(false); letztes = werkzeug(); maus = p; gezogen = zieht; zeichnen(); }
  function druecken(p) {
    if (werkzeug() !== letztes) abbrechen(false); letztes = werkzeug(); maus = p;
    const w = werkzeug(), s = stand();
    if (w === 'wand') { const f = wandPunkt(p); if (!start) { start = f.p; zeichnen(); return; } wandSetzen(f); return; }
    if (w === 'messen') { const f = B.wandFang(s.raum, p, { start: mass && !mass.b ? mass.a : null, fang: fang(), raster: 10 }); if (!mass || mass.b) mass = { a: f.p }; else mass = { a: mass.a, b: f.p }; zeichnen(); return; }
    const a = art();
    if (a) {
      const v = vorschlag(p); if (!v) { app.hinweis('Bitte auf eine Wand klicken.'); return; }
      let id = null; app.raumAendern(r => { id = B.oeffnungNeu(r, v).id; }); app.raumWaehle({ art: 'oeffnung', id }); return;
    }
    if (w === 'pfeiler' || w === 'stuetze') { const id = neueId('p'); app.raumAendern(r => r.pfeiler.push({ id, form: w === 'stuetze' ? 'rund' : 'rechteck', x: Math.round(p.x / 50) * 50, y: Math.round(p.y / 50) * 50, b: 400, t: 400, rot: 0 })); app.raumWaehle({ art: 'pfeiler', id }); return; }
    if (w.startsWith('einbau:')) { const e = w.slice(7); let id = null; app.raumAendern(r => { id = B.einbauNeu(r, B.einbauVorschlag(r, p, e), e).id; }); app.raumWaehle({ art: 'objekt', id }); }
  }
  function loslassen(p, weit) { if (werkzeug() === 'wand' && start && weit && gezogen) { maus = p; wandSetzen(wandPunkt(p)); start = null; gezogen = false; zeichnen(); } }
  function wandSetzen(f) {
    if (len(start, f.p) < 100) return;
    const von = start; let id = null;
    app.raumAendern(r => { id = B.innenwandNeu(r, von, f.p, { dicke: opt().dicke || 115, art: opt().wandart || 'wand' })?.id; });
    // Endet die Wand an einer anderen Wand, ist sie fertig – sonst geht es am Ende weiter
    start = f.art === 'wand' || f.art === 'ecke' ? null : f.p;
    if (id) app.raumWaehle({ art: 'innenwand', id });
    zeichnen();
  }
  function kette() { if (start) { start = null; zeichnen(); } }
  function abbrechen(neu = true) { const war = !!(start || mass); start = null; mass = null; maus = null; gezogen = false; if (neu) zeichnen(); return war; }

  /* 5. Vorschau */
  function zeichnen() {
    const s = stand(), K = k(); if (!s || !aktiv()) { if (ebene.firstChild) ebene.innerHTML = ''; return; }
    const out = [], w = werkzeug(), text = (p, t) => `<g transform="translate(${r1(p.x)} ${r1(p.y)})"><rect x="${r1(-(t.length * 3.9 + 9) * K)}" y="${r1(-11 * K)}" width="${r1((t.length * 7.8 + 18) * K)}" height="${r1(22 * K)}" rx="${r1(6 * K)}"/><text font-size="${r1(12.5 * K)}" text-anchor="middle" dominant-baseline="central">${t}</text></g>`;
    const punkt = (p, kl = '') => `<circle class="${kl}" cx="${r1(p.x)}" cy="${r1(p.y)}" r="${r1(4.5 * K)}" stroke-width="${r1(1.8 * K)}"/>`;
    if (w === 'wand' && maus) {
      const f = wandPunkt(maus);
      for (const h of f.hilfen) out.push(`<line class="hilfe" x1="${r1(h.a.x)}" y1="${r1(h.a.y)}" x2="${r1(h.b.x)}" y2="${r1(h.b.y)}" stroke-width="${r1(K)}" stroke-dasharray="${r1(5 * K)} ${r1(5 * K)}"/>`);
      if (start) { out.push(`<line class="neu" x1="${r1(start.x)}" y1="${r1(start.y)}" x2="${r1(f.p.x)}" y2="${r1(f.p.y)}" stroke-width="${opt().dicke || 115}"/>`, punkt(start)); if (len(start, f.p) > 100) out.push(text({ x: (start.x + f.p.x) / 2, y: (start.y + f.p.y) / 2 }, fmtM(len(start, f.p)))); }
      out.push(punkt(f.p, f.art === 'frei' ? '' : 'fest'));
    } else if (w === 'messen') {
      const a = mass?.a, b = mass?.b || (a && maus ? B.wandFang(s.raum, maus, { start: a, fang: fang(), raster: 10 }).p : null);
      if (a && b) { out.push(`<line class="mass" x1="${r1(a.x)}" y1="${r1(a.y)}" x2="${r1(b.x)}" y2="${r1(b.y)}" stroke-width="${r1(1.8 * K)}"/>`, punkt(a), punkt(b), text({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, fmtM(len(a, b)))); }
      else if (maus) out.push(punkt(B.wandFang(s.raum, maus, { fang: fang(), raster: 10 }).p));
    } else if (maus && art()) {
      const v = vorschlag(maus);
      if (v) { const geo = raumGeometrie(s.raum), o = oeffnungenGeometrie({ ...s.raum, oeffnungen: [{ id: 'neu', ...v }] }, geo)[0]; out.push(`<g class="geist">${oeffnungZeichnung(o, '', K)}</g>`); const g = B.oeffnungAbstaende(s.raum, v), m = { x: o.mitte.x + o.n.x * (o.bis + 26 * K), y: o.mitte.y + o.n.y * (o.bis + 26 * K) }; out.push(text(m, `${fmtM(g.links)} | ${fmtM(g.rechts)}`)); }
    } else if (maus && (w === 'pfeiler' || w === 'stuetze')) { const x = Math.round(maus.x / 50) * 50, y = Math.round(maus.y / 50) * 50; out.push(w === 'stuetze' ? `<circle class="kontur" cx="${x}" cy="${y}" r="200" stroke-width="${r1(1.6 * K)}"/>` : `<rect class="kontur" x="${x - 200}" y="${y - 200}" width="400" height="400" stroke-width="${r1(1.6 * K)}"/>`); }
    else if (maus && w.startsWith('einbau:')) { const e = w.slice(7), v = B.einbauVorschlag(s.raum, maus, e); out.push(`<g class="geist">${einbauZeichnung({ id: 'neu', art: e, ...v, b: einbau(e).b, t: einbau(e).t }, K)}</g>`); }
    ebene.innerHTML = out.join('');
  }
  return { aktiv, bewegen, druecken, loslassen, kette, abbrechen, zeichnen };
}
