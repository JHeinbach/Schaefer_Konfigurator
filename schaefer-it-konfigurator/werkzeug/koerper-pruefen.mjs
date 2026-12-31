/* =====================================================================
   Körperprüfung: Kein Teil steckt in einem anderen, keine Tür stößt an
   ---------------------------------------------------------------------
   Aufruf: npm run koerper [-- is1-rack px-rack geraete raum … --alle --liste]
     ohne Angabe  alle Produkte, alle Geräte im Rack und alle Raumvorlagen
     --alle       mehr Ausführungen je Produkt (dauert länger) · --liste zeigt auch die erlaubten Paare · --teil=1/4 für mehrere Rechner
   Je Produkt kommt jeder Wert jedes Merkmals mindestens einmal vor, reihum gemischt. Geprüft wird mit geschlossenen Türen, dann öffnet jede Tür
   einzeln, am Ende stehen alle Türen und Auszüge zugleich offen. Räume: jeder Schrank, Kühler und Aufbau gegen seine Nachbarn, Türen zu, halb und ganz offen.
   Messung: koerper.mjs · erlaubte Paare mit Grund: koerper-erlaubt.mjs · Kabel: durchdringung.mjs
   ===================================================================== */
import os from 'node:os';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { ERLAUBT, BEKANNT } from './koerper-erlaubt.mjs';

registerHooks({ resolve: (s, c, n) => (s.endsWith('/anzeige.js') ? { url: 'data:text/javascript,export const anzeigen=(k,b)=>b;', shortCircuit: true } : n(s, c)) });
const { ausOrdner } = await import('./koerper-datei.mjs');
const { koerperLaden } = await import('./bau/koerper.js');
const { koerperAus, ueberschneidungen } = await import('./koerper.mjs');
const { PLANBAR, planbar } = await import('./bau/planbar.js');
const { produkteSetzen, produkt, fertig } = await import('../planer/kern/produkte.js');
const { produkteAusOrdner } = await import('../planer/server/produkte.js');

const HIER = path.dirname(fileURLToPath(import.meta.url));
export const VORLAGEN = ['leer', 'klein', 'reihe', 'kaltgang', 'gross', 'ki'];
/** Nicht jede Stellung ist sinnvoll: Türen einzeln in fünf Stellungen, Auszüge nur bei offenen Türen */
const STELLUNGEN = [{ tueren: 0.12 }, { tueren: 0.35 }, { tueren: 0.7 }, { tueren: 1 }, { tueren: 1, auszuege: 0.5 }, { tueren: 1, auszuege: 1 }];

let bereit = null;
export const vorbereiten = () => (bereit ||= koerperLaden(ausOrdner(path.join(HIER, 'bau'))).then(() => produkteSetzen(produkteAusOrdner())));

/* ---------- Ausführungen ---------- */

/** Merkmale ohne Einfluss auf die Form */
const OHNE_FORM = new Set(['farbe', 'verkabelung', 'software', 'karten', 'kontakt', 'netzteil', 'tkabel']);
const werteVon = c => {
  if (c.values) return c.values.map(v => v.id);
  if (c.type !== 'quantity') return [];
  const { min, max } = c;
  return [...new Set([min, Math.min(max, min + 1), Math.round((min + max) / 2), max])];
};
/** Ausführungen eines Produkts: Grundstellung, dann reihum jeder Wert jedes Merkmals */
export function ausfuehrungen(id, { alle = false } = {}) {
  const cs = produkt(id).characteristics.filter(c => !OHNE_FORM.has(c.id) && werteVon(c).length > 1);
  const zahl = Math.max(0, ...cs.map(c => werteVon(c).length)) * (alle ? 4 : 1);
  const l = [{}];
  for (let i = 0; i < zahl; i++) l.push(Object.fromEntries(cs.map((c, j) => {
    const w = werteVon(c);
    const runde = Math.floor(i / w.length);
    return [c.id, w[(i + j * 3 + runde * (j % 5 + 1)) % w.length]];
  })));
  const gesehen = new Set();
  return l.map(w => fertig(id, w)).filter(v => {
    const s = JSON.stringify(v);
    return !gesehen.has(s) && gesehen.add(s);
  });
}

/* ---------- Messen ---------- */

const trifft = (liste, e) => liste.find(q => ((q.a.test(e.a) && q.b.test(e.b)) || (q.a.test(e.b) && q.b.test(e.a))) && e.tiefe <= (q.bis ?? 99) && (!q.id || q.id.test(e.id)) && (!q.achse || e.passend) && (!q.offen || e.stellung) && (!q.technik || e.technik));
/** Gehört der Körper zu einem IT-Gerät (nur Ansicht, nie im Lieferumfang)? */
const istTechnik = k => k.bausteine.some(m => m.startsWith('technik|'));
const nurBewegt = (a, b) => a.bewegt !== b.bewegt;
/** Ein Bau in allen Stellungen. Rückgabe: Liste der Paare mit Stellung */
export function bauPruefen(bau, { bewegen = true, auszuege = true, nur = null, ohne = null } = {}) {
  const l = koerperAus(bau, { ohne });
  const funde = ueberschneidungen(l, { nur });
  if (bewegen) {
    const bekannt = new Set(funde.map(e => `${e.k[0].teil}|${e.k[1].teil}`));
    for (const s of STELLUNGEN) {
      if (s.auszuege && !auszuege) break;
      const q = koerperAus(bau, { ...s, ohne });
      if (!q.some(k => k.bewegt)) break;
      // Halb offen: jede Tür für sich, die Nachbarn sind zu. Ganz offen: alle zugleich, wie in der Ansicht
      const einzeln = s.tueren < 1;
      const alle = einzeln ? [...l, ...q.filter(k => k.bewegt).map(k => ({ ...k, teil: k.teil + 1e7 }))] : q;
      const paar = einzeln ? (a, b) => !a.bewegt !== !b.bewegt && a.tuer !== b.tuer : nurBewegt;
      for (const e of ueberschneidungen(alle, { nur: (a, b) => paar(a, b) && (!nur || nur(a, b)) })) {
        if (bekannt.has(e.k.map(k => k.teil % 1e7).join('|'))) continue;
        funde.push({ ...e, stellung: s });
      }
    }
  }
  return funde;
}
const lesbar = v => Object.entries(v).map(([k, w]) => `${k} ${w}`).join(', ');

async function produktPruefen(id, v) {
  const b = planbar(id).bauen({ ...v, bestueckung: '' }, { grob: false, tueren: 0 });
  return bauPruefen(b, { auszuege: v.vorn !== 'wand' }).map(e => ({ ...e, bei: v })); // hinter einer festen Wand lässt sich nichts ausziehen
}
/** Geräte im IS-1 Rack: nur Paare mit mindestens einem Teil des Geräts */
async function geraetPruefen(id) {
  const { TECHNIK } = await import('./bau/technik.js');
  const v = { ...fertig('is1-rack', { tiefe: '1200', kabel: 'manager', pdus: '2' }), bestueckung: `10${id}`, verkabelung: 'nein' };
  const b = planbar('is1-rack').bauen(v, { grob: false, tueren: 0 });
  if (!b.plan?.plaetze.some(p => p.id === id)) return [];
  return bauPruefen(b, { bewegen: false, nur: (x, y) => istTechnik(x) || istTechnik(y) }).map(e => ({ ...e, bei: `${id} ${TECHNIK[id].name}` }));
}
/** Raumvorlage: Schränke und Kühler in voller Fassung gegen alles, was nicht zu ihnen gehört */
async function raumPruefen(vorlage, extra, stand) {
  const { ausfuehren } = await import('../planer/kern/befehle.js');
  const { neuesProjekt } = await import('../planer/kern/modell.js');
  const { raumModell } = await import('../planer/kern/bau.js');
  let p = ausfuehren(neuesProjekt(), 'raum.neu', { vorlage }).projekt;
  if (extra) p = ausfuehren(p, 'raum.aendern', { raum: p.raeume[0].id, w: extra }).projekt;
  const b = raumModell(p, p.raeume[0], {});
  const stellen = tueren => koerperAus(b, { tueren, genau: true, ohne: /^technik\|/ });
  // Offene Türen gegen den Raum mit geschlossenen Türen: So öffnet jede Tür einmal, während die Nachbarn zu sind
  const l = [...stellen(0), ...(stand ? stellen(stand).filter(k => k.bewegt).map(k => ({ ...k, teil: k.teil + 1e7 })) : [])];
  return ueberschneidungen(l, { nur: (x, y) => (x.einheit !== y.einheit || !x.einheit) && (stand ? !x.bewegt !== !y.bewegt : true) }).map(e => ({ ...e, bei: `${vorlage} ${extra ? JSON.stringify(extra) : ''}`, stellung: stand ? { tueren: stand } : null }));
}

/** Alle Aufgaben als einfache Werte, damit sie sich auf mehrere Prozesse verteilen lassen */
export async function aufgaben(ids = [], { alle = false } = {}) {
  await vorbereiten();
  const { TECHNIK } = await import('./bau/technik.js');
  const unbekannt = ids.filter(id => !PLANBAR[id] && !TECHNIK[id] && !['raum', 'geraete'].includes(id) && !VORLAGEN.includes(id.replace(/^raum-/, '')));
  if (unbekannt.length) throw new Error(`Unbekannt: ${unbekannt.join(', ')}. Möglich sind ${Object.keys(PLANBAR).join(', ')}, geraete, raum, ${VORLAGEN.map(v => `raum-${v}`).join(', ')} oder eine Gerätekennung aus technik.js`);
  const l = [];
  const will = id => !ids.length || ids.includes(id);
  for (const id of Object.keys(PLANBAR)) if (will(id)) for (const v of ausfuehrungen(id, { alle })) l.push({ art: 'produkt', id, v });
  if (will('geraete')) for (const id of Object.keys(TECHNIK)) l.push({ art: 'geraet', id });
  for (const id of ids) if (TECHNIK[id] && !PLANBAR[id]) l.push({ art: 'geraet', id });
  for (const vorlage of VORLAGEN) if (will('raum') || ids.includes(`raum-${vorlage}`)) for (const stand of [0, 0.7, 1]) l.push({ art: 'raum', id: vorlage, stand });
  return l;
}
export async function aufgabePruefen(a) {
  await vorbereiten();
  const roh = a.art === 'produkt' ? await produktPruefen(a.id, a.v) : a.art === 'geraet' ? await geraetPruefen(a.id) : await raumPruefen(a.id, a.extra, a.stand);
  return roh.map(({ k, ...e }) => {
    const f = { ...e, id: a.art === 'produkt' ? a.id : a.art, technik: k.every(istTechnik) };
    return { ...f, erlaubt: trifft(ERLAUBT, f)?.grund || '', bekannt: trifft(BEKANNT, f)?.grund || '' };
  });
}
/** Gleiche Paare zusammengezählt, tiefste zuerst */
export function zusammenfassen(funde) {
  const m = new Map();
  for (const e of funde) {
    const s = `${e.id} · ${[e.a, e.b].sort().join(' × ')}`;
    const q = m.get(s) || { name: s, zahl: 0, tiefe: 0, e, faelle: new Set() };
    q.zahl++;
    q.faelle.add(JSON.stringify(e.bei));
    if (e.tiefe > q.tiefe) Object.assign(q, { tiefe: e.tiefe, e });
    m.set(s, q);
  }
  return [...m.values()].sort((x, y) => (x.e.id === y.e.id ? y.tiefe - x.tiefe : x.e.id.localeCompare(y.e.id)));
}

/* ---------- Aufruf ---------- */

async function verteilt(l, zahl) {
  if (zahl < 2) return (await Promise.all(l.map(aufgabePruefen))).flat();
  const teile = Array.from({ length: Math.min(zahl, l.length) }, (_, i) => l.filter((_a, j) => j % zahl === i));
  return (await Promise.all(teile.map(t => new Promise((ja, nein) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { koerper: t } });
    w.once('message', ja);
    w.once('error', nein);
  })))).flat();
}
if (!isMainThread && workerData?.koerper) {
  const l = [];
  for (const a of workerData.koerper) l.push(...await aufgabePruefen(a));
  parentPort.postMessage(l);
} else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = process.argv.slice(2);
  const opt = n => arg.find(a => a.startsWith(`--${n}=`))?.split('=')[1];
  const start = performance.now();
  let l = await aufgaben(arg.filter(a => !a.startsWith('--')), { alle: arg.includes('--alle') });
  if (opt('teil')) {
    const [i, n] = opt('teil').split('/').map(Number);
    l = l.filter((_, j) => j % n === i - 1);
  }
  const funde = await verteilt(l, +(opt('prozesse') ?? Math.min(8, os.availableParallelism())));
  const offen = zusammenfassen(funde.filter(e => !e.erlaubt && !e.bekannt));
  for (const q of offen) {
    const { e } = q;
    const wo = w => w.split(' › ').slice(-2).join(' › ');
    console.log(`${q.tiefe.toFixed(1).padStart(6)} mm  ${String(q.zahl).padStart(5)} ×  ${q.name}`);
    console.log(`            bei ${e.ort.map(Math.round).join('/')} · ${wo(e.wegA)} | ${wo(e.wegB)}${e.stellung ? ` · Stellung ${JSON.stringify(e.stellung)}` : ''} · ${typeof e.bei === 'string' ? e.bei : lesbar(e.bei).slice(0, 260)}`);
  }
  if (arg.includes('--liste')) for (const q of zusammenfassen(funde.filter(e => e.erlaubt))) console.log(`erlaubt ${q.tiefe.toFixed(1).padStart(6)} mm ${String(q.zahl).padStart(6)} × ${q.name} (${q.e.erlaubt})`);
  for (const q of zusammenfassen(funde.filter(e => !e.erlaubt && e.bekannt))) console.log(`noch offen ${q.tiefe.toFixed(1).padStart(5)} mm ${String(q.zahl).padStart(6)} × ${q.name} (${q.e.bekannt})`);
  console.log(`${offen.length ? 'FEHLER' : 'ok'}: ${l.length} Ausführungen, ${offen.length} Paare stecken ineinander, ${((performance.now() - start) / 1000).toFixed(1)} s`);
  process.exitCode = offen.length ? 1 : 0;
}
