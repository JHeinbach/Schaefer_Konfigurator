/* =====================================================================
   Befehle des Grundriss-Editors (Aufbau: ../befehle.js)
   ---------------------------------------------------------------------
   Sie fassen zusammen, was im Plan mit einer Auswahl aus Reihen, Schränken und Objekten auf einmal passiert: schieben, drehen, verdoppeln, löschen.
   Dazu Wände verschieben (alles andere bleibt stehen), Abstände setzen, Ecken abziehen und die untergelegte Vorlage.
   „teile“ sind Kennungen von Reihen (q…), Plätzen (t…) und Objekten (o…).
   ===================================================================== */
import { GRENZEN, neueId, neueReihe, neuesObjekt, objektVon, platzVon, raumVon, reiheVon } from '../modell.js';
import { eckenReihe, endeHalten, platzMasse, punkt, reihenMasse } from '../geometrie.js';
import { planbar } from '../../../werkzeug/bau/planbar.js';
import { fertig } from '../produkte.js';
import { vorlageLaden, VORLAGE_MAX, vorlageGroesse } from '../moduldaten/plan.js';
import { B, FREI, I, L, N, O, T, muss, setzen } from './schema.js';

const RAUM = T('Kennung des Raums');
const TEILE = L('Kennungen von Reihen, Plätzen oder Objekten', T('Kennung'), { maxItems: 500 });

/** Kennungen auflösen: { reihen: [{ raum, reihe }], plaetze: [{ raum, reihe, platz }], objekte: [{ raum, objekt }] } */
function aufloesen(p, teile) {
  const l = { reihen: [], plaetze: [], objekte: [] };
  for (const id of new Set(teile)) {
    const reihe = reiheVon(p, id);
    const objekt = !reihe && objektVon(p, id);
    const platz = !reihe && !objekt && platzVon(p, id);
    if (reihe) l.reihen.push(reihe);
    else if (objekt) l.objekte.push(objekt);
    else l.plaetze.push(muss(platz, 'Das Gewählte'));
  }
  return l;
}

/** Breite und Tiefe eines Objekts vor der Drehung */
function objektMasse(p, raum, o) {
  if (o.art === 'schrank') return platzMasse(p, raum, o.schrank);
  if (o.art === 'produkt') return planbar(o.produkt).masse(fertig(o.produkt, o.werte));
  if (o.art === 'saeule' || o.art === 'block') return { breite: o.breite, tiefe: o.tiefe };
  return { breite: 0, tiefe: 0 };
}

/** Umrechteck eines Objekts im Raum */
function eckenObjekt(p, raum, o) {
  if (o.art === 'mass') return { x0: Math.min(o.x, o.x2), x1: Math.max(o.x, o.x2), z0: Math.min(o.z, o.z2), z1: Math.max(o.z, o.z2) };
  const { breite, tiefe } = objektMasse(p, raum, o);
  const w = (o.dreh || 0) * Math.PI / 180;
  const c = Math.abs(Math.cos(w));
  const s = Math.abs(Math.sin(w));
  const hb = (breite * c + tiefe * s) / 2;
  const ht = (breite * s + tiefe * c) / 2;
  return { x0: o.x - hb, x1: o.x + hb, z0: o.z - ht, z1: o.z + ht };
}

/** Alles im Raum verschieben, ohne die Wände. Türen wandern auf ihrer Wand mit */
function inhaltSchieben(raum, dx, dz) {
  for (const x of [...raum.reihen, ...raum.objekte]) {
    if (x.art === 'tuer') {
      x.pos += x.wand % 2 ? dz : dx;
      continue;
    }
    x.x += dx;
    x.z += dz;
    if (x.art === 'mass') {
      x.x2 += dx;
      x.z2 += dz;
    }
  }
  if (raum.planvorlage) {
    raum.planvorlage.x += dx;
    raum.planvorlage.z += dz;
  }
}

function objektSchieben(raum, o, dx, dz) {
  if (o.art === 'tuer') {
    const grenze = (o.wand % 2 ? raum.tiefe : raum.breite) / 2 - o.breite / 2;
    o.pos = Math.round(Math.min(grenze, Math.max(-grenze, o.pos + (o.wand % 2 ? dz : dx))));
    return;
  }
  o.x = Math.round(o.x + dx);
  o.z = Math.round(o.z + dz);
  if (o.art === 'mass') {
    o.x2 = Math.round(o.x2 + dx);
    o.z2 = Math.round(o.z2 + dz);
  }
}

/** Plätze aus ihren Reihen nehmen; leere Reihen verschwinden, das andere Ende der Reihe bleibt stehen */
function plaetzeNehmen(p, plaetze) {
  for (const { raum, reihe, platz } of plaetze) {
    const i = reihe.plaetze.indexOf(platz);
    const vorher = reihenMasse(p, raum, reihe).laenge;
    reihe.plaetze.splice(i, 1);
    if (!reihe.plaetze.length) raum.reihen = raum.reihen.filter(q => q !== reihe);
    else endeHalten(p, raum, reihe, i === 0 ? 'rechts' : 'links', vorher);
  }
}

export const PLAN_BEFEHLE = {
  'plan.bewegen': {
    titel: 'Verschoben',
    beschreibung: 'Reihen und Objekte gemeinsam um dx, dz in mm verschieben. Plätze nehmen ihre ganze Reihe mit',
    parameter: O({ teile: TEILE, dx: N('Versatz nach rechts in mm'), dz: N('Versatz nach vorn in mm') }, ['teile']),
    tun(p, { teile, dx = 0, dz = 0 }) {
      const l = aufloesen(p, teile);
      for (const reihe of new Set([...l.reihen, ...l.plaetze].map(x => x.reihe))) {
        reihe.x = Math.round(reihe.x + dx);
        reihe.z = Math.round(reihe.z + dz);
      }
      for (const { raum, objekt } of l.objekte) objektSchieben(raum, objekt, dx, dz);
    },
  },
  'plan.drehen': {
    titel: 'Gedreht',
    beschreibung: 'Reihen und Objekte gemeinsam um ihre Mitte drehen, viertel = Zahl der Vierteldrehungen gegen den Uhrzeigersinn (von oben gesehen)',
    parameter: O({ teile: TEILE, viertel: I('Vierteldrehungen, 1 bis 3') }, ['teile']),
    tun(p, { teile, viertel = 1 }) {
      const l = aufloesen(p, teile);
      const reihen = [...new Map([...l.reihen, ...l.plaetze].map(x => [x.reihe.id, x])).values()];
      const objekte = l.objekte.filter(x => x.objekt.art !== 'tuer');
      const k = [...reihen.map(x => eckenReihe(p, x.raum, x.reihe)), ...objekte.map(x => eckenObjekt(p, x.raum, x.objekt))];
      if (!k.length) throw new Error('Türen drehen sich mit ihrer Wand.');
      const mx = (Math.min(...k.map(q => q.x0)) + Math.max(...k.map(q => q.x1))) / 2;
      const mz = (Math.min(...k.map(q => q.z0)) + Math.max(...k.map(q => q.z1))) / 2;
      const n = ((viertel % 4) + 4) % 4;
      const um = (x, z) => {
        let a = x - mx;
        let b = z - mz;
        for (let i = 0; i < n; i++) [a, b] = [b, -a];
        return [Math.round(mx + a), Math.round(mz + b)];
      };
      for (const { reihe } of reihen) {
        [reihe.x, reihe.z] = um(reihe.x, reihe.z);
        reihe.r = (reihe.r + n) % 4;
      }
      for (const { objekt: o } of objekte) {
        [o.x, o.z] = um(o.x, o.z);
        if (o.art === 'mass') [o.x2, o.z2] = um(o.x2, o.z2);
        else o.dreh = ((o.dreh + 90 * n) % 360 + 360) % 360;
      }
    },
  },
  'plan.verdoppeln': {
    titel: 'Verdoppelt',
    beschreibung: 'Reihen, Schränke in Reihen und Objekte verdoppeln. Schränke kommen rechts daneben in dieselbe Reihe, Reihen und Objekte um dx, dz versetzt. Rückgabe: Kennungen der Kopien',
    parameter: O({ teile: TEILE, dx: N('Versatz x in mm'), dz: N('Versatz z in mm') }, ['teile']),
    tun(p, { teile, dx, dz }) {
      const l = aufloesen(p, teile);
      const neu = [];
      const ohneVersatz = dx == null && dz == null;
      for (const { raum, reihe } of l.reihen) {
        if (raum.reihen.length >= GRENZEN.reihen) throw new Error('Mehr Reihen sind in einem Raum nicht möglich.');
        const k = structuredClone(reihe);
        k.id = neueId('q');
        for (const t of k.plaetze) Object.assign(t, { id: neueId('t'), name: '' });
        if (ohneVersatz) [k.x, k.z] = punkt(reihe, 0, -(Number(raum.w.tiefe) + 1200));
        else Object.assign(k, { x: reihe.x + (dx || 0), z: reihe.z + (dz || 0) });
        raum.reihen.push(k);
        neu.push(k.id);
      }
      for (const { raum, objekt } of l.objekte) {
        if (raum.objekte.length >= GRENZEN.objekte) throw new Error('Mehr Objekte sind in einem Raum nicht möglich.');
        const k = { ...structuredClone(objekt), id: neueId('o') };
        const w = (objekt.dreh || 0) * Math.PI / 180;
        const b = objektMasse(p, raum, objekt).breite || 1000;
        const quer = ohneVersatz ? [b * Math.cos(w), -b * Math.sin(w)] : [dx || 0, dz || 0];
        if (objekt.art === 'tuer' && ohneVersatz) objektSchieben(raum, k, objekt.breite + 600, objekt.breite + 600);
        else objektSchieben(raum, k, ...quer);
        raum.objekte.push(k);
        neu.push(k.id);
      }
      const jeReihe = new Map();
      for (const x of l.plaetze) jeReihe.set(x.reihe, [...(jeReihe.get(x.reihe) || []), x]);
      for (const [reihe, gewaehlt] of jeReihe) {
        const { raum } = gewaehlt[0];
        if (reihe.plaetze.length + gewaehlt.length > GRENZEN.plaetze) throw new Error('Die Reihe ist zu lang.');
        const vorher = reihenMasse(p, raum, reihe).laenge;
        const ende = Math.max(...gewaehlt.map(x => reihe.plaetze.indexOf(x.platz)));
        const kopien = gewaehlt.sort((a, b) => a.i - b.i).map(x => ({ ...x.platz, id: neueId('t'), name: '' }));
        reihe.plaetze.splice(ende + 1, 0, ...kopien);
        endeHalten(p, raum, reihe, 'links', vorher);
        neu.push(...kopien.map(t => t.id));
      }
      return neu;
    },
  },
  'plan.loeschen': {
    titel: 'Gelöscht',
    beschreibung: 'Reihen, Schränke in Reihen und Objekte gemeinsam löschen',
    parameter: O({ teile: TEILE }, ['teile']),
    tun(p, { teile }) {
      const l = aufloesen(p, teile);
      plaetzeNehmen(p, l.plaetze.filter(x => !l.reihen.some(q => q.reihe === x.reihe)));
      for (const { raum, reihe } of l.reihen) raum.reihen = raum.reihen.filter(q => q !== reihe);
      for (const { raum, objekt } of l.objekte) raum.objekte = raum.objekte.filter(o => o !== objekt);
    },
  },
  'plan.umstellen': {
    titel: 'Schränke umgestellt',
    beschreibung: 'Schränke aus Reihen an eine andere Stelle stellen: in eine Reihe (reihe, stelle = Lage von links ab 0, gezählt ohne die bewegten) oder als neue Reihe an x, z mit Front r (0 vorn, 1 rechts, 2 hinten, 3 links)',
    parameter: O({ plaetze: L('Kennungen der Plätze', T('Platz')), reihe: T('Zielreihe'), stelle: I('Lage von links', { minimum: 0 }), x: N('Mitte x in mm'), z: N('Mitte z in mm'), r: I('Richtung der Front', { minimum: 0, maximum: 3 }) }, ['plaetze']),
    tun(p, a) {
      const { plaetze } = aufloesen(p, a.plaetze);
      if (!plaetze.length) throw new Error('Hier sind keine Schränke gewählt.');
      const { raum } = plaetze[0];
      const ziel = a.reihe ? muss(reiheVon(p, a.reihe), 'Die Reihe').reihe : null;
      const nurHier = ziel && plaetze.every(x => x.reihe === ziel);
      if (nurHier) {
        const mitte = [ziel.x, ziel.z];
        ziel.plaetze = ziel.plaetze.filter(t => !plaetze.some(x => x.platz === t));
        ziel.plaetze.splice(Math.min(a.stelle ?? ziel.plaetze.length, ziel.plaetze.length), 0, ...plaetze.map(x => x.platz));
        [ziel.x, ziel.z] = mitte;
        return ziel.id;
      }
      plaetzeNehmen(p, plaetze);
      if (!ziel) {
        const q = neueReihe({ x: Math.round(a.x ?? 0), z: Math.round(a.z ?? 0), r: a.r ?? plaetze[0].reihe.r, plaetze: plaetze.map(x => x.platz) });
        raum.reihen.push(q);
        return q.id;
      }
      if (ziel.plaetze.length + plaetze.length > GRENZEN.plaetze) throw new Error('Die Reihe ist zu lang.');
      const vorher = reihenMasse(p, raum, ziel).laenge;
      const stelle = Math.min(a.stelle ?? ziel.plaetze.length, ziel.plaetze.length);
      ziel.plaetze.splice(stelle, 0, ...plaetze.map(x => x.platz));
      endeHalten(p, raum, ziel, stelle === 0 ? 'rechts' : 'links', vorher);
      return ziel.id;
    },
  },
  'plan.wand': {
    titel: 'Wand verschoben',
    beschreibung: 'Eine Wand des Raums verschieben, alles im Raum bleibt stehen, abgezogene Ecken wachsen mit. wand: 0 hinten, 1 rechts, 2 vorn, 3 links. um = mm nach außen, negativ nach innen',
    parameter: O({ raum: RAUM, wand: I('Wand', { minimum: 0, maximum: 3 }), um: N('Versatz nach außen in mm') }, ['raum', 'wand', 'um']),
    tun(p, a) {
      const raum = muss(raumVon(p, a.raum), 'Den Raum');
      const feld = a.wand % 2 ? 'breite' : 'tiefe';
      const neu = Math.round(Math.min(GRENZEN[feld], Math.max(1500, raum[feld] + a.um)));
      const um = neu - raum[feld];
      if (!um) return;
      const kante = ['z0', 'x1', 'z1', 'x0'][a.wand];
      const lage = [-raum.tiefe / 2, raum.breite / 2, raum.tiefe / 2, -raum.breite / 2][a.wand];
      const aussen = a.wand === 1 || a.wand === 2 ? 1 : -1;
      const ecken = raum.objekte.filter(o => o.art === 'block' && o.hoehe >= raum.hoehe - 1 && Math.abs(o.dreh % 90) < 0.01 && (eckenObjekt(p, raum, o)[kante] - lage) * aussen > -1);
      for (const o of ecken) {
        const mass = (a.wand % 2 === 1) === (Math.round(o.dreh / 90) % 2 === 0) ? 'breite' : 'tiefe';
        o[mass] += um;
        o[a.wand % 2 ? 'x' : 'z'] += aussen * um / 2;
      }
      raum.objekte = raum.objekte.filter(o => !ecken.includes(o) || (o.breite >= 100 && o.tiefe >= 100));
      raum[feld] = neu;
      const s = a.wand === 1 || a.wand === 2 ? -um / 2 : um / 2;
      inhaltSchieben(raum, a.wand % 2 ? s : 0, a.wand % 2 ? 0 : s);
      for (const o of raum.objekte) if (o.art === 'tuer') objektSchieben(raum, o, 0, 0);
    },
  },
  'plan.abstand': {
    titel: 'Abstand gesetzt',
    beschreibung: 'Lichten Abstand zwischen zwei Dingen setzen. von bleibt stehen (Kennung oder „wand0“ bis „wand3“), nach rückt. mit = alles, was dahinter steht, rückt mit',
    parameter: O({ raum: RAUM, von: T('Bleibt stehen: Kennung oder wand0 (hinten), wand1 (rechts), wand2 (vorn), wand3 (links)'), nach: T('Rückt: Kennung von Reihe oder Objekt'), mm: N('Lichter Abstand in mm', { minimum: 0, maximum: 60000 }), mit: B('Alles dahinter rückt mit') }, ['raum', 'von', 'nach', 'mm']),
    tun(p, a) {
      const raum = muss(raumVon(p, a.raum), 'Den Raum');
      const teile = [
        ...raum.reihen.map(x => ({ x, k: eckenReihe(p, raum, x) })),
        ...raum.objekte.filter(x => x.art !== 'tuer').map(x => ({ x, k: eckenObjekt(p, raum, x) })),
      ];
      const B2 = raum.breite / 2;
      const T2 = raum.tiefe / 2;
      const WAND = { wand0: { x0: -B2, x1: B2, z0: -T2, z1: -T2 }, wand1: { x0: B2, x1: B2, z0: -T2, z1: T2 }, wand2: { x0: -B2, x1: B2, z0: T2, z1: T2 }, wand3: { x0: -B2, x1: -B2, z0: -T2, z1: T2 } };
      const v = muss(WAND[a.von] || teile.find(t => t.x.id === a.von)?.k, 'Den Bezug');
      const ziel = muss(teile.find(t => t.x.id === a.nach), 'Das Ziel');
      const n = ziel.k;
      // In welcher Richtung liegt das Ziel? Der größte lichte Abstand entscheidet
      const lagen = [
        { achse: 'z', s: 1, ist: n.z0 - v.z1 },
        { achse: 'z', s: -1, ist: v.z0 - n.z1 },
        { achse: 'x', s: 1, ist: n.x0 - v.x1 },
        { achse: 'x', s: -1, ist: v.x0 - n.x1 },
      ];
      const lage = lagen.sort((p1, p2) => p2.ist - p1.ist)[0];
      const um = Math.round((a.mm - lage.ist) * lage.s);
      if (!um) return;
      const [kante0, kante1] = lage.achse === 'z' ? ['z0', 'z1'] : ['x0', 'x1'];
      const dahinter = t => (lage.s > 0 ? t.k[kante0] >= n[kante0] - 1 : t.k[kante1] <= n[kante1] + 1);
      for (const t of teile) {
        if (t !== ziel && !(a.mit && dahinter(t))) continue;
        t.x[lage.achse] += um;
        if (t.x.art === 'mass') t.x[`${lage.achse}2`] += um;
      }
    },
  },
  'plan.ecke': {
    titel: 'Ecke abgezogen',
    beschreibung: 'Fläche vom Raum abziehen, damit L-förmige und verwinkelte Räume entstehen: raumhohe Mauer in einer Ecke (ecke 0 hinten links, 1 hinten rechts, 2 vorn rechts, 3 vorn links) mit Breite und Tiefe in mm',
    parameter: O({ raum: RAUM, ecke: I('Ecke', { minimum: 0, maximum: 3 }), breite: N('Breite in mm', { minimum: 100 }), tiefe: N('Tiefe in mm', { minimum: 100 }) }, ['raum', 'ecke', 'breite', 'tiefe']),
    tun(p, a) {
      const raum = muss(raumVon(p, a.raum), 'Den Raum');
      const breite = Math.min(raum.breite - 1000, a.breite);
      const tiefe = Math.min(raum.tiefe - 1000, a.tiefe);
      const sx = a.ecke === 1 || a.ecke === 2 ? 1 : -1;
      const sz = a.ecke >= 2 ? 1 : -1;
      const o = neuesObjekt('block', { x: sx * (raum.breite - breite) / 2, z: sz * (raum.tiefe - tiefe) / 2, breite, tiefe, hoehe: 8000, name: 'Wand' });
      raum.objekte.push(o);
      return o.id;
    },
  },
  'plan.zuschneiden': {
    titel: 'Raumgröße übernommen',
    beschreibung: 'Der Raum bekommt genau dieses Rechteck, alles im Raum bleibt an seinem Ort (Kanten in mm ab der jetzigen Raummitte)',
    parameter: O({ raum: RAUM, x0: N('linke Kante'), x1: N('rechte Kante'), z0: N('hintere Kante'), z1: N('vordere Kante') }, ['raum', 'x0', 'x1', 'z0', 'z1']),
    tun(p, a) {
      const raum = muss(raumVon(p, a.raum), 'Den Raum');
      const breite = Math.round(a.x1 - a.x0);
      const tiefe = Math.round(a.z1 - a.z0);
      if (breite < 1500 || tiefe < 1500) throw new Error('Ein Raum ist mindestens 1.500 mm breit und tief.');
      if (breite > GRENZEN.breite || tiefe > GRENZEN.tiefe) throw new Error('Ein Raum ist höchstens 60 m breit und tief.');
      raum.breite = breite;
      raum.tiefe = tiefe;
      inhaltSchieben(raum, -(a.x0 + a.x1) / 2, -(a.z0 + a.z1) / 2);
      for (const o of raum.objekte) if (o.art === 'tuer') objektSchieben(raum, o, 0, 0);
    },
  },
  'plan.reihenOrdnen': {
    titel: 'Reihen neu benannt',
    beschreibung: 'Reihen von hinten nach vorn und von links nach rechts neu durchzählen (A, B, C …)',
    parameter: O({ raum: RAUM }, ['raum']),
    tun(p, a) {
      const raum = muss(raumVon(p, a.raum), 'Den Raum');
      raum.reihen = [...raum.reihen].sort((q, r) => (Math.abs(q.z - r.z) > 300 ? q.z - r.z : q.x - r.x));
    },
  },
  'plan.vorlage': {
    titel: 'Vorlage geändert',
    beschreibung: 'Untergelegten Grundriss setzen, ändern oder entfernen (nur für die Oberfläche). neu = ganze Vorlage, werte = einzelne Angaben (x, z, dreh, mm, deckkraft, sichtbar), ebene und an schalten eine Ebene der DXF',
    parameter: O({ raum: RAUM, neu: FREI('Ganze Vorlage'), werte: O({ x: N('Mitte x'), z: N('Mitte z'), dreh: N('Drehung in Grad'), mm: N('Millimeter je Einheit'), deckkraft: N('0,1 bis 1'), sichtbar: B('sichtbar') }), ebene: T('Name der Ebene'), an: B('Ebene sichtbar'), entfernen: B('Vorlage entfernen') }, ['raum']),
    tun(p, a) {
      const raum = muss(raumVon(p, a.raum), 'Den Raum');
      if (a.entfernen) {
        raum.planvorlage = null;
        return;
      }
      if (a.neu) {
        if (vorlageGroesse(a.neu) > VORLAGE_MAX) throw new Error('Die Vorlage ist zu groß. Bitte nur den Grundriss ohne Einrichtung ausgeben.');
        raum.planvorlage = muss(vorlageLaden(a.neu), 'Eine lesbare Zeichnung in dieser Datei');
        return;
      }
      const v = muss(raum.planvorlage, 'Eine Vorlage');
      if (a.werte) setzen(v, a.werte, ['x', 'z', 'dreh', 'mm', 'deckkraft', 'sichtbar']);
      if (a.ebene != null) for (const e of v.ebenen || []) if (e.name === a.ebene) e.an = a.an !== false;
      raum.planvorlage = vorlageLaden(v);
    },
  },
};
