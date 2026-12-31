/* =====================================================================
   BIM-Modell eines Raums als IFC4 (ISO 16739-1:2018, STEP-Text nach ISO 10303-21)
   ---------------------------------------------------------------------
   raumIfc(p, raum, { datum }) → Text
   Aufbau: Projekt, Grundstück, Gebäude, Geschoss, Raum (IfcSpace). Darin je Schrank ein IfcFurniture, je Kühler ein IfcUnitaryEquipment,
   Säulen als IfcColumn, gesperrte Flächen und Übriges als IfcBuildingElementProxy. Gleiche Bauart = ein Typ mit Hersteller und Artikelnummer,
   Reihen sind Gruppen. Die Körper sind Hüllmaße: Quader in Breite, Tiefe und Höhe, vorn eine 20 mm starke Platte in anderer Farbe.
   Achsen und Nullpunkt wie im DXF: Ecke links vorn im Raum, x nach rechts, y nach hinten, z ab Rohboden, alles in mm.
   Kennungen (GlobalId) entstehen aus Projekt und Bauteil: Eine neue Ausgabe behält sie, das BIM-Programm erkennt alte Teile wieder.
   Ohne Preise, Kosten und Notizen. IT-Geräte stehen nur als Liste „Belegung“ am Schrank.
   ===================================================================== */
import { planbar } from '../../../werkzeug/bau/planbar.js';
import { kuehler } from '../../../werkzeug/bau/kuehldaten.js';
import { kuehlerDaten } from '../../../werkzeug/bau/auslegung.js';
import { TECHNIK } from '../../../werkzeug/bau/technik.js';
import { kuehlerPlanKw } from '../bruecke.js';
import { raumWerte, freieObjekte } from '../bruecke.js';
import { buchstabe } from '../modell.js';
import { formVon } from '../raumform.js';
import { raumPosten } from '../stueckliste.js';
import { schrankAnsicht } from './ansicht.js';
import { dinge } from './dinge.js';

const HERSTELLER = 'SCHÄFER IT-Systems';
const FRONT = 20;
const FARBEN = { schrank: '#2A2D30', front: '#6F767C', kuehler: '#3B87B5', kuehlerfront: '#BFD9E6', saeule: '#B9BEC2', sperre: '#E0A020', produkt: '#8A929A', raum: '#DDE7EC' };

/* ---------- Kennungen ---------- */
const ZEICHEN = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';
/** Vier 32-Bit-Zahlen aus einem Text (cyrb128): gleich bei jeder Ausgabe */
function streuen(text) {
  let [a, b, c, d] = [1779033703, 3144134277, 1013904242, 2773480762];
  for (let i = 0; i < text.length; i++) {
    const k = text.charCodeAt(i);
    a = b ^ Math.imul(a ^ k, 597399067);
    b = c ^ Math.imul(b ^ k, 2869860233);
    c = d ^ Math.imul(c ^ k, 951274213);
    d = a ^ Math.imul(d ^ k, 2716044179);
  }
  a = Math.imul(c ^ (a >>> 18), 597399067);
  b = Math.imul(d ^ (b >>> 22), 2869860233);
  c = Math.imul(a ^ (c >>> 17), 951274213);
  d = Math.imul(b ^ (d >>> 19), 2716044179);
  return [(a ^ b ^ c ^ d) >>> 0, (b ^ a) >>> 0, (c ^ a) >>> 0, (d ^ a) >>> 0];
}
/** 128 Bit als 22 Zeichen nach der IFC-Vorschrift (das erste Zeichen trägt nur 2 Bit) */
export function ifcKennung(text) {
  let n = 0n;
  for (const x of streuen(text)) n = (n << 32n) | BigInt(x);
  let aus = '';
  for (let i = 0; i < 22; i++) {
    aus = ZEICHEN[Number(n & 63n)] + aus;
    n >>= 6n;
  }
  return aus;
}

/* ---------- STEP-Text ---------- */
const txt = t => `'${String(t).replace(/\\/g, '\\\\').replace(/'/g, "''").replace(/[^\x20-\x7e]+/g, s => `\\X2\\${[...Array(s.length).keys()].map(i => s.charCodeAt(i).toString(16).toUpperCase().padStart(4, '0')).join('')}\\X0\\`)}'`;
const R = v => { const s = String(Math.round(v * 1e6) / 1e6); return /[.e]/.test(s) ? s.replace('e', 'E') : `${s}.`; };
const liste = l => `(${l.join(',')})`;

/* ---------- Angaben je Bauteil ---------- */
/** Verluste fest angeschlossener USV-Anlagen zählen nicht zur IT-Last, wie in kennzahlen.js */
export const itWatt = d => d.s.watt - d.b.plaetze.reduce((a, q) => { const t = TECHNIK[q.id]; return a + (t?.gruppe === 'strom' && !t.netzteile ? t.watt : 0); }, 0);
/** Hauptartikel eines Platzes: { sap, text } */
function artikelVon(posten, d) {
  const hier = o => (d.reihe ? o.platz === d.id : o.objekt === d.id);
  const eigene = posten.filter(x => !x.gemeinsam && x.orte.some(hier));
  if (d.art === 'schrank') return eigene.find(x => x.orte.some(o => hier(o) && o.schrank)) || null;
  if (d.art === 'kuehler') return eigene.find(x => /^SideCooler/.test(x.text)) || null;
  return eigene[0] || null;
}

export function raumIfc(p, raum, { datum = new Date() } = {}) {
  const zeilen = [];
  const e = (typ, ...w) => { zeilen.push(`#${zeilen.length + 1}=${typ}(${w.join(',')});`); return `#${zeilen.length}`; };
  const kennungen = new Map();
  const id = was => {
    // Dieselbe Kennung darf nur einmal vorkommen
    const n = (kennungen.get(was) || 0) + 1;
    kennungen.set(was, n);
    return `'${ifcKennung(`${p.id}|${raum.id}|${was}|${n}`)}'`;
  };
  const gemerkt = new Map();
  const einmal = (key, machen) => { if (!gemerkt.has(key)) gemerkt.set(key, machen()); return gemerkt.get(key); };
  const punkt = (...k) => e('IFCCARTESIANPOINT', liste(k.map(R)));
  const richtung = (...k) => einmal(`r${k.map(R)}`, () => e('IFCDIRECTION', liste(k.map(R))));
  const achsen = (x, y, z, dreh = 0) => {
    const w = dreh * Math.PI / 180;
    return e('IFCAXIS2PLACEMENT3D', punkt(x, y, z), richtung(0, 0, 1), richtung(Math.cos(w), Math.sin(w), 0));
  };
  const ort = (eltern, x = 0, y = 0, z = 0, dreh = 0) => e('IFCLOCALPLACEMENT', eltern, achsen(x, y, z, dreh));
  const X = x => x + raum.breite / 2;
  const Y = z => raum.tiefe / 2 - z;

  /* ---------- Einheiten und Kontext ---------- */
  const si = (art, vorsatz, name) => e('IFCSIUNIT', '*', `.${art}.`, vorsatz ? `.${vorsatz}.` : '$', `.${name}.`);
  const einheiten = e('IFCUNITASSIGNMENT', liste([si('LENGTHUNIT', 'MILLI', 'METRE'), si('AREAUNIT', '', 'SQUARE_METRE'), si('VOLUMEUNIT', '', 'CUBIC_METRE'), si('PLANEANGLEUNIT', '', 'RADIAN'), si('MASSUNIT', 'KILO', 'GRAM'), si('POWERUNIT', '', 'WATT'), si('TIMEUNIT', '', 'SECOND')]));
  const kontext = e('IFCGEOMETRICREPRESENTATIONCONTEXT', '$', "'Model'", '3', '1.E-05', achsen(0, 0, 0), '$');
  const koerper = e('IFCGEOMETRICREPRESENTATIONSUBCONTEXT', "'Body'", "'Model'", '*', '*', '*', '*', kontext, '$', '.MODEL_VIEW.', '$');
  const projekt = e('IFCPROJECT', id('projekt'), '$', txt(p.name || 'Planung'), '$', '$', '$', '$', liste([kontext]), einheiten);

  /* ---------- Bausteine ---------- */
  const stil = (hex, durchsichtig = 0) => einmal(`stil${hex}${durchsichtig}`, () => {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
    return e('IFCSURFACESTYLE', '$', '.BOTH.', liste([e('IFCSURFACESTYLESHADING', e('IFCCOLOURRGB', '$', R(r), R(g), R(b)), R(durchsichtig))]));
  });
  const faerben = (form, hex, durchsichtig) => e('IFCSTYLEDITEM', form, liste([stil(hex, durchsichtig)]), '$');
  /** Quader, Mitte der Grundfläche bei x, y; y zeigt nach hinten */
  const quader = (x, y, b, t, h, hex) => {
    const profil = e('IFCRECTANGLEPROFILEDEF', '.AREA.', '$', e('IFCAXIS2PLACEMENT2D', punkt(x, y), '$'), R(b), R(t));
    const k = e('IFCEXTRUDEDAREASOLID', profil, achsen(0, 0, 0), richtung(0, 0, 1), R(h));
    faerben(k, hex);
    return k;
  };
  const text = v => `IFCTEXT(${txt(v)})`;
  const label = v => `IFCLABEL(${txt(String(v).slice(0, 255))})`;
  const eigenschaft = (name, wert) => e('IFCPROPERTYSINGLEVALUE', txt(name), '$', wert, '$');
  const merkmale = (was, name, l) => (l.length ? e('IFCPROPERTYSET', id(`${was}|${name}`), '$', txt(name), '$', liste(l)) : null);
  const anhaengen = (was, teil, satz) => satz && e('IFCRELDEFINESBYPROPERTIES', id(`${was}|rel`), '$', '$', '$', liste([teil]), satz);

  /* ---------- Gebäude und Raum ---------- */
  const oGrund = ort('$');
  const grundstueck = e('IFCSITE', id('grundstueck'), '$', txt(p.ort || 'Grundstück'), '$', '$', oGrund, '$', '$', '.ELEMENT.', '$', '$', '$', '$', '$');
  const oGebaeude = ort(oGrund);
  const gebaeude = e('IFCBUILDING', id('gebaeude'), '$', "'Geb\\X2\\00E4\\X0\\ude'", '$', '$', oGebaeude, '$', '$', '.ELEMENT.', '$', '$', '$');
  const oGeschoss = ort(oGebaeude);
  const geschoss = e('IFCBUILDINGSTOREY', id('geschoss'), '$', "'Geschoss'", '$', '$', oGeschoss, '$', '$', '.ELEMENT.', '0.');
  const { schleifen, flaeche } = formVon(raum);
  const oRaum = ort(oGeschoss);
  const zug = s => { const l = s.map(([x, z]) => punkt(X(x), Y(z))); return e('IFCPOLYLINE', liste([...l, l[0]])); };
  const inhalt = s => s.reduce((a, [x, z], i) => { const [u, v] = s[(i + 1) % s.length]; return a + x * v - u * z; }, 0) / 2;
  const nachGroesse = [...schleifen].sort((a, b) => Math.abs(inhalt(b)) - Math.abs(inhalt(a)));
  // Umrisse laufen alle gleich herum, Löcher anders herum
  const aussen = nachGroesse.filter(s => Math.sign(inhalt(s)) === Math.sign(inhalt(nachGroesse[0])));
  const loecher = nachGroesse.filter(s => !aussen.includes(s));
  const raumKoerper = aussen.map((s, i) => {
    const profil = i || !loecher.length ? e('IFCARBITRARYCLOSEDPROFILEDEF', '.AREA.', '$', zug(s)) : e('IFCARBITRARYPROFILEDEFWITHVOIDS', '.AREA.', '$', zug(s), liste(loecher.map(zug)));
    const k = e('IFCEXTRUDEDAREASOLID', profil, achsen(0, 0, 0), richtung(0, 0, 1), R(raum.hoehe));
    faerben(k, FARBEN.raum, 0.85);
    return k;
  });
  const raumTeil = e('IFCSPACE', id('raum'), '$', txt(raum.name), '$', '$', oRaum, e('IFCPRODUCTDEFINITIONSHAPE', '$', '$', liste([e('IFCSHAPEREPRESENTATION', koerper, "'Body'", "'SweptSolid'", liste(raumKoerper))])), txt(raum.name), '.ELEMENT.', '.INTERNAL.', R(raum.doppelboden));
  const mengen = e('IFCELEMENTQUANTITY', id('raum|mengen'), '$', "'Qto_SpaceBaseQuantities'", '$', '$', liste([
    e('IFCQUANTITYLENGTH', "'Height'", '$', '$', R(raum.hoehe), '$'), ...(raum.doppelboden ? [e('IFCQUANTITYLENGTH', "'FinishFloorHeight'", '$', '$', R(raum.doppelboden), '$')] : []), e('IFCQUANTITYAREA', "'NetFloorArea'", '$', '$', R(flaeche), '$')]));
  anhaengen('raum|mengen', raumTeil, mengen);
  e('IFCRELAGGREGATES', id('projekt|teile'), '$', '$', '$', projekt, liste([grundstueck]));
  e('IFCRELAGGREGATES', id('grundstueck|teile'), '$', '$', '$', grundstueck, liste([gebaeude]));
  e('IFCRELAGGREGATES', id('gebaeude|teile'), '$', '$', '$', gebaeude, liste([geschoss]));
  e('IFCRELAGGREGATES', id('geschoss|teile'), '$', '$', '$', geschoss, liste([raumTeil]));

  /* ---------- Schränke, Kühler und alles Übrige ---------- */
  const KLASSE = {
    schrank: ['IFCFURNITURE', 'IFCFURNITURETYPE', '.USERDEFINED.', 'IT-Rack'], kuehler: ['IFCUNITARYEQUIPMENT', 'IFCUNITARYEQUIPMENTTYPE', '.AIRCONDITIONINGUNIT.', 'SideCooler'], umluft: ['IFCUNITARYEQUIPMENT', 'IFCUNITARYEQUIPMENTTYPE', '.AIRCONDITIONINGUNIT.', 'Umluftgerät'],
    saeule: ['IFCCOLUMN', 'IFCCOLUMNTYPE', '.COLUMN.', 'Säule'], sperre: ['IFCBUILDINGELEMENTPROXY', 'IFCBUILDINGELEMENTPROXYTYPE', '.PROVISIONFORSPACE.', 'Gesperrte Fläche'], produkt: ['IFCBUILDINGELEMENTPROXY', 'IFCBUILDINGELEMENTPROXYTYPE', '.NOTDEFINED.', 'Technik'],
  };
  const posten = raumPosten(p, raum);
  const w = raumWerte(p, raum);
  const frei = new Map(freieObjekte(p, raum).map(o => [o.objekt.id, o]));
  const typen = new Map();
  const reihen = new Map();
  const teile = [];
  for (const d of dinge(p, raum)) {
    const [klasse, typKlasse, vorgabe, art] = KLASSE[d.art];
    const artikel = artikelVon(posten, d);
    const produktName = d.produkt ? planbar(d.produkt)?.name || '' : '';
    const key = JSON.stringify([d.art, d.schrank?.id || d.produkt || d.name, d.breite, d.tiefe, d.hoehe, artikel?.key || '']);
    if (!typen.has(key)) {
      const kennung = `typ|${d.art}|${d.schrank?.id || d.produkt || d.name}|${d.breite}|${d.tiefe}|${d.hoehe}`;
      const mitFront = ['schrank', 'kuehler', 'umluft', 'produkt'].includes(d.art) && d.tiefe > 3 * FRONT;
      const farbe = d.art === 'umluft' ? 'kuehler' : d.art;
      const formen = mitFront
        ? [quader(0, FRONT / 2, d.breite, d.tiefe - FRONT, d.hoehe, FARBEN[farbe]), quader(0, (FRONT - d.tiefe) / 2, d.breite, FRONT, d.hoehe, FARBEN[farbe === 'kuehler' ? 'kuehlerfront' : 'front'])]
        : [quader(0, 0, d.breite, d.tiefe, d.hoehe, FARBEN[farbe])];
      const karte = e('IFCREPRESENTATIONMAP', achsen(0, 0, 0), e('IFCSHAPEREPRESENTATION', koerper, "'Body'", "'SweptSolid'", liste(formen)));
      const unser = ['schrank', 'kuehler', 'produkt'].includes(d.art);
      const saetze = [
        unser && merkmale(kennung, 'Pset_ManufacturerTypeInformation', [
          ...(artikel?.sap ? [eigenschaft('ArticleNumber', `IFCIDENTIFIER(${txt(artikel.sap)})`)] : []),
          ...(artikel?.text || produktName ? [eigenschaft('ModelLabel', label(artikel?.text || produktName))] : []),
          eigenschaft('Manufacturer', label(HERSTELLER)),
        ]),
      ].filter(Boolean);
      const teil = e(typKlasse, id(kennung), '$', txt(d.name), '$', '$', saetze.length ? liste(saetze) : '$', liste([karte]), '$', txt(art), ...(typKlasse === 'IFCFURNITURETYPE' ? ['.FACTORY.'] : []), vorgabe);
      typen.set(key, { teil, karte, stuecke: [], kennung });
    }
    const typ = typen.get(key);
    const karteHier = e('IFCMAPPEDITEM', typ.karte, einmal('unveraendert', () => e('IFCCARTESIANTRANSFORMATIONOPERATOR3D', '$', '$', punkt(0, 0, 0), '1.', '$')));
    const form = e('IFCPRODUCTDEFINITIONSHAPE', '$', '$', liste([e('IFCSHAPEREPRESENTATION', koerper, "'Body'", "'MappedRepresentation'", liste([karteHier]))]));
    const teil = e(klasse, id(`teil|${d.id}`), '$', txt([d.nr, d.name].filter(Boolean).join(' ')), '$', txt(art), ort(oRaum, X(d.x), Y(d.z), d.y, d.dreh), form, d.nr ? txt(d.nr) : '$', vorgabe);
    teile.push(teil);
    typ.stuecke.push(teil);
    if (d.reihe) reihen.set(d.reihe, [...(reihen.get(d.reihe) || []), teil]);

    /* Angaben: dieselben Zahlen wie im Planer */
    const l = [];
    const mass = (name, v) => l.push(eigenschaft(name, `IFCPOSITIVELENGTHMEASURE(${R(v)})`));
    const watt = (name, v) => l.push(eigenschaft(name, `IFCPOWERMEASURE(${R(v)})`));
    const kilo = (name, v) => l.push(eigenschaft(name, `IFCMASSMEASURE(${R(v)})`));
    const zahl = (name, v) => l.push(eigenschaft(name, `IFCCOUNTMEASURE(${Math.round(v)})`));
    mass('Breite', d.breite);
    mass('Tiefe', d.tiefe);
    mass('Höhe', d.hoehe);
    if (d.daten) {
      const s = d.daten;
      const einheit = s.eintrag.weite === 21 ? 'OpenU' : 'Höheneinheiten';
      watt('IT-Last', itWatt(s));
      watt('Wärme samt USV', s.s.watt);
      kilo('Gewicht der Geräte', s.s.kg);
      if (s.leergewicht) kilo('Leergewicht', s.leergewicht);
      if (s.traglast) kilo('Traglast', s.traglast);
      if (s.felder.length) {
        zahl(einheit, s.felder.reduce((a, b) => a + b, 0));
        zahl(`${einheit} frei`, s.frei);
        zahl('Geräte', s.s.geraete);
        const geraete = schrankAnsicht(p, d.schrank, 'vorn').geraete.filter(g => !g.auto);
        if (geraete.length) l.push(e('IFCPROPERTYLISTVALUE', "'Belegung'", '$', liste(geraete.map(g => text(`${g.ort}: ${g.name}`))), '$'));
      }
    }
    if (d.art === 'kuehler') {
      const k = kuehler(d.produkt, { hoehe: w.hoehe, tiefe: w.tiefe });
      watt('Kühlleistung bei 38 °C Rückluft', kuehlerDaten(w).kwPlan * 1000);
      if (Number.isFinite(k?.gewicht)) kilo('Leergewicht', k.gewicht);
    }
    if (d.art === 'umluft') watt('Kühlleistung', d.kw * 1000);
    if (d.art === 'produkt') {
      const kw = kuehlerPlanKw(frei.get(d.id));
      if (kw) watt('Kühlleistung bei 38 °C Rückluft', kw * 1000);
    }
    anhaengen(`teil|${d.id}`, teil, merkmale(`teil|${d.id}`, 'SCHAEFER_Technik', l));
  }
  for (const t of typen.values()) e('IFCRELDEFINESBYTYPE', id(`${t.kennung}|rel`), '$', '$', '$', liste(t.stuecke), t.teil);
  if (teile.length) e('IFCRELCONTAINEDINSPATIALSTRUCTURE', id('raum|inhalt'), '$', '$', '$', liste(teile), raumTeil);
  for (const [reihe, l] of reihen) {
    const name = `Reihe ${buchstabe(raum.reihen.indexOf(reihe))}`;
    e('IFCRELASSIGNSTOGROUP', id(`reihe|${reihe.id}|rel`), '$', '$', '$', liste(l), '$', e('IFCGROUP', id(`reihe|${reihe.id}`), '$', txt(name), '$', "'Reihe'"));
  }
  const zeit = datum.toISOString().slice(0, 19);
  return `ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('ViewDefinition [ReferenceView_V1.2]'),'2;1');\nFILE_NAME(${txt(`${p.name || 'Planung'} ${raum.name}.ifc`)},'${zeit}',(''),(${txt(HERSTELLER)}),'SCHAEFER IT-Planer','SCHAEFER IT-Planer','');\nFILE_SCHEMA(('IFC4'));\nENDSEC;\nDATA;\n${zeilen.join('\n')}\nENDSEC;\nEND-ISO-10303-21;\n`;
}
