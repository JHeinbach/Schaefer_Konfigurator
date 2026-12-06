/* =====================================================================
   AST31 – Regeln, Anordnung, Stückliste und Konfigurationscode
   ---------------------------------------------------------------------
   Regeln wie im SCHÄFER-Web-Konfigurator (logic.js, Klasse A), ergänzt um die Shop-Angaben (Energieleiste nur
   für Aufbau hoch) und schlüssige Ableitungen (Klasse C, in QUELLEN.md §3).
   pruefen(s) liefert einen bereinigten Zustand und für jede gesperrte Wahl die Begründung („i“ in der Oberfläche).
   Läuft im Browser und in Node (tests/regeln.test.mjs).
   Inhalt  1. Grundzustand  2. Prüfen  3. Anordnung am Aufbau  4. Stückliste  5. Code  6. Text
   ===================================================================== */
import { ANTRIEBE, TISCHE, PLATTEN, SEITENBLENDE, PORTALE, LOCHWAND, VERSTELLBODEN, ABLAGEBODEN, LAUFSCHIENE, ENERGIELEISTE,
  LIGHTBAR, HALTER, SPREIZMUTTER, SCHUBLADENBLOCK, ROLLWAGEN, FARBEN, MASS, portalUeberPlatte } from './daten.js';

/* ---------- 1. Grundzustand ---------- */
export const HALTER_IDS = Object.keys(HALTER);
export function grundzustand() {
  return {
    antrieb: 'manuell', breite: 1500, gestell: '7035', platte: 'D11', hoehe: 900,
    seitenblende: 'keine', blendeFarbe: '7016',
    aufbau: 'ohne', lochwaende: 0, lochwandFarbe: '7035', boeden: 0, bodenFarbe: '7035',
    laufschienen: 0, energie: false, lightbar: false,
    block: 'kein', blockFarbe: '020', einsatz: 0,
    ablage: 'kein', rollwagen: 'kein', spreiz: 0,
    halter: Object.fromEntries(HALTER_IDS.map(k => [k, 0])),
    orte: {},                         // Ort je Halter, z. B. { 'monitor-0': 'saeule-r' } – leer = automatisch
    anordnung: null,                  // null = automatisch; sonst { lw: [y], boden: [{ y, vor, neig }], energie: y }
    menge: 1,
  };
}
const klon = o => JSON.parse(JSON.stringify(o));
export const hoehenBereich = s => ANTRIEBE[s.antrieb].hoehe[s.platte];

/* ---------- 2. Prüfen ---------- */
// Grenzen der Mengen: abhängig von Aufbau und Lochwänden (Web-Konfigurator)
export function grenzen(s) {
  const p = PORTALE[s.aufbau];
  const lwMax = p ? p.maxLochwand : 0;
  const lw = Math.min(s.lochwaende, lwMax);
  return {
    lochwaende: lwMax,
    boeden: p ? p.boeden(lw) : 0,
    laufschienen: s.aufbau === 'hoch' ? 2 : 0,
    halter: Object.fromEntries(HALTER_IDS.map(k => [k, HALTER[k].ort === 'aufbau' && !p ? 0 : HALTER[k].max])),
    einsatz: s.block === 'kein' ? 0 : s.block === 'beide' ? 4 : 2,
  };
}

// Sperren: { 'merkmal:wert': Begründung } – gesperrte Werte bleiben sichtbar, mit „i“
export function sperren(s) {
  const r = {}, g = grenzen(s);
  const el = s.antrieb === 'el';
  if (el) {
    r['gestell:7035'] = 'Das elektrische Gestell (T-Fuß Aluminium) gibt es nur in Weißaluminium RAL 9006.';
    for (const v of ['links', 'rechts', 'beide']) r[`seitenblende:${v}`] = 'Seitenblenden passen nur an das manuelle 4-Fuß-Gestell.';
    for (const v of ['D11', 'MP']) r[`ablage:${v}`] = 'Der Ablageboden unten liegt auf den Fußtraversen des manuellen Gestells – beim T-Fuß nicht möglich.';
  }
  if (s.breite === 750) r['block:beide'] = 'Bei 750 mm Breite passt nur ein Schubladenblock – links oder rechts.';
  const ohne = s.aufbau === 'ohne';
  for (let n = 1; n <= 3; n++) if (n > g.lochwaende) r[`lochwaende:${n}`] = ohne ? 'Lochwände hängen am Tischaufbau – bitte zuerst einen Aufbau wählen.' : `Am Aufbau niedrig haben höchstens ${g.lochwaende} Lochwände Platz.`;
  for (let n = 1; n <= 4; n++) if (n > g.boeden) r[`boeden:${n}`] = ohne ? 'Verstellböden hängen am Tischaufbau – bitte zuerst einen Aufbau wählen.'
    : `Mit ${s.lochwaende} ${s.lochwaende === 1 ? 'Lochwand' : 'Lochwänden'} passen am ${PORTALE[s.aufbau].name} höchstens ${g.boeden} Verstellböden.`;
  for (let n = 1; n <= 2; n++) if (n > g.laufschienen) r[`laufschienen:${n}`] = 'Laufschienen gibt es nur für den Aufbau hoch (H 1615 mm).';
  if (s.aufbau !== 'hoch') {
    r['energie:true'] = 'Die Energieleiste ist für den Aufbau hoch (H 1615 mm) gebaut.';
    r['lightbar:true'] = 'Die LED-Leuchte wird oben am Aufbau hoch befestigt.';
  }
  for (const k of HALTER_IDS) if (g.halter[k] === 0) r[`halter.${k}:1`] = `${HALTER[k].name} wird am Tischaufbau befestigt – bitte zuerst einen Aufbau wählen.`;
  if (s.block === 'kein') r['einsatz:1'] = 'Sortimentskästen gehören in den Schubladenblock – bitte zuerst einen Block wählen.';
  return r;
}

export function pruefen(eingabe) {
  const s = { ...grundzustand(), ...klon(eingabe || {}) };
  s.halter = { ...grundzustand().halter, ...(s.halter || {}) };
  const eins = (v, liste, std) => (liste.includes(v) ? v : std);
  s.antrieb = eins(s.antrieb, ['manuell', 'el'], 'manuell');
  s.breite = eins(Number(s.breite), [750, 1500, 2000], 1500);
  s.platte = eins(s.platte, ['D11', 'MP'], 'D11');
  s.gestell = eins(String(s.gestell), ANTRIEBE[s.antrieb].farben, ANTRIEBE[s.antrieb].farben[0]);
  s.aufbau = eins(s.aufbau, ['ohne', 'niedrig', 'hoch'], 'ohne');
  delete s.fuellung;
  s.lochwandFarbe = eins(String(s.lochwandFarbe), LOCHWAND.farben, '7035');
  s.bodenFarbe = eins(String(s.bodenFarbe), VERSTELLBODEN.farben, '7035');
  s.blendeFarbe = eins(String(s.blendeFarbe), SEITENBLENDE.farben, '7016');
  s.blockFarbe = eins(String(s.blockFarbe), Object.keys(SCHUBLADENBLOCK.farben), '020');
  s.seitenblende = s.antrieb === 'el' ? 'keine' : eins(s.seitenblende, ['keine', 'links', 'rechts', 'beide'], 'keine');
  s.ablage = s.antrieb === 'el' ? 'kein' : eins(s.ablage, ['kein', 'D11', 'MP'], 'kein');
  s.block = eins(s.block, ['kein', 'links', 'rechts', 'beide'], 'kein');
  if (s.block === 'beide' && s.breite === 750) s.block = 'rechts';
  s.rollwagen = eins(s.rollwagen, ['kein', 'links', 'rechts'], 'kein');
  const g0 = grenzen(s);
  const zahl = (v, max) => Math.max(0, Math.min(max, Math.round(Number(v) || 0)));
  s.lochwaende = zahl(s.lochwaende, g0.lochwaende);
  const g = grenzen(s);
  s.boeden = zahl(s.boeden, g.boeden);
  s.laufschienen = zahl(s.laufschienen, g.laufschienen);
  s.energie = !!s.energie && s.aufbau === 'hoch';
  s.lightbar = !!s.lightbar && s.aufbau === 'hoch';
  for (const k of HALTER_IDS) s.halter[k] = zahl(s.halter[k], g.halter[k]);
  s.einsatz = zahl(s.einsatz, g.einsatz);
  s.spreiz = zahl(s.spreiz, 9);
  s.menge = Math.max(1, Math.min(99, Math.round(Number(s.menge) || 1)));
  const [hmin, hmax] = hoehenBereich(s);
  s.hoehe = Math.max(hmin, Math.min(hmax, Math.round((Number(s.hoehe) || hmin) / 5) * 5));
  s.orte = bereinigeOrte(s);
  s.anordnung = s.anordnung && s.aufbau !== 'ohne' ? bereinigeAnordnung(s, s.anordnung) : null;
  return s;
}

/* ---------- 3. Anordnung am Aufbau ---------- */
// Höhen in mm über der Arbeitsplatte, Raster 38 mm (Lochraster der Säulen; 380 mm Lochwand = 10 Raster)
const R = MASS.portal.raster;
export const raster = y => Math.round(y / R) * R;
export function portalBereich(s) {
  const p = PORTALE[s.aufbau]; if (!p) return null;
  // oben: Ende der Lochreihen – beim hohen Portal unter dem Knick der Säule
  return { unten: 0, oben: portalUeberPlatte(s.aufbau, s.platte) - (s.aufbau === 'hoch' ? MASS.portal.knick + 40 : 30) };
}
export function autoAnordnung(s) {
  const b = portalBereich(s); if (!b) return { lw: [], boden: [], energie: null };
  const lw = [];
  // eine Rasterteilung Luft über der Platte, wenn alle Lochwände dann noch unter das Ende der Lochreihen passen
  // Mit Energieleiste beginnen die Lochwände auf der Platte, die Leiste steht davor (Beispielkonfigurationen 2 und 4);
  // sonst eine Rasterteilung Luft, wenn alle Lochwände dann noch unter das Ende der Lochreihen passen
  let y = !s.energie && s.lochwaende * LOCHWAND.hoehe + R <= b.oben ? R : b.unten;
  for (let i = 0; i < s.lochwaende; i++) { lw.push(y); y += LOCHWAND.hoehe; }
  // erster Boden über den Lochwänden – und über dem Bildschirm, wenn ein Monitorhalter dabei ist (Oberkante ca. 800 mm)
  const stapel = {};
  for (const h of haltertListe(s)) if (h.typ.startsWith('monitor')) stapel[h.ort] = (stapel[h.ort] || 0) + 1;
  const proSaeule = Math.max(0, ...Object.values(stapel));
  const frei0 = Math.max(lw.length ? y + R : b.unten + 4 * R, proSaeule ? raster(MONITOR_FREI + 190 * (proSaeule - 1)) : 0);
  const platz = b.oben - 150 - frei0;
  const boden = [];
  for (let i = 0; i < s.boeden; i++) {
    // Abstand höchstens 380 mm (eine Lochwandhöhe) – oben bleibt Luft für Laufschienen und Leuchte
    const abstand = s.boeden === 1 ? 0 : Math.min(380, Math.max(0, platz) / (s.boeden - 1));
    boden.push({ y: raster(frei0 + i * abstand), vor: 0, neig: s.boeden > 1 && i === s.boeden - 1 ? 0 : 15 });
  }
  const energie = s.energie ? 0 : null;
  return { lw, boden, energie };
}
function bereinigeAnordnung(s, a) {
  const auto = autoAnordnung(s), b = portalBereich(s);
  const klemm = (v, lo, hi) => Math.max(Math.ceil(lo / R) * R, Math.min(Math.floor(hi / R) * R, raster(Number(v))));
  const lw = auto.lw.map((y, i) => klemm(a.lw?.[i] ?? y, b.unten, b.oben - LOCHWAND.hoehe)).sort((x, y) => x - y);
  for (let i = 1; i < lw.length; i++) if (lw[i] < lw[i - 1] + LOCHWAND.hoehe) lw[i] = lw[i - 1] + LOCHWAND.hoehe;   // nicht überlappen
  const boden = auto.boden.map((d, i) => {
    const q = a.boden?.[i] || d;
    return { y: klemm(q.y ?? d.y, b.unten + R, b.oben - 120),
      vor: Math.max(VERSTELLBODEN.vorschub[0], Math.min(VERSTELLBODEN.vorschub[1], Math.round(Number(q.vor) || 0))),
      neig: Math.max(VERSTELLBODEN.neigung[0], Math.min(VERSTELLBODEN.neigung[1], Math.round(Number(q.neig) || 0))) };
  }).sort((x, y) => x.y - y.y);
  const energie = s.energie ? klemm(a.energie ?? auto.energie, b.unten, b.oben - 100) : null;
  return { lw, boden, energie };
}
export const anordnung = s => s.anordnung || autoAnordnung(s);
// Bildschirm 24″ am Monitorhalter: Oberkante ca. 785 mm über der Platte; ein um 15° geneigter Boden (T 400) senkt die Vorderkante um ~105 mm
const MONITOR_FREI = 950;
// Hinweise zur freien Anordnung (Abstand der Böden zueinander)
export function anordnungHinweise(s) {
  const a = anordnung(s), h = [];
  if (s.halter.monitor + s.halter.monitorTast > 0 && a.boden.some(b => b.y < MONITOR_FREI - 40)) h.push('Ein Verstellboden hängt in Höhe des Bildschirms – Boden höher setzen oder Neigung verringern.');
  for (let i = 1; i < a.boden.length; i++) if (a.boden[i].y - a.boden[i - 1].y < 190) h.push(`Boden ${i} und ${i + 1} liegen nur ${a.boden[i].y - a.boden[i - 1].y} mm auseinander – darunter bleibt kaum Platz.`);
  return h;
}

// Orte der Halter: Säule links/rechts, Lochwand (wenn vorhanden), Gestell links/rechts (Becherhalter)
export const ORTE = { 'saeule-l': 'Säule links', 'saeule-r': 'Säule rechts', lochwand: 'Lochwand', 'gestell-l': 'Gestell links', 'gestell-r': 'Gestell rechts' };
export function orteFuer(s, k) {
  const o = [];
  if (s.aufbau !== 'ohne') o.push('saeule-l', 'saeule-r');
  if (s.lochwaende > 0 && ['handy', 'tablet', 'becherOffen', 'becherZu'].includes(k)) o.push('lochwand');
  if (HALTER[k].ort === 'beide') o.push('gestell-l', 'gestell-r');
  return o;
}
export function haltertListe(s) {
  // jedes einzelne Halterstück mit Schlüssel und Ort (automatisch verteilt, wenn nicht gewählt; Bildschirme wie in den
  // Beispielkonfigurationen an der rechten Säule)
  const liste = [];
  const auto = { monitor: ['saeule-r', 'saeule-l'], monitorTast: ['saeule-r', 'saeule-l'], tablet: ['saeule-l', 'saeule-r'], handy: ['saeule-l', 'saeule-r'],
    becherOffen: ['lochwand', 'gestell-r', 'gestell-l', 'saeule-r'], becherZu: ['lochwand', 'gestell-r', 'gestell-l', 'saeule-l'] };
  for (const k of HALTER_IDS) for (let i = 0; i < (s.halter[k] || 0); i++) {
    const key = `${k}-${i}`, erlaubt = orteFuer(s, k);
    const ort = erlaubt.includes(s.orte?.[key]) ? s.orte[key] : (auto[k].filter(o => erlaubt.includes(o))[i % Math.max(1, auto[k].filter(o => erlaubt.includes(o)).length)] || erlaubt[0]);
    liste.push({ key, typ: k, i, ort });
  }
  return liste;
}
function bereinigeOrte(s) {
  const o = {};
  for (const [key, ort] of Object.entries(s.orte || {})) {
    const [k, i] = key.split('-'); if (!HALTER[k] || Number(i) >= s.halter[k]) continue;
    if (orteFuer(s, k).includes(ort)) o[key] = ort;
  }
  return o;
}

/* ---------- 4. Stückliste ---------- */
const nrText = n => (n == null ? '' : String(n));
export function stueckliste(s) {
  const z = [], B = s.breite;
  const add = (name, detail, sas, web, menge, preis) => { if (menge > 0) z.push({ name, detail, sas: nrText(sas), web: nrText(web), menge, preis: preis ?? null }); };
  const t = TISCHE[s.antrieb][B];
  const tischNr = t[s.gestell][s.platte];
  add(`Arbeitstisch AST 31${s.antrieb === 'el' ? '-EL' : ''} ${B / 100}x8 G${s.gestell} ${s.platte}`,
    `${ANTRIEBE[s.antrieb].lang}, ${B} × 800 mm, ${hoehenBereich(s).join('–')} mm, Gestell ${FARBEN[s.gestell].ral}, ${PLATTEN[s.platte].text}; rückseitige Multifunktionsblende serienmäßig`,
    tischNr, tischNr, 1, t.preis[s.platte]);
  if (s.seitenblende !== 'keine') { const [sas, web] = SEITENBLENDE.nr[s.blendeFarbe]; add('Seitenblende PST AST31 SV', `${FARBEN[s.blendeFarbe].ral}, Lochraster 38 × 10 mm, ${s.seitenblende === 'beide' ? 'links und rechts' : s.seitenblende}`, sas, web, s.seitenblende === 'beide' ? 2 : 1, SEITENBLENDE.preis); }
  if (s.aufbau !== 'ohne') {
    const p = PORTALE[s.aufbau], f = s.lochwandFarbe;
    if (s.lochwaende > 0) add(`Aufbauportal ${p.typ} B${B} F${f}`, `${p.name}, H ${p.hoehe} mm, 2 Säulen RAL 7016, inkl. 1 Lochwand ${FARBEN[f].ral}`, p.nr[B][f], null, 1, p.preis + LOCHWAND.preis[B]);
    else add(`Aufbauportal ${p.typ} B${B}`, `${p.name}, H ${p.hoehe} mm, 2 Säulen RAL 7016, ohne Lochwand`, null, p.web, 1, p.preis);
  }
  if (s.lochwaende > 1) { const [sas, web] = LOCHWAND.nr[B][s.lochwandFarbe]; add(`Lochwand PST AST-PL3 380x${B}`, `zusätzlich, ${FARBEN[s.lochwandFarbe].ral}, bis 150 kg`, sas, web, s.lochwaende - 1, LOCHWAND.preis[B]); }
  if (s.boeden) { const [sas, web] = VERSTELLBODEN.nr[B][s.bodenFarbe]; add(`Verstellboden B${B}`, `${FARBEN[s.bodenFarbe].ral}, T 400 mm, neig- und tiefenverstellbar, bis 30 kg`, sas, web, s.boeden, VERSTELLBODEN.preis[B]); }
  if (s.laufschienen) { const [sas, web] = LAUFSCHIENE.nr[B]; add(`Laufschienenset ${B} G7016`, 'RAL 7016, 30 × 30 mm, bis 25 kg', sas, web, s.laufschienen, LAUFSCHIENE.preis[B]); add('Zubehörset Laufschiene', '5-teilig, Stahl', LAUFSCHIENE.zubehoer[0], null, s.laufschienen, null); }
  if (s.energie) { const [sas, web] = ENERGIELEISTE.nr[B]; add(`Energieleiste ${B}`, `${ENERGIELEISTE.steckdosen[B]} Steckdosen, 1 Schalter, B ${ENERGIELEISTE.breite[B]} mm, anschlussfertig`, sas, web, 1, null); }
  if (s.lightbar) { add('Lampe LED LightBar Matrix', 'LED-Arbeitsleuchte', null, LIGHTBAR.nr, 1, null); add('Befestigung LightBar', 'für Aufbau hoch', null, LIGHTBAR.befestigung, 1, null); }
  for (const k of HALTER_IDS) if (s.halter[k]) add(HALTER[k].name, ['schwarz', HALTER[k].zusatz].filter(Boolean).join(', '), HALTER[k].nr[0], HALTER[k].nr[1], s.halter[k], null);
  if (s.spreiz) add(SPREIZMUTTER.name, 'für Lochwände, je bis 5 kg', SPREIZMUTTER.nr[0], null, s.spreiz, null);
  if (s.block !== 'kein') { const f = SCHUBLADENBLOCK.farben[s.blockFarbe]; add('Schubladenblock 18x27E 2S-H100', `hängend, ${s.block === 'beide' ? 'links und rechts' : s.block}, 2 Schübe Vollauszug, abschließbar, Korpus ${FARBEN[f.korpus].ral} / Blende ${FARBEN[f.front].ral}`, f.nr[0], f.nr[1], s.block === 'beide' ? 2 : 1, SCHUBLADENBLOCK.preis); }
  if (s.einsatz) add(SCHUBLADENBLOCK.einsatz.name, 'Einsatzkastenset ABS je Schublade', SCHUBLADENBLOCK.einsatz.nr[0], null, s.einsatz, null);
  if (s.ablage !== 'kein') { const [sas, web] = ABLAGEBODEN.nr[s.ablage][B]; add(`Ablageboden ${s.ablage === 'MP' ? 'PST AST-PL3' : 'PST AST-31'} ${B}`, `${s.ablage === 'MP' ? 'Multiplex Buche 30 mm, bis 200 kg' : 'Melaminharz 25 mm lichtgrau, bis 30 kg'}, ${ABLAGEBODEN.breite[B]} × 365 mm`, sas, web, 1, ABLAGEBODEN.preis[B]); }
  if (s.rollwagen !== 'kein') add('AST31 Rollwagen RAL 9006/7016', '3 Etagen, 2 Lochplatten, Schiebegriff, bis 240 kg', ROLLWAGEN.nr[0], null, 1, null);
  return z;
}
export function summe(s) {
  const l = stueckliste(s);
  const bekannt = l.filter(r => r.preis != null);
  return { netto: bekannt.reduce((a, r) => a + r.preis * r.menge, 0) * s.menge, offen: l.length - bekannt.length };
}

/* ---------- 5. Konfigurationscode ---------- */
// Mischbasis-Zahl über alle Merkmale (wie im Web-Konfigurator), Ziffern 0–9 A–Z; freie Anordnung und Halterorte hängen als „~…“ an
const FELDER = [
  ['antrieb', ['manuell', 'el']], ['breite', [750, 1500, 2000]], ['gestell', ['7035', '9006']], ['platte', ['D11', 'MP']],
  ['seitenblende', ['keine', 'links', 'rechts', 'beide']], ['blendeFarbe', ['7016', '7035', '9006', '5010']],
  ['aufbau', ['ohne', 'niedrig', 'hoch']], ['lochwaende', [0, 1, 2, 3]], ['lochwandFarbe', ['7035', '9006']],
  ['boeden', [0, 1, 2, 3, 4]], ['bodenFarbe', ['7035', '9006']], ['laufschienen', [0, 1, 2]], ['energie', [false, true]], ['lightbar', [false, true]],
  ['block', ['kein', 'links', 'rechts', 'beide']], ['blockFarbe', ['020', '023', '111', '120', '210', '211']], ['einsatz', [0, 1, 2, 3, 4]],
  ['ablage', ['kein', 'D11', 'MP']], ['rollwagen', ['kein', 'links', 'rechts']], ['spreiz', [...Array(10).keys()]],
  ...HALTER_IDS.map(k => [`halter.${k}`, [...Array(HALTER[k].max + 1).keys()]]),
  ['hoehe', [...Array(87).keys()]], ['menge', [...Array(99).keys()]],
];
const lies = (s, k) => (k.startsWith('halter.') ? s.halter[k.slice(7)] : k === 'hoehe' ? (s.hoehe - hoehenBereich(s)[0]) / 5 : k === 'menge' ? s.menge - 1 : s[k]);
const ZEICHEN = '0123456789ABCDEFGHJKLMNPQRSTUVWXYZ';   // ohne I und O (Verwechslung)
export function codeAus(s) {
  let n = 0n;
  for (const [k, werte] of [...FELDER].reverse()) {
    const i = Math.max(0, werte.indexOf(lies(s, k)));
    n = n * BigInt(werte.length) + BigInt(i);
  }
  let t = '';
  const b = BigInt(ZEICHEN.length);
  do { t = ZEICHEN[Number(n % b)] + t; n /= b; } while (n > 0n);
  t = t.padStart(16, '0');
  const kern = `AST31-${t.slice(0, 4)}-${t.slice(4, 8)}-${t.slice(8, 12)}-${t.slice(12)}`;
  const extra = {};
  if (s.anordnung) extra.a = s.anordnung;
  if (Object.keys(s.orte || {}).length) extra.o = s.orte;
  return Object.keys(extra).length ? `${kern}~${b64(JSON.stringify(extra))}` : kern;
}
export function codeLesen(code) {
  const [kern, extra] = String(code || '').trim().toUpperCase().replace(/^AST-?31-?/, '').split('~');
  const roh = (String(code).trim().split('~')[1]) || extra;
  const ziffern = kern.replace(/[^0-9A-Z]/g, '');
  if (!ziffern || [...ziffern].some(c => !ZEICHEN.includes(c))) return null;
  let n = 0n;
  for (const c of ziffern) n = n * BigInt(ZEICHEN.length) + BigInt(ZEICHEN.indexOf(c));
  const s = grundzustand();
  const roheWerte = {};
  for (const [k, werte] of FELDER) {
    const len = BigInt(werte.length), i = Number(n % len); n /= len;
    roheWerte[k] = werte[i];
  }
  if (n !== 0n) return null;
  for (const [k, v] of Object.entries(roheWerte)) {
    if (k.startsWith('halter.')) s.halter[k.slice(7)] = v;
    else if (k !== 'hoehe' && k !== 'menge') s[k] = v;
  }
  s.menge = roheWerte.menge + 1;
  s.hoehe = hoehenBereich(s)[0] + roheWerte.hoehe * 5;
  if (roh) { try { const e = JSON.parse(ub64(roh)); if (e.a) s.anordnung = e.a; if (e.o) s.orte = e.o; } catch { /* Zusatz unlesbar: ohne */ } }
  return pruefen(s);
}
function b64(t) { const u = typeof btoa === 'function' ? btoa(unescape(encodeURIComponent(t))) : Buffer.from(t, 'utf8').toString('base64'); return u.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function ub64(t) { const u = t.replace(/-/g, '+').replace(/_/g, '/'); return typeof atob === 'function' ? decodeURIComponent(escape(atob(u))) : Buffer.from(u, 'base64').toString('utf8'); }

/* ---------- 6. Text ---------- */
export function titel(s) { return `Arbeitstisch AST31${s.antrieb === 'el' ? '-EL' : ''} · ${s.breite} × 800 mm`; }
export function aussenmasse(s) {
  const p = PORTALE[s.aufbau];
  const h = s.hoehe + (p ? portalUeberPlatte(s.aufbau, s.platte) : 0);
  return { breite: s.breite, tiefe: TIEFE_GESAMT(s), hoehe: h };
}
const TIEFE_GESAMT = s => 800 + (s.aufbau !== 'ohne' ? MASS.portal.saeule.t + 4 : 0);
