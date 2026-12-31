/* =====================================================================
   Der ganze Raum als STEP AP214: echte Volumenkörper aus werkzeug/bau/cad.js, geordnet nach Schränken
   ---------------------------------------------------------------------
   stepVorbereiten(p, raum, { klein })  → { bau, koerper: Namen der Zukaufteile für stepLaden(), gruppen: Baugruppe je Teil }
   stepSchreiben(raum, vorbereitet, { klein })  → Text. klein: mit Schrauben, Geräten und Kabeln. Vorher stepLaden(koerper, holen)
   Achsen wie DXF und IFC: mm, Nullpunkt Ecke links vorn auf dem Rohboden, X nach rechts, Y nach hinten, Z nach oben.
   Aufbau der Datei: Raum → „A01 Serverrack“ → Teile. stepDatei() liefert alle Teile auf einer Ebene; ordnen() hängt sie unter je eine
   Baugruppe. Die Lage bleibt in Raumkoordinaten, gleiche Teile stehen weiter nur einmal in der Datei.
   ===================================================================== */
import { stepDatei } from '../../../werkzeug/bau/cad.js';
import { anwenden, lageVon, richtung } from '../../../werkzeug/bau/kern.js';
import { raumModell } from '../bau.js';
import { dinge, dingName, dingSuche } from './dinge.js';

const EINS = { o: [0, 0, 0], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
const verketten = (m, l) => ({ o: anwenden(m, l.o), x: richtung(m, l.x), y: richtung(m, l.y), z: richtung(m, l.z) });
/** Dieselbe Auswahl wie in stepDatei() */
const kommtHinein = (t, klein) => (t.prismen.length || t.cad) && (klein || !t.still);

/** Name eines Bereichs, der zu keinem Schrank gehört */
function bereichName(pfad) {
  const [, bereich, teil] = pfad;
  if (!bereich) return 'Raum';
  if (bereich.name === 'Raum') return teil?.name.startsWith('Doppelboden') ? 'Doppelboden' : 'Raum';
  return teil?.name || bereich.name;
}

export function stepVorbereiten(p, raum, { klein = false } = {}) {
  const bau = raumModell(p, raum, {});
  const finde = dingSuche(dinge(p, raum));
  const koerper = new Set();
  const gruppen = [];
  // Reihenfolge wie jedesTeil(): erst die Teile, dann die Kinder
  const geh = (g, m0, pfad, ding) => {
    const m = verketten(m0, lageVon(g));
    const weg = [...pfad, g];
    // Bausteine (muster) stehen auf dem Nullpunkt ihres Schranks, freie Objekte auf ihrem eigenen
    if (!ding && weg[1]?.name !== 'Raum' && (g.muster || pfad.at(-1)?.name === 'Freie Objekte')) ding = finde(m.o[0], m.o[2]);
    const name = ding ? dingName(ding) : bereichName(weg);
    for (const t of g.teile) {
      if (!kommtHinein(t, klein)) continue;
      gruppen.push(name);
      if (t.cad) koerper.add(t.cad.id);
    }
    for (const k of g.kinder) geh(k, m, weg, ding);
  };
  geh(bau.wurzel, EINS, [], null);
  return { bau, koerper, gruppen };
}

/** Teile unter Baugruppen hängen. Passt der Aufbau der Datei nicht (cad.js geändert), bleibt sie, wie sie ist: auch das ist gültiges STEP */
export function ordnen(text, gruppen) {
  const start = text.indexOf('\nDATA;\n') + 7;
  const ende = text.lastIndexOf('\nENDSEC;');
  const zeilen = text.slice(start, ende).split('\n');
  const orte = [];
  zeilen.forEach((q, i) => { if (q.includes('=NEXT_ASSEMBLY_USAGE_OCCURRENCE(')) orte.push(i); });
  if (!gruppen.length || orte.length !== gruppen.length) return text;
  // Je Teil fünf Zeilen: Vorkommen, Form, Umrechnung, Beziehung, Zuordnung
  const teile = orte.map((ort, i) => ({
    ort,
    gruppe: gruppen[i],
    nauo: zeilen[ort].match(/^(#\d+=NEXT_ASSEMBLY_USAGE_OCCURRENCE\('\d+','.*','',)#(\d+)(,#\d+,\$\);)$/),
    achse: zeilen[ort + 2]?.match(/^#\d+=ITEM_DEFINED_TRANSFORMATION\('','',#(\d+),#(\d+)\);$/),
    form: zeilen[ort + 3]?.match(/^(#\d+=\(REPRESENTATION_RELATIONSHIP\('','',#\d+,)#(\d+)(\).*)$/),
  }));
  if (teile.some(t => !t.nauo || !t.achse || !t.form)) return text;
  const [haupt, wurzel, ursprung] = [teile[0].nauo[2], teile[0].form[2], teile[0].achse[1]];
  const wurzelZeile = zeilen.findIndex(q => q.startsWith(`#${wurzel}=SHAPE_REPRESENTATION(`));
  const kontext = zeilen[wurzelZeile]?.match(/,#(\d+)\);$/)?.[1];
  const finde = art => zeilen.find(q => q.includes(`=${art}(`))?.match(/^#(\d+)=/)[1];
  const [pk, dk] = [finde('PRODUCT_CONTEXT'), finde('PRODUCT_DEFINITION_CONTEXT')];
  if (!kontext || !pk || !dk) return text;
  let nr = zeilen.reduce((n, q) => Math.max(n, Number(q.slice(1, q.indexOf('='))) || 0), 0);
  const neu = [];
  const e = t => { neu.push(`#${++nr}=${t};`); return nr; };
  const txt = s => String(s).replace(/'/g, "''").replace(/[^\x20-\x7e]/g, c => `\\X2\\${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}\\X0\\`);
  const nach = new Map();
  for (const t of teile) {
    if (!nach.has(t.gruppe)) nach.set(t.gruppe, []);
    nach.get(t.gruppe).push(t);
  }
  const lagen = [];
  let zaehler = teile.length;
  for (const [name, l] of nach) {
    const produkt = e(`PRODUCT('${txt(name)}','${txt(name)}','',(#${pk}))`);
    const fassung = e(`PRODUCT_DEFINITION_FORMATION('','',#${produkt})`);
    const def = e(`PRODUCT_DEFINITION('design','',#${fassung},#${dk})`);
    const form = e(`PRODUCT_DEFINITION_SHAPE('','',#${def})`);
    const rep = e(`SHAPE_REPRESENTATION('',(#${ursprung},${l.map(t => `#${t.achse[2]}`).join(',')}),#${kontext})`);
    e(`SHAPE_DEFINITION_REPRESENTATION(#${form},#${rep})`);
    for (const t of l) {
      zeilen[t.ort] = `${t.nauo[1]}#${def}${t.nauo[3]}`;
      zeilen[t.ort + 3] = `${t.form[1]}#${rep}${t.form[3]}`;
    }
    // Baugruppe unverschoben in den Raum setzen, jede mit eigener Achse
    const [o, zAchse, xAchse] = [e("CARTESIAN_POINT('',(0.,0.,0.))"), e("DIRECTION('',(0.,0.,1.))"), e("DIRECTION('',(1.,0.,0.))")];
    const ort = e(`AXIS2_PLACEMENT_3D('',#${o},#${zAchse},#${xAchse})`);
    lagen.push(ort);
    const vorkommen = e(`NEXT_ASSEMBLY_USAGE_OCCURRENCE('${++zaehler}','${txt(name)}','',#${haupt},#${def},$)`);
    const vorkommenForm = e(`PRODUCT_DEFINITION_SHAPE('','',#${vorkommen})`);
    const umrechnung = e(`ITEM_DEFINED_TRANSFORMATION('','',#${ursprung},#${ort})`);
    const beziehung = e(`(REPRESENTATION_RELATIONSHIP('','',#${rep},#${wurzel})REPRESENTATION_RELATIONSHIP_WITH_TRANSFORMATION(#${umrechnung})SHAPE_REPRESENTATION_RELATIONSHIP())`);
    e(`CONTEXT_DEPENDENT_SHAPE_REPRESENTATION(#${beziehung},#${vorkommenForm})`);
  }
  zeilen[wurzelZeile] = `#${wurzel}=SHAPE_REPRESENTATION('',(#${ursprung},${lagen.map(q => `#${q}`).join(',')}),#${kontext});`;
  return text.slice(0, start) + zeilen.join('\n') + '\n' + neu.join('\n') + text.slice(ende);
}

export function stepSchreiben(raum, { bau, gruppen }, { klein = false } = {}) {
  // y nach oben → Z nach oben, Raummitte → Ecke links vorn
  const wurzel = { name: 'CAD', pos: [raum.breite / 2, raum.tiefe / 2, 0], dreh: [90, 0, 0], teile: [], kinder: [bau.wurzel] };
  return ordnen(stepDatei({ name: bau.name, wurzel }, { titel: raum.name || 'Raum', klein }), gruppen);
}
