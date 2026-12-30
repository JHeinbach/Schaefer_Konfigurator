/* =====================================================================
   Einfuhr: Gerätelisten aus Excel oder CSV lesen und in Schränke übersetzen
   ---------------------------------------------------------------------
   tabelleLesen(text)          Tabelle aus der Zwischenablage oder einer CSV-Datei → [[Zelle …] …]. Trennzeichen (Tab, ; oder ,) wird erkannt
   spaltenErkennen(kopf)       Überschriften → { schrank: 0, he: 2, … }; -1 = nicht gefunden
   listeDeuten(zeilen, o)      → { schraenke: [{ name, einbauten: [Einbau …] }], hinweise: [Text …], spalten, kopf }
                               Einbau: { zeile, he | null, hoehe, geraet | null, name, gruppe, watt, kg, tiefe }
   Marken aus der Liste stehen nur im Namen des Einbaus. Gezeichnet wird immer das neutrale Gerät gleicher Art und Höhe. Gibt es keines,
   legt der Befehl „schrank.einlesen“ ein eigenes Gerät an.
   ===================================================================== */
import { TECHNIK } from './technik.js';

export const SPALTEN = {
  schrank: { name: 'Schrank', worte: ['schrank', 'rack', 'cabinet', 'schrankname', 'rackname'] },
  he: { name: 'Unterste HE', worte: ['position', 'pos', 'he position', 'start he', 'von he', 'unterste he', 'u position', 'slot', 'einbauplatz', 'he nr', 'rack unit', 'unit'] },
  hoehe: { name: 'Höhe in HE', worte: ['hohe', 'hoehe', 'hohe he', 'anzahl he', 'hoheneinheiten', 'height', 'u height', 'size', 'grosse', 'bauhohe'] },
  name: { name: 'Bezeichnung', worte: ['bezeichnung', 'name', 'hostname', 'geratename', 'gerat', 'device', 'label', 'asset'] },
  modell: { name: 'Typ oder Modell', worte: ['modell', 'typ', 'type', 'model', 'produkt', 'hersteller', 'beschreibung', 'geratetyp', 'art', 'rolle', 'role', 'kategorie'] },
  watt: { name: 'Leistung in W', worte: ['leistung', 'watt', 'power', 'w', 'leistung w', 'verbrauch', 'leistungsaufnahme'] },
  kg: { name: 'Gewicht in kg', worte: ['gewicht', 'kg', 'weight', 'gewicht kg'] },
  tiefe: { name: 'Tiefe in mm', worte: ['tiefe', 'depth', 'einbautiefe', 'tiefe mm'] },
};
const glatt = t => String(t ?? '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, ' ').trim();

export function tabelleLesen(text) {
  const t = String(text || '').replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
  const erste = t.split('\n').find(z => z.trim()) || '';
  const trenner = ['\t', ';', ','].map(c => [c, erste.split(c).length]).sort((a, b) => b[1] - a[1])[0][0];
  const zeilen = [[]];
  let zelle = '';
  let innen = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (innen) {
      if (c === '"' && t[i + 1] === '"') { zelle += '"'; i++; } else if (c === '"') innen = false; else zelle += c;
    } else if (c === '"' && !zelle.trim()) { innen = true; zelle = ''; } else if (c === trenner || c === '\n') {
      zeilen.at(-1).push(zelle.trim());
      zelle = '';
      if (c === '\n') zeilen.push([]);
    } else zelle += c;
  }
  zeilen.at(-1).push(zelle.trim());
  return zeilen.filter(z => z.some(Boolean)).slice(0, 5000);
}

export function spaltenErkennen(kopf) {
  const l = kopf.map(glatt), aus = Object.fromEntries(Object.keys(SPALTEN).map(k => [k, -1]));
  const frei = i => !Object.values(aus).includes(i);
  // Erst genaue Treffer, dann Überschriften, in denen ein Wort vorkommt
  for (const genau of [true, false]) for (const [k, { worte }] of Object.entries(SPALTEN)) {
    if (aus[k] >= 0) continue;
    aus[k] = l.findIndex((t, i) => t && frei(i) && worte.some(w => (genau ? t === w : w.length > 2 && ` ${t} `.includes(` ${w} `))));
  }
  // „HE“ oder „U“ allein: neben einer Höhe die Position, sonst ebenfalls die Position, denn die steht häufiger in Listen
  if (aus.he < 0) aus.he = l.findIndex((t, i) => frei(i) && ['he', 'u', 'ru'].includes(t));
  if (aus.hoehe < 0) aus.hoehe = l.findIndex((t, i) => frei(i) && ['he', 'u', 'ru'].includes(t));
  return aus;
}

/** Art des Geräts aus Name und Modell: Schlüssel aus GRUPPEN, „passiv“ = Teil ohne Strom */
const ARTEN = [
  ['passiv', ['blindblende', 'blindplatte', 'blende', 'leerfeld', 'leerplatte', 'leerplatz', 'reserve', 'fachboden', 'ablageboden', 'schublade', 'kabelfuhrung', 'kabelmanagement', 'kabelmanager', 'burste', 'burstenleiste', 'cable management', 'blanking', 'shelf unit', 'blank']],
  ['patch', ['patch', 'lwl', 'spleiss', 'rangier', 'panel', 'odf']], ['ki', ['gpu', 'dgx', 'hgx', 'beschleuniger']], ['strom', ['usv', 'ups', 'pdu', 'ats', 'batterie', 'steckdose']],
  ['netz', ['switch', 'router', 'firewall', 'nexus', 'catalyst', 'loadbalancer', 'wlan', 'gateway', 'kvm', 'leaf', 'spine', 'aruba', 'fortigate']],
  ['speicher', ['storage', 'nas', 'san', 'speicher', 'jbod', 'disk', 'tape', 'band', 'shelf', 'netapp', 'array', 'powervault']], ['server', ['server', 'esx', 'host', 'proliant', 'poweredge', 'node', 'blade', 'backup', 'vm', 'sql', 'db']],
];
export function artVon(...texte) {
  const t = glatt(texte.join(' '));
  // Kurze Wörter nur als ganzes Wort („Backups“ ist keine USV, „Sandbox“ kein SAN), längere auch in Zusammensetzungen („Kernswitch“)
  const trifft = w => (w.length <= 3 ? ` ${t.replace(/\d+/g, ' ')} `.replace(/ +/g, ' ').includes(` ${w} `) : w.length === 4 ? ` ${t}`.includes(` ${w}`) : t.includes(w));
  return ARTEN.find(([, worte]) => worte.some(trifft))?.[0] || 'server';
}
/** Neutrales Gerät gleicher Art und Höhe, das erste der Bibliothek ist das übliche. null = keines. Leistung und Gewicht bringt die Liste selbst mit */
export const passendesGeraet = (gruppe, he) => Object.entries(TECHNIK).find(([, t]) => !t.eigen && t.gruppe === gruppe && t.he === he)?.[0] || null;

/** Leistung aus einer Zelle in W: „1,2 kW“ → 1200, „1 200 W“ → 1200, „2x800W“ → 800 (zwei Netzteile, eines trägt die Last). kopf: Überschrift, falls die Einheit dort steht */
export function wattAus(t, kopf = '') {
  const s = String(t ?? '').replace(/(\d)[\s\u00a0\u202f'](?=\d{3}(\D|$))/g, '$1'), mal = /^\s*\d+\s*[x×*]\s*(?=\d)/i.exec(s), n = zahlAus(mal ? s.slice(mal[0].length) : s);
  if (n == null) return null;
  const kilo = /\bk\s?(w|va)\b|\dk(w|va)\b/i, einheit = /(\d|\b)\s*(w|va|watt)\b/i;
  return kilo.test(s) || (!einheit.test(s) && kilo.test(String(kopf).replace(/[\[\]()/]/g, ' '))) ? n * 1000 : n;
}
/** Zahl aus einer Zelle: „1.200 W“, „12,5“, „HE 14“, „U7-U8“ → erste Zahl */
export function zahlAus(t) {
  const m = /-?\d[\d.,]*/.exec(String(t ?? ''));
  if (!m) return null;
  let s = m[0].replace(/[.,]$/, '');
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s) && s.includes('.')) s = s.replace(/,/g, '');
  else s = s.replace(',', '.');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
/** „7-8“ oder „U7 bis U8“ → { von: 7, bis: 8 } */
function bereich(t) {
  const l = [...String(t ?? '').matchAll(/\d+/g)].map(m => Number(m[0]));
  return l.length >= 2 && l[1] !== l[0] && Math.abs(l[1] - l[0]) < 20 ? { von: Math.min(l[0], l[1]), bis: Math.max(l[0], l[1]) } : { von: l[0] ?? null, bis: null };
}

export function listeDeuten(zeilen, { spalten = null } = {}) {
  const hinweise = [];
  if (!zeilen.length) return { schraenke: [], hinweise: ['Die Liste ist leer.'], spalten: spaltenErkennen([]), kopf: [] };
  const [kopf, ...rest] = zeilen, s = spalten || spaltenErkennen(kopf);
  if (s.name < 0 && s.modell < 0) return { schraenke: [], hinweise: ['Keine Spalte mit der Bezeichnung der Geräte gefunden.'], spalten: s, kopf };
  const je = new Map(), wert = (z, k) => (s[k] >= 0 ? z[s[k]] ?? '' : '');
  let letzter = '';
  let ohneOrt = 0;
  rest.forEach((z, i) => {
    const name = wert(z, 'name'), modell = wert(z, 'modell');
    if (!name && !modell) return;
    // Verbundene Zellen in Excel: Der Schrank steht nur in der ersten Zeile
    letzter = wert(z, 'schrank') || letzter;
    const ort = bereich(wert(z, 'he')), genannt = zahlAus(wert(z, 'hoehe')), hoehe = Math.min(20, Math.max(1, Math.round(genannt ?? (ort.bis ? ort.bis - ort.von + 1 : Number(/(\d+)\s*(?:he|u)\b/i.exec(`${modell} ${name}`)?.[1]) || 1))));
    const watt = wattAus(wert(z, 'watt'), s.watt >= 0 ? kopf[s.watt] : ''), kg = zahlAus(wert(z, 'kg')), tiefe = zahlAus(wert(z, 'tiefe')), gruppe = artVon(modell, name);
    if (ort.von == null) ohneOrt++;
    const schrank = letzter || 'Schrank aus der Liste';
    if (!je.has(schrank)) je.set(schrank, []);
    je.get(schrank).push({
      zeile: i + 2, he: ort.von, hoehe, geraet: gruppe === 'passiv' ? null : passendesGeraet(gruppe, hoehe), name: (name && modell && glatt(name) !== glatt(modell) ? `${name}, ${modell}` : name || modell).slice(0, 60), gruppe,
      watt: watt != null && watt >= 0 ? watt : gruppe === 'passiv' ? 0 : null, kg: kg != null && kg >= 0 ? kg : null, tiefe: tiefe != null && tiefe > 0 ? tiefe : null,
    });
  });
  if (!je.size) hinweise.push('Keine Geräte gefunden.');
  if (ohneOrt) hinweise.push(`${ohneOrt === 1 ? 'Ein Gerät hat' : `${ohneOrt} Geräte haben`} keine Höheneinheit und ${ohneOrt === 1 ? 'kommt' : 'kommen'} auf den nächsten freien Platz.`);
  return { schraenke: [...je].map(([name, einbauten]) => ({ name: name.slice(0, 60), einbauten })), hinweise, spalten: s, kopf };
}
