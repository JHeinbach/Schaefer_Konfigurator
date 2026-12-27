/* =====================================================================
   Gesten auf dem Grundriss: jede Funktion beginnt beim Drücken und liefert { bewegt(punkt, e), ende(punkt, e, gezogen), abbruch() }
   ---------------------------------------------------------------------
   Gezogen wird an einer Vorschau (stand.js: vorschau, geister, linien). Erst beim Loslassen läuft genau ein Befehl, das ist ein Schritt im Verlauf.
   punkt = { x, z } im Raum und { px, py } im Bild. Mit gedrückter Befehlstaste (Mod) rastet nichts ein, mit Umschalt bleibt die Richtung fest, mit Alt entsteht eine Kopie.
   ===================================================================== */
import { ausfuehren } from '../../kern/befehle.js';
import { raumVon } from '../../kern/modell.js';
import { mehrzahl, zahl } from '../format.js';
import { istGewaehlt, melden, raumJetzt, tun, waehlen, z } from '../zustand.js';
import { abstaende, drehKasten, einfuegestelle, formVon, hindernisse, imRechteck, kastenVon, masseVon, punkt as reihenPunkt, raumKasten, reihenBild, schneiden, vereinen } from './geo.js';
import { einrasten, punktEinrasten } from './einrasten.js';
import { tuerPos, wandBei } from './einsetzen.js';
import { vorlageFang } from './vorlage.js';
import { aendern, einpassen, fangSchritt, kamera, kameraSetzen, ruhe, s, schieben, versteckt, werkzeugSetzen } from './stand.js';

const frei = e => e.metaKey || e.ctrlKey;
const tol = raum => 8 / kamera(raum).s;

/* ---------- Ausschnitt schieben ---------- */
export function schiebenGeste(p0) {
  let alt = p0;
  return { bewegt(p) { schieben(p.px - alt.px, p.py - alt.py); alt = p; }, ende() {}, abbruch() {}, zeiger: 'grabbing', ohneRand: true };
}

/* ---------- Auswahlrahmen ---------- */
export function rahmenGeste(p0, e0) {
  const vorher = e0.shiftKey ? z.auswahl : [];
  const p = z.projekt;
  const raum = raumJetzt();
  const aus = versteckt();
  return {
    bewegt(q) {
      aendern({ rahmen: { a: p0, b: q }, zieht: true });
      const neu = imRechteck(p, raum, { x0: Math.min(p0.x, q.x), x1: Math.max(p0.x, q.x), z0: Math.min(p0.z, q.z), z1: Math.max(p0.z, q.z) }, aus);
      waehlen([...vorher, ...neu.filter(n => !vorher.some(v => v.id === n.id))]);
    },
    ende(q, e, gezogen) { aendern(ruhe); if (!gezogen && !e0.shiftKey) waehlen(null); },
    abbruch() { aendern(ruhe); waehlen(vorher); },
  };
}

/* ---------- Reihen und Objekte bewegen ---------- */
const objektBewegt = (raum, o, dx, dz) => (o.art === 'tuer'
  ? { ...o, pos: Math.min((o.wand % 2 ? raum.tiefe : raum.breite) / 2 - o.breite / 2, Math.max(-(o.wand % 2 ? raum.tiefe : raum.breite) / 2 + o.breite / 2, o.pos + (o.wand % 2 ? dz : dx))) }
  : { ...o, x: o.x + dx, z: o.z + dz, ...(o.art === 'mass' ? { x2: o.x2 + dx, z2: o.z2 + dz } : {}) });
/** Raum, in dem die Teile um dx, dz versetzt sind (kopie: zusätzlich statt verschoben) */
export function verschoben(raum, ids, dx, dz, kopie = false) {
  const neu = { ...raum };
  if (kopie) {
    neu.reihen = [...raum.reihen, ...raum.reihen.filter(q => ids.has(q.id)).map(q => ({ ...q, id: `${q.id}-neu`, x: q.x + dx, z: q.z + dz }))];
    neu.objekte = [...raum.objekte, ...raum.objekte.filter(o => ids.has(o.id)).map(o => ({ ...objektBewegt(raum, o, dx, dz), id: `${o.id}-neu` }))];
    return neu;
  }
  if (raum.reihen.some(q => ids.has(q.id))) neu.reihen = raum.reihen.map(q => (ids.has(q.id) ? { ...q, x: q.x + dx, z: q.z + dz } : q));
  if (raum.objekte.some(o => ids.has(o.id))) neu.objekte = raum.objekte.map(o => (ids.has(o.id) ? objektBewegt(raum, o, dx, dz) : o));
  return neu;
}
export function bewegenGeste(p0, e0, ids) {
  const p = z.projekt;
  const raum = raumJetzt();
  const kopie = e0.altKey;
  const menge = new Set(ids);
  const reihen = raum.reihen.filter(q => menge.has(q.id));
  const objekte = raum.objekte.filter(o => menge.has(o.id));
  if (objekte.length === 1 && !reihen.length && objekte[0].art === 'tuer') return tuerGeste(p0, objekte[0], kopie);
  const kasten = vereinen([...reihen.map(q => ({ art: 'reihe', id: q.id })), ...objekte.filter(o => o.art !== 'tuer').map(o => ({ art: 'objekt', id: o.id }))].map(e => kastenVon(p, raum, e)));
  const andere = hindernisse(p, raum, kopie ? null : menge);
  let r = null;
  if (reihen.length && reihen.every(q => q.r === reihen[0].r)) r = reihen[0].r;
  else if (!reihen.length && objekte.length === 1 && ['schrank', 'produkt'].includes(objekte[0].art) && !(objekte[0].dreh % 90)) r = ((objekte[0].dreh / 90) % 4 + 4) % 4;
  let weg = { dx: 0, dz: 0 };
  return {
    zeiger: 'move',
    bewegt(q, e) {
      let [dx, dz] = [q.x - p0.x, q.z - p0.z];
      let achsen = 'xz';
      if (e.shiftKey) { if (Math.abs(dx) > Math.abs(dz)) { dz = 0; achsen = 'x'; } else { dx = 0; achsen = 'z'; } }
      let linien = [];
      if (kasten) {
        const k = { x0: kasten.x0 + dx, x1: kasten.x1 + dx, z0: kasten.z0 + dz, z1: kasten.z1 + dz };
        if (!frei(e)) {
          const f = einrasten({ kasten: k, r, andere, raum, raster: fangSchritt(), tol: tol(raum), achsen });
          [dx, dz, linien] = [dx + f.dx, dz + f.dz, f.linien];
        }
      }
      weg = { dx: Math.round(dx), dz: Math.round(dz) };
      const n = kasten && { x0: kasten.x0 + weg.dx, x1: kasten.x1 + weg.dx, z0: kasten.z0 + weg.dz, z1: kasten.z1 + weg.dz };
      aendern({ vorschau: verschoben(raum, menge, weg.dx, weg.dz, kopie), zieht: true, linien, abstaende: n ? abstaende(n, andere, raum) : [], zeiger: q });
    },
    ende(q, e, gezogen) {
      if (gezogen && (weg.dx || weg.dz)) {
        if (kopie) {
          const neu = tun('plan.verdoppeln', { teile: ids, ...weg });
          if (neu) waehlen(neu.map((id, i) => ({ art: i < reihen.length ? 'reihe' : 'objekt', id })));
        } else tun('plan.bewegen', { teile: ids, ...weg });
      }
      aendern(ruhe);
    },
    abbruch() { aendern(ruhe); },
  };
}
function tuerGeste(p0, o, kopie) {
  const raum = raumJetzt();
  let ziel = null;
  return {
    zeiger: 'move',
    bewegt(q, e) {
      const w = wandBei(raum, q.x, q.z);
      ziel = { wand: w.wand, pos: tuerPos(raum, w.wand, w.pos, o.breite, frei(e) ? 10 : fangSchritt()) };
      const lang = ziel.wand % 2 ? raum.tiefe : raum.breite;
      aendern({ vorschau: { ...raum, objekte: raum.objekte.map(x => (x === o ? { ...o, ...ziel } : x)) }, zieht: true, hinweis: `${zahl(ziel.pos + lang / 2 - o.breite / 2)} | ${zahl(lang / 2 - ziel.pos - o.breite / 2)}`, zeiger: q });
    },
    ende(q, e, gezogen) {
      if (gezogen && ziel) {
        if (kopie) waehlen({ art: 'objekt', id: tun('objekt.neu', { raum: raum.id, art: 'tuer', breite: o.breite, ...ziel }) });
        else tun('objekt.aendern', { objekt: o.id, ...ziel });
      }
      aendern(ruhe);
    },
    abbruch() { aendern(ruhe); },
  };
}

/* ---------- Schränke in Reihen umstellen ---------- */
export function umstellenGeste(p0, ids) {
  const p = z.projekt;
  const raum = raumJetzt();
  const quelle = raum.reihen.find(q => q.plaetze.some(t => ids.includes(t.id)));
  const typen = raum.reihen.flatMap(q => q.plaetze.filter(t => ids.includes(t.id)).map(t => t.typ));
  const breiten = typen.map(t => masseVon(p, raum, t).breite);
  const breite = breiten.reduce((a, b) => a + b, 0);
  const tiefe = Number(raum.w.tiefe);
  const andere = hindernisse(p, raum);
  let ziel = null;
  return {
    zeiger: 'grabbing',
    bewegt(q, e) {
      const f = einfuegestelle(p, raum, q.x, q.z, { reich: 350, ohne: ids });
      if (f) {
        ziel = { reihe: f.reihe.id, stelle: f.stelle };
        aendern({ fuge: { reihe: f.reihe, laengs: f.laengs }, geister: [{ x: q.x, z: q.z, breite, tiefe, dreh: f.reihe.r * 90 }], linien: [], abstaende: [], zieht: true, zeiger: q, hinweis: '' });
        return;
      }
      const k = drehKasten(q.x, q.z, breite, tiefe, quelle.r * 90);
      const g = frei(e) ? { dx: 0, dz: 0, linien: [] } : einrasten({ kasten: k, r: quelle.r, andere, raum, raster: fangSchritt(), tol: tol(raum) });
      ziel = { x: Math.round(q.x + g.dx), z: Math.round(q.z + g.dz), r: quelle.r };
      const n = drehKasten(ziel.x, ziel.z, breite, tiefe, quelle.r * 90);
      aendern({ fuge: null, geister: [{ x: ziel.x, z: ziel.z, breite, tiefe, dreh: quelle.r * 90, schlecht: andere.some(h => schneiden(h.kasten, n)) }], linien: g.linien, abstaende: abstaende(n, andere, raum), zieht: true, zeiger: q, hinweis: 'Neue Reihe' });
    },
    ende(q, e, gezogen) { if (gezogen && ziel) tun('plan.umstellen', { plaetze: ids, ...ziel }); aendern(ruhe); },
    abbruch() { aendern(ruhe); },
  };
}

/* ---------- Reihe am Ende länger oder kürzer ziehen ---------- */
export function reihenendeGeste(p0, g, klick) {
  const p = z.projekt;
  const raum = raumJetzt();
  const reihe = raum.reihen.find(q => q.id === g.reihe);
  const { laenge, breiten, tiefen, T } = reihenBild(p, raum, reihe);
  const l = reihe.plaetze;
  const reihenfolge = g.seite > 0 ? [...l].reverse() : l;
  const typ = (reihenfolge.find(t => t.typ !== 'K' && t.typ !== 'L') || reihenfolge[0]).typ;
  const m = masseVon(p, raum, typ);
  const [ax, az] = reihenPunkt({ ...reihe, x: 0, z: 0 }, g.seite, 0);
  let n = 0;
  return {
    zeiger: reihe.r % 2 ? 'ns-resize' : 'ew-resize',
    bewegt(q) {
      const weit = (q.x - p0.x) * ax + (q.z - p0.z) * az;
      n = weit > 0 ? Math.min(60 - l.length, Math.round(weit / m.breite)) : 0;
      if (weit < 0) {
        let rest = -weit;
        const br = g.seite > 0 ? [...breiten].reverse() : breiten;
        while (-n < l.length - 1 && rest > br[-n] / 2) { rest -= br[-n]; n--; }
      }
      const geister = [];
      if (n > 0) {
        const [x, zz] = reihenPunkt(reihe, g.seite * (laenge / 2 + n * m.breite / 2), (T - m.tiefe) / 2);
        geister.push({ x, z: zz, breite: n * m.breite, tiefe: m.tiefe, dreh: reihe.r * 90 });
      } else if (n < 0) {
        const weg = (g.seite > 0 ? [...breiten].reverse() : breiten).slice(0, -n).reduce((a, b) => a + b, 0);
        const [x, zz] = reihenPunkt(reihe, g.seite * (laenge / 2 - weg / 2), (T - Math.max(...tiefen)) / 2);
        geister.push({ x, z: zz, breite: weg, tiefe: Math.max(...tiefen), dreh: reihe.r * 90, schlecht: true, weg: true });
      }
      aendern({ geister, zieht: true, zeiger: q, hinweis: n ? `${n > 0 ? '+' : '−'}${mehrzahl(Math.abs(n), 'Platz', 'Plätze')}` : '' });
    },
    ende(q, e, gezogen) {
      aendern(ruhe);
      if (!gezogen) { klick?.(e, reihe, g.seite > 0 ? l.length : 0); return; }
      if (n > 0) tun('platz.einfuegen', { reihe: reihe.id, typ, stelle: g.seite > 0 ? l.length : 0, anzahl: Math.min(24, n) });
      if (n < 0) tun('platz.entfernen', { plaetze: reihenfolge.slice(0, -n).map(t => t.id) });
    },
    abbruch() { aendern(ruhe); },
  };
}

/* ---------- Wände ---------- */
export function wandGeste(p0, wand) {
  const p = z.projekt;
  const raum = raumJetzt();
  const k0 = { ...kamera(raum) };
  const feld = wand % 2 ? 'breite' : 'tiefe';
  const aussen = wand === 1 || wand === 2 ? 1 : -1;
  let um = 0;
  const schritt = e => (frei(e) ? 10 : Math.max(100, fangSchritt()));
  return {
    zeiger: wand % 2 ? 'ew-resize' : 'ns-resize',
    ohneRand: true,
    bewegt(q, e) {
      const weit = (wand % 2 ? q.px - p0.px : q.py - p0.py) / k0.s * aussen;
      const st = schritt(e);
      const neu = Math.max(1500, Math.min(60000, Math.round((raum[feld] + weit) / st) * st));
      um = neu - raum[feld];
      const v = um ? raumVon(ausfuehren(p, 'plan.wand', { raum: raum.id, wand, um }).projekt, raum.id) : raum;
      if (wand === 3) kameraSetzen(raum, { px: k0.px - um * k0.s });
      if (wand === 0) kameraSetzen(raum, { pz: k0.pz - um * k0.s });
      aendern({ vorschau: v, zieht: true, zeiger: null, schwebt: { wand } });
      aendern({ zeiger: { x: wand === 1 ? v.breite / 2 : wand === 3 ? -v.breite / 2 : 0, z: wand === 2 ? v.tiefe / 2 : wand === 0 ? -v.tiefe / 2 : 0 }, hinweis: `${wand % 2 ? 'Breite' : 'Tiefe'} ${zahl(v[feld])} mm` });
    },
    ende(q, e, gezogen) { if (gezogen && um) tun('plan.wand', { raum: raum.id, wand, um }); else waehlen({ art: 'raum', id: raum.id }); aendern(ruhe); },
    abbruch() { kameraSetzen(raum, k0); aendern(ruhe); },
  };
}

/* ---------- Größe von Säulen und Flächen, Enden von Maßlinien ---------- */
export function groesseGeste(g) {
  const p = z.projekt;
  const raum = raumJetzt();
  const o = raum.objekte.find(x => x.id === g.id);
  const w = (o.dreh || 0) * Math.PI / 180;
  const [c, si] = [Math.cos(w), Math.sin(w)];
  const andere = hindernisse(p, raum, new Set([o.id]));
  const max = o.art === 'saeule' ? 3000 : 30000;
  let neu = null;
  const seite = (richtung, ist, wert) => {
    if (!richtung) return [ist, 0];
    const lang = Math.min(max, Math.max(100, Math.round((ist / 2 + richtung * wert) / 10) * 10));
    return [lang, richtung * (lang - ist) / 2];
  };
  return {
    zeiger: g.u && g.v ? (g.u * g.v > 0 ? 'nwse-resize' : 'nesw-resize') : g.u ? 'ew-resize' : 'ns-resize',
    bewegt(q, e) {
      const f = o.dreh % 90 || frei(e) ? q : punktEinrasten({ ...q, andere, raum, raster: fangSchritt(), tol: tol(raum) });
      const [dx, dz] = [f.x - o.x, f.z - o.z];
      const [breite, mu] = seite(g.u, o.breite, dx * c - dz * si);
      const [tiefe, mv] = seite(g.v, o.tiefe, dx * si + dz * c);
      neu = { breite, tiefe, x: Math.round(o.x + mu * c + mv * si), z: Math.round(o.z - mu * si + mv * c) };
      aendern({ vorschau: { ...raum, objekte: raum.objekte.map(x => (x === o ? { ...o, ...neu } : x)) }, zieht: true, zeiger: q, hinweis: `${zahl(breite)} × ${zahl(tiefe)}` });
    },
    ende(q, e, gezogen) { if (gezogen && neu) tun('objekt.aendern', { objekt: o.id, ...neu }); aendern(ruhe); },
    abbruch() { aendern(ruhe); },
  };
}
/** Zweiter Punkt mit Umschalt waagerecht oder senkrecht */
export const gerade = (a, b, e) => (!e.shiftKey ? b : Math.abs(b.x - a.x) > Math.abs(b.z - a.z) ? { ...b, z: a.z } : { ...b, x: a.x });
export const fang = (q, e, ohne = null) => {
  const raum = raumJetzt();
  if (frei(e)) return { ...q, x: Math.round(q.x), z: Math.round(q.z) };
  const ecke = vorlageFang(raum, q.x, q.z, 1.4 * tol(raum));
  if (ecke) return { ...q, ...ecke };
  return { ...q, ...punktEinrasten({ ...q, andere: hindernisse(z.projekt, raum, ohne), raum, raster: 10, tol: tol(raum) }) };
};
export function masspunktGeste(g) {
  const raum = raumJetzt();
  const o = raum.objekte.find(x => x.id === g.id);
  let neu = null;
  return {
    zeiger: 'crosshair',
    bewegt(q, e) {
      const fest = g.i === 1 ? { x: o.x2, z: o.z2 } : { x: o.x, z: o.z };
      const f = gerade(fest, fang(q, e), e);
      neu = g.i === 1 ? { x: Math.round(f.x), z: Math.round(f.z) } : { x2: Math.round(f.x), z2: Math.round(f.z) };
      aendern({ vorschau: { ...raum, objekte: raum.objekte.map(x => (x === o ? { ...o, ...neu } : x)) }, zieht: true, zeiger: q });
    },
    ende(q, e, gezogen) { if (gezogen && neu) tun('objekt.aendern', { objekt: o.id, ...neu }); aendern(ruhe); },
    abbruch() { aendern(ruhe); },
  };
}

/* ---------- Messen und Maßlinie: Klick, Klick oder ziehen ---------- */
export function messGeste(p0, e0, { fertig }) {
  const offen = s.messung && !s.messung.fertig ? s.messung : null;
  const a = offen ? offen.a : fang(p0, e0);
  if (!offen) aendern({ messung: { a, b: a, fertig: false } });
  return {
    zeiger: 'crosshair',
    bewegt(q, e) { aendern({ messung: { a, b: gerade(a, fang(q, e), e), fertig: false } }); },
    ende(q, e, gezogen) {
      if (!gezogen && !offen) return; // erster Klick, der zweite folgt
      const b = gerade(a, fang(q, e), e);
      if (Math.hypot(b.x - a.x, b.z - a.z) < 5) return;
      aendern({ messung: { a, b, fertig: true } });
      fertig(a, b);
    },
    abbruch() { aendern({ messung: null }); },
  };
}

/** Aus zwei Punkten eine bleibende Maßlinie machen */
export function massGeste(a, b) {
  const id = tun('objekt.neu', { raum: raumJetzt().id, art: 'mass', x: Math.round(a.x), z: Math.round(a.z), x2: Math.round(b.x), z2: Math.round(b.z) });
  werkzeugSetzen('wahl');
  if (id) waehlen({ art: 'objekt', id });
}

/* ---------- Rechteck: gesperrte Fläche oder Ecke abziehen ---------- */
/** Ecke des Raums, die einem Punkt am nächsten liegt: { ecke, a } */
export function naechsteEcke(raum, q) {
  const k = raumKasten(raum);
  return [[k.x0, k.z0], [k.x1, k.z0], [k.x1, k.z1], [k.x0, k.z1]].map(([x, zz], ecke) => ({ ecke, a: { x, z: zz }, ab: Math.hypot((q.x - x) / raum.breite, (q.z - zz) / raum.tiefe) })).sort((a, b) => a.ab - b.ab)[0];
}
export function rechteckGeste(p0, e0, art) {
  const p = z.projekt;
  const raum = raumJetzt();
  const raster = q => (frei(e0) ? q : art === 'zuschnitt' ? fang(q, e0) : { ...q, ...punktEinrasten({ ...q, andere: hindernisse(p, raum), raum, raster: fangSchritt(), tol: tol(raum) }) });
  const a = raster(p0);
  const fertig = id => { if (id) { waehlen({ art: 'objekt', id }); werkzeugSetzen('wahl'); } };
  return {
    zeiger: 'crosshair',
    bewegt(q) { aendern({ rahmen: { a, b: raster(q), art }, zieht: true }); },
    ende(q, e, gezogen) {
      aendern(ruhe);
      const b = raster(q);
      if (art === 'ecke' && !gezogen) {
        const n = naechsteEcke(raum, b);
        const [breite, tiefe] = [Math.abs(b.x - n.a.x), Math.abs(b.z - n.a.z)];
        if (breite >= 100 && tiefe >= 100) fertig(tun('plan.ecke', { raum: raum.id, ecke: n.ecke, breite, tiefe }));
        return;
      }
      const k = { x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), z0: Math.min(a.z, b.z), z1: Math.max(a.z, b.z) };
      if (!gezogen && art === 'zuschnitt') return;
      if (!gezogen) { fertig(tun('objekt.neu', { raum: raum.id, art: 'block', x: a.x, z: a.z, hoehe: raum.hoehe })); return; }
      if (k.x1 - k.x0 < 100 || k.z1 - k.z0 < 100) return;
      if (art === 'zuschnitt') { tun('plan.zuschneiden', { raum: raum.id, ...k }); werkzeugSetzen('wahl'); einpassen(); return; }
      if (art === 'ecke') {
        const w = raumKasten(raum);
        for (const c of ['x0', 'z0']) k[c] = Math.max(k[c], w[c]);
        for (const c of ['x1', 'z1']) k[c] = Math.min(k[c], w[c]);
        const an = [k.x0 <= w.x0 + 1, k.x1 >= w.x1 - 1, k.z0 <= w.z0 + 1, k.z1 >= w.z1 - 1].some(Boolean);
        const anEcke = raum.objekte.some(o => formVon(raum).ecken.has(o.id) && schneiden(kastenVon(p, raum, { art: 'objekt', id: o.id }), k, -2));
        if (!an && !anEcke) { melden('Abgezogene Flächen liegen an einer Wand. Bitte an der Wand oder in einer Ecke beginnen.'); return; }
        if (k.x1 <= k.x0 || k.z1 <= k.z0) return;
      }
      fertig(tun('objekt.neu', { raum: raum.id, art: 'block', x: Math.round((k.x0 + k.x1) / 2), z: Math.round((k.z0 + k.z1) / 2), breite: Math.round(k.x1 - k.x0), tiefe: Math.round(k.z1 - k.z0), hoehe: art === 'ecke' ? 8000 : raum.hoehe, ...(art === 'ecke' ? { name: 'Wand' } : {}) }));
    },
    abbruch() { aendern(ruhe); },
  };
}

/* ---------- Vorlage verschieben ---------- */
export function vorlageGeste(p0) {
  const raum = raumJetzt();
  const v = raum.planvorlage;
  let neu = null;
  return {
    zeiger: 'move',
    bewegt(q) { neu = { x: Math.round(v.x + q.x - p0.x), z: Math.round(v.z + q.z - p0.z) }; aendern({ vorschau: { ...raum, planvorlage: { ...v, ...neu } }, zieht: true }); },
    ende(q, e, gezogen) { if (gezogen && neu) tun('plan.vorlage', { raum: raum.id, werte: neu }); aendern(ruhe); },
    abbruch() { aendern(ruhe); },
  };
}

/** Was wird bewegt, wenn auf diesem Teil gezogen wird? */
export function ziehenAn(p0, e, h) {
  if (h.art === 'platz') {
    if (istGewaehlt('platz', h.id) && !e.altKey) return umstellenGeste(p0, z.auswahl.filter(x => x.art === 'platz').map(x => x.id));
    const teile = istGewaehlt('reihe', h.reihe) ? z.auswahl.filter(x => ['reihe', 'objekt'].includes(x.art)).map(x => x.id) : [h.reihe];
    if (teile.length === 1 && !istGewaehlt('reihe', h.reihe)) waehlen({ art: 'reihe', id: h.reihe });
    return bewegenGeste(p0, e, teile);
  }
  if (!istGewaehlt(h.art, h.id)) waehlen({ art: h.art, id: h.id });
  return bewegenGeste(p0, e, z.auswahl.filter(x => ['reihe', 'objekt'].includes(x.art)).map(x => x.id));
}
