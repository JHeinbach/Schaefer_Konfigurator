/* =====================================================================
   Datenmodell des IT-Planers (Aufbau: docs/PLANER-ARCHITEKTUR.md)
   ---------------------------------------------------------------------
   Alles ist JSON. neuesProjekt(), neuerRaum(), neuerSchrank() … liefern vollständige Objekte; laden(json) prüft und ergänzt eine gespeicherte Datei
   (fremde oder alte Felder fallen weg, Zahlen werden begrenzt). finde…() sucht über Kennungen.
   Maße in mm, Nullpunkt Raummitte, x nach rechts, z nach vorn, dreh in Grad gegen den Uhrzeigersinn (von oben).
   ===================================================================== */
import { TECHNIK } from '../../werkzeug/bau/technik.js';
import { EINBAU } from '../../werkzeug/bau/belegung.js';
import { PLANBAR } from '../../werkzeug/bau/planbar.js';
import { ladeFelder, neueFelder, PROJEKT_FELDER, RAUM_FELDER } from './moduldaten.js';

export const FORMAT = 1;
export const GRENZEN = { raeume: 40, reihen: 40, plaetze: 60, objekte: 400, schraenke: 200, geraete: 200, einbauten: 80, positionen: 300, breite: 60000, tiefe: 60000 };
export const STATUS = [['entwurf', 'Entwurf'], ['angebot', 'Angebot'], ['beauftragt', 'Beauftragt'], ['fertig', 'Abgeschlossen'], ['archiv', 'Archiv']];

/* ---------- Kennungen ---------- */
/** Kurze Kennung mit Vorsilbe; kollisionsfrei auch bei gleichzeitiger Bearbeitung an zwei Rechnern */
export const neueId = vor => vor + Array.from(globalThis.crypto.getRandomValues(new Uint8Array(6)), b => (b % 36).toString(36)).join('');
/** Schrankkennungen beginnen mit einem Kleinbuchstaben: so erkennt raumplan.js Racks (istRack) */
export const istSchrankId = t => typeof t === 'string' && t >= 'a' && t < '{';

/* ---------- Vorgaben ---------- */
/** Rechenannahmen, im Projekt änderbar. quelle steht in der Oberfläche daneben */
export const ANNAHMEN = {
  strompreis: { wert: 0.2, min: 0, max: 2, einheit: '€/kWh', name: 'Strompreis', quelle: 'Annahme' },
  co2: { wert: 363, min: 0, max: 1500, einheit: 'g/kWh', name: 'CO₂ je kWh Strom', quelle: 'Annahme, Strommix Deutschland' },
  auslastung: { wert: 0.7, min: 0.05, max: 1, einheit: '', name: 'Mittlere Auslastung der IT', quelle: 'Annahme' },
  zuluft: { wert: 24, min: 10, max: 35, einheit: '°C', name: 'Zulufttemperatur', quelle: 'Annahme, empfohlener Bereich 18 bis 27 °C' },
  aussen: { wert: 10, min: -20, max: 40, einheit: '°C', name: 'Außentemperatur im Jahresmittel', quelle: 'Annahme' },
  wachstum: { wert: 0, min: 0, max: 100, einheit: '% je Jahr', name: 'Wachstum der IT-Last', quelle: 'Annahme' },
  usvGrad: { wert: 0.95, min: 0.5, max: 1, einheit: '', name: 'Wirkungsgrad der USV', quelle: 'Annahme' },
  nebenKw: { wert: 0.5, min: 0, max: 500, einheit: 'kW', name: 'Licht und Nebenverbraucher', quelle: 'Annahme' },
};
export const annahmenVon = projekt => Object.fromEntries(Object.entries(ANNAHMEN).map(([k, a]) => [k, projekt?.annahmen?.[k] ?? a.wert]));

/** Technische Einstellungen eines Raums: Merkmale des Produkts „serverraum“, die den ganzen Raum betreffen */
export const RAUM_W = {
  hoehe: '2000', tiefe: '1200', farbe: '9005', einhausung: 'kalt', tuer: 'mech', kuehlerart: 'enterprise', kaltwasser: 'kws', schottung: 'ja',
  trasse: 'gelb', trassenbreite: '300', stromtrasse: 'nein', verkabelung: 'ja', brand: '1', monitoring: 'ja',
};
export const RAUM_W_WERTE = {
  hoehe: ['2000', '2200'], tiefe: ['1000', '1200'], farbe: ['7035', '9005'], einhausung: ['ohne', 'kalt'], tuer: ['mech', 'elek', 'fluegel'], kuehlerart: ['enterprise', 'dx', 'hpc'], kaltwasser: ['kws', 'haus'], schottung: ['ja', 'nein'],
  trasse: ['ohne', 'gelb', 'orange', 'schwarz'], trassenbreite: ['100', '220', '300'], stromtrasse: ['nein', 'ja'], verkabelung: ['ja', 'nein'], brand: ['ohne', '1'], monitoring: ['nein', 'ja'],
};
/** Planfarben, nacheinander vergeben */
export const FARBEN = ['#33475B', '#0F6E8C', '#7A5C1E', '#5A4E77', '#3F6B52', '#7A3E5B', '#4A5FA5', '#8C6A2F', '#2F6F73', '#94473A', '#59636C', '#0A5168'];

/* ---------- Neue Objekte ---------- */
const jetzt = () => new Date().toISOString();
export const neuesProjekt = (o = {}) => ({
  format: FORMAT, id: neueId('p'), name: 'Neues Projekt', kunde: '', ort: '', status: 'entwurf', notiz: '', angelegt: jetzt(), geaendert: jetzt(),
  annahmen: {}, schraenke: [], geraete: [], raeume: [], positionen: [], ...neueFelder(PROJEKT_FELDER), ...o,
});
export const neuerRaum = (o = {}) => ({
  id: neueId('r'), name: 'Raum', notiz: '', imAngebot: true, varianteVon: null, breite: 8400, tiefe: 6000, hoehe: 3000, doppelboden: 400,
  reihen: [], objekte: [], ...neueFelder(RAUM_FELDER), ...o, w: { ...RAUM_W, ...o.w },
});
/** Ein IS-1 Rack im Raum: Lochtüren, zum Anreihen, wie in raumplan.js rackWerte() */
export const RACK_IM_RAUM = { art: 'server', breite: '800', hoehe: '2000', tiefe: '1200', farbe: '9005', vorn: 'loch', hinten: 'loch2', seiten: 'nein', schloss: 'griff', dach: 'zwei', luefter: '0', boden: 'ohne', sockel: '0', stand: 'fuesse', schottung: 'ja', kabel: 'manager', pdus: '2', pduart: '7860206' };
export const neuerSchrank = (o = {}) => ({ id: neueId('s'), name: 'Schrank', produkt: 'is1-rack', farbe: FARBEN[0], werte: {}, bestueckung: [], auto: { pdu: true, blenden: true }, notiz: '', ...o });
export const neuerEinbau = (geraet, he, o = {}) => ({ id: neueId('e'), he, geraet, name: '', ...o });
export const neueReihe = (o = {}) => ({ id: neueId('q'), x: 0, z: 0, r: 0, plaetze: [], ...o });
export const neuerPlatz = (typ, o = {}) => ({ id: neueId('t'), typ, name: '', ...o });

/* ---------- Objekte im Raum ---------- */
export const OBJEKTE = {
  saeule: { name: 'Säule', felder: { breite: [400, 100, 3000], tiefe: [400, 100, 3000] } },
  block: { name: 'Gesperrte Fläche', felder: { breite: [1200, 100, 30000], tiefe: [1200, 100, 30000], hoehe: [3000, 100, 8000] } },
  tuer: { name: 'Raumtür', felder: { wand: [1, 0, 3], pos: [0, -30000, 30000], breite: [1010, 700, 3000] } },
  schrank: { name: 'Schrank', felder: {} },
  produkt: { name: 'Produkt', felder: {} },
  text: { name: 'Text', felder: {} },
  mass: { name: 'Maß', felder: { x2: [1000, -60000, 60000], z2: [0, -60000, 60000] } },
};
export function neuesObjekt(art, o = {}) {
  const vorgaben = Object.fromEntries(Object.entries(OBJEKTE[art].felder).map(([k, [v]]) => [k, v]));
  return { id: neueId('o'), art, x: 0, z: 0, dreh: 0, name: '', ...vorgaben, ...(art === 'produkt' ? { produkt: 'kaltwassersatz', werte: {} } : {}), ...(art === 'text' ? { text: 'Text' } : {}), ...o };
}

/* ---------- Laden ---------- */
const zahl = (v, min, max, sonst) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : sonst; };
// eslint-disable-next-line no-control-regex
const text = (v, laenge = 120) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b-\u001f]/g, '').slice(0, laenge) : '');
const liste = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []).filter(x => x && typeof x === 'object');
const kennung = (v, vor) => (typeof v === 'string' && /^[a-z][a-z0-9-]{1,40}$/.test(v) ? v : neueId(vor));
const farbe = (v, sonst) => (/^#[0-9a-fA-F]{6}$/.test(v) ? v : sonst);
/** Merkmale: nur einfache Werte, höchstens 80 */
const werte = v => Object.fromEntries(Object.entries(v && typeof v === 'object' ? v : {}).filter(([k, x]) => /^[a-z][a-z0-9_]{0,30}$/i.test(k) && ['string', 'number'].includes(typeof x)).slice(0, 80).map(([k, x]) => [k, typeof x === 'string' ? x.slice(0, 400) : x]));

const ladeEinbau = e => (/^[a-z][a-z0-9]$/.test(e.geraet) ? {
  id: kennung(e.id, 'e'), he: Math.round(zahl(e.he, 1, 250, 1)), geraet: e.geraet, name: text(e.name, 60),
  ...(e.watt != null ? { watt: zahl(e.watt, 0, 200000, 0) } : {}), ...(e.kg != null ? { kg: zahl(e.kg, 0, 3000, 0) } : {}), ...(e.notiz ? { notiz: text(e.notiz, 400) } : {}),
} : null);
const ladeSchrank = (s, i) => (PLANBAR[s.produkt] ? {
  ...neuerSchrank(), id: kennung(s.id, 's'), name: text(s.name, 60) || `Schrank ${i + 1}`, produkt: s.produkt, farbe: farbe(s.farbe, FARBEN[i % FARBEN.length]), werte: werte(s.werte),
  bestueckung: liste(s.bestueckung, GRENZEN.einbauten).map(ladeEinbau).filter(Boolean), auto: { pdu: s.auto?.pdu !== false, blenden: s.auto?.blenden !== false }, notiz: text(s.notiz, 1000),
} : null);
export const GERAET_FRONTEN = ['server', 'speicher', 'switch', 'patch', 'usv', 'blende', 'leer'];
const ladeGeraet = g => (/^z[0-9a-z]$/.test(g.id) ? {
  id: g.id, name: text(g.name, 60) || 'Eigenes Gerät', he: Math.round(zahl(g.he, 1, 20, 1)), tiefe: Math.round(zahl(g.tiefe, 20, 1200, 600)), kg: zahl(g.kg, 0, 1000, 10), watt: zahl(g.watt, 0, 100000, 0),
  ...(g.wattMax != null ? { wattMax: zahl(g.wattMax, 0, 100000, 0) } : {}), netzteile: Math.round(zahl(g.netzteile, 0, 8, 2)), stecker: g.stecker === 'c20' ? 'c20' : 'c14', gruppe: text(g.gruppe, 30) || 'Eigene Geräte',
  luft: ['vh', 'hv', 'seite', 'ohne'].includes(g.luft) ? g.luft : 'vh', farbe: farbe(g.farbe, '#24272B'), front: GERAET_FRONTEN.includes(g.front) ? g.front : 'server',
} : null);
function ladeObjekt(o, schraenke) {
  const def = OBJEKTE[o.art]; if (!def) return null;
  if (o.art === 'schrank' && !schraenke.has(o.schrank)) return null;
  if (o.art === 'produkt' && !PLANBAR[o.produkt]) return null;
  const felder = Object.fromEntries(Object.entries(def.felder).map(([k, [v, min, max]]) => [k, zahl(o[k], min, max, v)]));
  return { id: kennung(o.id, 'o'), art: o.art, x: zahl(o.x, -60000, 60000, 0), z: zahl(o.z, -60000, 60000, 0), dreh: zahl(o.dreh, -360, 360, 0), name: text(o.name, 60), ...felder,
    ...(o.art === 'schrank' ? { schrank: o.schrank } : {}), ...(o.art === 'produkt' ? { produkt: o.produkt, werte: werte(o.werte) } : {}), ...(o.art === 'text' ? { text: text(o.text, 200) } : {}), ...(o.y != null ? { y: zahl(o.y, 0, 8000, 0) } : {}) };
}
const ladeReihe = (q, schraenke) => {
  const plaetze = liste(q.plaetze, GRENZEN.plaetze).filter(p => p.typ === 'K' || p.typ === 'L' || schraenke.has(p.typ)).map(p => ({ id: kennung(p.id, 't'), typ: p.typ, name: text(p.name, 30) }));
  return plaetze.length ? { id: kennung(q.id, 'q'), x: zahl(q.x, -60000, 60000, 0), z: zahl(q.z, -60000, 60000, 0), r: ((Math.round(zahl(q.r, -8, 8, 0)) % 4) + 4) % 4, plaetze } : null;
};
const ladeRaum = (r, schraenke) => ({
  id: kennung(r.id, 'r'), name: text(r.name, 60) || 'Raum', notiz: text(r.notiz, 2000), imAngebot: r.imAngebot !== false, varianteVon: typeof r.varianteVon === 'string' ? r.varianteVon : null,
  breite: Math.round(zahl(r.breite, 1500, GRENZEN.breite, 8400)), tiefe: Math.round(zahl(r.tiefe, 1500, GRENZEN.tiefe, 6000)), hoehe: Math.round(zahl(r.hoehe, 2000, 8000, 3000)), doppelboden: [0, 200, 300, 400, 500, 600].includes(Number(r.doppelboden)) ? Number(r.doppelboden) : 400,
  w: Object.fromEntries(Object.entries(RAUM_W).map(([k, v]) => [k, RAUM_W_WERTE[k].includes(String(r.w?.[k])) ? String(r.w[k]) : v])),
  reihen: liste(r.reihen, GRENZEN.reihen).map(q => ladeReihe(q, schraenke)).filter(Boolean), objekte: liste(r.objekte, GRENZEN.objekte).map(o => ladeObjekt(o, schraenke)).filter(Boolean),
  ...ladeFelder(RAUM_FELDER, r),
});
const ladePosition = p => ({ id: kennung(p.id, 'v'), name: text(p.name, 200), sap: text(p.sap, 40), menge: zahl(p.menge, 0, 100000, 1), einheit: text(p.einheit, 20) || 'Stück', gruppe: text(p.gruppe, 60), preis: p.preis == null ? null : zahl(p.preis, 0, 1e8, 0), optional: !!p.optional });

/** Gespeichertes Projekt prüfen und auf den heutigen Aufbau bringen. Wirft bei etwas, das kein Projekt ist */
export function laden(j) {
  const p = typeof j === 'string' ? JSON.parse(j) : j;
  if (!p || typeof p !== 'object' || !Array.isArray(p.raeume)) throw new Error('Das ist keine Projektdatei des IT-Planers.');
  if (Number(p.format) > FORMAT) throw new Error('Diese Projektdatei stammt aus einer neueren Fassung des IT-Planers.');
  const schraenke = liste(p.schraenke, GRENZEN.schraenke).map(ladeSchrank).filter(Boolean), ids = new Set(schraenke.map(s => s.id));
  return {
    format: FORMAT, id: kennung(p.id, 'p'), name: text(p.name, 120) || 'Projekt', kunde: text(p.kunde, 120), ort: text(p.ort, 120), status: STATUS.some(([s]) => s === p.status) ? p.status : 'entwurf', notiz: text(p.notiz, 5000),
    angelegt: text(p.angelegt, 40) || jetzt(), geaendert: text(p.geaendert, 40) || jetzt(),
    annahmen: Object.fromEntries(Object.entries(ANNAHMEN).filter(([k]) => p.annahmen?.[k] != null).map(([k, a]) => [k, zahl(p.annahmen[k], a.min, a.max, a.wert)])),
    schraenke, geraete: liste(p.geraete, GRENZEN.geraete).map(ladeGeraet).filter(Boolean), raeume: liste(p.raeume, GRENZEN.raeume).map(r => ladeRaum(r, ids)), positionen: liste(p.positionen, GRENZEN.positionen).map(ladePosition),
    ...ladeFelder(PROJEKT_FELDER, p),
  };
}

/* ---------- Suchen ---------- */
export const raumVon = (p, id) => p.raeume.find(r => r.id === id) || null;
export const schrankVon = (p, id) => p.schraenke.find(s => s.id === id) || null;
/** { raum, reihe, platz, i } zu einem Platz */
export function platzVon(p, id) {
  for (const raum of p.raeume) for (const reihe of raum.reihen) { const i = reihe.plaetze.findIndex(x => x.id === id); if (i >= 0) return { raum, reihe, platz: reihe.plaetze[i], i }; }
  return null;
}
/** { raum, reihe, nr } zu einer Reihe */
export function reiheVon(p, id) { for (const raum of p.raeume) { const nr = raum.reihen.findIndex(q => q.id === id); if (nr >= 0) return { raum, reihe: raum.reihen[nr], nr }; } return null; }
/** { raum, objekt } zu einem Objekt */
export function objektVon(p, id) { for (const raum of p.raeume) { const objekt = raum.objekte.find(o => o.id === id); if (objekt) return { raum, objekt }; } return null; }
/** { schrank, einbau } zu einem Einbau */
export function einbauVon(p, id) { for (const schrank of p.schraenke) { const einbau = schrank.bestueckung.find(e => e.id === id); if (einbau) return { schrank, einbau }; } return null; }
/** Wo steht dieser Schranktyp überall? [{ raum, reihe, platz } | { raum, objekt }] */
export const orteVon = (p, schrankId) => p.raeume.flatMap(raum => [...raum.reihen.flatMap(reihe => reihe.plaetze.filter(x => x.typ === schrankId).map(platz => ({ raum, reihe, platz }))), ...raum.objekte.filter(o => o.art === 'schrank' && o.schrank === schrankId).map(objekt => ({ raum, objekt }))]);
export const buchstabe = i => (i < 26 ? '' : String.fromCharCode(64 + Math.floor(i / 26))) + String.fromCharCode(65 + (i % 26));
/** Bezeichnung eines Platzes: eigener Name oder Reihe und Nummer („A03“) */
export const platzName = (raum, reihe, platz) => platz.name || `${buchstabe(raum.reihen.indexOf(reihe))}${String(reihe.plaetze.indexOf(platz) + 1).padStart(2, '0')}`;
/** Gerät einer Bestückung: neutrale Bibliothek, SCHÄFER-Einbau oder eigenes Gerät */
export const geraetVon = (p, id) => p?.geraete?.find(g => g.id === id) || TECHNIK[id] || EINBAU[id] || null;
