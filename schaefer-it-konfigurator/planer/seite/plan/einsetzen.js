/* =====================================================================
   Etwas aus der Bibliothek in den Raum setzen: hineinziehen mit Vorschau oder Klick auf einen sinnvollen freien Platz
   ---------------------------------------------------------------------
   Ein Ding ist { art: 'typ', id (Schranktyp) } | { art: 'vorlage', id } | { art: 'produkt', id } | { art: 'K' } | { art: 'L' } | { art: 'saeule' | 'block' | 'tuer' | 'text' }
   dingMasse(p, raum, ding) · zielVon(p, raum, ding, x, z, o) → Ziel · zielZeigen(…) Vorschau · hinstellen(ding, ziel) · einfachStellen(ding)
   ===================================================================== */
import { SCHRANK_VORLAGEN } from '../../kern/vorlagen.js';
import { SCHRANKARTEN, planbar } from '../../../werkzeug/bau/planbar.js';
import { raumJetzt, tun, tunListe, waehlen, z, melden } from '../zustand.js';
import { drehKasten, einfuegestelle, freierPlatz, hindernisse, masseProdukt, masseVon, objektKasten, raumKasten, reihenKasten, schneiden, tuerLage } from './geo.js';
import { einrasten } from './einrasten.js';
import { aendern, fangSchritt, kamera, ruhe } from './stand.js';

const REIHENPRODUKTE = ['is1-rack'];
const KUEHLER = { 'sidecooler-enterprise': 'enterprise', 'sidecooler-dx': 'dx', 'sidecooler-hpc': 'hpc' };
export const istKuehler = ding => ding.art === 'K' || (ding.art === 'produkt' && !!KUEHLER[ding.id]);
const raumMerkmale = raum => ({ hoehe: raum.w.hoehe, tiefe: raum.w.tiefe, farbe: raum.w.farbe });
/** Darf in eine Reihe? */
export function inReihe(p, ding) {
  if (['vorlage', 'K', 'L'].includes(ding.art) || istKuehler(ding)) return true;
  if (ding.art === 'typ') return !!planbar(p.schraenke.find(s => s.id === ding.id)?.produkt)?.reihe;
  return ding.art === 'produkt' && !!planbar(ding.id).reihe;
}
/** Steht für sich allein (nicht in einer Reihe)? */
const allein = (p, ding) => !inReihe(p, ding);

export function dingMasse(p, raum, ding) {
  if (ding.art === 'typ') return masseVon(p, raum, ding.id);
  if (ding.art === 'vorlage') return { breite: 800, tiefe: Number(raum.w.tiefe) };
  if (ding.art === 'K') return masseVon(p, raum, 'K');
  if (ding.art === 'L') return masseVon(p, raum, 'L');
  if (ding.art === 'produkt') return REIHENPRODUKTE.includes(ding.id) ? { breite: 800, tiefe: Number(raum.w.tiefe) } : masseProdukt(ding.id, {});
  if (ding.art === 'saeule') return { breite: 400, tiefe: 400 };
  if (ding.art === 'block') return { breite: 1200, tiefe: 1200 };
  if (ding.art === 'tuer') return { breite: 1010, tiefe: 100 };
  return { breite: 1000, tiefe: 300 };
}

/** Nächste Wand zu einem Punkt: { wand, pos, ab } */
export function wandBei(raum, x, zz) {
  const k = raumKasten(raum);
  return [{ wand: 0, pos: x, ab: zz - k.z0 }, { wand: 1, pos: zz, ab: k.x1 - x }, { wand: 2, pos: x, ab: k.z1 - zz }, { wand: 3, pos: zz, ab: x - k.x0 }].sort((a, b) => a.ab - b.ab)[0];
}
export function tuerPos(raum, wand, pos, breite, raster) {
  const lang = wand % 2 ? raum.tiefe : raum.breite;
  const grenze = lang / 2 - breite / 2;
  const s = raster || 10;
  return Math.min(grenze, Math.max(-grenze, Math.round((pos + lang / 2) / s) * s - lang / 2));
}

/** Wohin käme das Ding an dieser Stelle? { art: 'reihe', reihe, stelle, laengs } | { art: 'frei', x, z, dreh, linien, kasten } | { art: 'tuer', wand, pos } */
export function zielVon(p, raum, ding, x, zz, { frei = false } = {}) {
  const m = dingMasse(p, raum, ding);
  const raster = frei ? 0 : fangSchritt();
  if (ding.art === 'tuer') {
    const w = wandBei(raum, x, zz);
    return { art: 'tuer', wand: w.wand, pos: tuerPos(raum, w.wand, w.pos, m.breite, raster) };
  }
  if (inReihe(p, ding)) {
    const e = einfuegestelle(p, raum, x, zz, { reich: 450 });
    if (e) return { art: 'reihe', reihe: e.reihe, stelle: e.stelle, laengs: e.laengs };
  }
  const eintrag = ding.art === 'produkt' ? planbar(ding.id) : null;
  const anWand = eintrag?.aufstellung === 'wand' || (ding.art === 'typ' && planbar(p.schraenke.find(s => s.id === ding.id)?.produkt)?.aufstellung === 'wand');
  // Wandgehäuse drehen sich mit dem Rücken an die nächste Wand
  const w = wandBei(raum, x, zz);
  let dreh = ding.dreh || 0;
  if (anWand && w.ab < 1500) {
    dreh = [0, 270, 180, 90][w.wand];
    const k = raumKasten(raum);
    const [px, pz] = [[x, k.z0 + m.tiefe / 2], [k.x1 - m.tiefe / 2, zz], [x, k.z1 - m.tiefe / 2], [k.x0 + m.tiefe / 2, zz]][w.wand];
    [x, zz] = [px, pz];
  }
  const kasten = drehKasten(x, zz, m.breite, m.tiefe, dreh);
  const f = frei ? { dx: 0, dz: 0, linien: [] } : einrasten({ kasten, r: Math.round(dreh / 90) % 4, andere: hindernisse(p, raum), raum, raster, tol: 8 / kamera(raum).s });
  const lage = { x: Math.round(x + f.dx), z: Math.round(zz + f.dz) };
  return { art: 'frei', ...lage, dreh, linien: f.linien, kasten: drehKasten(lage.x, lage.z, m.breite, m.tiefe, dreh) };
}
/** Vorschau an der Maus */
export function zielZeigen(p, raum, ding, ziel, zeiger, zieht = true) {
  const m = dingMasse(p, raum, ding);
  if (ziel.art === 'tuer') {
    const l = tuerLage(raum, ziel);
    aendern({ geister: [{ ...l, breite: m.breite, tiefe: 220, front: false }], fuge: null, linien: [], zeiger, zieht });
    return;
  }
  if (ziel.art === 'reihe') {
    aendern({ geister: [{ x: zeiger.x, z: zeiger.z, ...m, dreh: ziel.reihe.r * 90 }], fuge: { reihe: ziel.reihe, laengs: ziel.laengs }, linien: [], zeiger, zieht });
    return;
  }
  const schlecht = !['text'].includes(ding.art) && hindernisse(p, raum).some(h => schneiden(h.kasten, ziel.kasten, 1));
  aendern({ geister: [{ x: ziel.x, z: ziel.z, ...m, dreh: ziel.dreh, schlecht, front: !['saeule', 'block', 'text'].includes(ding.art) }], fuge: null, linien: ziel.linien, zeiger, zieht });
}

/** Schranktyp zu einem Ding: vorhandenen nehmen oder anlegen. Rückgabe: Kennung */
function typFuer(ding, zusammen) {
  const raum = raumJetzt();
  const p = z.projekt;
  if (ding.art === 'typ') return ding.id;
  if (ding.art === 'vorlage') {
    const v = SCHRANK_VORLAGEN.find(x => x.id === ding.id);
    const werte = raumMerkmale(raum);
    const alt = p.schraenke.find(s => s.name === v.name && s.produkt === 'is1-rack' && Object.entries(werte).every(([k, x]) => String(s.werte[k]) === String(x)));
    return alt ? alt.id : tun('schrank.neu', { vorlage: ding.id, werte }, { zusammen });
  }
  return tun('schrank.neu', { produkt: ding.id, ...(ding.id === 'is1-rack' ? { werte: raumMerkmale(raum) } : {}) }, { zusammen });
}
const istSchrankProdukt = id => SCHRANKARTEN.some(e => e.id === id);

/** Zähler für Schritte, die zusammen ein Rückgängig ergeben (Schranktyp anlegen und hinstellen) */
let handlung = 0;
export const letzteHandlung = () => handlung;
/** Setzt das Ding ans Ziel und wählt es. Rückgabe: Auswahl oder null */
export function hinstellen(ding, ziel) {
  aendern(ruhe);
  const raum = raumJetzt();
  const vorher = z.projekt;
  let e = null;
  if (ziel.art === 'tuer') e = { art: 'objekt', id: tun('objekt.neu', { raum: raum.id, art: 'tuer', wand: ziel.wand, pos: ziel.pos }) };
  else if (['saeule', 'block', 'text'].includes(ding.art)) e = { art: 'objekt', id: tun('objekt.neu', { raum: raum.id, art: ding.art, x: ziel.x, z: ziel.z, ...(ding.art === 'block' ? { hoehe: Math.min(8000, raum.hoehe) } : {}) }, ding.art === 'text' ? { zusammen: `#text${++handlung}` } : {}) };
  else if (istKuehler(ding)) {
    if (ziel.art === 'reihe') {
      const art = KUEHLER[ding.id];
      const l = [...(art && raum.w.kuehlerart !== art ? [{ name: 'raum.aendern', args: { raum: raum.id, w: { kuehlerart: art } } }] : []), { name: 'platz.einfuegen', args: { reihe: ziel.reihe.id, typ: 'K', stelle: ziel.stelle } }];
      const werte = tunListe(l, { titel: 'SideCooler eingefügt' });
      if (werte) e = { art: 'platz', id: werte.at(-1) };
    } else if (ding.art === 'K') melden('SideCooler stehen zwischen den Schränken einer Reihe. Bitte auf eine Reihe ziehen.');
    else e = { art: 'objekt', id: tun('objekt.neu', { raum: raum.id, art: 'produkt', produkt: ding.id, x: ziel.x, z: ziel.z, dreh: ziel.dreh }) };
  } else if (ding.art === 'L') {
    if (ziel.art === 'reihe') e = { art: 'platz', id: tun('platz.einfuegen', { reihe: ziel.reihe.id, typ: 'L', stelle: ziel.stelle }) };
    else melden('Eine Lücke gehört in eine Reihe. Bitte auf eine Reihe ziehen.');
  } else if (ding.art === 'produkt' && !istSchrankProdukt(ding.id)) {
    e = { art: 'objekt', id: tun('objekt.neu', { raum: raum.id, art: 'produkt', produkt: ding.id, x: ziel.x, z: ziel.z, dreh: ziel.dreh }) };
  } else {
    const zusammen = `#setzen${++handlung}`, typ = typFuer(ding, zusammen);
    if (!typ) return null;
    if (ziel.art === 'reihe') e = { art: 'platz', id: tun('platz.einfuegen', { reihe: ziel.reihe.id, typ, stelle: ziel.stelle }, { zusammen }) };
    else if (allein(z.projekt, { art: 'typ', id: typ })) e = { art: 'objekt', id: tun('objekt.neu', { raum: raum.id, art: 'schrank', schrank: typ, x: ziel.x, z: ziel.z, dreh: ziel.dreh }, { zusammen }) };
    else e = { art: 'reihe', id: tun('reihe.neu', { raum: raum.id, x: ziel.x, z: ziel.z, r: Math.round(ziel.dreh / 90) % 4, plaetze: [typ] }, { zusammen }) };
  }
  if (e?.id == null || z.projekt === vorher) return null;
  waehlen(e);
  return e;
}

/** Klick in der Bibliothek: an die Auswahl anfügen, sonst an einen freien Platz */
export function einfachStellen(ding) {
  const p = z.projekt;
  const raum = raumJetzt();
  if (!raum) return null;
  const m = dingMasse(p, raum, ding);
  if (ding.art === 'tuer') {
    // Längste freie Stelle der vorderen Wand, sonst rechts
    for (const wand of [2, 1, 0, 3]) {
      for (const pos of [0, 0.5, -0.5, 0.8, -0.8]) {
        const lang = wand % 2 ? raum.tiefe : raum.breite;
        const ziel = { art: 'tuer', wand, pos: tuerPos(raum, wand, pos * (lang / 2 - 700), m.breite, 100) };
        const k = objektKasten(p, raum, { art: 'tuer', breite: m.breite, ...ziel });
        const vor = { x0: k.x0 - (wand === 1 ? 1000 : 0), x1: k.x1 + (wand === 3 ? 1000 : 0), z0: k.z0 - (wand === 2 ? 1000 : 0), z1: k.z1 + (wand === 0 ? 1000 : 0) };
        const belegt = [...hindernisse(p, raum).map(h => h.kasten), ...raum.objekte.filter(o => o.art === 'tuer').map(o => objektKasten(p, raum, o))];
        if (!belegt.some(b => schneiden(b, vor, 1))) return hinstellen(ding, ziel);
      }
    }
    return hinstellen(ding, { art: 'tuer', wand: 2, pos: 0 });
  }
  if (inReihe(p, ding)) {
    // Hinter den gewählten Platz, ans Ende der gewählten Reihe oder an die kürzeste Reihe
    const gewaehlt = z.auswahl.at(-1);
    let reihe = null;
    let stelle = null;
    if (gewaehlt?.art === 'platz') {
      reihe = raum.reihen.find(q => q.plaetze.some(t => t.id === gewaehlt.id));
      stelle = reihe ? reihe.plaetze.findIndex(t => t.id === gewaehlt.id) + 1 : null;
    } else if (gewaehlt?.art === 'reihe') {
      reihe = raum.reihen.find(q => q.id === gewaehlt.id);
      stelle = reihe?.plaetze.length;
    } else if (raum.reihen.length && istKuehler(ding)) {
      const kuehl = q => q.plaetze.filter(t => t.typ === 'K').length / q.plaetze.length;
      reihe = [...raum.reihen].sort((a, b) => kuehl(a) - kuehl(b))[0];
      stelle = Math.ceil(reihe.plaetze.length / 2);
    } else if (raum.reihen.length) {
      // Nur wenn am Ende noch Platz im Raum ist
      const rk = raumKasten(raum);
      reihe = raum.reihen.map(q => ({ q, k: reihenKasten(p, raum, q) })).filter(({ q, k }) => (q.r % 2 ? k.z1 + m.breite <= rk.z1 - 600 : k.x1 + m.breite <= rk.x1 - 600)).sort((a, b) => a.q.plaetze.length - b.q.plaetze.length)[0]?.q;
      stelle = reihe?.plaetze.length;
    }
    if (reihe) return hinstellen(ding, { art: 'reihe', reihe, stelle });
    if (ding.art === 'K' || ding.art === 'L') {
      melden(raum.reihen.length ? 'Bitte erst eine Reihe wählen.' : 'Stellen Sie zuerst einen Schrank in den Raum.');
      return null;
    }
  }
  const eintrag = ding.art === 'produkt' ? planbar(ding.id) : ding.art === 'typ' ? planbar(p.schraenke.find(s => s.id === ding.id)?.produkt) : null;
  if (eintrag?.aufstellung === 'aussen') {
    // Kaltwassersatz: vor die rechte Wand, nach draußen
    const da = raum.objekte.filter(o => o.x > raum.breite / 2).length;
    return hinstellen(ding, { art: 'frei', x: Math.round(raum.breite / 2 + 1200 + m.tiefe / 2), z: Math.round(-raum.tiefe / 2 + m.breite / 2 + da * (m.breite + 600)), dreh: 90 });
  }
  const wand = eintrag?.aufstellung === 'wand';
  const f = freierPlatz(p, raum, m, { x: 0, z: wand ? -raum.tiefe / 2 + m.tiefe / 2 : 0 });
  if (!f.frei) melden('Im Raum ist kein freier Platz mehr. Das Neue steht in der Mitte.');
  return hinstellen(ding, { art: 'frei', x: f.x, z: wand ? Math.round(-raum.tiefe / 2 + m.tiefe / 2) : f.z, dreh: 0 });
}
