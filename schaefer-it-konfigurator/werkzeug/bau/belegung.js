/* =====================================================================
   Belegung der Höheneinheiten: SCHÄFER-Einbauten und geplante IT-Technik in einem Plan
   ---------------------------------------------------------------------
   Plan als Kurztext „12sa.14sb.43pb“: unterste HE (1 = unten, bei mehreren Abteilen durchgezählt) und Kennung aus TECHNIK oder EINBAU.
   Die Anzahl der SCHÄFER-Einbauten steht in den Merkmalen (sie bestimmen die Artikel); der Plan sagt nur, wo sie sitzen. Einbauten ohne
   Platz im Plan rücken von oben in freie Höheneinheiten.
   Inhalt: lesen, schreiben · heFelder(w) · belegung(w, felder) · vorlagen: fertige Bestückungen
   ===================================================================== */
import { TECHNIK } from './technik.js';
import { bodenTiefe } from './einbau.js';
import { N } from './masse.js';

/** Einbauten von SCHÄFER: Kennung → Name, Merkmal mit der Anzahl */
export const EINBAU = {
  xl: { name: 'LED-Innenleuchte', kurz: 'Leuchte', merkmal: 'leuchte' }, xr: { name: 'Rangierpanel', kurz: 'Rangierpanel', merkmal: 'rangier' }, xb: { name: 'Kabeleinführblende', kurz: 'Bürstenblende', merkmal: 'buerstenblenden' },
  xs: { name: 'Dokumentenschublade', kurz: 'Schublade', merkmal: 'schublade' }, xa: { name: 'Fachboden Vollauszug', kurz: 'Auszugboden', merkmal: 'auszugboeden' }, xf: { name: 'Fachboden fest', kurz: 'Fachboden', merkmal: 'fachboeden' }, xt: { name: 'TITANUS RACK·SENS', kurz: 'Brandfrüherkennung', merkmal: 'brand' }, xm: { name: 'iQdata RMS 842+', kurz: 'Überwachung', merkmal: 'monitoring' }, x0: { name: 'Blindblende 1 HE', kurz: 'Blindblende', merkmal: 'blenden' },
};
export const HE_ZAHL = { 1200: 25, 1800: 38, 2000: 43, 2200: 47 }, HE_JE_FACH = { 2: { 600: { 2000: 20, 2200: 22 }, 800: { 2000: 21, 2200: 23 } }, 3: { 600: { 2000: 13, 2200: 14 }, 800: { 2000: 13, 2200: 15 } } };
/** Höheneinheiten je Abteil, von unten */
export const heFelder = w => { const k = { colo2: 2, colo3: 3 }[w.art] || 1; return k > 1 ? Array(k).fill(HE_JE_FACH[k][w.breite]?.[w.hoehe] || 13) : [HE_ZAHL[w.hoehe] || 43]; };
export const heVon = (id, w = {}) => TECHNIK[id]?.he ?? (id === 'xr' && w.rangierart === 'stahl2' ? 2 : id === 'xs' ? Number(w.schublade) || 1 : id === 'xt' ? Number(w.brand) || 1 : 1);
export const nameVon = id => (TECHNIK[id] || EINBAU[id])?.name || id;
export const lesen = t => String(t || '').split('.').map(x => /^(\d{1,2})([a-z][a-z0-9])$/.exec(x)).filter(m => m && (TECHNIK[m[2]] || EINBAU[m[2]])).map(m => ({ he: +m[1], id: m[2] }));
export const schreiben = l => [...l].sort((a, b) => a.he - b.he).map(x => `${x.he}${x.id}`).join('.');
/** Größte Einbautiefe ab der vorderen 19-Zoll-Ebene; 60 mm bleiben hinten für Stecker und Kabel */
export const platzTiefe = w => Number(w.tiefe) - 3 - (w.art?.startsWith('colo') && w.breite === '600' && w.tiefe === '1200' ? 162 : 112) - 60;
/** Warum ein Gerät nicht in dieses Rack passt, sonst '' */
export function hindernis(id, w) { const t = TECHNIK[id]; if (!t) return ''; const p = platzTiefe(w); if (t.tiefe <= p) return ''; const n = ['800', '900', '1000', '1200'].find(T => t.tiefe <= platzTiefe({ ...w, tiefe: T })); return `${t.tiefe} mm tief, dafür braucht das Rack ${n ? `${Number(n).toLocaleString('de-DE')} mm` : 'mehr'} Tiefe.`; }
const anzahl = w => { const n = k => Number(w[k]) || 0; return { xl: w.leuchte === 'ja' ? 1 : 0, xt: w.brand && w.brand !== 'ohne' ? 1 : 0, xm: w.monitoring === 'ja' ? 1 : 0, xr: n('rangier'), xb: n('buerstenblenden'), xs: w.schublade && w.schublade !== 'ohne' ? 1 : 0, xa: n('auszugboeden'), xf: n('fachboeden'), x0: n('blenden') }; };

/** Plan und Merkmale → { plaetze: [{ he, id, hoehe, feld, unten, fest }], frei, kein: [Kennung …], n }. fest = Lage steht im Plan, kein = passt nicht */
export function belegung(w, felder = heFelder(w)) {
  const n = felder.reduce((a, x) => a + x, 0), start = felder.map((_, i) => felder.slice(0, i).reduce((a, x) => a + x, 0) + 1), voll = Array(n + 2).fill(false), plaetze = [], kein = [], rest = anzahl(w);
  const feldVon = he => { let i = felder.length - 1; while (i > 0 && start[i] > he) i--; return i; }, passt = (he, h) => { if (he < 1 || he + h - 1 > n || feldVon(he) !== feldVon(he + h - 1)) return false; for (let i = he; i < he + h; i++) if (voll[i]) return false; return true; };
  const setzen = (he, id, fest) => { const h = heVon(id, w), f = feldVon(he); for (let i = he; i < he + h; i++) voll[i] = true; plaetze.push({ he, id, hoehe: h, feld: f, unten: he - start[f], fest }); };
  for (const { he, id } of lesen(w.bestueckung)) { if (TECHNIK[id]) { if (!hindernis(id, w) && passt(he, heVon(id, w))) setzen(he, id, true); else kein.push(id); } else if (rest[id] > 0 && passt(he, heVon(id, w))) { setzen(he, id, true); rest[id]--; } }
  // Übrige Einbauten von oben: Leuchte, Brandfrüherkennung, Überwachung, Rangierpanels und Einführblenden im Wechsel, Schublade, Böden, Blindblenden
  const folge = ['xl', 'xt', 'xm'].flatMap(k => Array(rest[k]).fill(k)); for (let i = 0; i < Math.max(rest.xr, rest.xb); i++) { if (i < rest.xr) folge.push('xr'); if (i < rest.xb) folge.push('xb'); } for (const k of ['xs', 'xa', 'xf', 'x0']) folge.push(...Array(rest[k]).fill(k));
  for (const id of folge) { const h = heVon(id, w); let he = n - h + 1; while (he > 0 && !passt(he, h)) he--; if (he > 0) setzen(he, id, false); else kein.push(id); }
  let frei = 0; for (let i = 1; i <= n; i++) if (!voll[i]) frei++; return { plaetze: plaetze.sort((a, b) => b.he - a.he), frei, kein, n, start };
}
/** Angaben für die Bauteile aus einbau.js */
export const einbauAngaben = (id, w, abstand) => ({ xl: { art: 'leuchte' }, xr: { art: 'rangierpanel', variante: w.rangierart || 'kunststoff' }, xb: { art: 'buerstenblende' }, xs: { art: 'schublade', he: Number(w.schublade) || 1 }, xa: { art: 'fachboden', auszug: true, tiefe: bodenTiefe(abstand, true) }, xf: { art: 'fachboden', tiefe: bodenTiefe(abstand, false) || 400 }, x0: { art: 'blindblende', he: 1 }, xt: { art: 'titanus', he: Number(w.brand) || 1 }, xm: { art: 'rms' } })[id];

/* ---------- Vorlagen ---------- */
/** Fertige Bestückung von oben nach unten; '-' = 1 HE frei. Geräte, die zu tief sind, werden durch ein flacheres ersetzt oder weggelassen */
const LISTEN = {
  server: ['pb', 'xr', 'na', 'na', 'xr', 'pl', '-', 'uk', '-', 'sa', 'sa', 'sa', 'sa', '-', 'sb', 'sb', 'sb', 'sb', '-', 'sa', 'sa', 'sa', 'sa', '-', 'sb', 'sb', 'sb', 'sb'], netz: ['pl', 'xr', 'nb', 'nb', '-', 'pb', 'xr', 'na', 'xr', 'pb', '-', 'pb', 'xr', 'na', 'xr', 'pb', '-', 'pb', 'xr', 'na', 'xr', 'pb', '-', 'nf', 'nf', '-', 'ua', 'ub'],
  speicher: ['pb', 'xr', 'na', 'na', '-', 'sa', 'sa', '-', 'db', 'db', 'db', '-', 'da', 'da', 'da', 'da', '-', 'dt'], ki: ['pl', 'xr', 'nb', 'nb', '-', 'na', '-', 'sg', '-', 'sg', '-', 'sg', '-', 'sg', '-', 'sg', '-', 'sg'], core: ['pl', 'pl', 'xr', 'nc', '-', 'xr', 'pl', 'pl', '-', 'nc', '-', 'xr', 'pb', 'pb', '-', 'nf', 'nf', '-', 'uk'], misch: ['pb', 'xr', 'na', 'xr', 'pl', 'nf', '-', 'uk', '-', 'sb', 'sb', 'sb', '-', 'sa', 'sa', 'sa', 'sa', '-', 'da', 'da', '-', 'ua', 'ub'],
};
export const VORLAGEN = [['server', 'Server'], ['netz', 'Netzwerk'], ['speicher', 'Speicher'], ['ki', 'KI / GPU'], ['core', 'Core-Netzwerk'], ['misch', 'Gemischt']];
/** Vorlage → Merkmale { bestueckung, rangier }: füllt jedes Abteil von oben, solange Platz ist */
export function vorlage(name, w, felder = heFelder(w)) {
  const l = [], tausch = { sg: 'sb', db: 'da', sb: 'sa', sa: 'na', nc: 'nb' }; let rangier = 0, start = 1; const hoechstens = 6;
  for (const n of felder) { let he = start + n; for (let id of LISTEN[name] || []) { if (id === '-') { if (he > start) he--; continue; } while (id && hindernis(id, w)) id = tausch[id]; if (!id) continue; if (id === 'xr' && rangier >= hoechstens) continue; const h = heVon(id, w); if (he - h < start) continue; he -= h; l.push({ he, id }); if (id === 'xr') rangier++; } start += n; }
  return { bestueckung: schreiben(l), rangier };
}
/** Summen der geplanten Technik: Anzahl, Gewicht (kg) und Leistung (W), Richtwerte */
export const summe = plaetze => plaetze.reduce((s, p) => { const t = TECHNIK[p.id]; return t ? { geraete: s.geraete + 1, he: s.he + t.he, kg: s.kg + t.kg, watt: s.watt + t.watt } : { ...s, he: s.he + p.hoehe }; }, { geraete: 0, he: 0, kg: 0, watt: 0 });
void N;
