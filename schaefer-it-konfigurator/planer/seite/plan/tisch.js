/* =====================================================================
   Zeichenfläche: zwei Canvas (Plan und Auflage), Zeiger, Rad und Finger
   ---------------------------------------------------------------------
   tischStarten(el) → Aufräumen. Gezeichnet wird höchstens einmal je Bild und nur, wenn sich etwas geändert hat; der Plan selbst nur bei neuem Raum,
   Ausschnitt oder neuer Darstellung. Was beim Drücken passiert, steht in gesten.js.
   ===================================================================== */
import { beiAenderung, dialog, istGewaehlt, raumJetzt, tun, waehlen, z } from '../zustand.js';
import { drin, objektKasten, raumKasten, treffer, WAND } from './geo.js';
import { zeichnung } from './zeichnung.js';
import { malen, schriftNeu } from './malen.js';
import { auflage, griffBei } from './auflage.js';
import { PALETTEN } from './farben.js';
import { bestuecken, einfuegeMenue, kontextMenue, massEingeben } from './aktionen.js';
import { fang, gerade, groesseGeste, massGeste, masspunktGeste, messGeste, naechsteEcke, rahmenGeste, rechteckGeste, reihenendeGeste, schiebenGeste, vorlageGeste, wandGeste, ziehenAn } from './gesten.js';
import { hinstellen, letzteHandlung, zielVon, zielZeigen } from './einsetzen.js';
import { SkalaDialog } from './vorlage.js';
import { aendern, ansicht, beiPlan, fangSchritt, kameraStand, LINEAL, neueGroesse, nullpunkt, raumGezeigt, ruhe, s, schieben, versteckt, werkzeugSetzen, zoomen, zuRaum } from './stand.js';
import { punktEinrasten } from './einrasten.js';

const SETZT = ['saeule', 'tuer', 'text'];
let aktuell = null;
/** Punkt im Raum unter einem Zeigerereignis, auch von außerhalb der Fläche; drin = über dem Plan */
export function punktVon(e) {
  if (!aktuell) return null;
  const r = aktuell.getBoundingClientRect();
  const raum = raumGezeigt();
  if (!raum) return null;
  const [px, py] = [e.clientX - r.left, e.clientY - r.top];
  return { ...zuRaum(raum, px, py), px, py, drin: px > LINEAL && py > LINEAL && px < r.width && py < r.height };
}

export function tischStarten(el) {
  aktuell = el;
  const [unten, oben] = el.querySelectorAll('canvas');
  const [cu, co] = [unten.getContext('2d'), oben.getContext('2d')];
  let bild = 0;
  let letztes = [];
  const neu = () => { if (!bild) bild = requestAnimationFrame(zeichnen); };
  const palette = () => PALETTEN[document.documentElement.dataset.thema === 'dunkel' ? 'dunkel' : 'hell'];

  function zeichnen() {
    bild = 0;
    const p = z.projekt;
    const raum = raumGezeigt();
    if (!raum || !p || !s.breite) return;
    const dpr = Math.min(3, devicePixelRatio || 1);
    for (const c of [unten, oben]) {
      const [b, h] = [Math.round(s.breite * dpr), Math.round(s.hoehe * dpr)];
      if (c.width !== b || c.height !== h) { c.width = b; c.height = h; c.style.width = `${s.breite}px`; c.style.height = `${s.hoehe}px`; letztes = []; }
    }
    const a = ansicht();
    const farben = palette();
    const n = nullpunkt(raum);
    const jetzt = [raum, p.schraenke, z.ansicht.plan, kameraStand(), n.ox, n.oz, n.s, farben];
    if (jetzt.some((x, i) => !Object.is(x, letztes[i]))) {
      letztes = jetzt;
      cu.setTransform(dpr, 0, 0, dpr, 0, 0);
      cu.fillStyle = farben.grund;
      cu.fillRect(0, 0, s.breite, s.hoehe);
      const sicht = { x0: -n.ox / n.s, x1: (s.breite - n.ox) / n.s, z0: -n.oz / n.s, z1: (s.hoehe - n.oz) / n.s };
      malen(cu, zeichnung(p, raum, { ebenen: a.ebenen, faerben: a.faerben, versteckt: versteckt() }), { s: n.s, ox: n.ox, oz: n.oz, dpr, palette: farben, sicht, neu: () => { letztes = []; neu(); } });
    }
    auflage(co, { p, raum, palette: farben, dpr });
  }

  /* ---------- Schweben ---------- */
  const punkt = e => punktVon(e);
  function wandBeiZeiger(raum, q) {
    const n = nullpunkt(raum);
    const k = raumKasten(raum);
    const aussen = Math.max(9, WAND * n.s + 3);
    const in1 = q.x > k.x0 && q.x < k.x1;
    const in2 = q.z > k.z0 && q.z < k.z1;
    const ab = [(k.z0 - q.z) * n.s, (q.x - k.x1) * n.s, (q.z - k.z1) * n.s, (k.x0 - q.x) * n.s];
    return [0, 1, 2, 3].find(w => (w % 2 ? in2 : in1) && ab[w] > -3 && ab[w] < aussen) ?? null;
  }
  function unterZeiger(q) {
    const raum = raumJetzt();
    const p = z.projekt;
    if (!raum || !q.drin) return null;
    const g = griffBei(q.px, q.py);
    if (g) return g;
    const h = treffer(p, raum, q.x, q.z, 4 / nullpunkt(raum).s, versteckt());
    if (h && !(h.art === 'objekt' && raum.objekte.find(o => o.id === h.id)?.art === 'tuer' && !drin(objektKasten(p, raum, raum.objekte.find(o => o.id === h.id)), q.x, q.z))) return h;
    const wand = wandBeiZeiger(raum, q);
    return wand == null ? h : { art: 'wand', wand };
  }
  const gleich = (a, b) => a === b || (a && b && a.art === b.art && a.id === b.id && a.wand === b.wand && a.seite === b.seite && a.m?.id === b.m?.id && a.u === b.u && a.v === b.v);
  const ZEIGER = { mass: 'text', reihenende: 'pointer', masspunkt: 'crosshair', reihe: 'grab', platz: 'default', objekt: 'default' };
  function cursorFuer(h) {
    if (leertaste || s.werkzeug === 'hand') return 'grab';
    if (s.werkzeug === 'vorlage') return 'move';
    if (s.werkzeug !== 'wahl') return 'crosshair';
    if (!h) return 'default';
    if (h.art === 'wand') return h.wand % 2 ? 'ew-resize' : 'ns-resize';
    if (h.art === 'groesse') return h.u && h.v ? (h.u * h.v > 0 ? 'nwse-resize' : 'nesw-resize') : h.u ? 'ew-resize' : 'ns-resize';
    if ((h.art === 'platz' && (istGewaehlt('platz', h.id) || istGewaehlt('reihe', h.reihe))) || istGewaehlt(h.art, h.id)) return 'move';
    return ZEIGER[h.art] || 'default';
  }
  function schweben(q, e) {
    const w = s.werkzeug;
    const raum = raumJetzt();
    if (!raum) return;
    if (!q.drin) { aendern({ schwebt: null, zeiger: null }); return; }
    if (SETZT.includes(w)) { zielZeigen(z.projekt, raum, { art: w }, zielVon(z.projekt, raum, { art: w }, q.x, q.z, { frei: e.metaKey || e.ctrlKey }), q, false); }
    else if (w === 'ecke') {
      const f = punktEinrasten({ ...q, andere: [], raum, raster: fangSchritt(), tol: 0 });
      const k = raumKasten(raum);
      const b = { x: Math.min(k.x1, Math.max(k.x0, f.x)), z: Math.min(k.z1, Math.max(k.z0, f.z)) };
      aendern({ rahmen: { a: naechsteEcke(raum, b).a, b, art: 'ecke' }, zeiger: q });
    } else if (['messen', 'mass', 'skala', 'zuschnitt'].includes(w)) {
      const m = s.messung;
      const f = fang(q, e);
      aendern({ zeiger: f, ...(m && !m.fertig ? { messung: { a: m.a, b: gerade(m.a, f, e), fertig: false } } : {}) });
    } else {
      const h = w === 'wahl' && !leertaste ? unterZeiger(q) : null;
      const roh = h?.art === 'wand' ? { art: 'wand', wand: h.wand } : h;
      aendern({ zeiger: q, ...(gleich(roh, s.schwebt) ? {} : { schwebt: roh }) });
      el.style.cursor = cursorFuer(h);
      return;
    }
    el.style.cursor = cursorFuer(null);
  }

  /* ---------- Drücken, ziehen, loslassen ---------- */
  const finger = new Map();
  let geste = null; // { g, p0, e0, gezogen, zuletzt }
  let zange = null;
  let leertaste = false;
  let rand = 0;

  /** Anklicken wählt, ziehen bewegt */
  function auswahlGeste(p0, e0, h) {
    let g = null;
    const mehr = e0.shiftKey || e0.metaKey || e0.ctrlKey;
    const e = { art: h.art, id: h.id };
    return {
      get zeiger() { return g?.zeiger; },
      bewegt(q, ev) { g ||= ziehenAn(p0, e0, h); g.bewegt(q, ev); },
      ende(q, ev, gezogen) {
        if (g) { g.ende(q, ev, gezogen); return; }
        if (!mehr) { waehlen(e); return; }
        waehlen(istGewaehlt(e.art, e.id) ? z.auswahl.filter(x => x.id !== e.id) : [...z.auswahl.filter(x => (x.art === 'platz') === (e.art === 'platz')), e]);
      },
      abbruch() { g?.abbruch(); },
    };
  }
  function beginnen(q, e) {
    const raum = raumJetzt();
    if (e.button === 1 || leertaste || s.werkzeug === 'hand') return schiebenGeste(q);
    if (e.button) return null;
    const w = s.werkzeug;
    if (SETZT.includes(w)) {
      return {
        zeiger: 'crosshair',
        bewegt(p, ev) { schweben(p, ev); },
        ende(p, ev) {
          const e2 = hinstellen({ art: w }, zielVon(z.projekt, raumJetzt(), { art: w }, p.x, p.z, { frei: ev.metaKey || ev.ctrlKey }));
          werkzeugSetzen('wahl');
          if (e2 && w === 'text') textEingeben(e2.id, { zusammen: `#text${letzteHandlung()}` });
        },
        abbruch() { aendern(ruhe); },
      };
    }
    if (['block', 'ecke', 'zuschnitt'].includes(w)) return rechteckGeste(q, e, w);
    if (w === 'messen') return messGeste(q, e, { fertig() {} });
    if (w === 'mass') return messGeste(q, e, { fertig: massGeste });
    if (w === 'skala') return messGeste(q, e, { fertig: (a, b) => { dialog(SkalaDialog, { a, b }).then(() => werkzeugSetzen('wahl')); } });
    if (w === 'vorlage' && raum.planvorlage) return vorlageGeste(q);
    const h = unterZeiger(q);
    if (h?.art === 'mass') return { bewegt() {}, ende(p, ev, gezogen) { if (gezogen) return; if (h.m.objekt) waehlen({ art: 'objekt', id: h.m.id }); massEingeben(h.m); }, abbruch() {} };
    if (h?.art === 'reihenende') return reihenendeGeste(q, h, (ev, reihe, stelle) => einfuegeMenue(menueOrt(ev), reihe, stelle));
    if (h?.art === 'masspunkt') return masspunktGeste(h);
    if (h?.art === 'groesse') return groesseGeste(h);
    if (h?.art === 'wand') return wandGeste(q, h.wand);
    if (h) return auswahlGeste(q, e, h);
    return e.pointerType === 'touch' ? { ...schiebenGeste(q), ende(p, ev, gezogen) { if (!gezogen) waehlen(null); } } : rahmenGeste(q, e);
  }
  /** Menü am Zeiger statt an der ganzen Fläche */
  const menueOrt = e => ({ type: 'contextmenu', clientX: e.clientX, clientY: e.clientY, preventDefault() {} });
  function textEingeben(id, mit = {}) {
    const o = raumJetzt()?.objekte.find(x => x.id === id);
    if (o) aendern({ eingabe: { id, x: o.x, z: o.z, versatz: [0, 0], text: o.text || '', titel: 'Text', tun: t => tun('objekt.aendern', { objekt: id, text: t || 'Text' }, mit) } });
  }

  function runter(e) {
    if (e.target.closest('[data-ui]')) return;
    const q = punkt(e);
    if (!q) return;
    if (s.eingabe) aendern({ eingabe: null });
    finger.set(e.pointerId, q);
    if (finger.size === 2) {
      geste?.g.abbruch();
      geste = null;
      const [a, b] = [...finger.values()];
      zange = { ab: Math.hypot(a.px - b.px, a.py - b.py), mx: (a.px + b.px) / 2, my: (a.py + b.py) / 2 };
      return;
    }
    if (geste || finger.size > 2 || e.button === 2) return;
    const g = beginnen(q, e);
    if (!g) return;
    if (e.button === 1) e.preventDefault();
    geste = { g, p0: q, e0: e, gezogen: false, zuletzt: e };
    try { el.setPointerCapture(e.pointerId); } catch { /* künstliches Ereignis */ }
  }
  function bewegt(e) {
    const q = punkt(e);
    if (!q) return;
    if (finger.has(e.pointerId)) finger.set(e.pointerId, q);
    if (zange && finger.size === 2) {
      const [a, b] = [...finger.values()];
      const n = { ab: Math.hypot(a.px - b.px, a.py - b.py), mx: (a.px + b.px) / 2, my: (a.py + b.py) / 2 };
      schieben(n.mx - zange.mx, n.my - zange.my);
      if (zange.ab > 10) zoomen(n.ab / zange.ab, n.mx, n.my);
      zange = n;
      return;
    }
    if (!geste) { if (!e.target.closest?.('[data-ui]')) schweben(q, e); else aendern({ schwebt: null, zeiger: null }); return; }
    if (!geste.gezogen && Math.hypot(q.px - geste.p0.px, q.py - geste.p0.py) < (e.pointerType === 'touch' ? 9 : 4)) return;
    geste.gezogen = true;
    geste.zuletzt = e;
    geste.g.bewegt(q, e);
    if (geste.g.zeiger) el.style.cursor = geste.g.zeiger;
    amRand(q);
  }
  /** Am Rand der Fläche läuft der Plan mit */
  function amRand(q) {
    const weg = v => (v < 0 ? Math.min(14, -v / 2 + 3) : 0);
    const [x, y] = [weg(q.px - LINEAL - 14) - weg(s.breite - q.px - 14), weg(q.py - LINEAL - 14) - weg(s.hoehe - q.py - 14)];
    clearInterval(rand);
    if (!geste || geste.g.ohneRand || (!x && !y)) return;
    rand = setInterval(() => { if (!geste) { clearInterval(rand); return; } schieben(x, y); geste.g.bewegt(punkt(geste.zuletzt), geste.zuletzt); }, 16);
  }
  function hoch(e) {
    finger.delete(e.pointerId);
    if (zange) { if (finger.size < 2) zange = null; return; }
    if (!geste || e.pointerId !== geste.e0.pointerId) return;
    clearInterval(rand);
    const { g, gezogen } = geste;
    geste = null;
    if (e.type === 'pointercancel') g.abbruch(); else g.ende(punkt(e), e, gezogen);
    schweben(punkt(e), e);
  }
  function abbrechen() {
    if (geste) { clearInterval(rand); geste.g.abbruch(); geste = null; return true; }
    return false;
  }
  function doppelt(e) {
    if (e.target.closest('[data-ui]') || s.werkzeug !== 'wahl') return;
    const h = unterZeiger(punkt(e));
    if (!h) return;
    const o = h.art === 'objekt' && raumJetzt().objekte.find(x => x.id === h.id);
    if (o?.art === 'text') textEingeben(o.id);
    else if (h.art === 'platz' || o?.art === 'schrank') { waehlen({ art: h.art, id: h.id }); bestuecken(); }
  }
  function kontext(e) {
    if (e.target.closest('[data-ui]')) return;
    e.preventDefault();
    if (s.werkzeug !== 'wahl') { werkzeugSetzen('wahl'); return; }
    const h = unterZeiger(punkt(e));
    if (h && ['platz', 'reihe', 'objekt'].includes(h.art)) { if (!istGewaehlt(h.art, h.id) && !(h.art === 'platz' && istGewaehlt('reihe', h.reihe))) waehlen({ art: h.art, id: h.id }); } else waehlen(null);
    kontextMenue(menueOrt(e));
  }
  function rad(e) {
    if (e.target.closest('[data-ui]')) return;
    e.preventDefault();
    const q = punkt(e);
    if (!q) return;
    // Mausrad: feste Stufen von 120. Berührungsfeld: Zwei Finger verschieben, Auf- und Zuziehen kommt mit ctrlKey
    const maus = e.deltaMode === 1 || (e.wheelDeltaY && Math.abs(e.wheelDeltaY) % 120 === 0 && Math.abs(e.wheelDeltaY + 3 * e.deltaY) > 1);
    if (e.ctrlKey || e.metaKey) zoomen(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * (maus ? 0.004 : 0.012)), q.px, q.py);
    else if (maus && !e.shiftKey) zoomen(1.16 ** -Math.sign(e.deltaY), q.px, q.py);
    else schieben(-(e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX), e.shiftKey ? 0 : -e.deltaY);
    if (!geste) schweben(punkt(e), e);
  }
  const weg = () => { if (!geste) aendern({ zeiger: null, schwebt: null, ...(SETZT.includes(s.werkzeug) || s.werkzeug === 'ecke' ? ruhe : {}) }); };
  const inFeld = e => e.target?.closest?.('input,textarea,select,[contenteditable="true"]');
  function taste(e) {
    if (e.type === 'keydown' && e.key === 'Escape' && abbrechen()) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (e.key !== ' ' || inFeld(e) || z.dialoge.length || z.suche || (!s.zeiger && !leertaste)) return;
    e.preventDefault();
    leertaste = e.type === 'keydown';
    if (!geste) el.style.cursor = leertaste ? 'grab' : 'default';
  }

  /* ---------- An- und abmelden ---------- */
  const messen = () => {
    const r = el.getBoundingClientRect();
    if (r.width && r.height) { neueGroesse(r.width, r.height); neu(); }
  };
  const groesse = new ResizeObserver(messen);
  groesse.observe(el);
  messen();
  const thema = new MutationObserver(neu);
  thema.observe(document.documentElement, { attributes: true, attributeFilter: ['data-thema'] });
  const ab = [beiAenderung(neu), beiPlan(neu)];
  const hoeren = [[el, 'pointerdown', runter], [el, 'pointermove', bewegt], [el, 'pointerup', hoch], [el, 'pointercancel', hoch], [el, 'pointerleave', weg], [el, 'dblclick', doppelt], [el, 'contextmenu', kontext], [window, 'keyup', taste]];
  for (const [ziel, art, fn] of hoeren) ziel.addEventListener(art, fn);
  el.addEventListener('wheel', rad, { passive: false });
  addEventListener('keydown', taste, true);
  document.fonts?.ready.then(() => { schriftNeu(); letztes = []; neu(); });
  neu();
  return () => {
    abbrechen();
    cancelAnimationFrame(bild);
    clearInterval(rand);
    groesse.disconnect();
    thema.disconnect();
    ab.forEach(f => f());
    for (const [ziel, art, fn] of hoeren) ziel.removeEventListener(art, fn);
    el.removeEventListener('wheel', rad);
    removeEventListener('keydown', taste, true);
    if (aktuell === el) aktuell = null;
  };
}
