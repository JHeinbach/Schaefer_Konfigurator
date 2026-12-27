/* =====================================================================
   Produktpaket – Prüfregeln (Browser, Server und Werkzeug gleich)
   ---------------------------------------------------------------------
   Aufbau eines Pakets: docs/PRODUKTPAKET.md. Hier steht, was davon maschinell geprüft wird.
   Die Code-Prüfung findet Versehen, ist aber keine Sandbox: aufbau.js läuft bei Besuchern unter derselben Adresse wie der
   Admin-Bereich. Deshalb dürfen nur angemeldete Admins Pakete hochladen.
   Inhalt
     1. Grenzen: Dateiarten, Pfade, Größen  2. paketPruefen(dateien): Befunde { art: 'fehler' | 'hinweis', text, datei? }
     3. Einzelprüfungen: Produktdaten, Code, 3D-Modell · produktErgaenzen()
   ===================================================================== */
/* Aufgerufen von: server/produkte.js (Prüfung beim Hochladen), server/ablage.js, server/modell.js, server/teile.js, server/start.js (ARTEN),
   app/admin/*.js (Prüfung schon im Browser, vor dem Upload), werkzeug/paket.mjs (npm run paket -- pruefen). */
import { regelnPruefen, teilzielePruefen } from './regeln.js';
import { validateDefinition, evaluate } from './engine.js';

/* ---------- 1. Grenzen ---------- */
// Erlaubte Dateiendungen und ihre Art: text (wird als Text gelesen und geprüft), modell (GLB), bild. Neue Art hier und in MIME (server/http.js) ergänzen.
export const ARTEN = { '.json': 'text', '.js': 'text', '.css': 'text', '.md': 'text', '.txt': 'text', '.glb': 'modell', '.webp': 'bild', '.png': 'bild', '.jpg': 'bild', '.jpeg': 'bild' };
/* Grenzen je Paket: dateien 300 Stück, datei 150 MB je Datei, paket 400 MB zusammen (in Byte).
   Die Meldungen unten nennen 150 MB und 400 MB als festen Text; bei Änderung mit anpassen (auch server/ablage.js, server/teile.js).
   Höher: größere Uploads, mehr Speicher und längere Ladezeit beim Kunden. Gilt auch für das Werkzeug. */
export const MAX = { dateien: 300, datei: 150 * 1024 * 1024, paket: 400 * 1024 * 1024 };
// Endung kleingeschrieben mit Punkt (z. B. '.glb') oder ''
export const endung = p => (/\.[a-z0-9]+$/i.exec(p) || [''])[0].toLowerCase();
// Pfad im Paket: höchstens 160 Zeichen, nur A–Z a–z 0–9 _ . / -, kein „..“, erlaubte Endung
export const pfadOk = p => typeof p === 'string' && p.length <= 160 && /^[A-Za-z0-9_][A-Za-z0-9_./-]*$/.test(p) && p.split('/').every(t => t && t !== '.' && t !== '..') && endung(p) in ARTEN;
/** Adressen, die der Server selbst braucht */
// Diese Adressen darf kein Produkt bekommen (Pfade des Servers, siehe server/start.js)
const RESERVIERT = new Set(['admin', 'api', 'app', 'gemeinsam', 'pakete', 'produkte', 'konfigurator', 'start', 'index', 'robots', 'favicon']);
/** Eingebaute Umgebungen des Konfigurators */
// Muss zu den eingebauten Räumen in app/konfigurator/szenen.js passen (dort mit Modell, Licht und Kamera)
const RAEUME = ['studio', 'umkleide', 'werkstatt', 'buero', 'beton'];
// Erlaubte Importe in Paket-Code außer eigenen Dateien: three, three/addons/…, konfigurator/kit, konfigurator/farben (Importmap in app/konfigurator.html)
const IMPORT_FREI = /^(three|three\/addons\/[\w./-]+|konfigurator\/(kit|farben))$/;

/* ---------- 2. Gesamtprüfung ---------- */
/** @param {Map<string, any>} dateien Pfad → Inhalt (Uint8Array); Bilder und schon gelesene Modelle genügen als { length, modell } @returns {{ befunde: Array<{ art: 'fehler' | 'hinweis', text: string, datei?: string }>, produkt: any, modelle: Array<{ datei: string, teile: string[], werkstoffe: string[], mb: number }> }} */
export function paketPruefen(dateien) {
  const befunde = [], modelle = [], fehler = (text, datei) => befunde.push({ art: 'fehler', text, datei }), hinweis = (text, datei) => befunde.push({ art: 'hinweis', text, datei });
  let summe = 0, produkt = null;
  if (dateien.size > MAX.dateien) fehler(`Zu viele Dateien (${dateien.size}, höchstens ${MAX.dateien}).`);
  for (const [p, b] of dateien) {
    summe += b.length;
    if (!pfadOk(p)) fehler(`Dateiname oder Dateiart nicht erlaubt. Erlaubt: ${Object.keys(ARTEN).join(', ')}; keine Leerzeichen, keine Umlaute.`, p);
    if (b.length > MAX.datei) fehler('Die Datei ist größer als 150 MB.', p);
  }
  if (summe > MAX.paket) fehler(`Das Paket ist zu groß (${Math.round(summe / 1048576)} MB, höchstens 400 MB).`);
  const text = p => new TextDecoder().decode(dateien.get(p));
  if (!dateien.has('produkt.json')) fehler('Die Datei produkt.json fehlt. Bitte den Ordner wählen, in dem sie direkt liegt.');
  else {
    try { produkt = JSON.parse(text('produkt.json')); } catch (e) { fehler('Kein gültiges JSON: ' + e.message, 'produkt.json'); }
    if (produkt && (typeof produkt !== 'object' || Array.isArray(produkt))) { produkt = null; fehler('produkt.json muss ein Objekt { … } sein.', 'produkt.json'); }
    if (produkt) produkt = produktErgaenzen(produkt);
    if (produkt) produktPruefen(produkt, dateien, t => fehler(t, 'produkt.json'), t => hinweis(t, 'produkt.json'));
  }
  if (!dateien.has('aufbau.js')) fehler('Die Datei aufbau.js fehlt (3D-Aufbau des Produkts).');
  else if (!/export\s+default\s+(async\s+)?function|export\s*\{[^}]*\bas\s+default\b/.test(text('aufbau.js'))) fehler('aufbau.js braucht „export default function (k) { … }“.', 'aufbau.js');
  for (const p of dateien.keys()) {
    if (endung(p) === '.js') codePruefen(p, text(p), dateien, t => fehler(t, p));
    if (endung(p) === '.glb') { try { const b = dateien.get(p), m = b.modell || glbLesen(b); if (m.fehler) throw new Error(m.fehler); modelle.push({ datei: p, mb: Math.round(b.length / 104857.6) / 10, ...m }); } catch (e) { fehler(e.message, p); } }
  }
  if (produkt) teilzielePruefen(produkt, modelle, dateien, t => fehler(t, 'produkt.json'));
  // Hinweis (kein Fehler) ab 12 MB je Modell: so groß lädt es über Mobilfunk merklich langsam
  for (const m of modelle) if (m.mb > 12) hinweis(`Großes 3D-Modell (${m.mb} MB) – lädt auf dem Telefon langsam. Verkleinern: npm run paket -- verkleinern <ein.glb> <aus.glb>.`, m.datei);
  return { befunde, produkt, modelle };
}

/* ---------- 3. Einzelprüfungen ---------- */
// Prüft produkt.json: format, adresse, Regeln, Engine-Prüfung, Bilder, bereich, raeume/umgebung, Startausführung und Startseiten-Beispiele
function produktPruefen(d, dateien, fehler, hinweis) {
  if (d.format !== 1) fehler('„format“ muss 1 sein.');
  if (!/^[a-z0-9][a-z0-9-]{1,40}$/.test(d.adresse || '')) fehler('„adresse“ fehlt oder ist ungültig (a–z, 0–9, Bindestrich, z. B. "kl26" für configurator…/kl26).');
  else if (RESERVIERT.has(d.adresse)) fehler(`Die Adresse „${d.adresse}“ braucht der Konfigurator selbst. Bitte eine andere wählen.`);
  const probleme = [];
  regelnPruefen(d, t => probleme.push(t));
  if (probleme.length) { probleme.forEach(fehler); return; }
  for (const b of validateDefinition(d)) if (b.level === 'fehler') fehler(b.message); else if (b.level === 'warnung' && !/ohne Artikelnummer|ohne Preis/.test(b.message)) hinweis(b.message);
  const bild = (p, wo) => { if (!dateien.has(p)) fehler(`${wo}: Das Bild „${p}“ fehlt im Paket.`); };
  if (!Array.isArray(d.startseite) || !d.startseite.length) hinweis('„startseite“ ist leer – auf der Produktauswahl erscheint kein Foto.');
  else d.startseite.forEach((s, i) => { if (!s || typeof s.bild !== 'string') fehler(`„startseite“, Eintrag ${i + 1}: „bild“ fehlt.`); else bild(s.bild, 'Startseite'); });
  for (const ch of d.characteristics || []) for (const v of ch.values || []) if (v.bild) bild(v.bild, `${ch.name}: ${v.name}`);
  if (d.bereich !== undefined && !/^[a-z0-9][a-z0-9-]{1,29}$/.test(d.bereich)) fehler('„bereich“ ist ungültig (Kennung des Geschäftsbereichs, z. B. "betrieb" oder "it").');
  // Räume: eingebaute auswählen, eigene mitbringen, Startraum
  const raeume = new Set(RAEUME);
  if (d.raeume !== undefined && !Array.isArray(d.raeume)) fehler('„raeume“ muss eine Liste sein.');
  else for (const r of d.raeume || []) {
    if (!/^[a-z0-9][a-z0-9-]{1,30}$/.test(r?.id || '') || raeume.has(r.id)) { fehler(`„raeume“: Die Kennung „${r?.id || ''}“ fehlt, ist ungültig oder schon vergeben.`); continue; }
    raeume.add(r.id); if (!r.name) fehler(`Raum „${r.id}“: „name“ fehlt.`); if (endung(r.datei || '') !== '.glb' || !dateien.has(r.datei)) fehler(`Raum „${r.id}“: Das Modell „${r.datei || ''}“ fehlt im Paket.`); if (r.farbe && !/^#[0-9a-f]{6}$/i.test(r.farbe)) fehler(`Raum „${r.id}“: „farbe“ bitte als #RRGGBB.`);
  }
  for (const k of [...(Array.isArray(d.umgebungen) ? d.umgebungen : []), ...(d.umgebung ? [d.umgebung] : [])]) if (!raeume.has(k)) fehler(`Umgebung „${k}“ gibt es nicht. Möglich: ${[...raeume].join(', ')}.`);
  if (d.umgebung && d.umgebungen?.length && d.umgebung !== 'studio' && !d.umgebungen.includes(d.umgebung)) fehler('„umgebung“ (Startraum) muss in „umgebungen“ stehen.');
  // Startausführung und Startseiten-Beispiele müssen baubar sein – sonst sehen Kunden etwas anderes, als angekündigt
  const pruefe = (werte, wo) => {
    if (!werte) return;
    try { const e = evaluate(d, werte); for (const [k, v] of Object.entries(werte)) if (String(e.values[k]) !== String(v)) fehler(`${wo}: „${k} = ${v}“ gibt es nicht oder passt nicht zu den Regeln.`); }
    catch (e) { fehler(`${wo}: nicht auswertbar (${e.message}).`); }
  };
  if ((d.characteristics || []).length) { pruefe(d.start || {}, 'Startausführung („start“)'); (Array.isArray(d.startseite) ? d.startseite : []).forEach((s, i) => pruefe(s?.werte, `Startseite, Eintrag ${i + 1}`)); }
}
/** Verweise müssen im Paket liegen; nichts aus dem Internet; keine Zugriffe, die ein 3D-Aufbau nicht braucht.
    Das fängt Versehen ab, ist aber keine Sandbox: Pakete darf nur hochladen, wer im Admin-Bereich angemeldet ist. */
// Kommentare werden vor der Suche entfernt (damit erklärender Text keine Fehler auslöst); dann Importe, Internetadressen, verbotene Zugriffe
function codePruefen(pfad, code, dateien, fehler) {
  const ohne = code.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1');
  for (const m of ohne.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)(['"])([^'"\n]+)\1/g)) {
    const z = m[2];
    if (z.startsWith('.')) { const ziel = new URL(z, 'http://p/' + pfad).pathname.slice(1); if (!dateien.has(ziel)) fehler(`Verweis auf „${z}“ – die Datei „${ziel}“ fehlt im Paket.`); }
    else if (!IMPORT_FREI.test(z)) fehler(`Verweis auf „${z}“ ist nicht möglich. Erlaubt: eigene Dateien (./…), three, three/addons/…, konfigurator/kit, konfigurator/farben.`);
  }
  // Namensräume wie xmlns="http://www.w3.org/2000/svg" sind Kennungen, keine Adressen: nichts wird geladen
  const ohneNamensraum = ohne.replace(/(['"`])http:\/\/www\.w3\.org\/(2000\/svg|1999\/xlink|1999\/xhtml)\1/g, '$1$1');
  if (/['"`](https?:)?\/\/[a-z0-9]/i.test(ohneNamensraum)) fehler('Adressen im Internet sind nicht erlaubt – alle Dateien gehören ins Paket.');
  for (const [re, was] of [[/\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon)\b/, 'Netzwerkzugriffe'], [/\beval\s*\(|\bnew\s+Function\b/, 'eval / new Function'], [/\b(localStorage|sessionStorage|indexedDB)\b|document\s*\.\s*cookie/, 'Zugriff auf Browser-Speicher']]) if (re.test(ohne)) fehler(`${was} gehören nicht in ein Produktpaket. Modelle lädt k.modell(…).`);
}
// Alte Pakete haben nur eine Namensliste. Die Position im GLB bleibt auch bei gleichen Namen eindeutig.
// Knotenbaum [{ nr, eltern, tiefe, name, materialien }] ab der Standardszene; nr = Index in nodes der GLB. Knoten ohne Netz, unter denen auch kein Netz hängt, fallen weg; Tiefe höchstens 100.
function modellBaum(j) {
  const baum = [], gesehen = new Set();
  // Knoten nr samt Kindern in den Baum aufnehmen (Schutz gegen Kreise und Tiefe > 100)
  function besuche(nr, eltern = null, tiefe = 0) {
    const n = j.nodes?.[nr];
    if (!n || gesehen.has(nr) || tiefe > 100) return;
    gesehen.add(nr);
    const start = baum.length;
    const mesh = j.meshes?.[n.mesh];
    const materialien = [...new Set((mesh?.primitives || []).map(p => j.materials?.[p.material]?.name).filter(Boolean))];
    baum.push({ nr, eltern, tiefe, name: String(n.name || mesh?.name || 'Teil ' + (nr + 1)), materialien });
    for (const kind of n.children || []) besuche(kind, nr, tiefe + 1);
    if (n.mesh === undefined && baum.length === start + 1) baum.pop();
  }
  for (const nr of j.scenes?.[j.scene || 0]?.nodes || []) besuche(nr);
  return baum;
}

/** Inhaltsverzeichnis eines GLB: Teile- und Werkstoffnamen; Erweiterungen, die der Konfigurator nicht lesen kann */
export function glbLesen(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (b.length < 20 || v.getUint32(0, true) !== 0x46546C67) throw new Error('Keine GLB-Datei. STEP- oder andere CAD-Dateien bitte zuerst als GLB exportieren, z. B. mit Blender.');
  if (v.getUint32(8, true) !== b.length) throw new Error('Die GLB-Datei ist unvollständig.');
  const json = JSON.parse(new TextDecoder().decode(b.subarray(20, 20 + v.getUint32(12, true))));
  // Erweiterungen, die three.js im Konfigurator lesen kann (dazu alle KHR_materials_…). Neue nur ergänzen, wenn der Lader sie kann.
  const frei = new Set(['EXT_meshopt_compression', 'KHR_mesh_quantization', 'EXT_texture_webp', 'KHR_texture_transform']);
  const fremd = (json.extensionsRequired || []).filter(x => !frei.has(x) && !x.startsWith('KHR_materials_'));
  if (fremd.length) throw new Error(`Das Modell nutzt ${fremd.join(', ')} – das kann der Konfigurator nicht lesen. Umwandeln: npm run paket -- verkleinern <ein.glb> <aus.glb>.`);
  return { baum: modellBaum(json), teile: (json.nodes || []).map(n => n.name).filter(Boolean), werkstoffe: (json.materials || []).map(m => m.name).filter(Boolean) };
}
/** Weglassbares ergänzen: ohne Artikeltabelle gilt ein Grundartikel ohne Nummer und Preis („auf Anfrage“) */
export function produktErgaenzen(d) {
  return { groups: [], rules: [], presets: [], tagline: '', category: '', startseite: [], start: {}, ...d,
    numbering: { prefix: String(d.id || 'P').replace(/[^a-z0-9]/gi, '').slice(0, 6).toUpperCase(), ...d.numbering },
    positions: Array.isArray(d.positions) && d.positions.length ? d.positions : [{ id: 'grundartikel', role: 'main', name: d.name, group: 'Grundartikel', qty: 1, keys: [], rows: [{ v: {}, sap: '', text: '', price: null }] }] };
}
