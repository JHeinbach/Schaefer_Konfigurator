/* =====================================================================
   Stückliste: alle SCHÄFER-Artikel eines Projekts mit Menge und Herkunft, dazu alles, was der Kunde selbst stellt
   ---------------------------------------------------------------------
   Artikelnummern stehen nur in den Produkten (produkte/<id>/produkt.json). Diese Datei fragt dafür die Engine und zählt.
   Racks: je Platz die Stückliste des Schranks. Raum: Regeln aus werkzeug/bau/raumplan.js, Artikel aus „serverraum“ und „einhausung“.
   Artikel in Verpackungseinheiten (Blindblenden, Kabeleinführblenden) und Seitenwände (Paar) werden je Raum gesammelt und erst dann aufgerundet.

   raumPosten(p, raum)   → [Posten]
     Posten = { key, sap, text, menge, einheit, gruppe, raum, orte: [Ort], hinweis, gemeinsam, ausgleich }
     Ort    = { raum, reihe?, platz?, objekt?, schrank?, stueck }
     key    = Artikelnummer, ohne Nummer „–“ und Text. sap ist leer, wenn die Produkte keine Nummer kennen
   stueckliste(p)        → { posten, bauseits, raeume, ohneNummer, alternativen: Map Raum → Raum, den er ersetzt }  (nur Räume im Angebot)
   gliedern(p, posten, nach) → [{ id, titel, unter, zeilen: [Zeile] }]   nach: 'raum' | 'reihe' | 'schrank' | 'gruppe' | 'artikel'
     Zeile  = { id, key, sap, text, menge, einheit, gruppe, orte, hinweis, gemeinsam, posten }
   ortText(p, orte)      „A01 bis A04, B02“
   luecken(p)            Was zum Bestellen noch fehlt: [{ id, art, titel, text, quelle, ziel, vorschlag: { titel, positionen } | null }]
   ===================================================================== */
import { abgeleitet, breiteVon, gaenge, inFlucht, istRack, lesenRaum, massVon, masseReihe, pduReihe, seiteFrei, zusatzGeraete } from '../../werkzeug/bau/raumplan.js';
import { einspeisung, kuehlerDaten, zutritt } from '../../werkzeug/bau/auslegung.js';
import { schubladeHe } from '../../werkzeug/bau/belegung.js';
import { PDU_ARTEN } from '../../werkzeug/bau/pdu-arten.js';
import { planbar } from '../../werkzeug/bau/planbar.js';
import { freieObjekte, raumWerte } from './bruecke.js';
import { bewertung, fertig, produkt, wertName } from './produkte.js';
import { formVon } from './raumform.js';
import { merken, merkenLetztes } from './merken.js';
import { platzName, raumVon, schrankVon } from './modell.js';
import { techVon } from './technik.js';

/* ---------- Produktgruppen ---------- */
export const GRUPPEN = [
  ['rack', 'Racks und Einbauten'],
  ['strom', 'Stromverteilung'],
  ['kabel', 'Kabelführung'],
  ['gang', 'Einhausung'],
  ['kuehl', 'Kühlung'],
  ['sicher', 'Überwachung und Sicherheit'],
  ['loesung', 'Komplettlösungen'],
  ['frei', 'Weitere Positionen'],
  ['leistung', 'Dienstleistungen'],
];
export const gruppenName = id => GRUPPEN.find(([g]) => g === id)?.[1] || 'Weitere Positionen';
const GRUPPEN_RANG = Object.fromEntries(GRUPPEN.map(([id], i) => [id, i]));
/** Positionskennungen der Produkte, die nicht zur Gruppe ihres Produkts gehören */
const NACH_POSITION = [
  ['strom', /^(pdu|powershelf|bbu|usv)/],
  ['kabel', /^(kabelrinne|kabelmanager|systemtraeger|rangier|buerste|traeger|trasse|stromtrasse|auslass|tkabel)/],
  ['kuehl', /^(dlc|back|manifold|kws|wasser$|aussen|austritt)/],
  ['sicher', /^(griffe|brand|rms|monitoring)/],
];
const NACH_PRODUKT = {
  'e-lock': 'sicher', 'monitoring-rms': 'sicher', titanus: 'sicher', 'iflex-pdu': 'strom', 'xflex-pdu': 'strom', 'easynet-pdu': 'strom', filterluefter: 'kuehl', 'is1-sockelgestell': 'rack', 'zubehoer-19-zoll': 'rack',
};
const NACH_ART = { schrank: 'rack', wand: 'rack', loesung: 'loesung', kuehlung: 'kuehl', wasser: 'kuehl', einhausung: 'gang', zubehoer: 'frei' };
function gruppeVon(id, pos, haupt) {
  const grund = NACH_PRODUKT[id] || NACH_ART[planbar(id)?.gruppe] || 'frei';
  if (haupt) return grund;
  return NACH_POSITION.find(([, r]) => r.test(pos))?.[0] || (grund === 'loesung' ? 'rack' : grund);
}
/** Gruppe einer freien Position: gewählter Name, sonst nach dem Wortlaut */
export function gruppeFrei(x) {
  const g = GRUPPEN.find(([id, name]) => id === x.gruppe || name === x.gruppe);
  if (g) return g[0];
  return /montage|aufbau|liefer|transport|fracht|inbetrieb|einweis|planung|wartung|service|abnahme|reinigung|dienstleist|lasttest/i.test(`${x.gruppe} ${x.name}`) ? 'leistung' : 'frei';
}

/* ---------- Bausteine ---------- */
const mm = n => Number(n).toLocaleString('de-DE');
const schluessel = (sap, text) => sap || `–${text}`;
/** Bezeichnung für ein Angebot: Tausenderpunkte in Maßen, Vermerke in Klammern als Hinweis */
function wortlaut(text) {
  const vermerk = /\s*\((Nummer nach Systematik[^)]*)\)$/.exec(text);
  const kern = (vermerk ? text.slice(0, vermerk.index) : text).replace(/, ohne$/, ', ohne Seitenwände').replace(/^(e-lock Griff), \1/, '$1');
  return { text: kern.replace(/(?<![\d.,])(\d)(\d{3})(?= (?:×|mm))/g, '$1.$2'), hinweis: vermerk ? vermerk[1] : '' };
}
function neuerPosten(o, ort) {
  const { text, hinweis } = wortlaut(o.text);
  return { sap: '', einheit: 'Stück', gemeinsam: false, ausgleich: 0, raum: ort.raum, orte: [{ ...ort, stueck: o.menge }], ...o, text, hinweis: o.hinweis || hinweis, key: schluessel(o.sap, text) };
}
/** Steckdosenleiste mit Einspeisung und Steckdosen: „Smart“ allein sagt nicht, welche gemeint ist */
function pduText(sap, text) {
  const a = PDU_ARTEN[sap];
  if (!a) return text;
  const dosen = [['C13', a.c13], ['C19', a.c19], ['Schutzkontakt', a.schuko]].filter(([, n]) => n).map(([name, n]) => `${n} × ${name}`);
  return [text, einspeisung(sap).name, ...dosen].join(', ');
}
/** Die eine Zeile einer Position aus der Stückliste eines Produkts, sonst null */
const artikel = (id, werte, pos) => bewertung(id, werte).bom.lines.find(x => x.pos === pos && !x.missing) || null;
/** Hat die Engine einen Wert geändert, passt der Artikel nicht zum Wunsch: Merkmal, das abweicht, sonst null */
function abweichung(id, werte, nur) {
  const ist = fertig(id, werte);
  return nur.find(k => werte[k] !== undefined && ist[k] !== undefined && String(ist[k]) !== String(werte[k])) || null;
}

/** SCHÄFER-Einbauten: Merkmal des Produkts, Wert für eine Bestelleinheit, Stück je Bestelleinheit */
const EINBAUTEN = {
  xr: ['rangier', 1, 1],
  xb: ['buerstenblenden', 2, 2],
  xa: ['auszugboeden', 1, 1],
  xf: ['fachboeden', 1, 1],
  xs: ['schublade', '1', 1],
  xl: ['leuchte', 'ja', 1],
  xt: ['brand', '1', 1],
  xm: ['monitoring', 'ja', 1],
  x0: ['blenden', 10, 10],
};
/** Merkmale, die beim Schrank ausgeschaltet werden, weil sie einzeln gezählt werden */
const OHNE_EINBAUTEN = { rangier: 0, buerstenblenden: 0, auszugboeden: 0, fachboeden: 0, schublade: 'ohne', leuchte: 'nein', brand: 'ohne', monitoring: 'nein', blenden: 0 };
const EINBAU_NAME = { xr: 'Rangierpanel 1 HE', xb: 'Kabeleinführblende SnapIn (VE 2)', xa: 'Fachboden Vollauszug', xf: 'Fachboden fest 1 HE', xs: 'Dokumentenschublade 1 HE', xl: 'Innenleuchte LED', xt: 'TITANUS RACK·SENS 1 HE', xm: 'iQdata RMS 842+', x0: 'Blindblende SnapIn 1 HE (VE 10)' };
/** Diese Einbauten sind für jeden 19-Zoll-Schrank gleich; ein Fachboden richtet sich nach dem Abstand der Ebenen */
const FUER_ALLE = ['xr', 'xb', 'xs', 'xl', 'xt', 'xm', 'x0'];

/** Artikel eines Einbaus: aus dem eigenen Produkt, sonst aus dem IS-1 (gleiches 19-Zoll-Zubehör) */
function einbauArtikel(id, basis, kennung) {
  const [merkmal, fest] = EINBAUTEN[kennung];
  // Die Schublade gibt es je nach Farbe und Tiefe mit 1 oder 2 HE
  const wert = kennung === 'xs' ? String(schubladeHe(basis)) : fest;
  const suche = (von, werte) => {
    if (!produkt(von).characteristics.some(c => c.id === merkmal)) return null;
    const vorher = new Set(bewertung(von, werte).bom.lines.map(x => x.pos));
    return bewertung(von, { ...werte, [merkmal]: wert }).bom.lines.find(x => !vorher.has(x.pos) && !x.missing) || null;
  };
  const eigen = suche(id, basis);
  if (eigen) return { ...eigen, hinweis: '' };
  if (id !== 'is1-rack' && FUER_ALLE.includes(kennung)) {
    const fremd = suche('is1-rack', { ...OHNE_EINBAUTEN, seiten: 'nein', farbe: basis.farbe || '7035' });
    if (fremd) return { ...fremd, hinweis: '' };
  }
  return { pos: merkmal, sap: '', text: EINBAU_NAME[kennung], hinweis: 'Für diesen Schrank ist keine Artikelnummer hinterlegt.' };
}

/** Seitenwände IP20 (Paar) zum Anreihen, IS-1. Rack-Katalog S. 26: 510, Höhe in 100 mm, Tiefe vierstellig; RAL 9005 = Nummer + 50 */
const SEITENWAENDE = { 1200: [600, 800, 900, 1000], 1600: [600, 800], 1800: [600, 800, 900, 1000, 1200], 2000: [600, 800, 900, 1000, 1200, 1400], 2200: [800, 900, 1000, 1200] };
export function seitenwandNummer(hoehe, tiefe, farbe) {
  if (!SEITENWAENDE[hoehe]?.includes(Number(tiefe)) || !['7035', '9005'].includes(String(farbe))) return '';
  return String(Number(`510${Number(hoehe) / 100}${String(tiefe).padStart(4, '0')}`) + (String(farbe) === '9005' ? 50 : 0));
}

/* ---------- Ein Schrank ---------- */
const EINBAUHINWEIS = new Set(['rangierraum']);
/** Alle Artikel eines Schranks. reihe: null = steht frei, sonst { frei: Zahl der freien Seiten } */
function schrankPosten(schrank, d, ort, reihe) {
  const id = schrank.produkt;
  const aus = [];
  const fest = d.eintrag.ohne(d.v);
  const eigene = fertig(id, schrank.werte);
  const basis = { ...d.v, ...OHNE_EINBAUTEN };
  // Bei Komplettlösungen gehören Brandfrüherkennung und Überwachung zum Gerät und werden dort gewählt
  if (fest.xt && eigene.brand !== undefined) basis.brand = eigene.brand;
  if (fest.xm && eigene.monitoring !== undefined) basis.monitoring = eigene.monitoring;
  if (reihe) {
    if (basis.trasse !== undefined) basis.trasse = 'ohne';
    if (basis.seiten !== undefined && !(reihe.frei === 2 && eigene.seiten === 'ja')) basis.seiten = 'nein';
  }
  const e = bewertung(id, basis);
  const pduart = String(d.v.pduart ?? '');
  // Einbauhinweise stehen als Zeile ohne Nummer in den Produkten. Sie sind kein Artikel und gehören zum Schrank
  const einbau = e.bom.lines.filter(x => EINBAUHINWEIS.has(x.pos)).map(x => `${x.text}.`).join(' ');
  for (const x of e.bom.lines) {
    // Steuergeräte bedienen mehrere Schränke: sie zählen je Raum (steuerPosten)
    if (EINBAUHINWEIS.has(x.pos) || x.pos.startsWith('steuer-')) continue;
    const p = { sap: x.sap, text: x.text, menge: x.qty, gruppe: gruppeVon(id, x.pos, x.role === 'main'), ...(x.role === 'main' && einbau ? { hinweis: einbau } : {}), ...(e.values.steuer === 'da' ? { steuerDa: true } : {}) };
    // PDU mit einer Nummer, die der Schrank nicht zur Wahl anbietet: der Planer hat sie nach der Last gewählt
    if (x.pos === 'pdu' && PDU_ARTEN[pduart] && String(e.values.pduart) !== pduart) Object.assign(p, { sap: pduart, text: `iFlex Rack PDU ${wertName('serverraum', 'pduart', pduReihe(pduart))}` });
    p.text = pduText(p.sap, p.text);
    aus.push(neuerPosten(p, ort));
  }
  const seitenIst = e.values.seiten;
  if (reihe && reihe.frei && seitenIst === 'nein') {
    if (id === 'is1-rack') {
      const { hoehe, tiefe, farbe } = e.values;
      const sap = seitenwandNummer(hoehe, tiefe, farbe);
      aus.push(neuerPosten({ sap, text: `Seitenwände IP20, Paar, ${mm(hoehe)} × ${mm(tiefe)} mm, ${wertName(id, 'farbe', farbe)}`, menge: reihe.frei, einheit: 'Paar', gruppe: 'rack', ausgleich: 2 }, ort));
    } else aus.push(neuerPosten({ text: `Seitenwand für ${planbar(id).name}`, menge: reihe.frei, gruppe: 'rack' }, ort));
  }
  // Einbauten nach der wirklichen Belegung zählen. Was nicht hineinpasst, meldet die Prüfung; bestellt werden muss es trotzdem
  for (const [kennung, [, , ve]] of Object.entries(EINBAUTEN)) {
    if (fest[kennung]) continue;
    const n = d.b.plaetze.filter(q => q.id === kennung).length + (kennung === 'x0' ? 0 : (d.b.kein || []).filter(q => q === kennung).length);
    if (!n) continue;
    const a = einbauArtikel(id, basis, kennung);
    aus.push(neuerPosten({ sap: a.sap, text: a.text, menge: n, einheit: ve > 1 ? 'VE' : 'Stück', gruppe: gruppeVon(id, a.pos, false), hinweis: a.hinweis, ausgleich: ve > 1 ? ve : 0 }, ort));
  }
  return aus;
}

/** Ein Produkt ohne Bestückung, z. B. ein Kaltwassersatz im Raum */
const produktPosten = (id, werte, ort) => bewertung(id, werte).bom.lines.map(x => neuerPosten({ sap: x.sap, text: x.text, menge: x.qty, gruppe: gruppeVon(id, x.pos, x.role === 'main') }, ort));

/** Sockelgestell im Doppelboden. Ohne passende Ausführung bleibt die Zeile ohne Nummer stehen */
function gestellPosten(raum, breite, tiefe, farbe, gruppe, ort, fuer) {
  const werte = { hoehe: String(raum.doppelboden), breite: String(breite), tiefe: String(tiefe), farbe: String(farbe), anzahl: 1 };
  const passt = !abweichung('is1-sockelgestell', werte, ['hoehe', 'breite', 'tiefe', 'farbe']);
  const x = passt ? artikel('is1-sockelgestell', werte, 'grund') : null;
  return neuerPosten({ sap: x?.sap || '', text: x?.text || `Sockelgestell H ${mm(raum.doppelboden)}, ${mm(breite)} × ${mm(tiefe)} mm, für ${fuer}`, menge: 1, gruppe }, ort);
}

/* ---------- Ein Raum ---------- */
const nurWerte = w => Object.fromEntries(Object.entries(w).filter(([, v]) => typeof v !== 'object'));
/** Mengenmerkmale des Produkts „serverraum“, alle auf null */
const KEINE = Object.fromEntries(['racks', 'haupt', 'neben', 'r6', 'r8', 'kuehler', 'enden', 'fugen', 'gaenge', 'dach6', 'dach8', 'dach3', 'traeger', 'trasse', 'pdu16', 'pdu32', 'fuehrung', 'blende', 'rangier', 'buerste', 'auszug', 'fach', 'schub', 'leuchte', 'brand', 'rms', 'leck', 'kwsm', 'kwss'].map(k => [`n_${k}`, 0]));

function reihenPosten(p, raum, w, l) {
  const aus = [];
  const raumArtikel = (pos, zahlen, ort, mehr = {}) => {
    const x = artikel('serverraum', { ...nurWerte(w), ...KEINE, ...zahlen }, pos);
    if (x) aus.push(neuerPosten({ sap: x.sap, text: x.text, menge: x.qty, ...mehr }, ort));
  };
  const kuehlerart = w.kuehlerart || 'enterprise';
  l.forEach((r, nr) => {
    const reihe = raum.reihen[nr];
    const imReihe = { raum: raum.id, reihe: reihe.id };
    let k = 0;
    r.plaetze.forEach((typ, i) => {
      const ort = { ...imReihe, platz: reihe.plaetze[i].id };
      const nach = r.plaetze[i + 1] || 'L';
      const eintrag = w.typen[typ];
      // Verbindung zum nächsten Schrank; steht hinter dem Schrank, damit die Liste mit ihm beginnt
      const fuge = () => {
        if (typ === 'L' || nach === 'L') return;
        const beide = [typ, nach].filter(istRack).map(t => w.typen[t]);
        const fremd = beide.find(t => t.produkt !== 'is1-rack');
        const dicht = beide.every(t => t.werte.schottung === undefined || t.werte.schottung === 'ja') && w.schottung === 'ja';
        if (fremd) aus.push(neuerPosten({ text: `Anreihsatz für ${planbar(fremd.produkt).name}`, menge: 1, gruppe: 'rack' }, ort));
        else raumArtikel(dicht ? 'anreih' : 'anreihoffen', { n_fugen: 1, schottung: dicht ? 'ja' : 'nein' }, ort, { gruppe: 'rack' });
      };
      if (typ === 'K') {
        const boden = raum.doppelboden > 0;
        const werte = { bauform: 'O', hoehe: w.hoehe, tiefe: w.tiefe, farbe: w.farbe, sockel: '0', module: String(kuehlerDaten(w).module), anschluss: !boden ? 'O' : kuehlerart === 'dx' ? 'U' : 'S', ...(kuehlerart === 'dx' ? { kw: '25', aussen: 'ja' } : {}) };
        aus.push(...produktPosten(`sidecooler-${kuehlerart}`, werte, ort));
        if (boden) aus.push(gestellPosten(raum, 300, w.tiefe, w.farbe, 'kuehl', ort, 'SideCooler'));
        raumArtikel('anschluss', { n_kuehler: 1 }, ort, { gruppe: 'kuehl' });
      }
      if (!istRack(typ)) { fuge(); return; }
      const d = eintrag.daten(zusatzGeraete(k++, w));
      const schrank = schrankVon(p, typ);
      const hier = { ...ort, schrank: typ };
      const frei = (seiteFrei(r, i, -1, w) ? 1 : 0) + (seiteFrei(r, i, 1, w) ? 1 : 0);
      aus.push(...schrankPosten(schrank, d, hier, { frei }));
      if (raum.doppelboden > 0) aus.push(gestellPosten(raum, d.masse.breite, schrank.produkt === 'is1-rack' ? d.v.tiefe : d.masse.tiefe, d.v.farbe || w.farbe, 'rack', hier, d.eintrag.name));
      raumArtikel('auslass', { n_racks: 1 }, hier, { gruppe: 'kabel' });
      fuge();
    });
    const racks = r.plaetze.filter(istRack).length;
    // Nur bei Kühlern mit Wasser (nicht DX); je nach Überwachung der Sensor zum RMS oder der mit Schaltkontakt
    if (r.plaetze.includes('K') && w.kuehlerart !== 'dx') for (const pos of ['leckage', 'leckagegeb']) raumArtikel(pos, { n_kuehler: 1, n_leck: 1 }, imReihe, { gruppe: 'kuehl' });
    if (racks) {
      const traeger = r.plaetze.reduce((a, t, i) => a + (inFlucht(t, w) ? (inFlucht(r.plaetze[i + 1] || 'L', w) ? 1 : 2) : 0), 0);
      const elemente = Math.ceil((masseReihe(r, w).len + 400) / 2000);
      raumArtikel(w.trasse === 'ohne' ? 'traegerstrom' : 'traeger', { n_traeger: traeger }, imReihe, { gruppe: 'kabel' });
      raumArtikel('trasse', { n_trasse: elemente }, imReihe, { gruppe: 'kabel' });
      raumArtikel('stromtrasse', { n_trasse: elemente }, imReihe, { gruppe: 'kabel' });
    }
  });
  const imRaum = { raum: raum.id };
  const gesamt = abgeleitet(l, w);
  // Quertrasse zwischen den Reihen: was über die einzelnen Reihen hinausgeht
  const quer = gesamt.n_trasse - l.filter(r => r.plaetze.some(istRack)).reduce((a, r) => a + Math.ceil((masseReihe(r, w).len + 400) / 2000), 0);
  if (quer > 0) for (const pos of ['trasse', 'stromtrasse']) raumArtikel(pos, { n_trasse: quer }, imRaum, { gruppe: 'kabel', gemeinsam: true });
  for (const g of gaenge(l, w).filter(x => x.passt)) aus.push(...(w.einhausung === 'kalt' ? gangPosten(raum, w, l, g) : []));
  if (gesamt.n_kuehler) {
    const mitWasser = { n_kuehler: gesamt.n_kuehler, kwsart: gesamt.kwsart, n_kwsm: gesamt.n_kwsm, n_kwss: gesamt.n_kwss };
    // Steht schon ein Kaltwassersatz im Raum, zählt nur dieser
    if (!raum.objekte.some(o => o.art === 'produkt' && o.produkt === 'kaltwassersatz')) for (const pos of ['kwsm', 'kwss']) raumArtikel(pos, mitWasser, imRaum, { gruppe: 'kuehl', gemeinsam: true });
    raumArtikel('rohre', mitWasser, imRaum, { gruppe: 'kuehl', gemeinsam: true, einheit: 'pauschal' });
  }
  return aus;
}

/** Dach und Türen eines Kaltgangs, Artikel aus dem Produkt „einhausung“ */
function gangPosten(raum, w, l, g) {
  const aus = [];
  const gang = String(g.gang);
  const ort = { raum: raum.id, reihe: raum.reihen[g.a].id, gang: `${g.a}-${g.b}` };
  const breiten = new Map();
  for (const t of l[g.a].plaetze) { const b = breiteVon(t, w); breiten.set(b, (breiten.get(b) || 0) + 1); }
  for (const [breite, n] of [...breiten].sort((a, b) => b[0] - a[0])) {
    const x = breite === 300 ? artikel('serverraum', { ...nurWerte(w), ...KEINE, gang, n_gaenge: 1, n_dach3: n }, 'dach300') : artikel('einhausung', { gang, breite: String(breite), led: 'nein' }, 'grund');
    aus.push(neuerPosten({ sap: x?.sap || '', text: x?.text || `Gangdach, Element L ${breite} für Gangbreite ${mm(gang)} mm`, menge: n, gruppe: 'gang', gemeinsam: true }, ort));
  }
  const tuer = artikel('einhausung', { gang, hoehe: w.hoehe, farbe: w.farbe, tuer: w.tuer, enden: 'beide', reihen: '2' }, `${w.tuer}2`);
  aus.push(neuerPosten({ sap: tuer?.sap || '', text: tuer?.text ? `${tuer.text}, ${mm(w.hoehe)} mm, Gangbreite ${mm(gang)} mm` : 'Gangtür', menge: 2, gruppe: 'gang', gemeinsam: true }, ort));
  // Auf einem Sockel sitzen die Racks höher als die Tür: dann gehört die Verlängerung dazu
  const sockel = [...l[g.a].plaetze, ...l[g.b].plaetze].filter(istRack).map(t => String(w.typen[t].werte.sockel || '0').split('-')[0]);
  if (sockel.length && sockel[0] !== '0' && sockel.every(s => s === sockel[0]) && ['mech', 'elek'].includes(w.tuer)) {
    const v = artikel('einhausung', { gang, sockel: sockel[0], farbe: w.farbe, tuer: w.tuer, enden: 'beide', reihen: '2' }, 'verl2');
    if (v) aus.push(neuerPosten({ sap: v.sap, text: v.text, menge: 2, gruppe: 'gang', gemeinsam: true }, ort));
  }
  return aus;
}

/* ---------- Zutritt ---------- */
const elock = teil => artikel('e-lock', { teil }, 'grund');
const elockDazu = merkmal => artikel('e-lock', { teil: 'control', [merkmal]: merkmal === 'software' ? 'ja' : 1 }, merkmal);
/** Steuergeräte zu den e-lock Griffen eines Raums (Mengen: zutritt() in auslegung.js). Wer am Schrank „schon vorhanden“ wählt, bekommt keine */
function steuerPosten(posten, raum) {
  const noetig = new Map();
  for (const [art, teil] of [['kabel', 'kabel'], ['funk', 'funk'], ['basic', '1150']]) {
    const griff = elock(teil);
    const je = griff ? posten.filter(x => x.sap === griff.sap && !x.steuerDa).map(x => x.menge) : [];
    if (je.length) for (const [geraet, n] of Object.entries(zutritt(art, je))) noetig.set(geraet, (noetig.get(geraet) || 0) + n);
  }
  const geraete = { access: elock('hid'), funk: elock('funk2'), locking: elock('locking'), control: elock('control'), netzteil: elockDazu('netzteil') };
  return [...noetig].map(([geraet, n]) => {
    const x = geraete[geraet];
    return x && neuerPosten({ sap: x.sap, text: x.text, menge: n, gruppe: 'sicher', gemeinsam: true }, { raum: raum.id });
  }).filter(x => x && x.menge > 0);
}

/** Artikel, die in Bestelleinheiten zu mehreren Stück kommen, je Raum sammeln und aufrunden */
function sammeln(posten) {
  const aus = [];
  const offen = new Map();
  for (const x of posten) {
    if (!x.ausgleich) { aus.push(x); continue; }
    const alt = offen.get(x.key);
    if (alt) { alt.stueck += x.menge; alt.orte.push(...x.orte); continue; }
    const neu = { ...x, stueck: x.menge, orte: [...x.orte], gemeinsam: true };
    offen.set(x.key, neu);
    aus.push(neu);
  }
  for (const x of offen.values()) x.menge = Math.ceil(x.stueck / x.ausgleich);
  return aus;
}

const postenGemerkt = merken((raum, schraenke, geraete, p) => {
  const w = raumWerte(p, raum);
  const aus = reihenPosten(p, raum, w, lesenRaum(w.plan));
  for (const o of freieObjekte(p, raum)) {
    const ort = { raum: raum.id, objekt: o.objekt.id, ...(o.schrank ? { schrank: o.schrank.id } : {}) };
    aus.push(...(o.schrank ? schrankPosten(o.schrank, o.daten, ort, null) : produktPosten(o.produkt, o.werte, ort)));
  }
  aus.push(...steuerPosten(aus, raum));
  return sammeln(aus).map((x, rang) => ({ ...x, rang })).sort((a, b) => GRUPPEN_RANG[a.gruppe] - GRUPPEN_RANG[b.gruppe] || a.rang - b.rang);
}, 2);
export const raumPosten = (p, raum) => postenGemerkt(raum, p.schraenke, p.geraete, p);

/* ---------- Was der Kunde stellt ---------- */
/** Zuleitungen eines Produkts: beim OCP Rack eine je Einschub (einspeisungen), sonst eine je Weg */
const leitungen = strom => strom.einspeisungen || strom.wege || 1;
const bauseitsGemerkt = merken((raum, schraenke, geraete, p) => {
  const w = raumWerte(p, raum);
  const l = lesenRaum(w.plan);
  const sammlung = new Map();
  const dazu = (gruppe, text, menge, einheit, ort) => {
    const key = `${gruppe}|${text}|${einheit}`;
    const x = sammlung.get(key) || { key, gruppe, text, menge: 0, einheit, raum: raum.id, orte: [] };
    x.menge += menge;
    x.orte.push({ raum: raum.id, stueck: menge, ...ort });
    sammlung.set(key, x);
  };
  const schrank = (s, d, ort) => {
    const zaehlt = d.eintrag.zaehlt || {};
    for (const q of d.b.plaetze) if (techVon(q.id) && !zaehlt[q.id]) dazu('IT-Technik', q.einbau?.name || techVon(q.id).name, 1, 'Stück', ort);
    const n = Number(d.v.pdus) || 0;
    if (n && PDU_ARTEN[d.v.pduart]) dazu('Stromanschlüsse', `Zuleitung für PDU, ${einspeisung(d.v.pduart).name}`, n, 'Stück', ort);
    else if (d.strom?.ampere) dazu('Stromanschlüsse', `Zuleitung für ${s.name}, ${d.strom.phasen === 3 ? '3 × ' : ''}${mm(d.strom.ampere)} A`, leitungen(d.strom), 'Stück', ort);
  };
  l.forEach((r, nr) => r.plaetze.forEach((typ, i) => {
    const reihe = raum.reihen[nr];
    const ort = { reihe: reihe.id, platz: reihe.plaetze[i].id };
    if (istRack(typ)) schrank(schrankVon(p, typ), w.typen[typ].daten(), { ...ort, schrank: typ });
    if (typ === 'K') {
      const s = planbar(`sidecooler-${w.kuehlerart}`).strom(fertig(`sidecooler-${w.kuehlerart}`, { hoehe: w.hoehe, tiefe: w.tiefe, ...(w.kuehlerart === 'dx' ? { kw: '25' } : {}) }));
      if (s?.ampere) dazu('Stromanschlüsse', `Zuleitung für SideCooler, ${s.phasen === 3 ? '3 × ' : ''}${mm(s.ampere)} A`, leitungen(s), 'Stück', ort);
    }
  }));
  for (const o of freieObjekte(p, raum)) {
    const ort = { objekt: o.objekt.id };
    if (o.schrank) schrank(o.schrank, o.daten, { ...ort, schrank: o.schrank.id });
    else { const s = o.eintrag.strom(o.werte); if (s?.ampere) dazu('Stromanschlüsse', `Zuleitung für ${o.name}, ${s.phasen === 3 ? '3 × ' : ''}${mm(s.ampere)} A`, leitungen(s), 'Stück', ort); }
  }
  const kuehler = l.some(r => r.plaetze.includes('K'));
  if (kuehler && w.kuehlerart !== 'dx' && w.kaltwasser === 'haus') dazu('Kälte', 'Kaltwasseranschluss vom Gebäude', 1, 'pauschal', {});
  for (const g of raum.klima?.geraete || []) dazu('Kälte', `${g.name || 'Umluftkühlgerät'}, ${mm(g.kw)} kW`, 1, 'Stück', { objekt: g.id });
  if (raum.doppelboden > 0) dazu('Raum', `Doppelboden, ${mm(raum.doppelboden)} mm hoch`, Math.round(formVon(raum).flaeche * 10) / 10, 'm²', {});
  return [...sammlung.values()];
}, 2);
export const raumBauseits = (p, raum) => bauseitsGemerkt(raum, p.schraenke, p.geraete, p);

/* ---------- Projekt ---------- */
/** Freie Positionen des Projekts in derselben Form */
const freiePosten = p => p.positionen.map((x, rang) => ({
  key: `v:${x.id}`, sap: x.sap, text: x.name, menge: x.menge, einheit: x.einheit, gruppe: gruppeFrei(x), raum: null, orte: [], hinweis: '', gemeinsam: false, ausgleich: 0, frei: x.id, preis: x.preis, optional: x.optional, rang: 100000 + rang,
}));
const listeGemerkt = merkenLetztes((raeume, schraenke, geraete, positionen, p) => {
  const dabei = raeume.filter(r => r.imAngebot);
  const posten = [...dabei.flatMap(r => raumPosten(p, r)), ...freiePosten(p)];
  // Eine Variante ist eine Alternative, wenn der Raum, den sie ersetzt, auch im Angebot steht
  const alternativen = new Map(dabei.filter(r => r.varianteVon && dabei.some(x => x.id === r.varianteVon)).map(r => [r.id, r.varianteVon]));
  const sammlung = new Map();
  for (const r of dabei) for (const x of raumBauseits(p, r)) {
    if (alternativen.has(r.id)) continue;
    const alt = sammlung.get(x.key);
    if (alt) { alt.menge = Math.round((alt.menge + x.menge) * 10) / 10; alt.orte.push(...x.orte); } else sammlung.set(x.key, { ...x, orte: [...x.orte] });
  }
  return { posten, bauseits: [...sammlung.values()], raeume: dabei, alternativen, ohneNummer: new Set(posten.filter(x => !x.sap).map(x => x.key)).size };
});
export const stueckliste = p => listeGemerkt(p.raeume, p.schraenke, p.geraete, p.positionen, p);

/* ---------- Gliedern ---------- */
export const GLIEDERUNGEN = [['raum', 'Raum'], ['reihe', 'Reihe'], ['schrank', 'Schrank'], ['gruppe', 'Produktgruppe'], ['artikel', 'Artikel']];
/** Gleiche Artikel zu einer Zeile zusammenfassen, sortiert nach Produktgruppe */
function zeilenAus(posten, vor) {
  const m = new Map();
  for (const x of posten) {
    const alt = m.get(x.key);
    if (!alt) m.set(x.key, { id: `${vor}|${x.key}`, key: x.key, sap: x.sap, text: x.text, menge: x.menge, einheit: x.einheit, gruppe: x.gruppe, orte: [...x.orte], hinweis: x.hinweis, gemeinsam: x.gemeinsam, frei: x.frei, preis: x.preis ?? null, optional: !!x.optional, rang: x.rang, posten: [x] });
    else {
      alt.menge = Math.round((alt.menge + x.menge) * 1000) / 1000;
      alt.orte.push(...x.orte);
      alt.gemeinsam = alt.gemeinsam && x.gemeinsam;
      alt.hinweis ||= x.hinweis;
      alt.posten.push(x);
    }
  }
  return [...m.values()].sort((a, b) => GRUPPEN_RANG[a.gruppe] - GRUPPEN_RANG[b.gruppe] || a.rang - b.rang);
}
export function gliedern(p, posten, nach = 'raum') {
  const m = new Map();
  const dazu = (id, titel, unter, x, rang) => {
    const g = m.get(id) || { id, titel, unter, rang, posten: [] };
    g.posten.push(x);
    m.set(id, g);
  };
  const viele = new Set(posten.map(x => x.raum).filter(Boolean)).size > 1;
  for (const x of posten) {
    const raum = x.raum && raumVon(p, x.raum);
    const nr = raum ? p.raeume.indexOf(raum) + 1 : 900;
    const vor = raum && viele ? `${raum.name}, ` : '';
    const ort = x.orte[0] || {};
    if (nach === 'artikel') dazu('alle', 'Alle Artikel', '', x, 0);
    else if (nach === 'gruppe' || !raum) dazu(`g:${x.gruppe}`, gruppenName(x.gruppe), '', x, (raum ? 0 : 900000) + GRUPPEN_RANG[x.gruppe]);
    else if (nach === 'raum') dazu(`r:${raum.id}`, raum.name, '', x, nr);
    else if (x.gemeinsam || (nach === 'schrank' && !ort.schrank && !ort.objekt)) dazu(`g:${raum.id}`, `${vor}Gemeinsam für den Raum`, 'Mengen über alle Schränke gerechnet', x, nr * 1000 + 999);
    else if (nach === 'reihe') {
      const i = raum.reihen.findIndex(q => q.id === ort.reihe);
      if (i >= 0) dazu(`q:${ort.reihe}`, `${vor}Reihe ${platzBuchstabe(i)}`, '', x, nr * 1000 + i);
      else dazu(`f:${raum.id}`, `${vor}Frei im Raum`, '', x, nr * 1000 + 900);
    } else if (ort.schrank) {
      const s = schrankVon(p, ort.schrank);
      dazu(`s:${raum.id}:${ort.schrank}`, `${vor}${s?.name || 'Schrank'}`, '', x, nr * 1000 + p.schraenke.indexOf(s));
    } else dazu(`f:${raum.id}`, `${vor}Frei im Raum`, '', x, nr * 1000 + 900);
  }
  const l = [...m.values()].sort((a, b) => a.rang - b.rang).map(({ posten: x, rang, ...g }) => ({ ...g, zeilen: zeilenAus(x, g.id), posten: x, rang }));
  if (nach === 'schrank') for (const g of l) if (g.id.startsWith('s:')) { const orte = eindeutig(g.posten.flatMap(x => x.orte)); g.unter = `${orte.length} × ${ortText(p, orte, 8)}`; g.anzahl = orte.length; }
  return l;
}
const platzBuchstabe = i => (i < 26 ? '' : String.fromCharCode(64 + Math.floor(i / 26))) + String.fromCharCode(65 + (i % 26));
const ortKennung = o => o.platz || o.objekt || o.gang || o.reihe || o.raum;
const eindeutig = orte => [...new Map(orte.map(o => [ortKennung(o), o])).values()];

/** Namen der Orte, aufeinander folgende Plätze zusammengefasst; höchstens n Teile */
export function ortText(p, orte, n = 6) {
  const teile = [];
  const nachRaum = Map.groupBy ? Map.groupBy(orte, o => o.raum) : orte.reduce((m, o) => m.set(o.raum, [...(m.get(o.raum) || []), o]), new Map());
  for (const [id, l] of nachRaum) {
    const raum = raumVon(p, id);
    if (!raum) continue;
    const hier = [];
    raum.reihen.forEach((q, i) => {
      const ids = new Set(l.filter(o => o.reihe === q.id && o.platz).map(o => o.platz));
      // Alle Schränke oder alle Kühler einer Reihe: „Reihe A“ statt vieler Bereiche
      const gleiche = q.plaetze.filter(t => t.typ !== 'L' && (t.typ === 'K') === q.plaetze.some(x => ids.has(x.id) && x.typ === 'K'));
      if (ids.size > 2 && ids.size === gleiche.length && gleiche.every(t => ids.has(t.id))) { hier.push(`Reihe ${platzBuchstabe(i)}`); return; }
      let von = null;
      let bis = null;
      let zahl = 0;
      const ab = () => {
        if (von) hier.push(...(zahl > 2 ? [`${platzName(raum, q, von)} bis ${platzName(raum, q, bis)}`] : zahl > 1 ? [platzName(raum, q, von), platzName(raum, q, bis)] : [platzName(raum, q, von)]));
        von = null;
        zahl = 0;
      };
      for (const t of q.plaetze) { if (ids.has(t.id)) { von ||= t; bis = t; zahl++; } else if (t.typ !== 'L') ab(); }
      ab();
      if (l.some(o => o.reihe === q.id && !o.platz && !o.gang)) hier.push(`Reihe ${platzBuchstabe(i)}`);
      if (l.some(o => o.reihe === q.id && o.gang)) hier.push(`Kaltgang ${platzBuchstabe(i)}`);
    });
    for (const o of eindeutig(l.filter(x => x.objekt))) {
      const objekt = raum.objekte.find(x => x.id === o.objekt);
      hier.push(objekt ? objekt.name || schrankVon(p, objekt.schrank)?.name || planbar(objekt.produkt)?.name || 'Objekt' : raum.klima?.geraete?.find(g => g.id === o.objekt)?.name || 'Gerät');
    }
    if (!hier.length) hier.push(nachRaum.size > 1 ? raum.name : 'Raum');
    else if (nachRaum.size > 1) hier[0] = `${raum.name} ${hier[0]}`;
    teile.push(...hier);
  }
  return teile.length > n + 1 ? `${teile.slice(0, n).join(', ')} und ${teile.length - n} weitere` : teile.join(', ');
}

/* ---------- Lücken ---------- */
const alsPosition = (x, menge, gruppe) => ({ name: x.text, sap: x.sap, menge, einheit: 'Stück', gruppe });
/** Leistungen aus der Broschüre „iQdata Service“ (S. 4 und 5) */
export const LEISTUNGEN = [
  ['Lieferung und Transport', 'pauschal'],
  ['Montage vor Ort', 'pauschal'],
  ['Inbetriebnahme mit Einweisung und Protokoll', 'pauschal'],
  ['Planungsunterstützung', 'pauschal'],
  ['Wartung', 'pauschal'],
  ['Reinigung vor Inbetriebnahme', 'pauschal'],
];
const lueckenGemerkt = merkenLetztes((liste, p) => {
  const aus = [];
  const zahl = new Map();
  for (const x of liste.posten) if (x.sap && !liste.alternativen.has(x.raum)) zahl.set(x.sap, (zahl.get(x.sap) || 0) + x.menge);
  const menge = x => (x?.sap && zahl.get(x.sap)) || 0;
  const melden = (id, art, titel, text, quelle = '', positionen = null, ziel = null) => aus.push({ id, art, titel, text, quelle, ziel, vorschlag: positionen?.length ? { titel: 'Ergänzen', positionen } : null });

  // Überwachung ohne Messstellen
  const rms = artikel('monitoring-rms', { geraet: '842' }, 'grund');
  const sensoren = ['temp', 'feuchte', 'tuer', 'rauch'].map(pos => artikel('monitoring-rms', {}, pos)).filter(Boolean);
  if (menge(rms) && !sensoren.some(menge)) melden('sensoren', 'warnung', 'Sensoren zum RMS fehlen', `${menge(rms)} × iQdata RMS 842+ ohne Messstellen. Vorschlag je Gerät: ${sensoren.map(x => `${x.qty} ${x.text.replace(/^Sensor /, '')}`).join(', ')}.`, 'Vorgabe des Produkts Monitoring', sensoren.map(x => alsPosition(x, x.qty * menge(rms), 'sicher')));

  // Zu den elektronischen Griffen: Karten legt der Kunde fest, die Software gibt es einmal je Anlage
  const [kabel, funk, basic, allein] = ['kabel', 'funk', '1150', 'allein'].map(elock);
  const karte = elockDazu('karten');
  const software = elockDazu('software');
  if (menge(kabel) + menge(funk) + menge(allein) && karte && !menge(karte)) melden('karten', 'info', 'RFID-Karten fehlen', 'Die e-lock Griffe öffnen mit einer Karte. Die Zahl der Karten legt der Kunde fest.', 'Security-Katalog S. 13 und 14', [alsPosition(karte, 10, 'sicher')]);
  if (menge(kabel) + menge(funk) + menge(basic) && software && !menge(software)) melden('software', 'info', 'Software zum e-lock prüfen', 'Ohne vorhandene Zutrittssoftware gehört sie einmal dazu.', 'Security-Katalog S. 13 bis 17', [alsPosition(software, 1, 'sicher')]);

  for (const raum of liste.raeume) {
    const w = raumWerte(p, raum);
    const l = lesenRaum(w.plan);
    const ziel = { art: 'raum', id: raum.id };
    if (w.einhausung === 'kalt' && l.length && !gaenge(l, w).some(g => g.passt)) melden(`gang-${raum.id}`, 'warnung', `${raum.name}: Einhausung nicht enthalten`, 'Es stehen sich keine zwei gleich langen Reihen gegenüber. Dach und Türen fehlen deshalb in der Liste.', '', null, ziel);
    const offen = l.flatMap((r, i) => r.plaetze.filter(t => istRack(t) && w.typen[t].produkt === 'is1-rack' && !seitenwandNummer(massVon(t, w).hoehe, massVon(t, w).tiefe, w.typen[t].werte.farbe)).map(() => i));
    if (offen.length) melden(`wand-${raum.id}`, 'info', `${raum.name}: Seitenwände ohne Nummer`, 'Für diese Höhe und Tiefe nennt der Rack-Katalog keine Seitenwände.', 'Rack-Katalog S. 26', null, ziel);
    const einzeln = freieObjekte(p, raum).filter(o => o.schrank && o.werte.seiten === 'nein' && ['is1-rack', 'px-rack'].includes(o.produkt));
    if (einzeln.length) melden(`frei-${raum.id}`, 'info', `${raum.name}: Schrank ohne Seitenwände`, `${einzeln.map(o => o.name).slice(0, 4).join(', ')} steht frei und ist ohne Seitenwände geplant.`, '', null, { art: 'schrank', id: einzeln[0].schrank.id });
    const aufBoden = freieObjekte(p, raum).filter(o => raum.doppelboden > 0 && o.eintrag.aufstellung === 'boden' && o.masse.hoehe > 1000);
    if (aufBoden.length) {
      const gestelle = aufBoden.map(o => gestellPosten(raum, o.masse.breite, o.produkt === 'is1-rack' || o.produkt.startsWith('sidecooler-') ? o.werte.tiefe : o.masse.tiefe, o.werte.farbe || w.farbe, 'rack', { raum: raum.id }, o.eintrag.name));
      const jeText = new Map();
      for (const x of gestelle) jeText.set(x.text, (jeText.get(x.text) || 0) + 1);
      melden(`boden-${raum.id}`, 'info', `${raum.name}: Sockelgestell prüfen`, `${aufBoden.map(o => o.name).slice(0, 4).join(', ')} steht auf dem Doppelboden. Ein Sockelgestell ist dafür nicht enthalten.`, '', [...jeText].map(([text, n]) => ({ name: text, sap: '', menge: n, einheit: 'Stück', gruppe: 'rack' })), ziel);
    }
    const kws = raum.objekte.some(o => o.art === 'produkt' && o.produkt === 'kaltwassersatz');
    const freieWasser = freieObjekte(p, raum).filter(o => o.eintrag.kuehlung(o.werte)?.art === 'wasser');
    if (freieWasser.length && !kws) melden(`kws-${raum.id}`, 'warnung', `${raum.name}: Kaltwasser prüfen`, `${freieWasser.map(o => o.name).slice(0, 4).join(', ')} braucht Kaltwasser. Der Kaltwassersatz in der Liste ist nur nach den SideCoolern in den Reihen bemessen.`, '', null, ziel);
    const ohneSet = freieObjekte(p, raum).filter(o => o.produkt.startsWith('sidecooler-') && o.werte.set === 'nein').length;
    const set = artikel('serverraum', { ...nurWerte(w), ...KEINE, kuehlerart: 'enterprise', n_kuehler: 1 }, 'anschluss');
    if (ohneSet && set && menge(set) < ohneSet) melden(`set-${raum.id}`, 'warnung', `${raum.name}: Anschluss-Set fehlt`, `${ohneSet} frei gestellte SideCooler haben kein Anschluss-Set.`, 'Cooling-Katalog', [alsPosition(set, ohneSet, 'kuehl')], ziel);
    const pdu0 = p.schraenke.filter(s => s.produkt === 'is1-rack' && s.bestueckung.some(e => techVon(e.geraet)?.watt || e.watt) && raum.reihen.some(q => q.plaetze.some(t => t.typ === s.id)) && w.typen[s.id].werte.pdus === '0');
    if (pdu0.length) melden(`pdu-${raum.id}`, 'warnung', `${raum.name}: Schrank ohne PDU`, `${pdu0.map(s => s.name).slice(0, 4).join(', ')} enthält Geräte, aber keine Steckdosenleiste.`, '', null, { art: 'schrank', id: pdu0[0].id });
  }
  if (liste.posten.length && !liste.posten.some(x => x.gruppe === 'leistung')) melden('leistung', 'info', 'Lieferung und Montage fehlen', 'Montage und Transport stehen noch nicht im Angebot.', 'Broschüre iQdata Service S. 5', LEISTUNGEN.slice(0, 3).map(([name, einheit]) => ({ name, sap: '', menge: 1, einheit, gruppe: 'leistung' })));
  return aus;
});
export const luecken = p => lueckenGemerkt(stueckliste(p), p);
