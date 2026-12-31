/* =====================================================================
   Aus einem Entwurf wird ein Raum
   ---------------------------------------------------------------------
   bauen(angaben, entwurf) → { projekt, raum, notizen: [Text], usv, usvImRaum, spaeter, edge?, entwurf }, null, wenn es nicht geht,
                             oder { zuKlein: Anteil }, wenn nur dieser Teil der Schränke in den Raum passt
     entwurf = { form: 'gasse' | 'reihe' | 'edge', racks (Schränke mit IT), achse: 'x' | 'z', gassen, kuehlerart, hoehe, tiefe, gang, breite (der Racks), dichte, einseitig, bloecke (Abschnitte je Gasse bei freier Raumgröße),
                zusatz (leere Schränke zusätzlich), eng (nur ein Weg um die Reihen) }
     projekt enthält nur diesen einen Raum und seine Schränke
   In der Gasse stehen sich zwei gleich lange Reihen gegenüber, der Kaltgang dazwischen ist eingehaust. Die Zahl der Kühler richtet sich nach der gesamten Wärme
   samt USV und wird mit der Klimaschätzung so lange erhöht, bis der Ausfall eines Kühlers ohne Folgen bleibt.
   ===================================================================== */
import { bodenFuerWasser } from '../../../werkzeug/bau/raumplan.js';
import { hoeheTechnik } from '../../../werkzeug/bau/raumpruefung.js';
import { kuehlerDaten } from '../../../werkzeug/bau/auslegung.js';
import { raumWerte } from '../bruecke.js';
import { ausfaelle, schnell } from '../luft/index.js';
import { RAUM_W, neuesObjekt, neuesProjekt, neuerPlatz, neuerRaum, neueReihe } from '../modell.js';
import { VERFUEGBARKEIT } from './angaben.js';
import { einzelreihe, gassen, hindernisse, vorTuer } from './flaeche.js';
import { edgeSchrank, kwVon, leerRack, schrankliste, usvAuslegung, usvRack } from './schraenke.js';

const KUEHLER = 300;
/** Längere Reihen werden durch einen Quergang geteilt: kürzere Wege zur Tür */
const REIHE_MAX = 16000;
const QUERGANG = 1500;
/** So lange soll die Kühlung bei wachsender Last reichen (wie die Prüfung: grenzen.js jahre) */
const JAHRE = 5;
const PLAETZE_MAX = 60;
/** Ab dieser IT-Last bekommt die USV einen eigenen Technikraum */
export const USV_IM_RAUM_KW = 600;
const auf600 = v => Math.ceil((v - 1) / 600) * 600;
const auf50 = v => Math.round(v / 50) * 50;
const summe = l => l.reduce((a, b) => a + b, 0);

function teilen([von, bis], mindestens = 1) {
  const lang = bis - von;
  const n = Math.max(mindestens, Math.ceil((lang + QUERGANG) / (REIHE_MAX + QUERGANG)));
  if (n === 1) return [[von, bis]];
  const je = Math.floor((lang - (n - 1) * QUERGANG) / n / 50) * 50;
  return Array.from({ length: n }, (_, i) => [von + i * (je + QUERGANG), von + i * (je + QUERGANG) + je]);
}

/** Plätze auf Abschnitte verteilen: alle gleich lang, nur wo der Platz fehlt kürzer. passt[i] = Racks je Reihe, die hineingehen */
function verteilen(bedarf, passt) {
  const aus = passt.map(() => 0);
  let rest = bedarf;
  let offen = passt.map((_, i) => i).filter(i => passt[i] > 0);
  while (rest > 0 && offen.length) {
    const je = Math.max(1, Math.floor(rest / offen.length));
    for (const i of offen) {
      const n = Math.min(je, passt[i] - aus[i], rest);
      aus[i] += n;
      rest -= n;
    }
    offen = offen.filter(i => aus[i] < passt[i]);
  }
  return aus;
}

/** Kühler gleichmäßig zwischen die Racks setzen: 5 Racks, 2 Kühler → sKssKss */
export function mitKuehlern(racks, c) {
  const n = racks.length;
  const vor = Array.from({ length: c }, (_, i) => Math.round((i + 0.5) * n / c));
  const aus = [];
  for (let i = 0; i <= n; i++) {
    for (const v of vor) if (v === i) aus.push('K');
    if (i < n) aus.push(racks[i]);
  }
  return aus;
}

/** Schränke reihum auf die Reihen geben, damit Last und Netzwerk überall gleich verteilt sind. USV-Racks kommen ans Ende der Reihen */
function belegen(folge, plaetze) {
  const reihen = plaetze.map(n => ({ n, l: [] }));
  const zahl = (r, t) => r.l.filter(x => x === t).length;
  for (const t of folge) {
    const frei = reihen.filter(r => r.l.length < r.n);
    if (!frei.length) break;
    const wert = r => zahl(r, t) * 1000 + r.l.length / r.n;
    frei.reduce((a, b) => (wert(b) < wert(a) ? b : a)).l.push(t);
  }
  // In der Reihe: Netzwerk in der Mitte, leere Racks und USV am Ende
  const MITTE = ['netz', 'core'];
  const ENDE = ['leer', 'usv'];
  return reihen.map(({ l }) => {
    const rest = l.filter(t => !MITTE.includes(t) && !ENDE.includes(t)).sort((a, b) => Number(a === 'speicher') - Number(b === 'speicher'));
    const halb = Math.ceil(rest.length / 2);
    return [...rest.slice(0, halb), ...l.filter(t => MITTE.includes(t)), ...rest.slice(halb), ...ENDE.flatMap(e => l.filter(t => t === e))];
  });
}

const richtung = (achse, seite) => (achse === 'x' ? (seite < 0 ? 0 : 2) : seite < 0 ? 1 : 3);
/** Reihe aus Plätzen in Richtung +a. Je nach Blickrichtung zählt raumplan.js die Plätze andersherum */
function reihe(achse, a, q, seite, plaetze) {
  const r = richtung(achse, seite);
  const folge = r === 1 || r === 2 ? [...plaetze].reverse() : plaetze;
  return neueReihe({ x: achse === 'x' ? a : q, z: achse === 'x' ? q : a, r, plaetze: folge.map(t => neuerPlatz(t)) });
}

/** Raumtüren ergänzen, bis es n sind: an den Stirnseiten der Reihen, nie vor einer Säule */
export function tuerenSetzen(a, achse, n, vorhanden = []) {
  const { breite, tiefe } = a;
  const quer = (achse === 'x' ? tiefe : breite) / 2;
  const stirn = achse === 'x' ? [1, 3] : [2, 0];
  const lagen = [[stirn[0], 1], [stirn[1], -1], [stirn[0], -1], [stirn[1], 1]];
  const fest = [...a.saeulen, ...a.sperren];
  const frei = t => {
    const k = vorTuer(t, breite, tiefe);
    return !fest.some(s => Math.abs(s.x - (k.x0 + k.x1) / 2) < (s.breite + k.x1 - k.x0) / 2 && Math.abs(s.z - (k.z0 + k.z1) / 2) < (s.tiefe + k.z1 - k.z0) / 2);
  };
  const aus = [...vorhanden];
  for (const [wand, seite] of lagen) {
    if (aus.length >= n) break;
    for (let weg = Math.min(1000, quer); weg < 2 * quer - 700; weg += 300) {
      const t = { wand, pos: Math.round(seite * (quer - weg)), breite: 1010 };
      if (aus.some(x => x.wand === wand && Math.abs(x.pos - t.pos) < 2500)) continue;
      if (frei(t)) {
        aus.push(t);
        break;
      }
    }
  }
  return aus;
}

/** Trassen und Boden so wählen, dass Leitungen Platz haben und die Raumhöhe reicht */
function technikWaehlen(a, w, laengste, notizen) {
  let boden = a.doppelboden ?? 400;
  const passt = db => hoeheTechnik({ ...w, trasse: 'gelb', stromtrasse: 'ja', plan: [{ x: 0, z: 0, r: 0, plaetze: ['K'] }], doppelboden: String(db) }) <= a.hoehe;
  if (boden === 0) {
    if (passt(0)) return { boden, trasse: 'gelb', stromtrasse: 'ja' };
    boden = 400;
    notizen.push('Über den Schränken ist zu wenig Platz für die Leitungen. Deshalb ist ein Doppelboden geplant.');
  }
  if (passt(boden)) return { boden, trasse: 'gelb', stromtrasse: laengste > 4 ? 'ja' : 'nein' };
  return { boden, trasse: 'ohne', stromtrasse: 'nein' };
}

const waermeVon = (typen, plaetze) => summe(plaetze.map(t => kwVon(typen[t])));

/** Zahl der Kühler einer Zone: Wärme und ein Ausfall, dazu das Wachstum */
function kuehlerZahl(kw, plan, wachstum) {
  if (!(kw > 0)) return 0;
  return Math.max(Math.ceil(kw / plan - 1e-9) + 1, Math.ceil(kw * (1 + wachstum / 100) ** JAHRE * 1.02 / plan - 1e-9));
}

function projektAus(a, schraenke, raum) {
  return { ...neuesProjekt({ name: a.name || 'Neues Projekt', annahmen: a.wachstum ? { wachstum: a.wachstum } : {} }), schraenke, raeume: [raum] };
}
const objekteVon = a => [
  ...a.saeulen.map(s => neuesObjekt('saeule', s)),
  ...a.sperren.map(s => neuesObjekt('block', s)),
  ...a.tueren.map(t => neuesObjekt('tuer', t)),
];

export const bauen = (a, e) => (e.form === 'edge' ? bauenEdge(a, e) : bauenReihen(a, e));

/* ---------- Reihen ---------- */
function bauenReihen(a0, e) {
  const paar = e.form === 'gasse';
  const bloecke = e.bloecke || 1;
  const jeStueck = paar ? 2 : 1;
  const w = { hoehe: e.hoehe, tiefe: e.tiefe, farbe: a0.farbe, breite: String(e.breite || 800) };
  const T = Number(e.tiefe);
  const B = e.breite || 800;
  const tief = paar ? 2 * T + e.gang : T;
  const plan = kuehlerDaten({ kuehlerart: e.kuehlerart, hoehe: e.hoehe, tiefe: e.tiefe }).kwPlan;
  const { typen, folge: it, kw } = schrankliste({ racks: e.racks, kw: a0.kw, dichte: e.dichte || a0.dichte }, w);
  typen.leer = leerRack(w);
  const usvImRaum = kw >= 3 && kw <= USV_IM_RAUM_KW;
  const usv = usvImRaum ? usvAuslegung(kw * 1.06, a0.redundanz, w) : null;   // auch die Lüfter der Kühler hängen an der USV, dafür 6 % mehr
  if (usv) typen.usv = usvRack(usv, w);
  const usvFolge = Array(usv?.racks || 0).fill('usv');
  // Leere Racks für das Wachstum der nächsten drei Jahre, nur wo es der Platz hergibt
  const spaeter = (a0.wachstum ? Math.round(it.length * ((1 + a0.wachstum / 100) ** 3 - 1)) : 0) + (e.zusatz || 0);
  const pflicht = it.length + usvFolge.length;
  const zugabe = [];   // zusätzliche Kühler je Abschnitt, aus der Klimaschätzung
  const notizen = [];

  const besetzen = n => {
    const plaetze = n.flatMap(x => Array(jeStueck).fill(x));
    return belegen([...it, ...usvFolge, ...Array(Math.max(0, summe(plaetze) - pflicht)).fill('leer')], plaetze);
  };
  const kuehlerJe = (reihen, i) => {
    const zahl = kuehlerZahl(waermeVon(typen, reihen.slice(i * jeStueck, (i + 1) * jeStueck).flat()), plan, a0.wachstum);
    return Math.max(1, Math.ceil(zahl / jeStueck)) + (zugabe[i] || 0);
  };

  let letzter = null;
  for (let runde = 0; runde < 16; runde++) {
    let a = a0;
    let c;
    let n;
    let reihen;
    if (!a0.fest) {
      // Raumgröße frei: erst die Reihen, dann der Raum darum herum
      n = verteilen(Math.ceil((pflicht + spaeter) / jeStueck), Array(e.gassen * bloecke).fill(PLAETZE_MAX));
      reihen = besetzen(n);
      c = n.map((_, i) => kuehlerJe(reihen, i));
      const lang = Math.max(...n.map((x, i) => x * B + c[i] * KUEHLER));
      const laengs = auf600(bloecke * (lang + QUERGANG) - QUERGANG + 2 * 1200);
      const quer = auf600(paar ? e.gassen * tief + (e.gassen + 1) * 1100 : T + 1000 + 1500);
      if (laengs > 60000 || quer > 60000 || lang > REIHE_MAX) return letzter;
      a = { ...a0, breite: e.achse === 'x' ? laengs : quer, tiefe: e.achse === 'x' ? quer : laengs };
    }
    a = { ...a, tueren: a0.tueren.length ? a0.tueren : tuerenSetzen(a, e.achse, 1) };
    const feld = hindernisse(a, e.achse, e.eng);
    let stuecke;
    if (paar) {
      const g = gassen(feld, tief, e.gassen, { einseitig: e.einseitig });
      if (!g) return letzter;
      stuecke = g.flatMap(x => x.stuecke.flatMap(q => teilen(q, bloecke)).map(s => ({ q: x.q, s })));
    } else {
      const g = einzelreihe(feld, T, 1000);
      if (!g) return letzter;
      stuecke = teilen(g.stueck).map(s => ({ q: g.q, s, seite: g.seite }));
    }
    if (!a0.fest && stuecke.length !== n.length) return letzter;
    if (a0.fest) {
      stuecke = stuecke.filter(x => x.s[1] - x.s[0] >= B + KUEHLER);
      if (!stuecke.length) return letzter;
      c = stuecke.map(() => 1);
      // Mehr Racks brauchen mehr Kühler, mehr Kühler lassen weniger Platz für Racks: wiederholen, bis beides passt
      for (let i = 0; i < 14; i++) {
        const passt = stuecke.map(({ s }, k) => Math.max(0, Math.min(PLAETZE_MAX - c[k], Math.floor((s[1] - s[0] - c[k] * KUEHLER) / B + 1e-6))));
        n = verteilen(Math.ceil((pflicht + spaeter) / jeStueck), passt);
        if (summe(n) * jeStueck < pflicht) return { zuKlein: summe(n) * jeStueck / pflicht };
        reihen = besetzen(n);
        const neu = n.map((x, k) => (x ? kuehlerJe(reihen, k) : 0));
        if (neu.every((x, k) => x <= c[k])) {
          c = neu;
          break;
        }
        c = c.map((x, k) => Math.max(x, neu[k]));
      }
    }
    const { boden, trasse, stromtrasse } = technikWaehlen(a, { ...w, kuehlerart: e.kuehlerart }, Math.max(...n), notizen);
    let raum = neuerRaum({
      name: a0.name || 'Serverraum', breite: a.breite, tiefe: a.tiefe, hoehe: a.hoehe, doppelboden: boden,
      w: { ...RAUM_W, hoehe: w.hoehe, tiefe: w.tiefe, farbe: w.farbe, trasse, stromtrasse, kuehlerart: e.kuehlerart, einhausung: paar ? 'kalt' : 'ohne' },
      objekte: objekteVon(a),
    });
    const zonen = [];
    stuecke.forEach(({ q, s, seite }, i) => {
      if (!n[i]) return;
      zonen.push(i);
      const halb = (n[i] * B + c[i] * KUEHLER) / 2;
      const mitte = Math.min(s[1] - halb, Math.max(s[0] + halb, auf50((s[0] + s[1]) / 2)));
      const plaetze = j => mitKuehlern(reihen[jeStueck * i + j], c[i]).map(t => typen[t]?.id || t);
      if (paar) {
        const ab = (e.gang + T) / 2;
        raum.reihen.push(reihe(e.achse, mitte, q - ab, -1, plaetze(0)), reihe(e.achse, mitte, q + ab, 1, plaetze(1)));
      } else raum.reihen.push(reihe(e.achse, mitte, q, seite, plaetze(0)));
    });
    if (!paar) raum.klima.luefter = 100;   // ohne Einhausung sind die Kühler mit voller Drehzahl geplant, wie in vorlagen.js
    raum.strom = { ...raum.strom, aufbau: { ...raum.strom.aufbau, art: VERFUEGBARKEIT[a0.redundanz].art } };
    const benutzt = new Set(reihen.flat());
    let projekt = projektAus(a0, Object.entries(typen).filter(([k]) => benutzt.has(k)).map(([, s]) => s), raum);
    if (raum.doppelboden) {
      const werte = raumWerte(projekt, raum);
      const noetig = Math.min(600, bodenFuerWasser(werte.plan, werte));
      // Neues Objekt statt Zuweisung: Rechenwerte sind je Raumobjekt gemerkt (merken.js)
      if (noetig > raum.doppelboden) {
        raum = { ...raum, doppelboden: noetig };
        projekt = { ...projekt, raeume: [raum] };
      }
      if (a0.doppelboden && raum.doppelboden > a0.doppelboden) notizen.push(`Der Doppelboden braucht ${raum.doppelboden} mm statt ${a0.doppelboden} mm, damit alle Leitungen hineinpassen.`);
    }
    letzter = { projekt, raum, entwurf: e, notizen: [...new Set(notizen)], usv, usvImRaum, spaeter: reihen.flat().filter(t => t === 'leer').length };

    // Klimaschätzung: Reicht die Luft, auch wenn ein Kühler ausfällt?
    const schwach = zonenOhneReserve(projekt, raum, jeStueck).map(i => zonen[i]);
    if (!schwach.length || schwach.every(i => (zugabe[i] || 0) > 5)) return letzter;
    for (const i of schwach) zugabe[i] = (zugabe[i] || 0) + 1;
  }
  return letzter;
}

/** Nummern der Abschnitte, in denen der wärmste Eintritt zu hoch ist oder ein ausgefallener Kühler auffällt. je = Reihen je Abschnitt */
function zonenOhneReserve(p, raum, je) {
  const wo = new Map(raum.reihen.flatMap((q, i) => q.plaetze.map(t => [t.id, Math.floor(i / je)])));
  const s = schnell(p, raum);
  if (s.fehler || !s.racks.length || !(s.raum.waerme > 0.05)) return [];
  if (!s.dauer) return [...new Set(wo.values())];
  const aus = new Set();
  for (const r of s.racks) if (r.max > 27.05) aus.add(wo.get(r.id));
  for (const x of ausfaelle(p, raum)) if (x.art === 'kuehler' && x.sekunden !== null && x.sekunden > 0) aus.add(wo.get(x.id) ?? 0);
  return [...aus].filter(x => x !== undefined);
}

/* ---------- Micro DC und Mini DC ---------- */
function bauenEdge(a0, e) {
  const kw = a0.kw ?? schrankliste({ racks: e.racks, kw: null, dichte: a0.dichte }, {}).kw;
  const fertig = edgeSchrank({ kw, racks: a0.racks ?? 1 }, a0.farbe);
  if (!fertig || fertig.kw < kw - 0.001) return null;
  const { schrank, masse } = fertig;
  let a = a0;
  if (!a0.fest) {
    const [laengs, quer] = [auf600(masse.breite + 2000), auf600(masse.tiefe + 900 + 1200)];
    a = { ...a0, breite: e.achse === 'x' ? laengs : quer, tiefe: e.achse === 'x' ? quer : laengs };
  }
  if (a.hoehe < masse.hoehe + 100) return null;
  a = { ...a, tueren: a0.tueren.length ? a0.tueren : tuerenSetzen(a, e.achse, 1) };
  const g = einzelreihe(hindernisse(a, e.achse, true), masse.tiefe, 1000);
  if (!g || g.stueck[1] - g.stueck[0] < masse.breite) return null;
  const mitte = auf50((g.stueck[0] + g.stueck[1]) / 2);
  const raum = neuerRaum({ name: a0.name || 'Serverraum', breite: a.breite, tiefe: a.tiefe, hoehe: a.hoehe, doppelboden: a.doppelboden ?? 0, w: { ...RAUM_W, farbe: a.farbe, einhausung: 'ohne' } });
  const r = richtung(e.achse, g.seite);
  raum.objekte = [...objekteVon(a), neuesObjekt('schrank', { schrank: schrank.id, x: e.achse === 'x' ? mitte : g.q, z: e.achse === 'x' ? g.q : mitte, dreh: r * 90 })];
  return { projekt: projektAus(a0, [schrank], raum), raum, entwurf: e, notizen: [], usv: null, usvImRaum: true, spaeter: 0, edge: fertig };
}
