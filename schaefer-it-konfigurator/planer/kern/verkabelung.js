/* =====================================================================
   Verkabelung: jede Verbindung zwischen den Geräten mit Anschluss, Weg, Länge und Beschriftung
   ---------------------------------------------------------------------
   kabelplan(p, raum) → {
     art 'tor' | 'zentral', vorschlagArt, einst, kabel: [Kabel], geraete: Map, ports: [{ …Gerät, belegt, gesamt }], trassen: [{ kanal, name, belegt, nutz, grenze, anteil, kabel }],
     bestellung: [{ typ, laenge, farbe, zahl }], offen: [Text], summe: { zahl, meter }
   }
   Kabel = { nr, art, typ, farbe, farbname, d (mm), von: { ort, rack, he, geraet, port, kurz }, nach, meter (Weg), bestell (m), punkte (mm im Raum), weg, gruppe 'strom' | 'daten' }
   kabelCsv(plan)   Kabelliste für die Montage

   Aufbau
     · tor („Top of Rack“): Geräte → Patchfeld oder Switch im selben Schrank, von dort Glasfaser zu den Netzwerkschränken. Die Stammkabel sind dieselben wie im 3D-Raum (verbinden() in werkzeug/bau/kabelwege.js).
     · zentral: Geräte → Patchfeld im Schrank → Kupfer-Stammkabel → Patchfeld und Switch im Netzwerkschrank.
     · Ohne Netzwerkschrank enden die Stammkabel an der Wand, dort beginnt das Gebäudenetz.
   Längen kommen aus der Lage der Anschlüsse am 3D-Gerät und aus den Trassen des Raums (strom/wege.js), dazu eine Zugabe, dann die nächste übliche Länge.
   ===================================================================== */
import { Bau } from '../../werkzeug/bau/kern.js';
import { verbinden } from '../../werkzeug/bau/kabelwege.js';
import { DM } from '../../werkzeug/bau/verkabelung.js';
import { schrankDaten } from './bruecke.js';
import { merken } from './merken.js';
import { techVon } from './technik.js';
import { ANSCHLUSS_M, stromVon, versorgung } from './strom/aufbau.js';
import { strecke, wegenetz } from './strom/wege.js';
import { LEITUNG_D, TRASSE_VOLL } from './strom/werte.js';

/** Übliche Längen fertiger Kabel in m (A: gängiges Handelsangebot) */
export const PATCHLAENGEN = [0.25, 0.5, 1, 1.5, 2, 3, 5, 7.5, 10, 15, 20, 25, 30, 40, 50];
export const STROMLAENGEN = [0.5, 1, 1.5, 2, 2.5, 3, 5];
/** Zugabe im Schrank in m: Stecker und eine lockere Biegung (A) */
export const ZUGABE_INNEN = 0.12;
const JE_STAMM = 6;
const HE = 44.45;

/** Arten: Farbe und Durchmesser wie im 3D-Modell (werkzeug/bau/verkabelung.js KABEL, DM) */
export const KABELARTEN = {
  kupfer: { name: 'Datenkabel Kupfer', typ: 'Cat 6A, RJ45', farbe: '#2F7FC8', farbname: 'Blau', d: DM.server, gruppe: 'daten' },
  verwaltung: { name: 'Verwaltung', typ: 'Cat 6A, RJ45', farbe: '#3E9B57', farbname: 'Grün', d: DM.server, gruppe: 'daten' },
  sicherheit: { name: 'Firewall und Router', typ: 'Cat 6A, RJ45', farbe: '#C0392B', farbname: 'Rot', d: DM.patch, gruppe: 'daten' },
  glas: { name: 'Glasfaser', typ: 'OM4, LC-Duplex', farbe: '#22A7B5', farbname: 'Türkis', d: DM.glas, gruppe: 'daten' },
  stammglas: { name: 'Stammkabel Glasfaser', typ: 'OM4, 12 Fasern', farbe: '#22A7B5', farbname: 'Türkis', d: DM.stammGlas, gruppe: 'daten' },
  stammkupfer: { name: 'Stammkabel Kupfer', typ: 'Cat 6A, 6-fach', farbe: '#24507E', farbname: 'Dunkelblau', d: DM.stammKupfer, gruppe: 'daten' },
  stromA: { name: 'Gerätekabel A', typ: 'C13/C14', farbe: '#17181A', farbname: 'Schwarz', d: 6.4, gruppe: 'strom' },
  stromB: { name: 'Gerätekabel B', typ: 'C13/C14', farbe: '#7A8087', farbname: 'Grau', d: 6.4, gruppe: 'strom' },
  zuleitung: { name: 'Zuleitung', typ: '', farbe: '#3B3F44', farbname: 'Schwarz', d: 17, gruppe: 'strom' },
};
const SPINE = new Set(['nb', 'n6', 'n8', 'nd', 'nc', 'ne', 'n9']);
const DIENST = new Set(['nf', 'ng', 'nl', 'nr', 'nw', 'nk']);
const naechste = (liste, m) => liste.find(x => x >= m - 1e-6) ?? Math.ceil(m / 10) * 10;

/* ---------- Anschlüsse der Geräte, einmal je Gerätetyp aus dem 3D-Modell gelesen ---------- */
const anschluss = new WeakMap();
function anschluesseVon(id) {
  const t = techVon(id);
  if (!t) return null;
  if (anschluss.has(t)) return anschluss.get(t);
  const leer = { vorn: [], uplink: [], netz: [], mgmt: [], strom: [], hinten: [] };
  let a = leer;
  try {
    const b = new Bau('Anschlüsse');
    a = { ...leer, ...(t.bauen(b, b.gruppe('Gerät', [0, 0, 0])) || {}) };
  } catch { a = leer; }
  anschluss.set(t, a);
  return a;
}
function klasseVon(id, t, a) {
  if (t.gruppe === 'patch') return a.hinten.length ? (/^(p1|pl|p5|p7|ps)$/.test(id) ? 'glasfeld' : id === 'pt' ? '' : 'kupferfeld') : '';
  if (t.gruppe === 'netz') return SPINE.has(id) ? 'spine' : DIENST.has(id) ? 'dienst' : a.vorn.length >= 8 ? 'leaf' : a.netz.length ? 'geraet' : '';
  return a.netz.length ? 'geraet' : '';
}

const gemerkt = merken((raum, schraenke, geraeteListe, annahmen, p) => {
  const einst = stromVon(raum).kabel;
  const n = wegenetz(p, raum);
  const v = versorgung(p, raum);
  const kabel = [];
  const offen = [];
  const geraete = new Map();
  const racks = [];

  /* ---------- Geräte mit Lage ---------- */
  for (const o of n.orte.values()) {
    if (!o.schrank) continue;
    const d = schrankDaten(p, o.schrank);
    const rack = { ort: o, d, spine: [], leaf: [], dienst: [], geraet: [], glasfeld: [], kupferfeld: [], strom: [] };
    const zv = o.tiefe / 2 - 169;   // vordere 19-Zoll-Ebene wie im Modell (is1.js schrank())
    for (const q of [...d.b.plaetze].sort((a, b) => b.he - a.he)) {
      const t = techVon(q.id);
      if (!t || q.fest === undefined) continue;
      const a = anschluesseVon(q.id);
      const klasse = klasseVon(q.id, t, a);
      const y = 66 + (q.he - 1) * HE + (q.feld || 0) * 90;
      const g = { key: `${o.id}|${q.he}|${q.id}`, ort: o.id, rack: o.name, rackObj: rack, he: q.he, id: q.id, name: q.einbau?.name || t.kurz || t.name, klasse, a, lage: pt => [pt[0], y + pt[1], zv + pt[2]], belegt: { vorn: 0, uplink: 0, hinten: 0, netz: 0, mgmt: 0 } };
      geraete.set(g.key, g);
      if (klasse) rack[klasse].push(g);
      if (t.netzteile && a.strom.length) rack.strom.push({ g, t });
    }
    // Bündel hinten an der Seitenwand, Kabelmanager vorn
    rack.xs = Math.max(120, o.breite / 2 - 55);
    rack.zh = -Math.max(120, o.tiefe / 2 - 260);
    rack.netz = !rack.geraet.some(g => ['server', 'ki', 'speicher'].includes(techVon(g.id).gruppe)) && (rack.spine.length > 0 || rack.leaf.length > 0);
    racks.push(rack);
  }
  const rackVon = new Map(racks.map(r => [r.ort.id, r]));

  /* ---------- Linienzüge ---------- */
  const raumPunkte = (rack, l) => l.map(pt => n.geraet(rack.ort.id, pt));
  const PORT = { vorn: 'Port', uplink: 'Uplink', netz: 'Netz', mgmt: 'Verwaltung', hinten: 'Port', strom: 'Netzteil' };
  /** Nächster freier Anschluss: { g, art, nr, punkt } oder null */
  const nimm = (g, art) => { const i = g.belegt[art]++; return g.virtuell ? { g, art, nr: i + 1, punkt: g.lage([0, 20, 0]) } : i < g.a[art].length ? { g, art, nr: i + 1, punkt: g.lage(g.a[art][i]) } : (g.belegt[art]--, null); };
  const ende = x => ({ ort: x.g.ort, rack: x.g.rack, he: x.g.he, geraet: x.g.name, port: `${PORT[x.art]} ${x.nr}`, kurz: `${x.g.rack}.${x.g.he ?? 'neu'}.${{ vorn: 'P', uplink: 'U', netz: 'N', mgmt: 'M', hinten: 'R', strom: 'S' }[x.art]}${x.nr}` });
  const wand = name => ({ ort: null, rack: name, he: null, geraet: name, port: '', kurz: name });
  const imRack = (x, y) => {
    const r = x.g.rackObj;
    const [a, b] = [x.punkt, y.punkt];
    const vorne = q => q.art === 'vorn' || q.art === 'uplink';
    if (vorne(x) && vorne(y)) {
      const z = Math.max(a[2], b[2]) + 15;
      if (Math.abs(a[1] - b[1]) < 3.2 * HE) return [a, [a[0], a[1], z], [b[0], b[1], z], b];
      const s = (a[0] + b[0] < 0 ? -1 : 1) * Math.max(120, r.xs - 45);
      return [a, [a[0], a[1], z], [s, a[1], z], [s, b[1], z], [b[0], b[1], z], b];
    }
    const zh = Math.min(r.zh, a[2] - 15, b[2] - 15);
    const hin = q => (vorne(q) ? [q.punkt, [q.punkt[0], q.punkt[1], q.punkt[2] + 15], [-r.xs, q.punkt[1], q.punkt[2] + 15], [-r.xs, q.punkt[1], zh]] : [q.punkt, [q.punkt[0], q.punkt[1], zh], [-r.xs, q.punkt[1], zh]]);
    return [...hin(x), ...hin(y).reverse()];
  };
  /** Vom Anschluss bis zum Ausgang des Schranks, oben oder unten */
  const bisAusgang = (x, oben) => {
    const r = x.g.rackObj;
    const zh = Math.min(r.zh, x.punkt[2] - 15);
    const vorn = x.art === 'vorn' || x.art === 'uplink' ? [[x.punkt[0], x.punkt[1], x.punkt[2] + 15], [-r.xs, x.punkt[1], x.punkt[2] + 15]] : [];
    return raumPunkte(r, [x.punkt, ...vorn, [vorn.length ? -r.xs : x.punkt[0], x.punkt[1], zh], [-r.xs, x.punkt[1], zh], [-r.xs, oben ? r.ort.hoehe : 20, zh]]);
  };
  const dazu = (art, von, nach, punkte, { teile = [], weg = 'im Schrank', laengen = PATCHLAENGEN, zugabe = ZUGABE_INNEN, ganz = false, typ = null, d = null, zusatz = 0, versorgungId = null } = {}) => {
    const k = KABELARTEN[art];
    const meter = strecke(punkte) / 1000 + zusatz;
    const brutto = meter + zugabe;
    kabel.push({ art, typ: typ || k.typ, farbe: k.farbe, farbname: k.farbname, gruppe: k.gruppe, d: d || k.d, von, nach, meter, bestell: ganz ? Math.max(1, Math.ceil(brutto - 1e-6)) : naechste(laengen, brutto), punkte, teile, weg, versorgungId });
  };
  const verbunden = (art, x, y) => {
    if (x.g.ort === y.g.ort) return dazu(art, ende(x), ende(y), raumPunkte(x.g.rackObj, imRack(x, y)));
    const w = n.daten(x.g.ort, y.g.ort, art === 'glas' ? 'glas' : 'kupfer');
    const oben = n.lage[art === 'glas' ? 'glas' : 'kupfer'].oben;
    return dazu(art, ende(x), ende(y), [...bisAusgang(x, oben), ...w.punkte, ...bisAusgang(y, oben).reverse()], { teile: w.teile, weg: oben ? 'Trasse' : 'Doppelboden', zugabe: einst.zugabe });
  };
  const glasTyp = einst.glas === 'os2' ? 'OS2' : 'OM4';
  /** Stammkabel zwischen zwei Patchfeldern oder zur Wand */
  const stamm = (art, von, nach, felder) => {
    const medium = art === 'stammglas' ? 'glas' : 'kupfer';
    const { oben } = n.lage[medium];
    const w = n.daten(von.ort.id, nach?.ort.id || null, medium);
    if (!w) return;
    const feldEnde = (r, f) => (f ? { ort: r.ort.id, rack: r.ort.name, he: f.he, geraet: f.name, port: 'Rückseite', kurz: `${r.ort.name}.${f.he}.R` } : { ort: r.ort.id, rack: r.ort.name, he: null, geraet: 'Schrank', port: '', kurz: r.ort.name });
    const innen = (r, f) => (f ? bisAusgang({ g: f, art: 'hinten', punkt: f.lage(f.a.hinten[0] || [0, 10, -110]) }, oben) : []);
    dazu(art, feldEnde(von, felder[0]), nach ? feldEnde(nach, felder[1]) : wand('Gebäudenetz'), [...innen(von, felder[0]), ...w.punkte, ...(nach ? innen(nach, felder[1]).reverse() : [])], { teile: w.teile, weg: oben ? 'Trasse' : 'Doppelboden', zugabe: einst.zugabe, ganz: true, typ: art === 'stammglas' ? `${glasTyp}, 12 Fasern` : null });
  };

  /* ---------- Datennetz ---------- */
  const mitGeraeten = racks.filter(r => r.geraet.length);
  const mitSwitch = mitGeraeten.filter(r => r.leaf.length);
  const vorschlagArt = mitGeraeten.length && mitSwitch.length < mitGeraeten.length / 2 && racks.some(r => r.netz && r.leaf.length) ? 'zentral' : 'tor';
  const art = einst.art || vorschlagArt;
  const abstand = (a, b) => Math.abs(a.ort.x - b.ort.x) + Math.abs(a.ort.z - b.ort.z);
  const frei = (g, was) => (g.virtuell ? Infinity : g.a[was].length - g.belegt[was]);
  /** Platzhalter für Technik, die im Netzwerkschrank noch fehlt: Kabel und Längen stimmen trotzdem */
  const platzhalter = (r, name) => { r.fehlend ??= {}; return (r.fehlend[name] ??= { key: `${r.ort.id}|fehlt|${name}`, virtuell: true, ort: r.ort.id, rack: r.ort.name, rackObj: r, he: null, id: '', name: `${name} (fehlt noch)`, klasse: '', a: { vorn: [], uplink: [], netz: [], mgmt: [], hinten: [] }, lage: pt => [pt[0], r.ort.hoehe * 0.5 + pt[1], r.ort.tiefe / 2 - 169 + pt[2]], belegt: { vorn: 0, uplink: 0, hinten: 0, netz: 0, mgmt: 0 } }); };
  const fehlt = new Map();
  const merke = (text, zahl = 1) => fehlt.set(text, (fehlt.get(text) || 0) + zahl);
  let neueSwitche = 0;
  let neueFelder = 0;
  const netzRacks = racks.filter(r => r.netz);
  const zentrale = netzRacks.flatMap(r => r.leaf);

  // Glasfaser-Stammkabel: für IS-1 in Reihen genau die Liste des 3D-Modells
  const idVon = e => (e ? raum.reihen[e.i].plaetze[e.j].id : null);
  const verbund = verbinden(n.w.plan, n.w).liste.map(q => ({ von: rackVon.get(idVon(q.von)), nach: q.nach ? rackVon.get(idVon(q.nach)) : null, links: 0 })).filter(q => q.von);
  for (const q of verbund) stamm('stammglas', q.von, q.nach, [q.von.glasfeld[0], q.nach?.glasfeld[q.nach.glasfeld.length > 1 ? verbund.indexOf(q) % q.nach.glasfeld.length : 0]]);
  /** Eine Glasfaserverbindung von einem Switch zum nächsten Netzwerkschrank */
  const uplink = (leaf, nummer) => {
    const r = leaf.rackObj;
    const eigene = verbund.filter(q => q.von === r && q.links < JE_STAMM);
    const t = eigene.length ? eigene[nummer % eigene.length] : null;
    const aus = nimm(leaf, leaf.a.uplink.length > leaf.belegt.uplink ? 'uplink' : 'vorn');
    if (!aus) return merke('Uplinks ohne freien Anschluss am Switch');
    const feld = r.glasfeld.find(f => frei(f, 'vorn') > 0);
    if (t && feld) {
      t.links++;
      verbunden('glas', aus, nimm(feld, 'vorn'));
      if (!t.nach) return undefined;
      const ziel = [...t.nach.spine, ...t.nach.leaf].filter(s => frei(s, 'vorn') > 0).sort((a, b) => (SPINE.has(b.id) - SPINE.has(a.id)) || a.belegt.vorn - b.belegt.vorn)[0];
      const dort = t.nach.glasfeld.find(f => frei(f, 'vorn') > 0);
      if (!ziel || !dort) return merke('Glasfaser ohne freien Anschluss im Netzwerkschrank');
      return verbunden('glas', nimm(dort, 'vorn'), nimm(ziel, 'vorn'));
    }
    // Ohne Patchfeld: ein durchgehendes Kabel zum nächsten Switch darüber
    const ziele = racks.filter(x => x !== r).flatMap(x => x.spine).filter(s => frei(s, 'vorn') > 0).sort((a, b) => abstand(a.rackObj, r) - abstand(b.rackObj, r));
    const ziel = ziele[einst.redundant ? nummer % Math.min(2, ziele.length || 1) : 0];
    if (ziel) return verbunden('glas', aus, nimm(ziel, 'vorn'));
    aus.g.belegt[aus.art]--;
    return undefined;
  };

  // Geräte anschließen
  for (const r of racks) {
    if (!r.geraet.length) continue;
    const eigene = art === 'tor' ? [...r.leaf, ...r.spine] : [];
    const ohne = !eigene.length;
    const naechster = [...netzRacks].sort((a, b) => abstand(a, r) - abstand(b, r))[0];
    const ersatz = ohne ? (art === 'zentral' && zentrale.length ? zentrale : racks.filter(x => x !== r).flatMap(x => x.leaf)).sort((a, b) => abstand(a.rackObj, r) - abstand(b.rackObj, r)) : [];
    const strang = [];
    for (const g of r.geraet) {
      const ki = techVon(g.id).gruppe === 'ki';
      const daten = einst.redundant ? g.a.netz.length : Math.min(1, g.a.netz.length);
      for (const [was, zahl] of [['netz', daten], ['mgmt', g.a.mgmt.length]]) for (let i = 0; i < zahl; i++) {
        const kart = was === 'mgmt' ? 'verwaltung' : ki ? 'glas' : 'kupfer';
        let wahl = ohne ? ersatz.filter(s => frei(s, 'vorn') > 0) : eigene.filter(s => frei(s, 'vorn') > 0);
        // Glasfaser gehört an die schnellen Switche, Kupfer an die übrigen
        const passend = wahl.filter(s => SPINE.has(s.id) === (kart === 'glas'));
        if (passend.length) wahl = passend;
        if (!wahl.length && art === 'zentral' && naechster) { wahl = [platzhalter(naechster, 'Switch')]; neueSwitche++; }
        if (!wahl.length) { merke(ohne && !ersatz.length ? 'Anschlüsse ohne Switch im Raum' : ohne ? 'Anschlüsse ohne freien Port am zentralen Switch' : `Anschlüsse ohne freien Port am Switch in ${r.ort.name}`); continue; }
        const ziel = was === 'mgmt' ? wahl.at(ohne ? 0 : -1) : wahl[(einst.redundant ? i : 0) % Math.min(2, wahl.length)];
        const von = nimm(g, was);
        const feld = kart === 'glas' ? null : r.kupferfeld.find(f => frei(f, 'hinten') > 0);
        if (!ohne) {
          if (feld) { verbunden(kart, von, nimm(feld, 'hinten')); verbunden(kart, nimm(feld, 'vorn'), nimm(ziel, 'vorn')); } else verbunden(kart, von, nimm(ziel, 'vorn'));
        } else {
          const dort = ziel.rackObj === r ? null : ziel.rackObj.kupferfeld.find(f => frei(f, 'vorn') > 0) || (art === 'zentral' && kart !== 'glas' ? platzhalter(ziel.rackObj, 'Patchfeld') : null);
          if (dort?.virtuell) neueFelder++;
          if (feld && dort) {
            verbunden(kart, von, nimm(feld, 'hinten'));
            feld.belegt.vorn++;   // durchverbunden über das Stammkabel
            verbunden(kart, nimm(dort, 'vorn'), nimm(ziel, 'vorn'));
            strang.push({ feld, dort });
          } else verbunden(kart, von, nimm(ziel, 'vorn'));
        }
      }
    }
    // Kupfer-Stammkabel je Ziel: sechs Anschlüsse in einem Kabel
    const ziele = new Map();
    for (const q of strang) { const k = q.dort.key; if (!ziele.has(k)) ziele.set(k, { ...q, zahl: 0 }); ziele.get(k).zahl++; }
    for (const q of ziele.values()) { for (let i = 0; i < Math.ceil(q.zahl / JE_STAMM); i++) stamm('stammkupfer', r, q.dort.rackObj, [q.feld, q.dort]); q.dort.stamm = (q.dort.stamm || 0) + q.zahl; }
  }

  // Firewalls und Router an die Switche im eigenen Schrank, sonst an den nächsten
  for (const r of racks) for (const g of r.dienst) {
    const wahl = [...r.spine, ...r.leaf].filter(s => frei(s, 'vorn') > 0);
    const rest = wahl.length ? wahl : racks.flatMap(x => [...x.spine, ...x.leaf]).filter(s => frei(s, 'vorn') > 0).sort((a, b) => abstand(a.rackObj, r) - abstand(b.rackObj, r));
    for (let i = 0; i < (einst.redundant ? 2 : 1); i++) {
      const s = rest[i % Math.min(2, rest.length || 1)];
      const aus = s && nimm(g, g.a.vorn.length ? 'vorn' : 'netz');
      if (aus) verbunden('sicherheit', aus, nimm(s, 'vorn'));
    }
  }

  // Uplinks der Switche mit Geräten
  for (const r of racks) {
    let nummer = 0;
    if (art === 'zentral' && !r.netz) continue;
    if (r.netz) {
      // Im Netzwerkschrank direkt an die Spine-Switche
      for (const s of r.leaf) for (let i = 0; i < (einst.redundant ? 2 : 1); i++) {
        const ziel = r.spine.filter(x => frei(x, 'vorn') > 0)[i % Math.max(1, r.spine.length)];
        const aus = ziel && nimm(s, 'uplink');
        if (aus) verbunden('glas', aus, nimm(ziel, 'vorn'));
      }
      continue;
    }
    for (const s of [...r.leaf, ...r.spine]) for (let i = 0; i < (einst.redundant ? 2 : 1); i++) uplink(s, nummer++);
  }
  // Netzwerkschränke untereinander und zum Gebäude
  for (const q of verbund.filter(x => x.von.netz)) {
    const [f, s] = [q.von.glasfeld.find(x => frei(x, 'vorn') > 0), [...q.von.spine, ...q.von.leaf].find(x => frei(x, 'uplink') > 0 || frei(x, 'vorn') > 0)];
    if (f && s) verbunden('glas', nimm(s, frei(s, 'uplink') > 0 ? 'uplink' : 'vorn'), nimm(f, 'vorn'));
    const [f2, s2] = q.nach ? [q.nach.glasfeld.find(x => frei(x, 'vorn') > 0), [...q.nach.spine, ...q.nach.leaf].find(x => frei(x, 'uplink') > 0 || frei(x, 'vorn') > 0)] : [];
    if (f2 && s2) verbunden('glas', nimm(f2, 'vorn'), nimm(s2, frei(s2, 'uplink') > 0 ? 'uplink' : 'vorn'));
  }
  // Freie Patchfelder der Netzwerkschränke: Anschlüsse des Gebäudes
  for (const r of netzRacks) {
    let zahl = 0;
    const felder = r.kupferfeld.filter(f => !f.belegt.vorn && !f.belegt.hinten);
    for (const f of felder) {
      const s = r.leaf.find(x => frei(x, 'vorn') >= f.a.vorn.length);
      if (!s) continue;
      for (let i = 0; i < f.a.vorn.length; i++) { verbunden('kupfer', nimm(f, 'vorn'), nimm(s, 'vorn')); f.belegt.hinten++; zahl++; }
      for (let i = 0; i < Math.ceil(f.a.vorn.length / JE_STAMM); i++) stamm('stammkupfer', r, null, [f]);
    }
    r.gebaeude = zahl;
  }

  /* ---------- Strom ---------- */
  for (const r of racks) {
    const zwei = r.d.bedarf.wege === 2 && Number(r.d.v.pdus || 2) > 1;
    if (!r.d.pdu?.nr) continue;
    const xp = Math.max(120, r.ort.breite / 2 - 95);
    for (const { g, t } of r.strom) {
      const l = g.a.strom.map((pt, i) => ({ g, art: 'strom', nr: i + 1, punkt: g.lage(pt) })).sort((a, b) => a.punkt[0] - b.punkt[0]).slice(0, t.netzteile);
      const aufA = zwei ? Math.ceil(l.length / 2) : l.length;
      l.forEach((x, i) => {
        const seite = i < aufA ? 0 : 1;
        const s = seite ? xp : -xp;
        const [a, y, z] = x.punkt;
        const c19 = t.stecker === 'c20';
        dazu(seite ? 'stromB' : 'stromA', ende(x), { ort: r.ort.id, rack: r.ort.name, he: null, geraet: `PDU ${seite ? 'B' : 'A'}`, port: c19 ? 'Dose C19' : 'Dose C13', kurz: `${r.ort.name}.PDU-${seite ? 'B' : 'A'}` }, raumPunkte(r, [[a, y, z], [a, y, z - 18], [s, y, z - 18], [s, y + 40, Math.max(z - 18, r.zh + 40)]]), { laengen: STROMLAENGEN, typ: c19 ? 'C19/C20' : 'C13/C14', d: c19 ? 9 : 6.4 });
      });
    }
  }
  for (const a of v.anschluesse) {
    if (!a.weg) continue;
    const mm = a.leitung;
    const ziel = a.v.grenzeKw ? 'Powershelf' : 'PDU';
    for (let i = 0; i < a.zahl; i++) dazu('zuleitung', { ort: null, rack: v.uv[a.uv].name, he: null, geraet: v.uv[a.uv].name, port: '', kurz: { uvA: 'UV-A', uvB: 'UV-B', uvK: 'UV-K' }[a.uv] }, { ort: a.v.id, rack: a.v.name, he: null, geraet: a.v.art === 'rack' ? `${ziel} ${a.seite ? 'B' : 'A'}${a.zahl > 1 ? i + 1 : ''}` : a.v.name, port: a.v.ampere ? `${a.v.phasen === 3 ? 'CEE 5-polig' : 'CEE 3-polig'}, ${a.sicherung} A` : '', kurz: a.v.art === 'rack' ? `${a.v.name}.${a.v.grenzeKw ? 'PS' : 'PDU'}-${a.seite ? 'B' : 'A'}${a.zahl > 1 ? i + 1 : ''}` : a.v.name },
      [...a.weg.punkte].reverse(), { teile: a.weg.teile, weg: n.lage.strom.oben ? 'Trasse' : 'Doppelboden', zugabe: 0, zusatz: ANSCHLUSS_M, ganz: true, typ: mm.name, d: LEITUNG_D(mm.mm2) * Math.sqrt(mm.parallel), versorgungId: a.id });
  }
  for (const id of v.geplant.schraenke) {
    const o = n.ort(id);
    const u = Object.values(v.usv)[0];
    if (!o || !u) continue;
    const mm = v.uv.uvA.leitung;
    for (const [name, seite] of [['Eingang', -1], ['Umgehung', 1], ['Ausgang', 1]]) {
      const w = n.strom(id, seite);
      // Dicke Hauptleitungen passen nicht in die Rinne der Schränke, sie bekommen einen eigenen Weg
      const eigen = mm.mm2 > 25 || mm.parallel > 1;
      dazu('zuleitung', wand(name === 'Ausgang' ? 'Unterverteilung A' : 'Hauptverteilung'), { ort: id, rack: o.name, he: null, geraet: 'USV', port: name, kurz: `${o.name}.USV` }, [...w.punkte].reverse(), { teile: eigen ? [] : w.teile, weg: eigen ? 'eigener Weg' : n.lage.strom.oben ? 'Trasse' : 'Doppelboden', zugabe: 0, zusatz: ANSCHLUSS_M, ganz: true, typ: mm.name, d: LEITUNG_D(mm.mm2) * Math.sqrt(mm.parallel) });
    }
  }

  // Nummern: Buchstabe je Gruppe, fortlaufend von Schrank zu Schrank
  const vor = { kupfer: 'D', verwaltung: 'V', sicherheit: 'F', glas: 'G', stammglas: 'SG', stammkupfer: 'SK', stromA: 'A', stromB: 'B', zuleitung: 'Z' };
  const lauf = {};
  for (const k of kabel) { lauf[k.art] = (lauf[k.art] || 0) + 1; k.nr = `${vor[k.art]}${String(lauf[k.art]).padStart(k.art.startsWith('stamm') || k.art === 'zuleitung' ? 3 : 4, '0')}`; if (k.art === 'glas') k.typ = `${glasTyp}, LC-Duplex`; k.text = `${k.von.kurz} ↔ ${k.nach.kurz}`; }

  const ports = [...geraete.values()].filter(g => ['spine', 'leaf', 'kupferfeld', 'glasfeld'].includes(g.klasse)).map(g => {
    const feld = g.klasse.endsWith('feld');
    const gesamt = g.a.vorn.length + (feld ? 0 : g.a.uplink.length);
    return { key: g.key, ort: g.ort, rack: g.rack, he: g.he, name: g.name, klasse: g.klasse, gesamt, belegt: Math.min(gesamt, feld ? Math.max(g.belegt.vorn, g.belegt.hinten) : g.belegt.vorn + g.belegt.uplink) };
  });
  for (const [text, zahl] of fehlt) offen.push(`${zahl} ${text}.`);
  if (neueSwitche) offen.push(`${neueSwitche} Anschlüsse brauchen weitere Switche im Netzwerkschrank: ${Math.ceil(neueSwitche / 48)} mit 48 Ports.`);
  if (neueFelder) offen.push(`${neueFelder} Anschlüsse brauchen weitere Patchfelder im Netzwerkschrank: ${Math.ceil(neueFelder / 48)} mit 48 Ports.`);
  if (art === 'zentral') { const ruht = mitGeraeten.reduce((a, r) => a + [...r.leaf, ...r.spine].filter(g => !g.belegt.vorn).length, 0); if (ruht) offen.push(`${ruht} Switche in den Serverschränken werden so nicht gebraucht.`); }

  const trassen = fuellung(kabel, n.kanaele);
  const stueck = new Map();
  for (const k of kabel) { const key = `${k.art}|${k.typ}|${k.bestell}`; if (!stueck.has(key)) stueck.set(key, { key, art: k.art, name: KABELARTEN[k.art].name, typ: k.typ, laenge: k.bestell, farbe: k.farbe, farbname: k.farbname, zahl: 0 }); stueck.get(key).zahl++; }
  const reihenfolge = Object.keys(KABELARTEN);
  return {
    art, vorschlagArt, einst, kabel, ports, trassen, offen, netz: n, redundant: einst.redundant,
    bestellung: [...stueck.values()].sort((a, b) => reihenfolge.indexOf(a.art) - reihenfolge.indexOf(b.art) || a.typ.localeCompare(b.typ) || a.laenge - b.laenge),
    summe: { zahl: kabel.length, meter: kabel.reduce((a, k) => a + k.bestell, 0), daten: kabel.filter(k => k.gruppe === 'daten').length, strom: kabel.filter(k => k.gruppe === 'strom').length },
  };
}, 3);
export const kabelplan = (p, raum) => gemerkt(raum, p.schraenke, p.geraete, p.annahmen, p);

/** Füllung je Rinne: größte Summe d² an einer Stelle, verglichen mit 70 % des Nutzquerschnitts */
export function fuellung(kabel, kanaele) {
  const je = new Map();
  for (const k of kabel) for (const t of k.teile) {
    if (!je.has(t.kanal)) je.set(t.kanal, []);
    je.get(t.kanal).push({ von: t.von, bis: t.bis, q: k.d ** 2 });
  }
  return [...je].map(([id, l]) => {
    const c = kanaele.get(id);
    const punkte = l.flatMap(x => [[x.von, x.q, 1], [x.bis, -x.q, -1]]).sort((a, b) => a[0] - b[0] || b[1] - a[1]);
    let [summe, zahl, belegt, viele] = [0, 0, 0, 0];
    for (const [, q, z] of punkte) { summe += q; zahl += z; if (summe > belegt) belegt = summe; viele = Math.max(viele, zahl); }
    const grenze = TRASSE_VOLL * c.nutz;
    return { kanal: id, name: c.name, art: c.art, breite: c.breite, hoehe: c.hoehe, nutz: c.nutz, grenze, belegt: Math.round(belegt), anteil: belegt / grenze, kabel: viele };
  }).sort((a, b) => b.anteil - a.anteil);
}

const zelle = x => { const t = String(x ?? ''); const s = /^[=+\-@\t]/.test(t) ? `'${t}` : t; return /[;"\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s; };
const zahlDe = x => x.toLocaleString('de-DE', { maximumFractionDigits: 2, useGrouping: false });
/** Kabelliste als CSV (Semikolon, Komma als Dezimalzeichen, mit Kennung für Excel) */
export function kabelCsv(plan, nur = null) {
  const kopf = ['Nummer', 'Art', 'Typ', 'Von Schrank', 'Von HE', 'Von Gerät', 'Von Anschluss', 'Nach Schrank', 'Nach HE', 'Nach Gerät', 'Nach Anschluss', 'Weg in m', 'Länge in m', 'Farbe', 'Verlegung', 'Beschriftung'];
  const zeilen = (nur || plan.kabel).map(k => [k.nr, KABELARTEN[k.art].name, k.typ, k.von.rack, k.von.he, k.von.geraet, k.von.port, k.nach.rack, k.nach.he, k.nach.geraet, k.nach.port, zahlDe(Math.round(k.meter * 100) / 100), zahlDe(k.bestell), k.farbname, k.weg, `${k.nr} ${k.text}`]);
  return `﻿${[kopf, ...zeilen].map(z => z.map(zelle).join(';')).join('\r\n')}\r\n`;
}
