/* Befehle zu Schränken, ihrer Bestückung und eigenen Geräten */
import { FARBEN, GERAET_FRONTEN, GRENZEN, RACK_IM_RAUM, einbauVon, geraetVon, neueId, neuerEinbau, neuerSchrank, orteVon, platzVon, schrankVon } from '../modell.js';
import { SCHRANK_VORLAGEN, alsEinbauten, schrankAusVorlage, usvBestueckung } from '../vorlagen.js';
import { felderVon } from '../bruecke.js';
import { bewertung } from '../produkte.js';
import { TECHNIK, feldlage, grundGegen, passtInFeld, techVon, weiteVon } from '../technik.js';
import { PLANBAR, SCHRANKARTEN, planbar } from '../../../werkzeug/bau/planbar.js';
import { VORLAGEN, heVon, schreiben, vorlage } from '../../../werkzeug/bau/belegung.js';
import { O, T, N, I, B, W, L, FREI, muss, setzen } from './schema.js';

const SCHRANK = T('Kennung des Schranks'), GERAET = T('Kennung des Geräts oder Einbaus, z. B. „sa“');
const heDes = (p, id) => p.geraete.find(g => g.id === id)?.he ?? techVon(id)?.he ?? heVon(id);
/** Belegte Höheneinheiten eines Schranks; ohne = Kennungen, die nicht zählen */
function belegt(p, s, ohne = []) {
  const eintrag = planbar(s.produkt), v = bewertung(s.produkt, s.werte).values, felder = feldlage(eintrag, v), n = felder.reduce((a, f) => a + f.n, 0), voll = Array(n + 2).fill(false);
  for (const f of eintrag.vorbelegt(v)) for (let i = f.he; i < f.he + f.hoehe; i++) voll[i] = true;
  for (const e of s.bestueckung) if (!ohne.includes(e.id)) for (let i = e.he; i < e.he + heDes(p, e.geraet); i++) voll[i] = true;
  /** Passt ein Gerät mit h Höheneinheiten ab he? Es muss frei sein, in einem Feld liegen und zur Einbauweite passen */
  const passt = (he, h, id) => { const f = felder.find(x => he >= x.start && he + h <= x.start + x.n); if (!f || !passtInFeld(eintrag, f, id)) return false; for (let i = he; i < he + h; i++) if (voll[i]) return false; return true; };
  /** Warum das Gerät hier grundsätzlich nicht geht, sonst '' */
  const grund = id => grundGegen(eintrag, v, id);
  return { n, voll, passt, grund };
}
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
  for (const e of alle) { const h = heDes(p, e.geraet), f = belegt(p, s); let he = e.he; if (f.grund(e.geraet)) { raus.push(e); continue; } if (!f.passt(he, h, e.geraet)) { he = 0; for (let i = f.n - h + 1; i >= 1; i--) if (f.passt(i, h, e.geraet)) { he = i; break; } } if (he) s.bestueckung.push({ ...e, he }); else raus.push(e); }
  return raus;
}

export const SCHRANK_BEFEHLE = {
  'schrank.neu': {
    titel: 'Schrank angelegt', beschreibung: `Neuen Schranktyp anlegen, leer, aus einem Produkt oder aus einer Vorlage (IS-1 Rack): ${SCHRANK_VORLAGEN.map(v => `${v.id} (${v.name})`).join(', ')}. Der Typ steht danach zum Aufstellen bereit`,
    parameter: O({ name: T('Name'), vorlage: W('Vorlage', SCHRANK_VORLAGEN.map(v => v.id)), produkt: W('Produkt', SCHRANKARTEN.map(e => e.id)), werte: FREI('Merkmale des Produkts, z. B. { "hoehe": "2200" }'), farbe: T('Farbe im Plan, #RRGGBB'), lastKw: N('USV-Rack: Last in kW') }),
    tun(p, a) {
      if (p.schraenke.length >= GRENZEN.schraenke) throw new Error('Mehr Schranktypen sind in einem Projekt nicht möglich.');
      const s = a.vorlage || !a.produkt ? schrankAusVorlage(a.vorlage || 'leer', { werte: a.werte || {}, name: a.name, lastKw: a.lastKw }) : neuerSchrank({ name: a.name || PLANBAR[a.produkt].name, produkt: a.produkt, werte: a.produkt === 'is1-rack' ? { ...RACK_IM_RAUM } : {} });
      s.farbe = /^#[0-9a-f]{6}$/i.test(a.farbe || '') ? a.farbe : a.vorlage ? s.farbe : FARBEN[p.schraenke.length % FARBEN.length]; const h = werteSetzen(s, a.werte || {}); angleichen(s); p.schraenke.push(s); return { wert: s.id, text: h.join(' ') };
    },
  },
  'schrank.aendern': {
    titel: 'Schrank geändert', beschreibung: 'Name, Planfarbe, Notiz oder Merkmale eines Schranktyps ändern. Gilt für alle Exemplare',
    parameter: O({ schrank: SCHRANK, name: T('Name'), farbe: T('Farbe im Plan'), notiz: T('Notiz'), werte: FREI('Merkmale, die sich ändern'), auto: O({ pdu: B('PDU nach Last wählen'), blenden: B('Freie HE mit Blindblenden schließen') }) }, ['schrank']),
    tun(p, a) {
      const s = muss(schrankVon(p, a.schrank), 'Den Schrank'); setzen(s, a, ['name', 'farbe', 'notiz']); if (a.auto) Object.assign(s.auto, a.auto); if (!a.werte) return { wert: s.id, text: '' };
      const h = werteSetzen(s, a.werte), raus = nachziehen(p, s); angleichen(s, a.werte); if (raus.length) h.push(`${raus.length} ${raus.length > 1 ? 'Geräte passen' : 'Gerät passt'} nicht mehr hinein: ${raus.map(e => e.name || geraetVon(p, e.geraet)?.name).join(', ')}.`); return { wert: s.id, text: h.join(' ') };
    },
  },
  'schrank.kopieren': {
    titel: 'Schrank kopiert', beschreibung: 'Schranktyp kopieren. Mit platz bekommt nur dieser Platz die Kopie (Einzelstück)', parameter: O({ schrank: SCHRANK, name: T('Name der Kopie'), platz: T('Platz, der die Kopie bekommt') }, ['schrank']),
    tun(p, a) { const s = muss(schrankVon(p, a.schrank), 'Den Schrank'), k = structuredClone(s); k.id = neueId('s'); k.name = a.name || `${s.name} 2`; k.bestueckung.forEach(e => { e.id = neueId('e'); }); p.schraenke.splice(p.schraenke.indexOf(s) + 1, 0, k); if (a.platz) muss(platzVon(p, a.platz), 'Den Platz').platz.typ = k.id; return k.id; },
  },
  'schrank.loeschen': {
    titel: 'Schrank gelöscht', beschreibung: 'Schranktyp löschen. Steht er noch in Räumen, muss ersatz einen anderen Typ nennen oder mitExemplaren gesetzt sein', parameter: O({ schrank: SCHRANK, ersatz: T('Schranktyp, der stattdessen dort steht'), mitExemplaren: B('Exemplare in den Räumen auch entfernen') }, ['schrank']),
    tun(p, a) {
      const s = muss(schrankVon(p, a.schrank), 'Den Schrank'), orte = orteVon(p, s.id); if (orte.length && !a.ersatz && !a.mitExemplaren) throw new Error(`${s.name} steht noch ${orte.length} Mal in den Räumen.`); const e = a.ersatz ? muss(schrankVon(p, a.ersatz), 'Den Ersatz').id : null;
      for (const r of p.raeume) { for (const q of r.reihen) { if (e) for (const t of q.plaetze) { if (t.typ === s.id) t.typ = e; } else q.plaetze = q.plaetze.map(t => (t.typ === s.id ? { ...t, typ: 'L' } : t)); } r.reihen = r.reihen.filter(q => q.plaetze.some(t => t.typ !== 'L')); r.objekte = r.objekte.flatMap(o => (o.schrank !== s.id ? [o] : e ? [{ ...o, schrank: e }] : [])); } p.schraenke = p.schraenke.filter(x => x !== s);
    },
  },

  'einbau.setzen': {
    titel: 'Gerät eingebaut', beschreibung: 'Gerät oder SCHÄFER-Einbau in einen Schrank setzen. he = unterste Höheneinheit (1 = unten). Ohne he an die nächste freie Stelle: von unten, mit vonOben von oben',
    parameter: O({ schrank: SCHRANK, geraet: GERAET, he: I('Unterste Höheneinheit', { minimum: 1 }), anzahl: I('Anzahl übereinander', { minimum: 1, maximum: 48 }), vonOben: B('Freien Platz von oben suchen'), name: T('Bezeichnung, z. B. „ESX 01“'), watt: N('Eigene Leistungsangabe in W', { minimum: 0 }), kg: N('Eigenes Gewicht in kg', { minimum: 0 }) }, ['schrank', 'geraet']),
    tun(p, a) {
      const s = muss(schrankVon(p, a.schrank), 'Den Schrank'), g = muss(geraetVon(p, a.geraet), 'Das Gerät'), h = heDes(p, a.geraet), n = a.anzahl || 1; let erste = null, he = a.he;
      for (let i = 0; i < n; i++) { const f = belegt(p, s); const warum = f.grund(a.geraet); if (warum) throw new Error(`${g.name} passt nicht: ${warum}`); if (he == null) { for (let u = 1; u <= f.n; u++) { const v = a.vonOben ? f.n - h + 2 - u : u; if (f.passt(v, h, a.geraet)) { he = v; break; } } if (he == null) throw new Error(`Für ${g.name} ist kein Platz mehr frei.`); } if (!f.passt(he, h, a.geraet)) throw new Error(`HE ${he}${h > 1 ? ` bis ${he + h - 1}` : ''} ist nicht frei.`);
        const e = neuerEinbau(a.geraet, he, { name: a.name ? (n > 1 ? `${a.name} ${i + 1}` : a.name) : '', ...(a.watt != null ? { watt: a.watt } : {}), ...(a.kg != null ? { kg: a.kg } : {}) }); s.bestueckung.push(e); erste ||= e.id; he = a.he == null ? null : he + h; }
      s.bestueckung.sort((x, y) => x.he - y.he); return erste;
    },
  },
  'einbau.aendern': {
    titel: 'Gerät geändert', beschreibung: 'Eingebautes Gerät verschieben, benennen oder mit eigener Leistung versehen. watt oder kg null = Richtwert',
    parameter: O({ einbau: T('Kennung des Einbaus'), he: I('Unterste Höheneinheit', { minimum: 1 }), schrank: T('In diesen Schrank umsetzen'), name: T('Bezeichnung'), watt: { type: ['number', 'null'], description: 'Leistung in W' }, kg: { type: ['number', 'null'], description: 'Gewicht in kg' }, notiz: T('Notiz') }, ['einbau']),
    tun(p, a) {
      const { schrank, einbau } = muss(einbauVon(p, a.einbau), 'Das Gerät'), ziel = a.schrank ? muss(schrankVon(p, a.schrank), 'Den Schrank') : schrank, h = heDes(p, einbau.geraet);
      if (a.he != null || ziel !== schrank) { const he = a.he ?? einbau.he, f = belegt(p, ziel, [einbau.id]), warum = f.grund(einbau.geraet); if (warum) throw new Error(warum); if (!f.passt(he, h, einbau.geraet)) throw new Error(`HE ${he}${h > 1 ? ` bis ${he + h - 1}` : ''} ist nicht frei.`); einbau.he = he; if (ziel !== schrank) { schrank.bestueckung = schrank.bestueckung.filter(e => e !== einbau); ziel.bestueckung.push(einbau); } ziel.bestueckung.sort((x, y) => x.he - y.he); }
      setzen(einbau, a, ['name', 'notiz']); for (const k of ['watt', 'kg']) if (k in a) { if (a[k] == null) delete einbau[k]; else einbau[k] = a[k]; }
    },
  },
  'einbau.tauschen': {
    titel: 'Geräte getauscht', beschreibung: 'Gerät gegen ein anderes mit höchstens gleicher Höhe tauschen, oder zwei eingebaute Geräte gleicher Höhe die Plätze wechseln lassen', parameter: O({ einbau: T('Kennung des Einbaus'), geraet: T('Neues Gerät'), mit: T('Anderer Einbau') }, ['einbau']),
    tun(p, a) { const { schrank, einbau } = muss(einbauVon(p, a.einbau), 'Das Gerät'); if (a.mit) { const b = muss(einbauVon(p, a.mit), 'Das Gerät'); if (heDes(p, einbau.geraet) !== heDes(p, b.einbau.geraet)) throw new Error('Die Geräte sind verschieden hoch.'); if (weiteVon(einbau.geraet) !== weiteVon(b.einbau.geraet)) throw new Error('Die Geräte sind verschieden breit.'); [einbau.he, b.einbau.he] = [b.einbau.he, einbau.he]; if (b.schrank !== schrank) { schrank.bestueckung = [...schrank.bestueckung.filter(e => e !== einbau), b.einbau]; b.schrank.bestueckung = [...b.schrank.bestueckung.filter(e => e !== b.einbau), einbau]; } return; } muss(geraetVon(p, a.geraet), 'Das neue Gerät'); const f = belegt(p, schrank, [einbau.id]), warum = f.grund(a.geraet); if (warum) throw new Error(warum); if (!f.passt(einbau.he, heDes(p, a.geraet), a.geraet)) throw new Error('Dafür ist an dieser Stelle zu wenig Platz.'); einbau.geraet = a.geraet; delete einbau.watt; delete einbau.kg; },
  },
  'einbau.entfernen': { titel: 'Gerät entfernt', beschreibung: 'Geräte aus Schränken entfernen', parameter: O({ einbauten: L('Kennungen der Einbauten', T('Einbau')) }, ['einbauten']), tun(p, a) { for (const id of a.einbauten) { const { schrank } = muss(einbauVon(p, id), 'Das Gerät'); schrank.bestueckung = schrank.bestueckung.filter(e => e.id !== id); } } },
  'einbau.vorlage': {
    titel: 'Vorlage eingesetzt', beschreibung: `Bestückung durch eine Vorlage ersetzen: ${VORLAGEN.map(([id, n]) => `${id} (${n})`).join(', ')}, usv (nach Last), leer`, parameter: O({ schrank: SCHRANK, vorlage: W('Vorlage', [...VORLAGEN.map(([id]) => id), 'usv', 'leer']), lastKw: N('USV: Last in kW') }, ['schrank', 'vorlage']),
    tun(p, a) { const s = muss(schrankVon(p, a.schrank), 'Den Schrank'), v = bewertung(s.produkt, s.werte).values, f = felderVon(s.produkt, v), fest = planbar(s.produkt).vorbelegt(v); if (a.vorlage !== 'leer' && planbar(s.produkt).weite !== 19) throw new Error('Diese Vorlagen sind für 19 Zoll.'); s.bestueckung = []; const l = a.vorlage === 'leer' ? [] : a.vorlage === 'usv' ? usvBestueckung(f[0] || 0, a.lastKw || 20) : alsEinbauten(vorlage(a.vorlage, { art: 'server', ...v }, f).bestueckung); for (const e of l) if (!fest.some(x => e.he < x.he + x.hoehe && x.he < e.he + heDes(p, e.geraet))) s.bestueckung.push(e); },
  },

  'geraet.neu': {
    titel: 'Eigenes Gerät angelegt', beschreibung: 'Eigenes IT-Gerät anlegen, das danach in jeden Schrank passt',
    parameter: O({ name: T('Bezeichnung'), he: I('Höheneinheiten', { minimum: 1, maximum: 20 }), tiefe: N('Einbautiefe in mm', { minimum: 20, maximum: 1200 }), kg: N('Gewicht in kg', { minimum: 0 }), watt: N('Typische Leistung in W', { minimum: 0 }), wattMax: N('Höchstleistung in W', { minimum: 0 }), netzteile: I('Anzahl Netzteile', { minimum: 0, maximum: 8 }), stecker: W('Anschluss am Gerät', ['c14', 'c20']), gruppe: T('Gruppe in der Bibliothek'), luft: W('Luftrichtung: vh von vorn nach hinten, hv umgekehrt', ['vh', 'hv', 'seite', 'ohne']), farbe: T('Farbe, #RRGGBB'), front: W('Aussehen der Front', GERAET_FRONTEN) }, ['name', 'he']),
    tun(p, a) {
      const Z = '0123456789abcdefghijklmnopqrstuvwxyz', id = [...Z].map(c => `z${c}`).find(x => !p.geraete.some(g => g.id === x)); if (!id) throw new Error('Mehr als 36 eigene Geräte sind nicht möglich.');
      p.geraete.push({ id, name: a.name.slice(0, 60), he: a.he, tiefe: a.tiefe ?? 700, kg: a.kg ?? a.he * 12, watt: a.watt ?? 0, ...(a.wattMax != null ? { wattMax: a.wattMax } : {}), netzteile: a.netzteile ?? 2, stecker: a.stecker || 'c14', gruppe: a.gruppe || 'Eigene Geräte', luft: a.luft || 'vh', farbe: a.farbe || '#24272B', front: a.front || 'server' }); return id;
    },
  },
  'geraet.aendern': {
    titel: 'Eigenes Gerät geändert', beschreibung: 'Eigenes Gerät ändern', parameter: O({ geraet: T('Kennung (z0 bis zz)'), name: T('Bezeichnung'), he: I('Höheneinheiten', { minimum: 1, maximum: 20 }), tiefe: N('Einbautiefe in mm'), kg: N('Gewicht in kg'), watt: N('Typische Leistung in W'), wattMax: N('Höchstleistung in W'), netzteile: I('Netzteile'), stecker: W('Anschluss', ['c14', 'c20']), gruppe: T('Gruppe'), luft: W('Luftrichtung', ['vh', 'hv', 'seite', 'ohne']), farbe: T('Farbe'), front: W('Front', GERAET_FRONTEN) }, ['geraet']),
    tun(p, a) { const g = muss(p.geraete.find(x => x.id === a.geraet), 'Das Gerät'), he = g.he; setzen(g, a, ['name', 'he', 'tiefe', 'kg', 'watt', 'wattMax', 'netzteile', 'stecker', 'gruppe', 'luft', 'farbe', 'front']); if (g.he !== he) { const raus = p.schraenke.flatMap(s => (s.bestueckung.some(e => e.geraet === g.id) ? nachziehen(p, s) : [])); if (raus.length) return { wert: g.id, text: `${raus.length} Mal passt das Gerät nicht mehr und wurde entfernt.` }; } return g.id; },
  },
  'geraet.loeschen': { titel: 'Eigenes Gerät gelöscht', beschreibung: 'Eigenes Gerät löschen, auch aus allen Schränken', parameter: O({ geraet: T('Kennung') }, ['geraet']), tun(p, a) { p.geraete = p.geraete.filter(g => g.id !== a.geraet); for (const s of p.schraenke) s.bestueckung = s.bestueckung.filter(e => e.geraet !== a.geraet); } },
};
