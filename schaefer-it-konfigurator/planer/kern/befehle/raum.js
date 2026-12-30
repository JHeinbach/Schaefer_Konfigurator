/* Befehle zu Räumen, Reihen, Plätzen und freien Objekten */
import { GRENZEN, OBJEKTE, RAUM_W, RAUM_W_WERTE, neueId, neueReihe, neuerPlatz, neuesObjekt, objektVon, platzVon, raumVon, reiheVon, schrankVon } from '../modell.js';
import { RAUM_VORLAGEN, raumAusVorlage } from '../vorlagen.js';
import { eckenReihe, endeHalten, platzMasse, punkt, reihenMasse } from '../geometrie.js';
import { freieObjekte, grundflaeche, raumWerte } from '../bruecke.js';
import { neuerName } from './schrank.js';
import { angleichen, bodenFuerWasser } from '../../../werkzeug/bau/raumplan.js';
import { kuehlerErgaenzen, reihenAngleichen } from '../../../werkzeug/bau/raumpruefung.js';
import { PLANBAR } from '../../../werkzeug/bau/planbar.js';
import { NAME, O, T, N, I, B, W, L, FREI, muss, setzen } from './schema.js';

const RAUM = T('Kennung des Raums'), REIHE = T('Kennung der Reihe'), TYP = T('Kennung des Schranks, „K“ für SideCooler oder „L“ für eine Lücke von 600 mm');
const W_SCHEMA = Object.fromEntries(Object.entries(RAUM_W_WERTE).map(([k, l]) => [k, W({
  hoehe: 'Rackhöhe in mm', tiefe: 'Racktiefe in mm', farbe: 'Farbe (RAL)', einhausung: 'Kaltgang offen oder eingehaust', tuer: 'Türen am Kaltgang', kuehlerart: 'Bauart der SideCooler', kaltwasser: 'Kaltwassersätze oder Kaltwasser vom Gebäude', schottung: 'Schottsets und Blindblenden',
  trasse: 'Datentrasse über den Racks', trassenbreite: 'Breite der Datentrasse in mm', stromtrasse: 'Strom über den Racks statt im Boden', verkabelung: 'Beispielkabel zeigen', brand: 'Brandfrüherkennung je 5 Racks', monitoring: 'Überwachung je Reihe',
}[k], l)]));
const MASSE = { breite: N('Raumbreite in mm', { minimum: 1500, maximum: GRENZEN.breite }), tiefe: N('Raumtiefe in mm', { minimum: 1500, maximum: GRENZEN.tiefe }), hoehe: N('Lichte Raumhöhe ab fertigem Boden in mm', { minimum: 2000, maximum: 8000 }), doppelboden: I('Höhe des Doppelbodens in mm: 0, 200, 300, 400, 500 oder 600') };
const typPruefen = (p, t) => (t === 'K' || t === 'L' ? t : muss(schrankVon(p, t), 'Den Schrank').id);
/** Frischer Stand für die gemerkten Rechnungen: Entwürfe ändern sich, Kopien nicht */
const frisch = (p, raum) => { const q = structuredClone(p), r = raumVon(q, raum.id); return { l: raumWerte(q, r).plan.map(x => ({ ...x, plaetze: [...x.plaetze] })), w: raumWerte(q, r) }; };

/** Zusammenhänge, die immer gelten müssen. Rückgabe: Hinweise in Klartext */
function regeln(raum) {
  const h = [], w = raum.w;
  if (![0, 200, 300, 400, 500, 600].includes(raum.doppelboden)) raum.doppelboden = Math.min(600, Math.max(0, Math.round(raum.doppelboden / 100) * 100)) || 0;
  if (raum.doppelboden === 100) raum.doppelboden = 200;
  if (raum.doppelboden === 0) { if (w.trasse === 'ohne') { w.trasse = 'gelb'; h.push('Ohne Doppelboden laufen die Datenkabel über den Racks.'); } if (w.stromtrasse === 'nein') { w.stromtrasse = 'ja'; h.push('Ohne Doppelboden läuft der Strom über den Racks.'); } }
  return h;
}
/** Rackhöhe, Racktiefe oder Farbe des Raums geändert: Schränke in den Reihen mitnehmen. Schränke, die auch in anderen Räumen stehen, werden kopiert */
function systemMitnehmen(p, raum, alt, gewaehlt = {}) {
  const neu = {}; for (const k of ['hoehe', 'tiefe', 'farbe']) if (raum.w[k] !== alt[k]) neu[k] = raum.w[k];
  if (gewaehlt.schottung) neu.schottung = gewaehlt.schottung;
  if (!Object.keys(neu).length) return;
  const hier = new Set(raum.reihen.flatMap(q => q.plaetze.map(t => t.typ))), dort = new Set(p.raeume.filter(r => r !== raum).flatMap(r => [...r.reihen.flatMap(q => q.plaetze.map(t => t.typ)), ...r.objekte.map(o => o.schrank)]));
  for (const id of hier) {
    const s = schrankVon(p, id); if (!s || s.produkt !== 'is1-rack') continue;
    const passt = Object.keys(neu).filter(k => (k === 'schottung' ? String(s.werte.schottung) !== neu.schottung : String(s.werte[k] ?? alt[k]) === String(alt[k]))); if (!passt.length) continue;
    let ziel = s;
    if (dort.has(id)) { ziel = structuredClone(s); ziel.id = neueId('s'); ziel.name = neuerName(p.schraenke, s.name); ziel.bestueckung.forEach(e => { e.id = neueId('e'); }); p.schraenke.push(ziel); for (const q of raum.reihen) for (const t of q.plaetze) if (t.typ === id) t.typ = ziel.id; for (const o of raum.objekte) if (o.schrank === id) o.schrank = ziel.id; }
    for (const k of passt) ziel.werte[k] = neu[k];
    if (passt.includes('schottung')) ziel.auto.blenden = neu.schottung === 'ja';
  }
}

export const RAUM_BEFEHLE = {
  'raum.neu': {
    titel: 'Raum angelegt', beschreibung: `Neuen Raum anlegen, leer oder aus einer Vorlage: ${RAUM_VORLAGEN.map(([id, n, t]) => `${id} (${n}, ${t})`).join('; ')}`,
    parameter: O({ name: NAME('Name des Raums'), vorlage: W('Vorlage', RAUM_VORLAGEN.map(([id]) => id)), ...MASSE, w: O(W_SCHEMA, [], 'Technische Einstellungen') }),
    tun(p, a) {
      if (p.raeume.length >= GRENZEN.raeume) throw new Error('Mehr Räume sind in einem Projekt nicht möglich.');
      const { schraenke, raum } = raumAusVorlage(p, a.vorlage || 'leer', { name: a.name, w: a.w || {} });
      setzen(raum, a, ['breite', 'tiefe', 'hoehe', 'doppelboden']); p.schraenke.push(...schraenke); p.raeume.push(raum);
      return { wert: raum.id, text: regeln(raum).join(' ') };
    },
  },
  'raum.aendern': {
    titel: 'Raum geändert', beschreibung: 'Name, Maße oder technische Einstellungen eines Raums ändern',
    parameter: O({ raum: RAUM, name: NAME('Name'), notiz: T('Notiz'), imAngebot: B('Im Angebot berücksichtigen'), ...MASSE, w: O(W_SCHEMA, [], 'Technische Einstellungen') }, ['raum']),
    tun(p, a) {
      const r = muss(raumVon(p, a.raum), 'Den Raum'), alt = { ...r.w };
      setzen(r, a, ['name', 'notiz', 'imAngebot', 'breite', 'tiefe', 'hoehe', 'doppelboden']); r.name = r.name.slice(0, 60);
      if (a.w) {
        Object.assign(r.w, a.w);
        if (r.w.kuehlerart === 'hpc' && (r.w.hoehe !== '2200' || r.w.tiefe !== '1200')) { if (a.w.kuehlerart) Object.assign(r.w, { hoehe: '2200', tiefe: '1200' }); else r.w.kuehlerart = 'enterprise'; }
        const tief = Number(r.w.tiefe) - Number(alt.tiefe);
        if (tief) for (const q of r.reihen) if (r.reihen.length > 1) { const [dx, dz] = [[0, 1], [1, 0], [0, -1], [-1, 0]][q.r]; q.x -= dx * tief / 2; q.z -= dz * tief / 2; }   // Gangbreite bleibt gleich
        systemMitnehmen(p, r, alt, a.w);
      }
      return { wert: r.id, text: regeln(r).join(' ') };
    },
  },
  'raum.kopieren': {
    titel: 'Raum kopiert', beschreibung: 'Raum kopieren, auch als Variante zum Vergleichen (Varianten stehen nicht gleichzeitig im Angebot)',
    parameter: O({ raum: RAUM, name: NAME('Name der Kopie'), variante: B('Als Variante anlegen') }, ['raum']),
    tun(p, a) {
      const r = muss(raumVon(p, a.raum), 'Den Raum'), k = structuredClone(r); k.id = neueId('r'); k.name = a.name?.slice(0, 60) || neuerName(p.raeume, `${r.name.replace(/ (Variante|Kopie)( \d+)?$/, '').slice(0, 48)} ${a.variante ? 'Variante' : 'Kopie'}`);
      for (const q of k.reihen) { q.id = neueId('q'); for (const t of q.plaetze) t.id = neueId('t'); } for (const o of k.objekte) o.id = neueId('o');
      if (a.variante) { k.varianteVon = r.varianteVon || r.id; k.imAngebot = false; } else k.varianteVon = null;
      p.raeume.splice(p.raeume.indexOf(r) + 1, 0, k); return k.id;
    },
  },
  'raum.loeschen': {
    titel: 'Raum gelöscht', beschreibung: 'Raum löschen', parameter: O({ raum: RAUM }, ['raum']),
    tun(p, a) { const r = muss(raumVon(p, a.raum), 'Den Raum'), erbe = p.raeume.find(x => x.varianteVon === r.id); p.raeume = p.raeume.filter(x => x !== r); if (erbe) { erbe.varianteVon = null; erbe.imAngebot ||= r.imAngebot; for (const x of p.raeume) if (x.varianteVon === r.id) x.varianteVon = erbe.id; } },
  },
  'raum.varianteWaehlen': {
    titel: 'Variante gewählt', beschreibung: 'Diese Variante kommt ins Angebot, die übrigen Varianten desselben Raums nicht', parameter: O({ raum: RAUM }, ['raum']),
    tun(p, a) { const r = muss(raumVon(p, a.raum), 'Den Raum'), stamm = r.varianteVon || r.id; for (const x of p.raeume) if (x.id === stamm || x.varianteVon === stamm) x.imAngebot = x === r; },
  },

  'reihe.neu': {
    titel: 'Reihe gestellt', beschreibung: 'Neue Rackreihe stellen. x, z = Mitte der Reihe ab Raummitte in mm (x nach rechts, z nach vorn). r = Richtung der Front: 0 vorn, 1 rechts, 2 hinten, 3 links. Zwei Reihen mit Fronten zueinander und 1.000, 1.200 oder 1.800 mm Abstand ergeben einen Kaltgang',
    parameter: O({ raum: RAUM, x: N('Mitte x in mm'), z: N('Mitte z in mm'), r: I('Richtung der Front', { minimum: 0, maximum: 3 }), plaetze: L('Plätze von links nach rechts, von vorn gesehen', TYP, { maxItems: GRENZEN.plaetze }) }, ['raum', 'plaetze']),
    tun(p, a) { const raum = muss(raumVon(p, a.raum), 'Den Raum'); if (!a.plaetze.length) throw new Error('Eine Reihe braucht mindestens einen Platz.'); const q = neueReihe({ x: a.x ?? 0, z: a.z ?? 0, r: a.r ?? 0, plaetze: a.plaetze.map(t => neuerPlatz(typPruefen(p, t))) }); raum.reihen.push(q); return q.id; },
  },
  'reihe.aendern': {
    titel: 'Reihe verschoben', beschreibung: 'Reihe verschieben oder drehen (Werte absolut)',
    parameter: O({ reihe: REIHE, x: N('Mitte x in mm'), z: N('Mitte z in mm'), r: I('Richtung der Front', { minimum: 0, maximum: 3 }) }, ['reihe']),
    tun(p, a) { setzen(muss(reiheVon(p, a.reihe), 'Die Reihe').reihe, a, ['x', 'z', 'r']); },
  },
  'reihe.kopieren': {
    titel: 'Reihe kopiert', beschreibung: 'Reihe kopieren. spiegeln = gegenüber mit Front zueinander, dann ist gang der Abstand der Fronten in mm. Sonst Versatz dx, dz',
    parameter: O({ reihe: REIHE, spiegeln: B('Als Gegenreihe für einen Kaltgang'), gang: I('Gangbreite in mm: 1000, 1200 oder 1800'), dx: N('Versatz x in mm'), dz: N('Versatz z in mm') }, ['reihe']),
    tun(p, a) {
      const { raum, reihe } = muss(reiheVon(p, a.reihe), 'Die Reihe'), k = structuredClone(reihe); k.id = neueId('q'); for (const t of k.plaetze) { t.id = neueId('t'); t.name = ''; }
      if (a.spiegeln) { [k.x, k.z] = punkt(reihe, 0, Number(raum.w.tiefe) + (a.gang || 1200)); k.r = (reihe.r + 2) % 4; k.plaetze.reverse(); }
      else { const [x, z] = punkt(reihe, 0, -(Number(raum.w.tiefe) + 1200)); k.x = a.dx == null && a.dz == null ? x : reihe.x + (a.dx || 0); k.z = a.dx == null && a.dz == null ? z : reihe.z + (a.dz || 0); }
      raum.reihen.push(k); return k.id;
    },
  },
  'reihe.loeschen': { titel: 'Reihe gelöscht', beschreibung: 'Reihe löschen', parameter: O({ reihe: REIHE }, ['reihe']), tun(p, a) { const { raum, reihe } = muss(reiheVon(p, a.reihe), 'Die Reihe'); raum.reihen = raum.reihen.filter(q => q !== reihe); } },

  'platz.einfuegen': {
    titel: 'Platz eingefügt', beschreibung: 'Schränke, SideCooler oder Lücken in eine Reihe einfügen. stelle = Lage von links ab 0, ohne Angabe am rechten Ende',
    parameter: O({ reihe: REIHE, typ: TYP, stelle: I('Lage von links', { minimum: 0 }), anzahl: I('Anzahl', { minimum: 1, maximum: 24 }) }, ['reihe', 'typ']),
    tun(p, a) {
      const { raum, reihe } = muss(reiheVon(p, a.reihe), 'Die Reihe'), typ = typPruefen(p, a.typ), n = a.anzahl || 1; if (reihe.plaetze.length + n > GRENZEN.plaetze) throw new Error('Die Reihe ist zu lang.');
      const vorher = reihenMasse(p, raum, reihe).laenge, i = Math.min(a.stelle ?? reihe.plaetze.length, reihe.plaetze.length), neu = Array.from({ length: n }, () => neuerPlatz(typ));
      reihe.plaetze.splice(i, 0, ...neu); endeHalten(p, raum, reihe, i === 0 && reihe.plaetze.length > n ? 'rechts' : 'links', vorher); return neu[0].id;
    },
  },
  'platz.ersetzen': {
    titel: 'Platz geändert', beschreibung: 'Anderen Schrank, SideCooler oder Lücke auf vorhandene Plätze stellen',
    parameter: O({ plaetze: L('Kennungen der Plätze', T('Platz')), typ: TYP }, ['plaetze', 'typ']),
    tun(p, a) { const typ = typPruefen(p, a.typ); for (const id of a.plaetze) { const o = muss(platzVon(p, id), 'Den Platz'), vorher = reihenMasse(p, o.raum, o.reihe).laenge; o.platz.typ = typ; endeHalten(p, o.raum, o.reihe, 'links', vorher); } },
  },
  'platz.benennen': { titel: 'Platz benannt', beschreibung: 'Eigene Bezeichnung für einen Platz, leer = automatisch (A01 …)', parameter: O({ platz: T('Kennung des Platzes'), name: NAME('Bezeichnung') }, ['platz', 'name']), tun(p, a) { muss(platzVon(p, a.platz), 'Den Platz').platz.name = a.name.slice(0, 30); } },
  'platz.entfernen': {
    titel: 'Platz entfernt', beschreibung: 'Plätze aus ihren Reihen entfernen, die Reihe rückt zusammen',
    parameter: O({ plaetze: L('Kennungen der Plätze', T('Platz')) }, ['plaetze']),
    tun(p, a) { for (const id of a.plaetze) { const { raum, reihe, i } = muss(platzVon(p, id), 'Den Platz'), vorher = reihenMasse(p, raum, reihe).laenge; reihe.plaetze.splice(i, 1); if (!reihe.plaetze.length) raum.reihen = raum.reihen.filter(q => q !== reihe); else endeHalten(p, raum, reihe, i === 0 ? 'rechts' : 'links', vorher); } },
  },
  'platz.verschieben': {
    titel: 'Platz verschoben', beschreibung: 'Platz an eine andere Stelle oder in eine andere Reihe stellen',
    parameter: O({ platz: T('Kennung des Platzes'), reihe: REIHE, stelle: I('Neue Lage von links', { minimum: 0 }) }, ['platz', 'stelle']),
    tun(p, a) {
      const o = muss(platzVon(p, a.platz), 'Den Platz'), ziel = a.reihe ? muss(reiheVon(p, a.reihe), 'Die Reihe').reihe : o.reihe, v1 = reihenMasse(p, o.raum, o.reihe).laenge, v2 = reihenMasse(p, o.raum, ziel).laenge;
      o.reihe.plaetze.splice(o.i, 1); ziel.plaetze.splice(Math.min(a.stelle, ziel.plaetze.length), 0, o.platz);
      if (ziel !== o.reihe) { if (o.reihe.plaetze.length) endeHalten(p, o.raum, o.reihe, 'links', v1); else o.raum.reihen = o.raum.reihen.filter(q => q !== o.reihe); endeHalten(p, o.raum, ziel, a.stelle === 0 ? 'rechts' : 'links', v2); }
    },
  },

  'gang.angleichen': {
    titel: 'Reihen angeglichen', beschreibung: 'Gegenüberstehende Reihen gleich lang und deckungsgleich machen, damit die Einhausung passt',
    parameter: O({ raum: RAUM }, ['raum']),
    tun(p, a) {
      const raum = muss(raumVon(p, a.raum), 'Den Raum'), { l, w } = frisch(p, raum), neu = reihenAngleichen(l, w); if (!neu) throw new Error('Hier gibt es nichts anzugleichen.');
      const leer = raum.reihen.flatMap(q => q.plaetze).map(t => schrankVon(p, t.typ)).find(s => s && !s.bestueckung.length);
      neu.forEach((r, i) => { const q = raum.reihen[i], frei = [...q.plaetze]; q.x = r.x * 100; q.z = r.z * 100; q.plaetze = r.plaetze.map(typ => { const t = typ === 'l' ? leer?.id || 'L' : typ, j = frei.findIndex(x => x.typ === t); return j >= 0 ? frei.splice(j, 1)[0] : neuerPlatz(t); }); });
    },
  },
  'gang.breite': {
    titel: 'Gangbreite geändert', beschreibung: 'Alle Kaltgänge auf eine Breite bringen: 1000, 1200 oder 1800 mm', parameter: O({ raum: RAUM, breite: I('Gangbreite in mm') }, ['raum', 'breite']),
    tun(p, a) { if (![1000, 1200, 1800].includes(a.breite)) throw new Error('Die Einhausung gibt es für 1.000, 1.200 und 1.800 mm.'); const raum = muss(raumVon(p, a.raum), 'Den Raum'), { l, w } = frisch(p, raum); angleichen(l, w, w, a.breite).forEach((r, i) => { raum.reihen[i].x = r.x * 100; raum.reihen[i].z = r.z * 100; }); },
  },
  'kuehler.ergaenzen': {
    titel: 'Kühler ergänzt', beschreibung: 'SideCooler ergänzen, bis die Wärme mit einem Gerät Reserve abgeführt wird', parameter: O({ raum: RAUM }, ['raum']),
    tun(p, a) {
      const raum = muss(raumVon(p, a.raum), 'Den Raum'), { l, w } = frisch(p, raum), neu = kuehlerErgaenzen(l, w); if (!neu) throw new Error('Es sind genug Kühler da, oder in den Reihen ist kein Platz mehr.');
      let n = 0; neu.plan.forEach((r, i) => { const q = raum.reihen[i], alt = [...q.plaetze]; q.plaetze = r.plaetze.map(typ => (typ === 'K' ? (alt[0]?.typ === 'K' ? alt.shift() : (n++, neuerPlatz('K'))) : alt.shift())); });
      raum.breite = Math.max(raum.breite, neu.raumbreite); raum.tiefe = Math.max(raum.tiefe, neu.raumtiefe); return { wert: n, text: `${n} SideCooler ergänzt.` };
    },
  },
  'boden.anpassen': { titel: 'Doppelboden angepasst', beschreibung: 'Doppelboden so hoch wählen, dass Rohre und Kabel hineinpassen', parameter: O({ raum: RAUM }, ['raum']), tun(p, a) { const raum = muss(raumVon(p, a.raum), 'Den Raum'), { l, w } = frisch(p, raum); raum.doppelboden = Math.min(600, Math.max(raum.doppelboden, bodenFuerWasser(l, w), 200)); } },

  'objekt.neu': {
    titel: 'Objekt gestellt', beschreibung: `Etwas frei in den Raum stellen: Säule, gesperrte Fläche, Raumtür, Schrank (vorhandener Schranktyp), Produkt oder Text. Produkte: ${Object.values(PLANBAR).filter(e => e.aufstellung !== 'rack').map(e => e.id).join(', ')}`,
    parameter: O({ raum: RAUM, art: W('Art', Object.keys(OBJEKTE)), x: N('Mitte x in mm'), z: N('Mitte z in mm'), y: N('Höhe über dem Boden in mm'), dreh: N('Drehung in Grad, 0 = Front nach vorn'), name: NAME('Bezeichnung'), breite: N('Breite in mm'), tiefe: N('Tiefe in mm'), hoehe: N('Höhe in mm'), wand: I('Tür: Wand 0 hinten, 1 rechts, 2 vorn, 3 links', { minimum: 0, maximum: 3 }), pos: N('Tür: Lage ab Wandmitte in mm'), schrank: T('Kennung des Schranks'), produkt: T('Kennung des Produkts'), werte: FREI('Merkmale des Produkts'), text: T('Text'), x2: N('Maß: Endpunkt x'), z2: N('Maß: Endpunkt z') }, ['raum', 'art']),
    tun(p, { raum: rid, art, ...rest }) {
      const raum = muss(raumVon(p, rid), 'Den Raum'); if (raum.objekte.length >= GRENZEN.objekte) throw new Error('Mehr Objekte sind in einem Raum nicht möglich.');
      if (art === 'schrank') muss(schrankVon(p, rest.schrank), 'Den Schrank'); if (art === 'produkt' && !PLANBAR[rest.produkt]) throw new Error('Dieses Produkt gibt es nicht.');
      const o = neuesObjekt(art, rest); raum.objekte.push(o); return o.id;
    },
  },
  'objekt.aendern': {
    titel: 'Objekt geändert', beschreibung: 'Freies Objekt verschieben, drehen oder ändern (Werte absolut)',
    parameter: O({ objekt: T('Kennung des Objekts'), x: N('x in mm'), z: N('z in mm'), y: N('Höhe in mm'), dreh: N('Drehung in Grad'), name: NAME('Bezeichnung'), breite: N('Breite in mm'), tiefe: N('Tiefe in mm'), hoehe: N('Höhe in mm'), wand: I('Tür: Wand', { minimum: 0, maximum: 3 }), pos: N('Tür: Lage'), schrank: T('Kennung des Schranks'), werte: FREI('Merkmale des Produkts (werden ergänzt)'), text: T('Text'), x2: N('Endpunkt x'), z2: N('Endpunkt z') }, ['objekt']),
    tun(p, { objekt: id, werte, ...rest }) { const { objekt } = muss(objektVon(p, id), 'Das Objekt'); if (rest.schrank) muss(schrankVon(p, rest.schrank), 'Den Schrank'); setzen(objekt, rest, ['x', 'z', 'y', 'dreh', 'name', 'schrank', 'text', ...Object.keys(OBJEKTE[objekt.art].felder)]); if (werte && objekt.art === 'produkt') objekt.werte = { ...objekt.werte, ...werte }; },
  },
  'objekt.kopieren': {
    titel: 'Objekt kopiert', beschreibung: 'Objekt mehrfach nebeneinander stellen. Ohne Versatz stehen Schränke Seite an Seite',
    parameter: O({ objekt: T('Kennung des Objekts'), anzahl: I('Anzahl der Kopien', { minimum: 1, maximum: 40 }), dx: N('Versatz x in mm'), dz: N('Versatz z in mm') }, ['objekt']),
    tun(p, a) {
      const { raum, objekt } = muss(objektVon(p, a.objekt), 'Das Objekt'), b = objekt.art === 'schrank' ? platzMasse(p, raum, objekt.schrank).breite : objekt.breite || 1000, rad = (objekt.dreh || 0) * Math.PI / 180, dx = a.dx ?? (a.dz == null ? b * Math.cos(rad) : 0), dz = a.dz ?? (a.dx == null ? -b * Math.sin(rad) : 0); let letzte = null;
      for (let i = 1; i <= (a.anzahl || 1); i++) { const k = { ...structuredClone(objekt), id: neueId('o'), x: Math.round(objekt.x + dx * i), z: Math.round(objekt.z + dz * i) }; if (objekt.art === 'tuer') k.pos = objekt.pos + 1500 * i; raum.objekte.push(k); letzte = k.id; } return letzte;
    },
  },
  'objekt.loeschen': { titel: 'Objekt gelöscht', beschreibung: 'Freie Objekte löschen', parameter: O({ objekte: L('Kennungen der Objekte', T('Objekt')) }, ['objekte']), tun(p, a) { for (const id of a.objekte) { const { raum } = muss(objektVon(p, id), 'Das Objekt'); raum.objekte = raum.objekte.filter(o => o.id !== id); } } },
  'raum.einpassen': {
    titel: 'Raum angepasst', beschreibung: 'Raumgröße an die Reihen anpassen, mit freiem Platz rundum in mm', parameter: O({ raum: RAUM, frei: N('Freier Platz rundum in mm', { minimum: 0, maximum: 5000 }) }, ['raum']),
    tun(p, a) {
      const raum = muss(raumVon(p, a.raum), 'Den Raum'); if (!raum.reihen.length) throw new Error('Es stehen noch keine Reihen im Raum.'); const q0 = structuredClone(p), e = [...raum.reihen.map(q => eckenReihe(p, raum, q)), ...freieObjekte(q0, raumVon(q0, raum.id)).filter(o => o.eintrag.aufstellung !== 'wand').map(o => grundflaeche(o.objekt, o.masse)), ...raum.objekte.filter(o => o.art === 'saeule').map(o => grundflaeche(o, o))], x0 = Math.min(...e.map(q => q.x0)), x1 = Math.max(...e.map(q => q.x1)), z0 = Math.min(...e.map(q => q.z0)), z1 = Math.max(...e.map(q => q.z1)), f = a.frei ?? 1200, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
      raum.breite = Math.ceil((x1 - x0 + 2 * f) / 100) * 100; raum.tiefe = Math.ceil((z1 - z0 + 2 * f) / 100) * 100; for (const q of [...raum.reihen, ...raum.objekte]) { q.x -= mx; q.z -= mz; if (q.x2 != null) { q.x2 -= mx; q.z2 -= mz; } }
      // Türen wandern mit der Wand und bleiben in ihr
      for (const o of raum.objekte) if (o.art === 'tuer') { const halb = ((o.wand % 2 ? raum.tiefe : raum.breite) - o.breite) / 2 - 100; o.pos = Math.round(Math.max(-halb, Math.min(halb, o.pos - (o.wand % 2 ? mz : mx)))); }
    },
  },
};
void RAUM_W;
