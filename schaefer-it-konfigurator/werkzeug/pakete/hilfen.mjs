/* Bausteine für die Produktdefinitionen (werkzeug/pakete/<id>/def.mjs) */
/** Merkmal mit Werten [[id, Name, zusatz?, weitere?] …] */
export const wahl = (id, name, group, start, werte, rest = {}) => ({ id, name, group, default: String(start), values: werte.map(w => { const [i, n, zusatz, mehr] = Array.isArray(w) ? w : [w, String(w)]; return { id: String(i), name: n, code: String(i), ...(zusatz ? { zusatz } : {}), ...(mehr || {}) }; }), ...rest });
export const menge = (id, name, group, max, start = 0, rest = {}) => ({ id, name, group, type: 'quantity', min: 0, max, step: 1, default: start, unit: 'Stück', ...rest });
export const mm = v => `${Number(v).toLocaleString('de-DE')} mm`;
export const FARBE = (start = '7035') => wahl('farbe', 'Farbe', 'masse', start, [['7035', 'Lichtgrau (RAL 7035)'], ['9005', 'Tiefschwarz (RAL 9005)']]);
const teilmengen = l => l.reduce((s, x) => [...s, ...s.map(t => [...t, x])], [[]]).sort((a, b) => a.length - b.length);
/** Regeln aus einer Liste lieferbarer Ausführungen: rows [{ merkmal: wert }], reihenfolge = Merkmale vom wichtigsten zum letzten. Ein späteres Merkmal richtet sich nach den früheren. */
export function regelnAus(chars, rows, reihenfolge, grund) {
  const regeln = []; reihenfolge.forEach((c, i) => { if (!i) return; const char = chars.find(x => x.id === c), alle = char.values.map(v => v.id), vor = reihenfolge.slice(0, i), menge = new Map(), key = (r, l) => l.map(k => r[k]).join('|');
    for (const r of rows) { const k = key(r, vor); if (!menge.has(k)) menge.set(k, { r, s: new Set() }); menge.get(k).s.add(r[c]); }
    const satz = s => alle.filter(v => s.has(v)).join(','); let s0 = null;
    for (const t of teilmengen(vor)) { const m = new Map(); if ([...menge.values()].every(({ r, s }) => { const k = key(r, t), v = satz(s); if (m.has(k)) return m.get(k).v === v; m.set(k, { v, r }); return true; })) { s0 = { t, m }; break; } }
    let l = [...s0.m.values()].filter(({ v }) => v !== alle.join(',')).map(({ v, r }) => ({ v, w: Object.fromEntries(s0.t.map(k => [k, [r[k]]])) }));
    for (const k of s0.t) { const neu = []; for (const e of l) { const p = neu.find(n => n.v === e.v && s0.t.every(j => j === k || n.w[j].join() === e.w[j].join())); if (p) p.w[k].push(...e.w[k]); else neu.push(e); } l = neu; }
    for (const e of l) { const only = e.v.split(','); regeln.push({ when: s0.t.map(k => ({ c: k, in: e.w[k] })).filter(x => x.in.length < chars.find(q => q.id === x.c).values.length), then: { c, only }, message: grund || `${char.name}: mit dieser Auswahl laut Katalog ${only.map(v => char.values.find(q => q.id === v).name).join(' oder ')}.` }); } });
  return regeln;
}
/** Artikelposition: rows [{ v, sap }] */
export const position = (id, name, keys, rows, rest = {}) => ({ id, role: 'option', name, qty: 1, keys, rows: rows.map(r => ({ v: r.v, sap: r.sap, price: null })), ...rest });
export const einzel = (id, name, sap, when, rest = {}) => ({ id, role: 'option', name, qty: 1, sap, text: name, when, ...rest });
/** Dokumentenschublade 1 HE nur bis 640 mm Ebenenabstand (Rack-Katalog S. 85): In tieferen Schränken wird daraus die mit 2 HE */
export const schubladeRegel = tiefen => ({ when: [{ c: 'tiefe', in: tiefen }, { c: 'schublade', in: ['1'] }], then: { c: 'schublade', set: '2' }, message: 'Die Schublade mit 1 HE passt nur bis 640 mm Abstand der 19-Zoll-Ebenen, das sind Schränke bis 800 mm Tiefe.' });
/** Der vertikale Kabelmanager braucht vorn 162 mm bis zur Tür (Rack-Katalog S. 33), ab Werk sind es 112 mm: Hinweis für die Fertigung */
export const managerHinweis = (when, group) => einzel('rangierraum', 'Vordere 19-Zoll-Ebene 162 mm hinter der Vorderkante einbauen (Kabelmanager)', '', when, { group, missing: 'ignore' });
/** Kopf für alle Pakete; Raum „Rechenzentrum“ liegt jedem Paket bei */
export const kopf = o => ({ format: 1, bereich: 'it', umgebung: 'rechenzentrum', umgebungen: ['rechenzentrum', 'beton'], raeume: [{ id: 'rechenzentrum', name: 'Rechenzentrum', datei: 'modelle/rechenzentrum.glb', farbe: '#C9CED3' }], start: {}, rules: [], positions: [], ...o });
/** Tabellentext → Zeilen: je Zeile Felder durch | getrennt */
export const zeilen = t => t.trim().split('\n').map(z => z.split('|').map(x => x.trim()));
