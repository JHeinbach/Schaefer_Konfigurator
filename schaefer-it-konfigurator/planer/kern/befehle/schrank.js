/* Befehle zu Schränken, ihrer Bestückung und eigenen Geräten */
import { FARBEN, GERAET_FRONTEN, GRENZEN, RACK_IM_RAUM, einbauVon, geraetVon, neueId, neuerEinbau, neuerSchrank, orteVon, platzVon, schrankVon } from '../modell.js';
import { SCHRANK_VORLAGEN, alsEinbauten, schrankAusVorlage, usvBestueckung } from '../vorlagen.js';
import { felderVon } from '../bruecke.js';
import { bewertung } from '../produkte.js';
import { TECHNIK, weiteVon } from '../technik.js';
import { ablage, belegt, freieStelle, heDes, ordnenNachGewicht, zusammenruecken } from '../schrankplan.js';
import { PLANBAR, SCHRANKARTEN, planbar } from '../../../werkzeug/bau/planbar.js';
import { VORLAGEN, schreiben, vorlage } from '../../../werkzeug/bau/belegung.js';
import { NAME, O, T, N, I, B, W, L, FREI, muss, setzen } from './schema.js';

const SCHRANK = T('Kennung des Schranks'), GERAET = T('Kennung des Geräts oder Einbaus, z. B. „sa“');
/** Merkmale übernehmen und nach den Regeln des Produkts bereinigen. Rückgabe: Hinweise der Engine */
function werteSetzen(s, neu) {
  const vorher = bewertung(s.produkt, s.werte).values; s.werte = { ...s.werte, ...neu };
  const r = bewertung(s.produkt, s.werte); for (const k of Object.keys(s.werte)) if (k in r.values) s.werte[k] = r.values[k];
  void vorher; return (r.adjustments || []).map(x => x.message || x.text || '').filter(Boolean).slice(0, 3);
}
/** Geräte, deren Anzahl zugleich ein Merkmal ist (Powershelves im OCP Rack): Bestückung an die Merkmale angleichen; nur = geänderte Merkmale */
function angleichen(s, nur = null) {
  const e = planbar(s.produkt); if (!e.zaehlt) return;
  const v = bewertung(s.produkt, s.werte).values, ohne = Object.fromEntries(Object.values(e.zaehlt).map(m => [m, 0]));
  for (const [id, merkmal] of Object.entries(e.zaehlt)) {
    if (nur && !(merkmal in nur)) continue;
    const soll = Number(v[merkmal]) || 0, ist = s.bestueckung.filter(x => x.geraet === id);
    for (const x of ist.slice(soll)) s.bestueckung.splice(s.bestueckung.indexOf(x), 1);
    if (soll > ist.length) for (const q of e.belegung({ ...v, ...ohne, [merkmal]: soll, bestueckung: schreiben(s.bestueckung.map(x => ({ he: x.he, id: x.geraet }))) }, TECHNIK).plaetze) if (q.id === id && !q.fest) s.bestueckung.push(neuerEinbau(id, q.he));
  }
  s.bestueckung.sort((a, b) => a.he - b.he);
}
/** Nach dem Umbau: Geräte, die nicht mehr passen, rücken nach unten oder fallen heraus */
function nachziehen(p, s) {
  const alle = [...s.bestueckung].sort((a, b) => a.he - b.he), raus = []; s.bestueckung = [];
  for (const e of alle) { const f = belegt(p, s), h = heDes(p, e.geraet, f.v); let he = e.he; if (f.grund(e.geraet)) { raus.push(e); continue; } if (!f.passt(he, h, e.geraet)) { he = 0; for (let i = f.n - h + 1; i >= 1; i--) if (f.passt(i, h, e.geraet)) { he = i; break; } } if (he) s.bestueckung.push({ ...e, he }); else raus.push(e); }
  return raus;
}
/** Ein eigenes Gerät ist höher oder tiefer geworden: Nur seine Exemplare suchen sich einen Platz, alle anderen bleiben stehen */
function geraetNachziehen(p, s, id) {
  const eigene = s.bestueckung.filter(e => e.geraet === id).sort((a, b) => a.he - b.he), raus = [];
  s.bestueckung = s.bestueckung.filter(e => e.geraet !== id);
  for (const e of eigene) {
    const f = belegt(p, s), h = heDes(p, id, f.v), stellen = f.grund(id) ? [] : Array.from({ length: Math.max(0, f.n - h + 1) }, (_, i) => i + 1).filter(i => f.passt(i, h, id)).sort((a, b) => Math.abs(a - e.he) - Math.abs(b - e.he) || a - b);
    if (stellen.length) s.bestueckung.push({ ...e, he: stellen[0] }); else raus.push(e);
  }
  s.bestueckung.sort((a, b) => a.he - b.he); return raus;
}
/** Name, den noch kein Eintrag der Liste trägt: „Serverrack“, „Serverrack 2“, „Serverrack 3“ */
export function neuerName(liste, name) { const da = new Set(liste.map(x => x.name)), stamm = name.replace(/ \d+$/, ''); if (!da.has(name)) return name.slice(0, 60); let i = 2; while (da.has(`${stamm} ${i}`)) i++; return `${stamm.slice(0, 56)} ${i}`; }

/** Tiefe eines Schranks, der an der Wand hängt, sonst null */
const wandTiefe = s => { const e = planbar(s.produkt); return e.aufstellung === 'wand' ? e.masse(bewertung(s.produkt, s.werte).values).tiefe : null; };
/** Anderer Tiefe an der Wand: Die Rückseite bleibt, wo sie ist */
function wandAusgleich(p, s, vorher) { const nachher = wandTiefe(s); if (vorher == null || nachher == null || vorher === nachher) return; for (const r of p.raeume) for (const o of r.objekte) if (o.schrank === s.id) { const w = (o.dreh || 0) * Math.PI / 180; o.x += Math.round(Math.sin(w) * (nachher - vorher) / 2); o.z += Math.round(Math.cos(w) * (nachher - vorher) / 2); } }

const imGang = r => r.w.einhausung === 'kalt' && r.reihen.length > 1;
const steht = (r, id) => r.reihen.some(q => q.plaetze.some(t => t.typ === id));
const GROESSE = ['breite', 'hoehe', 'tiefe', 'farbe'];
/** Kennung eines leeren Racks in der Größe von s; fehlt es, wird es angelegt. null = s ist selbst leer oder kein IS-1 */
function leeresRack(p, s) {
  if (s.produkt !== 'is1-rack' || !s.bestueckung.length) return null;
  const da = p.schraenke.find(x => x !== s && x.produkt === s.produkt && !x.bestueckung.length && GROESSE.every(k => String(x.werte[k]) === String(s.werte[k])));
  if (da) return da.id;
  const neu = neuerSchrank({ name: neuerName(p.schraenke, 'Leeres Rack'), farbe: '#8D949B', werte: { ...structuredClone(s.werte), schottung: 'ja', pdus: '0' } });
  p.schraenke.push(neu);
  return neu.id;
}

export const SCHRANK_BEFEHLE = {
  'schrank.neu': {
    titel: 'Schrank angelegt', beschreibung: `Neuen Schranktyp anlegen, leer, aus einem Produkt oder aus einer Vorlage (IS-1 Rack): ${SCHRANK_VORLAGEN.map(v => `${v.id} (${v.name})`).join(', ')}. Der Typ steht danach zum Aufstellen bereit`,
    parameter: O({ name: NAME('Name'), vorlage: W('Vorlage', SCHRANK_VORLAGEN.map(v => v.id)), produkt: W('Produkt', SCHRANKARTEN.map(e => e.id)), werte: FREI('Merkmale des Produkts, z. B. { "hoehe": "2200" }'), farbe: T('Farbe im Plan, #RRGGBB'), lastKw: N('USV-Rack: Last in kW') }),
    tun(p, a) {
      if (p.schraenke.length >= GRENZEN.schraenke) throw new Error('Mehr Schranktypen sind in einem Projekt nicht möglich.');
      const s = a.vorlage || !a.produkt ? schrankAusVorlage(a.vorlage || 'leer', { werte: a.werte || {}, name: a.name, lastKw: a.lastKw }) : neuerSchrank({ name: a.name || PLANBAR[a.produkt].name, produkt: a.produkt, werte: a.produkt === 'is1-rack' ? { ...RACK_IM_RAUM } : {} });
      s.farbe = /^#[0-9a-f]{6}$/i.test(a.farbe || '') ? a.farbe : a.vorlage ? s.farbe : FARBEN[p.schraenke.length % FARBEN.length]; const h = werteSetzen(s, a.werte || {}); angleichen(s); p.schraenke.push(s); return { wert: s.id, text: h.join(' ') };
    },
  },
  'schrank.aendern': {
    titel: 'Schrank geändert', beschreibung: 'Name, Planfarbe, Notiz oder Merkmale eines Schranktyps ändern. Gilt für alle Exemplare',
    parameter: O({ schrank: SCHRANK, name: NAME('Name'), farbe: T('Farbe im Plan'), notiz: T('Notiz'), werte: FREI('Merkmale, die sich ändern'), auto: O({ pdu: B('PDU nach Last wählen'), blenden: B('Freie HE mit Blindblenden schließen') }) }, ['schrank']),
    tun(p, a) {
      const s = muss(schrankVon(p, a.schrank), 'Den Schrank'), tief = wandTiefe(s); setzen(s, a, ['name', 'farbe', 'notiz']); s.name = s.name.slice(0, 60); if (a.auto) Object.assign(s.auto, a.auto); if (!a.werte) return { wert: s.id, text: '' };
      const h = werteSetzen(s, a.werte), raus = nachziehen(p, s); angleichen(s, a.werte); wandAusgleich(p, s, tief); if (raus.length) h.push(`${raus.length} ${raus.length > 1 ? 'Geräte passen' : 'Gerät passt'} nicht mehr hinein: ${raus.map(e => e.name || geraetVon(p, e.geraet)?.name).join(', ')}.`); return { wert: s.id, text: h.join(' ') };
    },
  },
  'schrank.kopieren': {
    titel: 'Schrank kopiert', beschreibung: 'Schranktyp kopieren. Mit platz bekommt nur dieser Platz die Kopie (Einzelstück)', parameter: O({ schrank: SCHRANK, name: NAME('Name der Kopie'), platz: T('Platz, der die Kopie bekommt') }, ['schrank']),
    tun(p, a) { const s = muss(schrankVon(p, a.schrank), 'Den Schrank'), k = structuredClone(s); k.id = neueId('s'); k.name = (a.name || neuerName(p.schraenke, s.name)).slice(0, 60); k.bestueckung.forEach(e => { e.id = neueId('e'); }); p.schraenke.splice(p.schraenke.indexOf(s) + 1, 0, k); if (a.platz) muss(platzVon(p, a.platz), 'Den Platz').platz.typ = k.id; return k.id; },
  },
  'schrank.loeschen': {
    titel: 'Schrank gelöscht', beschreibung: 'Schranktyp löschen. Steht er noch in Räumen, muss ersatz einen anderen Typ nennen oder mitExemplaren gesetzt sein', parameter: O({ schrank: SCHRANK, ersatz: T('Schranktyp, der stattdessen dort steht'), mitExemplaren: B('Exemplare in den Räumen auch entfernen. Im eingehausten Gang bleibt ein leeres Rack gleicher Größe stehen') }, ['schrank']),
    tun(p, a) {
      const s = muss(schrankVon(p, a.schrank), 'Den Schrank'), orte = orteVon(p, s.id); if (orte.length && !a.ersatz && !a.mitExemplaren) throw new Error(`${s.name} steht noch ${orte.length} Mal in den Räumen.`); const e = a.ersatz ? muss(schrankVon(p, a.ersatz), 'Den Ersatz').id : null;
      // Eine Lücke wäre nur 600 mm breit und die Einhausung offen: im Kaltgang bleibt ein leeres Rack gleicher Größe stehen
      const gang = !e && p.raeume.some(r => imGang(r) && steht(r, s.id)) ? leeresRack(p, s) : null; let n = 0;
      for (const r of p.raeume) { for (const q of r.reihen) { if (gang && imGang(r)) for (const t of q.plaetze) { if (t.typ === s.id) { t.typ = gang; n++; } } else if (e) for (const t of q.plaetze) { if (t.typ === s.id) t.typ = e; } else q.plaetze = q.plaetze.map(t => (t.typ === s.id ? { ...t, typ: 'L' } : t)); } r.reihen = r.reihen.filter(q => q.plaetze.some(t => t.typ !== 'L')); r.objekte = r.objekte.flatMap(o => (o.schrank !== s.id ? [o] : e ? [{ ...o, schrank: e }] : [])); } p.schraenke = p.schraenke.filter(x => x !== s);
      return { wert: gang, text: n ? `Im Kaltgang ${n === 1 ? 'steht dafür ein leeres Rack' : `stehen dafür ${n} leere Racks`}, damit die Einhausung passt.` : '' };
    },
  },

  'einbau.setzen': {
    titel: 'Gerät eingebaut', beschreibung: 'Gerät oder SCHÄFER-Einbau in einen Schrank setzen. he = unterste Höheneinheit (1 = unten). Ohne he an die nächste freie Stelle: von unten, mit vonOben von oben',
    parameter: O({ schrank: SCHRANK, geraet: GERAET, he: I('Unterste Höheneinheit', { minimum: 1 }), anzahl: I('Anzahl übereinander', { minimum: 1, maximum: 48 }), vonOben: B('Freien Platz von oben suchen'), name: NAME('Bezeichnung, z. B. „ESX 01“'), watt: N('Eigene Leistungsangabe in W', { minimum: 0 }), kg: N('Eigenes Gewicht in kg', { minimum: 0 }) }, ['schrank', 'geraet']),
    tun(p, a) {
      const s = muss(schrankVon(p, a.schrank), 'Den Schrank'), g = muss(geraetVon(p, a.geraet), 'Das Gerät'), h = heDes(p, a.geraet, belegt(p, s).v), n = a.anzahl || 1; let erste = null, he = a.he;
      for (let i = 0; i < n; i++) { const f = belegt(p, s); const warum = f.grund(a.geraet); if (warum) throw new Error(`${g.name} passt nicht: ${warum}`); if (he == null) { for (let u = 1; u <= f.n; u++) { const v = a.vonOben ? f.n - h + 2 - u : u; if (f.passt(v, h, a.geraet)) { he = v; break; } } if (he == null) throw new Error(`Für ${g.name} ist kein Platz mehr frei.`); } if (!f.passt(he, h, a.geraet)) throw new Error(f.stelle(a.geraet, he) || 'Hier ist kein Platz.');
        const e = neuerEinbau(a.geraet, he, { name: a.name ? (n > 1 ? `${a.name.slice(0, 56)} ${i + 1}` : a.name) : '', ...(a.watt != null ? { watt: a.watt } : {}), ...(a.kg != null ? { kg: a.kg } : {}) }); s.bestueckung.push(e); erste ||= e.id; he = a.he == null ? null : he + h; }
      s.bestueckung.sort((x, y) => x.he - y.he); return erste;
    },
  },
  'einbau.aendern': {
    titel: 'Gerät geändert', beschreibung: 'Eingebautes Gerät verschieben, benennen oder mit eigener Leistung versehen. watt oder kg null = Richtwert',
    parameter: O({ einbau: T('Kennung des Einbaus'), he: I('Unterste Höheneinheit', { minimum: 1 }), schrank: T('In diesen Schrank umsetzen'), name: NAME('Bezeichnung'), watt: { type: ['number', 'null'], description: 'Leistung in W' }, kg: { type: ['number', 'null'], description: 'Gewicht in kg' }, notiz: T('Notiz') }, ['einbau']),
    tun(p, a) {
      const { schrank, einbau } = muss(einbauVon(p, a.einbau), 'Das Gerät'), ziel = a.schrank ? muss(schrankVon(p, a.schrank), 'Den Schrank') : schrank;
      if (a.he != null || ziel !== schrank) { const he = a.he ?? einbau.he, f = belegt(p, ziel, [einbau.id]); if (!f.passt(he, heDes(p, einbau.geraet, f.v), einbau.geraet) || f.grund(einbau.geraet)) throw new Error(f.stelle(einbau.geraet, he) || 'Hier ist kein Platz.'); einbau.he = he; if (ziel !== schrank) { schrank.bestueckung = schrank.bestueckung.filter(e => e !== einbau); ziel.bestueckung.push(einbau); } ziel.bestueckung.sort((x, y) => x.he - y.he); }
      setzen(einbau, a, ['name', 'notiz']); for (const k of ['watt', 'kg']) if (k in a) { if (a[k] == null) delete einbau[k]; else einbau[k] = a[k]; }
    },
  },
  'einbau.tauschen': {
    titel: 'Geräte getauscht', beschreibung: 'Gerät gegen ein anderes mit höchstens gleicher Höhe tauschen, oder zwei eingebaute Geräte gleicher Höhe die Plätze wechseln lassen', parameter: O({ einbau: T('Kennung des Einbaus'), geraet: T('Neues Gerät'), mit: T('Anderer Einbau') }, ['einbau']),
    tun(p, a) { const { schrank, einbau } = muss(einbauVon(p, a.einbau), 'Das Gerät'); if (a.mit) { const b = muss(einbauVon(p, a.mit), 'Das Gerät'); if (heDes(p, einbau.geraet, belegt(p, schrank).v) !== heDes(p, b.einbau.geraet, belegt(p, b.schrank).v)) throw new Error('Die Geräte sind verschieden hoch.'); if (weiteVon(einbau.geraet) !== weiteVon(b.einbau.geraet)) throw new Error('Die Geräte sind verschieden breit.'); [einbau.he, b.einbau.he] = [b.einbau.he, einbau.he]; if (b.schrank !== schrank) { schrank.bestueckung = [...schrank.bestueckung.filter(e => e !== einbau), b.einbau]; b.schrank.bestueckung = [...b.schrank.bestueckung.filter(e => e !== b.einbau), einbau]; } return; } muss(geraetVon(p, a.geraet), 'Das neue Gerät'); const f = belegt(p, schrank, [einbau.id]), warum = f.grund(a.geraet); if (warum) throw new Error(warum); if (!f.passt(einbau.he, heDes(p, a.geraet, f.v), a.geraet)) throw new Error('Dafür ist an dieser Stelle zu wenig Platz.'); einbau.geraet = a.geraet; delete einbau.watt; delete einbau.kg; },
  },
  'einbau.ablegen': {
    titel: 'Gerät eingebaut', beschreibung: 'Ein oder mehrere Geräte an eine Höheneinheit legen, neue aus der Bibliothek oder schon eingebaute (auch aus einem anderen Schrank). Ist die Stelle belegt, tauschen gleich hohe Geräte die Plätze, sonst rücken die Nachbarn zur Seite',
    parameter: O({ schrank: SCHRANK, he: I('Unterste Höheneinheit', { minimum: 1 }), teile: L('Geräte von unten nach oben', O({ geraet: GERAET, dhe: I('Abstand zur untersten Höheneinheit', { minimum: 0 }), einbau: T('Kennung, wenn das Gerät schon eingebaut ist'), name: NAME('Bezeichnung'), watt: N('Eigene Leistungsangabe in W', { minimum: 0 }), kg: N('Eigenes Gewicht in kg', { minimum: 0 }), notiz: T('Notiz') }, ['geraet', 'dhe'])), nurFrei: B('Nur auf freie Höheneinheiten legen') }, ['schrank', 'he', 'teile']),
    tun(p, a) {
      const s = muss(schrankVon(p, a.schrank), 'Den Schrank'); for (const t of a.teile) { muss(geraetVon(p, t.geraet), 'Das Gerät'); if (t.einbau) muss(einbauVon(p, t.einbau), 'Das Gerät'); }
      if (s.bestueckung.length + a.teile.filter(t => !t.einbau).length > GRENZEN.einbauten) throw new Error(`Mehr als ${GRENZEN.einbauten} Geräte je Schrank sind nicht möglich.`);
      const r = ablage(p, s, a.teile, a.he, a.nurFrei ? { tauschen: false, platzMachen: false } : {}); if (r.art === 'nein') throw new Error(r.grund);
      if (r.tausch) { const x = einbauVon(p, a.teile[0].einbau), y = einbauVon(p, r.tausch), he = x.einbau.he; x.einbau.he = a.he; y.einbau.he = he; if (x.schrank !== s) { x.schrank.bestueckung = [...x.schrank.bestueckung.filter(e => e !== x.einbau), y.einbau]; s.bestueckung = [...s.bestueckung.filter(e => e !== y.einbau), x.einbau]; x.schrank.bestueckung.sort((e, f) => e.he - f.he); } s.bestueckung.sort((e, f) => e.he - f.he); return { wert: [x.einbau.id], text: '' }; }
      for (const t of a.teile) if (t.einbau) { const x = einbauVon(p, t.einbau); if (x.schrank !== s) { x.schrank.bestueckung = x.schrank.bestueckung.filter(e => e !== x.einbau); s.bestueckung.push(x.einbau); } }
      for (const e of s.bestueckung) if (r.lage.has(e.id)) e.he = r.lage.get(e.id);
      const ids = a.teile.map(t => { if (t.einbau) return t.einbau; const e = neuerEinbau(t.geraet, a.he + t.dhe, { name: (t.name || '').slice(0, 60), ...(t.watt != null ? { watt: t.watt } : {}), ...(t.kg != null ? { kg: t.kg } : {}), ...(t.notiz ? { notiz: t.notiz } : {}) }); s.bestueckung.push(e); return e.id; });
      s.bestueckung.sort((e, f) => e.he - f.he); return { wert: ids, text: '' };
    },
  },
  'einbau.ordnen': {
    titel: 'Geräte geordnet', beschreibung: 'Geräte eines Schranks ordnen: gewicht = Schweres nach unten (Netzwerk und Patchfelder bleiben), unten oder oben = Lücken schließen', parameter: O({ schrank: SCHRANK, wie: W('Art', ['gewicht', 'unten', 'oben']), einbauten: L('Nur diese Einbauten bewegen', T('Einbau')) }, ['schrank', 'wie']),
    tun(p, a) { const s = muss(schrankVon(p, a.schrank), 'Den Schrank'), lage = a.wie === 'gewicht' ? ordnenNachGewicht(p, s) : zusammenruecken(p, s, a.wie, a.einbauten); if (!lage) throw new Error('Die Geräte lassen sich so nicht anordnen.'); if (!lage.size) return { wert: 0, text: a.wie === 'gewicht' ? 'Schweres sitzt schon unten.' : 'Es gibt keine Lücken.' }; for (const e of s.bestueckung) if (lage.has(e.id)) e.he = lage.get(e.id); s.bestueckung.sort((x, y) => x.he - y.he); return { wert: lage.size, text: '' }; },
  },
  'einbau.entfernen': { titel: 'Gerät entfernt', beschreibung: 'Geräte aus Schränken entfernen', parameter: O({ einbauten: L('Kennungen der Einbauten', T('Einbau')) }, ['einbauten']), tun(p, a) { for (const id of a.einbauten) { const { schrank } = muss(einbauVon(p, id), 'Das Gerät'); schrank.bestueckung = schrank.bestueckung.filter(e => e.id !== id); } } },
  'einbau.vorlage': {
    titel: 'Vorlage eingesetzt', beschreibung: `Bestückung durch eine Vorlage ersetzen: ${VORLAGEN.map(([id, n]) => `${id} (${n})`).join(', ')}, usv (nach Last), leer`, parameter: O({ schrank: SCHRANK, vorlage: W('Vorlage', [...VORLAGEN.map(([id]) => id), 'usv', 'leer']), lastKw: N('USV: Last in kW') }, ['schrank', 'vorlage']),
    tun(p, a) { const s = muss(schrankVon(p, a.schrank), 'Den Schrank'), v = bewertung(s.produkt, s.werte).values, f = felderVon(s.produkt, v), fest = planbar(s.produkt).vorbelegt(v); if (a.vorlage !== 'leer' && planbar(s.produkt).weite !== 19) throw new Error('Diese Vorlagen sind für 19 Zoll.'); s.bestueckung = []; const l = a.vorlage === 'leer' ? [] : a.vorlage === 'usv' ? usvBestueckung(f[0] || 0, a.lastKw || 20) : alsEinbauten(vorlage(a.vorlage, { art: 'server', ...v }, f).bestueckung); for (const e of l) if (!fest.some(x => e.he < x.he + x.hoehe && x.he < e.he + heDes(p, e.geraet, v))) s.bestueckung.push(e); },
  },

  'schrank.einlesen': {
    titel: 'Geräteliste eingelesen', beschreibung: 'Schränke aus einer Geräteliste anlegen (kern/einfuhr.js). Geräte ohne passenden neutralen Eintrag werden als eigene Geräte angelegt. Was keinen Platz hat, steht im Text',
    parameter: O({ schraenke: L('Schränke', O({ name: NAME('Name'), einbauten: L('Geräte', O({ he: { type: ['integer', 'null'], description: 'Unterste Höheneinheit' }, hoehe: I('Höheneinheiten', { minimum: 1, maximum: 20 }), geraet: { type: ['string', 'null'], description: 'Neutrales Gerät' }, name: NAME('Bezeichnung'), gruppe: T('Gruppe'), watt: { type: ['number', 'null'], description: 'Leistung in W' }, kg: { type: ['number', 'null'], description: 'Gewicht in kg' }, tiefe: { type: ['number', 'null'], description: 'Tiefe in mm' } }, ['hoehe', 'name'])) }, ['name', 'einbauten'])), werte: FREI('Merkmale der neuen IS-1 Racks') }, ['schraenke']),
    tun(p, a) {
      if (p.schraenke.length + a.schraenke.length > GRENZEN.schraenke) throw new Error('So viele Schränke sind in einem Projekt nicht möglich.');
      const FRONT = { netz: 'switch', patch: 'patch', speicher: 'speicher', strom: 'usv', passiv: 'leer' }, ids = [], ohne = [];
      const eigenes = e => { const da = p.geraete.find(g => g.he === e.hoehe && g.front === (FRONT[e.gruppe] || 'server') && g.name === e.name); return da ? da.id : SCHRANK_BEFEHLE['geraet.neu'].tun(p, { name: e.name, he: e.hoehe, front: FRONT[e.gruppe] || 'server', ...(e.gruppe === 'passiv' ? { netzteile: 0, luft: 'ohne', watt: 0, kg: e.kg ?? 1 } : {}), ...(e.watt != null ? { watt: e.watt } : {}), ...(e.kg != null ? { kg: Math.min(1000, e.kg) } : {}), tiefe: Math.min(1200, Math.max(20, e.tiefe ?? 600)) }); };
      for (const q of a.schraenke) {
        // Steht etwas über HE 43 oder reicht der Platz nicht, wird es das Rack mit 47 HE
        const hoch = Math.max(0, ...q.einbauten.map(e => (e.he || 0) + e.hoehe - 1)), summe = q.einbauten.reduce((n, e) => n + e.hoehe, 0), s = schrankAusVorlage('leer', { name: q.name, werte: { ...(hoch > 43 || summe > 43 ? { hoehe: '2200' } : {}), ...a.werte } }); s.farbe = FARBEN[p.schraenke.length % FARBEN.length]; werteSetzen(s, { pdus: '2' }); p.schraenke.push(s); ids.push(s.id);
        // Erst alles mit fester Höheneinheit, dann der Rest auf freie Plätze
        for (const e of [...q.einbauten].sort((x, y) => (x.he == null) - (y.he == null))) {
          let id = e.geraet && geraetVon(p, e.geraet) ? e.geraet : null; if (!id) { try { id = eigenes(e); } catch { ohne.push(e.name); continue; } }
          const f = belegt(p, s), h = heDes(p, id, f.v), he = e.he != null ? (f.passt(e.he, h, id) && !f.grund(id) ? e.he : 0) : freieStelle(p, s, id); if (!he || s.bestueckung.length >= GRENZEN.einbauten) { ohne.push(e.name); continue; }
          s.bestueckung.push(neuerEinbau(id, he, { name: e.name.slice(0, 60), ...(e.watt != null ? { watt: e.watt } : {}), ...(e.kg != null ? { kg: e.kg } : {}) }));
        }
        s.bestueckung.sort((x, y) => x.he - y.he);
      }
      return { wert: ids, text: ohne.length ? `${ohne.length} ${ohne.length > 1 ? 'Geräte haben' : 'Gerät hat'} keinen Platz bekommen: ${ohne.slice(0, 4).join(', ')}${ohne.length > 4 ? ' …' : ''}.` : '' };
    },
  },

  'geraet.neu': {
    titel: 'Eigenes Gerät angelegt', beschreibung: 'Eigenes IT-Gerät anlegen, das danach in jeden Schrank passt',
    parameter: O({ name: NAME('Bezeichnung'), he: I('Höheneinheiten', { minimum: 1, maximum: 20 }), tiefe: N('Einbautiefe in mm', { minimum: 20, maximum: 1200 }), kg: N('Gewicht in kg', { minimum: 0 }), watt: N('Typische Leistung in W', { minimum: 0 }), wattMax: N('Höchstleistung in W', { minimum: 0 }), netzteile: I('Anzahl Netzteile', { minimum: 0, maximum: 8 }), stecker: W('Anschluss am Gerät', ['c14', 'c20']), gruppe: T('Gruppe in der Bibliothek'), luft: W('Luftrichtung: vh von vorn nach hinten, hv umgekehrt', ['vh', 'hv', 'seite', 'ohne']), farbe: T('Farbe, #RRGGBB'), front: W('Aussehen der Front', GERAET_FRONTEN) }, ['name', 'he']),
    tun(p, a) {
      const Z = '0123456789abcdefghijklmnopqrstuvwxyz', id = [...Z].map(c => `z${c}`).find(x => !p.geraete.some(g => g.id === x)); if (!id) throw new Error('Mehr als 36 eigene Geräte sind nicht möglich.');
      p.geraete.push({ id, name: a.name.slice(0, 60), he: a.he, tiefe: a.tiefe ?? 700, kg: a.kg ?? a.he * 12, watt: a.watt ?? 0, ...(a.wattMax != null ? { wattMax: Math.max(a.wattMax, a.watt ?? 0) } : {}), netzteile: a.netzteile ?? 2, stecker: a.stecker || 'c14', gruppe: a.gruppe || 'Eigene Geräte', luft: a.luft || 'vh', farbe: a.farbe || '#24272B', front: a.front || 'server' }); return id;
    },
  },
  'geraet.aendern': {
    titel: 'Eigenes Gerät geändert', beschreibung: 'Eigenes Gerät ändern', parameter: O({ geraet: T('Kennung (z0 bis zz)'), name: NAME('Bezeichnung'), he: I('Höheneinheiten', { minimum: 1, maximum: 20 }), tiefe: N('Einbautiefe in mm'), kg: N('Gewicht in kg'), watt: N('Typische Leistung in W'), wattMax: N('Höchstleistung in W'), netzteile: I('Netzteile'), stecker: W('Anschluss', ['c14', 'c20']), gruppe: T('Gruppe'), luft: W('Luftrichtung', ['vh', 'hv', 'seite', 'ohne']), farbe: T('Farbe'), front: W('Front', GERAET_FRONTEN) }, ['geraet']),
    tun(p, a) { const g = muss(p.geraete.find(x => x.id === a.geraet), 'Das Gerät'), he = g.he; setzen(g, a, ['name', 'he', 'tiefe', 'kg', 'watt', 'wattMax', 'netzteile', 'stecker', 'gruppe', 'luft', 'farbe', 'front']); if (g.wattMax != null) g.wattMax = Math.max(g.wattMax, g.watt); if (g.he !== he || a.tiefe !== undefined) { const raus = p.schraenke.flatMap(s => (s.bestueckung.some(e => e.geraet === g.id) ? geraetNachziehen(p, s, g.id) : [])); if (raus.length) return { wert: g.id, text: `${raus.length} Mal passt das Gerät nicht mehr und wurde entfernt.` }; } return g.id; },
  },
  'geraet.loeschen': { titel: 'Eigenes Gerät gelöscht', beschreibung: 'Eigenes Gerät löschen, auch aus allen Schränken', parameter: O({ geraet: T('Kennung') }, ['geraet']), tun(p, a) { p.geraete = p.geraete.filter(g => g.id !== a.geraet); for (const s of p.schraenke) s.bestueckung = s.bestueckung.filter(e => e.geraet !== a.geraet); } },
};
